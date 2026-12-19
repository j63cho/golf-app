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
function holeDataReady(c, n) { return hdElev(hdKeyPts(c, n)); }
function hdElevSig(c, n) { return typeof ELEV === 'undefined' ? '' : hdKeyPts(c, n).map(function (p) { return ELEV[ekey(p)]; }).join(','); }

/* 홀 자료: 화면 줄과 Claude에게 넘길 글 */
function holeData(c, n) {
  var o = S.osm[c.id] && S.osm[c.id].holes[n], gr = greenOf(c.id, n);
  if (!o || !o.line || !gr) return null;
  var L = hdLine(o, gr), tee = L.pts[0], d = greenDist(gr, tee), par = parOf(c.id, n), cor = par === 3 ? null : hdCorner(L);
  var hz = hdHazards(o, L), fw = hz.filter(function (h) { return !h.green; }), gz = hz.filter(function (h) { return h.green; });
  var rows = [], ai = [];
  var tot = d.c;
  rows.push({ k: '그린까지', v: d.f != null ? '앞 ' + d.f + ' · 가운데 ' + tot + ' · 뒤 ' + d.b : tot + '야드' });
  ai.push('티(지도 자료의 티 자리)에서 그린 가운데 ' + tot + '야드' + (d.f != null ? ', 그린 앞 ' + d.f + ' · 뒤 ' + d.b + '(그린 깊이 ' + (d.b - d.f) + ')' : ''));
  if (cor) {
    rows.push({ k: '도그렉', v: cor.side + ' ' + cor.ang + '° · 모서리까지 ' + cor.yd + ' · 모서리→그린 ' + cor.toG });
    ai.push('도그렉: ' + cor.side + '으로 ' + cor.ang + '도 꺾임, 티에서 모서리(꺾이는 곳)까지 ' + cor.yd + '야드, 모서리에서 그린 가운데까지 ' + cor.toG + '야드');
  } else if (par !== 3) { rows.push({ k: '모양', v: '거의 곧은 홀' }); ai.push('홀은 거의 곧음'); }
  var hzt = function (h) { return (h.t === 'w' ? '물' : '벙커') + ' ' + h.side + ' 앞 ' + h.f + ' · 넘기 ' + h.b; };
  fw.slice(0, 4).forEach(function (h) { rows.push({ k: h.t === 'w' ? '물' : '벙커', v: h.side + ' · 앞 ' + h.f + ' · 넘기 ' + h.b, t: h.t }); });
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
      else if (cor) aim = '모서리 앞, 꺾이는 반대쪽 반';
      else aim = '페어웨이 가운데';
      rows.push({ k: '드라이버', v: '평균 ' + dr.d + ' · ' + aim + ' · 남는 거리 ' + left });
      ai.push('내 드라이버 평균 ' + dr.d + '야드(캐리 ' + dr.carry + '). 홀 선을 따라 ' + land + '야드 가면 그린 가운데까지 약 ' + left + '야드 남음. ' + (inplay.length ? '드라이버가 떨어지는 곳(캐리 ' + dr.carry + '~총 ' + dr.d + ')에 걸리는 위험: ' + inplay.map(hzt).join(', ') + '. ' : '드라이버가 떨어지는 곳에 지도 자료상 위험 없음. ') + (runOut ? '드라이버는 모서리(' + cor.yd + ')보다 ' + (dr.d - cor.yd) + '야드 더 가서 꺾이는 바깥쪽으로 빠질 수 있음. ' : '') + '앱의 계산: ' + aim);
      /* 끊어 가기: 가장 가까운 위험 앞 10야드, 또는 모서리 앞 */
      var limit = null, why = '';
      if (runOut) { limit = cor.yd + 5; why = '모서리'; }
      if (inplay.length) { var f0 = Math.min.apply(null, inplay.map(function (h) { return h.f; })) - 10; if (limit == null || f0 < limit) { limit = f0; why = inplay[0].side + ' ' + (inplay[0].t === 'w' ? '물' : '벙커'); } }
      if (limit != null && limit > 120) {
        var k = hdClubUnder(limit);
        if (k) { var lp2 = hdAt(L, k.d / YD), left2 = yards(lp2, gr.c); rows.push({ k: '끊어 가기', v: k.name + '(' + k.d + ') · ' + why + ' 앞 · 남는 거리 ' + left2 }); ai.push('끊어 가기 계산: ' + k.name + '(평균 ' + k.d + ')이면 ' + why + ' 앞에 멈추고 그린까지 약 ' + left2 + '야드 남음'); tee1 = { lay: k }; }
      }
    } else { rows.push({ k: '드라이버', v: '거리표에 드라이버 거리를 넣으면 떨어지는 곳이 나옵니다' }); }
  }
  /* 특이점: 물 · 높낮이 · 숲 · 그린 둘레 */
  var sp = [], spAi = [];
  hz.filter(function (h) { return h.t === 'w'; }).forEach(function (h) { sp.push('물 ' + h.side + ' ' + h.f + '~' + h.b); });
  var kp = hdKeyPts(c, n), ev = typeof ELEV !== 'undefined' ? kp.map(function (p) { return ELEV[ekey(p)]; }) : [];
  if (ev.length === kp.length && ev.every(function (e) { return e != null; })) {
    var ft = function (a, b) { return Math.round((b - a) * 3.281); }, ud = function (f) { return (f > 0 ? '오르막 ' : '내리막 ') + Math.abs(f) + '피트'; };
    if (kp.length === 3) {
      var f1 = ft(ev[0], ev[1]), f2 = ft(ev[1], ev[2]);
      sp.push(Math.abs(f1) >= 8 ? '티샷 ' + ud(f1) : '티샷 평지');
      sp.push(Math.abs(f2) >= 8 ? '그린 쪽 ' + ud(f2) : '그린 쪽 평지');
      spAi.push('높낮이(대략, 90m 격자 고도): 티→드라이버 떨어지는 곳 ' + (f1 >= 0 ? '+' : '') + f1 + '피트, 그곳→그린 ' + (f2 >= 0 ? '+' : '') + f2 + '피트 (10피트 오르막이면 한 클럽쯤 길게)');
    } else {
      var f3 = ft(ev[0], ev[1]);
      sp.push(Math.abs(f3) >= 8 ? '그린 ' + ud(f3) : '평지');
      spAi.push('높낮이(대략): 티→그린 ' + (f3 >= 0 ? '+' : '') + f3 + '피트');
    }
  }
  var trs = hdTrees(o, L);
  trs.slice(0, 3).forEach(function (t) { sp.push('숲 ' + t.side + ' ' + t.f + '~' + t.b); });
  if (trs.length) spAi.push('나무 숲(지도 자료, 홀 선에서 40m 안): ' + trs.map(function (t) { return t.side + ' ' + t.f + '~' + t.b + '야드'; }).join(', '));
  else spAi.push('지도 자료에 홀 가까이 숲 표시 없음(없다는 뜻은 아님)');
  if (gz.length) sp.push('그린 ' + gz.map(function (h) { return h.side + ' ' + (h.t === 'w' ? '물' : '벙커'); }).filter(function (x, i, a) { return a.indexOf(x) === i; }).join('·'));
  var ord = { '그린까지': 1, '도그렉': 2, '모양': 2, '티샷': 3, '드라이버': 3, '끊어 가기': 4 };
  rows = rows.map(function (r, i) { return [r, i]; }).sort(function (a, b) { return ((ord[a[0].k] || 5) - (ord[b[0].k] || 5)) || (a[1] - b[1]); }).map(function (x) { return x[0]; });
  rows.unshift({ k: '특이점', v: sp.length ? sp.join(' · ') : '지도 자료상 물·숲 없음', t: 'sp' });
  ai = ai.concat(spAi);
  return { rows: rows, text: ai.join('\n'), par: par, tot: tot, cor: cor, hz: hz };
}
function holeDataHtml(c, n, small) {
  var hd = holeData(c, n); if (!hd) return '';
  return '<div class="hdtab' + (small ? ' sm' : '') + '">' + hd.rows.map(function (r) { return '<div class="hdr' + (r.t ? ' ' + r.t : '') + '"><span>' + esc(r.k) + '</span><b>' + esc(r.v) + '</b></div>'; }).join('') + '<div class="hdnote">지도 자료의 티 기준 · 실제 티 박스에 따라 달라짐</div></div>';
}
