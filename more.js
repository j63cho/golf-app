/* 내 골프 — 오프라인 지도 · 동반자 점수 · 핸디캡 (2026-12-15) */

/* ---------- 1. 오프라인 지도: 코스 위성 사진을 미리 받아 두기 ---------- */
var TILE_URL = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/';
function tileXY(lat, lng, z) {
  var n = Math.pow(2, z), r = lat * Math.PI / 180;
  return [Math.floor((lng + 180) / 360 * n), Math.floor((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * n)];
}
function tileCenter(x, y, z) {
  var n = Math.pow(2, z), lng = (x + 0.5) / n * 360 - 180, t = Math.PI * (1 - 2 * (y + 0.5) / n);
  return [Math.atan(Math.sinh(t)) * 180 / Math.PI, lng];
}
/* 코스의 홀 선·그린 점들 (자료가 없으면 코스 가운데 하나) */
function coursePts(c) {
  var o = S.osm[c.id], pts = [];
  if (o && o.holes) Object.keys(o.holes).forEach(function (n) { var h = o.holes[n]; pts = pts.concat(dens(h.line, 25)); if (h.green) pts = pts.concat(h.green); });
  Object.keys(S.greens[c.id] || {}).forEach(function (n) { var g = S.greens[c.id][n]; if (g && g.length === 2) pts.push(g); });
  return pts;
}
function tileList(c) {
  var pts = coursePts(c), out = {}, add = function (z, x, y) { out[z + '/' + y + '/' + x] = 1; };
  if (!pts.length) { /* 지도 자료가 없으면 코스 가운데 둘레 900m */
    [15, 16, 17, 18].forEach(function (z) { var a = tileXY(c.c[0] + 0.0081, c.c[1] - 0.0108, z), b = tileXY(c.c[0] - 0.0081, c.c[1] + 0.0108, z); for (var x = a[0]; x <= b[0]; x++) for (var y = a[1]; y <= b[1]; y++) add(z, x, y); });
    return Object.keys(out);
  }
  var la = pts.map(function (p) { return p[0]; }), ln = pts.map(function (p) { return p[1]; });
  var N = Math.max.apply(null, la) + 0.0015, Sx = Math.min.apply(null, la) - 0.0015, W = Math.min.apply(null, ln) - 0.002, E2 = Math.max.apply(null, ln) + 0.002;
  [15, 16, 17].forEach(function (z) { var a = tileXY(N, W, z), b = tileXY(Sx, E2, z); for (var x = a[0]; x <= b[0]; x++) for (var y = a[1]; y <= b[1]; y++) add(z, x, y); });
  /* 18·19 확대는 홀 둘레(120m 안)만 — 받을 양을 줄임 */
  [18, 19].forEach(function (z) {
    var a = tileXY(N, W, z), b = tileXY(Sx, E2, z);
    for (var x = a[0]; x <= b[0]; x++) for (var y = a[1]; y <= b[1]; y++) {
      var m = tileCenter(x, y, z), near = false;
      for (var i = 0; i < pts.length; i++) { if (meters(m, pts[i]) < 120) { near = true; break; } }
      if (near) add(z, x, y);
    }
  });
  return Object.keys(out);
}
function offlineInfo(cid) { return (S.offline || {})[cid]; }
function saveOffline(c, out, btn) {
  out = out || document.createElement('div');
  if (!window.caches) { out.textContent = '이 브라우저는 미리 받기를 못 합니다'; return Promise.resolve(); }
  var go2 = function () {
    var list = tileList(c), done = 0, bad = 0, i = 0;
    out.textContent = '지도 사진 ' + list.length + '장 받는 중… 0%';
    if (btn) btn.disabled = true;
    return caches.open('golf-tiles').then(function (cache) {
      function next() {
        if (i >= list.length) return Promise.resolve();
        var u = TILE_URL + list[i++];
        return cache.match(u).then(function (hit) {
          if (hit) return;
          return fetch(u, { mode: 'cors' }).then(function (r) { if (!r.ok) throw 0; return r; }, function () { return fetch(u, { mode: 'no-cors' }); }).then(function (r) { return cache.put(u, r); });
        }).catch(function () { bad++; }).then(function () {
          done++; if (done % 20 === 0 || done === list.length) out.textContent = '지도 사진 ' + list.length + '장 받는 중… ' + Math.round(done / list.length * 100) + '%';
          return next();
        });
      }
      return Promise.all([next(), next(), next(), next(), next(), next()]);
    }).then(function () {
      S.offline = S.offline || {}; S.offline[c.id] = { n: list.length - bad, at: Date.now() }; save();
      out.innerHTML = '✓ ' + esc(c.name) + ' 지도 ' + (list.length - bad) + '장 받음' + (bad ? ' · ' + bad + '장 실패(다시 누르면 이어 받음)' : '') + ' — 인터넷이 약해도 지도가 나옵니다';
      if (btn) btn.disabled = false;
      if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
    });
  };
  /* 홀 자료를 먼저 받아야 홀 둘레를 압니다 */
  out.textContent = '코스 자료 확인 중…';
  return loadOSM(c).catch(function () {}).then(go2);
}
/* 버겐 카운티 6개 코스는 모두 아이폰에 저장 (앱을 열면 저절로, 90일마다 새로) */
var BERGEN = ['overpeck', 'darlington', 'orchard', 'rockleigh', 'soldier', 'valley'], bergenBusy = false;
function bergenMissing() { return BERGEN.filter(function (id) { var o = offlineInfo(id); return !o || !o.n || Date.now() - o.at > 90 * 864e5; }); }
function saveAllBergen(out, btn, quiet) {
  if (bergenBusy) return Promise.resolve(); bergenBusy = true; if (btn) btn.disabled = true;
  var ids = quiet ? bergenMissing() : BERGEN.slice(), k = 0;
  function one() {
    if (k >= ids.length) return Promise.resolve();
    var c = course(ids[k++]), sub = document.createElement('div');
    if (out) out.textContent = k + '/' + ids.length + ' · ' + c.name + ' 받는 중…';
    return saveOffline(c, sub).then(one);
  }
  return one().then(function () {
    bergenBusy = false; if (btn) btn.disabled = false;
    S.bergenAt = Date.now(); save();
    var all = BERGEN.reduce(function (t, id) { var o = offlineInfo(id); return t + (o ? o.n : 0); }, 0);
    if (out) out.innerHTML = '✓ 버겐 카운티 6개 코스 저장 끝 · 지도 ' + all + '장';
    if (quiet && ids.length) toast('버겐 카운티 ' + ids.length + '개 코스 지도를 아이폰에 저장했습니다');
    if (view === 'home') home();
  });
}
function bergenAuto() {
  if (!navigator.onLine || S.cur || !bergenMissing().length) return;
  saveAllBergen(null, null, true);
}
setTimeout(bergenAuto, 6000);
function offlineBtnHtml(c) {
  var o = offlineInfo(c.id), d = o ? new Date(o.at) : null, miss = bergenMissing();
  var bg = '<div style="margin-top:8px"><button class="btn full" id="bergenBtn">📥 버겐 카운티 6개 코스 모두 저장</button><div class="muted" id="bergenOut" style="margin-top:4px">' +
    (bergenBusy ? '저장하는 중…' : miss.length ? '아직 안 받은 코스 ' + miss.length + '개 — 앱을 열면 저절로 받습니다 (와이파이에서 열어 주세요)' : '✓ 6개 코스 모두 저장됨 — 인터넷 없이도 지도와 그린 거리가 나옵니다') + '</div></div>';
  if (BERGEN.indexOf(c.id) >= 0) return bg;
  return bg + '<div style="margin-top:8px"><button class="btn full" id="offBtn">📥 ' + esc(c.name) + ' 지도 미리 받기 (인터넷 없이)</button><div class="muted" id="offOut" style="margin-top:4px">' +
    (o ? '✓ 받아 둠 · ' + o.n + '장 · ' + (d.getMonth() + 1) + '월 ' + d.getDate() + '일' : '집 와이파이에서 한 번 받아 두면 코스에서 지도가 빨리, 끊김 없이 나옵니다') + '</div></div>';
}
function bindOfflineBtn(c) { var g = document.getElementById('bergenBtn'); if (g) g.onclick = function () { saveAllBergen(document.getElementById('bergenOut'), g, false); }; var b = document.getElementById('offBtn'); if (b) b.onclick = function () { saveOffline(c, document.getElementById('offOut'), b); }; }

/* ---------- 2. 동반자 점수 ---------- */
function players() { return (S.cur && S.cur.players) || []; }
function partnerBox(E, H, n) {
  var ps = players();
  if (!E.ps) { E.ps = {}; ps.forEach(function (p) { E.ps[p] = H.ps && H.ps[p] != null ? H.ps[p] : E.par; }); }
  var h = '<div class="lbl">동반자 점수 <small>· ' + (ps.length ? '− ＋로 맞추기' : '같이 치는 사람이 있으면 더하기') + '</small></div>';
  h += ps.map(function (p) {
    var v = E.ps[p] != null ? E.ps[p] : E.par;
    return '<div class="card score" style="padding:6px 12px;margin-bottom:6px"><div><b style="font-size:16px">' + esc(p) + '</b> <span class="muted">' + symName(v - E.par).replace(/^[○△□] /, '') + ' · 합 ' + (ptTotal(p, n) + v) + '</span></div><div class="stepper"><button data-pm="' + esc(p) + '" aria-label="' + esc(p) + ' 한 타 빼기">−</button><b class="num">' + v + '</b><button data-pp="' + esc(p) + '" aria-label="' + esc(p) + ' 한 타 더하기">＋</button></div></div>';
  }).join('');
  if (ps.length < 3) h += '<button class="btn full" id="addPl" style="margin-bottom:4px">＋ 동반자 더하기</button>';
  return h;
}
function ptTotal(p, upto) { var t = 0; for (var i = 1; i < upto; i++) { var H = S.cur.holes[i]; if (H && H.done && H.ps && H.ps[p] != null) t += H.ps[p]; } return t; }
function bindPartner(E, redraw) {
  document.querySelectorAll('[data-pm]').forEach(function (b) { b.onclick = function () { var p = b.dataset.pm; if (E.ps[p] > 1) E.ps[p]--; redraw(); }; });
  document.querySelectorAll('[data-pp]').forEach(function (b) { b.onclick = function () { E.ps[b.dataset.pp]++; redraw(); }; });
  var a = document.getElementById('addPl');
  if (a) a.onclick = function () {
    var known = (S.friends || []).filter(function (f) { return players().indexOf(f) < 0; });
    var nm = prompt('동반자 이름' + (known.length ? '\n(전에 쓴 이름: ' + known.join(', ') + ')' : ''));
    if (!nm) return; nm = nm.trim().slice(0, 10); if (!nm || players().indexOf(nm) >= 0) return;
    S.cur.players = players().concat([nm]);
    S.friends = (S.friends || []).filter(function (f) { return f !== nm; }); S.friends.unshift(nm); S.friends = S.friends.slice(0, 8);
    E.ps[nm] = E.par; save(); redraw();
  };
}
/* 스코어카드에 동반자 줄 */
function partnerRows(r, rg, row) {
  return (r.players || []).map(function (p) {
    return row(esc(p).slice(0, 4), function (H) { var v = H.done && H.ps ? H.ps[p] : null; return { html: v != null ? symCell(v, H.par) : '<span></span>', val: v }; });
  }).join('');
}
function partnerSummary(r) {
  var ps = r.players || []; if (!ps.length) return '';
  var me = roundSum(r), list = [{ n: '나', t: me.score, k: me.played }];
  ps.forEach(function (p) { var t = 0, k = 0; Object.keys(r.holes).forEach(function (n) { var H = r.holes[n]; if (H.done && H.ps && H.ps[p] != null) { t += H.ps[p]; k++; } }); list.push({ n: p, t: t, k: k }); });
  list.sort(function (a, b) { return a.t - b.t; });
  return '<div class="card"><b>동반자와 함께</b><table class="t" style="margin-top:6px">' + list.map(function (x, i) { return '<tr><td style="font-weight:400">' + (i + 1) + '등 ' + (x.n === '나' ? '<b>나</b>' : esc(x.n)) + '</td><td class="num"><b>' + x.t + '</b></td><td class="muted">' + x.k + '홀</td></tr>'; }).join('') + '</table></div>';
}

/* ---------- 3. 핸디캡 (세계 핸디캡 제도 WHS 방식) ---------- */
/* 코스 레이팅·슬로프: 스코어카드에 적힌 숫자를 티마다 넣음 */
function rateKey(cid, tee, nines) { return cid + '|' + tee + (nines ? '|' + nines : ''); }
function rateOf(r) { return (S.rating || {})[rateKey(r.course, r.tee, r.nines)]; }
function roundPar(r) { var c = course(r.course), p = 0; for (var n = 1; n <= c.holes; n++) p += (r.holes[n] && r.holes[n].par) || parOf(c.id, n) || 4; return p; }
/* 홀마다 넘으면 안 되는 점수: 넷 더블보기 (핸디캡이 없으면 파+5) */
function adjScore(r, idx) {
  var c = course(r.course), rt = rateOf(r), done = [];
  for (var n = 1; n <= c.holes; n++) { var H = r.holes[n]; if (H && H.done) done.push(n); }
  var k = done.length, ch = null;
  if (idx != null && rt) {
    var half = k <= 9 && c.holes === 18, cr = half ? rt.cr / 2 : rt.cr, par = 0;
    done.forEach(function (n) { par += r.holes[n].par; });
    ch = Math.round((half ? idx / 2 : idx) * rt.sl / 113 + (cr - par));
  }
  /* 핸디캡 받는 타수: 어려운 홀(핸디캡 번호 낮은 홀)부터 하나씩 */
  var order = done.slice().sort(function (p, q) { return (hcpOf(c.id, p) || p) - (hcpOf(c.id, q) || q); }), t = 0;
  done.forEach(function (n) {
    var H = r.holes[n], cap;
    if (ch == null) cap = H.par + 5;
    else { var rank = order.indexOf(n), st = Math.floor(ch / k) + (rank < (ch % k) ? 1 : 0); cap = H.par + 2 + Math.max(0, st); }
    t += Math.min(H.score, cap);
  });
  return { ags: t, played: k };
}
var HCP_TBL = { 3: [1, -2], 4: [1, -1], 5: [1, 0], 6: [2, -1], 7: [2, 0], 8: [2, 0], 9: [3, 0], 10: [3, 0], 11: [3, 0], 12: [4, 0], 13: [4, 0], 14: [4, 0], 15: [5, 0], 16: [5, 0], 17: [6, 0], 18: [6, 0], 19: [7, 0], 20: [8, 0] };
function hcpCalc() {
  var rs = S.rounds.slice().sort(function (a, b) { return a.id - b.id; }), diffs = [], idx = null, nine = null, missing = {};
  rs.forEach(function (r) {
    var rt = rateOf(r), c = course(r.course), a = adjScore(r, idx);
    if (a.played < 9) return;
    if (!rt) { missing[rateKey(r.course, r.tee, r.nines)] = { c: c, tee: r.tee, nines: r.nines }; return; }
    var full18 = c.holes === 18 && a.played === 18, nineCourse = c.holes === 9;
    if (full18) diffs.push({ d: (113 / rt.sl) * (a.ags - rt.cr), r: r });
    else { /* 9홀: 두 번을 묶어 18홀 하나로 */
      var cr9 = nineCourse ? rt.cr : rt.cr / 2;
      var piece = { ags: a.ags, cr: cr9, sl: rt.sl, r: r };
      if (a.played > 9 && !nineCourse) return; /* 10~17홀만 친 라운드는 빼기 */
      if (nine) { diffs.push({ d: (113 / ((nine.sl + piece.sl) / 2)) * (nine.ags + piece.ags - nine.cr - piece.cr), r: r, nine: true }); nine = null; }
      else nine = piece;
    }
    var last = diffs.slice(-20), t = HCP_TBL[last.length];
    if (t) { var low = last.map(function (x) { return x.d; }).sort(function (p, q) { return p - q; }).slice(0, t[0]); idx = Math.min(54, Math.floor((low.reduce(function (s, v) { return s + v; }, 0) / t[0] + t[1]) * 10) / 10); }
  });
  return { idx: idx, diffs: diffs, need: Math.max(0, 3 - diffs.length), waitNine: !!nine, missing: Object.keys(missing).map(function (k) { return missing[k]; }) };
}
function hcpCard() {
  var h = hcpCalc(), x = '<div class="card"><div class="row" style="justify-content:space-between"><b>내 핸디캡</b><span class="muted">세계 핸디캡 제도(WHS) 방식</span></div>';
  x += '<div class="row" style="justify-content:space-between;margin-top:6px"><b class="num" style="font-size:34px">' + (h.idx != null ? h.idx.toFixed(1) : '—') + '</b><span class="muted" style="text-align:right">' + (h.idx != null ? '최근 ' + Math.min(20, h.diffs.length) + '라운드로 계산' : '18홀 ' + h.need + '번 더 치면 나옵니다') + (h.waitNine ? '<br>9홀 하나가 짝을 기다림' : '') + '</span></div>';
  if (h.idx != null && S.pick) { var rt = (S.rating || {})[rateKey(S.pick.course, S.pick.tee, S.pick.course === 'rockleigh' ? (S.pick.nines || '레드+화이트') : null)]; if (rt) { var c = course(S.pick.course), p = 0; for (var n = 1; n <= c.holes; n++) p += parOf(c.id, n) || 4; x += '<div class="muted">' + esc(c.name) + ' ' + esc(S.pick.tee) + ' 티에서 받는 타수: <b>' + Math.round(h.idx * rt.sl / 113 + (rt.cr - p)) + '타</b></div>'; } }
  if (h.diffs.length) x += '<div class="muted" style="margin-top:6px">최근 점수 차이: ' + h.diffs.slice(-6).map(function (d) { return '<b class="num">' + d.d.toFixed(1) + '</b>'; }).join(' · ') + '</div>';
  if (h.missing.length) x += '<div class="warnbox" style="margin-top:8px">코스 레이팅·슬로프가 없어 계산에서 빠진 라운드가 있습니다: ' + h.missing.map(function (m) { return esc(m.c.name) + ' ' + esc(m.tee) + (m.nines ? ' (' + esc(m.nines) + ')' : ''); }).join(', ') + '</div>';
  x += '<button class="btn full" id="rateBtn" style="margin-top:8px">코스 레이팅·슬로프 넣기</button><div id="rateBox"></div></div>';
  return x;
}
function rateForm() {
  var rows = [];
  COURSES.forEach(function (c) {
    var ns = c.id === 'rockleigh' ? ['레드+화이트', '화이트+블루', '블루+레드'] : [null];
    ns.forEach(function (nn) { TEES.forEach(function (t) { rows.push({ c: c, t: t, n: nn }); }); });
  });
  var inp = 'class="num" inputmode="decimal" style="width:64px;height:38px;border:1px solid #E2E6E0;border-radius:8px;text-align:right;padding:0 6px;font-size:16px"';
  return '<p class="muted" style="margin-top:8px">스코어카드의 티 이름 옆에 <b>레이팅(예: 69.8)</b>과 <b>슬로프(예: 121)</b>가 있습니다. 치는 티만 넣으면 됩니다. 9홀 코스(Orchard Hills)는 9홀 숫자를 넣으세요.</p><table class="t">' +
    '<tr><th>코스 · 티</th><th>레이팅</th><th>슬로프</th></tr>' +
    rows.map(function (o) { var k = rateKey(o.c.id, o.t, o.n), v = (S.rating || {})[k] || {}; return '<tr><td style="font-weight:400">' + esc(o.c.name) + (o.n ? ' <small>' + esc(o.n) + '</small>' : '') + ' · ' + esc(o.t) + '</td><td><input ' + inp + ' data-rk="' + esc(k) + '" data-rf="cr" value="' + (v.cr || '') + '"></td><td><input ' + inp.replace('decimal', 'numeric') + ' data-rk="' + esc(k) + '" data-rf="sl" value="' + (v.sl || '') + '"></td></tr>'; }).join('') + '</table>';
}
function bindHcp() {
  var b = document.getElementById('rateBtn'); if (!b) return;
  b.onclick = function () {
    var box = document.getElementById('rateBox'); if (box.innerHTML) { box.innerHTML = ''; return; }
    box.innerHTML = rateForm();
    box.querySelectorAll('[data-rk]').forEach(function (i) {
      i.onchange = function () {
        S.rating = S.rating || {}; var k = i.dataset.rk, o = S.rating[k] || {}, v = parseFloat(i.value);
        if (i.dataset.rf === 'cr') o.cr = v > 25 && v < 80 ? v : null; else o.sl = v >= 55 && v <= 155 ? Math.round(v) : null;
        if (o.cr || o.sl) S.rating[k] = o; else delete S.rating[k];
        save(); toast(o.cr && o.sl ? '저장 — 레이팅 ' + o.cr + ' · 슬로프 ' + o.sl : '저장 — 레이팅과 슬로프 둘 다 넣어 주세요');
      };
    });
  };
}
