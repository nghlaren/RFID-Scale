import http from 'node:http';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.dirname(fileURLToPath(import.meta.url));
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.txt':'text/plain; charset=utf-8','.ttf':'font/ttf'};
const server=http.createServer(async(req,res)=>{
 try{
  const name=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
  if(name==='/health') {res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'});return res.end(JSON.stringify({app:'rfid-scale-f103',version:1}));}
  const file=path.resolve(root,'.'+(name==='/'?'/index.html':name));
  if(!file.startsWith(root+path.sep)||!['.html','.css','.js','.svg','.txt','.ttf'].includes(path.extname(file))) {res.writeHead(403);return res.end();}
  const data=await readFile(file);
  res.writeHead(200,{'Content-Type':types[path.extname(file)],'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'self'; connect-src 'self'; style-src 'self'; script-src 'self'; img-src 'self' data:; object-src 'none'; frame-ancestors 'none'"});res.end(data);
 }catch{res.writeHead(404);res.end('Not found');}
});
server.on('error',e=>{console.error('Khong mo duoc cong 8766:',e.message);process.exitCode=1;});
server.listen(8766,'127.0.0.1',()=>console.log('RFID Scale: http://127.0.0.1:8766 — Ctrl+C de dung.'));
