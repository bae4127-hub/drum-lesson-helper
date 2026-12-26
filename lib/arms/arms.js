// 드러머의 두 팔. 단위는 미터, 위쪽이 +y, 드러머는 -z를 본다(왼팔이 -x). 오른팔은 왼팔을 거울에 비춘 것이다.
// 뼈의 축: y는 손끝 쪽, z는 손등(팔꿈치 뒤) 쪽, x = y×z. 각도는 모두 도(°)이고 해부학의 부호를 따른다.
const D = Math.PI / 180, { sin, cos, acos, asin, atan2, min, max, abs, sqrt } = Math;
let T, HEAD, DATA, TEX = {};
const clamp = (v, a, b) => min(b, max(a, v));

/** 한 번만 부르면 된다. three: three 모듈, url: arms.bin 의 주소 */
export async function loadArms(three, url = new URL('./arms.bin', import.meta.url)) {
  T = three;
  if (HEAD) return;
  const buf = await (await fetch(url)).arrayBuffer(), n = new DataView(buf).getUint32(4, true);
  await useArms(three, buf, JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, n))), 8 + n);
}
export async function useArms(three, buf, head, at) {
  T = three; DATA = { buf, at };
  if (typeof createImageBitmap !== 'undefined') await Promise.all(Object.entries(head.images).map(async ([k, [o, len]]) => {
    const im = await createImageBitmap(new Blob([new Uint8Array(buf, at + o, len)], { type: 'image/webp' })), t = TEX[k] = new T.Texture(im);
    t.flipY = false; t.anisotropy = 4; t.needsUpdate = true; if (k === 'color') t.colorSpace = T.SRGBColorSpace;
  }));
  HEAD = head;
}

// ── 관절 ──────────────────────────────────────────────
// 각도 → 쿼터니언. m은 왼팔 1, 오른팔 -1 (거울에 비추면 x축 돌림만 그대로다)
const qx = a => new T.Quaternion(sin(a * D / 2), 0, 0, cos(a * D / 2)), qy = a => new T.Quaternion(0, sin(a * D / 2), 0, cos(a * D / 2)), qz = a => new T.Quaternion(0, 0, sin(a * D / 2), cos(a * D / 2));
const TURN = {
  shoulder: (a, m) => qx(-a.flex).multiply(qz(-a.abd * m)).multiply(qy(a.rot * m)),
  elbow: a => qx(-a.flex),
  wrist: (a, m) => qz(a.ulnar * m).multiply(qx(-a.flex)),
  twist: (a, m) => qy(a.pron * m),
  thumb1: (a, m) => qz(a.flex * m).multiply(qx(-a.abd)), // 손의 축으로 돌린 뒤 엄지 축으로 비튼다 (아래 pose 참고)
  thumb2: (a, m) => qz(-(a.abd || 0) * m).multiply(qx(-a.flex)),
  knuckle: (a, m) => qz(-a.radial * m).multiply(qx(-a.flex)),
  hinge: a => qx(-a.flex),
};
const turnOf = n => TURN[n] || (n.startsWith('twist') ? TURN.twist : n.endsWith('1') ? TURN.knuckle : TURN.hinge);
export const LIMITS = { elbow: { flex: [0, 150] }, forearm: { pron: [-90, 85] }, wrist: { flex: [-70, 75], ulnar: [-25, 35] }, knuckle: { flex: [-30, 95], radial: [-25, 25] }, pip: { flex: [0, 110] }, dip: { flex: [-5, 80] }, thumb2: { flex: [-10, 60] }, thumb3: { flex: [-20, 80] } };

function geometry(m, right) {
  const at = DATA.at, n = m.count, g = new T.BufferGeometry();
  const q = new Uint16Array(DATA.buf, at + m.pos, n * 3), pos = new Float32Array(n * 3), s = right ? -1 : 1;
  for (let i = 0; i < n * 3; i++) pos[i] = (m.min[i % 3] + q[i] * m.step[i % 3]) * (i % 3 ? 1 : s);
  const nor = new Int8Array(DATA.buf.slice(at + m.nor, at + m.nor + n * 4)), idx = new Uint16Array(DATA.buf.slice(at + m.index, at + m.index + m.tris * 6));
  if (m.name === 'sleeve') { const c = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) c[i] = nor[(i / 3 | 0) * 4 + 3] / 127; g.setAttribute('color', new T.BufferAttribute(c, 3)); }
  if (right) { for (let i = 0; i < n; i++) nor[i * 4] = -nor[i * 4]; for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]]; }
  g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 4, true)); // 네 번째 칸은 쓰지 않는다
  g.setAttribute('uv', new T.BufferAttribute(new Uint16Array(DATA.buf, at + m.uv, n * 2), 2, true));
  g.setAttribute('skinIndex', new T.BufferAttribute(new Uint8Array(DATA.buf, at + m.skin, n * 4), 4)); g.setAttribute('skinWeight', new T.BufferAttribute(new Uint8Array(DATA.buf, at + m.weight, n * 4), 4, true));
  g.setIndex(new T.BufferAttribute(idx, 1)); g.boundingSphere = new T.Sphere(new T.Vector3(), 1.2);
  return g;
}
const mats = {};
function material(name) {
  if (mats[name]) return mats[name];
  if (name === 'sleeve') return (mats.sleeve = new T.MeshStandardMaterial({ color: new T.Color().setRGB(.034, .037, .046), roughness: .95, vertexColors: true }));
  const m = mats.skin = new T.MeshStandardMaterial({ color: TEX.color ? new T.Color().setRGB(.90, .865, .84) : new T.Color().setRGB(.62, .37, .25), map: TEX.color || null, normalMap: TEX.normal || null, roughness: .62 });
  // 살갗: 빛과 그늘의 경계가 붉게 번진다. 법선 그림의 파랑 칸에는 거칠기가 들어 있다
  m.onBeforeCompile = s => {
    s.fragmentShader = s.fragmentShader
      .replace('#include <roughnessmap_fragment>', TEX.normal ? 'float roughnessFactor = texture2D( normalMap, vNormalMapUv ).b;' : 'float roughnessFactor = roughness;')
      .replace('#include <normal_fragment_maps>', TEX.normal ? 'vec2 mapN = texture2D( normalMap, vNormalMapUv ).xy * 2.0 - 1.0; normal = normalize( tbn * vec3( mapN * normalScale, sqrt( max( .04, 1.0 - dot( mapN, mapN ) ) ) ) );' : '')
      .replace('#include <lights_physical_pars_fragment>', T.ShaderChunk.lights_physical_pars_fragment.replace('reflectedLight.directDiffuse += irradiance * diffuseBRDF', 'vec3 wrap = vec3( .30, .12, .07 ), soft = clamp( ( vec3( dot( geometryNormal, directLight.direction ) ) + wrap ) / ( 1.0 + wrap ), 0.0, 1.0 ); reflectedLight.directDiffuse += soft * directLight.color * diffuseBRDF'))
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectDiffuse *= vec3( 1.10, 1.0, .95 );');
  };
  return m;
}

const geos = {};
/** side: 'left' | 'right' */
export function makeArm(side) {
  const right = side === 'right', m = right ? -1 : 1, root = new T.Group(), all = [], bones = {}, mids = [], angles = {};
  const rest = {};
  for (const b of HEAD.bones) {
    const o = new T.Bone(); o.name = b.n; o.position.set(b.t[0] * m, b.t[1], b.t[2]);
    o.userData.q0 = new T.Quaternion(b.q[0], b.q[1] * m, b.q[2] * m, b.q[3]);
    (b.p < 0 ? root : all[b.p]).add(o); all.push(o); bones[b.n] = o;
    if (b.rest) rest[b.n] = b.rest;
  }
  const pose = n => { // 각도를 뼈에 옮긴다
    const o = bones[n], a = angles[n];
    if (n === 'thumb1') o.quaternion.copy(TURN.thumb1(a, m)).multiply(o.userData.q0).multiply(qy(a.twist * m));
    else o.quaternion.copy(o.userData.q0).multiply(turnOf(n)(a, m));
  };
  for (const n in rest) { angles[n] = { ...rest[n] }; pose(n); }
  // 가운데 뼈: 관절이 돈 만큼의 절반만 돌아서, 굽은 자리의 부피를 지킨다
  for (const b of HEAD.bones) if (!b.rest) {
    const of = bones[b.n === 'elbowMid' ? 'elbow' : b.n === 'wristMid' ? 'wrist' : b.n.slice(0, -1)];
    bones[b.n].quaternion.identity(); mids.push({ o: bones[b.n], of, inv: of.quaternion.clone().invert() });
  }
  root.updateMatrixWorld(true);
  const skeleton = new T.Skeleton(all), meshes = {};
  for (const d of HEAD.meshes) {
    const g = geos[d.name + side] ??= geometry(d, right), k = meshes[d.name] = new T.SkinnedMesh(g, material(d.name));
    k.frustumCulled = false; k.castShadow = k.receiveShadow = true; k.name = `${d.name}-${side}`; root.add(k); k.bind(skeleton, root.matrixWorld);
  }
  const id = new T.Quaternion(), dq = new T.Quaternion(), was = root.updateMatrixWorld;
  root.updateMatrixWorld = function (force) { // 뼈를 직접 돌려도 가운데 뼈가 따라온다
    for (const k of mids) { dq.copy(k.of.quaternion).multiply(k.inv); if (dq.w < 0) dq.set(-dq.x, -dq.y, -dq.z, -dq.w); k.o.quaternion.copy(id).slerp(dq, .5); }
    was.call(this, force);
  };
  const len = (a, b) => bones[a].getWorldPosition(new T.Vector3()).distanceTo(bones[b].getWorldPosition(new T.Vector3()));
  const arm = {
    side, root, bones, meshes, skeleton, angles, rest,
    lengths: { upper: len('shoulder', 'elbow'), fore: len('elbow', 'wrist'), hand: .19 },
    /** 관절 하나를 돌린다. 적지 않은 각도는 그대로다. forearm은 비틀림 뼈 셋에 나눈다. */
    setJoint(n, a) {
      if (n === 'forearm') { for (const k of ['twist1', 'twist2', 'twist3']) { angles[k].pron = a.pron / 3; pose(k); } return arm; }
      Object.assign(angles[n], a); pose(n); return arm;
    },
    setPose(p) { for (const n in p) if (n === 'forearm' || angles[n]) arm.setJoint(n, p[n]); return arm; },
    relax() { for (const n in rest) { Object.assign(angles[n], rest[n]); pose(n); } return arm; },
  };
  return arm;
}

// ── 팔 뻗기 ───────────────────────────────────────────
// 손의 축(월드): dorsal 손등 쪽, tip 손끝 쪽. 손목 뼈의 회전을 만든다
export function handQuat(tip, dorsal) {
  const y = tip.clone().normalize(), x = new T.Vector3().crossVectors(y, dorsal).normalize(), z = new T.Vector3().crossVectors(x, y);
  return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, z));
}
/** 어깨는 shoulderPos에, 손목은 wristTarget에 둔다(월드 좌표). wristOrientation: 손목 뼈의 월드 회전.
 *  elbowSwivel: 0이면 팔꿈치가 아래로 처지고, 커질수록 몸 바깥으로 들린다(°).
 *  돌려주는 값: 관절 각도와, 팔이 닿지 않았을 때 모자란 거리 short, 관절 범위를 넘은 만큼 over(°). */
export function reach(arm, shoulderPos, wristTarget, wristOrientation, elbowSwivel = 12) {
  const { bones, lengths: { upper: a, fore: b } } = arm, m = arm.side === 'right' ? -1 : 1, V = () => new T.Vector3();
  const to = V().subVectors(wristTarget, shoulderPos), far = to.length(), d = clamp(far, abs(a - b) + .01, a + b - .002), u = to.divideScalar(far || 1), W = V().copy(shoulderPos).addScaledVector(u, d);
  const down = V().set(0, -1, .55); down.addScaledVector(u, -down.dot(u)).normalize(); // 손이 어깨 바로 밑에 와도 팔꿈치는 뒤로 빠진다
  const out = V().crossVectors(u, down).normalize(); if (out.x * -m < 0) out.negate(); // 몸 바깥쪽
  const side = down.multiplyScalar(cos(elbowSwivel * D)).addScaledVector(out, sin(elbowSwivel * D)), k = (a * a + d * d - b * b) / (2 * a * d);
  const E = V().copy(shoulderPos).addScaledVector(u, a * k).addScaledVector(side, a * sqrt(max(0, 1 - k * k)));
  const up = V().subVectors(E, shoulderPos).normalize(), fo = V().subVectors(W, E).normalize(), back = V().copy(up).multiplyScalar(up.dot(fo)).sub(fo); if (back.lengthSq() < 1e-8) back.copy(side); back.normalize();
  const world = arm.root.parent ? arm.root.parent.getWorldQuaternion(new T.Quaternion()) : new T.Quaternion();
  arm.root.position.copy(shoulderPos); if (arm.root.parent) arm.root.parent.worldToLocal(arm.root.position); arm.root.quaternion.copy(world).invert();
  bones.shoulder.quaternion.copy(handQuat(up, back));
  const flex = acos(clamp(up.dot(fo), -1, 1)) / D; arm.setJoint('elbow', { flex });
  // 아래팔에서 본 손: Ry(비틀림) Rz(꺾임) Rx(-굽힘)
  const f = bones.shoulder.quaternion.clone().multiply(bones.elbow.quaternion), e = new T.Matrix4().makeRotationFromQuaternion(f.invert().multiply(wristOrientation)).elements;
  const ulnar = asin(clamp(e[1], -1, 1)) / D * m, tw = atan2(-e[2], e[0]) / D * m, wf = -atan2(-e[9], e[5]) / D; let pron = tw - 90; if (pron < -180) pron += 360;
  arm.setJoint('forearm', { pron }); arm.setJoint('wrist', { flex: wf, ulnar });
  const past = (v, [lo, hi]) => max(0, lo - v, v - hi);
  return { elbow: E, flex, pron, wristFlex: wf, ulnar, short: far - d, over: { forearm: past(pron, LIMITS.forearm.pron), flex: past(wf, LIMITS.wrist.flex), ulnar: past(ulnar, LIMITS.wrist.ulnar) } };
}
