/* FERVOR / ART PUZZLE — fullscreen artwork, tactile jigsaw and snap-to-fit audio.
 * No downloads, tracking, canvas export or external audio files. Artwork remains
 * at its museum URL as CSS image textures (works without CORS canvas access).
 */
(()=>{'use strict';
const viewer=document.getElementById('fv-art-viewer');
if(!viewer)return;
const artworkIcon=name=>window.FervorArt?.icon?.(name)||'';
const root=document.createElement('section');
root.id='fv-art-puzzle';root.hidden=true;root.setAttribute('aria-label','Artwork jigsaw puzzle');
root.innerHTML=`<button type="button" class="fv-puzzle-close" data-puzzle="exit" aria-label="Close puzzle" title="Back to artwork">×</button><header class="fv-art-puzzle-header">
 <div class="fv-art-puzzle-heading"><small>FERVOR / ART PUZZLE</small><strong id="fv-art-puzzle-title">Art puzzle</strong></div>
 <div class="fv-art-puzzle-tools">
  <div class="fv-view-group" role="group" aria-label="Puzzle difficulty">
   <label for="fv-art-puzzle-level">Pieces <select id="fv-art-puzzle-level" aria-label="Puzzle difficulty"><option value="12">12 · Easy</option><option value="24">24 · Relaxed</option><option value="48" selected>48 · Medium</option><option value="96">96 · Hard</option></select></label>
  </div>
  <div class="fv-view-group" role="group" aria-label="Puzzle actions">
   <button type="button" data-puzzle="shuffle" aria-label="Shuffle" title="Shuffle loose pieces">${artworkIcon('shuffle')}</button>
   <button type="button" data-puzzle="hint" aria-label="Hint" title="Show where the selected piece fits">${artworkIcon('hint')}</button>
   <button type="button" data-puzzle="sound" aria-label="Puzzle sound" title="Sound on" aria-pressed="true">${artworkIcon('sound')}</button>
  </div>

 </div>
 </header>
 <div class="fv-art-puzzle-stage" id="fv-art-puzzle-stage">
  <div class="fv-art-puzzle-guide" aria-hidden="true"><div class="fv-art-puzzle-guide-picture"></div></div>
  <div id="fv-art-puzzle-pieces" class="fv-art-puzzle-pieces"></div>
  <div class="fv-art-puzzle-complete" id="fv-art-puzzle-complete" hidden><strong>Artwork restored</strong><span>Every piece is in place.</span><div><button type="button" data-puzzle="restart">Play again</button><button type="button" data-puzzle="reveal">View painting</button></div></div>
 </div>
 <footer class="fv-art-puzzle-footer"><span id="fv-art-puzzle-progress" role="status" aria-live="polite">Drag pieces into place</span><span>Drag to join matching edges or fit the artwork</span></footer>`;
viewer.append(root);
const stage=root.querySelector('#fv-art-puzzle-stage');
const board=root.querySelector('.fv-art-puzzle-guide');
const guideImage=root.querySelector('.fv-art-puzzle-guide-picture');
const pile=root.querySelector('#fv-art-puzzle-pieces');
const progress=root.querySelector('#fv-art-puzzle-progress');
const complete=root.querySelector('#fv-art-puzzle-complete');
const level=root.querySelector('#fv-art-puzzle-level');
const soundButton=root.querySelector('[data-puzzle="sound"]');
const layouts={12:[4,3],24:[6,4],48:[8,6],96:[12,8]};
let active=false, muted=false, image='', title='', cols=4, rows=3, W=0,H=0,bw=0,bh=0,bx=0,by=0,cellW=0,cellH=0,margin=12;
let pieces=[],drag=null,animation=0,resizeTimer=0,audio=null,selected=null,startVersion=0;
const groups=new Set();
const savePrefix='fervor_art_puzzle_v1:';
let artworkId='', currentCount=48, readyToSave=false, isMystery=false, reveal=null;

function readArtwork(id){
 if(!id)return null;
 try{
  const record=JSON.parse(localStorage.getItem(savePrefix+id));
  return record&&typeof record.boards==='object'&&record.boards?record:null;
 }catch(_){return null;}
}
function savedBoard(record,count){
 const entries=record?.boards[count];
 if(!Number.isInteger(count)||!layouts[count]||!Array.isArray(entries)||!entries.length||entries.length>count)return null;
 const seen=new Set();
 for(const entry of entries){
  if(!entry||!Array.isArray(entry.members)||!entry.members.length||entry.members.length>count||
     !Number.isFinite(entry.x)||!Number.isFinite(entry.y)||!Number.isFinite(entry.angle)||
     Math.abs(entry.x)>1||Math.abs(entry.y)>1||typeof entry.locked!=='boolean')return null;
  for(const index of entry.members){
   if(!Number.isInteger(index)||index<0||index>=count||seen.has(index))return null;
   seen.add(index);
  }
 }
 return seen.size===count?entries:null;
}
function savedProgress(id){
 const record=readArtwork(id);
 const count=record?.lastCount;
 const entries=savedBoard(record,count);
 if(!entries)return null;
 const fitted=entries.reduce((sum,entry)=>sum+(entry.locked?entry.members.length:0),0);
 return {count,fitted,joined:count-entries.length};
}
function saveProgress(){
 if(!active||!readyToSave||!artworkId||!W||!H)return;
 const record=readArtwork(artworkId)||{boards:{}};
 record.lastCount=currentCount;
 record.boards[currentCount]=[...groups].map(group=>({
  members:group.members.map(piece=>piece.r*cols+piece.c),
  x:clamp(group.dx/W,-1,1),y:clamp(group.dy/H,-1,1),
  angle:group.angle,locked:group.locked
 }));
 try{localStorage.setItem(savePrefix+artworkId,JSON.stringify(record));}
 catch(_){/* Local storage can be disabled or full. */}
}
const reduceMotion=matchMedia('(prefers-reduced-motion:reduce)');
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
const rnd=(min,max)=>min+Math.random()*(max-min);
function primeSound(){
 if(muted)return;
 try{const Context=window.AudioContext||window.webkitAudioContext;if(!Context)return;
  audio=audio||new Context();if(audio.state==='suspended')audio.resume().catch(()=>{});
 }catch(_){/* Audio playback is optional. */}
}
function soundClick(){
 if(muted)return;
 try{
  primeSound();if(!audio)return;
  const t=audio.currentTime,osc=audio.createOscillator(),gain=audio.createGain();
  osc.type='triangle';osc.frequency.setValueAtTime(840,t);osc.frequency.exponentialRampToValueAtTime(300,t+.045);
  gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(.085,t+.002);
  gain.gain.exponentialRampToValueAtTime(.0001,t+.065);
  osc.connect(gain).connect(audio.destination);osc.start(t);osc.stop(t+.073);
  // A few milliseconds of filtered noise give the snap a dry mechanical edge.
  const buffer=audio.createBuffer(1,Math.ceil(audio.sampleRate*.016),audio.sampleRate),data=buffer.getChannelData(0);
  for(let i=0;i<data.length;i++)data[i]=(Math.random()*2-1)*(1-i/data.length);
  const noise=audio.createBufferSource(),hi=audio.createBiquadFilter(),ng=audio.createGain();
  noise.buffer=buffer;hi.type='highpass';hi.frequency.value=1550;ng.gain.value=.055;
  noise.connect(hi).connect(ng).connect(audio.destination);noise.start(t);
 }catch(_){/* Sound is optional on locked-down browsers. */}
}
// A local seeded silhouette gives every neighboring pair complementary tabs.
function edgeSignature(r,c,axis){let seed=((r+1)*92821+(c+1)*68917+(axis==='h'?197:313))>>>0;seed^=seed>>>11;return seed%2?1:-1;}
function shapePath(c,r,offsetX=0,offsetY=0){
 const m=margin,w=cellW,h=cellH,depth=Math.min(w,h)*.23;
 const segments=[];const P=(x,y)=>`${(x+offsetX).toFixed(2)} ${(y+offsetY).toFixed(2)}`;
 const add=(x1,y1,x2,y2,sign)=>{
  if(!sign){segments.push(`L ${P(x2,y2)}`);return;}
  const dx=x2-x1,dy=y2-y1,len=Math.hypot(dx,dy),nx=dy/len,ny=-dx/len;
  const pt=(u,v)=>P(x1+dx*u+nx*depth*v*sign,y1+dy*u+ny*depth*v*sign);
  segments.push(`L ${pt(.32,0)}`,
   `C ${pt(.37,0)} ${pt(.40,-.14)} ${pt(.40,.13)}`,
   `C ${pt(.31,.32)} ${pt(.35,1)} ${pt(.50,1)}`,
   `C ${pt(.65,1)} ${pt(.69,.32)} ${pt(.60,.13)}`,
   `C ${pt(.60,-.14)} ${pt(.63,0)} ${pt(.68,0)}`,
   `L ${P(x2,y2)}`);
 };
 segments.push(`M ${P(m,m)}`);
 add(m,m,m+w,m,r===0?0:-edgeSignature(r-1,c,'h'));
 add(m+w,m,m+w,m+h,c===cols-1?0:edgeSignature(r,c,'v'));
 add(m+w,m+h,m,m+h,r===rows-1?0:edgeSignature(r,c,'h'));
 add(m,m+h,m,m,c===0?0:-edgeSignature(r,c-1,'v'));
 segments.push('Z');return segments.join(' ');
}
function picture(p){
 p.el.style.width=`${cellW+margin*2}px`;p.el.style.height=`${cellH+margin*2}px`;
 p.el.style.backgroundImage=`url(${JSON.stringify(image)})`;
 p.el.style.backgroundSize=`${bw}px ${bh}px`;
 p.el.style.backgroundPosition=`${margin-p.c*cellW}px ${margin-p.r*cellH}px`;
 const clip=`path('${shapePath(p.c,p.r)}')`;
 p.el.style.clipPath=clip;p.el.style.webkitClipPath=clip;
 p.tx=bx+p.c*cellW-margin;p.ty=by+p.r*cellH-margin;
}
function makeGroup(piece){
 const el=document.createElement('div');
 el.className='fv-puzzle-group';
 const group={el,members:[piece],dx:0,dy:0,angle:0,lift:1,locked:false,face:null,bounds:null};
 piece.group=group;
 el.append(piece.el);
 pile.append(el);
 groups.add(group);
}
function updateFace(group){
 if(group.members.length<2)return;
 if(!group.face){
  group.face=document.createElement('div');
  group.face.className='fv-puzzle-group-face';
  group.el.prepend(group.face);
  group.el.classList.add('fv-puzzle-joined');
 }
 const path=group.members.map(p=>shapePath(p.c,p.r,p.c*cellW-margin,p.r*cellH-margin)).join(' ');
 Object.assign(group.face.style,{
  left:`${bx}px`,top:`${by}px`,width:`${bw}px`,height:`${bh}px`,
  backgroundImage:`url(${JSON.stringify(image)})`,clipPath:`path('${path}')`
 });
}
function translate(x,y){return `translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0)`;}
function place(group,duration=0){
 group.el.style.transition=duration&&!reduceMotion.matches?`transform ${duration}ms cubic-bezier(.22,.8,.25,1)`:'none';
 group.el.style.transform=translate(group.dx,group.dy);
 if(group.members.length===1){
  const p=group.members[0];
  p.el.style.transform=`${translate(p.tx,p.ty)} rotate(${group.angle.toFixed(1)}deg) scale(${group.lift})`;
 }
}
function updateBounds(group){
 const left=Math.min(...group.members.map(p=>p.tx+margin));
 const top=Math.min(...group.members.map(p=>p.ty+margin));
 const right=Math.max(...group.members.map(p=>p.tx+margin+cellW));
 const bottom=Math.max(...group.members.map(p=>p.ty+margin+cellH));
 const headerBottom=root.querySelector("header")?.getBoundingClientRect?.().bottom||0;
 const covered=Math.max(0,headerBottom-(stage.getBoundingClientRect?.().top||0));
 group.bounds={left:-left,top:covered-top,right:W-right,bottom:H-bottom};
}
function limit(group,dx,dy){
 const {left,top,right,bottom}=group.bounds;
 return [clamp(dx,left,right),clamp(dy,top,bottom)];
}
function scatter(group){
 if(group.locked||!group.bounds)return;
 const rangeX=W*(W<680?.34:.22),rangeY=H*(H<550?.32:.27);
 for(let attempt=0;attempt<12;attempt++){
  [group.dx,group.dy]=limit(group,rnd(-rangeX,rangeX),rnd(-rangeY,rangeY));
  if(Math.hypot(group.dx,group.dy)>Math.min(cellW,cellH)*.7)break;
 }
 group.angle=group.members.length===1?rnd(-7,7):0;
 place(group,850);
}
function layout(preserve=false){
 if(!active)return;
 const oldW=W||1,oldH=H||1;
 W=stage.clientWidth;H=stage.clientHeight;if(!W||!H)return;
 const rawRatio=Number(root.dataset.imageAspect)||1.6;
 const aspect=rawRatio>0?rawRatio:1.6;
 const headerBottom=root.querySelector("header")?.getBoundingClientRect?.().bottom||0;
 const covered=Math.max(0,headerBottom-(stage.getBoundingClientRect?.().top||0));
 const usableH=Math.max(1,H-covered);
 bw=Math.min(W,usableH*aspect);
 bh=bw/aspect;bx=(W-bw)/2;by=covered+(usableH-bh)/2;
 cellW=bw/cols;cellH=bh/rows;margin=Math.max(8,Math.min(cellW,cellH)*.28);
 Object.assign(board.style,{width:`${bw}px`,height:`${bh}px`,left:`${bx}px`,top:`${by}px`});
 guideImage.style.backgroundImage=isMystery?'none':`url(${JSON.stringify(image)})`;
 for(const p of pieces){
  picture(p);
  p.el.style.transform=translate(p.tx,p.ty);
 }
 for(const group of groups){
  updateBounds(group);
  if(group.locked||!preserve){group.dx=0;group.dy=0;}
  else [group.dx,group.dy]=limit(group,group.dx*W/oldW,group.dy*H/oldH);
  updateFace(group);
  place(group);
 }
}
function status(){
 const fitted=pieces.filter(p=>p.group.locked).length;
 const joined=pieces.length-groups.size;
 const solved=fitted===pieces.length;
 const heading=root.querySelector('#fv-art-puzzle-title');
 heading.textContent=isMystery&&!solved?'Mystery puzzle':title;
 complete.querySelector('strong').textContent=isMystery&&solved?title:'Artwork restored';
 progress.textContent=solved?`${fitted} pieces fitted · Complete`:`${fitted} of ${pieces.length} fitted · ${joined} ${joined===1?"join":"joins"}`;
 complete.hidden=!solved;
 root.classList.toggle('fv-art-puzzle-solved',solved);
}
function select(p){
 selected?.group.el.classList.remove('fv-puzzle-selected');
 selected=p;
 selected?.group.el.classList.add('fv-puzzle-selected');
}
function findJoin(group,tolerance){
 let closest=null;
 let distance=tolerance;
 for(const p of group.members){
  const neighbors=[p.c>0?pieces[p.r*cols+p.c-1]:null,p.c+1<cols?pieces[p.r*cols+p.c+1]:null,
   p.r>0?pieces[(p.r-1)*cols+p.c]:null,p.r+1<rows?pieces[(p.r+1)*cols+p.c]:null];
  for(const neighbor of neighbors){
   if(!neighbor||neighbor.group===group)continue;
   const other=neighbor.group;
   const gap=Math.hypot(group.dx-other.dx,group.dy-other.dy);
   if(gap<distance){closest=other;distance=gap;}
  }
 }
 return closest;
}
function merge(group,other){
 const focused=document.activeElement;
 group.members.push(...other.members);
 for(const p of other.members){
  p.group=group;
  p.el.style.transform=translate(p.tx,p.ty);
  group.el.append(p.el);
  if(p.el===focused)p.el.focus({preventScroll:true});
 }
 if(other.el.classList.contains('fv-puzzle-selected'))group.el.classList.add('fv-puzzle-selected');
 other.el.remove();
 groups.delete(other);
}
function snap(p,tolerance){
 const moving=p.group;
 const target=findJoin(moving,tolerance);
 const boardDistance=Math.hypot(moving.dx,moving.dy);
 if(!target&&boardDistance>=tolerance)return false;
 const fromX=moving.dx,fromY=moving.dy;
 const fitBoard=boardDistance<tolerance&&(!target||boardDistance<=Math.hypot(fromX-target.dx,fromY-target.dy));
 const group=fitBoard||!target?moving:target;
 if(group!==moving)merge(group,moving);
 if(fitBoard||group.locked){group.locked=true;group.dx=0;group.dy=0;}
 // Catch other edges already aligned with the new cluster.
 let aligned;
 while((aligned=findJoin(group,.8))){
  if(aligned.locked){group.locked=true;group.dx=0;group.dy=0;}
  merge(group,aligned);
 }
 group.angle=0;group.lift=1;
 group.el.classList.remove('fv-puzzle-dragging','fv-puzzle-magnetic');
 group.el.classList.toggle('fv-puzzle-locked',group.locked);
 group.el.style.zIndex=group.locked?'2':'';
 for(const member of group.members)member.el.tabIndex=group.locked?-1:0;
 updateBounds(group);
 updateFace(group);
 place(group);
 if(!reduceMotion.matches){
  group.el.getAnimations().forEach(effect=>effect.cancel());
  const stepX=clamp(fromX-group.dx,-24,24),stepY=clamp(fromY-group.dy,-24,24);
  group.el.animate([
   {transform:translate(group.dx+stepX*.45,group.dy+stepY*.45)},
   {offset:.58,transform:translate(group.dx-stepX*.13,group.dy-stepY*.13)},
   {transform:translate(group.dx,group.dy)}
  ],{duration:230,easing:'cubic-bezier(.2,.8,.26,1)'});

 }
 soundClick();
 try{navigator.vibrate?.(12);}catch(_){}
 status();
 saveProgress();
 return true;
}
function restore(entries){
 for(const entry of entries){
  const group=pieces[entry.members[0]].group;
  for(const index of entry.members.slice(1))merge(group,pieces[index].group);
  group.locked=entry.locked;
  group.angle=entry.members.length===1?clamp(entry.angle,-8,8):0;
  updateBounds(group);
  [group.dx,group.dy]=group.locked?[0,0]:limit(group,entry.x*W,entry.y*H);
  group.el.classList.toggle('fv-puzzle-locked',group.locked);
  if(group.locked){
   group.el.style.zIndex='2';
   for(const piece of group.members)piece.el.tabIndex=-1;
  }
  updateFace(group);
  place(group);
 }
}
function start({src,artTitle,artId,aspect,mystery=false,onReveal=null}={}){
 if(!src||!/^https:\/\//.test(src)&&!/^data:image\//.test(src)&&!/^blob:/.test(src))return false;
 if(active)close();
 isMystery=mystery;reveal=onReveal;
 artworkId=typeof artId==='string'?(mystery?'mystery:':'')+artId:'';
 image=src;title=artTitle||'Untitled artwork';root.dataset.imageAspect=Number.isFinite(aspect)&&aspect>0?aspect:'';
 root.setAttribute('aria-label',mystery?'Mystery artwork puzzle':'Artwork jigsaw puzzle');
 root.querySelector('[data-puzzle=reveal]').textContent=mystery?'Reveal artwork':'View painting';
 viewer.querySelector('#fv-art-viewer-img')?.setAttribute('aria-hidden','true');
 root.hidden=false;active=true;viewer.classList.add('fv-art-puzzle-active');
 const count=savedProgress(artworkId)?.count||48;
 build(count);
 root.querySelector('[data-puzzle=exit]')?.focus({preventScroll:true});
 return true;
}
function build(count,resume=true){
 if(!active)return;
 currentCount=layouts[count]?count:48;
 level.value=String(currentCount);
 readyToSave=false;
 if(animation)cancelAnimationFrame(animation);animation=0;drag=null;selected=null;
 [cols,rows]=layouts[currentCount];
 pile.replaceChildren();groups.clear();pieces=[];complete.hidden=true;root.classList.remove('fv-art-puzzle-solved');
 for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){
  const el=document.createElement('div');el.className='fv-art-puzzle-piece';el.tabIndex=0;
  el.setAttribute('role','button');el.setAttribute('aria-keyshortcuts','ArrowUp ArrowDown ArrowLeft ArrowRight Enter');el.setAttribute('aria-label',`Puzzle piece ${r*cols+c+1} of ${rows*cols}; drag to position`);
  const p={r,c,el,tx:0,ty:0};
  el.dataset.puzzlePiece=String(pieces.length);pieces.push(p);makeGroup(p);
 }
 const version=++startVersion;
 layout(false);
 const entries=resume?savedBoard(readArtwork(artworkId),currentCount):null;
 if(entries&&W&&H){
  root.classList.remove('fv-puzzle-intact');
  restore(entries);
  readyToSave=true;
  status();
  saveProgress();
  return;
 }
 if(isMystery){
  root.classList.remove('fv-puzzle-intact');
  for(const group of groups)scatter(group);
  readyToSave=true;
  status();saveProgress();return;
 }
 root.classList.add('fv-puzzle-intact');
 status();
 // First render is the complete artwork. The pieces then disperse into a puzzle.
 setTimeout(()=>{
  if(!active||version!==startVersion)return;
  root.classList.remove('fv-puzzle-intact');
  for(const group of groups)scatter(group);
  readyToSave=true;
  saveProgress();
 },reduceMotion.matches?0:1100);
}
function close(){
 if(!active)return;
 saveProgress();
 active=false;readyToSave=false;startVersion++;drag=null;
 if(animation)cancelAnimationFrame(animation);animation=0;
 root.hidden=true;viewer.classList.remove('fv-art-puzzle-active');pile.replaceChildren();groups.clear();pieces=[];selected=null;
 viewer.querySelector('#fv-art-viewer-img')?.setAttribute('aria-hidden','false');
 viewer.dispatchEvent(new Event('fervor:puzzle-close'));
 const button=viewer.querySelector(isMystery?'[data-view="mystery-puzzle"]':'[data-view="puzzle"]');
 button?.focus({preventScroll:true});reveal=null;isMystery=false;
}
const pieceFrom=e=>{
 const el=e.target.closest('.fv-art-puzzle-piece');if(!el)return null;
 return pieces[Number(el.dataset.puzzlePiece)]||null;
};
function stopMotion(){
 cancelAnimationFrame(animation);
 animation=0;
}
function snapDistance(){return Math.min(42,Math.max(7,Math.min(cellW,cellH)*.28));}
stage.addEventListener('pointerdown',e=>{
 if(!active||drag||e.button!==0||root.classList.contains('fv-puzzle-intact'))return;
 const p=pieceFrom(e);
 select(p);
 if(!p||p.group.locked||!p.group.bounds)return;
 e.preventDefault();
 primeSound();
 stopMotion();
 const group=p.group;
 // Pick up the piece from its visible position during the opening scatter.
 const transform=getComputedStyle(group.el).transform;
 const matrix=new DOMMatrixReadOnly(transform==='none'?undefined:transform);
 group.dx=matrix.m41;group.dy=matrix.m42;
 group.el.getAnimations().forEach(effect=>effect.cancel());
 group.lift=reduceMotion.matches?1:1.035;
 const now=performance.now();
 drag={p,id:e.pointerId,sx:e.clientX,sy:e.clientY,x:group.dx,y:group.dy,lx:e.clientX,ly:e.clientY,lt:now,vx:0,vy:0};
 group.el.style.zIndex='25';
 group.el.classList.add('fv-puzzle-dragging');
 stage.setPointerCapture(e.pointerId);
 place(group);
});
stage.addEventListener('pointermove',e=>{
 if(!drag||drag.id!==e.pointerId)return;
 const d=drag,group=d.p.group,now=performance.now(),dt=Math.max(8,now-d.lt);
 d.vx=d.vx*.45+((e.clientX-d.lx)/dt)*.55;
 d.vy=d.vy*.45+((e.clientY-d.ly)/dt)*.55;
 d.lx=e.clientX;d.ly=e.clientY;d.lt=now;
 [group.dx,group.dy]=limit(group,d.x+e.clientX-d.sx,d.y+e.clientY-d.sy);
 const magnet=snapDistance();
 const target=findJoin(group,magnet);
 const near=Math.hypot(group.dx,group.dy);
 const magnetic=!!target||near<magnet;
 group.el.classList.toggle('fv-puzzle-magnetic',magnetic);
 if(magnetic){
  const dx=(target?.dx||0)-group.dx,dy=(target?.dy||0)-group.dy;
  group.dx+=dx*.2;group.dy+=dy*.2;
 }
 group.lift=reduceMotion.matches||magnetic?1:1.035;
 group.angle=reduceMotion.matches?0:clamp(d.vx*3.2,-8,8);
 place(group);
 if(reduceMotion.matches||magnetic)return;
 const reach=Math.min(cellW,cellH)*.66;
 for(const other of groups){
  if(other===group||other.locked)continue;
  const dx=other.members[0].tx+other.dx-d.p.tx-group.dx;
  const dy=other.members[0].ty+other.dy-d.p.ty-group.dy;
  const distance=Math.hypot(dx,dy);
  if(distance<=1||distance>=reach)continue;
  const push=(1-distance/reach)*Math.min(6,Math.hypot(d.vx,d.vy)*3);
  [other.dx,other.dy]=limit(other,other.dx+dx/distance*push,other.dy+dy/distance*push);
  place(other,180);
 }
});
function release(e){
 if(!drag||drag.id!==e.pointerId)return;
 const d=drag,p=d.p,group=p.group;
 drag=null;
 group.lift=1;
 group.el.classList.remove('fv-puzzle-dragging','fv-puzzle-magnetic');
 const tolerance=snapDistance();
 if(e.type==='pointerup'&&snap(p,tolerance))return;
 group.el.style.zIndex='';
 saveProgress();
 if(reduceMotion.matches||e.type!=='pointerup'){group.angle=0;place(group);return;}
 let vx=clamp(d.vx*12,-19,19),vy=clamp(d.vy*12,-19,19);
 const move=()=>{
  vx*=.83;vy*=.83;
  [group.dx,group.dy]=limit(group,group.dx+vx,group.dy+vy);
  group.angle*=.78;
  place(group);
  if(snap(p,tolerance*.55))return;
  if(Math.abs(vx)+Math.abs(vy)>.12)animation=requestAnimationFrame(move);
  else{group.angle=0;place(group);saveProgress();}
 };
 animation=requestAnimationFrame(move);
}
stage.addEventListener('pointerup',release);
stage.addEventListener('pointercancel',release);
stage.addEventListener('keydown',e=>{
 const p=pieceFrom(e);
 if(!p||p.group.locked||!p.group.bounds||root.classList.contains('fv-puzzle-intact'))return;
 const group=p.group;
 const step=Math.max(3,Math.min(9,snapDistance()*.65));
 const dx=e.key==='ArrowRight'?step:e.key==='ArrowLeft'?-step:0;
 const dy=e.key==='ArrowDown'?step:e.key==='ArrowUp'?-step:0;
 if(dx||dy){
  e.preventDefault();
  stopMotion();
  select(p);
  [group.dx,group.dy]=limit(group,group.dx+dx,group.dy+dy);
  group.angle=0;
  place(group);
  saveProgress();
 }
 if(e.key==='Enter'||e.code==='Space'){
  e.preventDefault();
  stopMotion();
  select(p);
  primeSound();
  snap(p,snapDistance());
 }
});
root.addEventListener('click',e=>{
 const action=e.target.closest('[data-puzzle]')?.dataset.puzzle;if(!action)return;
 switch(action){
  case'exit':close();break;
  case'reveal':{
   if(!active||complete.hidden)break;
   const show=reveal;
   close();show?.();break;
  }
  case'restart':build(currentCount,false);break;
  case'shuffle':if(!drag&&!root.classList.contains('fv-puzzle-intact')){stopMotion();for(const group of groups)scatter(group);saveProgress();}break;
  case'sound':muted=!muted;soundButton.setAttribute('aria-pressed',String(!muted));soundButton.innerHTML=artworkIcon(muted?'mute':'sound');soundButton.title=muted?'Sound off':'Sound on';break;
  case'hint':{
   const p=selected&&!selected.group.locked?selected:pieces.find(x=>!x.group.locked);if(!p)break;
   select(p);const marker=document.createElement('div');marker.className='fv-art-puzzle-target-flash';
   marker.style.cssText=`left:${p.tx+margin}px;top:${p.ty+margin}px;width:${cellW}px;height:${cellH}px`;
   stage.append(marker);setTimeout(()=>marker.remove(),1600);break;
  }
 }
});
level.addEventListener('change',()=>{if(active){const next=Number(level.value);saveProgress();build(next);}});
window.addEventListener('pagehide',saveProgress);
document.addEventListener('visibilitychange',()=>{if(document.hidden)saveProgress();});
window.addEventListener('resize',()=>{if(!active)return;clearTimeout(resizeTimer);resizeTimer=setTimeout(()=>{if(drag)release({pointerId:drag.id,type:'pointercancel'});stopMotion();layout(true);},120);});
window.FervorArtPuzzle={start,close,savedProgress,active:()=>active,debug:()=>({active,count:pieces.length,locked:pieces.filter(p=>p.group.locked).length,groups:groups.size,pieces:pieces.map(p=>({r:p.r,c:p.c,x:p.tx+p.group.dx,y:p.ty+p.group.dy,tx:p.tx,ty:p.ty,locked:p.group.locked,group:p.group.members[0].r*cols+p.group.members[0].c})),soundOn:!muted})};
})();
