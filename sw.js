// 인터넷이 없어도 열리게 한다. 파일을 바꾸면 VERSION을 올린다.
// 새 버전은 다 내려받은 뒤 기다렸다가, 앱을 닫았다 열거나 '바꾸기'를 누르면 바뀐다(옛 화면과 새 코드가 섞이지 않게).
const VERSION = 'v6';
const list = (dir, ext, names) => names.trim().split(/\s+/).map(n => `${dir}/${n}.${ext}`);
const FILES = [
  './', 'styles.css', 'manifest.webmanifest',
  ...list('icons', 'png', 'icon-180 icon-192 icon-512 maskable-192 maskable-512'),
  ...list('src', 'js', `app articles audio course game gear glyphs models pattern persist pitch sequencer shapes shop store time
    transcript ui/bank ui/dom ui/drums ui/install ui/lcd ui/learn ui/lessons ui/metro ui/nav ui/playlist ui/score
    ui/shop ui/stage ui/today ui/train ui/tuner`),
  'lib/three.js', ...list('fonts', 'woff2', 'numbers sentence'),
  ...list('img', 'webp', `dial pad-gold pad-maple pad-march pad-oyster pad-ruby stick`),
  ...list('img/shop', 'webp', `agop-trad-dark agop-xist-crash aquarian-superkick evans-emad evans-g1 evans-g2 evans-hddry
    gretsch-brooklyn-blackmetallic lp-228 lp-blackbeauty ludwig-blackbeauty-blacknickel ludwig-maple-kick-oyster
    ludwig-maple-kick-sparkle ludwig-supraphonic-chrome meinl-byz-dark meinl-copper meinl-extradry-hat
    meinl-hcs-china meinl-hcs-hat meinl-hcs-ride paiste-2002-se paiste-pst7-crash paiste-pst7-splash
    pearl-sensitone-aluminum pearl-utility-black pearl-utility-natural remo-ambassador remo-cs remo-emperor-clear
    remo-emperor-coated remo-p3 sabian-aa-china sabian-hhx-evo sonor-aq2-floor-whitepearl sonor-aq2-kick-whitepearl
    sonor-aq2-tom-whitepearl sonor-vintage-floor-blue sonor-vintage-floor-pearl sonor-vintage-floor-teak
    sonor-vintage-kick-pearl sonor-vintage-kick-teak sonor-vintage-tom-blue sonor-vintage-tom-pearl
    sonor-vintage-tom-teak tama-starphonic-mappa yamaha-live-floor-earth yamaha-live-floor-ice
    yamaha-live-floor-natural yamaha-live-kick-earth yamaha-live-kick-ice yamaha-live-kick-natural
    yamaha-live-tom-earth yamaha-live-tom-ice yamaha-live-tom-natural yamaha-recording-brass
    yamaha-stage-floor-amber yamaha-stage-floor-black yamaha-stage-floor-natural yamaha-stage-kick-black
    yamaha-stage-kick-cranberry yamaha-stage-kick-natural yamaha-stage-tom-natural zildjian-a-thin
    zildjian-acustom-crash zildjian-acustom-ride zildjian-acustom-splash zildjian-k-const zildjian-k-dark
    zildjian-newbeat`),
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
