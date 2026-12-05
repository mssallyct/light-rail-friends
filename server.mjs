// Loopback-only development adapter. Never include this identity shim in deployment.
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {handleMemberApi} from './worker/member-api.js';
import {createDatabase} from './tests/helpers/sqlite-d1.mjs';

const project=path.dirname(fileURLToPath(import.meta.url));
const root=path.join(project,'dist');
const origin='http://127.0.0.1:4173';
await fs.mkdir(path.join(project,'.local'),{recursive:true});
const DB=createDatabase(path.join(project,'.local/member-preview.sqlite'));
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.webmanifest':'application/manifest+json','.webp':'image/webp','.png':'image/png'};
const server=http.createServer(async(req,res)=>{
 try{
  if(req.headers.host!=='127.0.0.1:4173'){res.writeHead(403);res.end('Use the loopback preview URL');return;}
  const url=new URL(req.url,origin),pathname=decodeURIComponent(url.pathname);
  if(pathname.startsWith('/api/')){
   const headers=new Headers();for(const [key,value] of Object.entries(req.headers))if(typeof value==='string')headers.set(key,value);
   headers.set('oai-authenticated-user-id','local-preview');headers.set('oai-authenticated-user-email','preview@example.test');
   headers.set('oai-authenticated-user-full-name',encodeURIComponent('本機預覽會員'));headers.set('oai-authenticated-user-full-name-encoding','percent-encoded-utf-8');
   const chunks=[];let size=0;
   for await(const chunk of req){size+=chunk.length;if(size>2048){res.writeHead(413);res.end('Payload too large');return;}chunks.push(chunk);}
   const request=new Request(url,{method:req.method,headers,...(!['GET','HEAD'].includes(req.method)?{body:Buffer.concat(chunks)}:{})});
   const response=await handleMemberApi(request,{DB});res.writeHead(response.status,Object.fromEntries(response.headers));res.end(Buffer.from(await response.arrayBuffer()));return;
  }
  if(!['GET','HEAD'].includes(req.method)){res.writeHead(405,{'Allow':'GET, HEAD'});res.end();return;}
  const target=path.resolve(root,'.'+pathname+(pathname.endsWith('/')?'index.html':''));
  if(!target.startsWith(root+path.sep)||pathname.split('/').some(part=>part.startsWith('.'))||pathname.startsWith('/server/')||!mime[path.extname(target)]){res.writeHead(404);res.end('Not found');return;}
  const data=await fs.readFile(target);res.writeHead(200,{'Content-Type':mime[path.extname(target)],'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'});res.end(req.method==='HEAD'?null:data);
 }catch(error){res.writeHead(error.code==='ENOENT'?404:500);res.end('Preview request failed');}
});
server.listen(4173,'127.0.0.1',()=>console.log(`Local preview: ${origin} (separate local member database)`));
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>server.close(()=>{DB.close();process.exit(0);}));
