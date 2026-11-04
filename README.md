# TAG

A multiplayer side-view platform tag game, plus a separate **Lights Out** hidden-impostor mode. Battle and Courier have been removed. Each mode has one shared lobby, with bots filling up to six characters; each lobby supports up to 40 humans on one server instance.

## Tag

A/D or Left/Right moves, W/Up jumps, and S/Down drops through one-way platforms. The solid floor cannot be dropped through. Mouse aiming and the mobile right aim stick use continuous 360-degree directions independently of movement. Cast packets include the current aim so the first shot does not wait for a movement update. Touch provides Jump/Drop, sprint, class, pickup and ultimate controls.

**Tag has no HP bar or damage eliminations.** Contact passes the tag, with short anti-tagback protection. The red marker and direction indicator identify the tagger. The green HUD bar is labelled Sprint Energy. Rounds last 90 seconds; untagged survival earns points, and passing a tag earns 25. The persistent leaderboard panel and runner-tip banner remain removed; optional standings use Tab.

### Classes

Classes are selected/unlocked in the Tag menu. Security Guard is free, Mimic costs 100 credits and Chronomancer costs 250. New accounts start with 100 credits; finishing a round after at least 10 seconds of participation awards 30. Classes have rarity labels, not randomized paid drops.

| Class          | Rarity    | Space / click                                                                                                                                                                                                                                                                                             | F ultimate                                                                                                                                                                                                                                                           |
| -------------- | --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Security Guard | Uncommon  | Taser: full-angle projectile, blocked by walls, slowing the target to 55% and guard to 72% while attached for up to 2.2 seconds. 7-second cooldown. No damage.                                                                                                                                            | Place **three random bear traps**, arming after 0.75 seconds and lasting up to 45 seconds. Each trap is consumed on use and stuns another player for **5 seconds**. The owner and shielded players cannot trigger it.                                                |
| Mimic          | Epic      | A successful **outgoing tag** copies that player's normal ability for one use. It cannot be used again until another successful tag. Copying another Mimic resolves their stored normal ability, if any. A copied time anchor rewinds automatically after 2 seconds, preserving one-activation semantics. | Store ultimates from up to **three different eligible players**. Press F for each stored cast: no additional cooldown or ultimate charge is required. Stored Mimic casts resolve to existing concrete copied ultimates; empty Mimics do not create recursive copies. |
| Chronomancer   | Legendary | Place a **Time Anchor**; press again within 6 seconds to return and restore stamina. 10-second cooldown from placement.                                                                                                                                                                                   | **Time Fracture:** slow nearby opponents for 4 seconds and accelerate yourself for 5 seconds without spending stamina.                                                                                                                                               |

Ultimates charge over roughly 44 seconds, with bonuses for tags and taser hits. Stuns block movement and class casts. Gravity continues normally. Traps and copied abilities reset between rounds. Existing Courier unlocks/selections migrate to Mimic without resetting accounts or sessions.

Random power pickups remain separate from classes: three types are selected each round from Speed boost, Bubble, Blink, Repulsor, Cold snap and Phase. Carry one pickup and use **Q**. Pickups refill after nine seconds. Classes use Space/click, ultimates use F, sprint uses Shift. Controls are rebindable; settings and free cosmetics save locally.

## Lights Out

A **3600 × 2400** facility with nine named rooms, local circular vision, five generators, an escape exit, and an eight-minute maximum round. This is social-deduction survival with **no voting**.

- One character is a monster **disguised as a normal player**. It can kill nearby survivors, sabotage lights, jam repairs, and change its displayed name/color. Disguise changes are game appearances only; they do not change the underlying account. Creature types and their Q/F abilities remain randomized each round.
- One survivor is the **sheriff**, with **one projectile shot**. Hitting the impostor wins for survivors. Hitting an innocent immediately loses the round for survivors. A miss spends the shot. Roles and private evidence are masked in other players' snapshots; remote survivors outside vision are not sent.
- Other survivors sprint and repair generators, then escape. Dead players can spectate living teammates with V. Bodies remain visible locally. Bots only become suspicious after witnessing a kill; sheriff bots do not use hidden-role knowledge to shoot.

### Generator tasks

Each generator requires **20 successful games** at 5% progress each. Every attempt begins with a **4-second work phase** while staying nearby, followed by one of four original task types:

| Task             | Input                                                                            |
| ---------------- | -------------------------------------------------------------------------------- |
| Pressure Timing  | Press Interact/E inside a narrow 8% target window on a 3.2-second track          |
| Circuit Sequence | Repeat a six-symbol circuit using keys 1–4 or touch buttons                      |
| Memory Matrix    | Memorize four symbols during a 1.8-second reveal, then repeat the hidden pattern |
| Symbol Match     | Match five successive symbols before the timer expires                           |

Sequence, memory and matching use 9–12 second deadlines. Wrong answers and timeouts remove 7% progress and alert the impostor for seven seconds. Leaving range cancels the attempt. Checks validate task ID, timing, choices, range and walls on the server. Memory answers disappear from snapshots after the reveal. Bot attempts have input pacing, mistakes, and the same timing/progress rules.

The impostor's **Lights** sabotage reduces survivor vision for 12 seconds. **Jam Tasks** interrupts current checks and blocks new starts for 18 seconds. Sabotage has a shared 30-second cooldown; disguises have an 8-second cooldown. Nearby witnesses can see attacks, but ordinary snapshots never identify the impostor or sheriff automatically.

## Run and deploy

Use Node 22.13 or newer:

```sh
npm ci
npm test
npm start
```

The HTTP/WebSocket service binds `0.0.0.0` on `PORT` (default 3000), using the existing Railway start command and `/health` check. **Run one replica** for shared lobbies. Empty modes pause and restart fresh when the first human returns. Inputs use a 60 Hz authoritative simulation, 30 Hz personalized snapshots, immediate local prediction and reconciliation, bounded interpolation, and automatic reconnects. Network latency still depends on connection and server region.

`SIGTERM` is a process-stop signal, commonly sent during Railway restarts/deployments; that log line alone does not show an application exception. The server now handles SIGTERM/SIGINT with a bounded graceful shutdown and successful exit. This does not prevent Railway from stopping a service or establish why it sent the signal.

### Accounts

Signup/login use username and current/new-password autofill forms, native submission fallback, and a Credential Management save request on compatible browsers. Browser settings control save prompts. Passwords are salted scrypt hashes; random session tokens are hashed in storage and set in 30-day HttpOnly SameSite cookies. Passwords never enter local storage or state snapshots. Accounts, credits, unlocks, and sessions persist in an atomic `tag-accounts.json` store.

**Railway needs a persistent volume to retain accounts across deployments.** Storage selection is `DATA_DIR`, then `RAILWAY_VOLUME_MOUNT_PATH`, then a detected `/data` mount, then ignored local `data/`. Mount a volume at `/data`, optionally set `DATA_DIR=/data`, and keep one replica. An existing local store migrates only when no destination store exists. The menu warns on Railway if retained storage is not detected. This workspace has no Railway admin access, so the production volume is not verified here. Deleted account files require a backup. Do not commit account data. No password recovery flow is provided.

## Validation

`npm test` checks platform physics, large-map collision/navigation, rarity/class behavior, trap stun, one-use Mimic copies, cooldown-free stolen ultimate charges, time anchors, tag protection, hidden-role snapshots, sheriff outcomes, sabotage/disguise validation, all four task games, account migration, multiplayer mode joins, graceful shutdown and arbitrary-angle casting without Tag health state. Browser checks cover desktop/mobile menus, class theft, task UIs, role controls, disguise and sabotage.
