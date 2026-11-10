# 16.2.0 — Momentum, contact and Speedster

- Build movement speed over a run-up, with responsive braking and loss of momentum on reversals. Keep bounce strength proportional to closing velocity.
- Advance every circle on the same prediction timeline. Replace delayed opponent rendering, use shared half-tick collision simulation, preserve edge-to-edge contact poses and smooth reconciliation, and prevent fast circles from tunneling through each other.
- Add Speedster with a rebindable Space activation and mobile button: five seconds of 2× speed and outgoing push, then five seconds at 65% speed with 1.6× incoming knockback. The ten-second cooldown starts on activation and is validated by the server.
- Add a bottom round knockout score, ability/recovery timer, refill bar and desktop speed readout. Keep plain circle bodies, with subtle boost/recovery rings.
- Let bots use Speedster, retain active cooldowns when humans and bots replace each other, and reset class state between rounds.
- Test momentum, true contact, prediction agreement, speed/push/recovery modifiers, cooldown replay protection and single-credit knockouts.

# 16.1.0 — Smaller, simpler circle brawls

- Remove Bomber, landmines, charges, ability bindings and the ability HUD from active gameplay. All combat now comes from body collisions.
- Reduce default and maximum room size to eight, while keeping configurable 2–8 slots and bot fill. Clamp older saved 20-player settings.
- Shrink arena radius from 1,030 to 620 units and reduce each map to zero or two small obstacles.
- Replace detailed circle characters with plain colored discs, a local-player outline and short motion trails for readable movement.
- Tune acceleration, braking and continuous knockback steering. Preserve tangential momentum in glancing hits, prevent separating contacts from generating extra energy, bound strong impacts, and settle overlapping bodies.
- Share body-contact resolution between server simulation and local prediction; smooth collision reconciliation instead of snapping on impacts. Update bots for ability-free bump combat.
- Add collision and overlap regressions, retain multiplayer/profile tests, and verify desktop/mobile controls and a live two-player bounce.

# 16.0.0 — Ringfall circle arena

- Replace boss encounters with online last-circle-standing deathmatches for 2–20 participants. Keep eight large themed arenas with solid props.
- Add smooth shared client/server movement, circle collisions and Bomber landmines that launch victims along their current travel direction. Remove health bars and boss systems from the active game.
- Add public/private rooms, configurable bot fill, quick play, invite codes and host migration. Humans replace bots without resetting eliminated slots.
- Add mine charges, directional explosion effects, ring-out spectating, closing-ring overtime and automatic rematches on a different map.
- Replace the interface with a compact arena menu, circle colors, editable movement/mine bindings, touch controls, minimap and results.
- Preserve saved names and statistics in a separate persistent profile file. Archive the previous game without serving its code or assets.
- Verify authoritative inputs, collision/prediction agreement, mines, bots, ring-outs, rematches, persistence and multiplayer room behavior.

# 15.5.0 — Fire moveset and combat presentation

- Replace Fire Knight's three default abilities with Flame Rend, Heat Wave and Scorching Combo, and replace its ultimate with Incineration. Existing alternate loadouts remain available.
- Make Flame Rend a smooth 340-unit dash into a wide slash, followed by three seconds of burning ground. Add an aimed, large Heat Wave with low fire ticks over eight seconds.
- Shuffle a six-part dash/slash/projectile combo each cast. Add one or two shrinking-circle prompts with randomized J/K/L/U keys, server timing validation, duplicate-response protection, and escalating damage/effects for successful prompts.
- Anchor Incineration's position and aim for a 1.8-second windup and brief recovery; fire a finite 820-unit, 1,200-damage blast with five seconds of afterburn. Disable movement, dodge, guard, interactions and other casts while active, increase incoming damage by 50%, and cancel unreleased blasts on death. The ultimate cannot refill its own energy bar.
- Add layered flame ribbons, wind streaks, burning terrain, charge particles, fire blades and blast effects; improve elemental impact accents, projectile trails and dodge motion effects without imported online assets.
- Refine boss and minion materials and anatomy with recessed visors, articulated armor, segmented jaws, darker root carapaces and a broken rift threshold. Preserve distinct silhouettes and gameplay collision.
- Bound active fire fields and transient effects, retain realm isolation and cache/culling behavior, and add damage, timing, vulnerability, cancellation and drawing-state regressions.

# 15.4.0 — Stage-specific tasks, recovery chances and fewer stalls

- Add 18 later-stage objectives with changed rules: supply delivery, timed weak points, brazier work, moving collectibles, switch sequences, guarded dimension sigils, moving anchors, escorts and attached parasites.
- Give every health stage its own task title, instructions, props, carrier labels and bot goals; preserve delayed objective activation and randomized layouts/difficulty.
- Extend bleed-out to 60 seconds, add one three-second held-key personal recovery per player per boss, and provide two automatic party rallies per boss after a five-second countdown. Keep encounter progress through rallies.
- Prioritize bot rescues before objective work and restore allies at 65% health with protection.
- Slow only the imminent circle attack during the first dodge lesson, keeping movement, other combat and the server clock running normally; shorten automatic phase reveals to one second.
- Cache dimension navigation graphs and three floor canvases; warm dimension floors while idle, cull offscreen artwork and avoid rebuilding unchanged objective/phase HUD elements.
- Bound simulation catch-up, broadcast one fresh snapshot after catch-up, and skip stale snapshots on congested sockets.
- Add later-stage completion, lost-sigil recovery, rally/personal-revive, rescue-priority, navigation-cache, floor-cache and task-art regressions.

# 15.3.0 — Separate boss identities and uninterrupted combat

- Replace the shared boss armor/mask overlay with eight separate constructions: furnace duelist, floating ice crown, suspended turbine, living doorway, root spider flower, tracked siege engine, chained sea serpent and hourglass wraith.
- Give every boss eight separate spatial attack patterns, distinct pursuit/animation styles, visible stage changes and themed transformation effects.
- Give summoned enemies separate silhouettes and movement/firing behavior; redraw valves, drains, relays, anchors, memory locks and clock seals.
- Add an optional encounter journal with authored lore; phase-change captions reveal the boss's changing state.
- Keep cinematics exclusively for phases/transformations. Remove entry, objective, shield, ultimate, victory and defeat scenes; boss ultimates have no attack-name announcement.
- Reduce all boss base health by 25%. Remove arena-wide damage patterns and restrict high-tide damage to marked channels.
- Add a one-time circle-attack dodge lesson with authoritative slow motion, custom-bind prompts, bounded duration and saved completion.
- Make bosses immune to player pulls, pushes and position swaps; Exchange blinks beside bosses instead. Bound offensive damage/projectile travel to 900 units and party support to 600 units in the same dimension.
- Fix missing dimension identifiers on weapon/support events and impact scars; clear transient effects when crossing portals.
- Add identity, range, boss-displacement, cinematic policy, tutorial persistence, flood-channel and dimension-effect regressions.

# 15.2.0 — Randomized objectives and darker creatures

- Extend objective introductions to 4.2 seconds and full shield-break scenes to 3.4 seconds.
- Keep combat running during item pickups and individual-target completion; show seed/crystal carriers overhead and in the party list.
- Randomize objective layouts, target counts, hold times, lock health, crystal quantities and seal requirements; add Standard/Hard/Extreme variants with optional sentinel guards.
- Route companion bots around dimension obstacles so randomized crystal layouts remain completable.
- Add layered boss carapaces, ribs, horns, masks, fangs and themed appendages; give minions more armor, spines, claws and facial detail.
- Apply distinct dark boss palettes to attacks while retaining red warnings for dodge-required strikes.
- Add seeded-layout, carrier, cinematic-duration, navigation and rendering regression coverage.

# 15.1.0 — Clearer objectives and steadier pacing

- Hide objectives for ten combat seconds in each health stage, then introduce the shield and marked targets; prevent opening damage from skipping the mechanic.
- Replace paragraph-style objective text with clear titles, segmented progress, numbered world labels, active highlights, and contextual interaction hints.
- Reduce revive duration from 2.5 to 1.25 seconds with matching progress UI.
- Add recovery gaps after major attacks and charges, lengthen cooldowns, and stop close-range attacks from filling recovery time.
- Reserve case-insensitive usernames to saved profiles, reject active duplicates, and keep guest/bot display names distinct.
- Give Bryan’s saved profile persistent unlimited spending and an infinity display.
- Add two more alternate moves per moveset, bringing the total to 44, including reflection, damage-over-time marks, chain mines, return anchors, and attack-speed boosts.

# 15.0.0 — Rooms, cinematics and moveset progression

- Replace fixed campaign entry with waiting room lobbies, host-selected single bosses or ordered lineups, shuffle/reorder controls, and return-to-room flow.
- Randomize boss attack choices while avoiding their two most recent patterns.
- Add Easy/Normal/Hard room difficulty and soften Normal damage and timing.
- Add saved coins, three simple stat upgrades per moveset, 22 alternate moves, and three configurable ability slots; migrate older saves.
- Add shared, simulation-pausing objective, shield-break, stage, boss-ultimate, intro, victory, and defeat cinematics with themed effects and camera moves.
- Replace fallen blobs with articulated class-specific bodies, fall/breathing animation, and dropped weapons.
- Add cached arena lighting and vignette; remove the dedicated touch/mobile control panel and automatic touch aiming.
- Add host-permission, room progression, random-pattern, difficulty, cinematic-pause, purchase, persistence, stat-scaling, and model/effects regressions.

# 14.1.0 — Directional dodges and boss pressure

- Bind left/right dodges to Q/E and abilities to 1/2/3; migrate old defaults while preserving custom controls.
- Spend 40 stamina per dodge; add delayed recovery, an explicit stamina meter, shared cooldown, and insufficient-stamina feedback.
- Add red tracked heavy strikes that lock before impact and bypass guard/shields, requiring a timed evade.
- Warn enemy volleys and minion shots with firing lanes before launch; replace immediate contact damage with warned melee strikes.
- Increase boss cadence and damage while keeping major windups readable; prevent minor minion warnings from stalling the boss.
- Latch quick keyboard/mouse taps across input updates; add mobile left/right dodge buttons.

# 14.0.0 — Encounter mechanics and eight-boss campaign

- Add different shield-breaking objectives to every boss, rearming with each health stage.
- Add two real rift dimensions with portals, collectible/returnable crystals, obstacles, hounds, realm-specific damage, and recovery of crystals on death/disconnect.
- Add Thorn Matriarch, Iron Behemoth, Tide Leviathan, and Sand Wraith with earned kits and themed arenas.
- Replace repeated elemental area attacks with mechanical differences: walls, traps, freeze/shatter, sentries, pulls, counters, returning shots, and firing decoys.
- Reduce original boss base health by 10%; add contact damage, shield decay, and damage through shields.
- Lock loadout swaps during combat on the server and in the bag.
- Add distinct boss/minion silhouettes, objective artwork, interaction prompts, and objective navigation.
- Add encounter, realm isolation, crystal recovery, bot navigation, damage, kit-mechanic, and model regression tests.

# 13.4.0 — Focus and combat readability

- Share a sustained 12-second boss target between pursuit and directed attacks; honor taunts and retarget fallen/departed players.
- Add a small ground marker for the focused player; keep occasional arena-wide mechanics.
- Reduce projectile fan/ring density and lifetime, space major telegraphs, cap summons, and stagger companion casts.
- Shrink projectile artwork, fade teammate fields, remove arena-wide impact flashes, and reduce lingering scars and damage-number clutter.
- Rework arena floors into themed material panels and recessed dueling courts; add layered armor, boots, weapon motion, and faceted boss details.

# 13.3.1 — Mouse-aimed automatic attacks

- Fire automatic basic attacks toward the cursor instead of locking onto nearby enemies.
- Preserve manual abilities, attack timing, and the automatic-fire setting.

# 13.3.0 — Freeze fix and automatic attacks

- Fix expiring arcane impacts producing negative Canvas radii and stopping the render loop; clamp effect progress and skip expired rings/slashes.
- Add automatic basic attacks against nearby enemies, with a saved settings toggle and manual mouse-aim override.
- Keep abilities mouse-directed and key-activated; suppress automatic attacks while guarding, reviving, in menus, or on a hidden tab.
- Add cached boss-themed furnaces, ice clusters, power equipment, and ruined gates.
- Add rendering-expiry and automatic-targeting regression tests.

# 13.2.0 — Combat and performance

- Replace illustrated bosses with distinct geometric designs; preserve adventurer bodies when equipping boss movesets.
- Cache arena floors, cull offscreen effects, cap particles/pixel density, throttle HUD updates, and broadcast only fresh events.
- Aim magician volleys and lightning at the cursor; remove automatic first-target lightning hits.
- Reduce bot damage to 42%, slow their attacks and decision cadence.
- Add lava, ice, electrical, and rift arenas with different hazards.
- Increase boss health to 18,000–48,000 before scaling; show named stage health pools.
- Add sword cleaves, ice fissures, targeted lightning, and paired void attacks; simplify interface copy.

# 13.1.0 — Arena and combat identity rework

- Expand the arena to 3400 × 2400 with a camera following the local player and off-screen boss markers.
- Add the B-key moveset bag, locked/unlocked soul cards, and live swaps that preserve health/ultimate and carry cooldowns.
- Replace assembled boss drawings with an original illustrated four-boss sprite sheet and claimed-form portraits.
- Redraw starting adventurers with curved silhouettes and cloth; shrink HUD and move party health to the top left.
- Separate fire, frost, lightning, arcane, shield, void, and sword effect choreography and primary projectile designs.
- Aim offensive ground/melee abilities toward mouse direction/position; retain self/party protection behavior.
- Accelerate boss movement, attack cadence, projectile speed, charges, and warnings; add persistent impact scars.
- Give separated teammates multiple sanctuary circles and fix overlapping safe-circle masking.

# 13.0.0 — Bossbound

- Replace train defense with an original cooperative boss-rush campaign and repeatable ascension.
- Add Swordsman, Magician, and Defender with three abilities, basic attacks, guards, dodges, and charged ultimates.
- Add four bosses with 13 total phases, 32 attack patterns, safe zones, charges, beams, rings, and summoned echoes.
- Award each defeated boss's player-strength moveset to the party; add camp loadout selection and ready checks.
- Add server-authoritative saved anonymous soul profiles, with persistent-volume support.
- Add custom character/boss/arena artwork, telegraphs, impacts, trails, shields, ultimates, online-sourced MIT particle sprites, and credits.
- Add remappable controls, touch support, effects quality settings, class preferences, and multi-client progression checks.

# 12.0.0 — Ironbound

- Replace stop-and-scavenge survival with a three-stage moving-train cooperative shooter.
- Extend the walkable train, keep the crew aboard, and add mounted attackers/boarders on both flanks.
- Add five physically located emergencies with progress/deadlines and distinct consequences, plus cover-versus-work decisions.
- Add five functional combat power-ups, three starting guns, automatic empty reloads, and a rear ammo locker.
- Add three unique bosses, twelve attack patterns, synchronized reveals, and shared between-stage upgrade voting.
- Add task boards, power timers, stage progress, clearer warnings, a custom crosshair, shields, and lightning arcs.
- Improve bot support/dodging, solo task scaling, small-screen cameras, and whole-run simulations.

# 11.0.0 — The Last Lantern

- Replace the stickman duel with an original 2D cooperative rail-survival expedition.
- Add configurable one-to-six-seat public/private crews, optional bot fill, host departure, invite codes, and host migration.
- Add a shared driveable train with fuel, hull repairs, boiler fires, onboard transport, and town stops.
- Generate walk-in frontier settlements, supplies, cover, and six region styles along a 7.6 km route.
- Add revolver/repeater/coach-gun combat, finite ammo/reloads, money, merchants, healing, downed players, and revives.
- Add twelve random encounter types, four regular enemy types, and two bosses with four patterns each.
- Add synchronized simulation-pausing cinematics, lantern/night lighting, storm/dust effects, original illustrated sprites, and synthesized audio.
- Add bot pathfinding/scavenging/combat/support, remappable controls, touch controls, and complete expedition win/loss/retry flow.

# 10.1.0 — Duel Edition

- Replace the knockout race with last-standing elimination rounds and first-to-five matches.
- Add authoritative spring-driven weapon/body angles, swept blade contact damage, and weapon clashes.
- Add connected Verlet limbs during play and whole-body ragdoll knockouts.
- Add slower heavy weapons, axe and flail, chosen starting weapons, and classic movement-based aim with automatic ranged fire.
- Default to 1v1 Quick Play; offer two/four-fighter custom rooms and overflow matchmaking.
- Replace neon arenas with four bright, outlined landscapes, including slippery ice.

# 10.0.0 — Stickshift

- Replace Camouflage Hunt with an original 2D online stickman arena fighter.
- Add six melee/ranged weapons, directional blocks, double jumps, energy-based dashes, knockback, and bouncing knockout effects.
- Add four rotating arena layouts, weapon pickups, seven-KO matches, and automatic respawns.
- Add public/private four-seat rooms, shared quick play, bot fill, room browsing, and join codes.
- Add independent mouse aim, touch controls, saved colors/names, remappable keys, and synthesized sound effects.
- Use lightweight Canvas rendering with a 60 Hz authoritative server and 30 Hz snapshots.

# 9.3.0 — Reference models, in-world painting and indoor maps

- Recreated the supplied rounded humanoid and colorful shotgun references as local Blender models. The character has paint UVs and idle/walk/run animations; the shotgun has an animated pump, corrected first-person scale and grip targets.
- Replaced the painting dialog with direct in-world body painting, a compact HSV color wheel, RGB/hex controls, environment eyedropper, mirror, fill and undo. Right-drag or drag the background to turn; wheel zooms. The character remains in the actual map while editing.
- Added furnished Townhouse and Restoration Workshop layouts with windows, connected rooms, wood/brick materials, desks, shelves, kitchen, bedroom and work areas. Public matches start on the Townhouse; created lobbies can select a map or rotate maps.
- Rebuilt keybind settings around Movement, Camouflage, Hunter and Spectator controls. Old ability/ultimate/prop-copy/weapon-slot keys are discarded; body rotation is E and shotgun reload is R.
- Fixed bot patrols on furniture-based maps and verified access to every indoor room. Preserved public/private lobbies and painted appearance synchronization.

# 9.2.0 — Camouflage-only gameplay

- Removed scenery copying and its keybind, touch control and proximity prompt. Hiders keep their own paintable bodies and blend into architectural surfaces.
- Replaced the distinct hunter human model with the same paintable body geometry used by hiders, scaled uniformly to 150%. Collision radius, hitboxes, crouching, first-person eye height and shot origin use the same dimensions as the rendered body.
- Updated bot navigation clearance for larger hunters and reduced loose object clutter to leave architectural camouflage routes open.
- Preserved public/private lobbies, in-match painting, decoys, whistles and shotgun-only combat.
- Recorded the supplied Sketchfab shotgun and character links. Their pages and official download endpoints are blocked with HTTP 403; those exact files have not been imported.

# 9.1.0 — Lobbies and body painting

- Added public lobby discovery and private invite-code rooms, waiting rooms, host starts, optional bots, capacity checks, host migration and empty-room cleanup. Rooms simulate and broadcast independently.
- Added freehand body painting with five shapes, color palette, brush sizing, fill, undo, mirror, color picking, live 3D preview and browser saves.
- Added bounded, room-scoped appearance synchronization outside movement snapshots. Painted decoys preserve their owner's shape and design.
- Made hunters shotgun-only using the existing rigged shotgun. Original MECCHA CHAMELEON map/model files were not imported; the existing licensed courtyard remains in use.
- Paused background scene drawing while dialogs are open to keep painting responsive.

# 9.0.0 — Prop Hunt

- Replaced the impostor game with 3D prop hunt: third-person props and first-person hunters, solo or multiplayer.
- Added 100-HP disguises, two decoy clones, manual/automatic directional whistles, form copying, rotation, size adjustment and position locking.
- Restored pistol, rifle, shotgun and sniper models and rigged arms from the gun game. Added damage falloff, magazine tracking, unique reload poses, toggle aim, wall collisions and hit effects.
- Imported and optimized Classic Sponza with 72 PBR texture images, realistic prop models and HDR environment lighting. Added in-game attribution and source license records.
- Matched navigation/collision to the imported courtyard and restricted spawns to reachable areas. Fabric obstructs sight but allows movement and gunfire.
- Added team preference, hiding time, three-minute hunts, spectator cycling, bot fill and context-sensitive mobile controls. Kept account/session compatibility.

# 8.0.0 — Lights Out

- Replaced the 2D modes with a single first-person 3D impostor game and nine-room facility.
- Restored the gun-game human, rigged arms and pistol. Added holstering and a recoverable dropped sheriff pistol with preserved ammunition.
- Imported the supplied generator, throwable knife and animated demon. Added human-disguise splitting during emergence.
- Added independent mouse look, sprint stamina, crouching, remappable controls, mobile input and low graphics.
- Preserved accounts and password-saving forms; removed class unlocks and old mode selection.
- Added disguised monster bot mingling, fake tasks, isolated-target hunting and witness-driven sheriff behavior.
- Kept long generator tasks with four challenge types, sabotage, disguises and no voting.

# 7.0.0 — Platform Tag classes and hidden-impostor Lights Out

- Removed Battle. Tag now uses side-view platform movement, full 360-degree aim, and no HP or damage eliminations.
- Security Guard is Uncommon; its ultimate places three random traps with a five-second stun.
- Replaced Courier with Epic Mimic: one copied normal ability per outgoing tag, plus three stored stolen ultimate casts without cooldown.
- Added Legendary Chronomancer with Time Anchor and Time Fracture. Courier account unlocks migrate to Mimic.
- Kept random Tag pickups on Q; class ability uses Space/click and ultimate uses F.
- Expanded Lights Out to a 3600 × 2400, nine-room facility with a disguised impostor, one-shot sheriff, sabotage and name/color disguises. No voting.
- Generator tasks now require twenty successes, with four-second work phases and pressure, sequence, memory and symbol-matching games. Failures lose progress and alert the impostor.
- Hid private roles/evidence from other clients and added explicit current aim to cast packets.
- Added bounded graceful SIGTERM/SIGINT shutdown handling.
