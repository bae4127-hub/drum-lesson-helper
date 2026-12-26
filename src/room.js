// 보관함의 규칙: 어떤 악기가 어느 가구의 어디에 놓이는지, 악기의 어디를 치면 무슨 소리인지. 화면은 ui/room.js가 그린다.
// 단위는 미터. 가구 한 칸마다 바닥 가운데가 원점이고 x 오른쪽, y 위, z 벽에서 보는 사람 쪽. 숫자는 art/room.py의 가구와 같다.
import { product } from './gear.js';

const IN = .0254, DEG = Math.PI / 180, { sin, cos, min, max, hypot } = Math;
export const PITCH = 1.44; // 가구와 가구 사이

const PLACE = { snare: 'snare', kick: 'drums', tom: 'drums', floor: 'drums', hihat: 'cymbal', crash: 'cymbal', ride: 'cymbal', splash: 'cymbal', china: 'cymbal', head: 'head' };
const NAMES = { snare: '스네어', cymbal: '심벌', drums: '북', head: '헤드', stick: '스틱', cowbell: '카우벨' };
/** 보는 자리: 눈높이 y, 내려다보는 각도, 화면에 다 들어와야 하는 너비와 높이, 그 너비를 재는 앞면 z */
const EYE = {
  snare: { y: .965, el: 2, w: 1.12, h: 1.74, z: .43 }, cymbal: { y: 1.14, el: 0, w: 1.25, h: 1.90, z: .1 },
  drums: { y: .60, el: 14, w: 1.26, h: 1.5, z: .72 }, head: { y: .92, el: 5, w: 1.12, h: 1.84, z: .43 }, small: { y: .74, el: 15, w: .92, h: .9, z: .33 },
};

/** 규격에서 읽은 반지름과 깊이. 모르는 악기는 14인치로 본다. */
export function dims(p, g = {}) {
  const [a, b] = String(p.size ?? '').split('×').map(parseFloat);
  return { r: (g.size || a || 14) * IN / 2, d: (b || 0) * IN };
}
/** 헤드장의 서랍을 열면 몸을 숙여 들여다본다. */
export const LEAN_IN = { y: .70, el: 54, w: 1.12, h: 1.34, z: .80 };
const chunk = (list, n) => list.reduce((out, x, i) => { if (i % n) out.at(-1).push(x); else out.push([x]); return out; }, []);
/** 같은 악기는 늘 같은 만큼 살짝 틀어져 있다. */
const quirk = uid => { let n = 7; for (const c of String(uid)) n = (n * 31 + c.charCodeAt(0)) % 9973; return n / 9973 * 2 - 1; };

// ── 가구마다 놓는 법 ──────────────────────────────────
const BOARDS = [1.241, .881, .512];
function snares(list) {
  return chunk(list, 6).map(six => {
    const first = six.length <= 2 ? 1 : 0; // 한두 개면 눈높이 선반에
    return six.map((it, i) => { const y = BOARDS[first + (i >> 1)], x = i % 2 ? .238 : -.238; return { ...it, at: [x, y + it.d + .025, .216], turn: quirk(it.uid) * 7, lean: 0, door: i % 2 ? 'doorR' : 'doorL', blob: [x, y, .216, it.r * 1.16] }; });
  });
}

export const HUNG = 81; // 고리에 건 심벌은 거의 서 있고, 윗가장자리가 벽 쪽으로 조금 눕는다
const WALL = { top: 1.885, low: .305 }, GAP = .018, FLAT = sin(HUNG * DEG), OUT = cos(HUNG * DEG);
/** 심벌은 고리에 하나씩 건다. 두 줄, 작은 것이 위, 큰 것이 아래. 서로 가리지 않는다. */
function cymbals(list) {
  const left = [...list].sort((a, b) => a.r - b.r), out = [], tall = WALL.top - WALL.low, high = col => col.reduce((n, it) => n + 2 * it.r * FLAT, 0) + GAP * max(0, col.length - 1), wide = col => max(0, ...col.map(it => it.r));
  while (left.length) {
    const cols = [[], []], bays = Math.ceil(left.reduce((n, it) => n + 2 * it.r * FLAT + GAP, 0) / (2 * tall)), bay = left.splice(0, Math.ceil(left.length / bays));
    while (bay.length) {
      const it = bay.shift(), order = high(cols[0]) <= high(cols[1]) ? [0, 1] : [1, 0], k = order.find(q => !cols[q].length || high([...cols[q], it]) <= tall);
      if (k === undefined) { left.unshift(it, ...bay); break; }
      cols[k].push(it);
    }
    const all = high(cols[0]), one = !cols[1].length, [a, b] = cols.map(wide), side = one ? [0] : (g => [-(b + g / 2), a + g / 2])(max(GAP, min(.06, 1.10 - 2 * (a + b))));
    out.push(cols.flatMap((col, k) => {
      const space = min(.07, (tall - high(col)) / (col.length + 1)), whole = high(col) + space * (col.length - 1); let y = (WALL.top + WALL.low) / 2 + whole / 2 + (one && all < .8 ? .10 : 0);
      return col.map((it, i) => {
        y -= (i ? col[i - 1].r * FLAT + GAP + space : 0) + it.r * FLAT;
        const x = side[k], z = it.r * OUT + .062;
        return { ...it, at: [x, y, z], turn: quirk(it.uid) * 11, lean: HUNG, hook: true, blob: [x + .010, y - it.r * .14 - .012, .034, it.r * 1.14, true] };
      });
    }));
  }
  return out;
}

const HIGHEST = .98;
/** 베이스 드럼은 눕혀 세우고, 나머지는 큰 것부터 쌓는다. */
function tubs(list) {
  const kicks = list.filter(it => it.kind === 'kick').sort((a, b) => b.r - a.r), rest = list.filter(it => it.kind !== 'kick').sort((a, b) => a.r - b.r), out = [];
  const pile = (x, z) => {
    const col = []; let y = .012;
    while (rest.length) { const it = rest.at(-1); if (col.length && y + it.d + .046 > HIGHEST) break; rest.pop(); col.push({ ...it, at: [x, y + it.d + .025, z], turn: quirk(it.uid) * 24, lean: 0, blob: [x, y, z, it.r * (col.length ? 1.05 : 1.2)] }); y += it.d + .049; }
    if (!col.length && kicks.length) { const it = kicks.pop(); col.push({ ...it, at: [x, it.d + .037, z], turn: quirk(it.uid) * 24, lean: 0, blob: [x, .012, z, it.r * 1.2] }); }
    return col;
  };
  while (kicks.length || rest.length) {
    const it = kicks.shift();
    if (it) { const lone = !kicks.length && !rest.length; out.push([{ ...it, at: [lone ? -.10 : -.235, it.r + .036, .76], turn: 17, lean: 90, blob: [lone ? -.16 : -.30, .012, .56, it.r * 1.1, false, 1.15] }, ...(lone ? [] : pile(.375, .44))]); }
    else { const a = pile(rest.length > 1 ? -.27 : 0, .52); out.push([...a, ...(rest.length ? pile(.30, .44) : [])]); }
  }
  return out;
}

const SHELF = [1.291, .799];
/** 14인치까지는 위 유리문 장의 선반 두 단에 부채처럼 겹쳐 세우고, 그보다 크면 아래 서랍에 음반처럼 세운다. */
function films(list) {
  const small = list.filter(it => it.r <= 7.01 * IN).sort((a, b) => a.r - b.r), big = list.filter(it => it.r > 7.01 * IN).sort((a, b) => a.r - b.r), a = chunk(small, 12), b = chunk(big, 11);
  const row = (its, floor) => { const r = max(0, ...its.map(it => it.r)), step = its.length > 1 ? min(2 * r + .05, (.88 - 2 * r) / (its.length - 1)) : 0; return its.map((it, k) => ({ ...it, at: [(k - (its.length - 1) / 2) * step, floor + it.r + .008, .095 + k * .026], turn: 0, lean: 81, door: true })); };
  return Array.from({ length: max(a.length, b.length) }, (_, i) => {
    const up = a[i] ?? [], cut = up.length <= 3 ? up.length : up.length >> 1;
    return [...row(up.slice(0, cut), SHELF[0]), ...row(up.slice(cut), SHELF[1]), ...(b[i] ?? []).map((it, k) => ({ ...it, at: [0, .144 + it.r + .012, .578 - k * .046], turn: 0, lean: 80, drawer: 'drawer0' }))];
  });
}

function trinkets(list) {
  const sticks = chunk(list.filter(it => it.kind === 'stick'), 8), bells = list.filter(it => it.kind !== 'stick'), out = [];
  while (sticks.length || bells.length || !out.length) {
    const jar = sticks.shift() ?? [], top = [[.01, .27], [.17, .23], ...(jar.length ? [] : [[-.15, .22], [-.32, .27]])];
    const spots = [...(jar.length ? top : [top[2], top[0], top[3], top[1]]).map(([x, z]) => [x, .80, z]), ...[-.31, -.13, .05, .23].map(x => [x, .27, .24])];
    out.push([...jar.map((it, i) => ({ ...it, jar: i / jar.length, at: [-.24, .815, .20], turn: 0, lean: 0 })),
      ...bells.splice(0, spots.length).map((it, i) => { const [x, y, z] = spots[i]; return { ...it, rest: true, at: [x, y, z], turn: 42 + quirk(it.uid) * 14, lean: 0, blob: [x, y, z + .012, it.r * 1.35] }; })]);
  }
  return out;
}

const FILL = { snare: snares, cymbal: cymbals, drums: tubs, head: films, small: trinkets };
/** 소장한 악기를 가구에 나눠 놓는다. 끼워 둔 헤드는 북에 있으니 서랍에 없다. 빈 가구는 없고, 아무것도 없으면 빈 스네어장 하나. */
export function arrange(gear) {
  const fitted = new Set(gear.map(g => g.head).filter(Boolean)), piles = { snare: [], cymbal: [], drums: [], head: [], small: [] };
  for (const g of gear) {
    const p = product(g.id);
    if (p && !fitted.has(g.uid)) piles[PLACE[p.kind] ?? 'small'].push({ uid: g.uid, kind: p.kind, ...dims(p, g) });
  }
  const bays = Object.entries(piles).flatMap(([type, list]) => (list.length ? FILL[type](list).map((slots, n) => ({
    type, n, eye: EYE[type], slots, name: type === 'small' ? ['stick', 'cowbell'].filter(k => list.some(it => it.kind === k)).map(k => NAMES[k]).join('·') || NAMES.cowbell : NAMES[type] })) : []));
  return bays.length ? bays : [{ type: 'snare', n: 0, eye: EYE.snare, slots: [], name: '' }];
}

// ── 치는 자리 ─────────────────────────────────────────
const CYM = ['hihat', 'crash', 'ride', 'splash', 'china'];
export const isCymbal = kind => CYM.includes(kind);
export const canStrike = kind => kind !== 'head' && kind !== 'stick';
/**
 * 가운데에서 떨어진 정도(far: 0 가운데, 1 가장자리)로 무슨 소리인지 정한다. 세기는 자리마다 정해져 있다.
 * gap은 하이햇이 벌어진 정도 0 | .5 | 1. tone은 악기의 음색에 더하는 값.
 */
export function strokeAt(kind, far, gap = 0) {
  if (kind === 'snare') {
    if (far > .955) return { part: 'snare', art: 'cross', force: .95 };
    if (far > .82) return { part: 'snare', art: 'rimshot', force: 1 };
    return far > .5 ? { part: 'snare', art: 'tap', force: .72, tone: { bright: 2 } } : { part: 'snare', art: 'tap', force: 1 };
  }
  if (['tom', 'floor', 'kick'].includes(kind)) {
    if (far > .955) return { part: 'snare', art: 'cross', force: .8, own: true, tone: { rate: { tom: .9, floor: .78, kick: .66 }[kind] } }; // 테를 치면 나무와 쇠의 딱 소리
    const part = { tom: 'tom1', floor: 'tom2', kick: 'kick' }[kind];
    return far > .55 ? { part, art: 'tap', force: .74, tone: { bright: 3, body: -4 } } : { part, art: 'tap', force: 1 };
  }
  if (kind === 'hihat') {
    if (gap) return { part: 'hihat', art: gap > .5 ? 'open' : 'half', force: far > .6 ? 1 : .8 };
    return far > .78 ? { part: 'hihat', art: 'tap', force: 1, tone: { body: 3 } } : { part: 'hihat', art: 'tap', force: .74, tone: { bright: 2 } };
  }
  if (kind === 'ride') {
    if (far < .27) return { part: 'ride', art: 'bell', force: 1 };
    return far > .84 ? { part: 'crash', art: 'tap', force: .9, tone: { rate: .84, bright: -3 } } : { part: 'ride', art: 'tap', force: .9 };
  }
  if (isCymbal(kind)) {
    if (far < .27) return { part: 'ride', art: 'bell', force: .7, tone: { rate: 1.12, bright: 2 } };
    return far > .66 ? { part: kind, art: 'tap', force: 1 } : { part: kind, art: 'tap', force: .5, tone: { bright: 2 } };
  }
  return far > .5 ? { part: 'cowbell', art: 'tap', force: 1 } : { part: 'cowbell', art: 'tap', force: .7, tone: { rate: 1.06, bright: 3 } }; // 카우벨: 입구 쪽이 크고 낮다
}
/** 악기의 음색 위에 친 자리의 음색을 얹는다. */
export const blend = (a, b = {}) => ({ ...a, rate: (a.rate ?? 1) * (b.rate ?? 1), bright: (a.bright ?? 0) + (b.bright ?? 0), body: (a.body ?? 0) + (b.body ?? 0) });
/** 두 점 사이의 거리(손가락 벌리기) */
export const apart = (a, b) => hypot(a.x - b.x, a.y - b.y);
