// 닳은 자국을 화면 뒤에서 셈한다. 치는 순간에 화면이 멈칫하지 않는다.
import { cast } from './wear.js';
onmessage = ({ data: { key, kind, o } }) => { const { fields, ...out } = cast(kind, o); postMessage({ key, out }, [out.height.data.buffer, out.stain.data.buffer]); };
