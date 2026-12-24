import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const source=['vendor/qr','render','postcard'].map(n=>readFileSync(new URL('../web/'+n+'.js',import.meta.url),'utf8')).join('\n;');
const calls=[];
function canvas(){
  const stack=[];
  const ctx=new Proxy({
    matrix:[1,0,0,1,0,0],
    scale(x,y){this.matrix=[x,0,0,y,0,0];},
    setTransform(...matrix){this.matrix=matrix;},
    save(){stack.push(this.matrix);},
    restore(){this.matrix=stack.pop();},
    measureText(str){return {width:Array.from(str).length*41};},
    createLinearGradient(){return {addColorStop(){}};},
    fillText(...v){calls.push(['label',...v]);},
    drawImage(img,...coords){
      // Record the dimensions at draw time. Temporary canvases are released immediately.
      calls.push(['image',{img,width:img.width,height:img.height,matrix:this.matrix,smooth:this.imageSmoothingEnabled},...coords]);
    },
    fillRect(...v){this.painted.push([this.fillStyle,...v]);},
    painted:[]
  },{get:(o,k)=>k in o?o[k]:()=>{}});
  return ctx.canvas={getContext:()=>ctx};
}
const {SLInvitation,SLQR,SLPostcards}=vm.runInNewContext(source+'\n;({SLInvitation,SLQR,SLPostcards})',{document:{createElement:canvas}});
const root='https://snowletter-crystal-post.zhinxin-liu666.chatgpt.site';
const room={naturalWidth:941,naturalHeight:1672};
function checkQR(url,scale,minimum,[left,top,right,bottom]){
  const [,qr,x,y,...scaled]=calls.filter(c=>c[0]==='image').at(-1);
  assert.equal(scaled.length,0);
  assert.deepEqual(qr.matrix,[1,0,0,1,0,0]);
  assert.equal(qr.smooth,false);
  assert.equal(qr.width,qr.height);
  assert.ok(Number.isInteger(x)&&Number.isInteger(y));
  const ref=SLQR(url),n=ref.getModuleCount(),unit=qr.width/(n+8);
  assert.ok(Number.isInteger(unit)&&unit>=minimum);
  assert.ok(x>=left*scale&&x+qr.width<=right*scale&&y>=top*scale&&y+qr.height<=bottom*scale);
  const cells=qr.img.getContext().painted;
  const expected=[['#ffffff',0,0,qr.width,qr.height]];
  for(let r=0;r<n;r++)for(let c=0;c<n;c++)if(ref.isDark(r,c))expected.push(['#0b2226',(4+c)*unit,(4+r)*unit,unit,unit]);
  assert.deepEqual(cells,expected);
  assert.equal(qr.img.width,0);
}
for(const scale of [1.5,1]){
  const option=scale===1?1:undefined; // exercise both the high-resolution default and low-memory retry
  for(const path of ['/s/'+'A6b_'.repeat(8),'/example']){
    test('invitation prints the selected recipient URL, with clear margins and no message body: '+path.slice(0,4)+' at '+scale,()=>{
      calls.length=0;
      const url=root+path;
      const card=SLInvitation({to:'雪花',from:'冬日邮局',letter:'这段文字只应该在信封内。'},url,{},room,option);
      assert.deepEqual([card.width,card.height],[1200*scale,1600*scale]);
      assert.deepEqual(card.getContext().matrix,[scale,0,0,scale,0,0]);
      const labels=calls.filter(c=>c[0]==='label').map(c=>c[1]);
      assert.ok(labels.includes('雪花')&&labels.includes('冬日邮局'));
      assert.ok(!labels.join().includes('信封内'));
      checkQR(url,scale,scale===1?9:13,[694,1117,1144,1567]);
    });
  }
  test('the picture without a link prints the whole short note and no QR instructions at '+scale,()=>{
    calls.length=0;
    const note={to:'冬雪',from:'北风',letter:'圣诞快乐！'};
    const card=SLInvitation(note,'',{},room,option);
    assert.deepEqual([card.width,card.height],[1200*scale,1600*scale]);
    const labels=calls.filter(c=>c[0]==='label').map(c=>c[1]);
    assert.ok(labels.includes(note.to)&&labels.includes(note.letter)&&labels.join().includes(note.from));
    assert.ok(!labels.join().includes('扫码'));
    assert.equal(calls.filter(c=>c[0]==='image').length,2);
  });
  test('the largest inline gift has a larger QR with at least four pixels per module at '+scale,()=>{
    calls.length=0;
    const url=root+'/#p.'+'Z'.repeat(1734);
    const card=SLInvitation({to:'冬雪',from:'北风',letter:'冬夜'},url,{},room,option);
    assert.deepEqual([card.width,card.height],[1200*scale,2134*scale]);
    checkQR(url,scale,scale===1?4:6,[198,1234,1002,2038]);
  });
  test('long letters yield unencoded canvases with all lines and no QR by default at '+scale,()=>{
    calls.length=0;
    const lines=Array.from({length:25},(_,i)=>'祝福'+i);
    const pages=SLPostcards({to:'冬雪',from:'北风',letter:lines.join('\n')},'',{},option);
    assert.equal(pages.count,3);
    for(let i=0;i<pages.count;i++){
      const page=pages.page(i);
      assert.deepEqual([page.width,page.height],[1080*scale,1440*scale]);
      assert.deepEqual(page.getContext().matrix,[scale,0,0,scale,0,0]);
    }
    assert.deepEqual(calls.filter(c=>c[0]==='label'&&c[1].startsWith('祝福')).map(c=>c[1]),lines);
    assert.equal(calls.filter(c=>c[0]==='image').length,1);
  });
}

test('stills reuse one snow simulation and release temporary canvases after each draw',()=>{
  const layers=[];
  let steps=0;
  const src=readFileSync(new URL('../web/experience.js',import.meta.url),'utf8');
  const scene=vm.runInNewContext(src+'\nObject.create(SnowExperience.prototype)',{
    document:{createElement:canvas},
    SnowCurrent:class{particles=[];shake(){}step(){steps++;}},
    SLPaperGlass:class{
      setPhoto(){this.film={width:500};layers.push(this.film);}
      setName(){this.plaque={width:720};layers.push(this.plaque);}
      render(w,h,pose){assert.ok(pose.poster&&pose.snow.particles);}
    }
  });
  for(const [cutout,scale,w,h] of [[true,undefined,1680,1680],[false,undefined,2151,1494],[true,1,1120,1120],[false,1,1434,996]]){
    const still=scene.still({},'冬雪',cutout,scale);
    assert.deepEqual([still.width,still.height],[w,h]);
    assert.ok(layers.every(layer=>layer.width===0&&layer.height===0));
  }
  assert.equal(steps,104);
});

test('printed English letters wrap at spaces and preserve long words',()=>{
  calls.length=0;
  const letter='Meet me by the window for hot chocolate. '+ 'W'.repeat(48);
  const card=SLPostcards({letter,to:'Emily',from:'Alex'},'',{});
  card.page(0);
  const lines=calls.filter(c=>c[0]==='label'&&c[2]===78).map(c=>c[1]);
  assert.equal(lines.join(''),letter);
  assert.equal(lines[0].trim(),'Meet me by the window');
  assert.ok(lines.every(s=>s.length<=22));
});
