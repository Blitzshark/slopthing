# Bossbound

A 2D online cooperative boss campaign with three starting classes and eight earned movesets. Defeat each boss by solving its encounter mechanic, breaking its shield, and surviving its attack phases. Parties support 1–6 players with optional companion bots.

## Run and deploy

Use Node 22.13+. Run `npm ci`, then `npm start`, and open http://localhost:3000. `PORT` overrides the default. Railway launches `node server.js` directly and checks `/health`. `SIGTERM` is a graceful shutdown with exit code 0. No frontend build or external asset download is required.

Mount a persistent Railway volume and set `DATA_DIR` to its path (for example `/data`) to retain unlocked movesets across deployments. `RAILWAY_VOLUME_MOUNT_PATH` is also recognized. Party runs are in memory. An HttpOnly same-site anonymous profile cookie identifies saved unlocks; no account is required.

## Campaign

The original four bosses have 10% less base health. Each boss has three or four health stages; its shield mechanic resets at a new stage. Health scales with party size and ascension. Shields block boss damage until the objective is complete.

| Boss            | Shield-breaking mechanic                                                             | Base HP | Stages |
| --------------- | ------------------------------------------------------------------------------------ | ------: | -----: |
| Fire Knight     | Hold interact at three furnace vents to cool the armor.                              |  16,200 |      3 |
| Ice Guardian    | Break three crystal locks in their glowing order.                                    |  23,400 |      3 |
| Storm Golem     | Stand on the active relay pads to complete the circuit.                              |  32,400 |      3 |
| Rift Guardian   | Enter two dimensions, collect two crystals in each, and return them through portals. |  43,200 |      4 |
| Thorn Matriarch | Carry burning seeds to three root hearts; carrying a seed deals damage.              |  46,000 |      3 |
| Iron Behemoth   | Bait directed charges into three anchor pylons.                                      |  49,000 |      3 |
| Tide Leviathan  | Hold interact at drains during low tide; rising floodwater damages the party.        |  52,000 |      3 |
| Sand Wraith     | Identify and shoot the real seal during its short reveal window.                     |  55,000 |      4 |

The rift dimensions have separate visible worlds, obstacles, crystals, hounds, and attack warnings. Players in different realms cannot hit or revive each other. Returned crystals count toward the shared objective. Carried crystals drop on death or disconnect so the encounter remains completable. Companion bots can navigate and complete all eight objectives. An objective panel and offscreen directional marker guide players.

Bosses focus one player for about 12 seconds, with shared targeting for pursuit and directed attacks. Human targets are preferred over bots. Taunts override focus; fallen, departed, or dimension-traveling targets are replaced. Occasional arena-wide mechanics involve the team. Major warnings resolve before another attack starts. Projectile density and lifetime, summon count, effect count, and persistent scars are capped.

## Party progression and loadouts

Quick Challenge joins an open party. Create public/private parties, configure slots and bot fill, browse public parties, or share an invite code. Custom parties start when the host chooses. Host authority migrates after departure and bots can replace empty seats.

The bag (**B**) lists every moveset and its unlock requirement. **Swapping is blocked on the server throughout a boss fight**, including shield-breaking objectives and introductions. Equip at the menu, lobby, camp, or results screen. Defeating a boss grants its moveset to all participants, including downed teammates. Saved unlocks survive wipes. The final victory offers ascension with stronger enemies.

## Movesets

Starting classes are Swordsman, Magician, and Defender. Earned movesets retain the player's adventurer body rather than turning the player into a small boss.

- Fire: directional flame bursts, a burning dash trail, a delayed meteor, and a lasting flame-wall ultimate.
- Ice: chilled-target bonuses, a projectile-blocking wall, shatter, and an area freeze.
- Storm: cursor-targeted chain lightning, haste blink, and a placed lightning sentry.
- Rift: a portal-origin spear, pulling vortex, and temporary phasing.
- Thorn: proximity snares, aimed lifesteal, and a defensive wall.
- Iron: ram, timed damage counter, sequential ground strikes, and a temporary hammer-damage stance.
- Tide: a returning wave that can hit twice, an aimed pull, and a dash leaving a healing pool.
- Sand: attacking afterimages, proximity mines, and a piercing glass lance.

Basic attacks fire automatically toward the mouse by default, without enemy lock-on. Disable automatic basic attacks in Settings for manual-only play. Guarding, reviving/interacting, menus, and hidden tabs suppress automatic fire. Abilities and ultimates require their assigned controls. Offensive abilities use mouse position/direction; party protection retains its support behavior. Touch devices aim at the boss.

Enemy shots, warned melee strikes, terrain, and dimension hazards damage players. Shields decay at seven points per second and absorb at most 80% of a hit, so repeated companion protection cannot indefinitely hide incoming health damage. Q/E perform left/right dodges, each spending 40 stamina with a shared 0.65-second cooldown, 0.28 seconds of invulnerability, and a 0.7-second delay before stamina recovery. Space retains a movement-directed dodge. Red heavy attacks track their target briefly, lock before impact, and bypass guard and shields; dodge near impact. Enemy volleys and minion shots show their firing lanes for 0.6 seconds before launch. Boss attack cadence is faster, with 25% stronger boss-zone damage and 30% stronger boss projectiles. Downed players can be revived by teammates in the same realm; a party wipe ends the run.

## Controls

| Action                    | Default            |
| ------------------------- | ------------------ |
| Move                      | WASD / arrows      |
| Aim / manual basic attack | Mouse / left click |
| Guard                     | Right click        |
| Abilities                 | 1 / 2 / 3          |
| Ultimate                  | G                  |
| Dodge left / right        | Q / E              |
| Movement dodge            | Space              |
| Interact / hold to revive | F                  |
| Moveset bag               | B                  |
| Settings                  | Escape             |

Old default ability bindings migrate to 1/2/3, while custom bindings are retained and new-action conflicts get unused fallbacks. Short key presses are latched across input updates so quick dodge taps are not missed.

Bindings, class preference, coat color, audio, automatic attacks, and effects quality save locally. Mobile controls are supported. Changing tabs clears held input without a resume popup.

## Rendering and networking

The 3400 × 2400 arena uses a player-following camera. Geometric bosses have distinct silhouettes; minions include armored guards, crystal constructs, rift hounds, sporelings, drones, and reef guards. Boss-themed material floors and landmarks are baked into a static canvas cache. Offscreen effects are culled, particles/pixel density are capped, HUD updates are throttled, and enhanced effects are opt-in. Expiring effects clamp their drawing progress to prevent invalid Canvas radii from stopping rendering. The camera does not shake while walking.

The server simulates at 60 Hz and sends snapshots at 20 Hz. Room snapshots are serialized once, with only fresh events broadcast. Inputs are sanitized and stale input is cleared. Gameplay, objectives, realm transitions, loadouts, and unlocks are server-authoritative. No test teleport, stage-selection, damage, or unlock endpoints are exposed. Network latency depends on hosting region and player connection.

## Verification and credits

`npm test` covers all kits and boss attacks, objective completion, shield enforcement and rearming, dimension isolation and crystal recovery, damage and shield decay, bot objective navigation, combat loadout locks, progression/persistence, two-client WebSocket parties, aimed attacks, revives, and rendering-expiry/model regressions. Network tests bind to localhost.

Browser checks exercise all eight arenas, two-player dimension travel and crystal return, combat/camp loadout restrictions, and script-error monitoring. Test fixtures and screenshots are local development tools, not production routes.

Current art and effects use procedural Canvas geometry. Archived Three.js example textures retain their MIT license under `public/assets/bossfx` but are not loaded by the current renderer. Older assets remain archived and are not served by the game.
