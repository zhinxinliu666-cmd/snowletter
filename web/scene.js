// Render the decorative example from the public scenery. Only a visitor-selected
// photo can replace it. No external requests or reference to a personal card.
async function SLWinterPrint(){
  const paper=document.createElement('canvas');
  paper.width=1080;paper.height=810;
  const pen=paper.getContext('2d',{alpha:false});
  const random=SLRandom(22512);
  const dot=(x,y,r,c)=>{
    pen.fillStyle=c;pen.beginPath();pen.arc(x,y,r,0,Math.PI*2);pen.fill();
  };
  const glow=(x,y,r,color)=>{
    const gradient=pen.createRadialGradient(x,y,0,x,y,r);
    gradient.addColorStop(0,color);gradient.addColorStop(1,'rgba(244,160,76,0)');
    dot(x,y,r,gradient);
  };
  const fade=pen.createLinearGradient(0,0,0,810);
  fade.addColorStop(0,'#0b1835');fade.addColorStop(.68,'#356196');fade.addColorStop(1,'#e5e9ff');
  pen.fillStyle=fade;pen.fillRect(0,0,1080,810);
  const photo=async id=>SLImage(document.getElementById(id+'-data').src).catch(()=>null);
  const [sky,cabin]=await Promise.all([photo('portrait'),photo('chalet')]);
  if(sky)pen.drawImage(sky,0,0,941,706,0,0,1080,810);
  glow(685,154,134,'#fedfb1aa');dot(685,154,45,'#fff9d8');
  for(let i=0;i<220;i++)dot(1080*random(),710*random(),.6+random()*1.8,'#fffaf5c0');
  function hill(base,slope,bright,dark){
    const snow=pen.createLinearGradient(0,base-30,0,820);
    snow.addColorStop(0,bright);snow.addColorStop(1,dark);pen.fillStyle=snow;
    pen.beginPath();pen.moveTo(-5,base);pen.quadraticCurveTo(405,base+slope,1085,base+36);
    pen.lineTo(1085,812);pen.lineTo(-5,812);pen.fill();
  }
  hill(569,67,'#c5d9f0','#41587c');
  function fir(x,y,h,lights){
    pen.save();pen.translate(x,y);pen.scale(h/400,h/400);
    pen.fillStyle='#172136';pen.fillRect(-8,-275,16,275);
    for(let i=10;i>=1;i--){
      const top=-435+i*30,w=16+i*10;
      for(const side of [-1,1]){
        pen.save();pen.scale(side,1);
        pen.beginPath();pen.moveTo(-3,top);pen.quadraticCurveTo(w*.45,top+59,w,top+102);
        for(let j=10;j>=0;j--)pen.lineTo(w*j/11,top+108-10*random()+14*j/11);
        pen.closePath();pen.fillStyle=side===1?'#163042':'#0c1e33';pen.fill();
        pen.beginPath();pen.moveTo(0,top+3);pen.quadraticCurveTo(w*.57,top+64,w,top+101);
        pen.quadraticCurveTo(w*.46,top+100,-3,top+42);pen.fillStyle=side===1?'#afcde5':'#7195be';pen.fill();
        pen.restore();
      }
    }
    if(lights){
      for(let j=0;j<52;j++){
        const t=j/52,px=Math.sin(31*t)*(8+99*t),py=-381+332*t+Math.cos(31*t)*12;
        glow(px,py,23,'#ff9c26');dot(px,py,3.5,'#fff7b9');
      }
      pen.fillStyle='#fff2ac';pen.beginPath();
      for(let k=0;k<10;k++){const a=Math.PI*k/5,r=k%2?10:25;pen.lineTo(Math.sin(a)*r,-403-Math.cos(a)*r);}
      pen.fill();glow(0,-403,70,'#ffcf65bb');
    }
    pen.restore();
  }
  fir(930,603,265);fir(1030,658,360);fir(106,640,262);
  if(cabin)pen.drawImage(cabin,224,0,224,240,413,297,409,438);
  glow(631,604,190,'#ffba542c');
  hill(688,7,'#edf2fb','#889dc0');
  fir(306,744,493,true);
  hill(749,102,'#ccdff3','#8498ba');
  for(let i=0;i<136;i++)dot(1080*random(),810*random(),1+random()**3*6,'#ffffffaa');
  return paper.toDataURL('image/jpeg',.94);
}
