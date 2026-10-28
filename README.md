# Placeholder

A minimal multiplayer first-person shooter. Open the page, click the scene to capture the mouse, and play on a plain 160 m baseplate. No loading screen, accounts, friends, bots, modes, crates or progression.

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

The sole weapon is a six-round revolver with a replenishing reserve. Server-authoritative projectiles, damage, fire cadence, reloads and automatic respawns support up to 24 players. Movement uses shared fixed-step simulation, local prediction and server reconciliation. Other players interpolate between server snapshots.

The fixed HUD follows the supplied white health-bar, weapon-silhouette and ammunition reference. The procedural viewmodel has off-white gloves, dark sleeves, a six-chamber cylinder, trigger, hammer, sight assembly and separate inspect/recoil/reload motions. The world is intentionally just a baseplate and sky.

## Supplied asset

`assets/source/model_file.binz` preserves the user's original upload. It has no recognizable model header or readable mesh metadata and is **not loaded by the game**. No third weapon reference image was received. The current revolver is a procedural replacement, not a conversion of this file. A GLB/GLTF, FBX or OBJ export, with textures if applicable, is needed to replace it with the exact supplied model.

## Checks

```sh
npm test
```

Tests cover deterministic movement, normalized diagonal speed, jump edges, crouching, directional ray intersections, direct anonymous entry, removed account routes, input validation, authoritative fire cadence, damage, reload locking and automatic respawn. Browser checks additionally exercise mouse capture, firing, reload, inspect and WebGL errors.
