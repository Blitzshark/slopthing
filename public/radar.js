import { MAPS } from "./maps.js";
export function drawMap(
  c,
  id,
  width,
  height,
  { players = [], self = null, observer = false } = {},
) {
  const map = MAPS[id] || MAPS.training,
    span = id === "training" ? 96 : 76,
    scale = Math.min(width, height) / span,
    xy = (x, z) => [width / 2 + x * scale, height / 2 + z * scale];
  c.clearRect(0, 0, width, height);
  c.fillStyle = "#101e28";
  c.fillRect(0, 0, width, height);
  c.strokeStyle = "#283b47";
  c.lineWidth = 0.5;
  for (let n = -32; n <= 32; n += 8) {
    c.beginPath();
    c.moveTo(...xy(n, -36));
    c.lineTo(...xy(n, 36));
    c.moveTo(...xy(-36, n));
    c.lineTo(...xy(36, n));
    c.stroke();
  }
  for (const b of map.boxes) {
    if (b.base > 1.8) {
      c.strokeStyle = "#71908a55";
      c.strokeRect(
        ...xy(b.x - b.w / 2, b.z - b.d / 2),
        b.w * scale,
        b.d * scale,
      );
      continue;
    }
    c.fillStyle = b.h < 2 ? "#6d7c78" : "#8b999b";
    c.fillRect(...xy(b.x - b.w / 2, b.z - b.d / 2), b.w * scale, b.d * scale);
  }
  if (id !== "training") {
    map.sites.forEach(([x, z], i) => {
      const p = xy(x, z);
      c.fillStyle = "#dfc478";
      c.font = `bold ${Math.max(10, width * 0.065)}px Arial`;
      c.textAlign = "center";
      c.fillText(i ? "B" : "A", p[0], p[1] + 4);
    });
  }
  for (const p of players) {
    if (p.health <= 0 || p.spectating || p.mapId !== id) continue;
    if (p.id !== self?.id && !observer && !p.inLobby && p.team !== self?.team)
      continue;
    const [x, y] = xy(p.x, p.z);
    c.fillStyle =
      p.id === self?.id
        ? "#ffffff"
        : p.kind === "bot"
          ? "#de8273"
          : p.team === 1
            ? "#ed9c87"
            : "#7bc8e4";
    c.beginPath();
    c.arc(x, y, p.id === self?.id ? 3.5 : 2.5, 0, Math.PI * 2);
    c.fill();
  }
  if (self) {
    const [x, y] = xy(self.x, self.z);
    c.save();
    c.translate(x, y);
    c.rotate(-(self.yaw || 0));
    c.fillStyle = "#fff";
    c.beginPath();
    c.moveTo(0, -8);
    c.lineTo(-3, -3);
    c.lineTo(3, -3);
    c.fill();
    c.restore();
  }
}
export function createRadar() {
  const canvas = document.getElementById("radar"),
    c = canvas.getContext("2d"),
    label = document.getElementById("radar-label");
  let previous = -1;
  return {
    update(time, id, players, self, observer) {
      if (time - previous < 0.12) return;
      previous = time;
      drawMap(c, id, canvas.width, canvas.height, { players, self, observer });
      const nearest = (MAPS[id]?.callouts || [])
        .map((p) => ({
          ...p,
          distance: Math.hypot(p.x - self.x, p.z - self.z),
        }))
        .sort((a, b) => a.distance - b.distance)[0];
      label.textContent =
        nearest && nearest.distance < 13 ? nearest.name : MAPS[id]?.name || "";
    },
  };
}
