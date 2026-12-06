function fvLabMeshRings(L){const k=L.fvSource.physical?nomuLayerScale():1,c=L.center||{x:0,y:0};const map=p=>({x:(c.x+(p.x-c.x)*(L.scaleX||1))*k,y:(c.y+(p.y-c.y)*(L.scaleY||1))*k});return L.fvSource.curves?L.fvSource.curves.map(q=>fvFlattenVectorContour(q,map)):L.fvSource.rings.map(r=>r.map(map));}
function fvMedialSatin(rings,{spacing,max,pull=0,underlay='none'}){
 let mesh;try{mesh=fvMath.triangulate(rings);}catch{return null;}if(!mesh.converged)return null;
 const sk=fvMath.skeleton(mesh),top=[],lower=[];
 // Cross sections normal to each sampled interior branch. Split at graph
 // junctions; only accept columns which remain inside the original region.
 for(const branch of sk.branches){const poly=branch.map(i=>sk.nodes[i]);if(fvRingLen(poly)<1.1)continue;
  const line=fvResample(poly,Math.max(.18,spacing/2),false),pairs=[];
  function flush(){if(pairs.length>=3){const station=fvRailStations(pairs,spacing/2,false),path=fvRailZigzag(station,max-.16,false);if(path.length>3&&fvTravelClear(rings,path,.04)){top.push(path);if(underlay!=='none')lower.push(fvResample(pairs.map(q=>({x:(q.a.x+q.b.x)/2,y:(q.a.y+q.b.y)/2})),1.8,true));}}pairs.length=0;}
  for(let i=0;i<line.length;i++){const p=line[i],a=line[Math.max(0,i-1)],b=line[Math.min(line.length-1,i+1)],l=fvDist(a,b);if(l<.01){flush();continue;}const nx=-(b.y-a.y)/l,ny=(b.x-a.x)/l,extent=max*2;
   const clips=fvClipSegment({x:p.x-nx*extent,y:p.y-ny*extent},{x:p.x+nx*extent,y:p.y+ny*extent},rings);
   const hit=clips.find(([u,v])=>Math.abs(fvDist(u,p)+fvDist(v,p)-fvDist(u,v))<.001);
   if(!hit||fvDist(hit[0],hit[1])>max-.3||fvDist(hit[0],hit[1])<.35){flush();continue;}
   const q={a:hit[0],b:hit[1]};if(pairs.length){const old=pairs.at(-1);if(fvDist(q.a,old.a)+fvDist(q.b,old.b)>fvDist(q.a,old.b)+fvDist(q.b,old.a))[q.a,q.b]=[q.b,q.a];}
   pairs.push(q);
  }flush();
 }
 if(!top.length)return null;
 // Reject sparse skeleton-derived candidates before exposing them to the
 // higher-level optimizer. Junction regions often need the scanline engine.
 const m=fvLabMeasure(top,rings,{spacing,pull},fvFabricProfiles.woven);
 return m.coverage>=.96&&m.invalid===0?{top,underlay:lower,columns:top.length,splitSections:0}:null;
}
function fvAdvancedCompiler(panel,el,report){
 const advanced=document.createElement('details');advanced.innerHTML='<summary>Advanced geometry & fabric</summary><p style="font-size:11px">Inspect a selected editable shape. Exact route search is bounded; fabric model is a small-strain estimate.</p><button type="button" data-advanced="mesh">Analyze constrained mesh</button><button type="button" data-advanced="route">Analyze exact skeleton route</button><label>Warp stiffness (N/mm) <input data-advanced="warp" type="number" min=".1" step=".1" value="8"></label><label>Weft stiffness (N/mm) <input data-advanced="weft" type="number" min=".1" step=".1" value="5"></label><label>Shear stiffness (N/mm) <input data-advanced="shear" type="number" min=".05" step=".1" value="2"></label><label>Effective thread force (N) <input data-advanced="tension" type="number" min="0" max=".3" step=".005" value=".015"></label><button type="button" data-advanced="simulate">Simulate fabric</button><canvas data-advanced="view" width="330" height="210" style="width:100%;display:block;margin:8px 0;background:#f6f5f2"></canvas><output data-advanced="status" style="display:block;white-space:pre-line;font-size:11px"></output>';
 panel.append(advanced);const e=k=>advanced.querySelector('[data-advanced="'+k+'"]'),status=s=>e('status').textContent=s,canvas=e('view'),ctx=canvas.getContext('2d');
 function pick(){const layers=fvLabLayers();if(layers.length!==1)throw Error('Select exactly one editable filled object.');return layers[0];}
 function draw(vertices,triangles,edges=[],route=[],displacements=[],strains=[]){
  const bb=fvBounds(vertices),scale=Math.min((canvas.width-20)/Math.max(.001,bb.maxx-bb.minx),(canvas.height-20)/Math.max(.001,bb.maxy-bb.miny)),pt=p=>({x:(p.x-bb.minx)*scale+10,y:(p.y-bb.miny)*scale+10});ctx.clearRect(0,0,canvas.width,canvas.height);
  const line=(a,b)=>{a=pt(a);b=pt(b);ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();};
  const max=Math.max(.001,...strains);for(let i=0;i<triangles.length;i++){const t=triangles[i],p=t.map(j=>{const a=vertices[j],u=displacements[j]||{x:0,y:0};return pt({x:a.x+u.x*5,y:a.y+u.y*5});});ctx.beginPath();ctx.moveTo(p[0].x,p[0].y);ctx.lineTo(p[1].x,p[1].y);ctx.lineTo(p[2].x,p[2].y);ctx.closePath();if(strains.length){ctx.fillStyle='rgba(199,75,36,'+(.08+.65*strains[i]/max)+')';ctx.fill();}ctx.strokeStyle='#b9b7b1';ctx.lineWidth=.6;ctx.stroke();}
  ctx.strokeStyle='#252525';ctx.lineWidth=1;for(const [a,b] of edges)line(a,b);
  ctx.strokeStyle='#356b9b';ctx.lineWidth=1.8;for(let i=1;i<route.length;i++)line(route[i-1],route[i]);
 }
 function analyze(route){const rings=fvLabMeshRings(pick()),mesh=fvMath.triangulate(rings),sk=fvMath.skeleton(mesh);if(!mesh.converged)throw Error('Delaunay edge flips did not converge within limit.');
  const lines=sk.edges.map(q=>[sk.nodes[q.a],sk.nodes[q.b]]);let result=null;if(route)result=fvMath.postman(sk.nodes,sk.edges);
  draw(mesh.vertices,mesh.triangles,lines,result?result.route.map(i=>sk.nodes[i]):[]);
  status(mesh.vertices.length+' vertices · '+mesh.triangles.length+' triangles · '+mesh.constraints.length+' boundary constraints\n'+sk.branches.length+' approximate skeleton branches'+(result?'\nExact closed route: '+result.cost.toFixed(2)+' mm; repeated distance '+result.extra.toFixed(2)+' mm · '+result.odd+' odd nodes':''));
 }
 function guarded(fn){return()=>{try{fn();}catch(error){status(error.message);}};}
 e('mesh').onclick=guarded(()=>analyze(false));e('route').onclick=guarded(()=>analyze(true));
 e('simulate').onclick=guarded(()=>{const L=pick(),k=L.fvSource.physical?nomuLayerScale():1,paths=L.paths.map(r=>r.map(p=>({...p,x:p.x*k,y:p.y*k}))),num=id=>e(id).valueAsNumber;
  const model=fvMath.membrane(paths,{warp:num('warp'),weft:num('weft'),shear:num('shear'),tension:num('tension')});
  draw(model.vertices,model.triangles,[],[],model.displacements,model.strains);status('Linear elastic membrane · display 5× displacement\nPeak displacement '+model.maxDisplacement.toFixed(4)+' mm · peak strain '+(model.maxStrain*100).toFixed(2)+'%\n'+(model.converged?'Solver converged':'Solver not converged')+' · assumed stiffness, fixed rectangular clamp; not a calibrated puckering prediction.');
 });
}
/* FERVOR compiler lab — independent bounded geometric optimization.
   No external embroidery engine code. All physical metrics are estimates. */
const fvFabricProfiles={
 'structured-cap':{spacing:.40,satin:.36,length:2.8,pull:.22,underlay:'auto',strain:1.3,backing:'Cap backing'},
 woven:{spacing:.38,satin:.32,length:3.2,pull:.17,underlay:'auto',strain:1,backing:'Tear-away; verify with a sample'},
 knit:{spacing:.42,satin:.36,length:3.0,pull:.30,underlay:'auto',strain:1.7,backing:'Cut-away'},
 fleece:{spacing:.42,satin:.36,length:3.0,pull:.36,underlay:'tatami',strain:1.5,backing:'Cut-away and topping'}
};
const fvLabWeights={quality:[1,2,1,5,8,4],balanced:[2,4,2,4,5,3],speed:[5,6,3,3,4,2]};
const fvDist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const fvMedian=a=>{const b=a.slice().sort((x,y)=>x-y);return b.length?b[Math.floor(b.length/2)]:0;};
// Minimum-cost acyclic path cover over feasible endpoint connections.
// Each end can be linked once. Never add a needle movement through a hole.
function fvRouteGraph(paths,rings,start,cap,maxLink,covered=false,pull=0){
 if(paths.length<2||paths.length>180)return fvSatinTravel(paths,rings,start,cap,true,maxLink,covered,pull);
 const n=paths.length,ends=paths.flatMap(p=>[p[0],p.at(-1)]),edges=[],adj=new Map();
 for(let a=0;a<ends.length;a++){const nearby=[];for(let b=0;b<ends.length;b++){if((a>>1)===(b>>1))continue;const d=fvDist(ends[a],ends[b]);if(d<=maxLink)nearby.push({b,d});}
  nearby.sort((x,y)=>x.d-y.d);
  for(const {b} of nearby.slice(0,5)){if(b===a||edges.some(e=>e.a===Math.min(a,b)&&e.b===Math.max(a,b)))continue;
   const i=Math.min(a,b),j=Math.max(a,b),via=fvConnect(ends[i],ends[j],rings,1.8,maxLink,covered,pull,Math.min(cap,1.8));
   if(via){const cost=fvRingLen([ends[i],...via.points,ends[j]]);edges.push({a:i,b:j,via,cost});}
  }
 }
 edges.sort((x,y)=>x.cost-y.cost||x.a-y.a||x.b-y.b);
 const parent=Array.from({length:n},(_,i)=>i);
 const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
 for(const edge of edges){const a=edge.a>>1,b=edge.b>>1;if(adj.has(edge.a)||adj.has(edge.b)||root(a)===root(b))continue;parent[root(a)]=root(b);adj.set(edge.a,edge);adj.set(edge.b,edge);}
 const seen=new Set(),out=[];let cursor=start;
 while(seen.size<n){let best=-1,dist=Infinity;
  for(let i=0;i<ends.length;i++){if(seen.has(i>>1)||adj.has(i))continue;const d=cursor?fvDist(ends[i],cursor):i;if(d<dist){best=i;dist=d;}}
  if(best<0)break;
  const first=paths[best>>1],path=best%2?fvReversePath(first):first.slice();let end=best^1;seen.add(best>>1);
  while(adj.has(end)){const e=adj.get(end),next=e.a===end?e.b:e.a;if(seen.has(next>>1))break;
   const p=next%2?fvReversePath(paths[next>>1]):paths[next>>1];
   const points=e.a===end?e.via.points:e.via.points.slice().reverse();
   fvAppendTravel(path,p,{points,role:e.via.role});seen.add(next>>1);end=next^1;
  }
  out.push(path);cursor=path.at(-1);
 }
 for(let i=0;i<n;i++)if(!seen.has(i))out.push(paths[i].slice());
 return out;
}
// Clip a line segment against every polygon boundary, including holes.
function fvClipSegment(a,b,rings){
 const dx=b.x-a.x,dy=b.y-a.y,t=[0,1];
 for(const r of rings)for(let i=1;i<r.length;i++){const p=r[i-1],q=r[i],ux=q.x-p.x,uy=q.y-p.y,den=dx*uy-dy*ux;
  if(Math.abs(den)<1e-10)continue;const x=p.x-a.x,y=p.y-a.y,k=(x*uy-y*ux)/den,j=(x*dy-y*dx)/den;
  if(k>1e-8&&k<1-1e-8&&j>=0&&j<=1)t.push(k);
 }
 t.sort((a,b)=>a-b);const out=[],point=k=>({x:a.x+dx*k,y:a.y+dy*k});
 for(let i=1;i<t.length;i++)if(t[i]-t[i-1]>1e-8&&fvInside(rings,point((t[i]+t[i-1])/2)))out.push([point(t[i-1]),point(t[i])]);
 return out;
}
// Analytic, divergence-free wave field: dy/dx = A*k*cos(k*x).
// This is a user-directed texture, not a general arbitrary-field solver.
function fvFlowFill(rings,angle,spacing,stitch,amplitude=2,wavelength=18,start=null,chain=true,maxLink=14){
 if(!rings.length)return [];const a=angle*Math.PI/180,c=Math.cos(a),s=Math.sin(a),rot=p=>({x:p.x*c+p.y*s,y:-p.x*s+p.y*c}),back=p=>({x:p.x*c-p.y*s,y:p.x*s+p.y*c});
 const R=rings.map(r=>r.map(rot)),bb=fvBounds(R.flat()),A=Math.max(0,Math.min(8,amplitude)),k=2*Math.PI/Math.max(6,wavelength);
 const dx=Math.min(1,Math.sqrt(.08/Math.max(.0001,A*k*k))),count=Math.ceil((bb.maxx-bb.minx)/dx);
 const rowCount=Math.ceil((bb.maxy-bb.miny+2*A)/spacing);if(count*rowCount>1600000)throw Error('Flow field exceeds the interactive geometry limit. Increase spacing or reduce size.');
 const out=[];
 for(let j=0;j<rowCount;j++){const y=bb.miny-A+(j+.5)*spacing;let run=[];
  const point=x=>({x,y:y+A*Math.sin(k*(x-bb.minx))});
  function flush(){if(run.length>1){let p=run[0],path=[p];for(let i=1;i<run.length;i++){const q=run[i],next=run[i+1];if(next&&fvDist(p,next)<=stitch&&fvTravelClear(R,[p,next],.01)&&Math.abs((q.x-p.x)*(next.y-p.y)-(q.y-p.y)*(next.x-p.x))/Math.max(.001,fvDist(p,next))<.035)continue;path.push(q);p=q;}if(path.length>1)out.push(path.map(back));}run=[];}
  for(let i=0;i<count;i++){const p=point(bb.minx+i*(bb.maxx-bb.minx)/count),q=point(bb.minx+(i+1)*(bb.maxx-bb.minx)/count),pieces=fvClipSegment(p,q,R);if(!pieces.length){flush();continue;}
   for(const [u,v] of pieces){if(run.length&&fvDist(run.at(-1),u)>1e-6)flush();if(!run.length)run.push(u);run.push(v);}
  }flush();
 }
 return chain?fvRouteGraph(out,rings,start,stitch,maxLink,false,0):out;
}
function fvLabMeasure(paths,rings,recipe,profile){
 const bb=fvBounds(rings.flat()),pitch=Math.max(.25,Math.min(.7,recipe.spacing||.38)),step=Math.max(.5,Math.sqrt(Math.max(1,(bb.maxx-bb.minx)*(bb.maxy-bb.miny))/1800));
 const samples=[],index=new Map(),key=(x,y)=>x+','+y;
 for(let y=bb.miny+step/2;y<bb.maxy;y+=step)for(let x=bb.minx+step/2;x<bb.maxx;x+=step)if(fvInside(rings,{x,y})){const p={x,y,d:Infinity,hits:0};samples.push(p);index.set(key(Math.floor(x/step),Math.floor(y/step)),p);}
 let length=0,jumps=0,jumpLength=0,count=0,max=0,invalid=0,turn=0,previous=null;const speed=Math.max(100,Math.min(1200,Number(typeof $==='function'&&$('sim-machine-speed')?.value)||600));
 for(const path of paths){if(!path.length)continue;if(previous){jumps++;jumpLength+=fvDist(previous,path[0]);}count+=path.length;
  for(let i=1;i<path.length;i++){const a=path[i-1],b=path[i],d=fvDist(a,b);length+=d;max=Math.max(max,d);if(!Number.isFinite(d)||d>8.001)invalid++;
   if(!fvTravelClear(rings,[a,b],Math.max(.22,(recipe.pull||0)+.15)))invalid++;
   if(i>1){const z=path[i-2],u=fvDist(z,a)*d;if(u>1e-8)turn+=1-((a.x-z.x)*(b.x-a.x)+(a.y-z.y)*(b.y-a.y))/u;}
   const n=Math.max(1,Math.ceil(d/(step*.45)));
   for(let j=0;j<=n;j++){const x=a.x+(b.x-a.x)*j/n,y=a.y+(b.y-a.y)*j/n,ix=Math.floor(x/step),iy=Math.floor(y/step);
    for(let oy=-1;oy<=1;oy++)for(let ox=-1;ox<=1;ox++){const p=index.get(key(ix+ox,iy+oy));if(p){const vx=b.x-a.x,vy=b.y-a.y,f=Math.max(0,Math.min(1,((p.x-a.x)*vx+(p.y-a.y)*vy)/Math.max(1e-9,d*d)));p.d=Math.min(p.d,Math.hypot(p.x-a.x-f*vx,p.y-a.y-f*vy));if(Math.hypot(p.x-x,p.y-y)<step*.5)p.hits++;}}
   }
  }previous=path.at(-1);
 }
 const tolerance=Math.max(pitch*.8,.22),coverage=samples.length?samples.filter(p=>p.d<=tolerance).length/samples.length:0;
 const avg=samples.reduce((t,p)=>t+Math.min(p.hits,50),0)/Math.max(1,samples.length);
 const variation=Math.sqrt(samples.reduce((t,p)=>t+(Math.min(p.hits,50)-avg)**2,0)/Math.max(1,samples.length))/Math.max(1,avg);
 return {seconds:count/(speed/60)+jumps*2+jumpLength/40,jumps,length,density:variation,error:1-coverage,strain:(length/Math.max(1,samples.length*step*step)+turn/Math.max(1,count))*profile.strain,coverage,invalid,count,max};
}
const fvLabStorage='fervor-stitch-calibration-v1';
function fvLabRecords(){try{const x=JSON.parse(localStorage.getItem(fvLabStorage)||'[]');return Array.isArray(x)?x:[];}catch{return [];}}
function fvLabProfile(fabric){const p={...(fvFabricProfiles[fabric]||fvFabricProfiles.woven)},records=fvLabRecords().filter(r=>r.fabric===fabric&&r.breaks===0&&r.rating>=3&&r.expected>0);
 p.posterior=fvMath.posterior(p.pull,records);p.pull=p.posterior.mean;
 return p;
}
function fvLabLayers(){const selected=selectedPartRecords().filter(p=>p.kind==='jef'&&p.L.fvSource?.kind==='fill'&&p.L.fvRecipe).map(p=>p.L);return selectedPartRecords().length?selected:jefLayers.filter(L=>!L.hidden&&L.fvSource?.kind==='fill'&&L.fvRecipe);}
function fvLabCandidates(L,objective,fabric,flow=null){
 const profile=fvLabProfile(fabric),scale=L.fvSource.physical?nomuLayerScale():1,sx=L.scaleX||1,sy=L.scaleY||1,center=L.center||{x:0,y:0};
 const map=p=>({x:(center.x+(p.x-center.x)*sx)*scale,y:(center.y+(p.y-center.y)*sy)*scale});
 const source={...L.fvSource,rings:L.fvSource.curves?L.fvSource.curves.map(q=>fvFlattenVectorContour(q,map)):L.fvSource.rings.map(r=>r.map(map))};
 if(source.oval||source.frame||source.nomuProfile||L.fvRecipe.nomuReference||L.borderOnly)return null;
 const base={...L.fvRecipe,onSatin:undefined,startPoint:L.fvRecipe.startPoint&&map(L.fvRecipe.startPoint),entry:undefined};
 if(L.authoredStitches||!['fill','satin','raised-satin'].includes(base.type)||base.cross||base.outline||base.patterns?.satin||base.patterns?.fill&&base.patterns.fill!=='solid')return null;
 const candidates=[base],angles=[base.angle||0,(base.angle||0)+30,(base.angle||0)+60,(base.angle||0)+90];
 for(const angle of angles){const p={...base,angle:angle%180,chain:true,maxLink:Math.min(24,base.maxLink||14),pull:profile.pull,underlay:profile.underlay,stitch:profile.length};
  if(flow)candidates.push({...p,type:'fill',flow,spacing:profile.spacing});
  else if(base.type==='fill')for(const spacing of [profile.spacing,Math.max(.25,profile.spacing-.04)])candidates.push({...p,spacing});
  else {candidates.push({...p,satinSpacing:profile.satin,direction:'auto'});if(base.type==='satin')candidates.push({...p,satinSpacing:profile.satin,direction:'medial'});}
 }
 const measurements=[],stats={...sequenceStats};
 try{for(let i=0;i<candidates.length;i++){try{const recipe=candidates[i],paths=fvBuildPaths(source,recipe),m=fvLabMeasure(paths,source.rings,recipe,profile);if(paths.length&&m.count<400000)measurements.push({recipe,m,baseline:i===0});}catch{}}}
 finally{Object.assign(sequenceStats,stats);}
 const baseline=measurements.find(m=>m.baseline);if(!baseline)return null;
 const minCoverage=Math.min(.96,baseline.m.coverage),valid=measurements.filter(x=>!x.m.invalid&&x.m.coverage>=minCoverage&&(!flow||x.recipe.flow));if(!valid.length)return {baseline:baseline.m,selected:null};
 const weights=fvLabWeights[objective]||fvLabWeights.balanced,keys=['seconds','jumps','length','density','error','strain'];
 for(const x of valid)x.score=keys.reduce((sum,k,i)=>sum+weights[i]*x.m[k]/Math.max(k==='error'?.03:1e-4,baseline.m[k],k==='jumps'?1:0),0);
 valid.sort((a,b)=>a.score-b.score);const winner=valid[0],recipe={...winner.recipe};delete recipe.onSatin;
 // Persist recipe in source-local units, not the temporary measurement frame.
 recipe.startPoint=L.fvRecipe.startPoint;recipe.entry=L.fvRecipe.entry;
 return {baseline:baseline.m,selected:winner.m,recipe,count:measurements.length,score:winner.score};
}
function fvMountCompilerLab(){
 const host=$('panel-stitches');if(!host||$('fv-compiler-lab'))return;
 const panel=document.createElement('details');panel.id='fv-compiler-lab';panel.open=true;panel.style.cssText='border:1px solid currentColor;border-radius:8px;margin:8px 0;padding:10px;display:block';
 panel.innerHTML='<summary style="font-weight:700;cursor:pointer">Stitch Lab · Compiler</summary><p style="font-size:12px;opacity:.8">Compare feasible stitch plans before committing. Select editable fill objects, or leave selection empty to evaluate eligible objects.</p><label>Priority <select data-lab="objective"><option value="balanced">Balanced</option><option value="quality">Visual quality</option><option value="speed">Production speed</option></select></label><div style="display:flex;flex-wrap:wrap;gap:5px;margin:8px 0"><button type="button" data-lab="optimize">Optimize selected</button><button type="button" data-lab="fabric">Apply fabric profile</button></div><details><summary>Directional flow</summary><p style="font-size:11px">Waved direction field; editable recipe.</p><label>Amplitude (mm) <input data-lab="amplitude" type="number" min="0" max="8" step=".5" value="2"></label><label>Wavelength (mm) <input data-lab="wavelength" type="number" min="6" max="80" value="18"></label><button type="button" data-lab="flow">Generate flow fill</button></details><output data-lab="report" style="display:block;white-space:pre-line;font-size:12px;margin:8px 0" aria-live="polite"></output><details><summary>Physical sew-out calibration</summary><p style="font-size:11px">Record a measured test on the current fabric. Only successful tests adjust the proposed pull compensation. Saved on this device.</p><label>Expected width (mm) <input data-lab="expected" type="number" min=".1" step=".1"></label><label>Actual width (mm) <input data-lab="actual" type="number" min=".1" step=".1"></label><label>Thread / weight <input data-lab="thread" type="text" placeholder="e.g. polyester 40 wt"></label><label>Backing <input data-lab="backing" type="text" placeholder="e.g. 2 layers tear-away"></label><label>Thread breaks <input data-lab="breaks" type="number" min="0" step="1" value="0"></label><label>Coverage rating <select data-lab="rating"><option value="5">5 · Excellent</option><option value="4">4 · Good</option><option value="3">3 · Acceptable</option><option value="2">2 · Poor</option><option value="1">1 · Failed</option></select></label><button type="button" data-lab="record">Record test</button><button type="button" data-lab="clear">Clear calibration</button><output data-lab="cal" style="display:block;font-size:11px"></output></details>';
 host.prepend(panel);const el=k=>panel.querySelector('[data-lab="'+k+'"]'),report=msg=>el('report').textContent=msg;
 fvAdvancedCompiler(panel,el,report);
 const fabric=()=>$('fabric-type').value;
 const refresh=()=>{const p=fvLabProfile(fabric());el('cal').textContent=fvLabRecords().filter(r=>r.fabric===fabric()).length+' recorded tests · proposed pull '+p.pull.toFixed(2)+' mm · 95% model interval '+p.posterior.low.toFixed(2)+'–'+p.posterior.high.toFixed(2)+' mm · '+p.backing;};refresh();
 $('fabric-type').addEventListener('change',refresh);
 el('record').onclick=()=>{const expected=el('expected').valueAsNumber,actual=el('actual').valueAsNumber,breaks=el('breaks').valueAsNumber,rating=+el('rating').value;
  if(!(expected>0&&actual>0&&Number.isInteger(breaks)&&breaks>=0)){report('Enter valid measured widths and thread breaks.');return;}
  const records=fvLabRecords();records.push({fabric:fabric(),expected,actual,breaks,rating,thread:el('thread').value.trim().slice(0,120),backing:el('backing').value.trim().slice(0,120),appliedPull:Number($('pull-comp').value),speed:Number($('sim-machine-speed')?.value)||600,date:new Date().toISOString(),settings:getSettings()});try{localStorage.setItem(fvLabStorage,JSON.stringify(records.slice(-300)));refresh();report('Sew-out recorded.');}catch{report('Calibration storage unavailable.');}
 };
 el('clear').onclick=()=>{if(!confirm('Clear all locally recorded sew-out calibration?'))return;localStorage.removeItem(fvLabStorage);refresh();};
 el('fabric').onclick=()=>{const p=fvLabProfile(fabric());captureLayerUndo();UI.spacing.value=p.spacing;UI.length.value=p.length;$('satin-step').value=p.satin;$('pull-comp').value=p.pull;$('underlay-type').value=p.underlay;
  for(const L of fvLabLayers()){if(L.authoredStitches||L.fvSource.nomuProfile||L.fvRecipe.nomuReference)continue;Object.assign(L.fvRecipe,{spacing:p.spacing,satinSpacing:p.satin,stitch:p.length,pull:p.pull,underlay:p.underlay});fvRegenerateLayer(L);}
  updateNumbers();queueRebuild();report('Fabric starting profile applied. Confirm on a physical swatch.');};
 const optimize=async flow=>{const layers=fvLabLayers();if(!layers.length){report('Select an editable filled shape. Imported finished needle paths are not optimized.');return;}
  if(layers.length>12){report('Select up to 12 editable objects per optimization pass.');return;}
  const before=snapshotLayerState(),result=[];el('optimize').disabled=el('flow').disabled=true;report('Evaluating candidates…');
  try{for(const L of layers){await new Promise(r=>requestAnimationFrame(()=>setTimeout(r,0)));if(snapshotLayerState()!==before)throw Error('Design changed during optimization. Retry.');const r=fvLabCandidates(L,el('objective').value,fabric(),flow);if(r?.recipe)result.push({L,...r});}
   if(!result.length){report('No eligible candidate met boundary, length and estimated coverage constraints. Original unchanged.');return;}
   if(snapshotLayerState()!==before)throw Error('Design changed during optimization. Retry.');captureLayerUndo(before);
   for(const r of result){r.L.fvRecipe=r.recipe; if(!fvRegenerateLayer(r.L))throw Error('Could not regenerate candidate.');}
   queueRebuild();refreshLayerList();const sum=(key,which)=>result.reduce((n,r)=>n+r[which][key],0),avg=(key,which)=>sum(key,which)/result.length;
   report(result.length+' objects · '+result.reduce((n,r)=>n+r.count,0)+' candidates\nEstimated time '+Math.round(sum('seconds','baseline'))+' → '+Math.round(sum('seconds','selected'))+' s\nPath breaks '+sum('jumps','baseline')+' → '+sum('jumps','selected')+'\nThread '+(sum('length','baseline')/1000).toFixed(2)+' → '+(sum('length','selected')/1000).toFixed(2)+' m\nCoverage proxy '+Math.round(avg('coverage','baseline')*100)+' → '+Math.round(avg('coverage','selected')*100)+'%\nGeometry estimates only · physical validation required.');
  }catch(e){if(result.some(r=>r.L.fvRecipe===r.recipe))restoreLayerState(before);report(e.message);}finally{el('optimize').disabled=el('flow').disabled=false;}
 };
 el('optimize').onclick=()=>optimize(null);el('flow').onclick=()=>optimize({amplitude:Math.max(0,Math.min(8,+el('amplitude').value||0)),wavelength:Math.max(6,Math.min(80,+el('wavelength').value||18))});
}
