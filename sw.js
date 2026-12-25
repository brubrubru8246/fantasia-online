// Guarda la página para que la app abra sin internet. El juego lo guarda puente.js aparte.
const CAJA = 'fantasia-pagina-c1d1450db6';
const PAGINA = ['./', 'index.html', 'puente.js', 'sala.js', 'girar.js', 'motor.js', 'motor.audio.worklet.js', 'motor.audio.position.worklet.js', 'manifest.webmanifest', 'titulo.png', 'fondo.jpg', 'icono-180.png', 'icono-512.png'];
self.addEventListener('install', (e) => e.waitUntil(caches.open(CAJA).then((c) => c.addAll(PAGINA.map((p) => new Request(p, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((todas) => Promise.all(todas.filter((c) => c.startsWith('fantasia-pagina-') && c !== CAJA).map((c) => caches.delete(c)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.endsWith('/version.json') || url.pathname.includes('/juego/')) return;
  e.respondWith(caches.open(CAJA).then((c) => c.match(e.request, { ignoreSearch: true })).then((r) => r || fetch(e.request)));
});
