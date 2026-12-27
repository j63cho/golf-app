/* 내 골프 — 상황별 처방 (책 10권에서 뽑은 79가지 · 레벨별 코치 답)
   현장: 찾아서 카드 한 장만 본다. 한가할 때: 홀 순서대로 책처럼 읽는다.
   자료는 rx.json (공개). 코치도 이 카드를 먼저 근거로 삼는다. */

var RX = null, rxView = { mode: 'find', q: '', st: '', open: null };
var RX_BOOK = { '퍼팅': 'putt', '어프로치': 'appr', '미스샷': 'miss', '트러블': 'trbl', '구질': 'ball', '100타': 's100', '90타': 's90', '80타': 's80', '70타': 's70' };

function rxLevel() { return S.level || '90'; }
function loadRx() {
  if (RX) return Promise.resolve(RX);
  return fetch('rx.json?v=' + APPV).then(function (r) { if (!r.ok) throw new Error('처방 자료를 받지 못했습니다'); return r.json(); }).then(function (j) { RX = j; return j; });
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
    var m = part.match(/^(퍼팅|어프로치|미스샷|트러블|구질|100타|90타|80타|70타)\s+(.+)$/); if (!m) return;
    var id = RX_BOOK[m[1]], rest = m[2], key = null;
    var c = rest.match(/(\d+)장/) || rest.match(/^(\d+)\.\d+/);
    if (c) key = c[1] + '장';
    else if (/Q\d/.test(rest)) key = '13장';
    else if (/부록\s*([A-F])/.test(rest)) key = '부록 ' + rest.match(/부록\s*([A-F])/)[1];
    else if (/^\d+/.test(rest) && /^(100타|90타|80타|70타)$/.test(m[1])) key = '부록 A';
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
  }).catch(function (e) { toast('책을 열지 못했습니다: ' + e.message + ' (☰ 메뉴 → 설정의 입장 코드 확인)'); });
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
  var h = '<div class="head rxhd"><div class="grow"><h1>상황별 처방</h1></div></div>';
  h += '<div class="grid g2" style="margin-bottom:8px"><button class="chip' + (rxView.mode === 'find' ? ' on' : '') + '" data-mode="find">찾기 (현장)</button><button class="chip' + (rxView.mode === 'read' ? ' on' : '') + '" data-mode="read">읽기 (책처럼)</button></div>';
  h += '<button class="rxlv" id="rxLv">내 레벨 <b>' + lv + '타 깨기</b> · 바꾸기 ›</button>';   /* v72: 레벨 고르기는 설정으로 */
  h += '<div id="rxBody" class="muted">처방을 여는 중…</div>';
  $('#app').innerHTML = h;
  document.querySelectorAll('[data-mode]').forEach(function (b) { b.onclick = function () { rxView.mode = b.dataset.mode; rxView.open = null; rxScreen(); }; });
  $('#rxLv').onclick = function () { clubsTab = 'set'; go('clubs'); };
  loadRx().then(function () { if (view !== 'rx') return; rxView.mode === 'read' ? rxRead() : rxFind(); })
    .catch(function (e) { if (view === 'rx') $('#rxBody').innerHTML = '<div class="warnbox">' + esc(e.message) + ' — 인터넷이 될 때 한 번 열어 두면 코스에서도 열립니다.</div>'; });
}
function rxFind() {
  var stages = Object.keys(RX.stages);
  /* v72: 79장을 한 줄로 늘어놓지 않고, 어디서 치는지 먼저 고름 */
  if (rxView.open != null && !rxView.st && !rxView.q && RX.items[rxView.open]) rxView.st = RX.items[rxView.open].stage;
  if (!rxView.st && !rxView.q) {
    var IC = { '1 티샷': '🏌', '2 세컨샷': '🎯', '3 온그린샷': '⛳', '4 퍼팅': '🕳', '0 언제나': '🧭' };
    var pk = '<div class="row" style="margin-bottom:8px"><input id="rq" class="grow sinput" type="search" placeholder="낱말로 찾기: 벙커, 내리막, 슬라이스" aria-label="상황 찾기"></div><div class="rxq">어디서 치나요?</div><div class="rxpick">' +
      ['1 티샷', '2 세컨샷', '3 온그린샷', '4 퍼팅', '0 언제나'].filter(function (x) { return stages.indexOf(x) >= 0; }).map(function (x) { return '<button data-st="' + x + '"' + (x === '0 언제나' ? ' class="wide"' : '') + '><span>' + IC[x] + '</span><b>' + x.replace(/^\d /, '') + '</b><small>' + RX.items.filter(function (i) { return i.stage === x; }).length + '장</small></button>'; }).join('') + '</div>';
    $('#rxBody').className = ''; $('#rxBody').innerHTML = pk; document.body.classList.add('rxpk');
    $('#rq').oninput = function () { rxView.q = this.value; if (rxView.q.trim()) { rxFind(); var q2 = $('#rq'); if (q2) { q2.focus(); q2.setSelectionRange(q2.value.length, q2.value.length); } } };
    document.querySelectorAll('[data-st]').forEach(function (b) { b.onclick = function () { rxView.st = b.dataset.st; rxView.open = null; rxFind(); window.scrollTo(0, 0); }; });
    return;
  }
  var h = '<div class="row" style="margin-bottom:8px"><input id="rq" class="grow sinput" type="search" placeholder="예: 벙커, 내리막, 슬라이스, 나무" value="' + esc(rxView.q) + '" aria-label="상황 찾기"></div>';
  h += '<div class="rxst">' + ['', '1 티샷', '2 세컨샷', '3 온그린샷', '4 퍼팅', '0 언제나'].filter(function (s) { return !s || stages.indexOf(s) >= 0; }).map(function (s) { return '<button class="chip' + (s === rxView.st ? ' on' : '') + '" data-st="' + s + '">' + (s ? s.replace(/^\d /, '') : '‹ 처음') + '</button>'; }).join('') + '</div>';
  h += '<div id="rxList"></div>';
  $('#rxBody').className = ''; $('#rxBody').innerHTML = h; document.body.classList.remove('rxpk');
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
  $('#rq').oninput = function () { rxView.q = this.value; rxView.open = null; if (!rxView.q.trim() && !rxView.st) { rxFind(); return; } list(); };
  document.querySelectorAll('[data-st]').forEach(function (b) { b.onclick = function () { rxView.st = b.dataset.st; rxView.open = null; if (!rxView.st) rxView.q = ''; rxFind(); }; });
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

/* ---------- 코치에게 묻기: 홀 순서별 질문 모음 ---------- */
var RX_Q = {
  '1 티샷': [
    ['첫 홀 긴장', '첫 홀 티샷이에요. 뒤에 기다리는 팀도 있고 손에 힘이 들어가요. 무엇으로 어떻게 칠까요?'],
    ['오른쪽 OB', '파4 티샷인데 오른쪽이 OB예요. 오늘 공이 자꾸 오른쪽으로 휘어요. 어디를 겨냥할까요?'],
    ['왼쪽 물', '티샷 왼쪽에 연못이 있고 오른쪽은 러프예요. 드라이버를 잡아도 될까요?'],
    ['좁은 페어웨이', '페어웨이가 좁고 양쪽이 나무예요. 드라이버 대신 무엇을 잡을까요?'],
    ['짧은 파4', '270야드짜리 짧은 파4예요. 드라이버로 그린 근처까지 보내 볼까요?'],
    ['도그렉', '왼쪽으로 굽은 파4인데 제 공은 오른쪽으로 휘는 편이에요. 티샷을 어떻게 할까요?'],
    ['긴 파3', '170야드 파3이고 그린 앞에 벙커가 있어요. 클럽과 겨냥을 알려 주세요.'],
    ['맞바람 티샷', '맞바람이 세게 불어요. 티샷을 어떻게 바꿀까요?'],
    ['드라이버 슬라이스', '오늘 드라이버가 두 번 연속 슬라이스가 났어요. 다음 티샷은 어떻게 할까요?'],
    ['파5 티샷', '파5 티샷이에요. 이 홀 전체 계획을 그린에서 거꾸로 짜 주세요.']
  ],
  '2 세컨샷': [
    ['그린까지 150', '페어웨이 가운데, 그린 가운데까지 150야드, 핀은 앞쪽이에요. 무슨 클럽으로 어디를 볼까요?'],
    ['그린 앞 물', '그린 앞에 물이 있고 그린까지 140야드예요. 클럽을 어떻게 고를까요?'],
    ['파5 두 번째', '파5 두 번째 샷, 그린까지 230야드 남았어요. 우드로 갈까요, 레이업할까요?'],
    ['깊은 러프', '공이 깊은 러프에 반쯤 잠겼어요. 그린까지 160야드예요. 어떻게 할까요?'],
    ['얕은 러프', '얕은 러프에 공이 잘 떠 있어요. 그린까지 130야드예요. 클럽을 평소처럼 잡아도 되나요?'],
    ['나무 밑', '공이 나무 밑에 있고 가지가 낮아요. 앞은 트였고 그린까지 120야드예요.'],
    ['나무 넘기', '나무 뒤에 공이 있어요. 넘길까요, 돌아갈까요, 옆으로 빼낼까요?'],
    ['페어웨이 벙커', '페어웨이 벙커예요. 턱이 조금 높고 그린까지 140야드예요.'],
    ['왼발 오르막', '왼발이 높은 오르막 라이예요. 그린까지 120야드예요. 무엇이 달라지나요?'],
    ['공이 발보다 낮음', '공이 발보다 낮은 경사예요. 어떻게 서고 어디를 겨냥할까요?'],
    ['디봇 속 공', '공이 디봇 자국 안에 있어요. 그린까지 110야드예요.'],
    ['덤불 속', '공이 덤불 속에 반쯤 걸려 있어요. 쳐야 할까요, 벌타를 받을까요?']
  ],
  '3 온그린샷': [
    ['80야드 웨지', '핀까지 80야드, 페어웨이예요. 웨지 몇 도로 어느 크기 스윙을 할까요?'],
    ['애매한 50야드', '핀까지 50야드예요. 풀스윙으로는 길고 작게 치면 짧아요.'],
    ['그린 옆 짧은 잔디', '그린 옆 짧은 잔디, 그린 끝까지 3야드, 핀까지 15야드, 평지예요. 무엇으로 칠까요?'],
    ['프린지', '공이 프린지에 있고 핀까지 10야드예요. 퍼터로 쳐도 되나요?'],
    ['러프에 잠긴 칩', '그린 옆 러프에 공이 잠겼어요. 핀까지 12야드예요.'],
    ['짧은 쪽에 놓침', '그린을 짧은 쪽으로 놓쳤어요. 핀이 가장자리에 바짝 꽂혀 있어요.'],
    ['벙커 넘기는 칩', '공과 그린 사이에 벙커가 있어요. 핀까지 20야드예요.'],
    ['그린 옆 벙커', '그린 옆 벙커예요. 공은 모래 위에 있고 턱은 낮아요. 핀까지 12야드예요.'],
    ['박힌 공', '벙커에서 공이 모래에 반쯤 박혔어요(에그프라이). 어떻게 꺼낼까요?'],
    ['맨땅 칩', '그린 옆 맨땅이에요. 핀까지 15야드예요. 웨지가 튈까 봐 걱정돼요.'],
    ['칩샷 뒤땅', '칩샷이 두 번 연속 뒤땅이 났어요. 다음 칩은 어떻게 할까요?']
  ],
  '4 퍼팅': [
    ['긴 퍼트', '홀까지 12야드 퍼트예요. 오르막인지 내리막인지 잘 모르겠어요.'],
    ['내리막 퍼트', '빠른 내리막 4야드 퍼트예요. 어떻게 칠까요?'],
    ['옆 경사', '왼쪽에서 오른쪽으로 휘는 3야드 퍼트예요. 얼마나 보고 칠까요?'],
    ['1m 퍼트', '1야드쯤 짧은 퍼트인데 손이 떨려요.'],
    ['3퍼트 연속', '오늘 3퍼트가 벌써 세 번이에요. 남은 홀은 어떻게 할까요?'],
    ['빠른 그린', '오늘 그린이 연습 그린보다 훨씬 빨라요. 어떻게 맞출까요?'],
    ['젖은 그린', '비가 와서 그린이 젖었어요. 퍼팅이 어떻게 달라지나요?']
  ],
  '0 언제나': [
    ['뒤땅 연속', '오늘 아이언이 계속 뒤땅이에요. 코스에서 바로 할 수 있는 것 하나만 알려 주세요.'],
    ['샹크', '갑자기 샹크가 났어요. 또 날까 봐 무서워요.'],
    ['탑볼', '공 윗부분만 맞아 굴러가요. 어떻게 할까요?'],
    ['더블보기 뒤', '방금 홀에서 트리플보기를 했어요. 화가 나요. 다음 홀은 어떻게 할까요?'],
    ['후반에 지침', '후반 9홀인데 다리가 지쳐서 공이 짧아요.'],
    ['스코어가 좋을 때', '전반 45타예요. 오늘 90을 깰 수 있을 것 같은데 긴장돼요.'],
    ['라운드 전 10분', '티오프 10분 전이에요. 연습을 어떻게 할까요?'],
    ['카트 길', '공이 카트 길 위에 멈췄어요. 벌타 없이 옮길 수 있나요?'],
    ['잠정구', '티샷이 숲으로 들어갔어요. 잠정구를 쳐야 하나요?'],
    ['언플레이어블', '언플레이어블을 하면 어디에 드롭하나요?']
  ]
};
var RX_FOLLOW = [
  ['자세히', '방금 답을 책 처방대로 더 자세히 알려 주세요.'],
  ['연습장에서', '이 미스를 연습장에서 고치려면 무엇을 하면 되나요? 드릴 하나만 알려 주세요.'],
  ['다른 레벨이면', '100타·90타·80타 레벨마다 이 상황 답이 달라지나요?'],
  ['책 어디에', '이 내용이 책 어디에 있나요? 책 이름과 장을 알려 주세요.'],
  ['피할 것', '이 상황에서 가장 흔한 실수와 피할 것을 알려 주세요.']
];
var coachSt = '';
function coachQuestions() {
  var st = coachSt, h = '<div class="lbl">무엇을 물을까요? <small>· 홀 순서대로 골라 누르면 질문 칸에 들어갑니다</small></div>';
  h += '<div class="rxst">' + Object.keys(RX_Q).map(function (s) { return '<button class="chip' + (s === st ? ' on' : '') + '" data-cst="' + s + '">' + s.replace(/^\d /, '') + '</button>'; }).join('') + '</div>';
  if (st) {
    h += '<div class="qlist">' + RX_Q[st].map(function (x) { return '<button class="qbtn" data-ex="' + esc(x[1]) + '"><b>' + esc(x[0]) + '</b><span>' + esc(x[1]) + '</span></button>'; }).join('') + '</div>';
    if (RX) {
      var its = RX.items.filter(function (it) { return it.stage === st; });
      h += '<details class="rxdet"><summary>처방 ' + its.length + '가지에서 상황 고르기</summary><div class="qchips">' + its.map(function (it) { return '<button class="chip" data-ex="' + esc(it.sit + ' 상황이에요. 어떻게 할까요?') + '">' + esc(it.sit) + '</button>'; }).join('') + '</div></details>';
    }
  }
  return h;
}
function coachFollow() { return '<div class="qchips" style="margin-top:4px">' + RX_FOLLOW.map(function (x) { return '<button class="chip" data-ex="' + esc(x[1]) + '" data-send="1">' + esc(x[0]) + '</button>'; }).join('') + '</div>'; }
