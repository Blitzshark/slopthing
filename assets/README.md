# Model provenance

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
