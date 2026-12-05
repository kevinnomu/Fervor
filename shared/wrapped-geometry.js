window.MoldWrapped=function(p,limit){
  const top=Math.min(limit,p.height);if(top<=0)return [];
  const field=MoldEmboss.field(p),wrap=field.wrap,tau=2*Math.PI,texture=MoldForms.active(p),faces=[];
  const outer=z=>MoldMesh.outerRadius(p,z);
  const q=n=>Math.round(n*1e6)/1e6;
  const {n,sections}=MoldMesh.vesselResolution(p,texture);
  const regular=Array.from({length:n},(_,i)=>q(wrap*(i/n-.5)));
  const baseLevels=MoldMesh.vesselLevels(p,sections,top).map(q).filter(z=>z<top-1e-6);
  const levels=[...new Set([0,...baseLevels,...field.yCuts.filter(z=>z>0&&z<top-1e-6),top])].sort((a,b)=>a-b);
  function ring(z,inner){
    const r=inner?MoldMesh.radiusAt(p.profile,z/p.height,p.profileZ)-p.wall:outer(z);if(r<1e-8)return {uv:[0],pts:[[0,0,z]],pole:true};
    const uv=(inner?regular:[...new Set([...regular,...field.xCuts(z).filter(u=>u>regular[0]+1e-6&&u<wrap/2-1e-6)])].sort((a,b)=>a-b));
    return {uv,pts:uv.map(u=>{
      const a=tau*u/wrap-Math.PI/2;
      const taper=Math.min(1,z,(p.height-z));
      const bump=inner?0:(field.lift(u,z)+(texture?MoldForms.reliefAt(p,(u+wrap*.75)%wrap,z,wrap):0))*taper;
      const radius=Math.max(r+bump,inner?r:(p.hollow!==false?r-p.wall+Math.min(.3,p.wall/2):.05));
      const base=MoldMesh.crossRadius(p,inner?r+p.wall:r,a,inner);const actual=Math.max(.04,base+(radius-r));return [actual*Math.cos(a),actual*Math.sin(a),z];
    })};
  }
  function bridge(a,b){
    const m=a.pts.length,n=b.pts.length;
    if(a.pole||b.pole){
      if(a.pole&&b.pole)return;
      for(let i=0;i<(a.pole?n:m);i++)faces.push(a.pole?[a.pts[0],b.pts[(i+1)%n],b.pts[i]]:[a.pts[i],a.pts[(i+1)%m],b.pts[0]]);
      return;
    }
    let i=0,j=0;while(i<m||j<n){
      const lo=a.pts[i%m],hi=b.pts[j%n];
      const v=i>=m?Infinity:i===m-1?wrap/2:a.uv[i+1],w=j>=n?Infinity:j===n-1?wrap/2:b.uv[j+1];
      if(v<=w){faces.push([lo,a.pts[(i+1)%m],hi]);i++;}
      else{faces.push([lo,b.pts[(j+1)%n],hi]);j++;}
    }
  }
  function cap(r,z,up){
    if(r.pole)return;
    for(let i=0;i<r.pts.length;i++){const a=r.pts[i],b=r.pts[(i+1)%r.pts.length];faces.push(up?[[0,0,z],a,b]:[[0,0,z],b,a]);}
  }
  let prior=ring(0,false);cap(prior,0,false);
  for(const z of levels.slice(1)){const next=ring(z,false);bridge(prior,next);prior=next;}
  if(p.hollow!==false&&top>p.base+1e-6){
    for(const z of [top,...baseLevels.filter(z=>z>p.base+1e-6).reverse(),p.base]){
      const next=ring(z,true);bridge(prior,next);prior=next;
    }
    cap(prior,p.base,true);
  }else cap(prior,top,true);
  return faces;
};
