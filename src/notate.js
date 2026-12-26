// 악보 쓰기: 손으로 적는 악보를 고치고, pattern.js의 악보로 바꾸고, 소리로 견준다. 화면과 오디오는 모른다.
// 악보 { kind: 'set'|'line', meter, bars: [{ up, down, open?, shut? }] }. up은 손, down은 발. open과 shut은 도돌이표.
// 음표 { base, dot, tup, ticks, heads: [{ k, art }] | null(쉼표), accent, grace, roll, buzz, hand, bar?(온마디쉼표) }
// 마디마다 음표가 앞에서부터 빈틈없이 이어진다. 덜 채운 마디는 뒤쪽이 비어 있다. 고치는 함수는 늘 새 악보를 돌려준다.
import { Q, lengthOf, meterOf, STAFF, finish, strokes, kit, snareLine, kitLine } from './pattern.js';

export const METERS = ['2/4', '3/4', '4/4', '5/4', '6/8', '7/8', '12/8'];
export const VALUES = [1, 2, 4, 8, 16, 32];
export const value = (base, { dot = false, tup = null } = {}) => ({ base, dot, tup, ticks: Math.round(lengthOf({ base, dot, tup })) });
export const canDot = base => base < 32; // 점 32분음은 틱이 나누어떨어지지 않는다
export const canTrip = base => base > 1;
const VALUE_NAME = { 1: '온', 2: '2분', 4: '4분', 8: '8분', 16: '16분', 32: '32분' };
export const valueName = ({ base, dot, tup }, rest) => `${tup ? '셋잇단 ' : dot ? '점' : ''}${VALUE_NAME[base]}${rest ? '쉼표' : '음표'}`;
export const NAMES = { crash: '크래시', hihat: '하이햇', ride: '라이드', tom1: '스몰 톰', snare: '스네어', tom2: '플로어 톰', kick: '킥', pedal: '발 하이햇' };
export const voiceOf = k => (STAFF[k].foot ? 'down' : 'up');
const VOICES = ['up', 'down'], ORDER = Object.keys(STAFF), DRUMS = 'stf';

// ── 저장하는 글 ───────────────────────────────────────
// "8 h h >hsg h 16t s s s" : 길이(점 . 셋잇단 t), 쉼표 -, 온마디쉼표 =
// 음은 [악센트 >][굴리기 ~ | 버즈 z][플램 ' | 드래그 '']악기와 주법[손 R L]. 주법: o 열기 w 반쯤 g 고스트 b 벨 x 크로스 스틱 m 림샷
const ART = { o: 'open', w: 'half', g: 'ghost', b: 'bell', x: 'cross', m: 'rimshot' }, SIGN = Object.fromEntries(Object.entries(ART).map(([a, b]) => [b, a]));
export function read(text, m) {
  const out = [];
  let v = value(4);
  for (const word of (text ?? '').split(/\s+/).filter(Boolean)) {
    const len = word.match(/^(1|2|4|8|16|32)([.t]?)$/), n = word.match(/^(>?)([~z]?)('{0,2})((?:[chrtsfkp][owgbxm]?)+)([RL]?)$/);
    if (len) v = value(Number(len[1]), { dot: len[2] === '.', tup: len[2] === 't' ? 't' : null });
    else if (word === '-') out.push({ ...v, heads: null });
    else if (word === '=') out.push(barRest(m));
    else if (n) out.push({ ...v, heads: [...n[4].matchAll(/([chrtsfkp])([owgbxm]?)/g)].map(([, k, a]) => ({ k, art: ART[a] ?? 'tap' })), accent: n[1] === '>', roll: n[2] === '~', buzz: n[2] === 'z', grace: n[3].length, hand: n[5] || null });
    else throw new Error(`읽을 수 없는 악보: ${word}`);
  }
  return out;
}
export function write(list) {
  let last = '';
  return list.flatMap(e => {
    if (e.bar) return ['='];
    const len = `${e.base}${e.dot ? '.' : e.tup ?? ''}`, head = len === last ? [] : [len];
    last = len;
    return [...head, e.heads ? `${e.accent ? '>' : ''}${e.roll ? '~' : e.buzz ? 'z' : ''}${"'".repeat(e.grace)}${e.heads.map(q => q.k + (SIGN[q.art] ?? '')).join('')}${e.hand ?? ''}` : '-'];
  }).join(' ');
}
export const pack = s => s.bars.map(b => ({ ...(b.up.length && { up: write(b.up) }), ...(b.down.length && { down: write(b.down) }), ...(b.open && { open: true }), ...(b.shut && { shut: true }) }));
export const unpack = ({ kind, meter, bars }) => ({ kind, meter, bars: bars.map(b => ({ ...b, up: read(b.up, meterOf(meter)), down: read(b.down, meterOf(meter)) })) });
export const blank = () => ({ up: [], down: [] });
export const fresh = (kind = 'set', meter = '4/4', bars = 1) => ({ kind, meter, bars: Array.from({ length: bars }, blank) });

// ── 재기 ──────────────────────────────────────────────
const sum = list => list.reduce((n, e) => n + e.ticks, 0);
/** 음표마다 마디 안에서 시작하는 자리를 붙인다. */
export function timed(list) { let at = 0; return list.map(ev => { const x = { at, ev }; at += ev.ticks; return x; }); }
export const isBlank = b => !b.up.length && !b.down.length;
export const hasNotes = s => s.bars.some(b => VOICES.some(v => b[v].some(e => e.heads)));
/** 쓰기 시작한 성부마다 얼마나 비었는지. 빈 마디는 한 마디가 통째로 비었다. */
export function roomOf(bar, m) {
  if (isBlank(bar)) return { up: m.bar };
  return Object.fromEntries(VOICES.filter(v => bar[v].length).map(v => [v, m.bar - sum(bar[v])]));
}
export const isFull = (bar, m) => Object.values(roomOf(bar, m)).every(r => r === 0);
export const endOf = (bar, voice) => sum(bar[voice]);
export const noteAt = (bar, voice, at) => timed(bar[voice]).find(x => x.at === at)?.ev ?? null;

/** 셋잇단은 앞에서부터 모아 보통 음표의 자리로 돌아오는 데서 한 묶음이 닫힌다. */
function groupsOf(list) {
  const out = [];
  let open = null;
  for (const { at, ev } of timed(list)) {
    if (!ev.tup) { open = null; continue; }
    open ??= { from: at };
    open.to = at + ev.ticks;
    if ((open.to - open.from) % 105 === 0) { out.push(open); open = null; }
  }
  return out;
}
const inside = (list, at) => groupsOf(list).find(g => at >= g.from && at < g.to) ?? null;

// ── 쉼표 묶기 ─────────────────────────────────────────
export const barRest = m => ({ ...value(1), ticks: m.bar, heads: null, bar: true });
const beatsOf = m => { let at = 0; return m.groups.map(g => { const x = { from: at, to: at + g }; at += g; return x; }); };
const REST = [1680, 840, 420, 210, 105], REST_BASE = { 1680: 2, 840: 4, 420: 8, 210: 16, 105: 32, 1120: 2, 560: 4, 280: 8, 140: 16, 70: 32 };
/**
 * 빈자리를 쉼표로 채운다. 박이 보이게 나눈다: 한 박을 넘는 쉼표는 박마다 끊고, 박 안에서는 제자리(길이의 배수)에서 시작하는 가장 큰 것을 쓴다.
 * 2분쉼표는 4/4의 앞 반과 뒤 반에만, 점4분쉼표는 6/8처럼 셋으로 나뉘는 한 박에만 쓴다.
 */
export function rests(from, to, m) {
  if (from === 0 && to === m.bar) return [barRest(m)];
  const out = [], half = m.den === 4 && m.num === 4, beats = beatsOf(m);
  let at = from;
  while (at < to) {
    const beat = beats.find(b => at < b.to), len = beat.to - beat.from;
    if (half && at % 1680 === 0 && at + 1680 <= to) { out.push({ ...value(2), heads: null }); at += 1680; continue; }
    if (len === 1260 && at === beat.from && beat.to <= to) { out.push({ ...value(4, { dot: true }), heads: null }); at = beat.to; continue; }
    const top = Math.min(to, beat.to), v = REST.find(r => r <= len && (at - beat.from) % r === 0 && at + r <= top);
    out.push({ ...value(REST_BASE[v]), heads: null });
    at += v;
  }
  return out;
}
/** 셋잇단 묶음 안의 빈자리 */
function tripRests(from, to, g) {
  const out = [];
  for (let at = from; at < to;) {
    const v = [1120, 560, 280, 140, 70].find(r => (at - g.from) % r === 0 && at + r <= to);
    out.push({ ...value(REST_BASE[v], { tup: 't' }), heads: null });
    at += v;
  }
  return out;
}
const LONGS = [1, 2, 4, 8, 16, 32].flatMap(b => [canDot(b) && value(b, { dot: true }), value(b)]).filter(Boolean).sort((a, b) => b.ticks - a.ticks);
/** 이만큼 남았을 때 들어가는 가장 긴 음표 */
export const longest = (room, tup = null) => (tup ? VALUES.filter(canTrip).map(b => value(b, { tup })) : LONGS).find(v => v.ticks <= room) ?? null;
/** 음 하나를 정해진 자리에 맞춰 줄인다. 북은 소리가 이어지지 않으니 남는 곳은 쉼표로 적어도 똑같이 들린다. */
function shorten(ev, from, to, m) {
  if (!ev.heads) return rests(from, to, m);
  const v = longest(to - from);
  return [{ ...ev, ...v }, ...rests(from + v.ticks, to, m)];
}

// ── 음표 놓기 ─────────────────────────────────────────
/** 셋잇단 묶음이 놓일 곳을 찾는다. 이미 있는 묶음에 들어가면 그 묶음, 아니면 박에 맞춘 새 묶음. 놓을 수 없으면 null */
function tripHome(list, at, ticks, m) {
  const known = groupsOf(list), old = known.find(g => at >= g.from && at < g.to), span = ticks * 3, step = Math.min(span, Q);
  if (old && at + ticks <= old.to) return (at - old.from) % 70 ? null : old;
  if (old && span > Q) return null; // 16분 셋잇단은 한 박까지 넓어지지만 그 너머로는 넓히지 않는다
  for (let from = Math.floor(at / step) * step; from >= 0 && at - from < span; from -= step) {
    if ((at - from) % (old ? 70 : ticks)) continue;
    const g = { from, to: from + span };
    return at + ticks > g.to || g.to > m.bar || known.some(x => x.from < g.from && x.to > g.from) ? null : g;
  }
  return null;
}
/** 묶음 안의 음들을 셋잇단 길이로 다시 적는다. 사이는 쉼표 */
function regroup(notes, g) {
  const out = [];
  let p = g.from;
  notes.forEach(({ at, ev, fixed }, i) => {
    const room = (notes[i + 1]?.at ?? g.to) - at, v = fixed || ev.tup && ev.ticks <= room ? ev : { ...ev, ...longest(Math.min(room, ev.ticks), 't') };
    out.push(...tripRests(p, at, g), v);
    p = at + v.ticks;
  });
  return [...out, ...tripRests(p, g.to, g)];
}
/**
 * at 자리에 음표나 쉼표 하나를 놓는다. 그 자리에 있던 것은 덮고, 걸친 것은 줄이고, 앞이 비었으면 쉼표로 채운다.
 * 들어가지 않으면 { over: 남은 길이 }, 셋잇단을 시작할 수 없는 자리면 { bad: true }
 */
function lay(list, m, at, item) {
  const all = timed(list), end = sum(list), known = groupsOf(list), host = inside(list, at);
  let g = { from: at, to: at + item.ticks }, mid = [item];
  if (item.tup || host && at > host.from || at % 105) { // 묶음 한가운데나 다른 성부의 셋잇단에 맞춰 적는 음도 셋잇단이 된다
    item = { ...item, ...value(item.base, { tup: 't' }) };
    g = canTrip(item.base) ? tripHome(list, at, item.ticks, m) : null;
    if (!g) return host && canTrip(item.base) && (at - host.from) % 70 === 0 ? { over: host.to - at, tup: 't' } : { bad: true };
    const to = at + item.ticks, keep = all.filter(x => x.ev.heads && x.at >= g.from && x.at < g.to && (x.at - g.from) % 70 === 0 && (x.at < at || x.at >= to));
    mid = regroup([...keep.filter(x => x.at < at), { at, ev: item, fixed: true }, ...keep.filter(x => x.at >= to)], g);
  } else if (g.to > m.bar) return { over: m.bar - at };
  const out = [];
  for (const x of all) { // 앞쪽: 그대로 두거나 줄인다
    if (x.at >= g.from) break;
    out.push(...(x.at + x.ev.ticks <= g.from ? [x.ev] : shorten(x.ev, x.at, g.from, m)));
  }
  if (end < g.from) out.push(...rests(end, g.from, m));
  out.push(...mid);
  if (end > g.to) { // 뒤쪽: 걸친 음이나 묶음은 쉼표가 된다
    const cut = known.find(x => g.to > x.from && g.to < x.to), keep = all.filter(x => x.at >= (cut?.to ?? g.to)), first = keep[0]?.at ?? end;
    if (first > g.to) out.push(...rests(g.to, first, m));
    out.push(...keep.map(x => x.ev));
  }
  return { list: out, end: at + item.ticks };
}

const withBar = (s, i, bar) => ({ ...s, bars: s.bars.map((b, j) => (j === i ? bar : b)) });
const withVoice = (s, i, voice, list) => withBar(s, i, { ...s.bars[i], [voice]: list });
/** g가 차지한 자리를 다른 음표들로 바꾼다. */
const patch = (list, g, mid) => [...timed(list).filter(x => x.at < g.from).map(x => x.ev), ...mid, ...timed(list).filter(x => x.at >= g.to).map(x => x.ev)];
const swap = (list, at, ev) => timed(list).map(x => (x.at === at ? ev : x.ev));
const byLine = heads => [...heads].sort((a, b) => ORDER.indexOf(a.k) - ORDER.indexOf(b.k));
const NOTE = { accent: false, roll: false, buzz: false, grace: 0, hand: null };

/**
 * 커서 자리에 악기 하나를 적는다. 이미 음이 있으면 겹치고, 벌써 있는 악기면 길이만 맞춘다.
 * 돌려주는 것: { score, voice, at, end(다음에 쓸 자리) } 또는 { over } { bad }
 */
export function put(s, { bar, at }, { k, hand = null }, v) {
  const m = meterOf(s.meter);
  if (bar === s.bars.length) s = { ...s, bars: [...s.bars, blank()] };
  const voice = voiceOf(k), list = s.bars[bar][voice], old = noteAt(s.bars[bar], voice, at);
  if (old?.heads) {
    const mine = old.heads.some(q => q.k === k), done = ev => ({ score: withVoice(s, bar, voice, swap(list, at, ev)), voice, at, end: at + old.ticks });
    if (!mine) return done({ ...old, heads: byLine([...old.heads, { k, art: 'tap' }]) });
    if (old.base !== v.base || old.dot !== v.dot) return resize(hand ? withVoice(s, bar, voice, swap(list, at, { ...old, hand })) : s, { bar, voice, at }, v);
    if (hand && hand !== old.hand) return done({ ...old, hand });
    return { score: s, voice, at, end: at + old.ticks };
  }
  const r = lay(list, m, at, { ...NOTE, heads: [{ k, art: 'tap' }], hand, ...v });
  if (!r.list) return r;
  return { score: withVoice(s, bar, voice, r.list), voice, at, end: r.end };
}
const bare = ({ base, dot, tup, ticks }) => ({ base, dot, tup, ticks });

export function putRest(s, { bar, at }, voice, v) {
  const m = meterOf(s.meter);
  if (bar === s.bars.length) s = { ...s, bars: [...s.bars, blank()] };
  if (v.base === 1 && at === 0 && !v.dot) return { score: withVoice(s, bar, voice, [barRest(m)]), voice, at, end: m.bar };
  const r = lay(s.bars[bar][voice], m, at, { ...v, heads: null });
  if (!r.list) return r;
  return { score: withVoice(s, bar, voice, r.list), voice, at, end: r.end };
}

/** 음의 길이를 바꾼다. 늘리면 뒤를 덮고, 줄이면 남는 곳에 쉼표가 온다(마지막 음이면 비운다). */
export function resize(s, { bar, voice, at }, v) {
  const m = meterOf(s.meter), list = s.bars[bar][voice], old = noteAt(s.bars[bar], voice, at), g = inside(list, at);
  if (!old?.heads) return { bad: true };
  if (g && !v.tup) { // 셋잇단을 풀면 고른 음이 묶음의 첫 자리로 간다
    at = g.from;
    s = withVoice(s, bar, voice, patch(list, g, rests(g.from, g.to, m)));
  }
  const now = s.bars[bar][voice], last = !v.tup && at + old.ticks >= sum(now), r = lay(now, m, at, { ...old, ...v });
  if (!r.list) return r;
  return { score: withVoice(s, bar, voice, last ? timed(r.list).filter(x => x.at < r.end).map(x => x.ev) : r.list), voice, at, end: r.end };
}

/** 음을 지운다. 마디 끝의 것은 자리까지 비우고, 가운데 것은 쉼표로 바꾼다. k를 주면 겹친 음에서 그 악기만 뺀다. */
export function erase(s, { bar, voice, at, k = null }) {
  const list = s.bars[bar][voice], old = noteAt(s.bars[bar], voice, at), end = sum(list);
  if (!old) return s;
  if (k && old.heads?.length > 1) return withVoice(s, bar, voice, swap(list, at, { ...old, heads: old.heads.filter(q => q.k !== k) }));
  const next = swap(list, at, { ...bare(old), heads: null, ...(old.bar && { bar: true }) }), g = inside(next, at), all = timed(next);
  if (g && all.every(x => x.at < g.from || x.at >= g.to || !x.ev.heads)) { // 쉼표만 남은 셋잇단은 푼다
    return withVoice(s, bar, voice, patch(next, g, g.to === end ? [] : rests(g.from, g.to, meterOf(s.meter))));
  }
  return withVoice(s, bar, voice, !g && at + old.ticks === end ? next.slice(0, -1) : next);
}

// ── 주법 ──────────────────────────────────────────────
/** 기호마다 붙을 수 있는 악기. head는 음표머리 하나에, 나머지는 음표에 붙는다. */
export const MARKS = {
  accent: { name: '악센트', on: ORDER.join('') }, ghost: { name: '고스트', on: `${DRUMS}k`, head: true }, flam: { name: '플램', on: DRUMS, grace: 1 }, drag: { name: '드래그', on: DRUMS, grace: 2 },
  open: { name: '오픈', on: 'h', head: true }, half: { name: '하프 오픈', on: 'h', head: true }, roll: { name: '롤', on: 'crtsf' }, buzz: { name: '버즈', on: DRUMS },
  cross: { name: '크로스 스틱', on: 's', head: true }, rimshot: { name: '림샷', on: 's', head: true }, bell: { name: '벨', on: 'r', head: true },
};
const hostOf = (ev, id) => { const fits = ev?.heads?.filter(q => MARKS[id].on.includes(q.k)) ?? []; return fits.find(q => DRUMS.includes(q.k)) ?? fits[0] ?? null; };
export const canMark = (ev, id) => Boolean(hostOf(ev, id));
export function hasMark(ev, id) {
  const { head, grace } = MARKS[id];
  return Boolean(ev?.heads) && (head ? ev.heads.some(q => q.art === id) : grace ? ev.grace === grace : Boolean(ev[id]));
}
/** 기호를 붙이거나 뗀다. 함께 쓸 수 없는 것(악센트와 고스트, 롤과 버즈)은 앞의 것을 뗀다. */
export function toggleMark(s, { bar, voice, at }, id) {
  const old = noteAt(s.bars[bar], voice, at), host = hostOf(old, id);
  if (!host) return s;
  const on = !hasMark(old, id), ev = { ...old, heads: old.heads.map(q => ({ ...q })) }, { head, grace } = MARKS[id];
  if (head) for (const q of ev.heads) if (q.k === host.k) q.art = on ? id : 'tap';
  if (grace) ev.grace = on ? grace : 0;
  if (!head && !grace) ev[id] = on;
  if (on && id === 'ghost') Object.assign(ev, { accent: false, grace: 0 });
  if (on && (id === 'accent' || grace)) for (const q of ev.heads) if (q.art === 'ghost') q.art = 'tap';
  if (on && id === 'roll') ev.buzz = false;
  if (on && id === 'buzz') ev.roll = false;
  return withVoice(s, bar, voice, swap(s.bars[bar][voice], at, ev));
}
export const setHand = (s, { bar, voice, at }, hand) => { const old = noteAt(s.bars[bar], voice, at); return old?.heads ? withVoice(s, bar, voice, swap(s.bars[bar][voice], at, { ...old, hand: old.hand === hand ? null : hand })) : s; };

// ── 마디 ──────────────────────────────────────────────
const bars = (s, list) => ({ ...s, bars: list });
export const addBar = (s, i) => bars(s, s.bars.toSpliced(i, 0, blank()));
/** from부터 to까지를 바로 뒤에 한 번 더 적는다. */
export const copyBars = (s, from, to) => bars(s, s.bars.toSpliced(to + 1, 0, ...s.bars.slice(from, to + 1)));
export const dropBar = (s, i) => bars(s, s.bars.length > 1 ? s.bars.toSpliced(i, 1) : [blank()]);
export const clearBar = (s, i) => withBar(s, i, { ...s.bars[i], ...blank() });
export const toggleRepeat = (s, i, side) => withBar(s, i, { ...s.bars[i], [side]: !s.bars[i][side] });
/** 덜 채운 성부를 쉼표로 마저 채운다. */
export function fillBar(s, i) {
  const m = meterOf(s.meter), bar = { ...s.bars[i] };
  if (isBlank(bar)) bar.up = [barRest(m)];
  else for (const v of VOICES) if (bar[v].length) bar[v] = [...bar[v], ...(sum(bar[v]) < m.bar ? rests(sum(bar[v]), m.bar, m) : [])];
  return withBar(s, i, bar);
}

// ── 커서가 설 자리 ────────────────────────────────────
/** 고른 음표로 쓸 수 있는 자리들. 이미 적은 음의 시작과 끝은 늘 들어간다. */
export function stops(bar, m, v) {
  const step = v.tup ? v.ticks : v.dot ? v.ticks / 3 : Math.min(v.ticks, m.groups[0] === 1260 ? 420 : Q), out = new Set();
  for (let at = 0; at < m.bar; at += step) out.add(Math.round(at));
  for (const voice of VOICES) for (const x of timed(bar[voice])) { out.add(x.at); out.add(x.at + x.ev.ticks); }
  out.delete(m.bar);
  return [...out].sort((a, b) => a - b);
}
/** 누른 자리에서 가장 가까운 곳. 이미 있는 음 쪽으로 조금 끌린다. */
export function snap(t, bar, m, v) {
  const notes = new Set(VOICES.flatMap(x => timed(bar[x]).map(y => y.at)));
  return stops(bar, m, v).reduce((best, at) => { const d = Math.abs(at - t) * (notes.has(at) ? 0.7 : 1); return d < best.d ? { at, d } : best; }, { at: 0, d: Infinity }).at;
}

// ── 그리고 치기 ───────────────────────────────────────
const SHAPE = { head: { 1: 'whole', 2: 'half' }, x: { 1: 'xWhole', 2: 'xHalf' }, diamond: { 1: 'diamondWhole', 2: 'diamondHalf' } };
const shapeOf = (k, art, base) => { const g = art === 'cross' ? 'x' : art === 'bell' ? 'diamond' : STAFF[k].glyph; return SHAPE[g][base] ?? g; };
/** 그리고 칠 수 있는 악보(pattern.js)로 바꾼다. 꼬리는 박마다 묶는다. */
export function toScore(s) {
  const m = meterOf(s.meter), beats = beatsOf(m), beatAt = at => Math.max(0, beats.findIndex(b => at < b.to));
  const out = s.bars.map((bar, i) => {
    const voices = VOICES.map(dir => {
      const list = bar[dir], groups = groupsOf(list);
      const notes = timed(list).map(({ at, ev }) => {
        const g = groups.find(x => at >= x.from && at < x.to), beam = i * 100 + beatAt(g ? g.from : at);
        const n = { at, ticks: ev.ticks, base: ev.base, dot: ev.dot, tup: ev.tup, beam, ...(g && { trip: g.to - g.from < 420 ? `${beam}:${g.from}` : beam }) };
        if (!ev.heads) return { ...n, rest: true, full: ev.bar };
        const main = ev.grace || ev.roll || ev.buzz ? hostOf(ev, 'flam') ?? ev.heads[0] : null; // 꾸밈음과 굴리기는 북에 붙는다
        const heads = (main ? [main, ...ev.heads.filter(q => q !== main)] : ev.heads), drum = hostOf(ev, 'flam');
        return { ...n, accent: ev.accent, roll: ev.roll, buzz: ev.buzz, hand: ev.hand, grace: Array(ev.grace).fill(ev.hand === 'L' ? 'R' : 'L'),
          heads: heads.map(q => ({ part: STAFF[q.k].part, y: STAFF[q.k].y, art: ev.accent && q.art === 'tap' && (!drum || drum === q) ? 'accent' : q.art, glyph: shapeOf(q.k, q.art, ev.base) })) };
      });
      return { dir, notes };
    });
    const ends = VOICES.map(v => sum(bar[v])).filter(t => t > 0 && t < m.bar);
    return { meter: m, ticks: m.bar, voices, open: bar.open, shut: bar.shut, spots: ends };
  });
  return finish({ meter: m, bars: out, single: s.kind === 'line' });
}

/** 도돌이표를 따라 치는 차례. 뒤쪽이 통째로 비었으면 치지 않는다. */
export function playOrder(s) {
  const last = s.bars.findLastIndex(b => !isBlank(b)), out = [];
  for (let i = 0, start = 0, again = false; i <= last; i++) {
    if (s.bars[i].open && !again) start = i;
    out.push(i);
    if (!s.bars[i].shut) continue;
    if (again) { again = false; start = i + 1; } else { again = true; i = start - 1; }
  }
  return out;
}
/** 악보에서 마디를 골라 차례대로 이어 붙인다. 음의 번호는 그대로라 원래 악보 위에서 짚어 줄 수 있다. */
export function sequence(score, order) {
  const parts = order.map(i => score.bars[i]), hits = [], out = [];
  let start = 0;
  for (const b of parts) {
    out.push({ ...b, start });
    for (const h of score.hits) if (h.at >= b.start && h.at < b.start + b.ticks) hits.push({ ...h, at: h.at - b.start + start });
    start += b.ticks;
  }
  return { ...score, bars: out, hits, ticks: start };
}

// ── 말로 옮기기 ───────────────────────────────────────
const ORDINAL = ['첫째', '둘째', '셋째', '넷째', '다섯째', '여섯째', '일곱째', '여덟째'];
export function placeText(at, m) {
  const i = Math.max(0, beatsOf(m).findIndex(b => at < b.to)), beat = beatsOf(m)[i], off = at - beat.from, len = beat.to - beat.from;
  if (!off) return `${i + 1}박`;
  if (len === 1260 && off % 420 === 0) return `${i + 1}박의 ${ORDINAL[off / 420]} 8분`;
  if (off === 420) return `${i + 1}박 반`;
  for (const [unit, name] of [[280, '셋잇단'], [210, '16분'], [140, '여섯잇단'], [105, '32분']]) if (off % unit === 0) return `${i + 1}박의 ${ORDINAL[off / unit] ?? `${off / unit + 1}번째`} ${name}`;
  return `${i + 1}박 뒤쪽`;
}
const COUNT = ['', '하나', '둘', '셋', '넷', '다섯', '여섯', '일곱'];
/** 길이를 박으로 말한다: 2박 반, 16분 셋 */
export function spanText(ticks, m) {
  const pulse = m.groups[0] === 1260 ? 1260 : Q, n = Math.floor(ticks / pulse), left = ticks % pulse, name = pulse === 1260 && left % 420 === 0 ? `8분 ${COUNT[left / 420]}` : left === 420 ? '반 박' : left % 210 === 0 ? `16분 ${COUNT[left / 210]}` : `32분 ${COUNT[Math.round(left / 105)] ?? Math.round(left / 105)}`;
  if (!left) return `${n}박`;
  if (!n) return name;
  return left === 420 && pulse === Q ? `${n}박 반` : `${n}박과 ${name}`;
}
const tail = (word, a, b) => { const c = word.charCodeAt(word.length - 1) - 0xac00; return word + (c >= 0 && c % 28 ? a : b); };

// ── 채점 ──────────────────────────────────────────────
const TAGS = { accent: '악센트', ghost: '고스트', open: '오픈', half: '하프 오픈', flam: '플램', drag: '드래그', buzz: '버즈', cross: '크로스 스틱', rimshot: '림샷', bell: '벨' };
/** 악보에서 들리는 것만 뽑는다. 음표의 길이는 보지 않으므로 8분음표 + 8분쉼표는 4분음표와 같다. */
function heard(score) {
  const notes = new Map(), out = new Map();
  for (const b of score.bars) for (const v of b.voices) for (const n of v.notes) notes.set(n.id, { n, at: b.start + n.at });
  for (const h of score.hits) {
    if (h.early) continue;
    const { n, at } = notes.get(h.note), first = h.at === at, head = n.heads.find(q => q.part === h.part), tags = [];
    if (h.art === 'buzz' && !first) continue; // 길게 비비는 버즈는 소리 하나로 센다
    if (first) {
      if (['ghost', 'open', 'half', 'cross', 'rimshot', 'bell'].includes(head.art)) tags.push(head.art);
      if (h.art === 'buzz') tags.push('buzz');
      if (n.grace?.length && head === n.heads[0]) tags.push(n.grace.length > 1 ? 'drag' : 'flam');
    }
    const at0 = Math.round(h.at);
    out.set(`${h.part}@${at0}`, { at: at0, part: h.part, note: h.note, tags, loud: first && (n.accent || n.heads.some(q => q.art === 'accent' || q.art === 'rimshot')) });
  }
  return out;
}
/**
 * want(원래 악보)와 got(적은 악보)을 견준다.
 * hits: right 맞음, miss 빠짐, extra 더 있음, moved 때가 다름(to가 원래 자리), swapped 악기가 다름(toPart가 원래 악기)
 */
export function grade(want, got) {
  const a = heard(want), b = heard(got), hits = [], marks = [];
  for (const [key, w] of a) { const g = b.get(key); if (g) hits.push({ kind: 'right', at: w.at, part: w.part, note: g.note, w, g }); }
  let miss = [...a].filter(([k]) => !b.has(k)).map(([, w]) => w), extra = [...b].filter(([k]) => !a.has(k)).map(([, g]) => g);
  const pair = (test, make) => {
    const list = miss.flatMap(w => extra.filter(g => test(w, g)).map(g => ({ w, g, d: Math.abs(w.at - g.at) }))).sort((x, y) => x.d - y.d);
    for (const { w, g } of list) if (miss.includes(w) && extra.includes(g)) { miss = miss.filter(x => x !== w); extra = extra.filter(x => x !== g); hits.push({ ...make(w, g), note: g.note, w, g }); }
  };
  pair((w, g) => w.part === g.part && Math.abs(w.at - g.at) <= Q / 2, (w, g) => ({ kind: 'moved', at: g.at, to: w.at, part: w.part }));
  pair((w, g) => w.at === g.at, (w, g) => ({ kind: 'swapped', at: g.at, part: g.part, toPart: w.part }));
  hits.push(...miss.map(w => ({ kind: 'miss', at: w.at, part: w.part })), ...extra.map(g => ({ kind: 'extra', at: g.at, part: g.part, note: g.note })));
  // 작은 것: 때와 악기가 맞은 소리에서만 견준다. 악센트는 같은 때에 한 번만 센다
  let have = 0, all = 0;
  const loud = new Map();
  for (const { kind, w, g } of hits) {
    if (kind !== 'right') continue;
    for (const tag of new Set([...w.tags, ...g.tags])) { all += 1; const x = w.tags.includes(tag), y = g.tags.includes(tag); if (x && y) have += 1; else marks.push({ at: w.at, part: w.part, note: g.note, tag, kind: x ? 'miss' : 'extra' }); }
    const l = loud.get(w.at) ?? { w: false, g: false, part: w.part, note: g.note };
    loud.set(w.at, { ...l, w: l.w || w.loud, g: l.g || g.loud });
  }
  for (const [at, { w, g, part, note }] of loud) if (w || g) { all += 1; if (w && g) have += 1; else marks.push({ at, part, note, tag: 'accent', kind: w ? 'miss' : 'extra' }); }
  hits.sort((x, y) => x.at - y.at);
  marks.sort((x, y) => x.at - y.at);
  return { right: hits.filter(x => x.kind === 'right').length, total: hits.length, hits: hits.map(({ w, g, ...x }) => x), marks, detail: { right: have, total: all } };
}

/** 어디가 어떻게 다른지 한 줄씩. 한 마디에서 같은 일이 세 번 넘으면 묶는다. */
export function report(result, m) {
  const rows = [], bar = at => Math.floor(at / m.bar), where = at => `${bar(at) + 1}마디 ${placeText(at % m.bar, m)}`;
  const text = {
    miss: x => `${tail(NAMES[x.part], '이', '가')} 빠졌어`, extra: x => `${tail(NAMES[x.part], '이', '가')} 더 있어`,
    moved: x => `${tail(NAMES[x.part], '을', '를')} ${spanOf(x)} ${x.at > x.to ? '늦게' : '일찍'} 적었어`, swapped: x => `${tail(NAMES[x.toPart], '을', '를')} ${tail(NAMES[x.part], '으로', '로')} 적었어`,
  };
  const spanOf = x => { const d = Math.abs(x.at - x.to); return d % 105 ? '조금' : spanText(d, m); };
  const many = { miss: '빠졌어', extra: '더 있어' };
  const groups = new Map();
  for (const x of result.hits) {
    if (x.kind === 'right') continue;
    const at = x.kind === 'moved' ? x.to : x.at, key = many[x.kind] ? `${bar(at)}:${x.kind}:${x.part}` : `${at}:${x.kind}:${x.part}`;
    groups.set(key, [...(groups.get(key) ?? []), { ...x, spot: at }]);
  }
  for (const list of groups.values()) {
    if (list.length > 2) rows.push({ bar: bar(list[0].spot), at: list[0].spot, text: `${bar(list[0].spot) + 1}마디: ${NAMES[list[0].part]} ${list.length}번이 ${many[list[0].kind]}` });
    else for (const x of list) rows.push({ bar: bar(x.spot), at: x.spot, text: `${where(x.spot)}: ${text[x.kind](x)}` });
  }
  const small = new Map();
  for (const x of result.marks) { const key = `${bar(x.at)}:${x.tag}:${x.kind}`; small.set(key, [...(small.get(key) ?? []), x]); }
  for (const list of small.values()) {
    const [x] = list, name = tail(TAGS[x.tag], '이', '가'), verb = x.kind === 'miss' ? '빠졌어' : '더 있어';
    if (list.length > 2) rows.push({ bar: bar(x.at), at: x.at, small: true, text: `${bar(x.at) + 1}마디: ${TAGS[x.tag]} ${list.length}개가 ${verb}` });
    else for (const y of list) rows.push({ bar: bar(y.at), at: y.at, small: true, text: `${where(y.at)}: ${NAMES[y.part]} ${name} ${verb}` });
  }
  return rows.sort((x, y) => x.at - y.at);
}

// ── 받아 적기 문제 ────────────────────────────────────
/** 편집기로 적을 수 있는 악보인지: 다섯·일곱잇단, 길게 비비는 버즈, 너무 긴 것은 뺀다. */
export const canWrite = score => score.bars.length <= 4 && score.bars.every(b => b.voices.every(v => v.notes.every(n => [null, 't', undefined].includes(n.tup) && !(n.buzz && n.ticks > Q / 2))));
/** 마디가 박자표의 반인 루디먼트는 2/4로 센다. */
export const realMeter = score => { const { num, den, bar } = score.meter, t = score.bars[0].ticks; return t === bar ? `${num}/${den}` : `${t / Q}/4`; };
/** 받아 적기 어려운 정도 1~5. 들어야 할 것의 가짓수로 정한다. */
export function levelOf(score) {
  const notes = score.bars.flatMap(b => b.voices.flatMap(v => v.notes)).filter(n => !n.rest), hits = score.hits.filter(h => !h.early);
  const parts = new Set(hits.map(h => h.part)).size, arts = new Set(notes.flatMap(n => n.heads.map(q => q.art)).filter(x => !['tap', 'accent'].includes(x)));
  const has = f => (notes.some(f) ? 1 : 0), off = new Set(hits.filter(h => h.part !== 'hihat' && h.part !== 'ride' && Math.round(h.at) % 420).map(h => h.at % Q)).size;
  const points = (parts - 1) * 1.2 + off * 0.8 + arts.size + has(n => n.grace?.length) * 2 + has(n => n.roll) * 1.5 + has(n => n.tup) * 1.5 + has(n => n.base === 32) * 2 + (score.bars.length - 1) + has(n => n.accent) * 0.8;
  return [2, 4, 5.6, 7.4].filter(x => points >= x).length + 1;
}
/** 루디먼트의 반쪽 마디도 제 박자표로 센 악보 */
export const honest = score => { const m = meterOf(realMeter(score)); return { ...score, meter: m, bars: score.bars.map(b => ({ ...b, meter: m })) }; };
/** 그 자리에서 만드는 문제. 세트와 스네어 한 줄이 나올 수 있는 난이도가 다르다. */
const NEW = { line: { 1: r => snareLine(r() < 0.5 ? 1 : 2, 2, r), 2: r => snareLine(3, 2, r), 3: r => snareLine(4, 2, r) }, set: { 3: r => kitLine(4, 1, r), 4: r => kitLine(4, 2, r), 5: r => kitLine(5, 2, r) } };
/**
 * 받아 적을 문제 하나를 고른다. pool: [{ id, score, bpm }], kind: 'all' | 'line'(스네어 한 줄) | 'set'
 * 셋 중 하나는 새로 만든 악보라 외워서 맞힐 수 없다.
 */
export function pickQuestion(pool, { level, kind = 'all', skip = null }, rng = Math.random) {
  const pick = list => list[Math.floor(rng() * list.length)];
  const fits = pool.filter(x => x.id !== skip && (kind === 'all' || (kind === 'line') === Boolean(x.score.single)) && canWrite(x.score) && levelOf(x.score) === level);
  const kinds = (kind === 'all' ? ['line', 'set'] : [kind]).filter(k => NEW[k][level]);
  if (kinds.length && (!fits.length || rng() < (level === 1 ? 0.7 : 0.34))) {
    const k = pick(kinds), made = NEW[k][level](rng);
    return { id: `new:${level}`, kind: k, score: k === 'line' ? strokes(made) : kit(made), bpm: 70 };
  }
  const { id, score, bpm } = pick(fits.length ? fits : pool.filter(x => canWrite(x.score)));
  return { id, kind: score.single ? 'line' : 'set', score: honest(score), bpm };
}
