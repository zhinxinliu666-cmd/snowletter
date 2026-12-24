import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {english} from '../scripts/english.mjs';

const code=['delivery','portable','app'].map(name=>
  readFileSync(new URL('../web/'+name+'.js',import.meta.url),'utf8')).join('\n;\n');
const home='https://example.org/snowletter/';
const enHome=home+'en/',englishCode=english(code);
const flush=()=>new Promise(resolve=>setImmediate(resolve));

// Run the actual app and portable URL codec. Stub the scene, OS capabilities and DOM.
async function visit(url,{storage=new Map(),state=null,native=false,loading=false,stalled=false,fetch,lowMemory=false,offline=false}={}){
  const elements=new Map();
  function el(id){
    if(!elements.has(id))elements.set(id,{
      dataset:{},style:{},value:'',textContent:'',parentElement:{setAttribute(){}},
      classList:{add(){},remove(){},contains(){return false;}},
      addEventListener(k,fn){this[k]=fn;},setAttribute(k,v){this[k]=v;},removeAttribute(k){delete this[k];},
      hasAttribute(k){return !!this[k];},showModal(){this.open=true;},close(){this.open=false;},
      querySelector(q){return el(id+' '+q);},focus(){},replaceChildren(){},scrollIntoView(){this.framed=true;}
    });
    return elements.get(id);
  }
  el('sample-data').src='data:image/jpeg;base64,AAAA';
  el('enclosed').textContent='null';
  const history={state,replaceState(s){this.state=s;}};
  const compose=['make-own','new-outside','new-inside'].map(el);
  const edit=['edit-outside','edit-inside'].map(el);
  const en=url.startsWith(enHome);
  const document={
    documentElement:{lang:en?'en':'zh-CN'},
    getElementById:el,head:{querySelectorAll:()=>[]},querySelector:()=>true,
    querySelectorAll:q=>({'[data-compose]':compose,'[data-edit]':edit}[q]||[])
  };
  const artwork=[],files=[];
  const canvas=scale=>({
    width:1200*scale,height:1600*scale,
    toBlob(callback){callback(lowMemory&&scale>1?null:new Blob(['JPG'],{type:'image/jpeg'}));}
  });
  const hang=()=>new Promise(()=>{});
  if(stalled)document.fonts={ready:hang()};
  const scene={setPhoto(){},setName(){},assets:{},still(){}};
  await vm.runInNewContext(en?englishCode:code,{
    document,history,location:new URL(url),URL,URLSearchParams,TextEncoder,TextDecoder,atob,btoa,File,Blob,fetch,AbortController,crypto,
    sessionStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)},
    window:{scrollTo(){},addEventListener(){}},navigator:{onLine:!offline,...native&&{canShare:()=>true,share(data){files.push(...data.files);}}},
    Image:class{},matchMedia:()=>({matches:true}),clearTimeout,setTimeout:(fn,ms)=>ms===0?fn():setTimeout(fn,ms/30),requestAnimationFrame:fn=>fn(),
    SLChimes:class{music={receive(){},paint(){}};play(){}},SLTiming(){},
    SLMedia:{load:async()=>({}),artwork:stalled?hang:async()=>{}},SLImage:async()=>({}),SLFitsNote:()=>true,
    SLInvitation(gift,link,globe,room,scale){artwork.push({gift,link,scale});return canvas(scale);},
    SnowExperience:{start:()=>loading?hang():Promise.resolve(scene),prototype:{still(){}}}
  });
  await flush();
  await scene.incoming;
  return {el,compose,edit,history,artwork,files};
}

test('the recipient can read immediately and start an independent card even while the globe loads',async()=>{
  const {el,compose,edit}=await visit(home+'?v=6#example',{loading:true});
  assert.equal(el('shell').dataset.screen,'recipient');
  assert.equal(el('shell').dataset.composeFirst,undefined);
  assert.match(el('mail-from').textContent,/惦记/);
  el('envelope').click();
  assert.equal(el('letter-dialog').open,true);
  assert.match(el('letter-body').textContent,/圣诞快乐/);
  assert.ok(compose.every(link=>!link.hidden&&link.href===home+'?write=1'));
  assert.ok(edit.every(b=>b.hidden));
});

test('new cards ignore previous photos and messages, keep their own draft on reload and return from preview',async()=>{
  const storage=new Map([['snowletter-pages-v1:'+home,JSON.stringify({
    choice:'upload',photo:'data:image/jpeg;base64,BBBB',letter:'旧草稿',to:'旧收件人'
  })]]);
  const url=home+'?write=1';
  const {el,history,compose,edit}=await visit(url,{storage});
  assert.equal(el('message').value,'');
  assert.equal(el('to').value,'');
  assert.equal(el('shell').dataset.composeFirst,'true');
  el('message').value='平安喜乐';
  el('message').input();
  el('preview').click();
  assert.match(el('form-status').textContent,/先选一张照片/);
  el('use-sample').click();
  el('preview').click();
  el('envelope').click();
  assert.equal(el('letter-body').textContent,'平安喜乐');
  assert.ok(compose.every(a=>a.hidden));
  assert.ok(edit.every(b=>!b.hidden));
  assert.equal(el('letter-poster').hidden,true);
  edit[1].click();
  assert.equal(el('letter-dialog').open,false);
  assert.equal(el('shell').dataset.screen,'editor');
  assert.equal(el('message').value,'平安喜乐');
  const reload=await visit(url,{storage,state:history.state});
  assert.equal(reload.el('message').value,'平安喜乐');
  const next=await visit(url,{storage});
  assert.equal(next.el('message').value,'');
  assert.equal((await visit(home,{storage})).el('message').value,'旧草稿');
});

for(const native of [true,false]){
  test('a newly shared greeting opens as a recipient card and saves without a QR, native sharing '+native,async()=>{
    const {el,artwork}=await visit(home+'?write=1',{native});
    el('use-sample').click();
    el('message').value='愿你平安！';
    el('from').value='雪'.repeat(32);
    el('to').value='冬'.repeat(32);
    await el('gift-form').submit({preventDefault(){}});
    await flush();
    assert.equal(el('ready').open,true);
    assert.equal(el('system-share').hidden,!native);
    assert.match(el('card-guide').textContent,native?/分享给朋友/:/长按上图保存/);
    const link=el('open-result').href;
    assert.ok(link.startsWith(home+'#s.'));
    assert.equal(artwork[0].link,link);
    const receiver=await visit(link);
    const read=receiver.el;
    read('envelope').click();
    assert.equal(read('letter-title').textContent,el('to').value);
    assert.equal(read('letter-body').textContent,'愿你平安！');
    assert.equal(receiver.compose[1].href,home+'?write=1');
    await read('letter-poster').click({currentTarget:read('letter-poster')});
    assert.equal(read('ready').open,true);
    assert.equal(read('formats').hidden,true);
    assert.equal(read('system-share').hidden,true);
    assert.equal(receiver.artwork[0].link,'');
    assert.equal(receiver.artwork[0].gift.letter,'愿你平安！');
  });
}

const uploaded={choice:'upload',photo:'data:image/jpeg;base64,/9j/QUJD',letter:'圣诞快乐',to:'小雪',from:'冬冬'};
function sender(options){
  const storage=new Map([['snowletter-pages-v1:'+home,JSON.stringify(uploaded)]]);
  return visit(home,{storage,...options});
}
const send=el=>el('gift-form').submit({preventDefault(){}});
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));

test('offline photo remains full quality and shareable even with no WebGL scene',async()=>{
  const {el,artwork,files}=await sender({offline:true,loading:true,native:true});
  await send(el);
  assert.equal(el('invitation').hidden,false);
  assert.equal(el('open-result').hidden,true);
  assert.equal(el('pick-qr').textContent,'重试二维码');
  assert.equal(artwork[0].link,'');
  assert.equal(artwork[0].gift.photo,uploaded.photo);
  assert.equal(artwork[0].scale,1.5);
  await el('system-share').click();
  assert.equal(files[0].type,'image/jpeg');
  el('save-invitation').click({preventDefault(){}});
  assert.equal(el('poster-dialog').open,true);
  assert.match(el('download-poster').href,/^blob:/);
  await el('native-save').click();
  assert.equal(files[0],files[1]);
  el('view-photo').click();
  assert.equal(el('poster-image').src,uploaded.photo);
});
test('a hung response body, fonts and assets do not block local saving',async()=>{
  let signal;
  const {el,artwork}=await sender({stalled:true,fetch:async(url,options)=>{
    signal=options.signal;return {ok:true,json:()=>new Promise(()=>{})};
  }});
  const attempt=send(el);
  assert.equal(el('ready').open,true);
  await delay(110);
  assert.equal(el('save-invitation').hidden,false);
  assert.equal(el('pick-qr').disabled,true);
  assert.equal(artwork[0].link,'');
  await attempt;
  assert.equal(signal.aborted,true);
  assert.equal(el('pick-qr').disabled,false);
  assert.equal(el('open-result').hidden,true);
  assert.match(el('card-guide').textContent,/二维码暂不可用/);
});
test('a late valid upload never replaces the local image without a tap',async()=>{
  let complete;
  const {el,artwork}=await sender({fetch:async(url,options)=>{
    const hash=await crypto.subtle.digest('SHA-256',options.body);
    const id=Buffer.from(hash).subarray(0,24).toString('base64url');
    return {ok:true,json:()=>new Promise(resolve=>{complete=()=>resolve({id});})};
  }});
  const attempt=send(el);
  await delay(80);
  const initial=el('invitation').src;
  assert.match(initial,/^blob:/);
  complete();await attempt;
  assert.equal(el('invitation').src,initial);
  assert.equal(el('pick-qr').textContent,'查看二维码');
  el('pick-qr').click();await flush();
  assert.ok(el('open-result').href.startsWith(home+'#g.'));
  assert.equal(artwork[1].gift.photo,uploaded.photo);
  assert.equal(artwork[1].link,el('open-result').href);
});
test('small canvas fallback works and local export never posts the letter',async()=>{
  let network=0;
  const {el,artwork}=await sender({lowMemory:true,fetch(){network++;}});
  await el('save-poster').click();
  assert.deepEqual(artwork.map(a=>a.scale),[1.5,1]);
  assert.equal(el('invitation').hidden,false);
  assert.equal(network,0);
});

test('a recipient can inspect and zoom a photo before the globe is ready, without publishing',async()=>{
  const {el}=await visit(home+'#example',{loading:true});
  assert.equal(el('look-photo').hidden,false);
  el('look-photo').click();
  assert.equal(el('poster-dialog').open,true);
  assert.equal(el('poster-image').src,el('sample-data').src);
  assert.equal(el('image-window').dataset.zoom,'out');
  el('magnify').click();
  assert.equal(el('image-window').dataset.zoom,'in');
  el('poster-image').click();
  assert.equal(el('image-window').dataset.zoom,'out');
  assert.ok(!el('ready').open);
});

test('a transient storage failure is retried once with identical bytes and no new gift ID',async()=>{
  const bodies=[];
  const {el}=await sender({fetch:async(url,options)=>{
    bodies.push(options.body);
    if(bodies.length===1)return {ok:false,status:503};
    const hash=await crypto.subtle.digest('SHA-256',options.body);
    return {ok:true,json:async()=>({id:Buffer.from(hash).subarray(0,24).toString('base64url')})};
  }});
  await send(el);
  assert.equal(bodies.length,2);
  assert.deepEqual(bodies[0],bodies[1]);
  if(el('pick-qr').textContent==='查看二维码')el('pick-qr').click();
  await flush();
  assert.match(el('open-result').href,/^https:.*#g\./);
  assert.equal(el('invitation').hidden,false);
});
test('retry stops after two network failures and skips permanent rejections',async()=>{
  for(const status of [0,413,429]){
    let count=0;
    const {el}=await sender({fetch:async()=>{
      count++;
      if(!status)throw new TypeError('network unavailable');
      return {ok:false,status};
    }});
    await send(el);
    assert.equal(count,status===0?2:1);
    assert.equal(el('save-invitation').hidden,false);
    assert.equal(el('pick-qr').textContent,'重试二维码');
  }
});
test('closing the share sheet cancels an upcoming upload retry',async()=>{
  let count=0;
  const {el}=await sender({fetch:async()=>{
    count++;
    el('ready').removeAttribute('open');
    el('ready').close();
    return {ok:false,status:502};
  }});
  await send(el);
  assert.equal(count,1);
});

test('English example, blank editor, validation and QR stay in English',async()=>{
  const example=await visit(enHome+'#example');
  example.el('envelope').click();
  assert.match(example.el('letter-body').textContent,/Merry Christmas!/);
  assert.ok(example.compose.every(a=>a.href===enHome+'?write=1'));
  const {el,artwork}=await visit(example.compose[0].href);
  el('preview').click();
  assert.match(el('form-status').textContent,/Choose a photo/);
  el('use-sample').click();
  el('message').value='Wishing you snow!';
  await send(el);
  const link=el('open-result').href;
  assert.ok(link.startsWith(enHome+'#s.'));
  assert.equal(artwork[0].link,link);
  assert.equal(el('save-invitation').download,'Snowletter-QR.jpg');
  const reader=await visit(link);
  reader.el('envelope').click();
  assert.equal(reader.el('letter-body').textContent,'Wishing you snow!');
  assert.ok(reader.compose.every(a=>a.href===enHome+'?write=1'));
  const broken=await visit(enHome+'#g.incomplete');
  assert.equal(broken.el('notice-title').textContent,'Incomplete link');
});

test('English photo cards preserve user content, drafts and the return path',async()=>{
  let packet;
  const gift={...uploaded,letter:'Merry Christmas, Zoë! 🎄\n圣诞快乐',to:'Zoë',from:'Alex'};
  const storage=new Map([['snowletter-pages-v1:'+enHome,JSON.stringify(gift)]]);
  const fetch=async(url,options)=>{
    if(options.method!=='POST')return new Response(packet);
    packet=options.body;
    const hash=await crypto.subtle.digest('SHA-256',packet);
    return Response.json({id:Buffer.from(hash).subarray(0,24).toString('base64url')});
  };
  const {el,artwork}=await visit(enHome,{storage,fetch});
  await send(el);
  const link=el('open-result').href;
  assert.ok(link.startsWith(enHome+'#g.'));
  assert.equal(artwork[0].link,link);
  const reader=await visit(link,{storage,fetch});
  reader.el('envelope').click();
  assert.equal(reader.el('letter-title').textContent,gift.to);
  assert.equal(reader.el('mail-from').textContent,'From Alex');
  assert.equal(reader.el('letter-body').textContent,gift.letter);
  reader.el('letter-poster').click();
  await flush();
  assert.equal(reader.artwork[0].gift.photo,gift.photo);
  assert.ok(reader.compose.every(a=>a.href===enHome+'?write=1'));
  assert.equal((await visit(reader.compose[0].href,{storage})).el('message').value,'');
  assert.equal((await visit(home,{storage})).el('message').value,'');
  const off=await visit(enHome,{storage:new Map([['snowletter-pages-v1:'+enHome,JSON.stringify(gift)]]),offline:true});
  await send(off.el);
  assert.equal(off.el('handoff').hidden,true);
  assert.match(off.el('card-guide').textContent,/QR unavailable/);
});
