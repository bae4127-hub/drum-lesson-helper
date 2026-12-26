// 연주하는 두 팔. 움직임 계획(motion.js)의 팁과 방향을 뼈가 있는 팔(lib/arms)에 옮긴다. 자리와 축은 무대와 같다(미터, 드러머가 +z).
import { T, stickModel, STICK as BASIC } from '../models.js';
import { planMotion, Player, positionAt } from '../motion.js';
import { loadArms, makeArm, reach } from '../../lib/arms/arms.js';
import { setGrip, holdStick, hold, GRIPS, STICK } from '../../lib/arms/grips.js';
import { now as heard } from '../audio.js';

export const GRIP_LIST = Object.entries(GRIPS).map(([id, g]) => ({ id, name: g.ko }));
export const gripOf = state => (Object.hasOwn(GRIPS, state.learn.grip) ? state.learn.grip : 'thumb');

const DEG = Math.PI / 180, { sin, cos, min, max, abs, exp, atan2, hypot, asin } = Math;
export const SIT = { flat: { x: 0, z: .60 }, kit: { x: -.09, z: .54 } }; // 의자. 세트에서는 스네어와 하이햇 쪽으로 다가앉는다
const HIP = .56, SPINE = .5, HALF = .19; // 엉덩이 높이, 등, 어깨 너비의 절반(m)
const SWIVEL = 14, FREE = [['yaw', -60, 60], ['twist', -60, 60], ['lift', -14, 60]]; // 팔꿈치가 벌어진 각도와, 손목이 편하도록 고쳐 볼 수 있는 것들
const TILT = 24; // 손 안에서 스틱이 도는 각도는 여기까지 손가락이 따라가고, 나머지는 손목이 맡는다

// ── 보는 자리 ─────────────────────────────────────────
export const SEATS = [{ id: 'eyes', name: '내 눈' }, { id: 'front', name: '앞' }, { id: 'side', name: '옆' }, { id: 'top', name: '위' }, { id: 'left', name: '왼손' }, { id: 'right', name: '오른손' }];
export const seatOf = state => (SEATS.some(x => x.id === state.learn.seat) ? state.learn.seat : 'eyes');
const from = (px, py, pz, x, y, z, fov) => { const a = px - x, b = py - y, c = pz - z, dist = hypot(a, b, c); return { az: atan2(a, c) / DEG, el: asin(b / dist) / DEG, dist, t: new T.Vector3(x, y, z), fov }; };
const PAD = { eyes: [0, 1.36, .43, 0, .62, .15, 50], front: [0, 1.04, -1.04, 0, .80, .31, 30], side: [1.5, .96, .25, 0, .80, .25, 32], top: [0, 2.0, .27, 0, .68, .26, 34], left: [-.39, 1.0, -.17, -.09, .70, .27, 41], right: [.39, 1.0, -.17, .09, .70, .27, 41] };
const SET = { eyes: [-.08, 1.44, .44, -.06, .80, -.12, 74], front: [.16, 1.62, -1.42, -.14, .86, .10, 35], side: [1.95, 1.36, .72, -.08, .80, .06, 36], top: [-.04, 2.75, .10, -.04, .7, .09, 38], left: [-.40, .34, .30, 0, 0, 0, 42], right: [.44, .36, -.36, 0, 0, 0, 42] };

let pair = null; // 두 팔은 한 번만 만들어 돌려 쓴다
/** 팔을 불러온다. 못 불러오면 팔 없이 악기만 움직인다 */
export const readyArms = () => loadArms(T).then(() => { pair ??= { L: makeArm('left'), R: makeArm('right') }; }, () => {});

const HANDS = ['R', 'L'], KEYS = ['x', 'y', 'z', 'dx', 'dy', 'dz', 'turn', 'stick'];
export class Drummer {
  /** flat: 스네어 하나만 놓고 치는 연습. source()는 지금 소리를 내는 Runner나 null */
  constructor({ score, targets, flat, lead, grip, stick, source, onhit }) {
    Object.assign(this, { score, targets, flat, lead, grip, source, onhit, runner: null, drift: null, pos: null, out: null, since: -9, t: null });
    this.group = new T.Group(); this.at = { R: new T.Vector3(), L: new T.Vector3() };
    this.info = {}; this.shown = { R: new Float64Array(KEYS.length), L: new Float64Array(KEYS.length) }; this.was = { R: new Float64Array(KEYS.length), L: new Float64Array(KEYS.length) };
    this.v = { lean: new T.Vector3(), to: new T.Vector3() }; this.arm = {}; for (const k of HANDS) this.arm[k] = { shoulder: new T.Vector3(), tip: new T.Vector3(), dir: new T.Vector3(), far: new T.Vector3(), roll: 0, yaw: 0, twist: 0, lift: 0, turn: 0, cost: 0, sore: 0, slip: { yaw: 0, twist: 0, lift: 0 } };
    for (const k of HANDS) { const { shoulder, tip } = this.arm[k]; this.arm[k].aim = { shoulder, tip, dir: new T.Vector3(), roll: 0, swivel: SWIVEL }; }
    if (pair) for (const k of HANDS) { const s = stickModel(stick); s.position.y = STICK.length - (stick?.len ?? BASIC.len) / 1000; const hold = new T.Group(); hold.add(s); pair[k].stick?.removeFromParent(); pair[k].stick = hold; pair[k].relax(); this.group.add(pair[k].root); setGrip(T, pair[k], grip, 0); holdStick(pair[k], hold); }
    this.#plan(100, Infinity);
  }
  #plan(bpm, loops) { this.body = new Player(planMotion(this.score, { targets: this.targets, bpm, lead: this.lead, grips: { R: this.grip === 'traditional' ? 'american' : this.grip, L: this.grip }, loops })); }
  /** 소리의 시계. 기기마다 띄엄띄엄 가는 오디오 시계를 화면의 시계에 부드럽게 맞춘다 */
  #clock(t) { const off = heard() - t; this.drift = this.drift === null || abs(off - this.drift) > .06 ? off : this.drift + (off - this.drift) * .06; return t + this.drift; }

  /** t는 초. 아직 움직이면 참 */
  frame(t) {
    const run = this.source(), live = run?.alive && (run.last || run.queue.length);
    if (live && run !== this.runner) {
      const q = run.sequencer; this.runner = run; this.drift = this.pos = null;
      this.#plan(q.arch ? max(q.arch.top, q.bpm) : q.bpm, q.loops);
      if (this.out) { for (const k of HANDS) this.was[k].set(this.shown[k]); this.since = t; }
    }
    if (live) {
      const c = this.#clock(t), ev = run.last ?? run.queue[0], bpm = ev.bpm, pos = positionAt(ev, run.queue, c, this.score);
      if (this.pos !== null && pos > this.pos && pos - this.pos < this.score.ticks) this.body.plan.between(this.pos, pos, bpm, this.onhit);
      this.pos = pos; this.out = this.body.at(pos, bpm, t);
    } else { this.pos = null; this.out = this.body.rest(t); }
    if (pair) this.pose(t);
    return Boolean(live) || this.body.moving || t - this.since < .3;
  }
  pose(t) {
    const { torso } = this.out, sit = this.flat ? SIT.flat : SIT.kit, { lean } = this.v, a = -torso.turn * DEG, b = torso.lean * DEG, u = min(1, (t - this.since) / .3), k0 = u * u * (3 - 2 * u);
    let sum = 0; lean.set(0, 0, 0);
    for (const k of HANDS) {
      const arm = pair[k], o = this.out[k], m = k === 'R' ? 1 : -1, s = this.shown[k], { shoulder, tip, dir, far } = this.arm[k];
      for (let i = 0; i < KEYS.length; i++) s[i] = u < 1 ? this.was[k][i] + (o[KEYS[i]] - this.was[k][i]) * k0 : o[KEYS[i]];
      tip.set(s[0], s[1], s[2]); dir.set(s[3], s[4], s[5]).normalize();
      const x = m * HALF, z = -SPINE * sin(b); shoulder.set(sit.x + x * cos(a) + z * sin(a), HIP + SPINE * cos(b), sit.z - x * sin(a) + z * cos(a));
      const trad = this.grip === 'traditional' && k === 'L', g = setGrip(T, arm, this.grip, max(0, min(TILT, s[7])));
      this.arm[k].roll = trad ? 95 + 26 * (1 - exp(-max(0, s[6]) / 40)) : g.roll + s[6]; // 레귤러의 왼손은 손바닥을 뒤집으며 든다
      holdStick(arm, arm.stick);
      // 팔을 거의 뻗어도 모자라면 그만큼 몸이 따라 나간다
      far.copy(hold(T, arm, this.#aim(k)).wrist).sub(shoulder); const d = far.length(), over = d - .94 * (arm.lengths.upper + arm.lengths.fore);
      far.multiplyScalar((over > .04 ? over : over > -.04 ? (over + .04) ** 2 / .16 : 0) / d); const w = far.length(); lean.addScaledVector(far, w); sum += w;
    }
    if (sum) lean.divideScalar(sum); // 더 먼 손 쪽으로
    const dt = min(.05, max(0, t - this.t)), first = this.t === null; this.t = t;
    for (const k of HANDS) {
      const { shoulder, far } = this.arm[k]; shoulder.addScaledVector(lean, .8).addScaledVector(far, .2);
      if (first) this.#settle(k); else this.#ease(k, dt);
      // 자세가 한참 불편하면 다른 자세를 찾아 미끄러지듯 옮겨 간다
      const a = this.arm[k], { slip } = a; for (const n in slip) slip[n] *= exp(-dt * 9);
      a.sore = a.cost > 6 ? a.sore + dt : 0; if (a.sore > .3) { const { yaw, twist, lift } = a; this.#settle(k); slip.yaw += yaw - a.yaw; slip.twist += twist - a.twist; slip.lift += lift - a.lift; a.sore = -1; }
      let r = this.#try(k); if (r.short > 0) { shoulder.addScaledVector(far.copy(this.wrist).sub(shoulder).normalize(), r.short + .002); r = this.#try(k); }
      this.info[k] = r; this.at[k].copy(this.arm[k].tip).addScaledVector(this.arm[k].aim.dir, -.2);
    }
  }
  /** 팁과 스틱의 기울기는 두고, 스틱이 놓인 방향(yaw), 손바닥(twist), 팔꿈치(lift)만 돌려 본다 */
  #aim(k) {
    const a = this.arm[k], { dir, aim, slip } = a, y = (a.yaw + slip.yaw) * DEG;
    aim.dir.set(dir.x * cos(y) + dir.z * sin(y), dir.y, dir.z * cos(y) - dir.x * sin(y)); aim.roll = a.roll + a.twist + slip.twist; aim.swivel = SWIVEL + a.lift + slip.lift;
    return aim;
  }
  #try(k) { const { wrist, q } = hold(T, pair[k], this.#aim(k)), { shoulder, aim } = this.arm[k]; this.wrist = wrist; return reach(pair[k], shoulder, wrist, q, aim.swivel); }
  #strain(k) {
    const r = this.#try(k), a = this.arm[k], past = (v, lo, hi) => (max(0, lo - v, v - hi) / 10) ** 2;
    return past(r.ulnar, -10, 20) + past(r.wristFlex, -45, 45) + past(r.pron, -62, 72) + (a.yaw / 45) ** 2 + (a.twist / 40) ** 2 + (a.lift / 40) ** 2;
  }
  /** 처음에는 여러 자세에서 시작해 보고 가장 편한 것을 고른다 */
  #settle(k) {
    const a = this.arm[k], old = a.slip; let best = null; a.slip = { yaw: 0, twist: 0, lift: 0 };
    for (const yaw of [0, -45, 45]) for (const twist of [0, -35, 35]) { Object.assign(a, { yaw, twist, lift: 0 }); for (let i = 0; i < 30; i++) this.#ease(k, .1); const cost = this.#strain(k); if (!best || cost < best.cost - .01) best = { cost, yaw: a.yaw, twist: a.twist, lift: a.lift }; }
    a.yaw = best.yaw; a.twist = best.twist; a.lift = best.lift; a.slip = old;
  }
  /** 손목이 편한 쪽으로 조금씩 고쳐 쥔다. 한 번에 하나씩 */
  #ease(k, dt) {
    const a = this.arm[k], [n, lo, hi] = FREE[a.turn = (a.turn + 1) % FREE.length], step = 4, most = 700 * dt, was = a[n];
    const c = a.cost = this.#strain(k); a[n] = was + step; const p = this.#strain(k); a[n] = was - step; const q = this.#strain(k);
    const bend = p + q - 2 * c, go = bend > 1e-6 ? step * (q - p) / 2 / bend : step * Math.sign(q - p);
    a[n] = max(lo, min(hi, was + max(-most, min(most, go * (1 - exp(-dt * 40))))));
  }
  stickOf(k) { return pair[k].stick; }
  /** 보는 자리의 시점. 드럼 세트에서 손 가까이 앉으면 손을 따라간다 */
  view(name) {
    const v = from(...(this.flat ? PAD : SET)[name]);
    if (this.follows(name)) this.goal(name, v.t);
    return v;
  }
  follows(name) { return !this.flat && (name === 'left' || name === 'right' || name === 'eyes'); }
  goal(name, to) { return name === 'eyes' ? to.set(...SET.eyes.slice(3, 6)).add(this.v.lean) : to.copy(this.at[name === 'left' ? 'L' : 'R']); }
  chase(name, t, dt) { t.lerp(this.goal(name, this.v.to), 1 - exp(-dt * 3.2)); }
  free() { if (pair) for (const k of HANDS) { pair[k].stick.traverse(o => o.geometry?.dispose()); pair[k].root.removeFromParent(); } }
}
