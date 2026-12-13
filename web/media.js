// A versioned texture URL is shared by the DOM, WebGL and the poster renderer.
// The two small, inline backgrounds stay visible if a high-res fetch fails.
const SLMedia=(()=>{
  const mobile=matchMedia('(max-width:760px), (max-aspect-ratio:9/10)');
  const node=key=>document.getElementById(key+'-data');
  const pending=new Map();
  function load(key){
    const image=node(key);
    if(image.complete && image.naturalWidth)return Promise.resolve(image);
    return new Promise((resolve,reject)=>{
      const done=()=>{
        image.removeEventListener('load',done);image.removeEventListener('error',done);
        if(image.naturalWidth)resolve(image);else reject(Error('texture '+key));
      };
      image.addEventListener('load',done);image.addEventListener('error',done);
      if(image.complete)done();
    });
  }
  function full(key){
    if(!pending.has(key)){
      const task=SLImage(node(key).dataset.full).catch(error=>{pending.delete(key);throw error;});
      pending.set(key,task);
    }
    return pending.get(key);
  }
  function watch(scene){
    const update=async()=>{
      const key=mobile.matches?'portrait':'stage';
      try{
        const image=await full(key);
        scene.assets[key]=image;
        if(node(key).src!==image.src)node(key).src=image.src;
        if(key==='portrait')document.querySelector('.room').style.setProperty('--floor','url("'+image.src+'")');
        if(scene.container.dataset.renderer==='webgl')scene.renderer.changeRoom(key,image);
      }catch{} // The preview is also a complete, working room.
    };
    update();
    if(mobile.addEventListener)mobile.addEventListener('change',update);
    else mobile.addListener(update);
  }
  async function artwork(scene,portrait){
    const key=portrait?'portrait':'stage';
    await Promise.all(['glass',key].map(async name=>{
      try{scene.assets[name]=await full(name);}
      catch{if(!scene.assets[name])throw Error(name);}
    }));
  }
  // For standalone interactive gifts, embed images and fonts only when saving.
  // Never substitute text in a user's letter, or load a URL supplied by a gift.
  async function embed(template){
    const urls=new Set(template.match(/\.\/assets\/[a-z0-9-]+\.[a-f0-9]{12}\.(?:webp|woff|jpg)/g)||[]);
    const assets=await Promise.all([...urls].map(async name=>{
      const res=await fetch(name,{cache:'force-cache',credentials:'omit',referrerPolicy:'no-referrer'});
      if(!res.ok)throw Error('asset unavailable');
      const blob=await res.blob();
      if(!blob.size || blob.type==='text/html')throw Error('missing asset');
      const data=await new Promise((resolve,reject)=>{
        const reader=new FileReader();
        reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(blob);
      });
      return [name,data];
    }));
    for(const [name,data] of assets)template=template.replaceAll(name,()=>data);
    return template;
  }
  return {load,full,watch,artwork,embed};
})();

// Local, opt-in timings. No analytics requests or storage.
const SLTiming=(()=>{
  if(!new URLSearchParams(location.search).has('timing'))return ()=>{};
  const start=performance.getEntriesByType('navigation')[0];
  const panel=document.createElement('output');panel.id='timing';
  panel.style.cssText='position:fixed;left:4px;top:4px;z-index:999;max-width:96vw;background:#101d33eb;color:white;padding:6px;font:12px/1.5 system-ui;pointer-events:none';
  document.body.append(panel);
  const values=new Map();
  return (name,t=performance.now())=>{
    if(values.has(name))return;
    if(start)values.set('首字节',Math.round(start.responseStart));
    const paint=performance.getEntriesByName('first-contentful-paint')[0];
    if(paint)values.set('首次绘制',Math.round(paint.startTime));
    values.set(name,Math.round(t));
    panel.textContent=[...values].map(([k,v])=>k+' '+v+'ms').join(' · ');
  };
})();
