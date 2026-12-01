/* 내 골프 — 스윙 분석 (폰 카메라만으로)
   ① 영상 찍기/고르기 → ② 관절 추적(MediaPipe Pose, 앱 안 vendor/mp-pose, Apache-2.0) →
   ③ 네 장면(어드레스·탑·임팩트·피니시) 자동으로 찾고 숫자(템포·머리·스웨이·왼팔·척추) →
   ④ Claude가 네 장면을 보고 고칠 점 우선순위 + 책 드릴 → ⑤ 느린 재생·한 장면씩·예전 스윙과 나란히
   오른손잡이 기준. 기준값은 어림 기준(책·일반 레슨에서 흔히 쓰는 범위)이며 Claude가 사진과 함께 다시 판단. */

var SWG = { ready: null, pose: null, url: null, res: null, viewMode: 'face', busy: false, cmp: null };
var SCACHE = 'golf-swing-v1';

function loadPose() {
  if (SWG.ready) return SWG.ready;
  SWG.ready = new Promise(function (res, rej) {
    var s = document.createElement('script'); s.src = 'vendor/mp-pose/pose.js';
    s.onload = function () {
      try {
        var p = new Pose({ locateFile: function (f) { return 'vendor/mp-pose/' + f; } });
        p.setOptions({ modelComplexity: 0, smoothLandmarks: false, minDetectionConfidence: 0.4, minTrackingConfidence: 0.4 });
        SWG.pose = p; res(p);
      } catch (e) { rej(e); }
    };
    s.onerror = function () { SWG.ready = null; rej(new Error('관절 추적 프로그램을 받지 못했습니다 (인터넷 확인)')); };
    document.head.appendChild(s);
  });
  return SWG.ready;
}
function detect(img) {
  return new Promise(function (res, rej) {
    SWG.pose.onResults(function (r) { res(r.poseLandmarks || null); });
    SWG.pose.send({ image: img }).catch(rej);
  });
}
function seek(v, t) {
  return new Promise(function (res) {
    var done = false, f = function () { if (done) return; done = true; v.removeEventListener('seeked', f); res(); };
    v.addEventListener('seeked', f); v.currentTime = Math.min(Math.max(0, t), Math.max(0, v.duration - 0.001));
    setTimeout(f, 1500);
  });
}

/* ---------- 숫자 ---------- */
var BONES = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28]];
function P(f, i) { var l = f.lm[i]; return [l[0] * f.W, l[1] * f.H]; }
function mid(a, b) { return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; }
function dist(a, b) { return Math.hypot(a[0] - b[0], a[1] - b[1]); }
function angAt(a, b, c) { var v1 = [a[0] - b[0], a[1] - b[1]], v2 = [c[0] - b[0], c[1] - b[1]]; var d = (v1[0] * v2[0] + v1[1] * v2[1]) / (Math.hypot(v1[0], v1[1]) * Math.hypot(v2[0], v2[1]) || 1); return Math.acos(Math.max(-1, Math.min(1, d))) * 180 / Math.PI; }
function handY(f) { return (f.lm[15][1] + f.lm[16][1]) / 2; }
/* 네 장면 찾기: 손 높이(작을수록 높음) */
function phases(F) {
  var n = F.length; if (n < 12) return null;
  var y = F.map(handY), sy = y.map(function (_, i) { var a = y.slice(Math.max(0, i - 1), i + 2); return a.reduce(function (s, x) { return s + x; }, 0) / a.length; });
  var base = sy.slice(0, Math.min(8, n)).sort(function (a, b) { return a - b; })[Math.floor(Math.min(8, n) / 2)];
  var s = -1; for (var i = 1; i < n; i++) if (Math.abs(sy[i] - base) > 0.03) { s = i; break; }
  if (s < 0) return null;
  var addr = Math.max(0, s - 2), addrY = sy[addr], k1 = -1, k2 = -1;
  for (i = s; i < n; i++) if (sy[i] < addrY - 0.15) { k1 = i; break; }
  if (k1 < 0) return null;
  for (i = k1; i < n; i++) if (sy[i] >= addrY - 0.04) { k2 = i; break; }
  if (k2 < 0) return null;
  var top = s; for (i = s; i <= k2; i++) if (sy[i] < sy[top]) top = i;
  for (i = Math.max(s, top - 2); i <= Math.min(k2, top + 2); i++) if (y[i] < y[top]) top = i; /* 다듬기 전 값으로 꼭대기 바로잡기 */
  var imp = k2; for (i = k2; i < Math.min(n, k2 + 5); i++) if (sy[i] > sy[imp]) imp = i;
  var fin = n - 1; for (i = imp + 1; i < n; i++) if (sy[i] < sy[fin] - 0.001) fin = i;
  if (!(addr < top && top < imp && imp <= fin)) return null;
  return { addr: addr, start: s, top: top, imp: imp, fin: fin };
}
function metrics(F, ph, mode) {
  var A = F[ph.addr], T = F[ph.top], I = F[ph.imp], out = [];
  var back = F[ph.top].t - F[ph.addr].t, down = F[ph.imp].t - F[ph.top].t;
  var tempo = down > 0 ? back / down : null;
  out.push({ k: 'tempo', t: '템포 (백스윙 : 다운스윙)', v: tempo ? tempo.toFixed(1) + ' : 1' : '-', ok: tempo ? tempo >= 2.4 && tempo <= 3.6 : null, note: '흔히 3 : 1 안팎 · 백스윙 ' + back.toFixed(2) + '초 / 다운스윙 ' + down.toFixed(2) + '초' });
  var shW = dist(P(A, 11), P(A, 12)), hipW = dist(P(A, 23), P(A, 24)), torso = dist(mid(P(A, 11), P(A, 12)), mid(P(A, 23), P(A, 24)));
  if (mode === 'face') {
    var hx = (P(I, 0)[0] - P(A, 0)[0]) / (shW || 1), hy = (P(I, 0)[1] - P(A, 0)[1]) / (torso || 1);
    out.push({ k: 'head', t: '머리 좌우 (어드레스→임팩트)', v: Math.round(Math.abs(hx) * 100) + '%', ok: Math.abs(hx) <= 0.25, note: '어깨 폭에 견줌 · ' + (hx < 0 ? '타겟 반대쪽(오른쪽)으로' : '타겟 쪽으로') + ' · 25% 안이면 좋음' });
    out.push({ k: 'headv', t: '머리 위아래 (어드레스→임팩트)', v: Math.round(Math.abs(hy) * 100) + '%', ok: Math.abs(hy) <= 0.15, note: '몸통 길이에 견줌 · ' + (hy < 0 ? '일어남' : '내려앉음') + ' · 15% 안이면 좋음' });
    var sway = (mid(P(T, 23), P(T, 24))[0] - mid(P(A, 23), P(A, 24))[0]) / (hipW || 1);
    out.push({ k: 'sway', t: '엉덩이 밀림 (어드레스→탑)', v: Math.round(Math.abs(sway) * 100) + '%', ok: sway > -0.35, note: '골반 폭에 견줌 · ' + (sway < 0 ? '오른쪽(뒤)으로 밀림' : '제자리 또는 타겟 쪽') + ' · 뒤로 35% 넘으면 스웨이' });
  } else {
    var sp = function (f) { var s = mid(P(f, 11), P(f, 12)), h = mid(P(f, 23), P(f, 24)); return Math.atan2(Math.abs(s[0] - h[0]), h[1] - s[1]) * 180 / Math.PI; };
    var dA = sp(A), dI = sp(I);
    out.push({ k: 'spine', t: '척추 기울기 (어드레스→임팩트)', v: Math.round(dA) + '° → ' + Math.round(dI) + '°', ok: dA - dI <= 8, note: '임팩트에서 8° 넘게 서면 「일어남(얼리 익스텐션)」' });
    var kA = angAt(P(A, 24), P(A, 26), P(A, 28)), kT = angAt(P(T, 24), P(T, 26), P(T, 28));
    out.push({ k: 'knee', t: '오른 무릎 굽힘 (어드레스→탑)', v: Math.round(kA) + '° → ' + Math.round(kT) + '°', ok: kT - kA <= 12, note: '탑에서 12° 넘게 펴지면 무릎이 일어남' });
  }
  var arm = angAt(P(T, 11), P(T, 13), P(T, 15));
  out.push({ k: 'arm', t: '왼팔 (탑)', v: Math.round(arm) + '°', ok: arm >= 145, note: '180°가 쭉 편 팔 · 145° 아래면 많이 굽음 (몸이 가리면 부정확)' });
  return { list: out, tempo: tempo };
}
function snapshot(v, f, label) {
  var w = 360, h = Math.round(w * f.H / f.W), c = document.createElement('canvas'); c.width = w; c.height = h;
  var g = c.getContext('2d'); g.drawImage(v, 0, 0, w, h);
  g.lineWidth = 3; g.strokeStyle = '#7CF0A8'; g.lineCap = 'round';
  BONES.forEach(function (b) { var a = f.lm[b[0]], d = f.lm[b[1]]; if (a[2] < 0.3 || d[2] < 0.3) return; g.beginPath(); g.moveTo(a[0] * w, a[1] * h); g.lineTo(d[0] * w, d[1] * h); g.stroke(); });
  g.fillStyle = '#FFE066'; [0, 15, 16].forEach(function (i) { var a = f.lm[i]; g.beginPath(); g.arc(a[0] * w, a[1] * h, 4, 0, 7); g.fill(); });
  g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(0, 0, w, 24); g.fillStyle = '#fff'; g.font = 'bold 14px sans-serif'; g.fillText(label + '  ' + f.t.toFixed(2) + '초', 8, 17);
  return c.toDataURL('image/jpeg', 0.72);
}

/* ---------- 저장 (숫자는 기록에, 장면 사진은 이 아이폰 캐시에) ---------- */
function swSaveFrames(id, imgs) {
  if (!window.caches) return Promise.resolve();
  return caches.open(SCACHE).then(function (c) { return Promise.all(imgs.map(function (d, i) { return fetch(d).then(function (r) { return c.put('/sw/' + id + '/' + i + '.jpg', r); }); })); }).catch(function () {});
}
function swLoadFrames(id) {
  if (!window.caches) return Promise.resolve([]);
  return caches.open(SCACHE).then(function (c) { return Promise.all([0, 1, 2, 3].map(function (i) { return c.match('/sw/' + id + '/' + i + '.jpg').then(function (r) { return r ? r.blob().then(function (b) { return URL.createObjectURL(b); }) : null; }); })); }).catch(function () { return []; });
}
function swTrim() {
  S.swings = S.swings || [];
  while (S.swings.length > 12) { var old = S.swings.shift(); if (window.caches) caches.open(SCACHE).then(function (c) { [0, 1, 2, 3].forEach(function (i) { c.delete('/sw/' + old.id + '/' + i + '.jpg'); }); }); }
}

/* ---------- 화면 ---------- */
var PH = ['어드레스', '탑', '임팩트', '피니시'];
function swingScreen() {
  var h = '<div class="head"><button class="btn sm" id="swBack">‹ 분석</button><div class="grow"><div class="sub">폰 카메라만으로 · 관절 추적 + Claude</div><h1>스윙 분석</h1></div></div>';
  h += '<details class="card"' + ((S.swings || []).length ? '' : ' open') + '><summary><b>찍는 법</b> <span class="muted">(처음 한 번 읽기)</span></summary><ul class="howto">' +
    '<li><b>정면</b>: 공 쪽에서 나를 마주 보고, <b>뒤에서</b>: 타겟 반대쪽(내 등 뒤)에서 타겟을 향해</li><li>폰은 허리 높이, 3m쯤 떨어져 <b>머리부터 발, 클럽까지</b> 다 나오게 세로로</li><li>스윙 하나만: 어드레스 1초 멈춘 뒤 스윙, 피니시에서 1초 멈춤 (영상 3~8초)</li><li>슬로모션보다 <b>보통 영상</b>이 템포가 정확합니다</li><li>밝은 곳, 몸에 붙는 옷이 잘 잡힙니다</li></ul></details>';
  h += '<div class="grid g2" style="margin-bottom:8px"><button class="chip' + (SWG.viewMode === 'face' ? ' solid on' : '') + '" data-vm="face">정면</button><button class="chip' + (SWG.viewMode === 'dtl' ? ' solid on' : '') + '" data-vm="dtl">뒤에서 (측면)</button></div>';
  h += '<div class="row" style="gap:6px;margin-bottom:8px"><span class="muted">클럽</span><select id="swClub" class="sinput grow" style="height:44px;border-radius:12px">' + S.bag.map(function (k) { return '<option value="' + esc(k.id) + '"' + (k.id === (SWG.club || '7i') ? ' selected' : '') + '>' + esc(k.name) + '</option>'; }).join('') + '</select></div>';
  h += '<div class="grid g2"><label class="btn pri" style="display:flex;align-items:center;justify-content:center">🎥 찍기<input type="file" accept="video/*" capture="environment" id="swCam" hidden></label><label class="btn" style="display:flex;align-items:center;justify-content:center">🖼 앨범에서<input type="file" accept="video/*" id="swPick" hidden></label></div>';
  h += '<div id="swWork"></div><div id="swRes"></div>';
  var past = (S.swings || []).slice().reverse();
  if (past.length) h += '<div class="lbl">지난 스윙 <small>· 누르면 장면과 Claude 답을 다시 봅니다</small></div>' + past.map(function (s) { return '<button class="course" data-sw="' + s.id + '"><span class="grow"><b>' + new Date(s.at).toLocaleDateString('ko-KR') + ' · ' + esc(clubName(s.club)) + '</b><br><span class="muted">' + (s.view === 'face' ? '정면' : '뒤에서') + ' · 템포 ' + (s.tempo ? s.tempo.toFixed(1) + ':1' : '-') + ' · 확인할 것 ' + s.flags + '개</span></span><span class="muted">›</span></button>'; }).join('');
  $('#app').innerHTML = h;
  $('#swBack').onclick = function () { go('stats'); };
  document.querySelectorAll('[data-vm]').forEach(function (b) { b.onclick = function () { SWG.viewMode = b.dataset.vm; swingScreen(); }; });
  $('#swClub').onchange = function () { SWG.club = this.value; };
  $('#swCam').onchange = $('#swPick').onchange = function () { if (this.files && this.files[0]) swLoadVideo(this.files[0]); };
  document.querySelectorAll('[data-sw]').forEach(function (b) { b.onclick = function () { swShowSaved(+b.dataset.sw); }; });
  loadPose().catch(function () {}); /* 미리 받아 둠 */
}
function swLoadVideo(file) {
  if (SWG.url) URL.revokeObjectURL(SWG.url);
  SWG.url = URL.createObjectURL(file); SWG.res = null;
  $('#swRes').innerHTML = '';
  $('#swWork').innerHTML = '<div class="card" style="padding:8px"><video id="swV" src="' + SWG.url + '" playsinline muted controls preload="auto" style="width:100%;max-height:60vh;border-radius:10px;background:#000"></video>' +
    '<div class="row" style="gap:6px;margin-top:6px;flex-wrap:wrap"><button class="chip" data-rate="0.25">¼배</button><button class="chip" data-rate="0.5">½배</button><button class="chip" data-rate="1">보통</button><span class="grow"></span><button class="chip" data-step="-1" aria-label="한 장면 뒤로">◀</button><button class="chip" data-step="1" aria-label="한 장면 앞으로">▶</button></div>' +
    '<button class="btn pri full" id="swGo" style="margin-top:8px">분석 시작</button><div class="muted" id="swOut" style="margin-top:6px"></div></div>';
  var v = $('#swV');
  document.querySelectorAll('[data-rate]').forEach(function (b) { b.onclick = function () { v.playbackRate = +b.dataset.rate; v.play(); }; });
  document.querySelectorAll('[data-step]').forEach(function (b) { b.onclick = function () { v.pause(); v.currentTime = Math.max(0, v.currentTime + (+b.dataset.step) / 30); }; });
  $('#swGo').onclick = function () { swAnalyze(v); };
}
function swAnalyze(v) {
  if (SWG.busy) return; SWG.busy = true;
  var out = $('#swOut'), btn = $('#swGo'); btn.disabled = true;
  out.textContent = '관절 추적 프로그램을 여는 중… (처음 한 번 10초쯤)';
  var F = [];
  loadPose().then(function () {
    if (!(v.duration > 0)) return new Promise(function (r) { v.addEventListener('loadedmetadata', r, { once: true }); });
  }).then(function () {
    var dur = Math.min(v.duration, 12), fps = Math.min(30, Math.floor(240 / dur)), n = Math.floor(dur * fps), i = 0;
    var W = v.videoWidth, H = v.videoHeight;
    function next() {
      if (i >= n) return Promise.resolve();
      var t = i / fps; i++;
      return seek(v, t).then(function () { return detect(v); }).then(function (lm) {
        if (lm) F.push({ t: t, W: W, H: H, lm: lm.map(function (p) { return [p.x, p.y, p.visibility == null ? 1 : p.visibility]; }) });
        out.textContent = '관절 찾는 중… ' + i + ' / ' + n;
      }).then(next);
    }
    return next();
  }).then(function () {
    if (F.length < 12) throw new Error('사람을 찾지 못했습니다 — 몸 전체가 보이게 다시 찍어 주세요');
    var ph = phases(F);
    if (!ph) throw new Error('스윙 장면을 찾지 못했습니다 — 어드레스에서 1초 멈춘 뒤 스윙 하나만 찍어 주세요');
    var m = metrics(F, ph, SWG.viewMode);
    out.textContent = '장면 사진을 만드는 중…';
    var keys = [ph.addr, ph.top, ph.imp, ph.fin], imgs = [];
    return keys.reduce(function (pr, k, j) { return pr.then(function () { return seek(v, F[k].t).then(function () { imgs.push(snapshot(v, F[k], PH[j])); }); }); }, Promise.resolve())
      .then(function () {
        var id = Date.now(), flags = m.list.filter(function (x) { return x.ok === false; }).length;
        SWG.res = { id: id, imgs: imgs, m: m, ph: ph, times: keys.map(function (k) { return F[k].t; }) };
        S.swings = S.swings || [];
        S.swings.push({ id: id, at: id, club: SWG.club || '7i', view: SWG.viewMode, tempo: m.tempo, flags: flags, m: m.list, times: SWG.res.times });
        swTrim(); save();
        return swSaveFrames(id, imgs);
      });
  }).then(function () { out.textContent = ''; swRender(SWG.res, true); })
    .catch(function (e) { out.textContent = '분석하지 못했습니다: ' + e.message; })
    .then(function () { SWG.busy = false; if (btn) btn.disabled = false; });
}
function swRender(R, live) {
  var s = (S.swings || []).filter(function (x) { return x.id === R.id; })[0] || {};
  var list = R.m ? R.m.list : s.m;
  var h = '<div class="card"><div class="row" style="justify-content:space-between"><b>네 장면</b><span class="muted">' + (live ? '누르면 영상이 그 장면으로' : '') + '</span></div><div class="grid g2" style="margin-top:6px">' +
    R.imgs.map(function (src, i) { return src ? '<button class="swk" data-t="' + (R.times ? R.times[i] : '') + '"><img src="' + src + '" alt="' + PH[i] + '"></button>' : '<div class="muted">(사진 없음)</div>'; }).join('') + '</div></div>';
  h += '<div class="card"><b>숫자</b> <span class="muted">' + (s.view === 'dtl' || (live && SWG.viewMode === 'dtl') ? '뒤에서' : '정면') + ' · 어림 기준</span>' + list.map(function (x) {
    return '<div class="swm"><div class="row" style="justify-content:space-between"><span>' + (x.ok === false ? '⚠️ ' : x.ok ? '✓ ' : '') + esc(x.t) + '</span><b class="num">' + esc(x.v) + '</b></div><div class="muted" style="font-size:12px">' + esc(x.note) + '</div></div>'; }).join('') + '</div>';
  h += '<div class="card"><b>Claude의 고칠 점</b>' + (s.ai ? '<div class="plant">' + esc(s.ai) + '</div>' : '') + '<button class="btn full' + (s.ai ? '' : ' pri') + '" id="swAi" style="margin-top:6px">' + (s.ai ? '다시 묻기' : 'Claude에게 고칠 점 묻기 (네 장면 + 숫자 + 책)') + '</button><div class="muted" id="swAiOut"></div></div>';
  var others = (S.swings || []).filter(function (x) { return x.id !== R.id; });
  if (others.length) h += '<div class="card"><b>나란히 보기</b> <span class="muted">예전 스윙과 같은 장면끼리</span><select id="swCmp" class="sinput" style="width:100%;height:44px;margin-top:6px;border-radius:12px"><option value="">고르세요</option>' + others.slice().reverse().map(function (x) { return '<option value="' + x.id + '">' + new Date(x.at).toLocaleDateString('ko-KR') + ' · ' + esc(clubName(x.club)) + ' · ' + (x.view === 'face' ? '정면' : '뒤에서') + '</option>'; }).join('') + '</select><div id="swCmpOut"></div></div>';
  $('#swRes').innerHTML = h;
  document.querySelectorAll('.swk').forEach(function (b) { b.onclick = function () { var v = $('#swV'); if (v && b.dataset.t !== '') { v.pause(); v.currentTime = +b.dataset.t; v.scrollIntoView({ block: 'center' }); } else { var im = b.querySelector('img'); if (im) window.open(im.src); } }; });
  $('#swAi').onclick = function () { swAsk(R, s); };
  if ($('#swCmp')) $('#swCmp').onchange = function () {
    var id = +this.value; if (!id) { $('#swCmpOut').innerHTML = ''; return; }
    swLoadFrames(id).then(function (old) {
      $('#swCmpOut').innerHTML = PH.map(function (p, i) { return '<div class="lbl">' + p + '</div><div class="grid g2"><div><div class="muted" style="font-size:11px">이번</div><img class="swc" src="' + R.imgs[i] + '" alt=""></div><div><div class="muted" style="font-size:11px">예전</div>' + (old[i] ? '<img class="swc" src="' + old[i] + '" alt="">' : '<div class="muted">(사진 없음)</div>') + '</div></div>'; }).join('');
    });
  };
  $('#swRes').scrollIntoView({ block: 'start' });
}
function swAsk(R, s) {
  var b = $('#swAi'), out = $('#swAiOut'); b.disabled = true; out.textContent = '책에서 드릴을 찾는 중…';
  var list = R.m ? R.m.list : s.m, bad = list.filter(function (x) { return x.ok === false; });
  var q = '스윙 ' + (bad.map(function (x) { return x.t; }).join(' ') || '셋업 백스윙 임팩트') + ' 드릴';
  bookContext(q).catch(function () { return { text: '' }; }).then(function (bc) {
    out.textContent = 'Claude가 네 장면을 보는 중… (20초쯤)';
    var content = [{ type: 'text', text: '내 스윙 (' + (s.view === 'dtl' ? '뒤에서 찍음' : '정면에서 찍음') + ', 클럽 ' + clubName(s.club) + ', 오른손잡이). 사진 네 장은 차례로 어드레스·탑·임팩트·피니시이고 초록 선은 앱이 찾은 관절이다.\n앱이 잰 숫자(어림 기준):\n' + list.map(function (x) { return '- ' + x.t + ': ' + x.v + (x.ok === false ? ' ⚠' : '') + ' (' + x.note + ')'; }).join('\n') }];
    R.imgs.forEach(function (d) { if (d && /^data:image\/jpeg;base64,/.test(d)) content.push({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: d.split(',')[1] } }); });
    var sys = BOOK + (bc.text ? '\n\n[책 발췌]\n' + bc.text : '') + '\n\n[이번 일] 스윙 사진 네 장과 숫자를 보고 고칠 점을 중요한 순서로 많아야 3가지. 줄마다:\n① 무엇이 보이나(어느 장면에서) → ② 왜 공에 나쁜가 → ③ 책 드릴 하나(이름·하는 법 짧게).\n마지막 줄: 잘된 점 하나와 출처(책·장). 사진에서 확실하지 않은 것(클럽 페이스·공 위치 등)은 단정하지 말고 "다시 찍어 확인"이라고 쓴다. 숫자와 사진이 다르면 사진을 믿고 그렇다고 말한다.';
    return askClaude([{ role: 'user', content: content }], { system: sys, max_tokens: 800 });
  }).then(function (t) {
    var rec = (S.swings || []).filter(function (x) { return x.id === R.id; })[0]; if (rec) { rec.ai = t.trim(); save(); }
    swRender(R, !!$('#swV'));
  }).catch(function (e) { b.disabled = false; out.textContent = '묻지 못했습니다: ' + e.message; });
}
function swShowSaved(id) {
  var s = (S.swings || []).filter(function (x) { return x.id === id; })[0]; if (!s) return;
  $('#swWork').innerHTML = '';
  swLoadFrames(id).then(function (imgs) {
    /* 저장된 사진을 Claude에 다시 보낼 수 있게 data URL로 */
    return Promise.all(imgs.map(function (u) { return !u ? null : fetch(u).then(function (r) { return r.blob(); }).then(function (b) { return new Promise(function (res) { var fr = new FileReader(); fr.onload = function () { res(fr.result); }; fr.readAsDataURL(b); }); }); }));
  }).then(function (imgs) { swRender({ id: id, imgs: imgs, m: null, times: null }, false); });
}
