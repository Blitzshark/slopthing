# Placeholder · Arena

First-person multiplayer team combat with two random weapons on each automatic respawn.

## Run

```sh
npm ci
npm start
```

Requires Node.js **22.13+** with built-in SQLite. Open `http://localhost:3000`; `PORT` defaults to 3000. No build step or external asset service is required.

## Weapons

The arsenal contains these six weapons. Server-chosen loadouts contain two distinct weapons, and pickups replace the selected slot.

| Weapon | Primary fire | Special ability | Ultimate |
| --- | --- | --- | --- |
| Revolver | Six-round cylinder; a shot every 380 ms | Fan Fire: fires the loaded cylinder rapidly; eight-second cooldown | Deadeye: six seconds of full-speed movement for the owner while everyone else and their projectiles move at 35% speed. Automatically acquires visible enemies, turns toward them and fires the cylinder without primary-fire input; cover blocks targeting. |
| RPG | Single slow rocket with splash damage; 2.6-second reload | Rocket Ride: boards a nearby owned rocket, or arms the next rocket for five seconds; seven-second cooldown. Jump to dismount. | Homing Strike: launches upward, then turns toward an enemy. |
| Marksman Revolver | Six-round accurate revolver | Coin Toss: throws a physical coin. Shots automatically hit your newest coin during its first three seconds regardless of aim, then redirect toward a visible enemy. After that, aim directly at the coin; three-second cooldown. | Coin Storm: throws twelve coins and automatically fires ricochet bursts that can chain through visible enemies. |
| Sniper | Five-round bolt-action rifle; 90 body damage and lethal headshots; 1.3 seconds between shots | Focus: five seconds of perfect shot alignment; ten-second cooldown. | Overwatch: refills the magazine and grants three empowered 150-damage shots for eight seconds, cycling every 650 ms. Shots stop at the first target or cover. |
| SMG | 30 rounds; automatic fire every 95 ms | Quick Reload: immediately fills the magazine, including during reload. | Overdrive: refills the magazine and speeds firing for six seconds. |
| Shotgun | Six shells; eight pellets per shot | Slug Round: primes one precise 90-damage slug. | Breach Shell: primes an explosive impact. |

The RPG never damages its owner. Ground or wall blasts apply launch momentum, allowing rocket jumps. Enemy splash damage still applies. Friendly damage is disabled. Walls block hits and redirects. Specials have separate cooldowns per weapon; the ultimate meter is shared between both slots.

Ultimate charge is earned over time, through damage and through eliminations. Activating the selected weapon's ultimate consumes the full meter. Charge survives death and resets for a new round. Ultimates are server-validated; clients cannot grant charge, damage, ammo or chosen respawn weapons.

First-person models are original procedural assets with detailed gloves, metallic surfaces, articulated hand recoil, look sway, moving cylinders and hammers, spent-case ejection, speedloader reloads, two authored inspect sequences per weapon and weapon-specific ability animations. The sniper has a moving bolt, spent-case ejection and magazine reload; the Epic Banana Bazooka RPG skin has a curved payload and an open launcher model. Third-person soldiers have jointed knees and elbows, tactical equipment, aiming, locomotion, recoil, reload poses and muzzle flashes. Opponents wear red uniforms and accents from either team’s perspective.

Every confirmed shot creates visible bullet travel and a luminous trail for all players. Ricochet segments travel between their actual hit points. Rockets have visible exhaust and smoke. These effects are cosmetic: hitscan damage remains immediate and server-authoritative.

## Controls

| Control | Action |
| --- | --- |
| WASD | Move |
| Mouse / left click | Look / fire |
| Shift / Space | Sprint / jump |
| C | Hold to crouch; press while moving and sprinting to slide |
| E / right mouse | Toggle scope / hold aim |
| R / I | Reload / inspect |
| F / G | Weapon special / selected weapon's ultimate |
| 1 / 2 or wheel | Select weapon |
| Z | Pick up a nearby weapon |
| Tab / P / T / V | Scoreboard / friends / chat / proximity voice |
| Y / N | Accept / decline squad invitation |
| Escape / F1 | Menu / settings |

Gameplay bindings, including Fire weapon, can be changed in Settings and persist in the browser. Select an action and press a keyboard key or one of five mouse buttons. Rebinding fire replaces the old fire button; right mouse holds aim when it is not assigned to another action. Binding a key already used by another action swaps the two bindings. Escape cancels key capture; Reset controls restores defaults. Sensitivity, sound volume and optional free mouse mode are configurable.

Movement uses quick acceleration and counter-strafing. Primary fire or aiming interrupts sprinting. Movement and jumping reduce shot accuracy; aiming improves it. Stamina starts at 100, drains while sprinting, and regenerates after a short pause. Slides cost 20 stamina, last up to 0.8 seconds, and preserve momentum into a jump. Press C again to cancel a slide; a short cooldown prevents repeated speed boosts. Jumps have a 120 ms input buffer and 100 ms coyote window; holding jump does not automatically bunny hop. Sprint jumps retain horizontal speed with limited air steering. Low-clearance crouching, ceiling collision and 0.32-metre curb stepping use the same authoritative simulation as prediction. Empty stamina requires recovery before sprinting resumes.

Deaths automatically respawn after two seconds with two new random weapons. Health and magazines reset. Spawn protection lasts 1.8 seconds and ends when attacking. Reserve ammunition is unlimited, but magazines require reloading. Health regeneration starts after 6.5 seconds without damage. Changing tabs clears held input without opening the menu.

## Maps and modes

Six original map families—Dust, Old Quarter, Freight Depot, Rooftops, Desert Outpost and Lunar Base—are available. Other modes rotate without consecutive map repeats. Classic uses the original Dust-inspired layout and keeps it across rounds. Old Quarter has connected interiors, four-metre doorways, offset approaches, L-shaped corners, courtyards and outer flanking alleys, with collision-aware bot navigation. Seeded layouts contain roughly 70 cover pieces and structures, ramps, raised platforms, pickups and lunar jump pads. Structural boundaries remain intact when cover is destroyed.

- **Classic:** single-life elimination with teammate spectating; return at the next round.
- **Team Deathmatch:** first team to 40 eliminations, or highest score at the time limit.
- **Frontlines:** capture the active sector and push it to the enemy base.
- **Secure:** capture three zones; held zones score toward 180 points.

Classic rounds last up to two minutes; other modes last up to four minutes. Results show for ten seconds. Mode votes apply to the next round. The room supports up to 24 connected human players. Bots fill a small game to **four combatants**, fire every 1.8–3 seconds, miss more often, and deal 35% of normal damage capped at 22 per hit. Bots cannot headshot, move more slowly, react after 1.5–2.2 seconds, and engage within 26 metres. Bot ability use is disabled.

## Accounts, friends and squads

Guests can join and invite online players into a squad. Accounts save friends by username. Friend requests and squad invitations require acceptance; squads hold four players, place them on the same team, and use expiring server-checked invitations. All players in this service share one arena.

Passwords use salted scrypt. Session tokens are hashed in SQLite; cookies are HTTP-only, SameSite=Lax and renewable for 90 days, with Secure on HTTPS. Browser password-manager fields are provided. Usernames contain 3–20 letters, numbers or underscores; passwords contain 10–128 characters. Username changes have a 30-day cooldown. Existing account credentials and friendships remain compatible.

## Railway

Deploy `Blitzshark/slopthing`, branch `main`, repository root. `railway.json` runs `npm start` and checks `/health`. Static assets, HTTP accounts and WebSocket `/multiplayer` use the same port.

**Mount a persistent volume at `/data` and set `DATA_DIR=/data`.** SQLite is stored in `placeholder.sqlite`; `RAILWAY_VOLUME_MOUNT_PATH` is also supported. Without either setting the default is `./data`. Keep the existing volume when updating. Use **one replica** because matches, squads and temporary combat state are held in memory. Deployment restarts a match; saved accounts and friendships survive with the volume.

Settings → Reload latest version loads the latest version already deployed. It does not initiate deployment. A GitHub push does not verify a successful Railway release.

## Networking and voice

The authoritative server simulates at 60 Hz and broadcasts snapshots at 30 Hz. Clients predict movement and interpolate other players. Match timing, capture, shots, projectiles, abilities, ultimate charge, time slowdown, pickups, destruction and respawns are server-controlled. Physical network latency still applies.

Proximity voice requires HTTPS and microphone permission. Both players opt in. Native-rate audio capture resamples to mono 16 kHz and sends 40 ms frames over the game WebSocket. The relay limits listeners to 32 metres and playback fades with distance. Voice is ephemeral and intended for small groups. Actual-device listening checks remain useful.

## Validation

```sh
npm test
```

Tests cover the six-weapon arsenal, randomized two-slot lives, firing/reloads, specials and cooldowns, shared meter, global slowdown, visible-target lock-on, rocket jumps and ride/dismount, homing launches, coin redirects and storms, sprint/crouch/slide/stamina, automatic Deadeye, both new weapon kits, frame-rate-independent recoil, distinct inspect tracks, buffered motion, weaker bots, objective modes, shared state, private inventories, squad consent, accounts/friends, automatic respawn and native audio resampling.

### Classic mode

Classic is a single-life elimination round with a two-minute time limit. Eliminate the opposing team to win; at the time limit the team with more survivors wins, with equal survivor counts producing a draw. Players joining an active round wait until the next round. Classic continues into another Classic round unless players vote for another mode.

Deaths leave physics ragdolls. While dead, use Left/Right arrows or the mouse wheel to cycle living teammates, and B to switch between first-person and third-person views. On-screen spectator buttons also work, and the three keyboard controls can be changed in Settings. The spectator automatically switches when a target dies or leaves. Enemy outlines are visible through cover while spectating in Classic and disappear when you return to play. Other modes keep automatic respawns.

### Rendering and movement

Movement prediction uses numbered 60 Hz commands. The server acknowledges processed commands and the client rebuilds movement from the authoritative state plus its unacknowledged commands. This removes the old correction against past positions. Server movement uses a bounded time budget; clients cannot accelerate by flooding commands. Visual offsets settle after genuine collisions/impulses, and remote players use a short interpolation buffer with bounded extrapolation during packet gaps. Aim turns interpolate across angle wrap. Recoil uses an exact damped spring so it behaves consistently at different frame rates. Static structure details and world weapon meshes batch by material; repeated bevel geometry is cached. Impact, smoke and explosion particles share a capped instanced pool with soft billboard textures. Render resolution adapts within a bounded range under sustained frame pressure.

### Dust and crates

Dust is an original procedural interpretation of the desert map style: A long and long doors, mid double doors, raised short/catwalk with an underpass, bent B tunnels, two sites, palms, domes and arched entries. It uses original geometry and materials. Capture locations follow its routes, and bot navigation reaches both sites and spawns.

Open **Crates** from the header after signing in. Accounts receive three starter crates once, earn one for completing a match after at least 30 seconds of participation, and earn two for a win. Rewards are cosmetic weapon finishes with no stat bonuses, cash value, trading, purchases or cash-out. Rolls happen on the server and debit one stored crate atomically.

Tier odds: Common 60%, Uncommon 25%, Rare 10%, Epic 4%, Legendary 1%. Common, Uncommon, Rare and Legendary each contain two equally likely finishes. Epic contains Violet (1.5%), Ember (1.5%) and Banana Bazooka (1%). Duplicate finishes grant one salvage; five salvage exchange for one crate. Owned finishes, equipped finish, crate balance and salvage persist with the account database. Match rewards are deduplicated per account per match. Existing accounts migrate automatically.

### Banana Bazooka RPG skin

The banana bazooka is an **Epic RPG model skin**, not a weapon in the random arsenal. Find it in crates at 1% overall odds and select **Equip on RPG**. The launcher, reload payload, inspect poses and flying rocket use the banana appearance; RPG damage, velocity, magazine, Rocket Ride and Homing Strike remain identical. Other weapons retain their equipped finish. **Unequip RPG skin** restores the normal RPG model. Existing cosmetic inventories and balances migrate automatically.

The sniper ultimate is now **Overwatch**: three empowered shots within eight seconds, 150 base damage, precise alignment and a faster bolt cycle. A counter shows charges and remaining time, and powered shots have cyan muzzle/tracer effects. Shots do not pierce walls or players. Charges expire or clear on death; a miss still consumes a charge.
