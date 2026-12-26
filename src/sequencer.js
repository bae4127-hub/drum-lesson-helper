// 메트로놈이 언제, 어떤 세기로 소리를 낼지 계산한다. 오디오와 화면은 모른다.
export const BPM_MIN = 20;
export const BPM_MAX = 300;
export const MAX_BEATS = 12;
export const clampBpm = n => Math.min(BPM_MAX, Math.max(BPM_MIN, Math.round(n)));

/** 세기: 0 쉼, 1 약, 2 중간, 3 강 */
export const defaultRhythm = () => ({
  bpm: 80,
  beats: 4,
  accents: [3, 2, 2, 2],
  den: 4, // 박자표의 아래 숫자. BPM은 이 음표를 센다
  sub: 1,
  cells: null, // 나눈 칸마다 소리(1)와 쉼(0)
  poly: { on: false, beats: 3 },
  swing: 0.5,
  sound: 'stick',
  volume: 0.9,
  countIn: 0,
  gap: { on: false, play: 3, mute: 1 },
  random: { on: false, percent: 20 },
  ramp: { on: false, every: 4, step: 2, target: 100, from: 80, end: true },
  timer: { on: false, minutes: 5 },
  flash: false,
  vibrate: false,
});

/** 예전 기록이나 백업에 없는 칸을 채운다. */
export function fullRhythm(raw) {
  const base = defaultRhythm(), out = { ...base, ...raw };
  for (const key of ['poly', 'gap', 'random', 'ramp', 'timer']) out[key] = { ...base[key], ...raw?.[key] };
  return out;
}

export function resizeAccents(accents, beats) {
  return Array.from({ length: beats }, (_, i) => accents[i] ?? 2);
}

/** 한 박 안에서 k번째 소리의 위치(0~1). 스윙은 2·4등분에만 적용한다. */
export function subOffset(n, k, swing = 0.5) {
  if (swing > 0.5 && (n === 2 || n === 4)) {
    const pair = 2 / n;
    return Math.floor(k / 2) * pair + (k % 2 ? swing * pair : 0);
  }
  return k / n;
}

/** 한 박을 나눈 모양. 1은 소리, 0은 쉼. 비어 있으면 모두 소리 낸다. */
export const cellsOf = rhythm => (Array.isArray(rhythm.cells) && rhythm.cells.length === rhythm.sub ? rhythm.cells : Array(rhythm.sub).fill(1));

/** 빠르기말. 셀 때 흔히 쓰는 구간이고, 책마다 조금씩 다르다. */
const TEMPO = [[40, 'Grave'], [60, 'Largo'], [76, 'Adagio'], [92, 'Andante'], [108, 'Moderato'], [120, 'Allegretto'], [156, 'Allegro'], [176, 'Vivace'], [200, 'Presto'], [Infinity, 'Prestissimo']];
export const tempoName = bpm => TEMPO.find(([top]) => bpm < top)[1];

/** 연습 모드의 계단: 처음 빠르기에서 목표까지 몇 BPM씩 거치는지 */
export function stairs(from, { step, target }) {
  const out = [from];
  while (out.at(-1) !== target) out.push(from < target ? Math.min(target, out.at(-1) + step) : Math.max(target, out.at(-1) - step));
  return out;
}

export class Sequencer {
  /** onBar(bar)는 새 마디 직전에 불린다. {rhythm, tag}를 돌려주면 그 리듬으로 넘어가고, 'stop'이면 끝낸다. */
  constructor(rhythm, startTime = 0, rng = Math.random, onBar = null) {
    this.cfg = rhythm;
    this.bpm = rhythm.bpm;
    this.rng = rng;
    this.onBar = onBar;
    this.tag = null;
    this.bar = -rhythm.countIn;
    this.beat = 0;
    this.beatStart = startTime;
    this.nextTime = startTime;
    this.queue = [];
    this.done = false;
  }

  /** 바뀐 설정은 다음 박부터 적용된다. */
  update(rhythm) {
    if (rhythm.bpm !== this.cfg.bpm) this.bpm = rhythm.bpm;
    this.cfg = rhythm;
  }

  /** 다른 리듬으로 넘어간다. now면 다음 박부터, 아니면 다음 마디부터. */
  switchTo(rhythm, tag, now = false) { this.pending = { rhythm, tag, now }; }

  /** 기기가 잠시 멈췄다 돌아왔을 때 밀린 소리를 한꺼번에 내지 않게 한다. */
  shiftTo(time) {
    const d = time - this.nextTime;
    this.beatStart += d;
    this.nextTime += d;
    for (const e of this.queue) e.time += d;
  }

  #change({ rhythm, tag }) {
    this.cfg = rhythm;
    this.bpm = rhythm.bpm;
    this.tag = tag;
    this.bar = 0;
    this.beat = 0;
    this.pending = null;
  }

  #beginBeat() {
    if (this.pending?.now) this.#change(this.pending);
    if (this.beat >= this.cfg.beats) {
      this.beat = 0;
      this.bar += 1;
      const next = this.pending ?? (this.bar > 0 ? this.onBar?.(this.bar) : null);
      if (next === 'stop') { this.done = true; this.nextTime = Infinity; return; }
      if (next) this.#change(next);
    }
    const c = this.cfg;
    if (this.beat === 0 && c.ramp.on && this.bar > 0 && this.bar % c.ramp.every === 0) {
      const { step, target } = c.ramp;
      if (this.bpm === target && c.ramp.end) { this.done = true; this.nextTime = Infinity; return; }
      this.bpm = this.bpm < target ? Math.min(target, this.bpm + step) : Math.max(target, this.bpm - step);
    }
    const counting = this.bar < 0;
    const inGap = !counting && c.gap.on && this.bar % (c.gap.play + c.gap.mute) >= c.gap.play;
    const dropped = !counting && c.random.on && this.rng() * 100 < c.random.percent;
    const silent = inGap || dropped, dur = 60 / this.bpm;
    const level = counting ? (this.beat === 0 ? 3 : 2) : c.accents[this.beat] ?? 2;
    const cells = counting ? [1] : cellsOf(c);
    const base = { bar: this.bar, beat: this.beat, bpm: this.bpm, counting, silent, tag: this.tag, of: cells.length };
    this.queue = cells.map((on, sub) => {
      const lv = sub ? Math.min(1, level) : level;
      return { ...base, time: sub ? this.beatStart + subOffset(cells.length, sub, c.swing) * dur : this.beatStart, sub, level: lv, audible: !silent && lv > 0 && Boolean(on) };
    });
    if (!counting && c.poly?.on) { // 한 마디를 다른 수로 똑같이 나눈 두 번째 줄
      for (let k = 0; k < c.poly.beats; k++) {
        const at = k * c.beats / c.poly.beats;
        if (at >= this.beat - 1e-9 && at < this.beat + 1 - 1e-9) this.queue.push({ ...base, time: this.beatStart + (at - this.beat) * dur, sub: 0, poly: k, level: k ? 2 : 3, audible: !silent });
      }
      this.queue.sort((a, b) => a.time - b.time);
    }
    this.beat += 1;
    this.beatStart += dur;
  }

  next() {
    if (!this.queue.length) this.#beginBeat();
    if (this.done) return null;
    const event = this.queue.shift();
    this.nextTime = this.queue[0]?.time ?? this.beatStart;
    return event;
  }
}

/** 16칸짜리 드럼 비트를 반복한다. 네 칸이 한 박. */
export class BeatSequencer {
  constructor(beats, startTime = 0, loopsPerBeat = Infinity) {
    this.list = beats;
    this.loops = loopsPerBeat;
    this.index = 0;
    this.loop = 0;
    this.step = 0;
    this.nextTime = startTime;
    this.done = beats.length === 0;
  }

  shiftTo(time) { this.nextTime = time; }

  next() {
    const beat = this.list[this.index];
    const hits = Object.keys(beat.steps).filter(part => beat.steps[part][this.step]);
    const event = { time: this.nextTime, step: this.step, index: this.index, hits };
    this.nextTime += 60 / beat.bpm / 4;
    this.step += 1;
    if (this.step === 16) {
      this.step = 0;
      this.loop += 1;
      if (this.loop >= this.loops) {
        this.loop = 0;
        this.index += 1;
        if (this.index >= this.list.length) { this.done = true; this.nextTime = Infinity; }
      }
    }
    return event;
  }
}

/** 두드린 간격으로 빠르기를 구한다. 2초 넘게 쉬면 새로 센다. */
export function tapTempo(taps) {
  const recent = [];
  for (let i = taps.length - 1; i >= 0; i--) {
    if (recent.length && recent[0] - taps[i] > 2000) break;
    recent.unshift(taps[i]);
    if (recent.length === 6) break;
  }
  if (recent.length < 2) return null;
  return clampBpm(60000 / ((recent.at(-1) - recent[0]) / (recent.length - 1)));
}
