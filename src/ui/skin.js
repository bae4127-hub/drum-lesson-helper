// look.js가 정한 모습을 화면에 입힌다.
import { palette } from '../look.js';

const sheet = new CSSStyleSheet();
const scoped = 'CSSScopeRule' in window;
document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
let base = null;

/** 원래 색을 드럼 색(skin)과 밝기별로 스타일시트에서 읽는다. */
function baseColors(skin) {
  if (!base) {
    base = { light: {}, dark: {} };
    const read = (rules, mode) => { for (const r of rules) {
      if (r.selectorText === ':root' || r.selectorText?.startsWith('[data-skin=')) {
        const key = r.selectorText === ':root' ? 'root' : r.selectorText.match(/data-skin="?(\w+)/)[1];
        const vars = base[mode][key] ??= {};
        for (const p of r.style) if (p.startsWith('--')) { const v = r.style.getPropertyValue(p).trim(); if (/^#[0-9a-f]{6}$/i.test(v)) vars[p.slice(2)] = v; }
      } else if (r.media?.mediaText.includes('dark')) read(r.cssRules, 'dark');
    } };
    for (const s of document.styleSheets) if (s.href?.startsWith(location.origin)) read(s.cssRules, 'light');
  }
  const light = { ...base.light.root, ...base.light[skin] };
  return { light, dark: { ...light, ...base.dark.root, ...base.dark[skin] } };
}

/** 화면을 덮거나 눌리지 않게 만드는 속성은 뺀다. */
function tame(rules) {
  for (const r of rules) {
    if (r.cssRules?.length) tame(r.cssRules);
    if (!r.style) continue;
    if (/fixed|absolute|sticky/.test(r.style.position)) for (const p of ['position', 'inset', 'top', 'right', 'bottom', 'left']) r.style.removeProperty(p);
    r.style.removeProperty('pointer-events');
  }
}

/** AI가 쓴 CSS는 브라우저가 이해한 규칙만 골라 화면 안쪽(#view)에 가둔다. */
function contain(css) {
  if (!css || !scoped) return '';
  const probe = new CSSStyleSheet();
  try { probe.replaceSync(css); } catch { return ''; }
  tame(probe.cssRules);
  const inside = [], outside = [];
  for (const r of probe.cssRules) {
    if (/url\(|image-set\(/i.test(r.cssText)) continue;
    if (r instanceof CSSKeyframesRule) outside.push(r.cssText);
    else if (r instanceof CSSStyleRule || r instanceof CSSMediaRule) inside.push(r.cssText);
  }
  return `${outside.join('\n')}\n@scope (#view) {\n${inside.join('\n')}\n}`;
}

export function wear(look, skin, { css = true } = {}) {
  const from = baseColors(skin);
  const vars = p => (p ? `:root:root{${Object.entries(p).map(([k, v]) => `--${k}:${v}`).join(';')}}` : '');
  sheet.replaceSync([
    `:root:root{font-size:${16 * look.text}px;--r:${look.round}px;--gap:${look.space}}`,
    `@media (prefers-color-scheme: light){${vars(palette(look.colors.light, from.light))}}`,
    `@media (prefers-color-scheme: dark){${vars(palette(look.colors.dark, from.dark))}}`,
    css ? contain(look.css) : '',
  ].join('\n'));
}

/** 화면 안의 부분(data-part)을 정한 순서로 놓고, 숨기기로 한 것을 숨긴다. */
export function arrange(root, screen, look) {
  const order = look.order[screen];
  if (!order) return;
  const parts = [...root.querySelectorAll('[data-part]')];
  for (const el of parts) if (look.hide.includes(`${screen}:${el.dataset.part}`)) el.hidden = true;
  const movable = parts.filter(el => order.includes(el.dataset.part));
  if (!movable.length) return;
  const home = movable[0].parentNode, mark = document.createComment('');
  movable[0].before(mark);
  movable.sort((a, b) => order.indexOf(a.dataset.part) - order.indexOf(b.dataset.part));
  for (const el of movable) home.insertBefore(el, mark);
  mark.remove();
}
