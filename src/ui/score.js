// pattern.js가 읽은 악보를 인쇄 악보처럼 그린다. 오선 한 칸이 10, 맨 윗줄이 y=0.
import { h, s } from './dom.js';
import { GLYPHS } from '../glyphs.js';

const HEAD = 11.8, STEM = 5.4;
const g = (name, x, y, { center = false, k = 1, cls } = {}) => {
  const [d, a, b] = GLYPHS[name];
  return s('path', { d, class: cls, transform: `translate(${(x - (center ? (a + b) / 2 * k : 0)).toFixed(2)} ${y.toFixed(2)})${k === 1 ? '' : ` scale(${k})`}` });
};
const line = (x1, y1, x2, y2, w = 1.2) => s('path', { d: `M${x1.toFixed(2)} ${y1.toFixed(2)}L${x2.toFixed(2)} ${y2.toFixed(2)}`, 'stroke-width': w, class: 'ln' });
const beamBox = (x1, x2, y) => s('rect', { x: x1.toFixed(2), y: (y - 2.5).toFixed(2), width: (x2 - x1).toFixed(2), height: 5 });
const beamsOf = n => Math.max(0, Math.log2(n.base) - 2);
const runs = (list, key) => list.reduce((out, x) => { const k = key(x), last = out.at(-1); if (last && last.k === k && k !== null) last.items.push(x); else out.push({ k, items: [x] }); return out; }, []);

/** 음표 사이 간격: 길수록 넓지만 비례하지는 않는다. 앞꾸밈음 자리도 남긴다. */
function spacing(bar) {
  const all = bar.voices.flatMap(v => v.notes);
  const spots = [...new Set([0, ...all.map(n => n.at)])].sort((a, b) => a - b);
  const pre = at => Math.max(0, ...all.filter(n => n.at === at).map(n => (n.grace?.length ?? 0) * 8 + (n.heads?.some(x => x.art === 'ghost') ? 3 : 0)));
  let x = pre(spots[0]);
  const at = new Map([[spots[0], x]]);
  spots.forEach((t, i) => {
    const next = spots[i + 1] ?? bar.ticks;
    x += 16.5 * Math.max(0.94, ((next - t) / 210) ** 0.62) + (spots[i + 1] === undefined ? 0 : pre(next));
    if (spots[i + 1] !== undefined) at.set(next, x);
  });
  return { at, width: x };
}

function drawVoice(v, X, out, { single, both, sticking }) {
  const up = v.dir === 'up';
  for (const { items } of runs(v.notes, n => n.beam)) {
    const real = items.filter(n => !n.rest);
    const tails = real.filter(n => beamsOf(n) > 0), beamed = tails.length > 1;
    const ends = real.flatMap(n => n.heads.map(q => q.y));
    const beamY = up ? Math.min(...ends) - 32 : Math.max(...ends) + 28;
    const tip = n => (beamed && beamsOf(n) ? beamY : up ? Math.min(...n.heads.map(q => q.y)) - 31 : Math.max(...n.heads.map(q => q.y)) + 28);
    for (const n of items) {
      const x = X(n.at), el = s('g', { class: 'n' });
      out.notes.set(n.id, el);
      out.svg.append(el);
      if (n.rest) {
        const y = !up ? 38 : single ? 15 : both ? 10 : 20;
        el.append(g(`rest${n.base}`, x, n.base === 1 ? y - 10 : y, { center: true }));
        if (n.dot) el.append(g('dot', x + 9, y - 5));
        continue;
      }
      const sx = up ? x + STEM : x - STEM, end = tip(n), ys = n.heads.map(q => q.y);
      for (const q of n.heads) {
        if (q.y <= -10) el.append(line(x - 9, -10, x + 9, -10, 1.4)); // 덧줄
        el.append(g(q.glyph, x, q.y, { center: true }));
        if (q.art === 'ghost') el.append(g('parenL', x - HEAD / 2 - 4.6, q.y), g('parenR', x + HEAD / 2 + 1.8, q.y));
        if (q.art === 'rimshot') el.append(line(x - 8, q.y + 6, x + 8, q.y - 6, 1.6));
        if (n.dot) el.append(g('dot', x + 8, q.y % 10 ? q.y : q.y - 5));
      }
      if (n.base > 1) el.append(line(sx, up ? Math.max(...ys) - 1 : Math.min(...ys) + 1, sx, end));
      if (!beamed && beamsOf(n)) el.append(g(`flag${n.base}${up ? 'up' : 'dn'}`, sx - 0.6, end));
      const mid = n.base === 2 || !beamsOf(n) ? end + 15 : end + 6 + beamsOf(n) * 7;
      if (n.roll) el.append(g(`trem${Math.max(1, 3 - beamsOf(n))}`, sx, mid));
      if (n.buzz) el.append(g('buzz', sx, mid));
      if (n.grace?.length) { // 앞꾸밈음: 플램은 빗금 꼬리 하나, 드래그는 두 줄 묶음
        const y = ys[0], k = 0.62, xs = n.grace.map((_, i) => x - HEAD / 2 - 8.5 * (n.grace.length - i) + 1);
        for (const gx of xs) el.append(g('head', gx, y, { center: true, k }), line(gx + 3.3, y - 0.5, gx + 3.3, y - 19, 0.9));
        if (xs.length === 1) el.append(g('flag8up', xs[0] + 2.9, y - 19, { k: 0.55 }), line(xs[0] - 1.5, y - 8, xs[0] + 9, y - 16, 0.9));
        else el.append(line(xs[0] + 2.9, y - 18, xs[1] + 3.7, y - 18, 2.6), line(xs[0] + 2.9, y - 13.8, xs[1] + 3.7, y - 13.8, 2.6));
        el.append(s('path', { d: `M${xs[0]} ${y + 6}Q${(xs[0] + x) / 2} ${y + 12} ${x - 1} ${y + 7}`, class: 'ln', 'stroke-width': 1 }));
      }
      let mark = up ? end - 7 : end + 9;
      const open = n.heads.find(q => q.art === 'open' || q.art === 'half');
      if (open) { el.append(s('circle', { cx: x, cy: mark, r: 3, class: 'ln', 'stroke-width': 1.3 })); if (open.art === 'half') el.append(line(x, mark - 5, x, mark + 5, 1.2)); mark -= 10; }
      if (n.accent) el.append(g('accent', x, mark + 2, { center: true }));
      n.high = mark;
      if (sticking && n.hand) {
        const word = (t, tx, small) => s('text', { x: tx.toFixed(1), y: out.stickY, class: small ? 'st small' : 'st' }, t);
        (n.grace ?? []).forEach((t, i) => el.append(word(t.toLowerCase(), x - HEAD / 2 - 8.5 * (n.grace.length - i) + 1, true)));
        el.append(word(n.hand, x));
      }
    }
    if (beamed) {
      const px = n => X(n.at) + (up ? STEM : -STEM), dir = up ? 1 : -1;
      out.svg.append(beamBox(px(tails[0]) - 0.6, px(tails.at(-1)) + 0.6, beamY));
      for (let level = 2; level <= 3; level++) tails.forEach((n, i) => {
        if (beamsOf(n) < level) return;
        const y = beamY + dir * 7 * (level - 1), next = tails[i + 1], prev = tails[i - 1];
        if (next && beamsOf(next) >= level) out.svg.append(beamBox(px(n) - 0.6, px(next) + 0.6, y));
        else if (!prev || beamsOf(prev) < level) out.svg.append(next && (i === 0 || n.at % (n.ticks * 2) === 0) ? beamBox(px(n) - 0.6, px(n) + 7, y) : beamBox(px(n) - 7, px(n) + 0.6, y));
      });
    }
    for (const { k, items: run } of runs(items, n => n.tup ?? null)) { // 잇단음표 숫자
      if (!k) continue;
      const total = run.reduce((a, n) => a + n.ticks, 0), smallest = Math.min(...run.map(n => n.ticks));
      const count = k === 't' ? (total === 840 && smallest === 140 ? 6 : 3) : k === 'q' ? 5 : 7;
      const notes = run.filter(n => !n.rest), cx = (X(run[0].at) + X(run.at(-1).at)) / 2 + (up ? 3 : -3);
      const high = up ? Math.min(...notes.map(n => n.high ?? 0), beamed ? beamY - 7 : 99) - (notes.some(n => n.accent) ? 9 : 0) : beamY + 14;
      out.svg.append(g(`n${count}`, cx, high + 3, { center: true, k: 0.8 }));
      if (!beamed || run.some(n => n.rest) || tails.length < notes.length) {
        const a = X(run[0].at) - 5, b = X(run.at(-1).at) + 8, y = high - 2, d = up ? 5 : -5;
        out.svg.append(line(a, y, cx - 8, y, 1), line(a, y, a, y + d, 1), line(cx + 8, y, b, y, 1), line(b, y, b, y + d, 1));
      }
    }
  }
}

/**
 * 악보 한 벌. 마디마다 한 줄씩 그린다(휴대폰 너비에 맞춤).
 * bare: 오선 없이 음표만(아이콘). first: 앞의 몇 마디만.
 */
export function drawScore(score, { bare = false, first = Infinity, sticking = true, repeat = true, label } = {}) {
  const bars = score.bars.slice(0, first), single = score.single, notes = new Map(), rows = [];
  const plans = bars.map(spacing), headW = bare ? 4 : 0;
  const lead = i => (bare ? headW : i === 0 ? (single ? 44 : 54) : 14);
  const need = Math.max(...plans.map((p, i) => lead(i) + p.width + 14));
  const W = bare ? need : Math.max(330, need);
  const low = bars.some(b => b.voices.some(v => v.dir === 'down' && v.notes.length));
  const withSticks = sticking && bars.some(b => b.voices.some(v => v.notes.some(n => n.hand)));
  bars.forEach((bar, i) => {
    const [y0, y1] = bare ? [-28, 28] : single ? [-50, withSticks ? 48 : 34] : [-62, low ? 82 : withSticks ? 66 : 52];
    const extra = !single && low && withSticks ? 14 : 0;
    const svg = s('svg', { viewBox: `0 ${y0} ${W.toFixed(1)} ${y1 - y0 + extra}`, class: 'score' });
    const plan = plans[i], k = Math.min(1.9, (W - lead(i) - 12) / plan.width), X = t => lead(i) + 7 + plan.at.get(t) * k;
    if (!bare) {
      for (const y of single ? [15] : [0, 10, 20, 30, 40]) svg.append(line(0.5, y, W - 0.5, y, 0.9));
      const [top, bottom] = single ? [0, 30] : [0, 40];
      if (i === 0) {
        svg.append(g('clef', 5, (top + bottom) / 2, { k: single ? 0.7 : 1 }));
        const { num, den } = bar.meter, digits = (n, y) => [...String(n)].forEach((c, j, a) => svg.append(g(`t${c}`, (single ? 31 : 40) + (j - (a.length - 1) / 2) * 12, y, { center: true, k: single ? 0.75 : 1 })));
        digits(num, single ? 7 : 10); digits(den, single ? 23 : 30);
      } else svg.append(line(0.5, top, 0.5, bottom, 1));
      if (i === bars.length - 1 && bars.length === score.bars.length) {
        svg.append(line(W - 7, top, W - 7, bottom, 1.2), s('rect', { x: W - 4.5, y: top - 0.5, width: 4.5, height: bottom - top + 1 }));
        if (repeat) for (const y of single ? [8, 22] : [15, 25]) svg.append(s('circle', { cx: W - 12, cy: y, r: 2 }));
      } else svg.append(line(W - 0.7, top, W - 0.7, bottom, 1.2));
      if (bar.dyn) svg.append(g(bar.dyn, lead(i) + 4, single ? 44 : low ? 76 : 60, { k: 0.9 }));
    }
    const out = { svg, notes, stickY: single ? 43 : low ? 92 : 62 };
    const both = low && bar.voices[1].notes.length > 0;
    for (const v of bar.voices) if (v.notes.length) drawVoice(v, X, out, { single, both, sticking });
    rows.push(svg);
  });
  const el = bare ? rows[0] : h('div', { class: 'paper', role: 'img', 'aria-label': label ?? '악보' }, rows);
  if (bare) el.setAttribute('aria-hidden', 'true');
  let last = null;
  return { el, notes, mark(id) { // 지금 울리는 음
    const next = notes.get(id);
    if (next === last) return;
    last?.classList.remove('now');
    next?.classList.add('now');
    last = next;
    if (next && rows.length > 2) { const r = next.ownerSVGElement, box = r.getBoundingClientRect(); if (box.bottom > innerHeight - 90 || box.top < 60) r.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
  }, clear() { last?.classList.remove('now'); last = null; } };
}
