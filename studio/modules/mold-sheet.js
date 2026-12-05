window.MoldSheet=(()=>{
 function axis(size){const short=size.map((v,i)=>v<1e-5?i:-1).filter(i=>i>=0);return short.length===1?short[0]:-1;}
 // Reorient an axis-aligned sheet to the bed and make consistent caps and boundary walls.
 function extrude(faces,normal,amount){
  if(normal<0||!Number.isFinite(amount)||amount<=0)throw Error('Choose a planar surface and positive thickness.');
  const points=new Map(),links=new Map(),seen=new Set(),out=[];
  function project(v){const a=normal===0?[v[1],v[2]]:normal===1?[v[0],v[2]]:[v[0],v[1]],k=a.map(x=>Math.round(x*1e5)).join('/');if(!points.has(k))points.set(k,{n:points.size,b:[...a,0],t:[...a,amount]});return points.get(k);}
  for(const face of faces){let [a,b,c]=face.map(project);
   const cross=(b.b[0]-a.b[0])*(c.b[1]-a.b[1])-(b.b[1]-a.b[1])*(c.b[0]-a.b[0]);if(Math.abs(cross)<1e-12)continue;
   if(cross<0)[b,c]=[c,b];const key=[a.n,b.n,c.n].sort((x,y)=>x-y).join(',');
   if(seen.has(key))continue;seen.add(key);out.push([a.t,b.t,c.t],[c.b,b.b,a.b]);
   for(const [u,v] of [[a,b],[b,c],[c,a]]){const k=Math.min(u.n,v.n)+':'+Math.max(u.n,v.n);if(links.has(k))links.get(k).count++;else links.set(k,{u,v,count:1});}
  }
  for(const {u,v,count} of links.values())if(count===1)out.push([u.b,v.b,v.t],[u.b,v.t,u.t]);
  if(!out.length)throw Error('No filled faces in this sheet.');return out;
 }
 return {axis,extrude};
})();
