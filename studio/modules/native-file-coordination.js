// Native file coordination. The browser cache keeps tabs and recovery snapshots.
(()=>{
 'use strict';
 const codec=window.FervorFer,bindings=new Map(),pending=new Map();
 try{for(const [key,token] of JSON.parse(localStorage.getItem('fervor-fer-documents')||'[]'))if(typeof key==='string'&&typeof token==='string')bindings.set(key,token);}catch{}
 function bind(id,token){bindings.set(id,token);localStorage.setItem('fervor-fer-documents',JSON.stringify([...bindings]));}
 const native=()=>window.webkit?.messageHandlers?.fervorDesktop;
 const empty=()=>document.createElement('canvas');
 const journals=new Map(),priorSessions=new Map(),beforeEdit=new WeakMap(),savedContent=new Map();
 function fingerprint(project){const copy={...project};delete copy.savedAt;return JSON.stringify(copy);}
 function rememberEdit(event){
  const field=event.target;if(!field.matches?.('input[id],textarea[id],select[id]')||!field.closest('#stitch-lab,#fervor-vector')||field.closest('.dc-panel')||field.type==='file'||field.type==='password')return;
  const value=field.type==='checkbox'?field.checked:field.value;
  if(event.type==='focusin'){beforeEdit.set(field,value);return;}
  const kind=currentKind(),id=editor(kind)?.currentFileId?.();if(!id)return;
  const old=beforeEdit.get(field);if(old===value)return;
  const log=journals.get(id)||[];log.push({time:new Date().toISOString(),control:field.id,before:old??null,after:value});
  journals.set(id,log);beforeEdit.set(field,value);
 }
 document.addEventListener('focusin',rememberEdit,true);document.addEventListener('change',rememberEdit,true);
 const currentKind=()=>window.FervorVector?.active?'vector':'stitch';
 const editor=(kind,w=window)=>kind==='vector'?w.FervorVector:w.FervorWorkspace;
 const notify=message=>window.FervorWorkspace?.notify(message);
 const fail=e=>notify(e?.message||String(e));
 const safeName=s=>(s||'Untitled').replace(/[/:]/g,'-');
 function request(action,params={}){
  const id=crypto.randomUUID();
  return new Promise((resolve,reject)=>{pending.set(id,{resolve,reject});
   try{const message={kind:'fer',action,request:id,...params};native().postMessage(JSON.stringify(window.FervorProfiles?.nativeMessage(message)||message));}
   catch(e){pending.delete(id);reject(e);}
  });
 }
 function download(blob,name){
  const link=document.createElement('a');link.href=URL.createObjectURL(blob);link.download=name;link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),30000);
 }
 async function make(kind,id,w=window){
  if(w.FervorObjectEngine){const actual=kind==='stitch'&&w.FervorWorkspace.snapshot().fvWorkspace==='screen'?'screen':kind;return w.FervorObjectEngine.prepare(actual);}
  const e=editor(kind,w),project=e.snapshot(),name=project.sourceName||project.name||'Untitled';
  const c=empty();c.width=360;c.height=240;const g=c.getContext('2d');
  let plan=null;
  if(kind==='stitch'){
   plan=e.fabrication();delete plan.thumbnail;
   const original=w.document.getElementById('design-canvas');
   const ratio=Math.min(c.width/original.width,c.height/original.height);
   g.drawImage(original,(c.width-original.width*ratio)/2,(c.height-original.height*ratio)/2,original.width*ratio,original.height*ratio);
  }else{
   const svg=e.exportSVG(),url=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml'}));
   try{const image=new Image();image.src=url;await image.decode();g.drawImage(image,0,0,c.width,c.height);}
   finally{URL.revokeObjectURL(url);}
  }
  const session=e.editHistory?.()||{},sessions=[...(priorSessions.get(id)||[])];
  if(Object.values(session).some(v=>v?.length))sessions.push(session);
  return {name,fingerprint:fingerprint(project),blob:codec.pack({kind,name,id,project,plan,thumbnail:c.toDataURL('image/png'),history:{versions:await window.FervorProjectFiles.revisions(id,true),designChat:project.designChat||null,settings:journals.get(id)||[],sessions}})};
 }
 async function save(as=false){
  if(window.FervorObjectEngine){const k=window.FervorApp.active();if(!as&&window.FervorProjectSave?.supported(k))return window.FervorProjectSave.prompt(k);return window.FervorObjectEngine.save(as);}
  const kind=currentKind(),e=editor(kind);await e.saveCurrent();const id=e.currentFileId();
  if(!id)throw Error('The active design could not be saved.');
  const {name,blob,fingerprint:signature}=await make(kind,id);
  if(!native()){download(blob,safeName(name)+'.fer');return;}
  const res=await request('save',{name:safeName(name),token:as?null:bindings.get(id),bytes:codec.base64(new Uint8Array(await blob.arrayBuffer()))});
  if(res){savedContent.set(id,signature);bind(id,res.token);notify('Saved '+res.name+'.fer');}
 }
 let opening=Promise.resolve();
 async function restore(buffer,token){
  if(window.FervorObjectFormat?.isV2(buffer))return window.FervorObjectEngine.restore(buffer,{token});
  const {manifest:m,project,history}=codec.unpack(buffer);
  if(window.FervorMVP?.enabled){if(!window.FervorMVPAdmission)throw Error('The MVP project admission check is unavailable. Reload the standalone MVP file.');window.FervorMVPAdmission.assertNative(m.kind,project);}
  await window.FervorSuite.open(m.kind==='stitch'&&project.fvWorkspace==='screen'?'screen':m.kind);const e=editor(m.kind);
  const id=token?([...bindings].find(([,v])=>v===token)?.[0]||'fer:'+token):crypto.randomUUID(),record={id,name:m.name,type:m.kind,project};
  await window.FervorProjectFiles.importHistory(id,history?.versions);
  if(m.kind==='vector')await e.openSaved(record,{refresh:true});
  else{await window.FervorDocs.ensureTabs();if(!await window.FervorDocs.activateSaved(id))await window.FervorDocs.openSaved(m.name);
   await e.restoreSaved(record);window.FervorDocs.afterOpen();}
  journals.set(id,Array.isArray(history?.settings)?history.settings:[]);priorSessions.set(id,Array.isArray(history?.sessions)?history.sessions:[]);
  if(token)bind(id,token);
  await e.saveCurrent();savedContent.set(id,fingerprint(e.snapshot()));
  return id;
 }
 function enqueue(fn){const next=opening.then(fn);opening=next.catch(()=>{});return next}
 function receive(item){if(item)return enqueue(()=>restore(codec.from64(item.bytes),window.FervorProfiles?.identity.kind==='guest'?null:item.token)).catch(fail)}
 const input=document.createElement('input');input.type='file';input.accept='.fer';
 input.onchange=async()=>{const file=input.files[0];input.value='';if(file)await openFile(file).catch(fail)};
 async function openFile(file){if(file.size>192*1024*1024)throw Error('Project exceeds 192 MiB.');const raw=await file.arrayBuffer();return enqueue(()=>restore(raw,null))}
 async function open(){if(native())return receive(await request('open'));input.click()}
 let writing=null;
 function saveOnce(as){if(!writing)writing=save(as).finally(()=>{writing=null});return writing}
 async function migrate(){
  const folder=native()?await request('folder'):null;if(native()&&!folder)return;
  const records=(await window.FervorProjectFiles.exportProjects()).filter(r=>r.project);
  if(!records.length){notify('There are no saved projects to export.');if(folder)await request('end-folder',{folder});return;}
  const frame=document.createElement('iframe');frame.title='Preparing project previews';frame.setAttribute('inert','');
  frame.style.cssText='position:fixed;left:-3000px;top:0;width:1000px;height:700px;border:0';
  const archive=new Map();let done=0;
  try{
   // The preview owns fresh in-memory stores. Its authority takes priority
   // over any native bootstrap included in the application HTML.
   const init='<script>Object.defineProperty(window,"__FERVOR_TRANSIENT_PROFILE__",{value:Object.freeze({kind:"preview"}),writable:false,configurable:false});<\/script>';
   const html=window.FervorPreviewSource.render();
   const loaded=new Promise((resolve,reject)=>{frame.onload=resolve;frame.onerror=()=>reject(Error('Could not load the project renderer.'));});
   frame.srcdoc=html.replace(/<head(?:\s[^>]*)?>/i,match=>match+init);
   document.body.append(frame);await loaded;const w=frame.contentWindow;if(w.FervorProfiles?.error)throw Error(w.FervorProfiles.error);await w.FervorWorkspace.initialized;
   for(const {entry,project} of records){
    await w.FervorSuite.open(entry.type==='stitch'&&project.fvWorkspace==='screen'?'screen':entry.type);
    if(entry.type==='vector')await w.FervorVector.loadDocument(project,entry.id);
    else await w.FervorWorkspace.restoreSaved({id:entry.id,name:entry.name,project});
    const {blob}=await make(entry.type,entry.id,w),bytes=new Uint8Array(await blob.arrayBuffer());
    if(folder)await request('save',{folder,name:safeName(entry.name),bytes:codec.base64(bytes)});
    else{let filename=safeName(entry.name)+'.fer',num=1;while(archive.has(filename))filename=safeName(entry.name)+' '+(++num)+'.fer';archive.set(filename,bytes);}
    done++;
   }
   if(!folder)download(codec.zip(archive),'FERVOR projects.zip');
   localStorage.setItem('fervor-fer-migration-complete','1');notify('Exported '+done+' project files.');
  }catch(error){throw Error('Exported '+done+' of '+records.length+' projects. '+error.message)}
  finally{frame.remove();if(folder)await request('end-folder',{folder})}
 }
 window.FervorDocument={
  hasBinding:id=>bindings.has(id),bindingId:token=>[...bindings].find(([,v])=>v===token)?.[0]||null,
  async writePortable({id,name,blob,as=false}){if(!native()){download(blob,safeName(name)+'.fer');return true;}const res=await request('save',{name:safeName(name),token:as?null:bindings.get(id),bytes:codec.base64(new Uint8Array(await blob.arrayBuffer()))});if(res){bind(id,res.token);notify('Saved '+res.name+'.fer');return true;}return false;},
  bindPortable:bind,
  menu(action){if(action==='open'||['stitch-lab','fervor-vector'].some(k=>document.getElementById(k)?.getClientRects().length)){Promise.resolve(handlers[action]?.()).catch(fail);}else if(window.FervorApp){window.FervorApp.execute(action==='saveAs'?'save':action,{as:action==='saveAs'}).catch(fail);}else notify('Open a design to save a project.');},save:saveOnce,open,openFile,receive,migrate,
  async recent(id){const token=bindings.get(id);if(!token||!native())return null;
   const item=await request('recent',{token});const bytes=codec.from64(item.bytes);return window.FervorObjectFormat?.isV2(bytes)?(await window.FervorObjectFormat.decode(bytes)).project:codec.unpack(bytes).project;},
  reply(id,result,error){const p=pending.get(id);if(!p)return;pending.delete(id);error?p.reject(Error(error)):p.resolve(result)}};
 if(!window.frameElement&&native()&&!localStorage.getItem('fervor-fer-migration-offered')){
  window.addEventListener('load',async()=>{try{
   const projects=(await window.FervorProjectFiles.list()).filter(x=>['stitch','vector'].includes(x.type)&&!x.deletedAt);
   if(!projects.length)return;
   localStorage.setItem('fervor-fer-migration-offered','1');
   if(confirm('Export your saved designs as .fer files? You can also do this later from the project menu.'))await migrate();
  }catch(e){fail(e)}},{once:true});
 }
 async function flushLinked(){
  if(window.FervorObjectEngine)return window.FervorObjectEngine.flushLinked();
  await window.FervorPersistence?.flushAll();
  if(!native())return;
  if(writing)await writing;
  for(const kind of ['stitch','vector']){
   const e=editor(kind),id=e?.currentFileId?.(),token=bindings.get(id);
   if(!token||savedContent.get(id)===fingerprint(e.snapshot()))continue;
   await e.saveCurrent();
   const {name,blob,fingerprint:signature}=await make(kind,id);
   await request('save',{name:safeName(name),token,bytes:codec.base64(new Uint8Array(await blob.arrayBuffer()))});savedContent.set(id,signature);
  }
 }
 window.FervorDocument.flushLinked=flushLinked;
 const handlers={save:()=>saveOnce(false),saveAs:()=>saveOnce(true),open,migrate};
 document.addEventListener('click',e=>{
  const control=e.target.closest('[data-fer],#sl-save,#fvv-save,#fvv-more-save');if(!control)return;
  e.preventDefault();e.stopImmediatePropagation();Promise.resolve(handlers[control.dataset.fer||'save']()).catch(fail);
 },true);
 document.addEventListener('keydown',e=>{
  if(!(e.metaKey||e.ctrlKey)||e.altKey||e.repeat||!['s','o'].includes(e.key.toLowerCase()))return;
  if(!document.querySelector('#stitch-lab,#fervor-vector')||document.querySelector('dialog[open]')||!['stitch-lab','fervor-vector'].some(id=>document.getElementById(id)?.getClientRects().length))return;
  e.preventDefault();e.stopImmediatePropagation();(e.key.toLowerCase()==='s'?saveOnce(e.shiftKey):open()).catch(fail);
 },true);
 window.addEventListener('dragover',e=>{if(e.dataTransfer?.types.includes('Files'))e.preventDefault()},true);
 window.addEventListener('drop',e=>{const files=Array.from(e.dataTransfer?.files||[]),file=files.find(f=>/\.fer$/i.test(f.name));if(!file)return;e.preventDefault();e.stopImmediatePropagation();if(window.FervorMVP?.enabled){Promise.resolve().then(()=>window.FervorFiles.open(files)).catch(fail);return;}openFile(file).catch(fail)},true);
})();
