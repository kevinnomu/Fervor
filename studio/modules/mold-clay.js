/* Screen picking uses the same camera projection as the rendered solid. */
window.MoldClay=(()=>{
  function pick(faces,pt,front,x,y,p,b){
    let nearest=-Infinity,hit=null;
    for(const f of faces){
      const a=pt(f[0]),c=pt(f[1]),d=pt(f[2]);
      if(x<Math.min(a[0],c[0],d[0])||x>Math.max(a[0],c[0],d[0])||y<Math.min(a[1],c[1],d[1])||y>Math.max(a[1],c[1],d[1]))continue;
      const dx=x-a[0],dy=y-a[1],ux=c[0]-a[0],uy=c[1]-a[1],vx=d[0]-a[0],vy=d[1]-a[1],det=ux*vy-uy*vx;
      if(Math.abs(det)<1e-8)continue;
      const u=(dx*vy-dy*vx)/det,v=(ux*dy-uy*dx)/det;if(u<0||v<0||u+v>1)continue;
      const xyz=f[0].map((n,k)=>n+(f[1][k]-n)*u+(f[2][k]-n)*v);
      const depth=front(xyz);if(depth<=nearest)continue;nearest=depth;
      const normal=MoldMesh.normal(f);hit=null;
      if(p.mode==='vessel'){
        if(FervorUtensils.has(p)){
          if(FervorUtensils.handleWeight(p,xyz[2]/p.height)===0)continue;
          const width=FervorUtensils.profileRadius(p,xyz[2]/p.height),u=Math.max(-1,Math.min(1,xyz[0]/Math.max(.15,width)));
          const v=normal[1]<0?u/4:.5-u/4;hit=[(v>.5?v-1:v)*2*Math.PI*Math.max(...p.profile),xyz[2]];continue;
        }
        if(normal[0]*xyz[0]+normal[1]*xyz[1]<=.001)continue;
        const wrap=Math.max(...p.profile)*Math.PI*2,angle=Math.atan2(xyz[0],-xyz[1]);hit=[wrap*angle/(2*Math.PI),xyz[2]];
      }else if(p.axis==='x'?normal[0]>.01:normal[2]>.01){
        hit=p.axis==='x'?[xyz[1]+b.cx,xyz[2]+b.bottom]:[xyz[0]+b.cx,xyz[1]+b.cy];
      }
    }
    return hit;
  }
  function compile(p,b){
    if(!p.clay?.length)return null;
    const wrap=p.mode==='vessel'?2*Math.PI*Math.max(...p.profile):0,axis=wrap?0:b.cx;
    const strokes=p.clay.map(stroke=>{
      const pts=stroke.mirror&&!stroke.band?stroke.points.flatMap(pt=>[pt,[2*axis-pt[0],pt[1],pt[2]]]):stroke.points;
      const rr=stroke.radius,lo=Math.min(...pts.map(v=>v[1]))-rr,hi=Math.max(...pts.map(v=>v[1]))+rr;
      const metric=pts.map(pt=>wrap?Math.max(.06,MoldMesh.radiusAt(p.profile,pt[1]/p.height,p.profileZ)/Math.max(...p.profile)):1);
      return {...stroke,pts,lo,hi,metric};
    });
    const wrapped=(d)=>wrap?d-Math.round(d/wrap)*wrap:d;
    function lift(x,y,limit=strokes.length){
      let z=0;
      for(let index=0;index<limit;index++){const s=strokes[index];
        if(y<s.lo||y>s.hi)continue;
        let weight=0,closest=0;for(let k=0;k<s.pts.length;k++){
          const [u,v,force=1]=s.pts[k],localScale=s.metric[k];
          const dx=s.band?0:wrapped(x-u)*localScale,dy=y-v;const ratio=(dx*dx+dy*dy)/(s.radius*s.radius);
          if(ratio<1){const w=(1-ratio)**2*force;if(w>weight){weight=w;closest=k;}}
        }
        if(s.mode==='smooth'&&weight){const delta=s.targets[closest]-z;z+=weight*Math.sign(delta)*Math.min(Math.abs(delta),s.strength);}
        else if(s.mode!=='smooth')z+=(s.mode==='press'?-1:1)*s.strength*weight;
      }return z;
    }
    // Smooth toward the surrounding clay height sampled before this stroke.
    for(let i=0;i<strokes.length;i++){
      const s=strokes[i];if(s.mode!=='smooth')continue;
      s.targets=s.pts.map(([x,y],j)=>{
        let sum=2*lift(x,y,i);const r=s.radius*.6;
        for(let k=0;k<8;k++){const a=k*Math.PI/4;sum+=lift(x+r*Math.cos(a)/s.metric[j],y+r*Math.sin(a),i);}
        return sum/10;
      });
    }
    function cuts(horizontal,y){
      const result=new Set();
      for(const s of strokes){
        if(horizontal&&(s.band||y<s.lo||y>s.hi))continue;
        for(const pt of s.pts){
          const localScale=horizontal&&wrap?Math.max(.06,MoldMesh.radiusAt(p.profile,pt[1]/p.height,p.profileZ)/Math.max(...p.profile)):1;
          const radius=s.radius/localScale,step=Math.max(.18,radius/5);
          const center=pt[horizontal?0:1];if(horizontal&&Math.abs(pt[1]-y)>s.radius+step)continue;
          // One lattice per radius prevents over-refining long brush paths.
          for(let i=Math.floor((center-radius)/step)-1;i<=Math.ceil((center+radius)/step)+1;i++){
            const raw=i*step;result.add(Math.round((horizontal?wrapped(raw):raw)*1e6)/1e6);
          }
        }
      }return [...result];
    }
    return {lift,xCuts:y=>cuts(true,y),yCuts:cuts(false,0)};
  }
  return {pick,compile};
})();
