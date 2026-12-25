// 수정 탭: 쓰고 있는 AI 앱에 부탁을 보내고, 받은 답으로 앱의 모습을 바꾼다. 비용도 서버도 없다.
import { h, icon, toast, sheet, ask } from './dom.js';
import { lookPrompt, mergeLook, normalizeLook, parseLookAnswer } from '../look.js';
import { newId } from '../store.js';

const AIS = [['Claude', 'https://claude.ai/new'], ['ChatGPT', 'https://chatgpt.com/'], ['Gemini', 'https://gemini.google.com/app']];
const IDEAS = ['전체를 깔끔하고 차분하게 바꿔 줘', '콘서트 무대처럼 어둡고 화려하게', '메트로놈을 맨 앞에 두고 처음에 열리게 해 줘', '카드를 더 촘촘하게, 버튼은 크게'];
const QUICK = [
  ['글씨 크게', l => ({ text: l.text + 0.1 })], ['글씨 작게', l => ({ text: l.text - 0.1 })],
  ['더 둥글게', l => ({ round: l.round + 6 })], ['더 각지게', l => ({ round: l.round - 6 })],
  ['넓게', l => ({ space: l.space + 0.2 })], ['촘촘하게', l => ({ space: l.space - 0.2 })],
];

export async function share(text, done = '복사했어. 메시지에 붙여 넣어 줘.') {
  if (navigator.share) {
    try { return await navigator.share({ text }); }
    catch (err) { if (err.name === 'AbortError') return; }
  }
  copy(text); toast(done);
}
function copy(text) {
  const box = h('textarea', { value: text, class: 'hidden' });
  ([...document.querySelectorAll('dialog[open]')].at(-1) ?? document.body).append(box);
  box.select();
  const old = document.execCommand('copy');
  box.remove();
  if (!old) navigator.clipboard?.writeText(text).catch(() => toast('복사하지 못했어. 글을 길게 눌러 복사해 줘.'));
}

export function render(app) {
  const { state } = app;
  const input = h('textarea', { rows: 3, maxlength: 500, value: state.askDraft, placeholder: '예: 전체를 바다 느낌으로 바꾸고 메트로놈을 맨 앞에 놔 줘', 'aria-label': '바꾸고 싶은 것',
    oninput: e => { state.askDraft = e.target.value; app.save(); } });
  const say = text => { state.askDraft = text; input.value = text; app.save(); input.focus(); };
  const now = normalizeLook(state.look);
  return h('div', { class: 'page' },
    h('div', { class: 'hero' }, h('header', { class: 'top' }, h('div', {}, h('h1', {}, '수정'), h('p', { class: 'sub' }, '말하는 대로 앱의 모습을 바꿔 봐')))),
    state.chat.length > 0 && h('ul', { class: 'talk', 'aria-label': '지난 대화' }, state.chat.slice(-6).map(m => h('li', { class: m.me ? 'me' : null }, m.text))),
    h('form', { onsubmit: e => {
      e.preventDefault();
      if (!input.value.trim()) return toast('바꾸고 싶은 걸 먼저 적어 줘.');
      aiSheet(app, input.value.trim());
    } }, input, h('button', { class: 'btn primary' }, 'AI에게 부탁하기')),
    h('div', { class: 'field' }, h('span', {}, '이렇게 말해 봐'), h('div', { class: 'row wrap' }, IDEAS.map(t => h('button', { class: 'chip', onclick: () => say(t) }, t)))),
    h('div', { class: 'field' }, h('span', {}, 'AI 없이 바로 바꾸기'), h('div', { class: 'quick' }, QUICK.map(([name, patch]) => h('button', { class: 'chip', onclick: () => {
      const next = mergeLook(now, patch(now));
      if (JSON.stringify(next) === JSON.stringify(now)) return toast('더는 바꿀 수 없어.');
      app.keepLook(next); toast(`${name} 바꿨어.`);
    } }, name)))),
    h('div', { class: 'row' },
      h('button', { class: 'btn', disabled: !state.oldLooks.length, onclick: () => { state.look = state.oldLooks.pop(); app.save(); app.render(); toast('바로 전 모습으로 되돌렸어.'); } }, '되돌리기'),
      h('button', { class: 'btn', onclick: () => ask('처음 모습으로 돌릴까?', '색, 글씨, 순서가 처음 상태로 돌아가. 연습 기록과 점수는 그대로야.', '처음 모습으로', () => { app.keepLook({}); }) }, '처음 모습으로')),
    state.requests.length > 0 && h('section', { class: 'stack' }, h('h2', {}, '새로 만들어야 하는 것'),
      h('ul', { class: 'list' }, state.requests.map(r => h('li', { class: 'ware' }, h('div', {}, h('b', {}, r.text)),
        h('button', { class: 'btn quiet danger', 'aria-label': `${r.text} 지우기`, onclick: () => { state.requests = state.requests.filter(x => x !== r); app.save(); app.render(); } }, '지우기')))),
      h('button', { class: 'btn', onclick: () => share(`[레슨도우미 수정 요청]\n${state.requests.map(r => `- ${r.text}`).join('\n')}`) }, '부모님께 보내기')));
}

function aiSheet(app, text) {
  const { state } = app;
  const prompt = lookPrompt(text, state.look, state.chat.filter(m => m.me).slice(-3).map(m => m.text));
  const answer = h('textarea', { rows: 4, placeholder: 'AI의 답을 여기에 붙여 넣어', 'aria-label': 'AI의 답' });
  sheet('AI에게 부탁하기', close => {
    const use = () => {
      let r;
      try { r = parseLookAnswer(answer.value, state.look); } catch (err) { return toast(err.message); }
      state.chat.push({ me: true, text }, { me: false, text: r.request ? `${r.say} (새 기능은 아래 목록에 적어 뒀어.)` : r.say });
      state.chat = state.chat.slice(-20);
      if (r.request && !state.requests.some(x => x.text === r.request)) state.requests.push({ id: newId(), text: r.request });
      state.askDraft = '';
      app.save(); close();
      if (r.changed) app.tryLook(r.look, r.show, r.say); else { app.render(); toast(r.request ? '새로 만들어야 하는 거라 목록에 적어 뒀어.' : '바뀐 게 없어.'); }
    };
    return [
      h('ol', { class: 'steps' },
        h('li', {}, '부탁을 복사해.', h('button', { class: 'btn primary', onclick: () => { copy(prompt); toast('복사했어. 이제 AI를 열어 붙여 넣어.'); } }, '부탁 복사')),
        h('li', {}, '평소 쓰는 AI를 열고 붙여 넣어서 보내.', h('div', { class: 'row' }, AIS.map(([name, href]) => h('a', { class: 'btn', href, target: '_blank', rel: 'noopener noreferrer' }, name)))),
        h('li', {}, 'AI의 답을 복사해서 돌아와.',
          navigator.clipboard?.readText && h('button', { class: 'btn', onclick: async () => {
            try { answer.value = await navigator.clipboard.readText(); use(); } catch { toast('아래 칸을 길게 눌러 붙여 넣어 줘.'); }
          } }, '복사한 답 붙여 넣기'), answer)),
      h('p', { class: 'hint' }, 'AI에게는 이 부탁과 앱의 모습만 전해져. 연습 기록이나 레슨 내용은 들어 있지 않아.'),
      h('button', { class: 'btn primary', onclick: use }, '바뀐 모습 보기')];
  });
}

/** 미리 보기 중에 떠 있는 띠. 어떤 모습으로 바뀌어도 눌러서 되돌릴 수 있게 화면(#view) 밖에 둔다. */
export function previewBar(app, say) {
  return h('div', { id: 'preview', role: 'region', 'aria-label': '미리 보기' }, h('p', {}, say),
    h('div', { class: 'row' },
      h('button', { class: 'btn', onclick: () => app.endTry(false) }, '취소'),
      h('button', { class: 'btn primary', onclick: () => app.endTry(true) }, '이대로 쓸래')));
}
