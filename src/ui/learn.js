// 배우기: 찾아보는 책. 목차 → 목록 → 악보 한 장
import { h, icon, toast, sheet, choices, stepper, toggle, line, head } from './dom.js';
import { drawScore } from './score.js';
import { drumStage, soundOf } from './stage.js';
import { ITEMS, STEPS, GROUPS, KINDS, findItem, scoreOf } from '../course.js';
import { ARTICLES, findArticle } from '../articles.js';
import { strokes, kit, PatternSequencer, STAFF, snareLine, kitLine } from '../pattern.js';
import { unlock, now, click, stroke, Runner } from '../audio.js';
import { BPM_MIN, BPM_MAX } from '../sequencer.js';
import * as S from '../store.js';
import { spell } from '../time.js';

const memo = { bpm: {}, drums: true, arch: false, lead: 'R', sight: null, ear: null };
const noSound = () => toast('소리를 켜지 못했어. 인터넷을 확인하고 다시 눌러 줘.');
const rec = (app, id) => app.state.learn.items[id] ?? {};
const save = (app, patch) => { Object.assign(app.state.learn, patch); app.save(); };

const PAGES = { list: listPage, group: groupPage, steps: stepsPage, step: stepPage, articles: articlesPage, sight: sightPage, ear: earPage };

export function render(app) {
  const { name, id } = app.page ?? {};
  if (name === 'item' && findItem(id)) return itemPage(app, findItem(id));
  if (name === 'article' && findArticle(id)) return articlePage(app, findArticle(id));
  return (PAGES[name] ?? contents)(app, id);
}

// ── 목차와 목록 ───────────────────────────────────────
const LISTS = { groove: '그루브', rudiment: '루디먼트', fill: '필인', coord: '네 손발' };
const inGroup = (kind, id) => ITEMS.filter(x => x.kind === kind && x.group === id);
const count = (app, items) => { const n = items.filter(x => rec(app, x.id).done).length; return n ? `${n} / ${items.length}` : `${items.length}`; };
const go = (app, name, id) => () => app.go('learn', id === undefined ? { name } : { name, id });

function contents(app) {
  const { ear, read } = app.state.learn;
  return h('div', { class: 'page learn' }, h('header', { class: 'hero top' }, h('h1', {}, '배우기')),
    h('div', { class: 'lines' }, Object.entries(LISTS).map(([id, name]) => line(name, count(app, ITEMS.filter(x => x.kind === id)), go(app, 'list', id))), line('급수별로 보기', `${STEPS.length}`, go(app, 'steps'))),
    h('div', { class: 'lines' }, line('악보 읽기', read.length ? `${read.filter(x => x.ok).length} / ${read.length}` : '', go(app, 'sight')), line('귀 훈련', ear.total ? `${ear.right} / ${ear.total}` : '', go(app, 'ear')), line('읽을거리', `${ARTICLES.length}`, go(app, 'articles'))));
}
const row = (app, x) => { const r = rec(app, x.id); return h('li', {}, line([x.no && h('small', { class: 'no' }, x.no), x.name], r.done ? icon('check', 18) : r.best ? `${r.best} BPM` : '', go(app, 'item', x.id))); };
const rows = (app, items) => h('ul', { class: 'lines' }, items.map(x => row(app, x)));
const group = (app, [name, items]) => items.length > 0 && h('section', {}, name && h('h3', {}, name), rows(app, items));

function listPage(app, id) {
  const kind = LISTS[id] ? id : 'groove';
  return h('div', { class: 'page learn' }, head(app, LISTS[kind]),
    h('ul', { class: 'lines' }, GROUPS[kind].map(([g, name]) => h('li', {}, line(name, count(app, inGroup(kind, g)), go(app, 'group', `${kind}:${g}`))))));
}
function groupPage(app, id = '') {
  const [kind, g] = id.split(':'), found = GROUPS[kind]?.find(x => x[0] === g);
  return found ? h('div', { class: 'page learn' }, head(app, found[1]), rows(app, inGroup(kind, g))) : listPage(app, kind);
}
function stepsPage(app) {
  return h('div', { class: 'page learn' }, head(app, '급수별로 보기'),
    h('ul', { class: 'lines' }, STEPS.map(x => h('li', {}, line([h('small', { class: 'no' }, x.id), x.name], count(app, ITEMS.filter(i => i.step === x.id)), () => { save(app, { step: x.id }); app.go('learn', { name: 'step', id: x.id }); })))),
    h('p', { class: 'sub' }, 'RSL 드럼 급수의 시험 범위를 참고해 나눴어. 공식 교재는 아니야.'));
}
function stepPage(app, id) {
  const now = STEPS.find(x => x.id === id) ?? STEPS[0], items = ITEMS.filter(x => x.step === now.id), read = ARTICLES.filter(a => a.step === now.id);
  return h('div', { class: 'page learn' }, head(app, now.name),
    Object.entries(KINDS).map(([kind, name]) => group(app, [name, items.filter(x => x.kind === kind)])),
    read.length > 0 && h('section', {}, h('h3', {}, '읽을거리'), articles(app, read)));
}
const articles = (app, list) => h('ul', { class: 'lines' }, list.map(a => h('li', {}, line(a.title, '', go(app, 'article', a.id)))));
function articlesPage(app) { return h('div', { class: 'page learn' }, head(app, '읽을거리'), articles(app, ARTICLES)); }

// ── 소리와 무대 ───────────────────────────────────────
/** 악보의 음과 박자 소리를 낸다. */
const playNote = (app, drums, clicks = true) => (ev, out) => {
  if (ev.kind === 'hit') return drums() && stroke({ ...ev, tone: soundOf(app.state, ev.part) }, ev.time, out);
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
/** 내 드럼으로 친다. 아직 없는 자리에는 기본 악기를 놓는다. */
function kitStage(app) {
  const { stage, strike } = drumStage(app.state, { full: true, still: true, onhit: (_, part) => unlock().then(() => stroke({ part, art: 'tap', force: 0.9, tone: soundOf(app.state, part) })).catch(noSound) });
  return { el: h('div', { class: 'kitstage' }, stage), strike: ev => strike(ev.part === 'pedal' ? 'hihat' : ev.part) };
}

// ── 연습 하나 ─────────────────────────────────────────
function itemPage(app, item) {
  const { practice } = app, r = rec(app, item.id), flat = item.kind === 'rudiment' || item.id === 'pyramid';
  const task = app.state.tasks.find(t => t.id === app.page.taskId && t.status === 'todo') ?? app.state.tasks.find(t => t.itemId === item.id && t.status === 'todo');
  const goal = task?.goalBpm ?? item.goal;
  memo.bpm[item.id] ??= task?.curBpm ?? task?.startBpm ?? r.best ?? item.start;
  const bpm = () => memo.bpm[item.id];
  const stage = flat ? padStage(app.state.skin) : kitStage(app), paper = h('div');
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
    go.replaceChildren(icon(mine() ? 'stop' : 'play', 24), mine() ? '멈추기' : '시작');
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
  const order = inGroup(item.kind, item.group), next = order[order.indexOf(item) + 1], total = S.itemSeconds(app.state, item.id);
  const more = () => sheet(item.name, close => [
    h('div', { class: 'lines' },
      toggle('드럼 소리 내기', memo.drums, on => { memo.drums = on; }),
      toggle('느리게 → 빠르게 → 느리게', memo.arch, on => { memo.arch = on; if (mine()) toast('다음에 시작할 때부터 바뀌어.'); }),
      flat && toggle('왼손부터', memo.lead === 'L', on => { memo.lead = on ? 'L' : 'R'; if (mine()) practice.stop({ quiet: true }); else app.render(); })),
    h('dl', { class: 'facts' }, [['영어 이름', item.en], ['급수', item.step && `${item.step}`], ['목표', `${goal} BPM`], item.rsl && ['RSL 시험', `${item.rsl.grade} · ${item.rsl.bpm} BPM`], total > 0 && ['연습한 시간', spell(total)]].filter(x => x && x[1]).map(([k, v]) => h('div', {}, h('dt', {}, k), h('dd', {}, v)))),
    item.src && h('p', { class: 'sub' }, '악보 출처: ', h('a', { href: item.src[1], target: '_blank', rel: 'noopener noreferrer' }, item.src[0])),
    !task && h('button', { class: 'btn', onclick: () => {
      app.state.tasks.push(S.makeTask({ title: item.name, startBpm: bpm(), goalBpm: item.goal, itemId: item.id }));
      close(); app.save(); app.render(); toast('할 일에 적었어.');
    } }, '할 일에 적기')]);
  draw();
  return h('div', { class: 'page learn-item' },
    head(app, item.name, h('button', { class: 'iconbtn', 'aria-label': '더 보기', onclick: more }, icon('more'))),
    h('div', { class: 'stagebox' }, stage.el, count),
    paper,
    h('p', {}, item.how),
    h('p', { class: 'sub' }, [r.best && `최고 ${r.best}`, `목표 ${goal}`].filter(Boolean).join(' · ')),
    next && h('div', { class: 'lines' }, line(next.name, '다음', () => app.go('learn', { name: 'item', id: next.id }))),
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
    const mark = ok => { save(app, { read: [...app.state.learn.read, { at: Date.now(), level: m.level, ok }].slice(-200) }); close?.(); fresh(); };
    return h('div', { class: 'row' }, h('button', { class: 'btn', onclick: () => mark(false) }, '틀렸어'), h('button', { class: 'btn', onclick: () => mark(true) }, '맞게 쳤어'));
  };
  let left = 90;
  const show = () => { clockEl.textContent = mine() || left <= 0 ? '' : `훑어보기 ${left}초`; };
  const timer = setInterval(() => { if (!document.contains(clockEl)) return clearInterval(timer); if (!mine() && !app.player && left > 0) left -= 1; show(); }, 1000);
  const go = h('button', { class: 'btn go', onclick: () => {
    if (mine()) return practice.stop();
    if (practice.running) practice.stop({ quiet: true });
    practice.start({ item: { id: 'sight', title: '악보 읽기', goal: null, taskId: null, bpm: () => m.bpm,
      sequencer: t => new PatternSequencer(m.score, { bpm: m.bpm, loops: 1 }, t), play: playNote(app, () => false),
      result: (run, close) => [rate(close), h('button', { class: 'btn quiet', onclick: () => { close(); m.tried = true; app.render(); } }, '듣고 정하기')] } }).then(() => draw());
  } });
  const hear = h('button', { class: 'btn', onclick: () => { if (app.player) return app.stopPlayer(); listen(app, m.score, { bpm: m.bpm, loops: 1, onend: () => draw() }).then(() => draw()); } });
  function draw() {
    go.dataset.on = String(mine());
    go.replaceChildren(icon(mine() ? 'stop' : 'play', 24), mine() ? '멈추기' : '시작');
    hear.replaceChildren(app.player ? '그만' : '듣기');
    hear.hidden = mine();
    if (!mine() && !app.player) paper.clear();
    show();
  }
  app.live = { tick: draw, note: ev => { if (ev.kind === 'hit' && !mine()) paper.mark(ev.note); } };
  draw();
  return h('div', { class: 'page learn-item' },
    head(app, '악보 읽기', h('button', { class: 'iconbtn', 'aria-label': '더 보기', onclick: () => sheet('악보 읽기', () => [
      h('div', { class: 'field' }, h('span', {}, '어려운 정도'), choices('어려운 정도', LEVELS.map(x => ({ ...x, name: LEVEL_TEXT[x.id] })), m.level, level => { m.level = level; m.score = null; m.tried = false; })),
      stepper('빠르기', m.bpm, { min: 40, max: 160, step: 5, unit: ' BPM', onchange: v => { m.bpm = v; } })], { onclose: () => app.render() }) }, icon('more'))),
    paper.el, clockEl, m.tried ? rate() : h('button', { class: 'btn quiet', onclick: fresh }, '다른 악보'),
    h('div', { class: 'playbar two' }, hear, go));
}

// ── 귀 훈련 ───────────────────────────────────────────
const STYLES = ['shuffle', 'swing', 'bossa', 'reggae', 'train', 'samba', 'purdie', 'lt-songo', 'lt-cascara', 'lt-second', 'lt-bembe', 'lt-dembow', 'lt-soca', 'db-two', 'db-house', 'sw-waltz', 'fk-swing', 'rk-gallop'];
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
  const say = h('h2', { role: 'status', class: 'ask' }, q.done ? (q.done === true ? '맞았어' : '틀렸어') : '뭐가 들려?');
  const hear = h('button', { class: 'btn go', onclick: () => { if (app.player) return app.stopPlayer(); listen(app, q.score, { bpm: q.bpm, loops: q.loops, clicks: q.mode === 'line', onend: () => draw() }).then(() => draw()); } });
  function draw() { hear.replaceChildren(icon(app.player ? 'stop' : 'play', 24), app.player ? '멈추기' : '듣기'); hear.dataset.on = String(Boolean(app.player)); }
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
    head(app, '귀 훈련', h('button', { class: 'iconbtn', 'aria-label': '더 보기', onclick: () => sheet('귀 훈련', () => [
      choices('문제 종류', [{ id: 'line', name: '악보 고르기' }, { id: 'style', name: '리듬 이름' }], m.mode, mode => { m.mode = mode; m.q = null; }),
      h('div', { class: 'field' }, h('span', {}, '어려운 정도'), choices('어려운 정도', LEVELS.slice(0, 4).map(x => ({ ...x, name: LEVEL_TEXT[x.id] })), m.level, level => { m.level = level; m.q = null; }))], { onclose: () => app.render() }) }, icon('more'))),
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
    if (b.sounds) return h('ul', { class: 'lines' }, b.sounds.map(x => h('li', {}, h('button', { class: 'line two', onclick: () => hit(x.hit) }, icon('play', 20), h('span', { class: 'what' }, x.name, h('small', {}, x.desc))))));
    if (b.items) return rows(app, b.items.map(findItem));
    if (b.go) return h('button', { class: 'btn primary', onclick: () => app.go(...b.go) }, b.label);
    if (b.check) return h('div', { class: 'lines' }, b.check.map(x => toggle(x, app.state.learn.exam.includes(x), on => save(app, { exam: on ? [...app.state.learn.exam, x] : app.state.learn.exam.filter(y => y !== x) }))));
    return h('p', { class: 'sub' }, '참고: ', b.src.map(([name, url], i) => [i > 0 && ', ', h('a', { href: url, target: '_blank', rel: 'noopener noreferrer' }, name)]));
  };
  return h('div', { class: 'page article' }, head(app, a.title), h('p', { class: 'lead' }, a.lead), a.body.map(block));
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
