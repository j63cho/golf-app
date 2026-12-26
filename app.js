'use strict';
/* 내 골프 — 개인용 골프 웹앱 1단계 (조재원 목사님) */
var YD = 1.09361;
var CLUBS = ['Dr', '16.5°', '22H', '4i', '5i', '6i', '7i', '8i', '9i', 'PW', '52°', '56°']; /* 처음 가방 (아이디) */
var BAG0 = [['Dr', '드라이버', 9.5], ['16.5°', '우드', 16.5], ['22H', '하이브리드', 22], ['4i', '4번 아이언', null], ['5i', '5번 아이언', null], ['6i', '6번 아이언', null], ['7i', '7번 아이언', null], ['8i', '8번 아이언', null], ['9i', '9번 아이언', null], ['PW', '10번(PW)', null], ['52°', '웨지', 52], ['56°', '웨지', 56]];
function bag() { return S.bag; }
function clubOf(id) { for (var i = 0; i < S.bag.length; i++) if (S.bag[i].id === id) return S.bag[i]; return null; }
function clubName(id) { var c = clubOf(id); return c ? c.name : id; }
var COURSES = [
  { id: 'overpeck', name: 'Overpeck', ab: 'OP', town: '티넥', holes: 18, q: 'Overpeck', c: [40.876, -74.004] },
  { id: 'darlington', name: 'Darlington', ab: 'DA', town: '마와', holes: 18, q: 'Darlington', c: [41.070, -74.168] },
  { id: 'orchard', name: 'Orchard Hills', ab: 'OH', town: '패러머스', holes: 9, q: 'Orchard Hills', c: [40.9545, -74.0915] },
  { id: 'rockleigh', name: 'Rockleigh', ab: 'RL', town: '록클리', holes: 18, q: 'Rockleigh', c: [41.0043, -73.9407], nines: true },
  { id: 'soldier', name: 'Soldier Hill', ab: 'SH', town: '에머슨', holes: 18, q: 'Soldier Hill|Emerson Golf', c: [40.97079, -74.02344], addr: '99 Palisade Ave, Emerson, NJ 07630' },
  { id: 'valley', name: 'Valley Brook', ab: 'VB', town: '리버베일', holes: 18, q: 'Valley Brook', c: [40.9886, -74.0011] }
];
/* 코스별 공식 스코어카드 — 홀마다 파와 핸디캡(1 = 가장 어려운 홀) (2026-12-15 여러 스코어카드 자료를 맞춰 봄)
   Rockleigh는 레드(1~9번)+화이트(10~18번) 18홀 기준 — 블루 9홀은 자료가 서로 달라 넣지 않음 */
/* yd: 화이트 티 홀 거리(야드) — 2026-12-20 공개 스코어카드(GolfPass·GolfAdvisor)에서, 파가 위 par와 모두 맞는 것 확인 */
var CARD = {
  overpeck:   { par: [5,4,3,4,4,4,5,3,4, 4,4,5,4,3,4,4,5,3], hcp: [7,13,15,11,3,1,5,17,9, 4,10,8,12,6,2,16,14,18], yd: [486,350,155,318,418,415,454,122,325,368,381,458,354,192,413,366,489,131] },
  darlington: { par: [5,3,4,4,3,4,4,4,5, 4,5,3,4,5,4,3,4,4], hcp: [9,17,11,13,15,3,7,5,1, 2,8,18,12,10,14,16,4,6], yd: [487,178,357,344,191,353,367,376,507,404,490,177,337,475,295,179,373,446] },
  orchard:    { par: [4,4,5,3,4,4,4,3,4], hcp: [17,9,13,7,15,3,11,5,1], yd: [280,322,454,180,281,316,336,183,380] },
  rockleigh:  { par: [4,4,4,3,5,5,4,3,4, 4,4,4,3,4,5,3,5,4], hcp: [11,17,3,15,9,7,1,13,5, 14,2,8,16,10,4,18,6,12], yd: [358,328,395,161,459,485,453,202,403,289,403,365,188,346,483,165,493,322], nines: '레드+화이트' },
  soldier:    { par: [4,3,5,4,4,4,3,4,4, 5,3,4,4,4,4,4,3,5], hcp: [3,17,9,11,15,5,13,7,1, 10,18,2,16,6,4,14,12,8], yd: [390,140,499,380,377,376,176,403,415,495,162,437,340,413,436,341,162,545] }   /* v77: 사진에서 본 티 6개로 잰 길이와 맞는 스코어카드(6,487야드)로 바꿈 */,
  valley:     { par: [4,5,3,4,5,4,3,4,3, 4,4,3,5,4,4,4,3,4], hcp: [13,3,17,7,1,11,9,5,15, 12,14,18,2,10,6,4,16,8], yd: [310,480,153,370,552,361,188,396,140,300,294,161,464,319,357,402,167,337] }
};
function cardYd(cid, n) { var k = CARD[cid]; return k && k.yd && k.yd[n - 1] || null; }
function cardOf(cid) {
  var k = CARD[cid]; if (!k) return null;
  if (k.nines) { var nn = (S.cur && S.cur.course === cid) ? S.cur.nines : (S.pick && S.pick.nines); if ((nn || '레드+화이트') !== k.nines) return null; }
  return k;
}
function hcpOf(cid, n) { var k = cardOf(cid); return (k && k.hcp[n - 1]) || null; }
var TEES = ['블루', '화이트', '골드', '레드'];

/* ---------- 저장 ---------- */
var APPV = 84;   /* 판 번호 — 올릴 때마다 index.html ?v=, sw.js와 같이 바꿈 */
var S = load();
setTimeout(function () { if (shrinkOsm.did) save(); }, 1500);   /* 줄인 지도 자료를 바로 저장 */
function def() { return { clubs: {}, rounds: [], cur: null, greens: {}, pars: {}, osm: {}, pick: { course: 'overpeck', tee: '화이트' }, range: {}, ai: { url: 'https://golf-coach.jaewcho.workers.dev', code: '' } }; }
function load() {
  try { var d = JSON.parse(localStorage.getItem('golf.v1') || '{}'); var b = def(); for (var k in d) b[k] = d[k]; if (!b.ai || !b.ai.url) b.ai = def().ai;
    if (!b.bag) b.bag = BAG0.map(function (x) { var old = b.clubs && b.clubs[x[0]]; return { id: x[0], name: x[0], kind: x[1], loft: x[2], base: old && old.base || null, baseC: null }; });
    if (!b.range) b.range = {};
    try { shrinkOsm(b); } catch (x) {}
    return b; }
  catch (e) { return def(); }
}
/* 큰 저장소(IndexedDB): 아이폰의 작은 저장 칸(localStorage, 같은 주소의 다른 앱과 나눠 씀)이 차도 저장되게 (v60) */
var IDB = (function () {
  var dbp = null;
  function db() { if (!dbp) dbp = new Promise(function (ok, no) { if (!window.indexedDB) return no(new Error('큰 저장소 없음')); var r = indexedDB.open('golf', 1); r.onupgradeneeded = function () { r.result.createObjectStore('kv'); }; r.onsuccess = function () { r.result.onclose = function () { dbp = null; }; ok(r.result); }; r.onerror = function () { no(r.error || new Error('큰 저장소 열기 실패')); }; }); return dbp; }
  /* v70: 아이폰이 큰 저장소 연결을 끊으면(앱을 오래 뒤에 두었을 때) 다시 열고 한 번 더 */
  function again(f) { return f().catch(function () { dbp = null; return f(); }); }
  return {
    get: function (k) { return again(function () { return db().then(function (d) { return new Promise(function (ok, no) { var q = d.transaction('kv').objectStore('kv').get(k); q.onsuccess = function () { ok(q.result); }; q.onerror = function () { no(q.error); }; }); }); }); },
    put: function (k, v) { return again(function () { return db().then(function (d) { return new Promise(function (ok, no) { var t = d.transaction('kv', 'readwrite'); t.objectStore('kv').put(v, k); t.oncomplete = function () { ok(); }; t.onerror = function () { no(t.error); }; t.onabort = function () { no(t.error || new Error('저장 취소됨')); }; }); }); }); }
  };
})();
/* v70: 창이 둘 열려 있을 때 예전 창이 새 창의 기록(거리표 등)을 덮어쓰지 않게 — 저장된 것이 내 것보다 새것이면 그것을 읽음 */
function adopt(txt) {
  try { var d = JSON.parse(txt); if (!d || (d.savedAt || 0) <= (S.savedAt || 0)) return false;
    var b = def(); for (var k in d) b[k] = d[k]; if (!b.ai || !b.ai.url) b.ai = def().ai; if (!b.range) b.range = {}; S = b; save.last = JSON.stringify(S); save.kb = Math.round(txt.length / 1024);
    setTimeout(function () { if (typeof go === 'function') go(view); toast('다른 창에서 저장한 새 기록을 불러왔습니다'); }, 0); return true; } catch (e) { return false; }
}
function syncIn() { if (!save.ready) return; var t = null; try { t = localStorage.getItem('golf.v1'); } catch (e) {} if (t && adopt(t)) return; if (window.indexedDB) IDB.get('golf.v1').then(function (x) { if (x) adopt(x); }).catch(function () {}); }
document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') syncIn(); });
var saveCh = window.BroadcastChannel ? new BroadcastChannel('golf-save') : null; if (saveCh) saveCh.onmessage = function () { syncIn(); };
function save() {
  if (!save.ready) { save.pending = true; return true; }   /* 큰 저장소를 읽기 전에는 저장하지 않음(빈 자료로 덮어쓰지 않게) */
  var cur0 = null; try { cur0 = localStorage.getItem('golf.v1'); } catch (e) {} if (cur0 && adopt(cur0)) return true;
  /* v70: 바뀐 것이 없으면(화면만 다시 그림) 다시 저장하지 않음 — 두 창이 서로 되받아 저장하지 않게 */
  if (S.savedAt && !save.err && !save.idbErr && !save.idbPending) { try { if (JSON.stringify(S) === save.last) return true; } catch (e) {} }
  S.savedAt = Date.now();
  /* 저장 글 만들기: 혹시 저장할 수 없는 것(화면 조각·되돌이)이 섞여도 빼고 저장 */
  var str = function () {
    try { return JSON.stringify(S); } catch (e) {
      var seen = []; return JSON.stringify(S, function (k, v) { if (v && typeof v === 'object') { if (v.nodeType || seen.indexOf(v) >= 0) return undefined; seen.push(v); } return v; });
    }
  };
  var txt; try { txt = str(); } catch (e) { save.err = '저장 글 만들기 실패 ' + e.message; toast('저장이 안 됩니다: ' + save.err); return false; }
  save.last = txt; save.kb = Math.round(txt.length / 1024);
  try { cloudQueue(); } catch (e) {}   /* v82: 서버 자동 백업 */
  var idbOk = !!window.indexedDB;
  if (idbOk && save.idbRead) { IDB.put('golf.v1', txt).then(function () { save.idbErr = ''; if (saveCh) saveCh.postMessage(1); }, function (e) { save.idbErr = (e && e.message) || '실패'; if (save.err) toast('저장이 안 됩니다 — 화면을 닫지 말고 「백업 파일 내보내기」를 해 주세요'); }); snapSave(txt); }
  else if (idbOk) save.idbPending = true;   /* 큰 저장소를 아직 못 읽었으면 덮어쓰지 않고 기다림 */
  try { localStorage.setItem('golf.v1', txt); save.err = ''; save.where = '작은 칸+큰 저장소'; return true; }
  catch (e) { save.err = (e && (e.name || '') + ' ' + (e.message || '')) || '알 수 없음'; }
  /* 작은 칸이 찼음: 큰 저장소가 있으면 그것으로 저장(지도 자료는 지우지 않음) */
  if (idbOk && !save.idbErr) { save.where = '큰 저장소'; return true; }
  /* 큰 저장소도 없으면: 지도 자료부터 줄임 */
  /* v70: 지도는 저장할 글에서만 빼고, 화면에서 쓰는 지도는 지우지 않음 */
  var full = S.osm; S.osm = {};
  try { localStorage.setItem('golf.v1', str()); save.err = ''; save.where = '작은 칸(지도 빼고)'; S.osm = full; return true; } catch (e) { S.osm = full; }
  toast('저장이 안 됩니다: ' + save.err + ' — 이 글을 Claude에게 보내 주세요');
  return false;
}
/* 작은 칸을 무엇이 쓰는지(같은 주소의 다른 앱 포함) */
function lsInfo() {
  try { var a = [], tot = 0; for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i), n = (localStorage.getItem(k) || '').length; tot += n; a.push([k, n]); }
    a.sort(function (x, y) { return y[1] - x[1]; });
    return '<div class="muted" style="font-size:13px;margin-top:4px">작은 칸 전체 ' + Math.round(tot / 1024) + 'KB · ' + a.slice(0, 3).map(function (x) { return esc(x[0].slice(0, 18)) + ' ' + Math.round(x[1] / 1024) + 'KB'; }).join(' · ') + '</div>'; } catch (e) { return ''; }
}
/* 처음 열 때: 큰 저장소가 더 새것이면 그것을 씀 — 다 읽기 전에는 큰 저장소에 쓰지 않음 (v61) */
function idbBoot() {
  var S0 = S.savedAt || 0;
  save.ready = false;
  var finish = function () { save.idbRead = true; save.ready = true; if (save.pending || save.idbPending) { save.pending = save.idbPending = false; save(); } };
  if (!window.indexedDB) { save.ready = true; return; }
  var t0 = setTimeout(function () { save.ready = true; if (save.pending) { save.pending = false; save(); } }, 6000);   /* 6초 넘으면 화면 일은 계속(큰 저장소에는 아직 안 씀) */
  IDB.get('golf.v1').then(function (txt) {
    clearTimeout(t0);
    if (txt) { try { var d = JSON.parse(txt); if ((d.savedAt || 0) > S0) { var b = def(); for (var k in d) b[k] = d[k]; if (!b.ai || !b.ai.url) b.ai = def().ai; if (!b.range) b.range = {}; try { shrinkOsm(b); } catch (x) {} S = b; save.idbRead = true; save.ready = true; save.pending = save.idbPending = false; if (typeof go === 'function' && typeof view !== 'undefined') go(view); return; } } catch (e) {} }
    finish();
  }, function () { clearTimeout(t0); finish(); });
}
/* 예전 저장본: 10분마다 하나씩 8개까지 (잘못 지워졌을 때 되돌리기) */
function snapScore(txt) { try { var d = JSON.parse(txt); return (d.rounds || []).length * 10 + (d.bag || []).filter(function (k) { return k.base || k.baseC; }).length + (d.ai && d.ai.code ? 1 : 0); } catch (e) { return -1; } }
function snapSave(txt) {
  /* v69: 가장 기록이 많은 저장본(라운드·거리표·입장 코드)은 따로 지켜 둠 — 빈 저장본이 쌓여도 밀려나지 않게 */
  var sc = snapScore(txt);
  IDB.get('golf.best').then(function (b) { if (!b || sc >= (b.sc || 0)) IDB.put('golf.best', { at: Date.now(), txt: txt, sc: sc }); }).catch(function () {});
  var now = Date.now(); if (snapSave.last && now - snapSave.last < 600000) return; snapSave.last = now;
  IDB.get('golf.snaps').then(function (a) { a = a || []; if (a.length && now - a[0].at < 600000) return; a.unshift({ at: now, txt: txt }); IDB.put('golf.snaps', a.slice(0, 8)); }).catch(function () {});
}
function snapSum(txt) { try { var d = JSON.parse(txt), nb = (d.bag || []).filter(function (k) { return k.base || k.baseC; }).length; return '라운드 ' + (d.rounds || []).length + '개 · 거리표 ' + nb + '개 클럽' + (d.ai && d.ai.code ? ' · 입장 코드 있음' : ''); } catch (e) { return '읽을 수 없음'; } }
function snapSheet() {
  Promise.all([IDB.get('golf.snaps'), IDB.get('golf.best').catch(function () { return null; })]).then(function (r2) {
    var a = (r2[0] || []).slice(), best = r2[1]; if (best && best.txt) a.unshift({ at: best.at, txt: best.txt, best: 1 }); var ov = document.createElement('div'); ov.className = 'menuov'; ov.id = 'snapOv';
    ov.innerHTML = '<div class="menupan" style="max-height:calc(100vh - 24px);overflow:auto"><div class="row" style="justify-content:space-between"><b style="font-size:18px">예전 저장본</b><button class="btn sm" id="snX">닫기</button></div>' +
      (a.length ? a.map(function (x, i) { var t = new Date(x.at); return '<button class="btn full" data-sn="' + i + '" style="margin-top:8px;text-align:left;height:auto;padding:10px"><b>' + (t.getMonth() + 1) + '월 ' + t.getDate() + '일 ' + t.getHours() + ':' + String(t.getMinutes()).padStart(2, '0') + '</b><br><small class="muted">' + (x.best ? '⭐ 기록이 가장 많은 저장본 · ' : '') + snapSum(x.txt) + '</small></button>'; }).join('') : '<p class="muted">아직 저장본이 없습니다. 판 61부터 10분마다 하나씩 쌓입니다.</p>') + '</div>';
    document.body.appendChild(ov);
    $('#snX').onclick = function () { ov.remove(); };
    ov.querySelectorAll('[data-sn]').forEach(function (b) { b.onclick = function () { var x = a[+b.dataset.sn]; if (!confirm('이 저장본으로 되돌릴까요? (' + snapSum(x.txt) + ')')) return; var d = JSON.parse(x.txt), bb = def(); for (var k in d) bb[k] = d[k]; if (!bb.ai || !bb.ai.url) bb.ai = def().ai; S = bb; S.savedAt = Date.now(); /* v80: 되돌린 것이 도로 밀려나지 않게 */ save(); ov.remove(); toast('되돌렸습니다'); go('clubs'); }; });
  }).catch(function () { toast('큰 저장소를 열 수 없습니다'); });
}
/* 숲 자료는 홀 선 가까운(50m) 부분만, 점 40개까지 — 예전에 받은 큰 숲 자료도 줄임 */
function trimTr(tr, line) {
  return (tr || []).map(function (h) { var p = dens(h.pts, 15).filter(function (q) { return nearLine([q], line) < 50; }); return p.length >= 2 ? { pts: slim(p, 40).map(rnd6) } : null; }).filter(Boolean);
}
function shrinkOsm(b) {
  Object.keys(b.osm || {}).forEach(function (id) { var o = b.osm[id]; if (!o || !o.holes) return;
    Object.keys(o.holes).forEach(function (n) { var H = o.holes[n]; if (!H.tr || !H.tr.length || !H.line) return;
      if (!H.tr.some(function (t) { return t.pts && t.pts.length > 40; })) return;
      H.tr = trimTr(H.tr, H.line.concat(H.green ? [centroid(H.green)] : [])); shrinkOsm.did = 1; });
    Object.keys(o.holes).forEach(function (n) { (o.holes[n].hz || []).forEach(function (h) { if (h.pts && h.pts.length > 150) { h.pts = slim(h.pts, 150); shrinkOsm.did = 1; } }); }); });
}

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
/* 거리 단위 (2026-12-15): 안에서는 언제나 야드로 저장·계산, 화면에만 미터로 바꿔 보여 줌 */
function UM() { return S && S.unit === 'm'; }
function du(y) { return (y == null || y === '' || y === '-' || isNaN(y)) ? y : (UM() ? Math.round(+y * 0.9144) : y); }
function fromU(v) { return UM() ? Math.round(v / 0.9144) : v; }
function UL() { return UM() ? '미터' : '야드'; }
function unitText(s) {
  return s.replace(/(\d+)\s*~\s*(\d+)(\s*)야드/g, function (m, x, y, sp) { return Math.round(x * 0.9144) + '~' + Math.round(y * 0.9144) + sp + '미터'; })
    .replace(/(\d+(?:\.\d+)?)(\s*)야드/g, function (m, x, sp) { return Math.round(x * 0.9144) + sp + '미터'; })
    .replace(/야드/g, '미터');
}
function unitWalk(node) {
  if (!UM() || !node) return;
  if (node.nodeType === 3) { if (node.nodeValue.indexOf('야드') >= 0) { var p = node.parentNode; if (p && /^(SCRIPT|STYLE|TEXTAREA)$/.test(p.nodeName)) return; node.nodeValue = unitText(node.nodeValue); } return; }
  if (node.nodeType === 1) { if (node.placeholder && node.placeholder.indexOf('야드') >= 0) node.placeholder = unitText(node.placeholder); for (var c = node.firstChild; c; c = c.nextSibling) unitWalk(c); }
}
if (window.MutationObserver) new MutationObserver(function (ms) { if (!UM()) return; ms.forEach(function (m) { if (m.type === 'characterData') unitWalk(m.target); else m.addedNodes.forEach(unitWalk); }); }).observe(document.documentElement, { childList: true, subtree: true, characterData: true });
var toastT;
function toast(m) { var t = $('.toast'); if (!t) { t = document.createElement('div'); t.className = 'toast'; document.body.appendChild(t); } t.textContent = m; t.style.display = 'block'; t.style.bottom = ''; t.style.top = ''; if (document.body.classList.contains('playv')) { var gq = document.querySelector('.g18'); if (gq) { t.style.top = Math.max(4, gq.getBoundingClientRect().top + 4) + 'px'; t.style.bottom = 'auto'; } }  /* v56: 스코어 화면에서는 스코어표 위에 — 거리 숫자·단추를 가리지 않게 */ clearTimeout(toastT); toastT = setTimeout(function () { t.style.display = 'none'; }, 3200); }
function today() { var d = new Date(); return (d.getMonth() + 1) + '월 ' + d.getDate() + '일'; }

/* ---------- GPS ---------- */
var G = null, watchId = null;
var gpsErr = 0;
/* GPS (2026-12-15 고침): 아이폰은 가만히 서 있으면 위치를 새로 보내지 않음 → 8초마다 직접 한 번 더 묻기,
   오차 큰 위치(100m 넘게)는 좋은 위치가 있으면 버림, 끊기면 다시 켜기 */
var gpsTick = null, gpsWait = [];
function gpsTake(p) {
  var acc = Math.round(p.coords.accuracy);
  if (G && acc > 100 && G.acc <= 40 && Date.now() - G.t < 60000) return;   /* 엉터리 위치는 버림 */
  G = { lat: p.coords.latitude, lng: p.coords.longitude, acc: acc, t: Date.now() }; gpsErr = 0;
  var w = gpsWait; gpsWait = []; w.forEach(function (f) { f(); });
  if (view === 'hole') updateHole(); else if (view === 'play') updatePlay();
}
function gpsFail(e) {
  gpsErr = e.code;
  if (e.code === 1) { stopGPS(); }                                         /* 허락 안 됨 */
  else if (e.code === 2) { stopGPS(); setTimeout(function () { if (gpsView()) startGPS(); }, 4000); }  /* 잠깐 끊김 → 다시 켜기 */
  if (view === 'hole') updateHole(); else if (view === 'play') updatePlay();
}
function gpsNow(cb) {   /* 지금 위치를 한 번 바로 묻기 */
  if (!navigator.geolocation) return;
  if (cb) gpsWait.push(cb);
  navigator.geolocation.getCurrentPosition(gpsTake, function (e) { if (e.code === 1) gpsFail(e); }, { enableHighAccuracy: true, maximumAge: 0, timeout: 12000 });
}
function startGPS() {
  if (!navigator.geolocation) return;
  if (watchId == null) watchId = navigator.geolocation.watchPosition(gpsTake, gpsFail, { enableHighAccuracy: true, maximumAge: 0, timeout: 30000 });
  if (!gpsTick) gpsTick = setInterval(function () { if (!gpsView() || document.visibilityState !== 'visible') return; if (gpsAge() > 8000) gpsNow(); }, 8000);
}
function stopGPS() { if (watchId != null && navigator.geolocation) navigator.geolocation.clearWatch(watchId); watchId = null; if (gpsTick) { clearInterval(gpsTick); gpsTick = null; } }
function gpsView() { return view === 'hole' || view === 'play'; }
function gpsAge() { return G ? Date.now() - G.t : 1e9; }
function here() { return G && gpsAge() < 90000 ? [G.lat, G.lng] : null; }
/* 화면 켜 두기 (라운드 중 홀 화면) */
var wl = null;
function wakeOn() { if (S.awake === false || !('wakeLock' in navigator) || wl || document.visibilityState !== 'visible') return; navigator.wakeLock.request('screen').then(function (l) { wl = l; l.addEventListener('release', function () { wl = null; }); }).catch(function () {}); }
function wakeOff() { if (wl) { wl.release().catch(function () {}); wl = null; } }
document.addEventListener('visibilitychange', function () {
  if (document.visibilityState === 'visible') { if (view === 'hole' || view === 'end' || view === 'play') { wakeOn(); if (gpsView()) startGPS(); } }
  else stopGPS();
});

/* ---------- 코스 자료 (OpenStreetMap) ---------- */
function osmQuery(c) {
  var bb = '(40.80,-74.30,41.15,-73.88)';
  if (c.addr) { var ar = '(around:250,' + c.c[0] + ',' + c.c[1] + ')'; return osmQueryBase(c, bb).replace(/^\[out:json\]\[timeout:25\];\(.*?\)->\.c;/, '[out:json][timeout:25];(way["leisure"="golf_course"]' + ar + ';relation["leisure"="golf_course"]' + ar + ';)->.c;'); }   /* v74: 주소 자리 250m 안의 골프장 땅 */
  if (c.osm) return osmQueryBase(c, bb).replace(/^\[out:json\]\[timeout:25\];\(.*?\)->\.c;/, '[out:json][timeout:25];' + c.osm.t + '(' + c.osm.id + ')->.c;');
  return osmQueryBase(c, bb);
}
function osmQueryBase(c, bb) {
  return '[out:json][timeout:25];(way["leisure"="golf_course"]["name"~"' + c.q + '",i]' + bb + ';relation["leisure"="golf_course"]["name"~"' + c.q + '",i]' + bb + ';)->.c;.c map_to_area->.a;(way["golf"="hole"](area.a);way["golf"="green"](area.a);way["golf"="bunker"](area.a);way["golf"~"^(water_hazard|lateral_water_hazard)$"](area.a);way["natural"="water"](area.a);way["natural"="wood"](area.a);way["landuse"="forest"](area.a);way["natural"="tree_row"](area.a););out geom;.c out tags;';   /* v73: 잡은 골프장 이름도 받음 (지도 출처 보이기) */
}
/* v77: 앱 안에 넣은 홀 자료(coursedata.js) — 목사님이 위성 사진 그림으로 확인한 자리. 지도 서버에서 받지 않음 */
function builtOSM(c) {
  var B = window.BUILT && BUILT[c.id]; if (!B) return null;
  var old = S.osm[c.id]; if (old && old.src && old.src.g === 77) return old;
  var holes = {}, ng = 0;
  Object.keys(B.holes).forEach(function (n) {
    var h = B.holes[n], H = { par: (CARD[c.id] && CARD[c.id].par[n - 1]) || null, line: h.line };
    if (h.green) { H.green = h.green; ng++; }
    if (h.te && h.te !== 'map' && h.te !== 'seen') H.te = h.te;
    var line = H.line.concat(H.green ? [centroid(H.green)] : []);
    H.hz = B.hz.filter(function (z) { return nearLine(dens(z.pts, 10), line) < 40; });
    H.tr = trimTr(B.tr.filter(function (z) { return nearLine(dens(z.pts, 15), line) < 45; }), line);
    holes[n] = H;
  });
  if (old) { if (S.gsl) delete S.gsl[c.id]; if (S.offline) delete S.offline[c.id]; }   /* 예전 자리로 잰 그린 높이는 버림 */
  S.osm[c.id] = { v: 5, holes: holes, n: Object.keys(holes).length, nh: B.hz.length, at: Date.now(), src: { via: '앱에 넣은 자료(판 77)', names: [c.name + ' — 위성 사진으로 확인'], ng: ng, far: 0, addr: c.addr ? 2 : 0, g: 77 } };
  save();
  return S.osm[c.id];
}
function loadOSM(c, force) {
  var bo = builtOSM(c); if (bo) return Promise.resolve(bo);
  /* v3(2026-12-19): 숲(나무)도 받음. 예전(v2) 자료는 그대로 쓰고 뒤에서 조용히 새로 받음 — 코스에서 인터넷이 없어도 지도는 그대로 */
  if (S.osm[c.id] && !force && addrOk(c) && !(S.osm[c.id].src && S.osm[c.id].src.g === 76) && !osmUpg['g' + c.id]) { osmUpg['g' + c.id] = 1; return fetchOSM(c).catch(function () { return S.osm[c.id]; }); }   /* v76 */
  if (S.osm[c.id] && S.osm[c.id].v >= 2 && !force && addrOk(c)) {
    if (S.osm[c.id].v < 4 && !osmUpg[c.id]) { osmUpg[c.id] = 1; fetchOSM(c).then(function (o) { if (o.v >= 4 && ['cmap', 'hole', 'play', 'guide'].indexOf(view) >= 0) { toast(c.name + ' 지도 자료를 새로 맞췄습니다'); go(view); } }).catch(function () { osmUpg[c.id] = 0; }); }   /* v71: 옆 골프장이 섞였을 수 있는 예전 자료를 새로 받음 */
    return Promise.resolve(S.osm[c.id]);
  }
  return fetchOSM(c);
}
var osmUpg = {};
/* v74: 주소가 있는 골프장은 주소로 자리를 찾음 (한 번 찾으면 저장) */
function courseCenter(c) { if (c.addr && S.geo && S.geo[c.id]) { delete S.geo[c.id]; } return Promise.resolve(c.c); }   /* v75: 주소 글을 지도 서버에 물으면 주택가가 나와(목사님 확인) 쓰지 않음 — 주소의 클럽하우스 좌표(Tripadvisor·MapQuest·FullGolf·FreeGolfTracker가 같은 자리)를 씀 */
function addrOk(c) { var o = S.osm[c.id]; return !c.addr || !!(o && o.src && o.src.addr === 2); }
function slim(pts, max) { if (pts.length <= max) return pts; var k = Math.ceil(pts.length / max), o = []; for (var i = 0; i < pts.length; i += k) o.push(pts[i]); return o; }
function fetchOSM(c) {
  var c0 = c.c0 || (c.c0 = c.c.slice());   /* 처음 넣어 둔 가운데 좌표 */
  return courseCenter(c).then(function () { return fetchOSM0(c); }).then(function (o) {
    if (!c.addr || o.n || meters(c.c, c0) < 30) return o;   /* v74: 주소 자리에서 홀을 못 받으면 넣어 둔 좌표로 한 번 더 */
    var geo = c.c; c.c = c0;
    return fetchOSM0(c).then(function (o2) { if (!o2.n) c.c = geo; else { S.geo[c.id] = c0; save(); } return o2; });
  });
}
function fetchOSM0(c) {
  /* Overpass가 멈추면 OpenStreetMap 본 서버(map.json)에서 코스 둘레를 받아 같은 모양으로 바꿈 */
  var api = function () {
    if (!c.c) throw new Error('지도 서버가 응답하지 않습니다');
    var la = c.c[0], lo = c.c[1], dy = 0.013, dx = 0.018;
    /* 점이 너무 많으면(400) 네 조각으로 나눠 받음 */
    var box = function (w, s2, e, n, dep) {
      return fetch('https://api.openstreetmap.org/api/0.6/map.json?bbox=' + w + ',' + s2 + ',' + e + ',' + n).then(function (r) {
        if (r.status === 400 && dep < 2) { var mx = (w + e) / 2, my = (s2 + n) / 2;
          return Promise.all([box(w, s2, mx, my, dep + 1), box(mx, s2, e, my, dep + 1), box(w, my, mx, n, dep + 1), box(mx, my, e, n, dep + 1)]).then(function (a) { return { elements: [].concat.apply([], a.map(function (x) { return x.elements || []; })) }; }); }
        if (!r.ok) throw new Error('지도 서버 ' + r.status); return r.json();
      });
    };
    return box(lo - dx, la - dy, lo + dx, la + dy, 0)
      .then(function (j) {
        var seen = {}; j.elements = (j.elements || []).filter(function (e) { var k = e.type + e.id; if (seen[k]) return false; seen[k] = 1; return true; });
        var N = {}, out = []; (j.elements || []).forEach(function (e) { if (e.type === 'node') N[e.id] = e; });
        courseArea.names = [];
        var area = courseArea(c, j.elements || [], N);   /* v71: 이 골프장 땅 안의 홀만 — 옆 골프장 홀이 섞이지 않게 */
        (j.elements || []).forEach(function (e) {
          var t = e.tags; if (e.type !== 'way' || !t) return;
          if (t.golf === 'hole' && area) { var L = e.nodes.map(function (id) { var q = N[id]; return q ? [q.lat, q.lon] : null; }).filter(Boolean); if (L.length > 1 && !area([(L[0][0] + L[L.length - 1][0]) / 2, (L[0][1] + L[L.length - 1][1]) / 2]) && !area(L[0]) && !area(L[L.length - 1]) && !area(L[Math.floor(L.length / 2)])) return; }   /* v73: 티·가운데·끝 중 하나라도 이 골프장 땅 안이면 남김 */
          if (!(t.golf || t.natural === 'water' || t.natural === 'wood' || t.landuse === 'forest' || t.natural === 'tree_row')) return;
          out.push({ type: 'way', tags: t, geometry: e.nodes.map(function (id) { var n = N[id]; return n ? { lat: n.lat, lon: n.lon } : null; }).filter(Boolean) });
        });
        return { elements: out, via: '둘레 받기', names: courseArea.names.length ? courseArea.names : [c.addr ? '주소 자리(클럽하우스) 둘레에 골프장 땅이 지도 자료에 없음' : '이름으로 못 찾음 — 좌표 둘레 전부'] };
      });
  };
  var ac = window.AbortController ? new AbortController() : null; if (ac) setTimeout(function () { ac.abort(); }, 15000);   /* 15초 넘으면 본 서버로 */
  return fetch('https://overpass-api.de/api/interpreter', { method: 'POST', body: 'data=' + encodeURIComponent(osmQuery(c)), signal: ac ? ac.signal : undefined })
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(function (j) { return (j.elements || []).some(function (e) { return e.tags && e.tags.golf === 'hole'; }) ? j : api(); }, api)
    .then(function (j) {
      var holes = {}, greens = [], hz = [], tr = [];
      var srcN = j.names || (j.elements || []).filter(function (e) { return e.tags && e.tags.leisure === 'golf_course'; }).map(function (e) { return e.tags.name || '(이름 없음)'; }), ng = 0, far = 0;
      (j.elements || []).forEach(function (e) {
        if (!e.geometry) return;
        var pts = e.geometry.map(function (g) { return [g.lat, g.lon]; });
        if (e.tags.golf === 'green') greens.push({ pts: pts, c: centroid(pts) });
        else if (e.tags.golf === 'bunker') hz.push({ t: 'b', pts: slim(pts, 150).map(rnd6) });
        else if (/water/.test(e.tags.golf || '') || e.tags.natural === 'water') hz.push({ t: 'w', pts: slim(pts, 150).map(rnd6) });
        else if (e.tags.natural === 'wood' || e.tags.landuse === 'forest' || e.tags.natural === 'tree_row') tr.push({ pts: slim(pts, 240).map(rnd6) });
        if (e.tags.golf === 'hole' && e.tags.ref) {
          var n = parseInt(e.tags.ref, 10);
          /* 같은 번호가 여럿이면 스코어카드 길이에 가장 가까운 것 */
          if (c.addr && meters(pts[Math.floor(pts.length / 2)], c.c) > 1500) { far++; return; }   /* v73: 골프장 가운데에서 1.5km 넘게 떨어진 홀은 다른 골프장 — 버림 */
          var H0 = { par: parseInt(e.tags.par, 10) || null, line: pts };
          if (n && (!holes[n] || holeOff(c, n, H0) < holeOff(c, n, holes[n]))) holes[n] = H0;
        }
      });
      Object.keys(holes).forEach(function (n) {
        var end = holes[n].line[holes[n].line.length - 1], best = null, bd = 1e9;
        greens.forEach(function (g) { var d = meters(end, g.c); if (d < bd) { bd = d; best = g; } });
        if (best && bd < 120) holes[n].green = best.pts;
        var line = holes[n].line.concat(holes[n].green ? [centroid(holes[n].green)] : []);
        holes[n].hz = hz.filter(function (h) { return nearLine(dens(h.pts, 10), line) < 40; });
        holes[n].tr = trimTr(tr.filter(function (h) { return nearLine(dens(h.pts, 15), line) < 45; }), line);
      });
      var old = S.osm[c.id];
      var bad = [];
      if (old && old.holes && c.addr && !addrOk(c)) { bad = Object.keys(old.holes); old.holes = {}; old.n = 0; }   /* v74: 주소로 받기 전의 자료는 모두 버림 */
      if (old && old.holes && c.addr) { Object.keys(old.holes).forEach(function (n) { var L0 = old.holes[n] && old.holes[n].line; if (L0 && meters(L0[Math.floor(L0.length / 2)], c.c) > 1500) { delete old.holes[n]; bad.push(n); } }); old.n = Object.keys(old.holes).length;
        if (bad.length) { if (S.plans && S.plans[c.id]) { S.plansOld = S.plansOld || {}; S.plansOld[c.id] = S.plans[c.id]; delete S.plans[c.id]; } if (S.gsl) delete S.gsl[c.id]; setTimeout(function () { toast(c.name + ': 다른 골프장 홀 ' + bad.length + '개를 버렸습니다 — 공략은 다시 만들어야 합니다'); }, 300); } }   /* v73: 틀린 홀로 만든 공략은 치워 둠(plansOld에 남김) — 2026-12-25 목사님 결정 */   /* v73: 예전 자료 속 먼 홀도 버림 */
      if (old && old.n && !Object.keys(holes).length) return old;   /* 새로 받은 것이 비면 예전 것 지킴 */
      if (old && old.v >= 4 && old.holes) Object.keys(old.holes).forEach(function (n) { var H = old.holes[n]; if (!holes[n] && H && H.line) holes[n] = H; else if (holes[n] && !holes[n].green && H && H.green) { holes[n].green = H.green; } });   /* v64: 새로 받은 자료에 없는 홀·그린은 예전 것을 남김 */
      if (old && old.v < 4) { if (S.gsl) delete S.gsl[c.id]; if (S.offline) delete S.offline[c.id]; }   /* 예전 자리로 잰 그린 높이는 버림 */
      Object.keys(holes).forEach(function (n) { if (holes[n].green) ng++; });
      S.osm[c.id] = { v: 4, holes: holes, n: Object.keys(holes).length, nh: hz.length, at: Date.now(), src: { via: (c.addr ? '주소로 찾기 · ' : '') + (j.via || (c.addr ? '지도 서버' : '이름으로 찾기')), names: srcN.slice(0, 3), ng: ng, far: far, addr: c.addr ? 2 : 0, g: 76 } };
      save();
      return S.osm[c.id];
    });
}
function osmSrc(c) { var o = S.osm[c.id]; if (!o || !o.src) return ''; return '지도 출처: ' + (o.src.names.join(', ') || '이름 없음') + ' · ' + o.src.via + ' · 홀 ' + o.n + ' · 그린 ' + o.src.ng + (o.src.far ? ' · 먼 곳이라 버린 홀 ' + o.src.far : ''); }
/* 골프장 땅(둘레) 찾기: 지도 번호 → 이름 → 가운데 점이 든 곳. 못 찾으면 null */
function courseArea(c, els, N) {
  var W = {}; els.forEach(function (e) { if (e.type === 'way') W[e.id] = e; });
  var ring = function (ids) { return ids.map(function (id) { var q = N[id]; return q ? [q.lat, q.lon] : null; }).filter(Boolean); };
  var A = [];
  els.forEach(function (e) {
    if (!e.tags || e.tags.leisure !== 'golf_course') return;
    var rs = [];
    if (e.type === 'way') rs = [ring(e.nodes)];
    else if (e.type === 'relation') { /* 여러 줄로 나뉜 둘레를 이어 붙임 */
      var seg = (e.members || []).filter(function (m) { return m.type === 'way' && m.role !== 'inner' && W[m.ref]; }).map(function (m) { return W[m.ref].nodes.slice(); });
      while (seg.length) { var r = seg.shift(), go2 = true; while (go2 && r[0] !== r[r.length - 1]) { go2 = false; for (var i = 0; i < seg.length; i++) { var s = seg[i], z = r[r.length - 1]; if (s[0] === z || s[s.length - 1] === z) { if (s[0] !== z) s.reverse(); r = r.concat(s.slice(1)); seg.splice(i, 1); go2 = true; break; } } } rs.push(ring(r)); }
    }
    rs = rs.filter(function (r) { return r.length > 2; }); if (rs.length) A.push({ e: e, rs: rs, name: e.tags.name || '' });
  });
  var inA = function (a) { return function (p) { return a.rs.some(function (r) { return inPoly(p, r); }); }; };
  var hit = A.filter(function (a) { return c.osm && c.osm.id === a.e.id; });
  if (!hit.length && c.addr) { hit = A.filter(function (a) { return inA(a)(c.c); }); if (!hit.length) { var bd = 300, bn = null; A.forEach(function (a) { a.rs.forEach(function (r) { r.forEach(function (q) { var d = meters(q, c.c); if (d < bd) { bd = d; bn = a; } }); }); }); if (bn) hit = [bn]; }
    courseArea.names = hit.map(function (a) { return a.name || '(이름 없음)'; }); return hit.length ? function (p) { return hit.some(function (a) { return inA(a)(p); }); } : function () { return false; }; }   /* v74: 주소 자리의 골프장 땅만 — 없으면 홀을 받지 않음 */
  if (!hit.length) { var re = null; try { re = new RegExp(c.q, 'i'); } catch (x) {} if (re) hit = A.filter(function (a) { return re.test(a.name); }); }
  if (!hit.length) hit = A.filter(function (a) { return inA(a)(c.c); });
  courseArea.names = hit.map(function (a) { return a.name || '(이름 없음)'; });
  return hit.length ? function (p) { return hit.some(function (a) { return inA(a)(p); }); } : null;
}
function lineYd(L) { var d = 0; for (var i = 1; i < L.length; i++) d += meters(L[i - 1], L[i]); return d * YD; }
/* 스코어카드 길이와 얼마나 다른가 (카드가 없으면 골프장 가운데에서 먼 정도) */
function holeOff(c, n, H) { var y = cardYd(c.id, n); return y ? Math.abs(lineYd(H.line) - y) / y : meters(H.line[0], c.c) / 1e4; }
/* 카드와 길이가 많이 다른 홀 번호들 — 지도가 틀렸을 수 있음을 알림 */
function mapOdd(c) { var o = S.osm[c.id]; if (!o || !CARD[c.id] || !CARD[c.id].yd) return []; return Object.keys(o.holes).map(Number).filter(function (n) { return n <= c.holes && cardYd(c.id, n) && holeOff(c, n, o.holes[n]) > 0.22; }).sort(function (a, b) { return a - b; }); }
function rnd6(p) { return [Math.round(p[0] * 1e6) / 1e6, Math.round(p[1] * 1e6) / 1e6]; }
/* 평면 좌표(미터)로: 기준점 o에서 동쪽 x, 북쪽 y */
function xy(p, o) { return [(p[1] - o[1]) * Math.cos(o[0] * Math.PI / 180) * 111320, (p[0] - o[0]) * 110540]; }
function dens(pts, step) { /* 테두리에 점을 촘촘히 (큰 연못도 정확하게) */
  var out = [];
  for (var i = 0; i < pts.length; i++) { var a = pts[i], b = pts[(i + 1) % pts.length]; out.push(a); var d = meters(a, b), k = Math.floor(d / step); for (var j = 1; j < k; j++) out.push([a[0] + (b[0] - a[0]) * j / k, a[1] + (b[1] - a[1]) * j / k]); }
  return out;
}
function segD(p, a, b) { var dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy, t = l ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l : 0; t = Math.max(0, Math.min(1, t)); var x = a[0] + t * dx - p[0], y = a[1] + t * dy - p[1]; return Math.sqrt(x * x + y * y); }
function nearLine(pts, line) { var o = line[0], L = line.map(function (q) { return xy(q, o); }), best = 1e9; pts.forEach(function (q) { var P = xy(q, o); for (var i = 0; i < L.length - 1; i++) best = Math.min(best, segD(P, L[i], L[i + 1])); }); return best; }
/* 지금 자리에서 그린 쪽으로 가는 선 위에서 본 벙커·물: 앞(닿는 거리)과 넘기(넘는 거리) */
function hazardsAhead(cid, n, from, gc) {
  var o = S.osm[cid] && S.osm[cid].holes[n]; if (!o || !o.hz || !from || !gc) return [];
  var g = xy(gc, from), L = Math.sqrt(g[0] * g[0] + g[1] * g[1]); if (L < 15) return [];
  var ux = g[0] / L, uy = g[1] / L, out = [];
  o.hz.forEach(function (h) {
    var al = [], la = [];
    dens(h.pts, 6).forEach(function (q) { var P = xy(q, from); al.push(P[0] * ux + P[1] * uy); la.push(-P[0] * uy + P[1] * ux); });
    var f = Math.min.apply(null, al), b = Math.max.apply(null, al), l1 = Math.min.apply(null, la), l2 = Math.max.apply(null, la);
    if (b < 5 || f > L + 12) return;                         /* 뒤에 있거나 그린 너머 */
    var off = (l1 <= 0 && l2 >= 0) ? 0 : Math.min(Math.abs(l1), Math.abs(l2));
    if (off > 35) return;                                     /* 공 가는 길에서 너무 멂 */
    out.push({ t: h.t, f: Math.round(Math.max(0, f) * YD), b: Math.round(b * YD), side: off === 0 ? '가운데' : (l1 > 0 ? '왼쪽' : '오른쪽'), pts: h.pts });
  });
  out.sort(function (a, b) { return a.f - b.f; });
  return out.slice(0, 4);
}
var hzL = null, hzKey = '';
function showHazards(c, n, gr, p) {
  var box = $('#hz'); if (!box) return;
  var o = S.osm[c.id] && S.osm[c.id].holes[n], from = p, fromTee = false;
  if ((!p || (gr && meters(p, gr.c) > 650)) && o && o.line) { from = o.line[0]; fromTee = true; }
  var list = gr ? hazardsAhead(c.id, n, from, gr.c) : [];
  var key = JSON.stringify(list.map(function (h) { return [h.t, h.f, h.b, h.side]; })) + fromTee;
  if (key === hzKey && box.innerHTML) return; hzKey = key;
  var fz = $('#fhz');
  if (!o || !o.hz) { box.innerHTML = ''; return; }
  box.innerHTML = list.length ? (fromTee ? '<span class="muted" style="font-size:14px">티에서 본 거리</span>' : '') + list.map(function (h) {
    return '<span class="hzp ' + (h.t === 'w' ? 'w' : 'b') + '">' + (h.t === 'w' ? '물' : '벙커') + ' <small>' + h.side + '</small> 앞 <b class="num">' + du(h.f) + '</b> · 뒤 <b class="num">' + du(h.b) + '</b></span>';
  }).join('') : '<span class="muted" style="font-size:14px">가는 길에 벙커·물 없음 (지도 자료 기준)</span>';
  if (fz) fz.innerHTML = list.map(function (h) { return '<span class="hzp ' + (h.t === 'w' ? 'w' : 'b') + '">' + (h.t === 'w' ? '물' : '벙커') + ' <small>' + h.side + '</small> 앞 <b class="num">' + du(h.f) + '</b> · 뒤 <b class="num">' + du(h.b) + '</b></span>'; }).join('');
  if (map && window.L) {
    if (!hzL) hzL = L.layerGroup().addTo(map); hzL.clearLayers();
    /* v71: 벙커·물 거리는 누를 때만 잠깐 (늘 떠 있으면 지도를 가림) */
    list.forEach(function (h) { var pg = L.polygon(h.pts, { color: '#fff', opacity: 0, weight: 18, fillOpacity: 0 }).bindTooltip('<span>' + (h.t === 'w' ? '물 ' : '벙커 ') + du(h.f) + '/' + du(h.b) + '</span>', { permanent: true, direction: 'center', className: 'rotl hzr' }).addTo(hzL); pg.closeTooltip(); pg.on('click', function (e) { L.DomEvent.stopPropagation(e); pg.openTooltip(); clearTimeout(pg.tm); pg.tm = setTimeout(function () { if (pg._map) pg.closeTooltip(); }, 4000); }); });
  }
}
function centroid(p) { var a = 0, b = 0; p.forEach(function (x) { a += x[0]; b += x[1]; }); return [a / p.length, b / p.length]; }

/* 이 홀의 그린 정보: 손으로 찍은 것이 먼저, 없으면 지도 자료 */
function greenOf(cid, n) {
  var m = S.greens[cid] && S.greens[cid][n];
  if (m) return { c: m, poly: null, src: 'mine' };
  var o = S.osm[cid] && S.osm[cid].holes[n];
  if (o && o.green) return { c: centroid(o.green), poly: o.green, src: 'osm' };
  if (o && o.line && o.line.length > 1) return { c: o.line[o.line.length - 1], poly: null, src: 'line' };   /* v73: 그린 그림이 없는 홀은 홀 선 끝을 그린 가운데로 (앞·뒤 거리는 없음) */
  return null;
}
function parOf(cid, n) {
  var r = S.cur && S.cur.course === cid && S.cur.holes[n];
  if (r && r.par) return r.par;
  var k = cardOf(cid); if (k && k.par[n - 1]) return k.par[n - 1];   /* 공식 스코어카드가 먼저 */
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
function tmean(arr) { /* 「80타 깨기」 4장: 최근 10개 중 위아래 2개씩 빼고 평균 */
  arr = arr.slice(-10); if (!arr.length) return null;
  var v = arr.slice().sort(function (a, b) { return a - b; }); if (v.length >= 10) v = v.slice(2, 8);
  var s = 0; v.forEach(function (x) { s += x; }); return Math.round(s / v.length);
}
function shotStats(club) {
  var tot = [], car = [], pair = [];
  S.rounds.concat(S.cur ? [S.cur] : []).forEach(function (r) {
    Object.keys(r.holes).forEach(function (n) { (r.holes[n].shots || []).forEach(function (s) {
      if (s.club !== club) return;
      if (s.d && !s.approx) tot.push(s.d);
      if (s.c) car.push(s.c);
      if (s.c && s.d && !s.approx) pair.push(s.d - s.c);
    }); });
  });
  (S.range[club] || []).forEach(function (x) { if (x.t) tot.push(x.t); if (x.c) car.push(x.c); if (x.c && x.t) pair.push(x.t - x.c); });
  return { n: tot.length, avg: tmean(tot), nC: car.length, carry: tmean(car), run: pair.length ? tmean(pair) : null };
}
function clubAvg(club) {
  var st = shotStats(club);
  if (st.n >= 5) return { d: st.avg, src: '기록 ' + st.n + '개' };
  var c = clubOf(club), b = c && c.base;
  if (b) return { d: b, src: '처음 넣은 거리' };
  if (typeof DEF_D !== 'undefined' && DEF_D[club]) return { d: DEF_D[club], src: '어림값' };
  return null;
}
function recommend(target) {
  if (!target) return null;
  var list = S.bag.map(function (c) { var a = clubAvg(c.id); return a ? { club: c.name, d: a.d, src: a.src } : null; }).filter(Boolean);
  if (!list.length) return null;
  list.sort(function (a, b) { return Math.abs(a.d - target) - Math.abs(b.d - target); });
  var first = list[0], second = null;
  list.forEach(function (x) { if (!second && x.d > first.d) second = x; });
  return { a: first, b: second };
}

/* ---------- 화면 전환 ---------- */
/* 탭 4개 (2026-12-15): 라운드 · 기록(스코어카드|분석) · 배우기(처방|코치|책) · 거리표 */
var GROUPS = {
  rec: { views: ['card', 'stats'], names: ['스코어카드', '분석'], last: 'card' },
  learn: { views: ['rx', 'coach', 'books'], names: ['처방', '코치', '책'], last: 'rx' }
};
function tabOf(v) {
  if (v === 'hole' || v === 'play' || v === 'end' || v === 'home' || v === 'cmap' || v === 'addc') return 'home';
  if (v === 'guide') return 'guide';
  if (v === 'card' || v === 'stats' || v === 'swing' || v === 'entry') return 'rec';
  if (v === 'rx' || v === 'coach' || v === 'books') return 'learn';
  return 'none';   /* v72: 거리표(내 클럽·설정)는 ☰ 메뉴에서 */
}
function drawSeg(v) {
  var box = $('#seg'); if (!box) return;
  var g = GROUPS[tabOf(v)], i = g ? g.views.indexOf(v) : -1;
  if (!g || i < 0) { box.hidden = true; box.innerHTML = ''; return; }
  box.hidden = false;
  box.innerHTML = '<div class="segin">' + g.views.map(function (x, k) { return '<button data-seg="' + x + '"' + (x === v ? ' class="on"' : '') + '>' + g.names[k] + '</button>'; }).join('') + '</div>';
  box.querySelectorAll('[data-seg]').forEach(function (b) { b.onclick = function () { var x = b.dataset.seg; if (x === 'books' && view === 'books') { bkView.id = null; bkView.n = null; } go(x); }; });
}

var view = 'home', map = null, layers = null, tapMode = null, tapPt = null, mapBig = false, sel = '7i', landIdx = null;
function go(v) {
  view = v; var mo = document.getElementById('menuOv'); if (mo) mo.remove();
  if (map) { map.remove(); map = null; }
  if (v !== 'hole' && v !== 'play') stopGPS();
  if (v !== 'hole') document.body.classList.remove('mapfull', 'gsv');
  if (v !== 'play') document.body.classList.remove('playv');
  if (v !== 'cmap') document.body.classList.remove('cmapv');
  document.body.classList.remove('rxpk');
  if (v !== 'cmap' && v !== 'hole') { MBARE = false; document.body.classList.remove('mbare'); }
  document.body.classList.toggle('guidev', v === 'guide');
  document.body.classList.toggle('inround', !!S.cur);
  if ((v === 'hole' || v === 'end' || v === 'play') && S.cur) wakeOn(); else wakeOff();
  var grp = tabOf(v); if (GROUPS[grp]) GROUPS[grp].last = GROUPS[grp].views.indexOf(v) >= 0 ? v : GROUPS[grp].last;
  document.querySelectorAll('#tabs button').forEach(function (b) { b.classList.toggle('on', b.dataset.go === grp); });
  drawSeg(v);
  try { ({ home: home, play: playScreen, hole: hole, end: holeEnd, card: card, stats: stats, clubs: clubs, coach: coach, books: booksScreen, rx: rxScreen, swing: swingScreen, cmap: cmapScreen, guide: guideScreen, entry: entryScreen, addc: addcScreen })[v](); }
  catch (e) { console.error(e); document.body.classList.remove('guidev', 'playv', 'cmapv', 'mapfull', 'gsv'); toast('화면을 여는 중 멈춤: ' + e.message); }
  window.scrollTo(0, 0);
  if (typeof rdots === 'function') rdots();
}
document.querySelectorAll('#tabs button').forEach(function (b) {
  b.addEventListener('click', function () { var v = b.dataset.go; if (GROUPS[v]) v = GROUPS[v].last; if (v === 'home' && S.cur && view !== 'play') v = 'play'; else if (v === 'home' && !S.cur && view !== 'cmap') v = 'cmap'; if (v === 'books' && view === 'books') { bkView.id = null; bkView.n = null; } go(v); });
});

/* ---------- 1. 코스 선택 ---------- */
var nearPos = null, nearTried = false;
function findNear(ask) {
  if (!navigator.geolocation) return;
  if ($('#nearOut')) $('#nearOut').textContent = '위치를 찾는 중…';
  navigator.geolocation.getCurrentPosition(function (q) {
    nearPos = [q.coords.latitude, q.coords.longitude];
    var best = shownCourses().sort(function (a, b) { return meters(nearPos, a.c) - meters(nearPos, b.c); })[0], mi = meters(nearPos, best.c) / 1609;
    var pk0 = mi < 1.5 && !S.cur && (ask || !isPin(S.pick.course)); if (pk0) { S.pick.course = best.id; save(); }
    if (view !== 'home') return;
    home();
    $('#nearOut').innerHTML = pk0 ? '📍 지금 <b>' + esc(best.name) + '</b>에 계신 것 같아 골랐습니다' : '가장 가까운 곳: <b>' + esc(best.name) + '</b> (' + mi.toFixed(1) + '마일)';
  }, function (e) {
    if (!ask) return;
    if ($('#nearOut')) $('#nearOut').innerHTML = e.code === 1 ? '<span style="color:#8A5300">위치 허락이 꺼져 있습니다. 아이폰 <b>설정 → 개인정보 보호 및 보안 → 위치 서비스 → Safari 웹사이트 → 앱을 사용하는 동안</b>으로 바꿔 주세요.</span>' : '위치를 찾지 못했습니다. 잠시 뒤 다시 눌러 주세요.';
  }, { enableHighAccuracy: false, maximumAge: 60000, timeout: 15000 });
}
function home() {
  var p = S.pick, h = '';
  h += '<div class="head"><div class="grow"><div class="sub">' + today() + '</div><h1>오늘 라운드</h1></div></div>' + backupNag();
  if (S.cur) {
    var cc = course(S.cur.course);
    h += '<div class="card"><b>진행 중: ' + esc(cc.name) + '</b> <span class="muted">' + S.cur.hole + '번 홀</span><div class="row" style="margin-top:10px"><button class="btn pri grow" id="resume">이어서 하기</button><button class="btn" id="quit">라운드 마치기</button></div></div>';
  }
  h += '<div class="row" style="justify-content:space-between;align-items:flex-end"><div class="lbl">골프장</div><span class="row" style="gap:6px"><button class="btn sm" id="cEdit">📌 정리</button><button class="btn sm" id="near">📍 가까운 곳</button></span></div><div class="muted" id="nearOut" style="margin-bottom:6px"></div>';
  pinSort(shownCourses(), function (c) { return c.id; }).forEach(function (c) {
    var o = S.osm[c.id];
    h += '<button class="course' + (p.course === c.id ? ' on' : '') + '" data-c="' + c.id + '"><span class="ab num">' + c.ab + '</span><span class="grow"><b style="font-size:16px">' + (isPin(c.id) ? '📌 ' : '') + esc(c.name) + '</b><br><span class="muted">' + c.town + ' · ' + (c.id === 'rockleigh' ? '27홀 (9홀 두 개 고르기)' : c.holes + '홀') + (o ? ' · 지도 자료 ' + o.n + '홀' : '') + (nearPos ? ' · <b>' + (meters(nearPos, c.c) / 1609).toFixed(1) + '마일</b>' : '') + '</span></span></button>';
  });
  if (p.course === 'rockleigh') {
    h += '<div class="lbl">Rockleigh 9홀 두 개</div><div class="grid g3">' + ['레드+화이트', '화이트+블루', '블루+레드'].map(function (x) { return '<button class="chip' + ((p.nines || '레드+화이트') === x ? ' on' : '') + '" data-n="' + x + '">' + x + '</button>'; }).join('') + '</div>';
  }
  h += '<div class="lbl">티 선택</div><div class="grid g4">' + TEES.map(function (t) { return '<button class="chip' + (p.tee === t ? ' on' : '') + '" data-t="' + t + '">' + t + '</button>'; }).join('') + '</div>';
  h += '<div class="hmst"><button class="btn big" id="cmapBtn">🗺 코스 지도</button><button class="btn pri big" id="start">라운드 시작</button></div>';
  var npl = S.plans && S.plans[p.course] ? Object.keys(S.plans[p.course]).length : 0;
  h += '<button class="btn full" id="addcBtn" style="margin-top:4px">＋ 골프장 찾아 추가 (여행지 포함)</button>';
  h += '<div style="margin-top:8px"><button class="btn full" id="guideBtn">📖 ' + esc(course(p.course).name) + ' 공략집 (홀마다 공략·스윙·구질)</button></div>';
  h += offlineBtnHtml(course(p.course));
  h += '<div style="margin-top:8px"><button class="btn full" id="allPlan">🧠 ' + esc(course(p.course).name) + ' 홀 공략 미리 만들기' + (npl ? ' (' + npl + '홀 있음)' : '') + '</button><div class="muted" id="allOut" style="margin-top:4px">지도 자료와 책 원칙으로 Claude가 홀마다 한 번 씀 · 18홀 약 20~30센트</div></div>';
  h += '<p class="muted" style="margin-top:10px">시작하면 위치 사용을 묻습니다. "허용"을 눌러 주세요. 그린 거리는 무료 지도 자료(OpenStreetMap)를 불러오고, 자료가 없는 홀은 위성 지도에서 그린을 한 번 눌러 저장합니다.</p>';
  $('#app').innerHTML = h;
  document.querySelectorAll('[data-c]').forEach(function (b) { b.onclick = function () { S.pick.course = b.dataset.c; save(); home(); }; });
  document.querySelectorAll('[data-t]').forEach(function (b) { b.onclick = function () { S.pick.tee = b.dataset.t; save(); home(); }; });
  document.querySelectorAll('[data-n]').forEach(function (b) { b.onclick = function () { S.pick.nines = b.dataset.n; save(); home(); }; });
  $('#start').onclick = startRoundHere; bindNag(); bindOfflineBtn(course(p.course));
  $('#cEdit').onclick = function () { courseEditSheet(function () { if (view === 'home') home(); }); };
  $('#near').onclick = function () { findNear(true); };
  $('#cmapBtn').onclick = function () { go('cmap'); };
  $('#guideBtn').onclick = function () { go('guide'); };
  $('#addcBtn').onclick = function () { go('addc'); };
  $('#allPlan').onclick = function () { var me = this; me.disabled = true; makeAllPlans(course(S.pick.course), $('#allOut')).then(function () { me.disabled = false; }); };
  if (!nearPos && !nearTried && navigator.permissions && navigator.permissions.query) {
    nearTried = true; /* 위치를 이미 허락했으면 저절로 */
    navigator.permissions.query({ name: 'geolocation' }).then(function (st) { if (st.state === 'granted') findNear(false); }).catch(function () {});
  }
  if (S.cur) { $('#resume').onclick = function () { go('play'); }; $('#quit').onclick = function () { if (confirm('이 라운드를 마치고 저장할까요?')) finishRound(); }; }
}
function startRound() {
  if (S.cur && !confirm('진행 중인 라운드가 있습니다. 저장하고 새로 시작할까요?')) return;
  if (S.cur) finishRound(true);
  var c = course(S.pick.course);
  S.cur = { id: Date.now(), course: c.id, tee: S.pick.tee, nines: c.id === 'rockleigh' ? (S.pick.nines || '레드+화이트') : null, date: new Date().toISOString(), hole: 1, holes: {} };
  for (var i = 1; i <= c.holes; i++) S.cur.holes[i] = { shots: [] };
  save(); PD = null;
  startGPS();
  go('play');
  loadOSM(c).then(function (o) { toast(o.n ? '지도 자료에서 ' + o.n + '개 홀을 찾았습니다' : '이 코스는 지도 자료가 없습니다. 홀마다 그린을 한 번 눌러 주세요'); if (view === 'hole') hole(); else if (view === 'play') playScreen(); })
    .catch(function () { toast('지도 자료를 못 불러왔습니다. 그린을 직접 눌러 저장해 주세요'); });
}
function finishRound(silent) {
  if (!S.cur) return;
  var any = Object.keys(S.cur.holes).some(function (n) { return S.cur.holes[n].done; });
  if (any) { S.cur.end = Date.now(); S.rounds.push(S.cur); }
  S.cur = null; save();
  if (!silent) { toast(any ? '라운드를 저장했습니다' : '기록이 없어 저장하지 않았습니다'); if (any && typeof roundSummary === 'function') { view = 'sum'; stopGPS(); roundSummary(S.rounds[S.rounds.length - 1]); } else go(any ? 'card' : 'home'); }
  if (!silent && any && S.autoBk !== false) { try { doBackup(true); } catch (e) {} }   /* v73: 라운드를 마치면 백업 파일 창을 저절로 엶 (아이폰이 막으면 「백업 파일 저장」 단추로) */
}

/* ---------- 2. 홀 화면 ---------- */
function hole() {
  if (!S.cur) return go('home');
  startGPS(); meM = null; tapM = null; hzL = null; hzKey = '';
  var r = S.cur, n = r.hole, c = course(r.course), H = r.holes[n], par = parOf(c.id, n), tot = totalTo(n - 1);
  /* 디자인 정리 (2026-12-15): 지도가 화면 전체, 위에 거리, 아래 판(끌어올리면 나머지) — 라운드 중 탭 줄 숨김 */
  if (!clubOf(sel) && S.bag.length) sel = S.bag[0].id;
  var pin = H.pin || 'c';
  var h = '<div class="mapwrap full" id="mapwrap"><div id="map"></div>' +
    '<div class="fs fstop"><button class="fsx" id="prev" aria-label="이전 홀"' + (n > 1 ? '' : ' disabled') + '><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button>' +
    '<div class="fsd"><div><span>앞</span><b class="num" id="fF">-</b></div><div class="mid"><span id="fCl">' + n + '번 홀 · 파' + par + (hcpOf(c.id, n) ? ' · H' + hcpOf(c.id, n) : '') + '</span><b class="num" id="fC">-</b></div><div><span>뒤</span><b class="num" id="fB">-</b></div></div>' +
    '<button class="fsx" id="next" aria-label="다음 홀"' + (n < c.holes ? '' : ' disabled') + '><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button></div>' +
    '<button class="fs gpsp" id="gpsP">📡 찾는 중</button>' +
    '<button class="fs menubtn" id="menuBtn" aria-label="메뉴"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg>메뉴</button>' +
    '<div class="fs fshz" id="fhz"></div>' +
    '<div class="tip' + (tapMode ? ' on' : '') + '" id="tip">' + (tapMode ? '그린 가운데를 누르세요' : '노란 점을 끌면 두 거리가 바뀝니다') + '</div></div>';
  /* 골프샷처럼 (2026-12-18 목사님: 지도가 화면 1/3이라 안 보임): 왼쪽 큰 숫자, 오른쪽 지도 크게, 아래 단추 줄 */
  /* 2026-12-19 정리안: 지도는 진짜 전체 화면 — 위 얇은 띠(홀·파, 앞·가운데·뒤), 아래 얇은 띠(◀ 이전 · ＋ 샷 · 다음 ▶) */
  h += '<div class="gst2"><button class="gsh3" id="gGuide" aria-label="이 홀 공략"><b class="num">' + n + '</b><i>파' + par + '</i></button>' +
    '<div class="gds"><div><span>앞</span><b class="num" id="gF">-</b></div><div class="mid"><span id="gCl">가운데</span><b class="num" id="gC">-</b></div><div><span>뒤</span><b class="num" id="gB">-</b></div></div>' +
    '<span class="gmb0"></span></div>';
  h += '<div class="gsbar"><button id="gPrevB"' + (n > 1 ? '' : ' disabled') + '>◀</button><button id="gClubB">바꾸기</button><button class="grough" id="gRough" hidden></button><div class="gsmid" id="gsMid"><b>' + (((r.holes[n] || {}).shots || []).length + 1) + '번째 샷</b><small id="gsClub">' + esc(clubName(sel)) + '</small></div><button class="pri" id="gShot">저장</button><button id="gNextB"' + (n < c.holes ? '' : ' disabled') + '>▶</button></div>';   /* v83: 가운데 ＋ 샷·클럽 표시, 왼쪽 바꾸기, 오른쪽 저장 */
  h += '<div class="sheet' + (sheetOpen ? ' open' : '') + '" id="sheet"><button class="grab" id="grab" aria-label="더 보기"><i></i></button>';
  h += '<div class="shhead"><b>' + n + '번 홀</b><span class="muted grow">파' + par + (hcpOf(c.id, n) ? ' · 핸디 ' + hcpOf(c.id, n) : '') + ' · ' + esc(c.name) + ' · ' + esc(r.tee) + ' 티</span><span class="pill">합계 <span class="num">' + (tot.played ? fmtRel(tot.rel) : '-') + '</span></span></div>';
  h += '<div id="hist">' + histLine(c.id, n) + '</div>';
  h += '<div class="livep" id="flive"></div>';
  h += '<div class="shrow"><button class="btn clubbtn" id="clubBtn"><small>클럽</small><span id="clubNm">' + esc(clubName(sel)) + '</span><i>▾</i></button><button class="btn pri" id="shot">샷 기록</button></div>';
  h += '<div class="grid g4 clubgrid" id="clubGrid" hidden>' + S.bag.map(function (k) { return '<button class="chip num' + (k.id === sel ? ' solid on' : '') + '" data-club="' + esc(k.id) + '">' + esc(k.name) + '</button>'; }).join('') + '</div>';
  h += '<div id="swtip"></div>';
  h += '<button class="btn full" id="fin" style="margin-top:8px">스코어 적기 (스코어 화면)</button>';
  h += '<div class="shmore"><div class="shlbl">이 홀 자세히</div>';
  h += '<div class="dist" hidden><div><span>앞</span><b class="num" id="dF">-</b></div><div class="mid"><span id="dCl">그린 중간</span><b class="num" id="dC">-</b></div><div><span>뒤</span><b class="num" id="dB">-</b></div></div>';
  h += '<div class="pinrow"><span class="muted">핀 위치</span>' + [['f', '앞핀'], ['c', '중핀'], ['b', '뒤핀']].map(function (x) { return '<button class="chip' + (pin === x[0] ? ' solid on' : '') + '" data-pin="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div><div class="plrow" id="pl"></div>';
  h += '<div class="muted" id="gps" style="margin-top:6px">위치 찾는 중…</div><div class="livep" id="live"></div><div class="hzrow" id="hz"></div>';
  h += '<div class="shots" id="shots"></div>';
  h += '<div class="card" id="rec" style="margin-top:8px"></div><div id="liveS"></div><div id="rxNow"></div><div id="plan"></div>';
  h += '<div class="row" style="margin-top:8px"><button class="btn sm" id="setGreen">' + (greenOf(c.id, n) ? '그린 위치 고치기' : '그린 위치 찍기') + '</button><span class="muted grow" id="gsrc"></span></div>';
  h += '<div class="grid g2" style="margin-top:8px"><button class="btn" id="undo">마지막 샷 지우기</button><button class="btn" id="toHome">코스 바꾸기 · 라운드 마치기</button></div>';
  h += '<div class="grid g4" style="margin-top:8px"><button class="btn sm" data-jump="guide">공략집</button><button class="btn sm" data-jump="card">스코어카드</button><button class="btn sm" data-jump="rx">처방</button><button class="btn sm" data-jump="coach">코치</button></div>';
  h += '</div></div>';
  $('#app').innerHTML = h;
  document.body.classList.add('mapfull', 'gsv');
  $('#gGuide').onclick = function () { holeGuide(); };
  $('#gPrevB').onclick = function () { $('#prev').click(); };
  $('#gNextB').onclick = function () { $('#next').click(); };
  var shotGo = function () { recordShot(); setTimeout(function () { if (typeof shotTip === 'function') shotTip(); }, 400); };   /* v83: 저장을 누르면 아래 보이는 클럽으로 기록, 바꾸기는 클럽만 바꿈 */
  $('#gShot').onclick = shotGo;
  $('#gClubB').onclick = function () { clubPick(); };
  $('#gsMid').onclick = function () { shotsSheet(); };                                   /* v84: 가운데 칸을 누르면 이번 홀 샷 목록(고치기·지우기·빠진 샷 넣기) */
  $('#gRough').onclick = function () { var u = utilClub(); if (!u) return; selManual = true; setSel(u.id); $('#gRough').hidden = true; toast('러프: 유틸(' + u.name + ')로 바꿨습니다'); };
  $('#prev').onclick = function () { if (r.hole > 1) { r.hole--; tapPt = null; E = null; selManual = false; save(); hole(); } };
  $('#next').onclick = function () { if (r.hole < c.holes) { r.hole++; tapPt = null; E = null; selManual = false; save(); hole(); } };
  bindSheet();
  $('#menuBtn').onclick = openMenu;
  $('#gpsP').onclick = function () { if (gpsErr === 1) { setSheet(true); var g = $('#gps'); if (g) g.scrollIntoView({ block: 'center' }); } else { toast('위치를 다시 찾습니다'); stopGPS(); startGPS(); gpsNow(); } };
  document.querySelectorAll('[data-jump]').forEach(function (b) { b.onclick = function () { go(b.dataset.jump); }; });
  $('#clubBtn').onclick = function () { var g = $('#clubGrid'); g.hidden = !g.hidden; sheetSize(); };
  $('#setGreen').onclick = function () { tapMode = 'green'; $('#tip').textContent = '지도에서 그린 가운데를 누르세요'; $('#tip').classList.add('on'); setSheet(false); toast('지도에서 그린 가운데를 누르세요'); };
  document.querySelectorAll('[data-club]').forEach(function (b) { b.onclick = function () { selManual = true; setSel(b.dataset.club); $('#clubGrid').hidden = true; sheetSize(); }; });
  $('#shot').onclick = recordShot;
  $('#undo').onclick = function () { if (H.shots.length && confirm('마지막 샷을 지울까요?')) { H.shots.pop(); if (H.shots.length) delete H.shots[H.shots.length - 1].d; save(); hole(); } };
  $('#fin').onclick = function () {
    /* 마지막 샷(그린에 올린 샷) 거리도 재 둠 */
    var Hs = S.cur.holes[S.cur.hole].shots, ls = Hs[Hs.length - 1], q = here();
    if (ls && !ls.noPos && ls.d == null && q && gpsAge() < 90000) { var gr2 = greenOf(S.cur.course, S.cur.hole); if (!gr2 || meters(q, gr2.c) < 60) { ls.d = yards([ls.lat, ls.lng], q); save(); toast('마지막 샷 ' + ls.d + '야드'); } }
    go('play');
  };
  $('#toHome').onclick = function () { go('home'); };
  rxNowKey = ''; liveKey = ''; renderPlan();
  document.querySelectorAll('[data-pin]').forEach(function (b) { b.onclick = function () { S.cur.holes[S.cur.hole].pin = b.dataset.pin; save(); document.querySelectorAll('[data-pin]').forEach(function (x) { x.classList.toggle('on', x === b); x.classList.toggle('solid', x === b); }); updateHole(); }; });
  drawMap();
  var fb = document.createElement('button'); fb.className = 'mbbtn mbhome'; fb.id = 'mbHome'; fb.textContent = '◀ 첫 화면'; fb.onclick = function (e) { e.stopPropagation(); go('play'); }; $('#mapwrap').appendChild(fb);
  bareBtn(function () { if (fitPts && fitPts.length > 1) fitMap(fitPts); }, function () { return n + '번 홀 · 그린 ' + ($('#dC') ? $('#dC').textContent : '-'); });
  updateHole();
  setTimeout(function () { if (map && view === 'hole') { rotBox(-ROT); if (fitPts && fitPts.length > 1) fitMap(fitPts); } }, 200);
}
/* 아래 판: 접힘(샷 기록만) ↔ 펼침(나머지) */
var sheetOpen = false, selManual = false;
function isWood(k) { return /우드/.test(k.kind || '') || /^\d+(\.\d+)?°$/.test(k.name || '') && k.loft && k.loft >= 12 && k.loft <= 21; }
function utilClub() { return S.bag.filter(function (k) { return /하이브리드|유틸/.test(k.kind || '') || /H$/.test(k.name || ''); })[0] || null; }
function setSel(id) { sel = id; if ($('#clubNm')) $('#clubNm').textContent = clubName(id); if ($('#gsClub')) $('#gsClub').textContent = clubName(id); document.querySelectorAll('[data-club]').forEach(function (x) { x.className = 'chip num' + (x.dataset.club === sel ? ' solid on' : ''); }); }
function sheetSize() { var sh = $('#sheet'); if (!sh) return; var hh = sh.offsetHeight; document.documentElement.style.setProperty('--shH', hh + 'px'); }
function setSheet(on) { sheetOpen = on; var sh = $('#sheet'); if (!sh) return; sh.classList.toggle('open', on); if (!on) sh.scrollTop = 0; sheetSize(); }
function bindSheet() {
  var sh = $('#sheet'), y0 = null, top0 = 0;
  $('#grab').onclick = function () { setSheet(!sheetOpen); };
  sh.addEventListener('touchstart', function (e) { y0 = e.touches[0].clientY; top0 = sh.scrollTop; }, { passive: true });
  sh.addEventListener('touchend', function (e) {
    if (y0 == null) return; var dy = e.changedTouches[0].clientY - y0; y0 = null;
    if (!sheetOpen && dy < -40) setSheet(true);
    else if (sheetOpen && dy > 50 && top0 <= 0) setSheet(false);
  }, { passive: true });
  setTimeout(sheetSize, 0);
}
/* 메뉴는 round.js의 openMenu (옆에서 나오는 판, 2026-12-18) */
var fitPts = [], fitMe = false;
function fitMap(pts) {
  var gs = document.body.classList.contains('gsv'), shH = !gs && $('#sheet') ? $('#sheet').offsetHeight : 0, tp = 130, bp = shH + 24;
  if (gs) { /* 위아래 띠 높이만큼만 비우고 홀을 크게 (v48) */
    var a = $('.gst2'), b = $('.gsbar'); tp = a ? a.getBoundingClientRect().bottom + 12 : 96; bp = b ? window.innerHeight - b.getBoundingClientRect().top + 12 : 96;
  }
  if (MBARE) { tp = 64; bp = 40; }
  rotFit(pts, tp, 24, bp, 19);
}
function drawMap() {
  if (!window.L) { $('#map').innerHTML = '<div style="color:#fff;padding:20px">지도를 불러오지 못했습니다 (인터넷 확인)</div>'; return; }
  var r = S.cur, n = r.hole, c = course(r.course), gr = greenOf(c.id, n), o = S.osm[c.id] && S.osm[c.id].holes[n];
  aimReset();
  rotBox(holeBearing(o, gr));   /* v71: 티가 아래, 그린이 위 */
  map = L.map('map', { zoomControl: false, attributionControl: true, zoomSnap: 0.25 });
  L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { maxZoom: 20, maxNativeZoom: 19, attribution: 'Esri, Maxar' }).addTo(map);
  layers = L.layerGroup().addTo(map);
  var pts = [];
  if (o && o.line) { L.polyline(o.line, { color: '#fff', weight: 2, dashArray: '6 6', opacity: .8 }).addTo(layers); pts = pts.concat(o.line); }
  if (o && o.hz) o.hz.forEach(function (h) { L.polygon(h.pts, h.t === 'w' ? { color: '#7CC4E8', weight: 2, fillOpacity: .15 } : { color: '#F2E3B3', weight: 2, fillOpacity: .2 }).addTo(layers); });
  histMarkers(c.id, n, layers);
  if (gr) { if (gr.poly) { L.polygon(gr.poly, { color: '#A8CF8C', weight: 2, fillOpacity: .25 }).addTo(layers); pts = pts.concat(gr.poly); } L.circleMarker(gr.c, { radius: 5, color: '#fff', fillColor: '#E24B4A', fillOpacity: 1, weight: 2 }).addTo(layers); pts.push(gr.c); }
  (S.cur.holes[n].shots || []).forEach(function (s, i) { if (s.noPos) return; L.circleMarker([s.lat, s.lng], { radius: 6, color: '#fff', fillColor: '#F0B44C', fillOpacity: 1, weight: 2 }).bindTooltip('<span>' + (i + 1) + '</span>', { permanent: true, direction: 'center', className: 'rotl' }).addTo(layers); });
  holeHist(c.id, n, S.cur && S.cur.id).pts.forEach(function (x) { pts.push(x.p); });
  var p = here(); if (p && (!pts.length || meters(p, pts[pts.length - 1]) < 1500)) pts.push(p);
  fitPts = pts.slice(); fitMe = !!p;
  if (pts.length > 1) fitMap(pts);
  else map.setView(p || (pts[0]) || c.c, p || pts[0] ? 17 : 15);
  map.on('click', function (e) {
    var pt = [e.latlng.lat, e.latlng.lng];
    if (tapMode === 'green') {
      S.greens[c.id] = S.greens[c.id] || {}; S.greens[c.id][n] = pt; tapMode = null; save(); toast(n + '번 홀 그린 위치를 저장했습니다'); hole(); return;
    }
    if (tapMode === 'land') {
      var sh = S.cur.holes[n].shots[landIdx]; tapMode = null;
      if (sh) { var cy = yards([sh.lat, sh.lng], pt); if (sh.d && cy > sh.d) cy = sh.d; sh.c = cy; save(); toast((landIdx + 1) + '번째 샷 캐리 ' + cy + '야드' + (sh.d ? ' · 런 ' + (sh.d - cy) + '야드' : '')); }
      hole(); return;
    }
    tapPt = pt; updateHole();
  });
}
/* 끌어 옮기는 목표점 (2026-12-15): 나 → 목표 → 그린, 두 거리를 선과 함께 */
var aimL = null, aimM = null, aimA = null, aimB = null, aimFrom = null, aimGr = null;
function aimReset() { aimL = aimM = aimA = aimB = null; }
function lerp(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; }
function aimDefault(from, gc) { /* 손대기 전: 지금 클럽 평균 거리만큼 (모르면 가운데) */
  var tot = meters(from, gc); if (tot * YD < 40) return null;
  var ca = clubAvg(sel), dm = ca ? Math.min(ca.d / YD, tot * 0.97) : tot / 2;
  return lerp(from, gc, dm / tot);
}
function aimDraw(from, tg, gc) {
  if (!map || !window.L) return;
  var pts = [from, tg, gc];
  if (!aimL) aimL = L.polyline(pts, { color: '#fff', weight: 3, opacity: .95, dashArray: '2 7', lineCap: 'round', interactive: false }).addTo(map); else aimL.setLatLngs(pts);
  if (!aimM) {
    aimM = L.marker(tg, { draggable: true, autoPan: false, icon: L.divIcon({ className: 'aim', html: '<i></i>', iconSize: [44, 44], iconAnchor: [22, 22] }) }).addTo(map);
    aimM.on('drag', function (e) { var q = e.target.getLatLng(); tapPt = [q.lat, q.lng]; if (aimFrom && aimGr) aimDraw(aimFrom, tapPt, aimGr.c); });
    aimM.on('dragend', function () { if (navigator.vibrate) navigator.vibrate(10); });
  } else aimM.setLatLng(tg);
  var lab = function (m, at, txt) { var ic = L.divIcon({ className: 'alab', html: '<b class="num">' + txt + '</b>', iconSize: null }); if (!m) m = L.marker(at, { icon: ic, interactive: false, keyboard: false }).addTo(map); else { m.setLatLng(at); m.setIcon(ic); } return m; };
  aimA = lab(aimA, lerp(from, tg, .5), du(yards(from, tg)));
  aimB = lab(aimB, lerp(tg, gc, .5), du(yards(tg, gc)));
}
function aimClear() { [aimL, aimM, aimA, aimB].forEach(function (x) { if (x && map && map.hasLayer(x)) map.removeLayer(x); }); aimReset(); }
function aimUpdate(from, gr) {
  aimFrom = from; aimGr = gr;
  if (!from || !gr) { aimClear(); return; }
  var tg = tapPt || aimDefault(from, gr.c);
  if (!tg) { aimClear(); return; }
  aimDraw(from, tg, gr.c);
}
var meM = null, tapM = null;
function updateHole() {
  if (!S.cur || view !== 'hole' || !$('#dC')) return;
  var r = S.cur, n = r.hole, c = course(r.course), H = r.holes[n], gr = greenOf(c.id, n), p = here();
  /* 코스에서 멀리 있으면(집 등) 내 위치 대신 티에서 잰 거리 */
  var o = S.osm[c.id] && S.osm[c.id].holes[n], far = p && gr && meters(p, gr.c) > 1500;
  var tee = o && o.line ? o.line[0] : null;
  var d = greenDist(gr, far ? tee : p);
  $('#dF').textContent = d && d.f != null ? du(d.f) : '-';
  /* 핀 위치: 앞핀은 앞과 가운데 사이, 뒤핀은 가운데와 뒤 사이 */
  var pin = H.pin || 'c', pd = d ? d.c : null;
  if (d && pin === 'f' && d.f != null) pd = Math.round((d.f + d.c) / 2);
  if (d && pin === 'b' && d.b != null) pd = Math.round((d.b + d.c) / 2);
  $('#dCl').textContent = pin === 'c' ? '그린 중간 · 중핀' : (pin === 'f' ? '앞핀까지' : '뒤핀까지');
  $('#dC').textContent = pd != null ? du(pd) : '-';
  $('#dB').textContent = d && d.b != null ? du(d.b) : '-';
  if ($('#mbInf')) $('#mbInf').textContent = n + '번 홀 · 그린 ' + $('#dC').textContent;
  if ($('#gC')) { $('#gF').textContent = $('#dF').textContent; $('#gC').textContent = $('#dC').textContent; $('#gB').textContent = $('#dB').textContent; $('#gCl').textContent = far ? '티에서 · 가운데' : (pin === 'c' ? '그린 가운데' : pin === 'f' ? '앞핀까지' : '뒤핀까지'); }
  if ($('#fC')) { $('#fF').textContent = $('#dF').textContent; $('#fC').textContent = $('#dC').textContent; $('#fCl').textContent = n + '번 홀 · 파' + parOf(c.id, n) + (hcpOf(c.id, n) ? ' · H' + hcpOf(c.id, n) : '') + ' · ' + (pin === 'c' ? '중핀' : pin === 'f' ? '앞핀' : '뒤핀'); $('#fB').textContent = $('#dB').textContent; }
  $('#gps').innerHTML = gpsErr === 1 ? '<span style="color:#8A5300"><b>위치 허락이 꺼져 있습니다.</b> 아이폰 <b>설정 → 개인정보 보호 및 보안 → 위치 서비스</b>를 켜고, 그 안의 <b>Safari 웹사이트 → 앱을 사용하는 동안</b>, <b>정확한 위치 켬</b>으로 바꾼 뒤 앱을 다시 열어 주세요.</span>' :
    far ? '<span style="color:#8A5300">지금 코스 밖에 있습니다 (그린까지 약 ' + (meters(p, gr.c) / 1609).toFixed(1) + '마일). 위 숫자는 <b>티에서 잰 거리</b>입니다.</span>' :
    !p ? (gpsErr ? '위치를 아직 못 찾았습니다 — 하늘이 트인 곳으로 가 보세요' : '위치 찾는 중… (하늘이 트인 곳에서 더 정확)') : gpsAge() > 15000 ? '위치 새로 찾는 중…' : ('위치 정확도 ±' + du(Math.round(G.acc * YD)) + '야드' + (G.acc > 20 ? ' — 아직 부정확해요, 잠시 기다려 주세요' : ''));
  var gp = $('#gpsP'); if (gp) { var ag = gpsAge();
    gp.className = 'fs gpsp' + (gpsErr === 1 ? ' bad' : (!p || ag > 60000) ? ' warn' : (G.acc > 20 ? ' warn' : ''));
    gp.textContent = gpsErr === 1 ? '📡 위치 허락 꺼짐 — 누르세요' : !p ? '📡 위치 찾는 중…' : ('📡 ±' + du(Math.round(G.acc * YD)) + (UM() ? 'm' : 'yd') + (ag > 60000 ? ' · ' + Math.round(ag / 60000) + '분 전' : '')); }
  showHazards(c, n, gr, p);
  /* 방금 친 샷: 공까지 걸어가는 동안 거리 */
  var ls = H.shots[H.shots.length - 1], lt = '';
  if (ls && !ls.noPos && ls.d == null && p && !far && gpsAge() < 90000) {
    var dd = yards([ls.lat, ls.lng], p);
    if (dd >= 5) lt = '🏌 친 거리 (' + esc(clubName(ls.club)) + ') <b class="num">' + du(dd) + '</b>야드' + (G.acc > 15 ? ' <small>(±' + du(Math.round(G.acc * YD)) + ')</small>' : '');
  }
  $('#gsrc').textContent = !gr ? '이 홀 그린 위치가 없습니다' : (gr.src === 'mine' ? '그린: 내가 찍은 위치 (가운데만)' : (gr.src === 'line' ? '그린: 홀 선 끝 (가운데만 — 그린을 눌러 맞추세요)' : '그린: 지도 자료'));
  $('#shots').innerHTML = '<span class="muted" style="border:0;padding:5px 0;background:none">이번 홀</span>' + (H.shots.length ? H.shots.map(function (s, i) { return '<button class="chip" data-land="' + i + '" style="min-height:40px;font-size:15px;padding:4px 9px"><b>' + (i + 1) + '</b> ' + esc(clubName(s.club)) + (s.d ? ' · <b class="num">' + du(s.d) + '</b>' : '') + (s.c ? ' <span class="muted">(캐리 ' + du(s.c) + ')</span>' : '') + '</button>'; }).join('') + '<span class="muted" style="border:0;background:none;padding:5px 0">샷을 누르면 떨어진 곳 찍기</span>' : '<span>아직 없음</span>');
  document.querySelectorAll('[data-land]').forEach(function (b) { b.onclick = function () { landIdx = +b.dataset.land; tapMode = 'land'; setSheet(false); if ($('#tip')) $('#tip').classList.add('on'); if ($('#tip')) $('#tip').textContent = (landIdx + 1) + '번째 샷: 공이 떨어진 곳을 지도에서 누르세요'; toast((landIdx + 1) + '번째 샷: 공이 처음 떨어진 곳을 지도에서 누르세요'); }; });
  var pl = gr && pd ? playsLike(pd, far ? tee : p, gr.c) : null;
  $('#pl').innerHTML = plHtml(pl);
  var rec = recommend(pl ? pl.d : pd);
  /* 클럽: 직접 고르기 전까지는 남은 거리에 맞는 클럽을 자동으로 (티샷만 드라이버) */
  var aimFrom = far ? tee : p, tgt = tapPt && aimFrom ? yards(aimFrom, tapPt) : (pl ? pl.d : pd), teeShot = H.shots.length === 0;
  var drv = teeShot && parOf(c.id, n) >= 4 ? S.bag.filter(function (k) { return /드라이버/.test(k.kind || '') || /^dr/i.test(k.id) || /^dr/i.test(k.name || ''); })[0] : null;   /* v83: 파4·파5 티샷 기본은 드라이버 */
  if (!selManual && drv) { if (drv.id !== sel) setSel(drv.id); }
  else if (!selManual && tgt && !far && typeof swingFor === 'function') { var sw0 = swingFor(tgt, teeShot); if (sw0 && sw0.k.id !== sel) setSel(sw0.k.id); }
  /* v83: 우드는 페어웨이에서만 — 티가 아닌 곳에서 우드가 제안되면 「러프면 → 유틸리티」 단추를 보여 줌 */
  var rb = $('#gRough'); if (rb) { var ku = utilClub(), kc = clubOf(sel), showR = !teeShot && !selManual && ku && kc && isWood(kc); rb.hidden = !showR; if (showR) rb.innerHTML = '러프 → <b>유틸</b>'; }
  if ($('#swtip') && typeof tipHtml === 'function') { $('#swtip').innerHTML = tipHtml(c.id, n, aimFrom, gr, tgt, teeShot, pl, d && d.f != null && d.f <= 0, selManual ? sel : null); }
  /* 친 거리 → 남은 거리 → 추천 클럽 */
  var nx = pd ? '남은 <b class="num">' + du(pd) + '</b>' + (pl ? ' <small>(체감 ' + du(pl.d) + ')</small>' : '') + (rec ? ' → <b>' + esc(rec.a.club) + '</b> <small>(평균 ' + du(rec.a.d) + ')</small>' : '') : '';
  $('#live').innerHTML = lt ? lt + (nx ? '<br>' + nx : '') : '';
  renderLive(); renderRxNow();
  if ($('#flive')) $('#flive').innerHTML = lt ? lt + (nx ? '<br>' + nx : '') : (nx ? '그린까지 ' + nx.replace('남은 ', '') : '');
  $('#rec').innerHTML = rec ? '<div class="row"><span class="pill dark">추천</span><b style="font-size:17px">' + esc(rec.a.club) + '</b><span class="muted grow" style="text-align:right">평균 <b class="num">' + du(rec.a.d) + '</b> · ' + rec.a.src + '</span></div>' + (rec.b ? '<div class="row muted" style="margin-top:6px"><span class="pill">2순위</span><span><b style="color:#18201B">' + esc(rec.b.club) + '</b> ' + du(rec.b.d) + ' — 핀이 뒤쪽이거나 앞이 위험할 때</span></div>' : '') : '<span class="muted">클럽 추천: ☰ 「내 클럽」에 거리를 넣거나 샷이 쌓이면 나옵니다.</span>';
  if (map && window.L) {
    if (p && !far && !fitMe && fitPts.length) { fitMe = true; fitMap(fitPts.concat([p])); } /* 처음 위치를 찾으면 내 자리까지 보이게 */
    if (p && !far) { if (!meM) meM = L.circleMarker(p, { radius: 8, color: '#1E5A3A', fillColor: '#fff', fillOpacity: 1, weight: 3 }); meM.setLatLng(p); if (!map.hasLayer(meM)) meM.addTo(map); }
    aimUpdate(far ? tee : p, gr);
  }
}
var recWaiting = false;
function recordShot() {
  var p = here();
  if (!p) {                                   /* 위치가 아직 없으면: 찾는 대로 저절로 기록 */
    if (recWaiting) return; recWaiting = true; startGPS(); toast('위치를 찾는 중… 찾으면 바로 기록합니다');
    gpsNow(function () { recWaiting = false; recordShot(); });
    setTimeout(function () { if (recWaiting) { recWaiting = false; gpsWait = []; toast('위치를 못 찾았습니다 — 하늘이 트인 곳에서 다시 눌러 주세요'); } }, 13000);
    return;
  }
  if (gpsAge() > 8000) gpsNow(function () { var H2 = S.cur && S.cur.holes[S.cur.hole], s2 = H2 && H2.shots[H2.shots.length - 1]; if (s2 && Date.now() - s2.t < 15000 && G.acc <= (s2.acc || 99)) { s2.lat = G.lat; s2.lng = G.lng; s2.acc = G.acc; save(); } });   /* 서 있던 자리라 마지막 위치로 기록하고, 새 위치가 오면 더 정확하게 고침 */
  var H = S.cur.holes[S.cur.hole], last = H.shots[H.shots.length - 1];
  /* v84: 같은 자리에서 곧바로 또 누르면 실수일 수 있어 한 번 물어봄 */
  if (last && !last.noPos && Date.now() - last.t < 30000 && yards([last.lat, last.lng], p) < 8 && !confirm('방금 ' + H.shots.length + '번째 샷을 저장했습니다.\n같은 자리에서 한 번 더 저장할까요?')) return;
  if (last && !last.noPos) last.d = yards([last.lat, last.lng], p);
  H.shots.push({ club: sel, lat: p[0], lng: p[1], t: Date.now(), acc: G.acc }); selManual = false;
  save(); toast((H.shots.length) + '번째 샷 (' + clubName(sel) + ') 기록' + (last ? ' · 앞 샷 ' + last.d + '야드' : '')); tapPt = null; tapM = null; meM = null; if (view === 'play') playScreen(); else hole();
}

/* ---------- 3. 홀 마침 ---------- */
var E = null;
function holeEnd() {
  var r = S.cur, n = r.hole, c = course(r.course), H = r.holes[n];
  if (!E || E.n !== n) E = { n: n, par: parOf(c.id, n), putts: H.putts != null ? H.putts : 2, first: H.first || null, pen: H.pen || 0, tee: H.tee || null, miss: (H.miss || []).map(function (m) { return { t: m.t, s: m.s }; }), adj: H.score != null ? H.score - (H.shots.length + (H.putts != null ? H.putts : 2) + (H.pen || 0)) : 0 };
  var shots = H.shots.length, score = Math.max(1, shots + E.putts + E.pen + E.adj);
  var h = '<div class="head"><div class="grow"><div class="sub">' + esc(c.name) + ' · ' + n + '번 홀</div><h1>' + n + '번 홀 마침</h1></div><button class="btn pri" id="mic" style="border-radius:24px">🎤 말로 입력</button></div>';
  h += '<div id="vbox"></div>';
  if (H.shots.length) h += '<div class="lbl">기록한 샷 · 캐리 <small>· 걸음이나 연습 감으로 알면 넣기 (안 넣어도 됨)</small></div><div class="card" style="padding:8px 12px">' + H.shots.map(function (x, i) { return '<div class="row" style="justify-content:space-between;min-height:44px"><span><b>' + (i + 1) + '</b> ' + esc(clubName(x.club)) + (x.d ? ' · 총 <b class="num">' + du(x.d) + '</b>' + (x.approx ? '<small class="muted">(대략)</small>' : '') : '') + '</span><span class="row" style="gap:4px"><span class="muted">캐리</span><input class="num" inputmode="numeric" data-carry="' + i + '" value="' + (x.c || '') + '" style="width:64px;height:38px;border:1px solid #E2E6E0;border-radius:8px;text-align:right;padding:0 6px;font-size:16px" aria-label="' + (i + 1) + '번째 샷 캐리"></span></div>'; }).join('') + '</div>';
  h += '<div class="lbl">파</div><div class="grid g3">' + [3, 4, 5].map(function (x) { return '<button class="chip' + (E.par === x ? ' on' : '') + '" data-par="' + x + '">파' + x + '</button>'; }).join('') + '</div>';
  if (E.par >= 4) h += '<div class="lbl">티샷 결과</div><div class="grid g3">' + [['L', '← 왼쪽'], ['F', '페어웨이'], ['R', '오른쪽 →']].map(function (x) { return '<button class="chip' + (E.tee === x[0] ? ' on' : '') + '" data-tee="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div>';
  h += '<div class="lbl">퍼트 수</div><div class="grid g4">' + [0, 1, 2, 3, 4].slice(1).map(function (x) { return '<button class="chip num' + (E.putts === x ? ' solid on' : '') + '" data-putt="' + x + '" style="height:52px;font-size:22px">' + (x === 4 ? '4+' : x) + '</button>'; }).join('') + '</div>';
  h += '<div class="lbl">첫 퍼트 거리 <small>· 고르지 않아도 됨</small></div><div class="grid g3">' + [['S', '가까움', '3야드 안'], ['M', '중간', '3~10야드'], ['L', '멂', '10야드 넘게']].map(function (x) { return '<button class="chip' + (E.first === x[0] ? ' on' : '') + '" data-first="' + x[0] + '">' + x[1] + '<br><small>' + x[2] + '</small></button>'; }).join('') + '</div>';
  h += missPicker(E, H.shots.length);
  h += partnerBox(E, H, n);
  h += '<div class="lbl">벌타 <small>· OB · 해저드 · 언플레이어블</small></div><div class="grid g4">' + [0, 1, 2, 3].map(function (x) { return '<button class="chip num' + (E.pen === x ? ' on' : '') + '" data-pen="' + x + '">' + (x === 3 ? '3+' : x) + '</button>'; }).join('') + '</div>';
  h += '<div class="card score" style="margin-top:14px"><div><div class="muted">기록한 샷 ' + shots + ' + 퍼트 ' + E.putts + ' + 벌타 ' + E.pen + (E.adj ? ' ' + (E.adj > 0 ? '+ ' : '− ') + Math.abs(E.adj) + '(고침)' : '') + '</div><b style="font-size:16px">' + symName(score - E.par) + '</b></div><div class="stepper"><button id="minus" aria-label="한 타 빼기">−</button><b class="num">' + score + '</b><button id="plus" aria-label="한 타 더하기">＋</button></div></div>';
  h += '<p class="muted">샷을 다 기록하지 못했으면 − ＋로 타수를 맞추세요.</p>';
  h += '<div class="grid g2" style="margin-top:8px"><button class="btn" id="back">샷 고치기</button><button class="btn pri" id="ok">' + (n < c.holes ? (n + 1) + '번 홀로 →' : '라운드 마치기') + '</button></div>';
  $('#app').innerHTML = h;
  function bind(attr, key, num) { document.querySelectorAll('[data-' + attr + ']').forEach(function (b) { b.onclick = function () { var v = b.getAttribute('data-' + attr); E[key] = num ? +v : v; holeEnd(); }; }); }
  document.querySelectorAll('[data-carry]').forEach(function (inp) { inp.onchange = function () { var x = H.shots[+inp.dataset.carry], v = parseInt(inp.value, 10); x.c = v > 0 && v < 400 ? (x.d && v > x.d ? x.d : v) : null; save(); toast(x.c ? '캐리 ' + x.c + '야드' + (x.d ? ' · 런 ' + (x.d - x.c) : '') : '캐리 지움'); }; });
  bind('par', 'par', true); bind('tee', 'tee'); bind('putt', 'putts', true); bind('first', 'first'); bind('pen', 'pen', true); bindMissPicker(E, holeEnd); bindPartner(E, holeEnd);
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
  var ms = (E.miss || []).slice(); if (E.putts >= 3 && !ms.some(function (m) { return m.t === 'putt3'; })) ms.push({ t: 'putt3', s: 0 }); H.miss = ms;
  H.par = E.par; H.putts = E.putts; H.first = E.first; H.pen = E.pen; H.tee = E.par >= 4 ? E.tee : null; H.score = score; H.done = true; if (players().length) H.ps = E.ps;
  S.pars[c.id] = S.pars[c.id] || {}; S.pars[c.id][n] = E.par;
  E = null; PD = null; selManual = false;
  if (n < c.holes) { r.hole = n + 1; save(); toast(n + '번 홀 ' + score + '타 저장'); go('play'); }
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
function applyVoice(t, fromAI) {
  var o = fromAI || parseVoice(t, E.par), shots = S.cur.holes[S.cur.hole].shots.length;
  var putts = o.putts != null ? Math.min(4, o.putts) : E.putts, pen = o.pen != null ? Math.min(3, o.pen) : E.pen;
  var score = o.score != null ? o.score : shots + putts + pen + E.adj;
  var parts = [];
  if (o.score != null) parts.push(score + '타 ' + symName(score - E.par).replace(/^[○△□] /, ''));
  if (o.putts != null) parts.push(putts + '퍼트'); if (o.pen != null) parts.push('벌타 ' + pen); if (o.tee) parts.push({ L: '티샷 왼쪽', R: '티샷 오른쪽', F: '페어웨이' }[o.tee]);
  if (!parts.length && !fromAI) { aiParseVoice(t); return; }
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
var cardPick = null;
function card() {
  var r = (cardPick && S.rounds.filter(function (x) { return x.id === cardPick; })[0]) || S.cur || S.rounds[S.rounds.length - 1];
  var entBtn = '<button class="btn full" id="toEntry" style="margin:0 0 10px">＋ 지난 라운드 넣기 (직접 입력 · 사진)</button>';
  if (!r) { $('#app').innerHTML = '<div class="head"><h1>기록</h1></div><div class="card">아직 기록이 없습니다. 라운드를 시작해 보세요.</div>' + entBtn + backupBox(); bindBackup(); $('#toEntry').onclick = function () { ENT = null; go('entry'); }; return; }
  var c = course(r.course), s = roundSum(r), d = new Date(r.date);
  var h = '<div class="head"><div class="grow"><div class="sub">' + esc(c.name) + ' · ' + (d.getMonth() + 1) + '월 ' + d.getDate() + '일 · ' + esc(r.tee) + ' 티' + (r === S.cur ? ' · 진행 중' : '') + '</div><h1>스코어카드</h1></div></div>';
  h += roundPlaceBox(r);
  h += backupNag() + entBtn + (r.manual ? '<div class="muted" style="margin:-4px 0 8px">직접 넣은 라운드 — 샷 위치는 없습니다</div>' : '');
  h += '<div class="dist" style="margin-bottom:8px"><div><span>전반 · 목표 44</span><b class="num">' + (s.front || '-') + '</b></div><div><span>후반 · 목표 45</span><b class="num">' + (s.back || '-') + '</b></div><div><span>합계 (' + s.played + '홀)</span><b class="num">' + (s.score || '-') + '</b></div></div>';
  if (s.played) h += '<div class="card row" style="justify-content:space-between;font-size:15px"><span class="muted">○ ' + s.pars + ' · △ ' + s.bog + ' · □ ' + s.dbl + '</span>' + (s.played === 18 ? '<b>90 + 더블 ' + s.dbl + ' − 파 ' + s.pars + ' = ' + (90 + s.dbl - s.pars) + '</b>' : '<b>' + fmtRel(s.score - s.par) + '</b>') + '</div>';
  [[1, 9], [10, 18]].forEach(function (rg) {
    if (rg[0] > c.holes) return;
    var row = function (k, f) { var x = '<span class="k">' + k + '</span>', t = 0, any = false; for (var n = rg[0]; n <= rg[1]; n++) { var H = r.holes[n] || {}; var v = f(H, n); x += v.html; if (v.val != null) { t += v.val; any = true; } } return x + '<b class="num">' + (any ? t : '') + '</b>'; };
    h += '<div class="card"><div class="sc num">' +
      row('홀', function (H, n) { return { html: '<span class="muted">' + n + '</span>' }; }) +
      row('파', function (H, n) { var p = H.par || parOf(c.id, n); return { html: '<span>' + p + '</span>', val: p }; }) +
      row('타수', function (H) { return { html: H.done ? symCell(H.score, H.par) : '<span></span>', val: H.done ? H.score : null }; }) +
      row('퍼트', function (H) { return { html: '<span>' + (H.done ? H.putts : '') + '</span>', val: H.done ? H.putts : null }; }) +
      row('벌타', function (H) { return { html: '<span style="color:#B4461B;font-weight:700">' + (H.done && H.pen ? H.pen : '') + '</span>', val: H.done ? H.pen : null }; }) +
      partnerRows(r, rg, row) +
      '</div></div>';
  });
  h += '<div class="muted" style="margin-bottom:8px">○ 파 · △ 보기 · □ 더블 보기 — 「90타 깨기」 표시</div>';
  h += '<div class="grid g4"><div class="stat"><span>퍼트</span><b class="num">' + s.putts + '</b></div><div class="stat"><span>페어웨이</span><b class="num">' + s.fw + '/' + s.fwN + '</b></div><div class="stat"><span>그린 적중</span><b class="num">' + s.gir + '/' + s.played + '</b></div><div class="stat"><span>업앤다운</span><b class="num">' + s.ud + '/' + s.udN + '</b></div></div>';
  if (s.played && typeof roundCheck === 'function') h += roundCheck(r);
  h += partnerSummary(r);
  if (s.played) h += summaryBox(r);
  if (r !== S.cur) h += '<button class="btn full" id="rDel" style="margin:4px 0 10px;color:#B4461B;border-color:#E5B9A6">이 라운드 기록 지우기</button>';
  if (S.rounds.length) h += '<div class="lbl">지난 라운드</div>' + S.rounds.slice().reverse().slice(0, 10).map(function (x) { var y = roundSum(x), dd = new Date(x.date); return '<div class="card row" data-rid="' + x.id + '" style="cursor:pointer' + (x === r ? ';border:2px solid var(--g)' : '') + '"><span class="grow">' + esc(course(x.course).name) + ' <span class="muted">' + (dd.getMonth() + 1) + '/' + dd.getDate() + ' · ' + y.played + '홀' + (x.manual ? ' · 직접' : '') + '</span></span><b class="num">' + y.score + '</b></div>'; }).join('');
  h += backupBox();
  $('#app').innerHTML = h; bindBackup(); bindRoundPlace(r); bindSummary(r); if (typeof bindRoundCheck === 'function') bindRoundCheck(r);
  $('#toEntry').onclick = function () { ENT = null; go('entry'); };
  document.querySelectorAll('[data-rid]').forEach(function (b) { b.onclick = function () { cardPick = +b.dataset.rid; card(); window.scrollTo(0, 0); }; });
  if ($('#rDel')) $('#rDel').onclick = function () {
    if (!confirm(c.name + ' ' + (d.getMonth() + 1) + '월 ' + d.getDate() + '일 라운드 기록을 지울까요? 이 라운드의 타수·샷·지난 기록이 모두 없어지고 되돌릴 수 없습니다.')) return;
    S.rounds = S.rounds.filter(function (x) { return x !== r; }); cardPick = null; save(); toast('라운드 기록을 지웠습니다'); card(); window.scrollTo(0, 0);
  };
}
function needBackup() { return S.rounds.filter(function (r) { return (r.end || r.id) > (S.lastBackup || 0); }).length; }
function doBackup(auto) {
  var copy = JSON.parse(JSON.stringify(S)); if (copy.ai) copy.ai.code = ''; /* 입장 코드는 백업에 넣지 않음 */
  var d = new Date(), name = '내골프-백업-' + d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate() + '.json';
  var text = JSON.stringify(copy), done = function () { S.lastBackup = Date.now(); save(); toast('백업했습니다'); if (view === 'card' || view === 'home') go(view); else if (view === 'sum' && typeof rsBkShow === 'function') rsBkShow(); };
  var file = null; try { file = new File([text], name, { type: 'application/json' }); } catch (e) {}
  if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
    return navigator.share({ files: [file], title: '내 골프 백업' }).then(done).catch(function (e) { if (e && e.name !== 'AbortError' && auto !== true) toast('백업하지 못했습니다'); });
  }
  var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' })); a.download = name; document.body.appendChild(a); a.click(); a.remove(); done();
}
function backupNag() { var k = needBackup(); return k ? '<div class="warnbox row" style="justify-content:space-between;gap:10px"><span>백업 안 한 라운드 <b>' + k + '</b>개 — 아이폰을 잃어버리면 기록도 없어집니다</span><button class="btn sm pri" data-bk="1" style="flex:none">지금 백업</button></div>' : ''; }
function bindNag() { document.querySelectorAll('[data-bk]').forEach(function (b) { b.onclick = doBackup; }); }
function backupBox() { return '<div class="lbl">백업 <small>· 마지막 ' + (S.lastBackup ? (new Date(S.lastBackup).getMonth() + 1) + '월 ' + new Date(S.lastBackup).getDate() + '일' : '없음') + '</small></div><div class="grid g2"><button class="btn" id="exp">백업 파일 내보내기</button><label class="btn" style="display:flex;align-items:center;justify-content:center">백업 불러오기<input type="file" id="imp" accept="application/json,.json" style="display:none"></label></div><p class="muted">기록은 이 아이폰 안에 저장됩니다. 「백업 파일 내보내기」를 누르면 나오는 창에서 <b>파일에 저장 → Google Drive</b>를 고르세요.' + (S.persist ? ' · 기록 보호 켜짐 ✓' : '') + '</p>'; }
function bindBackup() {
  $('#exp').onclick = doBackup; bindNag();
  $('#imp').onchange = function (e) {
    var f = e.target.files[0]; if (!f) return; var rd = new FileReader();
    rd.onload = function () { try { var d = JSON.parse(rd.result); if (!d.rounds) throw 0; if (!confirm('백업으로 지금 기록을 바꿀까요? (지금 기록은 사라집니다)')) return; var keepAi = S.ai; S = Object.assign(def(), d); if (keepAi && keepAi.code && (!S.ai || !S.ai.code)) S.ai = keepAi; /* 백업에는 입장 코드가 없으니 지금 코드를 지킴 */ S.savedAt = Date.now(); /* v80: 불러온 것이 지금 저장본보다 오래돼 보여 도로 밀려나지 않게 */ save(); toast('백업을 불러왔습니다'); go('card'); } catch (x) { toast('이 파일은 내 골프 백업이 아닙니다'); } };
    rd.readAsText(f);
  };
}

/* ---------- 5. 분석 ---------- */
function stats() {
  var rs = S.rounds.filter(function (r) { return roundSum(r).played >= 9; });
  var h = '<div class="head"><div class="grow"><div class="sub">저장된 라운드 ' + S.rounds.length + '개</div><h1>분석</h1></div></div>';
  h += '<button class="course" id="toSwing" style="border:2px solid var(--g)"><span class="ab" style="font-size:20px">🎥</span><span class="grow"><b style="font-size:16px">스윙 분석</b><br><span class="muted">폰 카메라로 찍으면 관절·템포를 재고 Claude가 고칠 점을 알려 줌</span></span><span class="muted">›</span></button>';
  h += hcpCard();
  h += sgCard();
  h += courseHistCard();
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
  if (tn) h += '<div class="card"><b>티샷 방향</b> <span class="muted">파4·파5 ' + tn + '번</span><div class="row num" style="margin-top:8px;height:30px;border-radius:8px;overflow:hidden;gap:0;font-weight:700;font-size:15px">' + [['L', '#DCE6DF', '#18201B'], ['F', '#1E5A3A', '#fff'], ['R', '#F3D9B5', '#6B3F00']].map(function (x) { var p = Math.round(tf[x[0]] / tn * 100); return p ? '<div style="width:' + p + '%;height:30px;background:' + x[1] + ';color:' + x[2] + ';display:flex;align-items:center;justify-content:center">' + p + '%</div>' : ''; }).join('') + '</div><div class="grid g3 muted" style="text-align:center;margin-top:4px"><span>왼쪽</span><span>페어웨이</span><span>오른쪽</span></div></div>';
  h += lossCard();
  h += '<div class="card"><b>클럽별 실제 거리</b> <span class="muted">야드 · 코스 샷 + 연습장 숫자</span><table class="t" style="margin-top:6px"><tr><th>클럽</th><th>캐리</th><th>런</th><th>총</th><th>기록</th></tr>' + S.bag.map(function (k) { var s = shotStats(k.id); return '<tr><td class="num">' + esc(k.name) + '</td><td class="num">' + du(s.carry || '-') + '</td><td class="num">' + du(s.run != null ? s.run : '-') + '</td><td class="num"><b>' + du(s.avg || '-') + '</b></td><td class="num muted">' + s.n + '</td></tr>'; }).join('') + '</table><p class="muted">평균 = 최근 10개 중 위아래 2개씩 빼고 6개 (「80타 깨기」 4장). 10개 전에는 모두의 평균.</p></div>';
  $('#app').innerHTML = h; bindHcp(); bindLoss(); bindSG(); bindCourseHist(); $('#toSwing').onclick = function () { go('swing'); };
}

/* ---------- 6. 거리표 ---------- */
var clubEd = -1, clubsTab = 'bag', bagSub = 'tab';   /* v72: 「내 클럽」과 「설정」으로 나눔 */
function clubs() {
  var h = '';   /* v73: 「내 클럽」은 한 화면 — 큰 제목을 빼고 거리표 / 구질·웨지로 나눔 */
  var B = clubsTab !== 'set', hb = '', hs = '';
  if (!B) h = '<div class="head"><div class="grow"><div class="sub">단위 · 레벨 · Claude 연결 · 저장 · 백업</div><h1>설정</h1></div></div>';
  h += '<div class="cseg"><button data-ctab="bag"' + (B ? ' class="on"' : '') + '>🎯 내 클럽</button><button data-ctab="set"' + (B ? '' : ' class="on"') + '>⚙ 설정</button></div>';
  var inp = 'class="num" style="height:40px;border:1px solid #E2E6E0;border-radius:8px;padding:0 6px;font-size:16px;text-align:right;min-width:0"';
  var cin = function (f, i, v, lab) { return '<input class="num cti" inputmode="numeric" data-f="' + f + '" data-i="' + i + '" value="' + v + '" aria-label="' + lab + '">'; };
  hb += '<div class="csub"><button data-bsub="tab"' + (bagSub === 'tab' ? ' class="on"' : '') + '>거리표</button><button data-bsub="shape"' + (bagSub === 'shape' ? ' class="on"' : '') + '>구질</button><button data-bsub="more"' + (bagSub === 'more' ? ' class="on"' : '') + '>웨지 · 칩</button></div>';   /* v78: 구질을 따로 — 한 화면 */
  var hm = '';
  hb += '<div class="ctab cmp"><div class="ctr cth"><span>클럽</span><span>내 실제 거리<small>캐리 · 총</small></span><span>처음 캐리</span><span>처음 총</span></div>' +
    S.bag.map(function (k, i) { var s = shotStats(k.id);
      var row = '<div class="ctr"><button class="cnm" data-ed="' + i + '">' + esc(k.name) + (k.loft && String(k.name).indexOf(String(k.loft)) < 0 ? '<small>' + k.loft + '°</small>' : '') + '</button>' +
        '<span class="cact num">' + (s.n ? du(s.carry || '-') + ' · ' + du(s.avg || '-') + '<small>' + s.n + '개</small>' : '<i>—</i>') + '</span>' +
        cin('baseC', i, k.baseC ? du(k.baseC) : '', k.name + ' 처음 캐리') + cin('base', i, k.base ? du(k.base) : '', k.name + ' 처음 총거리') + '</div>';
      if (clubEd === i) row += '<div class="cedit"><label>번호 <input class="num" data-f="name" data-i="' + i + '" value="' + esc(k.name) + '" aria-label="클럽 번호"></label><label>로프트 <input class="num" inputmode="decimal" data-f="loft" data-i="' + i + '" value="' + (k.loft || '') + '" aria-label="로프트">°</label><button class="btn sm" data-del="' + i + '">가방에서 빼기</button></div>';
      return row; }).join('') + '</div>';
  hb += '<div class="grid g2"><button class="btn" id="addClub">＋ 클럽 더하기</button><button class="btn pri" id="rangeBtn">연습장 숫자 넣기</button></div><div id="rangeBox"></div>';
  hm += '<p class="muted" style="margin:0 2px 8px">거리표에서 클럽 이름을 누르면 번호·로프트를 고치거나 뺄 수 있습니다. 지금 ' + S.bag.length + '개 + 퍼터 (14개까지). 「처음 거리」는 기록이 5개 쌓이기 전까지 추천에 씁니다.</p>';
  hs += tipSettings('unit') + tipSettings('level'); hm += tipSettings('wedge');
  hm += '<div class="card"><b>칩 굴림 비율</b> <span class="muted">날아감 : 굴러감 · 「90타 깨기」 5장 기본값</span><div class="grid g4 num" style="margin-top:8px;text-align:center">' + [['56°', '1:1'], ['PW', '1:2'], ['9i', '1:3'], ['7i', '1:4']].map(function (x) { return '<div class="stat"><span>' + x[0] + '</span><b>' + x[1] + '</b></div>'; }).join('') + '</div></div>';
  if (bagSub === 'more') hb = hb.slice(0, hb.indexOf('<div class="ctab cmp">')) + hm;
  if (bagSub === 'shape') hb = hb.slice(0, hb.indexOf('<div class="ctab cmp">')) + tipSettings('shape');
  var ai = S.ai || def().ai;
  hs += '<details class="setd"' + (ai.code ? '' : ' open') + '><summary>🤖 Claude 연결' + (ai.code ? '' : ' <small>입장 코드 없음</small>') + '</summary><div class="card"><b>Claude 연결</b> <span class="muted">Cloudflare 서버를 거쳐 Claude에 묻습니다</span>' +
    '<div class="lbl">서버 주소</div><input id="aiUrl" class="num" style="width:100%;height:44px;border:1px solid #E2E6E0;border-radius:10px;padding:0 10px;font-size:16px" value="' + esc(ai.url) + '">' +
    '<div class="lbl">입장 코드 <small>· 이 아이폰에만 저장, 백업 파일에는 안 들어감</small></div><input id="aiCode" type="password" autocomplete="off" style="width:100%;height:44px;border:1px solid #E2E6E0;border-radius:10px;padding:0 10px;font-size:16px" value="' + esc(ai.code) + '" placeholder="Cloudflare CODES에 넣은 코드">' +
    '<button class="btn pri full" id="aiTest" style="margin-top:10px">Claude 연결 시험</button><div id="aiOut" class="muted" style="margin-top:8px"></div>' +
    '<div style="margin-top:12px;border-top:1px solid #E2E6E0;padding-top:10px"><b>⌚ 애플워치로 샷 기록</b> <span class="muted">단축어에 넣을 주소</span><div class="grid g2" style="margin-top:8px"><button class="btn" id="wCopy">주소 복사</button><button class="btn" id="wPull">워치 샷 받기</button></div><div id="wOut" class="muted" style="margin-top:6px">워치에서 「샷」 단축어를 누르면 그 자리가 기록되고, 라운드 중에 앱을 열면 저절로 들어옵니다.</div></div></div>';
  hs += '</details>';
  var sok = save.ready ? save() : true, osmKb = Math.round(JSON.stringify(S.osm || {}).length / 1024);
  hs += '<details class="setd"' + (sok ? '' : ' open') + '><summary>💾 저장 상태 · 새 판 받기 <small>앱 판 ' + APPV + (sok ? ' · 저장 잘 됨 ✓' : ' · 저장 안 됨') + '</small></summary><div class="card"><b>저장 상태</b> <span class="muted">앱 판 ' + APPV + '</span> <button class="btn sm" id="updBtn">새 판 받기</button><div style="margin-top:6px;font-size:16px;font-weight:700;color:' + (sok ? '#1E5A3A' : '#B4461B') + '">' + (sok ? '저장 잘 됨 ✓ · ' + (save.where || '') + ' · ' + save.kb + 'KB (지도 ' + osmKb + 'KB)' + (save.idbErr ? '<br><small style="color:#B4461B">큰 저장소 오류: ' + esc(save.idbErr) + '</small>' : '') : '저장 안 됨 — ' + esc(save.err)) + lsInfo() + '</div>' +
    '<div class="row" style="justify-content:space-between;margin-top:10px"><span><b>서버 자동 백업</b></span><button class="chip' + (S.cloudOff ? '' : ' solid on') + '" id="cldk" style="min-width:64px">' + (S.cloudOff ? '끔' : '켬') + '</button></div><div id="cldS" style="font-size:15px;margin:4px 0 6px">' + cloudLine() + '</div><button class="btn full" id="cldR">서버 기록으로 되살리기</button>' +
    '<div class="muted" style="font-size:13px;margin-top:8px">이 폰 저장 칸이 시작된 때: ' + bornLine() + '</div>' +
    '<div class="muted" style="font-size:13px">지금 연 곳: ' + (navigator.standalone ? '홈 화면 아이콘' : '사파리(또는 다른 브라우저)') + ' — 두 곳은 저장이 따로입니다</div>' + '<button class="btn full" id="snapBtn" style="margin-top:8px">예전 저장본으로 되돌리기</button>' + '<button class="btn full" id="osmClr" style="margin-top:8px">지도 자료 비우기 <small class="muted">(기록·거리표·입장 코드는 그대로, 지도는 다시 받음)</small></button></div>';
  hs += '</details><details class="setd"><summary>🔋 라운드 중 화면 · 배터리</summary><div class="card"><b>라운드 중 화면 · 배터리</b><div class="row" style="justify-content:space-between;margin-top:8px"><span>홀 화면에서 화면 꺼지지 않게</span><button class="chip' + (S.awake === false ? '' : ' solid on') + '" id="awk" style="min-width:64px">' + (S.awake === false ? '끔' : '켬') + '</button></div><div class="row" style="justify-content:space-between;margin-top:8px"><span>체감 거리 (바람·기온·높낮이)</span><button class="chip' + (S.plOff ? '' : ' solid on') + '" id="plk" style="min-width:64px">' + (S.plOff ? '끔' : '켬') + '</button></div><p class="muted">위치(GPS)는 홀 화면에서만 켜지고, 다른 화면이나 아이폰을 잠그면 꺼집니다. 화면 밝기를 조금 낮추면 배터리가 오래갑니다.</p>' +
    '<div class="row" style="justify-content:space-between;margin-bottom:8px"><span>라운드 마치면 백업 창 저절로 열기</span><button class="chip' + (S.autoBk === false ? '' : ' solid on') + '" id="abk" style="min-width:64px">' + (S.autoBk === false ? '끔' : '켬') + '</button></div>' + (typeof chkSum === 'function' && chkSum() ? '<p class="muted">⛳ ' + chkSum() + '</p>' : '') +
    '<div class="row" style="justify-content:space-between"><span>기록 보호 <small class="muted">(아이폰이 정리할 때 안 지우게)</small></span><b style="color:' + (S.persist ? '#1E5A3A' : '#8A5300') + '">' + (S.persist ? '켜짐 ✓' : '요청 못 함') + '</b></div>' + (S.persist ? '' : '<p class="muted">홈 화면 아이콘으로 열면 켜집니다. 그래도 라운드 뒤 백업을 꼭 해 주세요.</p>') + '</div>';
  hs += '</details>';
  if (!B) hs += backupBox();
  h += B ? hb : hs;
  $('#app').innerHTML = h; bindTipSettings();
  document.querySelectorAll('[data-bsub]').forEach(function (b) { b.onclick = function () { bagSub = b.dataset.bsub; clubs(); window.scrollTo(0, 0); }; });
  document.querySelectorAll('[data-ctab]').forEach(function (b) { b.onclick = function () { clubsTab = b.dataset.ctab; clubs(); window.scrollTo(0, 0); }; });
  if (!B) {
  bindBackup();
  if ($('#abk')) $('#abk').onclick = function () { S.autoBk = S.autoBk === false; save(); clubs(); };
  $('#snapBtn').onclick = snapSheet;
  if ($('#cldk')) $('#cldk').onclick = function () { S.cloudOff = !S.cloudOff; save(); clubs(); if (!S.cloudOff) cloudQueue(true); };
  if ($('#cldR')) $('#cldR').onclick = function () { cloudPick(); };
  $('#updBtn').onclick = function () {   /* v69: 기록은 그대로 두고 앱 파일만 새로 받기 */
    save(); toast('새 판을 받는 중…');
    var regs = navigator.serviceWorker && navigator.serviceWorker.getRegistrations ? navigator.serviceWorker.getRegistrations().then(function (rs) { return Promise.all(rs.map(function (r) { return r.unregister(); })); }) : Promise.resolve();
    var cs = window.caches ? caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return /^golf-v/.test(k); }).map(function (k) { return caches.delete(k); })); }) : Promise.resolve();
    Promise.all([regs, cs]).catch(function () {}).then(function () { setTimeout(function () { location.replace(location.pathname + '?u=' + Date.now()); }, 600); });
  };
  $('#osmClr').onclick = function () { if (!confirm('지도 자료를 비울까요? 기록·거리표·입장 코드는 그대로 남고, 지도는 골프장을 열 때 다시 받습니다.')) return; S.osm = {}; S.gsl = {}; toast(save() ? '지도 자료를 비웠습니다' : '그래도 저장이 안 됩니다: ' + save.err); clubs(); };
  $('#awk').onclick = function () { S.awake = S.awake === false; save(); clubs(); };
  $('#plk').onclick = function () { S.plOff = !S.plOff; save(); clubs(); };
  $('#aiCode').onchange = $('#aiUrl').onchange = function () { S.ai = { url: $('#aiUrl').value.trim().replace(/\/+$/, '') || def().ai.url, code: $('#aiCode').value.trim() }; save(); cloud.checked = false; cloud.last = ''; cloudSt({ err: '' }); cloudQueue(true); };
  $('#wCopy').onclick = function () {
    var ai2 = S.ai || {}; if (!ai2.code) { $('#wOut').textContent = '입장 코드를 먼저 넣어 주세요.'; return; }
    var u = watchUrl() + '/shot?code=' + encodeURIComponent(String(ai2.code).trim());
    var done = function () { $('#wOut').textContent = '복사했습니다 — 단축어의 「URL」 칸에 붙여 넣고 끝에 &lat=위도&lon=경도 를 이어 붙입니다.'; };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(u).then(done, function () { prompt('이 주소를 복사하세요', u); }); else prompt('이 주소를 복사하세요', u);
  };
  $('#wPull').onclick = function () { if (!S.cur) { $('#wOut').textContent = '라운드 중일 때만 받습니다.'; return; } watchPull.off = 0; watchPull(true); };
  $('#aiTest').onclick = function () {
    S.ai = { url: $('#aiUrl').value.trim().replace(/\/+$/, ''), code: $('#aiCode').value.trim() }; save();
    var out = $('#aiOut'); out.textContent = '묻는 중…';
    askClaude([{ role: 'user', content: '골프앱 연결 시험입니다. 한국어로 짧은 인사 한 문장만 답해 주세요.' }], { quick: true, max_tokens: 80 })
      .then(function (t) { out.innerHTML = '<b style="color:#1E5A3A">연결 성공</b> — Claude: ' + esc(t); })
      .catch(function (e) { out.innerHTML = '<b style="color:#B4461B">연결 안 됨</b> — ' + esc(e.message); });
  };
  return; }
  /* v70: 칸을 벗어나지 않아도 숫자를 치는 대로 저장 */
  document.querySelectorAll('[data-f="base"],[data-f="baseC"]').forEach(function (el) { el.oninput = function () { clearTimeout(el.tm); el.tm = setTimeout(function () { if (!el.isConnected) return; var y = parseInt(el.value, 10), k = S.bag[+el.dataset.i]; if (k) { k[el.dataset.f] = y > 0 && y < 400 ? fromU(y) : null; save(); } }, 400); }; });
  document.querySelectorAll('[data-f]').forEach(function (el) { el.onchange = function () {
    var k = S.bag[+el.dataset.i], f = el.dataset.f, v = el.value.trim();
    if (f === 'name') { if (!v) { el.value = k.name; return; } k.name = v.slice(0, 8); }
    else if (f === 'loft') { var x = parseFloat(v); k.loft = x > 0 && x < 80 ? x : null; }
    else { var y = parseInt(v, 10); k[f] = y > 0 && y < 400 ? fromU(y) : null; }
    save(); toast(k.name + ' 저장');
  }; });
  document.querySelectorAll('[data-ed]').forEach(function (b) { b.onclick = function () { clubEd = clubEd === +b.dataset.ed ? -1 : +b.dataset.ed; var y = window.scrollY; clubs(); window.scrollTo(0, y); }; });
  document.querySelectorAll('[data-del]').forEach(function (b) { b.onclick = function () { var k = S.bag[+b.dataset.del]; if (!confirm(k.name + ' 클럽을 가방에서 뺄까요? (지난 기록은 남습니다)')) return; S.bag.splice(+b.dataset.del, 1); save(); clubs(); }; });
  if (!$('#addClub')) return;   /* v73: 「구질·웨지·칩」 화면에는 거리표 단추가 없음 */
  $('#addClub').onclick = function () { var nm = prompt('새 클럽 번호(버튼에 보일 이름)\n예: 3W, 5i, 60°'); if (!nm) return; var lf = parseFloat(prompt('로프트(°) — 모르면 비워 두세요') || ''); S.bag.push({ id: 'c' + Date.now(), name: nm.trim().slice(0, 8), kind: '', loft: lf > 0 && lf < 80 ? lf : null, base: null, baseC: null }); save(); clubs(); window.scrollTo(0, document.body.scrollHeight); };
  $('#rangeBtn').onclick = function () {
    $('#rangeBox').innerHTML = '<div class="card" style="margin-top:8px"><b>연습장 숫자 넣기</b> <span class="muted">스크린·런치 모니터의 캐리와 총거리</span><div class="row" style="margin-top:8px;gap:6px;flex-wrap:wrap"><select id="rgClub" style="height:44px;border:1px solid #E2E6E0;border-radius:10px;font-size:16px;padding:0 8px">' + S.bag.map(function (k) { return '<option value="' + esc(k.id) + '">' + esc(k.name) + '</option>'; }).join('') + '</select><span class="muted">캐리</span><input id="rgC" ' + inp.replace('style="', 'style="width:70px;') + ' inputmode="numeric"><span class="muted">총</span><input id="rgT" ' + inp.replace('style="', 'style="width:70px;') + ' inputmode="numeric"></div><button class="btn pri full" id="rgSave" style="margin-top:8px">한 개 저장 (계속 넣기)</button><div class="muted" id="rgOut" style="margin-top:6px"></div></div>';
    $('#rgSave').onclick = function () {
      var id = $('#rgClub').value, c = parseInt($('#rgC').value, 10), t = parseInt($('#rgT').value, 10);
      c = c > 0 && c < 400 ? c : null; t = t > 0 && t < 400 ? t : null;
      if (!c && !t) { $('#rgOut').textContent = '캐리나 총거리 중 하나는 넣어 주세요'; return; }
      if (c && t && c > t) { $('#rgOut').textContent = '캐리가 총거리보다 클 수 없습니다'; return; }
      (S.range[id] = S.range[id] || []).push({ c: c ? fromU(c) : c, t: t ? fromU(t) : t, at: Date.now() }); save();
      $('#rgOut').textContent = clubName(id) + ' 저장 (' + S.range[id].length + '개째) — 다음 공 숫자를 넣으세요'; $('#rgC').value = ''; $('#rgT').value = ''; $('#rgC').focus();
    };
  };
}

/* ---------- Claude (Cloudflare 서버 거침) ---------- */
/* v67: 대답이 없으면 끝없이 기다리지 않게 — ms 지나면 val로 넘어감 */
function withTimeout(p, ms, val) { return Promise.race([Promise.resolve(p), new Promise(function (r) { setTimeout(function () { r(val); }, ms); })]); }
/* v79: 애플워치 단축어로 누른 샷을 서버에서 받아 이 라운드에 넣음 */
function watchUrl() { var ai = S.ai || {}; var url = String(ai.url || def().ai.url).trim().replace(/\/+$/, ''); if (!/^https:\/\//i.test(url)) url = 'https://' + url.replace(/^\w+:\/\//, ''); return url; }
function watchHole(c, p, cur) {   /* 이 자리에서 가장 가까운 홀 (지금 홀·다음 홀을 조금 더 쳐 줌) */
  var o = S.osm[c.id], best = cur, bd = 1e9; if (!o) return cur;
  Object.keys(o.holes).forEach(function (n) { n = +n; var H = o.holes[n]; if (!H.line || n > c.holes) return; var line = H.line.concat(H.green ? [centroid(H.green)] : []), d = nearLine([p], line) - (n === cur ? 25 : n === cur + 1 ? 10 : 0); if (d < bd) { bd = d; best = n; } });
  return bd < 110 ? best : cur;
}
function watchMerge(list) {
  var r = S.cur; if (!r || !list || !list.length) return 0; var c = course(r.course), add = 0, t0 = r.id || 0, touched = {};
  list.sort(function (a, b) { return a.t - b.t; }).forEach(function (s) {
    S.wsince = Math.max(S.wsince || 0, s.t); if (s.t < t0 - 600000) return;
    var p = [s.lat, s.lon], n = watchHole(c, p, r.hole), H = r.holes[n] || (r.holes[n] = { shots: [] });
    if (H.shots.some(function (x) { return Math.abs(x.t - s.t) < 90000 && meters([x.lat, x.lng], p) < 15; })) return;   /* 폰으로도 누른 샷 */
    var gr = greenOf(c.id, n), left = gr ? yards(p, gr.c) : null, first = !H.shots.some(function (x) { return x.t < s.t; });
    var k = s.club && clubOf(s.club) ? clubOf(s.club) : (left != null && typeof clubFor === 'function' ? clubFor(first && parOf(c.id, n) > 3 ? 999 : left, !first) : null);
    H.shots.push({ club: k ? k.id : (S.bag[0] && S.bag[0].id), lat: p[0], lng: p[1], t: s.t, w: 1 }); touched[n] = 1; add++;
  });
  Object.keys(touched).forEach(function (n) { var sh = r.holes[n].shots; sh.sort(function (a, b) { return a.t - b.t; }); for (var i = 0; i < sh.length - 1; i++) if (sh[i].w || sh[i + 1].w || !sh[i].d) { sh[i].d = yards([sh[i].lat, sh[i].lng], [sh[i + 1].lat, sh[i + 1].lng]); delete sh[i].approx; } });
  save(); return add;
}
function watchPull(manual) {
  var ai = S.ai || {}; if (!S.cur || !ai.code || watchPull.busy || watchPull.off) return Promise.resolve(0);
  watchPull.busy = 1;
  return fetch(watchUrl(), { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Golf-Code': encodeURIComponent(String(ai.code).trim()) }, body: JSON.stringify({ op: 'wshots', since: S.wsince || 0 }) })
    .then(function (r) { return r.json().then(function (j) { if (!r.ok || !j.shots) { if (r.status === 501 || r.status === 400) watchPull.off = 1; throw new Error(j.error || ('서버 응답 ' + r.status)); } return j.shots; }); })
    .then(function (list) { watchPull.busy = 0; var n = watchMerge(list); if (n) { toast('⌚ 워치 샷 ' + n + '개 받음'); if (['play', 'hole'].indexOf(view) >= 0) go(view); } else if (manual) toast('새 워치 샷이 없습니다'); return n; })
    .catch(function (e) { watchPull.busy = 0; if (manual) toast('워치 샷을 못 받았습니다: ' + e.message); return 0; });
}
setInterval(function () { if (S.cur && document.visibilityState === 'visible') watchPull(false); }, 45000);
document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible' && S.cur) setTimeout(function () { watchPull(false); }, 1500); });
function askClaude(messages, o) {
  o = o || {}; var ai = S.ai || {};
  if (!ai.url) ai.url = def().ai.url;   /* 서버 주소는 앱에 들어 있음 */
  if (!ai.code) return Promise.reject(new Error('입장 코드가 비어 있습니다 — ☰ 메뉴 → 「설정」의 「Claude 연결」 칸에 입장 코드만 넣어 주세요'));
  var url = String(ai.url).trim().replace(/\/+$/, ''); if (!/^https:\/\//i.test(url)) url = 'https://' + url.replace(/^\w+:\/\//, '');
  var ac = window.AbortController ? new AbortController() : null, lim = o.quick ? 40000 : 100000, tm = ac ? setTimeout(function () { ac.abort(); }, lim) : null;   /* v67: Claude 대답이 너무 오래 없으면 멈추지 않고 알림 */
  return fetch(url, { method: 'POST', signal: ac ? ac.signal : undefined, headers: { 'Content-Type': 'application/json', 'X-Golf-Code': encodeURIComponent(String(ai.code).trim()) }, body: JSON.stringify({ messages: messages, system: o.system, quick: !!o.quick, max_tokens: o.max_tokens || 800 }) })
    .then(function (r) { return r; }, function (e) { if (tm) clearTimeout(tm); if (e && e.name === 'AbortError') throw new Error('Claude 대답이 ' + Math.round(lim / 1000) + '초 넘게 없습니다 — 인터넷을 확인하고 다시 눌러 주세요'); throw e; })
    .then(function (r) { return r.json().catch(function (e) { if (e && e.name === 'AbortError') throw new Error('Claude 대답이 ' + Math.round(lim / 1000) + '초 넘게 다 오지 않았습니다 — 다시 눌러 주세요'); return {}; }).then(function (j) {
      if (tm) clearTimeout(tm);
      if (r.ok && j.content) { var tx = j.content.map(function (c) { return c.text || ''; }).join(''); if (tx.trim()) return tx; throw new Error('Claude가 생각만 하다 글을 쓰기 전에 끝났습니다 (' + (j.stop_reason || '빈 답') + ') — 서버 코드를 판 4 이상으로 바꿔야 합니다'); }
      var m = j.error && (j.error.message || j.error) || ('서버 응답 ' + r.status);
      if (r.status === 401 && typeof j.error === 'string') m = '입장 코드가 맞지 않습니다 (Cloudflare의 CODES와 같은지 확인)';
      else if (/api.key|x-api-key|authentication/i.test(m) || (j.error && j.error.type === 'authentication_error')) m = 'API 키 문제: ' + m + ' (Cloudflare의 ANTHROPIC_API_KEY 확인)';
      throw new Error(m);
    }); }, function (e) { throw new Error('서버에 닿지 못했습니다 (' + (e && e.message || '인터넷·서버 주소 확인') + ')'); });
}

/* ---------- Claude 기능 ---------- */
/* 목사님 책(100·90·80타 깨기)의 원칙 — 거리는 책 숫자 그대로, 단위만 야드 */
var BOOK = [
  '너는 골프앱 「내 골프」의 코치다. 사용자는 평균 100타인 60대 한국인 골퍼다. 지금 어느 단계(100·90·80타 깨기)인지는 아래 [처방표]의 사용자 레벨을 따른다.',
  '답은 한국어로, 코스에서 휴대폰으로 읽기 쉽게 짧게(보통 3~6줄), 쉬운 말로. 꾸밈말 없이 바로 할 일을 말한다.',
  '거리는 모두 야드로 말한다. 책의 m 숫자는 환산하지 않고 단위만 야드로 바꿔 쓴다(예: 공 뒤 5cm 같은 몸 치수는 그대로).',
  '근거의 첫째는 아래 [처방표]의 맞는 처방 카드이고, 둘째는 사용자가 쓴 책 8권(단감 지음)이다: 「100타 깨기」「90타 깨기」「80타 깨기」「퍼팅 기본 완전 정복」「어프로치 기본 완전 정복」「트러블샷과 경사지 완전 정복」「미스샷 완전 정복」「구질 완전 정복」.',
  '[책 발췌]가 함께 오면 그 내용을 가장 먼저 근거로 삼고, 책에 있는 말과 숫자를 바꾸지 말고 쓴다. 답 끝에 한 줄로 출처를 밝힌다(예: 출처: 「90타 깨기」 5장). 발췌에 없는 것은 위 원칙과 일반 지식으로 답하되 책에 없는 내용임을 짧게 밝힌다.',
  '그린 주변: 고르는 순서는 퍼터 → 굴리기 → 띄우기 → 세우기. 굴릴 수 있으면 굴린다. 떨어질 곳은 그린 가장자리에서 1야드쯤 안쪽. 굴림 비율(날아감:굴러감) 샌드웨지 1:1, 피칭 1:2, 9번 1:3, 7번 1:4(평평한 그린, 오르막은 한 클럽 길게, 내리막은 짧게). 셋업: 체중 왼발 60~70%, 공은 오른발 쪽, 손은 공보다 앞, 그립 짧게, 손목 쓰지 말고 가슴으로, 7시 반 이하 작은 스윙. 목표는 홀 주변 2야드 원, 그 안에서도 홀 아래쪽(오르막 퍼트). 로브샷은 마지막 선택, 짧은 쪽이면 그린 가운데로 보내고 보기를 지킨다.',
  '라이: 짧은 잔디면 굴리기. 반쯤 잠기면 공을 조금 오른쪽, 단단히. 깊은 러프면 샌드웨지로 조금 크게, 덜 구른다. 맨땅이면 퍼터나 로프트 작은 클럽으로 굴리기. 프린지 바로 밖이면 퍼터를 먼저 생각.',
  '그린 옆 벙커: 공이 아니라 공 뒤 5cm 모래를 친다. 페이스를 먼저 열고 그립을 잡는다. 몸은 아주 조금 왼쪽, 공은 가운데에서 왼발 쪽, 체중 왼발 60%, 무릎 높이 유지, 피니시까지. 거리는 세기가 아니라 시계: 5~10야드 9시, 10~15야드 10시 반, 15~20야드 풀스윙에 가깝게. 박힌 공은 페이스를 열지 않고 가파르게 내리쳐 박는다(낮게 나와 많이 구름). 턱이 높으면 가장 낮은 쪽·그린 넓은 쪽으로 나오기, 홀 지나 3야드는 실패가 아니다. 언플레이어블: 1벌타 벙커 안 드롭, 또는 2벌타 깃대와 공을 잇는 선 뒤쪽 벙커 밖 드롭. 어드레스·연습 스윙에서 모래에 클럽이 닿으면 벌타.',
  '페어웨이 벙커: 공을 먼저 친다. 턱을 넘는 로프트부터, 한 클럽 길게 그립 짧게, 발은 살짝, 4분의 3 스윙.',
  '클럽 고르기(「80타 깨기」 4장): 가장 잘 맞은 샷이 아니라 평균 거리로. 앞핀이면 그린 가운데까지 거리로. 두 클럽 사이에서 망설이고 앞이 위험하면 긴 클럽을 부드럽게. 러프에서는 공이 덜 돌고 더 구른다(플라이어).',
  '90타 원칙: 파 하나가 더블보기 하나를 지운다. 트러블에서는 멀리가 아니라 다음 샷 쪽으로, 보기로 막는다. 보기 다음 홀에서 더블보기를 막는다.',
  '규칙 질문에는 확실한 것만 말하고, 애매하면 "최신 규칙(USGA)으로 확인하세요"라고 덧붙인다. 모르는 것은 지어내지 않는다.'
].join('\n');

function clubTable() {
  return S.bag.map(function (c) { var a = clubAvg(c.id), st = shotStats(c.id); return c.name + (c.loft ? '(' + c.loft + '°)' : '') + ' ' + (a ? '총 ' + a.d + '야드' : '모름') + (st.carry ? ' 캐리 ' + st.carry : (c.baseC ? ' 캐리 ' + c.baseC : '')); }).join(', ');
}
function holeContext() {
  if (!S.cur) return '지금 라운드 중이 아님.';
  var r = S.cur, n = r.hole, c = course(r.course), gr = greenOf(c.id, n), d = greenDist(gr, here()), H = r.holes[n];
  return course(r.course).name + ' ' + n + '번 홀 파' + parOf(c.id, n) + (hcpOf(c.id, n) ? ' (핸디캡 ' + hcpOf(c.id, n) + ' — 1이 가장 어려운 홀)' : '') + (d ? ', 그린 중간까지 ' + d.c + '야드' + (d.f != null ? ' (앞 ' + d.f + ', 뒤 ' + d.b + ')' : '') : '') +
    ', 이번 홀 친 샷 ' + H.shots.length + '개' + (H.shots.length ? ' (' + H.shots.map(function (x) { return clubName(x.club) + (x.d ? ' ' + x.d : ''); }).join(', ') + ')' : '') + '.' + (histText(c.id, n) ? ' 이 홀 ' + histText(c.id, n) + '.' : '');
}

/* 말로 입력 — 정해진 말을 못 알아들으면 Claude에게 */
function aiParseVoice(t) {
  $('#vbox').innerHTML = '<div class="voice">“' + esc(t) + '” — Claude에게 물어보는 중…</div>';
  askClaude([{ role: 'user', content: '이 홀은 파' + E.par + '이다. 골퍼가 홀을 마치고 한 말: "' + t + '"\n이 말을 기록으로 바꿔 JSON만 답하라. 형식 {"score":숫자|null,"putts":숫자|null,"pen":숫자|null,"tee":"L"|"R"|"F"|null}. score는 그 홀 총 타수(파=' + E.par + ', 보기=' + (E.par + 1) + ', 더블=' + (E.par + 2) + ', 버디=' + (E.par - 1) + '). putts는 퍼트 수, pen은 벌타 수, tee는 티샷 방향(왼쪽 L, 오른쪽 R, 페어웨이 F). 말에 없는 값은 null.' }], { quick: true, max_tokens: 120 })
    .then(function (txt) {
      var m = txt.match(/\{[\s\S]*\}/), j = m ? JSON.parse(m[0]) : {}, o = {};
      ['score', 'putts', 'pen'].forEach(function (k) { if (typeof j[k] === 'number' && j[k] >= 0 && j[k] < 20) o[k] = Math.round(j[k]); });
      if (/^[LRF]$/.test(j.tee || '')) o.tee = j.tee;
      if (!S.cur || view !== 'end') return;
      applyVoice(t, o);
    })
    .catch(function (e) { if ($('#vbox')) $('#vbox').innerHTML = '<div class="voice">“' + esc(t) + '” — 알아듣지 못했어요. 다시 말씀하시거나 버튼으로 넣어 주세요. <small>(' + esc(e.message) + ')</small></div>'; });
}

/* 라운드 뒤 1분 */
function summaryBox(r) {
  var h = '<div class="card" style="margin-top:10px"><div class="row" style="justify-content:space-between"><b>라운드 뒤 1분</b><span class="muted">Claude · 「90타 깨기」 부록 E</span></div>';
  if (r.summary) h += '<div style="white-space:pre-line;font-size:14px;line-height:1.6;margin-top:8px">' + esc(r.summary) + '</div>';
  h += '<button class="btn full" id="sumBtn" style="margin-top:10px">' + (r.summary ? '다시 정리하기' : 'Claude에게 정리 받기') + '</button><div class="muted" id="sumOut" style="margin-top:6px"></div></div>';
  return h;
}
function bindSummary(r) {
  var b = $('#sumBtn'); if (!b) return;
  b.onclick = function () {
    var c = course(r.course), holes = [];
    for (var n = 1; n <= c.holes; n++) { var H = r.holes[n]; if (H && H.done) holes.push({ 홀: n, 파: H.par, 타수: H.score, 퍼트: H.putts, 벌타: H.pen, 티샷: H.tee || '', 첫퍼트: H.first || '', 샷: (H.shots || []).map(function (x) { return clubName(x.club) + (x.c ? ' 캐리 ' + x.c : '') + (x.d ? ' ' + x.d + '야드' + (x.approx ? '(대략)' : '') : ''); }) }); }
    var s = roundSum(r);
    $('#sumOut').textContent = 'Claude가 정리하는 중… (10초쯤)';
    b.disabled = true;
    askClaude([{ role: 'user', content: '오늘 라운드 기록(' + c.name + ', ' + s.played + '홀, ' + s.score + '타, 파 ' + s.pars + '·보기 ' + s.bog + '·더블 이상 ' + s.dbl + ', 퍼트 ' + s.putts + ', 벌타 ' + s.pen + '):\n' + JSON.stringify(holes) + '\n내 클럽 평균 거리: ' + clubTable() + '\n\n「90타 깨기」 부록 E의 "라운드 뒤 1분"처럼 아래 네 줄로만 답하라. 각 줄은 한두 문장.\n오늘의 미스: \n네모가 시작된 곳: (더블보기 이상 홀들을 거꾸로 따라가 어느 샷에서 한 타가 더해졌는지 — 티샷·어프로치·그린 주변·퍼팅·벌타 중 가장 많은 곳과 홀 번호)\n잘한 것 하나: \n다음 연습 하나: (「90타 깨기」 몇 장인지와 할 일)' }], { system: BOOK, max_tokens: 600 })
      .then(function (t) { r.summary = t.trim(); save(); card(); })
      .catch(function (e) { b.disabled = false; $('#sumOut').textContent = '정리하지 못했습니다: ' + e.message; });
  };
}

/* 코치 탭 — 그린 주변 · 트러블 · 규칙 · 책 질문 */
var chat = [];
function coach() {
  var h = '<div class="head"><div class="grow"><div class="sub">Claude · 목사님 책의 원칙으로 답함</div><h1>코치에게 묻기</h1></div></div>';
  h += '<div class="card muted" style="font-size:15px">' + esc(holeContext()) + '</div>';
  if (coachPin) h += '<div class="voice row" style="justify-content:space-between"><span>📖 ' + esc(coachPin.t) + ' 에 대해 묻는 중</span><button class="btn sm" id="unpin" style="height:32px">풀기</button></div>';
  if (!coachSt && !chat.length) coachSt = '1 티샷';
  h += '<div id="cq">' + coachQuestions() + '</div>';
  h += '<div id="msgs">' + chat.map(function (m) { return m.role === 'user' ? '<div style="text-align:right;margin:8px 0"><span style="display:inline-block;background:#E7F0EA;color:#1E5A3A;border-radius:14px 14px 4px 14px;padding:8px 12px;max-width:85%;text-align:left">' + esc(m.content) + '</span></div>' : '<div style="margin:8px 0"><span style="display:inline-block;background:#fff;border:1px solid #E2E6E0;border-radius:14px 14px 14px 4px;padding:9px 12px;max-width:92%;white-space:pre-line;line-height:1.6">' + esc(m.content) + '</span>' + (m.src && m.src.length ? '<div class="srcs">' + m.src.map(function (x) { return '<button class="srcb" data-src="' + x.id + ':' + x.n + '">📖 ' + esc(x.t) + '</button>'; }).join('') + '</div>' : '') + '</div>'; }).join('') + '</div>';
  h += '<div id="coachOut" class="muted"></div>';
  if (chat.length && chat[chat.length - 1].role === 'assistant') h += '<div class="lbl">이어서 묻기</div>' + coachFollow();
  h += '<div class="row" style="margin-top:10px"><input id="q" class="grow" style="height:48px;border:1px solid #C9D2CB;border-radius:24px;padding:0 16px;font-size:16px;min-width:0" placeholder="상황을 말하거나 위에서 고르세요" aria-label="코치에게 물을 말"><button class="btn pri" id="qmic" aria-label="말로 묻기" style="width:48px;padding:0;border-radius:24px">🎤</button><button class="btn pri" id="qsend">묻기</button></div>';
  if (chat.length) h += '<button class="btn sm" id="qclear" style="margin-top:10px">대화 지우기</button>';
  h += '<p class="muted">메모: 라운드 중이면 지금 홀 거리와 친 샷, 내 클럽 거리를 함께 보냅니다. 답은 참고용입니다.</p>';
  $('#app').innerHTML = h;
  function bindEx() {
    document.querySelectorAll('[data-ex]').forEach(function (b) { b.onclick = function () { $('#q').value = b.dataset.ex; if (b.dataset.send) sendCoach(); else { $('#q').focus(); $('#q').scrollIntoView({ block: 'center' }); } }; });
    document.querySelectorAll('[data-cst]').forEach(function (b) { b.onclick = function () { coachSt = coachSt === b.dataset.cst ? '' : b.dataset.cst; $('#cq').innerHTML = coachQuestions(); bindEx(); }; });
  }
  bindEx();
  if (!RX) loadRx().then(function () { if (view === 'coach' && $('#cq')) { $('#cq').innerHTML = coachQuestions(); bindEx(); } }).catch(function () {});
  $('#qsend').onclick = sendCoach;
  $('#q').onkeydown = function (e) { if (e.key === 'Enter') sendCoach(); };
  $('#qmic').onclick = function () {
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { toast('자판의 🎤(받아쓰기)를 눌러 말씀해 주세요'); $('#q').focus(); return; }
    var rec = new SR(); rec.lang = 'ko-KR'; $('#coachOut').textContent = '듣고 있어요…';
    rec.onresult = function (e) { $('#q').value = e.results[0][0].transcript; $('#coachOut').textContent = ''; sendCoach(); };
    rec.onerror = function () { $('#coachOut').textContent = ''; toast('자판의 🎤(받아쓰기)를 눌러 말씀해 주세요'); $('#q').focus(); };
    try { rec.start(); } catch (e) { $('#q').focus(); }
  };
  if ($('#qclear')) $('#qclear').onclick = function () { chat = []; coach(); };
  if ($('#unpin')) $('#unpin').onclick = function () { coachPin = null; coach(); };
  document.querySelectorAll('[data-src]').forEach(function (b) { b.onclick = function () { var a = b.dataset.src.split(':'); openChapter(a[0], +a[1]); }; });
  window.scrollTo(0, document.body.scrollHeight);
}
function sendCoach() {
  var q = ($('#q').value || '').trim(); if (!q) { $('#q').focus(); return; }
  chat.push({ role: 'user', content: q }); coachSt = ''; coach(); $('#coachOut').textContent = '책에서 찾는 중…';
  var prev = chat.filter(function (m) { return m.role === 'user'; }).slice(-2).map(function (m) { return m.content; }).join(' ');
  var src = [];
  loadRx().catch(function () {}).then(function () { return bookContext(prev + (coachPin ? ' ' + coachPin.t : ''), coachPin); }).catch(function () { return { text: '', src: [] }; }).then(function (bc) {
    src = bc.src; if ($('#coachOut')) $('#coachOut').textContent = 'Claude가 생각하는 중…';
    var msgs = chat.slice(-8).map(function (m, i, a) { return (i === a.length - 1) ? { role: 'user', content: '[지금 상황] ' + holeContext() + '\n[내 클럽 평균 거리] ' + clubTable() + (coachPin ? '\n[지금 읽는 장] ' + coachPin.t : '') + '\n\n' + m.content } : { role: m.role, content: m.content }; });
    return askClaude(msgs, { system: BOOK + rxSystem(prev) + (bc.text ? '\n\n[책 발췌 — 거리는 이미 야드로 바꿔 둠]\n' + bc.text : ''), max_tokens: 600 });
  })
    .then(function (t) { chat.push({ role: 'assistant', content: t.trim(), src: src }); if (view === 'coach') coach(); })
    .catch(function (e) { chat.pop(); if (view === 'coach') { coach(); $('#q').value = q; $('#coachOut').textContent = '답을 받지 못했습니다: ' + e.message; } });
}

/* ---------- 시작 ---------- */
addMyCourses();
COURSES.forEach(function (c) { if (c.addr) c.c0 = c.c.slice(); });
/* v76: 판 73~75가 잘못 치워 둔 공략을 되돌림 (주소로 확인한 골프장 것만 빼고) */
if (window.BUILT) COURSES.forEach(function (c) { if (BUILT[c.id]) { c.c = BUILT[c.id].c; try { builtOSM(c); } catch (e) { console.error(e); } } });   /* v77 */
if (S.plansOld) { var back = 0; COURSES.forEach(function (c) { var o = S.plansOld[c.id]; if (!c.addr && o) { S.plans = S.plans || {}; var cur = S.plans[c.id] = S.plans[c.id] || {}; Object.keys(o).forEach(function (n) { if (!cur[n]) { cur[n] = o[n]; back++; } }); delete S.plansOld[c.id]; } }); if (back) save(); }   /* v74: 주소로 찾아 둔 자리 */
if (navigator.storage && navigator.storage.persist) {
  navigator.storage.persisted().then(function (y) { return y || navigator.storage.persist(); }).then(function (y) { if (S.persist !== !!y) { S.persist = !!y; save(); } }).catch(function () {});
}
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(function () {});
idbBoot();
/* 아이폰 사파리로 열면: 홈 화면 아이콘과 저장이 따로라는 것을 알림 (v61) */
if (/iPhone|iPad|iPod/.test(navigator.userAgent) && !navigator.standalone && !sessionStorage.getItem('safNote')) {
  var sn = document.createElement('div'); sn.id = 'safNote';
  sn.style.cssText = 'position:fixed;left:8px;right:8px;top:8px;z-index:4000;background:#FFF4D6;border:2px solid #E0A800;border-radius:12px;padding:10px 12px;font-size:16px;font-weight:700;line-height:1.4;color:#3A2A00';
  sn.innerHTML = '사파리로 열었습니다. 기록·거리표·입장 코드는 <u>홈 화면 골프 아이콘</u> 쪽에 따로 저장됩니다. 홈 화면 아이콘으로 여세요.<br><button class="btn sm" id="safX" style="margin-top:6px">알겠습니다</button>';
  document.body.appendChild(sn); document.getElementById('safX').onclick = function () { sessionStorage.setItem('safNote', '1'); sn.remove(); };
}
go(S.cur ? 'play' : 'cmap');   /* 첫 화면 = 코스 전체 보기, 라운드 중이면 스코어 화면 (2026-12-18) */

/* ---------- v82: 서버 자동 백업 ----------
   기록(스코어·샷·클럽 거리·공략·설정)이 바뀌면 서버의 한 곳에 저절로 덮어씀. 입장 코드는 보내는 기록에 넣지 않음.
   폰 저장이 비워져도 입장 코드를 넣으면 서버에 더 많은 기록이 있는지 보고 되살릴지 물음. */
var cloud = { busy: 0, tm: null, last: '', force: false, checked: false, asking: false, st: {} };
try { cloud.st = JSON.parse(localStorage.getItem('golf-cloud') || '{}') || {}; } catch (e) {}
var BORN = (function () { var b = 0; try { b = +localStorage.getItem('golf-born') || 0; if (!b) { b = Date.now(); localStorage.setItem('golf-born', String(b)); } } catch (e) {} return b; })(), BORN2 = 0;
try { IDB.get('golf.born').then(function (v) { if (v) BORN2 = +v; else { BORN2 = Date.now(); IDB.put('golf.born', BORN2).catch(function () {}); } }).catch(function () {}); } catch (e) {}
function whenTxt(t) { if (!t) return '모름'; var d = new Date(t); return (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + d.getHours() + ':' + String(d.getMinutes()).padStart(2, '0'); }
function bornLine() { return whenTxt(BORN) + (BORN2 && Math.abs(BORN2 - BORN) > 120000 ? ' (큰 저장소는 ' + whenTxt(BORN2) + ')' : ''); }
function cloudSt(o) { for (var k in o) cloud.st[k] = o[k]; try { localStorage.setItem('golf-cloud', JSON.stringify(cloud.st)); } catch (e) {} cloudDraw(); }
function cloudCount(d) {
  var b = (d.bag || []).filter(function (k) { return k.base || k.baseC; }).length, p = 0, h = 0, c, n;
  for (c in d.plans || {}) for (n in d.plans[c] || {}) if (d.plans[c][n] && (d.plans[c][n].d || d.plans[c][n].t)) p++;
  if (d.cur && d.cur.holes) for (n in d.cur.holes) { var H = d.cur.holes[n]; if (H && ((H.shots && H.shots.length) || Object.keys(H).length > 1)) h++; }
  return { r: (d.rounds || []).length, b: b, p: p, h: h };
}
function cloudScore(d) { var c = cloudCount(d); return c.r * 100 + c.h * 5 + c.b + c.p + (d.shape ? 1 : 0); }
function cloudSum(c) { return '라운드 ' + c.r + '개' + (c.h ? ' · 치는 중 ' + c.h + '홀' : '') + ' · 클럽 거리 ' + c.b + '개 · 공략 ' + c.p + '홀'; }
function cloudPack() { var copy = JSON.parse(JSON.stringify(S)); if (copy.ai) copy.ai.code = ''; for (var id in copy.osm || {}) if (copy.osm[id] && copy.osm[id].src && copy.osm[id].src.g === 77) delete copy.osm[id]; /* 앱 안에 든 홀 자리는 빼고(되살릴 때 다시 만듦) */ return JSON.stringify(copy); }
function cloudKey(txt) { return txt.replace(/"savedAt":\d+,?/, ''); }
function cloudCall(o) { var ai = S.ai || {};
  return fetch(watchUrl(), { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Golf-Code': encodeURIComponent(String(ai.code || '').trim()) }, body: JSON.stringify(o) })
    .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) { var e = new Error(r.status === 400 && !j.kind ? '서버 코드를 판 7로 바꿔야 합니다' : r.status === 401 ? '입장 코드가 맞지 않습니다' : (j.error || ('서버 응답 ' + r.status))); e.status = r.status; throw e; } return j; }); }); }
function cloudOn() { return typeof cloud !== 'undefined' && cloud && !S.cloudOff && S.ai && S.ai.code && save.ready; }
function cloudQueue(now) { /* 이미 예약돼 있으면 그대로 둠(저장이 잦아도 미뤄지지 않게) */
  if (typeof cloud === 'undefined' || !cloud || S.cloudOff || !S.ai || !S.ai.code) return; if (now) { clearTimeout(cloud.tm); cloud.tm = null; } if (cloud.tm) return;
  cloud.tm = setTimeout(function () { cloud.tm = null; cloudPush(); }, now || !cloud.checked ? 3000 : 15000); }
function cloudLine() {
  var ai = S.ai || {}, st = cloud.st || {};
  if (S.cloudOff) return '<span class="muted">꺼져 있습니다</span>';
  if (!ai.code) return '<span class="muted">입장 코드를 넣으면 저절로 켜집니다</span>';
  if (st.err) return '<span style="color:#B4461B">저장 안 됨 — ' + esc(st.err) + '</span>' + (st.at ? ' <span class="muted">(마지막 ' + whenTxt(st.at) + ')</span>' : '');
  return st.at ? '<b style="color:#1E5A3A">마지막 저장 ' + whenTxt(st.at) + ' ✓</b>' : '<span class="muted">곧 처음 저장합니다</span>';
}
function cloudDraw() { var e = document.getElementById('cldS'); if (e) e.innerHTML = cloudLine(); }
function cloudPush() {
  if (!cloudOn()) { if (typeof cloud !== 'undefined' && cloud && !save.ready) cloudQueue(true); return; }
  if (cloud.busy || cloud.asking) return;
  if (!cloud.checked) return cloudCheck();
  var txt = cloudPack(), key = cloudKey(txt); if (key === cloud.last) return;
  cloud.busy = 1;
  cloudCall({ op: 'bkput', data: txt, score: cloudScore(S), sum: cloudSum(cloudCount(S)), force: cloud.force || undefined })
    .then(function (j) { cloud.busy = 0; if (j.ok) { cloud.last = key; cloud.force = false; cloudSt({ at: j.at, err: '' }); if (cloudKey(cloudPack()) !== key) cloudQueue(); } else if (j.kept) cloudAsk(j.server); })
    .catch(function (e) { cloud.busy = 0; cloudSt({ err: e.message }); });
}
function cloudCheck() {
  cloud.busy = 1;
  cloudCall({ op: 'bkinfo' }).then(function (j) { cloud.busy = 0;
    if (j.now && j.now.score > cloudScore(S)) return cloudAsk(j.now);
    cloud.checked = true; cloudPush(); })
    .catch(function (e) { cloud.busy = 0; cloudSt({ err: e.message }); });
}
function cloudAsk(m) { /* 서버 기록이 이 폰보다 많을 때만 물음 */
  if (cloud.asking) return; cloud.asking = true;
  var yes = confirm('서버에 이 폰보다 많은 기록이 있습니다.\n\n서버: ' + (m.sum || '') + ' (' + whenTxt(m.at) + ' 저장)\n이 폰: ' + cloudSum(cloudCount(S)) + '\n\n서버 기록으로 되살릴까요?\n\n「취소」를 누르면 이 폰의 기록을 서버에 저장합니다. (서버의 지금 것은 「직전 것」으로 남습니다)');
  cloud.asking = false;
  if (yes) return cloudRestore(false);
  cloud.checked = true; cloud.force = true; cloudPush();
}
function cloudRestore(prev) {
  toast('서버에서 기록을 받는 중…');
  return cloudCall({ op: 'bkget', prev: prev || undefined }).then(function (j) {
    var d = JSON.parse(j.data); if (!d || !d.rounds) throw new Error('받은 기록이 이상합니다');
    var keepAi = S.ai; S = Object.assign(def(), d); S.ai = keepAi; if (!S.range) S.range = {};
    S.savedAt = Date.now();   /* 되살린 것이 폰의 지금 저장본보다 오래돼 보여 도로 밀려나지 않게 — 아래에서 저장이 일어나기 전에 */
    if (!S.bag) S.bag = BAG0.map(function (x) { return { id: x[0], name: x[0], kind: x[1], loft: x[2], base: null, baseC: null }; });
    if (window.BUILT) COURSES.forEach(function (c) { if (BUILT[c.id]) { try { builtOSM(c); } catch (e) {} } });
    S.savedAt = Date.now(); cloud.checked = true; cloud.force = false; cloud.last = cloudKey(cloudPack()); save(); cloudSt({ at: (j.meta && j.meta.at) || Date.now(), err: '' });
    toast('서버 기록으로 되살렸습니다'); go(view === 'clubs' ? 'clubs' : (S.cur ? 'play' : 'home')); })
    .catch(function (e) { toast('되살리지 못했습니다: ' + e.message); cloudSt({ err: e.message }); });
}
function cloudPick() { /* 설정의 「서버 기록으로 되살리기」 */
  if (!(S.ai && S.ai.code)) { toast('먼저 입장 코드를 넣어 주세요'); return; }
  cloudCall({ op: 'bkinfo' }).then(function (j) {
    if (!j.now && !j.prev) { toast('서버에 저장된 기록이 아직 없습니다'); return; }
    if (j.now && confirm('서버의 지금 기록으로 바꿀까요?\n\n서버: ' + (j.now.sum || '') + ' (' + whenTxt(j.now.at) + ' 저장)\n이 폰: ' + cloudSum(cloudCount(S)) + '\n\n(이 폰의 지금 기록은 사라집니다)')) return cloudRestore(false);
    if (j.prev && confirm('그러면 서버의 「직전 것」으로 바꿀까요?\n\n직전 것: ' + (j.prev.sum || '') + ' (' + whenTxt(j.prev.at) + ' 저장)')) return cloudRestore(true);
  }).catch(function (e) { toast('서버에 물어보지 못했습니다: ' + e.message); });
}
setTimeout(function () { try { cloudQueue(); } catch (e) {} }, 4000);
document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') { try { cloudQueue(); } catch (e) {} } });
