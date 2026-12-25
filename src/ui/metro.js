import { h, s, icon, toast, sheet, field, stepper, toggle, choices } from './dom.js';
import { CLICK_LIST, preview } from '../audio.js';
import { clampBpm, BPM_MIN, BPM_MAX, MAX_BEATS, resizeAccents, tapTempo } from '../sequencer.js';
import { TASK_SECONDS } from '../store.js';
import { clock } from '../time.js';
import { lcd, CELLS, cellOf, noteIcon, digits } from './lcd.js';
import { listPage, stageView, colorView } from './playlist.js';
import { trainPage } from './train.js';
import { tunerPage } from './tuner.js';

const PAGES = [{ id: 'main', name: '메트로놈' }, { id: 'list', name: '재생목록' }, { id: 'train', name: '연습 모드' }, { id: 'tuner', name: '튜너' }];
const SWINGS = [{ id: 0.5, name: '똑바로' }, { id: 0.58, name: '살짝' }, { id: 2 / 3, name: '셋잇단 스윙' }, { id: 0.75, name: '깊게' }];
const DEG_PER_BPM = 6;

export function render(app) {
  const page = app.page?.name ?? 'main';
  const menu = choices('메트로놈 메뉴', PAGES, page, id => app.go('metro', id === 'main' ? null : { name: id }));
  const body = { main: mainPage, list: listPage, train: trainPage, tuner: tunerPage }[page](app);
  return h('div', { class: `page metro metro-${page}` }, h('h1', { class: 'sr' }, '메트로놈'), h('div', { class: 'hero' }, menu, body.screen), body.rest);
}

function mainPage(app) {
  const r = () => app.state.rhythm, { practice } = app;
  const openBeat = () => beatSheet(app, draw);
  const screen = lcd(app, { onbeat: openBeat, ontempo: () => tempoSheet(app, draw) });

  // 드럼 헤드를 돌려서 빠르기를 바꾼다
  const head = s('circle', { cx: 150, cy: 150, r: 118, class: 'head' }), mark = s('path', { d: 'M150 34l9 17h-18z', class: 'mark' });
  const dial = s('svg', { viewBox: '0 0 300 300', class: 'dial', role: 'slider', tabindex: 0, 'aria-label': '빠르기', 'aria-valuemin': BPM_MIN, 'aria-valuemax': BPM_MAX },
    s('circle', { cx: 150, cy: 150, r: 138, class: 'under' }), s('image', { href: 'img/dial.webp', width: 300, height: 300 }), head, mark);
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
  const sign = h('button', { class: 'corner', 'aria-label': '박자와 나누기', onclick: openBeat });
  const main = h('button', { class: 'btn go', 'aria-label': '시작', onclick: () => practice.toggle() });

  const time = h('b', { class: 'elapsed' }), left = h('small');
  const goal = h('progress', { max: TASK_SECONDS, 'aria-label': '5분 목표' });
  const pick = h('select', { 'aria-label': '연습할 것', onchange: e => practice.choose(e.target.value || null) },
    h('option', { value: '' }, '자유 연습'),
    app.state.tasks.filter(t => t.status === 'todo' || t.id === practice.taskId).map(t => h('option', { value: t.id }, t.title)));
  pick.value = practice.taskId ?? '';

  const flip = (key, label, on) => { app.setRhythm({ [key]: !r()[key] }); on.setAttribute('aria-pressed', String(r()[key])); toast(`${label} ${r()[key] ? '켰어' : '껐어'}.`); };
  const tool = (name, label, onclick, pressed) => h('button', { class: 'tool-icon', 'aria-pressed': pressed === undefined ? null : String(pressed), onclick }, icon(name, 22), h('span', {}, label));
  const icons = h('div', { class: 'tool-icons', 'data-part': 'icons' },
    tool('timer', '타이머', () => timerSheet(app, draw), r().timer.on),
    tool('color', '컬러', () => colorView(app)),
    tool('flash', '번쩍임', e => flip('flash', '화면 번쩍임을', e.currentTarget), r().flash),
    'vibrate' in navigator && tool('vibrate', '진동', e => flip('vibrate', '진동을', e.currentTarget), r().vibrate),
    tool('stage', '무대', () => stageView(app)));

  const chip = (label, open) => { const value = h('b'), el = h('button', { class: 'chip', onclick: () => open(draw) }, h('span', {}, label), value); return { el, value }; };
  const sound = chip('소리', close => soundSheet(app, close)), tools = chip('연습 도구', close => toolSheet(app, close));

  function tick() {
    const sec = practice.elapsed, { timer } = r(), on = practice.running;
    time.textContent = clock(timer.on && on ? Math.max(0, timer.minutes * 60 - sec) : sec);
    left.textContent = timer.on ? '남음' : '';
    goal.max = timer.on ? timer.minutes * 60 : TASK_SECONDS;
    goal.value = Math.min(sec, goal.max);
    if (main.dataset.on === String(on)) return;
    main.dataset.on = String(on);
    main.setAttribute('aria-label', on ? '멈추기' : '시작');
    main.replaceChildren(icon(on ? 'stop' : 'play', 46));
    pick.disabled = on;
    if (!on) screen.stop();
  }
  function draw() {
    const c = r();
    screen.draw(); drawBpm();
    sign.replaceChildren(`${c.beats}/${c.den}`);
    sound.value.textContent = CLICK_LIST.find(x => x.id === c.sound)?.name ?? '스틱';
    const names = [c.countIn && '예비박', c.gap.on && '묵음', c.random.on && '무작위'].filter(Boolean);
    tools.value.textContent = names.length > 1 ? `${names.length}개 켬` : names[0] ?? '끔';
    icons.firstChild.setAttribute('aria-pressed', String(c.timer.on));
    tick();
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

  return { screen: h('div', { class: 'stack', 'data-part': 'bars' }, screen.el), rest: [
    h('div', { class: 'clockline', 'data-part': 'clock' }, pick, h('span', { class: 'timebox' }, time, left), goal),
    h('div', { class: 'wheel', 'data-part': 'dial' }, dial, main,
      h('button', { class: 'nudge minus', 'aria-label': '1 느리게', onclick: () => setBpm(r().bpm - 1) }, '‹'),
      h('button', { class: 'nudge plus', 'aria-label': '1 빠르게', onclick: () => setBpm(r().bpm + 1) }, '›'), sign, tap),
    icons, h('div', { class: 'chips', 'data-part': 'chips' }, sound.el, tools.el)] };
}

function tempoSheet(app, onclose) {
  const input = h('input', { type: 'number', inputmode: 'numeric', min: BPM_MIN, max: BPM_MAX, value: app.state.rhythm.bpm, 'aria-label': 'BPM' });
  sheet('빠르기', close => h('form', { onsubmit: e => { e.preventDefault(); if (input.value) app.setRhythm({ bpm: clampBpm(Number(input.value)) }); close(); } },
    field(`BPM (${BPM_MIN}~${BPM_MAX})`, input), h('button', { class: 'btn primary' }, '정하기')), { onclose });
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
      toggle('폴리리듬 켜기', c().poly.on, on => set({ poly: { ...c().poly, on } })),
      h('p', { class: 'hint' }, `한 마디 ${c().beats}박 위에 ${c().poly.beats}번을 똑같은 간격으로 겹쳐 쳐. 두 줄은 소리가 달라.`),
      stepper('겹칠 수', c().poly.beats, { min: 2, max: 12, onchange: n => set({ poly: { on: true, beats: n } }) }),
    ]).filter(Boolean));
  }
  draw();
  const before = app.overlay; // 치는 중이면 이 창에서도 박이 보인다
  app.overlay = { beat: screen.beat };
  sheet('박자', close => [
    h('div', { class: 'signs' }, h('div', { class: 'pair' }, h('small', {}, '박 수'), nudge('한 마디 박 수 줄이기', '−', () => beats(-1)), nudge('한 마디 박 수 늘리기', '+', () => beats(1))), sign,
      h('div', { class: 'pair' }, h('small', {}, '음표'), nudge('음표 크게', '−', () => den(-1)), nudge('음표 작게', '+', () => den(1)))),
    screen.el, h('p', { class: 'hint' }, '막대를 누르면 세게 → 보통 → 약하게 → 쉼으로 바뀌어.'),
    choices('나누기 방식', [{ id: 'cell', name: '나누기' }, { id: 'poly', name: '폴리리듬' }], tab, id => { tab = id; draw(); }), pages,
    h('button', { class: 'btn primary', onclick: () => close() }, '닫기'),
  ], { onclose: () => { app.overlay = before; onclose(); } });
}

function timerSheet(app, onclose) {
  const t = () => app.state.rhythm.timer;
  sheet('타이머', close => [
    toggle('시간이 되면 멈추기', t().on, on => app.setRhythm({ timer: { ...t(), on } })),
    stepper('시간', t().minutes, { min: 1, max: 120, unit: '분', onchange: minutes => app.setRhythm({ timer: { ...t(), minutes } }) }),
    h('div', { class: 'row' }, [5, 10, 15, 30].map(m => h('button', { class: 'btn', onclick: () => { app.setRhythm({ timer: { on: true, minutes: m } }); close(); } }, `${m}분`))),
    h('button', { class: 'btn primary', onclick: () => close() }, '닫기')], { onclose });
}

function soundSheet(app, onclose) {
  const c = () => app.state.rhythm;
  sheet('소리', close => [
    choices('소리', CLICK_LIST, c().sound, sound => { app.setRhythm({ sound }); if (!app.practice.running) preview(sound, c().volume); }),
    h('p', { class: 'hint' }, '숫자 세기는 "원 이 앤 어"처럼 드러머가 세는 말로 나눈 소리까지 세어 줘.'),
    field('크기', h('input', { type: 'range', min: 0.1, max: 1, step: 0.05, value: c().volume, oninput: e => app.setRhythm({ volume: Number(e.target.value) }) })),
    h('button', { class: 'btn primary', onclick: () => close() }, '닫기'),
  ], { onclose });
}

function toolSheet(app, onclose) {
  const c = () => app.state.rhythm;
  const patch = (key, p) => app.setRhythm({ [key]: { ...c()[key], ...p } });
  const tool = (key, title, desc, ...controls) => {
    const body = h('div', { class: 'tool-body' }, controls);
    body.hidden = !c()[key].on;
    return h('section', { class: 'tool' }, toggle(title, c()[key].on, on => { patch(key, { on }); body.hidden = !on; }), h('p', { class: 'hint' }, desc), body);
  };
  sheet('연습 도구', close => [
    stepper('예비박', c().countIn, { min: 0, max: 2, unit: '마디', onchange: countIn => app.setRhythm({ countIn }) }),
    tool('gap', '묵음 마디', '소리가 없는 동안에도 박자를 지키는 연습이야.',
      stepper('소리 내기', c().gap.play, { min: 1, max: 16, unit: '마디', onchange: play => patch('gap', { play }) }),
      stepper('쉬기', c().gap.mute, { min: 1, max: 16, unit: '마디', onchange: mute => patch('gap', { mute }) })),
    tool('random', '무작위 쉼', '어느 박이 빠질지 모르는 연습이야.',
      stepper('빠지는 비율', c().random.percent, { min: 5, max: 90, step: 5, unit: '%', onchange: percent => patch('random', { percent }) })),
    h('button', { class: 'btn primary', onclick: () => close() }, '닫기'),
  ], { onclose });
}
