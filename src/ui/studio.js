import { h, s, icon, toast, sheet, field, stepper, choices } from './dom.js';
import { drum, unlock, now, Runner } from '../audio.js';
import { BeatSequencer } from '../sequencer.js';
import * as S from '../store.js';
import { ORDER, HIT_ORDER, SHELLS, LAYOUT, HITS, CENTER, STAGE_H } from '../kit-layout.js';
import { PARTS, SKINS, BEAT_NEEDS, ALBUM_MIN_BEATS, ALBUMS_ON_SALE, canMakeBeats, stageOf, emptyBeat } from '../game.js';

const PAGES = [{ id: 'kit', name: '내 드럼' }, { id: 'shop', name: '악기점' }, { id: 'beat', name: '세션' }, { id: 'album', name: '앨범' }];
const noSound = () => toast('소리를 불러오지 못했어. 인터넷을 확인하고 다시 눌러 줘.');
const partName = id => PARTS.find(p => p.id === id).name;

export function render(app) {
  const page = app.page?.name ?? 'kit';
  return h('div', { class: 'page' },
    h('div', { class: 'hero' },
      h('header', { class: 'top' }, h('h1', {}, '스튜디오'), h('p', { class: 'points' }, h('b', {}, S.balance(app.state).toLocaleString()), '점')),
      choices('스튜디오 메뉴', PAGES, page, id => app.go('studio', { name: id }))),
    { kit, shop, beat, album }[page](app));
}

// ── 내 드럼 ───────────────────────────────────────────
const part = (id, skin) => (SHELLS.includes(id) ? `${id}-${skin}` : id);
const box = ([x, y, w, ht]) => ({ left: `${x}%`, top: `${y}%`, width: `${w}%`, height: `${ht}%` });
const layer = (name, cls = '') => h('img', { src: `img/${name}.webp`, alt: '', draggable: 'false', class: cls, style: box(LAYOUT[name] ?? LAYOUT[name.replace(/-\w+$/, '')]) });

/** 드러머 자리에서 본 무대. strike(id)로 악기가 울리는 모습을 보여 준다. */
export function drumStage(owned, skin, onhit) {
  const imgs = {}, glow = {};
  const has = id => owned.includes(id);
  const stage = h('div', { class: 'kit' }, layer('stage'), ORDER.filter(id => has(id.replace('-plate', '')) && LAYOUT[`${id}-shadow`]).map(id => layer(`${id}-shadow`)));
  for (const id of ORDER) {
    const base = id.replace('-plate', '');
    imgs[id] = layer(part(id, skin), has(base) ? '' : 'missing');
    stage.append(imgs[id]);
  }
  const strike = (id, at) => {
    const plate = imgs[`${id}-plate`];
    if (plate) {
      const [cx, cy] = CENTER[id], [x, y, w, ht] = LAYOUT[`${id}-plate`];
      plate.style.transformOrigin = `${(cx / 10 - x) / w * 100}% ${(cy / STAGE_H * 100 - y) / ht * 100}%`;
      const amp = { crash: 5, ride: 2, hihat: 0.9 }[id];
      plate.animate([1, -0.75, 0.55, -0.38, 0.22, -0.1, 0].map(k => ({ transform: `rotate(${k * amp}deg) scaleY(${1 - k * amp * 0.012})`, filter: `brightness(${1 + Math.max(0, k) * 0.35})` })), { duration: id === 'hihat' ? 260 : 1300, easing: 'ease-out' });
    } else {
      imgs[id].animate([{ transform: 'translateY(0.7%) scale(0.996)' }, { transform: 'none' }], { duration: 140, easing: 'ease-out' });
      glow[id].animate([{ opacity: 0.55 }, { opacity: 0 }], { duration: 190, easing: 'ease-out' });
    }
    if (id === 'kick') return;
    const [px, py] = at ?? CENTER[id], left = px < 430;
    const stick = h('img', { src: 'img/stick.webp', alt: '', class: 'drumstick', style: { left: `${px / 10}%`, top: `${py / STAGE_H * 100}%` } });
    // 스틱 끝이 친 자리에 닿았다가, 손을 축으로 튕겨 오른다.
    const swing = up => `rotate(${left ? 298 : 242}deg) translateX(-65%) rotate(${left ? -up : up}deg) scale(${1 + up / 200}) translateX(65%)`;
    stage.append(stick);
    stick.animate([
      { transform: swing(0), opacity: 1 },
      { transform: swing(17), opacity: 1, offset: 0.5 },
      { transform: swing(22), opacity: 0 },
    ], { duration: 300, easing: 'ease-out' }).onfinish = () => stick.remove();
  };
  const pads = s('svg', { viewBox: `0 0 1000 ${STAGE_H}` }, HIT_ORDER.filter(has).map(id => {
    const points = HITS[id].map(p => p.join()).join(' ');
    glow[id] = s('polygon', { points, class: 'glow' });
    const go = e => {
      const r = pads.getBoundingClientRect();
      const at = e.clientX === undefined ? null : [(e.clientX - r.left) / r.width * 1000, (e.clientY - r.top) / r.height * STAGE_H];
      strike(id, at);
      onhit(id);
    };
    return [glow[id], s('polygon', { points, class: 'pad', role: 'button', tabindex: 0, 'aria-label': `${partName(id)} 치기`, onpointerdown: go,
      onkeydown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go({}); } } })];
  }));
  // 아이폰은 손가락을 뗄 때 비로소 소리를 허락한다. 첫 타격이 소리 없이 묻히지 않게 한 번 더 켠다.
  pads.addEventListener('touchend', () => unlock().catch(() => {}));
  stage.append(pads);
  return { stage, strike };
}

function kit(app) {
  const { owned, skin } = app.state;
  const stage = stageOf(S.totalSold(app.state));
  const { stage: art, strike } = drumStage(owned, skin, id => unlock().then(() => drum(id)).catch(noSound));
  const playable = owned.length ? app.state.beats : [];
  return h('section', { class: 'stack' },
    h('div', { class: 'stagebox', 'data-part': 'stage' }, art, h('p', { class: 'stage' }, stage.name)),
    playable.length > 0 && h('div', { class: 'row wrap', 'data-part': 'beats' }, playable.map(b => {
      const on = app.playing === b.id;
      const el = h('button', { class: 'chip', 'aria-pressed': String(on), onclick: async () => {
        if (app.playing === b.id) { app.stopPlayer(); return app.render(); }
        app.stopPlayer();
        if (!await play(app, [b], Infinity, ev => ev.hits.forEach(id => strike(id)))) return;
        app.playing = b.id;
        for (const c of el.parentNode.children) c.setAttribute('aria-pressed', String(c === el));
      } }, icon('play', 16), b.name);
      return el;
    })),
    h('p', { 'data-part': 'message' }, owned.length === 0 ? '아직 빈 무대야. 연습해서 점수를 모으고 첫 악기로 스네어를 사 봐.'
      : owned.length < PARTS.length ? `${PARTS.length}개 중 ${owned.length}개를 모았어. 드럼을 누르면 소리가 나.` : '풀세트 완성! 드럼을 누르면 소리가 나.'),
    h('div', { class: 'field', 'data-part': 'colors' }, h('span', {}, '드럼 색'), h('div', { class: 'row wrap' }, SKINS.map(k => {
      const has = app.state.skins.includes(k.id);
      return h('button', { class: 'chip', 'aria-pressed': String(skin === k.id), onclick: () => {
        if (!S.buySkin(app.state, k.id)) return toast(`${k.price - S.balance(app.state)}점 더 모으면 살 수 있어.`);
        // 드럼 색을 고르면 앱 색도 따라가야 하므로, 따로 바꿔 둔 버튼과 띠 색은 지운다.
        for (const c of Object.values(app.state.look.colors ?? {})) { delete c.accent; delete c.hero; }
        app.save(); app.render();
      } }, h('i', { class: 'swatch', style: { background: k.color } }), h('span', {}, k.name), !has && h('b', {}, `${k.price}점`));
    }))));
}

// ── 악기점 ────────────────────────────────────────────
function shop(app) {
  const have = S.balance(app.state);
  return h('ul', { class: 'list' }, PARTS.map(p => {
    const has = app.state.owned.includes(p.id);
    const photo = LAYOUT[`${p.id}-plate`] ? `${p.id}-plate` : part(p.id, app.state.skin);
    return h('li', { class: 'ware' },
      h('img', { src: `img/${photo}.webp`, alt: '', class: 'photo', loading: 'lazy' }),
      h('div', {}, h('b', {}, p.name), h('span', {}, p.desc)),
      h('button', { class: 'btn', 'aria-label': `${p.name} 소리 듣기`, onclick: () => unlock().then(() => drum(p.id)).catch(noSound) }, icon('play', 18)),
      has ? h('span', { class: 'badge confirmed' }, '있음')
        : h('button', { class: have >= p.price ? 'btn primary' : 'btn', onclick: () => {
            if (!S.buyPart(app.state, p.id)) return toast(`${p.price - S.balance(app.state)}점 더 모으면 살 수 있어.`);
            app.save(); app.render();
            unlock().then(() => drum(p.id));
            toast(`새 악기: ${p.name}!`, { label: '내 드럼 보기', run: () => app.go('studio', { name: 'kit' }) });
          } }, `${p.price}점`));
  }));
}

// ── 세션(비트 만들기) ──────────────────────────────────
async function play(app, beats, loops, onEvent, onEnd) {
  if (app.practice.running) { toast('메트로놈을 먼저 멈춰 줘.'); return false; }
  app.stopPlayer();
  try { await unlock(); } catch { noSound(); return false; }
  app.player = new Runner(new BeatSequencer(beats, now() + 0.08, loops), {
    play: (ev, out) => ev.hits.forEach(id => drum(id, ev.time, id === 'hihat' && ev.step % 4 ? 0.62 : 0.88, out)),
    onEvent, onEnd: () => { app.player = null; onEnd?.(); },
  });
  return true;
}

function beat(app) {
  const { state } = app;
  if (!canMakeBeats(state.owned)) {
    const need = BEAT_NEEDS.filter(id => !state.owned.includes(id)).map(partName).join(', ');
    return h('section', { class: 'empty' }, h('p', {}, `스네어, 베이스 드럼, 하이햇이 있으면 나만의 비트를 만들 수 있어. 남은 악기: ${need}`),
      h('button', { class: 'btn primary', onclick: () => app.go('studio', { name: 'shop' }) }, '악기점 가기'));
  }
  const draft = app.draft ??= emptyBeat();
  const parts = PARTS.map(p => p.id).filter(id => state.owned.includes(id));
  app.part = parts.includes(app.part) ? app.part : 'hihat';
  const row = id => (draft.steps[id] ??= Array(16).fill(false));

  const grid = h('div', { class: 'grid' }), pads = h('div', { class: 'pads', role: 'group', 'aria-label': '16칸' });
  let playhead = -1;
  const draw = () => {
    grid.replaceChildren(...parts.map(id => h('button', { class: 'track', 'aria-pressed': String(id === app.part), onclick: () => { app.part = id; draw(); unlock().then(() => drum(id)); } },
      h('span', {}, partName(id)), h('i', {}, row(id).map((on, i) => h('u', { class: `${on ? 'on' : ''}${i === playhead ? ' at' : ''}` }))))));
    pads.replaceChildren(...row(app.part).map((on, i) => h('button', { 'aria-pressed': String(on), 'aria-label': `${partName(app.part)} ${i + 1}번째 칸`, class: i === playhead ? 'at' : '', onclick: () => {
      row(app.part)[i] = !on; draw(); pads.children[i].focus();
      if (!on && !app.player) unlock().then(() => drum(app.part));
    } }, i % 4 === 0 ? String(i / 4 + 1) : '')));
  };
  const mark = step => {
    playhead = step;
    [...pads.children].forEach((b, i) => b.classList.toggle('at', i === step));
    for (const t of grid.children) [...t.lastChild.children].forEach((u, i) => u.classList.toggle('at', i === step));
  };
  draw();
  const playBtn = h('button', { class: 'btn', onclick: async () => {
    if (app.player) { app.stopPlayer(); mark(-1); playBtn.replaceChildren(icon('play', 18), '듣기'); return; }
    if (await play(app, [draft], Infinity, ev => mark(ev.step))) playBtn.replaceChildren(icon('stop', 18), '멈추기');
  } }, icon('play', 18), '듣기');
  const name = h('input', { value: draft.name, placeholder: '비트 이름', maxlength: 30, 'aria-label': '비트 이름', oninput: e => { draft.name = e.target.value; } });
  const open = b => { app.stopPlayer(); app.draft = b ? structuredClone(b) : emptyBeat(); app.render(); };

  return h('section', { class: 'stack' }, grid, pads,
    stepper('빠르기', draft.bpm, { min: 40, max: 220, step: 2, unit: ' BPM', onchange: v => { draft.bpm = v; } }),
    name,
    h('div', { class: 'row' }, playBtn, h('button', { class: 'btn primary', onclick: () => {
      const saved = S.saveBeat(state, draft);
      if (!saved) return toast('칸을 하나 이상 채워 줘.');
      app.save(); open(null); toast(`"${saved.name}" 저장했어.`);
    } }, draft.id ? '고친 비트 저장' : '비트 저장')),
    state.beats.length > 0 && h('h2', {}, '내 비트'),
    h('ul', { class: 'list' }, state.beats.map(b => h('li', { class: 'row' },
      h('button', { class: 'item', onclick: () => open(b) }, h('b', {}, b.name), h('span', {}, `${b.bpm} BPM`)),
      h('button', { class: 'btn quiet danger', 'aria-label': `${b.name} 지우기`, onclick: () => {
        state.beats = state.beats.filter(x => x !== b);
        if (draft.id === b.id) app.draft = null;
        app.save(); app.render();
        toast('비트를 지웠어.', { label: '되돌리기', run: () => { state.beats.push(b); app.save(); app.render(); } });
      } }, '지우기')))));
}

// ── 앨범 ──────────────────────────────────────────────
export function cover(hue, size = 72) {
  const c = (l, d = 0) => `hsl(${(hue + d) % 360} 62% ${l}%)`;
  return s('svg', { viewBox: '0 0 80 80', width: size, height: size, class: 'cover', 'aria-hidden': 'true' },
    s('rect', { width: 80, height: 80, fill: c(24) }),
    s('circle', { cx: 20 + (hue % 40), cy: 52, r: 34, fill: c(46, 20) }),
    s('circle', { cx: 20 + (hue % 40), cy: 52, r: 25, fill: c(88) }),
    s('circle', { cx: 20 + (hue % 40), cy: 52, r: 4, fill: c(24) }),
    s('path', { d: `M${70 - (hue % 25)} 4L30 46`, stroke: c(74, 40), 'stroke-width': 4, 'stroke-linecap': 'round' }));
}

function album(app) {
  const { state } = app;
  const sold = S.totalSold(state), stage = stageOf(sold);
  const ready = state.beats.length >= ALBUM_MIN_BEATS;
  const onSale = new Set(state.albums.slice(-ALBUMS_ON_SALE));
  return h('section', { class: 'stack' },
    h('div', { class: 'sales' }, h('b', {}, `${sold}장 판매`), h('span', {}, stage.next ? `${stage.next.at - sold}장 더 팔면 ${stage.next.name}` : '최고 무대에 올랐어!')),
    h('p', { class: 'hint' }, `메트로놈 연습 10분마다 판매 중인 앨범이 한 장씩 팔리고 장당 2점을 받아. 하루 40분까지, 최근 앨범 ${ALBUMS_ON_SALE}장만 판매돼.`),
    ready ? h('button', { class: 'btn primary', onclick: () => releaseSheet(app) }, '새 앨범 내기')
      : h('div', { class: 'empty' }, h('p', {}, `비트가 ${ALBUM_MIN_BEATS}개 있으면 앨범을 낼 수 있어. 지금 ${state.beats.length}개야.`),
          h('button', { class: 'btn', onclick: () => app.go('studio', { name: 'beat' }) }, '비트 만들기')),
    h('ul', { class: 'list' }, [...state.albums].reverse().map(a => {
      const btn = h('button', { class: 'btn', 'aria-label': `${a.title} 듣기`, onclick: async () => {
        if (app.player) { const mine = app.playing === a.id; app.stopPlayer(); app.render(); if (mine) return; }
        app.playing = a.id;
        if (await play(app, a.tracks, 2, null, app.render)) btn.replaceChildren(icon('stop', 18));
      } }, icon('play', 18));
      return h('li', { class: 'ware' }, cover(a.hue),
        h('div', {}, h('b', {}, a.title), h('span', {}, `${a.tracks.length}곡 · ${a.sold}장 판매${onSale.has(a) ? '' : ' · 판매 종료'}`)), btn);
    })));
}

function releaseSheet(app) {
  const picked = new Set();
  let hue = Math.floor(Math.random() * 360);
  const art = h('div', { class: 'art' }, cover(hue, 140));
  const title = h('input', { maxlength: 30, required: true });
  sheet('새 앨범', close => h('form', { onsubmit: e => {
    e.preventDefault();
    if (picked.size < ALBUM_MIN_BEATS) return toast(`비트를 ${ALBUM_MIN_BEATS}개 이상 골라 줘.`);
    const a = S.releaseAlbum(app.state, { title: title.value, beatIds: [...picked], hue });
    if (!a) return toast('앨범 이름을 적어 줘.');
    app.save(); close(); app.render(); toast(`"${a.title}" 발매!`);
  } }, art,
    h('button', { type: 'button', class: 'btn', onclick: () => { hue = (hue + 47) % 360; art.replaceChildren(cover(hue, 140)); } }, '표지 바꾸기'),
    field('앨범 이름', title),
    h('fieldset', {}, h('legend', {}, '담을 비트'), app.state.beats.map(b =>
      h('label', { class: 'toggle' }, h('span', {}, b.name), h('input', { type: 'checkbox', onchange: e => (e.target.checked ? picked.add(b.id) : picked.delete(b.id)) })))),
    h('div', { class: 'row' }, h('button', { type: 'button', class: 'btn', onclick: () => close() }, '취소'), h('button', { class: 'btn primary' }, '발매하기'))));
}
