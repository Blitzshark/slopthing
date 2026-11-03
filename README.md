# Couch Combat: The Living Room Brawler

A playable multiplayer household physics brawler. The active site replaces Returned; previous game assets and source are archived and are not served by the new game.

## Play

Choose Derek, R–0B, Pip, or Meatball, then enter public matchmaking, host a private room, join a room code, or start Chore-pocalypse solo. Four seats fill with bots in multiplayer; friends replace bot seats. All physics, damage, destruction, ability resources, and round outcomes run on the server.

- **WASD:** move. **Shift:** sprint with stamina. **C:** hold crouch. **Space:** jump.
- **E:** pick up/drop a nearby object. **Hold left mouse, release:** charged throw. **Right mouse:** shove.
- **T:** activate a nearby marked trap. **V:** first/third person. **Tab/Escape:** release the mouse.
- Click the arena to capture the mouse; touch players drag to look and use onscreen buttons. Changing tabs clears inputs without a resume popup.
- Settings supports saved keyboard/mouse remapping, low graphics, and sound. Fonts and scripts are served locally.

Characters have different mass, speed and throwing strength. Derek retains his grip through smaller hits, R–0B collects four scraps for a one-hit bumper, Pip gets a movement boost by jumping from different furniture, and crouching Meatball fits below the central table.

## Rooms and physics

Kitchen Confidential, Warranty Void, and Neighbourhood Watch have different architecture, movable props, and two marked trap stations each. Chairs, cabinets, pots, tyres, ladders, and other household objects have real mass, rotation, collisions, impact damage, and breakage. Broken furniture produces usable debris. Oil and paint leave temporary slippery areas. Traps launch props/nearby players or create slippery zones, with proximity checks and cooldowns. Knockouts produce articulated constraint-driven ragdolls.

The renderer uses authored procedural room/character models, material textures, sun/hemisphere lighting, tone mapping, and soft shadows. This first build uses a coherent stylised dollhouse look; it does not include scanned photorealistic assets or arbitrary structural destruction. Destructible movable furniture is the first implementation of the destruction system. Floor, walls, counters and the centre table remain structural.

## Rounds and Mom

After a twelve-second assembly, fight for two minutes. Knockouts award points; defeated players return after three seconds. At the timer, Mom arrives with eight seconds of warning. Throws, shoves, traps and running increase suspicion. Tall furniture blocks her inspection; noisy players attract pursuit. A marked circular safe area shrinks, and being outside it increases suspicion. Reaching 100 suspicion eliminates a player without respawn. Last survivor wins; on sudden-death timeout, knockout score then suspicion break the tie. Results last ten seconds before a new room starts.

## Chore-pocalypse solo

A three-room run: defeat four appliances, choose a run upgrade, defeat six appliances, choose another upgrade, then face FR1DG3. Panic Vacs pull nearby props, Toast Hosts fire bread, and Spin-Cycle washers charge. Furniture sliders reduce carrying penalties, rubber gloves reduce received damage, and static socks increase thrown-object damage against appliances. The fridge's three health phases fire groceries, lay ice, then pull the player toward a close-range door attack. Its opening doors reveal a higher-damage coil window. Runs reset on defeat or completion. There is no permanent progression save in this first build.

## Run / deploy

Node 22.13+:

```sh
npm ci
npm test
npm start
```

Railway: existing `railway.json`, `npm start`, supplied `PORT`, and `/health` (Couch Combat 14.0.0). Use one server instance: rooms/runs are in memory and reset on restart. No account or database needed. WebSocket state is broadcast at 15 Hz; cannon-es steps at 60 Hz inside a 30 Hz authoritative game loop. Clients interpolate physics objects and characters. Eight rooms / forty sockets maximum; four players per brawl. Inputs are bounded and rate limited.

Tests cover physical impacts, pickup ownership/throws, destruction, timers, traps, knockouts, solo upgrades/boss phases, bot simulations, room matching, solo isolation and socket input ownership. Legacy game tests remain for archived source.

Rendering: Three.js (MIT). Physics: cannon-es (MIT). Networking: ws (MIT). Bundled Open Sans fonts: Apache 2.0; see `assets/licenses/couch-fonts.txt`. Active models, room geometry, particles and synthesized sound effects are authored in code; prior uploaded models remain archived.
