/* 내 골프 — 홀 자료표 (2026-12-19, v51)
   지도 자료(홀 선·그린·벙커·물)로 앱이 직접 계산하는 숫자: 도그렉 모서리까지·모서리에서 그린까지,
   벙커·물 앞/넘기(홀 선을 따라 잰 티에서의 거리), 드라이버가 떨어지는 곳과 남는 거리, 끊어 가는 클럽.
   Claude 없이 늘 보이고, 자세한 공략을 쓸 때 Claude에게 이 숫자를 그대로 넘긴다. */

/* 홀 선(티→…→그린 가운데)을 평면 좌표(미터)로 */
function hdLine(o, gr) {
  var pts = o.line.slice();
  if (gr && meters(pts[pts.length - 1], gr.c) > 8) pts.push(gr.c);
  var org = pts[0], P = pts.map(function (q) { return xy(q, org); }), cum = [0];
  for (var i = 1; i < P.length; i++) cum.push(cum[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  return { pts: pts, P: P, cum: cum, org: org, len: cum[cum.length - 1] };
}
/* 한 점을 홀 선에 비춰: 티에서 선을 따라 간 거리 s(미터), 선에서 옆으로 떨어진 거리 lat(+는 왼쪽) */
function hdProj(L, q) {
  var Q = xy(q, L.org), best = null;
  for (var i = 0; i < L.P.length - 1; i++) {
    var a = L.P[i], b = L.P[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy || 1, t = ((Q[0] - a[0]) * dx + (Q[1] - a[1]) * dy) / l2;
    if (i === 0) t = Math.min(t, 1); else if (i === L.P.length - 2) t = Math.max(t, 0); else t = Math.max(0, Math.min(1, t));
    var x = a[0] + t * dx, y = a[1] + t * dy, d = Math.hypot(Q[0] - x, Q[1] - y), sl = Math.sqrt(l2);
    var cr = (dx * (Q[1] - a[1]) - dy * (Q[0] - a[0])) / sl;
    if (!best || d < best.d) best = { d: d, s: L.cum[i] + t * sl, lat: cr };
  }
  return best;
}
/* 홀 선 위 s미터 자리의 [위도, 경도] */
function hdAt(L, s) {
  s = Math.max(0, Math.min(L.len, s));
  for (var i = 0; i < L.P.length - 1; i++) if (s <= L.cum[i + 1] || i === L.P.length - 2) {
    var seg = (L.cum[i + 1] - L.cum[i]) || 1, t = (s - L.cum[i]) / seg, a = L.pts[i], b = L.pts[i + 1];
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  }
  return L.pts[L.pts.length - 1];
}
/* 도그렉 모서리: 홀 선에서 가장 크게 꺾이는 점 */
function hdCorner(L) {
  var best = null;
  for (var i = 1; i < L.P.length - 1; i++) {
    var a = L.P[i - 1], m = L.P[i], b = L.P[i + 1], v1 = [m[0] - a[0], m[1] - a[1]], v2 = [b[0] - m[0], b[1] - m[1]];
    var cr = v1[0] * v2[1] - v1[1] * v2[0], dt = v1[0] * v2[0] + v1[1] * v2[1], ang = Math.abs(Math.atan2(cr, dt) * 180 / Math.PI);
    if (ang >= 18 && (!best || ang > best.ang)) best = { i: i, ang: Math.round(ang), side: cr > 0 ? '왼쪽' : '오른쪽', s: L.cum[i] };
  }
  if (!best) return null;
  best.yd = Math.round(best.s * YD); best.toG = Math.round((L.len - best.s) * YD); best.pt = L.pts[best.i];
  return best;
}
/* 벙커·물을 홀 선을 따라: 앞(닿는 거리)·넘기(넘는 거리)·쪽·선에서 떨어진 거리 */
function hdHazards(o, L) {
  if (!o.hz) return [];
  var out = [];
  o.hz.forEach(function (h) {
    var al = [], la = [], dmin = 1e9;
    dens(h.pts, 5).forEach(function (q) { var p = hdProj(L, q); al.push(p.s); la.push(p.lat); dmin = Math.min(dmin, p.d); });
    var f = Math.min.apply(null, al), b = Math.max.apply(null, al), l1 = Math.min.apply(null, la), l2 = Math.max.apply(null, la);
    if (b < 20 || f > L.len + 15) return;
    var cross = l1 <= 0 && l2 >= 0, off = cross ? 0 : Math.min(Math.abs(l1), Math.abs(l2));
    if (off > 40) return;
    var side = cross ? '가운데' : (l1 > 0 ? '왼쪽' : '오른쪽');
    out.push({ t: h.t, f: Math.round(Math.max(0, f) * YD), b: Math.round(b * YD), side: side, off: Math.round(off * YD), green: b * YD >= L.len * YD - 35 && f * YD >= L.len * YD - 70 });
  });
  out.sort(function (a, b) { return a.f - b.f; });
  return out;
}
/* v78: 홀 선을 따라 s(m) 간 곳에서 옆으로 lat(m) 떨어진 점 — 왼쪽이 +, 오른쪽이 − */
function hdOffPt(L, s, lat) {
  var p = hdAt(L, s), p0 = hdAt(L, Math.max(0, s - 15)), k = Math.cos(p[0] * Math.PI / 180) * 111320;
  var dx = (p[1] - p0[1]) * k, dy = (p[0] - p0[0]) * 111320, l = Math.sqrt(dx * dx + dy * dy) || 1;
  return [p[0] + (dx / l) * lat / 111320, p[1] + (-dy / l) * lat / k];
}
function hdDriver() {
  var dr = null; S.bag.forEach(function (k) { if (!dr && (/드라이버/.test(k.kind || '') || /드라이버/.test(k.name || '') || /^dr/i.test(k.id))) dr = k; });
  if (!dr && typeof clubFor === 'function') { var l = clubFor(999, false); if (l) dr = clubOf(l.id); }
  if (!dr) return null; var a = clubAvg(dr.id); if (!a) return null;
  return { id: dr.id, name: dr.name, d: a.d, carry: (typeof carryOf === 'function' && carryOf(dr.id)) || Math.round(a.d * 0.9) };
}
/* 총거리가 max 이하인 클럽 중 가장 긴 것 (드라이버 빼고) */
function hdClubUnder(max) {
  var best = null; S.bag.forEach(function (k) { if (/드라이버/.test(k.kind || '') || /드라이버/.test(k.name || '') || /^dr/i.test(k.id) || /퍼터/.test(k.name || '')) return; var a = clubAvg(k.id); if (!a || a.d > max) return; if (!best || a.d > best.d) best = { id: k.id, name: k.name, d: a.d }; });
  return best;
}

/* 숲(나무): 홀 선 가까이(40m) 있는 부분이 어느 쪽, 티에서 몇 야드부터 몇 야드까지 */
function hdTrees(o, L) {
  if (!o.tr || !o.tr.length) return [];
  var seg = { '왼쪽': [], '오른쪽': [] };
  o.tr.forEach(function (h) {
    var near = dens(h.pts, 12).map(function (q) { return hdProj(L, q); }).filter(function (p) { return p.d <= 40 && p.s > 20 && p.s < L.len + 10; });
    ['왼쪽', '오른쪽'].forEach(function (sd) {
      var al = near.filter(function (p) { return sd === '왼쪽' ? p.lat > 0 : p.lat < 0; }).map(function (p) { return p.s * YD; });
      if (al.length >= 2) seg[sd].push([Math.round(Math.min.apply(null, al)), Math.round(Math.max.apply(null, al))]);
    });
  });
  var out = [];
  Object.keys(seg).forEach(function (sd) {
    var a = seg[sd].sort(function (x, y) { return x[0] - y[0]; }), m = [];
    a.forEach(function (r) { if (m.length && r[0] <= m[m.length - 1][1] + 20) m[m.length - 1][1] = Math.max(m[m.length - 1][1], r[1]); else m.push(r.slice()); });
    m.filter(function (r) { return r[1] - r[0] >= 25; }).forEach(function (r) { out.push({ side: sd, f: r[0], b: r[1] }); });
  });
  return out.sort(function (a, b) { return a.f - b.f; });
}
/* 높이(미터) 받기: Open-Meteo 고도(약 90m 격자라 대략) */
function hdElev(pts) {
  if (typeof ELEV === 'undefined') return Promise.resolve();
  var need = pts.filter(function (p) { return ELEV[ekey(p)] == null; });
  if (!need.length) return Promise.resolve();
  return fetch('https://api.open-meteo.com/v1/elevation?latitude=' + need.map(function (p) { return p[0].toFixed(4); }).join(',') + '&longitude=' + need.map(function (p) { return p[1].toFixed(4); }).join(','))
    .then(function (r) { return r.json(); }).then(function (j) { (j.elevation || []).forEach(function (e, i) { ELEV[ekey(need[i])] = e; }); }).catch(function () {});
}
function hdKeyPts(c, n) {
  var o = S.osm[c.id] && S.osm[c.id].holes[n], gr = greenOf(c.id, n); if (!o || !o.line || !gr) return [];
  var L = hdLine(o, gr), dr = hdDriver(), cor = hdCorner(L), land = dr ? Math.min(dr.d / YD, L.len - 30) : (cor ? cor.s : L.len / 2);
  return [L.pts[0], parOf(c.id, n) === 3 ? null : hdAt(L, land), gr.c].filter(Boolean);
}
/* USGS 정밀 높이(1m 레이저 측량, 미국): 티·떨어지는 곳·그린, 그린 앞·뒤·왼쪽·오른쪽 → 그린 기울기 */
function epqs(p) {
  return fetch('https://epqs.nationalmap.gov/v1/json?x=' + p[1].toFixed(6) + '&y=' + p[0].toFixed(6) + '&units=Feet&wkid=4326')
    .then(function (r) { return r.json(); }).then(function (j) { var v = +j.value; return isFinite(v) && v > -1000 ? v : NaN; }).catch(function () { return NaN; });
}
function hdOff(org, east, north) { return [org[0] + north / 110540, org[1] + east / (Math.cos(org[0] * Math.PI / 180) * 111320)]; }
function hdGreenPts(gr, L) {
  var gd = hdGreenDim(gr, L); if (!gd) return null;
  var a = hdAt(L, Math.max(0, L.len - 60)), org = gr.c, A = xy(a, org), l = Math.hypot(A[0], A[1]) || 1, ux = -A[0] / l, uy = -A[1] / l;
  var ad = gd.dp / YD * 0.35, aw = gd.wd / YD * 0.35;
  return { F: hdOff(org, -ux * ad, -uy * ad), B: hdOff(org, ux * ad, uy * ad), Lf: hdOff(org, -uy * aw, ux * aw), R: hdOff(org, uy * aw, -ux * aw), dfb: 2 * ad * 3.281, dlr: 2 * aw * 3.281 };
}
var hdBusy = {};
function hdUsgs(c, n) {
  S.gsl = S.gsl || {}; S.gsl[c.id] = S.gsl[c.id] || {};
  if (S.gsl[c.id][n] || hdBusy[c.id + n]) return Promise.resolve();
  var o = S.osm[c.id] && S.osm[c.id].holes[n], gr = greenOf(c.id, n); if (!o || !o.line || !gr) return Promise.resolve();
  var L = hdLine(o, gr), kp = hdKeyPts(c, n), gp = hdGreenPts(gr, L), pts = kp.slice(); if (gp) pts = pts.concat([gp.F, gp.B, gp.Lf, gp.R]);
  hdBusy[c.id + n] = 1;
  return Promise.all(pts.map(epqs)).then(function (v) {
    delete hdBusy[c.id + n];
    if (v.slice(0, kp.length).some(isNaN)) return;                       /* 미국 밖이거나 자료 없음 */
    var r = { el: v.slice(0, kp.length).map(function (x) { return Math.round(x * 10) / 10; }), at: Date.now() };
    if (gp) { var g = v.slice(kp.length); if (!g.some(isNaN)) { r.fb = Math.round((g[1] - g[0]) * 10) / 10; r.lr = Math.round((g[3] - g[2]) * 10) / 10; r.dfb = Math.round(gp.dfb); r.dlr = Math.round(gp.dlr); } }
    S.gsl[c.id][n] = r; save();
  });
}
function holeDataReady(c, n) { try { return Promise.all([hdElev(hdKeyPts(c, n)), hdUsgs(c, n)]).catch(function (e) { console.error(e); }); } catch (e) { console.error(e); return Promise.resolve(); } }
function hdElevSig(c, n) { var g = S.gsl && S.gsl[c.id] && S.gsl[c.id][n]; return (g ? 'u' + g.at : '') + (typeof ELEV === 'undefined' ? '' : hdKeyPts(c, n).map(function (p) { return ELEV[ekey(p)]; }).join(',')); }
function gslText(g) {
  if (!g || g.fb == null) return null;
  var t = [], pc = function (d, dist) { return dist ? Math.round(Math.abs(d) / dist * 1000) / 10 : 0; };
  if (Math.abs(g.fb) >= 0.3) t.push((g.fb > 0 ? '뒤가 ' : '앞이 ') + Math.abs(g.fb).toFixed(1) + '피트 높음'); 
  if (Math.abs(g.lr) >= 0.3) t.push((g.lr > 0 ? '오른쪽이 ' : '왼쪽이 ') + Math.abs(g.lr).toFixed(1) + '피트 높음');
  var ai = '그린 기울기(USGS 1m 레이저 측량, 그린 안 앞·뒤 ' + g.dfb + '피트, 좌·우 ' + g.dlr + '피트 사이): 뒤-앞 ' + (g.fb >= 0 ? '+' : '') + g.fb + '피트(약 ' + pc(g.fb, g.dfb) + '%), 오른쪽-왼쪽 ' + (g.lr >= 0 ? '+' : '') + g.lr + '피트(약 ' + pc(g.lr, g.dlr) + '%)';
  if (!t.length) return { v: '거의 평평', ai: ai + ' — 거의 평평' };
  var low = [g.fb >= 0.3 ? '앞' : (g.fb <= -0.3 ? '뒤' : ''), g.lr >= 0.3 ? '왼쪽' : (g.lr <= -0.3 ? '오른쪽' : '')].filter(Boolean).join('·');
  return { v: t.join(' · '), ai: ai + ' — 낮은 쪽: ' + low + ' (핀보다 낮은 쪽에 두면 오르막 퍼트)' };
}

/* ---------- 내가 아는 것(목사님 메모): 지도에 없는 물·OB·숲·높낮이·그린 경사 ---------- */
var HN_KIND = [['w', '물'], ['ob', 'OB'], ['tr', '숲'], ['b', '벙커'], ['up', '오르막'], ['dn', '내리막'], ['g', '그린']];
var HN_SIDE = ['왼쪽', '오른쪽', '가로질러', '가운데'];
var HN_GREEN = ['뒤가 높음', '앞이 높음', '왼쪽이 높음', '오른쪽이 높음', '2단 그린', '빠름', '느림', '작음'];
function hnOf(cid, n) { return (S.hnotes && S.hnotes[cid] && S.hnotes[cid][n]) || null; }
function hnKind(k) { for (var i = 0; i < HN_KIND.length; i++) if (HN_KIND[i][0] === k) return HN_KIND[i][1]; return k; }
function hnText(it) { return hnKind(it.k) + (it.s ? ' ' + it.s : '') + (it.f != null ? ' ' + du(it.f) + (it.b != null ? '~' + du(it.b) : '') : ''); }
function canPlan(c, n) { var m = hnOf(c.id, n); return !!holeFacts(c, n) || !!(m && m.len) || !!(typeof cardYd === 'function' && cardYd(c.id, n)); }   /* v65: 지도가 없어도 스코어카드 거리가 있으면 공략 */
/* 그린 크기: 들어오는 쪽에서 본 깊이(앞~뒤)와 폭 */
function hdGreenDim(gr, L) {
  if (!gr || !gr.poly || gr.poly.length < 3) return null;
  var a = hdAt(L, Math.max(0, L.len - 60)), org = gr.c, A = xy(a, org), l = Math.hypot(A[0], A[1]) || 1, ux = -A[0] / l, uy = -A[1] / l, al = [], la = [];
  gr.poly.forEach(function (q) { var P = xy(q, org); al.push(P[0] * ux + P[1] * uy); la.push(-P[0] * uy + P[1] * ux); });
  var dp = Math.round((Math.max.apply(null, al) - Math.min.apply(null, al)) * YD), wd = Math.round((Math.max.apply(null, la) - Math.min.apply(null, la)) * YD);
  var shape = dp > wd * 1.3 ? '앞뒤로 긴 그린' : (wd > dp * 1.3 ? '옆으로 넓은 그린' : '둥근 편');
  return { dp: dp, wd: wd, shape: shape, size: dp < 22 ? '작은 그린' : (dp > 38 ? '큰 그린' : '') };
}
function hdPutt(c, n) {
  if (typeof holeHist !== 'function') return null;
  var h = holeHist(c.id, n, S.cur && S.cur.id); if (!h.n) return null;
  return { n: h.n, avg: Math.round(h.putts / h.n * 10) / 10, p3: h.p3 };
}
/* 지도 자료가 없는 홀: 목사님이 적은 길이와 메모만으로 */
function memoData(c, n, m) {
  var rows = [], ai = [], par = parOf(c.id, n);
  if (m.len) { rows.push({ k: '그린까지', v: du(m.len) + (UM() ? '미터' : '야드') + ' (내가 적은 길이)' }); ai.push('지도 자료 없음. 홀 길이(목사님이 적음) ' + m.len + '야드, 파' + par); }
  var its = m.items || [];
  if (its.length) { rows.push({ k: '내 메모', v: its.map(hnText).join(' · '), t: 'sp' }); ai.push('목사님이 직접 적은 특이점(가장 믿을 만함, 거리는 티에서 야드): ' + its.map(function (it) { return hnKind(it.k) + (it.s ? ' ' + it.s : '') + (it.f != null ? ' ' + it.f + (it.b != null ? '~' + it.b : '') + '야드' : ''); }).join(', ')); }
  var pt = hdPutt(c, n);
  if (pt) { rows.push({ k: '지난 퍼트', v: '평균 ' + pt.avg + (pt.p3 ? ' · 3퍼트 ' + pt.p3 + '번' : '') }); ai.push('이 홀 지난 ' + pt.n + '번 평균 퍼트 ' + pt.avg + (pt.p3 ? ', 3퍼트 ' + pt.p3 + '번' : '')); }
  if (!rows.length) return null;
  return { rows: rows, text: ai.join('\n'), par: par, tot: m.len || null, cor: null, hz: [], memoOnly: true };
}

/* v73: 지도 자료가 없는 홀 — 스코어카드 길이·파·핸디캡과 내 클럽 거리로 홀 자료를 만듦 */
function cardData(c, n, m) {
  var yd = typeof cardYd === 'function' ? cardYd(c.id, n) : null, len = (m && m.len) || yd;
  if (!len) return m ? memoData(c, n, m) : null;
  var par = parOf(c.id, n), hc = hcpOf(c.id, n), u = UM() ? '미터' : '야드', rows = [], ai = [];
  rows.push({ k: '홀 길이', v: du(len) + u + (m && m.len ? ' (내가 적은 길이)' : ' (스코어카드 화이트 티)') });
  ai.push('지도 자료 없음. 홀 길이 ' + len + '야드' + (m && m.len ? '(목사님이 적음)' : '(스코어카드 화이트 티)') + ', 파' + par);
  if (hc) rows.push({ k: '어려움', v: '핸디캡 ' + hc + (hc <= 6 ? ' · 어려운 홀' : (hc >= 13 ? ' · 쉬운 홀' : ' · 보통')) });
  if (typeof clubFor === 'function') {
    if (par === 3) { var k3 = clubFor(len); if (k3) rows.push({ k: '티샷', v: k3.name + ' (평균 ' + du(k3.d) + ')' }); }
    else { var dr = clubFor(999), left = dr ? Math.max(0, len - dr.d) : null, k2 = dr && left > 30 ? clubFor(left, true) : null;
      if (dr) rows.push({ k: '티샷', v: dr.name + ' ' + du(dr.d) + ' → ' + du(left) + ' 남음' + (k2 ? (left > k2.d + 15 ? ' (한 번에 안 닿음)' : ' (' + k2.name + ')') : '') }); }
  }
  var its = (m && m.items) || [];
  if (its.length) { rows.push({ k: '내 메모', v: its.map(hnText).join(' · '), t: 'sp' }); ai.push('목사님이 직접 적은 특이점(가장 믿을 만함, 거리는 티에서 야드): ' + its.map(function (it) { return hnKind(it.k) + (it.s ? ' ' + it.s : '') + (it.f != null ? ' ' + it.f + (it.b != null ? '~' + it.b : '') + '야드' : ''); }).join(', ')); }
  var pt = hdPutt(c, n);
  if (pt) { rows.push({ k: '지난 퍼트', v: '평균 ' + pt.avg + (pt.p3 ? ' · 3퍼트 ' + pt.p3 + '번' : '') }); ai.push('이 홀 지난 ' + pt.n + '번 평균 퍼트 ' + pt.avg + (pt.p3 ? ', 3퍼트 ' + pt.p3 + '번' : '')); }
  rows.push({ k: '지도', v: '이 홀은 지도 자료 없음 — 벙커·물·꺾임은 코스에서 확인' });
  return { rows: rows, text: ai.join('\n'), par: par, tot: len, cor: null, hz: [], memoOnly: true };
}

/* 홀 자료: 화면 줄과 Claude에게 넘길 글 */
function holeData(c, n) {
  var o = S.osm[c.id] && S.osm[c.id].holes[n], gr = greenOf(c.id, n), hn = hnOf(c.id, n);
  if (!o || !o.line || !gr) return cardData(c, n, hn);
  var L = hdLine(o, gr), tee = L.pts[0], d = greenDist(gr, tee), par = parOf(c.id, n), cor = par === 3 ? null : hdCorner(L);
  var mh = (hn && hn.items || []).filter(function (it) { return it.f != null && /^(w|ob|b|tr)$/.test(it.k); }).map(function (it) { return { t: it.k, f: it.f, b: it.b != null ? it.b : it.f + 15, side: it.s || '가운데', off: 0, mine: 1 }; });
  var hz = hdHazards(o, L).concat(mh).sort(function (a, b) { return a.f - b.f; }), fw = hz.filter(function (h) { return !h.green; }), gz = hz.filter(function (h) { return h.green; });
  var rows = [], ai = [];
  var tot = d.c;
  rows.push({ k: '그린까지', v: d.f != null ? '앞 ' + d.f + ' · 가운데 ' + tot + ' · 뒤 ' + d.b : tot + '야드' });
  ai.push('티(지도 자료의 티 자리)에서 그린 가운데 ' + tot + '야드' + (d.f != null ? ', 그린 앞 ' + d.f + ' · 뒤 ' + d.b + '(그린 깊이 ' + (d.b - d.f) + ')' : ''));
  if (cor) {
    rows.push({ k: '도그렉', v: cor.side + ' ' + cor.ang + '° · 모서리까지 ' + cor.yd + ' · 모서리→그린 ' + cor.toG });
    ai.push('도그렉: ' + cor.side + '으로 ' + cor.ang + '도 꺾임, 티에서 모서리(꺾이는 곳)까지 ' + cor.yd + '야드, 모서리에서 그린 가운데까지 ' + cor.toG + '야드');
  } else if (par !== 3) { rows.push({ k: '모양', v: '거의 곧은 홀' }); ai.push('홀은 거의 곧음'); }
  var hzn = function (t) { return { w: '물', b: '벙커', ob: 'OB', tr: '숲' }[t] || '벙커'; };
  var hzt = function (h) { return hzn(h.t) + ' ' + h.side + ' 앞 ' + h.f + ' · 넘기 ' + h.b + (h.mine ? '(내 메모)' : ''); };
  fw.filter(function (h) { return !h.mine; }).slice(0, 4).forEach(function (h) { rows.push({ k: hzn(h.t), v: h.side + ' · 앞 ' + h.f + ' · 넘기 ' + h.b, t: h.t }); });
  if (hn && hn.items && hn.items.length) rows.push({ k: '내 메모', v: hn.items.map(hnText).join(' · ') });
  var gd = hdGreenDim(gr, L), gml = (hn && hn.items || []).filter(function (it) { return it.k === 'g'; }).map(function (it) { return it.s; });
  if (gd || gml.length) {
    rows.push({ k: '그린', v: (gd ? '깊이 ' + du(gd.dp) + ' · 폭 ' + du(gd.wd) + ' · ' + (gd.size ? gd.size + ', ' : '') + gd.shape : '') + (gml.length ? (gd ? ' · ' : '') + gml.join(' · ') : '') });
    ai.push('그린: ' + (gd ? '깊이(앞~뒤) ' + gd.dp + '야드, 폭 ' + gd.wd + '야드, ' + (gd.size ? gd.size + ', ' : '') + gd.shape : '') + (gml.length ? (gd ? ', ' : '') + '목사님이 적은 그린: ' + gml.join(', ') : ''));
  }
  var gs0 = gslText(S.gsl && S.gsl[c.id] && S.gsl[c.id][n]);
  if (gs0) { rows.push({ k: '그린 경사', v: gs0.v }); ai.push(gs0.ai); }
  var pt = hdPutt(c, n);
  if (pt) { rows.push({ k: '지난 퍼트', v: '평균 ' + pt.avg + (pt.p3 ? ' · 3퍼트 ' + pt.p3 + '번' : '') }); ai.push('이 홀 지난 ' + pt.n + '번 평균 퍼트 ' + pt.avg + (pt.p3 ? ', 3퍼트 ' + pt.p3 + '번' : '')); }
  if (hn && hn.items && hn.items.length) ai.push('목사님이 직접 적은 특이점(지도 자료보다 먼저 믿을 것, 거리는 티에서 야드): ' + hn.items.map(function (it) { return hnKind(it.k) + (it.s ? ' ' + it.s : '') + (it.f != null ? ' ' + it.f + (it.b != null ? '~' + it.b : '') + '야드' : ''); }).join(', '));
  if (gz.length) rows.push({ k: '그린 둘레', v: gz.slice(0, 3).map(function (h) { return (h.t === 'w' ? '물 ' : '벙커 ') + h.side; }).join(' · '), t: 'b' });
  ai.push(fw.length ? '가는 길의 위험(티에서 홀 선을 따라 잰 거리, 앞=닿는 거리, 넘기=넘는 거리): ' + fw.slice(0, 5).map(hzt).join(', ') : '가는 길(페어웨이)에 지도 자료상 벙커·물 없음');
  ai.push(gz.length ? '그린 둘레: ' + gz.map(function (h) { return (h.t === 'w' ? '물 ' : '벙커 ') + h.side + '(앞 ' + h.f + ')'; }).join(', ') : '그린 둘레에 지도 자료상 벙커·물 없음');

  /* 티샷 계산 */
  var tee1 = null;
  if (par === 3) {
    var k3 = typeof clubFor === 'function' ? clubFor(tot, true) : null;
    tee1 = { club: k3 ? k3.name + '(' + k3.d + ')' : null };
    if (k3) { rows.push({ k: '티샷', v: k3.name + ' (평균 ' + k3.d + ')' + (gz.length ? ' · ' + gz[0].side + ' 벙커 피하기' : '') }); ai.push('파3 티샷 거리에 맞는 내 클럽: ' + k3.name + ' 평균 ' + k3.d + '야드'); }
  } else {
    var dr = hdDriver();
    if (dr) {
      var land = Math.min(dr.d, Math.round(L.len * YD) - 30), lp = hdAt(L, land / YD), left = yards(lp, gr.c);
      var inplay = fw.filter(function (h) { return h.f <= dr.d + 10 && h.b >= dr.carry - 15; });
      var runOut = cor && dr.d > cor.yd + 15;
      var aim, tip = [];
      var sides = inplay.map(function (h) { return h.side; });
      var hasL = sides.indexOf('왼쪽') >= 0, hasR = sides.indexOf('오른쪽') >= 0, hasC = sides.indexOf('가운데') >= 0;
      if (runOut) aim = '모서리 지나 바깥으로 빠짐 주의';
      else if (hasC || (hasL && hasR)) aim = '양쪽 위험 → 끊어 가기';
      else if (hasL) aim = '오른쪽 반 겨냥(왼쪽 위험)';
      else if (hasR) aim = '왼쪽 반 겨냥(오른쪽 위험)';
      else if (cor) aim = '모서리 앞, 꺾이는 반대쪽';
      else aim = '페어웨이 가운데';
      /* v78: 내 구질(설정)과 좌우 퍼짐으로 겨냥·티 박스·굿미스·빗나갔을 때를 계산 */
      var shp = typeof myShape === 'function' ? myShape() : null, spd = Math.round((S.spread || 25) * (/fade|draw/.test(shp || '') ? 0.6 : 1));
      var toR = !shp || /slice|fade|both/.test(shp), toL = !shp || /hook|draw|both/.test(shp), away = function (x) { return x === '왼쪽' ? '오른쪽' : '왼쪽'; };
      var wt = { w: 3, ob: 3, tr: 2, b: 1 };
      var trs0 = hdTrees(o, L).filter(function (t) { return t.f <= dr.d + 10 && t.b >= dr.carry - 15; }).map(function (t) { return { t: 'tr', side: t.side, off: 30, f: t.f, b: t.b }; });
      var reach = inplay.concat(trs0).filter(function (h) { return h.side === '가운데' || h.off <= spd + 12; });
      var risk = function (sd) { var r = null; reach.forEach(function (h) { if ((h.side === sd || h.side === '가운데') && (!r || wt[h.t] > wt[r.t])) r = h; }); return r; };
      var rL = risk('왼쪽'), rR = risk('오른쪽'), wL = rL ? wt[rL.t] : 0, wR = rR ? wt[rR.t] : 0;
      var bad = wL > wR ? '왼쪽' : wR > wL ? '오른쪽' : (toR && !toL ? '오른쪽' : toL && !toR ? '왼쪽' : null);
      if (!runOut && !(hasC || (hasL && hasR)) && bad) {
        var rb = bad === '왼쪽' ? rL : rR, mine = (bad === '오른쪽' && toR && !toL) || (bad === '왼쪽' && toL && !toR);
        aim = '페어웨이 ' + away(bad) + (mine && rb && wt[rb.t] >= 2 ? ' 끝' : ' 반') + ' 겨냥(' + (rb ? bad + ' ' + hzn(rb.t) : '내 ' + shapeName(shp)) + ')';
      }
      rows.push({ k: '드라이버', v: dr.d + '야드 · 남는 ' + left + ' · ' + aim });
      var gm = wL === wR ? (wL ? '짧게(양쪽 ' + hzn(rL.t) + (rL.t === rR.t ? '' : '·' + hzn(rR.t)) + ')' : '좌우 다 괜찮음') : (wL < wR ? '왼쪽' : '오른쪽') + '(' + (wL < wR ? '오른쪽 ' + hzn(rR.t) : '왼쪽 ' + hzn(rL.t)) + ' 피하기)';
      rows.push({ k: '티·굿미스', v: (bad ? '티 박스 ' + bad + '에 서서 ' + away(bad) + '으로' : '티 박스 가운데') + ' · 굿미스 ' + gm });
      ai.push('앱의 계산(내 구질 ' + (shp ? shapeName(shp) : '모름') + ', 드라이버 좌우 퍼짐 ±' + spd + '야드): ' + (bad ? '티 박스 ' + bad + '에 서서 ' + away(bad) + '으로 겨냥' : '티 박스 가운데') + ', 굿미스(빗나가도 되는 쪽) ' + gm);
      var missRow = function (nm, sd) {
        var q = hdOffPt(L, land / YD, (sd === '왼쪽' ? 1 : -1) * spd / YD), ly = yards(q, gr.c), r = risk(sd);
        var what = r ? sd + ' ' + hzn(r.t) + (r.t === 'w' || r.t === 'ob' ? ' · 벌타 조심' : r.t === 'tr' ? ' · 빼내기부터' : ' · 벙커 샷') : sd + ' 러프';
        rows.push({ k: nm, v: what + ' · 남는 ' + ly, t: r && (r.t === 'w' || r.t === 'ob') ? 'w' : '' });
        ai.push(nm + '(' + sd + '으로 ' + spd + '야드 빗나감): ' + what + ', 그린 가운데까지 약 ' + ly + '야드');
      };
      if (toR) missRow(shp === 'fade' ? '페이드 크면' : '슬라이스면', '오른쪽');
      if (toL) missRow(shp === 'draw' ? '드로 크면' : '훅이면', '왼쪽');
      ai.push('내 드라이버 평균 ' + dr.d + '야드(캐리 ' + dr.carry + '). 홀 선을 따라 ' + land + '야드 가면 그린 가운데까지 약 ' + left + '야드 남음. ' + (inplay.length ? '드라이버가 떨어지는 곳(캐리 ' + dr.carry + '~총 ' + dr.d + ')에 걸리는 위험: ' + inplay.map(hzt).join(', ') + '. ' : '드라이버가 떨어지는 곳에 지도 자료상 위험 없음. ') + (runOut ? '드라이버는 모서리(' + cor.yd + ')보다 ' + (dr.d - cor.yd) + '야드 더 가서 꺾이는 바깥쪽으로 빠질 수 있음. ' : '') + '앱의 계산: ' + aim);
      /* 끊어 가기: 가장 가까운 위험 앞 10야드, 또는 모서리 앞 */
      var limit = null, why = '';
      if (runOut) { limit = cor.yd + 5; why = '모서리'; }
      if (inplay.length) { var f0 = Math.min.apply(null, inplay.map(function (h) { return h.f; })) - 10; if (limit == null || f0 < limit) { limit = f0; why = inplay[0].side + ' ' + (inplay[0].t === 'w' ? '물' : '벙커'); } }
      if (limit != null && limit > 120) {
        var k = hdClubUnder(limit);
        if (k) { var lp2 = hdAt(L, k.d / YD), left2 = yards(lp2, gr.c); rows.push({ k: '끊어 가기', v: k.name + ' ' + k.d + '야드 · 남는 ' + left2 + ' · ' + why + ' 앞' }); ai.push('끊어 가기 계산: ' + k.name + '(평균 ' + k.d + ')이면 ' + why + ' 앞에 멈추고 그린까지 약 ' + left2 + '야드 남음'); tee1 = { lay: k }; }
      }
    } else { rows.push({ k: '드라이버', v: '「내 클럽」에 드라이버 거리를 넣으면 떨어지는 곳이 나옵니다' }); }
  }
  /* 특이점: 물 · 높낮이 · 숲 · 그린 둘레 */
  var sp = (hn && hn.items || []).filter(function (it) { return it.k !== 'g'; }).map(function (it) { return '✏️' + hnText(it); }), spAi = [];
  hz.filter(function (h) { return h.t === 'w' && !h.mine; }).forEach(function (h) { sp.push('물 ' + h.side + ' ' + h.f + '~' + h.b); });
  var kp = hdKeyPts(c, n), gsl = S.gsl && S.gsl[c.id] && S.gsl[c.id][n], ev = gsl && gsl.el && gsl.el.length === kp.length ? gsl.el.map(function (f) { return f / 3.281; }) : (typeof ELEV !== 'undefined' ? kp.map(function (p) { return ELEV[ekey(p)]; }) : []);
  if (ev.length === kp.length && ev.every(function (e) { return e != null; })) {
    var ft = function (a, b) { return Math.round((b - a) * 3.281); }, ud = function (f) { return (f > 0 ? '오르막 ' : '내리막 ') + Math.abs(f) + '피트'; };
    if (kp.length === 3) {
      var f1 = ft(ev[0], ev[1]), f2 = ft(ev[1], ev[2]);
      sp.push(Math.abs(f1) >= 8 ? '티샷 ' + ud(f1) : '티샷 평지');
      sp.push(Math.abs(f2) >= 8 ? '그린 쪽 ' + ud(f2) : '그린 쪽 평지');
      spAi.push('높낮이(' + (gsl ? 'USGS 1m 측량' : '대략, 90m 격자 고도') + '): 티→드라이버 떨어지는 곳 ' + (f1 >= 0 ? '+' : '') + f1 + '피트, 그곳→그린 ' + (f2 >= 0 ? '+' : '') + f2 + '피트 (10피트 오르막이면 한 클럽쯤 길게)');
    } else {
      var f3 = ft(ev[0], ev[1]);
      sp.push(Math.abs(f3) >= 8 ? '그린 ' + ud(f3) : '평지');
      spAi.push('높낮이(' + (gsl ? 'USGS 1m 측량' : '대략') + '): 티→그린 ' + (f3 >= 0 ? '+' : '') + f3 + '피트');
    }
  }
  var trs = hdTrees(o, L);
  trs.slice(0, 3).forEach(function (t) { sp.push('숲 ' + t.side + ' ' + t.f + '~' + t.b); });
  if (trs.length) spAi.push('나무 숲(지도 자료, 홀 선에서 40m 안): ' + trs.map(function (t) { return t.side + ' ' + t.f + '~' + t.b + '야드'; }).join(', '));
  else spAi.push('지도 자료에 홀 가까이 숲 표시 없음(없다는 뜻은 아님)');
  if (gz.length) sp.push('그린 ' + gz.map(function (h) { return h.side + ' ' + (h.t === 'w' ? '물' : '벙커'); }).filter(function (x, i, a) { return a.indexOf(x) === i; }).join('·'));
  var ord = { '그린까지': 1, '도그렉': 2, '모양': 2, '티샷': 3, '드라이버': 3, '티·굿미스': 3.2, '슬라이스면': 3.3, '페이드 크면': 3.3, '훅이면': 3.4, '드로 크면': 3.4, '끊어 가기': 4, '그린': 4.5, '그린 경사': 4.6, '내 메모': 4.8, '지난 퍼트': 9 };
  rows = rows.map(function (r, i) { return [r, i]; }).sort(function (a, b) { return ((ord[a[0].k] || 5) - (ord[b[0].k] || 5)) || (a[1] - b[1]); }).map(function (x) { return x[0]; });
  rows.unshift({ k: '특이점', v: sp.length ? sp.join(' · ') : '지도 자료상 물·숲 없음', t: 'sp' });
  ai = ai.concat(spAi);
  return { rows: rows, text: ai.join('\n'), par: par, tot: tot, cor: cor, hz: hz };
}
function holeDataSafe(c, n) { try { return holeData(c, n); } catch (e) { console.error(e); holeDataSafe.err = e.message; return null; } }
function holeDataHtml(c, n, small, edit) {
  holeDataSafe.err = ''; var hd = holeDataSafe(c, n), eb = edit ? '<button class="hdedit" data-hn="1">✏️ 내가 아는 것 적기 <small>물·OB·숲·그린 경사' + (hd ? '' : '·홀 길이') + '</small></button>' : '';
  if (!hd) return (holeDataSafe.err ? '<p class="muted" style="margin:6px 2px">이 홀 숫자 계산이 멈췄습니다(' + esc(holeDataSafe.err) + '). 공략은 만들 수 있습니다.</p>' : '') + (eb ? '<div class="hdtab">' + eb + '</div>' : '');
  return '<div class="hdtab' + (small ? ' sm' : '') + '">' + hd.rows.map(function (r) { return '<div class="hdr' + (r.t ? ' ' + r.t : '') + '"><span>' + esc(r.k) + '</span><b>' + esc(r.v) + '</b></div>'; }).join('') + (hd.memoOnly ? '' : '<div class="hdnote">' + (function () { var o = S.osm[c.id] && S.osm[c.id].holes[n], b77 = S.osm[c.id] && S.osm[c.id].src && S.osm[c.id].src.g === 77; return !b77 ? '지도 자료의 티 기준(실제 티와 다를 수 있음)' : (o && o.te === 'est' ? '화이트 티 기준 · 이 홀 티 자리는 스코어카드 길이로 맞춘 것(확인 필요)' : '화이트 티 기준 · 위성 사진으로 확인한 자리'); })() + '</div>') + eb + '</div>';
}
/* 내가 아는 것 적기 창 */
var hnSt = { k: 'w', s: '가로질러' };
function hnSheet(c, n, after) {
  S.hnotes = S.hnotes || {}; S.hnotes[c.id] = S.hnotes[c.id] || {}; var m = S.hnotes[c.id][n] = S.hnotes[c.id][n] || { items: [] }; m.items = m.items || [];
  var noMap = !holeFacts(c, n), isG = hnSt.k === 'g', u = UM() ? '미터' : '야드';
  if (isG && HN_GREEN.indexOf(hnSt.s) < 0) hnSt.s = HN_GREEN[0]; if (!isG && HN_SIDE.indexOf(hnSt.s) < 0) hnSt.s = HN_SIDE[0];
  var chip = function (v, on, attr, lab) { return '<button class="hnc' + (on ? ' on' : '') + '" ' + attr + '="' + esc(v) + '">' + esc(lab || v) + '</button>'; };
  var x = '<div class="menuov" id="hnOv"><div class="menupan hnp"><div class="row" style="justify-content:space-between"><b style="font-size:19px">' + n + '번 홀 · 내가 아는 것</b><button class="btn sm" id="hnX">다 됐어요</button></div>';
  if (noMap) x += '<div class="hnl">홀 길이 <small>(지도 자료가 없어 공략에 필요)</small></div><div class="hnrow"><input id="hnLen" class="sinput" type="number" inputmode="numeric" placeholder="예: 380" value="' + (m.len ? du(m.len) : '') + '"><span>' + u + '</span></div>';
  x += '<div class="hnl">무엇</div><div class="hng k">' + HN_KIND.map(function (k) { return chip(k[0], hnSt.k === k[0], 'data-hk', k[1]); }).join('') + '</div>';
  x += '<div class="hnl">' + (isG ? '그린' : '어느 쪽') + '</div><div class="hng">' + (isG ? HN_GREEN : HN_SIDE).map(function (v) { return chip(v, hnSt.s === v, 'data-hs'); }).join('') + '</div>';
  if (!isG) x += '<div class="hnl">티에서 거리 <small>(모르면 비워 두세요)</small></div><div class="hnrow"><input id="hnF" class="sinput" type="number" inputmode="numeric" placeholder="부터"><span>~</span><input id="hnB" class="sinput" type="number" inputmode="numeric" placeholder="까지"><span>' + u + '</span></div>';
  x += '<button class="btn pri full" id="hnAdd" style="margin-top:8px">＋ 적기</button>';
  x += '<div class="hnlist">' + (m.items.length ? m.items.map(function (it, i) { return '<div class="hni"><span>' + esc(hnText(it)) + '</span><button data-hdel="' + i + '" aria-label="지우기">✕</button></div>'; }).join('') : '<div class="muted" style="font-size:15px">아직 적은 것이 없습니다.</div>') + '</div></div></div>';
  var old = $('#hnOv'); if (old) old.remove();
  document.body.insertAdjacentHTML('beforeend', x);
  var keepLen = function () { var e = $('#hnLen'); if (e) { var v = parseInt(e.value, 10); m.len = v > 40 && v < 800 ? fromU(v) : null; } };
  var redraw = function () { keepLen(); save(); hnSheet(c, n, after); };
  document.querySelectorAll('[data-hk]').forEach(function (b) { b.onclick = function () { hnSt.k = b.dataset.hk; redraw(); }; });
  document.querySelectorAll('[data-hs]').forEach(function (b) { b.onclick = function () { hnSt.s = b.dataset.hs; redraw(); }; });
  document.querySelectorAll('[data-hdel]').forEach(function (b) { b.onclick = function () { m.items.splice(+b.dataset.hdel, 1); redraw(); }; });
  $('#hnAdd').onclick = function () {
    var f = $('#hnF') ? parseInt($('#hnF').value, 10) : NaN, bb = $('#hnB') ? parseInt($('#hnB').value, 10) : NaN, it = { k: hnSt.k, s: hnSt.s };
    if (!isNaN(f)) it.f = fromU(f); if (!isNaN(bb)) it.b = fromU(bb); if (it.f != null && it.b != null && it.b < it.f) { var t = it.f; it.f = it.b; it.b = t; }
    m.items.push(it); toast('적었습니다: ' + hnText(it)); redraw();
  };
  $('#hnX').onclick = function () { keepLen(); save(); var o2 = $('#hnOv'); if (o2) o2.remove(); var pl = S.plans && S.plans[c.id] && S.plans[c.id][n]; if (pl && m.items.length) toast('공략에 넣으려면 「이 홀 다시 만들기」를 누르세요'); if (after) after(); };
}
