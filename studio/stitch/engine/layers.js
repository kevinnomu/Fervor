// LAYER EDITOR: sources remain immutable; transforms alter only the exported stitch plan.
function layerBounding(points){let minx=Infinity,maxx=-Infinity,miny=Infinity,maxy=-Infinity;for(const path of points)for(const p of path){if(p.x<minx)minx=p.x;if(p.x>maxx)maxx=p.x;if(p.y<miny)miny=p.y;if(p.y>maxy)maxy=p.y;}return {minx,maxx,miny,maxy};}
function makeJefLayer(paths,colorIndex,name){const b=layerBounding(paths);return {id:nextJefLayerId++,name:name||`Stitch part ${nextJefLayerId-1}`,paths,colorIndex,hidden:false,dx:0,dy:0,scaleX:1,scaleY:1,rotation:0,center:{x:(b.minx+b.maxx)/2,y:(b.miny+b.maxy)/2}};}
function scanStitchLayers(pattern){
 // Keep sewing order and color boundaries. Adjacent passes over the same
 // region (for example underlay followed by fill) belong to one object.
 const layers=[];
 let bounds=null;
 for(const block of splitJefIntoLayers(pattern.events,pattern.center)){
  for(const path of block.paths){
   const box=layerBounding([path]),last=layers.at(-1);
   if(last&&last.colorIndex===block.colorIndex&&box.minx<=bounds.maxx+.4&&box.maxx>=bounds.minx-.4&&
      box.miny<=bounds.maxy+.4&&box.maxy>=bounds.miny-.4){
    last.paths.push(path);
    bounds={minx:Math.min(bounds.minx,box.minx),maxx:Math.max(bounds.maxx,box.maxx),
            miny:Math.min(bounds.miny,box.miny),maxy:Math.max(bounds.maxy,box.maxy)};
    last.center={x:(bounds.minx+bounds.maxx)/2,y:(bounds.miny+bounds.maxy)/2};
   }else{layers.push(makeJefLayer([path],block.colorIndex,'Part '+(layers.length+1)));bounds=box;}
  }
 }
 for(const layer of layers){
  layer.threadCode=pattern.palette[layer.colorIndex]??1;
  const rings=stitchLayerContour(layer);
  if(!rings.length)continue;
  layer.fvSource={kind:'fill',rings,physical:true};
  layer.fvRecipe={type:'fill',spacing:getSettings().spacing,underlay:'auto',ties:true};
  layer.authoredStitches=true;
 }
 return layers;
}
async function addJefOverlay(buffer,name){try{
 const pattern=/\.dst$/i.test(name)?window.FervorMachineFiles.readDst(buffer):/\.(pes|pec)$/i.test(name)?window.NOMU_PES.parse(buffer):JefCore.parse(buffer);
 const layers=scanStitchLayers(pattern);
 if(!layers.length)throw Error('No stitched runs');
 const factor=1/nomuLayerScale();
 for(const L of layers){
  for(const path of [...L.paths,...(L.fvSource?.rings||[])])for(const pt of path){pt.x*=factor;pt.y*=factor;}
  L.center.x*=factor;L.center.y*=factor;
  L.name=name.replace(/\.[^.]+$/,'')+' / '+L.name;
 }
 captureLayerUndo();jefLayers.push(...layers);selectJefLayer(layers[0].id);queueRebuild();switchTab('layers');
 alertMessage('Added '+layers.length+' stitch parts. Changing a stitch recipe or outline redigitizes that part.');
 return true;
 }catch(e){alertMessage('Could not add '+name+': '+e.message,true);return false;}}
function splitJefIntoLayers(source,center){let layers=[],paths=[],run=[],last={x:0,y:0},color=0,seen=false,trim=false,individual=source.filter(e=>e.type==='jump').length<=64;
 function flush(){if(run.length>=2)paths.push(run);run=[];}
 function finish(){flush();if(paths.length){if(individual){for(const path of paths)layers.push(makeJefLayer([path],color,`Part ${layers.length+1}`));}else layers.push(makeJefLayer(paths,color,`Part ${layers.length+1} · ${paths.length} runs`));paths=[];}}
 for(const e of source){if(e.type==='color'){finish();color++;seen=false;trim=false;continue;}
  const p={x:e.x-center.x,y:e.y-center.y};
  if(e.type==='jump'){flush();trim||=!!e.trimFromSource;run=[trim?{...p,trimFromSource:true}:p];seen=true;}
  else if(e.type==='stitch'){if(!run.length)run=[seen?last:{x:0-center.x,y:0-center.y}];run.push(p);seen=true;trim=false;}
  last=p;
 }
 finish();return layers;
}
function layerBasePt(p,L){let ax=L.center?.x||0,ay=L.center?.y||0,a=(L.rotation||0)*Math.PI/180,c=Math.cos(a),s=Math.sin(a),xx=(p.x-ax)*(L.scaleX??1),yy=(p.y-ay)*(L.scaleY??1);return {x:ax+xx*c-yy*s+(L.dx||0),y:ay+xx*s+yy*c+(L.dy||0)};}
function transformLayerPoint(p,L){return layerBasePt(p,L);}
function layerPointWorld(p,L){let s=getSettings(),q=layerBasePt(p,L);return transformPoint(q,0,0,s,mode==='jef');}
function layerWorldBounds(L){let pts=[];for(const path of L.paths)for(const p of path)pts.push(layerPointWorld(p,L));return layerBounding([pts]);}

/* Group-aware selection. Object keys stay stable across list repaint and JEF edits. */
let selectedParts=new Set(),multiSelectionMode=false,layerClipboard=null,rangeAnchor=null,groupDragCapture=null;
const partKey=(kind,id)=>`${kind}:${id}`;
function partObject(kind,id){return kind==='jef'?jefLayers.find(x=>x.id===id):kind==='text'?textLayers[id]:objects[id-1];}
function selectedPartRecords(){return [...selectedParts].map(key=>{let [kind,id]=key.split(':');id=+id;let L=partObject(kind,id);return L?{kind,id,L,key}:null;}).filter(Boolean);}
function selectionSync(){const ps=selectedPartRecords();selectedParts=new Set(ps.map(p=>p.key));const last=ps.at(-1);
 selectedText=ps.length===1&&last.kind==='text'?last.id:-1;
 selectedJefLayerId=last?.kind==='jef'?last.id:null;selectedObject=last?.kind==='raster'?last.id:-1;
 if($('shape-select'))$('shape-select').value=String(selectedObject);
 if(typeof syncObjectControls==='function')syncObjectControls();if(typeof syncBorderControls==='function')syncBorderControls();
 if($('multi-selection-count'))$('multi-selection-count').textContent=`${ps.length} selected`;
 if($('layer-copy'))$('layer-copy').disabled=!ps.length;
 if($('layer-outline-only'))$('layer-outline-only').disabled=!ps.length;
 if($('layer-delete'))$('layer-delete').disabled=!ps.length;
 if($('layer-hide'))$('layer-hide').disabled=!ps.length;
 if($('layer-duplicate'))$('layer-duplicate').disabled=!ps.length;
 window.FervorMVPEmbroidery?.sync?.();
}
function selectPart(kind,id,event=null){const key=partKey(kind,id),add=!!(event&&(event.shiftKey||event.metaKey||event.ctrlKey))||multiSelectionMode;
 if(event?.shiftKey&&event?.target?.closest('.layer-item')){
  const keys=[...document.querySelectorAll('.layer-list .layer-item')].map(x=>x.dataset.key);
  const a=keys.indexOf(rangeAnchor),b=keys.indexOf(key);if(a>=0&&b>=0){if(!event.metaKey&&!event.ctrlKey&&!multiSelectionMode)selectedParts.clear();for(let i=Math.min(a,b);i<=Math.max(a,b);i++)selectedParts.add(keys[i]);}
  else selectedParts.add(key);
 }else if(add){if(selectedParts.has(key))selectedParts.delete(key);else selectedParts.add(key);}
 else{selectedParts.clear();selectedParts.add(key);}
 rangeAnchor=key;selectedText=-1;focusedOrderPart=null;selectionSync();if(selectedText>=0){setTextFields(textLayers[selectedText]);refreshTextPicker();}refreshLayerList();render();}
function selectAllParts(){selectedParts=new Set([...jefLayers.map(x=>partKey('jef',x.id)),...textLayers.map((_,i)=>partKey('text',i)),...(mode==='image'?objects.map(x=>partKey('raster',x.id)):[])]);selectionSync();refreshLayerList();render();}
function clearPartSelection(){focusedOrderPart=null;selectedParts.clear();selectedJefLayerId=null;selectedObject=-1;selectionSync();refreshLayerList();render();}
function selectionBounds(){let ps=selectedPartRecords();if(!ps.length)return null;const bb=ps.map(p=>partBounds(p));return{minx:Math.min(...bb.map(x=>x.minx)),miny:Math.min(...bb.map(x=>x.miny)),maxx:Math.max(...bb.map(x=>x.maxx)),maxy:Math.max(...bb.map(x=>x.maxy))};}
function partBounds(p){if(p.kind==='text'){
 const t=p.L,b=textRaster(t),world=textTransform(t),w=b.mmW/2,h=b.mmH/2;
 return layerBounding([[[-w,-h],[w,-h],[w,h],[-w,h]].map(([x,y])=>world({x,y}))]);}
 if(p.kind==='jef')return layerWorldBounds(p.L);const o=p.L,s=getSettings(),w=s.width,h=w*maskCanvas.height/maskCanvas.width,sc=(o.scale||100)/100,sx=sc*(o.stretchX||1),sy=sc*(o.stretchY||1),midx=(o.cx/maskCanvas.width-.5)*w,midy=(o.cy/maskCanvas.height-.5)*h;
 let pts=[];for(let x of [o.bb[0],o.bb[2]+1])for(let y of [o.bb[1],o.bb[3]+1])pts.push(transformPoint({x:midx+((x/maskCanvas.width-.5)*w-midx)*sx+(o.dx||0),y:midy+((y/maskCanvas.height-.5)*h-midy)*sy+(o.dy||0)},w,h,s));return layerBounding([pts]);}
function snapshotLayerState(){return JSON.stringify({jefLayers,manual,settings:getSettings(),vectorHandoff,raster:objects.map(o=>({id:o.id,enabled:o.enabled,style:o.style,patterns:o.patterns,startPoint:o.startPoint||null,spacing:o.spacing,angle:o.angle,dx:o.dx,dy:o.dy,scale:o.scale,stretchX:o.stretchX,stretchY:o.stretchY,borderEnabled:o.borderEnabled,borderOnly:o.borderOnly,borderWidth:o.borderWidth,borderStep:o.borderStep,borderPatterns:o.borderPatterns,borderPosition:o.borderPosition,borderUnderlay:o.borderUnderlay,chatSatinStep:o.chatSatinStep??null,chatDirection:o.chatDirection??null,fvNodeRings:o.fvNodeRings||null,threadCode:o.threadCode??null,threadHex:o.threadHex||null})),selection:[...selectedParts],textLayers,selectedText,stitchOrderKeys,annotations});}
function restoreLayerState(str){let state=JSON.parse(str);jefLayers=Array.isArray(state)?state:state.jefLayers;if(!Array.isArray(state)){vectorHandoff=!!state.vectorHandoff;if(state.settings)setSettings(state.settings);if(Array.isArray(state.manual))manual=state.manual;}for(const item of (state.raster||[])){let o=objects.find(o=>o.id===item.id);if(o)Object.assign(o,item,{threadCode:item.threadCode??null,threadHex:item.threadHex||null});}restoreNotes(state.annotations);selectedParts=new Set(state.selection||[]);if(Array.isArray(state.textLayers)){textLayers=state.textLayers;selectedText=state.selectedText??-1;if(state.stitchOrderKeys)stitchOrderKeys=state.stitchOrderKeys;refreshTextPicker();if(selectedText>=0&&!selectedParts.size)selectedParts.add(partKey('text',selectedText));if(selectedText>=0)setTextFields(textLayers[selectedText]);}selectionSync();syncMode();queueRebuild();}
function partMoveCapture(start){return{kind:'group',startWorld:{...start},start:fromWorld(start.x,start.y,getSettings()),items:selectedPartRecords().map(p=>({kind:p.kind,id:p.id,dx:p.kind==='text'?p.L.x:p.L.dx||0,dy:p.kind==='text'?p.L.y:p.L.dy||0})),anchor:selectionBounds()};}
function partResizeCapture(start){let c=partMoveCapture(start);c.kind='group-resize';c.startWorld={...start};c.items=c.items.map(p=>{let obj=partObject(p.kind,p.id);let b=partBounds({kind:p.kind,L:obj});return {...p,frame:p.kind==='text'?letteringFrame(obj):null,width:obj.width,height:obj.height,scaleX:obj.scaleX||1,scaleY:obj.scaleY||1,scale:obj.scale||100,stretchX:obj.stretchX||1,stretchY:obj.stretchY||1,centerWorld:{x:(b.minx+b.maxx)/2,y:(b.miny+b.maxy)/2}};});return c;}
function clipboardFrame(){const s=getSettings();return {scale:nomuLayerScale(),angle:s.angle,x:s.offsetX,y:s.offsetY};}
function placeClipboardLayer(layer,src,dst){
 const ratio=src.scale/dst.scale;
 const scale=p=>({...p,x:p.x*ratio,y:p.y*ratio});
 const center=layer.center;
 const origin=transformPoint({x:(center.x+(layer.dx||0))*src.scale,y:(center.y+(layer.dy||0))*src.scale},0,0,{angle:src.angle,offsetX:src.x+4,offsetY:src.y+4});
 const local=fromWorld(origin.x,origin.y,{angle:dst.angle,offsetX:dst.x,offsetY:dst.y});
 if(ratio!==1){
  layer.paths=layer.paths.map(path=>Object.assign(path.map(scale),{role:path.role,forceJump:path.forceJump}));
  layer.center=scale(center);
  const shape=layer.fvSource;
  if(shape){
   shape.rings=shape.rings.map(r=>r.map(scale));
   if(shape.curves)shape.curves=fvMapCurves(shape.curves,scale);
   if(shape.oval){const o=shape.oval;o.center=scale(o.center);o.rx*=ratio;o.ry*=ratio;if(o.width!=null)o.width*=ratio;}
   if(shape.widthMm)shape.widthMm*=ratio;
   for(const key of ['startPoint','entry'])if(layer.fvRecipe?.[key])layer.fvRecipe[key]=scale(layer.fvRecipe[key]);
   shape.physical=true;layer.fvPhysicalScale=dst.scale;
  }
 }
 layer.dx=local.x/dst.scale-layer.center.x;layer.dy=local.y/dst.scale-layer.center.y;
 layer.rotation=(layer.rotation||0)+src.angle-dst.angle;
}
function partsClipboardHost(){
 let host=window;
 while(host!==host.parent){
  try { if(!host.parent.document) break; } catch { break; }
  host=host.parent;
 }
 return host;
}
function copySelectedParts(){const parts=selectedPartRecords();if(!parts.length){alertMessage('Select one or more parts first.',true);return false;}
 const settings=getSettings(),w=settings.width,h=w*maskCanvas.height/Math.max(1,maskCanvas.width);
 const rasterIds=new Set(parts.filter(p=>p.kind==='raster').map(p=>p.id));
 const rasterCopies=new Map();
 if(rasterIds.size)smartPaths(settings,w,h,(o,rings,paths,recipe)=>{
  if(!rasterIds.has(o.id))return;
  const b=layerBounding(rings);
  const layer={name:'Shape '+o.id,paths,center:{x:(b.minx+b.maxx)/2,y:(b.miny+b.maxy)/2},colorIndex:0,threadCode:o.threadCode??palette[0]??1,threadHex:o.threadHex||null,
   fvSource:{kind:'fill',physical:true,rings},fvRecipe:recipe,fvPhysicalScale:1};
  for(const key of Object.keys(o))if(key.startsWith('border'))layer[key]=o[key];
  rasterCopies.set(o.id,layer);
 },rasterIds);
 const entries=[];
 for(const p of parts){
  const layer=p.kind==='raster'?rasterCopies.get(p.id):p.L;if(!layer)continue;
  const copy=structuredClone(layer);
  if(p.kind!=='text')copy.threadCode??=palette[copy.colorIndex??0]??1;
  entries.push({kind:p.kind==='text'?'text':'jef',layer:copy});
 }
 if(!entries.length){alertMessage('The selected parts have no stitches to copy.',true);return false;}
 layerClipboard={entries,frame:clipboardFrame()};
 partsClipboardHost().fervorPartsClipboard=layerClipboard;
 $('layer-paste').disabled=false;alertMessage(`Copied ${entries.length} part(s). Open a design and paste with ⌘/Ctrl+V.`);return true;
}
function pasteCopiedParts(){
 const clip=partsClipboardHost().fervorPartsClipboard||layerClipboard;
 if(!clip?.entries?.length)return alertMessage('Copy a part first.',true);
 const dst=clipboardFrame();
 captureLayerUndo();const emblemCopies=new Map();let newIds=[];for(const item of clip.entries){let old=item.layer,cp;
 if(item.kind==='text'){cp=structuredClone(old);delete cp.noteAnchor;cp.x+=4;cp.y+=4;cp.hidden=false;textLayers.push(cp);newIds.push(partKey('text',textLayers.length-1));continue;}
 cp=structuredClone(old);cp.id=nextJefLayerId++;cp.name=old.name+' copy';
 placeClipboardLayer(cp,clip.frame,dst);
  if(cp.nomuEmblem){
   if(!emblemCopies.has(cp.nomuEmblem))emblemCopies.set(cp.nomuEmblem,createEditorId());
   cp.nomuEmblem=emblemCopies.get(cp.nomuEmblem);
  }
 cp.hidden=false;jefLayers.push(cp);newIds.push(partKey('jef',cp.id));
 }selectedParts=new Set(newIds);rangeAnchor=[...selectedParts][0];selectionSync();refreshTextPicker();if(selectedText>=0)setTextFields(textLayers[selectedText]);refreshLayerList();queueRebuild();alertMessage(`Pasted ${newIds.length} editable stitch part(s), offset 4 mm to make them visible.`);}
/* Outline of imported stitches. Rasterize their actual stitched thread coverage,
   trace its outer boundary and, optionally, generate satin zigzag around it. */
function stitchLayerContour(L){let pp=L.paths.filter(path=>path.length>1);if(!pp.length)return [];
 const bounds=layerBounding(pp),margin=1.2,spanX=bounds.maxx-bounds.minx,spanY=bounds.maxy-bounds.miny,cell=Math.max(.22,Math.max(spanX,spanY)/900),W=Math.max(3,Math.ceil((spanX+2*margin)/cell)),H=Math.max(3,Math.ceil((spanY+2*margin)/cell));
 if(W*H>1600000)throw new Error('Imported shape too large for precise outline conversion');
 let off=document.createElement('canvas');off.width=W;off.height=H;let c=off.getContext('2d',{willReadFrequently:true});c.strokeStyle='#000';c.lineWidth=Math.max(1.8,.70/cell);c.lineJoin='round';c.lineCap='round';
 const X=x=>(x-bounds.minx+margin)/cell,Y=y=>(y-bounds.miny+margin)/cell;
 for(const path of pp){c.beginPath();c.moveTo(X(path[0].x),Y(path[0].y));for(const p of path.slice(1))c.lineTo(X(p.x),Y(p.y));c.stroke();}
 const alpha=c.getImageData(0,0,W,H).data;const ink=(x,y)=>x>=0&&y>=0&&x<W&&y<H&&alpha[(y*W+x)*4+3]>80;
 const edges=new Map(),key=(x,y)=>`${x},${y}`;function add(x,y,a,b){const k=key(x,y),v=edges.get(k)||[];v.push([a,b]);edges.set(k,v);}
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){if(!ink(x,y))continue;if(!ink(x,y-1))add(x,y,x+1,y);if(!ink(x+1,y))add(x+1,y,x+1,y+1);if(!ink(x,y+1))add(x+1,y+1,x,y+1);if(!ink(x-1,y))add(x,y+1,x,y);}
 let contours=[];for(const k of [...edges.keys()]){while((edges.get(k)||[]).length){let [sx,sy]=k.split(',').map(Number),x=sx,y=sy,pts=[],n=0;
  do{pts.push({x:bounds.minx-margin+x*cell,y:bounds.miny-margin+y*cell});let choices=edges.get(key(x,y));if(!choices?.length)break;[x,y]=choices.pop();n++;}while((x!==sx||y!==sy)&&n<4*W*H);
  if(pts.length<6)continue;pts.push({...pts[0]});let simple=simplifyPath(pts,.20);if(simple.length<4)continue;
  let perimeter=0;for(let i=1;i<simple.length;i++)perimeter+=dist(simple[i-1],simple[i]);if(perimeter<2)continue;
  contours.push(simple);
 }}return contours.slice(0,500);
}
function satinFromContour(contour,width){const points=sampleClosedContour(contour,.44),output=[];if(points.length<4)return output;
 for(let i=0;i<points.length;i++){let a=points[(i+points.length-1)%points.length],b=points[i],c=points[(i+1)%points.length],vx=c.x-a.x,vy=c.y-a.y,l=Math.hypot(vx,vy)||1,nx=-vy/l,ny=vx/l;output.push({x:b.x+(i%2?1:-1)*nx*width/2,y:b.y+(i%2?1:-1)*ny*width/2});}
 output.push({...output[0]});return output;}
function applyOutlineToSelected(){const parts=selectedPartRecords();if(!parts.length)return alertMessage('Select at least one shape.',true);
 const method=$('layer-outline-method').value,width=Math.min(5,Math.max(.6,+$('layer-outline-width').value||1.2));captureLayerUndo();let changed=0,failed=0;
 for(const p of parts){if(p.kind==='text'){p.L.borderEnabled=p.L.borderOnly=method==='satin';
   if(p.L.borderEnabled)p.L.borderWidth=width;
   else p.L.style=method==='triple'?'triple':'outline';
   changed++;continue;}if(p.kind==='raster'){let o=p.L;o.enabled=true;o.borderEnabled=method==='satin';o.borderOnly=method==='satin';o.style=method==='triple'?'triple':'outline';if(method==='satin'){o.borderWidth=width;o.borderStep=.42;o.borderPosition='center';o.borderUnderlay=false;}changed++;continue;}
  if(method==='satin'){Object.assign(p.L,{borderEnabled:true,borderOnly:true,borderWidth:width});changed++;continue;}
  try{const contours=stitchLayerContour(p.L),paths=[];for(const boundary of contours){let linear=[boundary[0]];for(let i=1;i<boundary.length;i++)linear.push(...interpolated(boundary[i-1],boundary[i],2.5));paths.push(method==='triple'?reinforceRun(linear):linear);}
   if(paths.length){p.L.borderEnabled=false;delete p.L.fvSource;delete p.L.fvRecipe;delete p.L.authoredStitches;p.L.paths=paths;p.L.center=(()=>{let b=layerBounding(paths);return{x:(b.minx+b.maxx)/2,y:(b.miny+b.maxy)/2};})();changed++;}else failed++;
  }catch(e){failed++;}
 }selectionSync();if(selectedText>=0)setTextFields(textLayers[selectedText]);refreshLayerList();queueRebuild();alertMessage(`Outline Only applied to ${changed} part(s).${failed?' '+failed+' part(s) could not be traced.':''} JEF-derived outlines are approximations and require a stitch-out check.`,!!failed);}
function toggleSelectedVisibility(){let ps=selectedPartRecords();if(!ps.length)return;captureLayerUndo();const allHidden=ps.every(p=>p.kind!=='raster'?p.L.hidden:!p.L.enabled);for(const p of ps){if(p.kind!=='raster')p.L.hidden=!allHidden;else p.L.enabled=allHidden;}selectionSync();refreshLayerList();queueRebuild();}
function deleteSelectedParts(){let ps=selectedPartRecords();if(!ps.length)return;captureLayerUndo();let ids=new Set(ps.filter(x=>x.kind==='jef').map(x=>x.id));jefLayers=jefLayers.filter(x=>!ids.has(x.id));const removed=new Set(ps.filter(p=>p.kind==='text').map(p=>p.id));
 if(removed.size){
  const remap=new Map();textLayers=textLayers.filter((_,i)=>{if(removed.has(i))return false;remap.set(i,remap.size);return true;});
  stitchOrderKeys=stitchOrderKeys.flatMap(k=>!k.startsWith('text:')?[k]:remap.has(+k.slice(5))?['text:'+remap.get(+k.slice(5))]:[]);
  selectedText=-1;refreshTextPicker();
 }
 for(const p of ps)if(p.kind==='raster')p.L.enabled=false;clearPartSelection();queueRebuild();}
function duplicateSelectedParts(){if(copySelectedParts())pasteCopiedParts();}
function multiDragStart(wp,e,resizing=false){captureLayerUndo();dragLayer=resizing?partResizeCapture(wp):partMoveCapture(wp);canvas.setPointerCapture(e.pointerId);}

function selectedLayer(){if(selectedText>=0)return textLayers[selectedText];return selectedJefLayerId!==null?jefLayers.find(x=>x.id===selectedJefLayerId):mode==='image'?objects[selectedObject-1]:null;}
function selectedLayerMetrics(){if(selectedParts.size>1||selectedText>=0)return selectionBounds();let o=selectedLayer();if(!o)return null;if(selectedJefLayerId!==null)return layerWorldBounds(o);let s=getSettings(),w=s.width,h=w*maskCanvas.height/maskCanvas.width,sc=(o.scale||100)/100,sx=sc*(o.stretchX||1),sy=sc*(o.stretchY||1);let midx=(o.cx/maskCanvas.width-.5)*w,midy=(o.cy/maskCanvas.height-.5)*h;let bounds={minx:(o.bb[0]/maskCanvas.width-.5)*w,maxx:((o.bb[2]+1)/maskCanvas.width-.5)*w,miny:(o.bb[1]/maskCanvas.height-.5)*h,maxy:((o.bb[3]+1)/maskCanvas.height-.5)*h};let pp=[];for(const [x,y] of [[bounds.minx,bounds.miny],[bounds.minx,bounds.maxy],[bounds.maxx,bounds.miny],[bounds.maxx,bounds.maxy]])pp.push(transformPoint({x:midx+(x-midx)*sx+(o.dx||0),y:midy+(y-midy)*sy+(o.dy||0)},w,h,s));return layerBounding([pp]);}
// ⌘Z follows the most recent kind of edit: brush/erase pixels or layer changes.
let undoKinds=[],redoKinds=[];
function noteUndoKind(kind){window.FervorMVPEmbroidery?.sync?.();undoKinds.push(kind);if(undoKinds.length>60)undoKinds.shift();redoKinds=[];}
function captureLayerUndo(before=snapshotLayerState()){layerHistory.push(before);if(layerHistory.length>30)layerHistory.shift();futureLayerHistory=[];noteUndoKind('layer');}
function undoLayers(redo=false){let from=redo?futureLayerHistory:layerHistory,to=redo?layerHistory:futureLayerHistory;if(!from.length)return;to.push(snapshotLayerState());restoreLayerState(from.pop());}
// Selection is deliberately cleared when a project opens. It cannot be the
// parent of portable inverse patches; geometry and all other edits stay checked.
function portableLayerState(state){return {...state,selection:[],selectedText:-1};}
function portableLayerEdits(edits){return Array.isArray(edits)?edits.map(ops=>Array.isArray(ops)?ops.filter(op=>!['selection','selectedText'].includes(op?.path?.[0])):ops):edits;}
function selectJefLayer(id){focusedOrderPart=null;selectedParts=id===null?new Set():new Set([partKey('jef',id)]);selectedJefLayerId=jefLayers.find(o=>o.id===id)?id:null;selectedObject=-1;selectedText=-1;selectionSync();refreshLayerList();render();}
function refreshLayerList(){let root=$('layer-list');if(!root)return;root.replaceChildren();
 const list=[...jefLayers.map(L=>({kind:'jef',L,id:L.id,name:L.name,hidden:L.hidden,selected:selectedParts.has(partKey('jef',L.id))})),...(mode==='image'?objects.map((L,i)=>({kind:'raster',L,id:i+1,name:`Shape ${i+1}`,hidden:!L.enabled,selected:selectedParts.has(partKey('raster',i+1))})):[])];
 $('layer-count').textContent=`${list.length+textLayers.length} editable ${list.length+textLayers.length===1?'part':'parts'}`;if($('multi-selection-count'))$('multi-selection-count').textContent=`${selectedParts.size} selected`;
 for(const q of list){const {kind,L,id,name,hidden,selected}=q,item=document.createElement('div');item.className='layer-item'+(selected?' current':'');item.dataset.key=partKey(kind,id);
 const eye=document.createElement('button');eye.className='layer-eye';eye.type='button';eye.title=hidden?'Show layer':'Hide layer';eye.textContent=hidden?'○':'●';eye.onclick=()=>{captureLayerUndo();if(kind==='jef')L.hidden=!L.hidden;else L.enabled=!L.enabled;refreshLayerList();queueRebuild();};
 const label=document.createElement('button');label.className='layer-label';label.type='button';label.textContent=name;label.onclick=e=>selectPart(kind,id,e);
 const count=document.createElement('small');count.textContent=kind==='jef'?`${L.paths.reduce((a,p)=>a+p.length-1,0).toLocaleString()} sts`:(hidden?'Hidden':'Shape');item.append(eye,label,count);root.append(item);
 }
 for(const [i,t] of textLayers.entries()){
  const item=document.createElement('div');item.dataset.key=partKey('text',i);item.className='layer-item'+(selectedParts.has(item.dataset.key)?' current':'');
  const button=document.createElement('button');button.type='button';button.className='layer-label';
  button.textContent=t.content.replace(/\n/g,' / ')||'Empty lettering';
  button.addEventListener('click',e=>selectPart('text',i,e));button.ondblclick=()=>{selectText(i);switchTab('text');$('text-content').focus();};
  const eye=document.createElement('button');eye.className='layer-eye';eye.title=t.hidden?'Show':'Hide';eye.textContent=t.hidden?'○':'●';eye.onclick=()=>{captureLayerUndo();t.hidden=!t.hidden;refreshLayerList();queueRebuild();};
  const label=document.createElement('small');label.textContent='Lettering';
  item.append(eye,button,label);root.append(item);
 }
 selectionSync();fvSyncSewTray();if(typeof syncPartReview==='function')syncPartReview();const L=selectedLayer(),active=selectedParts.size>0,stitchSelected=active&&selectedParts.size===1&&selectedJefLayerId!==null;
 for(const id of ['layer-x','layer-y','layer-w','layer-h','layer-rotation','layer-hide','layer-delete','layer-duplicate','layer-split-runs','layer-split-box','layer-rename'])$(id).disabled=!active||(!stitchSelected&&(['layer-split-runs','layer-split-box','layer-rename'].includes(id)||(id==='layer-rotation'&&selectedText<0)));
 $('layer-current').textContent=selectedParts.size>1?`${selectedParts.size} selected parts`:(active?(selectedText>=0?L.content:stitchSelected?L.name:`Shape ${selectedObject}`):'Select a part in the list or canvas');
 if(!active)return;
 if(selectedParts.size>1){for(const id of ['layer-x','layer-y','layer-w','layer-h','layer-rotation','layer-rename','layer-split-runs','layer-split-box'])$(id).disabled=true; $('layer-hint').textContent='Drag to move, resize with the corner handles, or rotate with the circular handle. Copy, paste, delete, and outline affect all selected parts.';return;}
 const b=selectedLayerMetrics(),w=Math.max(.1,b.maxx-b.minx),h=Math.max(.1,b.maxy-b.miny);
 $('layer-x').value=(selectedText>=0?L.x:L.dx||0).toFixed(1);$('layer-y').value=(selectedText>=0?L.y:L.dy||0).toFixed(1);$('layer-w').value=w.toFixed(1);$('layer-h').value=h.toFixed(1);$('layer-rotation').value=stitchSelected||selectedText>=0?L.rotation||0:0;
 $('layer-hide').textContent=(stitchSelected||selectedText>=0?L.hidden:!L.enabled)?'Show':'Hide';$('layer-hint').textContent=selectedText>=0?'Double-click the lettering to edit its text or font.':stitchSelected?(L.authoredStitches?'Scanned outline. Editing nodes or stitch settings replaces the imported needle path.':L.fvSource?'Vector object: stitches are recalculated from its shape when you resize it or change how it sews.':'Imported stitches: resizing stretches the existing needle points (no source shape to recalculate from). Keep size changes small.'):'Position offsets are relative to the original silhouette; W/H are final displayed dimensions.';
}

function hitRasterWorld(wp){
 let s=getSettings(),p=fromWorld(wp.x,wp.y,s),w=s.width,h=w*maskCanvas.height/Math.max(1,maskCanvas.width);
 const order=[...objects];order.sort((a,b)=>a.id===selectedObject?-1:b.id===selectedObject?1:0);
 for(const o of order){if(!o.enabled)continue;let cx=(o.cx/maskCanvas.width-.5)*w,cy=(o.cy/maskCanvas.height-.5)*h,sc=(o.scale||100)/100;
 let x=cx+(p.x-cx-(o.dx||0))/(sc*(o.stretchX||1)),y=cy+(p.y-cy-(o.dy||0))/(sc*(o.stretchY||1));
 let ix=Math.floor((x/w+.5)*maskCanvas.width),iy=Math.floor((y/h+.5)*maskCanvas.height);
 if(objectAt(ix,iy)===o.id)return o.id;}
 return -1;
}
function layerDragStart(wp){if(selectedJefLayerId!==null)return {kind:'jef',id:selectedJefLayerId,start:fromWorld(wp.x,wp.y,getSettings()),dx:selectedLayer().dx||0,dy:selectedLayer().dy||0};return {kind:'shape',id:selectedObject,start:fromWorld(wp.x,wp.y,getSettings()),dx:selectedLayer().dx||0,dy:selectedLayer().dy||0,scale:selectedLayer().scale||100};}
function hitLayer(wp){let result=null,threshold=Math.max(1.45,8/Math.max(display.scale,0.1));
 for(let i=jefLayers.length-1;i>=0;i--){let L=jefLayers[i];if(L.hidden)continue;const b=layerWorldBounds(L);if(wp.x<b.minx-threshold||wp.x>b.maxx+threshold||wp.y<b.miny-threshold||wp.y>b.maxy+threshold)continue;
  let min=Infinity;for(let path of L.paths){for(let j=1;j<path.length;j++){let a=layerPointWorld(path[j-1],L),c=layerPointWorld(path[j],L),vx=c.x-a.x,vy=c.y-a.y,q=Math.max(0,Math.min(1,((wp.x-a.x)*vx+(wp.y-a.y)*vy)/Math.max(1e-9,vx*vx+vy*vy)));let d=Math.hypot(wp.x-a.x-q*vx,wp.y-a.y-q*vy);if(d<min)min=d;}}
  if(min<threshold&&(result===null||min<result.dist))result={id:L.id,dist:min};
 }
 return result?.id??null;
}
function startImportedDrag(wp,e){if(tool!=='select')return false;
 if(globalMove){dragLayer={kind:'all',start:wp,x:+UI.offsetX.value,y:+UI.offsetY.value};canvas.setPointerCapture(e.pointerId);return true;}
 const selected=selectedJefLayerId!==null?selectedLayer():null,b=selectedLayerMetrics();
 if(selectedParts.size>1&&b){let sz=Math.max(1,9/display.scale);if(Math.hypot(wp.x-b.maxx,wp.y-b.maxy)<sz*2.2){multiDragStart(wp,e,true);return true;}}
 if(b){let sz=Math.max(1,9/display.scale);if(Math.hypot(wp.x-b.maxx,wp.y-b.maxy)<sz*1.8){captureLayerUndo();dragLayer={...layerDragStart(wp),kind:'jef-resize',w:b.maxx-b.minx,h:b.maxy-b.miny,sx:selected.scaleX,sy:selected.scaleY};canvas.setPointerCapture(e.pointerId);return true;}}
 const id=hitLayer(wp);if(id===null)return false;
 if(e.shiftKey||e.metaKey||e.ctrlKey||multiSelectionMode){selectPart('jef',id,e);return true;}
 if(selectedParts.size>1&&selectedParts.has(partKey('jef',id))){multiDragStart(wp,e,false);return true;}
 selectPart('jef',id);captureLayerUndo();dragLayer=layerDragStart(wp);canvas.setPointerCapture(e.pointerId);return true;
}
function updateLayerDrag(wp){const d=dragLayer;if(!d)return;
 if(d.kind==='all'){UI.offsetX.value=(d.x+wp.x-d.start.x).toFixed(1);UI.offsetY.value=(d.y+wp.y-d.start.y).toFixed(1);rebuild();return;}
 if(d.kind==='group'||d.kind==='group-resize'){
  const p=fromWorld(wp.x,wp.y,getSettings()),dx=p.x-d.start.x,dy=p.y-d.start.y;
  if(d.kind==='group')for(const item of d.items){let obj=partObject(item.kind,item.id);if(item.kind==='text'&&obj){obj.x=item.dx+wp.x-d.startWorld.x;obj.y=item.dy+wp.y-d.startWorld.y;continue;}if(obj){obj.dx=+(item.dx+dx).toFixed(2);obj.dy=+(item.dy+dy).toFixed(2);}}
  else{let width=Math.max(1,d.anchor.maxx-d.anchor.minx),height=Math.max(1,d.anchor.maxy-d.anchor.miny),local0=fromWorld(d.anchor.minx,d.anchor.miny,getSettings()),local1=fromWorld(d.anchor.maxx,d.anchor.maxy,getSettings());
   let fx=Math.max(.2,Math.min(5,1+(wp.x-d.startWorld.x)/(width))),fy=Math.max(.2,Math.min(5,1+(wp.y-d.startWorld.y)/(height)));
   for(const item of d.items){let obj=partObject(item.kind,item.id);if(!obj)continue;
    if(item.kind==='text'){
     obj.x=d.anchor.minx+(item.centerWorld.x-d.anchor.minx)*fx;obj.y=d.anchor.miny+(item.centerWorld.y-d.anchor.miny)*fy;
     resizeLettering(obj,item.frame,fx,fy);continue;
    }
    let center=fromWorld(item.centerWorld.x,item.centerWorld.y,getSettings());let x=local0.x+(center.x-local0.x)*fx,y=local0.y+(center.y-local0.y)*fy;
    obj.dx=+(item.dx+x-center.x).toFixed(2);obj.dy=+(item.dy+y-center.y).toFixed(2);
    if(item.kind==='jef'){obj.scaleX=item.scaleX*fx;obj.scaleY=item.scaleY*fy;}else {obj.stretchX=(item.stretchX||1)*fx;obj.stretchY=(item.stretchY||1)*fy;}
   }
  }queueRebuild();refreshLayerList();return;
 }
 const L=d.kind.startsWith('jef')?jefLayers.find(x=>x.id===d.id):objects[d.id-1];if(!L)return;
 let p=fromWorld(wp.x,wp.y,getSettings()),dx=p.x-d.start.x,dy=p.y-d.start.y;
 if(d.kind==='jef-resize'){const k=mode==='jef'?getSettings().width/Math.max(.01,originalBounds.width):1;L.scaleX=Math.max(.15,Math.min(4,d.sx*(1+dx*k/Math.max(.5,d.w))));L.scaleY=Math.max(.15,Math.min(4,d.sy*(1+dy*k/Math.max(.5,d.h))));}
 else {L.dx=+(d.dx+dx).toFixed(2);L.dy=+(d.dy+dy).toFixed(2);}
 queueRebuild();refreshLayerList();
}
function deleteSelectedLayer(){let L=selectedLayer();if(!L)return;if(selectedJefLayerId!==null){captureLayerUndo();jefLayers=jefLayers.filter(x=>x.id!==L.id);selectedJefLayerId=jefLayers[0]?.id??null;}else{L.enabled=false;selectedObject=-1;}refreshLayerList();queueRebuild();}
function duplicateJefLayer(){let L=selectedLayer();if(selectedJefLayerId===null||!L)return;captureLayerUndo();const cp=structuredClone(L);cp.id=nextJefLayerId++;cp.name=L.name+' copy';cp.dx=(L.dx||0)+5;cp.dy=(L.dy||0)+5;let i=jefLayers.indexOf(L);jefLayers.splice(i+1,0,cp);selectJefLayer(cp.id);queueRebuild();}
function splitRuns(){let L=selectedLayer();if(selectedJefLayerId===null||!L||L.paths.length<2)return alertMessage('This layer contains one continuous run. Use Box split to isolate a smaller section.',true);captureLayerUndo();const idx=jefLayers.indexOf(L),ls=L.paths.map((p,i)=>makeJefLayer([p],L.colorIndex,L.name+' / run '+(i+1)));for(let N of ls){N.threadCode=L.threadCode;N.dx=L.dx;N.dy=L.dy;N.scaleX=L.scaleX;N.scaleY=L.scaleY;N.rotation=L.rotation;}jefLayers.splice(idx,1,...ls);selectJefLayer(ls[0].id);queueRebuild();}
function finishBoxSplit(){let rect=splitBox;splitBox=null;setTool('select');if(!rect)return;let L=selectedLayer();if(selectedJefLayerId===null||!L)return;
 const a=fromWorld(rect.start.x,rect.start.y,getSettings()),b=fromWorld(rect.end.x,rect.end.y,getSettings());const k=mode==='jef'?getSettings().width/Math.max(.01,originalBounds.width):1;
 const r={minx:Math.min(a.x,b.x)/k,maxx:Math.max(a.x,b.x)/k,miny:Math.min(a.y,b.y)/k,maxy:Math.max(a.y,b.y)/k};
 if(r.maxx-r.minx<.3||r.maxy-r.miny<.3)return alertMessage('Drag a larger box across the stitches to separate.',true);
 const inside=[],outside=[];let cut=0;
 for(const path of L.paths){let prev=null,current=[],cat=null;
  for(let i=1;i<path.length;i++){
   let p0=layerBasePt(path[i-1],L),p1=layerBasePt(path[i],L),mid={x:(p0.x+p1.x)/2,y:(p0.y+p1.y)/2},on=mid.x>=r.minx&&mid.x<=r.maxx&&mid.y>=r.miny&&mid.y<=r.maxy;
   if(cat!==on){if(current.length>1)(cat?inside:outside).push(current);current=[p0];cat=on;}else if(!current.length){current=[p0];}current.push(p1);if(on)cut++;
  }
  if(current.length>1)(cat?inside:outside).push(current);
 }
 if(!inside.length||!outside.length)return alertMessage('The box did not isolate a separate stitched section. Drag across only part of the selected layer.',true);
 captureLayerUndo();let at=jefLayers.indexOf(L),aL=makeJefLayer(outside,L.colorIndex,L.name+' / remainder'),bL=makeJefLayer(inside,L.colorIndex,L.name+' / cutout');aL.threadCode=L.threadCode;bL.threadCode=L.threadCode;jefLayers.splice(at,1,aL,bL);selectJefLayer(bL.id);queueRebuild();alertMessage(`Separated ${cut} stitch segments. Both parts can be moved or deleted independently. Inspect the new boundary for overlaps or gaps before sewing.`);
}

// Six resize nodes: four diagonal corners plus upper/lower height handles.
// Resize uses the current layer geometry and is independent from canvas zoom.
let resizer=null;
{{FV:file:studio/stitch/stitch-sizing.js}}
function resizeHandles(bounds){const b=bounds,cx=(b.minx+b.maxx)/2;return [
 {id:'nw',x:b.minx,y:b.miny},{id:'n',x:cx,y:b.miny},{id:'ne',x:b.maxx,y:b.miny},
 {id:'w',x:b.minx,y:(b.miny+b.maxy)/2},{id:'e',x:b.maxx,y:(b.miny+b.maxy)/2},
 {id:'sw',x:b.minx,y:b.maxy},{id:'s',x:cx,y:b.maxy},{id:'se',x:b.maxx,y:b.maxy}
];}
function rotationHandle(b){
 const parts=selectedPartRecords();
 if(tool!=='select'||!parts.length||parts.some(p=>p.kind==='raster'))return null;
 const rect=canvas.getBoundingClientRect(),px=canvas.width/Math.max(1,rect.width),gap=30*px/Math.max(.01,display.scale);
 const cx=(b.minx+b.maxx)/2,top=display.cy+b.miny*display.scale;
 const bottom=display.cy+b.maxy*display.scale,left=display.cx+b.minx*display.scale,right=display.cx+b.maxx*display.scale;
 if(top>=42*px)return {id:'rotate',x:cx,y:b.miny-gap,anchor:{x:cx,y:b.miny}};
 if(bottom<=canvas.height-42*px)return {id:'rotate',x:cx,y:b.maxy+gap,anchor:{x:cx,y:b.maxy}};
 const cy=(b.miny+b.maxy)/2;
 if(right<=canvas.width-42*px)return {id:'rotate',x:b.maxx+gap,y:cy,anchor:{x:b.maxx,y:cy}};
 if(left>=42*px)return {id:'rotate',x:b.minx-gap,y:cy,anchor:{x:b.minx,y:cy}};
 return {id:'rotate',x:cx,y:b.miny-gap,anchor:{x:cx,y:b.miny}};
}
function rotateAround(p,center,angle){
 const a=angle*Math.PI/180,dx=p.x-center.x,dy=p.y-center.y;
 return {x:center.x+dx*Math.cos(a)-dy*Math.sin(a),y:center.y+dx*Math.sin(a)+dy*Math.cos(a)};
}
function rotationDelta(start,current,snap=false){
 const d=Math.atan2(Math.sin(current-start),Math.cos(current-start))*180/Math.PI;
 return snap?Math.round(d/15)*15:d;
}
const wrapRotation=angle=>((angle+180)%360+360)%360-180;
function startRotation(e,wp,bb){
 const center={x:(bb.minx+bb.maxx)/2,y:(bb.miny+bb.maxy)/2};
 const items=selectedPartRecords().map(p=>{
  const L=p.L,origin=p.kind==='text'?{x:L.x,y:L.y}:layerPointWorld(L.center||{x:0,y:0},L);
  return {kind:p.kind,id:p.id,origin,rotation:L.rotation||0,center:L.center||{x:0,y:0}};
 });
 resizer={handle:'rotate',center,items,before:snapshotLayerState(),start:Math.atan2(wp.y-center.y,wp.x-center.x),angle:0,changed:false};
 canvas.setPointerCapture(e.pointerId);canvas.style.cursor='grabbing';e.preventDefault();return true;
}
function moveRotation(wp,e){
 const d=resizer,s=getSettings(),factor=mode==='jef'?nomuLayerScale():1;
 const angle=rotationDelta(d.start,Math.atan2(wp.y-d.center.y,wp.x-d.center.x),e.shiftKey);
 if(Math.abs(angle-d.angle)<.0001)return true;d.angle=angle;d.changed=true;
 for(const item of d.items){
  const L=partObject(item.kind,item.id);if(!L)continue;
  const origin=rotateAround(item.origin,d.center,angle);
  L.rotation=wrapRotation(item.rotation+angle);
  if(item.kind==='text'){L.x=origin.x;L.y=origin.y;}
  else{const local=fromWorld(origin.x,origin.y,s);L.dx=local.x/factor-item.center.x;L.dy=local.y/factor-item.center.y;}
 }
 queueRebuild();render();return true;
}
function hitResizeHandle(wp){if(!selectedParts.size||tool!=='select')return null;const b=selectedLayerMetrics();if(!b)return null;let dmax=Math.max(.6,11/Math.max(display.scale,.01));const rotate=rotationHandle(b);if(rotate&&Math.hypot(wp.x-rotate.x,wp.y-rotate.y)<Math.max(dmax,10*canvas.width/Math.max(1,canvas.getBoundingClientRect().width)/display.scale))return {h:rotate,b};for(const h of resizeHandles(b))if(Math.hypot(wp.x-h.x,wp.y-h.y)<dmax)return {h,b};return null;}
function startResize(e,wp){const hit=hitResizeHandle(wp);if(!hit)return false;if(hit.h.id==='rotate')return e.button===0&&startRotation(e,wp,hit.b);
 captureLayerUndo();const bb=hit.b,center={x:(bb.minx+bb.maxx)/2,y:(bb.miny+bb.maxy)/2};
 const items=selectedPartRecords().map(p=>{const bb=partBounds(p),obj=p.L;return {kind:p.kind,id:p.id,dx:obj.dx||0,dy:obj.dy||0,scaleX:obj.scaleX||1,scaleY:obj.scaleY||1,scale:obj.scale||100,stretchX:obj.stretchX||1,stretchY:obj.stretchY||1,height:obj.height,width:obj.width,frame:p.kind==='text'?letteringFrame(obj):null,centerWorld:{x:(bb.minx+bb.maxx)/2,y:(bb.miny+bb.maxy)/2}};});
 resizer={handle:hit.h.id,center,width:Math.max(1,bb.maxx-bb.minx),height:Math.max(1,bb.maxy-bb.miny),items};canvas.setPointerCapture(e.pointerId);canvas.style.cursor=resizeCursor(hit.h.id);return true;}
function moveResize(wp,e){const d=resizer;if(!d)return false;const h=d.handle;if(h==='rotate')return moveRotation(wp,e);
 let fx=1,fy=1;
 if(h.includes('w')||h.includes('e'))fx=Math.max(.08,Math.min(8,Math.abs(wp.x-d.center.x)/(d.width/2)));
 if(h.includes('n')||h.includes('s'))fy=Math.max(.08,Math.min(8,Math.abs(wp.y-d.center.y)/(d.height/2)));
 fx=Math.min(fx,Math.max(1,1000/d.width));fy=Math.min(fy,Math.max(1,1000/d.height));
 if(e.shiftKey&&(h.length===2)){const k=Math.min(fx,fy);fx=k;fy=k;}
 const s=getSettings();
 for(const item of d.items){const L=partObject(item.kind,item.id);if(!L)continue;
  const desiredWorld={x:d.center.x+(item.centerWorld.x-d.center.x)*fx,y:d.center.y+(item.centerWorld.y-d.center.y)*fy};
  if(item.kind==='text'){L.x=desiredWorld.x;L.y=desiredWorld.y;resizeLettering(L,item.frame,fx,fy);continue;}
  const a=fromWorld(item.centerWorld.x,item.centerWorld.y,s),b=fromWorld(desiredWorld.x,desiredWorld.y,s);
  L.dx=+(item.dx+b.x-a.x).toFixed(3);L.dy=+(item.dy+b.y-a.y).toFixed(3);
  if(item.kind==='jef'){L.scaleX=Math.max(.05,Math.min(20,item.scaleX*fx));L.scaleY=Math.max(.05,Math.min(20,item.scaleY*fy));}
  else{L.stretchX=Math.max(.05,Math.min(20,item.stretchX*fx));L.stretchY=Math.max(.05,Math.min(20,item.stretchY*fy));}
 }
 queueRebuild();render();return true;
}
function cancelRotation(){if(resizer?.handle!=='rotate')return;const before=resizer.before;resizer=null;canvas.style.cursor='default';restoreLayerState(before);}
function endResize(){if(!resizer)return false;if(resizer.handle==='rotate'&&resizer.changed)captureLayerUndo(resizer.before);resizer=null;canvas.style.cursor='default';if(selectedText>=0)setTextFields(textLayers[selectedText]);refreshLayerList();queueRebuild();return true;}