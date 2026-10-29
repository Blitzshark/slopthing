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

The two weapons are a twelve-round semi-automatic pistol and a thirty-round automatic AKM, using the supplied J-Toastie rigs. Each keeps its own magazine, fire cooldown and reload state when switched. Server-authoritative projectiles, damage, fire cadence, reloads and automatic respawns support up to 24 players. Movement uses shared fixed-step simulation, local prediction and server reconciliation. Other players interpolate between server snapshots.

Press **Tab** or click **KEYBINDS** while the mouse is released to edit controls. Every action has a primary and alternate slot. Select a slot, then press a keyboard key or any of five mouse buttons. Existing conflicts swap automatically; Delete/Backspace clears a slot and Escape cancels capture. Settings save on the device, survive reloads, and can be reset to defaults. Escape remains the browser's mouse-release key. On-screen hints follow the bindings.

The fixed HUD follows the supplied white health-bar, weapon-silhouette and ammunition reference. First-person weapons use authored skeletal idle, shooting and reload clips, plus procedural inspect/aim/movement offsets. The standalone arms mesh follows the weapon rigs' bone poses. Player and bot models use the supplied animated human character, with horizontal root motion removed so visuals stay aligned to server positions.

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

The earlier Quaternius pistol and importer remain preserved as source material; the active pistol now uses the uploaded animated J-Toastie rig. The older `.binz` upload remains archived and is not loaded.

## Checks

```sh
npm test
```

Tests cover deterministic movement, normalized diagonal speed, jump edges, crouching, directional ray intersections, direct anonymous entry, removed account routes, input validation, authoritative fire cadence, damage, reload locking and automatic respawn. Additional tests cover dummy hit/reset behavior, bot engagement boundaries and damage, bot defeat/reset, cover collision, imported mesh integrity/material batching, keyboard/mouse validation, binding conflict swaps, AKM automatic fire and separate weapon reload state. Browser checks exercise mouse capture, firing, reload, inspect, dummy knockdown, combat-zone entry/exit binding persistence and real rebound gameplay, two-client character rendering, and WebGL errors.
