// FERVOR project interchange v1. Member names are fixed and image files stay binary.
window.FervorFer=(()=>{
 'use strict';
 const enc=new TextEncoder(),dec=new TextDecoder('utf-8',{fatal:true});
 const MAX=192*1024*1024,MAX_FILES=2048;
 const crcTable=Uint32Array.from({length:256},(_,n)=>{for(let k=0;k<8;k++)n=n&1?0xedb88320^(n>>>1):n>>>1;return n>>>0});
 function crc(bytes){let n=-1;for(const b of bytes)n=crcTable[(n^b)&255]^(n>>>8);return (n^-1)>>>0}
 function header(size){const bytes=new Uint8Array(size),v=new DataView(bytes.buffer);return {bytes,u16:(p,x)=>v.setUint16(p,x,true),u32:(p,x)=>v.setUint32(p,x,true)}}
 function zip(files){
  let offset=0,centralSize=0;const body=[],central=[];
  if(files.size>MAX_FILES)throw Error('Too many project assets.');
  for(const [name,bytes] of files){
   const key=enc.encode(name),sum=crc(bytes),local=header(30),dir=header(46);
   local.u32(0,0x04034b50);local.u16(4,20);local.u32(14,sum);local.u32(18,bytes.length);local.u32(22,bytes.length);local.u16(26,key.length);
   dir.u32(0,0x02014b50);dir.u16(4,20);dir.u16(6,20);dir.u32(16,sum);dir.u32(20,bytes.length);dir.u32(24,bytes.length);dir.u16(28,key.length);dir.u32(42,offset);
   body.push(local.bytes,key,bytes);central.push(dir.bytes,key);offset+=30+key.length+bytes.length;centralSize+=46+key.length;
  }
  if(offset+centralSize+22>MAX)throw Error('Project exceeds the 192 MiB file limit.');
  const end=header(22);end.u32(0,0x06054b50);end.u16(8,files.size);end.u16(10,files.size);end.u32(12,centralSize);end.u32(16,offset);
  return new Blob([...body,...central,end.bytes],{type:'application/zip'});
 }
 function unzip(buffer){
  const b=new Uint8Array(buffer);if(b.length<22||b.length>MAX)throw Error('Incomplete or oversized project.');
  const v=new DataView(b.buffer,b.byteOffset,b.byteLength),u16=i=>v.getUint16(i,true),u32=i=>v.getUint32(i,true),end=b.length-22;
  if(u32(end)!==0x06054b50||u32(end+4)||u16(end+20)||u16(end+8)!==u16(end+10))throw Error('Project ZIP is incomplete.');
  const count=u16(end+10),start=u32(end+16);let pos=start,next=0;const files=new Map();
  if(count>MAX_FILES||start+u32(end+12)!==end)throw Error('Invalid project directory.');
  for(let i=0;i<count;i++){
   if(pos+46>end||u32(pos)!==0x02014b50||u16(pos+10)!==0||u16(pos+8)!==0)throw Error('Unsupported project member.');
   const size=u32(pos+24),length=u16(pos+28),at=u32(pos+42);
   if(size!==u32(pos+20)||at!==next||at+30>start||u32(at)!==0x04034b50||u16(at+8)||u16(at+6)||u16(at+26)!==length||u32(at+18)!==size||u32(at+22)!==size)throw Error('Invalid project member.');
   const name=dec.decode(b.subarray(pos+46,pos+46+length));
   if(!/^[A-Za-z0-9_./-]+$/.test(name)||name.split('/').some(n=>!n||n==='..'||n==='.')||files.has(name)||name!==dec.decode(b.subarray(at+30,at+30+length)))throw Error('Invalid project member name.');
   const begin=at+30+length+u16(at+28);next=begin+size;
   if(next>start)throw Error('Truncated project member.');
   const bytes=b.subarray(begin,next);if(crc(bytes)!==u32(pos+16)||u32(at+14)!==u32(pos+16))throw Error('Project checksum failed for '+name+'.');
   files.set(name,bytes);pos+=46+length+u16(pos+30)+u16(pos+32);
  }
  if(pos!==end||next!==start)throw Error('Invalid project directory length.');
  return files;
 }
 function base64(bytes){let text='';for(let i=0;i<bytes.length;i+=16384)text+=String.fromCharCode(...bytes.subarray(i,i+16384));return btoa(text)}
 function from64(s){return Uint8Array.from(atob(s),c=>c.charCodeAt(0))}
 function pack({kind,name,id,project,plan,thumbnail,history}){
  const files=new Map(),seen=new Map();
  function put(key,data){files.set(key,enc.encode(JSON.stringify(data)))}
  function asset(value,preferred){
   const m=typeof value==='string'&&value.match(/^data:(image\/[\w.+-]+);base64,([\s\S]*)$/);
   if(!m)return value;
   if(seen.has(value))return seen.get(value);
   const ext=({'image/svg+xml':'svg','image/jpeg':'jpg'})[m[1]]||m[1].slice(6);
   const path=preferred||'artwork/'+(seen.size+1)+'.'+ext;
   files.set(path,from64(m[2]));const ref={ferAsset:path,mime:m[1]};seen.set(value,ref);return ref;
  }
  if(!thumbnail)throw Error('The project preview is missing.');
  const preview=asset(thumbnail,'preview.png');
  const editable=JSON.parse(JSON.stringify(project,(_key,value)=>asset(value)));
  put('project.json',editable);put('history.json',JSON.parse(JSON.stringify(history||project.designChat||{threads:[]},(_key,value)=>asset(value))));
  if(kind==='stitch'){if(!Array.isArray(plan?.events))throw Error('The stitch plan is missing.');put('plan.json',plan);}
  put('manifest.json',{format:'FERVOR',version:1,writer:window.FervorRelease?.version||'8',kind,name,id,project:'project.json',history:'history.json',preview:preview.ferAsset,plan:kind==='stitch'?'plan.json':null});
  return zip(files);
 }
 function unpack(buffer){
  try{
   const files=unzip(buffer),read=key=>{if(!files.has(key))throw Error('Missing '+key+'.');return JSON.parse(dec.decode(files.get(key)))};
   const m=read('manifest.json');if(m.format!=='FERVOR'||m.version!==1)throw Error('Unsupported FERVOR project version.');
   if(!['stitch','vector'].includes(m.kind)||typeof m.name!=='string'||typeof m.id!=='string'||!files.has(m.preview))throw Error('Invalid project manifest.');
   const project=read(m.project),history=read(m.history),plan=m.kind==='stitch'?read(m.plan):null;
   if(m.kind==='stitch'?(project.app!=='NOMU Stitch Lab'||!Array.isArray(plan?.events)||!project.settings):(project.format!=='fervor-vector'||!Array.isArray(project.shapes)))throw Error('Invalid editable design.');
   const resolveAssets=data=>JSON.parse(JSON.stringify(data),(key,value)=>{
    if(!value||typeof value!=='object'||!Object.hasOwn(value,'ferAsset'))return value;
    if(!files.has(value.ferAsset)||!/^image\/[\w.+-]+$/.test(value.mime))throw Error('An artwork asset is missing.');
    return 'data:'+value.mime+';base64,'+base64(files.get(value.ferAsset));
   });
   return {manifest:m,project:resolveAssets(project),history:resolveAssets(history),plan};
  }catch(e){throw Error('Could not open this .fer file. '+e.message)}
 }
 // Store inverse operations from newest to oldest. Unchanged shapes and needle paths cost no file space.
 function revisions(states){
  const same=(a,b)=>a===b||JSON.stringify(a)===JSON.stringify(b);
  function diff(a,b,path,ops){
   if(a===b)return;
   if(Array.isArray(a)&&Array.isArray(b)){
    let lo=0,tail=0;while(lo<a.length&&lo<b.length&&same(a[lo],b[lo]))lo++;
    while(lo+tail<Math.min(a.length,b.length)&&same(a[a.length-tail-1],b[b.length-tail-1]))tail++;
    if(lo===a.length&&lo===b.length)return;
    const an=a.length-tail-lo,bn=b.length-tail-lo;
    if(an===bn&&an<=80){for(let i=lo;i<lo+an;i++)diff(a[i],b[i],[...path,i],ops);}
    else ops.push({path,splice:[lo,an,...b.slice(lo,b.length-tail)]});
   }else if(a&&b&&typeof a==='object'&&typeof b==='object'&&!Array.isArray(a)&&!Array.isArray(b)){
    for(const k of new Set([...Object.keys(a),...Object.keys(b)])){
     if(!(k in b))ops.push({path:[...path,k],remove:true});else diff(a[k],b[k],[...path,k],ops);}
   }else ops.push({path,value:b});
  }
  const edits=[];for(let i=states.length-1;i>0;i--){const operations=[];diff(states[i],states[i-1],[],operations);if(operations.length)edits.push(operations);}
  return edits;
 }

 // Reconstruct native Undo snapshots from checked inverse patches.
 function unwind(current,edits,limit=60){if(!Array.isArray(edits)||edits.length>limit)throw Error('Invalid portable edit history.');let state=structuredClone(current);const states=[];for(const operations of edits){if(!Array.isArray(operations)||operations.length>200000)throw Error('Invalid history operations.');for(const op of operations){if(!op||!Array.isArray(op.path)||op.path.length>80||op.path.some(k=>!(typeof k==='string'||Number.isInteger(k)&&k>=0)||['__proto__','constructor','prototype'].includes(k)))throw Error('Invalid history path.');let parent=state;for(const key of op.path.slice(0,-1)){if(!parent||typeof parent!=='object'||!Object.hasOwn(parent,key))throw Error('Missing history path.');parent=parent[key];}const key=op.path.at(-1);if(op.path.length&&(!parent||typeof parent!=='object'||Array.isArray(parent)&&(!Number.isInteger(key)||key<0||key>=parent.length)))throw Error('Invalid history parent.');const value=op.path.length?parent[key]:state;if(op.splice){const [start,count,...items]=op.splice;if(!Array.isArray(value)||!Number.isInteger(start)||!Number.isInteger(count)||start<0||start>value.length||count<0||count>value.length-start||value.length-count+items.length>12000000)throw Error('Invalid history splice.');value.splice(start,count,...structuredClone(items));}else if(!op.path.length){if(op.remove)throw Error('History cannot remove the root.');state=structuredClone(op.value);}else if(op.remove){delete parent[key];}else parent[key]=structuredClone(op.value);}window.FervorObjectCore?.inspectData(state);states.push(structuredClone(state));}return states.reverse();}
 return {pack,unpack,base64,from64,zip,unzip,revisions,unwind};
})();
