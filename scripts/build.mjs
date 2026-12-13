import {readFile,writeFile,mkdir} from 'node:fs/promises';
import path from "node:path";
import {Script} from 'node:vm';
const root=new URL('../',import.meta.url);
const read=(file,enc)=>readFile(new URL(file,root),enc);
const out=new URL('dist/',root);
await mkdir(new URL('server/',out),{recursive:true});await mkdir(new URL('pages/',out),{recursive:true});
const types={jpg:'image/jpeg',webp:'image/webp',woff:'font/woff',png:'image/png'};
let html=await read('web/index.html','utf8');
const scripts=await Promise.all(['vendor/qr.js','render.js','weather.js','magic.js','experience.js','postcard.js','portable.js','delivery.js','scene.js','inline.js','app.js'].map(x=>read('web/'+x,'utf8')));
new Script(scripts.join('\n;\n'));
const styles=await read('web/style.css','utf8');
const shaderNames=['quad.vert','stage.frag','solid.vert','solid.frag','print.vert','print.frag','flakes.vert','flakes.frag','crystal.frag','trees.vert','trees.frag'];
const shaders=await Promise.all(shaderNames.map(async n=>'<script type="text/x-glsl" id="gl-'+n+'">'+await read('web/glsl/'+n,'utf8')+'</script>'));
html=html.replace('<!--SHADERS-->',()=>shaders.join('\n'));
html=html.replace('<!--CSS-->',()=>'<style id="snow-style">\n'+styles+'\n</style>');
async function embedAssets(s){
  const files=[...new Set([...s.matchAll(/@@asset:([\w.-]+)@@/g)].map(m=>m[1]))];
  for(const file of files){const ext=path.extname(file).slice(1);const bytes=await read('art/'+file);s=s.replaceAll('@@asset:'+file+'@@','data:'+types[ext]+';base64,'+bytes.toString('base64'));}
  return s;
}
html=html.replace('<!--SCRIPT-->',()=>'<script id="app-code">\n'+scripts.join('\n;\n')+'\n</script>');
html=await embedAssets(html);
const licenses=await read('art/font-licenses.txt','utf8');
html=html.replace('<!--FONT-CREDITS-->',()=>'<script type="text/plain" id="font-credits">'+licenses.replace(/<\/script/gi,'<\\/script')+'</script>');
if(/@@asset:|<!--CSS-->|<!--SCRIPT-->/.test(html))throw Error('Unresolved build token');
const server=(await read('server/gifts.mjs','utf8'))+'\n'+(await read('server/letters.mjs','utf8'))+'\n'+(await read('server/worker.mjs','utf8')).replace('/*__CLIENT__*/',()=>JSON.stringify(html));
await writeFile(new URL('server/index.js',out),server);
const pages=html.replace('<head>','<head>\n<meta name="snowletter-host" content="pages">');
await writeFile(new URL('pages/index.html',out),pages);
if(process.argv[2])await writeFile(process.argv[2],html);
console.log('Snowletter built:',Math.round(Buffer.byteLength(html)/1024),'KiB');
