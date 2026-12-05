function mountAccount(){
 const choices=dialog.querySelector('[data-profile-choices]');
 dialog.querySelector('#fv-profiles-title').textContent='Account & sync';
 dialog.querySelector('[data-profile-close]').setAttribute('aria-label','Close Account & sync');
 choices.innerHTML=`
 <section class="fv-account-section"><h3>Google account</h3><p data-email></p>
 <div><button type="button" data-switch>Switch account</button><button type="button" data-signout>Sign out</button></div></section>
 <section class="fv-account-section"><h3>Cloud sync</h3><p data-connection></p><p data-count></p><p data-last></p>
 <ul data-queue hidden></ul><p>After you first save or export a Mold or Stitch project, later edits sync automatically.</p>
 <button type="button" data-retry>Retry sync</button></section>
 <section class="fv-account-section"><h3>My projects</h3><div><button type="button" data-bay="all">Open Bay</button>
 <button type="button" data-bay="saved">Saved to Drive</button><button type="button" data-bay="waiting">Waiting to upload</button>
 <button type="button" data-bay="device">Only on this device</button></div></section>
 <section class="fv-account-section"><h3>Privacy & data</h3><p data-export-detail></p>
 <div><button type="button" data-export>Export my projects</button><a href="https://myaccount.google.com/connections" target="_blank" rel="noopener noreferrer">Manage Drive access ↗</a></div></section>`;
 const el=s=>choices.querySelector(s), cloud=window.FervorDriveSync;
 el('[data-email]').textContent=hosted.email;
 let checking=false, listError='', checked=false, loading=null;
 function paint(){
  const online=navigator.onLine, connected=cloud?.connected;
  el('[data-connection]').textContent=!online?'Offline · changes stay on this device':!connected?'Google Drive needs to be connected':listError?'Drive could not refresh · '+listError:checking?'Checking Google Drive…':'Google Drive connected';
  const stats=cloud?.accountStatus();
  el('[data-count]').textContent=stats ? stats.saved+' saved to Drive · '+stats.waiting.length+' waiting to upload'+(online&&connected&&checked&&!listError?'':' · known on this device') : '';
  el('[data-last]').textContent=stats?.lastSync?'Last successful upload on this device · '+new Date(stats.lastSync).toLocaleString():'No upload time recorded on this device yet.';
  const list=el('[data-queue]');list.replaceChildren();
  for(const item of stats?.waiting||[]){const li=document.createElement('li');li.textContent=item.name+' · '+item.message;list.append(li);}
  list.hidden=!list.childElementCount;
  const retry=el('[data-retry]');retry.textContent=connected?'Retry sync':'Reconnect Google Drive';
  retry.hidden=!!connected&&!stats?.waiting.length&&!listError;retry.disabled=!online||!cloud||checking;
  el('[data-export-detail]').textContent=online&&connected?'Download the saved .fer projects from this device and Google Drive together.':'Export saved .fer projects on this device. Reconnect to include Drive projects.';
 }
 async function refresh(){
  paint();
  if(!cloud?.connected||!navigator.onLine)return;
  if(loading)return loading;
  checking=true;paint();
  loading=cloud.list().then(()=>{checked=true;listError='';},e=>{listError=e.message;}).finally(()=>{checking=false;loading=null;paint();});
  return loading;
 }
 function onChange(){if(dialog.open)paint();}
 for(const ev of ['fervor:drive-state','fervor:drive-files','storage','offline'])window.addEventListener(ev,onChange);
 for(const ev of ['online','fervor:drive-connected'])window.addEventListener(ev,()=>{if(dialog.open)void refresh();});
 dialog.addEventListener('fv-account-open',refresh);
 el('[data-signout]').onclick=()=>switchTo('guest');
 el('[data-switch]').onclick=()=>switchTo('guest',{chooseAccount:true});
 el('[data-retry]').onclick=async()=>{try{message('');await cloud.authorize();cloud.resume();await refresh();}catch(e){message(e.message);paint();}};
 for(const link of choices.querySelectorAll('[data-bay]'))link.onclick=async()=>{
  try{await FervorSuite.open('bay');window.FervorMVPLibrary.showStorage(link.dataset.bay);close();}
  catch(e){message(e.message);}
 };
 el('[data-export]').onclick=async()=>{
  const button=el('[data-export]');button.disabled=true;
  try{message('Preparing your project files…');if(!cloud)throw Error('Project export is unavailable.');await window.FervorDriveSync.flush(window.FervorApp.active());const n=await cloud.exportProjects();message('Download started for '+n+' project '+(n===1?'file.':'files.'));}
  catch(e){message(e.message);}finally{button.disabled=false;}
 };
 paint();
}
