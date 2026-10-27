# Placeholder

First-person multiplayer village with rounded human characters, customizable clothing and hair, wandering villagers, market stalls, gardens, a fountain, birds, and a courtyard for shared minigames. Tall walls enclose the village.

## Run

Node.js **22.13 or newer** is required (including built-in SQLite).

```sh
npm ci
npm run dev
```

`npm start` runs the production server. It listens on `0.0.0.0` at `PORT` (default 3000). Frontend assets, accounts, text chat, and multiplayer WebSocket `/multiplayer` share the same server. There is no separate build or external asset download.

The mouse is **free by default**. Hold the right mouse button and drag to look around. The **Free mouse** button optionally switches to captured mouse look. Switching tabs clears movement without reopening the menu.

| Control       | Action                                  |
| ------------- | --------------------------------------- |
| WASD / arrows | Walk or drive                           |
| Shift         | Sprint on foot                          |
| E             | Enter / exit a nearby car               |
| Space         | Car brake / Quick draw action           |
| C             | Toggle third-person camera              |
| N             | Emotes (wave, dance, cheer, sit, point) |
| R             | Ragdoll / get up                        |
| B             | Sandbox tools and travel                |
| F / Q         | Grab or release a prop / throw it       |
| T / M / G / V | Chat / customize / games / voice        |
| Escape        | Menu                                    |

Open **Sandbox** to travel between the village, stadium, and sandbox yard. You can also walk or drive through the south road gate or the east park gate.

## Accounts and storage

Guests can play without an account. Create an account with a unique 3–20 character username and a password of 10–128 characters. Passwords use scrypt with individual salts; session cookies are HTTP-only, SameSite Strict, and Secure on Railway HTTPS. Browser password-manager autocomplete and the Credential Management API support password saving; the browser controls whether and when a prompt is displayed.

Usernames can be changed after 30 days, then once every 30 days. Clothing, skin color and hair are stored per account. Guest appearance is stored in that browser. Accounts/sessions live in SQLite at `DATA_DIR/placeholder.sqlite` (default `./data`). The database must be retained between deployments for accounts to survive. No password reset/email recovery flow is included yet.

## Railway

Deploy GitHub `Blitzshark/slopthing`, branch `main`, repository root. The public game name is Placeholder; the GitHub repository name and existing Railway domain are unchanged. `railway.json` supplies `npm start` and `/health`.

**Attach a Railway persistent volume at `/data` and set `DATA_DIR=/data`.** Without this volume accounts can disappear on redeploy. Use **one replica** because village/chat/round state is in memory. Deployment restarts the room and clients reconnect. No account secrets are required. The health endpoint confirms the server and account store opened successfully.

## Voice

Click **Mic off** and allow browser microphone access. Voice is opt-in and requires HTTPS (or localhost), Web Audio / AudioWorklet support, and a microphone. Captured mono 16 kHz audio travels through the existing encrypted WebSocket. The server forwards 40 ms PCM frames only to other opted-in participants; clients schedule playback with a small jitter buffer. Turning voice off stops capture, closes the audio context and releases the microphone.

No STUN server, TURN service or extra credentials are required. The server relays audio, so this transport works even when direct peer-to-peer UDP is blocked. Voice uses approximately 32 KB/s per speaker before protocol overhead; every listener receives each speaker. This implementation targets small groups. TCP congestion and real network distance still add delay, and large voice groups will need an SFU or a more efficient codec. Frames are ephemeral and are not recorded by the application. Local browser testing verifies capture, network relay and scheduled non-silent playback with synthetic microphone input; a human listening check across separate physical devices remains useful.

## Minigames

The stadium outside the eastern village gate has **108 named challenges: nine game types with twelve variants each**. These are 108 rule/route/timing/difficulty configurations, not 108 independently implemented mechanics:

- Coin run: collect gold rings in any order.
- Trail race: reach checkpoints in order.
- Dodgeball: avoid moving hazards; three hits ends your run.
- King of the hill: occupy the moving scoring circle.
- Color call: move to the called color before scoring.
- Memory path: remember five numbered markers, then follow the hidden route.
- Quick draw: press Space after GO; early presses lose points.
- Shuttle sprint: alternate between two gates.
- Ring runner: stay with an orbiting ring.

Choose a challenge in **Minigames**. The first player starts an eight-second shared lobby; others can join the same challenge before the countdown finishes. All participants play concurrently on a common clock and server-scored leaderboard. One round is active at a time. Late entry is blocked until the next round. Different variants change routes, hazard counts/speeds, reaction windows and duration. Players can leave a round anytime. Game scores are temporary.

## Networking and limitations

The authoritative server simulates movement at 60 Hz and broadcasts state at 30 Hz. The local player uses prediction and correction; remote players interpolate updates. The HUD displays measured round-trip latency. Real network delay cannot be removed, and prediction does not make all clients instantaneous.

## Cars, houses, and sandbox

Six initial cars include parked village cars, sandbox cars, and an autonomous car on the main road. Walk close to a stopped unoccupied car and press E; each car has one driver. WASD controls acceleration, reverse and steering; Space brakes. Cars have server-controlled rigid bodies, collide with walls, props and terrain, and can travel outside the village. Vehicle cameras use third person. Driving is arcade style, with suspension support from wheel collision shapes; it is not a detailed vehicle simulator.

A moving car hitting an on-foot player creates an **11-body jointed physics ragdoll**, replicated to everyone. The hit player sees a third-person camera and can press R to recover, or wait about 5.5 seconds. Short recovery protection prevents immediate repeated hits. R also allows voluntary ragdolling. Emotes automatically use third person and stop when you move.

All 31 village houses have open front doors, solid walls, and furnished interiors. Six architectural/furnishing styles include homes, tea houses, libraries, workshops, inns and studios. Roof profiles, colors, beds, bookshelves and furnishings vary. Furniture is decorative; the house walls provide collision.

The separate sandbox yard supports spawning **crates, bouncy balls, barrels, planks and cars**, grabbing props with F, and throwing them with Q. Look at a nearby prop to grab it. Other players see the same server-driven physics. Each player may own 12 props and two spawned cars; the shared limits are 96 props and 16 cars. Clear removes your props and unoccupied spawned cars. Props expire after 15 minutes and sandbox state resets on server restart. This is a built-in prop playground; arbitrary scripts, addon loading, terrain editing, and the full Garry's Mod toolset are not implemented.

## Procedural outside world

Beyond the gates, every client generates the same seeded terrain, with meadows, pine regions, desert patches, hills, rocks, trees and cacti. The southern road continues out into the world. Terrain streams in **64-meter chunks**, keeping up to 81 nearby chunks on the client and unloading distant chunks. The server activates terrain and natural-object collision near players and vehicles. Terrain is repeatable across sessions; it does not need to be stored in the account database.

Coordinates are bounded at ±200,000 meters to keep physics and rendering stable. This is a large finite, automatically generated landscape; it does not include Minecraft-style digging, crafting, block building, or persistent terrain modifications.

## Validation

```sh
npm test
npm audit --omit=dev
```

Tests cover HTTP assets, two-player movement, chat, appearance synchronization, account creation/login/logout, case-insensitive usernames, rename cooldown, sessions, voice opt-in and audio relay, wall/house collision, normalized movement, and scoring/end states for all 108 challenges. Browser smoke checks additionally cover WebGL, customization, account forms, tab switching, two-client chat, actual relayed non-silent audio playback buffers using synthetic input, joining a shared round, free and captured mouse controls, entering furnished homes, emotes, prop grab/throw, driving through the gate into generated terrain, and third-person ragdoll recovery.
