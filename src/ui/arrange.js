// 오무엘의 메뉴 두 가지: 첫 화면의 차례를 옮기는 정렬 편집과, 들여왔으면 하는 상품을 적어 보내는 상품 문의.
import { h, icon, toast, writeLine } from './dom.js';
import { top } from './shop.js';
import { FRONT, frontOrder, slidesOf, storiesOf } from '../shelf.js';
import { newId } from '../store.js';

// ── 정렬 편집 ─────────────────────────────────────────
const NAMES = { show: '진열창과 잔액', parcels: '택배', story1: '기획전 1', story2: '기획전 2', stories: '기획전 모음', seen: '최근 본 상품', kinds: '카테고리', fresh: '이달의 입고', brands: '브랜드', heads: '내 드럼에 맞는 헤드', series: '내 드럼과 같은 시리즈', reach: '잔액으로 가능' };

export function arrangePage(app) {
  const { state } = app, slides = slidesOf(), days = storiesOf().filter(x => !slides.some(s => s.id === x.id)), note = { story1: days[0]?.title, story2: days[1]?.title };
  const list = h('ul', { class: 'lines om-arrange' }), ids = () => [...list.children].map(li => li.dataset.id);
  const keep = () => { const now = ids(); state.front = now.join() === FRONT.join() ? [] : now; app.save(); basic.disabled = !state.front.length; };
  const fill = () => list.replaceChildren(...frontOrder(state.front).map(row));
  const basic = h('button', { type: 'button', class: 'btn quiet', disabled: !state.front.length, onclick: () => { const was = state.front; state.front = []; fill(); keep(); toast('기본 순서', { label: '되돌리기', run: () => { state.front = was; fill(); keep(); } }); } }, '기본 순서');

  function row(id) {
    const li = h('li', { class: 'line', 'data-id': id }, h('span', { class: 'what' }, NAMES[id], note[id] && h('small', {}, note[id])));
    const grip = h('button', { type: 'button', class: 'iconbtn grip', 'data-instant': true, 'aria-label': `${NAMES[id]} 옮기기`, onkeydown: e => {
      const step = { ArrowUp: -1, ArrowDown: 1 }[e.key], next = step && (step < 0 ? li.previousElementSibling : li.nextElementSibling);
      if (!step) return;
      e.preventDefault();
      if (next) { if (step < 0) li.after(next); else li.before(next); keep(); }
    } }, icon('grip', 22));
    grip.addEventListener('pointerdown', e => drag(e, li, grip));
    li.append(grip);
    return li;
  }
  /** 잡은 줄은 손가락을 따라오고, 이웃이 자리를 비켜 준다. 화면 위아래 끝에서는 저절로 넘어간다 */
  function drag(e, li, grip) {
    if (e.button || list.querySelector('.held')) return;
    e.preventDefault();
    grip.setPointerCapture(e.pointerId);
    li.classList.add('held');
    const hold = e.clientY - li.getBoundingClientRect().top;
    let y = e.clientY, frame = 0;
    const place = () => {
      const want = y - hold, at = () => { li.style.transform = ''; return li.getBoundingClientRect().top; };
      let now = at();
      for (let next; (next = li.previousElementSibling) && want < now - next.offsetHeight / 2; now = at()) li.after(next);
      for (let next; (next = li.nextElementSibling) && want > now + next.offsetHeight / 2; now = at()) li.before(next);
      li.style.transform = `translateY(${want - now}px)`;
    };
    const roll = () => {
      const low = innerHeight - 130, by = y < 110 ? -Math.min(12, (110 - y) / 5) : y > low ? Math.min(12, (y - low) / 5) : 0;
      if (by) { scrollBy({ top: by, behavior: 'instant' }); place(); }
      frame = requestAnimationFrame(roll);
    };
    const move = ev => { if (ev.pointerId === e.pointerId) { y = ev.clientY; place(); } };
    const end = ev => {
      if (ev.pointerId !== e.pointerId) return;
      cancelAnimationFrame(frame);
      for (const [type, run] of [['pointermove', move], ['pointerup', end], ['pointercancel', end], ['lostpointercapture', end]]) grip.removeEventListener(type, run);
      li.style.transform = ''; li.classList.remove('held');
      keep();
    };
    for (const [type, run] of [['pointermove', move], ['pointerup', end], ['pointercancel', end], ['lostpointercapture', end]]) grip.addEventListener(type, run);
    frame = requestAnimationFrame(roll);
  }
  fill();
  return h('div', { class: 'page om shop' }, top(app, '정렬 편집', basic), list);
}

// ── 상품 문의 ─────────────────────────────────────────
export const wantedText = list => ['오무엘 상품 문의', ...list.map(x => `- ${x.text}`)].join('\n');

/** 앱에는 서버가 없어서 저절로 전해지지 않는다. 적어 모은 것을 공유 창으로 보낸다 */
export function wantedPage(app) {
  const { state } = app, left = state.wanted.filter(x => !x.sent), redraw = () => { app.save(); app.render(); };
  const add = text => { state.wanted.unshift({ id: newId(), text, at: Date.now(), sent: null }); redraw(); document.querySelector('#view > :not(.leaving) .write input')?.focus(); };
  const drop = x => { const at = state.wanted.indexOf(x); state.wanted.splice(at, 1); redraw(); toast('삭제 완료', { label: '되돌리기', run: () => { state.wanted.splice(at, 0, x); redraw(); } }); };
  async function send() {
    const text = wantedText(left);
    if (navigator.share) {
      try { await navigator.share({ text }); for (const x of left) x.sent = Date.now(); return redraw(); }
      catch (err) { if (err.name === 'AbortError') return; }
    }
    try { await navigator.clipboard.writeText(text); toast('복사 완료'); } catch { toast('복사 실패'); }
  }
  return h('div', { class: 'page om shop' }, top(app, '상품 문의'), writeLine('브랜드와 상품 이름', add, { maxlength: 80, label: '상품 이름' }),
    left.length > 0 && h('button', { type: 'button', class: 'btn primary', onclick: send }, `${left.length}개 보내기`),
    h('ul', { class: 'lines' }, state.wanted.map(x => h('li', { class: 'line' }, h('span', { class: 'what' }, x.text), h('span', { class: 'value' }, x.sent ? '보냄' : '보내기 전'), h('button', { type: 'button', class: 'iconbtn', 'aria-label': `${x.text} 삭제`, onclick: () => drop(x) }, icon('close', 18))))));
}
