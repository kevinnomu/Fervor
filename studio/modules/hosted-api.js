// Only attached to the production web edition when its service is configured.
(() => {
  'use strict';
  // Independent installations can supply their own compatible service in this file.
  const servers = {
    'https://app.usefervor.com': 'https://fervor-design-chat.onrender.com'
  };
  const origin = servers[location.origin];
  if (!origin) return;
  let onlineEnabled = false;
  try { onlineEnabled = Boolean(sessionStorage.getItem('fervor-online-chat')); } catch {}
  function remember(value) {
    onlineEnabled = value;
    try {
      if (value) sessionStorage.setItem('fervor-online-chat', 'yes');
      else sessionStorage.removeItem('fervor-online-chat');
    } catch {}
    window.dispatchEvent(new Event('fervor:connection'));
  }
  function signedIn() {
    return Boolean(window.FervorHostedSession?.id && window.FervorHostedSession.requestCloud);
  }
  async function request(path, init = {}) {
    if (!signedIn()) throw Error('Sign in to FERVOR to use online Design Chat.');
    if (!onlineEnabled) throw Error('Choose Use online AI in Design Chat first.');
    if (path === '/api/design-chat') return window.FervorHostedSession.requestCloud(path, init);
    if (path !== '/api/chat-status') throw Error('Unsupported chat request.');
    return fetch(origin + path, {signal:init.signal, credentials:'omit', redirect:'error',
      referrerPolicy:'no-referrer', cache:'no-store'});
  }
  async function report(workspace, reason, automatic) {
    const response=await fetch(origin+'/api/chat-report',{method:'POST',credentials:'omit',
      redirect:'error',referrerPolicy:'no-referrer',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({workspace,reason,automatic})});
    if(!response.ok)throw Error('Report unavailable');
  }
  function openChat() {
    if (!signedIn() || onlineEnabled) return;
    try { if (sessionStorage.getItem('fervor-chat-local') === 'yes') return; } catch {}
    remember(true);
  }
  function configure() {
    if (document.getElementById('fv-design-connection')?.open) return;
    const dlg = document.createElement('dialog');
    dlg.id='fv-design-connection';
    dlg.setAttribute('aria-labelledby','fv-design-connection-heading');
    dlg.className='fv-app-dialog';
    dlg.innerHTML='<header><h2 id="fv-design-connection-heading">Online design chat</h2><button type="button" aria-label="Close">×</button></header><p>Online AI sends your conversation, a snapshot of the current design view, selected design details and any attached references to OpenAI through FERVOR. Other visitors cannot see your chat. You can return to on-device editing at any time.</p><footer><button type="button" data-local>Use on-device editing</button><button type="button" data-online>Use online AI</button></footer>';
    const online=dlg.querySelector('[data-online]');
    if (!signedIn()) online.textContent='Sign in to FERVOR';
    else if (onlineEnabled) online.textContent=window.FervorConnection.state==='online'?'Retry connection':'Keep online AI';
    document.body.append(dlg);
    dlg.querySelector('[aria-label="Close"]').onclick=()=>dlg.close();
    dlg.querySelector('[data-local]').onclick=()=>{try { sessionStorage.setItem('fervor-chat-local','yes'); } catch {} remember(false);dlg.close();};
    online.onclick=()=>{
      if (!signedIn()) { window.open('/?entry=signin', '_blank', 'noopener'); dlg.close(); return; }
      try { sessionStorage.removeItem('fervor-chat-local'); } catch {} remember(true);dlg.close();};
    dlg.addEventListener('close',()=>dlg.remove(),{once:true});
    dlg.showModal();
  }
  window.FervorPublicChat=Object.freeze({openChat,request,configure,report,get enabled(){return signedIn() && onlineEnabled;}, get active(){return signedIn() && onlineEnabled && window.FervorConnection?.state === 'connected';}});
})();
