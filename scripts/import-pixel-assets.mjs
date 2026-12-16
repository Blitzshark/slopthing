/**
 * Import 0x72's CC0 DungeonTileset II v1.7 into one lossless offline atlas.
 *
 * Online:  node scripts/import-pixel-assets.mjs
 * Cached:  node scripts/import-pixel-assets.mjs --source-dir=/path/to/unpacked-pack
 *
 * The cache must contain the original `frames/` directory. Pixel content is
 * preserved exactly; only atlas positions change. No image resampling is used.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import sharp from 'sharp';

const root = path.resolve(import.meta.dirname, '..');
const output = path.join(root, 'public/pixel-assets');
const sourceArg = process.argv.find(arg => arg.startsWith('--source-dir='));
const cache = sourceArg ? path.resolve(sourceArg.split('=').slice(1).join('=')) : null;
const source = 'https://0x72.itch.io/dungeontileset-ii';
const repository = 'marceloferreira357/bun-crawler-client';
const revision = '2a00fd56341cb2278bc66350d5f71f4abfadef32';
const packPath = 'public/sprites/0x72_DungeonTilesetII_v1.7';
const rawBase = `https://raw.githubusercontent.com/${repository}/${revision}/${packPath}`;
const licenseRepository = 'series-ai/jam-ready-assets';
const licenseRevision = 'a81264f341ee5cb94df39211e61e8ca35a4e8e16';
const licensePath = '0x72-dungeon-tileset-ii/2D/dungeon/License.txt';
const licenseEvidence = `https://raw.githubusercontent.com/${licenseRepository}/${licenseRevision}/${licensePath}`;
const cc0Text = 'https://raw.githubusercontent.com/spdx/license-list-data/main/text/CC0-1.0.txt';
const digest = bytes => createHash('sha256').update(bytes).digest('hex');

async function download(url) {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(30000) });
      if (!response.ok) throw new Error(`${response.status}: ${url}`);
      return Buffer.from(await response.arrayBuffer());
    } catch (error) {
      if (attempt === 2) throw error;
    }
  }
}

await fs.mkdir(output, { recursive: true });
let names;
if (cache) {
  names = (await fs.readdir(path.join(cache, 'frames'))).filter(file => file.endsWith('.png')).sort();
} else {
  const tree = JSON.parse(await download(`https://api.github.com/repos/${repository}/git/trees/${revision}?recursive=1`));
  names = tree.tree.filter(file => file.type === 'blob' && file.path.startsWith(`${packPath}/frames/`) && file.path.endsWith('.png'))
    .map(file => path.basename(file.path)).sort();
  await fs.writeFile(path.join(output, 'source-readme.txt'), await download(`${rawBase}/README`));
  await fs.writeFile(path.join(output, 'source-license.txt'), await download(licenseEvidence));
  await fs.writeFile(path.join(output, 'CC0-1.0.txt'), await download(cc0Text));
}
if (names.length < 300) throw new Error('Expected the complete DungeonTileset II frame set.');

const frames = [];
for (let start = 0; start < names.length; start += 12) {
  frames.push(...await Promise.all(names.slice(start, start + 12).map(async file => {
    const bytes = cache
      ? await fs.readFile(path.join(cache, 'frames', file))
      : await download(`${rawBase}/frames/${file}`);
    const metadata = await sharp(bytes).metadata();
    return { name: file.slice(0, -4), file, bytes, width: metadata.width, height: metadata.height, sha256: digest(bytes) };
  })));
}

const width = 512;
const gap = 2;
let x = gap, y = gap, rowHeight = 0;
const sprites = {};
const composites = [];
for (const frame of frames) {
  if (x + frame.width + gap > width) {
    x = gap;
    y += rowHeight + gap;
    rowHeight = 0;
  }
  sprites[frame.name] = [x, y, frame.width, frame.height];
  composites.push({ input: frame.bytes, left: x, top: y });
  x += frame.width + gap;
  rowHeight = Math.max(rowHeight, frame.height);
}
const height = Math.ceil((y + rowHeight + gap) / 16) * 16;
const atlas = await sharp({ create: { width, height, channels: 4, background: '#00000000' } })
  .composite(composites).png({ compressionLevel: 9, palette: true, effort: 10 }).toBuffer();
await fs.writeFile(path.join(output, 'atlas.png'), atlas);

const animations = {};
for (const frame of frames) {
  const match = frame.name.match(/^(.*)_anim_f(\d+)$/);
  if (match) (animations[match[1]] ??= []).push(frame.name);
}
for (const animation of Object.values(animations)) {
  animation.sort((a, b) => Number(a.match(/f(\d+)$/)[1]) - Number(b.match(/f(\d+)$/)[1]));
}

const attribution = {
  title: 'DungeonTileset II v1.7',
  creator: '0x72',
  license: 'CC0-1.0',
  source,
  mirror: `https://github.com/${repository}/tree/${revision}/${packPath}`,
  licenseEvidence,
  licenseDeclaration: 'You can use this tileset for whatever you like (CC-0).',
  modifications: 'Repacked the original named PNG frames into a lossless atlas. No resizing or recoloring.',
};
await fs.writeFile(path.join(output, 'atlas.json'), JSON.stringify({
  image: 'atlas.png', width, height,
  ...attribution,
  sprites, animations,
  rendering: { filtering: 'nearest', nativeTileSize: 16, entityAnchor: 'bottom-center', heroFrameSize: [16, 28], bossFrameSize: [32, 36] },
}, null, 2) + '\n');
await fs.writeFile(path.join(output, 'manifest.json'), JSON.stringify({
  ...attribution,
  offline: true,
  atlas: { path: 'pixel-assets/atlas.png', width, height, bytes: atlas.length, sha256: digest(atlas) },
  frameCount: frames.length,
  frames: frames.map(frame => ({ name: frame.name, width: frame.width, height: frame.height, source: `${rawBase}/frames/${frame.file}`, sha256: frame.sha256 })),
  notices: ['pixel-assets/CC0-1.0.txt', 'pixel-assets/source-license.txt', 'pixel-assets/source-readme.txt', 'pixel-assets/CREDITS.md'],
}, null, 2) + '\n');
await fs.writeFile(path.join(output, 'CREDITS.md'), `# Pixel art credits\n\nDungeonTileset II v1.7 by **0x72**, released under **CC0 1.0 Universal**.\n\nOriginal source: ${source}\n\nThe creator's license declaration is: “You can use this tileset for whatever you like (CC-0).” Attribution is optional under CC0; it is preserved here to acknowledge the artist and document provenance.\n\nThe official itch.io page was unavailable from the build environment. The named original PNG frames and original pack README were obtained from this pinned public mirror:\n\n${attribution.mirror}\n\nThe original pack README contains tile setup guidance and no license text. The creator's page declaration was independently preserved by the curated jam-ready-assets library in this pinned license record:\n\n${licenseEvidence}\n\nThat record is included verbatim in source-license.txt. The complete CC0 dedication is included in CC0-1.0.txt (SPDX license-list-data).\n\nChanges: ${attribution.modifications}\n\nAll runtime art is local in atlas.png. atlas.json lists [x, y, width, height] source rectangles by their original frame names. manifest.json records original file SHA-256 hashes and pinned download URLs. No remote requests are needed to play.\n`);
console.log(`Imported ${frames.length} CC0 frames into ${width}×${height} atlas (${atlas.length} bytes).`);
