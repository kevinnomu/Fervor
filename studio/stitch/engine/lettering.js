/* Independent editable lettering layers. Render actual glyph outlines to a bitmap,
   then produce JEF sew/jump paths from their shapes (no fonts needed at stitch time). */
const lettering=window.FervorLettering;
const TEXT_FAMILIES=[
 ['Small / run stitch',[
  ['micro-block','Micro Block',null,3,5],['micro-narrow','Micro Narrow',null,3,5],['micro-round','Micro Round',null,3,5]
 ]],
 ['NOMU',[['nomu-collegiate','NOMU Collegiate','bold 128px Georgia, serif',8,35]]],
 ['Copperplate',[
  ['copperplate-regular','Copperplate Regular','128px Copperplate, Georgia, serif',10,35],
  ['copperplate','Copperplate Bold','bold 128px Copperplate, Georgia, serif',10,35]
 ]],
 ['Block',[
  ['sans','Arial Bold','bold 128px Arial, sans-serif',5,25],['humanist','Verdana Bold','bold 128px Verdana, Arial, sans-serif',5,25],
  ['narrow','Arial Narrow Bold','bold 128px "Arial Narrow", Arial, sans-serif',6,25],['avenir','Avenir Heavy','bold 128px "Avenir Next", Arial, sans-serif',6,25]
 ]],
 ['Serif',[
  ['serif','Classic Serif','bold 128px "Times New Roman", Times, serif',7,30],['georgia','Georgia Bold','bold 128px Georgia, serif',7,30],
  ['mono','Typewriter','bold 128px "Courier New", monospace',8,30]
 ]],
 ['Fancy / special',[
  ['rounded','Arial Rounded Bold','bold 128px "Arial Rounded MT Bold", Arial, sans-serif',6,28],
  ['futura','Futura Bold','bold 128px Futura, Arial, sans-serif',7,28]
 ]],
 ['Monogram / appliqué outlines',[
  ['impact','Heavy Display','900 128px Impact, "Arial Black", sans-serif',12,35],['monogram','Baskerville Capitals','bold 128px Baskerville, Georgia, serif',10,35],
  ['outline-block','Wide Block','900 128px "Arial Black", Arial, sans-serif',12,35]
 ]],
 ['Outline',[['trebuchet','Trebuchet Outline','bold 128px "Trebuchet MS", Arial, sans-serif',7,30]]],
 ['Script',[
  ['chancery','Apple Chancery','128px "Apple Chancery", cursive',12,35],
  ['snell','Snell Roundhand','bold 128px "Snell Roundhand", cursive',14,35]
 ]],
 ['Greek / Cyrillic / Japanese',[
  ['multilingual','Greek / Cyrillic · Sans','bold 128px Arial, sans-serif',8,30],
  ['japanese','Japanese · Hiragino Sans','bold 128px "Hiragino Sans", "Yu Gothic", sans-serif',12,35]
 ]]
];
const TEXT_FONTS=Object.fromEntries(TEXT_FAMILIES.flatMap(([,fonts])=>fonts.map(f=>[f[0],f])));
function mountTextFonts(){
 const select=$('text-font');select.replaceChildren();
 for(const [label,fonts] of TEXT_FAMILIES){
  const group=document.createElement('optgroup');group.label=label;
  for(const [id,name] of fonts)group.append(new Option(name,id));
  select.append(group);
 }
}
const TEXT_FIELDS={content:'text-content',font:'text-font',height:'text-height',tracking:'text-track',x:'text-x',y:'text-y',
 rotation:'text-rotation',style:'text-style',spacing:'text-spacing',satinAxis:'text-satin-axis',join:'text-join',
 width:'text-width',lineGap:'text-line-gap',align:'text-align'};
const TEXT_NUMBERS=new Set(['height','tracking','x','y','rotation','spacing','width','lineGap']);
const TEXT_INPUTS=[...Object.values(TEXT_FIELDS),'text-border-mode','text-border-width'];
const textImageCache=new Map();
function readTextFields(){
 const t={};
 for(const [key,id] of Object.entries(TEXT_FIELDS))t[key]=TEXT_NUMBERS.has(key)?$(id).valueAsNumber:$(id).value;
 t.patterns=readPatterns('text-style');t.satinAxis=(Math.max(0,Math.min(179,Math.round(+$('text-satin-axis').value)||0))+90)%180;t.microRun=$('text-micro-run').value;
 const border=$('text-border-mode').value;
 t.borderEnabled=border!=='off';t.borderOnly=border==='only';
 t.borderWidth=Math.max(.6,Math.min(6,$('text-border-width').valueAsNumber||1.2));
 return lettering.fields(t);
}
function setTextFields(value){
 if(!value)return;
 const t=lettering.fields(value);
 $('text-border-mode').value=t.borderEnabled?(t.borderOnly?'only':'fill'):'off';
 $('text-border-width').value=t.borderWidth??1.2;
 for(const [key,id] of Object.entries(TEXT_FIELDS))if(t[key]!==undefined)$(id).value=t[key];
 $('text-satin-axis').value=((t.satinAxis??90)+90)%180;
 syncStitchPicker('text-style',t.patterns||{});
 $('text-micro-run').value=t.microRun==='triple'?'triple':'single';
 updateTextLabels();
}
function updateTextLabels(){
 const t=readTextFields(),micro=lettering.isMicro(t.font),fallback=micro&&!lettering.supports(t.content);
 for(const [id,out,u] of [['text-height','text-height-out',' mm'],['text-track','text-track-out',' mm'],['text-rotation','text-rotation-out','°'],['text-spacing','text-spacing-out',' mm']])$(out).textContent=$(id).value+u;
 $('text-outline-settings').hidden=micro&&!fallback;
 $('text-micro-settings').hidden=!micro||fallback;
 const font=TEXT_FONTS[t.font];
 const size=font?`${font[3]}–${font[4]} mm starting cap height.`:'';
 $('text-font-note').textContent=fallback?'These characters use Arial outlines. Micro faces cover uppercase Latin, numbers and common marks.':
  t.font==='nomu-collegiate'?'Collegiate A–Z. Lowercase sews as capitals. Other characters use serif outlines.':micro?`${size} Single-line capitals. A satin border follows the center of each stroke.`:`${size} Lowercase and accents vary in height.`;
 syncStitchPicker('text-style');
 const bmp=textRaster(t);
 if(selectedText>=0)t.letteringMatrix=textLayers[selectedText]?.letteringMatrix;
 $('text-dimensions').textContent=bmp.W||bmp.paths?.length?borderSize(partBounds({kind:'text',L:t})):'—';
}
function refreshTextPicker(){
 const select=$('text-select');if(!select)return;select.replaceChildren();
 const option=(value,label)=>{const o=document.createElement('option');o.value=value;o.textContent=label;select.append(o);};
 option('-1','New lettering layer');
 textLayers.forEach((t,i)=>option(String(i+1),`${i+1}. ${(t.content||'(empty)').replace(/\n/g,' / ')}`));
 select.value=String(selectedText>=0?selectedText+1:-1);
 $('remove-text').disabled=$('duplicate-text').disabled=selectedText<0;
 $('split-text').disabled=selectedText<0||(textRaster(textLayers[selectedText]).letters?.length||0)<2;
 $('convert-text-objects').disabled=selectedText<0;
}
function selectText(i){
 focusedOrderPart=null;selectedText=i>=0&&i<textLayers.length?i:-1;
 selectedParts=selectedText>=0?new Set([partKey('text',selectedText)]):new Set();selectionSync();
 selectedObject=-1;syncObjectControls();refreshTextPicker();refreshLayerList();
 if(selectedText>=0)setTextFields(textLayers[selectedText]);
 render();
}
function addText(pos=null){
 const t=readTextFields();t.content=t.content.trim();
 if(!t.content){$('jump-to-text').click();$('text-feedback').textContent='Enter your lettering first.';return;}
 if(pos){t.x=pos.x;t.y=pos.y;}
 captureLayerUndo();textLayers.push(t);selectText(textLayers.length-1);queueRebuild();
 $('text-feedback').textContent='Lettering added. Edit it here or drag it with Select.';
}
function splitTextIntoLetters(){
 const t=textLayers[selectedText];if(!t)return;
 const letters=textRaster(t).letters;
 if(!letters||letters.length<2)return;
 const world=textTransform(t),first=selectedText;
 const parts=letters.map(glyph=>({...t,...world(glyph),content:glyph.content,
  font:lettering.isMicro(t.font)&&!lettering.supports(t.content)?'sans':t.font}));
 captureLayerUndo();textLayers.splice(first,1,...parts.map(t=>({...t,noteAnchor:undefined})));
 stitchOrderKeys=stitchOrderKeys.flatMap(key=>{
  if(!key.startsWith('text:'))return [key];
  const index=+key.slice(5);
  if(index===first)return parts.map((_,i)=>'text:'+(first+i));
  return ['text:'+(index>first?index+parts.length-1:index)];
 });
 selectText(first);queueRebuild();
 $('text-feedback').textContent=`${parts.length} editable letters. Select one here or on the canvas to change its position, font or stitches.`;
}
function convertTextToObjects(){
 const t=textLayers[selectedText],index=selectedText;if(!t)return;
 const s=getSettings(),factor=nomuLayerScale(),geometry=textRaster(t),world=textTransform(t);
 const toLocal=p=>{const q=fromWorld(p.x,p.y,s);return {x:q.x/factor,y:q.y/factor};};
 const regions=geometry.paths?geometry.paths.map(p=>[p.map(world)]):textRegions(t);
 const curves=geometry.paths?null:textCurves(t);
 if(!regions.length){alertMessage('No editable letter contours found.',true);return;}
 const parts=[],type=Object.hasOwn(stitchPatterns.types,t.style)?t.style:'fill';
 for(const [i,region] of regions.entries()){
  const rings=region.map(r=>r.map(toLocal));if(!rings.length)continue;
  const L=makeJefLayer(rings,0,(t.content||'Lettering').replace(/\n/g,' ')+' · '+(i+1));
  L.fvSource={kind:geometry.paths?'line':'fill',rings,physical:true,...(curves?.[i]?{curves:fvMapCurves(curves[i],toLocal),curveOrigin:'fitted-glyph'}:{})};
  L.fvRecipe={type:geometry.paths?(t.microRun==='triple'?'triple':'outline'):type,patterns:{...s.patterns,...t.patterns},spacing:t.spacing||.45,satinSpacing:t.spacing||.45,angle:((stitchPatterns.family(type)==='satin'?(t.satinAxis??90)+90:(s.fillAngle||0))+(t.rotation||0)-(s.angle||0)+360)%180,direction:'angle',underlay:t.height<5?false:s.underlayType||'auto',pull:s.pullComp??.15,ties:true};
  Object.assign(L,{threadCode:t.threadCode??palette[0]??1,threadHex:t.threadHex||null,borderEnabled:!!t.borderEnabled,borderOnly:!!t.borderOnly,borderWidth:t.borderWidth||1.2,borderStep:t.borderStep||.36,borderPosition:t.borderPosition||'center',borderPatterns:structuredClone(t.borderPatterns||{}),borderUnderlay:t.borderUnderlay!==false,hidden:!!t.hidden});
  if(!fvRegenerateLayer(L)){alertMessage('Could not generate stitches for one letter. Original retained.',true);return;}
  parts.push(L);
 }
 if(!parts.length)return;
 captureLayerUndo();textLayers.splice(index,1);jefLayers.push(...parts);
 stitchOrderKeys=stitchOrderKeys.flatMap(k=>{if(!k.startsWith('text:'))return [k];const n=+k.slice(5);return n===index?parts.map(p=>'jef:'+p.id):['text:'+(n>index?n-1:n)];});
 selectedText=-1;selectedParts=new Set(parts.map(p=>partKey('jef',p.id)));selectionSync();refreshTextPicker();refreshLayerList();queueRebuild();
 switchTab('layers');window.FervorStitchInspector?.(true);alertMessage('Converted '+parts.length+' editable contour parts. Select a part and use Nodes. Undo restores lettering.');
}
function textGeometryKey(t){return JSON.stringify([t.content,t.font,t.height,t.tracking,t.width,t.lineGap,t.align]);}
function textRaster(value){
 const t=lettering.fields(value),key=textGeometryKey(t);
 if(textImageCache.has(key))return textImageCache.get(key);
 const strokes=lettering.layout(t);
 if(strokes){if(textImageCache.size>=18)textImageCache.clear();textImageCache.set(key,strokes);return strokes;}
 const canvas=document.createElement('canvas');let c=canvas.getContext('2d',{willReadFrequently:true});
 const font=TEXT_FONTS[t.font]?.[2]||(lettering.isMicro(t.font)?TEXT_FONTS.sans:TEXT_FONTS.serif)[2];
 c.font=font;c.textBaseline='alphabetic';
 const collegiate=t.font==='nomu-collegiate'?window.FervorCollegiate:null;
 const glyphFor=ch=>collegiate&&Object.hasOwn(collegiate,ch.toUpperCase())?collegiate[ch.toUpperCase()]:null;
 const cap=collegiate?120:(c.measureText('H').actualBoundingBoxAscent||92),mmPerPx=t.height/cap,mmPerPxX=mmPerPx*t.width/100;
 const trackPx=t.tracking/mmPerPxX,lineStep=cap+t.lineGap/mmPerPx;
 const rows=t.content.split('\n').map(line=>{
  const glyphs=typeof Intl.Segmenter==='function'?[...new Intl.Segmenter(undefined,{granularity:'grapheme'}).segment(line)].map(x=>x.segment):[...line];
  const advances=glyphs.map(ch=>Math.max(1,(glyphFor(ch)?glyphFor(ch)[0]+7:c.measureText(ch).width)+trackPx));
  return {glyphs,advances,width:glyphs.length?advances.reduce((a,b)=>a+b,0)-trackPx:0};
 });
 const advance=Math.max(1,...rows.map(row=>row.width));
 // Layout operates on a fixed pixel cap height. Preserve exact physical dimensions at any zoom.
 const baseW=Math.ceil(advance+96),baseH=Math.ceil(210+(rows.length-1)*lineStep);
 // Rasterize at up to 4× resolution; keep physical metrics and bound memory for long text.
 const supersample=Math.max(1,Math.min(4,8192/baseW,8192/baseH,Math.sqrt(8000000/(baseW*baseH))));
 canvas.width=Math.ceil(baseW*supersample);canvas.height=Math.ceil(baseH*supersample);
 c=canvas.getContext('2d',{willReadFrequently:true});c.scale(supersample,supersample);c.font=font;c.textBaseline='alphabetic';c.fillStyle='#000';
 const letters=[];
 rows.forEach((row,i)=>{
  let x=45+lettering.offset(t.align,advance,row.width);
  for(let j=0;j<row.glyphs.length;j++){
   const content=row.glyphs[j],baseline=158+i*lineStep,m=c.measureText(content);
   const glyph=glyphFor(content);
   if(glyph){
    c.save();c.translate(x,baseline-cap);c.fill(new Path2D(glyph[1]),'evenodd');c.restore();
    letters.push({content,x:x+glyph[0]/2,y:baseline-cap/2});
    x+=row.advances[j];continue;
   }
   c.fillText(content,x,baseline);
   if(content.trim())letters.push({content,
    x:x+(m.actualBoundingBoxRight-m.actualBoundingBoxLeft)/2,
    y:baseline+(m.actualBoundingBoxDescent-m.actualBoundingBoxAscent)/2});
   x+=row.advances[j];
  }
 });
 const d=c.getImageData(0,0,canvas.width,canvas.height).data;
 let minX=canvas.width,minY=canvas.height,maxX=-1,maxY=-1;
 for(let y=0;y<canvas.height;y++)for(let x=0;x<canvas.width;x++){
  if(d[(y*canvas.width+x)*4+3]>140){minX=Math.min(minX,x);minY=Math.min(minY,y);maxX=Math.max(maxX,x);maxY=Math.max(maxY,y);}
 }
 const W=Math.max(0,maxX-minX+1),H=Math.max(0,maxY-minY+1),ink=new Uint8Array(W*H);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++)ink[y*W+x]=d[((y+minY)*canvas.width+x+minX)*4+3]>140?1:0;
 const result={W,H,letters:letters.map(g=>({content:g.content,x:(g.x*supersample-minX-W/2)*mmPerPxX/supersample,y:(g.y*supersample-minY-H/2)*mmPerPx/supersample})),mmW:W*mmPerPxX/supersample,mmH:H*mmPerPx/supersample,mmPerPx:mmPerPx/supersample,mmPerPxX:mmPerPxX/supersample,ink};
 if(textImageCache.size>=18)textImageCache.clear();textImageCache.set(key,result);return result;
}
function textTransform(t){const m=letteringWorld(t);
 return p=>({x:m.a*p.x+m.c*p.y+m.e,y:m.b*p.x+m.d*p.y+m.f});}
// Lettering: every glyph (and each separate piece, like the dot of an i) is traced to its outline
// and sewn left to right, each one starting where the previous one ended.
const textRingCache=new Map();
function textCurves(t){t=lettering.fields(t);const key=textGeometryKey(t);let regions=textRingCache.get(key);
 if(!regions){const bmp=textRaster(t);regions=[];
  if(bmp.W){const {W,H,ink,mmPerPx,mmPerPxX}=bmp,label=new Int32Array(W*H);let id=0;
   for(let i=0;i<W*H;i++){if(!ink[i]||label[i])continue;id++;label[i]=id;const q=[i];let x0=W,y0=H,x1=0,y1=0;
    for(let n=0;n<q.length;n++){const k=q[n],x=k%W,y=(k-x)/W;if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;
     for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const nx=x+dx,ny=y+dy;if(nx<0||ny<0||nx>=W||ny>=H)continue;const m=ny*W+nx;if(ink[m]&&!label[m]){label[m]=id;q.push(m);}}}
    if(q.length<4)continue;const me=id;
    const rings=traceRings((x,y)=>x>=0&&y>=0&&x<W&&y<H&&label[y*W+x]===me,x0,y0,x1,y1,(x,y)=>({x:(x-W/2)*mmPerPxX,y:(y-H/2)*mmPerPx}),Math.min(.055,Math.max(.018,Math.max(mmPerPx,mmPerPxX)*.8))).filter(r=>{const a=ringArea(r);return a>0?a>.005:-a>=.04;});
    if(rings.length)regions.push({curves:rings.map(fvFitContour),order:x0});}
   regions.sort((a,b)=>a.order-b.order);}
  if(textRingCache.size>25)textRingCache.clear();textRingCache.set(key,regions);}
 const transform=textTransform(t);
 return regions.map(r=>fvMapCurves(r.curves,transform));}
function textRegions(t){return textCurves(t).map(curves=>fvCurveRings(curves));}
function textPaths(value,s=getSettings(),entry=null){
 const t=lettering.fields(value),geometry=textRaster(t);
 if(geometry.paths){
  const move=textTransform(t),step=Math.max(.7,Math.min(1.55,t.height*.23)),triple=t.microRun==='triple';
  let cursor=t.join==='closest'?entry:null;
  return geometry.paths.map(p=>{
   const stitches=lettering.sample(p.map(move),step);
   const path=t.borderEnabled?fvSatinColumn(p.map(move),t.borderWidth||1.2,t.borderStep||.36):(triple?reinforceRun(stitches):stitches);
   if(cursor&&path.length>1&&dist(cursor,path.at(-1))<dist(cursor,path[0]))path.reverse();
   cursor=t.join==='closest'?path.at(-1):null;
   path.forceJump=true;return path;
  }).filter(path=>path.length>1);
 }
 const shared=regionOptions(s),style=t.style||'auto',spacing=t.spacing||.45,paths=[];
 // Satin axis is measured on the lettering, so it turns with it.
 const axis=(Number.isFinite(t.satinAxis)?t.satinAxis:90)+(t.rotation||0),fill=(s.fillAngle||0)+(t.rotation||0),satin=stitchPatterns.family(style)==='satin';
 // No underlay under 5 mm lettering: it would show through and thicken the letters.
 const underlay=t.height<5?false:shared.underlay;
 let cur=t.join==='closest'?entry:null;
 for(const rings of textRegions(t)){
  const p=t.borderEnabled&&t.borderOnly?[]:sewRegion(rings,{...shared,patterns:{...shared.patterns,...t.patterns},style,angle:satin?axis+90:fill,
   satinDirection:satin?(t.chatDirection||'angle'):shared.satinDirection,spacing,satinStep:spacing,underlay,entry:cur});
  if(t.borderEnabled){
   const edge=t.borderPatterns||{};
   const border=satinBorderOnRings(rings,t.borderWidth||1.2,t.borderStep||.36,t.borderPosition||'center',t.borderUnderlay!==false);
   for(const run of border.paths){
    let path=run;
    if(run.borderTop&&edge.satin)path=stitchPatterns.satinTexture([path],edge.satin,stitchPatterns.sizeFor('satin',edge.satinSize))[0];
    if(run.borderTop&&edge.relief&&edge.relief!=='none')path=stitchPatterns.reliefOnRuns([path],edge.relief,stitchPatterns.sizeFor('embossed',edge.reliefSize),+edge.reliefPasses||2,+edge.reliefAngle||0)[0];
    path.forceJump=true;p.push(path);
   }
  }
  if(p.length){paths.push(...p);if(t.join==='closest')cur=p.at(-1).at(-1);}
 }
 return paths;}
function appendTextEvents(out,s){
 let cur=null;for(let i=out.length-1;i>=0;i--)if(out[i].type!=='color'){cur={x:out[i].x,y:out[i].y};break;}
 for(let i=0;i<textLayers.length;i++){const t=textLayers[i];if(t.hidden||!t.content.trim())continue;const paths=textPaths(t,s,cur);
  if(paths.length){const from=out.length;makePathsToEvents(paths,{...s,angle:0,offsetX:0,offsetY:0},1,1,out);for(let n=from;n<out.length;n++)Object.assign(out[n],{orderKey:'text:'+i,threadCode:t.threadCode??undefined,threadHex:t.threadHex||undefined});cur=paths.at(-1).at(-1);}}}
function textHitTest(wp){for(let i=textLayers.length-1;i>=0;i--){const t=textLayers[i];if(t.hidden)continue;const b=textRaster(t),local=letteringWorld(t).inverse().transformPoint(wp);
  const rx=local.x,ry=local.y;
  if(Math.abs(rx)<b.mmW/2+2&&Math.abs(ry)<b.mmH/2+2)return i;
 }return -1;}
function renderTextSelections(scale){if(selectedText<0||!textLayers[selectedText])return;const t=textLayers[selectedText],b=textRaster(t);
 ctx.save();ctx.translate(display.cx+t.x*scale,display.cy+t.y*scale);const m=letteringWorld(t);ctx.transform(m.a,m.b,m.c,m.d,0,0);ctx.strokeStyle=selectionInk();ctx.lineWidth=1.4;ctx.setLineDash([7,5]);ctx.strokeRect(-b.mmW*scale/2-6,-b.mmH*scale/2-6,b.mmW*scale+12,b.mmH*scale+12);ctx.restore();}

const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function interpolated(a,b,step){let n=Math.max(1,Math.ceil(dist(a,b)/Math.max(.6,step))),p=[];for(let i=1;i<=n;i++)p.push({x:a.x+(b.x-a.x)*i/n,y:a.y+(b.y-a.y)*i/n});return p;}
function simplifyPath(points,tolerance=.36){if(points.length<5)return points;let keep=new Uint8Array(points.length);keep[0]=keep[points.length-1]=1;let stack=[[0,points.length-1]];
 while(stack.length){let [a,b]=stack.pop(),maxD=0,idx=-1,p=points[a],q=points[b];let dx=q.x-p.x,dy=q.y-p.y,den=dx*dx+dy*dy;
 for(let i=a+1;i<b;i++){let t=den?Math.max(0,Math.min(1,((points[i].x-p.x)*dx+(points[i].y-p.y)*dy)/den)):0;let xx=p.x+dx*t,yy=p.y+dy*t,dd=Math.hypot(points[i].x-xx,points[i].y-yy);if(dd>maxD){maxD=dd;idx=i;}}
 if(maxD>tolerance&&idx!==-1){keep[idx]=1;stack.push([a,idx],[idx,b]);}
 }return points.filter((_,i)=>keep[i]);}
function transformPoint(pt,w,h,s,importedMode=false){const a=s.angle*Math.PI/180,c=Math.cos(a),ss=Math.sin(a);let x=pt.x,y=pt.y; if(importedMode){x*=s.width/originalBounds.width;y*=s.width/originalBounds.width;}return {x:x*c-y*ss+s.offsetX,y:x*ss+y*c+s.offsetY};}
function fromWorld(x,y,s){let a=s.angle*Math.PI/180,c=Math.cos(a),ss=Math.sin(a),xx=x-s.offsetX,yy=y-s.offsetY;return {x:xx*c+yy*ss,y:-xx*ss+yy*c};}
function makePathsToEvents(paths,s,w,h,out){
 let last=null,owner=null;
 for(const path of paths){
  if(path.length<2)continue;
  const ownerId=path.ownerId??null;
  for(let i=0;i<path.length;i++){
   const p=path[i],q=transformPoint(p,w,h,s);
   const connected=last&&ownerId!==null&&owner===ownerId&&!path.forceJump&&dist(q,last)<.7;
   const type=i>0||connected?'stitch':'jump';
   out.push({...q,type,ownerId,role:path.role||null,
    travel:type==='stitch'?p.travel:undefined,jumpNeedsTrim:type==='jump'&&!!path.forceJump});
   last=q;owner=ownerId;
  }
 }
}
function manualToWorld(pt,w,h,s){return transformPoint({x:pt.u*w,y:pt.v*h},w,h,s);}
function generateFromRaster(s){if(!maskCanvas.width)throw new Error('No image loaded');
 let w=s.width,h=w*maskCanvas.height/maskCanvas.width;if(w>1000||h>1000)throw new Error('The artwork exceeds the supported 1000 mm design area.');
 let out=[],paths=smartPaths(s,w,h);
 makePathsToEvents(paths,s,w,h,out);
 const threadByShape=new Map(objects.map(o=>[o.id,o]));
 for(const e of out)if(e.ownerId!==null&&e.ownerId!==undefined){const part=threadByShape.get(e.ownerId);Object.assign(e,{orderKey:'shape:'+e.ownerId,threadCode:part?.threadCode??undefined,threadHex:part?.threadHex||undefined});}
 for(let i=0;i<manual.length;i++){const stroke=manual[i];if(stroke.length<2)continue;let points=stroke.map(p=>({x:p.u*w,y:p.v*h}));let densified=stitchManualPath(points,s.lineStyle,s.lineWidth,Math.min(2.5,s.length),s.linePatterns);let from=out.length;makePathsToEvents([densified],s,w,h,out);for(let n=from;n<out.length;n++)Object.assign(out[n],{orderKey:'manual:'+i,threadCode:stroke[0]?.threadCode??undefined,threadHex:stroke[0]?.threadHex||undefined});}
 appendJefOverlayEvents(out,s);appendTextEvents(out,s);return reorderStitchEvents(out);
}
// Added objects keep their authored paths. Build their border in output millimeters
// so moving or resizing an object keeps the requested satin width and pitch.
function appendObjectBorder(out,L,s,imported,threadCode,threadHex){
 const source=L.fvSource;
 const rings=source?.rings?.length?source.rings:stitchLayerContour(L);
 const world=p=>transformPoint(transformLayerPoint(p,L),0,0,s,imported);
 const contours=rings.map(r=>r.map(world)).filter(r=>r.length>1);
 const width=L.borderWidth||1.8,step=L.borderStep||.36,edge=L.borderPatterns||{};
 let paths=[];
 if(source&&source.kind!=='fill'){
  for(const line of contours){
   if(L.borderUnderlay!==false)paths.push(fvResample(line,2));
   const satin=fvSatinColumn(line,width,step);satin.borderTop=true;paths.push(satin);
  }
 }else{
  if(L.borderPosition==='inside'||L.borderPosition==='outside'){
   for(const ring of contours){
    const isHole=contours.filter(other=>other!==ring&&fvInside([other],ring[0])).length%2===1;
    if((ringArea(ring)>0)===isHole)ring.reverse();
   }
  }
  paths=satinBorderOnRings(contours,width,step,L.borderPosition||'center',L.borderUnderlay!==false).paths;
 }
 for(const path of paths){
  let run=path;
  if(path.borderTop&&edge.satin)run=stitchPatterns.satinTexture([run],edge.satin,stitchPatterns.sizeFor('satin',edge.satinSize))[0];
  if(path.borderTop&&edge.relief&&edge.relief!=='none')run=stitchPatterns.reliefOnRuns([run],edge.relief,stitchPatterns.sizeFor('embossed',edge.reliefSize),+edge.reliefPasses||2,+edge.reliefAngle||0)[0];
  run.forEach((p,i)=>out.push({x:p.x,y:p.y,type:i?'stitch':'jump',orderKey:'jef:'+L.id,ownerId:L.id,threadCode,threadHex,jumpNeedsTrim:!i}));
 }
}
function appendJefOverlayEvents(out,s){
 exportPalette=[palette[0]??1];let thread=exportPalette[0]+'|';
 for(const L of jefLayers){if(L.hidden)continue;let threadCode=L.threadCode??1,threadHex=L.threadHex||null,key=threadCode+'|'+(threadHex||'');
  if(key!==thread){out.push({type:'color',x:0,y:0});exportPalette.push(threadCode);thread=key;}
  if(!(L.borderEnabled&&L.borderOnly))for(const path of L.paths){if(path.length<2)continue;
   path.forEach((p,i)=>{const q=transformPoint(transformLayerPoint(p,L),0,0,s,false);out.push({type:i===0?'jump':'stitch',x:q.x,y:q.y,ownerId:L.id,orderKey:'jef:'+L.id,threadCode,threadHex,role:path.role||path[0].role,travel:i?p.travel:undefined,jumpNeedsTrim:!i&&!!L.fvSource&&!L.authoredStitches,trimFromSource:!i&&p.trimFromSource});});
  }
  if(L.borderEnabled)appendObjectBorder(out,L,s,false,threadCode,threadHex);
 }
}
function generateFromImported(s){
 // Each imported stitch run is a separate editable part. Never stitch across a removed section.
 let out=[],lastColor=null;exportPalette=[];
 for(const layer of jefLayers){if(layer.hidden)continue;
  let col=layer.colorIndex||0;
  if(lastColor!==col){if(lastColor!==null)out.push({type:'color',x:0,y:0});exportPalette.push(palette[col]??1);lastColor=col;}
  if(!(layer.borderEnabled&&layer.borderOnly))for(const path of layer.paths){if(path.length<2)continue;
   for(let i=0;i<path.length;i++){
    const local=transformLayerPoint(path[i],layer);
    const q=transformPoint(local,0,0,{...s,angle:s.angle,offsetX:s.offsetX,offsetY:s.offsetY},true);
    out.push({x:q.x,y:q.y,type:i===0?'jump':'stitch',ownerId:layer.id,orderKey:'jef:'+layer.id,threadCode:layer.threadCode??palette[col]??1,threadHex:layer.threadHex||null,role:path.role||path[0].role,travel:i?path[i].travel:undefined,jumpNeedsTrim:!i&&!!layer.fvSource&&!layer.authoredStitches,trimFromSource:!i&&path[i].trimFromSource});
   }
  }
  if(layer.borderEnabled)appendObjectBorder(out,layer,s,true,layer.threadCode??palette[col]??1,layer.threadHex||null);
 }
 for(let i=0;i<manual.length;i++){const stroke=manual[i];if(stroke.length<2)continue;const hh=s.width*(originalBounds.height/Math.max(.01,originalBounds.width));let pts=stroke.map(p=>({x:p.u*s.width,y:p.v*hh}));let from=out.length;makePathsToEvents([stitchManualPath(pts,s.lineStyle,s.lineWidth,Math.min(2.5,s.length),s.linePatterns)],s,s.width,hh,out);for(let n=from;n<out.length;n++)Object.assign(out[n],{orderKey:'manual:'+i,threadCode:stroke[0]?.threadCode??undefined,threadHex:stroke[0]?.threadHex||undefined});}
 appendTextEvents(out,s);return reorderStitchEvents(out);
}


// Stitch order is applied to actual needle commands before simulation and JEF export.
// Each order item retains all its internal paths; color changes are rebuilt across items.
let stitchOrderKeys=[],stitchOrderItems=[],stitchAutoKeys=[];
function stitchOrderLabel(key){
 const [kind,id]=String(key).split(':');
 if(kind==='shape')return `Artwork shape ${id}`;
 if(kind==='jef'){const L=jefLayers.find(v=>String(v.id)===id);return L?.name||`Imported stitch part ${id}`;}
 if(kind==='text')return `Text: ${(textLayers[+id]?.content||'Lettering').slice(0,30)}`;
 if(kind==='manual')return `Drawn stitch line ${+id+1}`;
 return 'Stitch part';
}
function reorderStitchEvents(input){
 const groups=new Map(),sequence=[];
 let colorIdx=0;const oldPalette=exportPalette.length?exportPalette.slice():[palette[0]??1];
 for(let i=0;i<input.length;i++){
  const e=input[i];
  if(e.type==='color'){colorIdx++;continue;}
  const key=e.orderKey||('misc:'+i);
  let g=groups.get(key);
  if(!g){g={key,name:stitchOrderLabel(key),events:[],thread:e.threadCode??oldPalette[Math.min(colorIdx,oldPalette.length-1)]??1,hex:e.threadHex||null};groups.set(key,g);sequence.push(key);}
  g.events.push(e);
 }
 stitchAutoKeys=sequence.slice();
 const valid=new Set(sequence);
 stitchOrderKeys=[...stitchOrderKeys.filter(k=>valid.has(k)),...sequence.filter(k=>!stitchOrderKeys.includes(k))];
 const desired=stitchOrderKeys.slice(),output=[];let thread=null;const newPalette=[],newHexes=[];
 stitchOrderItems=[];
 for(const key of desired){
  const g=groups.get(key);if(!g)continue;
  // Two different vector colours can share the nearest Janome code; they still need a thread stop.
  const threadKey=g.thread+'|'+(g.hex||'');
  if(thread!==threadKey){if(thread!==null)output.push({type:'color',x:0,y:0});newPalette.push(g.thread);newHexes.push(g.hex);thread=threadKey;}
  const begin=output.length;
  let stage=null,stops=0;
  for(const event of g.events){
   const role=event.role?.startsWith('applique-')?event.role:null;
   if(stage&&role&&stage!==role){
    output.push({type:'color',x:0,y:0,role});newPalette.push(g.thread);newHexes.push(g.hex);stops++;
   }
   stage=role||stage;
   output.push(event);
  }
  stitchOrderItems.push({stops,key:g.key,name:g.name,stitches:g.events.filter(e=>e.type==='stitch').length,events:g.events.length,previewEvents:g.events,thread:g.thread,begin});
 }
 exportPalette=newPalette.length?newPalette:[palette[0]??1];exportThreadHexes=newPalette.length?newHexes:[];
 if(document.getElementById('order-list'))renderOrderList();
 return output;
}
function moveOrderKey(key,delta){const i=stitchOrderKeys.indexOf(key),j=i+delta;if(i<0||j<0||j>=stitchOrderKeys.length)return;[stitchOrderKeys[i],stitchOrderKeys[j]]=[stitchOrderKeys[j],stitchOrderKeys[i]];queueRebuild();}
function moveOrderKeyTo(key,target){const i=stitchOrderKeys.indexOf(key),j=stitchOrderKeys.indexOf(target);if(i<0||j<0||i===j)return;stitchOrderKeys.splice(i,1);stitchOrderKeys.splice(j,0,key);queueRebuild();}