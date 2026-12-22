/* Service Worker: Offline-Grundgerüst und Push-Benachrichtigungen.
   Die App liegt hinter der TSV-Cloud-Anmeldung: Seitenaufrufe immer zuerst übers Netz (sonst sieht man die
   Anmeldung nie), nur echte eigene Dateien cachen, nie /api/... und nie Weiterleitungen. */
const V = 'tipp-v4';
const CORE = ['./', 'index.html', 'backend.js', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/badge-96.png', 'img/team.jpg'];

self.addEventListener('install', e => {
  // Einzeln und fehlertolerant: eine abgelaufene Anmeldung darf die Installation nicht kaputt machen
  e.waitUntil(caches.open(V).then(c => Promise.all(CORE.map(u => fetch(u, { credentials: 'same-origin', redirect: 'manual' })
    .then(res => { if (res.ok && res.type === 'basic') return c.put(u, res); }).catch(() => {})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

const cacheable = res => res && res.ok && res.type === 'basic' && !res.redirected;

self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET') return;
  const fonts = /fonts\.(googleapis|gstatic)\.com$/.test(u.hostname);
  if (u.origin !== location.origin && !fonts) return;
  if (u.origin === location.origin && (u.pathname.startsWith('/api/') || u.pathname.startsWith('/oauth2/') || u.pathname === '/healthz')) return; // immer live
  if (r.mode === 'navigate' || /\.(html|js|webmanifest)$/.test(u.pathname)) {
    // Erst Netz (Updates und Anmeldung), nur offline aus dem Cache
    e.respondWith(fetch(r).then(res => { if (cacheable(res)) { const c = res.clone(); caches.open(V).then(x => x.put(r, c)); } return res; })
      .catch(() => caches.match(r).then(m => m || caches.match('index.html'))));
    return;
  }
  // Bilder, Icons, Schriften: erst Cache
  e.respondWith(caches.match(r).then(m => m || fetch(r).then(res => { if (cacheable(res) || (fonts && res.type === 'opaque')) { const c = res.clone(); caches.open(V).then(x => x.put(r, c)); } return res; })));
});

self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { body: e.data && e.data.text() }; }
  e.waitUntil(self.registration.showNotification(d.title || 'Kreisliga-Tippspiel', {
    body: d.body || '',
    icon: 'icons/icon-192.png',
    badge: 'icons/badge-96.png',
    tag: d.tag || 'tipp',
    renotify: true,
    data: { url: d.url || './' }
  }));
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL(e.notification.data?.url || './', self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    for (const c of list) if (c.url.startsWith(self.registration.scope)) { c.navigate(url).catch(() => {}); return c.focus(); }
    return self.clients.openWindow(url);
  }));
});
