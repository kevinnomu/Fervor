/* One shared project per browser tab. The normal project library remains local. */
(() => {
'use strict';
const mode = document.querySelector('meta[name="fervor-project-sharing"]')?.content;
if (!mode) return;
const host = mode === 'host';
const files = window.FervorProjectFiles;
const stitch = window.FervorWorkspace;
const vector = window.FervorVector;
let token = new URLSearchParams(location.hash.slice(1)).get('project') || '';
let sharedOrigin = host ? '' : location.origin;

const dialog = document.createElement('dialog');
dialog.id = 'fv-shared-project';
dialog.setAttribute('aria-labelledby', 'fv-shared-title');
dialog.innerHTML = `
 <header><h2 id="fv-shared-title">Shared Project</h2><button type="button" data-close aria-label="Close shared project panel">×</button></header>
 <p data-status role="status"></p>
 <p class="fv-shared-hint">Edits sync after saving. Keep the Mac sharing launcher open and use the same trusted Wi-Fi.</p>
 <div data-invite hidden><label for="fv-shared-link">Project link · anyone on your network with the link can edit</label>
 <input id="fv-shared-link" type="url" readonly autocomplete="off" spellcheck="false">
 <button type="button" data-copy>Copy link</button></div>
 <div class="fv-shared-actions">
  <button type="button" data-create>Share current project</button>
  <button type="button" data-open>Open shared project</button>
  <button type="button" data-retry>Retry sync</button>
  <button type="button" data-stop hidden>Stop sharing</button>
  <button type="button" data-leave>Disconnect this browser</button>
 </div>`;
document.body.append(dialog);
const view = selector => dialog.querySelector(selector);
const invite = view('#fv-shared-link');
let attached = null, revision = 0, baseline = '', incoming = null, pending = null;
let busy = false, applying = false, checking = false, conflict = false, transportError = '', pointerDown = false;
const buttons = [];
let sharingActive=false;

function activeProject() {
 if (vector.active) return {type:'vector', id:vector.currentFileId(), project:vector.snapshot()};
 if (document.body.matches(':not(.fervor-home-open,.fv-bay-active,.fv-compose-active,.fv-radar-active,.fv-vector-active,.fv18-empty)')) {
  return {type:'stitch', id:stitch.currentFileId(), project:stitch.snapshot()};
 }
 return null;
}
function editor(type) {return type === 'vector' ? vector : stitch;}
function fingerprint(project) {
 const {fileId, savedAt, ...content} = project;
 return JSON.stringify(content);
}
function payload(type, name, project) {
 const {fileId, ...portable} = project;
 if(files.localAuthor)portable.sharedEditor=files.localAuthor();
 return {type, name, project:portable};
}
async function request(path, key, documentData) {
 const options = {headers:{}, cache:'no-store', signal:AbortSignal.timeout(15000)};
 if (key) options.headers.Authorization = 'Bearer '+key;
 if (documentData) {
  options.method = 'POST';
  options.headers['Content-Type'] = 'application/json';
  options.body = JSON.stringify(documentData);
 }
 const response = await fetch('/api/'+path, options);
 if (response.status === 204) return null;
 const result = await response.json();
 if (!response.ok) throw Object.assign(Error(result.error || 'Sharing request failed.'), {status:response.status});
 return result;
}
function render() {
 let status = host ? 'Share a Vector or Stitch project with another browser.' : 'Open the project link from your Mac to join.';
 if (token) status = revision ? `Shared revision ${revision}` : 'Connecting to the shared project…';
 if (pending && !conflict) status = 'Local edits saved. Syncing with the Mac…';
 if (incoming) status = `Revision ${incoming.revision} is available.`;
 if (conflict) status = 'Both devices made edits. Your version is saved in Project Files. Open the shared version to continue from it.';
 if (transportError) status = transportError;
 const statusNode = view('[data-status]');
 if (statusNode.textContent !== status) statusNode.textContent = status;
 view('[data-invite]').hidden = !token || !sharedOrigin;
 invite.value = token && sharedOrigin ? sharedOrigin+'/#project='+token : '';
 view('[data-create]').hidden = !host || !!token;
 view('[data-stop]').hidden = !host || !sharingActive;
 view('[data-leave]').hidden = !token;
 view('[data-open]').hidden = !incoming;
 view('[data-open]').textContent = attached ? 'Open shared revision' : 'Open shared project';
 view('[data-retry]').hidden = !transportError;
 for (const button of dialog.querySelectorAll('.fv-shared-actions button')) button.disabled = busy;
 for (const button of buttons) button.textContent = incoming || conflict ? 'Shared Project •' : 'Shared Project';
}
function withEditorLocked() {
 const roots = ['stitch-lab','fervor-vector','fervor-home'].map(id => document.getElementById(id)).filter(Boolean);
 const old = roots.map(root => root.inert);
 roots.forEach(root => {root.inert = true;});
 return () => roots.forEach((root, i) => {root.inert = old[i];});
}

async function openIncoming(automatic = false) {
 if (!incoming || busy) return;
 const version = incoming;
 const current = activeProject();
 const replace = attached && current?.id === attached.id && !conflict && !pending
   && fingerprint(current.project) === baseline;
 if (automatic && (!replace || pointerDown || dialog.open ||
   document.activeElement?.matches('input,textarea,select,[contenteditable=true]'))) return;
 busy = true;
 applying = true;
 const unlock = withEditorLocked();
 render();
 try {
  if (!replace && current) await editor(current.type).flushSave();
  const id = replace ? attached.id : files.key();
  const project = {...version.project, ...(version.type === 'stitch' ? {fileId:id} : {})};
  const author=project.sharedEditor;delete project.sharedEditor;
  const item = await files.save({id, type:version.type, name:version.name, project,author:{name:String(author?.name||'Unknown editor').slice(0,80),id:String(author?.id||'').slice(0,100)}});
  if (!item) throw Error('Could not save the shared project locally.');
  const stored = {...item, project};
  if (version.type === 'vector') await vector.openSaved(stored, {refresh:replace});
  else if (replace) {
   await stitch.restoreSaved(stored);
   window.FervorDocs.afterOpen();
  } else await stitch.openRecent(stored);
  await window.FervorSuite.open(version.type==='stitch'&&project.fvWorkspace==='screen'?'screen':version.type);
  attached = {id, type:version.type};
  revision = version.revision;
  baseline = fingerprint(editor(version.type).snapshot());
  if (incoming === version) incoming = null;
  pending = null;
  conflict = false;
  transportError = '';
 } catch (error) {
  transportError = 'Could not open the shared project. '+error.message;
 } finally {
  unlock();
  applying = false;
  busy = false;
  render();
 }
}

async function pull() {
 if (!token || busy || checking) return;
 const requestedToken = token;
 checking = true;
 try {
  const version = await request('shared-project?since='+(incoming?.revision ?? revision), requestedToken);
  if (token !== requestedToken) return;
  if (version?.origin) sharedOrigin = version.origin;
  if (version && version.revision > revision) incoming = version;
  transportError = '';
  if (incoming && !attached && !conflict) await openIncoming();
  else if (incoming) await openIncoming(true);
 } catch (error) {
  if (token === requestedToken) transportError = error.status ? error.message : 'Mac connection unavailable. Your work is saved locally.';
 } finally {
  checking = false;
  render();
 }
}

async function push() {
 if (!pending || busy || conflict || !token) return;
 const sent = pending;
 busy = true;
 render();
 try {
  const result = await request('shared-project', token, {...sent.data, revision});
  revision = result.revision;
  baseline = sent.signature;
  if (pending === sent || pending.signature === baseline) pending = null;
  if (incoming?.revision <= revision) incoming = null;
  transportError = '';
 } catch (error) {
  if (error.status === 409) conflict = true;
  else transportError = error.status ? error.message : 'Mac connection unavailable. Your work is saved locally.';
 } finally {
  busy = false;
  render();
 }
 if (conflict) void pull();
 else if (pending && !transportError) queueMicrotask(push);
}

// Project Files invokes this only after an editor successfully saves to IndexedDB.
function showShare(){view('[data-copy]').textContent='Copy link';render();if(!dialog.open)dialog.showModal();if(host)request('sharing-status').then(result=>{sharingActive=result.active;render();}).catch(()=>{});}
window.FervorProjectShare = {show:showShare,
 saved({id,type,name,project}) {
  if (attached?.id !== id || attached.type !== type || applying) return;
  const signature = fingerprint(project);
  if (signature === baseline && !pending) return;
  pending = {signature, data:payload(type,name,project)};
  if (!busy && !conflict && !transportError) void push();
 }
};

async function create() {
 if (busy || token) return;
 const current = activeProject();
 if (!current) {
  transportError = 'Open a Vector or Stitch project first.';
  render();
  return;
 }
 busy = true;
 const unlock = withEditorLocked();
 render();
 try {
  const item = await editor(current.type).saveCurrent();
  if (!item) throw Error('Save this project in Project Files first.');
  const latest = await files.open(item.id);
  const result = await request('create-shared-project', '',
    payload(latest.type, latest.name, latest.project));
  sharingActive = true;
  token = result.token;
  sharedOrigin = result.origin;
  revision = result.revision;
  attached = {id:latest.id, type:latest.type};
  baseline = fingerprint(latest.project);
  {const url=new URL(location.href);url.hash='project='+token;history.replaceState(null,'',url.href);}
  transportError = '';
 } catch (error) {
  transportError = 'Could not share the project. '+error.message;
 } finally {
  unlock();
  busy = false;
  render();
 }
}

for (const target of ['.fv217-footer-links','#fervor-vector .fvv-header-actions','#stitch-lab .sl-top-right']) {
 const button = document.createElement('button');
 button.type = 'button';
 button.className = 'fv-share-trigger';
 button.setAttribute('aria-haspopup','dialog');
 button.onclick = showShare;
 document.querySelector(target)?.append(button);
 buttons.push(button);
}
view('[data-copy]').onclick = async () => {
 try {
  await navigator.clipboard.writeText(invite.value);
  view('[data-copy]').textContent = 'Copied';
 } catch (_) {
  invite.focus();
  invite.select();
 }
};
view('[data-close]').onclick = () => dialog.close();
view('[data-create]').onclick = create;
view('[data-open]').onclick = () => void openIncoming();
view('[data-stop]').onclick = async () => {
 if(!host||busy)return;
 busy=true;render();
 try{await request('stop-sharing','',{});sharingActive=false;disconnect();}
 catch(error){transportError=error.message;}
 finally{busy=false;render();}
};
view('[data-leave]').onclick = disconnect;
function disconnect(){
 token = '';
 attached = null;
 revision = 0;
 baseline = '';
 incoming = pending = null;
 conflict = false;
 transportError = '';
 {const url=new URL(location.href);url.hash='';history.replaceState(null,'',url.href);}
 render();
};
view('[data-retry]').onclick = () => {if (pending && !conflict) void push(); else void pull();};
invite.onclick = () => invite.select();
document.addEventListener('pointerdown', () => {pointerDown = true;}, true);
document.addEventListener('pointerup', () => {pointerDown = false;}, true);
document.addEventListener('pointercancel', () => {pointerDown = false;}, true);
window.addEventListener('blur', () => {pointerDown = false;});
window.addEventListener('online', () => {if (pending && !conflict) void push(); else void pull();});
setInterval(() => {if (pending && !conflict) void push(); else void pull();}, 1500);
render();
if (token) void pull();
})();
