// 악기에 인쇄된 것과 닳은 자국을 그린다. 3D 모형(models.js)과 악기점 그림(art/)이 같은 그림을 쓴다.
// 헤드는 드러머가 내려다본 원판이고 위쪽이 12시다. 길이는 헤드의 반지름을 1로 본다.
import { MARKS } from '../lib/marks.js';

const { PI, sin, cos, min, max, hypot, sqrt, abs } = Math, clamp = v => min(1, max(0, v));
const FACE = '"Helvetica Neue", Arial, sans-serif';
export const SPREAD = 1.02; // 그림의 끝은 테 아래로 조금 들어간다
const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
const rolls = seed => { let x = seed * 7919 + 1; return () => (x = (x * 48271) % 2147483647) / 2147483647; };
const paths = {};

/** 브랜드 표시를 (x, y)가 가운데가 되게 w×h 안에 그린다. 표시가 없는 브랜드는 이름을 쓴다. */
export function mark(g, brand, x, y, w, h, color, dot = null) {
  const id = brand.toLowerCase().replace(/ /g, '-'), m = MARKS[id];
  g.fillStyle = color;
  if (!m) { const s = min(h, w / brand.length * 1.6); g.font = `700 ${s}px ${FACE}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(brand, x, y, w); return; }
  const k = min(w / 1000, h / m[0]);
  g.save(); g.translate(x, y); g.scale(k, k); g.translate(-500, -m[0] / 2);
  g.beginPath(); g.rect(4, 3, 992, m[0] - 6); g.clip(); // 본뜰 때 남은 가장자리의 실선
  const path = (paths[id] ??= new Path2D(m[1])); g.fill(path, m[2] ? 'evenodd' : 'nonzero');
  if (dot) { g.beginPath(); g.rect(0, 0, 1000, 60); g.clip(); g.fillStyle = dot; g.fill(path); } // 빅퍼스의 i 위 빨간 점
  g.restore();
}
function words(g, text, x, y, h, color, align = 'center', weight = 700) { g.fillStyle = color; g.font = `${weight} ${h / .72}px ${FACE}`; g.textAlign = align; g.textBaseline = 'alphabetic'; g.fillText(text, x, y + h / 2); }

// ── 헤드 ──────────────────────────────────────────────
const circle = (g, x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, 2 * PI); };
const band = (g, r, w, color) => { g.strokeStyle = color; g.lineWidth = w; circle(g, 0, 0, r); g.stroke(); };
function coat(g, tint, N) { // 뿌린 코팅의 고운 알갱이
  const t = canvas(192, 192), q = t.getContext('2d'), im = q.createImageData(192, 192), a = im.data, next = rolls(9);
  for (let i = 0; i < a.length; i += 4) { const n = (next() - .5) * 9; a[i] = tint[0] + n; a[i + 1] = tint[1] + n; a[i + 2] = tint[2] + n; a[i + 3] = 255; }
  q.putImageData(im, 0, 0); g.fillStyle = g.createPattern(t, 'repeat'); g.fillRect(0, 0, N, N);
}
function hide(g) { // 가죽처럼 보이는 섬유
  const next = rolls(31);
  for (let i = 0; i < 420; i++) { const x = next() * 2.2 - 1.1, y = next() * 2.2 - 1.1, r = .04 + next() * .16, q = g.createRadialGradient(x, y, 0, x, y, r), dark = next() > .45; q.addColorStop(0, dark ? 'rgb(140 138 128 / .13)' : 'rgb(250 246 236 / .22)'); q.addColorStop(1, 'rgb(150 148 138 / 0)'); g.fillStyle = q; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
  for (let i = 0; i < 900; i++) { const x = next() * 2.2 - 1.1, y = next() * 2.2 - 1.1, a = next() * 6.28, l = .02 + next() * .09, b = a + (next() - .5) * 1.4; g.strokeStyle = next() > .4 ? 'rgb(252 249 240 / .3)' : 'rgb(128 124 112 / .16)'; g.lineWidth = .002 + next() * .003; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + cos(a) * l, y + sin(a) * l, x + (cos(a) + cos(b)) * l, y + (sin(a) + sin(b)) * l); g.stroke(); }
}
/**
 * 닳은 자국. 처음에는 회색 스틱 자국, 다음에는 검게 때가 타고 코팅이 벗겨지고, 갈라지다가 끝내 뚫린다.
 * 같은 차례로 그려서, 더 닳아도 먼저 난 자국은 그 자리에 남는다.
 */
function wearing(g, wear, { clear, kick }) {
  const next = rolls(kick ? 57 : 23), gauss = () => (next() + next() + next() + next() - 2) * .87, X = 0, Y = kick ? .02 : .07, wide = kick ? .13 : .27;
  const early = clamp(wear / .3), dirty = clamp((wear - .22) / .4), bare = clamp((wear - .42) / .43), crack = clamp((wear - .8) / .2);
  g.save(); g.translate(X, Y);
  const soil = (r, a) => { const q = g.createRadialGradient(0, 0, 0, 0, 0, r); q.addColorStop(0, `rgb(38 37 38 / ${a})`); q.addColorStop(.55, `rgb(44 43 43 / ${a * .55})`); q.addColorStop(1, 'rgb(50 50 50 / 0)'); g.fillStyle = q; circle(g, 0, 0, r); g.fill(); };
  soil(wide * 2, early * .10 + dirty * (clear ? .16 : .30));
  if (kick) { // 비터는 늘 같은 자리를 친다
    soil(.17, early * .22 + dirty * .45); band(g, .105, .012, `rgb(30 30 31 / ${early * .18 + dirty * .3})`);
  }
  const strokes = Math.round((kick ? 60 : 210) * early + (kick ? 90 : 430) * dirty);
  for (let i = 0; i < strokes; i++) { // 팁이 닿아 미끄러진 짧은 자국. 오른손과 왼손의 두 방향
    const x = gauss() * wide, y = gauss() * wide * .85, side = next() > .45 ? 1 : -1, a = -PI / 2 + side * (.5 + next() * .35), l = .012 + next() * .05, w = .006 + next() * .011, t = next();
    g.strokeStyle = clear && t > .45 ? `rgb(238 240 242 / ${.10 + t * .16})` : `rgb(${46 + t * 34} ${46 + t * 33} ${48 + t * 34} / ${.10 + t * .15})`;
    g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y); g.lineTo(x + cos(a) * l, y + sin(a) * l); g.stroke();
  }
  if (bare > 0) { // 코팅이 벗겨져 필름이 드러난 자리. 투명 헤드는 뿌옇게 패인다.
    const n = Math.round(150 * bare);
    for (let i = 0; i < n; i++) {
      const x = gauss() * wide * .62, y = gauss() * wide * .55, r = (.012 + next() * .04) * (.5 + .5 * bare), k = 7, off = next() * 6;
      g.beginPath(); for (let j = 0; j < k; j++) { const a = off + j / k * 2 * PI, q = r * (.6 + next() * .7); g[j ? 'lineTo' : 'moveTo'](x + cos(a) * q, y + sin(a) * q * .8); } g.closePath();
      g.fillStyle = clear ? 'rgb(226 229 232 / .16)' : 'rgb(116 113 106 / .42)'; g.fill();
      if (!clear) { g.strokeStyle = 'rgb(48 47 46 / .22)'; g.lineWidth = .003; g.stroke(); }
    }
    soil(wide * .8, bare * .16);
  }
  if (crack > 0) {
    const lines = [];
    for (const [a0, len, bend] of [[.35, .36, .5], [2.55, .30, -.6], [4.35, .22, .4], [5.5, .16, -.5]]) {
      const l = len * (.3 + .7 * crack), pts = [[0, 0]]; let a = a0;
      for (let i = 0; i < 12; i++) { a += bend / 12 + (next() - .5) * .42; const p = pts.at(-1); pts.push([p[0] + cos(a) * l / 12, p[1] + sin(a) * l / 12]); }
      lines.push(pts);
    }
    const trace = (pts, dx, dy, w, color) => { g.strokeStyle = color; g.lineJoin = 'round'; for (let i = 1; i < pts.length; i++) { g.lineWidth = w * (1.15 - i / pts.length); g.beginPath(); g.moveTo(pts[i - 1][0] + dx, pts[i - 1][1] + dy); g.lineTo(pts[i][0] + dx, pts[i][1] + dy); g.stroke(); } };
    for (const p of lines) { trace(p, .006, .008, .016, 'rgb(20 20 20 / .25)'); trace(p, -.003, -.005, .011, 'rgb(246 245 240 / .75)'); trace(p, 0, 0, .008, 'rgb(8 8 9 / .95)'); }
    if (wear >= 1) { // 뚫린 구멍. 가장자리는 안으로 말려 밝게 보인다.
      const rim = [], n = 26; for (let i = 0; i < n; i++) { const a = i / n * 2 * PI, spike = max(...[.35, 2.55, 4.35, 5.5].map(q => max(0, 1 - abs(((a - q + PI * 3) % (2 * PI)) - PI) / .34))); rim.push([a, (kick ? .085 : .105) * (.72 + next() * .3 + spike * 1.15)]); }
      const shape = k => { g.beginPath(); rim.forEach(([a, r], i) => g[i ? 'lineTo' : 'moveTo'](cos(a) * r * k, sin(a) * r * k)); g.closePath(); };
      g.save(); shape(1.16); g.fillStyle = 'rgb(28 28 28 / .35)'; g.fill(); g.translate(-.002, -.004); shape(1.09); g.fillStyle = clear ? 'rgb(240 243 245 / .7)' : 'rgb(214 211 202)'; g.fill(); g.restore();
      g.globalCompositeOperation = 'destination-out'; shape(1); g.fillStyle = '#000'; g.fill();
      for (const p of lines) { g.lineWidth = .012; g.beginPath(); g.moveTo(...p[0]); for (const q of p.slice(1, 7)) g.lineTo(...q); g.stroke(); }
    }
  }
  g.restore();
}
/** 헤드 한 장. s는 shapes.js의 헤드(없으면 북에 원래 끼워져 오는 흰 헤드), brand는 만든 곳 */
export function headSkin(s, brand, wear = 0, { kick = false, size = 1024 } = {}) {
  const c = canvas(size, size), g = c.getContext('2d'), clear = s.film === 'clear', ink = s.tint ? '#dfe8fb' : '#28282a';
  if (s.film === 'coated') coat(g, [239, 239, 236], size); else if (!clear) coat(g, [221, 216, 203], size);
  g.translate(size / 2, size / 2); g.scale(size / 2 / SPREAD, size / 2 / SPREAD);
  if (clear) { g.fillStyle = s.tint ? 'rgb(46 104 214 / .62)' : 'rgb(226 234 240 / .16)'; circle(g, 0, 0, 1.02); g.fill(); }
  if (s.film === 'fiberskyn') hide(g);
  if (s.tint) { const next = rolls(41); for (let i = 0; i < 46; i++) { const a = next() * 6.28, d = sqrt(next()) * .92, r = .01 + next() * .06; g.fillStyle = 'rgb(150 190 250 / .16)'; g.beginPath(); g.ellipse(cos(a) * d, sin(a) * d, r, r * (.4 + next() * .5), next() * 3, 0, 2 * PI); g.fill(); } }
  if (s.dot) { circle(g, 0, 0, s.dot); g.fillStyle = 'rgb(120 120 132 / .42)'; g.fill(); band(g, s.dot, .005, 'rgb(90 90 100 / .3)'); } // 아랫면에 붙어 코팅 너머로 비친다
  if (s.patch) { circle(g, 0, 0, s.patch); g.fillStyle = 'rgb(250 251 252 / .42)'; g.fill(); band(g, s.patch, .005, 'rgb(255 255 255 / .6)'); }
  if (s.ring) { const [a, b] = s.ring; band(g, (a + b) / 2, b - a, !clear ? 'rgb(150 150 152 / .16)' : brand === 'Aquarian' ? 'rgb(14 13 13 / .96)' : 'rgb(205 212 208 / .5)'); }
  if (s.glue) { const next = rolls(77); band(g, (s.glue + .97) / 2, .97 - s.glue, 'rgb(214 218 222 / .10)'); for (let i = 0; i < 260; i++) { const a = next() * 6.28, d = s.glue + .02 + next() * .18, r = .008 + next() * .03; circle(g, cos(a) * d, sin(a) * d, r); g.fillStyle = 'rgb(236 240 244 / .05)'; g.fill(); } }
  for (const [r, w, color = 'rgb(10 10 11 / .94)'] of s.lines ?? []) band(g, r, w, color);
  if (s.mesh) { band(g, s.mesh, .026, 'rgb(188 191 191 / .7)'); g.setLineDash([.006, .007]); band(g, s.mesh, .024, 'rgb(60 63 66 / .5)'); g.setLineDash([]); }
  if (s.holes) for (let i = 0; i < 22; i++) { const a = (i + .5) / 22 * 2 * PI; circle(g, cos(a) * s.holes, sin(a) * s.holes, .0085); g.fillStyle = '#1b1b1c'; g.fill(); }
  if (s.print) {
    const [top, low, w, ...lines] = s.print, onRing = s.ring && clear && low > s.ring[0] - .04 && brand === 'Aquarian';
    if (onRing) { g.save(); circle(g, 0, 0, s.ring[1] - .008); g.arc(0, 0, s.ring[0] + .006, 0, 2 * PI, true); g.clip(); g.fillStyle = '#e9e9e6'; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 1, -PI / 2 - .33, -PI / 2 + .33); g.fill(); g.restore(); }
    mark(g, brand, 0, -(top + low) / 2, onRing ? w * .8 : w, top - low, ink);
    for (const [text, y, h] of lines) {
      if (brand === 'Evans') { words(g, text, w / 2, -y, h, ink, 'right'); const t = g.measureText(text).width; g.strokeStyle = ink; g.lineWidth = .003; g.strokeRect(-w / 2, -y - h / 2 + .003, w - t - .02, h - .006); }
      else words(g, text, 0, onRing ? -(s.ring[0] - .035) : -y, h, ink);
    }
  }
  if (wear > 0) wearing(g, wear, { clear, kick });
  return c;
}

// ── 심벌 ──────────────────────────────────────────────
/** 심벌의 (x, z)가 뚫린 자리인가. 반지름을 1로 본다. holes: [{ at, r, n, turn }] */
export const pierced = (holes, x, z) => holes.some(({ at, r, n, turn = 0 }) => { const step = 2 * PI / n, a = Math.atan2(z, x) - turn * step, near = Math.round(a / step) * step; const q = hypot(x, z); return hypot(q * cos(a - near) - at, q * sin(a - near)) < r; });
/** 심벌 무늬에 맞춘 구멍 그림: 가로는 돈 각도, 세로는 가장자리(위)에서 가운데까지. 검은 곳이 뚫린다. */
export function holeMask(holes) {
  const W = 1024, H = 512, c = canvas(W, H), g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.fillStyle = '#000';
  for (const { at, r, n, turn = 0 } of holes) for (let i = 0; i < n; i++) {
    const a = PI / 2 - (i + turn) * 2 * PI / n, u0 = (a / (2 * PI) % 1 + 1) % 1;
    for (const shift of [-1, 0, 1]) { g.beginPath(); for (let j = 0; j < 40; j++) { const q = j / 40 * 2 * PI, x = at + r * cos(q), y = r * sin(q); g.lineTo((u0 + shift + Math.atan2(y, x) / (2 * PI)) * W, (1 - hypot(x, y)) * H); } g.fill(); }
  }
  return c;
}
const PALE = new Set(['dark', 'dry']);
/** 심벌에 찍힌 글자. 위 절반은 브랜드, 아래 절반은 모델 이름 */
export function cymbalInk(p, finish) {
  const c = canvas(512, 384), g = c.getContext('2d'), ink = PALE.has(finish) ? 'rgb(226 214 190 / .92)' : 'rgb(16 13 10 / .9)';
  mark(g, p.brand, 256, 124, 490, 236, ink);
  const name = p.name.replace(/ (Hi-?Hats?|Hats)$/i, ''), s = min(62, 480 / (name.length * .58)); g.font = `600 ${s}px ${FACE}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = ink; g.fillText(name, 256, 300, 490);
  words(g, p.size.replace('″', '″ / ') + `${Math.round(parseFloat(p.size) * 2.54)}cm`, 256, 352, 19, ink, 'center', 500);
  return c;
}

// ── 북 ────────────────────────────────────────────────
/** 통에 박힌 이름판 */
export function badge(brand) {
  const c = canvas(384, 192), g = c.getContext('2d'), q = g.createLinearGradient(0, 0, 0, 192);
  q.addColorStop(0, '#f2f3f4'); q.addColorStop(.5, '#c3c6c9'); q.addColorStop(1, '#e2e4e6');
  g.beginPath(); g.roundRect(6, 6, 372, 180, 46); g.fillStyle = q; g.fill(); g.lineWidth = 5; g.strokeStyle = '#8b8e92'; g.stroke();
  mark(g, brand, 192, 96, 300, 118, '#17181a');
  return c;
}
/** 베이스 드럼 앞 헤드의 이름 */
export function frontInk(brand, light) { const c = canvas(1024, 512), g = c.getContext('2d'); mark(g, brand, 512, 256, 1000, 440, light ? '#ecebe6' : '#151517'); return c; }

// ── 스틱 ──────────────────────────────────────────────
export const STICK_INK = { lo: 34, hi: 254, arc: 1.25 }; // 글자를 찍는 자리: 뒤끝에서 mm, 앞면에서 양쪽으로 라디안
/** 스틱의 글자. 왼쪽이 팁 쪽이고, 팁에서 손잡이 쪽으로 읽는다. */
export function stickInk(s, brand, finish) {
  const { lo, hi, arc } = STICK_INK, W = 2048, px = W / (hi - lo), H = Math.round(2 * arc * s.d / 2 * px), c = canvas(W, H), g = c.getContext('2d'), at = mm => (hi - mm) * px, dark = s.dip ? '#f3efe6' : '#1b1b1c', red = '#c92c26';
  if (s.mark) { const [a, b] = s.mark; mark(g, brand, at((a + b) / 2), H / 2, (b - a) * px, H * .62, dark, brand === 'Vic Firth' ? red : null); }
  for (const [mm, w] of s.bands ?? []) { g.fillStyle = dark; g.fillRect(at(mm + w / 2), 0, w * px, H); }
  for (const [text, mm, h, hot] of s.text ?? []) words(g, text, at(mm), H / 2, h * px, hot ? red : dark, 'center', 700);
  return c;
}
