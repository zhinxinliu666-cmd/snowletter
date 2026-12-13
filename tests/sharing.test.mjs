import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../dist/server/index.js';
const publicRoot='https://snowletter.example',foreign='https://attachment.example';
const photo='data:image/jpeg;base64,/9j/2Q==';
const sample={v:1,photo,to:'冬雪',from:'寄信人',letter:'第一行 🎄\n<写给朋友> & 平安。'};
function setup(){
  const objects=new Map();
  const bucket={
    async head(k){return objects.get(k)||null;},async get(k){return objects.get(k)||null;},
    async put(k,b,o){if(o.onlyIf && objects.has(k))return null;
      const row={body:Uint8Array.from(b),size:b.length,customMetadata:o.customMetadata};objects.set(k,row);return row;}};
  const run=(path,options={})=>worker.fetch(new Request(publicRoot+path,options),{GIFTS:bucket});
  return {run,objects};
}
function post(gift,ticket,origin,form=false){
  const parcel=JSON.stringify({ticket,gift});
  return {method:'POST',headers:{Origin:origin,'Content-Type':form?'application/x-www-form-urlencoded':'text/plain;charset=UTF-8'},
    body:form?new URLSearchParams({parcel}):parcel};
}
const ticket='b'.repeat(32);
test('an anonymous embedded sender and a fresh recipient can share without a hash or a second API fetch',async()=>{
  const {run,objects}=setup();
  for(const origin of [foreign,'null']){
    const result=await run('/api/letters',post(sample,ticket,origin));assert.equal(result.status,201);
    assert.equal(result.headers.get('Access-Control-Allow-Origin'),'*');assert.deepEqual(await result.json(),{path:'/s/'+ticket});
  }
  assert.equal(objects.size,1);const [[locator,row]]=objects;
  assert.ok(!locator.includes(ticket));assert.ok(!Buffer.from(row.body).includes(Buffer.from(sample.letter)));
  const recipient=await run('/s/'+ticket);assert.equal(recipient.status,200);
  const embedded=(await recipient.text()).match(/<script type="application\/json" id="enclosed">([^<]+)<\/script>/);
  assert.deepEqual(JSON.parse(embedded[1]),sample);assert.equal(recipient.headers.get('Referrer-Policy'),'no-referrer');
});
test('the browser form fallback redirects to a share receipt with the original draft and live URL',async()=>{
  const {run}=setup();const result=await run('/make',post(sample,ticket,'null',true));
  assert.equal(result.status,303);assert.equal(result.headers.get('Location'),'/sent/'+ticket);
  const html=await(await run(result.headers.get('Location'))).text(),match=html.match(/<script type="application\/json" id="enclosed">([^<]+)<\/script>/);
  assert.equal(JSON.parse(match[1]).receipt,ticket);assert.deepEqual(JSON.parse(match[1]).gift,sample);
});
test('retries preserve gifts, conflicting edits cannot replace one, missing links are distinguishable',async()=>{
  const {run}=setup();const write=()=>run('/api/letters',post(sample,ticket,foreign));
  assert.deepEqual((await Promise.all([write(),write()])).map(x=>x.status),[201,201]);
  assert.equal((await run('/api/letters',post({...sample,letter:'其他内容'},ticket,foreign))).status,409);
  assert.equal((await run('/s/'+'x'.repeat(32))).status,404);
  assert.equal((await run('/api/letters',post({...sample,letter:'  '},ticket,foreign))).status,422);
  assert.equal((await run('/api/letters',{method:'POST',headers:{'Content-Type':'text/plain'},body:'x'.repeat(1600000)})).status,413);
});
test('legacy encrypted gift APIs accept file and preview origins; legacy recipient URL still resolves',async()=>{
  const {run}=setup(),packet=new Uint8Array(70);packet.set([83,76,1]);
  const res=await run('/api/gifts',{method:'POST',headers:{Origin:foreign,'Content-Type':'application/octet-stream'},body:packet});
  assert.equal(res.status,201);const {id}=await res.json(),get=await run('/api/gifts/'+id,{headers:{Origin:'null'}});
  assert.equal(get.status,200);assert.deepEqual(new Uint8Array(await get.arrayBuffer()),packet);
  assert.equal((await run('/g/'+id)).status,200);
});
test('long notes can use the original website form without substituting the image',async()=>{
  const {run}=setup(),draft={...sample,letter:'愿你快乐。'.repeat(55)};
  const sent=await run('/make',post(draft,ticket,foreign,true));
  assert.equal(sent.status,303);
  const receipt=await run(sent.headers.get('Location'));
  const text=await receipt.text(),embedded=text.match(/<script type="application\/json" id="enclosed">([^<]+)<\/script>/);
  assert.deepEqual(JSON.parse(embedded[1]).gift,draft);
});
