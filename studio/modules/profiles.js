/* Profile selection changes the complete application context, never live storage handles. */
(()=>{'use strict';
const profiles=window.FervorProfiles;
if(!profiles||profiles.error||profiles.identity.transient)return;
const mvp=window.FervorMVP?.enabled===true,identity=profiles.identity,labels={beta:'Beta',release:mvp?'Local':'Release',guest:'Guest'},available=mvp?['release','guest']:['beta','release','guest'];
const hosted=window.FervorHostedSession;
if(hosted?.id)labels.release='Account';
const native=()=>!mvp&&!!window.webkit?.messageHandlers?.fervorDesktop;
let dialog,returnFocus=null,busy=false,discarding=false;
const buttons=[];
function message(text){if(dialog)dialog.querySelector('[data-profile-status]').textContent=text;}
function setBusy(value){busy=value;if(!dialog)return;for(const button of dialog.querySelectorAll('button'))button.disabled=value||button.dataset.profileDisabled==='true';dialog.setAttribute('aria-busy',String(value));}
async function prepare(){
 const field=document.activeElement;
 if(field?.matches('input:not([type=file]):not([type=password]),textarea,select'))field.dispatchEvent(new Event('change',{bubbles:true}));
 await window.FervorMold?.cancelNewProject?.({focus:false});
 await window.FervorPersistence?.flushAll?.();
 // The legacy adapter reports this cache failure without rejecting. A profile
 // departure must retain the current view when the final draft cannot be kept.
 await window.FervorMold?.flushDraft?.();
 await window.FervorDocument?.flushLinked?.();
}
profiles.configureLifecycle(prepare);
function destination(kind){const url=new URL(location.href);url.searchParams.set('profile',kind);url.hash='';return url.href;}
function close(){if(busy||!dialog?.open)return;dialog.close();discarding=false;if(returnFocus?.isConnected)returnFocus.focus({preventScroll:true});}
function paintDiscard(value){discarding=value;dialog.querySelector('[data-profile-choices]').hidden=value;dialog.querySelector('[data-profile-discard]').hidden=!value;message('');if(value)dialog.querySelector('[data-keep-guest]').focus();}
async function switchTo(kind,{discard=false,chooseAccount=false}={}){
 if(busy||!available.includes(kind))return false;
 if(kind===identity.kind)return false;
 if(kind==='guest'&&identity.kind!=='release'){message('Open Release to start a Guest session.');return false;}
 if(identity.kind==='guest'&&!discard){paintDiscard(true);return false;}
 setBusy(true);message(identity.kind==='guest'?'Ending Guest session…':'Saving current projects…');
 try{
  // Give immediate feedback before a large project serialization.
  await new Promise(resolve=>requestAnimationFrame(()=>setTimeout(resolve,0)));
  if(identity.kind!=='guest')await profiles.prepare();
  if(hosted){if(hosted.id)await window.FervorDriveSync?.flush(window.FervorApp.active());await hosted.signOut({chooseAccount});return true;}
  if(native()){
   const action=identity.kind==='guest'?'guest-close':kind==='guest'?'guest-open':'launch-'+kind;
   const result=await profiles.nativeRequest(action,action==='guest-close'?{confirmed:true}:{});
   if(result===null||result===false||result?.cancelled){message('No profile changed. Your current work is still open.');return false;}
   message(identity.kind==='guest'?'Closing this Guest session…':kind==='guest'?'Guest opened in a separate temporary window.':labels[kind]+' opened in a separate window.');
   return true;
  }
  if(identity.native)throw Error('Use the Fervor desktop application to open a different native profile.');
  if(identity.kind==='guest')location.replace(destination(kind));else location.assign(destination(kind));return true;
 }catch(error){message(error?.message||String(error));return false;}
 finally{setBusy(false);}
}
async function backup(){
 if(busy)return;setBusy(true);message('Preparing a backup of this '+labels[identity.kind]+' session…');
 try{
  const value=await window.FervorBackup.create();
  window.FervorFiles.download(new Blob([JSON.stringify(value)],{type:'application/json'}),'FERVOR-'+(mvp?'MVP-':'')+labels[identity.kind]+'-backup.json');
  message('Backup download started. Keep the downloaded file before ending Guest.');
 }catch(error){message(error?.message||String(error));}
 finally{setBusy(false);}
}
function signInLink(label){
 const link=document.createElement('a');
 link.href='https://app.usefervor.com/?entry=signin';
 link.target='_blank';link.rel='noopener noreferrer';link.className='fv-profile-signin';
 link.textContent=label;link.title='Open FERVOR sign-in in a new tab';
 return link;
}
{{FV:file:studio/account/account-panel.js}}function mount(){
 if(dialog)return;
 dialog=document.createElement('dialog');dialog.id='fv-profiles';dialog.className='fv-profiles fv-app-dialog';dialog.setAttribute('aria-labelledby','fv-profiles-title');
 dialog.innerHTML='<header><div><small>FERVOR'+(mvp?' MVP':'')+' · '+labels[identity.kind]+'</small><h2 id="fv-profiles-title">'+(mvp?'Library':'Profiles')+'</h2></div><button type="button" data-profile-close aria-label="Close '+(mvp?'library options':'profiles')+'">×</button></header><div data-profile-choices><p class="fv-profiles-intro">'+(mvp?'Keep your projects in the Local library, or use an empty temporary Guest session.':'Projects, settings and connections belong to the profile you open.')+'</p><div class="fv-profile-list"></div><p class="fv-profile-footnote"></p></div><section data-profile-discard hidden><h3>End this Guest session?</h3><p>Guest projects and settings will be discarded. Files you explicitly exported will remain.</p><div class="fv-profile-discard-actions"><button type="button" data-guest-backup>Export session backup…</button><button type="button" data-keep-guest>Keep working</button><button type="button" data-end-guest>End Guest</button></div></section><output data-profile-status role="status" aria-live="polite"></output>';
 const descriptions={beta:'Your existing personal library. Projects and preferences stay here between sessions.',release:'A separate persistent library, with its own projects, preferences and saved connection.',guest:'Temporary projects and settings. Export your work before ending the session.'};
 if(mvp)descriptions.release='Your MVP projects and settings stay in this browser between sessions. This library is separate from full Fervor.';
 for(const kind of hosted?[identity.kind]:available){
  const row=document.createElement('section');row.className='fv-profile-row';row.dataset.profileKind=kind;
  const heading=document.createElement('h3');heading.textContent=labels[kind];if(kind===identity.kind){const current=document.createElement('span');current.textContent='Current';heading.append(current);row.setAttribute('aria-current','true');}
  const description=document.createElement('p');description.textContent=descriptions[kind];
  const action=document.createElement('button');action.type='button';action.dataset.profileTarget=kind;
  action.textContent=kind===identity.kind?(mvp?'Current':'Current profile'):kind==='guest'?'Start Guest':'Open '+labels[kind];
  if(kind===identity.kind||kind==='guest'&&identity.kind!=='release'||identity.kind==='guest'){action.disabled=true;action.dataset.profileDisabled='true';}
  action.onclick=()=>switchTo(kind);row.append(heading,description,action);dialog.querySelector('.fv-profile-list').append(row);
 }
 dialog.querySelector('.fv-profile-footnote').textContent=identity.kind==='beta'?'Open Release to start an isolated Guest session.':identity.kind==='guest'?'Guest data lasts for this session only.':mvp?'Guest starts empty and cannot read your Local library.':'Guest starts empty and cannot read the Beta or Release library.';
 if(hosted){
  dialog.querySelector('.fv-profiles-intro').textContent=hosted.id?'Signed in as '+hosted.email:'You are using a temporary Guest session.';
  dialog.querySelector('.fv-profile-footnote').textContent=hosted.id?'Connect Google Drive in Bay to sync changes after a project’s first save or export.':'Export your projects before leaving Guest.';
  if(hosted.id)mountAccount();
 }
 if(!hosted?.id){
  const intro=dialog.querySelector('.fv-profiles-intro');
  intro.textContent='Sign-in opens in a new tab. Your current project stays open here.';
  intro.after(signInLink('Sign in to FERVOR'));
 }
 if(identity.kind==='guest'){
  const end=document.createElement('button');end.type='button';end.className='fv-profile-end';end.textContent='End Guest session…';end.onclick=()=>paintDiscard(true);dialog.querySelector('[data-profile-choices]').append(end);
 }
 dialog.querySelector('[data-profile-close]').onclick=close;
 dialog.querySelector('[data-keep-guest]').onclick=()=>paintDiscard(false);
 dialog.querySelector('[data-end-guest]').onclick=()=>switchTo('release',{discard:true});
 dialog.querySelector('[data-guest-backup]').onclick=backup;
 dialog.addEventListener('cancel',event=>{if(busy){event.preventDefault();return;}if(discarding){event.preventDefault();paintDiscard(false);}});
 dialog.addEventListener('close',()=>{discarding=false;if(returnFocus?.isConnected)returnFocus.focus({preventScroll:true});});
 document.body.append(dialog);
}
function show(trigger){mount();if(dialog.open)return;returnFocus=trigger||document.activeElement;paintDiscard(false);message('');dialog.showModal();if(hosted?.id)dialog.dispatchEvent(new Event('fv-account-open'));dialog.querySelector('[data-profile-close]').focus();}
function makeButton(){const b=document.createElement('button');b.type='button';b.className='fv-profile-button';b.dataset.profile=identity.kind;b.textContent=labels[identity.kind]+(identity.kind==='guest'?' · temporary':'');b.setAttribute('aria-label',hosted?.id?'Account & sync':(mvp?'Library':'Profiles')+' · current '+labels[identity.kind]);b.setAttribute('aria-haspopup','dialog');b.onclick=()=>show(b);buttons.push(b);return b;}
const home=document.querySelector('.fv-home-header');if(home){const wrap=document.createElement('div');wrap.className='fv-home-profile';wrap.append(makeButton());if(!hosted?.id)wrap.append(signInLink('Sign in'));home.append(wrap);}
for(const shell of document.querySelectorAll('.fv83-top')){
 const brand=shell.querySelector('.fv85-brand');if(brand)brand.append(makeButton());
 const menu=shell.querySelector('[data-account-menu]') || shell.querySelector('.fv83-menu-actions');if(menu){const b=document.createElement('button');b.type='button';b.textContent=hosted?.id?'Account & sync…':(mvp?'Library':'Profiles')+' · '+labels[identity.kind]+'…';b.onclick=()=>{shell.querySelector('.fv83-more').open=false;show(b);};menu.append(b);}
}
window.FervorProfileUI=Object.freeze({show,close,switchTo,prepare,backup});
})();
