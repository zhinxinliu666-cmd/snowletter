import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import vm from 'node:vm';

const pageDir=new URL('../dist/pages/',import.meta.url);
const html=readFileSync(new URL('index.html',pageDir),'utf8');
const markup=html.slice(0,html.indexOf('<script id="app-code">'));
const media=readFileSync(new URL('../web/media.js',import.meta.url),'utf8');
const urls=Array.from(new Set(markup.match(/\.\/assets\/[a-z0-9.-]+/g)));
const context={matchMedia:()=>({matches:true}),URLSearchParams,location:{search:''}};

test('entry fits the cold-start budget and contains the preview and form',()=>{
  assert.ok(Buffer.byteLength(html)<370000);
  assert.ok(gzipSync(html).length<180000);
  assert.ok(markup.includes('id="first-globe"')&&markup.includes('id="gift-form"'));
  assert.ok(!html.includes('await SLWinterPrint('));
  assert.ok(!/<img [^>]*\ssrc="[^"]*assets\/(stage|winter-phone|glass)\./.test(markup));
  assert.equal(urls.length,10);
  const textures=[...markup.matchAll(/<img [^>]*\ssrc="(\.\/assets\/[^"]+)"/g)].map(m=>m[1]);
  assert.equal(textures.length,5);
  const bytes=textures.reduce((total,path)=>total+readFileSync(new URL(path,pageDir)).length,0);
  assert.ok(bytes<480000);
});
test('assets use relative, content-addressed names and never include private uploads',()=>{
  assert.equal(readdirSync(new URL('assets/',pageDir)).length,urls.length);
  for(const path of urls){
    const digest=createHash('sha256').update(readFileSync(new URL(path,pageDir))).digest('hex');
    assert.ok(path.includes('.'+digest.slice(0,12)+'.'));
  }
});
test('small screens request just the portrait room until a resize or explicit export',async()=>{
  const calls=[],room={stage:{src:'s'},portrait:{src:'p'},glass:{}};
  for(const [k,v] of Object.entries(room))v.dataset={full:k};
  const mobile={matches:true,addEventListener(type,handler){this.resize=handler;}};
  const api=vm.runInNewContext(media+'\nSLMedia',{...context,matchMedia:()=>mobile,
    document:{getElementById:k=>room[k.split('-')[0]],querySelector:()=>({style:{setProperty(){}}})},
    SLImage:async key=>{calls.push(key);return {src:key};}});
  const scene={container:{dataset:{}},assets:{}};
  api.watch(scene);await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(calls,['portrait']);
  mobile.matches=false;await mobile.resize();
  assert.deepEqual(calls,['portrait','stage']);
  await api.artwork(scene,true);
  assert.deepEqual(calls,['portrait','stage','glass']);
});
test('offline gift export inlines every referenced image and font once',async()=>{
  const calls=[];
  class FileReader{
    async readAsDataURL(blob){this.result='data:'+blob.type+';base64,'+Buffer.from(await blob.arrayBuffer()).toString('base64');this.onload();}
  }
  const api=vm.runInNewContext(media+'\nSLMedia',{...context,FileReader,fetch:async name=>{
    calls.push(name);
    const type=name.endsWith('woff')?'font/woff':'image/webp';
    return new Response(readFileSync(new URL(name,pageDir)),{headers:{'Content-Type':type}});
  }});
  const standalone=await api.embed(markup);
  assert.ok(!standalone.includes('./assets/'));
  assert.equal(calls.length,urls.length);
  assert.equal(await api.embed(standalone),standalone);
});
