// Original generative ambient score. No downloads or third-party recordings.
export function createAmbientMusic() {
  let context = null,
    gain = null,
    timer = null,
    next = 0,
    beat = 0,
    enabled = true,
    volume = 0.18;
  const chords = [
    [146.83, 174.61, 220],
    [130.81, 164.81, 196],
    [116.54, 146.83, 174.61],
    [130.81, 174.61, 220],
  ];
  function tone(freq, at, length, level, type = "sine") {
    const osc = context.createOscillator(),
      envelope = context.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    envelope.gain.setValueAtTime(0, at);
    envelope.gain.linearRampToValueAtTime(level, at + 0.3);
    envelope.gain.exponentialRampToValueAtTime(0.0001, at + length);
    osc.connect(envelope);
    envelope.connect(gain);
    osc.start(at);
    osc.stop(at + length + 0.1);
    osc.onended = () => {
      osc.disconnect();
      envelope.disconnect();
    };
  }
  function schedule() {
    if (!context || context.state !== "running") return;
    if (next < context.currentTime) next = context.currentTime + 0.1;
    while (next < context.currentTime + 1) {
      const chord = chords[Math.floor(beat / 8) % 4];
      if (beat % 8 === 0) for (const freq of chord) tone(freq, next, 7, 0.045);
      if (beat % 2 === 0)
        tone(chord[(beat / 2) % 3] * 2, next, 2.6, 0.024, "triangle");
      next += 0.9;
      beat++;
    }
  }
  async function start() {
    if (!enabled) return;
    try {
      if (!context) {
        context = new AudioContext();
        gain = context.createGain();
        gain.gain.value = volume;
        gain.connect(context.destination);
        next = context.currentTime + 0.1;
        timer = setInterval(schedule, 300);
      }
      await context.resume();
      schedule();
    } catch {
      /* A later explicit gesture can enable audio. */
    }
  }
  function settings(value = {}) {
    if (typeof value.music === "boolean") enabled = value.music;
    if (Number.isFinite(value.musicVolume))
      volume = Math.max(0, Math.min(1, value.musicVolume));
    if (gain)
      gain.gain.setTargetAtTime(enabled ? volume : 0, context.currentTime, 0.2);
    if (!enabled && context) context.suspend().catch(() => {});
    return { music: enabled, musicVolume: volume };
  }
  return {
    start,
    settings,
    state: () => ({ music: enabled, musicVolume: volume }),
    async pause() {
      if (context) await context.suspend();
    },
    destroy() {
      clearInterval(timer);
      context?.close();
    },
  };
}
