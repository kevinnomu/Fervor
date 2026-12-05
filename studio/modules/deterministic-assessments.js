/* Deterministic assessments. Digital validity, published guidance and trials are independent. */
(function(root){'use strict';
const P=root.FervorIntelligenceProfiles||(typeof require==='function'?require('./profiles.js'):null),version='1.0.0';
const finite=n=>typeof n==='number'&&Number.isFinite(n),positive=n=>finite(n)&&n>0;
function canonical(v){if(Array.isArray(v))return '['+v.map(canonical).join(',')+']';if(v&&typeof v==='object')return '{'+Object.keys(v).sort().filter(k=>v[k]!==undefined).map(k=>JSON.stringify(k)+':'+canonical(v[k])).join(',')+'}';return JSON.stringify(v)??'null';}
async function digest(v){const c=root.crypto||(typeof require==='function'?require('node:crypto').webcrypto:null);return Array.from(new Uint8Array(await c.subtle.digest('SHA-256',new TextEncoder().encode(canonical(v)))),b=>b.toString(16).padStart(2,'0')).join('');}
function keyData(ctx){const {name,documentId,errors,advisories,stats,mesh,...job}=ctx;return job;}
const jobKey=ctx=>digest(keyData(ctx));
function contains(bounds,h){return bounds&&[bounds.minx,bounds.maxx,bounds.miny,bounds.maxy].every(finite)&&bounds.minx>=-h.width/2-.001&&bounds.maxx<=h.width/2+.001&&bounds.miny>=-h.height/2-.001&&bounds.maxy<=h.height/2+.001;}
function assess(c,evidence={state:'unavailable',results:[]}){
 const checks=[],sources=new Set(),steps=[],add=(id,level,title,detail,source,action)=>{if(source)sources.add(source);checks.push({id,level,title,detail,evidence:source?(P.sources[source].publisher==='manufacturer'?'manufacturer':'documentation'):'digital',...(source?{source}:{}),...(action?{action}:{})});};
 const review=(...a)=>add(a[0],'review',...a.slice(1)),pass=(...a)=>add(a[0],'pass',...a.slice(1));
 for(const [i,error]of (c.errors||[]).entries())add('input-'+i,'blocker','Job could not be assessed',String(error));
 const pts=c.points||[],invalid=pts.some(p=>!p||!finite(p.x)||!finite(p.y));
 if(invalid)add('coordinates','blocker','Invalid coordinates','One or more paths contain a non-finite position. Repair the source geometry.');
 if(c.workspace==='stitch'){
  const sewn=(c.events||[]).filter(e=>e.type==='stitch');
  if(!sewn.length)add('empty','blocker','No sewing stitches','Add artwork and generate a stitch plan.');
  if((c.events||[]).some(e=>e.type!=='color'&&(!finite(e.x)||!finite(e.y))))add('events','blocker','Invalid stitch positions','The path contains a non-finite position. Regenerate it before exporting.');
  if(!positive(c.speed))add('speed-input','blocker','Invalid sewing speed','Choose a positive finite speed.');
  const selected=(c.hoops||[]).find(h=>h.id===c.hoop),fits=selected&&contains(c.bounds,selected)&&(!selected.oval||(c.events||[]).every(e=>e.type==='color'||(2*e.x/selected.width)**2+(2*e.y/selected.height)**2<=1.00001));
  if(!fits)add('hoop','blocker','Stitches exceed the selected hoop','Fit is checked at the current offset and orientation. A small overall size does not guarantee containment.');
  else pass('hoop','Path fits '+c.hoop,selected.width+' × '+selected.height+' mm; includes position and oval boundaries where applicable.');
  const smallest=(c.hoops||[]).filter(h=>!h.oval&&contains(c.bounds,h)).sort((a,b)=>a.width*a.height-b.width*b.height)[0];
  if(sewn.length&&smallest&&smallest.id!==c.hoop)review('hoop-choice','Use '+smallest.id+' for this placement','Smallest compatible rectangular hoop containing the unchanged path. Select it only if you own and will use that hoop.',c.machineId==='mc500'?'janome500':null,{type:'hoop',from:c.hoop,to:smallest.id});
  if(c.machineId==='mc500'){
   if(c.speed>860)add('speed','blocker','Speed exceeds published maximum','MC500E maximum embroidery speed is 860 stitches/minute.','janome500');
   else if(positive(c.speed))pass('machine-profile','MC500E dimensions and speed documented','The profile checks published limits; it does not predict stitch quality.','janome500');
  }else review('machine-profile','Confirm the selected machine profile','Dimensions are from the existing application profile. Manufacturer provenance is not verified in this release.');
  for(const [i,t]of(c.advisories||[]).entries())review('stitch-review-'+i,'Inspect stitch routing',t);
  if(c.exportCheck?.ok)pass('writer','Machine writer accepted the path',c.exportCheck.detail);
  else add('writer','blocker','Machine writer rejected the path',c.exportCheck?.detail||'No successful machine-file validation is available.');
  const fabric={woven:'Start with tear-away backing for stable woven fabric.',knit:'Start with cut-away or iron-on backing for knits.',fleece:'Assess cut-away backing and water-soluble topping for the looped or napped face.'}[c.fabric];
  if(fabric)review('backing','Choose backing for the actual fabric',fabric+' The selected fabric is a declared category. Compare with the real material.','stabilizer');
  else review('backing','Fabric-specific setup needs review','Choose the actual fabric and stabilizer. A cap or custom material requires its own machine/attachment guidance.');
  steps.push('Resolve blocked geometry and confirm the physical hoop.','Review stitch order, jumps, overlaps and the chosen thread.','Prepare matching fabric and backing; trace the perimeter at the machine.','Export the selected machine format and sew a test. Record the exact export and outcome in Production log.');
 }else if(c.workspace==='screen'){
  if(!c.parts?.length&&!c.original)add('empty','blocker','No printable source','Add printable source contours or an original image for a supported digital process.');
  for(const axis of ['width','height'])if(!positive(c[axis]))add('size-'+axis,'blocker','Invalid artwork '+axis,'Use a positive dimension in millimetres.');
  if(c.tileError)add('tiles','blocker','Film tiling failed',c.tileError);else if(c.tiles)pass('tiles','Film layout · '+c.tiles+' sheets per separation','Computed from the saved page size, margins, overlap and registration allowance. Measure the scale check on paper.');
  for(const k of c.process==='screen'?['screen','platen']:[]){const w=c.capacity?.[k+'Width'],h=c.capacity?.[k+'Height'];if(!positive(w)||!positive(h))review('capacity-'+k,'Enter usable '+k+' area','Fit cannot be established until both dimensions are supplied.');else if(c.width>w||c.height>h)add('capacity-'+k,'blocker','Artwork exceeds '+k+' area',c.width+' × '+c.height+' mm exceeds '+w+' × '+h+' mm.');else pass('capacity-'+k,'Artwork fits '+k,'Checked against the declared usable area.');}
  if(c.process==='screen'){
   for(const g of c.inks||[]){const src=g.system==='water-based'&&g.product==='PERMASET AQUA Puff Paste'&&g.effect==='puff'?'permasetPuff':g.system==='water-based'&&g.product==='PERMASET AQUA Standard'&&g.effect==='flat'?'permasetFlat':null;
    if(src)review('ink-'+sources.size+'-'+checks.length,g.product,P.sources[src].summary,src);
    else review('custom-ink-'+checks.length,'Supply the exact ink technical sheet',g.product+': no verified product profile. Custom values remain user supplied.');}
  }else{if(positive(c.maxPrintWidth)&&c.width>c.maxPrintWidth||positive(c.maxPrintHeight)&&c.height>c.maxPrintHeight)add('digital-capacity','blocker','Artwork exceeds the digital print area','Resize or choose a provider/device with sufficient usable area.');review('process','Use a provider or machine-specific process recipe','Screen ink curing profiles do not apply to '+c.process.toUpperCase()+'. Confirm transfer, substrate and colour-management requirements with the provider.');}
  steps.push('Confirm physical artwork dimensions and usable production area.','Review separations, ink order and registration.','Produce the actual-size films or provider artwork. Measure the scale check.','Test the selected ink and blank; verify cure and wash performance before production.');
 }else if(c.workspace==='mold'){
  if(!c.size?.every(positive)||c.size.length!==3)add('dimensions','blocker','Invalid model extent','The final transformed mesh needs three positive dimensions.');
  if(c.fit?.ok)pass('device-fit','Model fits declared build volume',c.fit.summary);else add('device-fit','blocker','Model exceeds device limits',c.fit?.summary||'Choose a device and inspect the transformed model.');
  review('device-profile','Confirm the device and material profile','Build limits are from the application profile. Exposure, temperatures, shrinkage and minimum features need the actual material and machine documentation.');
  const m=c.mesh;if(!m||!m.precise)review('mesh','Topology inspection incomplete','This model did not receive a complete edge-connectivity check.');else{
   for(const k of ['boundary','nonmanifold','degenerate','reversed'])if(m[k])add('mesh-'+k,'blocker','Mesh: '+k,m[k]+' detected. Repair the mesh and inspect again.');
   if(!m.boundary&&!m.nonmanifold&&!m.degenerate&&!m.reversed)pass('mesh','Closed edge topology',m.faces+' triangles · '+m.shells+' connected shells. This does not check self-intersections or minimum walls.');
   if(m.shells>1)review('shells','Review disconnected shells',m.shells+' shells may be intended separate parts or unintended floating geometry.');
   if(m.down>0)review('overhang','Review orientation and supports',m.down.toFixed(1)+'% of area faces downward beyond 45° above the plate. This geometric heuristic does not determine support placement.');
  }
  const advanced=c.objectInspection?.result;if(advanced){if(advanced.selfIntersections.count)add('self-intersections','blocker','Intersecting triangle surfaces',advanced.selfIntersections.count+' nonadjacent triangle intersections detected.');else if(advanced.selfIntersections.complete)pass('self-intersections','Triangle-pair inspection completed','No intersection found within the stated shared-vertex exclusions.');else review('self-intersections','Intersection inspection incomplete','The bounded pair budget was reached. Absence of intersections is not established.');if(advanced.wall.belowThresholdSamples)add('wall-samples','blocker','Sampled wall below selected profile limit',advanced.wall.belowThresholdSamples+' samples below '+advanced.wall.thresholdMm+' mm.');review('wall-coverage','Wall inspection is sampled',advanced.wall.samples+' inward-ray samples; minimum sampled '+(advanced.wall.minimumSampledMm?.toFixed(3)||'unknown')+' mm. This is not a minimum-wall certificate.');if(advanced.normalOrientation==='negative-signed-volume')review('orientation','Review solid orientation','Signed volume is negative. Inspect closed-shell orientation before manufacturing.');}
  else review('advanced-inspection','Advanced solid checks not run for this revision','Use Object & materials → Inspection for bounded self-intersection and wall sampling.');
  steps.push('Resolve mesh and build-volume blockers.','Confirm model units, minimum features and the intended fabrication process.','Open the mesh in the machine slicer; inspect orientation, supports and every layer.','Make a dimensional test and record the actual material and machine recipe.');
 }else if(['pattern','laser'].includes(c.workspace)){
  if(!pts.length)add('empty','blocker','No production paths','Add or generate usable paths.');
  if(c.badLoops)add('loops','blocker','Invalid production loops',c.badLoops+' loops have fewer than three distinct finite points or zero area.');else if(!invalid&&pts.length)pass('paths','Production contours checked',c.loops+' closed polygon loops; all coordinates finite. Closure is supplied by the native polygon exporter.');
  if(c.workspace==='laser'){
   if(c.operation==='cut'&&c.openContours)add('open-cut','blocker','Cut paths must be closed',c.openContours+' open contours. Use Score or close the paths explicitly before cutting.');
   if(!positive(c.bedWidth)||!positive(c.bedHeight))add('bed','blocker','Invalid material bed','Enter two positive bed dimensions.');
   else if(pts.some(p=>p.x<0||p.y<0||p.x>c.bedWidth||p.y>c.bedHeight))add('bed','blocker','Compensated paths exceed the bed','Check placement after kerf compensation, including engraving contours.');else if(pts.length)pass('bed','Paths fit the declared bed','Checked after cut compensation and before controller import.');
   if(!positive(c.thickness)||!positive(c.speed)||!finite(c.power)||c.power<0||c.power>100||!Number.isInteger(c.passes)||c.passes<1||c.passes>100||!finite(c.kerf)||c.kerf<0)add('parameters','blocker','Invalid laser job parameters','Use positive stock thickness/speed, 0–100% power, 1–100 integer passes and non-negative kerf.');
   review('laser-recipe','Machine and material recipe unverified','Speed, power and kerf are user supplied. Fervor does not establish material compatibility or recommend an untested cutting recipe.','lightburn');
   steps.push('Confirm stock compatibility with the actual laser.','Measure kerf on a small test and inspect compensated paths.','Assign cut, score and engraving operations at matching origins in the controller.','Run the machine-specific material test and frame the job before fabrication.');
  }else{
   if(pts.some(p=>p.x<0||p.y<0))add('pattern-origin','blocker','Pattern extends beyond page origin','Move all pieces into positive page coordinates before tiling.');
   if(!finite(c.allowance)||c.allowance<0||c.allowance>60)add('allowance','blocker','Invalid seam allowance','Use an allowance from 0 to 60 mm.');else pass('allowance','Seam allowance · '+c.allowance+' mm','Template cut outlines include this allowance. Imported pieces retain their own contours.');
   if(c.tileError)add('tiles','blocker','Pattern tiling failed',c.tileError);else if(c.tiles)pass('tiles','Pattern layout · '+c.tiles+' sheets','Print at actual size and measure the 50 mm scale check.');
   review('fit','Seam matching and garment fit need a sample','The assembled 3D preview illustrates construction. It does not validate drape, fit, seam lengths or fabric behaviour.');
   steps.push('Check cut quantities, grainlines and corresponding seams.','Print at actual size, measure the scale check and assemble the pattern.','Cut a sample material and assemble in the illustrated sequence.','Record fit and construction changes in the editable pattern.');
  }
 }else if(c.workspace==='vector'){
  if(!pts.length)add('empty','blocker','No vector paths','Create editable artwork before sending it to fabrication.');
  else if(!invalid)pass('paths','Vector coordinates checked',pts.length+' finite control points.');
  if(c.openContours)review('open','Review open contours',c.openContours+' paths are open. Decide whether each is a stroke or must be closed for a fill.');
  review('destination','Choose a fabrication destination','The material proof is visual. Establish physical scale and process settings in the destination workspace.');
  steps.push('Inspect contours, fills and intentional open strokes.','Send an explicit editable copy to the intended fabrication workspace.','Set physical dimensions and run Fabrication check there.');
 }else add('workspace','blocker','Choose a creative workspace','Open a design in a supported workspace.');
 const physical=evidence.state==='available'?(evidence.results||[]):[];
 if(physical.some(r=>r.outcome==='Failed'||r.outcome==='Needs adjustment'))checks.push({id:'physical-outcome',level:'review',title:'Matching physical trials need review',detail:physical.filter(r=>r.outcome!=='Worked').map(r=>r.outcome+(r.notes?': '+r.notes:'')).join(' · ')+'. Review the logged cause before another production run.',evidence:'physical'});
 const status=checks.some(x=>x.level==='blocker')?'blocked':checks.some(x=>x.level==='review')?'review':'checked';
 return {schema:'fervor.fabrication-check/1',rulesVersion:version,profilesVersion:P.version,workspace:c.workspace,name:c.name,documentId:c.documentId,status,checks,steps,sources:[...sources].map(id=>({id,...P.sources[id]})),evidence:{digital:'Digitally checked',guidance:sources.size?'Documented guidance available':'No verified product guidance',physical:physical.length?'Physically tested · user reported':'No matching physical test',state:evidence.state,records:physical,scope:c.workspace==='stitch'?'Matching recorded export content, machine, fabric and stabilizer. Needle, thread batch, tension and independent certification are not established.':'Matching actual export geometry, selected material profile, machine and configuration. Outcomes are user reported; independent certification is not established.'}};
}
const api={version,canonical,digest,jobKey,keyData,contains,assess,profiles:P};if(typeof module==='object'&&module.exports)module.exports=api;root.FervorIntelligenceCore=api;
})(typeof window!=='undefined'?window:globalThis);
