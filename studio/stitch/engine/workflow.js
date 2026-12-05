/* ---------- Workflow stages and settings tabs ----------
   The markup is static (stitch/workspace.html). This only toggles visibility and state. */
let currentTab='design';
const WORKFLOW_GROUPS=[
 {id:'create',name:'Artwork',tabs:['design','layers','create'],next:['Next: how it sews','Choose how the fills and edges sew.','Stitches','stitches']},
 {id:'digitize',name:'Stitches',tabs:['stitches','borders','crosshatch','draw'],next:['Next: sewing order','Check what sews first and where the thread jumps.','Sequence','order']},
 {id:'arrange',name:'Sequence',tabs:['order','sequence'],next:['Next: the machine','Check hoop fit and export the JEF.','Export','tools']},
 {id:'finish',name:'Export',tabs:['tools','view','ai'],next:['Test on scrap fabric first','Sew on scrap fabric with the same stabilizer.','Order','order']}
];
const TAB_CONFIG=WORKFLOW_GROUPS.flatMap(g=>g.tabs.map(id=>({id,group:g.id})));
let stageMemory={create:'design',digitize:'stitches',arrange:'order',finish:'tools'};
function groupForTab(tab){return WORKFLOW_GROUPS.find(group=>group.tabs.includes(tab))||WORKFLOW_GROUPS[0];}
function switchStage(id){const stage=WORKFLOW_GROUPS.find(g=>g.id===id);if(stage)switchTab(stageMemory[id]||stage.tabs[0]);}
function updateWorkflowGuide(){
 const title=$('workflow-next-title'),desc=$('workflow-next-description'),button=$('workflow-next-button');
 if(!title||!button)return;
 const [heading,description,action,next]=groupForTab(currentTab).next;
 title.textContent=heading;desc.textContent=description;button.textContent=action+' →';button.onclick=()=>switchTab(next);
}
// Lettering lives in the Add tab and per-shape settings in Parts.
const TAB_ALIAS={text:'create',objects:'layers'};
function switchTab(name,focus=false){
 name=TAB_ALIAS[name]||name;
 if(!TAB_CONFIG.some(t=>t.id===name))return;
 currentTab=name;
 const stage=groupForTab(name);
 stageMemory[stage.id]=name;
 document.querySelectorAll('[data-pane]').forEach(el=>{el.hidden=el.dataset.pane!==name;});
 document.querySelectorAll('[data-tab]').forEach(el=>{
  const active=el.dataset.tab===name;
  el.hidden=el.dataset.group!==stage.id;
  el.setAttribute('aria-selected',String(active));el.tabIndex=active?0:-1;
 });
 document.querySelectorAll('#stitch-lab [data-stage],.sl-flyout [data-stage],.sl-commands [data-stage]').forEach(el=>{const active=el.dataset.stage===stage.id;el.setAttribute('aria-pressed',String(active));el.classList.toggle('current',active);});
 if(name==='borders')syncBorderControls();if(name==='layers')refreshLayerList();if(name==='order')renderOrderList();
 if(name==='ai')aiSettingsSummary();
 syncPartReview();updateWorkflowGuide();
 if(focus)document.querySelector(`[data-tab="${name}"]`)?.focus();
}
function initializeTabs(){
 document.querySelectorAll('#stitch-lab [data-stage],.sl-flyout [data-stage],.sl-commands [data-stage]').forEach(b=>b.addEventListener('click',()=>switchStage(b.dataset.stage)));
 const tabs=document.querySelectorAll('[data-tab]');
 tabs.forEach(b=>b.addEventListener('click',()=>switchTab(b.dataset.tab)));
 tabs[0]?.parentElement?.addEventListener('keydown',e=>{
  if(!['ArrowRight','ArrowLeft'].includes(e.key))return;
  const current=groupForTab(currentTab).tabs,index=current.indexOf(currentTab);
  switchTab(current[(index+(e.key==='ArrowRight'?1:-1)+current.length)%current.length],true);e.preventDefault();
 });
 switchTab('design');
}

function outlineObject(o,w,h,maxLen){
 if(o.fvNodeRings)return objectRings(o,w,h).map(r=>fvResample(r,maxLen));
 let W=maskCanvas.width,H=maskCanvas.height,cell=w/W;
 const [x0,y0,x1,y1]=o.bb, ink=(x,y)=>x>=0&&y>=0&&x<W&&y<H&&componentMap[y*W+x]===o.id;
 let edges=new Map();const key=(a,b)=>a+','+b;
 function add(x,y,nx,ny){let k=key(x,y),v=edges.get(k)||[];v.push([nx,ny]);edges.set(k,v);}
 for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
  if(!ink(x,y))continue;
  if(!ink(x,y-1))add(x,y,x+1,y);
  if(!ink(x+1,y))add(x+1,y,x+1,y+1);
  if(!ink(x,y+1))add(x+1,y+1,x,y+1);
  if(!ink(x-1,y))add(x,y+1,x,y);
 }
 let paths=[];
 for(let [k,unused] of edges){
  while((edges.get(k)||[]).length){let [sx,sy]=k.split(',').map(Number),x=sx,y=sy,pts=[],n=0;
   do {pts.push({x:(x/W-.5)*w,y:(y/H-.5)*h});let opts=edges.get(key(x,y));if(!opts||!opts.length)break;[x,y]=opts.pop();n++;}while((x!==sx||y!==sy)&&n<W*H*4);
   if(pts.length<5)continue;pts.push(pts[0]);let smooth=simplifyPath(pts,.18),res=[smooth[0]];
   for(let i=1;i<smooth.length;i++)res.push(...interpolated(smooth[i-1],smooth[i],maxLen));paths.push(res);
  }
 }
 return paths;
}
/* Satin edging: sample each directed contour and lay alternating penetrations
   on the opposite sides of the boundary. These are physical zigzag stitch paths,
   not a drawn outline. Each polygon edge is directed with the black area on the
   screen-right side, including hole boundaries. */
function sampleClosedContour(path,spacing){
 const src=path.filter(p=>Number.isFinite(p.x)&&Number.isFinite(p.y));
 if(src.length<3)return [];
 const poly=src.slice();if(dist(poly[0],poly.at(-1))>.001)poly.push(poly[0]);
 const segments=[],lengths=[];let total=0;
 for(let i=1;i<poly.length;i++){const d=dist(poly[i-1],poly[i]);if(d<.0001)continue;segments.push([poly[i-1],poly[i],d]);total+=d;lengths.push(total);}
 const n=Math.min(6500,Math.max(4,Math.ceil(total/Math.max(.30,spacing))));
 if(!Number.isFinite(total)||total<1||n<4)return [];
 const sampled=[];let edge=0,previous=0;
 for(let i=0;i<n;i++){
  const at=i*total/n;while(edge<segments.length-1&&lengths[edge]<at){previous=lengths[edge];edge++;}
  const [a,b,len]=segments[edge],f=Math.min(1,Math.max(0,(at-previous)/len));
  sampled.push({x:a.x+(b.x-a.x)*f,y:a.y+(b.y-a.y)*f});
 }
 return sampled;
}
function satinContourBorder(o,w,h,width,advance,placement,addUnderlay){
 return satinBorderOnRings(outlineObject(o,w,h,1.4),width,advance,placement,addUnderlay);
}
function satinBorderOnRings(contours,width,advance,placement,addUnderlay){
 const paths=[];
 let skipped=0;
 const cWidth=Math.max(.6,Math.min(width,6)),step=Math.max(.30,advance);
 const inner=placement==='inside'?cWidth:placement==='outside'?0:cWidth/2;
 const outer=placement==='inside'?0:placement==='outside'?-cWidth:-cWidth/2;
 for(const boundary of contours){
  const points=sampleClosedContour(boundary,step),n=points.length;
  if(n<4){skipped++;continue;}
  // Centerline underlay is sewn before the cover stitches.
  const normalAt=(i)=>{const p=points[(i-1+n)%n],q=points[(i+1)%n],dx=q.x-p.x,dy=q.y-p.y,l=Math.hypot(dx,dy)||1;return {x:-dy/l,y:dx/l};};
  const move=(p,normal,d)=>({x:p.x+normal.x*d,y:p.y+normal.y*d});
  if(addUnderlay){
   const track=[],underlayStep=Math.max(1,Math.round(2.2/step));
   for(let i=0;i<n;i+=underlayStep)track.push(move(points[i],normalAt(i),(inner+outer)/2));
   if(track.length>=3){track.push({...track[0]});paths.push(track);}
  }
  const stitches=[];
  for(let i=0;i<n;i++){const p=points[i],normal=normalAt(i);
   stitches.push(move(p,normal,inner),move(p,normal,outer));
  }
  if(stitches.length>=8){stitches.push({...stitches[0]});stitches.borderTop=true;paths.push(stitches);}else skipped++;
 }
 return {paths,skipped};
}

function reinforceRun(points){if(points.length<2)return points;const out=[points[0]];
 for(let i=1;i<points.length;i++)out.push(points[i],points[i-1],points[i]);return out;}
function stitchManualPath(points,style,width,length,patterns={}){
 if(points.length<2)return points;
 const base=[points[0]];
 for(let i=1;i<points.length;i++)base.push(...interpolated(points[i-1],points[i],style==='zigzag'?.55:length));
 const family=stitchPatterns.family(style),pattern=patterns[family],repeat=stitchPatterns.sizeFor(family,patterns[family+'Size']);
 let path=base;
 if(style==='zigzag'){
  const spans=base.map((p,i)=>{
   const prev=base[Math.max(0,i-1)],next=base[Math.min(base.length-1,i+1)],dx=next.x-prev.x,dy=next.y-prev.y,n=Math.hypot(dx,dy)||1,side=i%2?1:-1;
   return {x:p.x-side*dy/n*width/2,y:p.y+side*dx/n*width/2};
  });
  path=stitchPatterns.satinTexture([spans],pattern,repeat)[0];
 }else path=stitchPatterns.accentRun([style==='triple'?reinforceRun(base):base],pattern,repeat)[0];
 if(patterns.relief&&patterns.relief!=='none')path=stitchPatterns.reliefOnRuns([path],patterns.relief,
  stitchPatterns.sizeFor('embossed',patterns.reliefSize),Math.round(Math.max(1,Math.min(3,+patterns.reliefPasses||2))),Number(patterns.reliefAngle)||0)[0];
 return path;
}