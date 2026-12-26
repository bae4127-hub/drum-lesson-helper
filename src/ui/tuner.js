// 튜너: 드럼은 친 소리의 높이를 나사마다 견주고, 다른 악기는 음이름과 벗어난 정도를 보여 준다.
import { h, s, icon, toast, stepper, choices } from './dom.js';
import { steadyPitch, drumPitch, noteOf } from '../pitch.js';

const memo = { mode: 'drum', lugs: 8, a4: 440, hz: [], at: 0 };
/** 별 모양 순서: 맞은편으로 건너가며 조인다. 6개면 1 4 2 5 3 6번째 자리 */
export const starOrder = n => Array.from({ length: n }, (_, i) => (i % 2 ? (i - 1) / 2 + n / 2 : i / 2));

export function tunerPage(app) {
  let audio = null, stream = null, frame = 0, loudAt = 0, armed = true, recent = [];
  const big = h('b', { class: 'pitch' }, '–'), sub = h('span', { class: 'word' }, ''), needle = h('i');
  const gauge = h('div', { class: 'gauge', 'aria-hidden': 'true' }, needle), body = h('div', { class: 'stack' });
  const go = h('button', { class: 'btn go', onclick: () => (stream ? stop() : start()) });
  const label = () => { go.dataset.on = String(Boolean(stream)); go.replaceChildren(icon(stream ? 'stop' : 'mic', 26), stream ? '마이크 끄기' : '마이크 켜기'); };

  function stop() {
    cancelAnimationFrame(frame);
    stream?.getTracks().forEach(t => t.stop());
    audio?.close();
    stream = audio = null;
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* 미지원 */ }
    label();
  }
  async function start() {
    if (app.practice.running) return toast('메트로놈을 먼저 멈춰 줘.');
    if (!navigator.mediaDevices?.getUserMedia) return toast('이 브라우저에서는 마이크를 쓸 수 없어.');
    try { if (navigator.audioSession) navigator.audioSession.type = 'play-and-record'; } catch { /* 미지원 */ }
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }); }
    catch { stop(); return toast('마이크를 쓸 수 없어. 휴대폰 설정에서 허락해 줘.'); }
    audio = new (window.AudioContext || window.webkitAudioContext)();
    const ear = audio.createAnalyser();
    ear.fftSize = 16384;
    audio.createMediaStreamSource(stream).connect(ear);
    const buf = new Float32Array(ear.fftSize), wait = ear.fftSize / audio.sampleRate * 1000;
    label();
    const loop = () => {
      frame = requestAnimationFrame(loop);
      ear.getFloatTimeDomainData(buf);
      const t = performance.now();
      if (memo.mode === 'tone') {
        if (t - loudAt < 90) return;
        loudAt = t;
        const hz = steadyPitch(buf.subarray(buf.length - 4096), audio.sampleRate);
        if (!hz) return;
        // 한 번씩 튀는 값에 바늘이 흔들리지 않게 최근 다섯 번의 가운뎃값을 쓴다. 다른 음으로 옮기면 새로 모은다.
        if (recent.length && Math.abs(1200 * Math.log2(hz / recent.at(-1))) > 60) recent = [];
        recent = [...recent.slice(-4), hz];
        if (recent.length >= 3) showTone([...recent].sort((x, y) => x - y)[recent.length >> 1]);
        return;
      }
      // 북: 갑자기 커진 순간을 찾고, 울림이 다 담긴 뒤에 한 번만 잰다
      let peak = 0;
      for (let i = buf.length - 1024; i < buf.length; i++) peak = Math.max(peak, Math.abs(buf[i]));
      if (armed && peak > 0.06) { armed = false; loudAt = t; }
      if (!armed && loudAt && t - loudAt > wait * 0.9) { const hz = drumPitch(buf.slice(), audio.sampleRate); if (hz) showDrum(hz); loudAt = 0; }
      if (!armed && !loudAt && peak < 0.03) armed = true;
    };
    loop();
  }
  const point = cents => { needle.style.transform = `translateX(${Math.max(-50, Math.min(50, cents)) * 0.94}cqw)`; gauge.dataset.ok = String(Math.abs(cents) <= 5); };
  function showTone(hz) {
    const n = noteOf(hz, memo.a4);
    big.textContent = n.letter;
    sub.textContent = `${n.name} · ${hz.toFixed(1)}Hz · ${n.cents > 0 ? '+' : ''}${n.cents}센트`;
    point(n.cents);
  }
  function showDrum(hz) {
    memo.hz[starOrder(memo.lugs)[memo.at]] = hz;
    big.textContent = `${hz.toFixed(0)}Hz`;
    memo.at = (memo.at + 1) % memo.lugs;
    draw(hz);
  }
  function draw(last) {
    if (memo.mode === 'tone') {
      sub.textContent = '';
      return body.replaceChildren(stepper('기준음 라(A4)', memo.a4, { min: 415, max: 466, unit: 'Hz', onchange: v => { memo.a4 = v; } }));
    }
    const order = starOrder(memo.lugs), known = memo.hz.filter(Boolean), mid = [...known].sort((a, b) => a - b)[known.length >> 1];
    const off = hz => 1200 * Math.log2(hz / mid);
    if (last) { point(off(last)); sub.textContent = known.length < 2 ? `${memo.at + 1}번 나사` : `가운뎃값 ${mid.toFixed(0)}Hz보다 ${Math.abs(last - mid) < 1.5 ? '거의 같아' : `${Math.abs(last - mid).toFixed(0)}Hz ${last > mid ? '높아' : '낮아'}`}`; }
    const lug = (spot, i) => {
      const a = 2 * Math.PI * spot / memo.lugs - Math.PI / 2, x = 150 + 116 * Math.cos(a), y = 150 + 116 * Math.sin(a), hz = memo.hz[spot];
      const state = !hz ? '' : Math.abs(off(hz)) <= 25 ? 'ok' : off(hz) > 0 ? 'high' : 'low';
      return s('g', { class: `lug ${state}${i === memo.at ? ' next' : ''}`, role: 'button', tabindex: 0, 'aria-label': `${i + 1}번 나사${hz ? ` ${hz.toFixed(0)}Hz` : ''}`, onclick: () => { memo.at = i; draw(); }, onkeydown: e => { if (e.key === 'Enter') { memo.at = i; draw(); } } },
        s('circle', { cx: x, cy: y, r: 22 }), s('text', { x, y: y - 2 }, i + 1), s('text', { x, y: y + 11, class: 'hz' }, !hz ? '' : state === 'ok' ? hz.toFixed(0) : state === 'high' ? '풀기' : '조이기'));
    };
    body.replaceChildren(
      s('svg', { viewBox: '0 0 300 300', class: 'lugs' }, s('image', { href: 'img/dial.webp', width: 300, height: 300 }), s('circle', { cx: 150, cy: 150, r: 136.5, class: 'hoop' }), order.map(lug)),
      h('p', { class: 'sub' }, '나사 앞 5cm를 번호 순서로'),
      h('div', { class: 'field' }, h('span', {}, '나사 수'), choices('나사 수', [6, 8, 10].map(id => ({ id, name: `${id}개` })), memo.lugs, n => { Object.assign(memo, { lugs: n, hz: [], at: 0 }); draw(); })),
      known.length > 0 && h('button', { class: 'btn quiet', onclick: () => { memo.hz = []; memo.at = 0; big.textContent = '–'; draw(); } }, '다시 재기') || '');
  }
  label(); draw();
  app.leave = stop;
  app.live = { tick() {} };
  return { screen: h('div', { class: 'lcd tuner-lcd' }, big, sub, gauge), rest: [
    choices('튜너 종류', [{ id: 'drum', name: '드럼' }, { id: 'tone', name: '다른 악기' }], memo.mode, id => { memo.mode = id; big.textContent = '–'; draw(); }), go, body] };
}
