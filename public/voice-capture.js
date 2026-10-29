// Downsample microphone input to 16 kHz mono, 40 ms PCM packets for relay fallback.
class VoiceCapture extends AudioWorkletProcessor {
  constructor() {
    super();
    this.samples = new Int16Array(640);
    this.index = 0;
    this.phase = 0;
  }
  process(inputs) {
    const channel = inputs[0]?.[0];
    if (channel)
      for (const value of channel) {
        this.phase += 16000;
        if (this.phase >= sampleRate) {
          this.phase -= sampleRate;
          this.samples[this.index++] = Math.round(
            Math.max(-1, Math.min(1, value)) * 32767,
          );
          if (this.index === 640) {
            this.port.postMessage(this.samples.buffer, [this.samples.buffer]);
            this.samples = new Int16Array(640);
            this.index = 0;
          }
        }
      }
    return true;
  }
}
registerProcessor("voice-capture", VoiceCapture);
