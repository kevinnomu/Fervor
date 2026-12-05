/* Each stroke is evaluated from its starting geometry, independent of event rate. */
window.MoldSculpt=(()=>{
  const q=x=>Math.round(x*1e5)/1e5;
  const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
  function nearest(a,b,x,y){
    const dx=b[0]-a[0],dy=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy||1)));
    return distance([x,y],[a[0]+t*dx,a[1]+t*dy]);
  }
  function begin(parts,x,y,r){
    let best=Infinity,g,l;
    parts.forEach((group,gi)=>group.forEach((loop,li)=>loop.forEach((a,i)=>{
      const d=nearest(a,loop[(i+1)%loop.length],x,y);if(d<best){best=d;g=gi;l=li;}
    })));
    if(best>=r)return null;
    const ring=parts[g][l],points=[];
    for(let i=0;i<ring.length;i++){
      const a=ring[i],b=ring[(i+1)%ring.length];points.push(a);
      if(nearest(a,b,x,y)>=r)continue;
      const len=distance(a,b),n=Math.ceil(len/Math.max(.3,r/5));
      for(let j=1;j<n;j++){
        const t=j/n,pt=[a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])];
        if(distance(pt,[x,y])<r)points.push(pt);
      }
    }
    const weights=points.map(v=>{const t=Math.min(1,distance(v,[x,y])/r);return (1-t)**2*(1+2*t);});
    return {parts,g,l,points,weights};
  }
  const orient=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
  function cross(a,b,c,d){
    for(let n=0;n<2;n++)if(Math.max(a[n],b[n])<Math.min(c[n],d[n])-1e-8||Math.max(c[n],d[n])<Math.min(a[n],b[n])-1e-8)return false;
    return orient(a,b,c)*orient(a,b,d)<=1e-10&&orient(c,d,a)*orient(c,d,b)<=1e-10;
  }
  function inside(r,p){let on=false;for(let i=0;i<r.length;i++){const a=r[i],b=r[(i+1)%r.length];if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])on=!on;}return on;}
  function deform(stroke,dx,dy){
    const {parts,g,l,points,weights}=stroke,original=parts[g][l];
    function candidate(f){
      const ring=points.map((p,i)=>[q(p[0]+dx*weights[i]*f),q(p[1]+dy*weights[i]*f)]);
      for(let i=0;i<ring.length;i++){
        if(!weights[i]&&!weights[(i+1)%ring.length])continue;
        const a=ring[i],b=ring[(i+1)%ring.length];if(distance(a,b)<.003)return null;
        for(let j=0;j<ring.length;j++){
          if(j===i||(j+1)%ring.length===i||(i+1)%ring.length===j)continue;
          if(cross(a,b,ring[j],ring[(j+1)%ring.length]))return null;
        }
        for(const group of parts)for(const other of group)if(other!==original)
          for(let j=0;j<other.length;j++)if(cross(a,b,other[j],other[(j+1)%other.length]))return null;
      }
      for(const group of parts)for(const other of group)if(other!==original&&
        (inside(original,other[0])!==inside(ring,other[0])||inside(other,original[0])!==inside(other,ring[0])))return null;
      const out=parts.slice();out[g]=parts[g].slice();out[g][l]=ring;return out;
    }
    let result=candidate(1);if(result)return result;
    let low=0,high=1;for(let k=0;k<8;k++){const mid=(low+high)/2,next=candidate(mid);if(next){low=mid;result=next;}else high=mid;}
    return result||parts;
  }
  return {begin,deform};
})();
