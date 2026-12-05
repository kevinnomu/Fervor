/* One explicit MVP file route. Reject unsupported files before changing editors. */
(()=>{'use strict';
const imageExtensions=['png','jpg','jpeg','svg','webp','gif','bmp'];
const stitchExtensions=['jef','dst','pes','pec'];
const modelExtensions=['stl','glb','gltf','obj','ply','3mf','fbx','dae','usd','usda','usdc','usdz','amf','3ds','wrl','vrml'];
const dependencies=['bin','mtl','txt'];
const input=document.createElement('input');input.type='file';input.accept=['fer','json',...imageExtensions,...stitchExtensions,...modelExtensions].map(x=>'.'+x).join(',');input.id='mvp-open-file';input.hidden=true;document.body.append(input);let intendedWorkspace='bay';
function download(blob,name){const link=document.createElement('a');link.href=URL.createObjectURL(blob);link.download=name;link.click();if(/\.(stl|glb|dst|jef|pes|exp|zip|gcode)$/i.test(name))window.FervorDriveSync?.afterDownload();setTimeout(()=>URL.revokeObjectURL(link.href),30000);}
async function open(files,workspace=window.FervorApp?.active?.()||'bay'){
 const items=Array.from(files||[]);if(!items.length)return;
 const ext=file=>file.name.split('.').pop().toLowerCase(),file=items[0],kind=ext(file);
 if(workspace==='bay'&&items.every(item=>imageExtensions.includes(ext(item)))){
  await window.FervorSuite.open('bay');return window.FervorMVPLibrary.openPhotos(items);
 }
 if(items.length>1){
  if(items.some(f=>modelExtensions.includes(ext(f)))&&items.every(f=>[...imageExtensions,...modelExtensions,...dependencies].includes(ext(f)))){await window.FervorSuite.open('mold');return window.FervorMoldStudio.openFiles(items);}
  throw Error('Choose one editable project or Stitch artwork at a time.');
 }
 if(!['fer','json',...imageExtensions,...stitchExtensions,...modelExtensions,...dependencies].includes(kind))throw Error('Choose an editable .fer project, artwork, JEF/PES/PEC/DST stitches, or a supported 3D model.');
 if(kind==='fer')return window.FervorDocument.openFile(file);
 if(kind==='json'){
  let native=JSON.parse(await file.text());
  if(native.format==='FERVOR fabrication'&&native.workspace==='mold')native=native.project;
  const mold=['fervor-mold-builder','fervor-mold-json'].includes(native.format);
  window.FervorMVPAdmission.assertNative(mold?'mold':native.fvWorkspace||'stitch',native);
  if(mold){await window.FervorSuite.open('mold');return window.FervorMoldStudio.openSnapshot(native);}
  await window.FervorSuite.open('stitch');await window.FervorDocs.newDocument();await window.FervorWorkspace.restore({...native,fileId:window.FervorWorkspace.currentFileId()});window.FervorDocs.afterOpen();return;
 }
 if(modelExtensions.includes(kind)||workspace==='mold'&&[...imageExtensions,...dependencies].includes(kind)){
  await window.FervorSuite.open('mold');return window.FervorMoldStudio.openFiles(items);
 }
 // Parse machine files before switching away from the current project.
 if(stitchExtensions.includes(kind)){
  const bytes=await file.arrayBuffer();if(kind==='jef')JefCore.parse(bytes);else if(kind==='dst')FervorMachineFiles.readDst(bytes);else NOMU_PES.parse(bytes);
 }else if(!imageExtensions.includes(kind))throw Error('Open this supporting file together with its 3D model.');
 await window.FervorSuite.open('stitch');return window.FervorWorkspace.importArtwork(file);
}
input.onchange=()=>{const files=[...input.files],workspace=intendedWorkspace;input.value='';open(files,workspace).catch(window.FervorApp.report);};
window.FervorFiles={choose(workspace=window.FervorApp?.active?.()||'bay'){intendedWorkspace=workspace;input.multiple=workspace==='mold'||workspace==='bay';input.click();},open,download};
const dialog=document.createElement('dialog');dialog.id='fv-new-project';dialog.className='fv-app-dialog';dialog.setAttribute('aria-labelledby','fv-new-heading');dialog.innerHTML='<form><header><h2 id="fv-new-heading">Create new project</h2><button type="button" data-close aria-label="Close new project">×</button></header><label>Workspace<select name="workspace"><option value="stitch">Stitch</option><option value="mold">Mold · Shape Builder</option></select></label><label>Project name<input name="name" maxlength="100" placeholder="Untitled"></label><p role="status"></p><footer><button type="button" data-cancel>Cancel</button><button type="submit" data-primary>Create Project</button></footer></form>';document.body.append(dialog);
const form=dialog.querySelector('form');
// This picker shares the same shapes and preview renderer as Shape Builder.
dialog.querySelector('#fv-new-heading').textContent='New Project';
const workspaceField=form.elements.workspace;
const workspaceSection=document.createElement('section');
workspaceSection.className='studio-template-head';
workspaceSection.innerHTML='<div class="studio-choices" role="group" aria-label="Workspace"></div>';
const oldLabel=workspaceField.closest('label');
oldLabel.replaceWith(workspaceSection);
const workspaceChoices=workspaceSection.querySelector('.studio-choices');
const workspaceValue=document.createElement('input');
workspaceValue.type='hidden';workspaceValue.name='workspace';workspaceSection.append(workspaceValue);
const templates=document.createElement('section');
templates.className='studio-templates';
templates.innerHTML='<div class="studio-template-head"><h3 id="studio-shape-label">Choose a shape</h3><div class="studio-choices" role="group" aria-label="Shape categories"></div></div><div class="studio-tiles" role="group" aria-label="Starting shape"></div>';
workspaceSection.after(templates);
const categories=templates.querySelector('.studio-choices'),tiles=templates.querySelector('.studio-tiles');
let selectedTemplate='',category='';
function choice(group,label,value,choose){
 const button=document.createElement('button');
 button.type='button';button.dataset.choice=value;button.textContent=label;
 button.onclick=()=>choose(value);group.append(button);
}
function markChoice(group,value){
 for(const button of group.children)button.setAttribute('aria-pressed',String(button.dataset.choice===value));
}
for(const option of [...workspaceField.options].reverse()){
 choice(workspaceChoices,option.value==='mold'?'Mold':option.textContent,option.value,value=>{
   if(workspaceValue.value===value)return;
   workspaceValue.value=value;loadTemplates();
 });
}
const promptButton=document.createElement('button');
promptButton.type='submit';promptButton.dataset.startPrompt='';promptButton.textContent='Start from prompt';
form.querySelector('footer [data-primary]').after(promptButton);
function syncPrompt(){
 promptButton.disabled=!navigator.onLine||dialog.dataset.creating==='true';
 promptButton.textContent=navigator.onLine?'Start from prompt':'Start from prompt · Offline';
 promptButton.title=navigator.onLine?'Open a new design prompt':'Reconnect to start from a prompt';
}
for(const event of ['online','offline'])window.addEventListener(event,syncPrompt);
// Read existing project titles as well as names issued to still-unsaved drafts.
const nameKey='fervor-created-project-names-v1';
const nameField=form.elements.name;
let knownNames=[],typedName=false;
function issuedNames(){
 try{return JSON.parse(localStorage.getItem(nameKey)||'[]');}catch{return [];}
}
async function projectNames(){
 const files=window.FervorProjectFiles;
 const lists=await Promise.all([files.listPortable(),files.list()]);
 return [...lists.flat().map(row=>row.name),...issuedNames()].filter(name=>typeof name==='string');
}
function nextName(request,automatic,names){
 const clean=request.trim()||'Project',fold=s=>s.normalize('NFKC').toLowerCase(),used=new Set(names.map(fold));
 if(!automatic&&!used.has(fold(clean)))return clean;
 const base=clean.replace(/\s+#\d+$/,'').trim()||clean;
 let highest=0n;
 for(const name of names){
  const m=/^(.*?)\s+#(\d+)$/.exec(name);
  if(m&&fold(m[1])===fold(base)){const n=BigInt(m[2]);if(n>highest)highest=n;}
  if(fold(name)===fold(base)&&highest===0n)highest=1n;
 }
 let n=highest+1n,label;
 do{const suffix=' #'+n++;label=base.slice(0,nameField.maxLength-suffix.length).trimEnd()+suffix;}while(used.has(fold(label)));
 return label;
}
function baseName(){
 if(workspaceValue.value==='stitch')return 'Stitch';
 return selectedTemplate||'Model';
}
function suggestName(){if(!typedName)nameField.value=nextName(baseName(),true,knownNames);}
nameField.addEventListener('input',()=>{typedName=!!nameField.value.trim();});
let nameSession=0;
function beginNames(){
 typedName=false;const session=++nameSession;
 knownNames=issuedNames();projectNames().then(names=>{
  if(session!==nameSession)return;
  knownNames=names;const selected=document.activeElement===nameField&&nameField.selectionStart===0&&nameField.selectionEnd===nameField.value.length;
  suggestName();if(selected)nameField.select();
 }).catch(()=>{});
}
async function createNamedProject(kind,shape,request,automatic,fromPrompt){
 async function create(){
  const names=await projectNames(),name=nextName(request,automatic,names);
  if(fromPrompt&&!navigator.onLine)throw Error('Reconnect to start from a prompt.');
  if(fromPrompt&&kind==='mold'){
   await window.FervorSuite.open('mold');
   await window.FervorMoldStudio.startPrompt(name);
  }else{
   await window.FervorApp.adapter(kind).create(name);
   if(fromPrompt)window.FervorDesignChat.start(kind);
   else if(kind==='mold'&&shape)await window.FervorMold.openBaseShape(shape);
  }
  const issued=new Set(issuedNames());issued.add(name);
  try{localStorage.setItem(nameKey,JSON.stringify([...issued]));}catch{}
  knownNames=[...names,name];
 }
 if(navigator.locks)return navigator.locks.request('fervor-create-project',create);
 return create();
}

function paintTemplates(){
 const groups=window.FervorExamples.baseGroups();
 const names=category ? groups.find(g=>g.category===category).entries.map(e=>e.name) :
  groups.flatMap(g=>g.entries.slice(0,2).map(e=>e.name));
 if(!names.includes(selectedTemplate))selectedTemplate=names[0]||'';
 suggestName();tiles.replaceChildren();
 for(const name of names){
  const tile=document.createElement('button'),image=new Image(),label=document.createElement('span');
  tile.type='button';tile.setAttribute('aria-pressed',String(name===selectedTemplate));
  image.src=window.FervorExamples.studioImage(name) || window.FervorExamples.basePreview(name,'clay').src;image.alt='';image.loading='lazy';
  label.textContent=name;tile.append(image,label);
  tile.onclick=()=>{selectedTemplate=name;suggestName();for(const b of tiles.children)b.setAttribute('aria-pressed',String(b===tile));};
  tile.addEventListener('dblclick', () => {
   if (!dialog.dataset.creating && selectedTemplate === name) form.requestSubmit(form.querySelector('[data-primary]'));
  });
  tiles.append(tile);
 }
}
function loadTemplates(){
 markChoice(workspaceChoices,workspaceValue.value);
 syncPrompt();
 templates.hidden=workspaceValue.value!=='mold';
 if(templates.hidden){suggestName();return;}
 categories.replaceChildren();
 function pick(value){category=value;markChoice(categories,value);paintTemplates();}
 choice(categories,'Featured','',pick);
 for(const group of window.FervorExamples.baseGroups()){
  const label=({'Outline shapes & functional blanks':'Blanks','3D solids':'Solids'})[group.category] || group.category;
  choice(categories,label,group.category,pick);
 }
 selectedTemplate='';pick('');
}

for(const b of dialog.querySelectorAll('[data-close],[data-cancel]'))b.onclick=()=>dialog.close();
form.onsubmit=async event=>{event.preventDefault();const fromPrompt=event.submitter===promptButton;if(dialog.dataset.creating==='true'||(fromPrompt&&!navigator.onLine))return;const button=form.querySelector('[data-primary]'),kind=form.elements.workspace.value,name=form.elements.name.value.trim()||'Untitled';if(!['stitch','mold'].includes(kind))return;button.disabled=true;button.textContent='Creating…';dialog.dataset.creating='true';syncPrompt();for(const b of dialog.querySelectorAll('[data-close],[data-cancel]'))b.disabled=true;try{await createNamedProject(kind,selectedTemplate,typedName?name:baseName(),!typedName,fromPrompt);dialog.close();if(fromPrompt)document.querySelector('#'+(kind==='mold'?'ms-stage':'sl-viewport')+' .dc-card:not([hidden]) textarea')?.focus();}catch(error){dialog.querySelector('[role=status]').textContent=error.message;if(!dialog.open)dialog.showModal();}finally{button.disabled=false;button.textContent='Create Project';delete dialog.dataset.creating;syncPrompt();for(const b of dialog.querySelectorAll('[data-close],[data-cancel]'))b.disabled=false;}};
dialog.addEventListener('cancel',event=>{if(dialog.dataset.creating==='true')event.preventDefault();});
window.FervorNewProject={show(kind='mold'){form.elements.workspace.value=kind==='mold'?'mold':'stitch';form.elements.name.value='';dialog.querySelector('[role=status]').textContent='';beginNames();loadTemplates();if(!dialog.open)dialog.showModal();form.elements.name.focus();form.elements.name.select();}};
})();
