// The liquid is described in globe units with its origin at the centre of the glass.
// Both renderers read the same coordinates. Rotation pushes the water instead of
// attaching the particles to the photograph.
class SnowCurrent {
  constructor(count){
    this.count=count;
    this.random=SLRandom(125460);
    this.restingStart=Math.round(count*.24);
    this.particles=new Float32Array(count*4);
    this.velocity=new Float32Array(count*3);
    this.curl=0;
    this.clock=0;
    this.cursor=this.restingStart;
    this.hold=null;
    this.sprayRemainder=0;
    for(let i=0;i<count;i++){
      const y=i<this.restingStart?-.92+this.random()*2.02:-.985;
      const a=this.random()*Math.PI*2, r=Math.sqrt(this.random()*(2.02-y*y));
      this.particles.set([Math.sin(a)*r,y,Math.cos(a)*r,this.random()],4*i);
      this.velocity[3*i+1]=-.18;
    }
  }
  shake(direction=1){
    this.curl=direction*3.6;
    for(let i=0;i<this.count;i++){
      const p=i*4,v=i*3;
      this.velocity[v]=(this.random()-.5)*2+this.particles[p+2]*this.curl;
      const launch=.9+this.random()*4.6;
      this.velocity[v+1]=launch*(.68+.32*Math.abs(direction));
      this.velocity[v+2]=(this.random()-.5)*2-this.particles[p]*this.curl;
    }
  }
  // A small jet on the viewing side lets you draw through the snow over the film.
  puff(x,y,count,force){
    const radius=Math.max(1,Math.hypot(x,y)/1.24);
    x/=radius;y=Math.max(-.88,y/radius);
    for(let k=0;k<count;k++){
      const i=this.cursor++,p=4*i,v=3*i;
      if(this.cursor===this.count)this.cursor=this.restingStart;
      const a=this.random()*Math.PI*2,r=this.random()*.11;
      const u=x+Math.cos(a)*r,top=y+Math.sin(a)*r;
      const z=Math.sqrt(Math.max(.02,2-u*u-top*top))*(.28+.58*this.random());
      const speed=force*(.35+this.random());
      this.particles[p]=u;
      this.particles[p+1]=SLMath.clamp(top+.10*z,-.95,Math.sqrt(2.045-u*u-z*z));
      this.particles[p+2]=z;
      this.velocity[v]=Math.cos(a)*speed;
      this.velocity[v+1]=Math.sin(a)*speed+.68;
      this.velocity[v+2]=(this.random()-.5)*force;
    }
  }
  sweep(x,y,dx,dy,pressed){
    const length=Math.hypot(dx,dy);
    if(length<.001)return;
    const motion=Math.min(length,.55);
    const radius=pressed ? .71 : .52;
    const gain=(pressed?8:3.2)*motion/length;
    for(let i=0;i<this.count;i++){
      const p=4*i,v=3*i;
      const rx=this.particles[p]-x,ry=this.particles[p+1]-this.particles[p+2]*.12-y;
      const distance2=rx*rx+ry*ry;
      if(distance2>=radius*radius)continue;
      const weight=1-distance2/(radius*radius);
      const force=gain*weight*weight;
      this.velocity[v]+=force*dx;
      this.velocity[v+1]+=force*(dy+length*.35);
      this.velocity[v+2]-=force*rx*length;
    }
    if(pressed){
      this.curl=SLMath.clamp(this.curl+dx*1.75,-3.4,3.4);
      this.puff(x,y,Math.ceil(motion*this.count*.037),.8);
    }
  }
  step(dt){
    this.clock+=dt;
    this.curl*=Math.exp(-dt*1.45);
    if(this.hold){
      this.sprayRemainder+=dt*this.count*.10;
      const n=Math.floor(this.sprayRemainder);
      this.sprayRemainder-=n;
      this.puff(this.hold.x,this.hold.y,n,1.04);
    }
    const pos=this.particles,vel=this.velocity;
    const drag=Math.exp(-dt*1.75),spin=(1-drag)*this.curl;
    const wind=this.clock*1.6;
    for(let i=0;i<this.count;i++){
      const p=i*4,v=i*3;
      let x=pos[p],y=pos[p+1],z=pos[p+2];
      const seed=pos[p+3],ambient=i<this.restingStart;
      const floor=-.967-.048*Math.min(1,x*x+z*z);
      if(!ambient && y<=floor+.001 && vel[v+1]<=0 && Math.abs(this.curl)<.06){
        pos[p+1]=floor;
        continue;
      }
      // Drifting eddies, buoyancy and viscous drag. Larger flakes settle sooner.
      const eddy=Math.sin(wind+z*3.1+seed*7.6+y*2);
      let vx=vel[v]*drag+z*spin+eddy*dt*.21;
      let vz=vel[v+2]*drag-x*spin+Math.cos(wind*.7-x*3+y*1.3)*dt*.13;
      let vy=vel[v+1]*drag+(Math.abs(this.curl)*(.31+seed*.60)
        -(ambient ? .21 : .36)-seed*.29+eddy*.085)*dt;
      x+=vx*dt;y+=vy*dt;z+=vz*dt;
      if(y<floor){
        if(ambient){
          const a=this.random()*6.283,r=.09+Math.sqrt(this.random())*1.14;
          x=r*Math.cos(a);z=r*Math.sin(a);y=Math.sqrt(1.98-r*r);
          vx=0;vz=0;vy=-.15;
        }else{
          y=floor;vy=0;vx*=.8;vz*=.8;
        }
      }
      // Remove outward velocity at the glass, preserving tangential flow.
      const r2=x*x+y*y+z*z;
      if(r2>1.431*1.431){
        const pressure=1.17*Math.max(0,vx*x+vy*y+vz*z)/r2;
        vx-=pressure*x;vy-=pressure*y;vz-=pressure*z;
        const scale=1.431/Math.sqrt(r2);x*=scale;y*=scale;z*=scale;
      }
      pos[p]=x;pos[p+1]=y;pos[p+2]=z;
      vel[v]=vx;vel[v+1]=vy;vel[v+2]=vz;
    }
  }
}

class WinterWindow {
  constructor(assets){
    this.layer=document.getElementById('room-view');
    this.assets=assets;
    this.layer.parentElement.style.setProperty('--floor','url("'+assets.portrait.src+'")');
    this.canvas=document.getElementById('window-snow');
    this.ctx=this.canvas.getContext('2d');
    this.mobile=matchMedia('(max-width: 760px), (max-aspect-ratio: 9/10)');
    this.x=0;this.y=0;this.goalX=0;this.goalY=0;this.time=-1;
    this.wind=0;this.light=0;
    const rng=SLRandom(92714);
    this.drift=Array.from({length:310},()=>({
      x:rng(),y:rng(),distance:rng(),phase:rng()*6.28,vx:0,vy:0
    }));
    this.dots=[this.sprite('241,247,255',.32),this.sprite('253,247,234',.015),this.sprite('255,157,54',0)];
    window.addEventListener('pointermove',e=>{
      this.goalX=e.clientX/window.innerWidth-.5;
      this.goalY=e.clientY/window.innerHeight-.5;
      if(e.pointerType==='mouse')this.breeze(e.clientX,e.clientY);
    },{passive:true});
    window.addEventListener('pointerout',e=>{if(!e.relatedTarget){this.goalX=0;this.goalY=0;}});
    window.addEventListener('pointerup',e=>{if(e.pointerType!=='mouse'){this.goalX=0;this.goalY=0;}});
    this.bounds=null;
  }
  sprite(rgb,core){
    const c=document.createElement('canvas');c.width=c.height=64;
    const ctx=c.getContext('2d'),grad=ctx.createRadialGradient(32,32,0,32,32,32);
    grad.addColorStop(0,'rgba('+rgb+',1)');grad.addColorStop(core,'rgba('+rgb+',.86)');
    grad.addColorStop(.64,'rgba('+rgb+',.22)');grad.addColorStop(1,'rgba('+rgb+',0)');
    ctx.fillStyle=grad;ctx.fillRect(0,0,64,64);return c;
  }
  breeze(x,y){
    if(!this.bounds)return;
    const b=this.bounds;
    for(const f of this.drift){
      const dx=b.left+f.x*b.width-x,dy=b.top+f.y*b.height-y;
      const r2=dx*dx+dy*dy;
      if(r2>9800)continue;
      const force=(1-r2/9800)*.6;
      f.vx=dx*force;f.vy=dy*force-12;
    }
  }
  draw(dt,time,reduced,display){
    const phone=this.mobile.matches;
    const w=this.layer.clientWidth,h=this.layer.clientHeight,limit=phone ? .434 : .65;
    const ratio=Math.min(1.45,devicePixelRatio||1,1950/Math.max(w,h));
    const width=Math.round(w*ratio),height=Math.round(h*limit*ratio);
    const resized=this.canvas.width!==width || this.canvas.height!==height;
    if(resized){
      this.canvas.width=width;this.canvas.height=height;
      this.canvas.style.height=limit*100+'%';
    }
    const ease=1-Math.exp(-5*dt);
    this.x=reduced?0:this.x+(this.goalX-this.x)*ease;
    this.y=reduced?0:this.y+(this.goalY-this.y)*ease;
    const mx=this.x*(phone?-10:-22),my=this.y*-10;
    this.layer.style.transform='translate3d('+mx.toFixed(2)+'px,'+my.toFixed(2)+'px,0)';
    const box=this.layer.getBoundingClientRect();this.bounds=box;
    const view={
      phone,image:phone?this.assets.portrait:this.assets.stage,
      rect:[(display.left-box.left)/box.width,(box.bottom-display.bottom)/box.height,display.width/box.width,display.height/box.height],
      lookX:this.x,lookY:this.y
    };
    if(!resized && time===this.time)return view;
    this.time=time;
    const c=this.ctx;
    c.setTransform(ratio,0,0,ratio,0,0);
    c.clearRect(0,0,w,h);
    const decay=Math.exp(-3.2*dt);
    this.wind*=Math.exp(-1.28*dt);
    this.light*=Math.exp(-2.6*dt);
    for(const f of this.drift){
      const depth=f.distance;
      f.vx*=decay;f.vy*=decay;
      f.x=(1+f.x+dt*(f.vx+7+depth*15*Math.sin(f.phase+time*.75)+this.wind*depth)/w)%1;
      f.y=(1+f.y+dt*(12+depth*depth*47+f.vy)/h)%1;
      const x=f.x,y=f.y;
      if(y>limit)continue;
      if(phone){
        if(x>.97-y*.39 || (x<.14 && y>.35) || y<.115-x*.32)continue;
      }else if(x<.057 || (x>.51 && x<.568) || x>.8-y*.2 || (y>.48 && x<.145) || y<.17-x*.69)continue;
      const d=1.8+depth*depth*6.2+(depth>.935?5.5:0);
      c.globalAlpha=(.38+depth*.43)*Math.min(1,(limit-y)*25);
      c.drawImage(this.dots[depth>.935?1:0],x*w-d/2,y*h-d/2,d,d);
    }
    const glow=(x,y,size,alpha)=>{
      const d=w*size;
      c.globalAlpha=alpha;
      c.drawImage(this.dots[2],x*w-d*.5,y*h-d*.5,d,d);
    };
    c.globalCompositeOperation='screen';
    const flicker=.37+.044*Math.sin(time*9)+.046*Math.sin(time*14.3)+this.light*.2;
    if(phone)glow(.02,.378,.29,flicker);
    else glow(.061,.523,.128,flicker);
    const lights=phone?[[.28,.035],[.052,.067],[.94,.21],[.933,.34]]:[[.10,.015],[.193,.045],[.882,.095],[.812,.244],[.875,.43],[.736,.374],[.982,.30],[.721,.25]];
    for(const [x,y] of lights)glow(x,y,phone ? .125 : .053,.21+.16*Math.sin(time*1.7+x*25)+this.light*.26);
    c.globalCompositeOperation='source-over';c.globalAlpha=1;
    return view;
  }
}
