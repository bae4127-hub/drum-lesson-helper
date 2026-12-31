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
  sound: 'beep', // SOUNDS 가운데 하나이거나 내 악기(gear:uid)
  volume: 0.9,
  countIn: 0,
  gap: { on: false, play: 3, mute: 1 },
  random: { on: false, percent: 20 },
  timer: { on: false, by: 'time', minutes: 5, bars: 16 }, // by: time이면 minutes, bars면 bars만큼 쌓이면 멈춘다
  flash: false,
  vibrate: false,
});

export const SOUNDS = ['beep', 'pulse', 'cowbell'];

/** 예전 기록이나 백업에 없는 칸을 채운다. 이제 없는 소리는 전자음으로 바꾼다. */
export function fullRhythm(raw) {
  const base = defaultRhythm(), out = { ...base, ...raw };
  for (const key of ['poly', 'gap', 'random', 'timer']) out[key] = { ...base[key], ...raw?.[key] };
  if (!SOUNDS.includes(out.sound) && !String(out.sound).startsWith('gear:')) out.sound = base.sound;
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

export class Sequencer {
  /** onBar(bar)는 새 마디 직전에 불린다. 참을 돌려주면 거기서 끝낸다. */
  constructor(rhythm, startTime = 0, rng = Math.random, onBar = null) {
    this.cfg = rhythm;
    this.bpm = rhythm.bpm;
    this.rng = rng;
    this.onBar = onBar;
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

  /** 기기가 잠시 멈췄다 돌아왔을 때 밀린 소리를 한꺼번에 내지 않게 한다. */
  shiftTo(time) {
    const d = time - this.nextTime;
    this.beatStart += d;
    this.nextTime += d;
    for (const e of this.queue) e.time += d;
  }

  #beginBeat() {
    if (this.beat >= this.cfg.beats) {
      this.beat = 0;
      this.bar += 1;
      if (this.bar > 0 && this.onBar?.(this.bar)) { this.done = true; this.nextTime = Infinity; return; }
    }
    const c = this.cfg;
    const counting = this.bar < 0;
    const inGap = !counting && c.gap.on && this.bar % (c.gap.play + c.gap.mute) >= c.gap.play;
    const dropped = !counting && c.random.on && this.rng() * 100 < c.random.percent;
    const silent = inGap || dropped, dur = 60 / this.bpm;
    const level = counting ? (this.beat === 0 ? 3 : 2) : c.accents[this.beat] ?? 2;
    const cells = counting ? [1] : cellsOf(c);
    const base = { bar: this.bar, beat: this.beat, bpm: this.bpm, counting, silent, of: cells.length };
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

/** 타이머가 멈출 곳. 쉬었다 다시 시작해도 쌓인 양을 이어서 센다. 이미 채운 뒤에 시작하면(going) 그다음 배수까지 간다.
    끝에서 반 칸은 다 채운 것으로 친다. 초를 더하다 생기는 어긋남 때문이다. */
export const timerSize = t => (t.by === 'bars' ? t.bars : t.minutes * 60);
export const goalOf = (size, done, going = false) => size * Math.max(1, going ? Math.floor((done + .5) / size) + 1 : Math.ceil((done - .5) / size));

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
