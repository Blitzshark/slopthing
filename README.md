# Ironbound

A 2D online cooperative moving-train shooter. The crew stays aboard a long, walkable train, shoots enemies on both flanks, handles physical emergencies, collects combat power-ups, defeats stage bosses, and votes on upgrades between crossings. This replaces the town-scavenging journey from The Last Lantern.

## Run

Node 22.13+ is required. Run `npm ci`, then `npm start`, and open http://localhost:3000. Railway uses the existing `npm start` and `/health` settings. `PORT` overrides the default port. No external assets or build step are required; all art is drawn locally in Canvas.

## Crews

Quick Play joins an open expedition. Create a public/private crew with 1–6 seats and optional bot fill. Invite friends with the six-character code. Custom crews wait for the host to start; host privileges migrate when the host leaves. Bots fill vacant seats when enabled. Rooms and runs live in server memory. Browser settings save name, color, keybinds, and audio preference; accounts and persistent volumes are not required.

## The run

The train moves automatically throughout combat and upgrade intervals. The crew can move between cars but cannot leave the deck. Three crossings have timed waves followed by a boss:

| Crossing | Wave duration | Boss |
| --- | --- | --- |
| Ember Badlands | 45 seconds | The Iron Rider, a mounted gunner |
| The Drowned Reach | 50 seconds | Heart of the Mire, a tentacled creature |
| Stormbreak Viaduct | 55 seconds | The Storm Engine, an armored locomotive |

Each boss has four attack patterns, with faster attacks below half health: targeted warning zones, projectile fans/rings, reinforcements, and stage-specific hazards. Boss health scales with crew size. Camera pans, letterboxing, stage reveals, and endings are synchronized, and combat timers pause during cinematics.

Between crossings, everyone gets 12 seconds to vote for one of three shared upgrades. Each crew member has one changeable vote, including bots. A tie resolves by card order. The chosen upgrade persists for the rest of the run: reinforced hull, increased crew damage, extra health/kits, stage shields, or longer emergency deadlines. Downed/lost crewmates return between stages, and health/ammunition/kits are replenished in part.

Defeat the third boss to win. Lose the shared hull or have every crew member downed to lose. The host can restart after either ending. A bot-assisted run typically takes around four minutes, varying with combat and crew size.

## Cooperation

An emergency appears at a marked station on the deck. Hold interact nearby to work; firing interrupts your own work, so teammates must provide cover. Multiple people can contribute to the same repair. Completion restores some hull and engine power; missing the deadline damages the train.

- **Vent pressure:** overheating increases reload time until resolved.
- **Stoke the furnace:** the engine drains faster; low engine power slows the train.
- **Patch the brake line:** the hull takes continuing damage while the line is broken.
- **Extinguish fire:** hull damage continues and the ammunition locker is unavailable.
- **Reset relay:** failure triggers a blackout and a boarding brute.

Solo crews get shorter work requirements and at most one active emergency. Larger crews can face up to three at once. Bots prioritize revives and emergency assignments, dodge imminent warnings/shots, shoot while covering, use medical kits, and visit the ammo locker.

A downed crewmate can be revived by holding interact nearby for 2.3 seconds. They are lost after 30 seconds if not helped, returning at a stage clear. The whole team being downed ends the run immediately.

## Weapons and powers

Everyone starts with a revolver, repeater, and coach gun. Each has its own magazine, spread, range, cadence, and reload. Reserve ammunition is shared between your weapons. Empty guns automatically attempt a reload. The rear ammunition locker gives reserve ammo on an eight-second personal cooldown. Crew members cannot shoot each other.

Power-ups spawn on the deck and from enemy kills; walk over them to collect:

- **Overdrive:** double fire rate for 14 seconds.
- **Ghost rounds:** pierce up to three enemies for 16 seconds.
- **Chain lightning:** hits arc to up to three nearby enemies for 14 seconds.
- **Aegis:** add 60 personal shield.
- **Field repair:** restore 70 shared hull.

Changing encounters include crossfire, supply drops, blackouts, hound packs, and relay surges. Original art includes an extended locomotive/cargo train, mounted outlaws, three boss silhouettes, readable power diamonds, task rings/progress, warning zones, projectile trails, electrical arcs, impacts, smoke, rain, local lighting, and synthesized audio. There is no walking camera shake.

## Controls

| Action | Default |
| --- | --- |
| Move aboard | WASD / arrows |
| Aim / shoot | Mouse / left click |
| Work, resupply, revive | Hold E nearby |
| Reload | R |
| Use medical kit | Q |
| Sprint | Shift |
| Switch gun | 1–3 / inventory buttons |
| Settings | Escape |

Movement/action bindings are remappable. Touch devices show movement and action buttons and aim at the nearest enemy. Small-screen cameras follow the local crewmate along the deck. Changing tabs clears held inputs without a resume dialog.

## Validation

`npm test` covers crew filling, moving-deck transport/bounds, task proximity and fire interruption, failure consequences, real power effects, piercing/chain damage, incoming projectiles reaching crew, stage/boss flow, cinematic pause, upgrade vote authority/persistence, win/loss/revive behavior, bot combat/support, and two-client private lobbies with host migration. The networking tests need permission to bind to localhost. Browser checks cover crew joining, combat, boss reveals, shared voting, stage transitions, controls, and mobile layout.

The server owns combat, tasks, pickups, shared resources, stages, and votes at 60 Hz and broadcasts snapshots at 20 Hz. Clients smooth movement and camera motion. Actual latency depends on connection/server location. No production debug or teleport controls are exposed.

Older source tools and 3D assets remain archived in the repository but are not served by this game.
