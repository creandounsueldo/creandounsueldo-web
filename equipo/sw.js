// Service worker de la app del equipo de CUS: red primero (siempre fresca) y copia por si no hay conexión.
const VERSION = 'cus-equipo-2';
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(['/equipo/', '/equipo/app.js', '/equipo/supabase.js', '/equipo/icons/icon-192.png'])).catch(() => {}));
  self.skipWaiting();
});
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => { for (const k of await caches.keys()) if (k !== VERSION) await caches.delete(k); await self.clients.claim(); })());
});
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || !u.pathname.startsWith('/equipo/')) return;
  e.respondWith((async () => {
    try { const r = await fetch(e.request); if (r.ok) (await caches.open(VERSION)).put(e.request, r.clone()); return r; }
    catch (_) { return (await caches.match(e.request)) || (await caches.match('/equipo/')); }
  })());
});
