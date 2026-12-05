/* Shared edge-connectivity inspection. Input triangles use Z-up millimetres. */
(function(root){'use strict';
 function connectivity(faces){
  // Faces belong to the same shell when they share an edge. A single shared vertex is insufficient.
  const vertices=new Map(), edges=new Map(), parent=new Int32Array(faces.length);
  let area=0,down=0,degenerate=0,shells=0;
  function root(i){while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i]}return i}
  function vertex(point){
   const key=point.map(value=>Math.round(value*1e5)).join(',');
   if(!vertices.has(key))vertices.set(key,vertices.size);
   return vertices.get(key);
  }
  for(let i=0;i<faces.length;i++){
   const face=faces.at(i),[a,b,c]=face,u=b.map((v,j)=>v-a[j]),v=c.map((x,j)=>x-a[j]);
   const x=u[1]*v[2]-u[2]*v[1],y=u[2]*v[0]-u[0]*v[2],z=u[0]*v[1]-u[1]*v[0],len=Math.hypot(x,y,z);
   if(len<1e-9){degenerate++;continue}
   area+=len;if(z<-.7071*len&&Math.max(a[2],b[2],c[2])>.05)down+=len;
   parent[i]=i;shells++;
   const ids=face.map(vertex);
   for(let j=0;j<3;j++){
    const a=ids[j],b=ids[(j+1)%3],forward=a<b,key=forward?a+'/'+b:b+'/'+a,edge=edges.get(key);
    if(!edge){edges.set(key,{face:i,count:1,winding:forward?1:-1});continue}
    edge.count++;edge.winding+=forward?1:-1;
    const left=root(i),right=root(edge.face);if(left!==right){parent[left]=right;shells--}
   }
  }
  let boundary=0,nonmanifold=0,reversed=0;
  for(const {count,winding} of edges.values()){if(count===1)boundary++;else if(count>2)nonmanifold++;else if(winding)reversed++}
  return {precise:true,shells,boundary,nonmanifold,reversed,degenerate,down:Number((area?100*down/area:0).toFixed(2)),faces:faces.length};
 }
const api={connectivity};if(typeof module==='object'&&module.exports)module.exports=api;root.FervorObjectInspect=api;
})(typeof window!=='undefined'?window:globalThis);
