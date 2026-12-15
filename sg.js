/* 내 골프 — 스트로크 게인드 (2026-12-15)
   기준: PGA 투어 평균 선수의 "홀아웃까지 평균 타수" (브로디 교수 방식, 어림값).
   샷마다 = (치기 전 기대 타수) − (친 뒤 기대 타수) − 1. 플러스면 기준보다 잘한 것, 마이너스면 잃은 것.
   투어 기준이라 100타 골퍼는 모두 마이너스로 나온다 — 중요한 것은 "어디서 가장 많이 잃나". */

var SGT = {
  /* 그린 (피트) */
  green: [[1, 1.0], [2, 1.01], [3, 1.04], [4, 1.13], [5, 1.23], [6, 1.34], [7, 1.42], [8, 1.5], [9, 1.56], [10, 1.61], [15, 1.78], [20, 1.87], [30, 1.98], [40, 2.06], [50, 2.14], [60, 2.21], [90, 2.4]],
  /* 티 (야드) */
  tee: [[100, 2.92], [120, 2.99], [140, 2.97], [160, 2.99], [180, 3.05], [200, 3.12], [220, 3.17], [240, 3.25], [260, 3.45], [280, 3.65], [300, 3.71], [320, 3.79], [340, 3.86], [360, 3.92], [380, 3.96], [400, 3.99], [420, 4.02], [440, 4.08], [460, 4.17], [480, 4.28], [500, 4.41], [520, 4.54], [540, 4.65], [560, 4.74], [580, 4.79], [600, 4.82]],
  /* 페어웨이 (야드) */
  fw: [[0, 2.15], [10, 2.18], [20, 2.4], [40, 2.6], [60, 2.7], [80, 2.75], [100, 2.8], [120, 2.85], [140, 2.91], [160, 2.98], [180, 3.08], [200, 3.19], [220, 3.32], [240, 3.45], [260, 3.58], [280, 3.69], [300, 3.78], [350, 4.0], [400, 4.2], [500, 4.6]],
  /* 러프 (야드) */
  rough: [[0, 2.3], [10, 2.35], [20, 2.59], [40, 2.78], [60, 2.91], [80, 2.96], [100, 3.02], [120, 3.08], [140, 3.15], [160, 3.23], [180, 3.31], [200, 3.42], [220, 3.53], [240, 3.64], [260, 3.74], [280, 3.83], [300, 3.9], [350, 4.1], [400, 4.3], [500, 4.7]]
};
function sgE(lie, d) {
  var t = SGT[lie]; if (d <= t[0][0]) return t[0][1];
  for (var i = 1; i < t.length; i++) if (d <= t[i][0]) { var a = t[i - 1], b = t[i]; return a[1] + (b[1] - a[1]) * (d - a[0]) / (b[0] - a[0]); }
  var l = t[t.length - 1], m = t[t.length - 2]; return l[1] + (l[1] - m[1]) / (l[0] - m[0]) * (d - l[0]);
}
var SG_FT = { S: 6, M: 20, L: 40 };            /* 첫 퍼트: 가까움(3야드 안)·중간·멂 → 피트 */
var SG_CAT = [
  { k: 'tee', t: '티샷', sub: '파4·파5 첫 샷', st: '1 티샷', ch: '「90타 깨기」 3장' },
  { k: 'app', t: '어프로치', sub: '30야드 넘는 샷 · 파3 티샷', st: '2 세컨샷', ch: '「80타 깨기」 4장' },
  { k: 'sg', t: '숏게임', sub: '그린 밖 30야드 안', st: '3 온그린샷', ch: '「어프로치 기본 완전 정복」' },
  { k: 'putt', t: '퍼팅', sub: '그린 위', st: '4 퍼팅', ch: '「퍼팅 기본 완전 정복」' }
];

/* 한 홀 → { tee, app, sg, putt, miss, n } */
function sgHole(cid, n, H) {
  var o = { tee: 0, app: 0, sg: 0, putt: 0, miss: 0, full: false };
  if (!H || !H.done) return null;
  var putts = H.putts != null ? H.putts : 2, ft = SG_FT[H.first || 'M'];
  var endE = putts > 0 ? sgE('green', ft) : 0;
  if (putts > 0) o.putt = endE - putts;
  var gr = greenOf(cid, n), sh = H.shots || [], par = H.par || 4, pen = H.pen || 0;
  if (!gr || !sh.length) return o;                         /* 그린 위치나 샷이 없으면 퍼팅만 */
  var D = sh.map(function (s) { return yards([s.lat, s.lng], gr.c); });
  if (D[0] < 60) return o;                                  /* 첫 샷 위치가 이상함 */
  var complete = H.score === sh.length + putts + pen;
  if (!complete) {                                          /* 샷을 다 기록 못 한 홀: 홀 전체에서 퍼팅을 뺀 나머지를 "기록 빠짐"으로 */
    o.miss = (sgE('tee', D[0]) - H.score) - o.putt;
    return o;
  }
  o.full = true;
  for (var i = 0; i < sh.length; i++) {
    var lie = i === 0 ? 'tee' : (i === 1 && (H.tee === 'L' || H.tee === 'R') ? 'rough' : 'fw');
    var e0 = sgE(lie, D[i]);
    var e1 = i + 1 < sh.length ? sgE(i + 1 === 1 && (H.tee === 'L' || H.tee === 'R') ? 'rough' : 'fw', D[i + 1]) : endE;
    var v = e0 - e1 - 1;
    var cat = i === 0 && par >= 4 ? 'tee' : (D[i] > 30 ? 'app' : 'sg');
    o[cat] += v;
  }
  if (pen) o[par >= 4 ? 'tee' : 'app'] -= pen;              /* 벌타는 티샷(파3는 어프로치)에 */
  return o;
}
function sgRounds(rs) {
  var t = { tee: 0, app: 0, sg: 0, putt: 0, miss: 0, holes: 0, full: 0 };
  rs.forEach(function (r) {
    Object.keys(r.holes).forEach(function (n) {
      var x = sgHole(r.course, +n, r.holes[n]); if (!x) return;
      ['tee', 'app', 'sg', 'putt', 'miss'].forEach(function (k) { t[k] += x[k]; });
      t.holes++; if (x.full) t.full++;
    });
  });
  return t;
}
function eulReul(w) { var c = w.charCodeAt(w.length - 1) - 0xAC00; return c >= 0 && c % 28 ? '을' : '를'; }
var sgPick = 5;
function sgCard() {
  var all = S.rounds.slice().concat(S.cur ? [S.cur] : []);
  var rs = sgPick ? all.slice(-sgPick) : all;
  var t = sgRounds(rs);
  var h = '<div class="card sgc"><div class="row" style="justify-content:space-between"><b>스트로크 게인드</b><span class="muted">18홀로 환산 · 투어 프로 기준</span></div>';
  h += '<div class="grid g3" style="margin:8px 0">' + [[1, '지난 라운드'], [5, '최근 5'], [0, '전체']].map(function (x) { return '<button class="chip' + (sgPick === x[0] ? ' solid on' : '') + '" data-sgp="' + x[0] + '" style="min-height:38px;font-size:14px">' + x[1] + '</button>'; }).join('') + '</div>';
  if (!t.holes) return h + '<p class="muted">마친 홀이 생기면 나옵니다. 샷을 공 있는 곳에서 기록하고, 홀을 마칠 때 퍼트 수와 첫 퍼트 거리를 고르면 더 정확합니다.</p></div>';
  var per = function (v) { return v / t.holes * 18; };
  var rows = SG_CAT.map(function (c) { return { c: c, v: per(t[c.k]) }; });
  var worst = rows.slice().sort(function (a, b) { return a.v - b.v; })[0];
  var mx = Math.max.apply(null, rows.map(function (x) { return Math.abs(x.v); }).concat([Math.abs(per(t.miss)), 1]));
  h += rows.map(function (x) {
    var w = Math.round(Math.abs(x.v) / mx * 100), neg = x.v < 0, bad = x === worst && neg;
    return '<div class="sgr' + (bad ? ' bad' : '') + '"><div class="sgl"><b>' + x.c.t + '</b><small>' + x.c.sub + '</small></div><div class="sgbar"><i style="width:' + w + '%;' + (neg ? '' : 'background:#1E5A3A') + '"></i></div><b class="num sgv">' + (x.v > 0 ? '+' : '') + x.v.toFixed(1) + '</b></div>';
  }).join('');
  if (Math.abs(t.miss) > 0.05) h += '<div class="sgr"><div class="sgl"><b>기록 빠진 샷</b><small>샷을 다 기록 못 한 홀</small></div><div class="sgbar"><i style="width:' + Math.round(Math.abs(per(t.miss)) / mx * 100) + '%;background:#B8C2BB"></i></div><b class="num sgv">' + (t.miss > 0 ? '+' : '') + per(t.miss).toFixed(1) + '</b></div>';
  var tot = per(t.tee + t.app + t.sg + t.putt + t.miss);
  h += '<div class="row muted" style="justify-content:space-between;margin-top:6px"><span>' + rs.length + '라운드 · ' + t.holes + '홀 (샷 다 기록한 홀 ' + t.full + ')</span><span>합계 <b class="num">' + tot.toFixed(1) + '</b></span></div>';
  if (worst.v < 0) h += '<div class="sgtip"><b>가장 많이 잃는 곳: ' + worst.c.t + '</b> (18홀에 ' + Math.abs(worst.v).toFixed(1) + '타)<br><span class="muted">' + worst.c.ch + '부터 보세요.</span><div class="grid g2" style="margin-top:8px"><button class="btn sm pri" id="sgRx">' + worst.c.t + ' 처방 보기</button><button class="btn sm" id="sgAsk">코치에게 묻기</button></div></div>';
  h += '<details class="sgd"><summary>이 숫자 읽는 법</summary><p>샷마다 "치기 전에 투어 프로라면 몇 타 만에 끝낼 자리였나"와 "친 뒤에는 몇 타 자리인가"를 비교합니다. 투어 프로 기준이라 모두 마이너스가 나오는 것이 정상입니다. 막대가 가장 긴 곳이 타수를 가장 많이 잃는 곳, 곧 연습할 곳입니다.</p><p>어림값입니다: 핀 대신 그린 가운데로 재고, 두 번째 샷부터는 티샷 결과(왼쪽·오른쪽이면 러프)로 라이를 짐작하며, 첫 퍼트는 가까움 6피트 · 중간 20피트 · 멂 40피트로 잡습니다. 벌타는 티샷(파3는 어프로치)에 넣습니다.</p></details>';
  return h + '</div>';
}
function bindSG() {
  document.querySelectorAll('[data-sgp]').forEach(function (b) { b.onclick = function () { sgPick = +b.dataset.sgp; stats(); }; });
  var all = S.rounds.slice().concat(S.cur ? [S.cur] : []), rs = sgPick ? all.slice(-sgPick) : all, t = sgRounds(rs);
  var worst = SG_CAT.map(function (c) { return { c: c, v: t[c.k] }; }).sort(function (a, b) { return a.v - b.v; })[0];
  if ($('#sgRx')) $('#sgRx').onclick = function () { rxView.mode = 'find'; rxView.q = ''; rxView.st = worst.c.st; rxView.open = null; go('rx'); };
  if ($('#sgAsk')) $('#sgAsk').onclick = function () {
    var per = function (v) { return (v / t.holes * 18).toFixed(1); };
    go('coach'); var q = $('#q');
    if (q) q.value = '내 스트로크 게인드(투어 기준, 18홀 환산): 티샷 ' + per(t.tee) + ', 어프로치 ' + per(t.app) + ', 숏게임 ' + per(t.sg) + ', 퍼팅 ' + per(t.putt) + '. 가장 많이 잃는 ' + worst.c.t + eulReul(worst.c.t) + ' 줄이려면 무엇부터 연습할까요?';
  };
}

/* ---------- 라운드 뒤 확인 (2026-12-15): 「가장 많이 잃는 곳」이 느낌과 맞나 · 스윙·구질 한 줄이 도움이 됐나 ---------- */
function roundCheck(r) {
  if (!r || !r.end) return '';
  var t = sgRounds([r]); if (t.holes < 9) return '';
  var rows = SG_CAT.map(function (c) { return { c: c, v: t[c.k] / t.holes * 18 }; }).sort(function (a, b) { return a.v - b.v; });
  var w = rows[0], k = r.chk || {};
  var h = '<div class="card chk"><div class="row" style="justify-content:space-between"><b>✔ 라운드 뒤 확인</b><span class="muted">두 가지만</span></div>';
  h += '<p style="margin:8px 0 4px">① 기록으로 본 <b>가장 많이 잃은 곳: ' + w.c.t + '</b> <span class="muted">(18홀에 ' + Math.abs(w.v).toFixed(1) + '타)</span><br>느낌과 맞나요?</p>';
  h += '<div class="grid g2">' + [['y', '맞다'], ['n', '아니다']].map(function (x) { return '<button class="chip' + (k.sg === x[0] ? ' solid on' : '') + '" data-chk="sg:' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div>';
  if (k.sg === 'n') {
    h += '<p class="muted" style="margin:8px 0 4px">그러면 실제로 가장 많이 잃은 곳은?</p><div class="grid g4">' + SG_CAT.map(function (c) { return '<button class="chip' + (k.feel === c.k ? ' solid on' : '') + '" data-chk="feel:' + c.k + '" style="font-size:14px">' + c.t + '</button>'; }).join('') + '</div>';
    if (t.full < t.holes) h += '<p class="muted" style="margin:6px 0 0">샷을 다 기록하지 못한 홀이 ' + (t.holes - t.full) + '개 있어 숫자가 덜 맞을 수 있습니다.</p>';
  }
  h += '<p style="margin:12px 0 4px">② 홀 화면의 <b>스윙·구질 한 줄</b>이 도움이 됐나요?</p>';
  h += '<div class="grid g3">' + [['good', '도움 됨'], ['so', '보통'], ['no', '안 맞음·안 봄']].map(function (x) { return '<button class="chip' + (k.tip === x[0] ? ' solid on' : '') + '" data-chk="tip:' + x[0] + '" style="font-size:14px">' + x[1] + '</button>'; }).join('') + '</div>';
  h += '<input id="chkNote" class="sinput" style="width:100%;margin-top:8px" placeholder="한마디 (예: 7번 홀 구질 안내가 틀렸음)" value="' + esc(k.note || '') + '">';
  if (k.sg && k.tip) h += '<p class="muted" style="margin:8px 0 0">고맙습니다. 답은 이 아이폰에만 저장됩니다. 이 카드를 <b>화면 캡처</b>해서 Claude 대화에 올려 주시면, 그 답을 보고 앱을 고칩니다.</p>';
  return h + '</div>';
}
function bindRoundCheck(r) {
  document.querySelectorAll('[data-chk]').forEach(function (b) {
    b.onclick = function () { var a = b.dataset.chk.split(':'); r.chk = r.chk || {}; r.chk[a[0]] = a[1]; if (a[0] === 'sg' && a[1] === 'y') delete r.chk.feel; r.chk.at = Date.now(); save(); card(); };
  });
  var n = $('#chkNote'); if (n) n.onchange = function () { r.chk = r.chk || {}; r.chk.note = n.value.trim().slice(0, 200); save(); toast('저장했습니다'); };
}
