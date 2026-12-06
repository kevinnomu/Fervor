/* FERVOR physical compiler — independent geometry and numerical models.
 * Coordinates in mm. The triangulation is a constrained Delaunay refinement
 * of polygon boundary segments; mesh skeleton is an approximation, not an
 * exact segment-Voronoi medial axis. */
const fvMath=(function(){
 const EPS=1e-8,dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),cross=(a,b,c)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
 const key=(a,b)=>a<b?a+':'+b:b+':'+a;
 function triangulate(rings){
  const edges=[],ys=new Set();
  for(const r of rings){for(let i=0;i<r.length;i++){const a=r[i],b=r[(i+1)%r.length];if(!Number.isFinite(a.x+a.y))throw Error('Invalid boundary');ys.add(a.y);if(dist(a,b)>EPS)edges.push([a,b]);}}
  if(edges.length>420)throw Error('Mesh limited to 420 boundary edges. Simplify the design.');
  const levels=[...ys].sort((a,b)=>a-b);if(levels.length<2)return {vertices:[],triangles:[],constraints:[],converged:true};
  const xAt=([a,b],y)=>a.x+(b.x-a.x)*(y-a.y)/(b.y-a.y);
  const rows=levels.map(y=>{const xs=[];for(const e of edges){const [a,b]=e;if(Math.abs(a.y-b.y)<EPS){if(Math.abs(y-a.y)<EPS)xs.push(a.x,b.x);}else if(y>=Math.min(a.y,b.y)-EPS&&y<=Math.max(a.y,b.y)+EPS)xs.push(xAt(e,y));}return xs.sort((a,b)=>a-b).filter((x,i,a)=>!i||x-a[i-1]>EPS);});
  const vertices=[],map=new Map(),triangles=[];
  function vertex(x,y){const k=Math.round(x*1e7)+','+Math.round(y*1e7);if(!map.has(k)){map.set(k,vertices.length);vertices.push({x,y});}return map.get(k);}
  function tri(a,b,c){const v=cross(vertices[a],vertices[b],vertices[c]);if(Math.abs(v)<EPS)return;if(v<0)[b,c]=[c,b];triangles.push([a,b,c]);}
  for(let k=0;k<levels.length-1;k++){const y0=levels[k],y1=levels[k+1],ym=(y0+y1)/2;if(y1-y0<EPS)continue;
   const active=edges.filter(([a,b])=>ym>Math.min(a.y,b.y)&&ym<Math.max(a.y,b.y)).sort((a,b)=>xAt(a,ym)-xAt(b,ym));
   if(active.length%2)throw Error('Non-manifold polygon boundary.');
   for(let j=0;j<active.length;j+=2){const l=active[j],r=active[j+1],lo0=xAt(l,y0),hi0=xAt(r,y0),lo1=xAt(l,y1),hi1=xAt(r,y1);
    function chain(row,lo,hi,y){return [lo,...row.filter(x=>x>lo+EPS&&x<hi-EPS),hi].filter((x,i,a)=>!i||x-a[i-1]>EPS).map(x=>vertex(x,y));}
    const A=chain(rows[k],lo0,hi0,y0),B=chain(rows[k+1],lo1,hi1,y1);let i=0,m=0;
    while(i<A.length-1||m<B.length-1){if(m===B.length-1||i<A.length-1&&dist(vertices[A[i+1]],vertices[B[m]])<=dist(vertices[A[i]],vertices[B[m+1]])){tri(A[i],A[i+1],B[m]);i++;}else{tri(A[i],B[m+1],B[m]);m++;}}
   }
   if(triangles.length>5000)throw Error('Triangulation exceeds the interactive mesh limit.');
  }
  function incidence(){const m=new Map();triangles.forEach((t,i)=>{for(let j=0;j<3;j++){const a=t[j],b=t[(j+1)%3],k=key(a,b);if(!m.has(k))m.set(k,[]);m.get(k).push({i,a,b,c:t[(j+2)%3]});}});return m;}
  const boundary=new Set([...incidence()].filter(([,v])=>v.length===1).map(([k])=>k));
  function inCircle(a,b,c,d){const x=a.x-d.x,y=a.y-d.y,u=b.x-d.x,v=b.y-d.y,p=c.x-d.x,q=c.y-d.y;return (x*x+y*y)*(u*q-v*p)-(u*u+v*v)*(x*q-y*p)+(p*p+q*q)*(x*v-y*u);}
  const ccw=(a,b,c)=>cross(vertices[a],vertices[b],vertices[c])>0?[a,b,c]:[a,c,b];
  let flips=0,converged=false;
  for(let pass=0;pass<100;pass++){const inc=incidence(),used=new Set();let changed=false;
   for(const [k,pair] of inc){if(boundary.has(k)||pair.length!==2)continue;const [u,v]=pair;if(used.has(u.i)||used.has(v.i))continue;
    const {a,b,c}=u,d=v.c,A=vertices[a],B=vertices[b],C=vertices[c],D=vertices[d];
    if(cross(C,D,A)*cross(C,D,B)>=-EPS||inc.has(key(c,d)))continue;
    if(inCircle(A,B,C,D)<=1e-7)continue;
    triangles[u.i]=ccw(c,d,a);triangles[v.i]=ccw(d,c,b);used.add(u.i);used.add(v.i);changed=true;flips++;
   }if(!changed){converged=true;break;}
  }
  return {vertices,triangles,constraints:[...boundary].map(k=>k.split(':').map(Number)),flips,converged};
 }
 function skeleton(mesh){
  const {vertices,triangles}=mesh,centers=triangles.map(t=>{const [a,b,c]=t.map(i=>vertices[i]),u=dist(b,c),v=dist(c,a),w=dist(a,b),s=u+v+w;return {x:(a.x*u+b.x*v+c.x*w)/s,y:(a.y*u+b.y*v+c.y*w)/s};});
  const owner=new Map(),nodes=centers.slice(),edges=[];
  triangles.forEach((t,i)=>{for(let k=0;k<3;k++){const a=t[k],b=t[(k+1)%3],id=key(a,b);if(owner.has(id)){const j=owner.get(id),p=vertices[a],q=vertices[b],m=nodes.length;nodes.push({x:(p.x+q.x)/2,y:(p.y+q.y)/2});edges.push({a:j,b:m,w:dist(nodes[j],nodes[m])},{a:i,b:m,w:dist(nodes[i],nodes[m])});}else owner.set(id,i);}});
  const adj=Array.from({length:nodes.length},()=>[]);edges.forEach((e,i)=>{adj[e.a].push(i);adj[e.b].push(i);});
  const used=new Set(),branches=[];
  function branch(start,i){const path=[start];let cur=start;while(!used.has(i)){used.add(i);const e=edges[i];cur=e.a===cur?e.b:e.a;path.push(cur);if(adj[cur].length!==2)break;i=adj[cur].find(j=>!used.has(j));if(i===undefined)break;}return path;}
  for(let i=0;i<adj.length;i++)if(adj[i].length!==2)for(const e of adj[i])if(!used.has(e))branches.push(branch(i,e));
  for(let i=0;i<edges.length;i++)if(!used.has(i))branches.push(branch(edges[i].a,i));
  return {nodes,edges,branches};
 }
 // Exact undirected route inspection on a connected graph: shortest-path
 // metric, minimum-weight perfect matching of odd nodes, then Euler circuit.
 // Exponential matching is deliberately bounded to 18 odd vertices.
 function postman(nodes,edges,start=0){
  const n=nodes.length;if(!n||!edges.length)throw Error('Empty route graph');if(n>5000||edges.length>15000)throw Error('Route graph too large.');
  const adj=Array.from({length:n},()=>[]);edges.forEach((e,i)=>{if(!Number.isInteger(e.a)||!Number.isInteger(e.b)||e.a<0||e.b<0||e.a>=n||e.b>=n||!Number.isFinite(e.w)||e.w<0)throw Error('Invalid graph edge');adj[e.a].push(i);adj[e.b].push(i);});
  if(!adj[start]?.length)start=adj.findIndex(a=>a.length);
  const odd=adj.flatMap((a,i)=>a.length%2?[i]:[]);if(odd.length>18)throw Error('Exact route limited to 18 odd vertices.');
  function shortest(source){const d=Array(n).fill(Infinity),prev=Array(n).fill(-1),seen=new Uint8Array(n);d[source]=0;
   for(let k=0;k<n;k++){let u=-1;for(let i=0;i<n;i++)if(!seen[i]&&(u<0||d[i]<d[u]))u=i;if(u<0||!Number.isFinite(d[u]))break;seen[u]=1;
    for(const i of adj[u]){const e=edges[i],v=e.a===u?e.b:e.a;if(d[u]+e.w<d[v]-EPS){d[v]=d[u]+e.w;prev[v]=i;}}}return {d,prev};}
  if(shortest(start).d.some((v,i)=>adj[i].length&&!Number.isFinite(v)))throw Error('Route graph is disconnected.');
  const shortestPaths=odd.map(shortest),memo=new Map([[0,{cost:0}]]),full=(1<<odd.length)-1;
  function match(mask){if(memo.has(mask))return memo.get(mask);const bit=mask&-mask,i=31-Math.clz32(bit),rest=mask^bit;let best={cost:Infinity};for(let j=i+1;j<odd.length;j++)if(rest&(1<<j)){const next=rest^(1<<j),cost=shortestPaths[i].d[odd[j]]+match(next).cost;if(cost<best.cost)best={cost,i,j,next};}memo.set(mask,best);return best;}
  const copies=edges.map(e=>({...e})),extra=match(full).cost;
  for(let mask=full;mask;){const {i,j,next}=match(mask),source=odd[i];let cur=odd[j];while(cur!==source){const edge=edges[shortestPaths[i].prev[cur]];if(!edge)throw Error('Unreachable matching');copies.push({...edge});cur=edge.a===cur?edge.b:edge.a;}mask=next;}
  const all=Array.from({length:n},()=>[]);copies.forEach((e,i)=>{all[e.a].push(i);all[e.b].push(i);});const stack=[start],route=[],used=new Uint8Array(copies.length);
  while(stack.length){const u=stack.at(-1);while(all[u].length&&used[all[u].at(-1)])all[u].pop();if(!all[u].length){route.push(stack.pop());continue;}const i=all[u].pop(),e=copies[i];used[i]=1;stack.push(e.a===u?e.b:e.a);}
  if(used.some(v=>!v))throw Error('Euler traversal incomplete');return {route:route.reverse(),cost:edges.reduce((s,e)=>s+e.w,0)+extra,extra,odd:odd.length};
 }
 // Bayesian normal-normal updating of the required per-edge pull correction.
 // Width observations are conditional on measured applied compensation.
 function posterior(prior,records,sigma=.12,priorSd=.12){
  let precision=1/(priorSd*priorSd),weighted=prior*precision,count=0;
  for(const r of records){if(r.breaks!==0||r.rating<3||!(r.expected>0)||!(r.actual>0))continue;const applied=Number(r.appliedPull??r.settings?.pullComp);if(!Number.isFinite(applied))continue;
   const target=applied+(r.expected-r.actual)/2,variance=sigma*sigma*Math.max(1,5/Math.max(1,r.rating));
   if(target<-.3||target>1.2)continue;precision+=1/variance;weighted+=target/variance;count++;}
  const mean=weighted/precision,sd=Math.sqrt(1/precision);return {mean:Math.max(.05,Math.min(.6,mean)),sd,low:Math.max(.05,mean-1.96*sd),high:Math.min(.6,mean+1.96*sd),count};
 }
 // Linear triangular, orthotropic plane-stress membrane. Fixed rectangular
 // perimeter represents an idealized hoop clamp. Thread tension is an
 // assumed force pair at needle locations; material values are hypotheses.
 function membrane(paths,options={}){
  const points=paths.flat();if(points.length<2)throw Error('Generate stitches before simulating.');
  const bounds=points.reduce((b,p)=>({minX:Math.min(b.minX,p.x),maxX:Math.max(b.maxX,p.x),minY:Math.min(b.minY,p.y),maxY:Math.max(b.maxY,p.y)}),{minX:Infinity,maxX:-Infinity,minY:Infinity,maxY:-Infinity});
  const pad=Math.max(4,Math.max(bounds.maxX-bounds.minX,bounds.maxY-bounds.minY)*.15),x0=bounds.minX-pad,y0=bounds.minY-pad,w=bounds.maxX-bounds.minX+2*pad,h=bounds.maxY-bounds.minY+2*pad;
  const nx=Math.max(6,Math.min(28,Math.ceil(w/3))),ny=Math.max(6,Math.min(28,Math.ceil(h/3))),dx=w/nx,dy=h/ny,n=(nx+1)*(ny+1),N=2*n;
  const E1=Math.max(.1,options.warp||8),E2=Math.max(.1,options.weft||5),G=Math.max(.05,options.shear||2),nu=.24,den=1-nu*nu*E2/E1;if(den<=0)throw Error('Unstable material model.');
  const D=[[E1/den,nu*E2/den,0],[nu*E2/den,E2/den,0],[0,0,G]],v=[],tri=[],rows=Array.from({length:N},()=>new Map()),load=new Float64Array(N),fixed=new Uint8Array(N);
  for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){v.push({x:x0+i*dx,y:y0+j*dy});if(!i||!j||i===nx||j===ny)fixed[2*(v.length-1)]=fixed[2*(v.length-1)+1]=1;}
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const a=j*(nx+1)+i,b=a+1,c=a+nx+1,d=c+1;tri.push([a,b,d],[a,d,c]);}
  const elements=[];
  for(const t of tri){const [a,b,c]=t.map(i=>v[i]),area=cross(a,b,c)/2,bi=[b.y-c.y,c.y-a.y,a.y-b.y],ci=[c.x-b.x,a.x-c.x,b.x-a.x],B=[[],[],[]],ids=t.flatMap(i=>[2*i,2*i+1]);
   for(let i=0;i<3;i++){B[0].push(bi[i]/(2*area),0);B[1].push(0,ci[i]/(2*area));B[2].push(ci[i]/(2*area),bi[i]/(2*area));}
   elements.push({t,B,ids});for(let i=0;i<6;i++)for(let j=0;j<6;j++){let k=0;for(let a=0;a<3;a++)for(let b=0;b<3;b++)k+=B[a][i]*D[a][b]*B[b][j]*area;const r=rows[ids[i]];r.set(ids[j],(r.get(ids[j])||0)+k);}
  }
  function apply(p,fx,fy){const i=Math.max(0,Math.min(nx-1,Math.floor((p.x-x0)/dx))),j=Math.max(0,Math.min(ny-1,Math.floor((p.y-y0)/dy))),u=(p.x-x0)/dx-i,z=(p.y-y0)/dy-j,a=j*(nx+1)+i,b=a+1,c=a+nx+1,d=c+1;
   const weights=u>=z?[[a,1-u],[b,u-z],[d,z]]:[[a,1-z],[d,u],[c,z-u]];for(const [id,k] of weights){load[id*2]+=fx*k;load[id*2+1]+=fy*k;}}
  const tension=Math.max(0,Math.min(.3,options.tension??.015));
  for(const path of paths)for(let i=1;i<path.length;i++){const a=path[i-1],b=path[i],l=dist(a,b);if(l<.05||b.travel)continue;const fx=tension*(b.x-a.x)/l,fy=tension*(b.y-a.y)/l;apply(a,fx,fy);apply(b,-fx,-fy);}
  for(let i=0;i<N;i++)if(fixed[i])load[i]=0;
  const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),mul=a=>Float64Array.from(rows,(r,i)=>{if(fixed[i])return 0;let s=0;for(const [j,k] of r)if(!fixed[j])s+=k*a[j];return s;});
  const u=new Float64Array(N),r=load.slice(),p=r.slice(),initial=Math.sqrt(dot(r,r));let rr=dot(r,r),iterations=0,converged=initial<1e-12;
  for(;iterations<800&&!converged;iterations++){const Ap=mul(p),div=dot(p,Ap);if(div<=1e-20)break;const alpha=rr/div;for(let i=0;i<N;i++){u[i]+=alpha*p[i];r[i]-=alpha*Ap[i];}const next=dot(r,r);if(Math.sqrt(next)<=Math.max(1e-10,initial*1e-6)){converged=true;break;}const beta=next/rr;for(let i=0;i<N;i++)p[i]=r[i]+beta*p[i];rr=next;}
  let maxDisplacement=0,maxStrain=0;const strains=[];
  for(let i=0;i<n;i++)maxDisplacement=Math.max(maxDisplacement,Math.hypot(u[2*i],u[2*i+1]));
  for(const e of elements){const [ex,ey,g]=e.B.map(b=>b.reduce((s,x,i)=>s+x*u[e.ids[i]],0)),z=Math.max(Math.abs((ex+ey)/2+Math.hypot((ex-ey)/2,g/2)),Math.abs((ex+ey)/2-Math.hypot((ex-ey)/2,g/2)));maxStrain=Math.max(maxStrain,z);strains.push(z);}
  return {vertices:v,triangles:tri,strains,displacements:v.map((p,i)=>({x:u[2*i],y:u[2*i+1]})),maxDisplacement,maxStrain,converged,iterations};
 }
 return {triangulate,skeleton,postman,posterior,membrane};
})();
if(typeof module==='object'&&module.exports)module.exports=fvMath;
