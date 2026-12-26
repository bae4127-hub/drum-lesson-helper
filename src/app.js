// 화면 전환과 연습의 흐름(시작 → 멈춤 → 타이머에 쌓기)을 맡는다. 정산은 ui/diary.js
import * as S from './store.js';
import { load, save, getAudio } from './persist.js';
import { unlock, loadSounds, now, context, Runner } from './audio.js';
import { beat, warm } from './clicks.js';
import { Sequencer } from './sequencer.js';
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

const TABS = [['today', '오늘'], ['metro', '메트로놈'], ['learn', '배우기'], ['drums', '내 드럼'], ['play', '놀이방'], ['omuel', '오무엘']];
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
    if (!save(app.state)) toast('저장 공간이 부족해서 저장하지 못했어.');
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
    if (pay) toast(`끝! +${won(pay)}`, { label: '되돌리기', run: () => {
      if (!S.undoPass(app.state, taskId)) return toast('받은 돈을 이미 써서 되돌릴 수 없어.');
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
    sheet('레슨 녹음', () => [player, h('div', { class: 'row' }, jump(-10), jump(10))], { onclose: () => { player.pause(); URL.revokeObjectURL(url); } });
  },
};

const nav = createNav(app.show, app.tab), track = nav.track;

const practice = app.practice = {
  runner: null, taskId: null, item: null, songId: null, tag: null, info: null, last: null, lastTouch: 0, idle: null, wake: null, ticker: null, starting: false,

  get running() { return Boolean(this.runner); },
  get elapsed() { return this.runner ? this.runner.elapsed : 0; },
  /** 정산한 뒤로 쌓인 시간. 멈춰도 그대로 남는다. */
  get total() { return S.pendingSeconds(app.state) + this.elapsed; },
  get bpm() { return this.item ? this.item.bpm() : app.state.rhythm.bpm; },
  get title() { return this.item?.title ?? this.task?.title ?? app.state.presets.find(p => p.id === this.songId)?.name ?? '자유 연습'; },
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

  /** 재생목록의 곡으로 바꾼다. 치는 중이면 다음 마디(또는 바로)부터. */
  pickSong(song) {
    const rhythm = S.songRhythm(app.state, song);
    this.songId = song.id;
    if (this.running && !this.item) return this.runner.sequencer.switchTo(rhythm, song.id, app.state.stage.now);
    app.state.rhythm = rhythm;
    app.save();
    app.live?.redraw?.();
    app.overlay?.redraw?.();
  },
  /** 자동 넘김: 정한 마디를 다 치면 다음 곡으로, 마지막 곡이면 끝낸다. */
  nextSong(bar) {
    const songs = S.songsOf(app.state), i = songs.findIndex(p => p.id === this.songId);
    if (!app.state.stage.auto || i < 0 || bar < songs[i].bars) return null;
    const next = songs[i + 1];
    if (!next) return 'stop';
    this.songId = next.id;
    return { rhythm: S.songRhythm(app.state, next), tag: next.id };
  },
  stepSong(d) {
    const songs = S.songsOf(app.state), i = songs.findIndex(p => p.id === this.songId);
    const next = songs[i < 0 ? 0 : i + d];
    if (next) this.pickSong(next);
  },

  /** item을 주면 메트로놈 대신 배우기의 악보를 친다: { id, title, taskId, goal, bpm(), sequencer(t), play(ev, out), onstop?() } */
  async start({ item = null } = {}) {
    if (this.running || this.starting) return;
    this.starting = true;
    try { await unlock(); }
    catch { return toast('소리를 켜지 못했어. 인터넷을 확인하고 다시 눌러 줘.'); }
    finally { this.starting = false; }
    app.stopPlayer();
    const { rhythm } = app.state;
    warm(app.state, rhythm.sound);
    this.item = item;
    if (item) this.taskId = item.taskId ?? null;
    this.info = { id: S.newId(), taskId: this.taskId, itemId: item?.id ?? null, startedAt: Date.now(), startBpm: this.bpm };
    this.lastTouch = Date.now();
    this.tag = this.last = null;
    this.runner = item ? new Runner(item.sequencer(now() + 0.12), { play: item.play, onEvent: ev => app.live?.note?.(ev), onEnd: () => this.stop() })
      : new Runner(new Sequencer(rhythm, now() + 0.12, Math.random, bar => this.nextSong(bar)), {
        play: (ev, out) => {
          if (!ev.audible) return;
          const { sound, volume } = app.state.rhythm;
          beat(app.state, out, ev.poly === undefined ? sound : sound === 'wood' ? 'clave' : 'wood', ev.time, ev.level, volume, ev);
        },
        onEvent: ev => this.onBeat(ev),
        onEnd: () => this.stop({ why: rhythm.ramp.on ? '연습 모드가 끝났어.' : '재생목록이 끝났어.' }),
      });
    // 전화가 오면 아이폰이 소리를 멈춘다. 그때까지의 연습은 타이머에 남는다.
    context().onstatechange = () => { if (this.running && context().state !== 'running') this.stop({ why: '전화나 다른 소리 때문에 멈췄어.' }); };
    navigator.wakeLock?.request('screen').then(w => { if (this.running) this.wake = w; else w.release(); }).catch(() => {});
    let ticks = 0;
    this.ticker = setInterval(() => {
      ticks += 1;
      app.live?.tick?.();
      drawNowbar();
      if (ticks % LIVE_EVERY === 0) { app.state.live = this.snapshot(); app.save(); }
      app.overlay?.tick?.();
      const { timer } = app.state.rhythm;
      if (!this.item && timer.on && this.elapsed >= timer.minutes * 60) return this.stop({ why: `정한 ${timer.minutes}분이 끝났어.` });
      if (Math.floor(this.elapsed) === REST_SECONDS) toast('30분 지났어.');
      if (!this.idle && Date.now() - this.lastTouch > IDLE_MS) this.askIdle();
    }, 1000);
    app.live?.tick?.();
    drawNowbar();
  },

  onBeat(ev) {
    if (ev.tag !== this.tag) { // 다음 곡으로 넘어갔다
      this.tag = ev.tag;
      app.state.rhythm = this.runner.sequencer.cfg;
      app.save();
      app.live?.redraw?.();
      app.overlay?.redraw?.();
    }
    if (ev.bpm !== app.state.rhythm.bpm && ev.poly === undefined) { app.setRhythm({ bpm: ev.bpm }); app.live?.bpm?.(); app.overlay?.redraw?.(); }
    app.live?.beat?.(ev);
    app.overlay?.beat?.(ev);
    if (ev.sub || ev.poly !== undefined || !ev.audible) return;
    if (app.state.rhythm.flash) flash(ev.level);
    if (app.state.rhythm.vibrate) navigator.vibrate?.(ev.level === 3 ? 60 : 25);
  },

  snapshot(seconds = this.elapsed) { return { ...this.info, seconds, endBpm: this.bpm }; },

  /** 10분 동안 화면을 건드리지 않으면 묻고, 1분 안에 답이 없으면 물은 때까지만 센다. */
  askIdle() {
    const until = this.elapsed;
    const close = sheet('계속 연습 중이야?', done => [
      h('p', {}, '1분 안에 답이 없으면 여기까지만 세고 멈춰.'),
      h('button', { class: 'btn primary', onclick: () => done() }, '계속하기'),
    ], { onclose: () => { clearTimeout(this.idle?.timer); this.idle = null; this.lastTouch = Date.now(); } });
    this.idle = { close, timer: setTimeout(() => { close(); this.stop({ seconds: until, why: '답이 없어서 멈췄어.' }); }, ANSWER_MS) };
  },

  stop({ seconds, why } = {}) {
    if (!this.running) return;
    const run = this.snapshot(seconds);
    const { item } = this;
    this.runner.stop();
    this.runner = null;
    clearInterval(this.ticker);
    this.idle?.close();
    this.wake?.release().catch(() => {});
    this.wake = null;
    this.item = null;
    app.state.live = null;
    if (!item && app.state.rhythm.ramp.on) app.state.rhythm.ramp = { ...app.state.rhythm.ramp, on: false };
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
      if (res.pay) toast(`목표 ${run.goal} BPM. +${won(res.pay)}`);
    } }, `${run.bpm} BPM을 최고 기록으로 남기기`);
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
// 블루투스 페달과 키보드: 스페이스는 시작·멈춤, 화살표와 페이지 키는 앞뒤 곡
document.addEventListener('keydown', e => {
  if (app.tab !== 'metro' || practice.item || e.target.closest('input, select, textarea, [role=slider]') || document.querySelector('dialog[open]:not(.stage-view)')) return;
  if (e.key === ' ' && !e.target.closest('button')) { e.preventDefault(); practice.toggle(); }
  const d = { ArrowRight: 1, PageDown: 1, ArrowLeft: -1, PageUp: -1 }[e.key];
  if (d) { e.preventDefault(); practice.stepSong(d); }
});
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') {
    app.leave?.();
    app.stopPlayer();
    practice.stop({ why: '화면이 꺼지거나 다른 앱으로 넘어가서 멈췄어.' });
    if (saveTimer) app.save();
  } else {
    app.resume?.();
    if (!practice.running && !document.querySelector('dialog[open]') && (app.tab === 'today' || ['shop', 'sale', 'goods', 'brand', 'item', 'cart', 'orders', 'order', 'courier'].includes(app.page?.name) || app.tab === 'omuel' && !app.page)) app.render(); // 날짜나 배송이 바뀌었을 수 있다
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
  toast(news.length > 1 ? `택배 ${news.length}개가 도착했어.` : '택배가 도착했어.', { label: news.length > 1 ? '보기' : '열기', run: () => (news.length > 1 ? app.go('omuel', { name: 'courier' }) : unbox(app, news[0])) });
}
setInterval(() => { if (document.visibilityState === 'visible') doorbell(); }, 30 * 1000);

$('tabs').append(...TABS.map(([id, name]) => h('button', { 'data-id': id, onclick: () => app.go(id) }, icon(id === 'play' ? 'playroom' : id), h('span', {}, name))));
softTouch();
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => paintTheme(app.trying ?? app.state.theme));
loadSounds().catch(() => {}); // 실패하면 처음 소리를 낼 때 다시 시도하고 알려 준다
const recovered = S.recoverLive(app.state);
const gifts = [S.startTrial(app.state), S.startParcels(app.state)];
if (gifts.some(Boolean) || recovered) app.save();
app.render();
if (loaded.broken) toast('저장된 자료를 읽지 못해 새로 시작했어. 원래 자료는 지우지 않았어.');
else if (loaded.paid) {
  app.save();
  sheet('점수가 돈으로 바뀌었어', close => [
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
  bar.append(h('p', {}, '새 버전이 있어'),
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
