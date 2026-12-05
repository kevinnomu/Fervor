const dialog = document.createElement('dialog');
dialog.id = 'fv-new-project';
dialog.className = 'fv-app-dialog';
dialog.setAttribute('aria-labelledby', 'fv-new-heading');
dialog.innerHTML = `{{FV:file:studio/suite/new-project-form.html}}`;
document.body.append(dialog);
const form = dialog.querySelector('form');
const workspaceValue = form.elements.workspace;
const workspaceChoices = form.querySelector('[aria-label="Workspace"]');
const templates = form.querySelector('.studio-templates');
const promptButton = form.querySelector('[data-start-prompt]');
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
for (const button of workspaceChoices.children) {
  button.addEventListener('click', () => {
    if (workspaceValue.value === button.dataset.choice) return;
    workspaceValue.value = button.dataset.choice;
    loadTemplates();
  });
}
function syncPrompt(){
 promptButton.hidden=workspaceValue.value==='bay';
 promptButton.disabled=promptButton.hidden||!navigator.onLine||dialog.dataset.creating==='true';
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
 return [...lists.flat().map(row=>row.name),...(await window.FervorMVPLibrary?.folderNames?.()||[]),...issuedNames()].filter(name=>typeof name==='string');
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
 if(workspaceValue.value==='bay')return 'Photo folder';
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
  if(kind==='bay'){
   await window.FervorSuite.open('bay');await window.FervorMVPLibrary.createFolder(name);
  }else if(fromPrompt&&kind==='mold'){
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

const closeButtons = [...dialog.querySelectorAll('[data-close], [data-cancel]')];
const createButton = form.querySelector('[data-primary]');
const status = dialog.querySelector('[role=status]');

for (const button of closeButtons) button.onclick = () => dialog.close();

function setCreating(creating) {
  if (creating) dialog.dataset.creating = 'true';
  else delete dialog.dataset.creating;
  createButton.disabled = creating;
  createButton.textContent = creating ? 'Creating…' : 'Create Project';
  for (const button of closeButtons) button.disabled = creating;
  syncPrompt();
}

form.onsubmit = async event => {
  event.preventDefault();
  const fromPrompt = event.submitter === promptButton;
  const workspace = workspaceValue.value;
  if (dialog.dataset.creating || (fromPrompt && !navigator.onLine)) return;
  if (!['stitch', 'mold','bay'].includes(workspace)) return;

  setCreating(true);
  try {
    const name = typedName ? (nameField.value.trim() || 'Untitled') : baseName();
    await createNamedProject(workspace, selectedTemplate, name, !typedName, fromPrompt);
    dialog.close();
    if (fromPrompt) {
      const stage = workspace === 'mold' ? '#ms-stage' : '#sl-viewport';
      document.querySelector(stage + ' .dc-card:not([hidden]) textarea')?.focus();
    }
  } catch (error) {
    status.textContent = error.message;
    if (!dialog.open) dialog.showModal();
  } finally {
    setCreating(false);
  }
};

dialog.addEventListener('cancel', event => {
  if (dialog.dataset.creating) event.preventDefault();
});

window.FervorNewProject = {
  show(workspace = 'mold') {
    workspaceValue.value = ['mold','stitch','bay'].includes(workspace) ? workspace : 'mold';
    nameField.value = '';
    status.textContent = '';
    beginNames();
    loadTemplates();
    if (!dialog.open) dialog.showModal();
    nameField.focus();
    nameField.select();
  }
};
