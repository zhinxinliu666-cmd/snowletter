'use strict';
// Original 6/8 carol in D. Each row holds a bass, three harmony notes and
// six eighth-note slots for the music box. Rests let the upper bells ring.
class SLMusic {
  constructor(context){
    this.context=context;
    this.button=document.getElementById('music');
    this.letter=document.getElementById('letter-music');
    this.cue=document.getElementById('listen');
    this.quiet=false;this.started=false;this.beat=0;
    try{this.quiet=localStorage.getItem('snowletter-music')==='off';}catch{}
    const toggle=()=>{
      this.quiet=this.playing;
      this.dismissed=this.quiet;
      if(this.quiet)this.stop();else this.wake(true);
      try{localStorage.setItem('snowletter-music',this.quiet?'off':'on');}catch{}
    };
    this.button.addEventListener('click',toggle);
    this.letter.addEventListener('click',toggle);
    this.cue.addEventListener('click',()=>{
      if(!this.playing)toggle();
    });
    const restore=()=>{if(this.started&&!document.hidden&&!this.away)this.wake();};
    document.addEventListener('visibilitychange',()=>document.hidden?this.stop():restore());
    window.addEventListener('pagehide',()=>{this.away=true;this.stop();});
    window.addEventListener('pageshow',()=>{this.away=false;restore();});
    // A scan opens a fresh webview. The first real tap may precede the
    // renderer, and waiting on a promise would lose that gesture in some apps.
    const unlock=e=>{
      if(!this.gift||this.playing||this.quiet)return;
      if(e.target.closest?.('#music,#letter-music,#listen,#chimes,a,input,textarea'))return;
      this.wake();
    };
    let moved=false;
    document.addEventListener('touchstart',()=>{moved=false;},{passive:true,capture:true});
    document.addEventListener('touchmove',()=>{moved=true;},{passive:true,capture:true});
    document.addEventListener('touchend',e=>{if(!moved)unlock(e);},{passive:true,capture:true});
    document.addEventListener('click',unlock,true);
    document.addEventListener('WeixinJSBridgeReady',()=>{if(this.gift&&!this.playing)this.wake();});
    for(const id of ['show-example','preview','use-sample','zoom']){
      document.getElementById(id).addEventListener('click',()=>this.wake());
    }
    document.querySelector('.gesture-area').addEventListener('pointerup',()=>this.wake());
    this.paint();
  }
  receive(){
    this.gift=true;
    this.paint();
    this.wake();
  }
  get playing(){
    return this.player?!!this.audible:!!this.bus && this.ctx?.state==='running';
  }
  paint(){
    const playing=this.playing;
    this.button.setAttribute('aria-pressed',String(playing));
    this.button.title=playing?'暂停背景音乐':'播放背景音乐';
    this.letter.textContent=playing?'暂停音乐':'播放音乐';
    this.cue.textContent=this.fileError?'请用浏览器打开后重试':this.retry?'轻触重试播放音乐':'轻触播放圣诞音乐';
    this.cue.hidden=!this.gift||playing||!!this.dismissed;
  }
  wake(manual=false){
    if(this.quiet)return;
    this.started=true;
    if(document.hidden||this.away)return;
    try{
      if(this.player||(manual&&this.retry&&typeof Audio!=='undefined')){
        this.playFile();return;
      }
      const ctx=this.context();
      if(this.ctx!==ctx){
        if(this.bus)this.stop();
        this.ctx=ctx;
        ctx.addEventListener('statechange',()=>{if(this.ctx===ctx)this.sync();});
      }
      // A blocked resume can reject or stay pending until the next gesture.
      // Do not wait for it before accepting another tap, or mark it as playing.
      if(ctx.state!=='running'){
        if(manual)this.retry=true;
        const refresh=()=>{if(this.ctx===ctx)this.sync();};
        ctx.resume().then(refresh,refresh);
      }
      this.sync();
    }catch{this.retry=true;this.stop();}
  }
  sync(){
    if(this.player)return;
    const ctx=this.ctx;
    if(this.quiet||document.hidden||this.away||ctx.state!=='running'){
      this.stop();return;
    }
    if(this.bus)return;
    try{
      this.retry=false;
      this.bus=ctx.createGain();this.bus.gain.value=0;this.bus.connect(ctx.destination);
      this.bus.gain.setTargetAtTime(1,ctx.currentTime,.16);
      this.next=ctx.currentTime+.025;
      this.tick();this.paint();
    }catch{this.retry=true;this.stop();}
  }
  stop(){
    if(this.player){this.audible=false;this.player.pause();}
    clearTimeout(this.timer);
    const old=this.bus;
    this.bus=null;this.paint();
    if(old){
      if(this.ctx.state!=='running'){old.disconnect();return;}
      const t=this.ctx.currentTime;
      old.gain.cancelScheduledValues(t);
      old.gain.setTargetAtTime(0,t,.024);
      setTimeout(()=>old.disconnect(),160);
    }
  }
  duck(key){
    if(!this.bus)return;
    const t=this.ctx.currentTime,g=this.bus.gain;
    g.cancelScheduledValues(t);g.setTargetAtTime(.31,t,.028);
    g.setTargetAtTime(1,t+(key==='finale'?2.48:key==='tap'?.29:.79),.30);
  }
  tick(){
    const ctx=this.ctx;
    if(!this.bus)return;
    // Use audio time for rhythm, never replay missed notes after a stalled frame.
    if(this.next<ctx.currentTime)this.next=ctx.currentTime+.02;
    while(this.next<ctx.currentTime+.42){
      SLMusic.notes(this.beat,this.next,this.tone.bind(this));
      this.beat=(this.beat+1)%(SLMusic.score.length*6);this.next+=SLMusic.step;
    }
    this.timer=setTimeout(()=>this.tick(),130);
  }
  static notes(beat,t,tone){
    const bar=Math.floor(beat/6),slot=beat%6;
    const [bass,a,b,c,...tune]=SLMusic.score[bar];
    if(slot===0){
      tone(bass,t,.032,1.88,.085);
      tone(bass+12,t+.016,.011,1.30,.13);
      tone(a,t,.013,2.1,.25);
      tone(c,t+.055,.012,1.98,.28);
    }
    if(slot===1||slot===4)tone(b,t,.012,.99,.035);
    if(slot===3)tone(c,t,.012,1.05,.055);
    const n=tune[slot];
    if(n){
      tone(n,t,slot%3?.023:.032,1.48,.012);
      tone(n,t,.005,.56,.007,2.006);
      tone(n,t,.0017,.20,.006,4.09);
    }
    // Answer the melody with a pair of distant sleigh bells.
    if(bar%4===3 && (slot===3||slot===5)){
      for(const ratio of [1,1.46,1.98])tone(slot===3?86:81,t,.0025,.5,.006,ratio);
    }
  }
  // Some embedded browsers expose Web Audio but cannot resume it even on
  // tap. Only a manual retry uses a regular audio player, with the same score.
  playFile(){
    if(!this.player){
      const player=new Audio();
      player.loop=true;player.setAttribute('playsinline','');
      player.src=URL.createObjectURL(SLMusic.wav());
      this.player=player;
      player.addEventListener('playing',()=>{
        if(this.quiet||this.away||document.hidden){player.pause();return;}
        this.audible=true;this.fileError=false;this.paint();
      });
      const pause=()=>{this.audible=false;this.paint();};
      player.addEventListener('pause',pause);
      player.addEventListener('waiting',pause);
      player.addEventListener('error',()=>{this.fileError=true;pause();});
    }
    if(this.player.paused){
      this.player.play()?.catch(()=>{
        if(this.away||this.quiet||document.hidden)return;
        this.fileError=true;this.paint();
      });
    }
  }
  static wav(){
    // Generate one seamless mono loop locally, without adding an audio download.
    const rate=22050,beats=this.score.length*6,size=Math.round(beats*this.step*rate);
    const mix=new Float32Array(size);
    const note=(n,t,level,tail,attack,ratio=1)=>{
      const begin=Math.round(t*rate),end=Math.round(tail*rate),up=Math.round(attack*rate);
      const phase=2*Math.PI*440*2**((n-69)/12)*ratio/rate;
      const decay=(.00001/level)**(1/(end-up));
      // Rotate a unit vector instead of calling sin for each PCM sample.
      const sin=Math.sin(phase),cos=Math.cos(phase);
      let amp=level,x=1,y=0;
      for(let i=0;i<end;i++){
        const volume=i<up?level*i/up:(amp*=decay);
        mix[(begin+i)%size]+=volume*y;
        const next=cos*x-sin*y;y=sin*x+cos*y;x=next;
      }
    };
    for(let i=0;i<beats;i++)this.notes(i,i*this.step,note);
    const bytes=new ArrayBuffer(44+2*size),view=new DataView(bytes);
    const tag=(at,str)=>{for(let i=0;i<str.length;i++)view.setUint8(at+i,str.charCodeAt(i));};
    tag(0,'RIFF');tag(8,'WAVEfmt ');tag(36,'data');
    for(const [k,v] of [[4,36+2*size],[16,16],[24,rate],[28,2*rate],[40,2*size]])view.setUint32(k,v,true);
    for(const [k,v] of [[20,1],[22,1],[32,2],[34,16]])view.setUint16(k,v,true);
    for(let i=0;i<size;i++){
      const v=mix[i]*52000;
      view.setInt16(44+2*i,v>32767?32767:v< -32767?-32767:v,true);
    }
    return new Blob([bytes],{type:'audio/wav'});
  }
  tone(n,t,level,tail,attack,ratio=1){
    const ctx=this.ctx,osc=ctx.createOscillator(),env=ctx.createGain();
    osc.frequency.value=440*2**((n-69)/12)*ratio;
    env.gain.setValueAtTime(0,t);
    env.gain.linearRampToValueAtTime(level*1.58,t+attack);
    env.gain.exponentialRampToValueAtTime(.00001,t+tail);
    osc.connect(env);env.connect(this.bus);osc.start(t);osc.stop(t+tail+.01);
  }
}
SLMusic.step=60/74/3;
SLMusic.score=[
  [38,54,57,64,  74,0,76,78,0,81],
  [37,52,57,61,  76,0,0,73,0,69],
  [35,50,54,61,  71,0,73,74,0,78],
  [31,50,54,59,  76,0,74,0,0,0],
  [40,55,59,62,  79,0,78,76,0,71],
  [42,54,57,62,  74,0,69,66,0,0],
  [43,55,59,62,  67,0,71,74,0,76],
  [33,52,55,61,  73,0,69,0,0,0],
  [38,54,57,64,  78,0,81,86,0,0],
  [36,54,57,62,  81,0,78,76,0,74],
  [35,50,55,59,  79,0,0,78,0,74],
  [34,50,55,58,  76,0,74,0,0,0],
  [33,54,57,62,  69,0,74,78,0,81],
  [40,52,55,62,  79,0,76,71,0,74],
  [33,52,55,61,  76,0,74,73,0,69],
  [38,54,57,64,  74,0,0,0,0,0]
];
