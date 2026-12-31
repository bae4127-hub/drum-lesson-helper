// 진열창의 사진과 기획전. 사진은 규격대로 만든 3D 악기를 찍은 것(art/shop-scenes.py)이라, 사진에 나온 것이 모두 있을 때만 건다. 무엇이 있는지는 stock.js가 정한다.
import { isDrum, inches, sizesOf } from './gear.js';
import { SHAPES } from './shapes.js';

export const PLATES = ['hihat', 'crash', 'ride', 'splash', 'china'];
const isPlate = p => PLATES.includes(p.kind), of = (...ids) => p => ids.includes(p.id), is = (...kinds) => p => kinds.includes(p.kind);
const shell = re => p => p.kind === 'snare' && re.test(p.shell ?? ''), bright = p => p.tone?.bright ?? 0, deep = p => parseFloat(p.size?.split('×')[1]) || 0, thick = p => p.stick?.d ?? 99;
const both = (...tests) => p => tests.every(t => t(p));

// ── 사진 ──────────────────────────────────────────────
/** 사진에 나온 상품들. 첫째가 주인공이고, 색이 여럿이면 찍힌 색을 : 뒤에 적는다. !는 어두운 사진이라 글자가 희다는 뜻 */
const SHOTS = {
  beauty: 'ludwig-blackbeauty', acryl: 'pearl-crystal', burl: '!tama-starphonic', lathe: '!agop-trad-dark', edge: '!paiste-2002-se',
  vintage: 'sonor-vintage-kick:pearl sonor-vintage-tom sonor-vintage-floor', set: 'yamaha-stage-kick yamaha-stage-snare yamaha-stage-tom yamaha-stage-floor', walnut: '!gretsch-brooklyn-kick gretsch-brooklyn-tom gretsch-brooklyn-floor',
  dark: '!zildjian-k-const agop-xist-dark-ride meinl-byz-dark', ozone: 'sabian-aax-ozone sabian-ozone-splash', brass: 'yamaha-recording tama-slp-bronze pearl-freefloat', heads: 'evans-hydraulic-blue remo-pinstripe remo-cs',
  copper: '!meinl-copper lp-228 lp-ridge lp-chacha lp-blackbeauty', sticks: '!vicfirth-5a vicfirth-5b vicfirth-2b vater-manhattan-7a promark-oak-5a promark-maple-5a zildjian-5a-dip',
  // 악기 하나
  dw: 'dw-collectors', cob: '!gretsch-cob', persuader: 'mapex-persuader', kompressor: 'sonor-kompressor', sweet: '!zildjian-ksweet-hat', evo: 'sabian-hhx-evo', ice: 'yamaha-live-kick:ice', charcoal: 'tama-starclassic-kick', sand: '!meinl-sand-ride', vongott: '!vongott-kick vongott-floor', ion: '!agop-ion-china',
  // 2027년 1월부터 6월까지, 그달에 들어오는 것
  radio: 'slingerland-kick slingerland-tom slingerland-floor', bigapple: '!meinl-bigapple meinl-jazz-crash meinl-jazz-hat', hammered: '!canopus-bronze', trash: 'meinl-byz-trash', rawcopper: 'ludwig-rawcopper', dyna: 'rogers-dynasonic',
  // 이달의 기획전
  mirror: '!sabian-hhx-evo agop-xist-crash zildjian-acustom-crash', white: 'sonor-aq2-kick sonor-aq2-tom sonor-aq2-floor pearl-decade-tom', jazz: '!agop-trad-dark sonor-aq2-kick gretsch-brooklyn', first: 'meinl-hcs-ride meinl-hcs-crash paiste-101-hat',
  depth: 'mapex-persuader tama-gmaple gretsch-brooklyn ludwig-acrolite tama-slp-bronze', sixties: 'ludwig-maple-kick:oyster ludwig-maple-tom ludwig-supraphonic', hammer: '!zildjian-k-const mapex-persuader',
  ten: 'zildjian-acustom-splash agop-trad-splash paiste-pst7-splash zildjian-kcustom-splash sabian-ozone-splash zildjian-s-splash', blue: 'sonor-vintage-floor:blue sonor-vintage-tom yamaha-live-tom evans-hydraulic-blue', silver: 'ludwig-supraphonic ludwig-acrolite pearl-sensitone yamaha-recording-alu',
  grain: '!yamaha-stage-tom yamaha-tour-tom sonor-vintage-tom yamaha-live-tom gretsch-brooklyn-tom', black: '!mapex-mars-kick mapex-mars-tom mapex-mars-floor', red: '!yamaha-tour-kick:candy yamaha-tour-tom yamaha-tour-floor pearl-crystal',
};
/** id → { id, photo, light, lead, finish, cast } */
export const SCENES = Object.fromEntries(Object.entries(SHOTS).map(([id, text]) => {
  const all = text.replace('!', '').split(' ').map(x => x.split(':'));
  return [id, { id, photo: `img/shop/story-${id}.webp`, light: text[0] === '!', lead: all[0][0], finish: all[0][1] ?? null, cast: all.map(x => x[0]) }];
}));

// ── 언제나 있는 작은 기획전 ───────────────────────────
// 실제 규격, 재료, 음색으로 고른다. note가 함수면 지금 있는 것에서 잰다
const span = (read, unit) => list => { const all = list.map(read), low = Math.min(...all), high = Math.max(...all); return low < high ? `${low}${unit}부터 ${high}${unit}까지` : `${low}${unit}`; };
export const STORIES = [
  { id: 'beauty', title: '블랙 니켈', note: '황동 통에 입힌 검은 도금', pick: shell(/블랙 니켈/) },
  { id: 'vintage', title: '독일산 비치 세트', note: '모서리를 둥글게 깎은 Sonor Vintage', set: ['pearl', 'teak', 'blue'], pick: of('sonor-vintage-kick', 'sonor-vintage-tom', 'sonor-vintage-floor') },
  { id: 'dark', title: '어두운 심벌', note: '낮게 울리고 빨리 사라지는 소리', pick: p => isPlate(p) && bright(p) <= -4 },
  { id: 'acryl', title: '비치는 통', note: '러그를 달지 않은 아크릴 스네어', pick: of('pearl-crystal') },
  { id: 'copper', title: '카우벨', note: span(inches, '인치'), pick: is('cowbell') },
  { id: 'burl', title: '마파 벌', note: '소용돌이 무늬목을 입힌 메이플', pick: p => /mappa/.test(p.finishes?.[0]?.id ?? '') },
  { id: 'ozone', title: '구멍 뚫린 심벌', note: '거칠게 부서지는 짧은 울림', pick: p => isPlate(p) && Boolean(SHAPES[p.id]?.holes) },
  { id: 'set', title: '버치 세트', note: '여운이 짧은 Yamaha Stage Custom', set: ['natural', 'natural', 'natural', 'natural'], pick: of('yamaha-stage-snare', 'yamaha-stage-kick', 'yamaha-stage-tom', 'yamaha-stage-floor') },
  { id: 'lathe', title: '22인치 라이드', note: '넓고 낮은 울림', pick: p => p.kind === 'ride' && inches(p) === 22 },
  { id: 'sticks', title: '스틱', note: span(p => parseFloat(p.size), 'mm'), order: (a, b) => parseFloat(a.size) - parseFloat(b.size), pick: is('stick') },
  { id: 'brass', title: '황동과 청동', note: '금속 통의 열린 울림', pick: shell(/브라스|브론즈/) },
  { id: 'walnut', title: '새틴 월넛 세트', note: '메이플과 포플러의 Gretsch Brooklyn', set: ['walnut', 'walnut', 'walnut'], pick: of('gretsch-brooklyn-kick', 'gretsch-brooklyn-tom', 'gretsch-brooklyn-floor') },
  { id: 'heads', title: '헤드', note: '한 겹의 울림, 두 겹의 어택', pick: is('head') },
  { id: 'edge', title: 'Paiste 2002', note: '아래가 물결 모양인 사운드 엣지', pick: p => /^2002/.test(p.name) },
];

// ── 이달의 기획전 ─────────────────────────────────────
// 한 달에 하나. 무엇이 들어오고 품절되어도 맞도록 상품을 이름이 아니라 규격, 재료, 색, 음색으로 고른다. paint가 있으면 그 색으로 보여 준다
const METAL = /알루미늄|브라스|황동|스틸|강철|구리|코퍼|브론즈|청동/, wooden = p => isDrum(p) && Boolean(p.shell) && !METAL.test(p.shell) && !/아크릴/.test(p.shell);
const rgb = f => [1, 3, 5].map(i => parseInt(f.color.slice(i, i + 2), 16)), wide = c => Math.max(...c) - Math.min(...c), any = test => p => Boolean(p.finishes?.some(test));
const isWhite = f => { const c = rgb(f); return Math.min(...c) > 184 && wide(c) < 46; }, isBlack = f => { const c = rgb(f); return Math.max(...c) < 58 && wide(c) < 20; };
const isRed = f => { const [r, g, b] = rgb(f); return r > 90 && g < r * .36 && b < r * .4; }, isBlue = f => { const [r, , b] = rgb(f); return b > r + 12 && b > 90; };
const PALE = /Natural/i, HONEY = /Amber|Caramel|Mappa/i, DARK = /Teak|Walnut|UZU|Earth/i, grainOf = re => f => re.test(f.name) && (re !== PALE || !/UZU/.test(f.name)) && (re !== HONEY || !/Kona/.test(f.name));
const hammered = p => (SHAPES[p.id]?.hammer ?? 0) >= .34;
const HAND = [
  { id: 'mirror', title: '거울 심벌', note: '브릴리언트로 닦은 표면', text: '브릴리언트는 표면을 거울처럼 닦아 낸 마감입니다. 조명 아래에서 가장 먼저 눈에 들어옵니다.', parts: [
    ['하이햇과 크래시', '첫 타가 밝은 심벌', p => is('hihat', 'crash')(p) && p.surface === 'Brilliant'], ['라이드', '또렷한 핑', p => p.kind === 'ride' && p.surface === 'Brilliant'], ['스플래시와 차이나', '짧고 높은 악센트', p => is('splash', 'china')(p) && p.surface === 'Brilliant']] },
  { id: 'white', title: '하얀 북', note: '화이트 펄과 빈티지 펄', text: '흰 통은 조명의 색을 그대로 받습니다. 펄 랩은 보는 자리마다 무늬가 달라집니다.', parts: [
    ['흰 통', '펄을 입힌 톰과 베이스 드럼', both(wooden, any(isWhite)), isWhite], ['코팅 헤드', '하얀 필름', p => p.kind === 'head' && /코팅/.test(p.film) && !/파랑/.test(p.film)]] },
  { id: 'jazz', title: '재즈 편성', note: '작은 베이스 드럼과 어두운 심벌', text: '작은 베이스 드럼은 높고 둥글게 울립니다. 어두운 심벌은 낮게 깔렸다가 먼저 사라져 다른 악기의 자리를 비워 둡니다.', parts: [
    ['베이스 드럼', '20인치까지', p => p.kind === 'kick' && inches(p) <= 20], ['심벌', '낮고 어두운 소리', p => is('ride', 'hihat', 'crash')(p) && bright(p) <= -4], ['스틱', '가볍고 작은 팁', p => p.kind === 'stick' && (thick(p) < 14 || p.stick.wood === '메이플')], ['헤드', '한 겹 코팅과 파이버스킨', p => p.kind === 'head' && /^한 겹 10mil(, 코팅| \+ 섬유)/.test(p.film)]] },
  { id: 'first', title: '첫 심벌', note: 'MS63 황동 심벌', text: '황동은 청동보다 값이 낮고 소리가 따뜻합니다. 하이햇, 크래시, 라이드를 한 번에 갖추기 좋습니다.', parts: [
    ['황동 심벌', '따뜻하고 짧은 울림', p => isPlate(p) && /황동/.test(p.alloy ?? '')], ['5A 스틱', '가장 많이 쓰는 굵기', p => p.kind === 'stick' && /\b5A/.test(`${p.name} ${p.no}`)]] },
  { id: 'depth', title: '스네어의 깊이', note: span(deep, '인치'), order: (a, b) => deep(a) - deep(b), text: '얕은 통은 빠르게 반응하고, 깊은 통은 낮고 묵직하게 울립니다. 얕은 것부터 차례로 놓았습니다.', parts: [
    ['5인치까지', '빠른 반응', p => p.kind === 'snare' && deep(p) <= 5], ['5.5인치', '가장 흔한 깊이', p => p.kind === 'snare' && deep(p) > 5 && deep(p) < 6], ['6인치부터', '묵직한 저음', p => p.kind === 'snare' && deep(p) >= 6]] },
  { id: 'sixties', title: '1960년대의 무늬', note: '오이스터 랩과 크롬', text: '검은 오이스터 랩은 1960년대 드럼에서 보던 무늬입니다. 크롬을 입힌 금속 스네어와 함께 놓았습니다.', parts: [
    ['랩', '오이스터, 펄, 스파클', both(wooden, any(f => /Oyster|Vintage Pearl|Sparkle/.test(f.name))), f => /Oyster|Vintage Pearl|Sparkle/.test(f.name)], ['금속 스네어', '크롬과 알루미늄', p => p.kind === 'snare' && p.brand === 'Ludwig' || shell(/크롬/)(p)], ['헤드', '한 겹 코팅과 파이버스킨', p => p.kind === 'head' && /^한 겹 10mil(, 코팅| \+ 섬유)/.test(p.film)]] },
  { id: 'hammer', title: '망치 자국', note: '두드려서 다듬은 울림', text: '망치 자국은 울림을 잘게 나눕니다. 밝은 배음이 가라앉고 소리가 어두워집니다.', parts: [
    ['라이드', '깊은 자국', p => p.kind === 'ride' && hammered(p)], ['하이햇과 크래시', '어둡고 두툼한 소리', p => is('hihat', 'crash')(p) && hammered(p)], ['통과 카우벨', '두드린 금속', p => /해머/.test(p.shell ?? '') || /Hammered/.test(p.name)], ['작은 심벌', '짧고 어두운 악센트', p => is('splash', 'china')(p) && hammered(p)]] },
  { id: 'ten', title: '10인치', note: '스플래시와 작은 톰', text: '지름이 작을수록 음이 높고 빨리 사라집니다. 필인의 첫 소리와 끝 소리에 어울리는 크기입니다.', parts: [
    ['스플래시', '짧게 튀는 소리', p => p.kind === 'splash'], ['10인치 톰', '높은 음', p => p.kind === 'tom' && inches(p) <= 10], ['10인치 헤드', '작은 톰에 맞는 크기', p => p.kind === 'head' && sizesOf(p).includes(10), null, 10]] },
  { id: 'blue', title: '파란 북', note: '캘리포니아 블루와 아이스 선버스트', text: '파랑은 조명에 따라 회색이 되기도 하고 초록이 되기도 합니다. 오일을 넣은 파란 헤드도 함께 놓았습니다.', parts: [
    ['통', '푸른 펄과 선버스트', both(isDrum, any(isBlue)), isBlue], ['헤드', '필름 사이의 오일', p => p.kind === 'head' && /Blue|파랑/.test(`${p.name} ${p.film}`)], ['스틱', '담가서 입힌 색', p => p.kind === 'stick' && any(isBlue)(p), isBlue]] },
  { id: 'silver', title: '은빛 스네어', note: '알루미늄, 스틸, 크롬', text: '알루미늄은 마르고 또렷하게, 스틸은 밝고 크게, 크롬을 입힌 황동은 바삭하게 울립니다.', parts: [
    ['알루미늄', '마르고 또렷한 소리', shell(/알루미늄/)], ['스틸과 크롬', '밝고 크게 뻗는 소리', p => shell(/스틸|크롬/)(p) && !/알루미늄/.test(p.shell)], ['헤드', '짧고 마르게', p => p.kind === 'head' && Boolean(p.sizes[14]) && (p.tone?.len ?? 1) <= .3, null, 14]] },
  { id: 'grain', title: '나뭇결', note: '버치에서 월넛까지', text: '나무마다 결과 색이 다르고, 소리도 다릅니다. 밝은 나무에서 어두운 나무 차례로 놓았습니다.', parts: [
    ['밝은 결', '버치와 메이플', both(wooden, any(grainOf(PALE))), grainOf(PALE)], ['꿀빛 결', '앰버, 캐러멜, 마파 벌', both(wooden, any(grainOf(HONEY))), grainOf(HONEY)], ['어두운 결', '티크, 월넛, 오크', both(wooden, any(grainOf(DARK))), grainOf(DARK)]] },
  { id: 'black', title: '검은 북', note: '래커, 새틴, 블랙 니켈', text: '검은 통은 색 대신 빛을 보여 줍니다. 래커는 선명하게, 새틴은 흐리게, 니켈은 거울처럼 비칩니다.', parts: [
    ['통', '래커와 새틴', both(wooden, any(isBlack)), isBlack], ['블랙 니켈', '황동 위의 검은 도금', shell(/블랙 니켈/)], ['카우벨과 스틱', '작은 검정', p => p.kind === 'cowbell' && p.brand === 'LP' && bright(p) < 2 || p.kind === 'stick' && any(isBlack)(p), isBlack]] },
  { id: 'red', title: '붉은 북', note: '크랜베리, 캔디 애플, 루비', text: '같은 빨강이라도 래커는 깊게, 새틴은 부드럽게, 아크릴은 투명하게 보입니다.', parts: [
    ['톰과 베이스 드럼', '결이 비치는 빨강', p => is('kick', 'tom', 'floor')(p) && any(isRed)(p), isRed], ['스네어', '래커와 아크릴', p => p.kind === 'snare' && any(isRed)(p), isRed]] },
].map(t => ({ ...t, near: `img/shop/story-${t.id}2.webp` })); // near는 같은 자리를 가까이서 찍은 사진
for (const [n, t] of HAND.entries()) SCENES[t.id].from = n; // 기획전의 사진은 그달이 되기 전에는 어디에도 걸지 않는다
/** 상품이 많은 브랜드는 그 이름으로 한 달을 연다: [사진, 두 줄 글] */
const MAKERS = {
  Zildjian: ['sweet', 'A는 밝고 K는 어둡습니다. S와 A Custom은 그보다 더 반짝입니다.'], Yamaha: ['ice', '버치, 메이플, 오크를 저마다 다른 두께로 붙입니다. 금속 스네어는 Recording Custom입니다.'], Meinl: ['sand', '황동 HCS부터 깎지 않은 Byzance까지, 표면이 소리만큼 다릅니다.'],
  Sonor: ['vintage', 'Vintage는 비치로, AQ2는 메이플로 만듭니다. 모서리를 깎은 모양도 서로 다릅니다.'], Sabian: ['evo', 'AAX는 밝게, HHX는 어둡게 울립니다. O-Zone은 통째로 구멍을 뚫어 거칠게 부서집니다.'], TAMA: ['charcoal', 'Starclassic은 버치와 월넛을 겹치고, Starphonic은 메이플에 무늬목을 입힙니다.'],
  'Istanbul Agop': ['ion', 'Traditional은 두드린 자국을 남기고, Xist Brilliant는 거울처럼 닦습니다.'], Ludwig: ['beauty', '크롬, 블랙 니켈, 오이스터 랩. 오래 바뀌지 않은 모양입니다.'], Paiste: ['edge', '2002는 밝고 힘 있게, PST 7은 따뜻하고 가볍게 울립니다.'],
};
const WAY = [['스네어', ['snare']], ['드럼', ['kick', 'tom', 'floor']], ['하이햇', ['hihat']], ['크래시', ['crash']], ['라이드', ['ride']], ['스플래시와 차이나', ['splash', 'china']], ['헤드', ['head']], ['스틱', ['stick']], ['카우벨', ['cowbell']]];
const maker = ([brand, [shot, text]]) => ({ id: shot, title: brand, note: null, text, parts: WAY.map(([name, kinds]) => [name, null, p => p.brand === brand && kinds.includes(p.kind)]) });
const LATER = Object.entries(MAKERS).flatMap((m, i) => [maker(m), HAND[(i * 2 + 1) % HAND.length]]).concat(HAND.filter((_, i) => ![...Array(9).keys()].some(k => (k * 2 + 1) % HAND.length === i)));
/** n번째 달(0은 2026년 12월)의 기획전. 손으로 쓴 열세 달이 지나면 브랜드 기획전과 번갈아 다시 돈다 */
export const themeOf = n => (n < HAND.length ? HAND[n] : LATER[(n - HAND.length) % LATER.length]);
