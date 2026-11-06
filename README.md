# The Last Lantern

An original 2D cooperative train-survival game for browsers. Drive a shared locomotive through a haunted frontier, scavenge settlements, keep the boiler supplied, fight encounters, and escape through the Last Gate. The current game replaces Stickshift; it uses original Canvas artwork, not Roblox assets.

## Run

Use Node 22.13 or newer. Run `npm ci`, then `npm start`, and open http://localhost:3000. Set `PORT` for another port. Railway uses `npm start` and the existing `/health` deployment check. The game has no external asset requests or build step.

## Expeditions

Quick join puts you into an open four-seat expedition. Create a public or private crew with **1–6 seats**, choose whether bots fill empty seats, and share the six-character invite code. Custom expeditions wait for the host to depart. Public crews appear in the browser; private crews require their code. A departing host is replaced by another human, and a departing traveler is replaced by a bot when bot fill is enabled. Rooms disappear when their last human leaves; the default public room remains available. A new run is generated when the host retries after victory or defeat.

Bots can navigate through doorways, collect supplies, upgrade weapons, shoot enemies, reload, look for ammunition, use medical kits, revive teammates, catch the train, load coal, and repair damage. The human crew controls driving. You can also play completely alone by choosing one seat with bot fill off.

## Journey

The route has a depot and five stops over 7.6 in-game kilometers: Cinder Depot, Mercy Crossing, Saints Hollow, Blackwater Mine, Widow's Rest, and the Last Gate. Building widths, positions, furniture, supplies, scenery, events, and enemy placements vary by seed. Regions have grassland, desert, graveyard, quarry, marsh, and ruins scenery. Buildings have walk-in interiors and solid walls/furniture.

The train carries anyone aboard, consumes fuel while driving, and stops at settlements. Use coal sacks to add 25 fuel, repair parts to restore 45 hull and extinguish fires, and medical kits to restore 60 health. Funds are shared. Pick up dollars and spend them at traveling merchants. The crew starts with supplies, but scavenging is necessary for ammunition and the longer journey.

Twelve encounter types can appear: dust fronts, railway bandits, wolves, fallen supplies, electrical storms, merchants, infected swarms, boiler fires, bounty brutes, stranded engineers, the Phantom Express, and buried strongboxes. Storm strikes and boss attacks warn before they land. Day/night lighting, local lantern glows, dust, rain, projectile trails, muzzle flashes, impacts, smoke, and sound distinguish the events.

Enemies include infected walkers, fast hounds, armed outlaws, and armored brutes. The Iron Marshal guards Blackwater Mine; the Bellkeeper guards the Last Gate. Each boss has four cycling attack patterns with a faster second phase, including warning zones, projectile fans/rings, and summoned enemies. Boss health and station enemy counts scale with crew size. Introductions, boss deaths, and the ending use synchronized cinematic camera pans and letterboxing; simulation timers pause while a cinematic plays.

A traveler who loses all health is downed for 40 seconds and can be revived by holding interact nearby for 2.4 seconds. A lost traveler returns at the next station. If everyone is down or the train hull reaches zero, the expedition ends. Defeat the Bellkeeper, return to the locomotive, and interact to escape. The host can retry after either ending.

## Controls

| Action | Default |
| --- | --- |
| Move | WASD or arrow keys |
| Aim / fire | Mouse / left click |
| Interact, collect, drive/stop | E |
| Revive teammate | Hold E nearby |
| Reload | R |
| Medical kit | Q |
| Repair / extinguish train | F near train |
| Load coal | G near train |
| Sprint | Shift |
| Select weapon | 1–3 or inventory buttons |
| Settings | Escape |

Revolver, repeater, and coach gun have separate magazines, reload timing, damage, spread, and range. Reserve ammunition is shared between your weapons. Pick up weapon upgrades in settlements or buy them from a merchant. Bullets hit walls and furniture; teammates do not damage one another.

Movement and action bindings can be changed in settings. Name, coat color, bindings, and audio preference save locally. Touch devices show movement/action buttons and aim at the nearest enemy. Leaving the tab clears inputs without a resume popup. This build does not require accounts or a persistent volume. Expeditions live in server memory and reset when the server restarts.

## Verification and networking

`npm test` exercises seeded generation and room access, bot fill, train transport and arrivals, proximity/economy checks, resource consumption, finite ammunition/reloads, wall collision, revives, crew wipes, cinematic pause, boss patterns and progression, final extraction, encounters, and two-client WebSocket crews with privacy/host migration. Network integration tests need permission to bind to localhost.

The server owns all combat, loot, resources, train motion, enemies, progression, and room membership. It simulates at 60 Hz and sends snapshots at 20 Hz. The client smooths positions and camera motion. Latency depends on connection and server location. Message sizes/rates are bounded and stale movement inputs are cleared. No production debug/teleport controls are exposed.

Previous 3D assets and source utilities remain archived in the repository for possible reuse; they are not served or loaded by this game.
