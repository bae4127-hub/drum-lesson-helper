// 저절로 넘어가는 사진. 3초에 한 장씩, 다음 장이 지금 장을 덮으며 들어온다. 손가락으로도 넘긴다.
// 손이 닿아 있거나, 보이지 않거나, 창이나 다른 앱에 가려지거나, 움직임을 줄인 기기에서는 넘어가지 않는다.
import { h, s, calm } from './dom.js';

const EVERY = 3000, UNDER = 28; // 밑에 깔리는 장은 이만큼만(%) 움직인다
const seen = { id: null, stopped: false }; // 다른 화면에 다녀와도 보던 장에서 이어진다
const GLYPH = { on: 'M8 6v12M16 6v12', off: 'M9 6l9 6-9 6z' };

/** pages: [{ id, el(사진 img가 든 한 장), light }]. 사진의 주소는 img의 data-src에 두면 보일 때와 바로 앞에서만 불러온다 */
export function turning(pages, label) {
  const n = pages.length, marks = pages.map(() => h('i', {}, h('b'))), held = new Set(['away']);
  const stop = h('button', { class: 'turn-stop', onclick: () => { seen.stopped = !seen.stopped; start(); face(); } }), track = h('div', { class: 'turn-track' }, pages.map(p => p.el));
  const el = h('section', { class: 'om-cover om-turn', 'aria-roledescription': '넘어가는 사진', 'aria-label': label }, track, n > 1 && h('div', { class: 'turn-foot' }, h('span', { class: 'turn-marks', 'aria-hidden': 'true' }, marks), !calm() && stop, h('button', { class: 'sr', tabindex: -1, onclick: () => go(1) }, '다음 사진')));
  let at = Math.max(0, pages.findIndex(p => p.id === seen.id)), clock = null, moving = [], hand = null, dragged = false;
  const near = k => (at + k + n) % n, pic = i => pages[i].el.querySelector('img');
  const load = i => { const img = pic(i); if (!img.getAttribute('src')) img.src = img.dataset.src; return img.decode().catch(() => {}); };
  const face = () => { stop.setAttribute('aria-label', seen.stopped ? '자동 넘김' : '자동 넘김 정지'); stop.replaceChildren(s('svg', { viewBox: '0 0 24 24', width: 15, height: 15, class: seen.stopped ? 'icon solid' : 'icon', 'aria-hidden': 'true' }, s('path', { d: GLYPH[seen.stopped ? 'off' : 'on'] }))); };

  function settle() {
    moving = []; seen.id = pages[at].id;
    pages.forEach((p, i) => { p.el.inert = i !== at; p.el.style.visibility = i === at ? '' : 'hidden'; p.el.style.transform = ''; p.el.style.zIndex = ''; if (![at, near(1), near(-1)].includes(i)) pic(i).removeAttribute('src'); });
    el.classList.toggle('light', pages[at].light);
    load(at).then(() => load(near(1)));
  }
  /** 두 장이 겹친 모습. x는 오른쪽으로 끌린 정도(-1~1). 왼쪽으로 끌면 다음 장이 덮고, 오른쪽으로 끌면 지금 장이 비켜난다 */
  const shape = (x, step) => (step > 0 ? [[at, UNDER * x, 0], [near(1), 100 + 100 * x, 1]] : [[at, 100 * x, 1], [near(-1), -UNDER * (1 - x), 0]]);
  const put = (x, step) => { for (const [i, to, z] of shape(x, step)) { const { style } = pages[i].el; style.visibility = ''; style.zIndex = z; style.transform = `translateX(${to}%)`; } };
  function slide(from, to, step, ms) {
    put(from, step); const time = { duration: ms, easing: 'cubic-bezier(.3, .7, .15, 1)', fill: 'forwards' }, end = shape(to, step);
    return moving = shape(from, step).map(([i, x], k) => pages[i].el.animate([{ transform: `translateX(${x}%)` }, { transform: `translateX(${end[k][1]}%)` }], time));
  }
  const land = () => { for (const a of moving) a.cancel(); settle(); };
  /** step만큼 넘긴다. from은 이미 끌어 놓은 만큼 */
  async function go(step, from = 0) {
    const to = near(step); await load(to);
    if (!el.isConnected || to !== near(step) || (!from && (moving.length || hand))) return;
    if (calm()) { at = to; settle(); return start(); }
    el.classList.toggle('light', pages[to].light);
    const all = slide(from, -step, step, from ? 420 : 760); start(to);
    await Promise.all(all.map(a => a.finished)).catch(() => {});
    if (moving !== all) return;
    at = to; land();
  }
  /** 지금 장의 줄이 차오르는 3초. 다 차면 다음 장. 멈춰 두었으면 줄은 다 찬 채로 있다 */
  function start(i = at) {
    clock?.cancel(); clock = null;
    marks.forEach((m, k) => m.classList.toggle('on', k === i));
    if (n < 2 || calm() || seen.stopped) return;
    clock = marks[i].firstChild.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: EVERY, fill: 'both' });
    clock.onfinish = () => go(1);
    if (held.size) clock.pause();
  }
  function hold(why, on) { if (on) held.add(why); else held.delete(why); if (held.size) clock?.pause(); else if (clock?.playState === 'paused') clock.play(); }

  track.addEventListener('pointerdown', e => {
    dragged = false;
    if (n < 2 || e.button || hand || e.clientX < 20) return;
    if (moving.length) { at = pages.findIndex((_, i) => marks[i].classList.contains('on')); land(); }
    load(near(-1)); hold('hand', true); hand = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, dx: 0, on: false };
    for (const w of WAYS) addEventListener(...w);
  });
  const width = () => track.clientWidth, WAYS = [['pointermove', move], ['pointerup', up], ['pointercancel', up]];
  function move(e) {
    if (e.pointerId !== hand?.id) return;
    hand.dx = e.clientX - hand.x;
    if (!hand.on) { if (Math.abs(hand.dx) < 9 || Math.abs(e.clientY - hand.y) > Math.abs(hand.dx)) return; hand.on = dragged = true; hand.x += Math.sign(hand.dx) * 9; hand.dx = e.clientX - hand.x; }
    const x = Math.max(-1, Math.min(1, hand.dx / width())), step = x < 0 ? 1 : -1;
    if (step !== hand.step) { pages[near(-step)].el.style.visibility = 'hidden'; hand.step = step; }
    put(x, step);
  }
  function up(e) {
    if (e.pointerId !== hand?.id) return;
    const { on, dx, t, step } = hand; dragged ||= e.timeStamp - t > 500; // 대고 들여다본 것은 누른 것이 아니다
    const x = Math.max(-1, Math.min(1, dx / width())); hand = null;
    for (const w of WAYS) removeEventListener(...w);
    if (on && x) {
      const quick = Math.abs(dx) / Math.max(1, e.timeStamp - t) > .35;
      if (e.type === 'pointerup' && (Math.abs(x) > .3 || quick && Math.abs(dx) > 24)) go(step, x);
      else if (calm()) settle();
      else { const all = slide(x, 0, step, 320); Promise.all(all.map(a => a.finished)).then(() => { if (moving === all) land(); }).catch(() => {}); }
    }
    setTimeout(() => { dragged = false; }, 90); hold('hand', false);
    if (clock?.playState === 'finished' && !moving.length) start(); // 넘어가려던 때에 손이 닿았다면
  }
  track.addEventListener('click', e => { if (dragged) { e.preventDefault(); e.stopPropagation(); } }, true);
  track.addEventListener('dragstart', e => e.preventDefault());
  el.addEventListener('focusin', e => hold('focus', e.target.matches(':focus-visible'))); el.addEventListener('focusout', () => hold('focus', false));
  el.addEventListener('keydown', e => { const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (step && n > 1) { e.preventDefault(); land(); go(step).then(() => pages[at].el.querySelector('button').focus({ preventScroll: true })); } });

  /** 화면을 떠났으면 지켜보던 것을 모두 놓는다 */
  const here = run => (...a) => { if (el.isConnected) return run(...a); clock?.cancel(); sight.disconnect(); sheets.disconnect(); document.removeEventListener('visibilitychange', hide); };
  const sheets = new MutationObserver(here(() => hold('sheet', Boolean(document.querySelector('dialog[open]'))))), hide = here(() => hold('tab', document.hidden));
  const sight = new IntersectionObserver(here(([e]) => hold('away', e.intersectionRatio < .5)), { threshold: [0, .5] });
  sheets.observe(document.body, { childList: true }); document.addEventListener('visibilitychange', hide); sight.observe(el);
  face(); settle(); start();
  return el;
}
