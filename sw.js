// 인터넷이 없어도 열리게 한다. 파일을 바꾸면 VERSION을 올린다.
// 새 버전은 다 내려받은 뒤 기다렸다가, 앱을 닫았다 열거나 '바꾸기'를 누르면 바뀐다(옛 화면과 새 코드가 섞이지 않게).
const VERSION = 'v9';
const list = (dir, ext, names) => names.trim().split(/\s+/).map(n => `${dir}/${n}.${ext}`);
const FILES = [
  './', 'styles.css', 'collection.css', 'shop.css', 'play.css', 'manifest.webmanifest',
  ...list('icons', 'png', 'icon-180 icon-192 icon-512 maskable-192 maskable-512'),
  ...list('src', 'js', `about app articles audio clicks course foley game gear glyphs models motion notate packs pattern persist pitch play/goods play/looks play/made play/metal play/skin play/voice play/voice-worker play/wood play/works prints room sequencer shapes shelf shop store themes time transcript ui/bank ui/compose ui/diary ui/dom ui/drums ui/editor ui/hands ui/install ui/lcd ui/learn ui/lessons ui/metro ui/nav ui/omuel ui/play ui/playlist ui/room ui/score ui/shop ui/stage ui/store ui/themes ui/today ui/train ui/tuner ui/unbox`),
  'lib/three.js', 'lib/marks.js', 'lib/physics.js', 'lib/arms/arms.js', 'lib/arms/arms.bin', 'lib/arms/grips.js', ...list('fonts', 'woff2', 'numbers sentence'),
  ...list('img', 'webp', `dial stick`),
  ...list('img/shop', 'webp', `agop-ion-china agop-trad-dark agop-trad-splash agop-xist-crash agop-xist-dark-ride agop-xist-hat aquarian-hi-energy
    aquarian-superkick dw-collectors-natural dw-performance-floor-walnut dw-performance-kick-walnut
    dw-performance-tom-walnut evans-ec2s evans-emad evans-emad2 evans-g1 evans-g2 evans-hddry evans-hydraulic-blue
    evans-uv1 gretsch-brooklyn-blackmetallic gretsch-brooklyn-floor-walnut gretsch-brooklyn-kick-walnut
    gretsch-brooklyn-tom-walnut gretsch-cob-chrome lp-228 lp-blackbeauty lp-chacha lp-ridge ludwig-acrolite-brushed
    ludwig-blackbeauty-blacknickel ludwig-maple-floor-sparkle ludwig-maple-kick-oyster ludwig-maple-kick-sparkle
    ludwig-maple-tom-oyster ludwig-supraphonic-chrome mapex-mars-floor-metallic mapex-mars-kick-metallic
    mapex-mars-tom-metallic mapex-mpx-steel-chrome mapex-persuader-brass meinl-byz-dark meinl-copper meinl-extradry-hat
    meinl-hcs-china meinl-hcs-crash meinl-hcs-hat meinl-hcs-ride meinl-sand-ride paiste-101-hat paiste-101-ride
    paiste-2002-ride paiste-2002-se paiste-2002-thin paiste-pst7-crash paiste-pst7-splash pearl-crystal-clear
    pearl-crystal-ruby pearl-crystal-tangerine pearl-decade-tom-whitesatin pearl-freefloat-brass pearl-sensitone-aluminum
    pearl-utility-black pearl-utility-natural promark-maple-5a promark-oak-5a remo-ambassador remo-cs remo-emperor-clear
    remo-emperor-coated remo-fiberskyn remo-p3 remo-pinstripe sabian-aa-china sabian-aax-hat sabian-aax-ozone
    sabian-hhx-crash sabian-hhx-evo sabian-hhx-hat sabian-ozone-splash sabian-xsr-ride sonor-aq2-floor-whitepearl
    sonor-aq2-kick-whitepearl sonor-aq2-tom-whitepearl sonor-kompressor-blacknickel sonor-vintage-floor-blue
    sonor-vintage-floor-pearl sonor-vintage-floor-teak sonor-vintage-kick-pearl sonor-vintage-kick-teak
    sonor-vintage-tom-blue sonor-vintage-tom-pearl sonor-vintage-tom-teak tama-gmaple-mappa tama-slp-bronze-aged
    tama-starclassic-floor-charcoal tama-starclassic-kick-charcoal tama-starclassic-tom-charcoal tama-starphonic-mappa
    vater-manhattan-7a vicfirth-2b vicfirth-5a vicfirth-5an vicfirth-5b vongott-floor-grey vongott-kick-grey
    yamaha-live-floor-earth yamaha-live-floor-ice yamaha-live-floor-natural yamaha-live-kick-earth yamaha-live-kick-ice
    yamaha-live-kick-natural yamaha-live-tom-earth yamaha-live-tom-ice yamaha-live-tom-natural
    yamaha-recording-alu-aluminum yamaha-recording-brass yamaha-stage-floor-amber yamaha-stage-floor-black
    yamaha-stage-floor-natural yamaha-stage-kick-black yamaha-stage-kick-cranberry yamaha-stage-kick-natural
    yamaha-stage-snare-amber yamaha-stage-snare-black yamaha-stage-snare-cranberry yamaha-stage-snare-natural
    yamaha-stage-tom-natural yamaha-tour-floor-candy yamaha-tour-floor-caramel yamaha-tour-kick-candy
    yamaha-tour-kick-caramel yamaha-tour-kick-licorice yamaha-tour-tom-candy yamaha-tour-tom-caramel
    yamaha-tour-tom-licorice zildjian-5a-dip-black zildjian-5a-dip-purple zildjian-a-thin zildjian-acustom-crash
    zildjian-acustom-ride zildjian-acustom-splash zildjian-k-china zildjian-k-const zildjian-k-dark zildjian-kconst-crash
    zildjian-kcustom-ride zildjian-kcustom-splash zildjian-ksweet-crash zildjian-ksweet-hat zildjian-newbeat
    zildjian-s-china zildjian-s-crash zildjian-s-hat zildjian-s-splash`), 'img/photo/evans-ec2s.webp',
  'room/room.bin', ...list('room', 'webp', 'floor light-cymbal light-drums light-head light-small light-snare rug wall wood'),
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
