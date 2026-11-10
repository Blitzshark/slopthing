export const BODY_SHAPES = {
  cube: { name: "Broad", form: "crate" },
  round: { name: "Round", form: "barrel" },
  capsule: { name: "Classic", form: "barrel" },
  cylinder: { name: "Tall", form: "barrel" },
  cone: { name: "Slim", form: "cone" },
};
export function cleanAppearance(data = {}) {
  if (!data || typeof data !== "object" || Array.isArray(data)) data = {};
  const shape =
    typeof data.shape === "string" && Object.hasOwn(BODY_SHAPES, data.shape)
      ? data.shape
      : "capsule";
  const color =
    typeof data.color === "string" && /^#[0-9a-f]{6}$/i.test(data.color)
      ? data.color
      : "#f3f4f1";
  const paint =
    typeof data.paint === "string" &&
    data.paint.length <= 48000 &&
    /^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(data.paint)
      ? data.paint
      : "";
  return { shape, color, paint };
}
export const BODY_DIMENSIONS = {
  cube: { radius: 30, height: 60, width: 60 },
  round: { radius: 31, height: 62, width: 62 },
  capsule: { radius: 23, height: 83, width: 46 },
  cylinder: { radius: 26, height: 70, width: 52 },
  cone: { radius: 29, height: 74, width: 58 },
};

export const HUNTER_SCALE = 1.5;
export function actorDimensions(p = {}) {
  const f = BODY_DIMENSIONS[p.bodyShape] || BODY_DIMENSIONS.capsule;
  const scale = (p.scale || 1) * (p.role === "hunter" ? HUNTER_SCALE : 1);
  return {
    radius: f.radius * scale,
    width: f.width * scale,
    height: f.height * scale * (p.crouched ? 0.7 : 1),
  };
}
export function eyeHeight(p = {}) {
  return actorDimensions(p).height * 0.88;
}
