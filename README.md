# Wizard Riot

A fresh multiplayer wizard arena inspired by gesture-based magic duels. The previous shooter runtime, weapons, account screens, crates and maps have been removed.

Spawn on a floating observatory with **three distinct random spells**. Every respawn changes the loadout. Real players share one live arena; bots fill empty places up to six combatants. Rounds last three minutes or end when someone reaches fifteen knockouts.

| Spell         | What it does                                                                                                 |
| ------------- | ------------------------------------------------------------------------------------------------------------ |
| Freeze        | Ice bolt, 12 damage and a brief movement/casting freeze; a recovery window prevents repeated freeze locking. |
| Fireball      | Explosive projectile with area damage and knockback. Your own explosions can launch you without self-damage. |
| Shield        | A 3.2-second ward that reflects spells back toward the caster. Reflections can be returned again.            |
| Illusion      | Three temporary decoys that distract bots and pop when hit.                                                  |
| Summon Dragon | A twelve-second flying companion that follows you and attacks visible rivals.                                |

Spells use regenerating arcane energy and separate cooldowns. Casts, costs, ownership, collision, shields, knockouts, bot behavior and respawns are controlled by the server. Client movement uses the same fixed-step movement code, prediction and reconciliation. Spell projectiles, other wizards, decoys and dragons are synchronized through WebSockets.

## Play locally

Requires Node.js 22 or newer.

```sh
npm ci
npm start
```

Open `http://localhost:3000`. Enter a wizard name, then click **Enter the Arena**. Open another browser to play together. There is no sign-in, loading screen, weapon shop or shooter menu.

| Control                  | Action                                          |
| ------------------------ | ----------------------------------------------- |
| WASD / arrows            | Move                                            |
| Mouse                    | Look and aim                                    |
| Left mouse               | Cast; hold to repeat when ready                 |
| Right mouse, held        | Draw a rune; release to cast the selected spell |
| 1 / 2 / 3 or mouse wheel | Select one of your three spells                 |
| Space                    | Jump                                            |
| Shift                    | Sprint                                          |
| Tab, held                | Scores                                          |
| Escape                   | Free the mouse                                  |

The browser needs a click to capture the mouse again. Leaving the tab releases held inputs and does not reopen the landing screen. Sound and High/Low effects settings are saved on the device. The layout adapts to small screens; gameplay currently requires a mouse and keyboard.

## Hosting

The existing Railway `npm start` command and `/health` health check still work. `PORT` selects the listening port. Keep one replica for a shared arena. State lives in memory and resets when the server restarts. No account database, service credentials or external model services are required. Use HTTPS for the hosted page; the client automatically uses secure WebSockets.

Rendering uses one scene pass, fixed lights, a capped pixel ratio, bounded instanced spell particles and reusable procedural models. High adds periodically refreshed shadows. Low disables shadows and reduces particle counts. Resolution adapts downward after sustained slow frames. All runtime art is generated locally; there are no large model downloads.

The original uploaded source archives under `assets/` are preserved but are not loaded or served by this game. Old ignored local account data is not used or exposed.

## Validation

```sh
npm test
```

Tests cover the five-spell catalog, changed random loadouts, deterministic movement, freezing, gaps and bridges, column cover, cooldown/mana/slot validation, actual damage and knockback, reflected spell ownership, decoy/dragon lifetimes, bot replacement, round resets and two-client synchronization. The HTTP server serves only an explicit allowlist and does not expose old shooter assets, account endpoints or filesystem paths.
