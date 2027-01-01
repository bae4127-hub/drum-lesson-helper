// 저장되는 모든 자료와 돈 규칙. 화면과 오디오는 모른다.
import { GOODS, goodsOf, isTool } from './play/goods.js';
import { dayKey, addDays, daysBetween, spell } from './time.js';
import { defaultRhythm, fullRhythm } from './sequencer.js';
import { PASS_PAY, CONFIRM_PAY, WON_PER_POINT, SKINS, payFor } from './game.js';
import { product, setMade, spotOf, isDrum, onFloor, inches, LEGACY, SIDES, headFits, headsFor, listPrice, toneOf, HEAD_LIFE, BELL_LIFE } from './gear.js';
import { THEMES, themeOf } from './themes.js';
import { shippingFee, costOf, trackOf, orderName, REQUESTS } from './shop.js';
import { inStock } from './stock.js';

export const TASK_SECONDS = 300;
export const GOAL_MAX = 600; // 하루 목표는 10시간까지

let seq = 0;
/** 와이파이(http) 시험 접속에서도 되도록 crypto.randomUUID를 쓰지 않는다. */
export const newId = () =>
  `${Date.now().toString(36)}-${(seq++).toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

const baseStock = () => Object.fromEntries(GOODS.filter(g => g.base).map(g => [g.id, g.base]));
export const createState = () => ({
  version: 1,
  settings: { name: '', lessonDay: null, goalMinutes: 30 }, // 하루 목표는 GOAL_MAX분까지
  lessons: [], // 레슨 노트: { id, date, note(직접 쓴 글), transcript, audio }
  noteDraft: null, // 쓰다 만 노트: { date, step, note, todos }
  tasks: [],
  sessions: [],
  currency: 'won', // 없으면 점수를 쓰던 때의 자료
  ledger: [], // 통장: { id, amount(원), note, at }
  bonus: { goals: {}, cheered: null }, // 목표 달성 상여금: 날마다 그날 걸었던 가장 높은 목표(분), 축하 화면을 띄운 마지막 날
  front: [], // 오무엘 첫 화면의 차례. 비면 기본 순서(shelf.js의 FRONT)
  wanted: [], // 들여왔으면 하는 상품: { id, text, at, sent(보낸 때) }
  wish: null, // 돈을 모아 사려는 상품. 고르기 전에는 비어 있다
  cart: [], // { id, finish, size, head, reso(함께 끼워 올 상피와 하피) }
  orders: [], // 주문: { id, at, items: [{ id, finish, size, head, reso, price }], fee, total, request, canceledAt, openedAt, told, before(되돌릴 때 돌려놓을 장바구니와 목표) }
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
  gear: [], // 소장한 악기: { uid, id, finish, size, at, paid, head(북에 끼운 상피의 uid), reso(하피의 uid. 둘 다 null이거나 없으면 원래 끼워져 온 것), hits(헤드나 카우벨이, 북이면 원래 끼워져 온 상피가 맞은 횟수), firm(강화했으면 true), mark(닳는 빠르기가 바뀐 때: { hits, wear(그때 닳은 정도), was(그 앞의 mark) }), stored(보관함에 넣어 숨겼으면 true) }
  headLife: HEAD_LIFE, // 닳은 정도를 이 횟수로 셈한 자료다. 없으면 헤드가 4만 번이면 찢어지던 때(v10까지)의 것
  stick: null, // 손에 쥔 스틱의 uid. 없으면 이름 없는 기본 스틱
  setup: [], // 무대에 놓은 악기: { uid, x, z, h, lean, face }. 몇 개든, 어디든
  doors: {}, // 내 드럼에서 열어 둔 문과 서랍. 사람이 닫을 때까지 열려 있다
  gallery: null, // 전시장: 꺼내 놓은 북의 자리와 각도, 조명
  tuner: null, // 튜너에서 마지막으로 고른 북과 잰 값
  racks: {}, // 내 드럼에서 사람이 고른 자리: { uid: [단, x, 가구] }. 심벌은 [단, x]만 적는다. 옮긴 적이 없으면 비어 있다
  play: null, // 놀이방의 작업대: play/works.js의 save()
  playAt: null, // 놀이방에 마지막으로 있던 때. 나가고 10분이 지나면 작업대를 비운다
  shed: { tools: [], stock: baseStock(), pick: {} }, // 철물점: 산 도구, 남은 재료 { id: 수 }, 갈래마다 고른 도구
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
  out.bonus = { ...base.bonus, ...raw.bonus };
  returnLoans(out);
  if (raw.headLife === undefined) keepWear(out);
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

/** v10까지 임시로 빌려 준 악기, 예시 택배, 놀이방의 도구와 재료를 거둔다. 산 것과 진짜 주문은 남고, 무대에서 치웠던 내 악기는 제자리로 돌아온다. */
function returnLoans(state) {
  const lent = new Set(state.gear.filter(g => g.demo).map(g => g.uid));
  state.gear = state.gear.filter(g => !g.demo).map(g => (lent.has(g.head) ? { ...g, head: null } : g));
  state.setup = state.setup.filter(x => !lent.has(x.uid));
  if (state.trial?.on) for (const x of state.trial.setup ?? []) if (gearOf(state, x.uid) && !poseOf(state, x.uid)) state.setup.push(x);
  if (lent.has(state.stick)) state.stick = null;
  state.orders = state.orders.filter(o => !o.demo).map(({ rush, ...o }) => o); // 아직 뜯지 않은 진짜 주문은 원래 배송으로 돌아간다
  if (state.shed.trial) { state.shed.stock = { ...state.shed.stock }; refillBase(state); if (state.play?.things) state.play = { ...state.play, things: state.play.things.map(({ from, ...t }) => t) }; }
  delete state.trial; delete state.shed.trial;
}

/** v10까지 헤드는 4만 번이면 찢어졌다. 그때 닳은 만큼을 적어 두고 거기서부터 이어 가서, 이미 닳은 헤드가 새것처럼 깨끗해지지 않게 한다. 찢어진 것은 찢어진 채로 둔다. */
function keepWear(state) { state.gear = state.gear.map(g => (g.hits > 0 ? { ...g, mark: { hits: g.hits, wear: Math.min(1, g.hits / 40000) } } : g)); }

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
  markGoal(state, dayKey(startedAt));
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

// ── 목표 달성 상여금 ──────────────────────────────────
export const BONUS = { min: 100000, max: 300000, step: 100 };
/** 정산하며 1초 아래를 버리므로 1초는 봐준다 */
export const reached = (seconds, goalSeconds) => seconds >= goalSeconds - 1;
/** 그날 걸었던 가장 높은 목표를 적어 둔다. 낮춰도 그날의 상여금은 쉬워지지 않는다 */
export function markGoal(state, day = dayKey()) { state.bonus.goals[day] = Math.max(state.bonus.goals[day] ?? 0, state.settings.goalMinutes); }
export const bonusOf = (state, day) => state.ledger.find(e => e.id === `goal:${day}`)?.amount ?? 0;
/**
 * 달성하고 아직 뽑지 않은 날. 어제, 오늘 순. running은 지금 돌고 있는 연습 { day, seconds }.
 * 오늘(과 지금 치고 있는 날)은 지금의 목표도 넘어야 하고, 지난 날은 그때 적어 둔 목표로만 본다.
 */
export function bonusDue(state, today = dayKey(), running = null) {
  return [addDays(today, -1), today].filter(day => {
    const live = running?.day === day, minutes = Math.max(state.bonus.goals[day] ?? 0, live || day === today ? state.settings.goalMinutes : 0);
    return minutes > 0 && !bonusOf(state, day) && reached(daySeconds(state, day) + (live ? running.seconds : 0), minutes * 60);
  });
}
/** 그날의 상여금까지: minutes는 채워야 할 목표(그날 걸었던 가장 높은 것), left는 남은 초 */
export function bonusLeft(state, day = dayKey(), running = null) {
  const minutes = Math.max(state.bonus.goals[day] ?? 0, state.settings.goalMinutes);
  return { minutes, left: Math.max(0, minutes * 60 - daySeconds(state, day) - (running?.day === day ? running.seconds : 0)) };
}
/** 뽑는 순간에 액수를 정해 바로 적는다. 받을 날이 아니면 0 */
export function drawBonus(state, day, rng = Math.random, now = Date.now()) {
  if (!bonusDue(state, dayKey(now)).includes(day)) return 0;
  const { min, max, step } = BONUS;
  return post(state, `goal:${day}`, min + Math.floor(rng() * ((max - min) / step + 1)) * step, '목표 달성 상여금', now);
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
/** 헤드가 적히는 칸: 상피는 head, 하피는 reso */
export const SLOT = { top: 'head', bottom: 'reso' };
/** 이 헤드가 끼워진 북. side를 주면 그 자리에 끼워진 것만 */
export const drumWith = (state, headUid, side = null) => state.gear.find(g => (side !== 'bottom' && g.head === headUid) || (side !== 'top' && g.reso === headUid)) ?? null;
/** 끼운 상피나 하피의 상품. 원래 끼워져 온 것이면 null */
export const headOf = (state, g, side = 'top') => product(gearOf(state, g[SLOT[side]])?.id);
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
  return { ...toneOf(product(g.id), headOf(state, g), wearOf(state, g), headOf(state, g, 'bottom'), wearOf(state, g, 'bottom')), pan: Math.max(-.6, Math.min(.6, (pose?.x ?? 0) * .6)) };
}

/** 놀이방에서 만든 것을 소장품으로 넣는다. */
export function keepMade(state, made) {
  const id = newId(); state.made.push({ id, ...made }); setMade(state.made);
  const g = { uid: newId(), id: `made:${id}`, finish: null, size: null, at: Date.now(), paid: 0, head: null }; state.gear.push(g); return g;
}

// ── 닳기와 강화 ───────────────────────────────────────
/** 치면 맞는 것: 북이면 지금 끼운 상피(갈아 끼우면 헤드마다 따로 남는다), 카우벨이면 그 자신. 닳지 않는 악기면 null */
const struck = (state, g) => { const p = product(g?.id); return !p ? null : isDrum(p) ? gearOf(state, g.head) ?? g : p.kind === 'cowbell' || p.kind === 'head' && !['snare', 'tom'].includes(p.side) ? g : null; };
const lifeOf = x => (product(x.id).kind === 'cowbell' ? BELL_LIFE : HEAD_LIFE) * (x.firm ? 2 : 1);
/** 닳은 정도 0(새것)~1(찢어지거나 깨짐). 닳는 빠르기가 바뀐 때(mark)부터는 거기서 남은 만큼을 고르게 나눠 간다. 그래서 자국은 옅어지지 않는다. */
function worn(x) {
  const { hits = 0, mark } = x ?? {};
  if (!hits) return 0;
  const { hits: from, wear } = mark ?? { hits: 0, wear: 0 }, life = lifeOf(x);
  return wear >= 1 || hits >= life ? 1 : wear + (1 - wear) * (hits - from) / (life - from);
}
/** 하피는 맞지 않아 닳지 않는다. 상피로 치던 것을 옮겨 끼웠으면 그때 닳은 만큼이다. */
export const wearOf = (state, g, side = 'top') => worn(side === 'top' ? struck(state, g) : gearOf(state, g.reso));
/** 찢어졌거나 깨졌는가 */
export const isBroken = (state, g) => wearOf(state, g) >= 1;
/** 닳은 모습. 숫자로 쓰면 닳은 정도이고, seed는 자국의 자리를 정하는 그 악기만의 번호다. 글로 쓰면 둘 다 적혀서 다른 악기와 섞이지 않는다. */
class Worn extends Number { constructor(at, uid) { super(at); this.seed = 1 + [...uid].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 16777213, 7); } toString() { return `${this.valueOf()}~${this.seed}`; } }
/** 눈에 보이는 닳은 모습. 칠 때마다 그림을 다시 만들지 않되 바뀌는 순간이 눈에 띄지 않게 이백 단계로 나눈다. 새것이면 0 */
export const wornLook = (state, g, side = 'top') => { const x = side === 'top' ? struck(state, g) : gearOf(state, g.reso), at = Math.floor(worn(x) * 200) / 200; return at && new Worn(at, x.uid); };
/** 이만큼 남았으면 끝난 모습을 미리 마련해 둔다 */
export const nearEnd = (state, g) => { const left = hitsLeft(state, g.uid); return left > 0 && left < 60 ? new Worn(1, struck(state, g).uid) : null; };
/** 치면 닳는 악기인가 */
export const wears = (state, uid) => Boolean(struck(state, gearOf(state, uid)));
/** 찢어지거나 깨질 때까지 남은 횟수 */
export const hitsLeft = (state, uid) => { const x = struck(state, gearOf(state, uid)); return !x ? Infinity : worn(x) >= 1 ? 0 : lifeOf(x) - (x.hits ?? 0); };
/** 맞은 횟수를 더한다. 이번에 찢어지거나 깨졌으면 참 */
export function countHits(state, uid, n = 1) {
  const x = struck(state, gearOf(state, uid)), was = worn(x);
  if (x) x.hits = (x.hits ?? 0) + n;
  return was < 1 && worn(x) >= 1;
}
/** 강화 값: 그 헤드나 카우벨 값의 절반(100원 단위). 닳지 않거나, 이미 강화했거나, 다 닳았으면 0. 북에 끼워져 온 헤드는 값이 없어 그 자리에 맞는 가장 싼 헤드로, 만든 북이면 철물점의 헤드로 친다. */
export function firmPrice(state, uid) {
  const x = struck(state, gearOf(state, uid));
  if (!x || x.firm || worn(x) >= 1) return 0;
  const p = product(x.id), price = p.made ? goodsOf('head').price : isDrum(p) ? Math.min(...headsFor(p).map(q => q.sizes[inches(p)])) : listPrice(x);
  return Math.round(price / 200) * 100;
}
/** 돈을 내고 견디는 횟수를 두 배로 늘린다. 이미 생긴 자국은 그대로 남는다. 강화한 것(북이면 끼워 둔 헤드)의 uid를 돌려주고, 돈이 모자라거나 할 수 없으면 false */
export function strengthen(state, uid, now = Date.now()) {
  const x = struck(state, gearOf(state, uid)), price = firmPrice(state, uid);
  if (!price || balance(state) < price) return false;
  const p = product(x.id);
  x.mark = { hits: x.hits ?? 0, wear: worn(x), ...(x.mark && { was: x.mark }) }; x.firm = true;
  post(state, `firm:${x.uid}`, -price, `${p.kind === 'cowbell' ? '카우벨' : '헤드'} 강화: ${p.brand} ${p.name}`, now);
  return x.uid;
}
/** 잘못 눌렀을 때. uid는 strengthen이 돌려준 것이라, 그새 헤드를 갈았어도 다른 헤드를 건드리지 않는다. 되돌리면 찢어질 만큼 그새 더 쳤으면 되돌리지 않는다. */
export function undoStrengthen(state, uid) {
  const x = gearOf(state, uid);
  if (!x?.firm || worn({ ...x, firm: false, mark: x.mark.was }) >= 1) return false;
  if (x.mark.was) x.mark = x.mark.was; else delete x.mark;
  delete x.firm; state.ledger = state.ledger.filter(e => e.id !== `firm:${x.uid}`);
  return true;
}

// ── 스틱 ──────────────────────────────────────────────
export const stickOf = state => product(gearOf(state, state.stick)?.id);
export function holdStick(state, uid) {
  if (uid && product(gearOf(state, uid)?.id)?.kind !== 'stick') return false;
  state.stick = uid;
  return true;
}

/** 상피(top)나 하피(bottom)를 갈아 끼운다. 다른 북이나 반대쪽에 끼워 둔 것이면 거기서 빼 온다. headUid가 null이면 원래 헤드로. */
export function fitHead(state, drumUid, headUid, side = 'top') {
  const drum = gearOf(state, drumUid), head = gearOf(state, headUid);
  if (!drum || !SLOT[side] || (headUid && !(head && headFits(head, drum, side)))) return false;
  if (headUid) for (const g of state.gear) for (const slot of Object.values(SLOT)) if (g[slot] === headUid) g[slot] = null;
  drum[SLOT[side]] = headUid;
  return true;
}

// ── 놀이방과 철물점 ───────────────────────────────────
export const BENCH_MINUTES = 10;
export const hasTool = (state, id) => goodsOf(id)?.price === 0 || state.shed.tools.includes(id);
export const stockOf = (state, id) => state.shed.stock[id] ?? 0;
const addStock = (state, id, n) => { const left = (state.shed.stock[id] ?? 0) + n; if (left > 0) state.shed.stock[id] = left; else delete state.shed.stock[id]; };
/** 재료 하나를 꺼내거나(-1) 도로 놓는다(1) */
export function moveStock(state, id, n) { if (n < 0 && !(state.shed.stock[id] >= -n)) return false; addStock(state, id, n); return true; }
/** 철물점에서 산다. 도구는 하나면 되고 재료는 n개. 돈이 모자라면 false */
export function buyGoods(state, id, n = 1, now = Date.now()) {
  const g = goodsOf(id), tool = isTool(g); if (!g?.price || (tool && state.shed.tools.includes(id))) return false;
  const count = tool ? 1 : Math.max(1, Math.floor(n)), cost = g.price * count; if (cost > balance(state)) return false;
  state.ledger.push({ id: `shed:${newId()}`, amount: -cost, note: count > 1 ? `${g.name} ${count}개` : g.name, at: now });
  if (tool) { state.shed.tools.push(id); state.shed.pick[g.kind] = id; } else addStock(state, id, count);
  return true;
}
/** 허름한 재료는 언제나 이만큼은 있다 */
function refillBase(state) { for (const g of GOODS) if (g.base && (state.shed.stock[g.id] ?? 0) < g.base) state.shed.stock[g.id] = g.base; }
/** 작업대를 비운다. 손대지 않은 재료는 재고로 돌아가고 허름한 재료는 다시 채워진다. 되돌릴 수 있게 전의 모습을 준다 */
export function clearBench(state) {
  const old = { play: state.play, stock: { ...state.shed.stock } };
  for (const t of state.play?.things ?? []) if (t.from && goodsOf(t.from)) addStock(state, t.from, 1);
  refillBase(state);
  state.play = null; return old;
}
export function restoreBench(state, old) { state.play = old.play; state.shed.stock = old.stock; }
/** 놀이방에 들어올 때: 나간 지 10분이 지났으면 비운다. 있는 동안과 나갈 때는 stampBench로 때를 적어 둔다 */
export function enterBench(state, now = Date.now()) { const gone = state.playAt !== null && now - state.playAt >= BENCH_MINUTES * 60000, wiped = gone && Boolean(state.play); if (gone) clearBench(state); state.playAt = now; return wiped; }
export const stampBench = (state, now = Date.now()) => { state.playAt = now; };

// ── 쇼핑 ──────────────────────────────────────────────
/** 결제했지만 아직 상자를 열지 않은 주문 */
export const openOrders = state => state.orders.filter(o => !o.canceledAt && !o.openedAt);
export const ownedCount = (state, id) => state.gear.filter(g => g.id === id).length;
export const comingOrder = (state, id) => openOrders(state).find(o => o.items.some(i => i.id === id)) ?? null;

const same = (a, b) => a.id === b.id && a.finish === b.finish && a.size === b.size && SIDES.every(([side]) => (a[SLOT[side]] ?? null) === (b[SLOT[side]] ?? null));
export const inCart = (state, line) => state.cart.some(x => same(x, line));
export function addToCart(state, line) {
  const p = product(line.id);
  if (!p || inCart(state, line)) return false;
  const [head, reso] = SIDES.map(([side]) => (headsFor(p, side).some(x => x.id === line[SLOT[side]]) ? line[SLOT[side]] : null));
  state.cart.push({ id: line.id, finish: line.finish ?? null, size: line.size ?? null, head, reso });
  return true;
}
export const dropFromCart = (state, line) => { state.cart = state.cart.filter(x => !same(x, line)); };
/** 담은 것과 값 */
export function bill(lines, now = Date.now()) {
  const items = lines.filter(x => product(x.id)).map(({ id, finish, size, head, reso = null }) => { const c = costOf({ id, finish, size, head, reso }, now); return { id, finish, size, head, reso, price: c.price, was: c.was, headPrice: c.headPrice, resoPrice: c.resoPrice }; });
  const sum = items.reduce((n, x) => n + x.price, 0), fee = shippingFee(sum);
  return { items, sum, fee, total: sum + fee };
}

/** 살 수 있는가: 재고가 있거나, 저축 목표로 맡아 둔 것. 목표는 재고가 있을 때만 정할 수 있어서 품절되어도 그 하나는 남아 있다. */
export const canBuy = (state, id, now) => inStock(id, now) || state.wish === id;
/** 담은 것에서 품절된 것을 골라낸다: { lines(살 수 있는 줄), gone(빠지는 줄) }. 북에 함께 끼울 헤드만 품절이면 헤드만 빠진다 */
export function sellable(state, lines, now) {
  const film = id => (id && inStock(id, now) ? id : null), all = lines.map(x => ({ ...x, head: film(x.head), reso: film(x.reso) }));
  return { lines: all.filter(x => canBuy(state, x.id, now)), gone: lines.filter((x, i) => !canBuy(state, x.id, now) || !same(x, all[i])) };
}

/** 결제하면 돈이 바로 나가고, 물건은 택배로 온다. 품절된 것은 주문에서도 장바구니에서도 빠진다. */
export function placeOrder(state, lines, request = REQUESTS[0], now = Date.now()) {
  const { lines: here, gone } = sellable(state, lines, now), { items, fee, total } = bill(here, now);
  if (!items.length || balance(state) < total) return null;
  const order = { id: newId(), at: now, items, fee, total, request, canceledAt: null, openedAt: null, told: false, before: { cart: state.cart, wish: state.wish } };
  state.orders.push(order);
  state.cart = state.cart.filter(x => ![...items, ...gone].some(i => same(i, x)));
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
    const p = product(i.id), films = SIDES.map(([side]) => ({ side, h: isDrum(p) && product(i[SLOT[side]]), paid: i[`${SLOT[side]}Price`] })).filter(x => x.h).map(x => ({ ...x, paid: x.paid ?? x.h.sizes[inches(p)] }));
    const g = { uid: newId(), id: i.id, finish: i.finish ?? null, size: i.size ?? null, at: now, paid: i.price - films.reduce((n, x) => n + x.paid, 0), head: null, reso: null };
    state.gear.push(g);
    for (const { side, h, paid } of films) { const mine = { uid: newId(), id: h.id, finish: null, size: inches(p), at: now, paid, head: null }; state.gear.push(mine); g[SLOT[side]] = mine.uid; }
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
