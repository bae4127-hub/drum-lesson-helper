// 하루 목표를 채운 날의 상여금: 축하 화면과 폭죽, 북 굴림과 뽑기, 그리고 치는 중의 조용한 표시.
// 액수는 store.js의 drawBonus가 누르는 순간에 정해 적는다. 여기의 움직임은 이미 적힌 액수를 보여 줄 뿐이다.
import { h, icon, calm } from './dom.js';
import { unlock, context, speaker, stroke } from '../audio.js';
import { themeOf } from '../themes.js';
import { dayKey, spell } from '../time.js';
import { won } from '../game.js';
import * as S from '../store.js';

// ── 언제 ──────────────────────────────────────────────
let host = null, waiting = 0, box = null;
const running = app => (app.practice.running ? { day: dayKey(app.practice.info.startedAt), seconds: app.practice.elapsed } : null);
const due = app => S.bonusDue(app.state, dayKey(), running(app));
const titleOf = day => `${day === dayKey() ? '오늘' : '어제'} 목표 달성`;

/** 화면이 바뀔 때와 치는 동안 1초마다: 받을 것이 있으면 오늘 탭에 점을 달고, 멈춰 있으면 축하 화면을 연다 */
export function mark(app) {
  host = app;
  const on = due(app).length > 0, tab = document.querySelector('#tabs [data-id="today"]');
  tab?.classList.toggle('bonus-due', on);
  if (on) tab?.setAttribute('aria-label', '오늘, 목표 달성'); else tab?.removeAttribute('aria-label');
  if (on && !app.practice.running) later();
}
const later = () => { waiting ||= setTimeout(cheer, 500); };
/** 날마다 한 번만 스스로 연다. 창이 떠 있으면(정산 따위) 닫힐 때까지 기다린다 */
function cheer() {
  waiting = 0;
  if (host.practice.running || document.visibilityState !== 'visible') return;
  const day = due(host).at(-1);
  if (!day || day <= (host.state.bonus.cheered ?? '')) return;
  if (document.querySelector('dialog[open]')) return later();
  show(host, day);
}
globalThis.document?.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && host) later(); });

/** 오늘 화면의 자리. 언제나 보인다: 남은 시간 → (치는 중이면 표시만) → 받는 단추 → 받은 액수 */
export function bonusSlot(app) {
  const el = h('div', { class: 'bonus-slot' });
  let was = '';
  const draw = () => {
    const day = due(app)[0], busy = app.practice.running, got = S.bonusOf(app.state, dayKey()), { minutes, left } = S.bonusLeft(app.state, dayKey(), running(app));
    const rest = spell(Math.ceil(left / 60) * 60), higher = minutes > app.state.settings.goalMinutes, key = day ? `${day} ${busy}` : got ? `got ${got}` : `${minutes} ${higher} ${rest}`;
    if (key === was) return;
    was = key;
    el.replaceChildren(day && busy ? h('p', { class: 'bonus-mark' }, titleOf(day))
      : day ? h('button', { type: 'button', class: 'bonus-call', onclick: () => show(app, day, true) }, h('small', {}, titleOf(day)), h('b', {}, '상여금 받기'))
      : got ? h('p', { class: 'bonus-call rest' }, h('small', {}, '오늘 상여금'), h('b', {}, won(got)))
      : h('button', { type: 'button', class: 'bonus-call rest', onclick: () => app.go('metro') }, h('small', {}, '목표 달성 상여금', higher && h('span', {}, `오늘 가장 높았던 목표 ${spell(minutes * 60)} 기준`)), h('b', {}, `${rest} 남음`)));
  };
  draw();
  return { el, draw };
}

// ── 릴 ────────────────────────────────────────────────
export const ROLL = 2.9, LAND = 3.5; // 북이 멎는 때와 액수가 서는 때(초). 그 사이는 숨죽이는 시간
/** 왼쪽 릴부터. speed는 1초에 도는 칸, stop − slow초부터 고르게 느려져 stop에 선다. land가 있는 맨 앞 릴은 반 칸 못 미쳐 멈췄다가 그때 넘어간다 */
export const REELS = [{ speed: 7.5, stop: ROLL, slow: 1.5, land: LAND }, { speed: 15, stop: 2.65, slow: .9 }, { speed: 16, stop: 2.25, slow: .7 },
  { speed: 18, stop: 1.85, slow: .7 }, { speed: 17, stop: 1.45, slow: .6 }, { speed: 19, stop: 1.15, slow: .6 }];
/** 시간 t에 릴이 서 있는 칸. target은 마지막에 설 칸 */
export function reelAt({ speed, stop, slow, land }, target, t) {
  const end = land ? target - .5 : target, left = stop - t;
  if (left > slow) return end - speed * (left - slow / 2);
  if (left > 0) return end - speed * left * left / (2 * slow);
  if (!land) return end + .16 * Math.sin(-28 * left) * Math.exp(12 * left); // 살짝 지나쳤다가 제자리
  if (t < land) return end + .03 * Math.sin(-34 * left) * Math.min(1, -6 * left); // 넘어갈 듯 말 듯
  return target - .5 * Math.exp(-22 * (t - land)) * Math.cos(19 * (t - land));
}
function reel(values) {
  const strip = h('span', {}, [values.at(-1), ...values, values[0]].map(v => h('i', {}, v))), el = h('b', { class: 'bonus-reel' }, strip);
  return { el, set(p, fast = false) {
    const n = values.length, q = ((p % n) + n) % n;
    strip.style.transform = `translateY(${.35 - (q + 1) * 1.2}em)`;
    el.classList.toggle('fast', fast);
  } };
}

// ── 북 ────────────────────────────────────────────────
/** 북 굴림: 낱타로 띄엄띄엄 시작해 버즈로 촘촘해지며 커진다. [{ t(초), force, art, hand }] */
export function rollHits(end = ROLL) {
  const out = [];
  for (let t = 0; t < end - .03;) {
    const k = t / end;
    out.push({ t, force: .2 + .78 * k ** 1.5, art: k < .3 ? null : 'buzz', hand: out.length % 2 ? 'L' : 'R' });
    t += .135 - .088 * Math.min(1, k * 1.15);
  }
  return out;
}
/** 굴림은 따로 모아 내보낸다. 건너뛰면 예약해 둔 것까지 한 번에 끈다 */
function drumroll() {
  const ctx = context(), main = speaker(), to = lane => { const g = ctx.createGain(); g.connect(lane); return g; };
  const out = to(main);
  out.kit = Object.fromEntries(Object.entries(main.kit).map(([id, lane]) => [id, to(lane)]));
  const at = ctx.currentTime + .04, all = [out, ...Object.values(out.kit)];
  for (const g of all) { g.gain.setValueAtTime(.66, at); g.gain.setTargetAtTime(0, at + ROLL, .05); } // 버즈의 끝자락까지 잡아 숨죽이는 시간을 만든다. 낮춘 만큼 심벌이 더 크게 터진다
  for (const x of rollHits()) stroke({ part: 'snare', art: x.art, force: x.force, hand: x.hand }, at + x.t, out);
  return () => { for (const g of all) g.disconnect(); };
}
const wait = ms => new Promise(done => setTimeout(done, ms, false));
/** 소리를 열고 소리 시계가 실제로 움직일 때까지 기다린다. 갓 연 장치는 잠깐 멈춰 있어, 그대로 시작하면 북보다 심벌이 먼저 터진다 */
async function listen() {
  await unlock();
  const from = context().currentTime;
  for (let i = 0; i < 100 && context().currentTime === from; i++) await wait(25);
  return context().currentTime > from;
}
/** 액수가 서는 순간: 크래시와 스플래시, 킥과 림샷을 한 번에 */
function bang() {
  for (const [part, force, art] of [['crash', 1.15], ['splash', 1], ['kick', 1.15], ['snare', 1.1, 'rimshot']]) stroke({ part, force, art }, context().currentTime, speaker());
}

// ── 폭죽 ──────────────────────────────────────────────
// [몇 초 뒤, 가로, 세로(화면에 대한 비율), 색, 크기, 고리 모양]
const PARTY = [[0, .5, .23, 0, 1.15], [.15, .18, .15, 1, .8], [.45, .82, .19, 2, .9], [.95, .3, .3, 1, .75, true], [1.3, .7, .11, 0, 1], [1.9, .5, .17, 2, 1.25], [2.25, .18, .27, 0, .8], [2.45, .82, .29, 1, .85]];
// 액수가 서면 글자는 비워 두고 위아래에서 터진다
const FINALE = [[0, .5, .2, 0, 1.4], [0, .14, .25, 1, .85], [0, .86, .23, 2, .85], [.3, .3, .11, 1, .9], [.5, .72, .1, 0, 1], [.7, .2, .7, 2, .8], [.9, .5, .16, 0, 1.2, true], [1.05, .8, .68, 1, .85], [1.3, .14, .3, 2, .7], [1.45, .86, .3, 0, .7], [1.65, .5, .76, 0, .8, true]];
/** 테마의 색을 밤하늘에서 빛나게: 색감은 그대로 두고 진하고 밝게. 잿빛이면 금빛의 색감을 쓴다 */
export function vivid(hex, spare = hex) {
  const hsl = color => {
    const [r, g, b] = [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16) / 255), max = Math.max(r, g, b), d = max - Math.min(r, g, b), l = max - d / 2;
    return { h: !d ? 0 : 60 * (max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4), s: d ? d / (1 - Math.abs(2 * l - 1)) : 0 };
  };
  const own = hsl(hex), use = own.s < .18 ? hsl(spare) : own;
  return `hsl(${Math.round(use.h)} 92% 66%)`;
}
/** 중력에 끌리고 꼬리를 남기며 반짝이는 불꽃. 다 지면 저절로 멈춘다 */
function fireworks(canvas, colors) {
  const g = canvas.getContext('2d'), rand = Math.random, white = '#fff6e6';
  let W = 0, H = 0, parts = [], rockets = [], glows = [], frame = 0, last = 0, clock = 0, unfaded = 0;
  const fit = () => {
    const d = Math.min(2, devicePixelRatio || 1), w = canvas.clientWidth, ht = canvas.clientHeight;
    if (W === w && H === ht) return;
    W = w; H = ht; canvas.width = w * d; canvas.height = ht * d;
    g.setTransform(d, 0, 0, d, 0, 0);
  };
  const spark = (x, y, vx, vy, life, color, width, drag, blink) => parts.push({ x, y, vx, vy, age: 0, life, color, width, drag, blink });
  function burst({ x, y, color, power, ring }) {
    const size = Math.min(W, H, 520), n = Math.round((ring ? 56 : 96) * Math.min(1.2, power)), turn = rand() * 7;
    glows.push({ x: x * W, y: y * H, r: size * .34 * power, color, age: 0, life: .34, bright: .065 });
    for (let i = 0; i < n; i++) {
      const a = ring ? turn + i / n * Math.PI * 2 : rand() * Math.PI * 2, v = size * power * 1.15 * (ring ? 1 : .15 + .95 * Math.sqrt(rand()));
      spark(x * W, y * H, Math.cos(a) * v, Math.sin(a) * v - size * .12, .9 + rand() * (ring ? .3 : 1), rand() < .1 ? white : color, 1.5 + rand() * 1.7, 2.3 + rand() * .5, rand() < .5);
    }
  }
  function step(now) {
    const dt = Math.min(.034, Math.max(0, (now - last) / 1000));
    last = now; clock += dt;
    fit();
    unfaded += dt;
    if (unfaded >= .03) { // 지난 그림을 지워 꼬리를 남긴다. 너무 조금씩 지우면 옅은 자국이 끝내 남는다
      g.globalCompositeOperation = 'destination-out';
      g.globalAlpha = 1 - Math.exp(-unfaded * 13);
      g.fillStyle = '#000';
      g.fillRect(0, 0, W, H);
      unfaded = 0;
    }
    g.globalCompositeOperation = 'lighter'; // 번지는 빛만 더하고, 불꽃은 제 색 그대로 긋는다
    for (const o of glows) {
      o.age += dt;
      const k = Math.max(0, 1 - o.age / o.life), fill = g.createRadialGradient(o.x, o.y, 0, o.x, o.y, o.r);
      fill.addColorStop(0, o.color); fill.addColorStop(1, 'transparent');
      g.globalAlpha = o.bright * k * k; g.fillStyle = fill; g.fillRect(o.x - o.r, o.y - o.r, o.r * 2, o.r * 2);
    }
    glows = glows.filter(o => o.age < o.life);
    g.globalCompositeOperation = 'source-over';
    const lines = new Map(); // 색·밝기·굵기가 같은 것끼리 한 번에 긋는다
    const line = (color, alpha, width, ...at) => {
      const key = `${color} ${alpha} ${width}`;
      if (!lines.has(key)) lines.set(key, [color, alpha, width, []]);
      lines.get(key)[3].push(...at);
    };
    rockets = rockets.filter(r => {
      const k = (clock - r.at) / .55;
      if (k < 0) return true;
      if (k >= 1) { burst(r); return false; }
      const e = 1 - (1 - k) ** 2, x = (r.x + (r.from - r.x) * (1 - e)) * W, y = H + (r.y - 1) * H * e;
      if (r.px !== undefined) line(white, .5, 2, r.px, r.py, x, y);
      r.px = x; r.py = y;
      if (rand() < .5) spark(x, y, rand() * 30 - 15, 20 + rand() * 40, .2 + rand() * .2, r.color, 1.5, 2, true);
      return true;
    });
    parts = parts.filter(p => {
      p.age += dt;
      if (p.age >= p.life) return false;
      const k = Math.exp(-p.drag * dt), x = p.x, y = p.y;
      p.vx *= k; p.vy = p.vy * k + 190 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      const left = 1 - p.age / p.life, twinkle = p.blink && left < .55 ? (rand() < .45 ? .15 : 1.25) : 1;
      const alpha = Math.min(1, Math.ceil(Math.min(1, left * 1.6) * twinkle * 5) / 5), width = Math.max(1, Math.round(p.width * (.5 + left * .7) * 2) / 2);
      line(p.color, alpha, width, x, y, p.x, p.y);
      return true;
    });
    g.lineCap = 'round';
    for (const [color, alpha, width, at] of lines.values()) {
      g.globalAlpha = alpha; g.strokeStyle = color; g.lineWidth = width; g.beginPath();
      for (let i = 0; i < at.length; i += 4) { g.moveTo(at[i], at[i + 1]); g.lineTo(at[i + 2] + .1, at[i + 3]); }
      g.stroke();
    }
    g.globalAlpha = 1;
    if (!parts.length && !rockets.length && !glows.length) { g.clearRect(0, 0, W, H); frame = 0; return; }
    frame = requestAnimationFrame(step);
  }
  const run = () => { if (!frame) { last = performance.now(); frame = requestAnimationFrame(step); } };
  return {
    party(list) {
      fit();
      for (const [wait, x, y, c, power, ring] of list) {
        const r = { at: clock + wait, x, y, from: x + (x - .5) * .1, color: colors[c % colors.length], power, ring };
        if (wait) rockets.push({ ...r, at: r.at - Math.min(wait, .55) + .55 * (wait < .55) }); else burst(r);
      }
      run();
    },
    /** 액수가 서는 순간 뒤에서 번지는 빛 */
    flash(y, color) { fit(); glows.push({ x: W / 2, y: H * y, r: Math.max(W, H) * .55, color, age: 0, life: .7, bright: .05 }); run(); },
    stop() { cancelAnimationFrame(frame); frame = 0; parts = []; rockets = []; glows = []; g.clearRect(0, 0, W, H); },
    free() { this.stop(); canvas.width = canvas.height = 0; },
  };
}

// ── 화면 ──────────────────────────────────────────────
/** 축하 화면. straight면 누른 단추가 곧 뽑기다 */
function show(app, day, straight = false) {
  if (box) return;
  if (day > (app.state.bonus.cheered ?? '')) { app.state.bonus.cheered = day; app.save(); }
  const c = themeOf(app.trying ?? app.state.theme).dark;
  const canvas = h('canvas', { class: 'bonus-sky', 'aria-hidden': 'true' });
  const mid = h('div', { class: 'bonus-mid', role: 'status' }), foot = h('div', { class: 'bonus-foot' });
  const shut = h('button', { type: 'button', class: 'iconbtn bonus-shut', 'aria-label': '닫기', onclick: () => close() }, icon('close', 22));
  const view = box = h('dialog', { class: 'bonus', tabindex: '-1', 'aria-label': titleOf(day), style: { '--bn-hero': c.hero, '--bn-ink': c.ink, '--bn-sub': c['hero-sub'], '--bn-gold': c.gold, '--bn-on-gold': c['on-gold'] } }, canvas, shut, mid, foot);
  let sky = null, stage = 'cheer', amount = 0, quiet = null, frame = 0, timer = 0, pressed = 0, landed = 0, reels = [], targets = [];
  const button = (text, onclick) => h('button', { type: 'button', class: 'bonus-go', onclick }, text);

  async function roll() {
    if (stage !== 'cheer') return;
    amount = S.drawBonus(app.state, day);
    if (!amount) return close();
    app.save(); // 액수는 움직이기 전에 저장한다. 앱을 닫아도 다시 뽑히지 않는다
    stage = 'roll';
    pressed = performance.now();
    const sound = listen().catch(() => false); // 누른 손끝에서 불러야 아이폰에서 소리가 난다
    const digits = [...String(amount)];
    reels = digits.map((_, i) => reel(i ? [...'0123456789'] : ['1', '2', '3']));
    targets = digits.map((d, i) => Number(d) - (i ? 0 : 1));
    shut.hidden = true;
    foot.replaceChildren();
    mid.replaceChildren(h('p', { class: 'bonus-label' }, '목표 달성 상여금'),
      h('p', { class: 'bonus-sum' }, h('span', { 'aria-hidden': 'true' }, reels.slice(0, 3).map(r => r.el), h('em', {}, ','), reels.slice(3).map(r => r.el), h('small', {}, '원'))));
    sky?.stop();
    view.classList.add('rolling');
    if (calm()) return jump();
    reels.forEach((r, i) => r.set(reelAt(REELS[i], targets[i], 0), true));
    const heard = await Promise.race([sound, wait(2500)]);
    if (stage !== 'roll' || box !== view) return; // 기다리는 사이에 건너뛰었거나 닫았다
    if (heard) quiet = drumroll();
    const start = performance.now();
    const step = now => {
      const t = Math.max(0, (now - start) / 1000);
      reels.forEach((r, i) => { const at = reelAt(REELS[i], targets[i], t); r.set(at, at - reelAt(REELS[i], targets[i], t - .02) > .2); });
      if (t >= LAND && stage === 'roll') land();
      if (t < LAND + .5) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
  }
  /** 도는 것을 멈추고 결과를 바로 세운다 */
  function jump(silent) {
    cancelAnimationFrame(frame);
    reels.forEach((r, i) => r.set(targets[i]));
    land(silent);
  }

  function land(silent = false) {
    stage = 'done';
    landed = performance.now();
    quiet?.(); quiet = null;
    view.classList.replace('rolling', 'landed');
    mid.append(h('p', { class: 'sr' }, won(amount)));
    if (!silent) unlock().then(() => { if (box === view) bang(); }, () => {});
    if (!silent) navigator.vibrate?.([70, 40, 220]);
    sky?.flash(.46, c.gold);
    sky?.party(FINALE);
    timer = setTimeout(() => { foot.replaceChildren(button('확인', () => close())); shut.hidden = false; }, calm() ? 0 : 800);
  }

  // 화면을 건드리면 건너뛴다: 폭죽은 걷고, 뽑기는 결과로, 결과는 닫기
  view.addEventListener('pointerdown', e => {
    if (e.target.closest('button')) return;
    if (stage === 'cheer') { sky?.stop(); view.classList.add('now'); }
    else if (stage === 'roll') { if (performance.now() - pressed > 350) jump(); } // 뽑기를 두 번 누른 손끝에 다 넘어가지 않게
    else if (performance.now() - landed > 900) close();
  });
  const hidden = () => { if (document.visibilityState === 'hidden' && stage === 'roll') jump(true); };
  document.addEventListener('visibilitychange', hidden);
  function finish() {
    if (box !== view) return;
    box = null;
    cancelAnimationFrame(frame);
    clearTimeout(timer);
    quiet?.();
    sky?.free();
    document.removeEventListener('visibilitychange', hidden);
    const toast = document.getElementById('toast');
    if (view.contains(toast)) document.body.append(toast);
    view.remove();
    app.render();
  }
  function close() { if (view.open) view.close(); finish(); }
  view.addEventListener('close', finish);

  document.body.append(view);
  view.showModal();
  view.focus({ preventScroll: true }); // 처음부터 단추에 테두리가 둘러지지 않게
  if (!calm()) sky = fireworks(canvas, [vivid(c.gold), vivid(c.accent, c.gold), vivid(c.hero, c.accent)]);
  if (straight) return roll();
  mid.replaceChildren(h('p', { class: 'bonus-hail' }, '축하합니다'), h('h2', {}, titleOf(day)), h('p', { class: 'bonus-time' }, spell(S.daySeconds(app.state, day))));
  foot.replaceChildren(button('상여금 받기', roll));
  sky?.party(PARTY);
}
