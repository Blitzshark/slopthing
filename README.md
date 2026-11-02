# Ironbound

A desktop medieval battle game combining close-range sword fighting, shields, magic, grabs, and articulated ragdolls with **16-vs-16 army battles**. This replaces Borrowed Body.

## Playable build

- **32 soldiers:** two armies of sixteen. Up to eight humans replace computer-controlled soldiers, with public matchmaking and private friend-room codes. New players deploy fresh at their army's spawn.
- **Three weapon loadouts:** longsword and shield, greatsword with two-handed guard, or battle axe and shield. Weapon lengths, damage, charge time, recovery, and stamina costs differ. Greatswords can cleave up to three targets; one-handed cuts hit one target per swing.
- **Desktop melee:** hold/release attack for charged cuts; mouse direction selects left/right slash, and Alt selects overhead. View pitch adjusts the strike's height. The server tests blade segments and their swept motion against enemies and static geometry. Walls stop swings. Guards require facing the attacker and contact near the shield or guarding blade. A timed block within 250 ms parries and staggers the attacker. Blocking costs stamina and guard breaks expose the defender.
- **Sorcery:** fireballs travel and explode, lightning strikes nearby enemies, and force pushes knock soldiers into physics ragdolls. Spells consume mana and use server cooldowns. A few soldiers cast fireballs while closing with the enemy.
- **Physical reactions:** eleven constrained rigid bodies drive the knight's skeleton during knockdowns. Recover after a short delay or automatically when the knockdown expires. Weakened/downed enemies and bodies can be grabbed and thrown. Respawns safely release grab constraints.
- **Army skirmish:** Castle Approach has opposing gates, battlements, cover, elevated ruins, ramps, castle assets, and a central approach. Soldiers march, path around obstacles, close to their weapon's reach, attack, block, and respawn. First army to 75 kills wins, with a five-minute time limit and a ten-second result screen. Death returns a soldier after six seconds; dead humans can spectate teammates.

## Controls

WASD/arrows move; Shift sprints; Space jumps. Hold and release **left mouse** to attack. Hold **right mouse** to guard; time the initial raise to parry. **Alt + left mouse** makes an overhead cut. **F** kicks, or throws a held body. **G** grabs/releases a nearby weakened or downed soldier. **R** recovers/breaks a grab after the short knockdown delay. **Q** casts the selected spell; **Z** cycles force/fire/lightning. **1 / 2 / 3** select longsword/greatsword/axe outside an attack. **V** switches first/third person. Tab/Escape releases mouse capture. Click the world to capture the mouse again. Changing tabs clears held input without opening a resume popup.

First person uses the actual knight body with its head and helmet hidden. Two-bone arm posing seats the weapon in the imported hand slot. The camera follows authoritative movement with no procedural walking bob, impact shake, rigid-body roll, or sprint FOV kick. Touch controls support movement, jumping, weapon switching, held attack/block, magic, kick, grab, recover, and camera switching.

High graphics enables soft shadows, HDR bloom, and SMAA. Low disables the postprocessing/shadows and caps pixel density. Melee sparks, hit bursts, force shockwaves, fire trails, and short lightning arcs are pooled or cleaned up after use.

## Architecture and assets

The Node server owns movement, health, stamina, mana, attacks, collision tests, guard/parry timing, damage, scoring, spells, ragdolls, grabs, army behavior, round results, and respawns. Physics uses cannon-es with two 1/60-second steps per server tick. Clients render interpolated state and skeletal animation. Desktop swings follow defined paths; this build uses keyboard/mouse controls.

Knight/castle art is **KayKit CC0 by Kay Lousberg**, from the Adventurers and Dungeon Remastered packs. The knight retains an imported skeleton and eight authored clips. The source archive is `@waica/archetype-third-person@0.31.1`; exact source repositories, commits, and clip trimming are recorded in `assets/licenses/KayKit-ATTRIBUTION.md`. Weapon models are **Quaternius CC0 models published on Poly Pizza**, distributed through `@netforge/asset-library-files@0.2.0`. `/credits` links original sources. `public/assets/battle-manifest.json` records all active files and hashes.

The previous user-uploaded art and source records remain under `assets/source` and legacy asset paths in the repository. The current server exposes only the active battle asset manifest. No legacy possession, horror, or shooter systems are active.

Rooms are in memory and disappear when their last human leaves. Use one Railway instance for room matching; no persistent volume or sign-in database is required. The service caps active rooms at eight and humans at eight per room.

## Run and verify

Node 22.13+:

```sh
npm ci
npm test
npm start
```

Port defaults to 3000; Railway supplies `PORT`. Start command: `npm start`. `/health` reports **Ironbound 11.0.0**.

Tests cover charged and single-hit blade sweeps, view-pitch strike height, wall obstruction, frontal/back guards, timed parries, stamina gates, magic, ragdoll recovery, constrained grabs/throws, safe respawns, scoring/reset, army routes and actual combat, asset hashes/rigs, camera height stability, private rooms, and input isolation. The army stress check simulates a live 32-soldier fight and verifies finite physics state.

Desktop Chromium checks verify charged hits, guarding, force knockdowns, recovery, and hand-to-hilt alignment. A touch viewport check verifies attacks, spells, weapon switching, and the 32-soldier roster without browser errors.
