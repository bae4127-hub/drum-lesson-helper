// 악기에 인쇄된 것과 닳은 자국을 그린다. 3D 모형(models.js)과 악기점 그림(art/)이 같은 그림을 쓴다.
// 헤드는 드러머가 내려다본 원판이고 위쪽이 12시다. 길이는 헤드의 반지름을 1로 본다.
import { MARKS } from '../lib/marks.js';
import { opened } from './wear.js';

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
const grains = new Map();
function grain(tint) { // 뿌린 코팅의 고운 알갱이
  const t = canvas(192, 192), q = t.getContext('2d'), im = q.createImageData(192, 192), a = im.data, next = rolls(9);
  for (let i = 0; i < a.length; i += 4) { const n = (next() - .5) * 9; a[i] = tint[0] + n; a[i + 1] = tint[1] + n; a[i + 2] = tint[2] + n; a[i + 3] = 255; }
  q.putImageData(im, 0, 0); return t;
}
function coat(g, tint, N) { if (!grains.has(`${tint}`)) grains.set(`${tint}`, grain(tint)); g.fillStyle = g.createPattern(grains.get(`${tint}`), 'repeat'); g.fillRect(0, 0, N, N); }
function hide(g) { // 가죽처럼 보이는 섬유
  const next = rolls(31);
  for (let i = 0; i < 420; i++) { const x = next() * 2.2 - 1.1, y = next() * 2.2 - 1.1, r = .04 + next() * .16, q = g.createRadialGradient(x, y, 0, x, y, r), dark = next() > .45; q.addColorStop(0, dark ? 'rgb(140 138 128 / .13)' : 'rgb(250 246 236 / .22)'); q.addColorStop(1, 'rgb(150 148 138 / 0)'); g.fillStyle = q; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
  for (let i = 0; i < 900; i++) { const x = next() * 2.2 - 1.1, y = next() * 2.2 - 1.1, a = next() * 6.28, l = .02 + next() * .09, b = a + (next() - .5) * 1.4; g.strokeStyle = next() > .4 ? 'rgb(252 249 240 / .3)' : 'rgb(128 124 112 / .16)'; g.lineWidth = .002 + next() * .003; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + cos(a) * l, y + sin(a) * l, x + (cos(a) + cos(b)) * l, y + (sin(a) + sin(b)) * l); g.stroke(); }
}
/** 닳은 자국을 그림에 입힌다. worn은 wear.js가 셈한 헤드 한 장이라 3D와 같은 자리에 같은 자국이 난다. 빛은 왼쪽 위에서 온다 */
function wearing(g, N, worn, { clear, r }) {
  const { soot, white, bare, z, gap, split } = worn.fields, M = sqrt(soot.length), im = g.getImageData(0, 0, N, N), a = im.data, next = rolls(63), torn = worn.tears.length > 0, step = 2 * r * SPREAD / M;
  const at = (f, x, y) => { const u = min(M - 1.001, max(0, x)), v = min(M - 1.001, max(0, y)), i = u | 0, j = v | 0, p = u - i, q = v - j, o = j * M + i; return (f[o] * (1 - p) + f[o + 1] * p) * (1 - q) + (f[o + M] * (1 - p) + f[o + M + 1] * p) * q; };
  for (let y = 0, o = 0; y < N; y++) for (let x = 0; x < N; x++, o += 4) {
    const n = next() + next() - 1; if (!a[o + 3]) continue; // 난수는 칸마다 뽑아 두어 자국이 늘어도 알갱이가 제자리에 있다
    const u = (x + .5) / N * M - .5, v = (y + .5) / N * M - .5, s = at(soot, u, v), w = at(white, u, v), off = clamp((at(bare, u, v) * 2 - 1 + n * .25 - .3) / .3), near = at(gap, u, v), lit = ((at(z, u + 1, v) - at(z, u - 1, v)) * .55 + (at(z, u, v + 1) - at(z, u, v - 1)) * .83) / (2 * step);
    const lay = (c, k) => { const all = k + a[o + 3] / 255 * (1 - k); for (let i = 0; i < 3; i++) a[o + i] = (c[i] * k + a[o + i] * a[o + 3] / 255 * (1 - k)) / all; a[o + 3] = all * 255; };
    if (clear) { lay([70, 68, 66], s * .5); lay([236, 240, 243], min(.8, w * .75)); lay(lit > 0 ? [255, 255, 255] : [40, 40, 42], min(.35, abs(lit) * 2.2)); if (split.length) a[o + 3] *= 1 - at(split, u, v) * .18; }
    else { if (off) lay([186, 184, 178], off * .72); const k = .34 ** (clamp(s * (1 + n * .9 * (1 - off))) * (1 - .45 * off)) * (1 + max(-.12, min(.12, lit * .9))); for (let i = 0; i < 3; i++) a[o + i] *= k; lay([232, 231, 226], w * .7); }
    if (!torn && near < .8) lay(clear ? [240, 243, 245] : [16, 15, 15], (1 - clamp(near / .8)) * .85);
  }
  g.putImageData(im, 0, 0);
  for (const tear of worn.tears) { // 찢어진 틈. 한쪽 가장자리는 말려 밝고, 맑은 헤드는 뒤가 그대로 보인다
    const { line } = tear, open = opened(tear), n = line.length - 1, side = (k, more) => line.map(([x, y], i) => { const [x0, y0] = line[max(0, i - 1)], [x1, y1] = line[min(n, i + 1)], l = hypot(x1 - x0, y1 - y0) || 1, d = k * (open(i / n) + more * sin(PI * i / n)); return [(x - (y1 - y0) / l * d) / r, (y + (x1 - x0) / l * d) / r]; }), up = line[n][0] > line[0][0] ? -1 : 1;
    const fill = (list, color) => { g.beginPath(); list.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y)); g.closePath(); g.fillStyle = color; g.fill(); };
    fill([...side(-1, 2.2), ...side(1, 2.2).reverse()], 'rgb(30 28 26 / .22)'); fill([...side(up, 3.2), ...side(-up, .4).reverse()], clear ? 'rgb(250 252 253 / .8)' : 'rgb(206 203 195)');
    if (clear) g.globalCompositeOperation = 'destination-out'; fill([...side(-1, 0), ...side(1, 0).reverse()], '#15120f'); g.globalCompositeOperation = 'source-over';
  }
}
/** 비치는 필름. 헤이지는 뿌옇게 비친다. */
export const SHEER = new Set(['clear', 'hazy']);
/** 검은 테 위에 흰 바탕을 두고 찍는 글자인가 */
const onRing = (s, brand) => s.ring && SHEER.has(s.film) && s.print[1] > s.ring[0] - .04 && brand === 'Aquarian';
/** 헤드의 글자. 왼쪽 위가 (0, 0)이고 1이 반지름인 자리에 그린다 */
function headPrint(g, s, brand, ink) {
  const [top, low, w, ...lines] = s.print, ring = onRing(s, brand);
  if (ring) { g.save(); circle(g, 0, 0, s.ring[1] - .008); g.arc(0, 0, s.ring[0] + .006, 0, 2 * PI, true); g.clip(); g.fillStyle = '#e9e9e6'; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 1, -PI / 2 - .33, -PI / 2 + .33); g.fill(); g.restore(); }
  mark(g, brand, 0, -(top + low) / 2, ring ? w * .8 : w, top - low, ink);
  for (const [text, y, h] of lines) {
    if (brand === 'Evans') { words(g, text, w / 2, -y, h, ink, 'right'); const t = g.measureText(text).width; g.strokeStyle = ink; g.lineWidth = .003; g.strokeRect(-w / 2, -y - h / 2 + .003, w - t - .02, h - .006); }
    else words(g, text, 0, ring ? -(s.ring[0] - .035) : -y, h, ink);
  }
}
/** 글자만 따로 또렷하게. at은 반지름을 1로 본 자리 [왼쪽, 위, 가로, 세로]. 바탕과 섞인 글자면 null */
export function headInk(s, brand) {
  if (!s.print || onRing(s, brand)) return null;
  const [top, , w, ...lines] = s.print, low = min(...lines.map(([, y, h]) => y - h)) - .01, at = [-w * .56, -top - .01, w * 1.12, top + .01 - low], c = canvas(512, Math.round(512 * at[3] / at[2])), g = c.getContext('2d');
  g.scale(512 / at[2], 512 / at[2]); g.translate(-at[0], -at[1]); headPrint(g, s, brand, '#000'); return { c, at };
}
/** 헤드의 무늬를 둥근 띠로 [반지름, 반폭, 짙기, 밝기(선형)]. 그림이 꼭 있어야 하는 헤드면 null */
export function bands(s, brand) {
  if (s.film === 'fiberskyn' || s.print && onRing(s, brand)) return null;
  const list = [], lum = css => { const [r, , , a = 1] = css.match(/[\d.]+/g).map(Number); return [a, (r / 255) ** 2.2]; };
  if (s.dot) list.push([s.dot / 2, s.dot / 2, .42, .19]); if (s.patch) list.push([s.patch / 2, s.patch / 2, .42, .96], [s.patch, .003, .6, 1]);
  if (s.ring) { const [a, b] = s.ring; list.push([(a + b) / 2, (b - a) / 2, ...(!SHEER.has(s.film) ? [.16, .31] : brand === 'Aquarian' ? [.96, .004] : [.5, .62])]); }
  if (s.glue) list.push([(s.glue + .97) / 2, (.97 - s.glue) / 2, .14, .69]);
  for (const [r, w, color = 'rgb(10 10 11 / .94)'] of s.lines ?? []) list.push([r, w / 2, ...lum(color)]);
  return list;
}
/** 헤드 한 장. s는 shapes.js의 헤드(없으면 북에 원래 끼워져 오는 흰 헤드), brand는 만든 곳. worn은 닳은 자국(wear.js), r은 그 반지름(mm). bare면 알갱이와 글자를 빼고(3D에서는 겉면과 글자가 따로다) */
export function headSkin(s, brand, worn = null, { r = 178, size = 1024, bare = false } = {}) {
  const c = canvas(size, size), g = c.getContext('2d'), clear = SHEER.has(s.film), ink = s.tint ? '#dfe8fb' : '#28282a';
  if (!clear) { const tint = s.film === 'coated' ? [239, 239, 236] : [221, 216, 203]; if (bare) { g.fillStyle = `rgb(${tint})`; g.fillRect(0, 0, size, size); } else coat(g, tint, size); }
  g.translate(size / 2, size / 2); g.scale(size / 2 / SPREAD, size / 2 / SPREAD);
  if (clear) { g.fillStyle = s.tint ? 'rgb(46 104 214 / .62)' : s.film === 'hazy' ? 'rgb(229 231 229 / .6)' : 'rgb(226 234 240 / .16)'; circle(g, 0, 0, 1.02); g.fill(); }
  if (s.film === 'fiberskyn') hide(g);
  if (s.tint) { const next = rolls(41); for (let i = 0; i < 46; i++) { const a = next() * 6.28, d = sqrt(next()) * .92, r = .01 + next() * .06; g.fillStyle = 'rgb(150 190 250 / .16)'; g.beginPath(); g.ellipse(cos(a) * d, sin(a) * d, r, r * (.4 + next() * .5), next() * 3, 0, 2 * PI); g.fill(); } }
  if (s.dot) { circle(g, 0, 0, s.dot); g.fillStyle = 'rgb(120 120 132 / .42)'; g.fill(); band(g, s.dot, .005, 'rgb(90 90 100 / .3)'); } // 아랫면에 붙어 코팅 너머로 비친다
  if (s.patch) { circle(g, 0, 0, s.patch); g.fillStyle = 'rgb(250 251 252 / .42)'; g.fill(); band(g, s.patch, .005, 'rgb(255 255 255 / .6)'); }
  if (s.ring) { const [a, b] = s.ring; band(g, (a + b) / 2, b - a, !clear ? 'rgb(150 150 152 / .16)' : brand === 'Aquarian' ? 'rgb(14 13 13 / .96)' : 'rgb(205 212 208 / .5)'); }
  if (s.glue) { const next = rolls(77); band(g, (s.glue + .97) / 2, .97 - s.glue, 'rgb(214 218 222 / .10)'); for (let i = 0; i < 260; i++) { const a = next() * 6.28, d = s.glue + .02 + next() * .18, r = .008 + next() * .03; circle(g, cos(a) * d, sin(a) * d, r); g.fillStyle = 'rgb(236 240 244 / .05)'; g.fill(); } }
  for (const [r, w, color = 'rgb(10 10 11 / .94)'] of s.lines ?? []) band(g, r, w, color);
  if (s.mesh) { band(g, s.mesh, .026, 'rgb(188 191 191 / .7)'); g.setLineDash([.006, .007]); band(g, s.mesh, .024, 'rgb(60 63 66 / .5)'); g.setLineDash([]); }
  if (s.holes) for (let i = 0; i < 22; i++) { const a = (i + .5) / 22 * 2 * PI; circle(g, cos(a) * s.holes, sin(a) * s.holes, .0085); g.fillStyle = '#1b1b1c'; g.fill(); }
  if (s.print && (!bare || onRing(s, brand))) headPrint(g, s, brand, ink);
  if (worn) wearing(g, size, worn, { clear, r });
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
export const PALE_INK = new Set(['dark', 'dry']); // 어두운 심벌에는 밝은 글자
/** 심벌에 찍힌 글자. 위 절반은 브랜드, 아래 절반은 모델 이름 */
export function cymbalInk(p, finish, k = 1) {
  const c = canvas(512 * k, 384 * k), g = c.getContext('2d'), ink = PALE_INK.has(finish) ? 'rgb(226 214 190 / .92)' : 'rgb(16 13 10 / .9)';
  g.scale(k, k); mark(g, p.brand, 256, 124, 490, 236, ink);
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
export function frontInk(brand, color = '#151517') { const c = canvas(1024, 512); mark(c.getContext('2d'), brand, 512, 256, 1000, 440, color); return c; }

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
