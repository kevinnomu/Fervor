// This picker shares the same shapes and preview renderer as Shape Builder.
dialog.querySelector('#fv-new-heading').textContent='New Project';
const workspaceField=form.elements.workspace;
const workspaceSection=document.createElement('section');
workspaceSection.className='studio-template-head';
workspaceSection.innerHTML='<h3 id="studio-workspace-label">Workspace</h3><div class="studio-choices" role="group" aria-labelledby="studio-workspace-label"></div>';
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
 for(const group of window.FervorExamples.baseGroups())choice(categories,group.category,group.category,pick);
 selectedTemplate='';pick('');
}
