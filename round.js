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
function nearestCourse(p) {
  var list = COURSES.map(function (c) { return { c: c, m: courseDist(c, p) }; });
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
      if (nb && nb.m < NEAR_M && nb.c.id !== S.pick.course && !S.cur) { S.pick.course = nb.c.id; save(); toast('📍 지금 계신 곳: ' + nb.c.name); if (redraw) redraw(); }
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
/* 골프장 고르기 판 — 가까운 순서 (위치를 알면) */
function pickCourseSheet(r, after) {
  var p = here() || (G ? [G.lat, G.lng] : null);
  var list = COURSES.map(function (c) { return { c: c, m: p ? courseDist(c, p) : null }; });
  if (p) list.sort(function (a, b) { return a.m - b.m; });
  var h = '<div class="menuov" id="cpOv"><div class="menupan"><div class="row" style="justify-content:space-between;margin-bottom:6px"><b style="font-size:20px">어느 골프장인가요?</b><button class="btn sm" id="cpX">닫기 ✕</button></div>' +
    '<p class="muted" style="font-size:14px;margin:0 0 8px">' + (r === S.cur ? '이번 라운드' : '이 라운드') + '의 골프장을 바꿉니다. 적은 타수·퍼트는 그대로 남고, 파는 새 골프장 것으로 바뀝니다.</p>' +
    list.map(function (x) { return '<button class="course' + (x.c.id === r.course ? ' on' : '') + '" data-cp="' + esc(x.c.id) + '"><span class="ab num">' + esc(x.c.ab || '⛳') + '</span><span class="grow"><b style="font-size:17px">' + esc(x.c.name) + '</b><br><span class="muted">' + esc(x.c.town || '') + ' · ' + x.c.holes + '홀' + (x.m != null ? ' · <b>' + (x.m < 400 ? '지금 여기' : miles(x.m) + '마일') + '</b>' : '') + (x.c.id === r.course ? ' · 지금 고른 곳' : '') + '</span></span></button>'; }).join('') +
    '</div></div>';
  document.body.insertAdjacentHTML('beforeend', h);
  var close = function () { var o = $('#cpOv'); if (o) o.remove(); };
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
/* 18홀 스코어표 (2026-12-19 목사님: 18홀 전부, 줄 맞춤) — 홀·파·타수(·퍼트) */
function playGrid(r, c, putts) {
  var out = '';
  [[1, 9], [10, 18]].forEach(function (rg) {
    if (rg[0] > c.holes) return;
    var last = Math.min(rg[1], c.holes), tp = 0, ts = 0, tt = 0, any = false, anyP = false;
    var hd = '<div class="gk hd">홀</div>', pr = '<div class="gk">파</div>', sc = '<div class="gk">타수</div>', pt = '<div class="gk">퍼트</div>';
    for (var n = rg[0]; n <= last; n++) {
      var H = r.holes[n] || {}, p = H.done && H.par ? H.par : parOf(c.id, n); tp += p;
      var cur = n === r.hole ? ' cur' : '';
      hd += '<button class="gc hd' + cur + '" data-gh="' + n + '">' + n + '</button>';
      pr += '<button class="gc' + cur + '" data-gh="' + n + '">' + p + '</button>';
      if (H.done) { ts += H.score; any = true; }
      sc += '<button class="gc' + cur + '" data-gh="' + n + '">' + (H.done ? '<span class="sb ' + scoreCls(H.score, p) + '">' + H.score + '</span>' : '') + '</button>';
      if (H.done && H.putts != null) { tt += H.putts; anyP = true; }
      pt += '<button class="gc' + cur + '" data-gh="' + n + '">' + (H.done && H.putts != null ? H.putts : '') + '</button>';
    }
    var lab = c.holes <= 9 ? '합' : rg[0] === 1 ? 'OUT' : 'IN';
    hd += '<div class="gc hd gt">' + lab + '</div>'; pr += '<div class="gc gt">' + tp + '</div>'; sc += '<div class="gc gt">' + (any ? ts : '') + '</div>'; pt += '<div class="gc gt">' + (anyP ? tt : '') + '</div>';
    out += '<div class="g18" style="grid-template-columns:var(--gk) repeat(' + (last - rg[0] + 1) + ',minmax(0,1fr)) var(--gt)">' + hd + pr + sc + (putts ? pt : '') + '</div>';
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
  var h = '<div class="pv">' + rhint('play');
  h += '<div id="pvWarn"></div>';
  h += '<div class="pvhs"><button class="pvar" id="pvPrev" aria-label="이전 홀"' + (n > 1 ? '' : ' disabled') + '>◀</button>' +
    '<div class="pvh3"><div><span>홀</span><b class="num">' + n + '</b></div><div><span>파</span><b class="num">' + par + '</b></div><div><span>핸디</span><b class="num">' + (hc || '-') + '</b></div></div>' +
    '<button class="pvar" id="pvNext" aria-label="다음 홀"' + (nx ? '' : ' disabled') + '>▶</button></div>';
  h += '<div class="pvcard">' + playGrid(r, c, false) + '</div>';
  h += '<div class="pvd" id="pvDist"><div class="pvdc"><span id="pvCl">그린 가운데</span><b class="num" id="pvC">-</b></div>' +
    '<div class="pvdfb"><div><span>앞</span><b class="num" id="pvF">-</b></div><div><span>뒤</span><b class="num" id="pvB">-</b></div></div></div>';
  var stp = function (k, lab, v, cls) { return '<div class="pvst3"><span>' + lab + '</span><b class="num' + (cls || '') + '">' + v + '</b><div><button data-st="' + k + ':-1" aria-label="' + lab + ' 빼기">−</button><button data-st="' + k + ':1" aria-label="' + lab + ' 더하기">＋</button></div></div>'; };
  h += '<div class="pvs3">' + stp('score', '타수', score, H.done || D.touched ? '' : ' pend') + stp('putts', '퍼트', D.putts) + stp('pen', '벌타', D.pen) + '</div>';
  var saved = H.done && !D.touched;
  h += '<button class="pvsv' + (saved ? ' done' : '') + '" id="pvSave">' + (saved ? (nx ? '저장됨 ✓ · ' + (n + 1) + '번 홀로 ▶' : '저장됨 ✓ · 라운드 마치기') : (nx ? '저장하고 ' + (n + 1) + '번 홀로 ▶' : '저장하고 마치기')) + '</button>';
  h += '</div>';
  $('#app').innerHTML = h;
  document.body.classList.add('playv');
  var moveTo = function (k) { if (k < 1 || k > c.holes || k === r.hole) return; r.hole = k; PD = null; E = null; tapPt = null; selManual = false; save(); playScreen(); };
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
  pv.classList.remove('f1', 'f2', 'f3');
  var dist = pv.querySelector('.pvd');
  var ok = function () { return pv.scrollHeight <= pv.clientHeight + 1 && (!dist || dist.scrollHeight <= dist.clientHeight + 2); };
  ['f1', 'f2', 'f3'].some(function (k) { if (ok()) return true; pv.classList.add(k); return false; });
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
function clubPick() {
  var h = '<div class="menuov" id="clOv"><div class="menupan"><div class="row" style="justify-content:space-between;margin-bottom:8px"><b style="font-size:20px">어느 클럽으로 치나요?</b><button class="btn sm" id="clX">닫기 ✕</button></div>' +
    '<div class="grid g4">' + S.bag.map(function (k) { return '<button class="chip num' + (k.id === sel ? ' solid on' : '') + '" data-pc="' + esc(k.id) + '" style="height:56px;font-size:18px">' + esc(k.name) + '</button>'; }).join('') + '</div></div></div>';
  document.body.insertAdjacentHTML('beforeend', h);
  var close = function () { var o = $('#clOv'); if (o) o.remove(); };
  $('#clX').onclick = close; $('#clOv').onclick = function (e) { if (e.target.id === 'clOv') close(); };
  document.querySelectorAll('[data-pc]').forEach(function (b) { b.onclick = function () { selManual = true; close(); if (typeof setSel === 'function') setSel(b.dataset.pc); else sel = b.dataset.pc; if ($('#pvClub')) $('#pvClub').textContent = clubName(sel); }; });
}
var warnAsked = {};
function updatePlay() {
  if (!S.cur || view !== 'play' || !$('#pvC')) return;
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
    if (ls && ls.d == null && gpsAge() < 90000) { var dd = yards([ls.lat, ls.lng], x.p); if (dd >= 5) line = '🏌 친 거리 (' + esc(clubName(ls.club)) + ') <b class="num">' + du(dd) + '</b> · '; }
    var rec = recommend(x.pd); if (rec && x.pd) line += '추천 <b>' + esc(rec.a.club) + '</b> <span class="num">(' + du(rec.a.d) + ')</span> · ';
    line += '📡 ±' + du(Math.round(G.acc * YD)) + (UM() ? 'm' : '야드');
    if (!selManual && x.pd && typeof swingFor === 'function') { var sw0 = swingFor(x.pd, H.shots.length === 0); if (sw0 && sw0.k.id !== sel) { sel = sw0.k.id; if ($('#pvClub')) $('#pvClub').textContent = clubName(sel); } }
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
      if (!w.innerHTML) {
        w.innerHTML = '<div class="pvwarn"><span class="grow">📍 지금 <b>' + esc(nb.c.name) + '</b>에 계십니다. 이 라운드는 ' + esc(c.name) + '로 되어 있습니다.</span><button class="btn sm pri" id="pvFix">' + esc(nb.c.name) + '로 바꾸기</button></div>';
        $('#pvFix').onclick = function () { switchCourse(r, nb.c.id); toast('골프장을 ' + nb.c.name + '로 바꿨습니다 — 적은 점수는 그대로'); playScreen(); };
      }
    } else w.innerHTML = '';
  }
}

/* 라운드 중 스코어카드 (2026-12-19): 합계 세 칸, 18홀 표(퍼트 포함), 라운드 마치기 */
function roundCard() {
  var r = S.cur, c = course(r.course), s = roundSum(r);
  var h = '<div class="pv rc">' + rhint('card');
  h += '<div class="rcsum"><div><span>적은 홀</span><b class="num">' + s.played + '홀</b></div><div><span>타수</span><b class="num">' + (s.played ? s.score : '-') + '</b></div><div><span>파보다</span><b class="num g">' + (s.played ? fmtRel(s.score - s.par) : '-') + '</b></div></div>';
  h += '<div class="pvcard rcg">' + playGrid(r, c, true) + '</div>';
  h += '<div class="rcleg">○ 파 · □ 보기 · ■ 더블 이상</div><div class="grow"></div>';
  h += '<button class="pvsv o" id="rcFin">라운드 마치기</button></div>';
  $('#app').innerHTML = h;
  document.body.classList.add('playv');
  document.querySelectorAll('[data-gh]').forEach(function (b) { b.onclick = function () { r.hole = +b.dataset.gh; PD = null; E = null; selManual = false; save(); go('play'); }; });
  $('#rcFin').onclick = function () { if (confirm('라운드를 마치고 저장할까요?')) finishRound(); };
}

/* ---------- ③ 옆에서 나오는 메뉴 ---------- */
function openMenu() {
  var r = S.cur, c = r ? course(r.course) : null;
  var it = function (go_, ic, name, sub) { return '<button class="sdit" data-mgo="' + go_ + '"><span class="sdic">' + ic + '</span><span class="grow"><b>' + name + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</span></button>'; };
  var h = '<div class="sdov" id="menuOv"><div class="sdpan">';
  if (r) {
    h += '<div class="sdhead"><button class="sdfin" id="sdFin">라운드 마치기</button><div class="muted" style="margin-top:6px;font-size:13px">' + esc(c.name) + ' · ' + r.hole + '번 홀</div></div>';
    h += (view === 'hole' ? it('@sheet', '🔎', '지도 자세히', '핀 위치·그린 찍기·샷 지우기') : '') + it('play', '⛳', '스코어 화면', '타수·퍼트 적기') + it('hole', '🗺', '홀 지도', '위성 지도·목표점·벙커·물') + it('card', '📋', '스코어카드', '') + it('stats', '📊', '분석', '') + it('end', '✏️', '이 홀 자세히 적기', '캐리·잃은 것·동반자·말로 입력') + it('@course', '📍', '골프장 바꾸기', '지금: ' + esc(c.name)) + it('cmap', '🗺', '코스 전체 보기', '');
    h += '<div class="sdgap"></div>';
  } else {
    h += '<div class="sdhead"><button class="sdfin" id="sdStart">⛳ 라운드 시작</button></div>' + it('cmap', '🗺', '코스 전체 보기', '') + it('home', '🏠', '코스·티 고르기', '') + it('card', '📋', '스코어카드', '') + it('stats', '📊', '분석', '') + '<div class="sdgap"></div>';
  }
  h += it('guide', '📖', '공략집', '') + it('rx', '🩺', '처방', '') + it('coach', '💬', '코치', '') + it('books', '📚', '책', '');
  h += '<div class="sdgap"></div>' + it('clubs', '🎯', '거리표 · 설정', '') + (r ? it('home', '🏠', '처음 화면', '코스·티 고르기') : '');
  h += '</div></div>';
  document.body.insertAdjacentHTML('beforeend', h);
  var ov = $('#menuOv'); requestAnimationFrame(function () { ov.classList.add('open'); });
  var close = function () { var o = $('#menuOv'); if (o) o.remove(); };
  ov.onclick = function (e) { if (e.target.id === 'menuOv') close(); };
  var f = $('#sdFin'); if (f) f.onclick = function () { close(); if (confirm('라운드를 마치고 저장할까요?')) finishRound(); };
  var s = $('#sdStart'); if (s) s.onclick = function () { close(); startRoundHere(); };
  document.querySelectorAll('[data-mgo]').forEach(function (b) { b.onclick = function () { close(); var g = b.dataset.mgo; if (g === '@course') pickCourseSheet(S.cur, function () { go('play'); }); else if (g === '@sheet') { if (typeof setSheet === 'function') setSheet(true); } else go(g); }; });
}

/* ---------- ④ 옆으로 밀어 화면 바꾸기 (2026-12-18 목사님: 옆으로 밀면 화면 3개쯤 나와야) ----------
   라운드 중: 지도 ↔ 스코어 ↔ 스코어카드. 아래 점 단추로도 바꿈. 지도 위를 미는 것은 지도 움직이기라 빼고, 왼쪽 숫자 칸·아래 단추 줄에서 밈 */
/* 2026-12-19 목사님: 손가락을 왼쪽으로 밀면 지도, 오른쪽으로 밀면 스코어카드. 스코어가 가운데(기본). 아래 떠 있는 줄은 없앰 */
var ROUNDV = ['card', 'play', 'hole'], ROUNDN = ['스코어카드', '스코어', '지도'];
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
