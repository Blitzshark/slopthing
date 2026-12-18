(function (root) {
  "use strict";
  // Imported CC0 music and restrained sampled effects. Audio starts on a gesture.
  class DungeonAudio {
    constructor({ sound = true, music = true } = {}) {
      this.sound = sound; this.music = music; this.context = null; this.hidden = false;
      this.buffers = new Map(); this.decoding = new Map(); this.voices = new Set();
      this.lastEvents = new Map(); this.scene = "dungeon"; this.musicSource = null;
      this.visibility = () => this.suspend(!!root.document?.hidden);
      root.document?.addEventListener("visibilitychange", this.visibility);
    }
    async unlock() {
      if (!this.context) {
        const Audio = root.AudioContext || root.webkitAudioContext;
        if (!Audio) return false;
        try {
          const c = this.context = new Audio({ latencyHint: "interactive" });
          this.master = c.createGain(); this.master.gain.value = .65;
          const limiter = c.createDynamicsCompressor(); limiter.threshold.value = -16;
          limiter.knee.value = 12; limiter.ratio.value = 4;
          this.master.connect(limiter); limiter.connect(c.destination);
          this.effects = c.createGain(); this.effects.connect(this.master);
          this.ambience = c.createGain(); this.ambience.connect(this.master);
          for (const id of ["sfx_swing", "sfx_magic", "sfx_metal", "sfx_wood"]) this.loadBuffer(id);
        } catch (_) { this.context = null; return false; }
      }
      try { if (this.context.state === "suspended") await this.context.resume(); } catch (_) { return false; }
      this.hidden = !!root.document?.hidden; this.updateMix();
      return this.context.state === "running";
    }
    async loadBuffer(id) {
      if (this.buffers.has(id)) return this.buffers.get(id);
      if (this.decoding.has(id)) return this.decoding.get(id);
      const c = this.context, source = root.EmberMedia?.audio?.[id];
      if (!c || !source?.data) return null;
      const promise = (async () => {
        try {
          const encoded = source.data.slice(source.data.indexOf(",") + 1), binary = root.atob(encoded);
          const bytes = Uint8Array.from(binary, ch => ch.charCodeAt(0));
          const buffer = await c.decodeAudioData(bytes.buffer);
          if (this.context === c) this.buffers.set(id, buffer);
          return buffer;
        } catch (_) { return null; }
      })();
      this.decoding.set(id, promise); return promise;
    }
    set(options = {}) {
      if (typeof options.sound === "boolean") this.sound = options.sound;
      if (typeof options.music === "boolean") this.music = options.music;
      this.updateMix(); return this;
    }
    setScene(scene) {
      const next = scene === "boss" || scene === "arena" ? "boss" : "dungeon";
      if (next !== this.scene) { this.scene = next; this.updateMix(); }
    }
    updateMix() {
      const c = this.context; if (!c || c.state === "closed") return;
      this.effects.gain.setTargetAtTime(this.sound && !this.hidden ? .5 : 0, c.currentTime, .025);
      this.ambience.gain.setTargetAtTime(this.music && !this.hidden ? .22 : 0, c.currentTime, .3);
      if (this.music) this.startMusic();
    }
    suspend(hidden) { this.hidden = !!hidden; this.updateMix(); }
    async startMusic() {
      const id = this.scene === "boss" ? "music_boss" : "music_dungeon", c = this.context;
      if (!c || this.musicSource?.id === id || this.loadingMusic === id) return;
      this.loadingMusic = id;
      const buffer = await this.loadBuffer(id);
      if (this.loadingMusic !== id || !buffer || this.context !== c || c.state === "closed") return;
      this.loadingMusic = null;
      const previous = this.musicSource, source = c.createBufferSource(), gain = c.createGain();
      source.buffer = buffer; source.loop = true; gain.gain.setValueAtTime(0, c.currentTime);
      gain.gain.linearRampToValueAtTime(1, c.currentTime + .55);
      source.connect(gain); gain.connect(this.ambience); source.start();
      this.musicSource = { id, source, gain };
      if (previous) {
        previous.gain.gain.cancelScheduledValues(c.currentTime);
        previous.gain.gain.setTargetAtTime(0, c.currentTime, .1);
        previous.source.onended = () => { previous.source.disconnect(); previous.gain.disconnect(); };
        try { previous.source.stop(c.currentTime + .55); } catch (_) {}
      }
    }
    play(id, volume = .3) {
      const c = this.context; if (!c || c.state !== "running" || !this.sound || this.hidden) return;
      const buffer = this.buffers.get(id); if (!buffer) { this.loadBuffer(id); return; }
      if (this.voices.size >= 10) { const oldest = this.voices.values().next().value; try { oldest.stop(); } catch (_) {} this.voices.delete(oldest); }
      const source = c.createBufferSource(), gain = c.createGain(), duration = Math.min(buffer.duration, 1);
      source.buffer = buffer; gain.gain.setValueAtTime(volume, c.currentTime);
      gain.gain.setTargetAtTime(.001, c.currentTime + Math.max(.04, duration - .08), .03);
      source.connect(gain); gain.connect(this.effects);
      source.onended = () => { this.voices.delete(source); source.disconnect(); gain.disconnect(); };
      this.voices.add(source); source.start(); source.stop(c.currentTime + duration);
    }
    event(event, game) {
      const e = typeof event === "string" ? { type: event } : event, c = this.context;
      if (!e || !c || !this.sound || this.hidden || c.state !== "running") return;
      const interval = e.type === "hit" ? .14 : e.type === "attack" ? .16 : .12;
      if (c.currentTime - (this.lastEvents.get(e.type) ?? -10) < interval) return;
      this.lastEvents.set(e.type, c.currentTime);
      const actor = game?.players?.[e.playerIndex ?? 0], weapon = root.DungeonData?.weapons?.[actor?.weaponId];
      if (e.type === "attack") this.play(weapon?.type === "ranged" ? "sfx_magic" : "sfx_swing", actor?.controller === "ai" ? .1 : .22);
      else if (e.type === "hit") this.play("sfx_metal", .13);
      else if (e.type === "damage" || e.type === "hurt") this.play("sfx_wood", .22);
      else if (["skill", "raceability", "heal", "levelup"].includes(e.type)) this.play("sfx_magic", .24);
      else if (["door", "chest", "paper"].includes(e.type)) this.play("sfx_wood", .18);
      else if (["item", "pickup", "equip", "puzzle"].includes(e.type)) this.play("sfx_metal", .1);
    }
    tick() {}
    dispose() {
      root.document?.removeEventListener("visibilitychange", this.visibility);
      for (const source of this.voices) { try { source.stop(); } catch (_) {} }
      this.voices.clear(); try { this.musicSource?.source.stop(); } catch (_) {}
      this.context?.close().catch(() => {}); this.context = null; this.musicSource = null;
    }
  }
  root.DungeonAudio = DungeonAudio;
})(globalThis);
