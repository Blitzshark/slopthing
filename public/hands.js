import * as T from "three";
import { template } from "./assets.js";
import { createHandViewmodel } from "./hand-viewmodel.js";
export class Hands {
  constructor() {
    this.scene = new T.Scene();
    this.camera = new T.PerspectiveCamera(60, 1, 0.01, 10);
    const rig = createHandViewmodel(template("hand"), template("flashlight"));
    Object.assign(this, rig);
    this.scene.add(this.root);
    this.scene.add(new T.HemisphereLight(0x8ba4ae, 0x151517, 1.1));
    const light = new T.DirectionalLight(0xd8e4dc, 2.2);
    light.position.set(-1, 1, 3);
    this.scene.add(light);
    const rim = new T.DirectionalLight(0x9fb7c0, 1.2);
    rim.position.set(2, -0.5, -1);
    this.scene.add(rim);
    this.lower = 0;
    this.previousFlash = null;
    this.switchAt = -10;
  }
  inspect(time) {
    this.inspectAt = time;
  }
  update(p, time, aspect) {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
    if (this.previousFlash !== p.flash) {
      if (this.previousFlash !== null) this.switchAt = time;
      this.previousFlash = p.flash;
    }
    this.lower = T.MathUtils.damp(this.lower, p.channel ? 0.07 : 0, 12, 1 / 60);
    const age = time - this.switchAt,
      switchMotion =
        age >= 0 && age < 0.25 ? Math.sin((age / 0.25) * Math.PI) : 0;
    this.root.position.y = -0.23 - this.lower - switchMotion * 0.012;
    const inspectAge = time - (this.inspectAt ?? -10),
      inspection =
        inspectAge >= 0 && inspectAge < 1.35
          ? Math.sin((inspectAge / 1.35) * Math.PI)
          : 0;
    this.root.rotation.z = 2.55 + switchMotion * 0.025 + inspection * 0.2;
    this.root.rotation.y = inspection * 0.45;
    this.root.position.x = 0.22 - inspection * 0.025;
  }
  render(renderer) {
    renderer.autoClear = false;
    renderer.clearDepth();
    renderer.render(this.scene, this.camera);
    renderer.autoClear = true;
  }
}
