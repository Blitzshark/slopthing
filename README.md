# Stickshift

A browser-based 2D online stickman duel game with swinging contact weapons, spring-driven bodies, and connected ragdoll knockouts. All current characters, weapons, maps, and interface are original Canvas drawings; this build uses no assets from Supreme Duelist Stickman.

## Play

Run `npm ci`, then `npm start`. Open http://localhost:3000. Node 22.13+ is required. Railway uses the existing start command and `/health` check.

Quick Play joins the shared public arena. Create a public or private room, or enter a friend's six-character code. Quick Play is a two-fighter duel. Custom rooms support either two or four fighters; bots fill empty seats and replace players who leave. When a quick-play room fills, new arrivals join another available duel. A room starts immediately, so it is also playable alone. Public rooms appear in Browse; private rooms require their code. Rooms exist in memory and disappear when their last human leaves. No account is required. Color, name, sound preference, and bindings save locally in the browser.

## Combat

- A/D or left/right arrows: move.
- Space or up arrow: jump; press again in the air to double jump.
- Classic controls (default): movement sets your facing and aiming direction; your arm swings automatically and ranged weapons fire automatically.
- Optional Mouse Aiming: independently aim with the mouse and click to shoot.
- Left click: weapon skill / extra swing impulse; holding repeats when ready. Heavy weapons swing more slowly, the hammer adds downward force while airborne, and lunging carries your body into melee attacks.
- Right click: directional block. Blocking consumes energy and reduces damage and knockback from the direction you face.
- Shift: dash, consuming energy and a short cooldown.
- S or down arrow: drop through a platform.
- E: collect a nearby weapon.

All actions can be rebound under Keybinds & Audio. Touch screens have on-screen movement, attack, jump, dash, block, and pickup controls; touch attacks aim toward the facing direction. Switching tabs clears held inputs without a resume dialog.

Eight weapons: Sword, Hammer, Spear, Axe, Flail, Blaster, Bow, and Disc. Choose a starting weapon or Random in the menu. Your chosen starting weapon returns each round, and E swaps it for a nearby pickup. Pickups refresh seven seconds after collection.

Melee weapons hit along their actual moving blade/shaft geometry, including a swept check between physics steps. Movement and button-driven swings contribute angular momentum. Fast opposing blades can clash and deflect; walls stop hits. Heavier weapons have slower spring response and stronger knockback. Blocking reduces damage and knockback from the direction you face. Hit reactions tilt the torso and preserve knockback briefly instead of immediately snapping to movement speed.

Health reaching zero, hazards, and falling cause elimination for the rest of the round. The last standing fighter wins one point. A 75-second time limit awards the round to the fighter with the most health, with tied health declared a draw. First to five round wins wins the match. After three seconds (five after a match), everyone returns on a different arena. Scores carry between rounds and reset after a match victory. Four original layouts: Grasslands, Lava Crossing, Ice Floes, and The Divide. Ice reduces movement traction.

Fighters use connected Verlet limbs anchored to authoritative spring-driven torso and weapon positions. Eliminated fighters become fully passive, connected ragdolls that land on platforms. Running does not shake the camera. Bright, flat scenery and thick outlines keep weapons and fighters readable.

## Networking and checks

The server runs fixed 60 Hz authoritative physics and broadcasts snapshots at 30 Hz. Clients interpolate and briefly extrapolate positions; actual latency depends on network conditions and server location. Combat damage, collisions, health, cooldowns, pickups, scores, room membership, and rounds are server-owned. Inputs are sanitized and size/rate limited. A stale input is cleared after 300 ms. No client can submit damage or a score.

`npm test` checks double jumps, blocking, scoring and respawns, map rotation, projectile/platform collision, one minute of bot simulation on every map, blade contact/cooldown/wall blocking, weapon clashes, connected ragdoll constraints, and two-client WebSocket rooms including privacy and departing-player replacement. Integration tests need permission to bind to localhost.

The previous 3D game's assets and source utilities remain in the repository for possible reuse. They are not served or loaded by this game. Only the current HTML, CSS, two browser modules, and WebSocket endpoint are exposed by the game server. No Three.js dependency is required.
