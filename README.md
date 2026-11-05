# Camouflage Hunt

A 3D camouflage-hunt game with public/private lobbies, paintable bodies and solo bot support. Hiders use a third-person camera; hunters use first-person rigged weapon viewmodels. Both teams use the same paintable bodies, with hunters scaled to 150% of the normal size.

## Rules

- A shared lobby fills six spots with bots. Up to 40 humans can join one server instance. Created lobbies support 2–12 players, public discovery or private six-character invite codes, a waiting room, optional bot fill and host-controlled starts. Empty lobbies are removed; host departure transfers ownership. Choose a preferred team in the menu; the preference is applied when teams are assigned. Joining during an active hunt spectates until the next round.
- Hiders get 100 HP and two decoy clones per round. They paint their own bodies to blend into the environment, rotate, slightly resize and lock their position. Scenery copying is disabled on both client and server. Clones use the exact same appearance and scale as the painted body and break when shot.
- Whistle manually or automatically every 25 seconds. Nearby hunters hear a directional sound and a brief pulse. Manual whistles have an eight-second cooldown.
- Hunters have 180 HP. Shooting scenery costs five HP per trigger; shooting a decoy is safe. Hiders win by surviving or outlasting the hunters.
- Hunters wait through 20 seconds of hiding. The hunt lasts three minutes, followed by a nine-second result phase. Eliminating all hiders wins the hunt.
- Bots navigate the imported architecture, hide near architectural cover, flee nearby hunters and investigate witnessed movement or audible whistles. They do not continuously shoot at every hidden player using server position knowledge.

## Controls

WASD moves, mouse looks, Space jumps, Shift sprints, Ctrl crouches, and Escape releases the mouse without a resume popup. Walking does not shake the camera. Settings supports remapping keyboard and mouse actions.

| Hiders | Hunters |
| --- | --- |
| P: paint your body | LMB: fire; RMB: toggle aim |
| Q: leave a decoy | Pump shotgun only |
| F: whistle | R: reload |
| E: rotate | Automatic reload on an empty magazine |
| X: lock/unlock position | Misses cost five health |
| Z/C: smaller/larger (80–115%) | Weapon damage falls off over distance |

V changes the spectator target. Mobile mode provides a movement stick, drag-to-look, and context-sensitive action buttons.

## Maps and models

The Townhouse has a living room, kitchen, study, gallery, bedroom and sunroom connected by a main hall and side doors. Restoration Workshop has a showroom, print room, stockroom, restoration area and office. Both include windows, furnished cover, room lighting, textured floors and wall trim. The Palace Courtyard remains in the map rotation. Hosts can select a map when creating a lobby. Every indoor room is reachable by the enlarged hunter bodies.

The rounded humanoid and colorful shotgun are newly modeled from the reference images supplied by the user. They are not original downloaded game files. Editable Blender sources and the reproducible generation script are included. The character has Idle/Walk/Run animations; the first-person shotgun retains the arm rig and has a separate moving fore-end.

## Body painting

Open Paint Body from the menu/lobby or press P as a hider. Paint directly on the character inside the map. Choose Classic, Broad, Round, Tall or Slim proportions; all use the rounded humanoid model. Use the HSV wheel, RGB/hex controls and palette to choose colors. Brush size, mirror, fill, undo and an environment-sampling eyedropper are available. Right-drag (or drag empty background) to turn, and use the wheel to zoom. P, Escape or Finish Painting saves and closes. The round keeps running while you paint.

Saved drawings persist in this browser and are shared only with the joined lobby. Images remain bounded PNGs; appearance updates are sent on save/join, not in every movement snapshot. Controls are grouped by their current role; obsolete keybinds are removed during settings migration. Body rotation uses E; shotgun reload uses R.

## Imported environment and models

The courtyard map uses **Classic Sponza**, a detailed textured courtyard with columns, arches, cloth galleries and stonework. Its 72 texture images were resized to at most 512 pixels and converted to WebP. The runtime GLB is 13.4 MB, compared with the source file's 73.3 MB; a precompressed transfer copy is included. Imported chair, barrel and crate models and Sponza's original vase/foliage meshes are scenery only. Hiders, hunters and decoys use the shared paintable body geometry. Collisions follow the ground-floor architecture and decorative vessels. Cloth blocks vision but allows movement and bullets.

The scene uses physically based materials, HDR environment lighting, optional sun shadows and instanced static geometry. Low graphics disables shadows and reduces render resolution. Asset credits and license links are accessible from the menu and `/credits.html`; source URLs and file hashes are in `assets/manifest.json`.

## Run and deploy

Use Node 22.13 or newer:

```sh
npm ci
npm test
npm start
```

The server listens on `PORT`, default 3000. `/health` reports version 9.3.0. Railway uses `railway.json`. The server simulates at 60 Hz and sends snapshots at 30 Hz. Clients predict local input, reconcile acknowledged movement and interpolate remote players. Real latency depends on the connection and server location.

Existing accounts, salted scrypt password hashes and session cookies are retained. Native login forms support browser password saving; the browser controls whether it prompts. Mount a Railway volume at `/data` and set `DATA_DIR=/data` to preserve accounts across deployments. The legacy `tag-accounts.json` filename remains for compatibility.

Tests cover damage and wall collisions, clone limits, whistles, transformations, role assignment, round transitions, reloads, navigation, real WebSocket clients, persistent accounts, served assets and embedded map textures.
