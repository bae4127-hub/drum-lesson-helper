// 화면 전환과 연습 한 번의 흐름(시작 → 기록 → 정산)을 맡는다.
import * as S from './store.js';
import { load, save, getAudio } from './persist.js';
import { unlock, loadSounds, now, context, click, Runner } from './audio.js';
import { Sequencer } from './sequencer.js';
import { clock } from './time.js';
import { h, icon, toast, sheet } from './ui/dom.js';
import { createNav } from './ui/nav.js';
import * as today from './ui/today.js';
import * as lessons from './ui/lessons.js';
import * as metro from './ui/metro.js';
import * as studio from './ui/studio.js';

const TABS = { today: ['오늘', today], lessons: ['레슨', lessons], metro: ['메트로놈', metro], studio: ['스튜디오', studio] };
const IDLE_MS = 10 * 60 * 1000, ANSWER_MS = 60 * 1000, LIVE_EVERY = 15;
const $ = id => document.getElementById(id);

const loaded = load();
let saveTimer = null;

const app = {
  state: loaded.state, tab: 'today', page: null, live: null, player: null, playing: null, draft: null, part: 'hihat',

  save() {
    clearTimeout(saveTimer);
    saveTimer = null;
    if (!save(app.state)) toast('저장 공간이 부족해서 저장하지 못했어. 설정에서 백업해 줘.');
  },

  setRhythm(patch) {
    app.state.rhythm = { ...app.state.rhythm, ...patch };
    practice.runner?.sequencer.update(app.state.rhythm);
    clearTimeout(saveTimer);
    saveTimer = setTimeout(app.save, 300);
  },

  replaceState(next) {
    practice.stop({ quiet: true });
    app.state = next;
    practice.taskId = null;
    app.save();
    app.render();
  },

  go(tab, page = null) {
    track({ tab, page });
    app.show({ tab, page });
  },

  show({ tab, page }) {
    app.stopPlayer();
    app.tab = tab;
    app.page = page;
    app.render();
    scrollTo(0, 0);
    $('view').focus({ preventScroll: true });
  },

  render() {
    app.live = null;
    document.documentElement.dataset.skin = app.state.skin;
    document.querySelector('meta[name=theme-color]').content = getComputedStyle(document.documentElement).getPropertyValue('--hero').trim();
    $('view').replaceChildren(TABS[app.tab][1].render(app));
    $('tabs').replaceChildren(...Object.entries(TABS).map(([id, [name]]) =>
      h('button', { 'aria-current': app.tab === id ? 'page' : null, onclick: () => app.go(id) }, icon(id), h('span', {}, name))));
    drawNowbar();
  },

  stopPlayer() { app.player?.stop(); app.player = null; app.playing = null; },

  pass(taskId) {
    const points = S.passTask(app.state, taskId);
    app.save();
    app.render();
    if (points) toast(`통과! +${points}점`, { label: '되돌리기', run: () => {
      if (!S.undoPass(app.state, taskId)) return toast('점수를 이미 써서 되돌릴 수 없어.');
      app.save(); app.render();
    } });
  },

  async playLesson(lessonId, atSec) {
    if (practice.running) return toast('메트로놈을 먼저 멈춰 줘.');
    app.stopPlayer();
    let blob = null;
    try { blob = await getAudio(lessonId); } catch { /* 아래에서 안내 */ }
    if (!blob) return toast('이 기기에 녹음 파일이 없어.');
    const url = URL.createObjectURL(blob);
    const from = Math.max(0, atSec - 2);
    const player = h('audio', { controls: true, src: url });
    player.addEventListener('loadedmetadata', () => { player.currentTime = from; player.play().catch(() => {}); }, { once: true });
    player.addEventListener('error', () => toast('이 녹음 파일은 재생할 수 없어.'));
    const jump = d => h('button', { class: 'btn', onclick: () => { player.currentTime = Math.max(0, player.currentTime + d); } }, `${Math.abs(d)}초 ${d < 0 ? '뒤로' : '앞으로'}`);
    sheet('레슨 다시 듣기', close => [
      h('p', { class: 'hint' }, `${clock(from)}부터`), player,
      h('div', { class: 'row' }, jump(-10), jump(10)),
      h('button', { class: 'btn primary', onclick: () => close() }, '닫기'),
    ], { onclose: () => { player.pause(); URL.revokeObjectURL(url); } });
  },
};

const track = createNav(app.show);

const practice = app.practice = {
  runner: null, taskId: null, info: null, lastTouch: 0, idle: null, wake: null, ticker: null, starting: false,

  get running() { return Boolean(this.runner); },
  get elapsed() { return this.runner ? this.runner.elapsed : 0; },
  get task() { return app.state.tasks.find(t => t.id === this.taskId) ?? null; },

  choose(taskId) {
    this.taskId = taskId;
    const bpm = this.task?.curBpm ?? this.task?.startBpm;
    if (bpm) app.setRhythm({ bpm });
    app.render();
  },

  startTask(taskId) {
    if (this.running) this.stop({ quiet: true });
    this.taskId = taskId;
    const bpm = this.task.curBpm ?? this.task.startBpm;
    if (bpm) app.setRhythm({ bpm });
    app.go('metro');
    this.start();
  },

  toggle() { this.running ? this.stop() : this.start(); },

  async start() {
    if (this.running || this.starting) return;
    this.starting = true;
    try { await unlock(); }
    catch { return toast('소리를 켜지 못했어. 인터넷을 확인하고 다시 눌러 줘.'); }
    finally { this.starting = false; }
    app.stopPlayer();
    const { rhythm } = app.state;
    this.info = { id: S.newId(), taskId: this.taskId, startedAt: Date.now(), startBpm: rhythm.bpm };
    this.lastTouch = Date.now();
    this.runner = new Runner(new Sequencer(rhythm, now() + 0.12), {
      play: (ev, out) => { if (ev.audible) click(out, app.state.rhythm.sound, ev.time, ev.level, app.state.rhythm.volume); },
      onEvent: ev => {
        if (app.live) app.live.beat(ev);
        else if (ev.bpm !== app.state.rhythm.bpm) app.setRhythm({ bpm: ev.bpm });
      },
    });
    // 전화가 오면 아이폰이 소리를 멈춘다. 그때까지의 연습을 기록한다.
    context().onstatechange = () => { if (this.running && context().state !== 'running') this.stop({ why: '전화나 다른 소리 때문에 멈췄어.' }); };
    navigator.wakeLock?.request('screen').then(w => { if (this.running) this.wake = w; else w.release(); }).catch(() => {});
    let ticks = 0;
    this.ticker = setInterval(() => {
      ticks += 1;
      app.live?.tick();
      drawNowbar();
      if (ticks % LIVE_EVERY === 0) { app.state.live = this.snapshot(); app.save(); }
      if (Math.floor(this.elapsed) === S.TASK_SECONDS && this.task) toast('5분 했어! 다음 카드로 넘어가도 좋아.');
      if (!this.idle && Date.now() - this.lastTouch > IDLE_MS) this.askIdle();
    }, 1000);
    app.live?.tick();
    drawNowbar();
  },

  snapshot(seconds = this.elapsed) { return { ...this.info, seconds, endBpm: app.state.rhythm.bpm }; },

  /** 10분 동안 화면을 건드리지 않으면 묻고, 1분 안에 답이 없으면 물은 때까지만 기록한다. */
  askIdle() {
    const until = this.elapsed;
    const close = sheet('계속 연습 중이야?', done => [
      h('p', {}, '1분 안에 누르지 않으면 여기까지 기록하고 멈출게.'),
      h('button', { class: 'btn go', onclick: () => done() }, '계속할래'),
    ], { onclose: () => { clearTimeout(this.idle?.timer); this.idle = null; this.lastTouch = Date.now(); } });
    this.idle = { close, timer: setTimeout(() => { close(); this.stop({ seconds: until, why: '답이 없어서 멈췄어.' }); }, ANSWER_MS) };
  },

  stop({ quiet = false, seconds, why } = {}) {
    if (!this.running) return;
    const run = this.snapshot(seconds);
    const task = this.task;
    this.runner.stop();
    this.runner = null;
    clearInterval(this.ticker);
    this.idle?.close();
    this.wake?.release().catch(() => {});
    this.wake = null;
    app.state.live = null;
    const result = S.finishPractice(app.state, run);
    app.save();
    app.render();
    if (!result) return toast('10초보다 짧아서 기록하지 않았어.');
    if (quiet) return toast(`${clock(result.seconds)} 기록했어. +${result.points + result.sales + result.surprise}점`);
    settle(run, result, task, why);
  },
};

function settle(run, r, task, why) {
  const lines = [
    ['연습', r.points, r.capped ? '오늘 받을 수 있는 연습 점수를 다 받았어' : r.points ? null : '오늘 연습이 1분 모일 때마다 1점이야'],
    r.copies > 0 && [`앨범 ${r.copies}장 판매`, r.sales],
    r.surprise > 0 && ['깜짝 상자!', r.surprise],
  ].filter(Boolean);
  sheet('연습 끝', close => [
    why && h('p', { class: 'warn' }, why),
    h('p', { class: 'result' }, h('b', {}, clock(r.seconds)), h('span', {}, `${task?.title ?? '자유 연습'} · ${run.startBpm === run.endBpm ? `${run.endBpm} BPM` : `${run.startBpm} → ${run.endBpm} BPM`}`)),
    h('dl', { class: 'receipt' }, lines.map(([name, n, note]) => h('div', {}, h('dt', {}, name, note && h('small', {}, note)), h('dd', {}, `+${n}`)))),
    task?.status === 'todo'
      ? [h('p', { class: 'rule' }, `"${task.passRule}" 했어?`), h('div', { class: 'row' },
          h('button', { class: 'btn', onclick: () => close() }, '더 연습할래'),
          h('button', { class: 'btn primary', onclick: () => { close(); app.pass(task.id); } }, '통과! +20'))]
      : h('button', { class: 'btn primary', onclick: () => close() }, '좋아'),
  ]);
}

/** 다른 탭을 보는 동안에도 메트로놈을 멈출 수 있게 한다. */
function drawNowbar() {
  const bar = $('nowbar');
  bar.hidden = !practice.running || app.tab === 'metro';
  if (bar.hidden) return bar.replaceChildren();
  if (!bar.firstChild) bar.append(
    h('button', { class: 'item', onclick: () => app.go('metro') }, h('b'), h('span')),
    h('button', { class: 'btn', 'aria-label': '메트로놈 멈추기', onclick: () => practice.stop() }, icon('stop', 20)));
  const [time, text] = bar.firstChild.children;
  time.textContent = clock(practice.elapsed);
  text.textContent = `${app.state.rhythm.bpm} BPM · ${practice.task?.title ?? '자유 연습'}`;
}

for (const type of ['pointerdown', 'keydown']) addEventListener(type, () => { practice.lastTouch = Date.now(); }, { capture: true, passive: true });
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') {
    app.stopPlayer();
    practice.stop({ why: '화면이 꺼지거나 다른 앱으로 넘어가서 멈췄어.' });
    if (saveTimer) app.save();
  } else if (!practice.running && !document.querySelector('dialog[open]') && app.tab === 'today') app.render(); // 날짜가 바뀌었을 수 있다
});

loadSounds().catch(() => {}); // 실패하면 처음 소리를 낼 때 다시 시도하고 알려 준다
const recovered = S.recoverLive(app.state);
if (recovered) app.save();
app.render();
if (loaded.broken) toast('저장된 자료를 읽지 못해 새로 시작했어. 백업이 있으면 설정에서 불러와 줘.');
else if (recovered) toast(`지난번에 갑자기 꺼진 연습 ${clock(recovered.seconds)}을 기록해 뒀어.`);

if ('serviceWorker' in navigator && location.hostname !== 'localhost') navigator.serviceWorker.register('sw.js').catch(() => {});
