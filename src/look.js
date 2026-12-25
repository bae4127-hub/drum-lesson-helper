// 앱의 모습(색, 글씨, 순서, 숨김)을 자료로 다룬다. AI의 답은 여기서 걸러진 것만 적용된다.
export const TAB_IDS = ['today', 'lessons', 'learn', 'metro', 'studio', 'edit'];
const COLORS = ['bg', 'surface', 'sunk', 'ink', 'muted', 'line', 'accent', 'hero', 'gold'];
/** 화면마다 순서를 바꿀 수 있는 부분 */
export const PARTS_OF = {
  today: ['tasks', 'actions'],
  lessons: ['add', 'list', 'own'],
  learn: ['rail', 'intro', 'list'],
  metro: ['clock', 'dial', 'icons', 'chips'],
  studio: ['stage', 'beats', 'message', 'colors'],
};
/** 숨겨도 연습에 지장이 없는 것만. 시작 버튼, 할 일, 설정, 수정 탭은 숨길 수 없다. */
export const HIDEABLE = ['tab:lessons', 'tab:learn', 'tab:studio', 'tab:today', 'today:week', 'learn:intro', 'metro:bars', 'metro:clock', 'metro:icons', 'metro:chips', 'studio:message', 'studio:colors'];

const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const num = (v, lo, hi, d) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
/** 아는 것만 남기고, 빠진 것은 원래 순서대로 뒤에 붙인다. */
const ordered = (list, all) => { const ok = [...new Set(Array.isArray(list) ? list : [])].filter(x => all.includes(x)); return [...ok, ...all.filter(x => !ok.includes(x))]; };

export function normalizeLook(raw) {
  const r = isObj(raw) ? raw : {};
  const colors = {};
  for (const mode of ['light', 'dark']) {
    const from = isObj(r.colors?.[mode]) ? r.colors[mode] : {};
    colors[mode] = Object.fromEntries(COLORS.filter(k => /^#[0-9a-f]{6}$/i.test(from[k])).map(k => [k, from[k].toLowerCase()]));
  }
  const hide = [...new Set(Array.isArray(r.hide) ? r.hide : [])].filter(x => HIDEABLE.includes(x));
  const tabs = ordered(r.tabs, TAB_IDS);
  const shown = tabs.filter(t => t !== 'edit' && !hide.includes(`tab:${t}`));
  const labels = {};
  for (const id of TAB_IDS) { const v = isObj(r.labels) ? r.labels[id] : null; if (typeof v === 'string' && v.trim()) labels[id] = v.trim().slice(0, 6); }
  return {
    colors, hide, tabs, labels,
    start: shown.includes(r.start) ? r.start : shown.includes('today') ? 'today' : shown[0],
    text: num(r.text, 0.85, 1.3, 1), round: num(r.round, 0, 28, 12), space: num(r.space, 0.6, 1.6, 1),
    order: Object.fromEntries(Object.entries(PARTS_OF).map(([s, all]) => [s, ordered(r.order?.[s], all)])),
    css: typeof r.css === 'string' ? r.css.slice(0, 8000) : '',
  };
}

export function mergeLook(now, patch) {
  const p = isObj(patch) ? patch : {}, base = normalizeLook(now);
  return normalizeLook({
    ...base, ...p,
    colors: { light: { ...base.colors.light, ...p.colors?.light }, dark: { ...base.colors.dark, ...p.colors?.dark } },
    labels: { ...base.labels, ...p.labels }, order: { ...base.order, ...p.order },
  });
}

// ── 읽을 수 없는 색을 막는다 ─────────────────────────
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const lum = h => { const c = rgb(h).map(v => v / 255).map(v => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
export const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const mix = (a, b, k) => { const [x, y] = [rgb(a), rgb(b)]; return `#${x.map((v, i) => Math.round(v + (y[i] - v) * k).toString(16).padStart(2, '0')).join('')}`; };
/** 색을 검정이나 흰색 쪽으로 필요한 만큼만 옮겨 바탕과 4.5:1 이상 벌어지게 한다. */
export function readable(color, backs) {
  const ok = c => backs.every(b => contrast(c, b) >= 4.5);
  for (let k = 0; k <= 1.001; k += 0.05) for (const end of ['#000000', '#ffffff']) { const c = mix(color, end, Math.min(1, k)); if (ok(c)) return c; }
  return Math.min(...backs.map(b => contrast('#000000', b))) > Math.min(...backs.map(b => contrast('#ffffff', b))) ? '#000000' : '#ffffff';
}
/** 바꾼 색과 원래 색(base)을 합쳐 실제로 쓸 색을 만든다. 바꾼 것이 없으면 null. */
export function palette(custom, base) {
  if (!Object.keys(custom).length) return null;
  const c = { ...base, ...custom };
  // 바탕과 카드 어느 쪽에서도 읽히는 글씨색이 없으면 카드 색을 바탕 쪽으로 옮긴다.
  const legible = () => ['#000000', '#ffffff'].some(x => contrast(x, c.bg) >= 4.6 && contrast(x, c.surface) >= 4.6);
  for (let n = 0; n < 30 && !legible(); n++) c.surface = n < 29 ? mix(c.surface, c.bg, 0.15) : c.bg;
  c.ink = readable(c.ink, [c.bg, c.surface]);
  c.muted = readable(c.muted, [c.bg, c.surface]);
  c.accent = readable(c.accent, [c.bg, c.surface]);
  while (contrast('#ffffff', c.hero) < 5.5) c.hero = mix(c.hero, '#000000', 0.08);
  c['on-accent'] = contrast('#ffffff', c.accent) >= 4.5 ? '#ffffff' : '#000000';
  // 황금색은 띠 위에서 막대로, 버튼에서 바탕으로 쓰이므로 둘 다에서 보이게 밝힌다.
  c['on-gold'] = '#2a1e00';
  for (let n = 0; n < 60 && (contrast(c.gold, c.hero) < 3 || contrast(c['on-gold'], c.gold) < 4.5); n++) c.gold = mix(c.gold, '#ffffff', 0.08);
  return c;
}

// ── AI와 주고받기 ─────────────────────────────────────
export function lookPrompt(ask, look, history = []) {
  return `너는 드럼 연습 앱 "레슨도우미"의 화면 디자이너다. 사용자의 부탁대로 앱의 모습을 바꾸는 JSON 하나만 답한다. 설명은 say에만 쓴다.

[답의 모양]
{"say":"무엇을 바꿨는지 한두 문장, 친근한 반말","show":"바뀐 것이 잘 보이는 화면: today|lessons|learn|metro|studio","look":{바꿀 항목만},"request":null}

[look에 쓸 수 있는 항목]
- colors: {"light":{...},"dark":{...}} 밝은 화면과 어두운 화면의 색. 값은 #rrggbb. 색을 바꾸면 둘 다 준다.
  이름: bg 바탕, surface 카드, sunk 눌린 칸, ink 글씨, muted 흐린 글씨, line 테두리, accent 버튼, hero 위쪽 띠(흰 글씨가 올라감), gold 해낸 표시
- text: 글씨 크기 0.85~1.3 / round: 모서리 0~28 / space: 간격 0.6~1.6
- tabs: 아래 메뉴 순서 ${JSON.stringify(TAB_IDS)} / labels: {"today":"새 이름"} 6글자까지 / start: 처음 열리는 탭
- order: 화면 안의 순서. 화면마다 전체를 적는다. ${JSON.stringify(PARTS_OF)}
- hide: 숨길 것 전체 목록. 쓸 수 있는 값: ${JSON.stringify(HIDEABLE)}
- css: 위 항목으로 안 되는 디자인만. 지금 css를 통째로 대신한다. 화면 안쪽에만 적용된다.
  줄바꿈 없이 한 줄로, 따옴표는 작은따옴표만 쓴다. url()과 @import는 쓸 수 없다. 색은 var(--accent)처럼 쓴다.
  클래스: .page 화면, .hero 위쪽 띠, .week .day .bar 주간 막대, .cards .card 할 일 카드, .card-head, .btn .btn.primary .btn.go 버튼, .chip, .list .item 목록, .badge,
  .metro .lcd 액정, .bars 박 막대, .wheel 빠르기 바퀴, .clockline, .tool-icons, .chips, .learn .rail 단계 고르기, .lick 악보 카드, .paper 악보, .stagebox .kit 드럼 무대, .ware 악기점 상품, .grid .track .pads 비트 만들기

[규칙]
- 휴대폰 세로 화면(너비 320~430px)에서 넘치지 않게 한다. 글씨는 읽기 쉬워야 한다.
- 시작 버튼과 할 일을 가리거나 누르기 어렵게 만들지 않는다.
- "전체적으로 바꿔 줘" 같은 부탁이면 색, 모서리, 간격, 순서를 함께 써서 하나의 분위기로 만든다.
- 새 기능처럼 이 항목으로 할 수 없는 부탁은 look을 {}로 두고 request에 무엇을 만들면 되는지 한 문장으로 적는다.
- 점수, 가격, 연습 기록은 바꿀 수 없다.

[지금 모습]
${JSON.stringify(normalizeLook(look))}
${history.length ? `\n[앞에서 한 부탁]\n${history.map(t => `- ${t}`).join('\n')}\n` : ''}
[이번 부탁]
${ask.trim()}`;
}

export function parseLookAnswer(answer, now) {
  const from = answer.indexOf('{'), to = answer.lastIndexOf('}');
  if (from < 0 || to < from) throw new Error('답에서 바꿀 내용을 찾지 못했어. AI의 답 전체를 복사했는지 확인해 줘.');
  const text = answer.slice(from, to + 1);
  let data;
  try { data = JSON.parse(text); } catch {
    try { data = JSON.parse(text.replace(/[“”]/g, '"')); }
    catch { throw new Error('답이 중간에 잘렸거나 모양이 달라. AI에게 "JSON만 다시 줘"라고 해 봐.'); }
  }
  if (!isObj(data) || (!isObj(data.look) && typeof data.request !== 'string')) throw new Error('앱을 바꾸는 답이 아니야. 부탁을 다시 복사해서 보내 줘.');
  const look = mergeLook(now, data.look);
  return {
    say: typeof data.say === 'string' && data.say.trim() ? data.say.trim().slice(0, 300) : '이렇게 바꿔 봤어.',
    show: Object.hasOwn(PARTS_OF, data.show) && !look.hide.includes(`tab:${data.show}`) ? data.show : look.start,
    request: typeof data.request === 'string' && data.request.trim() ? data.request.trim().slice(0, 300) : null,
    look, changed: JSON.stringify(look) !== JSON.stringify(normalizeLook(now)),
  };
}
