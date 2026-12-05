/* Shape Builder details: swept handles, real solid unions and preview finishes. */
window.MoldBuilderDetails=(()=>{
 const clamp=MoldMesh.clamp,rad=MoldMesh.outerRadius,tau=2*Math.PI;
 const finishes={
  stonewareCream:{color:[0.84, 0.79, 0.68],metalness:0,roughness:0.28},
  stonewareSage:{color:[0.45, 0.56, 0.47],metalness:0,roughness:0.3},
  stonewareCharcoal:{color:[0.24, 0.25, 0.26],metalness:0,roughness:0.44},
  boneChina:{color:[0.99, 0.96, 0.89],metalness:0,roughness:0.15},
  ceramicWhite:{color:[0.97, 0.97, 0.96],metalness:0,roughness:0.12},
  ceramicBlue:{color:[0.14, 0.25, 0.56],metalness:0,roughness:0.2},
  earthenwareGlaze:{color:[0.69, 0.4, 0.15],metalness:0,roughness:0.25},
  bisque:{color:[0.9, 0.83, 0.73],metalness:0,roughness:0.8},
  enamelCream:{color:[0.97, 0.92, 0.78],metalness:0,roughness:0.16},
  enamelNavy:{color:[0.1, 0.18, 0.29],metalness:0,roughness:0.14},

  titanium:{color:[.64,.67,.71],metalness:1,roughness:.33}, polishedTitanium:{color:[.72,.75,.78],metalness:1,roughness:.13},
  steel:{color:[.72,.75,.77],metalness:1,roughness:.26}, aluminum:{color:[.910,.918,.918],metalness:1,roughness:.39},
  bronze:{color:[.843,.663,.506],metalness:1,roughness:.42}, brass:{color:[.78,.61,.30],metalness:1,roughness:.27},
  copper:{color:[.81,.47,.32],metalness:1,roughness:.3}, silver:{color:[.86,.86,.88],metalness:1,roughness:.22},
  gold:{color:[1,.847,.569],metalness:1,roughness:.23}
 };
 const styles=['vertical','horizontal','wave','angular','twist','double','offset','arch','ribbon','oval','softsquare','tapered','sculptural','horizontal-ribbon','recurve','beaded'];
 const supported=p=>p.mode==='vessel'&&p.hollow!==false;
 const isNotch=p=>['notch','notch-pair'].includes(p.handleStyle);
 const active=p=>supported(p)&&(isNotch(p)||styles.includes(p.handleStyle));
 const vsub=(a,b)=>a.map((x,i)=>x-b[i]),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],norm=a=>{const l=Math.hypot(...a)||1;return a.map(x=>x/l);};
 function tube(p,angle,style=p.handleStyle,onRoots){
  const radius=clamp((Number(p.handleThickness)||5)/2,.4,Math.min(8,p.height*.07)),margin=radius+1;
  const usable=Math.max(1,p.height-2*margin),span=clamp(Number(p.handleSpan)||32,Math.min(6,usable),Math.max(6,usable));
  const horizontal=style==='horizontal'||style==='horizontal-ribbon',halfHeight=horizontal?0:Math.min(span,usable)/2;
  const mid=clamp(p.height*clamp((Number(p.handlePosition)||50)/100,.05,.95),margin+halfHeight,p.height-margin-halfHeight);
  const reach=clamp(Number(p.handleReach)||18,radius*2+1,70),a0=angle*Math.PI/180,half=Math.min(span,usable)/2,embed=Math.min(.8,p.wall*.42);
  const sweep=clamp((horizontal?Math.max(6,Number(p.handleSpan)||32)/2:half)/Math.max(4,rad(p,mid)),.13,1.2),n=80,k=32;
  const sweepFraction=i=>{const u=i/n;return u*u*(3-2*u);};
  const centers=Array.from({length:n+1},(_,i)=>{
   const t=sweepFraction(i),b=Math.sin(Math.PI*t),v=Math.cos(Math.PI*t),z=horizontal?mid:mid+half*v;
   let bulge=reach*b,theta=a0+(horizontal?sweep*v:0),zz=z;
   if(style==='wave'){theta+=.22*Math.sin(2*Math.PI*t)*b;bulge*=1+.20*Math.sin(4*Math.PI*t);}
   if(style==='angular')bulge=reach*Math.min(1,b*1.5);
   if(style==='twist'){theta+=.34*Math.sin(2*Math.PI*t)*b;bulge*=1+.12*Math.sin(2*Math.PI*t);}
   if(style==='offset'){theta+=.36*b;bulge*=1+.25*v;}
   if(style==='arch'){bulge=reach*b*(1+.32*v);}
   if(style==='softsquare')bulge=reach*Math.sin(Math.PI*t)**.42;
   if(style==='oval')bulge=reach*b*(.9+.1*b);
   if(style==='tapered')bulge=reach*b*(1+.30*v);
   if(style==='sculptural'){theta+=.22*Math.sin(2*Math.PI*t)*b;bulge=reach*b*(1+.23*Math.sin(3*Math.PI*t));}
   if(style==='recurve')bulge=reach*b*(1-.27*Math.sin(3*Math.PI*t));
   const attachmentRadius=horizontal?MoldMesh.crossRadius(p,rad(p,z),theta):((1-t)*MoldMesh.crossRadius(p,rad(p,mid+half),a0)+t*MoldMesh.crossRadius(p,rad(p,mid-half),a0));const r=(p.handleFit==='fixed'?attachmentRadius:MoldMesh.crossRadius(p,rad(p,z),theta))-embed+bulge;return [r*Math.cos(theta),r*Math.sin(theta),zz];
  });
  {{FV:file:studio/mold/handle-roots.js}}
  const rings=centers.map((c,i)=>{
   const tangent=norm(vsub(centers[Math.min(n,i+1)],centers[Math.max(0,i-1)]));
   const ref=horizontal?[0,0,1]:[-Math.sin(a0),Math.cos(a0),0];const normal=norm(cross(ref,tangent)),binormal=norm(cross(tangent,normal));
   return Array.from({length:k},(_,j)=>{const t=sweepFraction(i),a=tau*j/k+(style==='twist'?t*Math.PI:0),r=radius*(style==='beaded'?1+.12*Math.cos(8*Math.PI*t):style==='tapered'?.8+.32*Math.sin(Math.PI*t):1),s=r*(style==='twist'?.65:style==='ribbon'||style==='horizontal-ribbon'?.5:1);
    const point=c.map((x,q)=>x+r*Math.cos(a)*normal[q]+s*Math.sin(a)*binormal[q]);
    return fitRoot(point,c,i);});
  });
  if(onRoots)onRoots([centers[0],centers[n]]);
  const faces=[];capRoot(0,faces,rings[0]);
  for(let i=1;i<=n;i++)for(let j=0;j<k;j++){const l=(j+1)%k,a=rings[i-1],b=rings[i];faces.push([a[j],a[l],b[l]],[a[j],b[l],b[j]]);}
  capRoot(n,faces,rings[n]);return faces;
 }
 function solid(api,faces){
  const positions=[],indices=[],map=new Map();for(const tri of faces)for(const pt of tri){
   const q=pt.map(Math.fround),key=q.join(',');let i=map.get(key);if(i===undefined){i=positions.length/3;map.set(key,i);positions.push(...q);}indices.push(i);
  }
  const input=new api.Mesh({numProp:3,vertProperties:Float32Array.from(positions),triVerts:Uint32Array.from(indices)});input.merge();const s=new api.Manifold(input);
  if(s.status()!=='NoError'||s.isEmpty()){const msg=s.status();s.delete();throw Error('Invalid handle or vessel geometry: '+msg); }return s;
 }
 function triangles(s){if(s.status()!=='NoError'||s.isEmpty())throw Error('Handle operation failed: '+s.status());const m=s.getMesh(),v=m.vertProperties,n=m.numProp,ix=m.triVerts,out=[];
  for(let i=0;i<ix.length;i+=3)out.push([ix[i],ix[i+1],ix[i+2]].map(j=>[v[j*n],v[j*n+1],v[j*n+2]]));return out;
 }
 function notchWidth(p){
  const radius=MoldMesh.crossRadius(p,rad(p,p.height),(p.handleAngle||0)*Math.PI/180+Math.PI/2);
  return Number(p.notchWidth)||Math.max(1,Math.round(Math.min(28,radius*.85)*2)/2);
 }
 function notchCutter(api,p,angle){
  const width=notchWidth(p),depth=Number(p.notchDepth)||6;
  if(depth>=p.height-p.base)throw Error('Reduce notch depth to keep it above the base.');
  const a=angle*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
  const sideRadius=MoldMesh.crossRadius(p,rad(p,p.height),a+Math.PI/2);
  if(width>=2*sideRadius)throw Error('Choose a notch width smaller than the rim diameter.');
  const reach=Math.max(...p.profile)+(Number(p.lipWidth)||0)+10;
  const cutter=api.Manifold.cylinder(1,1,1,80);
  try{return cutter.transform([-s*width/2,c*width/2,0,0, 0,0,depth,0, c*reach,s*reach,0,0, 0,0,p.height,1]);}
  finally{cutter.delete();}
 }
 function build(api,p,faces,limit=p.height){let body=solid(api,faces),operand=null,next=null;try{
  const angle=Number(p.handleAngle)||0,angles=p.handleStyle==='double'||p.handleStyle==='notch-pair'?[angle,angle+180]:[angle];
  for(const a of angles){operand=isNotch(p)?notchCutter(api,p,a):solid(api,tube(p,a,p.handleStyle==='double'?'vertical':p.handleStyle));
   next=isNotch(p)?body.subtract(operand):body.add(operand);
   if(isNotch(p)&&body.volume()-next.volume()<1e-6)throw Error('The notch missed the rim. Check its depth and width.');
   if(next.status()!=='NoError'||next.isEmpty())throw Error('Handle cannot be joined to this profile. Adjust the size or position.');
   const components=next.decompose();const count=components.length;components.forEach(x=>x.delete());if(count!==1)throw Error('Handle did not attach to the vessel. Adjust its position or thickness.');
   body.delete();operand.delete();body=next;next=operand=null;
  }
  if(limit<p.height-1e-6){next=body.trimByPlane([0,0,-1],-limit);if(next.isEmpty())return [];return triangles(next);}return triangles(body);
 }finally{body?.delete();operand?.delete();next?.delete();}}
 function clip(api,faces,limit){let body=solid(api,faces),cut;try{cut=body.trimByPlane([0,0,-1],-limit);return cut.isEmpty()?[]:triangles(cut);}finally{body.delete();cut?.delete();}}
 return {finishes,styles,supported,isNotch,notchWidth,active,tube,solid,triangles,build,clip};
})();
