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

/** 북을 한 번 친 소리에서 가장 강한 울림의 높이. 북은 배음이 고르지 않아 봉우리를 직접 찾는다. */
export function drumPitch(x, rate, { lo = 60, hi = 500 } = {}) {
  let size = 1;
  while (size < x.length) size *= 2;
  size *= 4;
  const re = new Float64Array(size), im = new Float64Array(size);
  for (let i = 0; i < x.length; i++) re[i] = x[i] * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / (x.length - 1)));
  fft(re, im);
  const mag = i => Math.hypot(re[i], im[i]);
  let best = 0, top = 0;
  for (let i = Math.ceil(lo * size / rate); i <= hi * size / rate; i++) if (mag(i) > top) { top = mag(i); best = i; }
  if (!best || top < 0.5) return null;
  const [a, b, c] = [mag(best - 1), top, mag(best + 1)].map(v => Math.log(v + 1e-12));
  return (best + (a - c) / (2 * (a - 2 * b + c))) * rate / size;
}

function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) [re[i], re[j]] = [re[j], re[i]];
  }
  for (let len = 2; len <= n; len *= 2) {
    const a = -2 * Math.PI / len, half = len / 2;
    for (let k = 0; k < half; k++) {
      const wr = Math.cos(a * k), wi = Math.sin(a * k);
      for (let i = k; i < n; i += len) {
        const p = i + half, tr = re[p] * wr - im[p] * wi, ti = re[p] * wi + im[p] * wr;
        re[p] = re[i] - tr; im[p] = im[i] - ti;
        re[i] += tr; im[i] += ti;
      }
    }
  }
}
