/* Service worker Jonas : l'appli s'ouvre même sans réseau (dernière version vue), les photos déjà vues restent en cache.
   - Fichiers du site (HTML, CSS, JS, icônes) : réseau d'abord, cache en secours → toujours la dernière version quand on est en ligne.
   - Photos (site et stockage Supabase) : cache d'abord, mise à jour en arrière-plan.
   - Jamais mis en cache : appels à Supabase (API, connexion, prix, stock), fichiers data/. */
const VERSION = 'jonas-v1';
const COQUILLE = ['./', 'index.html', 'css/styles.css', 'js/app.js', 'js/i18n.js', 'manifest.webmanifest',
  'images/icon-192.png', 'images/icon-512.png', 'images/apple-touch-icon.png', 'images/logo/logo-jonas-noir.png', 'images/logo/logo-jonas-blanc.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(COQUILLE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(cles => Promise.all(cles.filter(k => k !== VERSION && k !== 'jonas-photos').map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

const estPhoto = u => /\.(png|jpe?g|webp|gif|svg)$/i.test(u.pathname) || /\/storage\/v1\/(object|render\/image)\/public\//.test(u.pathname);

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const u = new URL(req.url);
  // Données privées et appels d'API : jamais en cache
  if (/\/(rest|auth|functions|realtime)\/v1\//.test(u.pathname) || u.pathname.includes('/data/')) return;

  if (estPhoto(u)) {
    e.respondWith(caches.open('jonas-photos').then(async c => {
      const vu = await c.match(req);
      const frais = fetch(req).then(r => { if (r.ok || r.type === 'opaque') c.put(req, r.clone()); return r; }).catch(() => vu);
      return vu || frais;
    }));
    return;
  }
  if (u.origin !== location.origin) return;
  // Site : réseau d'abord, cache en secours (hors ligne)
  e.respondWith(fetch(req).then(r => {
    if (r.ok) { const copie = r.clone(); caches.open(VERSION).then(c => c.put(req, copie)); }
    return r;
  }).catch(async () => (await caches.match(req)) || (req.mode === 'navigate' ? caches.match('index.html') : Response.error())));
});

// Notifications (appli installée) : affichage et ouverture de la bonne page
self.addEventListener('push', e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch { d = { titre: 'Jonas', texte: e.data && e.data.text() }; }
  e.waitUntil(self.registration.showNotification(d.titre || 'Jonas', { body: d.texte || '', icon: 'images/icon-192.png', badge: 'images/icon-192.png', data: { lien: d.lien || './#/' } }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.openWindow(e.notification.data?.lien || './#/'));
});
