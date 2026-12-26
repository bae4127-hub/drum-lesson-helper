// 메트로놈: 액정, 다이얼, 시작. 나머지는 ⋯ 안에 있다.
import { h, s, icon, sheet, field, stepper, toggle, choices, line, head as bar } from './dom.js';
import { CLICK_LIST } from '../audio.js';
import { preview, soundName, soundId, mySnares } from '../clicks.js';
import { product, shopPhoto } from '../gear.js';
import { headOf } from '../store.js';
import { clampBpm, BPM_MIN, BPM_MAX, MAX_BEATS, resizeAccents, tapTempo } from '../sequencer.js';
import { clock } from '../time.js';
import { lcd, CELLS, cellOf, noteIcon, digits } from './lcd.js';
import { listPage, stageView, colorView } from './playlist.js';
import { trainPage } from './train.js';
import { tunerPage } from './tuner.js';

const PAGES = { list: ['재생목록', listPage], train: ['연습 모드', trainPage], tuner: ['튜너', tunerPage] };
const SWINGS = [{ id: 0.5, name: '똑바로' }, { id: 0.58, name: '살짝' }, { id: 2 / 3, name: '셋잇단 스윙' }, { id: 0.75, name: '깊게' }];
const DEG_PER_BPM = 6;

export function render(app) {
  const page = app.page?.name, inner = PAGES[page];
  if (!inner) return mainPage(app);
  const body = inner[1](app);
  return h('div', { class: `page metro metro-${page}` }, bar(app, inner[0], body.tools), h('div', { class: 'glass' }, body.screen), body.rest);
}

function mainPage(app) {
  const r = () => app.state.rhythm, { practice } = app;
  const openBeat = () => beatSheet(app, draw);
  const screen = lcd(app, { onbeat: openBeat, ontempo: () => tempoSheet(app, draw) });

  // 드럼 헤드를 돌려서 빠르기를 바꾼다
  const head = s('circle', { cx: 150, cy: 150, r: 118, class: 'head' }), mark = s('path', { d: 'M150 34l9 17h-18z', class: 'mark' });
  const dial = s('svg', { viewBox: '0 0 300 300', class: 'dial', role: 'slider', tabindex: 0, 'aria-label': '빠르기', 'aria-valuemin': BPM_MIN, 'aria-valuemax': BPM_MAX },
    s('circle', { cx: 150, cy: 150, r: 138, class: 'under' }), s('image', { href: 'img/dial.webp', width: 300, height: 300 }), s('circle', { cx: 150, cy: 150, r: 136.5, class: 'hoop' }), head, mark);
  const drawBpm = () => {
    screen.drawBpm();
    mark.setAttribute('transform', `rotate(${r().bpm * DEG_PER_BPM} 150 150)`);
    dial.setAttribute('aria-valuenow', r().bpm);
  };
  const setBpm = n => { if (clampBpm(n) !== r().bpm) { app.setRhythm({ bpm: clampBpm(n) }); drawBpm(); } };
  let drag = null;
  const angle = e => {
    const b = dial.getBoundingClientRect();
    return Math.atan2(e.clientY - b.top - b.height / 2, e.clientX - b.left - b.width / 2) * 180 / Math.PI;
  };
  dial.addEventListener('pointerdown', e => { drag = { at: angle(e), bpm: r().bpm }; dial.setPointerCapture(e.pointerId); });
  dial.addEventListener('pointermove', e => {
    if (!drag) return;
    const a = angle(e);
    drag.bpm = Math.min(BPM_MAX, Math.max(BPM_MIN, drag.bpm + (((a - drag.at + 540) % 360) - 180) / DEG_PER_BPM));
    drag.at = a;
    setBpm(drag.bpm);
  });
  for (const type of ['pointerup', 'pointercancel']) dial.addEventListener(type, () => { drag = null; });
  dial.addEventListener('keydown', e => {
    const d = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 10, PageDown: -10 }[e.key];
    if (d) { e.preventDefault(); setBpm(r().bpm + d); }
  });

  let taps = [];
  const tap = h('button', { class: 'corner tap', 'aria-label': '탭', onpointerdown: e => {
    taps = [...taps.slice(-9), e.timeStamp];
    const bpm = tapTempo(taps);
    if (bpm) setBpm(bpm);
  } }, 'TAP');
  const main = h('button', { class: 'btn go', 'aria-label': '시작', onclick: () => practice.toggle() });

  // 타이머는 멈춰도 그대로다. 옆의 초기화를 눌러 정산해야 0으로 돌아간다
  const title = h('span', { class: 'what' }), time = h('b', { class: 'elapsed', role: 'timer', 'aria-label': '쌓인 연습 시간' }), reset = h('button', { class: 'reset', onclick: () => practice.settle() }, '초기화'), notes = h('p', { class: 'sub notes' });
  const menu = h('button', { class: 'iconbtn', 'aria-label': '더 보기', onclick: () => moreSheet(app, draw) }, icon('more'));

  function tick() {
    const sec = practice.elapsed, { timer } = r(), on = practice.running;
    title.textContent = on || practice.taskId || practice.songId ? practice.title : '';
    time.textContent = clock(practice.total);
    reset.classList.toggle('off', practice.total < 1); reset.disabled = practice.total < 1;
    if (timer.on) notes.textContent = noteText(on ? `${clock(Math.max(0, timer.minutes * 60 - sec))} 뒤에 멈춤` : `${timer.minutes}분 뒤에 멈춤`);
    if (main.dataset.on === String(on)) return;
    main.dataset.on = String(on);
    main.setAttribute('aria-label', on ? '멈추기' : '시작');
    main.replaceChildren(icon(on ? 'stop' : 'play', 46));
    menu.hidden = on;
    if (!on) screen.stop();
  }
  function draw() {
    screen.draw(); drawBpm();
    notes.textContent = noteText();
    tick();
  }
  function noteText(stop) {
    const c = r();
    return [stop, c.countIn && `예비박 ${c.countIn}마디`, c.gap.on && `묵음 ${c.gap.play}:${c.gap.mute}`, c.random.on && `무작위 쉼 ${c.random.percent}%`].filter(Boolean).join(' · ');
  }
  draw();

  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  app.live = { tick, redraw: draw, bpm: drawBpm, beat(ev) {
    screen.beat(ev);
    if (ev.sub || ev.poly !== undefined || !ev.audible) return;
    head.setAttribute('class', `head hit${ev.level === 3 ? ' strong' : ''}`);
    setTimeout(() => head.setAttribute('class', 'head'), 90);
    if (!calm.matches) head.animate([{ transform: 'scale(1.035)' }, { transform: 'scale(1)' }], { duration: 130, easing: 'ease-out' });
  } };

  return h('div', { class: 'page metro metro-main' },
    h('header', { class: 'hero top' }, h('h1', { class: 'sr' }, '메트로놈'), title, menu),
    h('div', { class: 'glass' }, screen.el), h('div', { class: 'timer' }, time, reset, notes),
    h('div', { class: 'wheel' }, dial, main,
      h('button', { class: 'nudge minus', 'aria-label': '1 느리게', onclick: () => setBpm(r().bpm - 1) }, '‹'),
      h('button', { class: 'nudge plus', 'aria-label': '1 빠르게', onclick: () => setBpm(r().bpm + 1) }, '›'), tap));
}

/** 가끔 쓰는 것들. 지금 켜져 있는 것은 값으로 보인다. */
function moreSheet(app, onclose) {
  const c = () => app.state.rhythm, { practice } = app;
  sheet('더 보기', close => {
    const leave = page => () => { close(); app.go('metro', { name: page }); }, over = open => () => { close(); open(app, onclose); };
    return [
      practice.taskId && h('div', { class: 'lines' }, line('자유 연습으로 바꾸기', '', () => { practice.taskId = null; close(); })),
      h('div', { class: 'lines' }, line('재생목록', '', leave('list')), line('연습 모드', '', leave('train')), line('튜너', '', leave('tuner'))),
      h('div', { class: 'lines' },
        line('소리', soundName(app.state, c().sound), over(soundSheet)),
        line('정한 시간에 멈추기', c().timer.on ? `${c().timer.minutes}분` : '', over(timerSheet)),
        line('예비박과 쉼', '', over(toolSheet))),
      h('div', { class: 'lines' },
        line('색으로 보기', '', () => { close(); colorView(app); }), line('무대 화면', '', () => { close(); stageView(app); }),
        toggle('화면 번쩍임', c().flash, flash => app.setRhythm({ flash })),
        'vibrate' in navigator && toggle('진동', c().vibrate, vibrate => app.setRhythm({ vibrate })))];
  }, { onclose });
}

function tempoSheet(app, onclose) {
  const input = h('input', { type: 'number', inputmode: 'numeric', min: BPM_MIN, max: BPM_MAX, value: app.state.rhythm.bpm, 'aria-label': 'BPM' });
  sheet('빠르기', close => h('form', { onsubmit: e => { e.preventDefault(); if (input.value) app.setRhythm({ bpm: clampBpm(Number(input.value)) }); close(); } },
    field(`${BPM_MIN}~${BPM_MAX}`, input), h('button', { class: 'btn primary' }, '정하기')), { onclose });
  input.select();
}

function beatSheet(app, onclose) {
  const c = () => app.state.rhythm, set = p => { app.setRhythm(p); draw(); };
  const screen = lcd(app, { edit: true });
  screen.el.querySelector('.reads').remove();
  const sign = h('div', { class: 'lcd small' }), pages = h('div', { class: 'stack' });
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
      stepper('겹칠 수', c().poly.beats, { min: 2, max: 12, onchange: n => set({ poly: { on: true, beats: n } }) }),
    ]).filter(Boolean));
  }
  draw();
  const before = app.overlay; // 치는 중이면 이 창에서도 박이 보인다
  app.overlay = { beat: screen.beat };
  sheet('박자', () => [
    h('div', { class: 'signs' }, h('div', { class: 'pair' }, h('small', {}, '박 수'), nudge('한 마디 박 수 줄이기', '−', () => beats(-1)), nudge('한 마디 박 수 늘리기', '+', () => beats(1))), sign,
      h('div', { class: 'pair' }, h('small', {}, '음표'), nudge('음표 크게', '−', () => den(-1)), nudge('음표 작게', '+', () => den(1)))),
    screen.el,
    choices('나누기 방식', [{ id: 'cell', name: '나누기' }, { id: 'poly', name: '폴리리듬' }], tab, id => { tab = id; draw(); }), pages,
  ], { onclose: () => { app.overlay = before; onclose(); } });
}

function timerSheet(app, onclose) {
  const t = () => app.state.rhythm.timer;
  sheet('정한 시간에 멈추기', () => {
    const time = stepper('시간', t().minutes, { min: 1, max: 120, unit: '분', onchange: minutes => app.setRhythm({ timer: { ...t(), minutes } }) });
    time.hidden = !t().on;
    return [toggle('켜기', t().on, on => { app.setRhythm({ timer: { ...t(), on } }); time.hidden = !on; }), time];
  }, { onclose });
}

function soundSheet(app, onclose) {
  const { state } = app, c = () => app.state.rhythm, box = h('div', { class: 'stack' }), mine = mySnares(state);
  const pick = sound => { app.setRhythm({ sound }); draw(); if (!app.practice.running) preview(state, sound, c().volume).catch(() => {}); };
  /** 내 스네어는 지금 끼운 헤드의 소리로 센다 */
  const row = g => { const p = product(g.id), on = c().sound === soundId(g); return h('button', { class: 'line gearline', 'aria-pressed': String(on), onclick: () => pick(soundId(g)) }, h('img', { src: shopPhoto(p, g.finish), alt: '', class: 'shot' }), h('span', { class: 'what' }, h('small', {}, p.brand), h('span', {}, p.name), h('small', {}, headOf(state, g)?.name ?? '기본 헤드')), on && icon('check', 20)); };
  const draw = () => box.replaceChildren(...[choices('소리', CLICK_LIST, c().sound, pick), mine.length > 0 && h('h3', {}, '내 스네어'), mine.length > 0 && h('div', { class: 'lines' }, mine.map(row))].filter(Boolean));
  draw();
  sheet('소리', () => [box,
    field('크기', h('input', { type: 'range', min: 0.1, max: 1, step: 0.05, value: c().volume, oninput: e => app.setRhythm({ volume: Number(e.target.value) }) })),
  ], { onclose });
}

function toolSheet(app, onclose) {
  const c = () => app.state.rhythm;
  const patch = (key, p) => app.setRhythm({ [key]: { ...c()[key], ...p } });
  const tool = (key, title, ...controls) => {
    const body = h('div', { class: 'tool-body' }, controls);
    body.hidden = !c()[key].on;
    return h('section', { class: 'tool' }, toggle(title, c()[key].on, on => { patch(key, { on }); body.hidden = !on; }), body);
  };
  sheet('예비박과 쉼', () => [
    stepper('예비박', c().countIn, { min: 0, max: 2, unit: '마디', onchange: countIn => app.setRhythm({ countIn }) }),
    tool('gap', '묵음 마디',
      stepper('소리 내기', c().gap.play, { min: 1, max: 16, unit: '마디', onchange: play => patch('gap', { play }) }),
      stepper('쉬기', c().gap.mute, { min: 1, max: 16, unit: '마디', onchange: mute => patch('gap', { mute }) })),
    tool('random', '무작위 쉼',
      stepper('빠지는 비율', c().random.percent, { min: 5, max: 90, step: 5, unit: '%', onchange: percent => patch('random', { percent }) })),
  ], { onclose });
}
