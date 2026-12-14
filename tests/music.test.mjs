import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const source=['music','magic'].map(k=>readFileSync(new URL('../web/'+k+'.js',import.meta.url),'utf8')).join('\n;\n');
function setup({muted=false,quiet=false,blocked=false}={}){
  const els={},notes=[],timers=new Map(),storage=new Map();
  const el=name=>els[name]??={addEventListener(type,fn){this[type]=fn;},setAttribute(k,v){this[k]=v;}};
  const document=Object.assign(el('doc'),{getElementById:el,querySelector:el});
  let contexts=0,serial=0;
  class Context{
    constructor(){if(blocked)throw Error();contexts++;this.state='running';this.currentTime=0;}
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
  const window=Object.assign(el('win'),{AudioContext:Context});
  const fx=vm.runInNewContext(source+'\nnew SLChimes()',{
    document,window,localStorage:{getItem:key=>storage.get(key),setItem:(k,v)=>storage.set(k,v)},
    setTimeout(fn,ms){timers.set(++serial,{fn,ms});return serial;},clearTimeout(id){timers.delete(id);}
  });
  return {fx,el,notes,document,window,storage,contexts:()=>contexts,clocks:()=>[...timers.values()].filter(x=>x.ms===130).length};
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
