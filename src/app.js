// 화면 전환과 연습 한 번의 흐름(시작 → 기록 → 정산)을 맡는다.
import * as S from './store.js';
import { load, save, getAudio } from './persist.js';
import { unlock, loadSounds, now, context, click, Runner } from './audio.js';
import { Sequencer } from './sequencer.js';
import { clock, dayKey } from './time.js';
import { findItem } from './course.js';
import { h, icon, toast, sheet } from './ui/dom.js';
import { createNav } from './ui/nav.js';
import * as today from './ui/today.js';
import * as lessons from './ui/lessons.js';
import * as learn from './ui/learn.js';
import * as metro from './ui/metro.js';
import * as studio from './ui/studio.js';
import * as editor from './ui/edit.js';
import { normalizeLook } from './look.js';
import { reportText } from './report.js';
import { wear, arrange } from './ui/skin.js';

const TABS = { today: ['오늘', today], lessons: ['레슨', lessons], learn: ['배우기', learn], metro: ['메트로놈', metro], studio: ['스튜디오', studio], edit: ['수정', editor] };
const IDLE_MS = 10 * 60 * 1000, ANSWER_MS = 60 * 1000, LIVE_EVERY = 15, REST_SECONDS = 30 * 60;
const $ = id => document.getElementById(id);

const loaded = load();
let saveTimer = null;
let update = null; // 다 내려받고 기다리는 새 버전

const app = {
  state: loaded.state, trying: null, overlay: null, leave: null, tab: normalizeLook(loaded.state.look).start, page: null, live: null, player: null, playing: null, draft: null, part: 'hihat',

  save() {
    clearTimeout(saveTimer);
    saveTimer = null;
    if (!save(app.state)) toast('저장 공간이 부족해서 저장하지 못했어. 설정에서 백업해 줘.');
  },

  setRhythm(patch) {
    app.state.rhythm = { ...app.state.rhythm, ...patch };
    if (!practice.item) practice.runner?.sequencer.update(app.state.rhythm);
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
    app.leave?.(); // 튜너의 마이크처럼 화면을 떠날 때 꺼야 하는 것
    app.leave = null;
    app.tab = tab;
    app.page = page;
    app.render();
    scrollTo(0, 0);
    $('view').focus({ preventScroll: true });
  },

  render() {
    app.live = null;
    const look = normalizeLook(app.trying ?? app.state.look);
    document.documentElement.dataset.skin = app.state.skin;
    wear(look, app.state.skin, { css: app.tab !== 'edit' }); // 수정 탭은 늘 원래 짜임새라 언제든 되돌릴 수 있다
    document.querySelector('meta[name=theme-color]').content = getComputedStyle(document.documentElement).getPropertyValue('--hero').trim();
    $('view').replaceChildren(TABS[app.tab][1].render(app));
    arrange($('view'), app.tab, look);
    $('tabs').replaceChildren(...look.tabs.filter(id => !look.hide.includes(`tab:${id}`)).map(id => [id, look.labels[id] ?? TABS[id][0]]).map(([id, name]) =>
      h('button', { 'aria-current': app.tab === id ? 'page' : null, onclick: () => app.go(id) }, icon(id), h('span', {}, name))));
    drawNowbar();
  },

  /** 새 모습을 바꿔 두고 쓴다. 바로 전 모습은 열 개까지 기억한다. */
  keepLook(look) {
    app.state.oldLooks = [...app.state.oldLooks, app.state.look].slice(-10);
    app.state.look = look;
    app.save();
    app.render();
  },
  /** 저장하지 않고 입어 본다. 앱을 껐다 켜면 원래대로다. */
  tryLook(look, tab, say) {
    app.trying = look;
    $('preview')?.remove();
    document.body.append(editor.previewBar(app, say));
    app.go(tab);
  },
  endTry(keep) {
    const look = app.trying;
    app.trying = null;
    $('preview')?.remove();
    if (keep) { app.keepLook(look); return toast('바꿨어! 수정 탭에서 되돌릴 수 있어.'); }
    app.go('edit');
  },

  sendReport() { editor.share(reportText(app.state, dayKey())); },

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

const track = createNav(app.show, app.tab);

const practice = app.practice = {
  runner: null, taskId: null, item: null, songId: null, tag: null, info: null, lastTouch: 0, idle: null, wake: null, ticker: null, starting: false,

  get running() { return Boolean(this.runner); },
  get elapsed() { return this.runner ? this.runner.elapsed : 0; },
  get bpm() { return this.item ? this.item.bpm() : app.state.rhythm.bpm; },
  get title() { return this.item?.title ?? this.task?.title ?? app.state.presets.find(p => p.id === this.songId)?.name ?? '자유 연습'; },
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

  /** item을 주면 메트로놈 대신 배우기의 악보를 친다: { id, title, taskId, goal, bpm(), sequencer(t), play(ev, out), result?(run, close) } */
  async start({ item = null } = {}) {
    if (this.running || this.starting) return;
    this.starting = true;
    try { await unlock(); }
    catch { return toast('소리를 켜지 못했어. 인터넷을 확인하고 다시 눌러 줘.'); }
    finally { this.starting = false; }
    app.stopPlayer();
    const { rhythm } = app.state;
    this.item = item;
    if (item) this.taskId = item.taskId ?? null;
    this.info = { id: S.newId(), taskId: this.taskId, itemId: item?.id ?? null, startedAt: Date.now(), startBpm: this.bpm };
    this.lastTouch = Date.now();
    this.tag = null;
    this.runner = item ? new Runner(item.sequencer(now() + 0.12), { play: item.play, onEvent: ev => app.live?.note?.(ev), onEnd: () => this.stop() })
      : new Runner(new Sequencer(rhythm, now() + 0.12, Math.random, bar => this.nextSong(bar)), {
        play: (ev, out) => {
          if (!ev.audible) return;
          const { sound, volume } = app.state.rhythm;
          click(out, ev.poly === undefined ? sound : sound === 'wood' ? 'clave' : 'wood', ev.time, ev.level, volume, ev);
        },
        onEvent: ev => this.onBeat(ev),
        onEnd: () => this.stop({ why: rhythm.ramp.on ? '연습 프로그램을 끝까지 했어!' : '재생목록이 끝났어.' }),
      });
    // 전화가 오면 아이폰이 소리를 멈춘다. 그때까지의 연습을 기록한다.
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
      if (!this.item && timer.on && this.elapsed >= timer.minutes * 60) return this.stop({ why: `타이머 ${timer.minutes}분이 끝났어.` });
      if (Math.floor(this.elapsed) === REST_SECONDS) toast('30분 지났어. 귀와 손목을 잠깐 쉬게 해 주자.');
      if (Math.floor(this.elapsed) === S.TASK_SECONDS && this.task) toast('5분 했어! 다음 카드로 넘어가도 좋아.');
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
    const { task, item } = this;
    this.runner.stop();
    this.runner = null;
    clearInterval(this.ticker);
    this.idle?.close();
    this.wake?.release().catch(() => {});
    this.wake = null;
    this.item = null;
    app.state.live = null;
    if (!item && app.state.rhythm.ramp.on) app.state.rhythm.ramp = { ...app.state.rhythm.ramp, on: false };
    const result = S.finishPractice(app.state, run);
    app.save();
    app.render();
    app.overlay?.redraw?.();
    if (!result) return toast('10초보다 짧아서 기록하지 않았어.');
    if (quiet) return toast(`${clock(result.seconds)} 기록했어. +${result.points + result.sales + result.surprise}점`);
    settle(run, result, task, why, item);
  },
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

function settle(run, r, task, why, item) {
  const lines = [
    ['연습', r.points, r.capped ? '오늘 받을 수 있는 연습 점수를 다 받았어' : r.points ? null : '오늘 연습이 1분 모일 때마다 1점이야'],
    r.copies > 0 && [`앨범 ${r.copies}장 판매`, r.sales],
    r.surprise > 0 && ['깜짝 상자!', r.surprise],
  ].filter(Boolean);
  sheet('연습 끝', close => [
    why && h('p', { class: 'warn' }, why),
    h('p', { class: 'result' }, h('b', {}, clock(r.seconds)), h('span', {}, `${item?.title ?? task?.title ?? '자유 연습'} · ${run.startBpm === run.endBpm ? `${run.endBpm} BPM` : `${run.startBpm} → ${run.endBpm} BPM`}`)),
    h('dl', { class: 'receipt' }, lines.map(([name, n, note]) => h('div', {}, h('dt', {}, name, note && h('small', {}, note)), h('dd', {}, `+${n}`)))),
    item ? (item.result?.(run, close) ?? itemResult(run, item, close)) : task?.status === 'todo'
      ? [h('p', { class: 'rule' }, `"${task.passRule}" 했어?`), h('div', { class: 'row' },
          h('button', { class: 'btn', onclick: () => close() }, '더 연습할래'),
          h('button', { class: 'btn primary', onclick: () => { close(); app.pass(task.id); } }, '통과! +20'))]
      : h('button', { class: 'btn primary', onclick: () => close() }, '좋아'),
    h('button', { class: 'btn quiet', onclick: () => app.sendReport() }, '부모님께 연습시간 보내기'),
  ]);
}

/** 배우기 연습은 틀리지 않고 친 빠르기를 기록으로 남긴다. */
function itemResult(run, item, close) {
  return [h('p', { class: 'rule' }, `${run.endBpm} BPM에서 틀리지 않고 연속 3번 쳤어?`), h('div', { class: 'row' },
    h('button', { class: 'btn', onclick: () => close() }, '더 연습할래'),
    h('button', { class: 'btn primary', onclick: () => {
      const res = S.recordBest(app.state, item.id, run.endBpm, item.goal);
      const linked = app.state.tasks.find(t => t.id === item.taskId && t.status === 'todo');
      close();
      app.save();
      app.render();
      if (linked && run.endBpm >= item.goal) return app.pass(linked.id);
      toast(res.points ? `목표 ${item.goal} BPM 달성! +${res.points}점` : res.short ? '목표 빠르기에 닿았어! 이 연습을 모두 합쳐 5분 채우면 완성이야.' : res.better ? `최고 기록 ${run.endBpm} BPM!` : '기록했어.');
    } }, '쳤어! 기록하기'))];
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
  time.textContent = clock(practice.elapsed);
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
    app.leave = null;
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

/** 새 버전을 다 내려받았으면 알린다. 연습이나 입력을 끊지 않게 한가한 화면에서만 보인다. */
function drawUpdate() {
  const bar = $('update');
  bar.hidden = !update || practice.running || Boolean(app.trying || app.page || app.draft) || app.tab === 'edit';
  if (bar.hidden || bar.firstChild) return;
  bar.append(h('p', {}, '새 버전이 있어! 연습 기록은 그대로야.'), h('div', { class: 'row' },
    h('button', { class: 'btn', onclick: () => { update = null; drawUpdate(); } }, '나중에'),
    h('button', { class: 'btn primary', onclick: () => {
      navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true });
      update.waiting?.postMessage('update');
    } }, '지금 바꾸기')));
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
