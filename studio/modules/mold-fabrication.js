window.MoldFabrication=(()=>{
 const profiles=MoldSlice.devices,types=['FDM','MSLA','SLS','CNC','Laser'],panes=new Map(),round=n=>Number(n.toFixed(2)),axes=['X','Y','Z'];
 const usable=d=>Array.isArray(d)&&types.includes(d[4])&&d.slice(1,4).every((n,i)=>Number.isFinite(n)&&n<=(5000)&&(n>0||i===2&&d[4]==='Laser'))&&Number.isFinite(d[5])&&d[5]>=.005&&d[5]<=30;
 let key='mini';try{const custom=JSON.parse(localStorage.getItem('fervor_custom_machine'));if(usable(custom))profiles.custom=custom;const saved=localStorage.getItem('fervor_mold_sim_device');if(profiles[saved])key=saved;}catch{}
 const current=()=>profiles[key];
 function choose(id){if(!profiles[id])return;key=id;try{localStorage.setItem('fervor_mold_sim_device',id)}catch{}
  for(const p of panes.values())p.render();window.dispatchEvent(new CustomEvent('fervor:machine',{detail:id}));}
 function fit(size,d=current()){
  const dims=d[4]==='Laser'?2:3;
  const gap=size.slice(0,dims).map((n,i)=>d[i+1]-n);
  const flat=size.some(n=>n<1e-5);
  const over=gap.flatMap((v,i)=>v<-.005?[axes[i]+' by '+round(-v)+' mm']:[]);
  const swaps=!over.length?false:[...size.slice(0,dims)].sort((a,b)=>a-b).every((n,i)=>n<=[...d.slice(1,1+dims)].sort((a,b)=>a-b)[i]+.005);
  return {over,swaps,ok:!over.length&&(!flat||dims===2),clear:gap.map(round),summary:flat&&dims===3?'Sheet needs thickness':over.length?'Over '+over.join(', '):dims===2?'Fits sheet area':'Fits build volume'};
 }
 function guidance(d,wall){switch(d[4]){
  case 'FDM':return (wall?'Wall '+round(wall)+' mm · '+round(wall/d[5])+' nominal nozzle widths. ':'')+'Inspect unsupported spans and the first layer in your slicer.';
  case 'MSLA':return 'Inspect islands, supports and drainage with the chosen resin. Exposure time comes from the material preset.';
  case 'SLS':return 'Check powder escape and clearances. The preview shows recoating and a schematic laser scan.';
  case 'CNC':return 'Top-access relief preview. Undercuts may need another setup. Verify stock, tool radius, reach and clamps in CAM.';
  case 'Laser':return 'Each sheet is a horizontal section. Check stock thickness, kerf and registration before assembly.';
 }}
 function populate(select){select.replaceChildren();for(const t of types){const group=document.createElement('optgroup');group.label=({FDM:'Filament',MSLA:'Resin',SLS:'Powder bed',CNC:'3-axis milling',Laser:'Sheet cutting'})[t];select.add(group);
   for(const [k,d] of Object.entries(profiles)){if(d[4]!==t)continue;const opt=document.createElement('option');opt.value=k;opt.textContent=d[0];group.append(opt);}}
  select.value=key;}
 function inspect(faces){return window.FervorObjectInspect.connectivity(faces);}
 function meshSummary(r){
  const parts=[];
  if(r.shells>1)parts.push(r.shells+' separate shells');
  if(r.boundary)parts.push('open edges found ('+r.boundary+')');
  if(r.nonmanifold)parts.push(r.nonmanifold+' non-manifold edges');
  if(r.reversed)parts.push(r.reversed+' inconsistent edges');
  if(!parts.length)parts.push(r.shells?'closed surface':'no usable surface');
  return parts.join('; ')+'. ';
 }
 function mount(id,getFaces,play,makeSolid){
  const box=document.getElementById(id+'-machine-pane'),badge=document.getElementById(id+'-machine-badge');if(!box||!badge)return;
  box.innerHTML='<label>Machine<select data-dev></select></label><p data-summary></p><p data-guide></p><div class="md-sim-line"><button type="button" class="md-pill" data-check>Check mesh</button><button type="button" class="md-pill md-primary" data-play>Simulate build</button></div><output data-result role="status"></output><details><summary>Custom machine</summary><form data-custom><label>Process<select name="method"></select></label><label>Width, mm<input name="x" type="number" min="1" max="5000" required></label><label>Depth, mm<input name="y" type="number" min="1" max="5000" required></label><label>Height, mm<input name="z" type="number" min="1" max="5000" required></label><label><span data-feature></span><input name="feature" type="number" min=".005" max="30" step="any" required></label><button class="md-pill">Use custom machine</button></form></details>';
  const sheet=document.createElement('form');sheet.className='md-sheet-thickness';sheet.innerHTML='<label>Sheet thickness, mm<input required type="number" min=".05" max="200" value="1" step="any"></label><button class="md-pill">Give sheet thickness</button>';sheet.hidden=true;box.append(sheet);
  sheet.onsubmit=async e=>{e.preventDefault();if(!sheet.reportValidity())return;try{await makeSolid?.(sheet.querySelector('input').valueAsNumber);}catch(err){q('[data-result]').textContent=err.message;}};
  const q=s=>box.querySelector(s),select=q('[data-dev]'),out=q('[data-result]'),form=q('form'),field=k=>form.elements.namedItem(k);
  for(const t of types){const o=document.createElement('option');o.textContent=t;field('method').add(o);}
  let size=null,wall=null,rev=0;
  const featureLabels={FDM:'Nozzle, mm',MSLA:'Pixel pitch, mm',SLS:'Scan spacing, mm',CNC:'Cutter diameter, mm',Laser:'Spot width, mm'};
  const updateFields=()=>{const method=field('method').value;q('[data-feature]').textContent=featureLabels[method];field('z').disabled=method==='Laser';};
  field('method').onchange=()=>{field('feature').value=({FDM:.4,MSLA:.05,SLS:.11,CNC:3.175,Laser:.1})[field('method').value];updateFields();};
  function render(){rev++;out.textContent='';populate(select);const d=current(),r=size?fit(size,d):null;sheet.hidden=!makeSolid||!size||!size.some(n=>n<1e-5);badge.textContent=r?r.summary:'Machine';badge.title=current()[0]+' · '+(r?r.summary:'Device checks');badge.dataset.fit=r?.ok?'yes':'review';
   q('[data-summary]').textContent=r?size.map(round).join(' × ')+' mm · '+r.summary+'. '+(r.swaps?'A 90° reorientation can fit the envelope.':r.ok?'Clearance '+r.clear.map((x,i)=>axes[i]+' '+x).join(' · ')+' mm.':''):'Open a model to measure it.';
   q('[data-guide]').textContent=(size?.some(n=>n<1e-5)?'This surface has no thickness. ':'')+guidance(d,wall);field('method').value=d[4];['x','y','z','feature'].forEach((k,i)=>field(k).value=i<3?d[1+i]||1:d[5]);updateFields();}
  select.onchange=()=>choose(select.value);q('[data-play]').onclick=play;
  form.onsubmit=e=>{e.preventDefault();if(!form.reportValidity())return;const type=field('method').value,d=['My '+type+' machine',+field('x').value,+field('y').value,type==='Laser'?0:+field('z').value,type,+field('feature').value,null];if(!usable(d))return;profiles.custom=d;try{localStorage.setItem('fervor_custom_machine',JSON.stringify(d));}catch{}choose('custom');};
  q('[data-check]').onclick=async()=>{const token=++rev;out.textContent='Checking geometry…';try{await new Promise(r=>setTimeout(r,10));if(token!==rev)return;const faces=await getFaces();if(token!==rev)return;const r=inspect(faces);
   out.textContent=r.faces.toLocaleString()+' triangles. '+meshSummary(r)+r.degenerate+' degenerate faces'+'. '+(current()[4]==='FDM'||current()[4]==='MSLA'?r.down+'% of inspected surface faces downward beyond 45° above the plate.':'');}catch(e){if(token===rev)out.textContent=e.message;}};
  panes.set(id,{render,report(){return current()[0]+' · '+q('[data-summary]').textContent+' '+q('[data-guide]').textContent;},update(s,w){size=s;wall=w;render();}});render();
 }
 return {current,choose,restoreProfile(p){if(!p||!usable(p.definition))throw Error('Invalid saved machine profile.');const same=profiles[p.id]&&JSON.stringify(profiles[p.id])===JSON.stringify(p.definition);if(same)choose(p.id);else{profiles.custom=p.definition.slice();try{localStorage.setItem('fervor_custom_machine',JSON.stringify(profiles.custom));}catch{}choose('custom');}},get key(){return key},populate,fit,guidance,inspect,mount,report(id){return panes.get(id)?.report()||'Choose a machine in Fabrication.';},update(id,size,wall){panes.get(id)?.update(size,wall);}};
})();
