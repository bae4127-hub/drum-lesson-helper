// 연습 모드: 정한 마디마다 빠르기가 한 계단씩 바뀌고, 목표까지 치면 끝난다.
import { h, icon, stepper, toggle } from './dom.js';
import { lcd } from './lcd.js';
import { BPM_MIN, BPM_MAX, stairs } from '../sequencer.js';

export function trainPage(app) {
  const { practice } = app, r = () => app.state.rhythm, ramp = () => r().ramp;
  const screen = lcd(app), chart = h('div', { class: 'stairs', 'aria-hidden': 'true' }), info = h('p', { class: 'hint', role: 'status' });
  const left = h('b'), mins = h('b'), setup = h('section', { class: 'stack card' });
  const go = h('button', { class: 'btn go', onclick: () => {
    if (practice.running) return practice.stop();
    app.setRhythm({ bpm: ramp().from, ramp: { ...ramp(), on: true } });
    practice.songId = null;
    screen.draw();
    practice.start();
  } });
  let bar = 0;
  const active = () => practice.running && ramp().on;
  function draw() {
    const list = stairs(ramp().from, ramp()), on = active(), at = on ? Math.max(0, list.indexOf(r().bpm)) : -1, { every } = ramp();
    const lo = Math.min(...list), hi = Math.max(...list), into = Math.max(0, bar) % every;
    chart.replaceChildren(...list.map((v, i) => h('i', { class: i === at ? 'at' : i < at ? 'done' : '', style: { height: `${22 + 78 * (hi === lo ? 1 : (v - lo) / (hi - lo))}%` } }, list.length <= 10 && h('span', {}, v))));
    const bars = on ? (list.length - at) * every - into : list.length * every;
    const seconds = list.slice(Math.max(0, at)).reduce((sum, v) => sum + every * r().beats * 60 / v, 0) - (on ? into * r().beats * 60 / r().bpm : 0);
    left.textContent = bars;
    mins.textContent = seconds < 60 ? '1분 안' : `${Math.round(seconds / 60)}분`;
    info.textContent = !on ? `${list.length}계단: ${list[0]} → ${list.at(-1)} BPM` : at + 1 < list.length ? `${every - into}마디 뒤에 ${list[at + 1]} BPM` : `마지막 계단이야. ${every - into}마디 남았어!`;
    setup.hidden = on;
    if (go.dataset.on !== String(practice.running)) { go.dataset.on = String(practice.running); go.replaceChildren(icon(practice.running ? 'stop' : 'play', 26), practice.running ? '멈추기' : '프로그램 시작'); if (!practice.running) { screen.stop(); bar = 0; } }
  }
  const patch = p => { app.setRhythm({ ramp: { ...ramp(), ...p } }); draw(); };
  setup.append(
    stepper('처음', ramp().from, { min: BPM_MIN, max: BPM_MAX, step: 5, unit: ' BPM', onchange: from => patch({ from }) }),
    stepper('목표', ramp().target, { min: BPM_MIN, max: BPM_MAX, step: 5, unit: ' BPM', onchange: target => patch({ target }) }),
    stepper('한 계단', ramp().step, { min: 1, max: 20, unit: ' BPM', onchange: step => patch({ step }) }),
    stepper('몇 마디마다', ramp().every, { min: 1, max: 32, unit: '마디', onchange: every => patch({ every }) }),
    toggle('목표까지 치면 끝내기', ramp().end, end => patch({ end })),
    h('p', { class: 'hint' }, '목표가 처음보다 느리면 점점 느려져.'));
  screen.draw(); draw();
  app.live = { tick: draw, redraw: () => { screen.draw(); draw(); }, bpm() {
    screen.drawBpm(); draw();
    chart.animate([{ filter: 'brightness(1.9)' }, { filter: 'none' }], { duration: 450 }); // 빠르기가 바뀐 순간을 알린다
  }, beat(ev) { screen.beat(ev); if (!ev.sub && ev.poly === undefined && !ev.beat) { bar = ev.bar; draw(); } } };
  return { screen: screen.el, rest: [h('section', { class: 'card' }, chart, info, h('div', { class: 'counts' }, h('span', {}, left, ' 마디 남음'), h('span', {}, mins, ' 남음'))), go, setup] };
}
