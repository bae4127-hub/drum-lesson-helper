// 악기점의 진열: 코너, 거르기, 찾기, 값표에 적을 말. 화면은 ui/shop.js가 그린다.
import { PRODUCTS, KINDS, product, kindName, isDrum, inches, sizesOf, headsFor } from './gear.js';
import { saleOf, costOf, mondayOf } from './shop.js';
import { dayKey, addDays, weekday, daysBetween, WEEKDAYS } from './time.js';

// ── 코너 ──────────────────────────────────────────────
const CYMBALS = ['hihat', 'crash', 'ride', 'splash', 'china'];
const PLAN = [['snares', '스네어', ['snare']], ['drums', '드럼', ['kick', 'tom', 'floor']], ['cymbals', '심벌', CYMBALS], ['small', '', ['head', 'stick', 'cowbell']]];
const has = kind => PRODUCTS.some(p => p.kind === kind);
/** 물건이 있는 종류만 모은 코너. 이름이 없는 코너는 종류의 이름을 늘어놓는다. */
export const DEPARTMENTS = PLAN.map(([id, name, kinds]) => ({ id, kinds: kinds.filter(has) })).map((d, i) => ({ ...d, name: PLAN[i][1] || d.kinds.map(kindName).join(' · ') })).filter(d => d.kinds.length);
/** id는 코너이거나 종류. 종류면 그 코너 안에서 그 종류만 보인다. */
export function shelfOf(id) {
  const dept = DEPARTMENTS.find(d => d.id === id || d.kinds.includes(id)) ?? DEPARTMENTS[0], kind = dept.kinds.includes(id) ? id : dept.kinds.length === 1 ? dept.kinds[0] : null;
  return { dept, kind, list: PRODUCTS.filter(p => (kind ? p.kind === kind : dept.kinds.includes(p.kind))) };
}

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
/** 진열창: 이번 주에 값이 가장 많이 내려간 것 */
export const windowItem = now => onSale(now).map(p => [p, priceOf(p, now)]).sort((a, b) => (b[1].was - b[1].price) - (a[1].was - a[1].price))[0]?.[0] ?? null;
export function saleWeek(now = Date.now()) {
  const from = mondayOf(dayKey(now)), to = addDays(from, 6), text = (day, month = true) => { const [, m, d] = day.split('-').map(Number); return `${month ? `${m}월 ` : ''}${d}일(${WEEKDAYS[weekday(day)]})`; };
  return { until: `${text(to)}까지`, span: `${text(from)}–${text(to, from.slice(0, 7) !== to.slice(0, 7))}` };
}
/** 들어온 지 두 주가 안 된 것. 한꺼번에 많이 들어온 때에는 붙여도 가려지지 않으니 붙이지 않는다. */
export function isNew(p, now = Date.now()) {
  const young = x => x.added && daysBetween(x.added, dayKey(now)) <= 14 && x.added <= dayKey(now);
  return Boolean(young(p)) && PRODUCTS.filter(young).length <= PRODUCTS.length / 5;
}
export const SORTS = {
  low: ['낮은 가격순', (a, b) => priceOf(a).price - priceOf(b).price], high: ['높은 가격순', (a, b) => priceOf(b).price - priceOf(a).price],
  brand: ['브랜드순', (a, b) => a.brand.localeCompare(b.brand, 'en') || priceOf(a).price - priceOf(b).price],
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

// ── 맞는 것 ───────────────────────────────────────────
/** 크기와 시리즈로만 정한다. gear는 내가 가진 악기 */
export function fitsOf(p, gear = []) {
  const line = p.series ?? (isDrum(p) ? p.name : null), rank = Object.fromEntries(KINDS.map((k, i) => [k.id, i]));
  const same = line ? PRODUCTS.filter(x => x.id !== p.id && x.brand === p.brand && x.kind !== 'head' && (x.series ?? x.name) === line).sort((a, b) => rank[a.kind] - rank[b.kind]) : [];
  const mine = p.kind === 'head' ? gear.filter(g => { const d = product(g.id); return d && isDrum(d) && p.sizes[inches(d)]; }) : [];
  return { heads: headsFor(p), same, mine };
}
