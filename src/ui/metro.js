// 메트로놈: 액정, 다이얼과 시작. 악기 소리로 치면 다이얼이 작아지고 그 위에 악기와 악기의 높이가 놓인다.
import { h, s, icon, sheet, stepper, toggle, choices, line, calm, head as bar } from './dom.js';
import { CLICK_LIST, now } from '../audio.js';
import { preview, warm, soundName, soundId, myClicks, clickGear, struckGear, shownGear, pitchOf, tuned, PITCH_MAX } from '../clicks.js';
import { product, shopPhoto } from '../gear.js';
import { clampBpm, BPM_MIN, BPM_MAX, MAX_BEATS, resizeAccents, tapTempo, goalOf, timerSize } from '../sequencer.js';
import { clock } from '../time.js';
import { lcd, CELLS, cellOf, noteIcon, digits } from './lcd.js';
import { colorView } from './views.js';
import { tunerPage } from './tuner.js';
import { struckStage } from './struck.js';
import { wheel } from './wheel.js';

const SWINGS = [{ id: 0.5, name: '없음' }, { id: 0.58, name: '약' }, { id: 2 / 3, name: '셋잇단' }, { id: 0.75, name: '강' }];
const DEG_PER_BPM = 6, PX_PER_BPM = 5, HEAR_MS = 110; // HEAR_MS: 높이를 끄는 동안 소리를 들려주는 간격
const GLYPHS = {
  tuner: 'M8 3v6.500a4 4 0 0 0 8 0V3M12 13.500V21M4.500 5.500v3M19.500 5.500v3',
  beep: 'M2.500 12h3V6.500h6v11h6V12h4', pulse: 'M2.500 12L7 6.500l10 11 4.500-5.500',
  sharp: 'M9.500 5v15M14.500 4v15M6.500 9.500l11-2.500M6.500 16.500l11-2.500', flat: 'M9 3.500V20c4.500-2.500 7-5 7-7.600 0-3.400-4.500-3.400-7 .100',
  cowbell: 'M9 5.500h6l3.500 12h-13zM5.500 17.500h13M10.500 5.500V3h3v2.500', snare: 'M4 9c0-1.700 3.600-3 8-3s8 1.300 8 3-3.600 3-8 3-8-1.300-8-3zM4 9v6c0 1.700 3.600 3 8 3s8-1.300 8-3V9M8 11.700v6M16 11.700v6',
};
const glyph = (name, size = 26) => s('svg', { viewBox: '0 0 24 24', width: size, height: size, class: 'icon', 'aria-hidden': 'true' }, s('path', { d: GLYPHS[name] }));

let main = null; // 보던 화면. 멈추거나 정산할 때 새로 만들지 않고 이어서 쓴다
export function render(app) {
  if (app.page?.name === 'tuner') {
    const { screen, rest, tool } = tunerPage(app);
    return h('div', { class: 'page metro metro-tuner' }, bar(app, '튜너', tool), h('div', { class: 'glass' }, screen), rest);
  }
  if (!main?.el.isConnected || main.el.classList.contains('leaving')) main = mainPage(app);
  main.wake();
  return main.el;
}

function mainPage(app) {
  const r = () => app.state.rhythm, { practice } = app;
  const task = h('button', { class: 'metro-task', onclick: () => { practice.taskId = null; draw(); } }), modes = h('span'), info = h('div', { class: 'metro-info' }, task, modes);
  const screen = lcd(app, { info, onbeat: () => beatSheet(app, draw) });

  // ── 빠르기 ──
  const head = s('circle', { cx: 150, cy: 150, r: 118, class: 'head' }), mark = s('path', { d: 'M150 34l9 17h-18z', class: 'mark' });
  const slider = { role: 'slider', tabindex: 0, 'aria-label': '빠르기', 'aria-valuemin': BPM_MIN, 'aria-valuemax': BPM_MAX };
  const dial = s('svg', { viewBox: '0 0 300 300', class: 'dial', ...slider },
    s('circle', { cx: 150, cy: 150, r: 138, class: 'under' }), s('image', { href: 'img/dial.webp', width: 300, height: 300 }), s('circle', { cx: 150, cy: 150, r: 136.5, class: 'hoop' }), head, mark);
  const drawBpm = () => {
    screen.drawBpm();
    mark.setAttribute('transform', `rotate(${r().bpm * DEG_PER_BPM} 150 150)`);
    dial.setAttribute('aria-valuenow', r().bpm);
  };
  const setBpm = n => { if (clampBpm(n) !== r().bpm) { app.setRhythm({ bpm: clampBpm(n) }); drawBpm(); } };
  const tempoDrag = sign => ({ get: () => r().bpm, set: setBpm, per: () => sign * PX_PER_BPM, min: BPM_MIN, max: BPM_MAX });
  const keys = e => {
    const d = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 10, PageDown: -10 }[e.key];
    if (d) { e.preventDefault(); setBpm(r().bpm + d); }
  };
  spin(dial, () => r().bpm, setBpm);
  slide(screen.tempo, { x: tempoDrag(1), y: tempoDrag(-1) }, () => tempoSheet(app, draw));
  dial.addEventListener('keydown', keys);

  // ── 악기와 그 높이. 악기를 옆으로 끌면 빠르기, 위아래로 끌면 높이 ──
  const pitch = () => pitchOf(r(), r().sound), signed = n => (n > 0 ? `+${n}` : String(n).replace('-', '−'));
  const point = h('i', {}, h('b')), scale = h('div', { class: 'metro-scale', role: 'slider', tabindex: 0, 'aria-label': '악기 높이', 'aria-orientation': 'vertical', 'aria-valuemin': -PITCH_MAX, 'aria-valuemax': PITCH_MAX }, point);
  const bend = (name, glyphName, d) => h('button', { 'aria-label': name, onclick: () => setPitch(pitch() + d) }, glyph(glyphName, 22));
  const tuning = h('div', { class: 'metro-pitch' }, bend('반음 높게', 'sharp', 1), scale, bend('반음 낮게', 'flat', -1));
  const drawPitch = () => {
    const n = pitch(); tuning.style.setProperty('--at', n / PITCH_MAX); tuning.classList.toggle('moved', n !== 0); point.firstChild.textContent = signed(n);
    scale.setAttribute('aria-valuenow', n); scale.setAttribute('aria-valuetext', `${signed(n)} 반음`);
  };
  let heard = 0, later = null;
  /** 멈춰 있을 때 높이를 바꾸면 그 높이로 쳐 본다. 치는 중이면 다음 박부터 그 높이다. */
  function hear() {
    clearTimeout(later);
    if (practice.running) return;
    const wait = heard + HEAR_MS - performance.now();
    if (wait > 0) { later = setTimeout(hear, wait); return; }
    heard = performance.now(); preview(app.state, r().sound, r().volume, [2]).then(() => stage?.hit(2), () => {});
  }
  function setPitch(n) { if (!struckGear(app.state, r().sound)) return; const next = tuned(r(), r().sound, n); if ((next[r().sound] ?? 0) === pitch()) return; app.setRhythm({ pitch: next }); drawPitch(); hear(); }
  const pitchDrag = { get: pitch, set: setPitch, per: () => -scale.clientHeight / PITCH_MAX / 2, min: -PITCH_MAX, max: PITCH_MAX };
  const stand = h('div', { class: 'metro-stand' }), mine = h('div', { class: 'metro-mine', hidden: true }, stand, tuning);
  slide(stand, { x: tempoDrag(1), y: { ...pitchDrag, per: () => -14 } }, () => practice.toggle());
  slide(scale, { y: pitchDrag });
  scale.addEventListener('keydown', e => { const d = { ArrowUp: .5, ArrowRight: .5, ArrowDown: -.5, ArrowLeft: -.5, PageUp: 2, PageDown: -2 }[e.key]; if (d) { e.preventDefault(); setPitch(pitch() + d); } });

  let taps = [];
  const tap = h('button', { class: 'metro-tap', 'aria-label': '탭 템포', onpointerdown: e => {
    taps = [...taps.slice(-9), e.timeStamp];
    const bpm = tapTempo(taps);
    if (bpm) setBpm(bpm);
  } }, 'TAP');
  const step = (d, name, sign) => h('button', { class: `metro-step ${d < 0 ? 'minus' : 'plus'}`, 'aria-label': name, onclick: () => setBpm(r().bpm + d) }, sign);

  // ── 쌓인 시간과 마디. 멈춰도 그대로 남고, 정산해야 0으로 돌아간다 ──
  const sec = h('b'), secGoal = h('em'), bars = h('b'), barGoal = h('em');
  const time = h('button', { class: 'metro-time', 'aria-haspopup': 'dialog', onclick: () => timerSheet(app, draw) }, sec, secGoal, h('i', {}, '·'), bars, barGoal, h('span', {}, '마디'));
  const settle = h('button', { class: 'metro-settle', onclick: () => practice.settle() }, '연습 완료 - 정산');
  const go = h('button', { class: 'btn go', onclick: () => practice.toggle() });
  const slot = h('div', { class: 'metro-slot' }, dial), sound = h('button', { class: 'metro-sound', 'aria-haspopup': 'dialog', onclick: () => soundSheet(app, draw) });
  const deck = h('div', { class: 'metro-deck', 'data-instant': '' }, mine, slot, settle, step(-1, '1 느리게', '‹'), go, step(1, '1 빠르게', '›'),
    h('button', { class: 'metro-tune', 'aria-label': '튜너', onclick: () => { practice.stop(); app.go('metro', { name: 'tuner' }); } }, glyph('tuner')), sound, tap);

  let stage = null;
  function count() {
    const { timer } = r(), done = timer.by === 'bars' ? practice.totalBars : practice.total;
    const goal = timer.on && !practice.item ? (practice.running ? practice.goal : goalOf(timerSize(timer), done)) : 0;
    sec.textContent = clock(practice.total); bars.textContent = practice.totalBars;
    secGoal.textContent = goal && timer.by === 'time' ? `/ ${clock(goal)}` : '';
    barGoal.textContent = goal && timer.by === 'bars' ? `/ ${goal}` : '';
  }
  function tick() {
    const on = practice.running, none = practice.total < 1;
    count();
    settle.classList.toggle('off', none); settle.disabled = none;
    if (go.dataset.on === String(on)) return;
    go.dataset.on = String(on);
    go.setAttribute('aria-label', on ? '정지' : '시작');
    go.replaceChildren(icon(on ? 'stop' : 'play', 40));
    task.disabled = on;
    if (!on) screen.stop();
  }
  /** 고른 소리가 악기면 다이얼이 작아져 아래로 내려가고 그 위에 악기가 놓인다. */
  function place() {
    const g = shownGear(app.state, r().sound), was = !mine.hidden, moving = [dial, go], from = el.isConnected && !calm() && was !== Boolean(g) && moving.map(x => x.getBoundingClientRect());
    el.dataset.mine = String(Boolean(g)); mine.hidden = !g;
    if (g) {
      drawPitch(); tuning.classList.toggle('off', !struckGear(app.state, r().sound)); // 찢어지거나 깨진 것은 조일 것이 없다
      if (stage?.held === false) stage = null;
      stage ??= struckStage({ onbusy: sec => practice.runner?.ahead(sec) });
      if (stage.el.parentNode !== stand) stand.replaceChildren(stage.el);
      stage.show(app.state, g);
    }
    if (!from) return;
    const ease = { duration: 380, easing: 'cubic-bezier(.3, 0, .1, 1)' };
    moving.forEach((x, i) => { const a = from[i], b = x.getBoundingClientRect(); if (a.width && b.width) x.animate([{ transform: `translate(${a.x + a.width / 2 - b.x - b.width / 2}px, ${a.y + a.height / 2 - b.y - b.height / 2}px) scale(${a.width / b.width})` }, { transform: 'none' }], ease); });
    if (g) mine.animate([{ opacity: 0 }, { opacity: 1 }], ease);
  }
  function draw() {
    const c = r();
    screen.draw(); drawBpm(); place(); tick();
    sound.replaceChildren(h('span', {}, soundName(app.state, c.sound)), icon('up', 14));
    task.hidden = !practice.taskId; task.replaceChildren(h('span', {}, practice.task?.title ?? ''), icon('close', 16)); task.setAttribute('aria-label', `${practice.task?.title} 연결 해제`);
    modes.textContent = [c.countIn && `예비박 ${c.countIn}`, c.gap.on && `묵음 ${c.gap.play}:${c.gap.mute}`, c.random.on && `쉼 ${c.random.percent}%`].filter(Boolean).join('   ');
    info.hidden = task.hidden && !modes.textContent;
  }
  const live = { tick, redraw: draw, bpm: drawBpm, beat(ev) { // 빛이 먼저, 3D는 맨 나중
    const late = Math.max(0, now() - ev.time);
    screen.beat(ev, late);
    if (ev.sub || ev.poly !== undefined) return;
    if (!ev.beat) count();
    if (!ev.audible) return;
    head.setAttribute('class', `head hit${ev.level === 3 ? ' strong' : ''}`);
    setTimeout(() => head.setAttribute('class', 'head'), 90);
    if (!calm()) head.animate([{ transform: 'scale(1.035)' }, { transform: 'scale(1)' }], { duration: 130, easing: 'ease-out' });
    const g = !mine.hidden && struckGear(app.state, r().sound); if (g) { stage.hit(ev.level, late); stage.brace(app.state, g); }
  } };
  const el = h('div', { class: 'page metro metro-main' },
    h('header', { class: 'hero top' }, h('h1', { class: 'sr' }, '메트로놈'), time, h('button', { class: 'iconbtn', 'aria-label': '더보기', 'aria-haspopup': 'dialog', onclick: () => moreSheet(app, draw) }, icon('more'))),
    h('div', { class: 'glass' }, screen.el), deck);
  return { el, wake() { app.live = live; if (stage?.held) stage.revive(); draw(); } };
}

/** 원을 그리며 돌리면 빠르기가 따라온다. */
function spin(el, get, set) {
  let drag = null;
  const angle = e => { const b = el.getBoundingClientRect(); return Math.atan2(e.clientY - b.top - b.height / 2, e.clientX - b.left - b.width / 2) * 180 / Math.PI; };
  el.addEventListener('pointerdown', e => { drag = { at: angle(e), bpm: get() }; el.setPointerCapture(e.pointerId); });
  el.addEventListener('pointermove', e => {
    if (!drag) return;
    const a = angle(e);
    drag.bpm = Math.min(BPM_MAX, Math.max(BPM_MIN, drag.bpm + (((a - drag.at + 540) % 360) - 180) / DEG_PER_BPM));
    drag.at = a;
    set(drag.bpm);
  });
  for (const type of ['pointerup', 'pointercancel']) el.addEventListener(type, () => { drag = null; });
}
/** 끌어서 바꾼다. 처음 움직인 쪽(x 가로, y 세로)의 값만 따라온다: { get, set, per(한 칸에 몇 px), min, max }. 끌지 않고 떼면 누른 것이다. */
function slide(el, axes, press) {
  let drag = null, moved = false;
  el.addEventListener('pointerdown', e => { if (e.button) return; drag = { x: e.clientX, y: e.clientY, on: null }; moved = false; el.setPointerCapture(e.pointerId); });
  el.addEventListener('pointermove', e => {
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.on) {
      if (Math.hypot(dx, dy) < 7) return;
      moved = true; const way = axes.x && (!axes.y || Math.abs(dx) > Math.abs(dy)) ? 'x' : 'y', on = axes[way];
      drag = { x: e.clientX, y: e.clientY, way, on, v: on.get(), per: on.per() }; return;
    }
    const { on } = drag; drag.v = Math.min(on.max, Math.max(on.min, drag.v + (drag.way === 'x' ? dx : dy) / drag.per)); drag.x = e.clientX; drag.y = e.clientY;
    on.set(drag.v);
  });
  for (const type of ['pointerup', 'pointercancel']) el.addEventListener(type, () => { drag = null; });
  if (press) el.addEventListener('click', () => { if (!moved) press(); moved = false; });
}

/** 하나만 고르는 칸들 */
const pick = (label, items, on, run) => { const el = choices(label, items, on, run); el.classList.add('metro-pick'); return el; };

function timerSheet(app, onclose) {
  const t = () => app.state.rhythm.timer, slot = h('div');
  const WHEELS = {
    time: () => wheel('시간', { values: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 70, 80, 90, 100, 110, 120, 150, 180], value: t().minutes, max: 600, unit: '분' }),
    bars: () => wheel('마디', { values: [1, 2, 4, 8, 12, 16, 20, 24, 28, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320, 384, 448, 512], value: t().bars, max: 9999, unit: '마디' }),
  };
  let by = t().by, on = WHEELS[by]();
  const show = () => { slot.replaceChildren(on.el); on.show(); };
  const save = patch => { app.setRhythm({ timer: { ...t(), ...patch } }); app.practice.aim(); };
  sheet('타이머', close => [
    pick('타이머 기준', [{ id: 'time', name: '시간' }, { id: 'bars', name: '마디' }], by, id => { by = id; on = WHEELS[by](); show(); }), slot,
    h('div', { class: 'row' },
      t().on && h('button', { class: 'btn', onclick: () => { save({ on: false }); close(); } }, '해제'),
      h('button', { class: 'btn primary', onclick: () => { save({ on: true, by, [by === 'bars' ? 'bars' : 'minutes']: on.value }); close(); } }, '설정')),
  ], { onclose });
  show();
}

/** 악기를 옆으로 넘겨 가며 고른다. 고르면 뒤의 화면이 바로 바뀌고 소리가 난다. */
function soundSheet(app, onpick) {
  const { state } = app, c = () => state.rhythm, using = c().sound.startsWith('gear:') && !clickGear(state, c().sound) ? CLICK_LIST[0].id : c().sound; // 칠 수 없는 악기면 전자음이 대신 울린다
  const choose = async (id, b) => {
    for (const x of row.children) x.setAttribute('aria-pressed', String(x === b));
    if (app.practice.running) for (const level of [1, 2, 3]) { warm(state, id, [level]); await new Promise(ok => setTimeout(ok)); } // 하나씩 다듬는 사이사이에 박이 이어진다
    if (b.getAttribute('aria-pressed') !== 'true') return; // 그새 다른 소리를 골랐다
    app.practice.runner?.ahead(.4);
    app.setRhythm({ sound: id }); onpick();
    if (!app.practice.running) preview(state, id, c().volume).catch(() => {});
  };
  const card = (id, pic, name, brand) => h('button', { type: 'button', 'aria-pressed': String(id === using), onclick: e => choose(id, e.currentTarget) }, h('span', { class: 'metro-pic' }, pic), brand && h('small', {}, brand), h('span', {}, name));
  const row = h('div', { class: 'metro-sounds', role: 'group', 'aria-label': '소리' }, CLICK_LIST.map(x => card(x.id, glyph(x.id, 44), x.name)),
    myClicks(state).map(g => { const p = product(g.id); return card(soundId(g), p.made ? glyph(p.kind, 44) : h('img', { src: shopPhoto(p, g.finish), alt: '', loading: 'lazy' }), p.name, p.brand); }));
  sheet('소리', () => row);
  row.querySelector('[aria-pressed=true]')?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'instant' });
}

/** 가끔 바꾸는 것들. 모두 이 자리에서 바꾼다. */
function moreSheet(app, onclose) {
  const c = () => app.state.rhythm, patch = (key, p) => app.setRhythm({ [key]: { ...c()[key], ...p } });
  const hear = () => { if (!app.practice.running) preview(app.state, c().sound, c().volume).catch(() => {}); };
  const range = (label, value, props, show, onchange, heard) => { const out = h('output', {}, show(value)); return h('label', { class: 'metro-range' }, h('span', {}, label), h('input', { type: 'range', ...props, value, oninput: e => { out.textContent = show(Number(e.target.value)); onchange(Number(e.target.value)); }, onchange: heard }), out); };
  const tool = (key, title, ...body) => {
    const inner = h('div', { class: 'metro-inner', hidden: !c()[key].on }, body);
    return [toggle(title, c()[key].on, on => { patch(key, { on }); inner.hidden = !on; }), inner];
  };
  const percent = v => `${Math.round(v * 100)}%`;
  sheet('더보기', close => h('div', { class: 'metro-more' },
    range('소리 크기', c().volume, { min: .1, max: 1, step: .05 }, percent, volume => app.setRhythm({ volume }), hear),
    h('div', { class: 'metro-row' }, h('span', {}, '예비박'), pick('예비박', [{ id: 0, name: '없음' }, { id: 1, name: '1마디' }, { id: 2, name: '2마디' }], c().countIn, countIn => app.setRhythm({ countIn }))),
    tool('gap', '묵음 마디',
      stepper('소리', c().gap.play, { min: 1, max: 16, unit: '마디', onchange: play => patch('gap', { play }) }),
      stepper('묵음', c().gap.mute, { min: 1, max: 16, unit: '마디', onchange: mute => patch('gap', { mute }) })),
    tool('random', '무작위 쉼', range('비율', c().random.percent / 100, { min: .05, max: .9, step: .05 }, percent, v => patch('random', { percent: Math.round(v * 100) }))),
    line('색으로 보기', '', () => { close(); colorView(app); }),
    toggle('화면 번쩍임', c().flash, flash => app.setRhythm({ flash })),
    'vibrate' in navigator && toggle('진동', c().vibrate, vibrate => app.setRhythm({ vibrate }))), { onclose });
}

function tempoSheet(app, onclose) {
  const input = h('input', { class: 'metro-typed', inputmode: 'numeric', enterkeyhint: 'done', autocomplete: 'off', maxlength: 3, value: app.state.rhythm.bpm, 'aria-label': 'BPM' });
  sheet('빠르기', close => h('form', { onsubmit: e => { e.preventDefault(); const n = Number(input.value.replace(/\D/g, '')); if (n) app.setRhythm({ bpm: clampBpm(n) }); close(); } },
    h('div', { class: 'metro-type' }, input, h('span', { class: 'metro-unit', 'aria-hidden': 'true' }, 'BPM')), h('button', { class: 'btn primary' }, '설정')), { onclose });
  input.select();
}

function beatSheet(app, onclose) {
  const c = () => app.state.rhythm, set = p => { app.setRhythm(p); draw(); };
  const screen = lcd(app), sign = h('div', { class: 'lcd small' }), pages = h('div', { class: 'stack' });
  let tab = c().poly.on ? 'poly' : 'cell';
  const nudge = (label, sym, run) => h('button', { type: 'button', class: 'btn', 'aria-label': label, onclick: run }, sym);
  const beats = d => set({ beats: Math.min(MAX_BEATS, Math.max(1, c().beats + d)), accents: resizeAccents(c().accents, Math.min(MAX_BEATS, Math.max(1, c().beats + d))) });
  const den = d => { const all = [2, 4, 8, 16]; set({ den: all[Math.min(3, Math.max(0, all.indexOf(c().den) + d))] }); };
  function draw() {
    screen.draw();
    sign.replaceChildren(digits(`${c().beats}/${c().den}`));
    pages.replaceChildren(...(tab === 'cell' ? [
      h('div', { class: 'cells', role: 'group', 'aria-label': '한 박 나누기' }, CELLS.map(x => h('button', { type: 'button', 'aria-label': x.name, 'aria-pressed': String(cellOf(c()) === x), onclick: () => set({ sub: x.sub, cells: x.cells }) }, noteIcon(x), h('span', {}, x.name)))),
      [2, 4].includes(c().sub) && h('div', { class: 'field' }, h('span', {}, '스윙'), choices('스윙', SWINGS, c().swing, swing => set({ swing }))),
    ] : [
      toggle('폴리리듬', c().poly.on, on => set({ poly: { ...c().poly, on } })),
      stepper('겹치는 박', c().poly.beats, { min: 2, max: 12, onchange: n => set({ poly: { on: true, beats: n } }) }),
    ]).filter(Boolean));
  }
  draw();
  const before = app.overlay; // 치는 중이면 이 창에서도 박이 보인다
  app.overlay = { beat: screen.beat };
  sheet('박자', () => [
    h('div', { class: 'signs' }, h('div', { class: 'pair' }, h('small', {}, '박 수'), nudge('박 수 줄이기', '−', () => beats(-1)), nudge('박 수 늘리기', '+', () => beats(1))), sign,
      h('div', { class: 'pair' }, h('small', {}, '음표'), nudge('큰 음표', '−', () => den(-1)), nudge('작은 음표', '+', () => den(1)))),
    screen.el,
    pick('나누기 방식', [{ id: 'cell', name: '나누기' }, { id: 'poly', name: '폴리리듬' }], tab, id => { tab = id; draw(); }), pages,
  ], { onclose: () => { app.overlay = before; onclose(); } });
}
