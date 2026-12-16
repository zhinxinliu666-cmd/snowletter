// Keep the lightweight first paint. Once interactive, match a 3x phone display
// and reserve extra pixels for close-ups without reallocating during every pinch.
function SLDisplayScale(dpr,width,near,painted,gpu){
  const native=Math.max(1,dpr||1);
  const density=painted?Math.max(1.5,native)*(near?1.18:1):native;
  return Math.min(density,painted?(near?3.5:3):2.45,(gpu?1720:1480)/Math.max(1,width));
}
class SnowExperience {
  static async start(container,sound){
    const keys=['stage','portrait','env','base','objects','chalet','train','sample','glass'];
    const [stage,portrait,environment,base,objects,chalet,train,sample,glass]=await Promise.all(keys.map(SLMedia.load));
    SLTiming('内置素材');
    return new SnowExperience(container,{stage,portrait,environment,base,objects,chalet,train,sample,glass},sound);
  }
  constructor(container,assets,sound){
    this.sound=sound;this.container=container;this.canvas=container.querySelector('canvas');
    this.assets=assets;this.photo=assets.sample;this.name='';
    this.reduced=matchMedia('(prefers-reduced-motion: reduce)');this.yaw=-.13;this.pitch=0;this.targetPitch=0;this.velocity=0;
    this.energy=this.reduced.matches?0:.32;this.shakeClock=20;this.zoom=1;this.targetZoom=1;this.points=new Map();
    this.time=0;this.train=-.55;this.last=0;this.visible=true;this.activeUntil=0;
    this.room=new WinterWindow(assets);
    this.paper();
    this.snow=new SnowCurrent('WebGLRenderingContext' in window?2112:1160);
    if(!this.reduced.matches)this.snow.shake(.54);
    this.hover=null;this.magic=new SLWishes(this);
    if('ResizeObserver' in window)new ResizeObserver(()=>{this.last=0;}).observe(container);
    if('IntersectionObserver' in window)new IntersectionObserver(entries=>{this.visible=entries[0].isIntersecting;},{rootMargin:'30px'}).observe(container);
    const drag=container.querySelector('.gesture-area');
    const span=()=>{const [a,b]=this.points.values();return Math.hypot(a.x-b.x,a.y-b.y);};
    const onGlass=e=>{
      const rect=this.canvas.getBoundingClientRect();
      const scale=Math.min(rect.width,rect.height)*.363/1.52;
      const x=(e.clientX-rect.left-rect.width*.5)/scale;
      const y=(rect.top+rect.height*.413-e.clientY)/scale;
      return {x,y,inside:x*x+y*y<2.36 && y> -1.17};
    };
    drag.addEventListener('pointerdown',e=>{
      if(e.button!==0 || this.points.size>=2)return;
      this.magic.takeControl();
      this.tap=this.points.size?null:{x:e.clientX,y:e.clientY,id:e.pointerId,time:performance.now(),key:this.magic.pick(e)};
      this.points.set(e.pointerId,{x:e.clientX,y:e.clientY,time:performance.now()});
      this.charge=null;this.velocity=0;drag.setPointerCapture(e.pointerId);drag.classList.add('dragging');
      if(this.points.size===2){
        this.pinchSize=span();this.pinchZoom=this.targetZoom;this.snow.hold=null;
        return;
      }
      const point=onGlass(e);
      if(point.inside){
        this.charge={...point,age:0};this.snow.hold=point;
        this.snow.puff(point.x,point.y,Math.round(this.snow.count*.065),1.66);
        this.room.light=.6;
        this.activeUntil=performance.now()+1500;
      }
    });
    drag.addEventListener('pointerleave',()=>{this.hover=null;this.magic.hover=null;drag.style.cursor='';});
    drag.addEventListener('pointermove',e=>{
      const last=this.points.get(e.pointerId),point=onGlass(e);
      if(!last){
        this.magic.hover=this.magic.pick(e);
        drag.style.cursor=this.magic.hover?'pointer':'';
        if(!this.reduced.matches && point.inside && this.hover?.inside){
          this.snow.sweep(point.x,point.y,point.x-this.hover.x,point.y-this.hover.y,false);
        }
        this.hover=point;
        return;
      }
      if(this.tap && Math.hypot(e.clientX-this.tap.x,e.clientY-this.tap.y)>8){this.tap=null;this.charge=null;}
      const now=performance.now(),dx=e.clientX-last.x,dy=e.clientY-last.y,dt=Math.max(10,now-last.time);
      this.points.set(e.pointerId,{x:e.clientX,y:e.clientY,time:now});this.activeUntil=now+1200;
      if(this.points.size===2){this.setZoom(this.pinchZoom*span()/Math.max(this.pinchSize,12));return;}
      const width=Math.max(200,drag.clientWidth*this.zoom);
      const turn=dx*5.2/width;
      this.yaw+=turn;
      this.velocity=SLMath.clamp(turn*470/dt,-2.1,2.1);
      this.targetPitch=SLMath.clamp(this.targetPitch+dy*.0014,-.115,.135);
      this.snow.hold=point.inside?point:null;
      if(point.inside)this.snow.sweep(point.x,point.y,dx*4.18/width,-dy*4.18/width,true);
      const speed=Math.hypot(dx,dy)/dt;
      if(!this.reduced.matches && speed>.36){
        this.energy=Math.min(1,this.energy+Math.hypot(dx,dy)/width);
        this.room.wind=SLMath.clamp(this.room.wind+dx*.72,-145,145);
      }
    });
    const end=e=>{
      const last=this.points.get(e.pointerId);
      if(!last)return;
      const tap=this.tap,charge=this.charge;this.tap=null;this.charge=null;
      if(e.type==='pointerup' && charge && charge.age>=.48 && !this.reduced.matches){
        const power=SLEase(charge.age,.48,1.48);
        this.snow.puff(charge.x,charge.y,Math.ceil((.15+.31*power)*this.snow.count),2.4+power*2);
        this.snow.curl=(charge.x>0?-1:1)*(1.35+power*1.9);
        this.room.light=1.24;this.activeUntil=performance.now()+1350;
        this.magic.touch(null,e);
      }
      this.points.delete(e.pointerId);
      if(e.type==='pointerup' && (!charge||charge.age<.48) && tap?.id===e.pointerId && performance.now()-tap.time<550 && Math.hypot(e.clientX-tap.x,e.clientY-tap.y)<9){
        this.magic.touch(tap.key,e);
      }
      this.snow.hold=null;this.hover=null;
      if(!this.points.size){
        drag.classList.remove('dragging');
        if(performance.now()-last.time>100 || this.reduced.matches)this.velocity=0;
      }
    };
    for(const name of ['pointerup','lostpointercapture','pointercancel'])drag.addEventListener(name,end);
    window.addEventListener('blur',()=>{
      this.charge=null;this.tap=null;this.points.clear();this.snow.hold=null;this.hover=null;
      drag.classList.remove('dragging');
    });
    drag.addEventListener('wheel',e=>{if(!e.ctrlKey && !e.metaKey && document.activeElement!==drag)return;e.preventDefault();this.setZoom(this.targetZoom*Math.exp(-e.deltaY*.002));},{passive:false});
    drag.addEventListener('keydown',e=>{
      this.magic.takeControl();
      if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();this.yaw+=(e.key==='ArrowRight'?1:-1)*Math.PI/9;}
      if(e.key===' '||e.key==='Enter'){e.preventDefault();this.shake();}
      if(['+','=','-'].includes(e.key)){e.preventDefault();this.setZoom(this.targetZoom+(e.key==='-'?-.16:.16));}
      if(e.key==='Home'){e.preventDefault();if(this.near)this.toggleZoom();this.yaw=-.13;this.targetPitch=0;this.setZoom(1);}
    });
    document.getElementById('exit-view').addEventListener('click',()=>this.toggleZoom());
    document.addEventListener('keydown',e=>{if(e.key==='Escape' && this.near)this.toggleZoom();});
    this.loop=this.loop.bind(this);requestAnimationFrame(this.loop);
  }
  setZoom(z){
    this.targetZoom=SLMath.clamp(z,1,1.43);
    const button=document.getElementById('zoom'),near=this.targetZoom>1.06;
    button.setAttribute('aria-pressed',String(this.near || near));
    button.querySelector('span').textContent=this.near?'返回':near?'看全景':'近看';
  }
  toggleZoom(){
    if(!this.near && this.targetZoom>1.06){this.setZoom(1);return;}
    const stage=this.container,first=stage.getBoundingClientRect();
    if(!this.near)this.oldScroll=window.scrollY;
    this.near=!this.near;
    document.getElementById('shell').classList.toggle('close-up',this.near);
    this.setZoom(1);this.magic.update();
    window.scrollTo({top:this.near?0:this.oldScroll,behavior:'instant'});
    const last=stage.getBoundingClientRect();
    if(!this.reduced.matches && stage.animate && last.width>0){
      const dx=first.left-last.left+(first.width-last.width)/2,dy=first.top-last.top+(first.height-last.height)/2;
      stage.animate([{transform:'translate('+dx+'px,'+dy+'px) scale('+first.width/last.width+')'},
        {transform:'none'}],{duration:680,easing:'cubic-bezier(.22,.79,.22,1)'});
    }
    document.getElementById('zoom').focus({preventScroll:true});
  }
  paper(){
    if(this.renderer){
      const fresh=this.canvas.cloneNode(false);this.canvas.replaceWith(fresh);this.canvas=fresh;
      SLMedia.upgrade(this,'glass');
    }
    this.renderer=new SLPaperGlass(this.canvas,this.assets);
    this.renderer.setPhoto(this.photo);this.renderer.setName(this.name);
    this.container.dataset.renderer='canvas';
  }
  async enhance(){
    // Paint the first interactive frame before downloading details or asking
    // for a GPU context. Keep a single simulation, camera and set of gestures.
    const details=()=>{
      document.documentElement.dataset.fonts='on';
      SLMedia.detail(this);
    };
    // On a stored QR, let the encrypted letter use the connection first.
    // Do not hold back rendering or block detail indefinitely on a slow API.
    if(this.incoming){
      Promise.race([this.incoming,new Promise(done=>setTimeout(done,2500))]).then(details,details);
    }else details();
    await SLNextFrame();
    try{
      const fresh=this.canvas.cloneNode(false);
      const renderer=await SLGlass.create(fresh,this.assets);
      // Use the latest photo/name, even if the letter arrived during compilation.
      renderer.setPhoto(this.photo);renderer.setName(this.name);
      if(renderer.gl.isContextLost())throw Error('WebGL unavailable');
      fresh.addEventListener('webglcontextlost',e=>{
        e.preventDefault();if(this.canvas===fresh)this.paper();
      },{once:true});
      // Draw before swapping canvases so there is no transparent frame.
      fresh.width=this.canvas.width;fresh.height=this.canvas.height;
      renderer.render(fresh.width,fresh.height,this.pose);
      this.canvas.replaceWith(fresh);this.canvas=fresh;this.renderer=renderer;
      this.container.dataset.renderer='webgl';this.last=0;
    }catch{
      SLMedia.upgrade(this,'glass');
      SLTiming('兼容模式');
    }
  }
  setPhoto(img,refine=false){
    if(img===document.getElementById('sample-data'))img=this.assets.sample;
    if(img===this.photo)return;
    this.photo=img;this.renderer.setPhoto(img);
    if(!refine){
      this.magic.reset();this.yaw=-.13;this.velocity=0;this.targetPitch=0;
      if(this.painted && img===this.assets.sample)SLMedia.upgrade(this,'sample');
    }
  }
  setName(value){if(value!==this.name){this.name=value;this.renderer.setName(value);}}
  shake(){
    this.magic.takeControl();this.magic.sound.play('shake');
    this.shakeClock=0;this.energy=1;this.velocity+=this.reduced.matches?0:.45;
    this.snow.shake(this.snow.curl>0?-1:1);
    this.room.light=1;this.room.wind=this.snow.curl*32;
    this.activeUntil=performance.now()+1600;
  }
  still(img,name,cutout=false,scale=1.5){
    if(!this.printSnow){
      const snow=new SnowCurrent(1240);
      snow.shake(.49);
      for(let i=0;i<104;i++)snow.step(1/30);
      this.printSnow={particles:snow.particles};
    }
    const canvas=document.createElement('canvas');
    canvas.width=(cutout?1120:1434)*scale;canvas.height=(cutout?1120:996)*scale;
    const r=new SLPaperGlass(canvas,this.assets);
    try{
      r.setPhoto(img);r.setName(name);
      r.render(canvas.width,canvas.height,{yaw:-.18,pitch:0,wobble:0,lift:0,poster:true,cutout,snow:this.printSnow,time:5,train:-.21});
      return canvas;
    }catch(error){canvas.width=canvas.height=0;throw error;}
    finally{for(const layer of [r.film,r.plaque])if(layer)layer.width=layer.height=0;}
  }
  loop(now){
    requestAnimationFrame(this.loop);
    if(!this.visible||document.hidden){this.last=0;return;}
    const active=this.points.size||now<this.activeUntil;
    if(this.last && now-this.last<(active?14:29))return;
    const dt=this.last?Math.min((now-this.last)/1000,.16):1/34;this.last=now;
    const reduced=this.reduced.matches,rate=reduced?0:1;
    this.time+=dt*rate;this.shakeClock+=dt;this.energy*=Math.exp(-dt*(reduced?1.2:.36));
    if(this.charge)this.charge.age+=dt;
    this.magic.advance(dt);
    this.train+=dt*rate*(.24+this.energy*.14+this.magic.speed);
    if(!reduced || active || this.energy>.01){
      const steps=Math.ceil(dt/.03);
      for(let i=0;i<steps;i++)this.snow.step(dt/steps);
    }
    if(!this.points.size){this.yaw+=dt*this.velocity;this.velocity*=Math.exp(-dt*3.8);}
    this.pitch+=(this.targetPitch-this.pitch)*(1-Math.exp(-dt*9));
    this.zoom+=(this.targetZoom-this.zoom)*(reduced?1:1-Math.exp(-dt*10));
    this.container.style.setProperty('--camera-zoom',Math.max(this.zoom,this.magic.focus).toFixed(4));
    const view=this.room.draw(dt,this.time,reduced,this.canvas.getBoundingClientRect());
    const wobble=reduced?0:.081*Math.exp(-this.shakeClock*2.0)*Math.sin(this.shakeClock*22);
    const s={yaw:this.yaw+(reduced?0:Math.sin(this.time*.25)*.071+view.lookX*.13),pitch:this.pitch-view.lookY*.048,wobble,lift:Math.abs(wobble)*.54,
      view,snow:this.snow,time:this.time,train:this.train,flip:this.magic.flip};
    const display=this.container.getBoundingClientRect();
    const scale=SLDisplayScale(devicePixelRatio,Math.max(display.width,display.height),this.near||this.targetZoom>1.06,this.painted,this.container.dataset.renderer==='webgl');
    const width=Math.max(2,Math.round(display.width*scale)),height=Math.max(2,Math.round(display.height*scale));
    if(this.canvas.width!==width||this.canvas.height!==height){this.canvas.width=width;this.canvas.height=height;}
    try{this.renderer.render(width,height,s);}catch(e){if(this.container.dataset.renderer==='webgl'){this.paper();return;}throw e;}
    this.pose=s;this.magic.draw(s,width,height);
    if(!this.painted){
      this.painted=true;
      this.container.setAttribute('aria-busy','false');
      for(const button of document.querySelectorAll('[data-wish]'))button.disabled=false;
      SLTiming('水晶球首帧');
      requestAnimationFrame(()=>this.enhance());
    }else if(!this.glPainted && this.container.dataset.renderer==='webgl'){
      this.glPainted=true;SLTiming('3D 反光');
    }
  }
}
