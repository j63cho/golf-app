/* 읽어 주기 — 책·처방·코치 화면의 글을 기기 음성으로 소리 내어 읽기
   ▶ 듣기: 화면 위에서부터 차례로 읽음(읽는 곳은 색 표시) · 읽는 중 다른 문단을 누르면 거기부터
   ⚙: 빠르기(느리게·보통·빠르게)와 목소리 고르기
   v81: 서버 목소리(구글) — 아이폰 사파리는 웹앱에 처음부터 깔린 목소리(유나)만 주므로, 다른 목소리는 서버에서 받아 틀어 줌.
        받은 소리는 폰에 저장(다시 들을 때 서버를 안 부름), 서버가 안 되면 기기 목소리로 넘어감 */
(function () {
  if (!('speechSynthesis' in window)) return;
  var SS = window.speechSynthesis, KEY = 'golf-tts', ON = { books: 1, rx: 1, coach: 1 };
  var RATES = [[0.8, '느리게'], [0.95, '보통'], [1.15, '빠르게']];
  var set = {}; try { set = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) {}
  function save() { try { localStorage.setItem(KEY, JSON.stringify(set)); } catch (e) {} }
  var R = { on: false, run: 0, els: [], k: 0 };

  var css = document.createElement('style');
  css.textContent =
    '#ttsBar{position:fixed;right:14px;bottom:calc(84px + env(safe-area-inset-bottom));z-index:900;display:none;gap:8px}' +
    '#ttsBar button{height:48px;border-radius:24px;border:1px solid var(--g);background:#fff;color:var(--g);font-weight:700;font-size:16px;padding:0 18px;box-shadow:0 4px 14px rgba(0,0,0,.15)}' +
    '#ttsBar #ttsGo.on{background:var(--g);color:#fff}' +
    '#ttsBar #ttsSet{width:48px;padding:0;font-size:20px}' +
    '.tts-on{background:var(--g2)!important;border-radius:8px;box-shadow:0 0 0 5px var(--g2)}' +
    '#ttsSheet{position:fixed;inset:0;z-index:5000;background:rgba(0,0,0,.35);display:none;align-items:flex-end}' +
    '#ttsSheet .in{background:#fff;width:100%;max-height:80vh;overflow:auto;border-radius:18px 18px 0 0;padding:18px 16px calc(18px + env(safe-area-inset-bottom))}' +
    '#ttsSheet h3{margin:0 0 6px;font-size:19px}#ttsSheet .lb{margin:10px 0 6px;color:var(--tx2);font-size:14px}' +
    '#ttsSheet .opts{display:grid;gap:8px}#ttsSheet .opts.r{grid-template-columns:repeat(3,1fr)}#ttsSheet .opts.v{grid-template-columns:repeat(3,1fr);gap:6px}#ttsSheet .opts.v button{min-height:44px;padding:0 4px;text-align:center;font-size:15px}#ttsSheet .opts.v button[data-dev]{grid-column:1/-1;font-size:16px}' +
    '#ttsSheet .opts button{min-height:46px;border:1px solid #C9D2CB;background:#fff;border-radius:12px;font-size:16px;text-align:left;padding:0 14px;color:var(--tx)}' +
    '#ttsSheet .opts.r button{text-align:center}#ttsSheet .opts button.on{border:2px solid var(--g);background:var(--g2);color:var(--g);font-weight:700}' +
    '#ttsSheet .note{color:var(--tx3);font-size:13px;margin-top:10px;line-height:1.5}#ttsSheet .close{margin-top:14px;width:100%}';
  document.head.appendChild(css);
  var bar = document.createElement('div'); bar.id = 'ttsBar';
  bar.innerHTML = '<button id="ttsGo" aria-label="읽어 주기">▶ 듣기</button><button id="ttsSet" aria-label="빠르기와 목소리">⚙</button>';
  document.body.appendChild(bar);
  var sh = document.createElement('div'); sh.id = 'ttsSheet'; document.body.appendChild(sh);

  function voices() { try { return SS.getVoices().filter(function (v) { return /^ko/i.test(v.lang); }); } catch (e) { return []; } }
  function voice() { var vs = voices(); for (var i = 0; i < vs.length; i++) if ((vs[i].voiceURI || vs[i].name) === set.voice) return vs[i];
    for (i = 0; i < vs.length; i++) if (/premium|enhanced|고급/i.test(vs[i].name + ' ' + (vs[i].voiceURI || ''))) return vs[i]; return vs[0] || null; }
  // 아이폰: 무음 스위치가 켜져 있어도 들리게, 첫 누름 때 소리 없는 짧은 음을 한 번 틀어 소리 통로를 엶
  var SIL = 'data:audio/wav;base64,UklGRkQDAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YSADAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgA==', unlocked = false, keep = [];
  function unlock() { if (set.srv) prime(); if (unlocked) return; unlocked = true; try { var a = new Audio(SIL); a.setAttribute('playsinline', ''); a.volume = 0.01; var p = a.play(); if (p && p.catch) p.catch(function () {}); } catch (e) {} }
  function sayD(t) { return new Promise(function (res, rej) { var u = new SpeechSynthesisUtterance(t); u.lang = 'ko-KR'; u.rate = set.rate || 0.95; keep.push(u); if (keep.length > 5) keep.shift();
    try { if (SS.paused) SS.resume(); } catch (e) {}
    var v = voice(); if (v) { u.voice = v; u.lang = v.lang; } u.onstart = function () { if (R.started) R.started(); }; u.onend = function () { res(); };
    u.onerror = function (e) { (e.error === 'interrupted' || e.error === 'canceled') ? res() : rej(e); }; SS.speak(u); }); }


  /* ---------- v81: 서버 목소리 ---------- */
  var A = null, primed = false, srvOff = '', tQ = Promise.resolve(), pend = {}, ADB = null, IDX = 'golf-tts-idx', KEEP = 150;
  function note(m) { if (typeof toast === 'function') toast(m); }
  function srvOn() { return !!set.srv && !srvOff && typeof S !== 'undefined' && S.ai && S.ai.code; }
  function prime() { /* 누른 순간에 소리 통로를 열어 둠 — 아이폰은 그 뒤에 받은 소리도 틀게 해 줌 */
    if (!A) { A = new Audio(); A.setAttribute('playsinline', ''); A.preload = 'auto'; }
    if (primed) return; primed = true; try { A.src = SIL; var p = A.play(); if (p && p.catch) p.catch(function () { primed = false; }); } catch (e) { primed = false; } }
  function srvCall(o) { var ai = S.ai || {};
    return fetch(watchUrl(), { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Golf-Code': encodeURIComponent(String(ai.code || '').trim()) }, body: JSON.stringify(o) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) { var e = new Error(j.error || ('서버 응답 ' + r.status)); e.kind = j.kind || (r.status === 401 ? 'code' : (r.status === 400 ? 'old' : '')); throw e; } return j; }); }); }
  function adb() { if (!ADB) ADB = new Promise(function (ok, no) { var r = indexedDB.open('golf-tts', 1); r.onupgradeneeded = function () { r.result.createObjectStore('a'); }; r.onsuccess = function () { ok(r.result); }; r.onerror = function () { ADB = null; no(r.error); }; }); return ADB; }
  function aGet(k) { return adb().then(function (d) { return new Promise(function (ok) { var q = d.transaction('a').objectStore('a').get(k); q.onsuccess = function () { ok(q.result || null); }; q.onerror = function () { ok(null); }; }); }).catch(function () { return null; }); }
  function aPut(k, v) { return adb().then(function (d) { return new Promise(function (ok) { var t = d.transaction('a', 'readwrite'), st = t.objectStore('a'); st.put(v, k);
      var ix = []; try { ix = JSON.parse(localStorage.getItem(IDX) || '[]'); } catch (e) {} ix = ix.filter(function (x) { return x !== k; }); ix.push(k);
      while (ix.length > KEEP) st.delete(ix.shift()); try { localStorage.setItem(IDX, JSON.stringify(ix)); } catch (e) {}
      t.oncomplete = t.onerror = t.onabort = function () { ok(); }; }); }).catch(function () {}); }
  function hsh(s) { var a = 2166136261, b = 5381; for (var i = 0; i < s.length; i++) { var c = s.charCodeAt(i); a = Math.imul(a ^ c, 16777619); b = (Math.imul(b, 33) + c) | 0; } return (a >>> 0).toString(36) + (b >>> 0).toString(36) + s.length.toString(36); }
  function b64buf(b) { var s = atob(b), u = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u.buffer; }
  function getAudio(t) { /* 폰에 있으면 그것, 없으면 서버에서 (한 번에 하나씩 — 서버가 글자 수를 바르게 세게) */
    var k = set.srv + '|' + hsh(t); if (pend[k]) return pend[k];
    var p = aGet(k).then(function (hit) { if (hit) return hit;
      var q = tQ.then(function () { return srvCall({ op: 'tts', text: t, voice: set.srv }); }); tQ = q.catch(function () {});
      return q.then(function (j) { var buf = b64buf(j.audio); aPut(k, buf); return buf; }); });
    pend[k] = p; var done = function () { delete pend[k]; }; p.then(done, done); return p; }
  function chunks(t) { if (t.length <= 1200) return [t]; var out = [], cur = '';
    t.split(/(?<=[.!?。…])\s+/).forEach(function (x) { while (x.length > 1200) { out.push(x.slice(0, 1200)); x = x.slice(1200); } if ((cur + ' ' + x).length > 1200) { if (cur) out.push(cur); cur = x; } else cur = cur ? cur + ' ' + x : x; });
    if (cur) out.push(cur); return out; }
  function pr() { return Math.round((set.rate || 0.95) / 0.95 * 100) / 100; }
  function playBuf(buf) { return new Promise(function (res, rej) { prime();
    var url = URL.createObjectURL(new Blob([buf], { type: 'audio/mpeg' })), fin = function () { A.onended = A.onerror = null; try { URL.revokeObjectURL(url); } catch (e) {} };
    A.onended = function () { fin(); res(); }; A.onerror = function () { fin(); rej(new Error('받은 소리를 틀지 못했습니다')); };
    A.src = url; A.playbackRate = pr();
    var p = A.play(); if (p && p.then) p.then(function () { A.playbackRate = pr(); if (R.started) R.started(); }, function (e) { fin(); rej(e); }); }); }
  function sayS(t) { var cs = chunks(t), run = R.run;
    return cs.reduce(function (p, c) { return p.then(function () { if (run !== R.run) return; return getAudio(c).then(function (buf) { if (run !== R.run) return; return playBuf(buf); }); }); }, Promise.resolve()); }
  function why(e) { return e.kind === 'cap' ? '이번 달 무료 분량을 다 써서' : e.kind === 'nokey' ? '서버에 구글 키가 없어서' : e.kind === 'code' ? '입장 코드가 맞지 않아서' : e.kind === 'old' ? '서버 코드가 예전 판(판 6 필요)이라' : '서버 목소리를 받지 못해서'; }
  function say(t) { if (!srvOn()) return sayD(t); var run = R.run;
    return sayS(t).catch(function (e) { if (run !== R.run) return; if (e && e.kind) srvOff = e.kind; note(why(e || {}) + ' 아이폰 목소리로 읽습니다'); return sayD(t); }); }
  function ahead(k) { /* 다음 문단을 미리 받아 둠 */ if (!srvOn() || !R.els[k]) return; try { chunks(clean(R.els[k])).slice(0, 1).forEach(function (c) { getAudio(c).catch(function () {}); }); } catch (e) {} }

  // 읽을 덩어리: 제목·문단·목록 — 다른 덩어리를 품은 것과 단추·입력칸 안은 빼고
  function blocks() {
    var app = document.getElementById('app'); if (!app) return [];
    var all = [].slice.call(app.querySelectorAll('h1,h2,h3,h4,p,li,blockquote,td,.ans,.snip,.msg'));
    return all.filter(function (el) {
      if (el.closest('button,input,textarea,select,.leaflet-container')) return false;
      if (el.offsetParent === null) return false;
      for (var i = 0; i < all.length; i++) if (all[i] !== el && el.contains(all[i])) return false;
      return clean(el).length > 1;
    });
  }
  function clean(el) { return (el.innerText || el.textContent || '').replace(/\s+/g, ' ').replace(/[›‹▶★✓·]/g, ' ').trim(); }
  function mark(el) { R.els.forEach(function (e) { e.classList.remove('tts-on'); }); if (el) { el.classList.add('tts-on'); try { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) {} } }
  function btn() { var g = document.getElementById('ttsGo'); g.textContent = R.on ? '❚❚ 멈춤' : '▶ 듣기'; g.classList.toggle('on', R.on); }
  function stop() { if (!R.on) return; R.on = false; R.run++; try { SS.cancel(); } catch (e) {} try { if (A) { A.onended = A.onerror = null; A.pause(); } } catch (e) {} mark(null); btn(); }
  function read(from) {
    unlock();
    try { if (SS.speaking || SS.pending) SS.cancel(); } catch (e) {} try { if (A) { A.onended = A.onerror = null; A.pause(); } } catch (e) {}
    R.els = blocks(); if (!R.els.length) { stop(); return; }
    var run = ++R.run; R.on = true; btn();
    var started = false; R.started = function () { started = true; };
    setTimeout(function () { if (run === R.run && R.on && !started && !SS.speaking && !srvOn()) hint(); }, 3500);
    (function next(k) {
      if (run !== R.run) return;
      if (k >= R.els.length) { stop(); return; }
      var el = R.els[k]; R.k = k;
      if (!document.body.contains(el)) { stop(); return; }
      mark(el);
      say(clean(el)).then(function () { next(k + 1); }, function () { if (run === R.run) stop(); }); ahead(k + 1);
    })(from || 0);
  }
  var INAPP = /KAKAOTALK|NAVER|Instagram|FBAN|FBAV|Line\//i.test(navigator.userAgent);
  function hint(first) { var t = document.createElement('div');
    t.textContent = INAPP ? '카카오톡 같은 앱 안의 화면에서는 읽어 주기 소리가 나지 않습니다. 오른쪽 아래 ⋯(또는 공유) → 「Safari로 열기」를 눌러 사파리에서 열어 주세요. (홈 화면에 추가도 사파리에서)'
      : '소리가 안 나면: ① 아이폰 옆 무음 스위치를 끄고 ② 소리 크기를 올린 뒤 ③ 다시 눌러 주세요 (목소리 ' + voices().length + '개)';
    t.style.cssText = 'position:fixed;left:12px;right:12px;bottom:calc(140px + env(safe-area-inset-bottom));z-index:6000;background:#18201B;color:#fff;padding:12px 14px;border-radius:12px;font-size:15px;line-height:1.5';
    document.body.appendChild(t); setTimeout(function () { t.remove(); }, 7000); }
  document.getElementById('ttsGo').onclick = function () { if (!R.on && INAPP) hint(); R.on ? stop() : read(0); };
  document.getElementById('ttsSet').onclick = function () { stop(); sheet(); };
  // 읽는 중 다른 문단을 누르면 거기부터
  document.addEventListener('click', function (e) {
    if (!R.on || e.target.closest('#ttsBar,button,a,input')) return;
    for (var i = 0; i < R.els.length; i++) if (R.els[i].contains(e.target)) { read(i); return; }
  });

  var SAMPLE = '공은 오른쪽 벙커를 피해서 그린 왼쪽을 노리세요.', CH8 = /-(Aoede|Kore|Leda|Zephyr|Charon|Fenrir|Orus|Puck)$/, srvList = null;
  function vLabel(v) { var c = /Chirp3-HD-(.+)$/.exec(v.name), n = /Neural2-(.+)$/.exec(v.name); return (v.g === 'm' ? '남 ' : '여 ') + (c ? c[1] + ' ★' : (n ? n[1] : v.name)); }
  function sheet() {
    var vs = voices(), cur = voice(), r = set.rate || 0.95, hasCode = typeof S !== 'undefined' && S.ai && S.ai.code;
    var dev = cur ? cur.name.replace(/\s*\(.*?\)\s*/g, ' ').trim() : '기기 목소리';
    var h = '<div class="in"><h3>읽어 주기 설정</h3><div class="lb">빠르기</div><div class="opts r">' +
      RATES.map(function (x) { return '<button data-rate="' + x[0] + '" class="' + (x[0] === r ? 'on' : '') + '">' + x[1] + '</button>'; }).join('') + '</div>' +
      '<div class="lb">목소리 <span style="font-size:13px">(누르면 한 줄 들려 드립니다)</span></div>' +
      '<div class="opts v" id="ttsVs"><button data-dev="1" class="' + (set.srv ? '' : 'on') + '">' + dev + ' <small>(아이폰)</small></button></div>' +
      '<div class="note" id="ttsVn">' + (hasCode ? '서버 목소리를 불러오는 중…' : '다른 목소리(서버 목소리)는 「설정」에 입장 코드를 넣으면 나옵니다.') + '</div>' +
      '<button class="btn close">닫기</button></div>';
    sh.innerHTML = h; sh.style.display = 'flex';
    var fill = function (j) { srvList = j; var box = document.getElementById('ttsVs'), nt = document.getElementById('ttsVn'); if (!box || !nt) return;
      var n2 = j.voices.filter(function (v) { return /Neural2/.test(v.name); }), ch = j.voices.filter(function (v) { return /Chirp3/.test(v.name); }), c8 = ch.filter(function (v) { return CH8.test(v.name); });
      var list = n2.concat(c8.length ? c8 : ch.slice(0, 8)).sort(function (a, b) { return (a.g < b.g ? -1 : a.g > b.g ? 1 : 0) || (a.name < b.name ? -1 : 1); });
      box.insertAdjacentHTML('beforeend', list.map(function (v) { return '<button data-srv="' + v.name + '" class="' + (set.srv === v.name ? 'on' : '') + '">' + vLabel(v) + '</button>'; }).join(''));
      nt.textContent = '★ 가장 자연스러운 목소리 · 서버 목소리는 인터넷 필요 · 이번 달 ' + (j.used || 0).toLocaleString() + ' / ' + (j.cap || 0).toLocaleString() + '자 (무료 범위만 씀)'; };
    if (hasCode) { if (srvList) fill(srvList); (srvList ? Promise.resolve() : srvCall({ op: 'ttsvoices' }).then(fill)).catch(function (e) { var nt = document.getElementById('ttsVn'); if (nt) nt.textContent = '서버 목소리를 불러오지 못했습니다 — ' + (e.kind === 'nokey' ? '서버에 구글 키(GOOGLE_TTS_KEY)가 없습니다' : e.kind === 'old' ? '서버 코드를 판 6으로 바꿔야 합니다' : e.kind === 'code' ? '입장 코드가 맞지 않습니다' : e.message); }); }
    sh.onclick = function (e) {
      var b = e.target.closest('button');
      if (e.target === sh || (b && b.classList.contains('close'))) { sh.style.display = 'none'; try { SS.cancel(); } catch (x) {} try { if (A) A.pause(); } catch (x) {} return; }
      if (!b) return;
      if (b.dataset.rate) { set.rate = +b.dataset.rate; save(); sh.querySelectorAll('[data-rate]').forEach(function (x) { x.classList.toggle('on', x === b); }); }
      if (b.dataset.dev || b.dataset.srv) { set.srv = b.dataset.srv || ''; srvOff = ''; save(); sh.querySelectorAll('[data-dev],[data-srv]').forEach(function (x) { x.classList.toggle('on', x === b); }); }
      unlock(); try { if (SS.speaking || SS.pending) SS.cancel(); } catch (x) {} try { if (A) { A.onended = A.onerror = null; A.pause(); } } catch (x) {}
      if (set.srv) getAudio(SAMPLE).then(playBuf).catch(function (x) { note('서버 목소리를 받지 못했습니다: ' + (x && x.message || '')); }); else sayD(SAMPLE).catch(function () {});
    };
  }

  // 책·처방·코치 화면에서만 단추 보이기, 화면이 바뀌면 읽기 멈춤
  function show() { var v = window.view; var ok = !!ON[v]; bar.style.display = ok ? 'flex' : 'none'; if (!ok) stop(); }
  var app = document.getElementById('app');
  if (app) new MutationObserver(function () {
    show();
    if (R.on && R.els.length && !document.body.contains(R.els[R.k])) stop();
  }).observe(app, { childList: true, subtree: true });
  try { SS.getVoices(); SS.onvoiceschanged = function () {}; } catch (e) {}
  show();
})();
