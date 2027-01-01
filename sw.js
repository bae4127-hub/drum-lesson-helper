// 인터넷이 없어도 열리게 한다. 파일을 바꾸면 VERSION을 올린다.
// 새 버전은 다 내려받은 뒤 기다렸다가, 앱을 닫았다 열거나 '바꾸기'를 누르면 바뀐다(옛 화면과 새 코드가 섞이지 않게).
const VERSION = 'v14';
const list = (dir, ext, names) => names.trim().split(/\s+/).map(n => `${dir}/${n}.${ext}`);
const FILES = [
  './', 'styles.css', 'collection.css', 'shop.css', 'play.css', 'today.css', 'metro.css', 'machine.css', 'gallery.css', 'tuner.css', 'manifest.webmanifest',
  ...list('icons', 'png', 'icon-180 icon-192 icon-512 maskable-192 maskable-512'),
  ...list('src', 'js', `about app articles audio clicks course ear exhibits foley gallery game gear glyphs ledger models notate packs pattern persist pitch play/goods play/looks play/made play/metal play/skin play/voice play/voice-worker play/wood play/works prints punch room sequencer shapes shelf shop steps stock store surface themes time tone transcript tuning ui/arrange ui/bank ui/bonus ui/compose ui/courier ui/diary ui/dom ui/drums ui/editor ui/gallery ui/gallery-light ui/gallery-room ui/install ui/lcd ui/learn ui/lessons ui/log ui/machine ui/metro ui/nav ui/omuel ui/play ui/room ui/score ui/shop ui/stage ui/store ui/struck ui/themes ui/today ui/tuner ui/turn ui/unbox ui/views ui/wheel wear wear-worker`),
  'lib/three.js', 'lib/marks.js', 'lib/physics.js', 'fonts/suit.woff2',
  ...list('gallery', 'webp', `d-arc d-globe d-picture d-night i-arc i-globe i-picture i-night env-arc env-globe env-picture env-night floor rug rug-tone`), 'gallery/light.json',
  ...list('img', 'webp', `dial stick`),
  ...list('img/shop', 'webp', `box-big box-cube box-flat box-long box-slip box-small story-acryl story-beauty story-bigapple story-black story-black2
    story-blue story-blue2 story-brass story-burl story-charcoal story-cob story-copper story-dark story-depth
    story-depth2 story-dw story-dyna story-edge story-evo story-first story-first2 story-grain story-grain2 story-hammer
    story-hammer2 story-hammered story-heads story-ice story-ion story-jazz story-jazz2 story-kompressor story-lathe
    story-mirror story-mirror2 story-ozone story-persuader story-radio story-rawcopper story-red story-red2 story-sand
    story-set story-silver story-silver2 story-sixties story-sixties2 story-sticks story-sweet story-ten story-ten2
    story-trash story-vintage story-vongott story-walnut story-white story-white2 agop-ion-china agop-trad-dark
    agop-trad-splash agop-xist-crash agop-xist-dark-ride agop-xist-hat aquarian-classic-clear aquarian-hi-energy
    aquarian-response2 aquarian-snare-side aquarian-superkick canopus-bronze-bronze canopus-yaiba-indigo
    craviotto-maple-natural dw-collectors-natural dw-performance-floor-walnut dw-performance-kick-walnut
    dw-performance-tom-walnut evans-ec-reso evans-ec2s evans-emad evans-emad2 evans-g1 evans-g2 evans-genera-reso
    evans-hddry evans-hydraulic-blue evans-reso7 evans-reverse-dot evans-snare-200 evans-snare-300 evans-snare-500
    evans-uv1 evans-uv2 gretsch-brooklyn-blackmetallic gretsch-brooklyn-floor-walnut gretsch-brooklyn-kick-walnut
    gretsch-brooklyn-tom-walnut gretsch-cob-chrome lp-228 lp-blackbeauty lp-chacha lp-ridge ludwig-acrolite-brushed
    ludwig-blackbeauty-blacknickel ludwig-maple-floor-sparkle ludwig-maple-kick-oyster ludwig-maple-kick-sparkle
    ludwig-maple-tom-oyster ludwig-rawcopper-copper ludwig-stainless-tom-stainless ludwig-supraphonic-chrome
    mapex-mars-floor-metallic mapex-mars-kick-metallic mapex-mars-tom-metallic mapex-mpx-steel-chrome
    mapex-persuader-brass meinl-bigapple meinl-byz-crash meinl-byz-dark meinl-byz-hat meinl-byz-ride meinl-byz-splash
    meinl-byz-trash meinl-cc-crash meinl-cc-hat meinl-copper meinl-dark-ride meinl-extradry-china meinl-extradry-hat
    meinl-hcs-china meinl-hcs-crash meinl-hcs-hat meinl-hcs-ride meinl-hcs-splash meinl-hcs-trash meinl-jazz-crash
    meinl-jazz-hat meinl-pa-china meinl-pa-hat meinl-sand-crash meinl-sand-ride meinl-sb101 meinl-vintage-pure
    noble-walnut-matteblack paiste-101-hat paiste-101-ride paiste-2002-ride paiste-2002-se paiste-2002-thin
    paiste-pst7-crash paiste-pst7-splash pdp-alu-brushed pearl-crystal-clear pearl-crystal-ruby pearl-crystal-tangerine
    pearl-decade-tom-whitesatin pearl-freefloat-brass pearl-newyorker pearl-sensitone-aluminum pearl-utility-black
    pearl-utility-natural promark-firegrain promark-maple-5a promark-oak-5a remo-ambassador remo-ambassador-clear
    remo-ambassador-hazy remo-cs remo-diplomat-clear remo-diplomat-hazy remo-emperor-clear remo-emperor-coated
    remo-emperor-hazy remo-fiberskyn remo-p3 remo-p3-coated remo-pinstripe rogers-dynasonic-bdp rogers-floor-walnut
    rogers-tom-walnut sabian-aa-china sabian-aax-hat sabian-aax-ozone sabian-hhx-crash sabian-hhx-evo sabian-hhx-hat
    sabian-ozone-splash sabian-xsr-ride slingerland-floor-bdp slingerland-kick-bdp slingerland-snare-bdp
    slingerland-tom-bdp sonor-aq2-floor-whitepearl sonor-aq2-kick-whitepearl sonor-aq2-tom-whitepearl
    sonor-kompressor-blacknickel sonor-vintage-floor-blue sonor-vintage-floor-pearl sonor-vintage-floor-teak
    sonor-vintage-kick-pearl sonor-vintage-kick-teak sonor-vintage-tom-blue sonor-vintage-tom-pearl sonor-vintage-tom-teak
    tama-gmaple-mappa tama-oak-5a tama-performer-floor-steelblue tama-slp-bronze-aged tama-starclassic-floor-charcoal
    tama-starclassic-kick-charcoal tama-starclassic-tom-charcoal tama-starphonic-mappa toca-players tycoon-hammered
    vater-manhattan-7a vicfirth-2b vicfirth-5a vicfirth-5an vicfirth-5b vicfirth-7a vongott-floor-grey vongott-kick-grey
    vongott-v1-kick-midnight wincent-5am yamaha-live-floor-earth yamaha-live-floor-ice yamaha-live-floor-natural
    yamaha-live-kick-earth yamaha-live-kick-ice yamaha-live-kick-natural yamaha-live-tom-earth yamaha-live-tom-ice
    yamaha-live-tom-natural yamaha-recording-alu-aluminum yamaha-recording-brass yamaha-stage-floor-amber
    yamaha-stage-floor-black yamaha-stage-floor-natural yamaha-stage-kick-black yamaha-stage-kick-cranberry
    yamaha-stage-kick-natural yamaha-stage-snare-amber yamaha-stage-snare-black yamaha-stage-snare-cranberry
    yamaha-stage-snare-natural yamaha-stage-tom-natural yamaha-tour-floor-candy yamaha-tour-floor-caramel
    yamaha-tour-kick-candy yamaha-tour-kick-caramel yamaha-tour-kick-licorice yamaha-tour-tom-candy
    yamaha-tour-tom-caramel yamaha-tour-tom-licorice zildjian-5a-dip-black zildjian-5a-dip-purple zildjian-a-thin
    zildjian-acustom-crash zildjian-acustom-ride zildjian-acustom-splash zildjian-k-china zildjian-k-const zildjian-k-dark
    zildjian-kconst-crash zildjian-kcustom-ride zildjian-kcustom-splash zildjian-ksweet-crash zildjian-ksweet-hat
    zildjian-newbeat zildjian-s-china zildjian-s-crash zildjian-s-hat zildjian-s-splash`), 'img/photo/evans-ec2s.webp',
  'room/room.bin', ...list('room', 'webp', 'floor light-cymbal light-head light-kick light-snare light-tom wall wood'),
  ...list('sounds', 'wav', `bell-0a buzz-0a china-0a cowbell-0a cowbell-0b crash-1a cross-0a floor-1a half-1a hat-1a kick-1a open-1a pedal-0a
    ride-1a rimshot-0b snare-0a snare-2a snare-4a splash-0a tom-1a tonk-0a tonk-1a tonk-2a`),
  ...list('sounds', 'flac', `bell-0b bell-0c buzz-0b buzz-0c china-0b china-0c cowbell-0c cowbell-0d crash-0a crash-0b crash-0c crash-1b crash-1c
    cross-0b cross-0c floor-0a floor-0b floor-0c floor-1b floor-1c floor-2a floor-2b floor-2c half-0a half-0b half-0c
    half-1b half-1c hat-0a hat-0b hat-0c hat-0d hat-1b hat-1c hat-1d hat-2a hat-2b hat-2c hat-2d kick-0a kick-0b kick-0c
    kick-1b kick-1c kick-2a kick-2b kick-2c open-0a open-0b open-0c open-1b open-1c pedal-0b pedal-0c pedal-0d ride-0a
    ride-0b ride-0c ride-1b ride-1c ride-2a ride-2b ride-2c rimshot-0a rimshot-0c snare-0b snare-0c snare-0d snare-1a
    snare-1b snare-1c snare-1d snare-2b snare-2c snare-2d snare-3a snare-3b snare-3c snare-3d snare-4b snare-4c snare-4d
    splash-0b splash-0c tom-0a tom-0b tom-0c tom-1b tom-1c tom-2a tom-2b tom-2c tonk-0b tonk-0c tonk-1b tonk-1c tonk-2b tonk-2c`),
];
self.addEventListener('install', e => e.waitUntil(
  caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))));
self.addEventListener('message', e => { if (e.data === 'update') self.skipWaiting(); });
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())));
// 주소에서 ?뒤를 떼고 찾는다. ignoreSearch는 저장한 것을 모두 훑어서, 파일이 500개를 넘으면 하나에 몇 초씩 걸린다
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith(caches.open(VERSION).then(c => c.match(url.origin + url.pathname)).then(hit => hit ?? fetch(e.request)));
});
