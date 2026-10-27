import * as THREE from '/vendor/three.js';
const canvas = document.querySelector('#world');
const status = document.querySelector('#status'), join = document.querySelector('#join');
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true }); }
catch { status.textContent = 'This browser needs WebGL to enter the room.'; throw new Error('WebGL unavailable'); }
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
const scene = new THREE.Scene();
scene.background = new THREE.Color('#151f19');
scene.fog = new THREE.Fog('#26362b', 15, 42);
const camera = new THREE.PerspectiveCamera(75, innerWidth / innerHeight, .05, 80);
camera.rotation.order = 'YXZ'; camera.position.set(7, 1.65, 9); camera.rotation.y = .6;
scene.add(new THREE.HemisphereLight(0xdaefce, 0x273326, 2.5));
const light = new THREE.DirectionalLight(0xf0ffd8, 3);light.position.set(3, 7, 2);light.castShadow = true;
light.shadow.mapSize.set(2048,2048);Object.assign(light.shadow.camera,{left:-15,right:15,top:15,bottom:-15});scene.add(light);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(24,24),new THREE.MeshStandardMaterial({color:0x566650,roughness:.95}));floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;scene.add(floor);
const grid = new THREE.GridHelper(24,24,0x849278,0x65745c);grid.position.y=.008;scene.add(grid);
function box(w,h,d,x,y,z,color){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshStandardMaterial({color,roughness:.9}));m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;scene.add(m);return m;}
box(24.4,6,.3,0,3,-12,0x84917a);box(24.4,6,.3,0,3,12,0x84917a);box(.3,6,24,-12,3,0,0x718267);box(.3,6,24,12,3,0,0x718267);box(24,.2,24,0,6,0,0x65765b);
for(let i=-10;i<=10;i+=4){box(.04,5.8,.03,i,3,-11.83,0x69795f);box(.04,5.8,.03,i,3,11.83,0x69795f);}
for (const z of [-7,0,7]) { const strip=box(9,.025,.18,0,5.88,z,0xe5ffd0);strip.material.emissive.set(0xbaff86);strip.material.emissiveIntensity=2; }
const labelCanvas=document.createElement('canvas');labelCanvas.width=1024;labelCanvas.height=256;const ctx=labelCanvas.getContext('2d');ctx.fillStyle='#b9c8a9';ctx.font='bold 145px Arial';ctx.fillText('THE BOX',30,170);const label=new THREE.Mesh(new THREE.PlaneGeometry(6,1.5),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(labelCanvas),transparent:true}));label.position.set(0,3.5,-11.82);scene.add(label);
const peers=new Map(),keys=new Set();let selfId=null, socket, yaw=.6,pitch=0,retryTimer;
function input(){if(socket?.readyState===WebSocket.OPEN)socket.send(JSON.stringify({type:'input',yaw,forward:keys.has('KeyW')||keys.has('ArrowUp'),backward:keys.has('KeyS')||keys.has('ArrowDown'),left:keys.has('KeyA')||keys.has('ArrowLeft'),right:keys.has('KeyD')||keys.has('ArrowRight')}));}
function release(){keys.clear();input();}
function connect(){
  socket=new WebSocket(`${location.protocol==='https:'?'wss:':'ws:'}//${location.host}/multiplayer`);
  socket.addEventListener('message',event=>{
    const m=JSON.parse(event.data);
    if(m.type==='welcome'){selfId=m.id;join.disabled=false;join.innerHTML='ENTER THE BOX <span>↗</span>';status.textContent='Connected. Click to enter · invite friends with this page’s URL.';}
    if(m.type!=='state')return;
    document.querySelector('#population').textContent=`${m.players.length} ONLINE`;
    const ids=new Set(m.players.map(p=>p.id));
    for(const [id,peer] of peers)if(!ids.has(id)){scene.remove(peer.mesh);peer.mesh.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});peers.delete(id);}
    for(const p of m.players){
      if(p.id===selfId){target.set(p.x,1.65,p.z);continue;}
      let peer=peers.get(p.id);
      if(!peer){const mesh=new THREE.Group();const material=new THREE.MeshStandardMaterial({color:p.color,roughness:.55});const body=new THREE.Mesh(new THREE.CapsuleGeometry(.3,.75,4,10),material);body.position.y=.85;body.castShadow=true;mesh.add(body);const visor=new THREE.Mesh(new THREE.BoxGeometry(.42,.14,.12),new THREE.MeshStandardMaterial({color:0x1c2a23}));visor.position.set(0,1.37,-.24);mesh.add(visor);scene.add(mesh);mesh.position.set(p.x,0,p.z);peer={mesh,target:new THREE.Vector3(),yaw:p.yaw};peers.set(p.id,peer);}
      peer.target.set(p.x,0,p.z);peer.yaw=p.yaw;
    }
  });
  socket.addEventListener('close',()=>{release();selfId=null;join.disabled=true;join.textContent='RECONNECTING…';status.textContent='Connection lost. Trying to rejoin…';document.exitPointerLock?.();clearTimeout(retryTimer);retryTimer=setTimeout(connect,2000);});
  socket.addEventListener('error',()=>{status.textContent='Unable to connect. Check your connection or try again shortly.';});
}
const target=camera.position.clone();
join.addEventListener('click',async()=>{try{await canvas.requestPointerLock();}catch{status.textContent='Mouse capture was blocked. Click Enter to try again.';}});
document.addEventListener('pointerlockchange',()=>{document.body.classList.toggle('playing',document.pointerLockElement===canvas);release();});
document.addEventListener('mousemove',e=>{if(document.pointerLockElement!==canvas)return;yaw-=e.movementX*.002;pitch=THREE.MathUtils.clamp(pitch-e.movementY*.002,-1.5,1.5);});
document.addEventListener('keydown',e=>{if(e.code==='Escape'){document.exitPointerLock?.();release();return;}if(document.pointerLockElement===canvas&&['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code)){e.preventDefault();keys.add(e.code);}});
document.addEventListener('keyup',e=>keys.delete(e.code));window.addEventListener('blur',release);document.addEventListener('visibilitychange',()=>{if(document.hidden)release();});
setInterval(input,1000/30);
window.addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);});renderer.setSize(innerWidth,innerHeight);
let previous=performance.now();
function frame(now){const dt=Math.min((now-previous)/1000,.1);previous=now;const alpha=1-Math.exp(-22*dt);if(selfId)camera.position.lerp(target,alpha);camera.rotation.set(pitch,yaw,0);for(const peer of peers.values()){peer.mesh.position.lerp(peer.target,alpha);peer.mesh.rotation.y=peer.yaw;}document.querySelector('#coordinates').textContent=`X ${camera.position.x.toFixed(1)}   Z ${camera.position.z.toFixed(1)}`;renderer.render(scene,camera);requestAnimationFrame(frame);}requestAnimationFrame(frame);connect();
