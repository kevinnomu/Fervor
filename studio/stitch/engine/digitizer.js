/* ---------- Image digitizer ----------
   Each ink region is traced to its outline in millimetres and sewn like a vector shape: the
   recipe (tatami, satin, running line) follows the shape, rows are chained into one continuous
   path, underlay sews first, and each region starts where the previous one ended. Connections
   stay inside the shape, so no stitch crosses empty fabric. */
// Trace the boundary of an ink region. ink(x,y) tests a pixel; toMm(x,y) maps a pixel corner.
function traceRings(ink,x0,y0,x1,y1,toMm,tol){
 const VW=x1-x0+3,key=(x,y)=>(y-y0+1)*VW+(x-x0+1),next=new Map();
 const add=(ax,ay,bx,by)=>{const k=key(ax,ay);let v=next.get(k);if(!v)next.set(k,v=[]);v.push(key(bx,by));};
 for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){if(!ink(x,y))continue;
  if(!ink(x,y-1))add(x,y,x+1,y);if(!ink(x+1,y))add(x+1,y,x+1,y+1);if(!ink(x,y+1))add(x+1,y+1,x,y+1);if(!ink(x-1,y))add(x,y+1,x,y);}
 const rings=[],px=k=>k%VW+x0-1,py=k=>Math.floor(k/VW)+y0-1;
 for(const [start,list] of next)while(list.length){const verts=[];let k=start,guard=0;
  // Where two pixels touch only at a corner, step across to the diagonal pixel (a left turn) so
  // the outline stays in one piece (8-connected, like the region itself) instead of splitting.
  let dx=0,dy=0;
  do{verts.push(k);const opts=next.get(k);if(!opts?.length)break;let pick=opts.length-1;
   if(opts.length>1&&(dx||dy)){let best=-9;opts.forEach((n,i)=>{const ex=px(n)-px(k),ey=py(n)-py(k),turn=ex===dy&&ey===-dx?2:ex===dx&&ey===dy?1:0;if(turn>best){best=turn;pick=i;}});}
   const n=opts.splice(pick,1)[0];dx=px(n)-px(k);dy=py(n)-py(k);k=n;}while(k!==start&&++guard<4e6);
  if(verts.length<4)continue;
  // Midpoints of the pixel edges turn staircases into straight lines; simplification does the rest.
  const pts=verts.map((v,i)=>{const w=verts[(i+1)%verts.length];return toMm((px(v)+px(w))/2,(py(v)+py(w))/2);});
  pts.push({...pts[0]});const ring=simplifyPath(pts,tol);if(ring.length>=4)rings.push(ring);}
 return rings;}
function ringArea(r){let a=0;for(let i=1;i<r.length;i++)a+=r[i-1].x*r[i].y-r[i].x*r[i-1].y;return a/2;}
const regionRingCache=new Map();
function objectRings(o,w,h){
 if(o.fvNodeRings)return o.fvNodeRings.map(r=>r.map(p=>({x:p.x*w,y:p.y*h})));
 const W=maskCanvas.width,H=maskCanvas.height,key=objectVersion+'|'+W+'x'+H+'|'+w.toFixed(3)+'|'+o.id;
 let rings=regionRingCache.get(key);
 if(!rings){if(regionRingCache.size>800)regionRingCache.clear();const [x0,y0,x1,y1]=o.bb,cell=w/W;
  rings=traceRings((x,y)=>x>=0&&y>=0&&x<W&&y<H&&componentMap[y*W+x]===o.id,x0,y0,x1,y1,(x,y)=>({x:(x/W-.5)*w,y:(y/H-.5)*h}),Math.min(.2,Math.max(.03,cell*.6)));
  regionRingCache.set(key,rings);}
 // Pinholes smaller than the noise filter are filled over; outlines (positive area) always stay.
 return rings.filter(r=>{const a=ringArea(r);return a>0?a>.005:-a>=Math.max(.1,smallArea*.5);});}
// Stitch settings shared by artwork shapes and lettering.
function regionOptions(s){const u=s.underlayType;
 return {solidCoverage:s.solidCoverage,patterns:s.patterns,stitch:Math.max(2,Math.min(7,s.length)),run:Math.max(1.2,Math.min(2.5,s.length)),underlay:u==='none'?false:u==='edge'||u==='tatami'?u:'auto',pull:s.pullComp,
  satinStep:s.satinStep,satinLimit:s.satinLimit,satinOverlap:s.satinOverlap,satinDirection:s.satinDirection,chain:s.seqConnect,maxLink:Math.max(4,s.seqMaxLink),
  cross:{on:!!s.crossEnabled,spacing:s.crossSpacing,angle:s.crossAngle,open:s.crossMode==='mesh'}};}
// Sew a traced shape. Explicit Satin keeps its stitch type when coverage needs several columns.
function sewRegion(rings,opt,recordRecipe){
 const A=Math.abs(fvArea(rings)),P=rings.reduce((t,r)=>t+fvRingLen(r),0),w=P?2*A/P:0;
 const pull=Math.min(opt.pull||0,Math.max(.05,w*.1));
 const base={solidCoverage:opt.solidCoverage,patterns:opt.patterns,startPoint:opt.startPoint,angle:opt.smartAngle?FervorAutoSew.angle(rings,opt.angle):opt.angle||0,spacing:opt.spacing,satinSpacing:opt.satinStep,satinMax:opt.satinLimit,satinOverlap:opt.satinOverlap,
  stitch:opt.stitch,run:opt.run,underlay:opt.underlay,pull,entry:opt.entry,ties:true,chain:opt.chain,maxLink:opt.maxLink};
 let style=opt.style||'auto',recipe;
 const explicitSatin=(window.FervorPatterns?.family(style)||style)==='satin'||['satin-outline','zigzag'].includes(style);
 if(w<.45&&style!=='triple'&&!explicitSatin&&!window.FervorPatterns?.types[style])style='outline';
 const cross=opt.cross||{},crossLayer=style==='crosshatch'||cross.on;
 const bb=fvBounds(rings.flat()),tiny=Math.max(bb.maxx-bb.minx,bb.maxy-bb.miny)<7;
 if(style==='auto'){
  recipe=tiny?{...base,type:'fill'}:fvAutoRecipe(rings,{...base,type:'fill',prefer:base.angle},opt.satinLimit,1);
  if(recipe.type==='fill')recipe.outline=true;
 }else if(explicitSatin){
  const direction=opt.satinDirection==='angle'?'angle':'auto';
  recipe={...base,type:style==='raised-satin'?style:'satin',direction,auto:direction==='angle'?'rows':undefined,
   satinSpacing:style==='zigzag'?Math.max(.85,opt.satinStep*2):opt.satinStep,
   outline:style==='satin-outline'};
 }else if(style==='outline'||style==='triple'||(style!=='fill'&&window.FervorPatterns?.types[style]))recipe={...base,type:style};
 else{
  recipe={...base,type:'fill',spacing:crossLayer&&cross.open?Math.max(opt.spacing,cross.spacing):opt.spacing};
  if(style==='fill-outline')recipe.outline=true;
 }
 if(crossLayer&&recipe.type==='fill')recipe.cross={spacing:cross.spacing||1,angle:cross.angle??90};
 if(recordRecipe)recordRecipe(recipe);
 if(explicitSatin||recipe.type==='satin')recipe.onSatin=({columns,splitSections})=>{satinColumns+=columns;satinSplits+=splitSections;};
 return fvBuildPaths({kind:'fill',rings},recipe);
}
function smartPaths(s,w,h,recordPart,copyIds){
 updateObjects();sequenceStats={joined:0,routeLength:0,perShapeJumps:0,crossObjectJumps:0};
 const W=maskCanvas.width,H=maskCanvas.height,mmSqPerPx=w*h/(W*H),items=[],shared=regionOptions(s);
 for(const o of objects){
  if(!o.enabled||o.count*mmSqPerPx<smallArea)continue;
  const c={x:(o.cx/W-.5)*w,y:(o.cy/H-.5)*h},ratio=(o.scale||100)/100,sx=ratio*(o.stretchX||1),sy=ratio*(o.stretchY||1);
  const move=p=>({x:c.x+(p.x-c.x)*sx+(o.dx||0),y:c.y+(p.y-c.y)*sy+(o.dy||0)});
  const rings=objectRings(o,w,h).map(r=>r.map(move));if(!rings.length)continue;
  const b=fvBounds(rings.flat());items.push({o,rings,move,center:{x:(b.minx+b.maxx)/2,y:(b.miny+b.maxy)/2}});
 }
 if(s.seqOrder==='reading')items.sort((a,b)=>Math.abs(a.center.y-b.center.y)<8?a.center.x-b.center.x:a.center.y-b.center.y);
 // Start at the hoop centre, then always sew the nearest remaining shape from where the last one ended.
 const output=[];let cur={x:0,y:0};
 while(items.length){let pick=0;
  if(s.seqOrder!=='reading'){let bd=Infinity;items.forEach((it,i)=>{const d=fvNearestOnRings(it.rings,cur)?.d??Infinity;if(d<bd){bd=d;pick=i;}});}
  const {o,rings,move}=items.splice(pick,1)[0];
  const borderOnly=o.borderEnabled&&o.borderOnly,style=o.style==='auto'?s.style:o.style,angle=o.style==='auto'?s.fillAngle:o.angle;
  let copyRecipe;const copying=copyIds?.has(o.id);
  const paths=borderOnly&&!copying?[]:sewRegion(rings,{...shared,satinStep:o.chatSatinStep??shared.satinStep,satinDirection:o.chatDirection??shared.satinDirection,patterns:{...shared.patterns,...o.patterns},style,angle,smartAngle:s.solidCoverage&&o.style==='auto'&&s.style==='auto'&&!s.fillAngle,spacing:o.spacing||s.spacing,entry:cur,startPoint:o.startPoint&&move({x:o.startPoint.x*w,y:o.startPoint.y*h})},copying?r=>{copyRecipe=structuredClone(r);}:null);
  if(copying){recordPart(o,rings,paths.slice(),copyRecipe);if(borderOnly)paths.length=0;}
  if(o.borderEnabled){
   const bw=Math.min(o.borderWidth||1.8,s.satinLimit,6);
   const edged=satinContourBorder(o,w,h,bw,o.borderStep||.36,o.borderPosition||'center',o.borderUnderlay!==false);
   const edge=o.borderPatterns||{};
   let at=paths.at(-1)?.at(-1)||(o.startPoint?move({x:o.startPoint.x*w,y:o.startPoint.y*h}):cur);
   for(const p of edged.paths){
    const ordered=fvRotateRing(p.map(move),at);
    const textured=p.borderTop?stitchPatterns.satinTexture([ordered],edge.satin,stitchPatterns.sizeFor('satin',edge.satinSize))[0]:ordered;
    const q=p.borderTop&&edge.relief&&edge.relief!=='none'?stitchPatterns.reliefOnRuns([textured],edge.relief,
     stitchPatterns.sizeFor('embossed',edge.reliefSize),Math.round(Math.max(1,Math.min(3,+edge.reliefPasses||2))),Number(edge.reliefAngle)||0)[0]:textured;
    paths.push(q);at=q.at(-1);
   }
  }
  for(const p of paths){p.ownerId=o.id;p.forceJump=true;}
  if(paths.length){output.push(...paths);cur=paths.at(-1).at(-1);}
 }
 let prev=null;for(const p of output){if(prev){if(prev.ownerId===p.ownerId)sequenceStats.perShapeJumps++;else sequenceStats.crossObjectJumps++;}prev=p;}
 return output;
}