# Prop Hunt assets

The runtime environment and props were downloaded and imported for version 9.0.0. `manifest.json` records the source URLs, author/license credits, byte sizes and SHA-256 hashes. Required notices are in `licenses/` and an accessible credits page is served at `/credits.html`.

- **Classic Sponza**: Frank Meinl / Crytek, original by Marko Dabrovic, revisions by Morgan McGuire and Kristijonas Jalnionis / Unity. CC BY 3.0. Source: BabylonJS/Assets `meshes/ClassicSponza`, whose README identifies the pinned Unity remaster. Original compressed file SHA-256: b13330e6618dc1baeb078b98e4a30c78e826d0c34ad868b5a54067e078e201bb.
- **Conversion changes**: decoded Meshopt geometry, transcoded KTX2 textures to RGBA, resized images to at most 512 pixels, encoded WebP at quality 92, rebuilt GLB with EXT_texture_webp. All 72 images are retained. Runtime transforms scale the environment 1.6 times and rotate it 90 degrees around Y. `public/map-data.js` records ground-floor column, vase, curtain and perimeter collision derived from the scene bounds. Sponza vase/foliage geometry is also reused as a disguise.
- **Sheen Chair**: Wayfair, model/materials by Eric Chadwick; CC0. Source: KhronosGroup/glTF-Sample-Assets.
- **ExplodingBarrel and villagePack/crate1**: Babylon.js Assets contributors; repository license CC BY 4.0. The barrel is a non-explosive disguise in this game.
- **Venice Sunset HDRI**: HDRI Haven / Poly Haven, CC0; retrieved through pmndrs/drei-assets.
- **Hunter viewmodels**: original user-provided FPS assets restored from commit e3de103. Pistol, rifle, shotgun and sniper reuse the corresponding original rig/weapon helpers.

Map textures were transcoded locally using Three.js KTX2Loader and resized with Sharp. `scripts/pack-courtyard.mjs` rebuilds the final GLB from the original compressed GLB and numbered, converted WebP images. The original 73 MB download is not duplicated in the repository; the source URL/hash above identifies it.

## Earlier user-provided sources


Models were provided by the user for this game. Retain their original creator credits and verify the source licenses before redistributing commercially.

- Generator by KolosStudios, Poly Pizza K58RQ63qR5: `source/generator/Generator.fbx` -> `public/models/generator.glb`.
- Knife by Quaternius, Poly Pizza N9bfPFP1hr: `source/knife/Knife.fbx` -> `public/models/knife.glb`.
- User-provided `Demon.fbx`: `source/demon/Demon.fbx` -> `public/models/demon.glb`. Eight authored animations retained: two emergence clips, idle, walk, run, punch, throw and death. The emergence visual splits the human disguise into two clipped halves.
- Animated Character Base by J-Toastie: `source/j-toastie/HumanTemplate.fbx` -> `public/models/human.glb`, restored from the prior gun-game version in commit e3de103.
- Gun-game FPS hands and Glock assets/code restored from the same commit: `public/models/fps/arms.json`, `glock.json`, `fps-hands.js`, `rig-motion.js`, `weapon-poses.js`, `reloads.js`.

The supplied Ball_tex.rar, Demon_tex.rar and demonblind.unitypackage exceeded the 32 MiB transfer limit. They are not included; demon materials are replacements. Static A-pose FBXs and anim2.blend were inspected but the animated Demon.fbx supplied the runtime model.

Rebuild generator, knife and demon with Blender 4.3:

```sh
blender -b --disable-autoexec --python scripts/import-models.py
```

The script strips unavailable texture references and exports each demon action as a separate NLA track. `npm test` checks that all expected animation clips remain in the GLB. The hand JSON gzip files are precompressed copies served when the browser accepts gzip.
