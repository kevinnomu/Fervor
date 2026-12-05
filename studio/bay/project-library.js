/* The MVP Bay is a local project library. It never opens the production service. */
(()=>{'use strict';
const root=document.getElementById('fervor-bay'),PF=window.FervorProjectFiles;
const library=document.createElement('main');library.id='mvp-bay-library';
library.innerHTML=`
<div id="mvp-bay-photo-tabs" role="tablist" aria-label="Open photos" hidden></div>
<div class="mvp-bay-strip" role="region" aria-label="Bay tools">
 <nav class="mvp-bay-filters" aria-label="Filter projects">
  <button type="button" data-filter="all" aria-pressed="true">All projects</button>
  <button type="button" data-filter="stitch" aria-pressed="false">Stitch</button>
  <button type="button" data-filter="mold" aria-pressed="false">Mold</button>
  <button type="button" data-filter="bay" aria-pressed="false">Bay folders</button>
 </nav>
 <button type="button" data-upload>Import photos…</button>
 <button type="button" data-drive-action="open" hidden>Open from Google Drive…</button>
 <button type="button" data-examples>Examples…</button>
 <div class="mvp-bay-backups" role="group" aria-label="Library backup">
  <button type="button" id="mvp-backup">Download backup</button>
  <button type="button" id="mvp-restore">Restore backup</button>
 </div>
</div>
<section class="mvp-bay-content"><header class="mvp-bay-heading"><div><div class="mvp-bay-heading-tools"><small>FERVOR / YOUR WORK</small></div><h1>Bay</h1><p>Projects, ready to pick up again.</p></div><button type="button" data-mvp-new>New project <span aria-hidden="true">+</span></button></header><div class="mvp-bay-toolbar"><strong id="mvp-bay-filter-label">All projects</strong><div class="mvp-bay-find"><input type="search" aria-label="Search projects" placeholder="Find a project…" id="mvp-bay-search"><label class="mvp-bay-sort">Sort<select id="mvp-bay-sort" aria-label="Sort projects"><option value="recent">Recently updated</option><option value="oldest">Oldest updated</option><option value="name-asc">Name A–Z</option><option value="name-desc">Name Z–A</option><option value="type">Type</option></select></label></div></div><p id="mvp-bay-status" role="status" aria-live="polite"></p><div id="mvp-bay-projects"></div><div id="mvp-bay-empty" hidden><h2>Start with an idea.</h2><p>Make something in Stitch or Mold. Save it here and return whenever you are ready.</p><div><button type="button" data-create="stitch">New Stitch project</button><button type="button" data-create="mold">New Mold project</button><button type="button" data-open-file>Open .fer or artwork</button></div></div><footer class="mvp-bay-footer"><p id="mvp-bay-storage-note"></p></footer></section>`;
root.append(library);window.FervorNavigation.mountLibrary(library);const work=root.querySelector('.bay-work');work.hidden=true;work.inert=true;
const by=id=>document.getElementById(id),status=by('mvp-bay-status');let rows=[],filter='all',refreshId=0,lastEditor='stitch';
let driveRows=[],driveError='',driveGeneration=0;
const names=new Intl.Collator(undefined,{numeric:true,sensitivity:'base'});
// Photo documents belong to this open Studio session. Downloads use the original resolution.
const documents=new Map();
const photoTabs=by('mvp-bay-photo-tabs');
const projectPage=library.querySelector('.mvp-bay-content');
let activeFolder=null,folderList=[],folderGeneration=0,folderOrder=[],navigating=false;
const folderPage=document.createElement('section');folderPage.className='mvp-bay-content bay-folder-page';folderPage.hidden=true;
folderPage.innerHTML='<header class="mvp-bay-heading"><div><button type="button" data-folders-back>← All folders</button><h1 data-folder-name></h1><p data-folder-count></p></div><label>Sort <select data-folder-sort aria-label="Sort photos"><option value="date-new">Date taken · newest</option><option value="date-old">Date taken · oldest</option><option value="recent">Recently added</option><option value="oldest">Oldest added</option><option value="name">Name A–Z</option><option value="type">File type</option></select></label><button type="button" data-folder-upload>+ Import photos</button></header><div class="bay-folder-drop">Drop photographs here or choose Import photos.</div><div class="bay-folder-grid"></div>';
library.append(folderPage);
const folderCards=document.createElement('div');folderCards.className='bay-folder-grid';projectPage.querySelector('#mvp-bay-projects').before(folderCards);
async function refreshFolders(){
 folderList=await window.FervorBay.photoFolders();paintFolders();
}
function paintFolders(){
 folderCards.replaceChildren();const query=by('mvp-bay-search').value.trim().toLowerCase();
 if(!['all','bay'].includes(filter))return;
 for(const folder of folderList.filter(f=>f.name.toLowerCase().includes(query))){
  const card=button('▱  '+folder.name,()=>openFolder(folder));card.className='bay-folder-card';card.title='Open photo folder';folderCards.append(card);
 }
}
async function openFolder(folder){
 activeFolder=folder;showProjects();projectPage.hidden=true;folderPage.hidden=false;
 folderPage.querySelector('[data-folder-name]').textContent=folder.name;await paintFolderPhotos();
}
async function paintFolderPhotos(){
 const folder=activeFolder;if(!folder)return;const token=++folderGeneration;
 const photos=await window.FervorBay.folderPhotos(folder.id);
 const order=folderPage.querySelector('[data-folder-sort]').value,cmp=(a,b)=>names.compare(a.name,b.name)||names.compare(a.id,b.id);
 const date=p=>p.captureDate||p.fileModified||p.added||0;
 photos.sort((a,b)=>order==='date-new'?date(b)-date(a)||cmp(a,b):order==='date-old'?date(a)-date(b)||cmp(a,b):order==='name'?cmp(a,b):order==='type'?names.compare((a.ext||a.name.split('.').pop()).toLowerCase(),(b.ext||b.name.split('.').pop()).toLowerCase())||cmp(a,b):(order==='oldest'?(a.added||0)-(b.added||0):(b.added||0)-(a.added||0))||cmp(a,b));
 if(token!==folderGeneration||activeFolder?.id!==folder.id)return;
 folderOrder=photos.map(p=>p.id);syncNav();
 folderPage.querySelector('[data-folder-count]').textContent=photos.length+' photos · Stored on this device';
 const grid=folderPage.querySelector('.bay-folder-grid');grid.replaceChildren();
 for(const p of photos){
  const card=button('',()=>openSavedPhoto(p.id));card.className='bay-folder-card';const img=new Image();img.alt='';img.src=p.thumb||'';img.loading='lazy';const label=document.createElement('span');label.textContent=p.name;const stamp=document.createElement('small');const date=p.captureDate||p.fileModified||p.added;stamp.textContent=date?new Date(date).toLocaleDateString()+(p.captureDate?' · Taken':p.fileModified?' · Modified':' · Imported'):'';card.append(img,label,stamp);grid.append(card);
 }
}
async function createFolder(name){
 const folder=await window.FervorBay.createPhotoFolder(name);await refreshFolders();await openFolder(folder);return folder;
}
async function keepPhoto(photo,folder){
 if(!photo||!folder)throw Error('Select a photo and a Bay folder.');
 photo.fullId=await window.FervorBay.persistPhoto(photo.file,photo.edit,photo.fullId,photo.rawDecoded,folder.id);
 photo.savedRevision=photo.revision;photo.dirty=false;photo.folderId=folder.id;
 importStatus.hidden=false;importStatus.textContent='Kept '+photo.name+' in '+folder.name;
 await paintFolderPhotos();
}
async function openSavedPhoto(key){
 const existing=[...documents.values()].find(p=>p.fullId===key);
 if(existing){activatePhoto(existing);return;}
 const {record,media}=await window.FervorBay.savedPhoto(key);
 if(!media?.original)throw Error('Original file unavailable.');
 const file=new File([media.original],record.name,{type:media.original.type}),url=URL.createObjectURL(media.rendered||file);
 try{const image=new Image();image.src=url;await image.decode();
 const photo=addPhotoTab(file,image,media.rendered?{rendered:media.rendered,width:record.width,height:record.height,thumb:record.thumb,mode:record.mode}:null,record.edit);
 photo.fullId=key;photo.folderId=activeFolder?.id;photo.savedRevision=0;activatePhoto(photo);
 }finally{URL.revokeObjectURL(url);}
}
const sheet=document.createElement('section');
sheet.id='mvp-bay-photo';sheet.className='bay-photo-sheet';sheet.hidden=true;
sheet.setAttribute('role','tabpanel');
sheet.innerHTML=`
 <div class="bay-photo-controls" role="group" aria-label="Photo adjustments">
  <label>Exposure <input type="range" name="exposure" min="-2" max="2" step=".1"></label>
  <label>Contrast <input type="range" name="contrast" min="-100" max="100"></label>
  <button type="button" data-rotate>Rotate 90°</button>
  <button type="button" data-vector aria-pressed="false">Vectorize</button>
  <button type="button" data-native aria-pressed="false">100%</button>
  <button type="button" data-bay-back>← Back to Bay</button><button type="button" data-prev aria-label="Previous photo">←</button><span data-index></span><button type="button" data-next aria-label="Next photo">→</button><button type="button" data-develop>Open full editor</button>
  <button type="button" data-photo-import>+ Import photos</button>
  <button type="button" data-photo-new>+ New project</button>
 </div>
 <div class="bay-photo-preview" aria-label="Image preview"></div>
 <footer><span data-photo-dimensions>Open for this session. Download to keep your edits.</span>
  <select data-keep-folder aria-label="Folder to keep photo in"></select><button type="button" data-keep>Keep in folder</button>
  <button type="button" data-folder-return hidden>Back to folder</button>
  <button type="button" data-original hidden>Download original DNG</button>
  <button type="button" data-download>Download PNG</button>
  <button type="button" data-close>Close photo</button>
 </footer>`;
library.append(sheet);
const preview=sheet.querySelector('.bay-photo-preview');
const vectorButton=sheet.querySelector('[data-vector]');
const downloadButton=sheet.querySelector('[data-download]');
let currentPhoto=null,renderFrame=0,photoSerial=0,fullPhoto=null;
const nativeButton=sheet.querySelector("[data-native]");
const fullBar=document.createElement("div");fullBar.className="bay-full-bar";fullBar.hidden=true;
fullBar.innerHTML=`<button type="button" data-return>← Back to photos</button><strong>Bay · Develop</strong><button type="button" data-bay-back>← Back to Bay</button><button type="button" data-prev aria-label="Previous photo">←</button><span data-index></span><button type="button" data-next aria-label="Next photo">→</button><button type="button" data-full-import>+ Import photos</button><button type="button" data-full-keep>Keep in folder</button><button type="button" data-full-export>Export full resolution</button><button type="button" data-full-new>+ New project</button>`;
work.before(fullBar);
function leaveFull(){
 if(!fullPhoto)return;
 const edit=window.FervorBay.readDevelopEdit(fullPhoto.fullId);
 if(edit){if(JSON.stringify(fullPhoto.edit)!==JSON.stringify(edit)){fullPhoto.edit=edit;fullPhoto.revision++;fullPhoto.dirty=true;fullPhoto.vector=false;fullPhoto.svg=null;}}
 const photo=fullPhoto;fullPhoto=null;root.classList.remove("bay-full-develop");work.hidden=true;work.inert=true;fullBar.hidden=true;library.hidden=false;activatePhoto(photo);
}
fullBar.querySelector("[data-return]").onclick=()=>leaveFull();
fullBar.querySelector("[data-full-keep]").onclick=()=>{leaveFull();sheet.querySelector('[data-keep-folder]').focus();};
fullBar.querySelector("[data-full-new]").onclick=()=>window.FervorNewProject.show(lastEditor);
fullBar.querySelector("[data-full-export]").onclick=()=>window.FervorBay.exportDevelop();
sheet.querySelector("[data-photo-new]").onclick=()=>window.FervorNewProject.show(lastEditor);
async function enterDevelop(){
 const photo=currentPhoto;if(!photo)return;const control=sheet.querySelector("[data-develop]");control.disabled=true;
 try{photo.fullId=await window.FervorBay.openDevelopFile(photo.file,photo.edit,photo.fullId,photo.rawDecoded);if(currentPhoto!==photo||root.hidden)return;fullPhoto=photo;cancelAnimationFrame(renderFrame);library.hidden=true;root.classList.add("bay-full-develop");work.hidden=false;work.inert=false;fullBar.hidden=false;window.FervorBay.refreshDevelop();}
 catch(error){window.FervorApp.report(error);}finally{control.disabled=false;syncNav();}
}
sheet.querySelector("[data-develop]").onclick=enterDevelop;

function photoNav(){
 if(activeFolder&&currentPhoto?.fullId&&folderOrder.includes(currentPhoto.fullId))return {ids:folderOrder,index:folderOrder.indexOf(currentPhoto.fullId),saved:true};
 const photos=[...documents.values()];return {ids:photos.map(p=>p.tab.id),index:photos.indexOf(currentPhoto),saved:false};
}
function syncNav(){
 const {ids,index}=photoNav();
 for(const panel of [sheet,fullBar]){
  panel.querySelector('[data-prev]').disabled=navigating||index<=0;
  panel.querySelector('[data-next]').disabled=navigating||index<0||index>=ids.length-1;
  panel.querySelector('[data-index]').textContent=index<0?'':(index+1)+' / '+ids.length;
 }
}
async function saveCurrentFolderPhoto(){
 if(currentPhoto?.dirty&&currentPhoto.folderId){const folder=folderList.find(f=>f.id===currentPhoto.folderId);if(folder)await keepPhoto(currentPhoto,folder);}
}
async function browsePhoto(delta){
 if(navigating||!currentPhoto)return;
 const {ids,index,saved}=photoNav(),next=ids[index+delta];if(!next)return;
 const full=!!fullPhoto;navigating=true;syncNav();
 try{if(full)leaveFull();await saveCurrentFolderPhoto();if(saved)await openSavedPhoto(next);else activatePhoto(documents.get(next));if(full&&currentPhoto)await enterDevelop();}
 catch(error){window.FervorApp.report(error);}finally{navigating=false;syncNav();}
}
async function backToBay(){
 if(fullPhoto)leaveFull();await saveCurrentFolderPhoto();
 if(activeFolder)await openFolder(activeFolder);else{showProjects();selectFilter(filter);paint();}
}
for(const panel of [sheet,fullBar]){
 panel.querySelector('[data-bay-back]').onclick=()=>backToBay().catch(window.FervorApp.report);
 panel.querySelector('[data-prev]').onclick=()=>browsePhoto(-1);
 panel.querySelector('[data-next]').onclick=()=>browsePhoto(1);
}
document.addEventListener('keydown',e=>{
 if(root.hidden||!currentPhoto||sheet.hidden&&!fullPhoto||e.defaultPrevented||e.metaKey||e.ctrlKey||e.altKey||e.shiftKey||e.target?.closest?.('input,textarea,select,[contenteditable],#mvp-bay-photo-tabs')||document.querySelector('dialog[open]'))return;
 if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();e.stopImmediatePropagation();void browsePhoto(e.key==='ArrowLeft'?-1:1);}
},true);
folderPage.querySelector('[data-folder-sort]').onchange=()=>paintFolderPhotos().catch(window.FervorApp.report);
function showProjects(){
 cancelAnimationFrame(renderFrame);currentPhoto=null;
 sheet.hidden=true;folderPage.hidden=true;projectPage.hidden=false;
 for(const photo of documents.values()){photo.tab.setAttribute('aria-selected','false');photo.tab.tabIndex=-1;}
 if(documents.size)documents.values().next().value.tab.tabIndex=0;
}
function tracePhoto(photo){
 const develop=window.FervorBayDevelop;
 const sample=develop.render(photo.image,photo.edit,{limit:640});
 const pixels=sample.getContext('2d').getImageData(0,0,sample.width,sample.height);
 const result=window.FervorVectorTrace.trace(pixels,null,{mode:'color',colors:6,paths:75});
 if(!result.shapes.length)throw Error('No visible shapes found in this image.');
 const namespace='http://www.w3.org/2000/svg';
 const svg=document.createElementNS(namespace,'svg');
 const quarterTurn=photo.edit.rotation%180!==0;
 svg.setAttribute('width',quarterTurn?photo.image.naturalHeight:photo.image.naturalWidth);
 svg.setAttribute('height',quarterTurn?photo.image.naturalWidth:photo.image.naturalHeight);
 svg.setAttribute('viewBox','0 0 '+result.width+' '+result.height);
 for(const shape of result.shapes){
  const path=document.createElementNS(namespace,'path');
  path.setAttribute('fill',shape.fill);path.setAttribute('fill-rule','evenodd');
  path.setAttribute('d',shape.loops.map(loop=>'M'+loop.map(point=>point.x.toFixed(2)+' '+point.y.toFixed(2)).join('L')+'Z').join(''));
  svg.append(path);
 }
 return svg;
}
function drawPhoto(){
 const photo=currentPhoto;if(!photo)return;
 try{
  if(photo.vector){photo.svg??=tracePhoto(photo);preview.replaceChildren(photo.svg);}
  else preview.replaceChildren(window.FervorBayDevelop.render(photo.image,photo.edit));
 }catch(error){
  if(photo.vector){photo.vector=false;drawPhoto();}
  window.FervorApp.report(error);
 }
 preview.classList.toggle('is-native',!!photo.native&&!photo.vector);
 nativeButton.setAttribute('aria-pressed',String(!!photo.native&&!photo.vector));nativeButton.disabled=photo.vector;
 const dims=window.FervorBayDevelop.geometry(photo.image.naturalWidth,photo.image.naturalHeight,photo.edit);
 sheet.querySelector('[data-photo-dimensions]').textContent=dims.w+' × '+dims.h+' px · '+(photo.vector?'Vector preview':photo.native?'100% · original pixels':'Fit · full-resolution source')+' · Download to keep edits.';
 vectorButton.setAttribute('aria-pressed',String(photo.vector));
 downloadButton.textContent=photo.vector?'Download SVG':'Download PNG';
 sheet.querySelector('[data-original]').hidden=!photo.rawDecoded;
}
function activatePhoto(photo){
 currentPhoto=photo;sheet.hidden=false;projectPage.hidden=true;folderPage.hidden=true;
 const keep=sheet.querySelector('[data-keep-folder]');keep.replaceChildren(new Option('Choose folder…',''),...folderList.map(f=>new Option(f.name,f.id)));keep.value=photo.folderId||activeFolder?.id||'';sheet.querySelector('[data-folder-return]').hidden=!activeFolder;
 for(const item of documents.values()){
  item.tab.setAttribute('aria-selected',String(item===photo));item.tab.tabIndex=item===photo?0:-1;
 }
 for(const button of library.querySelectorAll('[data-filter]'))button.setAttribute('aria-pressed','false');
 sheet.setAttribute('aria-labelledby',photo.tab.id);
 for(const input of sheet.querySelectorAll('input'))input.value=photo.edit[input.name];
 photo.tab.scrollIntoView({block:'nearest',inline:'nearest'});drawPhoto();syncNav();
}
function changeEdit(key,value){
 const photo=currentPhoto;if(!photo)return;
 photo.edit[key]=value;photo.revision++;photo.dirty=true;photo.svg=null;photo.vector=false;
 cancelAnimationFrame(renderFrame);renderFrame=requestAnimationFrame(drawPhoto);
}
for(const input of sheet.querySelectorAll('input'))input.oninput=()=>changeEdit(input.name,Number(input.value));
sheet.querySelector('[data-rotate]').onclick=()=>changeEdit('rotation',(currentPhoto.edit.rotation+90)%360);
nativeButton.onclick=()=>{if(currentPhoto){currentPhoto.native=!currentPhoto.native;preview.classList.toggle('is-native',currentPhoto.native);drawPhoto();}};
vectorButton.onclick=()=>{if(currentPhoto){currentPhoto.vector=!currentPhoto.vector;drawPhoto();}};
sheet.querySelector('[data-original]').onclick=()=>{if(currentPhoto?.rawDecoded)window.FervorFiles.download(currentPhoto.file,currentPhoto.name);};
downloadButton.onclick=async()=>{
 const photo=currentPhoto;if(!photo)return;
 try{
  const svg=photo.vector,revision=photo.revision,name=photo.name.replace(/\.[^.]+$/,'');
  let file;
  if(svg)file=new Blob([new XMLSerializer().serializeToString(photo.svg)],{type:'image/svg+xml'});
  else{
   const full=window.FervorBayDevelop.render(photo.image,photo.edit);
   file=await new Promise(resolve=>full.toBlob(resolve,'image/png'));
   if(!file)throw Error('The edited photo could not be exported.');
  }
  window.FervorFiles.download(file,name+(svg?'.svg':'-edited.png'));
  if(!svg&&photo.revision===revision)photo.dirty=false;
 }catch(error){window.FervorApp.report(error);}
};
async function closePhoto(photo){
 if(!photo)return;
 if(photo.folderId&&photo.dirty){const folder=folderList.find(f=>f.id===photo.folderId);if(folder)await keepPhoto(photo,folder);}
 if(photo.dirty&&!window.confirm('Close this photo and discard its unsaved edits?'))return;
 const all=[...documents.values()],i=all.indexOf(photo),neighbor=all[i+1]||all[i-1];
 photo.tab.parentElement.remove();documents.delete(photo.tab.id);
 if(currentPhoto===photo){if(neighbor)activatePhoto(neighbor);else if(activeFolder)await openFolder(activeFolder);else{preview.replaceChildren();showProjects();selectFilter(filter);}}
 photoTabs.hidden=!documents.size;syncNav();
}
sheet.querySelector('[data-close]').onclick=()=>closePhoto(currentPhoto).catch(window.FervorApp.report);
sheet.querySelector('[data-keep]').onclick=async()=>{try{let folder=folderList.find(f=>f.id===sheet.querySelector('[data-keep-folder]').value);if(!folder){window.FervorNewProject.show('bay');return;}await keepPhoto(currentPhoto,folder);}catch(e){window.FervorApp.report(e);}};
sheet.querySelector('[data-folder-return]').onclick=()=>backToBay().catch(window.FervorApp.report);
folderPage.querySelector('[data-folders-back]').onclick=()=>{activeFolder=null;showProjects();selectFilter('bay');paint();};
folderPage.querySelector('[data-folder-upload]').onclick=()=>choosePhotos();
function addPhotoTab(file,image,rawDecoded,edit){
 const tab=document.createElement('button');tab.type='button';tab.id='bay-photo-tab-'+(++photoSerial);
 tab.textContent=tab.title=file.name;tab.setAttribute('role','tab');tab.setAttribute('aria-controls',sheet.id);
 const photo={name:file.name,file,image,rawDecoded,edit:window.FervorBayDevelop.normalize(edit),tab,vector:false,svg:null,revision:0,dirty:false};
 const wrap=document.createElement('div');wrap.className='bay-photo-tab-wrap';
 const close=document.createElement('button');close.type='button';close.className='bay-tab-close';close.textContent='×';close.setAttribute('aria-label','Close '+file.name);close.onclick=()=>closePhoto(photo).catch(window.FervorApp.report);
 tab.onclick=()=>activatePhoto(photo);wrap.append(tab,close);photoTabs.append(wrap);documents.set(tab.id,photo);photoTabs.hidden=false;return photo;
}
photoTabs.onkeydown=event=>{
 const tabs=[...documents.values()].map(p=>p.tab),i=tabs.indexOf(event.target);
 if(i<0)return;
 const dest={ArrowLeft:(i+tabs.length-1)%tabs.length,ArrowRight:(i+1)%tabs.length,Home:0,End:tabs.length-1}[event.key];
 if(dest===undefined)return;
 event.preventDefault();tabs[dest].click();tabs[dest].focus();
};
function openPhotos(files){
 const selectedFiles=Array.from(files||[]);
 if(!selectedFiles.length)return Promise.resolve();
 const task=importQueue.catch(()=>{}).then(()=>importBatch(selectedFiles));importQueue=task;return task;
}
async function importBatch(files){
 if(fullPhoto)leaveFull();
 const destination=activeFolder;let first,done=0;const errors=[];
 importStatus.hidden=false;
 for(const file of files){
  importStatus.textContent='Importing '+(done+1)+' of '+files.length+' · '+file.name;
  await new Promise(resolve=>requestAnimationFrame(resolve));
  let url,rawDecoded=null;
  try{
   if(/\.dng$/i.test(file.name))rawDecoded=await window.FervorBay.decodeRawFile(file);
   url=URL.createObjectURL(rawDecoded?.rendered||file);
   const image=new Image();image.src=url;await image.decode();
   const photo=addPhotoTab(file,image,rawDecoded,window.FervorBayDevelop.defaults());
   if(destination)await keepPhoto(photo,destination);
   if(!first){first=photo;photoTabs.hidden=false;activatePhoto(photo);}
   photoTabs.hidden=false;syncNav();
  }catch(error){errors.push(file.name+': '+(error.message||error));}
  finally{if(url)URL.revokeObjectURL(url);done++;}
 }
 importStatus.textContent='Imported '+(done-errors.length)+' of '+files.length+' photos · '+documents.size+' open'+(errors.length?' · '+errors.length+' failed':'');
 if(destination&&activeFolder?.id===destination.id&&!currentPhoto)await paintFolderPhotos();
 if(errors.length)throw Error('Could not open '+errors.join(', ')+'.');
}
const photoInput=document.createElement('input');photoInput.type='file';photoInput.multiple=true;photoInput.hidden=true;
photoInput.accept='image/png,image/jpeg,image/webp,image/gif,image/bmp,image/svg+xml,image/avif,.dng';
library.append(photoInput);
const importStatus=document.createElement("p");importStatus.className="bay-import-status";importStatus.hidden=true;importStatus.setAttribute("role","status");importStatus.setAttribute("aria-live","polite");library.querySelector(".mvp-bay-strip").after(importStatus);
let importQueue=Promise.resolve();
function choosePhotos(){photoInput.multiple=true;photoInput.click();}
library.querySelector('[data-upload]').onclick=choosePhotos;
sheet.querySelector('[data-photo-import]').onclick=choosePhotos;
fullBar.querySelector('[data-full-import]').onclick=choosePhotos;
work.querySelector('#bay-import')?.addEventListener('click',event=>{event.preventDefault();event.stopImmediatePropagation();choosePhotos();},true);
work.querySelectorAll('[data-bay-action=import]').forEach(button=>button.addEventListener('click',event=>{event.preventDefault();event.stopImmediatePropagation();choosePhotos();},true));
photoInput.onchange=()=>{const files=[...photoInput.files];photoInput.value='';openPhotos(files).catch(window.FervorApp.report);};

{{FV:file:studio/bay/bay-storage.js}}function selectFilter(value){filter=['all','stitch','mold','bay'].includes(value)?value:'all';for(const b of library.querySelectorAll('[data-filter]'))b.setAttribute('aria-pressed',String(b.dataset.filter===filter));by('mvp-bay-filter-label').textContent=filter==='all'?'All projects':filter==='stitch'?'Stitch':filter==='bay'?'Bay folders':'Mold';}
function updated(row){const value=row.modified||row.updated||row.created||0;return typeof value==='number'&&Number.isFinite(value)?value:Date.parse(value)||0;}
function ordered(list){const sort=by('mvp-bay-sort').value,byName=(a,b)=>names.compare(String(a.name||'Untitled'),String(b.name||'Untitled'))||String(a.id).localeCompare(String(b.id));return list.sort((a,b)=>sort==='name-asc'?byName(a,b):sort==='name-desc'?-byName(a,b):sort==='type'?names.compare(a.workspace||'',b.workspace||'')||byName(a,b):(sort==='oldest'?updated(a)-updated(b):updated(b)-updated(a))||byName(a,b));}
const escapeName=name=>String(name||'Untitled').replace(/[\\/:*?"<>|]/g,'_');
function button(label,run){const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=async()=>{b.disabled=true;try{await run();}catch(error){status.textContent=error.message;window.FervorApp.report(error);}finally{b.disabled=false;}};return b;}
async function openRow(row,previous=false){
 if(row.remote && !previous && (navigator.onLine || !row.portable)){if(!navigator.onLine)throw Error('Reconnect to open this Drive project.');return FervorDriveSync.open(row.remote);}
 if(row.portable){const blob=await PF.openPortable(row.id,{previous});await window.FervorObjectEngine.restore(await blob.arrayBuffer(),previous?{}:{localId:row.id});if(previous)window.FervorWorkspace.notify('Previous verified version opened as a copy. Save to keep it.');}
 else {const saved=await PF.open(row.id);window.FervorMVPAdmission.assertNative('stitch',saved.project);await window.FervorSuite.open('stitch');await window.FervorDocs.openSaved(saved.name);await window.FervorWorkspace.restore({...saved.project,fileId:row.id});window.FervorDocs.afterOpen();}
}
function paint(){
 paintFolders();
 const guest=window.FervorProfiles.identity.kind==='guest';by('mvp-restore').disabled=guest;by('mvp-restore').title=guest?'Open Local to restore a backup.':'';
 const cloud=window.FervorDriveSync;
 const cloudButton=library.querySelector('[data-drive-action]');
 if(cloud){cloudButton.dataset.driveAction='account';cloudButton.hidden=false;cloudButton.textContent=cloud.connected?'Refresh Drive':'Connect Google Drive';cloudButton.onclick=async()=>{try{await cloud.authorize();await loadDrive();}catch(e){driveError=e.message;paint();}};}
 const merged=new Map(rows.map(r=>[r.id,r]));
 for(const remote of driveRows){
  const id=remote.appProperties?.projectId||'drive-'+remote.id;
  const local=merged.get(id);
  if(local && cloud?.hasPending(id)){merged.set(id,{...local,cloudAlternative:remote});continue;}
  merged.set(id,{...local,id,remote,name:remote.name.replace(/\.fer$/i,''),modified:remote.modifiedTime,workspace:remote.appProperties?.workspace||local?.workspace||'',portable:local?.portable});
 }
 const q=by('mvp-bay-search').value.trim().toLowerCase(),shown=ordered([...merged.values()].filter(r=>(filter==='all'||r.workspace===filter)&&(storageFilter==='all'||cloud?.projectState(r.id,!!r.remote)===storageFilter)&&String(r.name).toLowerCase().includes(q)));
 const target=by('mvp-bay-projects');target.replaceChildren();
 for(const row of shown){const card=document.createElement('article');card.className='mvp-project';card.dataset.projectId=row.id;const preview=button('',()=>openRow(row));preview.className='mvp-project-preview';preview.setAttribute('aria-label','Open '+row.name);if(/^data:image\/(png|jpeg|webp);base64,/.test(row.thumbnail||'')){const img=new Image();img.alt='';img.src=row.thumbnail;img.loading='lazy';preview.append(img);}else{preview.innerHTML=window.FervorIcon(row.workspace==='mold'?'mold':'stitch',62);}
  const meta=document.createElement('div');meta.className='mvp-project-meta';const title=document.createElement('h2');title.textContent=row.name||'Untitled';const detail=document.createElement('p');detail.textContent=(row.workspace==='mold'?'Mold':row.workspace==='stitch'?'Stitch':'Project')+' · '+(cloud?storageNames[cloud.projectState(row.id,!!row.remote)]:row.portable?'Editable .fer':'Recovery copy');const date=document.createElement('small');date.textContent=new Date(updated(row)||Date.now()).toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'});const actions=document.createElement('div');actions.className='mvp-project-actions';actions.append(button('Open',()=>openRow(row)));
  if(row.cloudAlternative)actions.append(button('Open Drive version as a copy',()=>cloud.open(row.cloudAlternative)));
  if(row.portable){actions.append(button('Download .fer',async()=>window.FervorFiles.download(await PF.openPortable(row.id),escapeName(row.name)+'.fer')));if(!cloud && window.FervorExternal?.driveEnabled)actions.append(button('Save to Google Drive…',()=>FervorExternal.drive(async()=>({name:row.name,blob:await PF.openPortable(row.id)}))));if(row.hasRecovery)actions.append(button('Recover previous',()=>openRow(row,true)));}
  meta.append(title,detail,date,actions);card.append(preview,meta);target.append(card);
 }
 by('mvp-bay-empty').hidden=shown.length>0||folderCards.childElementCount>0;by('mvp-bay-empty').querySelector('h2').textContent=(storageFilter!=='all'||rows.length||driveRows.length)?'No matching projects.':'Start with an idea.';by('mvp-bay-empty').querySelector('p').hidden=storageFilter!=='all'||rows.length>0||driveRows.length>0;
 status.textContent=(driveError?driveError+' · ':'')+shown.length+' project'+(shown.length===1?'':'s');
 by('mvp-bay-storage-note').textContent=cloud?(cloud.connected?'Google Drive connected · Changes sync after your first save or export.':'Connect Google Drive to see your synced projects on this device.'):window.FervorProfiles.identity.kind==='guest'?'Guest session · Download your work to keep it. Open Local to restore backups.':'Saved on this device · Download a .fer or backup for an independent copy.';
}
async function refresh(){const token=++refreshId;try{const [portable,native]=await Promise.all([PF.listPortable(),PF.list()]);if(token!==refreshId)return;const ids=new Set(portable.map(r=>r.id)),map=new Map(native.map(r=>[r.id,r]));rows=[...portable.filter(r=>['stitch','mold'].includes(r.workspace)),...native.filter(r=>r.type==='stitch'&&r.workspace!=='screen'&&!ids.has(r.id)&&PF.isActive(r,map)).map(r=>({...r,workspace:'stitch',portable:false}))].sort((a,b)=>(b.modified||b.updated||0)-(a.modified||a.updated||0));paint();}catch(error){status.textContent='Projects could not be loaded: '+error.message;throw error;}}
async function loadDrive(){
 const sync=window.FervorDriveSync, seq=++driveGeneration;
 if(!sync?.connected)return;
 try{const result=await sync.list();if(seq===driveGeneration){driveRows=result;driveError='';}}
 catch(e){if(seq===driveGeneration)driveError=e.message;}
 paint();
}
for(const event of ['fervor:drive-connected','fervor:drive-files','online'])window.addEventListener(event,()=>{if(!root.hidden)void loadDrive();});
async function enter(){library.hidden=false;await refreshFolders();await refresh();void loadDrive();}
async function backup(){status.textContent='Preparing backup…';try{const value=await window.FervorBackup.create();window.FervorFiles.download(new Blob([JSON.stringify(value)],{type:'application/json'}),'FERVOR_MVP_'+String(window.FervorRelease?.version||'MVP').replaceAll('.','_')+'_Backup.json');status.textContent='Backup downloaded.';return true;}catch(error){status.textContent='Backup failed: '+error.message;throw error;}}
const restoreInput=document.createElement('input');restoreInput.type='file';restoreInput.accept='.json';restoreInput.hidden=true;library.append(restoreInput);
restoreInput.onchange=async()=>{const file=restoreInput.files[0];restoreInput.value='';if(!file)return;const control=by('mvp-restore');control.disabled=true;status.textContent='Checking backup…';try{const result=await window.FervorBackup.restore(JSON.parse(await file.text()));status.textContent='Restored '+result.records+' records.'+(result.recoveredDraft?' The restored Builder draft is an editable copy in Bay.':'')+' Reload to finish; your current project is preserved.';const reload=button('Reload now',()=>location.reload());status.append(' ',reload);}catch(error){status.textContent='Restore stopped: '+error.message;}finally{control.disabled=window.FervorProfiles.identity.kind==='guest';}};
by('mvp-backup').onclick=()=>backup().catch(window.FervorApp.report);by('mvp-restore').onclick=()=>restoreInput.click();
library.querySelector('[data-mvp-new]').onclick=()=>window.FervorNewProject.show(lastEditor);
for(const b of library.querySelectorAll('[data-create]'))b.onclick=()=>window.FervorNewProject.show(b.dataset.create);
for(const b of library.querySelectorAll('[data-open-file]'))b.onclick=()=>{window.FervorFiles.choose('bay');};
library.querySelector('[data-examples]').onclick=()=>{window.FervorApp.execute('examples',{workspace:'bay'}).catch(window.FervorApp.report);};
for(const b of library.querySelectorAll('[data-filter]'))b.onclick=()=>{activeFolder=null;showProjects();selectFilter(b.dataset.filter);paint();};
by('mvp-bay-search').oninput=paint;by('mvp-bay-sort').onchange=paint;
root.ondragover=e=>{if(e.dataTransfer.types.includes('Files'))e.preventDefault();};root.ondrop=e=>{if(e.dataTransfer.files.length){e.preventDefault();window.FervorFiles.open([...e.dataTransfer.files],'bay').catch(window.FervorApp.report);}};
window.addEventListener('fervor:project-files-change',()=>{if(!root.hidden)refresh().catch(window.FervorApp.report);});
window.FervorBay.open=async()=>{if(fullPhoto)leaveFull();document.getElementById('fervor-home').hidden=true;document.body.classList.remove('fervor-home-open');document.body.classList.add('fv-bay-active');root.hidden=false;await enter();};
window.FervorHub={enter,leave(){},showPage:()=>window.FervorSuite.open('bay'),flush:()=>window.FervorBay.flush(),currentId:()=>null,saveActive:()=>window.FervorBay.flush(),backup,get lastEditor(){return lastEditor;},set lastEditor(value){if(['mold','stitch'].includes(value))lastEditor=value;},api:async()=>{throw Error('Production records are outside the MVP.');}};
window.FervorMVPLibrary=Object.freeze({refresh,openRow,backup,openPhotos,showStorage,createFolder,folderNames:async()=>(await window.FervorBay.photoFolders()).map(f=>f.name)});
})();
