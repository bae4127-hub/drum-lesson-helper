// 악보 한 줄을 읽어 "그릴 것"과 "칠 것"으로 바꾼다. 화면과 오디오는 모른다.
// 시간 단위는 틱. 4분음표 = 840틱이라 32분음, 셋잇단, 다섯잇단, 일곱잇단이 모두 정수로 떨어진다.
export const Q = 840;
const TUP = { t: [2, 3], q: [4, 5], s: [4, 7] };
export const lengthOf = ({ base, dot, tup }) => { const [a, b] = TUP[tup] ?? [1, 1]; return (Q * 4 / base) * (dot ? 1.5 : 1) * a / b; };

/** 박자표에서 한 마디 길이, 한 박(BPM의 기준), 똑딱 소리 간격, 꼬리를 묶는 단위를 정한다. */
export function meterOf(text = '4/4') {
  const [num, den] = text.split('/').map(Number), bar = Q * 4 / den * num;
  if (den === 8 && num % 3 === 0) return { num, den, bar, pulse: Q * 1.5, click: Q * 1.5, groups: Array(num / 3).fill(Q * 1.5) };
  if (den === 8) return { num, den, bar, pulse: Q, click: Q / 2, groups: [...Array((num - 3) / 2).fill(Q), Q * 1.5] }; // 7/8은 2+2+3
  return { num, den, bar, pulse: Q, click: Q, groups: Array(num).fill(Q) };
}

const flip = h => ({ R: 'L', L: 'R' })[h];
const PLACE = { snare: 15 };

/**
 * 손순서로 적은 악보(루디먼트).
 *   16 8. 16t 32 … 음표 길이(t 셋잇단, q 다섯잇단, s 일곱잇단)   R L 오른손·왼손   > 악센트
 *   lR llR 앞꾸밈음(플램, 드래그)   ~R 두 번씩 굴리기   zR 버즈   - 쉼표   , 꼬리 끊기   | 마디
 */
export function strokes(text, { meter = '4/4', lead = 'R' } = {}) {
  const m = meterOf(meter), hand = h => (h && lead === 'L' ? flip(h) : h);
  const bars = [{ meter: m, voices: [{ dir: 'up', notes: [] }] }];
  let dur = { base: 4, dot: false, tup: null }, at = 0, beam = 0;
  for (const word of text.trim().split(/\s+/)) {
    const notes = bars.at(-1).voices[0].notes;
    if (word === ',') { beam += 1; continue; }
    if (word === '|') { bars.at(-1).ticks = at; bars.push({ meter: m, voices: [{ dir: 'up', notes: [] }] }); at = 0; beam += 1; continue; }
    const len = word.match(/^(\d+)(\.?)([tqs]?)$/);
    if (len) { dur = { base: Number(len[1]), dot: Boolean(len[2]), tup: len[3] || null }; continue; }
    const ticks = Math.round(lengthOf(dur));
    if (word === '-') notes.push({ at, ticks, ...dur, rest: true, beam });
    else {
      const n = word.match(/^(>?)([~z]?)([rl]{0,2})([RLx])$/);
      if (!n) throw new Error(`읽을 수 없는 악보: ${word}`);
      const h = n[4] === 'x' ? null : hand(n[4]);
      notes.push({ at, ticks, ...dur, beam, accent: n[1] === '>', roll: n[2] === '~', buzz: n[2] === 'z', grace: [...n[3]].map(g => hand(g.toUpperCase())), hand: h,
        heads: [{ part: 'snare', art: n[1] ? 'accent' : 'tap', y: PLACE.snare, glyph: { 1: 'whole', 2: 'half' }[dur.base] ?? 'head' }] });
    }
    at += ticks;
  }
  bars.at(-1).ticks = at;
  return finish({ meter: m, bars, single: true });
}

/** 드럼 세트 악보에서 악기의 자리(PAS 표준 표기). 오선 맨 윗줄이 0, 한 칸이 10. */
export const STAFF = {
  c: { part: 'crash', y: -10, glyph: 'x', name: '크래시 심벌' },
  h: { part: 'hihat', y: -5, glyph: 'x', name: '하이햇 (스틱)' },
  r: { part: 'ride', y: 0, glyph: 'x', name: '라이드 심벌' },
  t: { part: 'tom1', y: 5, glyph: 'head', name: '스몰 톰' },
  s: { part: 'snare', y: 15, glyph: 'head', name: '스네어' },
  f: { part: 'tom2', y: 25, glyph: 'head', name: '플로어 톰' },
  k: { part: 'kick', y: 35, glyph: 'head', name: '베이스 드럼', foot: true },
  p: { part: 'pedal', y: 45, glyph: 'x', name: '하이햇 (발)', foot: true },
};
/** 칸에 쓰는 글자 → 주법 */
const ARTS = { x: 'tap', X: 'accent', g: 'ghost', o: 'open', w: 'half', b: 'bell', c: 'cross', r: 'rimshot', f: 'flam', z: 'buzz' };

const SLOT = { 8: Q / 2, 16: Q / 4, 32: Q / 8, t: Q / 3, s: Q / 6, q: Q / 5 };
const fit = (n, table) => { const k = Object.keys(table).map(Number).filter(v => v <= n).sort((a, b) => b - a)[0]; return [k, table[k]]; };
const D = (base, dot = false, tup = null) => ({ base, dot, tup });
/** 칸 수 → 음표. 셋잇단은 묶음 안에 소리가 어떻게 놓였는지 보고 고른다. */
function tableFor(slot, spots) {
  if (slot === 's' && spots.every(v => v % 3 === 0)) return { 3: D(8), 6: D(4) };
  if (slot === 's' && spots.every(v => v % 2 === 0)) return { 2: D(8, false, 't'), 4: D(4, false, 't'), 6: D(4) };
  if (slot === 's') return { 1: D(16, false, 't'), 2: D(8, false, 't'), 3: D(8, true, 't'), 4: D(4, false, 't'), 6: D(4) };
  if (slot === 'q') return spots.every(v => v === 0) ? { 5: D(4) } : { 1: D(16, false, 'q'), 2: D(8, false, 'q'), 3: D(8, true, 'q'), 4: D(4, false, 'q') };
  if (slot === 't' && spots.every(v => v === 0)) return { 3: D(4) };
  if (slot === 't') return { 1: D(8, false, 't'), 2: D(4, false, 't'), 3: D(4) };
  if (String(slot) === '8') return { 1: D(8), 2: D(4), 3: D(4, true), 4: D(2) };
  if (String(slot) === '32') return { 1: D(32), 2: D(16), 3: D(16, true), 4: D(8), 6: D(8, true), 8: D(4) };
  return { 1: D(16), 2: D(8), 3: D(8, true), 4: D(4), 6: D(4, true) };
}

/** 칸으로 적은 드럼 세트 악보. bars: [{ h:'x.x.', s:'....', k:'x...', st:'RLRL', dyn:'p', slot }] */
export function kit(bars, { meter = '4/4', slot = 16 } = {}) {
  const m = meterOf(meter);
  let beam = 0;
  const out = bars.map(raw => {
    const sl = raw.slot ?? slot, step = SLOT[sl], size = m.bar / step;
    const rows = Object.keys(STAFF).filter(k => raw[k]).map(k => {
      const row = raw[k].replaceAll(' ', '');
      if (row.length !== size) throw new Error(`칸 수가 ${size}가 아님: ${k} ${raw[k]}`);
      return [k, row];
    });
    const voices = ['up', 'down'].map(dir => {
      const mine = rows.filter(([k]) => Boolean(STAFF[k].foot) === (dir === 'down'));
      const notes = [];
      if (!mine.some(([, row]) => /[^.]/.test(row))) return { dir, notes };
      let from = 0;
      for (const g of m.groups) {
        const n = g / step, spots = [];
        for (let i = 0; i < n; i++) if (mine.some(([, row]) => row[from + i] !== '.')) spots.push(i);
        const table = tableFor(sl, spots);
        const add = (i, room, heads) => { // room칸을 채운다. 딱 맞는 음표가 없으면 쉼표로 나눈다
          let first = true;
          while (room > 0) {
            const [k, d] = fit(room, table);
            if (!k) break;
            const note = { at: (from + i) * step, ticks: k * step, ...d, beam };
            if (first && heads) Object.assign(note, { heads, hand: raw.st?.replaceAll(' ', '')[from + i] ?? null, accent: heads.some(h => h.art === 'accent' || h.art === 'rimshot') });
            else note.rest = true;
            notes.push(note);
            first = false; i += k; room -= k;
          }
        };
        if (!spots.length || spots[0] > 0) add(0, spots[0] ?? n, null);
        spots.forEach((i, j) => add(i, (spots[j + 1] ?? n) - i, mine.filter(([, row]) => row[from + i] !== '.').map(([k, row]) => {
          const art = ARTS[row[from + i]], glyph = art === 'cross' ? 'x' : art === 'bell' ? 'diamond' : STAFF[k].glyph;
          return { part: STAFF[k].part, y: STAFF[k].y, art, glyph };
        })));
        from += n; beam += 1;
      }
      for (const v of notes) if (v.heads?.some(h => h.art === 'flam')) v.grace = [v.hand === 'L' ? 'R' : 'L'];
      return { dir, notes };
    });
    return { meter: m, ticks: m.bar, voices, dyn: raw.dyn };
  });
  return finish({ meter: m, bars: out });
}

const LOUD = { pp: 0.3, p: 0.42, mp: 0.6, mf: 0.8, f: 1, ff: 1.12 };
const FORCE = { ghost: 0.2, tap: 0.62, accent: 1, open: 0.8, half: 0.8, bell: 0.85, cross: 0.8, rimshot: 1, flam: 0.85, buzz: 0.5 };
/** 앞꾸밈음은 본음보다 얼마나 먼저 치는지(초) */
const EARLY = { 1: [0.03], 2: [0.09, 0.045] };

/** 열린 하이햇은 다음 하이햇(손이든 발이든)이 닫는다. */
export function closeHats(hits, ticks) {
  const hats = hits.filter(h => h.part === 'hihat' || h.part === 'pedal');
  hats.forEach((h, i) => { if (h.art === 'open' || h.art === 'half') h.until = (hats[i + 1] ?? { at: ticks + hats[0].at }).at - h.at; });
  return hits;
}

/** 그릴 음표에서 칠 소리(hits)를 뽑고, 음마다 번호를 붙인다. */
export function finish(score) {
  const hits = [];
  let start = 0, id = 0;
  for (const bar of score.bars) {
    const loud = LOUD[bar.dyn] ?? 1;
    for (const v of bar.voices) for (const n of v.notes) {
      n.id = id++;
      if (n.rest) continue;
      const at = start + n.at, g = n.grace ?? [];
      g.forEach((hand, i) => hits.push({ at, early: EARLY[g.length][i], part: n.heads[0].part, art: 'ghost', force: 0.26 * loud, hand, note: n.id }));
      const rolled = n.roll || n.buzz && n.ticks > Q / 2;
      if (rolled) { // 굴리기: 32분음으로 두 번씩. 긴 버즈: 16분음으로 번갈아
        const count = n.roll ? 2 * Math.max(1, Math.round(n.ticks / (Q / 4))) : Math.round(n.ticks / (Q / 4)), step = n.ticks / count; // 잇단음 안에서도 두 번을 고르게
        for (let i = 0; i < count; i++) {
          const other = (n.roll ? Math.floor(i / 2) : i) % 2;
          hits.push({ at: at + i * step, early: 0, part: n.heads[0].part, art: n.buzz ? 'buzz' : i || !n.accent ? 'tap' : 'accent', force: (n.accent && !i ? 1 : 0.5) * loud, hand: other ? flip(n.hand) : n.hand, note: n.id });
        }
      }
      n.heads.forEach((h, i) => { // 겹친 음에서 굴리는 것은 맨 앞의 북이다
        const buzz = n.buzz && !i;
        if (!rolled || i) hits.push({ at, early: 0, part: h.part, art: buzz ? 'buzz' : h.art, force: (buzz ? 0.5 : FORCE[h.art]) * loud, hand: n.hand ?? null, note: n.id });
      });
    }
    bar.start = start;
    start += bar.ticks;
  }
  hits.sort((a, b) => a.at - b.at || b.early - a.early);
  return Object.assign(score, { ticks: start, hits: closeHats(hits, start) });
}

/** 악보를 되풀이해 치는 순서를 만든다. 메트로놈 소리를 함께 낸다. */
export class PatternSequencer {
  constructor(score, { bpm, countIn = true, loops = Infinity, arch = null }, startTime = 0) {
    Object.assign(this, { score, bpm, base: bpm, peak: bpm, loops, arch, loop: 0, done: false, up: true });
    this.anchor = { tick: 0, time: startTime };
    this.list = [];
    const { bar, click } = score.meter;
    if (countIn) { for (let t = 0; t < bar; t += click) this.list.push({ kind: 'click', at: t, early: 0, strong: t === 0, counting: true }); this.span = bar; this.counting = true; }
    else this.#load();
  }

  get spt() { return 60 / this.bpm / this.score.meter.pulse; } // 한 틱의 길이(초)
  #time(e) { return this.anchor.time + (e.at - this.anchor.tick) * this.spt - e.early; }
  get nextTime() { return this.list.length ? this.#time(this.list[0]) : Infinity; }

  #lead(e) { return e.at - e.early / this.spt; }

  #load() {
    const { score } = this, { click, bar } = score.meter;
    const clicks = [];
    for (const b of score.bars) for (let t = 0; t < b.ticks; t += click) clicks.push({ kind: 'click', at: b.start + t, early: 0, strong: t % bar === 0 });
    this.list = [...clicks, ...score.hits.map(h => ({ kind: 'hit', ...h }))].sort((a, b) => this.#lead(a) - this.#lead(b));
    this.span = score.ticks;
    this.counting = false;
  }

  /** 치는 도중에 악보가 바뀌면 아직 치지 않은 것부터 새 악보로 친다. */
  setScore(score) {
    this.score = score;
    if (this.counting || this.done) return;
    this.#load();
    if (!this.last) return;
    this.list = this.list.filter(e => this.#lead(e) > this.#lead(this.last));
    if (!this.list.length) this.#turn();
  }

  /** 치는 도중에 빠르기를 바꾼다. */
  setBpm(bpm) {
    this.anchor = { tick: this.last?.at ?? this.anchor.tick, time: this.last ? this.anchor.time + (this.last.at - this.anchor.tick) * this.spt : this.anchor.time };
    this.bpm = bpm;
    if (!this.arch) this.base = this.peak = bpm;
  }

  shiftTo(time) { this.anchor.time += time - this.nextTime; }

  next() {
    const e = this.list.shift();
    const event = { ...e, time: this.#time(e), bpm: this.bpm, loop: this.loop, ...(e.until && { len: e.until * this.spt }) };
    this.last = e;
    if (!this.list.length) this.#turn();
    return event;
  }

  /** 끝까지 쳤으면 처음으로 */
  #turn() {
    this.anchor = { tick: 0, time: this.anchor.time + (this.span - this.anchor.tick) * this.spt };
    this.last = null;
    if (!this.counting) {
      this.loop += 1;
      this.peak = Math.max(this.peak, this.bpm);
      if (this.loop >= this.loops) { this.done = true; return; }
      if (this.arch) this.#arch();
    }
    this.#load();
  }

  /** 천천히 → 빠르게 → 천천히. 두 번 칠 때마다 조금씩 바꾼다. */
  #arch() {
    if (this.loop % this.arch.every) return;
    const next = this.bpm + (this.up ? this.arch.step : -this.arch.step);
    if (this.up && next >= this.arch.top) this.up = false;
    if (!this.up && next <= this.base) this.up = true;
    this.bpm = Math.min(Math.max(this.arch.top, this.base), Math.max(this.base, next));
  }
}

// ── 초견과 귀 훈련에 쓸 새 악보 만들기 ───────────────
const CELLS = {
  1: ['4 x', '4 x', '4 x', '4 -', '2 x'],
  2: ['4 x', '4 x', '8 x x', '8 x x', '4 -'],
  3: ['4 x', '8 x x', '8 x x', '16 x x x x', '8 x 16 x x', '16 x x 8 x', '4 -', '8 - x'],
  4: ['4 x', '8 x x', '16 x x x x', '8 x 16 x x', '16 x x 8 x', '8. x 16 x', '8 - x', '8t x x x', '8 x -', '16 x 8 x 16 x'],
};
const pick = (list, rng) => list[Math.floor(rng() * list.length)];

export function snareLine(level, bars, rng = Math.random) {
  return Array.from({ length: bars }, (_, b) => {
    const out = [];
    let left = 4;
    while (left) {
      const cell = b === bars - 1 && left === 1 ? '4 x' : pick(CELLS[level], rng);
      const beats = cell.startsWith('2 ') ? 2 : 1;
      if (beats > left || !out.length && cell.includes('-')) continue;
      out.push(cell); left -= beats;
    }
    return out.join(' , ');
  }).join(' | ');
}

/** 하이햇은 8분음, 스네어는 2·4박을 지키고 킥과 고스트 노트 자리를 바꾼다. */
export function kitLine(level, bars, rng = Math.random) {
  return Array.from({ length: bars }, (_, b) => {
    const k = Array(16).fill('.'), s = Array(16).fill('.'), h = [...'x.x.x.x.x.x.x.x.'];
    k[0] = 'x'; s[4] = s[12] = 'x';
    for (const i of level >= 5 ? [2, 3, 6, 7, 8, 10, 11, 14] : [6, 8, 10, 14]) if (rng() < (level >= 5 ? 0.33 : 0.42)) k[i] = 'x';
    if (level >= 5) for (const i of [7, 9, 15]) if (rng() < 0.35 && k[i] === '.') s[i] = 'g';
    if (rng() < 0.3) h[14] = 'o';
    if (level >= 5 && b === bars - 1) { const f = pick([['x.xxx.xx', 't'], ['xxxxx.x.', 'f'], ['x.x.xxxx', 't']], rng); for (let i = 8; i < 16; i++) { h[i] = '.'; k[i] = '.'; s[i] = i < 12 ? f[0][i - 8] : '.'; } return { h: h.join(''), s: s.join(''), k: k.join(''), [f[1]]: `............${f[0].slice(4)}` }; }
    return { h: h.join(''), s: s.join(''), k: k.join('') };
  });
}
