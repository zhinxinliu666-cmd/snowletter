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
  assert.ok(Buffer.byteLength(html)<350000);
  assert.ok(gzipSync(html).length<147000);
  assert.ok(markup.includes('id="first-globe"')&&markup.includes('id="gift-form"'));
  assert.ok(!html.includes('await SLWinterPrint('));
  assert.ok(!/<img [^>]*\ssrc="[^"]*assets\/(stage|winter-phone|glass)\./.test(markup));
  assert.equal(urls.length,12);
  assert.match(markup,/data-track="\.\/assets\/noel\.[a-f0-9]{12}\.mp3"/);
  assert.doesNotMatch(markup,/data:audio|<audio[^>]+src=/);
  const textures=[...markup.matchAll(/<img [^>]*\ssrc="(\.\/assets\/[^"]+)"/g)].map(m=>m[1]);
  assert.equal(textures.length,0,'the interactive globe must never wait for a texture request');
  for(const key of ['stage','portrait','base','objects','env','chalet','train','glass','sample']){
    const img=markup.match(new RegExp('<img id="'+key+'-data"[^>]+>'))?.[0];
    assert.match(img,/ src="data:image\/(webp|jpeg);base64,/);
    assert.match(img,/ data-full="\.\/assets\//);
  }
});
test('assets use relative, content-addressed names and never include private uploads',()=>{
  assert.equal(readdirSync(new URL('assets/',pageDir)).length,urls.length);
  for(const path of urls){
    const digest=createHash('sha256').update(readFileSync(new URL(path,pageDir))).digest('hex');
    assert.ok(path.includes('.'+digest.slice(0,12)+'.'));
  }
});
test('small screens request just the portrait room until a resize or explicit export',async()=>{
  const calls=[],room={stage:{src:'s'},portrait:{src:'p'},glass:{},base:{},objects:{},chalet:{},train:{}};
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
  assert.deepEqual(calls,['portrait','stage','glass','base','objects','chalet','train']);
});
test('offline gift export inlines every image, font and music asset once',async()=>{
  const calls=[];
  class FileReader{
    async readAsDataURL(blob){this.result='data:'+blob.type+';base64,'+Buffer.from(await blob.arrayBuffer()).toString('base64');this.onload();}
  }
  const api=vm.runInNewContext(media+'\nSLMedia',{...context,FileReader,fetch:async name=>{
    calls.push(name);
    const type=name.endsWith('.mp3')?'audio/mpeg':name.endsWith('woff')?'font/woff':'image/webp';
    return new Response(readFileSync(new URL(name,pageDir)),{headers:{'Content-Type':type}});
  }});
  const standalone=await api.embed(markup);
  assert.ok(!standalone.includes('./assets/'));
  assert.match(standalone,/data-track="data:audio\/mpeg;base64,/);
  assert.equal(calls.length,urls.length);
  assert.equal(await api.embed(standalone),standalone);
});
test('detail can arrive out of order or fail without changing the recipient photo',async()=>{
  const room=Object.fromEntries(['portrait','sample','train','objects','chalet','base','env'].map(k=>[k,{src:'inline:'+k,dataset:{full:k}}]));
  const swaps=[],calls=[];
  const api=vm.runInNewContext(media+'\nSLMedia',{...context,matchMedia:()=>({matches:true,addEventListener(){}}),
    document:{getElementById:k=>room[k.split('-')[0]],querySelector:()=>({style:{setProperty(){}}})},
    SLImage:async key=>{calls.push(key);if(key==='train')throw Error('offline');return {src:'full:'+key};}});
  const scene={photo:room.sample,assets:{train:room.train},container:{dataset:{renderer:'webgl'}},
    setPhoto(img){this.photo=img;},renderer:{changeTexture(name){swaps.push(name);}}};
  api.detail(scene);
  scene.photo={src:'recipient'};
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(scene.photo.src,'recipient');
  assert.equal(room.sample.src,'inline:sample');
  assert.equal(scene.assets.train,room.train);
  assert.ok(swaps.includes('env')&&swaps.includes('objects')&&!swaps.includes('train'));
  assert.ok(!calls.includes('stage')&&!calls.includes('glass'));
});

test('bilingual credits travel with the shell, outside the sender and recipient panels',()=>{
  const footer=markup.match(/<footer class="credits">([\s\S]*?)<\/footer>/)?.[1];
  assert.ok(footer && markup.indexOf('<footer')>markup.indexOf('</main>'));
  assert.ok(markup.indexOf('<footer')<markup.indexOf('<dialog id="ready"'));
  assert.match(footer,/<details>\s*<summary>© 2026 刘芷欣 · Zhixin \(Jasmine\) Liu/);
  assert.match(footer,/书面同意，署名不能替代授权/);
  assert.match(footer,/prior written permission from the author, even with credit/);
  assert.ok(footer.includes('https://github.com/zhinxinliu666-cmd/snowletter#credits'));
});

test('English entry shares existing media, embeds offline and ships only English UI',async()=>{
  const folder=new URL('en/',pageDir);
  const en=readFileSync(new URL('index.html',folder),'utf8');
  assert.match(markup,/hreflang="en" href="\.\/en\/\?write=1"/);
  assert.doesNotMatch(en,/\p{Script=Han}|@@asset:|@@preview:/u);
  assert.match(en,/<html lang="en">/);
  assert.match(en,/Commercial use of the code or original assets requires prior written permission/);
  assert.match(en,/Scan to open your letter/);
  assert.match(en,/Snowletter\.html/);
  assert.ok(gzipSync(en).length<147000);
  const paths=[];
  const api=vm.runInNewContext(media+'\nSLMedia',{...context,FileReader:class{
    readAsDataURL(){this.result='data:mock';this.onload();}
  },fetch:async name=>{
    paths.push(new URL(name,folder).href);
    return new Response(readFileSync(new URL(name,folder)));
  }});
  const portable=await api.embed(en.split('<script id="app-code">')[0]);
  assert.deepEqual(paths.sort(),urls.map(path=>new URL(path,pageDir).href).sort());
  assert.doesNotMatch(portable,/\.\/assets\/|\.data:mock/);
});
