# Borrowed Body

A multiplayer physics sandbox. Choose a small non-human creature, possess random objects, grab and throw props or friends, and tumble through a playground. There are no killer roles, survivor tasks, weapons rounds, sign-in forms, or repair objectives.

## What is playable

- Three non-human creature appearances: Pip, Orbit, and Mochi, using Quaternius Poly Pizza models.
- 23 source-verified Poly Pizza object/creature models, including treasure chests, coins, crystals, tanks, frogs, crabs, jelly creatures, ghosts, and oversized toy swords.
- Every 80 seconds, all old objects clear and 42 randomized objects spawn. Held objects release and possessed players eject before cleanup. The first wave includes every model; additional objects are sampled randomly.
- Three maps: **Sunset Yard** (ramps, raised platforms, a water feature and stunt pads), **Skyworks** (floating islands, bridges and reduced gravity), and **After Hours** (an indoor motion lab, elevated tables and neon accents). A different random map is chosen every four minutes. Seeded obstacle placement varies each visit.
- Each appearance has a main physical body and four constrained physical appendages. Manual ragdoll stays active until toggled off; hard impacts and being grabbed cause temporary ragdoll. Friends can pick each other up and throw each other. The suspended wrecking ball and launch pads are simulated on the server.
- Possessed objects have real mass, collision, angular velocity, and category abilities: super hop, bounce, float, spin dash, shockwave, air cannon, or a temporary coin shower. Abilities use server cooldowns and push physical bodies rather than inflicting combat damage.
- High graphics adds soft directional shadows and HDR bloom. Effects include pooled spark particles, possession bursts, launch trails, and expanding shockwave rings. Low disables shadows/bloom, caps pixel density, and reduces local lights. These are stylized real-time browser effects, not a photorealistic production asset pack.

## Controls

WASD/arrows move; Shift runs; Space jumps. **E** possesses the targeted nearby object, or exits your current object. **G** grabs/drops a nearby object or unpossessed friend; left click throws a held body or pushes the target. **Q** uses your borrowed object's ability. **R** toggles ragdoll (or tumbles the possessed object). **V** switches first/third person. **F** returns home. **Tab/Escape** releases mouse capture; click the world or press Tab to capture again. Right-drag also turns the free-mouse view. There is no resume popup when changing tabs.

The camera uses no walking sinusoid, sprint FOV kick, impact shake, or rigid-body roll. A height deadband filters small foot-contact solver corrections. Jumps and actual physics launches still move the camera through the world. Touch controls include movement, drag-to-look, possession, grabbing, throwing, abilities, ragdoll, jump, and camera mode.

## Multiplayer

Up to eight players share a sandbox. Public sessions match players into available rooms. Private sessions generate a six-character room code; friends can enter the code, and the room button copies it. The first connected player may request the next random map from Settings, subject to a cooldown. Text chat has an unread count and a compact panel.

The Node server owns cannon-es physics, constraints, movement, grabs, possession, abilities, waves, map rotation, and cleanup. Clients render interpolated snapshots and visual effects. There is no persistent account database. Rooms are in memory and disappear when their last player disconnects. Use one Railway service instance for the in-memory room directory.

## Asset provenance

All 23 active object and creature models are by **Quaternius**, published on **Poly Pizza under CC0**. Direct Poly Pizza access was blocked in the build environment; these are checksum-verified copies from `@netforge/asset-library-files@0.2.0`, with each original source page and upstream URL preserved in `public/assets/sandbox-manifest.json`. `/credits` links every original model page. The public manifest does not relabel Kenney or user-uploaded models as Poly Pizza objects. The previous human and FPS hand models are not loaded or served by this game.

The archive's CC0 dedication and notices remain in `assets/licenses`, alongside the cannon-es MIT license. The original user uploads are preserved under `assets/source` for future use. The sandbox's static model conversion bakes source idle poses into float geometry and recomputes bounds, preserving quantized model proportions. No third-party package executable code is needed for importing art.

## Run

Node 22.13+:

```sh
npm ci
npm test
npm start
```

Port defaults to 3000; Railway supplies `PORT`. Start command: `npm start`. `/health` reports **Borrowed Body 10.0.0**.

Tests cover possession exclusivity/range/obstruction, real grab constraints, friend flinging, ragdoll recovery, cooldowns, bounded temporary objects, safe wave/map cleanup, room isolation, model hashes/source provenance, quantized geometry conversion, and camera height stability. Physics stress checks run on all three maps.

To reimport the art from a local copy of the original distribution archive, run `npm run import:sandbox -- --archive /path/to/netforge-asset-library-files-0.2.0.tgz`. The importer verifies each file against the archive index and uses the committed upstream metadata in `assets/source/sandbox-poly-pizza.json`. All required runtime models are already checked in.
