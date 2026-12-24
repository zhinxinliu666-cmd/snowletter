import {readFile,writeFile,mkdir,rm} from 'node:fs/promises';
import path from "node:path";
import {Script} from 'node:vm';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import {englishPage} from './english.mjs';
const root=new URL('../',import.meta.url);
const read=(file,enc)=>readFile(new URL(file,root),enc);
const out=new URL('dist/',root);
await rm(new URL('pages/',out),{recursive:true,force:true});
await mkdir(new URL('server/',out),{recursive:true});await mkdir(new URL('pages/assets/',out),{recursive:true});
const types={mp3:'audio/mpeg',jpg:'image/jpeg',webp:'image/webp',woff:'font/woff',png:'image/png'};
const previews=JSON.parse(await read('art/first-textures.json','utf8'));
let html=(await read('web/index.html','utf8')).replace(/@@preview:([\w.-]+)@@/g,(_,file)=>{
  if(!previews[file])throw Error('Missing inline texture '+file);
  return previews[file];
});
const scripts=await Promise.all(['vendor/qr.js','render.js','weather.js','music.js','magic.js','experience.js','postcard.js','portable.js','delivery.js','media.js','inline.js','app.js'].map(x=>read('web/'+x,'utf8')));
new Script(scripts.join('\n;\n'));
const styles=await read('web/style.css','utf8');
const shaderNames=['quad.vert','stage.frag','solid.vert','solid.frag','print.vert','print.frag','flakes.vert','flakes.frag','crystal.frag','trees.vert','trees.frag'];
const shaders=await Promise.all(shaderNames.map(async n=>'<script type="text/x-glsl" id="gl-'+n+'">'+await read('web/glsl/'+n,'utf8')+'</script>'));
html=html.replace('<!--SHADERS-->',()=>shaders.join('\n'));
html=html.replace('<!--CSS-->',()=>'<style id="snow-style">\n'+styles+'\n</style>');
async function assets(template,pages=false){
  const files=[...new Set([...template.matchAll(/@@asset:([\w.-]+)@@/g)].map(m=>m[1]))];
  for(const file of files){
    const ext=path.extname(file).slice(1);
    const bytes=await read('art/'+file);
    let target;
    if(pages && !file.startsWith('first-')){
      const hash=createHash('sha256').update(bytes).digest('hex').slice(0,12);
      target='./assets/'+path.basename(file,'.'+ext)+'.'+hash+'.'+ext;
      await writeFile(new URL('pages/'+target,out),bytes);
    }else target='data:'+types[ext]+';base64,'+bytes.toString('base64');
    template=template.replaceAll('@@asset:'+file+'@@',()=>target);
  }
  if(/@@asset:|<!--CSS-->|<!--SCRIPT-->/.test(template))throw Error('Unresolved build token');
  return template;
}
html=html.replace('<!--SCRIPT-->',()=>'<script id="app-code">\n'+scripts.join('\n;\n')+'\n</script>');

const licenses=await read('art/font-licenses.txt','utf8');
html=html.replace('<!--FONT-CREDITS-->',()=>'<script type="text/plain" id="font-credits">'+licenses.replace(/<\/script/gi,'<\\/script')+'</script>');
const pages=await assets(html.replace('<head>','<head>\n<meta name="snowletter-host" content="pages">'),true);
html=await assets(html);
const server=(await read('server/gifts.mjs','utf8'))+'\n'+(await read('server/letters.mjs','utf8'))+'\n'+(await read('server/worker.mjs','utf8')).replace('/*__CLIENT__*/',()=>JSON.stringify(html));
await writeFile(new URL('server/index.js',out),server);

await mkdir(new URL('pages/en/',out),{recursive:true});
await writeFile(new URL('pages/en/index.html',out),englishPage(pages));
const switcher='<a class="text-button" style="float:right;padding:.7rem .25rem" lang="en" hreflang="en" href="./en/?write=1" target="_blank" rel="noopener noreferrer">English</a>';
const chinese=pages.replace('<h1 id="editor-title">',switcher+'<h1 id="editor-title">');
await writeFile(new URL('pages/index.html',out),chinese);
if(process.argv[2])await writeFile(process.argv[2],html);
console.log('Pages entry:',Buffer.byteLength(chinese),'bytes /',gzipSync(chinese).length,'bytes gzipped. Standalone:',Buffer.byteLength(html),'bytes');
