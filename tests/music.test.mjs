import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const source=['music','magic'].map(k=>readFileSync(new URL('../web/'+k+'.js',import.meta.url),'utf8')).join('\n;\n');
function setup({muted=false,quiet=false,blocked=false,suspended=false,Audio,phone=false}={}){
  const els={},notes=[],timers=new Map(),storage=new Map();
  const el=name=>els[name]??={addEventListener(type,fn){this[type]=fn;},setAttribute(k,v){this[k]=v;}};
  const document=Object.assign(el('doc'),{getElementById:el,querySelector:el});
  let contexts=0,serial=0;
  class Context{
    constructor(){if(blocked)throw Error();contexts++;this.state=suspended?'suspended':'running';this.currentTime=0;this.allowed=false;this.retries=0;}
    addEventListener(name,fn){this[name]=fn;}
    change(state){this.state=state;this.statechange?.();}
    resume(){
      this.retries++;
      if(this.allowed){this.change('running');return Promise.resolve();}
      return Promise.reject(Error('NotAllowedError'));
    }
    createGain(){
      return {connect(){},disconnect(){},gain:{changes:[],setTargetAtTime(...args){this.changes.push(args);},
        setValueAtTime(){},cancelScheduledValues(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}}};
    }
    createOscillator(){
      return {frequency:{setValueAtTime(hz){this.value=hz;},exponentialRampToValueAtTime(){}},
        connect(){},start(t){notes.push([this.frequency.value,t]);},stop(){}};
    }
  }
  if(muted)storage.set('snowletter-quiet','yes');
  if(quiet)storage.set('snowletter-music','off');
  const navigator={maxTouchPoints:phone?5:0,audioSession:{type:'auto'}};
  const window=Object.assign(el('win'),{AudioContext:Context,navigator});
  el('music').dataset={track:'./assets/noel.000000000000.mp3'};
  const fx=vm.runInNewContext(source+'\nnew SLChimes()',{
    document,window,navigator,Audio,Blob,URL,performance,localStorage:{getItem:key=>storage.get(key),setItem:(k,v)=>storage.set(k,v)},
    setTimeout(fn,ms){timers.set(++serial,{fn,ms});return serial;},clearTimeout(id){timers.delete(id);}
  });
  return {fx,el,notes,document,window,storage,
    fire(ms){for(const [id,v] of [...timers])if(v.ms===ms){timers.delete(id);v.fn();}},
    contexts:()=>contexts,clocks:()=>[...timers.values()].filter(x=>x.ms===130).length};
}
test('no audio before a gesture, then a single soundtrack under the original effects',()=>{
  const {fx,el,notes,contexts,clocks}=setup();
  assert.equal(contexts(),0);
  el('.gesture-area').pointerup();
  const bus=fx.music.bus;
  assert.ok(bus);assert.equal(clocks(),1);
  for(const [key,count] of Object.entries({tap:3,shake:12,open:12,train:4,photo:9,cabin:15,finale:33})){
    const before=notes.length;fx.play(key);assert.equal(notes.length-before,count,key);
    assert.equal(fx.music.bus,bus);
    assert.equal(bus.gain.changes.at(-2)[0],.31);
    assert.equal(bus.gain.changes.at(-1)[0],1);
  }
  assert.equal(contexts(),1);assert.equal(clocks(),1);
  assert.ok(notes.every(([hz,t])=>hz>0&&hz<20000&&Number.isFinite(t)));
});
test('independent switches persist, and hiding or restoring the page never doubles the loop',()=>{
  const {fx,el,document,window,notes,storage,clocks}=setup({muted:true});
  fx.play('open');const first=notes.length;assert.ok(first>0);
  fx.play('shake');assert.equal(notes.length,first);
  document.hidden=true;document.visibilitychange();assert.equal(clocks(),0);
  document.hidden=false;document.visibilitychange();window.pageshow();assert.equal(clocks(),1);
  el('music').click();assert.equal(clocks(),0);
  assert.equal(storage.get('snowletter-music'),'off');
  el('chimes').click();const count=notes.length;fx.play('shake');
  assert.equal(notes.length-count,12);assert.equal(clocks(),0);
  assert.equal(storage.get('snowletter-quiet'),'no');
  el('music').click();assert.equal(clocks(),1);
  el('chimes').click();assert.equal(clocks(),1);
  window.pagehide();assert.equal(clocks(),0);
});
test('music remains optional with an opted-out listener or blocked audio',()=>{
  for(const prefs of [{quiet:true},{blocked:true}]){
    const {fx,clocks,el}=setup(prefs);
    fx.play('open');el('zoom').click();assert.equal(clocks(),0);
    assert.equal(el('music')['aria-pressed'],'false');
  }
});
test('a scanned gift starts the carol when the browser permits autoplay',()=>{
  const {fx,el,clocks}=setup();
  fx.music.receive();
  assert.equal(el('music')['aria-pressed'],'true');
  assert.equal(el('listen').hidden,true);
  assert.equal(clocks(),1);
});
test('a blocked QR stays visibly paused, then a direct tap resumes without muting',async()=>{
  const {fx,el,clocks,notes,storage}=setup({suspended:true});
  fx.music.receive();await Promise.resolve();
  assert.equal(clocks(),0);assert.equal(notes.length,0);
  assert.equal(el('music')['aria-pressed'],'false');
  assert.equal(el('listen').hidden,false);
  fx.audio.allowed=true;
  el('music').click();await Promise.resolve();
  assert.equal(el('music')['aria-pressed'],'true');
  assert.equal(storage.get('snowletter-music'),'on');
  assert.equal(el('listen').hidden,true);assert.equal(clocks(),1);
});
test('touch unlock, interruption, background and repeated state changes keep one track',()=>{
  const {fx,el,document,window,clocks}=setup({suspended:true});
  fx.music.receive();fx.audio.allowed=true;
  const tap={target:{closest:()=>null}};
  document.touchend(tap);
  assert.equal(clocks(),1);
  fx.audio.change('interrupted');
  assert.equal(el('music')['aria-pressed'],'false');assert.equal(clocks(),0);
  document.click(tap);
  assert.equal(clocks(),1);
  window.pagehide();fx.audio.change('running');assert.equal(clocks(),0);
  window.pageshow();assert.equal(clocks(),1);
  el('letter-music').click();assert.equal(clocks(),0);
  document.touchend(tap);fx.audio.change('running');document.WeixinJSBridgeReady();
  assert.equal(clocks(),0);
});
test('a saved music opt-out survives scanning and opening, and the letter offers an explicit opt-in',()=>{
  const {fx,el,clocks,contexts}=setup({quiet:true});
  fx.music.receive();assert.equal(contexts(),0);
  fx.play('open');assert.equal(clocks(),0);
  el('letter-music').click();assert.equal(clocks(),1);
});
class Media{
    constructor(){this.paused=true;this.currentTime=0;this.volume=1;this.muted=false;}
    setAttribute(){}
    addEventListener(name,fn){this[name+'Handler']=fn;}
    play(){this.paused=false;this.playingHandler();return Promise.resolve();}
    advance(t=.25){this.currentTime+=t;this.timeupdateHandler();}
    pause(){this.paused=true;this.pauseHandler();}
    remove(){}
}
test('a second explicit attempt can play the same tune with a local audio element',async()=>{
  const {fx,el,window,clocks}=setup({suspended:true,Audio:Media});
  fx.music.receive();
  el('listen').click();
  assert.equal(el('music')['aria-pressed'],'false');
  el('listen').click();
  const file=fx.music.player;
  assert.equal(file.loop,true);assert.match(file.src,/^blob:/);
  try{
    const data=Buffer.from(await (await fetch(file.src)).arrayBuffer());
    assert.equal(data.toString('ascii',0,4),'RIFF');
    assert.equal(data.readUInt32LE(40),data.length-44);
    assert.ok(data.length>1100000&&data.some((x,i)=>i>44&&x!==0));
    file.advance();assert.equal(el('music')['aria-pressed'],'true');
    fx.audio.change('running');assert.equal(clocks(),0);
    window.pagehide();assert.ok(file.paused);
    window.pageshow();assert.equal(file.paused,false);file.advance();
    el('letter-music').click();assert.ok(file.paused);
  }finally{URL.revokeObjectURL(file.src);}
});
test('a pending autoplay promise does not swallow a second gesture or unmute after pause',async()=>{
  const {fx,el,clocks}=setup({suspended:true});
  const ctx=fx.context();
  let finish;
  ctx.resume=()=>new Promise(resolve=>{finish=resolve;});
  fx.music.receive();assert.equal(clocks(),0);
  ctx.resume=()=>{ctx.change('running');return Promise.resolve();};
  el('listen').click();assert.equal(clocks(),1);
  el('music').click();finish();await Promise.resolve();
  assert.equal(clocks(),0);assert.equal(el('music')['aria-pressed'],'false');
});
test('phone gifts use direct MP3 playback and never treat a frozen clock as progress',()=>{
  const {fx,el,contexts,window,fire}=setup({phone:true,Audio:Media});
  fx.music.receive();
  assert.equal(contexts(),0);
  const player=fx.music.player;
  assert.match(player.src,/noel.*\.mp3$/);
  assert.equal(el('music')['aria-pressed'],'false');
  player.advance(0);
  assert.equal(el('music')['aria-pressed'],'false');
  player.advance();
  assert.equal(el('music')['aria-pressed'],'true');
  assert.equal(window.navigator.audioSession.type,'playback');
  fx.play('shake');assert.equal(contexts(),1);
  assert.equal(fx.music.player,player);assert.ok(!fx.music.bus);
  fire(2500);
  assert.ok(player.paused);
  assert.equal(el('music')['aria-pressed'],'false');
  assert.equal(el('listen').hidden,false);
  assert.equal(window.navigator.audioSession.type,'auto');
});
test('the in-letter recovery control replaces even a progressing but inaudible player',()=>{
  const {fx,el,window}=setup({phone:true,Audio:Media});
  fx.music.receive();const first=fx.music.player;first.advance();
  assert.equal(el('letter-fix').hidden,false);
  el('letter-fix').click();
  const second=fx.music.player;
  assert.ok(first.paused);assert.notEqual(first,second);
  assert.match(second.src,/^blob:/);
  second.advance();
  first.pauseHandler();
  assert.equal(fx.music.playing,true);
  window.pagehide();assert.ok(second.paused);
  window.pageshow();second.advance();
  el('letter-music').click();assert.equal(second.paused,true);
  assert.equal(window.navigator.audioSession.type,'auto');
  URL.revokeObjectURL(second.src);
});
test('phone autoplay denial stays retryable, with no new MP3 request when muted',async()=>{
  let allowed=false;
  class Gated extends Media{
    play(){return allowed?super.play():Promise.reject(Object.assign(Error(),{name:'NotAllowedError'}));}
  }
  const silent=setup({phone:true,Audio:Gated,quiet:true});
  silent.fx.music.receive();assert.ok(!silent.fx.music.player);
  const {fx,el,document}=setup({phone:true,Audio:Gated});
  fx.music.receive();await Promise.resolve();
  assert.equal(el('listen').textContent,'轻触播放圣诞音乐');
  allowed=true;document.touchend({target:{closest:()=>null}});
  assert.equal(fx.music.playing,false);
  fx.music.player.advance();
  assert.equal(fx.music.playing,true);
});
