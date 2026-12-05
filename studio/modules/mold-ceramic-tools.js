// Z is the vessel axis. Both plaster pieces separate radially along Y.
window.MoldCeramicTools=(()=>{
 'use strict';
 // Planar mug handle, with both root openings accessible from one plaster block face.
function addHandleTool(p, factors, wall, skin, api, own, box, include) {
 let roots;
 const M=api.Manifold, raw=MoldBuilderDetails.tube(p,0,p.handleStyle,ends=>{roots=ends.map(v=>v.map((x,i)=>x*factors[i]));});
 const faces=raw.map(t=>t.map(v=>v.map((x,i)=>Math.abs(x)<1e-7?0:x*factors[i])));
 const handle=own(MoldBuilderDetails.solid(api,faces));
 include('handle-master',faces);
 const bounds=handle.boundingBox(),lo=bounds.min.map(x=>x-wall),hi=bounds.max.map(x=>x+wall);
 if(roots.some(r=>Math.abs(r[1])>.001)||roots[0][2]<=roots[1][2])throw Error('Cannot locate both handle attachment faces for the fill and vent channels.');
 let cavity=handle;
 const channelRadius=Math.min((Number(p.handleThickness)||5)*.22,2)*Math.min(...factors);
 for(const root of roots){
  const depth=root[0]-lo[0]+channelRadius;
  const runner=own(own(own(own(M.cylinder(depth+.25,channelRadius,channelRadius,24)).rotate([0,0,7.5])).rotate([0,90,0])).translate([lo[0]-.25,0,root[2]]));
  cavity=own(cavity.add(runner));
 }
 const keyRadius=Math.min(4,wall*.2);
 for(const side of [-1,1]){
  const low=[lo[0],side<0?lo[1]:0,lo[2]],high=[hi[0],side<0?0:hi[1],hi[2]];
  let negative=own(box(low,high).subtract(cavity));
  for(const z of [lo[2]+wall*.55,hi[2]-wall*.55]){
   const key=own(own(M.sphere(keyRadius+(side<0?.2:0),24)).translate([hi[0]-wall*.5,0,z]));
   negative=side<0?own(negative.subtract(key)):own(negative.add(own(key.trimByPlane([0,-1,0],0))));
  }
  const part=side<0?'A':'B';
  include('handle-plaster-'+part,MoldBuilderDetails.triangles(negative));
  const bed=skin+keyRadius;
  const frame=box([lo[0]-skin,side<0?lo[1]:-bed,lo[2]-skin],[hi[0]+skin,side<0?bed:hi[1],hi[2]+skin]);
  const tray=own(own(frame.subtract(negative)).rotate([side*90,0,0]));
  include('print-handle-case-'+part,MoldBuilderDetails.triangles(own(tray.translate([0,0,-tray.boundingBox().min[2]]))));
 }
 return {partingPlane:'Local Y = 0',bodyAttachmentAngleDegrees:Number(p.handleAngle)||0,trialChannelDiameterMm:2*channelRadius,
  review:'Orient both root channels upward. Confirm feed, venting and release on a test cast. Trim feed stubs and fit both roots to the body at leather-hard stage.'};
}

 function vesselObstruction(p){
  if(!p||p.mode!=='vessel'||!p.hollow||FervorUtensils.has(p))return 'Start with an open, hollow profile vessel in Shape Builder.';
  if(MoldBuilderDetails.active(p)&&p.handleStyle!=='vertical')return 'This handle shape needs its own parting and release analysis. Select a plain vertical handle for a separate keyed handle mold.';
  if((p.crossSection||'circle')!=='circle')return 'This cross-section needs a directional release review. The automatic split supports round profiles.';
  if(p.marks?.length||p.bands?.length||p.clay?.length||MoldForms.active(p))return 'Relief or sculpted surfaces need an undercut review. Automatic tooling would omit that detail.';
  if(Math.min(...p.profile)<=0||MoldMesh.outerRadius(p,p.height)<=p.wall)return 'The pole or closed rim prevents the open pour and drain passage.';
  return '';
 }
 function obstruction(p,c){
  const reason=vesselObstruction(p);if(reason)return reason;
  if(MoldBuilderDetails.active(p)&&c&&Math.abs(MoldMaterialGuide.factors(c)[0]-MoldMaterialGuide.factors(c)[1])>.000001)return 'The rotated handle needs equal X and Y shrinkage or a studio-designed joint.';
  if(c?.id!=='porcelain')return 'Assign the porcelain slip-casting process under Materials before generating plaster tooling.';
  return '';
 }
 function checked(faces,label){
  const bytes=MoldMesh.stl(faces);MoldSTL.validateBinary(bytes);
  const restored=MoldSTL.read(bytes,true),m=FervorObjectInspect.connectivity(restored);
  const target=MoldMaterialGuide.sizeOf(faces),actual=MoldMaterialGuide.sizeOf(restored);
  if(target.some((v,k)=>Math.abs(v-actual[k])>.01))throw Error(label+' changed dimensions at STL precision.');
  if(m.shells!==1||m.boundary||m.nonmanifold||m.degenerate||m.reversed)throw Error(label+' did not pass the STL round-trip check.');
  return new Uint8Array(bytes);
 }
 function outerMaster(p,c){
   const levels=MoldMesh.vesselLevels(p,MoldMesh.vesselResolution(p).sections,p.height);
   const n=MoldMesh.vesselResolution(p).n,f=MoldMaterialGuide.factors(c);
   const rings=levels.map(z=>Array.from({length:n},(_,j)=>{
    const radius=MoldMesh.outerRadius(p,z),angle=2*Math.PI*j/n;
    return [radius*Math.cos(angle)*f[0],radius*Math.sin(angle)*f[1],z*f[2]];
   }));
   const triangles=[],bottom=[0,0,0],top=[0,0,p.height*f[2]];
   for(let j=0;j<n;j++){
    const k=(j+1)%n;triangles.push([bottom,rings[0][k],rings[0][j]],[top,rings.at(-1)[j],rings.at(-1)[k]]);
    for(let i=1;i<rings.length;i++){
     const a=rings[i-1],b=rings[i];triangles.push([a[j],a[k],b[k]],[a[j],b[k],b[j]]);
    }
   }
   const height=top[2];
   const radius=Math.max(...levels.map(z=>MoldMesh.outerRadius(p,z)));
   return {triangles,rings,height,radius,f};
 }
 async function generate(p,c,wall,skin,removableFoot=false){
  const reason=obstruction(p,c);if(reason)throw Error(reason);
  if(!Number.isFinite(wall)||wall<8||wall>80||!Number.isFinite(skin)||skin<2||skin>12)throw Error('Use a plaster margin of 8–80 mm and a case wall of 2–12 mm.');
  const api=await MoldBuilderKernel(),M=api.Manifold,owned=[];
  const own=o=>(owned.push(o),o);
  const box=(lo,hi)=>own(own(M.cube(hi.map((v,i)=>v-lo[i]))).translate(lo));
  try{
   // Fill the interior of the *same exterior* after meshing, so a rolled lip is retained.
   const exterior=MoldMesh.vessel(p),{triangles,rings,height,radius,f}=outerMaster(p,c);
   const master=own(MoldBuilderDetails.solid(api,triangles));
   const x=radius*f[0]+wall,y=radius*f[1]+wall,z0=-wall,z1=height;
   const fileMap=new Map(),components=[];
   function include(name,faces){
    fileMap.set(name+'.stl',checked(faces,name));
    components.push({name,dimensionsMm:MoldMaterialGuide.sizeOf(faces),triangles:faces.length});
   }
   include('compensated-solid-master',triangles);
   const plaster=[],keyR=Math.min(wall*.22,5);
   if(removableFoot){
    // Locate the side pieces against external stops so each side case has a straight release.
    const edge=keyR*2+.3;
    let foot=box([-x-edge,-y-edge,z0],[x+edge,y+edge,0]);
    for(const sign of [-1,1]){
     const xEdge=sign*(x+.25+keyR),yEdge=sign*(y+.25+keyR);
     foot=own(foot.add(box([xEdge-keyR,-keyR,-1],[xEdge+keyR,keyR,keyR])));
     foot=own(foot.add(box([-keyR,yEdge-keyR,-1],[keyR,yEdge+keyR,keyR])));
    }
    include('plaster-foot',MoldBuilderDetails.triangles(foot));plaster.push(foot.volume()/1000);
    const blank=box([-x-edge-skin,-y-edge-skin,z0],[x+edge+skin,y+edge+skin,keyR+skin]);
    const inverted=own(own(blank.subtract(foot)).rotate([180,0,0]));
    include('print-foot-case',MoldBuilderDetails.triangles(own(inverted.translate([0,0,-inverted.boundingBox().min[2]]))));
   }
   for(const side of [-1,1]){
    const lo=[-x,side<0?-y:0,removableFoot?0:z0],hi=[x,side<0?0:y,z1];
    const blank=box(lo,hi);let mold=own(blank.subtract(master));
    // Matching tapered hemispheres on the flat parting face stay outside the cavity.
    for(const t of [.22,.7]){
     const key=own(own(M.sphere(keyR+(side<0?.2:0),24)).translate([x-wall*.45,0,lo[2]+(z1-lo[2])*t]));
     if(side<0)mold=own(mold.subtract(key));
     else mold=own(mold.add(own(key.trimByPlane([0,-1,0],0))));
    }
    const letter=side<0?'A':'B';
    include('plaster-half-'+letter,MoldBuilderDetails.triangles(mold));plaster.push(mold.volume()/1000);
    // Cast each half face up against a positive bed. Leave the back open for plaster.
    const bed=skin+keyR;
    const shell=box([-x-skin,side<0?-y:-bed,lo[2]-skin],[x+skin,side<0?bed:y,z1+skin]);
    const tray=own(shell.subtract(mold));
    const printTray=own(tray.rotate([side*90,0,0]));
    const placed=own(printTray.translate([0,0,-printTray.boundingBox().min[2]]));
    include('print-plaster-case-'+letter,MoldBuilderDetails.triangles(placed));
   }
   const report={units:'mm',status:'Digital prototype for ceramic studio review',split:'Y = 0; separate A toward −Y and B toward +Y',plasterMarginMm:wall,caseWallMm:skin,plasterVolumeCm3:plaster,components,lossPercent:c.loss,calibration:c.confirmed?c.basis:'Example loss; measure and confirm before production',assembly:['Print a test of the two case files. Check case release, stiffness and fit with the ceramic studio.','The case opening faces upward. Cast plaster separately in each case. Supplier determines the plaster mix, drying schedule and release treatment.','Remove plaster halves from their cases and align the registration keys. The shared rim opening serves as the fill and drain opening.','After casting, separate the plaster halves along Y. The intended finished shape is supplied for comparison. Confirm shrinkage, glaze fit and fired dimensions on a physical sample.']};
   if(removableFoot){
    report.split+='; release the flat foot toward −Z after the side pieces';
    report.assembly.unshift('Cast the foot in its own printable case. Seat both plaster halves on the keyed flat foot before securing the mold. Check all three seams for leaks on a test cast.');
   }
   let finished=exterior;
   if(MoldBuilderDetails.active(p)){
    report.handle=addHandleTool(p,f,wall,skin,api,own,box,include);
    finished=MoldBuilderDetails.build(api,p,exterior);
    report.assembly.push('The handle has separate master, plaster halves and printable cases. '+report.handle.review+' Rotate the handle to '+report.handle.bodyAttachmentAngleDegrees+' degrees around the body axis before joining.');
   }
   const path=rings.map(row=>[row[0][0],height-row[0][2]]);
   const outline=[...path,...path.toReversed().map(([r,z])=>[-r,z])].map(([r,z])=>r.toFixed(3)+','+z.toFixed(3)).join(' ');
   const drawing=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 370"><rect width="640" height="370" fill="white"/><g font-family="monospace" fill="#272720">
    <text x="20" y="28" font-size="18">Slip casting assembly · supplier review</text>
    <text x="20" y="54">Master elevation</text><g transform="translate(144 78) scale(${Math.min(210/height,108/x)})"><polygon points="${outline}" fill="#d6b397" stroke="#494139"/></g>
    <text x="318" y="54">Parting face · split at Y = 0</text>
    <g transform="translate(447 78) scale(${Math.min(210/(z1-z0),105/x)})"><rect x="${-x}" width="${2*x}" height="${z1-z0}" fill="#e2dfd6" stroke="#444"/><polygon points="${outline}" fill="white" stroke="#555"/>
    ${[.22,.7].map(t=>`<circle cx="${x-wall*.45}" cy="${height-((removableFoot?0:z0)+(z1-(removableFoot?0:z0))*t)}" r="${Math.min(wall*.22,5)}" fill="#777"/>`).join('')}</g>
    ${removableFoot?'<text x="318" y="280">Separate keyed foot below body</text>':''}
    <text x="20" y="310">Master height ${height.toFixed(2)} mm · mold width ${(2*x).toFixed(2)} mm</text>
    <text x="20" y="333">Fill and drain at the rim. Separate A toward −Y and B toward +Y.</text>
    <text x="20" y="354">Drawing is dimensioned in millimetres. Use STL for full geometry.</text></g></svg>`;
   fileMap.set('parting-and-assembly.svg',new TextEncoder().encode(drawing));
   fileMap.set('finished-nominal.stl',checked(finished,'Finished vessel'));
   fileMap.set('assembly.json',new TextEncoder().encode(JSON.stringify(report,null,2)));
   fileMap.set('assembly.txt',new TextEncoder().encode([report.status,report.calibration,report.split,...report.assembly].join('\n\n')));
   return {fileMap,report,rings:rings.map(row=>[row[0][0],row[0][2]])};
  }finally{for(const item of owned.reverse())item.delete();}
 }
 return {obstruction,vesselObstruction,outerMaster,generate,checked};
})();
