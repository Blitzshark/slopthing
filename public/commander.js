(function (root) {
  "use strict";
  const lines = {
    intro: "Commander Hale here. Set your towers. We hold this road.",
    wave: "Wave incoming. Watch the bends.",
    armor: "Armored targets. Bring heavy damage to the front.",
    air: "Aircraft spotted. Check your air coverage.",
    hidden: "Hidden movement. Get detection on the road.",
    boss: "Boss approaching. Save your strongest attacks.",
    elite: "Heavy escort inbound. Do not let it reach the base.",
    bossdown: "Boss is down. Stay on your stations.",
    damage: "The base is taking hits. Reinforce the last bend.",
    clear: "Wave clear. Spend that cash and cover the gaps.",
    endless: "Endless is escalating. They get stronger every wave.",
    lost: "Defenses lost. We will regroup.",
    won: "Road secured. Good work, everyone.",
  };
  function select(event, g) {
    if (event.type === "wave") {
      if ((g.mode === "endurance" || g.endless) && g.wave % 10 === 0)
        return { id: "endless", priority: 3 };
      if (g.queue.some((k) => k === "boss")) return { id: "boss", priority: 3 };
      if (g.queue.some((k) => ["bastion", "bulwark", "brood"].includes(k)))
        return { id: "elite", priority: 2 };
      if (g.queue.some((k) => ["stalker", "specter"].includes(k)))
        return { id: "hidden", priority: 2 };
      if (g.queue.some((k) => ["air", "bomber", "aegis"].includes(k)))
        return { id: "air", priority: 2 };
      if (g.queue.includes("armored") && g.wave < 8)
        return { id: "armor", priority: 2 };
      return { id: "wave", priority: 1 };
    }
    return event.type === "leak"
      ? { id: "damage", priority: 4 }
      : event.type === "clear"
        ? { id: "clear", priority: 1 }
        : event.type === "over"
          ? { id: "lost", priority: 5 }
          : null;
  }
  function portrait(g, time, talking) {
    g.clearRect(0, 0, 92, 92);
    const grad = g.createLinearGradient(0, 0, 92, 92);
    grad.addColorStop(0, "#37545d");
    grad.addColorStop(1, "#122c36");
    g.fillStyle = grad;
    g.fillRect(0, 0, 92, 92);
    g.fillStyle = "#627065";
    g.beginPath();
    g.moveTo(8, 92);
    g.quadraticCurveTo(17, 58, 46, 62);
    g.quadraticCurveTo(77, 58, 85, 92);
    g.fill();
    g.fillStyle = "#c8ac8c";
    g.beginPath();
    g.ellipse(46, 42, 20, 26, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#73816d";
    g.beginPath();
    g.moveTo(23, 29);
    g.lineTo(29, 9);
    g.quadraticCurveTo(46, 0, 65, 11);
    g.lineTo(71, 30);
    g.closePath();
    g.fill();
    g.fillStyle = "#2b4144";
    g.fillRect(22, 27, 50, 7);
    g.fillStyle = "#dfc183";
    g.fillRect(43, 15, 7, 7);
    g.strokeStyle = "#53574c";
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(33, 39);
    g.lineTo(42, 37);
    g.moveTo(51, 37);
    g.lineTo(60, 39);
    g.stroke();
    g.fillStyle = "#203c42";
    g.fillRect(35, 41, 5, 3);
    g.fillRect(53, 41, 5, 3);
    g.strokeStyle = "#8c745e";
    g.lineWidth = 1.6;
    g.beginPath();
    g.moveTo(47, 43);
    g.lineTo(44, 52);
    g.lineTo(50, 52);
    g.stroke();
    g.fillStyle = "#755746";
    g.beginPath();
    g.ellipse(
      47,
      60,
      6,
      talking ? 2 + Math.abs(Math.sin(time * 0.018)) * 3 : 1,
      0,
      0,
      Math.PI * 2,
    );
    g.fill();
    g.strokeStyle = "#273f48";
    g.lineWidth = 5;
    g.beginPath();
    g.arc(46, 39, 25, Math.PI, Math.PI * 2);
    g.stroke();
    g.fillStyle = "#253c44";
    g.fillRect(18, 35, 9, 21);
    g.fillRect(65, 35, 9, 21);
    g.strokeStyle = "#b7bba4";
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(70, 48);
    g.quadraticCurveTo(68, 65, 57, 64);
    g.stroke();
    g.fillStyle = "#273d44";
    g.fillRect(52, 61, 9, 5);
    for (let i = 0; i < 3; i++) {
      g.fillStyle = "#e4c991";
      g.fillRect(12 + i * 6, 81 - i * 2, 4, 3);
    }
  }
  function create({ assets, card, caption, face, enabled }) {
    let audio = null,
      current = null,
      until = 0,
      last = -1e9,
      blocked = false;
    const seen = new Map();
    function stop() {
      if (audio) audio.pause();
      audio = null;
      current = null;
      card.hidden = true;
    }
    function say(id, priority = 1, now = performance.now()) {
      if (
        !lines[id] ||
        now - (seen.get(id) ?? -1e9) < (priority >= 4 ? 12000 : 9000)
      )
        return false;
      if (
        now < until &&
        priority <= (current?.priority || 0) &&
        now - last < 6000
      )
        return false;
      if (audio) audio.pause();
      audio = null;
      current = { id, priority };
      last = now;
      until = now + 6500;
      seen.set(id, now);
      card.hidden = false;
      caption.textContent = lines[id];
      const src = assets.sounds["commander_" + id];
      if (src && enabled()) {
        audio = new Audio(src);
        audio.volume = 0.65;
        audio.play().catch(() => {});
      }
      return true;
    }
    return {
      say,
      stop,
      event(e, g) {
        const q = select(e, g);
        if (q) say(q.id, q.priority);
      },
      reset() {
        stop();
        seen.clear();
        last = -1e9;
        say("intro", 2);
      },
      update(now, suspended) {
        if (!current) return;
        if (now >= until) {
          stop();
          return;
        }
        const pause = !!suspended || !enabled();
        if (audio && pause && !blocked) audio.pause();
        if (audio && !pause && blocked) audio.play().catch(() => {});
        blocked = pause;
        portrait(face.getContext("2d"), now, !!audio && !audio.paused);
        card.classList.toggle("talking", !!audio && !audio.paused);
      },
    };
  }
  const api = { lines, select, portrait, create };
  root.GridCommander = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(globalThis);
