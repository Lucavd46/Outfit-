import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
const root=resolve(import.meta.dirname);
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png','.svg':'image/svg+xml'};
http.createServer(async(req,res)=>{
 try {
  const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
  const path=resolve(root,'.'+(pathname==='/'?'/index.html':pathname));
  if(!path.startsWith(root+sep)||!['/index.html','/styles.css','/manifest.webmanifest','/sw.js','/icon.png','/icon-192.png'].includes(pathname)&&!pathname.startsWith('/src/')&&pathname!=='/') throw Error('Not found');
  if(!(await stat(path)).isFile())throw Error('Not found');
  res.writeHead(200,{'Content-Type':types[extname(path)]||'application/octet-stream','X-Content-Type-Options':'nosniff'});res.end(await readFile(path));
 }catch{res.writeHead(404);res.end('Not found')}
}).listen(Number(process.env.PORT)||4173,'0.0.0.0',()=>console.log('FIT STUDIO: http://localhost:'+ (process.env.PORT||4173)));
