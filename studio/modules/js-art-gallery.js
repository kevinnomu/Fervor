/* FERVOR / ART DISCOVERY. Museum-attributed, CC0/public-domain images.
 * Only metadata and preferences are cached locally. Full-resolution artwork is
 * linked to the providing museum and loaded on demand, not redistributed.
 */
(()=>{'use strict';
const home=document.getElementById('fervor-home');if(!home)return;
const K={selected:'fervor_art_selected_v2',likes:'fervor_art_favorites_v2',dislikes:'fervor_art_disliked_v1',budget:'fervor_art_request_cap_v2',scan:'fervor_art_scan_round_v1',cache:'fervor_art_catalog_v3_paintings',mode:'fervor_art_feed_mode_v2',seen:'fervor_art_seen_v1',fresh:'fervor_art_fresh_v1',viewer:'fervor_art_viewer_prefs_v1'};
const fullscreenWallpaperKey='fervor_art_fullscreen_wallpaper_v1';
const repository=window.FervorArtworkRepository;
const {seeds:SEEDS,featured:FEATURED_ID,backup:FEATURED_BACKUP,normalize,paintingEvidence,safeUrl,plain,sourceText,workDimensions,uniqueUrls,getJSON}=repository;
const MAX_CACHE=500;
const ls=(key,fallback)=>{try{const x=JSON.parse(localStorage.getItem(key)||'null');return x??fallback;}catch(_){return fallback;}};
const save=(key,val)=>{try{localStorage.setItem(key,JSON.stringify(val));}catch(_){}};
const collection=new Map(SEEDS.map(normalize).filter(Boolean).map(item=>[item.id,item]));
const dislikes=new Map((Array.isArray(ls(K.dislikes,[]))?ls(K.dislikes,[]):[]).filter(x=>x&&x.id).map(x=>[x.id,x]));
let requestCap=[6,12,24,36].includes(ls(K.budget,36))?ls(K.budget,36):36;
const savedLikes=ls(K.likes,[]);const favorites=new Map(Array.isArray(savedLikes)?savedLikes.filter(x=>x?.id&&x.src).map(x=>[x.id,normalize(x)]).filter(x=>x[1]):[]);
for(const item of favorites.values())collection.set(item.id,item);
const cache=ls(K.cache,null);
if(cache&&Date.now()-cache.time<1000*60*60*24*14&&Array.isArray(cache.items))for(const obj of cache.items){const x=normalize(obj);if(x)collection.set(x.id,x);}
const index=window.FervorArtIndex;
const savedSeen=ls(K.seen,[]);
const seenWorks=new Set(Array.isArray(savedSeen)?savedSeen.filter(x=>typeof x==='string'):[]);
const savedFresh=ls(K.fresh,[]);
let freshIds=new Set(Array.isArray(savedFresh)?savedFresh.filter(id=>collection.has(id)):[]);
const modeStorage=ls(K.mode,'discover');
let mode=['discover','personal','random','favorites','fresh','modern','contemporary'].includes(modeStorage)?modeStorage:'discover';
if((mode==='favorites'&&!favorites.size)||(mode==='fresh'&&!freshIds.size))mode='discover';
let feedFilters={},feedSort='recent',similarReference=null;
const viewerPrefs=ls(K.viewer,{})||{};
let slideshowMs=[5000,9000,15000,30000].includes(viewerPrefs.interval)?viewerPrefs.interval:9000;
let controlsPinned=viewerPrefs.pinned===true,fillScreen=viewerPrefs.fill===true;
const wallpaperKey='fervor_art_wallpaper_interval_v1';
const savedWallpaperInterval=ls(wallpaperKey,15);
let wallpaperSeconds=[0,15,30,60,120].includes(savedWallpaperInterval)?savedWallpaperInterval:15;
let wallpaperTimer=0,wallpaperNavigation=false;
const cacheFresh=Boolean(cache&&Date.now()-cache.time<1000*60*60*24); 
const lastSelected=ls(K.selected,null);
const savedFullscreenWallpaper=normalize(ls(fullscreenWallpaperKey,null));
if(savedFullscreenWallpaper?.id===lastSelected&&!collection.has(lastSelected)){
 collection.set(lastSelected,savedFullscreenWallpaper);
}
let fullscreenWallpaperId=savedFullscreenWallpaper?.id===lastSelected?lastSelected:null;
const openingFeed=mode==='favorites'?[...favorites.values()]:[...collection.values()];
const openingWorks=openingFeed.filter(art=>!dislikes.has(art.id)&&fitsWallpaper(art));
const otherWorks=openingWorks.filter(art=>art.id!==lastSelected);
const openingPool=otherWorks.length?otherWorks:openingWorks;
let selected=openingPool[Math.floor(Math.random()*openingPool.length)]?.id||openingFeed.find(art=>!dislikes.has(art.id))?.id||SEEDS[0].id;
const openingArtwork = window.FervorOptional?.openingArtwork();
if (openingArtwork && !dislikes.has(openingArtwork.id)) {
 collection.set(openingArtwork.id, openingArtwork);
 selected = openingArtwork.id;
}
let viewerHadFullscreen=false;
let history=[selected],historyCursor=0,viewerOpen=false,infoOpen=false,viewerInfoOpen=false,zoom=1,panX=0,panY=0,scanActive=false,scanDone=false;
const find=(selector,scope=document)=>scope.querySelector(selector);
const quality=window.FervorArtQuality; if(!quality)throw Error('Artwork quality module not loaded');
scanDone=cacheFresh&&[...collection.values()].some(x=>x.id.startsWith('mia:'))&&[...collection.values()].filter(x=>quality.known(x)).length>=24;
const wall=document.createElement('div');wall.id='fv-art-wall';wall.setAttribute('aria-hidden','true');
let wallImage=null, paintedArt=null;document.body.prepend(wall);
const bar=document.createElement('aside');bar.id='fv-art-bar';bar.className='fv-art-chrome';bar.setAttribute('aria-label','Art collection discovery and navigation');
const stage=home.querySelector('.fv-home-stage');
const artSlot=document.createElement('div');artSlot.className='fv-art-home-slot';
bar.inert=true;bar.setAttribute('aria-hidden','true');
const CONTEXT='<div class="fv-art-context-top"><span>About this artwork</span><button class="fv-art-close" type="button" aria-label="Close details">×</button></div><div class="fv-art-context-copy" tabindex="0"><h3></h3><p class="fv-art-byline"></p><dl class="fv-art-facts"><div><dt>Medium</dt><dd class="fv-art-medium"></dd></div><div><dt>Size</dt><dd class="fv-art-size"></dd></div></dl><p class="fv-art-description"></p><p class="fv-art-image-spec"></p></div><div class="fv-art-context-actions"><button type="button" class="fv-art-listen">Listen</button><a target="_blank" rel="noopener noreferrer">Museum record ↗</a><button type="button" data-art-ai-settings>Voice settings</button><small class="fv-art-voice-status" role="status"></small></div>';
const info=document.createElement('section');info.id='fv-art-context';info.hidden=true;info.setAttribute('aria-label','Artwork context');info.innerHTML=CONTEXT;
const viewer=document.createElement('section');viewer.id='fv-art-viewer';viewer.className='fv-art-chrome';viewer.hidden=true;viewer.tabIndex=-1;viewer.setAttribute('role','dialog');viewer.setAttribute('aria-modal','true');viewer.setAttribute('aria-label','Artwork fullscreen viewer');
const iconPaths={
 previous:'<path d="m15 5-7 7 7 7"/>',
 next:'<path d="m9 5 7 7-7 7"/>',
 play:'<path d="m8 5 12 7-12 7z"/>',
 pause:'<path d="M9 5v14M15 5v14"/>',
 heart:'<path d="M20.8 8.7c0 4-8.8 9.7-8.8 9.7S3.2 12.7 3.2 8.7a4.4 4.4 0 0 1 8.8-.3 4.4 4.4 0 0 1 8.8.3Z"/>',
 dislike:'<circle cx="12" cy="12" r="8"/><path d="m6.4 6.4 11.2 11.2"/>',
 minus:'<path d="M5 12h14"/>',
 plus:'<path d="M5 12h14m-7-7v14"/>',
 fit:'<path d="M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5"/>',
 mystery:'<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M9.5 9a2.5 2.5 0 1 1 4.2 1.8c-1.2 1-1.7 1.5-1.7 2.5m0 3.5h.01"/>',
 puzzle:'<path d="M9 4H4v5a2 2 0 1 1 0 4v7h6a2 2 0 1 1 4 0h6v-6a2 2 0 1 1 0-4V4h-7a2 2 0 1 1-4 0Z"/>',
 info:'<circle cx="12" cy="12" r="8"/><path d="M12 11v5m0-8h.01"/>',
 similar:'<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 4H6a2 2 0 0 0-2 2v10"/>',
 gallery:'<rect x="3.5" y="3.5" width="6" height="6" rx="1"/><rect x="14.5" y="3.5" width="6" height="6" rx="1"/><rect x="3.5" y="14.5" width="6" height="6" rx="1"/><rect x="14.5" y="14.5" width="6" height="6" rx="1"/>',
 shuffle:'<path d="M3 6h2c5 0 7 12 12 12h4m-4-4 4 4-4 4M3 18h2c1.6 0 2.8-.9 4-2.5M15 7a4 4 0 0 1 2-1h4m-4-4 4 4-4 4"/>',
 refresh:'<path d="M20 10a8 8 0 1 0-.8 6M20 4v6h-6"/>',
 settings:'<path d="M4 6h16M4 12h16M4 18h16"/><circle cx="8" cy="6" r="2" fill="currentColor"/><circle cx="15" cy="12" r="2" fill="currentColor"/><circle cx="10" cy="18" r="2" fill="currentColor"/>',
 screen:'<rect x="4" y="5" width="16" height="14" rx="2"/><path d="M8 9h8v6H8z"/>',
 note:'<path d="M4 4h16v10l-6 6H4zm10 16v-6h6M8 8h8m-8 4h4"/>',
 hint:'<path d="M9 18h6m-5 3h4m-5-6c0-2.6-3-3.5-3-7a6 6 0 0 1 12 0c0 3.5-3 4.4-3 7z"/>',
 sound:'<path d="M4 9h4l5-4v14l-5-4H4zM16 8a6 6 0 0 1 0 8m2-10a9 9 0 0 1 0 12"/>',
 stop:'<rect x="6" y="6" width="12" height="12" rx="1"/>',
 mute:'<path d="M4 9h4l5-4v14l-5-4H4zm12 0 5 6m0-6-5 6"/>',
 exit:'<path d="m6 6 12 12M18 6 6 18"/>'
};
function viewerIcon(name){
 return `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">${iconPaths[name]}</svg>`;
}
const viewerShortcuts={
 previous:['←','Previous artwork','ArrowLeft'],next:['→','Next artwork','ArrowRight'],
 listen:['V','Listen / stop'],favorite:['F','Favorite'],dislike:['D','Dislike'],
 slideshow:['S','Slideshow'],random:['R','Random artwork'],info:['I','Artwork details'],
 note:['N','Artwork notes'],browse:['B','Browse collection'],similar:['L','More like this'],
 puzzle:['P','Puzzle'],'mystery-puzzle':['M','Mystery puzzle'],
 discover:['1','Discover'],personal:['2','For You'],
 'zoom-in':['+','Zoom in','+','='],'zoom-out':['−','Zoom out','-'],fit:['0','Fit to screen'],
 settings:['?','Settings and shortcuts']
};
const shortcutActions=new Map(Object.entries(viewerShortcuts).flatMap(([action,[key,,...inputs]])=>
 (inputs.length?inputs:[key]).map(input=>[input.toLowerCase(),action])));
function shortcutTitle(action,label){
 const shortcut=viewerShortcuts[action];
 return shortcut?label+' ('+shortcut[0]+')':label;
}
function viewerButton(action,icon,label,attributes='',showLabel=false){
 return artControl('view',action,icon,label,attributes,showLabel);
}
function artControl(scope,action,icon,label,attributes,showLabel){
 const shortcut=scope==='view'?viewerShortcuts[action]:null;
 const shortcutAttr=shortcut?'aria-keyshortcuts="'+(shortcut[2]||shortcut[0])+'"':'';
 const tooltip=scope==='view'?shortcutTitle(action,label):label;
 return `<button type="button" data-${scope}="${action}" aria-label="${label}" title="${tooltip}" ${shortcutAttr} ${attributes}>${viewerIcon(icon)}<span data-view-label${showLabel?'':' class="fv-viewer-sr"'}>${label}</span></button>`;
}
function artButton(action,icon,label,pressed='',showLabel=false){
 return artControl('art',action,icon,label,pressed,showLabel);
}
const mini=document.createElement('div');mini.className='fv-art-home-controls fv-art-chrome';
mini.innerHTML=`<button type="button" id="fv-art-credit-disclosure"
      aria-label="Artwork information" aria-expanded="false" aria-controls="fv-art-info-toggle">
      ${viewerIcon('info')}</button><button type="button" id="fv-art-info-toggle" aria-label="Open artwork fullscreen" title="View artwork fullscreen" aria-haspopup="dialog" aria-controls="fv-art-viewer" aria-describedby="fv-art-mini-credit">
 <strong id="fv-art-mini-title"></strong><span id="fv-art-mini-credit"></span></button>
 <div class="fv-art-mini" role="group" aria-label="Quick artwork controls">
  ${artButton('previous','previous','Previous artwork')}
  ${artButton('favorite','heart','Favorite','aria-pressed="false"')}
  ${artButton('dislike','dislike','Dislike','aria-pressed="false"')}
  ${artButton('next','next','Next artwork')}
  ${artButton('fullscreen','fit','Fullscreen')}
  ${artButton('home-settings','settings','Artwork transition settings')}
 </div><output id="fv-art-home-progress" hidden></output>`;
artSlot.append(mini,bar);
const creditToggle=mini.querySelector('#fv-art-credit-disclosure');
const creditCaption=mini.querySelector('#fv-art-info-toggle');
function collapseCredit(){creditToggle.setAttribute('aria-expanded','false');}
creditToggle.onclick=()=>creditToggle.setAttribute('aria-expanded',String(creditToggle.getAttribute('aria-expanded')!=='true'));
document.addEventListener('pointerdown',event=>{
 if(!creditToggle.contains(event.target)&&!creditCaption.contains(event.target))collapseCredit();
});
mini.addEventListener('keydown',event=>{
 if(event.key==='Escape'&&creditToggle.getAttribute('aria-expanded')==='true'){
   event.preventDefault();event.stopPropagation();collapseCredit();creditToggle.focus();
 }
});
matchMedia('(max-width:760px)').addEventListener('change',collapseCredit);

const artworkAnchor=stage?.querySelector('.fv-home-ctas');
if(artworkAnchor)artworkAnchor.after(artSlot);else (stage||home).append(artSlot);
const footer=home.querySelector('.fv217-home-footer');
function positionArtworkDock(){
 if(!artworkAnchor||!footer)return;
 const slot=artSlot.getBoundingClientRect();
 if(!slot.height)return;
 const upper=artworkAnchor.getBoundingClientRect().bottom+16;
 const lower=footer.getBoundingClientRect().top-10;
 const room=Math.max(130,lower-upper);
 const center=(upper+lower)/2;
 artSlot.style.setProperty('--fv-art-dock-center',`${center-slot.top}px`);
 artSlot.style.setProperty('--fv-art-dock-height',`${room}px`);
 artSlot.style.setProperty('--fv-art-dock-bottom',`${slot.bottom-lower}px`);
 artSlot.style.setProperty('--fv-art-details-height',`${Math.min(480,Math.max(235,room))}px`);
}
if(artworkAnchor&&footer){
 const dockObserver=new ResizeObserver(positionArtworkDock);
 for(const element of [home,stage,artworkAnchor,mini,footer])dockObserver.observe(element);
 window.addEventListener('resize',positionArtworkDock);
 window.addEventListener('scroll',positionArtworkDock,{passive:true});
}
bar.innerHTML=`<div class="fv-art-gallery-meta">
 <strong id="fv-art-title"></strong><small id="fv-art-credit"><span></span><a target="_blank" rel="noopener noreferrer"></a></small><small id="fv-art-category"></small>
 <small id="fv-art-reason"></small>
 </div>
 <div class="fv-art-dock-actions" aria-label="Artwork controls">
  <div class="fv-view-group" role="group" aria-label="Browse artwork">
   ${artButton('previous','previous','Previous artwork')}
   ${artButton('next','next','Next artwork')}
   ${artButton('random','shuffle','Random artwork')}
  </div>
  <div class="fv-view-group" role="group" aria-label="Favorites and preferences">
   ${artButton('favorite','heart','Favorite','aria-pressed="false"')}
   ${artButton('dislike','dislike','Dislike','aria-pressed="false"')}
  </div>
  <div class="fv-view-group" role="group" aria-label="Art collection">
   ${artButton('browse','gallery','Browse art','',true)}
   <button type="button" data-art="favorites" aria-label="Browse Favorites" title="Browse Favorites">${viewerIcon('heart')}<span id="fv-art-favorite-count">0</span></button>
   ${artButton('similar','similar','More like this')}
  </div>
  <div class="fv-view-group" role="group" aria-label="View artwork">
   ${artButton('info','info','About this artwork','aria-expanded="false" aria-controls="fv-art-context"',true)}
   ${artButton('fullscreen','fit','Fullscreen')}
   ${artButton('wallpaper','settings','Wallpaper rotation','aria-expanded="false" aria-controls="fv-art-wallpaper-options"')}
   <button type="button" data-art="resume-puzzle" hidden>Resume puzzle</button>
  </div>
  <div class="fv-view-group">${artButton('close','exit','Close artwork panel')}</div>
 </div>
 <div id="fv-art-wallpaper-options" class="fv-art-options" hidden>
  <label for="fv-art-wallpaper-interval">Rotate wallpapers</label>
  <select id="fv-art-wallpaper-interval"><option value="0">Manual</option><option value="15">Every 15 seconds</option><option value="30">Every 30 seconds</option><option value="60">Every minute</option><option value="120">Every 2 minutes</option></select>
 </div>
 <p id="fv-art-dock-status" role="status"></p>`;
bar.prepend(info);
viewer.innerHTML=`<img id="fv-art-viewer-img" alt="" draggable="false">
 <section class="fv-art-gallery-bottom">
  <section id="fv-art-viewer-context" hidden tabindex="0" aria-label="About this artwork">${CONTEXT}</section>
  <div class="fv-art-gallery-meta"><strong id="fv-art-full-title"></strong><small id="fv-art-full-credit"></small><small id="fv-art-full-feed"></small></div>
  <div class="fv-art-controls" aria-label="Artwork controls">
   <div class="fv-view-group fv-view-feeds" role="group" aria-label="Artwork feed">
    <button type="button" data-view="discover" aria-pressed="false" aria-keyshortcuts="1" title="Explore a varied museum collection (1)">Discover</button>
    <button type="button" data-view="personal" aria-pressed="false" aria-keyshortcuts="2" title="Discover work related to your favorites (2)">For You</button>
   </div>
   <div class="fv-view-group" role="group" aria-label="Browse artwork">
    ${viewerButton('previous','previous','Previous artwork')}
    ${viewerButton('next','next','Next artwork')}
    ${viewerButton('slideshow','play','Play slideshow','aria-pressed="false"')}
    ${viewerButton('random','shuffle','Random artwork')}
   </div>
   <div class="fv-view-group" role="group" aria-label="Favorites and preferences">
    ${viewerButton('favorite','heart','Favorite','aria-pressed="false"')}
    ${viewerButton('dislike','dislike','Dislike','aria-pressed="false"')}
   </div>
   <div class="fv-view-group" role="group" aria-label="Zoom and fit">
    ${viewerButton('zoom-out','minus','Zoom out')}
    <output id="fv-art-zoom-status" aria-label="Zoom level">100%</output>
    ${viewerButton('zoom-in','plus','Zoom in')}
    ${viewerButton('fit','fit','Fit to screen')}
   </div>
   <div class="fv-view-group fv-view-artwork-tools" role="group" aria-label="Puzzle and artwork details">
    ${viewerButton('puzzle','puzzle','Puzzle','',true)}
    ${viewerButton('mystery-puzzle','mystery','Mystery puzzle')}
    ${viewerButton('info','info','About','aria-expanded="false" aria-controls="fv-art-viewer-context"')}
    ${viewerButton('listen','sound','Listen to artwork description','',true)}
    ${viewerButton('note','note','Artwork notes','aria-pressed="false"')}
    ${viewerButton('browse','gallery','Browse art')}
    ${viewerButton('similar','similar','More like this')}
    ${viewerButton('settings','settings','Viewer settings and shortcuts','aria-expanded="false" aria-controls="fv-art-view-options"')}
   </div>
   <div class="fv-view-group" role="group" aria-label="Exit viewer">
    ${viewerButton('exit','exit','Exit fullscreen','aria-keyshortcuts="Escape"')}
   </div>
  </div>
  <p id="fv-art-view-status" role="status"></p>
  <p id="fv-art-view-voice-status" role="status"></p>
  <div id="fv-art-view-options" class="fv-art-options" hidden>
   <label>Slide duration <select id="fv-art-slide-interval"><option value="5000">5 sec</option><option value="9000">9 sec</option><option value="15000">15 sec</option><option value="30000">30 sec</option></select></label>
   <label>Image framing <select id="fv-art-view-fit"><option value="fit">Fit image</option><option value="fill">Fill screen</option></select></label>
   <label><input type="checkbox" id="fv-art-pin-controls"> Keep controls visible</label>
   <section class="fv-view-shortcuts" aria-label="Keyboard shortcuts">
    <h3>Keyboard shortcuts</h3>
    <dl>${[...Object.values(viewerShortcuts),['Esc','Close or exit']].map(([key,label])=>
     '<div><dt><kbd>'+key+'</kbd></dt><dd>'+label+'</dd></div>').join('')}</dl>
   </section>
  </div>
 </section>`;
// Keep original buttons and delegated commands; give each task its own row.
const viewerRail=viewer.querySelector('.fv-art-controls');
const primary=document.createElement('div'),secondary=document.createElement('div');
primary.className='fv84-view-primary';secondary.className='fv84-view-secondary';
primary.setAttribute('role','group');primary.setAttribute('aria-label','Browse and view artwork');
secondary.setAttribute('role','group');secondary.setAttribute('aria-label','Artwork tools');
for(const label of ['Artwork feed','Browse artwork','Favorites and preferences','Zoom and fit'])primary.append(viewerRail.querySelector('[aria-label="'+label+'"]'));
const tools=viewerRail.querySelector('.fv-view-artwork-tools');
function viewGroup(label,actions){const group=document.createElement('div');group.className='fv-view-group';group.setAttribute('role','group');group.setAttribute('aria-label',label);for(const action of actions)group.append(viewerRail.querySelector('[data-view="'+action+'"]'));return group;}
const browseGroup=primary.querySelector('[aria-label="Browse artwork"]');for(const action of ['previous','slideshow','next','random'])browseGroup.append(browseGroup.querySelector('[data-view="'+action+'"]'));
const aboutGroup=viewGroup('Artwork information',['info','listen']),puzzleGroup=viewGroup('Play',['puzzle']),collectionGroup=viewGroup('Collection and notes',['note','browse']);
for(const [action,label]of [['info','About'],['note','Notes'],['browse','Gallery']]){const text=viewerRail.querySelector('[data-view="'+action+'"] [data-view-label]')||[aboutGroup,collectionGroup].flatMap(g=>[...g.querySelectorAll('[data-view="'+action+'"] [data-view-label]')])[0];text.classList.remove('fv-viewer-sr');text.textContent=label;}
const more=document.createElement('button');more.type='button';more.className='fv84-more-button';more.textContent='More';more.setAttribute('aria-expanded','false');more.setAttribute('aria-controls','fv84-art-more');more.setAttribute('aria-label','More artwork controls');
const menu=document.createElement('section');menu.id='fv84-art-more';menu.className='fv84-more-panel fv-art-chrome';menu.setAttribute('aria-label','More artwork controls');menu.hidden=true;
const extra=document.createElement('div'),help=document.createElement('div');extra.className=help.className='fv84-menu-actions';
for(const action of ['mystery-puzzle','similar','settings']){const button=tools.querySelector('[data-view="'+action+'"]');button.querySelector('[data-view-label]').classList.remove('fv-viewer-sr');extra.append(button);}
menu.append(extra,help);viewer.append(menu);let moreOpen=false;
function positionArtMore(){if(!moreOpen)return;const box=more.getBoundingClientRect(),frame=viewer.getBoundingClientRect(),width=Math.min(300,frame.width-24);Object.assign(menu.style,{width:width+'px',left:Math.max(12,Math.min(frame.width-width-12,box.right-frame.left-width))+'px',bottom:Math.max(12,frame.bottom-box.top+8)+'px',maxHeight:Math.min(460,Math.max(70,box.top-frame.top-20))+'px'});}
function setArtMore(open,focus=false){moreOpen=open;menu.hidden=!open;more.setAttribute('aria-expanded',String(open));if(open)positionArtMore();if(focus)more.focus({preventScroll:true});wakeViewer();}
more.onclick=()=>setArtMore(!moreOpen);menu.addEventListener('pointerdown',e=>e.stopPropagation());menu.addEventListener('click',e=>{if(e.target.closest('button'))setArtMore(false);});
viewer.addEventListener('pointerdown',e=>{if(moreOpen&&!more.contains(e.target)&&!menu.contains(e.target))setArtMore(false);});
viewer.addEventListener('keydown',e=>{if(e.key==='Escape'&&moreOpen){setArtMore(false,true);e.preventDefault();e.stopImmediatePropagation();}},true);
window.addEventListener('resize',positionArtMore);
// Radio/help are installed later. Keep the radio on the tool row and name Guide in More.
tools.setAttribute('aria-label','Application controls');tools.append(more);
new MutationObserver(()=>{for(const button of tools.querySelectorAll('.fv-art-help')){button.innerHTML=viewerIcon('info')+'<span>Guide</span>';help.append(button);}for(const button of tools.querySelectorAll('.fv-radio-icon'))if(!button.querySelector('.fv84-radio-label')){const label=document.createElement('span');label.className='fv84-radio-label';label.textContent='Radio';button.append(label);}}).observe(tools,{childList:true});
const exit=viewerRail.querySelector('[data-view="exit"]'),oldExit=exit.parentElement;exit.classList.add('fv84-art-close');exit.setAttribute('aria-label','Close artwork viewer');exit.title='Close artwork viewer (Esc)';viewer.querySelector('.fv-art-gallery-bottom').prepend(exit);oldExit.remove();
viewerRail.replaceChildren(primary,secondary);secondary.append(aboutGroup,puzzleGroup,collectionGroup,tools);
const compactTools=matchMedia('(max-width:760px)');function arrangeArtTools(){for(const action of ['note','browse']){const button=viewer.querySelector('[data-view="'+action+'"]');(compactTools.matches?extra:collectionGroup).append(button);}collectionGroup.hidden=compactTools.matches;positionArtMore();}compactTools.addEventListener('change',arrangeArtTools);arrangeArtTools();
const homeClose=bar.querySelector('[data-art="close"]'),homeCloseGroup=homeClose.parentElement;homeClose.classList.add('fv84-art-close');bar.prepend(homeClose);if(!homeCloseGroup.childElementCount)homeCloseGroup.remove();
document.body.append(viewer);let fullImage=find('#fv-art-viewer-img',viewer);
const narration=window.FervorArtNarration.init();
const viewerNotes=window.FervorArtNotes.init(viewer,{
 identity:art=>index.identity(art),current:()=>current(),image:()=>fullImage,
 transform:()=>({zoom,panX,panY,fill:fillScreen}),
 busy:()=>window.FervorArtPuzzle?.active(),
 wake:()=>wakeViewer(),pause:()=>stopSlideshow(),
 status:message=>{find('#fv-art-view-status',viewer).textContent=message;}
});
const browser=document.createElement('dialog');browser.id='fv-art-browser';browser.className='fv-art-chrome';browser.setAttribute('aria-labelledby','fv-art-browser-title');
browser.innerHTML=`<div class="fv-browse-header"><h2 id="fv-art-browser-title" tabindex="-1">Browse artwork</h2>
 <button type="button" id="fv-art-browser-close" aria-label="Close artwork browser">${viewerIcon('exit')}</button></div>
 <div class="fv-browse-tools">
  <div class="fv-view-group" role="group" aria-label="Artwork collection">
   <button type="button" data-browse-mode="discover">Discover</button>
   <button type="button" data-browse-mode="personal">For You</button>
   <button type="button" data-browse-mode="modern">Modern Art</button><button type="button" data-browse-mode="contemporary">2000s+</button>
   <button type="button" data-browse-mode="similar" hidden>Similar</button>
   <button type="button" data-browse-mode="favorites">Favorites</button>
   <button type="button" data-browse-mode="fresh">New batch</button>
  </div>
  <div class="fv-view-group" role="group" aria-label="Discover different artwork">
   <button type="button" data-browse-action="random">${viewerIcon('shuffle')} Random</button>
   <button type="button" data-browse-action="refresh">${viewerIcon('refresh')} Get a fresh batch</button>
  </div>
 </div>
 <div class="fv-browse-filters">
  <label>Search <input type="search" id="fv-art-query" placeholder="Title, artist or museum"></label>
  <label>Genre <select id="fv-art-genre"><option value="">All genres</option></select></label>
  <label>Style <select id="fv-art-style"><option value="">All styles</option></select></label>
  <label>Period <select id="fv-art-period"><option value="">All years</option><option value="before-1900">Before 1900</option><option value="1900-1999">1900–1999</option><option value="2000-2009">2000–2009</option><option value="2010-2019">2010–2019</option><option value="2020-2099">2020 onward</option><option value="undated">Undated</option></select></label><label>Sort <select id="fv-art-sort"><option value="match">Best match</option><option value="recent">Recently added</option><option value="title">Title</option><option value="artist">Artist</option><option value="year-asc">Year · oldest first</option><option value="year-desc">Year · newest first</option></select></label>
 </div>
 <p class="fv-browse-state"><span id="fv-art-counter"></span><span id="fv-art-browser-status" role="status"></span> <button type="button" data-browse-action="retry" hidden>Retry artwork</button></p>
 <div class="fv-browse-grid"></div>
 <button type="button" data-browse-action="more" hidden>Show more works</button>
 <button type="button" data-browse-action="more-modern" hidden>Find more modern art</button><button type="button" data-browse-action="more-contemporary" hidden>Find more 2000s+ art</button>
 <details class="fv-browse-advanced"><summary>Discovery settings</summary>
  <p id="fv-art-discovery-status" aria-live="polite">Artwork loads online from the source collection.</p>
  <label>Requests per scan <select id="fv-art-budget"><option value="6">6</option><option value="12">12</option><option value="24">24</option><option value="36">36</option></select></label>
  <button type="button" data-browse-action="scan">Scan sources</button>
  <button type="button" data-browse-action="clear-dislikes">Reset dislikes</button>
 </details>`;
document.body.append(browser);
find('#fv-art-budget',browser).value=String(requestCap);
let browserMode='discover',browserLimit=24,browserTrigger=null,browserMessage='',freshPending=false,browserRequest=0,retryWork=null;
let tasteCache=null;
function current(){return collection.get(selected)||SEEDS[0];}
function recentIds(){return new Set(history.slice(Math.max(0,historyCursor-6),historyCursor+1));}
function tasteRanking(feed){
 const refs=feed==='similar'?(similarReference?[similarReference]:[]):[...favorites.values()];
 const key=JSON.stringify([feed,collection.size,refs.map(art=>art.id),[...dislikes.keys()]]);
 if(tasteCache?.key!==key)tasteCache={key,rank:index.rank(index.unique([...collection.values()]).filter(a=>!dislikes.has(a.id)),refs)};
 return tasteCache.rank;
}
function homeFit(item){
 // Favour compositions that survive the homepage's wide, full-bleed crop.
 // Known image dimensions are derived from museum metadata or loaded image pixels.
 // Unknown dimensions remain eligible; no invented aspect ratios are assigned.
 if(quality.excluded(item))return 0;
 const a=Number(item.aspect)||(item.imageWidth&&item.imageHeight?item.imageWidth/item.imageHeight:0);
 if(a>0){const fit=quality.crop(a);return fit>=.85?4:fit>=.72?2.5:fit>=.56?1.25:.12;}
 const text=`${item.title||''} ${item.topic||''}`.toLowerCase();
 if(/landscape|panorama|riverside|mountain|harbor|harbour|seascape|coast|scroll|screen|garden|village|field|horizon/.test(text))return 2.1;
 if(/portrait|head study|bust|miniature|sculpture|vase|ceramic|figurine/.test(text))return .5;
 return 1;
}
// On phones a landscape can fit inside the wallpaper without cropping its subject.
function fitsWallpaper(art,width=art.imageWidth,height=art.imageHeight){
 const policy=window.FervorArtQuality;
 if(innerWidth<700&&innerHeight>innerWidth&&!policy.excluded(art)){
  if(!width||!height)return true;
  return Math.min(innerWidth/width,innerHeight/height)<=1;
 }
 return width&&height?policy.check(art,width,height).ok:policy.known(art);
}
function fitsArtView(art,fullscreen=viewerOpen){
 if(!fullscreen)return fitsWallpaper(art);
 if(quality.excluded(art))return false;
 const width=Number(art.imageWidth),height=Number(art.imageHeight);
 return !width||!height||Math.min(width,height)>=700&&Math.max(width,height)>=1500;
}
function recommend(excluding=new Set(),feed=mode,filters=feedFilters){
 const list=feedItems(feed,filters).filter(x=>x.id!==selected&&!excluding.has(x.id)&&!isRejected(x.id)&&fitsArtView(x));if(!list.length)return null;
 const unseen=index.unused(list,seenWorks),recent=recentIds();
 let pool=unseen;
 if(!pool.length){
  const old=new Map([...seenWorks].map((key,i)=>[key,i]));
  const usable=list.filter(x=>!recent.has(x.id));
  pool=(usable.length?usable:list).sort((a,b)=>(old.get(index.identity(a))??-1)-(old.get(index.identity(b))??-1));
  pool=pool.slice(0,Math.max(1,Math.ceil(pool.length*.33)));
 }
 if(feed==='random'||feed==='fresh')return pool[Math.floor(Math.random()*pool.length)];
 const lastItems=history.slice(Math.max(0,historyCursor-3),historyCursor+1).map(id=>collection.get(id)).filter(Boolean);
 const last=lastItems.map(x=>x.topic),recentProviders=new Set(lastItems.slice(-2).map(x=>x.provider));
 const ratings=(feed==='personal'||feed==='similar')?new Map(tasteRanking(feed).map(x=>[x.art.id,x.score])):null;
 const weighted=pool.map(x=>({x,w:Math.max(.08,homeFit(x))*
  (ratings?Math.pow(ratings.get(x.id)||1,2):1)*(last.includes(x.topic)?.27:1)*(recentProviders.has(x.provider)?.53:1)}));
 const total=weighted.reduce((sum,item)=>sum+item.w,0);
 let r=Math.random()*total;
 for(const v of weighted){r-=v.w;if(r<=0)return v.x;}return pool[pool.length-1];}
function favoritesOnly(){return mode==='favorites';}
function rationale(art){
 if(mode==='favorites')return 'Saved to Favorites';
 if(mode==='random')return 'Random discovery';
 if(mode==='fresh')return 'New batch';
 if(mode==='personal'||mode==='similar'){
  const match=tasteRanking(mode).find(result=>result.art.id===art.id);
  if(match)return 'Related to '+match.anchor.title;
 }
 return art.topic;
}
function setFavorite(a=current()){
 if(!a)return;
 if(favorites.has(a.id))favorites.delete(a.id);
 else{favorites.set(a.id,a);dislikes.delete(a.id);save(K.dislikes,[...dislikes.values()]);}
 save(K.likes,[...favorites.values()]);
 if(mode==='favorites'&&!favorites.size){mode='discover';feedFilters={};save(K.mode,mode);}
 plannedNext=null;updateUI();
}
function importFavorites(incoming){
 const merged=new Map(favorites);
 for(const art of incoming){
  const item=normalize(art);
  if(item&&!merged.has(item.id))merged.set(item.id,item);
 }
 const imported=merged.size-favorites.size;
 if(!imported)return 0;
 localStorage.setItem(K.likes,JSON.stringify([...merged.values()]));
 for(const [id,item] of merged){
  if(!favorites.has(id)){collection.set(id,item);dislikes.delete(id);}
  favorites.set(id,item);
 }
 save(K.dislikes,[...dislikes.values()]);
 tasteCache=null;plannedNext=null;updateUI();
 return imported;
}
function setDislike(){const a=current();
 if(dislikes.has(a.id))dislikes.delete(a.id);
 else{dislikes.set(a.id,{id:a.id,artist:a.artist,topic:a.topic});favorites.delete(a.id);save(K.likes,[...favorites.values()]);}
 save(K.dislikes,[...dislikes.values()]);
 if(mode==='favorites'&&!favorites.size){mode='discover';feedFilters={};save(K.mode,mode);}
 if(dislikes.has(a.id))refreshSelection();
 updateUI();
}
function refreshSelection(){
 plannedNext=null;
 const a=recommend();
 if(a)return visit(a.id);
 artStatus('No more works in this selection. Browse artwork to change the filters.');return false;
}
function randomWork(){
 const a=recommend(new Set(),'random',{});
 if(!a){artStatus('No other HD work is available. Scan sources for more.');return;}
 setFeed('random');visit(a.id);
}
/* Commit a navigation only after the candidate has passed a real high-resolution
 * image decode. The previous HD wallpaper remains visible while the next loads. */
let requestVersion=0,plannedNext=null,preloadTimer=0;

const rejected=new Map(),preloads=new Map();
function isRejected(id){const item=rejected.get(id);if(!item)return false;
 if(Date.now()-item.at<(item.permanent?1800000:90000))return true;rejected.delete(id);return false;}
function rejectArt(art,error){const msg=String(error?.message||error||'');
 rejected.set(art.id,{at:Date.now(),permanent:/composition|resolution|Object photography|image dimensions|unsuitable/i.test(msg),reason:msg});}

function artStatus(message){
 const label=find('#fv-art-discovery-status');if(label&&!scanActive)label.textContent=message;
 const status=/^No |could not load/i.test(message)?message:'';
 find('#fv-art-dock-status').textContent=status;
 find('#fv-art-view-status').textContent=status;
}
function imageTry(url,priority='auto'){
 return new Promise((resolve,reject)=>{const im=new Image();im.alt='';im.decoding='async';let settled=false;
  const done=(error,value)=>{if(settled)return;settled=true;clearTimeout(timer);im.onload=im.onerror=null;
   if(error){im.removeAttribute('src');reject(error);}else resolve(value);};
  const timer=setTimeout(()=>done(Error('Image request timed out')),6500);
  if('fetchPriority' in im)im.fetchPriority=priority;
  im.onload=async()=>{try{if(im.decode)await im.decode();done(null,im);}catch(_){if(im.naturalWidth)done(null,im);else done(Error('Image decoding failed'));}};
  im.onerror=()=>done(Error('Image request failed'));im.src=url;
 });
}
async function verifiedImage(art,fullscreen=false,priority='auto'){
 const key=`${art.id}:${fullscreen?'full':'wall'}:${Math.round(innerWidth/200)}:${Math.round(innerHeight/200)}`;
 if(preloads.has(key))return preloads.get(key);
 const promise=(async()=>{
  if(!fitsArtView(art,fullscreen))throw Error(fullscreen?'Artwork unsuitable for fullscreen':'Artwork unsuitable for wallpaper composition');
  let lastError=Error('No museum image available'),fallback=null;
  for(const url of uniqueUrls(art,fullscreen)){
   try{const img=await imageTry(url,priority),check=quality.check(art,img.naturalWidth,img.naturalHeight);
    const fullResolution=Math.min(img.naturalWidth,img.naturalHeight)>=700&&Math.max(img.naturalWidth,img.naturalHeight)>=1500;
    if(fullscreen&&!fullResolution&&Math.min(img.naturalWidth,img.naturalHeight)>=300&&Math.max(img.naturalWidth,img.naturalHeight)>=600
      &&(!fallback||img.naturalWidth*img.naturalHeight>fallback.img.naturalWidth*fallback.img.naturalHeight))fallback={img,check,art,preview:true};
    if(fullscreen?!fullResolution:!fitsWallpaper(art,img.naturalWidth,img.naturalHeight)){lastError=Error(fullscreen?'Artwork is below display resolution':check.reason);continue;}
    return {img,check,art};
   }catch(e){lastError=e;}
  }
  if(fallback)return fallback;
  throw lastError;
 })();
 preloads.set(key,promise);if(preloads.size>3)preloads.delete(preloads.keys().next().value);
 promise.catch(()=>{if(preloads.get(key)===promise)preloads.delete(key);});
 return promise;
}
function fitWallpaper(img,art){
 if(!img)return;
 const keepComposition=art.id===fullscreenWallpaperId||(innerWidth<700&&innerHeight>innerWidth);
 img.classList.toggle('fv-art-wall-contained',keepComposition&&
  !quality.check(art,art.imageWidth,art.imageHeight).ok);
}
// Only successfully decoded wallpapers enter this small offline collection.
function wallpaperStore(){
 return new Promise((resolve,reject)=>{
  const open=indexedDB.open('fervor-rendered-wallpapers',1);
  open.onupgradeneeded=()=>open.result.createObjectStore('works',{keyPath:'id'});
  open.onsuccess=()=>resolve(open.result);open.onerror=()=>reject(open.error);
 });
}
async function cacheWallpaper(image,art){
 if(image.src.startsWith('blob:')||!normalize(art))return;
 try{
  const response=await fetch(image.currentSrc||image.src,{cache:'force-cache',credentials:'omit'});
  if(!response.ok)return;
  const blob=await response.blob();
  if(!blob.type.startsWith('image/')||blob.size>16*1024*1024)return;
  const db=await wallpaperStore(),tx=db.transaction('works','readwrite'),works=tx.objectStore('works');
  tx.oncomplete=tx.onabort=()=>db.close();
  works.put({id:art.id,art,blob,shown:Date.now()});
  const all=works.getAll();
  all.onsuccess=()=>all.result.sort((a,b)=>b.shown-a.shown).slice(3).forEach(row=>works.delete(row.id));
 }catch(_){/* The live gallery also works when a provider disallows caching. */}
}
async function restoreWallpaper(version,rotate=false){
 try{
  const db=await wallpaperStore();
  const rows=await new Promise((resolve,reject)=>{
   const req=db.transaction('works').objectStore('works').getAll();
   req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
  }).finally(()=>db.close());
  const candidates=rows.filter(row=>!dislikes.has(row.id)&&(!favoritesOnly()||favorites.has(row.id))&&row.id!==wallImage?.dataset.artId);
  const preferred=candidates.filter(row=>row.id!==lastSelected);
  const start=Math.floor(Math.random()*(preferred.length||candidates.length));
  const pool=preferred.length?preferred:candidates;
  const ordered=[...pool.slice(start),...pool.slice(0,start)];
  for(const row of ordered){
   const art=normalize(row.art);if(!art||row.id!==art.id||!(row.blob instanceof Blob))continue;
   const url=URL.createObjectURL(row.blob),img=new Image();
   try{
    img.src=url;await img.decode();
    if(version!==requestVersion||(!rotate&&wallImage)){URL.revokeObjectURL(url);return false;}
    collection.set(row.id,art);selected=row.id;save(K.selected,selected);displayWallpaper(img,art);updateUI();return true;
   }catch(_){URL.revokeObjectURL(url);}
  }
 }catch(_){}
 return false;
}
function displayWallpaper(image,art){
 if(image===wallImage){fitWallpaper(image,art);return;}
 // The decode cache can still hold an image participating in a crossfade.
 const img=image.isConnected?image.cloneNode():image;
 img.dataset.artId=art.id;
 img.className='fv-art-wall-incoming';img.alt='';wall.appendChild(img);
 fitWallpaper(img,art);
 const old=wallImage;wallImage=img;
 requestAnimationFrame(()=>requestAnimationFrame(()=>{
  if(old&&old!==img&&old.src.startsWith('blob:'))setTimeout(()=>URL.revokeObjectURL(old.src),650);
  if(img===wallImage&&img.complete&&img.naturalWidth){
   paintedArt=art;document.getElementById('fervor-bay')?.style.setProperty('--bay-wallpaper','url('+JSON.stringify(img.currentSrc||img.src)+')');updateUI();void cacheWallpaper(img,art);
  }
  img.classList.add('fv-art-wall-current');
  if(old&&old!==img){old.classList.remove('fv-art-wall-current');old.classList.add('fv-art-wall-previous');setTimeout(()=>old.remove(),620);}
 }));
}
function scheduleNext(){clearTimeout(preloadTimer);plannedNext=null;
 const conn=navigator.connection||navigator.mozConnection||navigator.webkitConnection;
 if(conn?.saveData||/2g/.test(conn?.effectiveType||'')||!document.body.classList.contains('fv-theme-art')||viewerOpen)return;
 preloadTimer=setTimeout(()=>{if(!document.body.classList.contains('fv-theme-art'))return;
  const art=recommend();if(!art)return;plannedNext=art.id;
  verifiedImage(art,false,'low').catch(e=>{rejectArt(art,e);if(plannedNext===art.id)plannedNext=null;});
 },1200);
}
async function navigate(id,{record=true,historyIndex=null,retry=true,fullscreenOnly=false,keepComposition=false,canCommit=()=>true}={}){
 if(!collection.has(id))return false;
 const useFullscreenImage=fullscreenOnly||viewerOpen||keepComposition;
 stopWallpaperTimer();wallpaperNavigation=true;
 const myVersion=++requestVersion,seen=new Set(),navigationStart=Date.now();
 if(!wallImage&&!navigator.onLine&&!useFullscreenImage){
  const restored=await restoreWallpaper(myVersion);
  if(myVersion===requestVersion){wallpaperNavigation=false;scheduleWallpaper();}
  return restored;
 }
 artStatus('Checking image resolution and composition…');
 for(let tries=0;tries<Math.min(8,collection.size)&&Date.now()-navigationStart<24000;tries++){
  const art=collection.get(id);seen.add(id);
  try{const good=await verifiedImage(art,useFullscreenImage,'high');
   if(myVersion!==requestVersion)return false;
   if(!canCommit()){wallpaperNavigation=false;scheduleWallpaper();return false;}
   if(selected!==id){narration.stop();viewerNarration.setStatus('');homeNarration.setStatus('');}
   selected=id;
   const key=index.identity(art);seenWorks.delete(key);seenWorks.add(key);
   while(seenWorks.size>2500)seenWorks.delete(seenWorks.values().next().value);
   save(K.seen,[...seenWorks]);
   art.aspect=good.img.naturalWidth/good.img.naturalHeight;
   art.imageWidth=good.img.naturalWidth;art.imageHeight=good.img.naturalHeight;
   art.pixels=`${art.imageWidth.toLocaleString()} × ${art.imageHeight.toLocaleString()}`;
   if(record){history=history.slice(0,historyCursor+1);if(history[historyCursor]!==id)history.push(id);historyCursor=history.length-1;}
   else if(historyIndex!==null)historyCursor=historyIndex;
   else history[historyCursor]=id;
   fullscreenWallpaperId=useFullscreenImage?id:null;
   save(fullscreenWallpaperKey,useFullscreenImage?art:null);
   save(K.selected,id);
   displayWallpaper(good.img,art);
   updateUI();resetZoom();
   artStatus(`${good.preview?'Available museum image':'HD artwork'} · ${good.img.naturalWidth.toLocaleString()} × ${good.img.naturalHeight.toLocaleString()} · ${art.provider}`);
   if(viewerOpen)showViewerImage(good.img,art);
   else if(fullscreenOnly)openViewer(null,false);
   scheduleNext();if(viewerOpen&&slideshow)scheduleSlideshow();
   wallpaperNavigation=false;scheduleWallpaper();return true;
  }catch(e){if(myVersion!==requestVersion)return false;
   if(!canCommit()){wallpaperNavigation=false;scheduleWallpaper();return false;}
   if(id===selected&&wallImage?.dataset.artId===id&&wallImage.naturalWidth){
    wallpaperNavigation=false;scheduleWallpaper();
    if(viewerOpen)showViewerImage(wallImage,art);
    artStatus('HD image could not load. Showing the available museum image.');
    return true;
   }
   rejectArt(art,e);
   if(!retry||favoritesOnly()||fullscreenOnly)break;
   const alternate=(!wallImage&&id===FEATURED_ID&&!seen.has(FEATURED_BACKUP))?collection.get(FEATURED_BACKUP):recommend(seen);if(!alternate)break;id=alternate.id;
  }
 }
 if(myVersion===requestVersion){wallpaperNavigation=false;scheduleWallpaper();artStatus('No suitable HD image could load. Try another artwork.');
  if(!wallImage&&await restoreWallpaper(myVersion))return true;
 }
 return false;
}
function visit(id,record=true){return navigate(id,{record});}
function stepFavorite(direction){
 const ids=index.sorted(feedItems('favorites',feedFilters).filter(art=>fitsArtView(art)),feedSort).map(art=>art.id);
 if(!ids.length||(ids.length===1&&ids[0]===selected))return;
 const position=ids.indexOf(selected);
 const nextIndex=position<0?0:(position+direction+ids.length)%ids.length;
 return navigate(ids[nextIndex],{retry:false});
}
function next(){
 if(favoritesOnly())return stepFavorite(1);
 if(historyCursor<history.length-1)return navigate(history[historyCursor+1],{record:false,historyIndex:historyCursor+1,keepComposition:true});
 const id=plannedNext;
 plannedNext=null;
 const art=(id&&collection.get(id))||recommend();
 if(art)return navigate(art.id);
 artStatus('No HD artworks in this selection. Browse artwork for more.');
}
function canRotateWallpaper(){
 return wallpaperSeconds>0&&!wallpaperNavigation&&!document.hidden&&!home.hidden&&!viewerOpen&&!browser.open&&!infoOpen&&
  document.body.classList.contains('fv-theme-art')&&document.body.classList.contains('fervor-home-open')&&
  !home.matches('.fv-arcade-active,.fv-choice-open,.fv-home-panel-open');
}
function stopWallpaperTimer(){
 clearTimeout(wallpaperTimer);wallpaperTimer=0;
}
function scheduleWallpaper(){
 if(!canRotateWallpaper()){stopWallpaperTimer();return;}
 if(wallpaperTimer)return;
 wallpaperTimer=setTimeout(()=>{
  wallpaperTimer=0;
  if(!canRotateWallpaper())return;
  if(!navigator.onLine){
   restoreWallpaper(++requestVersion,true).finally(scheduleWallpaper);
  }else if(!next())scheduleWallpaper();
 },wallpaperSeconds*1000);
}
const wallpaperSelect=find('#fv-art-wallpaper-interval',bar);
const wallpaperOptions=find('#fv-art-wallpaper-options',bar);
wallpaperSelect.value=String(wallpaperSeconds);
wallpaperSelect.addEventListener('change',()=>{
 wallpaperSeconds=Number(wallpaperSelect.value);
 save(wallpaperKey,wallpaperSeconds);stopWallpaperTimer();scheduleWallpaper();
});
function showWallpaperOptions(show){
 wallpaperOptions.hidden=!show;
 find('[data-art="wallpaper"]',bar).setAttribute('aria-expanded',String(show));
}
const wallpaperObserver=new MutationObserver(scheduleWallpaper);
wallpaperObserver.observe(home,{attributes:true,attributeFilter:['hidden','class']});
wallpaperObserver.observe(document.body,{attributes:true,attributeFilter:['class']});
function previous(){
 if(favoritesOnly()){stepFavorite(-1);return;}
 if(historyCursor>0){navigate(history[historyCursor-1],{record:false,historyIndex:historyCursor-1,retry:false,keepComposition:true});return;}
 const art=recommend(new Set([selected]));
 if(art)visit(art.id);
}
function feedItems(feed,filters={}){
 const items=feed==='favorites'?[...favorites.values()]:
  feed==='contemporary'?[...collection.values()].filter(art=>index.inPeriod(art,'2000+')):
  feed==='modern'?[...collection.values()].filter(art=>art.id.startsWith('mia:')):
  feed==='fresh'?[...freshIds].map(id=>collection.get(id)).filter(Boolean):
  feed==='personal'||feed==='similar'?tasteRanking(feed).map(result=>result.art):[...collection.values()];
 return (feed==='favorites'?items:index.unique(items)).filter(art=>!dislikes.has(art.id)&&index.matches(art,filters));
}
function setFeed(next,filters={},sort='recent'){
 mode=next;feedFilters={...filters};feedSort=sort;plannedNext=null;
 history=[selected];historyCursor=0;save(K.mode,mode);updateUI();
}
function browserFilters(){
 return {query:find('#fv-art-query',browser).value.trim(),genre:find('#fv-art-genre',browser).value,style:find('#fv-art-style',browser).value,period:find('#fv-art-period',browser).value};
}
function syncFilter(select,values,label){
 const value=select.value,unique=[...new Set(values)].filter(Boolean).sort((a,b)=>a.localeCompare(b));
 const key=JSON.stringify(unique);if(select.dataset.options===key)return;
 select.dataset.options=key;select.replaceChildren(new Option(label,''),...unique.map(entry=>new Option(entry,entry)));
 if(unique.includes(value))select.value=value;
}
function previewImage(art){
 const chicago=art.src.match(/^(https:\/\/[^/]+\/iiif\/2\/[^/]+)\/full\//i);
 return chicago?chicago[1]+'/full/400,/0/default.jpg':art.thumb||(art.provider==='Cleveland Museum of Art'?art.fallback:art.src);
}
function browseItems(){
 const order=find('#fv-art-sort',browser).value;
 const works=feedItems(browserMode,browserFilters());
 if(order==='match'&&(browserMode==='personal'||browserMode==='similar')){
  const ids=new Set(works.map(art=>art.id));
  return index.diversify(tasteRanking(browserMode).filter(x=>ids.has(x.art.id))).map(x=>x.art);
 }
 return index.sorted(works,order);
}
function renderBrowser(){
 if(!browser.open)return;
 const base=feedItems(browserMode),labels=base.map(index.labels);
 syncFilter(find('#fv-art-genre',browser),labels.map(x=>x.genre),'All genres');
 syncFilter(find('#fv-art-style',browser),labels.flatMap(x=>x.styles),'All styles');
 const items=browserMode==='fresh'&&freshPending?[]:browseItems(),list=find('.fv-browse-grid',browser);
 const ranking=new Map(tasteRanking(browserMode==='similar'?'similar':'personal').map(x=>[x.art.id,x.anchor]));
 const key=JSON.stringify([browserMode,similarReference?.id,items.slice(0,browserLimit).map(x=>x.id),[...favorites.keys()],selected]);
 if(list.dataset.key!==key){
  list.dataset.key=key;
  const cards=items.slice(0,browserLimit).map(art=>{
   const card=document.createElement('article');card.className='fv-browse-card';
   const button=document.createElement('button');button.type='button';button.className='fv-browse-art';button.dataset.artworkId=art.id;
   button.setAttribute('aria-current',art.id===selected?'true':'false');
   const img=new Image();img.alt='';img.loading='lazy';img.decoding='async';img.referrerPolicy='no-referrer';
   img.addEventListener('error',()=>{img.hidden=true;},{once:true});
   img.src=previewImage(art);
   const frame=document.createElement('span');frame.className='fv-browse-image';frame.append(img);
   const title=document.createElement('strong');title.textContent=displayArtTitle(art.title);
   const credit=document.createElement('small');credit.textContent=[art.artist,art.date].filter(Boolean).join(' · ');
   button.append(frame,title,credit);
   const related=(browserMode==='personal'||browserMode==='similar')&&ranking.get(art.id);
   if(related){const why=document.createElement('small');why.className='fv-browse-match';why.textContent='Related to '+related.title;button.append(why);}
   const favorite=document.createElement('button');favorite.type='button';favorite.className='fv-browse-like';favorite.dataset.likeId=art.id;
   favorite.innerHTML=viewerIcon('heart');const liked=favorites.has(art.id);
   favorite.setAttribute('aria-pressed',String(liked));favorite.setAttribute('aria-label',(liked?'Remove from Favorites: ':'Save to Favorites: ')+art.title);
   const similar=document.createElement('button');similar.type='button';similar.className='fv-browse-similar';similar.dataset.similarId=art.id;
   similar.innerHTML=viewerIcon('similar')+'<span>More like this</span>';similar.setAttribute('aria-label','More like '+art.title);
   const actions=document.createElement('div');actions.className='fv-browse-card-actions fv-view-group';
   actions.append(favorite,similar);card.append(button,actions);return card;
  });
  list.replaceChildren(...cards);
 }
 find('[data-browse-action="retry"]',browser).hidden=!retryWork;
 find('#fv-art-browser-title',browser).textContent=browserMode==='similar'&&similarReference?'More like '+displayArtTitle(similarReference.title):'Browse artwork';
 find('#fv-art-counter',browser).textContent=`${items.length} ${items.length===1?'work':'works'}`;
 find('#fv-art-browser-status',browser).textContent=browserMessage||(!items.length?(browserMode==='favorites'&&!favorites.size?'Save a work with the heart to see it here.':browserMode==='fresh'&&!freshIds.size?'Select Get a fresh batch to look for works outside your current catalog.':browserMode==='modern'?'Use Find more modern art to load from the Minneapolis Institute of Art.':browserMode==='personal'&&!favorites.size?'Heart an artwork to start your recommendations.':
  (browserMode==='personal'||browserMode==='similar')?'No close matches in the current catalog. Try a fresh batch.':'No works match these filters.'):'');
 find('[data-browse-action="more"]',browser).hidden=items.length<=browserLimit;
 find('[data-browse-action="more-modern"]',browser).hidden=browserMode!=='modern';
 find('[data-browse-action="more-contemporary"]',browser).hidden=browserMode!=='contemporary';
 find('[data-browse-action="random"]',browser).disabled=!items.length;
 find('[data-browse-action="refresh"]',browser).disabled=freshPending;
 find('[data-browse-action="scan"]',browser).disabled=scanActive;
 for(const button of browser.querySelectorAll('[data-browse-mode]'))button.setAttribute('aria-pressed',String(browserMode===button.dataset.browseMode));
}
function clearBrowserFilters(){
 for(const id of ['fv-art-query','fv-art-genre','fv-art-style','fv-art-period'])find('#'+id,browser).value='';
}
function chooseBrowserMode(next){
 browserRequest++;retryWork=null;
 browserMode=next;browserLimit=24;browserMessage='';clearBrowserFilters();
 const sort=find('#fv-art-sort',browser),ranked=next==='personal'||next==='similar';
 sort.options[0].disabled=!ranked;sort.value=ranked?'match':next==='contemporary'?'year-desc':'recent';
 renderBrowser();
 if(next==='modern'&&!feedItems(next).length)loadMoreModern();
 if(next==='contemporary'&&!feedItems(next).length)loadMoreContemporary();
}
function openBrowser(feed,trigger){
 if(browser.open)return;
 browserTrigger=trigger;
 (viewerOpen?viewer:document.body).append(browser);
 browser.showModal();scheduleWallpaper();
 chooseBrowserMode(['favorites','fresh','personal','similar','modern','contemporary'].includes(feed)?feed:'discover');
 find('#fv-art-browser-title',browser).focus({preventScroll:true});
 wakeViewer();
}
function openSimilar(art,trigger){
 if(!art)return;
 similarReference=art;find('[data-browse-mode="similar"]',browser).hidden=false;
 if(browser.open)chooseBrowserMode('similar');
 else openBrowser('similar',trigger);
}
function closeBrowser(focus=true){
 if(!browser.open)return;
 browserRequest++;retryWork=null;browser.close();scheduleWallpaper();
 if(focus&&browserTrigger?.isConnected)browserTrigger.focus({preventScroll:true});
 browserTrigger=null;wakeViewer();if(slideshow)scheduleSlideshow();
}
async function chooseWork(art,feed=browserMode){
 if(!art)return;
 const request=++browserRequest;retryWork=null;
 const filters=browserFilters(),activeMode=browserMode,sort=find('#fv-art-sort',browser).value;
 browserMessage='Loading artwork…';renderBrowser();
 const loaded=await navigate(art.id,{retry:false,fullscreenOnly:art.id.startsWith('mia:')&&!quality.known(art),canCommit:()=>request===browserRequest});
 if(request!==browserRequest)return;
 if(loaded){setFeed(feed,filters,sort);if(browser.open&&activeMode===browserMode)closeBrowser();}
 else if(browser.open&&activeMode===browserMode){browserMessage='This museum image could not load. Retry or select another work.';retryWork=art;renderBrowser();}
}
async function freshBatch(){
 if(freshPending)return;
 freshPending=true;
 const known=new Set([...collection.values()].map(index.identity));
 for(const key of seenWorks)known.add(key);
 chooseBrowserMode('fresh');
 browserMessage='Looking for works outside your current collection…';renderBrowser();
 try{
  // If a background scan is under way, let it contribute discoveries first.
  if(scanJob)await scanJob;
  let added=index.unused(index.unique([...collection.values()]),known);
  if(added.length<12){
   await scanMuseum(true);
   added=index.unused(index.unique([...collection.values()]),known);
  }
  if(added.length){
   freshIds=new Set(added.map(art=>art.id));save(K.fresh,[...freshIds]);
   browserMessage=`${added.length} new works from the sources. Choose a work to browse this batch.`;
  }else browserMessage='The sources returned no new works this time. Try another scan later.';
 }finally{freshPending=false;renderBrowser();}
}
browser.addEventListener('click',e=>{
 const target=e.target.closest('button');if(!target)return;
 if(target.id==='fv-art-browser-close')return closeBrowser();
 if(target.dataset.browseMode)return chooseBrowserMode(target.dataset.browseMode);
 if(target.dataset.artworkId)return chooseWork(collection.get(target.dataset.artworkId));
 if(target.dataset.similarId){
  openSimilar(collection.get(target.dataset.similarId),target);
  find('#fv-art-browser-title',browser).focus({preventScroll:true});return;
 }
 if(target.dataset.likeId){
  const selectedId=target.dataset.likeId;setFavorite(collection.get(selectedId));
  const button=[...browser.querySelectorAll('[data-like-id]')].find(node=>node.dataset.likeId===selectedId);
  (button||find('#fv-art-query',browser)).focus({preventScroll:true});return;
 }
 switch(target.dataset.browseAction){
  case 'random':{const results=browseItems(),others=results.filter(art=>art.id!==selected),items=others.length?others:results,unseen=index.unused(items,seenWorks);const pool=unseen.length?unseen:items;chooseWork(pool[Math.floor(Math.random()*pool.length)],browserMode==='discover'?'random':browserMode);break;}
  case 'refresh':freshBatch();break;
  case 'more':browserLimit+=24;renderBrowser();break;
  case 'scan':scanMuseum(true);break;
  case 'clear-dislikes':dislikes.clear();save(K.dislikes,[]);updateUI();artStatus('Dislikes cleared.');break;
 }
});
browser.addEventListener('cancel',event=>{event.preventDefault();closeBrowser();});
browser.addEventListener('input',event=>{
 if(event.target.matches('#fv-art-query,#fv-art-genre,#fv-art-style,#fv-art-period,#fv-art-sort')){
  browserLimit=24;browserMessage='';renderBrowser();
 }
});
const detailsById=new Map();
const detailsWithoutDescription=new WeakSet();
const viewerContext=find('#fv-art-viewer-context',viewer);
const viewerListen=find('[data-view="listen"]',viewer);
const homeListen=find('.fv-art-listen',info);
const detailsListen=find('.fv-art-listen',viewerContext);
const fullscreenVoiceStatus=find('#fv-art-view-voice-status',viewer);
const homeVoiceStatus=find('.fv-art-voice-status',info);
const viewerVoiceStatus=find('.fv-art-voice-status',viewerContext);
const homeNarration={
 setActive:playing=>{homeListen.textContent=playing?'Stop':'Listen';},
 setStatus:message=>{homeVoiceStatus.textContent=message;}
};
const viewerNarration={
 setActive:playing=>{
  detailsListen.textContent=playing?'Stop':'Listen';
  updateViewerButton('listen',playing?'Stop narration':'Listen to artwork description',undefined,playing?'stop':'sound');
 },
 setStatus:message=>{
  fullscreenVoiceStatus.textContent=viewerInfoOpen?'':message;
  viewerVoiceStatus.textContent=message;
 }
};
function metadataURL(art){
 const [provider,id]=art.id.split(':');
 if(!id||!/^\d+(?:\.\d+)?$/.test(id))return '';
 if(provider==='cma')return 'https://openaccess-api.clevelandart.org/api/artworks/'+id;
 if(provider==='met')return 'https://collectionapi.metmuseum.org/public/collection/v1/objects/'+id;
 if(provider==='mia')return 'https://search.artsmia.org/id/'+id;
 if(provider==='aic')return 'https://api.artic.edu/api/v1/artworks/'+id+'?fields=dimensions,medium_display,description,short_description';
 return '';
}
function updateNarrationAvailability(art){
 const available=Boolean(art.title||art.sourceDescription||metadataURL(art));
 for(const button of [homeListen,detailsListen,viewerListen]){
  button.disabled=!available;
  button.title=available?(button===viewerListen?shortcutTitle('listen',button.getAttribute('aria-label')):'Listen to the museum’s description'):
   'This record has no museum description available for narration';
 }
}
function applyArtworkFacts(panel,art){
 find('.fv-art-medium',panel).textContent=art.material||art.medium||'Unlisted';
 find('.fv-art-size',panel).textContent=art.dimensions||'Size unavailable';
 const description=find('.fv-art-description',panel);
 description.textContent=art.sourceDescription||art.context||'See the museum record for more about this work.';
}
function loadArtworkDetails(art){
 const url=metadataURL(art);if(!url)return;
 let pending=detailsById.get(art.id);
 if(art.id.startsWith('mia:')&&art.sourceDescription)return;
 if(!pending){
  pending=getJSON(url,4800).then(result=>{
   const item=result.data||result;
   art.dimensions=workDimensions(item)||art.dimensions;
   art.material=plain(item.medium_display||item.technique||item.medium||'')||art.material;
   const description=sourceText(item.description||item.short_description||item.text);
   if(description){art.sourceDescription=description;art.context=description;}
   else if(!art.sourceDescription)detailsWithoutDescription.add(art);
  });
  detailsById.set(art.id,pending);
  if(detailsById.size>60)detailsById.delete(detailsById.keys().next().value);
  pending.catch(()=>{if(detailsById.get(art.id)===pending)detailsById.delete(art.id);});
 }
 pending.then(()=>{
  if(current().id!==art.id)return;
  applyArtworkFacts(info,art);applyArtworkFacts(viewerContext,art);
  updateNarrationAvailability(art);
 }).catch(()=>{});
 return pending;
}
function fillContext(panel,art){
 find('h3',panel).textContent=displayArtTitle(art.title,Infinity);
 find('.fv-art-byline',panel).textContent=[displayArtArtist(art.artist),art.date,art.collection].filter(Boolean).join(' · ');
 applyArtworkFacts(panel,art);
 const anchor=find('.fv-art-context-actions a',panel),source=safeUrl(art.source);
 if(source)anchor.href=source;else anchor.removeAttribute('href');
 anchor.hidden=!source;
 find('.fv-art-image-spec',panel).textContent=[art.license,art.pixels?art.pixels+' pixels':''].filter(Boolean).join(' · ');
}
function toggleNarration(controls){
 const art=current();
 if(controls===viewerNarration)stopSlideshow();
 narration.toggle(controls,()=>art.sourceDescription||
  Promise.resolve(loadArtworkDetails(art)).catch(()=>{}).then(()=>art.sourceDescription||[displayArtTitle(art.title,Infinity),displayArtArtist(art.artist),art.date,art.collection,art.material||art.medium].filter(Boolean).join('. ')));
}
homeListen.onclick=()=>toggleNarration(homeNarration);
detailsListen.onclick=viewerListen.onclick=()=>toggleNarration(viewerNarration);
function displayArtArtist(value){
 return plain(value).replace(/^(unknown artist)(?:\s+\1)+$/i,'$1');
}
function displayArtTitle(value,limit=100){
 const title=plain(value).replace(/\.(?:jpe?g|tiff?|png|webp)(?:\s*\(.*?\))?$/i,'').replace(/[_]+/g,' ').trim();
 if(title.length<=limit)return title;
 const start=title.slice(0,94),end=start.lastIndexOf(' ');
 return (end>=64?start.slice(0,end):start).trim()+'…';
}
function updateUI(){const art=current(),liked=favorites.has(art.id),disliked=dislikes.has(art.id);document.body.dataset.fvArtTone=art.tone||'dark';
 const feedName={personal:'For You',similar:'Similar',favorites:'Favorites',random:'Random',fresh:'New batch',discover:'Discover',modern:'Modern Art',contemporary:'2000s+'}[mode];
 find('#fv-art-title').textContent=displayArtTitle(art.title);find('#fv-art-title').title=art.title;
 find('#fv-art-category').textContent=[feedName,index.labels(art).genre].join(' · ');
 const byline=[displayArtArtist(art.artist),art.date].filter(Boolean).join(' · ');
 const credit=[byline,art.collection].filter(Boolean).join(' · '),source=safeUrl(art.source);
 find('#fv-art-mini-title').textContent=paintedArt?displayArtTitle(paintedArt.title):'';
 find('#fv-art-mini-credit').textContent=paintedArt?[displayArtArtist(paintedArt.artist),paintedArt.date,paintedArt.collection].filter(Boolean).join(' · '):'';
 for(const id of ['#fv-art-title','#fv-art-credit'])find(id).hidden=!paintedArt;
 const museum=find('#fv-art-credit a'),museumName=art.collection||'Museum record';
 find('#fv-art-credit span').textContent=source?(byline?byline+' · ':''):credit;
 museum.textContent=museumName;museum.hidden=!source;
 if(source)museum.href=source;else museum.removeAttribute('href');
 find('#fv-art-reason').textContent=mode==='personal'||mode==='similar'?rationale(art):[art.medium,...index.labels(art).styles].filter(Boolean).join(' · ');
 find('#fv-art-full-title').textContent=displayArtTitle(art.title);find('#fv-art-full-title').title=art.title;find('#fv-art-full-credit').textContent=credit;
 const feedList=index.sorted(feedItems(mode,feedFilters),feedSort),position=feedList.findIndex(x=>x.id===art.id);
 for(const feed of ['discover','personal'])find(`[data-view="${feed}"]`,viewer).setAttribute('aria-pressed',String(mode===feed));
 find('#fv-art-home-progress').textContent=position>=0?`${position+1} / ${feedList.length} · ${feedName}`:feedName;
 find('#fv-art-full-feed').hidden=mode==='discover'||mode==='personal';
 find('#fv-art-full-feed').textContent=feedName+(['favorites','fresh'].includes(mode)&&position>=0?` · ${position+1} of ${feedList.length}`:'');
 find('#fv-art-favorite-count').textContent=String(favorites.size);
 find('[data-art="favorites"]',bar).setAttribute('aria-label',`Browse Favorites (${favorites.size})`);
 for(const [action,on,label] of [['favorite',liked,liked?'Remove from Favorites':'Favorite'],['dislike',disliked,disliked?'Undo dislike':'Dislike']]){
  for(const button of home.querySelectorAll(`[data-art="${action}"]`)){
   button.setAttribute('aria-pressed',String(on));button.setAttribute('aria-label',label);button.title=label;
  }
  updateViewerButton(action,label,on);
 }
 updatePuzzleAction(art);
 fillContext(info,art);fillContext(viewerContext,art);updateNarrationAvailability(art);
 if(infoOpen||viewerInfoOpen)loadArtworkDetails(art);
 if(viewerOpen)viewerNotes.showArtwork(art);
 renderBrowser();}

let viewerTrigger=null,viewerVersion=0,puzzleStartVersion=0,puzzleLoading=false,slideshow=false,slideshowTimer=0,viewerIdleTimer=0,viewerSettings=false;
function updateViewerButton(action,label,pressed,icon){
 const button=find(`[data-view="${action}"]`,viewer);
 button.setAttribute('aria-label',label);
 button.title=shortcutTitle(action,label);
 find('[data-view-label]',button).textContent=label;
 if(pressed!==undefined)button.setAttribute('aria-pressed',String(pressed));
 if(icon)find('svg',button).outerHTML=viewerIcon(icon);
}
function updatePuzzleAction(art=current()){
 const progress=window.FervorArtPuzzle?.savedProgress(art.id);
 const inProgress=progress&&progress.fitted<progress.count;
 const label=inProgress?'Resume puzzle':progress?'View puzzle':'Puzzle';
 updateViewerButton('puzzle',label);
 const shortcut=find('[data-art="resume-puzzle"]',bar);
 shortcut.hidden=!progress||!favoritesOnly()||!favorites.has(art.id);
 if(progress){
  shortcut.textContent=label;
  shortcut.title=`${progress.fitted} of ${progress.count} pieces fitted · ${progress.joined} ${progress.joined===1?"join":"joins"}`;
  const button=find('[data-view="puzzle"]',viewer);
  button.title=shortcutTitle('puzzle',shortcut.title);
  button.setAttribute('aria-label',`${label}, ${progress.fitted} of ${progress.count} pieces fitted`);
 }
}
function stopSlideshow(){
 slideshow=false;
 clearTimeout(slideshowTimer);
 updateViewerButton('slideshow','Play slideshow',false,'play');
}
function scheduleSlideshow(){clearTimeout(slideshowTimer);if(!slideshow||!viewerOpen||document.hidden)return;
 slideshowTimer=setTimeout(()=>{if(!viewerOpen||!slideshow)return;
  if(zoom>1||viewerInfoOpen||viewerSettings||browser.open||pointers.size){scheduleSlideshow();return;}
  next();scheduleSlideshow();
 },slideshowMs);
}
function toggleSlideshow(){
 slideshow=!slideshow;
 updateViewerButton('slideshow',slideshow?'Pause slideshow':'Play slideshow',slideshow,slideshow?'pause':'play');
 scheduleSlideshow();
}
function wakeViewer(){
 if(!viewerOpen)return;
 viewer.classList.remove('fv-art-idle');
 clearTimeout(viewerIdleTimer);
 if(viewerNotes.editing||viewerInfoOpen||viewerSettings||browser.open||controlsPinned||puzzleLoading||moreOpen)return;
 viewerIdleTimer=setTimeout(()=>{
  if(window.FervorArtPuzzle?.active())return;
  const toolbar=find('.fv-art-gallery-bottom',viewer);
  if(viewerOpen&&!viewerInfoOpen&&!pointers.size&&!toolbar.matches(':hover')&&!toolbar.querySelector(':focus-visible')){
   viewer.classList.add('fv-art-idle');
  }
 },2300);
}
function showViewerImage(image,art){
 const old=fullImage;
 const next=new Image();
 next.alt=`${art.title}, ${art.artist}`;next.draggable=false;next.src=image.src;
 next.dataset.artId=art.id;next.id='fv-art-viewer-img';
 old.removeAttribute('id');old.classList.add('fv-art-viewer-previous');
 old.after(next);fullImage=next;
 const animate=old.dataset.artId&&old.dataset.artId!==art.id&&!matchMedia('(prefers-reduced-motion: reduce)').matches;
 if(animate){
  next.animate([{opacity:0},{opacity:1}],{duration:420,easing:'ease-in-out'});
  setTimeout(()=>old.remove(),440);
 }else old.remove();
 viewerNotes.position();
}
async function loadViewerImage(art){
 const version=++viewerVersion;
 const alreadyVisible=fullImage.dataset.artId===art.id;
 try{
  if(!alreadyVisible&&wallImage?.dataset.artId===art.id)showViewerImage(wallImage,art);
  const result=await verifiedImage(art,true,'high');
  if(version!==viewerVersion||!viewerOpen||current().id!==art.id)return;
  if(fullImage.src!==result.img.src&&(!alreadyVisible||result.img.naturalWidth>fullImage.naturalWidth))showViewerImage(result.img,art);
  if(result.preview)find('#fv-art-view-status',viewer).textContent='HD image is unavailable. Showing the available museum image.';
  const spec=find('.fv-art-image-spec',viewer);
  spec.textContent=[`Image: ${result.img.naturalWidth.toLocaleString()} × ${result.img.naturalHeight.toLocaleString()} pixels`,art.license].filter(Boolean).join(' · ');
 }catch(_){
  if(version===viewerVersion&&viewerOpen)find('#fv-art-view-status',viewer).textContent=
   fullImage.dataset.artId===art.id&&fullImage.naturalWidth?'HD image is unavailable. Showing the available museum image.':'This museum image is unavailable. Browse art to retry or choose a different work.';
 }
}
function loadImages(){if(!document.body.classList.contains('fv-theme-art'))return;
 navigate(current().id,{record:false,retry:true,keepComposition:selected===fullscreenWallpaperId});}
function toggleInfo(open){
 infoOpen=open;info.hidden=!open;bar.classList.toggle('fv-art-details-open',open);
 find('[data-art="info"]').setAttribute('aria-expanded',String(open));
 if(open)loadArtworkDetails(current());else{narration.stop(homeNarration);homeNarration.setStatus('');}
 scheduleWallpaper();
}
function toggleViewerInfo(open){
 if(open&&viewerSettings)setViewerSettings(false);
 viewerInfoOpen=open;
 viewer.classList.toggle('fv-art-info-open',open);
 find('#fv-art-viewer-context').hidden=!open;
 find('[data-view="info"]').setAttribute('aria-expanded',String(open));
 if(open)loadArtworkDetails(current());
 viewerNarration.setStatus(viewerVoiceStatus.textContent);
 wakeViewer();if(slideshow)scheduleSlideshow();
}
function refreshZoom(){viewer.style.setProperty('--fv-zoom',zoom.toFixed(3));viewer.style.setProperty('--fv-pan-x',Math.round(panX)+'px');viewer.style.setProperty('--fv-pan-y',Math.round(panY)+'px');find('#fv-art-zoom-status').textContent=`${Math.round(zoom*100)}%`;viewerNotes.position();}
function clampPan(){
 if(!fullImage.naturalWidth||!fullImage.naturalHeight){panX=0;panY=0;return;}
 const r=fullImage.naturalWidth/fullImage.naturalHeight,w=viewer.clientWidth,h=viewer.clientHeight;
 const size=fillScreen?Math.max:Math.min,baseW=size(w,h*r),baseH=baseW/r;
 const x=Math.max(0,(baseW*zoom-w)/2),y=Math.max(0,(baseH*zoom-h)/2);
 panX=Math.max(-x,Math.min(x,panX));panY=Math.max(-y,Math.min(y,panY));
}
function setZoom(z){zoom=Math.max(1,Math.min(5,z));clampPan();refreshZoom();if(slideshow)scheduleSlideshow();wakeViewer();}
function resetZoom(){zoom=1;panX=panY=0;refreshZoom();}
function setViewerSettings(open){
 if(open&&viewerInfoOpen)toggleViewerInfo(false);
 viewerSettings=open;find('#fv-art-view-options',viewer).hidden=!open;
 viewer.classList.toggle('fv-art-options-open',open);
 find('[data-view="settings"]',viewer).setAttribute('aria-expanded',String(open));
 wakeViewer();if(slideshow)scheduleSlideshow();
}
function syncViewerPreferences(){
 find('#fv-art-slide-interval',viewer).value=String(slideshowMs);
 find('#fv-art-view-fit',viewer).value=fillScreen?'fill':'fit';
 find('#fv-art-pin-controls',viewer).checked=controlsPinned;
 viewer.classList.toggle('fv-art-fill-screen',fillScreen);
}
viewer.addEventListener('change',event=>{
 const control=event.target;
 if(control.id==='fv-art-slide-interval')slideshowMs=Number(control.value);
 else if(control.id==='fv-art-view-fit'){fillScreen=control.value==='fill';resetZoom();}
 else if(control.id==='fv-art-pin-controls')controlsPinned=control.checked;
 else return;
 syncViewerPreferences();save(K.viewer,{interval:slideshowMs,pinned:controlsPinned,fill:fillScreen});
 wakeViewer();if(slideshow)scheduleSlideshow();
});
function openViewer(trigger,nativeFullscreen=true){
 if(viewerOpen||!document.body.classList.contains('fv-theme-art'))return;
 setArtMore(false);viewerTrigger=trigger?.closest('.fv-art-mini')?trigger:find('#fv-art-info-toggle');
 togglePanel(false,false);viewerOpen=true;scheduleWallpaper();viewer.hidden=false;const art=current();fullImage.alt=`${art.title}, ${art.artist}`;
 if(wallImage?.dataset.artId===art.id){fullImage.src=wallImage.src;fullImage.dataset.artId=art.id;}
 viewerNotes.showArtwork(art);
 loadViewerImage(art);find('[data-view="puzzle"]',viewer).disabled=false;updatePuzzleAction(art);
 syncViewerPreferences();resetZoom();toggleViewerInfo(false);setViewerSettings(false);setPuzzleLoading(false);
 viewer.focus({preventScroll:true});wakeViewer();if(nativeFullscreen)viewer.requestFullscreen?.().catch(()=>{});
}
function closeViewer(){
 if(!viewerOpen)return;
 setArtMore(false);
 // Keep the last decoded work if the viewer closes while another one is loading.
 if(wallImage){requestVersion++;wallpaperNavigation=false;}
 viewerOpen=false;viewerHadFullscreen=false;viewerNotes.hide();narration.stop();viewerNarration.setStatus('');closeBrowser(false);scheduleWallpaper();window.FervorArtPuzzle?.close();viewerVersion++;puzzleStartVersion++;setPuzzleLoading(false);find('#fv-art-view-status',viewer).textContent='';
 stopSlideshow();clearTimeout(viewerIdleTimer);viewer.classList.remove('fv-art-idle');viewer.hidden=true;
 toggleViewerInfo(false);setViewerSettings(false);resetZoom();fullImage.removeAttribute('src');
 fitWallpaper(wallImage,current());scheduleNext();
 delete fullImage.dataset.artId;viewer.querySelectorAll('.fv-art-viewer-previous').forEach(image=>image.remove());
 if(document.fullscreenElement===viewer)document.exitFullscreen?.().catch(()=>{});
 if(document.body.classList.contains('fv-theme-art'))viewerTrigger?.focus({preventScroll:true});
 viewerTrigger=null;
}
function togglePanel(open,restoreFocus=true){
 if(open===!bar.inert)return;
 positionArtworkDock();
 if(open&&mini.contains(document.activeElement))document.activeElement.blur();
 if(!open&&bar.contains(document.activeElement))document.activeElement.blur();
 home.classList.toggle('fv-art-info-expanded',open);
 mini.inert=open;
 mini.setAttribute('aria-hidden',String(open));
 bar.inert=!open;
 bar.setAttribute('aria-hidden',String(!open));
 if(open)requestAnimationFrame(()=>{if(!bar.inert&&!infoOpen)find('[data-art="browse"]',bar).focus({preventScroll:true});});
 else{
  toggleInfo(false);showWallpaperOptions(false);
  if(restoreFocus)requestAnimationFrame(()=>{if(bar.inert)find('#fv-art-info-toggle').focus({preventScroll:true});});
 }
}
find('#fv-art-info-toggle').addEventListener('click',event=>openViewer(event.currentTarget));
function handleHomeArt(e){
 const button=e.target.closest('[data-art]'),action=button?.dataset.art;
 switch(action){
  case 'previous':previous();break;
  case 'next':next();break;
  case 'favorite':setFavorite();break;
  case 'dislike':setDislike();break;
  case 'favorites':openBrowser('favorites',button);break;
  case 'browse':openBrowser(mode,button);break;
  case 'random':randomWork();break;
  case 'similar':openSimilar(current(),button);break;
  case 'info':showWallpaperOptions(false);toggleInfo(!infoOpen);break;
  case 'home-settings':togglePanel(true);toggleInfo(false);showWallpaperOptions(true);requestAnimationFrame(()=>wallpaperSelect.focus());break;
  case 'wallpaper':toggleInfo(false);showWallpaperOptions(wallpaperOptions.hidden);break;
  case 'close':togglePanel(false);break;
  case 'slideshow':openViewer(button);if(viewerOpen&&!slideshow)toggleSlideshow();break;
  case 'fullscreen':openViewer(button);break;
  case 'resume-puzzle':openViewer();if(viewerOpen)startArtPuzzle();break;
 }
}
mini.addEventListener('click',handleHomeArt);bar.addEventListener('click',handleHomeArt);
document.addEventListener('pointerdown',e=>{
 if(!bar.inert&&!browser.open&&!viewerOpen&&!bar.contains(e.target)&&!mini.contains(e.target))togglePanel(false,false);
});
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&!browser.open&&!viewerOpen&&!bar.inert){
  if(infoOpen){toggleInfo(false);find('[data-art="info"]',bar).focus({preventScroll:true});}
  else if(!wallpaperOptions.hidden){showWallpaperOptions(false);find('[data-art="wallpaper"]',bar).focus({preventScroll:true});}
  else togglePanel(false);
  e.preventDefault();
 }
});
find('[data-browse-action="retry"]',browser).addEventListener('click',()=>chooseWork(retryWork));
find('[data-browse-action="more-modern"]',browser).addEventListener('click',loadMoreModern);
find('[data-browse-action="more-contemporary"]',browser).addEventListener('click',loadMoreContemporary);
find('#fv-art-budget').addEventListener('change',e=>{requestCap=Number(e.target.value)||36;save(K.budget,requestCap);artStatus(`Future scans limited to ${requestCap} API requests.`);});
find('.fv-art-close',info).addEventListener('click',()=>{toggleInfo(false);find('[data-art="info"]',bar).focus({preventScroll:true});});
const playedMysteries=new Set();
function setPuzzleLoading(loading){
 puzzleLoading=loading;
 for(const id of ['puzzle','mystery-puzzle'])find(`[data-view="${id}"]`,viewer).disabled=loading;
 if(loading)find('#fv-art-view-status',viewer).textContent='Finding artwork for the puzzle…';
 wakeViewer();
}
async function startArtPuzzle(mystery=false){
 if(puzzleLoading)return;
 const visible=current(),version=++puzzleStartVersion;
 const isCurrent=()=>version===puzzleStartVersion&&viewerOpen&&current().id===visible.id;
 stopSlideshow();
 narration.stop(viewerNarration);
 viewerNotes.dismiss();
 resetZoom();
 // A pending artwork change must not replace the painting under an open puzzle.
 requestVersion++;wallpaperNavigation=false;
 setPuzzleLoading(true);
 try{
  let art=visible,img=null;
  if(mystery){
   const identity=index.identity(visible);
   const skipped=new Set([...collection.values()].filter(a=>index.identity(a)===identity).map(a=>a.id));
   const candidates=[];
   for(let tries=0;tries<4;tries++){
    const candidate=recommend(new Set([...playedMysteries,...skipped]),'random',{})||recommend(skipped,'random',{});
    if(!candidate)break;
    skipped.add(candidate.id);candidates.push(candidate);
   }
   ({art,img}=await Promise.any(candidates.map(async candidate=>{
    try{return {art:candidate,img:(await verifiedImage(candidate,true,'high')).img};}
    catch(error){rejectArt(candidate,error);throw error;}
   })));
  }else{
   img=fullImage.dataset.artId===art.id&&fullImage.complete&&fullImage.naturalWidth?fullImage:null;
   if(!img&&wallImage?.dataset.artId===art.id)img=wallImage;
   if(!img)img=(await verifiedImage(art,true,'high')).img;
  }
  if(!isCurrent())return;
  if(!img)throw Error('Artwork unavailable');
  find('#fv-art-view-status',viewer).textContent='';
  if(mystery){
   playedMysteries.add(art.id);
   if(playedMysteries.size>16)playedMysteries.delete(playedMysteries.values().next().value);
  }
  window.FervorArtPuzzle?.start({
   src:img.currentSrc||img.src,artTitle:art.title,artId:art.id,mystery,
   aspect:img.naturalWidth/img.naturalHeight,
   onReveal:mystery?()=>navigate(art.id,{retry:false,fullscreenOnly:true}):null
  });
 }catch(_){
  if(isCurrent())find('#fv-art-view-status',viewer).textContent=mystery?'No mystery image could load. Retry Mystery puzzle or play a puzzle with this artwork.':'No puzzle image could load. Try again or browse for more artwork.';
 }finally{
  if(version===puzzleStartVersion){
   if(!isCurrent())find('#fv-art-view-status',viewer).textContent='';
   setPuzzleLoading(false);
  }
 }
}
viewer.addEventListener('fervor:puzzle-close',()=>{updatePuzzleAction();wakeViewer();});
viewer.addEventListener('click',e=>{const action=e.target.closest('[data-view]')?.dataset.view;if(!action)return;switch(action){case'previous':previous();break;case'next':next();break;case'slideshow':toggleSlideshow();break;case'random':randomWork();break;
 case'discover':case'personal':
  setFeed(action);next();break;
 case'note':viewerNotes.toggle();break;
 case'browse':openBrowser(mode,e.target.closest('[data-view]'));break;case'similar':openSimilar(current(),e.target.closest('[data-view]'));break;case'settings':setViewerSettings(!viewerSettings);break;case'favorite':setFavorite();break;case'dislike':setDislike();break;case'info':toggleViewerInfo(!viewerInfoOpen);break;case'zoom-in':setZoom(zoom*1.28);break;case'zoom-out':setZoom(zoom/1.28);break;case'fit':fillScreen=false;syncViewerPreferences();resetZoom();break;case'puzzle':startArtPuzzle();break;case'mystery-puzzle':startArtPuzzle(true);break;case'exit':closeViewer();break;}});
find('.fv-art-close',viewer).addEventListener('click',()=>{
 toggleViewerInfo(false);find('[data-view="info"]',viewer).focus({preventScroll:true});
});
viewer.addEventListener('pointermove',wakeViewer,{passive:true});
viewer.querySelector('.fv-art-gallery-bottom').addEventListener('pointerleave',wakeViewer);
viewer.addEventListener('focusout',()=>setTimeout(wakeViewer,0));
viewer.addEventListener('pointerdown',wakeViewer,{passive:true});
viewer.addEventListener('focusin',wakeViewer);
document.addEventListener('visibilitychange',()=>{scheduleWallpaper();if(document.hidden)clearTimeout(slideshowTimer);else if(slideshow)scheduleSlideshow();});
viewer.addEventListener('wheel',e=>{if(!viewerOpen||window.FervorArtPuzzle?.active()||e.target.closest('.fv-art-gallery-bottom,#fv-art-viewer-context,#fv-art-browser,.fv-art-note,#fv84-art-more'))return;e.preventDefault();setZoom(zoom*(e.deltaY<0?1.15:1/1.15));},{passive:false});
viewer.addEventListener('dblclick',e=>{if(!viewerNotes.placing&& !window.FervorArtPuzzle?.active()&&!e.target.closest('.fv-art-gallery-bottom,#fv-art-viewer-context,#fv-art-browser,.fv-art-note,#fv84-art-more'))setZoom(zoom>1?1:2);});
const pointers=new Map();let lastPinch=0;
viewer.addEventListener('pointerdown',e=>{if(window.FervorArtPuzzle?.active()||e.target.closest('.fv-art-gallery-bottom,#fv-art-viewer-context,#fv-art-browser,.fv-art-note,#fv84-art-more')||viewerNotes.placing)return;viewer.setPointerCapture?.(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});lastPinch=0;if(zoom>1)viewer.classList.add('dragging');});
viewer.addEventListener('pointermove',e=>{if(window.FervorArtPuzzle?.active()||!pointers.has(e.pointerId))return;const old=pointers.get(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});if(pointers.size===2){const ps=[...pointers.values()],d=Math.hypot(ps[0].x-ps[1].x,ps[0].y-ps[1].y);if(lastPinch)setZoom(zoom*d/lastPinch);lastPinch=d;}else if(zoom>1){panX+=e.clientX-old.x;panY+=e.clientY-old.y;clampPan();refreshZoom();}});
function endPointer(e){pointers.delete(e.pointerId);if(pointers.size<2)lastPinch=0;if(!pointers.size){viewer.classList.remove('dragging');wakeViewer();}}
viewer.addEventListener('pointerup',endPointer);viewer.addEventListener('pointercancel',endPointer);
const editingTarget='input,select,textarea,[contenteditable]:not([contenteditable="false"])';
document.addEventListener('keydown',e=>{
 if(!viewerOpen||browser.open||e.defaultPrevented||e.altKey||e.ctrlKey||e.metaKey||e.isComposing||
  e.target.closest?.('dialog[open]'))return;
 const {key}=e;
 if(key==='Escape'){
  e.preventDefault();
  if(moreOpen){setArtMore(false,true);return;}
  if(window.FervorArtPuzzle?.active()){window.FervorArtPuzzle.close();return;}
  if(viewerNotes.dismiss())return;
  if(viewerInfoOpen)toggleViewerInfo(false);
  else if(viewerSettings)setViewerSettings(false);
  else closeViewer();
  return;
 }
 if(window.FervorArtPuzzle?.active()||e.target.closest?.(editingTarget))return;
 wakeViewer();
 const action=shortcutActions.get(key.toLowerCase());
 if(!action)return;
 e.preventDefault();
 if(e.repeat&&!['previous','next','zoom-in','zoom-out'].includes(action))return;
 const button=find('[data-view="'+action+'"]',viewer);
 if(button&&!button.disabled)button.click();
},true);
document.addEventListener('keydown',e=>{
 if(viewerOpen||browser.open||!document.body.classList.contains('fv-theme-art')||!document.body.classList.contains('fervor-home-open')||
  home.hidden||home.matches('.fv-arcade-active,.fv-choice-open,.fv-home-panel-open'))return;
 if(e.defaultPrevented||e.altKey||e.ctrlKey||e.metaKey||e.repeat||e.isComposing)return;
 if(e.target.closest?.(editingTarget+',#fv-home-panels,.fv-home-drawer,[role="dialog"]')||document.querySelector('dialog[open]'))return;
 if(e.key.toLowerCase()==='i'){e.preventDefault();togglePanel(bar.inert);return;}
 if(e.shiftKey||!['ArrowLeft','ArrowRight'].includes(e.key))return;
 e.preventDefault();
 if(e.key==='ArrowLeft')previous();else next();
},true);
document.addEventListener('fullscreenchange',()=>{if(viewerOpen&&!document.fullscreenElement&&viewerHadFullscreen)closeViewer();else if(document.fullscreenElement===viewer)viewerHadFullscreen=true;});
let resizeTimer=0;
window.addEventListener('resize',()=>{
 if(viewerOpen){clampPan();refreshZoom();}
 clearTimeout(resizeTimer);
 resizeTimer=setTimeout(()=>{
  rejected.clear();
  if(!document.body.classList.contains('fv-theme-art')||viewerOpen||wallpaperNavigation)return;
  if(wallImage&&selected===fullscreenWallpaperId)fitWallpaper(wallImage,current());
  else if(!wallImage||!quality.check(current(),wallImage.naturalWidth,wallImage.naturalHeight).ok)loadImages();
 },450);
});
let motionScheduled=false;window.addEventListener('pointermove',e=>{if(motionScheduled||!document.body.classList.contains('fv-theme-art')||viewerOpen||matchMedia('(prefers-reduced-motion: reduce)').matches)return;motionScheduled=true;requestAnimationFrame(()=>{motionScheduled=false;wall.style.setProperty('--fv-art-shift-x',((e.clientX/window.innerWidth-.5)*-9).toFixed(1)+'px');wall.style.setProperty('--fv-art-shift-y',((e.clientY/window.innerHeight-.5)*-9).toFixed(1)+'px');});},{passive:true});
function addDiscoveredWorks(works,identities){
 let added=0;
 for(const candidate of works){
  const art=normalize(candidate);if(!art||collection.has(art.id))continue;
  const identity=index.identity(art);
  if(identities.has(identity))continue;
  identities.add(identity);collection.set(art.id,art);added++;
 }
 if(added)tasteCache=null;
 return added;
}
function cacheCollection(){
 const works=[...collection.values()].filter(paintingEvidence);
 const modern=works.filter(art=>art.id.startsWith('mia:')).slice(-Math.floor(MAX_CACHE/4));
 const contemporary=works.filter(art=>index.inPeriod(art,'2000+')).slice(-Math.floor(MAX_CACHE/4));
 const protectedIds=new Set([...modern,...contemporary].map(art=>art.id));
 const other=works.filter(art=>!protectedIds.has(art.id)).slice(-(MAX_CACHE-modern.length-contemporary.length));
 save(K.cache,{time:Date.now(),items:[...other,...modern,...contemporary]});
}
let modernJob=null;
async function loadMoreModern(){
 if(modernJob)return modernJob;
 const button=find('[data-browse-action="more-modern"]',browser);
 if(browserMode==='modern'){browserMessage='Loading museum records…';renderBrowser();}
 button.disabled=true;
 modernJob=(async()=>{
  try{
   const works=await repository.sources(getJSON,scanRound).fetchMinneapolis(null,null,42);
   const identities=new Set([...collection.values()].map(index.identity));
   const added=addDiscoveredWorks(works,identities);
   if(added)cacheCollection();
   if(browserMode==='modern')browserMessage=added?`${added} new works from the Minneapolis Institute of Art.`:'No new works returned. Try again to draw another selection.';
  }catch(_){if(browserMode==='modern')browserMessage='The Minneapolis collection is temporarily unavailable.';}
  finally{modernJob=null;button.disabled=false;renderBrowser();}
 })();
 return modernJob;
}
let contemporaryJob=null;
async function loadMoreContemporary(){
 if(contemporaryJob)return contemporaryJob;
 const button=find('[data-browse-action="more-contemporary"]',browser);button.disabled=true;
 contemporaryJob=(async()=>{
  try{
   browserMessage='Looking for openly licensed contemporary paintings…';renderBrowser();
   const results=await Promise.allSettled([repository.sources(getJSON,scanRound).fetchMinneapolis(null,null,42),repository.sources(getJSON,scanRound).fetchCleveland('Contemporary painting · 2000s+','contemporary painting')]);
   if(results.every(result=>result.status==='rejected'))throw Error('Collection sources unavailable');
   const works=results.flatMap(result=>result.status==='fulfilled'?result.value:[]).filter(art=>index.inPeriod(art,'2000+'));
   const added=addDiscoveredWorks(works,new Set([...collection.values()].map(index.identity)));if(added)cacheCollection();
   browserMessage=added?added+' contemporary works added.':'No new contemporary works returned. The verified collection is still available.';
  }catch(_){browserMessage='The contemporary source is temporarily unavailable. Verified works remain available.';}
  finally{contemporaryJob=null;button.disabled=false;renderBrowser();}
 })();return contemporaryJob;
}
let scanJob=null;
let scanRound=Math.max(0,Number(ls(K.scan,0))||0);
function sourceSummary(){const seen=new Set([...collection.values()].filter(x=>quality.known(x)).map(x=>x.provider).filter(Boolean));return [...seen].map(x=>x==='The Metropolitan Museum of Art'?'Met':x==='Cleveland Museum of Art'?'Cleveland':x==='Art Institute of Chicago'?'Chicago':x).join(' · ');}
function candidateCount(){return [...collection.values()].filter(x=>quality.known(x)&&!isRejected(x.id)&&!dislikes.has(x.id)).length;}
function scanMuseum(force=false){
 if(scanJob)return scanJob;
 scanJob=performScan(force).finally(()=>{scanJob=null;renderBrowser();});
 return scanJob;
}
async function performScan(force=false){
 if(scanActive||(!force&&scanDone)||!document.body.classList.contains('fv-theme-art'))return;
 scanActive=true;
 const status=find('#fv-art-discovery-status'),refresh=find('[data-browse-action="scan"]',browser);refresh.disabled=true;
 status.textContent=`Scanning ${repository.sourceCount} art sources · ${requestCap}-request limit`;
 const identities=new Set([...collection.values()].map(index.identity));
 let added=0;
 scanRound++;save(K.scan,scanRound);
 const summary=stats=>`${stats.requests}/${requestCap} requests · ${added} new works · ${stats.sources} sources`;
 try{
  const stats=await repository.scan({round:scanRound,limit:requestCap,onBatch(works,progress){
   added+=addDiscoveredWorks(works,identities);
   status.textContent=summary(progress);
   if(added&&!wallImage&&!wallpaperNavigation&&!freshPending){const a=recommend();if(a)navigate(a.id,{record:false});}
  }});
  if(stats.successes){cacheCollection();scanDone=feedItems('modern').length>0&&candidateCount()>=55;}
  status.textContent=summary(stats)+(stats.errors?` · ${stats.errors} errors`:'');
 }finally{scanActive=false;refresh.disabled=false;}
}
let galleryInArtMode=document.body.classList.contains('fv-theme-art');
window.addEventListener('fervor:theme-change',()=>{const active=document.body.classList.contains('fv-theme-art');if(active===galleryInArtMode)return;galleryInArtMode=active;if(!active){requestVersion++;wallpaperNavigation=false;clearTimeout(preloadTimer);closeBrowser(false);togglePanel(false,false);closeViewer();}else{rejected.clear();loadImages();scanMuseum();}});
togglePanel(false,false);updateUI();if(cacheFresh)find('#fv-art-discovery-status').textContent=`${candidateCount()} HD candidates cached. Scan sources to find more.`;if(document.body.classList.contains('fv-theme-art')){loadImages();scanMuseum();}
window.addEventListener('online',()=>{rejected.clear();if(document.body.classList.contains('fv-theme-art')&&!wallImage)loadImages();});
async function openArtworkNote(art,id){
 art=normalize(art);if(!art)throw Error('This artwork is no longer available from the enabled sources. Your saved note is preserved.');
 if(!document.body.classList.contains('fv-theme-art'))window.FervorTheme.set('art');
 if(!collection.has(art.id))collection.set(art.id,art);
 if(current().id!==art.id&&!await navigate(art.id,{retry:false,fullscreenOnly:true}))throw Error('This artwork could not be loaded from the museum.');
 if(!viewerOpen)openViewer(null,false);
 await viewerNotes.showArtwork(current());
 viewerNotes.open(id);
}
window.FervorArt={openNote:openArtworkNote,next,previous,icon:viewerIcon,view:openViewer,close:closeViewer,current:()=>current(),favorite:setFavorite,favorites:()=>[...favorites.values()],importFavorites,recommendation:()=>rationale(current()),refresh:()=>scanMuseum(true),quality:quality,dislike:setDislike,dislikes:()=>[...dislikes.values()],setBudget:(n)=>{requestCap=[6,12,24,36].includes(n)?n:36;find('#fv-art-budget').value=String(requestCap);save(K.budget,requestCap);},selection:refreshSelection,debug:()=>({collection:[...collection.values()],favorites:[...favorites.keys()],dislikes:[...dislikes.keys()],requestCap,mode,slideshow,wallImage:wallImage?{width:wallImage.naturalWidth,height:wallImage.naturalHeight,src:wallImage.src}:null,rejected:[...rejected],HDcandidates:candidateCount()})};
})();
