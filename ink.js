'use strict';
// All coordinates are in game units. Cached, high-resolution paper surfaces are
// reused as the two moving pieces of each swipe, including their ink and text.
const ink = (() => {
  const K='#0b0e20', F='#fff9e9', Y='#ffde10', R='#ff4a57', G='#51f199';
  const PI=Math.PI, W=450;
  const images={}, papers=new Map();
  let c,H,T,inset=0;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ready=Promise.all(['sky','cover','pig0','pig1','pig2','pig3','goose0','goose1','goose2','goose3','qr'].map(name=>
    new Promise((resolve,reject)=>{
      const img=images[name]=new Image();
      img.onload=resolve;
      img.onerror=reject;
      img.src='art/'+name+(name==='qr'?'.png':'.webp');
    })
  ));
  const clamp=(x,lo,hi)=>Math.min(Math.max(lo,x),hi);
  function poly(points,color,stroke='',width=2){
    c.beginPath(); c.moveTo(points[0],points[1]);
    for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
    c.closePath();
    if(color){c.fillStyle=color;c.fill()}
    if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke()}
  }
  function rect(x,y,w,h,r,color,stroke='',lw=3){
    c.beginPath();
    if(r && c.roundRect) c.roundRect(x,y,w,h,r);
    else c.rect(x,y,w,h);
    if(color){c.fillStyle=color;c.fill()}
    if(stroke){c.strokeStyle=stroke;c.lineWidth=lw;c.stroke()}
  }
  function line(x,y,X,Z,color,w) {
    c.beginPath();c.moveTo(x,y);c.lineTo(X,Z);c.strokeStyle=color;c.lineWidth=w;c.stroke();
  }
  function label(text,x,y,size,color=K,border=0,stroke=K,font='Black',max=450,align='center'){
    c.font=size+'px '+font+', Black, sans-serif'; c.textAlign=align;c.textBaseline='middle';
    if(border){c.lineWidth=border;c.strokeStyle=stroke;c.strokeText(text,x,y,max)}
    c.fillStyle=color;c.fillText(text,x,y,max);
  }
  function sticker(text,x,y,size,col=F,angle=-.06,max=395,font='Black'){
    c.save();c.translate(x,y);c.rotate(angle);c.transform(1,0,-.09,1,0,0);
    label(text,1,size*.08,size,K,size*.22,K,font,max);
    label(text,0,0,size,col,size*.16,K,font,max);
    c.restore();
  }
  function sprite(name,x,y,w,a=0){
    const img=images[name],h=img.height*w/img.width;
    c.save();c.translate(x,y);c.rotate(a);c.drawImage(img,-w/2,-h/2,w,h);c.restore();
  }
  function star(x,y,r,col=Y,spin=0){
    c.save();c.translate(x,y);c.rotate(spin);c.scale(r,r);
    poly([0,-1,.2,-.21,.83,0,.2,.2,0,1,-.2,.2,-.83,0,-.2,-.21],col,K,.1);c.restore();
  }
  function dots(x,y,w,h,spacing,col) {
    c.fillStyle=col;c.beginPath();
    for(let j=0;j<h;j+=spacing)for(let i=0;i<w;i+=spacing){
      const q=x+i+(j/spacing%2)*spacing*.5;
      c.moveTo(q,y+j);c.arc(q,y+j,spacing*.185,0,2*PI);
    }
    c.fill();
  }
  function heart(x,y,size,lit){
    c.save();c.translate(x,y);c.scale(size/30,size/30);
    c.beginPath();c.moveTo(0,13);c.bezierCurveTo(-31,-5,-8,-21,0,-10);c.bezierCurveTo(8,-21,31,-5,0,13);
    c.fillStyle=lit?'#ff3856':'#34488d';c.fill();c.strokeStyle=K;c.lineWidth=3;c.stroke();
    if(lit) line(-9,-5,-7,-8,F,3);
    c.restore();
  }
  function timer(x,y,n){
    rect(x-48,y-17,95,36,18,K,K,3);
    const urgent=n<=5, tone=urgent?'#ff6e64':Y;
    c.beginPath();c.arc(x-28,y,10,0,PI*2);c.strokeStyle=tone;c.lineWidth=3;c.stroke();
    line(x-28,y,x-28,y-6,tone,2.8);line(x-28,y,x-23,y+3,tone,2.8);
    label(Math.ceil(n)+'s',x+12,y+1,29,urgent?tone:'#fff',0,K,'Score');
  }
  function rays(cx,cy,amt,life,col='#fff'){
    if(amt<=0)return;
    c.save();c.globalAlpha=amt;
    const count=42;
    for(let i=0;i<count;i++){
      const a=i*PI*2/count+.033*Math.sin(i*46);
      const dist=100+((i*197+life*480)%340);
      const w=1.9+Math.sin(i*3)*1.57, far=dist+110+Math.sin(i*3)*70;
      const dx=Math.cos(a)*.82,dy=Math.sin(a)*1.27;
      poly([cx+dx*dist,cy+dy*dist,cx+dx*far-w*dy,cy+dy*far+w*dx,cx+dx*far+w*dy,cy+dy*far-w*dx],col);
    }
    c.restore();
  }
  function makePaper(t) {
    const key=[t.text,t.w,t.kind,t.bot].join('/');
    if(papers.has(key))return papers.get(key);
    const w=t.w,h=t.h, good=t.kind==='green',boss=t.kind==='boss',col=good?G:R;
    const prev=c,canvas=document.createElement('canvas');
    canvas.width=(w+24)*2;canvas.height=(h+24)*2;
    c=canvas.getContext('2d');c.lineJoin=c.lineCap='round';
    c.scale(2,2);c.translate(12,12);
    const outline=[0,0,w,0,w,h-24,w-24,h,0,h];
    c.save();c.translate(3,6);poly(outline,K,K,5);c.restore();
    poly(outline,col);
    rect(0,1,w,Math.round(.29*h),0,good?'#a2ffd0':'#ff8987');
    dots(5,5,w-8,h*.23,5,'#21103438');
    line(0,.3*h,w,.3*h,K,2.4);
    dots(4,h-17,w-31,15,5,'#21103438');
    line(2,2,w-2,2,'#ffffffaa',3.7);
    poly(outline,null,K,4.4);
    poly([w-24,h,w-24,h-24,w,h-24],F,K,3.4);
    const chip=good?'用户刚需':boss?'终极需求':t.bot?'AGENT 0'+t.bot:'老板脑洞';
    const dy=h*.15;
    if(good){
      line(11,dy,16,dy+5,K,4);line(16,dy+5,24,dy-5,K,4);
    } else {
      line(12,dy-5,22,dy+5,K,4);line(12,dy+5,22,dy-5,K,4);
    }
    label(chip,w*.55,dy+1,Math.min(21,h*.149),K,0,K,'Black',w*.64);
    const size=Math.min(h*.33,(w-17)/(t.text.length*.92));
    c.save();c.translate(w*.494,h*.603);c.transform(1,0,-.065,1,0,0);
    label(t.text,0,0,size,K,0,K,'Black',w-15);
    c.restore();
    c=prev;papers.set(key,canvas);return canvas;
  }
  function drawPaper(t) {
    c.save();c.translate(t.x,t.y);c.rotate(t.rot);
    const paper=makePaper(t), w=paper.width/2,h=paper.height/2;
    if(t.half){
      // Intersect the paper with a half plane aligned to the actual cut.
      c.rotate(t.cut);c.translate(0,t.offset);
      c.beginPath();c.rect(-440,t.half>0?0:-440,880,440);c.clip();
      c.translate(0,-t.offset);c.rotate(-t.cut);
      c.globalAlpha=clamp((t.life-t.age)/(t.kind==='boss'?.13:.25),0,1);
    }
    c.drawImage(paper,-w/2,-h/2,w,h);
    c.restore();
  }
  function bubble(text,y,emote){
    const wobble=reduced?0:Math.sin(T*5)*.035;
    sprite('pig'+emote,84,y,117,-.1+wobble);
    c.save();c.translate(276,y-8);c.rotate(-.04);
    rect(-122,-29,260,67,18,K);
    rect(-126,-33,260,67,18,F,K,3.7);
    poly([-126,-9,-147,10,-126,14],F,K,3.7);
    line(-125,-9,-125,13,F,6);
    label(text,4,0,22,K,0,K,'Black',236);c.restore();
  }
  function hud(s,boss) {
    const y=44+inset;
    label(String(s.score).padStart(4,'0'),20,y+4,51,K,8,K,'Score',117,'left');
    label(String(s.score).padStart(4,'0'),19,y,51,'white',5,K,'Score',117,'left');
    timer(204,y,boss?Math.max(0,33.6-s.time):25.6-s.time);
    for(let i=0;i<3;i++)heart(282+i*32,y,28,s.hp>i);
    if(!boss){
      const who=s.reaction>0?s.emote:s.time>20||s.time>9&&s.time<14?2:0;
      const text=tickets.lines.filter(v=>v[0]<=s.time).pop()[1];
      const alert=s.time-s.pokedAt<2.6;
      const words=alert?(s.pokes===1?'你点我干什么？':'你再点一下试试！'):text;
      bubble(words,Math.max(y+84,H*.173),alert?s.pokes:who);
    }
  }
  function footer(s){
    const y=H-71;
    c.save();c.translate(225,y+1);c.rotate(-.032);
    rect(-174,-24,365,51,5,K,K,3);
    rect(-178,-28,365,52,5,F,K,3);
    if(s.combo<2){
      rect(-63,-16,27,27,3,R,K,2.7);label('砍',-49,-3,17);
      label('脑洞',-8,-3,20);
      rect(38,-16,27,27,3,G,K,2.7);label('留',52,-3,17);
      label('刚需',93,-3,20);
    }else{
      label('连斩',-52,-3,19);
      label(String(s.combo),-3,-1,40,'#ffcf00',4,K,'Score');
      for(let i=0;i<6;i++)rect(35+19*i,-11,15,17,2,i<(s.combo%6||6)?R:'#d5d9e6',K,2);
      heart(163,-2,19,true);
    }
    c.restore();
    sprite('goose'+(s.hurt>0?2:s.combo>=6?1:3),68,H-69,111,Math.sin(T*5)*.045);
    if(s.combo>=2)sticker('每 6 连斩回 1 颗心',258,H-27,14,F,-.03,300);
    if(s.time-s.rewardTime<.83)sticker(s.reward,240,H-119,24,'#56ffa3',-.04,266);
  }
  function bossScene(s){
    const n=s.bossHits,late=n>=6;
    c.save();
    c.globalAlpha=.85;
    const g=c.createRadialGradient(225,H*.44,80,225,H*.45,H*.7);
    g.addColorStop(0,'#ffce12');g.addColorStop(.59,'#fe3828');g.addColorStop(1,'#890d53');
    rect(0,0,W,H,0,g);c.restore();
    rays(225,H*.43,.72,reduced?0:T,'#ffec70');
    sprite(n>=9?'pig3':late?'pig1':'pig2',225,H*.316,Math.min(310,H*.38),Math.sin(T*7)*.055);
    sticker('就改「一点点」',220,H*.146+inset*.5,35,F,-.054,365);
    shardsBehind(s);
    const t=s.targets[0];
    if(!t)return;
    c.save();c.translate(t.x,t.y);c.rotate(t.rot);
    for(let j=n+1;j>0;j--){
      c.save();c.rotate((j%2===0?1:-1)*j*.015);
      rect(-128,-76+8*j,256,157,4,j%2?F:'#ffd1ba',K,3);
      line(-123,74+8*j,125,74+8*j,'#df857c',1.5);
      c.restore();
    }
    c.restore();
    drawPaper(t);
    const y=H*.868;
    rect(40,y-18,370,36,18,K);
    for(let i=0;i<10;i++)rect(50+35.3*i,y-9,31,18,6,i<10-n?Y:'#532835');
    sticker('连续划！还剩 '+(10-n)+' 刀',224,H*.938,29,F,-.027);
  }
  function guide(t){
    const d=(T*1.25)%1;
    c.save();c.translate(t.x,t.y);c.rotate(-.22);
    c.globalAlpha=Math.min(.93,d*5,(1-d)*5);
    const dx=-119+d*238;
    poly([-120,0,dx,-6,dx,6],'#fff','#00bbef',2);
    rect(dx-13,-13,26,26,13,'#fff8','white',3);
    c.restore();
    sticker('划一刀！',t.x,t.y+111,27,Y,-.074);
  }
  function shardsBehind(s){
    for(const p of s.parts){
      if(p.half && p.age>.081)drawPaper(p);
      if(p.type==='bank'){
        c.save();c.globalAlpha=Math.max(0,1-p.age/p.life);
        drawPaper(p);c.restore();
      }
    }
  }
  function cutIn(s){
    const t=s.time-24.63;
    if(t<0 || t>=.97 || s.targets.length)return;
    const shift=reduced?0:Math.max(0,1-t*7)**2*480;
    c.save();
    c.translate(225-shift,H*.498);c.rotate(-.12);
    rect(-260,-91,520,193,0,K);
    rect(-260,-84,520,173,0,'#ff4052');
    dots(-257,-82,512,166,6,'#290d1844');
    for(let x=-253;x<267;x+=33){
      for(const y of [-85,72])poly([x,y,x+16,y,x+4,y+16,x-12,y+16],K);
    }
    sprite('pig2',-145,4,173,.07);
    sticker('老板杀回来了！',70,-21,36,Y,0,262);
    label('“就改一点点”',67,34,23,F,5,K);
    c.restore();
  }
  function fx(s){
    for(const p of s.parts){
      if(p.type==='bank')continue;
      if(p.half){if(p.age<=.081 || s.phase==='finish')drawPaper(p);continue}
      c.save();
      const u=p.age/p.life;
      c.globalAlpha=Math.min(1,(1-u)*3.5);
      if(p.type==='pop'){
        const z=Math.min(1,u*6),k=1+Math.sin(z*PI)*.24;
        sticker(p.text,p.x,p.y,p.r*k,p.col,p.rot,p.max||300,p.font);
      }else if(p.type==='ring'){
        c.beginPath();c.arc(p.x,p.y,p.r*(1-(1-u)**3),0,2*PI);
        c.strokeStyle=p.col;c.lineWidth=8*(1-u);c.stroke();
      }else if(p.type==='star')star(p.x,p.y,(1-u*.8)*p.r,p.col,p.rot);
      else {
        c.translate(p.x,p.y);c.rotate(p.rot);
        rect(-p.r/2,-p.r*.22,p.r,Math.max(2,p.r*.49*Math.cos(p.rot)),0,p.col,K,1);
      }
      c.restore();
    }
    for(const item of s.trails){
      const u=item.age/item.life;
      const dx=item.to.x-item.from.x, dy=item.to.y-item.from.y;
      const l=Math.hypot(dx,dy);
      if(l<1)continue;
      c.save();c.translate(item.from.x,item.from.y);c.rotate(Math.atan2(dy,dx));
      const w=(1-u)*9;
      c.globalAlpha=1-u*u;
      c.fillStyle=item.gold?'#ffb700':'#31edff';
      c.beginPath();c.moveTo(-w*1.55,0);c.quadraticCurveTo(l/2,-w*2.1,l+w,0);c.quadraticCurveTo(l/2,w*2.1,-w*1.55,0);c.fill();
      line(-1,0,l,0,'#fff',w);
      c.restore();
    }
  }
  function panel(y,h){
    c.save();c.translate(225,y);c.rotate(-.035);
    rect(-193,-h/2+7,394,h,6,K,K,4);
    rect(-197,-h/2,394,h,6,F,K,4);
    for(let i=0;i<22;i++)rect(-188+i*17.55,h/2-11,9,6,1,K);
    c.restore();
  }
  function result(s,poster=false) {
    const [title,punch,finish,goose,stamp]=tickets.outcome(s), good=s.win;
    const pageHeight=H;
    c.drawImage(images.sky,0,0,W,H);
    rect(0,0,W,H,0,'#063de5a8');
    if(!poster){
      c.save();c.translate(0,inset);H=H-inset-Math.max(0,bottom-H*.012);
    }
    rays(225,H*.28,.75,0);
    sticker('产品经理  /  下班鉴定书',225,H*.079,24,F,-.05,350);
    const y=H*.548,h=H*.479;
    panel(y,h);
    sprite('goose'+goose,219,H*.233,Math.min(246,H*.29),-.08);
    star(83,H*.19,24,Y,-.2);star(352,H*.26,34,Y,.25);star(383,H*.201,14,F,.28);
    c.save();c.translate(225,y);c.rotate(-.035);
    sticker(title,0,-h*.39,49,Y,-.019,345);
    label(punch,0,-h*.245,19,K,0,K,'Black',351);
    label(finish,0,-h*.167,22,'#d92a40',0,K,'Black',354);
    c.setLineDash([6,5]);line(-171,-h*.093,171,-h*.093,K,2);c.setLineDash([]);
    label('绩效分',-131,h*.038,20);
    label(s.score,0,h*.04,Math.min(74,h*.2),K,0,K,'Score',146);
    c.save();c.translate(131,h*.025);c.rotate(.19);
    rect(-40,-26,80,52,3,null,'#eb3541',4);rect(-35,-21,70,42,1,null,'#eb3541',1.5);
    label(stamp,0,-1,27,'#eb3541');c.restore();
    line(-170,h*.178,170,h*.178,K,2.4);
    [[s.cuts,'砍掉脑洞'],[s.saved,'保住刚需'],[s.bestCombo,'最高连斩']].forEach(([v,word],i)=>{
      const x=(i-1)*116;
      label(String(v),x,h*.272,36,K,0,K,'Score');
      label(word,x,h*.378,16);
      if(i>0)line(x-58,h*.231,x-58,h*.392,'#bfbba9',1.5);
    });
    c.restore();
    if(poster){
      rect(305,H-137,114,114,7,'#fff',K,3);
      sprite('qr',362,H-80,106);
      sticker('砍需求！',156,H-100,46,Y,-.06,244);
      sticker('你能活到下班吗？',152,H-48,22,F,-.06,245);
    }else if(!s.win && s.goal===null){
      sticker('下局，试试点老板的头像？',225,H*.811,16,Y,-.035);
    }else if(s.goal!==null){
      sticker((s.score>s.goal?'已超越好友 · ':'好友得分 ')+s.goal,221,H*.807,18,Y,-.045);
    }
    if(!poster){c.restore();H=pageHeight}
  }
  let bottom=0;
  function frame(canvas,s,h,safe,base){
    c=canvas.getContext('2d');H=h;T=s.time;inset=safe;bottom=base;
    c.setTransform(canvas.width/W,0,0,canvas.height/H,0,0);c.lineJoin=c.lineCap='round';
    if(s.phase==='result'){result(s);return}
    c.drawImage(images.sky,0,0,W,H);
    c.save();
    const amp=reduced?0:s.shake;
    if(amp>0)c.translate(Math.cos(s.clock*173)*amp,Math.sin(s.clock*122)*amp*.68);
    if(s.phase==='finish'){
      rect(-8,-8,W+16,H+16,0,s.win?'#0a38e6b0':'#3c13489b');
      rays(225,H*.42,.95,s.clock);
      const u=Math.min(1,s.ending*4);
      sprite(s.win?'pig3':'pig0',225,H*.39,340,Math.sin(s.clock*8)*.075);
      c.save();c.translate(225,H*.651);c.scale(u,u);
      sticker(s.secret?'已移出群聊！':s.win?'需求清零！':'喜提加班！',0,0,58,s.win?Y:F,-.11);
      c.restore();
      sticker(s.secret?'群内已无需求方。':s.win?'老板已撤回一条消息':s.reason,225,H*.8,22,F,-.04,390);
      fx(s);c.restore();return;
    }
    const boss=s.phase==='boss';
    if(boss)bossScene(s);
    else {
      if(s.combo>=5&&!reduced)rays(225,H*.5,.22,T);
      shardsBehind(s);footer(s);
    }
    hud(s,boss);
    if(!boss) {
      for(const t of s.targets)drawPaper(t);
      if(s.cuts===0 && T>.6 && T<2.03 && s.targets[0]?.id===1)guide(s.targets[0]);
    }
    fx(s);
    if(!boss)cutIn(s);
    if(s.hurt>0){
      const g=c.createRadialGradient(225,H*.46,145,225,H*.46,H*.65);
      g.addColorStop(0,'#ff000000');g.addColorStop(1,'#ff1937');
      c.globalAlpha=Math.min(.82,s.hurt*2.5);rect(-8,-8,W+16,H+16,0,g);c.globalAlpha=1;
    }
    c.restore();
  }
  function poster(s){
    const canvas=document.createElement('canvas');
    canvas.width=1080;canvas.height=1920;
    c=canvas.getContext('2d');H=800;
    c.scale(2.4,2.4);c.lineJoin=c.lineCap='round';
    result(s,true);
    return canvas.toDataURL('image/png');
  }
  return {ready,frame,poster,clear:()=>papers.clear(),makePaper};
})();
