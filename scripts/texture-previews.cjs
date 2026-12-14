// Optional, run with the same @napi-rs/canvas as preview-art.cjs.
// Check the mip levels in as data URLs so the production build is dependency-free.
const {createCanvas,loadImage}=require('@napi-rs/canvas');
const {writeFileSync}=require('node:fs');
async function build(){
  const previews={};
  for(const [file,width,quality] of [
    ['environment.webp',112,53],['base.webp',320,68],['objects.webp',224,56],
    ['chalet.webp',224,62],['train.webp',256,61],['glass.webp',240,56],
    ['winter-cabin.jpg',240,70],['first-globe.webp',184,60]
  ]){
    const src=await loadImage('art/'+file);
    const canvas=createCanvas(width,Math.round(width*src.height/src.width));
    const c=canvas.getContext('2d');
    c.imageSmoothingQuality='high';
    c.drawImage(src,0,0,width,canvas.height);
    if(file.endsWith('.webp')){
      // Keep the silhouette without the cost of lossless 8-bit alpha at this scale.
      const pixels=c.getImageData(0,0,width,canvas.height);
      const step=file==='glass.webp'?4:17;
      for(let i=3;i<pixels.data.length;i+=4)pixels.data[i]=step*Math.round(pixels.data[i]/step);
      c.putImageData(pixels,0,0);
    }
    const mime=file.endsWith('.jpg')?'image/jpeg':'image/webp';
    previews[file]='data:'+mime+';base64,'+canvas.toBuffer(mime,quality).toString('base64');
  }
  writeFileSync('art/first-textures.json',JSON.stringify(previews,null,2)+'\n');
}
build().catch(e=>{console.error(e);process.exitCode=1;});
