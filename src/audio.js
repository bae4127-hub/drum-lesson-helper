// 드럼 소리는 실제 드럼을 녹음한 것이다(sounds/출처.md). 전자음 두 가지만 합성한다.
import { airOf, chatter } from './tone.js';

let ctx = null, master = null, loading = null, more = null;
const buffers = {};
const RATE = 48000; // 아이폰이 소리를 내는 빠르기. 여기에 맞춰 풀어 두면 치는 순간 다시 계산하지 않아 높은 소리가 흐려지지 않는다

/**
 * 악기마다 세기를 나눠 여러 번 친 녹음. up: 다음 켜로 넘어가는 세기, takes: 켜마다 녹음 수, level: 가장 세게 쳤을 때의 크기(dB),
 * lane: 소리가 모이는 길, pan: 내 악기가 없을 때의 자리. 파일 이름은 이름-켜 번호-녹음(kick-1a)이다.
 */
const KIT = {
  kick: { up: [.42, .86], takes: 3, level: 0, lane: 'low' },
  snare: { up: [.29, .46, .7, .93], takes: 4, level: -2, lane: 'snare', pan: -.08 },
  cross: { takes: 3, level: -.5, lane: 'snare', pan: -.08 },
  rimshot: { takes: 3, level: -2.4, lane: 'snare', pan: -.08 },
  buzz: { takes: 3, level: -1.5, lane: 'snare', pan: -.08 },
  tom: { up: [.42, .8], takes: 3, level: -4.5, lane: 'tom', pan: -.05 },
  floor: { up: [.42, .8], takes: 3, level: -4.5, lane: 'tom', pan: .28 },
  hat: { up: [.4, .8], takes: 4, level: -14.5, lane: 'metal', pan: -.36 },
  half: { up: [.7], takes: 3, level: -15.5, lane: 'metal', pan: -.36 },
  open: { up: [.7], takes: 3, level: -13.5, lane: 'metal', pan: -.36 },
  pedal: { takes: 4, level: -12, lane: 'metal', pan: -.36 },
  ride: { up: [.4, .8], takes: 3, level: -4.5, lane: 'metal', pan: .36 },
  bell: { takes: 3, level: -8.5, lane: 'metal', pan: .36 },
  crash: { up: [.75], takes: 3, level: -8.5, lane: 'metal', pan: -.25 },
  splash: { takes: 3, level: -9, lane: 'metal', pan: 0 },
  china: { takes: 3, level: -10.5, lane: 'metal', pan: .4 },
  cowbell: { takes: 4, level: -8.5, lane: 'metal', pan: .1 },
  tonk: { up: [.5, .8], takes: 3 }, // 메트로놈이 치는 카우벨
};
const PART = { hihat: 'hat', tom1: 'tom', tom2: 'floor' }; // 악보에서 쓰는 이름과 다른 것
const ART = { snare: ['cross', 'rimshot', 'buzz'], hihat: ['half', 'open'], ride: ['bell'] };
const name = (key, layer, i) => `${key}-${layer}${'abcd'[i]}`;
/** 소리마다 하나씩은 먼저(wav), 나머지는 뒤에서 여섯 개씩(flac) 불러온다. */
const FIRST = 'kick-1a snare-0a snare-2a snare-4a cross-0a rimshot-0b buzz-0a hat-1a half-1a open-1a pedal-0a ride-1a bell-0a crash-1a splash-0a china-0a tom-1a floor-1a cowbell-0a cowbell-0b tonk-0a tonk-1a tonk-2a'.split(' ');
const REST = Object.entries(KIT).flatMap(([key, k]) => Array.from({ length: (k.up?.length ?? 0) + 1 }, (_, l) => Array.from({ length: k.takes }, (_, i) => name(key, l, i)))).flat().filter(n => !FIRST.includes(n));

/** 메트로놈 소리. 전자음은 [강박의 높이, 나머지의 높이, 모양, 크기], 카우벨은 녹음을 다듬어 친다(clicks.js). */
const CLICKS = {
  beep: { name: '전자음', tone: [1500, 1000, 'square', 0.35] },
  pulse: { name: '낮은 전자음', tone: [660, 440, 'triangle', 1] },
  cowbell: { name: '카우벨' },
};
export const CLICK_LIST = Object.entries(CLICKS).map(([id, c]) => ({ id, name: c.name }));

export const now = () => ctx.currentTime;
export const context = () => ctx;
export const speaker = () => master;

const open = (list, ext) => Promise.all(list.map(async n => {
  const res = await fetch(`sounds/${n}.${ext}`);
  if (!res.ok) throw new Error(`소리 파일 없음: ${n}`);
  buffers[n] = await new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(2, 1, RATE).decodeAudioData(await res.arrayBuffer());
}));
const rest = async () => { for (const left = [...REST]; left.length;) await open(left.splice(0, 6), 'flac'); };
/** 화면을 열 때 미리 불러 둔다. 실패하면 다음에 다시 시도한다. */
export function loadSounds() {
  loading ??= open(FIRST, 'wav').catch(err => { loading = null; throw err; });
  loading.then(() => { more ??= rest().catch(() => {}); }, () => {}); // flac을 못 푸는 기기에서는 먼저 온 것만으로 친다
  return loading;
}

/** 반드시 손으로 누른 순간에 불러야 아이폰에서 소리가 난다. */
export async function unlock() {
  if (!ctx) {
    // 무음 스위치를 켜 두어도 메트로놈은 들리게 한다(지원하는 아이폰에서만).
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* 미지원 */ }
    ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
    desk();
  }
  if (ctx.state !== 'running') await ctx.resume();
  await loadSounds();
}

// ── 소리가 지나는 길 ──────────────────────────────────
const amp = (gain, to) => { const g = ctx.createGain(); g.gain.value = gain; if (to) g.connect(to); return g; };
/** 드럼마다 방울림을 보내는 양. 킥은 단단하게, 북은 넓게 */
const ROOM = { low: .08, snare: .3, tom: .34, metal: .12 };
const HOLD = .006; // 누르는 장치가 소리를 늦추는 시간. 박자 소리도 똑같이 늦춰야 둘이 어긋나지 않는다
/**
 * 드럼은 길마다 모아 방에 조금 울리고 함께 살짝 누른다. 박자 소리와 놀이방 소리는 누르지도 울리지도 않고 곧장 나간다.
 * 맨 끝에서 봉우리만 둥글려 아무리 겹쳐 쳐도 깨지지 않는다. 울림을 셈하는 장치는 하나뿐이다.
 */
function desk() {
  const top = 4, curve = new Float32Array(8193).map((_, i) => { const x = (i / 4096 - 1) * top, a = Math.abs(x); return a < .62 ? x : Math.sign(x) * (.62 + .36 * Math.tanh((a - .62) / .36)); });
  const round = ctx.createWaveShaper(); round.curve = curve; round.connect(ctx.destination);
  const end = amp(1 / top, round), wait = ctx.createDelay(.05), glue = ctx.createDynamicsCompressor(), room = ctx.createConvolver();
  wait.delayTime.value = HOLD; wait.connect(end);
  glue.threshold.value = -27; glue.knee.value = 12; glue.ratio.value = 3; glue.attack.value = .012; glue.release.value = .13;
  glue.connect(amp(1.3, end));
  room.normalize = false; room.buffer = hall(); room.connect(glue);
  master = amp(1, wait);
  master.kit = {};
  for (const [id, send] of Object.entries(ROOM)) { const lane = master.kit[id] = amp(1, glue); lane.connect(amp(send, room)); }
}
/** 나무 벽의 작은 방. 처음 몇 번은 벽에 부딪힌 소리가 따로 들리고, 그 뒤로는 높은 소리부터 사라진다. */
function hall() {
  const sr = ctx.sampleRate, n = Math.round(sr * 1.1), out = ctx.createBuffer(2, n, sr);
  let seed = 20261231; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647 * 2 - 1;
  for (let c = 0; c < 2; c++) {
    const d = new Float32Array(n);
    for (let k = 0; k < 9; k++) d[Math.round(sr * (.004 + .0046 * k * (1 + .13 * rnd())))] += .5 * .82 ** k * Math.sign(rnd());
    let low = 0, base = 0, sum = 0;
    for (let i = 0; i < n; i++) {
      const t = i / sr, cut = 1 - Math.exp(-2 * Math.PI * (1800 + 7200 * Math.exp(-t / .16)) / sr), late = t < .012 ? 0 : Math.min(1, (t - .012) / .02) * Math.exp(-t / .17);
      low += (d[i] + rnd() * .16 * late - low) * cut;
      base += (low - base) * (2 * Math.PI * 190 / sr); // 낮은 소리는 울리지 않아야 킥이 흐려지지 않는다
      d[i] = (low - base) * (i > n - sr * .1 ? (n - i) / (sr * .1) : 1); sum += d[i] ** 2;
    }
    const k = 1 / Math.sqrt(sum); out.copyToChannel(d.map(v => v * k), c);
  }
  return out;
}
/** 음색(높은 소리와 낮은 소리의 dB, 자리)은 칠 때마다 만들지 않고 길마다 한 번만 만들어 함께 쓴다. */
function strip(lane, { bright = 0, body = 0, pan = 0, buzz = 0 }) {
  const key = `${bright.toFixed(1)}|${body.toFixed(1)}|${pan.toFixed(2)}|${buzz.toFixed(1)}`, kept = lane.strips ??= new Map();
  if (kept.has(key)) return kept.get(key);
  let into = lane;
  if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; p.connect(into); into = p; }
  for (const [type, frequency, amount] of [['lowshelf', 300, body], ['highshelf', 3500, bright]]) {
    if (!amount) continue;
    const eq = ctx.createBiquadFilter();
    eq.type = type; eq.frequency.value = frequency; eq.gain.value = amount; eq.connect(into); into = eq;
  }
  if (buzz) { const crack = ctx.createWaveShaper(); crack.curve = new Float32Array(8193).map((_, i) => chatter(i / 4096 - 1, buzz, .35)); crack.connect(into); into = crack; } // 금 간 카우벨
  kept.set(key, into);
  return into;
}

// ── 치기 ──────────────────────────────────────────────
/** 하피와 닳은 카우벨이 바꾸는 것은 치는 순간이 아니라 그 뒤라서, 칠 때마다 따로 만들어 여운만 다듬는다: 높은 소리(air, dB)와 잦아드는 빠르기(ring, dB/초) */
function tail(t, { ring, air, hz }, into) {
  const eq = ctx.createBiquadFilter(), g = ctx.createGain(), most = Math.min(5, Math.max(-30, ring)); // 늘릴 때는 5dB까지. 더 키우면 녹음의 잡음이 들린다
  eq.type = 'highshelf'; eq.frequency.value = hz; eq.gain.setValueAtTime(0, t); eq.gain.setTargetAtTime(air, t + .005, .012);
  g.gain.setValueAtTime(1, t + .03); if (most) g.gain.exponentialRampToValueAtTime(10 ** (most / 20), t + .03 + most / ring);
  eq.connect(g).connect(into);
  return eq;
}
/** 녹음 하나를 낸다. len은 울림의 길이(초), low는 갈아 끼운 하피나 닳은 카우벨의 몫(tone.js). 울림을 잡는 함수를 돌려준다: (언제, 얼마나 빨리) */
function sample(out, id, t, gain, { rate = 1, len = 0, low = null, ...tone } = {}) {
  const src = ctx.createBufferSource(), g = ctx.createGain(), at = Math.round(Math.max(t, ctx.currentTime) * ctx.sampleRate) / ctx.sampleRate; // 표본 사이에서 시작하면 높은 소리가 무뎌진다
  src.buffer = buffers[id];
  src.playbackRate.value = rate;
  g.gain.setValueAtTime(gain, at);
  if (low) { src.playbackRate.setValueAtTime(rate * low.bend, at); src.playbackRate.setTargetAtTime(rate, at + .01, .04); }
  src.connect(g).connect(low ? tail(at, low, strip(out, tone)) : strip(out, tone));
  src.start(at);
  if (len) { g.gain.setTargetAtTime(0, at + len * .4, len * .22); src.stop(at + len * 1.8); }
  return (when = ctx.currentTime, quick = .028) => { const w = Math.max(when, at); g.gain.cancelScheduledValues(w); g.gain.setTargetAtTime(0, w, quick); src.stop(w + quick * 9); };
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
  const [hi, lo, shape, gain] = (CLICKS[id]?.tone ?? CLICKS.beep.tone);
  tone(out, t, level === 3 ? hi : lo, shape, LEVEL_GAIN[level] * volume * gain);
}
/** 박 소리로 다듬을 녹음을 고른다. [이름, 녹음] */
export function recording(key, force) { const id = take(key, force); return [id, buffers[id]]; }
/** 다듬어 둔 박 소리를 표본의 자리에 꼭 맞춰 낸다. */
export function tick(out, data, rate, t, gain) {
  const src = ctx.createBufferSource(), g = ctx.createGain(); src.buffer = bufferOf(data, rate); g.gain.value = gain; src.connect(g).connect(out);
  src.start(Math.round(Math.max(t, ctx.currentTime) * ctx.sampleRate) / ctx.sampleRate);
}

const last = {};
/** 세기에 맞는 켜에서 바로 앞과 다른 녹음을 고른다. 아직 안 왔으면 가까운 켜를 쓴다. */
function take(key, force) {
  const { up = [], takes } = KIT[key], want = up.filter(v => force >= v).length;
  for (const layer of up.map((_, i) => i).concat(up.length).sort((a, b) => Math.abs(a - want) - Math.abs(b - want))) {
    const ready = Array.from({ length: takes }, (_, i) => name(key, layer, i)).filter(n => buffers[n]), fresh = ready.filter(n => n !== last[key]);
    if (ready.length) return (last[key] = (fresh.length ? fresh : ready)[Math.floor(Math.random() * (fresh.length || 1))]);
  }
}
let ringing = []; // 아직 울리는 열린 하이햇
/** 악보의 한 음을 주법과 세기에 맞는 녹음으로 친다. force는 세기(0~1.1). 울림을 잡는 함수를 돌려준다. */
export function stroke({ part, art, force = 0.7, hand, len, tone = null }, t = ctx.currentTime, out = master) {
  const key = ART[part]?.includes(art) ? art : PART[part] ?? part, k = KIT[key], hat = part === 'hihat' || part === 'pedal', weak = hand === 'L' && k.lane === 'snare';
  const { rate = 1, low, ...color } = OWN[key]?.(tone ?? {}) ?? tone ?? { pan: k.pan };
  if (hat) { for (const stop of ringing) stop(t, art === 'open' || art === 'half' ? .07 : .022); ringing = []; } // 닫으면 울리던 것이 잡힌다
  const stop = sample(out.kit?.[k.lane] ?? out, take(key, force), t, 10 ** (k.level / 20) * force ** 1.5 * (.95 + Math.random() * .1), { ...color, low: low && { ...low, air: airOf(low, force) }, rate: rate * (weak ? .988 : 1) }); // 왼손은 조금 다른 자리를 친다
  if (hat && key !== 'hat' && key !== 'pedal') ringing.push(stop); else if (len) stop(t + len);
  return stop;
}
/** 상품의 음색은 스플래시와 차이나를 크래시 녹음으로 흉내 내던 때의 값이라, 진짜 녹음에 맞게 그만큼 뺀다. */
const OWN = {
  splash: ({ rate = 1.55, len = 0, ...c }) => ({ pan: 0, ...c, rate: rate / 1.55, len: len * 2 }),
  china: ({ rate = 1.1, len = 0, bright = 5, body = -7.5, ...c }) => ({ pan: .4, ...c, rate: rate / 1.1, len: len * 2, bright: bright - 5, body: body + 7.5 }),
};

/** 셈해서 만든 소리(놀이방)를 낸다. 울림을 잡는 함수를 돌려준다. */
const wrapped = new WeakMap();
const bufferOf = (data, rate = 44100) => { let b = wrapped.get(data); if (!b) { b = ctx.createBuffer(1, data.length, rate); b.copyToChannel(data, 0); wrapped.set(data, b); } return b; };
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

const LOOKAHEAD = 0.2, TICK_MS = 25;

/** 오디오 시계에 0.2초 앞까지 소리를 예약하고, 화면에는 소리가 나는 순간에 알린다. */
export class Runner {
  constructor(sequencer, { play, onEvent, onEnd }) {
    Object.assign(this, { sequencer, play, onEvent, onEnd });
    this.out = amp(1, master);
    this.out.kit = Object.fromEntries(Object.entries(master.kit).map(([id, lane]) => [id, amp(1, lane)]));
    this.startedAt = sequencer.nextTime;
    this.queue = [];
    this.alive = true;
    this.timer = setInterval(() => this.#fill(), TICK_MS);
    this.#fill();
    this.#draw();
  }

  get elapsed() { return Math.max(0, ctx.currentTime - this.startedAt); }

  /** 화면이 잠깐 멈출 만큼 무거운 일을 앞두고, 그동안 울릴 소리를 미리 예약한다. */
  ahead(sec) { this.#fill(sec); }

  #fill(ahead = LOOKAHEAD) {
    const seq = this.sequencer, now = ctx.currentTime;
    while (!seq.done && seq.nextTime < now + ahead) {
      const ev = seq.next();
      if (!ev) break; // 프로그램이 끝났다
      this.queue.push(ev); // 소리가 탈이 나도 빛은 켜진다
      if (ev.time > now - .01) try { this.play(ev, this.out); } catch (err) { console.error(err); } // 화면이 멈춰 놓친 박은 거른다. 뒤로 밀면 그때부터 박의 자리가 어긋난다
    }
    if (seq.done && !this.ending) this.ending = setTimeout(() => { this.stop(.4); this.onEnd?.(); }, 900);
  }

  #draw = () => {
    if (!this.alive) return;
    requestAnimationFrame(this.#draw); // 다음 차례부터 잡아 둔다. 그리다 탈이 나도 빛은 이어진다
    while (this.queue.length && this.queue[0].time <= ctx.currentTime) {
      const ev = this.queue.shift(); // onEvent가 없어도 반드시 꺼낸다
      this.last = ev;
      try { this.onEvent?.(ev); } catch (err) { console.error(err); }
    }
  };

  /** 뚝 끊지 않고 fade초에 걸쳐 잦아든다. */
  stop(fade = .02) {
    if (!this.alive) return;
    this.alive = false;
    clearInterval(this.timer);
    clearTimeout(this.ending);
    const all = [this.out, ...Object.values(this.out.kit)];
    for (const g of all) g.gain.setTargetAtTime(0, ctx.currentTime, fade);
    setTimeout(() => { for (const g of all) g.disconnect(); }, fade * 7000);
  }
}
