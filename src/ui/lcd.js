// 메트로놈 위쪽의 액정 화면: 빠르기, 박자표, 나누기, 박마다 세기, 폴리리듬 고리, 진자
import { h, s } from './dom.js';
import { drawScore } from './score.js';
import { strokes } from '../pattern.js';
import { cellsOf, tempoName } from '../sequencer.js';

export const LEVELS = ['쉼', '약하게', '보통', '세게'];

/** 한 박을 나누는 모양. notes는 pattern.js의 표기법 */
export const CELLS = [
  { sub: 1, cells: [1], name: '4분음', notes: '4 x' },
  { sub: 2, cells: [1, 1], name: '8분음', notes: '8 x x' },
  { sub: 2, cells: [0, 1], name: '엇박', notes: '8 - x' },
  { sub: 3, cells: [1, 1, 1], name: '셋잇단', notes: '8t x x x' },
  { sub: 3, cells: [1, 0, 1], name: '셔플', notes: '4t x 8t x' },
  { sub: 3, cells: [0, 1, 1], name: '셋잇단 앞쉼', notes: '8t - x x' },
  { sub: 4, cells: [1, 1, 1, 1], name: '16분음', notes: '16 x x x x' },
  { sub: 4, cells: [1, 0, 1, 1], name: '8분+16분 둘', notes: '8 x 16 x x' },
  { sub: 4, cells: [1, 1, 1, 0], name: '16분 둘+8분', notes: '16 x x 8 x' },
  { sub: 4, cells: [1, 0, 0, 1], name: '점8분+16분', notes: '8. x 16 x' },
  { sub: 4, cells: [1, 1, 0, 0], name: '16분+점8분', notes: '16 x 8. x' },
  { sub: 4, cells: [1, 1, 0, 1], name: '16분+8분+16분', notes: '16 x 8 x 16 x' },
  { sub: 5, cells: [1, 1, 1, 1, 1], name: '다섯잇단', notes: '16q x x x x x' },
  { sub: 6, cells: [1, 1, 1, 1, 1, 1], name: '여섯잇단', notes: '16t x x x x x x' },
  { sub: 7, cells: [1, 1, 1, 1, 1, 1, 1], name: '일곱잇단', notes: '16s x x x x x x x' },
];
export const cellOf = rhythm => { const c = cellsOf(rhythm).join(); return CELLS.find(x => x.sub === rhythm.sub && x.cells.join() === c) ?? CELLS.find(x => x.sub === rhythm.sub); };
export const noteIcon = cell => drawScore(strokes(cell.notes), { bare: true }).el;

// 일곱 줄 숫자. 켜지지 않은 줄도 실제 액정처럼 희미하게 보인다.
const BARS = { a: 'M5 2h14l-3 3H8z', b: 'M20 3v13l-1.5 1.5-1.5-1.5V6z', c: 'M20 21v13l-3-3V21l1.5-1.5z', d: 'M5 35h14l-3-3H8z', e: 'M4 21v13l3-3V21l-1.5-1.5z', f: 'M4 3v13l1.5 1.5L7 16V6z', g: 'M6.5 18.5L8 17h8l1.5 1.5L16 20H8z' };
const ON = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg', ' ': '', '-': 'g' };
export function digits(text, cls = '') {
  let x = 0;
  const parts = [...String(text)].map(c => {
    const at = x;
    if (c === '/') { x += 20; return s('path', { d: `M${at + 3} 35L${at + 16} 2`, class: 'slash' }); }
    x += 23;
    return s('g', { transform: `translate(${at} 0)` }, Object.entries(BARS).map(([k, d]) => s('path', { d, class: (ON[c] ?? '').includes(k) ? 'lit' : 'dim' })));
  });
  return s('svg', { viewBox: `0 0 ${x} 37`, class: `digits ${cls}`, 'aria-hidden': 'true' }, parts);
}

export function lcd(app, { edit = true, onbeat, ontempo } = {}) {
  const r = () => app.state.rhythm;
  const bars = h('div', { class: 'bars', role: 'group', 'aria-label': '박마다 세기' });
  const bpm = h('b', { class: 'bpm sr' }), word = h('span', { class: 'word' }), big = h('span', { class: 'big' });
  const status = h('span', { class: 'status' }, 'BPM'), sign = h('span'), cell = h('span', { class: 'cell' }), song = h('span', { class: 'song' });
  const ball = h('i'), pendulum = h('div', { class: 'pendulum', 'aria-hidden': 'true' }, ball), ring = h('div', { class: 'ring' });
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let side = 0, dots = [], bpmShown = null;

  const drawBars = () => bars.replaceChildren(...r().accents.map((lv, i) =>
    h(edit ? 'button' : 'div', { 'data-level': lv, 'aria-label': `${i + 1}박 ${LEVELS[lv]}`, onclick: edit && (() => {
      app.setRhythm({ accents: r().accents.map((a, j) => (j === i ? (a + 3) % 4 : a)) });
      drawBars();
      bars.children[i].focus();
    }) }, h('i'), h('i'), h('i'))));

  function drawBpm() {
    if (bpmShown === r().bpm) return;
    bpmShown = r().bpm;
    bpm.textContent = bpmShown;
    big.replaceChildren(digits(String(bpmShown).padStart(3, ' ')));
    word.textContent = tempoName(bpmShown);
  }
  /** 폴리리듬: 바깥 점이 박, 안쪽 점이 두 번째 줄 */
  function drawRing() {
    const { poly, beats } = r();
    ring.hidden = !poly.on;
    if (!poly.on) { dots = []; return ring.replaceChildren(); }
    const spots = (n, rad, cls) => Array.from({ length: n }, (_, i) => { const a = 2 * Math.PI * i / n - Math.PI / 2; return s('circle', { cx: (50 + rad * Math.cos(a)).toFixed(1), cy: (50 + rad * Math.sin(a)).toFixed(1), r: i ? 4 : 5.5, class: cls }); });
    dots = [spots(beats, 42, 'outer'), spots(poly.beats, 25, 'inner')];
    ring.replaceChildren(s('svg', { viewBox: '0 0 100 100', role: 'img', 'aria-label': `폴리리듬 ${poly.beats}:${beats}` }, s('circle', { cx: 50, cy: 50, r: 42 }), s('circle', { cx: 50, cy: 50, r: 25 }), dots));
  }
  function draw() {
    const c = r(), name = app.state.presets.find(p => p.id === app.practice.songId)?.name;
    drawBars(); drawBpm(); drawRing();
    sign.replaceChildren(digits(`${c.beats}/${c.den}`));
    cell.replaceChildren(noteIcon(cellOf(c)));
    song.textContent = name ?? '';
  }
  draw();

  const tag = (label, body, onclick, name) => h(edit && onclick ? 'button' : 'div', { class: 'read', 'aria-label': edit && onclick ? name : null, onclick }, h('small', {}, label), body);
  const el = h('div', { class: 'lcd' },
    h('div', { class: 'reads' },
      tag('빠르기', [bpm, big], ontempo, '빠르기 직접 적기'),
      h('div', { class: 'mid' }, word, status, song),
      tag('박자', sign, onbeat, '박자표 바꾸기'), tag('나누기', cell, onbeat, '나누기 바꾸기')),
    h('div', { class: 'grid2' }, bars, ring), pendulum);

  return { el, draw, drawBpm, status, beat(ev) {
    if (ev.poly !== undefined) {
      dots[1]?.forEach((d, i) => d.classList.toggle('on', i === ev.poly));
      return;
    }
    if (ev.sub) return;
    [...bars.children].forEach((b, i) => { b.classList.toggle('on', i === ev.beat); b.classList.toggle('mute', ev.silent); });
    dots[0]?.forEach((d, i) => d.classList.toggle('on', i === ev.beat));
    status.textContent = ev.counting ? '준비' : ev.silent ? '속으로 세기' : `${ev.bar + 1}마디`;
    side = 1 - side; // 진자는 한 박에 한 번 반대편에 닿는다
    const room = pendulum.clientWidth - ball.offsetWidth, [a, b] = side ? [0, room] : [room, 0];
    ball.animate([{ transform: `translateX(${a}px)` }, { transform: `translateX(${b}px)` }], { duration: 60000 / ev.bpm, easing: calm.matches ? 'steps(1)' : 'ease-in-out', fill: 'forwards' });
  }, stop() {
    status.textContent = 'BPM';
    for (const b of bars.children) b.classList.remove('on', 'mute');
    for (const d of dots.flat()) d.classList.remove('on');
    ball.getAnimations().forEach(a => a.cancel());
    side = 0;
  } };
}
