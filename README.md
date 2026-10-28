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

| Input         | Action                |
| ------------- | --------------------- |
| WASD / arrows | Move                  |
| Mouse         | Look                  |
| Left mouse    | Fire (semi-automatic) |
| Right mouse   | Aim                   |
| R             | Reload                |
| I             | Inspect               |
| Shift         | Sprint                |
| C             | Crouch                |
| Space         | Jump                  |
| Escape        | Release mouse         |

The sole weapon is a twelve-round pistol using the supplied Quaternius FBX model, with a replenishing reserve. Server-authoritative projectiles, damage, fire cadence, reloads and automatic respawns support up to 24 players. Movement uses shared fixed-step simulation, local prediction and server reconciliation. Other players interpolate between server snapshots.

The fixed HUD follows the supplied white health-bar, weapon-silhouette and ammunition reference. The viewmodel uses the supplied pistol geometry, a moving slide and magazine, smooth off-white gloves with curved fingers and seams, and connected forearms that follow the reload. Inspect, aiming, recoil and movement have separate motions.

## Training range

Three practice dummies stand to the left of spawn. Shots deal server-authoritative body/head damage, briefly show a health bar, and knock the dummy down at zero health. Dummies reset after two seconds.

Enter the marked **LIVE FIRE** gate to the right of the practice range to fight the pistol bot. It acquires living players inside the area, waits 1.2 seconds before engaging, strafes, fires with imperfect aim, and reloads. Cover blocks both bullets and movement. The bot cannot damage players outside the combat area, and it stops firing when nobody remains inside. Defeated bots reset after four seconds. All dummies and the bot are shared across clients.

## Supplied asset

`assets/source/Quaternius-Pistol_5.fbx` is the original model from the user's **Pistol by Quaternius** ZIP. Credit: Quaternius. The archive contained one static FBX and no additional texture or animation files.

`scripts/import-pistol.mjs` converts its complete 2,904-vertex mesh into `public/assets/pistol.json`, orients/scales it for first-person use, corrects the FBX's transparent materials, groups draws by material, and separates slide and lower magazine geometry for procedural animation. Run `node scripts/import-pistol.mjs` to rebuild the browser asset. No runtime FBX library or external asset host is needed.

The earlier `assets/source/model_file.binz` upload remains preserved as source material and is not loaded.

## Checks

```sh
npm test
```

Tests cover deterministic movement, normalized diagonal speed, jump edges, crouching, directional ray intersections, direct anonymous entry, removed account routes, input validation, authoritative fire cadence, damage, reload locking and automatic respawn. Additional tests cover dummy hit/reset behavior, bot engagement boundaries and damage, bot defeat/reset, cover collision, and imported mesh integrity/material batching. Browser checks exercise mouse capture, firing, reload, inspect, dummy knockdown, combat-zone entry/exit and WebGL errors.
