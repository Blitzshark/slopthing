# Embervault

A top-down 2D pixel dungeon adventure for a party of up to three: one or two humans, with optional AI allies filling the other slots. Choose classes, explore connected dungeon rooms, find equipment, solve puzzles and fight their guardians. Play a story campaign, a separate randomized boss arena, or quick camp minigames.

**Play for free, with no account, API key, subscription or hosting setup.** Code, pixel art, credits and synthesized sound are packaged locally. Playing does not contact a gameplay service.

## Play offline

Download [PLAY.html](https://github.com/Blitzshark/slopthing/blob/main/PLAY.html) using **Download raw file**, then open it in a recent Chrome, Edge or Firefox browser. Keep the downloaded HTML file; it contains the entire game and works without an internet connection. No installation or local server is required.

Choose **Campaign**, **Boss arena** or **Camp games** at the menu. Configure each party slot as a human or AI ally and select its class. The leader is always human, and a party can have at most two humans. Human partners share a keyboard. With one human, mouse aiming works alongside either zero, one or two AI allies. Sound starts after your first interaction with the page. The optional local server and hosted page use the same game source.

| Class | Starting weapon | Innate bonus |
| --- | --- | --- |
| Knight | Wayfarer Sword | 120 base health and 6% damage protection. |
| Arcanist | Cinder Wand | 85 base health and 8% extra damage with every weapon. |
| Rogue | Pilferer's Dagger | 95 base health, 6% extra critical chance and longer, cheaper dodges. |

The **Q ability belongs to the equipped weapon**, so any class can use any weapon ability. Changing weapons keeps the current ability cooldown; innate class bonuses remain.

## Controls

| Action | Human 1 | Human 2: numeric keypad | Human 2: arrow cluster |
| --- | --- | --- | --- |
| Move | WASD; arrows also work with one human | 8 up, 4 left, 6 right, 5 or 2 down | Arrow keys |
| Attack / confirm camp-game rune | F; left click with one human | 0 | Period |
| Dodge | Space | 3 | Right Shift |
| Weapon ability | Q | 1 | Slash |
| Interact, open, descend or revive | E | 7 | Enter |
| Use potion | R | 9 | Quote |
| Inventory | I | + | Right bracket |
| Map | M | Shared panel | Shared panel |
| Pause | Escape | Shared panel | Shared panel |

The second human defaults to the numeric keypad, with movement and actions close together for one hand, regardless of their party slot. Settings also offers an arrow-cluster scheme for keyboards without a keypad. Arrow and keypad movement work in either scheme; action keys follow the selected scheme. Human 1 can rebind actions in Settings.

With one human, the mouse pointer aims attacks. With two humans, both use the keyboard and automatically aim at the nearest visible enemy; **attacks still require the attack button**. The camera separates when the humans spread apart and rejoins when they regroup. Each member has their own health, stamina, equipment, gold, potions and ability cooldown. Attacks do not hurt allies. A living hero can approach a downed member and interact to revive them: this costs 30% of the living hero's maximum health and restores 35% of the fallen member's maximum health. Heal first if you cannot afford the cost. The expedition ends only when the whole party falls.

Iron Charge locks its direction during a short windup, then keeps moving through enemies for 0.7 seconds. Walls block movement, and dodging cancels the rush. Potions heal immediately and give the moving hero a brief green glow.

Optional AI allies follow you, fight, avoid warning zones, use their own supplies, equip upgrades and revive fallen members at the normal health cost. They also join camp games. They have the same health, stamina, cooldowns and damage rules as humans and can fall in combat. You choose when to leave a room; companions stay clear of door thresholds.

During story scenes, **Enter** reveals the dialogue and **1 / 2** chooses an option. Choices also work with the mouse.

Settings include sound, music, reduced flashes and key bindings. Inventory, map and pause panels stop the simulation.

The map charts discovered routes and shows the actual floor plan of visited rooms, with a marker for every party member. Unknown rooms stay hidden. The inventory has 36 slots: use arrows to select an item, **Enter** to equip and **X** to drop, or use its buttons. Party tabs let you manage each member's gear. You must keep at least one weapon; dropping equipped gear updates your stats and chooses a remaining weapon when needed.

## Expedition and saves

The campaign crosses three dungeon floors. Each contains seven connected rooms: a rest area, combat crossing, puzzle, miniboss, treasure chamber, merchant and boss chamber. Seeded routes, branches, themed geometry, cover, encounters and loot vary between expeditions.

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

Thirteen weapon types include swords, daggers, a spear, bow, wands and staves, plus the Thorncaster's triple poison volley. Any class can equip any weapon. Armor and charms add health, protection, damage or other bonuses; four rarity tiers affect their strength. Frost, fire, poison, lightning chains and radiant healing give weapons different uses. Open the inventory to equip collected or purchased gear. Experience levels increase health and attack damage during a run.

Weapon abilities include Iron Charge, a radiant healing circle, a long piercing thrust, a stunning quake, frost nova, knife and arrow volleys, a lingering poison cloud, a homing fire prism with a final explosion, piercing glacier shards, chain lightning, party healing and a rooting thorn barrage. The inventory explains the selected weapon's ability.

Nearby coins fly toward a living party member and collect once. Loot pickups animate toward their recipient. Dropped equipment can be collected immediately by an ally; its previous owner waits one second before reclaiming it.

Gold buys equipment and healing draughts from Mara during the expedition. Gold and gear reset when you start a new run. Completed or failed expeditions award **embers** for permanent health, damage and potion upgrades at camp. Starting a new expedition replaces the saved active expedition.

Animated story chapters introduce each floor and reflect your decisions later. Five authored dialogue variants vary the script between new campaigns; continuing keeps the exact script and choices from that run. Rescue the scout for party health and speed, or pursue the flame for increased damage. Later, take guaranteed supplies or accept a curse that makes enemies stronger in exchange for better chances of rare gear. Each decision is permanent for that campaign and changes later dialogue and the ending.

**Boss arena** is a separate three-round challenge. The three guardians arrive in a shuffled order, with random modifiers that change their health, movement, attack recovery, root warnings or projectile patterns. Defeating a guardian grants gear and a recovery break before you choose to continue. Prepare the party before the next round: downed members stay down until revived. Clear all three rounds to win and earn embers. The arena is finite; there is no endless mode.

Boss chambers also favor their guardians: lava vents erupt, spore beds spread danger and summon reinforcements, and physical crystal nodes release bolts. Interact with a chamber ward to suppress these terrain attacks for **8 seconds**. Each ward takes **12 seconds** to recharge, so timing and movement between wards matter. Physical cover remains in place.

**Camp games** provide three short challenges, each playable alone or cooperatively:

| Game | Goal |
| --- | --- |
| Ember Dodge | Survive falling embers for 45 seconds; at least one hero must remain alive. |
| Crystal Relay | Collect crystals and bring them back to camp before 60 seconds. Carry up to three at a time; bank 18, 28 or 38 with one, two or three members. |
| Rune Echo | Watch a rune sequence, move onto its platforms and confirm in order. Complete at least three sequences within 60 seconds. |

Camp-game scores earn a small ember reward. They preserve your saved campaign or arena expedition.

The game saves a campaign or arena run periodically, when you change rooms and at pause or return to camp. There is one active expedition save. Continuing restores the whole party, their controllers and equipment, loose loot, enemies, puzzle progress, purchases, run condition, arena rounds, story variant and decisions, and AI states. Live projectiles, active ability effects and attack warnings clear on continue, with a brief damage grace period. Camp games start fresh each time; their active challenges are not saved.

Progress is stored in this browser at this file or site location. Keep using the same location when updating the game. Browser privacy settings or clearing site data can remove saves. If local storage is unavailable, progress lasts only for the session. There is no cloud save or online multiplayer.

## Pixel art and credits

The imported sprites and dungeon tiles are **[DungeonTileset II v1.7 by 0x72](https://0x72.itch.io/dungeontileset-ii)**, released under **CC0 1.0 Universal**. The original named PNG frames were packed into a lossless local atlas without resizing or recoloring. The renderer draws them at integer pixel scales with image smoothing disabled.

The original page was unavailable to the import environment, so the art came from a pinned public mirror. The artist's CC0 declaration is preserved separately from a pinned license archive. [CREDITS.md](public/pixel-assets/CREDITS.md) documents those sources and adaptations; [manifest.json](public/pixel-assets/manifest.json) records original frame URLs and SHA-256 hashes. The complete CC0 text, source license record and original pack README are in [public/pixel-assets](public/pixel-assets). Credits are also included in the game and standalone HTML.

Gameplay, dungeon layouts, interface and synthesized audio are authored for Embervault. Asset links are external credit references; gameplay works without opening them.

## Development

Node.js 22 or newer is needed for development. Opening PLAY.html only needs a compatible browser.

```sh
npm run build    # Embed game source, styles, sprite atlas and credits in PLAY.html
npm test         # Combat, co-op, arena, story, minigames, saves and offline packaging
npm start        # Optional static server at http://localhost:3000
```

The build uses committed local assets and needs no network access or paid services. The server serves static files and a health response; there is no gameplay backend. Changes to the files in `public/` require rebuilding PLAY.html. The standalone file and served version use the same source.

Edit story lines, titles and branching dialogue in [public/dialogue.js](public/dialogue.js). Keep the existing choice IDs when changing text so saved decisions continue to work.
