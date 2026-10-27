// The device may run at 44.1/48 kHz. Always send 40 ms mono frames at 16 kHz.
class VoiceCapture extends AudioWorkletProcessor {
  constructor() {
    super();
    this.samples = new Int16Array(640);
    this.offset = 0;
    this.ratio = sampleRate / 16000;
    this.phase = 0;
    this.sum = 0;
  }
  process(inputs) {
    const input = inputs[0]?.[0];
    if (!input) return true;
    for (const value of input) {
      let remaining = 1;
      while (remaining > 1e-8) {
        const weight = Math.min(remaining, this.ratio - this.phase);
        this.sum += value * weight;
        this.phase += weight;
        remaining -= weight;
        if (this.phase >= this.ratio - 1e-8) {
          this.samples[this.offset++] = Math.round(
            Math.max(-1, Math.min(1, this.sum / this.ratio)) * 32767,
          );
          this.phase = 0;
          this.sum = 0;
          if (this.offset === this.samples.length) {
            this.port.postMessage(this.samples.buffer, [this.samples.buffer]);
            this.samples = new Int16Array(640);
            this.offset = 0;
          }
        }
      }
    }
    return true;
  }
}
registerProcessor("voice-capture", VoiceCapture);
