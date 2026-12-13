import {createServer} from 'node:http';
import {mkdir,readFile,writeFile,stat,link,unlink} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {Readable} from 'node:stream';
import {join} from 'node:path';
import worker from '../dist/server/index.js';
const directory=new URL('../.preview-data/',import.meta.url).pathname;
await mkdir(directory,{recursive:true});
function localPath(key){if(!/^(sealed\/v1|letters\/v2)\/[a-zA-Z\d_-]{32}$/.test(key))throw Error();return join(directory,key.startsWith('letters/')?'v2-'+key.split('/').pop():key.split('/').pop());}
const local={
  async head(key){try{const path=localPath(key),st=await stat(path);if(!key.startsWith('letters/'))return {size:st.size};const data=await readFile(path);return {size:data.length-32,customMetadata:{digest:data.subarray(0,32).toString()}};}catch{return null;}},
  async get(key){try{const data=await readFile(localPath(key)),body=key.startsWith('letters/')?data.subarray(32):data;return {body,size:body.length};}catch{return null;}},
  async put(key,body,opt={}){
    const path=localPath(key),bytes=opt.customMetadata?Buffer.concat([Buffer.from(opt.customMetadata.digest),Buffer.from(body)]):body;
    if(!opt.onlyIf){await writeFile(path,bytes);return {size:bytes.length};}
    const tmp=path+'-'+randomUUID();await writeFile(tmp,bytes);
    try{await link(tmp,path);return {size:bytes.length};}catch(e){if(e.code==='EEXIST')return null;throw e;}finally{await unlink(tmp);}
  }};
const options=process.argv.slice(2);const index=options.indexOf('--port');const port=Number(process.env.PORT || (index>=0?options[index+1]:5173));
createServer(async(req,res)=>{try{
  const incoming=new Request('http://'+req.headers.host+req.url,{method:req.method,headers:req.headers,...(!['GET','HEAD'].includes(req.method)?{body:Readable.toWeb(req),duplex:'half'}:{})});
  const out=await worker.fetch(incoming,{GIFTS:local});
  res.writeHead(out.status,Object.fromEntries(out.headers));res.end(Buffer.from(await out.arrayBuffer()));
}catch{res.writeHead(500);res.end();}}).listen(port,'0.0.0.0',()=>console.log('Ready on '+port));
