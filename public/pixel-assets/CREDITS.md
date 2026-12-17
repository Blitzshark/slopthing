# Pixel art credits

DungeonTileset II v1.7 by **0x72**, released under **CC0 1.0 Universal**.

Original source: https://0x72.itch.io/dungeontileset-ii

The creator's license declaration is: “You can use this tileset for whatever you like (CC-0).” Attribution is optional under CC0; it is preserved here to acknowledge the artist and document provenance.

The official itch.io page was unavailable from the build environment. The named original PNG frames and original pack README were obtained from this pinned public mirror:

https://github.com/marceloferreira357/bun-crawler-client/tree/2a00fd56341cb2278bc66350d5f71f4abfadef32/public/sprites/0x72_DungeonTilesetII_v1.7

The original pack README contains tile setup guidance and no license text. The creator's page declaration was independently preserved by the curated jam-ready-assets library in this pinned license record:

https://raw.githubusercontent.com/series-ai/jam-ready-assets/a81264f341ee5cb94df39211e61e8ca35a4e8e16/0x72-dungeon-tileset-ii/2D/dungeon/License.txt

That record is included verbatim in source-license.txt. The complete CC0 dedication is included in CC0-1.0.txt (SPDX license-list-data).

Changes: Repacked the original named PNG frames into a lossless atlas. No resizing or recoloring.

All runtime art is local in atlas.png. atlas.json lists [x, y, width, height] source rectangles by their original frame names. manifest.json records original file SHA-256 hashes and pinned download URLs. No remote requests are needed to play.

## Compact Necromancer

The player Necromancer uses the native 16×16 hooded skeletal character from [Tiny Dungeon by Kenney](https://kenney.nl/assets/tiny-dungeon), CC0 1.0. Its original PNG, bundled license, pinned mirror and hashes are preserved in [necromancer/](necromancer/). It is appended to the atlas without moving the 0x72 frames. The game applies a dark green/black palette, small antler details and runtime footstep motion to this static pose. Run `node scripts/import-necromancer.cjs` after reimporting the original atlas to append this character again.
