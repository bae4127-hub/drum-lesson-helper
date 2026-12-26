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
  splash: ['crash-0', 'crash-1'], china: ['crash-1', 'crash-0'], // 녹음이 없어서 크래시를 높이고 줄여 쓴다
  // 주법. 왼손은 북의 다른 자리를 친 녹음이라 두 손의 소리가 조금 다르다.
  'ghost-R': ['ghost-r0', 'ghost-r1'], 'ghost-L': ['ghost-l0', 'ghost-l1'],
  'tap-R': ['tap-r0', 'tap-r1'], 'tap-L': ['tap-l0', 'tap-l1'],
  'loud-L': ['loud-l0', 'loud-l1'],
  buzz: ['buzz-0', 'buzz-1'], cross: ['cross-0', 'cross-1'], rimshot: ['rimshot-0', 'rimshot-1'],
  pedal: ['pedal-0', 'pedal-1'], half: ['half-0', 'half-1'], open: ['hihat-open'], bell: ['bell-0', 'bell-1'],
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
  agogo: { name: '아고고', hi: ['agogo-hi', 1], lo: ['agogo-lo', 1] },
  bongo: { name: '봉고', hi: ['bongo-hi', 1], lo: ['bongo-lo', 1] },
  triangle: { name: '트라이앵글', hi: ['tri-hi', 1], lo: ['tri-lo', 1] },
  tambourine: { name: '탬버린', hi: ['tamb-hi', 1], lo: ['tamb-lo', 1] },
  voice: { name: '숫자 세기', voice: true },
  beep: { name: '전자음', tone: [1500, 1000, 'square', 0.35] },
  pulse: { name: '낮은 전자음', tone: [660, 440, 'triangle', 1] },
};
/** 드러머가 세는 말: 원-이-앤-어, 원-트립-렛 */
const SAY = { 2: ['', 'and'], 3: ['', 'trip', 'let'], 4: ['', 'e', 'and', 'a'] };
const VOICES = [...Array.from({ length: 12 }, (_, i) => `voice-${i + 1}`), 'voice-e', 'voice-and', 'voice-a', 'voice-trip', 'voice-let'];
export const CLICK_LIST = Object.entries(CLICKS).map(([id, c]) => ({ id, name: c.name }));
export const SOUND_FILES = [...new Set([...Object.values(TAKES).flat(), ...Object.values(CLICKS).flatMap(c => (c.hi ? [c.hi[0], c.lo[0]] : [])), ...VOICES])];

export const now = () => ctx.currentTime;
export const context = () => ctx;
export const speaker = () => master;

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

/** bright·body는 높은 소리와 낮은 소리를 키우는 정도(dB), pan은 왼쪽 -1에서 오른쪽 1 */
function sample(out, name, t, gain, { rate = 1, len = 0, bright = 0, body = 0, pan = 0 } = {}) {
  const src = ctx.createBufferSource(), g = ctx.createGain();
  src.buffer = buffers[name];
  src.playbackRate.value = rate;
  g.gain.setValueAtTime(gain, t);
  if (len) { g.gain.setValueAtTime(gain, t + len * 0.6); g.gain.linearRampToValueAtTime(0, t + len); }
  let end = src.connect(g);
  for (const [type, frequency, amount] of [['highshelf', 3500, bright], ['lowshelf', 300, body]]) {
    if (!amount) continue;
    const eq = ctx.createBiquadFilter();
    eq.type = type; eq.frequency.value = frequency; eq.gain.value = amount;
    end = end.connect(eq);
  }
  if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; end = end.connect(p); }
  end.connect(out);
  src.start(t);
  if (len) src.stop(t + len);
  return () => { const at = ctx.currentTime; g.gain.cancelScheduledValues(at); g.gain.setTargetAtTime(0, at, .028); src.stop(at + .25); }; // 울리는 것을 손으로 잡는다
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
/** ev가 있으면 몇 번째 박인지 목소리로 셀 수 있다. */
export function click(out, id, t, level, volume, ev = { beat: 0, sub: 0, of: 1 }) {
  const c = CLICKS[id] ?? CLICKS.stick, gain = LEVEL_GAIN[level] * volume, hi = level === 3;
  if (c.tone) return tone(out, t, c.tone[hi ? 0 : 1], c.tone[2], gain * c.tone[3]);
  if (c.voice) {
    const name = ev.sub ? SAY[ev.of]?.[ev.sub] && `voice-${SAY[ev.of][ev.sub]}` : `voice-${ev.beat + 1}`;
    if (!name) return sample(out, 'stick-lo', t, gain); // 다섯잇단처럼 세는 말이 없으면 스틱 소리
    return sample(out, name, Math.max(ctx.currentTime, t - 0.05), Math.min(1, gain * 1.3)); // 녹음은 0.05초에 말이 터진다
  }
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

/** 악보의 한 음을 주법과 손에 맞는 녹음으로 친다. force는 세기(0~1.1). 울림을 잡는 함수를 돌려준다. */
export function stroke({ part, art, force = 0.7, hand, len, tone }, t = ctx.currentTime, out = master) {
  const side = hand === 'L' ? 'L' : 'R';
  let key = part, gain = force;
  if (part === 'snare') {
    if (art === 'buzz' || art === 'cross' || art === 'rimshot') { key = art; gain = art === 'buzz' ? force * 1.8 : force; }
    else if (force < 0.4) { key = `ghost-${side}`; gain = force * 3.4; }
    else if (force < 0.8) { key = `tap-${side}`; gain = force * 1.45; }
    else key = side === 'L' ? 'loud-L' : 'snare';
  } else if (part === 'hihat' && (art === 'open' || art === 'half')) key = art;
  else if (part === 'ride' && art === 'bell') key = 'bell';
  const takes = TAKES[key];
  turn[key] = ((turn[key] ?? -1) + 1) % takes.length;
  return sample(out, takes[turn[key]], t, gain * (0.95 + Math.random() * 0.08), { ...tone, rate: (tone?.rate ?? 1) * (0.995 + Math.random() * 0.01), len: len && tone?.len ? Math.min(len, tone.len) : len || tone?.len || 0 });
}

/** 셈해서 만든 소리(놀이방)를 낸다. 울림을 잡는 함수를 돌려준다. */
const wrapped = new WeakMap();
const bufferOf = data => { let b = wrapped.get(data); if (!b) { b = ctx.createBuffer(1, data.length, 44100); b.copyToChannel(data, 0); wrapped.set(data, b); } return b; };
export function sing(data, gain = 1, { rate = 1, bright = 0, t = 0, out = master } = {}) {
  const src = ctx.createBufferSource(), g = ctx.createGain(); src.buffer = bufferOf(data); src.playbackRate.value = rate; g.gain.value = gain;
  let end = src.connect(g); if (bright) { const eq = ctx.createBiquadFilter(); eq.type = 'highshelf'; eq.frequency.value = 2600; eq.gain.value = bright; end = end.connect(eq); }
  end.connect(out); src.start(t);
  return () => { const t = ctx.currentTime; g.gain.setTargetAtTime(0, t, .03); try { src.stop(t + .25); } catch { /* 이미 끝난 소리 */ } };
}
/** 이어지는 소리. 부를 때마다 hold초 동안 level로 울리고 저절로 잦아든다. null이면 끝낸다. */
export function drone(data) {
  const src = ctx.createBufferSource(), g = ctx.createGain(); src.buffer = bufferOf(data); src.loop = true; g.gain.value = 0; src.connect(g).connect(master); src.start();
  return (level, hold = .15) => { const t = ctx.currentTime; if (level === null) { g.gain.setTargetAtTime(0, t, .05); return src.stop(t + .4); } g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(level * .6, t, .03); g.gain.setTargetAtTime(0, t + hold, .09); };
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
      if (!ev) break; // 프로그램이 끝났다
      this.play(ev, this.out);
      this.queue.push(ev);
    }
    if (seq.done && !this.ending) this.ending = setTimeout(() => { this.stop(); this.onEnd?.(); }, 900);
  }

  #draw = () => {
    if (!this.alive) return;
    while (this.queue.length && this.queue[0].time <= ctx.currentTime) {
      const ev = this.queue.shift(); // onEvent가 없어도 반드시 꺼낸다
      this.last = ev;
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
