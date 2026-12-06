const FV_JEF_THREADS=[];for(let code=1,hex;(hex=JefCore.threadHex(code));code++)FV_JEF_THREADS.push([code,hex]);
function fvNearestJefThread(hex){if(!/^#[0-9a-f]{6}$/i.test(hex||''))return 1;const [r,g,b]=hexToRgb(hex);let best=1,score=Infinity;
 for(const [code,h] of FV_JEF_THREADS){const [R,G,B]=hexToRgb(h),rm=(r+R)/2,d=(2+rm/256)*(r-R)**2+4*(g-G)**2+(2+(255-rm)/256)*(b-B)**2;if(d<score){score=d;best=code;}}return best;}
// Cubic handles are authoritative; sampled rings are only the stitch-engine view.
// Tolerance is measured after mapping into physical output coordinates.
function fvFlattenVectorContour(c,map,tolerance=.025){
 const nodes=(c&&Array.isArray(c.nodes)?c.nodes:[]).filter(p=>Number.isFinite(+p.x)&&Number.isFinite(+p.y));
 if(nodes.length<2)return [];
 const closed=c.closed!==false,last=closed?nodes.length:nodes.length-1,out=[map(nodes[0])];
 const midpoint=(a,b)=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2});
 const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
 const deviation=(p,a,b)=>{const dx=b.x-a.x,dy=b.y-a.y,l=dx*dx+dy*dy;if(!l)return distance(p,a);const t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/l));return Math.hypot(p.x-a.x-t*dx,p.y-a.y-t*dy);};
 const tol=Math.max(.002,Number(tolerance)||.025);
 function flatten(a,b,c,d,depth){
  const span=distance(a,b)+distance(b,c)+distance(c,d),chord=distance(a,d);
  if(depth>=17||(Math.max(deviation(b,a,d),deviation(c,a,d))<=tol&&span-chord<=tol*2)){out.push(d);return;}
  const ab=midpoint(a,b),bc=midpoint(b,c),cd=midpoint(c,d),abc=midpoint(ab,bc),bcd=midpoint(bc,cd),m=midpoint(abc,bcd);
  flatten(a,ab,abc,m,depth+1);flatten(m,bcd,cd,d,depth+1);
 }
 for(let i=0;i<last;i++){const a=nodes[i],b=nodes[(i+1)%nodes.length];if(!a.out&&!b.in)out.push(map(b));else flatten(map(a),map(a.out||a),map(b.in||b),map(b),0);}
 if(closed&&distance(out[0],out.at(-1))>1e-8)out.push({...out[0]});return out;
}
function fvMapCurves(curves,map){return curves.map(c=>({closed:c.closed!==false,nodes:c.nodes.map(p=>({...map(p),...(p.in?{in:map(p.in)}:{}),...(p.out?{out:map(p.out)}:{})}))}));}
// Fit conservative cubic tangents to traced outlines where font outlines are unavailable.
// Long straight sections and intentional corners stay straight; only smooth runs get handles.
function fvFitContour(points){
 const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
 const closed=points.length>3&&distance(points[0],points.at(-1))<1e-7;
 const src=(closed?points.slice(0,-1):points).filter((p,i,a)=>!i||distance(p,a[i-1])>1e-7),n=src.length;
 const nodes=src.map(p=>({x:p.x,y:p.y}));if(n<3)return {closed,nodes};
 const unit=(x,y)=>{const d=Math.hypot(x,y)||1;return{x:x/d,y:y/d};};
 const smooth=src.map((p,i)=>{if(!closed&&(i===0||i===n-1))return null;
  const a=src[(i+n-1)%n],b=src[(i+1)%n],u=unit(p.x-a.x,p.y-a.y),v=unit(b.x-p.x,b.y-p.y),dot=u.x*v.x+u.y*v.y;
  if(dot<Math.cos(52*Math.PI/180))return null;return unit(u.x+v.x,u.y+v.y);
 });
 for(let i=0;i<(closed?n:n-1);i++){const j=(i+1)%n,a=src[i],b=src[j],len=distance(a,b);if(len<1e-7)continue;
  const u=unit(b.x-a.x,b.y-a.y),ta=smooth[i],tb=smooth[j];
  // If either side is a real corner, use its chord direction on that side.
  if(!ta&&!tb)continue;const da=ta||u,db=tb||u;
  if(Math.abs(u.x*da.y-u.y*da.x)<.005&&Math.abs(u.x*db.y-u.y*db.x)<.005)continue;
  const step=len/3;
  nodes[i].out={x:a.x+da.x*step,y:a.y+da.y*step};nodes[j].in={x:b.x-db.x*step,y:b.y-db.y*step};
 }
 return {closed,nodes};
}
function fvCurveRings(curves,factor=1){return curves.map(c=>fvFlattenVectorContour(c,p=>({x:p.x*factor,y:p.y*factor}),.025).map(p=>({x:p.x/factor,y:p.y/factor})));}
// Even stitch spacing along a polyline. Sharp corners (>30°) always get a needle point; only
// corners closer than 0.3 mm merge, so small lettering keeps its shape.
function fvResample(points,step,keepCorners=true){
 if(points.length<2)return points.map(p=>({...p}));
 const out=[{...points[0]}];let carry=0;
 for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i],len=Math.hypot(b.x-a.x,b.y-a.y);if(len<1e-9)continue;
  let t=step-carry;while(t<len-1e-9){out.push({x:a.x+(b.x-a.x)*t/len,y:a.y+(b.y-a.y)*t/len});t+=step;}carry=len-(t-step);
  if(keepCorners&&i<points.length-1){const c=points[i+1],v1x=b.x-a.x,v1y=b.y-a.y,v2x=c.x-b.x,v2y=c.y-b.y,l2=Math.hypot(v2x,v2y);if(l2>1e-9&&(v1x*v2x+v1y*v2y)/(len*l2)<Math.cos(Math.PI/6)){if(Math.hypot(out.at(-1).x-b.x,out.at(-1).y-b.y)>Math.min(step*.3,.3))out.push({...b});else out[out.length-1]={...b};carry=0;}}
 }
 const end=points.at(-1),gap=Math.hypot(out.at(-1).x-end.x,out.at(-1).y-end.y);
 if(gap>Math.min(step*.35,.3)||out.length<2)out.push({...end});else out[out.length-1]={...end};
 return out;
}
// Independently constructed physical rail stations for satin columns.
function fvOffsetRailPairs(points,offsetA,offsetB,closed){
 const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
 let p=points.filter(q=>Number.isFinite(q.x)&&Number.isFinite(q.y)).filter((q,i,all)=>!i||dist(q,all[i-1])>1e-7);
 if(closed&&p.length>1&&dist(p[0],p.at(-1))<1e-6)p=p.slice(0,-1);
 if(p.length<(closed?3:2))return [];
 const n=p.length,norm=(a,b)=>{const dx=b.x-a.x,dy=b.y-a.y,l=Math.hypot(dx,dy)||1;return{x:-dy/l,y:dx/l};};
 const pairs=[];
 for(let i=0;i<n;i++){
  const q=p[i],prev=norm(p[(i+n-1)%n],q),next=norm(q,p[(i+1)%n]);let normal;
  if(!closed&&i===0)normal=next;else if(!closed&&i===n-1)normal=prev;
  else{const x=prev.x+next.x,y=prev.y+next.y,len=Math.hypot(x,y);
   if(len<1e-6)normal=next;else{const ux=x/len,uy=y/len,gain=Math.min(1.5,1/Math.max(.05,ux*next.x+uy*next.y));normal={x:ux*gain,y:uy*gain};}}
  const move=d=>({x:q.x+normal.x*d,y:q.y+normal.y*d});
  pairs.push({a:move(offsetA),b:move(offsetB)});
 }
 if(closed)pairs.push({a:{...pairs[0].a},b:{...pairs[0].b}});return pairs;
}
function fvRailStations(pairs,pitch,closed=false){
 if(pairs.length<2)return [];
 const d=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),mix=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
 const c=[0];for(let i=1;i<pairs.length;i++)c.push(c.at(-1)+Math.max(d(pairs[i].a,pairs[i-1].a),d(pairs[i].b,pairs[i-1].b)));
 const total=c.at(-1);if(total<1e-6)return [];
 let count=Math.max(closed?4:1,Math.ceil(total/Math.max(.125,pitch)));
 if(closed&&count%2)count++;
 if(count>120000)throw Error('Satin contour is too long for this density.');
 const stations=[];let i=1;
 for(let j=0;j<=count;j++){
  const at=j*total/count;while(i<c.length-1&&c[i]<at)i++;
  const u=Math.max(0,Math.min(1,(at-c[i-1])/Math.max(1e-9,c[i]-c[i-1])));
  stations.push({a:mix(pairs[i-1].a,pairs[i].a,u),b:mix(pairs[i-1].b,pairs[i].b,u)});
 }
 return stations;
}
function fvRailZigzag(stations,max=Infinity,closed=false,startInner=false){
 if(stations.length<2)return [];
 const out=[];const add=p=>{const last=out.at(-1),len=last?Math.hypot(p.x-last.x,p.y-last.y):0;
  if(last&&len<1e-8)return;
  const n=last?Math.max(1,Math.ceil(len/max)):1;
  for(let j=1;j<n;j++)out.push({x:last.x+(p.x-last.x)*j/n,y:last.y+(p.y-last.y)*j/n});out.push({...p});
 };
 for(let i=0;i<stations.length;i++){const q=stations[i];add((i+(startInner?1:0))%2?q.b:q.a);}
 if(!closed){const q=stations.at(-1);add((stations.length-1+(startInner?1:0))%2?q.a:q.b);}
 return out;
}
function fvSatinColumn(points,width,density=.42){
 const closed=points.length>3&&Math.hypot(points[0].x-points.at(-1).x,points[0].y-points.at(-1).y)<1e-6;
 const pairs=fvOffsetRailPairs(points,-width/2,width/2,closed),stations=fvRailStations(pairs,density/2,closed);
 return fvRailZigzag(stations,8,closed);
}
// Tatami fill. Rows run at `angle`; overlapping row segments are chained into continuous
// serpentine runs, so a ring or letter outline needs a few jumps instead of one per row.
function fvTatami(contours,angle,spacing,stitch,inset=0,stagger=true,pull=0,opts={}){
 const rings=contours.filter(c=>c.length>3);if(!rings.length)return [];
 const a=angle*Math.PI/180,ca=Math.cos(a),sa=Math.sin(a),rot=p=>({x:p.x*ca+p.y*sa,y:-p.x*sa+p.y*ca}),back=p=>({x:p.x*ca-p.y*sa,y:p.x*sa+p.y*ca});
 const R=rings.map(r=>r.map(rot)),yb=fvBounds(R.flat()),ymin=yb.miny,ymax=yb.maxy;
 const rows=Math.max(1,Math.ceil((ymax-ymin)/spacing)),rowStep=(ymax-ymin)/rows,runs=[];let open=[];
 if(rows>20000)throw Error('Fill spacing produces too many rows. Increase spacing or reduce the design.');
 const tolerance=.18+pull;
 const hugsEdge=(a,b)=>fvTravelClear(R,[a,b],tolerance,Math.max(.7,inset+pull+.34));
 for(let k=0;k<rows;k++){const y=ymin+(k+.5)*rowStep,xs=[];
  for(const poly of R)for(let j=0;j<poly.length-1;j++){const p=poly[j],q=poly[j+1];if((p.y<=y&&q.y>y)||(q.y<=y&&p.y>y))xs.push(p.x+(y-p.y)*(q.x-p.x)/(q.y-p.y));}
  xs.sort((m,n)=>m-n);const segs=[];for(let j=0;j+1<xs.length;j+=2){const x1=xs[j]+inset-pull,x2=xs[j+1]-inset+pull;if(x2-x1>.08)segs.push({x1,x2,y,k});}
  const next=[];
  for(const seg of segs){let best=null,overlap=0;for(const run of open){if(run.taken)continue;const last=run.segs.at(-1),o=Math.min(last.x2,seg.x2)-Math.max(last.x1,seg.x1),side=run.segs.length%2?'x2':'x1';
   // Only chain when the connecting stitch along the edge stays short and inside the shape:
   // at a notch (between the arms of an F, say) the rows on each side become separate runs.
   if(o>overlap&&Math.abs(last[side]-seg[side])<=Math.min(8,Math.max(2.5*stitch,4*spacing))&&hugsEdge({x:last[side],y:last.y},{x:seg[side],y:seg.y})){overlap=o;best=run;}}
   if(best){best.taken=true;best.segs.push(seg);next.push(best);}else{const run={segs:[seg],taken:true};runs.push(run);next.push(run);}}
  for(const run of next)run.taken=false;open=next;
 }
 const paths=[];
 for(const run of runs){const path=[];run.segs.forEach((seg,i)=>{const forward=i%2===0,from=forward?seg.x1:seg.x2,to=forward?seg.x2:seg.x1,len=Math.abs(to-from),dir=Math.sign(to-from)||1;
   // The link from the previous row runs along the edge; keep it within one stitch length.
   const prev=path.at(-1);if(prev){const n=Math.ceil(Math.hypot(from-prev.x,seg.y-prev.y)/Math.min(stitch,2));for(let j=1;j<n;j++)path.push({x:prev.x+(from-prev.x)*j/n,y:prev.y+(seg.y-prev.y)*j/n,travel:'edge'});}
   path.push({x:from,y:seg.y,...(prev?{travel:'edge'}:{})});
   // Brick offset: needle points shift a third of a stitch on each row so they do not line up.
   const phase=opts.pattern?window.FervorPatterns.phase(opts.pattern,seg.k,from,seg.y,opts.patternSize):(seg.k%3)/3;
   const programmed=['moire','brocade','dimples'].includes(opts.pattern);
   // A common physical lattice prevents stagger reversal on serpentine rows.
   const anchor=stagger?phase*stitch:0;
   let d=opts.pattern?(anchor>=.28&&anchor<len?anchor:stitch):
    (dir>0?((anchor-from)%stitch+stitch)%stitch:((from-anchor)%stitch+stitch)%stitch);
   if(d<.28)d+=stitch;
   const append=x=>{const prior=path.at(-1).x,gap=Math.abs(x-prior),n=Math.max(1,Math.ceil(gap/stitch-1e-9));for(let j=1;j<=n;j++)path.push({x:prior+(x-prior)*j/n,y:seg.y});};
   while(d<len-.28){const x=from+dir*d;append(x);
    const advance=programmed?.67+window.FervorPatterns.phase(opts.pattern,seg.k,x,seg.y,opts.patternSize)*.33:1;
    d+=stitch*advance;
   }
   append(to);});
  if(path.length>1){paths.push(path.map(p=>({...back(p),travel:p.travel})));}}
 const first=opts.start||(paths.length?paths[0][0]:null);
 if(opts.chain===false){
  // Visit runs nearest-first, reversing a run when its far end is closer.
  const ordered=[];let cur=first;const left=paths.slice();
  while(left.length){let bi=0,rev=false,bd=Infinity;left.forEach((p,i)=>{const d0=Math.hypot(p[0].x-cur.x,p[0].y-cur.y),d1=Math.hypot(p.at(-1).x-cur.x,p.at(-1).y-cur.y);if(d0<bd){bd=d0;bi=i;rev=false;}if(d1<bd){bd=d1;bi=i;rev=true;}});
   const p=left.splice(bi,1)[0];const route=rev?fvReversePath(p):p;ordered.push(route);cur=route.at(-1);}
  return ordered;}
 // Top runs can connect only along a rail or boundary. The underlay can also
 // cross the interior because the next solid top layer covers the route.
 return fvRouteGraph(paths,rings,first,stitch,opts.maxLink||14,opts.covered===true,pull);
}
function fvInside(rings,p){let c=false;for(const r of rings)for(let i=0,j=r.length-1;i<r.length;j=i++){const a=r[i],b=r[j];if((a.y>p.y)!==(b.y>p.y)&&p.x<(b.x-a.x)*(p.y-a.y)/((b.y-a.y)||1e-12)+a.x)c=!c;}return c;}
function fvNearestOnRings(rings,p){let best=null;rings.forEach((r,ri)=>{for(let i=0;i<r.length-1;i++){const a=r[i],b=r[i+1],dx=b.x-a.x,dy=b.y-a.y,den=dx*dx+dy*dy||1e-12,t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/den)),q={x:a.x+dx*t,y:a.y+dy*t},d=Math.hypot(p.x-q.x,p.y-q.y);if(!best||d<best.d)best={ri,i,t,q,d};}});return best;}
function fvRingLen(r){let L=0;for(let i=1;i<r.length;i++)L+=Math.hypot(r[i].x-r[i-1].x,r[i].y-r[i-1].y);return L;}
// Travel along the inside of the boundary between two edge points of the same ring.
function fvEdgeTravel(rings,a,b,maxLen=40,inset=.45){const A=fvNearestOnRings(rings,a),B=fvNearestOnRings(rings,b);if(!A||!B||A.ri!==B.ri||A.d>1.5||B.d>1.5)return null;
 const r=rings[A.ri],n=r.length-1,cum=[0];for(let i=1;i<=n;i++)cum.push(cum[i-1]+Math.hypot(r[i].x-r[i-1].x,r[i].y-r[i-1].y));const L=cum[n];if(!L)return null;
 const sA=cum[A.i]+(cum[A.i+1]-cum[A.i])*A.t,sB=cum[B.i]+(cum[B.i+1]-cum[B.i])*B.t,fwd=((sB-sA)%L+L)%L,dir=fwd<=L-fwd?1:-1,len=Math.min(fwd,L-fwd);if(len>maxLen)return null;
 const pts=[A.q];if(dir>0){let i=A.i+1;for(let k=0;k<n&&((cum[i%n]-sA+L)%L)<fwd;k++,i++)pts.push(r[i%n]);}else{let i=A.i;for(let k=0;k<n&&((sA-cum[i]+L)%L)<L-fwd&&((sA-cum[i]+L)%L)>0;k++,i=(i-1+n)%n)pts.push(r[i]);}
 pts.push(B.q);
 const inner=pts.map((p,k)=>{const q=pts[Math.min(pts.length-1,k+1)],o=pts[Math.max(0,k-1)],tx=q.x-o.x,ty=q.y-o.y,tl=Math.hypot(tx,ty)||1,nx=-ty/tl,ny=tx/tl,c1={x:p.x+nx*inset,y:p.y+ny*inset};return fvInside(rings,c1)?c1:{x:p.x-nx*inset,y:p.y-ny*inset};});
 return fvResample(inner,2.2,true).slice(1);}
// Test every leg against the ring geometry. Estimating coverage from the
// endpoints alone can create a visible diagonal or cross a cutout.
function fvTravelClear(rings,route,tolerance,edgeDistance=Infinity){
 for(let i=1;i<route.length;i++){
  const a=route[i-1],b=route[i],n=Math.max(2,Math.ceil(Math.hypot(b.x-a.x,b.y-a.y)/.32));
  for(let j=1;j<n;j++){
   const t=j/n,p={x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t};
   const inside=fvInside(rings,p);
   if(inside&&edgeDistance===Infinity)continue;
   const near=fvNearestOnRings(rings,p)?.d??Infinity;
   if(near>(inside?edgeDistance:Math.min(tolerance,edgeDistance)))return false;
  }
 }
 return true;
}
function fvReversePath(path){
 return path.slice().reverse().map((p,i)=>({...p,travel:path[path.length-i]?.travel}));
}
// Return only verified intermediate points. For top stitching any sewn
// connection must stay near the boundary. Otherwise the caller starts a jump.
function fvConnect(e,s0,rings,near=1.2,maxTravel=14,covered=false,pull=0,step=1.8){
 const d=Math.hypot(e.x-s0.x,e.y-s0.y),tolerance=Math.max(.08,Math.min(.36,pull+.1));
 if(d<.07)return {points:[],role:'edge'};
 if(!rings.length)return d<=near?{points:[],role:'edge'}:null;
 if(d>maxTravel)return null;
 const direct=[e,s0],edgeLimit=Math.max(.58,Math.min(.95,pull+.55));
 if((covered||d<=Math.min(near,2.2))&&fvTravelClear(rings,direct,tolerance,covered?Infinity:edgeLimit)){
  const steps=Math.ceil(d/step);
  return {points:Array.from({length:steps-1},(_,i)=>({x:e.x+(s0.x-e.x)*(i+1)/steps,y:e.y+(s0.y-e.y)*(i+1)/steps})),role:covered?'covered':'edge'};
 }
 const via=fvEdgeTravel(rings,e,s0,maxTravel,.25);
 if(!via?.length)return null;
 // Keep the original corner points and subdivide each leg. Resampling the
 // whole route can cut across a corner of the actual outline.
 const route=[e,...via,s0];
 if(fvRingLen(route)>maxTravel||!fvTravelClear(rings,route,tolerance,edgeLimit))return null;
 const points=[];
 for(let i=1;i<route.length;i++){
  const a=route[i-1],b=route[i],n=Math.max(1,Math.ceil(Math.hypot(a.x-b.x,a.y-b.y)/step));
  for(let j=1;j<=n;j++)if(i<route.length-1||j<n)points.push({x:a.x+(b.x-a.x)*j/n,y:a.y+(b.y-a.y)*j/n});
 }
 return {points,role:'edge'};
}
function fvAppendTravel(path,next,connection){
 path.push(...connection.points.map(p=>({...p,travel:connection.role})),{...next[0],travel:connection.role});
 for(let i=1;i<next.length;i++)path.push(next[i]);
}
function fvChain(paths,rings,near=1.2,maxTravel=14){
 const out=[];let cur=null;
 for(const p of paths){
  if(!p||p.length<2)continue;
  if(!cur){cur=p.slice();continue;}
  const last=cur.at(-1),via=fvConnect(last,p[0],rings,near,maxTravel);
  if(via){sequenceStats.joined++;sequenceStats.routeLength+=fvRingLen([last,...via.points,p[0]]);fvAppendTravel(cur,p,via);continue;}
  out.push(cur);cur=p.slice();
 }
 if(cur)out.push(cur);
 return out;
}
function fvArea(rings){const b=fvBounds(rings.flat()),step=.25;let A=0;for(let y=b.miny+step/2;y<b.maxy;y+=step){const xs=[];for(const r of rings)for(let j=0;j<r.length-1;j++){const p=r[j],q=r[j+1];if((p.y<=y&&q.y>y)||(q.y<=y&&p.y>y))xs.push(p.x+(y-p.y)*(q.x-p.x)/(q.y-p.y));}xs.sort((a,c)=>a-c);for(let j=0;j+1<xs.length;j+=2)A+=(xs[j+1]-xs[j])*step;}return A;}
function fvMajorAngle(pts){let mx=0,my=0;for(const p of pts){mx+=p.x;my+=p.y;}mx/=pts.length;my/=pts.length;let a=0,b=0,c=0;for(const p of pts){const x=p.x-mx,y=p.y-my;a+=x*x;b+=x*y;c+=y*y;}return Math.atan2(2*b,a-c)/2*180/Math.PI;}
// Ring-shaped band (outer contour + one hole of near-constant width): sew it as a turning satin
// column, like the oval in professional NOMU files.
function fvBandRails(rings){if(rings.length!==2)return null;const [r0,r1]=rings,outer=Math.abs(fvArea([r0]))>=Math.abs(fvArea([r1]))?r0:r1,inner=outer===r0?r1:r0;if(!fvInside([outer],inner[0]))return null;
 const ds=fvResample(inner,1,false).map(p=>fvNearestOnRings([outer],p).d).sort((a,c)=>a-c);if(!ds.length)return null;const lo=ds[Math.floor(ds.length*.05)],hi=ds[Math.floor(ds.length*.95)];
 if(hi>7.2||lo<.6||hi/lo>2.2)return null;
 // Both rails must stay close: a figure with a small hole (e.g. a head) is not a band.
 const back=fvResample(outer,1,false).map(p=>fvNearestOnRings([inner],p).d).sort((a,c)=>a-c),bhi=back[Math.floor(back.length*.95)];if(!(bhi<=Math.min(9,Math.max(1.2,hi*1.45))))return null;
 return {outer,inner,width:(lo+hi)/2};}
function fvTurningSatin(rails,density=.4,pull=0,entry=null){const {outer,inner}=rails,Lo=fvRingLen(outer),Li=fvRingLen(inner),n=Math.max(12,Math.ceil(Math.max(Lo,Li)/density));
 const sample=(r,L,count,start)=>{const pts=fvResample(r,L/count,false);const k=start;return pts.slice(0,count).map((_,i)=>pts[(i+k)%Math.min(count,pts.length)]);};
 let o=fvResample(outer,Lo/n,false).slice(0,n);let inn=fvResample(inner,Li/n,false).slice(0,n);
 if(entry){let k=0,bd=Infinity;o.forEach((p,i)=>{const d=Math.hypot(p.x-entry.x,p.y-entry.y);if(d<bd){bd=d;k=i;}});o=o.slice(k).concat(o.slice(0,k));
  // Also look along the inner rail: entering on the nearer edge saves a jump.
  let ki=0,bi=Infinity;inn.forEach((p,i)=>{const d=Math.hypot(p.x-entry.x,p.y-entry.y);if(d<bi){bi=d;ki=i;}});if(bi<bd){const c=inn[ki];let ko=0,bo=Infinity;o.forEach((p,i)=>{const d=Math.hypot(p.x-c.x,p.y-c.y);if(d<bo){bo=d;ko=i;}});o=o.slice(ko).concat(o.slice(0,ko));rails.startInner=true;}}
 // Align the inner rail's start and direction with the outer rail.
 let bestK=0,bd=Infinity;for(let k=0;k<inn.length;k++){const d=Math.hypot(inn[k].x-o[0].x,inn[k].y-o[0].y);if(d<bd){bd=d;bestK=k;}}inn=inn.slice(bestK).concat(inn.slice(0,bestK));
 const fwd=Math.hypot(inn[Math.min(3,inn.length-1)].x-o[Math.min(3,o.length-1)].x,inn[Math.min(3,inn.length-1)].y-o[Math.min(3,o.length-1)].y),rev=Math.hypot(inn[(inn.length-3+inn.length)%inn.length].x-o[Math.min(3,o.length-1)].x,inn[(inn.length-3+inn.length)%inn.length].y-o[Math.min(3,o.length-1)].y);
 if(rev<fwd)inn=[inn[0],...inn.slice(1).reverse()];
 const m=Math.min(o.length,inn.length),pairs=[];
 for(let i=0;i<=m;i++){const a=o[i%m],b=inn[i%m],dx=a.x-b.x,dy=a.y-b.y,l=Math.hypot(dx,dy)||1,ext=pull/2;pairs.push({a:{x:a.x+dx/l*ext,y:a.y+dy/l*ext},b:{x:b.x-dx/l*ext,y:b.y-dy/l*ext}});}
 const stations=fvRailStations(pairs,density,true);
 return {satin:fvRailZigzag(stations,Infinity,true,!!rails.startInner),entryPoint:rails.startInner?inn[0]:o[0],center:stations.map(q=>({x:(q.a.x+q.b.x)/2,y:(q.a.y+q.b.y)/2}))};}
// Length of every scan row across the region at a given row direction.
function fvRowLengths(rings,angle,spacing=.5){const a=angle*Math.PI/180,ca=Math.cos(a),sa=Math.sin(a),R=rings.map(r=>r.map(p=>({x:p.x*ca+p.y*sa,y:-p.x*sa+p.y*ca}))),b=fvBounds(R.flat()),out=[];
 for(let y=b.miny+spacing/2;y<b.maxy;y+=spacing){const xs=[];for(const poly of R)for(let j=0;j<poly.length-1;j++){const p=poly[j],q=poly[j+1];if((p.y<=y&&q.y>y)||(q.y<=y&&p.y>y))xs.push(p.x+(y-p.y)*(q.x-p.x)/(q.y-p.y));}
  xs.sort((m,n)=>m-n);for(let j=0;j+1<xs.length;j+=2)out.push(xs[j+1]-xs[j]);}
 return out;}
// The satin row direction that crosses the strokes: the shortest rows on average, with no row
// (ignoring the longest 4 %) over the satin limit. Null when no direction fits.
// A preferred direction (the design's fill angle) wins unless another is clearly better, so
// neighbouring letters and shapes keep the same sheen.
function fvSatinAngle(rings,maxSatin,angles=[0,15,30,45,60,75,90,105,120,135,150,165],prefer=null){let best=null,pref=null;
 const list=prefer===null?angles:[...new Set([...angles,((Math.round(prefer)%180)+180)%180])];
 for(const a of list){const rows=fvRowLengths(rings,a).sort((m,n)=>m-n);if(!rows.length)continue;const p96=rows[Math.min(rows.length-1,Math.floor(rows.length*.96))],mean=rows.reduce((t,v)=>t+v,0)/rows.length;
  if(p96>maxSatin)continue;if(!best||mean<best.mean-1e-6)best={angle:a,mean};if(prefer!==null&&a===((Math.round(prefer)%180)+180)%180)pref={angle:a,mean};}
 if(pref&&best&&pref.mean<=best.mean*1.35)return pref.angle;
 return best?best.angle:null;}
// Choose how a filled region should sew, the way a digitizer would.
function fvAutoRecipe(rings,base,maxSatin=9,minSatin=.8){const A=fvArea(rings),P=rings.reduce((t,r)=>t+fvRingLen(r),0),w=P?2*A/P:0,band=fvBandRails(rings);
 if(band&&band.width>=minSatin&&band.width<=Math.min(7,maxSatin))return {...base,type:'satin',auto:'turning',angle:0};
 if(w>minSatin&&w<=Math.min(5.5,maxSatin)){const ang=fvSatinAngle(rings,maxSatin,undefined,base.prefer??null);if(ang!==null)return {...base,type:'satin',auto:'rows',angle:ang};}
 return {...base,type:'fill'};}
function fvBounds(points){let minx=Infinity,miny=Infinity,maxx=-Infinity,maxy=-Infinity;for(const p of points){if(p.x<minx)minx=p.x;if(p.x>maxx)maxx=p.x;if(p.y<miny)miny=p.y;if(p.y>maxy)maxy=p.y;}return {minx,miny,maxx,maxy};}
// Lock stitches: three tiny stitches at the start and end of a run so it cannot unravel after a trim.
function fvTie(path){if(path.length<2)return path;const a=path[0],b=path[1],l=Math.hypot(b.x-a.x,b.y-a.y)||1,d=Math.min(.45,l*.5),u={x:(b.x-a.x)/l,y:(b.y-a.y)/l};
 const y=path.at(-1),z=path.at(-2),m=Math.hypot(y.x-z.x,y.y-z.y)||1,e=Math.min(.45,m*.5),v={x:(z.x-y.x)/m,y:(z.y-y.y)/m};
 return [a,{x:a.x+u.x*d,y:a.y+u.y*d},{...a},...path.slice(1),{x:y.x+v.x*e,y:y.y+v.y*e},{...y}];}
// Start a closed ring at the point nearest p.
function fvRotateRing(r,p){const closed=r.length>3&&Math.hypot(r[0].x-r.at(-1).x,r[0].y-r.at(-1).y)<1e-6;if(!p||!closed)return r.slice();const n=r.length-1;let k=0,bd=Infinity;for(let i=0;i<n;i++){const d=Math.hypot(r[i].x-p.x,r[i].y-p.y);if(d<bd){bd=d;k=i;}}const out=r.slice(k,n).concat(r.slice(0,k));out.push({...out[0]});return out;}
// Running lines along rings, nearest first, each starting where the last one ended.
function fvRunRings(rings,run,start,triple=false){const left=rings.map(r=>fvResample(r,run)).filter(r=>r.length>=2),out=[];let cur=start;
 while(left.length){let bi=0,bd=Infinity;if(cur)left.forEach((r,i)=>{for(const p of r){const d=Math.hypot(p.x-cur.x,p.y-cur.y);if(d<bd){bd=d;bi=i;}}});
  let r=left.splice(bi,1)[0];const closed=r.length>3&&Math.hypot(r[0].x-r.at(-1).x,r[0].y-r.at(-1).y)<1e-6;
  if(closed)r=fvRotateRing(r,cur);else if(cur&&Math.hypot(r.at(-1).x-cur.x,r.at(-1).y-cur.y)<Math.hypot(r[0].x-cur.x,r[0].y-cur.y))r=r.slice().reverse();
  if(triple)r=reinforceRun(r);out.push(r);cur=r.at(-1);}
 return out;}
// Edge-walk underlay: a running line just inside each boundary, so it never shows past the top stitches.
function fvInsetRun(rings,d,step){return rings.map(r=>{const pts=fvResample(r,step,false);if(pts.length>3&&Math.hypot(pts[0].x-pts.at(-1).x,pts[0].y-pts.at(-1).y)<1e-6)pts.pop();const n=pts.length;if(n<3)return null;
  const inner=pts.map((p,i)=>{const a=pts[(i-1+n)%n],b=pts[(i+1)%n],tx=b.x-a.x,ty=b.y-a.y,l=Math.hypot(tx,ty)||1,nx=-ty/l,ny=tx/l;for(const s of [1,-1]){const c={x:p.x+nx*d*s,y:p.y+ny*d*s};if(fvInside(rings,c))return c;}return null;}).filter(Boolean);
  return inner.length>=3?[...inner,{...inner[0]}]:null;}).filter(Boolean);}
// Join neighbouring satin paths only with short, inside-the-shape travel.
function fvSatinTravel(paths,rings,start,cap,chain,maxTravel,covered=false,pull=0){
 const remaining=paths.slice(),result=[];
 let cursor=start;
 while(remaining.length){
  let pick=0,reverse=false,connection=null;
  if(cursor){
   const candidates=[];
   remaining.forEach((p,i)=>{
    const a=Math.hypot(cursor.x-p[0].x,cursor.y-p[0].y),b=Math.hypot(cursor.x-p.at(-1).x,cursor.y-p.at(-1).y);
    candidates.push({i,distance:Math.min(a,b),reverse:b<a,entry:b<a?p.at(-1):p[0]});
   });
   candidates.sort((a,b)=>a.distance-b.distance);
   let next=candidates[0];
   if(chain&&result.length)for(const c of candidates.slice(0,6)){
    if(c.distance>maxTravel)break;
    connection=fvConnect(cursor,c.entry,rings,1.2,maxTravel,covered,pull,Math.min(1.8,cap));
    if(connection){next=c;break;}
   }
   pick=next.i;reverse=next.reverse;
  }
  const chosen=remaining.splice(pick,1)[0],path=reverse?fvReversePath(chosen):chosen;
  const previous=result.at(-1);
  if(previous&&connection){
   sequenceStats.joined++;sequenceStats.routeLength+=fvRingLen([cursor,...connection.points,path[0]]);
   fvAppendTravel(previous,path,connection);
  }else result.push(path.slice());
  cursor=result.at(-1).at(-1);
 }
 return result;
}
// Build stitch paths from a part's source geometry (mm) and recipe. Pure: same input → same stitches.
// Optional recipe fields: underlay ('auto' | 'edge' | 'tatami' | false), satinSpacing, run, outline
// (true | 'triple': a running border after the fill), cross ({spacing, angle}: a second fill layer),
// chain (false keeps every row separate), maxLink (longest edge travel in mm).
function fvBuildPaths(src,recipe){
 const rings=src.rings.filter(r=>r.length>=2),closed=rings.filter(r=>r.length>3&&Math.hypot(r[0].x-r.at(-1).x,r[0].y-r.at(-1).y)<1e-6),st=getSettings();
 const spacing=Math.max(.25,Math.min(1.2,recipe.spacing||st.spacing||.45)),stitch=Math.max(2,Math.min(7,recipe.stitch||4)),run=Math.max(1,Math.min(3,recipe.run||2.5)),pull=Math.max(0,Math.min(.6,recipe.pull??st.pullComp??.2)),angle=+recipe.angle||0,start=recipe.startPoint||recipe.entry||null;
 const chain=recipe.chain!==false,maxLink=recipe.maxLink||40,link=(ps,near=1.4)=>chain?fvChain(ps,closed,near,maxLink):ps,tat={chain,maxLink};
 const isSatin=recipe.type==='satin'||recipe.type==='raised-satin',raised=recipe.type==='raised-satin';
 const family=stitchPatterns.family(recipe.type),pattern=recipe.patterns?.[family],repeat=stitchPatterns.sizeFor(family,recipe.patterns?.[family+'Size']??(family==='embossed'?recipe.patterns?.embossSize:undefined),pattern);
 const patterns=recipe.patterns||{},texture=ps=>patterns.satin?stitchPatterns.satinTexture(ps,patterns.satin,repeat):ps;
 let under=recipe.underlay===false||recipe.underlay==='none'?'none':recipe.underlay===true||recipe.underlay==null?'auto':recipe.underlay;
 if(src.nomuFigure&&under==='auto'){
  const b=fvBounds(closed.flat());
  if(b.maxx-b.minx<17)under='none';
 }
 const satinSpacing=Math.max(.25,Math.min(1.7,recipe.satinSpacing||Math.min(spacing,.42)));
 let paths=[],entryRuns=1;
 if((recipe.type==='fill'||recipe.type==='embossed')&&closed.length){const b=fvBounds(closed.flat()),narrow=Math.min(b.maxx-b.minx,b.maxy-b.miny);
  if(narrow<.8)paths=fvRunRings(closed,1.2,start);
  else{let u=[];
   if(under!=='none'){
    if(['auto','edge'].includes(under)&&narrow>1.5)u=fvRunRings(fvInsetRun(closed,.4,2.2),2.2,start);
    if(under!=='edge'&&narrow>(under==='tatami'?2:3))u.push(...fvTatami(closed,angle+90,1.6,3.2,.4,false,0,{...tat,start:u.at(-1)?.at(-1)||start,covered:true}));
   }
   // Top fill starts where the underlay finished, so the two join with a short travel.
   const fillPattern=recipe.type==='fill'?pattern:null;
   const directional=stitchPatterns.directionalPatterns.has(fillPattern);
   let top=recipe.flow?fvFlowFill(closed,angle,spacing,stitch,recipe.flow.amplitude,recipe.flow.wavelength,u.at(-1)?.at(-1)||start,chain,maxLink):directional?window.FervorPatterns.decorative(closed,'directional-tatami',{pattern:fillPattern,spacing,angle,run:stitch,size:repeat}):
    fvTatami(closed,angle+(fillPattern==='diagonal'?35:0),spacing,stitch,0,true,pull,{...tat,start:u.at(-1)?.at(-1)||start,pattern:fillPattern,patternSize:repeat});
   if(directional&&chain&&(recipe.solidCoverage??st.solidCoverage))top=top.length<=900?fvSatinTravel(top,closed,u.at(-1)?.at(-1)||start,2.2,true,Math.min(2.2,maxLink),false,pull):fvChain(top,closed,1.2,2.2);
   const cross=recipe.cross?fvTatami(closed,angle+(+recipe.cross.angle||90),Math.max(.3,+recipe.cross.spacing||1),stitch,0,true,Math.min(.2,pull),{...tat,start:top.at(-1)?.at(-1)||start}):[];
   paths=directional||recipe.flow||recipe.startPoint?[...u,...top,...cross]:link([...u,...top,...cross]);
   entryRuns=u.length||top.length;
   if(recipe.type==='embossed'){
    // Sew two neighboring motif lines over the base fill to build visible texture.
    // Each line is clipped to the shape and its holes before it becomes a needle path.
    const relief=window.FervorPatterns.decorative(closed,'embossed',{angle,run:Math.min(run,1.8),
     pattern,size:repeat,passes:patterns.embossPasses??2,nomuHeight:patterns.nomuHeight});
    for(const path of relief){path.role='emboss-relief';paths.push(path);}
   }
  }
 }
 else if(isSatin){
  const max=Math.max(2,Math.min(8,recipe.satinMax||st.satinLimit||6.5));
  if(src.oval&&recipe.direction!=='angle'){
   const {rx,ry,width,center}=src.oval,shift=path=>path.map(p=>({...p,x:p.x+center.x,y:p.y+center.y}));
   const top=window.FervorPatterns.ovalSatin(rx,ry,width,{spacing:satinSpacing,max,overlap:recipe.satinOverlap??st.satinOverlap,pull}).map(shift);
   // Keep the buildup across the same rails without stacking a full second top layer.
   const lower=raised?window.FervorPatterns.ovalSatin(rx,ry,width,{spacing:satinSpacing*2.7,max,overlap:0,pull:0}).map(shift):[];
   const centerRun=under==='none'?[]:fvRunRings([window.FervorPatterns.ovalRings(rx,ry,width/2,center)[1]],run,start);
   paths=[...centerRun,...lower,...texture(top)];recipe.onSatin?.({columns:top.length,splitSections:top.length>1?1:0});
  }
  const band=!src.oval&&!raised&&src.kind==='fill'&&recipe.auto!=='rows'&&recipe.direction!=='angle'?fvBandRails(closed):null;
  if(band){
   // The reference icon sews the border as one turning column around the figure.
   const t=fvTurningSatin(band,satinSpacing*.5,pull,start);
   const lower=under!=='none'?fvResample(t.center,1.8,false):[];
   const turning=[...lower,...t.satin];
   if(turning.every((p,i)=>!i||dist(p,turning[i-1])<=max-.16)){
    const upper=texture([t.satin])[0];
    paths=recipe.startPoint&&lower.length?[lower,upper]:[lower.concat(upper)];recipe.onSatin?.({columns:1,splitSections:0});
   }
  }
  if(src.kind==='fill'&&closed.length&&!paths.length){
   const plan=(recipe.direction==='medial'&&!raised?fvMedialSatin(closed,{spacing:satinSpacing,max,pull,underlay:under}):null)||window.FervorSatin.plan(closed,{angle,direction:recipe.direction==='medial'?'auto':recipe.direction||(recipe.auto==='rows'?'angle':'auto'),spacing:satinSpacing,max,pull,underlay:under,overlap:recipe.satinOverlap??st.satinOverlap});
   const lower=fvSatinTravel(plan.underlay,closed,start,max-.16,chain,maxLink,true,pull);
   const buildup=raised?window.FervorSatin.plan(closed,{angle,direction:recipe.direction||'auto',spacing:satinSpacing*2.7,max,pull:0,underlay:'none',overlap:0}).top:[];
   const upper=fvSatinTravel(texture(plan.top),closed,lower.at(-1)?.at(-1)||start,max-.16,chain,maxLink,false,pull);
   paths=[...lower,...buildup,...upper];recipe.onSatin?.(plan);
  }else if(src.kind!=='fill'||!closed.length){const width=Math.max(.8,Math.min(7,max-pull-.7,recipe.width||src.widthMm||2));
   for(const r of rings){const col=fvSatinColumn(r,width+pull,satinSpacing);if(raised)paths.push(fvSatinColumn(r,width,.9));paths.push(under!=='none'&&width>=1.6?[...fvResample(r,2).reverse(),...texture([col])[0]]:texture([col])[0]);}}}
 else if(['motif','ripple','contour','cross-stitch','stipple'].includes(recipe.type)&&closed.length){
  paths=window.FervorPatterns.decorative(closed,recipe.type,{spacing,angle,run,pattern,size:patterns[family+'Size']??patterns.motifSize,nomuHeight:patterns.nomuHeight});
  if(!paths.length)paths=fvRunRings(closed,run,start);
  if(recipe.solidCoverage??st.solidCoverage){
   // Closed decorative objects keep a single solid face beneath the selected texture.
   const support=fvTatami(closed,angle+90,spacing,stitch,0,true,pull,{...tat,start});
   if(chain)paths=paths.length<=900?fvSatinTravel(paths,closed,support.at(-1)?.at(-1)||start,2.2,true,Math.min(2.2,maxLink),false,pull):fvChain(paths,closed,1.2,2.2);
   paths=[...support,...paths];entryRuns=support.length||1;
  }else entryRuns=paths.length;
 }
 else if(recipe.type==='applique'&&closed.length){
  const decorate=(role,list)=>list.map(path=>Object.assign(path,{role}));
  const placement=fvRunRings(closed,run,start);
  const tackdown=fvRunRings(fvInsetRun(closed,Math.min(.5,repeat*.18),Math.min(1.5,run)),Math.min(1.6,run),start);
  const fix=tackdown.length===closed.length&&tackdown.every(p=>fvTravelClear(closed,p,.06))?tackdown:fvRunRings(closed,Math.min(1.6,run),start);
  const finish=closed.map(r=>{
   const line=fvRotateRing(r,start);
   if(pattern==='bean')return fvRunRings([line],run,start,true)[0];
   if(pattern==='raw')return fvResample(line,run);
   if(pattern==='blanket'){
    const path=fvSatinColumn(line,repeat,Math.max(.9,spacing*2.4)),out=[path[0]];
    for(let i=1;i<path.length;i++){out.push(path[i]);if(i%2&&i+1<path.length)out.push(path[i-1]);}
    return out;
   }
   return fvSatinColumn(line,repeat,pattern==='zigzag'?Math.max(.85,spacing*2):spacing);
  });
  paths=[...decorate('applique-placement',placement),...decorate('applique-tackdown',fix),...decorate('applique-finish',finish)];
  entryRuns=placement.length;
 }
 else paths=stitchPatterns.accentRun(link(fvRunRings(rings,run,start,recipe.type==='triple')),pattern,repeat);
 // A running border sews last, starting where the fill finished.
 if(recipe.outline&&closed.length&&(recipe.type==='fill'||isSatin)){
  const border=fvRunRings(closed,run,paths.at(-1)?.at(-1)||start,recipe.outline==='triple');
  paths=isSatin?[...paths,...border]:link([...paths,...border]);
 }
 paths=paths.filter(p=>p&&p.length>=2);
 if(recipe.startPoint&&paths.length){
  let at=0,pathIndex=0,nearest=Infinity;
  for(let p=0;p<Math.min(paths.length,entryRuns);p++){
   for(let i=0;i<paths[p].length;i++){
    const d=dist(paths[p][i],start);
    if(d<nearest){nearest=d;pathIndex=p;at=i;}
   }
  }
  const [first]=paths.splice(pathIndex,1),last=first.at(-1);
  let routed=[first];
  if(at===first.length-1&&dist(first[0],last)>1e-7)routed=[fvReversePath(first)];
  else if(at>0&&at<first.length-1){
   if(dist(first[0],last)<1e-7)routed=[first.slice(at).concat(first.slice(1,at+1))];
   else routed=[first.slice(at),first.slice(0,at+1)];
  }
  paths.unshift(...routed.map(p=>Object.assign(p,{role:first.role})));
 }
 if(patterns.relief&&patterns.relief!=='none'){
  const passes=Math.round(Math.max(1,Math.min(3,+patterns.reliefPasses||2)));
  const adjusted=angle+(Number.isFinite(+patterns.reliefAngle)?+patterns.reliefAngle:0);
  if(closed.length){
   const relief=stitchPatterns.decorative(closed,'embossed',{angle:adjusted,run:Math.min(run,1.8),
    pattern:patterns.relief,size:patterns.reliefSize,passes,nomuHeight:patterns.reliefNomuHeight});
   const role=recipe.type==='applique'?'applique-finish':'emboss-relief';
   for(const path of relief){path.role=role;paths.push(path);}
  }else paths=stitchPatterns.reliefOnRuns(paths,patterns.relief,stitchPatterns.sizeFor('embossed',patterns.reliefSize),passes,adjusted);
 }
 // Lock each separate run, and preserve jumps where two satin sections cannot be safely joined.
 return paths.map(path=>{
  const result=recipe.ties===false?path:fvTie(path);
  if(path.role){
   result.role=path.role;
   result[0]={...result[0],role:path.role};
  }
  if(closed.length||isSatin)result.forceJump=true;
  return result;
 });
}
function nomuLayerScale(){return mode==='jef'?getSettings().width/Math.max(.01,originalBounds.width):1;}
function usesNomuReference(L){
 const src=L.fvSource,r=L.fvRecipe;
 return !!src.nomuProfile&&r.nomuReference!==false&&r.type==='satin'&&!r.startPoint
  &&(!r.patterns?.satin||r.patterns.satin==='smooth')
  &&(!r.patterns?.relief||r.patterns.relief==='none')&&(!src.oval||r.ovalMode==='scale');
}
function nomuReferenceFrame(src,factor){
 if(src.oval){
  const {rx,ry,center}=src.oval;
  return {x:center.x*factor,y:center.y*factor,sx:rx*factor/16.8,sy:ry*factor/20.5};
 }
 const b=layerBounding(src.rings),sx=(b.maxx-b.minx)*factor/(104*.154),sy=(b.maxy-b.miny)*factor/(137*.154);
 return {x:b.minx*factor+52*.154*sx,y:b.miny*factor+69*.154*sy,sx,sy};
}
function fvRegenerateLayer(L){
 if(!L?.fvSource)return false;
 const src=L.fvSource,recipe=L.fvRecipe,sx=L.scaleX??1,sy=L.scaleY??1,c=L.center||{x:0,y:0};
 const mapRings=(rings,convert)=>rings.map(r=>r.map(p=>({...p,...convert(p)})));
 // Bake scaling into the source contours and build new needle points in physical millimeters.
 if(Math.abs(sx-1)>1e-6||Math.abs(sy-1)>1e-6){
  const scale=p=>({x:c.x+(p.x-c.x)*sx,y:c.y+(p.y-c.y)*sy});
  src.rings=mapRings(src.rings,scale);
  if(src.curves)src.curves=fvMapCurves(src.curves,scale);
  if(typeof annotations!=='undefined')for(const note of annotations){
   if(note.anchor?.kind==='jef'&&note.anchor.id===L.id)note.anchor.local=scale(note.anchor.local);
  }
  if(src.oval)src.oval={...src.oval,center:scale(src.oval.center),rx:src.oval.rx*sx,ry:src.oval.ry*sy};
  if(src.widthMm)src.widthMm*=Math.sqrt(Math.abs(sx*sy));
  if(recipe.startPoint)recipe.startPoint=scale(recipe.startPoint);
  L.scaleX=1;L.scaleY=1;
 }
 const factor=src.physical?nomuLayerScale():1;
 const mm=p=>({x:p.x*factor,y:p.y*factor});
 if(src.curves?.length&&!src.frame&&!src.oval)src.rings=fvCurveRings(src.curves,factor);
 let oval=null;
 if(src.frame&&src.rings.length){src.rings=fvFrameRings(src.rings[0],Math.max(.8,Math.min(40,recipe.frameWidth||3))/factor,src.frame.kind);}
 if(src.oval){
  const {rx,ry,center}=src.oval;
  const curvature=Math.min(rx*rx/ry,ry*ry/rx);
  const outerBand=recipe.ovalMode==='scale'?Math.sqrt(rx*ry)*4.3/Math.sqrt(16.8*20.5):Math.max(.8,Math.min(40,recipe.ovalWidth??4.3))/factor;
  const width=Math.min(outerBand,curvature*.72);
  src.oval.width=width;
  src.rings=stitchPatterns.ovalRings(rx,ry,width,center);
  oval={rx:rx*factor,ry:ry*factor,width:width*factor,center:mm(center)};
 }
 L.fvSatinStats=null;
 const reference=src.nomuProfile&&usesNomuReference(L)&&window.FervorNomu.plan(
  window.FervorNomu.original()[src.nomuProfile],nomuReferenceFrame(src,factor),{max:recipe.satinMax,cleanEntry:src.nomuProfile==='figure'});
 if(reference)L.fvSatinStats={reference:true,splits:reference.splits};
 const paths=reference?[reference.path]:fvBuildPaths({...src,rings:factor===1?src.rings:mapRings(src.rings,mm),oval},{
  ...recipe,startPoint:recipe.startPoint&&mm(recipe.startPoint),
  onSatin:({columns,splitSections})=>{L.fvSatinStats={columns,splitSections};}
 });
 if(!paths.length)return false;
 delete L.authoredStitches;
 L.paths=factor===1?paths:paths.map(path=>Object.assign(path.map(p=>({...p,x:p.x/factor,y:p.y/factor})),{role:path.role}));
 L.fvPhysicalScale=factor;return true;
}
{{FV:file:studio/stitch/stitch-color.js}}
async function fvImportVectorPaths(doc){
 if(!doc||!Array.isArray(doc.shapes)||!doc.shapes.length)throw new Error('No vector shapes in the document.');
 if(doc.shapes.length>400)throw new Error('Too many shapes. Hide or delete small shapes in Vector first.');
 const shapes=doc.shapes.filter(sh=>sh&&sh.visible!==false&&Array.isArray(sh.contours)&&(sh.fill&&sh.fill!=='none'||sh.stroke&&sh.stroke!=='none'));
 if(!shapes.length)throw new Error('Visible shapes need a fill or outline before transfer.');
 // "Design width" is the width of the visible artwork, not of the 960 px artboard.
 const identity=p=>({x:+p.x,y:+p.y}),all=shapes.flatMap(sh=>sh.contours.flatMap(c=>fvFlattenVectorContour(c,identity,.1))),bb=fvBounds(all);
 if(!Number.isFinite(bb.minx))throw new Error('The vector shapes have no drawable geometry.');
 const widthMm=Math.max(10,Math.min(250,+doc.widthMm||100)),mmPerPx=widthMm/Math.max(1,bb.maxx-bb.minx),cx=(bb.minx+bb.maxx)/2,cy=(bb.miny+bb.maxy)/2;
 const map=p=>({x:(+p.x-cx)*mmPerPx,y:(+p.y-cy)*mmPerPx});
 const ai=window.FervorVision?.get(doc.artworkSubject),plan=ai&&FervorAutoSew.settings(ai.label,$('fabric-type').value);
 const st=getSettings();if(plan){st.spacing=plan.spacing;st.length=plan.length;st.pullComp=plan.pull;st.satinStep=plan.satinStep;st.solidCoverage=true}const spacing=Math.max(.25,Math.min(1.2,st.spacing||.45)),stitch=Math.max(1.5,Math.min(5,st.length||2.8)),run=Math.min(stitch,2.5),angle=st.fillAngle||0;
 // Build fill and outline parts. Outlines are separate parts so they stitch after their fill.
 const parts=[];let satinCapped=0;
 for(const shape of shapes){
  const contours=shape.contours.map(c=>({closed:c.closed!==false,curve:fvMapCurves([c],map)[0],pts:fvFlattenVectorContour(c,map)})).filter(c=>c.pts.length>=2),name=String(shape.name||'Vector shape').slice(0,80);
  if(!contours.length)continue;
  const fillHex=shape.fill&&shape.fill!=='none'?String(shape.fill).toLowerCase():null,strokeHex=shape.stroke&&shape.stroke!=='none'?String(shape.stroke).toLowerCase():null;
  if(fillHex){const rings=contours.filter(c=>c.closed).map(c=>c.pts);if(rings.length){const src={kind:'fill',rings,curves:contours.filter(c=>c.closed).map(c=>c.curve)},base={type:'fill',solidCoverage:st.solidCoverage,angle:plan&&st.style==='auto'?FervorAutoSew.angle(rings,angle):angle,spacing,stitch:plan?stitch:4,underlay:st.underlayType,pull:st.pullComp??.2,ties:true,satinMax:st.satinLimit,satinSpacing:st.satinStep,satinOverlap:st.satinOverlap};
   const explicit=stitchPatterns.family(st.style)==='satin';
   const recipe=explicit?{...base,type:st.style==='raised-satin'?st.style:'satin',patterns:st.patterns,
    direction:st.satinDirection,outline:st.style==='satin-outline',satinSpacing:st.style==='zigzag'?Math.max(.85,st.satinStep*2):st.satinStep}:
    st.style in stitchPatterns.types?{...base,type:st.style,patterns:st.patterns}:fvAutoRecipe(rings,{...base,patterns:st.patterns},st.satinLimit);
   const paths=fvBuildPaths(src,recipe);
   if(paths.length)parts.push({name:strokeHex&&strokeHex!==fillHex?name+' · fill':name,hex:fillHex,paths,src,recipe,bbox:fvBounds(rings.flat())});}}
  if(strokeHex){const w=(+shape.strokeWidth||0)*mmPerPx;if(w>7)satinCapped++;
   const src={kind:'outline',rings:contours.map(c=>c.pts),curves:contours.map(c=>c.curve),widthMm:Math.min(7,w)},recipe={type:w>=1?'satin':'outline',width:Math.min(7,Math.max(1,w)),angle:0,underlay:true,pull:0,ties:true},paths=fvBuildPaths(src,recipe);
   const b=fvBounds(contours.flatMap(c=>c.pts));if(paths.length)parts.push({name:fillHex&&strokeHex!==fillHex?name+' · outline':name,hex:strokeHex,paths,src,recipe,bbox:{minx:b.minx-w/2,miny:b.miny-w/2,maxx:b.maxx+w/2,maxy:b.maxy+w/2}});}
 }
 // Group same-coloured parts to save thread changes, but never move a part ahead of one it overlaps.
 const overlaps=(a,b)=>a.minx<=b.maxx&&b.minx<=a.maxx&&a.miny<=b.maxy&&b.miny<=a.maxy,groups=[];
 for(const part of parts){if(!part.paths.length)continue;let target=null;for(let g=groups.length-1;g>=0;g--){if(groups[g].hex===part.hex){target=groups[g];break;}if(groups[g].parts.some(o=>overlaps(o.bbox,part.bbox)))break;}
  if(target)target.parts.push(part);else groups.push({hex:part.hex,parts:[part]});}
 let ordered=groups.flatMap(g=>g.parts);
 // Within one colour the stacking order does not show, so sew it like a digitizer: start with the
 // part nearest the design centre (centre-out keeps fabric distortion moving outwards), then always
 // the nearest remaining part.
 for(const g of groups){if(g.parts.length<2)continue;const left=g.parts.slice(),seq=[];const centre=p=>({x:(p.bbox.minx+p.bbox.maxx)/2,y:(p.bbox.miny+p.bbox.maxy)/2});
  let cur=null;const within=(a,b)=>a!==b&&a.bbox.minx>=b.bbox.minx&&a.bbox.maxx<=b.bbox.maxx&&a.bbox.miny>=b.bbox.miny&&a.bbox.maxy<=b.bbox.maxy,depth=p=>left.filter(o=>within(p,o)).length;
  left.sort((a,b)=>depth(b)-depth(a)||Math.hypot(centre(a).x,centre(a).y)-Math.hypot(centre(b).x,centre(b).y));
  seq.push(left.shift());cur=seq[0].paths.at(-1)?.at(-1);
  while(left.length){let bi=0,bd=Infinity;left.forEach((p,i)=>{const d=Math.min(...p.src.rings.map(r=>fvNearestOnRings([r],cur).d));if(d<bd){bd=d;bi=i;}});const next=left.splice(bi,1)[0];seq.push(next);cur=next.paths.at(-1)?.at(-1)||cur;}
  g.parts=seq;}
 ordered=groups.flatMap(g=>g.parts);
 // Closest join: rebuild each part so it starts nearest to where the previous part ended.
 let exit=null;for(const part of ordered){if(exit){part.recipe={...part.recipe,entry:exit};const again=fvBuildPaths(part.src,part.recipe);if(again.length)part.paths=again;}exit=part.paths.at(-1)?.at(-1)||exit;}
 const points=ordered.reduce((n,p)=>n+p.paths.reduce((m,q)=>m+q.length,0),0);
 if(!ordered.length)throw new Error('The visible shapes produced no stitches.');
 if(points>400000)throw new Error('The design would need too many stitches. Reduce the design width or simplify the paths first.');
 // Open the vector design in its own Stitch tab instead of replacing the current design.
 const hasDesign=(doc.colorDigitization&&sourceImage&&!document.body.classList.contains('fv18-empty'))||events.some(e=>e.type==='stitch')||jefLayers.length>0||manual.length>0||textLayers.some(t=>t.content);
 if(hasDesign&&window.FervorDocs?.ready)await window.FervorDocs.openSaved(doc.name||'FERVOR Vector');else await window.FervorDocs?.beforeOpen?.(doc.name||'FERVOR Vector');
 await window.FervorWorkspace.newBlank(doc.name||'FERVOR Vector');
 const imported=ordered.map(part=>{const layer=makeJefLayer(part.paths,0,part.name);layer.threadCode=fvNearestJefThread(part.hex);layer.threadHex=part.hex;layer.fervorVector={hex:part.hex};layer.fvSource=part.src;layer.fvRecipe=part.recipe;
  // Centre the layer on its source so later resizes scale about the shape, not the stitches.
  const bb=fvBounds(part.src.rings.flat());layer.center={x:(bb.minx+bb.maxx)/2,y:(bb.miny+bb.maxy)/2};return layer;});
 captureLayerUndo();jefLayers.push(...imported);vectorHandoff=true;syncMode();
 selectedParts=new Set();selectionSync();refreshLayerList();switchTab('layers');
 $('show-art').checked=false;document.body.classList.remove('fv18-empty');
 previewMode=DEFAULT_PREVIEW_MODE;syncViewButtons();fitOnNextRebuild=true;queueRebuild();window.FervorDocs?.afterOpen?.();
 const colours=new Set(ordered.map(p=>p.hex)).size,heightMm=(bb.maxy-bb.miny)*mmPerPx;
 setStatus(`${imported.length} vector parts · ${colours} thread colour${colours===1?'':'s'}`,'success');
 alertMessage(`${doc.colorDigitization?'Color digitization complete':'Vector design added'}: ${widthMm.toFixed(0)} × ${heightMm.toFixed(1)} mm, ${imported.length} stitch parts, ${groups.length} thread block${groups.length===1?'':'s'}. Thread colours are the nearest Janome JEF codes; set your actual threads on the machine.${satinCapped?` ${satinCapped} outline(s) wider than 7 mm were capped to a 7 mm satin.`:''}`);
 return {layers:imported.length,colors:colours,widthMm,heightMm,source:'vector'};
}


// Shared chat operations use the editor's coordinates and native editable parts.
function sharedTextileEdit(action,target){
 const screen=!!window.FervorScreen?.active,scope=target?.name||'Whole design';
 if(action.type==='fabric'||action.type==='color'&&action.target==='fabric'){
  if(target)return 'Fabric appearance belongs to the garment. Choose Whole design to change it.';
  const control=$('garment-'+(action.type==='fabric'?'material':'color')),value=action.fabric||action.color;
  if(!control||control.tagName==='SELECT'&&![...control.options].some(o=>o.value===value))return 'That fabric finish is unavailable for this blank.';
  const before=control.value;control.value=value;control.dispatchEvent(new Event(action.type==='fabric'?'change':'input',{bubbles:true}));
  return 'Fabric '+(action.type==='fabric'?'finish':'colour')+' '+before+' → '+value+'. Visual preview updated.';
 }
 const parts=chatScope(target);if(!parts.length)return 'No editable parts remain in this scope. Select a part or choose Whole design.';
 if(action.type==='printEffect'){if(!screen)return 'Print effects belong to the Print workspace.';return window.FervorScreen.sharedEffect(action.effect,parts.map(p=>p.kind+':'+p.id));}
 if(action.type==='color'){
  if(screen&&action.target==='ink')return window.FervorScreen.sharedColour(action.color,parts.map(p=>p.kind+':'+p.id));
  if(screen||action.target!=='thread')return 'Choose thread colour in embroidery or ink colour in Print.';
  if(parts.some(p=>p.kind==='raster'))return 'Raster regions do not yet retain per-region thread colours. Use editable vector parts or imported stitch layers for this command.';
  captureLayerUndo();for(const p of parts){p.L.threadHex=action.color;p.L.threadCode=fvNearestJefThread(action.color);if(p.kind==='text')p.L.color=action.color;}rebuild();refreshLayerList();scheduleRecentSave();
  return scope+': set thread colour to '+action.color+' on '+parts.length+' parts. Machine palette uses the nearest supported thread code.';
 }
 if(!['scale','dimension','move'].includes(action.type))return 'This command is unavailable for the current textile document.';
 if(action.units==='px')return 'Textile designs use millimetres. Specify movement or dimensions in mm.';
 const boxes=parts.map(partBounds),bounds={minx:Math.min(...boxes.map(b=>b.minx)),miny:Math.min(...boxes.map(b=>b.miny)),maxx:Math.max(...boxes.map(b=>b.maxx)),maxy:Math.max(...boxes.map(b=>b.maxy))},width=bounds.maxx-bounds.minx,height=bounds.maxy-bounds.miny,settings=getSettings();
 let factor=action.factor;if(action.type==='dimension'){if(action.axis==='depth')return 'Textile artwork has width and height. Specify one of those dimensions.';factor=action.value/(action.axis==='width'?width:height);}
 if(action.type!=='move'&&(!(factor>0)||factor>5||Math.max(width,height)*factor>5000))return 'This resize exceeds the supported artwork size. Use a result up to 5,000 mm and a scale factor up to 5.';
 const origin=fromWorld(0,0,settings),delta=fromWorld(action.dx||0,action.dy||0,settings),anchor=fromWorld((bounds.minx+bounds.maxx)/2,(bounds.miny+bounds.maxy)/2,settings);
 captureLayerUndo();for(const part of parts){const L=part.L,b=partBounds(part),center=fromWorld((b.minx+b.maxx)/2,(b.miny+b.maxy)/2,settings);if(part.kind==='text'){if(action.type==='move'){L.x=(L.x||0)+(action.dx||0);L.y=(L.y||0)+(action.dy||0);}else{L.x=(bounds.minx+bounds.maxx)/2+((L.x||0)-(bounds.minx+bounds.maxx)/2)*factor;L.y=(bounds.miny+bounds.maxy)/2+((L.y||0)-(bounds.miny+bounds.maxy)/2)*factor;L.height*=factor;}continue;}
 if(action.type==='move'){L.dx=(L.dx||0)+delta.x-origin.x;L.dy=(L.dy||0)+delta.y-origin.y;}else{L.dx=(L.dx||0)+(center.x-anchor.x)*(factor-1);L.dy=(L.dy||0)+(center.y-anchor.y)*(factor-1);if(part.kind==='jef'){L.scaleX=(L.scaleX||1)*factor;L.scaleY=(L.scaleY||1)*factor;}else{L.stretchX=(L.stretchX||1)*factor;L.stretchY=(L.stretchY||1)*factor;}}}
 selectionSync();refreshLayerList();refreshTextPicker();rebuild();scheduleRecentSave();window.FervorScreen?.draw();
 return scope+': '+(action.type==='move'?'moved X '+(action.dx||0)+' mm, Y '+(action.dy||0)+' mm.':width.toFixed(2)+' × '+height.toFixed(2)+' mm → '+(width*factor).toFixed(2)+' × '+(height*factor).toFixed(2)+' mm.');
}
// FERVOR homepage navigation bridge. It reuses the existing IndexedDB store and editor functions.
window.FervorWorkspace={
 embroideryState,assignThread,selectThreadPart,moveThreadPart,setEmbroideryMethod,undoEdit:undoEmbroidery,checkpointEdit:captureLayerUndo,
 sharedEdit:sharedTextileEdit,async restoreSharedEdit(before){const chat=stitchChat,id=currentProjectId;await this.restore({...structuredClone(before),fileId:id,designChat:chat});stitchChat=chat;await this.saveCurrent();},
 intelligenceContext(format=machine()[1]){rebuild();const assessment=machineAssessment(events),threadCodes=machineThreadCodes();let exportCheck;
 try{if(format==='JEF'){const v=UI.hoop.value,result=JefCore.write(events,{hoopCode:v==='auto'?'auto':parseInt(v,10),palette:threadCodes,...trimOptions()});if(result.stats.stitches!==result.parsed.events.filter(e=>e.type==='stitch').length)throw Error('Round-trip stitch count differs.');exportCheck={ok:true,detail:'JEF encoded and parsed again; stitch count preserved. Structural validation only.'};}
 else{const bytes=machineFiles.write(format,events,{name:sourceName||'FERVOR',palette:threadCodes.map(i=>JefCore.threadHex(i)),cuts:JefCore.planTrims(events,trimOptions())});exportCheck={ok:bytes.byteLength>0,detail:format+' encoded by the native writer. No machine execution performed.'};}}
 catch(e){exportCheck={ok:false,detail:e.message};}
 return {workspace:'stitch',documentId:currentProjectId,name:sourceName,machineId,machineLabel:machine()[0],hoop:selectedMachineHoop,hoops:machine()[2].map(id=>({id,width:PHYSICAL_HOOPS[id][0],height:PHYSICAL_HOOPS[id][1],oval:id==='Large oval'})),format,events:structuredClone(events),palette:[...threadCodes],cuts:JefCore.planTrims(events,trimOptions()),jefHoopCode:UI.hoop.value,settings:getSettings(),speed:+$('sim-machine-speed').value,fabric:$('fabric-type').value,bounds:assessment.bounds,stats:assessment.stats,advisories:assessment.advisory,exportCheck};},
 applyIntelligenceHoop(id){if(!machine()[2].includes(id))throw Error('That hoop is not compatible with this profile.');changeMachine(machineId,id);},
 async clientPreview(){rebuild();previewMode='garment';syncViewButtons();render();await new Promise(requestAnimationFrame);await new Promise(requestAnimationFrame);const colors=previewThread==='custom'?[previewCustom]:THREAD_SWATCHES[previewThread]?[THREAD_SWATCHES[previewThread]]:(exportPalette.length?exportPalette:palette).map((_,i)=>embroideryThread(i));const model=garmentView.clientScene();return window.FervorClientCapture.capture({roots:model.roots,title:sourceName||'Garment sample',appearance:model.state,palette:colors});},
 resizeProduction(width){if(!Number.isFinite(width)||width<20||width>5000)throw Error('Use an artwork width from 20 to 5,000 mm.');if(vectorHandoff&&editableVectorLayers().length)resizeVectorDesign(width);else{UI.width.max=UI.sizeNumber.max=Math.max(+UI.width.max,width);UI.width.value=UI.sizeNumber.value=width;updateNumbers();}rebuild();window.FervorScreen?.draw();return this.saveCurrent();},
 productionStamp(){rebuild();const stamp=garmentStamp();return window.FervorScreen?.active?window.FervorScreen.stamp(stamp):stamp;},
 previewScene(){return garmentView.clientScene();},

 productionArtwork(){
  const s=getSettings(),w=s.width,h=w*maskCanvas.height/Math.max(1,maskCanvas.width),parts=[];
  if(mode==='image'&&!vectorHandoff)for(const o of objects.filter(o=>o.enabled)){
   const cx=(o.cx/maskCanvas.width-.5)*w,cy=(o.cy/maskCanvas.height-.5)*h,sx=(o.scale||100)/100*(o.stretchX||1),sy=(o.scale||100)/100*(o.stretchY||1);
   const loops=objectRings(o,w,h).map(r=>r.map(p=>transformPoint({x:cx+(p.x-cx)*sx+(o.dx||0),y:cy+(p.y-cy)*sy+(o.dy||0)},w,h,s)));
   if(loops.length)parts.push({id:'raster:'+o.id,name:o.name||'Shape '+o.id,color:'#182632',loops});
  }
  for(const L of jefLayers.filter(L=>!L.hidden&&L.fvSource?.rings?.length))parts.push({id:'jef:'+L.id,name:L.name||'Shape '+L.id,color:L.threadHex||'#182632',loops:L.fvSource.rings.map(r=>r.map(p=>layerPointWorld(p,L)))});
  for(const [index,L]of textLayers.entries()){if(L.hidden||!L.content?.trim())continue;let loops=textRegions(L).flat();if(!loops.length){const geometry=textRaster(L),clip=window.ClipperLib;if(geometry.paths&&clip){const offset=new clip.ClipperOffset(2,100);for(const path of geometry.paths){const move=textTransform(L);offset.AddPath(path.map(move).map(p=>({X:Math.round(p.x*10000),Y:Math.round(p.y*10000)})),clip.JoinType.jtRound,clip.EndType.etOpenRound);}const solution=[];offset.Execute(solution,Math.max(.25,(Number(L.height)||12)*.025)*5000);loops=solution.map(r=>r.map(p=>({x:p.X/10000,y:p.Y/10000})));}}if(loops.length)parts.push({id:'text:'+index,name:L.content,color:L.threadHex||L.color||'#182632',loops});}
  const pts=parts.flatMap(p=>p.loops.flat()),b=pts.length?layerBounding([pts]):{minx:-w/2,maxx:w/2,miny:-h/2,maxy:h/2};
  return {name:sourceName,width:b.maxx-b.minx,height:b.maxy-b.miny,bounds:b,parts,sourceDataUrl,imageFrame:{width:s.width,height:s.width*(sourceImage?.naturalHeight||maskCanvas.height)/Math.max(1,sourceImage?.naturalWidth||maskCanvas.width)},garmentLayout:garmentView?.snapshot(),selected:[...selectedParts]};
 },
 repaint(){render();},
 garmentSettings(){return garmentView?.snapshot();},
 setProductionPose(value){garmentView?.setPose?.(value);},
 setCustomGarment(value){garmentView?.setCustomGarment?.(value);},
 restoreEditHistory(h){const states=window.FervorFer.unwind(portableLayerState(JSON.parse(snapshotLayerState())),portableLayerEdits(h.layers||[]),30);if(states.some(s=>!Array.isArray(s.jefLayers)))throw Error('Invalid portable layer history.');layerHistory=states.map(s=>JSON.stringify(s));futureLayerHistory=(h.layerRedo||[]).slice(-30).map(s=>JSON.stringify(portableLayerState(s)));const masks=values=>(values||[]).slice(-15).filter(v=>typeof v==='string'&&/^data:image\/png;base64,/.test(v));undoStack=masks(h.maskUndo);redoStack=masks(h.maskRedo);undoKinds.splice(0,undoKinds.length,...(h.undoKinds||[...layerHistory.map(()=> 'layer'),...undoStack.map(()=> 'mask')]).filter(k=>['layer','mask'].includes(k)).slice(-45));redoKinds.splice(0,redoKinds.length,...(h.redoKinds||[]).filter(k=>['layer','mask'].includes(k)).slice(-45));},
 editHistory(){return {layers:window.FervorFer.revisions([...layerHistory.map(v=>portableLayerState(JSON.parse(v))),portableLayerState(JSON.parse(snapshotLayerState()))]),layerRedo:futureLayerHistory.map(v=>portableLayerState(JSON.parse(v))),maskUndo:undoStack.slice(),maskRedo:redoStack.slice(),undoKinds:undoKinds.slice(),redoKinds:redoKinds.slice()};},
 exportMachine:doExportJef,exportPreview:downloadPreviewPng,exportStitches:doExportSvg,exportJSON:exportProject,hasContent:hasProjectContent,
 fabrication(){rebuild();return {events:structuredClone(events),palette:machineThreadCodes(),cuts:JefCore.planTrims(events,trimOptions())};},
 snapshot(){return {...projectSnapshot(),fv18Blank:document.body.classList.contains('fv18-empty')};},
 async restore(data){if(!await loadProject(data,{id:data?.fileId,name:data?.sourceName}))throw Error('This textile project could not be restored.');document.body.classList.toggle('fv18-empty',!!data?.fv18Blank);},
 async loadSample(){
  if(garmentView?.multi&&document.body.classList.contains('fv18-empty')){
   const sample=await (await fetch(window.NOMU_SAMPLE)).blob();
   return this.addImage(new File([sample],'GALLOP_NOMU.png',{type:sample.type}));
  }
  if(await loadImage(window.NOMU_SAMPLE,'GALLOP_NOMU'))window.FervorDocs?.afterOpen();},
 async newBlank(name){restoreMachine('mc500','RE20b');previewThread='auto';previewOriginal=false;$('preview-thread').value='auto';$('preview-original').checked=false;const c=document.createElement('canvas');c.width=640;c.height=360;const ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);await loadImage(c.toDataURL('image/png'),name);document.body.classList.add('fv18-empty');window.FervorPersistence?.reset('stitch');setStatus('Blank canvas · drop artwork to begin','neutral');},
 async importArtwork(file){return handleUpload(file);},
 async importVectorPaths(document){return fvImportVectorPaths(document);},
 async addImage(file){const result=await addImageLayer(file);if(result)document.body.classList.remove('fv18-empty');return result;},
 async openRecent(item){return openSavedStitch(item);},
 currentFileId(){return currentProjectId;},
 async restoreSaved(item){
  
  if(!await loadProject(item.project,{id:item.id,name:item.name,storedSignature:item.signature}))throw Error('The stitch project could not be opened.');
  document.body.classList.toggle('fv18-empty',!!item.project.fv18Blank);
 },
 renameCurrent(name){sourceName=name;},
 async saveCurrent(){if(garmentView?.busy)await garmentView.busy;if(generationTimer){clearTimeout(generationTimer);rebuild();}clearTimeout(recentSaveTimer);recentSaveTimer=null;return storeRecentDesign({...projectSnapshot(),fv18Blank:document.body.classList.contains('fv18-empty')});},
 flushSave:flushRecentSave,
 openArtwork(){if(window.FervorMVP?.enabled)return window.FervorFiles.choose('stitch');switchTab('design');$('file-input').click();},
 currentName(){return sourceName||'Untitled design';},
 openNote(id){
  if(!annotations.some(note=>note.id===id))return;
  if(noteVisibility==='hidden')noteVisibility='pins';
  openedNote=id;render();
  const ui=noteElements.get(id);
  if(ui?.wrapper.hidden||!ui?.wrapper.getClientRects().length)window.FervorZoom?.fitHoop();
  render();noteElements.get(id)?.input.focus({preventScroll:true});
 },
 showGuide(){ $('guide').click(); },
 notify(message,error=false){alertMessage(message,error);},
 goToEditor(){switchTab('design');},
 hasSourceArtwork(){return mode==='image'&&!!sourceImage&&!vectorHandoff;},
 goToStage(id){switchStage(id);}
};

const partControlHomes=new Map();
let focusedOrderPart=null,checkedPart=null,reviewHighlight=null,satinFieldSlot=null;
const primarySatinFields=['satin-direction','satin-step','satin-limit'];
function selectedOrderKey(){
 if(selectedText>=0)return 'text:'+selectedText;
 if(selectedParts.size>1)return null;
 const parts=selectedPartRecords(),p=parts.length===1?parts[0]:null;
 return p?(p.kind==='raster'?'shape:':'jef:')+p.id:(!parts.length&&focusedOrderPart?.startsWith('manual:')?focusedOrderPart:null);
}
function syncOrderSelection(){
 const key=selectedOrderKey();
 for(const row of $('order-list').children){
  const active=row.dataset.orderKey===key;
  row.classList.toggle('selected',active);
  if(active)row.querySelector('.order-detail')?.setAttribute('aria-current','true');
  else row.querySelector('.order-detail')?.removeAttribute('aria-current');
 }
}
function selectOrderPart(key){
 const [kind,id]=key.split(':');
 focusedOrderPart=null;
 if(kind==='shape')selectObject(+id);
 else if(kind==='jef')selectJefLayer(+id);
 else if(kind==='text')selectText(+id);
 else{focusedOrderPart=key;selectObject(-1);}
 syncPartReview();render();
}
function bindPartReview(){
 const tray=$('fv-sew-tray');
 for(const control of [tray,...['shape-style','shape-angle','shape-spacing','layer-w','layer-h'].map(id=>$(id).closest('.sl-field'))]){
  const home=document.createComment('Part settings');
  control.before(home);partControlHomes.set(control,home);
 }
 const baseline=$('panel-stitches').querySelector('section.image-only');
 satinFieldSlot=document.createElement('div');satinFieldSlot.id='fv-primary-satin';
 $('spacing').closest('.sl-field').before(satinFieldSlot);
 satinFieldSlot.append(...primarySatinFields.map(id=>$(id).closest('.sl-field')));
 const shared=document.createElement('details');
 shared.className='sl-advanced';shared.id='fv-shared-satin';shared.hidden=true;
 const summary=document.createElement('summary');summary.textContent='Shared satin settings';
 shared.append(summary);$('fv-part-controls').after(shared);
 const defaults=document.createElement('details'),title=document.createElement('summary');
 defaults.id='fv-design-defaults';defaults.className='sl-advanced fv-design-defaults';title.textContent='Design-wide fill settings';
 baseline.before(defaults);defaults.append(title,baseline);defaults.open=true;
 $('fv-check-part').addEventListener('click',()=>{
  const key=selectedOrderKey();
  checkedPart=checkedPart===key?null:key;syncPartReview();render();
 });
 $('fv-review-sequence').addEventListener('click',()=>switchTab('order'));
 $('fv-logo-ratio').addEventListener('change',e=>{
  const layer=selectedLayer();if(!layer?.fvSource)return;
  captureLayerUndo();layer.fvKeepRatio=e.target.checked;scheduleRecentSave();
 });
 $('fv-part-lettering').addEventListener('click',()=>switchTab('text',true));
 syncPartReview();
}
function syncPartReview(){
 const slot=$('fv-part-controls');if(!slot)return;
 const key=selectedOrderKey(),inFill=currentTab==='stitches',active=key!==null;
 const [kind,id]=key?.split(':')||[];
 const layer=kind==='jef'?jefLayers.find(layer=>layer.id===+id):null,generated=layer?.fvSource;
 const ratio=$('fv-logo-ratio');
 ratio.closest('label').hidden=!(generated?.nomuFigure||generated?.oval);
 ratio.checked=layer?.fvKeepRatio!==false;
 const obj=kind==='shape'?objects[+id-1]:null;
 const rawFill=$('fv-design-defaults');
 if(rawFill){
  const collapsed=active&&mode==='image';
  if(rawFill.dataset.scoped!==String(collapsed)){rawFill.dataset.scoped=String(collapsed);rawFill.open=!collapsed;}
  rawFill.querySelector('summary').hidden=!collapsed;
  rawFill.hidden=mode!=='image';
 }
 for(const [control,home] of partControlHomes){
  const belongs=control.id==='fv-sew-tray'||control.querySelector('#layer-w,#layer-h')?generated:obj;
  if(inFill&&belongs){
   if(control.parentElement!==slot)slot.append(control);
  }
  else if(control.previousSibling!==home)home.after(control);
 }
 $('fv-part-review').hidden=!active;
 $('fv-part-lettering').hidden=kind!=='text';
 const family=stitchPatterns.family(UI.style.value),satin=family==='satin',simple=['outline','triple'].includes(family);
 const partFamily=obj?stitchPatterns.family(obj.style==='auto'?UI.style.value:obj.style):null;
 const partSatin=partFamily==='satin';
 if(satinFieldSlot){
  const shared=$('fv-shared-satin'),useShared=inFill&&partSatin;
  if(useShared&&satinFieldSlot.parentElement!==shared)shared.append(satinFieldSlot);
  else if(!useShared&&satinFieldSlot.parentElement===shared)$('spacing').closest('.sl-field').before(satinFieldSlot);
  shared.hidden=!useShared;
  satinFieldSlot.hidden=!useShared&&!satin&&UI.style.value!=='auto';
  $('spacing').closest('.sl-field').hidden=satin||simple;
  $('length').closest('.sl-field').hidden=satin;
  $('fill-angle').closest('.sl-field').hidden=simple||(satin&&$('satin-direction').value==='auto');
 }
 if(obj&&inFill){
  $('shape-spacing').closest('.sl-field').hidden=partSatin||['outline','triple'].includes(partFamily);
  $('shape-angle').closest('.sl-field').hidden=obj.style==='auto'||(partSatin&&(obj.chatDirection||$('satin-direction').value)==='auto')||['outline','triple'].includes(partFamily);
 }else for(const id of ['shape-spacing','shape-angle'])$(id).closest('.sl-field').hidden=false;
 const hint=$('fv-part-hint');
 hint.textContent=kind==='jef'&&!generated?'This part has existing needle paths. Review the sequence or digitize its source artwork to change the fill.':'';
 hint.hidden=!hint.textContent;
 syncOrderSelection();
 reviewHighlight=null;
 if(!active){checkedPart=null;return;}
 if(checkedPart!==key)checkedPart=null;
 const item=stitchOrderItems.find(part=>part.key===key),open=checkedPart===key;
 $('fv-part-title').textContent=item?.name||stitchOrderLabel(key);
 const button=$('fv-check-part');
 button.textContent=open?'Close check':'Check this part';button.setAttribute('aria-expanded',String(open));
 $('fv-part-result').hidden=!open;
 if(!open)return;
 const paths=item?.previewEvents||[];
 let previous=null,maxStitch=0,short=0,overlong=0,longestStitch=null;
 for(const point of paths){
  if(point.type==='stitch'&&previous){
   const length=dist(previous,point);
   if(length<.25&&!point.role&&!previous.role)short++;
   if(length>9)overlong++;
   if(length>maxStitch){maxStitch=length;longestStitch={from:previous,to:point};}
  }
  previous=point;
 }
 const jumps=(travelAudit?.jumps||[]).filter(j=>j.from.orderKey===key&&j.next.orderKey===key);
 const uncut=jumps.filter(j=>!j.cut&&j.distance>=3),longest=jumps.reduce((a,b)=>!a||b.distance>a.distance?b:a,null);
 reviewHighlight=uncut.reduce((a,b)=>!a||b.distance>a.distance?b:a,null)||(overlong?longestStitch:null)||longest;
 const highlight=reviewHighlight?(overlong&&reviewHighlight===longestStitch?'Highlighted the longest stitch.':'Highlighted '+(reviewHighlight.cut?'a marked cut':'an unmarked jump')+'.'):'';
 $('fv-part-report').textContent=paths.length
  ?[item.stitches.toLocaleString()+' stitches',jumps.length+' internal jumps',uncut.length+' unmarked ≥3 mm',
    'Longest stitch '+maxStitch.toFixed(1)+' mm'+(overlong?' · '+overlong+' over 9 mm':''),
    short?short+' untagged movements under 0.25 mm':'',highlight].filter(Boolean).join(' · ')
  :'This part has no active stitches.';
}
function drawPartReview(xy){
 if(!reviewHighlight||currentTab!=='stitches')return;
 const {from,to}=reviewHighlight,a=xy(from.x,from.y),b=xy(to.x,to.y);
 ctx.save();ctx.lineCap='round';ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);
 ctx.strokeStyle='#211813';ctx.lineWidth=6;ctx.stroke();
 ctx.strokeStyle='#ffc46d';ctx.lineWidth=3;ctx.setLineDash([5,4]);ctx.stroke();ctx.setLineDash([]);
 for(const p of [a,b]){ctx.beginPath();ctx.arc(p.x,p.y,4,0,Math.PI*2);ctx.fillStyle='#ffc46d';ctx.fill();}
 ctx.restore();
}