# Checkfire

A multiplayer 3D chess game where captures are decided in a gunfight. Play as the attacking or defending piece in a compact arena, then return to the board. Gunfights start in **first person** with the weapon/hand viewmodel. **V** can still toggle cameras; your board camera is restored afterward. An empty seat is filled by a bot; share the room link to play a friend.

Each piece has its own loadout:

| Piece | Weapon |
| --- | --- |
| Pawn | P9 pistol |
| Knight | Breach shotgun |
| Bishop | Vigil sniper |
| Rook | Bastion machine gun |
| Queen | Regent rifle |
| King | Sovereign hand cannon |

Select your piece and click a highlighted legal destination. Ordinary moves happen on the board. A capture starts a 45-second duel after a short countdown. If the attacker wins, the capture proceeds; if the defender wins, the attacking piece is removed and the defender remains. At the time limit, higher health wins; ties favor the defender. Castling and en passant follow chess rules; pawns automatically promote to queens. Checkmate, drawn chess positions, or losing an attacking king ends the match.

## Controls

- Board: click a piece, then a highlighted square.
- Combat: WASD/arrows move, mouse looks, click fires, right mouse aims, R reloads, Shift sprints, Space jumps, C crouches.
- V switches first/third-person views in both phases.
- Click the arena to capture the mouse. Escape releases it; there is no resume popup.
- Touch: movement pad, drag to look, Fire, Reload and Jump buttons.
- High/Low graphics toggles shadows and resolution.

Ammo reserves are unlimited. Empty magazines reload automatically. Cover blocks bullets, and shooting, movement, hit detection, legal moves and capture outcomes are validated by the server. New Match is controlled by White and is available outside combat. Matches are in memory and end when both players leave; no accounts or persistent progression are required.

## Run and deploy

Use Node 22.13 or newer. Run `npm ci`, `npm test`, then `npm start`. The server listens on `PORT` (default 3000), binds all interfaces, and serves both the browser game and WebSockets. Railway can deploy this private repository directly; keep its existing start command and `/health` check. A persistent volume is not required.

The previous wizard game, spell systems, sign-in and shop are removed. Original uploaded source assets remain under `assets/source` for provenance and future reuse. The supplied Quaternius pistol and shotgun models are used in combat; the other four weapon silhouettes and chess pieces are built for this game. Source import metadata is retained in the normalized models. No external asset hosts or fonts are needed at runtime.

## Arenas and skins (5.1.0)

Every capture generates a fresh server-owned arena: Sunken Courtyard, Copper Foundry, Jade Archives, and Moonlit Terraces rotate without consecutive theme repeats. Seeded cover variations and mirroring change the layout. Both players receive the same layout, and movement, bullet obstruction, and bot navigation all use it. Spawns stay clear and arena routes remain connected.

Open **Piece Skins** to equip a cosmetic separately for each piece. Default is available for all six pieces. The king also has the uploaded **Tung Tung Tung Sahur by CalinnHotCake**. Choices save in the browser and sync to opponents; changing cosmetics is disabled during duels. Team-coloured base rings distinguish White and Black. Skins do not change hitboxes, health, or weapons.

The uploaded **Chess Set by Pia Leung** supplies the six piece meshes; its decorative scene board is not used. The uploaded king FBX supplies the extra cosmetic. Source archives contained no license documents; original source terms apply. Source files and converted hashes are recorded in `assets/source/chess-skins-manifest.json`. Rebuild normalized models using `blender -b -t 2 --python scripts/import-chess-skins.py`. These models load locally without external CDNs.

## Board controls, model skins, and restored hands (5.2.0)

Drag the chessboard to orbit, scroll/pinch to zoom, and right-drag or Shift-drag to pan. **Reset View** restores the view for your side. Dragging suppresses square selection, while a short click still selects and moves pieces. Pieces animate between squares, knights arc higher, castling moves both pieces, and removed pieces shrink away. Combat does not reset the board orbit.

**Piece Skins** currently offers Default for every piece and Tung Tung Tung Sahur for the king. The earlier themed geometry skins and recolours have been removed; old saved selections migrate to Default. Team bases and combat stats remain unchanged.

The duel arenas are now **36 × 44 metres**, about three times the original floor area, with farther spawn points, side routes and additional cover. Courtyard planters, foundry pipework, archive shelves/books, and moonlit crystals distinguish the environments; each theme also has its own sky and lighting. Collision, shots and bot routes continue to share the server layout.

First-person combat restores the exact old gun-game JSON assets: J-Toastie's rigged arms, Glock and AKM, Quaternius's sniper, and J-Toastie's FPS-pack shotgun. Original skeletal cloning, bone retargeting, fixed-length arm IK, grip profiles, reload poses and pistol slide cycling are reused/adapted for chess loadouts. They load locally using the original compressed files. `assets/source/restored-fps-manifest.json` records byte hashes and original commit paths. No procedural capsule arms are used after the rig assets finish loading. Walking adds no camera shake or weapon bob.

## Custom industrial and alien arenas (5.3.0)

**Dockyard 07** and **Vesper / Alien Badlands** lead the six-theme duel rotation. These are original procedural environments: all three supplied map ZIPs exceeded the attachment transfer limit, and the CGTrader download page returned HTTP 403. Their geometry/textures could not be imported. No third-party map import is claimed.

Dockyard 07 uses cargo-container lanes, loading markings, overhead crane beams/hooks, corrugated walls, pipes, lamps and an exterior factory skyline. Vesper uses original shader-based rock/dust materials, rounded boulder cover, displaced distant terrain, cliffs, mineral veins, crystals, drifting particles, a ringed planet and a moon. The flat combat shelf keeps movement and aiming stable; elevated terrain is scenery beyond the arena boundary. Boulder movement and shot obstruction use rounded ellipsoid collision, while industrial cover uses box collision. Layouts remain shared between players and bots.

Both maps use the existing 36 × 44 metre bounds and seeded cover variations. Static meshes sharing materials are batched to reduce draw calls. Low graphics disables shadows and reduces particle counts. The environment module generates textures/material detail locally and releases geometry, materials and label textures when switching maps.

## Shooting keybinds (5.4.0)

Open **Controls** to rebind **Fire, Aim, and Reload** to a keyboard letter/number or mouse button. Defaults are left mouse, right mouse, and R. Hold the assigned fire/aim control; release stops it. Escape cancels capture. Movement keys, C and V stay reserved, and assigning an existing combat binding swaps the two actions. Controls save locally, the combat HUD shows current bindings, and Reset restores defaults. Touch fire/reload buttons remain independent. Opening Controls clears held combat input.

Only Default and the king's Tung Tung Sahur skin remain in the skin collection. The server also rejects removed cosmetics, so old browser saves or stale requests cannot equip them.
