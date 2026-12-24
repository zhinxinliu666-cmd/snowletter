'use strict';
const SLMath=(()=>{
  const norm=v=>{let d=Math.hypot(...v)||1;return v.map(n=>n/d);};
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const product=(a,b)=>{const m=new Float32Array(16);for(let j=0;j<4;j++)for(let i=0;i<4;i++)for(let k=0;k<4;k++)m[4*j+i]+=a[4*k+i]*b[4*j+k];return m;};
  const transform=(p,m)=>[0,1,2,3].map(i=>m[i]*p[0]+m[4+i]*p[1]+m[8+i]*p[2]+m[12+i]);
  const rotateY=a=>{const s=Math.sin(a),c=Math.cos(a);return [c,0,-s,0,0,1,0,0,s,0,c,0,0,0,0,1];};
  const rotateX=a=>{const s=Math.sin(a),c=Math.cos(a);return [1,0,0,0,0,c,s,0,0,-s,c,0,0,0,0,1];};
  const rotateZ=a=>{const s=Math.sin(a),c=Math.cos(a);return [c,s,0,0,-s,c,0,0,0,0,1,0,0,0,0,1];};
  const translate=(x,y,z)=>[1,0,0,0,0,1,0,0,0,0,1,0,x,y,z,1];
  const model=s=>product(translate(0,s.lift,0),product(rotateZ(s.wobble),product(rotateX(s.pitch),rotateY(s.yaw))));
  const filmModel=(matrix,angle)=>angle?product(matrix,product(translate(0,0,.1),product(rotateY(angle),translate(0,0,-.1)))):matrix;
  const camera=(aspect)=>{
    const eye=[0,3.11,7.52],target=[0,1.73,0],front=norm(sub(target,eye)),right=norm(cross(front,[0,1,0])),up=cross(right,front);
    const view=[right[0],up[0],-front[0],0,right[1],up[1],-front[1],0,right[2],up[2],-front[2],0,-dot(right,eye),-dot(up,eye),dot(front,eye),1];
    const tan=Math.tan(31.4*Math.PI/360)/Math.min(1,aspect),f=1/tan,n=.10,z=35;
    const projection=[f/aspect,0,0,0,0,f,0,0,0,0,(z+n)/(n-z),-1,0,0,2*z*n/(n-z),0];
    return {eye,front,right,up,tan,aspect,vp:product(projection,view)};
  };
  const projected=(p,m)=>{const a=transform(p,m);return [a[0]/a[3]*.5+.5,a[1]/a[3]*.5+.5,a[3]];};
  const clamp=(v,l,h)=>Math.min(h,Math.max(l,v));
  return {norm,dot,cross,sub,product,transform,model,filmModel,camera,projected,clamp};
})();
const SLColors=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255);
function SLRandom(seed){return ()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;};}
// Build the dense brass and snow mesh in small slices while the globe is live.
function* SLSceneParts(){
  const {norm,cross,sub}=SLMath,TAU=Math.PI*2,rng=SLRandom(251221);
  let arr=new Float32Array(1<<20),i=0;
  function vertex(p,n,col,kind){
    if(i+10>arr.length){const next=new Float32Array(arr.length*2);next.set(arr);arr=next;}
    arr[i++]=p[0];arr[i++]=p[1];arr[i++]=p[2];
    arr[i++]=n[0];arr[i++]=n[1];arr[i++]=n[2];
    arr[i++]=col[0];arr[i++]=col[1];arr[i++]=col[2];arr[i++]=kind;
  }
  function tri(a,b,c,col,kind,custom){let n=custom||norm(cross(sub(b,a),sub(c,a)));if(!custom && kind>=2 && kind<4 && n[1]<-.15)n=n.map(v=>-v);vertex(a,n,col,kind);vertex(b,n,col,kind);vertex(c,n,col,kind);}
  function lathe(profile,color,kind,center=[0,0,0],sides=104){
    const col=SLColors(color);
    for(let row=0;row<profile.length-1;row++){
      const [a,b]=profile[row],[c,d]=profile[row+1];
      const slope=norm([d-b,a-c,0]);
      const v=(r,y,t)=>[r*Math.sin(t)+center[0],y+center[1],r*Math.cos(t)+center[2]];
      const n=t=>[slope[0]*Math.sin(t),slope[1],slope[0]*Math.cos(t)];
      for(let i=0;i<sides;i++){
        const s=TAU*i/sides,t=TAU*(i+1)/sides,vs=[v(a,b,s),v(a,b,t),v(c,d,t),v(c,d,s)],ns=[n(s),n(t),n(t),n(s)];
        for(const j of [0,1,2,0,2,3])vertex(vs[j],ns[j],col,kind);
      }
    }
  }
  function ellipsoid(p,r,color,k=4,ns=14,nr=9){
    const col=SLColors(color);
    const point=(a,b)=>[Math.sin(a)*Math.cos(b),Math.sin(b),Math.cos(a)*Math.cos(b)];
    for(let j=0;j<nr;j++)for(let i=0;i<ns;i++){
      const a=i*TAU/ns,b=-Math.PI/2+j*Math.PI/nr;
      const q=[point(a,b),point(a+TAU/ns,b),point(a+TAU/ns,b+Math.PI/nr),point(a,b+Math.PI/nr)];
      for(const t of [0,1,2,0,2,3]){
        const n=q[t];vertex(n.map((v,i)=>p[i]+r[i]*v),norm(n.map((v,i)=>v/r[i])),col,k);
      }
    }
  }
  function cube(p,sz,color,k=4){
    const col=SLColors(color),xyz=([a,b,c])=>[p[0]+a*sz[0]/2,p[1]+b*sz[1]/2,p[2]+c*sz[2]/2];
    for(const [n,list] of [[[0,0,1],[[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]]],[[0,0,-1],[[1,-1,-1],[-1,-1,-1],[-1,1,-1],[1,1,-1]]],[[1,0,0],[[1,-1,1],[1,-1,-1],[1,1,-1],[1,1,1]]],[[-1,0,0],[[-1,-1,-1],[-1,-1,1],[-1,1,1],[-1,1,-1]]],[[0,1,0],[[-1,1,1],[1,1,1],[1,1,-1],[-1,1,-1]]],[[0,-1,0],[[1,-1,1],[-1,-1,1],[-1,-1,-1],[1,-1,-1]]]]){
      for(const j of [0,1,2,0,2,3]) vertex(xyz(list[j]),n,col,k);
    }
  }
  // Turned walnut foot and its spun brass and lacquer mouldings.
  yield;lathe([[.01,.018],[1.05,.018],[1.154,.035],[1.199,.069],[1.218,.112],[1.213,.153],[1.186,.18],[1.13,.198],[1.104,.226],[1.136,.251],[1.143,.274],[1.119,.308],[1.03,.34],[.978,.407],[.951,.46],[.947,.511],[.958,.57],[.99,.635],[1.052,.700],[1.075,.73],[1.068,.76],[1.032,.779],[1.038,.81],[1.07,.841],[1.09,.88],[1.092,.92],[.061,.929]],'#57301e',0);
  yield;lathe([[1.18,.152],[1.213,.156],[1.21,.175],[1.178,.185]],'#a67942',1);
  yield;lathe([[1.114,.238],[1.151,.248],[1.157,.264],[1.142,.273]],'#bb8f50',1);
  yield;lathe([[1.043,.709],[1.084,.718],[1.086,.734],[1.062,.745]],'#ab8244',1);
  yield;lathe([[1.036,.778],[1.086,.794],[1.104,.814],[1.105,.839],[1.09,.85]],'#d2a45f',1);
  yield;lathe([[1.075,.837],[1.112,.857],[1.12,.882],[1.113,.903],[1.103,.933],[1.116,.954],[1.117,.98],[1.097,1.008],[1.07,1.012],[1.048,.987]],'#bb9155',1);
  yield;lathe([[1.105,.904],[1.121,.913],[1.121,.932],[1.108,.937]],'#705331',1);
  yield;lathe([[1.099,.951],[1.127,.958],[1.13,.974],[1.118,.984]],'#e0b977',1);
  for(let i=0;i<138;i++){
    if(i%10===0)yield;
    const a=i*TAU/138;ellipsoid([Math.sin(a)*1.108,.888,Math.cos(a)*1.108],[.010,.015,.010],'#b79152',1,5,3);
  }
  // Snow is a rounded cap seated inside the collar.
  yield;lathe([[.01,.967],[1.055,.967],[1.086,.994],[1.085,1.026],[1.04,1.06],[.90,1.088],[.62,1.115],[.25,1.125],[.003,1.128]],'#dce4e4',2);
  for(let i=0;i<48;i++){
    if(i%3===0)yield;
    const a=rng()*TAU,rr=Math.sqrt(rng())*.98,rad=.06+.14*rng();
    const x=Math.cos(a)*rr,z=Math.sin(a)*rr;
    ellipsoid([x,1.10-.064*rr,z],[rad,.027+.019*rng(),rad*.78],i%3?'#e2e8e7':'#d7e1e5',2,12,5);
  }
  for(const off of [-.035,.035]){
    for(let i=0;i<96;i++){
      const t1=i*TAU/96,t2=(i+1)*TAU/96;
      const v=(ang,rad)=>[(.80+off+rad)*Math.sin(ang),1.124,(.71+off+rad)*Math.cos(ang)];
      const A=v(t1,-.007),B=v(t1,.007),C=v(t2,.007),D=v(t2,-.007);
      tri(A,B,C,SLColors('#a38a64'),4,[0,1,0]);tri(A,C,D,SLColors('#a38a64'),4,[0,1,0]);
    }
  }
  for(let i=0;i<32;i++){
    const a=i*TAU/32;const v=(ang,rad)=>[(.80+rad)*Math.sin(ang),1.118,(.71+rad)*Math.cos(ang)];
    const A=v(a-.016,-.052),B=v(a-.016,.052),C=v(a+.016,.052),D=v(a+.016,-.052);
    tri(A,B,C,SLColors('#77634e'),4,[0,1,0]);tri(A,C,D,SLColors('#77634e'),4,[0,1,0]);
  }
  const gifts=[[.13,.30,.15,'#8b2636'],[-.15,.42,.135,'#bdaa71'],[-.52,.44,.127,'#973a3f']];
  for(const [x,z,s,c] of gifts){
    const y=1.10+s*.42;cube([x,y,z],[s,s*.84,s*.78],c);
    cube([x,y+.002,z],[s*.16,s*.856,s*.79],'#c5a46c',1);
    cube([x,y+s*.42+.002,z],[s*1.005,.012,s*.141],'#d5b67f',1);
    ellipsoid([x-.027,y+s*.45+.01,z],[s*.19,.021,.023],'#d2ad76',1,9,5);ellipsoid([x+.027,y+s*.45+.01,z],[s*.19,.021,.023],'#d2ad76',1,9,5);
  }
  // A miniature brass street light stands clear of the photograph.
  const lamp=[-.66,1.10,.50];
  yield;lathe([[.065,0],[.062,.034],[.030,.055],[.020,.095],[.015,.45],[.048,.463]],'#8d723b',1,lamp,12);
  cube([lamp[0],lamp[1]+.528,lamp[2]],[.09,.131,.077],'#ffe6ab',5);
  for(const xx of [-.044,.044]) for(const zz of [-.038,.038])cube([lamp[0]+xx,lamp[1]+.528,lamp[2]+zz],[.009,.14,.009],'#5c512f',1);
  yield;lathe([[.049,.454],[.067,.47],[.062,.476]],'#8b7041',1,lamp,8);
  yield;lathe([[.080,.593],[.076,.604],[.024,.652],[.012,.668],[.001,.685]],'#766139',1,lamp,8);
  return arr.subarray(0,i);
}
const SLNextFrame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
async function SLCreateScene(){
  const parts=SLSceneParts();
  let start=performance.now();
  for(;;){
    const step=parts.next();
    if(step.done)return step.value;
    if(performance.now()-start>5){await SLNextFrame();start=performance.now();}
  }
}
function SLImage(src,priority="auto"){return new Promise((resolve,reject)=>{const im=new Image();im.fetchPriority=priority;im.onload=()=>resolve(im);im.onerror=()=>reject(new Error('Image decode failed'));im.src=src;});}
function SLPhotoSize(image){
  const aspect=image.naturalWidth/image.naturalHeight;
  const iw=Math.min(1.74,1.51*aspect),ih=iw/aspect;
  return {iw,ih,w:iw+.133,h:ih+.164};
}
function SLFilmTexture(img,mip=false){
  const {iw,ih,w,h}=SLPhotoSize(img),px=680;
  const canvas=document.createElement('canvas'),W=Math.round(w*px),H=Math.round(h*px);
  canvas.width=mip?1024:W;canvas.height=mip?1024:H;
  const c=canvas.getContext('2d');
  if(mip)c.scale(canvas.width/W,canvas.height/H);
  const edge=c.createLinearGradient(0,0,W,H);
  edge.addColorStop(0,'#ffdfa1');edge.addColorStop(.2,'#d0aa63');edge.addColorStop(.53,'#8b683f');edge.addColorStop(.78,'#f6da99');edge.addColorStop(1,'#b18f59');
  c.fillStyle=edge;c.fillRect(0,0,W,H);c.fillStyle='#272b23';c.fillRect(3,3,W-6,H-6);
  const left=(W-iw*px)/2,top=(H-ih*px)*.42;
  const matte=c.createLinearGradient(0,0,W,H);matte.addColorStop(0,'#fff4d8');matte.addColorStop(1,'#d7c5a5');
  c.fillStyle=matte;c.fillRect(left-4,top-4,W-2*left+8,ih*px+8);
  c.imageSmoothingQuality='high';c.drawImage(img,left,top,W-2*left,ih*px);
  c.fillStyle='#c5a875';
  let count=Math.max(4,Math.round(H/73));
  for(let j=0;j<count;j++){const y=H*(j+.5)/count;for(const x of [left*.38,W-left*.38]){c.beginPath();c.roundRect(x-2.8,y-6,5.6,11,1.3);c.fill();}}
  c.font='9px Georgia,serif';c.textAlign='center';c.fillText('N O Ë L',W/2,H-8);
  return canvas;
}
function SLPlaque(name){
  const c=document.createElement('canvas');c.width=720;c.height=168;const p=c.getContext('2d');
  const g=p.createLinearGradient(20,0,640,140);
  for(const [s,v] of [[0,'#6b513b'],[.18,'#be9d65'],[.38,'#e5c995'],[.54,'#b89964'],[.78,'#d9b879'],[1,'#624d36']])g.addColorStop(s,v);
  p.fillStyle=g;p.beginPath();p.roundRect(0,0,720,168,25);p.fill();p.lineWidth=4;p.strokeStyle='#705537';p.beginPath();p.roundRect(9,9,702,150,19);p.stroke();
  p.lineWidth=1.7;p.strokeStyle='#e8cea1';p.beginPath();p.roundRect(14,14,692,140,15);p.stroke();
  const title=(name||'N O Ë L').trim();p.fillStyle='#422f21';p.textAlign='center';p.textBaseline='middle';p.font=(name?'52px':'59px')+' Georgia, "Songti SC", serif';p.fillText(title,360,82,542);
  for(const x of [37,683]){
    const light=p.createRadialGradient(x-3,80,1,x,84,9);light.addColorStop(0,'#f6d8a0');light.addColorStop(.5,'#b08b56');light.addColorStop(1,'#5c4832');p.fillStyle=light;p.beginPath();p.arc(x,84,8,0,7);p.fill();
    p.strokeStyle='#715839';p.beginPath();p.moveTo(x-3,87);p.lineTo(x+3,81);p.stroke();
  }
  return c;
}
function SLShader(gl,name,type){
  const shader=gl.createShader(type);gl.shaderSource(shader,document.getElementById('gl-'+name).textContent);
  gl.compileShader(shader);return shader;
}
function SLProgram(gl,vs,fs){
  const id=gl.createProgram();gl.attachShader(id,SLShader(gl,vs,gl.VERTEX_SHADER));gl.attachShader(id,SLShader(gl,fs,gl.FRAGMENT_SHADER));gl.linkProgram(id);
  return id;
}
function SLBindings(gl,id){
  if(!gl.getProgramParameter(id,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(id));
  const uniforms={},attrs={};
  for(let i=0;i<gl.getProgramParameter(id,gl.ACTIVE_UNIFORMS);i++){let k=gl.getActiveUniform(id,i).name;uniforms[k]=gl.getUniformLocation(id,k);}
  for(let i=0;i<gl.getProgramParameter(id,gl.ACTIVE_ATTRIBUTES);i++){let k=gl.getActiveAttrib(id,i).name;attrs[k]=gl.getAttribLocation(id,k);}
  return {id,u:uniforms,a:attrs};
}
function SLBuffer(gl,values){const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,values instanceof Float32Array?values:new Float32Array(values),gl.STATIC_DRAW);return b;}
function SLTexture(gl,image=null){
  const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  if(image)gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
  return t;
}
function SLPlate(w,h){
  const v=[],y=2.14,z=.125,back=.073,lean=.084;
  const point=(x,yy,zz)=>[x,y+yy,zz-yy*lean];
  function side(a,b,c,d){for(const k of [a,b,c,a,c,d])v.push(...k);}
  for(const [zz,rev] of [[z,false],[back,true]]){
    const p0=point(-w/2,-h/2,zz),p1=point(w/2,-h/2,zz),p2=point(w/2,h/2,zz),p3=point(-w/2,h/2,zz);
    side([...p0,rev?1:0,0],[...p1,rev?0:1,0],[...p2,rev?0:1,1],[...p3,rev?1:0,1]);
  }
  for(const x of [-w/2,w/2])side([...point(x,-h/2,back),.002,.04],[...point(x,-h/2,z),.008,.06],[...point(x,h/2,z),.008,.9],[...point(x,h/2,back),.002,.99]);
  for(const s of [-h/2,h/2])side([...point(-w/2,s,back),.015,.008],[...point(w/2,s,back),.98,.008],[...point(w/2,s,z),.98,.004],[...point(-w/2,s,z),.015,.004]);
  return v;
}
function SLPlaqueMesh(){
  const a=[];const v=(i,k)=>{
    const theta=-.433+.866*i/26;
    const y=k?.632:.408,rad=.982+.032*(k?1:0);
    return [Math.sin(theta)*rad,y,Math.cos(theta)*rad,i/26,k];};
  for(let i=0;i<26;i++)for(const p of [v(i,0),v(i+1,0),v(i+1,1),v(i,0),v(i+1,1),v(i,1)])a.push(...p);return a;
}
function SLHolders(w,h){
  const data=[],length=Math.max(.07,2.14-h*.5-1.065),distance=Math.min(w*.26,.37),color=SLColors('#c5a16a');
  for(const x of [-distance,distance])for(let i=0;i<12;i++){
    const vert=(j,top)=>{
      const ang=Math.PI*2*j/12,cs=Math.cos(ang),sn=Math.sin(ang),rad=top?.023:.033;
      return [x+cs*rad,1.075+(top?length:0),.117+sn*rad,cs,0,sn,...color,1];
    };
    for(const v of [vert(i,0),vert(i+1,0),vert(i+1,1),vert(i,0),vert(i+1,1),vert(i,1)])data.push(...v);
  }
  return data;
}
function SLTrees(){
  const data=[];
  for(const [x,z,h] of [[-.81,-.31,1],[.79,-.42,.85],[-.67,-.62,.65],[-.93,.13,.55],[.89,.15,.47]]){
    const card=(u,v)=>[x,1.08,z,(u-.5)*h*.65,h*v,.001+u*.247,.004+v*.992];
    for(const p of [card(0,0),card(1,0),card(1,1),card(0,0),card(1,1),card(0,1)])data.push(...p);
  }
  return data;
}
const SLRailY=1.124;
function SLVillage(s){
  const a=s.train??s.time*.24;
  return [
    {art:'chalet',x:.51,z:.19,y:1.104,w:.72,h:.768,pivot:.88906,heading:-.28},
    {art:'chalet',x:-.66,z:-.29,y:1.09,w:.41,h:.438,pivot:.88906,heading:.77},
    {art:'train',x:.80*Math.sin(a),z:.71*Math.cos(a),y:SLRailY+.012,w:.62,h:.426,pivot:.8749,heading:Math.atan2(.71*Math.sin(a),.80*Math.cos(a))}
  ];
}
function SLFrame(angle){return (Math.round(angle*6/Math.PI)%12+12)%12;}
function SLCard(sprite,yaw){
  const idx=SLFrame(yaw+sprite.heading),x0=(idx%4)/4,y0=1-(Math.floor(idx/4)+1)/3;
  const point=(u,v)=>[sprite.x,sprite.y,sprite.z,(u-.5)*sprite.w,(v-(1-sprite.pivot))*sprite.h,x0+.0007+u*.2486,y0+.001+v*(1/3-.002)];
  return [point(0,0),point(1,0),point(1,1),point(0,0),point(1,1),point(0,1)].flat();
}
class SLGlass {
  static async create(canvas,assets){
    const gl=canvas.getContext('webgl',{alpha:true,premultipliedAlpha:false,antialias:true,powerPreference:'low-power'});
    if(!gl)throw Error('Canvas fallback');
    const parallel=gl.getExtension('KHR_parallel_shader_compile');
    const programs={
      bg:SLProgram(gl,'quad.vert','stage.frag'),solid:SLProgram(gl,'solid.vert','solid.frag'),
      print:SLProgram(gl,'print.vert','print.frag'),flakes:SLProgram(gl,'flakes.vert','flakes.frag'),
      glass:SLProgram(gl,'quad.vert','crystal.frag'),conifers:SLProgram(gl,'trees.vert','trees.frag')
    };
    gl.flush();
    const built=await SLCreateScene();
    if(parallel){
      while(Object.values(programs).some(id=>!gl.getProgramParameter(id,parallel.COMPLETION_STATUS_KHR))){
        if(gl.isContextLost())throw Error('Lost WebGL context');
        await SLNextFrame();
      }
    }
    return new SLGlass(canvas,gl,assets,built,programs);
  }
  constructor(canvas,gl,assets,built,programs){
    this.gl=gl;this.canvas=canvas;
    for(const [key,id] of Object.entries(programs))this[key]=SLBindings(gl,id);
    this.quad=SLBuffer(gl,[-1,-1,3,-1,-1,3]);
    this.solidCount=built.length/10;this.geometry=SLBuffer(gl,built);
    this.snowBuffer=gl.createBuffer();
    this.stageTex=SLTexture(gl,assets.stage);
    this.portraitTex=SLTexture(gl,assets.portrait);
    this.envTex=SLTexture(gl,assets.environment);this.baseTex=SLTexture(gl,assets.base);this.objectsTex=SLTexture(gl,assets.objects);
    this.villageTex={chalet:SLTexture(gl,assets.chalet),train:SLTexture(gl,assets.train)};this.villageBuf=gl.createBuffer();
    const trees=SLTrees();this.treeBuffer=SLBuffer(gl,trees);this.treeCount=trees.length/7;
    const plaque=SLPlaqueMesh();this.brassBuf=SLBuffer(gl,plaque);this.brassCount=plaque.length/5;
    this.color=SLTexture(gl);this.frame=gl.createFramebuffer();this.depth=gl.createRenderbuffer();this.prev=[];
  }
  changeTexture(name,image){
    const atlas=name==='chalet'||name==='train',textures=atlas?this.villageTex:this;
    const key=atlas?name:name+'Tex',gl=this.gl;
    const previous=textures[key];textures[key]=SLTexture(gl,image);gl.deleteTexture(previous);
  }
  setPhoto(img){const gl=this.gl;if(this.photoTex)gl.deleteTexture(this.photoTex);if(this.filmBuf)gl.deleteBuffer(this.filmBuf);
    // The WebGL 1 film needs power-of-two dimensions for filtered minification.
    const surface=SLFilmTexture(img,true);
    this.photoTex=SLTexture(gl,surface);surface.width=surface.height=1;
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    const {w,h}=SLPhotoSize(img),v=SLPlate(w,h);this.filmBuf=SLBuffer(gl,v);this.filmCount=v.length/5;
    if(this.postBuffer)gl.deleteBuffer(this.postBuffer);const posts=SLHolders(w,h);this.postBuffer=SLBuffer(gl,posts);this.postCount=posts.length/10;
  }
  setName(name){const gl=this.gl;if(this.brassTex)gl.deleteTexture(this.brassTex);this.brassTex=SLTexture(gl,SLPlaque(name));}
  size(w,h){
    const gl=this.gl;if(this.w===w && this.h===h)return;
    this.w=w;this.h=h;this.cam=SLMath.camera(w/h);
    gl.bindTexture(gl.TEXTURE_2D,this.color);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    gl.bindRenderbuffer(gl.RENDERBUFFER,this.depth);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,w,h);
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.frame);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,this.color,0);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,this.depth);
    if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Framebuffer unavailable');
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  }
  use(p,buffer,stride,layout){
    const gl=this.gl;for(const loc of this.prev)gl.disableVertexAttribArray(loc);this.prev=[];
    gl.useProgram(p.id);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    for(const [name,n,offset] of layout){let loc=p.a[name];if(loc===undefined||loc<0)continue;gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,n,gl.FLOAT,false,stride*4,offset*4);this.prev.push(loc);}
  }
  tex(p,unit,name,texture){const g=this.gl;g.activeTexture(g.TEXTURE0+unit);g.bindTexture(g.TEXTURE_2D,texture);g.uniform1i(p.u[name],unit);}
  render(w,h,s){
    this.size(w,h);
    const gl=this.gl,c=this.cam,m=SLMath.model(s),vp=c.vp,center=SLMath.transform([0,2.10,0],m).slice(0,3),cu=SLMath.projected(center,vp);
    const quadLayout=[['a_pos',2,0]],panelLayout=[['a_pos',3,0],['a_uv',2,3]];
    gl.viewport(0,0,w,h);gl.disable(gl.CULL_FACE);gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);gl.depthMask(true);gl.bindFramebuffer(gl.FRAMEBUFFER,this.frame);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    let p=this.bg;this.use(p,this.quad,2,quadLayout);this.tex(p,0,'u_stage',s.view.phone?this.portraitTex:this.stageTex);
    gl.uniform4fv(p.u.u_rect,s.view.rect);gl.drawArrays(gl.TRIANGLES,0,3);
    gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);
    p=this.solid;this.use(p,this.geometry,10,[['a_pos',3,0],['a_normal',3,3],['a_color',3,6],['a_kind',1,9]]);
    gl.uniformMatrix4fv(p.u.u_vp,false,vp);gl.uniformMatrix4fv(p.u.u_model,false,m);gl.uniform3fv(p.u.u_eye,c.eye);this.tex(p,1,'u_env',this.envTex);this.tex(p,2,'u_base',this.baseTex);
    gl.uniform1f(p.u.u_aspect,c.aspect);gl.uniform1f(p.u.u_yaw,s.yaw);
    gl.drawArrays(gl.TRIANGLES,0,this.solidCount);
    this.use(p,this.postBuffer,10,[['a_pos',3,0],['a_normal',3,3],['a_color',3,6],['a_kind',1,9]]);
    gl.drawArrays(gl.TRIANGLES,0,this.postCount);
    p=this.conifers;this.use(p,this.treeBuffer,7,[['a_anchor',3,0],['a_offset',2,3],['a_uv',2,5]]);
    gl.uniformMatrix4fv(p.u.u_vp,false,vp);gl.uniformMatrix4fv(p.u.u_model,false,m);gl.uniform3fv(p.u.u_side,c.right);this.tex(p,0,'u_objects',this.objectsTex);
    gl.drawArrays(gl.TRIANGLES,0,this.treeCount);
    const village=SLVillage(s);
    gl.bindBuffer(gl.ARRAY_BUFFER,this.villageBuf);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(village.flatMap(sp=>SLCard(sp,s.yaw))),gl.DYNAMIC_DRAW);
    this.use(p,this.villageBuf,7,[['a_anchor',3,0],['a_offset',2,3],['a_uv',2,5]]);
    for(let i=0;i<village.length;i++){this.tex(p,0,'u_objects',this.villageTex[village[i].art]);gl.drawArrays(gl.TRIANGLES,i*6,6);}
    p=this.print;
    for(const [buf,count,texture,brightness] of [[this.filmBuf,this.filmCount,this.photoTex,1.0],[this.brassBuf,this.brassCount,this.brassTex,.96]]){
      this.use(p,buf,5,panelLayout);gl.uniformMatrix4fv(p.u.u_model,false,buf===this.filmBuf?SLMath.filmModel(m,s.flip):m);gl.uniformMatrix4fv(p.u.u_vp,false,vp);gl.uniform1f(p.u.u_brightness,brightness);
      this.tex(p,0,'u_print',texture);gl.drawArrays(gl.TRIANGLES,0,count);
    }
    p=this.flakes;
    gl.bindBuffer(gl.ARRAY_BUFFER,this.snowBuffer);
    gl.bufferData(gl.ARRAY_BUFFER,s.snow.particles,gl.DYNAMIC_DRAW);
    this.use(p,this.snowBuffer,4,[['a_particle',4,0]]);
    gl.uniformMatrix4fv(p.u.u_model,false,SLMath.model({...s,yaw:0}));gl.uniformMatrix4fv(p.u.u_vp,false,vp);
    gl.uniform1f(p.u.u_time,s.time);gl.uniform1f(p.u.u_pixel,Math.min(w,h)/425);
    gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);
    gl.drawArrays(gl.POINTS,0,s.snow.count);gl.depthMask(true);gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.disable(gl.DEPTH_TEST);
    p=this.glass;this.use(p,this.quad,2,quadLayout);gl.uniform2f(p.u.u_view,s.view.lookX,s.view.lookY);this.tex(p,0,'u_scene',this.color);this.tex(p,1,'u_env',this.envTex);
    gl.uniform3fv(p.u.u_eye,c.eye);gl.uniform3fv(p.u.u_front,c.front);gl.uniform3fv(p.u.u_side,c.right);gl.uniform3fv(p.u.u_up,c.up);
    gl.uniform3fv(p.u.u_center,center);gl.uniform3f(p.u.u_axis,m[4],m[5],m[6]);gl.uniform2f(p.u.u_centerUV,cu[0],cu[1]);gl.uniform1f(p.u.u_tan,c.tan);gl.uniform1f(p.u.u_aspect,c.aspect);
    gl.drawArrays(gl.TRIANGLES,0,3);
  }
}
// The software path composites photographed materials from the same camera with the live,
// perspective-projected film, engraved plate, orbiting miniatures and depth-sorted snow.
class SLPaperGlass {
  constructor(canvas,assets){
    this.c=canvas.getContext('2d');this.a=assets;
    this.props=[
      [-.81,-.31,1.00,.69,0],[.79,-.42,.85,.69,0],[-.67,-.62,.65,.69,0],
      [-.93,.13,.55,.69,0],[.89,.15,.47,.69,0],[-.76,.47,.68,.30,1],
      [.13,.30,.142,1.15,2],[-.15,.42,.115,1.10,3],[-.52,.44,.114,1.10,2]
    ];
  }
  setPhoto(i){this.film=SLFilmTexture(i);this.size=SLPhotoSize(i);}
  setName(name){this.plaque=SLPlaque(name);}
  render(w,h,s){
    const filmAngle=s.yaw+(s.flip||0);
    const {projected,model,product}=SLMath,c=this.c,cam=SLMath.camera(w/h),m=product(cam.vp,model(s));
    const p=(x,y,z)=>{const a=projected([x,y,z],m);return [w*a[0],h*(1-a[1]),a[2]];};
    const float=(x,y,z)=>{const a=projected([x,y,z],cam.vp);return [w*a[0],h*(1-a[1])];};
    const size=Math.min(w,h),squareX=(w-size)/2,squareY=(h-size)/2;
    c.clearRect(0,0,w,h);
    const baseOrigin=float(0,0,0),foot=p(0,.04,0),center=p(0,2.10,0),r=size*.363;
    if(s.poster){
      c.imageSmoothingQuality='high';
      const photo=this.a.stage;
      const ph=photo.naturalHeight||photo.height,cropWidth=ph*w/h;
      if(!s.cutout)c.drawImage(photo,0,0,cropWidth,ph,0,0,w,h);
      c.save();c.translate(foot[0],foot[1]+size*.006);c.scale(1,.17);
      const shadow=c.createRadialGradient(0,0,0,0,0,r*1.15);
      shadow.addColorStop(0,'#150706f5');shadow.addColorStop(.62,'#100606ab');shadow.addColorStop(1,'#0c0e0c00');
      c.fillStyle=shadow;c.fillRect(-r*1.2,-r*1.2,r*2.4,r*2.4);c.restore();
    }else{
      // The software renderer uses a slightly magnified view through the curved glass.
      const [left,bottom,rw,rh]=s.view.rect,photo=s.view.image;
      c.save();c.beginPath();c.arc(center[0],center[1],r*.989,0,Math.PI*2);c.clip();
      c.translate(center[0],center[1]);c.scale(1.09,1.09);c.translate(-center[0],-center[1]);
      c.drawImage(photo,-left*w/rw,-(1-bottom-rh)*h/rh,w/rw,h/rh);
      c.fillStyle='rgba(10,29,52,.09)';c.fillRect(0,0,w,h);c.restore();
    }
    // Roll and lift are centred at the foot, matching the 3D model matrix.
    function studioLayer(img){
      c.save();c.translate(baseOrigin[0],baseOrigin[1]-(s.lift||0)*size*.216);
      c.rotate(-s.wobble);c.translate(-baseOrigin[0],-baseOrigin[1]);
      c.drawImage(img,squareX,squareY,size,size);c.restore();
    }
    studioLayer(this.a.base);
    const rail=(off,width,paint)=>{
      c.beginPath();for(let j=0;j<=100;j++){const t=j*Math.PI/50,q=p((.80+off)*Math.sin(t),SLRailY,(.71+off)*Math.cos(t));if(j)c.lineTo(q[0],q[1]);else c.moveTo(q[0],q[1]);}
      c.strokeStyle=paint;c.lineWidth=width;c.stroke();
    };
    for(let j=0;j<32;j++){const t=j*Math.PI/16,A=p(.745*Math.sin(t),SLRailY-.006,.655*Math.cos(t)),B=p(.855*Math.sin(t),SLRailY-.006,.765*Math.cos(t));
      c.beginPath();c.moveTo(A[0],A[1]);c.lineTo(B[0],B[1]);c.lineWidth=size*.0031;c.strokeStyle='#6d6151';c.stroke();}
    rail(-.035,size*.0029,'#786a58');rail(.035,size*.0033,'#8b7b62');rail(.038,size*.001,'#d9bd88');
    const drawStrip=(img,a,b,d,i,n)=>{
      const du=img.width/n;const source=img===this.film && Math.cos(filmAngle)<0?n-i-1:i;
      const dx=b[0]-a[0],dy=b[1]-a[1],ex=d[0]-a[0],ey=d[1]-a[1];
      if(Math.abs(dx*ey-dy*ex)<.012)return;
      c.save();c.transform(dx,dy,ex,ey,a[0],a[1]);
      if(img===this.film && Math.cos(filmAngle)<0){c.translate(1,0);c.scale(-1,1);}
      const overlap=n===1?0:Math.min(.18,.85/Math.max(1,Math.hypot(dx,dy)));
      c.drawImage(img,source*du,0,Math.min(du*(1+overlap),img.width-source*du),img.height,0,0,1+overlap,1);c.restore();
    };
    const plaqueTurns=26;
    for(let i=0;i<plaqueTurns;i++){
      const q=-.433+.866*i/plaqueTurns,angle=q+s.yaw;
      if(Math.cos(angle)<.15)continue;
      const curve=(phase,y,rad)=>p(Math.sin(phase)*rad,y,Math.cos(phase)*rad);
      const a=curve(q,.63,1.003),b=curve(q+.866/plaqueTurns,.63,1.003),d=curve(q,.41,.988);
      drawStrip(this.plaque,a,b,d,i,plaqueTurns);
    }
    // Water magnification grows gently towards the dome silhouette.
    const lens=(x,y,z)=>{
      const q=p(x,y,z),dx=q[0]-center[0],dy=q[1]-center[1];
      const k=1.015+.047*Math.min(1,(dx*dx+dy*dy)/(r*r));
      return [center[0]+dx*k,center[1]+dy*k,q[2]];
    };
    const filmDepth=lens(0,2.14,.10)[2],objects=this.props.map(t=>{
      const [x,z,ht,ratio,art]=t,base=lens(x,1.08,z),tip=lens(x,1.08+ht,z);
      return {art,base,tip,ratio,depth:p(x,1.08+ht*.5,z)[2]};
    });
    for(const sp of SLVillage(s)){
      const base=lens(sp.x,sp.y,sp.z),tip=lens(sp.x,sp.y+sp.h,sp.z);
      objects.push({art:sp.art,base,tip,ratio:sp.w/sp.h,depth:p(sp.x,sp.y+sp.h*.38,sp.z)[2],pivot:sp.pivot,frame:SLFrame(sp.heading+s.yaw)});
    }
    objects.sort((a,b)=>b.depth-a.depth);
    for(const o of objects){
      const k=Math.hypot(o.base[0]-o.tip[0],o.base[1]-o.tip[1])*o.ratio*.43;
      c.save();c.translate(o.base[0]+k*.10,o.base[1]);c.scale(1,.19);
      const sh=c.createRadialGradient(0,0,0,0,0,Math.max(1,k));sh.addColorStop(0,'#302b2782');sh.addColorStop(1,'#24282600');c.fillStyle=sh;c.fillRect(-k,-k,2*k,2*k);c.restore();
    }
    const prop=(obj)=>{
      const {tip,base,art,ratio}=obj,height=Math.hypot(tip[0]-base[0],tip[1]-base[1]);
      const sw=this.a.objects.width/4,sh=this.a.objects.height,ww=height*ratio;
      c.save();c.translate(base[0],base[1]);c.rotate(Math.atan2(tip[0]-base[0],base[1]-tip[1]));
      if(typeof art==='string'){
        const atlas=this.a[art],cw=atlas.width/4,ch=atlas.height/3,idx=obj.frame;
        c.drawImage(atlas,cw*(idx%4),ch*Math.floor(idx/4),cw,ch,-ww/2,-height*obj.pivot,ww,height);
      }else c.drawImage(this.a.objects,sw*art,0,sw,sh,-ww/2,-height,ww,height);
      if(art===1){
        const y=-height*.76,rad=height*.24,glow=c.createRadialGradient(0,y,.5,0,y,rad);
        glow.addColorStop(0,'#ffdf9272');glow.addColorStop(1,'#efc66800');c.fillStyle=glow;c.fillRect(-rad,y-rad,2*rad,2*rad);
      }
      c.restore();
    };
    const snow=[[],[]],positions=s.snow.particles;
    const currents=product(cam.vp,model({...s,yaw:0}));
    for(let i=0;i<positions.length;i+=4){
      const y=positions[i+1]+2.1;
      if(y<1.138)continue;
      const q=projected([positions[i],y,positions[i+2]],currents);
      const dx=w*q[0]-center[0],dy=h*(1-q[1])-center[1];
      const k=1.015+.038*Math.min(1,(dx*dx+dy*dy)/(r*r));
      snow[q[2]<filmDepth?1:0].push([center[0]+dx*k,center[1]+dy*k,positions[i+3],y]);
    }
    const flurry=batch=>{
      c.save();c.beginPath();c.arc(center[0],center[1],r*.998,0,2*Math.PI);c.clip();
      for(const [x,y,seed,level] of batch){
        const flash=.5+.5*Math.sin(s.time*3+seed*148);
        c.globalAlpha=(.37+.36*seed+.17*flash)*Math.min(1,(level-1.13)*9);
        const crystal=seed>=.987;
        c.fillStyle=seed>.956 && !crystal?'#ffdb8e':seed>.58?'#fffefa':'#d4e2f2';
        const radius=Math.max(.64,r*(.0028+.0038*seed*seed+(seed>.97 ? .0026 : 0)));
        c.beginPath();c.arc(x,y,radius,0,Math.PI*2);c.fill();
        if(crystal){
          c.save();c.translate(x,y);c.rotate(s.time*(seed-.96)*23+seed*2073);
          c.globalAlpha*=.86;
          const thickness=Math.max(.8,radius*.44);
          for(let j=0;j<3;j++){
            c.rotate(Math.PI/3);
            c.fillRect(-radius*2.37,-thickness*.5,radius*4.74,thickness);
          }
          c.restore();
        }else if(seed>.977 && flash>.72){
          c.globalAlpha*=.76;
          c.fillRect(x-radius*1.95,y-.47,radius*3.9,.94);c.fillRect(x-.47,y-radius*1.95,.94,radius*3.9);
        }
      }
      c.restore();
    };
    for(const o of objects)if(o.depth>=filmDepth)prop(o);flurry(snow[0]);
    const sz=this.size;
    for(const xx of [-1,1]){
      const x=xx*Math.min(sz.w*.26,.37),bot=p(x,1.09,.117),top=p(x,2.14-sz.h/2+.012,.117);
      c.beginPath();c.moveTo(bot[0],bot[1]);c.lineTo(top[0],top[1]);c.lineWidth=Math.max(1,size*.010);c.strokeStyle='#64533a';c.stroke();
      c.beginPath();c.moveTo(bot[0]-size*.002,bot[1]);c.lineTo(top[0]-size*.002,top[1]);c.lineWidth=Math.max(.7,size*.0038);c.strokeStyle='#d4ba85';c.stroke();
    }
    const oblique=Math.abs(Math.sin(filmAngle));const seg=oblique<.21?1:Math.round(12+16*oblique),reverse=Math.cos(filmAngle)<0,front=reverse?.073:.125;
    const slice=(x,y,z)=>{
      const t=z-y*.084-.1,a=s.flip||0;
      return lens(x*Math.cos(a)+t*Math.sin(a),2.14+y,.1+t*Math.cos(a)-x*Math.sin(a));
    };
    const corners=[slice(-sz.w/2,sz.h/2,front),slice(sz.w/2,sz.h/2,front),slice(sz.w/2,-sz.h/2,front),slice(-sz.w/2,-sz.h/2,front)];
    const back=[slice(-sz.w/2,sz.h/2,reverse?.125:.073),slice(sz.w/2,sz.h/2,reverse?.125:.073),slice(sz.w/2,-sz.h/2,reverse?.125:.073),slice(-sz.w/2,-sz.h/2,reverse?.125:.073)];
    const face=(points,paint)=>{c.fillStyle=paint;c.beginPath();points.forEach((q,i)=>i?c.lineTo(q[0],q[1]):c.moveTo(q[0],q[1]));c.closePath();c.fill();};
    for(let k=0;k<4;k++){const j=(k+1)%4;face([corners[k],corners[j],back[j],back[k]],k===0?'#b59a69':'#665238');}
    for(let i=0;i<seg;i++){
      const x=(i/seg-.5)*sz.w,nx=((i+1)/seg-.5)*sz.w;
      const a=slice(x,sz.h/2,front),b=slice(nx,sz.h/2,front),d=slice(x,-sz.h/2,front);
      drawStrip(this.film,a,b,d,i,seg);
    }
    for(const o of objects)if(o.depth<filmDepth)prop(o);flurry(snow[1]);
    if(this.a.glass)studioLayer(this.a.glass);
    if(s.view){
      c.save();c.translate(center[0],center[1]);c.scale(r,r);
      c.beginPath();c.arc(0,0,.99,0,Math.PI*2);c.clip();
      for(let j=0;j<7;j++){
        const x=.7+.14*Math.sin(j*4)-s.view.lookX*.073,y=-.61+j*.13+s.view.lookY*.072;
        const glow=c.createRadialGradient(x,y,0,x,y,.012+j*.001);
        glow.addColorStop(0,'#ffe6bc9f');glow.addColorStop(.41,'#ffcb716b');glow.addColorStop(1,'#f8b44e00');
        c.fillStyle=glow;c.fillRect(x-.02,y-.02,.04,.04);
      }
      c.restore();
    }
  }
}
