// 전시장의 빛. 조명마다 따로 구운 빛(art/gallery.py)을 켜진 만큼 더하고, 악기에는 그 조명이 비치는 방을 두르고, 그림자는 놓인 자리대로 새로 드리운다.
import { T, Kit } from '../models.js';
import { RUG } from '../gallery.js';

const { PI, sin, cos, tan, min, max, hypot } = Math, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), mix = (a, b, t) => a + (b - a) * t, rgb = (r, g, b) => new T.Color().setRGB(r, g, b);
const ROOM = { side: 4, back: -1.75, front: 3.9, far: 9.5, high: 3.6 }, IDS = ['arc', 'globe', 'picture', 'night'];
export const GLOBE = { x: -1.06, y: 1.30, z: -1.02, r: .165 }, DOME = { x: .42, y: 1.98, z: .22, r: .165, h: .15 }, PICTURE = { x: -.42, y: 2.40, z: ROOM.back + .185, l: .74 };
const DISC = { x: -.42, y: 1.70, r: .48 }, FOOT = { x: 1.12, z: -1.12 }, WINDOW = { y: 1.72, z: 2.30, w: 1.9, h: 2.9 }, MOON = V(4.2, -1.6, -2.9).normalize();
const PATCH = { wall: [0, .54, 1, 1], floor: [0, 0, .56, .54], rug: [.56, .20, 1, .54], disc: [.56, 0, .76, .20], left: [.76, 0, .88, .20], right: [.88, 0, 1, .20] }; // 구운 그림 안의 자리. art/gallery.py와 같다
const into = (name, u, v) => { const [a, b, c, d] = PATCH[name], m = 2.5 / 1024; return [a + m + (c - a - 2 * m) * u, b + m + (d - b - 2 * m) * v]; };

// ── 그림자: 조명마다 그 자리에서 본 깊이를 적고(lampDeep), 바닥과 벽에 닿는 그림자는 한 장(shade)에 미리 풀어 둔다 ──
/** 아치 조명이 바닥에 떨구는 둥근 빛 웅덩이 */
const POOL = `float pool(vec3 p) { float r = length(p.xz - vec2(${DOME.x}, ${DOME.z} + (2. - p.y) * .08)) / max(.2, (2.05 - p.y) * .66); return mix(.16, 1.9, smoothstep(1.3, .35, r)); }`;
const SPAN = 4.6, TALL = 2.3, DEEP = `
uniform mat4 lampView[4]; uniform vec2 lampLens[4]; uniform highp sampler2D lampDeep;
vec3 seen(int i, vec3 p) { vec3 q = (lampView[i] * vec4(p, 1.)).xyz; float d = -q.z; return vec3(.5 + .5 * lampLens[i].x * q.xy / (lampLens[i].y > .5 ? max(d, .05) : 1.), d); }
float deep(int i, vec2 uv) { vec2 at = vec2(i == 1 || i == 3 ? .5 : 0., i > 1 ? .5 : 0.); float v = textureLod(lampDeep, at + clamp(uv, .002, .998) * .5, 0.).r; return v == 0. ? 99. : 4. - v; }
${POOL}
float grain(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }`;
const SHADE = `
uniform float on[4]; uniform vec2 size[4]; uniform int taps; varying vec2 u;
${DEEP}
float veil(int i, vec3 p) {
  vec3 s = seen(i, p); if (min(min(s.x, s.y), min(1. - s.x, 1. - s.y)) < 0.) return 1.;
  bool wide = lampLens[i].y > .5; float turn = grain(gl_FragCoord.xy) * 6.2832, near = 0., n = 0., f = .5 * lampLens[i].x; vec2 reach = f * size[i] * (wide ? 1. / .35 - 1. / s.z : 2.2);
  for (int k = 0; k < 16; k ++) { float r = sqrt((float(k) + .5) / 16.), a = float(k) * 2.39996 + turn, d = deep(i, s.xy + r * vec2(cos(a), sin(a)) * reach); if (d < s.z - .014) { near += d; n += 1.; } }
  if (n < .5) return 1.; near /= n; reach = f * size[i] * (wide ? 1. / near - 1. / s.z : s.z - near) + .0012; float lit = 0.;
  for (int k = 0; k < taps; k ++) { float r = sqrt((float(k) + .5) / float(taps)), a = float(k) * 2.39996 + turn; lit += step(s.z - .014, deep(i, s.xy + r * vec2(cos(a), sin(a)) * reach)); }
  return lit / float(taps);
}
void main() {
  bool low = u.y < 2. / 3.; vec3 p = low ? vec3((u.x - .5) * ${SPAN.toFixed(1)}, .012, ${ROOM.back} + u.y * 1.5 * ${SPAN.toFixed(1)}) : vec3((u.x - .5) * ${SPAN.toFixed(1)}, (u.y * 3. - 2.) * ${TALL.toFixed(1)}, ${ROOM.back} + .01);
  vec4 s = vec4(1.); for (int i = 0; i < 4; i ++) if (on[i] > 0.) s[i] = veil(i, p); gl_FragColor = s;
}`;
const FULL = 'varying vec2 u; void main() { u = uv; gl_Position = vec4(position.xy, 0., 1.); }';

// ── 방의 겉면: 구운 빛 + 그림자 + 무늬 ────────────────
const SHELL_V = 'attribute vec2 uv1; varying vec2 vA, vB; varying vec3 vP, vN; void main() { vA = uv; vB = uv1; vP = position; vN = normal; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }';
const SHELL_F = `
varying vec2 vA, vB; varying vec3 vP, vN;
uniform sampler2D map, tone, direct, bounce, shade; uniform vec3 lampC[4], lampB[4], lampG[3], tint; uniform float expo; ${POOL}
vec4 cover(vec3 p) {
  float x = p.x / ${SPAN.toFixed(1)} + .5; vec2 e; vec2 uv;
  if (p.z < ${ROOM.back} + .06 && p.y > .02) { uv = vec2(x, max((p.y / ${TALL.toFixed(1)} + 2.) / 3., 512.5 / 768.)); e = vec2(min(x, 1. - x), 1. - p.y / ${TALL.toFixed(1)}); }
  else { float z = (p.z - (${ROOM.back})) / ${SPAN.toFixed(1)}; uv = vec2(x, min(z / 1.5, 511.5 / 768.)); e = vec2(min(x, 1. - x), min(1. - z, 1.)); }
  float k = smoothstep(0., .08, min(e.x, e.y)); return mix(vec4(1.), texture2D(shade, uv), k);
}
vec3 baked(vec2 uv, vec4 s, float lod) {
  vec4 d = textureLod(direct, uv, lod); d *= d * s; d.x *= pool(vP); vec3 c = lampC[0] * d.x + lampC[1] * d.y + lampC[2] * d.z + lampC[3] * d.w;
  for (int i = 0; i < 4; i ++) { vec3 b = texture2D(bounce, (uv + vec2(i == 1 || i == 3 ? 1. : 0., i > 1 ? 1. : 0.)) * .5).rgb; c += b * b * lampB[i]; } return c;
}
float ball(vec3 p, vec3 r, vec3 c, float size, float rough) { vec3 q = c - p; float t = dot(q, r); if (t < 0.) return 0.; float w = size + rough * t; float d = length(q - r * t); return size * size / (w * w) * smoothstep(w * 1.25, w * .55, d); }
void main() {
  vec3 v = normalize(cameraPosition - vP), n = normalize(vN), c; vec4 s = cover(vP);
#if KIND == 0 // 마루: 반쯤 광이 나는 참나무. 뒷벽의 빛과 조명이 흐리게 비치고, 발치로 올수록 옅어진다
  vec3 wood = texture2D(map, vA).rgb; float nv = max(v.y, .02), f = .035 + .65 * pow(1. - nv, 5.), gloss = f * (.55 + 1.6 * wood.g) * (1. - .92 * smoothstep(1.05, 1.9, vP.z)); vec3 r = reflect(-v, vec3(0., 1., 0.)); c = wood * baked(vB, s, 0.);
  float t = (${ROOM.back} - vP.z) / min(r.z, -.01); vec3 h = vP + r * t; vec2 m = vec2(${into('wall', 0, 0)[0]}, ${into('wall', 0, 0)[1]}), w = vec2(${into('wall', 1, 1)[0] - into('wall', 0, 0)[0]}, ${into('wall', 1, 1)[1] - into('wall', 0, 0)[1]});
  c += gloss * .55 * baked(m + w * clamp(vec2(h.x / 8. + .5, h.y / ${ROOM.high}), 0., 1.), vec4(1.), clamp(1.5 + t * 2., 1.5, 5.));
  c += gloss * .45 * (lampG[1] * ball(vP, r, vec3(${GLOBE.x}, ${GLOBE.y}, ${GLOBE.z}), ${GLOBE.r}, .10) + lampG[0] * .6 * ball(vP, r, vec3(${DOME.x}, ${DOME.y}, ${DOME.z}), ${DOME.r}, .10) + lampG[2] * .5 * ball(vP, r, vec3(${PICTURE.x}, ${PICTURE.y}, ${PICTURE.z}), .06, .12));
#elif KIND == 1 // 회벽
  c = texture2D(map, vA).rgb * tint * baked(vB, s, 0.);
  if (vP.x < -3.99) { vec2 q = vec2((vP.z - ${WINDOW.z}) / ${WINDOW.w} + .5, (vP.y - ${WINDOW.y}) / ${WINDOW.h} + .5); if (min(min(q.x, q.y), min(1. - q.x, 1. - q.y)) > 0.) { vec2 g = abs(fract(q * vec2(3., 5.) + .5) - .5) * vec2(${WINDOW.w} / 3., ${WINDOW.h} / 5.); c = min(g.x, g.y) < .025 ? vec3(.004, .004, .005) : vec3(.055, .085, .17) * (.7 + .5 * q.y); } }
#elif KIND == 2 // 카펫: 한 올마다 조금씩 다르고, 비스듬히 보면 털끝이 밝다
  vec2 k = vA * vec2(768., 568.), j = fract(k) - .5; float fine = clamp(1.6 - 1.4 * max(fwidth(k.x), fwidth(k.y)), 0., 1.), nv = max(dot(v, n), 0.), own = fract(sin(dot(floor(k), vec2(12.9898, 78.233))) * 43758.5453);
  vec3 wool = texture2D(map, vec2(vA.x * 2. - 1., 2. - vA.y * 2.)).rgb * texture2D(tone, vA).rgb * 2.; wool *= 1. + fine * (.10 * (own - .5) - 1.1 * dot(j, j) + .16); wool += wool * .55 * pow(1. - nv, 3.);
  c = wool * baked(vB, s, 0.);
#else // 카펫 끝의 술
  float k = vA.y * 300., id = floor(k), x = fract(k) - .5, h = fract(sin(id * 91.7) * 4375.5), t = vA.x; x += (h - .5) * .5 * t + sin(t * 5. + h * 40.) * .16 * t; float w = .34 - .12 * t, aa = clamp(fwidth(k), .02, 1.);
  float a = mix(1. - smoothstep(w - aa * .6, w + aa * .6, abs(x)), w * 1.7, clamp(aa * 1.3 - .35, 0., 1.)) * step(t, .82 + h * .18); if (a < .02) discard;
  c = vec3(.50, .44, .34) * (.62 + .5 * h) * (1. - .55 * x * x * 4. * (1. - aa)) * baked(vB, s, 0.);
#endif
  gl_FragColor = vec4(c * expo, 1.);
#if KIND == 3
  gl_FragColor.a = a;
#endif
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor.rgb += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5) / 255.;
}`;

// ── 악기와 조명의 겉면: 쓰던 재질에 전시장의 빛만 갈아 끼운다 ──
const WEAR_P = `
varying vec3 vWorldG; uniform samplerCube lampRoom[4]; uniform vec3 lampE[4], lampI[4], lampSH[9], lampF; uniform vec4 lampAt[4]; uniform float expo, roomLod, wallGain; uniform vec4 lampOn;
${DEEP}
const vec3 SOFT = vec3(-1.3, 2.1, 2.3); // 앞쪽 천장에서 돌아오는 부드러운 빛. 앞을 보는 헤드와 옻칠이 결을 잃지 않게
vec3 softBox(vec3 dir, float metal) { vec3 d = normalize(SOFT - vWorldG); float k = dot(dir, d); return lampF * mix(7., .7, metal) * (smoothstep(.90, .985, k) + .35 * smoothstep(.55, .95, k)); }
vec3 roomSeen(vec3 dir, float rough, float metal) { // 비치는 것은 방의 벽까지 뻗어 본 자리
  vec3 lo = vec3(-4., 0., ${ROOM.back}), hi = vec3(4., ${ROOM.high}, ${ROOM.far}), t = max((hi - vWorldG) / dir, (lo - vWorldG) / dir), q = vWorldG + dir * min(min(t.x, t.y), t.z) - vec3(0., .70, .05), c = vec3(0.); q = mix(q, dir * length(q), rough * rough); float lod = roomLod * rough * (2. - rough);
  if (lampOn.x > 0.) c += lampE[0] * textureLod(lampRoom[0], q, lod).rgb; if (lampOn.y > 0.) c += lampE[1] * textureLod(lampRoom[1], q, lod).rgb; if (lampOn.z > 0.) c += lampE[2] * textureLod(lampRoom[2], q, lod).rgb; c += lampE[3] * textureLod(lampRoom[3], q, lod).rgb;
  float l = dot(c, vec3(.3, .6, .1)); return c * mix(mix(1., wallGain, metal), 1., smoothstep(.12, 1.6, l)); // 어두운 벽도 금속에는 결이 보일 만큼. 옻칠에 더하면 색이 바랜다
}
float uncover(int i, vec3 p, vec3 n) { vec3 s = seen(i, p + n * .012); if (min(min(s.x, s.y), min(1. - s.x, 1. - s.y)) < 0.) return 1.; float a = grain(gl_FragCoord.xy) * 6.2832, lit = 0., r = i == 1 ? .020 : .006; for (int k = 0; k < VEIL; k ++) { float q = sqrt((float(k) + .5) / float(VEIL)), b = float(k) * 2.39996 + a; lit += step(s.z - .02, deep(i, s.xy + q * r * vec2(cos(b), sin(b)))); } return lit / float(VEIL); }
float panes(vec3 p) { float t = (p.x + 4.) / ${MOON.x.toFixed(5)}; vec2 q = vec2(p.z - ${MOON.z.toFixed(5)} * t - ${WINDOW.z}, p.y - ${MOON.y.toFixed(5)} * t - ${WINDOW.y}) / vec2(${WINDOW.w}, ${WINDOW.h}) + .5, w = vec2(.016, .011); vec2 e = smoothstep(-w, w, min(q, 1. - q)), g = abs(fract(q * vec2(3., 5.) + .5) - .5); g = smoothstep(vec2(.02, .02), vec2(.075, .07), g); return e.x * e.y * g.x * g.y; }`;
const WEAR_L = `
#include <lights_fragment_begin>
{
  vec3 nW = transformNormalByInverseViewMatrix(geometryNormal, viewMatrix); material.multiScatteringCompensation = vec3(1.);
  for (int i = 0; i < 4; i ++) {
    if (lampOn[i] <= 0.) continue; vec3 d = i == 3 ? -vec3(${MOON.x.toFixed(5)}, ${MOON.y.toFixed(5)}, ${MOON.z.toFixed(5)}) : lampAt[i].xyz - vWorldG; float far = length(d); d /= far; float e = i == 3 ? panes(vWorldG) : 1. / (far * far + (i == 0 ? 1.5 : i == 1 ? .3 : 0.));
    if (i == 0) e *= smoothstep(0., 1., (d.y - .5878) / .2267) * pool(vWorldG); if (i == 2) e *= 1.07 * clamp((dot(-d, vec3(0., -.9409, -.3387)) - .4) / .5, 0., 1.);
    if (e * dot(nW, d) <= .0002) continue; directLight.color = lampI[i] * e * uncover(i, vWorldG, nW); directLight.direction = normalize((viewMatrix * vec4(d, 0.)).xyz); directLight.visible = true;
    RE_Direct(directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
  }
  #ifndef USE_ANISOTROPY // 매끈한 면의 반짝임은 비친 방에 이미 들어 있다
    reflectedLight.directSpecular = vec3(0.);
  #endif
  #ifdef USE_CLEARCOAT
    clearcoatSpecularDirect = vec3(0.);
  #endif
}`;
const WEAR_M = `
#include <lights_fragment_maps>
{
  vec3 q = transformNormalByInverseViewMatrix(geometryNormal, viewMatrix), a = geometryNormal;
  irradiance += PI * max(vec3(0.), .282095 * lampSH[0] + .488603 * (q.y * lampSH[1] + q.z * lampSH[2] + q.x * lampSH[3]) + 1.092548 * (q.x * q.y * lampSH[4] + q.y * q.z * lampSH[5] + q.x * q.z * lampSH[7]) + .315392 * (3. * q.z * q.z - 1.) * lampSH[6] + .546274 * (q.x * q.x - q.y * q.y) * lampSH[8]);
  vec3 fill = SOFT - vWorldG; float away = dot(fill, fill), wrap = dot(q, fill) / sqrt(away) * .72 + .28; if (wrap > 0.) irradiance += PI * lampF * wrap * 8. / (away + .6);
  #ifdef USE_ANISOTROPY
    vec3 b = normalize(cross(cross(material.anisotropyB, geometryViewDir), material.anisotropyB)); a = normalize(mix(b, geometryNormal, pow2(pow2(1. - material.anisotropy * (1. - material.roughness)))));
  #endif
  vec3 back = transformDirectionByInverseViewMatrix(normalize(mix(reflect(-geometryViewDir, a), a, pow4(material.roughness))), viewMatrix); radiance += roomSeen(back, material.roughness, metalnessFactor) + softBox(back, metalnessFactor);
  #ifdef USE_CLEARCOAT
    vec3 coat = transformDirectionByInverseViewMatrix(reflect(-geometryViewDir, geometryClearcoatNormal), viewMatrix); clearcoatRadiance += roomSeen(coat, material.clearcoatRoughness, 0.) + softBox(coat, 0.);
  #endif
}`;

const glowV = 'uniform float size; varying vec2 u; void main() { u = position.xy; vec4 p = viewMatrix * vec4(modelMatrix[3].xyz, 1.); p.xy += position.xy * size; gl_Position = projectionMatrix * p; }';
/** 그림은 화면을 멈추지 않는 곳에서 풀어 온다. 그럴 수 없는 브라우저에서는 늘 하던 대로 */
const unpack = async name => { const r = await fetch(name); if (!r.ok) throw new Error(name); const t = new T.Texture(await createImageBitmap(await r.blob(), { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' })); t.flipY = false; t.needsUpdate = true; t.addEventListener('dispose', () => t.image.close?.()); return t; };
const picture = async (name, { tile = null, raw = false } = {}) => {
  const t = await unpack(name).catch(() => new Promise((ok, no) => new T.TextureLoader().load(name, ok, undefined, () => no(new Error(name)))));
  t.colorSpace = raw ? T.NoColorSpace : T.SRGBColorSpace; if (tile) { t.wrapS = t.wrapT = tile; t.anisotropy = 8; } else { t.generateMipmaps = false; t.minFilter = T.LinearFilter; } return t;
};
/** 켜진 정도 0~1이 내는 밝기와 색. 필라멘트처럼 어두울수록 붉다. */
const ember = t => { const l = t <= 0 ? 0 : t ** 1.9; return [l, l * t ** .28, l * t ** .75]; };

/** 방 하나. 그림과 빛을 불러와 짓고 나면 onready. first: 먼저 켜 둘 조명 */
export function hall(gl) {
  const own = [], mine = x => (own.push(x), x), root = new T.Group(), blank = null;
  const U = { expo: { value: 1 }, lampC: { value: IDS.map(() => rgb(0, 0, 0)) }, lampB: { value: IDS.map(() => rgb(0, 0, 0)) }, lampE: { value: IDS.map(() => rgb(0, 0, 0)) }, lampI: { value: IDS.map(() => rgb(0, 0, 0)) }, lampG: { value: [0, 1, 2].map(() => rgb(0, 0, 0)) }, lampF: { value: rgb(0, 0, 0) }, lampSH: { value: Array.from({ length: 9 }, () => V()) }, lampOn: { value: new T.Vector4(0, 0, 0, 1) },
    lampAt: { value: [new T.Vector4(DOME.x, DOME.y + .055, DOME.z), new T.Vector4(GLOBE.x, GLOBE.y, GLOBE.z), new T.Vector4(PICTURE.x, PICTURE.y - .004, PICTURE.z - .002), new T.Vector4()] }, lampRoom: { value: [blank, blank, blank, blank] }, roomLod: { value: 4 }, wallGain: { value: 2.6 }, lampView: { value: [] }, lampLens: { value: [] }, lampDeep: { value: null } };
  const S = { direct: { value: null }, bounce: { value: null }, shade: { value: null } }, level = [0, 0, 0, 1]; let light = null;

  // 조명 값은 모든 재질이 함께 쓴다. 그대로면 셰이더마다 한 번만 보낸다: 재질 여든 개가 장마다 되풀이하면 느린 기기가 버겁다. 그림(sampler)은 늘 다시 물려야 한다
  const shared = Object.entries(U).filter(([k]) => k !== 'lampRoom' && k !== 'lampDeep').map(([, u]) => u); let told = new WeakSet(), send = true;
  const say = on => { if (send !== on) { send = on; for (const u of shared) u.needsUpdate = on; } }, tell = m => { const p = gl.properties.get(m).currentProgram, old = Boolean(p) && told.has(p); if (p) told.add(p); say(!old); };

  // ── 그림자를 드리우는 단순한 모양들: 원통과 심벌 ──
  const eye = (from, to, fov, up = V(0, 1, 0)) => { const c = fov ? new T.PerspectiveCamera(fov, 1, .06, 6) : new T.OrthographicCamera(-1.75, 1.75, 1.75, -1.75, .1, 8); c.up.copy(up); c.position.copy(from); c.lookAt(to); c.updateMatrixWorld(true); return c; };
  const at = i => { const { x, y, z } = U.lampAt.value[i]; return V(x, y, z); }, eyes = [eye(at(0), V(DOME.x, 0, DOME.z), 112, V(0, 0, -1)), eye(at(1), V(.34, .45, .30), 116), eye(at(2), V(PICTURE.x, .4, -.1), 96), eye(V(0, .75, 0).addScaledVector(MOON, -2), V(0, .75, 0), 0)];
  U.lampView.value = eyes.map(c => c.matrixWorldInverse); U.lampLens.value = [112, 116, 96, 0].map(f => (f ? new T.Vector2(1 / tan(f * PI / 360), 1) : new T.Vector2(1 / 1.75, 0)));
  const deep = mine(new T.WebGLRenderTarget(1024, 1024, { type: T.HalfFloatType, format: T.RedFormat, minFilter: T.NearestFilter, magFilter: T.NearestFilter })), shade = mine(new T.WebGLRenderTarget(512, 768, { depthBuffer: false })); U.lampDeep.value = deep.texture; S.shade.value = shade.texture;
  const ink = mine(new T.ShaderMaterial({ side: T.DoubleSide, vertexShader: 'varying float d; void main() { vec4 p = viewMatrix * instanceMatrix * vec4(position, 1.); d = -p.z; gl_Position = projectionMatrix * p; }', fragmentShader: 'varying float d; void main() { gl_FragColor = vec4(4. - d, 0., 0., 1.); }' }));
  const dish = mine(new T.LatheGeometry([[.004, .115], [.10, .10], [.17, .06], [.21, 0], [.6, -.02], [1, -.075]].map(([a, b]) => new T.Vector2(a, b)), 36)), rod = mine(new T.CylinderGeometry(1, 1, 1, 32));
  const dark = new T.Scene(), casts = [rod, dish].map(g => { const m = mine(new T.InstancedMesh(g, ink, 640)); m.count = 0; m.frustumCulled = false; dark.add(m); return m; });
  const quad = mine(new T.PlaneGeometry(2, 2)), flat = new T.Scene(), sheet = new T.Mesh(quad), cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); sheet.frustumCulled = false; flat.add(sheet);
  /** 쓰기 전에 셰이더를 미리 맡겨 둔다: 그림이 오는 동안 만들어진다 */
  const ahead = (...list) => { gl.setRenderTarget(shade); for (const m of list) { sheet.material = m; gl.compile(flat, cam); } gl.setRenderTarget(null); gl.getContext().flush(); };
  const full = (material, target) => { sheet.material = material; gl.setRenderTarget(target); gl.render(flat, cam); gl.setRenderTarget(null); };
  const caster = mine(new T.ShaderMaterial({ vertexShader: FULL, fragmentShader: SHADE, depthTest: false, depthWrite: false, uniforms: { lampView: U.lampView, lampLens: U.lampLens, lampDeep: U.lampDeep, on: { value: [0, 0, 0, 1] }, size: { value: [new T.Vector2(.05, .05), new T.Vector2(.158, .158), new T.Vector2(.36, .012), new T.Vector2(.009, .009)] }, taps: { value: 32 } } }));
  /** list: [{ dish: 심벌인가, m: Matrix4 }]. quick: 끄는 동안은 거칠게 */
  function shadows(list, quick = false) {
    const n = [0, 0]; for (const { dish: d, m } of list) { const k = d ? 1 : 0; if (n[k] < 640) casts[k].setMatrixAt(n[k]++, m); } casts.forEach((c, k) => { c.count = n[k]; c.instanceMatrix.needsUpdate = true; });
    const { autoClear } = gl; gl.autoClear = false; deep.scissorTest = false; deep.viewport.set(0, 0, 1024, 1024); gl.setRenderTarget(deep); gl.clear();
    for (let i = 0; i < 4; i++) if (level[i] > 0 || goal[i] > 0) { deep.viewport.set(i % 2 * 512, (i >> 1) * 512, 512, 512); gl.setRenderTarget(deep); gl.render(dark, eyes[i]); }
    gl.autoClear = autoClear; caster.uniforms.on.value = level.map((l, i) => (l > 0 || goal[i] > 0 ? 1 : 0)); caster.uniforms.taps.value = quick ? 12 : 40; full(caster, shade);
  }

  // ── 재질 갈아 끼우기 ──
  const worn = new Map(), key = 'gallery';
  function wear(m) {
    if (!m.isMeshStandardMaterial) return m; if (worn.has(m)) return worn.get(m); const { userData } = m; m.userData = {}; const c = mine(m.clone()), was = m.onBeforeCompile, wasKey = m.customProgramCacheKey(); m.userData = c.userData = userData; c.envMap = null; c.defines = { ...c.defines, VEIL: m.smooth ? 24 : 8 }; // userData에는 그림이 들어 있어 베끼면 느리다
    c.onBeforeCompile = (sh, r) => {
      was.call(c, sh, r); Object.assign(sh.uniforms, U);
      sh.vertexShader = `varying vec3 vWorldG;\n${sh.vertexShader}`.replace('#include <project_vertex>', '#include <project_vertex>\nvec4 atG = vec4(transformed, 1.);\n#ifdef USE_INSTANCING\natG = instanceMatrix * atG;\n#endif\nvWorldG = (modelMatrix * atG).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>\n${WEAR_P}`).replace('#include <lights_fragment_begin>', WEAR_L).replace('#include <lights_fragment_maps>', WEAR_M)
        .replace('#include <opaque_fragment>', 'outgoingLight = (outgoingLight - totalEmissiveRadiance) * expo + totalEmissiveRadiance * mix(.34, 1., pow(saturate(dot(normal, geometryViewDir)), .9));\n#include <opaque_fragment>');
    };
    const before = m.onBeforeRender; c.onBeforeRender = (...a) => { before.apply(c, a); tell(c); };
    c.customProgramCacheKey = () => key + wasKey; worn.set(m, c); return c;
  }
  const dress = o => { o.traverse(x => { if (x.isMesh) x.material = Array.isArray(x.material) ? x.material.map(wear) : wear(x.material); }); return o; };
  const std = (r, g, b, metalness, roughness, more) => mine(new T.MeshStandardMaterial({ color: rgb(r, g, b), metalness, roughness, ...more }));

  // ── 방 ──
  function shell(kind, maps, corners, uv0, uv1, more = {}) {
    const g = mine(new T.BufferGeometry()), n = V().subVectors(V(...corners[1]), V(...corners[0])).cross(V().subVectors(V(...corners[3]), V(...corners[0]))).normalize();
    g.setAttribute('position', new T.Float32BufferAttribute(corners.flat(), 3)); g.setAttribute('normal', new T.Float32BufferAttribute(corners.flatMap(() => [n.x, n.y, n.z]), 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv0.flat(), 2)); g.setAttribute('uv1', new T.Float32BufferAttribute(uv1.flat(), 2)); g.setIndex([0, 1, 2, 0, 2, 3]);
    return add(g, paint(kind, maps, more));
  }
  const add = (g, m) => { const x = new T.Mesh(g, m); x.frustumCulled = false; root.add(x); return x; };
  const NONE = { value: null }, paints = {}; function paint(kind, maps, { tint = [1, 1, 1], ...more } = {}) { if (paints[kind + tint]) return paints[kind + tint]; const m = paints[kind + tint] = mine(new T.ShaderMaterial({ defines: { KIND: kind }, vertexShader: SHELL_V, fragmentShader: SHELL_F, uniforms: { ...S, lampC: U.lampC, lampB: U.lampB, lampG: U.lampG, expo: U.expo, map: maps[0], tone: maps[1] ?? NONE, tint: { value: rgb(...tint) } }, ...more })); m.onBeforeRender = () => tell(m); return m; }
  function build(wall, floor, rug, tone) {
    const { side: X, back: A, front: B, high: H } = ROOM, sq = [[0, 0], [1, 0], [1, 1], [0, 1]], k = 1 / 1.2 / Math.SQRT2, herring = (x, z) => [(x - z) * k, (-x - z) * k], w = 1 / 2.4, plaster = { tint: [.62, .575, .52] };
    shell(0, [floor], [[-X, 0, B], [X, 0, B], [X, 0, A], [-X, 0, A]], [herring(-X, B), herring(X, B), herring(X, A), herring(-X, A)], sq.map(q => into('floor', ...q)));
    shell(1, [wall], [[-X, 0, A], [X, 0, A], [X, H, A], [-X, H, A]], [[-X * w, 0], [X * w, 0], [X * w, H * w], [-X * w, H * w]], sq.map(q => into('wall', ...q)), plaster);
    shell(1, [wall], [[X, 0, A], [X, 0, B], [X, H, B], [X, H, A]], [[A * w, 0], [B * w, 0], [B * w, H * w], [A * w, H * w]], sq.map(q => into('right', ...q)), plaster);
    shell(1, [wall], [[-X, 0, B], [-X, 0, A], [-X, H, A], [-X, H, B]], [[B * w, 0], [A * w, 0], [A * w, H * w], [B * w, H * w]], [[1, 0], [0, 0], [0, 1], [1, 1]].map(q => into('left', ...q)), plaster);
    // 석고 원반: 심벌의 홈처럼 고리가 진 얕은 부조
    const R = DISC.r, n = 18, prof = [[R + .004, 0], [R + .004, .020], [R, .024]]; for (let i = n * 8; i > 0; i--) { const r = R * i / (n * 8); prof.push([r, .024 + .016 * (1 - (r / R) ** 2) + .0026 * (.5 - .5 * cos(2 * PI * r / R * n)) * min(1, (1 - r / R) * 14) - .010 * Math.exp(-((r / .05) ** 2))]); }
    const disc = mine(new T.LatheGeometry(prof.map(([a, b]) => new T.Vector2(a, b)), 96)); disc.rotateX(PI / 2); disc.translate(DISC.x, DISC.y, A); const p = disc.attributes.position, m = [], q = []; for (let i = 0; i < p.count; i++) { const x = p.getX(i) - DISC.x, y = p.getY(i) - DISC.y; m.push(...into('disc', x / (2 * R + .02) + .5, y / (2 * R + .02) + .5)); q.push(x * w * 1.7 + .3, y * w * 1.7 + .6); } disc.setAttribute('uv1', new T.Float32BufferAttribute(m, 2)); disc.setAttribute('uv', new T.Float32BufferAttribute(q, 2)); add(disc, paint(1, [wall], { tint: [.60, .565, .52] })).material.side = T.DoubleSide;
    // 카펫: 가장자리가 둥근 얇은 판과 양 끝의 술
    const { w: L, d: D, h: t } = RUG, pos = [], nor = [], a = [], b = [], idx = [], rings = [[0, 0, 1, 0], [.002, .006, .9, .4], [.008, .0105, .5, .86], [.018, t, 0, 1]];
    rings.forEach(([e, y, o, up]) => [[-1, 1], [1, 1], [1, -1], [-1, -1]].forEach(([i, j]) => { const x = i * (L / 2 - e), z = j * (D / 2 - e); pos.push(x, y, z); nor.push(i * o, up, j * o); a.push(x / L + .5, -z / D + .5); b.push(...into('rug', x / L + .5, -z / D + .5)); }));
    for (let r = 0; r < 3; r++) for (let i = 0; i < 4; i++) { const u = r * 4 + i, v = r * 4 + (i + 1) % 4; idx.push(u, v, v + 4, u, v + 4, u + 4); } idx.push(12, 13, 14, 12, 14, 15);
    const mat = mine(new T.BufferGeometry()); mat.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); mat.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); mat.setAttribute('uv', new T.Float32BufferAttribute(a, 2)); mat.setAttribute('uv1', new T.Float32BufferAttribute(b, 2)); mat.setIndex(idx); add(mat, paint(2, [rug, tone]));
    for (const s of [-1, 1]) { const x = s * L / 2, z = D / 2 - .012, e = x + s * .062, fu = v => into('rug', s > 0 ? .985 : .015, .5 - v / D); shell(3, [NONE], [[x - s * .004, .006, z], [e, .0035, z], [e, .0035, -z], [x - s * .004, .006, -z]], [[0, 0], [1, 0], [1, 1], [0, 1]], [fu(z), fu(z), fu(-z), fu(-z)], { transparent: true, side: T.DoubleSide, depthWrite: false }).renderOrder = 1; }
  }

  // ── 조명 셋 ──
  const bulbs = [[], [], []], halos = [];
  function lamps() {
    const steel = std(.62, .62, .63, 1, .2), brass = std(.80, .57, .28, 1, .24), alu = std(.72, .72, .73, 1, .16), stone = Object.assign(std(1, 1, 1, 0, .16, { map: marble() }), { smooth: true }), inside = std(.80, .79, .77, 0, .5, { side: T.BackSide }), opal = mine(new T.MeshPhysicalMaterial({ color: rgb(.74, .73, .70), roughness: .16 }));
    const k = new Kit(), { x, y, z, r: R, h: hh } = DOME, prof = [[R, 0], [R * .985, .035], [R * .92, .075], [R * .78, .112], [R * .55, .138], [R * .28, hh - .002], [.022, hh], [.022, hh + .016], [.012, hh + .02], [.00001, hh + .02]], end = PI / 2 * 1.18, path = [V(FOOT.x, .50, FOOT.z)];
    for (let i = 0; i <= 44; i++) { const t = i / 44 * end, q = (1 - cos(t)) / (1 - cos(end)); path.push(V(FOOT.x + (x - FOOT.x) * q, .75 + 1.67 * sin(t), FOOT.z + (z - FOOT.z) * q)); }
    k.box([FOOT.x, .275, FOOT.z], [.20, .55, .25], stone, .006); k.add(new T.TubeGeometry(new T.CatmullRomCurve3(path), 120, .011, 14), steel); k.tube([FOOT.x, .54, FOOT.z], [FOOT.x, .585, FOOT.z], .019, steel, .016, 28); k.tube([FOOT.x, .30, FOOT.z + .118], [FOOT.x, .30, FOOT.z + .128], .017, steel, .017, 24); const tip = path.at(-1); k.tube([tip.x, tip.y, tip.z], [x, y + hh + .01, z], .0055, steel); k.ball([tip.x, tip.y, tip.z], .0125, steel);
    const nod = new T.Matrix4().makeTranslation(x, y + hh, z).multiply(new T.Matrix4().makeRotationX(-.40)).multiply(new T.Matrix4().makeTranslation(0, -hh, 0)); // 갓은 보는 쪽으로 조금 숙여, 켜지면 속이 보인다
    k.at(nod, () => { k.lathe(prof, alu, 80); k.lathe([[R - .0035, 0], [R + .0012, -.0012], [R + .0012, .003]], alu, 80); }); k.ball([x, y + hh + .012, z], .0135, steel);
    const { x: gx, y: gy, z: gz, r: gr } = GLOBE; k.at(new T.Matrix4().makeTranslation(gx, 0, gz), () => { k.lathe([[.13, 0], [.13, .013], [.124, .018], [.02, .022], [.0085, .030], [.0082, gy - gr - .034], [.012, gy - gr - .03], [.034, gy - gr - .014], [.040, gy - gr + .010], [.0365, gy - gr + .012]], brass, 56); });
    const { x: px, y: py, z: pz, l } = PICTURE, half = new T.CylinderGeometry(.019, .019, l, 26, 1, true, -.6, 3.75), caps = [-1, 1]; half.rotateZ(PI / 2); half.rotateX(-.35); half.translate(px, py, pz); k.add(half, brass); for (const s of caps) { k.tube([px + s * (l / 2 - .002), py, pz], [px + s * (l / 2 + .004), py, pz], .0195, brass, .0185, 26); k.add(new T.TubeGeometry(new T.CatmullRomCurve3([V(px + s * .16, py + .018, pz), V(px + s * .16, py + .062, pz - .035), V(px + s * .16, py + .062, pz - .10), V(px + s * .16, py + .049, ROOM.back)]), 20, .0052, 10), brass); } k.box([px, py + .049, ROOM.back + .006], [.40, .05, .012], brass, .003);
    brass.side = T.DoubleSide; const solid = k.build(); solid.traverse(o => { if (o.isMesh) mine(o.geometry); }); root.add(dress(solid));
    // 빛나는 곳: 유리 구, 갓 속, 갓의 작은 구멍들, 그림 조명의 줄
    const lit = (i, g, m, c, f) => { const x = new T.Mesh(mine(g), wear(m)); root.add(x); bulbs[i].push([x.material, c, f]); return x; }, hole = mine(new T.MeshBasicMaterial({ color: 0 })), strip = mine(new T.MeshBasicMaterial({ color: 0 }));
    lit(1, new T.SphereGeometry(gr, 56, 40), opal, [1, .72, .44], 1.25).position.set(gx, gy, gz);
    const cup = new T.LatheGeometry([[R - .003, 0], [R * .96, .035], [R * .9, .073], [R * .76, .110], [R * .5, .134], [.03, .142]].map(([a, b]) => new T.Vector2(a, b)), 64); cup.applyMatrix4(nod); lit(0, cup, inside, [1, .76, .48], 2.6);
    const bulb = lit(0, new T.SphereGeometry(.036, 24, 18), opal.clone(), [1, .84, .62], 26); bulb.position.set(0, .062, 0).applyMatrix4(nod);
    const dots = mine(new T.InstancedMesh(mine(new T.CircleGeometry(1, 10)), hole, 72)), M = new T.Matrix4(), Q = new T.Quaternion(), up = V(0, 0, 1); let c = 0; // 갓의 어깨에 난 구멍 세 줄
    for (const [r, h_, n, s] of [[.700, .1212, 28, .0036], [.625, .1303, 24, .0034], [.548, .1383, 20, .0032]]) for (let i = 0; i < n; i++) { const a = 2 * PI * i / n + r * 9, d = V(cos(a) * .42, .91, sin(a) * .42).normalize(); dots.setMatrixAt(c++, M.compose(V(cos(a) * R * r, h_ + .0006, sin(a) * R * r), Q.setFromUnitVectors(up, d), V(s, s, s)).premultiply(nod)); } dots.frustumCulled = false; root.add(dots); bulbs[0].push([hole, [1, .78, .50], 9, true]);
    const tube = new T.Mesh(mine(new T.BoxGeometry(l - .03, .003, .017)), strip); tube.position.set(px, py - .006, pz - .003); root.add(tube); bulbs[2].push([strip, [1, .82, .58], 16, true]);
    for (const [i, gx_, gy_, gz_, size, c2, f] of [[1, gx, gy, gz + gr, .62, [1, .62, .34], .20], [0, x, y - .01, z + .10, .62, [1, .66, .36], .34], [2, px, py - .02, pz + .05, .46, [1, .72, .45], .12]]) {
      const m = mine(new T.ShaderMaterial({ uniforms: { size: { value: size }, c: { value: rgb(0, 0, 0) } }, vertexShader: glowV, fragmentShader: 'uniform vec3 c; varying vec2 u; void main() { float r = length(u); gl_FragColor = vec4(c * pow(max(0., 1. - r), 2.6), 0.); }', transparent: true, depthWrite: false, blending: T.AdditiveBlending })), g = new T.Mesh(quad, m); g.position.set(gx_, gy_, gz_); g.frustumCulled = false; g.renderOrder = 6; root.add(g); halos.push([i, m, c2, f]);
    }
  }
  /** 흰 대리석: 회색 결이 비스듬히 지나간다 */
  function marble() {
    const N = 256, c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = N; g.fillStyle = '#e4e2de'; g.fillRect(0, 0, N, N); let q = 11; const rnd = () => (q = q * 48271 % 2147483647) / 2147483647; g.lineCap = 'round';
    for (let i = 0; i < 26; i++) { let x = rnd() * N, y = -20, a = 1.1 + rnd() * .5; const thin = rnd(); for (let k = 0; k < 60; k++) { a += (rnd() - .5) * .34; const u = x + cos(a) * 6, v = y + sin(a) * 6; g.strokeStyle = `rgb(120 118 116 / ${(.05 + .20 * thin * rnd()).toFixed(3)})`; g.lineWidth = .5 + (1 - thin) * 5 * rnd(); g.beginPath(); g.moveTo(x, y); g.lineTo(u, v); g.stroke(); x = u; y = v; } }
    const t = mine(new T.CanvasTexture(c)); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; return t;
  }

  // ── 불러오기 ──
  const envs = {}, soon = {}, around = i => picture(`gallery/env-${IDS[i]}.webp`, { raw: true }); let pm = null, dome = null;
  /** 둘러본 방 한 장을 거칠기마다 흐려 둔다. 처음 켜는 조명의 것은 켤 때 만든다. */
  async function surround(i) {
    if (envs[i]) return envs[i]; return (envs[i] = (soon[i] ?? around(i)).then(t => {
      if (gone) return t.dispose(); pm ??= new T.PMREMGenerator(gl); t.wrapS = T.RepeatWrapping; const { sky, m } = vault(); m.uniforms.m.value = t; m.uniforms.k.value = light[IDS[i]].env;
      const tone = gl.toneMapping, cube = pm.fromScene(sky, 0, .1, 20); gl.toneMapping = tone; t.dispose(); U.lampRoom.value[i] = cube.texture; U.roomLod.value = cube.texture.mipmaps.length - 1; told = new WeakSet(); mine(cube); mine({ dispose: () => { U.lampRoom.value[i] = null; } });
    }).catch(e => { delete envs[i]; delete soon[i]; throw e; }));
  }
  function vault() { if (dome) return dome; const sky = new T.Scene(), g = mine(new T.SphereGeometry(5, 48, 24)), m = mine(new T.ShaderMaterial({ side: T.BackSide, uniforms: { m: { value: null }, k: { value: 1 } }, vertexShader: 'varying vec3 d; void main() { d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'uniform sampler2D m; uniform float k; varying vec3 d; void main() { vec3 n = normalize(d); vec3 c = textureLod(m, vec2(atan(n.z, n.x) * .15915494 + .5, asin(clamp(n.y, -1., 1.)) * .31830989 + .5), 0.).rgb; c *= c; gl_FragColor = vec4(c * c * k, 1.); }' })); sky.add(new T.Mesh(g, m)); return (dome = { sky, m }); }
  let gone = false; const mixer = body => new T.ShaderMaterial({ vertexShader: FULL, fragmentShader: `uniform sampler2D a, b, c, d; varying vec2 u; void main() { ${body} }`, uniforms: { a: { value: null }, b: { value: null }, c: { value: null }, d: { value: null } }, depthTest: false, depthWrite: false });
  /** 순서가 곧 빠르기: 그림을 부탁해 두고, 모양을 짓고, 셰이더를 맡긴 다음, 그림을 받는다. */
  async function load(on, scene, camera) {
    goal = IDS.map((n, i) => (i === 3 || on[n] ? 1 : 0)); goal.forEach((g, i) => { level[i] = g; });
    const file = n => `gallery/${n}.webp`, coming = Promise.all([fetch('gallery/light.json').then(r => { if (!r.ok) throw new Error('light'); return r.json(); }), ...IDS.flatMap(n => [picture(file(`d-${n}`), { raw: true }), picture(file(`i-${n}`), { raw: true })]), picture('room/wall.webp', { tile: T.RepeatWrapping }), picture(file('floor'), { tile: T.RepeatWrapping }), picture(file('rug'), { tile: T.MirroredRepeatWrapping }), picture(file('rug-tone'), { raw: true })]); coming.catch(() => {}); goal.forEach((g, i) => { if (g) { soon[i] = around(i); soon[i].catch(() => {}); } });
    const maps = [0, 1, 2, 3].map(() => ({ value: null })), A = mixer('gl_FragColor = vec4(texture2D(a, u).r, texture2D(b, u).r, texture2D(c, u).r, texture2D(d, u).r);'), B = mixer('vec2 q = fract(u * 2.); gl_FragColor = u.y < .5 ? (u.x < .5 ? texture2D(a, q) : texture2D(b, q)) : (u.x < .5 ? texture2D(c, q) : texture2D(d, q)); gl_FragColor.a = 1.;');
    build(...maps); lamps(); ahead(A, B, caster, vault().m); const made = gl.compileAsync(scene, camera).catch(() => {}); const [json, ...pics] = await coming;
    if (gone) return pics.forEach(t => t.dispose()); light = json; const [d, b] = [0, 1].map(k => IDS.map((_, i) => pics[i * 2 + k]));
    const join = (list, w, h_, m, mip) => { const t = mine(new T.WebGLRenderTarget(w, h_, { depthBuffer: false, generateMipmaps: mip, minFilter: mip ? T.LinearMipmapLinearFilter : T.LinearFilter })); ['a', 'b', 'c', 'd'].forEach((k, i) => { m.uniforms[k].value = list[i]; }); full(m, t); m.dispose(); list.forEach(x => x.dispose()); return t.texture; };
    S.direct.value = join(d, 1024, 1024, A, true); S.bounce.value = join(b, 512, 512, B, false);
    pics.slice(8).forEach((t, i) => { maps[i].value = mine(t); }); tune(); await Promise.all(goal.map((g, i) => g && surround(i))); shadows([]); await made;
  }

  // ── 켜고 끄기 ──
  let goal = [0, 0, 0, 1]; const WATT = [3.6, 1.861, 0, 1.9], ROOM_GAIN = 1.45, FILL = 2.5; // 곧은 빛의 세기(E = W / d²). 구운 빛과 같은 값이다
  /** 눈이 어둠에 익는다: 조명이 켜져 있으면 달빛은 물러나고, 다 꺼지면 달빛과 하늘빛이 살아난다. */
  function tune() {
    told = new WeakSet();
    const c = level.map(ember), dusk = (1 - min(1, c[0][0] + c[1][0] * .8 + c[2][0] * .5)) ** 1.5, moon = .22 + .78 * dusk, sky = .9 + 1.6 * dusk; c[0] = c[0].map(v => v * .88); c[3] = [1, 1, 1]; const set = (to, i, k, t = [1, 1, 1]) => to.value[i].setRGB(c[i][0] * k * t[0], c[i][1] * k * t[1], c[i][2] * k * t[2]);
    IDS.forEach((n, i) => { const q = light[n], [a, b] = i === 3 ? [moon, sky] : [1, 1], t = i === 3 ? q.tint.map(v => mix(1, v, .94)) : q.tint; set(U.lampC, i, q.direct * a, t); set(U.lampB, i, q.indirect * ROOM_GAIN * b); set(U.lampE, i, 1 * b ** .7); set(U.lampI, i, (i === 2 ? PI : WATT[i]) * a, t); if (i < 3) set(U.lampG, i, [9, 9, 9][i], q.tint); }); U.lampOn.value.set(...level); const F = [.075, .055, .040], K = c.slice(0, 3); U.lampF.value.setRGB(...[0, 1, 2].map(j => K.reduce((v, l, i) => v + l[j] * F[i] * [1, 1.02, 1.06][j], .030 * dusk * [.55, .72, 1][j])));
    U.lampSH.value.forEach((v, k) => { v.set(0, 0, 0); IDS.forEach((n, i) => { const s = light[n].sh[k], g = i === 3 ? sky * ROOM_GAIN : FILL; v.x += s[0] * c[i][0] * g; v.y += s[1] * c[i][1] * g; v.z += s[2] * c[i][2] * g; }); });
    bulbs.forEach((l, i) => l.forEach(([m, t, k, plain]) => (plain ? m.color : m.emissive).setRGB(t[0] * k * c[i][0] + (plain ? .006 : 0), t[1] * k * c[i][1] + (plain ? .006 : 0), t[2] * k * c[i][2] + (plain ? .006 : 0))));
    halos.forEach(([i, m, t, k]) => m.uniforms.c.value.setRGB(t[0] * k * c[i][0], t[1] * k * c[i][1], t[2] * k * c[i][2]));
  }
  return {
    root, U, load, shadows, wear, dress, tune, level, std, mine, get lit() { return Boolean(light); },
    /** 조명 하나를 켜거나 끈다. 불빛은 step이 흐르게 한다. */
    async turn(i, on) { goal[i] = on ? 1 : 0; if (on) await surround(i); },
    /** dt초만큼 필라멘트가 달아오르거나 식는다. 아직 변하고 있으면 true */
    step(dt, now = false) { let more = false, changed = false; for (let i = 0; i < 3; i++) if (level[i] !== goal[i] && (goal[i] < level[i] || U.lampRoom.value[i])) { level[i] = now ? goal[i] : goal[i] > level[i] ? min(1, level[i] + dt / .34) : max(0, level[i] - dt / .48); more ||= level[i] !== goal[i]; changed = true; } if (light && changed) tune(); return more; },
    rest: () => Promise.all([0, 1, 2].map(surround)).then(() => { pm?.dispose(); pm = null; }).catch(() => {}),
    /** 한 장을 그린 뒤에는 다른 데서도 쓸 수 있게 되돌린다 */
    sent: () => say(true),
    /** gone: 그래픽이 끊겨 이미 사라졌으면 치울 것도 없다 */
    free(lost = false) { gone = true; if (lost) return; own.forEach(x => x.dispose()); pm?.dispose(); },
  };
}
