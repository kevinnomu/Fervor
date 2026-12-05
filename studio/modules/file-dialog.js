(() => {
  const files=window.FervorProjectFiles;
  const dialog=document.createElement('dialog');
  dialog.className='fv-record-panel';
  dialog.setAttribute('aria-label','Version history');
  dialog.innerHTML='<form method="dialog"><h2>Version history</h2><button aria-label="Close">×</button></form><p data-title></p><label>Editor name <input maxlength="70" data-author placeholder="Name on future edits"></label><div class="fv-version-split"><label>Saved edits<select data-versions size="7"></select></label><section><img alt="Saved design preview" hidden><p data-detail></p></section></div><p role="status"></p><button type="button" data-restore>Restore this version</button>';
  document.body.append(dialog);
  const get=s=>dialog.querySelector(s);
  const time=t=>new Date(t).toLocaleString();
  const status=get('[role=status]');
  let archive,id,kind;
  function showDetail(){
    const row=archive.list.find(r=>r.id===get('select').value);
    if(!row)return;
    const image=get('img');image.hidden=!row.thumbnail;
    if(row.thumbnail)image.src=row.thumbnail;else image.removeAttribute('src');
    const description=[row.label,time(row.time),row.author?.name||'Unknown editor'];
    const settings=row.changes?.settings;
    if(settings && row.parent){
      const previous=files.reconstruct(archive.list,row.parent).settings||{};
      for(const k of Object.keys(settings))if(previous[k]!==settings[k]&&['string','number','boolean'].includes(typeof settings[k]))description.push(k+' · '+String(previous[k]??'—')+' → '+settings[k]);
    }
    get('[data-detail]').textContent=description.join('\n');
    get('[data-restore]').disabled=row.id===archive.head;
  }
  get('select').onchange=showDetail;
  get('[data-author]').onchange=e=>{const name=e.target.value.trim();if(name)localStorage.setItem('fervor.editor.name',name);else localStorage.removeItem('fervor.editor.name');};
  async function refresh(){
    archive=await files.revisions(id,true);
    const options=[...archive.list].sort((a,b)=>b.time-a.time).map(r=>new Option((r.id===archive.head?'Current · ':'')+time(r.time)+' · '+(r.author?.name||'Unknown editor'),r.id));
    get('select').replaceChildren(...options);get('select').value=archive.head||'';showDetail();
  }
  async function open(){
    kind=window.FervorVector?.active?'vector':'stitch';
    const editor=kind==='stitch'?window.FervorWorkspace:window.FervorVector;
    await editor.saveCurrent();id=editor.currentFileId();
    if(!id)throw Error('Open a saved design to see its versions.');
    get('[data-title]').textContent=editor.currentName?.()||editor.snapshot().name||'Design';
    get('[data-author]').value=files.localAuthor().name;
    status.textContent='';await refresh();
    if(archive.list.length===1)status.textContent='This is the earliest available version.';
    dialog.showModal();
  }
  get('[data-restore]').onclick=async e=>{
    const selected=get('select').value;e.target.disabled=true;
    try{await files.restoreRevision(id,selected,kind);await refresh();status.textContent='Restored as a new version. All later edits are still available.';}
    catch(error){status.textContent=error.message;showDetail();}
  };
  window.FervorHistory={open};
  for(const button of document.querySelectorAll('[data-file-history]'))button.onclick=()=>open().catch(e=>window.FervorWorkspace.notify(e.message));
})();
