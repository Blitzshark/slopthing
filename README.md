# Vault Rush

A 2D online heist game for 1–6 human players, with rival bots filling empty seats. Grab cash and gems, crack the vault, dash into rivals to scatter their loot, and bank your haul at the getaway van. Each heist lasts 90 seconds; the most banked cash wins. Play Now starts immediately with bots, while private/public rooms let friends share a match.

## Run

Use Node 22.13 or newer:

```sh
npm ci
npm start
npm test
```

Open http://localhost:3000. `PORT` overrides the default. Railway uses `node server.js` and `/health`; shutdown signals exit gracefully. The frontend has no build step, CDN dependency or runtime asset download.

## Controls and rules

- WASD or arrows: move. Space: dash. Hold E: interact. All actions can be rebound to keyboard or mouse buttons.
- Touch devices have a movement stick, Dash button and contextual hold-to-interact button.
- Walk over loot to collect it. Your bag has 12 slots; larger valuables use more space and carrying more reduces movement speed.
- Hold interact near the van for 0.4 seconds to bank the entire bag. Unbanked loot does not count at the buzzer.
- Dash into rival thieves to scatter half their carried items. Victims receive brief protection against repeated hits; freshly spilled loot is briefly locked against immediate pickup by its owner.
- Dashing also knocks down guards. Guards patrol, see through vision cones, remember sightings briefly and route around solid obstacles. Laser barriers switch on and off.
- The safe unlocks after 20 seconds. Hold interact beside it for 1.4 seconds to release a $2,500 crown. Collecting the crown triggers extra guards and stronger security; its carrier is visibly marked.
- Three maps rotate between heists. Results automatically lead into the next round, and the host can start the next heist early.

Rooms support 2–6 total seats, including bots. Humans replace bots without resetting their current haul; bots replace disconnected players, and hosting transfers to a remaining human. The server simulates at 60 Hz and sends snapshots at 20 Hz; movement uses local prediction and reconciliation. Match state is in memory. Your name, color, keybinds, sound preference and best completed haul are saved in your browser. No account is required.

## Online assets

Actual downloaded **Kenney CC0** assets are used for character sprites, furniture, plants, floor texture, cash, gems and sound effects. They are bundled locally under `public/assets/`. The original pack licenses, pinned source mirror revision and image/audio manifest are included. The in-game Credits link opens `/credits`.

- [Topdown Shooter](https://kenney.nl/assets/topdown-shooter)
- [RPG Audio](https://kenney.nl/assets/rpg-audio)
- [UI Audio](https://kenney.nl/assets/ui-audio)
- [Download mirror at the imported revision](https://github.com/ETdoFresh/kenney.nl/tree/45df48c4d45f8716216b1a9e22df0b69cd9f5932)

Game code, map layouts, interface, getaway van, vault and visual overlays are original. Unused files from the downloaded packs are not shipped.

Tests cover banking, loot capacity, dash protection and spill locks, vault/alarm progression, input replay protection, shared movement prediction, guard navigation, complete bot rounds, multiplayer rooms and local delivery of the imported assets.
