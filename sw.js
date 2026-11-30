// Stratégie : on sert le cache tout de suite (rapide, hors-ligne), et on le met à jour en arrière-plan.
// Une mise à jour du code est donc appliquée au lancement suivant. Changer CACHE force un nettoyage complet.
// La base de révision n'est jamais téléchargée : elle est importée par l'utilisateur et vit dans IndexedDB.
const CACHE = 'manschaft-v5';
const FILES = ['./', 'index.html', 'style.css', 'app.css', 'manifest.json', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png',
  'app.js', 'db.js', 'scheduler.js', 'stats.js', 'icons.js', 'motion.js', 'fx.js', 'palette.js', 'base.js', 'check.js', 'cards.js', 'plan.js', 'backup.js', 'badges.js', 'translate.js', 'splash.js',
  'fonts/inter-500.woff2', 'fonts/inter-600.woff2', 'fonts/inter-700.woff2'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))));
  self.skipWaiting();
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const sameOrigin = new URL(req.url).origin === self.location.origin;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(req, { ignoreSearch: true });
    const refresh = fetch(sameOrigin ? new Request(req.url, { cache: 'no-cache' }) : req)
      .then(r => { if (r && r.ok && sameOrigin) cache.put(req, r.clone()); return r; })
      .catch(() => null);
    if (hit) { e.waitUntil(refresh); return hit; }
    return (await refresh) || Response.error();
  })());
});
