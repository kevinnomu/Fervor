/* FERVOR 5 — Stitch shell.
   Everything around the stitch engine: design tabs, menus, panels, canvas sizing, flyouts,
   command finder, drag-and-drop, rulers and keyboard shortcuts. The engine (stitch/engine.js)
   owns the design, stitches and export; this file only calls its public APIs:
   window.FervorWorkspace, window.FervorZoom, window.FervorTools and window.FervorCanvasMetrics. */
(()=>{'use strict';
const $=id=>document.getElementById(id);
const app=$('stitch-lab'),body=document.body,viewport=$('sl-viewport'),canvas=$('design-canvas');
if(!app||!viewport||!canvas||!window.FervorWorkspace)return;
const W=window.FervorWorkspace,typing=e=>e.target?.matches?.('input,textarea,select,[contenteditable]');
const stitchActive=()=>!window.FervorStitchKeys||window.FervorStitchKeys();
const click=id=>$(id)?.click();

/* ---------- Design tabs ---------- */
const tabBar=$('fv22-project-tabs'),addTab=$('fv22-new-project'),session=window.FervorProjectSession,projectFiles=window.FervorProjectFiles;
let workspace='stitch',banks={stitch:null,screen:null};let tabs=[],activeId=null,nextId=1,switching=false,restored=false;
const activeTab=()=>tabs.find(t=>t.id===activeId);
const fileId=t=>t?.storedId||t?.data?.fileId;
const snapshot=()=>{try{return W.snapshot()}catch(_){return null}};
function rememberTabs(){
 if(restored)session.remember(workspace,tabs.map(fileId),fileId(activeTab()));
}
async function saveActive(force=false){
 const t=activeTab();if(!t||switching&&!force)return;
 if(W.hasContent()&&await W.saveCurrent()===null)throw Error('Restore this design from Recently Deleted before closing or switching tabs.');
 t.data=structuredClone(snapshot());t.storedId=W.currentFileId()||t.data?.fileId||null;if(t.data)t.data.fileId=t.storedId;t.title=W.currentName()||t.title;
 rememberTabs();
}
function makeTab(title,data=null){
 const t={id:nextId++,title:String(title||'Untitled'),data,storedId:data?.fileId||null};
 tabs.push(t);activeId=t.id;renderTabs();return t;
}
function renderTabs(){
 tabBar.querySelectorAll('.sl-doc').forEach(el=>el.remove());
 for(const t of tabs){
  const b=document.createElement('div');b.className='sl-doc'+(t.id===activeId?' active':'');b.dataset.projectId=fileId(t)||'';b.dataset.workspace=workspace;
  const name=document.createElement('button');name.type='button';name.className='sl-doc-name';name.textContent=t.title;
  name.title=t.title+' · Double-click to rename · Option + ←/→ to reorder';
  if(t.id===activeId)name.setAttribute('aria-current','true');
  name.addEventListener('dblclick',async e=>{e.preventDefault();if(activeId!==t.id)await switchTo(t.id);if(activeId===t.id)renameActive();});
  name.addEventListener('keydown',e=>{if(e.key==='F2'){e.preventDefault();switchTo(t.id).then(()=>{if(activeId===t.id)renameActive();});}});
  const close=document.createElement('button');close.type='button';close.textContent='×';close.setAttribute('aria-label','Close '+t.title);
  close.addEventListener('click',e=>{e.stopPropagation();closeTab(t.id).catch(e=>W.notify(e.message,true))});
  b.addEventListener('click',()=>switchTo(t.id));
  session.bindReorder(b,tabs,t,`[data-tab-id="${t.id}"] .sl-doc-name`,()=>{renderTabs();rememberTabs();tabBar.querySelector(`[data-tab-id="${t.id}"] .sl-doc-name`)?.focus({preventScroll:true});});
  b.append(name,close);tabBar.insertBefore(b,addTab);
 }
}
async function restoreTab(tab){
 if(tab.data)await W.restore({...structuredClone(tab.data),fileId:fileId(tab)||null});
 else if(fileId(tab))await W.restoreSaved(await projectFiles.open(fileId(tab)));
 else await W.newBlank(tab.title);
}
async function switchTo(id,{save=true}={}){
 if(switching||id===activeId)return;const next=tabs.find(t=>t.id===id);if(!next)return;switching=true;
 try{if(save)await saveActive(true);await restoreTab(next);activeId=id;session.touch(fileId(next),next.data?.fv18Blank);if(!fullTools&&!window.FervorScreen?.active)guidedStep(W.hasSourceArtwork()?'prepare':'preview',false);}
 catch(error){W.notify(error.message,true);}finally{switching=false;renderTabs();rememberTabs();}
}

async function closeTab(id){
 if(switching)return;
 let index=tabs.findIndex(t=>t.id===id);if(index<0)return;
 const target=tabs[index],original=activeId,kind=workspace;let changed=false;
 if(!await window.FervorProjectSave.prompt(kind,{closing:true,name:target.title,identity:fileId(target)||null,isAvailable:()=>workspace===kind&&tabs.includes(target),
  async activate(){if(activeId!==id){changed=true;await switchTo(id);}if(activeId!==id)throw Error('This design could not be opened. Your tab remains open.');},
  async restore(){if(changed&&tabs.some(t=>t.id===original)){await switchTo(original,{save:false});changed=false;}},
  beforeClose:async()=>{if(activeId===id)await saveActive();}
 }))return;
 index=tabs.findIndex(t=>t.id===id);if(index<0)return;
 if(id===activeId){
  const next=tabs[index+1]||tabs[index-1];
  if(next){await switchTo(next.id,{save:false});if(activeId!==next.id)return;}
  else {tabs.splice(index,1);activeId=null;await newDocument();return;}
 }
 tabs.splice(index,1);renderTabs();rememberTabs();
}
async function newDocument(){
 if(switching)return;await ensureTabs();if(switching)return;switching=true;
 try{await saveActive(true);const old=activeTab();if(old&&!fileId(old)&&old.data?.fv18Blank)tabs.splice(tabs.indexOf(old),1);const name='Untitled '+nextId;makeTab(name);await W.newBlank(name);if(workspace==='screen'){window.FervorScreen?.restore(null);if(window.FervorScreen?.active)window.FervorScreen.draw();}}
 finally{switching=false;renderTabs();rememberTabs();}
 body.classList.remove('fervor-home-open');$('fervor-home').hidden=true;
}

let initialization;
function ensureTabs(){return initialization??=(async()=>{
 await W.initialized;
 try{
  const [saved,print]=await Promise.all([session.available('stitch'),session.available('screen')]);
  const toTabs=saved=>saved.items.map(item=>({id:nextId++,title:item.name,storedId:item.id}));
  const printTabs=toTabs(print);banks.screen={tabs:printTabs,activeId:(printTabs.find(t=>fileId(t)===print.active)||printTabs[0])?.id||null};session.remember('screen',printTabs.map(fileId),fileId(printTabs.find(t=>t.id===banks.screen.activeId)));
  if(saved.items.length){
   tabs=toTabs(saved);const tab=tabs.find(t=>fileId(t)===saved.active)||tabs[0];switching=true;
   try{await restoreTab(tab);activeId=tab.id;}finally{switching=false;}
  }
 }catch(error){W.notify(error.message,true);}
 if(!activeTab())makeTab(W.currentName()||'Untitled',snapshot());
 restored=true;window.FervorDocs.ready=true;renderTabs();rememberTabs();
})();}
async function switchWorkspace(kind){
 if(!['stitch','screen'].includes(kind))throw Error('Unsupported textile workspace.');await ensureTabs();if(kind===workspace)return;
 if(switching)throw Error('A textile document is still opening.');switching=true;
 try{await saveActive(true);banks[workspace]={tabs,activeId};workspace=kind;const bank=banks[kind];tabs=bank?.tabs||[];activeId=bank?.activeId||null;const target=activeTab()||tabs[0];
  if(target){await restoreTab(target);activeId=target.id;}else{await W.newBlank(kind==='screen'?'Untitled Print':'Untitled embroidery');const blank=snapshot();delete blank.garmentLayout;delete blank.fv8;await W.restore(blank);makeTab(W.currentName(),snapshot());}
 }finally{switching=false;renderTabs();rememberTabs();}
}
async function copyToOther(){const from=workspace,to=from==='stitch'?'screen':'stitch';await saveActive();const source=snapshot();if(!W.hasContent())throw Error('Open a design to copy.');const copy=structuredClone(source);copy.fileId=crypto.randomUUID();copy.sourceName=W.currentName()+' — '+(to==='screen'?'Print':'embroidery')+' copy';copy.fvWorkspace=to;if(to==='screen')delete copy.fv8;await window.FervorSuite.open(to);await window.FervorDocs.openSaved(copy.sourceName);await W.restore(copy);if(to==='screen')window.FervorScreen.enter();window.FervorDocs.afterOpen();await W.saveCurrent();return copy.fileId;}
function renameActive(){
 session.renameProject(W.currentName(),async name=>{
  if(W.currentFileId())await projectFiles.edit('rename',W.currentFileId(),name);
  else W.renameCurrent(name);
  window.FervorDocs.afterOpen();
 });
}
async function duplicateActive(){
 await ensureTabs();
 try{
  const saved=await W.saveCurrent();
  if(!saved)throw Error('Restore this design from Recently Deleted before duplicating it.');
  const item=await projectFiles.edit('copy',saved.id);
  await W.openRecent(await projectFiles.open(item.id));W.notify('Opened '+item.name+'.');
 }catch(error){W.notify(error.message,true);}
}
window.FervorDocs={ready:false,ensureTabs,switchWorkspace,copyToOther,get workspace(){return workspace;},currentFileId(kind=workspace){return kind===workspace?W.currentFileId():fileId(banks[kind]?.tabs.find(t=>t.id===banks[kind].activeId));},async flush(kind=workspace){if(kind===workspace)await saveActive();},
 async beforeOpen(name){if(!this.ready||switching||body.classList.contains('fv18-empty'))return;await saveActive();makeTab(name);},
 afterOpen(){
  if(switching)return;
  const t=activeTab();if(!t)return;
  t.title=W.currentName()||t.title;t.storedId=W.currentFileId();t.data=null;
  session.touch(t.storedId,body.classList.contains('fv18-empty'));renderTabs();rememberTabs();
 },
 saved(id){if(W.currentFileId()===id){const t=activeTab();if(t){t.storedId=id;rememberTabs();}}},
 newDocument,saveActive,renderTabs,rename:renameActive,
 async openSaved(name){await saveActive();const t=activeTab();if(t&&!fileId(t)&&t.data?.fv18Blank){t.title=name;return;}makeTab(name);},
 async activateSaved(id){
  await ensureTabs();
  if(!id)return false;
  if(W.currentFileId()===id){session.touch(id,body.classList.contains('fv18-empty'));return true;}
  const tab=tabs.find(t=>fileId(t)===id);if(!tab)return false;
  await switchTo(tab.id);return activeId===tab.id;
 }};
window.addEventListener('fervor:project-file-renamed',e=>{
 for(const tab of tabs){
  if(fileId(tab)!==e.detail.id)continue;
  if(tab.data)tab.data.sourceName=e.detail.name;
  tab.title=e.detail.name;
 }
 renderTabs();
});
addTab.addEventListener('click',()=>newDocument().catch(e=>W.notify(e.message,true)));
$('sl-rename-design').addEventListener('click',renameActive);
$('sl-copy-design').addEventListener('click',duplicateActive);
ensureTabs();
let lastName=W.currentName();
document.addEventListener('change',e=>{if(e.target?.id==='file-input')setTimeout(()=>{const n=W.currentName();if(n!==lastName){lastName=n;window.FervorDocs.afterOpen();}},600);});

/* ---------- Menus and popovers ---------- */
function popover(button,panel){
 const set=open=>{panel.hidden=!open;button.setAttribute('aria-expanded',String(open));};
 button.addEventListener('click',e=>{e.stopPropagation();set(panel.hidden);});
 document.addEventListener('pointerdown',e=>{if(!panel.hidden&&!panel.contains(e.target)&&!button.contains(e.target))set(false);});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!panel.hidden){set(false);button.focus();}});
 return set;}
const setMenu=popover($('sl-more'),$('sl-more-menu'));
const closeBrandFiles=popover($('fv-brand-chevron'),$('fv-brand-files-menu'));
$('fv-brand-project-files').addEventListener('click',()=>{
 closeBrandFiles(false);window.FervorFileBrowser.show($('fv-brand-chevron'));
});
$('sl-more-menu').addEventListener('click',e=>{const item=e.target.closest('button');if(!item)return;setMenu(false);if(item.dataset.proxy)click(item.dataset.proxy);});
popover($('sl-appearance'),$('finish-settings'));
// File actions that used to be duplicated across the page all route to the engine's own buttons.
$('export-jef-bottom').addEventListener('click',()=>click('export-jef'));
$('sl-save').addEventListener('click',()=>{click('recent-save');window.FervorDocs.saveActive();renderTabs();});
$('sl-commands').addEventListener('click',()=>openCommands());
$('sl-add-file').addEventListener('click',()=>click('fv22-add-image-input'));
$('fv22-add-image-input').addEventListener('change',async e=>{const files=[...(e.target.files||[])];e.target.value='';for(const f of files)await W.addImage(f);});
$('sl-layers').addEventListener('click',()=>{W.goToStage('create');click('tab-layers');setInspector(true);});
// Blank canvas: the three ways to start.
$('sl-empty-open').addEventListener('click',()=>W.openArtwork());
$('sl-empty-text').addEventListener('click',()=>{setInspector(true);$('jump-to-text').click();});
$('sl-empty-sample').addEventListener('click',async()=>{await W.loadSample();if(!fullTools)guidedStep('prepare',!narrow.matches);});
$('hoop-fit-status').addEventListener('click',()=>{W.goToStage('finish');click('tab-tools');setInspector(true);});
$('notice-close').addEventListener('click',()=>{$('notice').hidden=true;});
// "?" buttons reveal the longer explanation for a section in place.
app.addEventListener('click',e=>{const b=e.target.closest('.sl-help-toggle');if(!b)return;const box=$(b.getAttribute('aria-controls'));if(!box)return;box.hidden=!box.hidden;b.setAttribute('aria-expanded',String(!box.hidden));});

/* ---------- Canvas backing store follows the visible viewport ----------
   The engine works in millimetres; resizing the bitmap only changes resolution. */
let scheduled=false,prevW=0,prevH=0;
function syncCanvas(){scheduled=false;if(body.classList.contains('fervor-home-open'))return;const r=viewport.getBoundingClientRect();if(!r.width||!r.height)return;
 const onGarment=app.classList.contains('sl-garment');
 const ratio=Math.min(devicePixelRatio||1,onGarment?2:1.5,(onGarment?3200:2200)/r.width,(onGarment?2100:1400)/r.height);
 const w=Math.max(1,Math.round(r.width*ratio)),h=Math.max(1,Math.round(r.height*ratio));
 if(w===prevW&&h===prevH)return;const oldW=canvas.width||1200,oldH=canvas.height||650,pan=window.FervorZoom?.getPan?.()||{x:0,y:0};
 canvas.width=w;canvas.height=h;prevW=w;prevH=h;window.FervorZoom?.panBy?.(pan.x*(w/oldW-1),pan.y*(h/oldH-1));}
function scheduleCanvas(){if(!scheduled){scheduled=true;requestAnimationFrame(syncCanvas);}}
new ResizeObserver(scheduleCanvas).observe(viewport);
new MutationObserver(scheduleCanvas).observe(app,{attributes:true,attributeFilter:['class']});
new MutationObserver(scheduleCanvas).observe(body,{attributes:true,attributeFilter:['class']});
requestAnimationFrame(scheduleCanvas);
$('sl-fit-hoop').addEventListener('click',()=>window.FervorZoom?.fitHoop?.());

/* ---------- Inspector, focus mode and small screens ---------- */
const inspectorToggle=$('sl-inspector-toggle'),narrow=matchMedia('(max-width:900px)');
window.FervorStitchInspector=setInspector;
function setInspector(open){if(open&&window.FervorFloatingTools?.owns('sl'))return;app.classList.toggle('sl-inspector-closed',!open);inspectorToggle.setAttribute('aria-expanded',String(open));inspectorToggle.title=open?'Hide settings':'Show settings';scheduleCanvas();}
inspectorToggle.addEventListener('click',()=>setInspector(app.classList.contains('sl-inspector-closed')));
if(narrow.matches)setInspector(false);
narrow.addEventListener('change',()=>setInspector(!narrow.matches));
function setFocus(on){body.classList.toggle('fv13-focus',on);const b=$('sl-focus');b.setAttribute('aria-pressed',String(on));b.title=on?'Exit focus · Esc':'Focus canvas · Shift F';scheduleCanvas();}
$('sl-focus').addEventListener('click',()=>setFocus(!body.classList.contains('fv13-focus')));
window.FervorFocus={exit:()=>setFocus(false),isActive:()=>body.classList.contains('fv13-focus')};

/* Guided controls use the same canvas, inspector and export checks as the full editor. */
const modeButton=$('sl-tool-mode');
const thresholdField=$('threshold').closest('.sl-field');
const thresholdHome=document.createComment('Artwork threshold');
thresholdField.before(thresholdHome);
const guidedSource=$('sl-t-source').closest('section');
const thresholdLabel=thresholdField.querySelector('label');
const originalThresholdLabel=thresholdLabel.textContent;
let fullTools=false;
try{fullTools=localStorage.getItem('fervor.stitch.allTools')==='1';}catch{}
function setToolMode(full){
 if(full)thresholdHome.after(thresholdField);else guidedSource.append(thresholdField);
 thresholdLabel.textContent=full?originalThresholdLabel:'Include lighter pixels';
 fullTools=full;app.classList.toggle('sl-guided',!full);
 modeButton.setAttribute('aria-pressed',String(full));modeButton.textContent=full?'Guided workflow':'All tools';
 try{localStorage.setItem('fervor.stitch.allTools',full?'1':'0');}catch{}
}
function guidedStep(step,openPanel=true){
 if(step==='import'){click('file-input');return;}
 app.dataset.guideStep=step;
 updateGuidedAction();
 for(const b of app.querySelectorAll('[data-guide-action]')){
  if(b.dataset.guideAction===step)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current');
 }
 
 const tab={prepare:'design',preview:'sequence',export:'tools'}[step];
 click('tab-'+tab);
 const view=step==='prepare'&&W.hasSourceArtwork()?'artwork':step==='preview'?'realistic':'thread';
 app.querySelector('[data-view="'+view+'"]')?.click();
 if(openPanel)setInspector(step!=='preview'||!narrow.matches);
}
modeButton.addEventListener('click',()=>{
 setToolMode(!fullTools);
 if(!fullTools)guidedStep(W.hasSourceArtwork()?'prepare':'preview',!narrow.matches);
});
for(const b of app.querySelectorAll('[data-guide-action]'))b.addEventListener('click',()=>guidedStep(b.dataset.guideAction));
window.addEventListener('fervor-artwork-imported',()=>{if(!fullTools)guidedStep('prepare',!narrow.matches);});
window.addEventListener('fervor-stitch-file-imported',()=>{if(!fullTools)guidedStep('preview',!narrow.matches);});
setToolMode(fullTools);
app.dataset.guideStep='prepare';
app.querySelector('[data-guide-action="prepare"]').setAttribute('aria-current','step');
function updateGuidedAction(){
 const step=app.dataset.guideStep;
 $('sl-guide-next').textContent=step==='export'?($('export-jef').disabled?'Adjust size & hoop':'Save JEF'):step==='preview'?'Check hoop →':'Preview stitching →';
}
$('sl-guide-next').addEventListener('click',()=>{
 const step=app.dataset.guideStep;
 if(step==='export'&&!$('export-jef').disabled)click('export-jef');
 else guidedStep(step==='export'?'prepare':step==='preview'?'export':'preview');
});
new MutationObserver(updateGuidedAction).observe($('export-jef'),{attributes:true,attributeFilter:['disabled']});
function syncGuidedAvailability(){
 const blank=body.classList.contains('fv18-empty');
 $('sl-guide-next').hidden=blank||fullTools;
 for(const b of app.querySelectorAll('[data-guide-action]')){
  b.disabled=blank&&b.dataset.guideAction!=='import';
  if(b.dataset.guideAction===(blank?'import':app.dataset.guideStep))b.setAttribute('aria-current','step');
  else b.removeAttribute('aria-current');
 }
 if(!fullTools)thresholdField.hidden=blank||!W.hasSourceArtwork();
 else thresholdField.hidden=false;
}
new MutationObserver(syncGuidedAvailability).observe(body,{attributes:true,attributeFilter:['class']});
modeButton.addEventListener('click',syncGuidedAvailability);
window.addEventListener('fervor-artwork-imported',syncGuidedAvailability);
syncGuidedAvailability();
/* ---------- Shapes and align flyouts ---------- */
const api=window.FervorTools,fly=document.createElement('div');fly.className='sl-flyout';fly.hidden=true;fly.setAttribute('role','dialog');app.append(fly);
let flyFrom=null;
const icon=p=>'<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+p+'</svg>';
function closeFly(){fly.hidden=true;flyFrom=null;}
function openFly(from,title,html,bind){if(flyFrom===from&&!fly.hidden)return;flyFrom=from;fly.setAttribute('aria-label',title);
 fly.innerHTML=`<div class="sl-flyout-head"><strong>${title}</strong><button type="button" class="sl-x" aria-label="Close">×</button></div><div class="sl-flyout-body">${html}</div>`;
 fly.hidden=false;fly.style.maxHeight='calc(100dvh - 16px)';fly.style.overflowY='auto';
 fly.querySelector('.sl-x').addEventListener('click',closeFly);bind();
 const r=from.getBoundingClientRect(),w=fly.offsetWidth,h=fly.offsetHeight;
 const x=r.right+w+10<=innerWidth?r.right+10:r.left-w-10;
 fly.style.top=Math.max(8,Math.min(innerHeight-h-8,r.top))+'px';fly.style.left=Math.max(8,Math.min(innerWidth-w-8,x))+'px';}
document.addEventListener('pointerdown',e=>{if(!fly.hidden&&!fly.contains(e.target)&&!flyFrom?.contains(e.target))closeFly();});
const SHAPES=[['rectangle','<rect x="3" y="7" width="18" height="11"/>'],['circle','<circle cx="12" cy="12" r="8"/>'],['triangle','<path d="M12 3 22 21H2Z"/>'],['diamond','<path d="M12 2 22 12 12 22 2 12Z"/>'],['hexagon','<path d="M7 3h10l5 9-5 9H7l-5-9Z"/>'],['line','<path d="M4 20 20 4"/>'],['star','<path d="m12 2 3 7 7 1-5.4 5 1.4 7-6-4-6 4 1.4-7L2 10l7-1Z"/>'],['heart','<path d="M20.5 8.5c0 5-8.5 12-8.5 12S3.5 13.5 3.5 8.5a5 5 0 0 1 8.5-3 5 5 0 0 1 8.5 3Z"/>'],['arrow','<path d="M4 12h16m-7-7 7 7-7 7"/>'],['cross','<path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6Z"/>'],['spark','<path d="M12 2 15 9 22 12 15 15 12 22 9 15 2 12 9 9Z"/>'],['lightning','<path d="M14 2 5 14h6l-1 8 9-13h-7Z"/>']];
const frameShapes=[['rectangle-frame','<rect x="2" y="4" width="20" height="16"/><rect x="6" y="8" width="12" height="8"/>'],['oval-frame','<ellipse cx="12" cy="12" rx="10" ry="8"/><ellipse cx="12" cy="12" rx="6" ry="4"/>'],['circle-frame','<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/>']];
$('sl-shapes').addEventListener('click',e=>openFly(e.currentTarget,'Shapes',
 `<div class="sl-shape-grid">${SHAPES.map(([n,p])=>`<button type="button" data-shape="${n}" title="${n}">${icon(p)}<span>${n}</span></button>`).join('')}</div>
 <div class="sl-subhead">Frames</div><div class="sl-shape-grid">${frameShapes.map(([n,p])=>`<button type="button" data-shape="${n}" title="${n}">${icon(p)}<span>${n.replace('-frame','')}</span></button>`).join('')}</div>
 <div class="sl-row"><label class="sl-field-inline">W mm <input id="sl-shape-w" type="number" min="3" max="150" value="20"></label><label class="sl-field-inline">H mm <input id="sl-shape-h" type="number" min="3" max="150" value="20"></label></div>
 <div class="sl-row"><label class="sl-field-inline">Frame band mm <input id="sl-frame-band" type="number" min=".8" max="40" step=".1" value="3"></label></div>
 <div class="sl-field"><label for="sl-shape-fill">Fill / texture</label><select id="sl-shape-fill">${Object.entries(window.FervorPatterns.types).filter(([k])=>k!=='applique').map(([k,v])=>`<option value="${k}">${v}</option>`).join('')}</select></div>
 <div class="sl-field"><label for="sl-shape-pattern">Pattern / motif</label><select id="sl-shape-pattern"></select></div>
 <div class="sl-row"><label class="sl-field-inline">Scale mm <input id="sl-shape-repeat" type="number" min="1.5" max="18" step=".5" value="5"></label><label class="sl-field-inline">Angle ° <input id="sl-shape-angle" type="number" min="0" max="179" value="0"></label></div>
 <div class="sl-row"><label class="sl-field-inline">Spacing mm <input id="sl-shape-spacing" type="number" min=".25" max="1.2" step=".01" value=".38"></label><label class="sl-field-inline">Border mm <input id="sl-shape-border-width" type="number" min=".6" max="6" step=".1" value="1.2"></label></div>
 <label class="sl-check"><input id="sl-shape-border" type="checkbox"> Satin border</label>
 <label class="sl-check"><input id="sl-shape-outline" type="checkbox"> Outline only</label>
 <div class="sl-row"><button type="button" class="sl-btn" data-nomu-shape="fv26-create-nomu">NOMU figure</button><button type="button" class="sl-btn" data-nomu-shape="fv26-create-nomu-oval">NOMU with oval</button></div>`,
 ()=>{
  const family=()=>window.FervorPatterns.family($('sl-shape-fill').value);
  function updatePatterns(){const f=family(),select=$('sl-shape-pattern');select.replaceChildren(...Object.entries(window.FervorPatterns.choices[f]||{}).map(([k,v])=>new Option(v,k)));select.value=window.FervorPatterns.defaultPattern(f)||'';}
  $('sl-shape-fill').onchange=updatePatterns;updatePatterns();
  fly.style.maxHeight='calc(100dvh - 16px)';fly.style.overflowY='auto';
  fly.querySelectorAll('[data-shape]').forEach(b=>b.addEventListener('click',()=>{
   const options={type:$('sl-shape-fill').value,pattern:$('sl-shape-pattern').value,repeat:+$('sl-shape-repeat').value,angle:+$('sl-shape-angle').value,spacing:+$('sl-shape-spacing').value,border:$('sl-shape-border').checked,borderWidth:+$('sl-shape-border-width').value,band:+$('sl-frame-band').value};
   if(api.createShape(b.dataset.shape,+$('sl-shape-w').value||20,+$('sl-shape-h').value||20,$('sl-shape-outline').checked,options))closeFly();
  }));
  fly.querySelectorAll('[data-nomu-shape]').forEach(b=>b.addEventListener('click',()=>{
   $(b.dataset.nomuShape).click();closeFly();
  }));
 }));
const borderTab=$('tab-borders');
if(borderTab)borderTab.addEventListener('click',()=>{setInspector(true);});
const borderShortcut=document.createElement('button');borderShortcut.type='button';borderShortcut.id='sl-border';borderShortcut.className='sl-tool';borderShortcut.innerHTML=icon('<rect x="3" y="3" width="18" height="18" rx="2"/><rect x="7" y="7" width="10" height="10" rx="1"/>')+'<span>Border</span>';borderShortcut.setAttribute('aria-label','Border');borderShortcut.title='Adjust selected part border and texture';
$('sl-shapes').after(borderShortcut);borderShortcut.onclick=()=>{closeFly();setInspector(true);W.goToStage('digitize');click('tab-borders');const section=$('panel-borders');section?.scrollIntoView({block:'nearest'});};
const ALIGN=[['hoop-both','Center in hoop'],['hoop-x','Hoop center X'],['hoop-y','Hoop center Y'],['left','Left'],['hcenter','Center X'],['right','Right'],['top','Top'],['vcenter','Center Y'],['bottom','Bottom'],['distribute-x','Distribute X'],['distribute-y','Distribute Y']];
$('sl-align').addEventListener('click',e=>openFly(e.currentTarget,'Align',
 `<p class="sl-hint">Select two or more parts to align them to each other; the first stays put.</p><div class="sl-align-grid">${ALIGN.map(([k,l])=>`<button type="button" class="sl-btn" data-align="${k}">${l}</button>`).join('')}</div>
 <label class="sl-check"><input id="sl-snap" type="checkbox" ${api.getSnap()?'checked':''}> Snap while moving</label>`,
 ()=>{fly.querySelectorAll('[data-align]').forEach(b=>b.addEventListener('click',()=>{if(api.align(b.dataset.align))closeFly();}));$('sl-snap').addEventListener('change',e=>api.setSnap(e.target.checked));}));
addEventListener('resize',closeFly,{passive:true});

/* ---------- Command finder (⌘K) ---------- */
const dialog=document.createElement('dialog');dialog.className='sl-commands';dialog.setAttribute('aria-label','Find a command');
dialog.innerHTML='<input type="search" id="sl-command-input" autocomplete="off" placeholder="Search tools, views and actions…" aria-label="Search commands"><div id="sl-command-list" role="listbox"></div>';
document.body.append(dialog);
const COMMANDS=[
 ['Fit hoop','H',()=>window.FervorZoom?.fitHoop?.()],['Fit design','0',()=>window.FervorZoom?.fitDesign?.()],
 ['Select tool','V',()=>app.querySelector('[data-tool="select"]').click()],['Hand tool','Space',()=>app.querySelector('[data-tool="pan"]').click()],
 ['Stitch start','S',()=>app.querySelector('[data-tool="start"]').click()],['Box select','M',()=>app.querySelector('[data-tool="marquee"]').click()],['Draw stitch path','L',()=>app.querySelector('[data-tool="line"]').click()],
 ['Place text','T',()=>app.querySelector('[data-tool="text"]').click()],['Insert shape','',()=>$('sl-shapes').click()],['Align parts','',()=>$('sl-align').click()],
 ['View: thread on grid','',()=>app.querySelector('[data-view="thread"]').click()],
 ['View: finished embroidery','',()=>app.querySelector('[data-view="realistic"]').click()],['View: stitch paths','',()=>app.querySelector('[data-view="stitches"]').click()],['View: source artwork','',()=>app.querySelector('[data-view="artwork"]').click()],
 ['Open artwork or stitch file','',()=>click('open-file')],['Add file to this design','',()=>click('fv22-add-image-input')],['New design','',()=>newDocument()],
 ['Parts','',()=>$('sl-layers').click()],['Fill & density','',()=>{W.goToStage('digitize');click('tab-stitches');setInspector(true);}],
 ['Stitch order','',()=>{W.goToStage('arrange');click('tab-order');setInspector(true);}],['Stitch-out player','',()=>{W.goToStage('arrange');click('tab-sequence');setInspector(true);}],
 ['Machine readiness','',()=>$('hoop-fit-status').click()],['Save','⌘S',()=>$('sl-save').click()],['Export JEF','',()=>click('export-jef')],
 ['Save project .json','',()=>click('export-project')],['Export stitch SVG','',()=>click('export-svg')],['Save preview PNG','',()=>click('download-preview')],
 ['Focus canvas','⇧F',()=>setFocus(true)],['Show or hide settings','',()=>inspectorToggle.click()],['Guide','',()=>click('guide')],['Home','',()=>click('fv-header-home')]];
const input=dialog.querySelector('input'),list=dialog.querySelector('#sl-command-list');let shown=[],active=0;
function renderCommands(){const q=input.value.trim().toLowerCase();shown=COMMANDS.filter(c=>!q||c[0].toLowerCase().includes(q));active=0;list.replaceChildren();
 if(!shown.length){const p=document.createElement('p');p.className='sl-hint';p.textContent='No matching commands';list.append(p);return;}
 shown.forEach((c,i)=>{const b=document.createElement('button');b.type='button';b.setAttribute('role','option');b.className=i===0?'active':'';b.innerHTML='<span></span><kbd></kbd>';b.firstChild.textContent=c[0];b.lastChild.textContent=c[1];b.addEventListener('click',()=>run(c));list.append(b);});}
function run(c){dialog.close();c[2]();}
function openCommands(){if(body.classList.contains('fervor-home-open'))return;input.value='';renderCommands();dialog.showModal();input.focus();}
input.addEventListener('input',renderCommands);
input.addEventListener('keydown',e=>{if(!shown.length)return;if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();active=(active+(e.key==='ArrowDown'?1:-1)+shown.length)%shown.length;[...list.children].forEach((b,i)=>b.classList.toggle('active',i===active));list.children[active].scrollIntoView({block:'nearest'});}if(e.key==='Enter'){e.preventDefault();run(shown[active]);}});
dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close();});

/* ---------- Drag and drop ---------- */
let depth=0;const files=ev=>ev.dataTransfer?.types?.includes('Files');
viewport.addEventListener('dragenter',ev=>{if(!files(ev)||ev.target.closest('.fv-note-card'))return;ev.preventDefault();depth++;body.classList.add('fv18-dragging');});
viewport.addEventListener('dragover',ev=>{if(!files(ev))return;ev.preventDefault();ev.dataTransfer.dropEffect='copy';});
viewport.addEventListener('dragleave',ev=>{if(!files(ev)||ev.target.closest('.fv-note-card'))return;depth=Math.max(0,depth-1);if(!depth)body.classList.remove('fv18-dragging');});
viewport.addEventListener('drop',async ev=>{ev.preventDefault();depth=0;body.classList.remove('fv18-dragging');
 const dropped=[...(ev.dataTransfer?.files||[])];
 if(window.FervorMVP?.enabled){
  if(!dropped.length)return;
  if(dropped.some(f=>/\.fer$/i.test(f.name))){
   if(dropped.length!==1){W.notify?.('Drop one .fer project at a time, separately from artwork.',true);return;}
   try{await window.FervorFiles.open(dropped);}catch(e){W.notify?.(e.message,true);}return;
  }
 }
 const list=dropped.filter(f=>/\.(svg|png|jpe?g|webp|bmp|gif|jef|pes|pec|dst)$/i.test(f.name));
 if(!list.length){W.notify?.('Drop a PNG, JPG, WEBP, JEF or PES file.',true);return;}
 for(const f of list){try{await W.addImage(f);}catch(e){W.notify?.('Could not open '+f.name+': '+e.message,true);}}});

/* ---------- Rulers (display only; never affect export) ---------- */
const show=$('fv18-show-rulers'),units=$('fv18-ruler-units');
const ruler=cls=>{const c=document.createElement('canvas');c.className='sl-ruler '+cls;c.setAttribute('aria-hidden','true');viewport.append(c);return c;};
const top=ruler('sl-ruler-top'),left=ruler('sl-ruler-left');let frame=0;
function prep(c,w,h){const k=Math.min(devicePixelRatio||1,2);c.width=Math.max(1,Math.round(w*k));c.height=Math.max(1,Math.round(h*k));c.style.width=w+'px';c.style.height=h+'px';const x=c.getContext('2d');x.setTransform(k,0,0,k,0,0);x.clearRect(0,0,w,h);return x;}
function drawRulers(){frame=0;const m=window.FervorCanvasMetrics;if(!show.checked||!m||!(m.scale>0))return;
 const vr=viewport.getBoundingClientRect(),cr=canvas.getBoundingClientRect(),sx=cr.width/m.canvasWidth,sy=cr.height/m.canvasHeight,size=22,dark=body.classList.contains('fv-theme-dark');
 const inch=units.value==='in',mm=units.value==='mm',unitMm=inch?25.4:mm?1:10,steps=inch?[.125,.25,.5,1,2,5]:mm?[1,2,5,10,20,50,100]:[.1,.2,.5,1,2,5,10],ppm=m.scale*sx,major=(steps.find(v=>v*unitMm*ppm>=56)||steps.at(-1))*unitMm;
 for(const horiz of [true,false]){const len=horiz?vr.width:vr.height,ctx=prep(horiz?top:left,horiz?len:size,horiz?size:len),org=horiz?cr.left-vr.left+m.cx*sx:cr.top-vr.top+m.cy*sy,p=horiz?ppm:m.scale*sy;
  ctx.fillStyle=dark?'#050605':'#ffffff';ctx.fillRect(0,0,horiz?len:size,horiz?size:len);ctx.strokeStyle=dark?'#555':'#bbb';ctx.fillStyle=dark?'#bbb':'#555';ctx.font='10px "Courier New",monospace';ctx.lineWidth=1;
  const minor=major/5;for(let n=Math.floor(-org/p/minor)-1,c=0;n*minor*p+org<=len&&c<600;n++,c++){const pos=Math.round(org+n*minor*p)+.5,big=n%5===0;if(pos<0)continue;ctx.beginPath();
   if(horiz){ctx.moveTo(pos,size);ctx.lineTo(pos,size-(big?9:4));}else{ctx.moveTo(size,pos);ctx.lineTo(size-(big?9:4),pos);}ctx.stroke();
   if(big){const label=String(+((n*minor)/unitMm).toFixed(3));if(horiz)ctx.fillText(label,pos+2,10);else{ctx.save();ctx.translate(10,pos-2);ctx.rotate(-Math.PI/2);ctx.fillText(label,0,0);ctx.restore();}}}}}
function scheduleRulers(){if(show.checked&&!frame)frame=requestAnimationFrame(drawRulers);}
function updateRulers(){app.classList.toggle('sl-rulers',show.checked);try{localStorage.setItem('fv18-rulers',JSON.stringify({enabled:show.checked,units:units.value}))}catch(_){}scheduleRulers();}
try{const saved=JSON.parse(localStorage.getItem('fv18-rulers')||'{}');show.checked=!!saved.enabled;units.value=saved.units==='in'?'in':'cm';}catch(_){}
if(window.FervorUnits)units.value=window.FervorUnits.unit;show.addEventListener('change',updateRulers);units.addEventListener('change',()=>{window.FervorUnits?.set(units.value);updateRulers();});window.addEventListener('fervor:units-change',()=>{units.value=window.FervorUnits.unit;updateRulers();});addEventListener('fervor:canvas-painted',scheduleRulers);updateRulers();

/* ---------- Keyboard ---------- */
const TOOL_KEYS={q:'note',s:'start',n:'nodes',v:'select',m:'marquee',b:'brush',e:'erase',l:'line',t:'text',p:'pan'};
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&e.shiftKey){document.querySelectorAll('dialog[open]').forEach(d=>d.close());setFocus(false);closeFly();return;}
 if(!stitchActive())return;
 if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();dialog.open?dialog.close():openCommands();return;}
 if(typing(e)||e.metaKey||e.ctrlKey||e.altKey)return;
 if(e.shiftKey&&e.key.toLowerCase()==='f'){e.preventDefault();setFocus(!body.classList.contains('fv13-focus'));return;}
 if(e.key==='Escape'&&body.classList.contains('fv13-focus')){setFocus(false);return;}
 const tool=TOOL_KEYS[e.key.toLowerCase()];if(tool&&!e.shiftKey){e.preventDefault();app.querySelector(`[data-tool="${tool}"]`)?.click();}
});
})();
