# Embervault

A top-down 2D pixel dungeon adventure for a party of up to three: one or two humans, with optional AI allies filling the other slots. Choose classes and races, explore connected dungeon rooms, find equipment, solve puzzles and fight their guardians. Play a story campaign, an endless boss arena, a randomized hallway expedition or competitive camp minigames.

**Play for free, with no account, API key, subscription or hosting setup.** Code, pixel art, downloaded music, sound and credits are packaged locally. Playing does not contact a gameplay service.

## Play offline

Download [PLAY.html](https://github.com/Blitzshark/slopthing/blob/main/PLAY.html) using **Download raw file**, then open it in a recent Chrome, Edge or Firefox browser. Keep the downloaded HTML file; it contains the entire game and works without an internet connection. No installation or local server is required.

Choose **Campaign**, **Boss arena**, **The Long Descent** or **Camp games** at the menu. Configure each party slot as a human or AI ally and select its class. The leader is always human, and a party can have at most two humans. Human partners share a keyboard. With one human, mouse aiming works alongside either zero, one or two AI allies. Sound starts after your first interaction with the page. The optional local server and hosted page use the same game source.

| Class | Starting weapon | Innate bonus |
| --- | --- | --- |
| Knight | Wayfarer Sword | 120 base health and 6% damage protection. |
| Arcanist | Cinder Wand | 85 base health and 8% extra damage with every weapon. |
| Rogue | Pilferer's Dagger | 95 base health, 6% extra critical chance, cheaper shops and longer, cheaper dodges. |
| Necromancer · Mythical | Skullcaller | Every fifth kill raises a weak servant; all weapons steal a little life. Unlock for 260 embers. |

The **Q ability belongs to the equipped weapon**. **T is a separate innate character ability**: Knight rallies nearby allies, Rogue pickpockets fallen enemies, Arcanist raises a ward and Necromancer harvests nearby souls. Changing weapons preserves cooldowns and innate abilities. The rare Broadsword has a slow, wide cleave and no Q skill. The Skullcaller fires homing skulls and summons an army with Q. Army minions live for 40 seconds, with a brief fade and death animation; Continue preserves their remaining lifespan. Passive servants still expire after ten seconds without combat.

The Races tab offers Human (+6% damage), Elf (+0.4 speed) and Dwarf (+20 health), all free. Race passives replace the separate Powers shop; earlier power purchases are refunded once. In the **Codes** tab, redeem `imbroke` for **100,000 embers**, once per browser profile. Redemptions persist across expeditions and Continue.

## Controls

| Action | Human 1 | Human 2: numeric keypad | Human 2: arrow cluster |
| --- | --- | --- | --- |
| Move | WASD; arrows also work with one human | 8 up, 4 left, 6 right, 5 or 2 down | Arrow keys |
| Attack / confirm camp-game rune | F; left click with one human | 0 | Period |
| Dodge | Space | 3 | Right Shift |
| Weapon ability | Q | 1 | Slash |
| Innate character ability | T | Decimal | Semicolon |
| Interact, open or descend | E | 7 | Enter |
| Use potion | R | 9 | Quote |
| Inventory | I | + | Right bracket |
| Map | M | Shared panel | Shared panel |
| Pause | Escape | Shared panel | Shared panel |

The second human defaults to the arrow-cluster scheme, regardless of their party slot. Settings also offers a numeric-keypad scheme for keyboards that have one. Arrow and keypad movement work in either scheme; action keys follow the selected scheme. Human 1 can rebind actions in Settings.

With one human, the mouse pointer aims attacks. With two humans, both use the keyboard and automatically aim at the nearest visible enemy; **attacks still require the attack button**. The camera separates when the humans spread apart and rejoins when they regroup. Each member has their own health, stamina, equipment, gold, potions and ability cooldown. Attacks do not hurt allies. Stand beside a downed party member for three seconds to fill their revive circle and restore 35% health. No button or health payment is required; moving away resets the circle. The expedition ends only when the whole party falls. Versus camp games instead respawn fallen competitors after three seconds, with a score penalty.

The starter sword's Iron Stampede locks its direction during a medium windup, then drives through enemies with heavy damage and knockback. Walls block movement, and dodging cancels the rush. Potions heal immediately and give the moving hero a brief green glow.

Optional AI allies follow you, fight, avoid warning zones, use their own supplies, equip upgrades and stand beside fallen members to revive them. In camp games, AI members compete as rivals. They have the same health, stamina, cooldowns and damage rules as humans and can fall in combat. You choose when to leave a room; companions stay clear of door thresholds.

During story scenes, **Enter** reveals the dialogue and **1 / 2** chooses an option. Choices also work with the mouse.

Settings include sound, music, reduced flashes and key bindings. Inventory, map and pause panels stop the simulation.

Combat hotbars are display-only so clicks pass through to aim and attack. Door crossings fade through black; ambushes briefly frame the player and offer timed key prompts.

Humans retain their normal proportions, elves have longer pointed ears, and dwarfs are shorter. Necromancer uses a compact imported Kenney skeletal sprite with dark green/black robes and small antlered skull details. These details carry into portraits, story scenes and camp games.

The map charts discovered routes and shows the actual floor plan of visited rooms, with a marker for every party member. Unknown rooms stay hidden. The inventory has 36 slots: use arrows to select an item, **Enter** to equip and **X** to drop, or use its buttons. Party tabs let you manage each member's gear. **Equip Best** (or B in the backpack) chooses strong equipment for that character. Green and red stat deltas compare the selected item with the worn item. Enable **Auto-equip better loot** for immediate upgrades; AI companions always recheck when their own inventory changes. **Salvage** turns an unequipped item into gold. **Salvage All** processes only common/uncommon unequipped items, protecting worn gear and all rare/epic items. Some items add burn, slow, lifesteal, damage wards, shop discounts or kill healing. Armor also adds a subtle visible layer to the hero. You must keep at least one weapon; dropping equipped gear updates your stats and chooses a remaining weapon when needed.

## Expedition and saves

**Heartfire**, **Mirebound** and **Void Archive** each cross three realms in a different order, with authored story scenes and increasingly dangerous enemies. Completing one permanently unlocks the next; unlocked campaigns remain replayable from the menu. Each realm has 11–13 connected rooms, including 5–7 combat rooms. Mandatory fight chains, random ambushes, staged patrol arrivals, puzzles, minibosses, treasure and merchants vary between runs. Bosses have tougher campaign-specific health, distinct themed chambers and death animations.

One of four run conditions also changes the expedition:

| Condition | Effect |
| --- | --- |
| Relic Tide | Extra treasure chest, richer coins and better chances of rare equipment. |
| Iron Patrol | Larger patrols and more elites, with richer coin rewards. |
| Lantern Road | Extra merchant stock and a 25% discount. |
| Wild Magic | Faster enemies, better loot and extra chances of healing draught drops. |

| Dungeon | Puzzle | Miniboss | Boss |
| --- | --- | --- | --- |
| Ashen Vault | Rune inscription sequence | The Oathbreaker | The Cinder King |
| Moss Crypt | Push stones onto two plates | Old Root | Bloom Matriarch |
| Crystal Archive | Redirect a beam with mirrors | Prism Sentinel | The Last Archivist |

Recover the puzzle seal and miniboss seal to open the boss chamber shown on the map. Combat rooms lock their exits until cleared. Bosses change phases and use different patterns, including charges, falling fire, roots, summons and crystal beams. Phase changes use the boss bar, phase markers and visual effects without a text popup. Read inscriptions and watch the warnings before attacks land. Defeat each boss, then interact with its stairs; restore the Heartfire after the final guardian to finish.

Regular melee enemies alternate strikes, lunges and wide sweeps. Ranged enemies mix single bolts, spread shots and marked ground attacks; dash enemies also pounce with a delayed landing burst. Ironbound Marauders turn aside frontal attacks and threaten rushes and cleaves. Flank them or strike during their windup; Iron Charge can break through their armor. Thorn Shamans mark root hazards and mend nearby allies, making them useful targets to interrupt.

Fourteen weapon types include swords, daggers, a spear, bow, wands and staves, plus the Thorncaster's triple poison volley. Any class can equip any weapon. Armor and charms add health, protection, damage or other bonuses; four rarity tiers affect their strength. Frost, fire, poison, lightning chains and radiant healing give weapons different uses. Open the inventory to equip collected or purchased gear. Experience levels increase health and attack damage during a run.

Weapon abilities include Iron Stampede, a radiant healing circle, a long piercing thrust, frost nova, knife and arrow volleys, a lingering poison cloud, a homing fire prism with a final explosion, piercing glacier shards, chain lightning, party healing and a rooting thorn barrage. The inventory explains the selected weapon's ability.

Nearby coins fly toward a living party member and collect once. Loot pickups animate toward their recipient. Dropped equipment can be collected immediately by an ally; its previous owner waits one second before reclaiming it.

Gold buys equipment and healing draughts from Mara during the expedition. Gold and gear reset when you start a new run. Completed or failed expeditions award **embers** for character unlocks at camp. Previous permanent upgrade investments remain active in old saves. Starting a new expedition replaces the saved active expedition.

Animated story chapters introduce each floor and reflect your decisions later. Five authored dialogue variants vary the script between new campaigns; continuing keeps the exact script and choices from that run. Rescue the scout for party health and speed, or pursue the flame for increased damage. Later, take guaranteed supplies or accept a curse that makes enemies stronger in exchange for better chances of rare gear. Each decision is permanent for that campaign and changes later dialogue and the ending.

**Boss arena** is endless: every seeded cycle contains **3–5 minibosses followed by one giant raid boss**. Boss health and damage grow across cycles while encounter loot improves. Clear checkpoints bank embers and keep a save; compare equipment between fights. The next stage starts automatically after an eight-second recovery countdown. Opening gear or pausing stops that countdown, and downed teammates must be revived before it advances. Press N to continue early (rebindable). A fallen teammate can be revived by proximity, and the run ends when the entire party falls. Active saves from the previous gauntlet migrate into endless play without resetting the current encounter.

Six raid bosses and six miniboss types can appear. Bosses choose attacks from phase-specific pools, avoiding immediate repeats, with increased health and pressure. Raid chambers have distinct hazards, attack patterns and readable warning zones. Short world-camera cinematics introduce raids and show transformations and deaths.

Boss chambers favor their guardian with lava vents, spore beds or crystal nodes. Only appropriate Crystal chambers have suppression wards; most arenas no longer contain floating ward fixtures. Death animations finish before stairs or the next encounter become available.

**The Long Descent** is a single long, winding hallway that changes with every run and depth. Fight through five gated patrol encounters, explore side alcoves and reach the northern stairs. Ambushes, supply carts, rune caches, traders, old fountains, crumbling floors and timed bridges can appear. Each fourth depth ends in a raid checkpoint. Enemies and loot become stronger as you descend; a full party wipe ends the run. Continue keeps the current depth, completed patrols and event rewards. Only the current hall is retained, keeping long runs bounded.

**Camp games** draw a random challenge from **1,080 procedural combinations**: twelve objective families, ten physical arenas and nine environmental rules. Families include survival, crystal delivery, rune memory, lantern defense, moving beacons, conveyor crossings, pressure seals, meteor catching, color shelter, treasure heists, red-light statues and pushing a moonstone. Arena walls change movement routes; rule sets alter hazards and movement. The briefing explains the selected challenge before its timer begins.

Camp games are **versus**: each competitor earns their own score, captures objectives and can shove rivals with the attack button or bump them with a dodge. Briefings explain the selected game and controls before its clock starts. Rounds allow **100–120 seconds**, with early finishes for completed race objectives. Falling costs 50 points and gives a three-second respawn. Play with the local party; solo play adds an AI opponent automatically. Results rank every competitor. Scores earn a small ember reward, and camp games preserve the saved campaign, arena or hallway expedition. The next round selects another random challenge.

The game saves a campaign, arena or hallway run periodically, when you change rooms and at pause or return to camp. There is one active expedition save. Continuing restores the whole party, their controllers and equipment, loose loot, enemies, puzzle progress, purchases, run condition, arena rounds, story variant and decisions, and AI states. Live projectiles, active ability effects and attack warnings clear on continue, with a brief damage grace period. Camp games start fresh each time; their active challenges are not saved.

Progress is stored in this browser at this file or site location. Keep using the same location when updating the game. Browser privacy settings or clearing site data can remove saves. If local storage is unavailable, progress lasts only for the session. There is no cloud save or online multiplayer.

## Pixel art and credits

The imported sprites and dungeon tiles are **[DungeonTileset II v1.7 by 0x72](https://0x72.itch.io/dungeontileset-ii)**, released under **CC0 1.0 Universal**. The original named PNG frames were packed into a lossless local atlas without resizing or recoloring. The renderer draws them at integer pixel scales with image smoothing disabled.

The original page was unavailable to the import environment, so the art came from a pinned public mirror. The artist's CC0 declaration is preserved separately from a pinned license archive. [CREDITS.md](public/pixel-assets/CREDITS.md) documents those sources and adaptations; [manifest.json](public/pixel-assets/manifest.json) records original frame URLs and SHA-256 hashes. The complete CC0 text, source license record and original pack README are in [public/pixel-assets](public/pixel-assets). Credits are also included in the game and standalone HTML.

The compact Necromancer uses [Tiny Dungeon by Kenney](https://kenney.nl/assets/tiny-dungeon), also CC0. The original native 16×16 PNG, bundled license, pinned source and hashes are in [public/pixel-assets/necromancer](public/pixel-assets/necromancer). Its colors and small mask details are adapted at runtime, with four articulated running poses, breathing idle motion and distinct attack/casting poses.

Additional four-frame skeleton, orc and wisp animations, nine animated spell-effect sheets and two complete medieval music loops come from the **[Superpowers Medieval Fantasy and Ninja Adventure packs by Pixel-boy / Sparklin Labs](https://github.com/sparklinlabs/superpowers-asset-packs)**, CC0. Quiet wood and metal impacts use **[Impact Sounds by Kenney](https://kenney.nl/assets/impact-sounds)**, CC0. The earlier synthesized beeps are removed. Music has a menu toggle and changes for boss encounters.

[Animation and effect credits](public/pixel-assets/expansion/CREDITS.md) and [audio credits](public/audio-assets/CREDITS.md) include pinned original sources, licenses, adaptations, durations and per-file hashes. All assets are embedded in PLAY.html. Asset links are external credit references; gameplay works without opening them.

## Development

Node.js 22 or newer is needed for development. Opening PLAY.html only needs a compatible browser.

```sh
npm run build    # Embed source, sprites, music, effects and credits in PLAY.html
npm test         # Combat, co-op, arena, story, minigames, saves and offline packaging
npm start        # Optional static server at http://localhost:3000
```

The build uses committed local assets and needs no network access or paid services. The server serves static files and a health response; there is no gameplay backend. Changes to the files in `public/` require rebuilding PLAY.html. The standalone file and served version use the same source.

Edit the original campaign's story lines, titles and branching dialogue in [public/dialogue.js](public/dialogue.js); the additional campaigns' scenes and unlocks live in [public/campaigns.js](public/campaigns.js). Keep the existing choice IDs when changing text so saved decisions continue to work.
