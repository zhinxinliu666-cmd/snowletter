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
  const composeURL=home+'?write=1';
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
  const state={choice:null,photo:null,image:null,mode:'load',showing:null,revision:0,ticket:null,url:'',lastGift:null,send:false,photoJob:0,photoBusy:false};
  let posterSet=null,posterPage=0,sharedCard=null;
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
    forgetCard();get('gift-url').value='';get('copy-status').textContent='';get('recovery').hidden=true;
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
    const job=state.photoJob;SLMedia.load('sample').then(async img=>{
      if(job!==state.photoJob)return;state.image=img;const r=await baseRenderer;if(r && job===state.photoJob && state.mode==='editor')r.setPhoto(img);
    });showThumb(example.photo,'已放入示例照片','点击更换为自己的照片');get('use-sample').hidden=true;get('stage-label').textContent='示例照片';remember();
  }
  async function compress(file){
    if(file.size>48*1024*1024)throw Error('这张照片太大了，请选择小于 48 MB 的图片。');
    const src=URL.createObjectURL(file);
    try{
      const img=await SLImage(src),canvas=document.createElement('canvas');
      let size=1920;
      while(size>=360){
        const factor=Math.min(1,size/Math.max(img.naturalWidth,img.naturalHeight));
        canvas.width=Math.max(1,Math.round(img.naturalWidth*factor));canvas.height=Math.max(1,Math.round(img.naturalHeight*factor));
        const ctx=canvas.getContext('2d',{alpha:false});ctx.fillStyle='#fff9ee';ctx.fillRect(0,0,canvas.width,canvas.height);
        ctx.imageSmoothingQuality='high';ctx.drawImage(img,0,0,canvas.width,canvas.height);
        for(const q of [.93,.87,.78]){const photo=canvas.toDataURL('image/jpeg',q);if(photo.length<(pages?770000:1400000) && photo.startsWith('data:image/jpeg;'))return photo;}
        size=Math.floor(size*.78);
      }
      throw Error('这张照片处理失败，可以换一张 JPG 试试。');
    }finally{URL.revokeObjectURL(src);}
  }
  async function upload(file){
    if(!file)return;
    const job=++state.photoJob;state.photoBusy=true;dirty();feedback('正在把照片放进水晶球……');
    try{
      const photo=await compress(file),img=await SLImage(photo);if(job!==state.photoJob)return;
      state.choice='upload';state.photo=photo;state.image=img;showThumb(photo,'照片已放好','点击更换照片');get('use-sample').hidden=true;
      get('stage-label').textContent='你的照片';feedback();remember();
      const r=await baseRenderer;if(r && job===state.photoJob && state.mode==='editor')r.setPhoto(img);
    }catch(e){if(job===state.photoJob)feedback(e.message.includes('解码')?'没有读出这张照片，请试 JPG、PNG 或 WebP。':e.message);}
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
  async function request(path,options={},deadline=24000){
    const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),deadline);
    try{return await fetch(origin+path,{...options,credentials:'omit',referrerPolicy:'no-referrer',signal:ctrl.signal});}
    finally{clearTimeout(timer);}
  }
  // Prepare the actual image file before a second, deliberate tap. Waiting for
  // rendering inside navigator.share would cost the user gesture in mobile browsers.
  function forgetCard(){
    if(sharedCard?.objectURL)URL.revokeObjectURL(sharedCard.objectURL);
    sharedCard=null;
  }
  function shareImageFile(data){
    if(typeof File!=='function')return null;
    try{
      const bytes=atob(data.slice(data.indexOf(',')+1)),out=new Uint8Array(bytes.length);
      for(let i=0;i<out.length;i++)out[i]=bytes.charCodeAt(i);
      const file=new File([out],'Snowletter.jpg',{type:'image/jpeg'});
      return file;
    }catch{return null;}
  }
  function canCopyImage(){try{return typeof ClipboardItem==='function' && !!navigator.clipboard?.write;}catch{return false;}}
  async function copyPicture(image,notice){
    try{
      if(!canCopyImage()||!image.complete||!image.naturalWidth)throw Error('not ready');
      const c=document.createElement('canvas');c.width=image.naturalWidth;c.height=image.naturalHeight;
      c.getContext('2d').drawImage(image,0,0);
      const png=new Promise((resolve,reject)=>c.toBlob(file=>file?resolve(file):reject(Error('png')),'image/png'));
      await navigator.clipboard.write([new ClipboardItem({'image/png':png})]);
      notice.textContent='图片已复制。打开微信聊天框，粘贴后发送。';
    }catch{
      notice.textContent='浏览器未能复制。请右键复制图片，或在手机上长按图片保存。';
    }
  }
  get('copy-image').addEventListener('click',()=>copyPicture(get('invitation'),get('copy-status')));
  get('copy-poster').addEventListener('click',()=>copyPicture(get('poster-image'),get('poster-info')));
  function shareOptions(gift,url,rememberDraft=false){
    if(rememberDraft){state.url=url;state.lastGift=gift;}
    get('gift-url').value=url;get('open-result').href=url;
    get('copy-status').textContent='';get('recovery').hidden=true;get('gift-url').hidden=true;
    const display=get('invitation'),link=get('save-invitation'),system=get('system-share');
    const progress=get('preparing-card'),preview=display.parentElement;
    const ready=get('ready'),isExample=gift===example;
    const embedded=pages && url.startsWith(home+'#p.'),previewPhoto=embedded && gift.photo!==example.photo;
    get('make-light').hidden=!(pages && url.startsWith(home+'#g.'));
    get('share-title').textContent=isExample?'示例贺卡':previewPhoto?'分享给朋友 · 预览版':'分享给朋友';
    const cached=sharedCard?.url===url && sharedCard.data;
    if(!cached)forgetCard();
    const card=cached?sharedCard:{gift,url,file:null,data:null};sharedCard=card;
    function paint(){
      if(sharedCard!==card)return;
      progress.hidden=true;preview.setAttribute('aria-busy','false');
      display.src=card.data;link.href=card.objectURL||card.data;
      display.hidden=link.hidden=false;
      system.hidden=!card.canShare;
      get('copy-image').hidden=!!card.canShare||!canCopyImage();
      const mobile=matchMedia('(pointer: coarse), (max-width:760px)').matches;
      const send=card.canShare?'点「分享给朋友」发送贺卡图片。':mobile?'长按上图保存，再用微信发送原图。':
        canCopyImage()?'复制图片，粘贴到聊天框发送。':'保存图片，再发给朋友。';
      get('card-guide').textContent=(card.qrOnly?'已生成备用二维码。':'')+send+'朋友长按识别二维码即可拆信。'+(previewPhoto?'照片已压缩，正文完整。':'');
    }
    if(cached)paint();
    else{
      preview.setAttribute('aria-busy','true');progress.hidden=false;progress.textContent='正在装进水晶球…';
      display.hidden=link.hidden=system.hidden=get('copy-image').hidden=true;display.removeAttribute('src');link.removeAttribute('href');
      get('card-guide').textContent='正在绘制专属贺卡…';
    }
    openDialog(ready);ready.scrollTop=0;
    if(cached)return;
    const build=async()=>{
      let data;
      try{
        const [scene,img]=await Promise.all([baseRenderer,SLImage(gift.photo),document.fonts?.ready]);
        if(sharedCard!==card)return;
        if(!scene)throw Error('scene');
        await SLMedia.artwork(scene,true,gift.photo===example.photo);
        if(sharedCard!==card)return;
        const globe=scene.still(gift.photo===example.photo?scene.assets.sample:img,gift.to,true);
        const art=SLInvitation(gift,url,globe,scene.assets.portrait);
        data=art.toDataURL('image/jpeg',.965);
        if(!data.startsWith('data:image/jpeg;base64,'))throw Error('export');
      }catch{
        // Still give the sender a scannable destination if the large canvas fails.
        const qr=document.createElement('canvas');SLDrawQR(qr,url,14);
        data=qr.toDataURL('image/jpeg',1);
        if(!data.startsWith('data:image/jpeg;base64,'))throw Error('qr');
        card.qrOnly=true;
      }
      if(sharedCard!==card)return;
      card.data=data;card.file=shareImageFile(data);
      if(card.file){
        try{card.objectURL=URL.createObjectURL(card.file);}catch{}
        try{card.canShare=typeof navigator.share==='function'&&navigator.canShare({files:[card.file]});}catch{}
      }
      paint();
    };
    build().catch(()=>{
      if(sharedCard!==card)return;
      sharedCard.data=null;preview.setAttribute('aria-busy','false');
      progress.textContent='图片生成失败，信已经封好了。';
      get('card-guide').textContent='可以先复制链接，也可以关闭后再试一次。';
      get('gift-url').hidden=false;
    });
  }
  function parcel(gift){
    if(!state.ticket)state.ticket=makeTicket();
    remember();
    return {ticket:state.ticket,gift};
  }
  function sharingError(err){
    const code=err.code;
    const notes={400:'寄信数据没有读完整。',401:'寄信服务没有接受这次访问。',403:'当前访问被拒绝，请在浏览器中打开正式网站。',409:'原链接已经封存，再点一次可为新内容生成链接。',413:'照片超过了寄送大小，请换一张较小的照片。',422:'照片或贺卡没有读完整，请重新选择照片。',429:'邮局现在较忙，请稍后再试。',503:'信件暂时未能存入邮局，请稍后再试。'};
    if(notes[code])return notes[code];
    if(err.name==='AbortError')return '等待寄信服务超时，重试不会重复生成同一份礼物。';
    if(err.message==='reply')return '寄信服务没有返回有效收信地址，请重试。';
    if(code>=400)return '寄信服务暂时无法完成请求（'+code+'）。';
    return '当前页面无法连上寄信服务，原稿已保留。可以直接发图片或互动文件。';
  }
  async function postSealed(gift,version){
    const packet=await SLDelivery.seal(gift,example.photo);
    for(let i=0;i<2;i++){
      if(version!==state.revision)throw Error('updated');
      try{
        const result=await request('/api/gifts',{method:'POST',headers:{'Content-Type':'application/octet-stream'},body:packet.bytes},6500);
        if(!result.ok)throw Object.assign(Error('http'),{code:result.status});
        const receipt=await result.json().catch(()=>{throw Error('reply');});
        if(receipt?.id!==packet.id)throw Error('reply');
        return home+packet.hash;
      }catch(err){
        if(i||navigator.onLine===false||!(err.name==='TypeError'||[502,503,504].includes(err.code)))throw err;
        await new Promise(resolve=>setTimeout(resolve,650));
      }
    }
  }
  async function compact(gift){
    return SLInline.create(gift,example.photo,home).catch(()=>'');
  }
  get('make-light').addEventListener('click',async()=>{
    const card=sharedCard;
    if(!card)return;
    const link=await compact(card.gift);
    if(card!==sharedCard)return;
    if(link)shareOptions(card.gift,link);
    else get('copy-status').textContent='这封信装不进预览版二维码。请点「带正文的图」发送。';
  });
  async function postGift(gift,version){
    const payload=JSON.stringify(parcel(gift));
    for(let i=0;i<2;i++){
      try{
        const result=await request('/api/letters',{method:'POST',headers:{'Content-Type':'text/plain;charset=UTF-8'},body:payload});
        if(!result.ok)throw Object.assign(new Error('http'),{code:result.status});
        const info=await result.json().catch(()=>{throw Error('reply');});
        if(!/^\/s\/[A-Za-z0-9_-]{32}$/.test(info?.path)||state.ticket&&info.path.slice(3)!==state.ticket)throw Error('reply');
        return info.path;
      }catch(err){
        if(i || !state.ticket || version!==state.revision || !(err.name==='TypeError'||[502,503,504].includes(err.code)) || navigator.onLine===false)throw err;
        await new Promise(resolve=>setTimeout(resolve,650));
        if(version!==state.revision)throw err;
      }
    }
  }
  get('gift-form').addEventListener('submit',async e=>{
    e.preventDefault();if(state.send)return;const gift=readDraft();if(!gift)return;
    if(state.url && state.lastGift){shareOptions(state.lastGift,state.url);return;}
    const version=state.revision,button=get('generate');state.send=true;button.disabled=true;
    button.querySelector('span').textContent='正在封装贺卡…';feedback('');get('recovery').hidden=true;
    try{
      const localURL=portableLink(gift);
      let url=localURL;
      if(!url){
        if(pages){
          if(gift.photo===example.photo)url=await compact(gift);
          if(version!==state.revision)return;
          if(!url){
            try{
              if(navigator.onLine===false)throw Error('offline');
              url=await postSealed(gift,version);
            }catch(err){
              if(version!==state.revision)return;
              if(gift.photo!==example.photo)url=await compact(gift);
              if(!url)throw err;
            }
          }
        }else {
          if(navigator.onLine===false)throw Error('offline');
          const path=await postGift(gift,version);
          if(version!==state.revision)return;
          state.ticket=path.slice(3);url=origin+path;
        }
        if(version!==state.revision)return;
      }
      shareOptions(gift,url,true);remember();
    }catch(err){
      if(version!==state.revision)return;
      if(err.code===409){state.ticket=null;remember();}
      feedback(sharingError(err));get('recovery').hidden=false;
    }finally{state.send=false;button.disabled=false;button.querySelector('span').textContent=state.url?'分享我的贺卡':'生成贺卡并分享';}
  });
  get('share-flat').addEventListener('click',()=>poster(readDraft(),''));
  get('rescue-html').addEventListener('click',()=>{const item=readDraft();if(item)saveGift(item);});
  get('handoff').addEventListener('click',()=>{
    const gift=readDraft();if(!gift)return;const form=get('continue-form');
    get('parcel-payload').value=JSON.stringify(parcel(gift));form.action=origin+'/make';form.submit();
  });
  async function copyLink(){
    const field=get('gift-url');
    try{await navigator.clipboard.writeText(field.value);get('copy-status').textContent='已复制，把链接粘贴到朋友的聊天框即可。';}
    catch{field.hidden=false;field.focus();field.select();field.setSelectionRange(0,field.value.length);let done=false;try{done=document.execCommand('copy');}catch{}
      get('copy-status').textContent=done?'链接已复制，可以发给朋友了。':'链接已选中，可长按或按复制快捷键；也可以直接扫码。';}
  }
  get('copy').addEventListener('click',copyLink);
  get('system-share').addEventListener('click',async()=>{
    const file=sharedCard?.file;
    if(!file)return;
    try{
      await navigator.share({files:[file]});
    }catch(err){
      if(err.name!=='AbortError'){
        get('copy-status').textContent='这里暂时无法直接分享图片。请长按保存，再从相册发给朋友。';
      }
    }
  });
  get('save-invitation').addEventListener('click',()=>{
    get('copy-status').textContent='如果没有开始下载，请长按上方图片保存到相册。';
  });
  get('close-share').addEventListener('click',()=>closeDialog(get('ready')));
  function drawPosterPage(){
    get('copy-poster').hidden=!canCopyImage();get('poster-info').textContent='';
    const img=posterSet.page(posterPage);get('poster-image').src=img;const link=get('download-poster');link.href=img;
    link.download=posterSet.count>1?'雪中来信-'+(posterPage+1)+'.png':'雪中来信.png';
    get('poster-pages').hidden=posterSet.count<=1;get('poster-prev').disabled=posterPage===0;get('poster-next').disabled=posterPage===posterSet.count-1;
    get('poster-number').textContent=(posterPage+1)+' / '+posterSet.count;
  }
  async function poster(gift,url,onError=feedback){
    if(!gift)return;
    const scene=await baseRenderer;if(!scene){onError('水晶球尚未准备好，请重新打开。');return;}
    const img=await SLImage(gift.photo);
    const short=!url && SLFitsNote(gift);
    try{await Promise.all([SLMedia.artwork(scene,short,gift.photo===example.photo),document.fonts?.ready]);}
    catch{onError('未能加载贺卡素材，请稍后重试。');return;}
    if(short){
      const art=SLInvitation(gift,'',scene.still(gift.photo===example.photo?scene.assets.sample:img,gift.to,true),scene.assets.portrait);
      const data=art.toDataURL('image/png');posterSet={count:1,page:()=>data};
    }else posterSet=SLPostcards(gift,url,scene.still(gift.photo===example.photo?scene.assets.sample:img,gift.to));
    posterPage=0;drawPosterPage();openDialog(get('poster-dialog'));
  }
  get('poster-prev').addEventListener('click',()=>{if(posterPage>0){posterPage--;drawPosterPage();}});
  get('poster-next').addEventListener('click',()=>{if(posterPage<posterSet.count-1){posterPage++;drawPosterPage();}});
  get('save-poster').addEventListener('click',()=>poster(readDraft(),''));
  get('share-poster').addEventListener('click',()=>{if(sharedCard)poster(sharedCard.gift,'');});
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
    else poster(gift,'');
  }
  // Keep the personal letter as a picture. The share sheet belongs to the sender.
  async function keepLetter(event){
    const item=state.showing,button=event.currentTarget;
    if(!item||button.disabled)return;
    const label=button.querySelector('span');
    let failed=false;
    button.disabled=true;label.textContent='正在出图…';
    try{await poster(item,'',()=>{failed=true;});}
    catch{failed=true;}
    finally{
      label.textContent=failed?'重试保存':'保存来信';
      button.disabled=false;
    }
  }
  get('recipient-poster').addEventListener('click',keepLetter);
  get('letter-poster').addEventListener('click',keepLetter);
  get('close-poster').addEventListener('click',()=>closeDialog(get('poster-dialog')));
  async function openGift(id){
    showNotice('正在拆封','正在取出球里的照片和信。');
    const fragment=location.hash.slice(1);if(!/^[A-Za-z0-9_-]{43}$/.test(fragment)){showNotice('链接少了一截','请让寄信人重新复制完整链接，包括 # 后面的部分。');return;}
    let packet;
    try{const response=await request('/api/gifts/'+id);if(response.status===404){showNotice('没有找到这份礼物','请向寄信人核对礼物链接。');return;}if(!response.ok)throw Error();packet=new Uint8Array(await response.arrayBuffer());}
    catch{showNotice('暂时没取到礼物','请检查网络，再试着拆开这封信。',true);return;}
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
      if(res.status===404){showNotice('没有找到这份礼物','请向寄信人核对礼物链接。');return;}
      if(!res.ok)throw Error('network');
      const item=await SLDelivery.open(new Uint8Array(await res.arrayBuffer()),target.id,target.secret,example.photo);
      if(!valid(item))throw Error('item');
      if(hash===location.hash)await openPublishedGift(item);
    }catch{
      if(hash===location.hash)showNotice('暂时没能拆开','请检查网络和链接，或请寄信人发一张带正文的图。',true);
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
