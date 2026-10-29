export const GRAPHICS_KEY = "placeholder.graphics.v1";
export const QUALITY = Object.freeze({
  high: Object.freeze({
    pixelRatio: 1.5,
    shadows: true,
    post: true,
    clouds: true,
  }),
  low: Object.freeze({
    pixelRatio: 1,
    shadows: false,
    post: false,
    clouds: false,
  }),
});
export const normalizeQuality = (value) => (value === "low" ? "low" : "high");
export function readGraphics(storage) {
  try {
    return normalizeQuality(JSON.parse(storage.getItem(GRAPHICS_KEY))?.quality);
  } catch {
    return "high";
  }
}
export function saveGraphics(storage, quality) {
  try {
    storage.setItem(
      GRAPHICS_KEY,
      JSON.stringify({ quality: normalizeQuality(quality) }),
    );
    return true;
  } catch {
    return false;
  }
}
