(() => {
'use strict';
const $=s=>document.querySelector(s), stage=$('#stage'), canvas=$('#game'), audio=window.audioFX;
const params=new URLSearchParams(location.search);
const number=n=>/^\d{1,9}$/.test(n||'')?Number(n):0;
const fixed=number(params.get('seed'));
const goal=fixed && /^\d{1,9}$/.test(params.get('score')||'')?number(params.get('score')):null;
const site='https://tangyihang-jiayou.github.io/pm-slash/';
const clamp=(v,l,h)=>Math.min(h,Math.max(l,v)),rand=(a,b)=>a+Math.random()*(b-a);
const red='#ff4a58',green='#53ffac',gold='#ffe620',cream='#fff8e9';
function read(k){try{return localStorage.getItem('pm-slash:'+k)}catch{return null}}
function write(k,v){try{localStorage.setItem('pm-slash:'+k,String(v))}catch{}}
let W=450,H=800,safe=0,bottom=0,last=0,s={phase:'home',targets:[],time:0},pointer=null;
let best=number(read('best')),muted=read('muted')==='1',ready=false,prior='play',raf=0;
const flashSafe=matchMedia('(prefers-reduced-motion: reduce)').matches;
if(goal!==null){
  $('#challenge').hidden=false;$('#challenge').textContent='好友喊你超越 '+goal+' 分！';
}
function resize(){
  const box=canvas.getBoundingClientRect(),d=Math.min(3,devicePixelRatio||1);
  const old=H;
  H=box.height/box.width*W;
  canvas.width=Math.round(box.width*d);canvas.height=Math.round(box.height*d);
  const styles=getComputedStyle(stage);
  safe=(parseFloat(styles.getPropertyValue('--inset-t'))||0)*W/box.width;
  bottom=(parseFloat(styles.getPropertyValue('--inset-b'))||0)*W/box.width;
  if(s.phase!=='home'){
    for(const t of s.targets)t.y*=H/old;
    pointer=null;paint();
  }
}
function paint(){
  if(!ready||s.phase==='home')return;
  ink.frame(canvas,s.phase==='paused'?{...s,phase:prior}:s,H,safe,bottom);
}
function setPhase(phase){
  s.phase=stage.dataset.scene=phase;
  $('#home').hidden=phase!=='home';
  $('#mute').hidden=phase!=='home';
  $('#pause').hidden=!(phase==='play'||phase==='boss');
  $('#end').hidden=phase!=='result';
  $('#break').hidden=phase!=='paused';
  pointer=null;
}
function updateSound(){
  audio.mute(muted);
  $('#mute use').setAttribute('href',muted?'#sound-off':'#sound-on');
  $('#mute').setAttribute('aria-label',muted?'开启声音':'关闭声音');
  $('#switch').textContent=muted?'开启声音':'关闭声音';
}
function toggleSound(){
  audio.unlock();muted=!muted;write('muted',+muted);updateSound();audio.play('tap');
}
function begin(){
  if(!ready)return;
  const seed=fixed||Math.floor(rand(1,999999999));
  s={
    phase:'play',seed,goal,deck:tickets.schedule(seed),next:0,clock:0,time:0,shake:0,
    score:0,hp:3,bestCombo:0,combo:0,cuts:0,saved:0,wrong:0,missed:0,bossHits:0,
    hurt:0,reaction:0,emote:0,pokes:0,pokedAt:-10,secret:false,targets:[],parts:[],trails:[],ending:0,win:false
  };
  ink.clear();
  setPhase('play');resize();
  audio.unlock();audio.play('tap');audio.start();
  run();
}
function pause(){
  if(!['play','boss'].includes(s.phase))return;
  prior=s.phase;setPhase('paused');audio.pause();cancelAnimationFrame(raf);
}
function resume(){
  if(s.phase!=='paused')return;
  audio.resume();setPhase(prior);run();
}
function home(){
  audio.stop();audio.resume();audio.play('tap');
  cancelAnimationFrame(raf);setPhase('home');$('#best').textContent=best;
}
function run(){
  last=performance.now();cancelAnimationFrame(raf);raf=requestAnimationFrame(tick);
}
function tick(now){
  const dt=clamp((now-last)/1000,0,.08);last=now;
  update(dt);paint();
  if(['play','boss','finish'].includes(s.phase))raf=requestAnimationFrame(tick);
}
function pop(x,y,text,col,r,max=288,font='Black',life=.71){
  const bound=Math.min(max/2,Math.max(50,text.length*r/2));
  s.parts.push({type:'pop',x:clamp(x,bound+12,W-bound-12),y:Math.max(H*.215,y),
    text,col,r,max,font,rot:rand(-.14,-.025),vx:0,vy:-92,g:66,spin:0,age:0,life});
}
function burst(x,y,n,col=gold){
  s.parts.push({type:'ring',x,y,r:99,col,age:0,life:.28,vx:0,vy:0,g:0,rot:0,spin:0});
  const colors=[col,cream,red,gold,'#4de9ff',col];
  for(let i=0;i<(flashSafe?n*.36:n);i++){
    const a=rand(0,Math.PI*2),speed=rand(128,560);
    s.parts.push({type:i%5?'confetti':'star',x,y,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed-140,g:920,
      r:rand(7,22),rot:a,spin:rand(-11,11),age:0,life:rand(.32,.82),col:colors[i%colors.length]});
  }
}
function finish(win,reason=''){
  s.win=win;s.reason=reason;s.targets=[];setPhase('finish');
  audio.stop();audio.play(win?'boom':'lose');s.shake=win?16:7;
  if(win)burst(225,H*.48,66);
  if(s.score>best){best=s.score;write('best',best)}
}
function damage(missed,t){
  if(missed)s.missed++;else s.wrong++;
  s.hp--;s.combo=0;s.hurt=.42;s.shake=10;s.reaction=.49;s.emote=0;audio.play('bad');
  const why=missed?'漏了「'+t.text+'」':'误砍「'+t.text+'」';
  if(s.hp<=0)finish(false,why);
  else pop(t.x,missed?H*.75:t.y,why+'  -1','#ff737a',23,329);
}
function ordinary(t){
  t.age=s.time-t.at;
  const u=2*t.age/t.duration-1,bottom=H+t.h*.58;
  t.y=H*t.peak+(bottom-H*t.peak)*u*u;
  t.vy=(bottom-H*t.peak)*4*u/t.duration;
  t.x=t.startX+t.drift*u;
  t.rot=t.base+u*t.spin;
}
function bossNote(){
  const n=s.bossHits;
  s.targets=[{kind:'boss',text:s.deck.boss[n],id:100+n,w:257,h:154,
    x:225,y:H*.564,rot:0,vy:0,age:0}];
}
function update(dt){
  s.clock+=dt;
  s.hurt=Math.max(0,s.hurt-dt);s.shake*=Math.exp(-dt*13);s.reaction-=dt;
  for(const p of s.parts){
    p.age+=dt;p.vy+=p.g*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.rot+=p.spin*dt;
  }
  s.parts=s.parts.filter(p=>p.age<p.life);
  s.trails=s.trails.filter(v=>(v.age+=dt)<v.life);
  if(s.phase==='finish'){
    const age=s.ending;s.ending+=dt;
    if(s.win && age<.23 && s.ending>=.23)audio.play('win');
    if(s.ending>1.53){
      setPhase('result');
      $('#verdict').textContent=tickets.outcome(s).slice(0,3).join(' ')+' 绩效分 '+s.score;
    }
    return;
  }
  if(!['play','boss'].includes(s.phase))return;
  const previous=s.time;s.time+=dt;
  if(s.phase==='play'){
    const list=s.deck.list;
    while(s.next<list.length && list[s.next].at<=s.time){
      const item=list[s.next++];
      const t={...item,startX:item.x};s.targets.push(t);
      audio.play('throw');
    }
    for(const t of s.targets.slice()){
      ordinary(t);
      // Bank a descending green note as soon as the next wave arrives.
      // This keeps it from hiding underneath a fresh red note.
      const bank=t.kind==='green' && t.vy>0 && s.targets.some(v=>v.at>t.at+.5);
      if(bank || t.age>=t.duration){
        s.targets.splice(s.targets.indexOf(t),1);
        if(t.kind==='red'){
          damage(true,t);
          if(s.phase==='finish')return;
        }else{
          s.saved++;s.score+=50;
          if(bank){
            s.parts.push({...t,type:'bank',age:0,life:.24,vx:0,vy:900,g:1050,spin:1.2});
          }
          pop(t.x,H*.79,'保住刚需 +50',green,18,175,'Black',.55);
        }
      }
    }
    if(previous<9.35 && s.time>=9.35 || previous<24.75 && s.time>=24.75)audio.play('warn');
    if(s.time>=25.6){
      setPhase('boss');s.parts=[];s.trails=[];s.shake=14;
      bossNote();audio.play('boss');
    }
  }else {
    const t=s.targets[0];t.age+=dt;
    t.x=225+Math.sin(s.time*3.6)*25;
    t.y=H*.564+Math.sin(s.time*5)*7;
    t.rot=Math.sin(s.time*4)*.052+(s.bossHits%2?1:-1)*.14*Math.exp(-t.age*11);
    if(s.time>33.6)finish(false,'还剩 '+(10-s.bossHits)+' 刀，明早继续。');
    else if(s.time>30.6 && Math.floor(s.time-.6)>Math.floor(previous-.6))audio.play('warn');
  }
}
// Slab intersection in the note's local axes prevents fast strokes tunnelling
// through a sheet between two pointer events, even on slower touch screens.
function cutLine(t,a,b){
  const cs=Math.cos(t.rot),sn=Math.sin(t.rot);
  const ux=a.x-t.x,uy=a.y-t.y,vx=b.x-a.x,vy=b.y-a.y;
  const x=ux*cs+uy*sn,y=-ux*sn+uy*cs,dx=vx*cs+vy*sn,dy=-vx*sn+vy*cs;
  let lo=0,hi=1;
  const extra=t.kind==='green'?-7:3;
  for(const [o,d,m] of [[x,dx,t.w/2+extra],[y,dy,t.h/2+extra]]){
    if(Math.abs(d)<1e-6){if(Math.abs(o)>m)return null;continue}
    const u=(-m-o)/d,v=(m-o)/d;
    lo=Math.max(lo,Math.min(u,v));hi=Math.min(hi,Math.max(u,v));
    if(lo>hi)return null;
  }
  const angle=Math.atan2(dy,dx);
  return {angle,offset:clamp(-x*Math.sin(angle)+y*Math.cos(angle),-t.h*.34,t.h*.34)};
}
function tear(t,cut) {
  const theta=cut.angle+t.rot;
  for(const half of [-1,1]){
    const boss=t.kind==='boss';
    const speed=boss?rand(530,660):rand(188,272);
    s.parts.push({...t,half,age:0,life:boss?.34:.63,cut:cut.angle,offset:cut.offset,
      spin:half*rand(2,3.1)*Math.sign(Math.cos(theta)||1),g:1180,
      vx:-Math.sin(theta)*speed*half+rand(-64,64),vy:Math.cos(theta)*speed*half-(boss?32:134)});
  }
}
function hit(t,cut){
  const boss=t.kind==='boss',bad=t.kind==='green';
  s.targets.splice(s.targets.indexOf(t),1);
  tear(t,cut);burst(t.x,t.y,boss?19:12,bad?red:gold);
  if(bad){damage(false,t);return}
  s.shake=boss?11:5;
  if(boss){
    s.score+=100;s.bossHits++;audio.play('chop',s.bossHits);
    if(s.bossHits>=10){
      s.score+=500+100*s.hp;finish(true);
    }else{
      pop(t.x,t.y-78,'第 '+s.bossHits+' 刀！',gold,31,210,'Black',.36);
      bossNote();
    }
    return;
  }
  s.cuts++;s.combo++;s.bestCombo=Math.max(s.bestCombo,s.combo);
  s.reaction=.39;s.emote=s.combo>=6?2:1;if(s.time-(pointer.firstHit??-1)>.38){
    pointer.count=0;pointer.firstHit=s.time;
  }
  pointer.count++;
  const multi=pointer.count>1;
  let points=100+Math.min(10,s.combo-1)*10+(multi?100:0);
  if(s.combo%6===0){
    const heal=s.hp<3;
    if(heal)s.hp++;else points+=200;
    s.reward=heal?'续命成功！':'满血奖励 +200';s.rewardTime=s.time;
    audio.play('bonus');
  }
  s.score+=points;
  if(multi){
    const prev=pointer.lastPop;
    s.parts=s.parts.filter(part=>part!==prev);
    const txt=pointer.count===2?'一刀双响':'一刀三连';
    const sum=pointer.sum+points;
    pop(225,Math.min(t.y,H*.47)-40,txt+' +'+sum,gold,37,313,'Black',.65);
    pointer.sum=sum;
  }else{
    pop(t.x,t.y-25,'+'+points,cream,46,190,'Score');
    pointer.sum=points;
  }
  pointer.lastPop=s.parts[s.parts.length-1];
  audio.play('hit',s.combo);
}
function pokeBoss(p) {
  if(s.phase!=='play' || Math.hypot(p.x-84,p.y-Math.max(128+safe,H*.173))>53)return false;
  s.pokes=s.time-s.pokedAt<2.6?s.pokes+1:1;
  s.pokedAt=s.time;
  s.shake=6;burst(p.x,p.y,9);audio.play('chop',s.pokes*3);
  if(s.pokes===3){
    s.secret=true;
    finish(true);
  }
  return true;
}
function stroke(a,b,tap=false) {
  if(!pointer||!['play','boss'].includes(s.phase))return;
  const len=Math.hypot(b.x-a.x,b.y-a.y);
  if(!tap&&len<.5)return;
  s.trails.push({from:a,to:b,age:0,life:tap?.19:.155,gold:s.combo>=6});
  if(!pointer.sounded||s.time-pointer.lastSound>.34){audio.play('slash');pointer.sounded=true;pointer.lastSound=s.time}
  for(const t of s.targets.slice().reverse()){
    if(!pointer)break;
    if(t.kind==='boss' && (t.age<.115||pointer.boss))continue;
    // A tap tests only its centre. The short visible flourish is cosmetic.
    const center={x:(a.x+b.x)*.5,y:(a.y+b.y)*.5};
    if(tap&&!cutLine(t,center,center))continue;
    const cut=cutLine(t,a,b);
    if(!cut)continue;
    if(t.kind==='boss')pointer.boss=true;
    hit(t,cut);
    if(tap)break;
  }
}
function point(e){
  const r=canvas.getBoundingClientRect();
  return {x:(e.clientX-r.left)*W/r.width,y:(e.clientY-r.top)*H/r.height};
}
canvas.addEventListener('pointerdown',e=>{
  if(pointer||!['play','boss'].includes(s.phase)||e.button>0)return;
  const p=point(e);
  pointer={id:e.pointerId,last:p,origin:p,count:0,moved:false,boss:false};
  try{canvas.setPointerCapture(e.pointerId)}catch{}
});
function move(e){
  if(pointer?.id!==e.pointerId)return;
  const p=point(e),prev=pointer.last;
  if(!pointer.moved && Math.hypot(p.x-pointer.origin.x,p.y-pointer.origin.y)<5)return;
  // A deliberate reversal is a fresh stroke when scrubbing the final demand.
  if(pointer.boss && pointer.at){
    pointer.distance+=Math.hypot(p.x-prev.x,p.y-prev.y);
    const v=pointer.dir;
    if(pointer.distance>38 && v && (p.x-prev.x)*v.x+(p.y-prev.y)*v.y<0)pointer.boss=false;
  }
  const before=pointer.boss;
  pointer.moved=true;pointer.last=p;
  stroke(prev,p);
  if(pointer && pointer.boss&&!before){
    pointer.at=p;pointer.distance=0;pointer.dir={x:p.x-prev.x,y:p.y-prev.y};
  }
}
canvas.addEventListener('pointermove',move);
canvas.addEventListener('pointerup',e=>{
  if(pointer?.id!==e.pointerId)return;
  move(e);
  if(pointer && !pointer.moved){
    const p=point(e);if(!pokeBoss(p))stroke({x:p.x-67,y:p.y+32},{x:p.x+67,y:p.y-32},true);
  }
  pointer=null;
});
for(const ev of ['pointercancel','lostpointercapture'])canvas.addEventListener(ev,e=>{if(pointer?.id===e.pointerId)pointer=null});
canvas.addEventListener('contextmenu',e=>e.preventDefault());
$('#start').onclick=begin;$('#again').onclick=begin;
$('#pause').onclick=pause;$('#resume').onclick=resume;
$('#mute').onclick=$('#switch').onclick=toggleSound;
document.querySelectorAll('.back').forEach(b=>b.onclick=home);
let modal=null,focusFrom=null;
function lockPage(active){
  for(const node of [$('#home'),$('#mute'),$('#end')])node.inert=active;
}
function openModal(node){
  audio.unlock();audio.play('tap');
  focusFrom=document.activeElement;lockPage(true);modal=node;modal.hidden=false;
  modal.querySelector('.close').focus({preventScroll:true});
}
function closeModal(){
  if(!modal)return;
  modal.hidden=true;modal=null;lockPage(false);focusFrom?.focus({preventScroll:true});audio.play('tap');
}
document.querySelectorAll('.report').forEach(b=>b.onclick=()=>{
  write('read',1);$('.report i').hidden=true;openModal($('#market'));
});
document.querySelectorAll('.close').forEach(b=>b.onclick=closeModal);
for(const m of [$('#market'),$('#sharing')])m.addEventListener('click',e=>{if(e.target===m)closeModal()});
$('#share').onclick=()=>{
  $('#shareHint').textContent='也可长按图片保存，发给下一位产品经理。';
  $('#url').hidden=true;
  $('#url').value=site+'?seed='+s.seed+'&score='+s.score;
  try{$('#poster').src=$('#download').href=ink.poster(s)}
  catch{
    $('#poster').hidden=$('#download').hidden=true;
    $('#shareHint').textContent='在线版可保存图片。这里可以复制同局链接。';
  }
  openModal($('#sharing'));
};
$('#copy').onclick=async()=>{
  try{
    await navigator.clipboard.writeText($('#url').value);
    $('#shareHint').textContent='已复制！好友会遇到同一批需求。';
  }catch{
    $('#url').hidden=false;$('#url').select();$('#shareHint').textContent='选中下面的链接复制，邀请好友挑战。';
  }
};
document.addEventListener('keydown',e=>{
  if(e.repeat)return;
  if(modal){if(e.key==='Escape')closeModal();return}
  if(e.key==='Escape'||e.key.toLowerCase()==='p'){
    if(s.phase==='paused')resume();else pause();
  }
});
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
window.addEventListener('pagehide',pause);
window.addEventListener('resize',resize);
$('#best').textContent=best;$('.report i').hidden=!!read('read');
updateSound();resize();
if(params.get('qa')==='1')window.pmTest={
  get ready(){return ready},
  state:()=>({phase:s.phase,width:W,height:H,time:s.time,hp:s.hp,score:s.score,combo:s.combo,
    saved:s.saved,cuts:s.cuts,wrong:s.wrong,missed:s.missed,win:s.win,bossHits:s.bossHits,
    targets:s.targets.map(({id,x,y,w,h,age,kind,vy,text})=>({id,x,y,w,h,age,kind,vy,text}))})
};
Promise.all([ink.ready,document.fonts?.load('900 20px Black').catch(()=>{}),document.fonts?.load('36px Score').catch(()=>{})])
  .then(()=>{
    ready=true;$('#start span').textContent='上班开砍';$('#start').disabled=false;
  }).catch(()=>{
    $('#start span').textContent='重新加载';$('#start').disabled=false;$('#start').onclick=()=>location.reload();
  });
})();
