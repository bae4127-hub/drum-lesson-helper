// 다섯 가지 그립. 손가락 각도(°)와 스틱의 자리는 살갗이 반지름 7.2mm 스틱에 닿도록 수치로 푼 값이다.
// 왼손의 손목 뼈 좌표(미터, y 손끝, z 손등, x 엄지 쪽). 오른손은 x를 뒤집는다.
// thumb: [엄지 밑 굽힘, 벌림, 비틀림, 가운데 관절, 끝 관절], 나머지: [첫 관절 굽힘, 엄지 쪽 벌림, 둘째, 셋째]
// tilt: 받침점을 축으로 팁이 손보다 더 들린 각도. 그만큼 뒤의 손가락이 열린다.
import { reach } from './arms.js';
export const DEFAULT_GRIP = 'thumb', STICK = { radius: .0072, length: .406 };
/** 보는 자리. 팔과 같은 공간(미터): 어깨 (±.185, 1.10, .15), 북 가운데 (0, .66, -.36). fov는 세로 각도이고 390×300 무대에 맞췄다. */
export const VIEWS = {
  front: { position: [0, 1.06, -1.45], target: [0, .83, -.10], fov: 30 },
  side: { position: [1.5, .98, -.17], target: [0, .83, -.17], fov: 32 },
  top: { position: [0, 2.0, -.16], target: [0, .72, -.161], fov: 34, up: [0, 0, -1] },
  eyes: { position: [0, 1.40, .10], target: [0, .70, -.24], fov: 50 },
  leftHand: { position: [-.36, 1.02, -.55], target: [-.09, .76, -.15], fov: 40 },
  rightHand: { position: [.36, 1.02, -.55], target: [.09, .76, -.15], fov: 40 },
};
export const GRIPS = {
/*<표*/
  thumb: { ko: '기본 그립', roll: 35, wrist: {flex: -8, ulnar: 3}, fulcrum: 0.13, keys: [
    {tilt: 0, thumb: [49.4,-15.3,-7.9,10.1,-7.8], index: [39.2,-12.4,44.9,30.1], middle: [15.3,16.4,43.9,49.3], ring: [19.4,-9.4,71.2,65.1], pinky: [33.5,-4.5,73.7,46.7], butt: [-0.0459,-0.0222,-0.0359], axis: [0.2066,0.9783,-0.0131]},
    {tilt: 6, thumb: [55.1,-13.8,0.4,5.5,-14.1], index: [36.1,-12.4,54.7,20], middle: [11.8,16.9,46.5,50.3], ring: [18.9,-8.9,72.1,62], pinky: [31.3,-9.4,72.6,42], butt: [-0.0533,-0.02,-0.0471], axis: [0.2634,0.9619,0.0733]},
    {tilt: 12, thumb: [55.3,-14.6,-5.2,6.5,-14.3], index: [32.3,-12.8,66.4,20.6], middle: [7.8,17.4,46.7,46.7], ring: [20.1,-8.4,72.1,59.8], pinky: [32.4,-11.6,68.1,37.2], butt: [-0.0603,-0.0165,-0.0582], axis: [0.3174,0.9349,0.1588]},
    {tilt: 18, thumb: [54.4,-4.7,-5.3,6.1,-14.4], index: [26.9,-12,74.7,22.1], middle: [2.5,17.9,49,37.3], ring: [18.6,-7.4,73.8,50], pinky: [34.4,-13,59.9,37.7], butt: [-0.0668,-0.0117,-0.0691], axis: [0.3679,0.8977,0.2426]},
    {tilt: 24, thumb: [55.4,-3.8,-10.2,4.3,-14.4], index: [28.8,-11.4,73,24.7], middle: [3.2,19.1,53,31.5], ring: [20.3,-7,71.6,50.4], pinky: [38.5,-16.1,50.9,37.6], butt: [-0.0729,-0.0056,-0.0797], axis: [0.4143,0.8506,0.3238]} ] },
  german: { ko: '저먼 그립', roll: 5, wrist: {flex: -5, ulnar: 8}, fulcrum: 0.13, keys: [
    {tilt: 0, thumb: [35.7,-5.5,7.2,32.9,-12.5], index: [48.7,8.9,68.7,32.1], middle: [36.6,1.7,51.1,65.2], ring: [57.8,-9.2,73.1,46.2], pinky: [75.3,0.6,60,31.1], butt: [-0.0457,-0.0288,-0.0192], axis: [0.2596,0.9297,-0.2613]},
    {tilt: 6, thumb: [49,-5.3,-1.2,11.1,-13.8], index: [48.8,9,67.9,36], middle: [32.9,2.6,48.8,56.4], ring: [47.3,-1.3,71.6,44], pinky: [64.2,-1.1,61.2,24.9], butt: [-0.0476,-0.0313,-0.0325], axis: [0.2742,0.9484,-0.1594]},
    {tilt: 12, thumb: [55.2,-2.7,-9.2,0.3,-14.2], index: [48.6,9.1,67.6,34], middle: [29.8,2.3,50.8,58.8], ring: [46.6,-1.2,72.8,30.6], pinky: [62.2,-5.1,54.1,27.5], butt: [-0.0491,-0.0323,-0.046], axis: [0.2858,0.9567,-0.0557]},
    {tilt: 18, thumb: [55.4,-0.4,-32.4,-4.3,-14.5], index: [47.6,9.1,68.1,29.6], middle: [26.7,1.9,52.4,63.9], ring: [46.7,-1.7,73.3,20.3], pinky: [61.9,-7.3,48.4,28.9], butt: [-0.0502,-0.0321,-0.0595], axis: [0.2943,0.9545,0.0486]},
    {tilt: 24, thumb: [55.8,-4,-35.1,-0.4,-14.6], index: [46.1,9.3,68.9,30.2], middle: [24.2,1.3,54.7,65.2], ring: [47.3,-2.1,72.5,15.9], pinky: [62,-14.8,46.6,26.3], butt: [-0.0509,-0.0304,-0.073], axis: [0.2995,0.9418,0.1524]} ] },
  american: { ko: '아메리칸 그립', roll: 45, wrist: {flex: -8, ulnar: 3}, fulcrum: 0.13, keys: [
    {tilt: 0, thumb: [36.9,-3.7,4.5,7.5,-1.5], index: [36,-10.6,42,52.9], middle: [55.2,8.6,56.9,20.1], ring: [75.6,-9.7,64.5,27.6], pinky: [87.9,3.7,43.5,43.6], butt: [-0.0653,-0.0016,-0.0237], axis: [0.5475,0.8081,-0.2175]},
    {tilt: 6, thumb: [47.4,-3.6,9.5,-6.3,-2.7], index: [35.2,-9.1,41,53.7], middle: [53.8,10.2,44,12.5], ring: [69.3,-0.1,48.7,29.7], pinky: [79.7,-3.2,27.5,35.5], butt: [-0.073,0.0017,-0.0345], axis: [0.6068,0.7834,-0.1348]},
    {tilt: 12, thumb: [47.8,7.9,-3.3,-3.4,-13.4], index: [35.8,-7.4,36.6,59.2], middle: [53.6,10.3,36.7,18.1], ring: [66.6,0.8,37.6,14.5], pinky: [76,-8.5,16.7,25.4], butt: [-0.0798,0.006,-0.0454], axis: [0.6594,0.7501,-0.0507]},
    {tilt: 18, thumb: [45.1,-1.9,-27.4,-2.7,-12], index: [32.3,-5,38.5,57.6], middle: [47.9,11.9,46.8,14.9], ring: [58.2,1.8,53.3,3.1], pinky: [61.5,-16.2,32.8,32.6], butt: [-0.0857,0.0114,-0.0564], axis: [0.7048,0.7086,0.034]},
    {tilt: 24, thumb: [50.1,0.2,-20.1,-6.7,-14.1], index: [32.3,-3.3,36.7,58.5], middle: [46.8,12.6,43,15.2], ring: [50.4,2.2,61.4,12.6], pinky: [52.1,-16.6,38,36.4], butt: [-0.0906,0.0178,-0.0674], axis: [0.7425,0.6593,0.1183]} ] },
  french: { ko: '프렌치 그립', roll: 85, wrist: {flex: -5, ulnar: -5}, fulcrum: 0.13, keys: [
    {tilt: 0, thumb: [40.7,2,-4.5,-4.1,-11.7], index: [29.3,-8.2,62.5,51.9], middle: [57.2,15.8,57.4,24.8], ring: [74,-10.1,84.6,39.1], pinky: [88.1,1.7,75.5,24.6], butt: [-0.054,-0.0113,-0.025], axis: [0.4875,0.8583,-0.1601]},
    {tilt: 6, thumb: [47.5,4.2,13.5,-8.2,-14.3], index: [30.4,-6.7,58.2,58.6], middle: [55.1,14.6,59.8,17.5], ring: [68,-10.7,84,42.7], pinky: [83.6,2.5,69.4,16.5], butt: [-0.0654,-0.0045,-0.0276], axis: [0.5757,0.8056,-0.1399]},
    {tilt: 12, thumb: [50.2,5.7,22,-8.3,-14.6], index: [27.1,-2.4,56.2,59.4], middle: [47.6,15.9,74.6,8.3], ring: [64.6,-13.4,82.2,46.2], pinky: [80,14.5,59.1,14.7], butt: [-0.076,0.0035,-0.0304], axis: [0.6575,0.7441,-0.1182]},
    {tilt: 18, thumb: [53.2,5.5,35.1,-8.2,-14.5], index: [26.1,-0.2,56.9,55.5], middle: [45.3,16.3,66.7,10.5], ring: [64.9,5.3,64,20.8], pinky: [68.9,-3,52.6,29.5], butt: [-0.0857,0.0125,-0.0334], axis: [0.7322,0.6744,-0.0952]},
    {tilt: 24, thumb: [55.2,7.3,35.2,-8.2,-14.4], index: [27.1,1.7,54.8,57.6], middle: [44.2,16.1,61.1,7.6], ring: [59.7,4.6,59.6,20.7], pinky: [62.7,-7.1,46.3,32.9], butt: [-0.0943,0.0225,-0.0365], axis: [0.7988,0.5973,-0.0712]} ] },
  traditional: { ko: '레귤러 그립', roll: 105, wrist: {flex: -5, ulnar: 0}, fulcrum: 0.133, keys: [
    {tilt: 0, thumb: [22.5,16.7,17.9,37.7,-2.6], index: [50.1,16.4,52.4,42.9], middle: [37.1,11.8,29,31.9], ring: [52.2,-11,53.5,44.7], pinky: [65.7,5.2,68.8,30.6], butt: [0.1201,-0.0258,0.0225], axis: [-0.6711,0.6279,-0.3941]} ] },
/*표>*/
};
const D = Math.PI / 180, { sin, cos } = Math, FINGERS = ['index', 'middle', 'ring', 'pinky'];
const mix = (a, b, t) => (Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * t) : a + (b - a) * t);
function at(g, tilt) {
  const k = g.keys; let i = 0; while (i < k.length - 2 && tilt > k[i + 1].tilt) i++;
  if (k.length < 2) return k[0];
  const a = k[i], b = k[i + 1], t = Math.min(1, Math.max(0, (tilt - a.tilt) / (b.tilt - a.tilt)));
  return Object.fromEntries(Object.keys(a).map(n => [n, mix(a[n], b[n], t)]));
}
/** 손 모양을 잡고 arm.gripFrame 을 채운다. tilt: 0…24°. T: three 모듈
 *  gripFrame: 손목 뼈 좌표의 { point 받침점, axis 팁 쪽, butt 스틱의 뒤끝, quaternion(+y → axis), fulcrum 뒤끝에서 받침점까지, roll } */
export function setGrip(T, arm, name = DEFAULT_GRIP, tilt = 0) {
  if (name === 'traditional' && arm.side === 'right') name = 'american';
  const g = GRIPS[name], k = at(g, tilt), m = arm.side === 'right' ? -1 : 1, [tf, ta, tw, t2, t3] = k.thumb;
  arm.setPose({ thumb1: { flex: tf, abd: ta, twist: tw }, thumb2: { flex: t2 }, thumb3: { flex: t3 } });
  for (const f of FINGERS) { const [a, r, b, c] = k[f]; arm.setPose({ [f + 1]: { flex: a, radial: r }, [f + 2]: { flex: b }, [f + 3]: { flex: c } }); }
  const v = a => new T.Vector3(a[0] * m, a[1], a[2]), axis = v(k.axis).normalize(), butt = v(k.butt);
  arm.gripFrame = { name, point: butt.clone().addScaledVector(axis, g.fulcrum), axis, butt, quaternion: new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), axis), fulcrum: g.fulcrum, roll: g.roll };
  return arm.gripFrame;
}
/** 스틱(뒤끝이 원점, 팁이 +y인 모형)을 손에 쥐여 준다. */
export function holdStick(arm, stick) { const f = arm.gripFrame; arm.bones.wrist.add(stick); stick.position.copy(f.butt); stick.quaternion.copy(f.quaternion); return stick; }
/** 팁이 tip에 오고 스틱이 dir 쪽을 보도록 팔 전체를 놓는다(월드 좌표). roll: 손바닥이 도는 각도, 0 아래 90 안쪽 */
export function strike(T, arm, { shoulder, swivel = 12, ...how }) { const { wrist, q } = hold(T, arm, how); return reach(arm, shoulder, wrist, q, swivel); }
/** 그때 손목이 있을 곳과 손목 뼈의 방향 */
export function hold(T, arm, { tip, dir, roll = arm.gripFrame.roll }) {
  const f = arm.gripFrame, m = arm.side === 'right' ? -1 : 1, d = dir.clone().normalize(), basis = (y, up) => { const x = new T.Vector3().crossVectors(y, up).normalize(); return new T.Matrix4().makeBasis(x, y, new T.Vector3().crossVectors(x, y)); };
  // 손 안에서 위를 보는 쪽(roll)이 월드의 위와 맞도록 스틱을 축으로 돌린다
  const inHand = basis(f.axis, new T.Vector3(sin(roll * D) * m, 0, cos(roll * D))), world = basis(d, new T.Vector3(0, 1, 0));
  const q = new T.Quaternion().setFromRotationMatrix(world.multiply(inHand.transpose())), wrist = tip.clone().addScaledVector(d, -STICK.length).sub(f.butt.clone().applyQuaternion(q));
  return { wrist, q };
}
