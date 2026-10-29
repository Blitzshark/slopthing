export const QUICK = {
  affirmative: "Affirmative",
  help: "Need backup",
  attackA: "Move to site A",
  attackB: "Move to site B",
  group: "Regroup",
  enemy: "Enemy spotted",
};
export function createComms({ send, selfId, keyLabel = () => "T" }) {
  const button = document.getElementById("voice-toggle"),
    status = document.getElementById("voice-status"),
    feed = document.getElementById("radio-feed"),
    menu = document.getElementById("quick-menu"),
    peers = new Map();
  let stream = null,
    enabled = false,
    talking = false,
    scope = "",
    context = null,
    capture = null,
    microphone = null,
    eligibleIds = [],
    playback = new Map(),
    iceServers = [{ urls: "stun:stun.l.google.com:19302" }];
  fetch("/rtc-config")
    .then((r) => r.json())
    .then((c) => (iceServers = c.iceServers))
    .catch(() => {});
  function close(id) {
    const p = peers.get(id);
    if (p) {
      p.pc.close();
      p.audio.remove();
      peers.delete(id);
    }
  }
  function mute() {
    for (const track of stream?.getAudioTracks() || [])
      track.enabled = enabled && talking;
    button.textContent = !enabled
      ? "ENABLE VOICE"
      : talking
        ? "TRANSMITTING"
        : `VOICE ON · HOLD ${keyLabel("voice")}`;
  }
  async function captureRelay() {
    try {
      await context.audioWorklet.addModule("/voice-capture.js");
      microphone = context.createMediaStreamSource(stream);
      capture = new AudioWorkletNode(context, "voice-capture");
      microphone.connect(capture);
      capture.connect(context.destination);
      capture.port.onmessage = (e) => {
        if (!enabled || !talking) return;
        const to = eligibleIds.filter(
          (id) => peers.get(id)?.pc.connectionState !== "connected",
        );
        if (!to.length) return;
        const bytes = new Uint8Array(e.data);
        let raw = "";
        for (const b of bytes) raw += String.fromCharCode(b);
        send({ type: "voice-audio", to, pcm: btoa(raw) });
      };
    } catch {
      status.textContent = "Direct voice active · audio relay unavailable";
    }
  }
  function playRelay(m) {
    if (!context || peers.get(m.from)?.pc.connectionState === "connected")
      return;
    try {
      const raw = atob(m.pcm);
      if (raw.length !== 1280) return;
      const data = new DataView(
          new Uint8Array([...raw].map((c) => c.charCodeAt(0))).buffer,
        ),
        buffer = context.createBuffer(1, 640, 16000),
        channel = buffer.getChannelData(0);
      for (let i = 0; i < 640; i++)
        channel[i] = data.getInt16(i * 2, true) / 32768;
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.connect(context.destination);
      const current = context.currentTime,
        previous = playback.get(m.from) || 0,
        start =
          previous > current + 0.3
            ? current + 0.06
            : Math.max(current + 0.06, previous);
      source.start(start);
      playback.set(m.from, start + 0.04);
      status.textContent = "Team voice · relay connected";
    } catch {}
  }
  async function peer(id, offer = false) {
    if (peers.has(id)) return peers.get(id);
    const pc = new RTCPeerConnection({ iceServers }),
      audio = document.createElement("audio");
    audio.autoplay = true;
    audio.dataset.peer = id;
    document.body.append(audio);
    const entry = { pc, audio, pending: [] };
    peers.set(id, entry);
    for (const track of stream.getTracks()) pc.addTrack(track, stream);
    pc.onicecandidate = (e) => {
      if (e.candidate)
        send({
          type: "voice-signal",
          to: id,
          signal: { candidate: e.candidate.toJSON() },
        });
    };
    pc.ontrack = (e) => {
      audio.srcObject = e.streams[0] || new MediaStream([e.track]);
      audio.play().catch(() => {
        status.textContent = "Click to enable received audio";
      });
    };
    pc.onconnectionstatechange = () => {
      if (["failed", "disconnected"].includes(pc.connectionState))
        status.textContent = "Team voice · using audio relay";
    };
    if (offer) {
      await pc.setLocalDescription(await pc.createOffer());
      send({
        type: "voice-signal",
        to: id,
        signal: { description: pc.localDescription.toJSON() },
      });
    }
    return entry;
  }
  button.onclick = async () => {
    if (enabled) {
      enabled = false;
      send({ type: "voice-join", enabled: false });
      for (const id of peers.keys()) close(id);
      for (const t of stream?.getTracks() || []) t.stop();
      stream = null;
      capture?.disconnect();
      microphone?.disconnect();
      context?.close().catch(() => {});
      context = null;
      eligibleIds = [];
      playback.clear();
      mute();
      status.textContent = "";
      return;
    }
    try {
      if (!navigator.mediaDevices?.getUserMedia)
        throw Error("Voice requires HTTPS and microphone access");
      context = new AudioContext();
      await context.resume();
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      enabled = true;
      await captureRelay();
      send({ type: "voice-join", enabled: true });
      status.textContent = "Team voice · push to talk";
      mute();
    } catch (e) {
      context?.close().catch(() => {});
      context = null;
      status.textContent =
        e.message === "Permission denied"
          ? "Microphone permission denied"
          : e.message;
    }
  };
  document.getElementById("quick-toggle").onclick = () =>
    (menu.hidden = !menu.hidden);
  for (const [command, text] of Object.entries(QUICK)) {
    const b = document.createElement("button");
    b.textContent = Object.keys(QUICK).indexOf(command) + 1 + " · " + text;
    b.onclick = () => {
      send({ type: "quick", command });
      menu.hidden = true;
    };
    menu.append(b);
  }
  return {
    choose(code) {
      if (menu.hidden || !/^Digit[1-6]$/.test(code)) return false;
      send({
        type: "quick",
        command: Object.keys(QUICK)[Number(code.slice(-1)) - 1],
      });
      menu.hidden = true;
      return true;
    },
    talk(value) {
      talking = value;
      mute();
    },
    toggleQuick() {
      menu.hidden = !menu.hidden;
    },
    message(m) {
      if (m.type === "voice-audio" && enabled) playRelay(m);
      if (m.type === "quick" && QUICK[m.command]) {
        const row = document.createElement("p");
        row.textContent = `${m.username} · ${QUICK[m.command]}`;
        feed.append(row);
        setTimeout(() => row.remove(), 5000);
      }
      if (m.type === "voice-signal" && enabled) {
        (async () => {
          const p = await peer(m.from);
          if (m.signal.description) {
            await p.pc.setRemoteDescription(m.signal.description);
            for (const c of p.pending) await p.pc.addIceCandidate(c);
            p.pending = [];
            if (m.signal.description.type === "offer") {
              await p.pc.setLocalDescription(await p.pc.createAnswer());
              send({
                type: "voice-signal",
                to: m.from,
                signal: { description: p.pc.localDescription.toJSON() },
              });
            }
          } else if (m.signal.candidate) {
            if (p.pc.remoteDescription)
              await p.pc.addIceCandidate(m.signal.candidate);
            else p.pending.push(m.signal.candidate);
          }
        })().catch(
          () => (status.textContent = "Team voice · using audio relay"),
        );
      }
    },
    update(players, local) {
      if (!enabled) return;
      const nextScope = `${local.team}:${local.inLobby}`;
      if (scope !== nextScope) {
        for (const id of peers.keys()) close(id);
        scope = nextScope;
      }
      const eligible = players.filter(
        (p) =>
          p.id !== selfId() &&
          !p.isBot &&
          p.voice &&
          (p.inLobby || p.team === local.team) &&
          p.inLobby === local.inLobby,
      );
      eligibleIds = eligible.map((p) => p.id);
      for (const id of peers.keys())
        if (!eligible.some((p) => p.id === id)) close(id);
      for (const p of eligible)
        if (!peers.has(p.id) && selfId() < p.id)
          peer(p.id, true).catch(
            () => (status.textContent = "Team voice · using audio relay"),
          );
    },
  };
}
