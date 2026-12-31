// 화면 전환과 연습의 흐름(시작 → 멈춤 → 타이머에 쌓기)을 맡는다. 정산은 ui/diary.js
import * as S from './store.js';
import { load, save, getAudio } from './persist.js';
import { unlock, loadSounds, now, context, Runner } from './audio.js';
import { beat, land, warm } from './clicks.js';
import { Sequencer, goalOf, timerSize } from './sequencer.js';
import { clock } from './time.js';
import { findItem } from './course.js';
import { won } from './game.js';
import { h, icon, toast, sheet, figure, swap, softTouch } from './ui/dom.js';
import { freeze } from './ui/stage.js';
import { paintTheme } from './themes.js';
import { unbox } from './ui/shop.js';
import { createNav } from './ui/nav.js';
import * as today from './ui/today.js';
import * as lessons from './ui/lessons.js';
import * as learn from './ui/learn.js';
import * as metro from './ui/metro.js';
import * as drums from './ui/drums.js';
import * as play from './ui/play.js';
import * as omuel from './ui/omuel.js';
import { settleSheet } from './ui/diary.js';
import * as bonus from './ui/bonus.js';

const TABS = [['today', '오늘'], ['metro', '메트로놈'], ['omuel', '오무엘'], ['drums', '내 드럼'], ['play', '놀이방'], ['learn', '배우기']];
const VIEWS = { today, lessons, learn, metro, drums, play, omuel }; // 레슨 노트는 탭이 아니라 오늘 화면에서 들어간다
const IDLE_MS = 10 * 60 * 1000, ANSWER_MS = 60 * 1000, LIVE_EVERY = 15, REST_SECONDS = 30 * 60;
const $ = id => document.getElementById(id);

const loaded = load();
let saveTimer = null;
let update = null; // 다 내려받고 기다리는 새 버전

const app = {
  state: loaded.state, overlay: null, leave: null, resume: null, tab: 'today', page: null, live: null, player: null,

  save() {
    clearTimeout(saveTimer);
    saveTimer = null;
    if (!save(app.state)) toast('저장 공간 부족. 저장 실패');
  },

  setRhythm(patch) {
    app.state.rhythm = { ...app.state.rhythm, ...patch };
    if (!practice.item) practice.runner?.sequencer.update(app.state.rhythm);
    clearTimeout(saveTimer);
    saveTimer = setTimeout(app.save, 300);
  },

  replaceState(next) {
    practice.stop();
    app.state = next;
    practice.taskId = null;
    app.save();
    app.render();
  },

  go(tab, page = null) {
    track({ tab, page });
    app.show({ tab, page });
  },

  back() { nav.back(); },

  show({ tab, page }, y = 0) {
    app.stopPlayer();
    app.leave?.(); // 튜너의 마이크처럼 화면을 떠날 때 꺼야 하는 것
    app.leave = app.resume = null;
    app.tab = tab;
    app.page = page;
    const from = scrollY;
    app.render({ shift: y - from });
    scrollTo(0, y);
    $('view').focus({ preventScroll: true });
  },

  render({ shift } = {}) {
    app.live = null;
    freeze();
    paintTheme(app.trying ?? app.state.theme);
    swap($('view'), VIEWS[app.tab].render(app), shift === undefined ? { ms: 240 } : { shift });
    const at = app.tab === 'lessons' ? 'today' : app.tab;
    for (const b of $('tabs').children) { if (b.dataset.id === at) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); }
    drawNowbar();
  },

  stopPlayer() { app.player?.stop(); app.player = null; },

  pass(taskId) {
    const pay = S.passTask(app.state, taskId);
    app.save();
    app.render();
    if (pay) toast(`완료 +${won(pay)}`, { label: '되돌리기', run: () => {
      if (!S.undoPass(app.state, taskId)) return toast('이미 쓴 돈이라 되돌리기 불가');
      app.save(); app.render();
    } });
  },

  async playLesson(lessonId, atSec) {
    if (practice.running) return toast('메트로놈 정지 후 재생 가능');
    app.stopPlayer();
    let blob = null;
    try { blob = await getAudio(lessonId); } catch { /* 아래에서 안내 */ }
    if (!blob) return toast('이 기기에 녹음 파일 없음');
    const url = URL.createObjectURL(blob);
    const from = Math.max(0, atSec - 2);
    const player = h('audio', { controls: true, src: url });
    player.addEventListener('loadedmetadata', () => { player.currentTime = from; player.play().catch(() => {}); }, { once: true });
    player.addEventListener('error', () => toast('재생할 수 없는 녹음 파일'));
    const jump = d => h('button', { class: 'btn', onclick: () => { player.currentTime = Math.max(0, player.currentTime + d); } }, `${Math.abs(d)}초 ${d < 0 ? '뒤로' : '앞으로'}`);
    sheet('레슨 녹음', () => [player, h('div', { class: 'row' }, jump(-10), jump(10))], { onclose: () => { player.pause(); URL.revokeObjectURL(url); } });
  },
};

const nav = createNav(app.show, app.tab), track = nav.track;

const practice = app.practice = {
  runner: null, taskId: null, item: null, info: null, last: null, lastTouch: 0, idle: null, wake: null, ticker: null, starting: false, begun: 0, whole: false, goal: 0,

  get running() { return Boolean(this.runner); },
  get elapsed() { return this.runner ? this.runner.elapsed : 0; },
  /** 정산한 뒤로 쌓인 시간. 멈춰도 그대로 남는다. */
  get total() { return S.pendingSeconds(app.state) + this.elapsed; },
  /** 이번에 끝까지 친 마디 수와, 정산한 뒤로 쌓인 마디 수 */
  get bars() { return this.runner ? Math.max(0, this.begun - (this.whole ? 0 : 1)) : 0; },
  get totalBars() { return S.pendingBars(app.state) + this.bars; },
  /** 타이머가 멈출 곳을 정한다. 시작할 때와, 치는 중에 타이머를 바꿨을 때 */
  aim() { const { timer } = app.state.rhythm; this.goal = goalOf(timerSize(timer), timer.by === 'bars' ? this.totalBars : this.total, true); },
  get bpm() { return this.item ? this.item.bpm() : app.state.rhythm.bpm; },
  get title() { return this.item?.title ?? this.task?.title ?? '자유 연습'; },
  get task() { return app.state.tasks.find(t => t.id === this.taskId) ?? null; },

  startTask(taskId) {
    this.stop();
    this.taskId = taskId;
    if (findItem(this.task.itemId)) return app.go('learn', { name: 'item', id: this.task.itemId, taskId }); // 악보가 있는 연습
    const bpm = this.task.curBpm ?? this.task.startBpm;
    if (bpm) app.setRhythm({ bpm });
    app.go('metro');
    this.start();
  },

  toggle() { this.running ? this.stop() : this.start(); },

  /** item을 주면 메트로놈 대신 배우기의 악보를 친다: { id, title, taskId, goal, bpm(), sequencer(t), play(ev, out), onstop?() } */
  async start({ item = null } = {}) {
    if (this.running || this.starting) return;
    this.starting = true;
    try { await unlock(); }
    catch { return toast('소리 불러오기 실패. 인터넷 연결 확인 필요'); }
    finally { this.starting = false; }
    app.stopPlayer();
    const { rhythm } = app.state;
    warm(app.state, rhythm.sound);
    this.item = item;
    if (item) this.taskId = item.taskId ?? null;
    this.info = { id: S.newId(), taskId: this.taskId, itemId: item?.id ?? null, startedAt: Date.now(), startBpm: this.bpm };
    this.lastTouch = Date.now();
    this.last = null;
    this.begun = 0;
    this.whole = false;
    this.aim();
    const end = () => { this.whole = true; this.stop({ why: item || !app.state.rhythm.timer.on ? undefined : `${this.goal}마디 완료` }); };
    this.runner = item ? new Runner(item.sequencer(now() + 0.12), { play: item.play, onEnd: end, onEvent: ev => {
      if (ev.kind === 'click' && ev.strong && !ev.counting) this.begun += 1;
      land(app.state);
      app.live?.note?.(ev);
    } })
      : new Runner(new Sequencer(rhythm, now() + 0.12, Math.random, bar => { const { timer } = app.state.rhythm; return timer.on && timer.by === 'bars' && S.pendingBars(app.state) + bar >= this.goal; }), {
        play: (ev, out) => {
          if (!ev.audible) return;
          const { sound, volume } = app.state.rhythm;
          beat(app.state, out, ev.poly === undefined ? sound : sound === 'pulse' ? 'beep' : 'pulse', ev.time, ev.level, volume);
        },
        onEvent: ev => this.onBeat(ev),
        onEnd: end,
      });
    // 전화가 오면 아이폰이 소리를 멈춘다. 그때까지의 연습은 타이머에 남는다.
    context().onstatechange = () => { if (this.running && context().state !== 'running') this.stop({ why: '다른 소리로 멈춤' }); };
    navigator.wakeLock?.request('screen').then(w => { if (this.running) this.wake = w; else w.release(); }).catch(() => {});
    let ticks = 0;
    this.ticker = setInterval(() => {
      ticks += 1;
      app.live?.tick?.();
      drawNowbar();
      if (ticks % LIVE_EVERY === 0) { app.state.live = this.snapshot(); app.save(); }
      app.overlay?.tick?.();
      const { timer } = app.state.rhythm;
      if (!this.item && timer.on && timer.by === 'time' && this.total >= this.goal) return this.stop({ seconds: this.goal - S.pendingSeconds(app.state), why: `${this.goal / 60}분 완료` });
      if (Math.floor(this.elapsed) === REST_SECONDS) toast('30분 경과');
      if (!this.idle && Date.now() - this.lastTouch > IDLE_MS) this.askIdle();
    }, 1000);
    app.live?.tick?.();
    drawNowbar();
  },

  onBeat(ev) {
    if (!ev.counting && !ev.sub && ev.poly === undefined && ev.beat === 0) this.begun = ev.bar + 1;
    if (ev.bpm !== app.state.rhythm.bpm && ev.poly === undefined) { app.setRhythm({ bpm: ev.bpm }); app.live?.bpm?.(); app.overlay?.redraw?.(); }
    app.live?.beat?.(ev);
    app.overlay?.beat?.(ev);
    if (land(app.state)) app.live?.redraw?.(); // 방금 찢어지거나 깨졌다. 박과 시간은 그대로 간다
    if (ev.sub || ev.poly !== undefined || !ev.audible) return;
    if (app.state.rhythm.flash) flash(ev.level);
    if (app.state.rhythm.vibrate) navigator.vibrate?.(ev.level === 3 ? 60 : 25);
  },

  snapshot(seconds = this.elapsed) { return { ...this.info, seconds, bars: this.bars, endBpm: this.bpm }; },

  /** 10분 동안 화면을 건드리지 않으면 묻고, 1분 안에 답이 없으면 물은 때까지만 센다. */
  askIdle() {
    const until = this.elapsed;
    const close = sheet('연습 계속?', done => [
      h('p', {}, '1분 뒤 여기까지 기록하고 정지'),
      h('button', { class: 'btn primary', onclick: () => done() }, '계속하기'),
    ], { onclose: () => { clearTimeout(this.idle?.timer); this.idle = null; this.lastTouch = Date.now(); } });
    this.idle = { close, timer: setTimeout(() => { close(); this.stop({ seconds: until, why: '10분 무응답으로 정지' }); }, ANSWER_MS) };
  },

  stop({ seconds, why } = {}) {
    if (!this.running) return;
    const run = this.snapshot(seconds);
    const { item } = this;
    this.runner.stop();
    land(app.state, true);
    this.runner = null;
    clearInterval(this.ticker);
    this.idle?.close();
    this.wake?.release().catch(() => {});
    this.wake = null;
    this.item = null;
    app.state.live = null;
    S.addRun(app.state, run);
    this.last = item && { id: item.id, bpm: run.endBpm, goal: item.goal, taskId: item.taskId };
    item?.onstop?.();
    app.save();
    app.render();
    app.overlay?.redraw?.();
    if (why) toast(why);
  },

  /** 배우기 연습은 친 빠르기를 기록으로 남길 수 있다. 남길지는 치는 사람이 정한다. */
  keepLine(id) {
    const run = this.last;
    if (run?.id !== id || run.bpm <= (app.state.learn.items[id]?.best ?? 0)) return null;
    return h('button', { class: 'btn quiet', onclick: () => {
      const res = S.recordBest(app.state, id, run.bpm, run.goal), linked = app.state.tasks.find(t => t.id === run.taskId && t.status === 'todo');
      this.last = null;
      app.save();
      app.render();
      if (linked && run.bpm >= run.goal) return app.pass(linked.id);
      if (res.pay) toast(`목표 ${run.goal} BPM 달성 +${won(res.pay)}`);
    } }, `최고 기록 ${run.bpm} BPM 저장`);
  },

  settle() { this.stop(); settleSheet(app); },
};

/** 화면을 번쩍인다. 빛에 민감한 사람을 위해 1초에 세 번을 넘기지 않는다. */
let lastFlash = 0;
function flash(level) {
  const t = performance.now();
  if (t - lastFlash < 340) return;
  lastFlash = t;
  const el = $('flash');
  ([...document.querySelectorAll('dialog[open]')].at(-1) ?? document.body).append(el);
  el.animate([{ opacity: level === 3 ? 0.9 : 0.5 }, { opacity: 0 }], { duration: 170, easing: 'ease-out' });
}

/** 다른 탭을 보는 동안에도 메트로놈을 멈출 수 있게 한다. */
function drawNowbar() {
  const bar = $('nowbar');
  drawUpdate();
  bonus.mark(app); // 목표를 채웠으면 탭에 점을 달고, 멈춰 있을 때 축하 화면을 연다
  bar.hidden = !practice.running || (practice.item ? app.tab === 'learn' && app.page?.id === practice.item.id : app.tab === 'metro');
  if (bar.hidden) return bar.replaceChildren();
  if (!bar.firstChild) bar.append(
    h('button', { class: 'item', onclick: () => (practice.item ? app.go('learn', { name: 'item', id: practice.item.id }) : app.go('metro')) }, h('b'), h('span')),
    h('button', { class: 'btn', 'aria-label': '메트로놈 멈추기', onclick: () => practice.stop() }, icon('stop', 20)));
  const [time, text] = bar.firstChild.children;
  time.textContent = clock(practice.total);
  text.textContent = `${practice.bpm} BPM · ${practice.title}`;
}

for (const type of ['pointerdown', 'keydown']) addEventListener(type, () => { practice.lastTouch = Date.now(); }, { capture: true, passive: true });
// 블루투스 페달과 키보드: 스페이스는 시작·멈춤
document.addEventListener('keydown', e => {
  if (app.tab !== 'metro' || practice.item || e.target.closest('input, select, textarea, [role=slider]') || document.querySelector('dialog[open]:not(.stage-view)')) return;
  if (e.key === ' ' && !e.target.closest('button')) { e.preventDefault(); practice.toggle(); }
});
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') {
    app.leave?.();
    app.stopPlayer();
    practice.stop({ why: '화면 전환으로 정지' });
    if (saveTimer) app.save();
  } else {
    app.resume?.();
    if (!practice.running && !document.querySelector('dialog[open]') && (app.tab === 'today' || app.tab === 'omuel' && app.page?.name !== 'unbox')) app.render(); // 날짜나 배송이 바뀌었을 수 있다
    doorbell();
  }
});

/** 새로 도착한 택배를 한 번만 알린다. 연습 중이면 끝난 뒤에. */
function doorbell() {
  if (practice.running || document.querySelector('dialog[open]')) return;
  const news = S.arrivedOrders(app.state).filter(o => !o.told);
  if (!news.length) return;
  for (const o of news) o.told = true;
  app.save();
  if (app.tab === 'today' || app.tab === 'omuel' && [undefined, 'courier', 'order'].includes(app.page?.name)) app.render();
  toast(news.length > 1 ? `택배 ${news.length}개 도착` : '택배 도착', { label: news.length > 1 ? '보기' : '열기', run: () => (news.length > 1 ? app.go('omuel', { name: 'courier' }) : unbox(app, news[0])) });
}
setInterval(() => { if (document.visibilityState === 'visible') doorbell(); }, 30 * 1000);

$('tabs').append(...TABS.map(([id, name]) => h('button', { 'data-id': id, onclick: () => app.go(id) }, icon(id === 'play' ? 'playroom' : id), h('span', {}, name))));
softTouch();
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => paintTheme(app.trying ?? app.state.theme));
loadSounds().catch(() => {}); // 실패하면 처음 소리를 낼 때 다시 시도하고 알려 준다
if (S.recoverLive(app.state)) app.save();
app.render();
if (loaded.broken) toast('저장된 자료 읽기 실패. 원본은 보관 중');
else if (loaded.paid) {
  app.save();
  sheet('점수를 돈으로 전환 완료', close => [
    h('p', { class: 'figure huge' }, figure(won(S.balance(app.state)))),
    h('button', { class: 'btn primary', onclick: () => { close(); app.go('omuel', { name: 'bank' }); } }, '통장 보기'),
  ]);
}
else doorbell();

/** 새 버전을 다 내려받았으면 알린다. 연습이나 입력을 끊지 않게 한가한 화면에서만 보인다. */
function drawUpdate() {
  const bar = $('update');
  bar.hidden = !update || practice.running || Boolean(app.page) || app.tab === 'lessons';
  if (bar.hidden || bar.firstChild) return;
  bar.append(h('p', {}, '새 버전'),
    h('button', { class: 'btn quiet', onclick: () => {
      navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true });
      update.waiting?.postMessage('update');
    } }, '바꾸기'),
    h('button', { class: 'iconbtn', 'aria-label': '나중에', onclick: () => { update = null; drawUpdate(); } }, icon('close', 20)));
}

const CHECK_EVERY = 60 * 60 * 1000;
function watchUpdates(sw) {
  let checked = Date.now();
  sw.register('sw.js').then(reg => {
    const look = () => { if (reg.waiting && sw.controller) { update = reg; drawUpdate(); } }; // 처음 설치할 때는 알리지 않는다
    look();
    reg.addEventListener('updatefound', () => reg.installing?.addEventListener('statechange', look));
    // 홈 화면 앱은 닫지 않고 며칠씩 켜 두기도 해서, 다시 볼 때마다(한 시간에 한 번까지) 확인한다
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState !== 'visible' || Date.now() - checked < CHECK_EVERY) return;
      checked = Date.now();
      reg.update().catch(() => {});
    });
  }).catch(() => {});
}
if ('serviceWorker' in navigator && location.hostname !== 'localhost') watchUpdates(navigator.serviceWorker);
