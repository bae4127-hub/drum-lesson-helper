// 휴대폰에 앱으로 설치하도록 안내한다. 아이폰, 안드로이드, 카카오톡 같은 앱 안의 브라우저가 서로 다르다.
import { h, icon, sheet } from './dom.js';

const UA = navigator.userAgent;
export const isAndroid = /Android/.test(UA);
const isApple = /iPhone|iPad|iPod/.test(UA) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isKakao = /KAKAOTALK/i.test(UA);
const isInApp = isKakao || /NAVER\(inapp|Instagram|FBAN|FBAV|Line\//i.test(UA);

let promptEvent = null, redraw = () => {};
addEventListener('beforeinstallprompt', e => { e.preventDefault(); promptEvent = e; redraw(); });
addEventListener('appinstalled', () => { promptEvent = null; redraw(); });

const installed = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;

function guide() {
  if (isInApp) return ['다른 브라우저로 열어 줘', [
    `지금은 다른 앱 안에서 열려 있어서 설치할 수 없어. ${isAndroid ? '크롬' : '사파리'}에서 열어 줘.`,
    '메뉴에서 "다른 브라우저로 열기"를 누르거나, 주소를 복사해서 붙여 넣으면 돼.']];
  if (isApple) return ['홈 화면에 설치', [
    '사파리에서 공유 버튼(네모에서 화살표가 나오는 모양)을 눌러. 안 보이면 점 세 개 버튼 안에 있어.',
    '"홈 화면에 추가"를 골라. 안 보이면 아래로 내리거나 더 보기를 눌러.',
    '오른쪽 위의 "추가"를 누르면 끝! 앞으로는 홈 화면의 레슨도우미로 열어.'],
    '사파리에서 쓴 기록은 설치한 앱으로 자동으로 옮겨지지 않아. 먼저 설치하고 시작하는 게 좋아.'];
  return ['앱으로 설치', [
    /SamsungBrowser/.test(UA) ? '삼성 인터넷 아래쪽의 줄 세 개 메뉴를 눌러.' : '크롬 오른쪽 위의 점 세 개 메뉴를 눌러.',
    '"앱 설치"나 "홈 화면에 추가"를 골라.',
    '"설치"를 누르면 끝! 앞으로는 홈 화면이나 앱 목록의 레슨도우미로 열어.']];
}

export function installCard(app) {
  redraw = () => { if (app.tab === 'today' && !document.querySelector('dialog[open]')) app.render(); };
  // https가 아닌 시험 주소에서 설치하면 나중에 기록이 이어지지 않으므로 권하지 않는다.
  if (installed() || !isSecureContext || !(promptEvent || isApple || isAndroid || isInApp)) return null;
  return h('button', { class: 'install', onclick: async () => {
    if (promptEvent) { const e = promptEvent; promptEvent = null; await e.prompt(); return redraw(); }
    const [title, steps, hint] = guide();
    sheet(title, close => [
      h('ol', { class: 'steps' }, steps.map(t => h('li', {}, t))),
      hint && h('p', { class: 'hint' }, hint),
      isKakao && h('a', { class: 'btn', href: `kakaotalk://web/openExternal?url=${encodeURIComponent(location.href)}` }, '다른 브라우저로 열기'),
      h('button', { class: 'btn primary', onclick: () => close() }, '알겠어')]);
  } }, icon('phone'), h('span', {}, h('b', {}, '휴대폰 앱으로 설치'), '홈 화면에서 바로 열고, 인터넷이 없어도 쓸 수 있어'));
}
