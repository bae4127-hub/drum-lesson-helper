// 악기점의 진열: 종류, 기획전, 거르기, 찾기, 견주기, 값표에 적을 말. 화면은 ui/shop.js가 그린다.
import { PRODUCTS, KINDS, product, kindName, isDrum, inches, sizesOf, headsFor, specOf, fromPrice, listPrice } from './gear.js';
import { SHAPES } from './shapes.js';
import { won } from './game.js';
import { saleOf, costOf, mondayOf } from './shop.js';
import { dayKey, addDays, weekday, daysBetween, WEEKDAYS } from './time.js';

// ── 종류 ──────────────────────────────────────────────
const CYMBALS = ['hihat', 'crash', 'ride', 'splash', 'china'], isPlate = p => CYMBALS.includes(p.kind);
const FACE = { snare: 'ludwig-supraphonic', kick: 'yamaha-stage-kick', tom: 'sonor-vintage-tom', floor: 'gretsch-brooklyn-floor', hihat: 'zildjian-newbeat', crash: 'zildjian-kconst-crash', ride: 'agop-trad-dark', splash: 'sabian-ozone-splash', china: 'agop-ion-china', cowbell: 'lp-228', head: 'remo-ambassador', stick: 'vicfirth-5a' };
/** 물건이 있는 종류와, 그 종류를 대신해 보이는 얼굴 */
export const SHELVES = KINDS.map(k => ({ ...k, list: PRODUCTS.filter(p => p.kind === k.id) })).filter(k => k.list.length).map(k => ({ ...k, face: product(FACE[k.id]) ?? k.list[0] }));
export const shelfOf = id => SHELVES.find(k => k.id === id) ?? SHELVES[0];

// ── 기획전 ────────────────────────────────────────────
// 실제 규격, 재료, 음색으로 고른다. 사진(img/shop/story-*.webp)은 규격대로 만든 3D 악기를 찍은 것이고, light는 어두운 사진이라 글자가 흰 것
const of = (...ids) => p => ids.includes(p.id), shellIs = re => p => p.kind === 'snare' && re.test(p.shell ?? '');
const STORIES = [
  { id: 'beauty', title: '블랙 니켈', note: '황동 통에 입힌 검은 도금', lead: 'ludwig-blackbeauty', pick: shellIs(/블랙 니켈/) },
  { id: 'vintage', title: '독일산 비치 세트', note: '모서리를 둥글게 깎은 Sonor Vintage', lead: 'sonor-vintage-kick', set: ['pearl', 'teak', 'blue'], pick: of('sonor-vintage-kick', 'sonor-vintage-tom', 'sonor-vintage-floor') },
  { id: 'dark', title: '어두운 심벌', note: '낮게 울리고 빨리 사라지는 소리', lead: 'zildjian-k-const', light: true, pick: p => isPlate(p) && (p.tone?.bright ?? 0) <= -4 },
  { id: 'acryl', title: '비치는 통', note: '러그를 달지 않은 아크릴 스네어', lead: 'pearl-crystal', pick: of('pearl-crystal') },
  { id: 'copper', title: '카우벨', note: '4.75인치부터 6.25인치까지', lead: 'meinl-copper', light: true, pick: p => p.kind === 'cowbell' },
  { id: 'burl', title: '마파 벌', note: '소용돌이 무늬목을 입힌 메이플', lead: 'tama-starphonic', light: true, pick: p => /mappa/.test(p.finishes?.[0]?.id ?? '') },
  { id: 'ozone', title: '구멍 뚫린 심벌', note: '거칠게 부서지는 짧은 울림', lead: 'sabian-aax-ozone', pick: p => isPlate(p) && Boolean(SHAPES[p.id]?.holes) },
  { id: 'set', title: '버치 세트', note: '여운이 짧은 Yamaha Stage Custom', lead: 'yamaha-stage-kick', set: ['natural', 'natural', 'natural', 'natural'], pick: of('yamaha-stage-snare', 'yamaha-stage-kick', 'yamaha-stage-tom', 'yamaha-stage-floor') },
  { id: 'lathe', title: '22인치 라이드', note: '악기점에서 가장 큰 심벌', lead: 'agop-trad-dark', light: true, pick: p => p.kind === 'ride' && inches(p) === 22 },
  { id: 'sticks', title: '스틱', note: '13.7mm부터 16mm까지', lead: 'vicfirth-5a', light: true, order: (a, b) => parseFloat(a.size) - parseFloat(b.size), pick: p => p.kind === 'stick' },
  { id: 'brass', title: '황동과 청동', note: '금속 통의 열린 울림', lead: 'yamaha-recording', pick: shellIs(/브라스|브론즈/) },
  { id: 'walnut', title: '새틴 월넛 세트', note: '메이플과 포플러의 Gretsch Brooklyn', lead: 'gretsch-brooklyn-kick', light: true, set: ['walnut', 'walnut', 'walnut'], pick: of('gretsch-brooklyn-kick', 'gretsch-brooklyn-tom', 'gretsch-brooklyn-floor') },
  { id: 'heads', title: '헤드', note: '한 겹의 울림, 두 겹의 어택', lead: 'evans-hydraulic-blue', pick: p => p.kind === 'head' },
  { id: 'edge', title: 'Paiste 2002', note: '아래가 물결 모양인 사운드 엣지', lead: 'paiste-2002-se', light: true, pick: p => /^2002/.test(p.name) },
];
/** 기획전 하나: 고른 것들과, 세트면 함께 살 때의 줄(색까지) */
export function storyOf(id) {
  const story = STORIES.find(x => x.id === id);
  if (!story) return null;
  const { pick, order = (a, b) => (a.id === story.lead ? -1 : b.id === story.lead ? 1 : priceOf(b).price - priceOf(a).price), set, ...rest } = story, list = PRODUCTS.filter(pick).sort(set ? undefined : order);
  return { ...rest, light: Boolean(story.light), lead: product(story.lead), photo: `img/shop/story-${id}.webp`, list, set: set ? list.map((p, i) => ({ id: p.id, finish: p.finishes?.find(f => f.id === set[i])?.id ?? p.finishes?.[0]?.id ?? null, size: null, head: null })) : null };
}
/** 오늘의 차례. 날마다 다른 것이 앞에 선다. */
export function storiesOf(now = Date.now()) {
  const day = daysBetween('2026-12-31', dayKey(now)) - 1, n = STORIES.length;
  return STORIES.map((_, i) => storyOf(STORIES[(((day + i) % n) + n) % n].id));
}
export const storyWith = id => STORIES.find(x => x.lead === id)?.id ?? null;

// ── 상품에서 읽는 것 ──────────────────────────────────
const METAL = /알루미늄|브라스|황동|스틸|강철|구리|코퍼|브론즈|청동/;
const shellOf = p => p.shellType ?? (!p.shell ? null : METAL.test(p.shell) ? '금속' : /아크릴/.test(p.shell) ? '아크릴' : '나무');
const plyOf = p => (p.ply ? ['한 겹', '두 겹'][p.ply - 1] : p.film?.match(/^[한두] 겹/)?.[0]);
const coatOf = p => p.coat ?? p.film?.match(/코팅|클리어/)?.[0];
const gradeOf = p => `${p.name} ${p.no ?? ''}`.match(/\b\d[ABS]\b/)?.[0];
/** 값표의 규격 한 줄 */
export function tagOf(p, only = null) {
  const sizes = p.sizes && (only ? [only] : sizesOf(p)), size = !sizes ? p.size : sizes.length > 1 ? `${Math.min(...sizes)}–${Math.max(...sizes)}″` : `${sizes[0]}″`;
  if (p.kind === 'stick') return [gradeOf(p) ?? size, p.stick?.wood].filter(Boolean).join(' · ');
  return [size, p.kind === 'head' ? [plyOf(p), coatOf(p)].filter(Boolean).join(' ') : p.alloy ?? p.shell?.split(/\s\d/)[0]].filter(Boolean).join(' · ');
}
/** 진열할 때의 크기 비율. 한 줄에 놓인 것 가운데 가장 큰 것이 1 */
const breadth = p => (p.sizes ? Math.max(...sizesOf(p)) : p.kind === 'stick' ? 1 : inches(p)) || 1;
export function scaleIn(list) {
  const most = {}, group = p => (['head', 'stick', 'cowbell'].includes(p.kind) ? p.kind : 'floor');
  for (const p of list) most[group(p)] = Math.max(most[group(p)] ?? 0, breadth(p));
  return p => Math.max(.55, breadth(p) / most[group(p)]);
}

// ── 값 ────────────────────────────────────────────────
/** 목록의 값: 크기나 색마다 다르면 가장 싼 것 */
export function priceOf(p, now = Date.now()) {
  const lines = p.sizes ? sizesOf(p).map(size => ({ id: p.id, size })) : (p.finishes ?? [{ id: null }]).map(f => ({ id: p.id, finish: f.id }));
  const all = lines.map(x => costOf(x, now)).sort((a, b) => a.price - b.price);
  return { ...all[0], from: all.at(-1).price > all[0].price };
}
/** 보여 줄 할인율. 할인하지 않는 헤드를 함께 끼우면 합친 값에 맞춘다. */
export const cutOf = c => (c.was > c.price ? (c.headPrice ? Math.round((1 - c.price / c.was) * 100) : c.off) : 0);
export const onSale = now => [...saleOf(now).keys()].map(product);
/** 할인하는 한 주. 남은 시간은 세지 않는다 */
export function saleWeek(now = Date.now()) {
  const from = mondayOf(dayKey(now)), to = addDays(from, 6), text = (day, month = true) => { const [, m, d] = day.split('-').map(Number); return `${month ? `${m}월 ` : ''}${d}일(${WEEKDAYS[weekday(day)]})`; };
  return `${text(from)}–${text(to, from.slice(0, 7) !== to.slice(0, 7))}`;
}
/** 들어온 지 두 주가 안 된 것. 한꺼번에 많이 들어온 때에는 붙여도 가려지지 않으니 붙이지 않는다. */
export function isNew(p, now = Date.now()) {
  const young = x => x.added && daysBetween(x.added, dayKey(now)) <= 14 && x.added <= dayKey(now);
  return Boolean(young(p)) && PRODUCTS.filter(young).length <= PRODUCTS.length / 5;
}
export const SORTS = {
  low: ['낮은 가격순', (a, b) => priceOf(a).price - priceOf(b).price], high: ['높은 가격순', (a, b) => priceOf(b).price - priceOf(a).price],
};

// ── 거르기 ────────────────────────────────────────────
const FACETS = {
  size: ['지름', p => (p.sizes ? sizesOf(p).map(n => `${n}″`) : [`${inches(p)}″`])], depth: ['깊이', p => [p.size?.split('×')[1]?.trim()]],
  shell: ['통', p => [shellOf(p)]], surface: ['표면', p => [p.surface]], brand: ['브랜드', p => [p.brand]], ply: ['겹', p => [plyOf(p)]], coat: ['표면', p => [coatOf(p)]],
  grade: ['굵기', p => [gradeOf(p)]], wood: ['나무', p => [p.stick?.wood]], tip: ['팁', p => [p.stick?.tip]],
};
const DRUM = ['size', 'brand'], PLATE = ['size', 'surface', 'brand'];
const ASK = { snare: ['shell', 'size', 'depth'], kick: DRUM, tom: DRUM, floor: DRUM, ...Object.fromEntries(CYMBALS.map(k => [k, PLATE])), head: ['size', 'ply', 'coat'], stick: ['grade', 'wood', 'tip'], cowbell: [] };
const passes = (p, only, skip) => Object.entries(only).every(([key, picked]) => key === skip || !picked.length || FACETS[key][1](p).some(v => picked.includes(v)));
export const sift = (list, only = {}) => list.filter(p => passes(p, only));
/** 물어볼 것(많아야 셋). 답이 하나뿐인 것은 묻지 않는다. n은 고르면 남는 수 */
export function facetsOf(list, only = {}) {
  const asks = [...new Set(list.map(p => ASK[p.kind]?.join()))], keys = asks.length === 1 ? ASK[list[0].kind] ?? [] : ['brand'];
  return keys.map(key => {
    const [name, read] = FACETS[key], rest = list.filter(p => passes(p, only, key)), values = [...new Set(list.flatMap(read).filter(Boolean))].sort((a, b) => (parseFloat(a) - parseFloat(b)) || a.localeCompare(b, 'ko'));
    return { key, name, values: values.map(id => ({ id, n: rest.filter(p => read(p).includes(id)).length })) };
  }).filter(f => f.values.length > 1);
}

// ── 브랜드 ────────────────────────────────────────────
export const brands = () => [...new Set(PRODUCTS.map(p => p.brand))].sort((a, b) => a.localeCompare(b, 'en')).map(name => ({ name, n: PRODUCTS.filter(p => p.brand === name).length }));
/** 종류별로 묶은 목록: [[종류 이름, 상품들], …] */
export const byKind = list => KINDS.map(k => [k.name, list.filter(p => p.kind === k.id)]).filter(x => x[1].length);

// ── 찾기 ──────────────────────────────────────────────
const SAY = { Yamaha: '야마하', Pearl: '펄', Ludwig: '루딕 러드윅', Gretsch: '그레치', TAMA: '타마', Sonor: '소노', DW: '디더블유', Mapex: '마펙스', Zildjian: '질전 질젼 질리안', Sabian: '사비안 세이비안', Paiste: '파이스테', Meinl: '마이늘 메이늘', 'Istanbul Agop': '이스탄불 아곱', Bosphorus: '보스포러스', LP: '엘피', Evans: '에반스', Remo: '레모', Aquarian: '아쿠아리안', 'Vic Firth': '빅퍼스', Promark: '프로마크', ProMark: '프로마크', Vater: '베이터', Ahead: '어헤드', VonGott: '본거트' };
const ALSO = { snare: '스네어 드럼', kick: '킥 베이스드럼', tom: '탐 탐탐 드럼', floor: '플로어탐 드럼', hihat: '하이햇 하이해트 심벌', crash: '크래쉬 심벌', ride: '심벌', splash: '스플래쉬 심벌', china: '심벌', head: '드럼헤드 드럼피', stick: '드럼스틱 드럼채', cowbell: '카우벨' };
const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ', JUNG = ['ㅏ', 'ㅐ', 'ㅑ', 'ㅒ', 'ㅓ', 'ㅔ', 'ㅕ', 'ㅖ', 'ㅗ', 'ㅗㅏ', 'ㅗㅐ', 'ㅗㅣ', 'ㅛ', 'ㅜ', 'ㅜㅓ', 'ㅜㅔ', 'ㅜㅣ', 'ㅠ', 'ㅡ', 'ㅡㅣ', 'ㅣ'];
const JONG = ['', 'ㄱ', 'ㄲ', 'ㄱㅅ', 'ㄴ', 'ㄴㅈ', 'ㄴㅎ', 'ㄷ', 'ㄹ', 'ㄹㄱ', 'ㄹㅁ', 'ㄹㅂ', 'ㄹㅅ', 'ㄹㅌ', 'ㄹㅍ', 'ㄹㅎ', 'ㅁ', 'ㅂ', 'ㅂㅅ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'];
/** 한글을 낱자로 푼다. '스네어'를 치는 중의 '스넹'도 '스네어'의 앞부분이 된다. */
const loose = text => text.normalize('NFC').toLowerCase().replace(/인치|["”]/g, '″').replace(/[\s·-]/g, '')
  .replace(/[가-힣]/g, c => { const n = c.charCodeAt(0) - 0xac00; return CHO[Math.floor(n / 588)] + JUNG[Math.floor(n / 28) % 21] + JONG[n % 28]; });
const cards = new Map();
const cardOf = p => cards.get(p.id) ?? cards.set(p.id, [p.brand, SAY[p.brand], p.name, p.series, p.no, kindName(p.kind), ALSO[p.kind], p.sizes ? sizesOf(p).map(n => `${n}″`).join(' ') : p.size].filter(Boolean).flatMap(t => [t, ...t.split(' ')]).map(loose).join('|')).get(p.id);
/** 브랜드, 이름, 모델 번호, 종류, 크기에서 찾는다. 띄어 쓴 말은 모두 들어 있어야 한다. */
export function search(text) {
  const words = text.split(/\s+/).map(loose).filter(Boolean), whole = loose(text);
  if (!whole) return [];
  const order = Object.fromEntries(KINDS.map((k, i) => [k.id, i]));
  return PRODUCTS.filter(p => { const card = cardOf(p); return card.includes(whole) || words.every(w => card.includes(w)); }).sort((a, b) => order[a.kind] - order[b.kind] || priceOf(a).price - priceOf(b).price);
}

/** 찾는 말과 이름이 맞는 종류와 브랜드. 목록을 거치지 않고 바로 간다. */
export function placesOf(text) {
  const q = loose(text), hit = names => names.filter(Boolean).flatMap(t => [t, ...t.split(' ')]).some(t => loose(t).startsWith(q));
  return q ? { kinds: SHELVES.filter(k => hit([k.name, ALSO[k.id]?.split(' ')[0]])), brands: brands().filter(b => hit([b.name, SAY[b.name]])) } : { kinds: [], brands: [] };
}

// ── 한눈에 ────────────────────────────────────────────
const num = (text, i = 0) => text?.split('×')[i]?.trim();
/** 상품을 가르는 네 가지 */
export function glanceOf(p, pick = {}) {
  const rows = isDrum(p) ? [['지름', num(p.size)], ['깊이', num(p.size, 1)], ['통', p.shell?.split(',')[0].replace(/\s[\d.]+mm$/, '')], ['러그', p.lugs && `${p.lugs}개`], ['후프', p.hoop]]
    : p.kind === 'head' ? [['지름', `${pick.size ?? sizesOf(p)[0]}″`], ['필름', plyOf(p)], ['표면', coatOf(p)], ['두께', p.film?.match(/\d+(?: \+ \d+)*mil/)?.[0]]]
      : p.kind === 'stick' ? [['굵기', num(p.size)], ['길이', num(p.size, 1)], ['나무', p.stick?.wood], ['팁', p.stick?.tip]]
        : [['지름', p.size], ['재료', p.alloy ?? p.shell], ['마감', p.surface], ['두께', p.weight]];
  return rows.filter(x => x[1]).slice(0, 4);
}
/** 소리의 자리: 같은 종류 가운데 얼마나 밝고 얼마나 길게 울리는가(0~1). 귀로 듣는 소리가 바로 이 값으로 만들어진다. */
export function voiceOf(p) {
  const list = PRODUCTS.filter(x => x.kind === p.kind), spot = read => { const all = list.map(read), low = Math.min(...all), high = Math.max(...all); return high > low ? (read(p) - low) / (high - low) : null; };
  const longest = Math.max(...list.map(x => x.tone?.len ?? 0));
  return [['어두움', '밝음', spot(x => x.tone?.bright ?? 0)], ['짧은 여운', '긴 여운', spot(x => x.tone?.len ?? longest * 1.35)]].filter(x => x[2] !== null);
}

// ── 맞는 것 ───────────────────────────────────────────
/** 크기와 시리즈로만 정한다. gear는 내가 가진 악기 */
export function fitsOf(p, gear = []) {
  const line = p.series ?? (isDrum(p) ? p.name : null), rank = Object.fromEntries(KINDS.map((k, i) => [k.id, i]));
  const same = line ? PRODUCTS.filter(x => x.id !== p.id && x.brand === p.brand && x.kind !== 'head' && (x.series ?? x.name) === line).sort((a, b) => rank[a.kind] - rank[b.kind]) : [];
  const mine = p.kind === 'head' ? gear.filter(g => { const d = product(g.id); return d && isDrum(d) && p.sizes[inches(d)]; }) : [];
  return { heads: headsFor(p), same, mine };
}
/** 가지고 있는 같은 종류와 견준다. 다른 것만 줄이 되고, 값은 할인하지 않은 값끼리 */
export function compareOf(p, gear = []) {
  const mine = gear.filter(g => !g.demo && g.id !== p.id && product(g.id)?.kind === p.kind && !product(g.id).made).at(-1), q = mine && product(mine.id);
  if (!q) return null;
  const a = specOf(p, { size: p.sizes && sizesOf(p)[0] }), b = new Map(specOf(q, { size: mine.size })), keep = ['크기', '통', '러그', '재료', '두께', '마감', '필름', '나무', '팁'];
  return { mine, rows: [...a.filter(([k, v]) => keep.includes(k) && b.has(k) && b.get(k) !== v).map(([k, v]) => [k, v, b.get(k)]), ['가격', won(fromPrice(p)), won(listPrice(mine))]] };
}
/** 내 북에 맞는 헤드: 가장 많이 닳은 북부터. worn은 북마다 닳은 정도를 재는 함수 */
export function headsForMine(gear, worn = () => 0) {
  const drums = gear.filter(g => !g.demo && product(g.id) && isDrum(product(g.id)) && headsFor(product(g.id)).length), drum = drums.sort((a, b) => worn(b) - worn(a))[0];
  return drum ? { drum, worn: worn(drum), list: headsFor(product(drum.id)) } : null;
}
/** 내가 가진 드럼과 같은 시리즈인데 아직 없는 조각 */
export function restOfMine(gear) {
  const mine = gear.filter(g => !g.demo && product(g.id)), have = new Set(mine.map(g => g.id));
  for (const g of [...mine].reverse()) { const p = product(g.id), rest = isDrum(p) ? fitsOf(p).same.filter(x => !have.has(x.id)) : []; if (rest.length) return { of: p, list: rest }; }
  return null;
}
/** 잔액 안에서 살 수 있는 것. 비싼 것부터. 모두 살 수 있거나 아무것도 못 사면 보여 줄 까닭이 없다 */
export function reachOf(money, now = Date.now()) {
  const rows = PRODUCTS.map(p => [p, priceOf(p, now).price]), list = rows.filter(x => x[1] <= money).sort((a, b) => b[1] - a[1]).map(x => x[0]);
  return list.length && list.length < rows.length ? list : [];
}
