import { h, s, icon, toast, sheet, field, stepper, toggle, choices } from './dom.js';
import { CLICK_LIST, preview } from '../audio.js';
import { clampBpm, BPM_MIN, BPM_MAX, MAX_BEATS, resizeAccents, tapTempo } from '../sequencer.js';
import { newId, TASK_SECONDS } from '../store.js';
import { clock } from '../time.js';

const LEVELS = ['쉼', '약하게', '보통', '세게'];
const SUBS = ['4분음', '8분음', '셋잇단', '16분음', '다섯잇단', '여섯잇단', '일곱잇단'].map((name, i) => ({ id: i + 1, name }));
const SWINGS = [{ id: 0.5, name: '똑바로' }, { id: 0.58, name: '살짝' }, { id: 2 / 3, name: '셋잇단 스윙' }, { id: 0.75, name: '깊게' }];
const DEG_PER_BPM = 6;

export function render(app) {
  const r = () => app.state.rhythm;
  const practice = app.practice;

  // 박마다 세기: 누를 때마다 세게 → 보통 → 약하게 → 쉼
  const bars = h('div', { class: 'bars', role: 'group', 'aria-label': '박마다 세기' });
  const drawBars = () => bars.replaceChildren(...r().accents.map((lv, i) =>
    h('button', { 'data-level': lv, 'aria-label': `${i + 1}박 ${LEVELS[lv]}`, onclick: () => {
      app.setRhythm({ accents: r().accents.map((a, j) => (j === i ? (a + 3) % 4 : a)) });
      drawBars();
      bars.children[i].focus();
    } }, h('i'), h('i'), h('i'))));

  // 드럼 헤드 다이얼
  const number = s('text', { x: 150, y: 168, class: 'bpm' });
  const status = s('text', { x: 150, y: 200, class: 'status' }, 'BPM');
  const mark = s('path', { d: 'M150 34l9 17h-18z', class: 'mark' });
  const head = s('circle', { cx: 150, cy: 150, r: 118, class: 'head' });
  const dial = s('svg', { viewBox: '0 0 300 300', class: 'dial', role: 'slider', tabindex: 0, 'aria-label': '빠르기', 'aria-valuemin': BPM_MIN, 'aria-valuemax': BPM_MAX },
    s('circle', { cx: 150, cy: 150, r: 138, class: 'under' }), s('image', { href: 'img/dial.webp', width: 300, height: 300 }), head, mark, number, status);
  const drawBpm = () => {
    number.textContent = r().bpm;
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
  const tap = h('button', { class: 'btn tap', onpointerdown: e => {
    taps = [...taps.slice(-9), e.timeStamp];
    const bpm = tapTempo(taps);
    if (bpm) setBpm(bpm);
  }, onclick: e => { if (e.detail === 0) taps = [...taps.slice(-9), e.timeStamp]; } }, '탭');

  const time = h('b', { class: 'elapsed' });
  const goal = h('progress', { max: TASK_SECONDS, 'aria-label': '5분 목표' });
  const main = h('button', { class: 'btn go', onclick: () => practice.toggle() });
  const pick = h('select', { 'aria-label': '연습할 것', onchange: e => practice.choose(e.target.value || null) },
    h('option', { value: '' }, '자유 연습'),
    app.state.tasks.filter(t => t.status === 'todo' || t.id === practice.taskId).map(t => h('option', { value: t.id }, t.title)));
  pick.value = practice.taskId ?? '';

  const tick = () => {
    const sec = practice.elapsed;
    time.textContent = clock(sec);
    goal.value = Math.min(sec, TASK_SECONDS);
    const on = practice.running;
    if (main.dataset.on !== String(on)) {
      main.dataset.on = String(on);
      main.replaceChildren(icon(on ? 'stop' : 'play', 30), on ? '멈추기' : '시작');
      pick.disabled = on;
      if (!on) { status.textContent = 'BPM'; for (const b of bars.children) b.classList.remove('on', 'mute'); }
    }
  };

  const chip = (label, open) => {
    const value = h('b');
    const el = h('button', { class: 'chip', onclick: () => open(draw) }, h('span', {}, label), value);
    el.value_ = value;
    return el;
  };
  const chips = {
    beat: chip('박자', close => beatSheet(app, close)),
    sound: chip('소리', close => soundSheet(app, close)),
    tools: chip('연습 도구', close => toolSheet(app, close)),
    saved: chip('내 리듬', close => presetSheet(app, close)),
  };
  function draw() {
    const c = r();
    chips.beat.value_.textContent = `${c.beats}박 ${SUBS[c.sub - 1].name}`;
    chips.sound.value_.textContent = CLICK_LIST.find(x => x.id === c.sound)?.name ?? '스틱';
    const tools = [c.countIn && '예비박', c.gap.on && '묵음', c.random.on && '무작위', c.ramp.on && '빠르게'].filter(Boolean);
    chips.tools.value_.textContent = tools.length > 1 ? `${tools.length}개 켬` : tools[0] ?? '끔';
    chips.saved.value_.textContent = `${app.state.presets.length}개`;
    drawBars(); drawBpm(); tick();
  }
  draw();

  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  app.live = {
    tick,
    beat(ev) {
      if (ev.bpm !== r().bpm) { app.setRhythm({ bpm: ev.bpm }); drawBpm(); }
      if (ev.sub) return;
      [...bars.children].forEach((b, i) => { b.classList.toggle('on', i === ev.beat); b.classList.toggle('mute', ev.silent); });
      status.textContent = ev.counting ? '준비' : ev.silent ? '속으로 세기' : `${ev.bar + 1}마디`;
      if (!ev.audible) return;
      head.setAttribute('class', `head hit${ev.level === 3 ? ' strong' : ''}`);
      setTimeout(() => head.setAttribute('class', 'head'), 90);
      if (!calm.matches) head.animate([{ transform: 'scale(1.035)' }, { transform: 'scale(1)' }], { duration: 130, easing: 'ease-out' });
    },
  };

  return h('div', { class: 'page metro' },
    h('h1', { class: 'sr' }, '메트로놈'), h('div', { class: 'hero' }, pick, bars), dial,
    h('div', { class: 'tempo' },
      h('button', { class: 'btn', 'aria-label': '1 느리게', onclick: () => setBpm(r().bpm - 1) }, '−'), tap,
      h('button', { class: 'btn', 'aria-label': '1 빠르게', onclick: () => setBpm(r().bpm + 1) }, '+')),
    h('div', { class: 'clockline' }, time, goal), main,
    h('div', { class: 'chips' }, Object.values(chips)));
}

function beatSheet(app, onclose) {
  const c = () => app.state.rhythm;
  sheet('박자', close => [
    stepper('한 마디 박 수', c().beats, { min: 1, max: MAX_BEATS, unit: '박', onchange: beats => app.setRhythm({ beats, accents: resizeAccents(c().accents, beats) }) }),
    h('div', { class: 'field' }, h('span', {}, '한 박 나누기'), choices('한 박 나누기', SUBS, c().sub, sub => app.setRhythm({ sub }))),
    h('div', { class: 'field' }, h('span', {}, '스윙'), choices('스윙', SWINGS, c().swing, swing => app.setRhythm({ swing })), h('small', {}, '8분음과 16분음에만 적용돼.')),
    h('button', { class: 'btn primary', onclick: () => close() }, '닫기'),
  ], { onclose });
}

function soundSheet(app, onclose) {
  const c = () => app.state.rhythm;
  sheet('소리', close => [
    choices('소리', CLICK_LIST, c().sound, sound => { app.setRhythm({ sound }); if (!app.practice.running) preview(sound, c().volume); }),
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
    tool('ramp', '점점 빠르게', '정한 마디마다 빠르기가 바뀌고 목표에서 멈춰. 목표가 더 느리면 점점 느려져.',
      stepper('몇 마디마다', c().ramp.every, { min: 1, max: 32, unit: '마디', onchange: every => patch('ramp', { every }) }),
      stepper('바꾸는 폭', c().ramp.step, { min: 1, max: 20, unit: ' BPM', onchange: step => patch('ramp', { step }) }),
      stepper('목표', c().ramp.target, { min: BPM_MIN, max: BPM_MAX, step: 5, unit: ' BPM', onchange: target => patch('ramp', { target }) })),
    tool('gap', '묵음 마디', '소리가 없는 동안에도 박자를 지키는 연습이야.',
      stepper('소리 내기', c().gap.play, { min: 1, max: 16, unit: '마디', onchange: play => patch('gap', { play }) }),
      stepper('쉬기', c().gap.mute, { min: 1, max: 16, unit: '마디', onchange: mute => patch('gap', { mute }) })),
    tool('random', '무작위 쉼', '어느 박이 빠질지 모르는 연습이야.',
      stepper('빠지는 비율', c().random.percent, { min: 5, max: 90, step: 5, unit: '%', onchange: percent => patch('random', { percent }) })),
    h('button', { class: 'btn primary', onclick: () => close() }, '닫기'),
  ], { onclose });
}

function presetSheet(app, onclose) {
  const name = h('input', { placeholder: '예: 셔플 연습', maxlength: 30, 'aria-label': '리듬 이름' });
  const list = h('ul', { class: 'list' });
  sheet('내 리듬', close => {
    const draw = () => list.replaceChildren(...app.state.presets.map(p => h('li', { class: 'row' },
      h('button', { class: 'item', onclick: () => { app.setRhythm(structuredClone(p.rhythm)); close(); } },
        h('b', {}, p.name), h('span', {}, `${p.rhythm.bpm} BPM · ${p.rhythm.beats}박 ${SUBS[p.rhythm.sub - 1].name}`)),
      h('button', { class: 'btn quiet danger', 'aria-label': `${p.name} 지우기`, onclick: () => { app.state.presets = app.state.presets.filter(x => x !== p); app.save(); draw(); } }, '지우기'))));
    draw();
    return [
      h('form', { class: 'row', onsubmit: e => {
        e.preventDefault();
        if (!name.value.trim()) return toast('이름을 적어 줘.');
        app.state.presets.push({ id: newId(), name: name.value.trim(), rhythm: structuredClone(app.state.rhythm) });
        name.value = ''; app.save(); draw();
      } }, name, h('button', { class: 'btn' }, '지금 설정 저장')),
      list, h('button', { class: 'btn primary', onclick: () => close() }, '닫기')];
  }, { onclose });
}
