(function (root) {
  "use strict";
  const manifest = {
    images: {
      thief0_stand: "/assets/sprites/thief0_stand.png",
      thief0_hold: "/assets/sprites/thief0_hold.png",
      thief1_stand: "/assets/sprites/thief1_stand.png",
      thief1_hold: "/assets/sprites/thief1_hold.png",
      thief2_stand: "/assets/sprites/thief2_stand.png",
      thief2_hold: "/assets/sprites/thief2_hold.png",
      thief3_stand: "/assets/sprites/thief3_stand.png",
      thief3_hold: "/assets/sprites/thief3_hold.png",
      thief4_stand: "/assets/sprites/thief4_stand.png",
      thief4_hold: "/assets/sprites/thief4_hold.png",
      thief5_stand: "/assets/sprites/thief5_stand.png",
      thief5_hold: "/assets/sprites/thief5_hold.png",
      guard_stand: "/assets/sprites/guard_stand.png",
      guard_hold: "/assets/sprites/guard_hold.png",
      floor: "/assets/sprites/floor.png",
      sofaLeft: "/assets/sprites/sofaLeft.png",
      sofaMiddle: "/assets/sprites/sofaMiddle.png",
      sofaRight: "/assets/sprites/sofaRight.png",
      tableLeft: "/assets/sprites/tableLeft.png",
      tableMiddle: "/assets/sprites/tableMiddle.png",
      tableRight: "/assets/sprites/tableRight.png",
      plant: "/assets/sprites/plant.png",
      gem: "/assets/sprites/gem.png",
      cash: "/assets/sprites/cash.png",
    },
    sounds: {
      pickup: "/assets/audio/pickup.ogg",
      bank: "/assets/audio/bank.ogg",
      dash: "/assets/audio/dash.ogg",
      hit: "/assets/audio/hit.ogg",
      vault: "/assets/audio/vault.ogg",
      click: "/assets/audio/click.ogg",
    },
    author: "Kenney",
    license: "CC0 1.0",
    source: "https://github.com/ETdoFresh/kenney.nl",
    sourceCommit: "45df48c4d45f8716216b1a9e22df0b69cd9f5932",
  };
  const embedded = root.LAST_LIGHT_EMBEDDED;
  const base = embedded
    ? null
    : new URL(".", document.currentScript.src || document.baseURI);
  const assets = { images: {}, sounds: {}, ready: false };
  const paths = embedded || {
    images: Object.fromEntries(
      Object.entries(manifest.images).map(([k, v]) => [
        k,
        new URL(v.replace(/^\//, ""), base).href,
      ]),
    ),
    sounds: Object.fromEntries(
      Object.entries(manifest.sounds).map(([k, v]) => [
        k,
        new URL(v.replace(/^\//, ""), base).href,
      ]),
    ),
  };
  assets.sounds = paths.sounds;
  assets.promise = Promise.all(
    Object.entries(paths.images).map(
      ([key, url]) =>
        new Promise((resolve) => {
          const image = new Image();
          image.onload = () => {
            assets.images[key] = image;
            resolve();
          };
          image.onerror = () => resolve();
          image.src = url;
        }),
    ),
  ).then(() => {
    assets.ready = true;
    return assets;
  });
  root.LastLightAssets = assets;
})(globalThis);
