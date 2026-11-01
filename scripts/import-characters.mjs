import fs from "node:fs";
import { createHash } from "node:crypto";
import * as T from "three";
import { FBXLoader } from "three/addons/loaders/FBXLoader.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
globalThis.window = {
  URL: {
    createObjectURL() {
      return "";
    },
    revokeObjectURL() {},
  },
};
globalThis.document = {
  createElementNS() {
    const ls = {};
    return {
      addEventListener(k, f) {
        ls[k] = f;
      },
      removeEventListener() {},
      set src(v) {
        queueMicrotask(() => ls.load?.());
      },
    };
  },
};
globalThis.self = globalThis;
globalThis.createImageBitmap = async () => ({
  width: 1,
  height: 1,
  close() {},
});
globalThis.ProgressEvent = class {};
globalThis.FileReader = class {
  readAsArrayBuffer(blob) {
    blob.arrayBuffer().then((a) => {
      this.result = a;
      this.onloadend?.();
    });
  }
  readAsDataURL(blob) {
    blob.arrayBuffer().then((a) => {
      this.result =
        "data:application/octet-stream;base64," +
        Buffer.from(a).toString("base64");
      this.onloadend?.();
    });
  }
};
const parse = (file) => {
  const b = fs.readFileSync(file);
  return new FBXLoader().parse(
    b.buffer.slice(b.byteOffset, b.byteOffset + b.length),
    "",
  );
};
const human = parse("assets/source/j-toastie/HumanTemplate.fbx");
human.updateMatrixWorld(true);
const bounds = new T.Box3().setFromObject(human),
  size = bounds.getSize(new T.Vector3()),
  center = bounds.getCenter(new T.Vector3());
human.traverse((o) => {
  if (!o.isMesh) return;
  o.geometry.deleteAttribute("normal");
  o.geometry = mergeVertices(o.geometry);
  o.geometry.computeVertexNormals();
  const pos = o.geometry.attributes.position,
    colors = [];
  for (let i = 0; i < pos.count; i++) {
    const p = new T.Vector3()
        .fromBufferAttribute(pos, i)
        .applyMatrix4(o.matrixWorld),
      h = (p.y - bounds.min.y) / size.y,
      edge = Math.abs(p.x - center.x) / size.x,
      c = new T.Color(
        h > 0.83 || (h > 0.45 && edge > 0.31)
          ? 0xb7987d
          : h > 0.48
            ? 0x667669
            : h > 0.08
              ? 0x39434a
              : 0x20282d,
      );
    colors.push(c.r, c.g, c.b);
  }
  o.geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  o.material = new T.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    roughness: 0.75,
  });
});
const original = human.animations[0].clone();
original.name = "idle";
const bones = {};
human.traverse((o) => {
  if (o.isBone) bones[o.name.replace("mixamorig", "")] = o;
});
const rest = {};
for (const [n, b] of Object.entries(bones))
  rest[n] = { p: b.position.clone(), q: b.quaternion.clone() };
const b = fs.readFileSync("public/assets/worker.glb"),
  source = await new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.length), "");
const pairs = [
  ["Hips", "Spine", "Hips", "Abdomen"],
  ["Spine", "Spine1", "Abdomen", "Torso"],
  ["Spine1", "Spine2", "Torso", "Neck"],
  ["Neck", "Head", "Neck", "Head"],
  ["LeftShoulder", "LeftArm", "ShoulderL", "UpperArmL"],
  ["RightShoulder", "RightArm", "ShoulderR", "UpperArmR"],
  ["LeftArm", "LeftForeArm", "UpperArmL", "LowerArmL"],
  ["RightArm", "RightForeArm", "UpperArmR", "LowerArmR"],
  ["LeftForeArm", "LeftHand", "LowerArmL", "PalmL"],
  ["RightForeArm", "RightHand", "LowerArmR", "PalmR"],
  ["LeftUpLeg", "LeftLeg", "UpperLegL", "LowerLegL"],
  ["RightUpLeg", "RightLeg", "UpperLegR", "LowerLegR"],
  ["LeftLeg", "LeftFoot", "LowerLegL", "FootL"],
  ["RightLeg", "RightFoot", "LowerLegR", "FootR"],
];
const sourceNodes = {};
source.scene.traverse((o) => {
  sourceNodes[o.name.replaceAll(".", "")] = o;
});

function aim(bone, child, direction) {
  human.updateMatrixWorld(true);
  const from = child
      .getWorldPosition(new T.Vector3())
      .sub(bone.getWorldPosition(new T.Vector3()))
      .normalize(),
    q = new T.Quaternion()
      .setFromUnitVectors(from, direction.normalize())
      .multiply(bone.getWorldQuaternion(new T.Quaternion()));
  bone.quaternion.copy(
    bone.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(q),
  );
}
const animations = [original];
for (const [name, suffix] of [
  ["walk", "Walk"],
  ["run", "Run"],
  ["death", "Death"],
  ["jump", "Jump"],
  ["crouch", "Sitting"],
  ["interact", "Clapping"],
]) {
  const clip = source.animations.find((a) => a.name.endsWith("Man_" + suffix)),
    mix = new T.AnimationMixer(source.scene);
  mix.clipAction(clip).play();
  const times = [],
    values = Object.fromEntries(Object.keys(bones).map((n) => [n, []]));
  for (let i = 0; i <= Math.ceil(clip.duration * 24); i++) {
    const t = Math.min(clip.duration - 0.0001, i / 24);
    times.push(t);
    mix.setTime(t);
    source.scene.updateMatrixWorld(true);
    for (const [n, bone] of Object.entries(bones)) {
      bone.position.copy(rest[n].p);
      bone.quaternion.copy(rest[n].q);
    }
    for (const [bn, cn, sn, sc] of pairs) {
      if (!sourceNodes[sn] || !sourceNodes[sc]) continue;
      const d = sourceNodes[sc]
        .getWorldPosition(new T.Vector3())
        .sub(sourceNodes[sn].getWorldPosition(new T.Vector3()));
      if (d.lengthSq() > 0.00001) aim(bones[bn], bones[cn], d);
    }
    for (const [n, bone] of Object.entries(bones))
      bone.quaternion.toArray(values[n], values[n].length);
  }
  const tracks = Object.entries(values).map(
    ([n, v]) =>
      new T.QuaternionKeyframeTrack(bones[n].name + ".quaternion", times, v),
  );
  animations.push(new T.AnimationClip(name, times.at(-1), tracks));
  mix.stopAllAction();
}
// Retain original rig and proportions; all motions are baked onto its own bones.
for (const [n, bone] of Object.entries(bones)) {
  bone.position.copy(rest[n].p);
  bone.quaternion.copy(rest[n].q);
}

human.animations = animations;
human.name = "OriginalGunGameSurvivor";
const arms = parse("assets/source/j-toastie/RiggedFpsArms.fbx");
arms.traverse((o) => {
  if (!o.isMesh) return;
  o.geometry.deleteAttribute("normal");
  o.geometry = mergeVertices(o.geometry);
  o.geometry.computeVertexNormals();
  o.material = new T.MeshStandardMaterial({
    color: 0xb99a83,
    roughness: 0.62,
    metalness: 0,
  });
});
arms.name = "JToastieRiggedFPSArms";
const manifest = JSON.parse(fs.readFileSync("public/assets/manifest.json"));
for (const [id, model, sourceFile, page] of [
  [
    "human_survivor",
    human,
    "HumanTemplate.fbx",
    "https://poly.pizza/m/AZzoJo1FBm",
  ],
  ["fps_arms", arms, "RiggedFpsArms.fbx", "https://poly.pizza/m/XdHWM8uSAO"],
]) {
  const bytes = Buffer.from(
    await new GLTFExporter().parseAsync(model, {
      binary: true,
      animations: model.animations,
      onlyVisible: false,
    }),
  );
  fs.writeFileSync("public/assets/" + id + ".glb", bytes);
  const entry = {
    file: id + ".glb",
    bytes: bytes.length,
    sha256: createHash("sha256").update(bytes).digest("hex"),
    creator: "J-Toastie",
    license: "User-supplied asset; retain original source terms",
    distribution: "Original user-uploaded Poly Pizza archive",
    source: {
      file: "assets/source/j-toastie/" + sourceFile,
      sha256: createHash("sha256")
        .update(fs.readFileSync("assets/source/j-toastie/" + sourceFile))
        .digest("hex"),
    },
    sourcePage: page,
  };
  const index = manifest.findIndex((a) => a.file === entry.file);
  if (index >= 0) manifest[index] = entry;
  else manifest.push(entry);
  console.log(
    id,
    bytes.length,
    model.animations.map((c) => c.name),
  );
}
fs.writeFileSync(
  "public/assets/manifest.json",
  JSON.stringify(manifest, null, 2) + "\n",
);
