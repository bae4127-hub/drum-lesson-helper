// 악기 도감. 모두 실제로 파는 모델이고, 규격과 값은 2026년 12월 25일과 26일에 판매처와 제조사 페이지에서 확인했다(docs/악기-출처.md).
// 값이 달러뿐인 것은 1달러 1,334.75원(2026-12-24)으로 바꿨다. 그림은 규격을 보고 새로 그린 것이고 제조사 사진이 아니다.
const USD = 1334.75;
const dollars = n => Math.round(n * USD / 1000) * 1000;

export const KINDS = [
  { id: 'snare', name: '스네어' }, { id: 'kick', name: '베이스 드럼' }, { id: 'tom', name: '톰' }, { id: 'floor', name: '플로어 톰' },
  { id: 'hihat', name: '하이햇' }, { id: 'crash', name: '크래시' }, { id: 'ride', name: '라이드' }, { id: 'splash', name: '스플래시' }, { id: 'china', name: '차이나' },
  { id: 'cowbell', name: '카우벨' }, { id: 'head', name: '헤드' }, { id: 'stick', name: '스틱' },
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
/** 무대에 놓는 악기인가. 헤드는 북에 끼우고 스틱은 손에 쥔다. */
export const onFloor = p => p.kind !== 'head' && p.kind !== 'stick';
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
const TOUR = { caramel: f('caramel', 'Caramel Satin', '#b97b3c'), licorice: f('licorice', 'Licorice Satin', '#26211f'), candy: f('candy', 'Candy Apple Satin', '#7c1420') };
const WHITE = [f('whitepearl', 'White Pearl', '#dcdcda')];

const LINE = {
  stage: { brand: 'Yamaha', shell: '버치 6겹 7.2mm', url: 'https://usa.yamaha.com/musical-instruments/drums/products/drum-sets/stage-custom-birch/specs.html', sound: '여운이 짧고 어택이 빠르다' },
  live: { brand: 'Yamaha', url: 'https://usa.yamaha.com/musical-instruments/drums/products/drum-sets/live-custom-hybrid-oak/specs.html', sound: '어택과 뻗는 힘이 강하다', finishes: LIVE },
  vintage: { brand: 'Sonor', shell: '독일산 비치 9겹 6mm', sound: '따뜻하고 저음이 깊다' },
  aq2: { brand: 'Sonor', sound: '부드럽고 따뜻하다', finishes: WHITE },
  tour: { brand: 'Yamaha', name: 'Tour Custom Maple', shell: '메이플 6겹 5.6mm', sound: '따뜻하고 고르게 뻗는다', url: 'https://usa.yamaha.com/musical-instruments/drums/products/drum-sets/tour-custom/specs.html' },
  mars: { brand: 'Mapex', name: 'Mars Black', shell: '유러피언 메이플 7겹 7.2mm', sound: '단단하고 시원하게 뻗는다', finishes: [f('metallic', 'Metallic Black', '#1b1b1d')], url: 'https://mapexdrums.com/' },
  starclassic: { brand: 'TAMA', name: 'Starclassic Walnut/Birch', sound: '어택은 버치, 울림은 월넛', finishes: [f('charcoal', 'Lacquered Charcoal Oyster', '#4a423a')], url: 'https://www.tama.com/usa/products/drum_kits/starclassic_walnut_birch.html' },
  performance: { brand: 'DW', name: 'Performance', shell: '메이플 HVX', sound: '낮고 힘 있게 때린다', finishes: [f('walnut', 'Walnut Lacquer', '#5b2c14')], url: 'https://www.dwdrums.com/' },
  brooklyn: { brand: 'Gretsch', name: 'Brooklyn', shell: '메이플·포플러 6겹', sound: '꽉 차고 따뜻하다', finishes: [f('walnut', 'Satin Walnut', '#5e2a1a')], url: 'https://gretschdrums.com/drums/brooklyn' },
  classic: { brand: 'Ludwig', name: 'Classic Maple', shell: '메이플 7겹 6mm', sound: '밝은 어택에 여운이 길다', url: 'https://www.ludwig-drums.com/en-us/ludwig/products/drumkits/classic-maple' },
  vongott: { brand: 'VonGott', name: 'V5 Stage Maple', shell: '메이플, 보강 링', sound: '맑고 가볍게 울린다', finishes: [f('grey', 'SG', '#8a8b8c')], url: 'https://drumkorea.com/' },
};

const SLING = { brand: 'Slingerland', name: 'Radio King', shell: '마호가니·포플러·마호가니 3겹, 메이플 보강 링', finishes: [f('bdp', 'Black Diamond Pearl', '#55667b')] };
const DAYTON = { brand: 'Rogers', name: 'Dayton', shell: '메이플·체리 8겹', sound: '둥글고 힘 있게 때린다', finishes: [f('walnut', 'Satin Walnut', '#5a3018')] };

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
  { id: 'yamaha-stage-snare', kind: 'snare', ...LINE.stage, name: 'Stage Custom Birch', no: 'SBS1455', size: '14″ × 5.5″', price: 190000, hoop: '1.5mm 트리플 플랜지', finishes: [STAGE.natural, STAGE.cranberry, STAGE.amber, STAGE.black], tone: { rate: 1.03, bright: 2, len: .3 } },
  { id: 'mapex-mpx-steel', kind: 'snare', brand: 'Mapex', name: 'MPX Steel', no: 'MPNST4551CN', size: '14″ × 5.5″', price: 225000, shell: '스틸 1.0mm', hoop: '1.5mm 트리플 플랜지', sound: '밝고 크게 뻗는다',
    finishes: [f('chrome', 'Chrome', '#d3d6da')], url: 'https://mapexdrums.com/', tone: { rate: 1.06, bright: 5, body: -2 } },
  { id: 'pearl-crystal', kind: 'snare', brand: 'Pearl', name: 'Crystal Beat Free Floating', no: 'CRB1450', size: '14″ × 5″', price: 350000, shell: '아크릴', shellType: '아크릴', lugs: 10, sound: '어택이 앞으로 곧게 나온다',
    finishes: [f('clear', 'Ultra Clear', '#dfe8ec'), f('ruby', 'Ruby Red', '#c2101f'), f('tangerine', 'Tangerine Glass', '#e8751a')], url: 'https://pearldrum.com/', tone: { rate: 1.07, bright: 3, body: -1, len: .28 } },
  { id: 'yamaha-recording-alu', kind: 'snare', brand: 'Yamaha', name: 'Recording Custom Aluminum', no: 'RAS1455', size: '14″ × 5.5″', price: 780000, shell: '알루미늄 1.2mm', hoop: '2.3mm DynaHoop', lugs: 10, sound: '마르고 배음이 정돈된다',
    finishes: [f('aluminum', 'Aluminum', '#8b8d92')], url: 'https://usa.yamaha.com/musical-instruments/drums/products/snare-drums/', tone: { rate: 1.04, bright: 2, body: -1, len: .3 } },
  { id: 'mapex-persuader', kind: 'snare', brand: 'Mapex', name: 'Black Panther Persuader', no: 'BPNBR465HCN', size: '14″ × 6.5″', price: 780000, shell: '브라스 1.2mm, 해머드', hoop: 'Sonic Saver', sound: '어둡고 힘 있게 터진다',
    finishes: [f('brass', 'Hammered Brass', '#7d6136')], url: 'https://mapexdrums.com/', tone: { rate: .96, bright: 1, body: 4 } },
  { id: 'sonor-kompressor', kind: 'snare', brand: 'Sonor', name: 'Kompressor Brass', no: 'KS-14X5.75-SDB', size: '14″ × 5.75″', price: 790000, shell: '브라스 1.2mm, 블랙 니켈', hoop: '2.3mm Power Hoop', lugs: 10, sound: '따뜻하면서 끝이 또렷하다',
    finishes: [f('blacknickel', 'Black Nickel', '#36363a')], url: 'https://www.sonor.com/drums/instruments/products/ks-14x65-sdb', tone: { rate: .99, bright: 2, body: 3 } },
  { id: 'gretsch-cob', kind: 'snare', brand: 'Gretsch', name: 'USA Custom Chrome Over Brass', no: 'G4160', size: '14″ × 5″', price: 820000, shell: '브라스, 크롬 도금', hoop: '4mm 다이캐스트', lugs: 8, sound: '바삭하고 힘 있게 끊긴다',
    finishes: [f('chrome', 'Chrome', '#d3d6da')], url: 'https://gretschdrums.com/', tone: { rate: 1.07, bright: 4, body: 1, len: .32 } },
  { id: 'tama-slp-bronze', kind: 'snare', brand: 'TAMA', name: 'S.L.P. Dynamic Bronze', no: 'LBZ1445', size: '14″ × 4.5″', price: 889000, shell: '브론즈 1.2mm', hoop: '다이캐스트, 블랙 니켈', lugs: 8, sound: '빠르고 따뜻하게 튄다',
    finishes: [f('aged', 'Aged Bronze', '#6d4a2a')], url: 'https://www.tama.com/usa/products/snare_drums/slp.html', tone: { rate: 1.1, bright: 2, body: 1, len: .3 } },
  { id: 'tama-gmaple', kind: 'snare', brand: 'TAMA', name: 'S.L.P. G-Maple', no: 'LGM146-KMB', size: '14″ × 6″', price: 930000, shell: '메이플 12겹 11mm', hoop: '다이캐스트', lugs: 10, sound: '크고 밝고 묵직하다',
    finishes: [f('mappa', 'Kona Mappa Burl', '#6f3f20')], url: 'https://www.tama.com/usa/products/snare_drums/slp.html', tone: { rate: 1, bright: 3, body: 3 } },
  { id: 'pearl-freefloat', kind: 'snare', brand: 'Pearl', name: 'Free Floating Brass', no: 'FTBR1450', size: '14″ × 5″', price: 970000, shell: '브라스 1mm', hoop: 'MasterCast 다이캐스트', lugs: 10, sound: '막힘없이 울리고 어택이 선명하다',
    finishes: [f('brass', 'Brushed Brass', '#bd9850')], url: 'https://pearldrum.com/en/node/570366', tone: { rate: 1.06, bright: 4, body: 1, len: .6 } },
  { id: 'dw-collectors', kind: 'snare', brand: 'DW', name: "Collector's Maple", no: 'DRSO6514SSC-NA', size: '14″ × 6.5″', price: 1300000, shell: '메이플', hoop: 'True-Hoop', lugs: 10, sound: '따뜻하고 폭이 넓다',
    finishes: [f('natural', 'Natural Satin Oil', '#d8b27c')], url: 'https://www.dwdrums.com/', tone: { rate: .95, bright: 1, body: 4 } },
  { id: 'ludwig-acrolite', kind: 'snare', brand: 'Ludwig', name: 'Acrolite', no: 'LM404C', size: '14″ × 5″', price: 1300000, shell: '알루미늄 1.6mm', hoop: '2.3mm 트리플 플랜지', lugs: 8, sound: '마르고 또렷하다',
    finishes: [f('brushed', 'Brushed Aluminum', '#a5a7aa')], url: 'https://www.ludwig-drums.com/en-us/ludwig/products/snare-drums/acrolite', tone: { rate: 1.05, bright: 3, body: -1, len: .28 } },

  // ── 베이스 드럼 ──
  { id: 'yamaha-stage-kick', kind: 'kick', ...LINE.stage, name: 'Stage Custom Birch', no: 'SBB2217', size: '22″ × 17″', price: dollars(494.99), hoop: '우드 후프', finishes: [STAGE.natural, STAGE.cranberry, STAGE.black], tone: { rate: 1, len: .45 } },
  { id: 'sonor-aq2-kick', kind: 'kick', ...LINE.aq2, name: 'AQ2 Bass Drum', no: '17622235', size: '18″ × 14″', price: 620000, shell: '메이플 7겹 7.2mm', hoop: '우드 후프', lugs: 8, url: 'https://www.sonor.com/drums/instruments/products/aq2-1814-bd-wm-whp', tone: { rate: 1.2, bright: 1 } },
  { id: 'yamaha-live-kick', kind: 'kick', ...LINE.live, name: 'Live Custom Hybrid Oak', no: 'LHB2218', size: '22″ × 18″', price: 1550000, shell: '오크·페놀 7겹 8.8mm', hoop: '우드 후프', lugs: 10, tone: { rate: .97, bright: 3, body: 1, len: .4 } },
  { id: 'ludwig-maple-kick', kind: 'kick', brand: 'Ludwig', name: 'Classic Maple', no: 'LB842', size: '22″ × 14″', price: dollars(1413), shell: '메이플 7겹 6mm', hoop: '우드 후프', lugs: 10, sound: '밝은 어택에 여운이 길다',
    finishes: [f('oyster', 'Vintage Black Oyster', '#4a4b4f'), f('sparkle', 'Digital Black Sparkle', '#26262a', dollars(1398.8))], url: 'https://www.ludwig-drums.com/en-us/ludwig/products/drumkits/classic-maple', tone: { rate: .98, bright: 1, body: 2 } },
  { id: 'sonor-vintage-kick', kind: 'kick', ...LINE.vintage, name: 'Vintage Series', no: 'VT 2214 BD', size: '22″ × 14″', price: dollars(1714), hoop: '우드 후프', finishes: [VINTAGE.teak, f('pearl', 'Vintage Pearl', '#e2d9c0', dollars(1899))], url: 'https://www.sonor.com/drums/instruments/products/vt-2214-bd-wm-vpl', tone: { rate: .92, bright: -3, body: 4 } },
  { id: 'vongott-kick', kind: 'kick', ...LINE.vongott, no: 'KV5-M2016-SG', size: '20″ × 16″', price: 410000, hoop: '우드 후프', tone: { rate: 1.08, bright: 1, body: 1, len: .45 } },
  { id: 'mapex-mars-kick', kind: 'kick', ...LINE.mars, no: 'LTMBB2218BDH', size: '22″ × 18″', price: dollars(399), hoop: '우드 후프', tone: { rate: .96, bright: 2, body: 2, len: .42 } },
  { id: 'yamaha-tour-kick', kind: 'kick', ...LINE.tour, no: 'TMB2216', size: '22″ × 16″', price: dollars(879.99), hoop: '메이플 후프 8mm', finishes: [TOUR.caramel, TOUR.licorice, TOUR.candy], tone: { rate: .98, bright: 1, body: 2, len: .5 } },
  { id: 'dw-performance-kick', kind: 'kick', ...LINE.performance, size: '20″ × 16″', price: dollars(1374), hoop: '우드 후프', tone: { rate: 1.04, bright: 1, body: 4 } },
  { id: 'tama-starclassic-kick', kind: 'kick', ...LINE.starclassic, size: '22″ × 16″', price: dollars(1699.99), shell: '버치·월넛 7겹 8mm', hoop: '우드 후프', tone: { rate: .95, bright: 2, body: 4, len: .42 } },
  { id: 'gretsch-brooklyn-kick', kind: 'kick', ...LINE.brooklyn, size: '22″ × 14″', price: dollars(1729), hoop: '메이플 후프', tone: { rate: .97, body: 3 } },

  // ── 톰 ──
  { id: 'yamaha-stage-tom', kind: 'tom', ...LINE.stage, name: 'Stage Custom Birch', no: 'SBT1309', size: '13″ × 9″', price: 189000, hoop: '1.5mm 트리플 플랜지', lugs: 6, finishes: [STAGE.natural], tone: { rate: .95, len: .6 } },
  { id: 'sonor-aq2-tom', kind: 'tom', ...LINE.aq2, name: 'AQ2 Tom', no: '17632235', size: '12″ × 8″', price: 297000, shell: '메이플 7겹 5.8mm', hoop: '1.6mm 트리플 플랜지', lugs: 6, url: 'https://www.sonor.com/drums/instruments/products/aq2-1208-tt-whp', tone: { rate: 1, body: 1 } },
  { id: 'yamaha-live-tom', kind: 'tom', ...LINE.live, name: 'Live Custom Hybrid Oak', no: 'LHT1208', size: '12″ × 8″', price: 600000, shell: '오크·페놀 7겹 7.3mm', hoop: '2.3mm DynaHoop', lugs: 6, tone: { rate: 1.02, bright: 3 } },
  { id: 'sonor-vintage-tom', kind: 'tom', ...LINE.vintage, name: 'Vintage Series', no: 'VT 1208 TT', size: '12″ × 8″', price: 1260000, hoop: '2.3mm Superprofil', lugs: 6, finishes: [VINTAGE.pearl, VINTAGE.blue, VINTAGE.teak], url: 'https://www.sonor.com/drums/instruments/products/vt-1208-tt', tone: { rate: .96, bright: -2, body: 4 } },
  { id: 'mapex-mars-tom', kind: 'tom', ...LINE.mars, no: 'LTMBT1008BDH', size: '10″ × 8″', price: dollars(179), tone: { rate: 1.16, bright: 2, body: 1 } },
  { id: 'pearl-decade-tom', kind: 'tom', brand: 'Pearl', name: 'Decade Maple', no: 'DMP1208T/C229', size: '12″ × 8″', price: dollars(243.99), shell: '메이플 6겹 5.4mm', sound: '가볍게 울리고 고르다', finishes: [f('whitesatin', 'White Satin Pearl', '#d9d8d4')], url: 'https://pearldrum.com/', tone: { rate: 1.02, body: 1 } },
  { id: 'yamaha-tour-tom', kind: 'tom', ...LINE.tour, no: 'TMT1208', size: '12″ × 8″', price: dollars(319.99), hoop: '2.3mm Inverse DynaHoop', finishes: [TOUR.caramel, TOUR.licorice, TOUR.candy], tone: { rate: 1, bright: 1, body: 2 } },
  { id: 'dw-performance-tom', kind: 'tom', ...LINE.performance, size: '10″ × 8″', price: dollars(549), hoop: 'True-Hoop', tone: { rate: 1.12, bright: 1, body: 3 } },
  { id: 'ludwig-maple-tom', kind: 'tom', ...LINE.classic, size: '13″ × 9″', price: dollars(656), finishes: [f('oyster', 'Vintage Black Oyster', '#4a4b4f')], tone: { rate: .95, bright: 1, body: 2 } },
  { id: 'tama-starclassic-tom', kind: 'tom', ...LINE.starclassic, size: '13″ × 10″', price: dollars(759.99), shell: '버치·월넛 6겹 6mm', hoop: '다이캐스트', tone: { rate: .92, bright: 2, body: 4, len: .6 } },
  { id: 'gretsch-brooklyn-tom', kind: 'tom', ...LINE.brooklyn, size: '12″ × 8″', price: dollars(886), hoop: '302 더블 플랜지 3.0mm', tone: { rate: .98, body: 3 } },

  // ── 플로어 톰 ──
  { id: 'yamaha-stage-floor', kind: 'floor', ...LINE.stage, name: 'Stage Custom Birch', no: 'SBF1413', size: '14″ × 13″', price: 258000, hoop: '1.5mm 트리플 플랜지', lugs: 6, finishes: [STAGE.natural, STAGE.amber, STAGE.black], tone: { rate: 1.12, len: .7 } },
  { id: 'sonor-aq2-floor', kind: 'floor', ...LINE.aq2, name: 'AQ2 Floor Tom', no: '17642235', size: '16″ × 15″', price: 484500, shell: '메이플 7겹 5.8mm', hoop: '1.6mm 트리플 플랜지', lugs: 8, url: 'https://www.sonor.com/drums/instruments/products/aq2-1615-ft-whp', tone: { rate: 1, body: 1 } },
  { id: 'yamaha-live-floor', kind: 'floor', ...LINE.live, name: 'Live Custom Hybrid Oak', no: 'LHF1615', size: '16″ × 15″', price: 950000, shell: '오크·페놀 7겹 7.3mm', hoop: '2.3mm DynaHoop', lugs: 8, tone: { rate: 1, bright: 3 } },
  { id: 'sonor-vintage-floor', kind: 'floor', ...LINE.vintage, name: 'Vintage Series', no: 'VT 1614 FT', size: '16″ × 14″', price: 1737000, hoop: '2.3mm Superprofil', lugs: 8, finishes: [VINTAGE.pearl, VINTAGE.blue, VINTAGE.teak], url: 'https://www.sonor.com/drums/instruments/products/vt-1614-ft', tone: { rate: .95, bright: -2, body: 4 } },
  { id: 'vongott-floor', kind: 'floor', ...LINE.vongott, no: 'KV5-M1413-SG', size: '14″ × 13″', price: 220000, tone: { rate: 1.1, bright: 1, body: 1 } },
  { id: 'mapex-mars-floor', kind: 'floor', ...LINE.mars, no: 'LTMBF1616BDH', size: '16″ × 16″', price: dollars(269), tone: { rate: .97, bright: 2, body: 2 } },
  { id: 'yamaha-tour-floor', kind: 'floor', ...LINE.tour, no: 'TMF1413', size: '14″ × 13″', price: 450000, hoop: '2.3mm Inverse DynaHoop', finishes: [TOUR.candy, f('caramel', 'Caramel Satin', '#b97b3c', 620000)], tone: { rate: 1.1, bright: 1, body: 2 } },
  { id: 'dw-performance-floor', kind: 'floor', ...LINE.performance, size: '14″ × 12″', price: dollars(714), hoop: 'True-Hoop', tone: { rate: 1.08, bright: 1, body: 4 } },
  { id: 'ludwig-maple-floor', kind: 'floor', ...LINE.classic, no: 'LF866', size: '16″ × 16″', price: dollars(881.4), finishes: [f('sparkle', 'Digital Black Sparkle', '#26262a')], tone: { rate: .96, bright: 1, body: 3 } },
  { id: 'tama-starclassic-floor', kind: 'floor', ...LINE.starclassic, size: '14″ × 12″', price: dollars(919.99), shell: '버치·월넛 6겹 6mm', hoop: '다이캐스트', tone: { rate: 1.05, bright: 2, body: 4, len: .7 } },
  { id: 'gretsch-brooklyn-floor', kind: 'floor', ...LINE.brooklyn, size: '14″ × 14″', price: dollars(1189), hoop: '302 더블 플랜지 3.0mm', tone: { rate: 1.04, body: 3 } },

  // ── 심벌 ──
  { id: 'meinl-hcs-hat', kind: 'hihat', brand: 'Meinl', name: 'HCS Hihat', no: 'HCS14H', size: '14″', price: 178000, alloy: 'MS63 황동', weight: '미디엄', surface: 'Traditional', sound: '따뜻하고 깨끗하다', url: 'https://meinlcymbals.com/en/products/hcs14h-m3485.html', tone: { rate: 1.06, bright: -3, len: .5 } },
  { id: 'zildjian-newbeat', kind: 'hihat', brand: 'Zildjian', name: 'A New Beat', no: 'A0133', size: '14″', price: 695000, alloy: 'B20', weight: '위 미디엄, 아래 헤비', surface: 'Traditional', sound: '스틱 소리와 칙 소리가 고르다', url: 'https://zildjian.com/products/a-zildjian-new-beat-hihats', tone: { rate: 1 } },
  { id: 'paiste-2002-se', kind: 'hihat', brand: 'Paiste', name: '2002 Sound Edge', no: '1063114', size: '14″', price: 732000, alloy: 'CuSn8 (B8)', weight: '미디엄', surface: 'Regular', sound: '닫을 때 칙 소리가 날카롭다', url: 'https://www.paiste.com/en/products/models/120-sound-edge-hi-hat', tone: { rate: 1.05, bright: 4 } },
  { id: 'meinl-extradry-hat', kind: 'hihat', brand: 'Meinl', name: 'Byzance Extra Dry Medium Thin', no: 'B15EDMTH', size: '15″', price: 1060000, alloy: 'B20', weight: '미디엄 씬', surface: 'Raw', sound: '어둡고 낮고 마르다', url: 'https://meinlcymbals.com/en/products/b15edmth-m3856.html', tone: { rate: .86, bright: -5 } },
  { id: 'paiste-101-hat', kind: 'hihat', brand: 'Paiste', name: '101 Brass Hi-Hat', size: '14″', price: 130000, alloy: 'MS63 황동', weight: '위 미디엄, 아래 미디엄 헤비', sound: '부드럽고 소리가 모인다', url: 'https://www.paiste.com/en/products/series/101-brass', tone: { rate: 1.08, bright: -2, len: .4 } },
  { id: 'zildjian-s-hat', kind: 'hihat', brand: 'Zildjian', name: 'S HiHats', no: 'S14HPR', size: '14″', price: 360000, alloy: 'B12', surface: 'Brilliant', sound: '힘 있고 고르다', url: 'https://zildjian.com/products/s-hihats', tone: { rate: 1.03, bright: 3 } },
  { id: 'agop-xist-hat', kind: 'hihat', brand: 'Istanbul Agop', name: 'Xist Brilliant Hi-Hat', no: 'XHB14', size: '14″', price: 382000, alloy: 'B20', surface: 'Brilliant', sound: '밝고 깨끗하게 끊긴다', url: 'https://istanbulcymbals.com/', tone: { rate: 1, bright: 3, len: .5 } },
  { id: 'sabian-aax-hat', kind: 'hihat', brand: 'Sabian', name: 'AAX X-Plosion Hats', no: '2140287XB', size: '14″', price: 690000, alloy: 'B20', weight: '위 미디엄, 아래 미디엄 헤비', surface: 'Brilliant', sound: '밝고 크게 열린다', url: 'https://sabian.com/product/2140287xb-14-inch-aax-x-plosion-hats/', tone: { rate: 1.02, bright: 5 } },
  { id: 'sabian-hhx-hat', kind: 'hihat', brand: 'Sabian', name: 'HHX Complex Medium Hats', no: '11402XCN', size: '14″', price: 780000, alloy: 'B20', weight: '위 미디엄, 아래 헤비', surface: 'Natural', sound: '어둡고 두툼하게 지글거린다', url: 'https://sabian.com/product/11402xcn-14-inch-hhx-complex-medium-hats/', tone: { rate: .95, bright: -3, body: 2 } },
  { id: 'zildjian-ksweet-hat', kind: 'hihat', brand: 'Zildjian', name: 'K Sweet HiHats', no: 'K0720', size: '14″', price: 850000, alloy: 'B20', weight: '위 씬, 아래 엑스트라 헤비', surface: 'Traditional', sound: '칙 소리가 단단하고 여운이 넓다', url: 'https://zildjian.com/products/k-zildjian-sweet-hihats', tone: { rate: .93, bright: -3, body: 2 } },

  { id: 'paiste-pst7-crash', kind: 'crash', brand: 'Paiste', name: 'PST 7 Thin Crash', size: '16″', price: 211000, alloy: 'CuSn8 (B8)', weight: '씬', surface: 'Regular', sound: '따뜻하고 가볍다', url: 'https://www.paiste.com/en/products/models/226-thin-crash', tone: { rate: 1.06, len: 2 } },
  { id: 'agop-xist-crash', kind: 'crash', brand: 'Istanbul Agop', name: 'Xist Brilliant Crash', no: 'XCB18', size: '18″', price: 300000, alloy: 'B20', weight: '미디엄', surface: 'Brilliant', sound: '종이처럼 바삭하고 밝다', url: 'https://istanbulcymbals.com/products/699/18quot-xist-brilliant-crash.html', tone: { rate: .94, bright: 3 } },
  { id: 'zildjian-a-thin', kind: 'crash', brand: 'Zildjian', name: 'A Medium Thin Crash', size: '16″', price: 460000, alloy: 'B20', weight: '미디엄 씬', surface: 'Traditional', sound: '밝고 고르게 퍼진다', url: 'https://zildjian.com/collections/a-zildjian', tone: { rate: 1 } },
  { id: 'zildjian-acustom-crash', kind: 'crash', brand: 'Zildjian', name: 'A Custom Crash', no: 'A20514', size: '16″', price: 480000, alloy: 'B20', weight: '씬', surface: 'Brilliant', sound: '밝고 반응이 아주 빠르다', url: 'https://zildjian.com/products/a-custom-cymbal-set', tone: { rate: 1.03, bright: 4 } },
  { id: 'zildjian-k-dark', kind: 'crash', brand: 'Zildjian', name: 'K Custom Dark Crash', no: 'K0953', size: '18″', price: 660000, alloy: 'B20', weight: '씬', surface: 'Traditional', sound: '어둡고 두툼하며 짧게 사라진다', url: 'https://zildjian.com/products/k-custom-dark-crashes', tone: { rate: .86, bright: -5, len: 2 } },
  { id: 'meinl-byz-dark', kind: 'crash', brand: 'Meinl', name: 'Byzance Dark Crash', no: 'B18DAC', size: '18″', price: 755000, alloy: 'B20', weight: '미디엄', surface: 'Dark', sound: '낮고 어두우며 여운이 짧다', url: 'https://meinlcymbals.com/en/products/b18dac-m3810.html', tone: { rate: .82, bright: -7, len: 1.6 } },
  { id: 'meinl-hcs-crash', kind: 'crash', brand: 'Meinl', name: 'HCS Crash', no: 'HCS16C', size: '16″', price: 130000, alloy: 'MS63 황동', weight: '미디엄', surface: 'Traditional', sound: '따뜻하고 중간쯤 울린다', url: 'https://meinlcymbals.com/en/products/', tone: { rate: 1.08, bright: -2, len: 1.8 } },
  { id: 'zildjian-s-crash', kind: 'crash', brand: 'Zildjian', name: 'S Medium Thin Crash', no: 'S18MTC', size: '18″', price: 300000, alloy: 'B12', weight: '미디엄 씬', surface: 'Brilliant', sound: '높은 소리가 세고 길게 간다', url: 'https://zildjian.com/products/s-medium-thin-crashes', tone: { rate: .95, bright: 5 } },
  { id: 'paiste-2002-thin', kind: 'crash', brand: 'Paiste', name: '2002 Thin Crash', no: '1061216', size: '16″', price: 320000, alloy: 'CuSn8 (B8)', weight: '씬', surface: 'Regular', sound: '밝고 빠르게 터진다', url: 'https://www.paiste.com/en/products/', tone: { rate: 1.05, bright: 4, len: 2 } },
  { id: 'sabian-aax-ozone', kind: 'crash', brand: 'Sabian', name: 'AAX O-Zone Crash', no: '21800X', size: '18″', price: 460000, alloy: 'B20', weight: '씬', surface: 'Natural', sound: '반짝이다가 거칠게 부서진다', url: 'https://sabian.com/product/21800x-18-inch-aax-o-zone-crash/', tone: { rate: 1.02, bright: 5, body: -5, len: 1.3 } },
  { id: 'zildjian-ksweet-crash', kind: 'crash', brand: 'Zildjian', name: 'K Sweet Crash', no: 'K0702', size: '16″', price: 570000, alloy: 'B20', surface: 'Traditional', sound: '어둡고 부드럽게 퍼진다', url: 'https://zildjian.com/collections/k-family', tone: { rate: .96, bright: -3 } },
  { id: 'sabian-hhx-crash', kind: 'crash', brand: 'Sabian', name: 'HHX Complex Thin Crash', no: '11806XCN', size: '18″', price: 600000, alloy: 'B20', weight: '씬', surface: 'Natural', sound: '진하고 묵직하게 터진다', url: 'https://sabian.com/product/11806xcn-18-inch-hhx-complex-thin-crash/', tone: { rate: .84, bright: -3, body: 2 } },
  { id: 'zildjian-kconst-crash', kind: 'crash', brand: 'Zildjian', name: 'K Constantinople Crash', no: 'K1068', size: '18″', price: 750000, alloy: 'B20', surface: 'Traditional', sound: '낮고 어둡고 부드럽다', url: 'https://zildjian.com/collections/k-constantinople', tone: { rate: .82, bright: -6, body: 2 } },

  { id: 'meinl-hcs-ride', kind: 'ride', brand: 'Meinl', name: 'HCS Ride', no: 'HCS20R', size: '20″', price: 180000, alloy: 'MS63 황동', weight: '미디엄', surface: 'Traditional', sound: '핑 소리가 분명하다', url: 'https://meinlcymbals.com/en/products/hcs20r-m3493.html', tone: { rate: 1.05, bright: -2 } },
  { id: 'zildjian-acustom-ride', kind: 'ride', brand: 'Zildjian', name: 'A Custom Medium Ride', size: '20″', price: 500000, alloy: 'B20', weight: '미디엄', surface: 'Brilliant', sound: '밝고 또렷하다', url: 'https://zildjian.com/collections/a-custom', tone: { rate: 1.02, bright: 3 } },
  { id: 'sabian-hhx-evo', kind: 'ride', brand: 'Sabian', name: 'HHX Evolution Ride', no: '12012XEB', size: '20″', price: 609000, alloy: 'B20', weight: '미디엄', surface: 'Brilliant', sound: '또렷한 어택에 밑소리가 따뜻하다', url: 'https://sabian.com/product/12012xeb-20-inch-hhx-evolution-ride/', tone: { rate: .97, bright: 1, body: 2 } },
  { id: 'agop-trad-dark', kind: 'ride', brand: 'Istanbul Agop', name: 'Traditional Dark Ride', no: 'DR22', size: '22″', price: 820000, alloy: 'B20', surface: 'Regular', sound: '스틱 소리는 따뜻하고 울림은 어둡다', url: 'https://istanbulcymbals.com/products/955/22quot-traditional-dark-ride.html', tone: { rate: .88, bright: -5 } },
  { id: 'zildjian-k-const', kind: 'ride', brand: 'Zildjian', name: 'K Constantinople Medium Thin Low', no: 'K1119', size: '22″', price: 1150000, alloy: 'B20', weight: '미디엄 씬', surface: 'Traditional', sound: '낮고 어둡고 넓게 퍼진다', url: 'https://zildjian.com/products/k-constantinople-medium-thin-rides-low', tone: { rate: .82, bright: -4, body: 2 } },
  { id: 'paiste-101-ride', kind: 'ride', brand: 'Paiste', name: '101 Brass Ride', size: '20″', price: 120000, alloy: 'MS63 황동', weight: '미디엄', sound: '핑 소리 아래 따뜻하게 깔린다', url: 'https://www.paiste.com/en/products/series/101-brass', tone: { rate: 1.06, bright: -3 } },
  { id: 'sabian-xsr-ride', kind: 'ride', brand: 'Sabian', name: 'XSR Ride', no: 'XSR2012B', size: '20″', price: 350000, alloy: 'B20', weight: '미디엄', surface: 'Brilliant', sound: '스틱 소리와 울림이 고르다', url: 'https://sabian.com/product/xsr2012b-20-inch-xsr-ride/', tone: { rate: 1, bright: 2 } },
  { id: 'agop-xist-dark-ride', kind: 'ride', brand: 'Istanbul Agop', name: 'Xist Dry Dark Ride', no: 'XDDR22', size: '22″', price: 420000, alloy: 'B20', weight: '미디엄 씬', surface: 'Raw', sound: '마르고 낮게, 빨리 사라진다', url: 'https://istanbulcymbals.com/products/907/', tone: { rate: .85, bright: -6, len: 1.6 } },
  { id: 'paiste-2002-ride', kind: 'ride', brand: 'Paiste', name: '2002 Ride', no: '1061620', size: '20″', price: 500000, alloy: 'CuSn8 (B8)', surface: 'Regular', sound: '밝고 힘 있게 뻗는다', url: 'https://www.paiste.com/en/products/', tone: { rate: 1.03, bright: 4 } },
  { id: 'zildjian-kcustom-ride', kind: 'ride', brand: 'Zildjian', name: 'K Custom Dark Ride', no: 'K0965', size: '20″', price: 690000, alloy: 'B20', weight: '미디엄 씬', surface: 'Traditional', sound: '어둡고 복잡하게 퍼진다', url: 'https://zildjian.com/products/k-custom-dark-rides', tone: { rate: .93, bright: -4, body: 1 } },
  { id: 'meinl-sand-ride', kind: 'ride', brand: 'Meinl', name: 'Byzance Vintage Sand Ride', no: 'B22SAR', size: '22″', price: 1120000, alloy: 'B20', weight: '미디엄', surface: 'Sand', sound: '마르고 스틱 소리가 또렷하다', url: 'https://meinlcymbals.com/en/products/b22sar-m3947.html', tone: { rate: .84, bright: -5, len: 2 } },

  { id: 'paiste-pst7-splash', kind: 'splash', brand: 'Paiste', name: 'PST 7 Splash', size: '10″', price: 162000, alloy: 'CuSn8 (B8)', weight: '라이트', surface: 'Traditional', sound: '밝게 터졌다가 금방 사라진다', url: 'https://www.paiste.com/en/products/models/233-splash', tone: { rate: 1.55, len: .7 } },
  { id: 'zildjian-acustom-splash', kind: 'splash', brand: 'Zildjian', name: 'A Custom Splash', no: 'A20542', size: '10″', price: 280000, alloy: 'B20', weight: '페이퍼 씬', surface: 'Brilliant', sound: '높고 밝게 짧게 튄다', url: 'https://zildjian.com/products/a-custom-splashes', tone: { rate: 1.65, bright: 3, len: .55 } },
  { id: 'zildjian-s-splash', kind: 'splash', brand: 'Zildjian', name: 'S Splash', no: 'S10S', size: '10″', price: 155000, alloy: 'B12', surface: 'Brilliant', sound: '밝고 짧게 튄다', url: 'https://zildjian.com/collections/s-family', tone: { rate: 1.58, bright: 4, len: .6 } },
  { id: 'agop-trad-splash', kind: 'splash', brand: 'Istanbul Agop', name: 'Traditional Splash', no: 'SP10', size: '10″', price: 170000, alloy: 'B20', surface: 'Regular', sound: '종이처럼 얇고 어둡다', url: 'https://istanbulcymbals.com/products/445/', tone: { rate: 1.45, bright: -2, len: .6 } },
  { id: 'sabian-ozone-splash', kind: 'splash', brand: 'Sabian', name: 'AAX O-Zone Splash', no: '21000XN', size: '10″', price: 285000, alloy: 'B20', weight: '엑스트라 씬', surface: 'Natural', sound: '밝고 거칠게 흩어진다', url: 'https://sabian.com/product/21000x-10-inch-aax-o-zone-splash/', tone: { rate: 1.6, bright: 5, body: -6, len: .45 } },
  { id: 'zildjian-kcustom-splash', kind: 'splash', brand: 'Zildjian', name: 'K Custom Dark Splash', no: 'K0932', size: '10″', price: 295000, alloy: 'B20', surface: 'Traditional', sound: '어둡고 짧게 끊긴다', url: 'https://zildjian.com/collections/k-custom', tone: { rate: 1.42, bright: -3, len: .5 } },
  { id: 'meinl-hcs-china', kind: 'china', brand: 'Meinl', name: 'HCS China', no: 'HCS16CH', size: '16″', price: 142000, alloy: 'MS63 황동', weight: '씬', surface: 'Traditional', sound: '거칠고 밝게 터진다', url: 'https://meinlcymbals.com/en/products/hcs16ch-m3481.html', tone: { rate: 1.2, bright: 4, body: -8, len: 1 } },
  { id: 'sabian-aa-china', kind: 'china', brand: 'Sabian', name: 'AA Chinese', no: '21816B', size: '18″', price: 470000, alloy: 'B20', weight: '씬', surface: 'Brilliant', sound: '밝게 뚫고 나오는 거친 소리', url: 'https://sabian.com/product/21816-18-inch-aa-chinese/', tone: { rate: 1.08, bright: 6, body: -8, len: 1.2 } },
  { id: 'zildjian-s-china', kind: 'china', brand: 'Zildjian', name: 'S China', no: 'S18CH', size: '18″', price: 280000, alloy: 'B12', weight: '씬', surface: 'Brilliant', sound: '거칠고 크게 터진다', url: 'https://zildjian.com/collections/s-family', tone: { rate: 1.1, bright: 6, body: -7, len: 1.4 } },
  { id: 'agop-ion-china', kind: 'china', brand: 'Istanbul Agop', name: 'Xist Ion China', no: 'XICH18', size: '18″', price: 280000, alloy: 'B20', sound: '날카롭고 빨리 사라진다', url: 'https://istanbulcymbals.com/products/681/', tone: { rate: 1.15, bright: 6, body: -9, len: .8 } },
  { id: 'zildjian-k-china', kind: 'china', brand: 'Zildjian', name: 'K China', no: 'K0885', size: '19″', price: 650000, alloy: 'B20', surface: 'Traditional', sound: '어둡고 낮게 부서진다', url: 'https://zildjian.com/collections/k-family', tone: { rate: .96, bright: 1, body: -4, len: 1.4 } },

  // ── 카우벨 ──
  { id: 'lp-blackbeauty', kind: 'cowbell', brand: 'LP', name: 'Black Beauty', no: 'LP204AN', size: '5″', price: 62500, alloy: '강철', sound: '높고 밝다', url: 'https://www.lpmusic.com/products/lp204an-5-black-beauty-cowbell/', tone: { rate: 1.15 } },
  { id: 'meinl-copper', kind: 'cowbell', brand: 'Meinl', name: 'Hammered Medium Timbales', no: 'STB625HH-C', size: '6.25″', price: 83700, alloy: '강철, 구리 마감', sound: '큰 소리 속에서도 들린다', url: 'https://meinlpercussion.com/en/products/stb625hh-c-m6592.html', tone: { rate: .9 } },
  { id: 'lp-228', kind: 'cowbell', brand: 'LP', name: 'Senior Cowbell', no: 'LP228', size: '5.5″', price: 85000, alloy: '강철', sound: '낮고 단단하다', url: 'https://www.lpmusic.com/', tone: { rate: 1 } },
  { id: 'lp-chacha', kind: 'cowbell', brand: 'LP', name: 'Salsa Cha Cha', no: 'ES-2', size: '4.75″', price: 74000, alloy: '강철', sound: '높고 밝게 톡 튄다', url: 'https://www.lpmusic.com/', tone: { rate: 1.28, bright: 2 } },
  { id: 'lp-ridge', kind: 'cowbell', brand: 'LP', name: "Li'l Ridge Rider", no: 'LP005', size: '5.5″', price: 86000, alloy: '강철', sound: '높고 짧게 울린다', url: 'https://www.lpmusic.com/', tone: { rate: 1.12, len: .25 } },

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
  { id: 'evans-uv1', kind: 'head', brand: 'Evans', name: 'UV1 Coated', no: 'B14UV1', sizes: { 14: 34000 }, film: '한 겹 10mil, UV 코팅', ply: 1, coat: '코팅', sound: '고르고 밝으며 울림이 길다', url: 'https://www.daddario.com/products/evans-drumheads-uv1-coated-snare-batter', tone: { bright: 1, body: 1 } },
  { id: 'evans-hydraulic-blue', kind: 'head', brand: 'Evans', name: 'Hydraulic Blue', no: 'TT12HB', sizes: { 10: 33000, 12: 34000, 14: 35000, 16: 45000, 22: 80000 }, film: '두 겹 7 + 7mil, 사이에 오일, 파랑', ply: 2, coat: '클리어', sound: '짧고 굵으며 어둡다', url: 'https://www.daddario.com/products/evans-drumheads-hydraulic-tom-batter', tone: { bright: -3, body: 3, len: 0.2 } },
  { id: 'evans-emad2', kind: 'head', brand: 'Evans', name: 'EMAD2 Clear', no: 'BD22EMAD2', sizes: { 20: 85000, 22: 90000 }, film: '두 겹 7 + 10mil + 폼 링, 클리어', ply: 2, coat: '클리어', sound: '어택이 또렷하고 저음이 짧다', url: 'https://www.daddario.com/products/evans-drumheads-emad2-clear-bass-batter', tone: { bright: 0, body: 3, len: 0.24 } },
  { id: 'evans-ec2s', kind: 'head', brand: 'Evans', name: 'EC2S Clear', no: 'TT12EC2S', sizes: { 10: 29000, 12: 31000, 13: 33000, 14: 34000, 16: 37000 }, film: '두 겹 7 + 7mil + 아래 링, 클리어', ply: 2, coat: '클리어', sound: '어택이 단단하고 짧게 끊긴다', url: 'https://www.daddario.com/products/evans-drumheads-ec2s-clear-tom-batter', tone: { bright: 0, body: 2, len: 0.3 } },
  { id: 'remo-pinstripe', kind: 'head', brand: 'Remo', name: 'Pinstripe Clear', no: 'PS-0312-00', sizes: { 10: 29000, 12: 32000, 13: 33000, 14: 35000, 16: 42000, 22: 73000 }, film: '두 겹 7 + 7mil, 가장자리 접착, 클리어', ply: 2, coat: '클리어', sound: '어택이 또렷하고 배음이 적다', url: 'https://remo.com/product/pinstripe-clear', tone: { bright: 1, body: 2, len: 0.3 } },
  { id: 'remo-fiberskyn', kind: 'head', brand: 'Remo', name: 'Ambassador Fiberskyn', no: 'FA-1522-00', sizes: { 20: 71000, 22: 77000 }, film: '한 겹 10mil + 섬유 3mil, 가죽 느낌', ply: 1, coat: '파이버스킨', sound: '따뜻하고 둥글게 퍼진다', url: 'https://remo.com/partnumber/fa-1522-00', tone: { bright: -3, body: 2 } },
  { id: 'aquarian-hi-energy', kind: 'head', brand: 'Aquarian', name: 'Hi-Energy', no: 'HE14', sizes: { 12: 27000, 13: 28000, 14: 28000 }, film: '한 겹 + 작은 도트, 클리어', ply: 1, coat: '클리어', sound: '세고 또렷하게 뻗는다', url: 'https://shop.aquariandrumheads.com/products/hi-energy-snare-batter', tone: { bright: 2, body: 1, len: 0.3 } },

  // ── 하피 ── side: 끼우는 자리(meantFor), loss: 떨림을 잃는 정도(tone.js). 1이 맑은 필름 한 장이고 클수록 빨리 잦아든다. ring: 가장자리에 덧댄 배음 조절 링
  { id: 'evans-snare-200', kind: 'head', side: 'snare', brand: 'Evans', name: 'Snare Side 200', no: 'S14H20', sizes: { 14: 31000 }, film: '한 겹 2mil, 헤이지', coat: '헤이지', loss: 1.3, sound: '여린 롤과 고스트 노트까지 줄이 따라온다', url: 'https://www.daddario.com/products/evans-drumheads-200-snare-side', added: '2026-12-31' },
  { id: 'evans-snare-300', kind: 'head', side: 'snare', brand: 'Evans', name: 'Snare Side 300', no: 'S14H30', sizes: { 14: 31000 }, film: '한 겹 3mil, 클리어', loss: 1.05, sound: '여리게도 세게도 줄이 고르게 운다', url: 'https://www.daddario.com/products/evans-drumheads-300-snare-side', added: '2026-12-31' },
  { id: 'evans-snare-500', kind: 'head', side: 'snare', brand: 'Evans', name: 'Snare Side 500', no: 'S14R50', sizes: { 14: 31000 }, film: '한 겹 5mil, 클리어', loss: 1.5, sound: '줄 소리가 적고 어둡고 마르다', url: 'https://www.daddario.com/products/evans-drumheads-500-snare-side', added: '2026-12-31' },
  { id: 'remo-ambassador-hazy', kind: 'head', side: 'snare', brand: 'Remo', name: 'Ambassador Hazy Snare Side', no: 'SA-0114-00', sizes: { 14: 33000 }, film: '한 겹 3mil, 헤이지', coat: '헤이지', loss: 1.12, sound: '높고 낮은 소리가 고른 표준', url: 'https://remo.com/product/ambassador-hazy-snare-side', added: '2026-12-31' },
  { id: 'remo-diplomat-hazy', kind: 'head', side: 'snare', brand: 'Remo', name: 'Diplomat Hazy Snare Side', no: 'SD-0114-00', sizes: { 14: 33000 }, film: '한 겹 2mil, 헤이지', coat: '헤이지', loss: 1, sound: '밝고 열려 있고 아주 민감하다', url: 'https://remo.com/product/diplomat-hazy-snare-side', added: '2026-12-31' },
  { id: 'aquarian-snare-side', kind: 'head', side: 'snare', brand: 'Aquarian', name: 'Classic Clear Snare Side', no: 'CCSN14', sizes: { 14: 30800 }, film: '한 겹 3mil, 클리어', loss: 1, sound: '줄이 밝고 또렷하게 운다', url: 'https://shop.aquariandrumheads.com/products/classic-clear-snare-resonant', added: '2026-12-31' },
  { id: 'evans-genera-reso', kind: 'head', side: 'tom', brand: 'Evans', name: 'Genera Resonant', no: 'TT12GR', sizes: { 10: 28000, 12: 29000, 13: 30000, 14: 34000, 16: 37000 }, film: '한 겹 10mil, 클리어', loss: 1.05, sound: '여운이 둥글고 꽉 찬다', url: 'https://www.daddario.com/products/evans-drumheads-genera-resonant-tom-reso', added: '2026-12-31' },
  { id: 'evans-ec-reso', kind: 'head', side: 'tom', brand: 'Evans', name: 'EC Resonant', no: 'TT12ECR', sizes: { 10: 33000, 12: 34000, 13: 37000, 14: 40000, 16: 36000 }, film: '한 겹 10mil + 가장자리 링, 클리어', loss: 1.02, ring: true, sound: '배음이 물러나고 음이 또렷하게 모인다', url: 'https://www.daddario.com/products/evans-drumheads-ec-resonant-tom-reso', added: '2026-12-31' },
  { id: 'remo-diplomat-clear', kind: 'head', side: 'tom', brand: 'Remo', name: 'Diplomat Clear', no: 'BD-0312-00', sizes: { 10: 29000, 12: 33000, 13: 32000, 14: 35000, 16: 38000 }, film: '한 겹 7.5mil, 클리어', loss: .86, sound: '밝게 열리고 길게 노래한다', url: 'https://remo.com/product/diplomat-clear', added: '2026-12-31' },
  { id: 'remo-ambassador-clear', kind: 'head', side: 'both', brand: 'Remo', name: 'Ambassador Clear', no: 'BA-0312-00', sizes: { 10: 29000, 12: 30000, 13: 32000, 14: 37000, 16: 38000 }, film: '한 겹 10mil, 클리어', loss: 1, sound: '밝고 열려 있고 어택이 넉넉하다', url: 'https://remo.com/product/ambassador-clear', tone: { bright: 3 }, added: '2026-12-31' },
  { id: 'aquarian-classic-clear', kind: 'head', side: 'both', brand: 'Aquarian', name: 'Classic Clear', no: 'CC12', sizes: { 10: 16000, 12: 18000, 13: 18000, 14: 19000, 16: 21000 }, film: '한 겹 10mil, 클리어', loss: 1.15, sound: '따뜻하고 고르게 열린다', url: 'https://shop.aquariandrumheads.com/products/classic-clear', tone: { bright: 2, body: 1 }, added: '2026-12-31' },

  // ── 스틱 ──
  { id: 'vicfirth-5a', kind: 'stick', brand: 'Vic Firth', name: 'American Classic 5A', no: '5A', size: '14.35mm × 406mm', price: 20000, stick: { d: 14.35, len: 406.4, wood: '히코리', tip: '우드', shape: 'teardrop' }, sound: '고르고 꽉 찬 소리', url: 'https://vicfirth.com/products/american-classic-5a' },
  { id: 'vicfirth-5an', kind: 'stick', brand: 'Vic Firth', name: 'American Classic 5A Nylon', no: '5AN', size: '14.35mm × 406mm', price: 24000, stick: { d: 14.35, len: 406.4, wood: '히코리', tip: '나일론', shape: 'teardrop' }, sound: '심벌이 밝고 또렷하다', url: 'https://vicfirth.com/products/american-classicr-5an-nylon-tip' },
  { id: 'vicfirth-5b', kind: 'stick', brand: 'Vic Firth', name: 'American Classic 5B', no: '5B', size: '15.1mm × 406mm', price: 21000, stick: { d: 15.1, len: 406.4, wood: '히코리', tip: '우드', shape: 'teardrop' }, sound: '묵직하고 단단하다', url: 'https://vicfirth.com/products/american-classicr-5b' },
  { id: 'vicfirth-2b', kind: 'stick', brand: 'Vic Firth', name: 'American Classic 2B', no: '2B', size: '16mm × 413mm', price: 21000, stick: { d: 16.0, len: 412.75, wood: '히코리', tip: '우드', shape: 'teardrop' }, sound: '크고 두툼하다', url: 'https://vicfirth.com/products/american-classicr-2b' },
  { id: 'vater-manhattan-7a', kind: 'stick', brand: 'Vater', name: 'Manhattan 7A', no: 'VH7AW', size: '13.7mm × 406mm', price: 19000, stick: { d: 13.72, len: 406.4, wood: '히코리', tip: '우드', shape: 'ball' }, sound: '가볍고 심벌이 깨끗하다', url: 'https://vater.com/product/manhattan-7a-wood/' },
  { id: 'promark-oak-5a', kind: 'stick', brand: 'Promark', name: 'Classic Attack 5A Oak', no: 'PW5AW', size: '14mm × 406mm', price: 30000, stick: { d: 14.0, len: 406.4, wood: '오크', tip: '우드', shape: 'oval' }, sound: '무게가 실린 단단한 어택', url: 'https://www.daddario.com/products/promark-classic-attack-5a-shira-kashi-oak-drumstick-oval-wood-tip' },
  { id: 'promark-maple-5a', kind: 'stick', brand: 'Promark', name: 'Finesse 5A Maple', no: 'RBM565RW', size: '14.4mm × 406mm', price: 20000, stick: { d: 14.4, len: 406.4, wood: '메이플', tip: '우드', shape: 'ball' }, sound: '가볍고 심벌이 밝다', url: 'https://www.daddario.com/products/promark-finesse-5a-maple-drumstick-small-round-wood-tip' },
  { id: 'zildjian-5a-dip', kind: 'stick', brand: 'Zildjian', name: '5A DIP', no: 'Z5AD', size: '14.2mm × 406mm', price: 25000, finishes: [f('black', '블랙', '#1b2027'), f('purple', '퍼플', '#5b45a8')], stick: { d: 14.2, len: 406.4, wood: '히코리', tip: '우드', shape: 'oval' }, sound: '꽉 차고 고르다', url: 'https://zildjian.com/products/5a-dip-drumsticks' },

  // ── 2027년 1~6월에 들어오는 것 ── 달마다 여덟 개, 맨 앞이 그달의 대표. 들어오는 차례가 '이달의 입고'의 차례다(stock.js).
  // 1월
  { id: 'slingerland-kick', kind: 'kick', ...SLING, no: 'SLBD1422', size: '22″ × 14″', price: dollars(1799), hoop: '우드 후프', sound: '따뜻하고 둥글게 밀어낸다', url: 'https://www.slingerland.com/products/slbd1422-radio-king-bass-drum-14x22/', tone: { rate: .96, bright: -2, body: 3 }, since: '2027-01' },
  { id: 'slingerland-tom', kind: 'tom', ...SLING, no: 'SLTOM0913', size: '13″ × 9″', price: dollars(799), hoop: 'Stick Saver', sound: '어택이 통통하고 울림이 풍성하다', url: 'https://www.slingerland.com/products/sltom0913-radio-king-tom-9x13/', tone: { rate: .97, bright: -2, body: 3 }, since: '2027-01' },
  { id: 'slingerland-floor', kind: 'floor', ...SLING, no: 'SLTOM1616', size: '16″ × 16″', price: dollars(999), hoop: 'Stick Saver', sound: '낮고 따뜻하게 길게 울린다', url: 'https://www.slingerland.com/products/sltom1616-radio-king-floor-tom-16x16/', tone: { rate: .96, bright: -2, body: 3 }, since: '2027-01' },
  { id: 'meinl-byz-hat', kind: 'hihat', brand: 'Meinl', name: 'Byzance Traditional Medium Hihat', no: 'B14MH', size: '14″', price: 925000, alloy: 'B20', weight: '미디엄', surface: 'Traditional', sound: '부드럽고 따뜻하며 칙 소리가 또렷하다', url: 'https://meinlcymbals.com/en/products/b14mh-m3999.html', tone: { rate: 1.02, bright: 1 }, since: '2027-01' },
  { id: 'meinl-byz-crash', kind: 'crash', brand: 'Meinl', name: 'Byzance Traditional Medium Thin Crash', no: 'B16MTC', size: '16″', price: 620000, alloy: 'B20', weight: '미디엄 씬', surface: 'Traditional', sound: '크게 터지고 어둡게 퍼진다', url: 'https://meinlcymbals.com/en/products/b16mtc-m4010.html', tone: { rate: 1.02, bright: 1 }, since: '2027-01' },
  { id: 'meinl-byz-ride', kind: 'ride', brand: 'Meinl', name: 'Byzance Traditional Medium Ride', no: 'B20MR', size: '20″', price: 648000, alloy: 'B20', weight: '미디엄', surface: 'Traditional', sound: '핑이 또렷하고 울림이 따뜻하다', url: 'https://meinlcymbals.com/en/products/b20mr-m4026.html', tone: { rate: 1.02, bright: 1 }, since: '2027-01' },
  { id: 'vicfirth-7a', kind: 'stick', brand: 'Vic Firth', name: 'American Classic 7A', no: '7A', size: '13.7mm × 394mm', price: 21000, stick: { d: 13.7, len: 393.7, wood: '히코리', tip: '우드', shape: 'teardrop' }, sound: '가볍고 심벌이 곱다', url: 'https://www.thomannmusic.com/vic_firth_7a_american_hickory_value_pack.htm', since: '2027-01' },
  { id: 'toca-players', kind: 'cowbell', brand: 'Toca', name: "Player's Series Cowbell", no: '3325T', size: '5.75″', price: 34000, alloy: '강철, 검은 도장', sound: '두툼하고 고르게 울린다', url: 'https://www.musicianmadness.com/drums/toca-a-3325-t-handheld-cowbell-black/', tone: { rate: 1 }, since: '2027-01' },
  // 2월
  { id: 'craviotto-maple', kind: 'snare', brand: 'Craviotto', name: 'Custom Shop Maple', size: '14″ × 6.5″', price: dollars(1338), shell: '메이플 1겹 통, 45° 모서리', hoop: '2.3mm 트리플 플랜지', lugs: 8, sound: '따뜻하고 맑게 열린다', finishes: [f('natural', 'Natural', '#d9b27a')], url: 'https://drumcenternh.com/products/craviotto-custom-shop-maple-snare-drum-14x6-5', tone: { rate: .97, bright: 1, body: 3 }, since: '2027-02' },
  { id: 'meinl-jazz-hat', kind: 'hihat', brand: 'Meinl', name: 'Byzance Jazz Thin Hihat', no: 'B14JTH', size: '14″', price: 930000, alloy: 'B20', weight: '씬', surface: 'Traditional', sound: '여리게 울리고 칙 소리가 부드럽다', url: 'https://meinlcymbals.com/en/products/b14jth-m3881.html', tone: { rate: .94, bright: -4, len: .45 }, since: '2027-02' },
  { id: 'meinl-jazz-crash', kind: 'crash', brand: 'Meinl', name: 'Byzance Jazz Extra Thin Crash', no: 'B18JETC', size: '18″', price: 765000, alloy: 'B20', weight: '엑스트라 씬', surface: 'Traditional', sound: '어둡게 출렁이다 금방 가라앉는다', url: 'https://meinlcymbals.com/en/products/b18jetc-m3886.html', tone: { rate: .86, bright: -4, len: 1.6 }, since: '2027-02' },
  { id: 'meinl-bigapple', kind: 'ride', brand: 'Meinl', name: 'Byzance Jazz Big Apple Ride', no: 'B22JBAR', size: '22″', price: 1090000, alloy: 'B20', weight: '씬', surface: 'Traditional', sound: '달고 둥근 핑 뒤로 길게 반짝인다', url: 'https://meinlcymbals.com/en/products/b22jbar-m3913.html', tone: { rate: .84, bright: -5 }, since: '2027-02' },
  { id: 'wincent-5am', kind: 'stick', brand: 'Wincent', name: '5A Maple', no: '5AM', size: '14.3mm × 406mm', price: dollars(11.5), stick: { d: 14.3, len: 406, wood: '메이플', tip: '우드', shape: 'acorn' }, sound: '가볍고 부드럽다', url: 'https://www.thomannmusic.com/wincent_5a_maple_woodtip.htm', since: '2027-02' },
  { id: 'remo-emperor-hazy', kind: 'head', side: 'snare', brand: 'Remo', name: 'Emperor Hazy Snare Side', no: 'SE-0114-00', sizes: { 14: 22000 }, film: '한 겹 5mil, 헤이지', coat: '헤이지', loss: 1.35, sound: '배음이 정돈되고 따뜻하다', url: 'https://remo.com/product/emperor-hazy-snare-side', since: '2027-02' },
  { id: 'rogers-tom', kind: 'tom', ...DAYTON, size: '13″ × 9″', price: dollars(589), url: 'https://drumcenternh.com/products/rogers-dayton-tom-13x9-satin-walnut-lacquer', tone: { rate: .98, body: 2 }, since: '2027-02' },
  { id: 'slingerland-snare', kind: 'snare', ...SLING, no: 'SLSD6514', size: '14″ × 6.5″', price: dollars(759), hoop: 'Stick Saver', lugs: 8, sound: '따뜻하고 둥글게 꽉 찬다', url: 'https://www.slingerland.com/products/slsd6514-radio-king-artist-snare-6-5x14/', tone: { rate: .97, bright: 0, body: 3 }, since: '2027-02' },
  // 3월
  { id: 'canopus-bronze', kind: 'snare', brand: 'Canopus', name: 'The Bronze Hammered', no: 'HBZ-1455', size: '14″ × 5.5″', price: dollars(1048.82), shell: '해머드 브론즈 1mm', hoop: '다이캐스트', lugs: 8, sound: '금속인데도 폭이 넓고 따뜻하다', finishes: [f('bronze', 'Hammered Bronze', '#8a6336')], url: 'https://canopusdrums.com/en/product/hammeredbronze-snaredrum/', tone: { rate: 1.02, bright: 2, body: 2 }, since: '2027-03' },
  { id: 'meinl-vintage-pure', kind: 'crash', brand: 'Meinl', name: 'Byzance Vintage Pure Crash', no: 'B18VPC', size: '18″', price: 780000, alloy: 'B20', weight: '씬', surface: 'Dark', sound: '마르고 흙냄새 나게 짧게 울린다', url: 'https://meinlcymbals.com/en/products/b18vpc-m3965.html', tone: { rate: .84, bright: -6, len: 1.4 }, since: '2027-03' },
  { id: 'meinl-sand-crash', kind: 'crash', brand: 'Meinl', name: 'Byzance Vintage Sand Thin Crash', no: 'B18SATC', size: '18″', price: 740000, alloy: 'B20', weight: '씬', surface: 'Sand', sound: '바람 새듯 거칠고 짧게 사라진다', url: 'https://meinlcymbals.com/en/products/b18satc-m3939.html', tone: { rate: .86, bright: -3, body: -2, len: 1.4 }, since: '2027-03' },
  { id: 'meinl-extradry-china', kind: 'china', brand: 'Meinl', name: 'Byzance Extra Dry China', no: 'B18EDCH', size: '18″', price: 750000, alloy: 'B20', weight: '씬', surface: 'Raw', sound: '어둡고 지저분하게 폭발한다', url: 'https://meinlcymbals.com/en/products/b18edch-m3854.html', tone: { rate: .92, bright: -2, body: -6, len: .9 }, since: '2027-03' },
  { id: 'rogers-floor', kind: 'floor', ...DAYTON, size: '14″ × 14″', price: dollars(799), sound: '낮고 모인 저음이 난다', url: 'https://drumcenternh.com/products/rogers-dayton-floor-tom-14x14-satin-walnut-lacquer', tone: { rate: 1.05, body: 2 }, since: '2027-03' },
  { id: 'promark-firegrain', kind: 'stick', brand: 'Promark', name: 'Classic Forward 5A FireGrain', no: 'TX5AW-FG', size: '14mm × 406mm', price: 22000, stick: { d: 14.0, len: 406, wood: '히코리', tip: '우드', shape: 'oval' }, sound: '단단하고 또렷하게 튄다', url: 'https://www.thomannmusic.com/pro_mark_tx5aw_fg_classic_5a_fire_grain.htm', since: '2027-03' },
  { id: 'evans-uv2', kind: 'head', brand: 'Evans', name: 'UV2 Coated', no: 'B14UV2', sizes: { 10: 34000, 12: 36000, 13: 37000, 14: 39000, 16: 43000 }, film: '두 겹 7 + 7mil, UV 코팅', ply: 2, coat: '코팅', sound: '따뜻하고 브러시가 잘 긁힌다', url: 'https://www.thomannmusic.com/evans_14_uv2_coated_tom_snare.htm', tone: { body: 2, len: .4 }, since: '2027-03' },
  { id: 'pearl-newyorker', kind: 'cowbell', brand: 'Pearl', name: 'New Yorker Cha Cha Bell', no: 'BCM-5NY', size: '5″', price: 61000, alloy: '강철', sound: '차차 벨치고 낮고 또렷하다', url: 'https://www.thomannmusic.com/pearl_bcm5ny_cha_cha_low.htm', tone: { rate: 1.08 }, since: '2027-03' },
  // 4월
  { id: 'noble-walnut', kind: 'snare', brand: 'Noble & Cooley', name: 'Solid Shell Classic Walnut', size: '14″ × 7″', price: dollars(1289), shell: '월넛 1겹 통 6.4mm', hoop: '2.3mm 트리플 플랜지, 황동 도금', lugs: 10, sound: '크고 따뜻하며 마른 저음이 깊다', finishes: [f('matteblack', 'Matte Black', '#1d1c1c')], url: 'https://www.noblecooley.com/solid-shell-classics', tone: { rate: .93, bright: -2, body: 4 }, since: '2027-04' },
  { id: 'meinl-cc-hat', kind: 'hihat', brand: 'Meinl', name: 'Classics Custom Brilliant Medium Hihat', no: 'CC14MH-B', size: '14″', price: 430000, alloy: 'B12', weight: '미디엄', surface: 'Brilliant', sound: '밝고 바삭하며 칙 소리가 단단하다', url: 'https://meinlcymbals.com/en/products/cc14mh-b-m3636.html', tone: { rate: 1.04, bright: 3 }, since: '2027-04' },
  { id: 'meinl-cc-crash', kind: 'crash', brand: 'Meinl', name: 'Classics Custom Brilliant Medium Crash', no: 'CC16MC-B', size: '16″', price: 295000, alloy: 'B12', weight: '미디엄', surface: 'Brilliant', sound: '넓게 퍼지고 따뜻하게 사라진다', url: 'https://meinlcymbals.com/en/products/cc16mc-b-m3644.html', tone: { rate: 1.06, bright: 4 }, since: '2027-04' },
  { id: 'meinl-byz-trash', kind: 'crash', brand: 'Meinl', name: 'Byzance Brilliant Trash Crash', no: 'B18TRC-B', size: '18″', price: 704000, alloy: 'B20', weight: '씬', surface: 'Brilliant', sound: '밝게 부서지고 빨리 사라진다', url: 'https://meinlcymbals.com/en/products/b18trc-b-m19063.html', tone: { rate: 1, bright: 4, body: -6, len: 1.4 }, since: '2027-04' },
  { id: 'pdp-alu', kind: 'snare', brand: 'PDP', name: 'Concept Aluminum', no: 'PDSN0514NBAC', size: '14″ × 5″', price: dollars(249.99), shell: '알루미늄 1.2mm, 두 줄 비드', lugs: 8, sound: '둥글게 때리고 마르게 끝난다', finishes: [f('brushed', 'Brushed Aluminum', '#a9abae')], url: 'https://www.pacificdrums.com/products/pdsn0514nbac-concept-brushed-alum-snare-5x14/', tone: { rate: 1.05, bright: 3, body: -1, len: .3 }, since: '2027-04' },
  { id: 'aquarian-response2', kind: 'head', brand: 'Aquarian', name: 'Response 2 Clear', no: 'RSP2-12', sizes: { 10: 34800, 12: 37800, 13: 40800, 14: 40800, 16: 49800 }, film: '두 겹 7 + 7mil, 클리어', ply: 2, coat: '클리어', sound: '어택이 두툼하고 따뜻하게 뻗는다', url: 'https://bigbangdist.com/product/aquarian-drumheads-response-2-clear-drum-head/', tone: { bright: 1, body: 2, len: .4 }, since: '2027-04' },
  { id: 'tycoon-hammered', kind: 'cowbell', brand: 'Tycoon', name: 'Hand Hammered Cowbell', no: 'TWH-50', size: '5″', price: 50000, alloy: '강철, 손 망치질', sound: '배음이 부드럽게 흩어진다', url: 'https://tycoonpercussion.com/product/hand-hammered-mountable-cowbells-2/', tone: { rate: 1.15, bright: -1 }, since: '2027-04' },
  { id: 'tama-oak-5a', kind: 'stick', brand: 'TAMA', name: '5A-F Oak Japanese Fire', no: '5A-F', size: '14mm × 406mm', price: dollars(10.6), stick: { d: 14.0, len: 406, wood: '오크', tip: '우드', shape: 'teardrop' }, sound: '묵직하고 단단하게 때린다', url: 'https://www.thomannmusic.com/tama_5a_f_oak_japanese_fire_nt.htm', since: '2027-04' },
  // 5월
  { id: 'ludwig-rawcopper', kind: 'snare', brand: 'Ludwig', name: 'Raw Copper Phonic', no: 'LC661T', size: '14″ × 5″', price: dollars(1033), shell: '구리 1.2mm, 이음매 없음', hoop: '2.3mm 트리플 플랜지', lugs: 10, sound: '어택이 모이고 저음이 어둡다', finishes: [f('copper', 'Raw Copper', '#a8603a')], url: 'https://www.ludwig-drums.com/en-us/ludwig/products/snare-drums/copper-phonic', tone: { rate: .98, bright: -1, body: 3 }, since: '2027-05' },
  { id: 'meinl-dark-ride', kind: 'ride', brand: 'Meinl', name: 'Byzance Dark Ride', no: 'B20DAR', size: '20″', price: 960000, alloy: 'B20', weight: '미디엄 헤비', surface: 'Dark', sound: '흙처럼 어둡고 핑이 분명하다', url: 'https://meinlcymbals.com/en/products/b20dar-m3812.html', tone: { rate: .92, bright: -4, len: 2 }, since: '2027-05' },
  { id: 'meinl-byz-splash', kind: 'splash', brand: 'Meinl', name: 'Byzance Traditional Splash', no: 'B10S', size: '10″', price: 340000, alloy: 'B20', weight: '씬', surface: 'Traditional', sound: '따뜻하게 툭 터진다', url: 'https://meinlcymbals.com/en/products/b10s-m3984.html', tone: { rate: 1.55, bright: 1, len: .65 }, since: '2027-05' },
  { id: 'meinl-hcs-trash', kind: 'crash', brand: 'Meinl', name: 'HCS Trash Crash', no: 'HCS16TRC', size: '16″', price: 135000, alloy: 'MS63 황동', weight: '씬', surface: 'Traditional', sound: '거칠게 철썩 끊긴다', url: 'https://meinlcymbals.com/en/products/hcs16trc-m3471.html', tone: { rate: 1.12, bright: 1, body: -7, len: .9 }, since: '2027-05' },
  { id: 'ludwig-stainless-tom', kind: 'tom', brand: 'Ludwig', name: 'Stainless Steel', no: 'LT893SXXSSWCR', size: '13″ × 9″', price: dollars(649), shell: '스테인리스 스틸 1mm', sound: '밝고 크게 뻗는다', finishes: [f('stainless', 'Stainless Steel', '#c9ccd0')], url: 'https://www.ludwig-drums.com/en-us/ludwig/products/drumkits/stainless-steel', tone: { rate: 1, bright: 4, body: 1 }, since: '2027-05' },
  { id: 'tama-performer-floor', kind: 'floor', brand: 'TAMA', name: 'Starclassic Performer', no: 'MBSF14D', size: '14″ × 14″', price: dollars(563.99), shell: '버치·메이플 6겹 6mm', hoop: '다이캐스트', sound: '따뜻한 가운데에 끝이 또렷하다', finishes: [f('steelblue', 'Molten Steel Blue Burst', '#2f5256')], url: 'https://www.tama.com/usa/products/drum_kits/starclassic_performer_drumkit.html', tone: { rate: 1.06, bright: 2, body: 2 }, since: '2027-05' },
  { id: 'evans-reso7', kind: 'head', side: 'tom', brand: 'Evans', name: 'Reso 7 Coated', no: 'B14RES7', sizes: { 10: dollars(24.3), 12: dollars(24.3), 13: dollars(26), 14: dollars(26), 16: dollars(30) }, film: '한 겹 7mil, 코팅', loss: 1.1, sound: '울림이 짧고 둥글게 모인다', url: 'https://www.thomannmusic.com/evans_14_reso_7_coated.htm', since: '2027-05' },
  { id: 'meinl-sb101', kind: 'stick', brand: 'Meinl', name: 'Stick & Brush Standard 5A', no: 'SB101', size: '14.4mm × 406mm', price: 21000, stick: { d: 14.4, len: 406, wood: '히코리', tip: '우드', shape: 'acorn' }, sound: '단단하고 고르다', url: 'https://www.meinlshop.de/en/MEINL-Stick-Brush-Standard-5A-Drumstick-SB101/SB101', since: '2027-05' },
  // 6월
  { id: 'rogers-dynasonic', kind: 'snare', brand: 'Rogers', name: 'Dyna-Sonic', size: '14″ × 6.5″', price: dollars(888), shell: '메이플·포플러 5겹, 보강 링', hoop: '1.6mm 트리플 플랜지', lugs: 10, sound: '줄 소리가 섬세하고 또렷하다', finishes: [f('bdp', 'Black Diamond Pearl', '#2b2e33')], url: 'https://www.thomannmusic.com/rogers_14_x65_dyna_sonic_mod.37_bp.htm', tone: { rate: .99, bright: 2, body: 2 }, since: '2027-06' },
  { id: 'meinl-pa-hat', kind: 'hihat', brand: 'Meinl', name: 'Pure Alloy Medium Hihat', no: 'PA14MH', size: '14″', price: 740000, alloy: 'Pure Alloy', weight: '미디엄', surface: 'Traditional', sound: '반짝이면서 또렷하다', url: 'https://meinlcymbals.com/en/products/pa14mh-m3715.html', tone: { rate: 1.04, bright: -1 }, since: '2027-06' },
  { id: 'meinl-pa-china', kind: 'china', brand: 'Meinl', name: 'Pure Alloy China', no: 'PA18CH', size: '18″', price: 350000, alloy: 'Pure Alloy', weight: '미디엄', surface: 'Traditional', sound: '반짝이며 거칠게 뚫고 나온다', url: 'https://meinlcymbals.com/en/products/pa18ch-m3713.html', tone: { rate: 1.06, bright: 3, body: -7, len: 1.1 }, since: '2027-06' },
  { id: 'meinl-hcs-splash', kind: 'splash', brand: 'Meinl', name: 'HCS Splash', no: 'HCS10S', size: '10″', price: 53000, alloy: 'MS63 황동', weight: '씬', surface: 'Traditional', sound: '밝게 바로 터진다', url: 'https://meinlcymbals.com/en/products/hcs10s-m3469.html', tone: { rate: 1.45, bright: -1, len: .55 }, since: '2027-06' },
  { id: 'canopus-yaiba', kind: 'snare', brand: 'Canopus', name: 'Yaiba II Maple', no: 'JSM-1465', size: '14″ × 6.5″', price: dollars(538.7), shell: '메이플 6겹', hoop: '2.3mm Power Hoop', lugs: 8, sound: '따뜻하고 고르게 울린다', finishes: [f('indigo', 'Indigo Matt', '#1f2d55')], url: 'https://canopusdrums.com/en/product/yaiba-ii-maple-snaredrum/', tone: { rate: .98, body: 2 }, since: '2027-06' },
  { id: 'vongott-v1-kick', kind: 'kick', brand: 'VonGott', name: 'V1 Essence', size: '18″ × 14″', price: 440000, shell: '포플러', hoop: '우드 후프', sound: '부드럽고 짧게 울린다', finishes: [f('midnight', 'Midnight Blue', '#1d4a80')], url: 'https://drumkorea.com/product/detail.html?product_no=58174', tone: { rate: 1.2, body: 1, len: .45 }, since: '2027-06' },
  { id: 'evans-reverse-dot', kind: 'head', brand: 'Evans', name: 'Power Center Reverse Dot', no: 'B14G1RD', sizes: { 14: 36000 }, film: '한 겹 10mil + 아래 도트 5mil, 코팅', ply: 1, coat: '코팅', sound: '배음이 정돈되고 단단하다', url: 'https://www.zzounds.com/item--EVNBG1RD', tone: { bright: -1, body: 2, len: .35 }, since: '2027-06' },
  { id: 'remo-p3-coated', kind: 'head', brand: 'Remo', name: 'Powerstroke P3 Coated', no: 'P3-0114-BP', sizes: { 14: 38000 }, film: '한 겹 10mil + 안쪽 링 3mil, 코팅', ply: 1, coat: '코팅', sound: '중저음이 모이고 어택이 은은하다', url: 'https://remo.com/partnumber/p3-0114-bp', tone: { bright: -1, body: 3, len: .3 }, since: '2027-06' },
];

export const product = id => PRODUCTS.find(p => p.id === id) ?? MADE.get(id) ?? null;
/** 놀이방에서 만든 악기도 상품처럼 부른다. 값, 사진, 주소는 없다. */
const MADE = new Map();
export function setMade(list) { MADE.clear(); for (const m of list) MADE.set(`made:${m.id}`, { id: `made:${m.id}`, kind: m.kind, brand: '직접 만든', name: { splash: '스플래시', crash: '크래시', ride: '라이드', snare: '스네어', tom: '탐', floor: '플로어탐' }[m.kind], size: m.depth ? `${m.inch}″ × ${+(m.depth / .0254).toFixed(1)}″` : `${m.inch}″`, alloy: m.note || undefined, made: m }); }
export const finishOf = (p, id) => p.finishes?.find(x => x.id === id) ?? p.finishes?.[0] ?? null;
/** 북의 지름(인치) */
export const inches = p => parseFloat(p.size);
export const sizesOf = p => Object.keys(p.sizes ?? {}).map(Number);
/** 헤드가 끼워지는 두 자리. 베이스 드럼의 앞 헤드에는 이름이 인쇄되어 있어 갈아 끼우지 않는다. */
export const SIDES = [['top', '상피'], ['bottom', '하피']];
export const hasBottom = d => ['snare', 'tom', 'floor'].includes(d.kind);
/** 이 헤드가 북 d의 그 자리에 쓰는 것인가. 크기는 보지 않는다. 헤드의 side: 없으면 상피, 'snare' 스네어 하피, 'tom' 톰 하피, 'both' 상피와 톰 하피 */
const meantFor = (p, d, side) => p.kind === 'head' && isDrum(d) && (side === 'bottom' ? hasBottom(d) && (d.kind === 'snare' ? p.side === 'snare' : ['tom', 'both'].includes(p.side)) : !p.side || p.side === 'both');
export const headFits = (head, drum, side = 'top') => { const p = product(head.id), d = product(drum.id); return meantFor(p, d, side) && head.size === inches(d); };
/** 이 북의 상피(top)나 하피(bottom)로 끼울 수 있는 헤드 */
export const headsFor = (drum, side = 'top') => PRODUCTS.filter(p => meantFor(p, drum, side) && p.sizes[inches(drum)]);
export const sideName = p => ({ snare: '스네어 하피', tom: '톰 하피', both: '상피·하피' })[p.side] ?? '상피';
export const firstChoice = p => ({ id: p.id, finish: p.finishes?.[0].id ?? null, size: p.sizes ? sizesOf(p)[0] : null, head: null, reso: null });
/** 할인하지 않은 값. 함께 끼우는 헤드의 값은 넣지 않는다(shop.js의 costOf). */
export function listPrice({ id, finish, size }) {
  const p = product(id);
  return p.sizes ? p.sizes[size] ?? Object.values(p.sizes)[0] : finishOf(p, finish)?.price ?? p.price;
}
/** 목록에 보이는 값. 크기마다 다르면 가장 싼 값. */
export const fromPrice = p => (p.sizes ? Math.min(...Object.values(p.sizes)) : p.price);
export const isBulky = p => p.kind === 'kick' || p.kind === 'floor'; // 큰 짐은 하루 더 걸린다

export const shopPhoto = (p, finish) => `img/shop/${p.id}${p.finishes ? `-${finishOf(p, finish).id}` : ''}.webp`;
/** 헤드의 겹 */
export const plyOf = p => (p?.film?.startsWith('두 겹') ? 2 : 1);
/** 헤드가 찢어지고 카우벨이 깨질 때까지 맞는 횟수. 하피는 맞지 않으니 닳지 않는다. 이 숫자는 화면 어디에도 적지 않는다. */
export const HEAD_LIFE = 730000, BELL_LIFE = 1300000;
export { toneOf } from './tone.js';

export const specOf = (p, { finish, size } = {}) => [
  ['모델 번호', p.no], ['크기', size ? `${size}″` : p.size ?? sizesOf(p).map(n => `${n}″`).join(', ')], ['색', finishOf(p, finish)?.name],
  ['통', p.shell], ['후프', p.hoop], ['러그', p.lugs && `${p.lugs}개`], ['재료', p.alloy], ['두께', p.weight], ['마감', p.surface], ['자리', p.kind === 'head' && sideName(p)], ['필름', p.film], ['나무', p.stick?.wood], ['팁', p.stick?.tip], ['소리', p.sound],
].filter(x => x[1]);
