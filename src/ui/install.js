// 휴대폰에 앱으로 설치하도록 안내한다. 아이폰, 안드로이드, 카카오톡 같은 앱 안의 브라우저가 서로 다르다.
import { h, icon, sheet, line } from './dom.js';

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
  if (isInApp) return ['다른 브라우저 필요', [
    `다른 앱 안에서는 설치 불가. ${isAndroid ? '크롬' : '사파리'}에서 열기`,
    '메뉴의 "다른 브라우저로 열기", 또는 주소 복사 후 붙여 넣기']];
  if (isApple) return ['홈 화면에 설치', [
    '사파리의 공유 버튼(네모에서 화살표가 나오는 모양). 안 보이면 점 세 개 버튼 안',
    '"홈 화면에 추가" 선택. 안 보이면 아래로 내리기 또는 더 보기',
    '오른쪽 위의 "추가". 이후 실행은 홈 화면의 레슨도우미'],
    '사파리의 기록은 설치한 앱으로 자동 이전 불가. 설치 후 시작 권장'];
  return ['앱으로 설치', [
    /SamsungBrowser/.test(UA) ? '삼성 인터넷 아래쪽의 줄 세 개 메뉴' : '크롬 오른쪽 위의 점 세 개 메뉴',
    '"앱 설치" 또는 "홈 화면에 추가" 선택',
    '"설치". 이후 실행은 홈 화면이나 앱 목록의 레슨도우미']];
}

export function installLine(app) {
  redraw = () => { if (app.tab === 'today' && !document.querySelector('dialog[open]')) app.render(); };
  // https가 아닌 시험 주소에서 설치하면 나중에 기록이 이어지지 않으므로 권하지 않는다.
  if (installed() || !isSecureContext || !(promptEvent || isApple || isAndroid || isInApp)) return null;
  return line('휴대폰에 설치', '', async () => {
    if (promptEvent) { const e = promptEvent; promptEvent = null; await e.prompt(); return redraw(); }
    const [title, steps, hint] = guide();
    sheet(title, () => [
      h('ol', { class: 'steps' }, steps.map(t => h('li', {}, t))),
      hint && h('p', { class: 'sub' }, hint),
      isKakao && h('a', { class: 'btn', href: `kakaotalk://web/openExternal?url=${encodeURIComponent(location.href)}` }, '다른 브라우저로 열기')]);
  }, { lead: icon('phone', 22) });
}
