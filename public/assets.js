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
      tdGrass: "/assets/sprites/tdGrass.png",
      tdGrassPlain: "/assets/sprites/tdGrassPlain.png",
      tdDirt: "/assets/sprites/tdDirt.png",
      tdSand: "/assets/sprites/tdSand.png",
      tdStone: "/assets/sprites/tdStone.png",
      tdWater: "/assets/sprites/tdWater.png",
      tdPlate: "/assets/sprites/tdPlate.png",
      tdHex: "/assets/sprites/tdHex.png",
      tdSquare: "/assets/sprites/tdSquare.png",
      tdDiamond: "/assets/sprites/tdDiamond.png",
      tdScout: "/assets/sprites/tdScout.png",
      tdCannon: "/assets/sprites/tdCannon.png",
      tdFreezer: "/assets/sprites/tdFreezer.png",
      tdTesla: "/assets/sprites/tdTesla.png",
      tdSniper: "/assets/sprites/tdSniper.png",
      tdMortar: "/assets/sprites/tdMortar.png",
      tdFlame: "/assets/sprites/tdFlame.png",
      tdRail: "/assets/sprites/tdRail.png",
      tdPlant: "/assets/sprites/tdPlant.png",
      tdBeacon: "/assets/sprites/tdBeacon.png",
      tdTank: "/assets/sprites/tdTank.png",
      tdRunner: "/assets/sprites/tdRunner.png",
      tdArmor: "/assets/sprites/tdArmor.png",
      tdSplitter: "/assets/sprites/tdSplitter.png",
      tdPlane: "/assets/sprites/tdPlane.png",
      tdJet: "/assets/sprites/tdJet.png",
      tdRocket: "/assets/sprites/tdRocket.png",
      tdFire: "/assets/sprites/tdFire.png",
      tdRock: "/assets/sprites/tdRock.png",
      tdTree: "/assets/sprites/tdTree.png",
      tdBase: "/assets/sprites/tdBase.png",
      tdTruck: "/assets/sprites/tdTruck.png",
      tdCoin: "/assets/sprites/tdCoin.png",
    },
    sounds: {
      pickup: "/assets/audio/pickup.ogg",
      commander_intro: "/assets/audio/commander/intro.ogg",
      commander_wave: "/assets/audio/commander/wave.ogg",
      commander_armor: "/assets/audio/commander/armor.ogg",
      commander_air: "/assets/audio/commander/air.ogg",
      commander_hidden: "/assets/audio/commander/hidden.ogg",
      commander_boss: "/assets/audio/commander/boss.ogg",
      commander_elite: "/assets/audio/commander/elite.ogg",
      commander_bossdown: "/assets/audio/commander/bossdown.ogg",
      commander_damage: "/assets/audio/commander/damage.ogg",
      commander_clear: "/assets/audio/commander/clear.ogg",
      commander_endless: "/assets/audio/commander/endless.ogg",
      commander_lost: "/assets/audio/commander/lost.ogg",
      commander_won: "/assets/audio/commander/won.ogg",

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
    towerDefenseSource:
      "https://github.com/ETdoFresh/kenney.nl/tree/45df48c4d45f8716216b1a9e22df0b69cd9f5932/tower-defense-top-down",
  };
  const embedded = root.GRID_DEFENSE_EMBEDDED;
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
  root.GridAssets = assets;
})(globalThis);
