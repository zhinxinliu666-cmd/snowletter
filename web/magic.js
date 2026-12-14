'use strict';
// A small music box, unlocked only by a deliberate gesture.
class SLChimes {
  constructor(){
    this.button=document.getElementById('chimes');
    this.music=new SLMusic(()=>this.context());
    try{this.muted=localStorage.getItem('snowletter-quiet')==='yes';}catch{}
    this.paint();
    this.button.addEventListener('click',()=>{
      this.muted=!this.muted;this.paint();
      try{localStorage.setItem('snowletter-quiet',this.muted?'yes':'no');}catch{}
      if(this.output)this.output.gain.setTargetAtTime(this.muted?0:.48,this.audio.currentTime,.01);
      if(!this.muted)this.play('on');
    });
  }
  paint(){
    this.button.setAttribute('aria-pressed',String(!this.muted));
    this.button.title=this.muted?'开启音效':'关闭音效';
  }
  context(){
    if(!this.audio||this.audio.state==='closed'){
      this.audio=new (window.AudioContext||window.webkitAudioContext)();
      this.output=this.audio.createGain();this.output.gain.value=this.muted?0:.48;
      this.output.connect(this.audio.destination);
    }
    return this.audio;
  }
  play(key){
    if(key!=='on')this.music.wake();
    if(this.muted||document.hidden)return;
    try{
      const ctx=this.context();
      if(ctx.state!=='running'){
        // Never queue a pile of stale sound effects while autoplay is blocked.
        const deadline=performance.now()+750;
        ctx.resume().then(()=>{
          if(ctx===this.audio&&ctx.state==='running'&&performance.now()<deadline)this.effect(ctx,key);
        }).catch(()=>{});
        return;
      }
      this.effect(ctx,key);
    }catch{}
  }
  effect(ctx,key){
    if(this.muted||document.hidden)return;
    try{
      this.music.duck(key);
      const note=(t,hz,volume,duration,slide=1,attack=.012)=>{
        const osc=ctx.createOscillator(),level=ctx.createGain(),start=ctx.currentTime+t;
        osc.frequency.setValueAtTime(hz,start);
        osc.frequency.exponentialRampToValueAtTime(hz*slide,start+duration*.45);
        level.gain.setValueAtTime(.0001,start);
        level.gain.exponentialRampToValueAtTime(volume,start+attack);
        level.gain.exponentialRampToValueAtTime(.0001,start+duration);
        osc.connect(level);level.connect(this.output);osc.start(start);osc.stop(start+duration+.02);
      };
      if(key==='train'){
        for(const t of [0,.32])for(const f of [466.16,698.46])note(t,f,.087,t?.97:.43,1.05,.07);
        return;
      }
      const tune={
        on:[76,83],photo:[76,83,88],cabin:[62,69,74,78,81],tap:[86],
        open:[69,76,81,85],shake:[88,93,90,95],finale:[62,69,74,78,81,86,90,88,85,81,86]
      }[key];
      tune.forEach((n,i)=>{
        const f=440*2**((n-69)/12),at=i*(key==='finale'?.208:key==='shake'?.068:.114);
        note(at,f,key==='tap'?.038:.107,1.68);note(at,2.007*f,.022,.65);note(at,3.98*f,.006,.19);
      });
    }catch{} // Audio is optional, including in restricted webviews.
  }
}

const SLEase=(x,a=0,b=1)=>{const t=SLMath.clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
const SLTurn=Math.PI*2;
function SLHalo(rgb){
  const paper=document.createElement('canvas');paper.width=paper.height=96;
  const c=paper.getContext('2d'),g=c.createRadialGradient(48,48,0,48,48,48);
  for(const [k,a] of [[0,1],[.135,.71],[.37,.34],[.7,.085],[1,0]])g.addColorStop(k,'rgba('+rgb+','+a+')');
  c.fillStyle=g;c.fillRect(0,0,96,96);return paper;
}
// Hit-testing, light sources and steam all use the camera and transforms of the scene.
function SLGeometry(s,photo,software){
  const {model,camera,product,projected,filmModel}=SLMath;
  const vp=camera(1).vp,m=product(vp,model(s)),film=filmModel(m,s.flip);
  const [x,v]=projected([0,2.1,0],m),y=1-v;
  const p=(a,b,d,matrix=m)=>{
    const [u,v,z]=projected([a,b,d],matrix),dx=u-x,dy=1-v-y;
    const gain=1.015+.047*Math.min(1,(dx*dx+dy*dy)/(.363*.363));
    return [x+dx*gain,y+dy*gain,z];
  };
  const {w,h}=SLPhotoSize(photo);
  const corner=(u,v)=>p(u*w,2.14+v*h,.1-v*h*.084,film);
  const corners=[corner(-.5,.5),corner(.5,.5),corner(.5,-.5),corner(-.5,-.5)];
  const inside=(a,b)=>{
    let n=0;
    for(let i=0;i<4;i++){
      const c=corners[i],d=corners[(i+1)%4];
      if((c[1]>b)!==(d[1]>b) && a<(d[0]-c[0])*(b-c[1])/(d[1]-c[1])+c[0])n++;
    }
    return n%2===1;
  };
  const filmMiddle=p(0,2.14,.1);
  const inSight=q=>q[2]<filmMiddle[2] || !inside(q[0],q[1]);
  const [home,other,engine]=SLVillage(s);
  const train=p(engine.x,engine.y+.151,engine.z);
  const cabin=p(home.x,home.y+.287,home.z),back=p(other.x,other.y+.157,other.z);
  const lantern=software?p(-.76,1.61,.47):p(-.66,1.628,.5);
  const stack=(t,rise)=>p(.8*Math.sin(t)+.131*Math.cos(t),engine.y+.306+rise,.71*Math.cos(t)-.131*Math.sin(t));
  const roof=p(home.x,home.y+.54,home.z);
  // A printed edge can obscure the roof but leave a window or side wall exposed.
  const blocked=q=>(software?cabin[2]:q[2])>=filmMiddle[2] && inside(q[0],q[1]);
  if(blocked(roof)){
    for(let j=1;j<=16;j++){
      const lower=p(home.x,home.y+.54-.027*j,home.z);
      if(!blocked(lower)){roof[1]=lower[1]+.006;break;}
    }
  }
  const photoStar=corners[corners[0][0]>corners[1][0]?0:1];
  const stars={photo:photoStar,cabin:roof,train:stack(s.train,.032)};
  const targets=[
    [train,.077,.053,'train'],[cabin,.077,.084,'cabin'],[back,.047,.053,'cabin'],[lantern,.032,.048,'cabin']
  ];
  const find=(a,b,pad)=>{
    let best=1,key=null;
    for(const [pt,rx,ry,k] of targets){
      if(pt[2]>=filmMiddle[2] && inside(a,b))continue;
      const distance=Math.hypot((a-pt[0])/Math.max(rx,pad),(b-pt[1])/Math.max(ry,pad));
      if(distance<best){best=distance;key=k;}
    }
    if(key)return key;
    for(const [k,pt] of Object.entries(stars)){
      if((k==='photo'||inSight(pt)) && Math.hypot(pt[0]-a,pt[1]-b)<Math.max(.025,pad*.68))return k;
    }
    if(inside(a,b))return 'photo';
    return null;
  };
  return {x,y,p,find,corners,stars,cabin,back,lantern,train,stack,inSight,filmMiddle};
}

class SLWishes {
  constructor(scene){
    this.scene=scene;this.canvas=document.getElementById('starlight');this.pen=this.canvas.getContext('2d');
    this.sound=scene.sound;this.amber=SLHalo('255,170,56');this.smoke=SLHalo('229,241,255');
    this.buttons=[...document.querySelectorAll('[data-wish]')];
    this.hint=document.getElementById('wish-hint');this.again=document.getElementById('again');
    this.buttons.forEach(b=>b.addEventListener('click',()=>this.touch(b.dataset.wish)));
    this.again.addEventListener('click',()=>this.reveal());
    this.reset();
  }
  reset(){
    this.found=new Set();this.pulses=[];this.timer={photo:20,cabin:20,train:20};
    this.hover=null;this.speed=this.flip=0;this.focus=1;this.aim=null;this.aimAge=0;
    this.pending=0;this.show=null;this.update();
  }
  update(){
    const n=this.found.size;
    this.buttons.forEach(b=>b.setAttribute('aria-pressed',String(this.found.has(b.dataset.wish))));
    const ready=n===3 && !this.show && !this.pending;
    this.hint.hidden=ready;this.again.hidden=!ready;
    this.hint.textContent=[
      this.scene.near?'按住聚雪，松手放飞 · 拖动旋转':'拖动旋转 · 点亮三颗星，让雪花写字',
      '第一颗星亮了 · 再找两颗，就能看见雪花写字',
      '还差一颗星 · 点点'+(this.buttons.find(b=>!this.found.has(b.dataset.wish))?.textContent||'')+'试试',
      this.show?'三颗星都亮了 · 这场雪送给你':'三颗星都亮了 · 看水晶球里'
    ][n];
  }
  relative(e){
    const r=this.canvas.getBoundingClientRect();
    return [(e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height,(e.pointerType==='touch'?20:9)/r.width];
  }
  pick(e){return this.geometry?.find(...this.relative(e));}
  takeControl(){this.aim=null;this.hover=null;}
  touch(key,e){
    const scene=this.scene;
    if(e){
      const [x,y]=this.relative(e);
      if(Math.hypot(x-.5,y-.413)>.37 && !key)return;
      this.pulses.push({x,y,age:0});
    }else if(this.geometry){
      const [x,y]=this.geometry.stars[key];this.pulses.push({x,y,age:0});
    }
    if(this.pulses.length>5)this.pulses.shift();
    if(key && !e)this.center();
    this.sound.play(key||'tap');
    if(!key)return;
    if(this.show)this.show=null;
    scene.velocity=0;scene.targetPitch=0;scene.room.light=key==='cabin'?2:1;
    this.aim=key;this.aimAge=0;
    if(key!=='photo'||this.timer.photo>1.52)this.timer[key]=0;
    const fresh=!this.found.has(key);this.found.add(key);
    if(this.found.size===3 && fresh)this.pending=key==='train'?2.9:key==='photo'?1.72:1.65;
    scene.activeUntil=performance.now()+1950;
    this.update();
  }
  center(){
    const b=this.scene.container.getBoundingClientRect();
    if(b.top< -b.height*.09 || b.top+b.height*.75>innerHeight){
      this.scene.container.scrollIntoView({block:'center',behavior:this.scene.reduced.matches?'instant':'smooth'});
    }
  }
  reveal(){
    this.center();
    const scene=this.scene;
    this.show=new SLSnowMessage(scene.name,scene.snow,scene.reduced.matches);
    this.pending=0;this.aim='name';this.aimAge=0;scene.velocity=0;scene.targetPitch=0;
    scene.room.light=1.45;this.sound.play('finale');this.update();
  }
  advance(dt){
    const scene=this.scene,quiet=scene.reduced.matches;
    for(const k of Object.keys(this.timer))this.timer[k]+=dt;
    this.pulses=this.pulses.filter(q=>(q.age+=dt)<.95);
    this.speed=quiet?0:2.64*SLEase(this.timer.train,0,.25)*(1-SLEase(this.timer.train,2.18,2.86));
    this.flip=quiet||this.timer.photo>=1.51?0:SLTurn*SLEase(this.timer.photo,.05,1.51);
    if(this.pending){
      if(this.pending>dt)this.pending-=dt;
      else if(!scene.points.size&&!document.querySelector('dialog[open]'))this.reveal();
    }
    if(this.show){
      if(!document.querySelector('dialog[open]'))this.show.time+=dt;
      if(this.show.time>9.65){this.show=null;this.aim=null;this.update();}
    }
    this.aimAge+=dt;
    const k=this.aim,t=this.aimAge;
    const duration={train:3.48,photo:2.54,cabin:3.2,name:9.5}[k]||0;
    let focus=1;
    if(!quiet && k && t<duration){
      let yaw=k==='cabin'?-.54:0;
      if(k==='train'){
        // Track the locomotive for the start of the lap, then ease back towards the print.
        const a=scene.train+this.speed*.18;
        yaw=-.84*Math.sin(a)*(1-SLEase(t,1.24,2.56));
      }
      const da=yaw-scene.yaw;
      scene.yaw+=Math.atan2(Math.sin(da),Math.cos(da))*(1-Math.exp(-dt*(k==='train'?4.5:3.95)));
      const envelope=SLEase(t,0,.76)*(1-SLEase(t,duration-.85,duration));
      focus+=(k==='name'?.11:k==='cabin'?.18:.135)*envelope;
      scene.targetPitch=(k==='photo'?-.033:k==='train'?.114:k==='cabin'?.068:0)*envelope;
    }else if(k){this.aim=null;scene.targetPitch=0;}
    this.focus+=(focus-this.focus)*(1-Math.exp(-dt*9));
  }
  draw(s,w,h){
    if(this.canvas.width!==w||this.canvas.height!==h){this.canvas.width=w;this.canvas.height=h;}
    const c=this.pen,quiet=this.scene.reduced.matches;
    const g=this.geometry=SLGeometry(s,this.scene.photo,this.scene.container.dataset.renderer==='canvas');
    c.setTransform(w,0,0,h,0,0);c.clearRect(0,0,1,1);
    c.save();c.beginPath();c.arc(g.x,g.y,.358,0,SLTurn);c.clip();
    c.beginPath();c.rect(0,0,1,g.y+.286);c.clip();
    c.globalCompositeOperation='lighter';
    const glow=(pt,r,a,tint=this.amber)=>{
      c.globalAlpha=SLMath.clamp(a,0,1);
      c.drawImage(tint,pt[0]-r,pt[1]-r,r*2,r*2);
    };
    const spark=([x,y],r,opacity)=>{
      glow([x,y],r*2.14,opacity*.94);
      c.globalAlpha=opacity;c.fillStyle='#fff4cb';c.beginPath();
      c.moveTo(x,y-r);c.lineTo(x+r*.14,y-r*.14);c.lineTo(x+r*.78,y);c.lineTo(x+r*.14,y+r*.14);
      c.lineTo(x,y+r);c.lineTo(x-r*.14,y+r*.14);c.lineTo(x-r*.78,y);c.lineTo(x-r*.14,y-r*.14);c.fill();
    };
    if(this.found.has('cabin')){
      const t=this.timer.cabin,fade=quiet?.48:Math.exp(-.8*t),lit=.54+.4*fade;
      if(g.inSight(g.cabin))glow(g.cabin,.096,lit);
      if(g.inSight(g.back))glow(g.back,.059,lit*.84);
      if(g.inSight(g.lantern))glow(g.lantern,.091,.71+.21*fade);
      for(const [x,z,height] of [[-.81,-.31,1],[.79,-.42,.85],[-.93,.13,.55],[.89,.15,.47]]){
        for(let i=0;i<23;i++){
          const v=i/23,a=v*17.9,r=(1-v)*height*.29;
          const point=g.p(x+Math.cos(a)*r,1.14+height*v*.91,z+Math.sin(a)*r);
          if((!quiet&&v>t*1.58)||!g.inSight(point))continue;
          const shine=.77+.22*Math.sin(i*2.3+s.time*3);
          glow(point,.014*height+.003,shine);c.fillStyle='#fff6d4';
          c.fillRect(point[0]-.0014,point[1]-.0014,.0028,.0028);
        }
      }
    }
    if(this.timer.train<4 && !quiet){
      const t=this.timer.train;
      for(let i=0;i<32;i++){
        const a=(t*1.17+i/32)%1;
        if(a>t*1.17)continue;
        const q=g.stack(s.train-a*(.28+this.speed)*.88,.51*a);
        if(!g.inSight(q))continue;
        q[0]+=.012*Math.sin(a*8+i*4)*a;
        glow(q,.011+a*.034,.19*(1-a)*(1-SLEase(t,2.6,4)),this.smoke);
      }
      for(let i=0;i<49;i++){
        const a=s.train-i*.048;
        const q=g.p(.80*Math.sin(a),1.146,.71*Math.cos(a));
        if(g.inSight(q)&&q[2]<7.91)glow(q,.014,(1-i/49)*.76*(1-SLEase(t,2.45,3.51)));
      }
    }
    if(this.timer.photo<2.1){
      const t=this.timer.photo;
      c.lineWidth=.002;c.strokeStyle='#ffda86';c.globalAlpha=1-SLEase(t,1.4,2.1);
      c.beginPath();for(const q of g.corners)c.lineTo(q[0],q[1]);c.closePath();c.stroke();
      if(!quiet)for(let j=0;j<4;j++){
        const a=g.corners[j],b=g.corners[(j+1)%4],v=Math.min(t/1.85,1);
        spark([a[0]+(b[0]-a[0])*v,a[1]+(b[1]-a[1])*v],.015,1-v);
      }
    }
    for(const [i,[key,q]] of Object.entries(g.stars).entries()){
      if(key!=='photo'&&!g.inSight(q))continue;
      const selected=this.hover===key;
      if(!this.found.has(key)||selected){
        const wave=.5+.5*Math.cos(s.time*3-i*1.7);
        if(selected)glow(q,.067,.49);
        spark(q,(selected?.029:.016)+.006*wave,selected?1:.78+.22*wave);
      }
    }
    const hold=this.scene.charge;
    if(hold && hold.age>.28 && !quiet){
      const k=SLEase(hold.age,.28,1.41);
      const x=hold.x*.363/1.52+.5,y=.413-hold.y*.363/1.52;
      glow([x,y],.065,.55*k,this.smoke);
      for(let j=0;j<46;j++){
        const a=j*2.4+hold.age*3,d=(.015+.035*(j%7)/7)*(.8+.26*Math.sin(a*2));
        spark([x+d*Math.cos(a),y+d*Math.sin(a)],(.003+.002*(j%3))*k,.87*k);
      }
    }
    for(const {x,y,age} of this.pulses){
      const a=age/.95,r=.018+.142*(1-(1-a)**3);
      glow([x,y],.084,.58*(1-a));
      if(quiet)continue;
      c.lineWidth=.0016;c.globalAlpha=(1-a)**2;c.strokeStyle='#ffe6be';
      c.beginPath();c.arc(x,y,r,0,SLTurn);c.stroke();
      for(let j=0;j<15;j++){
        const t=j*2.3999+a*.4,d=r*(.5+.49*Math.sin(4*j)**2);
        spark([x+d*Math.cos(t),y+d*Math.sin(t)+.067*a*a],(.006+.005*(j%3===0))*(1-a),1-a);
      }
    }
    if(this.show)this.show.draw(c,g,glow,spark);
    c.restore();
  }
}

// Start in the snow's current 3D positions. A glyph mask supplies destinations
// only. Every flake keeps its own flight path, twinkle and release time.
class SLSnowMessage {
  constructor(name,snow,quiet){
    this.time=0;this.quiet=quiet;
    const text=name.trim()||'圣诞快乐';
    const chars=typeof Intl.Segmenter==='function'?
      Array.from(new Intl.Segmenter('zh',{granularity:'grapheme'}).segment(text),p=>p.segment):Array.from(text);
    const mask=this.mask=document.createElement('canvas');
    mask.width=900;mask.height=448;
    const ctx=mask.getContext('2d',{willReadFrequently:true});
    const font=' "Songti SC","Noto Serif CJK SC","STSong",serif';
    ctx.fillStyle='#fff4d2';ctx.font='140px'+font;
    const rows=Math.min(4,Math.max(1,Math.ceil(ctx.measureText(text).width/1240)));
    const per=Math.ceil(chars.length/rows),lines=[];
    for(let i=0;i<chars.length;i+=per)lines.push(chars.slice(i,i+per).join('').trim());
    const longest=Math.max(1,...lines.map(l=>ctx.measureText(l).width));
    const size=Math.floor(Math.min(176,140*828/longest,365/lines.length));
    ctx.textBaseline='middle';ctx.textAlign='center';ctx.font='500 '+size+'px'+font;
    lines.forEach((line,i)=>ctx.fillText(line,450,224+(i-(lines.length-1)*.5)*size*1.15,840));
    const alpha=ctx.getImageData(0,0,900,448).data,targets=[];
    for(let y=0;y<448;y+=2)for(let x=0;x<900;x+=2){
      if(alpha[4*(x+900*y)+3]>85)targets.push([(x-450)*.000633,(y-224)*.000633]);
    }
    this.points=[];
    const random=SLRandom(20261224);
    const count=Math.min(1810,Math.max(740,targets.length*.43));
    for(let i=0;i<count&&targets.length;i++){
      const k=i%snow.count*4,u=random(),v=random(),a=random()*SLTurn;
      const [tx,ty]=targets[Math.floor(random()*targets.length)];
      const radius=.202+.016*(random()-.5);
      const hx=radius*Math.sin(a)**3;
      const hy=-radius*(13*Math.cos(a)-5*Math.cos(2*a)-2*Math.cos(3*a)-Math.cos(4*a))/16;
      this.points.push({
        x:snow.particles[k]*.228,y:-snow.particles[k+1]*.228,z:snow.particles[k+2]*.23,
        tx,ty,hx,hy,u,v,a,r:.00085+.00165*random()
      });
    }
  }
  draw(c,g,glow,spark){
    const {x,y}=g,t=this.time;
    const rise=this.quiet?1:SLEase(t,0,1.6);
    const dissolve=this.quiet?SLEase(t,8.75,9.55):SLEase(t,4.96,6.16);
    const ink=rise*(1-dissolve);
    const heart=this.quiet?0:SLEase(t,5.77,6.83)*(1-SLEase(t,7.81,9.46));
    const cy=y-.012;
    if(ink>.001){
      c.globalCompositeOperation='source-over';
      const grad=c.createRadialGradient(x,cy,0,x,cy,.354);
      grad.addColorStop(0,'#04152df5');grad.addColorStop(.62,'#071b31e5');grad.addColorStop(1,'#03162900');
      c.globalAlpha=.95*ink;c.fillStyle=grad;c.fillRect(x-.36,cy-.36,.72,.72);
      c.globalCompositeOperation='lighter';
      c.globalAlpha=(this.quiet?1:SLEase(t,1.18,2.18))*(1-dissolve)*.82;
      c.drawImage(this.mask,x-.28485,cy-.141792,.5697,.283584);
      c.globalAlpha=ink*.94;
      c.save();c.scale(.001,.001);c.font='italic 43px "Postal Italic", Georgia, serif';c.textAlign='center';c.textBaseline='middle';
      c.fillStyle='#ffdb92';c.fillText('Merry Christmas',x*1000,cy*1000-175,284);c.restore();
      for(const dir of [-1,1])spark([x+dir*.161,cy-.177],.011,ink*.92);
      for(let i=-1;i<=1;i++)spark([x+i*.035,cy+.176],i?.008:.015,ink*.89);
    }
    if(this.quiet)return;
    c.globalCompositeOperation='lighter';
    const spin=heart*.41*Math.sin((t-6.69)*2.6),co=Math.cos(spin),si=Math.sin(spin);
    const pulse=1+heart*.045*Math.cos(t*6);
    const alpha=SLEase(t,0,.47)*(1-SLEase(t,8.41,9.56));
    for(let i=0;i<this.points.length;i++){
      const p=this.points[i],land=SLEase(t,p.u*.52,1.44+p.v*.68),move=SLEase(t,4.96+p.u*.5,6.38+p.v*.56);
      const out=SLEase(t,7.77+p.u*.55,9.5+p.v*.22);
      const rot=3.13*land,cs=Math.cos(rot),sn=Math.sin(rot);
      const swirl=4*land*(1-land),bridge=4*move*(1-move);
      let dx=(p.x*cs+p.z*sn)*(1-land)+p.tx*land;
      let dy=p.y*(1-land)+p.ty*land-.128*swirl;
      let dz=(p.z*cs-p.x*sn)*(1-land);
      dx+=move*(p.hx*co*pulse-dx)+.075*bridge*Math.cos(p.a+t*3);
      dy+=move*(p.hy*pulse-dy)+.092*bridge*Math.sin(p.a+t*3);
      dz+=move*(-p.hx*si-dz)+bridge*.14*Math.sin(p.a);
      dx+=out*.22*Math.cos(p.a+out);dy+=out*(.05+.29*p.v);dz+=out*.3*(p.u-.5);
      const f=1.48/(1.48-dz),X=x+dx*f,Y=cy+dy*f;
      const r=p.r*f*(1-.38*heart),shine=.68+.32*Math.sin(p.a*7+t*(3+p.u*3));
      if(i%43===0 && shine>.77)spark([X,Y],r*3,shine*alpha*.76);
      c.globalAlpha=alpha*shine*(1-.5*ink);c.fillStyle=p.u>.63?'#fffaf1':'#ffd183';
      c.fillRect(X-r,Y-r,r*2,r*2);
    }
    if(heart>0)for(let i=0;i<95;i++){
      const p=this.points[i];
      if(!p)break;
      const f=1.48/(1.48+p.hx*si);
      glow([x+p.hx*co*pulse*f,cy+p.hy*pulse*f],.025,heart*.15);
    }
  }
}
