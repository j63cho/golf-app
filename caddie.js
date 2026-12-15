/* 내 골프 — 캐디: 체감 거리(바람·기온·높낮이) · 티샷 미스 방향 겨냥
   날씨·고도: Open-Meteo 무료 자료(열쇠 필요 없음). 계산은 골프에서 흔히 쓰는 어림 규칙:
   · 높낮이: 3피트(1야드) 오르면 1야드 더
   · 기온: 70°F에서 10°F 내려갈 때마다 150야드 샷 기준 2야드 더 (거리에 비례)
   · 바람: 맞바람 1mph마다 1% 더, 뒷바람 1mph마다 0.5% 덜 */

var WX = null, wxBusy = false, ELEV = {}, elevBusy = {};
function bearing(a, b) { var v = xy(b, a); return (Math.atan2(v[0], v[1]) * 180 / Math.PI + 360) % 360; } /* 북=0, 동=90 */
function loadWx(p) {
  if (!p || wxBusy) return;
  if (WX && Date.now() - WX.t < 10 * 60000 && meters(p, [WX.lat, WX.lng]) < 5000) return;
  wxBusy = true;
  fetch('https://api.open-meteo.com/v1/forecast?latitude=' + p[0].toFixed(4) + '&longitude=' + p[1].toFixed(4) + '&current=temperature_2m,wind_speed_10m,wind_direction_10m,wind_gusts_10m&wind_speed_unit=mph&temperature_unit=fahrenheit')
    .then(function (r) { return r.json(); })
    .then(function (j) { var c = j.current; WX = { lat: p[0], lng: p[1], t: Date.now(), temp: c.temperature_2m, wind: c.wind_speed_10m, gust: c.wind_gusts_10m, from: c.wind_direction_10m }; wxBusy = false; if (view === 'hole') updateHole(); })
    .catch(function () { wxBusy = false; WX = WX || { t: Date.now(), fail: 1 }; });
}
function ekey(p) { return p[0].toFixed(4) + ',' + p[1].toFixed(4); }
function loadElev(pts) {
  var need = pts.filter(function (p) { var k = ekey(p); return ELEV[k] == null && !elevBusy[k]; });
  if (!need.length) return;
  need.forEach(function (p) { elevBusy[ekey(p)] = 1; });
  fetch('https://api.open-meteo.com/v1/elevation?latitude=' + need.map(function (p) { return p[0].toFixed(4); }).join(',') + '&longitude=' + need.map(function (p) { return p[1].toFixed(4); }).join(','))
    .then(function (r) { return r.json(); })
    .then(function (j) { (j.elevation || []).forEach(function (e, i) { ELEV[ekey(need[i])] = e; delete elevBusy[ekey(need[i])]; }); if (view === 'hole') updateHole(); })
    .catch(function () { need.forEach(function (p) { delete elevBusy[ekey(p)]; }); });
}
/* 체감 거리: 실제 거리 d, 내 자리 from, 겨냥 gc → {d, parts:[...], cross} */
function playsLike(d, from, gc) {
  if (S.plOff || !d || d < 40 || !from || !gc) return null;
  loadWx(from); loadElev([from, gc]);
  var parts = [], add = 0, cross = '';
  var e1 = ELEV[ekey(from)], e2 = ELEV[ekey(gc)];
  if (e1 != null && e2 != null) {
    var ft = (e2 - e1) * 3.281;
    if (Math.abs(ft) >= 6) { var a = Math.round(ft / 3); add += a; parts.push((a > 0 ? '오르막 ' : '내리막 ') + Math.round(Math.abs(ft)) + '피트 ' + (a > 0 ? '+' : '') + a); }
  }
  if (WX && !WX.fail) {
    var t = WX.temp;
    var ta = Math.round((70 - t) / 10 * 2 * d / 150);
    if (Math.abs(ta) >= 2) { add += ta; parts.push(Math.round(t) + '°F ' + (ta > 0 ? '+' : '') + ta); }
    if (WX.wind >= 3) {
      var th = (WX.from - bearing(from, gc)) * Math.PI / 180;
      var head = WX.wind * Math.cos(th), side = WX.wind * Math.sin(th);
      var wa = head > 0 ? Math.round(d * head / 100) : Math.round(d * head * 0.5 / 100);
      if (Math.abs(wa) >= 2) { add += wa; parts.push((head > 0 ? '맞바람 ' : '뒷바람 ') + Math.round(Math.abs(head)) + 'mph ' + (wa > 0 ? '+' : '') + wa); }
      if (Math.abs(side) >= 4) cross = '바람 ' + (side > 0 ? '오른쪽→왼쪽 ' : '왼쪽→오른쪽 ') + Math.round(Math.abs(side)) + 'mph' + (WX.gust > WX.wind + 8 ? ' (돌풍 ' + Math.round(WX.gust) + ')' : '');
    }
  }
  if (!parts.length && !cross) return null;
  return { d: d + add, add: add, parts: parts, cross: cross };
}
function plHtml(pl) {
  if (!pl) return '';
  return '<span class="pll">체감 <b class="num">' + du(pl.d) + '</b></span>' + (pl.parts.length ? '<span class="muted">' + esc(pl.parts.join(' · ')) + '</span>' : '') + (pl.cross ? '<span class="muted">· ' + esc(pl.cross) + '</span>' : '') + '<span class="muted" style="font-size:11px">(어림 규칙)</span>';
}

/* 티샷 미스 방향 → 겨냥 */
function teePattern() {
  var tf = { L: 0, F: 0, R: 0 }, n = 0;
  S.rounds.concat(S.cur ? [S.cur] : []).forEach(function (r) { Object.keys(r.holes).forEach(function (k) { var t = r.holes[k].tee; if (t && tf[t] != null) { tf[t]++; n++; } }); });
  if (n < 8) return null;
  var L = tf.L / n, R = tf.R / n;
  if (R >= 0.4 && R - L >= 0.15) return { side: '오른쪽', pct: Math.round(R * 100), n: n, aim: '페어웨이 왼쪽 3분의 1을 겨냥' };
  if (L >= 0.4 && L - R >= 0.15) return { side: '왼쪽', pct: Math.round(L * 100), n: n, aim: '페어웨이 오른쪽 3분의 1을 겨냥' };
  return null;
}

/* ---------- 네모(더블보기)가 시작된 곳 — 「90타 깨기」 부록 E 방식 ---------- */
var LOSS = {
  tee: { t: '티샷', ch: '3장', q: '티샷 미스 페어웨이 드라이버 방향' },
  pen: { t: '벌타·트러블', ch: '3장', q: '벌타 OB 트러블 레이업' },
  appr: { t: '어프로치 (100야드 밖)', ch: '1장', q: '아이언 접촉 거리 그린 적중' },
  wedge: { t: '웨지 (100야드 안)', ch: '4장', q: '웨지 거리 나누기 100야드 안' },
  short: { t: '숏게임 (그린 옆)', ch: '5장', q: '칩샷 벙커 그린 주변 업앤다운' },
  putt: { t: '퍼팅 (3퍼트)', ch: '7장', q: '3퍼트 거리감 긴 퍼트' },
  mind: { t: '실수 다음의 마음', ch: '10장', q: '보기 다음 더블보기 실수 뒤 마음' }
};
function lossOf(r, n) {
  var H = r.holes[n]; if (!H || !H.done || H.score - H.par < 2) return null;
  if (H.pen > 0) return H.tee && H.tee !== 'F' ? 'tee' : 'pen';
  if (H.putts >= 3) return 'putt';
  var gr = greenOf(r.course, n);
  if (gr && H.shots && H.shots.length) {
    var near = 0, wedge = 0;
    H.shots.forEach(function (s, i) { if (i === 0) return; var d = yards([s.lat, s.lng], gr.c); if (d <= 35) near++; else if (d <= 100) wedge++; });
    if (near >= 2) return 'short';
    if (wedge >= 2) return 'wedge';
  }
  if (H.tee === 'L' || H.tee === 'R') return 'tee';
  return 'appr';
}
function lossReport(rounds) {
  var cnt = {}, total = 0, in100 = 0, holes = 0, afterBog = 0;
  rounds.forEach(function (r) {
    var c = course(r.course), prevBog = false;
    for (var n = 1; n <= c.holes; n++) {
      var H = r.holes[n]; if (!H || !H.done) { prevBog = false; continue; }
      holes++;
      var k = lossOf(r, n); if (k) { cnt[k] = (cnt[k] || 0) + 1; total++; if (prevBog) afterBog++; }
      prevBog = H.score - H.par === 1;
      var gr = greenOf(r.course, n);
      if (gr) (H.shots || []).forEach(function (s) { if (yards([s.lat, s.lng], gr.c) <= 100) in100++; });
    }
  });
  if (afterBog >= 2) cnt.mind = afterBog;
  var list = Object.keys(cnt).map(function (k) { return { k: k, n: cnt[k] }; }).sort(function (a, b) { return b.n - a.n; });
  return { list: list, total: total, holes: holes, in100: holes ? Math.round(in100 / holes * 18) : 0, afterBog: afterBog };
}
function lossCard() {
  var rs = S.rounds.filter(function (r) { return roundSum(r).played >= 9; }).slice(-3);
  if (!rs.length) return '<div class="card muted">9홀 이상 기록한 라운드가 생기면 「네모가 시작된 곳」이 나옵니다.</div>';
  var R = lossReport(rs), max = R.list.length ? R.list[0].n : 1;
  var h = '<div class="card"><div class="row" style="justify-content:space-between"><b>네모가 시작된 곳</b><span class="muted">최근 ' + rs.length + '라운드 · 「90타 깨기」 부록 E</span></div>';
  h += '<p class="muted" style="margin:4px 0 8px">더블보기 이상 ' + R.total + '홀에서, 한 타가 더해진 첫 샷을 기록으로 가렸습니다. 맨 위가 지금 연습할 곳입니다.</p>';
  h += R.list.length ? R.list.map(function (x, i) { var L = LOSS[x.k];
    return '<div class="lossr"><div class="row" style="justify-content:space-between"><span>' + (i === 0 ? '<b>' : '') + L.t + (i === 0 ? '</b>' : '') + '</span><span class="num"><b>' + x.n + '</b>홀</span></div><div class="lossb"><i style="width:' + Math.round(x.n / max * 100) + '%;' + (i === 0 ? 'background:var(--red)' : '') + '"></i></div>' +
      '<button class="srcb" data-lch="' + L.ch + '" style="margin-top:4px">📖 90타 깨기 ' + L.ch + '</button></div>'; }).join('') : '<div class="muted">더블보기 홀이 없습니다. 잘하셨습니다.</div>';
  h += '<table class="t" style="margin-top:8px"><tr><td>100야드 안 샷 (18홀)</td><td class="num"' + (R.in100 >= 18 ? ' style="color:var(--red);font-weight:700"' : '') + '>' + R.in100 + '</td><td class="muted" style="font-size:12px">18개 이상이면 4장</td></tr>' +
    '<tr><td>보기 다음 더블보기</td><td class="num"' + (R.afterBog >= 2 ? ' style="color:var(--red);font-weight:700"' : '') + '>' + R.afterBog + '</td><td class="muted" style="font-size:12px">두 번 이상이면 10장</td></tr></table>';
  h += '<p class="muted" style="font-size:11px">100야드 안 샷은 샷 기록(위치)이 있는 홀만 셉니다.</p>';
  var pr = S.practice;
  h += '<div class="lbl">다음 연습 계획</div>' + (pr ? '<div class="plant">' + esc(pr.t) + '</div><div class="muted" style="font-size:11px">' + new Date(pr.at).toLocaleDateString('ko-KR') + ' · 책 드릴로 Claude가 씀</div>' : '') +
    '<button class="btn full" id="prBtn" style="margin-top:6px">' + (pr ? '연습 계획 다시 만들기' : '연습 계획 만들기 (Claude · 책 드릴 3가지)') + '</button><div class="muted" id="prOut"></div></div>';
  return h;
}
function bindLoss() {
  document.querySelectorAll('[data-lch]').forEach(function (b) { b.onclick = function () { rxOpenRef('s90', b.dataset.lch); }; });
  var b = $('#prBtn'); if (!b) return;
  b.onclick = function () {
    var rs = S.rounds.filter(function (r) { return roundSum(r).played >= 9; }).slice(-3), R = lossReport(rs);
    var top = R.list.slice(0, 2).map(function (x) { return LOSS[x.k]; });
    if (!top.length) { $('#prOut').textContent = '더블보기 홀이 없어 연습 계획을 만들 거리가 없습니다.'; return; }
    b.disabled = true; $('#prOut').textContent = '책에서 드릴을 찾는 중…';
    var q = top.map(function (t) { return t.q; }).join(' ') + ' 드릴 연습';
    bookContext(q).catch(function () { return { text: '', src: [] }; }).then(function (bc) {
      $('#prOut').textContent = 'Claude가 연습 계획을 쓰는 중…';
      var msg = '최근 ' + rs.length + '라운드에서 더블보기 이상 ' + R.total + '홀. 네모가 시작된 곳: ' + R.list.map(function (x) { return LOSS[x.k].t + ' ' + x.n + '홀'; }).join(', ') + '. 100야드 안 샷 18홀 환산 ' + R.in100 + '개, 보기 다음 더블보기 ' + R.afterBog + '번.\n[내 클럽 평균 거리] ' + clubTable();
      var sys = BOOK + (bc.text ? '\n\n[책 발췌]\n' + bc.text : '') + '\n\n[이번 일] 다음 연습장 한 번(약 1시간)에 할 연습 계획을 쓴다. 맨 위 부문부터, 책에 있는 드릴만 3가지. 줄마다 「드릴 이름 — 몇 개·어떻게 — 성공 기준」, 45자 안팎. 마지막 줄에 출처(책·장). 다른 말 없이.';
      return askClaude([{ role: 'user', content: msg }], { system: sys, max_tokens: 500 });
    }).then(function (t) { S.practice = { t: t.trim(), at: Date.now() }; save(); if (view === 'stats') stats(); })
      .catch(function (e) { b.disabled = false; $('#prOut').textContent = '만들지 못했습니다: ' + e.message; });
  };
}
