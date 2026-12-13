// New letters use a random bearer link. Its high-entropy token derives an opaque storage
// key and a separate encryption key. A recipient loads the entire gift with one GET.
const letterLimit=1560*1024;
const textEncoder=new TextEncoder(), textDecoder=new TextDecoder('utf-8',{fatal:true});
const publicAPI={...privacy,'Access-Control-Allow-Origin':'*','Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type','Access-Control-Max-Age':'86400'};
function giftError(reason,status){return Object.assign(new Error(reason),{code:status});}
function checkedGift(raw){
  if(!raw||typeof raw!=='object'||raw.v!==1||typeof raw.photo!=='string'||raw.photo.length>1420000
    || !/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+=*$/.test(raw.photo)
    || typeof raw.to!=='string'||raw.to.length>32||typeof raw.from!=='string'||raw.from.length>32
    ||typeof raw.letter!=='string'||!raw.letter.trim()||raw.letter.length>1600)throw giftError('invalid',422);
  return {v:1,photo:raw.photo,to:raw.to,from:raw.from,letter:raw.letter};
}
async function letterKeys(token){
  const hash=domain=>crypto.subtle.digest('SHA-256',textEncoder.encode('Snowletter/2/'+domain+'/'+token));
  const [lookup,secret]=await Promise.all([hash('location'),hash('encryption')]);
  const key=await crypto.subtle.importKey('raw',secret,'AES-GCM',false,['encrypt','decrypt']);
  return {path:'letters/v2/'+encoded(new Uint8Array(lookup).slice(0,24)),key};
}
async function storeLetter(env,token,gift){
  if(!env.GIFTS)throw giftError('storage',503);
  const {path,key}=await letterKeys(token);
  const plain=textEncoder.encode(JSON.stringify(gift)),iv=crypto.getRandomValues(new Uint8Array(12));
  const digest=await idFor(plain);
  const same=existing=>{if(existing?.customMetadata?.digest!==digest)throw giftError('conflict',409);};
  const existing=await env.GIFTS.head(path);
  if(existing){same(existing);return;}
  const ciphertext=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},key,plain));
  const bytes=new Uint8Array(12+ciphertext.length);bytes.set(iv);bytes.set(ciphertext,12);
  const put=await env.GIFTS.put(path,bytes,{onlyIf:{etagDoesNotMatch:'*'},customMetadata:{digest},httpMetadata:{contentType:'application/octet-stream'}});
  if(!put)same(await env.GIFTS.head(path));
}
async function getLetter(env,token){
  if(!env.GIFTS)throw giftError('storage',503);
  const {path,key}=await letterKeys(token),obj=await env.GIFTS.get(path);
  if(!obj)throw giftError('missing',404);
  const sealed=new Uint8Array(await new Response(obj.body).arrayBuffer());
  const bytes=await crypto.subtle.decrypt({name:'AES-GCM',iv:sealed.subarray(0,12)},key,sealed.subarray(12));
  return checkedGift(JSON.parse(textDecoder.decode(bytes)));
}
const errorText={invalid:'照片或贺卡内容有误，请返回制作页重新选择。',format:'无法读取表单，请返回制作页重试。',size:'照片太大，请选一张较小的照片再试。',missing:'没有找到这份礼物，请联系寄信人核对链接。',conflict:'这份礼物已经封存，请回到制作页重新生成。',storage:'邮局暂时没能读取或保存礼物，请稍后重试。'};
async function publishLetter(request,env,form=false){
  if(request.method==='OPTIONS')return new Response(null,{status:204,headers:publicAPI});
  if(request.method!=='POST')return new Response(null,{status:405,headers:publicAPI});
  let draft;
  try{
    const ct=(request.headers.get('content-type')||'').split(';')[0];
    if(form?ct!=='application/x-www-form-urlencoded':!['application/json','text/plain'].includes(ct))throw giftError('format',415);
    let s=textDecoder.decode(await readBounded(request,form?letterLimit*3:letterLimit));
    if(form)s=new URLSearchParams(s).get('parcel')||'';
    try{draft=JSON.parse(s);}catch{throw giftError('format',400);}
    const gift=checkedGift(draft?.gift);
    const token=draft.ticket==null?encoded(crypto.getRandomValues(new Uint8Array(24))):draft.ticket;
    if(typeof token!=='string'||!idPattern.test(token))throw giftError('format',400);
    await storeLetter(env,token,gift);
    if(form)return new Response(null,{status:303,headers:{...privacy,Location:'/sent/'+token}});
    return Response.json({path:'/s/'+token},{status:201,headers:publicAPI});
  }catch(e){
    const status=e instanceof RangeError?413:e.code||503,reason=status===413?'size':e.code?e.message:'storage';
    if(form)return giftPage(request,{error:reason},status);
    return Response.json({error:reason},{status,headers:publicAPI});
  }
}
