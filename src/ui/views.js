// 색으로 보기: 멀리서도 보이게 박을 화면 가득 색으로 보여 준다. 가로로 돌려도 된다.
import { h, icon } from './dom.js';

export function colorView(app) {
  const { practice } = app, cols = h('div', { class: 'metro-cols' }), bpm = h('b'), go = h('button', { class: 'btn go', onclick: () => practice.toggle() });
  const box = h('dialog', { class: 'stage-view metro-color', 'aria-label': '색으로 보기' }, cols,
    h('div', { class: 'metro-foot' }, h('span', {}, bpm, ' BPM'), go, h('button', { class: 'iconbtn', 'aria-label': '닫기', onclick: () => box.close() }, icon('close'))));
  const tick = () => {
    const on = practice.running;
    if (go.dataset.on === String(on)) return;
    go.dataset.on = String(on); go.setAttribute('aria-label', on ? '정지' : '시작'); go.replaceChildren(icon(on ? 'stop' : 'play', 30));
    if (!on) for (const c of cols.children) c.classList.remove('on', 'mute');
  };
  const redraw = () => { bpm.textContent = app.state.rhythm.bpm; if (cols.children.length !== app.state.rhythm.accents.length) cols.replaceChildren(...app.state.rhythm.accents.map(lv => h('i', { 'data-level': lv }))); tick(); };
  box.addEventListener('close', () => {
    app.overlay = null;
    for (const id of ['flash', 'toast']) { const el = document.getElementById(id); if (box.contains(el)) document.body.append(el); }
    box.remove(); app.render();
  });
  app.overlay = { redraw, tick, beat(ev) {
    if (ev.sub || ev.poly !== undefined) return;
    [...cols.children].forEach((c, i) => { c.classList.toggle('on', i === ev.beat); c.classList.toggle('mute', ev.silent); });
  } };
  redraw();
  document.body.append(box);
  box.showModal();
}
