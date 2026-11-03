import * as T from "three";
import { clampCamera, shotDistance } from "./combat.js";
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const TITLES = {
  p: "LAST WORD",
  n: "BREACH COMPLETE",
  b: "SILENT VERDICT",
  r: "FINAL SALVO",
  q: "ROYAL DECREE",
  k: "SOVEREIGN JUDGEMENT",
};
export class ExecutionDirector {
  constructor(root) {
    this.root = root;
    this.effects = new T.Group();
    root.add(this.effects);
    this.current = null;
    this.fired = false;
  }
  clear() {
    for (const m of [...this.effects.children]) {
      m.geometry?.dispose();
      m.material?.dispose();
      this.effects.remove(m);
    }
    this.current = null;
    this.fired = false;
  }
  update(duel, avatars, camera, clock) {
    const e = duel.execution,
      id = duel.arena.id + ":" + e.start;
    if (this.current !== id) {
      this.clear();
      this.current = id;
      this.fired = false;
    }
    const t = Math.max(0, Math.min(4.2, clock - e.start)),
      winner = duel.players[e.winner],
      loser = duel.players[e.loser],
      wp = V(winner.x, winner.y, winner.z),
      lp = V(loser.x, loser.y, loser.z),
      aim = lp.clone().sub(wp).setY(0).normalize(),
      side = V(-aim.z, 0, aim.x),
      strike = { p: 1.25, n: 1.05, b: 1.65, r: 1.25, q: 1.25, k: 1.4 }[e.style],
      fall = T.MathUtils.smoothstep(t, strike, strike + 1.1),
      win = avatars.get(e.winner)?.root,
      lose = avatars.get(e.loser)?.root;
    if (win) {
      win.visible = true;
      win.position.copy(wp);
      win.rotation.set(0, Math.atan2(-aim.x, -aim.z), 0);
      win.scale.y = 1.1;
      const gun = win.children.find((c) => c.userData.executionGun);
      if (gun) {
        const burst = e.style === "q" || e.style === "r";
        const kick = burst
          ? Math.max(0, Math.sin((t - strike) * 32)) *
            Math.exp(-Math.max(0, t - strike) * 4)
          : Math.max(0, 1 - Math.abs(t - strike) / 0.16);
        const rest = gun.userData.restPosition || V(0.3, 1, -0.4);
        gun.position.copy(rest);
        gun.position.z += kick * 0.12;
        gun.rotation.x = -0.12 + kick * 0.28;
      }
    }
    if (lose) {
      lose.visible = t < strike + 1.1;
      lose.position.copy(lp).addScaledVector(aim, fall * 0.55);
      lose.position.y -= fall * 0.15;
      lose.rotation.set(
        fall * 1.25,
        loser.yaw,
        fall * (e.loser === "w" ? 1 : -1) * 0.8,
      );
      lose.scale.y = 1.1;
    }
    if (t >= strike && !this.fired) {
      this.fired = true;
      this.shatter(lp, loser.color, aim);
      this.tracer(
        wp.clone().add(V(0, winner.eyeHeight ?? 1.5, 0)),
        lp.clone().add(V(0, 0.9, 0)),
        duel.arena,
      );
    }
    for (const m of this.effects.children) {
      const data = m.userData;
      if (data.velocity) {
        const age = Math.max(0, t - strike);
        m.position.copy(data.origin).addScaledVector(data.velocity, age * 0.55);
        m.position.y = Math.max(0.07, m.position.y - age * age * 1.15);
        m.rotation.set(age * data.spin, age * 1.7, age * 0.8);
        m.scale.setScalar(Math.max(0.05, 1 - Math.max(0, age - 1.4) * 0.7));
      }
      if (data.tracer) m.visible = t - strike < 0.18;
    }
    let focus, desired, fov;
    if (t < 0.95) {
      focus = wp
        .clone()
        .lerp(lp, 0.5)
        .add(V(0, 1, 0));
      const span = Math.min(20, wp.distanceTo(lp) * 0.6 + 3);
      desired = focus
        .clone()
        .addScaledVector(side, span)
        .add(V(0, 3, 0))
        .addScaledVector(aim, -2);
      fov = 64;
    } else if (t < 2.15) {
      focus = wp.clone().add(V(0, 1.1, 0));
      desired = focus
        .clone()
        .addScaledVector(aim, 2.6)
        .addScaledVector(side, 1.9 - (t - 0.95) * 0.5)
        .add(V(0, 0.2, 0));
      fov = e.style === "b" ? 28 : e.style === "n" ? 46 : 38;
    } else {
      focus = lp
        .clone()
        .lerp(wp, 0.13)
        .add(V(0, 0.7, 0));
      desired = lp
        .clone()
        .addScaledVector(side, 3.7)
        .addScaledVector(aim, -2.2)
        .add(V(0, 0.9 + (t - 2.15) * 0.25, 0));
      fov = 45;
    }
    // No camera shake; the cuts, slow orbit and narrow lens supply the emphasis.
    const safe = clampCamera(desired, focus, duel.arena);
    camera.position.set(safe.x, safe.y, safe.z);
    camera.lookAt(focus);
    camera.fov = fov;
    camera.updateProjectionMatrix();
    return {
      title: TITLES[e.style],
      caption:
        e.winner === duel.attacker ? "CAPTURE CONFIRMED" : "POSITION DEFENDED",
      time: t,
    };
  }
  shatter(pos, color, dir) {
    let seed = 123;
    const random = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let i = 0; i < 22; i++) {
      const m = new T.Mesh(
          new T.BoxGeometry(
            0.08 + random() * 0.13,
            0.08 + random() * 0.18,
            0.08 + random() * 0.1,
          ),
          new T.MeshStandardMaterial({
            color: color === "w" ? 0xe7d8b9 : 0x334b64,
            metalness: 0.35,
            roughness: 0.4,
          }),
        ),
        origin = pos
          .clone()
          .add(
            V(
              (random() - 0.5) * 0.5,
              0.3 + random() * 1.2,
              (random() - 0.5) * 0.5,
            ),
          );
      m.position.copy(origin);
      m.userData = {
        origin,
        velocity: V(
          (random() - 0.5) * 3 + dir.x * 1.5,
          1.5 + random() * 2,
          (random() - 0.5) * 3 + dir.z * 1.5,
        ),
        spin: random() * 5,
      };
      m.castShadow = true;
      this.effects.add(m);
    }
  }
  tracer(from, to, arena) {
    const delta = to.clone().sub(from),
      length = delta.length();
    if (length > 0) {
      delta.divideScalar(length);
      to = from
        .clone()
        .addScaledVector(delta, shotDistance(from, delta, length, arena));
    }
    const line = new T.Line(
      new T.BufferGeometry().setFromPoints([from, to]),
      new T.LineBasicMaterial({
        color: 0xffd48e,
        transparent: true,
        opacity: 0.8,
      }),
    );
    line.userData.tracer = true;
    this.effects.add(line);
  }
}
