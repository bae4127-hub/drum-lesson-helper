// 드럼 소리는 실제 드럼을 녹음한 것이다(sounds/출처.md). 전자음 두 가지만 합성한다.
let ctx = null, master = null, loading = null;
const buffers = {};

/** 같은 악기를 여러 번 친 녹음을 돌려 써서 기계처럼 들리지 않게 한다. */
const TAKES = {
  kick: ['kick-0', 'kick-1', 'kick-2'],
  snare: ['snare-0', 'snare-1', 'snare-2'],
  'snare-soft': ['snare-soft-0', 'snare-soft-1'],
  hihat: ['hihat-0', 'hihat-1', 'hihat-2', 'hihat-3'],
  crash: ['crash-0', 'crash-1'],
  ride: ['ride-0', 'ride-1', 'ride-2'],
  tom1: ['tom1-0', 'tom1-1'],
  tom2: ['tom2-0', 'tom2-1'],
  cowbell: ['cowbell-0', 'cowbell-1'],
};
/** 메트로놈 소리: [강박, 나머지]. 숫자는 재생 속도(음높이). */
const CLICKS = {
  stick: { name: '크로스 스틱', hi: ['stick-hi', 1], lo: ['stick-lo', 1] },
  wood: { name: '우드블록', hi: ['wood-hi', 1.12], lo: ['wood-lo', 0.9] },
  clave: { name: '클라베', hi: ['clave-hi', 1.1], lo: ['clave-lo', 0.88] },
  cowbell: { name: '카우벨', hi: ['cowbell-0', 1.12], lo: ['cowbell-1', 0.92], len: 0.3 },
  rim: { name: '림샷', hi: ['rim-hi', 1], lo: ['rim-lo', 1] },
  hihat: { name: '하이햇', hi: ['hihat-open', 1], lo: ['hihat-1', 1], len: 0.24, gain: 1.7 },
  shaker: { name: '셰이커', hi: ['shaker-hi', 1], lo: ['shaker-lo', 1] },
  drums: { name: '킥과 스네어', hi: ['kick-0', 1], lo: ['snare-0', 1] },
  beep: { name: '전자음', tone: [1500, 1000, 'square', 0.35] },
  pulse: { name: '낮은 전자음', tone: [660, 440, 'triangle', 1] },
};
export const CLICK_LIST = Object.entries(CLICKS).map(([id, c]) => ({ id, name: c.name }));
export const SOUND_FILES = [...new Set([...Object.values(TAKES).flat(), ...Object.values(CLICKS).flatMap(c => (c.hi ? [c.hi[0], c.lo[0]] : []))])];

export const now = () => ctx.currentTime;
export const context = () => ctx;

/** 화면을 열 때 미리 불러 둔다. 실패하면 다음에 다시 시도한다. */
export function loadSounds() {
  return loading ??= (async () => {
    const decoder = new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(2, 1, 44100);
    await Promise.all(SOUND_FILES.map(async name => {
      const res = await fetch(`sounds/${name}.wav`);
      if (!res.ok) throw new Error(`소리 파일 없음: ${name}`);
      buffers[name] = await decoder.decodeAudioData(await res.arrayBuffer());
    }));
  })().catch(err => { loading = null; throw err; });
}

/** 반드시 손으로 누른 순간에 불러야 아이폰에서 소리가 난다. */
export async function unlock() {
  if (!ctx) {
    // 무음 스위치를 켜 두어도 메트로놈은 들리게 한다(지원하는 아이폰에서만).
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* 미지원 */ }
    ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
    master = ctx.createDynamicsCompressor();
    master.threshold.value = -6;
    master.ratio.value = 5;
    master.attack.value = 0.003;
    master.release.value = 0.1;
    master.connect(ctx.destination);
  }
  if (ctx.state !== 'running') await ctx.resume();
  await loadSounds();
}

function sample(out, name, t, gain, { rate = 1, len = 0 } = {}) {
  const src = ctx.createBufferSource(), g = ctx.createGain();
  src.buffer = buffers[name];
  src.playbackRate.value = rate;
  g.gain.setValueAtTime(gain, t);
  if (len) { g.gain.setValueAtTime(gain, t + len * 0.6); g.gain.linearRampToValueAtTime(0, t + len); }
  src.connect(g).connect(out);
  src.start(t);
  if (len) src.stop(t + len);
}

function tone(out, t, f, type, gain) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.value = f;
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
  o.connect(g).connect(out);
  o.start(t);
  o.stop(t + 0.08);
}

const LEVEL_GAIN = [0, 0.3, 0.62, 1];
export function click(out, id, t, level, volume) {
  const c = CLICKS[id] ?? CLICKS.stick, gain = LEVEL_GAIN[level] * volume, hi = level === 3;
  if (c.tone) return tone(out, t, c.tone[hi ? 0 : 1], c.tone[2], gain * c.tone[3]);
  const [name, rate] = hi ? c.hi : c.lo;
  sample(out, name, t, gain * (c.gain ?? 1), { rate, len: c.len });
}

const turn = {};
/** 드럼을 한 번 친다. 살짝 치면 살짝 친 녹음을 쓰고, 세기와 음높이를 아주 조금씩 흔든다. */
export function drum(part, t = ctx.currentTime, volume = 0.9, out = master) {
  const key = part === 'snare' && volume < 0.55 ? 'snare-soft' : part;
  const takes = TAKES[key];
  if (!takes) return;
  turn[key] = ((turn[key] ?? -1) + 1) % takes.length;
  sample(out, takes[turn[key]], t, (key === 'snare-soft' ? 1 : volume) * (0.95 + Math.random() * 0.08), { rate: 0.995 + Math.random() * 0.01 });
}

const LOOKAHEAD = 0.1, TICK_MS = 25;

/** 오디오 시계에 0.1초 앞까지 소리를 예약하고, 화면에는 소리가 나는 순간에 알린다. */
export class Runner {
  constructor(sequencer, { play, onEvent, onEnd }) {
    Object.assign(this, { sequencer, play, onEvent, onEnd });
    this.out = ctx.createGain();
    this.out.connect(master);
    this.startedAt = sequencer.nextTime;
    this.queue = [];
    this.alive = true;
    this.timer = setInterval(() => this.#fill(), TICK_MS);
    this.#fill();
    this.#draw();
  }

  get elapsed() { return Math.max(0, ctx.currentTime - this.startedAt); }

  #fill() {
    const seq = this.sequencer;
    if (seq.nextTime < ctx.currentTime - 0.05) seq.shiftTo(ctx.currentTime + 0.05);
    while (!seq.done && seq.nextTime < ctx.currentTime + LOOKAHEAD) {
      const ev = seq.next();
      this.play(ev, this.out);
      this.queue.push(ev);
    }
    if (seq.done && !this.ending) this.ending = setTimeout(() => { this.stop(); this.onEnd?.(); }, 900);
  }

  #draw = () => {
    if (!this.alive) return;
    while (this.queue.length && this.queue[0].time <= ctx.currentTime) {
      const ev = this.queue.shift(); // onEvent가 없어도 반드시 꺼낸다
      this.onEvent?.(ev);
    }
    requestAnimationFrame(this.#draw);
  };

  stop() {
    if (!this.alive) return;
    this.alive = false;
    clearInterval(this.timer);
    clearTimeout(this.ending);
    this.out.disconnect();
  }
}

export async function preview(id, volume) {
  await unlock();
  const t = ctx.currentTime + 0.03;
  click(master, id, t, 3, volume);
  click(master, id, t + 0.3, 2, volume);
}
