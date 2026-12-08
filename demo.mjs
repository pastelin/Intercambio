import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {createHandler,memoryRepo} from './lib/game.mjs';
const handler=createHandler(memoryRepo());
const files={'/':['index.html','text/html'],'/app.js':['app.js','text/javascript'],'/style.css':['style.css','text/css']};
createServer(async(req,res)=>{try{const path=new URL(req.url,'http://localhost').pathname;if(path==='/api/exchange'){const chunks=[];for await(const chunk of req)chunks.push(chunk);const request=new Request('http://localhost/api/exchange',{method:req.method,headers:req.headers,...(req.method==='POST'?{body:Buffer.concat(chunks)}:{})});const result=await handler(request);res.writeHead(result.status,Object.fromEntries(result.headers));res.end(Buffer.from(await result.arrayBuffer()));return;}if(!files[path]){res.writeHead(404);res.end();return;}const [file,type]=files[path];res.writeHead(200,{'Content-Type':type+'; charset=utf-8'});res.end(await readFile(new URL('./public/'+file,import.meta.url)));}catch(e){console.error(e);res.writeHead(500);res.end('Error');}}).listen(8888,'127.0.0.1',()=>console.log('Demo local: http://localhost:8888 (datos en memoria; se borran al cerrar)'));
