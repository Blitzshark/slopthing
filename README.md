# Stickshift

A browser-based 2D online stickman arena fighter inspired by the physics arena genre. All current characters, weapons, maps, and interface are original Canvas drawings; this build uses no assets from Supreme Duelist Stickman.

## Play

Run `npm ci`, then `npm start`. Open http://localhost:3000. Node 22.13+ is required. Railway uses the existing start command and `/health` check.

Quick Play joins the shared public arena. Create a public or private room, or enter a friend's six-character code. Rooms support four human fighters; bots fill empty seats and replace players who leave. A room starts immediately, so it is also playable alone. Public rooms appear in Browse; private rooms require their code. Rooms exist in memory and disappear when their last human leaves. No account is required. Color, name, sound preference, and bindings save locally in the browser.

## Combat

- A/D or left/right arrows: move.
- Space or up arrow: jump; press again in the air to double jump.
- Mouse: independently aim your weapon.
- Left click: attack; holding repeats when the weapon is ready.
- Right click: directional block. Blocking consumes energy and reduces damage and knockback from the direction you face.
- Shift: dash, consuming energy and a short cooldown.
- S or down arrow: drop through a platform.
- E: collect a nearby weapon.

All actions can be rebound under Keybinds & Audio. Touch screens have on-screen movement, attack, jump, dash, block, and pickup controls; touch attacks aim toward the facing direction. Switching tabs clears held inputs without a resume dialog.

Six weapons: Sword, Hammer, Spear, Blaster, Bow, and Disc. Melee attacks have different reach, knockback, damage, and recovery; ranged weapons launch visible projectiles. Weapon pedestals refresh seven seconds after collection. Health reaching zero, hazards, and falling off the arena cause knockouts. A recent attacker receives credit for a ring-out. Fighters automatically respawn with a random weapon after 2.2 seconds.

First to seven knockouts wins. A 150-second time limit resolves by score, with ties declared a draw. After six seconds, scores reset and a different arena loads. Four layouts: Skyline, Foundry, Crosswind, and Split Circuit. Knockouts produce bouncing body-part effects; running does not shake the camera.

## Networking and checks

The server runs fixed 60 Hz authoritative physics and broadcasts snapshots at 30 Hz. Clients interpolate and briefly extrapolate positions; actual latency depends on network conditions and server location. Combat damage, collisions, health, cooldowns, pickups, scores, room membership, and rounds are server-owned. Inputs are sanitized and size/rate limited. A stale input is cleared after 300 ms. No client can submit damage or a score.

`npm test` checks double jumps, blocking, scoring and respawns, map rotation, projectile/platform collision, one minute of bot simulation on every map, and two-client WebSocket rooms including privacy and departing-player replacement. Integration tests need permission to bind to localhost.

The previous 3D game's assets and source utilities remain in the repository for possible reuse. They are not served or loaded by this game. Only the current HTML, CSS, two browser modules, and WebSocket endpoint are exposed by the game server. No Three.js dependency is required.
