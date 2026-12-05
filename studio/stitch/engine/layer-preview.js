// Selection marks use the interface ink (black, or white on a dark canvas or dark fabric), not a hue.
function selectionInk(){const fabric=$('preview-fabric')?.value,darkFabric=['navy','black','forest'].includes(fabric);return previewMode==='realistic'?(darkFabric?'#ffffff':'#111111'):(document.body.classList.contains('fv-theme-dark')?'#ffffff':'#111111');}
function drawLayerSelection(xy,scale){const b=selectedLayerMetrics();if(!b&&!splitBox&&!marquee)return;ctx.save();const ink=selectionInk(),paper=ink==='#ffffff'?'#111111':'#ffffff';
 if(b){const min=xy(b.minx,b.miny),max=xy(b.maxx,b.maxy);ctx.strokeStyle=ink;ctx.lineWidth=1.4;ctx.setLineDash([]);ctx.strokeRect(min.x,min.y,max.x-min.x,max.y-min.y);ctx.fillStyle=paper;ctx.strokeStyle=ink;ctx.lineWidth=1.4;for(const item of resizeHandles(b)){const p=xy(item.x,item.y);ctx.beginPath();ctx.arc(p.x,p.y,4.5,0,Math.PI*2);ctx.fill();ctx.stroke();}const spin=rotationHandle(b);if(spin){const a=xy(spin.anchor.x,spin.anchor.y),p=xy(spin.x,spin.y),r=8*canvas.width/Math.max(1,canvas.getBoundingClientRect().width);ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(p.x,p.y);ctx.stroke();ctx.beginPath();ctx.arc(p.x,p.y,r,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.beginPath();ctx.arc(p.x,p.y,r*.48,-Math.PI*.75,Math.PI*.85);ctx.stroke();ctx.beginPath();ctx.moveTo(p.x-r*.48,p.y+r*.18);ctx.lineTo(p.x-r*.56,p.y-r*.04);ctx.lineTo(p.x-r*.28,p.y-r*.04);ctx.stroke();}const text=selectedParts.size>1?`${selectedParts.size} objects`:selectedText>=0?textLayers[selectedText]?.content:selectedJefLayerId!==null?selectedLayer()?.name:`Shape ${selectedObject}`;ctx.font='600 12px "Courier New", monospace';ctx.fillStyle=ink;ctx.fillText(text||'Selected',min.x,min.y-10);if(resizer?.handle==='rotate'){const p=xy(resizer.center.x,resizer.center.y);ctx.fillText(Math.round(resizer.angle)+'°',p.x+10,p.y-10);}}
 if(selectedParts.size>1){ctx.setLineDash([4,5]);ctx.strokeStyle=ink;ctx.globalAlpha=.55;ctx.lineWidth=1.2;for(const p of selectedPartRecords()){const c=partBounds(p),a=xy(c.minx,c.miny),v=xy(c.maxx,c.maxy);ctx.strokeRect(a.x,a.y,v.x-a.x,v.y-a.y);}ctx.globalAlpha=1;}
 if(marquee){const a=xy(marquee.start.x,marquee.start.y),d=xy(marquee.end.x,marquee.end.y);const left=Math.min(a.x,d.x),top=Math.min(a.y,d.y),w=Math.abs(d.x-a.x),h=Math.abs(d.y-a.y);ctx.fillStyle=ink==='#ffffff'?'rgba(255,255,255,.08)':'rgba(0,0,0,.05)';ctx.strokeStyle=ink;ctx.lineWidth=1.2;ctx.setLineDash([5,4]);ctx.fillRect(left,top,w,h);ctx.strokeRect(left,top,w,h);ctx.setLineDash([]);}
 if(splitBox){let a=xy(splitBox.start.x,splitBox.start.y),d=xy(splitBox.end.x,splitBox.end.y);ctx.fillStyle='rgba(0,169,151,.12)';ctx.strokeStyle='#05a697';ctx.setLineDash([7,4]);ctx.fillRect(a.x,a.y,d.x-a.x,d.y-a.y);ctx.strokeRect(a.x,a.y,d.x-a.x,d.y-a.y);}
 ctx.restore();
}

// Pattern swatches and order thumbnails are only drawn once they are visible.
const stitchThumbnailJobs=new WeakMap();
const stitchThumbnailObserver=new IntersectionObserver(entries=>{
 for(const {target,isIntersecting} of entries){
  if(!isIntersecting)continue;
  stitchThumbnailObserver.unobserve(target);
  const draw=stitchThumbnailJobs.get(target);
  stitchThumbnailJobs.delete(target);
  draw?.();
 }
});
function drawStitchThumbnailWhenVisible(element,draw){
 stitchThumbnailJobs.set(element,draw);
 stitchThumbnailObserver.observe(element);
}
function detachStitchThumbnails(container){
 for(const element of container.querySelectorAll('img,canvas')){
  stitchThumbnailObserver.unobserve(element);
  stitchThumbnailJobs.delete(element);
 }
}
const stitchSwatches=new Map();
const stitchTypeGroups={
 Standard:['fill','satin','raised-satin'],
 Texture:['motif','embossed','ripple','contour','cross-stitch','stipple'],
 'Fabric and borders':['applique','outline','triple']
};
const stitchTypeNotes={
 auto:'Auto chooses by shape. The sample shows the Tatami option used for wider areas.',
 fill:'Solid coverage. Directional patterns change thread sheen and programmed splits change where the needle lands.',
 satin:'Stitches cross between rails. Long spans still respect the maximum-length setting.',
 'raised-satin':'A sparse satin layer adds body below the top stitches.',
 motif:'Open running-stitch motifs leave fabric visible.',
 embossed:'Raised motifs are stitched over a solid Tatami base.',
 ripple:'Open lines radiate outward or spiral around the center.',
 contour:'Running stitches follow inset edges.',
 'cross-stitch':'Small crossing stitches form an open grid.',
 stipple:'A running stitch winds back and forth through the shape.',
 applique:'Placement → stop to add fabric → tack-down → stop to trim if needed → finish. Keep the 3 color sections separate on the machine.',
 outline:'Running stitches follow the boundary.',
 triple:'Each run is reinforced before travelling forward.'
};
function stitchPreviewRecipe(id,type){
 const st=getSettings(),satin=stitchPatterns.family(type)==='satin';
 const recipe={angle:st.fillAngle,direction:st.satinDirection,spacing:st.spacing,stitch:st.length,
  satinSpacing:st.satinStep,satinMax:st.satinLimit,satinOverlap:st.satinOverlap,pull:st.pullComp};
 if(id==='shape-style'){
  const o=objects[selectedObject-1];
  return {...recipe,angle:o?.style==='auto'?st.fillAngle:o?.angle??st.fillAngle,spacing:o?.spacing||st.spacing};
 }
 if(id==='fv-sew-type'){
  const L=fvSewParts().at(-1),r=L?.fvRecipe;
  return r?{...recipe,angle:r.angle||0,direction:r.direction||(r.auto==='rows'?'angle':'auto'),
   spacing:r.spacing||st.spacing,stitch:r.stitch||4,satinSpacing:r.satinSpacing||Math.min(r.spacing||st.spacing,.42),
   satinMax:r.satinMax||st.satinLimit,satinOverlap:r.satinOverlap??st.satinOverlap,pull:r.pull??st.pullComp,
   lineWidth:L.fvSource.kind==='fill'?null:r.width,ovalWidth:L.fvSource.oval?.width*nomuLayerScale()||null,
   nomu:L.fvSource.nomuFigure||false,reference:usesNomuReference(L)?nomuReferenceFrame(L.fvSource,nomuLayerScale()):null,
   referencePart:L.fvSource.nomuProfile}:recipe;
 }
 if(id==='text-style'){
  const t=readTextFields();
  return {...recipe,spacing:t.spacing,satinSpacing:t.spacing,angle:(satin?t.satinAxis+90:st.fillAngle)+t.rotation,
   direction:satin?'angle':st.satinDirection};
 }
 if(id==='border-stitch-style'){
  const o=textLayers[selectedText]||jefLayers.find(L=>L.id===selectedJefLayerId)||objects[selectedObject-1];
  return {...recipe,satinSpacing:o?.borderStep||.36,spacing:o?.borderStep||.36,lineWidth:o?.borderWidth||1.8};
 }
 if(id==='line-style')return {...recipe,lineWidth:st.lineWidth};
 return recipe;
}
function stitchSwatch(type,patterns={},lineStyle=null,recipe={}){
 const key=JSON.stringify([type,patterns,lineStyle,recipe]);
 if(stitchSwatches.has(key))return stitchSwatches.get(key);
 const canvas=document.createElement('canvas');canvas.width=336;canvas.height=168;
 const ctx=canvas.getContext('2d');
 const makeRing=type==='applique'||type==='outline'||type==='triple'
  ?[[-10,-5],[8,-5],[11,-2],[11,3],[8,5],[-10,5],[-11,0],[-10,-5]]
  :[[-11,-5.5],[11,-5.5],[11,5.5],[-11,5.5],[-11,-5.5]];
 const rings=[makeRing.map(([x,y])=>({x,y}))];
 const sampleLine=[[-12,2],[-7,-2],[-2,0],[3,2],[11,-2]].map(([x,y])=>({x,y}));
 const oval=recipe.ovalWidth?{rx:10,ry:6,width:Math.min(7,recipe.ovalWidth),center:{x:0,y:0}}:null;
 const figure=recipe.nomu?stitchPatterns.nomuSymbolRings.map(r=>r.map(([x,y])=>({x:(x-118)*.108,y:(y-139)*.086}))):null;
 const source=oval?{kind:'fill',rings,oval}:figure?{kind:'fill',rings:figure}:recipe.lineWidth&&!lineStyle&&type!=='outline'
  ?{kind:'stroke',rings:[sampleLine],widthMm:recipe.lineWidth}:{kind:'fill',rings};
 const reference=recipe.reference&&window.FervorNomu.plan(window.FervorNomu.original()[recipe.referencePart],recipe.reference,
  {max:recipe.satinMax,cleanEntry:recipe.referencePart==='figure'});
 const paths=reference?[reference.path]:lineStyle?[stitchManualPath(sampleLine,lineStyle,recipe.stitch||3,recipe.lineWidth||2.35,patterns)]:fvBuildPaths(source,{type,patterns,angle:0,direction:'angle',
  spacing:.38,satinSpacing:.36,satinMax:6.5,stitch:3.2,pull:0,...recipe,underlay:false,ties:false,chain:false});
 ctx.fillStyle='#182123';ctx.fillRect(0,0,canvas.width,canvas.height);
 ctx.translate(168,84);
 if(reference){
  const b=layerBounding(paths),fit=Math.min(294/(b.maxx-b.minx),144/(b.maxy-b.miny));
  ctx.scale(fit,fit);ctx.translate(-(b.maxx+b.minx)/2,-(b.maxy+b.miny)/2);
 }else ctx.scale(12,12);
 ctx.lineCap='round';
 const pen=(a,b,ink,width)=>{
  ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);
  ctx.strokeStyle=ink;ctx.lineWidth=width;ctx.stroke();
 };
 for(const path of paths){
  const raised=path.role==='emboss-relief';
  const colors=path.role==='applique-placement'?['#efd0a3','#bd824e']:path.role==='applique-tackdown'?['#d37a58','#c05e45']:
   raised?['#e3fff2','#bceee1']:['#9dece0','#5d9c97'];
  for(let i=1;i<path.length;i++){
   const a=path[i-1],b=path[i],length=dist(a,b);
   if(!length)continue;
   const slope=Math.abs(b.x-a.x)/length;
   pen(a,b,'#12292b',raised?.39:.32);
   pen(a,b,colors[slope>.55?0:1],raised?.26:.16);
   ctx.fillStyle=raised?'#609e93':'#254748';
   ctx.beginPath();ctx.arc(b.x,b.y,raised?.065:.082,0,Math.PI*2);ctx.fill();
  }
 }
 const image=canvas.toDataURL();
 if(stitchSwatches.size>=150)stitchSwatches.clear();
 stitchSwatches.set(key,image);
 return image;
}
function readPatterns(id){return {...$(id)?.fervorPatterns};}
function groupStitchOptions(select){
 const options=[...select.options],fallback=options.filter(o=>o.value==='auto');
 const groups=Object.entries(stitchTypeGroups).map(([label,types])=>({label,items:options.filter(o=>types.includes(o.value))}));
 const extras=options.filter(o=>!fallback.includes(o)&&!groups.some(g=>g.items.includes(o)));
 select.replaceChildren(...fallback);
 for(const {label,items} of [...groups,{label:'Mixed stitches',items:extras}]){
  if(!items.length)continue;
  const group=document.createElement('optgroup');group.label=label;group.append(...items);select.append(group);
 }
}
function stitchTile(name,type,patterns,lineStyle=null){
 const button=document.createElement('button'),image=document.createElement('img'),label=document.createElement('span');
 button.type='button';button.className='fv-stitch-sample';
 image.alt='';label.textContent=name;button.append(image,label);
 drawStitchThumbnailWhenVisible(image,()=>{image.src=stitchSwatch(type,patterns,lineStyle);});
 return button;
}
function mountStitchPicker(id){
 const select=$(id),wrap=document.createElement('div');
 groupStitchOptions(select);
 select.fervorPatterns={};
 select.after(wrap);wrap.className='fv-stitch-picker';select.fervorPicker=wrap;
 wrap.innerHTML=`<details class="sl-advanced fv-stitch-gallery"><summary>Compare stitch types</summary><div class="fv-stitch-grid"></div></details>
  <figure class="fv-selected-swatch"><img alt=""><figcaption></figcaption></figure>
  <fieldset class="fv-pattern-choices"><legend>Pattern</legend><div class="fv-pattern-grid"></div></fieldset>
  <div class="sl-field fv-repeat-size"><label for="${id}-repeat-size">Repeat size (mm)</label><input type="number" id="${id}-repeat-size" data-setting="size"></div>
  <div class="sl-field fv-nomu-height" hidden><label for="${id}-nomu-height">NOMU figure height (mm)</label><input type="number" id="${id}-nomu-height" data-setting="nomuHeight" min="4" step=".25"></div>
  <div class="sl-field fv-emboss-depth"><label for="${id}-emboss-passes">Emboss buildup</label><select id="${id}-emboss-passes" data-setting="embossPasses"><option value="1">Light · 1 line</option><option value="2">Medium · 2 lines</option><option value="3">High · 3 lines</option></select></div>
  <details class="sl-advanced fv-relief"><summary>Emboss overlay</summary>
   <div class="fv-relief-fields">
    <div class="sl-field"><label for="${id}-relief">Overlay pattern</label><select id="${id}-relief" data-setting="relief"></select></div>
    <div class="fv-relief-adjust" hidden>
     <div class="sl-field"><label for="${id}-relief-size">Overlay repeat (mm)</label><input type="number" id="${id}-relief-size" data-setting="reliefSize" min="3" max="18" step=".5"></div>
     <div class="sl-field fv-relief-nomu-height" hidden><label for="${id}-relief-nomu-height">Overlay figure height (mm)</label><input type="number" id="${id}-relief-nomu-height" data-setting="reliefNomuHeight" min="4" step=".25"></div>
     <div class="sl-field"><label for="${id}-relief-angle">Overlay angle offset (°)</label><input type="number" id="${id}-relief-angle" data-setting="reliefAngle" min="-180" max="180" step="5"></div>
     <div class="sl-field"><label for="${id}-relief-passes">Overlay buildup</label><select id="${id}-relief-passes" data-setting="reliefPasses"><option value="1">Light · 1 line</option><option value="2">Medium · 2 lines</option><option value="3">High · 3 lines</option></select></div>
    </div>
   </div>
  </details>`;
 const emit=()=>select.dispatchEvent(new Event('input',{bubbles:true}));
 const relief=wrap.querySelector('[data-setting="relief"]');
 for(const [value,name] of Object.entries(stitchPatterns.reliefOptions))relief.append(new Option(name,value));
 const pendingNumbers=new WeakMap();
 wrap.addEventListener('focusin',event=>{
  const input=event.target;
  if(input.type==='number')pendingNumbers.set(input,input.value);
 });
 const commit=(control)=>{
  const setting=control.dataset.setting;
  if(!setting)return;
  if(pendingNumbers.has(control)&&pendingNumbers.get(control)===control.value)return;
  if(pendingNumbers.has(control))pendingNumbers.set(control,control.value);
  const family=select.fervorPatternFamily;
  const patterns=select.fervorPatterns;
  if(setting==='size')patterns[family+'Size']=stitchPatterns.sizeFor(family,control.value||undefined,control.closest('.fv-stitch-picker').dataset.activePattern);
  else if(setting==='reliefSize')patterns.reliefSize=stitchPatterns.sizeFor('embossed',control.value||undefined,patterns.relief);
  else if(setting==='nomuHeight'||setting==='reliefNomuHeight'){
   if(Number.isFinite(control.valueAsNumber))patterns[setting]=control.valueAsNumber;
   else delete patterns[setting];
  }
  else if(setting==='relief')patterns.relief=control.value;
  else if(setting==='reliefAngle')patterns.reliefAngle=Math.max(-180,Math.min(180,+control.value||0));
  else patterns[setting]=Number(control.value);
  syncStitchPicker(id);emit();
  if(pendingNumbers.has(control))pendingNumbers.set(control,control.value);
 };
 wrap.addEventListener('change',event=>commit(event.target));
 wrap.addEventListener('focusout',event=>{
  if(!pendingNumbers.has(event.target))return;
  commit(event.target);pendingNumbers.delete(event.target);
 });
 wrap.addEventListener('keydown',event=>{
  if(event.key==='Enter'&&event.target.type==='number'){event.preventDefault();commit(event.target);}
 });
 const browse=wrap.querySelector('.fv-stitch-gallery'),gallery=browse.querySelector('.fv-stitch-grid');
 browse.addEventListener('toggle',()=>{
  if(!browse.open||gallery.childElementCount)return;
  for(const [type,name] of Object.entries(stitchPatterns.types)){
   if(![...select.options].some(o=>o.value===type))continue;
   const button=stitchTile(name,type);button.dataset.stitchType=type;gallery.append(button);
   button.addEventListener('click',()=>{
    select.value=type;syncStitchPicker(id);emit();browse.open=false;select.focus({preventScroll:true});
   });
  }
  syncStitchPicker(id);
 });
 wrap.querySelector('.fv-pattern-grid').addEventListener('click',event=>{
  const option=event.target.closest('[data-stitch-pattern]');
  if(!option)return;
  select.fervorPatterns[select.fervorPatternFamily]=option.dataset.stitchPattern;
  syncStitchPicker(id);emit();
 });
}
function syncStitchPicker(id,values){
 const select=$(id),wrap=select?.fervorPicker;if(!wrap)return;
 if(values)select.fervorPatterns={...values};
 const type=select.value,st=getSettings(),object=id==='shape-style'?objects[selectedObject-1]:null;
 const effective=object&&type==='auto'?st.style:type;
 const family=stitchPatterns.family(effective),choices=stitchPatterns.choices[family];
 const patterns=object?{...st.patterns,...select.fervorPatterns}:select.fervorPatterns;
 const hasPattern=choices&&Object.hasOwn(choices,patterns[family]),pattern=hasPattern?patterns[family]:stitchPatterns.defaultPattern(family);
 select.fervorPatternFamily=family;wrap.dataset.activePattern=pattern;
 const specimen=stitchPatterns.types[effective]?effective:stitchPatterns.family(effective);
 const lineStyle=id==='line-style'?type:null;
 wrap.querySelector('.fv-stitch-gallery').hidden=!!lineStyle||id==='border-stitch-style';
 const shown=!select.disabled&&!!stitchPatterns.types[specimen];
 wrap.hidden=!shown;
 if(!shown)return;
 const size=wrap.querySelector('[data-setting="size"]'),limits=stitchPatterns.sizes(family,pattern);
 const repeat=stitchPatterns.sizeFor(family,patterns[family+'Size']??(family==='embossed'?patterns.embossSize:undefined),pattern);
 Object.assign(size,limits,{value:repeat});
 const fixed=['single','smooth','adaptive','lattice','grain'].includes(pattern)&&['outline','triple','satin'].includes(family);
 const usesSize=family==='fill'
  ?stitchPatterns.directionalPatterns.has(pattern)||['moire','brocade','dimples'].includes(pattern)
  :family==='applique'?!['bean','raw'].includes(pattern):!fixed;
 const sizeRow=size.closest('.sl-field');
 sizeRow.hidden=!usesSize;
 sizeRow.querySelector('label').textContent=family==='applique'?'Edge width (mm)':'Repeat size (mm)';
 wrap.querySelector('.fv-emboss-depth').hidden=family!=='embossed';
 const overlay=patterns.relief||'none',closedArea=id!=='line-style'&&id!=='border-stitch-style'&&
  (id!=='fv-sew-type'||fvSewParts().at(-1)?.fvSource.kind==='fill');
 wrap.querySelector('option[value="nomu"]').disabled=!closedArea;
 wrap.querySelector('.fv-relief-adjust').hidden=overlay==='none'||(!closedArea&&overlay==='nomu');
 Object.assign(wrap.querySelector('[data-setting="reliefSize"]'),stitchPatterns.sizes('embossed',overlay));
 const reliefSize=stitchPatterns.sizeFor('embossed',patterns.reliefSize,overlay);
 const syncHeight=(setting,chosen,pitch)=>{
  const input=wrap.querySelector(`[data-setting="${setting}"]`);
  input.closest('.sl-field').hidden=!chosen;
  input.max=pitch-.75;input.value=stitchPatterns.nomuHeightFor(patterns[setting],pitch);
 };
 syncHeight('nomuHeight',pattern==='nomu',repeat);
 syncHeight('reliefNomuHeight',overlay==='nomu',reliefSize);
 const valuesByKey={embossPasses:patterns.embossPasses??2,relief:overlay,reliefSize,
  reliefAngle:patterns.reliefAngle??0,reliefPasses:patterns.reliefPasses??2};
 for(const [key,value] of Object.entries(valuesByKey))wrap.querySelector(`[data-setting="${key}"]`).value=value;
 const preview=wrap.querySelector('.fv-selected-swatch');
 const recipe=stitchPreviewRecipe(id,effective),satin=family==='satin';
 preview.querySelector('img').src=stitchSwatch(specimen,{...patterns,[family]:pattern},lineStyle,recipe);
 const spacing=satin?recipe.satinSpacing:recipe.spacing;
 const caption=[choices?.[pattern],!lineStyle&&['fill','satin','embossed'].includes(family)?spacing.toFixed(2)+' mm spacing':'',
  stitchTypeNotes[effective]||stitchTypeNotes[specimen]].filter(Boolean).join(' · ');
 preview.querySelector('figcaption').textContent=caption;
 const fieldset=wrap.querySelector('.fv-pattern-choices'),grid=fieldset.querySelector('.fv-pattern-grid');
 fieldset.hidden=!choices;
 if(choices){
  const tileSize=patterns[family+'Size']??(family==='embossed'?patterns.embossSize:undefined);
  const key=JSON.stringify([specimen,tileSize,lineStyle]);
  const changedFamily=grid.dataset.family!==family;
  if(grid.dataset.patternSet!==key){
   const scrollTop=changedFamily?0:grid.scrollTop;
   const focused=document.activeElement?.dataset.stitchPattern;
   detachStitchThumbnails(grid);
   grid.dataset.patternSet=key;grid.dataset.family=family;
   grid.replaceChildren(...Object.entries(choices).map(([value,name])=>{
    const button=stitchTile(name,specimen,{[family]:value,[family+'Size']:stitchPatterns.sizeFor(family,tileSize,value)},lineStyle);
    button.dataset.stitchPattern=value;return button;
   }));
   grid.scrollTop=scrollTop;
   if(focused)grid.querySelector(`[data-stitch-pattern="${focused}"]`)?.focus({preventScroll:true});
  }
  for(const button of grid.children)button.setAttribute('aria-pressed',String(button.dataset.stitchPattern===pattern));
  if(changedFamily){
   const active=grid.querySelector('[aria-pressed="true"]');
   if(active&&grid.clientHeight&&active.offsetTop+active.offsetHeight>grid.clientHeight)
    grid.scrollTop=active.offsetTop;
  }
 }
 wrap.querySelectorAll('[data-stitch-type]').forEach(b=>{
  b.setAttribute('aria-pressed',String(b.dataset.stitchType===type));
  b.disabled=!![...select.options].find(o=>o.value===b.dataset.stitchType)?.disabled;
 });
}