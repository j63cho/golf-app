/* 내 골프 — 상황별 처방 (책 10권에서 뽑은 79가지 · 레벨별 코치 답)
   현장: 찾아서 카드 한 장만 본다. 한가할 때: 홀 순서대로 책처럼 읽는다.
   자료는 rx.json (공개). 코치도 이 카드를 먼저 근거로 삼는다. */

var RX = null, rxView = { mode: 'find', q: '', st: '', open: null };
var RX_BOOK = { '퍼팅': 'putt', '어프로치': 'appr', '미스샷': 'miss', '트러블': 'trbl', '구질': 'ball', '100타': 's100', '90타': 's90', '80타': 's80' };

function rxLevel() { return S.level || '90'; }
function loadRx() {
  if (RX) return Promise.resolve(RX);
  return fetch('rx.json').then(function (r) { if (!r.ok) throw new Error('처방 자료를 받지 못했습니다'); return r.json(); }).then(function (j) { RX = j; return j; });
}
function rxAns(it, lv) { var a = it.answer; return a.all || a[lv || rxLevel()]; }
function rxText(it) { var a = it.answer, s = [it.sit, it.cat, it.stage].concat(it.ask, it.detail, it.avoid_more || []); Object.keys(a).forEach(function (k) { var x = a[k]; s.push(x.do, x.say, x.avoid, x.goal); }); return s.join(' '); }
function rxGrams(t) {
  var s = String(t).toLowerCase().replace(/[^0-9a-z가-힣]+/g, ' '), g = {};
  s.split(' ').forEach(function (w) { if (!w) return; if (w.length === 1) { g[w] = 1; return; } for (var i = 0; i < w.length - 1; i++) g[w.substr(i, 2)] = 1; });
  return g;
}
/* 묻는 말과 가장 가까운 상황 k개 (상황 이름에 맞으면 더 높게) */
function rxMatch(q, k) {
  if (!RX) return [];
  var qg = rxGrams(q), keys = Object.keys(qg); if (!keys.length) return [];
  return RX.items.map(function (it) {
    var sg = rxGrams(it.sit), tg = it._g || (it._g = rxGrams(rxText(it))), sc = 0;
    keys.forEach(function (w) { if (sg[w]) sc += 3; else if (tg[w]) sc += 1; });
    return { it: it, sc: sc / Math.sqrt(keys.length) };
  }).filter(function (x) { return x.sc >= 1.2; }).sort(function (a, b) { return b.sc - a.sc; }).slice(0, k || 3).map(function (x) { return x.it; });
}
/* 코치에게 보낼 처방 규칙과 맞는 카드 */
function rxSystem(q) {
  if (!RX) return '';
  var lv = rxLevel(), hits = rxMatch(q, 3);
  var t = '\n\n[처방표 — 사용자 레벨: ' + lv + '타 깨기 · ' + RX.levels[lv] + ']\n답하는 규칙:\n' + RX.coach_rules.join('\n') +
    '\n답의 꼴: 조건이 빠졌으면 먼저 짧게 묻는다. 아니면 ① 할 것 ② 생각할 말 ③ 피할 것 ④ 이번 샷 목표를 한 줄씩. 더 물으면 그때 자세히. 마지막 줄에 출처.';
  if (hits.length) t += '\n\n[맞는 처방 카드 — 이것을 가장 먼저 따른다]\n' + hits.map(function (it) {
    var a = rxAns(it, lv);
    return '■ ' + it.sit + ' (' + it.stage.replace(/^\d /, '') + ')\n먼저 물을 것: ' + (it.ask.join(' / ') || '없음') + '\n할 것: ' + a.do + '\n생각할 말: ' + a.say + (a.avoid ? '\n피할 것: ' + a.avoid : '') + (a.goal ? '\n목표: ' + a.goal : '') + '\n자세히: ' + it.detail.join(' / ') + '\n출처: ' + it.src;
  }).join('\n\n');
  return t;
}

/* 출처 글자 → 앱 「책」 탭의 장 (스윙기본·받아치기는 앱에 없음) */
function rxRefs(src) {
  var out = [];
  src.split(/,\s*/).forEach(function (part) {
    var m = part.match(/^(퍼팅|어프로치|미스샷|트러블|구질|100타|90타|80타)\s+(.+)$/); if (!m) return;
    var id = RX_BOOK[m[1]], rest = m[2], key = null;
    var c = rest.match(/(\d+)장/) || rest.match(/^(\d+)\.\d+/);
    if (c) key = c[1] + '장';
    else if (/Q\d/.test(rest)) key = '13장';
    else if (/부록\s*([A-F])/.test(rest)) key = '부록 ' + rest.match(/부록\s*([A-F])/)[1];
    else if (/^\d+/.test(rest) && /^(100타|90타|80타)$/.test(m[1])) key = '부록 A';
    if (key && !out.some(function (o) { return o.id === id && o.key === key; })) out.push({ id: id, key: key, t: m[1] + ' ' + key });
  });
  return out;
}
function rxOpenRef(id, key) {
  loadShelf().then(function () {
    var b = shelfItem(id); if (!b) throw new Error('책장에 없는 책입니다');
    var n = -1; b.chapters.forEach(function (t, i) { if (n < 0 && t.replace(/\s/g, '').indexOf(key.replace(/\s/g, '')) === 0) n = i; });
    if (n < 0 && /^부록/.test(key)) b.chapters.forEach(function (t, i) { if (n < 0 && /^부록/.test(t)) n = i; });
    if (n < 0) throw new Error(key + '을 찾지 못했습니다');
    openChapter(id, n);
  }).catch(function (e) { toast('책을 열지 못했습니다: ' + e.message + ' (거리표 화면의 입장 코드 확인)'); });
}

function rxCard(it, full) {
  var lv = rxLevel(), a = rxAns(it, lv), byLv = !it.answer.all;
  var h = '<div class="rxcard">';
  h += '<div class="rxtop"><span class="pill">' + esc(it.stage.replace(/^\d /, '')) + '</span>' + (byLv ? '<span class="pill warn">' + lv + '타 깨기</span>' : '') + '</div>';
  h += '<h3>' + esc(it.sit) + '</h3>';
  if (it.ask.length) h += '<div class="rxask"><b>먼저 볼 것</b><ul>' + it.ask.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div>';
  h += '<dl class="rxans">' + [['할 것', a.do], ['생각할 말', a.say], ['피할 것', a.avoid], ['목표', a.goal]].filter(function (r) { return r[1]; }).map(function (r) { return '<dt>' + r[0] + '</dt><dd>' + esc(r[1]) + '</dd>'; }).join('') + '</dl>';
  var det = '<ul>' + it.detail.concat((it.avoid_more || []).map(function (x) { return '피할 것: ' + x; })).map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>';
  h += full ? '<div class="rxdet"><b>책 처방</b>' + det + '</div>' : '<details class="rxdet"><summary>자세히 (책 처방)</summary>' + det + '</details>';
  var refs = rxRefs(it.src);
  h += '<div class="muted" style="margin-top:8px">출처 · ' + esc(it.src) + '</div>';
  if (refs.length) h += '<div class="srcs">' + refs.map(function (r) { return '<button class="srcb" data-rref="' + r.id + '|' + esc(r.key) + '">📖 ' + esc(r.t) + '</button>'; }).join('') + '</div>';
  h += '<button class="btn sm" data-rask="' + esc(it.sit) + '" style="margin-top:8px">코치에게 묻기</button>';
  return h + '</div>';
}
function rxBind() {
  document.querySelectorAll('[data-rref]').forEach(function (b) { b.onclick = function (e) { e.stopPropagation(); var a = b.dataset.rref.split('|'); rxOpenRef(a[0], a[1]); }; });
  document.querySelectorAll('[data-rask]').forEach(function (b) { b.onclick = function (e) { e.stopPropagation(); var s = b.dataset.rask; go('coach'); var q = $('#q'); if (q) { q.value = s + ' — '; q.focus(); } }; });
}

function rxScreen() {
  var lv = rxLevel();
  var h = '<div class="head"><div class="grow"><div class="sub">책 10권에서 뽑은 79가지 · 코스에서 바로 찾기</div><h1>상황별 처방</h1></div></div>';
  h += '<div class="grid g2" style="margin-bottom:8px"><button class="chip' + (rxView.mode === 'find' ? ' on' : '') + '" data-mode="find">찾기 (현장)</button><button class="chip' + (rxView.mode === 'read' ? ' on' : '') + '" data-mode="read">읽기 (책처럼)</button></div>';
  h += '<div class="lbl">내 레벨 <small>· 레벨마다 답이 다른 상황이 있습니다</small></div><div class="grid g3" style="margin-bottom:6px">' + ['100', '90', '80'].map(function (l) { return '<button class="chip solid' + (l === lv ? ' on' : '') + '" data-lv="' + l + '">' + l + '타 깨기</button>'; }).join('') + '</div>';
  h += '<div id="rxBody" class="muted">처방을 여는 중…</div>';
  $('#app').innerHTML = h;
  document.querySelectorAll('[data-mode]').forEach(function (b) { b.onclick = function () { rxView.mode = b.dataset.mode; rxView.open = null; rxScreen(); }; });
  document.querySelectorAll('[data-lv]').forEach(function (b) { b.onclick = function () { S.level = b.dataset.lv; save(); rxScreen(); }; });
  loadRx().then(function () { if (view !== 'rx') return; rxView.mode === 'read' ? rxRead() : rxFind(); })
    .catch(function (e) { if (view === 'rx') $('#rxBody').innerHTML = '<div class="warnbox">' + esc(e.message) + ' — 인터넷이 될 때 한 번 열어 두면 코스에서도 열립니다.</div>'; });
}
function rxFind() {
  var stages = Object.keys(RX.stages);
  var h = '<div class="row" style="margin-bottom:8px"><input id="rq" class="grow sinput" type="search" placeholder="예: 벙커, 내리막, 슬라이스, 나무" value="' + esc(rxView.q) + '" aria-label="상황 찾기"></div>';
  h += '<div class="rxst">' + ['', '1 티샷', '2 세컨샷', '3 온그린샷', '4 퍼팅', '0 언제나'].filter(function (s) { return !s || stages.indexOf(s) >= 0; }).map(function (s) { return '<button class="chip' + (s === rxView.st ? ' on' : '') + '" data-st="' + s + '">' + (s ? s.replace(/^\d /, '') : '전체') + '</button>'; }).join('') + '</div>';
  h += '<div id="rxList"></div>';
  $('#rxBody').className = ''; $('#rxBody').innerHTML = h;
  function list() {
    var q = rxView.q.trim(), items = RX.items.filter(function (it) { return !rxView.st || it.stage === rxView.st; });
    if (q) { var m = rxMatch(q, 12); items = m.filter(function (it) { return items.indexOf(it) >= 0; }); }
    else items = items.slice().sort(function (a, b) { return a.stage < b.stage ? -1 : a.stage > b.stage ? 1 : 0; });
    $('#rxList').innerHTML = items.length ? items.map(function (it) {
      var i = RX.items.indexOf(it), open = rxView.open === i;
      return open ? '<div data-close="' + i + '">' + rxCard(it) + '</div>' : '<button class="course" data-open="' + i + '"><span class="grow"><b>' + esc(it.sit) + '</b><br><span class="muted">' + esc(it.stage.replace(/^\d /, '')) + ' · ' + esc(rxAns(it).do) + '</span></span><span class="muted">›</span></button>';
    }).join('') : '<div class="muted">맞는 상황이 없습니다. 다른 낱말로 찾거나 코치에게 물어보세요.</div>';
    document.querySelectorAll('[data-open]').forEach(function (b) { b.onclick = function () { rxView.open = +b.dataset.open; list(); var el = document.querySelector('[data-close="' + rxView.open + '"]'); if (el) el.scrollIntoView({ block: 'start' }); window.scrollBy(0, -8); }; });
    document.querySelectorAll('[data-close] h3').forEach(function (b) { b.onclick = function () { rxView.open = null; list(); }; });
    rxBind();
  }
  $('#rq').oninput = function () { rxView.q = this.value; rxView.open = null; list(); };
  document.querySelectorAll('[data-st]').forEach(function (b) { b.onclick = function () { rxView.st = b.dataset.st; rxView.open = null; rxFind(); }; });
  list();
}
function rxRead() {
  var fs = S.bookFont || 17, order = ['1 티샷', '2 세컨샷', '3 온그린샷', '4 퍼팅', '0 언제나'];
  var h = '<div class="row" style="justify-content:flex-end;margin-bottom:6px"><button class="btn sm" id="rfm" aria-label="글씨 작게">가−</button><button class="btn sm" id="rfp" aria-label="글씨 크게">가+</button></div>';
  h += '<div class="rxread" style="font-size:' + fs + 'px">';
  h += '<p>홀 순서대로 읽습니다. 티샷에서 시작해 세컨샷, 온그린샷, 퍼팅으로 가고, 마지막에 어느 샷에서나 쓰는 응급처치와 마음가짐을 둡니다. 레벨을 바꾸면 그 레벨의 답으로 바뀝니다.</p>';
  h += '<div class="rxtoc">' + order.map(function (s, i) { return '<a href="#rxs' + i + '">' + (i + 1) + '부 ' + esc(s.replace(/^\d /, '')) + '</a>'; }).join('') + '<a href="#rxs9">부록 미스샷 100</a></div>';
  order.forEach(function (s, i) {
    var items = RX.items.filter(function (it) { return it.stage === s; });
    h += '<h2 id="rxs' + i + '">' + (i + 1) + '부 ' + esc(s.replace(/^\d /, '')) + ' <small>' + items.length + '가지</small></h2><p class="muted">' + esc(RX.stages[s]) + '</p>';
    h += items.map(function (it) { return rxCard(it, true); }).join('');
  });
  h += '<h2 id="rxs9">부록 · 미스샷 100가지 교정</h2><p class="muted">「미스샷 완전 정복」 1~10장의 교정을 소절 순서대로 모았습니다.</p>';
  h += RX.misshot_100.map(function (m) { return '<div class="rxms"><b>' + esc(m.sec) + ' ' + esc(m.name) + '</b><div>' + esc(m.fix) + '</div></div>'; }).join('');
  h += '</div>';
  $('#rxBody').className = ''; $('#rxBody').innerHTML = h;
  var art = $('.rxread');
  $('#rfm').onclick = function () { S.bookFont = Math.max(14, fs - 1); fs = S.bookFont; save(); art.style.fontSize = fs + 'px'; };
  $('#rfp').onclick = function () { S.bookFont = Math.min(24, fs + 1); fs = S.bookFont; save(); art.style.fontSize = fs + 'px'; };
  document.querySelectorAll('.rxtoc a').forEach(function (a) { a.onclick = function (e) { e.preventDefault(); var t = document.querySelector(a.getAttribute('href')); if (t) { t.scrollIntoView(); window.scrollBy(0, -8); } }; });
  rxBind();
}
