# Bossbound

An original 2D online cooperative boss rush. Start as Swordsman, Magician, or Defender. Defeat increasingly complex bosses, claim their souls, equip player-strength versions of their movesets, and continue with the party. This build replaces the train game.

## Run and deploy

Use Node 22.13+. Run `npm ci`, then `npm start`, and open http://localhost:3000. `PORT` overrides the default. Railway launches `node server.js` directly and uses `/health` for its startup check. A platform `SIGTERM` produces a normal shutdown message and exit code 0. No frontend build step or external asset request is required.

**To preserve earned movesets across Railway deployments, mount a persistent volume and set `DATA_DIR` to its mount path, e.g. `/data`.** The game also recognizes `RAILWAY_VOLUME_MOUNT_PATH`. Without a volume, the server's local `data` directory can be erased during redeployment. Party runs themselves are in memory.

## Parties and progression

Quick Challenge joins an open party. Create public/private parties with 1–6 players and optional bot fill. Share a six-character code, or browse public parties. Custom parties wait for the host to start. Host authority migrates when the host leaves, and bots replace vacant seats when enabled.

The campaign contains four bosses, with growing health, attack pressure, and phase complexity:

| Arena | Boss / earned moveset | Phases |
| --- | --- | --- |
| The Ashen Court | Cinder Sovereign | 3 |
| Cathedral of Rime | Glacial Warden | 3 |
| Sanctum of Thunder | Tempest Idol | 3 |
| The Hollow Zenith | Eclipse Archon | 4 |

The bosses also introduce different mechanics: Cinderfall leaves smaller lingering fire zones; the Warden's damage chills movement and its crystals remain in place; the Tempest's shots accelerate and its warned rush teleports; the Archon's late-phase sanctuary attack adds a light gravity pull.

Each boss uses eight attacks: targeted marks, projectile fans, gapped rings, warning beams, charges, summoned echoes, arena-wide attacks with a safe circle, and combined crossing patterns. Bosses have different colors, silhouettes, naming, and attack cadence. Later phases add projectiles, targets, summons, and combinations. Short phase wards clear overlapping enemy patterns and give players a moment to reposition. Boss health scales with party size.

Defeating a boss grants its moveset to every participating party member, including downed or lost teammates. At camp, choose any starting class or earned soul, then ready up. The party advances when all humans are ready after a brief minimum break, or the camp timer expires. All players recover before the next fight. Unlocked boss kits use smaller, player-scaled abilities and do not replace the boss's arena-wide threat.

Earned souls are server-authoritative and persist in `bossbound-progress.json` in the data directory. A long-lived HttpOnly same-site browser cookie identifies the anonymous profile; no account is required. Clients cannot submit an unlock. Use the same browser profile to retain access. Keybinds, class preference, coat color, audio, and effects preferences save locally in the browser.

The fourth victory offers Ascension: restart the four bosses with increased health and faster attack pressure while keeping earned souls. A wipe allows a normal retry. Claimed souls survive wipes.

## Arena, bag, and combat presentation

The playable arena is now **3400 × 2400**, over 5.8 times the original area. The camera follows the local player on both desktop and touch devices; cinematics briefly focus on the boss. A directional marker locates a boss outside the view. Bosses pursue, circle, strafe, and rush rather than slowly walking straight toward the nearest player. Warnings are faster, but their progress arcs use the actual windup time. Large sanctuary attacks provide multiple safe circles for separated teammates.

Press **B** or the Bag button to inspect all seven movesets. The three starting classes and earned souls can be equipped; unearned souls show their boss requirement. The bag works during combat without pausing the shared fight. A combat swap has an eight-second cooldown, preserves ultimate charge/current health, grants no invulnerability, and carries ability cooldowns with a three-second minimum. Changing to a lower-health kit caps health to its maximum; switching back does not heal it. Camp/menu changes remain available.

The HUD is smaller, with MMO-style party health in the top-left corner, compact ability cards, and a reduced boss/ultimate bar. The illustrated boss sheet replaces the old assembled geometric models; default adventurers have curved cloth/body silhouettes, and earned forms use the claimed boss artwork. Fire columns, ice spikes, arcane meteors, storm pylons, shield waves, void vortices, sword crescents, and primary projectiles have separate visual choreography. Major impacts leave fading scorch marks and fractured ground.

All offensive aimed skills use mouse direction or the clamped cursor target. Directional strikes and blinks follow the mouse angle; ground skills land toward the mouse up to their cast range. Self-protection and party-wide shields retain their support behavior. Touch devices aim at the boss.

## Classes and combat

Every kit has a basic attack, three abilities, a guard, dodge, and an ultimate.

- **Swordsman:** blade combo, piercing crescent, whirlwind, riposte, and multi-cut judgement.
- **Magician:** ranged bolts, five-shot barrage, blink, healing circle, and a targeted meteor.
- **Defender:** shield bash, taunt/personal shield, party shielding, retribution, and a party-wide protective ultimate.
- **Cinder Sovereign:** flame edge, fire lance, damaging step, fire ring, and Sunfall.
- **Glacial Warden:** ice shards, crystal lance, party ward, frost nova, and a pulsing blizzard.
- **Tempest Idol:** static bolts, multi-target lightning, blink, storm pulses, and Thunderclap.
- **Eclipse Archon:** scythe, void spear, targeted rupture, party veil, and a pulsing singularity.

Damage and absorbed shield damage build ultimate charge; a small passive gain prevents support kits from being left behind. Abilities have server-owned cooldowns. Guarding reduces damage arriving from the direction you face, consumes stamina, and slows movement. Defenders guard more effectively. Dodge consumes stamina and briefly avoids damage. Boss phases are readable in the health-bar pips, ground shapes, attack callouts, and short ward indicator.

A teammate who loses health is downed for 30 seconds. Hold revive nearby for 2.5 seconds to bring them back. Lost teammates return after a boss defeat. If everyone is down or lost, the challenge ends. Friendly abilities cannot damage teammates.

## Controls

| Action | Default |
| --- | --- |
| Move | WASD or arrows |
| Aim / basic attack | Mouse / left click |
| Guard | Right click |
| Abilities | Q / E / R |
| Ultimate | G |
| Dodge | Space |
| Hold to revive | F |
| Moveset bag | B |
| Settings | Escape |

Actions, including attack and guard, can be rebound. Touch controls have auto-aim toward the boss. Mobile framing follows the local fighter while retaining arena context. Changing tabs clears input without a resume popup. The effects setting reduces particle counts and glow for slower devices. The camera does not shake while walking.

## Effects and credits

The current bosses use an original illustrated sprite sheet created for the game. Default adventurers, arena materials, spell choreography, attack warnings, trails, ripples, beams, and interface are custom artwork/code. The source/layout brief is recorded under `assets/source/bossbound`. The custom Canvas particle renderer also uses the official Three.js example spark/frost sprite textures, bundled with their MIT license. See `/credits.html`, `public/assets/bossfx/SOURCES.md`, and the asset manifest for sources and checksums. No Roblox game models or effects are included.

## Verification and networking

`npm test` verifies all seven complete kits, party filling, equip restrictions, melee timing/direction, projectile travel, defender protection, dodge costs, all 32 boss attacks, phase transitions, safe-zone geometry, earned-soul grants, camp progression, ascension, revives/wipes, persistence across store instances, actual two-client party/profile synchronization, safe live moveset swaps, mouse-directed areas, larger-arena pursuit, and separated-party sanctuaries. Network integration tests need permission to bind to localhost. Browser checks exercise class selection, abilities, shared fights, soul claiming/equipping, next-boss progression, retained unlocks after reload, remapped controls, and touch rendering.

The server simulates combat at 60 Hz and broadcasts at 20 Hz. Clients smooth positions and render effects independently of gameplay authority. Inputs are sanitized/limited; stale inputs are cleared. No production debug, teleport, damage, or unlock endpoints are exposed. Latency depends on server location and the players' connections.

Older assets and source utilities remain archived for possible reuse but are not served by this game.
