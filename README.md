# Wizard Riot — Rune Duels

Two anchored platforms, 38 metres apart. Draw a rune with a mouse or finger and release to cast it. There is no selected spell: the browser and server independently recognize the drawn shape. Every round rolls five spells: Shield, an affordable attack, and three other spells. Unavailable runes cannot silently become another spell. Cards and the spellbook are references.

A human opponent replaces the bot, and the bot returns after a disconnect. Invite codes join friends to the same isolated duel. Matches are first to three 90-second round wins.

## Controls

- Drag/release: draw and cast.
- V or Settings: first/third person. Both are available on touch through Settings.
- B or Spellbook: all 25 patterns, costs, difficulty and mechanics.
- Tap a spell card or 1–5: optional reference guide; it never selects a spell for casting.
- Hold right mouse or use Look Around: rotate the camera.
- Settings: persistent drawing color, cosmetic wand choice, camera preference and cinematic toggle.
- Meteor, Singularity and Phoenix have short cinematic camera shots. Skip exits immediately; simulation and drawing continue.

## Spells

Each incantation is a single continuous stroke. Simple attacks and defenses have simple outlines; stronger summons and cinematic spells require more elaborate patterns. The dot marks the starting point; reverse strokes and modest rotation/scale variation also work.

| Spell            | Difficulty | Rune             | Effect                                                        |
| ---------------- | ---------- | ---------------- | ------------------------------------------------------------- |
| Freeze           | ◆          | Zigzag           | Freeze a rival and interrupt their drawing.                   |
| Fireball         | ◆          | Circle           | Launch a fireball. Can be reflected by shields.               |
| Shield           | ◆          | Triangle         | A four-second ward that reflects incoming spells.             |
| Illusion         | ◆◆         | Infinity         | Summon three decoys that absorb incoming spells.              |
| Summon Dragon    | ◆◆◆◆       | Crown            | Summon a dragon that attacks for twelve seconds.              |
| Arc Spark        | ◆          | Arc              | A quick homing spark.                                         |
| Ice Lance        | ◆◆         | Spear            | Break an active shield with a piercing lance.                 |
| Thunderbolt      | ◆◆         | Bolt             | Mark the enemy platform. Lightning strikes after 2.5 seconds. |
| Meteor           | ◆◆◆◆◆      | Comet seal       | Call down a meteor after a 4.5-second warning.                |
| Tempest          | ◆◆◆        | Spiral           | A vortex damages your rival and slows their outgoing spells.  |
| Bramble          | ◆◆         | Branch           | Roots briefly interrupt casting and drain enemy mana.         |
| Mend             | ◆◆         | Cross            | Restore 28 health over four seconds. Poison prevents healing. |
| Prism            | ◆◆◆        | Split diamond    | Absorb the next incoming spell and recover 25 mana.           |
| Phase            | ◆◆         | Portal           | Become untouchable for two seconds. Clear freeze and poison.  |
| Seal             | ◆◆◆        | Sealed hourglass | On hit, prevent enemy casting for three seconds.              |
| Venom            | ◆◆         | Teardrop         | Poison your rival for five ticks and prevent healing.         |
| Siphon           | ◆◆◆        | Heart            | Deal 18 damage and restore 14 health on contact.              |
| Singularity      | ◆◆◆◆◆      | Singularity seal | A gravity well absorbs enemy projectiles, then collapses.     |
| Phoenix          | ◆◆◆◆◆      | Phoenix sigil    | For eight seconds, a lethal hit revives you with 25 health.   |
| Stone Sentinel   | ◆◆◆◆       | Citadel          | Summon a guardian that hurls four boulders.                   |
| Shackle          | ◆◆◆        | Three links      | A binding chain adds two seconds to enemy cooldowns.          |
| Storm Cloud      | ◆◆◆◆       | Storm seal       | A marked storm delivers four lightning strikes.               |
| Conjure Pistol   | ◆◆         | Pistol           | Summon a pistol and fire three visible enchanted bullets.     |
| Conjure Shotgun  | ◆◆◆        | Twin barrel      | Summon a shotgun. Eight pellets converge across the gap.      |
| Conjure Launcher | ◆◆◆◆       | Rocket seal      | Summon a launcher and fire a large explosive rocket.          |

## Environments

- Astral Ruins: suspended temples, arches, clouds and waterfalls.
- Ember Caldera: basalt, lava, vents and a crater.
- Moonlit Glade: a forest lake, mushrooms and interlacing branches.
- Frostveil: a glacier sanctuary, crystals and moving aurora curtains.
- Sunken Kingdom: sand dunes, colonnaded temples and an eclipse.

Scenery stays out of the central flight corridor. A normal fireball takes roughly six seconds to cross it; even gun bullets have travel time. Delayed spells show platform markers and HUD warnings. Shield, Phase and Prism provide different counters.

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

The player model's authored facing is corrected independently of gameplay heading, so avatars and their casting arms face the other platform on both sides. Magical projectile speeds are approximately halved: a normal fireball travels at 6 m/s and takes about six seconds to reach the other platform. Enchanted bullets travel at 12–14 m/s; heavy rockets travel at 5 m/s. Lightning warns for 2.5 seconds and Meteor for 4.5 seconds. Shared field schedules keep warnings, falling models and actual damage aligned. Projectile lifetimes allow reflected spells to return across the wider gap.
