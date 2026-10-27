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
| E             | Interact: cars, seats, villagers and markets |
| Space         | Jump / car brake / minigame action / boss cast |
| C             | Foot camera / cycle chase, cockpit and hood in cars |
| N             | Emotes (wave, dance, cheer, sit, point) |
| R             | Ragdoll / get up                        |
| B             | Sandbox tools and travel                |
| F / Q         | Grab or release a prop or consenting sandbox player / throw |
| T / M / G / V | Chat / customize / games / voice        |
| K / Tab       | Punch / free mouse                      |
| F1 / P / O / H | Settings / friends / bosses / warp home |
| I / L         | Shop / account                          |
| Escape        | Menu or close dialog                    |

Open **Sandbox** to travel between the village, stadium, and sandbox yard. You can also walk or drive through the south road gate or the east park gate.

## Accounts and storage

Guests can play without an account. Create an account with a unique 3–20 character username and a password of 10–128 characters. Passwords use scrypt with individual salts; session cookies are HTTP-only, SameSite Lax, and Secure on Railway HTTPS. Browser password-manager autocomplete and the Credential Management API support password saving; the browser controls whether and when a prompt is displayed.

Sessions renew for 90 days when the account is loaded; reloading does not require another login. Logging out invalidates the session.

Usernames can be changed after 30 days, then once every 30 days. Clothing, skin color and hair are stored per account. Guest appearance is stored in that browser. Accounts/sessions live in SQLite at `DATA_DIR/placeholder.sqlite` (default `./data`). The database must be retained between deployments for accounts to survive. No password reset/email recovery flow is included yet.

## Railway

Deploy GitHub `Blitzshark/slopthing`, branch `main`, repository root. The public game name is Placeholder; the GitHub repository name and existing Railway domain are unchanged. `railway.json` supplies `npm start` and `/health`.

**Attach a Railway persistent volume at `/data` and set `DATA_DIR=/data`.** Without this volume accounts can disappear on redeploy. Use **one replica** because village/chat/round state is in memory. Deployment restarts the room and clients reconnect. No account secrets are required. The health endpoint confirms the server and account store opened successfully.

## Voice

Click **Mic off** and allow browser microphone access. Voice is opt-in and requires HTTPS (or localhost), Web Audio / AudioWorklet support, and a microphone. Microphone capture uses the device’s native audio rate, then resamples to mono 16 kHz audio sent through the existing encrypted WebSocket. The server forwards 40 ms PCM frames only to other opted-in participants within **32 metres**. Playback stays at full volume within five metres and fades with distance; clients schedule playback with a small jitter buffer. Both players enable voice to participate. Suspended audio resumes on a keyboard or pointer gesture. Turning voice off stops capture, closes the audio context and releases the microphone.

No STUN server, TURN service or extra credentials are required. The server relays audio, so this transport works even when direct peer-to-peer UDP is blocked. Voice uses approximately 32 KB/s per speaker before protocol overhead; every listener receives each speaker. This implementation targets small groups. TCP congestion and real network distance still add delay, and large voice groups will need an SFU or a more efficient codec. Frames are ephemeral and are not recorded by the application. Local browser testing verifies capture, network relay and scheduled non-silent playback with synthetic microphone input; a human listening check across separate physical devices remains useful.

## Text chat

Open **Chat** or press T to read and send messages. The toolbar badge counts unseen messages from other players; opening chat or returning to the latest messages clears it. Reading older messages preserves your scroll position. Messages no longer produce top-screen toasts. Nearby players’ speech appears above their heads for seven seconds, with up to three bubbles per player. Your own bubble is visible in third person. Chat text stays plain text, including markup characters.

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

Choose a challenge in **Minigames**. Every round opens with a **How to play** screen containing an animated example, the objective and the controls. All participants share the same server clock. The automatic introduction lasts up to 12 seconds followed by a three-second countdown; when everyone clicks **Ready**, the countdown can begin after at least four seconds of explanation. New joins close six seconds before the scheduled start so late joiners have time to see the example.

The camera switches for the game: coin collection, color calls, memory and moving-zone games use an overhead orthographic view; dodgeball and checkpoint races use an angled 3D arena; reaction contests and shuttle races use a side view. Game movement is relative to the screen, with sprint disabled and players kept inside the arena. Side-view shuttle races use A/D or the left/right arrows. Reaction games use Space. Characters are enlarged and the local character is labeled **YOU** for readability.

Results show the rankings and coin rewards, with options to play again, choose a game, or return to the village. A scoring player who participates for at least five seconds earns 10 coins, plus a placement bonus: 20 for first, 10 for second, or 5 for third. Tied scores receive the same placement. Guests can play; an account is required to retain coins. Rewards are credited once per account per round. One shared round runs at a time.

## Accessory shop

Open **Shop** from the toolbar. Accounts receive 100 starter coins, including existing accounts when the shop schema is first added. Buy with in-game coins; there are no real-money payments. Eight accessories include a cap, crown, halo, sunglasses, backpack, wings, scarf and bow tie. Try-on previews do not spend coins. Buying, equipping and removing accessories use the server-checked inventory and prices; equipped items appear on your character, in customization previews, and to other players.

Purchases, equipped slots, and balances are saved in the same SQLite database as accounts. Keep the Railway persistent volume configured. Clients cannot grant themselves unowned accessories by sending appearance updates.

## Day, night and weather

Everyone shares an **18-minute day/night cycle** and deterministic **four-minute weather periods**, independent of server restarts. The repeating weather schedule is **65% clear, 15% cloudy, 10% rain, 5% snow and 5% storm**. Clear, cloudy, rainy, snowy and stormy periods change the sky, sunlight, fog and clouds. Nights have moonlight and stars. Rain and snow are visible outdoors; storms include occasional lightning. Precipitation is hidden inside houses, and minigame cameras keep a readable stage without precipitation obscuring it. The HUD shows the fictional world time and current weather. Weather does not change car handling or grant gameplay advantages.

## Networking and limitations

The authoritative server simulates movement at 60 Hz and broadcasts state at 30 Hz. The local player uses prediction and correction; remote players interpolate updates. The HUD displays measured round-trip latency. Real network delay cannot be removed, and prediction does not make all clients instantaneous.

## Cars, houses, and sandbox

Six initial cars include parked village cars, sandbox cars, and an autonomous car on the main road. Walk close to a stopped unoccupied car and press E; each car has one driver. WASD controls acceleration, reverse and steering; Space brakes. Cars have server-controlled rigid bodies, collide with walls, props and terrain, and can travel outside the village. Press C to cycle chase, first-person cockpit and hood cameras. The HUD shows speed, gear and vehicle condition. Throttle, steering and camera movement are smoothed; crashes damage cars and preserve impact momentum. Driving is arcade style, with suspension support from wheel collision shapes; it is not a detailed vehicle simulator.

A moving car hitting an on-foot player or NPC creates an **11-body jointed physics ragdoll**, replicated to everyone. The hit player sees a third-person camera and can press R to recover, or wait about 5.5 seconds. Short recovery protection prevents immediate repeated hits. R also allows voluntary ragdolling. Jump before ragdolling to preserve upward and forward momentum. Emotes automatically use third person and stop when you move.

All 31 village houses have open front doors, solid walls, and furnished interiors. Six architectural/furnishing styles include homes, tea houses, libraries, workshops, inns and studios. Roof profiles, colors, beds, bookshelves and furnishings vary. Chairs have supporting legs and can be used with E. House walls and market countertops provide collision; most other indoor furniture remains decorative.

The separate sandbox yard supports a searchable **128-prop catalog (32 base objects in four sizes)** plus cars, grabbing with F, and throwing with Q. Objects include sofas, televisions, ducks, rockets, ramps, pianos, bowling pins and more. The request box matches catalog names deterministically; it is not an AI generator. Consenting players in the sandbox can also be grabbed and flung; players can disable grabbing in the sandbox panel or press R to recover. Look at a nearby prop to grab it. Other players see the same server-driven physics. Each player may own 12 props and two spawned cars; the shared limits are 96 props and 16 cars. Clear removes your props and unoccupied spawned cars. Props expire after 15 minutes and sandbox state resets on server restart. This is a built-in prop playground; arbitrary scripts, addon loading, terrain editing, and the full Garry's Mod toolset are not implemented.

## Village interactions

E chooses a nearby car, seat, vendor, villager or playful interaction. Talk to named villagers, ring the bell, use the wishing fountain, dance or launch from the spring pad. Vendors sell snacks for saved coins; stealing alerts nearby villagers. Punch with K or left-click on foot: villagers fight back or flee, and can ragdoll. Market stock, NPC reactions and health are server-controlled; this is a small interaction system rather than a complete crime simulation.

## Procedural outside world

Beyond the gates, every client generates the same seeded terrain, with meadows, pine regions, desert patches, hills, rocks, trees and cacti. The southern road continues out into the world. Terrain streams in **64-meter chunks**, keeping up to 81 nearby chunks on the client and unloading distant chunks. The server activates terrain and natural-object collision near players and vehicles. Terrain is repeatable across sessions; it does not need to be stored in the account database.

Coordinates are bounded at ±200,000 meters to keep physics and rendering stable. This is a large finite, automatically generated landscape; it does not include Minecraft-style digging, crafting, block building, or persistent terrain modifications.

## Validation

```sh
npm test
npm audit --omit=dev
```

Tests additionally cover jumping and air ragdoll momentum, car crashes and NPC impacts, solid stalls, contextual interactions, vendor spending/theft, consenting player grabs, catalog/loadout validation, and session renewal across a file-backed server restart.

Tests cover HTTP assets, two-player movement, chat, appearance synchronization, account creation/login/logout, case-insensitive usernames, rename cooldown, sessions, voice opt-in and audio relay, wall/house collision, normalized movement, and scoring/end states for all 108 challenges. Browser smoke checks additionally cover WebGL, customization, account forms, tab switching, two-client chat, actual relayed non-silent audio playback buffers using synthetic input, joining a shared round, free and captured mouse controls, entering furnished homes, emotes, prop grab/throw, driving through the gate into generated terrain, and third-person ragdoll recovery. Party/shop checks cover rules and animated examples, a shared countdown, top-down and side-view controls, a full scored round and coin payout, accessory purchases and equipped-item synchronization. Automated tests also check reward idempotency, protected accessory slots, persistence and the shared environmental schedule.

## Settings, releases and ambient music

Open **Settings** for the in-game changelog, music toggle and volume, mouse preference, and **Save & reload latest version**. The button first waits for the server to save your validated appearance, settings and safe return position, then fetches `/api/version` without caching and navigates to the latest **deployed** version. A failed save prevents reload and shows an error. It does not deploy pending GitHub changes or preserve a live minigame, car ride or boss encounter.

Accounts retain saves in SQLite; guests retain their save in browser local storage. Account positions are saved only while free and on foot, preserving a previous safe save during activities. Homes and settings survive server restarts when the Railway volume is mounted. Never clear the volume to update the game.

The ambient score is an original generative Web Audio composition. It starts after **Play**, satisfying browser audio-gesture requirements. It can be muted or adjusted in Settings and pauses when the tab is hidden. No music files, third-party recordings, additional services or credentials are needed.

Release metadata lives in `public/release.js`, with a readable copy in `CHANGELOG.md`. Update its version and changelog together with `package.json` and the lockfile version for future releases.

## Friends, teleport requests and home

Open **Friends** to send a username-based friend request, explicitly accept/decline incoming requests, cancel outgoing requests, remove friends, or see which friends and players are online. Saved friends require an account. Online players can request a teleport without adding each other as friends.

A TP request moves **the requester to the target**, only after the target accepts. Requests expire after 30 seconds; requesters have a ten-second cooldown. Both players must still be connected, free and on foot when accepting. Requests cannot force a player out of a game, boss fight, car or ragdoll state. The server chooses a safe nearby arrival position.

**Set home here** records your current safe on-foot position. **Warp home** returns there; an unset home returns to village spawn. Account homes are stored in SQLite; guest homes are retained locally after saving/reloading. Leave an activity or vehicle before warping.

## Cooperative boss arena

**Boss arena** offers three original procedural bosses: the floating **Astral Warden**, mechanical **Ironheart Colossus**, and winged **Tempest Leviathan**. Each uses a repertoire of **36 named attack patterns across 12 mechanics with three variants**, including targeted meteors, expanding rings, rotating beams, cones, checker grids, safe-zone checks, spirals, orbiting hazards, lanes and closing walls. These are 36 patterns, not 36 unrelated combat engines. Bosses use different attack sequences, models and health totals. Three health phases increase attack cadence and damage.

Choose a loadout before joining: **120 weapons (12 archetypes × 10 affinities)** and **120 armor sets (10 classes × 12 materials)**. These combinations share archetype models, with different damage, cooldowns, effects and armor stats. Gear is free, appears on boss-fight characters, and is saved to account profiles. Loadouts cannot change during a fight. Armor affects health, resistance, speed, regeneration and dodging.

The shared arena supports up to eight team members, with zero to three server-controlled bots. Choose the same boss before the 6.5-second preparation countdown ends to join friends. Late joins are blocked once combat begins. Bots cast, seek safer positions and revive nearby downed teammates. They are helpers, not guaranteed to win every encounter.

- WASD/arrows move relative to the fixed arena camera.
- **Space** (hold for repeat casts) or **left-click** fires a magic bolt that aims at the boss. The server enforces the cast cooldown.
- **Shift** dodges, with about 0.32 seconds of invulnerability and a three-second cooldown.
- **E** revives a nearby downed teammate. Each teammate can be revived three times.
- Amber shapes warn of upcoming attacks; red shapes deal damage; green circles mark a safe zone. Avoid standing in overlapping attacks. Green crystal pickups restore health.
- Escape or **Leave arena** exits. A team wipe ends the fight; choose a boss again to retry.

Player damage, health, attacks, bot decisions and rewards are authoritative on the server. Accounts dealing at least 20 damage receive 60 coins on victory, credited once per encounter. Boss fights and their bots are temporary and reset on server restart; rewards already credited remain in SQLite.
