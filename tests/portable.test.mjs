import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import worker from '../dist/server/index.js';
const code=readFileSync(new URL('../web/portable.js',import.meta.url),'utf8');
const api=vm.runInNewContext(code+'\nSLPortable',{TextEncoder,TextDecoder,btoa,atob});
const root='https://snowletter.example',photo='bundled-jpg';
const draft={v:1,photo,to:'冬雪',from:'冰河',letter:'新年快乐！🎁\n中文 & < > + % # 🎄 café'};
test('a fresh browser can read the QR from the URL alone, without storage or a POST',async()=>{
  const url=new URL(api.link(draft,photo,root));
  assert.equal(url.origin+url.pathname+url.search,root+'/snow');
  assert.deepEqual({...api.read(url.hash,photo)},draft);
  const response=await worker.fetch(new Request(root+'/snow'),{});
  assert.equal(response.status,200);
  const html=await response.text();
  assert.ok(html.includes('SLPortable.read(')&&html.includes('id="sample-data"'));
  assert.ok(!html.includes(draft.letter)&&!html.includes(url.hash));
});
test('overlong letters and custom photos take the stored route, no truncation or substitution',()=>{
  for(const change of [{letter:'雪'.repeat(89)},{photo:'private'},{to:'a'.repeat(33)},{letter:'   '}])
    assert.equal(api.link({...draft,...change},photo,root),'');
  const max={...draft,letter:'雪'.repeat(84)};
  const token=new URL(api.link(max,photo,root)).hash;
  assert.deepEqual({...api.read(token,photo)},max);
});
test('truncated and altered codes cannot show a different greeting',()=>{
  const token=new URL(api.link(draft,photo,root)).hash;
  for(const bad of ['','#','#error',token.slice(0,-1),token.slice(0,12)+'1f'+token.slice(14),token+'!'])
    assert.throws(()=>api.read(bad,photo));
});
