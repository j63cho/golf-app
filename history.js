/* 내 골프 — 홀마다 실수 기록 (2026-12-15)
   몇 개 코스만 반복해서 치니, "이 홀, 이 자리에서 늘 잃는다"를 쌓아 두고 다음에 그 홀에 서면 알려 준다. */

var MISS = [
  ['ob', 'OB'], ['water', '물'], ['bunker', '벙커'], ['tree', '나무·숲'],
  ['rough', '깊은 러프'], ['left', '왼쪽 미스'], ['right', '오른쪽 미스'], ['short', '짧음'],
  ['long', '김'], ['fat', '뒤땅·탑'], ['chip', '어프로치 실수'], ['putt3', '3퍼트']
];
function missName(k) { for (var i = 0; i < MISS.length; i++) if (MISS[i][0] === k) return MISS[i][1]; return k; }

/* 실수 자리: 그 샷 다음 샷을 친 곳(=공이 간 곳). 마지막 샷이면 없음 */
function missPt(H, m) {
  if (m.t === 'putt3') return null;
  var sh = H.shots || [], s = m.s != null ? m.s : 0, nx = sh[s + 1];
  return nx ? [nx.lat, nx.lng] : null;
}

/* 한 홀의 지난 기록: 라운드 수·평균 오버·실수 횟수·자리 */
function holeHist(cid, n, skipId) {
  var o = { n: 0, over: 0, miss: {}, pts: [], pen: 0, p3: 0, putts: 0 };
  S.rounds.forEach(function (r) {
    if (r.course !== cid || r.id === skipId) return;
    var H = r.holes[n]; if (!H || !H.done) return;
    o.n++; o.par = H.par || o.par; o.over += H.score - (H.par || parOf(cid, n)); o.pen += H.pen || 0; o.putts += H.putts || 0; if ((H.putts || 0) >= 3) o.p3++;
    var seen = {};
    (H.miss || []).forEach(function (m) {
      if (!seen[m.t]) { o.miss[m.t] = (o.miss[m.t] || 0) + 1; seen[m.t] = 1; }
      var p = missPt(H, m); if (p) o.pts.push({ p: p, t: m.t, d: r.date });
    });
  });
  if (o.n) o.avg = o.over / o.n;
  o.top = Object.keys(o.miss).sort(function (a, b) { return o.miss[b] - o.miss[a]; });
  return o;
}
function avgWord(a) { /* 파보다 몇 타: 0 → 파, +1.0 → 파보다 1.0타 많음(보기) */
  var r = Math.round(a * 10) / 10, nm = { '-1': '버디', 0: '파', 1: '보기', 2: '더블보기', 3: '트리플' }[Math.round(r)] || '';
  if (r === 0) return '파';
  return (r > 0 ? '파+' : '파') + r.toFixed(1) + (nm ? '(' + nm + (Math.abs(r - Math.round(r)) >= 0.05 ? '쯤' : '') + ')' : '');
}
function histLine(cid, n) {
  var h = holeHist(cid, n, S.cur && S.cur.id);
  if (!h.n) return '';
  var t = '이 홀 지난 ' + h.n + '번: 평균 <b class="num">' + avgWord(h.avg) + '</b>';
  if (h.top.length) t += ' · ' + h.top.slice(0, 2).map(function (k) { return '<b>' + missName(k) + '</b> ' + h.miss[k] + '번'; }).join(', ');
  else if (h.p3) t += ' · 3퍼트 ' + h.p3 + '번';
  return '<div class="hist' + (h.avg >= 2 || (h.top.length && h.miss[h.top[0]] >= 2) ? ' warn' : '') + '">⚠ ' + t + '</div>';
}
/* 지도에 지난 실수 자리 표시 */
function histMarkers(cid, n, layers) {
  if (!window.L || !layers) return;
  var g = []; /* 가까운 자리(20m 안)는 하나로 묶어 "물 2 · 오른쪽 1" */
  holeHist(cid, n, S.cur && S.cur.id).pts.forEach(function (x) {
    var hit = null; g.forEach(function (q) { if (!hit && meters(q.p, x.p) < 20) hit = q; });
    if (!hit) { hit = { p: x.p, c: {} }; g.push(hit); } hit.c[x.t] = (hit.c[x.t] || 0) + 1;
  });
  g.forEach(function (q) {
    var lab = Object.keys(q.c).map(function (k) { return missName(k) + (q.c[k] > 1 ? ' ' + q.c[k] : ''); }).join(' · ');
    L.marker(q.p, { interactive: false, keyboard: false, icon: L.divIcon({ className: 'missm', html: '<em><i>✕</i><span>' + lab + '</span></em>', iconSize: null }) }).addTo(layers);
  });
}
/* Claude 공략에 넘길 한 줄 */
function histText(cid, n) {
  var h = holeHist(cid, n, S.cur && S.cur.id); if (!h.n) return '';
  return '지난 ' + h.n + '번 평균 ' + (h.avg > 0 ? '+' : '') + h.avg.toFixed(1) + (h.top.length ? ', 잦은 실수: ' + h.top.slice(0, 3).map(function (k) { return missName(k) + ' ' + h.miss[k] + '번'; }).join(', ') : '') + (h.pen ? ', 벌타 합 ' + h.pen : '');
}

/* 홀 마침 화면: 실수 고르기 */
function missPicker(E, nShots) {
  var on = {}; (E.miss || []).forEach(function (m) { on[m.t] = m; });
  var h = '<div class="lbl">이 홀에서 잃은 것 <small>· 여러 개 고를 수 있음 · 다음에 이 홀에서 알려 줌</small></div><div class="grid g4 misspick">' +
    MISS.map(function (m) { return '<button class="chip' + (on[m[0]] ? ' solid on' : '') + '" data-miss="' + m[0] + '" style="min-height:42px;font-size:14px">' + m[1] + '</button>'; }).join('') + '</div>';
  var need = (E.miss || []).filter(function (m) { return m.t !== 'putt3'; });
  if (need.length && nShots > 1) {
    h += need.map(function (m) {
      return '<div class="row missrow"><span class="muted" style="flex:none;width:92px">' + missName(m.t) + ' — 몇 번째 샷</span><div class="row" style="flex-wrap:wrap;gap:4px">' +
        Array.apply(null, { length: nShots }).map(function (_, i) { return '<button class="chip num' + ((m.s || 0) === i ? ' solid on' : '') + '" data-mshot="' + m.t + ':' + i + '" style="min-height:36px;min-width:40px;padding:0 6px">' + (i + 1) + '</button>'; }).join('') + '</div></div>';
    }).join('');
  }
  return h;
}
function bindMissPicker(E, redraw) {
  document.querySelectorAll('[data-miss]').forEach(function (b) {
    b.onclick = function () {
      var k = b.dataset.miss; E.miss = E.miss || [];
      var i = E.miss.map(function (m) { return m.t; }).indexOf(k);
      if (i >= 0) E.miss.splice(i, 1); else E.miss.push({ t: k, s: 0 });
      redraw();
    };
  });
  document.querySelectorAll('[data-mshot]').forEach(function (b) {
    b.onclick = function () { var a = b.dataset.mshot.split(':'); (E.miss || []).forEach(function (m) { if (m.t === a[0]) m.s = +a[1]; }); redraw(); };
  });
}

/* 분석 화면: 코스별 감점 홀 */
var histCourse = null;
function courseHistCard() {
  var cs = {}; S.rounds.forEach(function (r) { cs[r.course] = (cs[r.course] || 0) + 1; });
  var ids = Object.keys(cs); if (!ids.length) return '<div class="card muted">라운드를 마치면 「코스별 감점 홀」이 나옵니다. 홀을 마칠 때 「이 홀에서 잃은 것」을 고르면 더 자세해집니다.</div>';
  ids.sort(function (a, b) { return cs[b] - cs[a]; });
  if (!histCourse || ids.indexOf(histCourse) < 0) histCourse = ids[0];
  var c = course(histCourse), rows = [];
  for (var n = 1; n <= c.holes; n++) { var h = holeHist(c.id, n); if (h.n) rows.push({ n: n, h: h }); }
  rows.sort(function (a, b) { return b.h.avg - a.h.avg; });
  var out = '<div class="card"><div class="row" style="justify-content:space-between"><b>코스별 감점 홀</b><span class="muted">평균 오버가 큰 홀부터</span></div>';
  if (ids.length > 1) out += '<div class="row" style="flex-wrap:wrap;gap:6px;margin:8px 0">' + ids.map(function (id) { return '<button class="chip' + (id === histCourse ? ' solid on' : '') + '" data-hc="' + id + '" style="min-height:36px;font-size:15px;padding:0 10px">' + esc(course(id).name) + ' ' + cs[id] + '</button>'; }).join('') + '</div>';
  out += '<table class="t" style="margin-top:6px"><tr><th>홀</th><th>평균</th><th style="text-align:left">잦은 실수</th></tr>' +
    rows.slice(0, 6).map(function (x) {
      var h = x.h, m = h.top.slice(0, 2).map(function (k) { return missName(k) + ' ' + h.miss[k]; }).join(' · ') || (h.p3 ? '3퍼트 ' + h.p3 : (h.pen ? '벌타 ' + h.pen : '-'));
      return '<tr' + (h.avg >= 2 ? ' class="hot"' : '') + '><td class="num"><b>' + x.n + '</b> <small>파' + (h.par || parOf(c.id, x.n)) + '</small></td><td class="num"><b>' + (h.avg > 0 ? '+' : '') + h.avg.toFixed(1) + '</b><small> /' + h.n + '번</small></td><td style="text-align:left">' + m + '</td></tr>';
    }).join('') + '</table>';
  out += '<p class="muted" style="margin:6px 0 0">' + esc(c.name) + ' ' + cs[histCourse] + '라운드. 이 홀에 서면 홀 화면에 지난 기록과 실수 자리(✕)가 나옵니다.</p></div>';
  return out;
}
function bindCourseHist() { document.querySelectorAll('[data-hc]').forEach(function (b) { b.onclick = function () { histCourse = b.dataset.hc; stats(); }; }); }
