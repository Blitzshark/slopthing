import { clamp, collides } from "./shared.js";
export function sampleMotion(samples, time) {
  if (!samples.length) return null;
  let a = samples[0],
    b = a;
  for (let i = 1; i < samples.length; i++) {
    b = samples[i];
    if (b.time >= time) break;
    a = b;
  }
  const t = a === b ? 0 : clamp((time - a.time) / (b.time - a.time), 0, 1),
    mix = (k) => a[k] + (b[k] - a[k]) * t;
  const yaw =
    a.yaw + Math.atan2(Math.sin(b.yaw - a.yaw), Math.cos(b.yaw - a.yaw)) * t;
  const result = {
    x: mix("x"),
    y: mix("y"),
    z: mix("z"),
    yaw,
    pitch: mix("pitch"),
    vx: mix("vx"),
    vz: mix("vz"),
  };
  if (time > b.time) {
    const lead = clamp((time - b.time) / 1000, 0, 0.06);
    result.x += b.vx * lead;
    result.z += b.vz * lead;
    result.y += b.vy * lead;
  }
  return result;
}
export function correctionTarget(self, latency, map) {
  const lead = clamp(latency / 2000 + 0.016, 0, 0.1),
    x = self.x + self.vx * lead,
    z = self.z + self.vz * lead;
  return collides(map, x, self.y, z) ? { x: self.x, z: self.z } : { x, z };
}
