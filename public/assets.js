export const assets = { images: {}, sounds: {}, ready: false };
export async function loadAssets() {
  const manifest = await fetch("/assets/manifest.json").then((r) => {
    if (!r.ok) throw Error("Asset manifest");
    return r.json();
  });
  assets.sounds = manifest.sounds;
  await Promise.all(
    Object.entries(manifest.images).map(
      ([key, path]) =>
        new Promise((resolve, reject) => {
          const im = new Image();
          im.onload = () => {
            assets.images[key] = im;
            resolve();
          };
          im.onerror = () => reject(Error("Unable to load " + key));
          im.src = path;
        }),
    ),
  );
  assets.ready = true;
  return assets;
}
