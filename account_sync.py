from pathlib import Path

ROOT = Path(__file__).resolve().parent

def edit(source, old, new):
    if source.count(old) != 1:
        raise ValueError(f'Expected one account integration hook: {old[:85]}')
    return source.replace(old, new, 1)

def insert(source, marker, filename):
    return edit(source, marker, (ROOT / filename).read_text() + marker)

def drive(s):
    s = insert(s, '  window.FervorDriveSync={authorize,list,open', 'drive-account.js')
    s = edit(s, '  const timers = new Map()', '  let listedIds = null, exportingAccount = false;\n  const timers = new Map()')
    s = edit(s, '    messages.set(id, label);', "    messages.set(id, label);\n    window.dispatchEvent(new Event('fervor:drive-state'));")
    s = edit(s, 'write(id,{...current,checksum,pending:false});','write(id,{...current,checksum,pending:false,syncedAt:Date.now()});')
    s = edit(s, '    await includeLocalSaved(rows);','    listedIds = new Set(rows.map(file=>file.appProperties?.projectId || "drive-"+file.id));\n    await includeLocalSaved(rows);')
    s = edit(s, '  function afterDownload() {', '  function afterDownload() {\n    if(exportingAccount)return;')
    s = edit(s, '        await FervorProjectFiles.draft(fileKey(id),null);', "        listedIds?.add(id);\n        await FervorProjectFiles.draft(fileKey(id),null);")
    s = edit(s, '  window.FervorDriveSync={authorize,list,open', '  window.FervorDriveSync={accountStatus,projectState,exportProjects,authorize,list,open')
    s = edit(s, "    const link=event.target.closest?.('a[download]');","    if(exportingAccount)return;\n    const link=event.target.closest?.('a[download]');")
    s = edit(s, 'write(actual,{kind:doc.workspace,name:doc.name,fileId:row.id,checksum});','write(actual,{...local,kind:doc.workspace,name:doc.name,fileId:row.id,checksum});')
    s = edit(s,'if (error.status === 401)', 'if (error.status === 401 || error.scopeMissing)')
    s = edit(s,'if(e.status===401){rejectedToken','if(e.status===401 || e.scopeMissing){rejectedToken')
    return s

def services(s):
    marker = "    if (!response.ok) throw Object.assign(Error('Google Drive returned '"
    return edit(s,marker,"""    if (response.status === 403) {
      const denied = (await response.clone().json().catch(()=>null))?.error;
      if (denied?.details?.some(detail=>detail.reason==='ACCESS_TOKEN_SCOPE_INSUFFICIENT') ||
          denied?.errors?.some(detail=>detail.reason==='insufficientPermissions')) {
        throw Object.assign(Error('Reconnect Google Drive to grant file access.'), {status:403,scopeMissing:true});
      }
    }
""" + marker)

def bay(s):
    s = edit(s, 'if(row.remote && !previous)return FervorDriveSync.open(row.remote);', "if(row.remote && !previous && (navigator.onLine || !row.portable)){if(!navigator.onLine)throw Error('Reconnect to open this Drive project.');return FervorDriveSync.open(row.remote);}")
    s = insert(s, 'function selectFilter(value){', 'bay-storage.js')
    s = edit(s, "(filter==='all'||r.workspace===filter)&&String(r.name)", "(filter==='all'||r.workspace===filter)&&(storageFilter==='all'||cloud?.projectState(r.id,!!r.remote)===storageFilter)&&String(r.name)")
    s = edit(s, "(row.remote?'Google Drive':row.portable?'Editable .fer':'Recovery copy')", "(cloud?storageNames[cloud.projectState(row.id,!!row.remote)]:row.portable?'Editable .fer':'Recovery copy')")
    s = edit(s, "textContent=rows.length?'No matching projects.'", "textContent=(storageFilter!=='all'||rows.length||driveRows.length)?'No matching projects.'")
    s = edit(s, "querySelector('p').hidden=rows.length>0;", "querySelector('p').hidden=storageFilter!=='all'||rows.length>0||driveRows.length>0;")
    s = edit(s, 'Object.freeze({refresh,openRow,backup,openPhotos})','Object.freeze({refresh,openRow,backup,openPhotos,showStorage})')
    return s

def profiles(s):
    s = insert(s, 'function mount(){\n if(dialog)return;', 'account-panel.js')
    s = edit(s, 'async function switchTo(kind,{discard=false}={})','async function switchTo(kind,{discard=false,chooseAccount=false}={})')
    s = edit(s, 'if(hosted){await hosted.signOut();return true;}', 'if(hosted){if(hosted.id)await window.FervorDriveSync?.flush(window.FervorApp.active());await hosted.signOut({chooseAccount});return true;}')
    a=s.index('  if(hosted.id){\n   dialog.querySelector(')
    b=s.index('\n  }',a)+4
    s=s[:a]+'  if(hosted.id)mountAccount();'+s[b:]
    s = edit(s, 'message(\'\');dialog.showModal();dialog.querySelector', "message('');dialog.showModal();if(hosted?.id)dialog.dispatchEvent(new Event('fv-account-open'));dialog.querySelector")
    s = edit(s, "b.textContent=(mvp?'Library':'Profiles')+' · '+labels[identity.kind]+'…';","b.textContent=hosted?.id?'Account & sync…':(mvp?'Library':'Profiles')+' · '+labels[identity.kind]+'…';")
    s = edit(s, "b.setAttribute('aria-label',(mvp?'Library':'Profiles')+' · current '+labels[identity.kind]);","b.setAttribute('aria-label',hosted?.id?'Account & sync':(mvp?'Library':'Profiles')+' · current '+labels[identity.kind]);")
    return s

def css(s):
    return insert(s,'/* Profile identity stays visible without replacing the existing workspace frame. */','account-panel.css')

def apply(studio):
    s = studio.decode()
    return css(profiles(bay(services(drive(s))))).encode()
