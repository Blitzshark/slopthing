import * as T from "three";
import { clone } from "/vendor/skeleton.js";
import { template, prop } from "./assets.js";
const V = (x, y, z) => new T.Vector3(x, y, z);
export class Hands {
  constructor() {
    const data = template("fps_arms");
    this.scene = new T.Scene();
    this.camera = new T.PerspectiveCamera(60, 1, 0.01, 10);
    this.root = clone(data.scene);
    this.root.scale.setScalar(0.00125);
    this.scene.add(this.root);
    this.scene.add(new T.HemisphereLight(0xe5e5dd, 0x42464b, 2.2));
    const key = new T.DirectionalLight(0xffead7, 2.4);
    key.position.set(1, 2, 3);
    this.scene.add(key);
    this.root.traverse((o) => {
      if (o.isMesh) o.frustumCulled = false;
    });
    this.sides = ["R", "L"].map((side) => ({
      side,
      upper: this.root.getObjectByName(
        side === "R" ? "UpperArmR001" : "UpperArmL",
      ),
      lower: this.root.getObjectByName(
        side === "R" ? "LowerArmR001" : "LowerArmL",
      ),
      hand: this.root.getObjectByName(side === "R" ? "HandR001" : "HandL"),
    }));
    this.rest = new Map();
    this.root.traverse((o) => {
      if (o.isBone)
        this.rest.set(o, { p: o.position.clone(), q: o.quaternion.clone() });
    });
    this.weapon = null;
    this.kit = "";
  }
  aim(bone, child, dir) {
    this.root.updateMatrixWorld(true);
    const a = bone.getWorldPosition(V()),
      from = child.getWorldPosition(V()).sub(a).normalize(),
      q = new T.Quaternion()
        .setFromUnitVectors(from, dir.normalize())
        .multiply(bone.getWorldQuaternion(new T.Quaternion()));
    bone.quaternion.copy(
      bone.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(q),
    );
  }
  update(p, time, dt, aspect) {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
    for (const [b, r] of this.rest) {
      b.position.copy(r.p);
      b.quaternion.copy(r.q);
    }
    this.root.updateMatrixWorld(true);
    const working = !!p.working,
      motion = (p.speed || 0) / 7,
      bob = Math.sin(time * (p.sprint ? 12 : 8)) * 0.009 * motion,
      attack =
        p.role === "killer" ? Math.max(0, 1 - (time - p.attackAt) / 0.65) : 0;
    for (const rig of this.sides) {
      const sign = rig.side === "R" ? 1 : -1,
        shoulder = V(sign * 0.27, -0.48, 0.13),
        wrist = V(
          sign * (working ? 0.12 : 0.22),
          working ? -0.13 : -0.22,
          bob + (working ? -0.57 : -0.46),
        );
      if (p.sprint && !working) wrist.y -= 0.14;
      if (rig.side === "R" && attack > 0) {
        wrist.x -= Math.sin(attack * Math.PI) * 0.38;
        wrist.y += Math.sin(attack * Math.PI) * 0.42;
        wrist.z -= Math.sin(attack * Math.PI) * 0.2;
      }
      if (working) {
        wrist.y += Math.sin(time * 6 + sign) * 0.025;
        wrist.z += Math.cos(time * 6 + sign) * 0.025;
      }
      const origin = rig.upper.getWorldPosition(V());
      rig.upper.position.copy(rig.upper.parent.worldToLocal(shoulder.clone()));
      this.root.updateMatrixWorld(true);
      const len1 = rig.lower
          .getWorldPosition(V())
          .distanceTo(rig.upper.getWorldPosition(V())),
        len2 = rig.hand
          .getWorldPosition(V())
          .distanceTo(rig.lower.getWorldPosition(V())),
        dir = wrist.clone().sub(shoulder),
        d = Math.min(dir.length(), len1 + len2 - 0.005);
      dir.normalize();
      const a = (len1 * len1 - len2 * len2 + d * d) / (2 * d),
        height = Math.sqrt(Math.max(0, len1 * len1 - a * a)),
        bend = V(sign * 0.65, -1, 0)
          .addScaledVector(dir, -V(sign * 0.65, -1, 0).dot(dir))
          .normalize(),
        elbow = shoulder
          .clone()
          .addScaledVector(dir, a)
          .addScaledVector(bend, height);
      this.aim(rig.upper, rig.lower, elbow.sub(shoulder));
      this.root.updateMatrixWorld(true);
      this.aim(
        rig.lower,
        rig.hand,
        wrist.clone().sub(rig.lower.getWorldPosition(V())),
      );
      this.root.updateMatrixWorld(true);
      const finger = rig.hand.children.find((o) => o.isBone);
      if (finger)
        this.aim(rig.hand, finger, V(sign * 0.16, working ? -0.15 : 0.08, -1));
    }
    this.root.updateMatrixWorld(true);
    const kit = p.role === "killer" ? p.character : "none";
    if (kit !== this.kit) {
      if (this.weapon) this.weapon.removeFromParent();
      this.weapon = null;
      this.kit = kit;
      if (kit !== "none") {
        this.weapon = prop(
          kit === "foreman" ? "axe" : "sword",
          kit === "foreman" ? 0.75 : 0.55,
        );
        this.scene.add(this.weapon);
        const grip = this.sides[0].hand.getWorldPosition(V());
        this.weapon.position.copy(grip);
        this.weapon.children[0].position.y -= 0.12;
        this.weapon.rotation.set(0.4, 0, -0.4);
        this.scene.updateMatrixWorld(true);
        this.sides[0].hand.attach(this.weapon);
      }
    }
  }
  render(renderer) {
    renderer.autoClear = false;
    renderer.clearDepth();
    renderer.render(this.scene, this.camera);
    renderer.autoClear = true;
  }
}
