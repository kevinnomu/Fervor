/* Fervor-authored object/document contracts. No renderer, DOM or network dependency. */
(function(root){'use strict';
const version='1.0.0',schemaVersion=1,workspaces=['stitch','screen','vector','mold','pattern','laser'],types=['group','mesh','curve','stitch-plan','print-region','pattern-piece','decoration','rig','parametric'];
const clone=v=>structuredClone(v),finite=v=>typeof v==='number'&&Number.isFinite(v),uid=()=>root.crypto.randomUUID();
function canonical(v){if(Array.isArray(v))return '['+v.map(canonical).join(',')+']';if(v&&typeof v==='object')return '{'+Object.keys(v).sort().filter(k=>v[k]!==undefined).map(k=>JSON.stringify(k)+':'+canonical(v[k])).join(',')+'}';return JSON.stringify(v)??'null';}
async function hash(v){const bytes=v instanceof ArrayBuffer||ArrayBuffer.isView(v)?v:new TextEncoder().encode(canonical(v)),crypto=root.crypto||(typeof require==='function'?require('node:crypto').webcrypto:null);return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');}
async function stableId(documentId,source){const h=(await hash([documentId,String(source)])).slice(0,32);return h.slice(0,8)+'-'+h.slice(8,12)+'-5'+h.slice(13,16)+'-a'+h.slice(17,20)+'-'+h.slice(20);}
function inspectData(value) {
 let entries=0, coordinates=0;
 const path=[];
 function visit(v,depth) {
  if (++entries>12000000 || depth>80) throw Error('Object data exceeds the supported complexity limit.');
  if (typeof v==='number' && !finite(v)) throw Error('Object data contains a non-finite number at '+path.join('.'));
  if (['function','bigint','symbol'].includes(typeof v)) throw Error('Object data must be portable JSON.');
  if (!v || typeof v!=='object') return;
  if (Array.isArray(v)) {
   // Flat numeric buffers are bounded separately from the editable object tree.
   if (v.length>=128 && typeof v[0]==='number' && v.every(n=>typeof n==='number')) {
    coordinates+=v.length;
    if (coordinates>48000000) throw Error('Mesh data exceeds the supported project size.');
    if (!v.every(finite)) throw Error('Object data contains a non-finite number at '+path.join('.'));
    return;
   }
   for(let i=0;i<v.length;i++){path.push(i);visit(v[i],depth+1);path.pop();}
   return;
  }
  if(Object.getPrototypeOf(v)!==Object.prototype && Object.getPrototypeOf(v)!==null) throw Error('Object data must use plain records and arrays.');
  for(const key of Object.keys(v)){
   if(['__proto__','constructor','prototype'].includes(key)) throw Error('Reserved object property.');
   path.push(key);visit(v[key],depth+1);path.pop();
  }
 }
 visit(value,0);
 return true;
}
function object({id=uid(),name='Object',type='mesh',parentId=null,geometry=null,materialId=null,properties={},construction=null,provenance=null,...more}={}){return {id,name,type,parentId,units:'mm',transform:{position:[0,0,0],quaternion:[0,0,0,1],scale:[1,1,1],origin:[0,0,0]},geometry,materialId,properties,construction,provenance,...more};}
function document({id=uid(),workspace='mold',name='Untitled',objects=[],materials=[],native=null}={}){const d={format:'Fervor Object Document',schemaVersion,engineVersion:version,id,workspace,name,units:'mm',axes:{up:'Y',handedness:'right'},revision:0,objects,materials,assets:[],history:{commands:[],cursor:0},fabrication:{checks:[],records:[]},native};validate(d);return d;}
function validate(d){inspectData(d);if(d?.format!=='Fervor Object Document'||d.schemaVersion!==schemaVersion)throw Error('Unsupported object schema version.');if(!workspaces.includes(d.workspace)||d.units!=='mm'||typeof d.id!=='string'||!d.id||typeof d.name!=='string')throw Error('Invalid object document identity.');if(!Array.isArray(d.objects)||d.objects.length>100000||!Array.isArray(d.materials))throw Error('Invalid object collection.');if(!d.history||!Array.isArray(d.history.commands)||!Number.isInteger(d.history.cursor)||d.history.cursor<0||d.history.cursor>d.history.commands.length||d.history.commands.length>100)throw Error('Invalid object history cursor.');const ids=new Set();for(const o of d.objects){if(!o||typeof o.id!=='string'||!o.id||ids.has(o.id)||!types.includes(o.type))throw Error('Duplicate or invalid object identity.');ids.add(o.id);const t=o.transform;if(!t||!t.position?.every(finite)||t.position.length!==3||!t.quaternion?.every(finite)||t.quaternion.length!==4||Math.abs(Math.hypot(...t.quaternion)-1)>1e-4||!t.scale?.every(v=>finite(v)&&v!==0)||t.scale.length!==3||!t.origin?.every(finite)||t.origin.length!==3)throw Error('Invalid object transform.');const g=o.geometry;if(g?.positions){if(g.positions.length%3||g.positions.length>18000000||!g.positions.every(finite))throw Error('Invalid vertex positions.');if(g.indices&&(!g.indices.every(v=>Number.isInteger(v)&&v>=0&&v<g.positions.length/3)||g.indices.length%3))throw Error('Invalid triangle indices.');}}
 for(const o of d.objects){if(o.parentId&&!ids.has(o.parentId))throw Error('Missing parent object.');const seen=new Set([o.id]);let p=o;while(p.parentId){if(seen.has(p.parentId))throw Error('Cyclic object hierarchy.');seen.add(p.parentId);p=d.objects.find(x=>x.id===p.parentId);}}
 const materials=new Set(d.materials.map(m=>m.id));if(materials.size!==d.materials.length||d.objects.some(o=>o.materialId&&!materials.has(o.materialId)))throw Error('Missing or duplicate material.');return d;}
function geometryKey(d){return hash({workspace:d.workspace,units:d.units,objects:d.objects.map(({id,name,provenance,...o})=>o),materials:d.materials});}
function apply(d,command){validate(d);const next=clone(d),o=next.objects.find(x=>x.id===command.objectId);if(!o)throw Error('Object no longer exists.');const before=clone(o);if(command.type==='transform')o.transform={...o.transform,...clone(command.value)};else if(command.type==='material'){if(!next.materials.some(m=>m.id===command.value))throw Error('Material is unavailable.');o.materialId=command.value;}else if(command.type==='replace'){const replacement=clone(command.value);if(replacement.id!==o.id)throw Error('A replacement must preserve object identity.');Object.assign(o,replacement);}else if(command.type==='rename')o.name=String(command.value).slice(0,120);else throw Error('Unsupported object command.');validate(next);next.history.commands=next.history.commands.slice(0,next.history.cursor);next.history.commands.push({id:uid(),type:command.type,objectId:o.id,before,after:clone(o)});if(next.history.commands.length>100)next.history.commands.shift();next.history.cursor=next.history.commands.length;next.revision++;next.fabrication.checks=[];return next;}
function undo(d,redo=false){validate(d);const n=clone(d),h=n.history,index=redo?h.cursor:h.cursor-1,c=h.commands[index];if(!c)return n;const i=n.objects.findIndex(o=>o.id===c.objectId);if(i<0)throw Error('History object is missing.');n.objects[i]=clone(redo?c.after:c.before);h.cursor+=redo?1:-1;n.revision++;n.fabrication.checks=[];return validate(n);}
async function transfer(d,target,objectIds=d.objects.map(o=>o.id)){validate(d);if(!workspaces.includes(target)||target===d.workspace)throw Error('Choose another compatible workspace.');const id=uid(),mapping=new Map();for(const o of d.objects)if(objectIds.includes(o.id))mapping.set(o.id,uid());const objects=d.objects.filter(o=>mapping.has(o.id)).map(o=>({...clone(o),id:mapping.get(o.id),parentId:mapping.get(o.parentId)||null,provenance:{documentId:d.id,workspace:d.workspace,objectId:o.id,revision:d.revision,geometryKey:null}}));if(!objects.length)throw Error('Choose an object to transfer.');const key=await geometryKey(d);objects.forEach(o=>o.provenance.geometryKey=key);return document({id,workspace:target,name:d.name+' — '+target+' copy',objects,materials:clone(d.materials),native:null});}
const api={version,schemaVersion,workspaces,types,clone,canonical,hash,stableId,object,document,validate,inspectData,geometryKey,apply,undo,redo:d=>undo(d,true),transfer};if(typeof module==='object'&&module.exports)module.exports=api;root.FervorObjectCore=api;
})(typeof window!=='undefined'?window:globalThis);
