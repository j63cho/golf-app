/* 내 골프 — 책 읽기 · 책에서 찾기 · 코치에게 책 근거 주기
   책은 Cloudflare 서버가 잠긴 파일을 열어 줄 때만 받습니다(입장 코드 필요).
   받은 책은 이 아이폰 안(캐시)에 두어 코스에서도 읽을 수 있습니다. */

var BK = { shelf: null, books: {}, chunks: null, idf: null };
var BCACHE = 'golf-books-v1';

function serverPost(body) {
  var ai = S.ai || {};
  if (!ai.url) ai.url = def().ai.url;   /* 서버 주소는 앱에 들어 있음 */
  if (!ai.code) return Promise.reject(new Error('입장 코드가 비어 있습니다 — ☰ 메뉴 → 「설정」의 「Claude 연결」 칸에 입장 코드만 넣어 주세요'));
  var url = String(ai.url).trim().replace(/\/+$/, ''); if (!/^https:\/\//i.test(url)) url = 'https://' + url.replace(/^\w+:\/\//, '');
  return fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Golf-Code': encodeURIComponent(String(ai.code).trim()) }, body: JSON.stringify(body) })
    .then(function (r) {
      if (r.ok) return r;
      return r.json().catch(function () { return {}; }).then(function (j) { throw new Error(j.error && (j.error.message || j.error) || ('서버 응답 ' + r.status)); });
    }, function (e) { throw new Error('서버에 닿지 못했습니다 (' + (e && e.message || '인터넷 확인') + ')'); });
}
function cacheGet(key) {
  if (!window.caches) return Promise.resolve(null);
  return caches.open(BCACHE).then(function (c) { return c.match('/bk/' + key); }).catch(function () { return null; });
}
function cachePut(key, resp) {
  if (!window.caches) return Promise.resolve();
  return caches.open(BCACHE).then(function (c) { return c.put('/bk/' + key, resp); }).catch(function () {});
}
/* 책 파일 받기: 캐시에 있으면 캐시, 없으면 서버 */
/* v85: 잠그지 않은 책(books-open 폴더) — 입장 코드 없이 앱 주소에서 바로 받음 (2026-12-26 「70타 깨기」) */
var OPENB = null;
function openShelf() {
  if (OPENB) return Promise.resolve(OPENB);
  return fetch('books-open/shelf.json?v=' + APPV).then(function (r) { if (!r.ok) throw new Error('shelf ' + r.status); return cachePut('open-shelf', r.clone()).then(function () { return r.json(); }); })
    .catch(function () { return cacheGet('open-shelf').then(function (hit) { return hit ? hit.json() : []; }); })
    .then(function (s) { OPENB = s || []; return OPENB; });
}
function isOpenFile(name) { return (OPENB || []).some(function (b) { return name === b.id + '.bin' || name.indexOf(b.id + '-') === 0; }); }
function openFile(name, ver) {
  var path = 'books-open/' + (/-(\d+|cover)\.bin$/.test(name) ? name.replace(/\.bin$/, '.webp') : name.replace(/\.bin$/, '.json')) + (ver ? '?v=' + ver : '');
  return fetch(path).then(function (r) { if (!r.ok) throw new Error('책 파일을 받지 못했습니다 (' + r.status + ')'); return r; }, function () { throw new Error('인터넷 연결을 확인해 주세요'); });
}
function bookFile(name, ver) {
  var key = name + (ver ? '?v=' + ver : '');
  return cacheGet(key).then(function (hit) {
    if (hit) return hit;
    if (isOpenFile(name)) return openFile(name, ver).then(function (r) { return cachePut(key, r.clone()).then(function () { return r; }); });
    return serverPost({ op: 'book', name: name }).then(function (r) { return cachePut(key, r.clone()).then(function () { return r; }); });
  });
}
function loadShelf() {
  if (BK.shelf) return Promise.resolve(BK.shelf);
  /* 책장은 늘 새로 받아 보고, 안 되면(코스에서 인터넷 없음) 캐시 */
  return serverPost({ op: 'book', name: 'shelf.bin' })
    .then(function (r) { return cachePut('shelf.bin', r.clone()).then(function () { return r.json(); }); })
    .catch(function (e) { return cacheGet('shelf.bin').then(function (hit) { if (!hit) throw e; return hit.json(); }); })
    .then(function (s) { return openShelf().then(function (o) { s = s.filter(function (b) { return !o.some(function (x) { return x.id === b.id; }); });
            o.forEach(function (x) { var sr = String(x.series).replace(/ \d+$/, ''), at = -1; s.forEach(function (b, i) { if (String(b.series).replace(/ \d+$/, '') === sr) at = i; }); if (at < 0) s.push(x); else s.splice(at + 1, 0, x); });   /* 같은 시리즈 바로 뒤에 끼움 */
            return s; }); },
          function (e) { return openShelf().then(function (o) { if (!o.length) throw e; return o; }); })   /* 입장 코드가 없어도 잠그지 않은 책은 보임 */
    .then(function (s) { BK.shelf = s; return s; });
}
function shelfItem(id) { return (BK.shelf || []).filter(function (b) { return b.id === id; })[0]; }
function loadBook(id) {
  if (BK.books[id]) return Promise.resolve(BK.books[id]);
  return loadShelf().then(function () { var it = shelfItem(id); return bookFile(id + '.bin', it && it.v); })
    .then(function (r) { return r.json(); }).then(function (b) { BK.books[id] = b; BK.chunks = null; return b; });
}
function hasBook(id) {
  var it = shelfItem(id);
  return cacheGet(id + '.bin' + (it ? '?v=' + it.v : '')).then(function (h) { return !!h; });
}
function loadAllBooks() {
  return loadShelf().then(function (s) { return Promise.all(s.map(function (b) { return loadBook(b.id); })); });
}
/* 그림: 서버(또는 캐시)에서 받아 화면에 */
var imgURL = {};
function fillImages(root) {
  root.querySelectorAll('img[data-img]').forEach(function (im) {
    var id = im.dataset.img;
    im.alt = im.alt || '그림';
    if (imgURL[id]) { im.src = imgURL[id]; return; }
    im.style.minHeight = '80px';
    bookFile(id + '.bin').then(function (r) { return r.blob(); })
      .then(function (b) { imgURL[id] = URL.createObjectURL(b); im.src = imgURL[id]; im.style.minHeight = ''; })
      .catch(function () { im.replaceWith(Object.assign(document.createElement('div'), { className: 'muted', textContent: '(그림을 받지 못했습니다 — 인터넷 연결 뒤 다시 열어 주세요)' })); });
  });
}

/* ---------- 책에서 찾기 (폰 안에서, 두 글자 묶음 점수) ---------- */
function plainOf(h) {
  return h.replace(/<\/(p|h\d|li|tr|div|figcaption)>/g, '\n').replace(/<\/t[dh]>/g, ' | ').replace(/<img[^>]*>/g, '').replace(/<[^>]+>/g, '')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&').replace(/\n\s*\n+/g, '\n').trim();
}
function grams(t) {
  var s = String(t).toLowerCase().replace(/[^0-9a-z가-힣]+/g, ' '), g = {};
  s.split(' ').forEach(function (w) { if (!w) return; if (w.length === 1) { g[w] = (g[w] || 0) + 1; return; } for (var i = 0; i < w.length - 1; i++) { var k = w.substr(i, 2); g[k] = (g[k] || 0) + 1; } });
  return g;
}
function buildChunks() {
  var out = [];
  Object.keys(BK.books).forEach(function (id) {
    var b = BK.books[id];
    b.chapters.forEach(function (ch) {
      if (/시리즈/.test(ch.title)) return;
      var parts = ch.html.split(/(?=<h2>)/);
      parts.forEach(function (p) {
        var hm = p.match(/^<h2>([\s\S]*?)<\/h2>/), sec = hm ? plainOf(hm[1]) : '';
        var txt = plainOf(p);
        for (var i = 0; i < txt.length; i += 1600) {
          var piece = txt.substr(i, 1800);
          if (piece.length < 60) continue;
          out.push({ id: id, book: b.title, n: ch.n, ch: ch.title, sec: sec, text: piece, g: grams(ch.title + ' ' + sec + ' ' + sec + ' ' + piece) });
        }
      });
    });
  });
  var df = {};
  out.forEach(function (c) { for (var k in c.g) df[k] = (df[k] || 0) + 1; });
  var N = out.length, idf = {};
  for (var k in df) idf[k] = Math.log(1 + N / df[k]);
  BK.chunks = out; BK.idf = idf;
}
function bookSearch(q, k) {
  if (!BK.chunks) buildChunks();
  var qg = grams(q), res = [];
  BK.chunks.forEach(function (c) {
    var s = 0;
    for (var g in qg) if (c.g[g]) s += (BK.idf[g] || 0) * (1 + Math.log(c.g[g]));
    if (s > 0) res.push({ c: c, s: s / Math.pow(c.text.length + 400, 0.25) });
  });
  res.sort(function (a, b) { return b.s - a.s; });
  return res.map(function (r) { return r.c; }).slice(0, k || 8);
}
/* 찾기 화면용: 같은 장·같은 절은 한 번만 */
function bookSearchUnique(q, k) {
  var seen = {}, out = [];
  bookSearch(q, 60).forEach(function (c) { var key = c.id + c.n + '|' + c.sec; if (seen[key] || out.length >= k) return; seen[key] = 1; out.push(c); });
  return out;
}
/* 코치에게 줄 책 발췌 */
function bookContext(q, pin) {
  return loadAllBooks().then(function () {
    var picks = bookSearch(q, pin ? 40 : 6), used = 0, out = [], src = [];
    if (pin) {
      var inCh = picks.filter(function (c) { return c.id === pin.id && c.n === pin.n; });
      if (!inCh.length) inCh = BK.chunks.filter(function (c) { return c.id === pin.id && c.n === pin.n; });
      picks = inCh.slice(0, 4).concat(picks.filter(function (c) { return !(c.id === pin.id && c.n === pin.n); }).slice(0, 2));
    }
    picks.forEach(function (c) {
      if (used > 8000) return;
      var t = c.text.substr(0, 1800); used += t.length;
      out.push('〔「' + c.book + '」 ' + c.ch + (c.sec ? ' · ' + c.sec : '') + '〕\n' + t);
      if (!src.some(function (x) { return x.id === c.id && x.n === c.n; })) src.push({ id: c.id, n: c.n, t: '「' + c.book.replace(/ – .*/, '') + '」 ' + c.ch.replace(/ —.*/, '') });
    });
    return { text: out.join('\n\n'), src: src };
  });
}

/* ---------- 책 화면 ---------- */
var bkView = { id: null, n: null, q: '' };
function booksScreen() {
  if (bkView.id != null && bkView.n != null) return chapterScreen();
  if (bkView.id != null) return bookScreen();
  var h = '<div class="head"><div class="grow"><div class="sub">단감 지음 · 거리는 야드로 표시</div><h1>내 골프 책</h1></div></div>';
  h += '<div class="row" style="margin-bottom:10px"><input id="bq" class="grow sinput" placeholder="책에서 찾기 (예: 벙커 턱, 내리막 퍼트)" value="' + esc(bkView.q) + '" aria-label="책에서 찾기"><button class="btn pri" id="bqs">찾기</button></div>';
  h += '<div id="bres"></div><div id="shelf" class="muted">책장을 여는 중…</div>';
  $('#app').innerHTML = h;
  $('#bqs').onclick = doSearch; $('#bq').onkeydown = function (e) { if (e.key === 'Enter') doSearch(); };
  if (bkView.q) doSearch();
  loadShelf().then(function (s) {
    if (view !== 'books') return;
    var last = S.bookPos && shelfItem(S.bookPos.id);
    var html = '';
    if (last) html += '<button class="course" data-cont="1"><span class="ab">▶</span><span class="grow"><b>이어 읽기</b><br><span class="muted">' + esc(last.title) + ' · ' + esc(last.chapters[S.bookPos.n] || '') + '</span></span></button>';
    var series = null;
    s.forEach(function (b) {
      var sr = b.series.replace(/ \d+$/, '');
      if (sr !== series) { series = sr; html += '<div class="lbl">' + esc(sr === '스코어 깨기' ? '골프 스코어 깨기' : '골프 완전 정복') + '</div>'; }
      html += '<button class="course bkrow" data-book="' + b.id + '"><img class="cov" data-img="' + b.id + '-cover" alt=""><span class="grow"><b>' + esc(b.title) + '</b><br><span class="muted">' + b.chapters.length + '개 장 <span data-have="' + b.id + '"></span></span></span></button>';
    });
    html += '<button class="btn full" id="dlAll" style="margin-top:6px">' + s.length + '권 모두 이 아이폰에 받아 두기 (코스에서 인터넷 없이 읽기)</button><div class="muted" id="dlOut" style="margin-top:6px"></div>';
    $('#shelf').className = ''; $('#shelf').innerHTML = html;
    fillImages($('#shelf'));
    s.forEach(function (b) { hasBook(b.id).then(function (y) { var e = document.querySelector('[data-have="' + b.id + '"]'); if (e) e.textContent = y ? '· 받아 둠 ✓' : ''; }); });
    document.querySelectorAll('[data-book]').forEach(function (x) { x.onclick = function () { bkView.id = x.dataset.book; bkView.n = null; booksScreen(); window.scrollTo(0, 0); }; });
    var c = document.querySelector('[data-cont]'); if (c) c.onclick = function () { bkView.id = S.bookPos.id; bkView.n = S.bookPos.n; booksScreen(); };
    $('#dlAll').onclick = function () { $('#dlOut').textContent = '받는 중… (1~2분)'; this.disabled = true; var me = this;
      loadAllBooks().then(function () { return preloadImages(); }).then(function () { if (view === 'books') booksScreen(); toast('8권을 모두 받아 두었습니다'); })
        .catch(function (e) { me.disabled = false; $('#dlOut').textContent = '받지 못했습니다: ' + e.message; }); };
  }).catch(function (e) { if (view === 'books') { $('#shelf').innerHTML = '<div class="warnbox">책장을 열지 못했습니다: ' + esc(e.message) + '</div>'; } });
}
function preloadImages() {
  var ids = [];
  Object.keys(BK.books).forEach(function (id) { BK.books[id].chapters.forEach(function (ch) { (ch.html.match(/data-img="([^"]+)"/g) || []).forEach(function (m) { ids.push(m.slice(10, -1)); }); }); ids.push(id + '-cover'); });
  var i = 0;
  function next() { if (i >= ids.length) return Promise.resolve(); var id = ids[i++]; if ($('#dlOut')) $('#dlOut').textContent = '그림 받는 중… ' + i + ' / ' + ids.length; return bookFile(id + '.bin').catch(function () {}).then(next); }
  return Promise.all([next(), next(), next()]);
}
function doSearch() {
  var q = ($('#bq').value || '').trim(); bkView.q = q;
  if (!q) { $('#bres').innerHTML = ''; return; }
  $('#bres').innerHTML = '<div class="muted">8권에서 찾는 중… (처음 한 번은 책을 받느라 시간이 걸립니다)</div>';
  loadAllBooks().then(function () {
    var r = bookSearchUnique(q, 8);
    $('#bres').innerHTML = (r.length ? '<div class="lbl">찾은 곳 ' + r.length + '</div>' + r.map(function (c, i) {
      return '<button class="card hit" data-hit="' + i + '"><b>「' + esc(c.book.replace(/ – .*/, '')) + '」 ' + esc(c.ch.replace(/ —.*/, '')) + '</b>' + (c.sec ? '<div class="muted">' + esc(c.sec) + '</div>' : '') + '<div class="snip">' + esc(c.text.substr(0, 110)) + '…</div></button>';
    }).join('') : '<div class="muted">찾지 못했습니다. 다른 낱말로 찾아 보세요.</div>');
    document.querySelectorAll('[data-hit]').forEach(function (b) { b.onclick = function () { var c = r[+b.dataset.hit]; openChapter(c.id, c.n, c.sec); }; });
  }).catch(function (e) { $('#bres').innerHTML = '<div class="warnbox">찾지 못했습니다: ' + esc(e.message) + '</div>'; });
}
function openChapter(id, n, sec) { bkView.id = id; bkView.n = n; bkView.sec = sec || null; if (view !== 'books') go('books'); else booksScreen(); }
function bookScreen() {
  $('#app').innerHTML = '<button class="btn sm" id="bkBack">‹ 책장</button><div class="muted" style="margin-top:12px">여는 중…</div>';
  $('#bkBack').onclick = function () { bkView.id = null; booksScreen(); };
  loadBook(bkView.id).then(function (b) {
    if (view !== 'books') return;
    var h = '<button class="btn sm" id="bkBack">‹ 책장</button><div class="head" style="margin-top:10px"><div class="grow"><div class="sub">' + esc(b.series) + '</div><h1>' + esc(b.title) + '</h1></div></div>';
    h += b.chapters.map(function (c) { return '<button class="course toc" data-ch="' + c.n + '"><span class="grow">' + esc(c.title) + '</span><span class="muted">›</span></button>'; }).join('');
    $('#app').innerHTML = h;
    $('#bkBack').onclick = function () { bkView.id = null; booksScreen(); };
    document.querySelectorAll('[data-ch]').forEach(function (x) { x.onclick = function () { bkView.n = +x.dataset.ch; bkView.sec = null; booksScreen(); }; });
  }).catch(function (e) { $('#app').innerHTML += '<div class="warnbox">책을 열지 못했습니다: ' + esc(e.message) + '</div>'; });
}
function chapterScreen() {
  $('#app').innerHTML = '<div class="muted">여는 중…</div>';
  loadBook(bkView.id).then(function (b) {
    if (view !== 'books') return;
    var n = bkView.n, ch = b.chapters[n]; if (!ch) { bkView.n = null; return booksScreen(); }
    S.bookPos = { id: b.id, n: n }; save();
    var fs = S.bookFont || 17;
    var h = '<div class="row" style="justify-content:space-between"><button class="btn sm" id="bkBack">‹ 목차</button><div class="row"><button class="btn sm" id="fsm" aria-label="글씨 작게">가−</button><button class="btn sm" id="fsp" aria-label="글씨 크게">가+</button></div></div>';
    h += '<div class="sub" style="margin-top:12px;font-size:14px;color:var(--tx2)">' + esc(b.title) + '</div><h1 class="bkh1">' + esc(ch.title) + '</h1>';
    h += '<article class="bk" style="font-size:' + fs + 'px">' + ch.html + '</article>';
    h += '<button class="btn full pri" id="askCh" style="margin-top:14px">이 장에 대해 코치에게 묻기</button>';
    h += '<div class="grid g2" style="margin-top:10px"><button class="btn" id="prv"' + (n ? '' : ' disabled') + '>‹ 앞 장</button><button class="btn" id="nxt"' + (n < b.chapters.length - 1 ? '' : ' disabled') + '>다음 장 ›</button></div>';
    $('#app').innerHTML = h;
    var art = $('.bk');
    art.querySelectorAll('table').forEach(function (t) { var w = document.createElement('div'); w.className = 'tw'; t.parentNode.insertBefore(w, t); w.appendChild(t); });
    fillImages(art);
    $('#bkBack').onclick = function () { bkView.n = null; booksScreen(); window.scrollTo(0, 0); };
    $('#fsm').onclick = function () { S.bookFont = Math.max(14, fs - 1); save(); art.style.fontSize = S.bookFont + 'px'; fs = S.bookFont; };
    $('#fsp').onclick = function () { S.bookFont = Math.min(24, fs + 1); save(); art.style.fontSize = S.bookFont + 'px'; fs = S.bookFont; };
    $('#prv').onclick = function () { bkView.n = n - 1; bkView.sec = null; chapterScreen(); window.scrollTo(0, 0); };
    $('#nxt').onclick = function () { bkView.n = n + 1; bkView.sec = null; chapterScreen(); window.scrollTo(0, 0); };
    $('#askCh').onclick = function () { coachPin = { id: b.id, n: n, t: '「' + b.title.replace(/ – .*/, '') + '」 ' + ch.title.replace(/ —.*/, '') }; go('coach'); };
    if (bkView.sec) { var hs = art.querySelectorAll('h2'); for (var i = 0; i < hs.length; i++) if (hs[i].textContent.trim() === bkView.sec.trim()) { hs[i].scrollIntoView(); window.scrollBy(0, -10); return; } }
    window.scrollTo(0, 0);
  }).catch(function (e) { $('#app').innerHTML = '<button class="btn sm" id="bkBack">‹ 책장</button><div class="warnbox" style="margin-top:10px">책을 열지 못했습니다: ' + esc(e.message) + '</div>'; $('#bkBack').onclick = function () { bkView.id = null; bkView.n = null; booksScreen(); }; });
}
var coachPin = null;
