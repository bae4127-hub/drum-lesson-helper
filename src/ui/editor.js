// 악보 편집기: 길이를 고르고, 오선이나 악기 이름을 눌러 적는다. 규칙은 notate.js에, 화면만 여기에 있다.
import { h, s, icon, toast, sheet } from './dom.js';
import { drawScore, longScore } from './score.js';
import { soundOf } from './stage.js';
import * as N from '../notate.js';
import { STAFF, strokes, meterOf, PatternSequencer } from '../pattern.js';
import { unlock, now, stroke, Runner } from '../audio.js';
import { beat, sound as tick } from '../clicks.js';
import { BPM_MIN, BPM_MAX } from '../sequencer.js';

export const noSound = () => toast('소리 켜기 실패. 인터넷 확인 필요');
/** 악보의 음과 박자 소리를 낸다. */
export const playNote = (app, drums = () => true) => (ev, out) => {
  if (ev.kind === 'hit') return drums() && stroke({ ...ev, tone: soundOf(app.state, ev.part) }, ev.time, out);
  const { sound, volume } = app.state.rhythm;
  (app.practice.item ? beat : tick)(app.state, out, sound, ev.time, ev.strong ? 3 : 2, volume * (drums() && !ev.counting ? 0.45 : 0.9)); // 들어 보기는 치는 것이 아니다
};
/** 기록하지 않고 들려준다. 끝나거나 멈추면 onend(끝까지 쳤는지)를 부른다. */
export async function playScore(app, score, { bpm, loops = 1, countIn = true, through = play => play, onnote, onend }) {
  if (app.practice.running) { toast('연습 진행 중'); return null; }
  app.stopPlayer();
  try { await unlock(); } catch { noSound(); return null; }
  let over = false;
  const end = done => { if (over) return; over = true; if (app.player === me) app.player = null; me.runner.stop(); onend?.(done); };
  const me = { stop: () => end(false), runner: new Runner(new PatternSequencer(score, { bpm, loops, countIn }, now() + 0.1), { play: through(playNote(app)), onEvent: ev => onnote?.(ev), onEnd: () => end(true) }) };
  app.player = me;
  return me;
}
/** 음표 하나를 바로 들려준다. */
function hear(app, ev, bpm) {
  const { hits, meter } = N.toScore({ kind: 'set', meter: '12/8', bars: [{ up: [{ ...ev, tup: null }], down: [] }] }), spt = 60 / bpm / meter.pulse, lead = hits.some(x => x.early) ? 0.1 : 0.01;
  unlock().then(() => { const t = now() + lead; for (const x of hits) stroke({ ...x, len: undefined, tone: soundOf(app.state, x.part) }, t + x.at * spt - x.early); }).catch(noSound);
}

/** 단추에 넣는 음표. 음표 하나짜리는 그 음표가 가운데 오게 자른다. */
const mini = text => { const { el } = drawScore(strokes(text), { bare: true }); if (text.split(' ').length < 3) el.setAttribute('viewBox', '-4 -28 30 56'); return el; };
const other = voice => (voice === 'up' ? 'down' : 'up'), LINES = Object.keys(STAFF), SHORT = { c: '크래시', h: '하이햇', r: '라이드', t: '스몰 톰', s: '스네어', f: '플로어 톰', k: '킥', p: '발 하이햇' };
const GHOST = N.blank();
export const tempo = (get, set) => {
  const big = h('b', { class: 'tempo-now' }, get()), nudge = (d, text) => h('button', { class: 'btn round', 'aria-label': `${Math.abs(d)} ${d < 0 ? '느리게' : '빠르게'}`, onclick: () => { set(Math.min(BPM_MAX, Math.max(BPM_MIN, get() + d))); big.textContent = get(); } }, text);
  return h('div', { class: 'tempo-set', role: 'group', 'aria-label': '빠르기' }, nudge(-5, '−'), h('span', {}, big, h('small', {}, 'BPM')), nudge(5, '+'));
};

/**
 * keep: 화면을 떠났다 와도 남는 것 { score, cur, v, past, next }. fixed: 마디 수가 정해져 있다(받아 적기). mine: 들을 악보가 둘인 화면에서 내 것을 부르는 이름.
 * bpm(), setBpm(n), onchange(score)
 */
export function editor(app, keep, { fixed = false, mine = '', bpm, setBpm, onchange = () => {} }) {
  keep.cur ??= { bar: 0, at: 0, voice: 'up' };
  keep.v ??= N.value(keep.score.kind === 'line' ? 4 : 8);
  keep.past ??= []; keep.next ??= [];
  const m = meterOf(keep.score.meter), set = keep.score.kind === 'set';
  const flat = matchMedia('(orientation: landscape) and (max-height: 520px)').matches; // 가로로 눕히면 낮은 줄에 여러 마디를 놓는다
  const paper = longScore({ width: Math.max(300, flat ? Math.min(innerWidth, 900) - 24 : (Math.min(innerWidth, 560) - 24) / 1.22), least: 260, label: '쓰는 악보', span: () => [document.querySelector('.compose .hero')?.getBoundingClientRect().bottom ?? 60, dock.getBoundingClientRect().top - 14] });
  const tip = h('div', { class: 'compose-tip', hidden: true }), said = h('p', { class: 'sr', role: 'status' }), dock = h('div', { class: 'compose-dock' });
  let sel = null, last = null, marks = false, press = null, playing = null, extras = [];
  const S0 = () => keep.score, count = () => S0().bars.length;
  const barAt = i => S0().bars[i] ?? GHOST;
  const evOf = r => (r && S0().bars[r.bar] ? N.noteAt(S0().bars[r.bar], r.voice, r.at) : null);
  /** 기호를 붙일 음: 고른 음, 방금 적은 음, 커서가 선 음 */
  const current = () => [sel, last, keep.cur, { ...keep.cur, voice: other(keep.cur.voice) }].find(r => evOf(r)?.heads) ?? null;

  // ── 고치기 ──
  function commit(next, cur) {
    if (next !== S0()) { keep.past.push({ score: S0(), cur: keep.cur }); if (keep.past.length > 300) keep.past.shift(); keep.next = []; keep.score = next; onchange(next); }
    if (cur) keep.cur = { ...keep.cur, ...cur };
    draw();
  }
  function step(from, to) {
    const back = keep[from].pop();
    if (!back) return;
    keep[to].push({ score: S0(), cur: keep.cur });
    Object.assign(keep, back);
    sel = last = null;
    onchange(S0());
    draw();
  }
  const after = (bar, end) => (end < m.bar ? { bar, at: end } : fixed && bar === count() - 1 ? { bar, at: m.bar } : { bar: bar + 1, at: 0 });
  const refuse = (r, again) => {
    if (r.bad) return toast('셋잇단은 박의 첫 자리에서만 가능');
    if (!r.over) return toast('마디 가득 참');
    const v = N.longest(r.over, r.tup);
    toast(`${r.tup ? '묶음' : '마디'}의 남은 자리: ${r.tup ? '셋잇단 하나' : N.spanText(r.over, m)}`, { label: `${N.valueName(v)}로`, run: () => again(v) });
  };
  function put(what, at = keep.cur, v = keep.v) {
    const r = N.put(S0(), at, what, v);
    if (!r.score) return refuse(r, x => put(what, at, x));
    const ev = N.noteAt(r.score.bars[at.bar], r.voice, at.at);
    last = { bar: at.bar, voice: r.voice, at: at.at, k: what.k }; sel = null;
    hear(app, { ...ev, heads: ev.heads.filter(q => q.k === what.k) }, bpm());
    say(at, `${SHORT[what.k]} ${N.valueName(ev)}`);
    commit(r.score, { voice: r.voice, ...after(at.bar, r.end) });
  }
  function rest(v = keep.v) {
    const r = N.putRest(S0(), keep.cur, keep.cur.voice, v);
    if (!r.score) return refuse(r, rest);
    last = sel = null;
    say(keep.cur, N.valueName(v, true));
    commit(r.score, after(keep.cur.bar, r.end));
  }
  function erase() {
    if (sel) { const at = sel; sel = null; return commit(N.erase(S0(), at), { bar: at.bar, at: at.at, voice: at.voice }); }
    let { bar, at, voice } = keep.cur;
    if (at === 0) { // 마디 처음에서는 앞 마디의 끝으로
      if (!bar) return;
      bar -= 1; at = m.bar;
      if (!barAt(bar)[voice].length) voice = other(voice);
    }
    const x = N.timed(barAt(bar)[voice]).findLast(y => y.at < at);
    last = null;
    if (!x) return commit(S0(), { bar, at: 0, voice });
    commit(N.erase(S0(), { bar, voice, at: x.at }), { bar, at: x.at, voice });
  }
  function choose(patch) {
    let { base, dot, tup } = { ...keep.v, ...patch };
    if (patch.dot) tup = null;
    if (patch.tup) dot = false;
    if (!N.canDot(base)) dot = false;
    if (!N.canTrip(base)) tup = null;
    const v = N.value(base, { dot, tup });
    if (!sel) { keep.v = v; return draw(); }
    const at = sel, r = N.resize(S0(), at, v);
    if (!r.score) return refuse(r, x => choose(x));
    keep.v = v;
    sel = { ...at, at: r.at };
    hear(app, evOf(sel) ?? N.noteAt(r.score.bars[at.bar], at.voice, r.at), bpm());
    commit(r.score, { bar: at.bar, at: r.at, voice: at.voice });
  }
  function select(r) {
    sel = r; last = null;
    const ev = evOf(r);
    keep.v = N.value(ev.base, ev);
    keep.cur = { bar: r.bar, at: r.at, voice: r.voice };
    hear(app, { ...ev, heads: ev.heads.filter(q => q.k === r.k) }, bpm());
    say(r, `${SHORT[r.k]} ${N.valueName(ev)}`);
    draw();
  }
  function mark(id) {
    const r = current();
    const next = id === 'R' || id === 'L' ? N.setHand(S0(), r, id) : N.toggleMark(S0(), r, id);
    hear(app, N.noteAt(next.bars[r.bar], r.voice, r.at), bpm());
    commit(next);
  }
  /** 커서를 옮긴다. 기호를 붙이는 동안에는 음에서 음으로 건너간다. */
  function move(d) {
    let { bar, at } = sel ?? keep.cur;
    if (marks) {
      const all = S0().bars.flatMap((b, i) => ['up', 'down'].flatMap(v => N.timed(b[v]).filter(x => x.ev.heads).map(x => ({ bar: i, at: x.at, voice: v, k: x.ev.heads[0].k })))), from = sel ?? { ...keep.cur, voice: d > 0 ? '' : 'up' };
      const rank = r => r.bar * 1e6 + r.at * 2 + (r.voice === 'down'), next = all.map(r => ({ r, gap: (rank(r) - rank(from)) * d })).filter(x => x.gap > 0 || (!sel && d > 0 && !x.gap)).sort((a, b) => a.gap - b.gap)[0];
      return next && select(next.r);
    }
    const spots = i => N.stops(barAt(i), m, keep.v);
    const top = fixed || !S0().bars.at(-1) || N.isBlank(S0().bars.at(-1)) ? count() - 1 : count();
    let to;
    for (;;) {
      to = d > 0 ? spots(bar).find(x => x > at) : spots(bar).findLast(x => x < at);
      if (to !== undefined) break;
      bar += d; at = d > 0 ? -1 : Infinity;
      if (bar < 0 || bar > top) return;
    }
    sel = last = null;
    commit(S0(), { bar, at: to });
  }
  const say = (at, text) => { said.textContent = `${at.bar + 1}마디 ${N.placeText(Math.min(at.at, m.bar - 1), m)} ${text}`; };

  // ── 그리기 ──
  const more = () => !fixed && !N.isBlank(S0().bars.at(-1));
  function draw() {
    const list = more() || keep.cur.bar >= count() ? [...S0().bars, GHOST] : S0().bars, shown = { ...S0(), bars: list };
    keep.cur.bar = Math.min(keep.cur.bar, list.length - 1);
    paper.draw(N.toScore(shown), list, count());
    decorate(list);
    drawDock();
    requestAnimationFrame(() => paper.show(keep.cur.bar));
  }
  const text = (x, y, t, cls) => s('text', { x: x.toFixed(1), y, class: cls }, t);
  function decorate(list) {
    extras.forEach(x => x.remove()); extras = [];
    const put = (row, ...els) => { row.el.append(...els); extras.push(...els); };
    for (const row of paper.rows) { row.el.classList.toggle('compose-on', row.views.some(v => v.i === keep.cur.bar) && !playing); row.el.classList.toggle('compose-next', row.views.every(v => v.i >= count()) && row.views.every(v => v.i !== keep.cur.bar)); }
    list.forEach((bar, i) => { // 덜 찬 자리
      const on = i === keep.cur.bar, room = N.roomOf(bar, m), found = paper.viewOf(i);
      if (playing || N.isBlank(bar) && !on) return;
      const both = Object.keys(room).length > 1;
      for (const [voice, left] of Object.entries(room)) {
        if (!left) continue;
        const { view, row } = found, a = view.X(m.bar - left) - (left === m.bar ? 7 : 5), b = view.x1 - 9, [y0, y1] = !set ? [3, 27] : !both ? [0, 40] : voice === 'up' ? [0, 19] : [21, 40];
        put(row, s('rect', { x: a.toFixed(1), y: y0, width: Math.max(4, b - a).toFixed(1), height: y1 - y0, rx: 2, class: 'compose-room' }));
        const words = N.spanText(left, m);
        if (b - a > words.length * 8 + 8) put(row, text((a + b) / 2, (y0 + y1) / 2 + 3.6, words, 'compose-left'));
      }
    });
    if (playing) return;
    const { view, row } = paper.viewOf(keep.cur.bar), x = keep.cur.at >= m.bar ? view.x1 - 9 : view.X(keep.cur.at), low = row.y0 + row.height;
    const mine = N.noteAt(barAt(keep.cur.bar), keep.cur.voice, keep.cur.at)?.heads;
    const top = set ? -24 : -16, foot = set ? 56 : 32;
    const cursor = s('g', { class: 'compose-cursor' }, mine || sel ? s('rect', { x: (x - 9.5).toFixed(1), y: top, width: 19, height: foot - top, rx: 4 }) : s('path', { d: `M${x.toFixed(1)} ${top}V${foot}`, class: 'ln' }), s('path', { d: `M${(x - 5).toFixed(1)} ${top - 7}h10l-5 7z` }));
    row.el.prepend(cursor); extras.push(cursor);
    let at = 0;
    m.groups.forEach((g, i) => { put(row, text(view.X(at), low + 8, i + 1, 'compose-beat')); at += g; });
    const now = marks ? current() : sel, ev = evOf(now);
    if (ev?.heads) { const at = paper.viewOf(now.bar), k = now.k ?? ev.heads[0].k; put(at.row, s('circle', { cx: at.view.X(now.at).toFixed(1), cy: STAFF[k].y, r: 9, class: 'ln compose-ring' })); }
  }

  // ── 누르기 ──
  /** 손가락 밑의 자리. 위아래로 밀면 14px마다 옆 악기로 옮겨 간다. */
  function aim(e) {
    const p = paper.place(e.clientX, press.y);
    press.moved ||= Math.hypot(e.clientX - press.x, e.clientY - press.y) > 10;
    if (p.row !== press.row) return;
    const near = set ? LINES.reduce((a, k) => (Math.abs(STAFF[k].y - p.y) < Math.abs(STAFF[a].y - p.y) ? k : a)) : 's';
    const k = set ? LINES[Math.min(LINES.length - 1, Math.max(0, LINES.indexOf(near) + Math.round((e.clientY - press.y) / 14)))] : 's';
    const at = N.snap(p.at, barAt(p.bar), m, keep.v), old = N.noteAt(barAt(p.bar), N.voiceOf(k), at);
    press.to = { bar: p.bar, at, k, voice: N.voiceOf(k), pick: Boolean(old?.heads?.some(q => q.k === k)) };
    press.mark?.remove();
    const x = p.view.X(at).toFixed(1), y = STAFF[k].y;
    press.mark = s('g', { class: 'compose-aim' }, s('path', { d: `M${x} ${set ? -20 : -14}V${set ? 54 : 40}`, class: 'ln' }), s('circle', { cx: x, cy: y, r: press.to.pick ? 9 : 6.5, class: press.to.pick ? 'ln' : null }));
    p.row.el.append(press.mark);
    tip.textContent = `${SHORT[k]} · ${N.placeText(at, m)}`;
    tip.hidden = false;
    const w = tip.offsetWidth / 2 + 6;
    tip.style.left = `${Math.min(innerWidth - w, Math.max(w, e.clientX))}px`;
    tip.style.top = `${Math.max(8, Math.min(e.clientY - 74, p.row.el.getBoundingClientRect().top + 2))}px`;
  }
  const letGo = () => { press?.mark?.remove(); press = null; tip.hidden = true; };
  paper.el.addEventListener('pointerdown', e => {
    if (e.button || playing) return;
    if (press) return letGo(); // 두 손가락은 화면 확대
    const p = paper.place(e.clientX, e.clientY);
    press = { id: e.pointerId, x: e.clientX, y: e.clientY, row: p.row, write: p.row.el.classList.contains('compose-on') };
    if (!press.write) return;
    paper.el.setPointerCapture(e.pointerId);
    aim(e);
  });
  paper.el.addEventListener('pointermove', e => { if (press?.id === e.pointerId) press.write ? aim(e) : press.moved ||= Math.hypot(e.clientX - press.x, e.clientY - press.y) > 10; });
  paper.el.addEventListener('pointercancel', letGo);
  paper.el.addEventListener('pointerup', e => {
    if (press?.id !== e.pointerId) return;
    const { to, write, moved } = press, p = paper.place(e.clientX, e.clientY);
    letGo();
    if (write) return to && (to.pick ? select(to) : put({ k: to.k }, { bar: to.bar, at: to.at }));
    if (moved) return;
    const at = N.snap(p.at, barAt(p.bar), m, keep.v); // 다른 줄을 누르면 커서만 옮긴다
    sel = last = null;
    commit(S0(), { bar: p.bar, at });
  });

  /** 악기 단추. 누르는 순간 소리가 나고, 하나를 누른 채 다른 것을 누르면 같은 자리에 겹친다. */
  const held = { ids: new Set(), at: null };
  function pad(what, name, cls = '') {
    const hit = id => { if (!held.ids.size) held.at = { bar: keep.cur.bar, at: keep.cur.at }; if (id) held.ids.add(id); put(what, held.at); };
    const off = e => held.ids.delete(e.pointerId);
    return h('button', { class: `compose-pad ${cls}`, 'aria-label': name, onpointerdown: e => { if (!e.button) { e.currentTarget.releasePointerCapture?.(e.pointerId); hit(e.pointerId); } }, onpointerup: off, onpointercancel: off, onpointerleave: off, onclick: e => { if (!e.detail) hit(); } }, what.hand && h('b', {}, what.hand), name);
  }

  // ── 아래 도구 ──
  const PADS = set ? 'chrtsfkp'.split('').map(k => pad({ k }, SHORT[k])) : [pad({ k: 's' }, '스네어', 'tall wide'), pad({ k: 's', hand: 'R' }, '오른손', 'tall'), pad({ k: 's', hand: 'L' }, '왼손', 'tall')];
  const restPad = h('button', { class: 'compose-pad', onclick: () => rest() }), wipe = h('button', { class: 'compose-pad', 'aria-label': '지우기', onclick: erase }, icon('erase'));
  const pads = h('div', { class: 'compose-pads', role: 'group', 'aria-label': '악기' }, set ? [...PADS.slice(0, 4), restPad, ...PADS.slice(4), wipe] : [...PADS, restPad, wipe]);
  const key = (label, cls, onclick, ...kids) => h('button', { class: `compose-key ${cls}`, 'aria-label': label, onclick }, kids);
  const values = N.VALUES.map(b => [b, key(N.valueName(N.value(b)), '', () => choose({ base: b }), mini(`${b} x`))]);
  const dotKey = key('점', '', () => choose({ dot: !keep.v.dot }), mini('4. x')), tripKey = key('셋잇단', '', () => choose({ tup: keep.v.tup ? null : 't' }), mini('8t x x x'));
  const valueRow = h('div', { class: 'compose-values', role: 'group', 'aria-label': '길이' }, values.map(x => x[1]), dotKey, tripKey);
  const markKey = key('기호 붙이기', 'word', () => { marks = !marks; draw(); }, '기호'), barKey = key('마디 고치기', 'word', () => barSheet(), '마디');
  const playKey = key(mine ? `${mine} 듣기` : '듣기', mine ? 'own' : 'go', () => play(), icon('play', 20), mine || '듣기');
  const tools = h('div', { class: 'compose-tools' }, key('앞으로 한 칸', '', () => move(-1), icon('back')), key('뒤로 한 칸', '', () => move(1), icon('next')), markKey, barKey, playKey);
  const signs = h('div', { class: 'compose-pads compose-signs', role: 'group', 'aria-label': '기호' });
  const pressed = (el, on) => el.setAttribute('aria-pressed', String(Boolean(on)));

  function drawDock() {
    if (playing) return;
    for (const [b, el] of values) pressed(el, keep.v.base === b);
    pressed(dotKey, keep.v.dot); dotKey.disabled = !N.canDot(keep.v.base);
    pressed(tripKey, keep.v.tup); tripKey.disabled = !N.canTrip(keep.v.base);
    pressed(markKey, marks);
    restPad.replaceChildren(mini(`${keep.v.base}${keep.v.dot ? '.' : ''} -`));
    restPad.setAttribute('aria-label', N.valueName(keep.v, true));
    if (marks) {
      const ev = evOf(current());
      const sign = (id, name, on) => h('button', { class: 'compose-pad', 'aria-pressed': String(on), onclick: () => mark(id) }, name);
      signs.replaceChildren(...(ev ? [...Object.keys(N.MARKS).filter(id => N.canMark(ev, id)).map(id => sign(id, N.MARKS[id].name, N.hasMark(ev, id))), ...['R', 'L'].map(x => sign(x, x === 'R' ? 'R 오른손' : 'L 왼손', ev.hand === x))] : [h('p', { class: 'sub' }, '선택한 음 없음')]));
    }
    dock.replaceChildren(marks ? signs : pads, valueRow, tools);
    undoKey.disabled = !keep.past.length; redoKey.disabled = !keep.next.length;
  }

  function barSheet() {
    const i = Math.min(keep.cur.bar, count() - 1), bar = S0().bars[i], go = (next, at) => { sel = last = null; commit(next, at === undefined ? {} : { bar: at, at: 0 }); };
    sheet(`${i + 1}마디`, close => {
      const row = (name, run, cls = '') => h('button', { class: `line ${cls}`, onclick: () => { close(); run(); } }, h('span', { class: 'what' }, name));
      const flip = side => h('button', { class: 'line', 'aria-pressed': String(Boolean(bar[side])), onclick: () => { close(); go(N.toggleRepeat(S0(), i, side)); } }, h('span', { class: 'what' }, side === 'open' ? '여기서 도돌이 시작' : '여기까지 도돌이'), bar[side] && icon('check', 20));
      return h('div', { class: 'lines' },
        !N.isBlank(bar) && !N.isFull(bar, m) && row('남은 곳을 쉼표로 채우기', () => go(N.fillBar(S0(), i))),
        N.isBlank(bar) && row('온마디 쉬기', () => go(N.fillBar(S0(), i))),
        !fixed && !N.isBlank(bar) && row('한 번 더 적기', () => go(N.copyBars(S0(), i, i), i + 1)),
        !fixed && i > 0 && row(`1~${i + 1}마디 한 번 더 적기`, () => go(N.copyBars(S0(), 0, i), i + 1)),
        !fixed && row('앞에 빈 마디 넣기', () => go(N.addBar(S0(), i), i)),
        flip('open'), flip('shut'),
        !N.isBlank(bar) && row('비우기', () => go(N.clearBar(S0(), i), i)),
        !fixed && count() > 1 && row('마디 지우기', () => go(N.dropBar(S0(), i), Math.max(0, i - 1)), 'danger'));
    });
  }

  // ── 들어 보기 ──
  async function play({ from = Math.min(keep.cur.bar, count() - 1), loop = false } = {}) {
    if (!N.hasNotes(S0())) return toast('적은 음 없음');
    const order = N.playOrder(S0());
    if (!loop && !order.includes(from)) from = 0;
    const list = loop ? [from] : order.slice(order.indexOf(from));
    const score = N.toScore(S0()), at = from;
    const counter = h('b', { class: 'compose-count', 'aria-hidden': 'true' });
    let n = 0;
    const beat = ev => { n = ev.strong ? 1 : n + 1; counter.textContent = n; };
    playing = {};
    const run = await playScore(app, N.sequence(score, list), { bpm: bpm(), loops: loop ? Infinity : 1,
      onnote: ev => (ev.kind === 'hit' ? paper.mark(ev.note) : beat(ev)), onend: () => { if (playing?.run === run) { playing = null; paper.clear(); draw(); } } });
    if (!run) { playing = null; return draw(); }
    playing = { run };
    sel = null;
    decorate(more() ? [...S0().bars, GHOST] : S0().bars);
    const pick = (name, on, next) => h('button', { class: 'compose-key word', 'aria-pressed': String(on), onclick: () => { playing = null; play(next); } }, name);
    dock.replaceChildren(h('div', { class: 'compose-play' }, counter, tempo(bpm, v => { setBpm(v); run.runner.sequencer.setBpm(v); })),
      h('div', { class: 'compose-tools three' }, order.length > 1 && pick('처음부터', !loop && at === 0, { from: 0 }), pick(`${at + 1}마디만`, loop, { from: at, loop: !loop }), key('멈추기', 'go', () => app.stopPlayer(), icon('stop', 20), '멈추기')));
  }

  const undoKey = h('button', { class: 'iconbtn', 'aria-label': '되돌리기', onclick: () => step('past', 'next') }, icon('undo')), redoKey = h('button', { class: 'iconbtn', 'aria-label': '다시 하기', onclick: () => step('next', 'past') }, icon('redo'));
  draw();
  requestAnimationFrame(() => { valueRow.scrollLeft = 999; }); // 좁은 화면에서는 가장 드문 온음표가 밀려난다
  return { el: h('div', { class: 'compose-paper' }, paper.el, tip, said), dock, undoKey, redoKey, redraw: draw, get score() { return S0(); } };
}
