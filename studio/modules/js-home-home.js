
(()=>{
 const $=id=>document.getElementById(id),home=$('fervor-home');
 function enterEditor(){window.FervorFocus?.exit?.();home.hidden=true;document.body.classList.remove('fervor-home-open');window.scrollTo(0,0);}
 function goHome(){window.FervorFocus?.exit?.();document.body.classList.add('fervor-home-open');home.hidden=false;window.scrollTo(0,0);}
 const guide=$('fv-home-guide-drawer'),guideLink=$('fv-home-guide');
 function setGuide(open){
  guide.hidden=!open;
  guideLink.setAttribute('aria-expanded',String(open));
  home.classList.toggle('fv-home-panel-open',open);
  if(open){
   const heading=guide.querySelector('h2');
   heading.tabIndex=-1;
   heading.focus({preventScroll:true});
   guide.scrollIntoView({block:'nearest'});
  }
 }
 function showFiles(e){setGuide(false);window.FervorFileBrowser.show(e.currentTarget);}
 $('fv-home-continue').addEventListener('click',async()=>{
  await window.FervorDocs.ensureTabs();setGuide(false);enterEditor();
 });
 $('fv-home-recent-projects').addEventListener('click',async e=>{
  setGuide(false);
  const button=e.currentTarget;
  button.disabled=true;
  try{await window.FervorFileBrowser.openLast(button);}
  finally{button.disabled=false;}
 });
 // Home's Open Artwork enters Stitch directly. Importing a file remains
 // available from Stitch's Add Image control and the Files drawer.
 function openStitchArtwork(){
  enterEditor();
  window.FervorWorkspace?.goToEditor?.();
  window.FervorWorkspace?.goToStage?.('create');
 }
 $('fv-home-open-artwork').addEventListener('click',openStitchArtwork);
 for(const id of ['fv-home-files','fv-header-files'])$(id).addEventListener('click',showFiles);
 guideLink.addEventListener('click',()=>{if(window.FervorHelp){window.FervorHelp.open('',guideLink);return;}goHome();setGuide(guide.hidden);});
 $('fv-home-guide-close').addEventListener('click',()=>{setGuide(false);guideLink.focus({preventScroll:true});});
 home.querySelectorAll('[data-fv-home-stage]').forEach(button=>button.addEventListener('click',async()=>{
  await window.FervorDocs.ensureTabs();
  setGuide(false);enterEditor();window.FervorWorkspace.goToStage(button.dataset.fvHomeStage);
 }));
 document.addEventListener('keydown',event=>{
  if(event.key!=='Escape'||event.defaultPrevented||guide.hidden||home.hidden||window.FervorArtPuzzle?.active())return;
  setGuide(false);event.preventDefault();guideLink.focus({preventScroll:true});
 });
 $('fv-header-home').addEventListener('click',()=>{setGuide(false);goHome();});

 // For existing sessions, the editor still loads its sample so the stitch canvas is ready immediately.
 // Ambient tiles now form a loose cursor-following constellation with slight randomness,
 // so they feel playful and responsive rather than mechanically pinned.
 const fvPixels=[...home.querySelectorAll('.fv-home-color')];
 const fvReduced=matchMedia('(prefers-reduced-motion: reduce)');
 const fvFinePointer=matchMedia('(hover: hover) and (pointer: fine)');
 const fvCell=25;
 const fvRandom=(a,b)=>Math.floor(a+Math.random()*(b-a+1));
 const fvOccupied=new Map();
 const fvFollowers=fvPixels.slice(0,Math.min(5,fvPixels.length));
 const fvFollowerMeta=new Map();
 const fvColorPalette=['#E99FB5','#EEA3A0','#EFC08A','#E4C67F','#A8CE92','#91C9AC','#8DC8C5','#99B9DE','#B3A9DF','#CBA7D2'];
 let fvPointerActive=false,fvLastPoint=null,fvFollowPending=false,fvLastFollow=0,fvFollowTimer=null;
 const fvClamp=(n,min,max)=>Math.max(min,Math.min(max,n));
 function fvHeroRect(){
  const r=home.querySelector('.fv-home-main').getBoundingClientRect(),h=home.getBoundingClientRect();
  return {left:r.left-h.left-7,top:r.top-h.top-7,right:r.right-h.left+7,bottom:r.bottom-h.top+7};
 }
 function fvValidCell(x,y,el,spacing=1.15){
  if(x<0||y<0||x+fvCell>home.clientWidth||y+fvCell>home.offsetHeight)return false;
  const block=fvHeroRect();
  if(x+fvCell>block.left&&x<block.right&&y+fvCell>block.top&&y<block.bottom)return false;
  return [...fvOccupied.entries()].every(([other,p])=>other===el||Math.hypot(p.x-x,p.y-y)>=fvCell*spacing);
 }
 function fvCursorOutsideHero(px,py){
  const b=fvHeroRect(),gap=fvCell*3;
  if(!(px>b.left-gap&&px<b.right+gap&&py>b.top-gap&&py<b.bottom+gap))return {x:px,y:py};
  const ds=[{v:Math.abs(px-b.left),x:b.left-gap,y:py},{v:Math.abs(px-b.right),x:b.right+gap,y:py},{v:Math.abs(py-b.top),x:px,y:b.top-gap},{v:Math.abs(py-b.bottom),x:px,y:b.bottom+gap}];
  ds.sort((a,b)=>a.v-b.v);
  return {x:ds[0].x,y:ds[0].y};
 }
 function fvPlacePixel(el){
  const cols=Math.max(1,Math.floor(home.clientWidth/fvCell));
  const rows=Math.max(1,Math.floor(home.offsetHeight/fvCell));
  let choice=null;
  for(let t=0;t<450;t++){
   const x=fvRandom(0,cols-1)*fvCell,y=fvRandom(0,rows-1)*fvCell;
   if(fvValidCell(x,y,el,1.55)){choice={x,y};break;}
  }
  if(!choice){el.style.display='none';fvOccupied.delete(el);return;}
  el.style.display='block';el.style.left=choice.x+'px';el.style.top=choice.y+'px';
  fvOccupied.set(el,choice);
 }
 function fvSeedPixels(){
  fvOccupied.clear();
  fvPixels.forEach((el,i)=>{
   el.classList.remove('fv-follow');
   fvPlacePixel(el);
   el.style.backgroundColor=fvColorPalette[i%fvColorPalette.length];
   if(fvFollowers.includes(el))fvFollowerMeta.set(el,{
    angle:(Math.PI*2/fvFollowers.length)*i + Math.random()*0.7,
    radius:fvCell*(2+Math.random()*2.4),
    jx:(Math.random()-.5)*fvCell*1.4,
    jy:(Math.random()-.5)*fvCell*1.4,
    updated:performance.now(),nextColor:performance.now()+2900+Math.random()*3000,
    colorIndex:i%fvColorPalette.length
   });
   if(!fvReduced.matches){
    el.style.setProperty('--fv-glow-duration',(13+Math.random()*9).toFixed(2)+'s');
    el.style.setProperty('--fv-glow-delay',(-Math.random()*17).toFixed(2)+'s');
    if(fvFollowers.includes(el)){
     const duration=7+Math.random()*3;
     el.style.setProperty('--fv-light-follow-duration',duration.toFixed(2)+'s');
     el.style.setProperty('--fv-light-follow-delay',(-Math.random()*duration).toFixed(2)+'s');
    }
   }
  });
 }
 function fvScheduleFollow(){
  if(fvFollowPending)return;
  fvFollowPending=true;
  const delay=Math.max(0,120-(performance.now()-fvLastFollow));
  fvFollowTimer=setTimeout(()=>{
   fvFollowPending=false;fvFollowTimer=null;
   requestAnimationFrame(()=>{fvLastFollow=performance.now();fvFollowCursor();});
  },delay);
 }
 function fvUpdateFollowerMeta(el,i){
  const now=performance.now();
  let meta=fvFollowerMeta.get(el);
  if(!meta){
   meta={angle:(Math.PI*2/fvFollowers.length)*i,radius:fvCell*2.2,jx:0,jy:0,updated:0,nextColor:0,colorIndex:i%fvColorPalette.length};
   fvFollowerMeta.set(el,meta);
  }
  if(now-meta.updated>170){
   meta.updated=now;
   meta.angle += (Math.random()-.5)*0.45;
   meta.radius=fvClamp(meta.radius + (Math.random()-.5)*fvCell*0.42, fvCell*1.8, fvCell*3.8);
   meta.jx=(Math.random()-.5)*fvCell*1.25;
   meta.jy=(Math.random()-.5)*fvCell*1.25;
  }
  if(now>=meta.nextColor){
   meta.colorIndex=(meta.colorIndex+(Math.random()<.5?1:fvColorPalette.length-1))%fvColorPalette.length;
   meta.nextColor=now+3400+Math.random()*3200;
   el.style.backgroundColor=fvColorPalette[meta.colorIndex];
   el.style.setProperty('--fv-follow-duration',(7+Math.random()*3).toFixed(2)+'s');
   el.style.setProperty('--fv-follow-delay',(-Math.random()*3).toFixed(2)+'s');
  }
  return meta;
 }
 function fvPlaceFollower(el,meta,cursor,previous,relocate=false){
  const targetX=cursor.x+Math.cos(meta.angle)*meta.radius+meta.jx;
  const targetY=cursor.y+Math.sin(meta.angle)*meta.radius+meta.jy;
  const prefX=Math.round(targetX/fvCell),prefY=Math.round(targetY/fvCell);
  for(let ring=0;ring<=15;ring++){
   for(let dy=-ring;dy<=ring;dy++)for(let dx=-ring;dx<=ring;dx++){
    if(Math.max(Math.abs(dx),Math.abs(dy))!==ring)continue;
    const x=(prefX+dx)*fvCell,y=(prefY+dy)*fvCell;
    if(relocate&&previous?.x===x&&previous.y===y)continue;
    if(!fvValidCell(x,y,el,1.05))continue;
    el.style.display='block';el.classList.add('fv-follow');
    el.style.left=x+'px';el.style.top=y+'px';
    fvOccupied.set(el,{x,y});
    return;
   }
  }
  if(previous)fvOccupied.set(el,previous);
 }
 function fvFollowCursor(){
  if(!fvPointerActive||!fvLastPoint||fvReduced.matches||!fvFinePointer.matches)return;
  const cursor=fvCursorOutsideHero(fvLastPoint.x,fvLastPoint.y);
  const prior=fvFollowers.map(el=>fvOccupied.get(el));
  fvFollowers.forEach(el=>fvOccupied.delete(el));
  fvFollowers.forEach((el,i)=>fvPlaceFollower(el,fvUpdateFollowerMeta(el,i),cursor,prior[i]));
 }
 function fvMoveFadedFollower(el){
  const meta=fvFollowerMeta.get(el),previous=fvOccupied.get(el);
  if(!meta||!fvPointerActive||!fvLastPoint||fvReduced.matches||!fvFinePointer.matches)return;
  meta.angle+=(Math.random()<.5?-1:1)*(.7+Math.random()*.9);
  meta.radius=fvCell*(2+Math.random()*2.4);
  fvPlaceFollower(el,meta,fvCursorOutsideHero(fvLastPoint.x,fvLastPoint.y),previous,true);
 }
 fvSeedPixels();
 if(!fvReduced.matches){
  fvPixels.forEach(el=>el.addEventListener('animationiteration',event=>{
   if(!document.body.classList.contains('fervor-home-open'))return;
   if(event.animationName==='fv-light-cursor-fade'&&el.classList.contains('fv-follow')){
    fvMoveFadedFollower(el);
   }else if(!(fvPointerActive&&fvFollowers.includes(el))){
    fvPlacePixel(el);
    el.style.backgroundColor=fvColorPalette[Math.floor(Math.random()*fvColorPalette.length)];
   }
  }));
  if(fvFinePointer.matches){
   home.addEventListener('pointermove',event=>{
    if(event.pointerType!=='mouse'&&event.pointerType!=='pen')return;
    const rect=home.getBoundingClientRect();
    fvLastPoint={x:event.clientX-rect.left,y:event.clientY-rect.top};
    if(!fvPointerActive){fvPointerActive=true;fvFollowers.forEach(el=>el.classList.add('fv-follow'));}
    fvScheduleFollow();
   },{passive:true});
   home.addEventListener('pointerleave',()=>{
    fvPointerActive=false;fvLastPoint=null;
    if(fvFollowTimer!==null){clearTimeout(fvFollowTimer);fvFollowTimer=null;fvFollowPending=false;}
    fvFollowers.forEach(el=>el.classList.remove('fv-follow'));
    if(document.body.classList.contains('fervor-home-open'))fvSeedPixels();
   },{passive:true});
  }
 }
 window.addEventListener('resize',()=>{if(document.body.classList.contains('fervor-home-open'))fvSeedPixels();},{passive:true});

})();
