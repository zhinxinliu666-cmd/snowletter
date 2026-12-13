import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import vm from 'node:vm';
import worker from '../dist/server/index.js';

const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const api=vm.runInNewContext(read('web/delivery.js')+'\n'+read('web/portable.js')+
  '\n;({delivery:SLDelivery,portable:SLPortable})',{TextEncoder,TextDecoder,crypto,btoa,atob,Uint8Array});
const sample='bundled-photo',base='https://account.github.io/snowletter/';
const gift={v:1,photo:sample,letter:'冬日快乐！🎄',from:'北风',to:'冬雪'};

test('only the self-contained website is published under the repository path',()=>{
  assert.deepEqual(readdirSync(new URL('../dist/pages/',import.meta.url)),['index.html']);
  const page=read('dist/pages/index.html');
  assert.ok(page.includes('<meta name="snowletter-host" content="pages">'));
  assert.ok(page.includes('id="enclosed">null</script>'));
  assert.doesNotMatch(page,/@@asset:|<script[^>]+ src=|appgprj_|\.preview-data/);
  assert.ok(page.includes('SLDelivery.seal(')&&page.includes('SLDelivery.open('));
});
test('a short greeting round trips under a GitHub project URL without server routes',()=>{
  const link=new URL(api.portable.link(gift,sample,base,'#s.'));
  assert.equal(link.origin+link.pathname+link.search,base);
  const route=api.delivery.route(link.hash);
  assert.equal(route.type,'sample');
  assert.deepEqual({...api.portable.read(route.payload,sample)},gift);
  assert.equal(api.delivery.route('#g.incomplete').type,'invalid');
  assert.equal(api.delivery.route('').type,'edit');
  assert.equal(api.delivery.route('#example').type,'example');
});
function store(){
  const objects=new Map();
  const GIFTS={async get(k){return objects.get(k);},async head(k){return objects.get(k);},
    async put(k,body){objects.set(k,{body,size:body.length});}};
  return (path,options)=>worker.fetch(new Request('https://service.example/api/gifts'+path,options),{GIFTS});
}
for (const [name,original] of [
  ['custom photo',{...gift,photo:'data:image/jpeg;base64,/9j/'+('a'.repeat(769900)),letter:'雪'.repeat(1600)}],
  ['long note',{...gift,letter:'圣诞快乐！'.repeat(120)}]
]){
  test(name+' opens from encrypted storage at the same GitHub Pages address',async()=>{
    const send=store();
    const {bytes,hash,id}=await api.delivery.seal(original,sample);
    assert.ok(!Buffer.from(bytes).includes(Buffer.from(original.letter)));
    if(original.photo===sample)assert.ok(bytes.length<3500);
    const headers={Origin:new URL(base).origin,'Content-Type':'application/octet-stream'};
    const res=await send('',{method:'POST',headers,body:bytes});
    assert.equal(res.status,201);
    assert.equal(res.headers.get('Access-Control-Allow-Origin'),'*');
    assert.equal((await res.json()).id,id);
    const link=new URL(base+hash);
    assert.equal(link.origin+link.pathname+link.search,base);
    const route=api.delivery.route(link.hash);
    assert.equal(route.id,id);
    const get=await send('/'+route.id,{headers:{Origin:new URL(base).origin}});
    assert.equal(get.status,200);
    const sealed=new Uint8Array(await get.arrayBuffer());
    const opened=await api.delivery.open(sealed,route.id,route.secret,sample);
    assert.ok(opened.photo===original.photo&&opened.letter===original.letter);
    assert.equal(opened.to,original.to);
    assert.equal(opened.from,original.from);
    await assert.rejects(api.delivery.open(sealed,id,'A'.repeat(43),sample));
    sealed[42]^=1;
    await assert.rejects(api.delivery.open(sealed,id,route.secret,sample));
  });
}
