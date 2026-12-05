/* One explicitly started, receive-only narration session at a time. */
(() => {
'use strict';
function isBritish(voice){
 return voice.lang.replace('_','-').toLowerCase()==='en-gb';
}
function isBritishFemale(voice){
 // The browser voice object exposes a name and locale but has no gender field.
 return isBritish(voice)&&/\b(?:female|serena|kate|stephanie|martha|shelley|sonia|libby|hazel|maisie|emma|flo|sandy|grandma)\b/i.test(voice.name);
}
function preferredVoice(voices){
 const natural=voice=>/\b(?:premium|natural|enhanced|neural)\b/i.test(voice.name);
 const female=voices.filter(isBritishFemale);
 return female.find(natural)||female[0]||voices.filter(isBritish).find(natural)||voices.find(isBritish);
}
function init(){
 window.speechSynthesis?.getVoices();
 let active=null;
 function stop(controls,resumeRadio=true){
  if(!active||controls&&controls!==active.controls)return;
  const previous=active;active=null;
  previous.abort.abort();clearTimeout(previous.timer);previous.peer?.close();
  if(previous.audio){previous.audio.pause();previous.audio.srcObject=null;}
  if(previous.native){const message={action:'speech-stop',id:previous.id};window.webkit.messageHandlers.fervorDesktop.postMessage(JSON.stringify(window.FervorProfiles?.nativeMessage(message)||message));window.removeEventListener('fervor:native-speech',previous.nativeListener);}
  if(previous.system)window.speechSynthesis?.cancel();
  previous.controls.setActive(false);previous.controls.setStatus('');
  if(resumeRadio)window.FervorRadio?.setNarrating(false);
 }
 function fail(task,message){
  if(task!==active)return;
  stop();task.controls.setStatus(message);
 }
 function readLocally(task,text){
  if(task!==active||task.native||task.system)return;
  clearTimeout(task.timer);task.peer?.close();task.peer=null;
  if(task.audio){task.audio.pause();task.audio.srcObject=null;}
  if(window.webkit?.messageHandlers?.fervorDesktop){
   task.native=true;task.id='voice-'+Date.now()+'-'+Math.random().toString(36).slice(2);
   task.controls.setStatus(task.aiReady?'AI audio unavailable · British female Mac voice':'British female Mac voice · connect AI in Voice settings');
   task.nativeListener=event=>{if(task===active&&event.detail?.id===task.id){if(event.detail.state==='unavailable')fail(task,'Install a British female voice in macOS voice settings, or connect AI narration.');else if(event.detail.state==='error')fail(task,'The Mac voice could not play.');else if(event.detail.state==='ended')stop();}};
   window.addEventListener('fervor:native-speech',task.nativeListener);
   const message={action:'speak',id:task.id,text};window.webkit.messageHandlers.fervorDesktop.postMessage(JSON.stringify(window.FervorProfiles?.nativeMessage(message)||message));return;
  }
  if(!window.speechSynthesis||!window.SpeechSynthesisUtterance){
   fail(task,'Narration is unavailable in this browser.');return;
  }
  const speech=new SpeechSynthesisUtterance(text);
  const voice=preferredVoice(speechSynthesis.getVoices());
  if(!voice){fail(task,'British narration is unavailable. Go online or install an English (UK) device voice.');return;}
  speech.lang='en-GB';if(voice)speech.voice=voice;
  speech.rate=.98;
  task.system=true;
  task.controls.setStatus((task.aiReady?'AI unavailable · ':'')+(voice?'Device voice · '+voice.name:'Device voice'));
  speech.onend=()=>{if(task===active)stop();};
  speech.onerror=()=>fail(task,'The device voice could not play.');
  try{speechSynthesis.speak(speech);}
  catch(_){fail(task,'The device voice could not play.');}
 }
{{FV:file:studio/home/artwork-voice.js}}
 async function toggle(controls,description){
  if(active?.controls===controls){stop();return;}
  stop(undefined,false);
  const task={controls,abort:new AbortController()};active=task;
  const local=location.protocol==='http:'&&['127.0.0.1','localhost'].includes(location.hostname);
  if(!local&&!window.webkit?.messageHandlers?.fervorDesktop)prepareArtworkVoice(task);
  window.FervorRadio?.setNarrating(true);
  controls.setActive(true);controls.setStatus('');
  let text;
  try{
   const value=description();
   if(typeof value!=='string')controls.setStatus('Loading the museum description…');
   text=(typeof value==='string'?value:await value).trim();
  }catch(_){fail(task,'The museum description could not load. Try Listen again.');return;}
  if(task!==active)return;
  if(!text){fail(task,'This work has no museum description to read.');return;}
  if(!local||!window.RTCPeerConnection){readWithArtworkVoice(task,text);return;}
  controls.setStatus('Connecting to AI narration…');
  try{
   const health=await fetch('/api/health',{signal:task.abort.signal}).then(response=>response.json());
   if(!health.ai_ready)throw Error('AI server unavailable');
   if(task!==active)return;
   task.aiReady=true;
   const peer=task.peer=new RTCPeerConnection(),audio=task.audio=new Audio();
   audio.autoplay=true;
   peer.addTransceiver('audio',{direction:'recvonly'});
   const channel=peer.createDataChannel('oai-events');
   const fallback=()=>{if(task===active&&!task.system)readLocally(task,text);};
   peer.ontrack=event=>{if(task===active&&!task.system){audio.srcObject=event.streams[0]||new MediaStream([event.track]);audio.play().catch(fallback);}};
   audio.onplaying=()=>{if(task===active&&!task.system)controls.setStatus('AI narration · British English');};
   task.timer=setTimeout(fallback,14000);
   peer.onconnectionstatechange=()=>{if(peer.connectionState==='failed')fallback();};
   channel.onopen=()=>{
    if(task!==active||task.system)return;
    channel.send(JSON.stringify({type:'response.create',response:{
     input:[{type:'message',role:'user',content:[{type:'input_text',text}]}],
     output_modalities:['audio'],max_output_tokens:'inf'
    }}));
   };
   channel.onmessage=event=>{
    if(task!==active||task.system)return;
    let message;try{message=JSON.parse(event.data);}catch(_){return;}
    if(message.type==='output_audio_buffer.started'){clearTimeout(task.timer);}
    if(message.type==='output_audio_buffer.stopped'){
     clearTimeout(task.timer);
     // The browser can still have audio queued after the server buffer drains.
     task.timer=setTimeout(()=>{if(task===active&&!task.system)stop();},300);
    }
    if(message.type==='error'||message.type==='response.done'&&message.response?.status==='failed')fallback();
   };
   const offer=await peer.createOffer();await peer.setLocalDescription(offer);
   const response=await fetch('/api/art-narration',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({sdp:offer.sdp}),signal:task.abort.signal});
   if(!response.ok)throw Error('AI narration unavailable');
   const answer=await response.json();
   if(task===active&&!task.system)await peer.setRemoteDescription({type:'answer',sdp:answer.sdp});
  }catch(_){if(task===active&&!task.system)readLocally(task,text);}
 }
 return {toggle,stop};
}
let settingsDialog;
function settings(){
 if(!settingsDialog){
  settingsDialog=document.createElement('dialog');settingsDialog.className='fv-voice-settings';
  settingsDialog.setAttribute('aria-labelledby','fv-voice-title');
  settingsDialog.innerHTML=`<form><div class="fv-voice-heading"><h2 id="fv-voice-title">Connection settings</h2><button type="button" data-close aria-label="Close connection settings">×</button></div>
   <p>Connect for design conversations, stitch-out reviews, mockups and narration.</p>
   <p>Design chat sends the conversation and a brief design summary when you press Send. API usage is billed separately from ChatGPT.</p>
   <label for="fv-voice-api-key">OpenAI API key</label><input id="fv-voice-api-key" type="password" autocomplete="off" spellcheck="false" placeholder="sk-…">
   <label class="fv-voice-remember"><input type="checkbox" id="fv-voice-remember"> Remember securely in this Mac’s Keychain</label>
   <p role="status" id="fv-voice-settings-status"></p><div class="fv-voice-buttons"><button type="submit">Connect</button><button type="button" data-disconnect>Disconnect</button><button type="button" data-close>Done</button></div></form>`;
  document.body.append(settingsDialog);
  const key=settingsDialog.querySelector('#fv-voice-api-key'),remember=settingsDialog.querySelector('#fv-voice-remember'),status=settingsDialog.querySelector('[role="status"]');
  const close=()=>{key.value='';settingsDialog.close();};
  settingsDialog.querySelectorAll('[data-close]').forEach(button=>button.onclick=close);
  settingsDialog.addEventListener('close',()=>{key.value='';});
  async function save(data){
   const buttons=[...settingsDialog.querySelectorAll('button')];buttons.forEach(b=>b.disabled=true);status.textContent='Saving…';
   try{const response=await fetch('/api/ai-settings',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});const result=await response.json();if(!response.ok)throw Error(result.error||'Connection could not be saved.');window.dispatchEvent(new Event('fervor:connection'));key.value='';status.textContent=result.ai_ready?'Connected. Return to your workspace.':'Disconnected. Local tools are available.';}
   catch(error){status.textContent=error.message;}
   finally{buttons.forEach(b=>b.disabled=false);}
  }
  settingsDialog.querySelector('form').onsubmit=event=>{event.preventDefault();save({api_key:key.value,remember:remember.checked});};
  settingsDialog.querySelector('[data-disconnect]').onclick=()=>save({disconnect:true});
 }
 if(settingsDialog.open)return;
 settingsDialog.showModal();
 fetch('/api/ai-settings').then(response=>{if(!response.ok)throw Error('Open FERVOR through its local Mac launcher to configure AI.');return response.json();}).then(result=>{
  settingsDialog.querySelector('[role="status"]').textContent=result.ai_ready?'AI connected.':'AI is not connected. Device voice is available.';
  settingsDialog.querySelector('#fv-voice-remember').disabled=!result.can_remember;
 }).catch(error=>{settingsDialog.querySelector('[role="status"]').textContent=error.message;});
}
document.addEventListener('click',event=>{if(event.target.closest?.('[data-art-ai-settings]'))settings();});
window.FervorArtNarration={init,settings};
})();
