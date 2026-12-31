// 튜너: 누른 러그만 재는 드럼 튜너와, 음이름을 보여 주는 다른 악기 튜너.
import { h, s, icon, toast, stepper, choices, calm } from './dom.js';
import { steadyPitch, strikePitch, createEar, noteOf } from '../pitch.js';
import { DRUMS, GAPS, TONES, tunerOf, drumOf, headOf, valueAt, isNow, keep, lugsNow, goalAt, rangeFor, settle, firm, near, median, targets, toneAt, placeOn, starOrder } from '../tuning.js';

const SIDES = [{ id: 'top', name: '상피' }, { id: 'bottom', name: '하피' }];
/** 비스듬히 내려다본 북: 너비, 깊이, 다리 */
const drum = (w, deep, legs) => { const x = 24 - w / 2, flat = `a${w / 2} ${w / 7} 0 0`, y = 31 - deep - w / 7 - (legs ? 3 : 0); return `M${x} ${y}${flat} 1 ${w} 0${flat} 1 ${-w} 0v${deep}${flat} 0 ${w} 0v${-deep}${legs ? `M${x + 1} ${31 - deep}v${deep}M${x + w - 1} ${31 - deep}v${deep}` : ''}`; };
const SHAPES = { snare: drum(32, 9), small: drum(20, 12), middle: drum(26, 14), floor: drum(30, 17, true) };
const SHOWN = 5, OUT = 105, RING = 59; // 보여 줄 횟수, 러그 번호와 고르기 선의 반지름
const signed = (v, d = 1) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(d)}`;
const next = (list, v) => list[(list.indexOf(v) + 1) % list.length];
const angle = (i, n) => 2 * Math.PI * i / n - Math.PI / 2;
const at = (a, r) => [150 + r * Math.cos(a), 150 + r * Math.sin(a)];
const day = t => { const d = new Date(t); return `${d.getMonth() + 1}.${d.getDate()}`; };

export function tunerPage(app) {
  const t = tunerOf(app.state), heard = new Map(); // 러그마다 이번에 친 것들
  let audio = null, stream = null, asking = false, order = [], saving = 0;
  const d = () => drumOf(t), key = (spot = t.spot) => [t.drum, d().inch, d().lugs, spot === 'center' ? '' : t.side, spot].join();
  const save = () => { clearTimeout(saving); saving = setTimeout(() => { saving = 0; app.save(); }, 600); };

  // ── 액정 ──
  const lamp = h('i', { class: 'tuner-lamp' }), who = h('span'), tally = h('span', { class: 'tuner-tally' });
  const big = h('b', { class: 'pitch', 'aria-live': 'polite' }), goal = h('span'), gap = h('b'), act = h('em');
  const needle = h('i', { class: 'tuner-needle' }), tones = TONES.map(tone => h('button', { onclick: () => { d().tone = d().tone === tone.id ? null : tone.id; paint(); save(); } }, h('span', {}, tone.name), h('b')));
  const word = h('span', { class: 'word' }), point = h('i'), gauge = h('div', { class: 'gauge', 'aria-hidden': 'true' }, point);
  const screen = h('div', { class: 'lcd tuner-lcd' });

  // ── 북 고르기 ──
  const drums = h('div', { class: 'tuner-drums', role: 'group', 'aria-label': '북' }, DRUMS.map(k => h('button', { 'data-id': k.id, onclick: () => { t.drum = k.id; t.spot = 0; build(); save(); } },
    s('svg', { viewBox: '0 0 48 32', class: 'icon', 'aria-hidden': 'true' }, s('path', { d: SHAPES[k.id] })), h('span', {}, k.name))));
  const inch = h('button', { class: 'tuner-word', onclick: () => { const k = DRUMS.find(k => k.id === t.drum); d().inch = next(k.sizes, d().inch); build(); save(); } });
  const count = h('button', { class: 'tuner-word', onclick: () => { const k = DRUMS.find(k => k.id === t.drum); d().lugs = next(k.counts, d().lugs); t.spot = 0; build(); save(); } });
  const sides = choices('헤드', SIDES, t.side, id => { t.side = id; t.spot = 0; build(); save(); });
  sides.classList.add('metro-pick');
  const set = h('div', { class: 'tuner-set' }, inch, sides, count);

  // ── 헤드와 러그 ──
  const spread = h('div', { class: 'tuner-note' }), tone = h('div', { class: 'tuner-note right' });
  const rel = h('button', { class: 'tuner-word tuner-rel', onclick: () => { d().gap = next(GAPS.map(g => g.id), d().gap); paint(); save(); } });
  const redo = h('button', { class: 'tuner-word tuner-redo', onclick: () => { heard.delete(key()); delete headOf(d(), t.spot === 'center' ? 'center' : t.side)[t.spot]; paint(); save(); } }, '다시 측정');
  const go = h('button', { class: 'btn go', 'aria-label': '마이크 켜기', onclick: () => start() }, icon('mic', 34));
  const plate = h('div', { class: 'tuner-plate' }), head = h('div', { class: 'tuner-head' }, plate, spread, tone, rel, redo, go);
  const foot = h('div', { class: 'metro-under' }, stepper('기준음 A4', t.a4, { min: 415, max: 466, unit: 'Hz', onchange: v => { t.a4 = v; save(); } }));
  let lugs = [], middle = null, base = null, curve = null, wave = null;

  function dot(spot, name, x, y, r) {
    const num = s('text', { x, y }), hz = s('text', { x, y: y + 13, class: 'hz' }), ring = s('circle', { cx: x, cy: y, r, class: 'disc' });
    const pick = () => { t.spot = spot; paint(); save(); };
    const el = s('g', { role: 'button', tabindex: 0, onclick: pick, onkeydown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } } }, s('circle', { cx: x, cy: y, r: 32, class: 'touch' }), ring, num, hz);
    return { spot, name, x, y, r, el, num, hz, ring };
  }
  /** 북이나 헤드가 바뀌면 러그를 새로 놓는다. 값만 바뀌면 paint가 그 자리에서 고친다(누르는 사이에 단추가 사라지지 않게). */
  function build() {
    const n = d().lugs;
    if (t.spot !== 'center' && t.spot >= n) t.spot = 0;
    order = starOrder(n);
    lugs = order.map((spot, i) => dot(spot, `${i + 1}`, ...at(angle(spot, n), OUT), 24));
    middle = dot('center', '가운데', 150, 150, 30);
    base = s('circle', { cx: 150, cy: 150, r: RING, class: 'even' }); curve = s('path', { class: 'curve' }); wave = s('circle', { class: 'wave', r: 24, opacity: 0 });
    plate.replaceChildren(hoop(n), s('svg', { viewBox: '0 0 300 300', class: 'tuner-spots' }, base, curve, wave, middle.el, lugs.map(l => l.el)));
    for (const b of drums.children) b.setAttribute('aria-pressed', String(b.dataset.id === t.drum));
    [...sides.children].forEach((b, i) => b.setAttribute('aria-pressed', String(SIDES[i].id === t.side)));
    inch.textContent = `${d().inch}″`; count.textContent = `러그 ${n}`;
    paint();
  }

  function paint() {
    const drum = t.mode === 'drum', now = d(), spot = t.spot, center = spot === 'center';
    screen.classList.toggle('drum', drum);
    screen.replaceChildren(...(drum ? [h('div', { class: 'tuner-top' }, h('span', {}, lamp, who), tally), h('div', { class: 'tuner-read' }, big, h('div', { class: 'tuner-gap' }, goal, gap, act)), h('div', { class: 'tuner-tones', role: 'group', 'aria-label': '톤' }, needle, tones)] : [big, word, gauge]));
    drums.hidden = set.hidden = !drum; foot.hidden = drum; head.classList.toggle('bare', !drum);
    if (!drum) { big.textContent = '–'; word.textContent = ''; point.style.transform = ''; gauge.dataset.ok = 'false'; return; }

    const value = valueAt(now, t.side, spot), live = isNow(value), aim = goalAt(now, t.side, spot), list = targets(now, center ? 'center' : t.side), hits = heard.get(key()) ?? [], used = settle(hits)?.used ?? [];
    const lugName = l => (l.spot === 'center' ? '가운데' : `${l.name}번 러그`), off = live && aim ? value.hz - aim.hz : null, ok = off !== null && near(value.hz, aim.hz);
    // 액정: 지금 재는 곳, 모인 횟수, 높이, 목표와의 차이
    who.textContent = center ? '가운데' : `${SIDES.find(x => x.id === t.side).name} ${lugName(lugs[order.indexOf(spot)])}`;
    const times = value ? `${value.n}회${value.spread != null ? ` ±${value.spread.toFixed(1)}` : ''}` : '';
    tally.replaceChildren(...(hits.length ? [...hits.slice(-SHOWN).map((_, i, a) => h('i', { 'data-used': String(used[hits.length - a.length + i]) })), times] : [value && !live ? `${day(value.at)} 측정` : value?.was ? `${day(value.was.at)} ${value.was.hz.toFixed(1)}Hz` : times]));
    big.replaceChildren(...(value ? [value.hz.toFixed(1), h('small', {}, 'Hz')] : ['–']));
    big.classList.toggle('old', Boolean(value) && !live); big.classList.toggle('loose', live && !firm(value)); screen.dataset.ok = String(ok);
    goal.textContent = aim ? `${aim.tone ? TONES.find(x => x.id === aim.tone).name : '다른 러그'} ${aim.tone ? aim.hz : aim.hz.toFixed(1)}` : '';
    gap.textContent = off === null ? '' : signed(off); act.textContent = off === null ? '' : ok ? '일치' : off < 0 ? '조이기' : '풀기';
    tones.forEach((b, i) => { b.setAttribute('aria-pressed', String(now.tone === TONES[i].id)); b.lastChild.textContent = list[i]; });
    needle.hidden = !live; if (live) needle.style.left = `${placeOn(list, value.hz) * 100}%`;
    // 헤드: 러그마다의 높이와 고르기
    const all = lugsNow(now, t.side), known = all.filter(Boolean), mid = median(known);
    for (const l of [...lugs, middle]) {
      const v = valueAt(now, t.side, l.spot), fresh = isNow(v), to = goalAt(now, t.side, l.spot), good = fresh && to && near(v.hz, to.hz);
      l.el.setAttribute('class', `tuner-lug${l === middle ? ' mid' : ''}${l.spot === spot ? ' on' : ''}${good ? ' ok' : ''}${v && !fresh ? ' old' : ''}`);
      l.el.setAttribute('aria-pressed', String(l.spot === spot)); l.el.setAttribute('aria-label', `${lugName(l)}${v ? ` ${v.hz.toFixed(1)}Hz` : ''}`);
      l.num.textContent = l.name; l.num.setAttribute('y', l.y + (v ? -4 : 5)); l.hz.textContent = v ? v.hz.toFixed(1) : '';
      l.ring.setAttribute('r', l.r + (l.spot === spot ? 3 : 0));
    }
    curve.setAttribute('d', known.length > 2 ? shape(all.map(v => RING + (v ? Math.max(-20, Math.min(18, (v / mid - 1) * 380)) : 0))) : '');
    const wide = known.length > 1 ? Math.max(...known) - Math.min(...known) : null, even = wide !== null && known.every(v => near(v, mid));
    curve.classList.toggle('ok', even && known.length === now.lugs); base.toggleAttribute('hidden', known.length < 3);
    spread.replaceChildren(...(wide === null ? [] : [h('span', {}, '러그 차이'), h('b', {}, `${wide.toFixed(1)}Hz`)]));
    const present = mid ? toneAt(targets(now, t.side), mid) : center && live ? toneAt(list, value.hz) : null;
    tone.replaceChildren(...(present ? [h('span', {}, '지금'), h('b', {}, TONES.find(x => x.id === present).name)] : []));
    const g = GAPS.find(x => x.id === now.gap);
    rel.hidden = now.id === 'snare'; rel.replaceChildren(h('span', {}, g.ring), g.name);
    redo.hidden = !value;
  }

  // ── 마이크 ──
  function stop() {
    stream?.getTracks().forEach(x => x.stop());
    audio?.close();
    stream = audio = null;
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* 미지원 */ }
    go.hidden = false; lamp.dataset.on = 'false';
  }
  async function start() {
    if (asking || stream) return;
    if (!navigator.mediaDevices?.getUserMedia) return toast('이 브라우저에서 마이크 사용 불가');
    asking = go.hidden = true;
    try { if (navigator.audioSession) navigator.audioSession.type = 'play-and-record'; } catch { /* 미지원 */ }
    const mine = audio = new (window.AudioContext || window.webkitAudioContext)(); // 누른 순간에 만들어야 아이폰에서 돈다
    let got = null;
    try { [got] = await Promise.all([navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }), mine.audioWorklet.addModule('src/ear.js')]); }
    catch { asking = false; stop(); return toast('마이크 권한 없음'); }
    asking = false;
    if (!go.isConnected || audio !== mine) { got.getTracks().forEach(x => x.stop()); if (audio === mine) stop(); return; } // 허락을 묻는 사이에 나갔다
    stream = got;
    stream.getTracks()[0].addEventListener('ended', stop);
    const node = new AudioWorkletNode(mine, 'ear', { numberOfOutputs: 1 }), mute = mine.createGain(), ear = createEar(mine.sampleRate, hit, flash), tuned = steady(mine.sampleRate);
    mute.gain.value = 0;
    mine.createMediaStreamSource(stream).connect(node).connect(mute).connect(mine.destination); // 끝까지 이어야 사파리가 소리를 흘려보낸다
    node.port.onmessage = e => { if (audio === mine) (t.mode === 'drum' ? ear : tuned)(e.data); };
    mine.resume();
    go.hidden = true; lamp.dataset.on = 'true';
  }
  const flash = () => { if (t.mode === 'drum') lamp.animate([{ opacity: 1, scale: calm() ? 1 : 1.7 }, { opacity: .55, scale: 1 }], 260); };
  /** 북을 한 번 친 소리. 언제나 지금 고른 러그의 것이다. 러그는 사람이 누를 때만 바뀐다. */
  function hit(x) {
    if (t.mode !== 'drum' || !audio) return;
    const range = rangeFor(d(), t.side, t.spot);
    const one = strikePitch(x, audio.sampleRate, range) ?? (range.tight ? strikePitch(x, audio.sampleRate, { ...range, tight: false }) : null);
    if (!one) return;
    const hits = [...(heard.get(key()) ?? []), one].slice(-12);
    heard.set(key(), hits);
    keep(d(), t.side, t.spot, settle(hits));
    paint(); save();
    const l = [middle, ...lugs].find(l => l.spot === t.spot);
    wave.setAttribute('cx', l.x); wave.setAttribute('cy', l.y);
    if (!calm()) wave.animate([{ opacity: .8, r: `${l.r}px` }, { opacity: 0, r: `${l.r + 26}px` }], { duration: 480, easing: 'ease-out' });
  }

  // ── 다른 악기 ──
  function steady(rate) {
    let tail = new Float32Array(4096), recent = [], wait = 0;
    return x => {
      tail.copyWithin(0, x.length); tail.set(x, tail.length - x.length);
      if ((wait += x.length) < rate * .09) return;
      wait = 0;
      const hz = steadyPitch(tail, rate);
      if (!hz) return;
      // 한 번씩 튀는 값에 바늘이 흔들리지 않게 최근 다섯 번의 가운뎃값을 쓴다. 다른 음으로 옮기면 새로 모은다.
      if (recent.length && Math.abs(1200 * Math.log2(hz / recent.at(-1))) > 60) recent = [];
      recent = [...recent.slice(-4), hz];
      if (recent.length < 3) return;
      const n = noteOf(median(recent), t.a4);
      big.textContent = n.letter; word.textContent = `${n.name} · ${median(recent).toFixed(1)}Hz · ${signed(n.cents, 0)}센트`;
      point.style.transform = `translateX(${Math.max(-50, Math.min(50, n.cents)) * .94}cqw)`; gauge.dataset.ok = String(Math.abs(n.cents) <= 5);
    };
  }

  const tool = h('button', { class: 'tuner-mode', onclick: () => { t.mode = t.mode === 'drum' ? 'tone' : 'drum'; label(); paint(); save(); } }), label = () => { tool.textContent = t.mode === 'drum' ? '다른 악기' : '드럼'; };
  app.leave?.(); // 같은 화면을 다시 그릴 때 앞의 마이크를 끈다
  label(); build();
  app.leave = () => { stop(); if (saving) { clearTimeout(saving); saving = 0; app.save(); } };
  app.resume = start;
  app.live = { tick() {} };
  start();
  return { screen, rest: [drums, set, head, foot], tool };
}

/** 고르기 선: 러그마다의 반지름을 부드럽게 잇는다. 모두 같으면 동그라미가 된다. */
function shape(radius) {
  const n = radius.length, p = radius.map((r, i) => at(angle(i, n), r)), k = 4 / 3 * Math.tan(Math.PI / 2 / n), f = v => v.toFixed(1);
  const arm = (i, way) => { const a = angle(i, n) + Math.PI / 2, slope = (radius[(i + 1) % n] - radius[(i + n - 1) % n]) / 2 / (2 * Math.PI / n), b = angle(i, n), len = k * way; return [p[i][0] + len * (radius[i] * Math.cos(a) + slope * Math.cos(b)), p[i][1] + len * (radius[i] * Math.sin(a) + slope * Math.sin(b))]; };
  return `M${p[0].map(f)}${p.map((_, i) => { const j = (i + 1) % n; return `C${arm(i, 1).map(f)} ${arm(j, -1).map(f)} ${p[j].map(f)}`; }).join('')}Z`;
}
/** 헤드와 테. 그림에는 나사가 열 개라, 그것을 도려내 바로 옆의 테로 메우고 진짜 러그 수만큼 나사를 옮겨 놓는다. */
function hoop(n) {
  const image = (turn, more) => s('image', { href: 'img/dial.webp', width: 300, height: 300, transform: `rotate(${turn} 150 150)`, ...more });
  const spot = (i, r, more) => s('circle', { cx: 150, cy: 12, r, transform: `rotate(${i * 36} 150 150)`, ...more }), ten = make => Array.from({ length: 10 }, (_, i) => make(i));
  const parts = n === 10 ? [image(0)] : [
    s('defs', {}, s('mask', { id: 'tuner-bare' }, s('rect', { width: 300, height: 300, fill: '#fff' }), ten(i => spot(i, 6, { fill: '#000' }))),
      s('clipPath', { id: 'tuner-rod' }, spot(0, 4.6)), ten(i => s('clipPath', { id: `tuner-gap${i}` }, spot(i, 6.4)))),
    s('g', { mask: 'url(#tuner-bare)' }, image(0)), ten(i => s('g', { 'clip-path': `url(#tuner-gap${i})` }, image(5))),
    Array.from({ length: n }, (_, i) => s('g', { transform: `rotate(${360 * i / n} 150 150)` }, s('g', { 'clip-path': 'url(#tuner-rod)' }, image(0))))];
  return s('svg', { viewBox: '0 0 300 300', class: 'tuner-hoop', 'aria-hidden': 'true' }, parts, s('circle', { cx: 150, cy: 150, r: 136.5, class: 'hoop' }));
}
