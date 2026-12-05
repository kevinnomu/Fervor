/* Actual part thread assignments. Preview, portable source and machine output
   consume these same fields; merely opening a project never changes them. */
function flushStitchGeneration(){if(generationTimer){clearTimeout(generationTimer);rebuild();}}
function threadPart(key){
 const [kind,value]=String(key).split(':'),id=Number(value);
 const part=kind==='shape'?objects.find(o=>o.id===id):kind==='jef'?jefLayers.find(L=>L.id===id):kind==='text'?textLayers[id]:kind==='manual'?manual[id]?.[0]:null;
 return part?{key,kind,id,part}:null;
}
function selectedThreadKeys(){return new Set([...selectedParts].map(key=>key.replace(/^raster:/,'shape:')).concat(focusedOrderPart?[focusedOrderPart]:[]));}
function embroideryState(){
 const selected=selectedThreadKeys(),widthControl=vectorHandoff&&editableVectorLayers().length?'vector-design-width':'size-number';
 return {name:sourceName,id:currentProjectId,view:previewMode,source:mode==='image'&&!vectorHandoff,
  width:Number($(widthControl).value),widthControl,hoop:selectedMachineHoop,machine:machineId,method:UI.style.value,
  ready:readiness.ok,issues:readiness.hard.slice(),stats:lastStats?{...lastStats}:null,
  canUndo:!!(layerHistory.length||undoStack.length),canRedo:!!(futureLayerHistory.length||redoStack.length),
  lettering:selectedText>=0?{index:selectedText,...textLayers[selectedText]}:null,
  parts:stitchOrderItems.map(item=>{const r=threadPart(item.key),L=r?.part,micro=r?.kind==='text'&&lettering.isMicro(L.font)&&lettering.supports(L.content);
   return {key:item.key,name:item.name,stitches:item.stitches,code:item.thread,
    hex:L?.threadHex||JefCore.threadHex(item.thread)||'#888888',selected:selected.has(item.key),
    editable:!!r,canFill:!micro,canRestitch:!!r&&(r.kind==='shape'||r.kind==='text'||r.kind==='jef'&&!!L.fvSource&&!L.authoredStitches),
    method:r?.kind==='shape'?(L.style==='auto'?UI.style.value:L.style):r?.kind==='text'?(micro?(L.borderEnabled?'':'outline'):L.style):L?.fvRecipe?.type};})};
}
function assignThread(code,scope='selected'){
 code=Number(code);const hex=JefCore.threadHex(code);
 if(!Number.isInteger(code)||!hex)throw Error('Choose a supported JEF thread code.');
 if(!['selected','all'].includes(scope))throw Error('Choose selected parts or all parts.');
 flushStitchGeneration();const selected=selectedThreadKeys();
 const parts=stitchOrderItems.filter(item=>scope==='all'||selected.has(item.key)).map(item=>threadPart(item.key)).filter(Boolean);
 if(!parts.length)throw Error('Select a stitched part first.');
 const changed=parts.filter(({part})=>part.threadCode!==code||part.threadHex!==hex);
 if(!changed.length)return 0;
 captureLayerUndo();
 for(const {kind,part}of changed){part.threadCode=code;part.threadHex=hex;if(kind==='text')part.color=hex;}
 rebuild();refreshLayerList();return changed.length;
}
function selectThreadPart(key,add=false){
 if(!threadPart(key))throw Error('That stitch part is no longer available.');
 const [kind,id]=key.split(':');
 if(add&&kind!=='manual')selectPart(kind==='shape'?'raster':kind,+id,{ctrlKey:true});
 else selectOrderPart(key);
 window.FervorMVPEmbroidery?.sync?.();
}
function moveThreadPart(key,delta){
 flushStitchGeneration();const i=stitchOrderKeys.indexOf(key),to=i+delta;
 if(![-1,1].includes(delta)||i<0||to<0||to>=stitchOrderKeys.length)return false;
 captureLayerUndo();moveOrderKey(key,delta);flushStitchGeneration();return true;
}
function setEmbroideryMethod(style,scope='selected'){
 if(!['fill','outline'].includes(style))throw Error('Choose solid tatami or running stitch.');
 flushStitchGeneration();const selected=selectedThreadKeys();
 const parts=scope==='artwork'?objects.filter(o=>o.enabled).map(part=>({kind:'shape',part})):
  stitchOrderItems.filter(item=>selected.has(item.key)).map(item=>threadPart(item.key)).filter(Boolean);
 if(scope!=='artwork'&&!parts.length)throw Error('Select an editable part first.');
 if(parts.some(r=>r.kind==='manual'||r.kind==='jef'&&(!r.part.fvSource||r.part.authoredStitches)))throw Error('Imported needle paths are preserved. Their thread colors and order can be changed.');
 if(style==='fill'&&parts.some(r=>r.kind==='text'&&lettering.isMicro(r.part.font)&&lettering.supports(r.part.content)))throw Error('Single-line lettering uses running stitches. Choose Collegiate for filled letters.');
 captureLayerUndo();
 if(scope==='artwork'){UI.style.value=style;$('sl-solid-coverage').checked=true;syncStitchPicker('stitch-style',{});}
 for(const {kind,part}of parts){
  part.borderEnabled=false;part.borderOnly=false;
  if(kind==='jef'){part.fvRecipe={...part.fvRecipe,type:style,patterns:{},solidCoverage:true};fvRegenerateLayer(part);}
  else{part.style=style;part.patterns={};}
 }
 if(selectedText>=0)setTextFields(textLayers[selectedText]);
 rebuild();refreshLayerList();return parts.length;
}
async function undoEmbroidery(redoAction=false){
 const from=redoAction?redoKinds:undoKinds,to=redoAction?undoKinds:redoKinds,kind=from.pop();
 if(kind)to.push(kind);
 if(kind==='mask')await (redoAction?redo():undo());else undoLayers(redoAction);
 flushStitchGeneration();refreshLayerList();window.FervorMVPEmbroidery?.sync?.();
}
function drawOrderThumbnail(canvas,points){
 let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
 let previous=null;
 for(const point of points){
  if(point.type==='stitch'&&!point.travel){
   const start=previous||point;
   minX=Math.min(minX,start.x,point.x);minY=Math.min(minY,start.y,point.y);
   maxX=Math.max(maxX,start.x,point.x);maxY=Math.max(maxY,start.y,point.y);
  }
  previous=point;
 }
 if(!Number.isFinite(minX))return;
 const {width,height}=canvas;
 const scale=Math.min((width-14)/Math.max(.1,maxX-minX),(height-14)/Math.max(.1,maxY-minY));
 const ctx=canvas.getContext('2d');
 ctx.setTransform(scale,0,0,scale,width/2-scale*(minX+maxX)/2,height/2-scale*(minY+maxY)/2);
 ctx.strokeStyle='#e0eee4';ctx.lineWidth=1.65/scale;ctx.lineCap='round';ctx.lineJoin='round';
 ctx.beginPath();
 previous=null;
 let sewn=false;
 for(const point of points){
  if(point.type==='stitch'&&!point.travel&&previous){
   if(!sewn)ctx.moveTo(previous.x,previous.y);
   ctx.lineTo(point.x,point.y);
   sewn=true;
  }else sewn=false;
  previous=point;
 }
 ctx.stroke();
 canvas.dataset.drawn='true';
}
function orderThumbnail(part){
 if(!part.thumbnail){
  const canvas=document.createElement('canvas');
  canvas.width=96;canvas.height=72;canvas.className='order-thumbnail';
  canvas.setAttribute('aria-hidden','true');
  part.thumbnail=canvas;
 }
 const canvas=part.thumbnail;
 if(!canvas.dataset.drawn)drawStitchThumbnailWhenVisible(canvas,()=>drawOrderThumbnail(canvas,part.previewEvents));
 return canvas;
}
function renderOrderList(){
 const list=$('order-list');if(!list)return;
 detachStitchThumbnails(list);
 list.replaceChildren();
 const set=$('order-show-numbers');if(set){set.textContent=UI.showSequence.checked?'Hide order numbers':'Show order numbers';set.setAttribute('aria-pressed',String(UI.showSequence.checked));}
 const hoop=$('order-show-hoop');if(hoop)hoop.textContent='Hoop outline: '+(UI.showHoop.checked?'On':'Off');
 const jump=$('order-show-jumps');if(jump)jump.textContent='Travel paths: '+(UI.showJumps.checked?'On':'Off');
 if(!stitchOrderItems.length){list.innerHTML='<li class="order-empty">No embroidery parts available.</li>';return;}
 stitchOrderItems.forEach((part,i)=>{
  const li=document.createElement('li');li.className='order-item';li.draggable=true;li.dataset.orderKey=part.key;
  const no=document.createElement('span');no.className='order-index';no.textContent=String(i+1).padStart(2,'0');
  const detail=document.createElement('button');detail.type='button';detail.className='order-detail';
  detail.setAttribute('aria-label','Select '+part.name);
  detail.append(orderThumbnail(part));
  const caption=document.createElement('span');caption.className='fv-order-caption';
  detail.addEventListener('click',()=>selectOrderPart(part.key));
  const title=document.createElement('strong');title.textContent=part.name;
  const sub=document.createElement('small');sub.textContent=part.stitches.toLocaleString()+' stitches'+(part.stops?' · '+part.stops+' appliqué stops':'');caption.append(title,sub);detail.append(caption);
  const actions=document.createElement('div');actions.className='order-actions';
  const up=document.createElement('button');up.type='button';up.title='Sew earlier';up.setAttribute('aria-label','Move '+part.name+' earlier');up.textContent='↑';up.disabled=i===0;up.addEventListener('click',()=>moveOrderKey(part.key,-1));
  const down=document.createElement('button');down.type='button';down.title='Sew later';down.setAttribute('aria-label','Move '+part.name+' later');down.textContent='↓';down.disabled=i===stitchOrderItems.length-1;down.addEventListener('click',()=>moveOrderKey(part.key,1));
  actions.append(up,down);li.append(no,detail,actions);
  li.addEventListener('dragstart',e=>{li.classList.add('dragging');e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',part.key);});
  li.addEventListener('dragend',()=>li.classList.remove('dragging'));
  li.addEventListener('dragover',e=>{e.preventDefault();e.dataTransfer.dropEffect='move';});
  li.addEventListener('drop',e=>{e.preventDefault();const from=e.dataTransfer.getData('text/plain');moveOrderKeyTo(from,part.key);});
  list.append(li);
 });
 syncOrderSelection();
 $('order-feedback').textContent=`${stitchOrderItems.length} editable parts · Changes affect JEF export and stitch playback.`;
}
function bindStitchOrder(){
 $('order-show-numbers').addEventListener('click',()=>{UI.showSequence.checked=!UI.showSequence.checked;renderOrderList();render();});
 $('order-show-hoop').addEventListener('click',()=>{UI.showHoop.checked=!UI.showHoop.checked;renderOrderList();render();});
 $('order-show-jumps').addEventListener('click',()=>{UI.showJumps.checked=!UI.showJumps.checked;renderOrderList();render();});
 $('order-auto').addEventListener('click',()=>{stitchOrderKeys=stitchAutoKeys.slice();queueRebuild();});
 $('secure-runs').addEventListener('change',()=>queueRebuild());
 for(const id of ['fv27-cut-between-parts','fv27-trim-min-distance'])$(id).addEventListener('change',()=>{refreshTrimPreview();updateTravelAudit();render();});
}
function queueRebuild(){if(generationTimer)clearTimeout(generationTimer);setStatus('Preparing stitch plan…');generationTimer=setTimeout(rebuild,110);}
function trimOptions(){
 const enabled=$('fv27-cut-between-parts').checked;
 return {autoTrimBetweenParts:enabled,autoTrimExposedJumps:enabled,trimMinDistanceMm:Number($('fv27-trim-min-distance').value)||0};
}
function refreshTrimPreview(){
 const el=$('fv27-trim-count');if(!el)return;
 const opts=trimOptions(),count=JefCore.planTrims(events,opts).length;
 el.textContent=`${count} JEF cutting marker${count===1?'':'s'} planned`+(opts.autoTrimExposedJumps?' for qualifying jumps.': ' from the imported stitch data.');

}
function updateSequencePanel(){
 const panel=$('sequence-stats');if(!panel)return;
 const st=machineAssessment(events).stats;
 panel.innerHTML=`<strong>${sequenceStats.joined.toLocaleString()} stitched connections</strong> · ${sequenceStats.routeLength.toFixed(0)} mm of internal travel<br>`+
 `<strong>${st.internalJumps} within-shape jumps</strong> · ${st.externalJumps} between-shape/other jumps<br>`+
 `${st.jumpsAboveTrim} jumps would meet the selected auto-trim threshold · ${st.jumpLength.toFixed(0)} mm total jump travel`;
 refreshTrimPreview();
}

function reinforceDisjointRuns(src){
 // Add very short back-and-forth reinforcement stitches before/after jumps >=3mm.
 // Do not change imported machine files, which have their own authored stitch semantics.
 const ret=[];let previous=null;
 for(let i=0;i<src.length;i++){
  const e=src[i],next=src[i+1],after=src[i+2];
  if(e.type==='color'){ret.push(e);previous=null;continue;}
  ret.push(e);
  if(e.type==='stitch'&&next?.type==='jump'){
   const gap=Math.hypot(next.x-e.x,next.y-e.y);
   if(gap>=3&&previous?.type==='stitch'){
    const d=Math.hypot(e.x-previous.x,e.y-previous.y);
    if(d>=.5){const t=Math.min(.65,d*.35)/d;const a={...e,x:e.x-(e.x-previous.x)*t,y:e.y-(e.y-previous.y)*t,type:'stitch'};
     ret.push({...a,travel:undefined},{...e,type:'stitch',travel:undefined},{...a,travel:undefined},{...e,type:'stitch',travel:undefined});
    }
   }
  }
  if(e.type==='jump'&&previous?.type==='stitch'&&after?.type==='stitch'){
   const gap=Math.hypot(e.x-previous.x,e.y-previous.y),d=Math.hypot(after.x-e.x,after.y-e.y);
   if(gap>=3&&d>=.5){const t=Math.min(.65,d*.35)/d;
    const a={...e,x:e.x+(after.x-e.x)*t,y:e.y+(after.y-e.y)*t,type:'stitch'};
    ret.push({...a,travel:undefined},{...e,type:'stitch',travel:undefined},{...a,travel:undefined},{...e,type:'stitch',travel:undefined});
   }
  }
  previous=e;
 }
 return ret;
}
// v2.6: reversible, conservative cleanup of raster-generated needle movements.
// Keeps authored JEF/PES elements, text outlines, jump destinations, and stage transitions unchanged.
let optimizeActive=false,optimizePrevious=null,cleanupCount=0;
function thinRasterEvents(source){
 let cleaned=[],removed=0;
 for(let i=0;i<source.length;i++){
  const e=source[i],prev=cleaned.at(-1),next=source[i+1];
  const key=e.orderKey||'';
  if(e.type==='stitch'&&prev?.type==='stitch'&&next?.type==='stitch'&&key.startsWith('shape:')&&
      prev.orderKey===key&&next.orderKey===key&&!prev.role&&!e.role&&!next.role&&!prev.travel&&!e.travel&&!next.travel){
   const d=Math.hypot(e.x-prev.x,e.y-prev.y),bridge=Math.hypot(next.x-prev.x,next.y-prev.y);
   if(d<.25&&bridge<=3.2&&bridge>.35){
    const vx=next.x-prev.x,vy=next.y-prev.y;
    const t=((e.x-prev.x)*vx+(e.y-prev.y)*vy)/(bridge*bridge);
    const error=Math.hypot(e.x-(prev.x+t*vx),e.y-(prev.y+t*vy));
    if(t>=-.02&&t<=1.02&&error<=.09){removed++;continue;}
   }
  }
  cleaned.push(e);
 }
 cleanupCount=removed;
 return cleaned;
}
function optimizationReport(message,warning=false){const el=$('fv26-fix-report');if(!el)return;el.textContent=message;el.hidden=false;el.classList.toggle('warn',warning);}
function optimizationImproves(baseline,result){
 if(result.uncut>baseline.uncut||result.long>baseline.long||result.tooLong>baseline.tooLong
   ||result.maxStitch>Math.max(9,baseline.maxStitch)+0.001||result.cutCount>baseline.cutCount
   ||result.short>baseline.short||result.total>baseline.total+.5||result.sewLength>baseline.sewLength+.5)return false;
 return result.uncut<baseline.uncut||result.long<baseline.long||result.tooLong<baseline.tooLong||result.short<baseline.short
  ||result.cutCount<baseline.cutCount||result.total<baseline.total-.5;
}
function applyOptimization(){
 if(mode!=='image'){
  optimizationReport('This design was imported as machine stitch data. Automated path cleanup is disabled to preserve its authored JEF/PES order. Edit the source artwork or adjust stitch order manually.',true);return;
 }
 if(optimizeActive){optimizationReport('Optimization is already active. Review the audit and use Undo optimization to restore the prior plan.');return;}
 const baseline=makeTravelAudit();
 const backup={connect:$('seq-connect').checked,max:$('seq-max-link').value,order:$('seq-order').value};
 optimizePrevious=backup;
 $('seq-connect').checked=true;$('seq-max-link').value=Math.max(20,+backup.max||14);
 // Does not replace user-defined manual ordering (stitchOrderKeys), which remains independent.
 $('seq-order').value='nearest';updateNumbers();optimizeActive=true;
 rebuild();
 const result=makeTravelAudit();
 const better=optimizationImproves(baseline,result);
 if(!better){
  optimizeActive=false;optimizePrevious=null;
  $('seq-connect').checked=backup.connect;$('seq-max-link').value=backup.max;$('seq-order').value=backup.order;updateNumbers();rebuild();
  $('fv26-revert-plan').hidden=true;
  optimizationReport(`No safe automatic improvement found. ${baseline.long} jumps ≥3 mm remain, including travel between disconnected parts. Confirm machine automatic jump trimming and inspect the stitch-out.`,true);return;
 }
 $('fv26-revert-plan').hidden=false;
 optimizationReport(`Applied to raster-generated stitches. Short movements: ${baseline.short} → ${result.short}. Jumps ≥3 mm: ${baseline.long} → ${result.long}. Jump travel: ${baseline.total.toFixed(0)} → ${result.total.toFixed(0)} mm. ${cleanupCount} redundant short stitch points removed. ${result.long} long jumps remain; machine auto-trimming and a physical sample are still required.`);
}
function undoOptimization(){
 if(!optimizeActive)return;
 optimizeActive=false;
 const prior=optimizePrevious;optimizePrevious=null;
 if(prior){$('seq-connect').checked=prior.connect;$('seq-max-link').value=prior.max;$('seq-order').value=prior.order;}
 updateNumbers();rebuild();$('fv26-revert-plan').hidden=true;
 optimizationReport('Optimization reverted. Original routing settings and unthinned stitch instructions have been restored.');
}
$('fv26-optimize-plan')?.addEventListener('click',applyOptimization);
$('fv26-revert-plan')?.addEventListener('click',undoOptimization);

let travelAudit=null;
function makeTravelAudit(){
 let prev=null,short=0,tooLong=0,maxStitch=0,sewLength=0;
 const sewn=[],counts={stitch:0,jump:0},threshold=Number($('seq-trim').value);
 for(let i=0;i<events.length;i++){
  const e=events[i];
  if(e.type==='color'){prev=null;continue;}
  if(e.type==='jump')counts.jump++;
  if(e.type==='stitch'){
   counts.stitch++;
   if(prev){
    const d=dist(prev,e);
    if(d<.25)short++;
    if(d>9)tooLong++;
    maxStitch=Math.max(maxStitch,d);
    if(e.travel&&d>.005){sewn.push({from:prev,to:e,index:i,inside:e.travel});sewLength+=d;}
   }
  }
  prev=e;
 }
 const cuts=new Set(JefCore.planTrims(events,trimOptions())),jumps=JefCore.jumpRuns(events).map(j=>({...j,cut:cuts.has(j.start)}));
 const total=jumps.reduce((sum,j)=>sum+j.distance,0),long=jumps.filter(j=>j.distance>=3).length;
 const max=jumps.reduce((d,j)=>Math.max(d,j.distance),0),above=threshold>0?jumps.filter(j=>j.distance>=threshold).length:0;
 const uncut=jumps.filter(j=>!j.cut&&j.distance>=3).length;
 const longest=jumps.filter(j=>j.distance>=3).sort((a,b)=>b.distance-a.distance).slice(0,10)
  .map(j=>({d:j.distance,x0:j.from.x,y0:j.from.y,x1:j.to.x,y1:j.to.y,cut:j.cut}));
 return {threshold,total,long,max,above,short,tooLong,maxStitch,longest,counts,uncut,cutCount:cuts.size,sewn,sewLength,jumps};
}
function updateTravelAudit(){
 const x=travelAudit=makeTravelAudit(),panel=$('travel-audit');
 syncPartReview();
 if(!panel)return;
 panel.classList.toggle('warn',x.uncut>0||x.tooLong>0);
 const meetsThreshold=x.threshold>0?`${x.above} meet the ${x.threshold} mm machine-trim assumption`:'Machine auto-trim assumption off';
 const unmarked=x.jumps.filter(jump=>!jump.cut).length;
 panel.innerHTML=`<strong>Stitch-travel audit</strong><br>${x.jumps.length} travel runs (${events.filter(event=>event.type==='jump').length} jump events) · ${meetsThreshold}.<br>`+
  `${x.cutCount} planned JEF trim markers · ${unmarked} unmarked runs (${x.uncut} of 3 mm or more) · ${x.sewLength.toFixed(1)} mm sewn travel.<br>`+
  '<small>JEF markers are written at eligible travel runs. Unmarked travel may still trim depending on your machine settings. In Stitches, turn on Travel paths to see blue sewn travel, green marked jumps and amber unmarked jumps.</small>'+
  (x.short>20?`<p class="fv24-stitch-warning">${x.short} movements under 0.25 mm. Inspect dense intersections to prevent thread buildup.</p>`:'')+
  (x.tooLong?`<p class="fv24-stitch-warning">${x.tooLong} sewing movements over 9 mm. Inspect wide satin and gaps.</p>`:'')+
  (x.longest.length?`<details class="fv24-longest"><summary>Inspect ${Math.min(5,x.longest.length)} longest jump paths</summary><ol>${x.longest.slice(0,5).map(q=>`<li>${q.d.toFixed(1)} mm · ${q.cut?'Cut marked':'Unmarked'} · (${q.x0.toFixed(1)}, ${q.y0.toFixed(1)}) to (${q.x1.toFixed(1)}, ${q.y1.toFixed(1)}) mm</li>`).join('')}</ol></details>`:'');
}
function drawTravelPaths(xy,before){
 if(!travelAudit)return;
 ctx.save();ctx.lineWidth=1.5;
 for(const seg of travelAudit.sewn){
  if(seg.index>=before)break;
  const a=xy(seg.from.x,seg.from.y),b=xy(seg.to.x,seg.to.y);
  ctx.strokeStyle='#2585e8';ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();
 }
 ctx.setLineDash([4,4]);
 for(const trip of travelAudit.jumps){
  if(trip.start>=before)break;
  const to=events[Math.min(trip.end,before-1)],a=xy(trip.from.x,trip.from.y),b=xy(to.x,to.y);
  ctx.strokeStyle=trip.cut?'#29a167':'#e09a2c';ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();
 }
 ctx.restore();
}
function downloadTravelAudit(){
 const x=makeTravelAudit(),b=calcBounds(events),dims=PHYSICAL_HOOPS[selectedMachineHoop]||PHYSICAL_HOOPS.RE20b;
 const report=[
 'FERVOR STITCH · STITCH-TRAVEL PREFLIGHT','Generated: '+new Date().toISOString(),
 'Design: '+(sourceName||'Untitled'),'Machine: '+machine()[0],'Hoop: '+selectedMachineHoop+' ('+dims.join(' x ')+' mm)',
 'Design: '+b.w.toFixed(1)+' x '+b.h.toFixed(1)+' mm',
 'Sewing stitches: '+x.counts.stitch,'Jump commands: '+x.counts.jump,'Jumps >=3 mm: '+x.long,
 'Travel distance: '+x.total.toFixed(1)+' mm','Longest jump: '+x.max.toFixed(1)+' mm',
 'Jumps meeting selected '+x.threshold+' mm assumed threshold: '+x.above,
 'Sewing movements <0.25 mm: '+x.short,'Sewing movements >9 mm: '+x.tooLong,
 'Longest jumps (millimeters, centered hoop coordinates):',
 ...x.longest.map((j,i)=>(i+1)+'. '+j.d.toFixed(1)+' mm | ('+j.x0.toFixed(1)+','+j.y0.toFixed(1)+') -> ('+j.x1.toFixed(1)+','+j.y1.toFixed(1)+')'),
 '', 'PRE-FLIGHT (manual checks, not machine verification):',
 '[ ] Machine hoop matches selected hoop; use Trace without stitching (Janome 500E LE manual p.28)',
 '[ ] Stabilizer/needle/thread suit material (manual pp.13,17)',
 '[ ] Embroidery settings -> Thread cutting: choose Easy ON (>=3 mm) or Advanced threshold (manual p.53)',
 '[ ] Test on stabilized scrap. Inspect reverse side for tails and tangled thread.',
 'EXPLICIT JEF CUTS: '+x.cutCount+' planned. Verify the cutting-command setting on the machine.',
 'UNMARKED JUMPS >=3 mm: '+x.uncut, 'SEWN EDGE OR UNDERLAY TRAVEL: '+x.sewLength.toFixed(1)+' mm',
 'Easy automatic jump trims are separate and depend on the machine setting.',
 'This software audit is not a physical stitch-out or third-party JEF compatibility test.'
 ];
 download(report.join('\n'),filename('txt').replace('_STITCH_LAB.','_PREFLIGHT.'),'text/plain;charset=utf-8');
}
$('fv24-download-audit')?.addEventListener('click',downloadTravelAudit);

function rebuild(){generationTimer=null;
 queueMicrotask(()=>{if(events.some(e=>e.type==='stitch'))document.body.classList.remove('fv18-empty');});
 let resized=false;if(!resizer&&!dragLayer)for(const L of jefLayers)if(L.fvSource&&!L.authoredStitches&&(Math.abs((L.scaleX??1)-1)>1e-6||Math.abs((L.scaleY??1)-1)>1e-6||(L.fvSource.physical&&L.fvPhysicalScale!==nomuLayerScale())))resized=fvRegenerateLayer(L)||resized;if(resized&&['layers','stitches'].includes(currentTab))refreshLayerList();satinColumns=0;satinSplits=0;let s=getSettings();try{events=mode==='image'?generateFromRaster(s):generateFromImported(s);if(mode==='image'&&optimizeActive)events=thinRasterEvents(events);else cleanupCount=0;if(mode==='image'&&$('secure-runs').checked)events=reinforceDisjointRuns(events);if(events.filter(e=>e.type==='stitch').length===0){alertMessage('No active stitches. Show a layer or add artwork to continue.',true);}
  const stitched=events.filter(e=>e.type==='stitch');let stitches=stitched.length,jumps=events.filter(e=>e.type==='jump').length;const b=calcBounds(events);lastStats={stitches,jumps,w:b.w,h:b.h};
  resetSimulationForRebuild();updateSequencePanel();updateTravelAudit();scheduleRecentSave();$('stitch-count').textContent=stitches.toLocaleString();$('jump-count').textContent=jumps.toLocaleString();if($('working-file-name'))$('working-file-name').textContent='FILE / '+String(sourceName||'UNTITLED').slice(0,32);if($('workspace-source'))$('workspace-source').textContent=String(sourceName||'Untitled')+(window.FervorScreen?.active?' · Adjust artwork, inks and placement, then export print files.':' · Adjust sizing and stitches, then export a JEF file.');const sewn=calcBounds(stitched),extent=stitches?sewn.w.toFixed(1)+' × '+sewn.h.toFixed(1)+' mm':'—';
  $('design-size').textContent=extent;if(document.activeElement!==$('garment-width'))$('garment-width').value=stitches?sewn.w.toFixed(1):'';$('stitched-area-detail').textContent=extent;vectorSizeSummary();
  if(stitches>120000)alertMessage('High stitch count. Increase fill spacing before exporting.',true);
  else dismissMessage();if(stitches)setStatus('Stitch plan ready','success');else setStatus('Blank canvas · drop artwork to begin','neutral');
 const capWidth=100,capHeight=50;
 const warn=garment==='cap'&&(b.w>capWidth||b.h>capHeight);
 $('fit-message').textContent=warn?`Exceeds suggested 100 × 50 mm flat cap-front design area; verify your specific cap hoop.`:`${garment==='cap'?'Cap':'Garment'} preset · ${new Set(stitched.map(event=>event.orderKey)).size} stitched parts · ${extent}${satinColumns?' · '+satinColumns+' satin columns'+(satinSplits?' across '+satinSplits+' wide split sections':''):''}`; 
 $('fit-message').classList.toggle('fit-warning',warn);updateMachinePanel();render();
  if(fitOnNextRebuild){fitOnNextRebuild=false;requestAnimationFrame(()=>{
  // An empty canvas shows the whole hoop; a design is framed to its own extent.
  if(document.body.classList.contains('fv18-empty'))window.FervorZoom?.fitHoop?.();else window.FervorZoom?.fitDesign?.();});}
 }catch(e){events=[];lastStats=null;travelAudit=null;resetSimulationForRebuild();setStatus('Attention needed','error');alertMessage(e.message,true);updateMachinePanel();render();}window.FervorMVPEmbroidery?.sync?.();}
function calcBounds(list){let minx=Infinity,maxx=-Infinity,miny=Infinity,maxy=-Infinity;for(let ev of list){if(ev.type==='color')continue;minx=Math.min(minx,ev.x);maxx=Math.max(maxx,ev.x);miny=Math.min(miny,ev.y);maxy=Math.max(maxy,ev.y);}if(!Number.isFinite(minx))return {minx:-40,maxx:40,miny:-15,maxy:15,w:80,h:30};return {minx,maxx,miny,maxy,w:maxx-minx,h:maxy-miny};}

function hexToRgb(hex){return [parseInt(hex.slice(1,3),16),parseInt(hex.slice(3,5),16),parseInt(hex.slice(5,7),16)];}
function tone(rgb,factor){return `rgb(${rgb.map(x=>Math.max(0,Math.min(255,Math.round(x*factor)))).join(',')})`;}