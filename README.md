# TAG / After Hours

A lightweight, top-down 2D multiplayer tag game. Everyone on the server joins the same live arena immediately. No accounts, loading screen, room codes, chess, gunfights, or asset downloads. Bots fill empty spaces up to six total runners; humans replace bot slots automatically. The lobby supports up to 40 connected humans on a single server instance.

## Play

- Move with WASD or arrows. Touch devices get a joystick and power button.
- One runner is **IT**. Touch another runner to pass the tag. A short protection window prevents instant tagbacks; walls, Bubble, and Phase block tags.
- Walk over a glowing token to collect a power, then press **Space** to activate. Carry one at a time. Tokens replenish after nine seconds.
- Every 90 seconds, the round ends. The longest untagged survival time wins; after a seven-second results break, everyone gets a new map and a new selection of three powers.
- Points accumulate during the session: one per untagged second and 25 for passing the tag. **Tab** opens standings.
- Settings lets you change your name, color, cosmetic, keybinds, mobile controls, graphics, and sound. All cosmetics are free. Preferences save locally, without accounts. Settings does not pause the live match.

### Powers

| Power     | Effect                                                 |
| --------- | ------------------------------------------------------ |
| Overdrive | 2-second speed burst                                   |
| Bubble    | 3 seconds of protection from tags and offensive powers |
| Blink     | Move up to 240 pixels ahead, stopping at walls         |
| Repulsor  | Push nearby runners away                               |
| Cold snap | Slow nearby opponents for 2.5 seconds                  |
| Phase     | Become translucent and untaggable for 1.8 seconds      |

Midnight Garden, Sunset Block, and Tidal Station have distinct palettes, paved intersections, raised planters, rooftop structures, water features, signage and seeded cover. Connected avenues provide routes around every block. The minimap shows the district and current tagger.

## Run and deploy

Use Node 22.13 or newer:

```sh
npm ci
npm test
npm start
```

The HTTP and WebSocket server binds `0.0.0.0` on `PORT` (default 3000). Railway uses the existing `railway.json` start command and `/health` check. Use **one application replica** for one shared lobby. Players on separate instances would not share a simulation. No database, persistent volume, external API keys or downloaded models are needed. Previous account files are no longer read or served.

## Responsiveness and performance

The authoritative server runs at 60 ticks/second with 30 state broadcasts/second. Local movement uses the same fixed-step physics immediately, followed by acknowledgement-based reconciliation. Other runners use a one-snapshot interpolation buffer with at most 50 ms of bounded extrapolation. Power activation is predicted locally where possible; the server validates consumption, collisions and tags. Bounded input queues and one movement step per tick prevent input flooding from increasing speed. Missing input expires after 200 ms. Unresponsive sockets are removed, reconnects rejoin the shared lobby, and overloaded connections do not accumulate snapshots.

Zero network latency is impossible: ping depends on distance, routing, device performance and the Railway region. Put the server near your players. The displayed ping is measured round-trip latency, not a guarantee. Local browser testing is not an internet latency benchmark.

Rendering uses Canvas 2D with a cached map layer, bounded particles and no 3D engine or postprocessing. High graphics caps pixel ratio at 2; Low uses pixel ratio 1 and fewer effects. Camera tracking has no walking shake. Hidden tabs clear movement and do not accumulate catch-up simulation.

## Validation

`npm test` exercises seeded map connectivity, fixed-step collision, tag protection, powers, bot replacement, input flooding, round changes, profile validation and two real WebSocket clients sharing the server. Desktop/mobile browser checks cover movement, power rebinding, saved customization, touch controls and round transitions.

The previous game and its source/model assets have been removed from this version. Its history remains in Git.
