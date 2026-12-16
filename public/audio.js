(function (root) {
  "use strict";

  // Creating this class never starts audio. Call unlock() from a user gesture.
  // Every sound and the ambient loop are synthesized locally.
  class DungeonAudio {
    constructor({ sound = true, music = false } = {}) {
      this.sound = !!sound;
      this.music = !!music;
      this.context = null;
      this.hidden = false;
      this.voices = new Set();
      this.lastEvents = new Map();
      this.musicSource = null;
      this.visibility = () => this.suspend(!!root.document?.hidden);
      root.document?.addEventListener("visibilitychange", this.visibility);
    }

    async unlock() {
      if (!this.context) {
        const Context = root.AudioContext || root.webkitAudioContext;
        if (!Context) return false;
        try {
          const c = (this.context = new Context({
            latencyHint: "interactive",
          }));
          this.master = c.createGain();
          this.master.gain.value = 0.8;
          const limiter = c.createDynamicsCompressor();
          limiter.threshold.value = -16;
          limiter.knee.value = 14;
          limiter.ratio.value = 4;
          limiter.attack.value = 0.005;
          limiter.release.value = 0.16;
          this.master.connect(limiter);
          limiter.connect(c.destination);
          this.effects = c.createGain();
          this.effects.gain.value = this.sound ? 0.66 : 0;
          this.effects.connect(this.master);
          this.ambience = c.createGain();
          this.ambience.gain.value = this.music ? 0.15 : 0;
          this.ambience.connect(this.master);
          this.noise = c.createBuffer(
            1,
            Math.ceil(c.sampleRate * 0.4),
            c.sampleRate,
          );
          const samples = this.noise.getChannelData(0);
          let seed = 17342,
            previous = 0;
          for (let i = 0; i < samples.length; i++) {
            seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
            previous = previous * 0.3 + (seed / 2147483648 - 1) * 0.7;
            samples[i] = previous;
          }
        } catch (_) {
          this.context = null;
          return false;
        }
      }
      const c = this.context;
      if (c.state === "suspended") {
        try {
          await c.resume();
        } catch (_) {
          return false;
        }
      }
      this.suspend(!!root.document?.hidden);
      this.updateMix();
      return c.state === "running";
    }

    set(options = {}) {
      if (typeof options.sound === "boolean") this.sound = options.sound;
      if (typeof options.music === "boolean") this.music = options.music;
      this.updateMix();
      return this;
    }

    updateMix() {
      const c = this.context;
      if (!c || c.state === "closed") return;
      const t = c.currentTime;
      this.effects.gain.setTargetAtTime(
        this.sound && !this.hidden ? 0.66 : 0,
        t,
        0.015,
      );
      this.ambience.gain.setTargetAtTime(
        this.music && !this.hidden ? 0.15 : 0,
        t,
        0.35,
      );
      if (this.music && !this.musicSource) this.startMusic();
    }

    suspend(hidden) {
      this.hidden = !!hidden;
      this.updateMix();
    }

    startMusic() {
      const c = this.context;
      if (!c || this.musicSource) return;
      // Seamless 32-second A-minor pad and sparse bells, rendered once into a
      // looping buffer. No timers, downloads, or runtime scheduler are needed.
      const rate = 22050,
        seconds = 32;
      const buffer = c.createBuffer(1, rate * seconds, rate);
      const samples = buffer.getChannelData(0);
      const add = (at, duration, frequency, amplitude, bell = false) => {
        const count = Math.ceil(duration * rate),
          start = Math.round(at * rate);
        for (let i = 0; i < count; i++) {
          const t = i / rate,
            progress = t / duration;
          const envelope = bell
            ? Math.min(1, t / 0.015) *
              Math.exp(-t * 1.5) *
              Math.min(1, (duration - t) / 0.2)
            : Math.sin(Math.PI * progress) ** 2;
          const phase = t * frequency * Math.PI * 2;
          const wave = bell
            ? Math.sin(phase) + Math.sin(phase * 2) * 0.12
            : Math.sin(phase) + Math.sin(phase * 2.002) * 0.1;
          samples[(start + i) % samples.length] += wave * envelope * amplitude;
        }
      };
      const chords = [
        [110, 164.8138, 220],
        [98, 146.8324, 196],
        [87.3071, 130.8128, 174.6141],
        [98, 146.8324, 196],
      ];
      chords.forEach((chord, index) =>
        chord.forEach((frequency) => add(index * 8, 10, frequency, 0.055)),
      );
      [440, 523.2511, 659.2551, 587.3295, 523.2511, 392, 440, 329.6276].forEach(
        (frequency, index) => add(index * 4 + 0.8, 4.2, frequency, 0.035, true),
      );
      const source = c.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      source.connect(this.ambience);
      source.start();
      this.musicSource = source;
    }

    // Optional frame-based hook; the music loop itself needs no ticking.
    tick() {}

    voice(source, envelope, output, duration, at, amplitude) {
      const gain = envelope.gain;
      gain.setValueAtTime(0, at);
      gain.linearRampToValueAtTime(amplitude, at + 0.006);
      gain.exponentialRampToValueAtTime(
        0.0001,
        at + Math.max(0.012, duration - 0.012),
      );
      gain.linearRampToValueAtTime(0, at + duration);
      source.connect(envelope);
      envelope.connect(output || this.effects);
      this.voices.add(source);
      source.onended = () => {
        source.disconnect();
        envelope.disconnect();
        if (output) output.disconnect();
        this.voices.delete(source);
      };
      source.start(at);
      source.stop(at + duration + 0.01);
    }

    tone(
      frequency,
      duration = 0.2,
      amplitude = 0.06,
      delay = 0,
      endFrequency = frequency,
      type = "sine",
      pan = 0,
    ) {
      if (this.voices.size >= 48) return;
      const c = this.context,
        at = c.currentTime + delay;
      const oscillator = c.createOscillator();
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(frequency, at);
      oscillator.frequency.exponentialRampToValueAtTime(
        Math.max(25, endFrequency),
        at + duration,
      );
      let output;
      if (c.createStereoPanner && pan) {
        output = c.createStereoPanner();
        output.pan.value = Math.max(-1, Math.min(1, pan));
        output.connect(this.effects);
      }
      this.voice(oscillator, c.createGain(), output, duration, at, amplitude);
    }

    rustle(frequency = 800, duration = 0.08, amplitude = 0.07, delay = 0) {
      if (this.voices.size >= 48) return;
      const c = this.context,
        at = c.currentTime + delay;
      const source = c.createBufferSource();
      source.buffer = this.noise;
      const filter = c.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = frequency;
      filter.Q.value = 0.4;
      filter.connect(this.effects);
      this.voice(source, c.createGain(), filter, duration, at, amplitude);
    }

    event(event) {
      const e = typeof event === "string" ? { type: event } : event;
      const c = this.context;
      if (!e || !this.sound || this.hidden || !c || c.state !== "running")
        return;
      const cooldown = {
        attack: 0.065,
        hit: 0.045,
        hurt: 0.12,
        kill: 0.06,
        loot: 0.06,
        room: 0.3,
        bossphase: 0.5,
        skill: 0.16,
      };
      const now = c.currentTime,
        last = this.lastEvents.get(e.type) ?? -Infinity;
      if (now - last < (cooldown[e.type] || 0.04)) return;
      this.lastEvents.set(e.type, now);
      const volume =
        typeof e.volume === "number" ? Math.max(0, Math.min(1.2, e.volume)) : 1;
      const tone = (f, duration, amp, delay = 0, end = f, type = "sine") =>
        this.tone(f, duration, amp * volume, delay, end, type, e.pan || 0);
      const melody = (
        notes,
        spacing = 0.1,
        duration = 0.25,
        amplitude = 0.045,
      ) => notes.forEach((f, i) => tone(f, duration, amplitude, i * spacing));
      const rustle = (f, duration, amp, delay = 0) =>
        this.rustle(f, duration, amp * volume, delay);
      switch (e.type) {
        case "attack":
          if (
            /mage|wizzard|wizard|magic/.test(
              String(e.class || e.hero || e.kind || ""),
            )
          ) {
            tone(360, 0.18, 0.045, 0, 800, "triangle");
          } else {
            tone(250, 0.095, 0.045, 0, 100, "triangle");
            rustle(1800, 0.07, 0.045);
          }
          break;
        case "hit":
          tone(540, 0.085, 0.043, 0, 210, "triangle");
          rustle(1100, 0.055, 0.05);
          break;
        case "hurt":
          tone(170, 0.22, 0.075, 0, 85, "triangle");
          rustle(550, 0.12, 0.075);
          break;
        case "kill":
          melody(
            e.boss ? [392, 523.2511, 659.2551] : [392, 293.6648],
            0.055,
            0.14,
            0.035,
          );
          break;
        case "loot":
          melody([880, 1318.51], 0.065, 0.18, 0.035);
          break;
        case "item":
          melody([659.2551, 880, 1046.502], 0.075, 0.28, 0.04);
          break;
        case "puzzle":
          melody([329.6276, 440, 523.2511, 659.2551], 0.11, 0.4);
          break;
        case "door":
          tone(135, 0.23, 0.055, 0, 65, "triangle");
          rustle(420, 0.16, 0.055);
          tone(95, 0.12, 0.04, 0.16, 65);
          break;
        case "room":
          tone(220, 0.9, 0.027);
          tone(440, 0.65, 0.025, 0.1);
          break;
        case "bossphase":
          tone(110, 1.1, 0.065);
          tone(116.5409, 0.8, 0.03, 0.12);
          tone(220, 0.55, 0.035, 0.3);
          break;
        case "skill":
          tone(220, 0.3, 0.055, 0, 880, "triangle");
          melody([440, 659.2551, 880], 0.08, 0.3, 0.03);
          break;
        case "heal":
          melody([523.2511, 659.2551, 783.9909], 0.1, 0.55, 0.04);
          break;
        case "levelup":
          melody([440, 523.2511, 659.2551, 880], 0.11, 0.5, 0.045);
          tone(220, 0.8, 0.025, 0.33);
          break;
        case "death":
          melody([220, 174.6141, 130.8128, 110], 0.2, 0.65, 0.05);
          break;
        case "win":
          melody(
            [261.6256, 329.6276, 391.9954, 523.2511, 659.2551],
            0.13,
            0.7,
            0.045,
          );
          tone(261.6256, 1.1, 0.03, 0.52);
          tone(391.9954, 1.1, 0.025, 0.52);
          break;
      }
    }

    dispose() {
      root.document?.removeEventListener("visibilitychange", this.visibility);
      for (const source of this.voices) {
        try {
          source.stop();
        } catch (_) {}
      }
      this.voices.clear();
      if (this.musicSource) {
        try {
          this.musicSource.stop();
        } catch (_) {}
        this.musicSource = null;
      }
      this.context?.close().catch(() => {});
      this.context = null;
    }
  }

  root.DungeonAudio = DungeonAudio;
})(globalThis);
