# Ringfall

A 2D online circle brawler for 2–8 participants. Bump other circles out of a compact circular arena and be the last one standing. Combat comes entirely from momentum and body collisions. There are no abilities, classes, health bars or boss fights.

## Run and deploy

Use Node 22.13+:

```sh
npm ci
npm start
```

Open http://localhost:3000. Set `PORT` to override the default. Railway starts `node server.js` directly and checks `/health`. SIGTERM closes connections, flushes profiles and exits successfully. No frontend build or external assets are needed.

For persistent names, colors and round statistics, mount a Railway volume at `/data` and set `DATA_DIR=/data`. `RAILWAY_VOLUME_MOUNT_PATH` also works. Without a volume, deployments can discard these saves. Matches themselves stay in memory. An anonymous HttpOnly cookie identifies the profile; this version has no account/password system. Existing Bossbound profile cookies and names migrate to the separate `ringfall-profiles.json` file without overwriting the old save.

## Play

- **WASD / arrows:** move. Change movement keys or mouse bindings in Settings. Touch devices have a movement stick.
- Movement uses smooth acceleration, responsive braking and continuous steering during knockback.
- Body contact exchanges momentum along the collision normal while preserving glancing motion. Closing contacts bounce; separating contacts do not get an extra kick. Shared client/server contact prediction keeps local bounces responsive, with smooth reconciliation.
- Players are plain colored circles. Short velocity trails show the actual direction of movement; your circle has a thin outer ring.
- Crossing the ring with your circle's center eliminates you until the next round. Spectate surviving players using the on-screen arrows. Last circle standing wins.
- Rounds start with a four-second countdown. After 75 seconds, the ring gradually closes to settle the match. Results last nine seconds before the next round starts on a different arena.

Quick Play joins an available public match. Create a room to choose 2–8 slots, public/private visibility and bot fill. Bots fill only to the selected size. Share the invite code with friends; private rooms stay out of the public list. The host can change settings between matches and start with at least two participants. Host control transfers when the host leaves.

Joining humans take over bot spots, preserving the bot's current round state. If only eliminated spots remain, newcomers spectate until the next round. A disconnected human is replaced by a bot when bot fill is enabled. Bots approach and bump opponents, reposition toward their center-facing side, steer around props and avoid the ring edge.

## Arenas and rendering

Eight compact themed arenas retain the previous boss game's floor artwork: Volcanic Forge, Frozen Reservoir, Power Station, Rift Ruins, Overgrown Conservatory, Siege Foundry, Sunken Causeway and Buried Observatory. The ring radius is 620 units, down from 1,030. Each map has zero or two small solid props, which share their collision shapes with the artwork. There is no old boss damage or objective logic.

The camera follows your circle without shake. Static arena floors are cached, transient effects are bounded, and the minimap shows the whole ring. The server simulates at 60 Hz and sends snapshots at 20 Hz. Local movement uses shared client/server physics, prediction and reconciliation; other circles interpolate snapshots. Actual network delay still depends on the connection and server location.

## Verification and source

```sh
npm test
```

Tests cover movement/prediction, input sequencing, contact impulses and knockback, ring-outs, bot fill and simulations, rematches, profile persistence, and multi-client room behavior. Only `tests/*.test.js` is active. The prior Bossbound source and tests are archived under `archive/bossbound-v15.5/`; they are not served or loaded by Ringfall. Unused historical model assets remain in the repository and are not exposed by the active server.
