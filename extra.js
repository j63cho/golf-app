/* 내 골프 — ① 코스 전체 보기(18홀 위성지도, 홀 누르면 길이·벙커·물·공략)
              ② 지난 라운드 넣기(직접 입력 / 스코어카드 사진을 Claude가 읽어 채우기) */

/* ---------- ① 코스 전체 보기 ---------- */
var cmapSel = null, cmOpen = false;   /* v71: 설명은 한 줄로 접어 두고 「자세히」를 누를 때만 펼침 */
function cmapScreen() {
  var c = course(S.pick.course);
  $('#app').innerHTML = '<div class="mapwrap full" id="mapwrap"><div id="map"></div>' +
    '<div class="fs fstop"><button class="fsx" id="cmx" aria-label="닫기"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>' +
    '<div class="fsd" style="display:flex;flex-direction:column;justify-content:center;text-align:left;padding:8px 12px"><span>코스 지도</span><b style="font-size:20px;font-weight:700">' + esc(c.name) + '</b></div></div>' +
    '<div class="fs fsbot"><div class="livep cmcard" id="cmCard">지도 자료를 받는 중…</div>' +
    '<div class="grid g2"><button class="btn" id="cmPick">코스·티 바꾸기</button><button class="btn pri" id="cmStart">' + (S.cur ? '진행 중인 라운드로' : '⛳ 라운드 시작') + '</button></div></div></div>';
  document.body.classList.add('cmapv');   /* 첫 화면: 탭 줄은 보이게 (2026-12-15) */
  $('#cmx').onclick = function () { go('home'); };
  $('#cmPick').onclick = function () { go('home'); };
  $('#cmStart').onclick = function () { if (S.cur) go('play'); else startRoundHere(); };
  autoNearPick(function () { if (view === 'cmap') go('cmap'); });
  rotBox(0);
  map = L.map('map', { zoomControl: false, attributionControl: true });
  L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { maxZoom: 20, maxNativeZoom: 19, attribution: 'Esri, Maxar' }).addTo(map);
  map.setView(c.c, 15);
  bareBtn(null, function () { return c.name; });
  loadOSM(c).then(function (o) {
    if (view !== 'cmap' || S.pick.course !== c.id) return;
    var ns = Object.keys(o.holes).map(Number).sort(function (a, b) { return a - b; });
    if (!ns.length) { $('#cmCard').textContent = '이 코스는 지도 자료에 홀이 없습니다.'; return; }
    var all = [];
    ns.forEach(function (n) {
      var h = o.holes[n], gr = greenOf(c.id, n);
      (h.hz || []).forEach(function (z) { L.polygon(z.pts, z.t === 'w' ? { color: '#7CC4E8', weight: 1.5, fillOpacity: .2, interactive: false } : { color: '#F2E3B3', weight: 1.5, fillOpacity: .25, interactive: false }).addTo(map); });
      if (h.line) { L.polyline(h.line, { color: '#fff', weight: 2, dashArray: '5 6', opacity: .85, interactive: false }).addTo(map); all = all.concat(h.line); }
      if (gr && gr.poly) L.polygon(gr.poly, { color: '#B8F0C8', weight: 2, fillOpacity: .25, interactive: false }).addTo(map);
      var at = h.line ? h.line[0] : gr && gr.c; if (!at) return;
      L.marker(at, { icon: L.divIcon({ className: '', html: '<button class="cmn" data-cm="' + n + '">' + n + '</button>', iconSize: [34, 34], iconAnchor: [17, 17] }) }).addTo(map).on('click', function () { cmapHole(c, n); });
    });
    mapRefit = function () { if (all.length) rotFit(all, MBARE ? 64 : 100, 30, MBARE ? 40 : 130, 18); }; mapRefit();
    var odd = mapOdd(c); $('#cmCard').innerHTML = '<div class="cmline"><span class="grow">번호를 누르면 그 홀이 나옵니다</span></div>' + (odd.length ? '<div class="cmodd">⚠ 스코어카드와 길이가 다른 홀: ' + odd.join(', ') + '</div>' : '');
  }).catch(function (e) { if ($('#cmCard') && S.pick.course === c.id) $('#cmCard').textContent = '지도 자료를 받지 못했습니다: ' + e.message; });
}
function cmapHole(c, n) {
  var o = S.osm[c.id] && S.osm[c.id].holes[n], gr = greenOf(c.id, n), par = parOf(c.id, n);
  var tee = o && o.line ? o.line[0] : null, d = gr && tee ? greenDist(gr, tee) : null;
  var hz = gr && tee ? hazardsAhead(c.id, n, tee, gr.c) : [], dl = typeof dogleg === 'function' ? dogleg(o) : null;
  var pl = S.plans && S.plans[c.id] && S.plans[c.id][n];
  var h = '<div class="cmline"><b>' + n + '번 · 파' + par + '</b><b class="num g">' + (d ? du(d.c) + UL() : '') + '</b><button class="btn sm" id="cmMore">' + (cmOpen ? '접기 ▾' : '자세히 ▴') + '</button><button class="btn sm" id="cmAll">전체</button></div><div class="cmbody"' + (cmOpen ? '' : ' hidden') + '>';
  h += '<div class="muted" style="margin:2px 0 6px">' + (d && d.f != null ? '그린 앞 ' + d.f + ' · 뒤 ' + d.b + ' · ' : '') + (dl ? dl.side + '으로 꺾임' : '거의 곧음') + ' · 지도 자료의 티 기준</div>';
  var hdx = typeof holeDataSafe === 'function' ? holeDataSafe(c, n) : null, spr = hdx && hdx.rows.filter(function (r) { return r.k === '특이점' || r.k === '도그렉'; });
  if (spr && spr.length) h += '<div class="hdtab sm">' + spr.map(function (r) { return '<div class="hdr' + (r.t ? ' ' + r.t : '') + '"><span>' + esc(r.k) + '</span><b>' + esc(r.v) + '</b></div>'; }).join('') + '</div>';
  if (hz.length) h += '<div class="hzrow" style="margin:0 0 6px">' + hz.map(function (z) { return '<span class="hzp ' + (z.t === 'w' ? 'w' : 'b') + '">' + (z.t === 'w' ? '물' : '벙커') + ' <small>' + z.side + '</small> 앞 <b class="num">' + z.f + '</b> · 넘기 <b class="num">' + z.b + '</b></span>'; }).join('') + '</div>';
  h += pl ? '<div class="plant" style="font-size:14px;margin:4px 0">' + esc(pl.t) + '</div>' : '<button class="btn sm full" id="cmPlan" style="margin:4px 0">🧠 이 홀 공략 만들기 (Claude)</button>';
  h += '</div>';
  $('#cmCard').innerHTML = h;
  var zoom = function () { var pts = (o && o.line ? o.line : []).concat(gr && gr.poly ? gr.poly : gr ? [gr.c] : []); if (pts.length) { rotBox(holeBearing(o, gr)); rotFit(pts, MBARE ? 64 : 100, 30, MBARE ? 40 : ($('.fsbot') ? $('.fsbot').offsetHeight : 240) + 24, 18); } };   /* v71: 한 홀을 볼 때 티가 아래, 그린이 위 */
  mapRefit = zoom; zoom(); if ($('#mbInf')) $('#mbInf').textContent = n + '번 홀 · 그린 ' + (d ? du(d.c) : '-');
  $('#cmMore').onclick = function () { cmOpen = !cmOpen; cmapHole(c, n); };
  $('#cmAll').onclick = function () { cmapScreen(); };
  if ($('#cmPlan')) $('#cmPlan').onclick = function () { this.disabled = true; this.textContent = 'Claude가 쓰는 중…'; makePlan(c, n).then(function () { if (view === 'cmap') cmapHole(c, n); }).catch(function (e) { toast('만들지 못했습니다: ' + e.message); }); };
}

/* ---------- ② 지난 라운드 넣기 ---------- */
var ENT = null;
function entryNew() {
  var c = course(S.pick.course), d = new Date();
  ENT = { course: c.id, tee: S.pick.tee || '화이트', date: d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2), rows: {} };
  entryRows();
}
function entryRows() {
  var c = course(ENT.course);
  for (var n = 1; n <= c.holes; n++) ENT.rows[n] = ENT.rows[n] || { par: parOf(c.id, n), score: '', putts: '', pen: '', tee: '' };
}
function entryScreen() {
  if (!ENT) entryNew();
  var c = course(ENT.course);
  var h = '<div class="head"><button class="btn sm" id="enBack">‹ 기록</button><div class="grow"><div class="sub">종이 스코어카드 옮겨 적기</div><h1>지난 라운드 넣기</h1></div></div>';
  h += '<div class="card"><div class="grid g2" style="gap:8px"><label class="muted">코스<select id="enC" class="sinput" style="width:100%;height:44px;border-radius:12px">' + COURSES.map(function (x) { return '<option value="' + x.id + '"' + (x.id === ENT.course ? ' selected' : '') + '>' + esc(x.name) + '</option>'; }).join('') + '</select></label>' +
    '<label class="muted">날짜<input id="enD" type="date" class="sinput" style="width:100%;height:44px;border-radius:12px" value="' + ENT.date + '"></label></div>' +
    '<div class="grid g4" style="margin-top:8px">' + TEES.map(function (t) { return '<button class="chip' + (ENT.tee === t ? ' on' : '') + '" data-et="' + t + '">' + t + '</button>'; }).join('') + '</div></div>';
  h += '<div class="card"><b>📷 사진으로 채우기</b><div class="muted" style="margin:2px 0 6px">스코어카드를 반듯하게 찍으면 Claude가 읽어 아래 표를 채웁니다. 저장 전에 꼭 확인해 주세요. (한 장 약 1~2센트)</div>' +
    '<div class="row" style="gap:6px"><input id="enName" class="sinput grow" placeholder="카드에 쓴 내 이름" value="' + esc(S.cardName || '') + '"><label class="btn pri" style="display:flex;align-items:center;flex:none">사진<input type="file" accept="image/*" capture="environment" id="enPhoto" hidden></label><label class="btn" style="display:flex;align-items:center;flex:none">앨범<input type="file" accept="image/*" id="enPick" hidden></label></div><div class="muted" id="enOut" style="margin-top:6px"></div></div>';
  h += '<div class="card" style="padding:8px 6px"><table class="t ent"><tr><th>홀</th><th>파</th><th>타수</th><th>퍼트</th><th>벌타</th><th>티샷</th></tr>';
  for (var n = 1; n <= c.holes; n++) {
    var R = ENT.rows[n];
    h += '<tr' + (n === 10 ? ' class="half"' : '') + '><td>' + n + '</td>' + ['par', 'score', 'putts', 'pen'].map(function (k) { return '<td><input inputmode="numeric" pattern="[0-9]*" data-n="' + n + '" data-k="' + k + '" value="' + (R[k] === '' || R[k] == null ? '' : R[k]) + '"' + (R.ai && R.ai[k] ? ' class="aif"' : '') + '></td>'; }).join('') +
      '<td><select data-n="' + n + '" data-k="tee"' + (+R.par === 3 ? ' disabled' : '') + '><option value="">-</option><option value="F"' + (R.tee === 'F' ? ' selected' : '') + '>가운데</option><option value="L"' + (R.tee === 'L' ? ' selected' : '') + '>왼쪽</option><option value="R"' + (R.tee === 'R' ? ' selected' : '') + '>오른쪽</option></select></td></tr>';
  }
  h += '</table><div class="row" style="justify-content:space-between;margin:8px 6px 0" id="enSum"></div></div>';
  h += '<button class="btn pri big" id="enSave">이 라운드 저장</button><div style="height:20px"></div>';
  $('#app').innerHTML = h;
  var sum = function () {
    var t = 0, p = 0, pu = 0, k = 0;
    for (var n = 1; n <= c.holes; n++) { var R = ENT.rows[n]; if (+R.score > 0) { t += +R.score; p += +R.par || 0; pu += +R.putts || 0; k++; } }
    $('#enSum').innerHTML = '<span class="muted">' + k + '홀 넣음</span><b>' + (k ? t + '타 (' + (t - p >= 0 ? '+' : '') + (t - p) + ') · 퍼트 ' + pu : '') + '</b>';
  };
  sum();
  $('#enBack').onclick = function () { go('card'); };
  $('#enC').onchange = function () { ENT.course = this.value; ENT.rows = {}; entryRows(); entryScreen(); };
  $('#enD').onchange = function () { ENT.date = this.value; };
  document.querySelectorAll('[data-et]').forEach(function (b) { b.onclick = function () { ENT.tee = b.dataset.et; document.querySelectorAll('[data-et]').forEach(function (x) { x.classList.toggle('on', x === b); }); }; });
  document.querySelectorAll('.ent [data-k]').forEach(function (el) {
    el.oninput = el.onchange = function () { var R = ENT.rows[+el.dataset.n]; R[el.dataset.k] = el.value === '' ? '' : (el.dataset.k === 'tee' ? el.value : +el.value); if (R.ai) delete R.ai[el.dataset.k]; el.classList.remove('aif'); sum(); if (el.dataset.k === 'par') { var s = el.closest('tr').querySelector('select'); s.disabled = +el.value === 3; } };
  });
  $('#enName').onchange = function () { S.cardName = this.value.trim(); save(); };
  $('#enPhoto').onchange = $('#enPick').onchange = function () { if (this.files && this.files[0]) entryPhoto(this.files[0]); };
  $('#enSave').onclick = entrySave;
}
function shrinkImage(file, max) {
  return new Promise(function (res, rej) {
    var u = URL.createObjectURL(file), im = new Image();
    im.onload = function () { var k = Math.min(1, max / Math.max(im.width, im.height)), cv = document.createElement('canvas'); cv.width = Math.round(im.width * k); cv.height = Math.round(im.height * k); cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height); URL.revokeObjectURL(u); res(cv.toDataURL('image/jpeg', 0.82)); };
    im.onerror = function () { rej(new Error('사진을 열지 못했습니다')); }; im.src = u;
  });
}
function entryPhoto(file) {
  var out = $('#enOut'), c = course(ENT.course), name = ($('#enName').value || '').trim();
  out.textContent = '사진을 줄이는 중…';
  shrinkImage(file, 1600).then(function (d) {
    out.textContent = 'Claude가 스코어카드를 읽는 중… (20초쯤)';
    var pars = []; for (var n = 1; n <= c.holes; n++) pars.push(parOf(c.id, n));
    var content = [{ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: d.split(',')[1] } },
      { type: 'text', text: '골프 스코어카드 사진이다. 코스는 ' + c.name + '(' + c.holes + '홀)로 보인다(앱에 저장된 파: ' + pars.join(',') + ').\n' + (name ? '읽을 사람: 이름 칸에 「' + name + '」(또는 그 머리글자)라고 쓴 줄.' : '선수가 여럿이면 첫 번째 선수 줄.') + '\n홀마다 파, 타수, 퍼트 수(카드에 있으면), 벌타(카드에 있으면)를 읽어 JSON만 답한다. 다른 말 없이:\n{"player":"읽은 이름","date":"YYYY-MM-DD 또는 null","holes":[{"n":1,"par":4,"score":5,"putts":2,"pen":null}],"unsure":[읽기 애매한 홀 번호]}\n안 보이거나 없는 값은 null. 숫자를 짐작해서 채우지 말 것.' }];
    return askClaude([{ role: 'user', content: content }], { system: '너는 골프 스코어카드를 정확히 옮겨 적는 도우미다. 보이는 숫자만 옮긴다.', max_tokens: 1500 });
  }).then(function (t) {
    var m = String(t).match(/\{[\s\S]*\}/); if (!m) throw new Error('읽은 내용을 알아보지 못했습니다');
    var j = JSON.parse(m[0]), k = 0;
    (j.holes || []).forEach(function (x) {
      var R = ENT.rows[x.n]; if (!R) return; R.ai = {};
      ['par', 'score', 'putts', 'pen'].forEach(function (f) { if (x[f] != null && !isNaN(+x[f])) { R[f] = +x[f]; R.ai[f] = 1; } });
      if (x.score != null) k++;
    });
    if (j.date && /^\d{4}-\d\d-\d\d$/.test(j.date)) ENT.date = j.date;
    entryScreen();
    $('#enOut').innerHTML = '✓ ' + esc(j.player || '') + ' 줄에서 ' + k + '홀을 읽었습니다. <b>노란 칸</b>이 사진에서 읽은 값입니다 — 사진과 맞는지 확인해 주세요.' + (j.unsure && j.unsure.length ? ' <span style="color:#8A5300">애매한 홀: ' + j.unsure.join(', ') + '</span>' : '');
  }).catch(function (e) { if ($('#enOut')) $('#enOut').textContent = '읽지 못했습니다: ' + e.message; });
}
function entrySave() {
  var c = course(ENT.course), holes = {}, k = 0, bad = [];
  for (var n = 1; n <= c.holes; n++) {
    var R = ENT.rows[n], sc = +R.score, par = +R.par || parOf(c.id, n);
    if (!(sc > 0)) { holes[n] = { shots: [] }; continue; }
    var pu = R.putts === '' || R.putts == null ? null : +R.putts, pen = +R.pen || 0;
    if (pu != null && pu >= sc) bad.push(n);
    holes[n] = { shots: [], done: true, par: par, score: sc, putts: pu == null ? 2 : pu, pen: pen, tee: par >= 4 && R.tee ? R.tee : null, first: null, manual: true, noPutts: pu == null };
    k++;
  }
  if (k < 9) { toast('9홀 이상 타수를 넣어 주세요'); return; }
  if (bad.length) { toast(bad.join(', ') + '번 홀: 퍼트 수가 타수보다 같거나 많습니다'); return; }
  var dt = new Date(ENT.date + 'T12:00:00');
  var r = { id: Date.now(), course: c.id, tee: ENT.tee, nines: null, date: dt.toISOString(), hole: 1, holes: holes, end: Date.now(), manual: true };
  S.rounds.push(r);
  S.rounds.sort(function (a, b) { return new Date(a.date) - new Date(b.date); });
  if (!S.pars[c.id]) S.pars[c.id] = {};
  for (n = 1; n <= c.holes; n++) if (holes[n].par) S.pars[c.id][n] = holes[n].par;
  save(); ENT = null;
  toast('저장했습니다 — ' + roundSum(r).score + '타');
  go('card');
}

/* ---------- ③ 골프장 찾아 추가 (OpenStreetMap) ---------- */
function addMyCourses() { (S.myCourses || []).forEach(function (c) { if (!COURSES.some(function (x) { return x.id === c.id; })) COURSES.push(c); }); }
function abOf(name) { var w = String(name).replace(/golf|course|club|country|&|the/gi, ' ').trim().split(/\s+/).filter(Boolean); return ((w[0] || 'G')[0] + ((w[1] || w[0] || 'C')[w[1] ? 0 : 1] || 'C')).toUpperCase(); }
var addRes = [];
function addcScreen() {
  acPickFor = null;
  var mine = (S.myCourses || []).filter(function (c) { return !isHid(c.id); });
  var h = '<div class="head"><button class="btn sm" id="acBack">‹ 라운드</button><div class="grow"><div class="sub">지도 자료(OpenStreetMap)에서 찾기</div><h1>골프장 추가</h1></div></div>';
  h += '<div class="row" style="margin-bottom:8px"><input id="acQ" class="grow sinput" placeholder="이름 앞 글자 · 도시 · 짚코드"><button class="btn pri" id="acGo">찾기</button></div>';
  h += '<p class="muted" style="margin:0 0 8px">예: <b>Sold</b>(이름 앞 글자) · <b>Myrtle Beach</b>(도시) · <b>07666</b>(짚코드)</p>';
  h += '<button class="btn full" id="acNear">📍 내 근처 골프장 찾기 (30km 안)</button>';
  h += '<div class="muted" id="acOut" style="margin:8px 0"></div><div id="acList"></div>';
  if (mine.length) h += '<div class="lbl">내가 추가한 골프장</div>' + mine.map(function (c) { return '<div class="card row" style="justify-content:space-between"><span><b>' + esc(c.name) + '</b><br><span class="muted">' + esc(c.town || '') + ' · ' + c.holes + '홀</span></span><button class="btn sm" data-del="' + esc(c.id) + '">지우기</button></div>'; }).join('');
  h += '<p class="muted" style="font-size:14px">지도 자료에 홀까지 그려진 골프장은 거리·벙커·물·공략이 저절로 나옵니다. 홀이 없는 곳은 홀마다 그린을 한 번 눌러 두면 그린까지 거리가 나옵니다.</p>';
  $('#app').innerHTML = h;
  $('#acBack').onclick = function () { go('home'); };
  $('#acGo').onclick = acSearch; $('#acQ').onkeydown = function (e) { if (e.key === 'Enter') acSearch(); };
  $('#acNear').onclick = acNear;
  document.querySelectorAll('[data-del]').forEach(function (b) { b.onclick = function () {
    if (hideCourse(b.dataset.del)) addcScreen(); }; });
}
var acPickFor = null;   /* 라운드 「골프장 바꾸기」 창 안에서 찾을 때: { r, after } — 고르면 그 라운드를 그 골프장으로 바꿈 (v49) */
function acShow(list, note) {
  addRes = list;
  var pk = acPickFor;
  $('#acOut').textContent = list.length ? (pk ? note.replace(' 홀 수를 골라 추가하세요.', '') + ' 홀 수를 누르면 그 골프장으로 바뀝니다.' : note) : '찾지 못했습니다. 영어 이름이나 다른 낱말로 찾아 보세요.';
  $('#acList').innerHTML = list.map(function (x, i) {
    var hc = COURSES.filter(function (c) { return c.osm && c.osm.id === x.id; })[0]; if (hc && isHid(hc.id)) { unhide(hc.id); save(); }
    return '<div class="card acr"><div class="row" style="justify-content:space-between"><span><b>' + esc(x.name) + '</b><br><span class="muted">' + esc(x.town || '') + (x.mi != null ? ' · ' + x.mi.toFixed(1) + '마일' : '') + '</span></span>' + (hc ? (pk ? '<button class="btn sm pri" data-pk="' + esc(hc.id) + '">고르기</button>' : '<span class="pill">추가됨</span>') : '') + '</div>' +
      (hc ? '' : '<div class="grid g3" style="margin-top:6px">' + [9, 18, 27].map(function (n) { return '<button class="chip" data-add="' + i + '" data-h="' + n + '">' + n + '홀' + (pk ? '' : '로 추가') + '</button>'; }).join('') + '</div>') + '</div>';
  }).join('');
  var pickIt = function (id) {
    var r = pk.r, nc = course(id), lost = Object.keys(r.holes).filter(function (n) { return +n > nc.holes && r.holes[n].done; }).length;
    if (lost && !confirm(nc.name + '는 ' + nc.holes + '홀입니다. ' + (nc.holes + 1) + '번 홀부터 적은 점수는 스코어카드에 보이지 않게 됩니다. 바꿀까요?')) return false;
    var o = $('#cpOv'); if (o) o.remove(); acPickFor = null;
    switchCourse(r, id); toast('골프장을 ' + nc.name + '로 바꿨습니다'); if (pk.after) pk.after(); return true;
  };
  document.querySelectorAll('[data-pk]').forEach(function (b) { b.onclick = function () { pickIt(b.dataset.pk); }; });
  document.querySelectorAll('[data-add]').forEach(function (b) { b.onclick = function () {
    var x = addRes[+b.dataset.add], c = { id: 'my' + x.t[0] + x.id, name: x.name, ab: abOf(x.name), town: x.town || '', holes: +b.dataset.h, q: x.name, c: [x.lat, x.lon], osm: { t: x.t, id: x.id }, mine: true };
    S.myCourses = (S.myCourses || []).concat([c]); addMyCourses();
    if (pk) { if (!pickIt(c.id)) save(); return; }
    S.pick.course = c.id; save();
    toast(c.name + ' 추가 — 지도 자료를 미리 받는 중…'); go('home');
    loadOSM(c, true).then(function (o) { toast(c.name + ': 지도 자료 ' + o.n + '홀' + (o.n ? ' — 「공략집」에서 홀마다 공략을 미리 만들어 두세요' : ' — 홀 자료가 없어 라운드 때 그린을 찍어 주세요')); if (view === 'home') home(); })
      .catch(function () { toast('지도 자료를 받지 못했습니다 — 라운드 때 다시 받습니다'); });
  }; });
}
/* v73: 한 칸으로 찾기 — 짚코드(5자리) · 이름 앞 글자 · 도시를 알아서 가림 */
function acGeo(params) { return fetch('https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&accept-language=ko,en&' + params).then(function (r) { return r.json(); }); }
function acNameList(q) { /* 이름으로 (온 세계) */
  return fetch('https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=15&q=' + encodeURIComponent(q + (/golf/i.test(q) ? '' : ' golf')) + '&accept-language=ko,en')
    .then(function (r) { return r.json(); })
    .then(function (j) {
      return j.filter(function (x) { return (x.type === 'golf_course' || /golf/i.test(x.name || '')) && (x.osm_type === 'way' || x.osm_type === 'relation'); }).map(function (x) {
        var a = x.address || {}; return { name: x.name || x.display_name.split(',')[0], t: x.osm_type, id: +x.osm_id, lat: +x.lat, lon: +x.lon, town: [a.city || a.town || a.village || a.county, a.state].filter(Boolean).join(', ') };
      });
    });
}
function acByPrefix(q, p) { /* 내 자리 둘레 150km에서 이름에 q가 든 골프장 — 앞 글자가 맞는 곳 먼저, 그다음 가까운 순서 */
  var re = q.replace(/[^0-9A-Za-z\u00C0-\uFFFF '\-]/g, '').trim(); if (re.length < 2) return Promise.resolve([]);
  var f = '["leisure"="golf_course"]["name"~"' + re + '",i](around:150000,' + p[0] + ',' + p[1] + ')';
  var ql = '[out:json][timeout:25];(way' + f + ';relation' + f + ';);out center tags;';
  return fetch('https://overpass-api.de/api/interpreter', { method: 'POST', body: 'data=' + encodeURIComponent(ql) }).then(function (r) { return r.json(); }).then(function (j) {
    var lo = re.toLowerCase();
    return (j.elements || []).filter(function (e) { return e.tags && e.tags.name && e.center; }).map(function (e) {
      return { name: e.tags.name, t: e.type, id: e.id, lat: e.center.lat, lon: e.center.lon, town: e.tags['addr:city'] || '', mi: meters(p, [e.center.lat, e.center.lon]) / 1609, pre: e.tags.name.toLowerCase().indexOf(lo) === 0 ? 0 : 1 };
    }).sort(function (a, b) { return a.pre - b.pre || a.mi - b.mi; }).slice(0, 30);
  });
}
function acCityP(q) { /* 도시·지역 → 그 둘레 30km */
  return acGeo('q=' + encodeURIComponent(q)).then(function (j) {
    if (!j.length) { $('#acOut').textContent = '「' + q + '」을(를) 찾지 못했습니다. 영어 이름이나 짚코드(5자리)로 적어 보세요 (예: Soldier, Myrtle Beach, 07666)'; return; }
    var p = [+j[0].lat, +j[0].lon], nm = j[0].display_name.split(',').slice(0, 2).join(',');
    $('#acOut').textContent = nm + ' 둘레 골프장을 찾는 중…';
    return acAround(p, nm + ' 둘레 30km,');
  });
}
function acFind() {
  var q = ($('#acQ').value || '').trim(); if (!q) { toast('이름 앞 글자나 도시, 짚코드를 적어 주세요'); return; }
  $('#acOut').textContent = '찾는 중…'; $('#acList').innerHTML = '';
  var fail = function () { if ($('#acOut')) $('#acOut').textContent = '찾지 못했습니다 (인터넷 확인)'; };
  if (/^\d{5}$/.test(q)) {   /* 짚코드 */
    return acGeo('postalcode=' + q + '&countrycodes=us').then(function (j) {
      if (!j.length) { $('#acOut').textContent = '짚코드 ' + q + '을(를) 찾지 못했습니다.'; return; }
      $('#acOut').textContent = '짚코드 ' + q + ' 둘레 골프장을 찾는 중…';
      return acAround([+j[0].lat, +j[0].lon], '짚코드 ' + q + ' 둘레 30km,');
    }).catch(fail);
  }
  var p = (typeof here === 'function' && here()) || (typeof G !== 'undefined' && G ? [G.lat, G.lng] : null) || (S.pick && course(S.pick.course) ? course(S.pick.course).c : null);
  return (p ? acByPrefix(q, p).catch(function () { return []; }) : Promise.resolve([])).then(function (near) {
    if (near.length) { acShow(near, '이름에 「' + q + '」이(가) 든 곳 ' + near.length + '곳 (가까운 순서). 홀 수를 골라 추가하세요.'); return; }
    return acNameList(q).catch(function () { return []; }).then(function (list) {
      if (list.length) { acShow(list, list.length + '곳을 찾았습니다. 홀 수를 골라 추가하세요.'); return; }
      $('#acOut').textContent = '이름으로는 없어 「' + q + '」 둘레를 찾는 중…';
      return acCityP(q);
    });
  }).catch(fail);
}
function acSearch() { return acFind(); }
function acAround(p, label) { /* 한 점 둘레 30km 골프장 (내 근처·여행지 공통) */
  var ql = '[out:json][timeout:25];(way["leisure"="golf_course"](around:30000,' + p[0] + ',' + p[1] + ');relation["leisure"="golf_course"](around:30000,' + p[0] + ',' + p[1] + '););out center tags;';
  return fetch('https://overpass-api.de/api/interpreter', { method: 'POST', body: 'data=' + encodeURIComponent(ql) }).then(function (r) { return r.json(); }).then(function (j) {
    var list = (j.elements || []).filter(function (e) { return e.tags && e.tags.name && e.center; }).map(function (e) {
      return { name: e.tags.name, t: e.type, id: e.id, lat: e.center.lat, lon: e.center.lon, town: e.tags['addr:city'] || '', mi: meters(p, [e.center.lat, e.center.lon]) / 1609 };
    }).sort(function (a, b) { return a.mi - b.mi; }).slice(0, 30);
    acShow(list, label + ' 가까운 순서로 ' + list.length + '곳입니다.');
  });
}
function acNear() {
  $('#acOut').textContent = '위치를 찾는 중…'; $('#acList').innerHTML = '';
  navigator.geolocation.getCurrentPosition(function (q) {
    $('#acOut').textContent = '근처 골프장을 찾는 중…';
    acAround([q.coords.latitude, q.coords.longitude], '내 자리에서').catch(function () { $('#acOut').textContent = '찾지 못했습니다 (인터넷 확인)'; });
  }, function (e) { $('#acOut').textContent = e.code === 1 ? '위치 허락이 꺼져 있습니다. 이름으로 찾아 주세요.' : '위치를 찾지 못했습니다.'; }, { timeout: 15000, maximumAge: 60000 });
}
/* 여행 갈 곳(도시·지역)으로 찾기 — 가기 전에 집에서 미리 */
function acCity() {
  var q = ($('#acCity').value || '').trim(); if (!q) { toast('갈 곳(도시)을 적어 주세요'); return; }
  $('#acOut').textContent = q + ' 위치를 찾는 중…'; $('#acList').innerHTML = '';
  acCityP(q).catch(function () { $('#acOut').textContent = '찾지 못했습니다 (인터넷 확인)'; });
}
