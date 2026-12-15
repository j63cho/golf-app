/* 내 골프 — 인터넷이 끊겨도 앱 화면은 열리게 (지도 사진은 인터넷 필요) */
var C = 'golf-v38';
self.addEventListener('install', function (e) { e.waitUntil(caches.open(C).then(function (c) { return c.addAll(['./', 'index.html', 'books.js', 'rx.js', 'plan.js', 'caddie.js', 'swing.js', 'extra.js', 'sg.js', 'history.js', 'tips.js', 'rx.json', 'app.js', 'tts.js', 'style.css', 'manifest.json', 'icon-180.png']); })); self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });
self.addEventListener('fetch', function (e) {
  var u = e.request.url;
  if (e.request.method !== 'GET' || /overpass|arcgisonline|open-meteo|nominatim/.test(u)) return;
  e.respondWith(fetch(e.request).then(function (r) { var cp = r.clone(); caches.open(C).then(function (c) { c.put(e.request, cp); }); return r; }).catch(function () { return caches.match(e.request); }));
});
