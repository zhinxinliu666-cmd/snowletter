'use strict';
// A short greeting with the bundled photograph fits entirely in the URL fragment.
// The fragment is read locally, and is never part of a request to the letter API.
// Version 1 always refers to the original winter street photograph.
const SLPortable=(()=>{
  const maxBytes=264;
  const encode=bytes=>btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
  // A checksum catches truncated links. It is not an identity or access check.
  function checksum(data){
    let sum=0xffff;
    for(const v of data){
      sum^=v<<8;
      for(let n=0;n<8;n++)sum=((sum<<1)^((sum&0x8000)?0x1021:0))&0xffff;
    }
    return sum;
  }
  function link(gift,sample,root,suffix='/snow#'){
    if(!gift||gift.v!==1||!sample||gift.photo!==sample||typeof gift.to!=='string'||typeof gift.from!=='string'
      ||typeof gift.letter!=='string'||gift.to.length>32||gift.from.length>32||!gift.letter.trim())return '';
    const utf8=new TextEncoder();
    const a=utf8.encode(gift.to),b=utf8.encode(gift.from),c=utf8.encode(gift.letter);
    if(a.length+b.length+c.length>maxBytes)return '';
    const payload=Uint8Array.of(1,a.length,b.length,...a,...b,...c);
    const sum=checksum(payload);
    return root+suffix+encode(Uint8Array.of(...payload,sum>>8,sum&255));
  }
  function read(hash,sample){
    const text=hash.slice(1);
    if(hash[0]!=='#'||!sample||!/^[A-Za-z0-9_-]{8,360}$/.test(text))throw Error('missing');
    const buf=Uint8Array.from(atob(text.replace(/-/g,'+').replace(/_/g,'/')),x=>x.charCodeAt(0));
    const data=buf.subarray(0,-2);
    if(encode(buf)!==text||data[0]!==1||data.length>maxBytes+3||checksum(data)!==buf[buf.length-2]*256+buf[buf.length-1])throw Error('truncated');
    const endTo=3+data[1],endFrom=endTo+data[2];
    if(endFrom>=data.length)throw Error('invalid');
    const utf8=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true});
    const to=utf8.decode(data.subarray(3,endTo)),from=utf8.decode(data.subarray(endTo,endFrom)),letter=utf8.decode(data.subarray(endFrom));
    if(to.length>32||from.length>32||!letter.trim())throw Error('invalid');
    return {v:1,photo:sample,to,from,letter};
  }
  return {link,read};
})();
