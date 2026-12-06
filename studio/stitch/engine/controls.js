function bindControls(){
 fvMountCompilerLab();
 let previewFrame=0;
 $('panel-stitches').addEventListener('input',()=>{
  if(previewFrame)return;
  previewFrame=requestAnimationFrame(()=>{
   previewFrame=0;syncStitchPicker('stitch-style');
   if(selectedObject>0)syncStitchPicker('shape-style');
   syncPartReview();
  });
 });
 $('line-width').addEventListener('input',()=>syncStitchPicker('line-style'));
 $('line-style').addEventListener('input',()=>{syncStitchPicker('line-style');queueRebuild();});
 $('line-width').addEventListener('input',()=>{updateNumbers();queueRebuild();});
 aiBindControls();bindLayerControls();bindStitchOrder();bindPartReview();bindNotes();
 document.querySelectorAll('#stitch-lab .view-switch [data-view]').forEach(b=>b.addEventListener('click',()=>{previewMode=b.dataset.view;syncViewButtons();}));
 $('preview-fabric').addEventListener('change',e=>{previewFabric=e.target.value;render();if(currentTab==='ai')aiSettingsSummary();});
 $('preview-thread').addEventListener('change',e=>{previewThread=e.target.value;scheduleRecentSave();syncViewButtons();if(currentTab==='ai')aiSettingsSummary();});
 $('preview-custom').addEventListener('input',e=>{previewCustom=e.target.value;scheduleRecentSave();render();});
 $('preview-original').addEventListener('change',e=>{previewOriginal=e.target.checked;scheduleRecentSave();render();});
 $('preview-thickness').addEventListener('input',e=>{previewThickness=+e.target.value;$('preview-thickness-label').textContent=previewThickness.toFixed(2)+' mm';render();});
 $('download-preview').addEventListener('click',downloadPreviewPng);
 for(const [id,target] of [['inspect-stitches','travel-audit'],['inspect-jumps','fv26-optimize-plan']]){
  $(id).addEventListener('click',()=>{
   window.FervorStitchInspector?.(true);switchTab('order');
   requestAnimationFrame(()=>{$(target).scrollIntoView({block:'center'});$(target).focus({preventScroll:true});});
  });
 }
 for(const id of ['cross-enabled','cross-spacing','cross-angle','cross-mode','seq-connect','seq-max-link','seq-order','seq-trim'])$(id).addEventListener('input',()=>{updateNumbers();queueRebuild();});
 bindSimulationControls();
 $('seq-visualize').addEventListener('click',()=>{$('show-jumps').checked=!$('show-jumps').checked;$('seq-visualize').textContent=$('show-jumps').checked?'Hide jump paths in preview':'Show travel paths in preview';render();});
 $('stitch-machine').onchange=e=>changeMachine(e.target.value,null,PHYSICAL_HOOPS.Custom);
 $('physical-hoop').onchange=e=>changeMachine(machineId,e.target.value,PHYSICAL_HOOPS.Custom);
 for(const id of ['hoop-width-mm','hoop-height-mm'])$(id).onchange=e=>{
  if(!e.target.value||!e.target.checkValidity()){e.target.reportValidity();e.target.value=PHYSICAL_HOOPS.Custom[id==='hoop-width-mm'?0:1];return;}
  changeMachine(machineId,'Custom',[+$('hoop-width-mm').value,+$('hoop-height-mm').value]);
 };
 $('machine-inspect').addEventListener('click',()=>{updateMachinePanel();alertMessage(readiness.ok?'Design fits selected physical hoop dimensions; stitch quality on your machine and fabric still requires a physical test.':readiness.hard.join(' '),!readiness.ok);});for(let [key,el] of Object.entries(UI)){
 if(key==='sizeNumber')continue;
 el.addEventListener('input',()=>{if(key==='style')syncStitchPicker('stitch-style');if(key==='width'){UI.sizeNumber.value=UI.width.value;}if(key==='threshold'&&mode==='image'){thresholdSource(true);undoStack=[];}updateNumbers();if(key==='showJumps'||key==='showArt'||key==='showHoop'||key==='showSequence'){renderOrderList();render();}else queueRebuild();});}
 UI.sizeNumber.addEventListener('change',()=>{UI.width.value=Math.max(20,Math.min(+UI.width.max,parseFloat(UI.sizeNumber.value)||104));UI.sizeNumber.value=UI.width.value;updateNumbers();queueRebuild();});
 $('file-input').addEventListener('change',async e=>{await handleUpload(e.target.files[0]);e.target.value='';});
 bindRecentDesigns();
 $('open-file').addEventListener('click',()=>$('file-input').click());$('sample-file').addEventListener('click',()=>{stitchOrderKeys=[];setSettings(DEFAULTS);loadImage(window.NOMU_SAMPLE,'GALLOP_NOMU');});
 $('btn-digitize').addEventListener('click',()=>rebuild());$('export-jef').addEventListener('click',doExportJef);$('export-svg').addEventListener('click',doExportSvg);$('export-project').addEventListener('click',exportProject);
 $('undo').addEventListener('click',undo);$('redo').addEventListener('click',redo);$('clear-lines').addEventListener('click',()=>{manual=[];activeStroke=null;selectedNode=null;queueRebuild();});
 $('fv-node-round').onclick=fvNodeToggleRound;
 $('fv-node-radius').oninput=e=>{fvNodeRadius=+e.target.value;$('fv-node-radius-out').textContent=fvNodeRadius+' mm';render();};
 $('fv-node-strength').oninput=e=>{fvNodeStrength=+e.target.value/100;$('fv-node-strength-out').textContent=e.target.value+'%';};
 canvas.addEventListener('pointerleave',()=>{if(!fvNodeDrag){fvNodePointer=null;if(tool==='nodes')render();}});
 $('fv-node-start').onclick=fvStartCurrentNode;
 $('fv-start-reset').onclick=()=>fvUpdateStart(fvStartPart(),null);
 $('fv-start-done').onclick=()=>setTool('select');
 $('sl-order').onclick=()=>{window.FervorStitchInspector?.(true);switchTab('order');};
 $('sl-audit').onclick=()=>$('inspect-stitches').click();
 $('fv-node-insert').onclick=()=>fvNodeInsert();$('fv-node-delete').onclick=fvNodeDelete;$('fv-node-smooth').onclick=fvNodeSmooth;$('fv-node-done').onclick=()=>{setTool('select');render();};
 $('finish-line').addEventListener('click',finishLine);document.querySelectorAll('[data-tool]').forEach(e=>e.addEventListener('click',()=>setTool(e.dataset.tool)));
 $('notice-close').addEventListener('click',dismissMessage);
 $('jump-to-text').addEventListener('click',()=>{window.FervorStitchInspector?.(true);switchTab('text');$('text-content').focus({preventScroll:true});});
 $('guide').addEventListener('click',()=>{if(window.FervorHelp)window.FervorHelp.open('stitch',$('guide'));else $('guide-modal').showModal();});$('guide-close').addEventListener('click',()=>$('guide-modal').close());
 $('fv23-invert').addEventListener('change',()=>{if(mode==='image'&&sourceImage){thresholdSource(true);undoStack=[];updateObjects(true);queueRebuild();alertMessage($('fv23-invert').checked?'Stitching light pixels: inverse artwork enabled. Check large background fills before exporting.':'Standard dark-pixel stitching restored.');}else alertMessage('Inverse embroidery applies to imported raster artwork; existing JEF and PES files contain finished needle paths.',true);});
 $('sample-file').title='Load the three-horse artwork from this conversation';
 // Fit controls use the actual physical hoop dimensions, not merely the design footprint.
 // The zoom % is relative to the app's natural fit-to-artwork view.
 function fvUpdateZoom(){const z=$('zoom-value');if(z)z.textContent=Math.round(viewZoom*100)+'%';render();}
 function fvDesignBaseScale(){
  const W=canvas.width,H=canvas.height,s=getSettings(),b=calcBounds(events);
  let visualWidth=mode==='image'?s.width:Math.max(1,s.width);
  let visualHeight=mode==='image'?s.width*(maskCanvas.height/Math.max(maskCanvas.width,1)):s.width*(originalBounds.height/Math.max(originalBounds.width,1));
  const extent=Math.max(Math.max(b.w,visualWidth),48),eHeight=Math.max(Math.max(b.h,visualHeight),24);
  return Math.min(Math.max(1,W-75)/Math.max(extent+12,90),Math.max(1,H-75)/Math.max(eHeight+12,55));
 }
 function fvFitHoop(){viewPan={x:0,y:0};
  const hoop=PHYSICAL_HOOPS[selectedMachineHoop]||PHYSICAL_HOOPS.RE20b;
  const target=Math.min((canvas.width-140)/hoop[0],(canvas.height-130)/hoop[1]);
  viewZoom=Math.max(.04,Math.min(5,target/Math.max(.001,fvDesignBaseScale())));
  fvUpdateZoom();return {hoop:selectedMachineHoop,zoom:viewZoom,dimensions:hoop};
 }
 function fvFitDesign(){viewZoom=1;viewPan={x:0,y:0};fvUpdateZoom();return viewZoom;}
 window.FervorZoom={fitHoop:fvFitHoop,fitDesign:fvFitDesign,getZoom:()=>viewZoom,getPan:()=>({...viewPan}),panBy:setPan};
 $('zoom-in').addEventListener('click',()=>{viewZoom=Math.min(6,viewZoom*1.25);fvUpdateZoom();});
 $('zoom-out').addEventListener('click',()=>{viewZoom=Math.max(.04,viewZoom/1.25);fvUpdateZoom();});
 $('zoom-reset').addEventListener('click',fvFitDesign);
 canvas.addEventListener('wheel',e=>{e.preventDefault();if(e.ctrlKey||e.metaKey){const rect=canvas.getBoundingClientRect(),mx=(e.clientX-rect.left)*canvas.width/rect.width,my=(e.clientY-rect.top)*canvas.height/rect.height,ratio=Math.exp(-e.deltaY*.003);const beforeScale=display.scale;viewZoom=Math.max(.04,Math.min(6,viewZoom*ratio));const afterScale=beforeScale*ratio;viewPan.x=(mx-canvas.width/2)-(mx-canvas.width/2-viewPan.x)*afterScale/Math.max(.001,beforeScale);viewPan.y=(my-canvas.height/2)-(my-canvas.height/2-viewPan.y)*afterScale/Math.max(.001,beforeScale);fvUpdateZoom();}else{const r=canvas.getBoundingClientRect(),k=e.deltaMode===1?18:e.deltaMode===2?canvas.height:1;setPan(-e.deltaX*k*canvas.width/r.width,-e.deltaY*k*canvas.height/r.height);}},{passive:false});
 window.addEventListener('keydown',e=>{
  if(window.FervorStitchKeys&&!window.FervorStitchKeys())return;
  if(e.altKey||e.ctrlKey||e.metaKey||e.target?.matches?.('input,textarea,select,[contenteditable]'))return;
  if(e.key==='0'){fvFitDesign();e.preventDefault();}
  else if(e.key.toLowerCase()==='h' && !e.shiftKey){fvFitHoop();e.preventDefault();}
 });

 $('border-object-select').addEventListener('change',e=>{const v=e.target.value;if(v.startsWith('text:'))selectText(+v.slice(5));else if(v.startsWith('jef:'))selectJefLayer(+v.slice(4));else selectObject(+v);});
 $('border-width-mm').addEventListener('change',()=>{const n=+$('border-width-mm').value;if(!Number.isFinite(n))return; $('border-width').value=Math.min(6,Math.max(.6,n));$('border-width').dispatchEvent(new Event('input',{bubbles:true}));});
 const borderUpdate=event=>{const t=textLayers[selectedText],o=t||jefLayers.find(L=>L.id===selectedJefLayerId)||objects[selectedObject-1];if(!o)return;captureLayerUndo();
  o.borderEnabled=$('border-enabled').checked||(event?.target?.id==='border-only'&&$('border-only').checked);o.borderWidth=+$('border-width').value;o.borderStep=+$('border-step').value;o.borderPatterns=readPatterns('border-stitch-style');o.borderPosition=$('border-position').value;o.borderOnly=$('border-only').checked;o.borderUnderlay=$('border-underlay').checked;
  if(t)setTextFields(t);syncBorderControls();queueRebuild();};
 for(const id of ['border-enabled','border-width','border-step','border-position','border-only','border-underlay','border-stitch-style'])$(id).addEventListener('input',borderUpdate);
 $('border-apply-all').addEventListener('click',()=>{const targets=[...(mode==='image'?objects.filter(o=>o.enabled):[]),...textLayers.filter(t=>!t.hidden),...jefLayers.filter(L=>!L.hidden)];if(!targets.length)return;captureLayerUndo();
  const chosen=textLayers[selectedText]||jefLayers.find(L=>L.id===selectedJefLayerId)||objects[selectedObject-1];const opt={borderWidth:chosen?.borderWidth??+$('border-width').value,borderStep:chosen?.borderStep??+$('border-step').value,borderPatterns:chosen?.borderPatterns||readPatterns('border-stitch-style'),borderPosition:chosen?.borderPosition??$('border-position').value,borderOnly:chosen?.borderOnly??$('border-only').checked,borderUnderlay:chosen?.borderUnderlay??$('border-underlay').checked};
  for(const o of targets){Object.assign(o,opt);o.borderEnabled=true;}if(textLayers[selectedText])setTextFields(textLayers[selectedText]);syncBorderControls();queueRebuild();alertMessage(`Satin border applied to ${targets.length} visible shapes. Review fine details before exporting.`);
 });
 $('border-clear-all').addEventListener('click',()=>{captureLayerUndo();for(const o of [...objects,...textLayers,...jefLayers]){o.borderEnabled=false;o.borderOnly=false;}if(textLayers[selectedText])setTextFields(textLayers[selectedText]);syncBorderControls();queueRebuild();});
 $('split-text').addEventListener('click',splitTextIntoLetters);
 $('convert-text-objects').addEventListener('click',convertTextToObjects);
 $('text-font').addEventListener('input',e=>{if(e.target.value==='trebuchet')$('text-style').value='outline';});
 $('text-character').addEventListener('change',e=>{
  const input=$('text-content'),symbol=e.target.value;if(!symbol)return;
  const start=input.selectionStart,end=input.selectionEnd;
  if(input.value.length-(end-start)+symbol.length<=input.maxLength){
   input.setRangeText(symbol,start,end,'end');input.dispatchEvent(new Event('input',{bubbles:true}));
  }
  e.target.value='';input.focus();
 });
 $('text-select').addEventListener('change',e=>selectText(+e.target.value-1));
 $('add-text').addEventListener('click',()=>addText());
 $('remove-text').addEventListener('click',()=>{
  if(selectedText<0)return;
  captureLayerUndo();textLayers.splice(selectedText,1);selectText(-1);queueRebuild();
  $('text-feedback').textContent='Removed lettering layer.';
 });
 $('duplicate-text').addEventListener('click',()=>{
  const t=textLayers[selectedText];if(!t)return;
  captureLayerUndo();textLayers.push({...t,noteAnchor:undefined,x:t.x+3,y:t.y+3});selectText(textLayers.length-1);queueRebuild();
 });
 const undoArmed=new WeakSet();
 for(const id of [...TEXT_INPUTS,'text-micro-run']){
  const input=$(id);
  input.addEventListener('input',()=>{
   updateTextLabels();
   if(selectedText<0)return;
   if(!undoArmed.has(input)){captureLayerUndo();undoArmed.add(input);}
   Object.assign(textLayers[selectedText],readTextFields());if(currentTab==='layers')refreshLayerList();refreshTextPicker();queueRebuild();
  });
  input.addEventListener('change',()=>undoArmed.delete(input));
  input.addEventListener('blur',()=>undoArmed.delete(input));
 }
 updateTextLabels();
 $('shape-select').addEventListener('change',e=>selectObject(+e.target.value));
 const shapeUpdate=()=>{const o=objects[selectedObject-1];if(!o)return;o.enabled=$('shape-enabled').checked;o.style=$('shape-style').value;o.patterns=readPatterns('shape-style');o.angle=+$('shape-angle').value;o.spacing=+$('shape-spacing').value;o.dx=+$('shape-x').value;o.dy=+$('shape-y').value;o.scale=+$('shape-scale').value;syncObjectControls();queueRebuild();};
 for(let k of ['shape-enabled','shape-style','shape-angle','shape-spacing','shape-x','shape-y','shape-scale'])$(k).addEventListener('input',shapeUpdate);
 $('garment-select').addEventListener('change',e=>{garment=e.target.value;
 const presets={tshirt:['knit',.40,.35,'cut-away backing'],patch:['woven',.35,.15,'firm tear-away backing'],cap:['structured-cap',.40,.20,'cap backing'],towel:['fleece',.40,.40,'cut-away backing and water-soluble topping']};
 const preset=presets[garment];$('stabilizer-note').textContent=preset?'Use '+preset[3]+'.':'Choose a backing for the garment.';
 if(preset){$('fabric-type').value=preset[0];UI.spacing.value=preset[1];$('pull-comp').value=preset[2];$('underlay-type').value=garment==='towel'?'tatami':'auto';}
 if(['patch','towel','tshirt'].includes(garment)){updateNumbers();queueRebuild();return;}
 if(vectorHandoff&&editableVectorLayers().length){resizeVectorDesign(garment==='cap'?100:160);queueRebuild();return;}if(garment==='cap'){UI.width.value=100;UI.spacing.value=.40;UI.length.value=2.8;}
 else{UI.width.value=160;UI.spacing.value=.38;UI.length.value=3.2;}UI.sizeNumber.value=UI.width.value;updateNumbers();queueRebuild();});
 $('fabric-type').addEventListener('change',e=>{
  const profiles={
   'structured-cap':{spacing:.40,pull:.20,underlay:'auto'},
   'woven':{spacing:.38,pull:.15,underlay:'auto'},
   'knit':{spacing:.40,pull:.35,underlay:'auto'},
   'fleece':{spacing:.40,pull:.40,underlay:'tatami'}
  };const p=profiles[e.target.value];if(!p)return;
  UI.spacing.value=p.spacing;$('satin-step').value=.36;$('pull-comp').value=p.pull;$('underlay-type').value=p.underlay;
  updateNumbers();queueRebuild();alertMessage('Loaded starting values for '+e.target.options[e.target.selectedIndex].text+'. Fabric performance must be checked with a physical stitch-out.');
 });
 for(const id of ['underlay-type','pull-comp','satin-direction','satin-overlap'])$(id).addEventListener('input',()=>{updateNumbers();queueRebuild();});
 $('prepare-clean-area').onchange=e=>{const v=e.target.valueAsNumber;if(!Number.isFinite(v))return;$('min-area').value=String(Math.min(2,Math.max(0,v)));$('min-area').dispatchEvent(new Event('input'));};
 $('prepare-clean').onclick=()=>alertMessage(stitchCleanup(chatParts()));
 $('clean-fragments').onclick=()=>alertMessage(stitchCleanup(chatParts()));
 $('min-area').addEventListener('input' ,e=>{smallArea=+e.target.value;$('prepare-clean-area').value=String(smallArea);$('min-area-out').textContent=smallArea.toFixed(2)+' mm²';queueRebuild();});
 $('improve-coverage').addEventListener('click',improveCoverage);
 $('preset-crisp').addEventListener('click',()=>{UI.spacing.value=.38;UI.length.value=3.2;$('satin-step').value=.36;$('underlay-type').value='auto';updateNumbers();queueRebuild();});
 $('preset-fast').addEventListener('click',()=>{UI.spacing.value=.75;UI.length.value=3.8;$('underlay-type').value='none';updateNumbers();queueRebuild();});
 $('vector-design-width').addEventListener('change',({target})=>{
  if(resizeVectorDesign(target.valueAsNumber))target.value=Number(target.value);
  else{const bounds=vectorDesignBounds(editableVectorLayers());target.value=(bounds.maxx-bounds.minx).toFixed(1);}
 });
 $('quick-cap-width').addEventListener('click',()=>{garment='cap';$('garment-select').value='cap';if(vectorHandoff&&editableVectorLayers().length){resizeVectorDesign(90);queueRebuild();return;}UI.width.value=90;UI.sizeNumber.value=90;updateNumbers();queueRebuild();});

}