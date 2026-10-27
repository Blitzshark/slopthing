import test from 'node:test';
import assert from 'node:assert/strict';
import { WebSocket } from 'ws';
import { createGameServer } from '../server.js';

const waitFor = (ws, predicate) => new Promise((resolve,reject) => {
  const timer=setTimeout(()=>{ws.off('message',receive);reject(new Error('Timed out waiting for game state'));},2500);
  function receive(data){const message=JSON.parse(data);if(predicate(message)){clearTimeout(timer);ws.off('message',receive);resolve(message);}}
  ws.on('message',receive);
});
test('serves game assets and synchronizes movement, wall bounds, and disconnects',async t=>{
  const {server,wss}=createGameServer();
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  t.after(async()=>{for(const ws of wss.clients)ws.terminate();wss.close();await new Promise(resolve=>server.close(resolve));});
  const origin=`http://127.0.0.1:${server.address().port}`;
  for(const path of ['/','/game.js','/style.css','/vendor/three.js','/vendor/three.core.js'])assert.equal((await fetch(origin+path)).status,200);
  assert.equal((await fetch(origin+'/missing')).status,404);
  const a=new WebSocket(origin.replace('http','ws')+'/multiplayer');
  const welcome=await waitFor(a,m=>m.type==='welcome');
  const b=new WebSocket(origin.replace('http','ws')+'/multiplayer');
  await waitFor(b,m=>m.type==='welcome');
  const initial=await waitFor(b,m=>m.type==='state'&&m.players.length===2);
  const start=initial.players.find(p=>p.id===welcome.id);
  a.send(JSON.stringify({type:'input',forward:true,yaw:0}));
  const moved=await waitFor(b,m=>m.type==='state'&&m.players.some(p=>p.id===welcome.id&&p.z<start.z-.5));
  assert.ok(Math.abs(moved.players.find(p=>p.id===welcome.id).x-start.x)<.01);
  a.send('{bad json');a.send(JSON.stringify({type:'input',yaw:'invalid'}));
  // Keep moving toward a wall, exercising server-side collision rather than trusting a client position.
  await new Promise(resolve=>setTimeout(resolve,3600));
  const bounded=await waitFor(b,m=>m.type==='state');
  const player=bounded.players.find(p=>p.id===welcome.id);
  assert.equal(player.z,-11.55);
  a.close();await waitFor(b,m=>m.type==='state'&&m.players.length===1);
  assert.equal((await (await fetch(origin+'/health')).json()).players,1);
  b.close();
});
