// 인터넷이 없어도 열리게 한다. 파일을 바꾸면 VERSION을 올린다.
// 새 버전은 다 내려받은 뒤 기다렸다가, 앱을 닫았다 열거나 '지금 바꾸기'를 누르면 바뀐다(옛 화면과 새 코드가 섞이지 않게).
const VERSION = 'v5';
const list = (dir, ext, names) => names.trim().split(/\s+/).map(n => `${dir}/${n}.${ext}`);
const FILES = [
  './', 'styles.css', 'manifest.webmanifest',
  ...list('icons', 'png', 'icon-180 icon-192 icon-512 maskable-192 maskable-512'),
  ...list('src', 'js', `app articles audio course game glyphs kit-layout look pattern persist pitch
    report sequencer store time transcript ui/dom ui/edit ui/install ui/lcd ui/learn ui/lessons
    ui/metro ui/nav ui/playlist ui/score ui/skin ui/studio ui/today ui/train ui/tuner`),
  ...list('img', 'webp', `stage dial stick
    crash crash-plate crash-shadow ride ride-plate ride-shadow hihat hihat-plate hihat-shadow cowbell
    kick-shadow kick-march kick-maple kick-oyster kick-ruby kick-gold
    snare-shadow snare-march snare-maple snare-oyster snare-ruby snare-gold
    tom1-shadow tom1-march tom1-maple tom1-oyster tom1-ruby tom1-gold
    tom2-shadow tom2-march tom2-maple tom2-oyster tom2-ruby tom2-gold
    pad-march pad-maple pad-oyster pad-ruby pad-gold`),
  ...list('sounds', 'wav', `agogo-hi agogo-lo bell-0 bell-1 bongo-hi bongo-lo buzz-0 buzz-1 clave-hi clave-lo
    cowbell-0 cowbell-1 crash-0 crash-1 cross-0 cross-1 ghost-l0 ghost-l1 ghost-r0 ghost-r1
    half-0 half-1 hihat-0 hihat-1 hihat-2 hihat-3 hihat-open kick-0 kick-1 kick-2
    loud-l0 loud-l1 pedal-0 pedal-1 ride-0 ride-1 ride-2 rim-hi rim-lo rimshot-0
    rimshot-1 shaker-hi shaker-lo snare-0 snare-1 snare-2 snare-soft-0 snare-soft-1 stick-hi stick-lo
    tamb-hi tamb-lo tap-l0 tap-l1 tap-r0 tap-r1 tom1-0 tom1-1 tom2-0 tom2-1
    tri-hi tri-lo voice-1 voice-10 voice-11 voice-12 voice-2 voice-3 voice-4 voice-5
    voice-6 voice-7 voice-8 voice-9 voice-a voice-and voice-e voice-let voice-trip wood-hi
    wood-lo`),
];
self.addEventListener('install', e => e.waitUntil(
  caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))));
self.addEventListener('message', e => { if (e.data === 'update') self.skipWaiting(); });
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(VERSION).then(c => c.match(e.request, { ignoreSearch: true })).then(hit => hit ?? fetch(e.request)));
});
