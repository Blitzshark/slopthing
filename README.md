# Wizard Riot — Platform Duels

A mouse-and-touch spell duel inspired by War of Wizards. Two wizards stand on separate floating platforms. You cannot walk between them: choose one of three random spells, draw its rune on the screen and release to cast. A click or an unrelated scribble does not cast a spell.

The opponent is another real player or a bot. Real players replace bots, and a bot returns if the other person disconnects. Each duel has its own simulation, players, spells and snapshots; other matches cannot interfere.

## The five spells

| Spell         | Draw                  | Effect                                                                                                                    |
| ------------- | --------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Fireball      | Closed circle         | A molten projectile, ember trail, explosion and 30 damage. A shield can return it to sender.                              |
| Freeze        | Z-shaped zigzag       | Ice shards, frost burst, 10 damage and a short freeze that interrupts drawing. Recovery prevents repeated freeze locking. |
| Shield        | Closed triangle       | A four-second translucent ward with a luminous rim, animated grid and reflected spell pulses.                             |
| Illusion      | Sideways figure eight | Three ghost copies of your wizard, smoke and teleport rings. Incoming attacks target the decoys until they pop or expire. |
| Summon Dragon | Three-peaked crown    | A summoning circle, rising sparks and a flying dragon that breathes real projectiles for twelve seconds.                  |

Three distinct spells are rolled every round, with a changed selection. Each spell has an energy cost and its own cooldown; energy regenerates. Both the browser and server check drawn shapes. Scoring accepts modest drawing variations, scale and stroke direction, while rejecting taps, wrong spell shapes and incomplete runes.

Duels are **first to three round wins**. Rounds have a 90-second limit; a knockout or the healthier wizard at time limit wins. Between rounds there is a short countdown and a new spell roll. The environment changes for the next match.

## Environments

- **Astral Ruins:** floating stone altars, broken temples, moonlight and drifting stars.
- **Ember Caldera:** basalt peaks, sparks and an animated lava sea below the platforms.
- **Moonlit Glade:** forest silhouettes, luminous mushrooms, water and fireflies.

Select surroundings before joining a new duel. Quick matching pairs players in the same environment. Use **Invite a Friend** to copy a duel link, or enter a six-character friend code on the landing screen. A friend takes the bot's opposite platform and starts a fresh, fair match.

## Controls

| Control                                     | Action                                                                               |
| ------------------------------------------- | ------------------------------------------------------------------------------------ |
| Drag left mouse / drag one finger           | Draw the selected rune anywhere on the arena canvas                                  |
| Release                                     | Seal and cast a valid rune                                                           |
| 1 / 2 / 3, mouse wheel, or tap a spell card | Select a spell                                                                       |
| Look Around                                 | Switch dragging to camera look; press again to return to drawing and face your rival |
| Escape                                      | Cancel a rune or return from look mode                                               |

There is no movement or pointer lock. Both players remain anchored to their platforms, including when input packets try to move them. The pattern guide and spell cards show what to draw. On-screen enemy drawing, a rune in the wizard's hands, and shield/freeze indicators make attacks readable.

## Run

Requires Node.js 22 or newer.

```sh
npm ci
npm start
```

Open `http://localhost:3000`. Open a second browser or share a duel link to play together. The existing Railway `npm start`, `PORT` and `/health` configuration still work. Use one replica for in-memory matchmaking and HTTPS for secure WebSockets and clipboard sharing. There are no accounts, crates, guns or external model services.

## Your wizard model

The player model is **Wizardus Maximus by madtrollstudio**, supplied by the user. Its original FBX is preserved at `assets/source/wizardus/WizardusMaximus.fbx`. The actual 6,318-vertex mesh, skeleton and embedded palette texture are imported into `public/models/`, normalized to 2.5 meters, and reused for duelists and illusions. Arms, the hat and hit reactions are posed procedurally; the supplied file does not contain animation clips.

Regenerate the served model and gzip copy with:

```sh
node scripts/import-wizard.mjs
```

Only the converted JSON and palette PNG are served. The original upload and unrelated source archives are outside the HTTP allowlist.

## Rendering and verification

The renderer uses one scene pass, fixed lights, shared geometry and periodically refreshed shadows. Each spell has its own layered effects. High effects cap particles at 600 and short-lived emitters at 24; Low immediately trims particles to 150 and disables shadows. Effects and per-instance skeleton resources are cleaned up on expiry/removal. Slow devices also lower rendering resolution.

```sh
npm test
```

Tests cover platform anchoring, gesture recognition and rejection, spell costs/cooldowns, cross-gap projectile hits, freezes, reflection, decoys, dragon lifetimes, first-to-three scoring, map rotation, bot replacement, friend codes, isolated snapshots, malformed network messages, actual supplied mesh/skeleton integrity and model scale.

Browser checks exercise all five spells with mouse-drawn patterns, the supplied wizard, all three surroundings, reflected shields, real-player replacement, gesture-only casting, actual touch-event drawing on a phone viewport, shader errors and effect budgets/cleanup.

## Dragon and scenery update (4.2)

The supplied Black Dragon by 3DHaupt replaces the procedural creature. The original FBX, texture atlases and author readme are retained under `assets/source/dragon`. `node scripts/import-dragon.mjs` rebuilds its indexed geometry, flight-only animation and compressed runtime asset; this import step also needs ImageMagick's `convert` to resize the detail atlas. The game server itself needs only Node and the npm dependencies.

Expanded surroundings include masonry arches, cloud layers, basalt formations, a crater, tree canopies and animated lake water. Spell effects add continuous projectile ribbons, geometric sigils and expanding Fresnel shells. No extra postprocessing render passes are required.
