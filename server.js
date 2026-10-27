import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { WebSocketServer, WebSocket } from 'ws';
import { randomUUID } from 'node:crypto';

const root = fileURLToPath(new URL('./public/', import.meta.url));
const assets = new Map([
  ['/', ['index.html', 'text/html']],
  ['/game.js', ['game.js', 'text/javascript']],
  ['/style.css', ['style.css', 'text/css']],
  ['/vendor/three.js', ['../node_modules/three/build/three.module.js', 'text/javascript']],
  ['/vendor/three.core.js', ['../node_modules/three/build/three.core.js', 'text/javascript']],
]);
export function createGameServer() {
  const players = new Map();
  const server = createServer(async (req, res) => {
    const path = new URL(req.url, 'http://localhost').pathname;
    if (path === '/health') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ ok: true, players: players.size }));
    }
    const asset = assets.get(path);
    if (!asset) { res.writeHead(404); return res.end('Not found'); }
    try {
      const body = await readFile(root + asset[0]);
      res.writeHead(200, { 'Content-Type': asset[1], 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff' });
      res.end(body);
    } catch { res.writeHead(500); res.end('Unable to load asset'); }
  });
  const wss = new WebSocketServer({ server, path: '/multiplayer', maxPayload: 1024 });
  const publicPlayer = p => ({ id: p.id, x: p.x, z: p.z, yaw: p.yaw, color: p.color });
  wss.on('connection', ws => {
    if (players.size >= 64) return ws.close(1013, 'Room full');
    const id = randomUUID();
    const p = { id, x: (Math.random() - .5) * 10, z: (Math.random() - .5) * 10, yaw: 0,
      color: [0x9cff6e, 0x76dfff, 0xffa9e0, 0xffcd69][players.size % 4], input: {}, alive: true };
    players.set(id, p);
    ws.send(JSON.stringify({ type: 'welcome', id, roomSize: 24 }));
    ws.on('pong', () => { p.alive = true; });
    ws.on('message', data => {
      try {
        const m = JSON.parse(data);
        if (m.type !== 'input' || !Number.isFinite(m.yaw)) return;
        p.yaw = m.yaw % (Math.PI * 2);
        p.input = { forward: m.forward === true, backward: m.backward === true, left: m.left === true, right: m.right === true };
      } catch { /* Ignore malformed client messages. */ }
    });
    ws.on('error', () => {});
    ws.on('close', () => players.delete(id));
    ws.playerId = id;
  });
  let previous = performance.now();
  const tick = setInterval(() => {
    const now = performance.now(), dt = Math.min((now - previous) / 1000, .1); previous = now;
    for (const p of players.values()) {
      let x = Number(p.input.right || false) - Number(p.input.left || false);
      let z = Number(p.input.backward || false) - Number(p.input.forward || false);
      const length = Math.hypot(x, z) || 1; x /= length; z /= length;
      p.x = Math.max(-11.55, Math.min(11.55, p.x + (x * Math.cos(p.yaw) + z * Math.sin(p.yaw)) * 5 * dt));
      p.z = Math.max(-11.55, Math.min(11.55, p.z + (z * Math.cos(p.yaw) - x * Math.sin(p.yaw)) * 5 * dt));
    }
    const state = JSON.stringify({ type: 'state', players: [...players.values()].map(publicPlayer) });
    for (const ws of wss.clients) if (ws.readyState === WebSocket.OPEN && ws.bufferedAmount < 65536) ws.send(state);
  }, 1000 / 30);
  const heartbeat = setInterval(() => {
    for (const ws of wss.clients) {
      const p = players.get(ws.playerId);
      if (!p) continue;
      if (!p.alive) { ws.terminate(); continue; }
      p.alive = false; ws.ping();
    }
  }, 15000);
  server.on('close', () => { clearInterval(tick); clearInterval(heartbeat); });
  return { server, wss };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { server, wss } = createGameServer();
  server.listen(Number(process.env.PORT || 3000), '0.0.0.0', () => console.log('Slopthing listening on', server.address().port));
  const stop = () => { for (const ws of wss.clients) ws.terminate(); wss.close(); server.close(); };
  process.on('SIGTERM', stop); process.on('SIGINT', stop);
}
