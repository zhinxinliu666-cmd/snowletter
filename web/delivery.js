'use strict';
// GitHub Pages serves a single document. Both kinds of invitation are addressed
// using fragments, so refreshing the page never needs a server-side route.
const SLDelivery=(()=>{
  const asText=bytes=>btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
  const asBytes=text=>Uint8Array.from(atob(text.replaceAll('-','+').replaceAll('_','/')),ch=>ch.charCodeAt(0));
  const digest=async bytes=>asText(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)).subarray(0,24));
  const maximum=780*1024;
  function route(hash){
    if(!hash)return {type:'edit'};
    if(hash==='#example')return {type:'example'};
    if(hash.startsWith('#p.'))return {type:'inline'};
    if(hash.startsWith('#s.'))return {type:'sample',payload:'#'+hash.slice(3)};
    const stored=/^#g\.([a-zA-Z0-9_-]{32})\.([a-zA-Z0-9_-]{43})$/.exec(hash);
    if(stored)return {type:'stored',id:stored[1],secret:stored[2]};
    return {type:'invalid'};
  }
  async function seal(gift,sample){
    const payload=gift.photo===sample?{...gift,photo:'snowletter:mountain:v1'}:gift;
    const plain=new TextEncoder().encode(JSON.stringify(payload));
    if(plain.length+31>maximum)throw Object.assign(Error('size'),{code:413});
    const secret=crypto.getRandomValues(new Uint8Array(32));
    const key=await crypto.subtle.importKey('raw',secret,'AES-GCM',false,['encrypt']);
    const nonce=crypto.getRandomValues(new Uint8Array(12));
    const encrypted=await crypto.subtle.encrypt({name:'AES-GCM',iv:nonce},key,plain);
    const bytes=new Uint8Array(15+encrypted.byteLength);
    bytes.set([83,76,1]);bytes.set(nonce,3);bytes.set(new Uint8Array(encrypted),15);
    const id=await digest(bytes);
    return {bytes,id,hash:'#g.'+id+'.'+asText(secret)};
  }
  async function open(bytes,id,secret,sample){
    if(bytes.length<33||bytes.length>maximum||bytes[0]!==83||bytes[1]!==76||bytes[2]!==1
      ||await digest(bytes)!==id||asText(asBytes(secret))!==secret)throw Error('packet');
    const key=await crypto.subtle.importKey('raw',asBytes(secret),'AES-GCM',false,['decrypt']);
    const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(3,15)},key,bytes.slice(15));
    const gift=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(plain));
    if(gift.photo==='snowletter:mountain:v1')gift.photo=sample;
    return gift;
  }
  return {seal,open,route};
})();
