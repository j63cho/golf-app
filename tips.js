/* 내 골프 — 스윙 방법·구질 한 줄 (2026-12-15)
   클럽 추천 아래에 "어떻게 칠지"를 한 줄로: 줄인 스윙 · 웨지 시계 스윙 · 그린 주변 · 구질과 겨냥.
   근거: 「80타 깨기」 4장(클럽 고르기), 「어프로치 기본 완전 정복」, 「구질 완전 정복」, 처방표 「9 구질」. */

/* 거리 기록도 처음 거리도 없을 때 쓰는 어림값 (거리표에서 고치면 그 값을 씀) */
var DEF_D = { 'Dr': 200, '16.5°': 180, '22H': 165, '4i': 155, '5i': 145, '6i': 135, '7i': 125, '8i': 115, '9i': 105, 'PW': 95, '52°': 80, '56°': 65 };
/* 웨지 시계 스윙: 풀스윙 대비 비율 (책 기본값) — 거리표에서 야드로 바꿀 수 있음 */
var CLOCK = [['8', '8시', 0.5], ['9', '9시', 0.7], ['10', '10시 반', 0.85]];
var SHAPES = [['slice', '슬라이스'], ['fade', '페이드'], ['straight', '똑바로'], ['draw', '드로'], ['hook', '훅'], ['both', '좌우 둘 다']];   /* v78: 좌우 둘 다 */
function shapeName(k) { for (var i = 0; i < SHAPES.length; i++) if (SHAPES[i][0] === k) return SHAPES[i][1]; return ''; }
function myShape() { /* 정해 둔 구질, 없으면 티샷 기록 버릇으로 */
  if (S.shape) return S.shape;
  var tp = typeof teePattern === 'function' ? teePattern() : null;
  if (tp && tp.pct >= 40) return tp.side === '오른쪽' ? 'fade' : 'draw';
  return null;
}
function isWedge(k) { return /^(PW|52°|56°|5[0-9]°|6[0-4]°)$/.test(k.id) || /웨지|PW/.test(k.name); }
function clockYd(k, c) {                         /* 웨지 시계 거리: 직접 넣은 값 > 풀스윙 × 비율 */
  var m = S.clock && S.clock[k.id] && S.clock[k.id][c[0]]; if (m) return m;
  var a = clubAvg(k.id); return a ? Math.round(a.d * c[2]) : null;
}

/* 목표 거리 → 클럽과 스윙 크기 */
function swingFor(target, teeShot, forceId) {
  if (!target) return null;
  if (forceId) { /* 직접 고른 클럽: 그 클럽으로 어떻게 칠지 */
    var fk = clubOf(forceId), fa = fk && clubAvg(forceId); if (!fa) return null;
    if (target <= 100 && isWedge(fk)) {
      var fb = null; CLOCK.concat([['full', '풀스윙', 1]]).forEach(function (c) { var y = c[0] === 'full' ? fa.d : clockYd(fk, c); if (y && (!fb || Math.abs(y - target) < fb.e)) fb = { e: Math.abs(y - target), how: c[1], y: y }; });
      if (fb) return { k: fk, how: fb.how === '풀스윙' ? '풀스윙' : fb.how + ' 스윙', y: fb.y, note: fb.how === '풀스윙' ? '' : '팔이 ' + fb.how + ' 자리까지, 리듬은 같게' };
    }
    var fg = fa.d - target;
    if (fg < -7) return { k: fk, how: '풀스윙', y: fa.d, note: '목표보다 ' + (-fg) + '야드 짧음 — 한 클럽 길게 생각' };
    if (fg <= 7) return { k: fk, how: '풀스윙', y: fa.d, note: '평소 리듬' };
    if (fg <= 20) return { k: fk, how: '4분의 3 스윙', y: target, note: '그립 2cm 짧게, 백스윙 4분의 3' };
    return { k: fk, how: '절반 스윙', y: target, note: '그립 짧게, 허리~허리' };
  }
  var bag = S.bag.filter(function (k) { return !(!teeShot && (/드라이버/.test(k.kind || '') || /^dr/i.test(k.id))); })
    .map(function (k) { var a = clubAvg(k.id); return a ? { k: k, d: a.d, src: a.src } : null; }).filter(Boolean)
    .sort(function (a, b) { return a.d - b.d; });
  if (!bag.length) return null;
  /* 100야드 안: 웨지 시계 스윙 가운데 가장 가까운 것 */
  if (target <= 100) {
    var best = null;
    bag.filter(function (x) { return isWedge(x.k); }).forEach(function (x) {
      CLOCK.concat([['full', '풀스윙', 1]]).forEach(function (c) {
        var y = c[0] === 'full' ? x.d : clockYd(x.k, c); if (!y) return;
        var e = Math.abs(y - target); if (!best || e < best.e) best = { e: e, k: x.k, how: c[1], y: y };
      });
    });
    if (best && best.e <= 12) return { k: best.k, how: best.how === '풀스윙' ? '풀스윙' : best.how + ' 스윙', y: best.y, note: best.how === '풀스윙' ? '' : '팔이 ' + best.how + ' 자리까지, 리듬은 같게' };
  }
  /* 목표보다 길거나 같은 가장 짧은 클럽 */
  var up = null; bag.forEach(function (x) { if (!up && x.d >= target) up = x; });
  if (!up) { var top = bag[bag.length - 1]; return { k: top.k, how: '풀스윙', y: top.d, note: teeShot ? '거리보다 페어웨이 — 평소 리듬' : '한 번에 닿지 않음 — 다음 샷 치기 좋은 자리로' }; }
  var gap = up.d - target;
  if (gap <= 7) return { k: up.k, how: '풀스윙', y: up.d, note: '평소 리듬' };
  if (gap <= 20) return { k: up.k, how: '4분의 3 스윙', y: target, note: '그립 2cm 짧게, 백스윙 4분의 3' };
  return { k: up.k, how: '절반 스윙', y: target, note: '그립 짧게, 허리~허리' };
}

/* 상황 → 구질·겨냥 한 줄 (레벨: 100·90은 겨냥 옮기기, 80은 보조 구질까지) */
function shapeFor(cid, n, from, gr, teeShot, plObj) {
  var lv = typeof rxLevel === 'function' ? rxLevel() : '90', ms = myShape(), out = [];
  var o = S.osm[cid] && S.osm[cid].holes[n];
  var hz = (from && gr && typeof hazardsAhead === 'function') ? hazardsAhead(cid, n, from, gr.c) : [];
  var side = null; hz.forEach(function (h) { if (!side && h.side !== '가운데' && (h.t === 'w' || h.f < 260)) side = { s: h.side, t: h.t === 'w' ? '물' : '벙커' }; });
  var dl = teeShot && typeof dogleg === 'function' ? dogleg(o) : null;
  var away = function (s) { return s === '왼쪽' ? '오른쪽' : '왼쪽'; };
  var wantShape = function (dir) { return dir === '오른쪽' ? '페이드' : '드로'; };  /* 공이 휘어 갈 쪽 */
  if (side) {
    var safe = away(side.s);
    if (lv === '80') out.push(side.s + ' ' + side.t + ' → ' + wantShape(safe) + ' (' + side.t + '에서 멀어지는 공)');
    else out.push(side.s + ' ' + side.t + ' → ' + safe + ' 넓은 쪽 겨냥' + (ms ? myAim(ms, side.s) : ''));
  } else if (dl) {
    var same = ms && ((dl.side === '오른쪽' && /fade|slice/.test(ms)) || (dl.side === '왼쪽' && /draw|hook/.test(ms)));
    if (same) out.push(dl.side + ' 도그렉 · 내 ' + shapeName(ms) + '와 같은 쪽 → 꺾인 바깥 페어웨이로 출발');
    else if (lv === '80') out.push(dl.side + ' 도그렉 → ' + wantShape(dl.side) + ', 발 2~3cm');
    else out.push(dl.side + ' 도그렉 → 휘어 돌리지 말고 짧은 클럽으로 꺾인 곳 앞에');
  } else if (ms && /slice|hook/.test(ms)) {
    out.push('내 ' + shapeName(ms) + ' → ' + (ms === 'slice' ? '왼쪽' : '오른쪽') + '으로 휘는 만큼 겨냥 옮기기');
  }
  if (plObj && plObj.parts) {
    if (plObj.parts.some(function (p) { return /^맞바람/.test(p); })) out.push('맞바람: 공 반 개 오른쪽, 부드럽게, 피니시 낮게');
  }
  if (plObj && plObj.cross) out.push(plObj.cross + ' → 휘게 치지 말고 출발선만 바람 쪽으로');
  return out;
}
function myAim(ms, risk) { /* 내 공이 위험 쪽으로 휘면 한 번 더 일러 줌 */
  var toward = /slice|fade/.test(ms) ? '오른쪽' : /hook|draw/.test(ms) ? '왼쪽' : null;
  return toward === risk ? ' (내 ' + shapeName(ms) + '가 ' + risk + '으로 가니 더 멀리)' : '';
}

/* 그린 주변 (30야드 안, 그린 밖) */
function aroundGreen(d, cid, n, from, gr) {
  if (d <= 8) return { t: '퍼터나 9번 굴리기', note: '프린지면 퍼터 먼저 — 「어프로치 기본」' };
  var bunk = from && gr && typeof hazardsAhead === 'function' ? hazardsAhead(cid, n, from, gr.c).filter(function (h) { return h.t === 'b' && h.f < d; }) : [];
  if (bunk.length) return { t: '56° 띄우기', note: '앞에 벙커 — 공 가운데, 페이스 조금 열고, 끝까지 휘두르기' };
  return { t: d <= 18 ? 'PW·9번 굴리기 (칩)' : '52° 칩 — 날아감 1 : 굴러감 1~2', note: '공 오른발 쪽, 체중 왼발 60%, 손목 쓰지 않기' };
}

/* 홀 화면 한 줄 */
function tipHtml(cid, n, from, gr, target, teeShot, plObj, onGreen, forceId) {
  if (!target || onGreen) return '';
  var lines = [], main = '';
  if (target < 30) { var a = aroundGreen(target, cid, n, from, gr); main = '<b>' + a.t + '</b>'; lines.push(a.note); }
  else {
    var sw = swingFor(target, teeShot, forceId); if (!sw) return '';
    main = '<b>' + esc(sw.k.name) + '</b> · ' + sw.how + (sw.how !== '풀스윙' ? ' <span class="num">(' + du(sw.y) + ')</span>' : '');
    if (sw.note) lines.push(sw.note);
    var src = clubAvg(sw.k.id); if (src && src.src === '어림값') lines.push('<i>거리는 어림값 — ☰ 「내 클럽」에서 내 거리로 고치세요</i>');
  }
  var sh = target >= 60 ? shapeFor(cid, n, from, gr, teeShot, plObj) : [];
  return '<div class="tipl">🏌 ' + main + (lines.length ? '<small>' + lines.join(' · ') + '</small>' : '') + '</div>' +
    (sh.length ? '<div class="tipl shp">↪ ' + sh.map(esc).join('<br>↪ ') + '</div>' : '');
}

/* 거리표 화면: 평소 구질 · 웨지 시계 거리 */
function tipSettings(part) {
  var U = '<div class="card"><b>거리 단위</b> <span class="muted">· 화면에 보이는 거리 (저장은 그대로)</span><div class="grid g2" style="margin-top:8px">' + [['yd', '야드 (yd)'], ['m', '미터 (m)']].map(function (u) { return '<button class="chip' + ((S.unit || 'yd') === u[0] ? ' solid on' : '') + '" data-unit="' + u[0] + '" style="min-height:50px;font-size:17px">' + u[1] + '</button>'; }).join('') + '</div></div>';
  var h = '<div class="card"><b>평소 구질</b> <span class="muted">· 겨냥·구질 한 줄에 씀 (안 고르면 티샷 기록 버릇으로)</span><div class="grid g3" style="margin-top:8px">' +
    SHAPES.map(function (s) { return '<button class="chip' + (S.shape === s[0] ? ' solid on' : '') + '" data-shape="' + s[0] + '">' + s[1] + '</button>'; }).join('') +
    '</div><button class="chip full' + (!S.shape ? ' on' : '') + '" data-shape="" style="width:100%;margin-top:6px;min-height:40px">모름 (티샷 기록 버릇으로)</button>' +
    '<div style="margin-top:10px"><b>드라이버 좌우 퍼짐</b> <span class="muted">· 겨냥한 곳에서 빗나가는 폭</span></div><div class="grid g3" style="margin-top:6px">' +
    [[15, '±15야드', '조금'], [25, '±25야드', '보통'], [35, '±35야드', '많이']].map(function (x) { return '<button class="chip' + ((S.spread || 25) === x[0] ? ' solid on' : '') + '" data-spread="' + x[0] + '">' + x[1] + '<br><small>' + x[2] + '</small></button>'; }).join('') + '</div>' +
    '<p class="muted" style="margin:6px 0 0">공략집 「홀 자료」의 드라이버 겨냥 · 티 박스 · 굿미스 · 슬라이스·훅 났을 때가 이 값으로 계산됩니다.</p>';
  h += '</div>'; var Lv = '<div class="card"><b>내 레벨</b><div class="grid g2" style="margin-top:8px">' + ['100', '90', '80', '70'].map(function (l) { return '<button class="chip' + ((S.level || '90') === l ? ' solid on' : '') + '" data-lvl="' + l + '">' + l + '타 깨기</button>'; }).join('') + '</div>';
  Lv += '<p class="muted" style="margin:6px 0 0">100·90타 단계는 구질을 바꾸기보다 <b>겨냥을 옮기라</b>고 알려 줍니다. 80타 단계부터 보조 구질을 권합니다.</p></div>';
  var w = S.bag.filter(isWedge), Wd = '';
  if (w.length) {
    Wd += '<div class="card"><b>웨지 시계 스윙 거리</b> <span class="muted">· ' + UL() + ' · 비우면 풀스윙의 50·70·85%</span>' +
      '<table class="t" style="margin-top:6px"><tr><th>클럽</th>' + CLOCK.map(function (c) { return '<th>' + c[1] + '</th>'; }).join('') + '</tr>' +
      w.map(function (k) {
        return '<tr><td><b>' + esc(k.name) + '</b></td>' + CLOCK.map(function (c) {
          var m = S.clock && S.clock[k.id] && S.clock[k.id][c[0]], a = clubAvg(k.id), ph = a ? Math.round(a.d * c[2]) : '';
          return '<td><input class="num" inputmode="numeric" data-clk="' + esc(k.id) + ':' + c[0] + '" value="' + (m ? du(m) : '') + '" placeholder="' + du(ph) + '" style="width:56px;height:38px;border:1px solid #E2E6E0;border-radius:8px;text-align:right;padding:0 6px;font-size:16px"></td>';
        }).join('') + '</tr>';
      }).join('') + '</table></div>';
  }
  return part === 'unit' ? U : part === 'level' ? Lv : part === 'wedge' ? Wd : part === 'shape' ? h : U + h + Lv + Wd;
}
function bindTipSettings() {
  document.querySelectorAll('[data-unit]').forEach(function (b) { b.onclick = function () { var was = S.unit; S.unit = b.dataset.unit === 'm' ? 'm' : null; save(); if (was === 'm' && !S.unit) { location.reload(); return; } clubs(); toast(S.unit ? '이제 미터로 보여 줍니다' : '이제 야드로 보여 줍니다'); }; });
  document.querySelectorAll('[data-spread]').forEach(function (b) { b.onclick = function () { S.spread = +b.dataset.spread; save(); clubs(); }; });
  document.querySelectorAll('[data-shape]').forEach(function (b) { b.onclick = function () { S.shape = b.dataset.shape || null; save(); clubs(); }; });
  document.querySelectorAll('[data-lvl]').forEach(function (b) { b.onclick = function () { S.level = b.dataset.lvl; save(); clubs(); }; });
  document.querySelectorAll('[data-clk]').forEach(function (inp) {
    inp.onchange = function () {
      var a = inp.dataset.clk.split(':'), v = parseInt(inp.value, 10);
      S.clock = S.clock || {}; S.clock[a[0]] = S.clock[a[0]] || {};
      if (v > 0 && v < 200) S.clock[a[0]][a[1]] = fromU(v); else delete S.clock[a[0]][a[1]];
      save(); toast(v > 0 ? '저장했습니다' : '지웠습니다 (기본값으로)');
    };
  });
}

/* ---------- 코스 공략집 (v51): 한 화면에 한 홀 — 홀 자료(숫자) · 공략(자세히) · 지난번 ---------- */
var guideBusy = false, guideHole = 1, guideTab = '';
function guideCourse() { return course(S.cur ? S.cur.course : (S.pick && S.pick.course)); }
function planDetailHtml(t, part) { /* part: 'tee' 티샷 · 'sec' 빗나갔을 때·두 번째 샷 · 'grn' 그린·점수 계획·스윙 한마디 */
  var cur = '', out = '';
  esc(t).split('\n').forEach(function (l) { l = l.trim(); if (!l) return;
    if (/^■/.test(l)) { cur = /빗나|두 번째|세컨/.test(l) ? 'sec' : (/티샷/.test(l) ? 'tee' : 'grn'); if (!part || part === cur) out += '<div class="pdh">' + l.replace(/^■\s*/, '').replace(/\s*\(\d+\s*줄\)\s*/, ' ').trim() + '</div>'; }
    else if (!part || part === (cur || 'tee')) out += '<div class="pdl">' + l + '</div>'; });
  return out;
}
function guideScreen() { /* 어떤 골프장 자료 때문에 멈추면 화면에 까닭을 보이고 뒤로 갈 수 있게 */
  try { guideScreen0(); } catch (e) {
    console.error(e); guideBusy = false;
    $('#app').innerHTML = '<div class="gdwrap"><div class="gdtop"><button class="btn sm" id="gBack">‹</button><div class="grow"><b>공략집</b></div></div><div class="card"><b>공략집을 여는 중 멈췄습니다.</b><p class="muted">' + esc(e.message) + '</p><p class="muted">이 글을 Claude에게 보내 주세요.</p></div></div>';
    $('#gBack').onclick = function () { go(S.cur ? 'play' : 'home'); };
  }
}
function guideScreen0() {
  var c = guideCourse(), P = (S.plans && S.plans[c.id]) || {}, N = c.holes || 18, have = 0, can = 0, todo = [], nomap = [];
  if (guideHole > N || guideHole < 1) guideHole = S.cur && S.cur.course === c.id ? S.cur.hole : 1;
  for (var i = 1; i <= N; i++) { var ok = canPlan(c, i); if (!holeFacts(c, i)) nomap.push(i); if (ok) { can++; if (P[i] && P[i].d && planOk(P[i])) have++; else todo.push(i); } }
  var n = guideHole, pl = P[n], f = canPlan(c, n), hl = typeof histLine === 'function' ? histLine(c.id, n) : '';
  var gr = greenOf(c.id, n), o = S.osm[c.id] && S.osm[c.id].holes[n], len = gr && o && o.line ? greenDist(gr, o.line[0]) : null;
  if (!guideTab) guideTab = pl && pl.d ? 'tee' : 'data';
  var h = '<div class="gdtop"><button class="btn sm" id="gBack" aria-label="뒤로">‹</button><div class="grow"><b>' + esc(c.name) + '</b> <span class="muted">공략집</span></div>' + '<button class="btn sm" id="gAllC">전체</button>' + (S.cur ? '' : '<button class="btn sm" id="gCourse">바꾸기</button>') + '</div>';
  h += '<div class="gdch">';
  for (var k = 1; k <= N; k++) h += '<button class="gdc' + (k === n ? ' on' : '') + (P[k] && P[k].d && planOk(P[k]) ? ' ok' : (canPlan(c, k) ? ' todo' : ' nod')) + '" data-gh="' + k + '">' + k + '</button>';
  h += '</div>';
  h += '<div class="gdhd"><button class="btn sm" id="gPrev">‹</button><div class="grow"><b>' + n + '번</b> <span>파' + parOf(c.id, n) + (hcpOf(c.id, n) ? ' · 핸디' + hcpOf(c.id, n) : '') + (len ? ' · ' + len.c + '야드' : (cardYd(c.id, n) ? ' · ' + cardYd(c.id, n) + '야드(카드)' : '')) + '</span></div><button class="btn sm" id="gNext">›</button></div>';
  var tb = function (k, t) { return '<button data-gt="' + k + '" class="' + (guideTab === k ? 'on' : '') + '">' + t + '</button>'; };
  h += '<div class="gdtabs">' + tb('data', '홀 자료') + tb('tee', '티샷') + tb('sec', '두 번째') + tb('grn', '그린') + '</div>';
  var body = '';
  if (guideTab === 'data') body = (holeFacts(c, n) || hnOf(c.id, n) || cardYd(c.id, n) ? '' : '<p class="muted" style="margin:6px 2px">지도 자료에 이 홀이 없습니다. 아래에 홀 길이와 물·OB 같은 것을 적으면 공략을 만들 수 있습니다.</p>') + holeDataHtml(c, n, false, true) + (hl ? '<div class="gdlast"><b>지난번</b> ' + hl + '</div>' : '') + '';
  else if (!f) body = '<p class="muted" style="margin:8px 2px">지도 자료에 이 홀이 없습니다. 「홀 자료」 탭의 「내가 아는 것 적기」에 홀 길이를 적으면 공략을 만들 수 있습니다.</p>';
  else {
    if (pl && pl.d) {
      var miss = planMissing(pl), part = planDetailHtml(pl.d, guideTab);
      body = part ? '<div class="pdet">' + part + '</div>' : '<p class="muted" style="margin:8px 2px">이 부분이 비어 있습니다 — 공략을 쓰다가 중간에 끊겼습니다.</p>';
      if (miss.length) body += '<div class="gdmiss">빠진 부분: ' + miss.join(' · ') + '</div><button class="btn pri full" data-gfill="' + n + '" style="margin-top:8px">빠진 부분 채우기 · 약 2센트</button>';
    }
    else body = (pl ? '<div class="plant">' + esc(pl.t) + '</div><div class="muted" style="font-size:15px">짧은 공략만 있습니다.</div>' : '<p class="muted" style="margin:6px 2px">티샷 두 클럽 · 빗나갔을 때 · 두 번째 샷 · 그린 · 점수 계획을 지도 숫자로 씁니다.</p>') +
      '<button class="btn pri full" data-gmk="' + n + '" style="margin-top:8px">이 홀 자세한 공략 만들기 · 약 3센트</button>';
  }
  var bt = [];
  if (f && guideTab === 'data' && pl && pl.d) bt.push('<button class="btn sm" data-gmk="' + n + '">이 홀 다시 만들기</button>');
  if (todo.length && (todo.length > 1 || todo[0] !== n || !f)) bt.push('<button class="btn sm' + (bt.length ? '' : ' pri') + '" id="gAll">남은 ' + todo.length + '홀 만들기·채우기 · ' + (todo.length * 3) + '센트</button>');
  if (bt.length) body += '<div class="gdbtns' + (bt.length > 1 ? ' two' : '') + '">' + bt.join('') + '</div>';
  body += '<div class="gdsum">공략 다 된 홀 <b>' + have + '</b> / ' + N + (todo.length ? ' · 남은 ' + todo.length : '') + (nomap.length ? ' · 지도 없는 홀 ' + nomap.join(',') + ' (스코어카드 거리로 공략)' : '') + '</div>';
  if (typeof osmSrc === 'function' && osmSrc(c)) body += '<div class="gdsum" style="font-size:14px">' + esc(osmSrc(c)) + '</div>';
  if (nomap.length || !(S.osm[c.id] && S.osm[c.id].src)) body += '<button class="btn sm full" id="gOsm" style="margin-top:6px">🗺 ' + esc(c.name) + ' 지도 자료 다시 받기</button>';
  h += '<div class="gdbody">' + body + '<div class="muted" id="gMsg" style="margin-top:6px"></div></div>';
  $('#app').innerHTML = '<div class="gdwrap">' + h + '</div>';
  var show = function (k) { guideHole = k; guideTab = ''; guideScreen(); };
  $('#gBack').onclick = function () { go(S.cur ? 'play' : 'home'); };
  if ($('#gCourse')) $('#gCourse').onclick = function () { pickCourseFree(function () { guideHole = 1; guideTab = ''; if (view === 'guide') guideScreen(); }); };
  $('#gAllC').onclick = planAllSheet;
  $('#gPrev').onclick = function () { show(n > 1 ? n - 1 : N); };
  $('#gNext').onclick = function () { show(n < N ? n + 1 : 1); };
  document.querySelectorAll('[data-gh]').forEach(function (b) { b.onclick = function () { show(+b.dataset.gh); }; });
  document.querySelectorAll('[data-gt]').forEach(function (b) { b.onclick = function () { guideTab = b.dataset.gt; guideScreen(); }; });
  document.querySelectorAll('[data-hn]').forEach(function (b) { b.onclick = function () { hnSheet(c, n, function () { if (view === 'guide') guideScreen(); }); }; });
  /* 밀어서 홀 넘기기 */
  var app = $('.gdbody'), x0 = null;
  if (app) { app.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; }, { passive: true }); app.addEventListener('touchend', function (e) { if (x0 == null) return; var dx = e.changedTouches[0].clientX - x0; x0 = null; if (Math.abs(dx) > 70) show(dx < 0 ? (n < N ? n + 1 : 1) : (n > 1 ? n - 1 : N)); }, { passive: true }); }
  /* 지도 자료·높이 받기 (받으면 다시 그림) */
  guideScreen.tried = guideScreen.tried || {};
  if (!(S.osm[c.id] && S.osm[c.id].n) && !guideScreen.tried[c.id]) { guideScreen.tried[c.id] = 1; loadOSM(c, !!S.osm[c.id]).then(function (o) { if (view === 'guide' && o && o.n) guideScreen(); }).catch(function () {}); }   /* v66: 코스마다 한 번만 — 지도에 홀이 0개면 끝없이 다시 그리며 앱이 멈추던 것 */
  try {if (holeFacts(c, n) && typeof holeDataReady === 'function') { var key = c.id + n; if (!guideScreen.ev || guideScreen.ev[key] == null) { guideScreen.ev = guideScreen.ev || {}; guideScreen.ev[key] = 1; var ev0 = hdElevSig(c, n); holeDataReady(c, n).then(function () { if (view === 'guide' && guideHole === n && guideTab === 'data' && hdElevSig(c, n) !== ev0) guideScreen(); }); } }} catch (e) { console.error(e); }
  document.querySelectorAll('[data-gmk]').forEach(function (b) {
    b.onclick = function () { if (guideBusy) return; guideBusy = true; b.textContent = 'Claude가 쓰는 중… (20초쯤)'; var k = +b.dataset.gmk;
      makePlan(c, k).then(function () { guideBusy = false; guideTab = 'tee'; if (view === 'guide') guideScreen(); })
        .catch(function (e) { guideBusy = false; b.textContent = '만들지 못했습니다: ' + e.message; }); };
  });
  document.querySelectorAll('[data-gfill]').forEach(function (b) {
    b.onclick = function () { if (guideBusy) return; guideBusy = true; b.textContent = 'Claude가 빠진 부분을 쓰는 중… (15초쯤)'; var k = +b.dataset.gfill;
      completePlan(c, k).then(function (p2) { guideBusy = false; if (view === 'guide') guideScreen(); if (planMissing(p2).length) toast('아직 빠진 곳이 있습니다 — 한 번 더 눌러 주세요'); })
        .catch(function (e) { guideBusy = false; b.textContent = '채우지 못했습니다: ' + e.message; }); };
  });
  if ($('#gOsm')) $('#gOsm').onclick = function () { var b = $('#gOsm'); b.textContent = '지도 자료 받는 중… (30초쯤)';
    loadOSM(c, true).then(function (o) { toast(c.name + ': 지도 자료 ' + o.n + '홀'); if (view === 'guide') guideScreen(); }).catch(function (e) { b.textContent = '받지 못했습니다: ' + e.message; }); };
  if ($('#gAll')) $('#gAll').onclick = function () {
    if (guideBusy) return; guideBusy = true;
    var list = todo.slice(), done = 0, fails = [], lastErr = '', step = function () {
      if (!list.length) { guideBusy = false; guideTab = 'tee'; if (view === 'guide') guideScreen(); toast(done + '홀 공략을 다 채웠습니다' + (fails.length ? ' — 안 된 홀 ' + fails.join(',') + (lastErr ? ' (' + lastErr + ')' : '') + ', 다시 누르면 그 홀만' : '')); return; }
      var k = list.shift(); if ($('#gMsg')) $('#gMsg').textContent = k + '번 홀 쓰는 중… (' + (done + 1) + ' / ' + todo.length + ')';
      completePlan(c, k).then(function (p2) { if (planOk(p2)) done++; else fails.push(k); step(); }).catch(function (e) { fails.push(k); lastErr = e.message; step(); });   /* v64: 한 홀이 안 되어도 멈추지 않고 다음 홀로 */
    };
    step();
  };
}
