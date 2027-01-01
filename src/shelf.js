// 악기점의 진열: 종류, 기획전, 거르기, 찾기, 견주기, 값표에 적을 말. 화면은 ui/shop.js가 그린다.
import { KINDS, product, kindName, isDrum, inches, sizesOf, headsFor, sideName, toneOf, specOf, fromPrice, listPrice } from './gear.js';
import { won } from './game.js';
import { saleOf, costOf, mondayOf } from './shop.js';
import { inStock, hasCome, arrivals, onShelf, soldOut, exhibitOf, openScenes, dice } from './stock.js';
import { SCENES, STORIES, PLATES } from './exhibits.js';
import { dayKey, addDays, weekday, daysBetween, WEEKDAYS } from './time.js';

// ── 종류 ──────────────────────────────────────────────
const FACE = { snare: 'ludwig-supraphonic', kick: 'yamaha-stage-kick', tom: 'sonor-vintage-tom', floor: 'gretsch-brooklyn-floor', hihat: 'zildjian-newbeat', crash: 'zildjian-kconst-crash', ride: 'agop-trad-dark', splash: 'sabian-ozone-splash', china: 'agop-ion-china', cowbell: 'lp-228', head: 'remo-ambassador', stick: 'vicfirth-5a' };
/** 지금 있는 물건을 종류로 나눈 것과, 그 종류를 대신해 보이는 얼굴 */
export const shelves = now => { const all = onShelf(now); return KINDS.map(k => ({ ...k, list: all.filter(p => p.kind === k.id) })).filter(k => k.list.length).map(k => ({ ...k, face: k.list.find(p => p.id === FACE[k.id]) ?? k.list[0] })); };
export const shelfOf = (id, now) => { const all = shelves(now); return all.find(k => k.id === id) ?? all[0]; };
/** 품절된 것까지, 지금까지 들어온 모든 것. 있는 것이 앞에 온다. 아직 오지 않은 것은 없다 */
const known = now => [...onShelf(now), ...soldOut(now)];
/** 본 것 가운데 지금 보여 줄 수 있는 것 */
export const seenOf = (ids, now) => ids.filter(id => hasCome(id, now)).map(product);

// ── 첫 화면의 차례 ─────────────────────────────────────
/** 오무엘 첫 화면의 부분들. 기본 순서 */
export const FRONT = ['show', 'parcels', 'story1', 'story2', 'stories', 'seen', 'kinds', 'fresh', 'brands', 'heads', 'series', 'reach'];
/** 정해 둔 차례. 모르는 것은 빼고, 나중에 새로 생긴 부분은 기본 순서에서 바로 앞에 있던 것 뒤에 넣는다 */
export function frontOrder(saved = []) {
  const out = [...new Set(saved)].filter(id => FRONT.includes(id));
  if (!out.length) return [...FRONT];
  FRONT.forEach((id, i) => { if (!out.includes(id)) out.splice(i ? out.indexOf(FRONT[i - 1]) + 1 : 0, 0, id); });
  return out;
}

// ── 기획전 ────────────────────────────────────────────
/** 작은 기획전 하나: 고른 것들과, 세트면 함께 살 때의 줄(색까지). 사진에 나온 것이 품절이면 걸지 않는다 */
export function storyOf(id, now = Date.now()) {
  const story = STORIES.find(x => x.id === id);
  if (!story || !openScenes(now).some(x => x.id === id)) return null;
  const scene = SCENES[id], { pick, order = (a, b) => (a.id === scene.lead ? -1 : b.id === scene.lead ? 1 : priceOf(b, now).price - priceOf(a, now).price), set, note, ...rest } = story, list = onShelf(now).filter(pick).sort(set ? undefined : order);
  return { ...rest, ...sceneOf(id), note: typeof note === 'function' ? note(list) : note, list, set: set ? list.map((p, i) => ({ id: p.id, finish: p.finishes?.find(f => f.id === set[i])?.id ?? p.finishes?.[0]?.id ?? null, size: null, head: null })) : null };
}
/** 오늘의 차례. 날마다 다른 것이 앞에 선다. */
export function storiesOf(now = Date.now()) {
  const day = daysBetween('2026-12-31', dayKey(now)) - 1, n = STORIES.length;
  return STORIES.map((_, i) => storyOf(STORIES[(((day + i) % n) + n) % n].id, now)).filter(Boolean);
}
const sceneOf = id => ({ ...SCENES[id], lead: product(SCENES[id].lead) });
/** 이 상품이 주인공인 사진 */
export const sceneWith = (id, now) => { const x = openScenes(now).find(x => x.lead === id); return x ? sceneOf(x.id) : null; };

// ── 첫 화면에서 넘어가는 사진 ─────────────────────────
// 이달의 기획전, 이번 주 세일, 이달의 입고, 그리고 소개하는 악기 넷. 달과 주로 정해지고, 사진에 나온 것이 하나라도 품절이면 고르지 않는다
const INTRO = 4;
export function slidesOf(now = Date.now()) {
  const week = mondayOf(dayKey(now)), show = exhibitOf(now), open = openScenes(now).map(x => x.id).filter(id => id !== show.id), lead = ids => ids.map(p => open.find(id => SCENES[id].lead === p)).find(Boolean);
  const sale = lead([...saleOf(now).keys()]), fresh = lead(arrivals(now).map(p => p.id).filter(id => id !== SCENES[sale]?.lead));
  const used = [show.id, sale, fresh].filter(Boolean), out = [], rest = open.filter(id => !used.includes(id)).sort((a, b) => dice(`${week}/${a}`) - dice(`${week}/${b}`));
  // 브랜드와 종류가 겹치지 않는 것부터
  for (const alike of [(a, b) => a.brand === b.brand || a.kind === b.kind, (a, b) => a.brand === b.brand, () => false]) for (const id of rest) {
    const p = product(SCENES[id].lead);
    if (out.length < INTRO && !out.includes(id) && ![...used, ...out].some(x => SCENES[x].lead === p.id || alike(product(SCENES[x].lead), p))) out.push(id);
  }
  return [{ ...sceneOf(show.id), as: 'exhibit', title: show.title, note: show.note, month: show.month }, sale && { ...sceneOf(sale), as: 'sale' }, fresh && { ...sceneOf(fresh), as: 'fresh' }, ...out.map(id => ({ ...sceneOf(id), as: 'item', set: storyOf(id, now)?.set ?? null }))].filter(Boolean);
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
  return [size, p.side ? sideName(p) : p.kind === 'head' ? [plyOf(p), coatOf(p)].filter(Boolean).join(' ') : p.alloy ?? p.shell?.split(/\s\d/)[0]].filter(Boolean).join(' · ');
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
export const cutOf = c => (c.was > c.price ? (c.headPrice || c.resoPrice ? Math.round((1 - c.price / c.was) * 100) : c.off) : 0);
export const onSale = now => [...saleOf(now).keys()].map(product);
/** 할인하는 한 주. 남은 시간은 세지 않는다 */
export function saleWeek(now = Date.now()) {
  const from = mondayOf(dayKey(now)), to = addDays(from, 6), text = (day, month = true) => { const [, m, d] = day.split('-').map(Number); return `${month ? `${m}월 ` : ''}${d}일(${WEEKDAYS[weekday(day)]})`; };
  return `${text(from)}–${text(to, from.slice(0, 7) !== to.slice(0, 7))}`;
}
/** 이달에 처음 들어왔거나, 들어온 지 두 주가 안 된 것. 한꺼번에 많이 들어온 때에는 붙여도 가려지지 않으니 붙이지 않는다. */
function isNew(p, now = Date.now()) {
  const young = x => x.added && daysBetween(x.added, dayKey(now)) <= 14 && x.added <= dayKey(now);
  return p.since ? p.since === dayKey(now).slice(0, 7) : Boolean(young(p)) && onShelf(now).filter(young).length <= onShelf(now).length / 5;
}
/** 목록에서 이름 위에 붙는 말 */
export const badgeOf = (p, now) => (isNew(p, now) ? '신상품' : arrivals(now).includes(p) ? '재입고' : null);
export const SORTS = {
  low: ['낮은 가격순', (a, b) => priceOf(a).price - priceOf(b).price], high: ['높은 가격순', (a, b) => priceOf(b).price - priceOf(a).price],
};

// ── 거르기 ────────────────────────────────────────────
const FACETS = {
  size: ['지름', p => (p.sizes ? sizesOf(p).map(n => `${n}″`) : [`${inches(p)}″`])], depth: ['깊이', p => [p.size?.split('×')[1]?.trim()]],
  shell: ['통', p => [shellOf(p)]], surface: ['표면', p => [p.surface]], brand: ['브랜드', p => [p.brand]], ply: ['겹', p => [plyOf(p)]], coat: ['표면', p => [coatOf(p)]],
  side: ['자리', p => (p.side === 'both' ? ['상피', '톰 하피'] : [sideName(p)])], grade: ['굵기', p => [gradeOf(p)]], wood: ['나무', p => [p.stick?.wood]], tip: ['팁', p => [p.stick?.tip]],
};
const DRUM = ['size', 'brand'], PLATE = ['size', 'surface', 'brand'];
const ASK = { snare: ['shell', 'size', 'depth'], kick: DRUM, tom: DRUM, floor: DRUM, ...Object.fromEntries(PLATES.map(k => [k, PLATE])), head: ['side', 'size', 'ply', 'coat'], stick: ['grade', 'wood', 'tip'], cowbell: [] };
const passes = (p, only, skip) => Object.entries(only).every(([key, picked]) => key === skip || !picked.length || FACETS[key][1](p).some(v => picked.includes(v)));
export const sift = (list, only = {}) => list.filter(p => passes(p, only));
/** 물어볼 것(많아야 셋, 헤드만 넷). 답이 하나뿐인 것은 묻지 않는다. n은 고르면 남는 수 */
export function facetsOf(list, only = {}) {
  const asks = [...new Set(list.map(p => ASK[p.kind]?.join()))], keys = asks.length === 1 ? ASK[list[0].kind] ?? [] : ['brand'];
  return keys.map(key => {
    const [name, read] = FACETS[key], rest = list.filter(p => passes(p, only, key)), values = [...new Set(list.flatMap(read).filter(Boolean))].sort((a, b) => (parseFloat(a) - parseFloat(b)) || a.localeCompare(b, 'ko'));
    return { key, name, values: values.map(id => ({ id, n: rest.filter(p => read(p).includes(id)).length })) };
  }).filter(f => f.values.length > 1);
}

// ── 브랜드 ────────────────────────────────────────────
export const brands = now => { const all = known(now); return [...new Set(all.map(p => p.brand))].sort((a, b) => a.localeCompare(b, 'en')).map(name => ({ name, n: all.filter(p => p.brand === name).length })); };
/** 한 브랜드의 모든 것. 품절된 것은 뒤로 */
export const ofBrand = (name, now) => known(now).filter(p => p.brand === name).sort((a, b) => inStock(b.id, now) - inStock(a.id, now) || priceOf(a, now).price - priceOf(b, now).price);
/** 종류별로 묶은 목록: [[종류 이름, 상품들], …] */
export const byKind = list => KINDS.map(k => [k.name, list.filter(p => p.kind === k.id)]).filter(x => x[1].length);

// ── 찾기 ──────────────────────────────────────────────
const SAY = { Yamaha: '야마하', Pearl: '펄', Ludwig: '루딕 러드윅', Gretsch: '그레치', TAMA: '타마', Sonor: '소노', DW: '디더블유', Mapex: '마펙스', Zildjian: '질전 질젼 질리안', Sabian: '사비안 세이비안', Paiste: '파이스테', Meinl: '마이늘 메이늘', 'Istanbul Agop': '이스탄불 아곱', Bosphorus: '보스포러스', LP: '엘피', Evans: '에반스', Remo: '레모', Aquarian: '아쿠아리안', 'Vic Firth': '빅퍼스', Promark: '프로마크', ProMark: '프로마크', Vater: '베이터', Ahead: '어헤드', VonGott: '본거트', Slingerland: '슬링거랜드', Rogers: '로저스', Canopus: '카노푸스 캐노퍼스', Craviotto: '크라비오토', 'Noble & Cooley': '노블 쿨리', PDP: '피디피', Wincent: '윈센트', Toca: '토카', Tycoon: '타이콘' };
const ALSO = { snare: '스네어 드럼', kick: '킥 베이스드럼', tom: '탐 탐탐 드럼', floor: '플로어탐 드럼', hihat: '하이햇 하이해트 심벌', crash: '크래쉬 심벌', ride: '심벌', splash: '스플래쉬 심벌', china: '심벌', head: '드럼헤드 드럼피', stick: '드럼스틱 드럼채', cowbell: '카우벨' };
const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ', JUNG = ['ㅏ', 'ㅐ', 'ㅑ', 'ㅒ', 'ㅓ', 'ㅔ', 'ㅕ', 'ㅖ', 'ㅗ', 'ㅗㅏ', 'ㅗㅐ', 'ㅗㅣ', 'ㅛ', 'ㅜ', 'ㅜㅓ', 'ㅜㅔ', 'ㅜㅣ', 'ㅠ', 'ㅡ', 'ㅡㅣ', 'ㅣ'];
const JONG = ['', 'ㄱ', 'ㄲ', 'ㄱㅅ', 'ㄴ', 'ㄴㅈ', 'ㄴㅎ', 'ㄷ', 'ㄹ', 'ㄹㄱ', 'ㄹㅁ', 'ㄹㅂ', 'ㄹㅅ', 'ㄹㅌ', 'ㄹㅍ', 'ㄹㅎ', 'ㅁ', 'ㅂ', 'ㅂㅅ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'];
/** 한글을 낱자로 푼다. '스네어'를 치는 중의 '스넹'도 '스네어'의 앞부분이 된다. */
const loose = text => text.normalize('NFC').toLowerCase().replace(/인치|["”]/g, '″').replace(/[\s·-]/g, '')
  .replace(/[가-힣]/g, c => { const n = c.charCodeAt(0) - 0xac00; return CHO[Math.floor(n / 588)] + JUNG[Math.floor(n / 28) % 21] + JONG[n % 28]; });
const cards = new Map();
const cardOf = p => cards.get(p.id) ?? cards.set(p.id, [p.brand, SAY[p.brand], p.name, p.series, p.no, kindName(p.kind), ALSO[p.kind], p.sizes ? sizesOf(p).map(n => `${n}″`).join(' ') : p.size].filter(Boolean).flatMap(t => [t, ...t.split(' ')]).map(loose).join('|')).get(p.id);
/** 브랜드, 이름, 모델 번호, 종류, 크기에서 찾는다. 띄어 쓴 말은 모두 들어 있어야 한다. 품절된 것은 뒤에 온다. */
export function search(text, now) {
  const words = text.split(/\s+/).map(loose).filter(Boolean), whole = loose(text);
  if (!whole) return [];
  const order = Object.fromEntries(KINDS.map((k, i) => [k.id, i]));
  return known(now).filter(p => { const card = cardOf(p); return card.includes(whole) || words.every(w => card.includes(w)); }).sort((a, b) => inStock(b.id, now) - inStock(a.id, now) || order[a.kind] - order[b.kind] || priceOf(a, now).price - priceOf(b, now).price);
}

/** 찾는 말과 이름이 맞는 종류와 브랜드. 목록을 거치지 않고 바로 간다. */
export function placesOf(text) {
  const q = loose(text), hit = names => names.filter(Boolean).flatMap(t => [t, ...t.split(' ')]).some(t => loose(t).startsWith(q));
  return q ? { kinds: shelves().filter(k => hit([k.name, ALSO[k.id]?.split(' ')[0]])), brands: brands().filter(b => hit([b.name, SAY[b.name]])) } : { kinds: [], brands: [] };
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
  const all = [...new Set([p, ...known()])];
  if (['snare', 'tom'].includes(p.side)) { // 하피는 어택이 아니라 여운에서 갈린다
    const list = all.filter(x => x.side === p.side).map(x => [x, toneOf({ kind: p.side }, null, 0, x).low]), mine = list.find(x => x[0] === p)[1], spot = read => { const n = list.map(x => read(x[1])); return (read(mine) - Math.min(...n)) / (Math.max(...n) - Math.min(...n)); };
    return [['어두움', '밝음', spot(x => x.air[0])], ['짧은 여운', '긴 여운', spot(x => x.ring)]];
  }
  const list = all.filter(x => x.kind === p.kind && !['snare', 'tom'].includes(x.side)), spot = read => { const n = list.map(read), low = Math.min(...n), high = Math.max(...n); return high > low ? (read(p) - low) / (high - low) : null; };
  const longest = Math.max(...list.map(x => x.tone?.len ?? 0));
  return [['어두움', '밝음', spot(x => x.tone?.bright ?? 0)], ['짧은 여운', '긴 여운', spot(x => x.tone?.len ?? longest * 1.35)]].filter(x => x[2] !== null);
}

// ── 맞는 것 ───────────────────────────────────────────
/** 크기와 시리즈로만 정한다. gear는 내가 가진 악기 */
export function fitsOf(p, gear = []) {
  const line = p.series ?? (isDrum(p) ? p.name : null), rank = Object.fromEntries(KINDS.map((k, i) => [k.id, i]));
  const same = line ? onShelf().filter(x => x.id !== p.id && x.brand === p.brand && x.kind !== 'head' && (x.series ?? x.name) === line).sort((a, b) => rank[a.kind] - rank[b.kind]) : [];
  const mine = p.kind === 'head' ? gear.filter(g => { const d = product(g.id); return d && isDrum(d) && ['top', 'bottom'].some(side => headsFor(d, side).includes(p)); }) : [];
  return { heads: headsFor(p).filter(x => inStock(x.id)), resos: headsFor(p, 'bottom').filter(x => inStock(x.id)), same, mine };
}
/** 가지고 있는 같은 종류와 견준다. 다른 것만 줄이 되고, 값은 할인하지 않은 값끼리 */
export function compareOf(p, gear = []) {
  const mine = gear.filter(g => g.id !== p.id && product(g.id)?.kind === p.kind && !product(g.id).side === !p.side && !product(g.id).made).at(-1), q = mine && product(mine.id);
  if (!q) return null;
  const a = specOf(p, { size: p.sizes && sizesOf(p)[0] }), b = new Map(specOf(q, { size: mine.size })), keep = ['크기', '통', '러그', '재료', '두께', '마감', '필름', '나무', '팁'];
  return { mine, rows: [...a.filter(([k, v]) => keep.includes(k) && b.has(k) && b.get(k) !== v).map(([k, v]) => [k, v, b.get(k)]), ['가격', won(fromPrice(p)), won(listPrice(mine))]] };
}
/** 내 북에 맞는 헤드: 가장 많이 닳은 북부터. worn은 북마다 닳은 정도를 재는 함수 */
export function headsForMine(gear, worn = () => 0) {
  const drums = gear.filter(g => product(g.id) && isDrum(product(g.id)) && headsFor(product(g.id)).length), drum = drums.sort((a, b) => worn(b) - worn(a))[0];
  return drum ? { drum, worn: worn(drum), list: headsFor(product(drum.id)).filter(x => inStock(x.id)) } : null;
}
/** 내가 가진 드럼과 같은 시리즈인데 아직 없는 조각 */
export function restOfMine(gear) {
  const mine = gear.filter(g => product(g.id)), have = new Set(mine.map(g => g.id));
  for (const g of [...mine].reverse()) { const p = product(g.id), rest = isDrum(p) ? fitsOf(p).same.filter(x => !have.has(x.id)) : []; if (rest.length) return { of: p, list: rest }; }
  return null;
}
/** 잔액 안에서 살 수 있는 것. 비싼 것부터. 모두 살 수 있거나 아무것도 못 사면 보여 줄 까닭이 없다 */
export function reachOf(money, now = Date.now()) {
  const rows = onShelf(now).map(p => [p, priceOf(p, now).price]), list = rows.filter(x => x[1] <= money).sort((a, b) => b[1] - a[1]).map(x => x[0]);
  return list.length && list.length < rows.length ? list : [];
}
