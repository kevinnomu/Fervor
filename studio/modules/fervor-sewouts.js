(() => {
  const calls=new Set(),errors=new Map();
  async function api(action,data){
    const res=await fetch('/api/fabrication/'+action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
    if(!res.ok){const body=await res.json().catch(()=>({}));throw Error(body.error||'The local production database is unavailable.');}
    return res.json();
  }
  function capture(bytes,record,save){
    const pending=(async()=>{
      const {jobKey,...entry}=record;const [digest,project,key]=await Promise.all([crypto.subtle.digest('SHA-256',bytes),save,jobKey]);
      record={...entry,settings:{...entry.settings,...(key?{fabrication_key:key}:{})}};
      const revision=project?.revision||(await window.FervorProjectFiles.revisions(record.project)).head;
      if(!revision)throw Error('Could not identify this project version.');
      await api('export',{...record,revision,sha256:[...new Uint8Array(digest)].map(b=>b.toString(16).padStart(2,'0')).join('')});
      errors.delete(record.project);
    })().catch(error=>{errors.set(record.project,error.message);window.FervorWorkspace.notify('File exported. Production log unavailable: '+error.message);});
    calls.add(pending);pending.finally(()=>calls.delete(pending));
  }
  window.FervorSewouts={capture,flush:()=>Promise.all(calls)};
  const dialog=document.createElement('dialog');dialog.className='fv-record-panel';dialog.setAttribute('aria-label','Stitched sample log');
  dialog.innerHTML='<form method="dialog"><h2>Stitched sample log</h2><button aria-label="Close">×</button></form><label>Exported file<select name="file"></select></label><p data-export></p><form data-entry><label>Fabric<input name="fabric" required maxlength="120" placeholder="e.g. cotton twill"></label><label>Stabilizer<input name="stabilizer" maxlength="160"></label><label>Physical result<select name="outcome"><option>Worked</option><option>Needs adjustment</option><option>Failed</option></select></label><label>Actual minutes<input name="minutes" type="number" min="0" max="100000" step="any"></label><label>Notes<textarea name="notes" maxlength="3000"></textarea></label><button type="submit">Save result</button> <button data-find type="button">Find tests on this fabric</button></form><p role="status"></p><section data-results></section>';
  document.body.append(dialog);
  const find=s=>dialog.querySelector(s),select=find('[name=file]'),entry=find('[data-entry]'),status=find('[role=status]'),results=find('[data-results]');
  let records=[];
  const selected=()=>records.find(r=>r.id===select.value);
  select.onchange=()=>{const r=selected();find('[data-export]').textContent=r?[r.machine,r.hoop,r.stitches.toLocaleString()+' stitches',r.estimated_seconds==null?'':'Estimate '+(r.estimated_seconds/60).toFixed(1)+' min','File '+r.sha256.slice(0,12)].filter(Boolean).join(' · '):'Export a machine file to log its physical sample.';};
  async function open(){
    dialog.showModal();status.textContent='Loading exports…';results.replaceChildren();entry.reset();select.replaceChildren();records=[];entry.querySelector('[type=submit]').disabled=true;
    try{await Promise.all(calls);const id=window.FervorWorkspace.currentFileId();
      if(id)records=(await api('list',{project:id})).exports;
      for(const r of records)select.add(new Option(r.name+' · '+new Date(r.created).toLocaleString(),r.id));
      select.onchange();entry.querySelector('[type=submit]').disabled=!records.length;status.textContent=errors.get(id)||'';
    }catch(error){status.textContent=error.message;}
  }
  async function search(){
    const fabric=entry.elements.fabric.value.trim();if(!fabric){entry.elements.fabric.reportValidity();return;}
    const machine=selected()?.machine||document.getElementById('stitch-machine').value;
    const {results:rows}=await api('search',{machine,fabric});
    results.replaceChildren();
    for(const r of rows){const details=document.createElement('details'),title=document.createElement('summary'),body=document.createElement('p');title.textContent=r.outcome+' · '+r.name+' · '+new Date(r.created).toLocaleDateString();
      const settings=JSON.parse(r.settings);body.textContent=[r.machine,r.hoop,r.fabric,r.stabilizer,r.actual_minutes==null?'':r.actual_minutes+' min actual',r.estimated_seconds==null?'':(r.estimated_seconds/60).toFixed(1)+' min estimated',r.notes,r.author,...Object.entries(settings).filter(([,v])=>['number','string'].includes(typeof v)).map(([k,v])=>k+' '+v)].filter(Boolean).join(' · ');details.append(title,body);results.append(details);}
    if(!rows.length)results.textContent='No recorded physical tests for this machine and fabric.';
  }
  find('[data-find]').onclick=()=>search().catch(e=>status.textContent=e.message);
  entry.onsubmit=async e=>{e.preventDefault();const button=entry.querySelector('[type=submit]');button.disabled=true;
    try{const f=entry.elements;await api('log',{export_id:select.value,outcome:f.outcome.value,fabric:f.fabric.value,stabilizer:f.stabilizer.value,actual_minutes:f.minutes.value===''?null:Number(f.minutes.value),notes:f.notes.value,author:window.FervorProjectFiles.localAuthor().name});
      status.textContent='Physical result saved.';await search();}
    catch(error){status.textContent=error.message;}finally{button.disabled=!selected();}};
  document.getElementById('fv-sewout-log').onclick=open;
})();
