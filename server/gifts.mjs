const maxSealedBytes = 780 * 1024;
const idPattern = /^[a-zA-Z0-9_-]{32}$/;
const privacy = {'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'};
const encoded = b => btoa(String.fromCharCode(...b)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
export async function idFor(bytes) {
  return encoded(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)).slice(0,24));
}
async function readBounded(request, limit=maxSealedBytes) {
  if (+request.headers.get('content-length') > limit) throw new RangeError();
  if (!request.body) return new Uint8Array();
  const reader=request.body.getReader(),chunks=[];
  let length=0;
  while(true){
    const {value,done}=await reader.read();if(done)break;
    length+=value.byteLength;
    if(length>limit){await reader.cancel();throw new RangeError();}
    chunks.push(value);
  }
  const data=new Uint8Array(length);let index=0;
  for(const part of chunks){data.set(part,index);index+=part.length;}
  return data;
}
export async function giftAPI(request, env) {
  const url=new URL(request.url);
  const headers={...privacy,'Access-Control-Allow-Origin':'*','Access-Control-Allow-Methods':'GET, HEAD, POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type','Access-Control-Max-Age':'86400'};
  const json=(body,status)=>Response.json(body,{status,headers});
  if(request.method==='OPTIONS')return new Response(null,{status:204,headers});
  if(!env.GIFTS)return json({error:'storage unavailable'},503);
  if(url.pathname==='/api/gifts' && request.method==='POST'){
    if((request.headers.get('content-type')||'').split(';')[0].toLowerCase()!=='application/octet-stream')return json({error:'format'},415);
    let data;
    try{data=await readBounded(request);}catch(e){return json({error:e instanceof RangeError?'size':'body'},e instanceof RangeError?413:400);}
    if(data.length<33 || data[0]!==83 || data[1]!==76 || data[2]!==1)return json({error:'format'},400);
    const id=await idFor(data);
    try{
      const key='sealed/v1/'+id;
      if(!await env.GIFTS.head(key))await env.GIFTS.put(key,data,{httpMetadata:{contentType:'application/octet-stream'}});
      return json({id},201);
    }catch{return json({error:'temporarily unavailable'},503);}
  }
  if(url.pathname.startsWith('/api/gifts/') && ['GET','HEAD'].includes(request.method)){
    const id=url.pathname.slice('/api/gifts/'.length);
    if(!idPattern.test(id))return json({error:'missing'},404);
    try{
      const key='sealed/v1/'+id;
      const file=request.method==='HEAD'?await env.GIFTS.head(key):await env.GIFTS.get(key);
      if(!file)return json({error:'missing'},404);
      return new Response(request.method==='HEAD'?null:file.body,{headers:{...headers,'Content-Type':'application/octet-stream','Content-Length':String(file.size)}});
    }catch{return json({error:'temporarily unavailable'},503);}
  }
  return json({error:'not found'},404);
}
