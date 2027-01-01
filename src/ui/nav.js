// 휴대폰의 뒤로 가기(안드로이드 버튼, 화면 밀기)가 앱 안에서 한 단계 위로 가게 한다.
// 처음 화면(오늘, 0) → 다른 탭(1) → 그 안쪽 화면(2 이상). 탭을 아무리 옮겨도 뒤로 한두 번이면 처음 화면으로 돌아온다.
const INNER = {
  today: { themes: 2, day: 2, log: 2, history: 3 },
  lessons: { new: 2, lesson: 2, done: 2 },
  metro: { tuner: 2 },
  learn: { list: 2, steps: 2, sight: 2, ear: 2, articles: 2, step: 3, group: 3, item: 4, article: 4,
    write: 2, 'write-how': 3, 'write-list': 3, dictation: 3, 'write-step': 4, 'write-edit': 5 },
  play: { store: 2 },
  drums: { setup: 2, gear: 2, gallery: 2 },
  omuel: { shop: 1, bank: 2, courier: 2, goods: 3, sale: 3, fresh: 3, arrange: 3, wanted: 3, story: 3, exhibit: 3, brand: 4, find: 4, item: 4, order: 4, cart: 5, unbox: 5 },
};
/** 그 화면의 깊이. 악기점은 상품에서 상품으로 이어지므로 화면이 제 깊이(deep)를 들고 다닌다. */
export const depthOf = (tab, page) => page?.deep ?? INNER[tab]?.[page?.name];
const depthFrom = root => ({ tab, page }) => depthOf(tab, page) ?? (tab === root ? 0 : 1);

export function createNav(show, root) {
  const depth = depthFrom(root);
  const stack = [{ tab: root, page: null }];
  let pos = 0, ops = Promise.resolve(), landed = null;
  history.scrollRestoration = 'manual';
  history.replaceState({ pos: 0 }, '');

  const jump = n => new Promise(ok => { landed = ok; history.go(n); setTimeout(() => { if (landed === ok) landed = null; ok(); }, 800); });
  addEventListener('popstate', e => {
    if (landed) { const ok = landed; landed = null; return ok(); }
    const to = e.state?.pos ?? 0;
    const open = [...document.querySelectorAll('dialog[open]')].at(-1);
    if (open && to < pos) { // 창이 떠 있으면 화면은 그대로 두고 창만 닫는다
      ops = ops.then(() => jump(pos - to));
      return open.close();
    }
    if (to >= stack.length) { ops = ops.then(() => jump(stack.length - 1 - to)); return; } // 이미 끝난 화면으로 '앞으로' 간 경우
    pos = to;
    show(stack[to], stack[to].y);
  });

  const track = view => {
    const from = pos, d = depth(view);
    stack[from].y = scrollY; // 돌아왔을 때 보던 자리를 그대로 보여 준다
    const found = stack.slice(0, from + 1).findIndex(v => depth(v) >= d);
    pos = found < 0 ? from + 1 : found;
    stack.splice(pos, Infinity, view);
    const to = pos;
    if (to > from) ops = ops.then(() => history.pushState({ pos: to }, ''));
    else if (to < from) ops = ops.then(() => jump(to - from));
  };
  return { track, back() { if (pos > 0) history.back(); else show(stack[0]); } };
}
