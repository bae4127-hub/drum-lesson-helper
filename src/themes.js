// 앱의 색. 테마마다 밝은 화면과 어두운 화면의 값을 함께 둔다. 글자와 바탕의 밝기 차이는 test/themes.test.js가 지킨다.
const KEYS = ['bg', 'surface', 'sunk', 'ink', 'muted', 'line', 'accent', 'on-accent', 'hero', 'on-hero', 'hero-sub', 'gold', 'on-gold', 'red', 'idle', 'status', 'beat', 'on-beat']; // status는 아이폰의 흰 시계 뒤, beat는 늘 어두운 곳(액정, 무대)의 강조색
const t = (id, name, group, price, light, dark, more) => ({ id, name, group, price, light: pack(light), dark: pack(dark), ...more });
const pack = text => Object.fromEntries(text.trim().split(/\s+/).map((c, i) => [KEYS[i], `#${c}`]));

export const GROUPS = [['base', ''], ['fine', '고급'], ['casual', '캐주얼'], ['old', '전에 산 색']];
const OLD_LIGHT = (accent, hero = accent) => `eceef6 ffffff d6daea 13173a 535a7c c6cbdf ${accent} ffffff ${hero} ffffff e6e9fb ffc220 2a1e00 c0202c 979ebd ${hero} ffc220 2a1e00`;
const OLD_DARK = (accent, hero) => `0c0f24 1a1e3c 2b3058 f0f2ff a8aed0 343a64 ${accent} 0b1030 ${hero} ffffff e6e9fb ffc220 2a1e00 ff7d85 6a7199 ${hero} ffc220 2a1e00`;
const old = (id, name, a, b, c) => t(id, name, 'old', 0, OLD_LIGHT(a), OLD_DARK(b, c), { old: true });

export const THEMES = [
  t('denim', '오래 입은 청바지', 'base', 0, 'ebeff4 fafbfd d6dde5 1c2229 545c65 cbd2d9 38557b fafcfe 475e7b fafcfe dde6ee e5b37e 352211 af2b25 9099a4 475e7b dfb17f 141d2a',
    '161c25 1f2732 2e3744 e9edf3 aab4c1 353f4d a2c1e2 0f1926 283a51 eff4fa bfccdb dfb17f 141d2a f59690 667384 283a51 dfb17f 141d2a'),
  t('pine', '깊은 솔숲', 'fine', 17000, 'e5ebe6 f9fcfa d4e0d7 1a251d 515f55 c9d4cc 244f3d f5faf6 1a3a2d f2f5eb c0cfc2 dbc687 2b270e af2b25 8d9d92 1a3a2d d7c388 10211a',
    '0f1a15 17251f 26362f e8efeb a7b7b0 2d3e36 a3c8b3 0a1c15 143227 eff2e7 b6c6b9 d7c388 10211a f59690 61786d 143227 d7c388 10211a'),
  t('curtain', '극장 커튼', 'fine', 18000, 'f1e9ea fdfafb e5d9da 291f20 645759 d9cecf 722834 fef9f8 541c24 fdf0ee e7c9c6 f2c1ae 451e1f b43914 a49496 541c24 f1c2ad 28171b',
    '1f1316 2b1d20 3d2c30 f3eaec c0adb1 463437 e4b2b3 241216 4c1b23 fbecea ddbfbc f1c2ad 28171b fe8e6b 836a6f 4c1b23 f1c2ad 28171b'),
  t('cocoa', '겨울 코코아', 'fine', 16000, 'e2edf3 f8fcfe cee0ea 2e201a 68544c c3d4dd 684233 f6fbfd 492f25 ecf5fa d8cbc1 b0d8ec 37231a af2b25 849caa 492f25 b0d8ec 261a13',
    '201713 2c211c 3e312a f1ebe8 bdafa9 463832 accdde 22150e 442c22 e8f2f7 cec1b8 b0d8ec 261a13 f59690 806d64 442c22 b0d8ec 261a13'),
  t('brass', '먹과 놋쇠', 'fine', 19000, 'e2e1de f4f3f1 d1cfca 23211d 615f5a c2c1bc 2f2e2a f5f3ef 262522 f2f0ea bdbab3 d1af6b 282110 af2b25 9a9892 262522 d4b36f 1e1d1a',
    '141412 1f1e1c 2f2e2b ededeb b4b2af 363532 d4d1c8 191815 292824 f1eee7 bab7b0 d4b36f 1e1d1a f59690 73716d 292824 d4b36f 1e1d1a'),
  t('butter', '버터 한 조각', 'casual', 6000, 'eef1f2 fafbfc d7dde1 1d2226 555c60 ccd2d5 384b56 fbfaf6 f1e5b3 212d35 405059 9e5f23 fefcf3 af2b25 929a9f 475b68 e7ae6e 171e23',
    '22272b 2c3337 3c4448 eaedef acb4b9 444c51 e4d8a3 121a1e 3e484e f6eabb ded8be e7ae6e 171e23 f59690 69737a 3e484e e7ae6e 171e23'),
  t('matcha', '딸기 말차', 'casual', 8000, 'f3f5ec fbfbf9 dbded1 212317 595d4e d0d3c6 445330 f9fbf2 c7d4ac 212a17 3b4730 a64e64 fefbfb af2b25 969b89 5c6948 e8a5b3 1b1f12',
    '1f2219 2a2d22 3a3e31 eceee8 b0b5a8 414638 c1ce9f 161a0d 3b442a edf1df cad2b8 e8a5b3 1b1f12 f59690 6f7463 3b442a e8a5b3 1b1f12'),
  t('lilac', '라일락 골목', 'casual', 9000, 'f3f0f6 fcfbfd dfdae3 242028 5d5863 d3cfd8 503a61 fbf9fd d3c8e4 2f233a 4e415d 735e9e fdfbff af2b25 9b95a2 6a5c7c e5e1ab 201a26',
    '25212a 302b36 413b48 eeebf1 b6b0bd 494351 d1c4e3 1b1522 483f54 f2eef9 d4cddf e5e1ab 201a26 f59690 766d7f 483f54 e5e1ab 201a26'),
  t('sea', '노을 진 바다', 'casual', 8000, 'ebf4f4 f8fcfc cfe0e0 152525 4b5f5f c4d5d5 24595d f4fcfc 2a5a5c f6fbfc ccdfe0 f8bba0 402218 af2b25 869e9e 2a5a5c f3b397 0b2123',
    '132224 1c2e2f 2a3f41 e6eff0 a3b7b9 314749 9dcfd1 051c1f 214548 e9f4f5 bcd3d4 f3b397 0b2123 f59690 5c777a 214548 f3b397 0b2123'),
  t('peach', '복숭아밭', 'casual', 7000, 'f7f2f1 fcfafa e3dad9 1a2722 4c5c56 d7cfce 2a5045 fef9f7 e8cac3 192e27 3a534a 40765d f8fdf9 af2b25 a19595 2a5045 a7d4b9 251919',
    '2b2323 382d2d 4a3d3d f1ebeb bcafaf 534545 f0c6bc 211415 5d3e40 ffe9e3 ead1ca a7d4b9 251919 f59690 7e6d6d 5d3e40 a7d4b9 251919'),
  // v6까지 드럼 색으로 산 것
  old('maple', '메이플', '94480c', 'ffa964', '6f3508'), old('oyster', '오이스터', '0c6478', '6fd3e4', '094c5b'),
  old('ruby', '루비', 'ae1230', 'ff93a3', '860e25'), old('gold', '골드', '765300', 'ffd36b', '5b4000'),
];
export const themeOf = id => THEMES.find(x => x.id === id) ?? THEMES[0];

const dark = () => matchMedia('(prefers-color-scheme: dark)').matches;
export const colorsOf = theme => (dark() ? theme.dark : theme.light);
let shown = '';
export function paintTheme(id) {
  const c = colorsOf(themeOf(id)), root = document.documentElement, key = JSON.stringify(c);
  if (key === shown) return;
  for (const [k, v] of Object.entries(c)) root.style.setProperty(`--${k}`, v);
  document.querySelector('meta[name=theme-color]').content = c.status;
  if (shown) root.classList.add('painted'); // 처음 켤 때는 바로, 그다음부터는 서서히
  shown = key;
}
