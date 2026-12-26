// 놀이방에서 만들어 보관함에 넣은 악기: 어디서나 쓰는 모형과 소리를 만들어 준다.
import { T, makers } from '../models.js';
import { Plate, METALS } from './metal.js';
import { Wall } from './wood.js';
import { Skin, inkOf, hoopHead, lugsOf } from './looks.js';
import { plate, drum } from './voice.js';

const built = new Map(), voices = new Map();
const open = p => { let it = built.get(p.id); if (!it) built.set(p.id, it = { body: p.made.type === 'plate' ? Plate.load(p.made.data) : Wall.load(p.made.data) }); return it; };
export function modelOf(p) {
  const it = open(p); if (!it.mesh) {
    const s = new Skin(it.body); s.sync(); it.mesh = new T.Group(); it.mesh.add(s.mesh); s.mesh.frustumCulled = true;
    if (p.made.type === 'plate') { const ink = inkOf(it.body), up = it.body.shape(); if (ink) s.mesh.add(ink); s.mesh.position.set(-up.x0, -up.bow * .9, -up.y0); } else { const w = it.body, g = new T.Group(); w.heads.forEach((q, i) => { if (!q) return; const o = hoopHead(w.out + .001, q.pull); o.position.y = (i ? 1 : -1) * w.depth / 2; if (!i) o.rotation.x = Math.PI; g.add(o); }); g.add(lugsOf(w.out, w.depth)); g.add(s.mesh); const top = w.heads[1] ? 1 : 0; g.position.y = -w.depth / 2; const turn = new T.Group(); if (!top) { g.position.y = w.depth / 2; turn.rotation.x = Math.PI; } turn.add(g); it.mesh.clear(); it.mesh.add(turn); }
  } return it.mesh.clone();
}
makers.made = modelOf;
/** 친 자리의 소리. far: 0 가운데, 1 가장자리 */
export function voiceOf(p, far = .5, snare = false) {
  const zone = far < .3 ? 0 : far < .8 ? 1 : 2, key = `${p.id}:${zone}`; if (!voices.has(key)) { const b = open(p).body, s = b.shape(), top = b.heads?.[1] ? 1 : 0; voices.set(key, p.made.type === 'plate' ? plate(s, [.16, .55, .95][zone], { count: 420, seconds: 3.6 }) : drum(s, { where: zone === 2 && far > .95 ? 'rim' : 'head', at: [.1, .55, .85][zone], top, snare })); if (voices.size > 24) voices.delete(voices.keys().next().value); } return voices.get(key);
}
export const alloyText = p => { const all = Object.values(p.mix).reduce((a, b) => a + b, 0); return Object.entries(METALS).map(([k, q]) => [k, q.name]).filter(([k]) => p.mix[k] / all > .004).map(([k, n]) => `${n} ${Math.round(p.mix[k] / all * 100)}`).join(', '); };
