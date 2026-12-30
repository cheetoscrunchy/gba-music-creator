// Permite usar la app sin conexión: con internet descarga lo último y lo guarda;
// sin internet usa la copia. Al cambiar archivos, sube el número de versión.
const PREFIX = 'cuatro-canales-';
const CACHE = PREFIX + 'v11';
const FILES = [
  './', './index.html', './styles.css', './icons.js', './synth.js', './app.js', './chords.js', './roll.js', './start.js',
  './manifest.webmanifest', './fonts/m3x6.ttf', './fonts/m3x6-extra.ttf', './icons/icon-192.png', './icons/icon-512.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))));
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  // Mi Actividad vive en el mismo dominio: borrar solo las copias de esta app
  e.waitUntil(caches.keys().then((keys) => Promise.all(
    keys.filter((k) => k.startsWith(PREFIX) && k !== CACHE).map((k) => caches.delete(k))
  )));
  self.clients.claim();
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  const saved = () => caches.match(e.request, { ignoreSearch: true });
  e.respondWith(
    fetch(e.request, { cache: 'no-cache' }).then(async (res) => {
      if (!res.ok) return (await saved()) || res;
      const copy = res.clone();
      caches.open(CACHE).then((c) => c.put(e.request, copy));
      return res;
    }).catch(async () => (await saved()) || Response.error())
  );
});
