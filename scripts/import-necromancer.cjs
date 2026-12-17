"use strict";
// Append Kenney's unmodified native character without moving existing atlas frames.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto'), sharp = require('sharp');
(async () => {
  const dir = path.join(__dirname, '../public/pixel-assets'), asset = path.join(dir, 'necromancer');
  const atlas = JSON.parse(fs.readFileSync(path.join(dir, 'atlas.json'))), manifest = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'))), source = JSON.parse(fs.readFileSync(path.join(asset, 'manifest.json')));
  const bytes = fs.readFileSync(path.join(asset, 'kenney-reaper.png')), sha = b => crypto.createHash('sha256').update(b).digest('hex');
  if (sha(bytes) !== source.frames[0].sha256) throw Error('Necromancer source hash mismatch');
  const height = atlas.sprites.kenney_necro ? atlas.sprites.kenney_necro[1] : atlas.height;
  const base = await sharp(path.join(dir, 'atlas.png')).extract({left:0, top:0, width:atlas.width, height}).png().toBuffer();
  const output = await sharp({create:{width:atlas.width,height:height+16,channels:4,background:'#00000000'}}).composite([{input:base,left:0,top:0},{input:bytes,left:0,top:height}]).png({compressionLevel:9}).toBuffer();
  atlas.height = height + 16; atlas.sprites.kenney_necro = [0,height,16,16];
  atlas.additionalAssets = [{title:source.title,creator:'Kenney',source:source.source,license:'CC0-1.0',manifest:'necromancer/manifest.json'}];
  atlas.rendering.necromancerFrameSize = [16,16];
  manifest.frames = manifest.frames.filter(frame => frame.name !== 'kenney_necro');
  manifest.frames.push({...source.frames[0],name:'kenney_necro'});
  manifest.frameCount = Object.keys(atlas.sprites).length;
  manifest.atlas = {path:'pixel-assets/atlas.png',width:atlas.width,height:atlas.height,bytes:output.length,sha256:sha(output)};
  manifest.additionalAssets = atlas.additionalAssets;
  fs.writeFileSync(path.join(dir,'atlas.png'),output);
  fs.writeFileSync(path.join(dir,'atlas.json'),JSON.stringify(atlas,null,2)+'\n');
  fs.writeFileSync(path.join(dir,'manifest.json'),JSON.stringify(manifest,null,2)+'\n');
  console.log('Packed native Kenney character; existing frame coordinates retained.');
})().catch(error => {console.error(error);process.exitCode=1;});
