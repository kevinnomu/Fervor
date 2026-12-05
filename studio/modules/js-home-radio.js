/* One opt-in BBC player shared by the home page and workspaces. */
(() => {
'use strict';

const liveStream = 'https://stream.live.vc.bbcmedia.co.uk/bbc_world_service';
const liveHls = 'https://a.files.bbci.co.uk/media/live/manifesto/audio/simulcast/hls/nonuk/sbr_low/ak/bbc_world_service.m3u8';
const bbcPages = {
 live: 'https://www.bbc.com/audio/play/live/bbc_world_service',
 bulletin: 'https://www.bbc.com/audio/brand/p002vsmz',
};
// The BBC News programme publishes this subscription URL in podcast directories.
const fromLauncher = !window.FervorMVP?.enabled && (window.FervorProfiles ? !!window.FervorProfiles.identity.native || !!document.querySelector('meta[name="fervor-project-sharing"]') : ['http:', 'https:'].includes(location.protocol) && (['127.0.0.1', 'localhost'].includes(location.hostname) || !!document.querySelector('meta[name="fervor-project-sharing"]')));
const root = document.getElementById('fv-radio');
root.querySelector('.fv-radio-actions').insertAdjacentHTML('beforeend','<button type="button" data-radio-disclosure aria-label="Radio details" aria-expanded="false"><svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="m3 6 5 5 5-5" stroke="currentColor" stroke-width="1.6"/></svg></button>');
const views=[root];
const switches=[];
const radioIcon='<svg class="fv-radio-glyph" viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M4 9h16v10H4zM5 9l13-5M13 13h4m-4 3h4"/><circle cx="8" cy="14" r="2"/></svg>';
const homeStation=root.querySelector('.fv-radio-station');
homeStation.insertAdjacentHTML('afterbegin',radioIcon);
let openPanel=null;
function fitPanel(){
 if(!openPanel)return;
 const {panel}=openPanel;
 panel.style.removeProperty('--fv-radio-shift');
 const {left,right}=panel.getBoundingClientRect();
 const edge=12,limit=document.documentElement.clientWidth-edge;
 const shift=openPanel.wrap.classList.contains('fv-home-mobile-radio')?(document.documentElement.clientWidth-left-right)/2:Math.max(edge-left,Math.min(0,limit-right));
 if(shift)panel.style.setProperty('--fv-radio-shift',shift+'px');
}
function closePanel(focus=false){
 if(!openPanel)return;
 const {button,panel}=openPanel;
 openPanel=null;panel.hidden=true;button.setAttribute('aria-expanded','false');
 if(focus&&button.getClientRects().length)button.focus({preventScroll:true});
}
const fabricationHost=document.createElement('div');fabricationHost.id='fv84-fabrication-radio-host';fabricationHost.hidden=true;document.body.append(fabricationHost);
for(const [index,header] of [...document.querySelectorAll(
 '#fervor-home .fv-home-header, #fv84-fabrication-radio-host, #fervor-bay .bay-header-actions, #stitch-lab .sl-top-right, #fervor-vector .fvv-header-actions, #fervor-compose .fvc-header-actions, #fervor-radar .fvr-head-actions, #fv-arcade .fv-arcade-head, #fv-mold .md-actions, #fv-art-viewer .fv-view-artwork-tools, #fv-art-puzzle .fv-art-puzzle-tools'
)].entries()){
 const wrap=document.createElement('div');wrap.className='fv-radio-switch';
 const button=document.createElement('button');button.type='button';button.className='fv-radio-icon';
 button.innerHTML=radioIcon;button.title='BBC radio';button.setAttribute('aria-label','BBC radio');
 if(header===root.parentElement){
  wrap.classList.add('fv-home-mobile-radio');
  button.append(document.createTextNode('BBC Radio'));
  button.setAttribute('aria-label','BBC World Service radio');
 }
 button.setAttribute('aria-expanded','false');
 const panel=root.cloneNode(true);panel.id='fv-radio-panel-'+index;panel.className='fv-radio-panel';panel.hidden=true;
 button.setAttribute('aria-controls',panel.id);
 wrap.append(button,panel);header.append(wrap);views.push(panel);switches.push(button);
 button.addEventListener('click',()=>{
  const wasOpen=openPanel?.button===button;
  closePanel();
  if(wasOpen)return;
  openPanel={button,panel,wrap};panel.hidden=false;button.setAttribute('aria-expanded','true');
  fitPanel();
  (panel.querySelector('[data-radio-mode][aria-pressed="true"]')??panel.querySelector('[data-radio-mode]')).focus({preventScroll:true});
 });
}
window.addEventListener('resize',()=>{if(openPanel&&!openPanel.button.getClientRects().length)closePanel();else fitPanel();});
document.addEventListener('pointerdown',event=>{if(openPanel&&!openPanel.wrap.contains(event.target))closePanel();},true);
document.addEventListener('focusin',event=>{if(openPanel&&!openPanel.wrap.contains(event.target))closePanel();});
// Give the popover first access to Escape before editor shortcuts run.
window.addEventListener('keydown',event=>{
 if(event.key==='Escape'&&openPanel){event.preventDefault();event.stopImmediatePropagation();closePanel(true);}
},true);
new MutationObserver(()=>{if(openPanel&&!openPanel.button.getClientRects().length)closePanel();})
 .observe(document.body,{attributes:true,attributeFilter:['class'],subtree:false});
const modeButtons=views.flatMap(view=>[...view.querySelectorAll('[data-radio-mode]')]);
const statuses=views.map(view=>view.querySelector('.fv-radio-status'));
const fallbacks=views.map(view=>view.querySelector('.fv-radio-fallback'));

const guides=views.map(view=>({
 panel:view.querySelector('.fv-radio-guide'),
 now:view.querySelector('.fv-radio-now'),
 details:view.querySelector('.fv-radio-schedule'),
 list:view.querySelector('.fv-radio-list'),
 status:view.querySelector('.fv-radio-schedule-status'),
}));
const programmeTime=new Intl.DateTimeFormat(undefined,{hour:'numeric',minute:'2-digit',timeZoneName:'short'});

function showProgrammeGuide(show){
 for(const guide of guides){
  guide.panel.hidden=!show;
  if(!show)guide.details.open=false;
 }
}
function renderProgrammeGuide(nowText,programmes=[],message=''){
 const signature=JSON.stringify(programmes);
 for(const {now,list,status} of guides){
  if(now.textContent!==nowText)now.textContent=nowText;
  status.textContent=message;
  if(list.dataset.programmes===signature)continue;
  list.dataset.programmes=signature;
  list.replaceChildren(...programmes.map(programme=>{
   const row=document.createElement('li'),time=document.createElement('time'),title=document.createElement('span');
   time.dateTime=programme.start;
   time.textContent=programmeTime.format(new Date(programme.start));
   title.textContent=programme.title;
   row.append(time,title);
   return row;
  }));
  list.hidden=!programmes.length;
 }
}
async function refreshProgrammeGuide(session){
 let refreshAfter=60_000;
 try{
  const response=await fetch(fromLauncher?'/api/radio/schedule':'https://fervor-design-chat.onrender.com/api/radio/schedule',{signal:session.abort.signal,cache:'no-store'});
  if(!response.ok)throw new Error('BBC schedule unavailable');
  const {programmes,partial}=await response.json();
  if(guideSession!==session)return;
  const now=Date.now(),horizon=now+5*60*60*1000;
  const current=programmes.findLast(programme=>Date.parse(programme.start)<=now&&now<Date.parse(programme.end));
  const next=programmes.filter(programme=>now<Date.parse(programme.start)&&Date.parse(programme.start)<horizon);
  const boundary=Date.parse(current?.end??next[0]?.start);
  if(Number.isFinite(boundary))refreshAfter=Math.min(refreshAfter,Math.max(2000,boundary-now+500));
  if(active?.mode==='live')active.programmeTitle=current?.title||'';
  updateNowPlaying();
  renderProgrammeGuide(current?'On BBC now · '+current.title:'Current programme unavailable',
   next,partial?'Some listings are unavailable.':next.length?'':'No upcoming listings.');
 }catch(_){
  if(guideSession!==session)return;
  if(active?.mode==='live')active.programmeTitle='';updateNowPlaying();
  renderProgrammeGuide('Current programme unavailable',[],'Schedule temporarily unavailable.');
 }
 if(guideSession===session)session.guideTimer=setTimeout(()=>refreshProgrammeGuide(session),refreshAfter);
}
let guideSession=null;
function cancelGuide(){
 if(guideSession){guideSession.abort.abort();clearTimeout(guideSession.guideTimer);guideSession=null;}
}
function setRadioExpanded(open){
 for(const view of views){
  const meta=view.querySelector('.fv-radio-meta'),button=view.querySelector('[data-radio-disclosure]');
  meta.hidden=!open;button.setAttribute('aria-expanded',String(open));
  if(!open)meta.querySelector('details').open=false;
 }
 if(!open||active?.mode==='bulletin'){cancelGuide();showProgrammeGuide(false);return;}
 if(!guideSession){guideSession={abort:new AbortController()};startProgrammeGuide(guideSession);}
 if(!active)publishStatus('Paused');
}
for(const view of views){
 const button=view.querySelector('[data-radio-disclosure]'),meta=view.querySelector('.fv-radio-meta');
 meta.id=view.id+'-details';button.setAttribute('aria-controls',meta.id);
 button.addEventListener('click',()=>setRadioExpanded(meta.hidden));
}
function startProgrammeGuide(session){
 showProgrammeGuide(true);
 renderProgrammeGuide('Checking the current programme…',[],'Loading schedule…');
 void refreshProgrammeGuide(session);
}
function publishStatus(message){for(const status of statuses){status.textContent=message;}}
let active = null;
let narrating = false;
const sleepers=views.map(v=>({input:v.querySelector('[data-radio-sleep]'),left:v.querySelector('[data-radio-left]')})).filter(v=>v.input);
let until=0,sleepMinutes=0,sleepTick=0;
function refreshSleep(){
 clearTimeout(sleepTick);
 const ms=until-Date.now();
 if(until&&ms<=0){until=0;sleepMinutes=0;stop();publishStatus('Sleep timer ended');return;}
 for(const {input,left} of sleepers){input.value=String(sleepMinutes);left.textContent=until?Math.ceil(ms/60000)+'m':'';input.title=until?'Sleep timer · '+Math.ceil(ms/60000)+' min left':'Set sleep timer';}
 if(until)sleepTick=setTimeout(refreshSleep,Math.max(1,Math.min(ms,ms%60000||60000)));
}
function setSleep(minutes){sleepMinutes=minutes;until=minutes?Date.now()+minutes*60000:0;refreshSleep();}
for(const {input} of sleepers)input.addEventListener('change',()=>setSleep(Number(input.value)));
document.addEventListener('visibilitychange',refreshSleep);
window.addEventListener('pageshow',refreshSleep);

// Supply station artwork rather than the app icon to system playback controls.
let stationArtwork;
function bbcArtwork(){
 if(stationArtwork)return stationArtwork;
 try{
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=512;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#000';ctx.fillRect(0,0,512,512);
  ctx.font='bold 112px Arial, sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
  for(let i=0;i<3;i++){
   const x=30+i*154;ctx.fillStyle='#fff';ctx.fillRect(x,189,144,134);
   ctx.fillStyle='#000';ctx.fillText('BBC'[i],x+72,261);
  }
  stationArtwork=canvas.toDataURL('image/png');
 }catch(_){return null;}
 return stationArtwork;
}
function updateNowPlaying(){
 const media=typeof navigator!=='undefined'&&navigator.mediaSession;
 if(!media)return;
 try{
  if(!active||active.failed){media.metadata=null;media.playbackState='none';return;}
  const logo=bbcArtwork();
  const Metadata=window.MediaMetadata||(typeof MediaMetadata!=='undefined'&&MediaMetadata);
  if(Metadata)media.metadata=new Metadata({
   title:active.mode==='live'?(active.programmeTitle||'Live radio'):'Hourly News',
   artist:'BBC World Service',album:active.mode==='live'?'Live broadcast':'BBC News · '+(active.bulletinDate||'Latest bulletin'),
   artwork:logo?[{src:logo,sizes:'512x512',type:'image/png'}]:[]
  });
  media.playbackState=active.paused||narrating?'paused':'playing';
 }catch(_){} // Radio still works in webviews without Media Session support.
}
function setPaused(paused){
 if(!active||active.failed||active.paused===paused)return;
 togglePause();
}
if(typeof navigator!=='undefined'&&navigator.mediaSession){
 for(const [action,handler] of Object.entries({play:()=>setPaused(false),pause:()=>setPaused(true),stop})){
  try{navigator.mediaSession.setActionHandler(action,handler);}catch(_){}
 }
}

function updateControls() {
 updateNowPlaying();
 for (const button of modeButtons) {
  const selected=active?.mode===button.dataset.radioMode&&!active.failed;
  const playing=selected&&!active.paused;
  const name=button.dataset.radioMode==='live'?'Live':'Hourly News';
  button.setAttribute('aria-pressed',String(!!playing));
  button.setAttribute('aria-label',(playing?'Pause ':selected?'Resume ':'Play ')+name);
  button.dataset.playing=playing?'true':'false';
 }
 for (const button of switches) {
  button.dataset.active=active?.mode||'';
  button.setAttribute('aria-label',active?'BBC radio · '+(active.mode==='live'?'Live':'Hourly News')+(active.paused?' · paused':''):'BBC radio');
 }
}

function clearMedia(session) {
 const {audio} = session;
 session.attempt++;
 clearTimeout(session.timer);
 audio.pause();
 audio.removeAttribute('src');
 audio.load();
}

function stop(keepSleep=false) {
 if(keepSleep!==true)setSleep(0);
 if (active) {
  const session = active;
  active = null;
  session.abort.abort();
  clearTimeout(session.guideTimer);
  clearMedia(session);
 }
 cancelGuide();showProgrammeGuide(false);
 publishStatus('');
 for(const link of fallbacks)link.hidden=true;
 updateControls();
}

function fail(session, message) {
 if (active !== session) return;
 if(session.mode==='live'){session.failed=true;clearMedia(session);updateControls();}
 else stop();
 publishStatus(message);
 for(const link of fallbacks){link.href=bbcPages[session.mode];link.hidden=false;}
}

function play(session) {
 if (active !== session || narrating || session.paused || !session.sources.length) return;
 const {audio} = session;
 // Bulletin media can resume at its current position. Live always reconnects at the broadcast edge.
 const source = session.sources[session.sourceIndex];
 if (audio.getAttribute('src') !== source) audio.src = source;
 const attempt = ++session.attempt;
 const onFailure = () => {
  if (active !== session || narrating || session.paused || attempt !== session.attempt) return;
  clearMedia(session);
  session.sourceIndex++;
  if (session.sourceIndex < session.sources.length) play(session);
  else fail(session, session.mode === 'live' ? 'Live stream unavailable.' : 'Bulletin could not play.');
 };
 session.onFailure = onFailure;
 publishStatus(session.mode === 'live' ? 'Connecting to live radio…' : 'Loading bulletin…');
 clearTimeout(session.timer);
 session.timer = setTimeout(onFailure, session.mode==='bulletin'?85000:15000);
 audio.play().catch(error=>{
  if(active!==session || attempt!==session.attempt)return;
  if(error?.name==='NotAllowedError'){
   clearTimeout(session.timer);session.paused=true;updateControls();
   publishStatus('Press Resume to play BBC audio.');
  }else onFailure();
 });
}

async function fetchBulletin(signal) {
 if (fromLauncher) {
  const result = await fetch('/api/radio/bulletin', {signal, cache:'no-store'});
  if (!result.ok) throw new Error('Bulletin feed unavailable');
  return await result.json();
 }
 throw Error('Bulletin metadata requires the desktop service');
}

function bulletinSource(url) {
 const source = new URL(url);
 const bbcHost = /(?:^|\.)(bbc\.co\.uk|bbc\.com|bbci\.co\.uk|bbcmedia\.co\.uk)$/i;
 if (source.protocol !== 'https:' || !bbcHost.test(source.hostname) || source.username || source.password) {
  throw new Error('Invalid bulletin source');
 }
 return source.href;
}

async function select(mode) {
 const sameMode = active?.mode === mode&&!active.failed;
 if(sameMode){setRadioExpanded(true);togglePause();return;}
 stop(true);
 const session = {
  mode, audio: new Audio(), sources: [], sourceIndex: 0, attempt: 0, paused:false, abort: new AbortController(),
 };
 active = session;setRadioExpanded(true);
 session.audio.addEventListener('playing', () => {
  if (active !== session || narrating || session.paused) return;
  clearTimeout(session.timer);
  session.hasPlayed=true;
  updateNowPlaying();
  publishStatus(session.mode === 'live' ? 'On air' : session.bulletinDate);
 });
 session.audio.addEventListener('error', () => {
  if (session.audio.error) session.onFailure?.();
 });
 session.audio.addEventListener('ended', () => {
  if (active === session) stop();
 });
 updateControls();
 if (mode === 'live') {
  session.sources = [liveStream];
  if (session.audio.canPlayType('application/vnd.apple.mpegurl')) session.sources.push(liveHls);
 } else {
  if(!fromLauncher){
   session.bulletinDate='Latest BBC News bulletin';
   session.sources=['https://fervor-design-chat.onrender.com/api/radio/bulletin/play'];
   play(session);
   return;
  }
  if(!document.querySelector('meta[name="fervor-project-sharing"]')){
   session.bulletinDate='BBC News bulletin';
   session.sources=['/api/radio/bulletin/play','/api/radio/bulletin/play?source=voice'];
   play(session);
   try{
    const info=await fetchBulletin(session.abort.signal);
    if(active===session && Number.isFinite(Date.parse(info.published))){
     session.bulletinDate=new Date(info.published).toLocaleString(undefined,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
     if(session.hasPlayed&&!session.paused&&!narrating)publishStatus(session.bulletinDate);
     updateNowPlaying();
    }
   }catch{/* Media loading can succeed independently of episode information. */}
   return;
  }
  publishStatus('Finding latest bulletin…');
  if(!fromLauncher)for(const link of fallbacks){link.href=bbcPages.bulletin;link.hidden=false;}
  const unavailable = fromLauncher ? 'Latest bulletin unavailable.' : 'The BBC bulletin feed is unavailable in this browser. Open BBC to listen.';
  session.timer = setTimeout(() => fail(session, unavailable), 16000);
  try {
   const bulletin = await fetchBulletin(session.abort.signal);
   if (active !== session) return;
   session.sources = [bulletinSource(bulletin?.url)];
   const date = new Date(bulletin.published);
   session.bulletinDate = Number.isFinite(date.getTime())
    ? date.toLocaleString(undefined, {month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})
    : 'BBC News bulletin';
   clearTimeout(session.timer);
  } catch (_) {
   fail(session, unavailable);
   return;
  }
 }
 if(session.paused)publishStatus('Paused');
 else if(narrating)publishStatus('Paused for artwork narration');
 else play(session);
}

function pauseMedia(session){
 if(session.mode==='live')clearMedia(session);
 else{
  session.attempt++;
  if(session.sources.length)clearTimeout(session.timer);
  session.audio.pause();
 }
}

function togglePause(){
 if(!active)return;
 active.paused=!active.paused;
 if(active.paused){pauseMedia(active);publishStatus('Paused');}
 else if(narrating)publishStatus('Paused for artwork narration');
 else if(active.sources.length)play(active);
 else publishStatus('Finding latest bulletin…');
 updateControls();
}

function setNarrating(on) {
 if(narrating===on)return;
 narrating=on;
 updateNowPlaying();
 if(!active||active.paused||active.failed)return;
 if(on){pauseMedia(active);publishStatus('Paused for artwork narration');}
 else if(active.sources.length)play(active);
 else publishStatus('Finding latest bulletin…');
}

for (const button of modeButtons) button.addEventListener('click', () => select(button.dataset.radioMode));
updateControls();
window.FervorRadio = {setNarrating};
})();
