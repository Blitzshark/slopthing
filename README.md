# Placeholder

A minimal multiplayer first-person shooter. Open the page, click the scene to capture the mouse, and play on a dim 160 m baseplate with a practice range and a marked bot combat area. No loading screen, accounts, friends, modes, crates or progression.

## Run

Node.js 22.13+ is required.

```sh
npm ci
npm start
```

Open `http://localhost:3000`. Open a second browser window to join the same server. `PORT` selects the HTTP/WebSocket port; Railway's existing `npm start` and `/health` configuration works unchanged. Run one replica for a shared match; this version uses only in-memory state and needs no database or volume.

## Controls

| Input         | Action              |
| ------------- | ------------------- |
| WASD / arrows | Move                |
| Mouse         | Look                |
| Left mouse    | Fire (hold for AKM) |
| Right mouse   | Aim                 |
| R             | Reload              |
| I             | Inspect             |
| Shift         | Sprint              |
| C             | Crouch              |
| Space         | Jump                |
| 1 / 2         | Pistol / AKM        |
| Tab           | Edit keybinds       |
| Escape        | Release mouse       |

The four weapons are a twelve-round pistol, thirty-round automatic AKM, five-round sniper and six-shell shotgun. The sniper has six-power factory scoped aiming, high body/head damage and a 1.15-second shot interval. The shotgun fires eight pellets per shell, with spread and damage falloff over distance. Each weapon keeps its own magazine, cooldown and reload state when switched. Server-authoritative projectiles, damage, fire cadence, reloads and automatic respawns support up to 24 players. Movement uses shared fixed-step simulation, local prediction and server reconciliation. Other players interpolate between server snapshots.

Press **Tab** or click **KEYBINDS** while the mouse is released to edit controls. Every action has a primary and alternate slot. Select a slot, then press a keyboard key or any of five mouse buttons. Existing conflicts swap automatically; Delete/Backspace clears a slot and Escape cancels capture. Settings save on the device, survive reloads, and can be reset to defaults. Escape remains the browser's mouse-release key. On-screen hints follow the bindings.

The fixed HUD follows the supplied white health-bar, weapon-silhouette and ammunition reference. First-person weapons use authored skeletal idle and reload clips, plus procedural inspect/aim/movement offsets. The AKM keeps its authored firing clip. The pistol now keeps its idle hand grip during firing and cycles only the slide, with restrained recoil that recovers smoothly; it no longer plays the full-arm shooting gesture. The standalone arms mesh follows the weapon rigs' bone poses. Player and bot models use the supplied animated human character, with horizontal root motion removed so visuals stay aligned to server positions.

## Gunsmith

Press **B** or click **GUNSMITH** with the mouse released. Each weapon supports one option in each of five slots: optic, muzzle, barrel, magazine and underbarrel. Changes preview on the weapon and save per weapon on the device. The panel shows capacity, reload time, aim time, control, range and mobility, including trade-offs.

Options include red-dot/3×/6× optics, compensators/suppressors, long/light barrels, extended/fast magazines and vertical/tactical grips. Optics change scoped zoom; recoil control affects camera kick; barrel and grip choices affect pellet spread, range, aim time and movement; magazine choices affect capacity and reload time. Suppressors reduce shot sound and muzzle flash. Attachments do not increase base bullet damage. The server validates loadouts, clamps ammo when capacity decreases, and never grants free rounds when capacity increases—reload to fill the larger magazine. Fire cooldowns and active reload timers survive changes. A reload fills at most the capacity it started with, so changing magazines mid-reload cannot combine a faster reload with a larger free fill. Other players see the equipped attachments.

## Training range

Three practice dummies stand to the left of spawn. Shots deal server-authoritative body/head damage, briefly show a health bar, and knock the dummy down at zero health. Dummies reset after two seconds.

Enter the marked **LIVE FIRE** gate to the right of the practice range to fight the pistol bot. It acquires living players inside the area, waits 1.2 seconds before engaging, strafes, fires with imperfect aim, and reloads. Cover blocks both bullets and movement. The bot cannot damage players outside the combat area, and it stops firing when nobody remains inside. Defeated bots reset after four seconds. All dummies and the bot are shared across clients.

## Supplied assets

Credit: **J-Toastie** for the four new uploaded FBX files, preserved under `assets/source/j-toastie/`:

| File              | Use                                              |
| ----------------- | ------------------------------------------------ |
| FpsAKM.fbx        | AKM model and idle/fire/reload animations        |
| FpsGlock.fbx      | Pistol model and authored weapon animation clips |
| RiggedFpsArms.fbx | First-person arms, driven by weapon bone poses   |
| HumanTemplate.fbx | Shared animated player and bot model             |

The archives contain FBX models with materials and animation data, without separate texture files. `node scripts/import-rigs.mjs` regenerates the browser JSON assets and gzip copies. The server negotiates gzip when supported; all models are served locally. The compressed assets total approximately 1.6 MB.

The new `Quaternius-Shotgun_3.fbx` and `Quaternius-SniperRifle_1.fbx` models are the supplied static shotgun and sniper meshes. Credit: **Quaternius**. Run `node scripts/import-long-guns.mjs` to regenerate their browser assets. They use the existing rigged first-person arms, with procedural pump/recoil motion and scoped aiming.

The earlier Quaternius pistol and importer remain preserved as source material; the active pistol now uses the uploaded animated J-Toastie rig. The older `.binz` upload remains archived and is not loaded.

## Checks

```sh
npm test
```

Tests cover deterministic movement, normalized diagonal speed, jump edges, crouching, directional ray intersections, direct anonymous entry, removed account routes, input validation, authoritative fire cadence, damage, reload locking and automatic respawn. Additional tests cover dummy hit/reset behavior, bot engagement boundaries and damage, bot defeat/reset, cover collision, imported mesh integrity/material batching, keyboard/mouse validation, binding conflict swaps, AKM automatic fire and separate weapon reload state, sniper damage/cadence, shotgun pellet accounting, attachment validation/stat trade-offs and loadout ammo invariants. Browser checks exercise mouse capture, firing, reload, inspect, dummy knockdown, combat-zone entry/exit binding persistence and real rebound gameplay, two-client character/attachment rendering, pistol slide/hand continuity, saved attachment builds, scoped aiming and WebGL errors.
