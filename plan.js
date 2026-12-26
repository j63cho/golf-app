/* 내 골프 — ① GPS 상황 처방: 지금 자리(티·세컨·그린 옆·벙커·그린 위)와 앞의 물·벙커를 보고 처방 카드를 골라 줌
              ② 홀 공략 메모: 지도 자료(길이·꺾임·벙커·물)로 Claude가 홀마다 한 번 써서 이 아이폰에 저장 */

function inPoly(pt, poly) {
  var x = pt[1], y = pt[0], ins = false;
  for (var i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    var xi = poly[i][1], yi = poly[i][0], xj = poly[j][1], yj = poly[j][0];
    if (((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / ((yj - yi) || 1e-12) + xi)) ins = !ins;
  }
  return ins;
}
function rxBySit(name) { return RX ? RX.items.filter(function (it) { return it.sit === name; })[0] : null; }
/* 홀이 꺾이는 방향과 정도 (지도 자료의 홀 선으로) */
function dogleg(o) {
  if (!o || !o.line || o.line.length < 3) return null;
  var a = o.line[0], m = o.line[Math.floor(o.line.length / 2)], b = o.line[o.line.length - 1];
  var v1 = xy(m, a), v2 = xy(b, m), cr = v1[0] * v2[1] - v1[1] * v2[0], dt = v1[0] * v2[0] + v1[1] * v2[1];
  var ang = Math.abs(Math.atan2(cr, dt) * 180 / Math.PI);
  return ang < 18 ? null : { side: cr > 0 ? '왼쪽' : '오른쪽', ang: Math.round(ang) };
}

/* ---------- ① 지금 상황 → 처방 ---------- */
function situation() {
  var r = S.cur; if (!r) return null;
  var n = r.hole, c = course(r.course), H = r.holes[n], par = parOf(c.id, n), gr = greenOf(c.id, n), p = here();
  var o = S.osm[c.id] && S.osm[c.id].holes[n], tee = o && o.line ? o.line[0] : null;
  var far = p && gr && meters(p, gr.c) > 1500, from = (!p || far) ? tee : p;
  if (!gr || !from) return null;
  var d = greenDist(gr, from), pin = H.pin || 'c', pd = d.c;
  if (pin === 'f' && d.f != null) pd = Math.round((d.f + d.c) / 2);
  if (pin === 'b' && d.b != null) pd = Math.round((d.b + d.c) / 2);
  var shotNo = H.shots.length, hz = hazardsAhead(c.id, n, from, gr.c);
  var water = hz.filter(function (h) { return h.t === 'w'; }), bunk = hz.filter(function (h) { return h.t === 'b'; });
  var inFront = function (list) { return list.filter(function (h) { return h.f < pd; }); };
  var onGreen = gr.poly ? inPoly(from, gr.poly) : meters(from, gr.c) < 12;
  var inBunker = o && o.hz && o.hz.some(function (h) { return h.t === 'b' && inPoly(from, h.pts); });
  var prevH = n > 1 && r.holes[n - 1], prev = prevH && prevH.done ? prevH.score - prevH.par : 0;
  var names = [], label = '', tip = '';
  var hzTxt = function (h) { return (h.t === 'w' ? '물 ' : '벙커 ') + h.side + ' 앞 ' + h.f; };
  if (onGreen) { label = '그린 위 · 퍼팅'; names = ['거리별 목표', '오르막·내리막·옆 경사']; }
  else if (inBunker) { label = '벙커 안 · 그린까지 ' + pd; names = pd < 60 ? ['그린 옆 벙커', '벙커 거리 조절'] : ['페어웨이 벙커', '트러블에 빠졌을 때 먼저 할 일']; }
  else if (shotNo === 0) {
    label = '티샷 · ' + (far || !p ? '티에서 ' : '') + '그린까지 ' + pd + (hz[0] ? ' · ' + hzTxt(hz[0]) : '');
    var tp = par !== 3 && typeof teePattern === 'function' ? teePattern() : null;
    if (tp) tip = '내 티샷 ' + tp.n + '번 중 ' + tp.side + ' 미스 ' + tp.pct + '% → ' + tp.aim;
    if (prev >= 2) names.push('큰 실수 뒤 / 더블보기 신호');
    if (par === 3) { if (water.length) names.push('한쪽에 OB나 물이 있는 홀'); names.push('파3'); names.push('핀 위치에 따라 겨냥'); }
    else {
      if (n === 1) names.push('첫 홀 티샷, 긴장됨');
      var land = hz.filter(function (h) { return h.f > 140 && h.f < 290; });
      if (land.some(function (h) { return h.t === 'w'; })) names.push('한쪽에 OB나 물이 있는 홀');
      if (land.some(function (h) { return h.t === 'b'; })) names.push('페어웨이가 좁거나 위험한 홀');
      if (dogleg(o)) names.push('도그렉 홀');
      if (par === 4 && pd <= 310) names.push('짧은 파4');
      names.push('홀 공략 계획');
    }
  }
  else if (pd < 30) { label = '그린 옆 · 핀까지 ' + pd; names = ['그린 옆, 어떤 샷을 고를까', inFront(bunk).length ? '앞에 벙커나 둔덕' : (pin !== 'c' ? '핀 위치별 어프로치' : '라이 읽기')]; }
  else if (pd <= 100) { label = '웨지 거리 · 핀까지 ' + pd + (hz[0] ? ' · ' + hzTxt(hz[0]) : ''); names = ['애매한 거리 (30~100m)', inFront(hz).length ? '앞에 벙커나 둔덕' : '좋은 퍼트를 남기는 법(그린 밖에서)']; }
  else if (pd <= 200) { label = '세컨샷 · 핀까지 ' + pd + (hz[0] ? ' · ' + hzTxt(hz[0]) : ''); names = ['아이언 클럽 고르기', inFront(water).length ? '레이업 할 때' : (pin !== 'c' ? '핀 위치에 따라 겨냥' : '아이언 셋업')]; }
  else { label = '긴 샷 · 핀까지 ' + pd + (hz[0] ? ' · ' + hzTxt(hz[0]) : ''); names = [par === 5 && shotNo === 1 ? '파5 두 번째 샷' : '페어웨이 우드 셋업과 미스', inFront(water).length ? '레이업 할 때' : '하이브리드에서 뒤땅·탑볼이 번갈아']; }
  var seen = {}, items = [];
  names.forEach(function (nm) { var it = rxBySit(nm); if (it && !seen[nm]) { seen[nm] = 1; items.push(it); } });
  return { label: label, tip: tip, items: items.slice(0, 3) };
}
var rxNowKey = '', rxLoading = false;
function renderRxNow() {
  var box = $('#rxNow'); if (!box) return;
  if (!RX) { if (!rxLoading) { rxLoading = true; loadRx().then(function () { rxLoading = false; renderRxNow(); }).catch(function () { rxLoading = false; }); } return; }
  var s = situation();
  var key = s ? s.label + (s.tip || '') + '|' + s.items.map(function (i) { return i.sit; }).join('|') + rxLevel() : '';
  if (key === rxNowKey && box.innerHTML) return; rxNowKey = key;
  if (!s || !s.items.length) { box.innerHTML = ''; return; }
  var it = s.items[0], a = rxAns(it), lv = rxLevel();
  var h = '<div class="rxnow"><div class="row" style="justify-content:space-between"><b>📋 지금 처방</b><span class="pill">' + lv + '타 깨기</span></div>';
  h += '<div class="muted" style="margin:2px 0 6px">' + esc(s.label) + '</div>';
  if (s.tip) h += '<div class="voice" style="margin:0 0 6px;padding:7px 10px">🎯 ' + esc(s.tip) + '</div>';
  h += '<button class="rxnt" data-rxi="' + RX.items.indexOf(it) + '">' + esc(it.sit) + ' ›</button>';
  h += '<dl class="rxans" style="margin-top:6px">' + [['할 것', a.do], ['생각할 말', a.say]].filter(function (x) { return x[1]; }).map(function (x) { return '<dt>' + x[0] + '</dt><dd>' + esc(x[1]) + '</dd>'; }).join('') + '</dl>';
  if (s.items.length > 1) h += '<div class="qchips">' + s.items.slice(1).map(function (x) { return '<button class="chip" data-rxi="' + RX.items.indexOf(x) + '">' + esc(x.sit) + '</button>'; }).join('') + '</div>';
  box.innerHTML = h + '</div>';
  box.querySelectorAll('[data-rxi]').forEach(function (b) { b.onclick = function () { rxView.mode = 'find'; rxView.q = ''; rxView.st = ''; rxView.open = +b.dataset.rxi; go('rx'); setTimeout(function () { var el = document.querySelector('[data-close="' + rxView.open + '"]'); if (el) { el.scrollIntoView({ block: 'start' }); window.scrollBy(0, -8); } }, 400); }; });
}

/* ---------- ② 홀 공략 메모 (Claude가 한 번 쓰고 저장) ---------- */
function holeFacts(c, n) {
  var o = S.osm[c.id] && S.osm[c.id].holes[n], gr = greenOf(c.id, n);
  if (!o || !o.line || !gr) return null;
  var tee = o.line[0], d = greenDist(gr, tee), par = parOf(c.id, n), dl = dogleg(o);
  var hz = hazardsAhead(c.id, n, tee, gr.c);
  var t = [c.name + ' ' + n + '번 홀, 파' + par + (hcpOf(c.id, n) ? ' (핸디캡 ' + hcpOf(c.id, n) + ', 1이 가장 어려움)' : '') + ', 티(지도 자료의 티 자리)에서 그린 가운데까지 ' + d.c + '야드' + (d.f != null ? ' (그린 앞 ' + d.f + ', 뒤 ' + d.b + ', 그린 깊이 약 ' + (d.b - d.f) + '야드)' : '')];
  t.push(dl ? '홀이 ' + dl.side + '으로 약 ' + dl.ang + '도 꺾임(도그렉)' : '홀은 거의 곧음');
  t.push(hz.length ? '공 가는 길의 위험(티에서 잰 거리): ' + hz.map(function (h) { return (h.t === 'w' ? '물' : '벙커') + ' ' + h.side + ' 앞 ' + h.f + '·넘기 ' + h.b; }).join(', ') : '지도 자료에 공 가는 길의 벙커·물 없음');
  return t.join('\n');
}
/* v62: 공략이 길어 한 번에 다 못 쓰고 끊기면(티샷만 나오고 두 번째·그린이 빔) 빠진 부분만 한 번 더 받아 채움 */
var PLAN_SEC = [['티샷', /티샷/], ['빗나갔을 때', /빗나/], ['두 번째 샷', /두 번째|세컨/], ['그린', /그린/], ['점수 계획', /점수/], ['스윙 한마디', /스윙/]];
function planSecs(d) { /* ■ 제목마다 나눔 */
  var out = [], cur = null;
  String(d || '').split('\n').forEach(function (l) { var t = l.trim(); if (!t) return;
    if (/^[#*\s]*■/.test(t)) { t = t.replace(/^[#*\s]*■\s*/, '■ ').replace(/\*+/g, ''); var m = t.match(/^(■ [^—–:]+?)\s*(?:[—–]|:)\s*(.+)$/);   /* v70: 굵은 제목·제목 줄에 붙은 내용도 읽음 */
      cur = { h: m ? m[1] : t, lines: m ? [m[2]] : [] }; out.push(cur); } else if (cur) cur.lines.push(t); });
  return out;
}
function planKey(h) { for (var i = 0; i < PLAN_SEC.length; i++) if (PLAN_SEC[i][1].test(h)) return PLAN_SEC[i][0]; return ''; }
function planMissing(pl) { /* 빠진 제목 이름들 (티샷·두 번째 샷·그린 중) */
  if (!pl || !pl.d) return PLAN_SEC.map(function (x) { return x[0]; });
  var got = {}; planSecs(pl.d).forEach(function (s) { if (s.lines.length) got[planKey(s.h)] = 1; });
  return PLAN_SEC.map(function (x) { return x[0]; }).filter(function (k) { return !got[k]; });
}
function planOk(pl) { var m = planMissing(pl); return m.indexOf('티샷') < 0 && m.indexOf('두 번째 샷') < 0 && m.indexOf('그린') < 0; }
/* v63: 저장된 공략은 지우지 않음 — 새 답에 같은 제목(내용 있음)이 있을 때만 바꾸고, 없으면 원래 것을 남김 */
var PLAN_ORDER = PLAN_SEC.map(function (x) { return x[0]; });
function planJoin(secs) { return secs.slice().sort(function (a, b) { return PLAN_ORDER.indexOf(planKey(a.h)) - PLAN_ORDER.indexOf(planKey(b.h)); }).map(function (s) { return s.h + '\n' + s.lines.join('\n'); }).join('\n'); }
function planMerge(oldD, newSecs, force, careful) { /* force: 새 것으로 바꿀 제목, careful: 새 것이 원래보다 짧지 않을 때만 바꿀 제목(끊겼을 수 있는 것) */
  var by = {}, out = [];
  planSecs(oldD).forEach(function (s) { var k = planKey(s.h); if (k && s.lines.length) by[k] = s; });
  newSecs.forEach(function (s) { var k = planKey(s.h); if (!k || !s.lines.length) return;
    var o = by[k]; if (!o) { by[k] = s; return; } if ((careful || []).indexOf(k) >= 0) { if (s.lines.length >= o.lines.length) by[k] = s; } else if ((force || []).indexOf(k) >= 0) by[k] = s; });
  PLAN_ORDER.forEach(function (k) { if (by[k]) out.push(by[k]); });
  return planJoin(out);
}
function planPrompt(c, n) {
  var f = holeFacts(c, n) || (typeof canPlan === 'function' && canPlan(c, n) ? '지도 자료 없음' : null); if (!f) return Promise.reject(new Error('지도 자료에 이 홀이 없습니다 — 「내가 아는 것 적기」에 홀 길이를 적어 주세요'));
  return Promise.all([withTimeout(loadRx().catch(function () {}), 8000), typeof holeDataReady === 'function' ? withTimeout(holeDataReady(c, n), 8000) : null]).then(function () {   /* v67: 높낮이·처방 자료가 8초 넘게 안 오면 없이 씀 */
    var hd = typeof holeDataSafe === 'function' ? holeDataSafe(c, n) : null;
    var lv = rxLevel(), sys = BOOK + (typeof rxSystem === 'function' ? rxSystem('홀 공략 계획 ' + (parOf(c.id, n) === 3 ? '파3' : '티샷 도그렉 물 벙커')) : '') +
      '\n\n[이번 일] 아래 [홀 자료](앱이 지도로 계산한 숫자)와 내 클럽 거리로 이 홀 공략을 두 부분으로 쓴다.\n' +
      '첫 부분(짧게, 라운드 중 한눈에 볼 것): 꼭 5줄, 줄마다 45자 안팎 — ① 티샷 ② 두 번째 샷 ③ 그린 ④ 목표(' + lv + '타 깨기 기준 목표 점수) ⑤ 스윙 한마디.\n' +
      '그다음 줄에 --- 만 쓴다.\n' +
      '둘째 부분(자세히, 집에서 읽을 것. 처음 오는 사람도 이것만 읽고 칠 수 있게): 아래 여섯 제목을 그대로 쓰고 제목 밑에 정한 줄 수만큼. 줄마다 40자 안팎, 한 줄에 한 가지.\n' +
      '■ 티샷 (4줄) — 안전한 클럽 한 줄, 공격하는 클럽 한 줄(클럽마다 겨냥할 목표물·떨어지는 거리·그린까지 남는 거리), 피할 쪽과 그 까닭 한 줄, 이 홀에서 고를 클럽과 까닭 한 줄\n' +
      '■ 빗나갔을 때 (2줄) — 왼쪽으로 갔을 때 / 오른쪽으로 갔을 때 다음 샷(어디로 꺼내 몇 야드를 남길지)\n' +
      '■ 두 번째 샷 (3줄) — 페어웨이에서 남는 거리와 클럽, 겨냥할 곳(그린의 어느 쪽), 레이업이면 그린까지 몇 야드를 남길 자리인지\n' +
      '■ 그린 (3줄) — 앞핀일 때 / 뒷핀일 때 노릴 곳(그린 깊이·폭을 써서), 그린 경사가 있으면 오르막 퍼트가 남는 쪽, 놓치면 안 되는 쪽과 놓쳤을 때 어프로치\n' +
      '■ 점수 계획 (2줄) — 목표 점수와 보기를 지키는 길, 더블보기가 나오는 길과 막는 법\n' +
      '■ 스윙 한마디 (1줄) — 이 홀에 맞춘 셋업이나 구질 한 가지(100·90타 깨기 단계면 구질보다 겨냥을 옮기라고)\n' +
      '목사님이 직접 적은 특이점이 있으면 지도 자료보다 먼저 믿고 공략에 꼭 넣는다.\n' +
      '규칙: 거리는 [홀 자료]의 숫자를 그대로 쓰고, 줄마다 야드 숫자를 넣는다. 특이점(물·숲·높낮이·도그렉 모서리·그린 둘레)을 공략에 꼭 반영한다. 홀 자료에 없는 OB·경사·바람은 지어내지 않는다. 숲 표시가 없다고 나무가 없다고 쓰지 않는다. 머리말·출처 줄 없이.';
    var tp = typeof teePattern === 'function' ? teePattern() : null;
    var msg = '[홀 자료]\n' + c.name + ' ' + n + '번 홀, 파' + parOf(c.id, n) + (hcpOf(c.id, n) ? ' (핸디캡 ' + hcpOf(c.id, n) + ', 1이 가장 어려움)' : '') + '\n' + (hd ? hd.text : f) + (typeof cardYd === 'function' && cardYd(c.id, n) ? '\n스코어카드(화이트 티) 홀 길이 ' + cardYd(c.id, n) + '야드' + (holeFacts(c, n) ? '' : ' — 이 홀은 지도 자료가 없어 벙커·물·꺾임·높낮이를 모름: 길이·파·핸디캡과 내 클럽 거리로 쓰고, 모르는 것은 「코스에서 확인」이라고 쓴다') : '') +
      '\n\n[내 클럽 평균 거리] ' + clubTable() + '\n[내 레벨] ' + lv + '타 깨기' + (typeof myShape === 'function' && myShape() ? '\n[내 평소 구질] ' + shapeName(myShape()) : '') + (tp ? '\n[내 티샷 버릇] ' + tp.n + '번 중 ' + tp.side + ' 미스 ' + tp.pct + '%' : '') + (typeof histText === 'function' && histText(c.id, n) ? '\n[이 홀 지난 기록] ' + histText(c.id, n) + ' — 이 실수를 피하는 공략을 먼저' : '');
    return { sys: sys, msg: msg };
  });
}
function planSave(c, n, sh, de) {
  S.plans = S.plans || {}; S.plans[c.id] = S.plans[c.id] || {};
  S.plans[c.id][n] = { t: sh, d: de, at: Date.now(), lv: rxLevel() }; save();
  return S.plans[c.id][n];
}
/* 빠진 부분만 이어 쓰기: 마지막 제목은 끊겼을 수 있어 다시 씀 */
function fillPlan(c, n, pl, P0) {
  var secs = planSecs(pl.d), miss = planMissing(pl), redo = [];
  if (!miss.length) return Promise.resolve(pl);
  if (secs.length) { var last = planKey(secs[secs.length - 1].h); if (last && miss.indexOf(last) < 0) redo = [last]; }   /* 마지막 제목은 끊겼을 수 있어 다시 받되, 원래 것은 새 것이 더 길 때만 바꿈 */
  var ask0 = redo.concat(miss);
  var keepTxt = secs.filter(function (s) { return s.lines.length && ask0.indexOf(planKey(s.h)) < 0; }).map(function (s) { return s.h + '\n' + s.lines.join('\n'); }).join('\n');
  return (P0 ? Promise.resolve(P0) : planPrompt(c, n)).then(function (P) {
    var ask = P.msg + '\n\n[이미 쓴 공략]\n' + (keepTxt || '(없음)') + '\n\n[이번 일] 위 공략에서 빠진 부분만 이어서 쓴다: ' + ask0.map(function (k) { return '■ ' + k; }).join(', ') +
      '. 제목·줄 수 규칙은 위와 같다. 첫 부분(5줄)과 --- 없이 바로 ■ 제목부터 쓰고, 이미 쓴 제목은 다시 쓰지 않는다.';
    return askClaude([{ role: 'user', content: ask }], { system: P.sys, max_tokens: 1500 });
  }).then(function (t2) {
    var add = planSecs(t2).filter(function (s) { return ask0.indexOf(planKey(s.h)) >= 0; });
    return planSave(c, n, pl.t || '', planMerge(pl.d, add, [], redo));
  });
}
function makePlan(c, n) {
  var P0 = null;
  return planPrompt(c, n).then(function (P) { P0 = P; return askClaude([{ role: 'user', content: P.msg }], { system: P.sys, max_tokens: 1500 }); }).then(function (t) {
    var parts = t.trim().split(/\n\s*-{3,}\s*\n/), sh = parts[0].trim(), de = parts.length > 1 ? parts.slice(1).join('\n').trim() : '';
    if (!de && /■/.test(sh)) { de = sh; sh = sh.split('\n').filter(function (x) { return x.trim() && !/^■/.test(x.trim()); }).slice(0, 5).join('\n'); }
    var old = S.plans && S.plans[c.id] && S.plans[c.id][n];
    if (old && old.d) { var ns = planSecs(de), lastK = ns.length ? planKey(ns[ns.length - 1].h) : ''; de = planMerge(old.d, ns, PLAN_ORDER, lastK ? [lastK] : []); }   /* 다시 만들기: 새 답에 있는 제목만 바꾸고, 끊겨서 빠진 제목은 원래 것 */
    if (old && old.t && !sh.trim()) sh = old.t;
    de = planJoin(planSecs(de).filter(function (s) { return planKey(s.h) && s.lines.length; }));
    if (!sh.trim() && !de) throw new Error('빈 답이 왔습니다 — 저장하지 않았습니다');
    var pl = planSave(c, n, sh, de);
    return planMissing(pl).length ? fillPlan(c, n, pl, P0).catch(function () { return pl; }) : pl;
  });
}
/* 공략집 「만들기」: 없으면 새로, 끊긴 것은 빠진 부분만 */
function completePlan(c, n) { var pl = S.plans && S.plans[c.id] && S.plans[c.id][n]; return pl && pl.d ? fillPlan(c, n, pl) : makePlan(c, n); }
function renderPlan() {
  var box = $('#plan'); if (!box || !S.cur) return;
  var c = course(S.cur.course), n = S.cur.hole, pl = S.plans && S.plans[c.id] && S.plans[c.id][n], can = typeof canPlan === 'function' ? canPlan(c, n) : !!holeFacts(c, n);   /* v73: 지도 없는 홀도 스코어카드 거리로 */
  var h = '<div class="card planc"><div class="row" style="justify-content:space-between"><b>🧠 이 홀 공략</b>' + (pl ? '<button class="btn sm" id="planRe" style="height:32px">다시 만들기</button>' : '') + '</div>';
  if (pl) h += '<div class="plant">' + esc(pl.t) + '</div><div class="muted" style="font-size:14px">지도 자료와 책 원칙으로 Claude가 씀 · ' + pl.lv + '타 깨기 기준 · 나무·OB·경사는 코스에서 확인</div>';
  else if (!can) h += '<div class="muted">이 홀은 지도 자료도 스코어카드 거리도 없습니다. 공략집 「홀 자료」에서 홀 길이를 적으면 만들 수 있습니다.</div>';
  else h += '<button class="btn full" id="planMk" style="margin-top:6px">이 홀 공략 만들기 (Claude · 약 1센트)</button>';
  box.innerHTML = h + '<div class="muted" id="planOut"></div></div>';
  var run = function () { $('#planOut').textContent = 'Claude가 쓰는 중…'; makePlan(c, n).then(function () { if (view === 'hole') renderPlan(); }).catch(function (e) { if ($('#planOut')) $('#planOut').textContent = '만들지 못했습니다: ' + e.message; }); };
  if ($('#planMk')) $('#planMk').onclick = run;
  if ($('#planRe')) $('#planRe').onclick = run;
}
/* 코스 전체 미리 만들기 (집에서) */
function makeAllPlans(c, out) {
  out.textContent = '지도 자료를 받는 중…';
  return loadOSM(c).catch(function () { return null; }).then(function () {   /* v73: 지도를 못 받아도 스코어카드 거리로 만듦 */
    var ns = []; for (var i0 = 1; i0 <= (c.holes || 18); i0++) { var p0 = S.plans && S.plans[c.id] && S.plans[c.id][i0]; if (canPlan(c, i0) && !(p0 && p0.d && planOk(p0))) ns.push(i0); }
    var total = ns.length, done = 0, fail = 0;
    if (!total) { out.textContent = '만들 홀이 없습니다 (이미 다 만들었거나 지도 자료에 홀이 없음)'; return; }
    function next() {
      if (!ns.length) { out.textContent = '✓ ' + done + '개 홀 공략을 만들었습니다' + (fail ? ' (' + fail + '개 실패 — 다시 누르면 그 홀만 다시)' : '') + '. 홀 화면에서 봅니다.'; return; }
      var n = ns.shift(); out.textContent = 'Claude가 쓰는 중… ' + (done + fail + 1) + ' / ' + total + ' (' + n + '번 홀)';
      return completePlan(c, n).then(function () { done++; }, function () { fail++; }).then(next);
    }
    return next();
  });
}

/* ---------- ③ 홀 특징 (지도 자료 + 고도) ---------- */
function holeFeature(c, n) {
  var o = S.osm[c.id] && S.osm[c.id].holes[n], gr = greenOf(c.id, n); if (!o || !o.line || !gr) return '';
  var tee = o.line[0], d = greenDist(gr, tee), dl = dogleg(o), par = parOf(c.id, n), t = [];
  t.push('파' + par + ' · ' + d.c + '야드');
  t.push(dl ? dl.side + '으로 꺾임(' + dl.ang + '°)' : '곧은 홀');
  if (typeof loadElev === 'function') { loadElev([tee, gr.c]); var e1 = ELEV[ekey(tee)], e2 = ELEV[ekey(gr.c)]; if (e1 != null && e2 != null) { var ft = Math.round((e2 - e1) * 3.281); if (Math.abs(ft) >= 6) t.push((ft > 0 ? '오르막 ' : '내리막 ') + Math.abs(ft) + '피트'); else t.push('평지'); } }
  if (d.f != null) t.push('그린 깊이 ' + (d.b - d.f) + '야드');
  var hz = o.hz || [], nb = hz.filter(function (h) { return h.t === 'b'; }).length, nw = hz.filter(function (h) { return h.t === 'w'; }).length;
  if (nb || nw) t.push((nb ? '벙커 ' + nb : '') + (nb && nw ? ' · ' : '') + (nw ? '물 ' + nw : '')); else t.push('벙커·물 없음');
  /* 그린 둘레 벙커가 어느 쪽인지 */
  var gside = hazardsAhead(c.id, n, tee, gr.c).filter(function (h) { return h.t === 'b' && h.b >= d.c - 25; }).map(function (h) { return h.side; });
  if (gside.length) t.push('그린 ' + gside.filter(function (x, i, a) { return a.indexOf(x) === i; }).join('·') + ' 벙커');
  return t.join(' · ');
}

/* ---------- ④ GPS 지금 공략: 남은 거리·클럽 캐리·앞의 벙커·물로 계산 (Claude 없이) ---------- */
function carryOf(id) {
  var st = shotStats(id), k = clubOf(id);
  if (st.nC >= 3 && st.carry) return st.carry;
  if (k && k.baseC) return k.baseC;
  var a = clubAvg(id); return a ? Math.round(a.d * 0.9) : null;
}
function clubFor(target, noDr) { /* 총거리가 target에 가장 가까운 클럽 (noDr: 티가 아니면 드라이버 빼기) */
  var best = null; S.bag.forEach(function (k) { if (noDr && (/드라이버/.test(k.kind || '') || /^dr/i.test(k.id))) return; var a = clubAvg(k.id); if (!a) return; if (!best || Math.abs(a.d - target) < Math.abs(best.d - target)) best = { id: k.id, name: k.name, d: a.d, carry: carryOf(k.id) }; }); return best;
}
function liveStrategy() {
  var r = S.cur; if (!r) return null;
  var n = r.hole, c = course(r.course), H = r.holes[n], gr = greenOf(c.id, n), p = here();
  var o = S.osm[c.id] && S.osm[c.id].holes[n], tee = o && o.line ? o.line[0] : null;
  var far = p && gr && meters(p, gr.c) > 1500, from = (!p || far) ? tee : p; if (!gr || !from) return null;
  var d = greenDist(gr, from), pin = H.pin || 'c', pd = d.c;
  if (pin === 'f' && d.f != null) pd = Math.round((d.f + d.c) / 2);
  if (pin === 'b' && d.b != null) pd = Math.round((d.b + d.c) / 2);
  if (pd < 30) return null; /* 그린 옆·그린 위는 처방 카드가 맡음 */
  var plv = typeof playsLike === 'function' ? playsLike(pd, from, gr.c) : null, eff = plv ? plv.d : pd;
  var isTee = H.shots.length === 0, hz = hazardsAhead(c.id, n, from, gr.c), lines = [], longest = clubFor(999, !isTee);
  if (!longest) return { lines: ['「내 클럽」에 클럽 거리를 넣으면 공략이 나옵니다.'] };
  var maxD = longest.d, wedge = clubFor(100), par = parOf(c.id, n);
  var green = hz.filter(function (h) { return h.b >= pd - 25; }), route = hz.filter(function (h) { return h.b < pd - 25; });
  var safe = green.length ? '그린 ' + ({ '왼쪽': '오른쪽', '오른쪽': '왼쪽', '가운데': '가운데' })[green[0].side] : '그린 가운데';
  var check = function (k) { /* 이 클럽 캐리가 벙커·물에 떨어지나 */
    var cy = k.carry || Math.round(k.d * 0.9);
    return route.filter(function (h) { return cy >= h.f - 5 && cy <= h.b + 5; })[0];
  };
  var goFor = eff <= maxD + 5 && !(H.shots.length === 0 && par >= 4 && eff > 230);
  if (goFor) {
    var k = clubFor(eff, !isTee), bad = check(k);
    lines.push('🎯 <b>' + esc(k.name) + '</b>로 그린을 노림 — ' + safe + ' 겨냥' + (plv ? ' <small>(체감 ' + eff + ')</small>' : ''));
    if (bad) lines.push('⚠ 캐리 ' + (k.carry || '') + '야드가 ' + (bad.t === 'w' ? '물' : '벙커') + '(' + bad.side + ' 앞 ' + bad.f + '·넘기 ' + bad.b + ') 거리와 겹침 → ' + (bad.side === '가운데' ? (bad.t === 'w' ? '확실히 넘기거나 앞에 두기' : '넘기거나 앞에 두기') : bad.side + '으로 휘지 않게 반대쪽 겨냥'));
    if (green.length) lines.push('그린 둘레: ' + green.map(function (h) { return (h.t === 'w' ? '물 ' : '벙커 ') + h.side; }).join(', ') + ' — 짧게 치면 앞에서 굴려 올리기');
  } else {
    /* 레이업: 좋아하는 거리(약 100야드)를 남기기 */
    var leave = wedge ? Math.round(wedge.d) : 100, want = eff - leave, k2 = clubFor(Math.max(want, 60), !isTee);
    var bad2 = k2 && check(k2); if (bad2 && bad2.side !== '가운데') bad2 = null; /* 옆 위험은 겨냥으로 피함 */
    if (bad2) { var under = clubFor(bad2.f - 15, !isTee); if (under && under.d < k2.d) { k2 = under; } }
    var left = Math.max(0, Math.round(eff - (k2 ? k2.d : 0)));
    lines.push('🎯 한 번에 안 닿음 → <b>' + esc(k2 ? k2.name : '-') + '</b>로 ' + (k2 ? k2.d : '') + '야드 보내 <b>' + left + '야드</b> 남기기' + (wedge && Math.abs(left - wedge.d) <= 15 ? ' (' + esc(wedge.name) + ' 거리)' : ''));
    if (route.length) lines.push('가는 길: ' + route.slice(0, 2).map(function (h) { return (h.t === 'w' ? '물 ' : '벙커 ') + h.side + ' 앞 ' + h.f + '·넘기 ' + h.b; }).join(', ') + (bad2 ? ' — 그 앞에 두는 클럽으로 바꿈' : ''));
    lines.push('다음 샷은 ' + safe + ' 겨냥');
  }
  return { lines: lines, pd: pd, eff: eff, from: from, hz: hz, d: d };
}
var liveKey = '';
function renderLive() {
  var box = $('#liveS'); if (!box) return;
  var s = liveStrategy(), key = s ? s.lines.join('|') : '';
  if (key === liveKey && box.innerHTML) return; liveKey = key;
  var c = S.cur && course(S.cur.course), f = c ? holeFeature(c, S.cur.hole) : '';
  box.innerHTML = (f ? '<div class="feat">🏞 ' + esc(f) + '</div>' : '') + (s ? '<div class="rxnow" style="border-color:#C9A227"><div class="row" style="justify-content:space-between"><b>🧭 지금 공략</b><span class="muted" style="font-size:14px">내 자리·클럽 거리로 계산</span></div><div class="lvl">' + s.lines.map(function (x) { return '<div>' + x + '</div>'; }).join('') + '</div>' +
    '<button class="btn sm full" id="liveAsk" style="margin-top:6px">Claude에게 지금 공략 묻기 (약 1센트)</button><div class="plant" id="liveOut" style="font-size:14px"></div></div>' : '');
  if ($('#liveAsk')) $('#liveAsk').onclick = function () {
    var me = this; me.disabled = true; $('#liveOut').textContent = 'Claude가 생각하는 중…';
    var c2 = course(S.cur.course), n = S.cur.hole, pl = S.plans && S.plans[c2.id] && S.plans[c2.id][n];
    var msg = '[홀] ' + (holeFacts(c2, n) || '') + '\n[홀 특징] ' + holeFeature(c2, n) + (pl ? '\n[미리 세운 공략] ' + pl.t : '') +
      '\n[지금] 이 홀 ' + (S.cur.holes[n].shots.length + 1) + '번째 샷, 핀까지 ' + s.pd + '야드' + (s.eff !== s.pd ? ' (체감 ' + s.eff + ')' : '') + ', 앞의 위험: ' + (s.hz.map(function (h) { return (h.t === 'w' ? '물 ' : '벙커 ') + h.side + ' 앞 ' + h.f + '·넘기 ' + h.b; }).join(', ') || '없음') +
      '\n[앱 계산] ' + s.lines.map(function (x) { return x.replace(/<[^>]+>/g, ''); }).join(' / ') + '\n[내 클럽 평균 거리] ' + clubTable() + '\n[내 레벨] ' + rxLevel() + '타 깨기';
    askClaude([{ role: 'user', content: msg }], { system: BOOK + '\n\n[이번 일] 지금 이 샷 하나의 공략을 3줄로: ① 클럽과 겨냥 ② 피할 것 ③ 마음에 둘 한마디. 줄마다 40자 안팎, 야드로. 앱 계산이 맞으면 그대로 따르고, 다르면 이유를 짧게. 지도에 없는 것(나무·OB·경사)은 지어내지 않는다.', max_tokens: 300 })
      .then(function (t) { if ($('#liveOut')) $('#liveOut').textContent = t.trim(); me.disabled = false; }).catch(function (e) { if ($('#liveOut')) $('#liveOut').textContent = '묻지 못했습니다: ' + e.message; me.disabled = false; });
  };
}

/* ---------- v73: 모든 골프장 공략 현황 · 한 번에 채우기 ---------- */
function planStatus(c) {
  var P = (S.plans && S.plans[c.id]) || {}, N = c.holes || 18, have = 0, todo = [], no = [], nomap = [];
  for (var i = 1; i <= N; i++) { if (!holeFacts(c, i)) nomap.push(i); if (!canPlan(c, i)) no.push(i); else if (P[i] && P[i].d && planOk(P[i])) have++; else todo.push(i); }
  return { N: N, have: have, todo: todo, no: no, nomap: nomap };
}
var planAllRun = null;
function planAllSheet() {
  var cs = (typeof shownCourses === 'function' ? shownCourses() : COURSES), tot = 0;
  var rows = cs.map(function (c) { var st = planStatus(c); tot += st.todo.length;
    return '<button class="pal" data-pal="' + esc(c.id) + '"><b>' + esc(c.name) + '</b><span class="palb"><i style="width:' + Math.round(st.have / st.N * 100) + '%"></i></span><span class="paln num' + (st.todo.length ? '' : ' ok') + '">' + st.have + '/' + st.N + '</span>' +
      '<small>' + (st.todo.length ? '빠진 홀 ' + st.todo.join(',') : '다 됨 ✓') + (st.nomap.length && S.osm[c.id] ? ' · 지도 없는 홀 ' + st.nomap.join(',') : '') + '</small></button>'; }).join('');
  var x = '<div class="menuov" id="palOv"><div class="menupan"><div class="row" style="justify-content:space-between;margin-bottom:6px"><b style="font-size:20px">공략 현황</b><button class="btn sm" id="palX">닫기 ✕</button></div>' + rows +
    (tot ? '<button class="btn pri full" id="palGo" style="margin-top:8px">빠진 ' + tot + '홀 모두 채우기 · 약 ' + (tot * 3 >= 100 ? '$' + (tot * 3 / 100).toFixed(2) : tot * 3 + '센트') + '</button>' : '<div class="gdsum">모든 골프장 공략이 다 되었습니다 ✓</div>') +
    '<div class="muted" id="palOut" style="margin-top:6px">' + (planAllRun ? '채우는 중…' : (tot ? '홀마다 20초쯤 걸립니다. 화면을 켜 두세요. 중간에 멈춰도 만든 것은 남습니다.' : '')) + '</div></div></div>';
  var o = $('#palOv'); if (o) o.remove(); document.body.insertAdjacentHTML('beforeend', x);
  var close = function () { var q = $('#palOv'); if (q) q.remove(); };
  $('#palX').onclick = close; $('#palOv').onclick = function (e) { if (e.target.id === 'palOv') close(); };
  document.querySelectorAll('[data-pal]').forEach(function (b) { b.onclick = function () { if (S.cur || planAllRun) return; S.pick.course = b.dataset.pal; save(); close(); guideHole = 1; guideTab = ''; if (view === 'guide') guideScreen(); else go('guide'); }; });
  if ($('#palGo')) {
    if (planAllRun) $('#palGo').textContent = '멈추기';
    $('#palGo').onclick = function () {
      if (planAllRun) { planAllRun.stop = true; $('#palGo').textContent = '멈추는 중…'; return; }
      if (tot > 20 && !confirm('빠진 ' + tot + '홀을 채웁니다. 약 $' + (tot * 3 / 100).toFixed(2) + ', ' + Math.ceil(tot / 3) + '분쯤 걸립니다. 시작할까요?')) return;
      var run = planAllRun = { stop: false }, done = 0, fails = [], lastErr = '', q = cs.slice(), streak = 0, halted = false;
      $('#palGo').textContent = '멈추기';
      var say = function (t) { if ($('#palOut')) $('#palOut').textContent = t; };
      var end = function () { planAllRun = null; if ($('#palOv')) planAllSheet(); say((halted ? '세 홀이 잇달아 안 되어 멈췄습니다 — ' + (lastErr || '답이 끊김(서버 판 4 이상 필요)') + ' · ' : '') + done + '홀을 채웠습니다' + (fails.length ? ' · 안 된 홀 ' + fails.join(', ') + (lastErr ? ' (' + lastErr + ')' : '') : '')); if (view === 'guide') guideScreen(); };
      var nextC = function () {
        if (run.stop || !q.length) return end();
        var c = q.shift(); say(c.name + ' 지도 자료 확인 중…');
        loadOSM(c).catch(function () { return null; }).then(function () {
          var list = planStatus(c).todo, step = function () {
            if (run.stop || !list.length) return nextC();
            var k = list.shift(); say(c.name + ' ' + k + '번 홀 쓰는 중… (지금까지 ' + done + ' / ' + tot + ')');
            completePlan(c, k).then(function (p2) { if (planOk(p2)) { done++; streak = 0; } else { fails.push(c.ab + k); streak++; } }, function (e) { fails.push(c.ab + k); lastErr = e.message; streak++; }).then(function () { if (streak >= 3) { run.stop = true; halted = true; } step(); });   /* v76: 세 홀이 잇달아 안 되면 멈추고 까닭을 보임 */
          };
          step();
        });
      };
      nextC();
    };
  }
}
