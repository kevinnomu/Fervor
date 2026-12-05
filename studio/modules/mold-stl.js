window.MoldSTL=(()=>{
  function stream(length,at){
    return {length,at,*[Symbol.iterator](){for(let i=0;i<length;i++)yield at(i);},forEach(visit){for(let i=0;i<length;i++)visit(at(i),i);}};
  }
  // Strict validation for files produced by our own binary STL exporters.
  function validateBinary(buffer){
    const d=buffer instanceof DataView?buffer:new DataView(buffer instanceof ArrayBuffer?buffer:buffer.buffer,buffer.byteOffset||0,buffer.byteLength);
    const count=d.byteLength>=84?d.getUint32(80,true):0;
    if(!count||count>4000000||84+count*50!==d.byteLength)throw Error('Invalid or empty binary STL output.');
    for(let i=0;i<count;i++){
      const q=[];for(let j=0;j<12;j++){const n=d.getFloat32(84+50*i+4*j,true);if(!Number.isFinite(n)||j>=3&&Math.abs(n)>100000)throw Error('STL output contains invalid coordinates at triangle '+(i+1)+'.');q.push(n);}
      const u=[q[6]-q[3],q[7]-q[4],q[8]-q[5]],v=[q[9]-q[3],q[10]-q[4],q[11]-q[5]];
      if(!Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]))throw Error('STL output contains a degenerate triangle at export precision: '+(i+1)+'.');
    }
    return count;
  }
  function read(buffer,fromStudio=false){
    const data=new DataView(buffer),faces=[];
    if(!fromStudio&&data.byteLength>25000000)throw Error('Choose an STL under 25 MB.');
    const count=data.byteLength>=84?data.getUint32(80,true):0;
    if(count&&84+count*50===data.byteLength){
      if(fromStudio&&count>120000){for(let i=0;i<count;i++)for(let j=0;j<9;j++){const n=data.getFloat32(96+50*i+4*j,true);if(!Number.isFinite(n)||Math.abs(n)>100000)throw Error('STL contains missing or invalid geometry.');}return stream(count,i=>[0,1,2].map(j=>[0,1,2].map(k=>data.getFloat32(96+50*i+12*j+4*k,true))));}
      for(let n=0;n<count;n++){
        const face=[];for(let j=0;j<3;j++)face.push([0,1,2].map(k=>data.getFloat32(96+50*n+12*j+4*k,true)));
        faces.push(face);
      }
    }else{
      const text=new TextDecoder().decode(buffer);if(!/^\s*solid\b/i.test(text))throw Error('Choose a binary or ASCII STL.');
      const numbers='([-+\\d.eE]+)',pattern=new RegExp('\\bvertex\\s+'+numbers+'\\s+'+numbers+'\\s+'+numbers,'ig');let face=[];
      for(const m of text.matchAll(pattern)){face.push(m.slice(1).map(Number));if(face.length===3){faces.push(face);face=[];}}
      if(face.length)throw Error('Incomplete STL triangle.');
    }
    if(!faces.length||faces.some(f=>f.some(v=>v.some(n=>!Number.isFinite(n)||Math.abs(n)>100000))))throw Error('STL contains missing or invalid geometry.');
    return faces;
  }
  function place(input,scale,axis){
    const low=[Infinity,Infinity,Infinity],high=[-Infinity,-Infinity,-Infinity];
    if(!Array.isArray(input)){
      const rot=([x,y,z])=>(axis==='x'?[x,-z,y]:axis==='y'?[z,y,-x]:axis==='flip'?[x,-y,-z]:[x,y,z]).map(n=>n*scale);
      for(const f of input)for(const v of f){const q=rot(v);for(let j=0;j<3;j++){low[j]=Math.min(low[j],q[j]);high[j]=Math.max(high[j],q[j]);}}
      const size=high.map((n,i)=>n-low[i]);if(size.some(n=>!Number.isFinite(n)))throw Error('The mesh contains invalid coordinates.');
      const base=[(low[0]+high[0])/2,(low[1]+high[1])/2,low[2]];
      return {faces:stream(input.length,i=>input.at(i).map(v=>rot(v).map((n,j)=>n-base[j]))),size};
    }
    const faces=input.map(f=>f.map(([x,y,z])=>{
      const v=(axis==='x'?[x,-z,y]:axis==='y'?[z,y,-x]:axis==='flip'?[x,-y,-z]:[x,y,z]).map(n=>n*scale);
      for(let j=0;j<3;j++){low[j]=Math.min(low[j],v[j]);high[j]=Math.max(high[j],v[j]);}return v;
    }));
    const size=high.map((v,i)=>v-low[i]);if(size.filter(n=>n>1e-6).length<2)throw Error('The file needs at least one surface.');
    const center=[(low[0]+high[0])/2,(low[1]+high[1])/2,low[2]];
    for(const f of faces)for(const v of f)for(let j=0;j<3;j++)v[j]-=center[j];
    return {faces,size};
  }
  return {read,place,validateBinary};
})();
