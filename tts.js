/* 읽어 주기 — 책·처방·코치 화면의 글을 기기 음성으로 소리 내어 읽기
   ▶ 듣기: 화면 위에서부터 차례로 읽음(읽는 곳은 색 표시) · 읽는 중 다른 문단을 누르면 거기부터
   ⚙: 빠르기(느리게·보통·빠르게)와 목소리(기기에 있는 한국어 목소리) 고르기 */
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
    '#ttsSheet h3{margin:0 0 10px;font-size:19px}#ttsSheet .lb{margin:14px 0 6px;color:var(--tx2);font-size:14px}' +
    '#ttsSheet .opts{display:grid;gap:8px}#ttsSheet .opts.r{grid-template-columns:repeat(3,1fr)}' +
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
  function unlock() { if (unlocked) return; unlocked = true; try { var a = new Audio(SIL); a.setAttribute('playsinline', ''); a.volume = 0.01; var p = a.play(); if (p && p.catch) p.catch(function () {}); } catch (e) {} }
  function say(t) { return new Promise(function (res, rej) { var u = new SpeechSynthesisUtterance(t); u.lang = 'ko-KR'; u.rate = set.rate || 0.95; keep.push(u); if (keep.length > 5) keep.shift();
    try { if (SS.paused) SS.resume(); } catch (e) {}
    var v = voice(); if (v) { u.voice = v; u.lang = v.lang; } u.onstart = function () { if (R.started) R.started(); }; u.onend = function () { res(); };
    u.onerror = function (e) { (e.error === 'interrupted' || e.error === 'canceled') ? res() : rej(e); }; SS.speak(u); }); }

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
  function stop() { if (!R.on) return; R.on = false; R.run++; try { SS.cancel(); } catch (e) {} mark(null); btn(); }
  function read(from) {
    unlock();
    try { if (SS.speaking || SS.pending) SS.cancel(); } catch (e) {}
    R.els = blocks(); if (!R.els.length) { stop(); return; }
    var run = ++R.run; R.on = true; btn();
    var started = false; R.started = function () { started = true; };
    setTimeout(function () { if (run === R.run && R.on && !started && !SS.speaking) hint(); }, 3500);
    (function next(k) {
      if (run !== R.run) return;
      if (k >= R.els.length) { stop(); return; }
      var el = R.els[k]; R.k = k;
      if (!document.body.contains(el)) { stop(); return; }
      mark(el);
      say(clean(el)).then(function () { next(k + 1); }, function () { if (run === R.run) stop(); });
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

  function sheet() {
    var vs = voices(), cur = voice(), r = set.rate || 0.95;
    var h = '<div class="in"><h3>읽어 주기 설정</h3><div class="lb">빠르기</div><div class="opts r">' +
      RATES.map(function (x) { return '<button data-rate="' + x[0] + '" class="' + (x[0] === r ? 'on' : '') + '">' + x[1] + '</button>'; }).join('') + '</div>' +
      '<div class="lb">목소리 <span style="font-size:13px">(누르면 한 줄 들려 드립니다)</span></div><div class="opts">' +
      (vs.length ? vs.map(function (v) { return '<button data-voice="' + (v.voiceURI || v.name).replace(/"/g, '&quot;') + '" class="' + (cur && (cur.voiceURI || cur.name) === (v.voiceURI || v.name) ? 'on' : '') + '">' +
        v.name.replace(/\s*\(.*?\)\s*/g, ' ').trim() + (/premium|enhanced|고급/i.test(v.name + ' ' + (v.voiceURI || '')) ? ' ★' : '') + '</button>'; }).join('')
        : '<div class="note">이 기기에서 한국어 목소리를 찾지 못했습니다.</div>') + '</div>' +
      (/iPhone|iPad|iPod/.test(navigator.userAgent) ? '<div class="note" style="background:#FBF1E1;color:#8A5300;border-radius:10px;padding:10px 12px"><b>아이폰은 사파리에서 한국어 목소리를 「기본 목소리」 하나만 씁니다.</b> 그래서 여기서 다른 목소리를 눌러도 같은 목소리로 들릴 수 있습니다. 목소리를 바꾸려면 아이폰 <b>설정 → 손쉬운 사용 → 읽기 및 말하기 → 음성 → 한국어</b>에서 원하는 목소리(고급 목소리는 받기)를 고른 뒤, 앱을 완전히 닫았다가 다시 여세요.</div>' : '') +
      '<div class="note">★는 「고급」 목소리입니다.</div>' +
      '<button class="btn close">닫기</button></div>';
    sh.innerHTML = h; sh.style.display = 'flex';
    sh.onclick = function (e) {
      var b = e.target.closest('button');
      if (e.target === sh || (b && b.classList.contains('close'))) { sh.style.display = 'none'; try { SS.cancel(); } catch (x) {} return; }
      if (!b) return;
      if (b.dataset.rate) { set.rate = +b.dataset.rate; save(); sh.querySelectorAll('[data-rate]').forEach(function (x) { x.classList.toggle('on', x === b); }); }
      if (b.dataset.voice) { set.voice = b.dataset.voice; save(); sh.querySelectorAll('[data-voice]').forEach(function (x) { x.classList.toggle('on', x === b); }); }
      unlock(); try { if (SS.speaking || SS.pending) SS.cancel(); } catch (x) {} say('공은 오른쪽 벙커를 피해서 그린 왼쪽을 노리세요.').catch(function () {});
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
