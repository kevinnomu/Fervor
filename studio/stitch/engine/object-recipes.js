/* "How should this sew?" — per-object stitch recipe for parametric (Vector) parts. */
function improveCoverage(){
 const fillTypes=new Set(['auto','fill','fill-outline','crosshatch','embossed','satin','raised-satin','satin-outline','applique']);
 const editable=jefLayers.filter(L=>!L.hidden&&L.fvSource&&L.fvRecipe&&fillTypes.has(L.fvRecipe.type)&&!usesNomuReference(L));
 const raster=mode==='image'?objects.filter(o=>o.enabled&&fillTypes.has(o.style||'auto')):[];
 const lettering=textLayers.filter(t=>fillTypes.has(t.style||'auto'));
 if(!editable.length&&!raster.length&&!lettering.length)return alertMessage('No editable filled parts. Reopen the original artwork or Vector project to regenerate coverage; imported JEF stitches have no fill geometry.',true);
 captureLayerUndo();
 // A coverage repair may tighten an existing pitch, never loosen it.
 const tighter=(prior,target)=>Number(prior)>0?Math.min(Number(prior),target):target;
 const spacing=tighter(UI.spacing.value,.27),satin=tighter($('satin-step').value,.36);
 UI.spacing.value=spacing;$('satin-step').value=satin;$('underlay-type').value='auto';
 for(const o of raster){
  o.spacing=tighter(o.spacing,spacing);
  if(o.borderEnabled){o.borderStep=tighter(o.borderStep,satin);o.borderUnderlay=true;}
 }
 for(const t of lettering)t.spacing=tighter(t.spacing,['satin','satin-outline','raised-satin'].includes(t.style)?satin:spacing);
 for(const L of editable){
  const r=L.fvRecipe;
  L.fvRecipe={...r,spacing:tighter(r.spacing,spacing),satinSpacing:tighter(r.satinSpacing,satin),underlay:'auto',ties:true};
  fvRegenerateLayer(L);
 }
 updateNumbers();syncObjectControls();fvSyncSewTray();refreshTextPicker();refreshLayerList();queueRebuild();
 alertMessage('Coverage rebuilt: '+spacing.toFixed(2)+' mm maximum tatami row spacing, supporting underlay. Open patterns and imported stitch-only parts keep their authored spacing. Export a new JEF and test on stabilized scrap.');
}
function fvSewParts(){return selectedPartRecords().filter(p=>p.kind==='jef'&&p.L.fvSource).map(p=>p.L);}
function nomuEmblemParts(layer){
 return layer?.nomuEmblem?jefLayers.filter(L=>L.nomuEmblem===layer.nomuEmblem):[];
}
function nomuEmblemBounds(parts){
 const b=parts.map(layerWorldBounds);
 return {minx:Math.min(...b.map(p=>p.minx)),maxx:Math.max(...b.map(p=>p.maxx)),
  miny:Math.min(...b.map(p=>p.miny)),maxy:Math.max(...b.map(p=>p.maxy))};
}
function resizeNomuEmblem(layer,width){
 const parts=nomuEmblemParts(layer);
 if(parts.length!==2||!Number.isFinite(width))return;
 const b=nomuEmblemBounds(parts),ratio=Math.max(.08,Math.min(8,width/Math.max(.1,b.maxx-b.minx)));
 if(Math.abs(width-(b.maxx-b.minx))<.06)return;
 captureLayerUndo();
 const s=getSettings(),pivot=fromWorld((b.minx+b.maxx)/2,(b.miny+b.maxy)/2,s),units=nomuLayerScale();
 for(const L of parts){
  const center=layerBasePt(L.center,L);
  L.dx+=(center.x-pivot.x/units)*(ratio-1);
  L.dy+=(center.y-pivot.y/units)*(ratio-1);
  L.scaleX*=ratio;L.scaleY*=ratio;fvRegenerateLayer(L);
 }
 refreshLayerList();queueRebuild();
}
function fvBuildSewTray(){if($('fv-sew-tray'))return;const hint=$('layer-hint');if(!hint)return;const t=document.createElement('section');t.id='fv-sew-tray';t.className='fv-sew-tray';t.hidden=true;t.setAttribute('aria-label','How should this sew');
 t.innerHTML=`<strong class="fv-sew-title">How should this sew?</strong>
 <div class="sl-field"><label for="fv-sew-type">Stitch type</label><select id="fv-sew-type">${Object.entries(stitchPatterns.types).map(([type,name])=>`<option value="${type}">${name}</option>`).join('')}</select></div>
 <p class="tiny" id="fv-sew-explain"></p>
 <div class="fv-sew-row" data-for="emblem-width"><label for="fv-emblem-width">Whole emblem width (mm)</label><input type="number" id="fv-emblem-width" min="3" max="200" step="0.1"></div>
 <div class="fv-sew-row" data-for="nomu"><label for="fv-nomu-profile">Satin layout</label><select id="fv-nomu-profile"><option value="reference">Baby-Last original</option><option value="editable">Editable columns</option></select></div>
 <div class="fv-sew-row" data-for="direction"><label for="fv-sew-direction">Satin direction</label><select id="fv-sew-direction"><option value="auto">Follow shape</option><option value="angle">Choose angle</option></select></div>
 <div class="fv-sew-row" data-for="angle"><label for="fv-sew-angle">Stitch angle</label><input type="range" id="fv-sew-angle" min="0" max="179" step="1" value="0"><output id="fv-sew-angle-out">0°</output></div>
 <div class="fv-sew-row" data-for="spacing"><label for="fv-sew-spacing">Row spacing</label><input type="range" id="fv-sew-spacing" min="0.25" max="1" step="0.01" value="0.38"><output id="fv-sew-spacing-out">0.45 mm</output></div>
 <div class="fv-sew-row" data-for="width"><label for="fv-sew-width">Satin width</label><input type="range" id="fv-sew-width" min="0.8" max="7" step="0.1" value="2"><output id="fv-sew-width-out">2.0 mm</output></div>
 <div class="fv-sew-row" data-for="pull"><label for="fv-sew-pull">Pull compensation</label><input type="range" id="fv-sew-pull" min="0" max="0.6" step="0.05" value="0.2"><output id="fv-sew-pull-out">0.20 mm</output></div>
 <div class="fv-sew-row" data-for="frame-width"><label for="fv-frame-width">Frame band (mm)</label><input type="number" id="fv-frame-width" min=".8" max="40" step=".1" value="3"></div>
 <div class="fv-sew-row" data-for="oval-mode"><label for="fv-oval-mode">Oval band sizing</label><select id="fv-oval-mode"><option value="scale">Scale with oval</option><option value="fixed">Fixed millimeters</option></select></div>
 <div class="fv-sew-row" data-for="oval"><label for="fv-oval-width">Oval band (mm)</label><input type="number" id="fv-oval-width" min="0.8" max="40" step="0.1" value="4"></div>
 <div class="fv-sew-row" data-for="limit"><label for="fv-sew-limit">Max satin (mm)</label><input type="number" id="fv-sew-limit" min="3" max="8" step="0.1" value="6.5"></div>
 <div class="fv-sew-row" data-for="underlay"><label for="fv-sew-underlay">Underlay</label><select id="fv-sew-underlay"><option value="auto">Adaptive</option><option value="edge">Edge run</option><option value="off">Off</option></select></div>
 <div class="fv-sew-checks" data-for="ties"><label><input type="checkbox" id="fv-sew-ties" checked> Lock stitches</label></div> <p class="sl-hint" id="fv-satin-plan" hidden></p>`;
 hint.after(t);mountStitchPicker("fv-sew-type");
 let undoTaken=false;const begin=()=>{if(!undoTaken){captureLayerUndo();undoTaken=true;}};
 const apply=patch=>{
  const parts=fvSewParts();if(!parts.length)return;begin();
  for(const L of parts){
   const next={...L.fvRecipe,...patch};
   if(patch.nomuReference===true&&L.fvSource.nomuProfile){
    next.type='satin';next.patterns={...next.patterns,satin:'smooth',relief:'none'};
    next.startPoint=null;
    if(L.fvSource.oval)next.ovalMode='scale';
   }
   if(patch.direction&&(!L.fvSource||L.fvSource.kind!=='fill'||stitchPatterns.family(next.type)!=='satin'||usesNomuReference(L)))continue;
   if(patch.direction==='auto')delete next.auto;
   if(patch.angle!==undefined){next.direction='angle';next.auto='rows';}
   if(patch.type&&patch.type!==L.fvRecipe.type&&stitchPatterns.family(patch.type)==='satin'&&!L.fvSource.nomuFigure){next.direction='auto';delete next.auto;}
   if(L.fvSource.kind!=='fill'&&!['satin','raised-satin','outline','triple'].includes(next.type))continue;
   L.fvRecipe=next;fvRegenerateLayer(L);
  }
  fvSyncSewTray();refreshLayerList();queueRebuild();
 };
 $('fv-sew-direction').addEventListener('change',e=>{undoTaken=false;apply({direction:e.target.value});undoTaken=false;});
 $('fv-sew-type').addEventListener('input',e=>{undoTaken=false;apply({type:e.target.value,patterns:readPatterns('fv-sew-type')});undoTaken=false;});
 for(const [id,key] of [['fv-frame-width','frameWidth'],['fv-oval-width','ovalWidth'],['fv-sew-limit','satinMax']]){
  $(id).addEventListener('change',e=>{if(!Number.isFinite(e.target.valueAsNumber))return;undoTaken=false;apply({[key]:e.target.valueAsNumber});undoTaken=false;});
 }
 for(const [id,key,fmt] of [['fv-sew-angle','angle',v=>v+'°'],['fv-sew-spacing','spacing',v=>(+v).toFixed(2)+' mm'],['fv-sew-width','width',v=>(+v).toFixed(1)+' mm'],['fv-sew-pull','pull',v=>(+v).toFixed(2)+' mm']]){const el=$(id);
  el.addEventListener('input',()=>{$(id+'-out').textContent=fmt(el.value);apply({[key]:+el.value,...(key==='spacing'?{satinSpacing:+el.value}:{})});});el.addEventListener('change',()=>{undoTaken=false;});}
  const emblemWidth=$('fv-emblem-width');
 const resize=()=>{if(emblemWidth.checkValidity())resizeNomuEmblem(fvSewParts().at(-1),emblemWidth.valueAsNumber);};
 emblemWidth.addEventListener('change',resize);
 emblemWidth.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();resize();}});
 $('fv-nomu-profile').addEventListener('change',e=>{undoTaken=false;apply({nomuReference:e.target.value==='reference'});undoTaken=false;});
 $('fv-oval-mode').addEventListener('change',e=>{
  const L=fvSewParts().at(-1),width=L.fvSource.oval.width*nomuLayerScale();
  undoTaken=false;apply({ovalMode:e.target.value,ovalWidth:width});undoTaken=false;
 });
 $('fv-sew-underlay').addEventListener('change',e=>{undoTaken=false;apply({underlay:e.target.value==='off'?false:e.target.value});undoTaken=false;});
 $('fv-sew-ties').addEventListener('change',e=>{undoTaken=false;apply({ties:e.target.checked});undoTaken=false;});
}
function fvSyncSewTray(){const t=$('fv-sew-tray');if(!t)return;const parts=fvSewParts(),L=parts.at(-1);t.hidden=!L;if(!L)return;const r=L.fvRecipe,src=L.fvSource;
 const picker=$('fv-sew-type'),fill=src.kind==='fill',satin=stitchPatterns.family(r.type)==='satin',reference=usesNomuReference(L);
 picker.value=r.type;
 for(const o of picker.options)o.disabled=!fill&&!['satin','raised-satin','outline','triple'].includes(o.value);
 syncStitchPicker('fv-sew-type',r.patterns||{});
 const show=(k,on)=>{const row=t.querySelector(`[data-for="${k}"]`);if(row)row.hidden=!on;};
 const fixed=r.direction==='angle'||(!r.direction&&r.auto==='rows');
 show('direction',!reference&&fill&&satin);$('fv-sew-direction').value=fixed?'angle':'auto';
 $('fv-sew-angle').labels[0].textContent=satin?'Thread angle (0° horizontal)':'Stitch angle';
 show('angle',!reference&&fill&&(!satin||fixed)&&!['outline','triple'].includes(r.type));show('spacing',!reference&&(fill||satin)&&!['outline','triple'].includes(r.type));
 const emblem=parts.length===1?nomuEmblemParts(L):[];
 show('emblem-width',emblem.length===2);
 if(emblem.length===2){const b=nomuEmblemBounds(emblem);$('fv-emblem-width').value=(b.maxx-b.minx).toFixed(1);}
 show('nomu',satin&&!!src.nomuProfile);$('fv-nomu-profile').value=reference?'reference':'editable';
 show('underlay',!reference);show('ties',!reference);
 $('fv-sew-spacing').labels[0].textContent=satin?'Satin spacing':'Row spacing';
 show('width',satin&&!fill);show('pull',!reference&&(r.type==='fill'||r.type==='embossed'||satin));
 show('frame-width',!!src.frame&&parts.length===1);$('fv-frame-width').value=r.frameWidth||3;
 show('oval',!reference&&!!src.oval&&parts.length===1);show('oval-mode',!reference&&!!src.oval&&parts.length===1);show('limit',satin);
 const partStats=L.fvSatinStats,stats=$('fv-satin-plan');stats.hidden=!satin||!partStats;
 if(partStats)stats.textContent=partStats.reference
  ?(partStats.splits?partStats.splits.toLocaleString()+' satin span subdivisions · ':'')+(r.satinMax||8)+' mm stitch limit'
  :partStats.columns+' satin columns · '+partStats.splitSections+' split sections · '+(r.satinMax||6.5)+' mm stitch limit';
 const set=(id,v,fmt)=>{$(id).value=v;$(id+'-out').textContent=fmt(v);};
 set('fv-sew-angle',r.angle||0,v=>v+'°');
 set('fv-sew-spacing',(satin?r.satinSpacing:r.spacing)||getSettings().spacing||.45,v=>(+v).toFixed(2)+' mm');
 set('fv-sew-width',r.width||src.widthMm||2,v=>(+v).toFixed(1)+' mm');
 set('fv-sew-pull',r.pull??.2,v=>(+v).toFixed(2)+' mm');
 $('fv-oval-width').value=src.oval?(src.oval.width*nomuLayerScale()).toFixed(1):4;
 $('fv-sew-limit').value=r.satinMax||6.5;
 $('fv-oval-mode').value=r.ovalMode==='scale'?'scale':'fixed';$('fv-oval-width').disabled=r.ovalMode==='scale';
 $('fv-sew-underlay').value=r.underlay===false||r.underlay==='none'?'off':r.underlay==='edge'?'edge':'auto';$('fv-sew-ties').checked=r.ties!==false;
 $('fv-sew-explain').textContent=reference?'The original Baby-Last needle path scales with the logo. Long satin spans subdivide as needed.':src.oval&&!fixed?'Satin follows the oval. Wide bands split into lanes as you resize.':
  src.nomuFigure&&!fixed?'Satin follows the figure’s original horizontal direction, with more columns as the design grows.':
  'Resize this part to recalculate its stitches. '+(parts.length>1?`Changes apply to ${parts.length} selected parts.`:'');
}
function bindLayerControls(){
 fvBuildSewTray();
 $('layer-hide').onclick=toggleSelectedVisibility;
 $('layer-delete').onclick=deleteSelectedParts;$('layer-duplicate').onclick=duplicateSelectedParts;$('layer-split-runs').onclick=splitRuns;
 $('layer-split-box').onclick=()=>{if(selectedJefLayerId===null||!selectedLayer())return;setTool('split');switchTab('layers');alertMessage('Drag a box around the stitches to separate. The selected portion becomes a new movable layer.');};
 $('layer-undo').onclick=()=>undoLayers(false);$('layer-redo').onclick=()=>undoLayers(true);
 $('layer-rename').onclick=()=>{let L=selectedLayer();if(!L||selectedJefLayerId===null)return;let name=prompt('Name this stitch part',L.name);if(name?.trim()){captureLayerUndo();L.name=name.trim().slice(0,60);refreshLayerList();}};
 $('layer-move-all').onclick=()=>{globalMove=!globalMove;$('layer-move-all').setAttribute('aria-pressed',String(globalMove));$('layer-move-all').textContent=globalMove?'Moving whole design: ON':'Move whole design';setTool('select');};
 const commitPartField=k=>{let L=selectedLayer();if(!L)return;captureLayerUndo();
  let b=selectedLayerMetrics(),w=b?b.maxx-b.minx:1,h=b?b.maxy-b.miny:1;
  if(selectedText>=0){
   const value=Number($(k).value);if(!Number.isFinite(value))return;
   if(k==='layer-x')L.x=value;if(k==='layer-y')L.y=value;if(k==='layer-rotation')L.rotation=Math.max(-180,Math.min(180,value));
   if((k==='layer-w'||k==='layer-h')&&value>=1&&value<=1000)resizeLettering(L,letteringFrame(L),k==='layer-w'?value/Math.max(.01,w):1,k==='layer-h'?value/Math.max(.01,h):1);
   setTextFields(L);refreshLayerList();queueRebuild();return;
  }
  if(k==='layer-x')L.dx=Number($('layer-x').value)||0;
  if(k==='layer-y')L.dy=Number($('layer-y').value)||0;
  if(k==='layer-rotation'&&selectedJefLayerId!==null)L.rotation=Math.max(-180,Math.min(180,Number($('layer-rotation').value)||0));
  if(k==='layer-w'||k==='layer-h'){
   const measured=k==='layer-w'?w:h,target=Math.max(1,Number($(k).value)||measured);
   const factor=Math.max(.1,Math.min(5,target/Math.max(.1,measured)));
   if(selectedJefLayerId!==null){
    const locked=(L.fvSource?.nomuFigure||L.fvSource?.oval)&&L.fvKeepRatio!==false;
    if(locked||k==='layer-w')L.scaleX=(L.scaleX||1)*factor;
    if(locked||k==='layer-h')L.scaleY=(L.scaleY||1)*factor;
   }else L.scale=Math.max(10,Math.min(500,L.scale*factor));
  }
  refreshLayerList();queueRebuild();
 };
 for(const id of ['layer-x','layer-y','layer-w','layer-h','layer-rotation']){
  const input=$(id);let before=null;
  input.addEventListener('focus',()=>{before=input.value;});
  const commit=()=>{if(before===input.value)return;commitPartField(id);before=input.value;};
  input.addEventListener('change',commit);
  input.addEventListener('blur',()=>{if(before!==null)commit();before=null;});
  input.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();commit();}});
 }
 $('layer-load-jef').onclick=()=>addJefOverlay(Uint8Array.from(atob(window.NOMU_JEF_SAMPLE),c=>c.charCodeAt(0)).buffer,'B_L SAT.JEF');
 $('layer-add-jef').onclick=()=>$('layer-overlay-input').click();
 $('layer-overlay-input').onchange=async e=>{const f=e.target.files?.[0];if(f)await addJefOverlay(await f.arrayBuffer(),f.name);e.target.value='';};
 $('layer-multi-mode').addEventListener('change',e=>{multiSelectionMode=e.target.checked;alertMessage(multiSelectionMode?'Multi-select enabled. Click parts to add or remove them.':'Single-select mode. Shift/⌘/Ctrl-click still supports multiple selection.');});
 $('layer-select-all').onclick=selectAllParts;$('layer-clear-selection').onclick=clearPartSelection;
 $('layer-copy').onclick=copySelectedParts;$('layer-paste').onclick=pasteCopiedParts;$('layer-paste').disabled=!partsClipboardHost().fervorPartsClipboard;
 $('layer-outline-only').onclick=applyOutlineToSelected;
} 

let textLayers=[],selectedText=-1,dragText=null;
let vectorHandoff=false;
let jefLayers=[],selectedJefLayerId=null,nextJefLayerId=1,dragLayer=null,splitBox=null,marquee=null,layerHistory=[],futureLayerHistory=[],globalMove=false,exportPalette=[],exportThreadHexes=[];
// Preview colour for thread block i: the vector colour when known, otherwise null.
function threadPreviewHex(i,dark){const hex=exportThreadHexes[i]||(window.FervorMVP?.enabled?JefCore.threadHex(exportPalette[i]??palette[i]??1):null);if(!hex)return null;const [r,g,b]=hexToRgb(hex),lum=(.299*r+.587*g+.114*b)/255;if(dark&&lum<.22)return '#d6d6d6';if(!dark&&lum>.9)return '#b9bdb8';return hex;}

let satinColumns=0, satinSplits=0;
let sequenceStats={joined:0,routeLength:0,perShapeJumps:0,crossObjectJumps:0};

const num=(id)=>+($(id).value||0);
function getSettings(){return {solidCoverage:$('sl-solid-coverage').checked,width:num('size-mm'),threshold:num('threshold'),spacing:num('spacing'),length:num('length'),angle:num('rotation'),fillAngle:num('fill-angle'),offsetX:num('offset-x'),offsetY:num('offset-y'),brushSize:num('brush-size'),style:UI.style.value,patterns:readPatterns('stitch-style'),hoop:UI.hoop.value,underlayType:$('underlay-type').value,fabricType:$('fabric-type').value,pullComp:num('pull-comp'),satinDirection:$('satin-direction').value,showJumps:UI.showJumps.checked,showArt:UI.showArt.checked,showHoop:UI.showHoop.checked,showSequence:UI.showSequence.checked,satinStep:num('satin-step'),satinLimit:num('satin-limit'),satinOverlap:num('satin-overlap'),lineStyle:$('line-style').value,linePatterns:readPatterns('line-style'),lineWidth:num('line-width'),crossEnabled:$('cross-enabled').checked,crossSpacing:num('cross-spacing'),crossAngle:num('cross-angle'),crossMode:$('cross-mode').value,seqConnect:$('seq-connect').checked,seqMaxLink:num('seq-max-link'),seqOrder:$('seq-order').value,seqTrim:num('seq-trim')};}
function setSettings(s){$('sl-solid-coverage').checked=!!s.solidCoverage;for(let [k,v] of Object.entries(s)){let el=({width:UI.width,threshold:UI.threshold,spacing:UI.spacing,length:UI.length,angle:UI.angle,fillAngle:UI.fillAngle,offsetX:UI.offsetX,offsetY:UI.offsetY,brushSize:UI.brushSize,style:UI.style,hoop:UI.hoop,underlayType:$('underlay-type'),fabricType:$('fabric-type'),pullComp:$('pull-comp'),satinDirection:$('satin-direction'),showJumps:UI.showJumps,showArt:UI.showArt,showHoop:UI.showHoop,showSequence:UI.showSequence,satinStep:$('satin-step'),satinLimit:$('satin-limit'),satinOverlap:$('satin-overlap'),lineStyle:$('line-style'),lineWidth:$('line-width'),crossEnabled:$('cross-enabled'),crossSpacing:$('cross-spacing'),crossAngle:$('cross-angle'),crossMode:$('cross-mode'),seqConnect:$('seq-connect'),seqMaxLink:$('seq-max-link'),seqOrder:$('seq-order'),seqTrim:$('seq-trim')})[k];if(!el)continue;if(el.type==='checkbox')el.checked=!!v;else el.value=v;}syncStitchPicker('stitch-style',s.patterns||{});syncStitchPicker('line-style',s.linePatterns||{});UI.sizeNumber.value=UI.width.value; updateNumbers();}

function quarterAngle(angle, delta) {
 return ((Number(angle) + delta + 540) % 360) - 180;
}
$('stitch-lab').addEventListener('click', event => {
 const button = event.target.closest('button[data-turn][data-scope]');
 if (!button) return;
 const delta = Number(button.dataset.turn);
 if (delta !== 90 && delta !== -90) return;
 if (button.dataset.scope === 'lettering') {
  if (selectedText >= 0) {
   captureLayerUndo();
   const layer = textLayers[selectedText];
   layer.rotation = quarterAngle(layer.rotation || 0, delta);
   setTextFields(layer);
  } else {
   $('text-rotation').value = quarterAngle($('text-rotation').value, delta);
   updateTextLabels();
  }
 } else {
  const sign = delta / 90;
  const rotateCenter = (x, y) => ({x: -sign*y, y: sign*x});
  const positions = textLayers.map(t => rotateCenter(t.x || 0, t.y || 0));
  if (positions.some(p => Math.abs(p.x) > 140 || Math.abs(p.y) > 160)) {
   alertMessage('Move the lettering closer to the hoop center before rotating the design.', true);
   return;
  }
  captureLayerUndo();
  const offset = rotateCenter(Number(UI.offsetX.value), Number(UI.offsetY.value));
  UI.offsetX.value = offset.x;
  UI.offsetY.value = offset.y;
  UI.angle.value = quarterAngle(UI.angle.value, delta);
  textLayers.forEach((t, i) => Object.assign(t, positions[i], {rotation: quarterAngle(t.rotation || 0, delta)}));
  if (selectedText >= 0) setTextFields(textLayers[selectedText]);
  updateNumbers();
 }
 refreshLayerList();
 queueRebuild();
 flushStitchGeneration();
});
function updateNumbers(){for(let name of ['threshold','spacing','length','rotation','fill-angle','brush-size','satin-step','satin-limit','satin-overlap','line-width','pull-comp','cross-spacing','cross-angle','seq-max-link']){let el=$(name),span=$(name+'-out');if(span)span.textContent=el.value+(name==='spacing'||name==='length'||name==='satin-step'||name==='satin-limit'||name==='satin-overlap'||name==='line-width'||name==='pull-comp'||name==='cross-spacing'||name==='seq-max-link'?' mm':name==='rotation'||name==='fill-angle'||name==='cross-angle'?'°':'');} $('size-out').textContent=UI.width.value+' mm';}
function setStatus(message,kind='neutral'){$('status-label').textContent=message;$('status-dot').className='status-dot '+(kind==='error'?'error':kind==='success'?'success':'');}
function alertMessage(message,error=false){$('notice-text').textContent=message;$('notice').hidden=false;$('notice').className='notice '+(error?'warning':'');}
function dismissMessage(){$('notice').hidden=true;}
function readAsDataUrl(file){return new Promise((resolve,reject)=>{let r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=reject;r.readAsDataURL(file);});}
function imageFrom(src){return new Promise((resolve,reject)=>{let im=new Image();im.onload=()=>resolve(im);im.onerror=reject;im.src=src;});}
function download(bytes,name,mime){let blob=bytes instanceof Blob?bytes:new Blob([bytes],{type:mime});let url=URL.createObjectURL(blob);let a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function filename(ext){return (sourceName||'NOMU_DESIGN').toUpperCase().replace(/[^A-Z0-9_-]+/g,'_').slice(0,35)+(garmentView?.multi&&['JEF','DST','PES'].includes(ext.toUpperCase())?'_'+garmentView.job.replace(/[^a-z0-9_-]+/gi,'_'):'')+'_STITCH_LAB.'+ext;}
function editableVectorLayers(){
 return jefLayers.filter(layer=>layer.fervorVector&&layer.fvSource?.rings?.length&&layer.fvRecipe);
}
function vectorDesignBounds(layers){
 return layerBounding(layers.flatMap(layer=>layer.fvSource.rings.map(ring=>ring.map(point=>layerBasePt(point,layer)))));
}
function vectorSizeSummary(){
 const layers=vectorHandoff?editableVectorLayers():[];
 const editing=layers.length>0;
 $('raster-width-controls').hidden=editing;
 $('vector-width-controls').hidden=!editing;
 $('garment-preset-scope').hidden=!editing;
 $('preset-crisp').disabled=editing;
 $('preset-fast').disabled=editing;
 $('quick-cap-width').textContent=editing?'Set cap vector width to 90 mm':'Set cap artwork to 90 mm';
 if(!editing){
  $('source-width-label').textContent=mode==='image'?'Artwork width':'Imported design width';
  $('source-width-label').htmlFor='size-mm';
  $('source-width-note').textContent=mode==='image'
   ?'Sets the width of the source artwork, including unstitched space. The sewn area measures needle penetrations.'
   :'Scales the imported design. The sewn area includes visible parts and lettering.';
  $('size-out').textContent=UI.width.value+' mm';
  return;
 }
 const bounds=vectorDesignBounds(layers);
 const width=Number((bounds.maxx-bounds.minx).toFixed(1));
 const input=$('vector-design-width');
 if(document.activeElement!==input)input.value=width;
 $('size-out').textContent=width+' mm';
 $('source-width-label').textContent='Vector design width';
 $('source-width-label').htmlFor=input.id;
 $('source-width-note').textContent='Width of editable Vector paths, including hidden Vector parts, before overall rotation. The sewn area measures needle penetrations across visible parts.';
}
function resizeVectorDesign(requested){
 const layers=editableVectorLayers();
 const bounds=vectorDesignBounds(layers);
 const width=bounds.maxx-bounds.minx;
 if(!Number.isFinite(requested)||requested<10||requested>250||!(width>0))return false;
 if(Math.abs(requested-width)<.001)return true;
 const ratio=requested/width;
 const center={x:(bounds.minx+bounds.maxx)/2,y:(bounds.miny+bounds.maxy)/2};
 const savedNotes=structuredClone(annotations);
 const resized=new Map();
 try{
  for(const layer of layers){
   const next=structuredClone(layer);
   const x=next.center.x+(next.dx||0),y=next.center.y+(next.dy||0);
   next.dx=center.x+(x-center.x)*ratio-next.center.x;
   next.dy=center.y+(y-center.y)*ratio-next.center.y;
   next.scaleX=(next.scaleX??1)*ratio;
   next.scaleY=(next.scaleY??1)*ratio;
   // The old entry was derived from the previous geometry. Keep explicit start points.
   delete next.fvRecipe.entry;
   if(next.fvSource.kind==='outline'&&next.fvRecipe.width>0)next.fvRecipe.width*=ratio;
   if(!fvRegenerateLayer(next))throw new Error('An editable Vector part has no sewable paths at that size.');
   resized.set(next.id,next);
  }
 }catch(error){annotations=savedNotes;alertMessage(error.message,true);return false;}
 const resizedNotes=annotations;
 annotations=savedNotes;
 captureLayerUndo();
 annotations=resizedNotes;
 jefLayers=jefLayers.map(layer=>resized.get(layer.id)||layer);
 refreshLayerList();
 queueRebuild();
 return true;
}
function syncMode(){let img=mode==='image';$('sl-t-objects').closest('section').hidden=!img||vectorHandoff||!objects.length;document.querySelectorAll('.image-only').forEach(n=>n.classList.toggle('disabled-panel',!img));$('source-info').textContent=img?'Dark areas of the artwork become stitches. Click one to edit it.':'Stitch file: each run is a part you can move, hide or delete.';vectorSizeSummary();$('btn-digitize').textContent=img?'Regenerate stitches':'Refresh stitch preview';if($('layer-guide'))$('layer-guide').textContent=img?'Click a silhouette to select it; drag to position. Delete hides it from the embroidery.':'Click any stitched section; drag to move. JEF/PES stitches are divided at jump commands and color changes; use Box split for finer sections.'; refreshLayerList();}

let scanRevision=0,stitchSubject=null;
function applyArtworkPlan(ai,im,applyMask){
 const plan=FervorAutoSew.settings(ai.label,$('fabric-type').value);
 UI.spacing.value=plan.spacing;UI.length.value=plan.length;$('satin-step').value=plan.satinStep;$('pull-comp').value=plan.pull;
 if(!applyMask)UI.style.value='auto';$('satin-direction').value='auto';$('underlay-type').value='auto';$('seq-order').value='nearest';$('seq-connect').checked=true;$('sl-solid-coverage').checked=true;
 if(applyMask){thresholdSource(true,ai.label);updateObjects(true)}
 syncStitchPicker('stitch-style');updateNumbers();
}
$('sl-solid-coverage').addEventListener('change',()=>queueRebuild());
async function loadImage(src,name='Artwork',restoreMask=null){
 const revision=++scanRevision;stitchSubject=null;window.FervorVision?.panel($('sl-analysis'),null);
 clearTimeout(recentSaveTimer);recentSaveTimer=null;currentProjectId=null;openedVersion=null;
 try{
  optimizeActive=false;optimizePrevious=null;$('fv26-revert-plan').hidden=true;$('fv26-fix-report').hidden=true;
  let im=await imageFrom(src);const ai=window.FervorVision?await window.FervorVision.analyze(im).catch(()=>null):null;if(revision!==scanRevision)return false;stitchChat=window.FervorDesignChat?.book();stitchSubject=ai;focusedOrderPart=checkedPart=null;restoreNotes();sourceDataUrl=src;sourceImage=im;sourceName=name;mode='image';vectorHandoff=false;originalJef=null;imported=[];palette=[1];manual=[];textLayers=[];selectedText=-1;refreshTextPicker();activeStroke=null;selectedNode=null;undoStack=[];redoStack=[];
  maskCanvas.width=im.naturalWidth;maskCanvas.height=im.naturalHeight;objectVersion=-1;objects=[];componentMap=null;selectedObject=-1;jefLayers=[];selectedJefLayerId=null;selectedParts.clear();layerHistory=[];futureLayerHistory=[];
  if(!restoreMask&&!hoopSwitching)garmentView?.restore();
  if(restoreMask){thresholdSource(true,ai?.label);const pre=await imageFrom(restoreMask);maskCanvas.width=pre.naturalWidth;maskCanvas.height=pre.naturalHeight;maskCtx.drawImage(pre,0,0);maskVersion++;maskData=null;objectVersion=-1;}else if(ai&&ai.reason!=='Empty image'){applyArtworkPlan(ai,im,false);thresholdSource(true,ai.label)}else thresholdSource(true);
  if(ai&&ai.reason!=='Empty image')window.FervorVision.panel($('sl-analysis'),ai,updated=>{if(revision!==scanRevision||sourceImage!==im)return;captureLayerUndo();stitchSubject=updated;applyArtworkPlan(updated,im,true);queueRebuild()});
  const ratio=maskCanvas.height/maskCanvas.width;
  if(ratio>.8)UI.width.value=75;else if(ratio<.25)UI.width.value=96;else UI.width.value=garment==='cap'?96:155;
  UI.sizeNumber.value=UI.width.value;updateNumbers();$('seq-scrub').value=1000;$('seq-scrub-out').textContent='100%';syncMode();
  if(!restoreMask){updateObjects(true);const width=getSettings().width,height=width*maskCanvas.height/maskCanvas.width;
   // Short disconnected fragments already fall below the physical area filter in the digitizer.
   for(const o of objects){const closed=cleanedRasterRings(o,width,height);if(closed)o.fvNodeRings=closed;}
  }
  setStatus('Artwork loaded','success');document.querySelector('#stitch-lab [data-view="thread"]')?.click();fitOnNextRebuild=true;queueRebuild();
  return true;
 }catch(e){alertMessage('Could not load artwork: '+e.message,true);return false;}
}

// Add an independent raster artwork as a digitized stitch layer without replacing the canvas.
// Source file remains external; saved projects retain the generated editable stitch paths.
async function addImageLayer(file){
 const name=file?.name||'Untitled';
 if(/\.(jef|pes|pec|dst)$/i.test(name))return addJefOverlay(await file.arrayBuffer(),name);
 if(!/\.(svg|png|jpg|jpeg|webp|bmp|gif)$/i.test(name))return alertMessage('Add a PNG, JPG, WEBP, GIF, BMP, JEF or PES.',true);
 try{
  const data=await readAsDataUrl(file),im=await imageFrom(data),ratio=Math.min(1,850/Math.max(im.naturalWidth,im.naturalHeight)),width=Math.max(1,Math.round(im.naturalWidth*ratio)),height=Math.max(1,Math.round(im.naturalHeight*ratio));
  const ai=window.FervorVision?await window.FervorVision.analyze(im).catch(()=>null):null;
  const c=document.createElement('canvas');c.width=width;c.height=height;
  const g=c.getContext('2d',{willReadFrequently:true});g.fillStyle='#fff';g.fillRect(0,0,width,height);g.drawImage(im,0,0,width,height);
  const pixels=g.getImageData(0,0,width,height),matte=ai&&window.FervorVision.matte(pixels,ai.label),d=pixels.data,ink=new Uint8Array(width*height);
  let minx=width,miny=height,maxx=-1,maxy=-1,count=0;const threshold=+UI.threshold.value||165;
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){const i=y*width+x,k=i*4,lum=.299*d[k]+.587*d[k+1]+.114*d[k+2],on=matte?matte[i]:lum<threshold;
   if(on){ink[i]=1;count++;minx=Math.min(minx,x);miny=Math.min(miny,y);maxx=Math.max(maxx,x);maxy=Math.max(maxy,y);}}
  if(!count)throw new Error('No dark artwork detected. Increase the threshold or use higher-contrast artwork.');
  const cropW=maxx-minx+1,cropH=maxy-miny+1;
  const unit=Math.min(70/width,100/Math.max(cropW,cropH)),mmWidth=cropW*unit,mmHeight=cropH*unit;
  const factor=1/nomuLayerScale(),st=getSettings();
  const rings=traceRings((x,y)=>x>=0&&y>=0&&x<width&&y<height&&ink[y*width+x],minx,miny,maxx,maxy,
   (x,y)=>({x:(x-minx-cropW/2)*unit,y:(y-miny-cropH/2)*unit}),Math.min(.10,unit*.6));
  const groups=rings.filter(r=>ringArea(r)>0).map(r=>({rings:[r],area:ringArea(r)})).sort((a,b)=>a.area-b.area);
  for(const hole of rings.filter(r=>ringArea(r)<0)){
   const owner=groups.find(g=>fvInside([g.rings[0]],hole[0]));if(owner)owner.rings.push(hole);
  }
  const layers=[];
  for(const group of groups){
   const recipe={solidCoverage:st.solidCoverage,type:'fill',spacing:st.spacing,angle:st.fillAngle,stitch:st.length,pull:st.pullComp,underlay:st.underlayType,ties:true};
   if(ai){const plan=FervorAutoSew.settings(ai.label,st.fabricType);Object.assign(recipe,{...plan,stitch:plan.length,satinSpacing:plan.satinStep,angle:FervorAutoSew.angle(group.rings,st.fillAngle),underlay:'auto',solidCoverage:true});
    Object.assign(recipe,fvAutoRecipe(group.rings,recipe,st.satinLimit))}
   const paths=fvBuildPaths({kind:'fill',rings:group.rings},recipe);
   if(!paths.length)continue;
   const base=p=>({...p,x:p.x*factor,y:p.y*factor});
   const L=makeJefLayer(paths.map(path=>path.map(base)),0,name.replace(/\.[^.]+$/,'')+' / '+(layers.length+1));
   L.threadCode=palette[0]??1;L.fvRecipe=recipe;L.fvPhysicalScale=1/factor;
   L.fvSource={kind:'fill',physical:true,rings:group.rings.map(r=>r.map(base))};layers.push(L);
  }
  if(!layers.length)throw Error('No editable shapes found');
  // Place new image near, rather than over, existing artwork. Prefer positions within the selected hoop.
  // Include previously imported layers even when the stitch rebuild is still queued.
  const prior=jefLayers.filter(v=>!v.hidden).map(v=>layerWorldBounds(v));
  const base=events.some(e=>e.type==='stitch')?calcBounds(events):null;
  const bounds=[...(base?[base]:[]),...prior];
  const existing=bounds.length?{
   minx:Math.min(...bounds.map(v=>v.minx)),maxx:Math.max(...bounds.map(v=>v.maxx)),
   miny:Math.min(...bounds.map(v=>v.miny)),maxy:Math.max(...bounds.map(v=>v.maxy))
  }:null;
  if(existing){
   const hoop=PHYSICAL_HOOPS[selectedMachineHoop]||PHYSICAL_HOOPS.RE20b;
   const candidates=[
    {x:existing.maxx+mmWidth/2+5,y:0},
    {x:0,y:existing.maxy+mmHeight/2+5},
    {x:existing.minx-mmWidth/2-5,y:0},
    {x:0,y:existing.miny-mmHeight/2-5}
   ];
   const over=(v,max)=>Math.max(0,Math.abs(v)-max/2);
   candidates.sort((a,b)=>{const cost=p=>over(p.x,hoop[0]-mmWidth)*30+over(p.y,hoop[1]-mmHeight)*30;
    return cost(a)-cost(b);});
   for(const L of layers){L.dx=candidates[0].x*factor;L.dy=candidates[0].y*factor;}
  }
  captureLayerUndo();jefLayers.push(...layers);selectJefLayer(layers[0].id);queueRebuild();switchTab('layers');
  alertMessage('Added '+layers.length+' editable shapes from '+name+'.');return true;
 }catch(e){alertMessage('Could not add image: '+e.message,true);return false;}
}

let sourceFrame=null;
function thresholdSource(autoCrop=false,subject=null){
 if(!sourceImage)return;
 const work=document.createElement('canvas'); let xw=sourceImage.naturalWidth,yh=sourceImage.naturalHeight;let factor=Math.min(1,1000/Math.max(xw,yh));work.width=Math.max(1,Math.round(xw*factor));work.height=Math.max(1,Math.round(yh*factor));
 const wctx=work.getContext('2d',{willReadFrequently:true});wctx.fillStyle='#fff';wctx.fillRect(0,0,work.width,work.height);wctx.drawImage(sourceImage,0,0,work.width,work.height);
 const im=wctx.getImageData(0,0,work.width,work.height),d=im.data,t=num('threshold');
 const matte=subject&&window.FervorVision?.matte(im,subject);
 let minx=work.width,miny=work.height,maxx=0,maxy=0;
 for(let y=0;y<work.height;y++)for(let x=0;x<work.width;x++){
  let i=(y*work.width+x)*4;let gray=.299*d[i]+.587*d[i+1]+.114*d[i+2];let ink=matte?matte[y*work.width+x]:($('fv23-invert')?.checked?gray>=t:gray<t)&&d[i+3]>15;
  d[i]=d[i+1]=d[i+2]=ink?0:255;d[i+3]=255;
  if(ink){minx=Math.min(minx,x);miny=Math.min(miny,y);maxx=Math.max(maxx,x);maxy=Math.max(maxy,y);}
 }
 sourceFrame={u:0,v:0,uw:1,vh:1};
 if(autoCrop&&minx<maxx){const x=Math.max(0,minx-12),y=Math.max(0,miny-12);
  sourceFrame={u:x/work.width,v:y/work.height,uw:Math.min(work.width-x,maxx-minx+25)/work.width,vh:Math.min(work.height-y,maxy-miny+25)/work.height};}
 wctx.putImageData(im,0,0);
 if(autoCrop&&minx<maxx){let m=12;const xx=Math.max(0,minx-m),yy=Math.max(0,miny-m);maskCanvas.width=Math.min(work.width-xx,maxx-minx+2*m+1);maskCanvas.height=Math.min(work.height-yy,maxy-miny+2*m+1);maskCtx.drawImage(work,xx,yy,maskCanvas.width,maskCanvas.height,0,0,maskCanvas.width,maskCanvas.height);}
 else {maskCanvas.width=work.width;maskCanvas.height=work.height;maskCtx.drawImage(work,0,0);}
 maskVersion++;maskData=null;objectVersion=-1;
}
function getMask(){if(maskData&&computedVersion===maskVersion)return maskData;maskData=maskCtx.getImageData(0,0,maskCanvas.width,maskCanvas.height);computedVersion=maskVersion;return maskData;}

function objectAt(x,y){
 if(!componentMap||x<0||y<0||x>=maskCanvas.width||y>=maskCanvas.height)return -1;
 return componentMap[Math.floor(y)*maskCanvas.width+Math.floor(x)]||-1;
}
function componentForPoint(xmm,ymm,w,h){
 const px=Math.floor((xmm/w+.5)*maskCanvas.width),py=Math.floor((ymm/h+.5)*maskCanvas.height);
 return objectAt(px,py);
}
function updateObjects(force=false){
 if(mode!=='image'||!maskCanvas.width)return;
 if(!force&&objectVersion===maskVersion)return;
 const W=maskCanvas.width,H=maskCanvas.height,m=getMask().data;
 let seen=new Uint8Array(W*H),components=[],map=new Int32Array(W*H);
 const minCount=3; // extremely small disconnected noise only
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  let start=y*W+x;
  if(seen[start]||m[start*4]>127)continue;
  seen[start]=1;let q=[start],head=0,bb=[x,y,x,y],area=0,cx=0,cy=0;
  while(head<q.length){const a=q[head++],xx=a%W,yy=Math.floor(a/W);area++;cx+=xx;cy+=yy;
   if(xx<bb[0])bb[0]=xx;if(xx>bb[2])bb[2]=xx;if(yy<bb[1])bb[1]=yy;if(yy>bb[3])bb[3]=yy;
   for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
    if(dx===0&&dy===0)continue;let nx=xx+dx,ny=yy+dy;if(nx<0||ny<0||nx>=W||ny>=H)continue;
    let k=ny*W+nx;if(!seen[k]&&m[k*4]<128){seen[k]=1;q.push(k);}
   }
  }
  if(area<minCount)continue;
  const id=components.length+1;
  for(let idx of q)map[idx]=id;
  const old=objects.find(o=>Math.hypot(o.cx-cx/area,o.cy-cy/area)<Math.max(8,Math.min(W,H)*.018));
  components.push({id,count:area,cx:cx/area,cy:cy/area,bb,enabled:old?.enabled??true,style:old?.style??'auto',patterns:old?.patterns,startPoint:old?.startPoint||null,angle:old?.angle??0,spacing:old?.spacing??0,dx:old?.dx??0,dy:old?.dy??0,scale:old?.scale??100,borderEnabled:old?.borderEnabled??false,borderWidth:old?.borderWidth??1.8,borderStep:old?.borderStep??.36,borderPatterns:old?.borderPatterns,borderPosition:old?.borderPosition??'center',borderOnly:old?.borderOnly??false,borderUnderlay:old?.borderUnderlay??true,chatSatinStep:old?.chatSatinStep,chatDirection:old?.chatDirection,fvNodeRings:old?.fvNodeRings||null,threadCode:old?.threadCode??null,threadHex:old?.threadHex||null});
 }
 componentMap=map;objects=components;objectVersion=maskVersion;
 if(selectedObject>objects.length)selectedObject=-1;
 fillObjectPicker();refreshLayerList();
}
function fillObjectPicker(){
 $('sl-t-objects').closest('section').hidden=mode!=='image'||vectorHandoff||!objects.length;
 const el=$('shape-select');if(!el)return;
 const previous=selectedObject;el.replaceChildren();
 const option=(value,text)=>{let o=document.createElement('option');o.value=value;o.textContent=text;el.appendChild(o);};
 option('-1','Select a shape (click artwork)');
 objects.forEach((o,i)=>option(String(i+1),`Shape ${i+1} · ${(o.count*getSettings().width**2/Math.max(1,maskCanvas.width**2)).toFixed(1)} mm²${o.enabled?'':' · hidden'}`));
 selectedObject=previous>objects.length?-1:previous;el.value=String(selectedObject);
 const borderSel=$('border-object-select');borderSel.replaceChildren();for(const opt of el.options){const copy=document.createElement('option');copy.value=opt.value;copy.textContent=opt.textContent;borderSel.append(copy);}borderSel.value=String(selectedObject);
 syncObjectControls();syncBorderControls();
 if($('shape-count'))$('shape-count').textContent=`${objects.length} detected shapes · click a silhouette to edit its stitches`;
}
function syncObjectControls(){
 let o=objects[selectedObject-1],off=!o;
 for(const k of ['shape-enabled','shape-style','shape-angle','shape-spacing','shape-x','shape-y','shape-scale'])$(k).disabled=off;
 if(o){$('shape-enabled').checked=o.enabled;$('shape-style').value=o.style;$('shape-angle').value=o.angle;$('shape-spacing').value=o.spacing;$('shape-x').value=o.dx;$('shape-y').value=o.dy;$('shape-scale').value=o.scale;}
 syncStitchPicker('shape-style',o?.patterns||{});
 $('shape-angle-out').textContent=(o?o.angle:0)+'°';
 $('shape-spacing-out').textContent=o&&o.spacing?o.spacing+' mm':'Global';$('shape-scale-out').textContent=o?o.scale+'%':'100%';
}
function selectObject(idx){if(idx>=1)focusedOrderPart=null;selectedText=-1;selectedJefLayerId=null;selectedParts=idx>=1&&idx<=objects.length?new Set([partKey('raster',idx)]):new Set();refreshTextPicker();selectedObject=idx>=1&&idx<=objects.length?idx:-1; if($('shape-select'))$('shape-select').value=String(selectedObject);syncObjectControls();syncBorderControls();refreshLayerList();render();}

/* Keep border settings attached to the original shape, not global fill settings. */
function syncBorderControls(){
 const t=textLayers[selectedText],layer=jefLayers.find(L=>L.id===selectedJefLayerId),o=t||layer||objects[selectedObject-1],off=!o;
 const picker=$('border-object-select');
 for(const opt of [...picker.options])if(opt.value.includes(':'))opt.remove();
 jefLayers.forEach(L=>picker.add(new Option(L.name||'Part '+L.id,'jef:'+L.id)));
 textLayers.forEach((layer,i)=>picker.add(new Option(layer.content||'Lettering','text:'+i)));
 for(const id of ['border-enabled','border-width','border-step','border-position','border-only','border-underlay','border-width-mm','border-stitch-style'])$(id).disabled=off;
 picker.value=t?'text:'+selectedText:layer?'jef:'+layer.id:String(o?selectedObject:-1);
 $('border-enabled').checked=!!o?.borderEnabled;
 $('border-only').checked=!!o?.borderOnly;
 $('border-underlay').checked=o?.borderUnderlay!==false;
 $('border-width').value=o?.borderWidth??(t?1.2:1.8);
 $('border-width-mm').value=o?.borderWidth??(t?1.2:1.8);
 $('border-step').value=o?.borderStep??.36;
 $('border-position').value=o?.borderPosition??'center';syncStitchPicker('border-stitch-style',o?.borderPatterns||{});
 $('border-width-out').textContent=Number($('border-width').value).toFixed(1)+' mm';
 $('border-step-out').textContent=Number($('border-step').value).toFixed(2)+' mm';
 $('border-status').textContent=o?`${t?t.content:layer?(layer.name||'Part '+layer.id):'Shape '+selectedObject}: ${o.borderEnabled?'Satin edge on':'Satin edge off'} · ${Number(o.borderWidth||(t?1.2:1.8)).toFixed(1)} mm${o.borderOnly?' · border only':''}`:'Select a shape in the design or from the Object dropdown.';
}