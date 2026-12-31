// 전시장: 소장한 악기를 카펫 위에 꺼내 놓고 본다. 아래 줄에서 바로 꺼내고, 바로 되돌린다. 3D 방은 gallery-room.js, 규칙은 ../gallery.js
import { h, icon, toast, calm } from './dom.js';
import { galleryStage } from './gallery-room.js';
import { product, kindName, shopPhoto } from '../gear.js';
import { keep, waiting } from '../gallery.js';
import * as S from '../store.js';

const MANY = 16; // 이보다 많으면 종류로 바로 건너뛰는 줄이 생긴다
let hall = null;

export function render(app) {
  const { state } = app; if (hall?.app === app && hall.state === state && hall.el.isConnected && !hall.el.classList.contains('leaving')) { hall.show(); return hall.el; }
  const title = h('h1', {}, '전시장'), index = h('nav', { class: 'gallery-index', 'aria-label': '종류' }), rail = h('div', { class: 'gallery-rail', role: 'group', 'aria-label': '보관함' }), plate = h('div', { class: 'gallery-plate' }), tray = h('div', { class: 'gallery-tray' }, index, rail), foot = h('div', { class: 'gallery-foot' }, tray, plate), view = h('div', { class: 'gallery-view' });
  const save = () => app.save(), nameOf = g => { const p = product(g.id); return [p.brand, p.name, g.size ? `${g.size}″` : p.size].filter(Boolean).join(' '); };
  const stage = galleryStage(state, {
    onlamp: (id, on) => { keep(state, { lamps: { [id]: on } }); save(); }, onkeep: items => { keep(state, { items }); save(); if (late) { late = false; bar(); } }, onfocus: name, onstash: back,
    onover: on => foot.classList.toggle('over', on), overTray: e => { const r = foot.getBoundingClientRect(); return e.clientX > r.left && e.clientY > r.top; }, onfail: () => flat(), onlost: () => { hall = null; app.render(); },
  });
  const el = h('div', { class: 'page gallery' }, h('header', { class: 'hero top' }, h('button', { class: 'iconbtn', 'aria-label': '뒤로', onclick: () => app.back() }, icon('back')), title), view, foot);
  /** 악기 앞에 다가섰을 때의 이름표 */
  function name(uid) {
    const g = uid && S.gearOf(state, uid); el.classList.toggle('near', Boolean(g)); plate.inert = !g; tray.inert = Boolean(g); if (!g) return; const p = product(g.id);
    plate.replaceChildren(h('p', {}, h('small', {}, p.brand), h('b', {}, p.name), h('span', {}, g.size ? `${g.size}″` : p.size ?? '')), h('button', { class: 'btn', onclick: () => back(uid) }, '보관함'));
  }
  function back(uid) { stage.remove(uid); bar(); }
  function out(g) { if (!stage.bring(g.uid)) return toast('빈자리 없음'); bar(); }
  /** 아래 줄: 전시하지 않은 소장품. 누르면 빈자리에 서고, 위로 끌면 손가락에 들려 나온다. */
  function bar() {
    const list = waiting(state), x = rail.scrollLeft, y = rail.scrollTop, kinds = [...new Set(list.map(g => product(g.id).kind))]; let last = null; rail.replaceChildren(); index.hidden = list.length <= MANY || kinds.length < 2;
    index.replaceChildren(...(index.hidden ? [] : kinds.map(k => h('button', { onclick: () => { const to = rail.querySelector(`[data-kind="${k}"]`), side = rail.scrollWidth > rail.clientWidth; rail.scrollTo({ [side ? 'left' : 'top']: side ? to.offsetLeft - 20 : to.offsetTop, behavior: calm() ? 'auto' : 'smooth' }); } }, kindName(k)))));
    for (const g of list) { const p = product(g.id), b = h('button', { class: 'gear-tile', 'aria-label': `${nameOf(g)} 전시`, onclick: () => { if (!pulled) out(g); } }, h('img', { src: shopPhoto(p, g.finish), alt: '', class: 'shot', loading: 'lazy', draggable: false, onerror: e => { e.target.style.visibility = 'hidden'; } }), h('span', {}, p.name)); if (p.kind !== last) b.dataset.kind = last = p.kind; b.g = g; rail.append(b); }
    if (!list.length) rail.append(...(state.gear.some(g => product(g.id)) ? [h('p', {}, '보관함 비어 있음')] : [h('p', {}, '소장 악기 없음'), h('button', { class: 'btn', onclick: () => app.go('omuel', { name: 'shop' }) }, '악기점 가기')]));
    rail.classList.toggle('none', !list.length); rail.scrollLeft = x; rail.scrollTop = y;
  }
  let pull = null, pulled = false, late = false; // late: 손가락에 들려 나온 그림은 손을 뗀 다음에 치운다. 끄는 동안 없애면 손가락을 놓친다
  rail.addEventListener('pointerdown', e => { pulled = false; const b = e.target.closest('.gear-tile'); pull = b && !e.button ? { b, id: e.pointerId, x: e.clientX, y: e.clientY } : null; });
  rail.addEventListener('pointermove', e => {
    if (!pull || pull.id !== e.pointerId) return; const side = rail.scrollWidth <= rail.clientWidth && rail.scrollHeight > rail.clientHeight, dx = e.clientX - pull.x, dy = e.clientY - pull.y, away = side ? -dx : -dy, along = Math.abs(side ? dy : dx);
    if (along > 10 && along > away) pull = null; else if (away > 10) { const { b } = pull; pull = null; pulled = true; if (!stage.carry(b.g.uid, e)) return toast('빈자리 없음'); late = true; b.style.visibility = 'hidden'; }
  });
  for (const t of ['pointerup', 'pointercancel']) rail.addEventListener(t, () => { pull = null; });
  /** 3D를 그릴 수 없는 기기: 소장품 그림만 */
  function flat() { el.classList.add('plain'); foot.hidden = true; const list = state.gear.filter(g => product(g.id)); view.replaceChildren(h('div', { class: 'gallery-still' }, list.length ? list.map(g => h('figure', {}, h('img', { src: shopPhoto(product(g.id), g.finish), alt: '' }), h('figcaption', {}, nameOf(g)))) : [h('p', {}, '소장 악기 없음'), h('button', { class: 'btn', onclick: () => app.go('omuel', { name: 'shop' }) }, '악기점 가기')])); }
  if (stage) { view.append(stage.el); name(null); bar(); } else flat();
  hall = { app, state, el, stage, show() { stage?.sync(); bar(); } };
  return el;
}
