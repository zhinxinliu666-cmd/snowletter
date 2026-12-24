function SLDrawQR(canvas,text,cell,fit=0){
  const qr=SLQR(text),n=qr.getModuleCount(),margin=4;
  if(fit)cell=Math.max(1,Math.floor(fit/(n+2*margin)));
  canvas.width=canvas.height=(n+2*margin)*cell;
  const ctx=canvas.getContext('2d');ctx.fillStyle='#ffffff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.fillStyle='#0b2226';
  for(let row=0;row<n;row++)for(let col=0;col<n;col++)if(qr.isDark(row,col))ctx.fillRect((col+margin)*cell,(row+margin)*cell,cell,cell);
}
// Lay out in design coordinates, stamp each QR at integer output pixels.
function SLStampQR(c,url,scale,x,y,fit){
  const qr=document.createElement('canvas');
  c.save();
  try{
    SLDrawQR(qr,url,1,2*Math.floor(fit*scale/2));
    c.setTransform(1,0,0,1,0,0);c.imageSmoothingEnabled=false;
    c.drawImage(qr,Math.round(x*scale-qr.width/2),Math.round(y*scale-qr.height/2));
  }finally{c.restore();qr.width=qr.height=0;}
}
function SLPostcards(gift,url,scene,scale=1.5){
  const serif='"Postal Song","Songti SC","Noto Serif CJK SC",serif',sans='-apple-system,"PingFang SC",sans-serif';
  const probe=document.createElement('canvas').getContext('2d'),bodyFont='34px '+serif;probe.font=bodyFont;
  const lines=[];const segments=typeof Intl.Segmenter==='function'?new Intl.Segmenter(undefined,{granularity:'grapheme'}):null;
  for(const part of gift.letter.replace(/\r\n?/g,'\n').replace(/\n{4,}/g,'\n\n\n').split('\n')){
    let line='',width=0;const characters=segments?Array.from(segments.segment(part),s=>s.segment):Array.from(part);
    for(const ch of characters){
      const cw=probe.measureText(ch).width;
      if(line && width+cw>908){
        // Prefer a space between words. Long tokens still break at graphemes.
        const split=ch===' '?0:line.lastIndexOf(' ')+1;
        lines.push(split?line.slice(0,split):line);
        line=split?line.slice(split):'';
        width=line?probe.measureText(line).width:0;
        if(width+cw>908){lines.push(line);line='';width=0;}
      }
      line+=ch;width+=cw;
    }
    lines.push(line);
  }
  const pages=[lines.splice(0,6)];while(lines.length)pages.push(lines.splice(0,18));
  probe.canvas.width=probe.canvas.height=0;
  const make=(index)=>{
    const out=document.createElement('canvas');out.width=1080*scale;out.height=1440*scale;
    const c=out.getContext('2d',{alpha:false});c.scale(scale,scale);c.imageSmoothingQuality='high';
    c.fillStyle='#f8f3e7';c.fillRect(0,0,1080,1440);
    c.fillStyle='#193b39';c.fillRect(0,0,1080,130);c.font='italic 73px "Postal Italic",Georgia,serif';c.fillStyle='#f7ecd3';c.fillText('Snowletter',66,91);
    c.fillStyle='#decaa1';c.font='27px '+serif;c.textAlign='right';c.fillText('冬日邮局',1010,84);c.textAlign='left';
    let y=245;
    if(index===0){
      c.fillStyle='#183533';c.fillRect(57,171,966,674);c.drawImage(scene,62,176,956,664);y=921;
    }
    c.font='46px '+serif;c.fillStyle='#304139';c.fillText(index===0?(gift.to||'亲爱的你'):'雪中来信 · 续',76,y,923);
    c.fillStyle='#393a30';c.font=bodyFont;y+=66;
    for(const line of pages[index]){c.fillText(line,78,y);y+=49;}
    c.strokeStyle='#bead8b';c.lineWidth=2;c.beginPath();c.moveTo(76,1287);c.lineTo(1004,1287);c.stroke();
    if(url){SLStampQR(c,url,scale,144,1356,144);c.fillStyle='#506257';c.font='25px '+sans;c.fillText('扫码转动水晶球',233,1375);}
    c.textAlign='right';c.fillStyle='#7c4639';c.font='32px '+serif;
    if(index===pages.length-1)c.fillText(gift.from?'—— '+gift.from:'圣诞快乐',1002,1366,545);
    if(pages.length>1){c.font='22px '+sans;c.fillText((index+1)+' / '+pages.length,1002,1404);}c.textAlign='left';
    return out;
  };
  return {count:pages.length,page:make};
}

function SLFitsNote(gift){
  return !/[\r\n]/.test(gift.letter) && Array.from(gift.letter).length<=16 &&
    Array.from(gift.to||'').length<=12 && Array.from(gift.from||'').length<=12;
}
// The QR invitation keeps the words sealed. Without a URL print the note in full.
// Only the destination URL is encoded. Never shrink or decorate individual QR modules.
function SLInvitation(gift,url,globe,room,scale=1.5){
  const tall=url.length>340,height=tall?2134:1600;
  const card=document.createElement('canvas');card.width=1200*scale;card.height=height*scale;
  const c=card.getContext('2d',{alpha:false});c.scale(scale,scale);
  const serif='"Postal Song","Songti SC","Noto Serif CJK SC",serif';
  const script='"Postal Italic",Georgia,serif';
  const sans='-apple-system,"PingFang SC","Microsoft YaHei",sans-serif';
  const rng=SLRandom(241225);
  const line=(x,y,x2,y2,col,w=2)=>{
    c.strokeStyle=col;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(x2,y2);c.stroke();
  };
  const star=(x,y,r,col)=>{
    c.save();c.translate(x,y);c.fillStyle=col;c.beginPath();
    c.moveTo(0,-r);c.quadraticCurveTo(.12*r,-.12*r,r,0);c.quadraticCurveTo(.12*r,.12*r,0,r);
    c.quadraticCurveTo(-.12*r,.12*r,-r,0);c.quadraticCurveTo(-.12*r,-.12*r,0,-r);
    c.closePath();c.fill();c.restore();
  };
  const border=(x,y,w,h,color,weight)=>{
    c.strokeStyle=color;c.lineWidth=weight;c.strokeRect(x,y,w,h);
  };
  const text=(str,x,y,limit,font,color,align='left')=>{
    c.font=font;c.fillStyle=color;c.textAlign=align;c.fillText(str,x,y,limit);
  };
  // Keep unbroken names and emoji readable in narrow recipient and sender lines.
  function fit(str,limit,size,family){
    c.font=size+'px '+family;
    const width=c.measureText(str).width;
    if(width<=limit)return [str,size];
    const scaled=Math.max(36,Math.floor(size*limit/width));
    c.font=scaled+'px '+family;
    if(c.measureText(str).width<=limit)return [str,scaled];
    const parts=typeof Intl.Segmenter==='function'?Array.from(new Intl.Segmenter(undefined,{granularity:'grapheme'}).segment(str),s=>s.segment):Array.from(str);
    while(parts.length && c.measureText(parts.join('')+'…').width>limit)parts.pop();
    return [parts.join('')+'…',scaled];
  }
  c.imageSmoothingQuality='high';
  c.save();
  c.beginPath();c.rect(0,0,1200,1130);c.clip();
  c.drawImage(room,0,-52,1200,1200*room.naturalHeight/room.naturalWidth);
  const shade=c.createLinearGradient(0,0,0,495);
  shade.addColorStop(0,'#041326b8');shade.addColorStop(.5,'#05162e3a');shade.addColorStop(1,'#02132a00');
  c.fillStyle=shade;c.fillRect(0,0,1200,495);
  for(let i=0;i<270;i++){
    const x=rng()*1200,y=rng()*881;
    c.fillStyle='rgba(255,248,227,'+(.18+rng()*.56)+')';c.beginPath();
    c.arc(x,y,.68+rng()**3*4,0,Math.PI*2);c.fill();
  }
  c.drawImage(globe,100,128,1000,1000);
  c.shadowColor='#041127';c.shadowBlur=15*scale;c.shadowOffsetY=3*scale;
  text('Merry Christmas',600,133,888,'italic 114px '+script,'#ffebbf','center');
  c.shadowBlur=0;c.shadowOffsetY=0;
  for(const sign of [-1,1]){
    star(600+sign*455,98,16,'#f8dda0');star(600+sign*422,79,6,'#fff3d9');
  }
  c.restore();

  const paper=c.createLinearGradient(75,1100,1065,1660);
  paper.addColorStop(0,'#fff9e9');paper.addColorStop(.7,'#f6ecda');paper.addColorStop(1,'#f1e2c9');
  c.fillStyle=paper;c.fillRect(0,1108,1200,height-1108);
  for(let i=0;i<14500;i++){
    c.fillStyle=i%2?'#6e571710':'#ffffff42';
    c.fillRect(Math.floor(rng()*1200),1108+Math.floor(rng()*(height-1108)),1+rng()*2,1+rng());
  }
  border(24,24,1152,height-48,'#dabc80b8',2);
  border(31,31,1138,height-62,'#dabc8060',1);
  line(0,1108,1200,1108,'#d0a968',5);
  const gold='#aa8149',wine='#883d32',green='#183738';
  if(!url){
    const name=gift.to||'亲爱的你',sign=gift.from;
    c.font='50px '+serif;
    const half=Math.min(340,c.measureText(name).width/2);
    for(const dir of [-1,1]){
      star(600+dir*(half+46),1200,10,gold);
      line(600+dir*(half+71),1200,600+dir*(half+155),1200,'#b69868',1.5);
    }
    text(name,600,1218,680,'50px '+serif,wine,'center');
    c.font='88px '+serif;
    const size=Math.max(40,Math.min(88,Math.floor(88*990/Math.max(1,c.measureText(gift.letter).width))));
    const hang=/[，。！？]$/.test(gift.letter)?size*.24:0;
    text(gift.letter,600+hang,1347+size*.34,1010,size+'px '+serif,green,'center');
    line(96,1447,1104,1447,'#b69868',1.5);
    text('Snowletter',94,1522,295,'italic 60px '+script,wine);
    if(sign){
      const font=/^[a-z .'-]+$/i.test(sign)?'italic 58px '+script:'44px '+serif;
      text('—  '+sign,1104,1522,653,font,green,'right');
    }else star(1096,1504,13,gold);
    return card;
  }
  if(tall){
    const [name,size]=fit(gift.to||'亲爱的你',550,56,serif);
    const [from,fsize]=fit(gift.from||'冬日邮局',382,41,serif);
    text(name,80,1201,550,size+'px '+serif,green);
    text('—  '+from,1120,1201,440,fsize+'px '+serif,wine,'right');
    c.fillStyle='white';c.fillRect(198,1234,804,804);
    border(195,1231,810,810,'#ad8645',2);
    SLStampQR(c,url,scale,600,1636,800);
    text('长按识别，拆开这封信。',600,2088,830,'36px '+serif,green,'center');
    star(355,2074,10,gold);star(845,2074,10,gold);
    return card;
  }
  const [to,toSize]=fit(gift.to||'亲爱的你',615,76,serif);
  const [from,fromSize]=fit(gift.from||'冬日邮局',480,38,serif);
  text('Snowletter',78,1220,284,'italic 62px '+script,wine);
  line(357,1201,650,1201,'#b69868',1.6);star(670,1201,10,gold);
  text(to,76,1330,623,toSize+'px '+serif,green);
  text('长按识别或扫码，拆开这封信。',80,1409,590,'40px '+serif,green);
  text('寄信人',80,1510,132,'35px '+sans,wine);
  line(215,1480,215,1517,'#b79b71',2);
  text(from,242,1510,469,fromSize+'px '+serif,wine);

  c.fillStyle='white';c.fillRect(694,1117,450,450);
  border(692,1115,454,454,'#ad8645',2);
  SLStampQR(c,url,scale,919,1342,450);
  return card;
}
