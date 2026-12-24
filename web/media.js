// A versioned texture URL is shared by the DOM, WebGL and the poster renderer.
// Every layer has a self-contained first frame. An upgrade can fail independently.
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
      const task=SLImage(node(key).dataset.full,'low').catch(error=>{pending.delete(key);throw error;});
      pending.set(key,task);
    }
    return pending.get(key);
  }
  // Upgrades never replace the sample DOM node. Its data URL is also the
  // identity used by existing QR links, drafts and the offline export.
  async function upgrade(scene,key){
    const name=key==='env'?'environment':key;
    try{
      const image=await full(key);
      if(scene.assets[name]===image)return;
      scene.assets[name]=image;
      if(key==='stage'||key==='portrait'){
        if(node(key).src!==image.src)node(key).src=image.src;
        if(key==='portrait')document.querySelector('.room').style.setProperty('--floor','url("'+image.src+'")');
      }
      if(key==='sample'){
        if(scene.photo===node('sample'))scene.setPhoto(image,true);
      }else if(key!=='glass' && scene.container.dataset.renderer==='webgl'){
        scene.renderer.changeTexture(key,image);
      }
    }catch{} // Keep the working inline version, including on a poor connection.
  }
  function watch(scene){
    const update=()=>upgrade(scene,mobile.matches?'portrait':'stage');
    update();
    if(mobile.addEventListener)mobile.addEventListener('change',update);
    else mobile.addListener(update);
  }
  const props=['base','objects','chalet','train'];
  function detail(scene){
    // Prioritize the active photo and the room over the two largest sprite sheets.
    watch(scene);
    if(scene.photo===node('sample'))upgrade(scene,'sample');
    for(const key of ['env',...props])upgrade(scene,key);
  }
  async function artwork(scene,portrait,sample=false){
    const keys=[portrait?'portrait':'stage','glass',...props];
    if(sample)keys.push('sample');
    await Promise.all(keys.map(key=>upgrade(scene,key)));
  }
  // For standalone interactive gifts, embed images, fonts and the carol only when saving.
  // Never substitute text in a user's letter, or load a URL supplied by a gift.
  async function embed(template){
    const urls=new Set(template.match(/\.{1,2}\/assets\/[a-z0-9-]+\.[a-f0-9]{12}\.(?:webp|woff|jpg|mp3)/g)||[]);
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
  return {load,full,watch,detail,upgrade,artwork,embed};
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
