// Optional: recreate the checked-in first-paint artwork after changing the scene.
// Requires @napi-rs/canvas 0.1.100. The normal production build has no dependencies.
const {readFileSync:read,writeFileSync:write}=require('node:fs');
const vm=require('node:vm');
const {createCanvas,loadImage}=require('@napi-rs/canvas');
const files={stage:'stage.webp',portrait:'winter-phone.webp',chalet:'chalet.webp',
  base:'base.webp',glass:'glass.webp',train:'train.webp',objects:'objects.webp'};
const scope={
  document:{createElement(){return createCanvas(1,1);},getElementById(id){return {src:'art/'+files[id.split('-')[0]]};}},
  loadImage,performance,console,Intl
};
const source=['render','weather','magic','experience','scene'].map(name=>read('web/'+name+'.js','utf8')).join('\n;\n');
const {SLWinterPrint,SnowExperience}=vm.runInNewContext(source+'\nSLImage=loadImage;({SLWinterPrint,SnowExperience})',scope);
function picture(name,src,width,q,type='webp'){
  const canvas=createCanvas(width,Math.round(width*src.height/src.width));
  const ctx=canvas.getContext('2d');
  ctx.imageSmoothingQuality='high';ctx.drawImage(src,0,0,canvas.width,canvas.height);
  write('art/'+name+'.'+(type==='jpeg'?'jpg':type),canvas.toBuffer('image/'+type,q));
}
(async()=>{
  const assets={};
  for(const [key,file] of Object.entries(files))assets[key]=await loadImage('art/'+file);
  const sample=await loadImage(await SLWinterPrint());
  const globe=SnowExperience.prototype.still.call({assets},sample,'',true);
  picture('first-globe',globe,300,65);
  picture('first-wide',assets.stage,192,48);
  picture('first-tall',assets.portrait,108,48);
  picture('winter-cabin',sample,720,80,'jpeg');
})().catch(e=>{console.error(e);process.exitCode=1;});
