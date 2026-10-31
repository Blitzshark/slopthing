# Changelog

## 4.9.0 — Shared Spell Sequences

- Corrected the uploaded dragon mesh facing while retaining its gameplay aim and flight animation.
- The server now publishes cinematic identity, caster side and exact start/end times to both duel clients. Cinematics are mandatory, with no Skip, Escape dismissal or settings opt-out.
- Both players stop drawing/casting during sequences. Existing projectiles retain position and lifetime; unrelated queued volleys, summons and field timers wait while the featured spell runs.
- Round clocks pause during sequences, and a cinematic knockout finishes the round after the full sequence.
- Added authoritative pause/resume, cast-lock and round-ending tests plus a two-client browser check.

## 4.8.0 — Forgiving Casting & Cinematic Moves

- Rough and incomplete one-stroke silhouettes resolve to the closest card in the current hand, with much wider thresholds and no ambiguous-match rejection. Clear unavailable runes remain unavailable.
- Drawing failures now show their reason rather than silently clearing.
- Added Dragon, Stone Sentinel, Storm Cloud and Conjure Launcher camera moves alongside Meteor, Singularity and Phoenix.
- Random hands include a cinematic card when the owned pile has one; cinematic moves are labeled on cards and in the spellbook.
- Re-enabled cinematics by default for this update, retaining Skip, Escape and a persistent opt-out. Reduced-motion mode suppresses camera shake.

## 4.7.1 — One Stroke

- Every spell now requires one continuous stroke and casts on release. Lifting and drawing again starts a fresh rune.
- Kept forgiving recognition, crossing and retracing within a single stroke.

## 4.7.0 — Accounts & Overlapping Runes

- Removed the floating casting status and Clear box; Escape still clears ink.
- Allow overlapping and retraced ink without charging extra distinct lines. Complex sigils accept wider rotation and proportion variation.
- Added optional sign-in with separate account creation, password-manager fields, persistent sessions and clear errors. Existing account hashes and sessions remain compatible.
- Linked spell ownership to signed-in accounts and unlocked all spells for the authenticated Bryan account.
- Added account persistence, duplicate registration, ownership isolation and overlapping-rune regression checks.

## 4.6.0 — Simple Runes & Major Spell Cinematics

- Replaced Bramble's retraced branch with a simple S and Siphon's stemmed heart with an ordinary closed heart.
- Added multi-stage Meteor, Singularity and Phoenix camera sequences that cover the major impacts, plus Phoenix revival.
- Added synchronized sky rifts, a molten comet and flame trail, accretion disk, consumed planet, bounded debris, golden wings, light pillars and expanding shockwaves.
- Added restrained rising/bass cues, Skip and Escape, settings control and a reduced-motion default for new visitors. Combat timers and damage remain unchanged.
- Added independent hand-sketch recognition checks, camera checks, effect cap/disposal tests and desktop/touch rendering validation.

## 4.5.0 — Card Piles & Forgiving Runes

- Preserved the player facing after user confirmation.
- Made arena selection random on entry and between rounds, with no adjacent map repeats or manual map selection.
- Slowed projectiles again and extended their lifetime for reflected travel.
- Added a virtual-coin card shop, starter collection, authoritative purchases and round rewards, and server-side saved ownership. Purchased cards join future randomized hands.
- Added wobble smoothing and forgiving ink matching. Harder spells support limited, reordered separate lines; simple spells remain single-stroke. Runes cast automatically without a Cast button or Enter.
- Displayed line budgets and added validation for malformed, ambiguous, unavailable and over-budget drawings.
- Added persistence, purchase, reward, map, recognition, line-budget and browser checks.

## 4.4.0 — Wands & Slower Duels

- Corrected the wizard mesh facing independently of gameplay yaw, including both player sides, previews and illusion copies.
- Slowed magical projectiles, gun bullets and rockets, reduced basic fireball firing pace, and extended projectile lifetimes for long reflected travel.
- Lengthened major attack warnings and shared field timing between server damage and client visuals.
- Imported all twenty supplied wand, staff, torch, brush and shovel cosmetics. Added persistent selection, a live preview, author credits and multiplayer appearance synchronization.
- Attached cosmetics to animated hands in both camera modes without changing combat values or collision.
- Corrected source opacity, material indices, tilted axes and grip direction; preserved original source files and textures.
- Restored wheel scrolling inside the settings and spellbook dialogs.
- Added model, pacing, cosmetic-only combat and multiplayer preference checks.

## 4.3.0 — Rune Arsenal

- Removed spell preselection. Mouse/touch drawings identify the spell automatically, with server-side recognition, ambiguous/unavailable shape rejection and request throttling.
- Added 20 spells (25 total), graded incantations and a full spellbook. Each round rolls five spells including a reactive shield and affordable attack.
- Added distinct damage/status/counter mechanics, delayed attacks, healing, summons, poison, phase, mana absorption, gravity capture and a one-use Phoenix revival.
- Reused the supplied pistol, shotgun and bazooka as gun spells with visible travelling bullets, bursts and rockets.
- Added first/third-person cameras, persistent drawing color, opponent rune color synchronization and optional skippable cinematic shots for three major spells.
- Separated platforms to 38 metres for reaction time. Added Frostveil and Sunken Kingdom plus ridges, waterfalls, auroras, dunes, eclipse temples and expanded existing surroundings.
- Added projectile silhouettes/trails, persistent spell fields and new bounded spell effects.
- Expanded combat, gesture, multiplayer, model and browser validation.

## 4.2.0 — Dragon & Environments

- Imported the supplied Black Dragon by 3DHaupt with textured skin, independently cloned skeletons and the original flight animation. Indexed geometry reduces the compressed model to 2.2 MB.
- Expanded all three surroundings with ruined arches, drifting cloud layers, basalt formations, a volcanic crater, ancient forest canopies and animated lake water.
- Added projectile ribbons, spell-specific geometric sigils and Fresnel shockwave shells to the existing particle, frost and reflection effects. Effects remain bounded and support Low graphics.
- Replaced joke copy with short interface labels and spell descriptions.

## 4.1.0 — Platform Duels

- Replaced free movement/free-for-all with isolated 1v1 duels on two anchored platforms, bot backfill, human replacement, invite codes and first-to-three round scoring.
- Added three different environments: Astral Ruins, Ember Caldera and Moonlit Glade, with new surroundings and map rotation between matches.
- Made actual mouse/touch rune drawing the casting mechanic. Added separate circle, zigzag, triangle, infinity and crown recognizers, reference guides and authoritative shape checks. Plain clicks and wrong patterns do not cast.
- Imported the user-supplied Wizardus Maximus by madtrollstudio, preserving the mesh, skeleton and palette. Added arm/hat posing, hit reactions and ghost copies of the actual model.
- Added distinct molten fireballs and ember explosions, ice shards and frost bursts, a translucent Fresnel ward with grid and reflection pulses, illusion teleport rings, and dragon summoning circles/flame projectiles.
- Added readable opponent drawing, ward/freeze timers, touch-friendly spell selection, camera look controls and gesture feedback.
- Bounded and verified effect particle/emitter budgets and resource cleanup, with a lighter Low setting.
- Added model integrity, duel isolation, gesture, multiplayer and malformed-message tests, plus desktop and real touch-input browser checks.

## 4.0.0 — Wizard Riot

- Replaced the shooter with a new multiplayer wizard arena and removed its runtime models, weapon systems, accounts, crates and menus.
- Added only Freeze, Fireball, Shield, Illusion and Summon Dragon, with three different random spells on every spawn.
- Built a floating observatory arena with bridges, open gaps, cover pillars, crystal runes, wizard characters, casting hands and animated dragons.
- Added first-person casting, optional right-mouse rune drawing, spell-colored projectiles and bounded particle effects.
- Added energy, cooldowns, freeze recovery, reflected spells, explosive knockback, decoys that fool bots and autonomous dragon companions.
- Added live multiplayer with bot backfill, authoritative combat, predicted movement, knockouts, automatic respawns, scores and three-minute rounds.
- Added a new responsive landing screen, three-slot spell HUD, sound/effects controls and lightweight direct rendering.
- Preserved original uploaded source archives outside the served runtime.
