import * as T from "three";
import { clampCamera, shotDistance } from "./combat.js";
import { viewmodel } from "./models.js";
import { EXECUTION_SECONDS, EXECUTION_STYLES } from "./execution-timing.js";
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z),
  ease = (t) => {
    t = T.MathUtils.clamp(t, 0, 1);
    return t * t * (3 - 2 * t);
  };
export class ExecutionDirector {
  constructor(root) {
    this.effects = new T.Group();
    root.add(this.effects);
    this.current = null;
    this.shots = new Set();
    this.fired = false;
    this.drawHands = false;
    this.handScene = new T.Scene();
    this.handCamera = new T.PerspectiveCamera(55, 1, 0.025, 10);
    this.handScene.add(new T.HemisphereLight(0xe9f2fa, 0x292218, 2));
    const key = new T.DirectionalLight(0xffe8c2, 3);
    key.position.set(-2, 3, 2);
    this.handScene.add(key);
    this.hand = null;
  }
  clear() {
    for (const m of [...this.effects.children]) {
      m.geometry?.dispose();
      m.material?.dispose();
      this.effects.remove(m);
    }
    if (this.hand) {
      this.hand.userData.dispose?.();
      this.hand.removeFromParent();
      this.hand = null;
    }
    this.current = null;
    this.bullet = null;
    this.bulletTrail = null;
    this.lastClock = null;
    this.fired = false;
    this.shots.clear();
    this.drawHands = false;
  }
  update(duel, avatars, camera, clock) {
    const e = duel.execution,
      id = duel.arena.id + ":" + e.start,
      style = EXECUTION_STYLES[e.style];
    if (this.current !== id) {
      this.clear();
      this.current = id;
      this.hand = viewmodel(e.style, e.winner);
      this.handScene.add(this.hand);
    }
    const t = Math.max(0, Math.min(EXECUTION_SECONDS, clock - e.start)),
      winner = duel.players[e.winner],
      loser = duel.players[e.loser],
      wp = V(winner.x, winner.y, winner.z),
      lp = V(loser.x, loser.y, loser.z),
      aim = lp.clone().sub(wp).setY(0).normalize(),
      side = V(-aim.z, 0, aim.x),
      source = e.shot
        ? V(e.shot.origin.x, e.shot.origin.y, e.shot.origin.z)
        : wp.clone().add(V(0, winner.eyeHeight ?? 1.5, 0)),
      goal = e.shot
        ? V(e.shot.end.x, e.shot.end.y, e.shot.end.z)
        : lp.clone().add(V(0, 0.95, 0)),
      delta = goal.clone().sub(source),
      distance = delta.length() || 1,
      direction = delta.clone().divideScalar(distance),
      length = shotDistance(source, direction, distance, duel.arena),
      hitPoint = source.clone().addScaledVector(direction, length),
      fall = ease((t - style.impact) / 1.2),
      win = avatars.get(e.winner)?.root,
      lose = avatars.get(e.loser)?.root;
    this.drawHands = t >= 0.95 && t < Math.min(style.shots[0] + 0.12, 1.95);
    if (win) {
      win.visible = !this.drawHands;
      win.position.copy(wp);
      win.rotation.set(0, Math.atan2(-aim.x, -aim.z), 0);
      win.scale.y = 1.1;
      const gun = win.children.find((c) => c.userData.executionGun);
      if (gun) {
        const rest = gun.userData.restPosition || V(0.3, 1, -0.4),
          kick = Math.max(
            0,
            ...style.shots.map((s) => (t >= s ? Math.exp(-(t - s) * 18) : 0)),
          );
        gun.position.copy(rest);
        gun.position.z += kick * 0.12;
        gun.position.y += ease((t - 0.35) / 0.6) * 0.08;
        gun.rotation.set(
          -0.1 + kick * 0.25,
          0,
          e.style === "p" && t < 0.95
            ? Math.sin(ease((t - 0.2) / 0.65) * Math.PI) * 0.35
            : 0,
        );
      }
    }
    if (lose) {
      lose.visible = t < style.impact + 1;
      lose.position.copy(lp).addScaledVector(aim, fall * 0.65 * style.force);
      lose.position.y += e.style === "n" ? Math.sin(fall * Math.PI) * 0.5 : 0;
      lose.rotation.set(
        fall * 1.4,
        loser.yaw,
        fall * (e.loser === "w" ? 1 : -1) * 0.9,
      );
      lose.scale.y = 1.1;
    }
    for (const [index, at] of style.shots.entries())
      if (t >= at && !this.shots.has(index)) {
        this.shots.add(index);
        if (!style.slowBullet) this.tracer(source, hitPoint, at);
        this.shell(source, side, at, index);
      }
    if (style.slowBullet && t >= style.shots[0] && t < style.impact) {
      if (!this.bullet) {
        this.bullet = new T.Mesh(
          new T.SphereGeometry(0.04, 10, 8),
          new T.MeshBasicMaterial({ color: 0xffe0a0 }),
        );
        this.bullet.userData.bullet = true;
        this.effects.add(this.bullet);
        this.bulletTrail = new T.Line(
          new T.BufferGeometry().setFromPoints([source, source]),
          new T.LineBasicMaterial({
            color: 0xffdc98,
            transparent: true,
            opacity: 0.45,
          }),
        );
        this.bulletTrail.frustumCulled = false;
        this.effects.add(this.bulletTrail);
      }
      const u = ease((t - style.shots[0]) / (style.impact - style.shots[0]));
      this.bullet.position.copy(source).lerp(hitPoint, u);
      const trail = this.bulletTrail.geometry.attributes.position;
      trail.setXYZ(
        1,
        this.bullet.position.x,
        this.bullet.position.y,
        this.bullet.position.z,
      );
      trail.needsUpdate = true;
      this.bullet.scale.set(1, 1, 2);
      this.bullet.quaternion.setFromUnitVectors(V(0, 0, 1), direction);
    }
    if (t >= style.impact && !this.fired) {
      this.fired = true;
      if (this.bullet) this.bullet.visible = false;
      if (this.bulletTrail) this.bulletTrail.visible = false;
      this.shatter(lp, loser.color, aim, style.force, style.impact);
      this.shockwave(lp, style.impact, e.style);
    }
    for (const m of this.effects.children) {
      const d = m.userData;
      if (d.velocity) {
        const age = Math.max(0, t - d.at),
          speed = d.shell ? 1 : 0.6;
        m.position.copy(d.origin).addScaledVector(d.velocity, age * speed);
        m.position.y = Math.max(
          0.06,
          m.position.y - age * age * (d.shell ? 3 : 1.3),
        );
        m.rotation.set(age * d.spin, age * 1.9, age * 0.8);
        m.scale.setScalar(Math.max(0, 1 - Math.max(0, age - 1.6) * 0.6));
      }
      if (d.tracer) m.visible = t - d.at < 0.14;
      if (d.shock) {
        const age = t - d.at;
        m.scale.setScalar(0.2 + age * 3.3);
        m.material.opacity = Math.max(0, 0.7 - age * 0.75);
      }
    }
    let focus, desired, fov;
    if (t < 0.95) {
      const u = ease(t / 0.95);
      focus = wp
        .clone()
        .lerp(lp, 0.5)
        .add(V(0, 1.5, 0));
      desired = focus
        .clone()
        .addScaledVector(
          side,
          Math.min(20, wp.distanceTo(lp) * 0.6 + 3) - u * 0.6,
        )
        .add(V(0, 3.5 - u * 0.5, 0))
        .addScaledVector(aim, -2);
      fov = 64 - u * 5;
    } else if (this.drawHands) {
      focus = hitPoint;
      desired = source.clone();
      fov = e.style === "b" ? 32 : e.style === "k" ? 45 : 55;
    } else if (style.slowBullet && t < style.impact) {
      const u = ease((t - style.shots[0]) / (style.impact - style.shots[0]));
      focus = source.clone().lerp(hitPoint, u);
      desired = focus
        .clone()
        .addScaledVector(side, 0.65)
        .add(V(0, 0.24, 0))
        .addScaledVector(aim, -1);
      fov = 45;
    } else if (t < style.impact + 0.65) {
      focus = lp.clone().add(V(0, 0.85, 0));
      desired = lp
        .clone()
        .addScaledVector(side, 2.8)
        .addScaledVector(aim, -2.4)
        .add(V(0, 0.7, 0));
      fov = e.style === "n" ? 54 : 42;
    } else {
      const u = ease(
          (t - style.impact - 0.65) / (EXECUTION_SECONDS - style.impact - 0.65),
        ),
        orbit = 0.3 + u * 0.5;
      focus = lp
        .clone()
        .lerp(wp, 0.1)
        .add(V(0, 0.6, 0));
      desired = lp
        .clone()
        .addScaledVector(side, 3.5 * Math.cos(orbit))
        .addScaledVector(aim, -2.8 + Math.sin(orbit) * 2)
        .add(V(0, 0.8 + u * 0.8, 0));
      fov = 46 - u * 5;
    }
    if (this.drawHands) camera.position.copy(desired);
    else {
      const safe = clampCamera(desired, focus, duel.arena);
      camera.position.set(safe.x, safe.y, safe.z);
    }
    camera.lookAt(focus);
    camera.fov = fov;
    camera.updateProjectionMatrix();
    const handDt =
      this.lastClock == null
        ? 1 / 60
        : Math.max(0, Math.min(0.1, clock - this.lastClock));
    this.lastClock = clock;
    if (this.hand) {
      this.handCamera.aspect = camera.aspect;
      this.handCamera.fov = fov;
      this.handCamera.updateProjectionMatrix();
      const firedAt = style.shots.filter((s) => s <= t).at(-1),
        shotAt = firedAt === undefined ? -100 : e.start + firedAt;
      this.hand.userData.update?.(
        handDt,
        clock,
        this.handCamera,
        e.style === "b" ? 0.8 : 0.25,
        -1,
        shotAt,
      );
    }
    return {
      title: style.title,
      caption:
        e.winner === duel.attacker ? "CAPTURE CONFIRMED" : "POSITION DEFENDED",
      time: t,
    };
  }
  tracer(from, to, at) {
    const line = new T.Line(
      new T.BufferGeometry().setFromPoints([from, to]),
      new T.LineBasicMaterial({
        color: 0xffd48e,
        transparent: true,
        opacity: 0.85,
      }),
    );
    line.userData = { tracer: true, at };
    this.effects.add(line);
  }
  shell(source, side, at, index) {
    const m = new T.Mesh(
      new T.CylinderGeometry(0.014, 0.014, 0.05, 8),
      new T.MeshStandardMaterial({
        color: 0xc09b54,
        metalness: 0.8,
        roughness: 0.3,
      }),
    );
    m.position.copy(source);
    m.userData = {
      origin: source.clone(),
      velocity: side
        .clone()
        .multiplyScalar(1.3 + index * 0.1)
        .add(V(0, 1.3, 0)),
      spin: 8 + index,
      at,
      shell: true,
    };
    this.effects.add(m);
  }
  shockwave(pos, at, type) {
    const m = new T.Mesh(
      new T.RingGeometry(0.8, 1, 48),
      new T.MeshBasicMaterial({
        color: type === "b" ? 0x9fcaec : 0xe1bd78,
        side: T.DoubleSide,
        transparent: true,
        opacity: 0.7,
        depthWrite: false,
      }),
    );
    m.position.copy(pos).setY(0.04);
    m.rotation.x = -Math.PI / 2;
    m.userData = { shock: true, at };
    this.effects.add(m);
  }
  shatter(pos, color, dir, force, at) {
    let seed = 123;
    const random = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let i = 0; i < 34; i++) {
      const m = new T.Mesh(
          i % 3 === 0
            ? new T.IcosahedronGeometry(0.08 + random() * 0.11, 0)
            : new T.BoxGeometry(
                0.08 + random() * 0.14,
                0.08 + random() * 0.2,
                0.08 + random() * 0.12,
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
              0.25 + random() * 1.25,
              (random() - 0.5) * 0.5,
            ),
          );
      m.position.copy(origin);
      m.userData = {
        origin,
        velocity: V(
          (random() - 0.5) * 3 + dir.x * force,
          1.5 + random() * 2,
          (random() - 0.5) * 3 + dir.z * force,
        ),
        spin: random() * 6,
        at,
      };
      m.castShadow = true;
      this.effects.add(m);
    }
  }
}
