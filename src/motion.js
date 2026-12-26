// 악보를 드러머의 두 손과 두 발의 움직임으로 바꾼다. 화면도 three.js도 모른다.
//
// 쓰는 법
//   const plan = planMotion(score, { targets, bpm, lead, grips, loops });
//   const body = new Player(plan);
//   매 프레임: const p = body.at(pos, bpm, now);   멈췄을 때: const p = body.rest(now);
//
// 단위와 축: 미터, 초, 도(°), 틱(pattern.js, 4분음표 = 840). +x 오른쪽, +y 위, +z 드러머 쪽(models.js와 같다). 손은 'R', 'L'.
//
// planMotion에 넣는 것
//   score    scoreOf(item)이 준 악보. 고치지 않는다
//   targets  { snare: { x, y, z, nx, ny, nz, r }, hihat, ride, crash, tom1, tom2, kick } 치는 면의 가운데, 바깥으로 향한 단위 법선, 반지름.
//            심벌의 가운데는 모형의 원점(벨이 시작하는 높이), 하이햇은 닫혔을 때. 없는 악기는 KIT의 자리를 쓴다
//   bpm      손순서를 정할 빠르기. 치는 동안 빨라진다면(arch) 가장 빠른 값을 넣는다
//   lead     'L'이면 왼손이 심벌을 맡고 필인을 시작한다. 악보에 적힌 손은 언제나 그대로 둔다
//   grips    { R, L } 'thumb'(기본) | 'german' | 'american' | 'french' | 'traditional'
//   loops    몇 번 되풀이하고 끝나는가
// plan
//   impulses score.hits와 같은 순서로 [{ at, early, limb: 'R'|'L'|'RF'|'LF', hand, part, art, type, role, force, note, x, y, z, vx, vy, vz }]
//            정확한 때는 at틱보다 early초 앞. x, y, z는 팁이 닿는 곳, v는 스틱이 때리는 방향(단위 벡터)
//            type: full down tap up / role: ghost accent double triple buzz grace flam rimshot cross tip shank bell crash 또는 ''
//   between(from, to, bpm, fn)  두 위치 사이의 타격마다 fn(impulse, pos). 북의 타수를 셀 때 쓴다
//   sample(pos, bpm, out)       기억 없이 한 순간만 계산한다(미리 보기, 시험). out은 blank()
// Player
//   at(pos, bpm, now)  pos는 처음부터 이어서 센 틱(둘째 바퀴의 첫 박 = score.ticks), 예비박은 음수. now는 초(오디오 시계)
//                      빠르기나 위치가 갑자기 바뀌면 다음 타격 전까지 부드럽게 이어 붙인다
//   rest(now)          마지막에 있던 악기 위 2cm로 살며시 내려앉는다
//   moving             움직이는 중인가. 아니면 다시 그리지 않아도 된다
// positionAt(ev, ahead, now, score)  Runner가 알린 마지막 음과 아직 줄 서 있는 음들(runner.queue)에서 pos를 구한다
// 돌려주는 것(언제나 같은 객체를 다시 쓴다)
//   R, L: x y z 팁 / dx dy dz 손에서 팁으로 향한 단위 벡터 / gx gy gz 스틱을 쥔 점(팁에서 GRIP m) / height 면에서 팁까지(m)
//         shoulder elbow turn wrist stick 쉬는 자세에서 더 움직인 각도: 어깨 앞으로, 팔꿈치 굽힘, 손바닥이 위를 보는 쪽,
//         손등 쪽으로 젖힘, 손 안에서 스틱이 도는 각도(팁이 위로 +). 팁과 방향이 먼저이고 각도는 풀이를 돕는 귀띔이다
//         open 남는 손가락 0 감김 .. 1 펴짐 / firm 쥐는 힘 0..1 / turnOut 손이 할 일을 하느라 몸통을 돌리는 각도
//         part art role 다음에(없으면 마지막에) 치는 악기와 주법 / until 다음 타격까지 초(없으면 Infinity)
//   RF: beater -0.2 뒤로 .. 0 쉼 .. 1 헤드에 닿음, pedal 0 올라옴 .. 1 밟음, heel 뒤꿈치 높이(m)
//   LF: pedal, heel
//   hat: 하이햇이 벌어진 정도 0 닫힘 .. 1 열림. 윗심벌은 hat × HAT_OPEN m만큼 올라간다
//   torso: turn(+ 오른쪽), lean(+ 앞으로) 도
import { Q } from './pattern.js';

export const GRIP = .276, HAT_OPEN = .022;
const { sin, cos, atan2, asin, hypot, sqrt, tanh, min, max, abs, round, floor, PI } = Math;
const RAD = 180 / PI, HOVER = .02;
const clamp = (v, a = 0, b = 1) => min(b, max(a, v)), mix = (a, b, u) => a + (b - a) * u;
const ease = u => { u = clamp(u); return u * u * u * (10 - u * (15 - 6 * u)); };
/** 급한 이동: 가운데를 고른 빠르기로 지나 가장 빠른 순간을 낮춘다 */
const dash = u => { u = clamp(u); const r = .3, v = 1 / (1 - r), k = u < r ? u : u > 1 - r ? 1 - u : r, d = v * (k * k * k / (r * r) - k ** 4 / (2 * r ** 3)); return u < r ? d : u > 1 - r ? 1 - d : v * (u - r / 2); };
const face = (x, y, z, r, lean, turn) => ({ x, y, z, r, nx: sin(lean / RAD) * sin(turn / RAD), ny: cos(lean / RAD), nz: sin(lean / RAD) * cos(turn / RAD) });
/** 처음 놓이는 자리(gear.js의 SPOTS와 같다) */
export const KIT = {
  snare: face(-.21, .615, .06, .178, 5, 22), tom1: face(-.075, .815, -.40, .165, 22, 8), tom2: face(.475, .60, -.03, .178, 5, -37),
  hihat: face(-.62, .858, -.14, .178, 3, 18), crash: face(-.40, 1.20, -.60, .203, 21, 22), ride: face(.66, .99, -.44, .254, 22, -24),
  kick: { x: .02, y: .30, z: -.36, r: .28, nx: 0, ny: 0, nz: 1 },
};
const ELBOW = { R: [.27, .46], L: [-.27, .46] }, SHOULDER = { R: [.19, .58], L: [-.19, .58] };
const FOOT = { kick: 'RF', pedal: 'LF' }, PLATE = { hihat: 1, ride: 1, crash: 1, splash: 1, china: 1 };
const other = h => (h === 'R' ? 'L' : 'R');

// ── 잰 곡선 ───────────────────────────────────────────
// 한 손이 한 번 치고 다음을 칠 때까지 팁의 높이(가장 높을 때 1). 전문 연주자를 잰 값이다(research/motion.json: dahl_survey, isps2011).
/** 고르게 놓인 점을 부드럽게 잇는다. 점 사이에서 튀지 않는다. */
function curve(y) {
  const n = y.length - 1, d = y.slice(1).map((v, i) => v - y[i]), m = y.map((_, i) => (i === 0 ? 1.5 * d[0] - .5 * d[1] : i === n ? 1.5 * d[n - 1] - .5 * d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i])));
  return u => {
    const q = clamp(u) * n, i = min(n - 1, floor(q)), t = q - i, a = t * t * (3 - 2 * t), b = t * (1 - t);
    return y[i] * (1 - a) + y[i + 1] * a + b * (m[i] * (1 - t) - m[i + 1] * t);
  };
}
const FAST = curve([0, .12, .24, .36, .47, .58, .68, .77, .85, .91, .96, .99, 1, .97, .90, .80, .67, .50, .33, .14, 0]); // 195ms마다
const EVEN = curve([0, .14, .26, .36, .45, .53, .60, .69, .78, .86, .93, .98, 1, .98, .93, .86, .74, .59, .41, .19, 0]); // 500ms마다
// 1200ms마다 칠 때는 봉우리가 둘이다. 튀어 오른 것과 다음을 위해 드는 것을 따로 둔다.
const REBOUND = curve([0, .39, .67, .85, .98, 1, .86, .62, .33, .09, 0]), LIFT = curve([0, .04, .19, .45, .70, .90, .99, .98, .89, .72, .41, 0]);
const SLOW = 1.2, BACK = .6, UP = .66;
/** 관절은 팁처럼 꺾이지 않는다. 같은 때에 가장 높고 양 끝에서 멈추는 둥근 언덕 */
const hump = (u, top) => (u <= 0 || u >= 1 ? 0 : sin(PI / 2 * (u < top ? u / top : (1 - u) / (1 - top))) ** 2);

// 한 손이 치는 간격(초)에 따른 관절의 몫(팔, 손목, 손 안의 스틱)과 먼저 움직이는 시간(팔꿈치, 손목)
const PACE = [
  [.075, .03, .27, .70, .018, .010], [.125, .03, .30, .67, .018, .010], [.15, .04, .36, .60, .018, .010], [.1875, .06, .44, .50, .018, .010],
  [.25, .10, .50, .40, .028, .012], [.3, .13, .54, .33, .035, .013], [.375, .17, .54, .29, .044, .015], [.5, .22, .55, .23, .055, .017], [1.2, .37, .50, .13, .112, .025],
];
function pace(g, k) {
  let i = 1;
  while (i < PACE.length - 1 && PACE[i][0] < g) i++;
  return mix(PACE[i - 1][k], PACE[i][k], clamp((g - PACE[i - 1][0]) / (PACE[i][0] - PACE[i - 1][0])));
}
// 주법의 몫: 어깨, 팔꿈치, 팔 돌림, 손목, 손 안의 스틱
const SHARE = {
  crash: [.18, .40, .05, .30, .07], shank: [0, .34, .05, .50, .11], tip: [0, .05, .05, .58, .32], ridetip: [.02, .08, .10, .45, .35], bell: [.02, .25, .08, .45, .20],
  cross: [0, .20, .10, .70, 0], buzz: [0, .45, .02, .35, .18], rimshot: [.03, .40, .02, .48, .07], trad: [0, .08, .65, .12, .15],
  double: [0, .02, .01, .27, .70], triple: [0, .02, .01, .17, .80], ghost: [0, 0, .03, .47, .50],
};
const LEVER = [.70, .65, .30, .395, GRIP], TRAD_TURN = .195; // 관절에서 팁까지(m)
const PITCH = { rimshot: -2, cross: 2, shank: 6, crash: 20, bell: -12, buzz: -10 }; // 닿을 때 면과 스틱의 각도. 나머지는 -8

/** 심벌의 불룩한 겉면이 원점보다 얼마나 높은가(models.js의 plate와 같은 모양) */
function skin(part, r, q) {
  if (!PLATE[part]) return 0;
  const b = r * .21, up = part === 'hihat' ? .012 : 0;
  return up + (q < b ? b * .55 * max(0, cos(q / b * PI / 2)) ** .8 : -r * .075 * ((q - b) / (r - b)) ** 1.35);
}
/** 씨앗이 있는 흔들림 -1..1. 같은 타격은 언제 물어도 같다. */
const wobble = (i, k) => { const v = sin(i * 127.1 + k * 311.7 + 7.3) * 43758.5453; return (v - floor(v)) * 2 - 1; };

// ── 어디를 치나 ───────────────────────────────────────
function spot(targets, part, hand, role) {
  const T = targets[part] ?? targets.snare, [ex, ez] = ELBOW[hand], side = hand === 'R' ? 1 : -1, plate = PLATE[part];
  const flat = (x, z) => { const y = -(x * T.nx + z * T.nz) / T.ny, l = hypot(x, y, z); return [x / l, y / l, z / l]; }; // 면을 따라가는 방향
  const spin = (x, z, a) => [x * cos(a) - z * sin(a), x * sin(a) + z * cos(a)];
  const [hx, hz] = role === 'cross' ? [side * -.57, -.82] : spin(T.x - ex, T.z - ez, side * (part === 'hihat' && hand === 'R' ? 0 : -5) / RAD);
  const f = flat(hx, hz), to = flat(...(part === 'hihat' ? spin(ex - T.x, ez - T.z, side * -15 / RAD) : [ex - T.x, ez - T.z])), me = flat(-T.x, .62 - T.z), wide = flat(side, 0);
  let a = to, q = .6 * T.r, up = 0, w = 0;
  if (role === 'cross') { a = f; q = T.r + .035; up = .014; }
  else if (role === 'rimshot') { a = f; q = -(T.r - .08); }
  else if (role === 'bell') { q = .04; }
  else if (role === 'shank') { q = T.r - .05; up = .008; }
  else if (role === 'crash') { q = T.r - .055; up = .02; }
  else if (!plate) { a = me; q = part === 'snare' ? (role === 'ghost' ? .012 : 0) : .15 * T.r; w = part === 'snare' ? .018 : .03; }
  const h = up + (role === 'cross' ? 0 : skin(part, T.r, abs(q)));
  const p = k => [T.x, T.y, T.z][k] + a[k] * q + wide[k] * w + [T.nx, T.ny, T.nz][k] * h;
  const [x, y, z] = [p(0), p(1), p(2)], pitch = (PITCH[role] ?? -8) / RAD, reach = hypot(x - f[0] * GRIP - SHOULDER[hand][0], z - f[2] * GRIP - SHOULDER[hand][1]);
  const angle = atan2(x + .1, .62 - z) * RAD;
  return { part, x, y, z, nx: T.nx, ny: T.ny, nz: T.nz, fx: f[0], fy: f[1], fz: f[2], pitch, turn: clamp(angle * .3 * (angle * side < 0 && part !== 'hihat' && part !== 'snare' ? 1.7 : 1), -24, 24), lean: 5 + 10 * clamp(reach - .55, 0, .5), glance: role === 'crash' ? 1 : 0, ox: to[0], oy: to[1], oz: to[2] };
}

/** 두 자리 사이를 날아갈 때 테와 심벌을 넘으려면 얼마나 더 떠야 하나 */
function clearance(targets, a, b) {
  if (a.part === b.part) return .015;
  let up = .02 + .05 * min(1, hypot(a.x - b.x, a.z - b.z) / .5);
  for (let i = 1; i < 24; i++) {
    const u = i / 24, s = ease(u), v = height01(a, b, u), hill = sin(PI * u) ** 2;
    for (const back of [0, .1, .2]) {
      const x = mix(a.x - a.fx * back, b.x - b.fx * back, s), z = mix(a.z - a.fz * back, b.z - b.fz * back, s), y = mix(a.y - sin(a.pitch) * back, b.y - sin(b.pitch) * back, v);
      for (const part in targets) {
        if (back && (part === a.part || part === b.part)) continue;
        const T = targets[part], dx = x - T.x, dz = z - T.z, q = hypot(dx, dz);
        if (part === 'kick' || q > T.r + .02) continue;
        const need = T.y - (dx * T.nx + dz * T.nz) / T.ny + .015 + .03 * min(1, hill * 3) - y;
        if (need > 0 && need < .3 && hill > .12) up = max(up, min(.2, need / hill));
      }
    }
  }
  return up;
}
// 올라갈 때는 먼저 뜨고, 내려갈 때는 옆으로 다 간 다음에 내려온다
const height01 = (a, b, u, rush = 0) => { const v = b.y > a.y ? u * mix(1.4, 1.1, rush) : 1 - (1 - u) * mix(1.39, 1.1, rush); return glide(v, rush); };
const glide = (u, rush) => (rush ? mix(ease(u), dash(u), rush) : ease(u));

/** 두 스틱 사이의 가장 가까운 거리 */
function apart(p, q) {
  const LONG = .406, rx = p.x - q.x, ry = p.y - q.y, rz = p.z - q.z, b = p.dx * q.dx + p.dy * q.dy + p.dz * q.dz, c = -(p.dx * rx + p.dy * ry + p.dz * rz), f = -(q.dx * rx + q.dy * ry + q.dz * rz), den = 1 - b * b;
  let s = den > 1e-6 ? clamp((b * f - c) / den, 0, LONG) : 0, t = clamp(b * s + f, 0, LONG); s = clamp(b * t - c, 0, LONG);
  return hypot(rx - p.dx * s + q.dx * t, ry - p.dy * s + q.dy * t, rz - p.dz * s + q.dz * t);
}

/** 팁과 손 가운데 더 멀리 가야 하는 쪽의 거리 */
const reach = (a, b) => max(hypot(a.x - b.x, a.y - b.y, a.z - b.z), hypot(a.x - a.fx * GRIP - b.x + b.fx * GRIP, a.y - a.fy * GRIP - b.y + b.fy * GRIP, a.z - a.fz * GRIP - b.z + b.fz * GRIP));

// ── 누가 치나 ─────────────────────────────────────────
const given = h => (h.hand === 'R' || h.hand === 'L' ? h.hand : null); // 칸 악보의 st에는 '.'도 들어온다
/** score.hits마다 'R' | 'L' | 'RF' | 'LF'. 악보에 손이 적혀 있으면 따르고, 없으면 드러머처럼 고른다. */
export function planHands(score, { targets = KIT, bpm = 100, lead = 'R' } = {}) {
  const all = { ...KIT, ...targets }, spt = 60 / bpm / score.meter.pulse, span = score.ticks * spt, off = other(lead);
  const limbs = score.hits.map(h => FOOT[h.part] ?? null), slots = [], where = {};
  const place = (part, hand) => (where[part + hand] ??= spot(all, part, hand, part === 'crash' ? 'crash' : ''));
  score.hits.forEach((h, i) => {
    if (limbs[i]) return;
    const last = slots.at(-1);
    if (last && last.at === h.at && last.early === h.early) last.hits.push(i);
    else slots.push({ at: h.at, early: h.early, t: h.at * spt - h.early, hits: [i] });
  });
  if (!slots.length) return limbs;
  slots.sort((a, b) => a.t - b.t);
  const has = s => s.hits.some(i => PLATE[score.hits[i].part]), graced = new Map(score.hits.filter(h => h.early && h.hand).map(h => [h.note, h.hand]));
  // 북만 이어지는 곳은 필인이다. 가장 잘게 나눈 칸을 기준으로 번갈아 친다
  for (let i = 0; i < slots.length;) {
    if (has(slots[i])) { i++; continue; }
    let j = i;
    while (j + 1 < slots.length && !has(slots[j + 1]) && slots[j + 1].at - slots[j].at <= Q) j++;
    const run = slots.slice(i, j + 1).filter(s => !s.early), gaps = run.slice(1).map((s, k) => s.at - run[k].at), unit = min(...gaps, Q), beat = score.meter.pulse;
    if (run.length > 2) for (const s of run) { const k = round((s.at - run[0].at) / unit), three = gaps.some(v => v > unit * 1.5) && (beat / unit) % 3 === 0 && score.meter.pulse === Q; s.step = three ? k % 3 : k; s.unit = unit; }
    i = j + 1;
  }
  const cost = (s, i, hand, me, him, himPart) => {
    const h = score.hits[i], p = place(h.part, hand), lead_ = hand === lead;
    let c = 0;
    const want = given(h) ?? (graced.has(h.note) ? other(graced.get(h.note)) : null);
    if (want && want !== hand && !s.clash) c += 1000;
    if (h.part === 'crash') c += lead_ ? 0 : .35;
    else if (PLATE[h.part]) c += lead_ ? 0 : h.part === 'hihat' ? 1.2 : 2.5;
    else if (s.step !== undefined) c += ((s.step % 2 === 0) === lead_ ? 0 : .5) + (h.part === 'tom2' && !lead_ ? (s.unit >= Q ? .9 : .4) : 0);
    else if (h.part === 'tom2') c += lead_ ? 0 : 1.4;
    else c += lead_ ? .9 : 0;
    if (me) {
      const g = max(.012, s.t - me.t), q = place(me.part, hand), d = hypot(p.x - q.x, p.y - q.y, p.z - q.z);
      c += min(60, .6 * (.15 / g) ** 6) * (me.gap > 1.6 * g ? .15 : 1); // 쉬었다가 두 번만 치는 것은 쉽다
      if (d > .05) c += min(900, .5 * (d / max(.01, g - .04) / 3) ** 4);
    }
    const near = himPart ?? (him && s.t - him.t < .2 ? him.part : null); // 팔이 엇갈리는가
    if (near) {
      const q = place(near, other(hand)), left = hand === 'L' ? p : q, right = hand === 'L' ? q : p;
      if (left.x > right.x + .1) c += (right.part === 'hihat' || left.part === 'hihat') && (right.part === 'snare' || left.part === 'snare') ? .05 : .8;
    }
    return c;
  };
  for (const s of slots) { const hands = s.hits.map(i => given(score.hits[i])).filter(Boolean); s.clash = hands.length > new Set(hands).size; }
  let from = { R: null, L: null }, best = null;
  for (let lap = 0; lap < 3; lap++) { // 끝에서 처음으로 이어지게 앞 바퀴의 끝에서 다시 시작한다
    let beam = [{ R: from.R, L: from.L, cost: 0, past: null, pick: null }];
    for (const s of slots) {
      const next = new Map();
      for (const b of beam) for (const pick of s.hits.length > 1 ? ['RL', 'LR'] : ['R', 'L']) {
        const st = { R: b.R, L: b.L, cost: b.cost, past: b, pick };
        [...pick].forEach((hand, k) => {
          const i = s.hits[k], pair = s.hits.length > 1 ? score.hits[s.hits[1 - k]].part : null;
          st.cost += cost(s, i, hand, b[hand], b[other(hand)], pair) * (pair ? .8 : 1);
          st[hand] = { part: score.hits[i].part, t: s.t, gap: b[hand] ? s.t - b[hand].t : 9 };
        });
        const key = `${st.R?.part}${st.R?.t}|${st.L?.part}${st.L?.t}`, old = next.get(key);
        if (!old || st.cost < old.cost) next.set(key, st);
      }
      beam = [...next.values()].sort((a, b) => a.cost - b.cost).slice(0, 40);
    }
    best = beam[0];
    from = { R: best.R && { ...best.R, t: best.R.t - span }, L: best.L && { ...best.L, t: best.L.t - span } };
  }
  for (let k = slots.length - 1, b = best; k >= 0; k--, b = b.past) slots[k].hits.forEach((i, j) => { limbs[i] = b.pick[j] ?? limbs[i] ?? 'L'; });
  return limbs;
}

// ── 얼마나 높이 치나 ──────────────────────────────────
const LOUD = { pp: .3, p: .42, mp: .6, mf: .8, f: 1, ff: 1.12 }; // pattern.js와 같다
const shoulderOf = { open: 1, half: 1, accent: 1 };
function roleOf(h) {
  if (h.early) return 'grace';
  if (h.art === 'ghost' || h.art === 'cross' || h.art === 'rimshot' || h.art === 'buzz' || h.art === 'flam') return h.art;
  if (h.part === 'crash' || h.part === 'splash' || h.part === 'china') return 'crash';
  if (h.part === 'ride' && h.art === 'bell') return 'bell';
  if (h.part === 'hihat') return shoulderOf[h.art] ? 'shank' : 'tip';
  if (h.part === 'ride') return 'ridetip';
  return h.art === 'accent' ? 'accent' : '';
}
/** 한 손이 0.5초마다 칠 때의 높이(m) */
function basic(s, low) {
  const { h, role } = s, drum = !PLATE[h.part], roll = drum && h.art === 'tap' && !h.early && h.force < .55 * s.loud;
  const at = role === 'grace' ? .025 : role === 'ghost' ? (drum ? .02 : .03) : role === 'cross' ? .05 : role === 'buzz' ? .08 : role === 'rimshot' ? .30 : role === 'flam' ? .28
    : role === 'crash' ? (h.art === 'accent' ? .42 : .34) : role === 'bell' ? .11 : role === 'tip' ? .06 : role === 'shank' ? (h.art === 'accent' ? .15 : h.art === 'open' ? .13 : .11)
      : role === 'ridetip' ? (h.art === 'accent' ? .13 : .07) : h.art === 'accent' ? .42 : roll ? .12 : low ? .07 : .24;
  return max(.012, at * (role === 'grace' || role === 'ghost' ? 1 : s.loud ** 1.2));
}

/** 악보와 자리로 움직임의 계획을 세운다. 자세한 설명은 맨 위에 있다. */
export function planMotion(score, { targets = {}, bpm = 100, lead = 'R', grips = {}, loops = Infinity } = {}) {
  const all = { ...KIT, ...targets }, limbs = planHands(score, { targets: all, bpm, lead }), hands = { R: [], L: [] }, feet = { RF: [], LF: [] }, hats = [];
  const loudOf = h => LOUD[score.bars.findLast(b => b.start <= h.at).dyn] ?? 1;
  const drumAccents = score.hits.some(h => !PLATE[h.part] && !FOOT[h.part] && (h.art === 'accent' || h.art === 'rimshot'));
  const impulses = score.hits.map((h, i) => {
    const limb = limbs[i], foot = limb.length > 1, role = foot ? '' : roleOf(h);
    const imp = { at: h.at, early: h.early, limb, hand: foot ? null : limb, part: h.part, art: h.art, type: 'tap', role: role === 'ridetip' ? 'tip' : role, force: h.force, note: h.note, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 };
    if (h.part === 'hihat' || h.part === 'pedal') hats.push({ at: h.at, early: 0, t: 0, foot, open: h.art === 'open' ? 1 : h.art === 'half' ? .4 : 0 });
    if (foot) { const T = all[h.part === 'kick' ? 'kick' : 'hihat']; Object.assign(imp, { x: T.x, y: T.y, z: T.z, vx: -T.nx, vy: -T.ny, vz: -T.nz }); feet[limb].push({ h, at: h.at, early: 0, t: 0, amp: 0, power: h.art === 'ghost' ? .5 : clamp(h.force / .62, .6, 1.2) }); return imp; }
    const s = { h, imp, role, at: h.at, early: h.early, t: 0, loud: loudOf(h), trad: grips[limb] === 'traditional', hand: limb, spot: { ...spot(all, h.part, limb, role) }, share: [0, 0, 0, 0, 0], over: 0, tame: 1, id: hands[limb].length };
    if (h.part === 'hihat') { const up = HAT_OPEN * (h.art === 'open' ? 1 : h.art === 'half' ? .4 : 0); s.spot.x += s.spot.nx * up; s.spot.y += s.spot.ny * up; s.spot.z += s.spot.nz * up; }
    if (!PLATE[h.part] && role !== 'cross' && role !== 'rimshot') { const p = s.spot, a = wobble(i, 1) * .003, b = wobble(i, 2) * .003; p.x += p.fx * a + p.ox * b; p.y += p.fy * a + p.oy * b; p.z += p.fz * a + p.oz * b; } // 사람은 늘 같은 점을 치지 못한다
    const { x, y, z, nx, ny, nz, fx, fy, fz } = s.spot, d = role === 'crash' ? .5 : .12;
    Object.assign(imp, { x, y, z, vx: fx * d - nx * sqrt(1 - d * d), vy: fy * d - ny * sqrt(1 - d * d), vz: fz * d - nz * sqrt(1 - d * d) });
    s.base = basic(s, drumAccents);
    hands[limb].push(s);
    return imp;
  });
  const home = { R: hands.R[0]?.spot ?? spot(all, 'snare', 'R', ''), L: hands.L[0]?.spot ?? spot(all, 'snare', 'L', '') };
  const seconds = { bpm: 0, spt: 0, span: 0 }, jumps = new Map(), leap = (a, b) => { const k = `${a.x},${a.y},${a.z}|${b.x},${b.y},${b.z}`; if (!jumps.has(k)) jumps.set(k, clearance(all, a, b)); return jumps.get(k); };
  const byTime = (a, b) => a.t - b.t;
  const timekeeper = hands[lead].filter(s => s.h.part === 'hihat');

  /** 빠르기가 바뀔 때만 부른다. 틱을 초로 바꾸고 높이와 몫과 이동을 정한다. */
  function tune(tempo) {
    const spt = 60 / tempo / score.meter.pulse, span = score.ticks * spt;
    Object.assign(seconds, { bpm: tempo, spt, span });
    for (const list of [hands.R, hands.L, feet.RF, feet.LF, hats]) { for (const s of list) s.t = s.at * spt - s.early; list.sort(byTime); }
    for (const hand of ['R', 'L']) {
      const list = hands[hand], n = list.length;
      list.forEach((b, i) => { const a = list[(i + n - 1) % n]; b.gap = b.t - a.t + (i ? 0 : span); });
      list.forEach((b, i) => { b.hold = b.role === 'buzz' ? min(.2, .42 * list[(i + 1) % n].gap) : 0; }); // 눌러 굴리는 동안
      list.forEach((b, i) => {
        const a = list[(i + n - 1) % n], g = b.gap, soft = clamp((b.base - .05) / .19);
        let H = b.base * (clamp(g, .03, score.single ? 1.2 : .55) / .5) ** (.49 * soft);
        const quick = !PLATE[b.h.part] && g < .18 && b.role !== 'cross' && b.role !== 'buzz', after = quick && a.finger > 0;
        b.finger = quick && a.h.part === b.h.part && (after || a.gap > 1.5 * g) ? (a.finger || 0) + 1 : 0; // 손목 한 번에 두 번째, 세 번째 음은 손가락이 친다
        if (b.finger > 3) b.finger = 0;
        if (b.finger && b.h.art !== 'accent') H *= b.finger > 1 ? .55 : .6;
        // 오른팔이 하이햇 쪽으로 넘어와 있으면 그 밑의 왼손은 높이 들지 않는다
        if (hand !== lead && b.h.part === 'snare' && timekeeper.some(s => { const d = abs(s.t - b.t); return min(d, span - d) < .5; })) H = min(H, b.h.art === 'accent' ? .20 : .16);
        b.H = max(.008, min(.5, H * b.tame * (1 + .04 * wobble(b.id, hand === 'R' ? 3 : 4)), 18.75 * (g - a.hold) ** 2));
      });
      list.forEach((b, i) => {
        const a = list[(i + n - 1) % n], c = list[(i + 1) % n], g = b.gap;
        b.imp.type = b.H > 1.6 * c.H ? 'down' : c.H > 1.6 * b.H ? 'up' : b.H >= .13 ? 'full' : 'tap';
        if (b.finger && !b.role) b.imp.role = b.finger > 1 ? 'triple' : 'double';
        b.elbow = min(pace(g, 4), .25 * g); b.wrist = min(pace(g, 5), .2 * g);
        b.warp = .012 * wobble(b.id, 5); b.slow = ease((g - a.hold - .5) / .7);
        // 관절의 몫
        const arm = pace(g, 1), w = pace(g, 2), f = pace(g, 3), key = b.trad ? 'trad' : b.finger ? (b.finger > 1 ? 'triple' : 'double') : b.role, own = SHARE[key], k = b.trad || b.finger || b.role === 'cross' || b.role === 'buzz' ? 1 : clamp((g - .15) / .25);
        const tempoShare = [0, arm, .02, w, f - .02];
        for (let j = 0; j < 5; j++) b.share[j] = own ? mix(tempoShare[j], own[j], k) : tempoShare[j];
        if (!own && g > .25 && b.H > 1.6 * a.H) { const more = max(0, .32 - b.share[1]); b.share[1] += more; b.share[4] = max(.08, b.share[4] - more); } // 업 스트로크는 팔이 먼저 든다
        if ((grips[hand] ?? 'thumb') === 'thumb' && g < .25 && !b.finger && b.share[4] > .3) { b.share[4] -= .1; b.share[3] += .1; } // 남는 손가락이 밀지 않는 그립
        b.lever = b.trad ? TRAD_TURN : LEVER[2];
        const over = b.H * (1 - lifted(b)) - (.86 - sin(b.spot.pitch)) * GRIP; // 스틱이 곧추서기 전에 팔이 든다
        if (over > 0) { b.share[1] += over / b.H / (1 - GRIP / LEVER[1]); b.elbow *= .6; b.wrist *= .6; }
        // 이동
        b.away = hypot(a.spot.x - b.spot.x, a.spot.y - b.spot.y, a.spot.z - b.spot.z) > .012;
        b.arc = b.away && abs(a.spot.x - b.spot.x) + abs(a.spot.z - b.spot.z) > .05 ? leap(a.spot, b.spot) + b.over : b.over;
        const room = g - a.hold, need = .1 + (reach(a.spot, b.spot) + b.arc) / 1.5;
        b.land = min(.26 * room, .22); b.fly = min(need, room * .7);
        b.rush = b.away ? clamp(need / (room * .7) - .8) : 0;
        if (b.fly < need) { b.fly = min(need, room * .9); b.land = min(b.land, room * .97 - b.fly); }
        b.body = min(room, max(b.fly + .15, .3));
      });
    }
    for (const id of ['RF', 'LF']) { const list = feet[id], n = list.length; list.forEach((b, i) => { b.gap = b.t - list[(i + n - 1) % n].t + (i ? 0 : span); b.amp = clamp(b.gap / .2, .3, 1) * min(1, b.power); }); }
  }
  const lifted = s => { let k = 0; for (let j = 0; j < 4; j++) k += s.share[j] * max(0, 1 - GRIP / (j === 2 ? s.lever : LEVER[j])); return k; };

  // ── 한 순간 ──
  let A = null, B = null, tA = 0, tB = 0, nB = 0; // 앞과 뒤의 타격. 프레임마다 새로 만들지 않으려고 밖에 둔다
  /** t초를 사이에 둔 두 타격을 찾는다. lead만큼 먼저 움직이는 관절은 그만큼 당겨서 본다. */
  function find(list, t, early) {
    const n = list.length; A = B = null;
    if (!n) return;
    const { span } = seconds, turn = floor(t / span);
    const here = t - turn * span;
    let lo = 0, hi = n;
    while (lo < hi) { const m = (lo + hi) >> 1; if (list[m].t - (early ? list[m][early] : 0) <= here) lo = m + 1; else hi = m; }
    let k = turn * n + lo - 1;
    if (lo === n) for (let i = 0; i < n && list[i].t + span - (early ? list[i][early] : 0) <= here; i++) k++; // 다음 바퀴의 첫 음은 먼저 움직인다
    nB = k + 1;
    if (k >= 0 && k < loops * n) { const c = floor(k / n); A = list[k - c * n]; tA = A.t + c * span - (early ? A[early] : 0); }
    if (nB >= 0 && nB < loops * n) { const c = floor(nB / n); B = list[nB - c * n]; tB = B.t + c * span - (early ? B[early] : 0); }
    if (k >= loops * n) { const c = loops - 1; A = list[n - 1]; tA = A.t + c * span - (early ? A[early] : 0); }
    if (nB < 0) { nB = 0; B = list[0]; tB = B.t - (early ? B[early] : 0); }
  }
  const human = () => 1 + .03 * wobble(nB, 9);
  const hover = s => min(HOVER, .6 * s.H);
  const caught = () => (B && A.H > 1.6 * B.H ? min(.22 * A.H, .07) : .6 * (B ? min(A.H, 1.5 * B.H) : min(A.H, .12)));

  /** 팁의 높이. 앞뒤 타격은 find가 정해 둔 것 */
  function tipHeight(t) {
    if (!A && !B) return HOVER;
    if (!A) { const H = B.H * human(), v = hover(B); return (H - v) * LIFT(1 - (tB - t) / UP) + v * ease((tB - t) / .1); }
    let s = t - tA;
    if (A.hold > 0 && s < A.hold) return bounce(s, A.hold);
    s -= A.hold;
    if (!B) return caught() * REBOUND(s / BACK) + HOVER * ease(s / .15);
    const g = tB - tA - A.hold, H = B.H * human(), w = B.slow;
    let h = 0;
    if (w < 1) {
      const u = s / g, p = u + B.warp * sin(PI * u) ** 2, m = clamp((g - .195) / .305), win = min(.15, .7 * g);
      h = (1 - w) * H * (m <= 0 ? FAST(p) : m >= 1 ? EVEN(p) : mix(FAST(p), EVEN(p), m));
      if (A.H > 1.6 * B.H && s < win) h += (1 - w) * min(.2 * A.H, .07, 10 * win * win) * REBOUND(s / win); // 다운 스트로크: 튀어 오르는 스틱을 잡는다
    }
    if (w > 0) {
      const k = min(1, g / SLOW), v = mix(hover(A), hover(B), ease((s / g - .3) / .4));
      h += w * (caught() * REBOUND(s / (BACK * k)) + (H - v) * LIFT(1 - (g - s) / (UP * k)) + v * ease(s / (.15 * k)) * ease((g - s) / (.1 * k)));
    }
    return h;
  }
  /** 눌러 굴릴 때 스틱이 잦아들며 튀는 모양 */
  function bounce(s, d) {
    let at = 0, len = d * .3, top = .02;
    for (let i = 0; i < 5; i++) { if (s < at + len) { const u = (s - at) / len; return 4 * min(top, 18.75 * len * len) * u * (1 - u); } at += len; len *= .86; top *= .74; }
    return .002 * sin(PI * clamp((s - at) / max(1e-6, d - at)));
  }
  /** 관절이 따라가는 둥근 높이 */
  function jointHeight(t) {
    if (!A && !B) return HOVER;
    if (!A) { const H = B.H * human(), v = hover(B); return (H - v) * hump(1 - (tB - t) / UP, .58) + v * ease((tB - t) / .16); }
    const s = t - tA - A.hold;
    if (s <= 0) return 0;
    if (!B) return caught() * hump(s / BACK, .48) + HOVER * ease(s / .2);
    const g = tB - tA - A.hold, H = B.H * human(), w = B.slow;
    let h = 0;
    if (w < 1) h = (1 - w) * H * hump(s / g, .6);
    if (w > 0) { const k = min(1, g / SLOW), v = mix(hover(A), hover(B), ease((s / g - .3) / .4)); h += w * (caught() * hump(s / (BACK * k), .48) + (H - v) * hump(1 - (g - s) / (UP * k), .58) + v * ease(s / (.2 * k)) * ease((g - s) / (.16 * k))); }
    return h;
  }
  const bend = v => (v > .7 ? .7 + .28 * tanh((v - .7) / .28) : v < -.3 ? -.3 - .15 * tanh((-.3 - v) / .15) : v);

  function sampleHand(hand, t, o) {
    const list = hands[hand];
    // 관절: 팔꿈치가 먼저, 손목, 그리고 스틱
    find(list, t, 'elbow'); let q = B ?? A; const e = jointHeight(t), sh = q ? q.share[0] : 0, el = q ? q.share[1] : 0;
    find(list, t, 'wrist'); q = B ?? A; const w = jointHeight(t), ro = q ? q.share[2] : 0, wr = q ? q.share[3] : .5, lever = q ? q.lever : LEVER[2];
    find(list, t - .03, null); q = B ?? A; o.open = clamp(.25 + .65 * jointHeight(t - .03) * (q ? q.share[4] : .3) / GRIP / .8);
    find(list, t, null);
    const h = tipHeight(t), b = (B ?? A)?.spot ?? home[hand], a = (A ?? B)?.spot ?? home[hand];
    // 이동
    let u = 1, r = 1;
    if (A && B) { u = B.away ? clamp((t - (tB - B.land - B.fly)) / B.fly) : clamp((t - tA) / (tB - tA)); r = ease((t - (tB - B.body)) / (B.body * .9)); }
    const s = B && A ? glide(u, B.rush) : 1, v = A && B && B.away ? height01(a, b, u, B.rush) : s;
    let x = mix(a.x, b.x, s), y = mix(a.y, b.y, v), z = mix(a.z, b.z, s);
    if (A && B && B.arc) y += B.arc * sin(PI * u) ** 2;
    let nx = mix(a.nx, b.nx, s), ny = mix(a.ny, b.ny, s), nz = mix(a.nz, b.nz, s), l = hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
    let fx = mix(a.fx, b.fx, s), fy = mix(a.fy, b.fy, s), fz = mix(a.fz, b.fz, s); l = fx * nx + fy * ny + fz * nz; fx -= l * nx; fy -= l * ny; fz -= l * nz; l = hypot(fx, fy, fz); fx /= l; fy /= l; fz /= l;
    if (A && A.spot.glance) { // 크래시는 스치고 지나가며 바깥으로 빠진다
      const k = .1 * hump((t - tA) / (B ? min(.5, .8 * (tB - tA)) : .5), .35), side = hand === 'R' ? 1 : -1;
      x += k * (a.ox * .6 + a.fz * -side); y += k * (a.oy * .6); z += k * (a.oz * .6 + a.fx * side);
    }
    // 손의 높이에서 스틱의 각도가 나온다: 팁은 정해져 있고, 손은 관절을 따라 부드럽게 움직인다
    const kt = max(0, 1 - GRIP / lever), up = e * (sh * (1 - GRIP / LEVER[0]) + el * (1 - GRIP / LEVER[1])) + w * (ro * kt + wr * (1 - GRIP / LEVER[3]));
    const p0 = mix(a.pitch, b.pitch, s), low = bend(sin(p0) - up / GRIP), sn = bend(sin(p0) + (h - up) / GRIP), cs = sqrt(1 - sn * sn), back = GRIP * (sqrt(1 - low * low) - cs); // 닿는 순간 back은 0
    o.x = x + nx * h - fx * back; o.y = y + ny * h - fy * back; o.z = z + nz * h - fz * back;
    o.dx = fx * cs + nx * sn; o.dy = fy * cs + ny * sn; o.dz = fz * cs + nz * sn;
    o.gx = o.x - o.dx * GRIP; o.gy = o.y - o.dy * GRIP; o.gz = o.z - o.dz * GRIP;
    o.height = h;
    o.shoulder = e * sh / LEVER[0] * RAD; o.elbow = e * el / LEVER[1] * RAD; o.turn = w * ro / lever * RAD; o.wrist = w * wr / LEVER[3] * RAD;
    o.stick = (asin(sn) - p0) * RAD - o.shoulder - o.elbow - o.wrist - (kt ? o.turn : 0);
    // 쥐는 힘: 닿는 순간만 단단해지고, 다운 스트로크는 조금 더 오래 잡는다
    let f = 0;
    if (B) f = ease(1 - (tB - t) / .035) * (.25 + 1.1 * min(.35, B.H));
    if (A) f = max(f, ease(1 - (t - tA) / (A.imp.type === 'down' ? .16 : .08)) * (.25 + 1.1 * min(.35, A.H)));
    o.firm = .25 + f;
    o.turnOut = mix(a.turn, b.turn, r); o.lean = mix(a.lean, b.lean, r);
    const say = B ?? A; o.part = say ? say.h.part : 'snare'; o.art = say ? say.h.art : 'tap'; o.role = say ? say.imp.role : '';
    o.until = B ? tB - t : Infinity;
  }

  /** 킥: 앞꿈치를 들어 비터를 뒤로 보냈다가 밟고, 튀어 돌아온다 */
  function sampleKick(t, o) {
    find(feet.RF, t, null);
    let b = 0, up = 0;
    const g = A && B ? tB - tA : 9, w = ease((g - .25) / .25);
    if (w < 1) { const k = hump((t - tA) / g, .55); b = (1 - w) * (1 - B.amp * k); up = (1 - w) * k * B.amp * .6; }
    if (w > 0) {
      const n = A ? KICKED((t - tA) / .2) : 0, m = B ? TREAD((tB - t) / .26) : 0;
      b += w * (n + m); up += w * (B ? hump(1 - (tB - t) / .3, .55) : 0) * (B ? B.amp : 0);
    }
    o.beater = b; o.pedal = clamp(b * .85 + .1); o.heel = .012 + .045 * up;
  }
  /** 하이햇이 벌어진 정도 */
  function sampleHat(t, o) {
    find(hats, t, null);
    let gap = 0;
    const from = A ? A.open : 0;
    if (!B) gap = from * (1 - ease((t - tA - .6) / .4)); // 끝나면 살며시 닫는다
    else {
      const g = A ? tB - tA : 9, left = tB - t;
      if (B.open > 0) gap = from > 0 ? mix(from, B.open, ease(1 - left / g)) : B.open * ease(1 - (left - min(.01, .1 * g)) / min(.09, .6 * g));
      else if (from > 0) gap = from * (1 - ease(1 - left / min(.07, .5 * g)));
      else if (B.foot) gap = .5 * clamp(g / .25) * hump(1 - left / min(.36, .9 * g), .6);
    }
    o.hat = gap; o.LF.pedal = 1 - gap * .9; o.LF.heel = .012 + .03 * (B?.foot ? gap : gap * .4);
  }

  function trunk(out) {
    out.torso.turn = (out.R.turnOut + out.L.turnOut) * .55; out.torso.lean = max(out.R.lean, out.L.lean) * .6 + min(out.R.lean, out.L.lean) * .4;
    return out;
  }
  function sample(pos, tempo, out) {
    if (tempo !== seconds.bpm) tune(tempo);
    const t = pos * seconds.spt;
    sampleHand('R', t, out.R); sampleHand('L', t, out.L); sampleKick(t, out.RF); sampleHat(t, out);
    return trunk(out);
  }
  /** 지금 있던 악기 위에서 쉬는 자세 */
  function settle(pos, tempo, out) {
    if (tempo !== seconds.bpm) tune(tempo);
    const t = pos * seconds.spt;
    for (const hand of ['R', 'L']) {
      const o = out[hand]; find(hands[hand], t, null);
      const near = !A ? B : !B || t < tB - B.land - B.fly / 2 ? A : B, p = near?.spot ?? home[hand], c = cos(p.pitch), s = sin(p.pitch);
      for (const k of NUMS) o[k] = 0;
      o.dx = p.fx * c + p.nx * s; o.dy = p.fy * c + p.ny * s; o.dz = p.fz * c + p.nz * s;
      o.x = p.x + p.nx * HOVER; o.y = p.y + p.ny * HOVER; o.z = p.z + p.nz * HOVER; o.height = HOVER;
      o.gx = o.x - o.dx * GRIP; o.gy = o.y - o.dy * GRIP; o.gz = o.z - o.dz * GRIP;
      o.open = .27; o.firm = .2; o.turnOut = p.turn; o.lean = p.lean; o.until = Infinity; if (near) { o.part = near.h.part; o.art = near.h.art; o.role = near.imp.role; }
    }
    out.RF.beater = 0; out.RF.pedal = .1; out.RF.heel = .012; out.hat = 0; out.LF.pedal = 1; out.LF.heel = .012;
    return trunk(out);
  }
  /** 팁이 있는 곳에서 악기 겉면의 높이. 악기 위가 아니면 -Infinity */
  function floorAt(x, y, z) {
    let top = -Infinity;
    for (const part in all) {
      const T = all[part], dx = x - T.x, dz = z - T.z, q = hypot(dx, dz);
      if (part === 'kick' || q > T.r) continue;
      const at = T.y - (dx * T.nx + dz * T.nz) / T.ny + skin(part, T.r, min(T.r, q / T.ny)) / T.ny;
      if (at > top && at < y + .12) top = at;
    }
    return top;
  }
  tune(bpm);
  // 두 스틱이 부딪히는 곳을 찾아, 옮겨 가던 손은 더 높이 넘기고 제자리에서 치던 손은 덜 든다
  const o = blank(), step = max(.006, seconds.span / 2500), both = [...hands.R, ...hands.L];
  let best = Infinity;
  for (let go = 0; go < 9 && hands.R.length && hands.L.length; go++) {
    let bad = 0; const pairs = new Map();
    for (let t = seconds.span; t < seconds.span * 2; t += step) {
      sampleHand('R', t, o.R); const R = B; sampleHand('L', t, o.L); const L = B, d = apart(o.R, o.L);
      if (d < .02) { bad += .02 - d; if (!pairs.has(R)) pairs.set(R, L); }
    }
    if (bad < best) { best = bad; for (const s of both) s.kept = [s.over, s.tame]; }
    if (!bad || go === 8) break;
    for (const [R, L] of pairs) {
      const late = R.t > L.t ? R : L, moves = R.away && L.away ? (go % 4 < 2 ? late : late === R ? L : R) : R.away ? R : L.away ? L : null;
      if (go === 4) { R.over = L.over = 0; }
      if (moves && go % 4 < 3) moves.over += .06; else for (const s of [R, L]) if (s.H > .05) s.tame *= .8;
    }
    tune(bpm);
  }
  for (const s of both) if (s.kept) [s.over, s.tame] = s.kept;
  tune(bpm);
  return {
    score, impulses, sample, settle, floorAt, targets: all,
    between(from, to, tempo, fn) {
      const spt = 60 / tempo / score.meter.pulse, n = score.ticks;
      for (let c = max(0, floor(from / n)); c <= floor(to / n) + 1 && c < loops; c++) for (const s of impulses) { const p = c * n + s.at - s.early / spt; if (p > from && p <= to) fn(s, p); }
    },
  };
}
const TREAD = curve([1, .52, .08, -.13, -.18, -.12, -.04, 0]), KICKED = curve([1, .6, .28, .1, .02, 0, 0]);

// ── 이어 붙이기 ───────────────────────────────────────
const NUMS = ['x', 'y', 'z', 'dx', 'dy', 'dz', 'gx', 'gy', 'gz', 'height', 'shoulder', 'elbow', 'turn', 'wrist', 'stick', 'open', 'firm', 'turnOut', 'lean'];
/** sample이 써넣을 빈 자세 */
export const blank = () => { const hand = () => ({ ...Object.fromEntries(NUMS.map(k => [k, 0])), part: 'snare', art: 'tap', role: '', until: Infinity }); return { R: hand(), L: hand(), RF: { beater: 0, pedal: 0, heel: 0 }, LF: { pedal: 1, heel: 0 }, hat: 0, torso: { turn: 0, lean: 0 } }; };

/** Runner가 알린 마지막 음(ev)과 아직 줄 서 있는 음들(ahead)에서 지금 위치(틱)를 구한다. */
export function positionAt(ev, ahead, now, score) {
  const tick = e => e.at + (e.counting ? -score.meter.bar : e.loop * score.ticks), when = e => e.time + (e.early || 0), a = tick(ev), ta = when(ev);
  for (const e of ahead) if (when(e) > ta + 1e-4) return a + (now - ta) / (when(e) - ta) * (tick(e) - a);
  return a + (now - ta) * ev.bpm / 60 * score.meter.pulse;
}

const FEET = [['RF', 'beater'], ['RF', 'pedal'], ['RF', 'heel'], ['LF', 'pedal'], ['LF', 'heel']], SIZE = NUMS.length * 2 + FEET.length + 1;
const read = (p, to) => { let i = 0; for (const h of ['R', 'L']) for (const k of NUMS) to[i++] = p[h][k]; for (const [f, k] of FEET) to[i++] = p[f][k]; to[i] = p.hat; };
const write = (p, from) => { let i = 0; for (const h of ['R', 'L']) for (const k of NUMS) p[h][k] = from[i++]; for (const [f, k] of FEET) p[f][k] = from[i++]; p.hat = from[i]; };
const STEP = .002;

export class Player {
  constructor(plan) {
    this.plan = plan; this.out = blank(); this.now = null; this.mode = 'rest'; this.pos = -Infinity; this.bpm = 100;
    for (const k of ['a', 'b', 'c', 'gap', 'speed', 'sum']) this[k] = new Float64Array(SIZE); // 이어 붙일 때 쓰는 자리
    this.gap.fill(0); this.since = -Infinity; this.span = [.2, .2, .2];
  }
  /** 아직 움직이는가. 아니면 다시 그리지 않아도 된다 */
  get moving() { return this.mode === 'play' || this.now - this.since < this.span[2]; }
  at(pos, bpm, now) {
    const rate = this.bpm / 60 * this.plan.score.meter.pulse;
    if (this.now !== null && (this.mode === 'rest' || bpm !== this.bpm || abs(pos - this.pos - (now - this.now) * rate) > .015 * rate)) this.#join('play', pos, bpm, now, .22);
    this.mode = 'play'; this.pos = pos; this.bpm = bpm; this.now = now;
    return this.#show(now);
  }
  rest(now) {
    if (this.mode === 'play') { const { pos, bpm } = this; this.#join('rest', pos + (now - this.now) * bpm / 60 * this.plan.score.meter.pulse, bpm, now, .7); }
    else if (this.pos === -Infinity) this.pos = -1e6;
    this.now = now;
    return this.#show(now);
  }
  #raw(mode, pos, bpm) { return mode === 'play' ? this.plan.sample(pos, bpm, this.out) : this.plan.settle(pos, bpm, this.out); }
  /** 하던 움직임과 새 움직임의 차이를 재 두고, 그 차이를 다음 타격 전까지 없앤다. */
  #join(mode, pos, bpm, now, long) {
    const { a, b, c, gap, speed, plan } = this, old = this.mode === 'play', was = this.bpm / 60 * plan.score.meter.pulse, is = bpm / 60 * plan.score.meter.pulse, p0 = old ? this.pos + (now - this.now) * was : this.pos;
    this.#raw(this.mode, p0, this.bpm); this.#blend(now); read(this.out, a);
    this.#raw(this.mode, old ? p0 - STEP * was : p0, this.bpm); this.#blend(now - STEP); read(this.out, b);
    this.#raw(mode, mode === 'play' ? pos - STEP * is : pos, bpm); read(this.out, c);
    this.#raw(mode, pos, bpm); read(this.out, this.sum);
    for (let i = 0; i < SIZE; i++) { gap[i] = a[i] - this.sum[i]; speed[i] = (a[i] - b[i] - this.sum[i] + c[i]) / STEP; }
    this.since = now; this.mode = mode; this.pos = pos; this.bpm = bpm;
    this.span[0] = min(long, max(.03, this.out.R.until)); this.span[1] = min(long, max(.03, this.out.L.until)); this.span[2] = long;
  }
  #blend(now) {
    const { out, sum, gap, speed, span, plan } = this, t = now - this.since;
    if (t >= span[2] || t < -STEP * 2) return false;
    read(out, sum);
    for (let i = 0; i < SIZE; i++) {
      const long = span[i < NUMS.length ? 0 : i < NUMS.length * 2 ? 1 : 2];
      sum[i] += gap[i] * (1 - ease(t / long)) + speed[i] * t * (1 - ease(t / min(long, .07)));
    }
    write(out, sum);
    for (const h of ['R', 'L']) {
      const o = out[h], l = hypot(o.dx, o.dy, o.dz) || 1, low = plan.floorAt(o.x, o.y, o.z);
      o.dx /= l; o.dy /= l; o.dz /= l; if (o.y < low) o.y = low;
      o.height = max(0, o.height); o.gx = o.x - o.dx * GRIP; o.gy = o.y - o.dy * GRIP; o.gz = o.z - o.dz * GRIP;
    }
    out.torso.turn = (out.R.turnOut + out.L.turnOut) * .55; out.torso.lean = max(out.R.lean, out.L.lean) * .6 + min(out.R.lean, out.L.lean) * .4;
    return true;
  }
  #show(now) { this.#raw(this.mode, this.pos, this.bpm); this.#blend(now); return this.out; }
}
