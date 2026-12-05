// Only supplier-confirmed shared setups may be allocated across designs.
window.MoldBatches=(()=>{
 const key='mold:manufacturing:batch-v1';
 function allocate(items){
  const groups=new Map();
  for(const item of items){
   const r=item.route;
   const signature=JSON.stringify([item.currency,r.supplier,r.substrate,r.process,r.coatingName||'',r.finishName||'',item.machine,item.schedule,item.batchCode,r.setup]);
   if(!groups.has(signature))groups.set(signature,[]);groups.get(signature).push(item);
  }
  return [...groups.values()].map(entries=>{
   const count=entries.reduce((n,x)=>n+x.result.made,0),setup=entries[0].route.setup;
   const lines=entries.map(x=>{const sharedSetup=setup*x.result.made/count;return {design:x.name,projectId:x.id,requested:x.quantity,ordered:x.result.made,standalone:x.result.total,sharedSetup,total:x.result.total-x.result.parts.setup+sharedSetup};});
   return {currency:entries[0].currency,supplier:entries[0].route.supplier,process:entries[0].route.process,machine:entries[0].machine,schedule:entries[0].schedule,setupAgreement:entries[0].batchCode,lines,total:lines.reduce((v,x)=>v+x.total,0),setupSavings:setup*(entries.length-1)};
  });
 }
 async function open(item){
  const sheet=document.createElement('dialog');sheet.className='fv-app-dialog mf-planner';sheet.setAttribute('aria-label','Production batch');
  sheet.innerHTML=`<header><h2>Production batch</h2><button data-close>Close</button></header><section>
   <p>Group designs only when the supplier agrees they share one setup. Each design keeps its own tooling, finishing and delivery costs.</p>
   <label>Machine or kiln profile<input name="machine"></label><label>Production run or firing schedule<input name="schedule"></label>
   <label>Supplier’s shared setup agreement or reference<input name="batchCode"></label>
   <button data-add>Add or update this design</button><div data-list></div><p role="status"></p><button data-export>Export batch manifest</button></section>`;
  const q=s=>sheet.querySelector(s),status=q('[role=status]');let rows=await FervorProjectFiles.draft(key)||[];
  async function commit(next){await FervorProjectFiles.draft(key,next);rows=next;paint();}
  function paint(){
   const list=q('[data-list]');list.replaceChildren();q('[data-export]').disabled=!rows.length;
   for(const group of allocate(rows)){
    const h=document.createElement('h3');h.textContent=group.supplier+' · '+group.currency+' '+group.total.toFixed(2)+' · '+group.setupSavings.toFixed(2)+' saved on setup';list.append(h);
    for(const line of group.lines){const row=document.createElement('p'),remove=document.createElement('button');row.textContent=line.design+' × '+line.requested+' · '+group.currency+' '+line.total.toFixed(2)+' ';remove.textContent='Remove';remove.onclick=()=>commit(rows.filter(x=>x.id!==line.projectId)).catch(e=>status.textContent=e.message);row.append(remove);list.append(row);}
   }
  }
  q('[data-add]').onclick=async()=>{
   const inputs=Object.fromEntries([...sheet.querySelectorAll('input')].map(n=>[n.name,n.value.trim()]));
   if(Object.values(inputs).some(x=>!x)){status.textContent='Enter the shared machine, schedule and supplier agreement.';return;}
   try{await commit([...rows.filter(x=>x.id!==item.id),{...item,...inputs}]);status.textContent='Saved this cost snapshot to the batch.';}catch(e){status.textContent=e.message;}
  };
  q('[data-export]').onclick=()=>FervorFiles.download(new Blob([JSON.stringify({status:'Planning estimates. Reconfirm saved rates, compatibility and schedule with the supplier.',groups:allocate(rows),designs:rows},null,2)],{type:'application/json'}),'production-batch.json');
  q('[data-close]').onclick=()=>sheet.close();sheet.onclose=()=>sheet.remove();paint();document.getElementById('fv-mold').append(sheet);sheet.showModal();
 }
 async function currentManifest(){
  const id=FervorMoldStudio.currentId()==='builder'?FervorMold.builderDocumentId():FervorMoldStudio.currentId();
  const items=await FervorProjectFiles.draft(key)||[];
  const groups=allocate(items).filter(g=>g.lines.some(line=>line.projectId===id));
  return groups.length?{status:'Saved planning snapshot. Reconfirm rates, design revisions and setup agreement.',groups}:null;
 }
 return {allocate,open,currentManifest};
})();
