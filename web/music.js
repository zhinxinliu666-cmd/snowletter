'use strict';
// Original 6/8 carol in D. Each row holds a bass, three harmony notes and
// six eighth-note slots for the music box. Rests let the upper bells ring.
class SLMusic {
  constructor(context){
    this.context=context;
    this.button=document.getElementById('music');
    this.quiet=false;this.started=false;this.beat=0;
    try{this.quiet=localStorage.getItem('snowletter-music')==='off';}catch{}
    this.button.addEventListener('click',()=>{
      this.quiet=!!this.bus;
      if(this.quiet)this.stop();else this.wake();
      try{localStorage.setItem('snowletter-music',this.quiet?'off':'on');}catch{}
    });
    const restore=()=>{if(this.started&&!document.hidden)this.wake();};
    document.addEventListener('visibilitychange',()=>document.hidden?this.stop():restore());
    window.addEventListener('pagehide',()=>this.stop());
    window.addEventListener('pageshow',restore);
    for(const id of ['show-example','preview','use-sample','zoom']){
      document.getElementById(id).addEventListener('click',()=>this.wake());
    }
    document.querySelector('.gesture-area').addEventListener('pointerup',()=>this.wake());
    this.paint();
  }
  paint(){
    this.button.setAttribute('aria-pressed',String(!!this.bus));
    this.button.title=this.bus?'暂停背景音乐':'播放背景音乐';
  }
  wake(){
    if(this.quiet||document.hidden)return;
    try{
      const ctx=this.context();
      if(this.bus)return;
      this.started=true;
      this.ctx=ctx;
      this.bus=ctx.createGain();this.bus.gain.value=0;this.bus.connect(ctx.destination);
      this.bus.gain.setTargetAtTime(1,ctx.currentTime,.32);
      this.next=ctx.currentTime+.04;
      this.tick();this.paint();
    }catch{this.stop();}
  }
  stop(){
    clearTimeout(this.timer);
    const old=this.bus;
    this.bus=null;this.paint();
    if(old){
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
    const step=60/74/3;
    while(this.next<ctx.currentTime+.42){
      const score=SLMusic.score,bar=Math.floor(this.beat/6),slot=this.beat%6;
      const [bass,a,b,c,...tune]=score[bar],t=this.next;
      if(slot===0){
        this.tone(bass,t,.032,1.88,.085);
        this.tone(bass+12,t+.016,.011,1.30,.13);
        this.tone(a,t,.013,2.1,.25);
        this.tone(c,t+.055,.012,1.98,.28);
      }
      if(slot===1||slot===4)this.tone(b,t,.012,.99,.035);
      if(slot===3)this.tone(c,t,.012,1.05,.055);
      const n=tune[slot];
      if(n){
        this.tone(n,t,slot%3?.023:.032,1.48,.012);
        this.tone(n,t,.005,.56,.007,2.006);
        this.tone(n,t,.0017,.20,.006,4.09);
      }
      // Answer the melody with a pair of distant sleigh bells.
      if(bar%4===3 && (slot===3||slot===5)){
        for(const ratio of [1,1.46,1.98])this.tone(slot===3?86:81,t,.0025,.5,.006,ratio);
      }
      this.beat=(this.beat+1)%(score.length*6);this.next+=step;
    }
    this.timer=setTimeout(()=>this.tick(),130);
  }
  tone(n,t,level,tail,attack,ratio=1){
    const ctx=this.ctx,osc=ctx.createOscillator(),env=ctx.createGain();
    osc.frequency.value=440*2**((n-69)/12)*ratio;
    env.gain.setValueAtTime(0,t);
    env.gain.linearRampToValueAtTime(level,t+attack);
    env.gain.exponentialRampToValueAtTime(.00001,t+tail);
    osc.connect(env);env.connect(this.bus);osc.start(t);osc.stop(t+tail+.01);
  }
}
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
