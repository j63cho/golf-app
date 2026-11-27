'use strict';
/* 내 골프 — 개인용 골프 웹앱 1단계 (조재원 목사님) */
var YD = 1.09361;
var CLUBS = ['Dr', '16.5°', '22H', '4i', '5i', '6i', '7i', '8i', '9i', 'PW', '52°', '56°'];
var COURSES = [
  { id: 'overpeck', name: 'Overpeck', ab: 'OP', town: '티넥', holes: 18, q: 'Overpeck', c: [40.876, -74.004] },
  { id: 'darlington', name: 'Darlington', ab: 'DA', town: '마와', holes: 18, q: 'Darlington', c: [41.070, -74.168] },
  { id: 'orchard', name: 'Orchard Hills', ab: 'OH', town: '패러머스', holes: 9, q: 'Orchard Hills', c: [40.957, -74.068] },
  { id: 'rockleigh', name: 'Rockleigh', ab: 'RL', town: '록클리', holes: 18, q: 'Rockleigh', c: [41.000, -73.933], nines: true },
  { id: 'soldier', name: 'Soldier Hill', ab: 'SH', town: '에머슨', holes: 18, q: 'Soldier Hill', c: [40.970, -74.018] },
  { id: 'valley', name: 'Valley Brook', ab: 'VB', town: '리버베일', holes: 18, q: 'Valley Brook', c: [41.006, -74.004] }
];
var TEES = ['블루', '화이트', '골드', '레드'];

/* ---------- 저장 ---------- */
var S = load();
function def() { return { clubs: {}, rounds: [], cur: null, greens: {}, pars: {}, osm: {}, pick: { course: 'overpeck', tee: '화이트' }, ai: { url: 'https://golf-coach.jaewcho.workers.dev', code: '' } }; }
function load() {
  try { var d = JSON.parse(localStorage.getItem('golf.v1') || '{}'); var b = def(); for (var k in d) b[k] = d[k]; if (!b.ai || !b.ai.url) b.ai = def().ai; return b; }
  catch (e) { return def(); }
}
function save() { try { localStorage.setItem('golf.v1', JSON.stringify(S)); } catch (e) { toast('폰 저장 공간이 부족합니다. 백업 후 지난 기록을 정리해 주세요.'); } }

/* ---------- 도구 ---------- */
function $(s) { return document.querySelector(s); }
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function course(id) { for (var i = 0; i < COURSES.length; i++) if (COURSES[i].id === id) return COURSES[i]; return COURSES[0]; }
function meters(a, b) {
  var R = 6371000, r = Math.PI / 180, dLa = (b[0] - a[0]) * r, dLo = (b[1] - a[1]) * r;
  var x = Math.sin(dLa / 2) * Math.sin(dLa / 2) + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dLo / 2) * Math.sin(dLo / 2);
  return 2 * R * Math.asin(Math.sqrt(x));
}
function yards(a, b) { return Math.round(meters(a, b) * YD); }
var toastT;
function toast(m) { var t = $('.toast'); if (!t) { t = document.createElement('div'); t.className = 'toast'; document.body.appendChild(t); } t.textContent = m; t.style.display = 'block'; clearTimeout(toastT); toastT = setTimeout(function () { t.style.display = 'none'; }, 3200); }
function today() { var d = new Date(); return (d.getMonth() + 1) + '월 ' + d.getDate() + '일'; }

/* ---------- GPS ---------- */
var G = null, watchId = null;
function startGPS() {
  if (watchId != null || !navigator.geolocation) return;
  watchId = navigator.geolocation.watchPosition(function (p) {
    G = { lat: p.coords.latitude, lng: p.coords.longitude, acc: Math.round(p.coords.accuracy) };
    if (view === 'hole') updateHole();
  }, function (e) {
    toast(e.code === 1 ? '위치 사용을 허락해 주세요: 설정 → 사파리 → 위치' : '위치를 아직 못 찾았습니다');
  }, { enableHighAccuracy: true, maximumAge: 2000, timeout: 20000 });
}
function here() { return G ? [G.lat, G.lng] : null; }

/* ---------- 코스 자료 (OpenStreetMap) ---------- */
function osmQuery(c) {
  var bb = '(40.80,-74.30,41.15,-73.88)';
  return '[out:json][timeout:25];(way["leisure"="golf_course"]["name"~"' + c.q + '",i]' + bb + ';relation["leisure"="golf_course"]["name"~"' + c.q + '",i]' + bb + ';)->.c;.c map_to_area->.a;(way["golf"="hole"](area.a);way["golf"="green"](area.a););out geom;';
}
function loadOSM(c, force) {
  if (S.osm[c.id] && !force) return Promise.resolve(S.osm[c.id]);
  return fetch('https://overpass-api.de/api/interpreter', { method: 'POST', body: 'data=' + encodeURIComponent(osmQuery(c)) })
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(function (j) {
      var holes = {}, greens = [];
      (j.elements || []).forEach(function (e) {
        if (!e.geometry) return;
        var pts = e.geometry.map(function (g) { return [g.lat, g.lon]; });
        if (e.tags.golf === 'green') greens.push({ pts: pts, c: centroid(pts) });
        if (e.tags.golf === 'hole' && e.tags.ref) {
          var n = parseInt(e.tags.ref, 10);
          if (n && !holes[n]) holes[n] = { par: parseInt(e.tags.par, 10) || null, line: pts };
        }
      });
      Object.keys(holes).forEach(function (n) {
        var end = holes[n].line[holes[n].line.length - 1], best = null, bd = 1e9;
        greens.forEach(function (g) { var d = meters(end, g.c); if (d < bd) { bd = d; best = g; } });
        if (best && bd < 80) holes[n].green = best.pts;
      });
      S.osm[c.id] = { holes: holes, n: Object.keys(holes).length, at: Date.now() };
      save();
      return S.osm[c.id];
    });
}
function centroid(p) { var a = 0, b = 0; p.forEach(function (x) { a += x[0]; b += x[1]; }); return [a / p.length, b / p.length]; }

/* 이 홀의 그린 정보: 손으로 찍은 것이 먼저, 없으면 지도 자료 */
function greenOf(cid, n) {
  var m = S.greens[cid] && S.greens[cid][n];
  if (m) return { c: m, poly: null, src: 'mine' };
  var o = S.osm[cid] && S.osm[cid].holes[n];
  if (o && o.green) return { c: centroid(o.green), poly: o.green, src: 'osm' };
  return null;
}
function parOf(cid, n) {
  var r = S.cur && S.cur.holes[n];
  if (r && r.par) return r.par;
  if (S.pars[cid] && S.pars[cid][n]) return S.pars[cid][n];
  var o = S.osm[cid] && S.osm[cid].holes[n];
  return (o && o.par) || 4;
}
function greenDist(gr, p) {
  if (!gr || !p) return null;
  var mid = yards(p, gr.c);
  if (!gr.poly) return { f: null, c: mid, b: null };
  var ds = gr.poly.map(function (x) { return yards(p, x); });
  return { f: Math.min.apply(null, ds), c: mid, b: Math.max.apply(null, ds) };
}

/* ---------- 클럽 거리 ---------- */
function shotStats(club) {
  var arr = [];
  S.rounds.concat(S.cur ? [S.cur] : []).forEach(function (r) {
    Object.keys(r.holes).forEach(function (n) { (r.holes[n].shots || []).forEach(function (s) { if (s.club === club && s.d && !s.approx) arr.push(s.d); }); });
  });
  arr = arr.slice(-10);
  if (!arr.length) return { n: 0, avg: null };
  var v = arr.slice().sort(function (a, b) { return a - b; });
  if (v.length >= 10) v = v.slice(2, 8); /* 「80타 깨기」 4장: 10개 중 위아래 2개씩 빼고 평균 */
  var s = 0; v.forEach(function (x) { s += x; });
  return { n: arr.length, avg: Math.round(s / v.length) };
}
function clubAvg(club) {
  var st = shotStats(club);
  if (st.n >= 5) return { d: st.avg, src: '기록 ' + st.n + '개' };
  var b = S.clubs[club] && S.clubs[club].base;
  if (b) return { d: b, src: '처음 넣은 거리' };
  return null;
}
function recommend(target) {
  if (!target) return null;
  var list = CLUBS.map(function (c) { var a = clubAvg(c); return a ? { club: c, d: a.d, src: a.src } : null; }).filter(Boolean);
  if (!list.length) return null;
  list.sort(function (a, b) { return Math.abs(a.d - target) - Math.abs(b.d - target); });
  var first = list[0], second = null;
  list.forEach(function (x) { if (!second && x.d > first.d) second = x; });
  return { a: first, b: second };
}

/* ---------- 화면 전환 ---------- */
var view = 'home', map = null, layers = null, tapMode = null, tapPt = null, mapBig = false, sel = '7i';
function go(v) {
  view = v;
  if (map) { map.remove(); map = null; }
  document.querySelectorAll('#tabs button').forEach(function (b) { b.classList.toggle('on', b.dataset.go === v || (v === 'hole' || v === 'end') && b.dataset.go === 'home'); });
  ({ home: home, hole: hole, end: holeEnd, card: card, stats: stats, clubs: clubs })[v]();
  window.scrollTo(0, 0);
}
document.querySelectorAll('#tabs button').forEach(function (b) {
  b.addEventListener('click', function () { var v = b.dataset.go; if (v === 'home' && S.cur) v = 'hole'; go(v); });
});

/* ---------- 1. 코스 선택 ---------- */
function home() {
  var p = S.pick, h = '';
  h += '<div class="head"><div class="grow"><div class="sub">' + today() + '</div><h1>오늘 라운드</h1></div></div>';
  if (S.cur) {
    var cc = course(S.cur.course);
    h += '<div class="card"><b>진행 중: ' + esc(cc.name) + '</b> <span class="muted">' + S.cur.hole + '번 홀</span><div class="row" style="margin-top:10px"><button class="btn pri grow" id="resume">이어서 하기</button><button class="btn" id="quit">라운드 마치기</button></div></div>';
  }
  h += '<div class="lbl">버겐 카운티 퍼블릭 코스</div>';
  COURSES.forEach(function (c) {
    var o = S.osm[c.id];
    h += '<button class="course' + (p.course === c.id ? ' on' : '') + '" data-c="' + c.id + '"><span class="ab num">' + c.ab + '</span><span class="grow"><b style="font-size:16px">' + esc(c.name) + '</b><br><span class="muted">' + c.town + ' · ' + (c.id === 'rockleigh' ? '27홀 (9홀 두 개 고르기)' : c.holes + '홀') + (o ? ' · 지도 자료 ' + o.n + '홀' : '') + '</span></span></button>';
  });
  if (p.course === 'rockleigh') {
    h += '<div class="lbl">Rockleigh 9홀 두 개</div><div class="grid g3">' + ['레드+화이트', '화이트+블루', '블루+레드'].map(function (x) { return '<button class="chip' + ((p.nines || '레드+화이트') === x ? ' on' : '') + '" data-n="' + x + '">' + x + '</button>'; }).join('') + '</div>';
  }
  h += '<div class="lbl">티 선택</div><div class="grid g4">' + TEES.map(function (t) { return '<button class="chip' + (p.tee === t ? ' on' : '') + '" data-t="' + t + '">' + t + '</button>'; }).join('') + '</div>';
  h += '<div style="margin-top:16px"><button class="btn pri big" id="start">' + esc(course(p.course).name) + '에서 라운드 시작</button></div>';
  h += '<p class="muted" style="margin-top:10px">시작하면 위치 사용을 묻습니다. "허용"을 눌러 주세요. 그린 거리는 무료 지도 자료(OpenStreetMap)를 불러오고, 자료가 없는 홀은 위성 지도에서 그린을 한 번 눌러 저장합니다.</p>';
  $('#app').innerHTML = h;
  document.querySelectorAll('[data-c]').forEach(function (b) { b.onclick = function () { S.pick.course = b.dataset.c; save(); home(); }; });
  document.querySelectorAll('[data-t]').forEach(function (b) { b.onclick = function () { S.pick.tee = b.dataset.t; save(); home(); }; });
  document.querySelectorAll('[data-n]').forEach(function (b) { b.onclick = function () { S.pick.nines = b.dataset.n; save(); home(); }; });
  $('#start').onclick = startRound;
  if (S.cur) { $('#resume').onclick = function () { go('hole'); }; $('#quit').onclick = function () { if (confirm('이 라운드를 마치고 저장할까요?')) finishRound(); }; }
}
function startRound() {
  if (S.cur && !confirm('진행 중인 라운드가 있습니다. 저장하고 새로 시작할까요?')) return;
  if (S.cur) finishRound(true);
  var c = course(S.pick.course);
  S.cur = { id: Date.now(), course: c.id, tee: S.pick.tee, nines: c.id === 'rockleigh' ? (S.pick.nines || '레드+화이트') : null, date: new Date().toISOString(), hole: 1, holes: {} };
  for (var i = 1; i <= c.holes; i++) S.cur.holes[i] = { shots: [] };
  save();
  startGPS();
  go('hole');
  loadOSM(c).then(function (o) { toast(o.n ? '지도 자료에서 ' + o.n + '개 홀을 찾았습니다' : '이 코스는 지도 자료가 없습니다. 홀마다 그린을 한 번 눌러 주세요'); if (view === 'hole') hole(); })
    .catch(function () { toast('지도 자료를 못 불러왔습니다. 그린을 직접 눌러 저장해 주세요'); });
}
function finishRound(silent) {
  if (!S.cur) return;
  var any = Object.keys(S.cur.holes).some(function (n) { return S.cur.holes[n].done; });
  if (any) S.rounds.push(S.cur);
  S.cur = null; save();
  if (!silent) { toast(any ? '라운드를 저장했습니다' : '기록이 없어 저장하지 않았습니다'); go(any ? 'card' : 'home'); }
}

/* ---------- 2. 홀 화면 ---------- */
function hole() {
  if (!S.cur) return go('home');
  startGPS(); meM = null; tapM = null;
  var r = S.cur, n = r.hole, c = course(r.course), H = r.holes[n], par = parOf(c.id, n), tot = totalTo(n - 1);
  var h = '<div class="head"><button class="btn sm" id="prev" aria-label="이전 홀">‹</button><div class="grow" style="text-align:center"><h1>' + n + '번 홀</h1><div class="sub">파' + par + ' · ' + esc(c.name) + ' · ' + esc(r.tee) + ' 티</div></div><span class="pill" style="padding:6px 9px">합계 <span class="num">' + (tot.played ? fmtRel(tot.rel) : '-') + '</span></span><button class="btn sm" id="next" aria-label="다음 홀">›</button></div>';
  h += '<div class="dist"><div><span>앞</span><b class="num" id="dF">-</b></div><div class="mid"><span>그린 중간</span><b class="num" id="dC">-</b></div><div><span>뒤</span><b class="num" id="dB">-</b></div></div>';
  h += '<div class="muted" id="gps" style="margin-top:6px">위치 찾는 중…</div>';
  h += '<div class="mapwrap"><div id="map" class="' + (mapBig ? 'big' : '') + '"></div><button class="mapbtn" id="big" aria-label="지도 크게 보기"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg></button><div class="tip" id="tip">' + (tapMode ? '그린 가운데를 누르세요' : '지도를 누르면 그곳까지 · 그곳에서 그린까지 거리') + '</div></div>';
  h += '<div class="row" style="margin-top:8px"><button class="btn sm" id="setGreen">' + (greenOf(c.id, n) ? '그린 위치 고치기' : '그린 위치 찍기') + '</button><span class="muted grow" id="gsrc"></span></div>';
  h += '<div class="shots" id="shots"></div>';
  h += '<div class="card" id="rec" style="margin-top:8px"></div>';
  h += '<div class="grid g4">' + CLUBS.map(function (k) { return '<button class="chip num' + (k === sel ? ' solid on' : '') + '" data-club="' + k + '">' + k + '</button>'; }).join('') + '</div>';
  h += '<div style="margin-top:10px"><button class="btn pri big" id="shot">여기서 샷 기록 (' + esc(sel) + ')</button></div>';
  h += '<div class="grid g2" style="margin-top:8px"><button class="btn" id="undo">마지막 샷 지우기</button><button class="btn" id="fin">그린 위 — 홀 마치기</button></div>';
  $('#app').innerHTML = h;
  $('#prev').onclick = function () { if (r.hole > 1) { r.hole--; tapPt = null; E = null; save(); hole(); } };
  $('#next').onclick = function () { if (r.hole < c.holes) { r.hole++; tapPt = null; E = null; save(); hole(); } };
  $('#big').onclick = function () { mapBig = !mapBig; $('#map').classList.toggle('big', mapBig); if (map) setTimeout(function () { map.invalidateSize(); }, 50); };
  $('#setGreen').onclick = function () { tapMode = 'green'; $('#tip').textContent = '지도에서 그린 가운데를 누르세요'; toast('지도에서 그린 가운데를 누르세요'); };
  document.querySelectorAll('[data-club]').forEach(function (b) { b.onclick = function () { sel = b.dataset.club; document.querySelectorAll('[data-club]').forEach(function (x) { x.className = 'chip num' + (x.dataset.club === sel ? ' solid on' : ''); }); $('#shot').textContent = '여기서 샷 기록 (' + sel + ')'; }; });
  $('#shot').onclick = recordShot;
  $('#undo').onclick = function () { if (H.shots.length && confirm('마지막 샷을 지울까요?')) { H.shots.pop(); if (H.shots.length) delete H.shots[H.shots.length - 1].d; save(); hole(); } };
  $('#fin').onclick = function () { go('end'); };
  drawMap();
  updateHole();
}
function drawMap() {
  if (!window.L) { $('#map').innerHTML = '<div style="color:#fff;padding:20px">지도를 불러오지 못했습니다 (인터넷 확인)</div>'; return; }
  var r = S.cur, n = r.hole, c = course(r.course), gr = greenOf(c.id, n), o = S.osm[c.id] && S.osm[c.id].holes[n];
  map = L.map('map', { zoomControl: false, attributionControl: true });
  L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { maxZoom: 20, maxNativeZoom: 19, attribution: 'Esri, Maxar' }).addTo(map);
  layers = L.layerGroup().addTo(map);
  var pts = [];
  if (o && o.line) { L.polyline(o.line, { color: '#fff', weight: 2, dashArray: '6 6', opacity: .8 }).addTo(layers); pts = pts.concat(o.line); }
  if (gr) { if (gr.poly) { L.polygon(gr.poly, { color: '#A8CF8C', weight: 2, fillOpacity: .25 }).addTo(layers); pts = pts.concat(gr.poly); } L.circleMarker(gr.c, { radius: 5, color: '#fff', fillColor: '#E24B4A', fillOpacity: 1, weight: 2 }).addTo(layers); pts.push(gr.c); }
  (S.cur.holes[n].shots || []).forEach(function (s, i) { L.circleMarker([s.lat, s.lng], { radius: 6, color: '#fff', fillColor: '#F0B44C', fillOpacity: 1, weight: 2 }).bindTooltip(String(i + 1), { permanent: true, direction: 'top', className: 'lbtag' }).addTo(layers); });
  var p = here(); if (p && (!pts.length || meters(p, pts[pts.length - 1]) < 1500)) pts.push(p);
  if (pts.length > 1) map.fitBounds(L.latLngBounds(pts), { padding: [30, 30], maxZoom: 18 });
  else map.setView(p || (pts[0]) || c.c, p || pts[0] ? 17 : 15);
  map.on('click', function (e) {
    var pt = [e.latlng.lat, e.latlng.lng];
    if (tapMode === 'green') {
      S.greens[c.id] = S.greens[c.id] || {}; S.greens[c.id][n] = pt; tapMode = null; save(); toast(n + '번 홀 그린 위치를 저장했습니다'); hole(); return;
    }
    tapPt = pt; updateHole();
  });
}
var meM = null, tapM = null;
function updateHole() {
  if (!S.cur || view !== 'hole' || !$('#dC')) return;
  var r = S.cur, n = r.hole, c = course(r.course), H = r.holes[n], gr = greenOf(c.id, n), p = here();
  var d = greenDist(gr, p);
  $('#dF').textContent = d && d.f != null ? d.f : '-';
  $('#dC').textContent = d ? d.c : '-';
  $('#dB').textContent = d && d.b != null ? d.b : '-';
  $('#gps').textContent = !p ? '위치 찾는 중… (하늘이 트인 곳에서 더 정확)' : ('위치 정확도 ±' + Math.round(G.acc * YD) + '야드' + (G.acc > 20 ? ' — 아직 부정확해요, 잠시 기다려 주세요' : ''));
  $('#gsrc').textContent = !gr ? '이 홀 그린 위치가 없습니다' : (gr.src === 'mine' ? '그린: 내가 찍은 위치 (가운데만)' : '그린: 지도 자료');
  $('#shots').innerHTML = '<span class="muted" style="border:0;padding:5px 0;background:none">이번 홀</span>' + (H.shots.length ? H.shots.map(function (s, i) { return '<span><b>' + (i + 1) + '</b> ' + esc(s.club) + (s.d ? ' · <b class="num">' + s.d + '</b>' : '') + '</span>'; }).join('') : '<span>아직 없음</span>');
  var rec = recommend(d && d.c);
  $('#rec').innerHTML = rec ? '<div class="row"><span class="pill dark">추천</span><b style="font-size:17px">' + esc(rec.a.club) + '</b><span class="muted grow" style="text-align:right">평균 <b class="num">' + rec.a.d + '</b> · ' + rec.a.src + '</span></div>' + (rec.b ? '<div class="row muted" style="margin-top:6px"><span class="pill">2순위</span><span><b style="color:#18201B">' + esc(rec.b.club) + '</b> ' + rec.b.d + ' — 핀이 뒤쪽이거나 앞이 위험할 때</span></div>' : '') : '<span class="muted">클럽 추천: 거리표에 내 클럽 거리를 넣거나 샷이 쌓이면 나옵니다.</span>';
  if (map && window.L) {
    if (p) { if (!meM) meM = L.circleMarker(p, { radius: 8, color: '#1E5A3A', fillColor: '#fff', fillOpacity: 1, weight: 3 }); meM.setLatLng(p); if (!map.hasLayer(meM)) meM.addTo(map); }
    if (tapPt) {
      var a = p ? yards(p, tapPt) : null, b = gr ? yards(tapPt, gr.c) : null;
      if (!tapM) tapM = L.circleMarker(tapPt, { radius: 8, color: '#fff', fillColor: '#F0B44C', fillOpacity: 1, weight: 3 });
      tapM.setLatLng(tapPt).unbindTooltip().bindTooltip((a != null ? '여기까지 ' + a : '') + (b != null ? ' · 그린까지 ' + b : ''), { permanent: true, direction: 'top', className: 'lbtag' });
      if (!map.hasLayer(tapM)) tapM.addTo(map);
    }
  }
}
function recordShot() {
  var p = here();
  if (!p) { toast('위치를 아직 못 찾았습니다. 잠시 뒤 다시 눌러 주세요'); return; }
  var H = S.cur.holes[S.cur.hole], last = H.shots[H.shots.length - 1];
  if (last) last.d = yards([last.lat, last.lng], p);
  H.shots.push({ club: sel, lat: p[0], lng: p[1], t: Date.now(), acc: G.acc });
  save(); toast((H.shots.length) + '번째 샷 (' + sel + ') 기록' + (last ? ' · 앞 샷 ' + last.d + '야드' : '')); tapPt = null; tapM = null; meM = null; hole();
}

/* ---------- 3. 홀 마침 ---------- */
var E = null;
function holeEnd() {
  var r = S.cur, n = r.hole, c = course(r.course), H = r.holes[n];
  if (!E || E.n !== n) E = { n: n, par: parOf(c.id, n), putts: H.putts != null ? H.putts : 2, first: H.first || null, pen: H.pen || 0, tee: H.tee || null, adj: H.score != null ? H.score - (H.shots.length + (H.putts != null ? H.putts : 2) + (H.pen || 0)) : 0 };
  var shots = H.shots.length, score = Math.max(1, shots + E.putts + E.pen + E.adj);
  var h = '<div class="head"><div class="grow"><div class="sub">' + esc(c.name) + ' · ' + n + '번 홀</div><h1>' + n + '번 홀 마침</h1></div><button class="btn pri" id="mic" style="border-radius:24px">🎤 말로 입력</button></div>';
  h += '<div id="vbox"></div>';
  h += '<div class="lbl">파</div><div class="grid g3">' + [3, 4, 5].map(function (x) { return '<button class="chip' + (E.par === x ? ' on' : '') + '" data-par="' + x + '">파' + x + '</button>'; }).join('') + '</div>';
  if (E.par >= 4) h += '<div class="lbl">티샷 결과</div><div class="grid g3">' + [['L', '← 왼쪽'], ['F', '페어웨이'], ['R', '오른쪽 →']].map(function (x) { return '<button class="chip' + (E.tee === x[0] ? ' on' : '') + '" data-tee="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div>';
  h += '<div class="lbl">퍼트 수</div><div class="grid g4">' + [0, 1, 2, 3, 4].slice(1).map(function (x) { return '<button class="chip num' + (E.putts === x ? ' solid on' : '') + '" data-putt="' + x + '" style="height:52px;font-size:22px">' + (x === 4 ? '4+' : x) + '</button>'; }).join('') + '</div>';
  h += '<div class="lbl">첫 퍼트 거리 <small>· 고르지 않아도 됨</small></div><div class="grid g3">' + [['S', '가까움', '3야드 안'], ['M', '중간', '3~10야드'], ['L', '멂', '10야드 넘게']].map(function (x) { return '<button class="chip' + (E.first === x[0] ? ' on' : '') + '" data-first="' + x[0] + '">' + x[1] + '<br><small>' + x[2] + '</small></button>'; }).join('') + '</div>';
  h += '<div class="lbl">벌타 <small>· OB · 해저드 · 언플레이어블</small></div><div class="grid g4">' + [0, 1, 2, 3].map(function (x) { return '<button class="chip num' + (E.pen === x ? ' on' : '') + '" data-pen="' + x + '">' + (x === 3 ? '3+' : x) + '</button>'; }).join('') + '</div>';
  h += '<div class="card score" style="margin-top:14px"><div><div class="muted">기록한 샷 ' + shots + ' + 퍼트 ' + E.putts + ' + 벌타 ' + E.pen + (E.adj ? ' ' + (E.adj > 0 ? '+ ' : '− ') + Math.abs(E.adj) + '(고침)' : '') + '</div><b style="font-size:16px">' + symName(score - E.par) + '</b></div><div class="stepper"><button id="minus" aria-label="한 타 빼기">−</button><b class="num">' + score + '</b><button id="plus" aria-label="한 타 더하기">＋</button></div></div>';
  h += '<p class="muted">샷을 다 기록하지 못했으면 − ＋로 타수를 맞추세요.</p>';
  h += '<div class="grid g2" style="margin-top:8px"><button class="btn" id="back">샷 고치기</button><button class="btn pri" id="ok">' + (n < c.holes ? (n + 1) + '번 홀로 →' : '라운드 마치기') + '</button></div>';
  $('#app').innerHTML = h;
  function bind(attr, key, num) { document.querySelectorAll('[data-' + attr + ']').forEach(function (b) { b.onclick = function () { var v = b.getAttribute('data-' + attr); E[key] = num ? +v : v; holeEnd(); }; }); }
  bind('par', 'par', true); bind('tee', 'tee'); bind('putt', 'putts', true); bind('first', 'first'); bind('pen', 'pen', true);
  $('#minus').onclick = function () { if (score > 1) { E.adj--; holeEnd(); } };
  $('#plus').onclick = function () { E.adj++; holeEnd(); };
  $('#back').onclick = function () { go('hole'); };
  $('#ok').onclick = function () { saveHole(score); };
  $('#mic').onclick = listen;
}
function saveHole(score) {
  var r = S.cur, n = r.hole, c = course(r.course), H = r.holes[n], gr = greenOf(c.id, n);
  var last = H.shots[H.shots.length - 1];
  if (last && !last.d && gr) { last.d = yards([last.lat, last.lng], gr.c); last.approx = true; }
  H.par = E.par; H.putts = E.putts; H.first = E.first; H.pen = E.pen; H.tee = E.par >= 4 ? E.tee : null; H.score = score; H.done = true;
  S.pars[c.id] = S.pars[c.id] || {}; S.pars[c.id][n] = E.par;
  E = null;
  if (n < c.holes) { r.hole = n + 1; save(); toast(n + '번 홀 ' + score + '타 저장'); go('hole'); }
  else { save(); finishRound(); }
}
function symName(d) { return d <= -2 ? '이글' : d === -1 ? '버디' : d === 0 ? '○ 파' : d === 1 ? '△ 보기' : d === 2 ? '□ 더블 보기' : '트리플 이상 (+' + d + ')'; }
function fmtRel(x) { return x === 0 ? 'E' : (x > 0 ? '+' : '') + x; }
function totalTo(k) { var s = 0, p = 0, played = 0; for (var i = 1; i <= k; i++) { var H = S.cur.holes[i]; if (H && H.done) { s += H.score; p += H.par; played++; } } return { rel: s - p, played: played }; }

/* 말로 입력 — 「다섯 타, 투 퍼트」「보기 퍼트 두 개 벌타 하나」 */
var NUMW = { '하나': 1, '한': 1, '원': 1, '둘': 2, '두': 2, '투': 2, '셋': 3, '세': 3, '쓰리': 3, '넷': 4, '네': 4, '포': 4, '다섯': 5, '여섯': 6, '일곱': 7, '여덟': 8, '아홉': 9, '열': 10, '영': 0, '없': 0, '노': 0 };
var NUMRE = '(\\d+|다섯|여섯|일곱|여덟|아홉|하나|쓰리|한|원|둘|두|투|셋|세|넷|네|포|열|영|없|노)';
function nv(w) { return /^\d+$/.test(w) ? +w : NUMW[w]; }
function parseVoice(t, par) {
  var o = {}, m;
  t = t.replace(/[.,!?]/g, ' ').replace(/\s+/g, ' ');
  if ((m = t.match(new RegExp(NUMRE + '\\s*(번\\s*)?(퍼트|펏|퍼팅)'))) || (m = t.match(new RegExp('(퍼트|펏|퍼팅)\\s*' + NUMRE)))) o.putts = nv(m[1] && /퍼|펏/.test(m[1]) ? m[2] : m[1]);
  if ((m = t.match(new RegExp('벌타\\s*' + NUMRE))) || (m = t.match(new RegExp(NUMRE + '\\s*벌타')))) o.pen = nv(m[1] === '벌타' ? m[2] : m[1]);
  if (/벌타\s*(없|노)/.test(t)) o.pen = 0;
  if ((m = t.match(new RegExp(NUMRE + '\\s*타(?!수)')))) o.score = nv(m[1]);
  if (o.score == null) {
    if (/트리플/.test(t)) o.score = par + 3; else if (/더블/.test(t)) o.score = par + 2; else if (/보기/.test(t)) o.score = par + 1;
    else if (/버디/.test(t)) o.score = par - 1; else if (/(^|\s)파(\s|$)/.test(t)) o.score = par;
  }
  if (/왼쪽/.test(t)) o.tee = 'L'; else if (/오른쪽/.test(t)) o.tee = 'R'; else if (/페어웨이/.test(t)) o.tee = 'F';
  return o;
}
function listen() {
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) { askText(); return; }
  var rec = new SR(); rec.lang = 'ko-KR'; rec.interimResults = false; rec.maxAlternatives = 1;
  $('#vbox').innerHTML = '<div class="voice">듣고 있어요… 예: "다섯 타, 투 퍼트"</div>';
  rec.onresult = function (e) { applyVoice(e.results[0][0].transcript); };
  rec.onerror = function () { $('#vbox').innerHTML = ''; askText(); };
  rec.onend = function () { if ($('#vbox') && /듣고 있어요/.test($('#vbox').textContent)) $('#vbox').innerHTML = ''; };
  try { rec.start(); } catch (e) { askText(); }
}
function askText() {
  var t = prompt('자판의 🎤(받아쓰기)를 눌러 말하거나 글로 넣으세요.\n예: 다섯 타 투 퍼트 벌타 하나');
  if (t) applyVoice(t);
}
function applyVoice(t) {
  var o = parseVoice(t, E.par), shots = S.cur.holes[S.cur.hole].shots.length;
  var putts = o.putts != null ? Math.min(4, o.putts) : E.putts, pen = o.pen != null ? Math.min(3, o.pen) : E.pen;
  var score = o.score != null ? o.score : shots + putts + pen + E.adj;
  var parts = [];
  if (o.score != null) parts.push(score + '타 ' + symName(score - E.par).replace(/^[○△□] /, ''));
  if (o.putts != null) parts.push(putts + '퍼트'); if (o.pen != null) parts.push('벌타 ' + pen); if (o.tee) parts.push({ L: '티샷 왼쪽', R: '티샷 오른쪽', F: '페어웨이' }[o.tee]);
  if (!parts.length) { $('#vbox').innerHTML = '<div class="voice">“' + esc(t) + '” — 알아듣지 못했어요. 다시 눌러 말씀해 주세요.</div>'; return; }
  $('#vbox').innerHTML = '<div class="voice row"><span class="grow">“' + esc(t) + '” → <b>' + esc(parts.join(' · ')) + '</b> 맞나요?</span><button class="btn sm pri" id="vok">확인</button></div>';
  $('#vok').onclick = function () { E.putts = putts; E.pen = pen; if (o.tee) E.tee = o.tee; E.adj = score - (shots + putts + pen); holeEnd(); };
}

/* ---------- 4. 스코어카드 ---------- */
function symCell(score, par) {
  if (score == null) return '<span></span>';
  var d = score - par, cls = d <= -1 ? 'bir' : d === 0 ? 'par' : d === 1 ? 'bog' : d === 2 ? 'dbl' : 'tri';
  return '<span class="sym ' + cls + ' num">' + (cls === 'bog' ? '<i>' + score + '</i>' : score) + '</span>';
}
function roundSum(r) {
  var c = course(r.course), o = { score: 0, par: 0, putts: 0, pen: 0, fw: 0, fwN: 0, gir: 0, ud: 0, udN: 0, pars: 0, dbl: 0, bog: 0, played: 0, front: 0, back: 0 };
  for (var n = 1; n <= c.holes; n++) {
    var H = r.holes[n]; if (!H || !H.done) continue;
    o.played++; o.score += H.score; o.par += H.par; o.putts += H.putts; o.pen += H.pen;
    if (n <= 9) o.front += H.score; else o.back += H.score;
    var d = H.score - H.par; if (d <= 0) o.pars++; else if (d === 1) o.bog++; else if (d >= 2) o.dbl++;
    if (H.par >= 4 && H.tee) { o.fwN++; if (H.tee === 'F') o.fw++; }
    var gir = (H.score - H.putts) <= H.par - 2; if (gir) o.gir++;
    else { o.udN++; if (H.putts === 1 && H.score <= H.par) o.ud++; }
  }
  return o;
}
function card() {
  var r = S.cur || S.rounds[S.rounds.length - 1];
  if (!r) { $('#app').innerHTML = '<div class="head"><h1>기록</h1></div><div class="card">아직 기록이 없습니다. 라운드를 시작해 보세요.</div>' + backupBox(); bindBackup(); return; }
  var c = course(r.course), s = roundSum(r), d = new Date(r.date);
  var h = '<div class="head"><div class="grow"><div class="sub">' + esc(c.name) + ' · ' + (d.getMonth() + 1) + '월 ' + d.getDate() + '일 · ' + esc(r.tee) + ' 티' + (r === S.cur ? ' · 진행 중' : '') + '</div><h1>스코어카드</h1></div></div>';
  h += '<div class="dist" style="margin-bottom:8px"><div><span>전반 · 목표 44</span><b class="num">' + (s.front || '-') + '</b></div><div><span>후반 · 목표 45</span><b class="num">' + (s.back || '-') + '</b></div><div><span>합계 (' + s.played + '홀)</span><b class="num">' + (s.score || '-') + '</b></div></div>';
  if (s.played) h += '<div class="card row" style="justify-content:space-between;font-size:13px"><span class="muted">○ ' + s.pars + ' · △ ' + s.bog + ' · □ ' + s.dbl + '</span>' + (s.played === 18 ? '<b>90 + 더블 ' + s.dbl + ' − 파 ' + s.pars + ' = ' + (90 + s.dbl - s.pars) + '</b>' : '<b>' + fmtRel(s.score - s.par) + '</b>') + '</div>';
  [[1, 9], [10, 18]].forEach(function (rg) {
    if (rg[0] > c.holes) return;
    var row = function (k, f) { var x = '<span class="k">' + k + '</span>', t = 0, any = false; for (var n = rg[0]; n <= rg[1]; n++) { var H = r.holes[n] || {}; var v = f(H, n); x += v.html; if (v.val != null) { t += v.val; any = true; } } return x + '<b class="num">' + (any ? t : '') + '</b>'; };
    h += '<div class="card"><div class="sc num">' +
      row('홀', function (H, n) { return { html: '<span class="muted">' + n + '</span>' }; }) +
      row('파', function (H, n) { var p = H.par || parOf(c.id, n); return { html: '<span>' + p + '</span>', val: p }; }) +
      row('타수', function (H) { return { html: H.done ? symCell(H.score, H.par) : '<span></span>', val: H.done ? H.score : null }; }) +
      row('퍼트', function (H) { return { html: '<span>' + (H.done ? H.putts : '') + '</span>', val: H.done ? H.putts : null }; }) +
      row('벌타', function (H) { return { html: '<span style="color:#B4461B;font-weight:700">' + (H.done && H.pen ? H.pen : '') + '</span>', val: H.done ? H.pen : null }; }) +
      '</div></div>';
  });
  h += '<div class="muted" style="margin-bottom:8px">○ 파 · △ 보기 · □ 더블 보기 — 「90타 깨기」 표시</div>';
  h += '<div class="grid g4"><div class="stat"><span>퍼트</span><b class="num">' + s.putts + '</b></div><div class="stat"><span>페어웨이</span><b class="num">' + s.fw + '/' + s.fwN + '</b></div><div class="stat"><span>그린 적중</span><b class="num">' + s.gir + '/' + s.played + '</b></div><div class="stat"><span>업앤다운</span><b class="num">' + s.ud + '/' + s.udN + '</b></div></div>';
  if (S.rounds.length) h += '<div class="lbl">지난 라운드</div>' + S.rounds.slice().reverse().slice(0, 10).map(function (x) { var y = roundSum(x), dd = new Date(x.date); return '<div class="card row"><span class="grow">' + esc(course(x.course).name) + ' <span class="muted">' + (dd.getMonth() + 1) + '/' + dd.getDate() + ' · ' + y.played + '홀</span></span><b class="num">' + y.score + '</b></div>'; }).join('');
  h += backupBox();
  $('#app').innerHTML = h; bindBackup();
}
function backupBox() { return '<div class="lbl">백업</div><div class="grid g2"><button class="btn" id="exp">백업 파일 내보내기</button><label class="btn" style="display:flex;align-items:center;justify-content:center">백업 불러오기<input type="file" id="imp" accept="application/json,.json" style="display:none"></label></div><p class="muted">기록은 이 아이폰 안에 저장됩니다. 가끔 백업 파일을 구글 드라이브에 넣어 두세요.</p>'; }
function bindBackup() {
  $('#exp').onclick = function () {
    var copy = JSON.parse(JSON.stringify(S)); if (copy.ai) copy.ai.code = ''; /* 입장 코드는 백업에 넣지 않음 */
    var blob = new Blob([JSON.stringify(copy)], { type: 'application/json' }), a = document.createElement('a');
    var d = new Date(); a.href = URL.createObjectURL(blob); a.download = '내골프-백업-' + d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate() + '.json'; document.body.appendChild(a); a.click(); a.remove();
  };
  $('#imp').onchange = function (e) {
    var f = e.target.files[0]; if (!f) return; var rd = new FileReader();
    rd.onload = function () { try { var d = JSON.parse(rd.result); if (!d.rounds) throw 0; if (!confirm('백업으로 지금 기록을 바꿀까요? (지금 기록은 사라집니다)')) return; S = Object.assign(def(), d); save(); toast('백업을 불러왔습니다'); go('card'); } catch (x) { toast('이 파일은 내 골프 백업이 아닙니다'); } };
    rd.readAsText(f);
  };
}

/* ---------- 5. 분석 ---------- */
function stats() {
  var rs = S.rounds.filter(function (r) { return roundSum(r).played >= 9; });
  var h = '<div class="head"><div class="grow"><div class="sub">저장된 라운드 ' + S.rounds.length + '개</div><h1>분석</h1></div></div>';
  var last = rs.slice(-3);
  if (last.length) {
    var a = { putts: 0, fw: 0, fwN: 0, gir: 0, ud: 0, udN: 0, played: 0, score: 0, dbl: 0, bog: 0 };
    last.forEach(function (r) { var s = roundSum(r); for (var k in a) a[k] += s[k]; });
    var per18 = function (v) { return Math.round(v / a.played * 18 * 10) / 10; };
    var rows = [
      ['퍼트 (18홀)', per18(a.putts), per18(a.putts) >= 34, '7장'],
      ['페어웨이', a.fw + '/' + a.fwN, a.fwN && a.fw / a.fwN <= 5 / 14, '3장'],
      ['그린 적중', a.gir + '/' + a.played, a.gir / a.played <= 2 / 18, '1·2장'],
      ['업앤다운', a.ud + '/' + a.udN, a.udN && a.ud / a.udN <= 1 / 5, '5·6장']
    ];
    h += '<div class="card"><div class="row" style="justify-content:space-between"><b>숫자 읽기</b><span class="muted">최근 ' + last.length + '라운드 · 「90타 깨기」 부록 E</span></div><table class="t" style="margin-top:6px">' + rows.map(function (x) { return '<tr><td style="font-weight:400">' + x[0] + '</td><td class="num"><b>' + x[1] + '</b></td><td>' + (x[2] ? '<span class="pill">' + x[3] + '</span>' : '<span class="muted">괜찮음</span>') + '</td></tr>'; }).join('') + '</table><p class="muted">보기 다음 더블보기가 자주 나오면 10장. 평균 타수 ' + Math.round(a.score / a.played * 18 * 10) / 10 + ' (18홀 기준)</p></div>';
  } else h += '<div class="card muted">9홀 이상 기록한 라운드가 생기면 「90타 깨기」 숫자 읽기 표가 나옵니다.</div>';
  var tf = { L: 0, F: 0, R: 0 }, tn = 0;
  S.rounds.concat(S.cur ? [S.cur] : []).forEach(function (r) { Object.keys(r.holes).forEach(function (n) { var t = r.holes[n].tee; if (t) { tf[t]++; tn++; } }); });
  if (tn) h += '<div class="card"><b>티샷 방향</b> <span class="muted">파4·파5 ' + tn + '번</span><div class="row num" style="margin-top:8px;height:30px;border-radius:8px;overflow:hidden;gap:0;font-weight:700;font-size:13px">' + [['L', '#DCE6DF', '#18201B'], ['F', '#1E5A3A', '#fff'], ['R', '#F3D9B5', '#6B3F00']].map(function (x) { var p = Math.round(tf[x[0]] / tn * 100); return p ? '<div style="width:' + p + '%;height:30px;background:' + x[1] + ';color:' + x[2] + ';display:flex;align-items:center;justify-content:center">' + p + '%</div>' : ''; }).join('') + '</div><div class="grid g3 muted" style="text-align:center;margin-top:4px"><span>왼쪽</span><span>페어웨이</span><span>오른쪽</span></div></div>';
  h += '<div class="card"><b>클럽별 실제 거리</b> <span class="muted">기록한 샷 (총거리)</span><table class="t" style="margin-top:6px"><tr><th>클럽</th><th>평균</th><th>기록 수</th></tr>' + CLUBS.map(function (k) { var s = shotStats(k); return '<tr><td class="num">' + k + '</td><td class="num">' + (s.avg || '-') + '</td><td class="num">' + s.n + '</td></tr>'; }).join('') + '</table><p class="muted">평균 = 최근 10개 중 위아래 2개씩 빼고 6개 (「80타 깨기」 4장). 10개 전에는 모두의 평균.</p></div>';
  $('#app').innerHTML = h;
}

/* ---------- 6. 거리표 ---------- */
function clubs() {
  var h = '<div class="head"><div class="grow"><div class="sub">야드 · 총거리(캐리 + 런)</div><h1>내 클럽 거리표</h1></div></div>';
  h += '<div class="card"><p class="muted" style="margin-top:0">"처음 넣는 거리"는 기록이 5개 쌓이기 전까지 클럽 추천에 씁니다.</p><table class="t"><tr><th>클럽</th><th>처음 넣는 거리</th><th>기록 평균</th><th>기록</th></tr>' + CLUBS.map(function (k) { var s = shotStats(k), b = (S.clubs[k] && S.clubs[k].base) || ''; return '<tr><td class="num">' + k + '</td><td><input class="num" inputmode="numeric" data-base="' + k + '" value="' + b + '" aria-label="' + k + ' 처음 넣는 거리"></td><td class="num">' + (s.avg || '-') + '</td><td class="num">' + s.n + '</td></tr>'; }).join('') + '</table></div>';
  h += '<div class="card"><b>칩 굴림 비율</b> <span class="muted">날아감 : 굴러감 · 「90타 깨기」 5장 기본값</span><div class="grid g4 num" style="margin-top:8px;text-align:center">' + [['56°', '1:1'], ['PW', '1:2'], ['9i', '1:3'], ['7i', '1:4']].map(function (x) { return '<div class="stat"><span>' + x[0] + '</span><b>' + x[1] + '</b></div>'; }).join('') + '</div></div>';
  var ai = S.ai || def().ai;
  h += '<div class="card"><b>Claude 연결</b> <span class="muted">Cloudflare 서버를 거쳐 Claude에 묻습니다</span>' +
    '<div class="lbl">서버 주소</div><input id="aiUrl" class="num" style="width:100%;height:44px;border:1px solid #E2E6E0;border-radius:10px;padding:0 10px;font-size:14px" value="' + esc(ai.url) + '">' +
    '<div class="lbl">입장 코드 <small>· 이 아이폰에만 저장, 백업 파일에는 안 들어감</small></div><input id="aiCode" type="password" autocomplete="off" style="width:100%;height:44px;border:1px solid #E2E6E0;border-radius:10px;padding:0 10px;font-size:16px" value="' + esc(ai.code) + '" placeholder="Cloudflare CODES에 넣은 코드">' +
    '<button class="btn pri full" id="aiTest" style="margin-top:10px">Claude 연결 시험</button><div id="aiOut" class="muted" style="margin-top:8px"></div></div>';
  h += '<div class="card muted">다음 단계에서 넣을 것: 캐리·런 따로 기록, 그린 주변 도우미, 스윙 카메라, Claude 코치 기능들</div>';
  $('#app').innerHTML = h;
  $('#aiTest').onclick = function () {
    S.ai = { url: $('#aiUrl').value.trim().replace(/\/+$/, ''), code: $('#aiCode').value.trim() }; save();
    var out = $('#aiOut'); out.textContent = '묻는 중…';
    askClaude([{ role: 'user', content: '골프앱 연결 시험입니다. 한국어로 짧은 인사 한 문장만 답해 주세요.' }], { quick: true, max_tokens: 80 })
      .then(function (t) { out.innerHTML = '<b style="color:#1E5A3A">연결 성공</b> — Claude: ' + esc(t); })
      .catch(function (e) { out.innerHTML = '<b style="color:#B4461B">연결 안 됨</b> — ' + esc(e.message); });
  };
  document.querySelectorAll('[data-base]').forEach(function (i) { i.onchange = function () { var v = parseInt(i.value, 10); S.clubs[i.dataset.base] = { base: v > 0 && v < 400 ? v : null }; save(); toast(i.dataset.base + ' ' + (v || '-') + '야드 저장'); }; });
}

/* ---------- Claude (Cloudflare 서버 거침) ---------- */
function askClaude(messages, o) {
  o = o || {}; var ai = S.ai || {};
  if (!ai.url || !ai.code) return Promise.reject(new Error('거리표 화면에서 서버 주소와 입장 코드를 넣어 주세요'));
  return fetch(ai.url, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Golf-Code': ai.code }, body: JSON.stringify({ messages: messages, system: o.system, quick: !!o.quick, max_tokens: o.max_tokens || 800 }) })
    .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) {
      if (r.ok && j.content && j.content[0]) return j.content.map(function (c) { return c.text || ''; }).join('');
      var m = j.error && (j.error.message || j.error) || ('서버 응답 ' + r.status);
      if (r.status === 401 && typeof j.error === 'string') m = '입장 코드가 맞지 않습니다 (Cloudflare의 CODES와 같은지 확인)';
      else if (/api.key|x-api-key|authentication/i.test(m) || (j.error && j.error.type === 'authentication_error')) m = 'API 키 문제: ' + m + ' (Cloudflare의 ANTHROPIC_API_KEY 확인)';
      throw new Error(m);
    }); }, function () { throw new Error('서버에 닿지 못했습니다 (인터넷·서버 주소 확인)'); });
}

/* ---------- 시작 ---------- */
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(function () {});
go(S.cur ? 'hole' : 'home');
