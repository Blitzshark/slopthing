# Playroom

A game browser with six built-in, playable prototypes. Browse illustrated game pages, filter by genre, search, save favorites, or jump back into recently played games. Play Now joins a public server; Host Friends creates an unlisted room with a shareable link and six-character code. Each room supports up to six people, with a helper bot when one human is playing.

| Experience | Playable loop |
| --- | --- |
| Pocket Disaster | Steal three valuables from a giant kitchen, avoid a roaming vacuum and deliver the loot to the van. Giant furniture, a spoon and climbable steps establish the miniature scale. |
| Borrowed Bodies | Possess a pigeon, cart, camera or vending machine while completing parcel deliveries. Flight, a dash, scanning and nearby healing have different strengths and drawbacks. |
| The Previous Shift | Record movements on pressure plates, rewind, and work alongside solid copies of earlier attempts. Activate three plates to unlock a vault, then carry its case to the exit. |
| Bad Neighbors | Each player gets three private theft/delivery jobs and an apartment. Furniture can be stolen again; doorbells launch nearby neighbors. |
| Cargo Cult | Load impossible cargo into a shared four-seat truck and drive to matching depots. The moon lowers gravity, a storm floods the roads, and a furnace heats the crew. |
| Room Raiders | Build in your assigned room with crates, springs and spinners, then raid the connected mansion. Recover six keys and reach the exit. Unoccupied rooms receive starter obstacles. |

These are focused first editions of the concepts: each has a distinct objective, mechanics and a complete success/retry loop. The platform hosts these built-in experiences. Room Raiders provides in-session room building.

## Controls

Games share WASD/arrows to move, Space to jump, Shift to sprint, E to interact/carry/deliver, and Q to throw. Click the game to capture the mouse or hold right mouse to look; Escape releases mouse capture. V switches first/third person. Game-specific controls are displayed during play:

- Borrowed Bodies: F uses the possessed body's ability; G leaves it.
- Bad Neighbors: F rings the nearest doorbell.
- The Previous Shift: R rewinds the shared shift early, after at least two seconds. The automatic loop lasts 45 seconds.
- Cargo Cult: E loads carried cargo near the truck, enters an available seat, or exits it. WASD drives when you occupy the driver's seat.
- Room Raiders: 1–3 select a build object; click your room's floor to place it. Ready starts the raid when all human players are ready, or building ends after 35 seconds.

Touch devices have movement and action buttons plus drag-to-look. Display names can be set in a game's details. First/third person and High/Low graphics are available in every game. The room's current human host can restart completed runs.

## Multiplayer and saves

The server owns movement, collisions, object possession, deliveries, jobs, build permissions, vehicle seats, shared cargo effects, loop recordings and game completion. Apartment targets are only included in the owning player's snapshot. Private rooms are unlisted; anyone with their invite link can join. Joining a solo room replaces the helper; leaving a sole human restores a helper. Rooms disappear when their last human leaves.

Favorites, recent games and display names are stored in the browser. Rooms and progression within runs are in memory. No account or persistent volume is required. Run a single server instance for a shared room directory; multi-instance deployment would require shared room routing/state.

## Setup and Railway

Use Node 22.13 or newer:

```sh
npm ci
npm test
npm start
```

The server binds `0.0.0.0`, uses `PORT` (default 3000), serves the browser at `/`, and upgrades the experience socket at `/hub`. `/api/games` provides live public server listings and human player counts. `/health` reports Playroom version 6.0.0. The existing Railway start command and health check remain compatible. Runtime art and fonts are local/procedural and need no external asset host.

## Archive

The previous chess/gunfight game remains available at `/chess`, linked from the browser footer. Its legal chess moves, six piece-specific weapons, bot, multiplayer seats and tests remain intact. Uploaded source assets remain under `assets/source`; the normalized Quaternius pistol and shotgun are used by that archived experience.
