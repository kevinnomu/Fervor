// Forming tools are supplier-review geometries. Press travel and toolpaths are shop decisions.
window.MoldProcessTools=(()=>{
 const reject=message=>{throw Error(message);};
 function reliefCurves(faces) {
 const g=FervorDesignSpecs.geometry(faces),z=g.lo[2],loops=MoldSlice.section(faces,z);
 if(!loops.length)throw Error('The outline has no closed contour at its base.');
 const paths=loops.map(loop=>'M '+loop.slice(0,-1).map(([x,y])=>[x,-y].map(v=>v.toFixed(5)).join(' ')).join(' L ')+' Z');
 return new TextEncoder().encode(`<svg xmlns="http://www.w3.org/2000/svg" width="${g.size[0]}mm" height="${g.size[1]}mm" viewBox="${g.lo[0]} ${-g.hi[1]} ${g.size[0]} ${g.size[1]}"><title>Nominal basal outline in millimetres</title><path d="${paths.join(' ')}" fill="none" stroke="black" stroke-width="0.05"/></svg>`);
}

async function gatedPattern(pattern, runner) {
 const api=await MoldBuilderKernel(),owned=[],own=x=>(owned.push(x),x);
 try {
  const a=own(MoldBuilderDetails.solid(api,pattern)),b=own(MoldBuilderDetails.solid(api,runner));
  const joined=own(a.add(b)),overlap=a.volume()+b.volume()-joined.volume();
  if(overlap<.001||b.volume()-overlap<.001)throw Error('The gating file must overlap the compensated pattern and extend outside it. Check millimetres, origin and orientation.');
  return MoldBuilderDetails.triangles(joined);
 } finally {for(const x of owned.reverse())x.delete();}
}

async function glassSplit(p,c,margin){
 const reason=MoldCeramicTools.vesselObstruction(p);if(reason)throw Error(reason);
 if(MoldBuilderDetails.active(p))throw Error('A projecting handle obstructs this simple glass mold. Review separate hot attachment with the glass studio.');
 if(!Number.isFinite(margin)||margin<8||margin>80)throw Error('Enter a mold allowance of 8–80 mm.');
 const {triangles,f,radius,height}=MoldCeramicTools.outerMaster(p,c);
 const api=await MoldBuilderKernel(),owned=[],own=x=>(owned.push(x),x),parts={};
 try{
  const master=own(MoldBuilderDetails.solid(api,triangles)),x=radius*f[0]+margin,y=radius*f[1]+margin;
  for(const side of [-1,1]){
   const blank=own(own(api.Manifold.cube([2*x,y,height+margin])).translate([-x,side<0?-y:0,-margin]));
   parts['blow-mold-layout-'+(side<0?'A':'B')+'.stl']=MoldBuilderDetails.triangles(own(blank.subtract(master)));
  }
  return parts;
 }finally{for(const x of owned.reverse())x.delete();}
}

async function kilnVesselCore(p, faces, config, margin) {
 // Only a plain outward-opening bore can lift axially in this layout.
 profileTool(p,'core',0);
 const input=MoldMaterialGuide.scaleFaces(faces,config),g=FervorDesignSpecs.geometry(input);
 const api=await MoldBuilderKernel(),owned=[],own=x=>(owned.push(x),x);
 try {
  const vessel=own(MoldBuilderDetails.solid(api,input));
  const blank=own(own(api.Manifold.cube([g.size[0]+2*margin,g.size[1]+2*margin,g.size[2]+margin])).translate([g.lo[0]-margin,g.lo[1]-margin,g.lo[2]-margin]));
  const space=own(blank.subtract(vessel)),parts=space.decompose().map(own);
  if(parts.length!==2)throw Error('The refractory stock did not separate into one cavity and one removable core. Review the parting arrangement.');
  parts.sort((a,b)=>a.boundingBox().min[2]-b.boundingBox().min[2]);
  const core=parts[1],cb=core.boundingBox();
  if(cb.min[2]<=g.lo[2]||Math.abs(cb.max[2]-g.hi[2])>.005)throw Error('The core is trapped or has no accessible support at the rim.');
  return {'outer-refractory-cavity.stl':MoldBuilderDetails.triangles(parts[0]),'removable-refractory-core.stl':MoldBuilderDetails.triangles(core)};
 } finally {for(const x of owned.reverse())x.delete();}
}

 function profileScreen(p,mode){
  if(!p||p.mode!=='vessel'||!p.hollow||FervorUtensils.has(p)||(p.crossSection||'circle')!=='circle')reject('This former requires a hollow circular profile vessel.');
  if(MoldBuilderDetails.active(p)||MoldForms.active(p)||p.clay?.length||p.bands?.length||p.marks?.length||p.lipStyle&&p.lipStyle!=='none')reject('Handles, lips or relief need a secondary operation or a different parting arrangement.');
  const z0=p.base,levels=[z0,...MoldMesh.vesselLevels(p,MoldMesh.vesselResolution(p).sections,p.height).filter(z=>z>z0)];
  const radii=levels.map(z=>MoldMesh.radiusAt(p.profile,z/p.height,p.profileZ)-p.wall);
  if(radii.some((r,i)=>r<=0||i&&r<radii[i-1]-.00001))reject('An inward return traps a one-piece former. Review a sectional tool or a different route.');
  const h=p.height-z0;if(mode==='slump'&&h>Math.max(...radii)*.5)reject('This deep profile is outside the shallow-dish screening envelope. Ask a glass studio about kiln casting.');
  return {levels,radii,h,z0};
 }
 function profileTool(p,mode,allowance){
  const {levels,radii,h,z0}=profileScreen(p,mode);
  const n=128,rings=levels.map((z,i)=>Array.from({length:n},(_,j)=>{const theta=2*Math.PI*j/n;return [radii[i]*Math.cos(theta),radii[i]*Math.sin(theta),z-z0];}));
  const faces=[];let surface=Math.PI*radii[0]**2;
  for(let k=1;k<levels.length;k++)surface+=Math.PI*(radii[k]+radii[k-1])*Math.hypot(levels[k]-levels[k-1],radii[k]-radii[k-1]);
  for(let j=0;j<n;j++){const k=(j+1)%n;faces.push([[0,0,0],rings[0][k],rings[0][j]],[[0,0,h],rings.at(-1)[j],rings.at(-1)[k]]);
   for(let i=1;i<rings.length;i++){const a=rings[i-1],b=rings[i];faces.push([a[j],a[k],b[k]],[a[j],b[k],b[j]]);}
  }
  return {faces,review:mode==='spin'?{equalAreaBlankDiameterMm:2*Math.sqrt(surface/Math.PI),trimAllowancePerEdgeMm:allowance,trialBlankDiameterMm:2*Math.sqrt(surface/Math.PI)+2*allowance,basis:'Inner contact surface area, uniform sheet gauge and no thinning. Confirm blank size, springback, clamping stock, grade, achievable draw and mandrel attachment with the spinner.'}:{basis:'Positive drape former from the inside profile. Ceramic/refractory tooling material, vent holes, separator, thermal expansion and kiln schedule must be designed by the glass studio. The STL is a pattern, not a printable hot tool.'}};
 }
 async function reliefTool(faces,margin){
  const g=FervorDesignSpecs.geometry(faces),api=await MoldBuilderKernel(),owned=[],own=o=>(owned.push(o),o);
  // Screen the mesh as a vertically extruded single-valued relief over a flat base.
  const tol=.0001;
  for(const t of faces){const n=MoldMesh.normal(t);if(n[2]<-.00001&&t.some(p=>p[2]>g.lo[2]+tol))reject('An underside above the base traps this vertical die. Review the overhang or use a divided tool.');}
  try{
   const solid=own(MoldBuilderDetails.solid(api,faces));
   const upper=own(api.Manifold.cube([g.size[0]+margin*2,g.size[1]+margin*2,g.size[2]+margin]));
   const block=own(upper.translate([g.lo[0]-margin,g.lo[1]-margin,g.lo[2]]));
   const negative=own(block.subtract(solid));
   return MoldBuilderDetails.triangles(negative);
  }finally{for(const o of owned.reverse())o.delete();}
 }
 async function open(){
  const builder=FervorMoldStudio.currentId()==='builder',snap=await MoldMaterialGuide.snapshot(builder?'md':'ms'),p=builder?FervorMold.builderDefinition():null;
  const sheet=document.createElement('dialog');sheet.className='fv-app-dialog mf-planner';sheet.setAttribute('aria-label','Process tooling');
  sheet.innerHTML=`<header><h2>Process tooling</h2><button data-close>Close</button></header><section><label>Review geometry<select><option value="pattern">Investment casting · sacrificial pattern</option><option value="spin">Metal spinning · mandrel</option><option value="slump">Glass forming · drape former</option><option value="blow">Blown glass · split mold layout</option><option value="kiln">Kiln casting · cavity and core layout</option><option value="relief">Flat relief · matching dies</option></select></label><label data-allow>Trial blank trim per edge (mm)<input type="number" min="0" max="100" value="0" step="any"></label><label data-margin>Mold stock margin (mm)<input type="number" min="8" max="80" value="18"></label><details data-runner><summary>Supplier-reviewed gating (optional)</summary><label>Runner STL in compensated coordinates (mm)<input type="file" accept=".stl"></label><label>Foundry approval reference<input type="text"></label></details><p role="status"></p><button data-go>Download review tooling</button></section>`;
  const q=s=>sheet.querySelector(s),mode=q('select'),go=q('[data-go]'),msg=q('[role=status]');
  if(!builder)for(const option of [...mode.options])if(option.value!=='pattern')option.remove();
  const sync=()=>{q('[data-allow]').hidden=mode.value!=='spin';q('[data-runner]').hidden=mode.value!=='pattern';q('[data-margin]').hidden=!['blow','kiln'].includes(mode.value);msg.textContent=builder?'Confirm the manufacturing route and allowances with the receiving shop.':'A mesh can supply a sacrificial pattern for an assigned casting process. For ceramic molds, mandrels and formers, open the original profile in Shape Builder.';};mode.onchange=sync;sync();
  go.onclick=async()=>{go.disabled=mode.disabled=true;try{
   const cfg=snap.config,check=cfg?MoldMaterialGuide.check(snap.faces,cfg,snap.device,snap.nominal):null;
   if(!check)reject('Assign a making material before generating process tooling.');
   if(check.failures.length)reject(check.failures.join(' '));
   const files=new Map();let notes={};const selected=mode.value;
   const add=(name,f)=>files.set(name,MoldCeramicTools.checked(f,name));
   if(selected==='pattern'){
    if(!['cast','lostwax'].includes(FervorDesignSpecs.byId[cfg.id]))reject('Choose a final investment-cast alloy or lost-wax glass profile. The final material determines the pattern allowance.');
    add('sacrificial-pattern-REVIEW.stl',MoldMaterialGuide.scaleFaces(snap.faces,cfg));notes={linearLossPercent:cfg.loss,calibration:cfg.confirmed?cfg.basis:'Uncalibrated example',review:'Foundry or glass studio to approve pattern material, vents, gating and removal. No runner layout supplied.'};
    const gate=q('[data-runner] input[type=file]').files[0];
    if(gate){
     const approval=q('[data-runner] input[type=text]').value.trim();if(!approval)reject('Enter the reference for the supplier-reviewed runner layout.');
     if(gate.size>25000000)reject('Choose a runner STL under 25 MB.');
     const runner=MoldSTL.read(await gate.arrayBuffer());add('supplier-runner.stl',runner);
     add('gated-pattern-REVIEW.stl',await gatedPattern(MoldMaterialGuide.scaleFaces(snap.faces,cfg),runner));
     notes.review='User-supplied reviewed gating layout. Confirm scale, orientation, feeding and venting on the assembled pattern.';notes.approvalReference=approval;
    }
   }else if(selected==='blow'){
    if(cfg.id!=='glassBlown')reject('Assign the mold-blown glass profile.');
    const margin=q('[data-margin] input').valueAsNumber;
    for(const [name,f] of Object.entries(await glassSplit(p,cfg,margin)))add(name,f);
    notes={marginMm:margin,review:'Split exterior cavity layout for a reusable blow mold. Hot shop to design venting, hinges, registration, opening and specify stock. Wall formation and thermal behavior require sample trials.'};
   }else if(selected==='kiln'){
    if(cfg.id!=='glassKiln'||!p)reject('Choose a Shape Builder project with the kiln-cast glass profile.');
    const margin=q('[data-margin] input').valueAsNumber;if(!Number.isFinite(margin)||margin<8||margin>80)reject('Enter a mold allowance of 8–80 mm.');
    if(p.mode==='vessel'){
     const parts=await kilnVesselCore(p,snap.faces,cfg,margin);for(const [name,f] of Object.entries(parts))add(name,f);
     notes={marginMm:margin,review:'Open-rim cavity and axially removable core share the compensated coordinate system. The glass studio must design core support and centering, reservoir, vents and thermal schedule. Review a trial before firing.'};
    }else if(p.mode==='outline'){
    add('refractory-open-cavity-REVIEW.stl',await reliefTool(MoldMaterialGuide.scaleFaces(snap.faces,cfg),margin));
    notes={marginMm:margin,review:'Single-use refractory cavity layout, open at the original base. Turn the opening upward. Glass studio to size feed volume and vents, select refractory and glass, and establish the firing cycle.'};
    }else reject('Use a plain outward-opening vessel or flat-backed relief for this kiln casting layout.');
   }else if(selected==='relief'){
    if(!p||p.mode!=='outline')reject('Open a flat outline relief in Shape Builder. Vertical release and a flat back are required.');
    add('positive-relief.stl',snap.faces);add('negative-relief.stl',await reliefTool(snap.faces,5));files.set('basal-outline-mm.svg',reliefCurves(snap.faces));notes={review:'Full-scale basal outline for CAD/CAM import. Matched nominal surfaces for pattern review. Supplier to specify die clearance, stock gauge, load, mounting and durable tool material before pressing.'};
   }else{
    if(selected==='slump'&&cfg.id!=='glassSlump')reject('Assign the glass slumping material profile for this former.');
    if(selected==='spin'&&!['steel','aluminum','copper','silver','gold','bronze'].includes(cfg.id))reject('Select a sheet-metal candidate and confirm an actual spinnable alloy and temper with your supplier.');
    const trim=q('input').valueAsNumber;if(!Number.isFinite(trim)||trim<0||trim>100)reject('Enter a trim allowance from 0 to 100 mm per edge.');
    const tool=profileTool(p,selected,trim);add(selected==='spin'?'spinning-mandrel-REVIEW.stl':'glass-drape-pattern-REVIEW.stl',tool.faces);notes=tool.review;
   }
   add('finished-nominal.stl',snap.faces);files.set('process-review.json',new TextEncoder().encode(JSON.stringify({name:snap.name,route:selected,status:'Supplier engineering review required',units:'mm',...notes},null,2)));
    const batch=await MoldBatches.currentManifest();if(batch)files.set('batch-manifest.json',new TextEncoder().encode(JSON.stringify(batch,null,2)));
   const costs=await MoldEconomics.currentReport(snap.faces,cfg);if(costs)files.set('edition-costs.json',new TextEncoder().encode(JSON.stringify(costs,null,2)));
   files.set('Design_Specification.pdf',FervorDesignSpecs.pdf(snap.name,snap.faces,cfg,snap.device,snap.nominal,{costReport:costs,processReview:{route:mode.selectedOptions[0].text,review:notes.review||notes.basis,files:[...files.keys()]}}));
   FervorFiles.download(FervorFer.zip(files),snap.name+'-'+selected+'-REVIEW.zip');msg.textContent='Review files downloaded.';
  }catch(e){msg.textContent=e.message;}finally{go.disabled=mode.disabled=false;}};
  q('[data-close]').onclick=()=>sheet.close();sheet.onclose=()=>sheet.remove();document.getElementById('fv-mold').append(sheet);sheet.showModal();
 }
 return {open,profileScreen,profileTool,reliefTool,reliefCurves,glassSplit,gatedPattern,kilnVesselCore};
})();
