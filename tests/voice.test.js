import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
const source = readFileSync(
  new URL("../public/voice-processor.js", import.meta.url),
  "utf8",
);
for (const rate of [16000, 44100, 48000, 96000])
  test(`voice capture at ${rate} Hz produces timed, non-silent 16 kHz frames`, () => {
    const frames = [];
    let Capture;
    runInNewContext(source, {
      sampleRate: rate,
      AudioWorkletProcessor: class {
        port = { postMessage: (buffer) => frames.push(new Int16Array(buffer)) };
      },
      registerProcessor: (_, Implementation) => (Capture = Implementation),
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
    assert.ok(frames.every((f) => f.length === 640));
    const samples = frames.flatMap((f) => [...f]),
      rms =
        Math.sqrt(samples.reduce((sum, s) => sum + s * s, 0) / samples.length) /
        32768;
    assert.ok(rms > 0.34 && rms < 0.36);
  });
