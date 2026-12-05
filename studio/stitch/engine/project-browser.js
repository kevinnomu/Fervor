/* The sidebar stays a compact view of Stitch projects in Project Files. */
const projectFiles=window.FervorProjectFiles;
let currentProjectId=null,openedVersion=null,recentSaveTimer=null,recentRender=0;
function hasProjectContent(){return Boolean(garmentView?.multi||sourceImage&&sourceDataUrl&&!document.body.classList.contains('fv18-empty')||
 jefLayers.length||manual.length||textLayers.some(t=>t.content)||annotations.length||window.FervorDesignChat?.hasContent(stitchChat)||currentProjectId);}
async function storeRecentDesign(project=projectSnapshot()){
 if(!project?.sourceName)return null;
 const id=currentProjectId||=projectFiles.key();
 const plan=events.slice(),equivalentTo=openedVersion&&openedVersion.working===projectFiles.signature('stitch',project,plan)?openedVersion.stored:undefined;
 const saved=await projectFiles.save({id,type:'stitch',name:project.sourceName,project:{...project,fileId:id,fv18Blank:project.fv18Blank??document.body.classList.contains('fv18-empty')},events:plan,equivalentTo});
 if(saved){window.FervorDocs?.saved(id);if(currentProjectId===id&&!project.fv18Blank&&!document.body.classList.contains('fv18-empty')&&!window.FervorProjectSession.openOrder().includes(id))window.FervorProjectSession.touch(id);}
 return saved;
}
function flushRecentSave(){
 if(hoopSwitching)return;
 if(recentSaveTimer||generationTimer){
  if(generationTimer){clearTimeout(generationTimer);rebuild();}
  clearTimeout(recentSaveTimer);recentSaveTimer=null;
  if(hasProjectContent())return storeRecentDesign().catch(e=>console.warn('Autosave skipped:',e.message));
 }
}
function scheduleRecentSave(){
 if(hoopSwitching)return;
 if(hasProjectContent())window.FervorPersistence?.dirty('stitch',currentProjectId);
 clearTimeout(recentSaveTimer);
 recentSaveTimer=setTimeout(()=>{
  recentSaveTimer=null;
  if(hasProjectContent())storeRecentDesign().catch(e=>console.warn('Autosave skipped:',e.message));
 },1800);
}
async function listRecentDesigns(){
 const entries=await projectFiles.list(),map=new Map(entries.map(x=>[x.id,x]));
 return entries.filter(x=>x.type==='stitch'&&projectFiles.isActive(x,map)).sort((a,b)=>b.modifiedAt-a.modifiedAt);
}
async function openSavedStitch(item){
 if(!item?.project)throw Error('The project file is missing its design.');const target=item.project.fvWorkspace==='screen'?'screen':'stitch';if(window.FervorApp?.active()!==target)await window.FervorSuite.open(target);
 if(await window.FervorDocs?.activateSaved?.(item.id))return item.name;
 await window.FervorDocs?.openSaved(item.name);
 if(!await loadProject(item.project,{id:item.id,name:item.name,storedSignature:item.signature}))throw Error('The stitch project could not be opened.');
 document.body.classList.toggle('fv18-empty',!!item.project.fv18Blank);
 window.FervorDocs?.afterOpen();switchTab('layers');return item.name;
}
async function refreshRecentDesigns(){
 const root=$('recent-designs');if(!root)return;
 const rev=++recentRender;
 let items;
 try{items=await listRecentDesigns();}
 catch(_){if(rev===recentRender)root.textContent='Project Files is unavailable in this browser profile.';return;}
 if(rev!==recentRender)return;
 root.replaceChildren();$('recent-design-count').textContent=items.length?String(Math.min(8,items.length)):'';
 if(!items.length){const m=document.createElement('small');m.textContent='No saved designs yet.';root.append(m);return;}
 for(const item of items.slice(0,8)){
  const row=document.createElement('div');row.className='recent-entry';
  const button=document.createElement('button');button.className='recent-open';button.type='button';
  const name=document.createElement('strong');name.textContent=item.name;
  const sub=document.createElement('small');sub.textContent=new Date(item.modifiedAt).toLocaleString()+(item.testedAt?' · Tested':'');
  button.append(name,sub);
  button.addEventListener('click',async()=>{
   try{await openSavedStitch(await projectFiles.open(item.id));alertMessage('Opened saved design: '+item.name);}
   catch(e){alertMessage(e.message,true);}
  });
  const remove=document.createElement('button');remove.type='button';remove.className='recent-remove';remove.textContent='×';
  remove.title='Move to Recently Deleted';remove.setAttribute('aria-label','Move '+item.name+' to Recently Deleted');
  remove.addEventListener('click',async()=>{
   try{await projectFiles.edit('trash',item.id);alertMessage('Moved to Recently Deleted. You can restore it in Project Files.');}
   catch(e){alertMessage(e.message,true);}
  });
  row.append(button,remove);root.append(row);
 }
}
async function saveCurrentProject(){
 try{
  if(generationTimer){clearTimeout(generationTimer);rebuild();}
  clearTimeout(recentSaveTimer);recentSaveTimer=null;
  const item=await storeRecentDesign();
  alertMessage(item?'Saved to Project Files.':'Restore this project from Recently Deleted before saving.',!item);
 }catch(e){alertMessage('Could not save: '+e.message,true);}
}
function bindRecentDesigns(){
 $('recent-save').addEventListener('click',saveCurrentProject);
 $('recent-browse-files').addEventListener('click',e=>window.FervorFileBrowser.show(e.currentTarget,'stitch'));
 window.addEventListener('fervor:project-files-change',refreshRecentDesigns);
 window.addEventListener('fervor:project-file-renamed',e=>{
  if(e.detail.id===currentProjectId){sourceName=e.detail.name;window.FervorDocs?.afterOpen();}
 });
 refreshRecentDesigns();
}

function recordMachineExport(format,bytes){
 if(window.FervorMVP?.enabled)return;
 const id=currentProjectId||=projectFiles.key(), snapshot=projectSnapshot(), fileName=filename(format);
 const count=events.filter(ev=>ev.type==='stitch').length;
 const exportContext=window.FervorWorkspace.intelligenceContext(format),jobKey=window.FervorIntelligenceCore?.jobKey(exportContext);
 window.FervorObjectEngine?.recordExport?.(bytes,format,exportContext);
 window.FervorSewouts?.capture(bytes,{jobKey,id:crypto.randomUUID(),project:id,name:fileName,format,machine:machineId,
   hoop:selectedMachineHoop||UI.hoop.value,stitches:count,estimated_seconds:Number.isFinite(simTotalSeconds)?simTotalSeconds:null,
   settings:{...snapshot.settings,garment:snapshot.garment,placements:snapshot.shapeSettings?.map(o=>({style:o.style,spacing:o.spacing,angle:o.angle})),simulation:snapshot.simulation}},
   storeRecentDesign(snapshot));
}
function machineThreadCodes() {
 const codes = exportPalette.length ? exportPalette : palette;
 // Preserve saved swatches, including artwork created with the older display chart.
 return codes.map((code, i) => exportThreadHexes[i] ? fvNearestJefThread(exportThreadHexes[i]) : code);
}
function doExportJef(requestedFormat){if(hoopSwitching)return;if(generationTimer){clearTimeout(generationTimer);rebuild();}if(!events.length)return alertMessage('Generate a stitch plan before exporting.',true);
 readiness=machineAssessment(events);if(!readiness.ok){updateMachinePanel();return alertMessage('Export blocked: stitch path does not fit the selected physical hoop.',true);}
 try{const format=typeof requestedFormat==='string'?requestedFormat:machine()[1];
 if(format!=='JEF'){
  const threadCodes=machineThreadCodes();
  const bytes=machineFiles.write(format,events,{name:sourceName||'FERVOR',palette:threadCodes.map(i=>JefCore.threadHex(i)),cuts:JefCore.planTrims(events,trimOptions())});
  download(bytes,filename(format),'application/octet-stream');recordMachineExport(format,bytes);
  alertMessage('Exported '+format+'. '+(format==='PES'?'Verify the thread choices on your machine.':'Assign the thread colors on your machine.'));
  setStatus(format+' exported','success');return;
 }
 let value=UI.hoop.value,hoopCode=value==='auto'?'auto':parseInt(value,10),result=JefCore.write(events,{hoopCode,palette:machineThreadCodes(),...trimOptions()});
 let size=result.stats.width.toFixed(1)+' × '+result.stats.height.toFixed(1);
 if(result.stats.stitches!==result.parsed.events.filter(e=>e.type==='stitch').length)throw new Error('JEF round-trip stitch mismatch');
 if(result.stats.stitches>75000)alertMessage('Exported a high-stitch-count file. Review density and test carefully.',true);
 else alertMessage(`Exported ${result.stats.stitches.toLocaleString()} stitches (${size} mm) with ${result.stats.trims} JEF cutting markers. On Janome, enable Advanced → Cutting Command. Structurally checked only; machine cutting and stitch quality require a stitched sample.`);
 download(result.buffer,filename('JEF'),'application/octet-stream');recordMachineExport('JEF',result.buffer);setStatus('JEF exported','success');
 }catch(e){alertMessage('Export blocked: '+e.message,true);}}
function doExportSvg(){if(!events.length)return;let bounds=calcBounds(events),pad=5;let paths=[],points=[],color=0;
 function push(){if(points.length>1)paths.push(`<polyline points="${points.map(p=>p.map(n=>n.toFixed(2)).join(',')).join(' ')}" fill="none" stroke="${['#111111','#af543c','#376b85'][color%3]}" stroke-width="0.32" stroke-linecap="round" stroke-linejoin="round"/>`);points=[];}
 for(let ev of events){if(ev.type==='color'){push();color++;continue;}if(ev.type==='jump'){push();points.push([ev.x,ev.y]);continue;}points.push([ev.x,ev.y]);}push();
 let svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${bounds.w+2*pad}mm" height="${bounds.h+2*pad}mm" viewBox="${bounds.minx-pad} ${bounds.miny-pad} ${bounds.w+2*pad} ${bounds.h+2*pad}">${paths.join('\n')}</svg>`;
 download(svg,filename('svg'),'image/svg+xml');}
function projectSnapshot(withLayout=true){let data={app:'NOMU Stitch Lab',version:2.9,designChat:stitchChat,fvWorkspace:window.FervorDocs?.workspace||(window.FervorScreen?.active?'screen':'stitch'),mode,vectorHandoff,sourceName,fileId:currentProjectId,fv26Optimized:optimizeActive,fv26OriginalRouting:optimizePrevious,inverseArtwork:!!$('fv23-invert')?.checked,settings:getSettings(),manual,textLayers,annotations,noteVisibility,palette,sourceDataUrl:mode==='image'?sourceDataUrl:null,maskDataUrl:mode==='image'?maskCanvas.toDataURL('image/png'):null,imported:mode==='jef'?imported:null,originalBounds:mode==='jef'?originalBounds:null,jefLayers:jefLayers,preview:{mode:previewMode,fabric:previewFabric,thread:previewThread,original:false,threadCustom:previewCustom,threadColorMode:1,thickness:previewThickness},shapeSettings:mode==='image'?objects.map(o=>({cx:o.cx,cy:o.cy,style:o.style,patterns:o.patterns,startPoint:o.startPoint||null,spacing:o.spacing,angle:o.angle,enabled:o.enabled,dx:o.dx,dy:o.dy,scale:o.scale,stretchX:o.stretchX,stretchY:o.stretchY,borderEnabled:o.borderEnabled,borderWidth:o.borderWidth,borderStep:o.borderStep,borderPatterns:o.borderPatterns,borderPosition:o.borderPosition,borderOnly:o.borderOnly,borderUnderlay:o.borderUnderlay,chatSatinStep:o.chatSatinStep??null,chatDirection:o.chatDirection??null,fvNodeRings:o.fvNodeRings||null,threadCode:o.threadCode??null,threadHex:o.threadHex||null})):[],smallArea,garment,selectedMachineHoop,machineId,customHoop:PHYSICAL_HOOPS.Custom.slice(),stitchOrder:stitchOrderKeys,autoTrimBetweenParts:$('fv27-cut-between-parts').checked,trimMinDistanceMm:Number($('fv27-trim-min-distance').value)||0,secureRuns:$('secure-runs').checked,simulation:{spm:+$('sim-machine-speed').value,efficiency:+$('sim-efficiency').value,trimSeconds:+$('sim-trim-seconds').value,colorSeconds:+$('sim-color-seconds').value,playbackRate:+$('sim-playback-rate').value}};
 const layout=withLayout&&garmentView?.snapshot();if(layout)data.garmentLayout=layout;
 if(window.FervorScreen)data.fv8=window.FervorScreen.snapshot();
 return data;}
function exportProject(){const data=projectSnapshot();const {fileId,...portable}=data;download(JSON.stringify(portable),filename('json'),'application/json');storeRecentDesign(data).catch(e=>alertMessage('Could not save locally: '+e.message,true));}
async function loadProject(json,{id=null,name=null,storedSignature}={}){scanRevision++;stitchSubject=null;window.FervorVision?.panel($('sl-analysis'),null);fvNodeSelection=null;fvNodeDrag=null;focusedOrderPart=checkedPart=null;try{let p=typeof json==='string'?JSON.parse(json):structuredClone(json);if(p.app!=='NOMU Stitch Lab')throw new Error('Unknown project format');window.FervorScreen?.restore(p.fv8);clearTimeout(recentSaveTimer);recentSaveTimer=null;
 restoreMachine(p.machineId,p.selectedMachineHoop,p.customHoop,p.settings?.width);
 if($('fv23-invert'))$('fv23-invert').checked=!!p.inverseArtwork; if(p.mode==='image'){if(!await loadImage(p.sourceDataUrl,p.sourceName,p.maskDataUrl))return false;}
 else {mode='jef';vectorHandoff=false;sourceName=p.sourceName;imported=p.imported;originalBounds=p.originalBounds;palette=p.palette||[1];sourceImage=null;jefLayers=Array.isArray(p.jefLayers)?p.jefLayers:splitJefIntoLayers(imported,originalBounds.center);nextJefLayerId=Math.max(1,...jefLayers.map(x=>x.id||0))+1;selectedJefLayerId=null;selectedParts.clear();syncMode();}
 if(!hoopSwitching)garmentView?.restore(p.garmentLayout);
 stitchChat=window.FervorDesignChat?.restore(p.designChat);currentProjectId=id;openedVersion=null;sourceName=name||sourceName;
 setSettings({...p.settings,satinDirection:p.settings?.satinDirection||'auto',satinOverlap:p.settings?.satinOverlap??.25});
 previewMode=Object.hasOwn(STITCH_PREVIEW_LABELS,p.preview?.mode)?p.preview.mode:DEFAULT_PREVIEW_MODE;
 previewOriginal=false;$('preview-original').checked=false;
 previewCustom=/^#[0-9a-f]{6}$/i.test(p.preview?.threadCustom||'')?p.preview.threadCustom:'#b44835';$('preview-custom').value=previewCustom;
 previewThread=p.preview&&(p.preview.threadColorMode||p.preview.thread!=='charcoal')&&(THREAD_SWATCHES[p.preview.thread]||p.preview.thread==='custom')?p.preview.thread:'auto';
 $('preview-thread').value=previewThread;
 if(p.preview){previewFabric=FABRIC_SWATCHES[p.preview.fabric]?p.preview.fabric:'linen';previewThickness=Math.max(.25,Math.min(.60,Number(p.preview.thickness)||.38));$('preview-fabric').value=previewFabric;$('preview-thread').value=previewThread;$('preview-thickness').value=previewThickness;$('preview-thickness-label').textContent=previewThickness.toFixed(2)+' mm';syncViewButtons();}
 manual=p.manual||[];textLayers=Array.isArray(p.textLayers)?p.textLayers.filter(t=>t&&typeof t==='object').map(lettering.fields):[];selectedText=-1;refreshTextPicker();
 if(p.mode==='image'){selectedParts.clear();jefLayers=Array.isArray(p.jefLayers)?p.jefLayers:[];nextJefLayerId=Math.max(1,...jefLayers.map(x=>x.id||0))+1;selectedJefLayerId=null;updateObjects(true);for(let old of p.shapeSettings||[]){let shape=objects.find(o=>Math.hypot(o.cx-old.cx,o.cy-old.cy)<4);if(shape)Object.assign(shape,{style:old.style,patterns:old.patterns,startPoint:old.startPoint||null,angle:old.angle,spacing:old.spacing,enabled:old.enabled,dx:old.dx,dy:old.dy,scale:old.scale,stretchX:old.stretchX||1,stretchY:old.stretchY||1,borderEnabled:old.borderEnabled??false,borderWidth:old.borderWidth??1.8,borderStep:old.borderStep??.36,borderPatterns:old.borderPatterns,borderPosition:old.borderPosition??'center',borderOnly:old.borderOnly??false,borderUnderlay:old.borderUnderlay??true,chatSatinStep:old.chatSatinStep,chatDirection:old.chatDirection,fvNodeRings:old.fvNodeRings||null,threadCode:old.threadCode??null,threadHex:old.threadHex||null});}fillObjectPicker();}
 vectorHandoff=mode==='image'&&(p.vectorHandoff===true||(p.vectorHandoff===undefined&&maskCanvas.width===640&&maskCanvas.height===360&&!objects.length&&editableVectorLayers().length>0));
 syncMode();
 optimizeActive=!!p.fv26Optimized;optimizePrevious=p.fv26OriginalRouting||null;$('fv26-revert-plan').hidden=!optimizeActive;$('fv26-fix-report').hidden=true;
 $('secure-runs').checked=!!p.secureRuns;$('fv27-cut-between-parts').checked=p.autoTrimBetweenParts!==false;$('fv27-trim-min-distance').value=String(p.trimMinDistanceMm??3);stitchOrderKeys=Array.isArray(p.stitchOrder)?p.stitchOrder.slice():[];if(Number.isFinite(p.smallArea))smallArea=p.smallArea;if(p.garment)garment=p.garment; $('garment-select').value=garment;
 const backing={cap:'cap backing',tshirt:'cut-away backing',patch:'firm tear-away backing',towel:'cut-away backing and water-soluble topping'}[garment];$('stabilizer-note').textContent=backing?'Use '+backing+'.':'Choose a backing for the garment.';
 if(p.simulation){for(const [key,value] of Object.entries({'sim-machine-speed':p.simulation.spm,'sim-efficiency':p.simulation.efficiency,'sim-trim-seconds':p.simulation.trimSeconds,'sim-color-seconds':p.simulation.colorSeconds,'sim-playback-rate':p.simulation.playbackRate}))if(value!==undefined&&value!==null)$(key).value=value;}
 restoreNotes(p.annotations,p.noteVisibility??'pins');
 for(const L of jefLayers){
  const src=L.fvSource,r=L.fvRecipe;
  if(!src?.physical||!r||L.authoredStitches)continue;
  const figure=src.nomuFigure||(L.name==='NOMU mark'&&src.rings?.length===2);
  if(figure)src.nomuFigure=true;
  if(!src.nomuProfile&&r.nomuReference!==false&&(figure||src.oval)){
   src.nomuProfile=figure?'figure':'oval';
   if(src.oval&&r.ovalMode===undefined&&(r.ovalWidth??4.3)===4.3)r.ovalMode='scale';
   if(r.satinMax===6.5&&!r.startPoint&&(!r.patterns?.satin||r.patterns.satin==='smooth'))r.satinMax=8;
  }
  if(figure||src.oval)fvRegenerateLayer(L);
 }
 for(let i=1;i<jefLayers.length;i++){
  const oval=jefLayers[i],mark=jefLayers[i-1];
  if(oval.name==='NOMU oval'&&mark.name==='NOMU mark'&&oval.fvSource?.oval&&mark.fvSource?.nomuProfile==='figure'
    &&!oval.nomuEmblem&&!mark.nomuEmblem&&Math.hypot((oval.dx||0)-(mark.dx||0),(oval.dy||0)-(mark.dy||0))<1){
   mark.nomuEmblem=oval.nomuEmblem=createEditorId();
  }
 }
 refreshLayerList();$('min-area').value=smallArea;$('prepare-clean-area').value=String(smallArea);$('min-area-out').textContent=smallArea.toFixed(2)+' mm²';syncViewButtons();fitOnNextRebuild=true;
 if(storedSignature!==undefined){
  clearTimeout(generationTimer);rebuild();
  openedVersion={stored:storedSignature,working:projectFiles.signature('stitch',projectSnapshot(),events)};
 }else queueRebuild();
 setStatus('Project restored','success');if(window.FervorScreen?.active)window.FervorScreen.draw();return true;}
 catch(e){alertMessage('Could not open project: '+e.message,true);return false;}}