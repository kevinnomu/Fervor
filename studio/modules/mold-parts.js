/* An outline part consists of one outside boundary and all of its holes. */
window.MoldParts=(()=>{
  const q=n=>Math.round(n*1e5)/1e5;
  function inside(loop,x,y){
    let yes=false;for(let i=0,j=loop.length-1;i<loop.length;j=i++){
      const a=loop[i],b=loop[j];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])yes=!yes;
    }return yes;
  }
  function hit(parts,x,y){return parts.findIndex(g=>g.reduce((odd,l)=>odd!==inside(l,x,y),false));}
  function project(parts,ids,{dx=0,dy=0,angle=0,sx=1,sy=1}){
    const b=MoldOutline.bounds(ids.map(i=>parts[i])),theta=angle*Math.PI/180,c=Math.cos(theta),s=Math.sin(theta);
    return parts.map((g,i)=>ids.includes(i)?g.map(loop=>loop.map(([x,y])=>{
      const u=(x-b.cx)*sx,v=(y-b.cy)*sy;return [q(b.cx+c*u-s*v+dx),q(b.cy+s*u+c*v+dy)];
    })):g);
  }
  // Moving through another disconnected shell would make the resulting STL ambiguous.
  function fits(parts,changed){
    const bounds=parts.map(g=>MoldOutline.bounds([g]));
    const turn=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
    for(let i=0;i<parts.length;i++)for(let j=i+1;j<parts.length;j++){
      if(!changed.includes(i)&&!changed.includes(j))continue;
      const a=bounds[i],b=bounds[j];
      if(a.right<b.left||b.right<a.left||a.top<b.bottom||b.top<a.bottom)continue;
      for(const ring of parts[i])for(const other of parts[j]){
        for(let k=0;k<ring.length;k++)for(let n=0;n<other.length;n++){
          const a=ring[k],b=ring[(k+1)%ring.length],c=other[n],d=other[(n+1)%other.length];
          if([0,1].some(t=>Math.max(a[t],b[t])+1e-7<Math.min(c[t],d[t])||Math.max(c[t],d[t])+1e-7<Math.min(a[t],b[t])))continue;
          if(turn(a,b,c)*turn(a,b,d)<=1e-9&&turn(c,d,a)*turn(c,d,b)<=1e-9)return false;
        }
      }
      if(parts[i].some(l=>hit([parts[j]],...l[0])>=0)||parts[j].some(l=>hit([parts[i]],...l[0])>=0))return false;
    }
    return true;
  }
  function add(parts,groups){
    const b=MoldOutline.bounds(parts),n=MoldOutline.bounds(groups);
    const ids=groups.map((_,i)=>i),shift=project(groups,ids,{dx:b.right-n.left+4,dy:b.cy-n.cy});
    return [...parts,...shift];
  }
  return {hit,project,fits,add};
})();
