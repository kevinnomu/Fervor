/* A searchable guide that can reveal tools without running destructive actions. */
(() => {
 'use strict';
 const find=(query,root=document)=>root.querySelector(query);
 const install=(query,scope,cls='')=>{
  const container=find(query);
  if(!container)return;
  const button=document.createElement('button');
  button.type='button';button.className='fv-editor-help '+cls;button.textContent=scope==='art'&&container.closest('#fv-art-viewer')?'Guide':'?';
  button.setAttribute('aria-label','Help');button.setAttribute('aria-haspopup','dialog');
  button.title='Help (⌘/ or Ctrl+/)';button.onclick=()=>open(scope,button);
  container.append(button);
 };
 const workspaces={stitch:'Embroidery',screen:'Print',pattern:'Pattern',laser:'Laser',mold:'Mold',vector:'Vector',bay:'Bay',compose:'Compose',arcade:'Arcade',art:'Art',puzzle:'Art Puzzle'};
 const paths={
  mold:'<path d="M44 45l43-22 43 22v42l-43 22-43-22zm0 0 43 21 43-21M87 66v43"/><path class="draft" d="M30 91l57 29 57-29M24 84l14-7m98 0 14 7"/>',
  bay:'<rect x="23" y="22" width="128" height="83" rx="4"/><path d="M23 83l31-27 31 24 25-12 41 24m-89 20h50m-25-21v8"/><circle cx="111" cy="43" r="9"/><path class="draft" d="M15 14h144v100H15z M87 12v8m0 88v9"/>',
  vector:'<path d="M31 90c17-61 86-79 109-33 8 16-18 27-44 13-24-14-29 23-4 30"/><path class="draft" d="M31 90l17-49m46 29 18 15m-18-15L74 51m66 6-13-32"/><path d="M27 86h8v8h-8zM90 66h8v8h-8zM136 53h8v8h-8z"/><circle cx="48" cy="41" r="3"/><circle cx="74" cy="51" r="3"/><circle cx="112" cy="85" r="3"/>',
  stitch:'<ellipse cx="81" cy="65" rx="52" ry="42"/><ellipse cx="81" cy="65" rx="46" ry="36"/><path d="M115 32l10-8 6 8m-33 52 35-50c5-7 13-2 9 4l-44 46m36-45 4-5M98 84c-10 19-20-6-37-1s-8 14 3 14"/><path class="draft" d="M52 56h44M48 62h45M48 68h42M51 74h30"/>',
  compose:'<path class="draft" d="M19 30h139m-139 9h139m-139 9h139m-139 9h139m-139 9h139"/><path d="M64 64V31l35-8v33M64 38l35-8"/><ellipse cx="58" cy="64" rx="6" ry="4"/><ellipse cx="93" cy="56" rx="6" ry="4"/><path d="M31 83h113v23H31zm14 0v23m14-23v23m14-23v23m14-23v23m14-23v23m14-23v23m14-23v23"/><path d="M45 83v12m14-12v12m28-12v12m14-12v12m14-12v12"/>',
  radar:'<circle cx="87" cy="63" r="46"/><circle cx="87" cy="63" r="31" class="draft"/><circle cx="87" cy="63" r="15" class="draft"/><path class="draft" d="M87 15v96M39 63h96"/><path d="M87 63l37-35"/><circle cx="110" cy="42" r="4"/><circle cx="63" cy="75" r="3"/>',
  arcade:'<path d="M49 41h76c17 0 24 38 27 47s-7 15-16 8l-16-15H54L38 96c-10 7-19 1-16-8s10-47 27-47zM51 49v22M40 60h22M123 53v0m11 9v0m-20 0v0m9 9v0"/>',
  art:'<rect x="24" y="22" width="126" height="86" rx="3"/><rect x="34" y="32" width="106" height="66"/><path d="M34 86l37-33 29 22 17-13 23 22"/><circle cx="112" cy="48" r="7"/>',
  puzzle:'<path d="M38 30h29c-6 17 19 18 14 0h31v26c18-7 18 18 0 12v27H84c6-18-19-19-13 0H38V71c16 6 18-19 0-13zm81 0h20v22c-17-6-17 19 0 13v30h-20"/>'
 };
 function illustration(name){
  return '<svg viewBox="0 0 174 126" aria-hidden="true" focusable="false">'+(paths[name]||paths[name==='screen'?'stitch':name==='laser'?'vector':'mold'])+'</svg>';
 }
 const bayPanel=(id)=>()=>{const node=find('#fervor-bay [data-bay-panel="'+id+'"]');node?.click();return node;};
 const bayDevelop=()=>find('#fervor-bay .bay-rail [data-bay-view="detail"]').click();
 const stitchStage=(id)=>()=>{window.FervorWorkspace.goToStage(id);return find('#stitch-lab [data-stage="'+id+'"]');};
 const vectorStage=(id)=>()=>{const node=find('[data-fvv-stage="'+id+'"]');node?.click();return node;};
 const radarStage=(id)=>()=>{const node=find('[data-fvr-stage="'+id+'"]');node?.click();return node;};
 const topics={
  screen:[
   ['Artwork and placement','Open artwork, size it in millimetres and choose its placement on fabric or a garment.','print image logo size position garment','#design-canvas'],
   ['Inks and separations','Assign an ink colour and effect to each region. Each screen needs its own film positive.','screen ink colour separation water based plastisol puff','',()=>{FervorScreen.showTab('inks');return find('#fv8-screen-panel');}],
   ['Digital print','Choose DTG, DTF or sublimation and the print provider. Set DPI, print area and transfer orientation for that job.','digital dtg dtf sublimation dpi provider transfer','#fv8-screen-panel'],
   ['Production packet','Export film positives or full-colour artwork with actual-size pages, registration marks and a job sheet. Reopen the included .fer project to edit the same design.','export film pdf tiling registration job packet','#fv-shell-export'],
   ['Appearance and pose','Preview fabric, ink colour and placement. Use Pan to move up or down, Orbit to rotate and Pose to drag joints. A preview is not a cured-ink or garment-fit test.','fabric body mannequin pose pan 3d','#garment-tool-orbit']
  ],
  pattern:[
   ['Pattern dimensions','Set the template dimensions and seam allowance, or import SVG outlines at their physical scale. Resizing an imported design scales its paths.','panel size allowance svg import','#fv8-fabrication [data-key=width]'],
   ['Pieces and quantities','Inspect the actual pieces, their cut quantities and grainlines. Imported outlines require their own seam and assembly instructions.','piece quantity grain seam assembly','#fv8-fabrication .fv8-fab-inspector-tabs'],
   ['Body and pose','Open Body & pose to adjust the mannequin. Orbit, Pan and zoom inspect the presentation; simulation estimates assembly rather than certifying cloth fit.','body mannequin pose 3d drape','#fv8-fabrication [data-canvas-tool=pose]'],
   ['Actual-size output','Export Pattern.svg and the tiled PDF. Print at 100%, measure the 50 mm check and test seam matching on a sample.','export pdf scale tiles svg','#fv-shell-export']
  ],
  laser:[
   ['Cut, score and engrave','Cut needs closed contours. Score preserves open paths and endpoints. Engrave marks surface regions. Import SVG at millimetre scale.','operation score cut engrave path svg','#fv8-fabrication [data-key=operation]'],
   ['Material and machine','Set stock thickness, measured kerf, bed dimensions, speed, power and passes using a tested material profile.','kerf thickness speed power passes bed','#fv8-fabrication [data-key=thickness]'],
   ['Inspect the path','Use Design to arrange contours, Product to inspect stock and Simulation to trace the operation. Path time excludes setup, travel and acceleration.','preview simulate product path time','#fv8-fabrication [data-view=simulate]'],
   ['Controller handoff','Export operation SVG and the current job sheet. Confirm scale, origins, operation assignments and bed fit in the machine controller.','export controller svg packet sheet','#fv-shell-export']
  ],
  mold:[
   ['Orbit the model','Drag with Orbit to inspect the model from every side.','view rotate 3d camera','#fv-mold [data-ms-tool="orbit"]'],
   ['Sculpt a surface','Choose a brush, then drag on the surface to shape it.','clay carve smooth pull','#ms-palette'],
   ['Inspect the build','Open Output to check the mesh, choose a machine and simulate the build.','fabricate printer shells volume layers','#ms-panel-toggle']
  ],
  bay:[
   ['Import photos','Add files or a folder. Bay stores originals and keeps its adjustments separate.','import image raw jpeg dng raf folder library','.bay-rail [data-bay-action="import"]'],
   ['Zoom and pan','Double-click a photo to switch Fit and 100%. Use + and − to set zoom. Drag to pan, or click an area in Navigator.','zoom loupe fit hand navigator detail 1:1 pixels resolution','#bay-zoom',bayDevelop],
   ['Adjust light and color','Develop includes exposure, white balance, curves, color mixing, grain and vignette. Use J to see clipped shadows and highlights.','histogram exposure highlights shadows saturation clipping curves white balance','',bayPanel('edit')],
   ['Crop and straighten','Drag the crop frame, set an aspect ratio or straighten the horizon. Bay keeps the original pixels.','crop geometry aspect frame rotate','',bayPanel('crop')],
   ['Presets','Apply a starting look like Soft contrast, Warm print or Ink. Change any setting afterward.','presets filters looks ink sepia black white','',bayPanel('presets')],
   ['Versions and undo','Save a named set of edits in Versions. Press ⌘Z or Ctrl+Z to undo while editing.','history snapshots version undo redo original before after','',bayPanel('versions')],
   ['Send to Vector','Transfer the available source resolution. Vector’s tracing settings control the conversion to paths.','transfer send trace lossless quality full resolution','#bay-to-vector'],
   ['Clone retouch','Option-click a clean area to sample it, then paint over a spot.','retouch remove dust clone brush','',bayPanel('retouch')]
  ],
  stitch:[
   ['Embroidery glossary','Tatami fills wide areas with staggered rows. Satin lays glossy stitches across a narrow column. A border follows an edge. Underlay supports the top stitches. Density controls how close rows sit. Pull compensation widens the path to allow for thread pulling inward. Stabilizer is the backing that supports the fabric.','glossary meaning density spacing backing tatami satin underlay pull compensation stabilizer border','',stitchStage('digitize')],
   ['Artwork','Import an image, place parts and add lettering.','image artwork import design text upload','',stitchStage('create')],
   ['Parts','Use Parts to pick, name, reorder or inspect pieces of the design.','object layer parts select move align','#sl-layers'],
   ['Digitize','Adjust stitch type, fill spacing, satin borders and underlay.','stitches embroidery fill density satin outline fabric underlay','',stitchStage('digitize')],
   ['Sequence','Check travel and trimming, then run the sewing simulation.','sew order simulation cutting trim player','',stitchStage('arrange')],
   ['Export JEF','Open Export to check hoop fit and export a machine-ready file.','export janome jef hoop size save','',stitchStage('finish')],
   ['Nodes','Edit points on supported outlines with the Nodes tool.','nodes anchors curves control points','#stitch-lab [data-tool="nodes"]']
  ],
  vector:[
   ['Artwork','Load source artwork and choose Source artwork to inspect the original.','raster source import image svg quality','',vectorStage('artwork')],
   ['Trace image','Set tracing options, preview the result, then expand it into editable paths.','trace vectorize threshold colors shapes','',vectorStage('trace')],
   ['Editable paths','See shapes and parts or select Nodes to edit their anchors.','parts layers nodes outline paths','',vectorStage('paths')],
   ['Magnetic Crop','Click along an edge and close the path to isolate a subject.','crop magic mask select','#fervor-vector [data-fvv-tool="crop"]'],
   ['Send to Stitch','Send editable paths to Stitch to assign embroidery settings.','transfer send export embroidery svg','#fvv-send']
  ],
  compose:[
   ['Instrument','Choose an instrument, then play with the keyboard, mouse or touch.','piano synth sound midi typing','#fvc-instrument'],
   ['Record a take','Record what you play and use playback to review the take.','record play transport','#fvc-record'],
   ['Read and practice','Choose an exercise and play the notes shown on the staff.','lesson learn tutorial sheet practice','#fvc-lesson-start'],
   ['Export MIDI','Export the notes as MIDI for a sequencer or another instrument.','export midi file music notes','#fvc-export-midi']
  ],
  arcade:[
   ['Choose a game','Open the game selector to switch what you’re playing.','game snake chess tetris 2048','#fv-arcade [data-arcade-switch]'],
   ['Pause','Use Pause to stop the action and return when ready.','pause resume controls','#fv-arcade-pause']
  ],
  art:[
   ['About the artwork','Open the artwork notes for the artist, credit and available narration.','artwork artist credit about story voice','#fv-art-viewer [data-view="info"]'],
   ['Make a puzzle','Turn the current artwork into a puzzle, then choose a piece count.','jigsaw puzzle draw pieces','#fv-art-viewer [data-view="puzzle"]']
  ],
  puzzle:[
   ['Choose piece count','Pick a level before shuffling the pieces.','difficulty level piece count','#fv-art-puzzle-level'],
   ['Assemble the image','Drag pieces toward their neighbors. Use the preview control to see the artwork.','drag assemble arrange hint preview','#fv-art-puzzle-stage']
  ]
 };
 const headerMounts=[
  ['#stitch-lab .sl-top-right','stitch'],['#fervor-vector .fvv-header-actions','vector'],
  ['#fervor-bay .bay-header-actions','bay'],['#fervor-compose .fvc-header-actions','compose'],
  ['#fv-arcade .fv-arcade-head','arcade'],
  ['#fv-art-viewer .fv-view-artwork-tools','art','fv-art-help'],['#fv-art-puzzle .fv-art-puzzle-tools','puzzle','fv-art-help']
 ];
 headerMounts.forEach(args=>install(...args));
 window.addEventListener('fervor:art-ready', () => {
  headerMounts.filter(([,scope])=>scope==='art'||scope==='puzzle').forEach(args=>install(...args));
 });
 const dialog=document.createElement('dialog');
 dialog.id='fv-suite-guide';dialog.className='fv-editor-dialog';
 dialog.setAttribute('aria-labelledby','fv-suite-guide-title');
 dialog.innerHTML='<header><div><small id="fv-help-context"></small><h2 id="fv-suite-guide-title">FERVOR Guide</h2></div><button type="button" data-dialog-close aria-label="Close guide">×</button></header><label class="fv-help-search">'+window.FervorIcon('search',19)+'<input type="search" placeholder="Find a tool or topic…" aria-label="Search tools and guide topics"><kbd>⌘ /</kbd></label><div id="fv-help-cards"></div><div id="fv-help-results" aria-label="Guide topics"></div>';
 document.body.append(dialog);
 const search=find('input',dialog),cards=find('#fv-help-cards',dialog),results=find('#fv-help-results',dialog);
 const legacy=[...document.querySelectorAll('#guide-modal .fv-guide-topic')];
 let scope='',origin;
 const allTopics=Object.entries(topics).flatMap(([name,entries])=>entries.map(entry=>[name,...entry]));
 window.FervorNavigation.index(allTopics);
 function currentScope(){
  const active=window.FervorApp?.active();if(['screen','pattern','laser'].includes(active))return active;
  if(find('#fv-mold[open]'))return 'mold';
  if(window.FervorArtPuzzle?.active())return 'puzzle';
  if(find('#fv-art-viewer')?.hidden===false)return 'art';
  if(!find('#fv-arcade')?.hidden)return 'arcade';
  const mode=Object.keys(workspaces).find(name=>document.body.classList.contains('fv-'+name+'-active'));
  return mode||(!document.body.classList.contains('fervor-home-open')?'stitch':'');
 }
 function open(name='',from){
  if(dialog.open){search.focus();return;}
  origin=from||document.activeElement;scope=name;search.value='';
  const toolbar=origin?.matches('.fv-editor-help:not(.fv-art-help)');
  dialog.classList.toggle('fv-help-anchored',!!toolbar);
  if(toolbar)dialog.style.setProperty('--fv-help-top',Math.ceil(origin.getBoundingClientRect().bottom+9)+'px');
  render();dialog.showModal();search.focus({preventScroll:true});
 }
 function changeScope(name){scope=name;search.value='';render();search.focus();}
 async function ensureWorkspace(name){
  if(name===currentScope())return;
  if(name==='mold'){await window.FervorMold.open();return;}
  if(name==='arcade'){window.FervorArcade.open('2048');return;}
  if(!['art','puzzle'].includes(name)){await window.FervorSuite.open(name);return;}
  const homeButtons={bay:'#bay-home',vector:'#fvv-logo-home',stitch:'#fv-header-home',compose:'#fvc-logo',radar:'#fvr-exit-home',arcade:'#fv-arcade [data-arcade-action="exit"]'};
  find(homeButtons[currentScope()]||'#fv-home-return')?.click();
  if(!document.body.classList.contains('fv-theme-art'))window.FervorTheme?.set('art');
  await window.FervorOptional.load('art');
  if(find('#fv-art-viewer')?.hidden)find('#fervor-home .fv-art-mini [data-art="fullscreen"]')?.click();
  if(name==='puzzle'&&!window.FervorArtPuzzle?.active())find('#fv-art-viewer [data-view="puzzle"]')?.click();
 }
 async function showTool(name,selector,reveal){
  dialog.close('jump');
  await ensureWorkspace(name);
  let target=reveal?.();
  if(selector)target=find(selector)||target;
  if(!(target instanceof Element))return;
  if(target.closest('[hidden]')){
   await new Promise(resolve=>requestAnimationFrame(resolve));
   target=selector?find(selector)||target:target;
  }
  if(!target.getClientRects().length)return;
  target.scrollIntoView({block:'nearest',inline:'nearest'});
  if(!target.matches('button,input,select,[tabindex]'))target.tabIndex=-1;
  target.focus({preventScroll:true});
  target.classList.remove('fv-help-found');
  requestAnimationFrame(()=>{target.classList.add('fv-help-found');const hint=document.createElement('div');hint.className='fv915-guide-arrow';hint.textContent='← THIS TOOL';(target.closest('dialog[open]')||document.body).append(hint);const r=target.getBoundingClientRect();hint.style.left=Math.max(8,Math.min(innerWidth-126,r.right+6))+'px';hint.style.top=Math.max(8,Math.min(innerHeight-40,r.top))+'px';setTimeout(()=>{target.classList.remove('fv-help-found');hint.remove();},3000);});
 }
 function render(){
  find('#fv-help-context',dialog).textContent=scope?workspaces[scope]:'';
  const query=search.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
  cards.replaceChildren();results.replaceChildren();
  if(!query.length){
   if(!scope){
    for(const name of ['bay','mold','stitch','vector','art']){
     const card=document.createElement('button');card.type='button';card.innerHTML=illustration(name)+'<strong></strong><span aria-hidden="true">↗</span>';
     find('strong',card).textContent=workspaces[name];card.onclick=()=>changeScope(name);cards.append(card);
    }
    return;
   }
   const intro=document.createElement('div');intro.className='fv-help-intro';
   intro.innerHTML=illustration(scope)+'<button type="button">All workspaces</button>';
   find('button',intro).onclick=()=>changeScope('');cards.append(intro);
  }
  const matching=query.length?allTopics.filter(([name,title,copy,terms])=>query.every(word=>(workspaces[name]+' '+title+' '+copy+' '+terms).toLowerCase().includes(word))):allTopics.filter(([name])=>name===scope);
  matching.sort((a,b)=>Number(b[0]===scope)-Number(a[0]===scope));
  for(const [name,title,copy,,selector,reveal] of matching){
   const entry=document.createElement('article'),text=document.createElement('div'),h=document.createElement('h3'),p=document.createElement('p');
   h.textContent=title;p.textContent=copy;text.append(h,p);
   if(query.length&&scope!==name){const tag=document.createElement('small');tag.textContent=workspaces[name];text.prepend(tag);}
   const jump=document.createElement('button');jump.type='button';jump.textContent='Show tool ↗';
   jump.setAttribute('aria-label','Show '+title+' in '+workspaces[name]);jump.onclick=()=>showTool(name,selector,reveal);
   entry.append(text,jump);results.append(entry);
  }
  let legacyCount=0;
  if(scope==='stitch'||query.length)for(const topic of legacy){
   if(query.length&&!query.every(word=>topic.textContent.toLowerCase().includes(word)))continue;
   results.append(topic.cloneNode(true));legacyCount++;
  }
  if(!matching.length&&!legacyCount)results.textContent='No matching tools or topics.';
 }
 search.oninput=render;
 search.onkeydown=e=>{
  if(e.key==='Enter'){const next=find('#fv-help-results article button',dialog)||find('#fv-help-cards button',dialog);next?.click();e.preventDefault();}
  if(e.key==='ArrowDown'){const next=find('#fv-help-results article button',dialog)||find('#fv-help-cards button',dialog);next?.focus();e.preventDefault();}
 };
 dialog.querySelector('[data-dialog-close]').onclick=()=>dialog.close();
 dialog.addEventListener('close',()=>{if(dialog.returnValue!=='jump'&&origin?.getClientRects().length)origin.focus({preventScroll:true});dialog.returnValue='';});
 dialog.addEventListener('click',e=>{
  if(e.target!==dialog)return;
  const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();
 });
 window.FervorHelp={open};
 const homeGuide=find('#fv-home-guide');
 homeGuide?.setAttribute('aria-controls',dialog.id);homeGuide?.setAttribute('aria-haspopup','dialog');homeGuide?.removeAttribute('aria-expanded');
 window.addEventListener('keydown',event=>{
  if((event.metaKey||event.ctrlKey)&&event.key==='/'&&!event.altKey){
   event.preventDefault();open(currentScope());
  }
 });
})();
