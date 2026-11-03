# 14.0.0 — Couch Combat

- Replaced the active horror game with a multiplayer household physics brawler.
- Added four characters with different weight, speed, throw strength, and passives.
- Added public matching, private room codes, bot filling, charged throws, shoves, stamina, jumping/crouching, physical impact damage, breakable props, debris, and articulated knockout ragdolls.
- Added kitchen, garage and backyard rooms with marked trap stations and slippery floor effects.
- Added two-minute rounds, respawning knockouts, and Mom’s Home elimination with suspicion, cover, pursuit, and a shrinking safe area.
- Added a three-room solo run, three appliance enemies, run upgrades, and a three-phase fridge boss.
- Added a live 3D menu, local fonts, keyboard/mouse rebinding, first/third-person cameras, touch controls, low graphics and synthesized effects.
- This first playable build uses stylised procedural assets and destructible movable props; structural surfaces remain stable.

# 13.1.0 — Facility expansion and motion

- Replaced the flashlight viewmodel with the supplied Nouri Mohamed forearm and an authored grip. Added the supplied 3Dexter flashlight, radios, key, padlock, and decorative knife with embedded textures.
- Baked ten survivor and eleven creature animation clips in Blender, including IK locomotion, wounded movement, three claw swings, interactions, and ability casts.
- Expanded the facility to 72 × 64 metres with ten rooms, connected outer routes, more lockers, and relocated objectives.
- Reworked lighting with warm/cool fixtures, nearby dynamic lights, emergency guides, and a brightness setting.
- Extended rounds to ten minutes, containment to twenty seconds, and bleed-out to seventy-five seconds. Claws have a dodgeable windup and require four hits to down a healthy survivor.
- Added a stamina-limited listening pulse and local blackout with cooldowns and survivor counterplay.
- Added saved keyboard/mouse remapping, shared-rig flashlight inspection, and touch ability buttons. Camera movement remains free of walking bob.

# 13.0.0 — Returned

- Replaced prop hunt with one creature versus four survivors in an authored dark research facility.
- Added player/bot creature roles, borrowed survivor appearances, claw combat, downing, reviving, and escaping through a powered exit.
- Added survivor flashlights, stamina sprinting, crouching, and three power-cell objectives.
- Added supplied lockers, server-controlled heartbeat inspections, failed/unlucky pull-outs, and adaptation to locker use, flashlight repels, and running.
- Integrated the supplied survivor, locker, flashlight, and Monster_001 FBX. Authored six motion clips for the creature's previously unanimated rig.
- Added directional light beams, local ambience/footsteps/heartbeat audio, touch controls, and viewer-specific hidden/disguised states.
- The oversized Blender, texture, and alternate FleshMutant archives could not transfer; the active creature uses a temporary material.

# 12.1.0 — Hunter ready room and full lobbies

- Integrated the uploaded hunter models into a 21-option armory, plus missile, weapon cases, and truck. Repeated source files are recorded by hash without duplicate imports.
- Added a sealed ready room for hiding time, safe deployment, and server-side withholding of live hider positions.
- Filled empty seats with bots, randomized hunter draws across occupied seats, and enabled bot takeover/replacement on disconnect/join.
- Added a bot hunter that patrols routes and inspects visible movement/scale clues under normal guess limits.
- Increased scenery to 128 prop placements or 82 animals, with more stalls, hedges, low cover, and truck collision.
- Added single-target launcher projectiles and explosions; last-shot rockets resolve before a round ends.

# 12.0.0 — Hideout

- Replaced Ironbound with multiplayer prop hunting and Animal Instinct rounds.
- Added rotating hunter roles, hiding time, limited scaling guesses, occluded shots, spectating, results, and fresh seeded maps.
- Added movable/rotatable/resizable disguises, position lock, wandering animal decoys, and solo practice props.
- Restored the user-supplied gun-game survivor, FPS hands, pistol, shotgun, and sniper; corrected legacy FBX opacity.
- Added a credit/unlock armory, signed browser progression saves, first/third-person hunter cameras, toggle aiming, and touch controls.
- Integrated 17 animal choices from the user's Farm Animal Pack and Animated Animal Pack, with original rigs, movement/idle animations, natural decoy pauses, and species-sized hitboxes. Duplicate cow/horse entries are replaced by the animated versions.
- New object/environment models remain temporary until the user provides replacements. The oversized Animals.undefined archive could not be transferred (32 MiB limit).

# 11.0.0 — Ironbound

- Replaced the possession sandbox with desktop medieval army combat: 16 soldiers per side, with human players replacing computer soldiers.
- Added longsword/shield, greatsword, and axe loadouts with charged attacks, swept blade contact, blocks, parries, guard breaks, and stamina.
- Added fireball, lightning, force push, articulated knockdowns, recovery, physical grabs and throws.
- Imported licensed animated KayKit knights and castle assets; retained Quaternius Poly Pizza weapon sources and exact credits.
- Added Castle Approach, army pathing/engagement, scoring, five-minute rounds, safe six-second respawns, and teammate spectating.
- Added full-body first-person hand posing, team capes, magic/impact effects, low graphics, and touch combat controls.
- Preserved a steady camera without walking bob, shake, or sprint FOV changes.

# 10.0.0 — Borrowed Body

- Replaced the asymmetric horror game with a multiplayer possession sandbox.
- Imported 23 verified CC0 Poly Pizza models and three non-human appearances.
- Added authoritative cannon-es rigid bodies, jointed ragdolls, physical grabbing, friend throwing, and object-specific abilities.
- Added three randomized playground settings, 80-second object waves, and synchronized four-minute map rotation.
- Added bloom, soft shadows, pooled particles, possession/launch bursts, shockwave rings, and a low-graphics option.
- Removed walking camera bob, impact shake, body roll, and sprint FOV kick; filtered small physics contact corrections.
- Added public/private rooms, copyable room codes, touch controls, text chat, and an unread count.

# 9.1.0 — Survivor restoration and generator skill checks

- Restored the original gun-game HumanTemplate survivor with distinct class clothing and retargeted movement clips.
- Replaced first-person full-body rendering with the separate, finger-rigged J-Toastie Poly Pizza arm model from the user upload.
- Press E once to start/stop repairs; movement and damage interrupt repairs. Space or touch completes timed calibration checks.
- Failed/missed checks lose progress, pause repairs, and alert the killer at the generator for eight seconds. Killer bots investigate the noise.
- Rebuilt map approach routes and added collision-backed furnished workrooms, ceilings, lights, lockers, desks, chairs, consoles, keyboard keys, cabling, paths, and perimeter walls.
- Added source hashes and an offline importer for the original user-supplied character rigs.

# 9.0.0 — Blackout: physical killers

- Replaced the shadow creature and mall with a physical killer survival game.
- Added Foreman and Drifter killer kits; Scout, Medic, and Mechanic survivor kits.
- Imported licensed Kenney/Quaternius character rigs, authored animations, weapons, and environment assets; published source credits and checksums.
- Rebuilt the maps as Pinewatch Camp and Ironworks, with multiple routes, indoor objectives, cover, pallets, and vaults.
- Added rescue countdown, generator time reductions, final-survivor chase, and map rotation.
- Default third-person camera, shared animated first-person body, character previews, outfit tints, and role-specific ability UI.
- Retained friend room codes and bot backfill; removed the old procedural hand and monster visuals.

# Changelog

## 8.0.0 — Blackout: The Shade

- Added one shadow creature versus four survivors in a mall with repair tasks, dark routes and low-shutter shortcuts.
- Added Shadow Travel, Curse of Blinding, Lights Out, shadow-to-shadow warping, proximity light flicker and claw combat.
- Added the uploaded gun-game survivor model, animated movement, first-person hands, sprint stamina, exhaustion and crouching.
- Added authoritative shared tasks, survivor/monster victories, rounds, teammate spectating, role selection, friend rooms and bot backfill.
- Added monster sight/hearing and search memory, survivor task/escape behavior, audio cues, graphics controls and touch controls.
- Added tests for original model provenance, light rules, visibility privacy, powers, combat, stamina, tasks, sensing and multiplayer role ownership.
