/* Bay’s workspace controller. Originals and edit settings live in separate IndexedDB stores. */
(() => {
 'use strict';
 const $=id=>document.getElementById('bay-'+id);
 const root=document.getElementById('fervor-bay'), D=window.FervorBayDevelop, db=window.FervorBayStorage;
 const icon=(name,size)=>window.FervorIcon(name,size);
 const photos='3fr ari arw avif bay bmp cap cr2 cr3 crw dcr dcs dng drf eip erf fff gif gpr heic heif hif iiq j2c jp2 jpeg jpe jfif jpg jxl k25 kdc mdc mef mos mrw nef nrw orf pef png psb psd ptx pxn raf raw rw2 rwl sr2 srf srw tif tiff webp x3f'.split(' ');
 const movies='3g2 3gp 3gpp avchd avi dv m2t m2ts m4v mkv mod mov mp4 mpe mpeg mpg mts mxf tod webm'.split(' ');
 const videoType={mov:'video/quicktime',m4v:'video/mp4',avi:'video/x-msvideo',webm:'video/webm',mpeg:'video/mpeg',mpg:'video/mpeg'};
 const collections=[
  ['all','All photos & videos','library',p=>!p.deleted],['recent','Recently added','clock',p=>!p.deleted&&Date.now()-p.added<30*86400000],
  ['edits','Recent edits','adjust',p=>!p.deleted&&p.edited],['rated','Rated','star',p=>!p.deleted&&p.rating>0],
  ['flagged','Flagged','flag',p=>!p.deleted&&p.flag],['deleted','Recently deleted','delete',p=>p.deleted]
 ];
 const id=()=>crypto.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2);
 const elt=(tag,cls,value)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(value!=null)n.textContent=value;return n;};
 const btn=(label,action,mark)=>{const n=elt('button','',label);n.type='button';if(mark)n.insertAdjacentHTML('afterbegin',icon(mark,15));n.onclick=action;return n;};
 const message=e=>e?.message||String(e);
 const hasApi=()=>/^https?:$/.test(location.protocol)&&['localhost','127.0.0.1','[::1]'].includes(location.hostname);
 const date=n=>new Date(n).toLocaleDateString();
 const ratios={free:0,'1:1':1,'3:2':1.5,'4:3':4/3,'4:5':.8,'16:9':16/9};
 const modes={'mac-developed':'Developed by macOS','camera-preview':'Embedded camera JPEG preview','converted-video':'Converted for playback','mac-image':'Decoded by macOS',browser:'Decoded by browser','raw-developed':'RAW developed · full resolution (8-bit RGB)'};
 let items=[],albums=[],libraryReady,selected=null,source=null,videoUrl='',loadToken=0,view='grid',panel='edit',collection='all';
 let mixerChannel='red',brushSize=3,cloneOrigin,stroke,cropDrag,clipboard,renderJob,noteTimer,loading=false;
 const picture=$('preview'), wrap=$('canvas-wrap'), cropBox=$('crop-box'), video=$('video');
 const stage=$('stage'),before=$('original'),sample=document.createElement('canvas');
 const history=new WeakMap();
 let readyTimer,renderKey='',pan,hand=false,space=false,beforeOnly=false,clips={shadows:false,highlights:false};
 let showInspector=true,showFilmstrip=true,grid=true;
 try{grid=localStorage.getItem('fervor_bay_grid')!=='off';}catch(_){}
 const active=()=>items.find(p=>p.id===selected);
 const isPhoto=p=>p?.kind==='photo'&&!p.error;
 const note=(value,wait=4200)=>{
  clearTimeout(noteTimer);$('status').textContent=value;$('status').hidden=!value;
  if(value&&wait)noteTimer=setTimeout(()=>$('status').hidden=true,wait);
 };
 function storageError(e){note('Bay could not save to this browser. '+message(e),8000);}
 function ready(){
  if(!libraryReady)libraryReady=Promise.all([db.catalog(),db.albums()]).then(([catalog,groups])=>{items=catalog;albums=groups;paintLibrary();}).catch(e=>{libraryReady=null;throw e;});
  return libraryReady;
 }
 const pendingWrites=new Set();let lastWriteError=null;
 function save(item, edited=false){
  if(edited){item.edited=Date.now();rememberEdit(item);}
  window.FervorPersistence?.dirty('bay',item.id);lastWriteError=null;let promise=db.update(D.copy(item));if(window.FervorPersistence)promise=window.FervorPersistence.track('bay',promise,item.id);pendingWrites.add(promise);promise.then(()=>pendingWrites.delete(promise),error=>{pendingWrites.delete(promise);lastWriteError=error;});return promise.catch(storageError);
 }
 function currentFilter(){
  const match=collections.find(c=>c[0]===collection);
  return match?match[3]:p=>!p.deleted&&p.albumIds.includes(collection);
 }
 function visible(){
  const query=$('search').value.trim().toLowerCase(),sort=$('sort').value;
  return items.filter(currentFilter()).filter(p=>(p.name+' '+p.ext).toLowerCase().includes(query)).sort((a,b)=>{
   if(sort==='name')return a.name.localeCompare(b.name,undefined,{numeric:true});
   if(sort==='rating')return b.rating-a.rating||b.added-a.added;
   return collection==='edits'?(b.edited||0)-(a.edited||0):b.added-a.added;
  });
 }
 function duration(value){
  const n=Math.floor(value||0);
  return Math.floor(n/60)+':'+String(n%60).padStart(2,'0');
 }
 function sideItem(key,title,mark,count){
  const n=btn('',()=>chooseCollection(key),mark);
  n.setAttribute('aria-pressed',String(collection===key));
  n.append(elt('span','',title),elt('span','bay-count',count));
  return n;
 }
 function tile(p){
  const n=btn('',()=>select(p.id));
  n.className='bay-tile'+(p.id===selected?' selected':'');n.setAttribute('aria-pressed',String(p.id===selected));n.title=p.name;
  n.ondblclick=()=>setView('detail');
  n.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();select(p.id);setView('detail');}};
  const top=elt('span','bay-tile-top'),pic=elt('span','bay-tile-picture'),bottom=elt('span','bay-tile-bottom');
  top.append(elt('span','',p.name),elt('span','',p.ext.toUpperCase()));
  if(p.thumb){const img=elt('img');img.alt='';img.src=p.thumb;img.loading='lazy';pic.append(img);}
  else pic.insertAdjacentHTML('afterbegin',icon(p.error?'info':p.kind==='video'?'play':'bay',25));
  if(p.kind==='video')pic.append(elt('span','bay-duration',duration(p.duration)));
  bottom.append(elt('span','',(p.flag?'⚑ ':'')+'★'.repeat(p.rating)),elt('span','',p.error?'Decode unavailable':p.edited?'Edited':''));
  n.append(top,pic,bottom);return n;
 }
 function syncSelection(){
  const p=active();const prompt=root.querySelector('[data-design-chat=bay]');if(prompt)prompt.hidden=!isPhoto(p)||!!p.deleted;
  for(const [i,n] of [...$('rating').children].entries()){
   n.disabled=!p||!!p.deleted;n.setAttribute('aria-pressed',String((p?.rating||0)>i));
  }
  $('flag').disabled=!p||!!p.deleted;$('flag').setAttribute('aria-pressed',String(!!p?.flag));
  $('export').disabled=!p;$('to-vector').disabled=$('mold-edit').disabled=$('mold-sim').disabled=!isPhoto(p)||p.deleted;
  $('selection').textContent=p?.name||'';
  $('current-photo').hidden=!p;
  $('current-photo').textContent=$('current-photo').title=p?.name||'';
  syncCanvasTools();
  document.querySelectorAll('[data-bay-view=compare]').forEach(n=>n.disabled=!isPhoto(p));
 }
 function paintLibrary(){
  const list=visible();
  $('collections').replaceChildren(...collections.map(([key,title,mark,filter])=>sideItem(key,title,mark,items.filter(filter).length)));
  $('albums').replaceChildren(...albums.map(a=>sideItem(a.id,a.name,'folder',items.filter(p=>!p.deleted&&p.albumIds.includes(a.id)).length)));
  $('library-title').textContent=collections.find(c=>c[0]===collection)?.[1]||albums.find(a=>a.id===collection)?.name||'Library';
  $('library-count').textContent=list.length+(list.length===1?' item':' items');
  $('grid').replaceChildren(...list.map(tile));
  const empty=$('library-empty');
  empty.hidden=!!list.length;
  empty.querySelector('h2').textContent=items.length?'No items in this view':'Import into Bay';
  empty.querySelector('p').textContent=$('search').value?'Try a different search.':'Drop photos, RAW files or videos here.';
  $('filmstrip').replaceChildren(...list.map(p=>{
   const n=btn('',()=>select(p.id));n.title=p.name;n.setAttribute('aria-label',p.name);n.setAttribute('aria-pressed',String(p.id===selected));
   if(p.thumb){const im=elt('img');im.alt='';im.src=p.thumb;n.append(im);}else n.insertAdjacentHTML('beforeend',icon(p.kind==='video'?'play':'bay',18));
   return n;
  }));
  syncSelection();
 }
 function chooseCollection(key){collection=key;$('search').value='';setView('grid');paintLibrary();}
 function select(key){
  const changed=key!==selected;selected=key;cloneOrigin=null;
  if(changed){beforeOnly=false;stage.scrollTo(0,0);}
  const list=visible();
  $('grid').querySelectorAll('.bay-tile').forEach((n,i)=>{const on=list[i]?.id===key;n.classList.toggle('selected',on);n.setAttribute('aria-pressed',String(on));});
  [...$('filmstrip').children].forEach((n,i)=>n.setAttribute('aria-pressed',String(list[i]?.id===key)));
  syncSelection();if(changed&&view!=='grid')loadSelection();
 }
 function stopMedia(){
  loadToken++;
  if(videoUrl){video.pause();video.removeAttribute('src');video.load();URL.revokeObjectURL(videoUrl);videoUrl='';}
  source=null;renderKey='';clearTimeout(readyTimer);video.hidden=true;wrap.hidden=true;$('unavailable').hidden=true;
 }
 function setView(next){
  if(next!=='grid'&&!active()){const first=visible()[0];if(!first){note('Import or select an image to open Develop.');return;}selected=first.id;}
  if(next==='compare'&&!isPhoto(active()))return;
  const previous=view;view=next;
  if(view==='compare'&&panel==='crop')panel='edit';
  root.querySelectorAll('[data-bay-view]').forEach(n=>n.setAttribute('aria-pressed',String(n.dataset.bayView===next)));
  $('gallery').hidden=next!=='grid';$('develop').hidden=next==='grid';updateInspector();
  $('library').hidden=next!=='grid';
  beforeOnly=false;
  if(next==='grid')stopMedia();
  else if(previous==='grid'||!source&&!videoUrl)loadSelection();
  else {renderPanel();scheduleRender();}
  syncSelection();
 }
 function image(blob){
  return new Promise((resolve,reject)=>{
   const im=new Image(),url=URL.createObjectURL(blob);
   im.onload=()=>{URL.revokeObjectURL(url);resolve(im);};
   im.onerror=()=>{URL.revokeObjectURL(url);reject(Error('Image could not be opened.'));};
   im.src=url;
  });
 }
 function readVideo(blob){
  return new Promise((resolve,reject)=>{
   const v=document.createElement('video'),url=URL.createObjectURL(blob);
   const finish=(error,data)=>{
    clearTimeout(timeout);v.onloadeddata=v.onerror=null;v.removeAttribute('src');v.load();URL.revokeObjectURL(url);
    if(error)reject(error);else resolve(data);
   };
   let timeout=setTimeout(()=>finish(Error('Video preview did not load.')),6500);
   v.preload='auto';v.muted=true;v.playsInline=true;
   v.onloadeddata=()=>{try{finish(null,{width:v.videoWidth,height:v.videoHeight,duration:v.duration,thumb:thumb(v,v.videoWidth,v.videoHeight)});}catch(e){finish(e);}};
   v.onerror=()=>finish(Error('Video encoding is unavailable.'));v.src=url;
  });
 }
 function thumb(media,w,h){
  const k=Math.min(1,320/Math.max(w,h)),canvas=document.createElement('canvas');
  canvas.width=Math.max(1,Math.round(w*k));canvas.height=Math.max(1,Math.round(h*k));
  canvas.getContext('2d').drawImage(media,0,0,canvas.width,canvas.height);
  return canvas.toDataURL('image/jpeg',.78);
 }
 // Decode the full sensor image in a same-origin Worker; never silently substitute a thumbnail.
 async function decodeRaw(file){
  if(!/^https?:$/.test(location.protocol))throw Error('Browser RAW decoding requires Studio served over HTTP or HTTPS.');
  const url=new URL('features/raw-1.6.0/index.js',document.baseURI);
  const {default:LibRaw}=await import(url.href);
  const raw=new LibRaw();let timer;
  try{
   const work=(async()=>{
    await raw.open(new Uint8Array(await file.arrayBuffer()),{halfSize:false,outputBps:8,outputColor:1,useCameraWb:true});
    return await raw.imageData();
   })();
   const result=await Promise.race([work,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('RAW decoding timed out.')),180000);})]);
   if(!result)throw Error('RAW decoder returned no pixels.');
   const {width:w,height:h,colors,bits,data}=result;
   if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||w*h>60000000||Math.max(w,h)>16384)throw Error('RAW dimensions exceed the full-resolution canvas limit.');
   if(bits!==8||![1,3].includes(colors)||data.length!==w*h*colors)throw Error('Unsupported RAW pixel layout.');
   const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
   try{
    const ctx=canvas.getContext('2d'),pixels=ctx.createImageData(w,h),out=pixels.data;
    for(let i=0,j=0;i<data.length;i+=colors,j+=4){out[j]=data[i];out[j+1]=data[i+(colors===1?0:1)];out[j+2]=data[i+(colors===1?0:2)];out[j+3]=255;}
    ctx.putImageData(pixels,0,0);
    const rendered=await new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(Error('Could not encode decoded RAW.')),'image/png'));
    return {rendered,width:w,height:h,thumb:thumb(canvas,w,h),mode:'raw-developed'};
   }finally{canvas.width=canvas.height=0;}
  }finally{clearTimeout(timer);raw.dispose();}
 }
 async function decode(blob,ext,kind){
  if(kind==='photo'&&ext==='dng'&&!hasApi())return decodeRaw(blob);
  const browserDecode=async candidate=>{
   if(kind==='video')return readVideo(candidate);
   const im=await image(candidate),width=im.naturalWidth,height=im.naturalHeight;
   if(!width||!height)throw Error('The image has no visible pixels.');
   return {width,height,thumb:thumb(im,width,height)};
  };
  const original=kind==='video'&&!blob.type?new Blob([blob],{type:videoType[ext]||'video/mp4'}):blob;
  try{return {...await browserDecode(original),mode:'browser',rendered:original===blob?null:original};}
  catch {
   if(!hasApi())throw Error('Open FERVOR.app to decode this format. The original is saved.');
   const response=await fetch('/api/bay/decode?ext='+encodeURIComponent(ext),{
    method:'POST',headers:{'Content-Type':'application/octet-stream'},body:blob,signal:AbortSignal.timeout(200000)
   });
   if(!response.ok){
    const data=await response.json().catch(()=>({}));
    throw Error(data.error||'The Mac decoder could not open this file.');
   }
   const rendered=await response.blob(),mode=response.headers.get('X-Fervor-Bay-Decode');
   return {...await browserDecode(rendered),mode,rendered};
  }
 }
 async function addFiles(files){
  if(loading)return note('Bay is still importing files.');
  loading=true;
  let imported=0,unavailable=0,failed=0,first;
  try{
   await ready();
   for(const blob of files){
    const ext=(blob.name.split('.').pop()||'').toLowerCase(),kind=movies.includes(ext)?'video':'photo';
    if(!movies.includes(ext)&&!photos.includes(ext)){failed++;continue;}
    const p={id:id(),name:blob.name,ext,kind,bytes:blob.size,added:Date.now(),rating:0,flag:false,albumIds:[],edit:D.defaults(),versions:[]};
    if(albums.some(a=>a.id===collection))p.albumIds.push(collection);
    note('Importing '+blob.name,0);
    let rendered;
    try{const decoded=await decode(blob,ext,kind);const {rendered:preview,...info}=decoded;rendered=preview;Object.assign(p,info);}
    catch(e){p.error=message(e);unavailable++;}
    try{await db.insert(p,{original:blob,rendered});items.push(p);imported++;first??=p.id;}
    catch(e){failed++;storageError(e);}
   }
   if(first){
    if(collection==='deleted'||!items.some(p=>p.id===first&&currentFilter()(p)))collection='all';
    $('search').value='';selected=first;setView('grid');paintLibrary();
   }
   note('Imported '+imported+(unavailable?' · '+unavailable+' saved with decode unavailable':'')+(failed?' · '+failed+' could not be imported':''),6500);
  }catch(e){storageError(e);}
  finally{loading=false;}
 }
 async function retry(){
  const p=active();if(!p||loading)return;
  loading=true;note('Decoding '+p.name,0);
  try{
   const {original}=await db.media(p.id),{rendered,...info}=await decode(original,p.ext,p.kind);
   const next={...p,...info,error:''};await db.replaceMedia(next,{original,rendered});Object.assign(p,next);
   paintLibrary();loadSelection();note('Decoded '+p.name);
  }catch(e){note(message(e),7000);}
  finally{loading=false;}
 }
 async function loadSelection(){
  stopMedia();
  scheduleRender();
  const p=active(),token=loadToken;
  if(!p)return;
  editHistory(p);
  if(view==='compare'&&!isPhoto(p)){view='detail';setView('detail');return;}
  renderPanel();
  if(p.error){$('unavailable').hidden=false;$('decode-error').textContent=p.error;return;}
  try{
   const media=await db.media(p.id);
   if(token!==loadToken)return;
   if(!media)throw Error('The original file is missing from this browser.');
   const blob=media.rendered||media.original;
   if(p.kind==='video'){videoUrl=URL.createObjectURL(blob);video.src=videoUrl;video.hidden=false;return;}
   const decoded=await image(blob);if(token!==loadToken)return;
   source=decoded;wrap.hidden=false;scheduleRender();
  }catch(e){if(token===loadToken){$('unavailable').hidden=false;$('decode-error').textContent=message(e);}}
 }
 function histogram(pixels){
  const canvas=$('histogram'),ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
  ctx.clearRect(0,0,w,h);
  if(!pixels)return;
  const hist=Array.from({length:3},()=>new Uint32Array(48));
  for(let i=0;i<pixels.length;i+=20)if(pixels[i+3])for(let c=0;c<3;c++)hist[c][Math.min(47,Math.floor(pixels[i+c]*48/256))]++;
  const max=Math.max(1,...hist.flatMap(a=>[...a]));
  hist.forEach((counts,c)=>{
   ctx.strokeStyle=['#f57274','#59c48d','#72a7ff'][c];ctx.lineWidth=1.2;ctx.beginPath();
   counts.forEach((count,i)=>ctx.lineTo(i*w/47,h-2-(h-4)*Math.sqrt(count/max)));ctx.stroke();
  });
 }
 function updateInspector(){
  const visible=view!=='grid'&&showInspector;
  $('inspector').hidden=!visible;
  $('inspector-toggle').disabled=view==='grid';
  $('inspector-toggle').setAttribute('aria-expanded',String(visible));
 }
 function actionState(action,on){
  root.querySelectorAll('[data-bay-action="'+action+'"]').forEach(n=>n.setAttribute('aria-pressed',String(on)));
 }
 function syncCanvasTools(){
  const editable=isPhoto(active()),available=editable&&view!=='grid';
  root.querySelectorAll('[data-bay-action="zoom-in"],[data-bay-action="zoom-out"],[data-bay-action="fit"],[data-bay-action="hand"],#bay-zoom').forEach(n=>n.disabled=!available);
  root.querySelectorAll('[data-bay-panel="crop"],[data-bay-panel="retouch"]').forEach(n=>n.disabled=!editable);
  actionState('hand',hand);actionState('grid',grid);actionState('filmstrip',showFilmstrip);
  stage.classList.toggle('show-grid',grid);
  $('gallery').classList.toggle('show-grid',grid);$('filmstrip').hidden=!showFilmstrip;
 }
 function geometry(){
  const e=beforeOnly?D.defaults():active().edit;
  return D.geometry(source.naturalWidth,source.naturalHeight,e,panel==='crop');
 }
 function fitScale(g){
  const available=Math.max(30,(stage.clientWidth-(view==='compare'?56:40))/(view==='compare'?2:1));
  return Math.min(1,available/g.w,Math.max(28,stage.clientHeight-40)/g.h);
 }
 function setLayout(){
  if(root.hidden||!stage.clientWidth||!source||view==='grid')return;
  const g=geometry(),zoom=$('zoom').value;
  stage.classList.toggle('is-zoomed',zoom!=='fit');
  stage.classList.toggle('can-pan',zoom!=='fit'&&(hand||space||panel!=='retouch'));
  const w=(dims)=>Math.max(1,Math.round(dims.w*(zoom==='fit'?fitScale(dims):Number(zoom))));
  wrap.style.width=w(g)+'px';wrap.style.aspectRatio=g.w+' / '+g.h;
  if(view==='compare')before.style.width=w({w:source.naturalWidth,h:source.naturalHeight})+'px';
  drawCrop();updateNavigatorViewport();
 }
 function zoomTo(value,anchor){
  if(!source||view==='grid')return;
  const frame=picture.getBoundingClientRect(),half=stage.getBoundingClientRect();
  const point=anchor||{x:half.left+half.width/2,y:half.top+half.height/2};
  const x=D.clamp((point.x-frame.left)/Math.max(1,frame.width)),y=D.clamp((point.y-frame.top)/Math.max(1,frame.height));
  $('zoom').value=value;setLayout();
  if(value==='fit')stage.scrollTo(0,0);
  else if(view!=='compare'){
   const next=picture.getBoundingClientRect();
   stage.scrollBy(next.left+next.width*x-point.x,next.top+next.height*y-point.y);
  }
  scheduleRender();
 }
 function stepZoom(direction,anchor){
  if(!source)return;
  const value=$('zoom').value,fit=fitScale(geometry());
  const levels=[...$('zoom').options].map(o=>[o.value,o.value==='fit'?fit:Number(o.value)]);
  const scale=value==='fit'?fit:Number(value);
  const sorted=levels.filter((level)=>direction>0?level[1]>scale*1.015:level[1]<scale/1.015)
   .sort((a,b)=>direction*(a[1]-b[1]));
  if(sorted.length)zoomTo(sorted[0][0],anchor);
 }
 function drawCrop(){
  const r=active()?.edit.crop;if(!r)return;
  Object.assign(cropBox.style,{left:r.x*100+'%',top:r.y*100+'%',width:r.w*100+'%',height:r.h*100+'%'});
 }
 function updateNavigatorViewport(){
  const box=$('navigator-viewport');
  if(!source||view==='compare'||$('zoom').value==='fit'){box.hidden=true;return;}
  const p=picture.getBoundingClientRect(),s=stage.getBoundingClientRect();
  const left=D.clamp((s.left-p.left)/p.width),right=D.clamp((s.right-p.left)/p.width);
  const top=D.clamp((s.top-p.top)/p.height),bottom=D.clamp((s.bottom-p.top)/p.height);
  if(!p.width||!p.height){box.hidden=true;return;}
  box.hidden=false;Object.assign(box.style,{left:left*100+'%',top:top*100+'%',width:(right-left)*100+'%',height:(bottom-top)*100+'%'});
 }
 function samplePreview(){
  const ratio=Math.min(1,920/Math.max(picture.width,picture.height));
  sample.width=Math.max(1,Math.round(picture.width*ratio));sample.height=Math.max(1,Math.round(picture.height*ratio));
  const ctx=sample.getContext('2d',{willReadFrequently:true});ctx.drawImage(picture,0,0,sample.width,sample.height);
  const frame=ctx.getImageData(0,0,sample.width,sample.height);
  histogram(frame.data);drawClipping(frame);
  const nav=$('navigator-preview');
  nav.width=240;nav.height=Math.max(1,Math.min(140,Math.round(240*sample.height/sample.width)));
  nav.width=Math.max(1,Math.round(nav.height*sample.width/sample.height));
  nav.getContext('2d').drawImage(sample,0,0,nav.width,nav.height);
  updateNavigatorViewport();
 }
 function drawClipping(frame){
  const overlay=$('clipping');overlay.hidden=!frame||!clips.shadows&&!clips.highlights;
  if(overlay.hidden)return;
  const {width,height,data}=frame;overlay.width=width;overlay.height=height;
  const ctx=overlay.getContext('2d'),mask=ctx.createImageData(width,height);
  for(let i=0;i<data.length;i+=4){
   if(data[i+3]<200)continue;
   const dark=clips.shadows&&Math.max(data[i],data[i+1],data[i+2])<=3;
   const bright=clips.highlights&&Math.min(data[i],data[i+1],data[i+2])>=252;
   if(dark||bright){
    mask.data[i]=bright?255:35;mask.data[i+1]=dark?108:44;mask.data[i+2]=dark?255:36;mask.data[i+3]=178;
   }
  }
  ctx.putImageData(mask,0,0);
 }
 function scheduleRender(quick=false){
  if(root.hidden)return;
  clearTimeout(readyTimer);
  if(renderJob)cancelAnimationFrame(renderJob);
  const native=$('zoom').value!=='fit'&&Number($('zoom').value)>=1;
  renderJob=requestAnimationFrame(()=>{renderJob=0;paintPreview(quick);});
  if(quick&&native)readyTimer=setTimeout(()=>scheduleRender(),170);
 }
 function paintPreview(quick){
  if(root.hidden)return;
  const p=active(),compare=view==='compare';
  $('compare-image').hidden=!compare||!source;$('after-label').hidden=!compare||!source;
  $('stage').classList.toggle('is-comparing',compare&&!!source);
  $('crop-layer').hidden=panel!=='crop'||!source;
  wrap.classList.toggle('bay-painting',panel==='retouch'&&!!source&&!hand&&!space);
  if(view==='grid'||!source||!p)return;
  try{
   setLayout();
   const g=geometry(),e=beforeOnly?D.defaults():p.edit,zoom=$('zoom').value;
   const scale=zoom==='fit'?fitScale(g):Number(zoom);
   const dpr=quick?1:window.devicePixelRatio||1;
   const wanted=D.previewLimit(p.width,p.height,scale,dpr,!quick&&zoom!=='fit'&&scale>=1);
   const limit=quick?Math.min(wanted,1800):wanted;
   const key=JSON.stringify([p.id,panel==='crop',compare,beforeOnly,limit,e]);
   if(key!==renderKey){
    D.render(source,e,{limit,uncropped:panel==='crop',target:picture});
    if(compare){
     const originalScale=zoom==='fit'?fitScale({w:p.width,h:p.height}):scale;
     const originalLimit=D.previewLimit(p.width,p.height,originalScale,dpr,scale>=1&&!quick&&zoom!=='fit');
     D.render(source,D.defaults(),{limit:originalLimit,target:before});
    }
    renderKey=key;samplePreview();
   }else drawClipping(sample.getContext('2d').getImageData(0,0,sample.width,sample.height));
   const quality=zoom!=='fit'&&picture.width<g.w&&scale>=1?' · Scaled preview':'';
   $('metadata').textContent=g.w+' × '+g.h+' px · '+(modes[p.mode]||p.ext.toUpperCase())+quality;
   stage.classList.toggle('is-original',beforeOnly);
   stage.dataset.quality=limit>=Math.max(p.width,p.height)?'source':'scaled';
  }catch(e){note(message(e));}
 }
 function editHistory(p){
  if(!history.has(p))history.set(p,{current:D.copy(p.edit),past:[],future:[]});
  return history.get(p);
 }
 function rememberEdit(p){
  const h=editHistory(p);
  if(JSON.stringify(h.current)===JSON.stringify(p.edit))return;
  h.past.push(h.current);if(h.past.length>25)h.past.shift();
  h.current=D.copy(p.edit);h.future=[];
 }
 function undoEdit(redo=false){
  const p=active();if(!isPhoto(p))return;
  const h=editHistory(p),from=redo?h.future:h.past,to=redo?h.past:h.future;
  if(!from.length){note(redo?'Nothing to redo.':'Nothing to undo.');return;}
  to.push(h.current);h.current=from.pop();p.edit=D.copy(h.current);
  p.edited=Date.now();save(p);renderPanel();scheduleRender();note(redo?'Edit redone.':'Edit undone.');
 }
 function setEdit(p,edit){
  editHistory(p);
  p.edit=edit;
  save(p,true);renderPanel();scheduleRender();
 }
 function detail(title,open=true){
  const d=elt('details','bay-section');d.open=open;d.append(elt('summary','',title));return d;
 }
 function row(...buttons){const n=elt('div','bay-panel-row');n.append(...buttons);return n;}
 function copyText(t){return elt('p','bay-panel-copy',t);}
 function slider(label,value,min,max,step,apply,commit){
  const n=elt('label','bay-control'),input=elt('input'),out=elt('output');
  input.type='range';input.min=min;input.max=max;input.step=step;input.value=value;
  const valueText=()=>out.textContent=step<1?Number(input.value).toFixed(2):input.value;
  input.oninput=()=>{apply(Number(input.value));valueText();scheduleRender(true);};
  input.onchange=()=>{commit?.();scheduleRender();};input.ondblclick=()=>{input.value='0';input.oninput();input.onchange();};
  valueText();n.append(elt('span','',label),input,out);return n;
 }
 const range=(p,label,k,min=-100,max=100,step=1)=>slider(label,p.edit[k],min,max,step,v=>p.edit[k]=v,()=>save(p,true));
 function selectField(label,values,current,callback){
  const n=elt('label','',label+' '),sel=elt('select');sel.setAttribute('aria-label',label);
  for(const [key,name] of values){const option=elt('option','',name);option.value=key;sel.append(option);}
  sel.value=current;sel.onchange=()=>callback(sel.value);n.append(sel);return n;
 }
 function curvePreview(p,c){
  const ctx=c.getContext('2d');ctx.clearRect(0,0,c.width,c.height);
  ctx.strokeStyle='#8888';ctx.beginPath();ctx.moveTo(0,c.height);ctx.lineTo(c.width,0);ctx.stroke();
  ctx.strokeStyle='#ad927e';ctx.beginPath();D.points(p.edit).forEach(([x,y])=>ctx.lineTo(x*c.width,(1-y)*c.height));ctx.stroke();
 }
 let photoPick=null;
 function editPanel(p,body){
  p.edit=D.normalize(p.edit);
  const bw=btn('B&W',()=>{p.edit.monochrome=!p.edit.monochrome;setEdit(p,p.edit);});
  bw.setAttribute('aria-pressed',String(p.edit.monochrome));
  const reset=btn('Reset tone & color',()=>{
   const e=D.defaults();for(const key of ['crop','aspect','rotation','straighten','flipX','flipY','strokes','deband','debandDirection'])e[key]=p.edit[key]??e[key];
   setEdit(p,e);
  });
  body.append(row(bw,reset));
  if(p.mode==='camera-preview')body.append(copyText('Adjustments use the embedded camera JPEG. Export Original keeps the RAW file.'));
  if(p.mode==='raw-developed')body.append(copyText('Full-resolution RAW conversion. Adjustments use 8-bit RGB; Export Original preserves the DNG.'));
  const light=detail('Light');
  light.append(range(p,'Exposure','exposure',-5,5,.05),...['Contrast','Highlights','Shadows','Whites','Blacks'].map(k=>range(p,k,k.toLowerCase())));
  const curve=detail('Tone curve',false),graph=elt('canvas','bay-curve');graph.width=260;graph.height=53;
  const curveRanges=['Shadows','Midtones','Highlights'].map(label=>{
   const key='curve'+label;
   return slider(label,p.edit[key],-60,60,1,v=>{p.edit[key]=v;curvePreview(p,graph);},()=>save(p,true));
  });
  curve.append(graph,...curveRanges);curvePreview(p,graph);
  const color=detail('Color');
  color.append(...['Temperature','Tint','Vibrance','Saturation'].map(k=>range(p,k,k.toLowerCase())));
  const mixer=detail('Color mixer',false);
  const mixerOptions=Object.keys(D.channels).map(k=>[k,k.charAt(0).toUpperCase()+k.slice(1)]);
  const controls=elt('div');
  const showChannel=()=>{
   const channel=mixerChannel;
   controls.replaceChildren(...['Hue','Saturation','Luminance'].map(label=>{
    const key=label.toLowerCase();
    return slider(label,p.edit.mixer[channel]?.[key]||0,-100,100,1,v=>{
     p.edit.mixer[channel]??={};p.edit.mixer[channel][key]=v;
    },()=>save(p,true));
   }));
  };
  mixer.append(selectField('Channel',mixerOptions,mixerChannel,v=>{mixerChannel=v;showChannel();}),controls);showChannel();
  const effects=detail('Effects',false);effects.append(range(p,'Grain','grain',0,100),range(p,'Vignette','vignette',-100,100));
  const bands=detail('Remove banding');
  const resetBands=btn('Reset',()=>setEdit(p,{...p.edit,deband:0,debandDirection:'auto'}));
  bands.append(copyText('Correct repeating light flicker stripes without blurring the photo.'),
   row(btn('Auto correct',()=>setEdit(p,{...p.edit,deband:100,debandDirection:'auto'})),resetBands),
   selectField('Direction',[['auto','Auto detect'],['horizontal','Horizontal lines'],['vertical','Vertical lines']],p.edit.debandDirection||'auto',v=>setEdit(p,{...p.edit,debandDirection:v})),
   slider('Strength',p.edit.deband||0,0,100,1,v=>p.edit.deband=v,()=>save(p,true)));
  bands.append(selectField('Mode',[['adaptive','Adaptive + harmonics'],['periodic','Repeating'],['manual','Manual']],p.edit.bandMode,v=>setEdit(p,{...p.edit,bandMode:v})),
 row(btn('Pick wall reference',()=>{photoPick='reference';note('Click a flat wall. The reference uses a strip across the detected band direction.');}),btn('Clear reference',()=>setEdit(p,{...p.edit,bandReference:null}))),
 range(p,'Frequency','bandFrequency',1,28,.1),range(p,'Phase','bandPhase',-180,180),range(p,'Band width','bandWidth',20,180),range(p,'Intensity','bandAmplitude',0,65));
 const detailTools=detail('Detail',false);detailTools.append(range(p,'Luminance noise','luminanceNoise',0,100),range(p,'Color noise','colorNoise',0,100),range(p,'Texture','texture'),range(p,'Clarity','clarity'),range(p,'Sharpening','sharpness',0,100),range(p,'Radius','sharpRadius',.5,3,.1),range(p,'Masking','sharpMask',0,100));
 const lens=detail('Lens correction',false);lens.append(range(p,'Distortion','lensDistortion'),range(p,'Vignette correction','lensVignette'),range(p,'Color fringe','chromaticAberration'));
 light.append(range(p,'Highlight compression','highlightRecovery',0,100),copyText('Cannot restore clipped RGB detail.'));
 color.append(btn('White balance eyedropper',()=>{photoPick='white';note('Click a neutral gray or white area.');}));
 const local=detail('Local adjustments',false);local.append(row(btn('Add radial mask',()=>{photoPick='mask';note('Click a face or subject to place a feathered mask.');}),btn('Clear masks',()=>setEdit(p,{...p.edit,localMasks:[]}))));
 for(const [i,m] of p.edit.localMasks.entries()){const field=(name,k,min,max,step)=>slider(name,m[k],min,max,step,v=>m[k]=v,()=>save(p,true));local.append(copyText('Mask '+(i+1)),field('Exposure','exposure',-2,2,.05),field('Temperature','temperature',-100,100,1),field('Radius','radius',.03,.6,.01),row(btn(m.invert?'Target subject':'Target background',()=>{m.invert=!m.invert;setEdit(p,p.edit);}),btn('Remove',()=>setEdit(p,{...p.edit,localMasks:p.edit.localMasks.filter((_,j)=>j!==i)}))));}
 const auto=btn('Analyze photo & auto adjust',async()=>{if(!source||active()!==p)return;const token=JSON.stringify(p.edit);auto.disabled=true;
  try{
   const online=window.FervorPublicChat?.active;const sample=D.render(source,D.defaults(),{limit:768}),pixels=sample.getContext('2d').getImageData(0,0,sample.width,sample.height).data;
   let sum=0,n=0,dark=0,bright=0;for(let i=0;i<pixels.length;i+=4){if(!pixels[i+3])continue;const l=(.2126*pixels[i]+.7152*pixels[i+1]+.0722*pixels[i+2])/255;sum+=l;n++;if(l<.16)dark++;if(l>.92)bright++;}
   const patch={deband:100,bandMode:'adaptive',shadows:Math.round(D.clamp(dark/Math.max(1,n)*45,0,22)),highlightRecovery:Math.round(D.clamp(bright/Math.max(1,n)*90,0,35)),colorNoise:18,luminanceNoise:12,sharpness:12};
   if(online){const view=await window.FervorChatReferences.view(sample);if(!view)throw Error('Could not prepare photo preview.');
    const message='Analyze this photo and propose conservative exposure (EV) and contrast adjustments only. Return edit actions.';
    const res=await window.FervorPublicChat.request('/api/design-chat',{method:'POST',headers:{'Content-Type':'application/json',...window.FervorWebServices?.headers()},body:JSON.stringify({chatVersion:2,currentView:view,workspace:'bay',scope:'whole photo',context:'Whole photo · '+p.edit.exposure+' EV · contrast '+p.edit.contrast,messages:[{role:'user',text:message}],proposal:null,editor:{}})});
    if(!res.ok)throw Error('Online analysis failed. Try again or use on-device editing.');
    const data=await res.json();const actions=data.actions??(data.action?[data.action]:[]);
    if(!Array.isArray(actions)||actions.length>6)throw Error('Invalid analysis response.');
    for(const a of actions)if(a&&typeof a.value==='number'&&Number.isFinite(a.value)){if(a.op==='exposure')patch.exposure=D.clamp(a.value,-2,2);else if(a.op==='contrast')patch.contrast=D.clamp(a.value,-50,50);}
   }else patch.exposure=D.clamp(Math.log2(.42/Math.max(.08,sum/Math.max(1,n))),-.6,.8);
   if(active()!==p||JSON.stringify(p.edit)!==token)throw Error('Photo changed during analysis. Try again.');
   setEdit(p,{...p.edit,...patch});note(online?'Analysis applied. Undo available.':'On-device auto adjustments applied.');
  }catch(error){note(message(error));}finally{auto.disabled=false;}
 });
 body.append(row(auto),copyText('When connected, Analyze sends a reduced preview to the design API for exposure and contrast. Other automatic settings are estimated on device.'),bands,light,curve,color,detailTools,local,lens,mixer,effects);
 }
 function resolution(p){
  const g=D.geometry(p.width,p.height,p.edit);
  return g.w+' × '+g.h+' px';
 }
 function cropPanel(p,body){
  const rotate=delta=>{p.edit.rotation=(p.edit.rotation+delta+360)%360;p.edit.crop=D.defaults().crop;p.edit.aspect='free';setEdit(p,p.edit);};
  const flip=(key,axis)=>{
   const r=p.edit.crop;r[axis]=1-r[axis]-(axis==='x'?r.w:r.h);
   p.edit[key]=!p.edit[key];setEdit(p,p.edit);
  };
  body.append(row(btn('Rotate left',()=>rotate(-90)),btn('Rotate right',()=>rotate(90))),
   row(btn('Flip H',()=>flip('flipX','x')),btn('Flip V',()=>flip('flipY','y'))));
  body.append(selectField('Aspect',Object.keys(ratios).map(k=>[k,k==='free'?'Free':k]),p.edit.aspect,v=>{
   p.edit.aspect=v;p.edit.crop=D.setAspect(D.geometry(p.width,p.height,p.edit,true),ratios[v],D.defaults().crop);setEdit(p,p.edit);
  }),range(p,'Straighten','straighten',-30,30,.1),copyText('Drag the frame or its corner handles.'),
  row(btn('Reset crop',()=>{p.edit.crop=D.defaults().crop;p.edit.aspect='free';setEdit(p,p.edit);}),btn('Done',()=>setPanel('edit'))));
 }
 function dialog(title,confirm,build){
  const d=$('dialog'),fields=$('dialog-fields');
  $('dialog-title').textContent=title;$('dialog-confirm').textContent=confirm;fields.replaceChildren();d.returnValue='';
  const result=build(fields);d.showModal();fields.querySelector('input,select')?.focus();
  return new Promise(resolve=>d.addEventListener('close',()=>resolve(d.returnValue==='confirm'?result():null),{once:true}));
 }
 function nameDialog(title,label){
  return dialog(title,'Save',fields=>{
   const input=elt('input');input.required=true;input.maxLength=80;const n=elt('label','',label);n.append(input);fields.append(n);return ()=>input.value.trim();
  });
 }
 function versionPanel(p,body){
  body.append(btn('Create version',async()=>{
   const name=await nameDialog('Create version','Version name');if(!name)return;
   p.versions.push({id:id(),name,edit:D.copy(p.edit),date:Date.now()});
   save(p);renderPanel();note('Saved version '+name);
  },'plus'));
  for(const v of [{name:'Original',edit:D.defaults(),date:p.added},...p.versions]){
   const item=elt('div','bay-version');
   item.append(btn(v.name,()=>setEdit(p,D.copy(v.edit))),elt('small','',date(v.date)));
   body.append(item);
  }
  body.append(copyText('A version saves the edit settings for this photo. Save the current edit as a named version before switching if you want to keep it.'));
 }
 function retouchPanel(p,body){
  body.append(copyText('Option-click to sample nearby detail, then paint over a spot. Without a sample, Bay clones from an adjacent area.'),
   slider('Brush size',brushSize,1,12,1,v=>brushSize=v),
   row(btn('Undo stroke',()=>{p.edit.strokes.pop();setEdit(p,p.edit);}),btn('Clear retouch',()=>{p.edit.strokes=[];setEdit(p,p.edit);})));
 }
 function infoPanel(p,body){
  body.append(elt('p','bay-panel-copy',p.name));
  for(const value of [
   p.width?(isPhoto(p)?resolution(p):p.width+' × '+p.height+' px'):'',p.ext.toUpperCase()+' · '+(p.bytes/1048576).toFixed(2)+' MB',
   'Added '+date(p.added),modes[p.mode]||'',p.kind==='video'?'Duration '+duration(p.duration):''
  ].filter(Boolean))body.append(copyText(value));
  if(p.mode==='camera-preview')body.append(copyText('Editing and JPEG/PNG export use the embedded JPEG. The original RAW file is available for download.'));
  if(!p.deleted&&albums.length){
   const d=detail('Albums');for(const a of albums){
    const n=elt('label','bay-panel-row'),input=elt('input');input.type='checkbox';input.checked=p.albumIds.includes(a.id);
    input.onchange=()=>{p.albumIds=input.checked?[...p.albumIds,a.id]:p.albumIds.filter(v=>v!==a.id);save(p);paintLibrary();};
    n.append(input,document.createTextNode(a.name));d.append(n);
   }body.append(d);
  }
  body.append(row(btn('Download original',()=>originalFile(p)),btn(p.deleted?'Restore':'Move to Recently Deleted',()=>{
   p.deleted=p.deleted?null:Date.now();save(p);setView('grid');paintLibrary();
  })));
 }
 function presetPanel(p,body){
  const looks=[
   ['Neutral','Reset light, color and effects.',{}],
   ['Soft contrast','Lift the shadows and soften bright areas.',{contrast:-21,highlights:-19,shadows:27,vibrance:8}],
   ['Warm print','Warm the midtones and mute the colors.',{temperature:16,contrast:9,saturation:-16,grain:12}],
   ['Ink','Shape a high-contrast monochrome image for tracing.',{monochrome:true,contrast:32,whites:18,blacks:-16}],
   ['Silver','Monochrome with open shadows and subtle grain.',{monochrome:true,contrast:9,shadows:20,grain:18,vignette:8}]
  ];
  const list=elt('div','bay-presets');
  for(const [name,description,adjustment] of looks){
   const control=btn('',()=>{
    const base=D.defaults();
    for(const key of ['crop','aspect','rotation','straighten','flipX','flipY','strokes'])base[key]=p.edit[key];
    setEdit(p,{...base,...adjustment});note(name+' applied.');
   });
   control.append(elt('strong','',name),elt('small','',description));list.append(control);
  }
  body.append(list);
 }
 const panels={edit:['Develop',editPanel],crop:['Crop & straighten',cropPanel],presets:['Presets',presetPanel],versions:['Versions',versionPanel],retouch:['Clone retouch',retouchPanel],info:['File info',infoPanel]};
 function renderPanel(){
  const p=active(),body=$('panel-body');
  if(!p){body.replaceChildren();return;}
  const shown=isPhoto(p)?panel:'info',[title,render]=panels[shown];
  root.querySelectorAll('[data-bay-panel]').forEach(n=>{n.disabled=!isPhoto(p)&&n.dataset.bayPanel!=='info';n.setAttribute('aria-pressed',String(n.dataset.bayPanel===shown));});
  $('metadata').textContent=p.width?(isPhoto(p)?resolution(p):p.width+' × '+p.height+' px'):'';
  if(!source)histogram(null);
  const head=elt('div','bay-panel-head');head.append(elt('h2','',title));
  body.replaceChildren(head);render(p,body);
 }
 function setPanel(next){
  if(!active())return;
  if(view==='grid')setView('detail');
  panel=next;showInspector=true;updateInspector();beforeOnly=false;$('brush').hidden=true;
  if(panel==='crop'&&view==='compare')setView('detail');
  renderPanel();scheduleRender();
 }
 function cropEdge(e){
  const rect=$('crop-layer').getBoundingClientRect();
  return {x:(e.clientX-rect.left)/rect.width,y:(e.clientY-rect.top)/rect.height};
 }
 cropBox.onpointerdown=e=>{
  if(e.button!==0)return;
  e.preventDefault();cropBox.setPointerCapture(e.pointerId);
  cropDrag={pointer:e.pointerId,handle:e.target.dataset.handle,start:cropEdge(e),rect:{...active().edit.crop}};
 };
 cropBox.onpointermove=e=>{
  if(cropDrag?.pointer!==e.pointerId)return;
  const {handle,start,rect:r}=cropDrag,{x,y}=cropEdge(e),p=active();
  if(!handle){p.edit.crop=D.cropRect(r.x+x-start.x,r.y+y-start.y,r.w,r.h);}
  else{
   const west=handle.endsWith('w'),north=handle.startsWith('n'),ax=west?r.x+r.w:r.x,ay=north?r.y+r.h:r.y;
   let w=D.clamp(west?ax-x:x-ax,.03,west?ax:1-ax),h=D.clamp(north?ay-y:y-ay,.03,north?ay:1-ay);
   const g=D.geometry(p.width,p.height,p.edit,true),ratio=ratios[p.edit.aspect]*g.height/g.width;
   if(ratio){if(w/h>ratio)w=h*ratio;else h=w/ratio;}
   p.edit.crop=D.cropRect(west?ax-w:ax,north?ay-h:ay,w,h);
  }
  drawCrop();
 };
 cropBox.onlostpointercapture=()=>{if(cropDrag&&active())save(active(),true);cropDrag=null;};
 function pointer(e){
  const r=picture.getBoundingClientRect(),x=D.clamp((e.clientX-r.left)/r.width),y=D.clamp((e.clientY-r.top)/r.height);
  return {x,y,r};
 }
 function updateBrush(spot){
  const cursor=$('brush'),size=Math.min(spot.r.width,spot.r.height)*brushSize*.02;
  cursor.hidden=false;Object.assign(cursor.style,{left:spot.x*100+'%',top:spot.y*100+'%',width:size+'px',height:size+'px'});
 }
 wrap.onpointerdown=e=>{
  if(photoPick&&source&&active()&&e.button===0){e.preventDefault();const p=active(),spot=pointer(e),at=D.sourcePoint(spot.x,spot.y,p.width,p.height,p.edit),pick=photoPick;photoPick=null;
   if(pick==='reference')setEdit(p,{...p.edit,bandReference:{...at,radius:.12},deband:100});
   else if(pick==='mask')setEdit(p,{...p.edit,localMasks:[...(p.edit.localMasks||[]),{...at,radius:.18,exposure:.35,temperature:0,invert:false}].slice(-8)});
   else {const sample=D.render(source,D.defaults(),{limit:1000}),x=Math.round(at.x*(sample.width-1)),y=Math.round(at.y*(sample.height-1)),data=sample.getContext('2d').getImageData(x,y,1,1).data;setEdit(p,{...p.edit,temperature:D.clamp((data[2]-data[0])/.74,-100,100),tint:D.clamp((data[1]-(data[0]+data[2])/2)/.44,-100,100)});}
   return;
  }
  if(panel!=='retouch'||hand||space||!source||e.button!==0||!active())return;
  e.preventDefault();
  const p=active(),spot=pointer(e),at=D.sourcePoint(spot.x,spot.y,p.width,p.height,p.edit);
  if(e.altKey){cloneOrigin=at;note('Clone source sampled.');return;}
  if(p.edit.strokes.length>=100){note('This photo has 100 retouch strokes. Undo or clear a stroke to continue.');return;}
  const radius=brushSize/100;
  const offset=cloneOrigin?{x:cloneOrigin.x-at.x,y:cloneOrigin.y-at.y}:{x:at.x<.75?radius*2.5:-radius*2.5,y:0};
  stroke={radius,offset,dabs:[at]};p.edit.strokes.push(stroke);wrap.setPointerCapture(e.pointerId);scheduleRender(true);
 };
 wrap.onpointermove=e=>{
  if(panel!=='retouch'||hand||space||!source)return;
  const spot=pointer(e);updateBrush(spot);
  if(!stroke||stroke.dabs.length>=350)return;
  const p=active(),at=D.sourcePoint(spot.x,spot.y,p.width,p.height,p.edit),last=stroke.dabs.at(-1);
  const distance=Math.hypot(last.x-at.x,last.y-at.y),steps=Math.min(30,Math.ceil(distance/(stroke.radius*.35)));
  for(let i=1;i<=steps&&stroke.dabs.length<350;i++)stroke.dabs.push({x:last.x+(at.x-last.x)*i/steps,y:last.y+(at.y-last.y)*i/steps});
  scheduleRender(true);
 };
 wrap.onpointerleave=()=>$('brush').hidden=true;
 wrap.onlostpointercapture=()=>{if(stroke&&active())save(active(),true);stroke=null;scheduleRender();};
 function download(blob,name){
  const u=URL.createObjectURL(blob),a=elt('a');
  a.href=u;a.download=name;root.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),15000);
 }
 async function originalFile(p){
  if(!p)return;
  try{const media=await db.media(p.id);download(media.original,p.name);}
  catch(e){note('Download could not start. '+message(e));}
 }
 async function renderFile(p,type,quality){
  const media=await db.media(p.id),im=source&&p.id===selected?source:await image(media.rendered||media.original);
  const canvas=D.render(im,p.edit);
  try{return await new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(Error('The browser could not encode this image.')),type,quality));}
  finally{canvas.width=canvas.height=0;}
 }
 async function exportFile(){
  const p=active();if(!p)return;
  if(!isPhoto(p)){await originalFile(p);return;}
  const form=await dialog('Export photo','Export',fields=>{
   let format='jpeg';fields.append(selectField('Format',[['jpeg','JPEG'],['png','PNG'],['original','Original file']],format,v=>{format=v;control.hidden=v!=='jpeg';}));
   const control=elt('label','','JPEG quality'),input=elt('input');input.type='range';input.min='20';input.max='100';input.value='94';control.append(input);
   fields.append(control,copyText('Full resolution · '+resolution(p)+' · no preview downsampling'));return ()=>({format,quality:Number(input.value)/100});
  });
  if(!form)return;
  if(form.format==='original'){await originalFile(p);return;}
  try{
   note('Rendering '+resolution(p),0);
   const blob=await renderFile(p,'image/'+form.format,form.quality);
   download(blob,p.name.replace(/\.[^.]+$/,'')+'-Bay.'+(form.format==='jpeg'?'jpg':'png'));note('Photo exported.');
  }catch(e){note(message(e));}
 }
 async function sendMold(action){
  const p=active();if(!isPhoto(p)||p.deleted)return;$('menu').open=false;
  try{const media=await db.media(p.id),native=/^image\/(png|jpe?g|webp|gif|svg\+xml|bmp)$/i.test(media.original.type);
   const original=D.isNeutral(p.edit)&&!media.rendered&&native,blob=original?media.original:await renderFile(p,'image/png',1);
   const file=new File([blob],original?p.name:p.name.replace(/\.[^.]+$/,'')+'.png',{type:blob.type});
   if(active()?.id!==p.id)return;
   await window.FervorMoldStudio.openAsset(file,action,p.id+'|'+JSON.stringify(p.edit));note('');
  }catch(e){note('Mold could not open this image. '+message(e));}
 }
 async function sendVector(){
  const p=active();if(!isPhoto(p))return;
  $('to-vector').disabled=true;
  try{
   note('Preparing an image for Bay vector editing…',0);
   const media=await db.media(p.id),unit=p.name.replace(/\.[^.]+$/,'')+'-Bay';
   const native=/^image\/(?:png|jpe?g|webp|gif|(?:x-ms-)?bmp)$/.test(media.original.type);
   const unchanged=D.isNeutral(p.edit)&&!media.rendered&&native;
   const blob=unchanged?media.original:await renderFile(p,'image/png',1);
   const ext=unchanged?media.original.type.split('/')[1].replace('x-ms-',''):'png';
   const sent=await window.FervorVector.openFile(new File([blob],unit+'.'+ext,{type:blob.type}));
   if(!sent)throw Error('The active Vector document changed. Try sending again.');
   note('');await window.FervorSuite.open('vector');
  }catch(e){note('Image could not be opened in the vector editor. '+message(e));}
  finally{syncSelection();}
 }
 async function newAlbum(){
  const name=await nameDialog('New album','Album name');if(!name)return;
  const album={id:id(),name};
  try{await db.saveAlbum(album);albums.push(album);chooseCollection(album.id);}
  catch(e){storageError(e);}
 }
 function move(delta){
  const list=visible(),i=list.findIndex(p=>p.id===selected);
  if(list.length){select(list[D.clamp(i+delta,0,list.length-1)].id);if(view==='grid')$('grid').querySelector('.selected')?.focus();}
 }
 function setHand(value){hand=value;syncCanvasTools();setLayout();}
 function toggleClipping(key){
  clips[key]=!clips[key];actionState(key,clips[key]);
  if(source)drawClipping(sample.getContext('2d').getImageData(0,0,sample.width,sample.height));
 }
 const actions={
  import:()=>$('file-input').click(),folder:()=>$('folder-input').click(),library:()=>chooseCollection('all'),rated:()=>chooseCollection('rated'),
  'new-album':newAlbum,hand:()=>{if(view==='grid')setView('detail');setHand(!hand);},
  'zoom-in':()=>stepZoom(1),'zoom-out':()=>stepZoom(-1),fit:()=>zoomTo('fit'),
  shadows:()=>toggleClipping('shadows'),highlights:()=>toggleClipping('highlights'),
  grid:()=>{grid=!grid;try{localStorage.setItem('fervor_bay_grid',grid?'on':'off');}catch(_){}syncCanvasTools();},
  filmstrip:()=>{showFilmstrip=!showFilmstrip;syncCanvasTools();scheduleRender();},
 retry,'original-file':()=>originalFile(active()),
  full:()=>{if(document.fullscreenElement)document.exitFullscreen?.();else if(view!=='grid')$('stage').requestFullscreen?.().catch(e=>note(message(e)));},
  copy:()=>{const p=active();if(isPhoto(p)){clipboard=D.copy(p.edit);note('Edit settings copied.');}},
  paste:()=>{const p=active();if(isPhoto(p)&&clipboard){const edits=D.copy(clipboard);edits.strokes=p.edit.strokes;setEdit(p,edits);note('Edit settings applied.');}},
  sample:async()=>{
   try{const data=await fetch(window.NOMU_SAMPLE);await addFiles([new File([await data.blob()],'Gallop.png',{type:'image/png'})]);}
   catch(e){note('Sample could not load. '+message(e));}
  }
 };
 root.querySelectorAll('[data-bay-icon]').forEach(n=>n.insertAdjacentHTML('afterbegin',icon(n.dataset.bayIcon,17)));
 root.querySelectorAll('[data-bay-action]').forEach(n=>n.onclick=()=>{
  $('menu').open=false;actions[n.dataset.bayAction]();
 });
 const mark=document.querySelector('#fv-header-home img');
 if(mark)$('home').replaceChildren(mark.cloneNode(true));
 root.querySelectorAll('[data-bay-view]').forEach(n=>n.onclick=()=>setView(n.dataset.bayView));
 root.querySelectorAll('[data-bay-panel]').forEach(n=>n.onclick=()=>setPanel(n.dataset.bayPanel));
 $('import').onclick=()=>{$('menu').open=false;actions.import();};$('export').onclick=exportFile;$('to-vector').onclick=sendVector;$('mold-edit').onclick=()=>sendMold('edit');$('mold-sim').onclick=()=>sendMold('simulate');
 $('search').oninput=()=>{setView('grid');paintLibrary();};$('sort').onchange=paintLibrary;
 $('zoom').onchange=()=>{setLayout();centerPhoto(.5,.5);scheduleRender();};
 $('inspector-toggle').onclick=()=>{showInspector=!showInspector;updateInspector();scheduleRender();};
 function centerPhoto(x,y){
  if(!source||$('zoom').value==='fit')return;
  const photo=picture.getBoundingClientRect(),frame=stage.getBoundingClientRect();
  stage.scrollBy(photo.left+photo.width*x-frame.left-frame.width/2,photo.top+photo.height*y-frame.top-frame.height/2);
 }
 $('navigator-map').onclick=event=>{
  const r=event.currentTarget.getBoundingClientRect();
  if(!source)return;
  if($('zoom').value==='fit')zoomTo('1');
  centerPhoto(event.detail?D.clamp((event.clientX-r.left)/r.width):.5,event.detail?D.clamp((event.clientY-r.top)/r.height):.5);
 };
 stage.onscroll=updateNavigatorViewport;
 stage.addEventListener('wheel',event=>{
  if(!source||!event.ctrlKey&&!event.metaKey)return;
  event.preventDefault();
  if(Math.abs(event.deltaY)>3)stepZoom(event.deltaY<0?1:-1,{x:event.clientX,y:event.clientY});
 },{passive:false});
 stage.ondblclick=event=>{
  if(!source||panel==='crop'||panel==='retouch'||event.target!==picture&&event.target!==stage)return;
  zoomTo($('zoom').value==='fit'?'1':'fit',{x:event.clientX,y:event.clientY});
 };
 stage.onpointerdown=event=>{
  if(!source||$('zoom').value==='fit'||!stage.classList.contains('can-pan')||event.button!==0||event.target.closest('#bay-crop-box'))return;
  pan={id:event.pointerId,x:event.clientX,y:event.clientY,left:stage.scrollLeft,top:stage.scrollTop};
  stage.setPointerCapture(event.pointerId);stage.classList.add('is-panning');
 };
 stage.onpointermove=event=>{
  if(pan?.id!==event.pointerId)return;
  stage.scrollTo(pan.left+pan.x-event.clientX,pan.top+pan.y-event.clientY);
 };
 stage.onlostpointercapture=()=>{pan=null;stage.classList.remove('is-panning');};
 document.addEventListener('pointerdown',event=>{if($('menu').open&&!$('menu').contains(event.target))$('menu').open=false;});

 const rate=value=>{const p=active();if(p&&!p.deleted){p.rating=value;save(p);paintLibrary();}};
 for(let i=1;i<=5;i++){const n=btn('',()=>rate(active()?.rating===i?0:i),'star');n.setAttribute('aria-label','Rate '+i+' stars');$('rating').append(n);}
 $('flag').onclick=()=>{const p=active();if(p){p.flag=!p.flag;save(p);paintLibrary();}};
 for(const name of ['file-input','folder-input']){
  const input=$(name);input.onchange=()=>{const files=[...input.files];input.value='';addFiles(files);};
 }
 root.ondragover=e=>{if(e.dataTransfer.types.includes('Files')){e.preventDefault();root.classList.add('bay-drop');}};
 root.ondragleave=e=>{if(!root.contains(e.relatedTarget))root.classList.remove('bay-drop');};
 root.ondrop=e=>{if(!e.dataTransfer.files.length)return;e.preventDefault();root.classList.remove('bay-drop');addFiles([...e.dataTransfer.files]);};
 window.addEventListener('keydown',e=>{
  if(window.FervorMVP?.enabled&&!root.classList.contains('bay-full-develop'))return;
  if(root.hidden||$('dialog').open||document.querySelector('dialog[open]')||/INPUT|TEXTAREA|SELECT|SUMMARY/.test(e.target.tagName)||e.target.isContentEditable||e.altKey)return;
  const key=e.key.toLowerCase();
  if((e.metaKey||e.ctrlKey)&&key==='z'){e.preventDefault();undoEdit(e.shiftKey);return;}
  if(e.metaKey||e.ctrlKey)return;
  if(key==='g')setView('grid');else if(key==='d')setView('detail');else if(key==='c')setView('compare');
  else if(key==='arrowleft')move(-1);else if(key==='arrowright')move(1);
  else if(key==='0'&&view!=='grid')zoomTo('fit');else if(/^[0-5]$/.test(key))rate(Number(key));
  else if(key==='+'||key==='=')stepZoom(1);else if(key==='-')stepZoom(-1);
  else if(key==='h')actions.hand();
  else if(key==='j'){const on=!clips.shadows&&!clips.highlights;clips.shadows=clips.highlights=on;actionState('shadows',on);actionState('highlights',on);scheduleRender();}
  else if(key==='\\'&&view==='detail'&&panel!=='crop'&&panel!=='retouch'){beforeOnly=!beforeOnly;scheduleRender();}
  else if(key===' '&&source&&e.target.tagName!=='BUTTON'){space=true;setLayout();}
  else if(key==='escape'&&$('menu').open)$('menu').open=false;
  else return;e.preventDefault();
 });
 window.addEventListener('keyup',e=>{if(e.key===' '&&space){space=false;setLayout();}});
 window.addEventListener('blur',()=>{space=false;setLayout();});
 new ResizeObserver(()=>{if(root.hidden||!stage.clientWidth)return;setLayout();if(source&&$('zoom').value==='fit')scheduleRender();}).observe(stage);
 const theme=()=>{
  const home=document.getElementById('fv-theme-toggle');
  if(home)$('theme').textContent=home.textContent;
 };
 $('theme').onclick=()=>document.getElementById('fv-theme-toggle')?.click();window.addEventListener('fervor:theme-change',theme);theme();
 function close({home=true}={}){
  ++loadToken;clearTimeout(readyTimer);cancelAnimationFrame(renderJob);renderJob=0;
  if(pan&&stage.hasPointerCapture?.(pan.id))stage.releasePointerCapture(pan.id);
  pan=null;space=false;stage.classList.remove('is-panning');$('menu').open=false;
  if($('dialog').open)$('dialog').close();window.FervorHub?.leave();
  stopMedia();root.hidden=true;document.body.classList.remove('fv-bay-active');
  if(home){document.getElementById('fervor-home').hidden=false;document.body.classList.add('fervor-home-open');}
 }
 $('home').onclick=()=>close();
 function open(){
  document.getElementById('fervor-home').hidden=true;
  document.body.classList.remove('fervor-home-open');document.body.classList.add('fv-bay-active');root.hidden=false;
  const loading=ready().then(()=>{if(root.hidden)return;paintLibrary();setView(view);}).catch(storageError);const hub=window.FervorHub?.enter();$('home').focus({preventScroll:true});return Promise.all([loading,hub]);
 }

 window.FervorDesignChat?.register('bay',{captureView:()=>picture.getClientRects().length?picture:null,stage:'bay-stage',book(){const p=active();return isPhoto(p)?(p.designChat||=window.FervorDesignChat.book()):null;},save(){const p=active();if(p)save(p);},
 context(){const p=active();return (p?.name||'Photograph')+' · whole photo · '+(p?.edit.exposure||0)+' EV · contrast '+(p?.edit.contrast||0);},
 apply(a){const p=active();if(!isPhoto(p))return 'Open a photograph in Develop to make this edit.';const edit=D.copy(p.edit);if(a.op==='monochrome')edit.monochrome=true;else edit[a.op]=a.value;
 setEdit(p,edit);return (a.op==='monochrome'?'Applied black and white.':'Set '+a.op+' to '+a.value+'.')+' Undo is available.';}
 });

 async function saveGenerated(file){
  await ready();
  const decoded=await decode(file,'png','photo'),{rendered,...info}=decoded;
  const photo={id:id(),name:file.name,ext:'png',kind:'photo',bytes:file.size,added:Date.now(),
   rating:0,flag:false,albumIds:[],edit:D.defaults(),versions:[],...info};
  await db.insert(photo,{original:file,rendered});
  items.push(photo);if(!root.hidden)paintLibrary();
  return {id:photo.id,name:photo.name,thumb:photo.thumb};
 }
 async function generatedPhoto(key){
  await ready();const photo=items.find(p=>p.id===key&&!p.deleted);
  if(!photo)throw Error('The original image is unavailable in this Bay library.');
  return photo;
 }
 async function openGenerated(key){
  await generatedPhoto(key);await window.FervorSuite.open('bay');
  chooseCollection('all');select(key);setView('detail');
 }
 async function saveOriginal(key){
  const photo=await generatedPhoto(key),media=await db.media(key);
  if(!media?.original)throw Error('The original image is unavailable in this Bay library.');
  download(media.original,photo.name);
 }
 // Read EXIF DateTimeOriginal without decoding image pixels. JPEG APP1 and classic TIFF/DNG.
 async function cameraDate(file){
  try{
   const bytes=async(offset,length)=>{if(offset<0||length<0||offset+length>file.size)throw Error('Invalid metadata');return new DataView(await file.slice(offset,offset+length).arrayBuffer());};
   let start=0,end=file.size,header=await bytes(0,8);
   if(header.getUint16(0)===0xffd8){
    let pos=2,found=false;
    for(let n=0;n<128&&pos+4<=Math.min(file.size,16*1024*1024);n++){
     const marker=await bytes(pos,4);const tag=marker.getUint16(0),length=marker.getUint16(2);
     if((tag&0xff00)!==0xff00||tag===0xffda||tag===0xffd9||length<2)break;
     if(tag===0xffe1&&length>=16){const sig=await bytes(pos+4,6);if(sig.getUint32(0)===0x45786966&&sig.getUint16(4)===0){start=pos+10;end=pos+2+length;found=true;break;}}
     pos+=length+2;
    }
    if(!found)return null;
    header=await bytes(start,8);
   }
   const order=header.getUint16(0),le=order===0x4949;
   if((!le&&order!==0x4d4d)||header.getUint16(2,le)!==42)return null;
   const read=async(offset,length)=>{if(offset<0||start+offset+length>end)throw Error('Invalid EXIF pointer');return bytes(start+offset,length);};
   const seen=new Set();let original=null,digitized=null,modified=null;
   function parse(value){const m=/^(\d{4}):(\d{2}):(\d{2}) (\d{2}):(\d{2}):(\d{2})/.exec(value);if(!m)return null;const a=m.slice(1).map(Number),d=new Date(a[0],a[1]-1,a[2],a[3],a[4],a[5]);return a[0]>=1900&&d.getFullYear()===a[0]&&d.getMonth()===a[1]-1&&d.getDate()===a[2]?d.getTime():null;}
   async function visit(offset){
    if(!offset||seen.has(offset)||seen.size>=8)return;seen.add(offset);
    const count=(await read(offset,2)).getUint16(0,le);if(count>1024)return;
    const table=await read(offset+2,count*12);
    for(let i=0;i<count;i++){
     const at=i*12,tag=table.getUint16(at,le),type=table.getUint16(at+2,le),num=table.getUint32(at+4,le),ptr=table.getUint32(at+8,le);
     if(tag===0x8769&&type===4&&num===1){await visit(ptr);continue;}
     if(![0x9003,0x9004,0x0132].includes(tag)||type!==2||num<19||num>128)continue;
     const value=await read(ptr,num),date=parse(String.fromCharCode(...new Uint8Array(value.buffer)));
     if(tag===0x9003)original=date;else if(tag===0x9004)digitized=date;else modified=date;
    }
   }
   await visit(header.getUint32(4,le));return original||digitized||null;
  }catch{return null;}
 }
 async function persistPhoto(file,settings,key,rawDecoded=null,folderId=null){
  await ready();
  let p=items.find(item=>item.id===key&&!item.deleted);
  if(!p){
   const ext=(file.name.split('.').pop()||'').toLowerCase(),decoded=rawDecoded||await decode(file,ext,'photo'),{rendered,...info}=decoded;
   p={id:id(),name:file.name,ext,kind:'photo',bytes:file.size,added:Date.now(),captureDate:await cameraDate(file),fileModified:file.lastModified||null,rating:0,flag:false,albumIds:[],edit:D.normalize(settings),versions:[],...info};
   if(folderId)p.albumIds.push(folderId);
   await db.insert(p,{original:file,rendered});items.push(p);
  }else{p.edit=D.normalize(settings);if(folderId&&!p.albumIds.includes(folderId))p.albumIds.push(folderId);await db.update(D.copy(p));}
  return p.id;
 }
 async function openDevelopFile(file,settings,key,rawDecoded=null){
  const saved=await persistPhoto(file,settings,key,rawDecoded),p=items.find(item=>item.id===saved);
  collection='all';$('search').value='';selected=p.id;panel='edit';paintLibrary();setView('detail');await loadSelection();return p.id;
 }
 window.FervorBay={persistPhoto,async photoFolders(){await ready();return D.copy(albums.filter(a=>a.photoProject));},async createPhotoFolder(name){await ready();const album={id:id(),name,photoProject:true,created:Date.now()};await db.saveAlbum(album);albums.push(album);return D.copy(album);},async folderPhotos(key){await ready();const photos=items.filter(p=>!p.deleted&&p.albumIds.includes(key));for(const p of photos){if(!Object.hasOwn(p,'captureDate')){const media=await db.media(p.id);p.captureDate=media?.original?await cameraDate(media.original):null;p.fileModified=media?.original?.lastModified||null;await db.update(D.copy(p));}}return D.copy(photos);},async savedPhoto(key){await ready();const p=items.find(item=>item.id===key&&!item.deleted);if(!p)throw Error('Photo not found.');return {record:D.copy(p),media:await db.media(key)};},decodeRawFile:file=>decode(file,'dng','photo'),openDevelopFile,readDevelopEdit:key=>{const p=items.find(item=>item.id===key);return p?D.copy(p.edit):null;},refreshDevelop(){renderPanel();setLayout();scheduleRender();},exportDevelop:exportFile,importFiles:async files=>{await ready();return addFiles(Array.from(files));},currentId:()=>active()?.id,async flush(){if(lastWriteError&&active())await save(active());await Promise.allSettled([...pendingWrites]);if(lastWriteError)throw lastWriteError;},toggleInspector(){showInspector=!showInspector;updateInspector();scheduleRender();},open,close,saveGenerated,openGenerated,saveOriginal,get active(){return !root.hidden;}};
})();
