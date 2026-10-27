import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { voiceGain } from "../public/shared.js";

const processor = readFileSync(
  new URL("../public/voice-processor.js", import.meta.url),
  "utf8",
);
for (const rate of [16000, 44100, 48000, 96000]) {
  test(`voice capture resamples ${rate} Hz devices into correctly timed 16 kHz frames`, () => {
    const frames = [];
    let Capture;
    runInNewContext(processor, {
      sampleRate: rate,
      AudioWorkletProcessor: class {
        port = { postMessage: (data) => frames.push(new Int16Array(data)) };
      },
      registerProcessor: (_, implementation) => {
        Capture = implementation;
      },
    });
    const capture = new Capture(),
      length = rate * 0.8;
    for (let offset = 0; offset < length; offset += 128) {
      const input = Float32Array.from(
        { length: Math.min(128, length - offset) },
        (_, i) => Math.sin(((offset + i) * Math.PI * 2 * 440) / rate) * 0.5,
      );
      assert.equal(capture.process([[input]]), true);
    }
    assert.equal(frames.length, 20);
    assert.ok(frames.every((frame) => frame.length === 640));
    const samples = frames.flatMap((frame) => [...frame]);
    const rms =
      Math.sqrt(
        samples.reduce((sum, sample) => sum + sample * sample, 0) /
          samples.length,
      ) / 32768;
    assert.ok(rms > 0.34 && rms < 0.36);
    const crossings = samples.filter(
      (sample, i) => i > 0 && sample >= 0 && samples[i - 1] < 0,
    ).length;
    assert.ok(
      Math.abs(crossings - 352) <= 1,
      "speech pitch must survive resampling",
    );
  });
}
test("proximity volume falls with distance and cuts off beyond 32m", () => {
  const listener = { x: 0, y: 0, z: 0 };
  assert.equal(voiceGain(listener, { x: 2, z: 0 }), 1);
  assert.ok(
    voiceGain(listener, { x: 12, z: 0 }) > voiceGain(listener, { x: 24, z: 0 }),
  );
  assert.equal(voiceGain(listener, { x: 32, z: 0 }), 0);
  assert.equal(voiceGain(listener, { x: 0, y: 40, z: 0 }), 0);
  assert.equal(voiceGain(listener, null), 0);
});
