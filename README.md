# Embervault

A top-down 2D pixel dungeon adventure for solo play, two players sharing a keyboard, or a human with an optional AI partner. Choose a class, explore connected dungeon rooms, find equipment, solve puzzles and fight their guardians. Play a story campaign, a separate randomized boss arena, or quick camp minigames.

**Play for free, with no account, API key, subscription or hosting setup.** Code, pixel art, credits and synthesized sound are packaged locally. Playing does not contact a gameplay service.

## Play offline

Download [PLAY.html](https://github.com/Blitzshark/slopthing/blob/main/PLAY.html) using **Download raw file**, then open it in a recent Chrome, Edge or Firefox browser. Keep the downloaded HTML file; it contains the entire game and works without an internet connection. No installation or local server is required.

Choose **Campaign**, **Boss arena** or **Camp games** at the menu. Use the **Players** button to enable a partner, select their class and choose a human or AI companion. Human partners use the same screen and keyboard; solo play also supports mouse aiming. Sound starts after your first interaction with the page. The optional local server and hosted page use the same game source.

| Class | Starting weapon | Skill |
| --- | --- | --- |
| Knight | Wayfarer Sword | Iron Charge winds up, lunges forward and delivers a heavy thrust that knocks enemies back. |
| Arcanist | Cinder Wand | Arcane Nova chills nearby foes and clears nearby enemy projectiles. |
| Rogue | Pilferer Blades | Knife Fan throws seven piercing knives; the Rogue also dodges farther and recovers sooner. |

## Controls

| Action | Player 1 | Player 2: numeric keypad | Player 2: arrow cluster |
| --- | --- | --- | --- |
| Move | WASD; arrows also work in solo | 8 up, 4 left, 6 right, 5 or 2 down | Arrow keys |
| Attack / confirm camp-game rune | F; left click in solo | 0 | Period |
| Dodge | Space | 3 | Right Shift |
| Class skill | Q | 1 | Slash |
| Interact, open, descend or revive | E | 7 | Enter |
| Use potion | R | 9 | Quote |
| Inventory | I | + | Right bracket |
| Map | M | Shared panel | Shared panel |
| Pause | Escape | Shared panel | Shared panel |

Player 2 defaults to the numeric keypad, with movement and actions close together for one hand. Settings also offers an arrow-cluster scheme for keyboards without a keypad. Arrow and keypad movement work in either scheme; action keys follow the selected scheme. Player 1 can rebind actions in Settings.

In solo, the mouse pointer aims attacks. Co-op uses the keyboard for both heroes: move in any of eight directions to face that way, then attack in the last direction you moved. Each partner has their own health, stamina, equipment, gold, potions and skill cooldown. Attacks do not hurt your partner. A living hero can approach a downed partner and interact to revive them: this costs 30% of the living hero's maximum health and restores 35% of the partner's maximum health. Heal first if you cannot afford the cost. If both heroes fall, the expedition ends.

Aim before starting Iron Charge: its short windup locks the thrust direction, and dodging cancels it. Potions heal immediately and give the moving hero a brief green glow.

The optional AI partner follows you, fights, avoids warning zones, uses its own supplies, equips upgrades and can revive you at the normal health cost. It also joins camp games. It has the same health, stamina, cooldowns and damage rules as a human partner and can fall in combat. You choose when to leave a room; the companion stays clear of door thresholds.

During story scenes, **Enter** reveals the dialogue and **1 / 2** chooses an option. Choices also work with the mouse.

Settings include sound, music, reduced flashes and key bindings. Inventory, map and pause panels stop the simulation.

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

Ironbound Marauders turn aside frontal attacks, rush across rooms and threaten broad cleaves. Flank them or strike during their windup; Iron Charge can break through their armor. Thorn Shamans mark root hazards and mend nearby allies, making them useful targets to interrupt.

Thirteen weapon types include swords, daggers, a spear, bow, wands and staves, plus the Thorncaster's triple poison volley. Any class can equip any weapon. Armor and charms add health, protection, damage or other bonuses; four rarity tiers affect their strength. Frost, fire, poison, lightning chains and radiant healing give weapons different uses. Open the inventory to equip collected or purchased gear. Experience levels increase health and attack damage during a run.

Gold buys equipment and healing draughts from Mara during the expedition. Gold and gear reset when you start a new run. Completed or failed expeditions award **embers** for permanent health, damage and potion upgrades at camp. Starting a new expedition replaces the saved active expedition.

Animated story chapters introduce each floor and reflect your decisions later. Five authored dialogue variants vary the script between new campaigns; continuing keeps the exact script and choices from that run. Rescue the scout for party health and speed, or pursue the flame for increased damage. Later, take guaranteed supplies or accept a curse that makes enemies stronger in exchange for better chances of rare gear. Each decision is permanent for that campaign and changes later dialogue and the ending.

**Boss arena** is a separate three-round challenge. The three guardians arrive in a shuffled order, with random modifiers that change their health, movement, attack recovery, root warnings or projectile patterns. Defeating a guardian grants gear and a recovery break before you choose to continue. Prepare both heroes before the next round: a downed partner stays down until revived. Clear all three rounds to win and earn embers. The arena is finite; there is no endless mode.

Boss chambers also favor their guardians: lava vents erupt, spore beds spread danger and summon reinforcements, and physical crystal nodes release bolts. Interact with a chamber ward to suppress these terrain attacks for **8 seconds**. Each ward takes **12 seconds** to recharge, so timing and movement between wards matter. Physical cover remains in place.

**Camp games** provide three short challenges, each playable alone or cooperatively:

| Game | Goal |
| --- | --- |
| Ember Dodge | Survive falling embers for 45 seconds; at least one hero must remain alive. |
| Crystal Relay | Collect crystals and bring them back to camp before 60 seconds. Carry up to three at a time; bank 18 in solo or 28 together. |
| Rune Echo | Watch a rune sequence, move onto its platforms and confirm in order. Complete at least three sequences within 60 seconds. |

Camp-game scores earn a small ember reward. They preserve your saved campaign or arena expedition.

The game saves a campaign or arena run periodically, when you change rooms and at pause or return to camp. There is one active expedition save. Continuing restores both heroes, their equipment, enemies, puzzle progress, purchases, run condition, arena rounds, story variant and decisions, and AI partner state when enabled. Live projectiles and attack warnings clear on continue, with a brief damage grace period. Camp games start fresh each time; their active challenges are not saved.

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
