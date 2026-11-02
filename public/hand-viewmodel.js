import * as T from "three";
// Both assets share one camera-space parent. The torch sits at the uploaded hand's authored
// palm anchor, so neither inverse-kinematic stretch nor independent wrist offsets can drift.
export function createHandViewmodel(handData, torchData) {
  const root = new T.Group();
  root.name = "NouriFlashlightViewmodel";
  const hand = handData.scene.clone(true);
  hand.name = "UploadedNouriHand";
  hand.traverse((o) => {
    if (!o.isMesh) return;
    o.frustumCulled = false;
    o.castShadow = false;
    o.material = Array.isArray(o.material)
      ? o.material.map((m) => m.clone())
      : o.material.clone();
    if (o.morphTargetDictionary?.FlashlightGrip !== undefined)
      o.morphTargetInfluences[o.morphTargetDictionary.FlashlightGrip] = 1;
  });
  root.add(hand);
  root.updateMatrixWorld(true);
  const source = hand.getObjectByName("GripAnchor");
  if (!source) throw Error("Hand asset is missing its palm anchor.");
  const anchor = new T.Group();
  anchor.name = "PalmMount";
  anchor.position.copy(source.getWorldPosition(new T.Vector3()));
  root.add(anchor);
  const flash = torchData.scene.clone(true);
  flash.name = "3DexterFlashlight";
  flash.position.z = -0.055;
  flash.traverse((o) => {
    if (o.isMesh) {
      o.frustumCulled = false;
      o.castShadow = false;
      o.material = Array.isArray(o.material)
        ? o.material.map((m) => m.clone())
        : o.material.clone();
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
        m.roughness = 0.55;
        m.metalness = 0.1;
      }
    }
  });
  anchor.add(flash);
  root.position.set(0.22, -0.23, -0.46);
  root.rotation.z = 2.55;
  return { root, hand, flash, anchor, grip: source };
}
