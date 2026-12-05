// Evaluate a separate mesh. The active Builder document and its undo history are untouched.
window.MoldWallTrial=async function(snapshot,plan){
 const p=FervorMold.builderDefinition(),config=snapshot.config;
 if(!config)throw Error('Assign a making material to establish a wall target.');
 if(p.mode!=='vessel'||FervorUtensils.has(p)||MoldBuilderDetails.active(p)||p.clay?.length||p.marks?.length||p.bands?.length||MoldForms.active(p)||p.crossSection!=='circle'||p.lipStyle&&p.lipStyle!=='none')throw Error('The wall trial supports plain circular profiles. The current details need independent thickness checks.');
 const floor=MoldMaterialGuide.wallTarget(config,snapshot.device),originalGeometry=MoldEconomics.measure(snapshot.faces);
 const maxWall=p.hollow?p.wall:Math.min(...p.profile)-.25;
 const base=p.hollow?p.base:Math.max(floor,Math.min(p.height*.18,5));
 if(Math.min(...p.profile)<=floor||base>=p.height)throw Error('This profile has insufficient space for a hollow interior at the assigned wall target.');
 const fixedOuter=MoldMaterialGuide.sizeOf(snapshot.faces);let chosen;
 const trials=[floor,Math.ceil((floor+.25)*10)/10,Math.ceil((floor+.75)*10)/10,Math.ceil((floor+1.5)*10)/10];
 for(const wall of trials.filter(w=>w<maxWall-.01&&w<Math.min(...p.profile))){
  await new Promise(resolve=>setTimeout(resolve,0));
  const trial={...p,hollow:true,wall,base},faces=MoldMesh.vessel(trial);
  const dims=MoldMaterialGuide.sizeOf(faces);if(dims.some((d,i)=>Math.abs(d-fixedOuter[i])>.005))continue;
  const nominal={...snapshot.nominal,wall,base};
  const check=MoldMaterialGuide.check(faces,config,snapshot.device,nominal);if(check.failures.length)continue;
  const geometry=MoldEconomics.measure(faces,trial);if(!(geometry.volume>0&&geometry.volume<originalGeometry.volume))continue;
  chosen={faces,geometry,wall,base,check};break;
 }
 if(!chosen)throw Error('No lower-volume trial passed the current geometry and wall checks.');
 const {faces,geometry,wall,check}=chosen;
 const trialPlan=structuredClone(plan);
 // A quotation for the original cannot authorize a changed design.
 for(const route of trialPlan.routes){delete route.quoteTotal;delete route.quoteQuantity;}
 const costs=MoldEconomics.report(trialPlan,geometry),saved=originalGeometry.volume-geometry.volume;
 const report={status:'Alternate geometry for supplier review. Reconfirm rates, functional requirements and strength.',wallMm:wall,baseMm:base,originalVolumeCm3:originalGeometry.volume,trialVolumeCm3:geometry.volume,savedCm3:saved,geometryChecks:check,rateScenarios:costs};
 const files=new Map([['alternate-nominal.stl',MoldCeramicTools.checked(faces,'Wall trial')],['wall-trial.json',new TextEncoder().encode(JSON.stringify(report,null,2))]]);
 return {summary:wall.toFixed(2)+' mm wall · '+saved.toFixed(2)+' cm³ less material ('+(saved*100/originalGeometry.volume).toFixed(1)+'%)',download:()=>FervorFiles.download(FervorFer.zip(files),snapshot.name+'-wall-trial.zip')};
};
