// Only attached to the production web edition when its service is configured.
(() => {
  'use strict';
  if (location.origin !== 'https://app.usefervor.com') return;
  const origin = "__FERVOR_CHAT_ORIGIN__";
  let session = '';
  try { session = sessionStorage.getItem('fervor-online-chat') || ''; } catch {}
  function remember(value) {
    session = value;
    try {
      if (value) sessionStorage.setItem('fervor-online-chat', value);
      else sessionStorage.removeItem('fervor-online-chat');
    } catch {}
    window.dispatchEvent(new Event('fervor:connection'));
  }
  async function request(path, init = {}) {
    if (!session) throw Error('Choose Use online AI in Design Chat first.');
    if (!['/api/chat-status','/api/design-chat'].includes(path)) throw Error('Unsupported chat request.');
    return fetch(origin + path, {...init, credentials:'omit', redirect:'error', referrerPolicy:'no-referrer',
      cache:'no-store', headers:{...(init.method==='POST'?{'Content-Type':'application/json'}:{}), 'X-Fervor-Chat-ID':session}});
  }
  function configure() {
    const dlg = document.createElement('dialog');
    dlg.className='fv-app-dialog';
    dlg.innerHTML='<header><h2>Online design chat</h2><button type="button" aria-label="Close">×</button></header><p>Online AI sends your conversation, selected design details and any attached references to OpenAI through FERVOR. Other visitors cannot see your chat. You can return to on-device editing at any time.</p><footer><button type="button" data-local>Use on-device editing</button><button type="button" data-online>Use online AI</button></footer>';
    document.body.append(dlg);
    dlg.querySelector('[aria-label="Close"]').onclick=()=>dlg.close();
    dlg.querySelector('[data-local]').onclick=()=>{remember('');dlg.close();};
    dlg.querySelector('[data-online]').onclick=()=>{remember(session || crypto.randomUUID());dlg.close();};
    dlg.addEventListener('close',()=>dlg.remove(),{once:true});
    dlg.showModal();
  }
  window.FervorPublicChat=Object.freeze({request,configure,get active(){return !!session;}});
})();
