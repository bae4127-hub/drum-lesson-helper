// 악기 도감. 모두 실제로 파는 모델이고, 규격과 값은 2026년 12월 25일에 판매처와 제조사 페이지에서 확인했다(docs/악기-출처.md).
// 값이 달러뿐인 킥 셋은 1달러 1,334.75원(2026-12-24)으로 바꿨다. 그림은 규격을 보고 새로 그린 것이고 제조사 사진이 아니다.
const USD = 1334.75;
const dollars = n => Math.round(n * USD / 1000) * 1000;

export const KINDS = [
  { id: 'snare', name: '스네어' }, { id: 'kick', name: '베이스 드럼' }, { id: 'tom', name: '톰' }, { id: 'floor', name: '플로어 톰' },
  { id: 'hihat', name: '하이햇' }, { id: 'crash', name: '크래시' }, { id: 'ride', name: '라이드' }, { id: 'splash', name: '스플래시' }, { id: 'china', name: '차이나' },
  { id: 'cowbell', name: '카우벨' }, { id: 'head', name: '헤드' },
];
export const kindName = id => KINDS.find(k => k.id === id).name;

/** 악보와 녹음에서 쓰는 이름 */
export const PART_OF = { snare: 'snare', kick: 'kick', tom: 'tom1', floor: 'tom2', hihat: 'hihat', crash: 'crash', ride: 'ride', splash: 'splash', china: 'china', cowbell: 'cowbell' };
/** 처음 놓이는 자리: [x 오른쪽, z 드러머 쪽, 높이(m), 기울기, 방향(도)]. 여러 개면 차례로 쓴다. 그다음은 아무 데나 옮길 수 있다. */
const SPOTS = {
  snare: [[-.21, .06, .615, 5, 22], [-.62, .30, .62, 6, 60], [-.95, .28, .64, 8, 60]],
  kick: [[.02, -.36, 0, 90, 0], [-.62, -.50, 0, 90, 35]],
  tom: [[-.075, -.40, .815, 22, 8], [.27, -.43, .83, 22, -10], [-.42, -.33, .85, 22, 28]],
  floor: [[.475, -.03, .60, 5, -37], [.80, .30, .58, 6, -60]],
  hihat: [[-.62, -.14, .858, 3, 18], [.93, -.22, .92, 6, -50]],
  crash: [[-.40, -.60, 1.20, 21, 22], [.33, -.80, 1.25, 20, -14], [.98, -.42, 1.22, 24, -50], [-.92, -.30, 1.24, 24, 55]],
  ride: [[.66, -.44, .99, 22, -24], [-.85, -.55, 1.05, 22, 40]],
  splash: [[-.02, -.68, 1.06, 16, 0], [.18, -.62, 1.08, 16, -8]],
  china: [[-.84, -.50, 1.16, 26, 38], [1.02, -.62, 1.16, 26, -45]],
  cowbell: [[.185, -.43, .80, 12, -24], [.0, -.55, .82, 12, 0]],
};
export const HIGH = 1.7, WIDE = 1.6; // 놓을 수 있는 가장 높은 곳과 가운데에서 가장 먼 곳(m)
export function spotOf(p, n = 0) {
  const list = SPOTS[p.kind], [x, z, h, lean, face] = list[n % list.length], far = Math.floor(n / list.length) * .22;
  return { x: Math.min(WIDE, x + far), z: Math.max(-WIDE, z - far), h: p.kind === 'kick' ? inches(p) * .0127 + .02 : h, lean, face };
}
export const isDrum = p => ['snare', 'kick', 'tom', 'floor'].includes(p.kind);

/** 이름 없이 종류만 가지고 있던 때의 악기와, 그때 값의 본보기였던 모델 */
export const LEGACY = {
  snare: 'pearl-utility', kick: 'yamaha-stage-kick', tom1: 'yamaha-stage-tom', tom2: 'yamaha-stage-floor',
  hihat: 'zildjian-newbeat', crash: 'zildjian-a-thin', ride: 'zildjian-acustom-ride', cowbell: 'lp-228',
};

const f = (id, name, color, price) => ({ id, name, color, ...(price && { price }) });
const STAGE = { natural: f('natural', 'Natural Wood', '#d9bb8b'), cranberry: f('cranberry', 'Cranberry Red', '#7d1620'), black: f('black', 'Raven Black', '#17171a'), amber: f('amber', 'Honey Amber', '#c37a2c') };
const LIVE = [f('natural', 'UZU Natural', '#8a6236'), f('earth', 'UZU Earth Sunburst', '#6b3115'), f('ice', 'UZU Ice Sunburst', '#9aa5ab')];
const VINTAGE = { pearl: f('pearl', 'Vintage Pearl', '#e2d9c0'), blue: f('blue', 'California Blue', '#7fb4c8'), teak: f('teak', 'Teak Semi-Gloss', '#74431f') };
const WHITE = [f('whitepearl', 'White Pearl', '#dcdcda')];

const LINE = {
  stage: { brand: 'Yamaha', shell: '버치 6겹 7.2mm', url: 'https://usa.yamaha.com/musical-instruments/drums/products/drum-sets/stage-custom-birch/specs.html', sound: '여운이 짧고 어택이 빠르다' },
  live: { brand: 'Yamaha', url: 'https://usa.yamaha.com/musical-instruments/drums/products/drum-sets/live-custom-hybrid-oak/specs.html', sound: '어택과 뻗는 힘이 강하다', finishes: LIVE },
  vintage: { brand: 'Sonor', shell: '독일산 비치 9겹 6mm', sound: '따뜻하고 저음이 깊다' },
  aq2: { brand: 'Sonor', sound: '부드럽고 따뜻하다', finishes: WHITE },
};

// tone은 녹음한 소리를 바꾸는 값: rate 높낮이, bright 높은 소리(dB), body 낮은 소리(dB), len 울림의 길이(초)
export const PRODUCTS = [
  // ── 스네어 ──
  { id: 'pearl-utility', kind: 'snare', brand: 'Pearl', name: 'Modern Utility Maple', no: 'MUS1455M', size: '14″ × 5.5″', price: 315000, shell: '메이플 6겹 5.4mm', hoop: '1.6mm 트리플 플랜지', lugs: 8, sound: '꽉 차고 가운데가 단단하다',
    finishes: [f('natural', 'Matte Natural', '#d9b98a'), f('black', 'Satin Black', '#1b1b1d')], url: 'https://pearldrum.com/products/snares/modern-utility/maple-utility-14x55', tone: { rate: 1 } },
  { id: 'pearl-sensitone', kind: 'snare', brand: 'Pearl', name: 'SensiTone Heritage Aluminum', no: 'STH1465AL', size: '14″ × 6.5″', price: 470000, shell: '알루미늄 1.2mm', hoop: '2.3mm SuperHoop II', lugs: 10, sound: '건조하고 또렷하게 갈라진다',
    finishes: [f('aluminum', 'Aluminum', '#a9abaf')], url: 'https://pearldrum.com/eu/products/snares/sensitone/heritage-alloy-aluminum', tone: { rate: 1.03, bright: 4, body: -2, len: .3 } },
  { id: 'gretsch-brooklyn', kind: 'snare', brand: 'Gretsch', name: 'Brooklyn Standard', no: 'GAS5514-ST', size: '14″ × 5.5″', price: 833000, shell: '메이플·포플러 6겹', hoop: '302 더블 플랜지 3.0mm', lugs: 8, sound: '여린 고스트 노트까지 반응한다',
    finishes: [f('blackmetallic', 'Satin Black Metallic', '#2b2b2f')], url: 'https://gretschdrums.com/snares/brooklyn', tone: { rate: 1.02, bright: 1, body: 1 } },
  { id: 'yamaha-recording', kind: 'snare', brand: 'Yamaha', name: 'Recording Custom Brass', no: 'RRS1455', size: '14″ × 5.5″', price: 890000, shell: '브라스 1.2mm', hoop: '2.3mm DynaHoop', lugs: 10, sound: '열려 있고 바삭하다',
    finishes: [f('brass', 'Brass', '#c49a4e')], url: 'https://usa.yamaha.com/musical-instruments/drums/products/snare-drums/recording-custom-brass-snare-drums/', tone: { rate: 1.05, bright: 3, body: 1 } },
  { id: 'tama-starphonic', kind: 'snare', brand: 'TAMA', name: 'Starphonic Maple', no: 'PMM146-STM', size: '14″ × 6″', price: 1070000, shell: '메이플 6겹 + 마파 벌 6mm', hoop: 'Grooved Hoop', lugs: 10, sound: '풍부하고 열려 있다',
    finishes: [f('mappa', 'Satin Mappa Burl', '#c5813f')], url: 'https://www.tama.com/usa/products/snare_drums/starphonic_maple.html', tone: { rate: .97, body: 3 } },
  { id: 'ludwig-supraphonic', kind: 'snare', brand: 'Ludwig', name: 'Supraphonic', no: 'LM402', size: '14″ × 6.5″', price: 1600000, shell: '알루미늄 1.7mm, 크롬 도금', hoop: '2.3mm 트리플 플랜지', lugs: 10, sound: '밝은 어택에 울림이 꽉 찬다',
    finishes: [f('chrome', 'Chrome', '#d3d6da')], url: 'https://www.ludwig-drums.com/en-us/ludwig/products/snare-drums/supraphonic', tone: { rate: .98, bright: 4, body: 2 } },
  { id: 'ludwig-blackbeauty', kind: 'snare', brand: 'Ludwig', name: 'Black Beauty', no: 'LB417', size: '14″ × 6.5″', price: 2000000, shell: '브라스 1.2mm, 블랙 니켈', hoop: '2.3mm 트리플 플랜지', lugs: 10, sound: '따뜻하고 둥근 금속 소리',
    finishes: [f('blacknickel', 'Black Nickel', '#2f2f33')], url: 'https://www.ludwig-drums.com/en-us/ludwig/products/snare-drums/black-beauty', tone: { rate: .95, bright: 2, body: 4 } },

  // ── 베이스 드럼 ──
  { id: 'yamaha-stage-kick', kind: 'kick', ...LINE.stage, name: 'Stage Custom Birch', no: 'SBB2217', size: '22″ × 17″', price: dollars(494.99), hoop: '우드 후프', finishes: [STAGE.natural, STAGE.cranberry, STAGE.black], tone: { rate: 1, len: .45 } },
  { id: 'sonor-aq2-kick', kind: 'kick', ...LINE.aq2, name: 'AQ2 Bass Drum', no: '17622235', size: '18″ × 14″', price: 620000, shell: '메이플 7겹 7.2mm', hoop: '우드 후프', lugs: 8, url: 'https://www.sonor.com/drums/instruments/products/aq2-1814-bd-wm-whp', tone: { rate: 1.2, bright: 1 } },
  { id: 'yamaha-live-kick', kind: 'kick', ...LINE.live, name: 'Live Custom Hybrid Oak', no: 'LHB2218', size: '22″ × 18″', price: 1550000, shell: '오크·페놀 7겹 8.8mm', hoop: '우드 후프', lugs: 10, tone: { rate: .97, bright: 3, body: 1, len: .4 } },
  { id: 'ludwig-maple-kick', kind: 'kick', brand: 'Ludwig', name: 'Classic Maple', no: 'LB842', size: '22″ × 14″', price: dollars(1413), shell: '메이플 7겹 6mm', hoop: '우드 후프', lugs: 10, sound: '밝은 어택에 여운이 길다',
    finishes: [f('oyster', 'Vintage Black Oyster', '#4a4b4f'), f('sparkle', 'Digital Black Sparkle', '#26262a', dollars(1398.8))], url: 'https://www.ludwig-drums.com/en-us/ludwig/products/drumkits/classic-maple', tone: { rate: .98, bright: 1, body: 2 } },
  { id: 'sonor-vintage-kick', kind: 'kick', ...LINE.vintage, name: 'Vintage Series', no: 'VT 2214 BD', size: '22″ × 14″', price: dollars(1714), hoop: '우드 후프', finishes: [VINTAGE.teak, f('pearl', 'Vintage Pearl', '#e2d9c0', dollars(1899))], url: 'https://www.sonor.com/drums/instruments/products/vt-2214-bd-wm-vpl', tone: { rate: .92, bright: -3, body: 4 } },

  // ── 톰 ──
  { id: 'yamaha-stage-tom', kind: 'tom', ...LINE.stage, name: 'Stage Custom Birch', no: 'SBT1309', size: '13″ × 9″', price: 189000, hoop: '1.5mm 트리플 플랜지', lugs: 6, finishes: [STAGE.natural], tone: { rate: .95, len: .6 } },
  { id: 'sonor-aq2-tom', kind: 'tom', ...LINE.aq2, name: 'AQ2 Tom', no: '17632235', size: '12″ × 8″', price: 297000, shell: '메이플 7겹 5.8mm', hoop: '1.6mm 트리플 플랜지', lugs: 6, url: 'https://www.sonor.com/drums/instruments/products/aq2-1208-tt-whp', tone: { rate: 1, body: 1 } },
  { id: 'yamaha-live-tom', kind: 'tom', ...LINE.live, name: 'Live Custom Hybrid Oak', no: 'LHT1208', size: '12″ × 8″', price: 600000, shell: '오크·페놀 7겹 7.3mm', hoop: '2.3mm DynaHoop', lugs: 6, tone: { rate: 1.02, bright: 3 } },
  { id: 'sonor-vintage-tom', kind: 'tom', ...LINE.vintage, name: 'Vintage Series', no: 'VT 1208 TT', size: '12″ × 8″', price: 1260000, hoop: '2.3mm Superprofil', lugs: 6, finishes: [VINTAGE.pearl, VINTAGE.blue, VINTAGE.teak], url: 'https://www.sonor.com/drums/instruments/products/vt-1208-tt', tone: { rate: .96, bright: -2, body: 4 } },

  // ── 플로어 톰 ──
  { id: 'yamaha-stage-floor', kind: 'floor', ...LINE.stage, name: 'Stage Custom Birch', no: 'SBF1413', size: '14″ × 13″', price: 258000, hoop: '1.5mm 트리플 플랜지', lugs: 6, finishes: [STAGE.natural, STAGE.amber, STAGE.black], tone: { rate: 1.12, len: .7 } },
  { id: 'sonor-aq2-floor', kind: 'floor', ...LINE.aq2, name: 'AQ2 Floor Tom', no: '17642235', size: '16″ × 15″', price: 484500, shell: '메이플 7겹 5.8mm', hoop: '1.6mm 트리플 플랜지', lugs: 8, url: 'https://www.sonor.com/drums/instruments/products/aq2-1615-ft-whp', tone: { rate: 1, body: 1 } },
  { id: 'yamaha-live-floor', kind: 'floor', ...LINE.live, name: 'Live Custom Hybrid Oak', no: 'LHF1615', size: '16″ × 15″', price: 950000, shell: '오크·페놀 7겹 7.3mm', hoop: '2.3mm DynaHoop', lugs: 8, tone: { rate: 1, bright: 3 } },
  { id: 'sonor-vintage-floor', kind: 'floor', ...LINE.vintage, name: 'Vintage Series', no: 'VT 1614 FT', size: '16″ × 14″', price: 1737000, hoop: '2.3mm Superprofil', lugs: 8, finishes: [VINTAGE.pearl, VINTAGE.blue, VINTAGE.teak], url: 'https://www.sonor.com/drums/instruments/products/vt-1614-ft', tone: { rate: .95, bright: -2, body: 4 } },

  // ── 심벌 ──
  { id: 'meinl-hcs-hat', kind: 'hihat', brand: 'Meinl', name: 'HCS Hihat', no: 'HCS14H', size: '14″', price: 178000, alloy: 'MS63 황동', weight: '미디엄', surface: 'Traditional', sound: '따뜻하고 깨끗하다', url: 'https://meinlcymbals.com/en/products/hcs14h-m3485.html', tone: { rate: 1.06, bright: -3, len: .5 } },
  { id: 'zildjian-newbeat', kind: 'hihat', brand: 'Zildjian', name: 'A New Beat', no: 'A0133', size: '14″', price: 695000, alloy: 'B20', weight: '위 미디엄, 아래 헤비', surface: 'Traditional', sound: '스틱 소리와 칙 소리가 고르다', url: 'https://zildjian.com/products/a-zildjian-new-beat-hihats', tone: { rate: 1 } },
  { id: 'paiste-2002-se', kind: 'hihat', brand: 'Paiste', name: '2002 Sound Edge', no: '1063114', size: '14″', price: 732000, alloy: 'CuSn8 (B8)', weight: '미디엄', surface: 'Regular', sound: '닫을 때 칙 소리가 날카롭다', url: 'https://www.paiste.com/en/products/models/120-sound-edge-hi-hat', tone: { rate: 1.05, bright: 4 } },
  { id: 'meinl-extradry-hat', kind: 'hihat', brand: 'Meinl', name: 'Byzance Extra Dry Medium Thin', no: 'B15EDMTH', size: '15″', price: 1060000, alloy: 'B20', weight: '미디엄 씬', surface: 'Raw', sound: '어둡고 낮고 마르다', url: 'https://meinlcymbals.com/en/products/b15edmth-m3856.html', tone: { rate: .86, bright: -5 } },

  { id: 'paiste-pst7-crash', kind: 'crash', brand: 'Paiste', name: 'PST 7 Thin Crash', size: '16″', price: 211000, alloy: 'CuSn8 (B8)', weight: '씬', surface: 'Regular', sound: '따뜻하고 가볍다', url: 'https://www.paiste.com/en/products/models/226-thin-crash', tone: { rate: 1.06, len: 2 } },
  { id: 'agop-xist-crash', kind: 'crash', brand: 'Istanbul Agop', name: 'Xist Brilliant Crash', no: 'XCB18', size: '18″', price: 300000, alloy: 'B20', weight: '미디엄', surface: 'Brilliant', sound: '종이처럼 바삭하고 밝다', url: 'https://istanbulcymbals.com/products/699/18quot-xist-brilliant-crash.html', tone: { rate: .94, bright: 3 } },
  { id: 'zildjian-a-thin', kind: 'crash', brand: 'Zildjian', name: 'A Medium Thin Crash', size: '16″', price: 460000, alloy: 'B20', weight: '미디엄 씬', surface: 'Traditional', sound: '밝고 고르게 퍼진다', url: 'https://zildjian.com/collections/a-zildjian', tone: { rate: 1 } },
  { id: 'zildjian-acustom-crash', kind: 'crash', brand: 'Zildjian', name: 'A Custom Crash', no: 'A20514', size: '16″', price: 480000, alloy: 'B20', weight: '씬', surface: 'Brilliant', sound: '밝고 반응이 아주 빠르다', url: 'https://zildjian.com/products/a-custom-cymbal-set', tone: { rate: 1.03, bright: 4 } },
  { id: 'zildjian-k-dark', kind: 'crash', brand: 'Zildjian', name: 'K Custom Dark Crash', no: 'K0953', size: '18″', price: 660000, alloy: 'B20', weight: '씬', surface: 'Traditional', sound: '어둡고 두툼하며 짧게 사라진다', url: 'https://zildjian.com/products/k-custom-dark-crashes', tone: { rate: .86, bright: -5, len: 2 } },
  { id: 'meinl-byz-dark', kind: 'crash', brand: 'Meinl', name: 'Byzance Dark Crash', no: 'B18DAC', size: '18″', price: 755000, alloy: 'B20', weight: '미디엄', surface: 'Dark', sound: '낮고 어두우며 여운이 짧다', url: 'https://meinlcymbals.com/en/products/b18dac-m3810.html', tone: { rate: .82, bright: -7, len: 1.6 } },

  { id: 'meinl-hcs-ride', kind: 'ride', brand: 'Meinl', name: 'HCS Ride', no: 'HCS20R', size: '20″', price: 180000, alloy: 'MS63 황동', weight: '미디엄', surface: 'Traditional', sound: '핑 소리가 분명하다', url: 'https://meinlcymbals.com/en/products/hcs20r-m3493.html', tone: { rate: 1.05, bright: -2 } },
  { id: 'zildjian-acustom-ride', kind: 'ride', brand: 'Zildjian', name: 'A Custom Medium Ride', size: '20″', price: 500000, alloy: 'B20', weight: '미디엄', surface: 'Brilliant', sound: '밝고 또렷하다', url: 'https://zildjian.com/collections/a-custom', tone: { rate: 1.02, bright: 3 } },
  { id: 'sabian-hhx-evo', kind: 'ride', brand: 'Sabian', name: 'HHX Evolution Ride', no: '12012XEB', size: '20″', price: 609000, alloy: 'B20', weight: '미디엄', surface: 'Brilliant', sound: '또렷한 어택에 밑소리가 따뜻하다', url: 'https://sabian.com/product/12012xeb-20-inch-hhx-evolution-ride/', tone: { rate: .97, bright: 1, body: 2 } },
  { id: 'agop-trad-dark', kind: 'ride', brand: 'Istanbul Agop', name: 'Traditional Dark Ride', no: 'DR22', size: '22″', price: 820000, alloy: 'B20', surface: 'Regular', sound: '스틱 소리는 따뜻하고 울림은 어둡다', url: 'https://istanbulcymbals.com/products/955/22quot-traditional-dark-ride.html', tone: { rate: .88, bright: -5 } },
  { id: 'zildjian-k-const', kind: 'ride', brand: 'Zildjian', name: 'K Constantinople Medium Thin Low', no: 'K1119', size: '22″', price: 1150000, alloy: 'B20', weight: '미디엄 씬', surface: 'Traditional', sound: '낮고 어둡고 넓게 퍼진다', url: 'https://zildjian.com/products/k-constantinople-medium-thin-rides-low', tone: { rate: .82, bright: -4, body: 2 } },

  { id: 'paiste-pst7-splash', kind: 'splash', brand: 'Paiste', name: 'PST 7 Splash', size: '10″', price: 162000, alloy: 'CuSn8 (B8)', weight: '라이트', surface: 'Traditional', sound: '밝게 터졌다가 금방 사라진다', url: 'https://www.paiste.com/en/products/models/233-splash', tone: { rate: 1.55, len: .7 } },
  { id: 'zildjian-acustom-splash', kind: 'splash', brand: 'Zildjian', name: 'A Custom Splash', no: 'A20542', size: '10″', price: 280000, alloy: 'B20', weight: '페이퍼 씬', surface: 'Brilliant', sound: '높고 밝게 짧게 튄다', url: 'https://zildjian.com/products/a-custom-splashes', tone: { rate: 1.65, bright: 3, len: .55 } },
  { id: 'meinl-hcs-china', kind: 'china', brand: 'Meinl', name: 'HCS China', no: 'HCS16CH', size: '16″', price: 142000, alloy: 'MS63 황동', weight: '씬', surface: 'Traditional', sound: '거칠고 밝게 터진다', url: 'https://meinlcymbals.com/en/products/hcs16ch-m3481.html', tone: { rate: 1.2, bright: 4, body: -8, len: 1 } },
  { id: 'sabian-aa-china', kind: 'china', brand: 'Sabian', name: 'AA Chinese', no: '21816B', size: '18″', price: 470000, alloy: 'B20', weight: '씬', surface: 'Brilliant', sound: '밝게 뚫고 나오는 거친 소리', url: 'https://sabian.com/product/21816-18-inch-aa-chinese/', tone: { rate: 1.08, bright: 6, body: -8, len: 1.2 } },

  // ── 카우벨 ──
  { id: 'lp-blackbeauty', kind: 'cowbell', brand: 'LP', name: 'Black Beauty', no: 'LP204AN', size: '5″', price: 62500, alloy: '강철', sound: '높고 밝다', url: 'https://www.lpmusic.com/products/lp204an-5-black-beauty-cowbell/', tone: { rate: 1.15 } },
  { id: 'meinl-copper', kind: 'cowbell', brand: 'Meinl', name: 'Hammered Medium Timbales', no: 'STB625HH-C', size: '6.25″', price: 83700, alloy: '강철, 구리 마감', sound: '큰 소리 속에서도 들린다', url: 'https://meinlpercussion.com/en/products/stb625hh-c-m6592.html', tone: { rate: .9 } },
  { id: 'lp-228', kind: 'cowbell', brand: 'LP', name: 'Senior Cowbell', no: 'LP228', size: '5.5″', price: 85000, alloy: '강철', sound: '낮고 단단하다', url: 'https://www.lpmusic.com/', tone: { rate: 1 } },

  // ── 헤드 ──
  { id: 'evans-g1', kind: 'head', brand: 'Evans', name: 'G1 Coated', no: 'B14G1', sizes: { 14: 28000 }, film: '한 겹 10mil, 코팅', sound: '열려 있고 반응이 고르다', url: 'https://www.daddario.com/products/percussion/evans-drumheads/drum-set/drumset-snare-batter/g1-coated-snare-batter/', tone: {} },
  { id: 'remo-ambassador', kind: 'head', brand: 'Remo', name: 'Ambassador Coated', no: 'BA-0114-00', sizes: { 14: 32580 }, film: '한 겹 10mil, 코팅', sound: '따뜻하고 열린 표준', url: 'https://remo.com/product/ambassador-coated', tone: { body: 1 } },
  { id: 'remo-cs', kind: 'head', brand: 'Remo', name: 'Controlled Sound Black Dot', no: 'CS-0114-10', sizes: { 14: 37600 }, film: '한 겹 10mil + 아래 도트, 코팅', sound: '중음이 모이고 울림이 정돈된다', url: 'https://remo.com/partnumber/cs-0114-10', tone: { bright: -1, body: 2, len: .3 } },
  { id: 'evans-hddry', kind: 'head', brand: 'Evans', name: 'HD Dry Coated', no: 'B14HDD', sizes: { 14: 39000 }, film: '두 겹, 가장자리 공기구멍, 코팅', sound: '짧고 마르게 모인다', url: 'https://www.daddario.com/products/percussion/evans-drumheads/drum-set/drumset-snare-batter/hd-dry-snare-batter/', tone: { bright: -2, len: .16 } },
  { id: 'evans-g2', kind: 'head', brand: 'Evans', name: 'G2 Clear', no: 'TT12G2', sizes: { 12: 29900, 13: 20000, 14: 21000, 16: 34100 }, film: '두 겹 7 + 7mil, 클리어', sound: '맑은 어택에 울림이 넓다', url: 'https://www.daddario.com/products/percussion/evans-drumheads/drum-set/drumset-tom-batter/g2-clear-tom-batter/', tone: { bright: 3 } },
  { id: 'remo-emperor-clear', kind: 'head', brand: 'Remo', name: 'Emperor Clear', no: 'BE-0312-00', sizes: { 12: 31320, 13: 31000, 14: 32000, 16: 36810 }, film: '두 겹 7 + 7mil, 클리어', sound: '어택과 뻗는 힘이 좋다', url: 'https://remo.com/product/emperor-clear', tone: { bright: 2, body: 1 } },
  { id: 'remo-emperor-coated', kind: 'head', brand: 'Remo', name: 'Emperor Coated', no: 'BE-0112-00', sizes: { 12: 31500, 14: dollars(25.45), 16: 39150 }, film: '두 겹 7 + 7mil, 코팅', sound: '따뜻하고 어택이 은은하다', url: 'https://remo.com/product/emperor-coated', tone: { bright: -3, body: 2 } },
  { id: 'aquarian-superkick', kind: 'head', brand: 'Aquarian', name: 'Super-Kick I Clear', no: 'SK1-22', sizes: { 18: 53000, 22: 61000 }, film: '한 겹 10mil + 펠트 링, 클리어', sound: '저음 펀치가 또렷하다', url: 'https://shop.aquariandrumheads.com/products/super-kick-i-clear', tone: { bright: 1, body: 2, len: .35 } },
  { id: 'remo-p3', kind: 'head', brand: 'Remo', name: 'Powerstroke P3 Clear', no: 'P3-1322-C2', sizes: { 18: 80000, 22: 80440 }, film: '한 겹 10mil + 안쪽 링, 클리어', sound: '중저음이 따뜻하게 모인다', url: 'https://remo.com/partnumber/p3-1322-c2', tone: { bright: 2, body: 3 } },
  { id: 'evans-emad', kind: 'head', brand: 'Evans', name: 'EMAD Coated White', no: 'BD22EMADCW', sizes: { 22: 85730 }, film: '한 겹 10mil + 폼 링, 코팅', sound: '따뜻하고 깊다', url: 'https://daddario.com/products/percussion/evans-drumheads/drum-set/drumset-bass-batter/emad-coated-bass-batter/item/evans-emad-coated-white-bass-drum-head-22-inch-5029', tone: { bright: -3, body: 3, len: .28 } },
];

export const product = id => PRODUCTS.find(p => p.id === id) ?? null;
export const finishOf = (p, id) => p.finishes?.find(x => x.id === id) ?? p.finishes?.[0] ?? null;
/** 북의 지름(인치) */
export const inches = p => parseFloat(p.size);
export const sizesOf = p => Object.keys(p.sizes ?? {}).map(Number);
export const headFits = (head, drum) => { const p = product(head.id), d = product(drum.id); return p.kind === 'head' && isDrum(d) && head.size === inches(d); };
/** 이 북에 끼울 수 있는 헤드 */
export const headsFor = drum => PRODUCTS.filter(p => p.kind === 'head' && isDrum(drum) && p.sizes[inches(drum)]);
export const firstChoice = p => ({ id: p.id, finish: p.finishes?.[0].id ?? null, size: p.sizes ? sizesOf(p)[0] : null, head: null });
/** 값. head는 북과 함께 사는 헤드의 상품 이름이고, 없으면 기본 헤드라 값이 붙지 않는다. */
export function priceOf({ id, finish, size, head }) {
  const p = product(id);
  if (p.sizes) return p.sizes[size] ?? Object.values(p.sizes)[0];
  return (finishOf(p, finish)?.price ?? p.price) + (product(head)?.sizes?.[inches(p)] ?? 0);
}
/** 목록에 보이는 값. 크기마다 다르면 가장 싼 값. */
export const fromPrice = p => (p.sizes ? Math.min(...Object.values(p.sizes)) : p.price);
export const isBulky = p => p.kind === 'kick' || p.kind === 'floor'; // 큰 짐은 하루 더 걸린다

export const shopPhoto = (p, finish) => `img/shop/${p.id}${p.finishes ? `-${finishOf(p, finish).id}` : ''}.webp`;
/** 치면 나는 소리: 악기의 음색에 끼운 헤드의 음색을 더한다. */
export function toneOf(p, head) {
  const a = p.tone ?? {}, b = head?.tone ?? {}, len = [a.len, b.len].filter(Boolean);
  return { rate: a.rate ?? 1, bright: (a.bright ?? 0) + (b.bright ?? 0), body: (a.body ?? 0) + (b.body ?? 0), len: len.length ? Math.min(...len) : 0 };
}

export const specOf = (p, { finish, size } = {}) => [
  ['모델 번호', p.no], ['크기', size ? `${size}″` : p.size ?? sizesOf(p).map(n => `${n}″`).join(', ')], ['색', finishOf(p, finish)?.name],
  ['통', p.shell], ['후프', p.hoop], ['러그', p.lugs && `${p.lugs}개`], ['재료', p.alloy], ['두께', p.weight], ['마감', p.surface], ['필름', p.film], ['소리', p.sound],
].filter(x => x[1]);
