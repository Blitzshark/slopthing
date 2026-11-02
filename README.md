# Hideout

A multiplayer prop-hunt game replacing Ironbound. One hunter searches for players disguised as objects. An alternate **Animal Instinct** mode adds wandering animal decoys. The map and prop placements are generated afresh every round.

## Round rules

- Up to 12 humans per room, public matchmaking by mode or private invite codes.
- 12 seconds to assemble, 20 seconds for hidden players to find a position, then a 150-second hunt.
- The hunter starts with `max(3, hidden players)` guesses. Each shot consumes one guess; finding a player refunds it. A miss into scenery, a wall, or empty space costs a guess.
- Weapons check one target per shot, including the shotgun. Walls and innocent objects stop shots; no multi-target free guesses.
- Finding every hidden player wins for the hunter. Running out of time or guesses wins for the hidden players. Results last ten seconds; the next round changes the map and rotates the hunter.
- Late arrivals spectate until the next round. A lone human hunts three practice props. In multiplayer, humans fill the hidden roles.
- Disguises can move, rotate, change type, lock position, and scale between 80% and 120%. Walls and scenery constrain placement. Animal players normally move at decoy speed; Shift lets them run.

## Weapons and progress

Pistol is unlocked initially. Shotgun costs 120 credits, sniper costs 220. A find earns 15 credits, winning earns 60, and completing a lost round earns 25. The menu armory unlocks/equips guns. During the assembly/results phase, clicking the center inventory panel also opens the armory. Active hunters cannot switch weapons mid-hunt.

Browser saves contain signed progression tokens; the server validates purchases and match rewards. Set a stable **`SAVE_SECRET`** Railway environment variable to keep saves valid across deployments. Without it, a random signing key is stored in `data/hunt-save-key` (or `$DATA_DIR/hunt-save-key`); that fallback survives restarts only while its filesystem persists. There is no account system. Clearing browser data removes the local save. Room state is in memory; use a single Railway instance.

## Controls

WASD/arrows move; mouse or touch drag looks around. Left click fires a hunter guess. Right click toggles aim. V switches the hunter between first/third person. Q/E rotate a disguise, +/− resize it, F changes its type, R locks/unlocks it. Shift runs in animal mode. Tab/Escape frees the mouse. Touch buttons cover movement, rotation, resizing, changing, locking, firing, and aiming. Switching tabs clears held input without a resume popup.

First-person hands use the original user-supplied J-Toastie FPS rig. The hunter uses the original gun-game HumanTemplate survivor, with imported idle/walk clips. Pistol, shotgun, and sniper use the retained Quaternius FBXs. Opaque firearm materials are corrected on import. The camera has no walking bob or shake. Low graphics turns off shadows and reduces resolution.

## Assets

**Map/object art is temporary, pending the user's supplied models. Animal Instinct uses 17 animal choices from the uploaded Farm Animal Pack and Animated Animal Pack.** Duplicate cow/horse entries use the animated versions. Original armatures, idle/walking takes, and model colors are retained. Four farm animals without a walk take reuse compatible leg rotations from the farm zebra, preserving their proportions. Decoys alternate walking and idle pauses; players use the same animation paths. Current object props are retained CC0 Kenney models. Character/hands and firearms are the user's earlier uploads; preserve their source licensing terms. `public/assets/hunt-manifest.json` records active GLB hashes and provenance. Original uploaded files remain under `assets/source`. Legacy assets remain archived but are not exposed by the active HTTP allowlist. Medieval combat code is removed.

## Run

Requires Node 22.13+.

```sh
npm ci
npm test
npm start
```

Railway uses `npm start`, its supplied `PORT`, and `/health`, which reports **Hideout 12.0.0**. The server owns roles, transforms, shots, occlusion, guesses, rewards, unlocks, and rounds. Clients render interpolated state. All active model files are served locally; no external model CDN is needed.

Tests cover guess limits/refunds, weapon cooldowns, obstruction, role permissions, resize/rotation/locking, seeded maps, animal decoys, late joins, round rotation, disconnects, signed saves and purchases, asset hashes, private rooms, and input isolation. Desktop browser checks cover a real two-client match and model rendering. Touch checks cover animal mode, all three firearms, firing, menu purchases, and reload persistence.

Animal conversion: `blender -b -t 2 --python scripts/import-farm-animals.py`. Original FBXs are archived under `assets/source/farm-animals` and `assets/source/animated-animals`. `Animals.undefined-zip.zip` could not be transferred because it exceeds the tool's 32 MiB file limit; it is not included.
