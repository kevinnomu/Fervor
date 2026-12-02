// This picker shares the same shapes and preview renderer as Shape Builder.
const templates=document.createElement('section');
templates.className='studio-templates';
templates.innerHTML='<div class="studio-template-head"><h3>Starting shape</h3><select aria-label="Template category"></select></div><div class="studio-tiles" role="group" aria-label="Starting shape"></div>';
const workspaceField=form.elements.workspace;
workspaceField.closest('label').after(templates);
const categories=templates.querySelector('select'), tiles=templates.querySelector('.studio-tiles');
let selectedTemplate='';
function paintTemplates(){
 const groups=window.FervorExamples.baseGroups();
 const names=categories.value ? groups.find(g=>g.category===categories.value).entries.map(e=>e.name) :
  groups.flatMap(g=>g.entries.slice(0,2).map(e=>e.name));
 if(!names.includes(selectedTemplate))selectedTemplate=names[0]||'';
 tiles.replaceChildren();
 for(const name of names){
  const tile=document.createElement('button'),image=new Image(),label=document.createElement('span');
  tile.type='button';tile.setAttribute('aria-pressed',String(name===selectedTemplate));
  image.src=window.FervorExamples.basePreview(name,'clay').src;image.alt='';image.loading='lazy';
  label.textContent=name;tile.append(image,label);
  tile.onclick=()=>{selectedTemplate=name;for(const b of tiles.children)b.setAttribute('aria-pressed',String(b===tile));};
  tiles.append(tile);
 }
}
function loadTemplates(){
 templates.hidden=workspaceField.value!=='mold';
 if(templates.hidden)return;
 categories.replaceChildren(new Option('Featured shapes',''));
 for(const group of window.FervorExamples.baseGroups())categories.add(new Option(group.category,group.category));
 selectedTemplate='';paintTemplates();
}
categories.onchange=paintTemplates;
workspaceField.addEventListener('change',loadTemplates);
