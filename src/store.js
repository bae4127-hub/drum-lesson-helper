// 저장되는 모든 자료와 돈 규칙. 화면과 오디오는 모른다.
import { GOODS, goodsOf, isTool } from './play/goods.js';
import { dayKey, addDays, daysBetween, spell } from './time.js';
import { defaultRhythm, fullRhythm } from './sequencer.js';
import { PASS_PAY, CONFIRM_PAY, WON_PER_POINT, SKINS, payFor } from './game.js';
import { PRODUCTS, product, setMade, spotOf, isDrum, onFloor, inches, LEGACY, headFits, headsFor, toneOf, HEAD_LIFE } from './gear.js';
import { THEMES, themeOf } from './themes.js';
import { shippingFee, costOf, trackOf, orderName, REQUESTS } from './shop.js';

export const TASK_SECONDS = 300;
export const GOAL_MAX = 600; // 하루 목표는 10시간까지

let seq = 0;
/** 와이파이(http) 시험 접속에서도 되도록 crypto.randomUUID를 쓰지 않는다. */
export const newId = () =>
  `${Date.now().toString(36)}-${(seq++).toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

export const createState = () => ({
  version: 1,
  settings: { name: '', lessonDay: null, goalMinutes: 30 }, // 하루 목표는 GOAL_MAX분까지
  lessons: [], // 레슨 노트: { id, date, note(직접 쓴 글), transcript, audio }
  noteDraft: null, // 쓰다 만 노트: { date, step, note, todos }
  tasks: [],
  sessions: [],
  currency: 'won', // 없으면 점수를 쓰던 때의 자료
  ledger: [], // 통장: { id, amount(원), note, at }
  wish: null, // 돈을 모아 사려는 상품. 고르기 전에는 비어 있다
  cart: [], // { id, finish, size, head(함께 끼워 올 헤드) }
  orders: [], // 주문: { id, at, items: [{ id, finish, size, head, price }], fee, total, request, canceledAt, openedAt, told, before(되돌릴 때 돌려놓을 장바구니와 목표) }
  seen: [], // 최근에 본 상품. 새 것부터 SEEN_MAX개
  live: null,
  pending: [], // 정산하기 전의 연습: { id, taskId, itemId, startedAt, seconds, bars, startBpm, endBpm }
  draft: null, // 정산하다 만 글: { memo, feel, learned }
  diary: [], // 정산할 때 쓴 글: { id, at, day, seconds, bars, memo, feel, learned }
  rhythm: defaultRhythm(),
  presets: [], // v9까지 있던 재생목록. 지금은 쓰지 않지만 저장된 것은 그대로 둔다
  lists: [{ id: 'main', name: '기본' }],
  listId: 'main',
  stage: { auto: false, now: false },
  gear: [], // 소장한 악기: { uid, id, finish, size, at, paid, head(북에 끼운 헤드의 uid), hits(헤드가, 북이면 원래 끼워져 온 헤드가 맞은 횟수), stored(보관함에 넣어 숨겼으면 true) }
  stick: null, // 손에 쥔 스틱의 uid. 없으면 이름 없는 기본 스틱
  setup: [], // 무대에 놓은 악기: { uid, x, z, h, lean, face }. 몇 개든, 어디든
  racks: {}, // 심벌장에서 사람이 고른 자리: { uid: [단, x] }. 옮긴 적이 없으면 비어 있다
  trial: null, // 임시로 모든 악기와 택배를 써 보는 동안: { on, full, setup(원래 무대) }
  play: null, // 놀이방의 작업대: play/works.js의 save()
  playAt: null, // 놀이방에 마지막으로 있던 때. 나가고 10분이 지나면 작업대를 비운다
  shed: { trial: true, tools: [], stock: {}, pick: {} }, // 철물점: 임시로 모두 쓰는 중인가, 산 도구, 남은 재료 { id: 수 }, 갈래마다 고른 도구
  made: [], // 놀이방에서 만든 악기: { id, kind, type, inch, depth, note, data }
  themes: [], // 산 테마
  theme: null, // 쓰는 테마. null이면 기본 테마
  skins: ['march'], // v6까지의 앱 색. 산 것은 테마 목록에서 계속 쓸 수 있다
  skin: 'march',
  learn: { step: 1, items: {}, ear: { right: 0, total: 0 }, read: [], exam: [],
    seat: 'eyes', grip: 'thumb', // 지금은 쓰지 않는다. 예전 기록에 있던 값만 지킨다
    writing: [], // 악보 쓰는 법에서 끝낸 단계의 id
    dictation: [] }, // 받아 적기: { at, itemId(만들어 낸 문제는 new:난이도), right, total, tries }
  scores: [], // 직접 쓴 악보: { id, name, kind, meter, bpm, bars, at }. 마디 적는 법은 notate.js
});

/** 불러온 자료에 빠진 칸을 채운다. 형식이 다르면 null. 지금은 쓰지 않는 칸(비트, 앨범, 앱 모습 등)도 버리지 않고 그대로 둔다. */
export function restore(raw) {
  if (!raw || typeof raw !== 'object' || raw.version !== 1) return null;
  const base = createState();
  const out = { ...raw, ...base };
  for (const key of Object.keys(base)) {
    if (raw[key] === undefined) continue;
    if (Array.isArray(base[key]) !== Array.isArray(raw[key])) return null;
    out[key] = raw[key];
  }
  setMade(out.made);
  if (raw.currency !== 'won') { out.currency = 'won'; out.ledger = out.ledger.map(e => ({ ...e, amount: e.amount * WON_PER_POINT })); }
  out.settings = { ...base.settings, ...raw.settings };
  out.rhythm = fullRhythm(raw.rhythm);
  out.stage = { ...base.stage, ...raw.stage };
  out.learn = { ...base.learn, ...raw.learn };
  out.shed = { ...base.shed, ...raw.shed };
  if (!out.lists.length) out.lists = base.lists;
  out.presets = out.presets.map(p => ({ bars: 8, list: 'main', ...p, rhythm: fullRhythm(p.rhythm) }));
  if (!raw.gear && Array.isArray(raw.owned)) adopt(out, raw.owned);
  out.setup = out.setup.filter(x => out.gear.some(g => g.uid === x.uid));
  out.cart = out.cart.map(x => (typeof x === 'string' ? { id: LEGACY[x], finish: null, size: null, head: null } : x)).filter(x => product(x.id));
  // 예전 주문의 이름을 지금 모델로. 드럼 색은 그대로 둔다
  out.orders = out.orders.map(o => ({ ...o, items: o.items.map(i => (product(i.id) || !LEGACY[i.id] ? i : { ...i, id: LEGACY[i.id] })) }));
  if (!product(out.wish)) out.wish = LEGACY[out.wish] ?? null;
  return out;
}

/** 이름 없이 '스네어'로만 가지고 있던 악기를 그때 값과 모양의 본보기였던 실제 모델로 옮긴다. */
function adopt(state, owned) {
  state.gear = []; state.setup = [];
  for (const slot of owned) {
    const id = LEGACY[slot];
    if (!product(id)) continue;
    const bought = state.ledger.find(e => e.id === `part:${slot}`);
    const g = { uid: newId(), id, finish: product(id).finishes?.[0]?.id ?? null, size: null, at: bought?.at ?? null, paid: bought ? -bought.amount : null, head: null };
    state.gear.push(g);
    putOn(state, g.uid);
  }
}

// ── 통장 ──────────────────────────────────────────────
export const balance = state => state.ledger.reduce((sum, e) => sum + e.amount, 0);

/** 같은 id로는 한 번만 적립된다. */
function post(state, id, amount, note, at = Date.now()) {
  if (!amount || state.ledger.some(e => e.id === id)) return 0;
  state.ledger.push({ id, amount, note, at });
  return amount;
}

// ── 연습 ──────────────────────────────────────────────
/** 지금까지의 모든 연습. 정산하지 않은 것도, 글을 쓰지 않은 것도 기록이다. */
export const runsOf = state => [...state.sessions, ...state.pending.map(r => ({ ...r, day: dayKey(r.startedAt), open: true }))];
export const daySeconds = (state, day) => runsOf(state).reduce((sum, s) => (s.day === day ? sum + s.seconds : sum), 0);
/** 그날 한 연습을 이름이 같은 것끼리 모은다: [{ taskId, itemId, seconds, bars, startBpm, endBpm, startedAt, open }]. 먼저 한 것부터 */
export function dayLog(state, day) {
  const out = new Map();
  for (const r of runsOf(state).filter(r => r.day === day).sort((a, b) => a.startedAt - b.startedAt)) {
    const key = r.itemId ?? r.taskId ?? '', was = out.get(key);
    if (was) Object.assign(was, { seconds: was.seconds + r.seconds, bars: was.bars + (r.bars ?? 0), endBpm: r.endBpm, open: was.open || Boolean(r.open) });
    else out.set(key, { taskId: r.taskId ?? null, itemId: r.itemId ?? null, seconds: r.seconds, bars: r.bars ?? 0, startBpm: r.startBpm, endBpm: r.endBpm, startedAt: r.startedAt, open: Boolean(r.open) });
  }
  return [...out.values()];
}
/** 연습한 날들. 새 날부터: [{ day, seconds, bars }] */
export function practiceDays(state) {
  const out = new Map();
  for (const r of runsOf(state)) { const d = out.get(r.day) ?? { day: r.day, seconds: 0, bars: 0 }; d.seconds += r.seconds; d.bars += r.bars ?? 0; out.set(r.day, d); }
  return [...out.values()].sort((a, b) => (a.day < b.day ? 1 : -1));
}

export const taskSeconds = (state, taskId, day) =>
  runsOf(state).reduce((sum, s) => (s.taskId === taskId && (!day || s.day === day) ? sum + s.seconds : sum), 0);

/** 지금까지의 모든 연습. avg는 처음 연습한 날부터 오늘까지, 쉰 날도 넣은 하루 평균이다. */
export function totals(state, today) {
  const runs = runsOf(state), seconds = runs.reduce((n, s) => n + s.seconds, 0), first = runs.reduce((d, s) => (s.day < d ? s.day : d), today);
  return { seconds, avg: seconds / daysBetween(first, today), days: new Set(runs.map(s => s.day)).size };
}

/** 멈출 때마다 쌓아 두기만 한다. 기록과 돈은 정산할 때 한 번에. 같은 날 이어서 한 같은 연습은 한 줄로 모은다. */
export function addRun(state, run) {
  if (!(run.seconds > 0)) return false;
  const { id, taskId = null, itemId = null, startedAt, seconds, bars = 0, startBpm, endBpm } = run, last = state.pending.at(-1);
  if (last && last.taskId === taskId && last.itemId === itemId && dayKey(last.startedAt) === dayKey(startedAt)) Object.assign(last, { seconds: last.seconds + seconds, bars: (last.bars ?? 0) + bars, endBpm });
  else state.pending.push({ id, taskId, itemId, startedAt, seconds, bars, startBpm, endBpm });
  const task = state.tasks.find(t => t.id === taskId);
  if (task) task.curBpm = endBpm;
  return true;
}
/** 타이머에 쌓인 시간 */
export const pendingSeconds = state => state.pending.reduce((n, r) => n + r.seconds, 0);

export const pendingBars = state => state.pending.reduce((n, r) => n + (r.bars ?? 0), 0);

/** 정산: 쌓인 연습을 기록으로 옮기고, 시급만큼 주고, 함께 쓴 글을 남기고, 타이머를 비운다. */
export function settle(state, words = {}, rng = Math.random, now = Date.now()) {
  const runs = state.pending.map(r => ({ ...r, seconds: Math.floor(r.seconds) })), total = Math.floor(pendingSeconds(state)), bars = pendingBars(state);
  if (total < 1) return null;
  runs.at(-1).seconds += total - runs.reduce((n, r) => n + r.seconds, 0); // 1초가 안 되는 나머지도 버리지 않는다
  for (const r of runs) if (r.seconds > 0 && !state.sessions.some(s => s.id === r.id)) state.sessions.push({ ...r, day: dayKey(r.startedAt) });
  state.pending = []; state.draft = null;
  const id = newId(), day = dayKey(now), wage = post(state, `settle:${id}`, payFor(total), `연습 ${spell(total, true)}`, now);
  let surprise = 0;
  const boxId = `box:${day}`;
  if (total >= TASK_SECONDS && !state.ledger.some(e => e.id === boxId) && rng() < 1 / 7) {
    surprise = post(state, boxId, (1 + Math.floor(rng() ** 2 * 10)) * 10000, '깜짝 상자', now);
  }
  const text = Object.fromEntries(WORDS.map(([k]) => [k, (words[k] ?? '').trim()]));
  if (Object.values(text).some(Boolean)) state.diary.push({ id, at: now, day, seconds: total, bars, ...text });
  return { seconds: total, bars, wage, surprise };
}
/** 정산할 때 쓰는 칸 */
export const WORDS = [['memo', '연습 메모'], ['feel', '느낀 점'], ['learned', '배운 점']];
export const dropDiary = (state, id) => { state.diary = state.diary.filter(x => x.id !== id); };

/** 앱이 갑자기 꺼졌을 때 남아 있던 연습을 타이머로 옮긴다. */
export function recoverLive(state) {
  const live = state.live;
  state.live = null;
  return live && !state.pending.some(r => r.id === live.id) && !state.sessions.some(s => s.id === live.id) ? addRun(state, live) : false;
}

/** 쉬어도 돈은 깎지 않는다. 오늘 아직 안 했으면 어제까지 이어진 날을 센다. */
export function streak(state, today) {
  const days = new Set(state.sessions.map(s => s.day));
  let day = days.has(today) ? today : addDays(today, -1);
  let n = 0;
  while (days.has(day)) { n += 1; day = addDays(day, -1); }
  return n;
}

// ── 배우기 ────────────────────────────────────────────
export const itemSeconds = (state, itemId) => [...state.sessions, ...state.pending].reduce((sum, s) => (s.itemId === itemId ? sum + s.seconds : sum), 0);

/** 틀리지 않고 친 빠르기를 남긴다. 5분 넘게 연습한 것이 목표에 닿으면 한 번만 돈을 준다. */
export function recordBest(state, itemId, bpm, goal, today = dayKey()) {
  const it = state.learn.items[itemId] ??= {};
  const better = bpm > (it.best ?? 0);
  if (better) it.best = bpm;
  const enough = itemSeconds(state, itemId) >= TASK_SECONDS;
  let pay = 0;
  if ((it.best ?? 0) >= goal && enough && !it.done) { it.done = today; pay = post(state, `item:${itemId}`, PASS_PAY, '배우기 목표 달성'); }
  return { better, pay, short: (it.best ?? 0) >= goal && !enough };
}

/** 직접 쓴 악보. 연습 기록에는 score:id로 남는다. */
export const findScore = (state, itemId) => state.scores.find(x => `score:${x.id}` === itemId) ?? null;
export function saveScore(state, score) {
  const at = state.scores.findIndex(x => x.id === score.id);
  if (at < 0) state.scores.unshift(score); else state.scores[at] = score;
}
export const dropScore = (state, id) => { state.scores = state.scores.filter(x => x.id !== id); };
/** 이름이 비었을 때 붙일 이름. 이미 있는 번호는 건너뛴다. */
export function scoreName(state) { let n = state.scores.length + 1; while (state.scores.some(x => x.name === `악보 ${n}`)) n += 1; return `악보 ${n}`; }

// ── 할 일 ─────────────────────────────────────────────
export function makeTask(fields, lessonId = null) {
  return {
    id: newId(), lessonId, title: '', how: '', measures: null,
    startBpm: null, goalBpm: null, curBpm: null, passRule: '', itemId: null,
    quote: null, atSec: null, status: 'todo', passedDay: null, createdAt: Date.now(),
    ...fields,
  };
}

/** 아직 안 끝낸 일 전부와 오늘 끝낸 일. 고르거나 순서를 바꾸지 않는다. */
export const openTasks = (state, today) => state.tasks.filter(t => t.status === 'todo' || t.passedDay === today);

const find = (state, id) => state.tasks.find(t => t.id === id);

export function passTask(state, id, today = dayKey()) {
  const task = find(state, id);
  if (!task || task.status !== 'todo') return 0;
  task.status = 'passed';
  task.passedDay = today;
  return post(state, `pass:${id}`, PASS_PAY, `통과: ${task.title}`);
}

/** 잘못 눌렀을 때. 이미 돈을 써 버렸으면 되돌리지 않는다. */
export function undoPass(state, id) {
  const task = find(state, id), paid = state.ledger.find(e => e.id === `pass:${id}`)?.amount ?? 0;
  if (!task || task.status !== 'passed' || balance(state) < paid) return false;
  task.status = 'todo';
  task.passedDay = null;
  state.ledger = state.ledger.filter(e => e.id !== `pass:${id}`);
  return true;
}

export function confirmTask(state, id) {
  const task = find(state, id);
  if (!task || task.status !== 'passed') return 0;
  task.status = 'confirmed';
  return post(state, `confirm:${id}`, CONFIRM_PAY, `선생님 확인: ${task.title}`);
}

export function removeLesson(state, id) {
  state.lessons = state.lessons.filter(l => l.id !== id);
  state.tasks = state.tasks.filter(t => t.lessonId !== id);
}

// ── 소장품과 무대 ─────────────────────────────────────
export const gearOf = (state, uid) => state.gear.find(g => g.uid === uid) ?? null;
export const poseOf = (state, uid) => state.setup.find(x => x.uid === uid) ?? null;
/** 이 헤드가 끼워진 북 */
export const drumWith = (state, headUid) => state.gear.find(g => g.head === headUid) ?? null;
export const headOf = (state, g) => product(gearOf(state, g.head)?.id);
export const kindOnStage = (state, kind) => state.setup.filter(x => product(gearOf(state, x.uid)?.id)?.kind === kind);

/** 무대에 놓는다. 같은 종류가 이미 있으면 그 옆자리에서 시작한다. */
export function putOn(state, uid) {
  const p = product(gearOf(state, uid)?.id);
  if (!p || !onFloor(p) || poseOf(state, uid)) return null;
  const pose = { uid, ...spotOf(p, kindOnStage(state, p.kind).length) };
  state.setup.push(pose);
  return pose;
}
/** 보관함에 넣어 숨기거나 도로 꺼낸다. 넣으면 무대에서도 내려온다. 소장은 그대로다. */
export function putAway(state, uid, away = true) {
  const g = gearOf(state, uid);
  if (!g) return false;
  if (away) { g.stored = true; takeOff(state, uid); } else delete g.stored;
  return true;
}
export const takeOff = (state, uid) => { state.setup = state.setup.filter(x => x.uid !== uid); };
/** 모두 처음 자리로. 올려 둔 악기는 그대로 둔다. */
export function resetSetup(state) { const uids = state.setup.map(x => x.uid); state.setup = []; uids.forEach(uid => putOn(state, uid)); }
/** 놓인 악기를 치면 나는 소리. 왼쪽에 놓으면 왼쪽에서 들린다. */
export function toneAt(state, uid) {
  const g = gearOf(state, uid), pose = poseOf(state, uid);
  return { ...toneOf(product(g.id), headOf(state, g), wearOf(state, g)), pan: Math.max(-.6, Math.min(.6, (pose?.x ?? 0) * .6)) };
}

/** 놀이방에서 만든 것을 소장품으로 넣는다. */
export function keepMade(state, made) {
  const id = newId(); state.made.push({ id, ...made }); setMade(state.made);
  const g = { uid: newId(), id: `made:${id}`, finish: null, size: null, at: Date.now(), paid: 0, head: null }; state.gear.push(g); return g;
}

// ── 헤드 닳기와 스틱 ──────────────────────────────────
/** 이 북에 지금 끼워진 헤드의 기록이 적히는 곳. 갈아 끼우면 헤드마다 따로 남는다. */
const filmOf = (state, g) => gearOf(state, g.head) ?? g;
/** 얼마나 닳았나: 0(새것)~1(다 찢어짐) */
export const wearOf = (state, g) => Math.min(1, (filmOf(state, g).hits ?? 0) / HEAD_LIFE);
/** 눈에 보이는 닳은 정도. 칠 때마다 그림을 다시 만들지 않게 스물다섯 단계로 나눈다. */
export const wornLook = (state, g) => { const w = wearOf(state, g); return w >= 1 ? 1 : Math.floor(w * 25) / 25; };
export function countHits(state, uid, n = 1) {
  const g = gearOf(state, uid);
  if (!g || !(isDrum(product(g.id)))) return;
  const film = filmOf(state, g);
  film.hits = (film.hits ?? 0) + n;
}
export const stickOf = state => product(gearOf(state, state.stick)?.id);
export function holdStick(state, uid) {
  if (uid && product(gearOf(state, uid)?.id)?.kind !== 'stick') return false;
  state.stick = uid;
  return true;
}

// ── 예시 악기 체험 ────────────────────────────────────
export const trialOn = state => Boolean(state.trial?.on || state.shed.trial);
/** 임시로 악기점의 모든 악기를 하나씩 빌려 주고, 모든 택배를 도착시킨다. 통장과 연습 기록은 건드리지 않는다. 한 번 해제하면 다시 생기지 않는다. */
export function startTrial(state, now = Date.now()) {
  if (state.trial?.full) return false;
  state.trial = { on: true, full: true, setup: state.trial?.on ? state.trial.setup : structuredClone(state.setup) };
  const have = new Set(state.gear.map(g => g.id));
  for (const p of PRODUCTS) {
    if (have.has(p.id)) continue;
    const sizes = Object.keys(p.sizes ?? {}).map(Number), g = { uid: newId(), id: p.id, finish: p.finishes?.[0]?.id ?? null, size: sizes.length ? (sizes.includes(14) ? 14 : sizes[0]) : null, at: null, paid: null, head: null, demo: true };
    state.gear.push(g);
    if (!kindOnStage(state, p.kind).length) putOn(state, g.uid);
  }
  state.orders = state.orders.filter(o => !o.demo || o.openedAt);
  for (const o of openOrders(state)) o.rush = true;
  for (const [n, list] of PARCELS.entries()) state.orders.push({ id: `demo-${n}-${newId()}`, at: now - (7 * 24 - n) * 3600000, items: list.map(([id, finish = null, size = null]) => ({ id, finish, size, head: null, price: 0 })), fee: 0, total: 0, request: REQUESTS[0], canceledAt: null, openedAt: null, told: false, demo: true, rush: true });
  return true;
}
/** 상자마다 다르게 열린다: 심벌, 헤드, 스네어, 큰 북, 스틱, 작은 것 */
const PARCELS = [[['zildjian-kconst-crash'], ['zildjian-kcustom-ride']], [['evans-uv1', null, 14], ['remo-ambassador', null, 14]], [['ludwig-blackbeauty', 'blacknickel'], ['tama-gmaple', 'mappa']], [['yamaha-tour-kick', 'candy']], [['vicfirth-5a']], [['lp-228'], ['zildjian-newbeat']]];
/** 예시만 거두고, 무대에서 치웠던 내 악기는 원래 자리로 돌려놓는다. */
export function endTrial(state) {
  if (!state.trial?.on) return false;
  const demo = new Set(state.gear.filter(g => g.demo).map(g => g.uid));
  state.gear = state.gear.filter(g => !g.demo);
  for (const g of state.gear) if (demo.has(g.head)) g.head = null;
  state.setup = state.setup.filter(x => !demo.has(x.uid));
  for (const x of state.trial.setup) if (gearOf(state, x.uid) && !poseOf(state, x.uid)) state.setup.push(x);
  state.orders = state.orders.filter(o => !o.demo);
  for (const o of openOrders(state)) delete o.rush; // 아직 뜯지 않은 진짜 주문은 원래 배송으로 돌아간다
  state.trial = { on: false, full: true };
  return true;
}
/** 홈에서 한 번에 거둔다: 빌린 악기와 택배, 놀이방의 도구와 재료 */
export const endAllTrials = state => [endTrial(state), endShedTrial(state)].some(Boolean);

/** 헤드를 갈아 끼운다. 다른 북에 끼워 둔 것이면 거기서 빼 온다. headUid가 null이면 원래 헤드로. */
export function fitHead(state, drumUid, headUid) {
  const drum = gearOf(state, drumUid), head = gearOf(state, headUid);
  if (!drum || (headUid && !(head && headFits(head, drum)))) return false;
  const from = headUid && drumWith(state, headUid);
  if (from) from.head = null;
  drum.head = headUid;
  return true;
}

// ── 놀이방과 철물점 ───────────────────────────────────
export const BENCH_MINUTES = 10;
export const hasTool = (state, id) => state.shed.trial || goodsOf(id)?.price === 0 || state.shed.tools.includes(id);
export const stockOf = (state, id) => (state.shed.trial ? Infinity : state.shed.stock[id] ?? 0);
const addStock = (state, id, n) => { const left = (state.shed.stock[id] ?? 0) + n; if (left > 0) state.shed.stock[id] = left; else delete state.shed.stock[id]; };
/** 재료 하나를 꺼내거나(-1) 도로 놓는다(1). 임시로 쓰는 동안은 세지 않는다 */
export function moveStock(state, id, n) { if (state.shed.trial) return true; if (n < 0 && !(state.shed.stock[id] >= -n)) return false; addStock(state, id, n); return true; }
/** 철물점에서 산다. 도구는 하나면 되고 재료는 n개. 돈이 모자라면 false */
export function buyGoods(state, id, n = 1, now = Date.now()) {
  const g = goodsOf(id), tool = isTool(g); if (!g?.price || (tool && state.shed.tools.includes(id))) return false;
  const count = tool ? 1 : Math.max(1, Math.floor(n)), cost = g.price * count; if (cost > balance(state)) return false;
  state.ledger.push({ id: `shed:${newId()}`, amount: -cost, note: count > 1 ? `${g.name} ${count}개` : g.name, at: now });
  if (tool) { state.shed.tools.push(id); state.shed.pick[g.kind] = id; } else addStock(state, id, count);
  return true;
}
const refillBase = state => { for (const g of GOODS) if (g.base && (state.shed.stock[g.id] ?? 0) < g.base) state.shed.stock[g.id] = g.base; };
/** 임시로 모두 쓰던 것을 끝낸다. 산 것과 허름한 기본 도구와 재료만 남고, 작업대는 그대로 둔다 */
export function endShedTrial(state) { if (!state.shed.trial) return false; state.shed.trial = false; for (const t of state.play?.things ?? []) delete t.from; refillBase(state); return true; }
/** 작업대를 비운다. 손대지 않은 재료는 재고로 돌아가고 허름한 재료는 다시 채워진다. 되돌릴 수 있게 전의 모습을 준다 */
export function clearBench(state) {
  const old = { play: state.play, stock: { ...state.shed.stock } };
  if (!state.shed.trial) { for (const t of state.play?.things ?? []) if (t.from && goodsOf(t.from)) addStock(state, t.from, 1); refillBase(state); }
  state.play = null; return old;
}
export function restoreBench(state, old) { state.play = old.play; state.shed.stock = old.stock; }
/** 놀이방에 들어올 때: 나간 지 10분이 지났으면 비운다. 있는 동안과 나갈 때는 stampBench로 때를 적어 둔다 */
export function enterBench(state, now = Date.now()) { const gone = state.playAt !== null && now - state.playAt >= BENCH_MINUTES * 60000, wiped = gone && Boolean(state.play); if (gone) clearBench(state); state.playAt = now; return wiped; }
export const stampBench = (state, now = Date.now()) => { state.playAt = now; };

// ── 쇼핑 ──────────────────────────────────────────────
/** 결제했지만 아직 상자를 열지 않은 주문 */
export const openOrders = state => state.orders.filter(o => !o.canceledAt && !o.openedAt);
export const ownedCount = (state, id) => state.gear.filter(g => g.id === id && !g.demo).length;
export const comingOrder = (state, id) => openOrders(state).find(o => o.items.some(i => i.id === id)) ?? null;

const same = (a, b) => a.id === b.id && a.finish === b.finish && a.size === b.size && (a.head ?? null) === (b.head ?? null);
export const inCart = (state, line) => state.cart.some(x => same(x, line));
export function addToCart(state, line) {
  const p = product(line.id);
  if (!p || inCart(state, line)) return false;
  state.cart.push({ id: line.id, finish: line.finish ?? null, size: line.size ?? null, head: headsFor(p).some(x => x.id === line.head) ? line.head : null });
  return true;
}
export const dropFromCart = (state, line) => { state.cart = state.cart.filter(x => !same(x, line)); };
/** 담은 것과 값 */
export function bill(lines, now = Date.now()) {
  const items = lines.filter(x => product(x.id)).map(({ id, finish, size, head }) => { const c = costOf({ id, finish, size, head }, now); return { id, finish, size, head, price: c.price, was: c.was, headPrice: c.headPrice }; });
  const sum = items.reduce((n, x) => n + x.price, 0), fee = shippingFee(sum);
  return { items, sum, fee, total: sum + fee };
}

/** 결제하면 돈이 바로 나가고, 물건은 택배로 온다. */
export function placeOrder(state, lines, request = REQUESTS[0], now = Date.now()) {
  const { items, fee, total } = bill(lines, now);
  if (!items.length || balance(state) < total) return null;
  const order = { id: newId(), at: now, items, fee, total, request, canceledAt: null, openedAt: null, told: false, before: { cart: state.cart, wish: state.wish }, ...(state.trial?.on && { rush: true }) };
  state.orders.push(order);
  state.cart = state.cart.filter(x => !items.some(i => same(i, x)));
  if (items.some(i => i.id === state.wish)) state.wish = null;
  post(state, `order:${order.id}`, -total, `악기점: ${orderName(order)}`, now);
  return order;
}

export const UNDO_MINUTES = 10;
/** 방금 한 구매인가. 한 번에 결제하는 대신 이 동안은 없던 일로 할 수 있다. */
export const canUndo = (order, now = Date.now()) => Boolean(order?.before) && !order.canceledAt && !order.openedAt && now - order.at < UNDO_MINUTES * 60000;
/** 구매를 없던 일로. 돈과 장바구니와 저축 목표가 그대로 돌아온다. */
export function undoOrder(state, id, now = Date.now()) {
  const order = state.orders.find(o => o.id === id);
  if (!canUndo(order, now)) return false;
  state.orders = state.orders.filter(o => o !== order);
  state.ledger = state.ledger.filter(e => e.id !== `order:${id}`);
  state.cart = [...order.before.cart, ...state.cart.filter(x => !order.before.cart.some(y => same(x, y)))];
  state.wish ??= order.before.wish;
  return true;
}

export const SEEN_MAX = 12;
export const sawItem = (state, id) => { state.seen = [id, ...state.seen.filter(x => x !== id)].slice(0, SEEN_MAX); };

/** 택배 기사가 가져가기 전까지는 취소하고 모두 돌려받는다. */
export function cancelOrder(state, id, now = Date.now()) {
  const order = openOrders(state).find(o => o.id === id);
  if (!order || !trackOf(order, now).canCancel) return false;
  order.canceledAt = now;
  post(state, `refund:${id}`, order.total, `주문 취소: ${orderName(order)}`, now);
  return true;
}

export const arrivedOrders = (state, now = Date.now()) => openOrders(state).filter(o => trackOf(o, now).arrived);

/** 도착한 상자를 열어야 내 것이 된다. 함께 고른 헤드는 끼워져 온다. 무대에 같은 종류가 없으면 놓아 둔다. */
export function openParcel(state, id, now = Date.now()) {
  const order = arrivedOrders(state, now).find(o => o.id === id);
  if (!order) return null;
  order.openedAt = now;
  for (const i of order.items) if (SKINS.some(k => k.id === i.id) && !state.skins.includes(i.id)) state.skins.push(i.id); // 예전에 주문한 앱 색
  return order.items.filter(i => product(i.id)).map(i => {
    const p = product(i.id), h = isDrum(p) && product(i.head), size = h && inches(p), headPaid = h ? i.headPrice ?? h.sizes[size] : 0;
    const g = { uid: newId(), id: i.id, finish: i.finish ?? null, size: i.size ?? null, at: now, paid: i.price - headPaid, head: null, ...(order.demo && { at: null, paid: null, demo: true }) };
    state.gear.push(g);
    if (h) { const mine = { uid: newId(), id: h.id, finish: null, size, at: now, paid: headPaid, head: null }; state.gear.push(mine); g.head = mine.uid; }
    if (!kindOnStage(state, p.kind).length) putOn(state, g.uid);
    if (p.kind === 'stick' && !state.stick) state.stick = g.uid;
    return g;
  });
}

// ── 테마 ──────────────────────────────────────────────
export const hasTheme = (state, id) => { const t = themeOf(id); return !t.price && !t.old || state.themes.includes(t.id) || Boolean(t.old) && state.skins.includes(t.id); };
export function buyTheme(state, id, now = Date.now()) {
  const t = THEMES.find(x => x.id === id);
  if (!t?.price || hasTheme(state, id) || balance(state) < t.price) return false;
  post(state, `theme:${id}`, -t.price, `테마: ${t.name}`, now);
  state.themes.push(id);
  return true;
}
export function wearTheme(state, id) {
  if (!hasTheme(state, id)) return false;
  state.theme = id;
  return true;
}
