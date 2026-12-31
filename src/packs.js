// 택배 상자와 브랜드마다 다른 포장 상자의 겉면을 그린다. 길이는 밀리미터.
// 실제 상자를 보고 짜임새(색, 무늬가 놓이는 자리, 붙은 표)를 따라 새로 그렸다. 무엇을 보았고 무엇을 짐작했는지는 docs/포장.md
import { mark } from './prints.js';
import { product, inches, isDrum } from './gear.js';

const SANS = '"Helvetica Neue", Arial, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif', { PI, sin, cos, max, min, round } = Math;
const rolls = seed => { let x = seed * 7919 + 1; return () => (x = (x * 48271) % 2147483647) / 2147483647; };
const text = (g, s, x, y, h, color = '#111', { align = 'left', weight = 700, wide } = {}) => { g.fillStyle = color; g.font = `${weight} ${h / .72}px ${SANS}`; g.textAlign = align; g.textBaseline = 'alphabetic'; g.fillText(s, x, y, wide); };
const shape = (g, color, ...pts) => { g.fillStyle = color; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.fill(); };
const rule = (g, x, y, x2, y2, w = .5, color = '#111') => { g.strokeStyle = color; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(x2, y2); g.stroke(); };
const frame = (g, x, y, w, h, line = .5) => { g.strokeStyle = '#111'; g.lineWidth = line; g.strokeRect(x, y, w, h); };
function bars(g, code, x, y, w, h, color = '#111') { // 막대 부호: 읽히는 부호는 아니고 번호마다 다르게 생긴 줄
  const r = rolls([...code].reduce((n, c) => n * 31 + c.charCodeAt(0) & 0xffff, 7)), n = 62; let at = 0; g.fillStyle = color;
  while (at < n) { const a = 1 + (r() * 3 | 0), b = 1 + (r() * 3 | 0); g.fillRect(x + at / n * w, y, min(a, n - at) / n * w, h); at += a + b; }
}

/** w×h(mm) 그림 한 장 */
export function sheet(w, h, draw, most = 1100) {
  const k = min(3, most / max(w, h)), c = Object.assign(document.createElement('canvas'), { width: max(2, round(w * k)), height: max(2, round(h * k)) }), g = c.getContext('2d');
  g.scale(k, k); draw(g, w, h); return c;
}

// ── 골판지 ────────────────────────────────────────────
export function kraft(g, w, h, tone = [184, 143, 98], ribs = 'x') {
  const [r, q, b] = tone, next = rolls(w * 3 + h | 0); g.fillStyle = `rgb(${r} ${q} ${b})`; g.fillRect(0, 0, w, h);
  for (let i = 0; i < w * h / 34; i++) { const l = next(); g.fillStyle = l > .5 ? `rgb(255 235 205 / ${next() * .1})` : `rgb(70 42 16 / ${next() * .13})`; g.fillRect(next() * w, next() * h, .5 + next() * 4, .35); }
  g.fillStyle = 'rgb(70 42 16 / .045)'; if (ribs === 'x') for (let x = 0; x < w; x += 6.5) g.fillRect(x, 0, 2.4, h); else for (let y = 0; y < h; y += 6.5) g.fillRect(0, y, w, 2.4);
}
const INK = 'rgb(40 27 17 / .86)';
/** 위쪽 표시, 우산, 유리잔 */
function handling(g, x, y, s) {
  g.save(); g.translate(x, y); g.scale(s / 20, s / 20); g.strokeStyle = g.fillStyle = INK; g.lineWidth = 1.7; g.lineCap = 'round';
  for (const a of [3, 12]) { g.beginPath(); g.moveTo(a, 18); g.lineTo(a, 7); g.stroke(); shape(g, INK, [a - 3.6, 8], [a, 1], [a + 3.6, 8]); } rule(g, -2, 21.5, 17, 21.5, 1.7, INK);
  g.translate(28, 0); g.beginPath(); g.arc(8, 10, 8.5, PI, 0); g.closePath(); g.fill(); g.beginPath(); g.moveTo(8, 10); g.lineTo(8, 18); g.arc(10.4, 18, 2.4, PI, 0, true); g.stroke();
  g.translate(27, 0); shape(g, INK, [2, 1], [15, 1], [12, 11], [5, 11]); g.beginPath(); g.moveTo(8.5, 10); g.lineTo(8.5, 20); g.moveTo(3.5, 21); g.lineTo(13.5, 21); g.stroke(); g.restore();
}
/** 오무엘 택배사의 상자 */
export const parcel = {
  front: (g, w, h) => { kraft(g, w, h); text(g, '오무엘 택배사', w * .06, h * .5, min(26, h * .12), INK, { weight: 800 }); rule(g, w * .06, h * .5 + min(12, h * .06), w * .06 + min(150, w * .4), h * .5 + min(12, h * .06), 1.4, INK); handling(g, w - min(108, w * .32), h - min(48, h * .28), min(26, h * .15)); },
  side: (g, w, h) => { kraft(g, w, h); handling(g, w / 2 - 36, h * .55, min(24, h * .16)); },
  plain: (g, w, h) => kraft(g, w, h), inner: (g, w, h) => kraft(g, w, h, [201, 165, 121], 'y'),
};
/** 운송장. 안에 무엇이 들었는지는 적지 않는다. */
export function waybillInk(g, w, h, { number, name, request }) {
  g.fillStyle = '#fbfaf6'; g.fillRect(0, 0, w, h); g.fillStyle = '#26364d'; g.fillRect(0, 0, w, 11); text(g, '오무엘 택배사', 4, 8, 4.4, '#fff'); text(g, number, w - 4, 7.9, 4, '#fff', { align: 'right', weight: 600 });
  text(g, '받는 분', 4, 18.500, 2.6, '#666', { weight: 500 }); text(g, name, 4, 27, 5.4, '#111', { wide: w - 8 }); rule(g, 4, 31, w - 4, 31, .3, '#999'); text(g, request, 4, 38, 3.2, '#222', { weight: 500, wide: w - 8 });
  rule(g, 4, 42, w - 4, 42, .3, '#999'); bars(g, number, 6, 46, w - 12, h - 57); text(g, number, w / 2, h - 5, 3.4, '#111', { align: 'center', weight: 600 });
}
/** 투명 테이프. 뒤가 비쳐 보이게 알파를 남긴다. */
export const tapeInk = name => (g, w, h) => { g.fillStyle = 'rgb(226 205 164 / .46)'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgb(255 255 255 / .16)'; for (let i = 0, r = rolls(5); i < w / 3; i++) g.fillRect(r() * w, 0, .4 + r(), h); if (name) for (let x = 14; x < w; x += 92) text(g, name, x, h / 2 + 4, 7.5, 'rgb(92 56 22 / .62)', { weight: 800 }); };

// ── 북: 갈색 상자에 검은 글자 ─────────────────────────
const model = (p, i) => [p.no, `${p.name}`.toUpperCase(), i.size ? `${i.size}"` : p.size].filter(Boolean);
function slab(g, x, y, w, h, p, i) { // 흰 표: 모델 번호, 수량, 막대 부호
  const [no, name, size] = [p.no ?? p.id.toUpperCase().slice(0, 12), p.name.toUpperCase(), (p.size ?? '').replace(/[″]/g, '"')], u = h / 40; g.fillStyle = '#fbfbf8'; g.fillRect(x, y, w, h);
  text(g, no, x + 3 * u, y + 9 * u, 6 * u, '#111', { wide: w * .5 }); bars(g, no, x + 3 * u, y + 12 * u, w * .5, 7 * u); text(g, 'QTY 1', x + 3 * u, y + 28 * u, 5 * u, '#111'); bars(g, name, x + w * .58, y + 21 * u, w * .38, 8 * u); text(g, `${size}  ${name}`, x + 3 * u, y + 37 * u, 3.4 * u, '#111', { weight: 600, wide: w - 6 * u });
}
function arrows(g, w, h) { const u = min(w, h) / 9; for (const x of [w * .5 - u * 1.1, w * .5 + u * 1.1]) { shape(g, INK, [x - u * .62, h * .46], [x, h * .3], [x + u * .62, h * .46]); g.fillStyle = INK; g.fillRect(x - u * .24, h * .45, u * .48, h * .2); } text(g, 'THIS END UP', w / 2, h * .76, u * .42, INK, { align: 'center', weight: 800 }); }
const drumBox = (p, i) => ({
  front: (g, w, h) => { kraft(g, w, h, [178, 135, 90]); mark(g, p.brand, w * .5, h * .36, w * .56, h * .34, INK); text(g, p.brand === 'Ludwig' ? 'DRUM COMPANY' : 'DRUMS', w / 2, h * .62, h * .035, INK, { align: 'center', weight: 600 }); slab(g, w * .05, h * .7, min(120, w * .4), min(44, h * .24), p, i); },
  side: (g, w, h) => { kraft(g, w, h, [178, 135, 90]); arrows(g, w, h); },
  flap: p.brand === 'TAMA' ? (g, w, h) => { kraft(g, w, h, [178, 135, 90]); text(g, '- OPEN HERE -', w / 2, h * .3, 11, INK, { align: 'center' }); } : null,
  plain: (g, w, h) => kraft(g, w, h, [178, 135, 90]), inner: (g, w, h) => kraft(g, w, h, [198, 158, 112], 'y'),
});

// ── 헤드: 납작한 종이 상자 ────────────────────────────
const codeOf = (p, size) => (p.no ?? '').replace(/(B|TT|BD|HE|CC|SK1-|-\d{2})(\d{2})/, (all, a, n) => all.slice(0, -n.length) + size);
const use = (p, size) => (p.side === 'snare' ? 'SNARE SIDE' : p.side === 'tom' ? 'TOM RESONANT' : size >= 18 ? 'BASS BATTER' : size === 14 ? 'SNARE BATTER' : 'TOM BATTER');
const BANDS = { G1: '#8e9096', G2: '#4f7fc4', UV1: '#2f3136', HD: '#8b8d93', HY: '#2c3fae', EM: '#d08a1b', EC: '#6d7178' };
/** 에반스의 흰 스티커. 옆면까지 이어지므로 x0부터 그린다. */
function evansLabel(g, x, y, w, h, p, size) {
  const code = codeOf(p, size), band = BANDS[Object.keys(BANDS).find(k => code.includes(k) || p.name.toUpperCase().startsWith(k))] ?? '#8e9096', name = p.name.toUpperCase().replace(/ (COATED|CLEAR|WHITE).*$/, ''), u = w / 100, coat = /Clear|클리어/.test(p.name + p.film) ? 'CLEAR' : p.coat === '헤이지' ? 'HAZY' : 'COATED';
  g.save(); g.beginPath(); g.roundRect(x, y, w, h, 3 * u); g.clip(); g.fillStyle = '#f7f6f2'; g.fillRect(x, y, w, h); g.fillStyle = band; g.fillRect(x, y, w * .62, 14 * u);
  text(g, code, x + 7 * u, y + 9.5 * u, 4.2 * u, '#17181b', { weight: 500 }); text(g, name, x + 7 * u, y + 27 * u, 7.4 * u, '#111', { weight: 800, wide: 54 * u });
  frame(g, x + 7 * u, y + 32 * u, 29 * u, 7 * u, .35); text(g, use(p, size), x + 9 * u, y + 37.2 * u, 3 * u, '#111', { weight: 500, wide: 25 * u }); rule(g, x + 38 * u, y + 35.5 * u, x + 94 * u, y + 35.5 * u, .35);
  const ply = p.ply ?? (/두 겹/.test(p.film) ? 2 : 1); [`${ply} PLY`, coat, `${size}"`].forEach((s, i) => { rule(g, x + (55 + i * 14) * u, y + 18 * u, x + (55 + i * 14) * u, y + 30 * u, .3); text(g, s, x + (57 + i * 14) * u, y + 26 * u, (i === 2 ? 5.4 : 3.2) * u, '#111', { weight: i === 2 ? 800 : 500, wide: 11 * u }); });
  const say = [`${ply === 2 ? 'Two plies' : 'A single ply'} of film, ${coat.toLowerCase()} finish.`, `${size}-inch ${use(p, size).toLowerCase()} head.`]; say.forEach((s, i) => text(g, s, x + 7 * u, y + (46 + i * 5.4) * u, 2.8 * u, '#222', { weight: 400, wide: 58 * u }));
  g.strokeStyle = '#111'; g.lineWidth = .35; for (const r of [13, 9.5, 6, 2.6]) { g.beginPath(); g.arc(x + 80 * u, y + 56 * u, r * u, 0, 7); g.stroke(); } for (let i = 0; i < 16; i++) { const a = i / 16 * 2 * PI; g.beginPath(); g.arc(x + (80 + cos(a) * 11.2) * u, y + (56 + sin(a) * 11.2) * u, .8 * u, 0, 7); g.stroke(); }
  text(g, 'IDEAL FOR', x + 34 * u, y + 63 * u, 2.6 * u, '#111', { align: 'center' }); ['ROCK', 'FUNK'].forEach((s, i) => { frame(g, x + (7 + i * 29) * u, y + 66 * u, 26 * u, 6.5 * u, .35); text(g, s, x + (20 + i * 29) * u, y + 70.8 * u, 3 * u, '#111', { align: 'center', weight: 500 }); });
  const t = p.tone ?? {}, pct = v => min(.9, max(.1, v)); [['ATTACK', 'DEFINED', 'BALANCED', .55 - (t.bright ?? 0) * .08], ['SUSTAIN', 'LONG', 'SHORT', t.len ? .8 : ply === 2 ? .55 : .3], ['TONE', 'BRIGHT', 'DARK', .5 - (t.bright ?? 0) * .1], ['DURABILITY', 'EXTENDED', 'AVERAGE', ply === 2 ? .25 : .6]].forEach(([s, a, b, v], i) => {
    const q = x + (15 + i * 16) * u, top = y + 80 * u, tall = h - 92 * u; rule(g, q - 4 * u, top, q - 4 * u, top + tall, .25); for (let j = 0; j < 7; j++) rule(g, q - 3 * u, top + tall * j / 6, q + 3 * u, top + tall * j / 6, .25); g.fillStyle = '#111'; g.fillRect(q - 3.4 * u, top + tall * pct(v) - 1.4 * u, 6.8 * u, 2.8 * u);
    text(g, a, q + 1 * u, top - 1.6 * u, 2 * u, '#111', { align: 'center', weight: 400 }); text(g, b, q + 1 * u, top + tall + 4 * u, 2 * u, '#111', { align: 'center', weight: 400 }); g.save(); g.translate(q - 5.6 * u, top + tall); g.rotate(-PI / 2); text(g, s, 0, 0, 2.9 * u, '#111', { weight: 800 }); g.restore(); });
  g.restore();
}
function evansFace(g, w, h) { // 빨강 위에 각진 흰 조각과 같은 빨강의 옅은 면, 점으로 된 그물
  g.fillStyle = '#a91722'; g.fillRect(0, 0, w, h); const u = w / 100; shape(g, '#b4222d', [0, 40 * u], [46 * u, 0], [100 * u, 0], [100 * u, 22 * u], [30 * u, 100 * u], [0, 100 * u]); shape(g, '#98121c', [60 * u, 100 * u], [100 * u, 52 * u], [100 * u, 100 * u]); shape(g, '#ae1c27', [72 * u, 0], [100 * u, 0], [100 * u, 34 * u]);
  g.fillStyle = 'rgb(255 255 255 / .16)'; for (let y = 48; y < 98; y += 1.5) for (let x = 64; x < 99; x += 1.5) if (x + y > 136 && x - y < 34) { g.beginPath(); g.arc(x * u, y * u, .3 * u, 0, 7); g.fill(); }
  const W = '#f2f1ee', L = '#dcdad6'; for (const [c, ...q] of [[W, [70, 0], [83, 0], [76, 9], [63, 9]], [L, [86, 0], [100, 0], [100, 6], [95, 12], [79, 12]], [W, [66, 12], [78, 12], [70, 23], [58, 23]], [W, [82, 15], [94, 15], [86, 26], [74, 26]], [L, [97, 15], [100, 12], [100, 27], [89, 27]], [W, [76, 29], [88, 29], [81, 38], [69, 38]], [W, [92, 30], [100, 30], [100, 42], [84, 42]], [L, [85, 45], [96, 45], [90, 53], [79, 53]]]) shape(g, c, ...q.map(([x, y]) => [x * u, y * u]));
  rule(g, 0, 88 * u, 100 * u, 60 * u, .7, 'rgb(90 8 14 / .5)'); rule(g, 0, 88.5 * u, 100 * u, 60.5 * u, .4, 'rgb(255 160 160 / .4)');
  mark(g, 'Evans', 72 * u, 84 * u, 40 * u, 9 * u, '#fff'); text(g, 'D R U M H E A D S', 72 * u, 93.5 * u, 2.6 * u, '#fff', { align: 'center', weight: 500, wide: 40 * u });
}
const HEADS = {
  Evans: (p, size) => ({
    top: (g, w, h) => { evansFace(g, w, h); evansLabel(g, w * .035, h * .06, w * .42, w * .5, p, size); },
    edge: (g, w, h) => { g.fillStyle = '#a91722'; g.fillRect(0, 0, w, h); g.fillStyle = '#f7f6f2'; g.fillRect(w * .035, h * .08, w * .42, h * .84); text(g, codeOf(p, size), w * .06, h * .62, h * .26, '#111', { weight: 700, wide: w * .18 }); bars(g, codeOf(p, size), w * .28, h * .22, w * .14, h * .56); mark(g, 'Evans', w * .78, h * .5, w * .24, h * .42, '#fff'); },
    side: (g, w, h) => { g.fillStyle = '#9b141e'; g.fillRect(0, 0, w, h); }, color: '#a91722' }),
  Remo: (p, size) => ({
    top: (g, w, h) => { g.fillStyle = '#f1f0ec'; g.fillRect(0, 0, w, h); const u = w / 100; g.save(); g.beginPath(); g.rect(0, 0, w, h); g.clip(); for (const [r, c] of [[60, '#e2e0da'], [50, '#f1f0ec'], [40, '#e2e0da'], [30, '#f1f0ec'], [20, '#e2e0da']]) { g.fillStyle = c; g.beginPath(); g.arc(88 * u, 90 * u, r * u, 0, 7); g.fill(); } g.restore(); g.fillStyle = '#17181a'; g.fillRect(0, 0, 9 * u, h); g.fillStyle = '#c0392b'; g.fillRect(9 * u, 0, 1.6 * u, h);
      mark(g, 'Remo', 40 * u, 28 * u, 46 * u, 20 * u, '#17181a'); text(g, p.name.toUpperCase(), 17 * u, 58 * u, 4.6 * u, '#17181a', { weight: 800, wide: 74 * u }); text(g, `${size}"  ${use(p, size)}`, 17 * u, 66 * u, 3 * u, '#17181a', { weight: 500 }); g.fillStyle = '#fff'; g.fillRect(17 * u, 76 * u, 34 * u, 14 * u); frame(g, 17 * u, 76 * u, 34 * u, 14 * u, .3); bars(g, p.no, 19 * u, 78 * u, 30 * u, 7 * u); text(g, codeOf(p, size), 34 * u, 88.6 * u, 2.2 * u, '#111', { align: 'center', weight: 500 }); },
    edge: (g, w, h) => { g.fillStyle = '#17181a'; g.fillRect(0, 0, w, h); mark(g, 'Remo', w * .14, h * .5, w * .16, h * .52, '#f1f0ec'); text(g, `${p.name.toUpperCase()}  ${size}"`, w * .96, h * .64, h * .28, '#f1f0ec', { align: 'right', wide: w * .6 }); },
    side: (g, w, h) => { g.fillStyle = '#e6e4de'; g.fillRect(0, 0, w, h); }, color: '#f1f0ec' }),
  other: (p, size) => ({
    top: (g, w, h) => { g.fillStyle = '#eceae4'; g.fillRect(0, 0, w, h); const u = w / 100; g.fillStyle = '#27405f'; g.fillRect(0, h - 26 * u, w, 26 * u); mark(g, p.brand, 50 * u, 34 * u, 66 * u, 20 * u, '#27405f'); text(g, p.name.toUpperCase(), 50 * u, 56 * u, 4.4 * u, '#222', { align: 'center', wide: 80 * u }); text(g, `${size}"`, 50 * u, h - 9 * u, 9 * u, '#fff', { align: 'center' }); },
    edge: (g, w, h) => { g.fillStyle = '#27405f'; g.fillRect(0, 0, w, h); text(g, `${p.name.toUpperCase()}  ${size}"`, w * .05, h * .64, h * .3, '#fff', { wide: w * .8 }); },
    side: (g, w, h) => { g.fillStyle = '#dcd9d2'; g.fillRect(0, 0, w, h); }, color: '#eceae4' }),
};

// ── 심벌: 검은 상자, 또는 갈색 상자 ───────────────────
const series = p => (p.name.match(/^(K Custom|K Constantinople|K Sweet|A Custom|[A-Z]{1,4}\b|\d{3,4}|PST 7|Byzance|Traditional|Xist)/)?.[0] ?? p.name).toUpperCase();
function zildjianLid(g, w, h, list) {
  const u = w / 100, r = rolls(41), first = product(list[0].id), letter = first.name[0]; const bg = g.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, '#0b0b0d'); bg.addColorStop(1, '#141416'); g.fillStyle = bg; g.fillRect(0, 0, w, h);
  for (const [x, a] of [[62, -.5], [74, -.24], [86, .04], [96, .28]]) { const q = g.createLinearGradient(x * u, 8 * u, (x + a * 60) * u, 66 * u); q.addColorStop(0, 'rgb(255 238 205 / .30)'); q.addColorStop(1, 'rgb(255 238 205 / 0)'); shape(g, q, [x * u - 1.5 * u, 8 * u], [x * u + 1.5 * u, 8 * u], [(x + a * 60 + 11) * u, 68 * u], [(x + a * 60 - 11) * u, 68 * u]); } // 무대 조명
  for (let i = 0; i < 46; i++) { const x = r() * 104 - 2, y = 60 + r() * 9, s = 1.6 + r() * 1.7; g.fillStyle = `rgb(${8 + r() * 10} ${8 + r() * 9} ${9 + r() * 10})`; g.beginPath(); g.arc(x * u, y * u, s * u, 0, 7); g.fill(); g.fillRect((x - s * 1.4) * u, (y + s * .7) * u, s * 2.8 * u, 14 * u); if (r() > .66) { g.save(); g.translate(x * u, y * u); g.rotate(-.4 + r() * .8); g.fillRect(-.7 * u, -(9 + r() * 7) * u, 1.4 * u, 12 * u); g.restore(); } } // 손을 든 사람들
  g.save(); g.font = `900 ${76 * u}px Georgia, "Times New Roman", serif`; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; const m = document.createElement('canvas'); m.width = g.canvas.width; m.height = g.canvas.height; const q = m.getContext('2d'); q.setTransform(g.getTransform()); q.fillStyle = '#77787c'; q.font = g.font; q.fillText(letter, 4 * u, 60 * u, 52 * u); q.globalCompositeOperation = 'destination-out'; for (let y = 0; y < 66; y += 2.5) q.fillRect(0, y * u, 60 * u, 1.05 * u); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(m, 0, 0); g.restore(); // 가로줄로 된 큰 글자
  mark(g, 'Zildjian', 81 * u, 10 * u, 28 * u, 11 * u, '#f3f1ea');
  g.save(); g.beginPath(); g.rect(0, 0, w, h); g.clip(); const c = g.createRadialGradient(34 * u, 112 * u, 2 * u, 34 * u, 112 * u, 42 * u); c.addColorStop(0, '#d9b56a'); c.addColorStop(.24, '#7a551f'); c.addColorStop(.3, '#c79a4c'); c.addColorStop(1, '#8a6227'); g.fillStyle = c; g.beginPath(); g.ellipse(34 * u, 112 * u, 42 * u, 35 * u, 0, 0, 7); g.fill(); const sh = g.createConicGradient(-.4, 34 * u, 112 * u); for (let i = 0; i <= 16; i++) sh.addColorStop(i / 16, i % 2 ? 'rgb(30 16 2 / .5)' : `rgb(255 236 190 / ${i % 4 ? .1 : .34})`); g.fillStyle = sh; g.fill(); g.strokeStyle = 'rgb(40 24 6 / .3)'; g.lineWidth = .3 * u; for (let i = 6; i < 42; i += .9) { g.beginPath(); g.ellipse(34 * u, 112 * u, i * u, i * .835 * u, 0, 0, 7); g.stroke(); } g.restore();
  g.fillStyle = '#c9a552'; g.fillRect(66 * u, 78 * u, 30 * u, 16 * u); g.strokeStyle = '#17130a'; g.lineWidth = .3 * u; g.strokeRect(67 * u, 79 * u, 28 * u, 14 * u); text(g, list.length > 1 ? `${letter} CYMBALS` : series(first), 81 * u, 84 * u, 2.7 * u, '#17130a', { align: 'center', wide: 25 * u }); list.slice(0, 4).forEach((i, n) => text(g, `${product(i.id).size.replace('″', '"')} ${product(i.id).name.replace(/^(K|A|S) /, '').toUpperCase()}`, 81 * u, (87 + n * 2.1) * u, 1.35 * u, '#17130a', { align: 'center', weight: 600, wide: 25 * u }));
}
const CYMBALS = {
  Zildjian: list => ({ top: (g, w, h) => zildjianLid(g, w, h, list), edge: (g, w, h) => { g.fillStyle = '#0d0d0f'; g.fillRect(0, 0, w, h); mark(g, 'Zildjian', w * .5, h * .5, w * .3, h * .62, '#f3f1ea'); }, side: (g, w, h) => { g.fillStyle = '#0d0d0f'; g.fillRect(0, 0, w, h); }, inner: parcel.inner, color: '#0d0d0f' }),
  other: list => { const p = product(list[0].id); return { top: (g, w, h) => { kraft(g, w, h, [180, 138, 92]); mark(g, p.brand, w * .5, h * .4, w * .64, h * .3, INK); text(g, list.length > 1 ? 'CYMBAL SET' : series(p), w * .5, h * .68, w * .026, INK, { align: 'center' }); slab(g, w * .06, h * .78, w * .3, w * .11, p, list[0]); }, edge: (g, w, h) => { kraft(g, w, h, [180, 138, 92]); mark(g, p.brand, w * .5, h * .5, w * .3, h * .6, INK); }, side: (g, w, h) => kraft(g, w, h, [174, 132, 88]), inner: parcel.inner, color: '#b48a5c' }; },
};
/** 심벌을 담은 비닐: 크게 찍힌 브랜드 글자 */
export const bagInk = brand => (g, w, h) => { g.fillStyle = 'rgb(236 242 250 / .13)'; g.fillRect(0, 0, w, h); if (!brand) return; g.save(); g.translate(w / 2, h / 2); g.rotate(-.62); mark(g, brand, 0, -h * .02, w * .74, h * .5, 'rgb(12 12 14 / .93)'); g.restore(); };

/** 심벌 위에 놓인 작은 종이 */
export const cardInk = brand => (g, w, h) => { g.fillStyle = '#efede7'; g.fillRect(0, 0, w, h); mark(g, brand, w / 2, h * .3, w * .6, h * .2, '#1a1a1c'); for (let i = 0; i < 7; i++) rule(g, w * .16, h * (.52 + i * .05), w * (i === 6 ? .5 : .84), h * (.52 + i * .05), .5, 'rgb(20 20 22 / .4)'); };

// ── 스틱: 종이 집 ─────────────────────────────────────
const SLEEVE = { 'Vic Firth': ['#f1efe8', '#17181a', '#c0282d'], Vater: ['#1a1a1c', '#eceae4', '#b8412c'], Promark: ['#20293a', '#f1efe8', '#c9a552'], Zildjian: ['#111113', '#f1efe8', '#c9a552'] };
const sleeve = p => { const [bg, ink, hot] = SLEEVE[p.brand] ?? ['#eee', '#111', '#888']; const back = (g, w, h) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); };
  return { top: (g, w, h) => { back(g, w, h); g.fillStyle = hot; g.fillRect(0, h * .72, w, h * .02); g.save(); g.translate(w / 2, h * .36); g.rotate(-PI / 2); mark(g, p.brand, 0, 0, h * .42, w * .52, ink); g.restore(); text(g, (p.no ?? '').toUpperCase(), w / 2, h * .82, w * .22, ink, { align: 'center', wide: w * .8 }); text(g, p.name.toUpperCase(), w / 2, h * .87, w * .07, ink, { align: 'center', weight: 500, wide: w * .86 }); }, edge: back, side: back, color: bg }; };

// ── 어떤 상자에 담겨 오는가 ───────────────────────────
const IN = .0254, CYMBAL = ['hihat', 'crash', 'ride', 'splash', 'china'];
/** 브랜드의 상자들을 모두 담는 택배 상자. 크기는 미터. tall은 안에 쌓이는 높이 */
export function cartonOf(packs) {
  const pad = .045, tall = max(...packs.map(p => p.h), min(.85, packs.reduce((n, p) => n + p.h + .002, 0)));
  return { w: max(.24, ...packs.map(p => p.w)) + pad, d: max(.2, ...packs.map(p => p.d)) + pad, h: tall + .1, tall };
}
/** 주문한 것을 브랜드의 상자로 나눈다. 같은 브랜드의 심벌은 한 상자에 모여 온다. 크기는 미터. 작은 상자가 먼저 */
export function packsOf(items) {
  const out = [], sets = new Map();
  items.forEach((i, at) => {
    const p = product(i.id), it = { at, ...i }; if (!p) return;
    if (CYMBAL.includes(p.kind)) { const key = p.brand, set = sets.get(key); if (set && set.items.length < 5) return void set.items.push(it); const box = { type: 'lid', brand: p.brand, items: [it] }; sets.set(key, box); return void out.push(box); }
    if (p.kind === 'head') { const w = i.size * IN + .034; return void out.push({ type: 'slip', brand: p.brand, items: [it], w, d: w, h: i.size >= 18 ? .034 : .026, skin: (HEADS[p.brand] ?? HEADS.other)(p, i.size) }); }
    if (p.kind === 'stick') return void out.push({ type: 'slip', brand: p.brand, items: [it], w: .056, d: .435, h: .03, skin: sleeve(p) });
    const bell = p.kind === 'cowbell', r = bell ? .2 : inches(p) * IN + .075, deep = bell ? .12 : (parseFloat(p.size.split('×')[1]) || 6) * IN + .1;
    out.push({ type: 'carton', brand: p.brand, items: [it], w: r, d: bell ? .2 : r, h: deep, fill: p.brand === 'Gretsch' ? 'kraft' : bell ? 'kraft' : 'foam', skin: drumBox(p, i) });
  });
  for (const b of out) if (b.type === 'lid') { b.items.sort((a, c) => inches(product(a.id)) - inches(product(c.id))); const w = max(...b.items.map(i => inches(product(i.id)))) * IN + .05; Object.assign(b, { w, d: w, h: .045 + b.items.length * .012 + (b.items.some(i => product(i.id).kind === 'hihat') ? .04 : 0), skin: (CYMBALS[b.brand] ?? CYMBALS.other)(b.items) }); }
  return out.sort((a, b) => a.w * a.d * a.h - b.w * b.d * b.h);
}
