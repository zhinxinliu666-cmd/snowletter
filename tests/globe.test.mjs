import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const files=['render','weather','magic'].map(name=>readFileSync(new URL('../web/'+name+'.js',import.meta.url),'utf8'));
const {SLGeometry,SLMath,SLWishes,SnowCurrent}=vm.runInNewContext(
  files.join('\n;\n')+'\n;({SLGeometry,SLMath,SLWishes,SnowCurrent})',
  {document:{querySelector:()=>null},performance}
);
const image={naturalWidth:1024,naturalHeight:734};
const pose={yaw:0,pitch:0,wobble:0,lift:0,train:-.25,flip:0};

test('rotating the film leaves its pivot and the cabinet in place',()=>{
  const m=SLMath.model({...pose,yaw:.7,pitch:.06}),rotated=SLMath.filmModel(m,Math.PI/2);
  const pivot=[0,2.14,.10];
  const d=(p,q)=>Math.hypot(...p.map((x,i)=>x-q[i]));
  assert.ok(d(SLMath.transform(pivot,m),SLMath.transform(pivot,rotated))<1e-6);
  assert.ok(d(SLMath.transform([.6,2.14,.1],m),SLMath.transform([.6,2.14,.1],rotated))>.8);
  assert.equal(SLMath.filmModel(m,0),m);
});

test('hit areas follow the train, the photo and a partially hidden chalet at a side angle',()=>{
  for(const software of [false,true])for(const yaw of [0,1.54,1.65,Math.PI]){
    const g=SLGeometry({...pose,yaw,train:.04},image,software);
    assert.equal(g.find(g.cabin[0]+.034,g.cabin[1],.02),'cabin');
    assert.equal(g.find(g.filmMiddle[0],g.filmMiddle[1],.04),'photo');
    assert.equal(g.find(.05,.04,.04),null);
    for(const t of [-.8,-.4,0,.2,.6]){
      const r=SLGeometry({...pose,yaw,train:t-yaw},image,software);
      assert.equal(r.find(r.train[0],r.train[1],.035),'train');
    }
  }
});

test('repeated taps do not finish the surprise, and dragging takes back the camera',()=>{
  const scene={yaw:0,reduced:{matches:false},points:new Map(),room:{},train:0};
  const m=Object.assign(Object.create(SLWishes.prototype),{scene,sound:{play(){}},update(){},center(){}});
  m.reset();
  for(const key of ['photo','photo','cabin'])m.touch(key);
  assert.equal(m.found.size,2);assert.equal(m.pending,0);
  m.touch('train');assert.equal(m.found.size,3);assert.ok(m.pending>0);
  m.advance(.10);assert.ok(m.speed>0);assert.ok(m.flip>0);
  m.takeControl();const manual=scene.yaw=2.1;
  m.advance(.06);assert.equal(scene.yaw,manual);
  m.reset();assert.equal(m.pending,0);assert.equal(m.found.size,0);
  scene.reduced.matches=true;
  m.touch('photo');m.touch('train');m.advance(.4);
  assert.equal(m.flip,0);assert.equal(m.speed,0);assert.equal(scene.yaw,manual);
});

test('a charged release remains finite and inside the glass, including at its edge',()=>{
  const snow=new SnowCurrent(1160);
  for(const [x,y] of [[0,0],[1.42,.2],[-.5,1.35],[-.9,-1.01]]){
    snow.puff(x,y,534,4.4);snow.curl=3.25;
    for(let frame=0;frame<35;frame++){
      snow.step(1/40);
      for(let i=0;i<snow.particles.length;i+=4){
        const pos=snow.particles;
        assert.ok(Math.hypot(pos[i],pos[i+1],pos[i+2])<1.46);
      }
    }
  }
});
test('the progressive mesh yields to input and still produces all 72,504 vertices',async()=>{
  let frames=0,t=0;
  const mesh=await vm.runInNewContext(files[0]+'\nSLCreateScene()',{
    requestAnimationFrame:cb=>{frames++;setImmediate(cb);},performance:{now:()=>++t}
  });
  assert.ok(frames>1);
  assert.equal(mesh.length,725040);
  assert.ok(mesh.every(Number.isFinite));
});

test('phone-scale rendering keeps the fast first frame and respects buffer limits',()=>{
  const scale=vm.runInNewContext(readFileSync(new URL('../web/experience.js',import.meta.url),'utf8')+'\nSLDisplayScale');
  assert.equal(scale(3,390,false,false,true),2.45);
  assert.equal(scale(3,390,false,true,true),3);
  assert.equal(scale(3,470,true,true,true),3.5);
  assert.ok(scale(4,920,true,true,true)*920<=1720);
  assert.ok(scale(4,920,true,true,false)*920<=1480);
});
