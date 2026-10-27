# Placeholder

First-person multiplayer village with rounded human characters, customizable clothing and hair, wandering villagers, market stalls, gardens, a fountain, birds, and a courtyard for shared minigames. Tall walls enclose the village.

## Run

Node.js **22.13 or newer** is required (including built-in SQLite).

```sh
npm ci
npm run dev
```

`npm start` runs the production server. It listens on `0.0.0.0` at `PORT` (default 3000). Frontend assets, accounts, text chat, and multiplayer WebSocket `/multiplayer` share the same server. There is no separate build or external asset download.

Controls: WASD/arrows move, mouse looks, Escape opens the menu, T opens chat, M opens customization, G opens games, V toggles voice. Switching tabs stops movement and releases mouse capture without reopening the menu. Click the game or **Click to resume** when returning.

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

The courtyard has **108 named challenges: nine game types with twelve variants each**. These are 108 rule/route/timing/difficulty configurations, not 108 independently implemented mechanics:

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

There is no player collision, combat, jump system, inventory, mobile control scheme, moderation UI, or durable game scoring. Houses are exterior scenery with solid collision. Villagers and birds animate deterministically from the shared server clock. Text chat is ephemeral and rate limited; public communities will need moderation features before scaling.

## Validation

```sh
npm test
npm audit --omit=dev
```

Tests cover HTTP assets, two-player movement, chat, appearance synchronization, account creation/login/logout, case-insensitive usernames, rename cooldown, sessions, voice opt-in and audio relay, wall/house collision, normalized movement, and scoring/end states for all 108 challenges. Browser smoke checks additionally cover WebGL, customization, account forms, tab switching, two-client chat, actual relayed non-silent audio playback buffers using synthetic input, and joining a shared round.
