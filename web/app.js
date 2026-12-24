(async()=>{
  const get=id=>document.getElementById(id);
  const hosted='https://snowletter-crystal-post.zhinxin-liu666.chatgpt.site';
  const protocolOK=location.protocol==='http:'||location.protocol==='https:';
  const development=protocolOK && /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  const origin=development?location.origin:hosted, local=!protocolOK;
  const pages=protocolOK && !!document.querySelector('meta[name="snowletter-host"][content="pages"]');
  const home=pages?new URL('./',location.href).href:origin+'/';
  // A recipient gets a blank composition with its own reload-safe draft.
  // The new URL has neither the incoming fragment nor a previous sender's draft.
  const english=document.documentElement?.lang==='en';
  const composeURL=(local&&english?'https://zhinxinliu666-cmd.github.io/snowletter/en/':home)+'?write=1';
  const writing=!local&&!location.hash&&new URLSearchParams(location.search).get('write')==='1';
  let draftKey=pages?'snowletter-pages-v1:'+home:'snowletter-draft-v2';
  if(writing){
    const id=history.state?.snowDraft||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
    try{history.replaceState({...history.state,snowDraft:id},'');}catch{}
    draftKey+=':write:'+id;
  }
  const openDialog=dialog=>{
    if(dialog.hasAttribute('open'))return;
    try{dialog.showModal();}catch{dialog.setAttribute('open','');}
  };
  const closeDialog=dialog=>{if(dialog.close)dialog.close();else dialog.removeAttribute('open');};
  const cleanHead=[...document.head.querySelectorAll('meta[charset],meta[name="viewport"],meta[name="referrer"],meta[name="theme-color"],title,#snow-style')].map(n=>n.outerHTML).join('\n');
  const cleanShell=get('shell').outerHTML;
  const source=[...document.querySelectorAll('#font-credits,script[type="text/x-glsl"],#app-code')].map(n=>n.outerHTML).join('\n');
  const base64u=buffer=>btoa(String.fromCharCode(...new Uint8Array(buffer))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
  const unbase=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),ch=>ch.charCodeAt(0));
  const example={v:1,to:'亲爱的你',from:'一个惦记你的人',photo:get('sample-data').src,
    letter:'山里的雪停了，屋子里还亮着灯。我在窗边留了个位置，等你来喝一杯热巧克力。\n\n等我们见面的时候，一起去看雪吧。\n\n圣诞快乐。'};
  const enclosed=get('enclosed').textContent;
  const state={choice:null,photo:null,image:null,mode:'load',showing:null,revision:0,ticket:null,url:'',lastGift:null,photoJob:0,photoBusy:false};
  let sharedCard=null;
  function makeTicket(){try{return base64u(crypto.getRandomValues(new Uint8Array(24)));}catch{return null;}}
  function remember(){
    try{sessionStorage.setItem(draftKey,JSON.stringify({choice:state.choice,photo:state.choice==='upload'?state.photo:null,to:get('to').value,from:get('from').value,letter:get('message').value,ticket:state.ticket,url:state.url}));}catch{}
  }
  const portableLink=gift=>pages?SLPortable.link(gift,example.photo,home,'#s.'):SLPortable.link(gift,example.photo,origin);
  function count(){get('letter-count').textContent=get('message').value.length+' / 1600';}
  function restore(){
    let d;try{d=JSON.parse(sessionStorage.getItem(draftKey));}catch{return;}
    if(!d)return;
    if(d.choice==='upload' && typeof d.photo==='string' && d.photo.startsWith('data:image/jpeg;base64,') && d.photo.length<=1420000){state.photo=d.photo;state.choice='upload';}
    if(d.choice==='example'){state.photo=example.photo;state.choice='example';}
    if(state.photo){showThumb(state.photo,state.choice==='upload'?'照片已放好':'已放入示例照片','点击可以更换');get('use-sample').hidden=true;}
    for(const name of ['to','from'])if(typeof d[name]==='string')get(name).value=d[name].slice(0,32);
    if(typeof d.letter==='string')get('message').value=d.letter.slice(0,1600);
    state.ticket=typeof d.ticket==='string'&&/^[A-Za-z0-9_-]{32}$/.test(d.ticket)?d.ticket:null;
    if(state.ticket && d.url===origin+'/s/'+state.ticket){state.url=d.url;state.lastGift=readDraft(false);}
    if(pages && typeof d.url==='string' && d.url.startsWith(home+'#g.') && SLDelivery.route(d.url.slice(home.length)).type==='stored'){
      state.url=d.url;state.lastGift=readDraft(false);
    }
    if(state.choice==='example' && d.url && !state.url){
      const gift=readDraft(false);
      if(d.url===portableLink(gift)){state.url=d.url;state.lastGift=gift;}
    }
    count();
  }
  const sound=new SLChimes();
  const baseRenderer=SnowExperience.start(get('stage'),sound).catch(()=>{
    get('wish-hint').textContent='互动素材没能加载。仍可读信或写信。';
    get('stage').removeAttribute('aria-busy');
    return null;
  });
  const panels=(which)=>{
    for(const id of ['editor','recipient','notice'])get(id).hidden=id!==which;
    state.mode=which;get('layout').dataset.view=which;
    get('shell').dataset.screen=which;
    get('look-photo').hidden=which!=='recipient';
    if(which!=='notice')SLTiming(which==='editor'?'可写信':'可拆信');
  };
  function header(which){
    get('show-example').hidden=which!=='editor';get('back-editor').hidden=which!=='preview';
    for(const link of document.querySelectorAll('[data-compose]')){
      link.hidden=which!=='gift';link.href=composeURL;
    }
    for(const button of document.querySelectorAll('[data-edit]')){
      button.hidden=which!=='preview';
      button.textContent=state.showing===example?'开始写贺卡':'返回继续编辑';
    }
    get('recipient-poster').hidden=get('letter-poster').hidden=which==='preview';
  }
  function feedback(text=''){get('form-status').textContent=text;}
  function dirty(){
    state.revision++;state.ticket=null;state.url='';state.lastGift=null;
    forgetCard();get('gift-url').value='';get('copy-status').textContent='';
    get('generate').querySelector('span').textContent='生成贺卡并分享';feedback();count();remember();
  }
  function readDraft(check=true){
    if(!state.choice){if(check){feedback('先选一张照片，也可以用示例照片试试。');get('choose-photo').focus();}return null;}
    if(state.photoBusy){if(check)feedback('等照片放好再试一次。');return null;}
    const value=get('message').value;
    if(!value.trim()){if(check){feedback('写一句祝福，这封信就有内容了。');get('message').focus();}return null;}
    return {v:1,photo:state.photo,to:get('to').value.trim(),from:get('from').value.trim(),letter:value};
  }
  function valid(item){
    return item && item.v===1 && typeof item.photo==='string' && item.photo.length<=1420000 && /^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(item.photo)
      && typeof item.to==='string' && item.to.length<=32 && typeof item.from==='string' && item.from.length<=32
      && typeof item.letter==='string' && !!item.letter.trim() && item.letter.length<=1600;
  }
  function showThumb(url,label,detail){
    const img=new Image();img.alt='';img.src=url;get('thumb').replaceChildren(img);get('photo-label').textContent=label;get('photo-detail').textContent=detail;
  }
  async function showEditor(){
    sound.music.gift=false;sound.music.paint();
    state.showing=null;panels('editor');header('editor');get('generate').querySelector('span').textContent=state.url?'分享我的贺卡':'生成贺卡并分享';get('stage').style.visibility='';
    get('stage-label').textContent=state.choice==='upload'?'你的照片':'示例照片';
    const scene=await baseRenderer;
    if(scene && state.mode==='editor'){
      const url=state.photo||example.photo;
      const image=state.image||(url===example.photo?get('sample-data'):await SLImage(url));
      if(state.mode==='editor' && url===(state.photo||example.photo)){
        scene.setPhoto(image);scene.setName(get('to').value.trim());
      }
    }
  }
  async function showGift(item,preview=false){
    const photo=item.photo===example.photo?SLMedia.load('sample'):SLImage(item.photo);
    state.showing=item;panels('recipient');header(preview?'preview':'gift');
    if(!preview)sound.music.receive();
    get('stage').style.visibility='';get('stage-label').textContent='专属水晶球';
    get('recv-intro').textContent=item.to?item.to+'，这场雪寄给你。':'有人把一个冬天寄给了你。';
    get('env-to').textContent=item.to?item.to+' 亲启':'请你亲启';
    get('mail-to').textContent=item.to?item.to+'，亲启':'有一张贺卡给你';
    get('mail-from').textContent=item.from?'来自 '+item.from:'一封圣诞来信';
    get('envelope').setAttribute('aria-describedby','mail-to mail-from');
    get('sender-line').textContent=item.from?'寄信人 · '+item.from:'';
    get('letter-title').textContent=item.to||'亲爱的你';
    get('letter-body').textContent=item.letter;get('letter-sign').textContent=item.from?'—— '+item.from:'';
    if(preview)window.scrollTo({top:0,behavior:'instant'});
    const [scene,img]=await Promise.all([baseRenderer,photo]);
    if(scene && state.showing===item){scene.setPhoto(img,!!scene.incoming);scene.setName(item.to);SLTiming('收信照片就绪');}
  }
  function showNotice(title,detail,retry=false){
    panels('notice');header('gift');get('stage').style.visibility=title==='正在拆封'?'':'hidden';get('notice-title').textContent=title;get('notice-text').textContent=detail;get('retry').hidden=!retry;
  }
  function pickSample(){
    dirty();state.photoJob++;state.photoBusy=false;state.choice='example';state.photo=example.photo;
    warmArtwork();const job=state.photoJob;SLMedia.load('sample').then(async img=>{
      if(job!==state.photoJob)return;state.image=img;const r=await baseRenderer;if(r && job===state.photoJob && state.mode==='editor')r.setPhoto(img);
    });showThumb(example.photo,'已放入示例照片','点击更换为自己的照片');get('use-sample').hidden=true;get('stage-label').textContent='示例照片';remember();
  }
  async function compress(file){
    if(file.size>48*1024*1024)throw Error('这张照片太大了，请选择小于 48 MB 的图片。');
    const src=URL.createObjectURL(file),canvas=document.createElement('canvas');
    try{
      const img=await within(SLImage(src),12000);
      let size=1920;
      while(size>=360){
        const factor=Math.min(1,size/Math.max(img.naturalWidth,img.naturalHeight));
        canvas.width=Math.max(1,Math.round(img.naturalWidth*factor));canvas.height=Math.max(1,Math.round(img.naturalHeight*factor));
        const ctx=canvas.getContext('2d',{alpha:false});ctx.fillStyle='#fff9ee';ctx.fillRect(0,0,canvas.width,canvas.height);
        ctx.imageSmoothingQuality='high';ctx.drawImage(img,0,0,canvas.width,canvas.height);
        for(const q of [.94,.87,.8]){
          const blob=await encode(canvas,q);
          if(blob.type==='image/jpeg'&&blob.size<(pages?577000:1049000))return await dataFromBlob(blob);
        }
        size=Math.floor(size*.78);
      }
      throw Error('这张照片处理失败，可以换一张 JPG 试试。');
    }finally{release(canvas);URL.revokeObjectURL(src);}
  }
  async function upload(file){
    if(!file)return;
    const job=++state.photoJob;state.photoBusy=true;dirty();warmArtwork();feedback('正在把照片放进水晶球……');
    try{
      const photo=await compress(file),img=await within(SLImage(photo),3000);if(job!==state.photoJob)return;
      state.choice='upload';state.photo=photo;state.image=img;showThumb(photo,'照片已放好','点击更换照片');get('use-sample').hidden=true;
      get('stage-label').textContent='你的照片';feedback();remember();
      baseRenderer.then(r=>{if(r && job===state.photoJob && state.mode==='editor')r.setPhoto(img);});
    }catch(e){if(job===state.photoJob)feedback(/decode|timeout|encode|read/i.test(e.message)?'没有读出这张照片，请试 JPG、PNG 或 WebP。':e.message);}
    finally{if(job===state.photoJob)state.photoBusy=false;get('photo-file').value='';}
  }
  get('choose-photo').addEventListener('click',()=>get('photo-file').click());
  get('photo-file').addEventListener('change',e=>upload(e.target.files[0]));
  get('use-sample').addEventListener('click',pickSample);
  const zone=get('drop-zone');
  for(const k of ['dragenter','dragover'])zone.addEventListener(k,e=>{e.preventDefault();zone.classList.add('over');});
  zone.addEventListener('dragleave',()=>zone.classList.remove('over'));zone.addEventListener('drop',e=>{e.preventDefault();zone.classList.remove('over');upload(e.dataTransfer.files[0]);});
  for(const id of ['to','from','message'])get(id).addEventListener('input',()=>{dirty();if(id==='to')baseRenderer.then(r=>r?.setName(get('to').value.trim()));});
  get('shake').addEventListener('click',()=>baseRenderer.then(r=>r?.shake()));
  get('zoom').addEventListener('click',()=>baseRenderer.then(r=>r?.toggleZoom()));
  get('show-example').addEventListener('click',()=>showGift(example,true));
  function editAgain(){
    closeDialog(get('letter-dialog'));
    showEditor();
    frameEditor();
  }
  function frameEditor(){
    if(writing){
      get('shell').dataset.composeFirst='true';
      window.scrollTo({top:0,behavior:'instant'});
      return;
    }
    if(matchMedia('(max-width:760px), (max-aspect-ratio:9/10)').matches){
      requestAnimationFrame(()=>{
        if(state.mode==='editor')get('editor').scrollIntoView({behavior:'instant',block:'center'});
      });
    }
  }
  get('back-editor').addEventListener('click',editAgain);
  for(const button of document.querySelectorAll('[data-edit]'))button.addEventListener('click',editAgain);
  get('preview').addEventListener('click',()=>{const item=readDraft();if(item)showGift(item,true);});
  get('envelope').addEventListener('click',()=>{
    const e=get('envelope');if(e.classList.contains('opening'))return;e.classList.add('opening');sound.play('open');
    const opening=state.showing;
    setTimeout(()=>{
      e.classList.remove('opening');
      if(!opening||state.showing!==opening)return;
      const dialog=get('letter-dialog');
      openDialog(dialog);dialog.scrollTop=0;get('close-letter').focus({preventScroll:true});
    },matchMedia('(prefers-reduced-motion: reduce)').matches?0:420);
  });
  get('close-letter').addEventListener('click',()=>closeDialog(get('letter-dialog')));
  for(const id of ['letter-dialog','ready','poster-dialog'])get(id).addEventListener('click',e=>{if(e.target===get(id))closeDialog(get(id));});
  async function saveGift(item){
    feedback('正在打包互动文件…');
    let portable;
    try{portable=await SLMedia.embed('<head>'+cleanHead+'</head><body>'+cleanShell);}
    catch{feedback('离线素材下载未完成。请检查网络后重试，或保存带正文的图片。');return;}
    const data=document.createElement('script');data.type='application/json';data.id='enclosed';
    data.textContent=JSON.stringify(item).replace(/</g,'\\u003c').replace(/>/g,'\\u003e').replace(/&/g,'\\u0026');
    const content='<!doctype html><html lang="zh-CN">'+portable+data.outerHTML+source+'</body></html>';
    const url=URL.createObjectURL(new Blob([content],{type:'text/html;charset=UTF-8'})),a=document.createElement('a');a.href=url;a.download='一封雪中来信.html';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),90000);
    feedback('礼物文件已生成，用浏览器打开就能转动水晶球、读信。');
  }
  get('save-file').addEventListener('click',()=>{const item=readDraft();if(item)saveGift(item);});
  // Every deadline also covers stalled promise implementations in in-app browsers.
  function within(task,ms,expire){
    let timer;
    const limit=new Promise((_,reject)=>{timer=setTimeout(()=>{
      expire?.();reject(Object.assign(Error('timeout'),{name:'AbortError'}));
    },ms);});
    return Promise.race([task,limit]).finally(()=>clearTimeout(timer));
  }
  async function request(path,options={},deadline=9000){
    const ctrl=new AbortController();
    return within((async()=>{
      const res=await fetch(origin+path,{...options,credentials:'omit',referrerPolicy:'no-referrer',signal:ctrl.signal});
      if(!res.ok)throw Object.assign(Error('http'),{code:res.status});
      return options.method==='POST'?res.json():res.arrayBuffer();
    })(),deadline,()=>ctrl.abort());
  }
  const mobile=matchMedia('(pointer: coarse), (max-width:760px)').matches;
  const ready=get('ready'),display=get('invitation'),progress=get('preparing-card'),save=get('save-invitation');
  const smallScreenSave=get('poster-dialog');
  const release=c=>{if(c)c.width=c.height=1;};
  function forgetCard(){
    if(!sharedCard)return;
    clearTimeout(sharedCard.timer);
    if(sharedCard.objectURL)URL.revokeObjectURL(sharedCard.objectURL);
    release(sharedCard.scene);
    sharedCard=null;
  }
  function encode(canvas,quality){
    return within(new Promise((resolve,reject)=>{
      canvas.toBlob(blob=>blob?.size?resolve(blob):reject(Error('encode')),'image/jpeg',quality);
    }),3200);
  }
  function dataFromBlob(blob){
    return within(new Promise((resolve,reject)=>{
      const reader=new FileReader();
      reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(Error('read'));
      reader.readAsDataURL(blob);
    }),2500);
  }
  function fileFor(blob,name){
    try{
      const file=new File([blob],name,{type:blob.type});
      if(typeof navigator.share==='function'&&navigator.canShare?.({files:[file]}))return file;
    }catch{}
    return null;
  }
  function canCopyImage(){try{return typeof ClipboardItem==='function' && !!navigator.clipboard?.write;}catch{return false;}}
  async function copyPicture(image,notice){
    const c=document.createElement('canvas');
    try{
      if(!canCopyImage()||!image.complete||!image.naturalWidth)throw Error();
      c.width=image.naturalWidth;c.height=image.naturalHeight;c.getContext('2d').drawImage(image,0,0);
      const png=new Promise((resolve,reject)=>c.toBlob(file=>file?resolve(file):reject(Error()),'image/png'));
      await navigator.clipboard.write([new ClipboardItem({'image/png':png})]);
      notice.textContent='图片已复制。可以粘贴到聊天框发送。';
    }catch{notice.textContent='未能复制，请长按上方图片保存。';}
    finally{release(c);}
  }
  get('copy-image').addEventListener('click',()=>copyPicture(display,get('copy-status')));
  get('copy-poster').addEventListener('click',()=>copyPicture(get('poster-image'),get('poster-info')));
  // Present the actual image, free of overlays. File sharing must start inside a tap.
  let viewerFile=null;
  function zoomImage(enlarged){
    const view=get('image-window'),button=get('magnify');
    view.dataset.zoom=enlarged?'in':'out';
    button.setAttribute('aria-pressed',String(enlarged));
    button.textContent=enlarged?'还原大小':'放大图片';
    view.scrollLeft=(view.scrollWidth-view.clientWidth)/2;
    view.scrollTop=(view.scrollHeight-view.clientHeight)/2;
  }
  function toggleImage(){zoomImage(get('image-window').dataset.zoom!=='in');}
  get('poster-image').addEventListener('click',toggleImage);
  get('magnify').addEventListener('click',toggleImage);
  get('look-photo').addEventListener('click',()=>{if(state.showing)fullImage(true,{gift:state.showing});});
  function fullImage(photo=false,card=sharedCard){
    if(!card||(!photo&&!card.blob))return;
    const img=get('poster-image'),link=get('download-poster');
    const bundled=photo&&card.gift.photo===example.photo;
    const src=photo?(bundled?get('sample-data').dataset.full||example.photo:card.gift.photo):card.objectURL;
    viewerFile=card.file;
    if(photo)viewerFile=null;
    if(photo&&src.startsWith('data:image/')){
      const [type,body]=src.split(','),mime=type.slice(5,-7);
      viewerFile=fileFor(new Blob([unbase(body)],{type:mime}),'Snowletter.'+(mime==='image/webp'?'webp':'jpg'));
    }
    img.onerror=()=>{
      img.onerror=null;
      if(bundled)img.src=link.href=example.photo;
      else if(!photo)img.src=card.objectURL;
    };
    img.onload=()=>{
      if(!photo)return;
      const tiny=!bundled&&Math.max(img.naturalWidth,img.naturalHeight)<=192;
      get('poster-info').textContent=tiny?'这张照片是缩略图。请寄信人用原照片重新生成扫码贺卡。':img.naturalWidth+' × '+img.naturalHeight;
    };
    img.src=src;link.href=src;link.download=photo?(src.startsWith('data:image/webp')?'照片.webp':'照片.jpg'):save.download;
    get('poster-title').textContent=photo?'单独保存照片':'保存高清图';
    get('native-save').hidden=!viewerFile;
    get('copy-poster').hidden=!!viewerFile||!canCopyImage();
    get('poster-info').textContent='';
    const size=!photo?card.width+' × '+card.height+' · ':'';
    get('save-guide').textContent=size+(viewerFile?'长按图片保存，或点「系统分享」选择存储图像。':'长按图片保存。微信里若没有保存选项，请用系统浏览器打开。');
    openDialog(smallScreenSave);smallScreenSave.scrollTop=0;zoomImage(false);
    if(!photo&&mobile)dataFromBlob(card.blob).then(data=>{
      if(img.src===src&&smallScreenSave.hasAttribute('open'))img.src=data;
    }).catch(()=>{});
  }
  async function shareFile(file,viewer){
    if(!file)return;
    try{await navigator.share({files:[file]});}
    catch(err){
      if(err.name==='AbortError')return;
      if(!viewer)fullImage();
      get('poster-info').textContent='这里无法调起分享，请长按图片或下载。';
    }
  }
  get('system-share').addEventListener('click',()=>shareFile(sharedCard?.file,false));
  get('native-save').addEventListener('click',()=>shareFile(viewerFile,true));
  get('view-photo').addEventListener('click',()=>fullImage(true));
  display.addEventListener('click',()=>fullImage());
  save.addEventListener('click',event=>{if(mobile){event.preventDefault();fullImage();}});
  get('close-poster').addEventListener('click',()=>closeDialog(smallScreenSave));
  smallScreenSave.addEventListener('close',()=>{viewerFile=null;get('poster-image').removeAttribute('src');});
  // Start detail requests while composing. The local picture never needs network or WebGL.
  function warmArtwork(){
    baseRenderer.then(scene=>scene&&SLMedia.artwork(scene,true,state.choice==='example')).catch(()=>{});
  }
  async function resources(gift,short){
    const sample=gift.photo===example.photo;
    const photo=sample?SLMedia.load('sample'):state.photo===gift.photo&&state.image?state.image:SLImage(gift.photo);
    const [img,live]=await Promise.all([within(Promise.resolve(photo),2200),within(baseRenderer,350).catch(()=>null)]);
    const scene=live||{assets:Object.fromEntries(['base','objects','chalet','train','sample','glass','stage','portrait'].map(k=>[k,get(k+'-data')])),still:SnowExperience.prototype.still};
    const detail=live&&SLMedia.artwork(scene,short,sample);
    if(detail)await within(detail,420).catch(()=>{});
    return {scene,detail,img:sample?scene.assets.sample||img:img};
  }
  function controls(card){
    const qr=card.mode==='qr',has=!!card.url,linked=qr&&has;
    get('formats').hidden=card.noteOnly;
    get('pick-qr').textContent=card.pending?(card.retrying?'正在重试…':'二维码生成中…'):has?(qr?'扫码贺卡':'查看二维码'):'重试二维码';
    get('pick-qr').disabled=card.pending;
    get('pick-qr').setAttribute('aria-pressed',String(qr));get('pick-note').setAttribute('aria-pressed',String(!qr));
    get('open-result').hidden=get('copy').hidden=!linked;
    get('open-result').href=linked?card.url:'';
    get('gift-url').hidden=true;get('gift-url').value=linked?card.url:'';
    get('make-light').hidden=card.noteOnly||!pages||card.pending||!(card.failed||card.url.startsWith(home+'#g.'));
    get('handoff').hidden=english||!card.failed;
    if(!card.blob)return;
    const tip=card.file?'点「分享给朋友」，或保存后发原图。':mobile?'长按上图保存，再用微信发原图。':canCopyImage()?'复制图片后粘贴到聊天框。':'下载图片后发给朋友。';
    const preview=card.url.startsWith(home+'#p.')&&card.gift.photo!==example.photo;
    const label=qr?(preview?'扫码仅显示缩略图。':'朋友长按识别二维码即可拆信。'):
      card.failed?'二维码暂不可用，可发送这张含正文的图。':card.pending?'高清图已就绪，二维码仍在生成。':has?'这张图含正文。点上方查看二维码。':'此图含正文，可直接保存。';
    get('card-guide').textContent=label+(card.received?'':tip);
  }
  async function paint(card,mode,page=0){
    if(!card||sharedCard!==card)return;
    const token=++card.job,qr=mode==='qr',url=qr?card.url:'';
    const current=()=>sharedCard===card&&token===card.job;
    card.mode=mode;card.page=page;card.blob=card.file=null;
    if(card.objectURL)URL.revokeObjectURL(card.objectURL);
    card.objectURL='';
    save.hidden=display.hidden=get('system-share').hidden=get('copy-image').hidden=get('poster-pages').hidden=get('redraw').hidden=true;
    display.removeAttribute('src');save.removeAttribute('href');
    progress.hidden=false;progress.textContent=qr&&!url?'正在连接寄信服务…':'正在绘制高清贺卡…';
    display.parentElement.setAttribute('aria-busy','true');
    get('copy-status').textContent='';get('card-guide').textContent=qr&&!url?'也可以点「高清图」直接保存。':'';
    controls(card);
    if(qr&&!url)return;
    const short=qr||SLFitsNote(card.gift);
    try{
      const {scene,img,detail}=await resources(card.gift,short);
      if(!current())return;
      const room=scene.assets[short?'portrait':'stage'];
      let blob,count=1;
      for(const scale of [1.5,1]){
        let canvas,globe;
        try{
          if(!short&&card.pages&&card.scale===scale){
            canvas=card.pages.page(page);count=card.pages.count;
          }else{
            globe=scene.still(img,card.gift.to,short,scale);
            if(short)canvas=SLInvitation(card.gift,url,globe,scene.assets.portrait,scale);
            else{
              release(card.scene);card.scene=globe;globe=null;
              card.pages=SLPostcards(card.gift,'',card.scene,scale);
              card.scale=scale;count=card.pages.count;canvas=card.pages.page(page);
            }
          }
          release(globe);globe=null;
          blob=await encode(canvas,.96);
          if(blob.type!=='image/jpeg')throw Error('format');
          card.width=canvas.width;card.height=canvas.height;
          break;
        }catch(err){if(!current()||scale===1)throw err;}
        finally{release(canvas);release(globe);}
      }
      if(!current())return;
      const name=qr?'雪中来信-扫码贺卡.jpg':'雪中来信-'+(page+1)+'.jpg';
      card.blob=blob;card.file=fileFor(blob,name);card.objectURL=URL.createObjectURL(blob);
      display.src=save.href=card.objectURL;save.download=name;
      display.alt=qr?'扫码贺卡，点按放大':'含正文的贺卡，点按放大';
      display.hidden=save.hidden=false;
      get('system-share').hidden=card.received||!card.file;
      get('copy-image').hidden=!!card.file||!canCopyImage();
      get('poster-pages').hidden=count===1;
      get('poster-number').textContent=(page+1)+' / '+count;
      get('poster-prev').disabled=!page;get('poster-next').disabled=page>=count-1;
      progress.hidden=true;controls(card);
      if(detail&&room?.naturalWidth<500)detail.then(()=>{
        if(!current()||scene.assets[short?'portrait':'stage']===room)return;
        get('redraw').textContent='更新高清背景';get('redraw').hidden=false;
      }).catch(()=>{});
      SLTiming(qr?'扫码图就绪':'信纸图就绪');
    }catch{
      if(!current())return;
      progress.textContent='本次绘图未完成';get('redraw').textContent='重新出图';
      get('redraw').hidden=false;
      get('card-guide').textContent=qr?'可先复制收信链接，或切换到高清图。':'可单独保存照片，或重新出图。';
    }finally{if(current())display.parentElement.setAttribute('aria-busy','false');}
  }
  function sheet(gift,noteOnly=false,received=false){
    forgetCard();
    const card={gift,url:'',job:0,noteOnly,received,page:0};
    sharedCard=card;get('share-title').textContent=noteOnly?'保存高清图':'分享给朋友';
    openDialog(ready);ready.scrollTop=0;
    return card;
  }
  function shareOptions(gift,url){
    const card=sheet(gift);card.url=url;return paint(card,'qr');
  }
  function poster(gift,received=false){
    if(gift)return paint(sheet(gift,true,received),'note');
  }
  get('poster-prev').addEventListener('click',()=>paint(sharedCard,'note',sharedCard.page-1));
  get('poster-next').addEventListener('click',()=>paint(sharedCard,'note',sharedCard.page+1));
  get('pick-note').addEventListener('click',()=>{if(sharedCard.mode!=='note')paint(sharedCard,'note');});
  get('pick-qr').addEventListener('click',()=>{
    const card=sharedCard;
    if(!card.url)publish(card);
    else if(card.mode!=='qr')paint(card,'qr');
  });
  get('redraw').addEventListener('click',()=>{
    sharedCard.pages=null;
    return paint(sharedCard,sharedCard.mode,sharedCard.page);
  });
  get('close-share').addEventListener('click',()=>closeDialog(ready));
  ready.addEventListener('close',()=>{if(!ready.hasAttribute('open'))forgetCard();});
  get('save-poster').addEventListener('click',()=>poster(readDraft()));
  async function copyLink(){
    const field=get('gift-url');
    try{await navigator.clipboard.writeText(field.value);get('copy-status').textContent='已复制，把链接粘贴到朋友的聊天框即可。';}
    catch{field.hidden=false;field.focus();field.select();field.setSelectionRange(0,field.value.length);let done=false;try{done=document.execCommand('copy');}catch{}
      get('copy-status').textContent=done?'链接已复制，可以发给朋友了。':'链接已选中，可长按复制完整链接。';}
  }
  get('copy').addEventListener('click',copyLink);
  function parcel(gift){
    if(!state.ticket)state.ticket=makeTicket();
    remember();
    return {ticket:state.ticket,gift};
  }
  async function destination(card,version){
    const {gift}=card;
    const direct=portableLink(gift);
    if(direct)return direct;
    if(pages&&gift.photo===example.photo){
      const link=await within(SLInline.create(gift,example.photo,home),800).catch(()=>'');
      if(link)return link;
    }
    if(navigator.onLine===false||state.revision!==version)throw Error('offline');
    if(pages){
      const packet=await SLDelivery.seal(gift,example.photo);
      // The service indexes ciphertext by its digest. Reuse it even if only the reply was lost.
      const active=()=>sharedCard===card&&card.pending&&state.revision===version&&navigator.onLine!==false;
      if(!active())throw Error('cancelled');
      const upload=()=>request('/api/gifts',{method:'POST',headers:{'Content-Type':'application/octet-stream'},body:packet.bytes},6500);
      let receipt;
      try{receipt=await upload();}
      catch(err){
        const transient=err.name==='AbortError'||err.name==='TypeError'||err.code===408||err.code>=500;
        if(!transient||!active())throw err;
        card.retrying=true;controls(card);
        await new Promise(resolve=>setTimeout(resolve,320));
        if(!active())throw Error('cancelled');
        receipt=await upload();
      }
      if(receipt?.id!==packet.id)throw Error('reply');
      return home+packet.hash;
    }
    const info=await request('/api/letters',{method:'POST',headers:{'Content-Type':'text/plain;charset=UTF-8'},body:JSON.stringify(parcel(gift))});
    if(!/^\/s\/[A-Za-z0-9_-]{32}$/.test(info?.path)||state.ticket&&info.path.slice(3)!==state.ticket)throw Error('reply');
    return origin+info.path;
  }
  async function publish(card){
    if(card.pending)return;
    const version=state.revision;
    card.pending=true;card.failed=false;card.retrying=false;
    if(!card.mode)paint(card,'qr');
    else controls(card);
    // A late upload must never swap in a different image under a user's finger.
    card.timer=setTimeout(()=>{
      if(sharedCard===card&&card.mode==='qr'&&card.pending)paint(card,'note');
    },650);
    try{
      const url=await within(destination(card,version),pages?15500:9400);
      if(version!==state.revision)return;
      card.url=state.url=url;state.lastGift=card.gift;
      if(!pages&&url.startsWith(origin+'/s/'))state.ticket=url.slice(-32);
      remember();get('generate').querySelector('span').textContent='分享我的贺卡';
    }catch(err){
      if(version!==state.revision)return;
      if(err.code===409){state.ticket=null;remember();}
      card.failed=true;
    }finally{clearTimeout(card.timer);card.pending=false;}
    if(sharedCard!==card)return;
    if(card.mode==='qr')return paint(card,card.url?'qr':'note');
    controls(card);
  }
  get('gift-form').addEventListener('submit',e=>{
    e.preventDefault();
    const gift=readDraft();if(!gift)return;
    feedback();
    if(state.url&&state.lastGift)return shareOptions(state.lastGift,state.url);
    return publish(sheet(gift));
  });
  // Thumbnail QR is opt-in and never replaces the full-quality draft URL.
  get('make-light').addEventListener('click',async()=>{
    const card=sharedCard,button=get('make-light');
    if(!card)return;
    button.disabled=true;
    const link=await within(SLInline.create(card.gift,example.photo,home),3000).catch(()=>'');
    button.disabled=false;
    if(sharedCard!==card||card.pending)return;
    if(link){card.url=link;card.failed=false;return paint(card,'qr');}
    get('copy-status').textContent='内容超出二维码容量，请发送高清图。';
  });
  get('handoff').addEventListener('click',()=>{
    const gift=readDraft();if(!gift)return;const form=get('continue-form');
    get('parcel-payload').value=JSON.stringify(parcel(gift));form.action=origin+'/make';form.submit();
  });
  function recipientCard(){
    const gift=state.showing;
    if(!gift)return;
    const ticket=!local && /^\/(?:s|sent)\/([A-Za-z0-9_-]{32})\/?$/.exec(location.pathname);
    if(gift===example)shareOptions(gift,pages?home+'#example':origin+'/example');
    else if(pages && ['stored','inline'].includes(SLDelivery.route(location.hash).type))shareOptions(gift,home+location.hash);
    else if(portableLink(gift)&&!ticket)shareOptions(gift,portableLink(gift));
    else if(ticket)shareOptions(gift,origin+'/s/'+ticket[1]);
    else if(state.url && state.lastGift && state.lastGift.photo===gift.photo && state.lastGift.to===gift.to
      && state.lastGift.letter===gift.letter && state.lastGift.from===gift.from)shareOptions(gift,state.url);
    else poster(gift);
  }
  for(const id of ['recipient-poster','letter-poster']){
    get(id).addEventListener('click',()=>poster(state.showing,true));
  }
  async function openGift(id){
    showNotice('正在拆封','正在取出球里的照片和信。');
    const fragment=location.hash.slice(1);if(!/^[A-Za-z0-9_-]{43}$/.test(fragment)){showNotice('链接少了一截','请让寄信人重新复制完整链接，包括 # 后面的部分。');return;}
    let packet;
    try{packet=new Uint8Array(await request('/api/gifts/'+id));}
    catch(err){showNotice('暂时没取到礼物',err.code===404?'请向寄信人核对礼物链接。':'请检查网络，再试着拆开这封信。',err.code!==404);return;}
    try{
      if(packet.length<33||packet[0]!==83||packet[1]!==76||packet[2]!==1)throw Error();
      const key=await crypto.subtle.importKey('raw',unbase(fragment),'AES-GCM',false,['decrypt']);
      const clear=await crypto.subtle.decrypt({name:'AES-GCM',iv:packet.slice(3,15)},key,packet.slice(15));
      const item=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(clear));if(!valid(item))throw Error();
      await showGift(item);
    }catch{showNotice('这封信未能拆开','请用浏览器打开寄信人发来的完整链接。');}
  }
  get('retry').addEventListener('click',()=>location.reload());
  async function openPublishedGift(gift){
    await showGift(gift);
    if(!local && new URLSearchParams(location.search).get('card')==='1' && state.showing===gift)recipientCard();
  }
  function readPortable(hash=location.hash){
    try{
      const gift=SLPortable.read(hash,example.photo);
      openPublishedGift(gift).catch(()=>showNotice('照片没有加载完成','请重新打开这张贺卡。',true));
    }catch{
      showNotice('收信地址不完整','请从原图重新识别二维码，或请寄信人复制包含 # 后内容的完整链接。');
    }
  }
  async function openPages(){
    const hash=location.hash,target=SLDelivery.route(hash);
    if(target.type==='edit'){restore();return showEditor();}
    if(target.type==='example')return openPublishedGift(example);
    if(target.type==='sample')return readPortable(target.payload);
    if(target.type==='inline'){
      try{
        const gift=await SLInline.read(hash,example.photo);
        if(hash===location.hash)await openPublishedGift(gift);
      }catch{showNotice('贺卡没有读完整','请识别原图，或请寄信人发送完整链接。');}
      return;
    }
    if(target.type!=='stored'){showNotice('收信地址不完整','请重新识别二维码，或请寄信人复制完整链接。');return;}
    showNotice('正在拆封','正在取出球里的照片和信。');
    try{
      const res=await request('/api/gifts/'+target.id,{priority:'high'},10000);
      if(hash!==location.hash)return;
      const item=await SLDelivery.open(new Uint8Array(res),target.id,target.secret,example.photo);
      if(!valid(item))throw Error('item');
      if(hash===location.hash)await openPublishedGift(item);
    }catch(err){
      if(hash!==location.hash)return;
      if(err.code===404){showNotice('没有找到这份礼物','请向寄信人核对礼物链接。');return;}
      showNotice('暂时没能拆开','请检查网络和链接，或请寄信人发一张带正文的图。',true);
    }
  }
  if(pages && enclosed.trim()==='null'){
    const opened=openPages();
    if(SLDelivery.route(location.hash).type==='stored'){
      baseRenderer.then(scene=>{if(scene)scene.incoming=opened;});
    }
    window.addEventListener('hashchange',()=>location.reload());
  }else if(!local && /^\/snow\/?$/.test(location.pathname)){
    readPortable();
    window.addEventListener('hashchange',()=>{closeDialog(get('ready'));closeDialog(get('letter-dialog'));readPortable();});
  }else if(enclosed.trim()!=='null'){
    try{
      const data=JSON.parse(enclosed);
      if(data?.error){const msg={missing:'请核对朋友发来的完整链接。',storage:'邮局暂时没有读到礼物，可以稍后重试。',size:'照片太大，请回到制作页选择较小的图片。',conflict:'请回到制作页再生成一次。'};
        showNotice('暂时没能拆封',msg[data.error]||'请返回制作页面重试。',data.error==='storage');}
      else if(data?.receipt && /^[A-Za-z0-9_-]{32}$/.test(data.receipt) && valid(data.gift)){
        state.showing=data.gift;showGift(data.gift).then(()=>{shareOptions(data.gift,origin+'/s/'+data.receipt);});
      }
      else if(valid(data))openPublishedGift(data).catch(()=>showNotice('照片未能打开','请重新打开礼物。',true));
      else throw Error();
    }catch{showNotice('礼物未能打开','请让寄信人重新发送链接或互动文件。');}
  }else if(!local && /^\/g\/[A-Za-z0-9_-]{32}\/?$/.test(location.pathname)){openGift(location.pathname.split('/')[2]);}
  else if(!local && /^\/example\/?$/.test(location.pathname)){openPublishedGift(example);}
  else{restore();showEditor();}
  if(writing)frameEditor();
  if(local)for(const link of document.querySelectorAll('[data-compose]')){
    link.addEventListener('click',e=>{e.preventDefault();editAgain();});
  }
})();
