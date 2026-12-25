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
  sub: 1,
  swing: 0.5,
  sound: 'stick',
  volume: 0.9,
  countIn: 0,
  gap: { on: false, play: 3, mute: 1 },
  random: { on: false, percent: 20 },
  ramp: { on: false, every: 4, step: 2, target: 100 },
});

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

export class Sequencer {
  constructor(rhythm, startTime = 0, rng = Math.random) {
    this.cfg = rhythm;
    this.bpm = rhythm.bpm;
    this.rng = rng;
    this.bar = -rhythm.countIn;
    this.beat = 0;
    this.sub = 0;
    this.beatStart = startTime;
    this.nextTime = startTime;
    this.now = null;
  }

  /** 바뀐 설정은 다음 박부터 적용된다. */
  update(rhythm) {
    if (rhythm.bpm !== this.cfg.bpm) this.bpm = rhythm.bpm;
    this.cfg = rhythm;
  }

  /** 기기가 잠시 멈췄다 돌아왔을 때 밀린 소리를 한꺼번에 내지 않게 한다. */
  shiftTo(time) {
    const d = time - this.nextTime;
    this.beatStart += d;
    this.nextTime += d;
  }

  #beginBeat() {
    const c = this.cfg;
    if (this.beat >= c.beats) { this.beat = 0; this.bar += 1; }
    if (this.beat === 0 && c.ramp.on && this.bar > 0 && this.bar % c.ramp.every === 0) {
      const { step, target } = c.ramp;
      this.bpm = this.bpm < target ? Math.min(target, this.bpm + step) : Math.max(target, this.bpm - step);
    }
    const counting = this.bar < 0;
    const inGap = !counting && c.gap.on && this.bar % (c.gap.play + c.gap.mute) >= c.gap.play;
    const dropped = !counting && c.random.on && this.rng() * 100 < c.random.percent;
    this.now = {
      dur: 60 / this.bpm,
      sub: counting ? 1 : c.sub,
      swing: c.swing,
      level: counting ? (this.beat === 0 ? 3 : 2) : c.accents[this.beat] ?? 2,
      silent: inGap || dropped,
      counting,
    };
  }

  next() {
    if (this.sub === 0) this.#beginBeat();
    const n = this.now;
    const level = n.sub === 1 || this.sub === 0 ? n.level : Math.min(1, n.level);
    const event = {
      time: this.nextTime, bar: this.bar, beat: this.beat, sub: this.sub, bpm: this.bpm,
      level, counting: n.counting, silent: n.silent, audible: !n.silent && level > 0,
    };
    this.sub += 1;
    if (this.sub >= n.sub) {
      this.sub = 0;
      this.beat += 1;
      this.beatStart += n.dur;
      this.nextTime = this.beatStart;
    } else {
      this.nextTime = this.beatStart + subOffset(n.sub, this.sub, n.swing) * n.dur;
    }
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
