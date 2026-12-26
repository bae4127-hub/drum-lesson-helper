// 소리를 화면 뒤에서 셈한다.
import { plate, drum } from './voice.js';
onmessage = ({ data: { id, kind, shape, at, options } }) => { const out = kind === 'plate' ? plate(shape, at, options) : drum(shape, options); postMessage({ id, out }, [out.buffer]); };
