import http from 'node:http';
import path from 'node:path';
import {readFile} from 'node:fs/promises';
const root=path.resolve('dist');
const types={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png','.gz':'application/gzip','.wasm':'application/wasm'};
http.createServer(async(req,res)=>{
 const url=new URL(req.url,'http://127.0.0.1');
 if(url.pathname==='/'){res.writeHead(302,{Location:'/can-i-eat/'}).end();return}
 if(!url.pathname.startsWith('/can-i-eat/')){res.writeHead(404).end();return}
 const file=path.resolve(root,decodeURIComponent(url.pathname.slice('/can-i-eat/'.length))||'index.html');
 if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return}
 try{const data=await readFile(file);res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream'}).end(data)}catch{res.writeHead(404).end()}
}).listen(4180,'127.0.0.1');
