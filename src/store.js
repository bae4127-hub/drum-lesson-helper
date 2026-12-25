// 저장되는 모든 자료와 점수 규칙. 화면과 오디오는 모른다.
import { dayKey, addDays } from './time.js';
import { defaultRhythm, fullRhythm } from './sequencer.js';
import {
  PARTS, SKINS, ALBUM_MIN_BEATS, ALBUMS_ON_SALE, COPY_PRICE, MINUTES_PER_COPY, canMakeBeats,
} from './game.js';

export const DAILY_POINT_CAP = 40;
export const PASS_POINTS = 20;
export const CONFIRM_POINTS = 50;
export const MIN_SESSION_SECONDS = 10;
export const TASK_SECONDS = 300;
export const TODAY_LIMIT = 3;
export const DEFAULT_PASS_RULE = '틀리지 않고 연속 3번';

let seq = 0;
/** 와이파이(http) 시험 접속에서도 되도록 crypto.randomUUID를 쓰지 않는다. */
export const newId = () =>
  `${Date.now().toString(36)}-${(seq++).toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

export const createState = () => ({
  version: 1,
  settings: { name: '', lessonDay: null, goalMinutes: 30 },
  lessons: [],
  tasks: [],
  sessions: [],
  ledger: [],
  live: null,
  rhythm: defaultRhythm(),
  presets: [], // 재생목록의 곡: { id, name, rhythm, bars, list }
  lists: [{ id: 'main', name: '기본' }],
  listId: 'main',
  stage: { auto: false, now: false }, // 자동 넘김, 마디를 기다리지 않고 바로 바꾸기
  owned: [],
  skins: ['march'],
  skin: 'march',
  beats: [],
  albums: [],
  look: {}, // 앱의 모습(look.js). 비어 있으면 처음 모습
  oldLooks: [],
  chat: [],
  askDraft: '',
  requests: [],
  learn: { step: 1, items: {}, ear: { right: 0, total: 0 }, read: [], exam: [] },
});

/** 불러온 자료에 빠진 칸을 채운다. 형식이 다르면 null. */
export function restore(raw) {
  if (!raw || typeof raw !== 'object' || raw.version !== 1) return null;
  const base = createState();
  const out = { ...base };
  for (const key of Object.keys(base)) {
    if (raw[key] === undefined) continue;
    if (Array.isArray(base[key]) !== Array.isArray(raw[key])) return null;
    out[key] = raw[key];
  }
  out.settings = { ...base.settings, ...raw.settings };
  out.rhythm = fullRhythm(raw.rhythm);
  out.stage = { ...base.stage, ...raw.stage };
  out.learn = { ...base.learn, ...raw.learn };
  if (!out.lists.length) out.lists = base.lists;
  out.presets = out.presets.map(p => ({ bars: 8, list: 'main', ...p, rhythm: fullRhythm(p.rhythm) }));
  return out;
}

// ── 점수 ──────────────────────────────────────────────
export const balance = state => state.ledger.reduce((sum, e) => sum + e.amount, 0);

/** 같은 id로는 한 번만 적립된다. */
function post(state, id, amount, note, at = Date.now()) {
  if (!amount || state.ledger.some(e => e.id === id)) return 0;
  state.ledger.push({ id, amount, note, at });
  return amount;
}

// ── 연습 ──────────────────────────────────────────────
export const daySeconds = (state, day) =>
  state.sessions.reduce((sum, s) => (s.day === day ? sum + s.seconds : sum), 0);

export const taskSeconds = (state, taskId, day) =>
  state.sessions.reduce((sum, s) => (s.taskId === taskId && (!day || s.day === day) ? sum + s.seconds : sum), 0);

const cappedMinutes = seconds => Math.min(DAILY_POINT_CAP, Math.floor(seconds / 60));

export function finishPractice(state, run, rng = Math.random) {
  const seconds = Math.floor(run.seconds);
  if (seconds < MIN_SESSION_SECONDS || state.sessions.some(s => s.id === run.id)) return null;

  const day = dayKey(run.startedAt);
  const before = cappedMinutes(daySeconds(state, day));
  state.sessions.push({
    id: run.id, day, startedAt: run.startedAt, seconds,
    taskId: run.taskId ?? null, itemId: run.itemId ?? null, startBpm: run.startBpm, endBpm: run.endBpm,
  });
  const after = cappedMinutes(daySeconds(state, day));

  const task = state.tasks.find(t => t.id === run.taskId);
  if (task) task.curBpm = run.endBpm;

  const points = post(state, `practice:${run.id}`, after - before, '메트로놈 연습');

  const onSale = state.albums.slice(-ALBUMS_ON_SALE);
  const each = Math.floor(after / MINUTES_PER_COPY) - Math.floor(before / MINUTES_PER_COPY);
  for (const album of onSale) album.sold += each;
  const copies = each * onSale.length;
  const sales = post(state, `sales:${run.id}`, copies * COPY_PRICE, `앨범 ${copies}장 판매`);

  let surprise = 0;
  const boxId = `box:${day}`;
  if (seconds >= TASK_SECONDS && !state.ledger.some(e => e.id === boxId) && rng() < 1 / 7) {
    surprise = post(state, boxId, 10 + Math.floor(rng() ** 2 * 10) * 10, '깜짝 상자');
  }
  return { seconds, points, copies, sales, surprise, capped: after === DAILY_POINT_CAP };
}

/** 앱이 갑자기 꺼졌을 때 남아 있던 연습을 기록으로 옮긴다. */
export function recoverLive(state) {
  const live = state.live;
  state.live = null;
  return live ? finishPractice(state, live, () => 1) : null;
}

/** 쉬어도 점수는 깎지 않는다. 오늘 아직 안 했으면 어제까지 이어진 날을 센다. */
export function streak(state, today) {
  const days = new Set(state.sessions.map(s => s.day));
  let day = days.has(today) ? today : addDays(today, -1);
  let n = 0;
  while (days.has(day)) { n += 1; day = addDays(day, -1); }
  return n;
}

// ── 재생목록 ──────────────────────────────────────────
export const songsOf = state => state.presets.filter(p => p.list === state.listId);

/** 곡을 고르면 박자와 소리는 곡을 따르고, 크기·예비박·타이머·번쩍임은 지금 쓰는 대로 둔다. */
export function songRhythm(state, song) {
  const { volume, countIn, timer, flash, vibrate, ramp } = state.rhythm;
  return { ...fullRhythm(song.rhythm), volume, countIn, timer, flash, vibrate, ramp: { ...ramp, on: false } };
}

export function addSong(state, name, bars = 8) {
  const song = { id: newId(), name: name.trim(), rhythm: structuredClone({ ...state.rhythm, ramp: { ...state.rhythm.ramp, on: false } }), bars, list: state.listId };
  state.presets.push(song);
  return song;
}

/** 같은 목록 안에서 자리를 옮긴다. */
export function moveSong(state, id, d) {
  const mine = songsOf(state), i = mine.findIndex(p => p.id === id), other = mine[i + d];
  if (!other) return;
  const a = state.presets.indexOf(mine[i]), b = state.presets.indexOf(other);
  [state.presets[a], state.presets[b]] = [other, mine[i]];
}

export function removeList(state, id) {
  if (state.lists.length < 2) return false;
  state.lists = state.lists.filter(l => l.id !== id);
  state.presets = state.presets.filter(p => p.list !== id);
  if (state.listId === id) state.listId = state.lists[0].id;
  return true;
}

// ── 배우기 ────────────────────────────────────────────
export const itemSeconds = (state, itemId) => state.sessions.reduce((sum, s) => (s.itemId === itemId ? sum + s.seconds : sum), 0);

/** 틀리지 않고 친 빠르기를 남긴다. 5분 넘게 연습한 것이 목표에 닿으면 한 번만 점수를 준다. */
export function recordBest(state, itemId, bpm, goal, today = dayKey()) {
  const it = state.learn.items[itemId] ??= {};
  const better = bpm > (it.best ?? 0);
  if (better) it.best = bpm;
  const enough = itemSeconds(state, itemId) >= TASK_SECONDS;
  let points = 0;
  if ((it.best ?? 0) >= goal && enough && !it.done) { it.done = today; points = post(state, `item:${itemId}`, PASS_POINTS, '배우기 목표 달성'); }
  return { better, points, short: (it.best ?? 0) >= goal && !enough };
}

// ── 할 일 ─────────────────────────────────────────────
export function makeTask(fields, lessonId = null) {
  return {
    id: newId(), lessonId, title: '', how: '', measures: null,
    startBpm: null, goalBpm: null, curBpm: null, passRule: DEFAULT_PASS_RULE, itemId: null,
    quote: null, atSec: null, status: 'todo', passedDay: null, createdAt: Date.now(),
    ...fields,
  };
}

/** 오래 안 한 것부터 최대 3개. 오늘 연습하거나 통과해도 목록이 바뀌지 않는다. */
export function todayTasks(state, today) {
  const last = {};
  for (const s of state.sessions)
    if (s.taskId && s.day < today && (last[s.taskId] ?? '') < s.day) last[s.taskId] = s.day;
  return state.tasks
    .filter(t => t.status === 'todo' || t.passedDay === today)
    .map((t, i) => ({ t, i, key: last[t.id] ?? '' }))
    .sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : a.i - b.i))
    .slice(0, TODAY_LIMIT)
    .map(x => x.t);
}

const find = (state, id) => state.tasks.find(t => t.id === id);

export function passTask(state, id, today = dayKey()) {
  const task = find(state, id);
  if (!task || task.status !== 'todo') return 0;
  task.status = 'passed';
  task.passedDay = today;
  return post(state, `pass:${id}`, PASS_POINTS, `통과: ${task.title}`);
}

/** 잘못 눌렀을 때. 이미 점수를 써 버렸으면 되돌리지 않는다. */
export function undoPass(state, id) {
  const task = find(state, id);
  if (!task || task.status !== 'passed' || balance(state) < PASS_POINTS) return false;
  task.status = 'todo';
  task.passedDay = null;
  state.ledger = state.ledger.filter(e => e.id !== `pass:${id}`);
  return true;
}

export function confirmTask(state, id) {
  const task = find(state, id);
  if (!task || task.status !== 'passed') return 0;
  task.status = 'confirmed';
  return post(state, `confirm:${id}`, CONFIRM_POINTS, `선생님 확인: ${task.title}`);
}

export function removeLesson(state, id) {
  state.lessons = state.lessons.filter(l => l.id !== id);
  state.tasks = state.tasks.filter(t => t.lessonId !== id);
}

// ── 악기점과 앨범 ─────────────────────────────────────
function spend(state, id, price, note) {
  if (balance(state) < price) return false;
  if (price) post(state, id, -price, note);
  return true;
}

export function buyPart(state, id) {
  const part = PARTS.find(p => p.id === id);
  if (!part || state.owned.includes(id) || !spend(state, `part:${id}`, part.price, `${part.name} 구입`)) return false;
  state.owned.push(id);
  return true;
}

export function buySkin(state, id) {
  const skin = SKINS.find(s => s.id === id);
  if (!skin) return false;
  if (!state.skins.includes(id)) {
    if (!spend(state, `skin:${id}`, skin.price, `${skin.name} 색 구입`)) return false;
    state.skins.push(id);
  }
  state.skin = id;
  return true;
}

export function saveBeat(state, beat) {
  if (!canMakeBeats(state.owned)) return null;
  const steps = {};
  for (const id of state.owned) if (beat.steps[id]?.some(Boolean)) steps[id] = beat.steps[id].map(Boolean);
  if (!Object.keys(steps).length) return null;
  const saved = { id: beat.id ?? newId(), name: beat.name.trim() || `비트 ${state.beats.length + 1}`, bpm: beat.bpm, steps };
  const i = state.beats.findIndex(b => b.id === saved.id);
  if (i < 0) state.beats.push(saved); else state.beats[i] = saved;
  return saved;
}

/** 앨범에는 그때의 비트를 복사해 담는다. 나중에 비트를 고쳐도 앨범은 그대로다. */
export function releaseAlbum(state, { title, beatIds, hue }) {
  const tracks = beatIds.map(id => state.beats.find(b => b.id === id)).filter(Boolean);
  if (tracks.length < ALBUM_MIN_BEATS || !title.trim()) return null;
  const album = { id: newId(), title: title.trim(), hue, tracks: structuredClone(tracks), sold: 0, day: dayKey() };
  state.albums.push(album);
  return album;
}

export const totalSold = state => state.albums.reduce((n, a) => n + a.sold, 0);
