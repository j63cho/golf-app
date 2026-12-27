/* 내 골프 — 라운드 화면 (2026-12-18, 목사님 말씀: 솔저힐에서 쳤는데 오버펙으로 저장됨 / 스코어 적을 때 골프장·홀이 안 보임 /
   저장 단추가 맨 아래라 스크롤이 어려움 / 한눈에 알기 어려움 → 골프 패드 첫 화면처럼)
   ① 위치로 골프장 고르기: 라운드를 시작할 때 지금 위치에서 가장 가까운 골프장으로 시작, 라운드 중 다른 골프장에 있으면 바꾸기 알림,
      저장된 라운드도 골프장 바꾸기
   ② 한 화면 라운드: 위에 골프장 이름 · 스코어카드(파·타수) · 이전/다음 홀 · 큰 거리 · 타수·퍼트 · 맨 아래 「저장 · 다음 홀」 (스크롤 없음)
   ③ 옆에서 나오는 메뉴: 맨 위 「라운드 마치기」, 지도·스코어카드·분석 등 */

/* ---------- ① 위치로 골프장 고르기 ---------- */
/* 골프장까지 거리(미터): 지도 자료(홀 길·그린)가 있으면 가장 가까운 홀까지, 없으면 골프장 가운데 점까지 */
function courseDist(c, p) {
  var best = meters(p, c.c), o = S.osm[c.id];
  if (o && o.holes) Object.keys(o.holes).forEach(function (n) {
    var h = o.holes[n];
    (h.line || []).forEach(function (q) { var d = meters(p, q); if (d < best) best = d; });
    if (h.green) { var d2 = meters(p, centroid(h.green)); if (d2 < best) best = d2; }
  });
  return best;
}
/* v71 골프장 정리: 고정(목록 맨 위) · 해제 · 지우기 · 되살리기 — 지워도 목록에서만 숨기고 라운드·공략 기록은 그대로 */
function isPin(id) { return (S.pins || []).indexOf(id) >= 0; }
function isHid(id) { return (S.hidC || []).indexOf(id) >= 0; }
function shownCourses() { return COURSES.filter(function (c) { return !isHid(c.id); }); }
function pinSort(list, idOf) { var P = S.pins || []; return list.map(function (x, i) { var k = P.indexOf(idOf(x)); return [k < 0 ? 1e6 + i : k, x]; }).sort(function (a, b) { return a[0] - b[0]; }).map(function (x) { return x[1]; }); }
function unhide(id) { S.hidC = (S.hidC || []).filter(function (x) { return x !== id; }); }
function hideCourse(id) {
  if (S.cur && S.cur.course === id) { toast('지금 라운드 중인 골프장은 지울 수 없습니다 — 라운드를 마친 뒤 지워 주세요'); return false; }
  if (shownCourses().length <= 1) { toast('골프장은 하나 이상 있어야 합니다'); return false; }
  if (!confirm(course(id).name + '을(를) 목록에서 지울까요?\n라운드·공략 기록은 남고, 나중에 되살릴 수 있습니다.')) return false;
  S.pins = (S.pins || []).filter(function (x) { return x !== id; }); S.hidC = (S.hidC || []).concat([id]);
  if (S.pick.course === id) S.pick.course = pinSort(shownCourses(), function (c) { return c.id; })[0].id;
  save(); return true;
}
function courseEditSheet(after) {
  var draw = function () {
    var o = $('#ceOv'); if (o) o.remove();
    var hid = COURSES.filter(function (c) { return isHid(c.id); });
    var h = '<div class="menuov" id="ceOv"><div class="menupan cpk ced"><div class="row" style="justify-content:space-between;margin-bottom:6px"><b style="font-size:20px">골프장 정리</b><button class="btn sm pri" id="ceX">다 됐음 ✓</button></div>' +
      pinSort(shownCourses(), function (c) { return c.id; }).map(function (c) { var p = isPin(c.id); return '<div class="cer' + (p ? ' on' : '') + '"><b>' + (p ? '📌 ' : '') + esc(c.name) + '</b><button class="btn sm' + (p ? ' pri' : '') + '" data-pin="' + esc(c.id) + '">' + (p ? '해제' : '고정') + '</button><button class="btn sm cedel" data-hid="' + esc(c.id) + '">지우기</button></div>'; }).join('') +
      (hid.length ? '<div class="cpl" style="margin-top:8px">지운 골프장</div>' + hid.map(function (c) { return '<div class="cer off"><b>' + esc(c.name) + '</b><button class="btn sm" data-unh="' + esc(c.id) + '">되살리기</button></div>'; }).join('') : '') +
      '</div></div>';
    document.body.insertAdjacentHTML('beforeend', h);
    var close = function () { var q = $('#ceOv'); if (q) q.remove(); if (after) after(); };
    $('#ceX').onclick = close; $('#ceOv').onclick = function (e) { if (e.target.id === 'ceOv') close(); };
    document.querySelectorAll('[data-pin]').forEach(function (b) { b.onclick = function () { var id = b.dataset.pin; S.pins = isPin(id) ? S.pins.filter(function (x) { return x !== id; }) : (S.pins || []).concat([id]); save(); draw(); }; });
    document.querySelectorAll('[data-hid]').forEach(function (b) { b.onclick = function () { if (hideCourse(b.dataset.hid)) draw(); }; });
    document.querySelectorAll('[data-unh]').forEach(function (b) { b.onclick = function () { unhide(b.dataset.unh); save(); draw(); }; });
  };
  draw();
}
function nearestCourse(p) {
  var list = shownCourses().map(function (c) { return { c: c, m: courseDist(c, p) }; });
  list.sort(function (a, b) { return a.m - b.m; });
  return list[0] || null;
}
var NEAR_M = 2500;   /* 골프장 안(또는 주차장)이라고 볼 거리: 약 1.5마일 */
function miles(m) { return (m / 1609).toFixed(1); }

/* 라운드 시작: 먼저 위치를 확인해서 지금 있는 골프장으로 */
function startRoundHere() {
  if (S.cur) { go('play'); return; }
  if (!navigator.geolocation) { startRound(); return; }
  var done = false, ov = document.createElement('div');
  ov.className = 'menuov'; ov.id = 'locOv';
  ov.innerHTML = '<div class="menupan" style="text-align:center"><b style="font-size:20px">📍 지금 계신 골프장을 찾는 중…</b><p class="muted" style="font-size:14px">위치를 물으면 「허용」을 눌러 주세요</p><button class="btn full" id="locSkip">기다리지 않고 ' + esc(course(S.pick.course).name) + '로 시작</button></div>';
  document.body.appendChild(ov);
  var finish = function (msg) { if (done) return; done = true; var o = $('#locOv'); if (o) o.remove(); startRound(); if (msg) setTimeout(function () { toast(msg); }, 300); };
  $('#locSkip').onclick = function () { finish(''); };
  navigator.geolocation.getCurrentPosition(function (q) {
    if (done) return;
    var p = [q.coords.latitude, q.coords.longitude]; G = { lat: p[0], lng: p[1], acc: Math.round(q.coords.accuracy), t: Date.now() };
    var nb = nearestCourse(p);
    if (nb && nb.m < NEAR_M) {
      var moved = nb.c.id !== S.pick.course; S.pick.course = nb.c.id; save();
      finish('📍 지금 계신 곳: ' + nb.c.name + (moved ? ' — 이 골프장으로 시작합니다' : ''));
    } else finish('골프장 밖에 계셔서 고른 골프장(' + course(S.pick.course).name + ')으로 시작합니다. 틀리면 맨 위 이름을 누르세요');
  }, function () { finish('위치를 못 찾아 ' + course(S.pick.course).name + '로 시작합니다. 틀리면 맨 위 이름을 누르세요'); },
  { enableHighAccuracy: true, maximumAge: 120000, timeout: 9000 });
  setTimeout(function () { finish('위치를 못 찾아 ' + course(S.pick.course).name + '로 시작합니다. 틀리면 맨 위 이름을 누르세요'); }, 10000);
}

/* 처음 화면(코스 전체 보기)에서도 위치를 이미 허락했으면 가까운 골프장을 저절로 보여 줌 (앱을 열 때 한 번) */
var autoNearDone = false;
function autoNearPick(redraw) {
  if (autoNearDone || S.cur || !navigator.geolocation || !navigator.permissions || !navigator.permissions.query) return;
  autoNearDone = true;
  navigator.permissions.query({ name: 'geolocation' }).then(function (st) {
    if (st.state !== 'granted') return;
    navigator.geolocation.getCurrentPosition(function (q) {
      var nb = nearestCourse([q.coords.latitude, q.coords.longitude]);
      if (nb && nb.m < NEAR_M && nb.c.id !== S.pick.course && !S.cur && !isPin(S.pick.course)) { S.pick.course = nb.c.id; save(); toast('📍 지금 계신 곳: ' + nb.c.name); if (redraw) redraw(); }
    }, function () {}, { enableHighAccuracy: false, maximumAge: 300000, timeout: 10000 });
  }).catch(function () {});
}

/* 저장된 라운드에 쓸 파: 그 라운드와 상관없이 골프장 자료에서 */
function parFor(cid, n, nines) {
  var k = CARD[cid];
  if (k && (!k.nines || (nines || '레드+화이트') === k.nines) && k.par[n - 1]) return k.par[n - 1];
  if (S.pars[cid] && S.pars[cid][n]) return S.pars[cid][n];
  var o = S.osm[cid] && S.osm[cid].holes[n];
  return (o && o.par) || 4;
}
/* 라운드의 골프장 바꾸기 (진행 중이든 저장된 것이든) — 타수·퍼트는 그대로, 파는 새 골프장 것으로 */
function switchCourse(r, cid) {
  var c = course(cid);
  r.course = cid; r.nines = cid === 'rockleigh' ? (r.nines || S.pick.nines || '레드+화이트') : null;
  for (var i = 1; i <= c.holes; i++) if (!r.holes[i]) r.holes[i] = { shots: [] };
  Object.keys(r.holes).forEach(function (n) { var H = r.holes[n]; if (H.done) H.par = parFor(cid, +n, r.nines); });
  if (r.hole > c.holes) r.hole = c.holes;
  if (r === S.cur) { S.pick.course = cid; E = null; PD = null; loadOSM(c).then(function () { if (view === 'play') playScreen(); }).catch(function () {}); }
  save();
}
/* 라운드 밖에서 골프장 고르기 (공략집 등): 고른 골프장을 S.pick에 */
function pickCourseFree(after) { var f = { course: S.pick.course, holes: {}, hole: 1 }; pickCourseSheet(f, function () { S.pick.course = f.course; save(); if (after) after(); }); }
/* 골프장 고르기 판 — 가까운 순서 (위치를 알면) */
function pickCourseSheet(r, after) {
  var p = here() || (G ? [G.lat, G.lng] : null);
  var list = COURSES.filter(function (c) { return !isHid(c.id) || c.id === r.course; }).map(function (c) { return { c: c, m: p ? courseDist(c, p) : null }; });
  if (p) list.sort(function (a, b) { return a.m - b.m; });
  list = pinSort(list, function (x) { return x.c.id; });
  var h = '<div class="menuov" id="cpOv"><div class="menupan cpk"><div class="row" style="justify-content:space-between;margin-bottom:4px"><b style="font-size:20px">골프장 고르기</b><span class="row" style="gap:6px"><button class="btn sm" id="cpEd">📌 정리</button><button class="btn sm" id="cpX">닫기 ✕</button></span></div>' +
    list.map(function (x) { return '<button class="course' + (x.c.id === r.course ? ' on' : '') + '" data-cp="' + esc(x.c.id) + '"><span class="ab num">' + esc(x.c.ab || '⛳') + '</span><span class="grow"><b style="font-size:17px">' + (isPin(x.c.id) ? '📌 ' : '') + esc(x.c.name) + '</b>' + (x.c.holes !== 18 ? ' <span class="muted">' + x.c.holes + '홀</span>' : '') + '</span><span class="cpm">' + (x.m != null ? (x.m < 400 ? '지금 여기' : miles(x.m) + '마일') : '') + '</span>' + (x.c.id === r.course ? '<span class="cpon">✓</span>' : '') + '</button>'; }).join('') +
    '<div class="cpsrch"><div class="cpl">찾기 <small>이름 앞 글자 · 도시 · 짚코드 (적은 타수는 남음)</small></div><div class="cpsb"><input id="acQ" class="sinput" placeholder="예: Sold · 07666"><button class="btn pri" id="cpFind">찾기</button><button class="btn" id="cpNear" aria-label="내 근처">📍</button></div></div>' +
    '<div class="muted" id="acOut" style="margin:6px 0 0"></div><div id="acList"></div>' +
    '</div></div>';
  document.body.insertAdjacentHTML('beforeend', h);
  acPickFor = { r: r, after: after };
  var srch = function () { var pn = $('#cpOv .cpk'); if (pn) { pn.classList.add('srch'); pn.scrollTop = 0; } };   /* 찾으면 위 목록은 접고 찾은 곳을 바로 보이게 */
  /* v73: 적는 대로 내 골프장 목록을 추림 (앞 글자·가운데 글자) */
  var filt = function () { var q = ($('#acQ').value || '').trim().toLowerCase(), pn = $('#cpOv .cpk'), any = 0; if (pn) pn.classList.remove('srch');
    document.querySelectorAll('#cpOv [data-cp]').forEach(function (b) { var c0 = course(b.dataset.cp), t = (c0.name + ' ' + (c0.town || '') + ' ' + (c0.ab || '')).toLowerCase(), ok = !q || t.indexOf(q) >= 0; b.style.display = ok ? '' : 'none'; if (ok) any++; });
    if ($('#acOut') && !$('#acList').innerHTML) $('#acOut').textContent = q && !any ? '내 목록에는 없습니다 — 「찾기」를 누르면 지도 자료에서 찾습니다' : ''; };
  $('#acQ').oninput = filt;
  $('#cpFind').onclick = function () { srch(); acFind(); };
  $('#acQ').onkeydown = function (e) { if (e.key === 'Enter') { srch(); acFind(); } };
  $('#cpNear').onclick = function () { srch(); acNear(); };
  var close = function () { var o = $('#cpOv'); if (o) o.remove(); acPickFor = null; };
  $('#cpEd').onclick = function () { close(); courseEditSheet(function () { pickCourseSheet(r, after); }); };
  $('#cpX').onclick = close; $('#cpOv').onclick = function (e) { if (e.target.id === 'cpOv') close(); };
  document.querySelectorAll('[data-cp]').forEach(function (b) {
    b.onclick = function () {
      var id = b.dataset.cp; close(); if (id === r.course) return;
      var nc = course(id), lost = Object.keys(r.holes).filter(function (n) { return +n > nc.holes && r.holes[n].done; }).length;
      if (lost && !confirm(nc.name + '는 ' + nc.holes + '홀입니다. ' + (nc.holes + 1) + '번 홀부터 적은 점수는 스코어카드에 보이지 않게 됩니다. 바꿀까요?')) return;
      switchCourse(r, id); toast('골프장을 ' + nc.name + '로 바꿨습니다'); if (after) after();
    };
  });
}
/* 저장된 라운드: 샷 위치로 보면 다른 골프장이면 알려 주기 */
function roundPlace(r) {
  var pts = [];
  Object.keys(r.holes || {}).forEach(function (n) { (r.holes[n].shots || []).forEach(function (s) { if (s.lat) pts.push([s.lat, s.lng]); }); });
  if (pts.length < 2) return null;
  var votes = {};
  pts.forEach(function (p) { var nb = nearestCourse(p); if (nb && nb.m < NEAR_M) votes[nb.c.id] = (votes[nb.c.id] || 0) + 1; });
  var best = null; Object.keys(votes).forEach(function (k) { if (!best || votes[k] > votes[best]) best = k; });
  return best && votes[best] >= pts.length / 2 ? best : null;
}
function roundPlaceBox(r) {
  var h = '<div class="row" style="margin:-4px 0 10px;gap:8px"><span class="muted grow" style="font-size:14px">골프장: <b style="color:var(--tx)">' + esc(course(r.course).name) + '</b></span><button class="btn sm" id="rcSwitch">골프장 바꾸기</button></div>';
  var w = roundPlace(r);
  if (w && w !== r.course) h = '<div class="warnbox"><b>📍 샷 위치로 보면 ' + esc(course(w).name) + '에서 치신 라운드입니다.</b> 지금은 ' + esc(course(r.course).name) + '로 저장돼 있습니다.<div class="grid g2" style="margin-top:8px"><button class="btn pri" id="rcFix" data-to="' + esc(w) + '">' + esc(course(w).name) + '로 바꾸기</button><button class="btn" id="rcSwitch">다른 골프장 고르기</button></div></div>';
  return h;
}
function bindRoundPlace(r) {
  var s = document.getElementById('rcSwitch'); if (s) s.onclick = function () { pickCourseSheet(r, function () { go(view); }); };
  var f = document.getElementById('rcFix'); if (f) f.onclick = function () { switchCourse(r, f.dataset.to); toast('골프장을 ' + course(f.dataset.to).name + '로 바꿨습니다'); go(view); };
}

/* ---------- ② 한 화면 라운드 ---------- */
var PD = null;   /* 아직 저장 안 한 이 홀의 점수 */
function pdOf(H, n, par) {
  if (PD && PD.n === n) return PD;
  PD = { n: n, score: H.done ? H.score : null, putts: H.putts != null ? H.putts : 2, pen: H.pen || 0, tee: H.tee || null, touched: false };
  return PD;
}
function pdScore(H, D, par) {   /* 타수: 직접 고친 값 → 기록한 샷+퍼트+벌타 → 파 */
  if (D.score != null) return D.score;
  if (H.shots.length) return H.shots.length + D.putts + D.pen;
  return par;
}
function scoreCls(s, par) { var d = s - par; return d <= -1 ? 'b' : d === 0 ? 'p' : d === 1 ? 'o' : d === 2 ? 'd' : 't'; }
/* 18홀 스코어표 (2026-12-19 정리안): 칸 위에 홀 번호와 작은 파, 아래 타수. 지금 홀 노랑, 누르면 그 홀로 */
function playGrid(r, c) {
  var out = '';
  [[1, 9], [10, 18]].forEach(function (rg) {
    if (rg[0] > c.holes) return;
    var last = Math.min(rg[1], c.holes), tp = 0, ts = 0, any = false, hd = '', sc = '';
    for (var n = rg[0]; n <= last; n++) {
      var H = r.holes[n] || {}, p = H.done && H.par ? H.par : parOf(c.id, n); tp += p;
      var cur = n === r.hole ? ' cur' : '';
      hd += '<button class="gh' + cur + '" data-gh="' + n + '"><b class="num">' + n + '</b><i class="num">' + p + '</i></button>';
      if (H.done) { ts += H.score; any = true; }
      sc += '<button class="gs' + cur + '" data-gh="' + n + '">' + (H.done ? '<span class="sb ' + scoreCls(H.score, p) + '">' + H.score + '</span>' : '') + '</button>';
    }
    var lab = c.holes <= 9 ? '합' : rg[0] === 1 ? 'OUT' : 'IN';
    hd += '<div class="gh gt"><b>' + lab + '</b><i class="num">' + tp + '</i></div>';
    sc += '<div class="gs gt num">' + (any ? ts : '') + '</div>';
    out += '<div class="g18" style="grid-template-columns:repeat(' + (last - rg[0] + 1) + ',minmax(0,1fr)) 36px">' + hd + sc + '</div>';
  });
  return out;
}
/* 화면 위 작은 줄: 양쪽 끝에 밀면 나오는 화면 이름, 가운데 메뉴 (2026-12-19 목사님: 아래 떠 있는 줄 없애고 밀기로) */
function rhint(v) {
  var i = ROUNDV.indexOf(v), L = ROUNDV[i - 1], R = ROUNDV[i + 1], c = S.cur ? course(S.cur.course) : null;
  return '<div class="rhint"><button class="rhl" ' + (L ? 'data-rv="' + L + '">◀ ' + ROUNDN[ROUNDV.indexOf(L)] : 'disabled>') + '</button>' +
    '<div class="rhc"><button class="rhmb" data-rmenu="1" aria-label="메뉴">☰</button>' + (c ? '<button class="rhcn" data-rcourse="1"><span>' + esc(c.name) + '</span><small>바꾸기</small></button>' : '') + '</div>' +
    '<button class="rhr" ' + (R ? 'data-rv="' + R + '">' + ROUNDN[ROUNDV.indexOf(R)] + ' ▶' : 'disabled>') + '</button></div>';
}
function playDist() {   /* 지금 거리: 앞·핀·뒤 (코스 밖이면 티에서) */
  var r = S.cur, n = r.hole, c = course(r.course), H = r.holes[n], gr = greenOf(c.id, n), p = here();
  var o = S.osm[c.id] && S.osm[c.id].holes[n], far = p && gr && meters(p, gr.c) > 1500, tee = o && o.line ? o.line[0] : null;
  var d = greenDist(gr, far ? tee : p), pin = H.pin || 'c', pd = d ? d.c : null;
  if (d && pin === 'f' && d.f != null) pd = Math.round((d.f + d.c) / 2);
  if (d && pin === 'b' && d.b != null) pd = Math.round((d.b + d.c) / 2);
  return { d: d, pd: pd, far: far, p: p, gr: gr, tee: tee, pin: pin };
}
function playScreen() {
  if (!S.cur) return go('cmap');
  startGPS();
  var r = S.cur, n = r.hole, c = course(r.course), H = r.holes[n], par = H.done && H.par ? H.par : parOf(c.id, n);
  var D = pdOf(H, n, par), score = pdScore(H, D, par), tot = totalTo(c.holes);
  if (!clubOf(sel) && S.bag.length) sel = S.bag[0].id;
  var hc = hcpOf(c.id, n), nx = n < c.holes;
  var h = '<div class="pv">';
  h += '<div class="pvtop2"><button class="pvcn" id="pvCourse"><span class="pvcf">⛳</span><span class="pvcnm">' + esc(c.name) + '</span><small>바꾸기</small></button><span class="pvmb0"></span></div>';
  h += '<div id="pvWarn"></div>';
  h += '<div class="pvhs"><button class="pvar" id="pvPrev" aria-label="이전 홀"' + (n > 1 ? '' : ' disabled') + '>◀</button>' +
    '<button class="pvhm' + (n > 9 ? ' two' : '') + '" id="pvGuide" aria-label="이 홀 공략"><b class="num">' + n + '</b><span class="pvbh">번 홀</span><span class="pvpk"><span>파 ' + par + '</span>' + (hc ? '<span>핸디 ' + hc + '</span>' : '') + '</span><span class="pvgi"><span>공략</span><span>›</span></span></button>' +
    '<button class="pvar" id="pvNext" aria-label="다음 홀"' + (nx ? '' : ' disabled') + '>▶</button></div>';
  h += '<div class="pvcard">' + playGrid(r, c) + '</div>';
  h += '<div class="pvd3" id="pvDist"><div><span>앞</span><b class="num" id="pvF">-</b></div><div class="c"><span id="pvCl">그린 가운데</span><b class="num" id="pvC">-</b></div><div><span>뒤</span><b class="num" id="pvB">-</b></div></div>';
  h += '<div class="pvrow"><span class="k">타수</span><button data-st="score:-1" aria-label="타수 빼기">−</button><b class="num' + (H.done || D.touched ? '' : ' pend') + '">' + score + '</b><button data-st="score:1" aria-label="타수 더하기">＋</button></div>';
  h += '<div class="pvtwo"><div class="pvmini"><span class="k">퍼트</span><button data-st="putts:-1" aria-label="퍼트 빼기">−</button><b class="num">' + D.putts + '</b><button data-st="putts:1" aria-label="퍼트 더하기">＋</button></div>' +
    '<div class="pvmini"><span class="k">벌타</span><button data-st="pen:-1" aria-label="벌타 빼기">−</button><b class="num">' + D.pen + '</b><button data-st="pen:1" aria-label="벌타 더하기">＋</button></div></div>';
  if (D.putts >= 3 || D.pen > 0) h += '<button class="pvrx" id="pvRx">📋 ' + (D.putts >= 3 ? '3퍼트' : '벌타') + ' 처방 보기 ›</button>';
  var saved = H.done && !D.touched;
  h += '<div class="pvbot"><button class="pvmap" id="pvMap" aria-label="홀 지도 보기">🗺 홀 지도</button><button class="pvsv' + (saved ? ' done' : '') + '" id="pvSave">' + (saved ? (nx ? '저장됨 ✓ · ' + (n + 1) + '번 홀로 ▶' : '저장됨 ✓ · 라운드 마치기') : (nx ? '저장하고 ' + (n + 1) + '번 홀로 ▶' : '저장하고 마치기')) + '</button></div>';
  h += '</div>';
  $('#app').innerHTML = h;
  document.body.classList.add('playv');
  var moveTo = function (k) { if (k < 1 || k > c.holes || k === r.hole) return; r.hole = k; PD = null; E = null; tapPt = null; selManual = false; save(); playScreen(); };
  $('#pvCourse').onclick = function () { pickCourseSheet(S.cur, playScreen); };
  $('#pvGuide').onclick = function () { holeGuide(); };
  if ($('#pvRx')) $('#pvRx').onclick = function () { rxView.mode = 'find'; rxView.q = D.putts >= 3 ? '퍼트' : 'OB'; rxView.st = ''; rxView.open = null; go('rx'); };
  $('#pvMap').onclick = function () { go('hole'); };
  $('#pvPrev').onclick = function () { moveTo(n - 1); };
  $('#pvNext').onclick = function () { moveTo(n + 1); };
  document.querySelectorAll('[data-gh]').forEach(function (b) { b.onclick = function () { moveTo(+b.dataset.gh); }; });
  document.querySelectorAll('[data-st]').forEach(function (b) {
    b.onclick = function () {
      var a = b.dataset.st.split(':'), k = a[0], v = +a[1];
      if (k === 'score') { D.score = Math.max(1, score + v); }
      else if (k === 'putts') { D.putts = Math.max(0, Math.min(6, D.putts + v)); }
      else { D.pen = Math.max(0, Math.min(5, D.pen + v)); }
      D.touched = true;
      if (H.done) writeHole(H, n, c, D, par);   /* 이미 저장한 홀은 고치면 바로 저장 */
      playScreen();
    };
  });
  $('#pvSave').onclick = function () {
    if (!H.done || D.touched) writeHole(H, n, c, D, par);   /* 저장 알림 글은 숫자를 가려서 뺌 — 표에 바로 보임 */
    if (n < c.holes) moveTo(n + 1);
    else if (confirm('18홀을 다 적으셨습니다. 라운드를 마치고 저장할까요?'.replace('18', c.holes))) finishRound();
    else playScreen();
  };
  updatePlay();
  fitPlay();
}
/* 화면 높이에 맞추기 (2026-12-18 목사님: 자세한 화면에서 저장 단추가 안 보임) — 넘치면 단계별로 줄임 */
function fitPlay() {
  var pv = document.querySelector('.pv'); if (!pv) return;
  pv.classList.remove('f1', 'f2', 'f3', 'f4');
  var dist = pv.querySelector('.pvd3');
  var ok = function () { return pv.scrollHeight <= pv.clientHeight + 1 && (!dist || dist.scrollHeight <= dist.clientHeight + 1); };
  ['f1', 'f2', 'f3', 'f4'].some(function (k) { if (ok()) return true; pv.classList.add(k); return false; });
}
window.addEventListener('resize', function () { if (view === 'play') fitPlay(); });
function writeHole(H, n, c, D, par) {
  var score = pdScore(H, D, par), gr = greenOf(c.id, n), last = H.shots[H.shots.length - 1];
  if (last && !last.d && gr) { last.d = yards([last.lat, last.lng], gr.c); last.approx = true; }
  var ms = (H.miss || []).filter(function (m) { return m.t !== 'putt3'; }); if (D.putts >= 3) ms.push({ t: 'putt3', s: 0 }); H.miss = ms;
  H.par = par; H.score = score; H.putts = D.putts; H.pen = D.pen; H.tee = par >= 4 ? D.tee : null; H.done = true;
  S.pars[c.id] = S.pars[c.id] || {}; S.pars[c.id][n] = par;
  D.score = score; D.touched = false;
  save();
}
function clubPick(then) {
  var h = '<div class="menuov" id="clOv"><div class="menupan"><div class="row" style="justify-content:space-between;margin-bottom:8px"><b style="font-size:20px">' + (then ? '클럽을 누르면 바로 기록됩니다' : '어느 클럽으로 치나요?') + '</b><button class="btn sm" id="clX">닫기 ✕</button></div>' +
    '<div class="grid g4">' + S.bag.map(function (k) { return '<button class="chip num' + (k.id === sel ? ' solid on' : '') + '" data-pc="' + esc(k.id) + '" style="height:56px;font-size:18px">' + esc(k.name) + '</button>'; }).join('') + '</div></div></div>';
  document.body.insertAdjacentHTML('beforeend', h);
  var close = function () { var o = $('#clOv'); if (o) o.remove(); };
  $('#clX').onclick = close; $('#clOv').onclick = function (e) { if (e.target.id === 'clOv') close(); };
  document.querySelectorAll('[data-pc]').forEach(function (b) { b.onclick = function () { selManual = true; close(); if (typeof setSel === 'function') setSel(b.dataset.pc); else sel = b.dataset.pc; if ($('#pvClub')) $('#pvClub').textContent = clubName(sel); if (typeof then === 'function') then(); }; });
}
var warnAsked = {};
function updatePlay() {
  if (!S.cur || view !== 'play' || !$('#pvC')) return;
  var wb0 = $('#pvWarn') ? $('#pvWarn').innerHTML : '';  /* v56: 위 알림 줄이 생기거나 없어지면 화면 다시 맞춤 */
  var r = S.cur, n = r.hole, c = course(r.course), H = r.holes[n], x = playDist(), d = x.d;
  $('#pvF').textContent = d && d.f != null ? du(d.f) : '-';
  $('#pvC').textContent = x.pd != null ? du(x.pd) : '-';
  $('#pvB').textContent = d && d.b != null ? du(d.b) : '-';
  $('#pvCl').textContent = x.far ? '티에서 · 그린 중간' : (x.pin === 'c' ? '그린 중간' : x.pin === 'f' ? '앞핀까지' : '뒤핀까지');
  /* 아래 한 줄: 위치 상태, 방금 친 거리, 추천 클럽 */
  var line = '';
  if (gpsErr === 1) line = '<span class="bad">📡 위치 허락이 꺼져 있습니다 — 메뉴 → 도움말</span>';
  else if (!x.p) line = '📡 위치 찾는 중… (하늘이 트인 곳에서 더 정확)';
  else if (x.far) line = '📡 지금 코스 밖 — 숫자는 티에서 잰 거리';
  else {
    var ls = H.shots[H.shots.length - 1];
    if (ls && !ls.noPos && ls.d == null && gpsAge() < 90000) { var dd = yards([ls.lat, ls.lng], x.p); if (dd >= 5) line = '🏌 친 거리 (' + esc(clubName(ls.club)) + ') <b class="num">' + du(dd) + '</b> · '; }
    var rec = recommend(x.pd); if (rec && x.pd) line += '추천 <b>' + esc(rec.a.club) + '</b> <span class="num">(' + du(rec.a.d) + ')</span> · ';
    line += '📡 ±' + du(Math.round(G.acc * YD)) + (UM() ? 'm' : '야드');
    var drv = H.shots.length === 0 && parOf(c.id, n) >= 4 ? S.bag.filter(function (k) { return /드라이버/.test(k.kind || '') || /^dr/i.test(k.id) || /^dr/i.test(k.name || ''); })[0] : null;   /* v83 */
    if (!selManual && drv) { if (drv.id !== sel) { sel = drv.id; if ($('#pvClub')) $('#pvClub').textContent = clubName(sel); } }
    else if (!selManual && x.pd && typeof swingFor === 'function') { var sw0 = swingFor(x.pd, H.shots.length === 0); if (sw0 && sw0.k.id !== sel) { sel = sw0.k.id; if ($('#pvClub')) $('#pvClub').textContent = clubName(sel); } }
  }
  if (!x.gr && !x.far) line = '이 홀 그린 위치가 없습니다 — 「지도」에서 그린을 한 번 눌러 저장 · ' + line;
  var inf = $('#pvInfo'); if (inf) inf.innerHTML = line;
  var w0 = $('#pvWarn'); if (w0 && gpsErr === 1 && !w0.innerHTML) w0.innerHTML = '<div class="pvwarn">📡 위치 허락이 꺼져 있어 거리가 안 나옵니다 — 메뉴 → 도움말</div>';
  /* 라운드 중 다른 골프장에 있으면 알림 (위치가 정확할 때만) */
  var w = $('#pvWarn');
  if (w && x.p && G && G.acc <= 150 && gpsAge() < 30000) {
    var here0 = courseDist(c, x.p), nb = nearestCourse(x.p);
    if (nb && nb.c.id !== c.id && nb.m < 1500 && here0 > NEAR_M) {
      var anyDone = Object.keys(r.holes).some(function (k) { return r.holes[k].done; });
      if (!anyDone && !warnAsked[nb.c.id]) { warnAsked[nb.c.id] = 1; switchCourse(r, nb.c.id); toast('📍 지금 계신 곳이 ' + nb.c.name + '여서 골프장을 바꿨습니다'); playScreen(); return; }
      if (!w.innerHTML && !r.noWarn) {
        w.innerHTML = '<div class="pvwarn pvw1"><span class="grow">📍 <b>' + esc(nb.c.name) + '</b>에 계신가요?</span><button class="btn sm pri" id="pvFix">바꾸기</button><button class="btn sm" id="pvNoW" aria-label="알림 끄기">✕</button></div>';
        $('#pvNoW').onclick = function () { r.noWarn = 1; save(); w.innerHTML = ''; fitPlay(); };
        $('#pvFix').onclick = function () { switchCourse(r, nb.c.id); toast('골프장을 ' + nb.c.name + '로 바꿨습니다 — 적은 점수는 그대로'); playScreen(); };
      }
    } else w.innerHTML = '';
  }
  if ($('#pvWarn') && $('#pvWarn').innerHTML !== wb0) fitPlay();
}

/* ---------- 공략·처방 잇기 (2026-12-19 정리안) ---------- */
/* ① 이 홀 공략 카드: 홀 번호를 누르면 — 공략 메모·지난 실수·처방 한 장 */
function holeGuide() {
  var r = S.cur; if (!r) return;
  var n = r.hole, c = course(r.course), par = parOf(c.id, n), pl = S.plans && S.plans[c.id] && S.plans[c.id][n];
  var hl = typeof histLine === 'function' ? histLine(c.id, n) : '';
  var body = function () {
    var s = typeof situation === 'function' && RX ? situation() : null, it = s && s.items[0];
    var x = '<div class="menuov" id="hgOv"><div class="menupan hg"><div class="row" style="justify-content:space-between;margin-bottom:6px"><b style="font-size:21px">' + n + '번 홀 공략 <span class="muted" style="font-size:15px">파 ' + par + '</span></b><button class="btn sm" id="hgX">닫기 ✕</button></div>';
    var hd = typeof holeDataSafe === 'function' ? holeDataSafe(c, n) : null;
    if (hd) x += '<div class="hdtab sm">' + hd.rows.filter(function (r) { return /특이점|도그렉|드라이버|티샷|내 메모|그린 경사/.test(r.k); }).map(function (r) { return '<div class="hdr' + (r.t ? ' ' + r.t : '') + '"><span>' + esc(r.k) + '</span><b>' + esc(r.v) + '</b></div>'; }).join('') + '</div>';
    x += '<div class="hgsec hgpl"><b>🧠 공략</b>' + (pl ? '<div class="plant">' + esc(pl.t) + '</div>' : (typeof canPlan === 'function' && canPlan(c, n) ? '<button class="btn full" id="hgMk">공략 만들기 · 약 3센트</button><div class="muted" id="hgOut"></div>' : '<div class="muted">지도 자료에 이 홀이 없어 공략을 만들 수 없습니다.</div>')) + '</div>';
    if (hl) x += '<div class="hgsec"><b>📌 지난번 이 홀</b><div>' + hl + '</div></div>';
    x += '<div class="pvtwo2">' + (it ? '<button class="btn" id="hgRx" data-rxi="' + RX.items.indexOf(it) + '">처방 자세히 ›</button>' : '') + '<button class="btn" id="hgAll"' + (it ? '' : ' style="grid-column:1/-1"') + '>이 홀 자세히 ›</button></div></div></div>';
    var o = $('#hgOv'); if (o) o.remove();
    document.body.insertAdjacentHTML('beforeend', x);
    var close = function () { var q = $('#hgOv'); if (q) q.remove(); };
    $('#hgX').onclick = close; $('#hgOv').onclick = function (e) { if (e.target.id === 'hgOv') close(); };
    $('#hgAll').onclick = function () { close(); guideHole = n; guideTab = ''; go('guide'); };
    if ($('#hgRx')) $('#hgRx').onclick = function () { close(); rxView.mode = 'find'; rxView.q = ''; rxView.st = ''; rxView.open = +$('#hgRx').dataset.rxi; go('rx'); };
    if ($('#hgMk')) $('#hgMk').onclick = function () { $('#hgOut').textContent = 'Claude가 쓰는 중…'; makePlan(c, n).then(function () { pl = S.plans[c.id][n]; body(); }).catch(function (e) { if ($('#hgOut')) $('#hgOut').textContent = '만들지 못했습니다: ' + e.message; }); };
  };
  if (!RX && typeof loadRx === 'function') loadRx().then(body).catch(body); else body();
  if (typeof holeDataReady === 'function') { var ev0 = typeof hdElevSig === 'function' ? hdElevSig(c, n) : ''; holeDataReady(c, n).then(function () { if ($('#hgOv') && hdElevSig(c, n) !== ev0) body(); }); }
}
/* ② 샷을 기록한 뒤: 지금 자리에 맞는 처방 한 장을 작게 (누르면 자세히, 저절로 사라짐) */
var shotTipT = null;
function shotTip() {
  if (view !== 'hole' || typeof situation !== 'function') return;
  var show = function () {
    var s = RX ? situation() : null, it = s && s.items[0]; if (!it) return;
    var a = rxAns(it), old = $('#shotTip'); if (old) old.remove();
    var tt = $('.toast'); if (tt) tt.style.display = 'none';
    document.body.insertAdjacentHTML('beforeend', '<button class="shottip" id="shotTip"><b>📋 ' + esc(it.sit) + '</b><span>' + esc(a.do || a.say || '') + '</span><i>자세히 ›</i></button>');
    $('#shotTip').onclick = function () { this.remove(); rxView.mode = 'find'; rxView.q = ''; rxView.st = ''; rxView.open = RX.items.indexOf(it); go('rx'); };
    clearTimeout(shotTipT); shotTipT = setTimeout(function () { var t = $('#shotTip'); if (t) t.remove(); }, 9000);
  };
  if (!RX && typeof loadRx === 'function') loadRx().then(show).catch(function () {}); else show();
}
/* ③ 라운드를 마친 뒤 요약: 타수·퍼트, 가장 많이 잃은 곳, 처방 두 장, 책, 코치 */
function roundSummary(r) {
  var c = course(r.course), s = roundSum(r), putts = 0;
  Object.keys(r.holes).forEach(function (k) { var H = r.holes[k]; if (H.done && H.putts != null) putts += H.putts; });
  var h = '<div class="pv rsum"><div class="pvtop2"><div class="pvcn" style="pointer-events:none"><span class="pvcf">⛳</span><span class="pvcnm">' + esc(c.name) + '</span></div><span class="pvmb0"></span></div>';
  h += '<h2 style="margin:0;font-size:21px">오늘 라운드</h2>';
  h += '<div class="rcsum"><div><span>' + s.played + '홀</span><b class="num">' + (s.score || '-') + '</b></div><div><span>파보다</span><b class="num g">' + (s.played ? fmtRel(s.score - s.par) : '-') + '</b></div><div><span>퍼트</span><b class="num">' + putts + '</b></div></div>';
  var worst = null;
  if (typeof sgRounds === 'function' && typeof SG_CAT !== 'undefined') { var t = sgRounds([r]); if (t.holes) worst = SG_CAT.map(function (x) { return { c: x, v: t[x.k] / t.holes * 18 }; }).sort(function (a, b) { return a.v - b.v; })[0]; }
  h += '<div class="hgsec"><b>📉 가장 많이 잃은 곳</b><div>' + (worst ? esc(worst.c.t) + ' <span class="muted">(18홀에 ' + Math.abs(worst.v).toFixed(1) + '타 · ' + esc(worst.c.ch || '') + ')</span>' : '<span class="muted">샷을 더 기록하면 나옵니다.</span>') + '</div></div>';
  var cq = function (k, ic, t) { var v = r.chk && r.chk[k]; return '<div class="rsq"><span>' + ic + ' ' + t + '</span><span class="rsqb"><button data-chk="' + k + ':1" class="' + (v === 1 ? 'on' : '') + '">맞음</button><button data-chk="' + k + ':0" class="' + (v === 0 ? 'on no' : '') + '">안 맞음</button></span></div>'; };
  h += '<div class="hgsec rschk"><b>✅ 라운드 뒤 점검</b> <span class="muted">세 가지만</span>' + cq('d', '📏', '거리가 말뚝과 맞았나') + cq('g', '📡', '내 자리·골프장이 맞았나') +
    '<div class="rsq"><span>💾 기록 저장 ✓ · 백업 <b id="rsBkS"></b></span><span class="rsqb"><button id="rsBk">백업 파일 저장</button></span></div>' + (r.chk && r.chk.note ? '<div class="muted">메모: ' + esc(r.chk.note) + '</div>' : '') + '</div>';
  h += '<div class="hgsec" id="rsRx"><b>📋 처방 한 장</b><div class="muted">불러오는 중…</div></div>';
  h += '<div class="grow"></div><div class="rsbt"><button class="btn" id="rsCard">📋 스코어카드</button><button class="btn" id="rsBook">📚 책</button><button class="btn" id="rsCoach">💬 코치</button></div></div>';
  $('#app').innerHTML = h; document.body.classList.add('playv');
  var tt = $('.toast'); if (tt) tt.style.display = 'none';   /* 위에 '오늘 라운드'가 있으니 알림은 숨김 */
  rsBkShow.r = r; rsBkShow();
  $('#rsBk').onclick = function () { doBackup(); };
  document.querySelectorAll('[data-chk]').forEach(function (b) { b.onclick = function () {
    var a = b.dataset.chk.split(':'); r.chk = r.chk || {}; r.chk[a[0]] = +a[1];
    if (!+a[1]) { var nt = prompt('어느 홀에서 얼마나 달랐나요? (비워도 됩니다)', r.chk.note || ''); if (nt != null) r.chk.note = nt.trim().slice(0, 200); }
    save(); roundSummary(r); }; });
  $('#rsCard').onclick = function () { cardPick = r.id; go('card'); };
  $('#rsBook').onclick = function () { go('books'); };
  $('#rsCoach').onclick = function () { go('coach'); };
  var fill = function () {
    var box = $('#rsRx'); if (!box || !RX) return;
    var st = worst ? worst.c.st : '4 퍼팅', its = RX.items.filter(function (x) { return x.stage === st; }).slice(0, 1);
    box.innerHTML = '<b>📋 처방 한 장</b>' + its.map(function (it) { var a = rxAns(it); return '<button class="rxnt" data-rxi="' + RX.items.indexOf(it) + '">' + esc(it.sit) + ' ›</button><div class="muted" style="margin:0 0 6px">' + esc(a.do || '') + '</div>'; }).join('');
    box.querySelectorAll('[data-rxi]').forEach(function (b) { b.onclick = function () { rxView.mode = 'find'; rxView.q = ''; rxView.st = ''; rxView.open = +b.dataset.rxi; go('rx'); }; });
  };
  if (!RX && typeof loadRx === 'function') loadRx().then(fill).catch(function () {}); else fill();
}

/* ---------- ③ 옆에서 나오는 메뉴 ---------- */
function openMenu() {
  var r = S.cur, c = r ? course(r.course) : null;
  var it = function (go_, ic, name, sub) { return '<button class="sdit" data-mgo="' + go_ + '"><span class="sdic">' + ic + '</span><span class="grow"><b>' + name + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</span></button>'; };
  /* 작은 칸 (v48: 메뉴도 한 화면에 — 자주 안 쓰는 것은 3칸 바둑판으로) */
  var sq = function (go_, ic, name) { return '<button class="sdsq" data-mgo="' + go_ + '"><span>' + ic + '</span><b>' + name + '</b></button>'; };
  var h = '<div class="sdov" id="menuOv"><div class="sdpan">';
  /* v72 (12-25 목사님: 메뉴가 직관적이지 않음): 라운드 중 6개만 크게, 나머지는 「더 보기」 안에. 라운드 밖은 탭에 없는 것만 */
  if (r) {
    h += '<div class="sdhead"><div class="muted" style="font-size:16px;font-weight:700">' + esc(c.name) + ' · ' + r.hole + '번 홀</div></div>';
    h += it('hole', '🗺', '홀 지도', view === 'hole' ? '지금 화면' : '') + it('guide', '📖', '공략집', view === 'guide' ? '지금 화면' : '') + it('@guide', '🧠', '이 홀 공략', '') + it('coach', '💬', '코치에게 묻기', '') + it('@course', '📍', '골프장 바꾸기', '') + it('play', '⛳', '스코어 화면', view === 'play' ? '지금 화면' : '');
    h += '<div class="sdfinw"><button class="sdfin" id="sdFin">라운드 마치기</button></div>';
    h += '<div class="sdgrid sdtwo">' + sq('clubs', '🎯', '내 클럽') + sq('clubs:set', '⚙', '설정') + '</div>';   /* v87: 내 클럽·설정을 늘 보이게 */
    h += '<button class="sdmore" id="sdMore">더 보기 ▾</button><div class="sdgrid" id="sdGrid" hidden>' + sq('end', '✏️', '자세히 적기') + (view === 'hole' ? sq('@sheet', '🔎', '지도 자세히') : sq('cmap', '🗺', '코스 지도')) + sq('card', '📋', '스코어카드') + sq('rx', '🩺', '처방') + sq('books', '📚', '책') + sq('stats', '📊', '분석') + '</div>';
  } else {
    h += '<div class="sdhead"><button class="sdfin" id="sdStart">⛳ 라운드 시작</button></div>';
    h += it('cmap', '🗺', '코스 지도', '') + it('home', '⛳', '골프장 · 티 고르기', '') + it('clubs', '🎯', '내 클럽 거리', '') + it('clubs:set', '⚙', '설정', '') + it('@cedit', '📌', '골프장 정리', '고정 · 지우기') + it('@entry', '✏️', '지난 라운드 넣기', '');
  }
  h += '</div></div>';
  document.body.insertAdjacentHTML('beforeend', h);
  var ov = $('#menuOv'); requestAnimationFrame(function () { ov.classList.add('open'); });
  var close = function () { var o = $('#menuOv'); if (o) o.remove(); };
  ov.onclick = function (e) { if (e.target.id === 'menuOv') close(); };
  var f = $('#sdFin'); if (f) f.onclick = function () { close(); if (confirm('라운드를 마치고 저장할까요?')) finishRound(); };
  var s = $('#sdStart'); if (s) s.onclick = function () { close(); startRoundHere(); };
  document.querySelectorAll('[data-mgo]').forEach(function (b) { b.onclick = function () { close(); var g = b.dataset.mgo; if (g === '@course') pickCourseSheet(S.cur, function () { go('play'); }); else if (g === '@guide') holeGuide(); else if (g === '@sheet') { if (typeof setSheet === 'function') setSheet(true); } else if (g === '@cedit') courseEditSheet(function () { go(view); }); else if (g === '@entry') { ENT = null; go('entry'); } else if (g === 'clubs' || g === 'clubs:set') { clubsTab = g === 'clubs' ? 'bag' : 'set'; go('clubs'); } else go(g); }; });
  var mr = $('#sdMore'); if (mr) mr.onclick = function () { var gd = $('#sdGrid'); gd.hidden = !gd.hidden; mr.textContent = gd.hidden ? '더 보기 ▾' : '접기 ▴'; };
}

/* ---------- ④ 옆으로 밀어 화면 바꾸기 (2026-12-18 목사님: 옆으로 밀면 화면 3개쯤 나와야) ----------
   라운드 중: 지도 ↔ 스코어 ↔ 스코어카드. 아래 점 단추로도 바꿈. 지도 위를 미는 것은 지도 움직이기라 빼고, 왼쪽 숫자 칸·아래 단추 줄에서 밈 */
/* 2026-12-19 목사님: 손가락을 왼쪽으로 밀면 지도, 오른쪽으로 밀면 스코어카드. 스코어가 가운데(기본). 아래 떠 있는 줄은 없앰 */
var ROUNDV = ['play', 'hole'], ROUNDN = ['스코어', '지도'];   /* 스코어카드 화면은 없앰 (12-19 정리안) — 스코어 화면 18홀 표로 대신 */
function rdots() {
  var old = document.getElementById('rdots'); if (old) old.remove();
  if (!S.cur || ROUNDV.indexOf(view) < 0) return;
}
/* 위 작은 줄 단추: 화면을 다시 그려도 늘 듣게 문서 전체에서 받음 */
document.addEventListener('click', function (e) {
  var b = e.target.closest && e.target.closest('.rhint button'); if (!b || b.disabled) return;
  if (b.dataset.rmenu) openMenu();
  else if (b.dataset.rcourse) { var v0 = view; pickCourseSheet(S.cur, function () { go(v0); }); }
  else if (b.dataset.rv) rgo(b.dataset.rv);
});
function rgo(v) { if (v === view) return; if (v === 'card') cardPick = null; go(v); }
var swp = null;
document.addEventListener('touchstart', function (e) {
  swp = null;
  if (!S.cur || ROUNDV.indexOf(view) < 0 || e.touches.length !== 1) return;
  var t = e.target;
  if (t.closest && (t.closest('#map') || t.closest('.menuov') || t.closest('.sdov') || t.closest('.sheet.open') || t.closest('input'))) return;
  swp = { x: e.touches[0].clientX, y: e.touches[0].clientY, t: Date.now() };
}, { passive: true });
document.addEventListener('touchend', function (e) {
  if (!swp) return; var s = swp; swp = null;
  var dx = e.changedTouches[0].clientX - s.x, dy = e.changedTouches[0].clientY - s.y;
  if (Math.abs(dx) < 60 || Math.abs(dy) > Math.abs(dx) * 0.7 || Date.now() - s.t > 800) return;
  var i = ROUNDV.indexOf(view), j = i + (dx < 0 ? 1 : -1);
  if (j < 0 || j >= ROUNDV.length) return;
  rgo(ROUNDV[j]);
}, { passive: true });

/* 사파리 탭에서 열었을 때(홈 화면 아이콘이 아닐 때): 아래 사파리 주소 막대가 단추를 가리지 않게 여유를 둠 */
if (/iPhone|iPad|iPod/.test(navigator.userAgent) && !navigator.standalone && !(window.matchMedia && matchMedia('(display-mode: standalone)').matches)) document.documentElement.classList.add('insafari');

/* v49 (12-19 목사님: ☰ 메뉴는 모든 창에 있으면 헷갈리지 않음) — 모든 화면 오른쪽 위 같은 자리에 ☰ 하나.
   공략 카드·골프장 창 위에서도 보이고, 누르면 열린 창을 닫고 옆 메뉴를 엶 (메뉴가 열려 있으면 닫음) */
(function () {
  var b = document.getElementById('menuAll'); if (!b) return;
  b.onclick = function () {
    var mo = document.getElementById('menuOv'); if (mo) { mo.remove(); return; }
    document.querySelectorAll('.menuov').forEach(function (o) { o.remove(); }); if (typeof acPickFor !== 'undefined') acPickFor = null;
    openMenu();
  };
})();

/* v73: 라운드 뒤 점검 — 백업 상태 보이기, 지금까지 점검 모으기 */
function rsBkShow() { var r = rsBkShow.r, e = $('#rsBkS'), b = $('#rsBk'); if (!r || !e) return; var ok = (S.lastBackup || 0) >= (r.end || r.id); e.textContent = ok ? '했음 ✓' : '안 함'; e.style.color = ok ? '#1E5A3A' : '#B4461B'; if (b) { b.textContent = ok ? '다시 백업' : '백업 파일 저장'; b.className = ok ? '' : 'pri'; } }
function chkSum() {
  var n = 0, d1 = 0, d0 = 0, g1 = 0, g0 = 0;
  S.rounds.forEach(function (r) { var k = r.chk; if (!k) return; n++; if (k.d === 1) d1++; if (k.d === 0) d0++; if (k.g === 1) g1++; if (k.g === 0) g0++; });
  return n ? '코스 점검 ' + n + '라운드: 거리 맞음 ' + d1 + ' · 안 맞음 ' + d0 + ' / GPS 맞음 ' + g1 + ' · 안 맞음 ' + g0 : '';
}

/* ---------- v84: 이번 홀 샷 목록 — 클럽 고치기 · 지우기 · 빠진 샷 넣기 ---------- */
function shotFix(H, i) {            /* i번째 앞 샷의 거리를 다시 잼 (자리 모르는 샷이 끼면 비움) */
  var a = H.shots[i], b = H.shots[i + 1]; if (!a) return;
  if (!b) { delete a.d; return; }
  if (a.noPos || b.noPos) a.d = null; else a.d = yards([a.lat, a.lng], [b.lat, b.lng]);
}
function shotPickClub(title, cur, cb) {
  var h = '<div class="menuov" id="scOv" style="z-index:3100"><div class="menupan"><div class="row" style="justify-content:space-between;margin-bottom:8px"><b style="font-size:20px">' + esc(title) + '</b><button class="btn sm" id="scX">닫기 ✕</button></div>' +
    '<div class="grid g4">' + S.bag.map(function (k) { return '<button class="chip num' + (k.id === cur ? ' solid on' : '') + '" data-sc="' + esc(k.id) + '" style="height:56px;font-size:18px">' + esc(k.name) + '</button>'; }).join('') + '</div></div></div>';
  document.body.insertAdjacentHTML('beforeend', h);
  var close = function () { var o = $('#scOv'); if (o) o.remove(); };
  $('#scX').onclick = close; $('#scOv').onclick = function (e) { if (e.target.id === 'scOv') close(); };
  document.querySelectorAll('[data-sc]').forEach(function (b) { b.onclick = function () { close(); cb(b.dataset.sc); }; });
}
function shotsSheet() {
  if (!S.cur) return;
  var o0 = $('#shOv'); if (o0) o0.remove();
  var H = S.cur.holes[S.cur.hole], sh = H.shots, bs = 'style="height:48px;min-width:58px;padding:0 8px;font-size:16px;font-weight:800;border-radius:10px;border:1.5px solid #C9D2CB;background:#fff;color:#1E5A3A"';
  var h = '<div class="menuov" id="shOv"><div class="menupan"><div class="row" style="justify-content:space-between;margin-bottom:6px"><b style="font-size:20px">' + S.cur.hole + '번 홀 · 저장한 샷 ' + sh.length + '개</b><button class="btn sm" id="shX">닫기 ✕</button></div>';
  if (!sh.length) h += '<p class="muted" style="font-size:16px;margin:6px 0 10px">아직 저장한 샷이 없습니다.</p>';
  h += sh.map(function (s, i) {
    return '<div class="row" style="gap:6px;padding:5px 0;border-top:1px solid #E2E6E0"><b class="num" style="font-size:20px;width:26px;text-align:center;color:#1E5A3A">' + (i + 1) + '</b>' +
      '<span class="grow" style="font-size:18px;font-weight:800">' + esc(clubName(s.club)) + ' <small style="font-weight:600;color:#4A564E">' + (s.noPos ? '자리 모름' : (s.d ? du(s.d) + '야드' : '')) + '</small></span>' +
      '<button ' + bs + ' data-shc="' + i + '">클럽</button><button ' + bs.replace('#1E5A3A', '#B4461B') + ' data-shd="' + i + '">지우기</button><button ' + bs + ' data-shi="' + i + '">앞에<br>넣기</button></div>';
  }).join('');
  h += '<button class="btn full" id="shAdd" style="margin-top:10px;height:52px;font-size:18px">＋ 맨 뒤에 빠진 샷 넣기</button>' +
    '<p class="muted" style="font-size:14px;margin:8px 0 0">넣은 샷은 친 자리를 몰라 거리를 비워 둡니다. 클럽만 남습니다.</p></div></div>';
  document.body.insertAdjacentHTML('beforeend', h);
  var close = function () { var o = $('#shOv'); if (o) o.remove(); };
  var done = function (msg) { save(); if (msg) toast(msg); if (view === 'hole' && typeof hole === 'function') hole(); shotsSheet(); };
  $('#shX').onclick = close; $('#shOv').onclick = function (e) { if (e.target.id === 'shOv') close(); };
  var ins = function (at) {
    shotPickClub((at + 1) + '번째로 넣을 샷의 클럽', null, function (id) {
      var nb = sh[at] || sh[at - 1], q = nb ? [nb.lat, nb.lng] : (typeof here === 'function' && here()) || [0, 0];
      sh.splice(at, 0, { club: id, lat: q[0], lng: q[1], t: nb ? nb.t - (sh[at] ? 1 : -1) : Date.now(), noPos: true, d: null });
      if (at > 0) shotFix(H, at - 1);
      done((at + 1) + '번째에 ' + clubName(id) + ' 샷을 넣었습니다');
    });
  };
  document.querySelectorAll('[data-shc]').forEach(function (b) { b.onclick = function () { var i = +b.dataset.shc; shotPickClub((i + 1) + '번째 샷의 클럽 고치기', sh[i].club, function (id) { sh[i].club = id; done((i + 1) + '번째 샷을 ' + clubName(id) + '(으)로 고쳤습니다'); }); }; });
  document.querySelectorAll('[data-shd]').forEach(function (b) { b.onclick = function () { var i = +b.dataset.shd; if (!confirm((i + 1) + '번째 샷(' + clubName(sh[i].club) + ')을 지울까요?')) return; sh.splice(i, 1); if (i > 0) shotFix(H, i - 1); done((i + 1) + '번째 샷을 지웠습니다'); }; });
  document.querySelectorAll('[data-shi]').forEach(function (b) { b.onclick = function () { ins(+b.dataset.shi); }; });
  $('#shAdd').onclick = function () { ins(sh.length); };
}
