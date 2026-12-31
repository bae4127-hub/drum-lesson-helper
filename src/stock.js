// 달마다의 재고. 서버 없이 달력의 달만 보고 정하므로 같은 달에는 언제 열어도 같다. 산 악기, 오는 택배, 저축 목표는 여기와 상관없다(store.js).
import { PRODUCTS, sizesOf, fromPrice } from './gear.js';
import { SCENES, STORIES, themeOf } from './exhibits.js';
import { dayKey } from './time.js';

const HANDFUL = 8; // 한 달에 들어오고 나가는 수
const REST = 3; // 품절되면 적어도 이만큼의 달은 돌아오지 않는다
const STAY = 3; // 들어온 것은 적어도 이만큼의 달은 품절되지 않는다
const AHEAD = 6; // 이만큼 앞의 기획전까지, 사진에 나올 상품은 품절되지 않는다
const WALL = 8; // 작은 기획전은 이만큼 남긴다

/** 글이 같으면 언제나 같은, 고르게 흩어진 수 */
export function dice(text) {
  let x = 2166136261;
  for (const c of text) x = Math.imul(x ^ c.charCodeAt(0), 16777619) >>> 0;
  x = Math.imul(x ^ (x >>> 15), 2246822507) >>> 0;
  return (x ^ (x >>> 13)) >>> 0;
}
/** 첫 달(2026년 12월)부터 센 달. 휴대폰의 시계가 그보다 앞이면 첫 달로 친다 */
export function monthNo(now = Date.now()) { const [y, m] = dayKey(now).split('-').map(Number); return Math.max(0, (y - 2026) * 12 + m - 12) || 0; }
const keyOf = n => `${2026 + Math.floor((n + 11) / 12)}-${String((n + 11) % 12 + 1).padStart(2, '0')}`;
const count = (list, read) => { const out = new Map(); for (const x of list) for (const k of [read(x)].flat()) out.set(k, (out.get(k) ?? 0) + 1); return out; };
const castOf = n => SCENES[themeOf(n).id].cast;

/** 품절되어도 가게가 가게로 남는지 본다. 헤드는 끼우는 자리(상피, 스네어 하피, 톰 하피)와 크기마다 센다. known은 지금까지 들어온 모든 상품, left는 하나씩 줄어드는 남은 상품 */
function keeper(known, left) {
  const kinds = count(known, p => p.kind), brands = count(known, p => p.brand), kindLeft = count(left, p => p.kind), brandLeft = count(left, p => p.brand);
  const films = known.filter(p => p.kind === 'head'), fits = p => (p.side === 'both' ? ['top', 'tom'] : [p.side ?? 'top']).flatMap(side => sizesOf(p).map(n => side + n)), fit = count(films, fits), fitLeft = count(left.filter(p => p.kind === 'head'), fits);
  const cheap = new Set([...kinds.keys()].map(kind => known.filter(p => p.kind === kind).reduce((a, b) => (fromPrice(b) < fromPrice(a) ? b : a)).id)); // 종류마다 가장 싼 것
  const ids = new Set(left.map(p => p.id)), wall = STORIES.map(x => SCENES[x.id].cast).filter(cast => cast.every(id => ids.has(id))), spared = p => wall.filter(cast => !cast.includes(p.id));
  const monthKind = new Map(), monthBrand = new Map(), more = (map, k, n = 1) => map.set(k, (map.get(k) ?? 0) + n);
  return {
    can: p => !cheap.has(p.id) && (monthKind.get(p.kind) ?? 0) < 2 && (monthBrand.get(p.brand) ?? 0) < 2
      && kindLeft.get(p.kind) - 1 >= Math.max(3, Math.ceil(kinds.get(p.kind) * (p.kind === 'head' ? .85 : .6))) && brandLeft.get(p.brand) - 1 >= Math.ceil(brands.get(p.brand) / 2)
      && (wall.length <= WALL ? spared(p).length === wall.length : spared(p).length >= WALL) && (p.kind !== 'head' || fits(p).every(k => fitLeft.get(k) - 1 >= Math.min(2, fit.get(k)))),
    drop(p) { wall.splice(0, Infinity, ...spared(p)); more(kindLeft, p.kind, -1); more(brandLeft, p.brand, -1); more(monthKind, p.kind); more(monthBrand, p.brand); if (p.kind === 'head') for (const k of fits(p)) more(fitLeft, k, -1); },
  };
}

/** 상품 목록 하나의 모든 달. 앞의 달에서 이어서 정한다: { here(있는 것), came(이달에 들어온 것), out(품절된 것 → 품절된 달) } */
export function stockOver(list) {
  const start = keyOf(0), byId = new Map(list.map(p => [p.id, p])), since = new Map(), months = [{ here: new Set(list.filter(p => !(p.since > start)).map(p => p.id)), came: [], out: new Map() }];
  function step(n) {
    const was = months[n - 1], key = keyOf(n), here = new Set(was.here), out = new Map(was.out), stars = castOf(n), mix = id => dice(`${key}/${id}`);
    const fresh = list.filter(p => p.since === key).map(p => p.id);
    // 새 상품이 모자란 만큼 품절되었던 것이 돌아온다. 이달의 기획전에 나오는 것부터, 그다음은 오래 비어 있던 것부터
    const back = [...out].filter(([id, at]) => stars.includes(id) || n - at >= REST).sort((a, b) => stars.includes(b[0]) - stars.includes(a[0]) || a[1] - b[1] || mix(a[0]) - mix(b[0])).slice(0, Math.max(0, HANDFUL - fresh.length)).map(x => x[0]);
    const came = [...fresh, ...back];
    for (const id of came) { here.add(id); out.delete(id); since.set(id, n); }
    const held = new Set(Array.from({ length: AHEAD + 1 }, (_, i) => castOf(n + i)).flat()), all = ids => ids.map(id => byId.get(id)), keep = keeper(all([...here, ...out.keys()]), all([...here]));
    let going = Math.max(HANDFUL, came.length);
    for (const id of [...here].sort((a, b) => mix(a) - mix(b))) {
      const p = byId.get(id);
      if (!going) break;
      if (held.has(id) || n - (since.get(id) ?? -STAY) < STAY || !keep.can(p)) continue;
      keep.drop(p); here.delete(id); out.set(id, n); going -= 1;
    }
    months.push({ here, came, out });
  }
  /** 오십 년이 넘으면 뒤의 스물다섯 해를 되풀이한다 */
  const at = now => { let n = monthNo(now); if (n > 600) n = 301 + (n - 301) % 300; while (months.length <= n) step(months.length); return months[n]; };
  const pick = ids => ids.map(id => byId.get(id));
  return {
    inStock: (id, now) => at(now).here.has(id),
    /** 지금까지 한 번이라도 들어온 적이 있는가. 아직 오지 않은 상품은 어디에도 나오지 않는다 */
    hasCome: (id, now) => { const m = at(now); return m.here.has(id) || m.out.has(id); },
    arrivals: now => pick(at(now).came),
    soldOut: now => pick([...at(now).out.keys()]),
    onShelf: now => { const { here } = at(now); return list.filter(p => here.has(p.id)); },
    /** 이달의 기획전: 제목과 글, 사진, 지금 있는 것으로 채운 묶음들 */
    exhibitOf(now) {
      const { parts, order = (a, b) => fromPrice(b) - fromPrice(a), note, ...theme } = themeOf(monthNo(now)), shelf = this.onShelf(now), seen = new Set(), scene = SCENES[theme.id];
      const groups = parts.map(([name, sub, test, paint = null, size = null]) => ({ name, note: sub, size, items: shelf.filter(p => test(p) && !seen.has(p.id) && seen.add(p.id)).sort(order).map(p => ({ p, finish: (paint && p.finishes?.find(paint)?.id) ?? null })) })).filter(g => g.items.length);
      const items = groups.flatMap(g => g.items.map(x => x.p));
      return { ...theme, month: Number(dayKey(now).slice(5, 7)), note: typeof note === 'function' ? note(items) : note ?? groups.slice(0, 3).map(g => g.name).join(', '), photo: scene.photo, light: scene.light, lead: byId.get(scene.lead), finish: scene.finish, cast: scene.cast, groups, list: items };
    },
  };
}

const shop = stockOver(PRODUCTS);
export const { inStock, hasCome, arrivals, soldOut, onShelf } = shop, exhibitOf = now => shop.exhibitOf(now);
/** 지금 걸 수 있는 사진: 나온 것이 모두 있고, 앞으로 열릴 기획전의 것이 아니다 */
export const openScenes = now => Object.values(SCENES).filter(x => !(x.from > monthNo(now)) && x.cast.every(id => inStock(id, now)));
