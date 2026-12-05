/* v1.9 / Shape and symbol creation. Objects become editable stitched layers,
   not raster-only decorations. Shapes are approximations: test stitch-out. */
function createPolyVertexSet(kind){
 const ring=(n,turn=-Math.PI/2)=>Array.from({length:n},(_,i)=>{let a=turn+i*Math.PI*2/n;return {x:.5*Math.cos(a),y:.5*Math.sin(a)};});
 if(kind==='rectangle')return [{x:-.5,y:-.5},{x:.5,y:-.5},{x:.5,y:.5},{x:-.5,y:.5}];
 if(kind==='circle')return ring(72);
 if(kind==='triangle')return ring(3);
 if(kind==='diamond')return ring(4,-Math.PI/2);
 if(kind==='hexagon')return ring(6);
 if(kind==='star'||kind==='spark'){let vertices=kind==='spark'?4:5,inner=kind==='spark'?.13:.22;return Array.from({length:vertices*2},(_,i)=>{let a=-Math.PI/2+i*Math.PI/vertices,r=i%2?inner:.5;return{x:r*Math.cos(a),y:r*Math.sin(a)};});}
 if(kind==='heart')return Array.from({length:80},(_,i)=>{const a=i*Math.PI*2/80;return{x:(16*Math.sin(a)**3)/36,y:-(13*Math.cos(a)-5*Math.cos(2*a)-2*Math.cos(3*a)-Math.cos(4*a))/36};});
 if(kind==='arrow')return [{x:-.5,y:-.16},{x:.16,y:-.16},{x:.16,y:-.36},{x:.5,y:0},{x:.16,y:.36},{x:.16,y:.16},{x:-.5,y:.16}];
 if(kind==='cross')return [{x:-.17,y:-.5},{x:.17,y:-.5},{x:.17,y:-.17},{x:.5,y:-.17},{x:.5,y:.17},{x:.17,y:.17},{x:.17,y:.5},{x:-.17,y:.5},{x:-.17,y:.17},{x:-.5,y:.17},{x:-.5,y:-.17},{x:-.17,y:-.17}];
 if(kind==='lightning')return [{x:.02,y:-.5},{x:-.30,y:.06},{x:.02,y:.06},{x:-.08,y:.5},{x:.36,y:-.12},{x:.09,y:-.12},{x:.24,y:-.5}];
 return null;
}
function fvFrameRings(outer,band,kind){
 const b=fvBounds(outer),w=b.maxx-b.minx,h=b.maxy-b.miny,cx=(b.maxx+b.minx)/2,cy=(b.maxy+b.miny)/2;
 const d=Math.min(Math.max(.001,band),Math.min(w,h)*.46);
 const inner=outer.map(p=>({x:cx+(p.x-cx)*(1-2*d/w),y:cy+(p.y-cy)*(1-2*d/h)})).reverse();
 return [outer,inner];
}
function createStitchedShape(kind,ww=null,hh=null,outline=null,options={}){
 const isFrame=kind.endsWith('-frame'),shape=isFrame?(kind==='rectangle-frame'?'rectangle':'circle'):kind;
 const raw=createPolyVertexSet(shape);if(!raw&&kind!=='line'){alertMessage('Shape not supported.',true);return false;}
 const w=Math.min(150,Math.max(3,Number(ww??$('create-width').value)||20));
 const h=Math.min(150,Math.max(3,Number(hh??$('create-height').value)||20));
 const borderOnly=outline===null?$('create-outline-only').checked:outline;
 // Imported stitch coordinates use the same coordinate system as the current design.
 // In image mode world millimeters are direct. JEF mode stores native import coordinates.
 const factor=mode==='jef'?originalBounds.width/Math.max(.1,getSettings().width):1;
 const line=kind==='line';
 const poly=line?[{x:-w*factor/2,y:-h*factor/2},{x:w*factor/2,y:h*factor/2}]:raw.map(p=>({x:p.x*w*factor,y:p.y*h*factor}));
 if(!line)poly.push({...poly[0]});
 const source={kind:line?'line':'fill',rings:[poly],physical:true};
 const type=borderOnly?'outline':line?(['satin','raised-satin','outline','triple'].includes(options.type)?options.type:'outline'):Object.hasOwn(stitchPatterns.types,options.type)?options.type:'fill';
 const family=stitchPatterns.family(type),pattern=Object.hasOwn(stitchPatterns.choices[family]||{},options.pattern)?options.pattern:stitchPatterns.defaultPattern(family);
 const spacing=Math.max(.25,Math.min(1.2,options.spacing||.38));
 const recipe={type,outline:!line&&!borderOnly&&!options.border&&type==='fill',spacing,satinSpacing:spacing,stitch:3.2,run:1.7,pull:isFrame?0:.15,underlay:'auto',patterns:{[family]:pattern,[family+'Size']:stitchPatterns.sizeFor(family,options.repeat,pattern)},angle:Math.max(0,Math.min(179,options.angle||0)),...(options.angle?{direction:'angle',auto:'rows'}:{})};
 if(isFrame){source.frame={kind:shape};recipe.frameWidth=Math.max(.8,Math.min(40,options.band||3));source.rings=fvFrameRings(poly,recipe.frameWidth*factor,shape);}
 const L=makeJefLayer(source.rings,0,kind.charAt(0).toUpperCase()+kind.slice(1));
 if(options.border)Object.assign(L,{borderEnabled:true,borderWidth:Math.max(.6,Math.min(6,options.borderWidth||1.2,isFrame?recipe.frameWidth/2:6)),borderStep:.36,borderPosition:isFrame?'inside':'center',borderUnderlay:true});
 L.threadCode=palette[0]??1;L.fvSource=source;L.fvRecipe=recipe;
 if(!fvRegenerateLayer(L))return false;
 captureLayerUndo();
 jefLayers.push(L);selectedParts=new Set([partKey('jef',L.id)]);
 selectionSync();refreshLayerList();queueRebuild();
 alertMessage(`Added ${kind}. Select it on the canvas or open Layers to move, resize, rotate, hide, or delete it. Stitch layout is experimental; test on scrap.`);
 return true;
}
let createPendingActions=[];
function createAnalyzeInstruction(input){
 const actions=[],unhandled=[];let remaining=input.trim();
 function take(regex,func){remaining=remaining.replace(regex,(all,...groups)=>{func(...groups);return ' ';});}
 take(/(?:set\s+)?(?:design\s+)?width\s*(?:to|=|:)?\s*(\d{2,3}(?:\.\d+)?)\s*(?:mm|millimeters)?/gi,n=>actions.push({type:'width',value:+n,label:`Set design width to ${n} mm`}));
 take(/(?:rotate\s+(?:design\s+)?(?:by\s+)?)([-+]?\d{1,3})(?:\s*°|\s*degrees)?/gi,n=>actions.push({type:'rotate',value:+n,label:`Rotate entire design by ${n}°`}));
 take(/(?:denser\s+fill|increase\s+(?:fill\s+)?density|tighten\s+fill)/gi,()=>actions.push({type:'density',value:-.10,label:'Reduce fill spacing by 0.10 mm'}));
 take(/(?:lighter\s+fill|reduce\s+(?:fill\s+)?density|less\s+dense)/gi,()=>actions.push({type:'density',value:.10,label:'Increase fill spacing by 0.10 mm'}));
 take(/(?:fill\s+spacing\s*(?:to|=|:)?\s*)(0?\.\d+|1(?:\.\d+)?)\s*(?:mm)?/gi,n=>actions.push({type:'spacing',value:+n,label:`Set fill spacing to ${n} mm`}));
 take(/(?:use\s+)?(?:tatami\s+fill|fill\s+only)/gi,()=>actions.push({type:'style',value:'fill',label:'Use tatami fill'}));
 take(/(?:use\s+)?(?:running\s+outline\s+only|outline\s+only)/gi,()=>actions.push({type:'style',value:'outline',label:'Use running outline for artwork'}));
 take(/(?:hide|remove|turn\s+off)\s+(?:the\s+)?(?:stitch\s+)?order\s+numbers/gi,()=>actions.push({type:'numbers',value:false,label:'Hide order numbers'}));
 take(/(?:show|turn\s+on)\s+(?:the\s+)?(?:stitch\s+)?order\s+numbers/gi,()=>actions.push({type:'numbers',value:true,label:'Show order numbers'}));
 take(/(?:hide|turn\s+off)\s+(?:the\s+)?hoop\s+outline/gi,()=>actions.push({type:'hoop',value:false,label:'Hide hoop outline'}));
 take(/(?:show|turn\s+on)\s+(?:the\s+)?hoop\s+outline/gi,()=>actions.push({type:'hoop',value:true,label:'Show hoop outline'}));
 take(/(?:add|insert|draw|create)\s+(?:a\s+|an\s+)?(rectangle|circle|triangle|diamond|hexagon|line|star|heart|arrow|cross|spark|lightning)/gi,kind=>actions.push({type:'shape',value:kind.toLowerCase(),label:`Insert ${kind.toLowerCase()}`}));
 take(/(?:add\s+)?(?:text|lettering)\s*[:=]?\s*[“"']([^“"']{1,40})[”"']/gi,word=>actions.push({type:'text',value:word.trim(),label:`Add stitched lettering: ${word.trim()}`}));
 const leftovers=remaining.replace(/\b(and|then|please|the|a|an|to|make|set|use|also|with)\b/gi,'').replace(/[.,;!\s]+/g,' ').trim();
 if(leftovers)unhandled.push(`Not understood: ${leftovers.slice(0,160)}`);
 return {actions,unhandled};
}
function createPreviewInstruction(){
 const input=$('create-prompt').value;const result=createAnalyzeInstruction(input);createPendingActions=result.actions;
 const panel=$('create-prompt-result');panel.replaceChildren();panel.hidden=false;
 const head=document.createElement('strong');head.textContent=result.actions.length?`${result.actions.length} change(s) ready for review`:'No supported changes found';panel.append(head);
 if(result.actions.length){const ul=document.createElement('ul');for(const a of result.actions){const li=document.createElement('li');li.textContent=a.label;ul.append(li);}panel.append(ul);}
 if(result.unhandled.length){const p=document.createElement('p');p.className='unsupported';p.textContent=result.unhandled.join(' • ');panel.append(p);}
 $('create-apply').hidden=!result.actions.length;
}
function createApplyInstruction(){
 if(!createPendingActions.length)return;
 let changed=false,unknown=[];
 for(const a of createPendingActions){switch(a.type){
  case 'width':if(vectorHandoff&&editableVectorLayers().length){changed=resizeVectorDesign(a.value)||changed;break;}UI.width.value=Math.max(20,Math.min(+UI.width.max,a.value));UI.sizeNumber.value=UI.width.value;changed=true;break;
  case 'rotate':UI.angle.value=Math.max(-180,Math.min(180,+UI.angle.value+a.value));changed=true;break;
  case 'density':UI.spacing.value=Math.max(.35,Math.min(1.4,+UI.spacing.value+a.value));changed=true;break;
  case 'spacing':UI.spacing.value=Math.max(.35,Math.min(1.4,a.value));changed=true;break;
  case 'style':UI.style.value=a.value;changed=true;break;
  case 'numbers':UI.showSequence.checked=a.value;renderOrderList();render();break;
  case 'hoop':UI.showHoop.checked=a.value;render();break;
  case 'shape':if(createStitchedShape(a.value))changed=true;break;
  case 'text':$('text-content').value=a.value;addText();changed=true;break;
  default:unknown.push(a.label);
 }}
 updateNumbers();if(changed)queueRebuild();
 createPendingActions=[];$('create-apply').hidden=true;
 const panel=$('create-prompt-result');panel.textContent='Applied supported changes to the editable stitch plan. Save your project and review the preview before exporting.';
}
function createNomuMark(withOval){
 const scale=nomuLayerScale();
 const symbol={kind:'fill',physical:true,nomuFigure:true,nomuProfile:'figure',rings:stitchPatterns.nomuSymbolRings.map(r=>r.map(([x,y])=>({x:(x-118)*.154/scale,y:(y-139)*.154/scale})))};
 const oval={rx:16.8/scale,ry:20.5/scale,width:4.3/scale,center:{x:0,y:0}};
 const ring={kind:'fill',physical:true,nomuProfile:'oval',oval,rings:stitchPatterns.ovalRings(oval.rx,oval.ry,oval.width,oval.center)};
 captureLayerUndo();
 const create=(src,name,recipe)=>{
  const layer=makeJefLayer(src.rings,0,name);
  layer.fvSource=src;layer.fvRecipe={type:'satin',satinSpacing:.4,satinMax:8,satinOverlap:.25,pull:.12,underlay:true,ties:true,...recipe};
  layer.threadCode=1;fvRegenerateLayer(layer);jefLayers.push(layer);return layer;
 };
 // The bundled B_L SAT reference sews the horizontal figure before the turning oval.
 const mark=withOval==='ring'?null:create(symbol,'NOMU mark',{angle:0,direction:'angle',underlay:'auto'});
 const outer=withOval?create(ring,'NOMU oval',{ovalWidth:4.3,ovalMode:'scale'}):null;
 if(outer&&mark)mark.nomuEmblem=outer.nomuEmblem=createEditorId();
 selectJefLayer((outer||mark).id);window.FervorStitchInspector?.(true);switchTab('stitches');
 fitOnNextRebuild=true;queueRebuild();
 setStatus(withOval==='ring'?'Editable NOMU ring inserted':withOval?'Editable NOMU emblem inserted':'Editable NOMU mark inserted','success');
}
function initCreationStudio(){
 document.querySelectorAll('[data-create]').forEach(btn=>btn.addEventListener('click',()=>createStitchedShape(btn.dataset.create)));
 $('create-analyze').addEventListener('click',createPreviewInstruction);
 $('create-clear').addEventListener('click',()=>{$('create-prompt').value='';$('create-prompt-result').hidden=true;$('create-apply').hidden=true;createPendingActions=[];});
 $('create-apply').addEventListener('click',createApplyInstruction);
 $('fv26-create-nomu')?.addEventListener('click',()=>createNomuMark(false));
 $('fv26-create-nomu-oval')?.addEventListener('click',()=>createNomuMark(true));
 $('fv26-create-nomu-ring')?.addEventListener('click',()=>createNomuMark('ring'));
}


// Receive FERVOR Vector geometry without flattening artwork to a raster image.
// Each shape becomes its own editable stitch layer: tatami fill (with underlay) for fills,
// running stitch or satin for outlines. Colours map to the nearest Janome JEF thread code.