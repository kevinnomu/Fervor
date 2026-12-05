// Units here are for the finished part: cm³, cm², grams and the plan's currency.
window.MoldEconomics=(()=>{
 'use strict';
 const editions=[1,5,10,25,50];
 const fields=[
  ['density','Finished density (g/cm³)'],['stock','Stock price per kg'],['usage','Purchased material / finished mass (×)'],
  ['setup','Setup per order'],['tooling','Tooling per order'],['making','Manufacturing per unit'],
  ['coating','Coating per cm²'],['finish','Finishing per unit'],['delivery','Freight and other order charges']
 ];
 function measure(faces,builder,topology=FervorObjectInspect.connectivity(faces)){
  let signed=0,area=0;
  for(const [a,b,c] of faces){
   const u=b.map((v,i)=>v-a[i]),v=c.map((x,i)=>x-a[i]);
   const cross=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
   area+=Math.hypot(...cross)/2;
   signed+=(a[0]*cross[0]+a[1]*cross[1]+a[2]*cross[2])/6;
  }
  const closed=topology.shells===1&&!topology.boundary&&!topology.nonmanifold&&!topology.reversed&&!topology.degenerate&&signed>0;
  const screens={};
  if(builder)for(const mode of ['spin','slump']){
   try{MoldProcessTools.profileScreen(builder,mode);}catch(error){screens[mode]=error.message;}
  }
  return {volume:closed?signed/1000:null,area:area/100,screens};
 }
 function cost(route,quantity,geometry,requirements={}){
  if(requirements.requiredSubstrate&&route.substrate?.trim().toLowerCase()!==requirements.requiredSubstrate.trim().toLowerCase())return {missing:['Required substrate: '+requirements.requiredSubstrate]};
  if(requirements.foodContact&&!route.foodEvidence?.trim())return {missing:['Supplier evidence for food contact with this coating and finish']};
  const screened={'Metal spinning · one-piece mandrel':'spin','Kiln slumping · one-piece drape former':'slump'}[route.process];
  if(screened&&geometry.screens?.[screened])return {missing:[geometry.screens[screened]]};
  const absent=[];
  for(const [key,label] of fields){
   const value=route[key];
   if(!Number.isFinite(value)||value<0||(['density','usage'].includes(key)&&value<=0))absent.push(label);
  }
  if(!Number.isInteger(route.minimum)||route.minimum<1)absent.push('Minimum order');
  if(!route.supplier?.trim()||!route.process?.trim()||!route.substrate?.trim())absent.push('Supplier, process and substrate');
  if(!route.approved)absent.push('Confirm the route meets the stated requirements');
  if(!(geometry.volume>0))absent.push('Closed mesh with measurable volume');
  const grams=geometry.volume>0&&route.density>0?geometry.volume*route.density:null;
  if(route.approved&&route.reference?.trim()&&route.supplier?.trim()&&route.substrate?.trim()&&route.process?.trim()&&route.quoteQuantity===quantity&&Number.isFinite(route.quoteTotal)&&route.quoteTotal>=0&&Number.isInteger(route.minimum)&&route.minimum<=quantity&&route.minimum>0){
   return {total:route.quoteTotal,perRequested:route.quoteTotal/quantity,perMade:route.quoteTotal/quantity,made:quantity,grams,source:'Supplier quotation entered by user',parts:{quotedOrder:route.quoteTotal}};
  }
  if(absent.length)return {missing:absent};
  const made=Math.max(quantity,route.minimum);
  const material=grams*route.usage*route.stock/1000;
  const parts={material:material*made,setup:route.setup,tooling:route.tooling,making:route.making*made,coating:route.coating*geometry.area*made,finish:route.finish*made,delivery:route.delivery};
  const total=Object.values(parts).reduce((a,b)=>a+b,0);
  if(!Number.isFinite(total))return {missing:['Rates exceed calculation range']};
  return {source:'Rate estimate',total,perRequested:total/quantity,perMade:total/made,made,grams,parts};
 }
 function compare(plan,quantity,geometry){
  return plan.routes.map(route=>({route,result:cost(route,quantity,geometry,plan)})).filter(x=>!x.result.missing).sort((a,b)=>a.result.total-b.result.total);
 }
 async function signature(faces,config){return FervorObjectCore.hash([await FervorObjectCore.hash(MoldMesh.stl(faces)),config]);}
 async function currentReport(faces,config){
  const project=FervorMoldStudio.currentId()==='builder'?FervorMold.builderDocumentId():FervorMoldStudio.currentId();
  const {costPlan:plan}=await FervorObjectEngine.meta('mold',project);
  if(!plan?.routes?.length)return null;
  if(plan.signature!==await signature(faces,config))return {status:'Geometry or material assignment changed. Reopen Compare fabrication costs and review the routes.'};
  return report(plan,measure(faces,FervorMoldStudio.currentId()==='builder'?FervorMold.builderDefinition():null));
 }
 function prioritize(list,priority){
  if(priority==='cost'||!priority)return list;
  const withData=list.filter(({route})=>priority==='time'?route.days>0:priority==='fidelity'?route.fidelity>=1&&route.fidelity<=5:route.days>0&&[route.fidelity,route.reliability,route.quality].every(v=>v>=1&&v<=5));
  const maxCost=Math.max(1,...withData.map(x=>x.result.total)),maxDays=Math.max(1,...withData.map(x=>x.route.days||0));
  const score=x=>priority==='time'?x.route.days:priority==='fidelity'?-x.route.fidelity:(x.result.total/maxCost+x.route.days/maxDays+(5-x.route.fidelity)/4+(5-x.route.reliability)/4+(5-x.route.quality)/4)/5;
  return withData.sort((a,b)=>score(a)-score(b)||a.result.total-b.result.total);
 }
 function suggestions(id){
  const candidates={
   porcelain:[['Porcelain','Slip casting','Glaze'],['Porcelain','Direct clay extrusion','Glaze']],
   gold:[['Gold alloy','Investment casting',''],['Brass','Investment casting','Gold plating'],['Aluminum','Metal spinning · one-piece mandrel','Gold plating'],['Resin','Resin printing','Metallic coating']],
   titanium:[['Titanium','Investment casting',''],['Titanium','Metal powder bed fusion',''],['Titanium','Machining','']],
   aluminum:[['Aluminum','Machining',''],['Aluminum','Metal spinning · one-piece mandrel',''],['Aluminum','Investment casting','']],
   steel:[['Stainless steel','Investment casting',''],['Stainless steel','Metal powder bed fusion',''],['Stainless steel','Machining','']],
   glassSlump:[['Glass','Kiln slumping · one-piece drape former',''],['Glass','Kiln casting','']]
  };
  for(const [key,material] of Object.entries({bronze:'Bronze',brass:'Brass',silver:'Silver',copper:'Copper'})){
   candidates[key]=[[material,'Investment casting',''],[material,'Machining',''],[material,'Metal spinning · one-piece mandrel','']];
  }
  for(const key of ['glassBlown','glassLostWax','glassKiln','glassPate'])candidates[key]=[['Glass','Kiln casting',''],['Glass','Mold blowing',''],['Glass','Lost-wax kiln casting',''],['Glass','Kiln slumping · one-piece drape former','']];
  const profile=MoldMaterialGuide.profiles[id];
  return candidates[id]||(profile?[[profile.name,profile.group,'']]:[]);
 }
 function blank(){return {supplier:'',process:'',substrate:'',coatingName:'',finishName:'',reference:'',minimum:1,approved:false};}
 function fresh(){return {currency:'USD',quantity:1,requirements:'',routes:[blank()]};}
 function validatePlan(plan){
  if(!plan||!Array.isArray(plan.routes)||!plan.routes.length||!Number.isInteger(plan.quantity)||plan.quantity<1||plan.quantity>50||!/^[A-Z]{3}$/.test(plan.currency))throw Error('Invalid fabrication cost plan.');
  for(const route of plan.routes){
   if(!route||typeof route!=='object'||Array.isArray(route))throw Error('Invalid supplier route.');
   for(const k of ['supplier','process','substrate','coatingName','finishName','reference','foodEvidence'])if(route[k]!=null&&typeof route[k]!=='string')throw Error('Invalid supplier description.');
   for(const k of ['minimum','days','fidelity','quality','reliability','quoteQuantity','quoteTotal',...fields.map(([k])=>k)])if(route[k]!=null&&!Number.isFinite(route[k]))throw Error('Invalid supplier rate.');
   if(typeof route.approved!=='boolean')throw Error('Invalid supplier confirmation.');
  }
  if(plan.requiredSubstrate!=null&&typeof plan.requiredSubstrate!=='string')throw Error('Invalid substrate requirement.');
  return plan;
 }
 function report(plan,geometry){
  const eligible=compare(plan,plan.quantity,geometry);
  const chosen=eligible.find(item=>item.route===plan.routes[plan.selectedIndex]);
  const describe=entry=>entry?{supplier:entry.route.supplier,process:entry.route.process,substrate:entry.route.substrate,coating:entry.route.coatingName||'',finish:entry.route.finishName||'',quantity:plan.quantity,total:entry.result.total,source:entry.result.source,reference:entry.route.reference||''}:null;
  return {selectedRoute:describe(chosen),lowestCostRoute:describe(eligible[0]),recommendedRoute:describe(prioritize(eligible,plan.priority)[0]),status:'Estimates from entered supplier rates. Confirm quotation, capacity, taxes and delivery with the supplier.',currency:plan.currency,quantity:plan.quantity,requirements:plan.requirements,requiredSubstrate:plan.requiredSubstrate||null,foodContactEvidenceRequired:!!plan.foodContact,priority:plan.priority||'cost',geometry,assumptions:'Coating covers the measured surface area. Order charges apply once. Unit cost divides the total payable by the number requested.',routes:plan.routes.map(route=>({inputs:route,editions:Object.fromEntries([...new Set([...editions,plan.quantity])].map(n=>[n,cost(route,n,geometry,plan)]))})),lowestAtRequestedQuantity:eligible[0]?.route.supplier??null};
 }
 return {validatePlan,prioritize,suggestions,signature,currentReport,fields,editions,measure,cost,compare,blank,fresh,report};
})();
