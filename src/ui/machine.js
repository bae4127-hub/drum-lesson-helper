// 드럼머신: 실제로 치는 것이 아니라, 악보를 내 드럼의 소리로 연주하는 기계. 줄마다 그 소리를 내는 내 악기가 놓인다.
import { h, s, calm } from './dom.js';
import { soundOf } from './stage.js';
import { noSound } from './editor.js';
import { product, kindName, shopPhoto, PART_OF } from '../gear.js';
import { partsOf, pagesOf, cellsOf, tried, keyOf } from '../steps.js';
import { placeText } from '../notate.js';
import { unlock, now, stroke } from '../audio.js';
import * as S from '../store.js';

const kindOf = part => (part === 'pedal' ? 'hihat' : Object.keys(PART_OF).find(k => PART_OF[k] === part));
/** 아직 내 것이 없는 악기는 사진 대신 선으로 그린다. */
const drum = (w, y, d) => `M${12 - w} ${y}a${w} 2.6 0 1 0 ${2 * w} 0a${w} 2.6 0 1 0 ${-2 * w} 0v${d}c0 1.5 ${(w * .9).toFixed(1)} 2.6 ${w} 2.6s${w}-1.1 ${w}-2.6v${-d}`, dish = w => `M${12 - w} 12a${w} 3 0 1 0 ${2 * w} 0a${w} 3 0 1 0 ${-2 * w} 0M10 10.6c.4-1.5 3.6-1.5 4 0`;
const SHAPE = { snare: drum(9, 9, 6.5), tom: drum(7.5, 8, 9), floor: drum(7, 6, 13), kick: 'M12 3.500a8.500 8.500 0 1 0 0 17 8.500 8.500 0 0 0 0-17zM12 6a6 6 0 1 0 0 12 6 6 0 0 0 0-12zM6 18.500l-2 2.500M18 18.500l2 2.500', hihat: 'M3 10.500a9 2.400 0 0 0 18 0 9 2.400 0 0 0-18 0M3 13.500c0 1.300 4 2.400 9 2.400s9-1.100 9-2.400M12 4v4', crash: dish(9), ride: dish(10), splash: dish(6), china: dish(9), cowbell: 'M8 6h8l2 12H6zM9 6V4h6v2' };

/**
 * base: 칠 악보. keep: 화면을 다시 그려도 남는 것 { flips 바꿔 본 칸, muted, chosen, page }. edit: 칸을 바꿔 볼 수 있다. source(): 지금 소리를 내는 Runner.
 * → { el, score(바꿔 본 악보), light(ev) 난 소리, count(글자) 예비 박, through(play) 끈 악기를 거른다, draw() 연주가 시작되거나 멎었을 때, away() 화면 밖인가 }
 */
export function machine(app, base, keep, { edit = true, source }) {
  const { state } = app, parts = partsOf(base), solo = parts.length < 2, pages = pagesOf(base, solo), flips = keep.flips ??= new Set(), muted = keep.muted ??= new Set();
  let score = tried(base, flips), shown = [], looping = false;
  keep.chosen ??= parts.includes('snare') ? 'snare' : parts[0];

  const lanes = parts.map(part => {
    const kind = kindOf(part), g = S.gearOf(state, S.kindOnStage(state, kind)[0]?.uid), p = product(g?.id), none = () => s('svg', { viewBox: '0 0 24 24', class: 'icon', 'aria-hidden': 'true' }, s('path', { d: SHAPE[kind] }));
    const pic = !p || p.made ? none() : h('img', { src: shopPhoto(p, g.finish), alt: '', draggable: 'false', onerror: e => e.target.replaceWith(none()) });
    const name = `${kindName(kind)}${part === 'pedal' ? ' (발)' : ''}`;
    return { part, name, title: p ? [p.brand, p.name].join(' ') : name, el: h('button', { class: 'machine-pic', 'aria-label': `${name} 치기`, onclick: () => { choose(part); hit(part, part === 'snare' ? .85 : .8); } }, h('i'), pic) };
  });
  const lane = part => lanes.find(x => x.part === part);
  const hit = (part, force) => unlock().then(() => { stroke({ part, art: 'tap', force, tone: soundOf(state, part) }); flash(part); }).catch(noSound);

  // ── 이름과 끄기 ──
  const title = h('span', { class: 'machine-title' }), mute = h('button', { onclick: () => { if (!muted.delete(keep.chosen)) muted.add(keep.chosen); mark(); } }, '음소거');
  const undo = h('button', { onclick: () => { flips.clear(); change(); } }, '원래대로');
  const choose = part => { keep.chosen = part; mark(); };
  function mark() {
    const { name, title: text } = lane(keep.chosen);
    title.textContent = text; mute.setAttribute('aria-pressed', String(muted.has(keep.chosen))); mute.setAttribute('aria-label', `${name} 음소거`);
    undo.hidden = !flips.size;
    for (const x of lanes) x.el.classList.toggle('on', x.part === keep.chosen && !solo);
    for (const [i, x] of lanes.entries()) for (const el of [x.el, ...shown.map(r => r.lanes[i].el)]) el.classList.toggle('off', muted.has(x.part));
  }

  // ── 칸 ──
  const view = h('div', { class: 'machine-view' }), count = h('span', { class: 'machine-count', 'aria-hidden': 'true' });
  const text = x => { const bar = base.bars.findLast(b => b.start <= x.at); return `${base.bars.length > 1 ? `${base.bars.indexOf(bar) + 1}마디 ` : ''}${placeText(x.at - bar.start, bar.meter)}`; };
  function cellOf(x, row, part) {
    const props = { class: `machine-cell${x.head ? ' head' : ''}`, style: { 'flex-grow': x.len } };
    const el = edit ? h('button', { ...props, 'aria-label': `${lane(part).name} ${text(x)}`, onclick: () => flip(part, x.at) }) : h('span', props);
    fillCell(el, x, row);
    return { ...x, el };
  }
  function fillCell(el, { len, at, hit: on, grace }, row, by = on?.hand && !['kick', 'pedal'].includes(on.part)) { // by: 어느 손인지 적는다
    if (edit) el.setAttribute('aria-pressed', String(Boolean(on)));
    const tail = on?.until && Math.min(on.until, row.at + row.len - at) / len; // 열린 하이햇이 울리는 동안
    el.replaceChildren(...(on ? [h('i', { class: `machine-hit ${on.art}${grace ? ' grace' : ''}${by ? ' hand' : ''}`, style: { '--f': Math.min(1, on.force).toFixed(2), ...(tail && { '--tail': tail.toFixed(3) }) } }, by ? h('b', {}, on.hand) : '')] : []));
  }
  const kept = [];
  const pageOf = n => (kept[n] ??= (() => {
    const rows = pages[n].map(row => {
      const head = h('i', { class: 'machine-now', hidden: true }), list = parts.map(part => { const cells = cellsOf(score, row, part).map(x => cellOf(x, row, part)); return { part, cells, el: h('div', { class: 'machine-lane' }, cells.map(c => c.el)) }; });
      return { ...row, head, lanes: list, el: h('div', { class: 'machine-row', style: { width: `${100 * row.len / Math.max(...pages[n].map(r => r.len))}%` } }, h('div', { class: 'machine-beats', 'aria-hidden': 'true' }, row.beats.map(b => h('span', { style: { 'flex-grow': b.len } }, b.no))), list.map(x => x.el), head) };
    });
    return { rows, el: h('div', { class: 'machine-page' }, rows.map(r => r.el)) };
  })());
  const tabs = pages.length > 1 && h('div', { class: 'machine-bars', role: 'group', 'aria-label': '마디' }, pages.map((rows, i) => { const [a, b] = [rows[0].beats[0].bar + 1, rows.at(-1).beats[0].bar + 1]; return h('button', { 'aria-label': a === b ? `${a}마디` : `${a}~${b}마디`, onclick: () => show(i) }, a === b ? a : `${a}–${b}`); }));
  function show(n) {
    const next = pageOf(keep.page = n);
    shown = next.rows; view.replaceChildren(next.el); mark();
    if (!tabs) return;
    [...tabs.children].forEach((b, i) => b.setAttribute('aria-current', String(i === n)));
    const b = tabs.children[n]; if (tabs.scrollWidth > tabs.clientWidth) tabs.scrollLeft = b.offsetLeft - (tabs.clientWidth - b.offsetWidth) / 2;
  }
  /** 칸 하나를 켜고 끈다. 멈춰 있을 때 켜면 그 소리를 들려준다. 치는 중이면 이번 마디부터 바뀐다. */
  function flip(part, at) {
    const key = keyOf(part, at);
    if (!flips.delete(key)) flips.add(key);
    change();
    const on = score.hits.find(x => x.part === part && x.at === at && !x.early);
    if (on && !source()) hit(part, on.force);
  }
  function change() {
    score = tried(base, flips);
    for (const p of kept) p?.rows.forEach(row => row.lanes.forEach(({ part, cells }) => cellsOf(score, row, part).forEach((x, i) => { const c = cells[i], same = Boolean(c.hit) === Boolean(x.hit) && c.hit?.until === x.hit?.until; Object.assign(c, x); if (!same) fillCell(c.el, x, row); })));
    source()?.sequencer.setScore(score);
    mark();
  }

  // ── 연주 ──
  const soft = { duration: 320, easing: 'ease-out' };
  function flash(part, at) {
    const x = lane(part), [glow, pic] = x.el.children;
    glow.animate([{ opacity: 1 }, { opacity: 0 }], soft);
    if (!calm()) pic.animate([{ transform: 'scale(1.1)' }, { transform: 'none' }], { ...soft, duration: 200 });
    if (at === undefined) return;
    for (const row of shown) for (const c of row.lanes[parts.indexOf(part)].cells) if (c.at === at) c.el.firstElementChild?.animate([{ backgroundColor: 'var(--gold)', borderColor: 'var(--gold)', color: 'var(--on-gold)', offset: 0 }, { backgroundColor: 'var(--gold)', borderColor: 'var(--gold)', color: 'var(--on-gold)', offset: .4 }], soft);
  }
  /** 소리가 난 자리(틱). 예비 박에는 null */
  function place() {
    const run = source(), ev = run?.last;
    if (!ev || ev.counting) return null;
    const { spt } = run.sequencer;
    return Math.max(0, Math.min(score.ticks - 1, ev.at - ev.early / spt + (now() - ev.time) / spt));
  }
  function follow() {
    if (!source() || !el.isConnected) { looping = false; for (const r of shown) r.head.hidden = true; return; }
    const at = place();
    if (at === null) for (const r of shown) r.head.hidden = true;
    else {
      const n = pages.findIndex(rows => at < rows.at(-1).at + rows.at(-1).len);
      if (n !== keep.page) show(n);
      for (const r of shown) { const on = at >= r.at && at < r.at + r.len; r.head.hidden = !on; if (on) r.head.style.transform = `translateX(${(100 * (at - r.at) / r.len).toFixed(2)}%)`; }
    }
    requestAnimationFrame(follow);
  }

  const el = h('section', { class: `machine${solo ? ' solo' : ''}`, 'aria-label': '드럼머신', 'data-instant': true }, tabs, h('div', { class: 'machine-body' }, h('div', { class: 'machine-kit' }, lanes.map(x => x.el)), view, count), h('div', { class: 'machine-foot' }, title, undo, mute));
  show(keep.page ?? 0);
  return {
    el, get score() { return score; },
    light(ev) { if (!muted.has(ev.part)) flash(ev.part, ev.at); },
    count(n) { count.textContent = n; el.classList.toggle('counting', n !== ''); },
    through: play => (ev, out) => (ev.kind === 'hit' && muted.has(ev.part) ? undefined : play(ev, out)),
    draw() { if (!looping && source()) { looping = true; requestAnimationFrame(follow); } },
    away: () => el.getBoundingClientRect().bottom < innerHeight / 4,
  };
}
