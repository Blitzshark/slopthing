import fs from "node:fs";
import { MeshoptDecoder } from "../node_modules/three/examples/jsm/libs/meshopt_decoder.module.js";
await MeshoptDecoder.ready;
const [source, imagesDir, output] = process.argv.slice(2);
if (!source || !imagesDir || !output)
  throw Error(
    "Usage: node scripts/pack-courtyard.mjs source.glb webp-directory output.glb",
  );
const file = fs.readFileSync(source),
  len = file.readUInt32LE(12),
  j = JSON.parse(file.subarray(20, 20 + len)),
  bin = file.subarray(28 + len),
  chunks = [];
let offset = 0;
function append(data) {
  while (offset % 4) {
    chunks.push(Buffer.alloc(1));
    offset++;
  }
  const start = offset;
  chunks.push(Buffer.from(data));
  offset += data.length;
  return start;
}
const images = new Map(j.images.map((im, i) => [im.bufferView, i]));
for (let i = 0; i < j.bufferViews.length; i++) {
  const v = j.bufferViews[i],
    ext = v.extensions?.EXT_meshopt_compression;
  if (images.has(i)) {
    const data = fs.readFileSync(`${imagesDir}/${images.get(i)}.webp`);
    v.buffer = 0;
    v.byteOffset = append(data);
    v.byteLength = data.length;
  } else if (ext) {
    const data = new Uint8Array(v.byteLength);
    MeshoptDecoder.decodeGltfBuffer(
      data,
      ext.count,
      ext.byteStride,
      bin.subarray(ext.byteOffset, ext.byteOffset + ext.byteLength),
      ext.mode,
      ext.filter,
    );
    v.buffer = 0;
    v.byteOffset = append(data);
    delete v.extensions;
  } else if (v.buffer === 0) {
    const data = bin.subarray(
      v.byteOffset || 0,
      (v.byteOffset || 0) + v.byteLength,
    );
    v.byteOffset = append(data);
  }
}
for (const im of j.images) {
  im.mimeType = "image/webp";
  delete im.uri;
}
for (const t of j.textures) {
  const source = t.extensions?.KHR_texture_basisu?.source;
  if (source !== undefined) {
    t.extensions = { EXT_texture_webp: { source } };
    delete t.source;
  }
}
j.extensionsRequired = ["EXT_texture_webp"];
j.extensionsUsed = ["EXT_texture_webp"];
j.buffers = [{ byteLength: offset }];
while (offset % 4) {
  chunks.push(Buffer.alloc(1));
  offset++;
}
const binary = Buffer.concat(chunks);
let json = Buffer.from(JSON.stringify(j));
json = Buffer.concat([json, Buffer.alloc((4 - (json.length % 4)) % 4, 32)]);
const head = Buffer.alloc(20);
head.writeUInt32LE(0x46546c67, 0);
head.writeUInt32LE(2, 4);
head.writeUInt32LE(28 + json.length + binary.length, 8);
head.writeUInt32LE(json.length, 12);
head.writeUInt32LE(0x4e4f534a, 16);
const bh = Buffer.alloc(8);
bh.writeUInt32LE(binary.length);
bh.writeUInt32LE(0x004e4942, 4);
fs.writeFileSync(output, Buffer.concat([head, json, bh, binary]));
console.log(
  "packed bytes",
  28 + json.length + binary.length,
  "original",
  file.length,
);
