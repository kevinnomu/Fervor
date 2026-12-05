window.FervorToolingPanel=(()=>{
 const by=id=>document.getElementById(id);
 const stages=[
  ['Finished design',['finished-nominal']],['Compensated master',['compensated-solid-master']],
  ['Print the plaster cases',['print-plaster-case-A','print-plaster-case-B']],
  ['Assembled plaster mold',['plaster-half-A','plaster-half-B']],
  ['Fill and drain at the rim',['plaster-half-A']],['Separate the mold',['plaster-half-A','plaster-half-B']],
  ['Finished object target',['finished-nominal']]
 ];
 function open(){
  const sheet=document.createElement('dialog');sheet.className='fv-app-dialog mf-planner';sheet.setAttribute('aria-label','Ceramic tooling');
  sheet.innerHTML=`<header><h2>Ceramic tooling</h2><button data-close>Close</button></header><section>
   <div class="mf-fields"><label>Plaster margin (mm)<input name="margin" type="number" min="8" max="80" value="18"></label><label>Printable case wall (mm)<input name="skin" type="number" min="2" max="12" value="3"></label></div>
   <label><input name="foot" type="checkbox"> Cast a separate keyed foot</label><button data-build>Generate tooling</button><p role="status"></p><section data-preview hidden>
   <label>Assembly stage<select name="stage"></select></label><canvas aria-label="Tooling assembly preview" style="width:100%;height:230px;touch-action:none"></canvas>
   <div class="mf-fields"><label>Rotate view<input name="angle" type="range" min="-180" max="180" value="35"></label><label>Separation<input name="gap" type="range" min="0" max="100" value="0"></label></div>
   <label>Inspect component<select name="part"></select></label><p data-measure></p>
   <button data-export>Download tooling ZIP</button></section></section>`;
  const q=s=>sheet.querySelector(s),field=k=>sheet.querySelector('[name="'+k+'"]'),status=q('[role=status]');
  const p=FervorMoldStudio.currentId()==='builder'?FervorMold.builderDefinition():null,c=p?.fabrication&&MoldMaterialGuide.normalize(p.fabrication);
  const blocked=MoldCeramicTools.obstruction(p,c);status.textContent=blocked||'Generate test tooling for review by your ceramic studio.';
  const build=q('[data-build]');build.disabled=!!blocked;
  let kit,renderer,extent=1;
  for(const [i,[title]] of stages.entries())field('stage').add(new Option((i+1)+' · '+title,i));
  function rotate(){
   if(!renderer)return;
   const canvas=q('canvas'),yaw=field('angle').valueAsNumber*Math.PI/180,w=canvas.clientWidth,h=canvas.clientHeight;
   renderer.draw({w,h,dpr:Math.min(devicePixelRatio,2),s:Math.min(w,h)*.76/extent,cx:w/2,cy:h/2,ca:Math.cos(yaw),sa:Math.sin(yaw),ce:.93,se:.36,pigment:[.83,.75,.65],key:[.5,-.7,.8],brightness:1,height:extent,extent});
  }
  function view(){
   if(!kit)return;
   const selected=field('part').value,stage=Number(field('stage').value),names=selected?[selected]:stages[stage][1];
   const parts=[...names];
   if(!selected&&kit.fileMap.has('plaster-foot.stl')){
    if(stage===2)parts.push('print-foot-case');
    if([3,5].includes(stage))parts.push('plaster-foot');
   }
   const groups=parts.map(name=>({name,faces:MoldSTL.read(kit.fileMap.get(name+'.stl').buffer,true)}));
   const data=new Float32Array(groups.reduce((n,g)=>n+g.faces.length*18,0)),lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];let pos=0;
   for(const [i,g] of groups.entries()){
    const gap=groups.length===1?0:(i?1:-1)*((stage===2?kit.report.components.find(o=>o.name===g.name).dimensionsMm[0]*.55:0)+field('gap').valueAsNumber*.6);
    for(const face of g.faces){const n=MoldMesh.normal(face);for(const v of face){
     const foot=g.name==='plaster-foot',footCase=g.name==='print-foot-case';
     const point=[v[0]+(stage===2?(footCase?2.3:1)*gap:0),v[1]+(stage===2||foot?0:gap),v[2]-(foot?field('gap').valueAsNumber*.6:0)];
     for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],point[k]);hi[k]=Math.max(hi[k],point[k]);}
     data.set([...point,...n],pos);pos+=6;
    }}
   }
   const dims=hi.map((v,k)=>v-lo[k]);extent=Math.max(1,...dims);const mid=lo.map((v,k)=>(v+hi[k])/2);
   for(let i=0;i<data.length;i+=6)for(let k=0;k<3;k++)data[i+k]-=mid[k];
   q('[data-measure]').textContent=(selected?'Component dimensions':'Assembly bounds')+' · '+dims.map(v=>v.toFixed(1)).join(' × ')+' mm';
   try{renderer??=FervorBuilderSurface.create(q('canvas'));renderer.setMesh(data);rotate();}
   catch{status.textContent='3D preview unavailable on this device. The checked STLs and assembly dimensions are available.';}
  }
  const refresh=()=>{kit=null;q('[data-preview]').hidden=true;status.textContent=blocked||'Generate again to apply these dimensions.';};
  field('foot').onchange=refresh;field('margin').oninput=field('skin').oninput=refresh;
  field('angle').oninput=rotate;field('gap').onchange=view;
  field('stage').onchange=()=>{field('part').value='';field('gap').value=field('stage').value==='5'?60:0;view();};
  field('part').onchange=view;
  build.onclick=async()=>{
   build.disabled=true;field('foot').disabled=field('margin').disabled=field('skin').disabled=true;status.textContent='Checking the design and generating each solid…';q('[data-preview]').hidden=true;
   try{
    const snap=await MoldMaterialGuide.snapshot('md'),check=MoldMaterialGuide.check(snap.faces,c,snap.device,snap.nominal);
    if(check.failures.length)throw Error(check.failures.join(' '));
    kit=await MoldCeramicTools.generate(p,c,field('margin').valueAsNumber,field('skin').valueAsNumber,field('foot').checked);
    if(!sheet.isConnected)return;
    const device=snap.device;
    if(device&&['FDM','MSLA','SLS'].includes(device[4])){
     for(const part of kit.report.components.filter(x=>x.name.startsWith('print-'))){
      const [w,d,h]=part.dimensionsMm,[,x,y,z]=device;
      if(h>z||!((w<=x&&d<=y)||(d<=x&&w<=y)))throw Error(part.name+' exceeds '+device[0]+' in its casting-case print orientation. Choose a larger machine or a smaller design.');
     }
    }
    const batch=await MoldBatches.currentManifest();if(batch)kit.fileMap.set('batch-manifest.json',new TextEncoder().encode(JSON.stringify(batch,null,2)));
    const costs=await MoldEconomics.currentReport(snap.faces,c);
    if(costs)kit.fileMap.set('edition-costs.json',new TextEncoder().encode(JSON.stringify(costs,null,2)));
    kit.fileMap.set('supplier-review.txt',new TextEncoder().encode(MoldMaterialGuide.report(p.name,check)));
    kit.fileMap.set('Design_Specification.pdf',FervorDesignSpecs.pdf(p.name,snap.faces,c,snap.device,snap.nominal,{tooling:kit.report,costReport:costs}));
    field('part').replaceChildren(new Option('Assembly',''),...kit.report.components.map(o=>new Option(o.name,o.name)));
    q('[data-preview]').hidden=false;status.textContent=kit.report.calibration+' · Body mold plaster '+kit.report.plasterVolumeCm3.map(v=>v.toFixed(0)).join(' + ')+' cm³. Review case thickness, release and fired dimensions with the studio.';view();
   }catch(error){kit=null;status.textContent=error.message;}finally{build.disabled=false;field('foot').disabled=field('margin').disabled=field('skin').disabled=false;}
  };
  q('[data-export]').onclick=()=>{if(kit)FervorFiles.download(FervorFer.zip(kit.fileMap),(p.name||'Vessel')+'-ceramic-tooling-REVIEW.zip');};
  q('[data-close]').onclick=()=>sheet.close();sheet.onclose=()=>{renderer?.dispose();sheet.remove();};
  by('fv-mold').append(sheet);sheet.showModal();
 }
 return {open};
})();
