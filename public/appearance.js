export const BODY_SHAPES = {
  cube: { name: "Box", form: "crate" },
  round: { name: "Round", form: "barrel" },
  capsule: { name: "Capsule", form: "barrel" },
  cylinder: { name: "Cylinder", form: "barrel" },
  cone: { name: "Cone", form: "cone" },
};
export function cleanAppearance(data = {}) {
  if (!data || typeof data !== "object" || Array.isArray(data)) data = {};
  const shape =
    typeof data.shape === "string" && Object.hasOwn(BODY_SHAPES, data.shape)
      ? data.shape
      : "cube";
  const color =
    typeof data.color === "string" && /^#[0-9a-f]{6}$/i.test(data.color)
      ? data.color
      : "#b5ad92";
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
