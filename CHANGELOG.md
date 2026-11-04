# 6.4.0 — Side-view platform fighting

- Battle is a side-view platform fighter: A/D moves, W/Up jumps and S/Down drops through platforms.
- Added gravity, one-way landing, grounded spawns, jump buffering, ledge grace and a solid floor.
- Added dedicated touch Jump/Drop buttons; aiming remains independent of movement.
- Bots traverse platforms, and shield charges/knockback respect the side-view physics.
- Tag and Lights Out retain their existing top-down movement and mode-specific loadouts.

# 6.3.0 — Separate mode loadouts

- Battle uses a flat, open 2D court with a solid outer boundary.
- Classes, weapons and class ultimates are exclusive to Battle, enforced by the server and reflected in the menu/HUD.
- Tag restores randomly selected round powers and collectible pickups: Speed boost, Bubble, Blink, Repulsor, Cold snap and Phase.
- Lights Out survivors retain sprinting and generator repairs without Battle classes; creature abilities remain.

# 6.2.0 — Battle and independent aim

- Added default free-for-all Battle: health, class projectiles, eliminations, three-second respawns, and two-minute/10-elimination matches.
- Kept Tag and Lights Out as selectable modes.
- Removed the persistent in-game leaderboard panel and runner-tip banner.
- Desktop aiming tracks the cursor independently of movement; mobile now has a separate aim/fire stick. Holding attack repeats fire on cooldown.
- Replaced Security Guard's field ultimate with Riot Shield Charge: frontal protection, a forward rush, smooth knockback, contact damage and additional damage on actual wall collisions.
- Courier uses pulse shots in Battle and deploys a decoy with Q.

# 6.1.0 — Classes, accounts and Lights Out

- Added a main menu with Tag/Lights Out selection, class unlocks, credits, settings, separate signup/login forms and persistent account sessions.
- Added browser password-manager integration with native form fallback. Accounts require retained server storage across deployments.
- Removed collectible powers and slogan-style interface copy.
- Added Security Guard: ranged slowing taser tether and Containment Field ultimate.
- Added Courier: moving decoy and Slipstream ultimate.
- Added sprint stamina, charge meters, rebindable actions and touch controls.
- Added Lights Out: circular vision, five generators, timed skill checks, failure alerts, escape gate, creature combat and teammate spectating.
- Added randomized Wraith, Brute and Stalker roles, each with a basic claw, a unique ability and an ultimate.
- Rebuilt maps with interiors, courtyards and connected paths; added graph navigation, fleeing, pursuit, repair behavior and decoy responses for bots.
- Made the tagger visible with a red aura, label and off-screen indicator. Empty modes no longer advance without players.

# 6.0.0 — 2D tag

Replaced the chess/shooter game with shared-lobby multiplayer tag, responsive predicted movement, randomized maps, bot fillers and customization.
