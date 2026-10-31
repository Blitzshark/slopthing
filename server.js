import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
export function createGameServer(){
 const server=createServer(async(req,res)=>{
  const path=req.url?.split('?')[0];
  if(path==='/health') {res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify({ok:true,version:'7.0.0',game:null}));return;}
  if(path!=='/') {res.writeHead(404);res.end('Not found');return;}
  try{const html=await readFile(new URL('./public/index.html',import.meta.url));res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(html);}catch{res.writeHead(503);res.end('Unavailable');}
 });
 return {server,close:()=>new Promise(resolve=>server.close(resolve))};
}
if(process.argv[1]===fileURLToPath(import.meta.url)){const{server}=createGameServer();server.listen(Number(process.env.PORT)||3000,'0.0.0.0');}
