/* Explicit portable saves and safe tab closure. No project is serialized before
 * the user sees this dialog. Inactive tabs supply identity/activate/restore so
 * asking to close a tab does not first load or replace the visible project. */
(()=>{'use strict';let active=null;
const supported=k=>(window.FervorMVP?.enabled?['mold','stitch']:['mold','stitch','screen','vector']).includes(k);
const paint=()=>new Promise(resolve=>{if(typeof requestAnimationFrame==='function')requestAnimationFrame(()=>setTimeout(resolve,0));else setTimeout(resolve,0);});
function prompt(kind,{closing=false,name='',trigger=document.activeElement,identity:targetId,activate,restore,beforeClose,isAvailable}={}){
 if(active)return Promise.resolve(false);
 if(!supported(kind))return Promise.reject(Error('Open an editable project first.'));
 const app=window.FervorApp,identity=targetId===undefined?app.adapter(kind)?.id?.():targetId;
 const sheet=document.createElement('dialog');sheet.className='fv-export-dialog fv-project-save-dialog';sheet.setAttribute('aria-label',closing?'Save before closing':'Save project');
 const header=document.createElement('header'),title=document.createElement('strong');title.textContent=closing?'Save before closing':'Save project';header.append(title);sheet.append(header);
 const description=document.createElement('p');description.textContent=(name?name+' · ':'')+'A .fer is the editable Fervor project, including the design and its settings. Fabrication exports are separate.';sheet.append(description);
 const notice=document.createElement('p');notice.setAttribute('role','status');notice.setAttribute('aria-live','polite');let busy=false,result=false;const controls=[];
 const add=(label,detail,action)=>{const b=document.createElement('button');b.type='button';const t=document.createElement('b'),d=document.createElement('span');t.textContent=label;d.textContent=detail;b.append(t,d);b.onclick=action;controls.push(b);sheet.append(b);return b;};
 const same=()=>app.active()===kind&&(!identity||app.adapter(kind)?.id?.()===identity);
 const available=()=>{if(isAvailable&&!isAvailable())throw Error('This project is no longer open.');};
 async function run(message,action){if(busy)return;busy=true;sheet.setAttribute('aria-busy','true');controls.forEach(b=>b.disabled=true);notice.textContent=message;try{await paint();available();await action();}catch(e){notice.textContent=e.message||String(e);}finally{busy=false;sheet.removeAttribute('aria-busy');controls.forEach(b=>b.disabled=false);}}
 async function save(local){return run('Preparing and verifying editable project…',async()=>{
  let ok=false;
  try{await activate?.();if(!same())throw Error('The active project changed. Reopen Save.');const savedId=app.adapter(kind)?.id?.();ok=await window.FervorPersistence.track(kind,window.FervorObjectEngine.save(local),savedId);if(!same())throw Error('The active project changed while saving. Your tab remains open.');}
  finally{await restore?.();}
  if(ok!==true){notice.textContent='External save cancelled. Your tab remains open; the Bay copy may already be saved.';return;}
  result=true;sheet.close();
 });}
 add(window.FervorMVP?.enabled&&closing?'Save and close':'Save to Bay',window.FervorDriveSync?'Keep an editable project in Bay and sync future edits to Google Drive.':'Keep an editable .fer in this local project library.',()=>save(false));
 if(!window.FervorMVP?.enabled||!closing)add('Save .fer to computer','Save to Bay and create an independent editable file for backup or transfer.',()=>save(true));
 if(!window.FervorMVP?.enabled)add('Export fabrication files',kind==='mold'?'STL, GLB or a fabrication review package. Does not replace a project save.':kind==='stitch'?'JEF, DST, PES, EXP, PNG or SVG. Does not replace a project save.':kind==='screen'?'Print production files. Does not replace a project save.':'SVG or vector file. Does not replace a project save.',()=>run('Opening export…',async()=>{await activate?.();if(!same())throw Error('The active project changed. Reopen Export.');sheet.close();queueMicrotask(()=>Promise.resolve().then(()=>kind==='screen'?app.adapter(kind).export(trigger||document.body):window.FervorExport.open(kind,trigger||document.body)).catch(e=>app.report?.(e)));}));
 if(!closing && window.FervorDriveSync && !FervorDriveSync.connected)add('Connect Google Drive','Enable autosave for your signed-in account.',()=>run('Connecting Google Drive…',async()=>{await FervorDriveSync.authorize();notice.textContent='Drive connected.';}));
 if(!closing && !window.FervorDriveSync && window.FervorExternal?.driveEnabled)add('Save a copy to Google Drive…','Keep a verified editable .fer in your Drive.',()=>FervorExternal.drive(async()=>{
  available();if(!same())throw Error('The active project changed. Reopen Save.');
  const project=await FervorObjectEngine.prepare(kind);
  if(!same())throw Error('The active project changed during save.');
  return project;
 }));
 if(closing)add(window.FervorMVP?.enabled?'Close without saving':'Close without saving a .fer','Close this tab and retain its local recovery copy. Existing portable saves are unchanged.',()=>run('Keeping the local recovery copy…',async()=>{await beforeClose?.();available();result=true;sheet.close();}));
 add('Cancel',closing?'Keep the current tab open.':'Return to your design.',()=>{if(!busy)sheet.close();});sheet.append(notice);
 (document.getElementById('fv-mold')?.open?document.getElementById('fv-mold'):document.body).append(sheet);
 return new Promise((resolve,reject)=>{active=sheet;sheet.addEventListener('cancel',e=>{if(busy)e.preventDefault();});sheet.addEventListener('close',()=>{active=null;sheet.remove();trigger?.focus?.({preventScroll:true});resolve(result);},{once:true});try{sheet.showModal();}catch(e){active=null;sheet.remove();reject(e);}});
}
window.FervorProjectSave={prompt,supported,get active(){return !!active;}};
})();
