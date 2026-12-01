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
  return '<span class="pll">체감 <b class="num">' + pl.d + '</b></span>' + (pl.parts.length ? '<span class="muted">' + esc(pl.parts.join(' · ')) + '</span>' : '') + (pl.cross ? '<span class="muted">· ' + esc(pl.cross) + '</span>' : '') + '<span class="muted" style="font-size:11px">(어림 규칙)</span>';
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
