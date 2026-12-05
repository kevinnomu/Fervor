/* AI Mockups: the precise stitch instructions stay unchanged. Images are editorial concepts. */
let aiLastImage=null,aiReferenceImage=null,aiBusy=false;
function aiServerBase(){return location.protocol==='http:'&&['127.0.0.1','localhost'].includes(location.hostname)?'':null;}
function aiSetStatus(msg,err=false){$('ai-result-status').textContent=msg;$('ai-result-status').style.color=err?'#a04739':'#315944';}
function aiShowComparison(){ $('ai-result').hidden=false;$('ai-result').scrollIntoView({behavior:'smooth',block:'center'}); }
function aiSettingsSummary(){
 const st=getSettings(),b=calcBounds(events),s=events.filter(v=>v.type==='stitch').length;
 $('ai-configuration').textContent=`${b.w.toFixed(1)} × ${b.h.toFixed(1)} mm · ${s.toLocaleString()} stitches · ${previewThread} thread · ${previewFabric} fabric · ${st.style} · ${st.spacing.toFixed(2)} mm fill rows${st.crossEnabled?' · crosshatch':''} · ${st.underlayType} underlay · ${selectedMachineHoop} hoop`;
}
function aiCaptureCurrent(){
 const oldMode=previewMode,oldZoom=viewZoom,oldScrub=$('seq-scrub').value,oldSimCursor=simCursor;
 try{
  previewMode='realistic';viewZoom=1;$('seq-scrub').value=1000;simCursor=events.length;cleanCapture=true;render();
  const output=document.createElement('canvas');output.width=1024;output.height=768;
  const oc=output.getContext('2d');oc.fillStyle='#e9e2d4';oc.fillRect(0,0,1024,768);
  const ratio=Math.min(1024/canvas.width,768/canvas.height),w=canvas.width*ratio,h=canvas.height*ratio;
  oc.drawImage(canvas,(1024-w)/2,(768-h)/2,w,h);
  return output.toDataURL('image/png');
 }finally{cleanCapture=false;previewMode=oldMode;viewZoom=oldZoom;$('seq-scrub').value=oldScrub;simCursor=oldSimCursor;render();}
}
function aiGetReference(){const url=aiCaptureCurrent();aiReferenceImage=url;$('ai-source-preview').src=url;return url;}
function aiCollectRequest(){
 const st=getSettings(),bb=calcBounds(events);
 const styles=mode==='image'?objects.filter(o=>o.enabled).slice(0,300).map(o=>({style:o.style,angle:o.angle,spacing:o.spacing,border:o.borderEnabled?{width:o.borderWidth,placement:o.borderPosition}:null})):[];
 return {image:aiGetReference(), scene:$('ai-scene').value,placement:$('ai-placement').value,accuracy:$('ai-accuracy').value,model:$('ai-model').value,
  fabric:previewFabric,thread:previewThread,garment:st.fabricType,stitchMethod:st.style,crosshatch:st.crossEnabled,fillAngle:st.fillAngle,
  size_mm:[Math.round(bb.w*10)/10,Math.round(bb.h*10)/10],objectStyles:styles, lettering:textLayers.map(t=>t.content).filter(Boolean).join(' ').slice(0,150),
  extras:$('ai-extra').value.trim().slice(0,450),uprightEmblem:$('ai-upright-emblem').checked};
}
async function aiHealth(){
 try{if(aiServerBase()===null)throw new Error('Open this editor through the local server for AI mockups.');
 const r=await fetch('/api/health',{cache:'no-store'});if(!r.ok)throw new Error('Server unavailable');const j=await r.json();
 $('ai-connection').textContent=j.ai_ready?'AI server connected. Your API key stays on your computer; the current reference image will be sent only when you press Generate.':'Local server is running without an API key. Restart it and enter an API key to enable generation.';
 $('ai-connection').classList.toggle('ok',!!j.ai_ready);return !!j.ai_ready;
 }catch(e){$('ai-connection').classList.remove('ok');$('ai-connection').textContent='AI generation needs the ZIP package’s local Python server. Open the HTML through http://127.0.0.1:7867/. The editor remains usable offline.';return false;}
}
async function aiGenerate(){
 if(aiBusy)return;
 aiSettingsSummary();const req=aiCollectRequest();aiShowComparison();
 if(!await aiHealth()){aiSetStatus('AI service not connected. Start NOMU_AI_Server.py from the ZIP with an OpenAI API key to generate a render.',true);return;}
 aiBusy=true;$('ai-generate').disabled=true;$('ai-generate').textContent='Generating image…';aiSetStatus('Generating an image from the configured design and selected garment.');
 try{
  const res=await fetch('/api/render',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(req)});
  const json=await res.json();if(!res.ok||!json.image)throw new Error(json.error||'No image was returned.');
  aiLastImage='data:image/png;base64,'+json.image;
  $('ai-result-preview').src=aiLastImage;$('ai-result-preview').hidden=false;$('ai-image-placeholder').hidden=true;$('ai-save-render').disabled=false;
  aiSetStatus(`Generated from ${req.size_mm.join(' × ')} mm stitch reference · ${req.scene} · ${req.thread} thread on ${req.fabric}. Concept visualization; not a physical stitch guarantee.`);
 }catch(e){aiSetStatus('AI rendering failed: '+e.message,true);}
 finally{aiBusy=false;$('ai-generate').disabled=false;$('ai-generate').textContent='Generate AI mockup';}
}
function aiDownloadReference(){const url=aiReferenceImage||aiGetReference();const a=document.createElement('a');a.href=url;a.download=filename('png').replace('.png','_AI_REFERENCE.png');a.click();}
function aiDownloadResult(){if(!aiLastImage)return;const a=document.createElement('a');a.href=aiLastImage;a.download=filename('png').replace('.png','_AI_MOCKUP.png');a.click();}
function aiBindControls(){
 $('ai-generate').addEventListener('click',aiGenerate);
 $('ai-open-result').addEventListener('click',()=>{aiSettingsSummary();aiGetReference();aiShowComparison();aiSetStatus('Current configured stitches. AI render available after connecting local server.');});
 $('ai-reference-download').addEventListener('click',aiDownloadReference);
 $('ai-save-reference').addEventListener('click',aiDownloadReference);
 $('ai-save-render').addEventListener('click',aiDownloadResult);
 $('ai-close-result').addEventListener('click',()=>{$('ai-result').hidden=true;});
 $('ai-scene').addEventListener('change',()=>{if($('ai-scene').value==='cap')$('ai-placement').value='center front';});
 aiHealth();
}

// 500E LE SEW-OUT SIMULATION: estimates are modeled, never firmware-derived times.
let simCursor=0,simElapsed=0,simTotalSeconds=0,simPlaying=false,simLastFrame=0,simLastDraw=0;
let simTimes=new Float64Array(1),simStitches=new Uint32Array(1),simActiveStitches=0,simBreakdown=null;
let simRaf=0,simUiWired=false;
function simFormat(seconds){if(!Number.isFinite(seconds))return '—';let s=Math.max(0,Math.round(seconds));const h=Math.floor(s/3600),m=Math.floor(s%3600/60),sec=s%60;return h?`${h}h ${String(m).padStart(2,'0')}m ${String(sec).padStart(2,'0')}s`:`${m}m ${String(sec).padStart(2,'0')}s`;}
function simInputs(){return {spm:+$('sim-machine-speed').value||600,util:(+$('sim-efficiency').value||80)/100,trim:+$('sim-trim-seconds').value||0,color:+$('sim-color-seconds').value||0};}
function stopSimulation(){if(simRaf)cancelAnimationFrame(simRaf);simRaf=0;simPlaying=false;simLastFrame=0;const b=$('sim-play');if(b){b.textContent='▶ Play';b.setAttribute('aria-label','Play stitch simulation');}}
function recalculateSimTimes(){
 const p=simInputs(),trimLimit=Number($('seq-trim').value),base=60/(p.spm*p.util);
 simTimes=new Float64Array(events.length+1);simStitches=new Uint32Array(events.length+1);
 let t=0,stitches=0,jumps=0,trimCount=0,colorCount=0,manualTime=0,travelTime=0;let prev={x:0,y:0};
 for(let i=0;i<events.length;i++){
  const e=events[i];
  if(e.type==='color'){colorCount++;t+=p.color;manualTime+=p.color;}
  else if(e.type==='stitch'){stitches++;t+=base;prev=e;}
  else if(e.type==='jump'){
   jumps++;const d=Math.hypot(e.x-prev.x,e.y-prev.y);
   // The Janome manual provides no travel-speed specification; use an explicit provisional model.
   const dt=.08+d/150;travelTime+=dt;t+=dt;
   if(trimLimit>0&&d>=trimLimit){trimCount++;t+=p.trim;}
   prev=e;
  }
  simTimes[i+1]=t;simStitches[i+1]=stitches;
 }
 simTotalSeconds=t;simActiveStitches=stitches;
 const sew=stitches*base,trims=trimCount*p.trim;
 simBreakdown={sew,travel:travelTime,trims,colors:manualTime,trimCount,jumps,colorCount,stitches,rawMinimum:stitches*60/p.spm};
 if(simCursor>events.length)simCursor=events.length;
 simElapsed=simTimes[simCursor]||0;
 updateSimulationUI();
}
function simEventForTime(sec){let lo=0,hi=simTimes.length-1;while(lo<hi){const mid=(lo+hi+1)>>1;if(simTimes[mid]<=sec)lo=mid;else hi=mid-1;}return lo;}
function simSetCursor(next,redraw=true){simCursor=Math.max(0,Math.min(events.length,Math.floor(next)));simElapsed=simTimes[simCursor]||0;updateSimulationUI();if(redraw)render();}
function updateSimulationUI(){
 const p=events.length?simCursor/events.length:1;
 $('seq-scrub').value=Math.round(p*1000);$('seq-scrub-out').textContent=(100*p).toFixed(1)+'%';
 $('sim-time-total').textContent=simFormat(simTotalSeconds);
 $('sim-time-remaining').textContent=simFormat(simTotalSeconds-simElapsed);
 $('sim-count').textContent=(simStitches[simCursor]||0).toLocaleString()+' / '+simActiveStitches.toLocaleString();
 $('sim-current-percent').textContent=(100*p).toFixed(1)+'%';$('sim-progress-fill').style.width=(100*p).toFixed(2)+'%';
 const b=simBreakdown;
 if(b)$('sim-time-breakdown').innerHTML=`<div><span>Needle sewing</span><strong>${simFormat(b.sew)}</strong></div><div><span>Jump travel (${b.jumps}) · provisional</span><strong>${simFormat(b.travel)}</strong></div><div><span>Likely trims (${b.trimCount}) · modeled</span><strong>${simFormat(b.trims)}</strong></div><div><span>Color-change pauses (${b.colorCount})</span><strong>${simFormat(b.colors)}</strong></div><div style="margin-top:4px;border-top:1px solid #e1ebe3;padding-top:5px"><span>Theoretical sewing floor at max speed</span><strong>${simFormat(b.rawMinimum)}</strong></div>`;
 $('sim-efficiency-out').textContent=$('sim-efficiency').value+'% of maximum';
 $('sim-trim-seconds-out').textContent=Number($('sim-trim-seconds').value).toFixed(1)+' seconds';
 $('sim-color-seconds-out').textContent=$('sim-color-seconds').value+' seconds';
}
function resetSimulationForRebuild(){stopSimulation();simCursor=events.length;recalculateSimTimes();}
function simFrame(now){
 if(!simPlaying)return;
 if(!simLastFrame)simLastFrame=now;
 const dt=Math.min(.25,Math.max(0,(now-simLastFrame)/1000));simLastFrame=now;
 simElapsed=Math.min(simTotalSeconds,simElapsed+dt*(+$('sim-playback-rate').value||1));
 simCursor=simEventForTime(simElapsed);
 if(now-simLastDraw>=85||simCursor>=events.length){simLastDraw=now;updateSimulationUI();render();}
 if(simCursor>=events.length){stopSimulation();updateSimulationUI();render();return;}
 simRaf=requestAnimationFrame(simFrame);
}
function startSimulation(){if(!events.length)return;if(simPlaying){stopSimulation();return;}if(simCursor>=events.length)simSetCursor(0);
 simPlaying=true;simLastFrame=0;simLastDraw=0;$('sim-play').textContent='Ⅱ Pause';$('sim-play').setAttribute('aria-label','Pause stitch simulation');simRaf=requestAnimationFrame(simFrame);
}
function simStep(forward){stopSimulation();let next=simCursor;
 if(forward){do{next++;}while(next<events.length&&events[next-1]?.type!=='stitch');}
 else {do{next--;}while(next>0&&events[next-1]?.type!=='stitch');}
 simSetCursor(next);
}
function bindSimulationControls(){if(simUiWired)return;simUiWired=true;
 $('seq-scrub').addEventListener('input',()=>{stopSimulation();simSetCursor(events.length*(+$('seq-scrub').value/1000));});
 $('sim-play').addEventListener('click',startSimulation);
 $('sim-reset').addEventListener('click',()=>{stopSimulation();simSetCursor(0);});
 $('sim-end').addEventListener('click',()=>{stopSimulation();simSetCursor(events.length);});
 $('sim-back').addEventListener('click',()=>simStep(false));$('sim-next').addEventListener('click',()=>simStep(true));
 for(const k of ['sim-machine-speed','sim-efficiency','sim-trim-seconds','sim-color-seconds'])$(k).addEventListener('input',()=>{stopSimulation();const ratio=events.length?simCursor/events.length:1;recalculateSimTimes();simSetCursor(Math.round(events.length*ratio),false);});
 $('seq-trim').addEventListener('change',()=>{const ratio=events.length?simCursor/events.length:1;recalculateSimTimes();simSetCursor(Math.round(events.length*ratio),false);});
 $('sim-playback-rate').addEventListener('change',()=>{simLastFrame=0;});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stopSimulation();});
 recalculateSimTimes();
}

function bindGarment(){
 function finishPending(){if(generationTimer){clearTimeout(generationTimer);rebuild();}}
 function resizeWidth(value){
  finishPending();const stitches=events.filter(e=>e.type==='stitch'),current=calcBounds(stitches).w,ratio=value/current;
  if(!stitches.length||!(value>=5&&value<=500&&current>.1&&Number.isFinite(ratio)))return;
  const srcWidth=getSettings().width*ratio;
  if((mode==='jef'||objects.length||manual.length)&&(srcWidth<+UI.width.min||srcWidth>+UI.width.max)){alertMessage('That size exceeds the artwork width range for this hoop.',true);return;}
  captureLayerUndo();
  if(mode==='image')for(const l of jefLayers){
   l.dx=((l.center?.x||0)+(l.dx||0))*ratio-(l.center?.x||0);
   l.dy=((l.center?.y||0)+(l.dy||0))*ratio-(l.center?.y||0);
   l.scaleX=(l.scaleX??1)*ratio;l.scaleY=(l.scaleY??1)*ratio;
  }
  for(const t of textLayers){t.height*=ratio;t.x*=ratio;t.y*=ratio;}
  UI.width.value=srcWidth;UI.sizeNumber.value=UI.width.value;updateNumbers();rebuild();
 }
 garmentView=window.FervorGarmentControls.bind({
  view:()=>previewMode,paint:render,save:scheduleRecentSave,notice:msg=>alertMessage(msg,true),
  stamp:()=>garmentStamp(true),addFile:async file=>{await window.FervorWorkspace.addImage(file);finishPending();},
  capture(){finishPending();return structuredClone({...projectSnapshot(false),fv18Blank:document.body.classList.contains('fv18-empty')});},
  blank(previous){
   const c=document.createElement('canvas');c.width=640;c.height=360;const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);
   const url=c.toDataURL();return {app:previous.app,mode:'image',sourceName:previous.sourceName,settings:{...previous.settings},selectedMachineHoop:previous.selectedMachineHoop,machineId:previous.machineId,garment:previous.garment,
    sourceDataUrl:url,maskDataUrl:url,preview:{...previous.preview},manual:[],jefLayers:[],textLayers:[],annotations:[],fv18Blank:true};
  },
  async open(project,view){
   const id=currentProjectId,name=sourceName;hoopSwitching=true;stopSimulation();
   try{clearTimeout(recentSaveTimer);clearTimeout(generationTimer);generationTimer=recentSaveTimer=null;
    if(!await loadProject(project,{id,name}))throw Error('Unable to load this hoop.');
    layerHistory=[];futureLayerHistory=[];undoStack=[];redoStack=[];undoKinds.length=redoKinds.length=0;
    previewMode=view;document.body.classList.toggle('fv18-empty',!!project.fv18Blank);finishPending();syncViewButtons();
   }finally{hoopSwitching=false;}
  }
 });
 $('garment-width').addEventListener('change',e=>{resizeWidth(Number(e.target.value));e.target.value=events.length?calcBounds(events.filter(x=>x.type==='stitch')).w.toFixed(1):'';});
 $('fv22-toolrail').addEventListener('click',e=>{
  if(previewMode==='garment'&&e.target.closest('[data-tool],#sl-shapes,#sl-align')){previewMode='thread';syncViewButtons();}
 },true);
}