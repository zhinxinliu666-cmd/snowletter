import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const source=['vendor/qr','render','postcard'].map(n=>readFileSync(new URL('../web/'+n+'.js',import.meta.url),'utf8')).join('\n;');
const calls=[];
function canvas(){
  const ctx=new Proxy({
    measureText(str){return {width:Array.from(str).length*41};},
    createLinearGradient(){return {addColorStop(){}};},
    fillText(...v){calls.push(['label',...v]);},
    drawImage(...v){calls.push(['image',...v]);},
    fillRect(...v){this.painted.push([this.fillStyle,...v]);},
    painted:[]
  },{get:(o,k)=>k in o?o[k]:()=>{}});
  return {getContext:()=>ctx};
}
const {SLInvitation,SLQR}=vm.runInNewContext(source+'\n;({SLInvitation,SLQR})',{document:{createElement:canvas}});
const root='https://snowletter-crystal-post.zhinxin-liu666.chatgpt.site';
for(const path of ['/s/'+'A6b_'.repeat(8),'/example']){
  test('invitation prints the selected recipient URL, with clear margins and no message body: '+path.slice(0,4),()=>{
    calls.length=0;
    const url=root+path;
    const card=SLInvitation({to:'雪花',from:'冬日邮局',letter:'这段文字只应该在信封内。'},url,{}, {naturalWidth:941,naturalHeight:1672});
    assert.deepEqual([card.width,card.height],[1200,1600]);
    const labels=calls.filter(c=>c[0]==='label').map(c=>c[1]);
    assert.ok(labels.includes('雪花')&&labels.includes('冬日邮局'));
    assert.ok(!labels.join().includes('信封内'));
    const [,qr,x,y,...scaled]=calls.filter(c=>c[0]==='image').at(-1);
    assert.equal(scaled.length,0);
    const ref=SLQR(url),n=ref.getModuleCount(),unit=qr.width/(n+8);
    assert.ok(Number.isInteger(unit)&&unit>=9);
    assert.ok(x>=694&&x+qr.width<=1144&&y>=1117&&y+qr.height<=1567);
    const cells=qr.getContext().painted.slice(1);
    const expected=[];
    for(let r=0;r<n;r++)for(let c=0;c<n;c++)if(ref.isDark(r,c))expected.push(['#0b2226',(4+c)*unit,(4+r)*unit,unit,unit]);
    assert.deepEqual(cells,expected);
  });
}
test('the picture without a link prints the whole short note and no QR instructions',()=>{
  calls.length=0;
  const note={to:'冬雪',from:'北风',letter:'圣诞快乐！'};
  SLInvitation(note,'',{}, {naturalWidth:941,naturalHeight:1672});
  const labels=calls.filter(c=>c[0]==='label').map(c=>c[1]);
  assert.ok(labels.includes(note.to)&&labels.includes(note.letter)&&labels.join().includes(note.from));
  assert.ok(!labels.join().includes('扫码'));
  assert.equal(calls.filter(c=>c[0]==='image').length,2);
});
test('the largest inline gift has a larger QR with at least four pixels per module',()=>{
  calls.length=0;
  const url=root+'/#p.'+'Z'.repeat(1734);
  const card=SLInvitation({to:'冬雪',from:'北风',letter:'冬夜'},url,{}, {naturalWidth:941,naturalHeight:1672});
  const [,qr,x,y]=calls.filter(c=>c[0]==='image').at(-1);
  const n=SLQR(url).getModuleCount()+8;
  assert.ok(qr.width% n===0 && qr.width/n>=4);
  assert.ok(x>0 && y>1108 && x+qr.width<card.width && y+qr.height<card.height);
});
