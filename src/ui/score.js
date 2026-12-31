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
  const spots = [...new Set([0, ...all.map(n => n.at), ...(bar.spots ?? [])])].sort((a, b) => a - b);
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
    const ends = real.length ? real.flatMap(n => n.heads.map(q => q.y)) : [up ? 10 : 30];
    const beamY = up ? Math.min(...ends) - 32 : Math.max(...ends) + 28;
    const tip = n => (beamed && beamsOf(n) ? beamY : n.base === 1 ? Math.min(...n.heads.map(q => q.y)) - 12 : up ? Math.min(...n.heads.map(q => q.y)) - 31 : Math.max(...n.heads.map(q => q.y)) + 28);
    for (const n of items) {
      const x = X(n.at), el = s('g', { class: 'n' });
      out.notes.set(n.id, el);
      out.svg.append(el);
      if (n.rest) {
        const y = !up ? (n.base > 2 ? 38 : 40) : single ? 15 : both ? 10 : 20;
        el.append(g(`rest${n.base}`, n.full ? X.mid : x, n.base === 1 && !single ? y - 10 : y, { center: true })); // 온쉼표는 줄에 매달리고, 온마디면 가운데에 온다
        if (n.dot) el.append(g('dot', x + 9, y - 5));
        continue;
      }
      const sx = n.base === 1 ? x : up ? x + STEM : x - STEM, end = tip(n), ys = n.heads.map(q => q.y), side = n.base === 1 ? 8.6 : HEAD / 2;
      for (const q of n.heads) {
        if (q.y <= -10) el.append(line(x - 9, -10, x + 9, -10, 1.4)); // 덧줄
        el.append(g(q.glyph, x, q.y, { center: true }));
        if (q.art === 'ghost') el.append(g('parenL', x - side - 4.6, q.y), g('parenR', x + side + 1.8, q.y));
        if (q.art === 'rimshot') el.append(line(x - 8, q.y + 6, x + 8, q.y - 6, 1.6));
        if (n.dot) el.append(g('dot', x + side + 2.1, q.y % 10 ? q.y : q.y - 5));
      }
      if (n.base > 1) el.append(line(sx, up ? Math.max(...ys) - 1 : Math.min(...ys) + 1, sx, end));
      if (!beamed && beamsOf(n)) el.append(g(`flag${n.base}${up ? 'up' : 'dn'}`, sx - 0.6, end));
      const mid = n.base === 1 ? end - 2 : n.base === 2 || !beamsOf(n) ? end + 15 : end + 6 + beamsOf(n) * 7;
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
    for (const { k, items: run } of runs(items, n => (n.tup ? n.trip ?? n.tup : null))) { // 잇단음표 숫자
      if (k === null) continue;
      const total = run.reduce((a, n) => a + n.ticks, 0), smallest = Math.min(...run.map(n => n.ticks));
      const tup = run[0].tup, count = tup === 't' ? (total === 840 && smallest === 140 ? 6 : 3) : tup === 'q' ? 5 : 7;
      const notes = run.filter(n => !n.rest), cx = (X(run[0].at) + X(run.at(-1).at)) / 2 + (up ? 3 : -3);
      const high = !notes.length ? (up ? -14 : 62) : up ? Math.min(...notes.map(n => n.high ?? 0), beamed ? beamY - 7 : 99) - (notes.some(n => n.accent) ? 9 : 0) : beamY + 14;
      out.svg.append(g(`n${count}`, cx, high + 3, { center: true, k: 0.8 }));
      if (!beamed || run.some(n => n.rest) || tails.length < notes.length) {
        const a = X(run[0].at) - 5, b = X(run.at(-1).at) + 8, y = high - 2, d = up ? 5 : -5;
        out.svg.append(line(a, y, cx - 8, y, 1), line(a, y, a, y + d, 1), line(cx + 8, y, b, y, 1), line(b, y, b, y + d, 1));
      }
    }
  }
}

/** 줄 맨 앞의 음자리표와 박자표 */
function opening(svg, { num, den }, single) {
  const [top, bottom] = single ? [0, 30] : [0, 40];
  svg.append(g('clef', 5, (top + bottom) / 2, { k: single ? 0.7 : 1 }));
  const digits = (n, y) => [...String(n)].forEach((c, j, a) => svg.append(g(`t${c}`, (single ? 31 : 40) + (j - (a.length - 1) / 2) * 12, y, { center: true, k: single ? 0.75 : 1 })));
  digits(num, single ? 7 : 10); digits(den, single ? 23 : 30);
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
      if (i === 0) opening(svg, bar.meter, single);
      else svg.append(line(0.5, top, 0.5, bottom, 1));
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
  return { el, notes, mark(id, follow = true) { // 지금 울리는 음
    const next = notes.get(id);
    if (next === last) return;
    last?.classList.remove('now');
    next?.classList.add('now');
    last = next;
    if (follow && next && rows.length > 2) { const r = next.ownerSVGElement, box = r.getBoundingClientRect(); if (box.bottom > innerHeight - 90 || box.top < 60) r.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
  }, clear() { last?.classList.remove('now'); last = null; } };
}

const TIGHT = 14.6; // 이웃한 음표 머리가 겹치지 않는 가장 좁은 간격
/** 마디의 음표 자리: 넉넉히 벌린 너비와, 줄일 수 있는 가장 좁은 비율 */
function planOf(bar) {
  const plan = spacing(bar), spots = [...plan.at, [bar.ticks, plan.width]], gaps = spots.slice(1).map(([, x], i) => x - spots[i][1]);
  return { ...plan, spots, min: Math.max(0.72, Math.min(1, TIGHT / Math.min(...gaps))) };
}
const between = (list, from, to, v) => { // 자리들 사이를 곧은 선으로 잇는다
  const i = Math.max(1, list.findIndex(p => p[from] >= v)), a = list[i - 1], b = list[i] ?? list.at(-1);
  return b[from] === a[from] ? a[to] : Math.max(list[0][to], a[to] + Math.min(1, (v - a[from]) / (b[from] - a[from])) * (b[to] - a[to]));
};

/**
 * 긴 악보. 들어가는 만큼 한 줄에 여러 마디를 놓고, 바뀐 줄만 다시 그린다.
 * draw(score, keys): keys[i]는 마디가 그대로면 같은 것. span(): 화면에서 악보가 보이는 위아래 자리(짚는 음을 따라 넘기는 데 쓴다)
 */
export function longScore({ width = 330, least = 0, numbers = true, label = '악보', span = () => [60, innerHeight - 90] }) {
  const el = h('div', { class: 'paper', role: 'group', 'aria-label': label });
  let rows = [], score = null, firsts = [], last = null, total = 0, plans = new WeakMap();
  const edge = b => (b.open ? 13 : 0), shut = b => (b.shut ? 12 : 0);

  function layout(keys) {
    const out = [];
    score.bars.forEach((bar, i) => {
      let plan = plans.get(keys[i]);
      if (!plan) plans.set(keys[i], plan = planOf(bar));
      const start = lead => ({ i, plan, lead: lead + edge(bar), pad: 12 + shut(bar) });
      const room = x => Math.max(least, x.lead + x.pad + x.plan.width * x.plan.min), row = out.at(-1), next = start(9);
      if (row && row.used + room(next) <= width) { row.bars.push(next); row.used += room(next); }
      else { const x = start(i ? 14 : score.single ? 44 : 54); out.push({ bars: [x], used: room(x) }); }
    });
    return out;
  }

  function drawRow(row, keys, sticks) {
    const { single } = score, tail = row.bars.findIndex(x => x.i === total - 1), [up, down] = [0, 1].map(d => row.bars.flatMap(x => score.bars[x.i].voices[d]?.notes ?? []));
    const tall = up.some(n => n.tup || n.accent || n.heads?.some(q => q.art === 'open' || q.art === 'half')), deep = down.some(n => n.tup || n.heads?.some(q => q.y > 40)); // 기호가 없는 줄은 낮게 그려 한 화면에 더 들어간다
    const [y0, y1] = single ? [tall ? -50 : -36, sticks ? 48 : 34] : [tall ? -62 : -46, sticks ? 96 : deep ? 82 : 68], [top, bottom] = single ? [0, 30] : [0, 40];
    // 남는 너비는 마디마다 고르게 벌린다. 넘치면(32분음표로 꽉 찬 마디) 그 줄만 작아진다
    const fixed = row.bars.reduce((n, x) => n + x.lead + x.pad, 0), low = row.bars.reduce((n, x) => n + x.plan.width * x.plan.min, 0), high = row.bars.reduce((n, x) => n + x.plan.width * 1.9, 0);
    const W = Math.max(width, fixed + low), t = Math.min(1, (W - fixed - low) / (high - low)), slack = Math.max(0, W - fixed - high) / row.bars.length;
    const svg = s('svg', { viewBox: `0 ${y0} ${W.toFixed(1)} ${y1 - y0}`, class: 'score' });
    for (const y of single ? [15] : [0, 10, 20, 30, 40]) svg.append(line(0.5, y, W - 0.5, y, 0.9));
    const dots = x => (single ? [8, 22] : [15, 25]).map(y => s('circle', { cx: x.toFixed(1), cy: y, r: 2 })), thick = x => s('rect', { x: x.toFixed(1), y: top - 0.5, width: 4, height: bottom - top + 1 });
    let x0 = 0;
    const views = row.bars.map(({ i, plan, lead, pad }, j) => {
      const bar = score.bars[i], k = plan.min + t * (1.9 - plan.min), x1 = j === row.bars.length - 1 ? W : x0 + lead + pad + plan.width * k + slack, from = x0 + lead + 3, wide = x1 - from - pad + 5;
      const spots = plan.spots.map(([at, x]) => [at, from + x * wide / plan.width]), X = at => between(spots, 0, 1, at);
      X.mid = (x0 + lead + x1 - pad) / 2;
      if (i === 0) opening(svg, bar.meter, single);
      if (!j) { if (i) svg.append(line(0.5, top, 0.5, bottom, 1)); if (numbers && i) svg.append(s('text', { x: 1, y: top - 15, class: 'bar-no' }, i + 1)); }
      const start = x0 + (j ? 0 : i ? 0.5 : lead - 13);
      if (bar.open) svg.append(thick(start), line(start + 6.5, top, start + 6.5, bottom, 1.2), ...dots(start + 11));
      if (bar.shut || j === tail) svg.append(line(x1 - 7, top, x1 - 7, bottom, 1.2), thick(x1 - 4.2)); else svg.append(line(x1 - 0.6, top, x1 - 0.6, bottom, 1.2));
      if (bar.shut) svg.append(...dots(x1 - 12));
      const notes = new Map(), out = { svg, notes, stickY: single ? 43 : 92 }, both = !single && bar.voices[1].notes.length > 0 && bar.voices[0].notes.length > 0;
      for (const v of bar.voices) if (v.notes.length) drawVoice(v, X, out, { single, both, sticking: true });
      const view = { i, x0, x1, X, spots, notes, base: firsts[i] };
      x0 = x1;
      return view;
    });
    return { el: svg, views, W, y0, height: y1 - y0, keys: row.bars.map(x => keys[x.i]), from: row.bars[0].i, tail, sticks };
  }

  const viewOf = i => { for (const r of rows) for (const v of r.views) if (v.i === i) return { row: r, view: v }; return null; };
  return {
    el, viewOf, get rows() { return rows; },
    draw(next, keys, count = next.bars.length) { // count: 뒤에 덧보이는 빈 마디를 뺀 진짜 마디 수
      score = next; total = count;
      let n = 0;
      firsts = score.bars.map(b => { const f = n; for (const v of b.voices) n += v.notes.length; return f; });
      const sticks = score.bars.some(b => b.voices.some(v => v.notes.some(x => x.hand)));
      const old = new Map(rows.map(r => [r.from, r]));
      rows = layout(keys).map(row => {
        const was = old.get(row.bars[0].i), tail = row.bars.findIndex(x => x.i === total - 1);
        return was && was.sticks === sticks && was.tail === tail && was.keys.length === row.bars.length && was.keys.every((k, i) => k === keys[row.bars[i].i]) ? was : drawRow(row, keys, sticks);
      });
      last = null;
      const keep = new Set(rows.map(r => r.el));
      for (const x of [...el.children]) if (!keep.has(x)) x.remove();
      rows.forEach((r, i) => { if (el.children[i] !== r.el) el.insertBefore(r.el, el.children[i] ?? null); });
    },
    /** 화면의 한 점이 어느 마디의 어느 때, 어느 높이인지 */
    place(cx, cy) {
      const row = rows.find(r => cy < r.el.getBoundingClientRect().bottom) ?? rows.at(-1), box = row.el.getBoundingClientRect(), k = row.W / box.width, x = (cx - box.left) * k;
      const view = row.views.find(v => x < v.x1) ?? row.views.at(-1);
      return { bar: view.i, at: between(view.spots, 1, 0, x), y: row.y0 + (cy - box.top) * k, row, view };
    },
    show(i, block = 'nearest') {
      const found = viewOf(i);
      if (!found) return;
      const box = found.row.el.getBoundingClientRect(), [top, bottom] = span(), move = box.top < top ? box.top - top : box.bottom > bottom ? (block === 'follow' ? box.top - top : box.bottom - bottom) : 0;
      if (move) scrollBy({ top: move, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    },
    mark(id, follow = true) {
      const i = firsts.findLastIndex((f, j) => f <= id && (firsts[j + 1] ?? Infinity) > id), found = viewOf(i), note = found?.view.notes.get(id - firsts[i] + found.view.base);
      if (note === last) return;
      last?.classList.remove('now');
      note?.classList.add('now');
      last = note;
      if (note && follow) this.show(i, 'follow');
    },
    clear() { last?.classList.remove('now'); last = null; },
  };
}
