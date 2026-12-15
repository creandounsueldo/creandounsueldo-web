// Service worker de la app del equipo de CUS: red primero (siempre fresca) y copia por si no hay conexión.
const VERSION = 'cus-equipo-16';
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

// Avisos push: los manda la función `app` (pisos nuevos, clientes, cosas por revisar).
self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (_) { d = { titulo: 'CreandoUnSueldo', cuerpo: e.data?.text() || '' }; }
  e.waitUntil(self.registration.showNotification(d.titulo || 'CreandoUnSueldo', {
    body: d.cuerpo || '', icon: '/equipo/icons/icon-192.png', badge: '/equipo/icons/icon-192.png',
    tag: d.tag || undefined, renotify: !!d.tag, data: { url: d.url || '/equipo/' },
  }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = new URL(e.notification.data?.url || '/equipo/', location.origin).href;
  e.waitUntil((async () => {
    const ws = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const w of ws) if (w.url.includes('/equipo')) { await w.focus(); return w.navigate ? w.navigate(url) : null; }
    return self.clients.openWindow(url);
  })());
});
