import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const code=['delivery','portable','app'].map(name=>
  readFileSync(new URL('../web/'+name+'.js',import.meta.url),'utf8')).join('\n;\n');
const home='https://example.org/snowletter/';
const flush=()=>new Promise(resolve=>setImmediate(resolve));

// Run the actual app and portable URL codec. Stub the scene, OS capabilities and DOM.
async function visit(url,{storage=new Map(),state=null,native=false,loading=false}={}){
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
  const document={
    getElementById:el,head:{querySelectorAll:()=>[]},querySelector:()=>true,
    querySelectorAll:q=>({'[data-compose]':compose,'[data-edit]':edit}[q]||[])
  };
  const artwork=[];
  const scene={setPhoto(){},setName(){},assets:{},still(){}};
  await vm.runInNewContext(code,{
    document,history,location:new URL(url),URL,URLSearchParams,TextEncoder,TextDecoder,atob,btoa,File,
    sessionStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)},
    window:{scrollTo(){},addEventListener(){}},navigator:native?{canShare:()=>true,share(){}}:{},
    Image:class{},matchMedia:()=>({matches:true}),setTimeout:fn=>fn(),requestAnimationFrame:fn=>fn(),
    SLChimes:class{music={receive(){},paint(){}};play(){}},SLTiming(){},
    SLMedia:{load:async()=>({}),artwork:async()=>{}},SLImage:async()=>({}),SLFitsNote:()=>true,
    SLInvitation(gift,link){artwork.push({gift,link});return {toDataURL:()=>el('sample-data').src};},
    SnowExperience:{start:()=>loading?new Promise(()=>{}):Promise.resolve(scene)}
  });
  await flush();
  return {el,compose,edit,history,artwork};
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
    assert.equal(read('poster-dialog').open,true);
    assert.equal(receiver.artwork[0].link,'');
    assert.equal(receiver.artwork[0].gift.letter,'愿你平安！');
  });
}
