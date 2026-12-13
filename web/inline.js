'use strict';
// Compact invitations for clients without access to the external storage origin.
// Version byte, flags (deflate, WebP, JPEG), UTF-8 text length, text, photo, CRC16.
const SLInline=(()=>{
  const limit=1300;
  const pack=a=>btoa(String.fromCharCode(...a)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
  const unpack=s=>Uint8Array.from(atob(s.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0));
  function crc(bytes){
    let c=0xffff;
    for(const x of bytes){c^=x<<8;for(let k=0;k<8;k++)c=(c<<1^((c&32768)?4129:0))&65535;}
    return c;
  }
  async function stream(bytes,mode){
    const transform=mode==='pack'?new CompressionStream('deflate-raw'):new DecompressionStream('deflate-raw');
    const r=new Blob([bytes]).stream().pipeThrough(transform).getReader();
    const data=new Uint8Array(12288);let n=0;
    for(;;){
      const {done,value}=await r.read();
      if(done)return data.slice(0,n);
      if(value.length+n>data.length){await r.cancel();throw Error('size');}
      data.set(value,n);n+=value.length;
    }
  }
  async function preview(photo,budget){
    const img=await SLImage(photo),canvas=document.createElement('canvas');
    const w=img.naturalWidth,h=img.naturalHeight;
    for(const [size,q] of [[192,.41],[152,.35],[128,.29],[108,.25],[92,.22],[76,.19],[64,.16],[48,.15],[36,.14]]){
      const scale=Math.min(1,size/Math.max(w,h));
      canvas.width=Math.max(1,Math.round(w*scale));canvas.height=Math.max(1,Math.round(h*scale));
      const c=canvas.getContext('2d',{alpha:false});c.imageSmoothingQuality='high';c.drawImage(img,0,0,canvas.width,canvas.height);
      let data=canvas.toDataURL('image/webp',q);
      if(!data.startsWith('data:image/webp;base64,'))data=canvas.toDataURL('image/jpeg',q);
      const bytes=unpack(data.split(',')[1]);
      if(bytes.length<=budget)return {bytes,format:data.startsWith('data:image/webp;')?2:4};
    }
    return null;
  }
  async function create(gift,sample,home,encodePhoto=preview){
    let text=new TextEncoder().encode(JSON.stringify([gift.to,gift.from,gift.letter]));
    let flags=0;
    try{
      const zipped=await stream(text,'pack');
      if(zipped.length+6<text.length){text=zipped;flags=1;}
    }catch{}
    const space=limit-6-text.length;
    if(space<0)return '';
    let picture=new Uint8Array(0);
    if(gift.photo!==sample){
      if(space<200)return '';
      const result=await encodePhoto(gift.photo,space);
      if(!result||result.bytes.length>space)return '';
      flags|=result.format;picture=result.bytes;
    }
    const body=Uint8Array.of(1,flags,text.length>>8,text.length&255,...text,...picture);
    const sum=crc(body);
    return home+'#p.'+pack(Uint8Array.of(...body,sum>>8,sum&255));
  }
  async function read(hash,sample){
    if(!/^#p\.[a-zA-Z0-9_-]{10,1734}$/.test(hash))throw Error('format');
    const bytes=unpack(hash.slice(3)),body=bytes.subarray(0,-2);
    if(pack(bytes)!==hash.slice(3)||body[0]!==1||body[1]>5||crc(body)!==bytes.at(-2)*256+bytes.at(-1))throw Error('damaged');
    const end=4+body[2]*256+body[3],kind=body[1]&6;
    if(end>body.length||Boolean(kind)!==(body.length>end))throw Error('size');
    const data=body.subarray(4,end);
    const text=(body[1]&1)?await stream(data,'read'):data;
    const [to,from,letter]=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(text));
    if(typeof to!=='string'||to.length>32||typeof from!=='string'||from.length>32||
       typeof letter!=='string'||!letter.trim()||letter.length>1600)throw Error('invalid');
    let photo=sample;
    if(kind){
      const src=body.subarray(end);
      if(kind===2){
        if(String.fromCharCode(...src.slice(0,4),...src.slice(8,12))!=='RIFFWEBP')throw Error('image');
      }else if(src[0]!==255||src[1]!==216)throw Error('image');
      photo='data:image/'+(kind===2?'webp':'jpeg')+';base64,'+btoa(String.fromCharCode(...src));
    }
    return {v:1,to,from,letter,photo};
  }
  return {create,read};
})();
