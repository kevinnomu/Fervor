/* One explicit MVP file route. Reject unsupported files before changing editors. */
const fileRoutes={{FV:module:studio/suite/file-routes.js}};
const input=document.createElement('input');input.type='file';input.accept=fileRoutes.accept;input.id='mvp-open-file';input.hidden=true;document.body.append(input);let intendedWorkspace='bay';
function download(blob,name){const link=document.createElement('a');link.href=URL.createObjectURL(blob);link.download=name;link.click();if(/\.(stl|glb|dst|jef|pes|exp|zip|gcode)$/i.test(name))window.FervorDriveSync?.afterDownload();setTimeout(()=>URL.revokeObjectURL(link.href),30000);}
async function open(files,workspace=window.FervorApp?.active?.()||'bay'){
 const items=Array.from(files||[]);
 const route=fileRoutes.classify(items,workspace);
 if(route==='empty')return;
 const file=items[0];
 if(route==='bay-images'){await window.FervorSuite.open('bay');return window.FervorMVPLibrary.openPhotos(items);}
 if(route==='fer')return window.FervorDocument.openFile(file);
 if(route==='json'){
  let native=JSON.parse(await file.text());
  if(native.format==='FERVOR fabrication'&&native.workspace==='mold')native=native.project;
  const mold=['fervor-mold-builder','fervor-mold-json'].includes(native.format);
  window.FervorMVPAdmission.assertNative(mold?'mold':native.fvWorkspace||'stitch',native);
  if(mold){await window.FervorSuite.open('mold');return window.FervorMoldStudio.openSnapshot(native);}
  await window.FervorSuite.open('stitch');await window.FervorDocs.newDocument();await window.FervorWorkspace.restore({...native,fileId:window.FervorWorkspace.currentFileId()});window.FervorDocs.afterOpen();return;
 }
 if(route==='mold'){
  await window.FervorSuite.open('mold');return window.FervorMoldStudio.openFiles(items);
 }
 // Parse machine files before switching away from the current project.
 if(route==='stitches'){
  const kind=fileRoutes.extension(file);
  const bytes=await file.arrayBuffer();if(kind==='jef')JefCore.parse(bytes);else if(kind==='dst')FervorMachineFiles.readDst(bytes);else NOMU_PES.parse(bytes);
 }
 await window.FervorSuite.open('stitch');return window.FervorWorkspace.importArtwork(file);
}
input.onchange=()=>{const files=[...input.files],workspace=intendedWorkspace;input.value='';open(files,workspace).catch(window.FervorApp.report);};
window.FervorFiles={choose(workspace=window.FervorApp?.active?.()||'bay'){intendedWorkspace=workspace;input.multiple=workspace==='mold'||workspace==='bay';input.click();},open,download};
