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

Ammo reserves are unlimited. Empty magazines reload automatically. Cover blocks bullets, and shooting, movement, hit detection, legal moves and capture outcomes are validated by the server. New Match is controlled by White while both players are present; if White leaves, the remaining Black player can start a new match. It is available outside combat/cinematics. Matches are in memory and end when both players leave; guest play remains available without an account.

## Run and deploy

Use Node 22.13 or newer. Run `npm ci`, `npm test`, then `npm start`. The server listens on `PORT` (default 3000), binds all interfaces, and serves both the browser game and WebSockets. Railway can deploy this private repository directly; keep its existing start command and `/health` check. Guest matches need no persistent volume; accounts need retained storage as described below.

The previous wizard game, spell systems and shop are removed; Checkfire has its own account system. Original uploaded source assets remain under `assets/source` for provenance and future reuse. The supplied Quaternius pistol and shotgun models are used in combat; the other four weapon silhouettes and chess pieces are built for this game. Source import metadata is retained in the normalized models. No external asset hosts or fonts are needed at runtime.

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

Open **Controls** to rebind **Fire, Aim, and Reload** to a keyboard letter/number or mouse button. Defaults are left mouse, right mouse, and R. Hold Fire to shoot; press Aim once to toggle ADS on, and press again to leave ADS. Escape cancels capture. Movement keys, C, V, Q and E stay reserved, and assigning an existing combat binding swaps the two actions. Controls save locally, the combat HUD shows current bindings, and Reset restores defaults. Touch fire/reload buttons remain independent. Opening Controls clears held combat input.

Only Default and the king's Tung Tung Sahur skin remain in the skin collection. The server also rejects removed cosmetics, so old browser saves or stale requests cannot equip them.

## Combat and execution update (5.5.0)

All weapon rays stop at solid cover, the arena perimeter and the floor. Leaning uses a shared, wall-clipped eye/firing position; the target hitbox follows the lean. Impact effects end at the obstruction. Alien rocks retain their rounded obstruction tests.

The shotgun now fires six 7-damage pellets (42 maximum before falloff), every 1.05 seconds, with five rounds, a 2.35-second reload, wider spread, strong falloff and a 20-metre maximum range. Its former configuration was eight 10-damage pellets every 0.82 seconds with 28-metre range.

**Aim is toggle**, including the remapped Aim binding and touch Aim button. ADS, recoil, reload hands, magazine/bolt movement and camera FOV interpolate smoothly using the recovered gun-game rigs. Sprint/reload/slide cancel ADS. Camera movement has no walking bob or impact shake.

**Shift + movement** sprints with stamina. While already sprinting, press **C** to slide for 0.8 seconds (25 stamina, 1.6-second entry cooldown); holding C does not retrigger the slide. Jumping or a collision ends it. Hold **Q/E** to lean left/right; walls limit the peek offset. Movement accelerates/decelerates, and eye height transitions gradually. Touch includes Run, Crouch/Slide, Aim, and lean buttons.

Lethal shots start a **server-synchronized 5.6-second execution cinematic** before the chess outcome resolves. Both players freeze and watch; inputs, rematches and cosmetic changes cannot skip or alter it. The director uses an establishing shot, winner close-up, then a low finishing angle with weapon-dependent timing/lens, recoil, tracer and non-graphic chess-piece fragments. Camera placement checks cover/boundaries/floor. This is a procedural chess-piece execution sequence, not a prerecorded or humanoid motion-capture animation. Timeouts resolve directly without an execution. The winner then captures/defends normally, once.

## Accounts and match chat

Use **Sign In** to sign in or create an account. Usernames are unique without regard to letter case and use 3–20 letters/numbers/underscores, starting with a letter. Passwords use 8–128 characters and are stored as individually salted scrypt hashes. Native forms use standard username/current-password/new-password autofill fields. Sign-in sets a 30-day HttpOnly, SameSite cookie; up to five active sessions per account are retained. Sign out revokes the current session. Guest play remains available, and account usernames appear in the match panel, duel HUD and chat. There is no email/password-recovery flow in this build.

**Enter** or **Chat** opens the current match's chat. Messages are server-attributed, rate-limited, length-limited and rendered as literal text. Only players in that room receive them; bots do not chat. The last 50 messages remain in memory for the room's lifetime and are sent only when chat changes. Unread messages show a badge. Typing releases mouse capture and blocks gameplay inputs; chat hides during execution cinematics. Old chat is not persisted after the room/server closes.

### Railway account persistence

Accounts and session hashes are saved atomically to `accounts.json`. Storage selection uses **DATA_DIR**, then **RAILWAY_VOLUME_MOUNT_PATH**, then an actual `/data` mount, then the repository's ignored `data/` directory. When changing directories, an existing valid account store is copied only if the destination has no store; existing destination accounts are never overwritten. Existing stores are loaded at startup; failed sign-ins never recreate or overwrite accounts.

**For Railway accounts to survive deployments, attach a persistent volume mounted at `/data` and optionally set `DATA_DIR=/data` on the service (the Railway volume path is also detected automatically).** The application can preserve accounts across process restarts and redeployments only when that directory is retained. This environment has no Railway administration access, so the volume/mount is not configured or verified here. Continue using a single application instance; simultaneous instances must not share this file store. No external database service or signing secret is required for this single-instance implementation. Do not commit the account store.

## Disconnects and bot takeover (5.5.1)

A departing player is immediately replaced by a bot in the same seat. Board turns resume automatically and live duels continue without resetting health or positions. Execution cinematics still finish normally. The remaining human may start a new match from the board/results screen, including when playing Black. If a new human joins the bot seat, normal White-controlled rematch permissions return. The room closes only when neither human remains.

## Sign-in and presentation fixes (5.6.0)

Signing in from an expired room link recovers into a fresh bot match. Missing accounts are distinguished from incorrect passwords; neither error recreates the account. Compatible browsers receive a Password Credential save request after successful authentication, with native form submission as fallback. Browser settings control password-save prompts. Only the username is remembered locally. Railway installations without a detected retained volume show a storage notice; already deleted accounts still require a backup.

Controls includes a saved **Mobile Controls** switch. Touch buttons appear only when enabled and in combat; touch devices default to enabled on their first visit. Loaded and fallback hands use neutral skin, glove and sleeve colors for both teams.

Bots wait 0.95 seconds before firing after acquiring sight, track more slowly, use short bursts, shoot no faster than every 0.45 seconds, and deal 70% weapon damage. Executions now last 5.6 seconds with weapon-specific shot timing, winner first-person views, sniper/king bullet tracking, ejected shells and impact fragments. Both players watch the same server-timed sequence.

The supplied map archives were retried but still exceed the 32 MiB transfer limit; a browser retry of the CGTrader download page failed at the network tunnel. Those maps are not imported, and the existing six-theme rotation remains in use.
