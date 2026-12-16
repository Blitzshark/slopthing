# Low Tide

A single-player fishing and exploration game that runs completely offline. Sail a small boat between four seas, find fishing shoals, time a bite, reel in unusual creatures, sell your catch and refit for deeper waters. No API keys, accounts, paid services, multiplayer hosting or runtime downloads.

This replaces the previous guessing game, including its paid-judge integration.

## Play

Download [PLAY.html](https://github.com/Blitzshark/slopthing/blob/main/PLAY.html) with **Download raw file**, then open it in your browser. All artwork, code, sound and styles are embedded. No installation is needed.

The first shoal is just northeast of the starting harbor. Sail toward the ripples, then press **Space** to cast. Wait for the bobber to dip and press Space again to hook. During reeling, **hold Space or the mouse button to raise your green window; release to lower it**. Keep the moving fish marker inside the window until the catch meter fills. Line strength forgives mistakes. First catches move more gently.

A catch goes into your hold. Return to harbor and press **E** to sell it. **Hold R for 1.5 seconds** for a free tow back, with your cargo intact. You can also tow home from the hold panel. Escape pauses, and switching away from the page suspends play without a resume popup.

## Controls

| Action                                | Keyboard / mouse                       |
| ------------------------------------- | -------------------------------------- |
| Sail                                  | WASD or arrow keys                     |
| Cast / hook                           | Space or click the water / cast button |
| Reel upward                           | Hold Space, left mouse button, W or Up |
| Lower the reel window                 | Release                                |
| Harbor / recover crate / release line | E                                      |
| Free tow to harbor                    | Hold R                                 |
| Toggle bright bait                    | B                                      |
| Toggle boat lantern                   | F                                      |
| Chart                                 | M                                      |
| Cargo hold                            | I                                      |
| Field guide                           | J                                      |
| Pause                                 | Escape                                 |

Touch devices have a direction pad and the same cast / hold button. Settings include sound, soft ambient water and reduced motion. Cameras follow the boat at a fixed scale; there is no walking or sailing screen shake.

## What to discover

- **48 species**, with twelve in each region: Lantern Bay, Glassreef, Gale Reach and The Gloam. Common fish, crabs, eels, rays, squid, jellyfish, nautiluses and four legendary creatures have distinct silhouettes and color schemes.
- **Perfect catches** earn 30% extra value. Rare gilded and luminous variants earn 2.4× value. The field guide records discoveries, best weights and perfect/variant catches.
- **Five equipment upgrades:** rods widen the reel window; braided line improves forgiveness; cargo racks add four spaces per tier; engines improve cruising speed; sonar improves the chance of unusual fish and reads nearby shoals.
- **Bright bait** improves the odds of unusual catches for one cast. It is earned from salvage or bought with in-game coins. There are no real-money purchases.
- **Twelve harbor commissions** reward selling, discoveries, perfect catches, salvage and legendary encounters. Rewards pay once and persist.
- New charts require coins and a discovery milestone. Buy once, then travel freely from any harbor. Each region has a different seeded archipelago, water palette, fish, weather and night atmosphere.
- Days last eight real minutes. Weather changes as game time advances. Some creatures are more common at night. Legendary casts briefly reveal an enormous shape below the boat before the bite.
- Supply crates drift between islands. Fish shoals temporarily run out and recover after two minutes of game time. Neither the clock nor fish advance while paused.

There are no lives, fuel bills or cargo-loss penalties. A fish can escape an unattended bite or a broken line, but your previous catches stay safe. Keep exploring after completing the guide to find larger specimens and rare variants.

## Saves

Progress saves on catches, trades, upgrades, travel and periodically at sea. Profile, cargo, collection, world stock, crates, upgrades and settings share one local save envelope with a previous-valid backup. A fresh load brings any unfinished fishing line back in and resumes sailing. Browser storage belongs to the browser and the file/site location. If storage is unavailable, the settings screen explains that the voyage is session-only.

The game does not send your save or any input anywhere. It never reads or uses an OpenAI key. Old private `.env` files are ignored by this version.

## Development

Node 22 or newer is optional for development; playing PLAY.html requires only a browser.

```sh
npm run build    # Rebuild the self-contained PLAY.html
npm test         # World generation, controls, all fish, progression, economy and packaging
npm start        # Optional local static server at http://localhost:3000
```

No `npm install` is required. The static server respects PORT/HOST and has no game backend or paid API routes. GitHub Pages publishes public/ on pushes to main through the existing workflow. Hosted updates are automatic; previously downloaded HTML files remain their own copy.

Scenery, harbor buildings, boat and angler, fish illustrations, effects and audio are original procedural Canvas/Web Audio work. No external artwork, fonts, scripts, tracking or network connection is needed.
