// 배우기: 단계별 연습, 루디먼트 40개, 리듬, 악보 읽기와 귀 훈련, 읽을거리
import { h, icon, toast, choices, stepper, toggle } from './dom.js';
import { drawScore } from './score.js';
import { drumStage } from './studio.js';
import { ITEMS, STEPS, GROUPS, KINDS, findItem, scoreOf } from '../course.js';
import { ARTICLES, findArticle } from '../articles.js';
import { strokes, kit, PatternSequencer, STAFF, snareLine, kitLine } from '../pattern.js';
import { unlock, now, click, stroke, Runner } from '../audio.js';
import { HIT_ORDER } from '../kit-layout.js';
import { BPM_MIN, BPM_MAX } from '../sequencer.js';
import * as S from '../store.js';

const MENU = [{ id: 'step', name: '단계' }, { id: 'rudiment', name: '루디먼트' }, { id: 'groove', name: '리듬' }, { id: 'read', name: '읽기·상식' }];
const memo = { bpm: {}, drums: true, arch: false, lead: 'R', sight: null, ear: null };
const noSound = () => toast('소리를 켜지 못했어. 인터넷을 확인하고 다시 눌러 줘.');
const rec = (app, id) => app.state.learn.items[id] ?? {};
const save = (app, patch) => { Object.assign(app.state.learn, patch); app.save(); };

export function render(app) {
  const { name = 'step', id } = app.page ?? {};
  if (name === 'item' && findItem(id)) return itemPage(app, findItem(id));
  if (name === 'article' && findArticle(id)) return articlePage(app, findArticle(id));
  if (name === 'sight') return sightPage(app);
  if (name === 'ear') return earPage(app);
  const body = { step: stepPage, rudiment: rudimentPage, groove: groovePage, read: readPage }[name] ?? stepPage;
  return h('div', { class: 'page learn' },
    h('div', { class: 'hero' },
      h('header', { class: 'top' }, h('h1', {}, '배우기'), h('p', { class: 'points' }, h('b', {}, ITEMS.filter(x => rec(app, x.id).done).length), ` / ${ITEMS.length} 완성`)),
      choices('배우기 메뉴', MENU, body === stepPage ? 'step' : name, to => app.go('learn', { name: to }))),
    body(app));
}

const back = (app, title, sub, to) => h('div', { class: 'hero top' },
  h('button', { class: 'iconbtn', 'aria-label': '뒤로', onclick: () => app.go('learn', { name: to }) }, icon('back')),
  h('div', {}, h('h1', {}, title), sub && h('p', { class: 'sub' }, sub)));

// ── 목록 ──────────────────────────────────────────────
const badge = r => r.done ? h('span', { class: 'badge passed' }, '완성') : r.best ? h('span', { class: 'badge' }, `${r.best} BPM`) : null;
/** 악보 한 줄이 보이는 연습 카드 */
function row(app, item) {
  return h('li', {}, h('button', { class: 'lick', 'data-item': item.id, onclick: () => app.go('learn', { name: 'item', id: item.id }) },
    h('span', { class: 'lick-head' }, h('b', {}, item.no ? `${item.no}. ${item.name}` : item.name), badge(rec(app, item.id)) ?? h('small', {}, `목표 ${item.goal}`)),
    drawScore(scoreOf(item), { first: 1, repeat: false }).el));
}
const licks = (app, items) => h('ul', { class: 'licks' }, items.map(x => row(app, x)));
const links = (app, list) => h('ul', { class: 'list' }, list.map(a => h('li', {}, h('button', { class: 'item', onclick: () => app.go('learn', { name: 'article', id: a.id }) },
  h('b', {}, a.title), h('span', {}, a.lead)))));

function stepPage(app) {
  const { step } = app.state.learn, now = STEPS[step - 1];
  const of = n => ITEMS.filter(x => x.step === n), done = n => of(n).filter(x => rec(app, x.id).done).length;
  const items = of(step), left = items.length - done(step), read = ARTICLES.filter(a => a.step === step);
  const rail = h('div', { class: 'rail', role: 'group', 'aria-label': '단계 고르기' }, STEPS.map(x =>
    h('button', { 'aria-pressed': String(x.id === step), 'aria-label': `${x.id}단계 ${x.name}, ${of(x.id).length}개 가운데 ${done(x.id)}개 완성`, onclick: () => { save(app, { step: x.id }); app.render(); } },
      h('b', {}, x.id), h('i', { style: { '--v': done(x.id) / of(x.id).length } }))));
  return [
    h('div', { 'data-part': 'rail' }, rail),
    h('section', { class: 'step-intro', 'data-part': 'intro' }, h('h2', {}, `${step}단계 · ${now.name}`), h('p', {}, now.goal),
      left ? h('p', { class: 'hint' }, `완성: ${done(step)} / ${items.length} · 목표 빠르기로 틀리지 않고 치고, 모두 합쳐 5분 연습하면 완성이야.`)
        : step < STEPS.length ? h('button', { class: 'btn primary', onclick: () => { save(app, { step: step + 1 }); app.render(); scrollTo(0, 0); } }, `${step + 1}단계로 가기`) : h('p', { class: 'note' }, '모든 단계를 마쳤어! 이제 네 곡을 만들 차례야.')),
    h('section', { class: 'stack', 'data-part': 'list' },
      Object.entries(KINDS).map(([kind, name]) => { const list = items.filter(x => x.kind === kind); return list.length > 0 && h('section', { class: 'stack' }, h('h2', {}, name), licks(app, list)); }),
      read.length > 0 && h('section', { class: 'stack' }, h('h2', {}, '함께 읽기'), links(app, read)),
      h('p', { class: 'hint' }, '단계는 RSL(락스쿨) 드럼 급수의 시험 범위를 참고해 나눴어. 공식 교재는 아니야. 선생님이 정해 준 순서가 있으면 그게 먼저야.')),
  ];
}
const rudimentPage = app => [
  h('p', { class: 'hint' }, '세계 공통으로 쓰는 루디먼트 40개야. 처음이면 1, 6, 16번부터.'),
  GROUPS.map(g => h('section', { class: 'stack' }, h('h2', {}, g.name), licks(app, ITEMS.filter(x => x.group === g.id)))),
];
const groovePage = app => ['groove', 'fill', 'coord'].map(kind => h('section', { class: 'stack' }, h('h2', {}, KINDS[kind]), licks(app, ITEMS.filter(x => x.kind === kind))));
function readPage(app) {
  const { ear, read } = app.state.learn, ok = read.filter(x => x.ok).length;
  const big = (to, name, text) => h('button', { class: 'item big', onclick: () => app.go('learn', { name: to }) }, h('b', {}, name), h('span', {}, text));
  return [
    h('div', { class: 'pair' }, big('sight', '악보 읽기', read.length ? `${read.length}번 가운데 ${ok}번 맞음` : '처음 보는 악보를 바로 쳐 봐'), big('ear', '귀 훈련', ear.total ? `${ear.total}문제 가운데 ${ear.right}개 맞음` : '듣고 맞는 악보 고르기')),
    h('h2', {}, '읽을거리'), links(app, ARTICLES),
  ];
}

// ── 소리와 무대 ───────────────────────────────────────
/** 악보의 음과 박자 소리를 낸다. */
const playNote = (app, drums, clicks = true) => (ev, out) => {
  if (ev.kind === 'hit') return drums() && stroke(ev, ev.time, out);
  if (!clicks && !ev.counting) return;
  const { sound, volume } = app.state.rhythm;
  click(out, ev.counting ? 'stick' : sound === 'voice' ? 'stick' : sound, ev.time, ev.strong ? 3 : 2, volume * (drums() && !ev.counting ? 0.45 : 0.9));
};
/** 기록하지 않고 들려준다. 다시 부르면 멈춘다. */
async function listen(app, score, { bpm, loops = 2, countIn = true, clicks = true, onend }) {
  if (app.practice.running) return toast('연습을 먼저 멈춰 줘.');
  app.stopPlayer();
  try { await unlock(); } catch { return noSound(); }
  const end = () => { if (app.player === me) { app.player = null; } runner.stop(); onend?.(); };
  const me = { stop: end };
  const runner = new Runner(new PatternSequencer(score, { bpm, loops, countIn }, now() + 0.1), { play: playNote(app, () => true, clicks), onEvent: ev => app.live?.note?.(ev), onEnd: end });
  app.player = me;
  return me;
}

/** 가까이 본 스네어 위에서 두 스틱이 친다. */
function padStage(skin) {
  const arms = Object.fromEntries(['L', 'R'].map(hand => {
    const shade = h('img', { src: 'img/stick.webp', alt: '', class: 'shade', draggable: 'false' }), stick = h('img', { src: 'img/stick.webp', alt: '', draggable: 'false' });
    return [hand, { shade, stick, el: h('div', { class: `arm ${hand === 'L' ? 'left' : 'right'}` }, shade, stick) }];
  }));
  const rest = { L: 7, R: 7 };
  const pose = up => { return { stick: `rotate(${-up * 0.5}deg) scale(${1 + up / 160})`, shade: `translate(${up * 0.2}%, ${up * 5}%)` }; };
  const move = (hand, from, peak, to, ms) => {
    for (const k of ['stick', 'shade']) {
      const el = arms[hand][k];
      el.getAnimations().forEach(a => a.cancel());
      el.animate([pose(from), pose(peak), pose(to)].map(p => ({ transform: p[k] })), { duration: ms, easing: 'cubic-bezier(.2,.7,.4,1)', fill: 'forwards' });
    }
  };
  const ring = h('i', { class: 'ring' });
  const el = h('div', { class: 'padstage', 'aria-hidden': 'true' }, h('img', { src: `img/pad-${skin}.webp`, alt: '', draggable: 'false' }), ring, arms.L.el, arms.R.el);
  for (const hand of ['L', 'R']) move(hand, 7, 7, 7, 1);
  return { el, strike(ev) {
    const hand = ev.hand === 'L' ? 'L' : 'R', high = ev.force >= 0.8 ? 26 : ev.force >= 0.4 ? 12 : 5;
    move(hand, 0, high, rest[hand], ev.force >= 0.8 ? 320 : 170);
    ring.animate([{ opacity: Math.min(0.85, ev.force * 0.7), scale: 0.75 }, { opacity: 0, scale: 1.1 }], { duration: 230, easing: 'ease-out' });
  } };
}
function kitStage(app) {
  const { stage, strike } = drumStage(HIT_ORDER, app.state.skin, part => unlock().then(() => stroke({ part, art: 'tap', force: 0.9 })).catch(noSound));
  return { el: h('div', { class: 'kitstage' }, stage), strike: ev => strike(ev.part === 'pedal' ? 'hihat' : ev.part) };
}

// ── 연습 하나 ─────────────────────────────────────────
function itemPage(app, item) {
  const { practice } = app, r = rec(app, item.id), flat = item.kind === 'rudiment' || item.id === 'pyramid';
  const task = app.state.tasks.find(t => t.id === app.page.taskId && t.status === 'todo') ?? app.state.tasks.find(t => t.itemId === item.id && t.status === 'todo');
  const goal = task?.goalBpm ?? item.goal;
  memo.bpm[item.id] ??= task?.curBpm ?? task?.startBpm ?? r.best ?? item.start;
  const bpm = () => memo.bpm[item.id];
  const stage = flat ? padStage(app.state.skin) : kitStage(app), paper = h('div', { 'data-part': 'score' });
  let score, sheet;
  const drawPaper = () => { score = scoreOf(item, flat ? memo.lead : 'R'); sheet = drawScore(score, { label: `${item.name} 악보` }); paper.replaceChildren(sheet.el); };
  drawPaper();

  const mine = () => practice.running && practice.item?.id === item.id;
  const big = h('b', { class: 'tempo-now' }), count = h('span', { class: 'count', 'aria-hidden': 'true' });
  const go = h('button', { class: 'btn go', onclick: () => (mine() ? practice.stop() : start()) });
  const hear = h('button', { class: 'btn', onclick: () => {
    if (app.player) return app.stopPlayer();
    listen(app, score, { bpm: bpm(), loops: Math.max(2, Math.ceil(4 / score.bars.length)), onend: () => draw() }).then(() => draw());
  } });
  function draw(shown = mine() ? practice.runner.sequencer.bpm : bpm()) {
    big.textContent = shown;
    go.dataset.on = String(mine());
    go.replaceChildren(icon(mine() ? 'stop' : 'play', 24), mine() ? '멈추기' : '연습 시작');
    hear.replaceChildren(app.player ? '그만' : '듣기');
    hear.setAttribute('aria-label', app.player ? '그만 듣기' : '들어 보기');
    hear.hidden = mine();
    if (!mine() && !app.player) { sheet.clear(); count.textContent = ''; }
  }
  const setBpm = v => {
    memo.bpm[item.id] = Math.min(BPM_MAX, Math.max(BPM_MIN, v));
    if (mine()) practice.runner.sequencer.setBpm(bpm());
    draw(bpm());
  };
  function start() {
    if (practice.running) practice.stop({ quiet: true });
    let seq = null;
    const arch = memo.arch ? { top: Math.max(goal, bpm() + 10), step: 5, every: Math.max(1, Math.round(2 / score.bars.length)) } : null;
    practice.start({ item: { id: item.id, title: item.name, taskId: task?.id ?? null, goal, bpm: () => seq?.peak ?? bpm(),
      sequencer: t => (seq = new PatternSequencer(score, { bpm: bpm(), arch }, t)), play: playNote(app, () => memo.drums) } }).then(() => draw());
  }
  const nudge = (d, text) => h('button', { class: 'btn round', 'aria-label': `${Math.abs(d)} ${d < 0 ? '느리게' : '빠르게'}`, onclick: () => setBpm((mine() ? practice.runner.sequencer.bpm : bpm()) + d) }, text);
  let beats = 0;
  app.live = {
    tick: () => draw(),
    note(ev) {
      if (ev.kind === 'click') { beats = ev.strong ? 1 : beats + 1; count.textContent = ev.counting ? beats : ''; if (mine()) big.textContent = ev.bpm; return; }
      stage.strike(ev);
      sheet.mark(ev.note);
    },
  };
  const order = ITEMS.filter(x => x.kind === item.kind), next = order[order.indexOf(item) + 1];
  const total = S.itemSeconds(app.state, item.id), menu = item.kind === 'rudiment' ? 'rudiment' : 'groove';
  draw();
  return h('div', { class: 'page learn-item' },
    back(app, item.name, [item.no && `루디먼트 ${item.no}번`, item.en, `${item.step}단계`].filter(Boolean).join(' · '), menu),
    h('div', { class: 'stagebox', 'data-part': 'stage' }, stage.el, count),
    paper,
    h('p', { class: 'how' }, item.how),
    h('dl', { class: 'marks' },
      h('div', {}, h('dt', {}, '최고'), h('dd', {}, r.best ?? '–')), h('div', {}, h('dt', {}, '목표'), h('dd', {}, goal)), h('div', {}, h('dt', {}, '모두'), h('dd', {}, total < 60 ? `${total}초` : `${Math.floor(total / 60)}분`))),
    h('section', { class: 'card' },
      toggle('드럼 소리도 함께 내기', memo.drums, on => { memo.drums = on; }),
      toggle('천천히 → 빠르게 → 천천히', memo.arch, on => { memo.arch = on; if (mine()) toast('다음에 시작할 때부터 바뀌어.'); }),
      flat && toggle('왼손부터 시작', memo.lead === 'L', on => { memo.lead = on ? 'L' : 'R'; if (mine()) practice.stop({ quiet: true }); else app.render(); })),
    item.rsl && h('p', { class: 'hint' }, `RSL 시험에서는 ${item.rsl.grade.replace('Grade ', '')}${item.rsl.grade === 'Debut' ? '' : '급'}, ${item.rsl.bpm} BPM. 시험마다 적는 음표가 달라서 빠르기를 그대로 견주기는 어려워.`),
    h('div', { class: 'row wrap' },
      task ? h('span', { class: 'badge' }, '오늘 할 일에 있어') : h('button', { class: 'btn quiet', onclick: () => {
        app.state.tasks.push(S.makeTask({ title: item.name, how: item.how, startBpm: bpm(), goalBpm: item.goal, itemId: item.id }));
        app.save(); app.render(); toast('오늘 할 일에 넣었어.');
      } }, icon('plus', 18), '오늘 할 일에 추가'),
      next && h('button', { class: 'btn quiet', onclick: () => app.go('learn', { name: 'item', id: next.id }) }, `다음: ${next.name}`)),
    h('div', { class: 'playbar' }, h('div', { class: 'tempo-set', role: 'group', 'aria-label': '빠르기' }, nudge(-5, '−'), h('span', {}, big, h('small', {}, 'BPM')), nudge(5, '+')), hear, go));
}

// ── 처음 보는 악보 ────────────────────────────────────
const LEVELS = [{ id: 1, name: '1' }, { id: 2, name: '2' }, { id: 3, name: '3' }, { id: 4, name: '4' }, { id: 5, name: '5' }];
const LEVEL_TEXT = ['', '4분음과 쉼표, 2분음', '8분음', '16분음', '당김음과 셋잇단', '드럼 세트'];
const newLine = level => (level === 5 ? kit(kitLine(5, 4)) : strokes(snareLine(level, 4)));

function sightPage(app) {
  const m = memo.sight ??= { level: Math.min(5, Math.ceil(app.state.learn.step / 2)), bpm: 80, score: null };
  m.score ??= newLine(m.level);
  const { practice } = app, mine = () => practice.running && practice.item?.id === 'sight';
  const paper = drawScore(m.score, { repeat: false, label: '처음 보는 악보 네 마디' }), clockEl = h('b', { class: 'prep' });
  const fresh = () => { if (mine()) practice.stop({ quiet: true }); app.stopPlayer(); m.score = newLine(m.level); m.tried = false; app.render(); };
  const rate = close => {
    const mark = ok => { save(app, { read: [...app.state.learn.read, { at: Date.now(), level: m.level, ok }].slice(-200) }); close?.(); fresh(); toast(ok ? '좋아! 새 악보를 놓았어.' : '괜찮아. 다음 악보로 다시 해 보자.'); };
    return [h('p', { class: 'rule' }, '멈추지 않고 끝까지 맞게 쳤어?'), h('div', { class: 'row' }, h('button', { class: 'btn', onclick: () => mark(false) }, '틀린 데가 있어'), h('button', { class: 'btn primary', onclick: () => mark(true) }, '맞게 쳤어'))];
  };
  let left = 90;
  const show = () => { clockEl.textContent = mine() ? '치는 중' : left > 0 ? `훑어보기 ${left}초` : '이제 쳐 봐!'; };
  const timer = setInterval(() => { if (!document.contains(clockEl)) return clearInterval(timer); if (!mine() && !app.player && left > 0) left -= 1; show(); }, 1000);
  const go = h('button', { class: 'btn go', onclick: () => {
    if (mine()) return practice.stop();
    if (practice.running) practice.stop({ quiet: true });
    practice.start({ item: { id: 'sight', title: '악보 읽기', goal: null, taskId: null, bpm: () => m.bpm,
      sequencer: t => new PatternSequencer(m.score, { bpm: m.bpm, loops: 1 }, t), play: playNote(app, () => false),
      result: (run, close) => [rate(close), h('button', { class: 'btn quiet', onclick: () => { close(); m.tried = true; app.render(); } }, '정답 듣고 정할래')] } }).then(() => draw());
  } });
  const hear = h('button', { class: 'btn', onclick: () => { if (app.player) return app.stopPlayer(); listen(app, m.score, { bpm: m.bpm, loops: 1, onend: () => draw() }).then(() => draw()); } });
  function draw() {
    go.dataset.on = String(mine());
    go.replaceChildren(icon(mine() ? 'stop' : 'play', 24), mine() ? '멈추기' : '쳐 보기');
    hear.replaceChildren(app.player ? '그만 듣기' : '정답 듣기');
    hear.hidden = mine();
    if (!mine() && !app.player) paper.clear();
    show();
  }
  app.live = { tick: draw, note: ev => { if (ev.kind === 'hit' && !mine()) paper.mark(ev.note); } };
  draw();
  return h('div', { class: 'page learn-item' },
    back(app, '악보 읽기', '처음 보는 네 마디를 메트로놈에 맞춰 쳐 봐', 'read'),
    choices('어려운 정도', LEVELS, m.level, level => { m.level = level; fresh(); }),
    h('p', { class: 'hint' }, `${m.level}: ${LEVEL_TEXT[m.level]}. 가장 어려운 마디를 먼저 찾고, 입으로 한 번 불러 봐.`),
    h('div', { class: 'row' }, clockEl, h('button', { class: 'btn quiet', onclick: fresh }, '다른 악보')),
    paper.el, m.tried && h('section', { class: 'card' }, rate()),
    stepper('빠르기', m.bpm, { min: 40, max: 160, step: 5, unit: ' BPM', onchange: v => { m.bpm = v; } }),
    h('div', { class: 'playbar two' }, hear, go));
}

// ── 귀 훈련 ───────────────────────────────────────────
const STYLES = ['beat8', 'beat16', 'shuffle', 'disco', 'swing', 'bossa', 'reggae', 'half8', 'train', 'samba', 'purdie', 'ballad6'];
const shuffle = list => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
function newQuestion(mode, level) {
  if (mode === 'style') {
    const four = shuffle(STYLES).slice(0, 4).map(findItem), answer = four[Math.floor(Math.random() * 4)];
    return { mode, level, answer: answer.id, score: scoreOf(answer), bpm: Math.round(answer.goal * 0.9), loops: Math.max(2, 4 / scoreOf(answer).bars.length), picks: four.map(x => ({ id: x.id, name: x.name })) };
  }
  const lines = new Set();
  while (lines.size < (level <= 2 ? 2 : 3)) { const t = snareLine(level, 1); if ((t.match(/x/g) ?? []).length >= 3) lines.add(t); }
  const picks = [...lines].map((text, id) => ({ id, score: strokes(text) })), answer = Math.floor(Math.random() * picks.length);
  return { mode, level, answer, score: picks[answer].score, bpm: 80, loops: 2, picks };
}
function earPage(app) {
  const m = memo.ear ??= { mode: 'line', level: Math.min(4, Math.ceil(app.state.learn.step / 2)), q: null };
  const q = m.q ??= newQuestion(m.mode, m.level), { ear } = app.state.learn;
  const next = () => { app.stopPlayer(); m.q = null; app.render(); };
  const say = h('p', { role: 'status', class: 'verdict' }, q.done ? (q.done === true ? '맞았어!' : '아쉬워. 노란 테두리가 정답이야. 다시 들어 봐.') : '듣고 골라 봐.');
  const hear = h('button', { class: 'btn go', onclick: () => { if (app.player) return app.stopPlayer(); listen(app, q.score, { bpm: q.bpm, loops: q.loops, clicks: q.mode === 'line', onend: () => draw() }).then(() => draw()); } });
  function draw() { hear.replaceChildren(icon(app.player ? 'stop' : 'play', 24), app.player ? '그만 듣기' : '들어 보기'); hear.dataset.on = String(Boolean(app.player)); }
  const pick = id => {
    if (q.done) return;
    const right = id === q.answer;
    q.done = right || 'miss'; q.mine = id;
    save(app, { ear: { right: ear.right + (right ? 1 : 0), total: ear.total + 1 } });
    app.render();
  };
  const look = p => (!q.done ? '' : p.id === q.answer ? ' right' : p.id === q.mine ? ' wrong' : '');
  draw();
  return h('div', { class: 'page learn-item' },
    back(app, '귀 훈련', ear.total ? `${ear.total}문제 가운데 ${ear.right}개 맞았어` : '듣는 귀가 좋으면 곡을 빨리 익혀', 'read'),
    choices('문제 종류', [{ id: 'line', name: '맞는 악보 고르기' }, { id: 'style', name: '리듬 이름 맞히기' }], m.mode, mode => { m.mode = mode; next(); }),
    m.mode === 'line' && choices('어려운 정도', LEVELS.slice(0, 4), m.level, level => { m.level = level; next(); }),
    say,
    h('ul', { class: 'picks' }, q.picks.map((p, i) => h('li', {}, h('button', { class: `pick${look(p)}`, 'aria-label': p.name ?? `${i + 1}번 악보`, onclick: () => pick(p.id) }, p.score ? drawScore(p.score, { repeat: false }).el : h('b', {}, p.name))))),
    q.done && h('button', { class: 'btn primary', onclick: next }, '다음 문제'),
    h('div', { class: 'playbar one' }, hear));
}

// ── 읽을거리 ──────────────────────────────────────────
function articlePage(app, a) {
  const hit = ev => unlock().then(() => stroke(ev)).catch(noSound);
  const figures = { strokes: strokeFigure, key: () => keyFigure(hit), values: valueFigure };
  const block = b => {
    if (typeof b === 'string') return h('p', {}, b);
    if (Array.isArray(b)) return h('ul', { class: 'dots' }, b.map(x => h('li', {}, x)));
    if (b.h) return h('h2', {}, b.h);
    if (b.warn) return h('p', { class: 'warn' }, b.warn);
    if (b.fig) return figures[b.fig]();
    if (b.sounds) return h('ul', { class: 'list' }, b.sounds.map(x => h('li', {}, h('button', { class: 'item sound', onclick: () => hit(x.hit) }, icon('play', 20), h('span', {}, h('b', {}, x.name), h('span', {}, x.desc))))));
    if (b.items) return h('section', { class: 'stack' }, h('h2', {}, '바로 해 보기'), licks(app, b.items.map(findItem)));
    if (b.go) return h('button', { class: 'btn primary', onclick: () => app.go(...b.go) }, b.label);
    if (b.check) return h('div', { class: 'card' }, b.check.map(x => toggle(x, app.state.learn.exam.includes(x), on => save(app, { exam: on ? [...app.state.learn.exam, x] : app.state.learn.exam.filter(y => y !== x) }))));
    return h('p', { class: 'hint' }, '참고: ', b.src.map(([name, url], i) => [i > 0 && ', ', h('a', { href: url, target: '_blank', rel: 'noopener noreferrer' }, name)]));
  };
  return h('div', { class: 'page article' }, back(app, a.title, null, 'read'), h('p', { class: 'lead' }, a.lead), a.body.map(block));
}

/** 네 가지 치기: 시작 높이와 끝나는 높이를 움직임으로 보여 준다. */
function strokeFigure() {
  const kinds = [['풀', '높이 → 높이', '큰 소리 다음에 또 큰 소리', 40, 40], ['다운', '높이 → 낮게', '큰 소리 다음에 작은 소리', 40, 7], ['탭', '낮게 → 낮게', '작은 소리 다음에 또 작은 소리', 7, 7], ['업', '낮게 → 높이', '작은 소리 다음에 큰 소리', 7, 40]];
  return h('ul', { class: 'stroke-grid' }, kinds.map(([name, path, why, a, b]) => {
    const stick = h('img', { src: 'img/stick.webp', alt: '' }), at = d => `rotate(${-d}deg)`;
    stick.animate([{ transform: at(a) }, { transform: at(a), offset: 0.3, easing: 'ease-in' }, { transform: at(0), offset: 0.42, easing: 'ease-out' }, { transform: at(b), offset: 0.6 }, { transform: at(b), offset: 0.9 }, { transform: at(a) }], { duration: 2200, iterations: Infinity });
    return h('li', {}, h('div', { class: 'stroke-fig', 'aria-hidden': 'true' }, stick, h('i')), h('b', {}, name), h('span', {}, path), h('small', {}, why));
  }));
}
/** 오선 어디가 어떤 악기인지. 이름을 누르면 진짜 소리가 난다. */
function keyFigure(hit) {
  const keys = Object.keys(STAFF), row = (k, i) => Array.from({ length: 8 }, (_, j) => (i === j ? 'x' : '.')).join('');
  const sheet = drawScore(kit([Object.fromEntries(keys.map((k, i) => [k, row(k, i)]))], { slot: 8 }), { repeat: false, label: '악기마다 오선에 놓이는 자리' });
  return h('div', { class: 'stack' }, sheet.el, h('div', { class: 'keys' }, keys.map((k, i) => h('button', { class: 'chip', onclick: () => { hit({ part: STAFF[k].part, art: 'tap', force: 0.9 }); sheet.mark([...sheet.notes.keys()][i]); } }, `${i + 1}. ${STAFF[k].name}`))));
}
function valueFigure() {
  const list = [['2 x', '2분음표', '두 박'], ['4 x', '4분음표', '한 박'], ['8 x x', '8분음표', '한 박에 둘'], ['8t x x x', '셋잇단음표', '한 박에 셋'], ['16 x x x x', '16분음표', '한 박에 넷'], ['4 -', '4분쉼표', '한 박 쉼'], ['8 - x', '8분쉼표', '반 박 쉼'], ['16 - x x x', '16분쉼표', '4분의 1박 쉼']];
  return h('ul', { class: 'values' }, list.map(([t, name, len]) => h('li', {}, drawScore(strokes(t), { bare: true }).el, h('b', {}, name), h('small', {}, len))));
}
