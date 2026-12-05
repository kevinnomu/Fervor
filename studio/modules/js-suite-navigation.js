/* FERVOR 5 · one workspace switcher shared by Bay, Stitch and Vector. */
(()=>{'use strict';
const $=id=>document.getElementById(id);
const names=[['bay','Bay'],['mold','Mold'],['stitch','Stitch']];
const purposes={bay:'Assets, projects, inventory and manufacturing goals',vector:'Universal geometry and design',stitch:'Embroidery',screen:'Garment printing, transfers and screen-print packets',pattern:'Textile construction',mold:'Additive manufacturing',laser:'Cutting and engraving'};
const groups=[
 {root:document.querySelector('#md-suite'),name:'mold',hide:[]},
 {root:document.querySelector('#fervor-bay .bay-header-actions'),name:'bay',hide:[]},
 {root:document.querySelector('#stitch-lab .sl-suite'),name:'stitch',hide:[]},
 {root:document.querySelector('#fervor-vector .fvv-header-actions'),brand:'#fervor-vector .fvv-brand',name:'vector',hide:['fvv-to-stitch']},
 {root:document.querySelector('#fervor-compose .fvc-header-actions'),brand:'#fervor-compose .fvc-brand',name:'compose',hide:['fvc-to-vector','fvc-to-stitch','fvc-home']}
];
let navigation=Promise.resolve();
function closeOthers(name){
 if(window.FervorBay?.active)window.FervorBay.close({home:false});
 if(window.FervorCompose?.active)window.FervorCompose.close();
 if(window.FervorVector?.active)window.FervorVector.close();
 if(window.FervorFabrication?.active)window.FervorFabrication.close();
 window.FervorScreen?.leave();
 if($('fv-mold')?.open)$('fv-mold').close();
 for(const dialog of document.querySelectorAll('dialog[open]'))if(dialog.id!=='fv-mold'&&!(dialog.id==='fv-new-project'&&dialog.dataset.creating==='true'))dialog.close();
 document.body.classList.remove('fervor-home-open','fv-bay-active','fv-compose-active','fv-vector-active','fv-radar-active','fv8-fabrication-active');
}
function open(name){
 if(window.FervorMVP?.enabled&&!window.FervorMVP.workspaces.includes(name))return Promise.reject(Error('This workspace is outside the MVP.'));
 const action=navigation.catch(()=>{}).then(async()=>{
  if(name==='radar')return home();
  if(!['bay','vector','stitch','screen','pattern','mold','laser','compose'].includes(name))throw Error('Unknown workspace.');
  await window.FervorApp?.adapter(name)?.preflight?.();
  const was=window.FervorApp?.active?.()||(window.FervorScreen?.active?'screen':window.FervorFabrication?.active?window.FervorFabrication.kind:window.FervorVector?.active?'vector':$('fv-mold')?.open?'mold':'stitch');
  if(was==='mold'&&window.FervorMold?.isStarting)window.FervorMold.cancelNewProject({focus:false});
  if(window.FervorHub&&name==='bay'&&['stitch','screen','vector','pattern','mold','laser'].includes(was))window.FervorHub.lastEditor=was;
  await window.FervorDriveSync?.flush(was);await window.FervorPersistence?.flush(was);resetWelcome();closeOthers(name);$('fervor-home').hidden=true;
  if(name==='stitch'||name==='screen'){await window.FervorDocs?.switchWorkspace(name);if(name==='screen')window.FervorScreen.enter();else window.FervorWorkspace?.repaint();}
  else if(name==='bay')await window.FervorBay.open();
  else if(name==='vector'){await window.FervorVector.ready();await window.FervorVector.open();}
  else if(name==='mold')await window.FervorMold.open();
  else if(name==='compose')window.FervorCompose.open();
  else await window.FervorFabrication.open(name);
  refresh();window.dispatchEvent(new CustomEvent('fervor:workspace-change',{detail:{name}}));
 });navigation=action;return action;
}
function resetWelcome(){const choice=$('fv-workspace-choice');if(choice)choice.hidden=true;$('fv-home-stage')?.classList.remove('fv-choosing-workspace');$('fervor-home').classList.remove('fv-choice-open');}
function home(){window.FervorMold?.cancelNewProject?.({focus:false});resetWelcome();closeOthers('home');$('fervor-home').hidden=false;document.body.classList.add('fervor-home-open');refresh();}

function refresh(){const mode=window.FervorScreen?.active?'screen':window.FervorFabrication?.active?window.FervorFabrication.kind:$('fv-mold')?.open?'mold':document.body.classList.contains('fv-bay-active')?'bay':document.body.classList.contains('fv-radar-active')?'radar':document.body.classList.contains('fv-compose-active')?'compose':document.body.classList.contains('fv-vector-active')?'vector':'stitch';
 document.querySelectorAll('[data-fv30-switch]').forEach(b=>{const current=b.dataset.fv30Switch===(mode==='vector'?'bay':mode);b.setAttribute('aria-current',current?'page':'false');});
 document.querySelectorAll('.fv30-suite-select').forEach(s=>s.value=mode==='vector'?'bay':mode);
}
for(const g of groups){if(!g.root||g.name!=='compose')continue;
 // Each workspace's own one-off "switch to …" buttons give way to this shared switcher.
 for(const id of g.hide){const el=$(id);if(el)el.classList.add('fv30-replaced');}
 const nav=document.createElement('nav');nav.className='fv30-suite-nav';nav.setAttribute('aria-label','FERVOR workspaces');
 for(const [name,label] of names){const b=document.createElement('button');b.type='button';b.dataset.fv30Switch=name;b.textContent=label;b.insertAdjacentHTML('afterbegin',window.FervorIcon(name,14));b.title=label+' · '+purposes[name];b.setAttribute('aria-label',b.title);b.addEventListener('click',()=>open(name));nav.append(b)}
 const sel=document.createElement('select');sel.className='fv30-suite-select';sel.setAttribute('aria-label','Switch workspace');for(const [name,label] of names){const o=document.createElement('option');o.value=name;o.textContent=label+' · '+purposes[name];sel.append(o)}sel.addEventListener('change',()=>open(sel.value));
 // Every workspace centres the switcher in its header, as Stitch does; the logo returns home.
 const brand=g.brand&&document.querySelector(g.brand);
 if(brand){const slot=document.createElement('div');slot.className='fx-suite';slot.append(nav,sel);brand.after(slot);}
 else{g.root.prepend(sel);g.root.prepend(nav);}
}
const labSuite=document.querySelector('#stitch-lab .sl-suite');document.querySelector('#stitch-lab .sl-top-right')?.prepend(labSuite);
const vectorSuite=document.querySelector('#fervor-vector .fx-suite');if(vectorSuite)document.querySelector('#fervor-vector .fvv-header-actions')?.prepend(vectorSuite);
const vectorTabs=document.querySelector('#fervor-vector .fvv-project-bar');if(vectorTabs)document.querySelector('#fervor-vector .fvv-brand')?.append(vectorTabs);
new MutationObserver(refresh).observe(document.body,{attributes:true,attributeFilter:['class']});
window.FervorSuite={open,refresh,home};refresh();
})();
