# Blackout

An original, Forsaken-inspired asymmetric survival game: one physical killer versus four survivors. Bots fill empty seats. The previous shadow creature, mall, darkness abilities, and generated hand models have been replaced.

## Cast

**The Foreman:** axe attack, Shoulder Rush, floor snares, and Relentless stamina recovery. **The Drifter:** faster blade attacks, Throwing Blade, Blood Trail tracking, and Adrenaline. Each has a separate downloaded rig and authored animation clips.

**Scout:** stamina recovery and a short speed boost. **Medic:** heals nearby survivors. **Mechanic:** faster repairs and temporary Overclock. Original, Night Shift, and Rust outfit tints are available in character selection; these are color variations, not separate mesh skins.

## Rounds

Five generators are spread across Pinewatch Camp and Ironworks. The rescue timer starts at 3:10. Each completed generator removes 25 seconds; repairing all five or surviving until rescue wins. The killer wins by eliminating all four survivors. Eliminations add 12 seconds, while the last survivor triggers a maximum 65-second final chase. Generators take twelve seconds of base repair effort and retain shared progress. Pallets stun the killer and can be broken with two attacks. Both roles can vault marked obstacles. Maps alternate after each result screen.

## Controls

WASD/arrows move; hold Shift to sprint, C to crouch, E to repair. F drops a nearby pallet, Space vaults, T toggles the survivor flashlight. Q uses the selected survivor skill. Killer attacks use left mouse and abilities use 1/2/3. Click the world to capture the mouse; Escape releases it without opening a pause screen. V switches between third person (default) and first person. First person uses the same animated character body, with its head hidden, rather than detached procedural hands. Dead players can cycle living players with Tab or spectator arrows. Touch controls include movement, drag-to-look, sprint, repair, attacks, abilities, pallets, vaults, and camera mode.

Choose a character, outfit, display name, and first map. Public matches fill available role slots; private matches create an unlisted six-character room code for friends. Anyone with that code can join. Characters cannot change mid-match. Empty and disconnected seats become bots. There is no account requirement or paid shop. The server owns movement, collision, damage, cooldowns, objectives, stamina, and results. Rooms are in memory; use one Railway instance, with no volume required.

## Models and animation sources

Actual CC0 GLB models by **Kenney and Quaternius**, including Quaternius models published on Poly Pizza, are checked into `public/assets`. Downloaded from the accessible `@netforge/asset-library-files@0.2.0` archive; the package's executable code is not used. Models use bundled Three.js Meshopt decoding. All five character models include authored idle, walk, run, attack/interact, and death clips, blended with AnimationMixer. The `/credits` page links source pages. `public/assets/manifest.json` records exact files, creators, licenses, distribution, source records, sizes, and SHA-256 hashes. Original notices are retained in `assets/licenses`.

Environment assets include trees, rocks, tents, campfire, tools, generators, trucks, and machinery. Buildings and gameplay cover are built around these assets. High graphics enables shadows and higher rendering resolution; Low disables shadows and caps pixel density. This is a stylized low-poly game, not a photorealistic asset pack. First-person body animation remains less specialized than a dedicated FPS arm rig.

## Run and verify

Node 22.13+:

```sh
npm ci
npm test
npm start
```

Open port 3000, or set Railway's `PORT`. `/health` reports version 9.0.0. Railway start command: `npm start`. Tests cover physical combat and obstruction, abilities and cooldowns, stamina, pallets, repairs, map rotation, bot access to every generator on both maps, downloaded asset hashes and skeletal animation, static asset routes, and private-room role isolation.
