// 인터넷이 없어도 열리게 한다. 파일을 바꾸면 VERSION을 올린다.
const VERSION = 'v3';
const list = (dir, ext, names) => names.trim().split(/\s+/).map(n => `${dir}/${n}.${ext}`);
const FILES = [
  './', 'styles.css', 'manifest.webmanifest',
  ...list('icons', 'png', 'icon-180 icon-192 icon-512 maskable-192 maskable-512'),
  ...list('src', 'js', 'app audio game kit-layout persist sequencer store time transcript ui/dom ui/install ui/lessons ui/metro ui/nav ui/studio ui/today'),
  ...list('img', 'webp', `stage dial stick
    crash crash-plate crash-shadow ride ride-plate ride-shadow hihat hihat-plate hihat-shadow cowbell
    kick-shadow kick-march kick-maple kick-oyster kick-ruby kick-gold
    snare-shadow snare-march snare-maple snare-oyster snare-ruby snare-gold
    tom1-shadow tom1-march tom1-maple tom1-oyster tom1-ruby tom1-gold
    tom2-shadow tom2-march tom2-maple tom2-oyster tom2-ruby tom2-gold`),
  ...list('sounds', 'wav', `kick-0 kick-1 kick-2 snare-0 snare-1 snare-2 snare-soft-0 snare-soft-1
    hihat-0 hihat-1 hihat-2 hihat-3 hihat-open crash-0 crash-1 ride-0 ride-1 ride-2
    tom1-0 tom1-1 tom2-0 tom2-1 cowbell-0 cowbell-1
    clave-hi clave-lo shaker-hi shaker-lo wood-hi wood-lo stick-hi stick-lo rim-hi rim-lo`),
];
self.addEventListener('install', e => e.waitUntil(
  caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(VERSION).then(c => c.match(e.request, { ignoreSearch: true })).then(hit => hit ?? fetch(e.request)));
});
