/* Dienst-Skript der Demo: merkt sich die eigenen Dateien, damit die App auch ohne Netz startet.
   Immer zuerst das Netz fragen (so sieht man neue Fassungen sofort), nur bei Fehler den Merker nehmen. Nur eigene Adressen, nur GET. */
var NAME = 'chuan-demo-v1';
var DATEIEN = ['./', './index.html', './app.css', './app.js', './manifest.webmanifest', './icon-192.png', './icon-512.png',
  '../schriften/newsreader.css', '../schriften/newsreader-normal.woff2'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(NAME).then(function (c) {
    return Promise.all(DATEIEN.map(function (d) { return c.add(d).catch(function () { /* fehlt eine, geht der Rest trotzdem */ }); }));
  }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k !== NAME; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (e) {
  var r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== self.location.origin) { return; }
  e.respondWith(fetch(r).then(function (antwort) {
    if (antwort && antwort.ok) { var kopie = antwort.clone(); caches.open(NAME).then(function (c) { c.put(r, kopie); }); }
    return antwort;
  }).catch(function () { return caches.match(r).then(function (m) { return m || caches.match('./index.html'); }); }));
});
