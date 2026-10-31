# Wizard Riot — Rune Duels

Two anchored platforms, 38 metres apart. Draw a rune with a mouse or finger and release to cast it. There is no selected spell: the browser and server independently recognize the drawn shape. Every round draws five cards from your owned pile: Shield, an affordable attack, and three other spells, including a cinematic move when you own one. Exact unavailable runes stay unavailable; rough sketches resolve against your current hand. Cards and the spellbook are references.

A human opponent replaces the bot, and the bot returns after a disconnect. Invite codes join friends to the same isolated duel. Matches are first to three 90-second round wins.

## Controls

- Drag/release: draw and automatically cast. Every spell uses one continuous stroke and casts on release.
- V or Settings: first/third person. Both are available on touch through Settings.
- B or Spellbook: all 25 patterns, costs, difficulty and mechanics.
- Tap a spell card or 1–5: optional reference guide; it never selects a spell for casting.
- Hold right mouse or use Look Around: rotate the camera.
- Settings: persistent drawing color, cosmetic wand choice, camera preference and cinematic toggle.
- Meteor, Singularity, Phoenix, Dragon, Stone Sentinel, Storm Cloud and Conjure Launcher have cinematic camera moves. Skip exits immediately; simulation and drawing continue.

## Spells

Every spell uses one continuous stroke and automatically casts when released. Overlapping and retracing within that stroke are allowed. Rough and incomplete silhouettes are accepted with broad rotation, proportion and wobble tolerance. Recognition chooses the closest available card without requiring a precise trace. Escape clears unfinished ink.

| Spell            | Difficulty | Rune             | Line limit | Effect                                                        |
| ---------------- | ---------- | ---------------- | ---------- | ------------------------------------------------------------- |
| Freeze           | ◆          | Zigzag           | 1          | Freeze a rival and interrupt their drawing.                   |
| Fireball         | ◆          | Circle           | 1          | Launch a fireball. Can be reflected by shields.               |
| Shield           | ◆          | Triangle         | 1          | A four-second ward that reflects incoming spells.             |
| Illusion         | ◆◆         | Infinity         | 1          | Summon three decoys that absorb incoming spells.              |
| Summon Dragon    | ◆◆◆◆       | Crown            | 1          | Summon a dragon that attacks for twelve seconds.              |
| Arc Spark        | ◆          | Arc              | 1          | A quick homing spark.                                         |
| Ice Lance        | ◆◆         | Spear            | 1          | Break an active shield with a piercing lance.                 |
| Thunderbolt      | ◆◆         | Bolt             | 1          | Mark the enemy platform. Lightning strikes after 2.5 seconds. |
| Meteor           | ◆◆◆◆◆      | Comet seal       | 1          | Call down a meteor after a 4.5-second warning.                |
| Tempest          | ◆◆◆        | Spiral           | 1          | A vortex damages your rival and slows their outgoing spells.  |
| Bramble          | ◆◆         | S curve          | 1          | Roots briefly interrupt casting and drain enemy mana.         |
| Mend             | ◆◆         | Cross            | 1          | Restore 28 health over four seconds. Poison prevents healing. |
| Prism            | ◆◆◆        | Split diamond    | 1          | Absorb the next incoming spell and recover 25 mana.           |
| Phase            | ◆◆         | Rift             | 1          | Become untouchable for two seconds. Clear freeze and poison.  |
| Seal             | ◆◆◆        | Sealed hourglass | 1          | On hit, prevent enemy casting for three seconds.              |
| Venom            | ◆◆         | Teardrop         | 1          | Poison your rival for five ticks and prevent healing.         |
| Siphon           | ◆◆◆        | Heart            | 1          | Deal 18 damage and restore 14 health on contact.              |
| Singularity      | ◆◆◆◆◆      | Singularity seal | 1          | A gravity well absorbs enemy projectiles, then collapses.     |
| Phoenix          | ◆◆◆◆◆      | Phoenix sigil    | 1          | For eight seconds, a lethal hit revives you with 25 health.   |
| Stone Sentinel   | ◆◆◆◆       | Citadel          | 1          | Summon a guardian that hurls four boulders.                   |
| Shackle          | ◆◆◆        | Three links      | 1          | A binding chain adds two seconds to enemy cooldowns.          |
| Storm Cloud      | ◆◆◆◆       | Storm seal       | 1          | A marked storm delivers four lightning strikes.               |
| Conjure Pistol   | ◆◆         | Pistol           | 1          | Summon a pistol and fire three visible enchanted bullets.     |
| Conjure Shotgun  | ◆◆◆        | Twin barrel      | 1          | Summon a shotgun. Eight pellets converge across the gap.      |
| Conjure Launcher | ◆◆◆◆       | Rocket seal      | 1          | Summon a launcher and fire a large explosive rocket.          |

## Environments

- Astral Ruins: suspended temples, arches, clouds and waterfalls.
- Ember Caldera: basalt, lava, vents and a crater.
- Moonlit Glade: a forest lake, mushrooms and interlacing branches.
- Frostveil: a glacier sanctuary, crystals and moving aurora curtains.
- Sunken Kingdom: sand dunes, colonnaded temples and an eclipse.

Scenery stays out of the central flight corridor. A normal fireball takes roughly twelve seconds to cross it; even gun bullets have travel time. Delayed spells show platform markers and HUD warnings. Shield, Phase and Prism provide different counters.

## Models

- Wizardus Maximus by madtrollstudio: original skinned player model and palette.
- Black Dragon by 3DHaupt: supplied rig, two texture atlases and original flight animation. The author's readme is retained under assets/source/dragon.
- Quaternius pistol and shotgun, and CreativeTrio bazooka: actual supplied models from the earlier shooter, reused as temporary magical gun summons.

Source files stay under assets/source and are not publicly served. Run node scripts/import-wizard.mjs, node scripts/import-dragon.mjs or node scripts/import-guns.mjs to rebuild runtime assets. The dragon import step needs ImageMagick convert; the running server does not.

## Run and validate

Node 22.13+; npm ci, then npm start. PORT defaults to 3000. npm test covers automatic recognition, all new combat mechanics, reflected travel, randomized spell sets, model integrity, multiplayer isolation and malformed messages. /health returns version and room counts. Railway uses npm start and /health.

The server simulates at 60 Hz and sends room-specific state at 20 Hz. Position, health, spell costs, recognition, timers and damage are authoritative. Recognition requests are throttled separately from drawing previews. Effects cap at 600 particles and 24 short-lived emitters; Low trims particles to 150 and disables shadows. Shared render geometry, adaptive resolution, indexed models, gzip assets and one render pass limit cost.

## Wand cosmetics (4.4)

Settings includes all 20 uploaded options plus No wand, with a live model preview and author credit. Your choice is saved locally, synchronized to the opponent, and retained across round resets. It appears in both first and third person, and attaches to the animated hand. Cosmetics do not change damage, mana, projectile speed, cooldowns or hitboxes.

| Cosmetic     | Artist             |
| ------------ | ------------------ |
| Staff V      | Zsky               |
| Wooden Staff | Quaternius         |
| Arcane Wand  | khiem012156        |
| Star Wand    | Jaxon Minard       |
| Classic Wand | Poly by Google     |
| Wooden Wand  | Garrett LeFever    |
| Magick Wand  | Jakob Hippe        |
| Staff IV     | Zsky               |
| Oak Wand     | Julien Savoie      |
| Carved Wand  | Richard McLaughlin |
| Dice Wand    | Jakob Hippe        |
| Staff II     | Zsky               |
| Honey Wand   | Poly by Google     |
| Sci-Fi Wand  | Qubzy              |
| Staff III    | Zsky               |
| Arcane Staff | khiem012156        |
| Wooden Torch | Quaternius         |
| Crystal Wand | khiem012156        |
| Paintbrush   | Poly by Google     |
| Shovel       | Quaternius         |

Original OBJ/MTL/FBX files and source mapping are retained under assets/source/wands. Rebuild with node scripts/import-wands.mjs (ImageMagick convert is needed for resizing embedded textures). Runtime assets are indexed, compressed and loaded on demand. Grip origins and model orientations are normalized.

The confirmed player facing remains unchanged. A normal fireball now travels at 3 m/s and takes about twelve seconds to reach the other platform. Enchanted bullets travel at 6–7 m/s; heavy rockets travel at 2.5 m/s. Lightning warns for 2.5 seconds and Meteor for 4.5 seconds. Shared field schedules keep warnings, falling models and actual damage aligned. Projectile lifetimes allow reflected spells to return across the wider gap.

## Cards, saves and random maps (4.5)

Every arena and each following round uses a random map; adjacent rounds use different maps. There is no map selector.

The Card Shop starts each anonymous player with 300 virtual coins and seven starter cards. Round wins award 90 coins, losses 45, and draws 60. Additional cards cost 150–650 coins by difficulty and enter future randomized hands. Duplicate purchases and insufficient funds do not charge coins. Bots use the human opponent's available pool. Current hands do not change mid-round after a purchase.

A long-lived HttpOnly browser cookie identifies the save; the wallet and owned cards are stored on the server. Production writes profiles.json under DATA_DIR, then RAILWAY_VOLUME_MOUNT_PATH if Railway supplies it (default ./data). **Railway needs a persistent volume to retain progression across deployments.** Its standard mount-path variable is detected automatically; alternatively mount it at /data and set DATA_DIR=/data. Do not expose this directory or commit its contents. Profiles are written through an atomic temporary-file rename. Tests use isolated temporary or in-memory stores.

Recognition smooths dense hand wobble, tolerates gaps, scale and modest rotation, and compares actual ink without connecting pen lifts. Harder multi-line patterns accept different stroke order and direction. Simple spells retain their one-line limit. Invalid, ambiguous and over-budget patterns do not spend mana. There is no Cast button or Enter shortcut. Clear or Escape discards a pending rune.

## Major spell sequences (4.6)

Bramble now uses an ordinary S curve; Siphon uses a plain closed heart without the old inner stem or retracing. Both accept uneven natural sketches in either direction. Existing owned cards keep their IDs and stats.

Meteor, Singularity and Phoenix have multi-stage cinematic cameras, world effects and low-frequency sound cues. Meteor follows the comet through impact and expanding shockwaves. Singularity opens a sky rift with an accretion disk, orbiting debris, a consumed planet and a collapse. Phoenix forms large golden wings and a pillar of light, with another sequence on actual revival. These visuals are synchronized from authoritative field timestamps; they do not pause simulation or change damage. Opponents see the shared world effects and keep their camera control.

Skip or Escape ends the local camera sequence and its sound. Settings can disable cinematic cameras. New visitors with reduced-motion preferences default to cameras off. Low reduces cinematic shards to 64 per effect; High uses 240, with at most three active sequences. Effects dispose their meshes, materials, instance buffers and audio nodes when finished. The ordinary particle budget remains separate.

## Accounts

Sign in is optional. Sign in and Create account are separate actions; a failed password never registers or replaces an account. Usernames ignore case and surrounding spaces; passwords remain exact. Browser password managers are supported, and HttpOnly sessions last 90 days with renewal. The verified Bryan account owns every spell; a guest display name does not grant ownership.

Accounts reuse the legacy `arena.sqlite` database, including its existing password hashes and sessions. Account-to-profile links are stored there; card ownership remains in `profiles.json`. Keep both files on the same persistent Railway volume (`DATA_DIR=/data` when mounted at `/data`). This preserves accounts through deployments; code cannot recover a database already deleted by an ephemeral deployment.

Cinematic cameras default on in version 4.8.0, including Low graphics. Settings can disable them; that explicit preference persists. Reduced-motion mode removes camera shake. Opponents keep control of their own camera while seeing the shared world effects.
