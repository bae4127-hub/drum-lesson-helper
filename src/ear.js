// 마이크 소리를 빠짐없이 모아 화면 쪽으로 넘긴다. 소리 스레드에서 따로 돈다.
const SIZE = 1024;
registerProcessor('ear', class extends AudioWorkletProcessor {
  box = new Float32Array(SIZE);
  n = 0;
  process([[x]]) {
    if (!x) return true;
    this.box.set(x, this.n);
    this.n += x.length;
    if (this.n + x.length > SIZE) { this.port.postMessage(this.box.slice(0, this.n)); this.n = 0; }
    return true;
  }
});
