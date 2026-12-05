// Optional services are enabled by the production backend.
(() => {
  if (location.origin !== 'https://app.usefervor.com') return;
  const host = 'https://fervor-design-chat.onrender.com';
  let settings = {};
  let googleScript;
  const driveScope = 'https://www.googleapis.com/auth/drive.file';

  function syncControls() {
    if(settings.driveClientId && window.FervorHostedSession?.id)loadGoogle().catch(()=>{});
    document.querySelectorAll('[data-drive-action]').forEach(button => {
      button.hidden = !settings.driveClientId;
    });
    document.querySelectorAll('[data-meshy-panel]').forEach(panel => {
      panel.hidden = !settings.printCheck;
    });
  }

  function loadGoogle() {
    if (!googleScript) googleScript = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://accounts.google.com/gsi/client';
      script.onload = resolve;
      script.onerror = () => { googleScript = null; script.remove(); reject(Error('Google sign-in could not load.')); };
      document.head.append(script);
    });
    return googleScript;
  }

  async function googleCall(token, url, options = {}) {
    const response = await fetch('https://www.googleapis.com/' + url, {
      ...options, headers:{...options.headers, Authorization:'Bearer ' + token}, credentials:'omit'
    });
    if (response.status === 403) {
      const denied = (await response.clone().json().catch(()=>null))?.error;
      if (denied?.details?.some(detail=>detail.reason==='ACCESS_TOKEN_SCOPE_INSUFFICIENT') ||
          denied?.errors?.some(detail=>detail.reason==='insufficientPermissions')) {
        throw Object.assign(Error('Reconnect Google Drive to grant file access.'), {status:403,scopeMissing:true});
      }
    }
    if (!response.ok) throw Object.assign(Error('Google Drive returned ' + response.status + '. Reconnect and try again.'),{status:response.status});
    return response;
  }

  async function saveCopy(token, name, blob, sync) {
    if (!blob.size || blob.size > 192*1024*1024) throw Error('This file exceeds the supported project size.');
    await FervorObjectFormat.decode(await blob.arrayBuffer());
    const checksum = sync?.checksum || await FervorObjectCore.hash(await blob.arrayBuffer());
    const targetFile=sync?.update?'/'+encodeURIComponent(sync.id):'';
    const metadata={name:name+'.fer',appProperties:{fervor:'project'}};
    if(sync) {
      metadata.appProperties.projectId=sync.project;
      metadata.appProperties.workspace=sync.workspace;
      if(!sync.update) metadata.id=sync.id;
    }
    const session=await googleCall(token,'upload/drive/v3/files'+targetFile+'?uploadType=resumable&fields=id,sha256Checksum',{
      method:sync?.update?'PATCH':'POST',headers:{...(sync?.tag?{'If-Match':sync.tag}:{}),'Content-Type':'application/json','X-Upload-Content-Type':'application/octet-stream'},
      body:JSON.stringify(metadata)
    });
    const target=new URL(session.headers.get('Location'));
    if(target.origin!=='https://www.googleapis.com') throw Error('Unexpected Drive upload location.');
    const upload=await fetch(target,{method:'PUT',headers:{'Content-Type':'application/octet-stream'},
      body:blob,credentials:'omit',redirect:'error'});
    if(!upload.ok) throw Error('Google Drive upload was interrupted. Keep your local copy and retry.');
    const row=await upload.json();
    if (row.sha256Checksum !== checksum) throw Error('Drive received the file but its checksum could not be verified. Keep your local copy.');
    return 'Verified ' + name + '.fer in your Google Drive.';
  }

  async function listCopies(token, select) {
    const query = "trashed = false and appProperties has { key='fervor' and value='project' }";
    const params = new URLSearchParams({q:query,fields:'nextPageToken,files(id,name,size,modifiedTime)',orderBy:'modifiedTime desc',pageSize:'100'});
    let count = 0;
    do {
      const page = await (await googleCall(token,'drive/v3/files?' + params)).json();
      for (const row of page.files) {
        if (Number(row.size) > 192*1024*1024) continue;
        select.add(new Option(row.name+' · '+new Date(row.modifiedTime).toLocaleString(),row.id));
        count++;
      }
      if (!page.nextPageToken) break;
      params.set('pageToken',page.nextPageToken);
    } while (true);
    return count;
  }

  // A signed-in project joins autosave after its first save or export. Pending files
// stay in the account's local library until Drive acknowledges their checksum.
const account = window.FervorHostedSession;
if (account?.id) {
  const prefix = 'drive-sync-v1:' + account.id + ':';
  let listedIds = null, exportingAccount = false;
  const timers = new Map(), messages = new Map(), draining = new Set();
  let access = '', expires = 0, rejectedToken = '', connecting, restoring = false;
  const token = () => (Date.now() < expires ? access : '') || (account.driveAccess?.() !== rejectedToken ? account.driveAccess?.() : '');
  const projectId = kind => window.FervorObjectEngine?.documentId(kind);
  const read = id => JSON.parse(localStorage.getItem(prefix + id) || 'null');
  const write = (id, value) => localStorage.setItem(prefix + id, JSON.stringify(value));
  const lock = (id, fn) => navigator.locks.request(prefix + id, fn);
  const fileKey = id => 'drive-queued:' + id;
  function status(id, label) {
    if (messages.get(id) === label) return;
    messages.set(id, label);
    window.dispatchEvent(new Event('fervor:drive-state'));
    window.FervorChrome?.sync();
  }
  function cloudStatus(id) {
    const record = id && read(id);
    if (!record) return '';
    if (!token()) return 'Saved locally · Connect Google Drive';
    return messages.get(id) || (record.dirty || record.pending ? 'Drive sync pending' : record.checksum ? 'Saved to Google Drive' : 'Drive sync pending');
  }
  function fail(id, error) {
    if (error.status === 401 || error.scopeMissing) { rejectedToken = account.driveAccess?.(); access = ''; expires = 0; }
    status(id, error.status === 412 ? 'Another device changed this file · Open Drive in Bay' :
      'Saved locally · ' + (error.message || 'Drive sync pending'));
  }
  async function authorize() {
    if (token()) return token();
    if (connecting) return connecting;
    connecting = (async () => {
      await loadGoogle();
      const response = await new Promise((resolve, reject) => {
        const client = google.accounts.oauth2.initTokenClient({
          client_id:settings.driveClientId, scope:driveScope, login_hint:account.email, include_granted_scopes:false,
          callback:r => r.access_token ? resolve(r) : reject(Error('Google Drive access was not granted.')),
          error_callback:() => reject(Error('Drive connection was cancelled.'))
        });
        client.requestAccessToken({prompt:''});
      });
      const info = await (await googleCall(response.access_token,'drive/v3/about?fields=user(emailAddress)')).json();
      if (info.user?.emailAddress?.toLowerCase() !== account.email.toLowerCase()) throw Error('Choose the Google account you used to sign in to FERVOR.');
      access = response.access_token;
      expires = Date.now() + (Number(response.expires_in) || 3600) * 1000 - 30000;
      resume();
      window.dispatchEvent(new Event('fervor:drive-connected'));
      return access;
    })().finally(() => {connecting = null;});
    return connecting;
  }
  function records() {
    return Object.keys(localStorage).filter(key => key.startsWith(prefix)).map(key => key.slice(prefix.length));
  }
  async function upload(id) {
    if (draining.has(id) || !token() || !navigator.onLine) return;
    draining.add(id);
    try {
      await lock(id, async () => {
        const row = read(id);
        if (!row?.pending) return;
        const blob = await FervorProjectFiles.draft(fileKey(id));
        if (!(blob instanceof Blob)) throw Error('Reopen this project to prepare its Drive copy.');
        const credential = token();
        if (!credential) return;
        status(id,'Saving to Google Drive…');
        if (!row.fileId) {
          const result = await (await googleCall(credential,'drive/v3/files/generateIds?count=1&space=drive')).json();
          row.fileId = result.ids[0];write(id, {...read(id),fileId:row.fileId});
        }
        const path = 'drive/v3/files/' + encodeURIComponent(row.fileId);
        let existing, tag;
        try {
          const check = await googleCall(credential,path+'?fields=id,trashed,sha256Checksum');
          existing = await check.json();tag = check.headers.get('etag');
        } catch(e) { if(e.status !== 404 || row.checksum) throw e; }
        if(existing?.trashed) throw Error('The Drive file is in Trash.');
        const checksum=await FervorObjectCore.hash(await blob.arrayBuffer());
        if (existing?.sha256Checksum !== checksum) {
          if (existing && existing.sha256Checksum !== row.checksum) throw Object.assign(Error('Changed on another device.'),{status:412});
          await saveCopy(credential,row.name,blob,{id:row.fileId,project:id,workspace:row.kind,update:!!existing,tag,checksum});
        }
        const current=read(id);
        write(id,{...current,checksum,pending:false,syncedAt:Date.now()});
        listedIds?.add(id);
        await FervorProjectFiles.draft(fileKey(id),null);
        status(id,current.dirty?'Drive sync pending':'Saved to Google Drive');
        window.dispatchEvent(new Event('fervor:drive-files'));
      });
    } catch(e) {fail(id,e);} finally {draining.delete(id);}
  }
  async function queue(project, version) {
    const {doc,blob,name}=project, id=doc.id;
    await lock(id,async()=>{
      const row=read(id)||{kind:doc.workspace};
      if (version !== undefined && row.version !== version) return;
      await FervorProjectFiles.draft(fileKey(id),blob);
      const latest=read(id)||row;
      write(id,{...latest,name,kind:doc.workspace,pending:true,dirty:latest.version!==row.version});
      status(id,'Drive sync pending');
    });
    void upload(id);
  }
  async function capture(kind,id) {
    if(restoring || window.FervorApp.active()!==kind || projectId(kind)!==id) return;
    const row=read(id);
    if(!row?.dirty)return;
    try {
      const project=await FervorObjectEngine.prepare(kind);
      if(project.doc.id!==id || read(id)?.version!==row.version)return;
      await FervorProjectFiles.savePortable({id,name:project.name,workspace:kind,blob:project.blob,thumbnail:project.thumbnail});
      await queue(project,row.version);
    } catch(e) {fail(id,e);}
  }
  function schedule(kind,id) {
    clearTimeout(timers.get(id));
    timers.set(id,setTimeout(()=>{timers.delete(id);void capture(kind,id);},1200));
  }
  function edited(kind,id) {
    if(restoring || !id || !['mold','stitch'].includes(kind))return;
    const row=read(id);
    if(!row)return;
    write(id,{...row,dirty:true,version:crypto.randomUUID()});
    status(id,'Drive sync pending');schedule(kind,id);
  }
  function exported(kind,id) {
    if(!id || !['mold','stitch'].includes(kind))return;
    if(!read(id)) write(id,{kind});
    edited(kind,id);
    void capture(kind,id);
  }
  function afterDownload() {
    if(exportingAccount)return;
    const kind=window.FervorApp?.active();
    if(!['stitch','mold'].includes(kind))return;
    const id=projectId(kind);
    if(id)exported(kind,id);
    else FervorObjectEngine.prepare(kind).then(queue).catch(e=>FervorApp.report(e));
  }
  // Writers that append a download link emit this click only after building the file.
  document.addEventListener('click',event=>{
    if(exportingAccount)return;
    const link=event.target.closest?.('a[download]');
    if(link?.href.startsWith('blob:') && /\.(stl|glb|gcode|dst|jef|pes|exp|png|svg|json|zip|pdf)$/i.test(link.download))afterDownload();
  },true);
  function resume() {
    for(const id of records()) {
      const row=read(id);
      if(row?.pending)void upload(id);
      if(row?.dirty)schedule(row.kind,id);
    }
    window.FervorChrome?.sync();
  }
  async function includeLocalSaved(remote) {
    const saved=await FervorProjectFiles.listPortable();
    for(const row of saved) {
      if(read(row.id) || !['mold','stitch'].includes(row.workspace))continue;
      const cloud=remote.find(f=>f.appProperties?.projectId===row.id);
      const blob=await FervorProjectFiles.openPortable(row.id);
      if(read(row.id))continue;
      if(cloud) {
        const checksum=await FervorObjectCore.hash(await blob.arrayBuffer());
        if(checksum===cloud.sha256Checksum)write(row.id,{kind:row.workspace,fileId:cloud.id,checksum});
        continue;
      }
      await queue({name:row.name,doc:{id:row.id,workspace:row.workspace},blob});
    }
  }
  async function list() {
    if(!token())return [];
    const query="trashed = false and appProperties has { key='fervor' and value='project' }";
    const params=new URLSearchParams({q:query,fields:'nextPageToken,files(id,name,appProperties,modifiedTime,sha256Checksum,size)',pageSize:'100',orderBy:'modifiedTime desc'});
    const rows=[];
    do {
      let response;
      try {response=await googleCall(token(),'drive/v3/files?'+params);}
      catch(e){if(e.status===401 || e.scopeMissing){rejectedToken=account.driveAccess?.();access='';expires=0;}throw e;}
      const page=await response.json();
      rows.push(...page.files.filter(f=>Number(f.size)<=192*1024*1024));
      if(!page.nextPageToken)break;
      params.set('pageToken',page.nextPageToken);
    }while(true);
    listedIds = new Set(rows.map(file=>file.appProperties?.projectId || "drive-"+file.id));
    await includeLocalSaved(rows);
    return rows;
  }
  async function open(row) {
    const credential=await authorize();
    const buffer=await (await googleCall(credential,'drive/v3/files/'+encodeURIComponent(row.id)+'?alt=media')).arrayBuffer();
    const checksum=await FervorObjectCore.hash(buffer);
    if(row.sha256Checksum && checksum!==row.sha256Checksum)throw Error('Drive changed while opening. Refresh Bay and try again.');
    const {document:doc}=await FervorObjectFormat.decode(buffer);
    const id=row.appProperties?.projectId || ('drive-'+row.id);
    const local=read(id);
    if(local?.pending||local?.dirty){
      const copy=await FervorObjectEngine.restore(buffer);
      FervorWorkspace.notify('Opened the Drive version as a separate copy. Your pending local edits are in Bay.');
      return copy;
    }
    restoring=true;
    try {
      const actual=await FervorObjectEngine.restore(buffer,{localId:id});
      if(doc.id===actual)await FervorProjectFiles.savePortable({id:actual,name:doc.name,workspace:doc.workspace,blob:new Blob([buffer]),thumbnail:null});
      write(actual,{...local,kind:doc.workspace,name:doc.name,fileId:row.id,checksum});
      status(actual,'Saved to Google Drive');
    } finally {restoring=false;}
  }
{{FV:file:drive-account.js}}  window.FervorDriveSync={accountStatus,projectState,exportProjects,authorize,list,open,edited,exported,cloudStatus,projectId,afterDownload,credential:token,
    hasPending:id=>{const row=read(id);return row?.dirty || row?.pending;},
    saved:project=>queue(project).catch(e=>fail(project.doc.id,e)),
    flush:kind=>['stitch','mold'].includes(kind)?capture(kind,projectId(kind)):undefined,
    get connected(){return !!token();},resume};
  window.addEventListener('online',resume);
  window.addEventListener('fervor:workspace-change',resume);
  window.addEventListener('DOMContentLoaded',resume,{once:true});
  setInterval(()=>{if(!document.hidden)resume();},30000);
}


  function drive(prepare) {
    const dialog = document.createElement('dialog');
    dialog.className = 'fv-app-dialog';
    dialog.setAttribute('aria-label','Google Drive');
    dialog.innerHTML = '<header><h2>Google Drive</h2><button type="button" aria-label="Close">×</button></header><p>Connect to access editable copies saved by FERVOR in your Drive.</p><button type="button" data-connect disabled>Connect Google Drive</button><select aria-label="Saved project" hidden></select><button type="button" data-open hidden>Open selected copy</button><p role="status"></p>';
    document.body.append(dialog);
    const close = dialog.querySelector('header button'), connect = dialog.querySelector('[data-connect]');
    const open = dialog.querySelector('[data-open]'), select = dialog.querySelector('select'), status = dialog.querySelector('[role=status]');
    let token = '';
    close.onclick = () => dialog.close();
    dialog.onclose = () => { token = ''; dialog.remove(); };
    dialog.showModal();
    const fail = message => {
      if (!dialog.open) return;
      status.textContent = message;
      connect.hidden = false;
      connect.disabled = false;
    };
    async function useToken(value) {
      if (!dialog.open) return;
      if (!value) return fail('Drive access was not granted.');
      token = value;
      connect.hidden = true;
      dialog.querySelector('header + p').hidden = true;
      try {
        if (prepare) {
          status.textContent = 'Preparing an editable copy…';
          const project = await prepare();
          if (!dialog.open) return;
          status.textContent = await saveCopy(token, project.name, project.blob);
          token = '';
        } else {
          select.replaceChildren();
          const count = await listCopies(token, select);
          select.hidden = open.hidden = !count;
          status.textContent = count ? 'Choose a saved project.' : 'There are no FERVOR copies in this Drive yet.';
        }
      } catch (error) { fail(error.message); }
    }
    const hosted = window.FervorHostedSession;
    const sync=window.FervorDriveSync;
    const current = sync?.credential() || hosted?.driveAccess?.();
    if (current) useToken(current);
    else connect.disabled = false;
    connect.onclick = async () => {
      connect.disabled = true;
      try {
        if(sync){await useToken(await sync.authorize());return;}
        await loadGoogle();
        const client = google.accounts.oauth2.initTokenClient({
          client_id:settings.driveClientId, scope:driveScope, include_granted_scopes:false,
          ...(hosted?.email ? {login_hint:hosted.email} : {}),
          error_callback:() => fail('Sign-in did not complete.'),
          callback:response => useToken(response.access_token)
        });
        client.requestAccessToken({prompt:hosted?.email ? '' : 'select_account'});
      } catch (error) { fail(error.message); }
    };
    open.onclick=async () => {
      open.disabled=true;
      try {
        const file=await googleCall(token,'drive/v3/files/'+encodeURIComponent(select.value)+'?alt=media');
        const buffer=await file.arrayBuffer();
        if(!dialog.open) return;
        await FervorObjectEngine.restore(buffer);
        dialog.close();
      } catch(e) { status.textContent=e.message; } finally { open.disabled=false; }
    };
  }

  async function printCheck(panel) {
    const button=panel.querySelector('button'), status=panel.querySelector('[role=status]');
    button.disabled=true;
    try {
      const shape=await MoldMaterialGuide.snapshot(panel.dataset.meshyPanel);
      const bytes=MoldMesh.stl(shape.faces);
      MoldSTL.validateBinary(bytes);
      const process=panel.querySelector('select').value;
      const snapshot=shape.name+' · '+process.toUpperCase();
      status.textContent='Checking '+snapshot+'…';
      const start=await fetch(host+'/api/print-check?process='+process,{method:'POST',body:bytes,
        headers:{'Content-Type':'application/octet-stream'},credentials:'omit'});
      const job=await start.json();
      if(!start.ok) throw Error(job.error || 'Print check unavailable.');
      for(let i=0;i<110;i++) {
        await new Promise(resolve=>setTimeout(resolve,3000));
        const response=await fetch(host+'/api/print-check/'+encodeURIComponent(job.ticket),{credentials:'omit'});
        const info=await response.json();
        if(!response.ok) throw Error(info.error || 'Print check unavailable.');
        if(response.status===202) continue;
        status.textContent=snapshot+' at submission · '+info.state+' · '+info.errors+' errors · '+info.warnings+' warnings'+
          (info.thinWalls?' · Thin walls: '+info.thinWalls:'')+
          (typeof info.watertight==='boolean'?' · Watertight: '+(info.watertight?'yes':'no'):'');
        return;
      }
      throw Error('Meshy did not finish within the waiting period.');
    } catch(e) { status.textContent=e.message; } finally { button.disabled=false; }
  }

  document.addEventListener('click',event=>{
    const check=event.target.closest('[data-meshy-panel] button');
    if(check) printCheck(check.closest('[data-meshy-panel]'));
    if(event.target.closest('[data-drive-action="open"]')) drive();
  });
  window.FervorExternal={drive,get driveEnabled(){return Boolean(settings.driveClientId);}};
  window.addEventListener('DOMContentLoaded',async()=>{
    try {
      const response=await fetch(host+'/api/studio-services',{credentials:'omit'});
      if(response.ok) settings=await response.json();
    } catch {}
    syncControls();
  },{once:true});
})();
