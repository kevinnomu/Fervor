/* Design notes use local coordinates when attached to a part and save as project metadata. */
const notePalette=[['Gold','#f4d37e'],['Mint','#a6d8bd'],['Rose','#edb2be'],['Sky','#add0ed'],['Gray','#d6cec2']];
let annotations=[],noteVisibility='pins',openedNote=null;
const noteElements=new Map();
function safeNotePoint(value){return !!value&&Number.isFinite(value.x)&&Number.isFinite(value.y);}
function restoreNotes(data,visibility){
 annotations=Array.isArray(data)?data.filter(n=>n&&typeof n.id==='string'&&safeNotePoint(n.position)).map(n=>({
  id:n.id,updatedAt:Number(n.updatedAt)||0,attachments:window.FervorNoteAttachments.normalize(n.attachments),text:typeof n.text==='string'?n.text.slice(0,2000):'',
  color:/^#[0-9a-f]{6}$/i.test(n.color)?n.color:notePalette[0][1],position:n.position,
  anchor:n.anchor&&['jef','raster','text'].includes(n.anchor.kind)&&safeNotePoint(n.anchor.local)?n.anchor:null
 })): [];
 if(visibility!==undefined||!Array.isArray(data))noteVisibility=['pins','notes','hidden'].includes(visibility)?visibility:'pins';
 openedNote=null;noteElements.clear();$('fv-note-layer')?.replaceChildren();
}
function createEditorId(){return globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);}
function noteTextLocal(p,t){
 const {x,y}=letteringWorld(t).inverse().transformPoint(p);return {x,y};
}
function noteAnchor(p,part){
 if(!part)return null;
 const {kind,L,id}=part;
 if(kind==='text'){
  L.noteAnchor||=createEditorId();
  return {kind,id:L.noteAnchor,local:noteTextLocal(p,L)};
 }
 const anchor={kind,id,local:fvNodeLocal(p,part)};
 if(kind==='raster'){anchor.cx=L.cx;anchor.cy=L.cy;}
 return anchor;
}
function notePart(anchor){
 if(anchor?.kind==='text'){
  const L=textLayers.find(t=>t.noteAnchor===anchor.id);
  return L?{kind:'text',L}:null;
 }
 if(anchor?.kind==='jef'){
  const L=jefLayers.find(L=>L.id===anchor.id);
  return L?{kind:'jef',id:L.id,L}:null;
 }
 if(anchor?.kind==='raster'&&mode==='image'){
  const L=objects.find(o=>Math.hypot(o.cx-anchor.cx,o.cy-anchor.cy)<4);
  return L?{kind:'raster',id:L.id,L}:null;
 }
 return null;
}
function noteWorld(note,s){
 const part=notePart(note.anchor);
 if(part?.kind==='text')return textTransform(part.L)(note.anchor.local);
 if(part)return fvNodeWorld(note.anchor.local,part);
 const scale=note.position.width?s.width/note.position.width:1;
 return transformPoint({x:note.position.x*scale,y:note.position.y*scale},0,0,s);
}
function moveCanvasNote(note,p){
 const s=getSettings();
 note.position={...fromWorld(p.x,p.y,s),width:s.width};
 const part=notePart(note.anchor);
 note.anchor=noteAnchor(p,part);
 render();
}
function bindNoteDrag(note,handle){
 let drag=null,suppressClick=false;
 handle.addEventListener('pointerdown',e=>{
  if(!e.isPrimary||e.button!==0||spaceHeld)return;
  suppressClick=false;
  const start=toWorld(e),position=noteWorld(note,getSettings());
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,offset:{x:position.x-start.x,y:position.y-start.y},moved:false};
  handle.setPointerCapture(e.pointerId);
 });
 handle.addEventListener('pointermove',e=>{
  if(!drag||e.pointerId!==drag.id)return;
  if(!drag.moved){
   if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<4)return;
   captureLayerUndo();drag.moved=true;handle.classList.add('fv-note-dragging');
  }
  const bounds=canvas.getBoundingClientRect(),margin=14,scale=display.scale;
  const p=toWorld({clientX:Math.max(bounds.left+margin,Math.min(bounds.right-margin,e.clientX)),
   clientY:Math.max(bounds.top+margin,Math.min(bounds.bottom-margin,e.clientY))});
  const insetX=margin*canvas.width/bounds.width,insetY=margin*canvas.height/bounds.height;
  moveCanvasNote(note,{
   x:Math.max((insetX-display.cx)/scale,Math.min((canvas.width-insetX-display.cx)/scale,p.x+drag.offset.x)),
   y:Math.max((insetY-display.cy)/scale,Math.min((canvas.height-insetY-display.cy)/scale,p.y+drag.offset.y))
  });
 });
 const finish=e=>{
  if(!drag||e.pointerId!==drag.id)return;
  if(drag.moved){suppressClick=true;scheduleRecentSave();}
  drag=null;handle.classList.remove('fv-note-dragging');
 };
 handle.addEventListener('pointerup',finish);
 handle.addEventListener('lostpointercapture',finish);
 handle.addEventListener('click',e=>{
  if(suppressClick&&e.detail>0){e.stopImmediatePropagation();e.preventDefault();suppressClick=false;}
 },true);
}
function noteSelectedPart(){
 const parts=selectedPartRecords();
 if(parts.length===1)return parts[0];
 return selectedText>=0?{kind:'text',L:textLayers[selectedText]}:null;
}
function addCanvasNote(p,part=null){
 if(!part){
  const text=textHitTest(p);
  if(text>=0)part={kind:'text',L:textLayers[text]};
  else{
   const id=hitLayer(p),raster=id===null&&mode==='image'?hitRasterWorld(p):-1;
   if(id!==null)part={kind:'jef',id,L:jefLayers.find(L=>L.id===id)};
   else if(raster>0)part={kind:'raster',id:raster,L:objects[raster-1]};
  }
 }
 captureLayerUndo();
 const s=getSettings(),note={id:createEditorId(),updatedAt:Date.now(),text:'',color:notePalette[0][1],position:{...fromWorld(p.x,p.y,s),width:s.width},anchor:noteAnchor(p,part)};
 annotations.push(note);openedNote=note.id;
 if(noteVisibility==='hidden')noteVisibility='pins';
 scheduleRecentSave();render();
 noteElements.get(note.id)?.input.focus({preventScroll:true});
}
function syncNoteToolbar(){
 const tools=$('fv-note-tools');if(!tools)return;
 tools.hidden=tool!=='note';
 $('fv-note-selected').disabled=!noteSelectedPart();
 $('fv-note-view').value=noteVisibility;
}
function bindNotes(){
 $('fv-note-selected').addEventListener('click',()=>{
  const part=noteSelectedPart();if(!part)return;
  if(part.kind==='text'){addCanvasNote({x:part.L.x,y:part.L.y},part);return;}
  const b=partBounds(part);addCanvasNote({x:(b.minx+b.maxx)/2,y:(b.miny+b.maxy)/2},part);
 });
 $('fv-note-view').addEventListener('change',e=>{noteVisibility=e.target.value;openedNote=null;scheduleRecentSave();render();});
}
function makeNoteElement(note){
 const wrapper=document.createElement('div');wrapper.className='fv-canvas-note';
 wrapper.innerHTML=`<button type="button" class="fv-note-pin" aria-expanded="false"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M4 4h16v10l-6 6H4z M14 20v-6h6 M8 8h8 M8 12h4"/></svg></button>
  <div class="fv-note-card" hidden>
   <strong class="fv-note-caption" title="Drag to move the note"></strong>
   <textarea maxlength="2000" rows="3" aria-label="Note text" placeholder="Write a note…"></textarea>
   <div class="fv-note-colors" role="group" aria-label="Note color"><input type="color" aria-label="Custom note color"></div>
   <div class="fv-note-actions"><button type="button" class="fv-note-remove">Delete note</button><button type="button" class="fv-note-discuss">Discuss</button><button type="button" class="fv-note-done">Done</button></div>
  </div>`;
 $('fv-note-layer').append(wrapper);
 const marker=wrapper.querySelector('.fv-note-pin'),card=wrapper.querySelector('.fv-note-card'),input=card.querySelector('textarea');
 const heading=card.querySelector('strong'),colors=card.querySelector('.fv-note-colors'),custom=colors.querySelector('input');
 bindNoteDrag(note,marker);bindNoteDrag(note,heading);
 marker.addEventListener('keydown',e=>{
  const directions={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
  const d=directions[e.key];if(!d)return;
  e.preventDefault();e.stopPropagation();
  if(!e.repeat)captureLayerUndo();
  const p=noteWorld(note,getSettings()),step=e.shiftKey?4:1;
  moveCanvasNote(note,{x:p.x+d[0]*step,y:p.y+d[1]*step});scheduleRecentSave();
 });
 let textUndo=false;
 input.value=note.text;
 function noteChanged(){note.updatedAt=Date.now();scheduleRecentSave();render();}
 window.FervorNoteAttachments.bind(card,note,captureLayerUndo,noteChanged);
 function syncColor(){
  wrapper.style.setProperty('--note-color',note.color);wrapper.style.setProperty('--note-ink',window.FervorControlColors?.inkOn(note.color)||'#211b17');custom.value=note.color;
  for(const choice of colors.querySelectorAll('button'))choice.setAttribute('aria-pressed',String(choice.dataset.color===note.color));
 }
 function setColor(color){if(note.color===color)return;captureLayerUndo();note.color=color;syncColor();noteChanged();}
 for(const [label,color] of notePalette){
  const choice=document.createElement('button');choice.type='button';choice.title=label;choice.setAttribute('aria-label',label);
  choice.dataset.color=color;choice.style.background=color;choice.style.setProperty('--fv-button-paper',color);choice.style.setProperty('--fv-button-ink',window.FervorControlColors?.inkOn(color)||'#211b17');
  choice.addEventListener('click',()=>setColor(color));custom.before(choice);
 }
 syncColor();custom.addEventListener('change',()=>setColor(custom.value));
 function close(){
  if(noteVisibility==='notes')noteVisibility='pins';
  openedNote=null;scheduleRecentSave();render();marker.focus({preventScroll:true});
 }
 input.addEventListener('input',()=>{if(!textUndo){captureLayerUndo();textUndo=true;}note.text=input.value;noteChanged();});
 input.addEventListener('blur',()=>{textUndo=false;});
 card.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close();}});
 marker.addEventListener('click',()=>{if(openedNote===note.id){close();return;}openedNote=note.id;render();input.focus({preventScroll:true});});
 card.querySelector('.fv-note-discuss').onclick=()=>{const p=notePart(note.anchor);close();window.FervorDesignChat?.fromNote('stitch',chatTarget(p),{anchor:note.anchor,position:note.position},note.text);};
 card.querySelector('.fv-note-done').addEventListener('click',close);
 card.querySelector('.fv-note-remove').addEventListener('click',()=>{
  captureLayerUndo();annotations=annotations.filter(n=>n!==note);openedNote=null;scheduleRecentSave();render();canvas.focus({preventScroll:true});
 });
 return {wrapper,marker,card,input,heading};
}
function drawNotes(xy){
 const layer=$('fv-note-layer');if(!layer)return;
 syncNoteToolbar();
 layer.hidden=cleanCapture||noteVisibility==='hidden';
 if(layer.hidden)return;
 for(const [id,ui] of noteElements)if(!annotations.some(n=>n.id===id)){ui.wrapper.remove();noteElements.delete(id);}
 if(!annotations.length)return;
 const s=getSettings(),w=layer.clientWidth,h=layer.clientHeight;
 for(const n of annotations){
  if(!noteElements.has(n.id))noteElements.set(n.id,makeNoteElement(n));
  const {wrapper,marker,card,heading}=noteElements.get(n.id),p=noteWorld(n,s),q=xy(p.x,p.y);
  const x=q.x*w/canvas.width,y=q.y*h/canvas.height,open=noteVisibility==='notes'||openedNote===n.id;
  wrapper.hidden=x<0||x>w||y<0||y>h;
  if(wrapper.hidden)continue;
  wrapper.style.left=x+'px';wrapper.style.top=y+'px';wrapper.classList.toggle('fv-note-current',openedNote===n.id);
  wrapper.style.setProperty('--note-card-x',Math.min(13,Math.max(8-x,w-x-258))+'px');
  wrapper.classList.toggle('fv-note-above',y>h-198);
  marker.setAttribute('aria-expanded',String(open));
  const label=n.text.trim().split('\n')[0].slice(0,65)||'Sticky note';
  marker.title=label+' · Drag to move';marker.setAttribute('aria-label','Open note: '+label);
  heading.textContent=n.anchor?'Part note':'Canvas note';
  card.hidden=!open;
 }
}

initializeTabs();mountTextFonts();
for(const id of ['stitch-style','shape-style','text-style','line-style','border-stitch-style'])mountStitchPicker(id);

// Design chat shares the note coordinate system and the layer undo transaction.
let stitchChat=window.FervorDesignChat?.book();
function chatParts(){
 return [...(mode==='image'?objects.filter(o=>o.enabled).map(L=>({kind:'raster',id:L.id,L})):[]),
  ...jefLayers.filter(L=>!L.hidden).map(L=>({kind:'jef',id:L.id,L})),
  ...textLayers.map((L,id)=>({kind:'text',id,L})).filter(p=>!p.L.hidden)];
}
function chatTarget(part){
 if(!part)return null;
 const a=noteAnchor({x:0,y:0},part);
 return {id:part.kind+'-'+a.id,name:part.L.content||part.L.name||'Shape '+part.id,ref:a};
}
function chatScope(target){
 if(!target)return chatParts();
 const object=notePart(target.ref)?.L;return chatParts().filter(p=>p.L===object);
}
function chatPoint(e){
 const w=toWorld(e),ti=textHitTest(w),li=ti<0?hitLayer(w):null,ri=ti<0&&li===null&&mode==='image'?hitRasterWorld(w):-1;
 const p=ti>=0?{kind:'text',id:ti,L:textLayers[ti]}:li!==null?{kind:'jef',id:li,L:partObject('jef',li)}:ri>0?{kind:'raster',id:ri,L:objects[ri-1]}:null;
 const s=getSettings();return {target:chatTarget(p),anchor:{position:{...fromWorld(w.x,w.y,s),width:s.width},anchor:noteAnchor(w,p)}};
}
function chatSew(part,a){
 const L=part.L;
 if(a.style==='border'||a.style==='edge'){
  if(part.kind==='jef'&&!L.fvSource?.rings?.length&&!stitchLayerContour(L).length)return null;
  const bb=partBounds(part),span=Math.min(bb.maxx-bb.minx,bb.maxy-bb.miny);
  const width=a.width??(a.widthScale?Math.min(6,Math.max(.8,Math.round((L.borderWidth||1.8)*a.widthScale*10)/10)):null)??Math.round(Math.max(.8,Math.min(2.4,span*.065))*10)/10;
  return ()=>{Object.assign(L,{borderEnabled:true,borderOnly:a.style==='border',borderWidth:width,borderStep:a.spacing??.34,borderPosition:'center',borderUnderlay:true});
   if(a.pattern)L.borderPatterns={...L.borderPatterns,satin:a.pattern};};
 }
 if(part.kind==='jef'&&!L.fvSource)return null;
 if(part.kind==='text'&&textRaster(L).paths)return null;
 if(part.kind==='jef'&&L.fvSource.kind!=='fill'&&a.style&&!['satin','raised-satin'].includes(a.style))return null;
 return ()=>{
  if(a.style&&L.borderOnly){L.borderOnly=false;L.borderEnabled=false;}
  if(part.kind==='jef'){
   const r={...L.fvRecipe,nomuReference:false};
   if(a.style){r.type=a.style;delete r.auto;}
   if(a.direction||a.angle!=null||a.style?.includes('satin')){r.direction=a.direction||(a.angle!=null?'angle':'auto');if(r.direction==='angle'){r.angle=a.angle??r.angle??0;r.auto='rows';}else delete r.auto;}
   if(a.designPattern)r.patterns={...r.patterns,[stitchPatterns.family(a.style)]:a.designPattern};
   if(a.pattern)r.patterns={...r.patterns,satin:a.pattern};
   if(a.spacing!=null){r.spacing=a.spacing;r.satinSpacing=a.spacing;}
   L.fvRecipe=r;if(!fvRegenerateLayer(L))throw Error('This part could not generate sewing paths.');
  }else{
   if(a.style)L.style=a.style;if(a.designPattern)L.patterns={...L.patterns,[stitchPatterns.family(a.style)]:a.designPattern};if(a.pattern)L.patterns={...L.patterns,satin:a.pattern};
   if(a.spacing!=null){L.spacing=a.spacing;L.chatSatinStep=a.spacing;}
   if(a.direction||a.angle!=null)L.chatDirection=a.direction||'angle';
   if(a.angle!=null){L.angle=a.angle;if(part.kind==='text')L.satinAxis=(a.angle+90-(L.rotation||0)+360)%180;}
  }
 };
}
function cleanedRasterRings(o,w,h){
 const W=maskCanvas.width,H=maskCanvas.height,cell=w/W;
 if(o.fvNodeRings||cell>.22)return null;
 const ink=(x,y)=>x>=0&&y>=0&&x<W&&y<H&&componentMap[y*W+x]===o.id;
 let bridged=false;
 const joined=(x,y)=>{
  if(ink(x,y))return true;
  if(x<0||y<0||x>=W||y>=H||componentMap[y*W+x])return false;
  if((ink(x-1,y)&&ink(x+1,y))||(ink(x,y-1)&&ink(x,y+1))){bridged=true;return true;}
  return false;
 };
 const rings=traceRings(joined,...o.bb,(x,y)=>({x:(x/W-.5)*w,y:(y/H-.5)*h}),Math.min(.2,Math.max(.03,cell*.6)));
 return bridged&&rings.length?rings.map(r=>r.map(p=>({x:p.x/w,y:p.y/h}))):null;
}
function stitchCleanup(ps){
 const w=getSettings().width,h=w*maskCanvas.height/Math.max(1,maskCanvas.width),area=(w/maskCanvas.width)**2;
 const raster=ps.filter(p=>p.kind==='raster');
 if(!raster.length)return 'Cleanup applies to traced artwork. Select a raster design.';
 const threshold=Math.max(0,Number($('min-area').value)||0),tiny=[],changes=[];
 for(const {L} of raster){if(L.count*area<threshold){tiny.push(L);continue;}
  const rings=cleanedRasterRings(L,w,h);if(rings)changes.push([L,rings]);}
 const before=JefCore.planTrims(events,trimOptions()).length;
 if(tiny.length||changes.length){captureLayerUndo();for(const L of tiny)L.enabled=false;
  for(const [L,r] of changes)L.fvNodeRings=r;refreshLayerList();rebuild();scheduleRecentSave();}
 const after=JefCore.planTrims(events,trimOptions()).length;
 return tiny.length+' fragments removed · hairline gaps closed in '+changes.length+' parts · '+Math.max(0,before-after)+' trims saved.';
}
function chatReduce(part){
 const L=part.L,s=getSettings(),w=s.width,h=w*maskCanvas.height/Math.max(1,maskCanvas.width);
 if(part.kind==='text'||(part.kind==='jef'&&(!L.fvSource||L.fvSource.oval||L.fvSource.nomuProfile)))return null;
 const rings=part.kind==='raster'?objectRings(L,w,h):L.fvSource.rings;
 const factor=part.kind==='jef'&&L.fvSource.physical?nomuLayerScale():1;
 const closed=part.kind==='raster'||L.fvSource.kind==='fill';
 const reduced=rings.map(r=>{
  if(!closed)return simplifyPath(r,.12/factor);
  const points=window.FervorVectorTrace.simplifyLoop(r,.12/factor,Infinity);
  if(points.length<3)return r;
  const first=points[0],last=points[points.length-1];
  return first.x===last.x&&first.y===last.y?points:[...points,{...first}];
 });
 if(!reduced.some((r,i)=>r.length<rings[i].length))return null;
 return ()=>{if(part.kind==='raster'){L.fvNodeRings=reduced.map(r=>r.map(p=>({x:p.x/w,y:p.y/h})));}
  else{L.fvSource.rings=reduced;if(!fvRegenerateLayer(L))throw Error('No sewing paths after simplification.');}};
}
window.FervorDesignChat?.register('stitch',{stage:'sl-viewport',captureView:()=>canvas,workspace:()=>window.FervorScreen?.active?'screen':'stitch',documentId:()=>currentProjectId,book:()=>stitchChat,save:scheduleRecentSave,
 garmentChat:(text,last)=>garmentView?.chatEdit(text,last),
 selection:()=>{const p=selectedPartRecords();return p.length===1?chatTarget(p[0]):null;},pick:chatPoint,
 clearTiles:detachStitchThumbnails,
 tiles(family){return Object.entries(stitchPatterns.choices[family]||{}).map(([key,title])=>({key,title,button:stitchTile(title,family,{[family]:key})}));},
 project(a){if(!a.position)return a;const p=noteWorld(a,getSettings());return {u:(p.x*display.scale+display.cx)/canvas.width,v:(p.y*display.scale+display.cy)/canvas.height};},
 context(target){const parts=chatScope(target),styles=[...new Set(parts.map(p=>p.L.fvRecipe?.type||p.L.style||'original'))].slice(0,4);
 if(window.FervorScreen?.active){const art=window.FervorWorkspace.productionArtwork();return (target?.name||sourceName||'Print design')+' · '+parts.length+' editable regions · '+art.width.toFixed(1)+' × '+art.height.toFixed(1)+' mm · Print';}return (target?.name||sourceName||'Design')+(stitchSubject?.label&&stitchSubject.label!=='Unknown'?' · '+stitchSubject.label:'')+' · '+parts.length+' visible part'+(parts.length===1?'':'s')+(styles.length?' · '+styles.join(', '):'')+' · '+($('stitch-count')?.textContent||0)+' stitches'+(garmentView?.chatContext().shown?' · '+garmentView.chatContext().kind+' · '+garmentView.chatContext().hoops.map((h,i)=>'Hoop '+(i+1)+' '+h.name+' ('+h.side+')').join(', '):'');},
 showSetting(a){window.FervorStitchInspector?.(true);
  const edge=['border','edge'].includes(a.style)||a.op==='removeEdge';
  switchTab(edge?'borders':a.op==='insertText'?'create':a.op==='insertShape'?'layers':'stitches');
  const id=edge?'border-width':a.op==='cleanup'?'min-area':a.op==='insertText'?'text-content':a.op==='insertShape'?'layer-select':'spacing';
  const el=$(id);if(el){const details=el.closest('details');if(details)details.open=true;el.scrollIntoView({block:'nearest'});el.focus({preventScroll:true});}},
 apply(a,target){
  rebuild();
  const count=()=>events.reduce((n,e)=>n+(e.type==='stitch'),0);
  const values=()=>[...new Set(chatScope(target).map(({L})=>{
   const r=L.fvRecipe||L,type=L.borderOnly?'outline only':r.type||L.style||'original';
   const fields=[type,Number(r.spacing||L.spacing||getSettings().spacing).toFixed(2)+' mm spacing'];
   if(a.angle!=null||a.direction)fields.push((r.angle??L.angle??0)+'° '+(r.direction||L.chatDirection||'auto'));
   if(L.borderEnabled||['edge','border'].includes(a.style)||a.op==='removeEdge')fields.push(L.borderEnabled?Number(L.borderWidth||1.8).toFixed(1)+' mm border':'border off');
   if(a.pattern||a.designPattern)fields.push(Object.values(r.patterns||L.patterns||{}).join('/')||'default pattern');
   return fields.join(' · ');} ))].slice(0,4).join(', ');
  const old=count(),prior=values();
  const applyEdit=()=>{
  if(a.op==='cleanup')return stitchCleanup(chatScope(target));
  if(a.op==='insertText'||a.op==='insertShape'){if(target)return 'Choose Whole design to insert a new object.';
   if(a.op==='insertText'){$('text-content').value=a.text;addText();}else if(!createStitchedShape(a.shape))return 'This shape could not be inserted.';
   return 'Inserted '+(a.text||a.shape)+' as an editable object.';}
  const ps=chatScope(target);
  if(a.op==='removeEdge'){const edges=ps.filter(p=>p.L.borderEnabled);if(!edges.length)return 'There are no separate satin borders in this scope.';captureLayerUndo();for(const p of edges){p.L.borderEnabled=false;p.L.borderOnly=false;}syncBorderControls();rebuild();scheduleRecentSave();return 'Removed satin borders from '+edges.length+' parts. Undo is available.';}
 if(!ps.length)return 'No visible editable part in this scope. Select a part or choose Whole design.';
  const ops=ps.map(p=>a.op==='simplify'?chatReduce(p):chatSew(p,a.op==='lighter'?{op:'sew',spacing:Math.min(1,Math.round(((p.L.fvRecipe?.spacing||p.L.spacing||getSettings().spacing)+.05)*100)/100)}:a)).filter(Boolean);
  if(!ops.length)return a.op==='simplify'?'The editable contours are already simple at 0.12 mm tolerance.':'These parts do not have editable fill geometry for that change.';
  captureLayerUndo();try{ops.forEach(run=>run());selectionSync();refreshLayerList();refreshTextPicker();fvSyncSewTray();syncBorderControls();rebuild();scheduleRecentSave();}
  catch(e){undoLayers();throw e;}
  const borders=ps.filter(p=>p.L.borderEnabled).map(p=>p.L.borderWidth),edge=['edge','border'].includes(a.style);
  return (a.op==='simplify'?'Simplified contours on ':edge?(a.style==='edge'?'Added a satin border to ':'Applied border-only satin to '):'Updated the stitch recipe on ')+ops.length+' of '+ps.length+' parts.'+(edge&&borders.length?' Width '+Math.min(...borders).toFixed(1)+(Math.max(...borders)!==Math.min(...borders)?'–'+Math.max(...borders).toFixed(1):'')+' mm.':'')+(a.angle!=null?' Angle '+a.angle+'°.':'')+(a.spacing!=null?' Spacing '+a.spacing+' mm.':'')+' Undo is available.';};
  const message=applyEdit();rebuild();const after=count(),now=values();
  const counts=old.toLocaleString()+' → '+after.toLocaleString()+' stitches.';
  if(a.op==='simplify'&&after<old*.5){undoLayers();return 'Simplification reverted. The proposed change would have reduced the design from '+old.toLocaleString()+' to '+after.toLocaleString()+' stitches.';}
  if(after<old*.5)return 'Stitch count dropped by '+Math.round((1-after/old)*100)+'%. '+counts+' Inspect the preview or use Undo.';
  return message+' '+(prior!==now?prior+' → '+now+' · ':'')+counts;}
});


function attachStitchHints(){
 const legend={auto:['Automatic','Choose a stitch for the width of each shape.'],fill:['Flat fill (tatami)','Short, staggered rows cover broad areas.'],satin:['Smooth glossy column (satin)','Long parallel stitches cross a narrow stroke.'],'raised-satin':['Raised satin','Padding lifts the glossy top stitches.'],motif:['Motif','Repeats a small design across the fill.'],embossed:['Embossed','Alternates stitch directions to raise a texture.'],ripple:['Ripple','Curved rows repeat outward.'],contour:['Contour','Rows follow the outline.'],'cross-stitch':['Cross stitch','Pairs of diagonal stitches form crosses.'],stipple:['Stipple','A single line meanders through the area.'],outline:['Outline only (running border)','A running line traces the edge and leaves the center open.'],'fill-outline':['Fill and running border','Fill the shape, then trace its edge.']};
 for(const el of document.querySelectorAll('#stitch-lab select')){
  if(![...el.options].some(o=>o.value==='fill')||![...el.options].some(o=>o.value==='satin'))continue;
  const hint=document.createElement('div'),swatch=document.createElement('canvas'),text=document.createElement('span');hint.className='sl-hint fv-stitch-key';swatch.width=52;swatch.height=25;swatch.setAttribute('aria-hidden','true');hint.append(swatch,text);el.after(hint);
  const draw=()=>{const v=el.value,t=legend[v];hint.hidden=!t;if(!t)return;text.textContent=t[1];const g=swatch.getContext('2d');g.clearRect(0,0,52,25);g.strokeStyle=getComputedStyle(el).color;g.lineWidth=1.2;g.beginPath();
   if(v.includes('outline'))g.rect(4,4,43,17);
   if(v==='outline'){g.stroke();return;}
   if(v==='ripple'||v==='contour'){for(let radius=2;radius<13;radius+=3){g.moveTo(26+radius*1.6,12);g.ellipse(26,12,radius*1.6,radius,0,0,Math.PI*2);}g.stroke();return;}
   if(v==='motif'||v==='cross-stitch'||v==='embossed'){for(let x=5;x<49;x+=8)for(let y=4;y<22;y+=8){g.moveTo(x,y);g.lineTo(x+5,y+5);g.moveTo(x+5,y);g.lineTo(x,y+5);}g.stroke();return;}
   if(v==='stipple'){g.moveTo(2,12);for(let x=2;x<51;x++)g.lineTo(x,12+7*Math.sin(x*.48));g.stroke();return;}
   for(let y=4;y<24;y+=4)for(let x=3;x<47;x+=10){const off=(y%8)?2:0;g.moveTo(x+off,y);g.lineTo(x+off+8,y+(v.includes('satin')?-5:0));}g.stroke();};
  el.addEventListener('change',draw);el.addEventListener('input',draw);window.addEventListener('fervor:theme',draw);draw();
 }
}