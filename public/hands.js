import * as T from "three";
import { clone } from "/vendor/utils/SkeletonUtils.js";
import { template, model } from "./assets.js";
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
export class Hands {
  constructor() {
    this.scene = new T.Scene();
    this.camera = new T.PerspectiveCamera(60, 1, 0.01, 10);
    this.root = clone(template("arms").scene);
    this.root.scale.setScalar(0.00125);
    this.scene.add(this.root);
    this.scene.add(new T.HemisphereLight(0x8ba4ae, 0x151517, 0.9));
    const light = new T.DirectionalLight(0xd8e4dc, 1.1);
    light.position.set(-1, 1, 3);
    this.scene.add(light);
    this.rest = new Map();
    this.root.traverse((o) => {
      if (o.isBone)
        this.rest.set(o, { p: o.position.clone(), q: o.quaternion.clone() });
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
    this.flash = model("flashlight", 0.29, 0.11, 0.11);
    this.scene.add(this.flash);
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
  update(p, time, aspect) {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
    for (const [b, r] of this.rest) {
      b.position.copy(r.p);
      b.quaternion.copy(r.q);
    }
    this.root.updateMatrixWorld(true);
    for (const r of this.sides) {
      const sign = r.side === "R" ? 1 : -1,
        shoulder = V(sign * 0.25, -0.45, 0.13),
        wrist = r.side === "R" ? V(0.21, -0.24, -0.43) : V(-0.25, -0.55, 0.05);
      r.upper.position.copy(r.upper.parent.worldToLocal(shoulder.clone()));
      this.root.updateMatrixWorld(true);
      const a = r.upper.getWorldPosition(V()),
        l1 = r.lower.getWorldPosition(V()).distanceTo(a),
        l2 = r.hand
          .getWorldPosition(V())
          .distanceTo(r.lower.getWorldPosition(V())),
        dir = wrist.clone().sub(a),
        d = Math.min(dir.length(), l1 + l2 - 0.005);
      dir.normalize();
      const along = (l1 * l1 - l2 * l2 + d * d) / (2 * d),
        height = Math.sqrt(Math.max(0, l1 * l1 - along * along)),
        bend = V(sign * 0.6, -1, 0)
          .addScaledVector(dir, -V(sign * 0.6, -1, 0).dot(dir))
          .normalize(),
        elbow = a
          .clone()
          .addScaledVector(dir, along)
          .addScaledVector(bend, height);
      this.aim(r.upper, r.lower, elbow.sub(a));
      this.aim(
        r.lower,
        r.hand,
        wrist.clone().sub(r.lower.getWorldPosition(V())),
      );
      const finger = r.hand.children.find((o) => o.isBone);
      if (finger) this.aim(r.hand, finger, V(0, 0.05, -1));
    }
    this.root.updateMatrixWorld(true);
    this.flash.position
      .copy(this.sides[0].hand.getWorldPosition(V()))
      .add(V(0, 0, -0.06));
    this.flash.rotation.set(0, Math.PI / 2, 0);
  }
  render(renderer) {
    renderer.autoClear = false;
    renderer.clearDepth();
    renderer.render(this.scene, this.camera);
    renderer.autoClear = true;
  }
}
