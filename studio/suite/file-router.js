/* One explicit MVP file route. Reject unsupported files before changing editors. */
const imageExtensions=['png','jpg','jpeg','svg','webp','gif','bmp'];
const stitchExtensions=['jef','dst','pes','pec'];
const modelExtensions=['stl','glb','gltf','obj','ply','3mf','fbx','dae','usd','usda','usdc','usdz','amf','3ds','wrl','vrml'];
const dependencies=['bin','mtl','txt'];
const input=document.createElement('input');input.type='file';input.accept=['fer','json',...imageExtensions,...stitchExtensions,...modelExtensions].map(x=>'.'+x).join(',');input.id='mvp-open-file';input.hidden=true;document.body.append(input);let intendedWorkspace='bay';
function download(blob,name){const link=document.createElement('a');link.href=URL.createObjectURL(blob);link.download=name;link.click();if(/\.(stl|glb|dst|jef|pes|exp|zip|gcode)$/i.test(name))window.FervorDriveSync?.afterDownload();setTimeout(()=>URL.revokeObjectURL(link.href),30000);}
async function open(files,workspace=window.FervorApp?.active?.()||'bay'){
 const items=Array.from(files||[]);if(!items.length)return;
 const ext=file=>file.name.split('.').pop().toLowerCase(),file=items[0],kind=ext(file);
 if(workspace==='bay'&&items.every(item=>imageExtensions.includes(ext(item)))){
  await window.FervorSuite.open('bay');return window.FervorMVPLibrary.openPhotos(items);
 }
 if(items.length>1){
  if(items.some(f=>modelExtensions.includes(ext(f)))&&items.every(f=>[...imageExtensions,...modelExtensions,...dependencies].includes(ext(f)))){await window.FervorSuite.open('mold');return window.FervorMoldStudio.openFiles(items);}
  throw Error('Choose one editable project or Stitch artwork at a time.');
 }
 if(!['fer','json',...imageExtensions,...stitchExtensions,...modelExtensions,...dependencies].includes(kind))throw Error('Choose an editable .fer project, artwork, JEF/PES/PEC/DST stitches, or a supported 3D model.');
 if(kind==='fer')return window.FervorDocument.openFile(file);
 if(kind==='json'){
  let native=JSON.parse(await file.text());
  if(native.format==='FERVOR fabrication'&&native.workspace==='mold')native=native.project;
  const mold=['fervor-mold-builder','fervor-mold-json'].includes(native.format);
  window.FervorMVPAdmission.assertNative(mold?'mold':native.fvWorkspace||'stitch',native);
  if(mold){await window.FervorSuite.open('mold');return window.FervorMoldStudio.openSnapshot(native);}
  await window.FervorSuite.open('stitch');await window.FervorDocs.newDocument();await window.FervorWorkspace.restore({...native,fileId:window.FervorWorkspace.currentFileId()});window.FervorDocs.afterOpen();return;
 }
 if(modelExtensions.includes(kind)||workspace==='mold'&&[...imageExtensions,...dependencies].includes(kind)){
  await window.FervorSuite.open('mold');return window.FervorMoldStudio.openFiles(items);
 }
 // Parse machine files before switching away from the current project.
 if(stitchExtensions.includes(kind)){
  const bytes=await file.arrayBuffer();if(kind==='jef')JefCore.parse(bytes);else if(kind==='dst')FervorMachineFiles.readDst(bytes);else NOMU_PES.parse(bytes);
 }else if(!imageExtensions.includes(kind))throw Error('Open this supporting file together with its 3D model.');
 await window.FervorSuite.open('stitch');return window.FervorWorkspace.importArtwork(file);
}
input.onchange=()=>{const files=[...input.files],workspace=intendedWorkspace;input.value='';open(files,workspace).catch(window.FervorApp.report);};
window.FervorFiles={choose(workspace=window.FervorApp?.active?.()||'bay'){intendedWorkspace=workspace;input.multiple=workspace==='mold'||workspace==='bay';input.click();},open,download};
