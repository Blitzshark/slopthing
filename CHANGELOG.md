# Changelog

## 1.6.0 — Movement handling, Overwatch and the Epic RPG skin

- Reworked movement with buffered/coyote jumps, momentum-preserving air control and slide jumps, slide cancellation/cooldown, curb stepping, low-clearance crouching and ceiling collision. Crouched combat hitboxes now match the lowered stance.
- Smoothed ADS/sprint/slide camera transitions and landing motion, added footsteps, improved movement-driven weapon bob, and let firing interrupt sprinting. Reduced-motion preferences suppress camera banking/landing motion.
- Replaced sniper Piercing Shot with Overwatch: three empowered shots for eight seconds, faster cycling, a charge/timer display and cyan effects. Cover and other players stop shots.
- Removed Banana Bazooka from the random arsenal. It is now an Epic RPG model skin with a 1% crate drop rate, cosmetic projectiles, and standard RPG stats and abilities.
- Added RPG-only skin equip/unequip alongside global finishes, with a non-destructive migration for existing cosmetic inventories and balances.

## 1.5.1 — Guaranteed Coin Toss hits

- Marksman shots automatically hit the player’s newest tossed coin for the first three seconds, regardless of aim. Enemy selection after the ricochet still respects cover and teams.
- Normal coins remain available after landing until their existing lifetime expires, so landing cannot shorten the three-second guarantee.
- After three seconds, direct coin aiming applies as before. Ammo and fire cooldowns remain enforced.

## 1.5.0 — Dust routes, movement replay and cosmetic crates

- Replaced position chasing with numbered movement commands, server acknowledgements and replay of unacknowledged inputs. Server movement is bounded by elapsed time; collision and stamina stay authoritative.
- Smoothed sprint acceleration, slide entry/deceleration, predicted stance/FOV, weapon recoil and landing motion. Short jump/slide presses are retained until the next simulation step.
- Reduced bot damage to 35% capped at 22 per hit, removed bot headshot bonuses, slowed reactions/turning/fire cadence, shortened engagement range and increased aiming error.
- Added an original Dust-style map with long doors, mid double doors, raised catwalk, B tunnels, arched entries and two sites. Classic uses this layout.
- Added SMG with Quick Reload/Overdrive, and pump-action Shotgun with Slug Round/Breach Shell; seven weapons now enter random loadouts.
- Added account-persistent cosmetic crates: three starters, match rewards, server-rolled finishes, published odds, duplicate salvage and inventory equip. Finishes change weapon appearance without combat bonuses.

## 1.4.0 — Automatic Deadeye, new weapons and animation polish

- Deadeye now automatically acquires visible enemies, turns toward them, and fires without holding the primary button. It still respects cover and the loaded cylinder.
- Added Banana Bazooka with arcing explosive rounds, Triple Volley and Banana Barrage; added a scoped bolt-action Sniper with Focus and Piercing Shot. Random lives still grant two distinct weapons.
- Added two authored inspect timelines per weapon: cylinder checks, revolver spins, coin handling, launcher checks and sniper bolt/scope checks.
- Added new weapon models, bolt and magazine motion, sniper casing ejection, banana reload payload, scope reticle and weapon-specific audio.
- Smoothed local reconciliation, remote-player motion, crouching, rocket riding and aim-angle transitions; recoil is frame-rate independent.
- Batched static details, cached repeated model geometry, added adaptive render resolution, and replaced allocating impact/explosion meshes with a capped pool of soft billboard particles.

## 1.3.0 — Combat presentation and Old Quarter

- Added visible moving bullet cores and trails for every player, ricochet travel, impact sparks, and rocket exhaust. Damage remains server-authoritative.
- Rebuilt third-person soldiers with articulated knees, elbows, hands, tactical equipment, aiming, recoil, reload poses and muzzle flashes. Enemy uniforms are red from either team’s perspective.
- Improved first-person weapon framing, glove details, hand recoil, view sway, cylinder motion, spent-case ejection, speedloader reloads and weapon-specific ability poses.
- Fire can be rebound to keyboard keys or five mouse buttons, with saved settings and conflict swapping.
- Added Old Quarter: connected rooms, offset doorways, courtyards, corners, and flanking alleys. Classic uses the same Old Quarter layout across rounds; other modes can rotate through five maps.
- Bots retain random two-weapon lives and now navigate Old Quarter using collision-aware paths.

## 1.2.0 — Classic elimination and spectating

- Added Classic: one life per round, team elimination, a two-minute limit, and next-round respawns. Late joins wait for the next round.
- Classic deaths leave jointed ragdolls with gravity, impact momentum, and cover collisions.
- Dead Classic players can spectate living teammates in first or third person, cycle targets, and see enemy outlines through cover.
- Added saved spectator controls: arrow keys cycle teammates and B switches camera. Mouse wheel and on-screen buttons also work.
- Other modes retain automatic respawns without spectator outlines.

## 1.1.0 — Weapon abilities and movement

- Replaced the arsenal with Revolver, RPG and Marksman Revolver. Each life rolls two distinct weapons.
- Added weapon-specific special abilities and ultimates using one earned ultimate meter.
- Added global Deadeye slowdown and visible-target lock-on, cylinder fan fire, rocket rides and jumps, upward-launched homing rockets, physical coins and automatic ricochet bursts.
- Added sprint stamina, C crouch/slide, E scope, I inspect and editable saved keybindings.
- Reduced bot count, reaction speed, accuracy, fire rate and damage.
- Rebuilt first-person gloves and weapon models, cylinder/reload/inspect animation, metallic lighting, gunshot audio and impact/explosion effects.

## 1.0.1 — Map density and respawns

- Removed joke names, promotional copy, taunts and map-sign jokes. Weapon descriptions now explain their behavior.
- Standardized automatic respawns at two seconds for all players, with randomized weapons.
- Increased cover density across every map, adding tanks, planters, cargo pallets, barriers and kiosks.
- Preserved connected spawn and objective routes, checked across multiple map seeds.
- Corrected elevated rooftop equipment placement.

## 1.0.0 — Reroll Arena

- Replaced the village sandbox with a first-person multiplayer arena fighter.
- Three distinct random weapon slots on every respawn, with 18 conventional and absurd weapons.
- First-person hands and weapon models, human combatants, aiming, reloads, pickups and combat feedback.
- Four original map families with randomized cover variants, shared destruction, ramps and lunar jump pads.
- Team Deathmatch, Frontlines and Secure, with authoritative objectives, clocks and scoring.
- Persistent accounts/friends, accepted four-player squads, text chat and proximity voice.
- Removed the previous village, cars, boss fights, party minigames, world generation and related interfaces.
