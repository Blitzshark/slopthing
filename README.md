# Embervault

A top-down 2D pixel dungeon adventure for one player or two players sharing a keyboard. Choose a class, explore connected dungeon rooms, find equipment, solve puzzles and fight their guardians. Play a story campaign, a separate randomized boss arena, or quick camp minigames.

**Play for free, with no account, API key, subscription or hosting setup.** Code, pixel art, credits and synthesized sound are packaged locally. Playing does not contact a gameplay service.

## Play offline

Download [PLAY.html](https://github.com/Blitzshark/slopthing/blob/main/PLAY.html) using **Download raw file**, then open it in a recent Chrome, Edge or Firefox browser. Keep the downloaded HTML file; it contains the entire game and works without an internet connection. No installation or local server is required.

Choose **Campaign**, **Boss arena** or **Camp games** at the menu. Use the **Players** button to enable a partner and select their class. Both players use the same screen and keyboard; solo play also supports mouse aiming. Sound starts after your first interaction with the page. The optional local server and hosted page use the same game source.

| Class | Starting weapon | Skill |
| --- | --- | --- |
| Knight | Wayfarer Sword | Iron Guard reduces incoming damage and strikes nearby foes. |
| Arcanist | Cinder Wand | Arcane Nova chills nearby foes and clears nearby enemy projectiles. |
| Rogue | Pilferer Blades | Knife Fan throws seven piercing knives; the Rogue also dodges farther and recovers sooner. |

## Controls

| Action | Player 1 | Player 2 |
| --- | --- | --- |
| Move | WASD; arrows also work in solo | Arrow keys |
| Attack / confirm camp-game rune | F or left mouse button | J |
| Dodge | Space | Right Shift |
| Class skill | Q | K |
| Interact, open, descend or revive | E | U |
| Use potion | R | L |
| Inventory | I | O |
| Map | M | Shared panel |
| Pause | Escape | Shared panel |

In solo, the mouse pointer aims attacks. In co-op, both heroes automatically aim at the nearest living enemy. Each partner has their own health, stamina, equipment, gold, potions and skill cooldown. Attacks do not hurt your partner. A living hero can approach a downed partner and interact to revive them: this costs 30% of the living hero's maximum health and restores 35% of the partner's maximum health. Heal first if you cannot afford the cost. If both heroes fall, the expedition ends.

During story scenes, **Enter** reveals the dialogue and **1 / 2** chooses an option. Choices also work with the mouse.

Settings include sound, music, reduced flashes and key bindings. Inventory, map and pause panels stop the simulation.

## Expedition and saves

The campaign crosses three dungeon floors. Each contains seven connected rooms: a rest area, combat crossing, puzzle, miniboss, treasure chamber, merchant and boss chamber. Their room graph is fixed; the seed varies cover, decoration, encounters and loot.

| Dungeon | Puzzle | Miniboss | Boss |
| --- | --- | --- | --- |
| Ashen Vault | Rune inscription sequence | The Oathbreaker | The Cinder King |
| Moss Crypt | Push stones onto two plates | Old Root | Bloom Matriarch |
| Crystal Archive | Redirect a beam with mirrors | Prism Sentinel | The Last Archivist |

Recover the puzzle seal and miniboss seal to open the northern boss chamber. Combat rooms lock their exits until cleared. Bosses change phases and use different patterns, including charges, falling fire, roots, summons and crystal beams. Read inscriptions and watch the warnings before attacks land. Defeat each boss, then interact with its stairs; restore the Heartfire after the final guardian to finish.

Twelve weapon types include swords, daggers, a spear, bow, wands and staves. Any class can equip any weapon. Armor and charms add health, protection, damage or other bonuses; four rarity tiers affect their strength. Frost, fire, poison, lightning chains and radiant healing give weapons different uses. Open the inventory to equip collected or purchased gear. Experience levels increase health and attack damage during a run.

Gold buys equipment and healing draughts from Mara during the expedition. Gold and gear reset when you start a new run. Completed or failed expeditions award **embers** for permanent health, damage and potion upgrades at camp. Starting a new expedition replaces the saved active expedition.

Animated story chapters introduce each floor and reflect your decisions later. Rescue the scout for party health and speed, or pursue the flame for increased damage. Later, take guaranteed supplies or accept a curse that makes enemies stronger in exchange for better chances of rare gear. Each decision is permanent for that campaign and changes later dialogue and the ending.

**Boss arena** is a separate three-round challenge. The three guardians arrive in a shuffled order, with random modifiers that change their health, movement, attack recovery, root warnings or projectile patterns. Defeating a guardian grants gear and a recovery break before you choose to continue. Prepare both heroes before the next round: a downed partner stays down until revived. Clear all three rounds to win and earn embers. The arena is finite; there is no endless mode.

**Camp games** provide three short challenges, each playable alone or cooperatively:

| Game | Goal |
| --- | --- |
| Ember Dodge | Survive falling embers for 45 seconds; at least one hero must remain alive. |
| Crystal Relay | Collect crystals and bring them back to camp before 60 seconds. Carry up to three at a time; bank 18 in solo or 28 together. |
| Rune Echo | Watch a rune sequence, move onto its platforms and confirm in order. Complete at least three sequences within 60 seconds. |

Camp-game scores earn a small ember reward. They preserve your saved campaign or arena expedition.

The game saves a campaign or arena run periodically, when you change rooms and at pause or return to camp. There is one active expedition save. Continuing restores both heroes, their equipment, enemies, puzzle progress, purchases, arena rounds and story decisions. Live projectiles and attack warnings clear on continue, with a brief damage grace period. Camp games start fresh each time; their active challenges are not saved.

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
