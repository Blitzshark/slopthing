# TAG

Canvas 2D multiplayer with a main menu, unlockable classes, accounts, free-for-all **Battle**, classic tag and team-based **Lights Out**. One shared lobby per mode; humans replace bot fillers up to six total characters. A lobby supports up to 40 connected humans on one server instance. Matches wait while empty, and the first player returning to an empty mode starts a fresh round.

## Controls

| Action                           | Default                                 |
| -------------------------------- | --------------------------------------- |
| Move                             | WASD / arrows                           |
| Aim                              | Mouse cursor / separate right aim stick |
| Basic attack                     | Click / Space                           |
| Sprint                           | Shift                                   |
| Interact / generator skill check | E                                       |
| Ultimate                         | F                                       |
| Creature ability                 | Q                                       |
| Standings                        | Tab                                     |
| Spectate next teammate           | V                                       |

Keyboard controls are rebindable in Settings. Touch controls provide movement, sprint, attack, interact, ultimate and the creature ability. Name, color, cosmetic, graphics, sound and controls save on the device. Account usernames override guest display names.

## Classes and progression

Classes are exclusive to Battle. Choose and unlock a class in the Battle menu; selection applies when entering that mode. Tag uses random power pickups instead, and Lights Out survivors have sprint and repair actions without classes. Security Guard is free. New accounts receive 100 credits, enough to unlock Courier. Finishing a round after participating for at least 10 seconds awards 30 credits; escaping Lights Out adds 20. Credits, unlocked classes and the selected class save to the account. Guest progression lasts for the current connection only. Cosmetics remain free and do not affect stats.

| Class          | Basic attack                                                                                                                                                                                                                                | Ultimate                                                                                                                |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Security Guard | **Taser:** a travelling shot, blocked by walls. In Battle, a hit deals 18 damage and slows the target to 55% speed and the guard to 72% for 0.7 seconds. Neither is stunned. Break the tether with cover or distance. 0.75-second cooldown. | **Riot Shield Charge:** rush with a large shield, pushing players back and dealing extra Battle damage on wall impacts. |
| Courier        | **Pulse shot:** 24 damage every 0.65 seconds. Q sends a moving decoy toward your aim for 5 seconds, on a 10-second cooldown.                                                                                                                | **Slipstream:** a 5-second speed boost without stamina cost with a brief translucent visual effect.                     |

Ultimates charge over roughly 44 seconds, with bonus charge for tags, taser hits and successful repairs. Survivor sprint uses stamina, which recovers when not sprinting; exhaustion requires recovery before sprinting again.

## Modes

### Battle (default)

A side-view 2D platform arena with gravity, jump-through platforms and a solid floor. A/D or Left/Right moves sideways; W/Up jumps; S/Down drops through your current platform. The solid floor cannot be dropped through. Jumping is edge-triggered, with a short input buffer and ledge grace period. Touch has dedicated Jump/Drop buttons in addition to the movement and aim sticks. Free-for-all class combat. Every fighter has 100 health; eliminations award 100 points and victims respawn after three seconds with brief spawn protection. First to 10 eliminations wins, or the most eliminations after two minutes. There is no persistent leaderboard panel or runner-tip banner. Standings remain available on demand with Tab.

Battle uses the same platform physics on the server and in client prediction. Bots jump between reachable platforms and drop toward opponents. Desktop aim tracks the cursor continuously, independently of movement. Hold left mouse or the Attack binding to fire while strafing or retreating. Mobile has separate movement and aim/fire sticks; the last aim direction remains after releasing the aim stick.

Security Guard fires an 18-damage taser every 0.75 seconds, applying a short tether that slows both players. Courier fires 24-damage pulse shots every 0.65 seconds; Q deploys its decoy in Battle. The Security Guard ultimate is **Riot Shield Charge**: a one-second forward rush, frontal projectile protection, 45 contact damage, smooth knockback and 30 additional damage on a real wall impact. Each charge hits a given target once. Cover stops the charger and knockback. Class weapons and ultimates are disabled in Tag and Lights Out.

### Tag

Three power types are randomly selected each round. Collect a glowing pickup, carry one power, and activate it with Attack (click/Space or the touch power button). Pickups refill after nine seconds. Available powers are Speed boost, Bubble, Blink, Repulsor, Cold snap and Phase. Bots also collect and use them. No class weapons or ultimates apply in this mode.

90-second rounds. The red-ringed **TAGGER** passes the tag by contact, with brief anti-tagback protection. A direction marker points to an off-screen tagger. Walls, Bubble and Phase block contact tags. One point per second untagged and 25 per passed tag; the longest untagged survival time wins the round.

Tag maps include enterable pavilions, connected alleys, planted courtyards, benches, loading areas and distinct district palettes. Seeded cover changes each round. Server movement, taser shots, contact tags and bot routes share the same collision geometry.

### Lights Out

A four-minute maximum team round. One character is the creature; other players/bots are survivors. Everyone has circular local vision; distant enemy positions are omitted from survivor snapshots and the minimap is disabled. Players caught by the creature can cycle through living teammates as spectators.

Repair **five generators**, then interact with the unlocked exit to escape. Press Interact near a generator to start a timed skill check, then press again inside the highlighted window. Each success adds 12.5% progress. A miss removes 5% and alerts the creature for seven seconds. Server timing, distance and walls validate checks. Objective arrows guide survivors through the indoor map. Survivors have three health; creature claws respect cover, attack cooldowns and a short damage-protection window.

The creature is randomly assigned each round:

| Creature | Q ability                   | Ultimate                                                |
| -------- | --------------------------- | ------------------------------------------------------- |
| Wraith   | Short lunge                 | Blackout: reduce survivor vision for 6 seconds          |
| Brute    | Roar: slow nearby survivors | Charge: 3-second speed burst                            |
| Stalker  | Longer shadow step          | Hunt: reveal survivor direction/positions for 6 seconds |

Bots use a shared navigation graph with obstacle-aware path planning, movement prediction, fleeing, stamina use, class abilities and generator repairs. Creature bots investigate failed repairs and remember recent sightings; decoys can divert them. Survivor bots can miss skill checks and create alerts.

## Accounts and deployment

Use Node 22.13 or newer:

```sh
npm ci
npm test
npm start
```

The HTTP/WebSocket server binds `0.0.0.0` on `PORT` (default 3000). Railway uses the existing start command and `/health` check. **Run one replica** so each mode has a single shared lobby.

Sign up and Log in are separate, standard password forms with username/current-password/new-password autocomplete. Compatible browsers also receive a Credential Management save request after successful authentication; native form submission is the fallback. Password-save prompts are controlled by browser settings. Passwords are never placed in local storage. Case-insensitive usernames are unique, passwords use per-user salted scrypt hashes, and 30-day HttpOnly SameSite session cookies hold random tokens whose hashes are stored on the server. Sign-out revokes the current session. Authentication is rate-limited. No password-recovery flow is provided.

**A persistent Railway volume is required to retain accounts across deployments.** Storage uses `DATA_DIR`, then `RAILWAY_VOLUME_MOUNT_PATH`, then an actual `/data` mount, then the ignored local `data/` directory. Mount a volume at `/data`; setting `DATA_DIR=/data` explicitly is also supported. An existing `tag-accounts.json` in the local fallback directory is copied to a newly selected volume only when no destination store exists. Stores are written atomically. The menu shows a warning on Railway when no retained volume is detected. This workspace has no Railway administration access, so the production mount has not been configured or verified here. Already deleted account files cannot be reconstructed without a backup. Do not share this file store across replicas or commit it to Git.

## Networking and rendering

Server simulation runs at 60 ticks/second, with 30 personalized state broadcasts/second. Local movement uses the same physics immediately, then reconciles acknowledged inputs. Remote characters use a one-snapshot interpolation buffer and bounded extrapolation. Inputs, purchases, class changes, cooldowns, charge, repairs and round outcomes are validated by the server. Snapshot buffering, input queues, particles and payload sizes are bounded. Unresponsive connections are removed and clients reconnect automatically.

Real network delay depends on distance, routing, device performance and server region. Displayed ping measures round-trip time; zero internet latency cannot be guaranteed. Place Railway near your players.

Canvas rendering caches map scenery, caps high-graphics pixel ratio at 2 and uses one low-resolution darkness mask. Low graphics reduces resolution and particles. Camera movement has no walking shake. Hidden tabs clear movement without a resume popup.

`npm test` covers map connectivity, navigation, collisions, taser/ultimate behavior, generator timing and alerts, escape outcomes, creature abilities/visibility, round resets, input flooding, account persistence and multiplayer menu/mode joins. Desktop/mobile browser checks cover menu/class selection, gameplay, skill checks, sign-up/login and saved sessions.
