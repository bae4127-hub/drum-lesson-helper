// 마이크 소리의 높이를 잰다. 화면과 마이크는 모른다.
const NAMES = ['도', '도♯', '레', '레♯', '미', '파', '파♯', '솔', '솔♯', '라', '라♯', '시'];
const LETTERS = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];

/** 진동수 → 가장 가까운 음과 벗어난 정도(센트). a4는 기준음 라의 진동수 */
export function noteOf(hz, a4 = 440) {
  const m = 69 + 12 * Math.log2(hz / a4), n = Math.round(m);
  return { name: NAMES[((n % 12) + 12) % 12], letter: LETTERS[((n % 12) + 12) % 12] + (Math.floor(n / 12) - 1), cents: Math.round((m - n) * 100) };
}

/** 이어지는 음(기타, 건반, 노래)의 높이: YIN 방법. 확실하지 않으면 null. */
export function steadyPitch(x, rate, { lo = 40, hi = 1500, sure = 0.15 } = {}) {
  const max = Math.min(Math.floor(rate / lo), x.length >> 1), min = Math.floor(rate / hi), n = x.length - max;
  let power = 0;
  for (const v of x) power += v * v;
  if (Math.sqrt(power / x.length) < 0.008) return null;
  const d = new Float32Array(max + 1);
  let sum = 0;
  d[0] = 1;
  for (let t = 1; t <= max; t++) {
    let e = 0;
    for (let i = 0; i < n; i += 2) { const q = x[i] - x[i + t]; e += q * q; }
    sum += e;
    d[t] = sum ? e * t / sum : 1;
  }
  for (let t = Math.max(2, min); t < max; t++) {
    if (d[t] > sure) continue;
    while (t + 1 < max && d[t + 1] < d[t]) t++;
    const [a, b, c] = [d[t - 1], d[t], d[t + 1]], bend = a - 2 * b + c;
    return rate / (t + (bend ? (a - c) / (2 * bend) : 0));
  }
  return null;
}

// ── 북 ────────────────────────────────────────────────
// 북은 배음이 고르지 않다. 가장자리(러그 앞)를 치면 헤드의 첫 배음(밑음의 1.4~2배)이, 가운데를 치면 북 전체의 밑음이 들린다.
// 그래서 봉우리를 모두 찾은 뒤 서로의 간격으로 어느 것이 무엇인지 가리고, 고른 울림 하나만 따라가며 정밀하게 잰다.
const HOP = 4, TAU = 2 * Math.PI;

/** 잴 높이만 남기고 1초에 4천 개쯤으로 줄인다 */
function thin(x, rate) {
  const d = Math.max(1, Math.floor(rate / 4000)), half = 4 * d, tap = [];
  let sum = 0;
  for (let i = -half; i <= half; i++) { const v = (1 + Math.cos(Math.PI * i / (half + 1))) * (i ? Math.sin(.8 * Math.PI * i / d) / (Math.PI * i) : .8 / d); tap.push(v); sum += v; }
  const y = new Float64Array(Math.floor(x.length / d));
  for (let k = 0; k < y.length; k++) { let s = 0; for (let i = -half, c = k * d; i <= half; i++) s += tap[i + half] * (x[c + i] ?? 0); y[k] = s / sum; }
  return [y, rate / d];
}

/** 울림의 봉우리들: [{ hz, db(가장 센 것에 견준 크기), clear(주위 잡음보다 큰 정도, dB) }] */
function peaks(y, r, lo, hi) {
  const n = y.length, m = [], w = Float64Array.from(y, (v, i) => v * (.5 - .5 * Math.cos(TAU * (i + .5) / n)));
  for (let f = lo; f <= hi; f++) {
    const c = Math.cos(TAU * f / r), s = Math.sin(TAU * f / r);
    let a = 1, b = 0, re = 0, im = 0;
    for (let i = 0; i < n; i++) { re += w[i] * a; im += w[i] * b; const t = a * c - b * s; b = a * s + b * c; a = t; }
    m.push(Math.hypot(re, im) + 1e-12);
  }
  const top = Math.max(...m), out = [], dB = v => 20 * Math.log10(v);
  for (let i = 1; i < m.length - 1; i++) {
    if (m[i] <= m[i - 1] || m[i] < m[i + 1] || m[i] < top * .02) continue;
    const [a, b, c] = [m[i - 1], m[i], m[i + 1]].map(Math.log), wide = Math.max(25, (lo + i) * .18), near = m.slice(Math.max(0, Math.round(i - wide)), Math.round(i + wide)).sort((p, q) => p - q);
    out.push({ hz: lo + i + (a - c) / (2 * (a - 2 * b + c)), db: dB(m[i] / top), clear: dB(m[i] / near[near.length >> 2]) });
  }
  return out;
}

/** 봉우리 가운데 러그의 음(또는 가운데의 음)을 고른다 */
function pick(list, { lo, hi, near, tight, guess, spot }) {
  // 이 봉우리에 견줘 a~b배 자리에 있는 울림이 얼마나 또렷한가: 0~1
  const mate = (p, a, b) => Math.max(0, ...list.filter(q => q.hz >= p.hz * a && q.hz <= p.hz * b).map(q => Math.min(1, 1 + (q.db - p.db) / 26)));
  const score = p => {
    let v = p.db / 12 - Math.max(0, 12 - p.clear) / 6;
    if (spot === 'center') v += .7 * mate(p, 1.38, 1.75) + .4 * mate(p, 2, 2.35) - 1.2 * mate(p, .55, .74);
    else v += mate(p, 1.36, 1.5) + .5 * mate(p, 1.75, 1.98) + .7 * mate(p, .52, .73);
    if (near) v -= (Math.log(p.hz / near) / (guess ? .5 : .3)) ** 2;
    return v;
  };
  const from = tight ? near * .8 : lo, to = tight ? near * 1.22 : hi;
  return list.filter(p => p.hz >= from && p.hz <= to && p.clear > 7).map(p => ({ ...p, score: score(p) })).sort((a, b) => b.score - a.score)[0] ?? null;
}

/** 봉우리들이 한 음의 정수배로 늘어서 있나: 목소리, 기타, 건반 */
const sung = (list, hz) => [1, 2, 3].some(k => {
  const base = hz / k, loud = list.filter(p => p.db > -22 && p.hz > 70), on = loud.filter(p => p.hz > base * .9 && Math.abs(p.hz / base - Math.round(p.hz / base)) < .05), sum = l => l.reduce((s, p) => s + 22 + p.db, 0);
  return base >= 75 && on.length >= 3 && sum(on) > .72 * sum(loud);
});

/** 울림 하나만 걸러 위상을 따라간다. 세게 친 북은 높게 시작해 내려오므로, 크기의 제곱에 비례하는 만큼을 빼고 다 가라앉은 높이를 구한다. */
function follow(y, r, f, long) {
  const half = Math.round(3.5 / f * r), n = Math.min(y.length, Math.round(long * r)), re = new Float64Array(n), im = new Float64Array(n), win = [];
  for (let i = 0; i < n; i++) { re[i] = y[i] * Math.cos(TAU * f * i / r); im[i] = -y[i] * Math.sin(TAU * f * i / r); }
  let sum = 0;
  for (let i = -half; i <= half; i++) { const v = 1 + Math.cos(Math.PI * i / (half + 1)); win.push(v); sum += v; }
  const t = [], amp = [], phase = [];
  for (let c = half + Math.round((n > .3 * r ? .05 : .015) * r), wrap = 0; c + half < n; c += HOP) {
    let a = 0, b = 0;
    for (let i = -half; i <= half; i++) { a += win[i + half] * re[c + i]; b += win[i + half] * im[c + i]; }
    let p = Math.atan2(b, a) + wrap;
    const last = phase.at(-1) ?? p, turn = Math.round((last - p) / TAU) * TAU;
    p += turn; wrap += turn;
    t.push(c / r); amp.push(Math.hypot(a, b) / sum); phase.push(p);
  }
  if (t.length < 12) return null;
  const top = Math.max(...amp), w = amp.map(v => (v / top) ** 1.5), gap = HOP / r, all = w.reduce((a, b) => a + b);
  let run = 0;
  const rows = w.map((v, i) => [1, TAU * (t[i] - t[0]), TAU * (run += (amp[i] / top) ** 2 * gap)]);
  const fit = (m, ridge) => { // 가중 최소제곱
    const M = Array.from({ length: m }, (_, p) => [...Array.from({ length: m }, (_, q) => rows.reduce((s, x, i) => s + w[i] * x[p] * x[q], 0) + (p === 2 && q === 2 ? ridge : 0)), rows.reduce((s, x, i) => s + w[i] * x[p] * phase[i], 0)]);
    for (let p = 0; p < m; p++) for (let q = 0; q < m; q++) if (q !== p) { const k = M[q][p] / M[p][p]; for (let z = p; z <= m; z++) M[q][z] -= k * M[p][z]; }
    const s = M.map((x, p) => x[m] / x[p]), miss = Math.sqrt(rows.reduce((e, x, i) => e + w[i] * (phase[i] - x.reduce((v, k, p) => v + k * (s[p] ?? 0), 0)) ** 2, 0) / all);
    return { off: s[1], bend: s[2] ?? 0, miss };
  };
  let best = fit(3, 0);
  best = fit(3, all * (best.miss / (.03 * f)) ** 2); // 잡음이 클수록 끌림을 덜 믿는다
  if (best.bend < 0 || best.bend > .1 * f) best = fit(2, 0);
  const at = q => amp[Math.floor(q * (amp.length - 1))], early = amp.slice(0, Math.ceil(amp.length / 3));
  return { hz: f + best.off, bend: best.bend, miss: best.miss, falls: 20 * Math.log10(top / Math.max(at(1), 1e-9)), first: Math.max(...early) >= top * .9, long: t.at(-1) - t[0] };
}

/**
 * 북을 한 번 친 소리(친 순간부터 반 초)의 높이.
 * x는 createEar가 잘라 준 것. lo~hi: 그 북과 헤드에서 나올 수 있는 높이, near: 이미 찾은 높이(guess면 권하는 높이일 뿐), tight: near의 둘레만 볼 것, spot: 'lug' | 'center'
 * → { hz, sure(0~1) } 또는 null(북소리가 아니거나 또렷하지 않음)
 */
export function strikePitch(x, rate, range) {
  const [y, r] = thin(x, rate), skip = Math.round(.015 * r), body = y.subarray(skip, skip + Math.round(.35 * r));
  if (body.length < .08 * r) return null;
  // 북은 치자마자 가장 크고 곧장 줄어들며, 배음이 고르지 않다. 말소리와 다른 악기는 그렇지 않다.
  const power = (a, b) => { const part = y.subarray(Math.round(a * r), Math.round(b * r)); return part.reduce((s, v) => s + v * v, 0) / part.length; };
  if (power(.06, .12) > power(.002, .03) * .9) return null;
  const list = peaks(body, r, 35, 1000), found = pick(list, range);
  if (!found || sung(list, found.hz)) return null;
  let one = follow(y, r, found.hz, .62);
  if (one && Math.abs(one.hz - found.hz) < 20 && Math.abs(one.hz - found.hz) > .5) one = follow(y, r, one.hz, .62) ?? one;
  if (!one || Math.abs(one.hz / found.hz - 1) > .08 || !one.first || one.falls < 6 * one.long) return null;
  // 나사가 고르지 않으면 한 배음이 두 높이로 갈라져 서로 맥놀이를 한다. 그때는 위상이 휘므로 봉우리를 믿는다. 끌림이 크면 가라앉은 뒤의 봉우리를.
  const split = Math.min(1, Math.max(0, one.miss - .3) / .4), rest = y.subarray(Math.round(.13 * r), Math.round(.5 * r));
  const calm = split && one.bend > .012 * one.hz && rest.length > .2 * r ? peaks(rest, r, Math.floor(found.hz * .92), Math.ceil(found.hz * 1.06)).sort((a, b) => b.db - a.db)[0]?.hz ?? found.hz : found.hz;
  const sure = (1 - .6 * split) * Math.min(1, (found.clear - 6) / 14) * Math.min(1, one.long / .2);
  return sure < .12 ? null : { hz: one.hz + (calm - one.hz) * split, sure };
}

const FRAME = 128, HOLD = .5;
/**
 * 이어지는 마이크 소리에서 북을 친 순간을 찾는다. push(소리 조각)를 부르면, 한 번 친 소리가 모일 때마다 onhit(소리)이 불린다.
 * 크기를 미리 정해 두지 않고 바로 앞의 조용함에 견주므로 여리게 쳐도, 아이폰이 소리 크기를 저절로 바꿔도 잡는다.
 */
export function createEar(rate, onhit, onloud = () => {}) {
  const lag = Math.max(4, Math.round(.03 * rate / FRAME)), gap = Math.round(.09 * rate / FRAME), hold = Math.round(HOLD * rate), pre = Math.round(.004 * rate), ease = 1 - Math.exp(-TAU * 90 / rate);
  let keep = new Float32Array(hold * 3), size = 0, frames = [], floor = null, count = 0, slow = 0, start = -1, top = 0, wait = 0;
  const end = (stop = size) => { const at = Math.max(0, start - pre), x = keep.slice(at, Math.min(stop, at + hold + pre)); start = -1; if (x.length > .1 * rate) onhit(x); };
  return function push(block) {
    if (size + block.length > keep.length) { // 앞에서부터 버린다
      const cut = Math.min(size, start >= 0 ? Math.max(0, start - pre) : Math.max(0, size - hold));
      keep.copyWithin(0, cut, size); size -= cut; count -= cut; if (start >= 0) start -= cut;
    }
    keep.set(block, size); size += block.length;
    for (; count + FRAME <= size; count += FRAME) {
      let sum = 0;
      for (let i = count; i < count + FRAME; i++) { slow += (keep[i] - slow) * ease; sum += (keep[i] - slow) ** 2; } // 웅웅거리는 낮은 소음과 멈춘 전압을 뺀다
      const now = Math.sqrt(sum / FRAME) + 1e-7, before = frames.length ? Math.max(...frames.slice(-lag, -1)) : now;
      floor = floor === null ? now : now < floor ? floor + (now - floor) * .2 : floor * 1.004;
      frames.push(now); if (frames.length > lag) frames.shift();
      wait--;
      if (now > before * 2 && now > floor * 4 && now > 3e-5 && (wait <= 0 || now > top * 2)) {
        if (start >= 0 && wait <= 0) end(count - 2 * pre);
        start = count; top = 0; wait = gap; onloud();
      }
      if (start >= 0) top = Math.max(top, now);
      if (start >= 0 && count - start >= hold) end();
    }
  };
}
