// 닳은 자국. 자국의 자리와 생기는 때는 악기마다 고유한 번호(seed)로 처음부터 정해져 있고, 닳을수록 하나씩 드러난다.
// 그래서 먼저 난 자국은 옮겨지지도 옅어지지도 않는다. 화면 없이 셈만 하고, 색과 빛은 surface.js의 셰이더가 정한다.
// 나오는 것은 판 두 장: 높이판(normalMap)과 때판(bumpMap 자리에 넣는다. 그 이름의 셈은 쓰지 않는다).
//   헤드의 때판 R 때 · G 하얗게 뜬 자리 · B 틈까지의 거리 · A 겹 사이가 벌어지거나 오일이 밀려난 몫. 높이판의 A는 코팅이 벗겨진 몫(.5–1)
//   카우벨의 때판 R 녹 · G 나무가 묻은 자리 · B 틈까지의 거리 · A 칠이나 도금이 벗겨진 몫
import { Relief, headField, bellField, noise, rolls, GAP } from './surface.js';

const { PI, sin, cos, atan2, hypot, min, max, abs, exp, floor, sqrt } = Math, clamp = v => min(1, max(0, v)), soft = v => { v = clamp(v); return v * v * (3 - 2 * v); };
/** 닳은 정도 w에서, from에 생긴 자국이 span 동안 자란 몫 */
const grown = (w, from, span) => soft((w - from) / span);
const SIZE = 512; // 판의 한 변. 무늬도 같은 칸이라 사이를 잇지 않고 바로 읽는다

// ── 누구에게나 같은 무늬: 악기마다 다른 자리를 떼어 쓴다 ──
const still = {}, once = (key, make) => (still[key] ??= make());
/** 부드러운 얼룩. 큰 것과 잔 것 */
const clouds = () => once('clouds', () => [[71, 9, 4], [83, 34, 3]].map(([s, f, oct]) => { const n = noise(s), a = new Float32Array(SIZE * SIZE); for (let i = 0; i < a.length; i++) a[i] = clamp(.5 + (n((i % SIZE) / SIZE, floor(i / SIZE) / SIZE, f, f, oct) - .5) * 1.9); return a; }));
/** 칠 조각. 조각마다 떨어지는 때가 다르고, 저마다 가운데부터 벗겨진다 */
const flakes = () => once('flakes', () => {
  const next = rolls(97), a = new Float32Array(SIZE * SIZE).fill(9);
  for (const [cell, from, rim] of [[11, .1, .62], [4.6, .34, .5]]) { // 큰 조각, 그 사이의 부스러기
    const n = floor(SIZE / cell), q = SIZE / n, at = Array.from({ length: n * n }, () => [next(), next(), next() ** .8, next() * PI, .55 + next() * .45]);
    for (let y = 0, i = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++, i++) {
      const cx = floor(x / q), cy = floor(y / q); let best = 9, second = 9, who = null;
      for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) { const p = at[((cy + j + n) % n) * n + (cx + k + n) % n], dx = x / q - cx - k - p[0], dy = y / q - cy - j - p[1], c = cos(p[3]), s = sin(p[3]), a0 = dx * c + dy * s, b0 = (dy * c - dx * s) / p[4], d = max(abs(a0) * (a0 > 0 ? 1.25 : .9), abs(a0 * .42 + b0 * .9), abs(a0 * .62 - b0 * .78)); if (d < best) { second = best; best = d; who = p; } else if (d < second) second = d; }
      a[i] = min(a[i], from + who[2] * .75 + rim * best / (best + second) * 1.5);
    }
  }
  return a;
});

// ── 자국 하나 ─────────────────────────────────────────
/** 길쭉하게 문질러진 자국을 field에 얹는다. 겹칠수록 짙어지되 1을 넘지 않는다. (x, y)는 가운데(mm), len과 wide는 반지름 */
function smear(relief, field, u, v, len, wide, turn, bend, a) {
  const c = cos(turn), s = sin(turn), m = len + wide * 2;
  relief.near(u, v, m, m, (i, x, y) => { const p = (x * c + y * s) / len; if (p < -1 || p > 1) return; const q = (y * c - x * s) / wide - bend * p * p; if (q < -2 || q > 2) return; field[i] += (1 - field[i]) * a * (1 - p * p) * exp(-q * q * 1.7); });
}
/** 꺾인 선에서 reach 안에 든 칸마다 가장 가까운 거리와 그 자리(0–1)를 적는다. gap에는 틈의 가장자리까지 남은 거리 */
function follow(relief, line, half, reach, put) {
  const n = line.length - 1, [W, H] = relief.mm;
  for (let k = 0; k < n; k++) {
    const [ax, ay] = line[k], [bx, by] = line[k + 1], dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1, m = sqrt(l2) / 2 + reach + max(half(k / n), half((k + 1) / n));
    relief.near((ax + bx) / 2 / W, (ay + by) / 2 / H, m, m, (i, x, y) => { const f = clamp(((x + dx / 2) * dx + (y + dy / 2) * dy) / l2), d = hypot(x + dx / 2 - f * dx, y + dy / 2 - f * dy), t = (k + f) / n; if (d - half(t) < reach) put(i, d, t); });
  }
}
/** a에서 b까지 구불구불 가는 선. wave는 S자의 크기, kink는 한 번 꺾이는 크기, jag는 잔 떨림(mm) */
function wander([ax, ay], [bx, by], next, { n = 40, wave = 0, kink = 0, at = .4, jag = .7 }) {
  const dx = bx - ax, dy = by - ay, l = hypot(dx, dy), nx = -dy / l, ny = dx / l, out = []; let drift = 0;
  for (let i = 0; i <= n; i++) { const t = i / n, end = sin(PI * t) ** .5; drift = drift * .72 + (next() * 2 - 1) * jag; const off = wave * sin(2 * PI * t) * (1.15 - .3 * t) + kink * max(0, 1 - abs(t - at) / .2) + drift * end; out.push([ax + dx * t + nx * off, ay + dy * t + ny * off]); }
  return out;
}

// ── 헤드 ──────────────────────────────────────────────
/** 찢어질 길. 처음부터 정해져 있어서, 끝이 가까우면 그 길을 따라 하얗게 뜨고 실금이 간다. 자리는 헤드의 가운데에서 잰 mm */
function tearOf(next, r, { kick, dot, clear }, [cx, cy]) {
  const side = next() > .5 ? 1 : -1, a = next(), b = next(), c = next(), d = next();
  if (kick) { // 비터가 닿는 둥근 자리의 가장자리를 따라 갈라지다가 바깥으로 빠져나간다
    const from = PI / 2 + side * (2.5 + a * .7), k0 = 25 + b * 7, line = []; let drift = 0;
    for (let i = 0; i <= 44; i++) { const t = i / 44, out = max(0, (t - .42) / .58), q = from - side * (min(t, .62) * 3.1 + out * .22), k = k0 + (r * (.40 + c * .10) - k0) * out ** 1.35; drift = drift * .7 + (next() * 2 - 1) * (.6 + d * .3); line.push([cx + cos(q) * (k + drift), cy + sin(q) * (k + drift)]); }
    return [{ line, wide: r * .026, peak: .58, from: .22 }];
  }
  if (dot) { // 도트의 가장자리를 따라가다가 바깥으로 빠져나간다
    const from = PI / 2 - side * (.9 + a * .5), line = []; let drift = 0;
    for (let i = 0; i <= 44; i++) { const t = i / 44, out = max(0, (t - .5) / .5) ** 1.5, q = from + side * (t * 1.55 + out * .12), k = r * (dot + .008 + (.80 + b * .05 - dot) * out); drift = drift * .7 + (next() * 2 - 1) * .7; line.push([cos(q) * (k + drift), sin(q) * (k + drift)]); }
    return [{ line, wide: r * .030, peak: .62, from: .2 }];
  }
  const q = side > 0 ? -.25 + a * 1.15 : PI + .25 - a * 1.15, back = q + PI + (b - .5) * .7, near = r * (.20 + c * .10), far = r * (.74 + d * .12); // 글자가 있는 먼 쪽으로는 가지 않는다
  const line = wander([cx + cos(back) * near, cy + sin(back) * near], [cos(q) * far, sin(q) * far], next, { n: 44, wave: r * (clear ? .018 : .038) * side, kink: r * (clear ? .035 : .022) * -side, at: .36, jag: clear ? .5 : .7 });
  return [{ line, wide: r * .031, peak: .64, from: .27 }];
}
/** 모형과 그림이 같이 쓰는 문. spec은 shapes.js의 헤드에 겹(ply)을 더한 것, r은 반지름(m), wear는 S.wornLook. 새것이면 null */
export const filmOf = (spec, r, wear, size) => ['head', { seed: wear.seed ?? 1, wear: +wear, r: r * 1000, film: spec.film, ply: spec.ply ?? 1, oil: Boolean(spec.tint), dot: spec.dot ?? spec.patch ?? 0, kick: r > .22, size }];
export const wornFilm = (spec, r, wear, size) => (wear > 0 ? cast(...filmOf(spec, r, wear, size)) : null);
/** 찢어진 틈의 반폭. 닳은 자리 쪽은 좁고 바깥으로 가며 가장 벌어졌다가 끝에서 닫힌다 */
export const opened = ({ wide, peak }) => t => { const q = t < peak ? t / peak : (1 - t) / (1 - peak); return wide * sin(PI / 2 * clamp(q)) ** (t < peak ? 1.5 : 1.1); };

/**
 * 헤드 한 장의 닳음. r은 반지름(mm), wear 0(새것)–1(찢어짐). film은 겉(coated, fiberskyn, clear, hazy), ply는 겹, oil은 겹 사이의 오일, dot은 가운데 덧댄 도트의 반지름(반지름 1), kick은 비터로 치는 헤드
 * 나오는 것: height와 stain은 구운 판, dish는 가운데가 꺼진 깊이(mm), tears는 찢어졌을 때 말려 올라간 가장자리의 길
 */
export function wornHead({ seed = 1, wear, r, film = 'coated', ply = 1, oil = false, dot = 0, kick = false, size = SIZE }) {
  const w = +wear, next = rolls(seed), roll = k => (next() * 2 - 1) * k, bell = () => (next() + next() + next() + next() - 2) * .87, relief = headField(r, size), n = size * size, step = SIZE / size, clear = film === 'clear' || film === 'hazy';
  const soot = new Float32Array(n), white = new Float32Array(n), thin = new Float32Array(n), bare = relief.mark, gap = new Float32Array(n).fill(GAP), split = new Float32Array(n), [big, fine] = clouds(), ox = floor(next() * SIZE), oy = floor(next() * SIZE);
  const cx = roll(r * .05), cy = kick ? roll(r * .06) : r * .05 + roll(r * .045), lean = roll(.5), wide = kick ? 30 : r * .185, long = wide * (1.12 + next() * .22), U = x => .5 + x / relief.mm[0], C = cos(lean), I = sin(lean), hand = () => (next() > .44 ? -1.12 : -2.02) + roll(.34); // 오른손과 왼손이 들어오는 두 방향
  const tears = tearOf(next, r, { kick, dot, clear }, [cx, cy]), grain = i => ((floor(i / size) * step + oy) % SIZE) * SIZE + ((i % size) * step + ox) % SIZE; // 아직 나지 않은 자국도 난수는 다 뽑는다. 그래야 닳을수록 자리가 바뀌지 않는다

  if (kick) for (let i = 0; i < 300; i++) { // 펠트가 닿은 둥근 자리. 늘 거의 같은 데를 친다
    const x = cx + bell() * 15, y = cy + bell() * 17, a = .006 + next() * .013, q = 15 + next() * 13, born = i / 300 * .94, k = grown(w, born, .05); if (!k) continue;
    relief.near(U(x), U(y), q * 1.15, q * 1.15, (j, dx, dy) => { const d = hypot(dx, dy) / q; if (d < 1.15) soot[j] += (1 - soot[j]) * a * k * (d < .8 ? .7 : exp(-(((d - .88) / .13) ** 2))); });
  }
  const dashes = kick ? 420 : 2300; // 팁이 닿아 미끄러진 짧은 자국
  for (let i = 0; i < dashes; i++) {
    const far = next() < .26 ? 1.75 : 1, p = bell() * 2 * wide * far * (kick ? 1.5 : 1), q = bell() * 2 * long * far * (kick ? 1.5 : 1), x = cx + p * C - q * I, y = cy + p * I + q * C, turn = kick ? atan2(y - cy, x - cx) + PI / 2 + roll(.5) : hand(), len = 2.2 + next() ** 2 * 8.5, thick = .7 + next() ** 2 * 1.3, bend = roll(1.1), a = .04 + next() ** 3 * .30, born = i / dashes * .95, pale = next(), k = grown(w, born, .03);
    if (!k || hypot(x, y) > r * .93) continue;
    if (clear) smear(relief, pale < .8 ? white : soot, U(x), U(y), len * 1.25, thick * .8, turn, bend, a * k * .72); else smear(relief, soot, U(x), U(y), len, thick, turn, bend, a * k);
  }
  for (let i = 0; i < 26; i++) { // 스틱이 스쳐 지나간 긴 호
    const x = cx + roll(r * .5), y = cy + roll(r * .45), turn = hand() + roll(.5), len = r * (.05 + next() * .13), bend = roll(5), a = .07 + next() * .17, k = grown(w, .05 + i / 26 * .85, .05); if (k && !kick) smear(relief, clear ? white : soot, U(x), U(y), len, .75, turn, bend, a * k);
  }
  for (let i = 0; i < 230; i++) { // 코팅이 먼저 떨어져 나가는 자리
    const x = cx + bell() * 1.7 * wide, y = cy + bell() * 1.7 * long, turn = hand(), len = 1.4 + next() ** 2 * 4, thick = .8 + next() * 1.2, a = .25 + next() * .5, bend = roll(1), k = grown(w, .08 + i / 230 * .8, .06); if (k && !clear) smear(relief, thin, U(x), U(y), len, thick, turn, bend, a * k);
  }
  const pits = kick ? 26 : 150; // 팁이 누른 자국. 겹이 둘이면 넓고 얕다
  for (let i = 0; i < pits; i++) {
    const x = cx + bell() * 2.1 * wide, y = cy + bell() * 2.1 * long, a = (2 + next() * 2.2) * (ply > 1 ? 1.45 : 1) * (kick ? 2.4 : 1), b = a * (.62 + next() * .3), deep = (.035 + next() ** 3 * .30) * (ply > 1 ? .7 : 1) * (kick ? 1.8 : 1), turn = hand(), k = grown(w, .04 + i / pits * .88, .07); if (k) relief.dent(U(x), U(y), a, b, turn, deep * k, 0);
  }

  const dirty = grown(w, 0, .75), rub = max(0, w - .05) * (kick ? 1.5 : 1.42) * (ply > 1 ? .9 : 1), slack = grown(w, .12, .95), haze = grown(w, 0, 1), part = ply > 1 ? grown(w, .28, .8) : 0;
  for (let y = 0, i = 0; y < size; y++) for (let x = 0; x < size; x++, i++) {
    const X = (x + .5 - size / 2) * relief.px[0], Y = (y + .5 - size / 2) * relief.py, dx = X - cx, dy = Y - cy, p = (dx * C + dy * I) / wide, q = (dy * C - dx * I) / long, d = p * p + q * q; if (d > 16) continue;
    const o = grain(i), m = big[o], f = fine[o], hit = exp(-d * .42), near = exp(-d * .16);
    if (!clear) {
      const rim = dot ? .42 * exp(-(((hypot(X, Y) / r - dot) * r / 1.8) ** 2)) : 0; // 도트의 턱에서 코팅이 먼저 닳는다
      bare[i] = .5 + .5 * clamp(((hit + rim) * rub + thin[i] * min(1, hit * 1.6) - .22 - .95 * (m * .55 + f * .45)) / .20);
      soot[i] += (1 - soot[i]) * dirty * exp(-d * .24) * (.10 + .95 * f * m) * (kick ? .5 : 1); relief.z[i] -= (bare[i] - .5) * .09;
    } else { white[i] += (1 - white[i]) * haze * hit * (.05 + .30 * f * m); soot[i] += (1 - soot[i]) * dirty * hit * .10 * m; }
    relief.z[i] -= slack * hit * (.35 + 1.1 * m) * (kick ? 1.5 : .75); // 늘어난 필름은 고르지 않게 꺼진다
    if (part) split[i] = clamp((hit * part * 1.55 - .28 - .75 * big[(o + 90000) % big.length]) / (oil ? .55 : .10)) * .8;
    if (oil) split[i] = max(split[i], .8 * grown(w, 0, .9) * hit * (.55 + .45 * m));
  }

  // 끝이 가까우면 찢어질 길을 따라 하얗게 뜨고, 실금이 가고, 마침내 벌어진다
  const strain = grown(w, .66, .33), hair = grown(w, .84, .17), torn = w >= 1, reach = GAP / 2, path = ({ line }) => line.map(([x, y]) => [x + relief.mm[0] / 2, y + relief.mm[1] / 2]);
  if (strain) for (const t of tears) {
    const line = path(t), open = opened(t), lip = s => 7 * (open(s) / t.wide) ** .7 * .9, from = t.from, run = .03 + .15 * hair;
    follow(relief, line, () => 0, 11, (i, d, s) => { const live = exp(-(((s - from) / .16) ** 2)), v = strain * live * exp(-d / 2.6) * (.35 + .65 * fine[grain(i)]) * .85; white[i] = max(white[i], v); });
    if (torn) follow(relief, line, s => open(s) + lip(s), reach, (i, d, s) => { gap[i] = min(gap[i], d - open(s) - lip(s)); });
    else if (hair) follow(relief, line, () => 0, reach, (i, d, s) => { const past = max(0, abs(s - from) - run) * 260; gap[i] = min(gap[i], hypot(d, past) - .34 * hair * sqrt(max(0, 1 - (abs(s - from) / run) ** 2)) + 1.2 * (1 - grown(w, .84, .06))); });
  }
  const nicks = Array.from({ length: 4 }, () => { const x = cx + bell() * 1.5 * wide, y = cy + bell() * 1.5 * long, a = next() * PI, l = 2.5 + next() * 4; return [next() * .10, wander([x - cos(a) * l, y - sin(a) * l], [x + cos(a) * l, y + sin(a) * l], next, { n: 6, jag: .5 })]; });
  if (!kick) for (const [late, line] of nicks) { const k = grown(w, .82 + late, .1); if (k) follow(relief, path({ line }), () => 0, reach, (i, d, s) => { const live = 1 - (abs(s - .5) * 2) ** 2; gap[i] = min(gap[i], d + .22 - .1 * k * live + (1 - k) * 1.2); white[i] = max(white[i], .7 * k * live * exp(-d / 1.5)); }); }

  const stain = plate(size, size, soot, white, i => .5 + gap[i] / GAP, split);
  return { height: relief.bake({ low: 1.6 }), stain, dish: grown(w, .1, 1.1) * (kick ? 2.6 : 2.2), tears: torn ? tears : [], fields: { soot, white, bare, z: relief.z, gap, split } };
}
const plate = (w, h, a, b, c, d) => { const data = new Uint8Array(w * h * 4); for (let i = 0, o = 0; i < w * h; i++, o += 4) { data[o] = 255 * clamp(a[i]); data[o + 1] = 255 * clamp(b[i]); data[o + 2] = 255 * clamp(c(i)); data[o + 3] = 255 * clamp(d[i]); } return { data, w, h }; };

// ── 미리 셈하기 ───────────────────────────────────────
const kept = new Map(), asked = new Map(), nameOf = (kind, o) => `${kind}${JSON.stringify(o)}`; let helper;
/** 자국 한 벌. 미리 셈해 둔 것이 있으면 그것을 쓴다 */
export function cast(kind, o) { const key = nameOf(kind, o), got = kept.get(key); kept.delete(key); return got ?? (kind === 'head' ? wornHead(o) : wornBell(o)); }
/** 곧 쓸 자국을 화면 뒤에서 셈해 둔다. 뒤에서 돌리지 못하는 기기에서는 바로 끝나고, 쓸 때 그 자리에서 셈한다. */
export function foretell(kind, o) {
  const key = nameOf(kind, o); if (kept.has(key)) return Promise.resolve();
  try { if (helper === undefined) { helper = new Worker(new URL('./wear-worker.js', import.meta.url), { type: 'module' }); const end = key => { asked.get(key)?.done(); asked.delete(key); }; helper.onmessage = ({ data }) => { kept.set(data.key, data.out); if (kept.size > 6) kept.delete(kept.keys().next().value); end(data.key); }; helper.onerror = () => { helper = null; for (const k of [...asked.keys()]) end(k); }; } } catch { helper = null; }
  if (!helper) return Promise.resolve();
  if (!asked.has(key)) { let done; const wait = new Promise(ok => (done = ok)); asked.set(key, { wait, done }); helper.postMessage({ key, kind, o }); }
  return asked.get(key).wait;
}

// ── 카우벨 ────────────────────────────────────────────
const gape = (e, long) => 1.7 * clamp(1 - e / long) ** .8;
/** 깨진 자리: u(e) 틈이 지나는 자리, wide(e) 반폭. e는 입에서 잰 mm */
export const crackAt = ({ line, long, around }) => ({ long, wide: e => gape(e, long), u: e => { const n = line.length - 1, q = clamp((e + 4) / (long + 4)) * n, i = min(n - 1, floor(q)); return .5 + (line[i][0] + (line[i + 1][0] - line[i][0]) * (q - i)) / around; } });
/**
 * 카우벨 한 개의 닳음. mm은 [둘레, 길이], 입은 v = 1, 윗면의 가운데가 u = .5. coat는 무엇이 벗겨지는가: 'paint' 칠, 'copper' 도금, null 맨 쇠
 * crack은 깨진 자리(crackAt으로 읽는다)
 */
export function wornBell({ seed = 1, wear, mm, coat = 'paint', dents = 0, width = 512, height = 256 }) {
  const base = once(`bell:${mm}:${coat === 'paint'}:${dents}:${width}`, () => bellField({ mm, paint: coat === 'paint', dents, w: width, h: height })), relief = new Relief(width, height, { mm }); relief.z.set(base.z); if (dents) relief.mark.set(base.mark); else relief.mark.fill(.5);
  const w = +wear, next = rolls(seed), roll = k => (next() * 2 - 1) * k, bell = () => (next() + next() + next() + next() - 2) * .87, n = width * height, [W, H] = mm, [big, fine] = clouds(), chip = flakes(), ox = floor(next() * SIZE), oy = floor(next() * SIZE), low = -base.z.reduce((a, b) => min(a, b), -1e-6);
  const rust = new Float32Array(n), wood = new Float32Array(n), off = new Float32Array(n), thin = new Float32Array(n), gap = new Float32Array(n).fill(GAP), lx = roll(9), bx = roll(7), be = H * (.26 + next() * .07), across = () => PI / 2 + roll(.55); // 입의 가운데와, 몸통을 치는 자리

  const at = (x, e) => [.5 + x / W, 1 - e / H], spot = () => (next() < .62 ? [lx + bell() * 44, abs(bell()) * 13] : [bx + bell() * 27, be + bell() * 21]); // 거의 입을 치고 가끔 몸통을 친다
  for (let i = 0; i < 520; i++) { const [x, e] = spot(), len = 2.5 + next() ** 2 * 11, thick = .7 + next() * 1.5, turn = across(), a = .05 + next() ** 2 * .3, bend = roll(.6), k = grown(w, i / 520 * .95, .04); if (k) smear(relief, wood, ...at(x, e), len, thick, turn, bend, a * k); }
  for (let i = 0; i < 260; i++) { const [x, e] = spot(), len = 1.2 + next() ** 2 * 5, thick = .6 + next() * 1.1, turn = across(), a = .2 + next() * .5, k = grown(w, .02 + i / 260 * .9, .05); if (k) smear(relief, thin, ...at(x, e), len, thick, turn, 0, a * k); }
  for (let i = 0; i < 44; i++) { // 긁힌 줄
    const x = roll(W * .32), e = next() * H * .8, turn = across() + roll(.7), len = 5 + next() ** 2 * 26, a = .35 + next() * .45, bend = roll(4), k = grown(w, .04 + i / 44 * .88, .04); if (k) { smear(relief, thin, ...at(x, e), len, .42, turn, bend, a * k); relief.scratch(...at(x - cos(turn) * len / 2, e + sin(turn) * len / 2), cos(turn) * len, sin(turn) * len, .5, .05 * k); }
  }
  for (let i = 0; i < 46; i++) { const [x, e] = spot(), a = 2.2 + next() * 3.6, b = a * (.6 + next() * .35), deep = .07 + next() ** 2 * .34, turn = across(), k = grown(w, .06 + i / 46 * .86, .07); if (k) relief.dent(...at(x, e), a, b, turn, deep * k, 0); }

  const rub = max(0, w - .02), old = grown(w, .22, .85), film = coat === 'copper';
  for (let j = 0, i = 0; j < height; j++) for (let x = 0; x < width; x++, i++) {
    const X = ((x + .5) / width - .5) * W, e = (1 - (j + .5) / height) * H, o = ((j + oy) % SIZE) * SIZE + (x + ox) % SIZE, m = big[o], f = fine[o];
    const top = exp(-(((X - lx) / (W * .125)) ** 2)), lip = exp(-e / 5.5) * (.32 + .68 * top) + .62 * exp(-e / 19) * top, body = .44 * exp(-(((X - bx) / 25) ** 2) - ((e - be) / 19) ** 2), edge = .24 * exp(-(((abs(abs(X) - W * .125 * (abs(X) > W * .25 ? 3 : 1))) / 2.6) ** 2)) * (.35 + .65 * (1 - e / H)), hit = min(1, lip * 1.15 + body);
    const wearing = (lip + body + edge) * rub * 1.5 + thin[i] * (.45 + .55 * hit) * (coat ? 1 : .6);
    off[i] = coat === 'paint' ? clamp((wearing - .08 - .78 * chip[o] * (.75 + .5 * m)) / .07) : film ? clamp((wearing - .20 - .55 * clamp(-base.z[i] / low) - .35 * f) / .55) : clamp((wearing - .15 - .4 * f) / .5);
    const calm = clamp(1.05 - 1.5 * (exp(-e / 24) * top + body * 1.7)), spread = clamp((m * .75 + f * .55 - .50) * 2.6);
    rust[i] = coat === 'paint' ? off[i] * old * calm * (.25 + .75 * spread) : old * calm * spread * (film ? .85 : .6) * (.55 + .45 * clamp(-base.z[i] / low + .3));
    if (coat === 'paint') relief.z[i] -= off[i] * .11;
  }

  // 금은 입에서 시작해 안쪽으로 자라고, 끝에 가서 벌어진다
  const hair = grown(w, .86, .15), broke = w >= 1, x0 = (next() > .5 ? 1 : -1) * W * (.070 + next() * .035), full = H * (.40 + next() * .12), way = wander([x0, -4], [x0 + roll(9), full], next, { n: 26, wave: 1.2, jag: .8 }), knot = way[9], twig = wander(knot, [knot[0] - Math.sign(x0) * (10 + next() * 8), knot[1] + 9 + next() * 8], next, { n: 8, jag: .8 });
  const long = broke ? full : full * .62 * hair, wide = e => (broke ? gape(e, full) : .14 * hair * clamp(1 - e / max(1, long)) ** .5), on = line => line.map(([x, e]) => [W / 2 + x, H - e]);
  if (hair && coat === 'paint') follow(relief, on(way), () => 0, 12, (i, d, s) => { // 금이 간 자리에서는 칠이 들뜨고, 깨질 때 우수수 떨어진다
    const o = ((floor(i / width) + oy) % SIZE) * SIZE + ((i % width) + ox) % SIZE, more = clamp(((broke ? 1.6 - .75 * s : 1.05 * hair * clamp((long + 5 - s * full) / 10)) * exp(-d / 6.5) - .30 - .55 * chip[o]) / .09) - off[i]; if (more > 0) { off[i] += more; relief.z[i] -= more * .11; }
  });
  if (hair) {
    follow(relief, on(way), () => 1.7, GAP / 2, (i, d, s) => { const e = -4 + s * (full + 4), past = max(0, e - long); gap[i] = min(gap[i], hypot(d, past) - wide(max(0, e))); });
    const k = broke ? 1 : grown(w, .95, .05); if (k) follow(relief, on(twig), () => 0, GAP / 2, (i, d, s) => { gap[i] = min(gap[i], d - (broke ? .5 : .08) * k * (1 - s) ** .6 + (1 - k) * 1.5); });
  }
  const plane = relief.bake(); for (let i = 0; i < n; i++) plane.data[i * 4 + 2] = 255 * clamp(min(1 + base.z[i] / low, 1 + (relief.z[i] - base.z[i]) / 1.6)); // 패인 그늘은 새것의 그늘에서 이어진다
  return { height: plane, stain: plate(width, height, rust, wood, i => .5 + gap[i] / GAP, off), crack: broke ? { line: way, long: full, around: W } : null, fields: { rust, wood, off, z: relief.z, gap } };
}
