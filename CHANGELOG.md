# Changelog

## 3.6.0

- Added a CS2-inspired main menu with a 3D character showcase, warm environment, top navigation, account/server panel and separate Play setup.
- Connected Inventory, Skin Crates, Settings and Sign In to their existing screens.
- Moved practice behind an explicit Practice Range action and added a Main Menu return button. Match joining and returning to the menu preserve the training lobby and existing mode/map voting.
- Kept focus loss from reopening the menu and limited the showcase to 30 frames per second with the existing single-pass renderer. Added responsive phone layouts.

## 3.5.2

- Moved the viewmodel fill light onto the camera so hiding a gun for scoped aiming no longer changes the scene light count or triggers first-scope lighting shader variants. Spectator viewmodels no longer introduce their own lights.
- Restored RPG-26/bazooka as the fifth active gun, including randomized spawns, bots, Gunsmith, launcher reload and Storm Salvo. Training selection defaults to 5. Other removed guns and grenades remain unavailable.
- Restored the RPG-only Creative Bazooka Epic model skin at its existing 1% crate chance, with Gunsmith equip and saved ownership.
- Widened the launcher scope aperture, removed its glass disk, added a fine center dot and unlabeled hold marks, and hid the inventory strip while scoped. Both launcher appearances use the same clear 2.5× view.
- Fixed the training inventory to lay out all five guns in one row. Added launcher scope geometry, server explosion and skin ownership/equip checks; browser checks confirm no new shader programs on first sniper zoom.

## 3.5.1

- Restricted active weapons to pistol, AKM, sniper and shotgun across player equipment, bot rolls, Gunsmith, crates and server validation. Removed the frag slot and grenade/unused gun model downloads; archived assets and older account inventory remain stored.
- Replaced the expensive effects renderer with one forward scene pass in both graphics settings. Removed screen-space reflections, normals/occlusion passes and per-material cloud-shadow shaders; capped base pixel ratio at 1, reduced sun shadows to 1024 and refreshed them at 10 Hz. Resolution adapts after sustained slow frames.
- Added separate Sign In / Create Account tabs, sign-in-first opening, trimmed login usernames and appropriate password autocomplete/validation for each form. Prevented a delayed initial session lookup from overwriting a completed sign-in.
- Replaced elaborate inspections with restrained side checks, keeping support hands on their grips.
- Added browser checks for account registration, direct login, logout, reload persistence, active gun restrictions and single-pass scoped rendering.

## 3.5.0

- Magnified scopes use a sharp forward render, skipping the normals prepass and screen-space ray marching while scoped. High graphics keeps its normal effects outside magnified sights.
- Added Dustline as the default match map: an original desert two-site arena with long doors, mid doors, short, covered B tunnels, site cover, stone portals, shutters, paving and a town skyline.
- Bomb now plays a persistent first-to-four series on one map; votes select the next match after the series. Fixed Bomb mode votes, added a final three-second get-ready countdown and made Secure end at 150 objective points rather than the TDM kill limit.
- Replaced repeating camouflage artwork with named weapon skins, designed receiver panels, dark grip/sight materials and rarity-based cosmetic bodywork. Existing unlocks carry over; equip remains in Gunsmith.
- Added individual inspect choreography and reload timing/hand paths for all firearms, press/bolt checks, corrected per-weapon wrists and trigger-hand positions, retained source mesh offsets and attached reload props to solved wrists.
- Gave every weapon a distinct ultimate kind, including the grenade cluster fan and reflective pistol shield. Added bounded layered effect emitters, sparks, flares, energy rings and distinct effect motifs, with reduced particles on Low.
- Kept ultimate effects in their originating map and aligned gravity/orbital target visuals with the actual server targets.

## 3.4.1

- Rebuilt bot navigation with one-meter routes, player clearance on every segment, safe starting connections and immediate replanning for blocked routes or changed goals.
- Made planted-bomb defusing, bomb carrying and dropped-bomb recovery take priority over stopping to fight a nearby enemy.
- Stopped bots firing while planting or defusing and removed steering drift caused by mismatched movement and aiming angles.
- Added movement simulations covering both teams and both bomb sites on every combat map, full defuses under enemy presence and recovery beside thin walls.

## 3.4.0

- Fixed stretched first-person arms with consistent hand scale, fixed limb lengths and closer weapon holds.
- Fixed training NPCs being hidden by match/lobby filtering.
- Moved skin preview and equipment into Gunsmith; added a skippable crate reel that reveals the server-selected weapon-specific reward.
- Added walk-through warehouse and arcade interiors, factory cross-lane passages, objective signs, minimap callouts and map vote previews.
- Clarified next-match voting and current-match joining.

## 3.3.0

- Made the training range the playable lobby: practice weapons and fight its range bot independently of live matches, join from the range, or explicitly spectate a match.
- Scoped camo unlocks, duplicate refunds and equipped finishes to individual weapons, with weapon selection in crates and a one-time migration of older universal camos to the pistol; the Epic bazooka remains RPG-only.
- Removed flashbangs, combat knives and axes from the active catalog, controls and inventory.
- Imported the supplied C4 and CreativeTrio grenade, replaced the shotgun with the FPS pack Mossberg 590A1, and added its pump motion, equipment cases, ammunition and truck cover.
- Reworked long-weapon holds, support-hand positions, sight alignment, open-ended scope housings and magnification; added the RPG factory 2.5× ballistic sight and staged rocket reload.
- Changed aiming to toggle and added sprint-crouch sliding with shared movement prediction.
- Added synchronized per-map daytime weather, favoring sunny conditions, with cloud/rain or dust variations and no rain effects in Low graphics.
- Added more full-height corners, cover and props to all combat maps, reachable objective anchors and navigation around blocked destination cells.
- Slightly reduced bot damage/accuracy and increased reaction time.
- Reorganized the combat HUD, four-slot equipment strip, abilities, radio controls and scope overlay.

## 3.2.0

- Added saved High/Low graphics quality to Settings, with immediate switching and no reload.
- Added screen-space ray-traced reflections using camera depth and normal buffers, depth-based ambient occlusion, HDR highlight bloom, edge smoothing and atmospheric haze.
- Added a procedural sky with animated layered clouds, sun glow and drifting cloud shadows on physical materials.
- Improved sun/hemisphere/environment lighting and stabilized soft shadows across the combat arena.
- Low bypasses the extra rendering passes, disables shadows/clouds/cloud shadows and releases their render targets, with a lower pixel-ratio cap.
- Kept HUD text outside the postprocessing pipeline.

## 3.1.0

- Fixed cumulative pistol slide offsets and top-surface depth flicker while firing.
- Replaced full-armory combat selection with three distinct random firearms on every spawn, enforced by the server and shown in the inventory HUD.
- Added automatic empty-magazine reloads, a combat knife, breaching axe, frag grenades and flashbangs with first-person models and attack/throw motion.
- Applied saved Gunsmith builds to matching spawn weapons; moved editing to the lobby and rebuilt the workbench around the supplied attachment-card layout.
- Added Freight Terminal, Old Quarter and Ironworks with shared collision/cover geometry, distinct routes, objective sites, map voting and batched environmental detail.
- Preserved the existing range as a separate Training Range map.
- Added four-versus-four bot backfill, navigation, reaction delays, varied weapons and Bomb objective behavior; real players replace bots.
- Added Bomb mode: carrier/drop/pickup, three-second planting, five-second defusing, forty-second fuse, elimination and no respawns until the next round.
- Added opt-in team voice with microphone controls, push-to-talk, WebRTC signaling, a tested server audio fallback and optional TURN support.
- Added team quick commands on H then 1–6, with cooldowns and rebindable controls.
- Removed the click-to-resume overlay after focus or pointer-lock loss.
- Granted the Bryan account unlimited cosmetic crate credits.

## 3.0.0

- Added eighteen distinct reload sequences with held magazines, shells, rockets and speedloaders, keeping shoulders anchored.
- Added a unique server-validated ultimate for every weapon, a shared charge meter and rebindable G activation.
- Added two-minute Team Deathmatch and Secure rounds, balanced teams, a 50-team-kill limit, mode voting and results.
- Added lobby spectating across both teams, through-cover outlines, target switching and first/third-person cameras.
- Added a deliberate 20-kill nuke, uploaded missile, warning countdown, arena destruction and next-round restoration.
- Added optional accounts with password-manager fields, hashed passwords and persistent renewable sessions.
- Added earned-credit cosmetic crates, published odds, duplicate refunds, persistent inventory and equip controls.
- Imported the supplied CreativeTrio Bazooka as an Epic RPG skin, alongside procedural camouflages and emissive finishes.
- Kept guest combat access and the existing Gunsmith, keybinds and practice range.

## 2.4.0

- Fixed pistol slide travel being applied in world units; the slide stays opaque and seated during firing.
- Added fourteen distinct supplied firearms with embedded textures, including one deduplicated RPG-26, bringing the armory to eighteen guns.
- Added RPG projectile explosions with direct/splash damage and cover checks.
- Rebuilt Gunsmith as a full-screen weapon workbench with category filtering, rotatable previews, nine attachment categories, a five-attachment cap, stats and Equip.
- Added weapon-specific inspect paths and anchored shoulder-to-wrist arm solving.
- Added visible bot walking, aiming, firing, reload and death motion, plus a different random gun after each defeat.
- Added wheel/X/Z armory cycling and RPG on 5; all controls remain rebindable.
- Normalized imported muzzle/grip axes, batched material draws, instantiated weapon rigs lazily and reduced per-snapshot attachment data.

## 2.3.0

- Replaced the pistol full-arm firing gesture with a short slide cycle and restrained recoil, preserving the idle grip and continuous idle animation.
- Imported the supplied Quaternius sniper and shotgun models, with weapon slots 3 and 4.
- Added high-damage scoped sniper fire and eight-pellet shotgun fire with range falloff and pump motion.
- Added Gunsmith on B: five attachment slots per weapon, live model changes, stat trade-offs, saved builds and reset.
- Added optics, suppressors/compensators, barrels, magazines and grips with gameplay effects.
- Validated loadouts on the server and preserved ammo, fire cooldown and reload invariants during attachment changes.
- Preserved existing custom keybinds when new actions are added.

## 2.2.0

- Added saved primary and alternate keybinds for every action, including fire, aim and weapon slots; keyboard and five mouse buttons are supported.
- Added conflict swapping, clear/cancel capture, reset defaults and matching control hints.
- Imported all four supplied J-Toastie FBX assets and preserved their skeletons and animation clips.
- Added the animated AKM as a thirty-round automatic weapon on slot 2, with independent ammo and reload state.
- Replaced the first-person pistol and arms with the supplied animated weapon rig and standalone arm mesh.
- Replaced player and bot bodies with the uploaded animated character.
- Added compressed local model delivery and updated weapon HUD silhouettes.

## 2.1.0

- Imported the supplied Quaternius pistol FBX for first-person, player and bot models.
- Added a twelve-round pistol magazine, moving slide and magazine reload.
- Rebuilt hands with rounded palms, curved fingers, glove seams and connected forearms.
- Dimmed the baseplate environment and added lit practice lanes.
- Added three damageable practice dummies with hit feedback, knockdown and automatic reset.
- Added a marked live-fire area with a strafing pistol bot, reaction delay, imperfect aim, reloads and automatic reset after defeat.
- Restricted bot engagement and damage to players inside the area; shared cover blocks movement and bullets.

## 2.0.0

Restarted the game as a minimal multiplayer shooter.

- Replaced all previous gameplay and menus with a plain baseplate and direct entry.
- Removed accounts, friends, voice/chat, maps, modes, bots, abilities, skins, crates and inventory.
- Added a static health, revolver silhouette and ammunition HUD based on the supplied reference.
- Built a new procedural revolver and gloved hands with recoil, aiming, inspect, cylinder and reload motion.
- Added visible bullets, positional weapon audio, hit feedback, authoritative damage and automatic respawns.
- Added shared fixed-step movement with client prediction and server reconciliation.
- Preserved the uploaded `.binz` as source material; the exact model cannot be imported without a recognized-format export.
