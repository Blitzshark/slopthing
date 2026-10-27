// Mono 16 kHz voice frames travel over the existing TLS WebSocket. This also
// works on networks and browsers that prohibit direct peer-to-peer UDP.
export function voiceChat({ send, sendAudio, notify, onStatus }) {
  let stream = null,
    context = null,
    capture = null,
    source = null,
    silent = null,
    starting = false;
  const speakers = new Map();
  function status() {
    if (!stream) return onStatus("");
    const active = [...speakers.values()].filter(
      (p) => performance.now() - p.last < 1500,
    ).length;
    onStatus(`Mic on${active ? ` · ${active} speaking` : ""}`);
  }
  setInterval(status, 500);
  function remove(id) {
    const p = speakers.get(id);
    if (p) {
      p.gain.disconnect();
      speakers.delete(id);
    }
  }
  async function stop() {
    send({ type: "voice", enabled: false });
    capture?.disconnect();
    source?.disconnect();
    silent?.disconnect();
    if (capture) capture.port.onmessage = null;
    stream?.getTracks().forEach((t) => t.stop());
    stream = null;
    for (const id of [...speakers.keys()]) remove(id);
    if (context) {
      await context.close().catch(() => {});
      context = null;
    }
    capture = null;
    source = null;
    silent = null;
    status();
  }
  async function toggle() {
    if (starting) return false;
    if (stream) {
      await stop();
      return false;
    }
    starting = true;
    try {
      if (!navigator.mediaDevices?.getUserMedia)
        throw Error("Voice requires HTTPS and microphone permission.");
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      context = new AudioContext({
        sampleRate: 16000,
        latencyHint: "interactive",
      });
      await context.resume();
      await context.audioWorklet.addModule("/voice-processor.js");
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          channelCount: 1,
        },
        video: false,
      });
      source = context.createMediaStreamSource(stream);
      capture = new AudioWorkletNode(context, "voice-capture");
      silent = context.createGain();
      silent.gain.value = 0;
      capture.port.onmessage = (e) => {
        if (stream) sendAudio(e.data);
      };
      source.connect(capture);
      capture.connect(silent);
      silent.connect(context.destination);
      send({ type: "voice", enabled: true });
      status();
      return true;
    } catch (e) {
      notify(
        e.name === "NotAllowedError"
          ? "Allow microphone access in your browser to use voice chat."
          : e.message,
      );
      await stop();
      return false;
    } finally {
      starting = false;
    }
  }
  function receive(data) {
    if (
      !stream ||
      !context ||
      context.state === "closed" ||
      data.byteLength < 38
    )
      return;
    const id = new TextDecoder().decode(new Uint8Array(data, 0, 36));
    const samples = new Int16Array(data.slice(36));
    let speaker = speakers.get(id);
    if (!speaker) {
      const gain = context.createGain();
      gain.gain.value = 0.8;
      gain.connect(context.destination);
      speaker = { gain, next: 0, last: 0 };
      speakers.set(id, speaker);
    }
    speaker.last = performance.now();
    const buffer = context.createBuffer(1, samples.length, 16000),
      channel = buffer.getChannelData(0);
    for (let i = 0; i < samples.length; i++) channel[i] = samples[i] / 32768;
    if (
      speaker.next < context.currentTime ||
      speaker.next > context.currentTime + 0.3
    )
      speaker.next = context.currentTime + 0.06;
    const audio = context.createBufferSource();
    audio.buffer = buffer;
    audio.connect(speaker.gain);
    audio.start(speaker.next);
    speaker.next += buffer.duration;
    audio.onended = () => audio.disconnect();
  }
  return {
    toggle,
    receive,
    remove,
    stop,
    sync(players) {
      const ids = new Set(players.filter((p) => p.voice).map((p) => p.id));
      for (const id of speakers.keys()) if (!ids.has(id)) remove(id);
    },
    reconnect() {
      for (const id of [...speakers.keys()]) remove(id);
      if (stream) send({ type: "voice", enabled: true });
    },
    enabled: () => !!stream,
  };
}
