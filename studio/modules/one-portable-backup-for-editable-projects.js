/* One portable backup for editable projects, originals, profiles and production records. */
(()=>{'use strict';
const schemas={FERVOR_Project_Files:{entries:'id',projects:null,settings:null},'fervor-mold-models-v1':{models:null},'fervor-bay-local':{catalog:'id',media:'id',albums:'id'},'fervor-chat-references':{images:null}};
const hasService=()=>window.FervorProfiles?!!window.FervorProfiles.identity.native:location.protocol!=='file:';
const request=r=>new Promise((resolve,reject)=>{r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
async function database(name){return new Promise((resolve,reject)=>{const r=indexedDB.open(name,1);r.onupgradeneeded=()=>{for(const [store,keyPath]of Object.entries(schemas[name]))r.result.createObjectStore(store,keyPath?{keyPath}:undefined);};r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);r.onblocked=()=>reject(Error('Close other Fervor windows before restoring.'));});}
async function pack(v){if(v instanceof Blob){const bytes=new Uint8Array(await v.arrayBuffer());return {backupType:v instanceof File?'File':'Blob',mime:v.type,name:v.name||'',lastModified:v.lastModified||0,data:FervorFer.base64(bytes)};}if(v instanceof ArrayBuffer)return {backupType:'ArrayBuffer',data:FervorFer.base64(new Uint8Array(v))};if(ArrayBuffer.isView(v))return {backupType:v.constructor.name,data:FervorFer.base64(new Uint8Array(v.buffer,v.byteOffset,v.byteLength))};if(v instanceof Date)return {backupType:'Date',data:v.toISOString()};if(Array.isArray(v))return Promise.all(v.map(pack));if(v&&typeof v==='object'){if(Object.hasOwn(v,'backupType'))throw Error('This record uses a reserved backup property. Save its .fer project separately.');return Object.fromEntries(await Promise.all(Object.entries(v).map(async([k,x])=>[k,await pack(x)])));}return v;}
function unpack(v){if(v?.backupType){const type=v.backupType;if(type==='Date')return new Date(v.data);const bytes=Uint8Array.from(atob(v.data),c=>c.charCodeAt(0));if(type==='File')return new File([bytes],v.name,{type:v.mime,lastModified:v.lastModified});if(type==='Blob')return new Blob([bytes],{type:v.mime});if(type==='ArrayBuffer')return bytes.buffer;const T=({Uint8Array,Uint8ClampedArray,Uint16Array,Uint32Array,Int8Array,Int16Array,Int32Array,Float32Array,Float64Array})[type];if(!T)throw Error('Unsupported backup data type.');return new T(bytes.buffer);}if(Array.isArray(v))return v.map(unpack);if(v&&typeof v==='object')return Object.fromEntries(Object.entries(v).map(([k,x])=>[k,unpack(x)]));return v;}
async function snapshot(){const databases={};for(const [name,spec]of Object.entries(schemas)){const db=await database(name);try{const names=Object.keys(spec),tx=db.transaction(names,'readonly'),rows=await Promise.all(names.map(async s=>{const store=tx.objectStore(s),[keys,values]=await Promise.all([request(store.getAllKeys()),request(store.getAll())]);return [s,keys.map((key,i)=>({key,value:values[i]}))];}));databases[name]=Object.fromEntries(await Promise.all(rows.map(async([s,values])=>[s,await pack(values)])));}finally{db.close();}}
const preferences={};for(let i=0;i<localStorage.length;i++){const key=localStorage.key(i);if(/^(?:fervor|nomu|fv)[_.:-]/i.test(key)&&!/(?:token|secret|api.?key|fer-documents|editor\.id)/i.test(key))preferences[key]=localStorage.getItem(key);}return {databases,preferences};}
async function service(action,value={}){const response=await fetch('/api/suite-backup/'+action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(value)}),data=await response.json();if(!response.ok)throw Error(data.error||'Backup service is unavailable.');return data;}
async function create(){if(FervorPersistence.flushAll)await FervorPersistence.flushAll();else await FervorPersistence.flush();await FervorMoldStudio.flush();const browser=await snapshot(),localOnly=!hasService(),production=localOnly?null:await service('export'),payload=JSON.stringify({browser,production});if(new Blob([payload]).size>600000000)throw Error('Backup exceeds 600 MB. Export individual projects or media separately.');return {format:'FERVOR suite backup',version:1,profile:{edition:window.FervorMVP?.enabled?'mvp':'full',kind:window.FervorProfiles?.identity.kind||'beta',persistent:window.FervorProfiles?.identity.persistent!==false},created:new Date().toISOString(),payload,sha256:await FervorObjectCore.hash(new TextEncoder().encode(payload))};}
async function plan(browser){if(!browser||Object.keys(browser.databases||{}).sort().join()!==Object.keys(schemas).sort().join())throw Error('The backup is missing an application store.');FervorObjectCore.inspectData(browser);const current=await snapshot(),changes=[];for(const [name,spec]of Object.entries(schemas)){if(Object.keys(browser.databases[name]).sort().join()!==Object.keys(spec).sort().join())throw Error('Unsupported browser backup schema.');for(const store of Object.keys(spec)){const rows=browser.databases[name][store];if(!Array.isArray(rows))throw Error('Invalid backup rows.');const old=current.databases[name][store],keys=new Set();for(const row of rows){if(!row||!Object.hasOwn(row,'key')||!Object.hasOwn(row,'value'))throw Error('Invalid backup row.');if(spec[store]&&row.value?.[spec[store]]!==row.key)throw Error('Backup record identity differs from its key.');const key=JSON.stringify(row.key);if(keys.has(key))throw Error('Duplicate backup row.');keys.add(key);const existing=old.find(r=>JSON.stringify(r.key)===key);if(existing){if(FervorObjectCore.canonical(existing.value)!==FervorObjectCore.canonical(row.value))throw Error('A saved project or profile conflicts with this backup. Existing content was preserved. Restore into a fresh profile.');}else changes.push({name,store,key:unpack(row.key),value:unpack(row.value)});}}}return changes;}
async function write(changes,rollback=false,applied=[]){for(const name of Object.keys(schemas)){const rows=changes.filter(r=>r.name===name);if(!rows.length)continue;const db=await database(name);try{await new Promise((resolve,reject)=>{const tx=db.transaction([...new Set(rows.map(r=>r.store))],'readwrite');tx.oncomplete=resolve;tx.onerror=tx.onabort=()=>reject(tx.error||Error('Backup storage write failed.'));for(const row of rows){const store=tx.objectStore(row.store);if(rollback)store.delete(row.key);else if(schemas[name][row.store])store.add(row.value);else store.add(row.value,row.key);}});if(!rollback)applied.push(...rows);}finally{db.close();}}}
async function preflightMVP(data){
 if(!window.FervorMVP?.enabled)return;
 if(data.production!=null)throw Error('Desktop production records are outside the MVP.');
 const dbs=data.browser?.databases||{},pf=dbs.FERVOR_Project_Files;
 if(!pf)throw Error('The MVP backup is missing its project library.');
 for(const row of pf.entries||[])if(!['stitch','folder'].includes(row.value?.type)||row.value?.workspace==='screen')throw Error('This backup contains a workspace outside the MVP.');
 for(const row of pf.projects||[]){const native=unpack(row.value);if(native)window.FervorMVPAdmission.assertNative('stitch',native);}
 for(const row of pf.settings||[]){const key=String(row.key);if(key.startsWith('fer-meta:')&&!['mold','stitch'].includes(row.value?.workspace))throw Error('This backup contains a workspace outside the MVP.');if(key.startsWith('fer-bytes:')||key.startsWith('fer-recovery:')){const record=unpack(row.value),blob=key.startsWith('fer-recovery:')?record?.blob:record;if(!(blob instanceof Blob))throw Error('The backup contains an invalid project file.');const decoded=await FervorObjectFormat.decode(await blob.arrayBuffer());window.FervorMVPAdmission.assertDocument(decoded.document);}}
 const models=new Map();
 for(const row of dbs['fervor-mold-models-v1']?.models||[]){
  if(typeof row.key!=='string'||!row.key||models.has(row.key))throw Error('The backup contains invalid model identities.');
  const model=unpack(row.value);window.FervorMVPAdmission.assertNative('mold',{format:'fervor-mold-json',model});models.set(row.key,model);
 }
 for(const rows of Object.values(dbs['fervor-bay-local']||{}))if(rows.length)throw Error('This backup contains the full Bay image editor outside the MVP.');
 const preferences=data.browser?.preferences||{};
 if(preferences.fervor_mold_draft_v1)window.FervorMVPAdmission.assertNative('mold',{format:'fervor-mold-builder',state:JSON.parse(preferences.fervor_mold_draft_v1)});
 if(preferences.fervor_mold_documents_v1){
  const tabs=JSON.parse(preferences.fervor_mold_documents_v1);
  if(!tabs||typeof tabs!=='object'||Array.isArray(tabs)||tabs.docs!==undefined&&!Array.isArray(tabs.docs)||tabs.closed!==undefined&&!Array.isArray(tabs.closed))throw Error('The backup contains invalid Mold tab metadata.');
  const ids=new Set();
  for(const row of [...tabs.docs||[],...tabs.closed||[]]){
   if(!row||typeof row.id!=='string'||!row.id||row.id==='builder'||ids.has(row.id)||typeof row.name!=='string'||(!models.has(row.id)&&row.sample!==true))throw Error('The backup contains an incomplete or invalid Mold tab.');
   ids.add(row.id);
  }
  if(tabs.active&&tabs.active!=='builder'&&!(tabs.docs||[]).some(row=>row.id===tabs.active))throw Error('The backup active Mold tab is missing.');
 }
}
// A restored draft is another editable project. It never replaces the target
// profile's current Builder state, including a just-initialized default draft.
async function preserveMVPBuilderDraft(data,created){
 if(!window.FervorMVP?.enabled)return null;
 const prefs=data.browser.preferences||{},raw=prefs.fervor_mold_draft_v1;
 if(!raw)return null;
 const source=JSON.parse(raw),C=window.FervorObjectCore,settings=data.browser.databases.FERVOR_Project_Files.settings;
 delete prefs.fervor_mold_draft_v1;
 // An exact saved version already in this backup needs no additional card.
 for(const row of settings.filter(r=>String(r.key).startsWith('fer-bytes:'))){const file=unpack(row.value);if(!(file instanceof Blob))continue;const decoded=await FervorObjectFormat.decode(await file.arrayBuffer());if(decoded.document.workspace==='mold'&&C.canonical(decoded.document.native.state)===C.canonical(source))return null;}
 const sourceName=source.name||(source.mode==='outline'?'Shape':'Vessel'),digest=await C.hash(source),id=await C.stableId('FERVOR MVP backup draft',digest),name=sourceName+' · restored draft',state={...C.clone(source),foeDocumentId:id};
 const native={format:'fervor-mold-builder',name:sourceName,state};
 const object=C.object({id:await C.stableId(id,'builder'),name:sourceName,type:'parametric',construction:{type:'legacy-builder',version:1,parameters:C.clone(state)},properties:{nativeAdapter:'Mold shape builder'},provenance:{documentId:source.foeDocumentId||null,name:sourceName,source:'MVP backup draft'}});
 const doc=C.document({id,workspace:'mold',name,objects:[object],native});
 // Preserve the original vessel thumbnail bytes so an already-restored 9.1.9
 // draft retains its deterministic identity without a false backup conflict.
 const legacyVessel=state.mode==='vessel'&&state.hollow!==false&&Number.isFinite(state.height);
 const canvas=document.createElement('canvas');canvas.width=480;canvas.height=300;const g=canvas.getContext('2d');g.fillStyle='#211b17';g.fillRect(0,0,480,300);g.fillStyle='#fff8f1';g.font='600 20px monospace';g.fillText(legacyVessel?'RESTORED VESSEL DRAFT':'RESTORED BUILDER DRAFT',28,115);g.font='15px monospace';g.fillText(legacyVessel?(2*Math.max(...state.profile)).toFixed(1)+' × '+state.height.toFixed(1)+' mm':state.mode==='outline'?'Editable outline / extrusion':'Editable solid profile',28,150);g.fillText('Editable shape · open to preview',28,184);const thumbnail=canvas.toDataURL('image/png');
 const blob=await FervorObjectFormat.encode(doc,{thumbnail});window.FervorMVPAdmission.assertDocument((await FervorObjectFormat.decode(await blob.arrayBuffer())).document);
 const meta={id,name,workspace:'mold',thumbnail,modified:Date.parse(created)||0,bytes:blob.size,portable:true,saveToken:'backup-draft:'+digest,hasRecovery:false};
 const additions=[{key:'fer-meta:'+id,value:meta},{key:'fer-bytes:'+id,value:await pack(blob)}];
 for(const row of additions){const exists=settings.find(r=>r.key===row.key);if(exists&&C.canonical(exists.value)!==C.canonical(row.value))throw Error('A restored draft conflicts with this backup. The current library is unchanged.');if(!exists)settings.push(row);}
 return id;
}
async function restore(backup){if(window.FervorMVP?.enabled&&window.FervorProfiles?.identity.kind==='guest')throw Error('Open Local to restore a backup. Guest can export a backup, but reloading ends its temporary session.');if(window.FervorMVP?.enabled&&backup?.profile?.edition!=='mvp')throw Error('Open an MVP backup. Transfer individual compatible .fer projects from full Fervor.');if(backup?.format==='FERVOR Bay backup'){await FervorHub.api('restore-backup',{backup});return {legacy:true};}if(backup?.format!=='FERVOR suite backup'||backup.version!==1||typeof backup.payload!=='string'||await FervorObjectCore.hash(new TextEncoder().encode(backup.payload))!==backup.sha256)throw Error('Backup integrity check failed.');const data=JSON.parse(backup.payload);await preflightMVP(data);const recoveredDraft=await preserveMVPBuilderDraft(data,backup.created);await FervorPersistence.flush();await FervorMoldStudio.flush();const changes=await plan(data.browser);if(data.production!=null){if(!hasService())throw Error('This backup contains desktop production records. Open the desktop application to restore it.');await service('restore',{backup:data.production,preflight:true});}const applied=[],preferences=[];for(const [key,value]of Object.entries(data.browser.preferences||{})){if(typeof value!=='string'||!/^(?:fervor|nomu|fv)[_.:-]/i.test(key)||/(?:token|secret|api.?key|fer-documents|editor\.id)/i.test(key))continue;const old=localStorage.getItem(key);let next=value;if(key==='fervor_mold_documents_v1'&&old){
 // Open/closed is one identity namespace. Existing target placement and active
 // tab win when a backup contains the same unchanged model in the other list.
 const from=JSON.parse(value),to=JSON.parse(old),known=new Map();
 for(const field of ['docs','closed'])for(const row of to[field]||[]){
  if(known.has(row.id))throw Error('A model tab conflicts with this backup. Restore into a fresh profile.');
  known.set(row.id,row);
 }
 for(const field of ['docs','closed']){
  const rows=[...to[field]||[]];
  for(const row of from[field]||[]){
   if(known.has(row.id)){
    if(FervorObjectCore.canonical(known.get(row.id))!==FervorObjectCore.canonical(row))throw Error('A model tab conflicts with this backup. Restore into a fresh profile.');
    continue;
   }
   known.set(row.id,row);rows.push(row);
  }
  to[field]=rows;
 }
 next=JSON.stringify(to);
}else if(old!==null){if(key==='fervor_mold_draft_v1'&&old!==value)throw Error('The shape-builder draft differs from this backup. Export the current draft, then restore into a fresh profile.');continue;}preferences.push({key,old,next});}try{await write(changes,false,applied);for(const p of preferences)localStorage.setItem(p.key,p.next);if(data.production!=null)await service('restore',{backup:data.production});}catch(error){await write(applied,true);for(const p of preferences){if(p.old===null)localStorage.removeItem(p.key);else localStorage.setItem(p.key,p.old);}throw error;}window.dispatchEvent(new Event('fervor:project-files-change'));return {ok:true,records:changes.length,reloadRequired:true,recoveredDraft};}
window.FervorBackup={create,restore,snapshot,pack,unpack};
})();
