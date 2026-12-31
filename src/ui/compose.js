// 악보 그리기: 쓰는 법을 한 단계씩, 내 악보 쓰기, 소리만 듣고 받아 적기. 적는 화면은 셋 다 editor.js 하나다.
import { h, s, icon, toast, sheet, ask, field, choices, stepper, toggle, line, head } from './dom.js';
import { drawScore, longScore } from './score.js';
import { editor, playScore, playNote, tempo } from './editor.js';
import { machine } from './machine.js';
import * as N from '../notate.js';
import { ITEMS, findItem, scoreOf } from '../course.js';
import { STAFF, meterOf, PatternSequencer } from '../pattern.js';
import { BPM_MIN, BPM_MAX } from '../sequencer.js';
import * as S from '../store.js';
import { spell } from '../time.js';

const memo = { edit: null, box: {}, make: { kind: 'set', meter: '4/4' }, bpm: {}, drums: true, arch: false, step: null, ear: null, earSet: { level: 1, kind: 'all' } };
const go = (app, name, id) => () => app.go('learn', id === undefined ? { name } : { name, id });
const save = (app, patch) => { Object.assign(app.state.learn, patch); app.save(); };
const paperWidth = () => Math.max(330, Math.min(innerWidth, 560) - 64);
/** 고칠 수 없는 악보 한 장 */
function sheetOf(score, label) {
  const view = longScore({ width: paperWidth(), label, span: () => [12, innerHeight - 150] });
  view.draw(score, score.bars);
  return view;
}
const shown = model => N.toScore(model);
const word = (name, onclick, cls = '') => h('button', { class: `btn ${cls}`, onclick }, name);

// ── 목차 ──────────────────────────────────────────────
function hub(app) {
  const { writing, dictation } = app.state.learn, last = dictation.at(-1), done = STEPS.filter(x => writing.includes(x.id)).length;
  return h('div', { class: 'page learn' }, head(app, '악보 그리기'), h('div', { class: 'lines' },
    line('쓰는 법', done ? `${done} / ${STEPS.length}` : `${STEPS.length}`, go(app, 'write-how')),
    line('내 악보', app.state.scores.length || '', go(app, 'write-list')),
    line('받아 적기', last ? `${last.right} / ${last.total}` : '', go(app, 'dictation'))));
}

// ── 쓰는 법: 한 번에 하나를 듣고 보고 적는다 ─────────────
// score: 보기. exact: 소리가 같아도 적은 법까지 같아야 하는 단계에서 할 말. start: 미리 적어 둔 마디. test: 스스로 정하는 단계의 확인
const hands = model => model.bars.flatMap(b => b.up.map(e => e.hand ?? '')).join('');
const STEPS = [
  { id: 'drums', name: '북의 자리', kind: 'set', bpm: 80, bars: [{ up: '4 t s f -', down: '2 - 4 - k' }], say: '줄과 칸이 곧 북. 위는 작은 북, 맨 아래 칸은 킥', task: '스몰 톰, 스네어, 플로어 톰, 킥을 4분음표로 하나씩' },
  { id: 'cymbals', name: '심벌의 자리', kind: 'set', bpm: 80, bars: [{ up: '4 c h r -', down: '2 - 4 - p' }], say: '심벌의 머리는 X. 손으로 치는 것은 위쪽, 발로 밟는 하이햇은 맨 아래', task: '크래시, 하이햇, 라이드, 발 하이햇을 4분음표로 하나씩' },
  { id: 'values', name: '온음표에서 4분음표까지', kind: 'line', bpm: 90, bars: [{ up: '1 s' }, { up: '2 s s' }, { up: '4 s s s s' }], say: '한 마디를 하나, 둘, 넷으로 나눈 음표. 이름은 나눈 수', task: '온음표 하나, 2분음표 둘, 4분음표 넷. 한 마디씩', exact: '소리는 일치. 온음표, 2분음표, 4분음표 표기 필요' },
  { id: 'tails', name: '8분, 16분, 32분', kind: 'line', bpm: 60, bars: [{ up: '4 s 8 s s 16 s s s s 32 s s s s s s s s' }], say: '꼬리 하나마다 길이는 절반', task: '한 박에 하나, 둘, 넷, 여덟', exact: '소리는 일치. 쉼표 없이 음표로만 표기 필요' },
  { id: 'rests', name: '쉼표', kind: 'line', bpm: 80, bars: [{ up: '4 s - 8 s - - s' }], say: '안 치는 동안의 길이도 표기. 쉼표도 음표처럼 4분, 8분', task: '1박 치기, 2박 쉬기, 3박은 앞쪽만, 4박은 뒤쪽만' },
  { id: 'dots', name: '점', kind: 'line', bpm: 80, bars: [{ up: '4. s 8 s 8. s 16 s 4 s' }], say: '점은 앞 음표 길이의 절반 추가. 점4분음표는 한 박 반', task: '점4분과 8분, 점8분과 16분, 끝에 4분음표', exact: '소리는 일치. 쉼표 대신 점 표기 필요' },
  { id: 'trips', name: '셋잇단', kind: 'line', bpm: 80, bars: [{ up: '8t s s s 4 s 8t s - s 4 s' }], say: '한 박을 똑같이 셋으로 나눈 음표. 위에 3 표기', task: '1박은 셋 다, 2박은 4분음표, 3박은 가운데 쉼, 4박은 4분음표' },
  { id: 'beams', name: '꼬리 묶기', kind: 'line', bpm: 70, bars: [{ up: '8 s 16 s s s s 8 s 16 s 8 s 16 s 4 s' }], say: '꼬리는 박마다 묶음. 묶음 하나가 한 박이라 한눈에 보이는 박 위치', task: '묶기는 자동. 박마다 다른 모양 셋 적기' },
  { id: 'six', name: '8분의 6박자', kind: 'line', meter: '6/8', bpm: 60, bars: [{ up: '8 s s s 4. s' }, { up: '4 s 8 s 16 s s s s s s' }], say: '8분음표 셋이 한 박. 셋씩 묶음, 한 박은 점4분음표', task: '두 마디 적기' },
  { id: 'fill', name: '마디 채우기', kind: 'line', bpm: 80, bars: [{ up: '4 s 8 s s 8. s 16 - 4 -' }], start: [{ up: '4 s 8 s s 8. s' }], say: '한 마디는 박자표만큼. 남는 자리는 쉼표', task: '남은 길이는 1박과 16분 하나. 음표든 쉼표든 딱 맞게 채우기', test: (x, m) => (N.isFull(x.bars[0], m) ? null : '빈자리 있음') },
  { id: 'voices', name: '손과 발', kind: 'set', bpm: 80, bars: [{ up: '8 h h hs h h h hs h', down: '4 k - k -' }], say: '손은 기둥을 위로, 발은 아래로. 두 줄이 각각 한 마디', task: '하이햇은 8분음표, 스네어는 2박과 4박, 킥은 1박과 3박' },
  { id: 'loud', name: '악센트와 고스트', kind: 'line', bpm: 80, bars: [{ up: '16 >s sg sg sg >s sg sg sg 8 >s sg 4 >s' }], say: '> 는 세게, 괄호는 들릴 듯 말 듯 작은 소리', task: '박마다 첫 음은 악센트, 나머지는 고스트' },
  { id: 'hats', name: '하이햇 열기', kind: 'set', bpm: 90, bars: [{ up: '8 h h hs ho h h hs ho', down: '4 k - k -' }], say: '위의 작은 ○는 연 하이햇. 다음 하이햇에서 닫힘', task: '2박 반과 4박 반에서 열기' },
  { id: 'grace', name: '플램과 드래그', kind: 'line', bpm: 70, bars: [{ up: "4 's s ''s s" }], say: '작은 음표는 본소리 바로 앞. 하나면 플램, 둘이면 드래그. 박자는 차지하지 않음', task: '1박은 플램, 3박은 드래그' },
  { id: 'rolls', name: '롤과 버즈', kind: 'line', bpm: 60, bars: [{ up: '4 ~s s zs s' }], say: '기둥의 빗금은 두 번씩 굴리기, z는 비벼서 "즈"', task: '1박은 롤, 3박은 버즈' },
  { id: 'hands', name: '손순서', kind: 'line', bpm: 70, bars: [{ up: '16 sR sL sR sR sL sR sL sL 4 sR sL' }], say: 'R은 오른손, L은 왼손. 음표 밑에 표기', task: '오왼오오 왼오왼왼, 그다음 4분음표로 오, 왼', test: x => (hands(x).startsWith('RLRRLRLLRL') ? null : '손순서 불일치') },
  { id: 'again', name: '도돌이표', kind: 'line', bpm: 90, bars: [{ up: '4 s s 8 s s 4 s' }, { up: '4 s s 2 s', shut: true }], say: '점 두 개를 만나면 처음부터 한 번 더', task: '두 마디를 적고, 둘째 마디에서 마디 → 여기까지 도돌이', test: x => (x.bars[1].shut ? null : '둘째 마디 끝 도돌이표 없음') },
];
const modelOf = x => N.unpack({ kind: x.kind, meter: x.meter ?? '4/4', bars: x.bars });

function howPage(app) {
  const { writing } = app.state.learn;
  return h('div', { class: 'page learn' }, head(app, '쓰는 법'), h('ul', { class: 'lines' }, STEPS.map((x, i) => h('li', {}, line([h('small', { class: 'no' }, i + 1), x.name], writing.includes(x.id) ? icon('check', 18) : '', () => { memo.step = null; app.go('learn', { name: 'write-step', id: x.id }); })))));
}

function stepPage(app, id) {
  const x = STEPS.find(y => y.id === id);
  if (!x) return howPage(app);
  const want = modelOf(x), m = meterOf(want.meter), score = shown(want), order = N.playOrder(want), next = STEPS[STEPS.indexOf(x) + 1];
  const me = memo.step?.id === id ? memo.step : memo.step = { id, mode: 'show' };
  if (me.mode === 'show') {
    const paper = sheetOf(score, `${x.name} 보기`), hear = h('button', { class: 'btn', onclick: () => listen() });
    const listen = () => (app.player ? app.stopPlayer() : playScore(app, N.sequence(score, order), { bpm: x.bpm, onnote: ev => ev.kind === 'hit' && paper.mark(ev.note), onend: () => { paper.clear(); draw(); } }).then(draw));
    const draw = () => hear.replaceChildren(icon(app.player ? 'stop' : 'play', 22), app.player ? '멈추기' : '듣기');
    draw();
    return h('div', { class: 'page compose' }, head(app, x.name), h('p', { class: 'compose-say' }, x.say), paper.el,
      h('div', { class: 'playbar two' }, hear, h('button', { class: 'btn go', onclick: () => { me.mode = 'write'; app.stopPlayer(); app.render(); scrollTo(0, 0); } }, icon('pen', 22), '써 보기')));
  }
  me.keep ??= { score: { ...want, bars: x.start ? N.unpack({ ...want, bars: x.start }).bars : N.fresh(want.kind, want.meter, want.bars.length).bars }, ...(x.start && { cur: { bar: 0, at: N.endOf(N.unpack({ ...want, bars: x.start }).bars[0], 'up'), voice: 'up' } }) };
  const check = () => {
    const mine = me.keep.score, result = N.grade(score, shown(mine)), rows = x.start ? [] : N.report(result, m).map(r => r.text), extra = rows.length ? null : x.test?.(mine, m) ?? (x.exact && mine.bars.some((b, i) => N.write(b.up) !== N.write(want.bars[i].up)) ? x.exact : null);
    me.result = { ...result, rows: extra ? [extra] : rows, plain: Boolean(x.start) };
    if (!me.result.rows.length && !app.state.learn.writing.includes(id)) save(app, { writing: [...app.state.learn.writing, id] });
    me.mode = 'result';
    app.render(); scrollTo(0, 0);
  };
  if (me.mode === 'write') {
    let hear;
    const drawHear = () => hear.replaceChildren(icon(app.player ? 'stop' : 'play', 22));
    hear = h('button', { class: 'iconbtn', 'aria-label': '보기 듣기', onclick: () => (app.player ? app.stopPlayer() : playScore(app, N.sequence(score, order), { bpm: x.bpm, onend: drawHear }).then(drawHear)) });
    drawHear();
    return writePage(app, { title: x.name, keep: me.keep, bpm: x.bpm, top: h('div', { class: 'compose-top' }, h('p', { class: 'compose-say' }, x.task), hear), check, name: '확인' });
  }
  const ok = !me.result.rows.length;
  return resultPage(app, { title: x.name, keep: me.keep, result: me.result, want: score, order, bpm: x.bpm, big: !me.result.plain,
    fix: ok ? null : () => { me.mode = 'write'; app.render(); }, next: ok && next && (() => { memo.step = null; app.go('learn', { name: 'write-step', id: next.id }); }),
    foot: ok ? h('p', { class: 'compose-say' }, me.result.plain ? '마디 채움 완료' : '보기와 일치') : line('보기 다시 보기', '', () => { me.mode = 'show'; app.render(); scrollTo(0, 0); }) });
}

// ── 적는 화면과 견준 화면 ─────────────────────────────
/** 정해진 만큼 적고 맞춰 보는 화면 */
function writePage(app, { title, keep, bpm, top, check, name }) {
  let speed = bpm;
  const button = h('button', { class: 'compose-check', onclick: check }, name), show = () => { button.hidden = !N.hasNotes(keep.score); };
  const ed = editor(app, keep, { fixed: true, mine: '내 악보', bpm: () => speed, setBpm: v => { speed = v; }, onchange: show });
  show();
  return h('div', { class: 'page compose compose-write' }, head(app, title, ed.undoKey, ed.redoKey, button), top, ed.el, ed.dock);
}

const LANE = { right: ['맞음', 'M-3.500 0l2.600 2.800 4.600-5.800'], miss: ['빠짐', 'M3.200 0a3.200 3.200 0 1 1-6.400 0a3.200 3.200 0 1 1 6.400 0z'], extra: ['더 있음', 'M-3-3l6 6M3-3l-6 6'], moved: ['다른 때', 'M-4 0h8M1.200-2.800L4 0 1.200 2.800'], swapped: ['다른 악기', 'M0 4v-8M-2.800-1.200L0-4l2.800 2.800'], detail: ['기호', 'M0-3.500l3.800 6.500h-7.600z'] };
const RANK = ['right', 'detail', 'swapped', 'moved', 'extra', 'miss'];
const sign = (kind, x = 0, y = 0, turn = '') => s('path', { d: LANE[kind][1], class: `ln compose-is-${kind}`, transform: `translate(${x.toFixed(1)} ${y})${turn}${x ? ' scale(1.2)' : ''}` });
/** 내 악보 위에 견준 결과를 적는다. 모양과 색이 함께 다르다. */
function gradedPaper(model, result, m) {
  const score = shown(model), at = t => ({ bar: Math.floor(t / m.bar), t: t % m.bar }), yOf = Object.fromEntries(Object.values(STAFF).map(x => [x.part, x.y]));
  score.bars = score.bars.map((b, i) => ({ ...b, spots: [...b.spots, ...result.hits.flatMap(x => (x.kind === 'miss' ? [x.at] : x.kind === 'moved' ? [x.to] : [])).map(at).filter(p => p.bar === i).map(p => p.t)] }));
  const view = longScore({ width: paperWidth(), label: '맞춰 본 내 악보' }), lane = new Map();
  view.el.classList.add('compose-graded');
  view.draw(score, score.bars);
  const note = (t, kind, turn) => { const old = lane.get(t); if (!old || RANK.indexOf(kind) > RANK.indexOf(old.kind)) lane.set(t, { kind, turn }); };
  for (const x of result.hits) {
    const p = at(x.at), { row, view: v } = view.viewOf(p.bar), cx = v.X(p.t), y = yOf[x.part];
    const ring = (rx, ry) => s('circle', { cx: rx.toFixed(1), cy: ry, r: 6.4, class: 'ln compose-hole' });
    note(x.at, x.kind, x.kind === 'moved' && x.to < x.at ? ' rotate(180)' : x.kind === 'swapped' && yOf[x.toPart] > y ? ' rotate(180)' : '');
    if (x.kind === 'miss') row.el.append(ring(cx, y));
    if (x.kind === 'extra') row.el.append(s('path', { d: `M${(cx - 7).toFixed(1)} ${y - 7}l14 14M${(cx + 7).toFixed(1)} ${y - 7}l-14 14`, class: 'ln compose-is-extra' }));
    if (x.kind === 'moved') { const q = at(x.to), far = view.viewOf(q.bar); far.row.el.append(ring(far.view.X(q.t), y)); if (far.row === row) { const a = cx, b = far.view.X(q.t), d = b > a ? 1 : -1; row.el.append(s('path', { d: `M${(a + d * 7).toFixed(1)} ${y}H${(b - d * 7).toFixed(1)}`, class: 'ln compose-is-moved' })); } }
    if (x.kind === 'swapped') row.el.append(ring(cx, yOf[x.toPart]));
  }
  for (const x of result.marks) note(x.at, 'detail');
  for (const [t, { kind, turn }] of lane) { const p = at(t), { row, view: v } = view.viewOf(p.bar); row.el.append(sign(kind, v.X(p.t), row.y0 + row.height + 6, turn)); }
  const kinds = RANK.filter(k => [...lane.values()].some(x => x.kind === k));
  return { view, legend: h('ul', { class: 'compose-legend' }, kinds.map(k => h('li', {}, s('svg', { viewBox: '-6 -6 12 12', width: 16, height: 16, 'aria-hidden': 'true' }, sign(k)), LANE[k][0]))) };
}

function resultPage(app, { title, keep, result, want, order = null, bpm, big = true, fix, next, foot, onwant = () => {}, tools }) {
  const m = meterOf(keep.score.meter), { view, legend } = gradedPaper(keep.score, big ? result : { hits: [], marks: [] }, m), mine = shown(keep.score);
  let turn = null;
  const both = h('button', { class: next ? 'btn' : 'btn go', onclick: () => listen() });
  const draw = () => both.replaceChildren(icon(turn ? 'stop' : 'play', 24), turn === 'mine' ? '내 악보' : turn === 'want' ? '원래 소리' : '이어서 듣기');
  /** 내 악보를 치고, 이어서 원래 것을 친다. */
  async function listen() {
    if (app.player) return app.stopPlayer();
    const part = (who, score, onnote) => new Promise(ok => { turn = who; draw(); playScore(app, score, { bpm, onnote, onend: done => { view.clear(); ok(done); } }).then(run => run || ok(false)); });
    const list = N.playOrder(keep.score), full = keep.score.bars.map((_, i) => i);
    const on = list.length && await part('mine', N.sequence(mine, list.length > full.length ? list : full), ev => ev.kind === 'hit' && view.mark(ev.note));
    if (on || !list.length) await part('want', order ? N.sequence(want, order) : want, ev => ev.kind === 'hit' && onwant(ev));
    turn = null;
    draw();
  }
  draw();
  return h('div', { class: 'page compose' }, head(app, title, tools),
    big && h('p', { class: 'figure huge compose-score', role: 'status' }, h('b', {}, `${result.right} / ${result.total}`)),
    big && result.detail.total > 0 && h('p', { class: 'sub compose-detail' }, `기호 ${result.detail.right} / ${result.detail.total}`),
    view.el, big && legend,
    result.rows.length > 0 && h('ul', { class: 'lines compose-diff' }, result.rows.map(t => h('li', {}, t))),
    foot,
    h('div', { class: `playbar ${fix || next ? 'two' : 'one'}` }, fix && word('고치기', () => { app.stopPlayer(); fix(); scrollTo(0, 0); }), both, next && word('다음', next, 'go')));
}

// ── 내 악보 ───────────────────────────────────────────
function listPage(app) {
  const { scores } = app.state;
  return h('div', { class: 'page learn' }, head(app, '내 악보'),
    h('div', { class: 'lines' }, h('button', { class: 'line strong', onclick: () => newScore(app) }, icon('plus', 22), h('span', { class: 'what' }, '새 악보'))),
    scores.length > 0 && h('ul', { class: 'lines' }, scores.map(x => h('li', {}, line(x.name, `${x.meter} · ${x.bars.length}마디`, go(app, 'item', `score:${x.id}`))))));
}
const KINDS = [{ id: 'set', name: '드럼 세트' }, { id: 'line', name: '스네어 한 줄' }], METERS = N.METERS.map(x => ({ id: x, name: x }));
function newScore(app) {
  const pick = memo.make;
  sheet('새 악보', close => [
    h('div', { class: 'field' }, h('span', {}, '악기'), choices('악기', KINDS, pick.kind, v => { pick.kind = v; })),
    h('div', { class: 'field' }, h('span', {}, '박자'), choices('박자', METERS, pick.meter, v => { pick.meter = v; })),
    h('button', { class: 'btn primary', onclick: () => {
      const id = S.newId();
      memo.edit = { id, name: S.scoreName(app.state), bpm: 80, keep: { score: N.fresh(pick.kind, pick.meter) } };
      close();
      app.go('learn', { name: 'write-edit', id });
    } }, '쓰기')]);
}

function editPage(app, id) {
  const old = app.state.scores.find(x => x.id === id);
  if (memo.edit?.id !== id) { if (!old) return listPage(app); memo.edit = { id, name: old.name, bpm: old.bpm, keep: { score: N.unpack(old) } }; }
  const me = memo.edit, title = h('span', {}, me.name);
  let timer = null;
  const store = () => {
    clearTimeout(timer); timer = null;
    const { kind, meter } = me.keep.score, was = app.state.scores.find(x => x.id === id);
    if (!was && !N.hasNotes(me.keep.score)) return; // 한 음도 적지 않은 새 악보는 남기지 않는다
    S.saveScore(app.state, { ...was, id, name: me.name, kind, meter, bpm: me.bpm, bars: N.pack(me.keep.score), at: was?.at ?? Date.now() });
    app.save();
  };
  const later = () => { clearTimeout(timer); timer = setTimeout(store, 500); };
  app.leave = () => { if (timer) store(); };
  const ed = editor(app, me.keep, { bpm: () => me.bpm, setBpm: v => { me.bpm = v; later(); }, onchange: later });
  const more = () => sheet(me.name, () => {
    const was = me.name;
    const name = h('input', { value: me.name, maxlength: 40, autocomplete: 'off', enterkeyhint: 'done', oninput: () => { me.name = name.value.trim() || was; title.textContent = me.name; later(); } });
    const remake = patch => { me.keep = { score: N.fresh(patch.kind ?? me.keep.score.kind, patch.meter ?? me.keep.score.meter) }; };
    return [field('이름', name), stepper('빠르기', me.bpm, { min: BPM_MIN, max: BPM_MAX, step: 5, unit: ' BPM', onchange: v => { me.bpm = v; later(); } }),
      !N.hasNotes(me.keep.score) && h('div', { class: 'field' }, h('span', {}, '박자'), choices('박자', METERS, me.keep.score.meter, meter => remake({ meter }))),
      !N.hasNotes(me.keep.score) && h('div', { class: 'field' }, h('span', {}, '악기'), choices('악기', KINDS, me.keep.score.kind, kind => remake({ kind })))];
  }, { onclose: () => { if (me.keep.cur === undefined) app.render(); } });
  return h('div', { class: 'page compose compose-write' }, head(app, title, ed.undoKey, ed.redoKey, h('button', { class: 'iconbtn', 'aria-label': '더 보기', onclick: more }, icon('more'))), ed.el, ed.dock);
}

/** 쓴 악보를 펴 놓고 친다. 다른 연습과 똑같이 시간이 기록된다. */
export function scorePage(app, x) {
  const { practice } = app, id = `score:${x.id}`, model = N.unpack(x), score = shown(model), order = N.playOrder(model), song = N.sequence(score, order), best = app.state.learn.items[id]?.best;
  memo.bpm[x.id] ??= x.bpm;
  const paper = sheetOf(score, `${x.name} 악보`), mine = () => practice.running && practice.item?.id === id, bpm = () => (mine() ? practice.runner.sequencer.bpm : memo.bpm[x.id]);
  const box = machine(app, song, memo.box, { edit: false, source: () => (mine() ? practice.runner : app.player?.runner) }), start = h('button', { class: 'btn go', onclick: () => (mine() ? practice.stop() : run()) });
  const hear = h('button', { class: 'btn', onclick: () => (app.player ? app.stopPlayer() : playScore(app, song, { bpm: bpm(), through: box.through, onnote: note, onend: draw }).then(draw)) });
  const speed = tempo(bpm, v => { memo.bpm[x.id] = v; (mine() ? practice : app.player)?.runner.sequencer.setBpm(v); });
  let beats = 0;
  function note(ev) {
    if (ev.kind === 'hit') { box.light(ev); return paper.mark(ev.note, box.away()); }
    beats = ev.strong ? 1 : beats + 1;
    box.count(ev.counting ? beats : '');
    speed.querySelector('b').textContent = ev.bpm;
  }
  function draw() {
    start.dataset.on = String(mine());
    start.replaceChildren(icon(mine() ? 'stop' : 'play', 24), mine() ? '멈추기' : '시작');
    hear.replaceChildren(app.player ? '그만' : '듣기');
    hear.hidden = mine();
    box.draw();
    if (!mine() && !app.player) { paper.clear(); box.count(''); }
  }
  function run() {
    if (practice.running) practice.stop();
    let seq = null;
    const from = memo.bpm[x.id], arch = memo.arch ? { top: from + 20, step: 5, every: Math.max(1, Math.round(4 / order.length)) } : null;
    // 목표가 없는 악보라 목표 상금은 없다(goal: Infinity). 연습 시간은 똑같이 센다
    practice.start({ item: { id, title: x.name, taskId: null, goal: Infinity, bpm: () => seq?.peak ?? from, sequencer: t => (seq = new PatternSequencer(song, { bpm: from, arch }, t)), play: box.through(playNote(app, () => memo.drums)) } }).then(draw);
  }
  app.live = { tick: draw, note };
  app.leave = () => { memo.box = {}; };
  const more = () => sheet(x.name, close => [
    h('div', { class: 'lines' }, toggle('드럼 소리 내기', memo.drums, on => { memo.drums = on; }), toggle('느리게 → 빠르게 → 느리게', memo.arch, on => { memo.arch = on; if (mine()) toast('다음 시작부터 적용'); })),
    best && h('p', { class: 'sub' }, `최고 ${best} BPM`), S.itemSeconds(app.state, id) > 0 && h('p', { class: 'sub' }, `연습한 시간 ${spell(S.itemSeconds(app.state, id))}`),
    h('button', { class: 'btn danger', onclick: () => { close(); ask(x.name, '악보 삭제. 연습 기록은 유지', '지우기', () => { if (mine()) practice.stop(); S.dropScore(app.state, x.id); app.save(); app.back(); }); } }, '악보 지우기')]);
  draw();
  const best_ = practice.keepLine(id);
  return h('div', { class: 'page compose learn-item' }, head(app, x.name, h('button', { class: 'iconbtn', 'aria-label': '고치기', onclick: () => { if (mine()) practice.stop(); memo.edit = null; delete memo.bpm[x.id]; app.go('learn', { name: 'write-edit', id: x.id }); } }, icon('pen')), h('button', { class: 'iconbtn', 'aria-label': '더 보기', onclick: more }, icon('more'))),
    box.el, h('div', { class: 'machine-read' }, paper.el, best_),
    h('div', { class: 'playbar' }, speed, hear, start));
}

// ── 받아 적기 ─────────────────────────────────────────
const LEVELS = [['1', 1], ['2', 2], ['3', 3], ['4', 4], ['5', 5]].map(([name, id]) => ({ id, name }));
const pool = () => (memo.pool ??= ITEMS.map(x => ({ id: x.id, score: scoreOf(x), bpm: Math.min(110, Math.max(50, x.start)) })));
function newQuestion() {
  const q = N.pickQuestion(pool(), { ...memo.earSet, skip: memo.ear?.q.id });
  const meter = `${q.score.meter.num}/${q.score.meter.den}`;
  return { q: { ...q, meter }, keep: { score: N.fresh(q.kind, meter, q.score.bars.length) }, mode: 'write', slow: false, only: null, at: null, tries: 0, open: false };
}
function dictationPage(app) {
  const me = memo.ear ??= newQuestion(), { q } = me, item = findItem(q.id), n = q.score.bars.length;
  const again = () => { app.stopPlayer(); memo.ear = newQuestion(); app.render(); scrollTo(0, 0); };
  const more = h('button', { class: 'iconbtn', 'aria-label': '더 보기', onclick: () => {
    const was = JSON.stringify(memo.earSet);
    sheet('받아 적기', () => [
      h('div', { class: 'field' }, h('span', {}, '어려운 정도'), choices('어려운 정도', LEVELS, memo.earSet.level, v => { memo.earSet.level = v; })),
      h('div', { class: 'field' }, h('span', {}, '악기'), choices('악기', [{ id: 'all', name: '모두' }, { id: 'line', name: '스네어' }, { id: 'set', name: '드럼 세트' }], memo.earSet.kind, v => { memo.earSet.kind = v; })),
    ], { onclose: () => { if (JSON.stringify(memo.earSet) !== was) again(); } });
  } }, icon('more'));

  if (me.mode === 'write') {
    const speed = () => Math.round(q.bpm * (me.slow ? 0.65 : 1)), info = h('p', { class: 'compose-info' });
    const hear = h('button', { class: 'btn go', onclick: () => (app.player ? app.stopPlayer() : listen()) });
    const list = () => (me.only === null ? q.score.bars.map((_, i) => i) : [me.only]);
    const listen = () => playScore(app, N.sequence(q.score, list()), { bpm: speed(), loops: list().length < 2 ? 2 : 1, onend: draw }).then(draw);
    const draw = () => { hear.replaceChildren(icon(app.player ? 'stop' : 'play', 22), app.player ? '멈추기' : '듣기'); info.textContent = `${q.meter} · ${n}마디 · ${speed()} BPM`; };
    const change = patch => { Object.assign(me, patch); draw(); if (app.player) listen(); };
    draw();
    const check = () => {
      app.stopPlayer();
      const result = N.grade(q.score, shown(me.keep.score));
      me.result = { ...result, rows: N.report(result, meterOf(q.meter)).map(r => r.text) };
      me.tries += 1; me.at ??= Date.now(); me.mode = 'result';
      const rows = app.state.learn.dictation.filter(x => x.at !== me.at); // 고쳐서 다시 채점하면 같은 줄을 새로 쓴다
      save(app, { dictation: [...rows, { at: me.at, itemId: q.id, right: result.right, total: result.total, tries: me.tries }].slice(-200) });
      app.render(); scrollTo(0, 0);
    };
    const top = h('div', { class: 'compose-ear' }, hear, info, more,
      h('div', { class: 'compose-picks' }, n > 1 && choices('들을 마디', [{ id: null, name: '전부' }, ...q.score.bars.map((_, i) => ({ id: i, name: `${i + 1}마디` }))], me.only, v => change({ only: v })), h('button', { 'aria-pressed': String(me.slow), onclick: e => { e.currentTarget.setAttribute('aria-pressed', String(!me.slow)); change({ slow: !me.slow }); } }, '느리게')));
    return writePage(app, { title: '받아 적기', keep: me.keep, bpm: q.bpm, top, check, name: '채점' });
  }
  const answer = me.open && drawScore(q.score, { repeat: false, label: '원래 악보' }), ok = me.result.right === me.result.total && !me.result.rows.length;
  return resultPage(app, { title: '받아 적기', tools: more, keep: me.keep, result: me.result, want: q.score, bpm: q.bpm, fix: ok ? null : () => { me.mode = 'write'; app.render(); }, next: ok && again, onwant: ev => answer && answer.mark(ev.note),
    foot: [answer && h('div', { class: 'stack' }, answer.el),
      h('div', { class: 'lines' }, !answer && h('button', { class: 'line', onclick: () => { me.open = true; app.stopPlayer(); app.render(); } }, h('span', { class: 'what' }, '원래 악보 보기')),
        answer && item && line(item.name, '', () => app.go('learn', { name: 'item', id: item.id })), !ok && h('button', { class: 'line strong', onclick: again }, h('span', { class: 'what' }, '다음 문제'), icon('next', 18)))] });
}

export const WRITE_PAGES = { write: hub, 'write-how': howPage, 'write-step': stepPage, 'write-list': listPage, 'write-edit': editPage, dictation: dictationPage };
