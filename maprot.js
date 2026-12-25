/* 내 골프 — 홀 지도 방향 (v71, 2026-12-25 목사님: 동서남북보다 티샷이 아래, 그린이 위)
   지도 칸을 넉넉한 정사각형으로 만들어 통째로 돌리고, 누르기·끌기는 돌린 만큼 되돌려 계산함. 글씨는 --mr 만큼 거꾸로 돌려 바로 보이게. */
var ROT = 0;   /* 지금 돌린 각도(라디안, 시계 방향) */
function rotP(x, y, a) { var c = Math.cos(a), s = Math.sin(a); return [x * c - y * s, x * s + y * c]; }
/* 티 → 그린 방향(북쪽에서 시계 방향, 라디안) */
function holeBearing(o, gr) {
  if (!o || !o.line || o.line.length < 2) return 0;
  var a = o.line[0], b = gr ? gr.c : o.line[o.line.length - 1];
  return Math.atan2((b[1] - a[1]) * Math.cos(a[0] * Math.PI / 180), b[0] - a[0]);
}
/* 지도 칸 크기와 각도 맞추기 (bearing이 위로 오게) */
function rotBox(bearing) {
  var el = $('#map'), wr = $('#mapwrap'); if (!el || !wr) return;
  ROT = -(bearing || 0);
  var W = wr.clientWidth, H = wr.clientHeight, D = Math.ceil(Math.sqrt(W * W + H * H)) + 2;
  wr.style.overflow = 'hidden';
  el.style.cssText = 'position:absolute;margin:0;border:0;border-radius:0;width:' + D + 'px;height:' + D + 'px;left:' + (W - D) / 2 + 'px;top:' + (H - D) / 2 + 'px;transform:rotate(' + ROT + 'rad)';
  el.style.setProperty('--mr', (-ROT) + 'rad');
  if (map) map.invalidateSize({ animate: false, pan: false });
}
/* 점들이 화면(위·옆·아래 여백 안)에 꽉 차게 — 돌린 모양으로 잼 */
function rotFit(pts, padT, padX, padB, maxZ) {
  var wr = $('#mapwrap'); if (!map || !wr || !pts.length) return;
  var W = wr.clientWidth, H = wr.clientHeight, z0 = 17, x0 = 1e12, x1 = -1e12, y0 = 1e12, y1 = -1e12;
  pts.forEach(function (p) { var q = map.project(p, z0), r = rotP(q.x, q.y, ROT); x0 = Math.min(x0, r[0]); x1 = Math.max(x1, r[0]); y0 = Math.min(y0, r[1]); y1 = Math.max(y1, r[1]); });
  var k = Math.min(Math.max(60, W - 2 * padX) / Math.max(1, x1 - x0), Math.max(60, H - padT - padB) / Math.max(1, y1 - y0));
  var z = Math.min(maxZ, z0 + Math.log(k) / Math.LN2); z = Math.floor(z * 4) / 4;
  var s = Math.pow(2, z - z0), cx = (x0 + x1) / 2 * s, cy = (y0 + y1) / 2 * s - (padT - padB) / 2, b = rotP(cx, cy, -ROT);
  map.options.zoomSnap = 0.25; map.setView(map.unproject(L.point(b[0], b[1]), z), z, { animate: false });
}
if (window.L) {
  /* 누른 자리: 돌린 것을 되돌려 지도 자리로 */
  var ptOrig = L.Map.prototype.mouseEventToContainerPoint;
  L.Map.include({ mouseEventToContainerPoint: function (e) {
    if (!ROT) return ptOrig.call(this, e);
    var c = this._container, r = c.getBoundingClientRect(), q = rotP(e.clientX - (r.left + r.right) / 2, e.clientY - (r.top + r.bottom) / 2, -ROT);
    return L.point(q[0] + c.offsetWidth / 2, q[1] + c.offsetHeight / 2);
  } });
  /* 끌기(지도·목표점): 손가락이 간 방향을 돌린 만큼 되돌림 */
  var mvOrig = L.Draggable.prototype._onMove;
  L.Draggable.include({ _onMove: function (e) {
    if (!ROT || !this._element.closest || !this._element.closest('#map') || !this._startPoint || (e.touches && e.touches.length > 1)) return mvOrig.call(this, e);
    var f = e.touches && e.touches.length === 1 ? e.touches[0] : e, q = rotP(f.clientX - this._startPoint.x, f.clientY - this._startPoint.y, -ROT);
    this._parentScale = { x: 1, y: 1 };
    return mvOrig.call(this, { clientX: this._startPoint.x + q[0], clientY: this._startPoint.y + q[1], target: e.target || e.srcElement, type: e.type, preventDefault: function () { if (e.cancelable !== false) e.preventDefault(); }, stopPropagation: function () { e.stopPropagation(); } });
  } });
}
/* 지도만 크게 (v71): 위아래 띠·메뉴·탭 줄을 숨기고 지도만. 작은 단추로 되돌림. 홀을 넘겨도 유지, 지도를 떠나면 풀림 */
var MBARE = false, mapRefit = null;
function bareBtn(refit, label) {
  mapRefit = refit; document.body.classList.toggle('mbare', MBARE);
  var wr = $('#mapwrap'); if (!wr) return;
  var b = document.createElement('button'); b.className = 'mbbtn'; b.id = 'mbBtn'; wr.appendChild(b);
  var inf = document.createElement('div'); inf.className = 'mbinf num'; inf.id = 'mbInf'; wr.appendChild(inf);
  var cr = document.createElement('div'); cr.className = 'mbcr'; cr.textContent = '© Esri, Maxar · OpenStreetMap'; wr.appendChild(cr);   /* 돌린 지도 밖에 출처를 바로 보이게 */
  var draw = function () { b.innerHTML = MBARE ? '메뉴 보이기' : '⛶ 지도만'; b.setAttribute('aria-label', MBARE ? '메뉴 보이기' : '지도만 크게 보기'); inf.textContent = label ? label() : ''; };
  draw();
  b.onclick = function (e) { e.stopPropagation(); MBARE = !MBARE; document.body.classList.toggle('mbare', MBARE); draw(); rotBox(-ROT); if (mapRefit) mapRefit(); };
}
