  // Wrap the foot of the sweep onto the ledge at each point's height and angle.
  const skin=(z,angle)=>MoldMesh.crossRadius(p,rad(p,z),angle);
  const distances=centers.map(()=>0);
  for(let step=1;step<=n/2;step++){
   for(const [i,previous] of [[step,step-1],[n-step,n-step+1]]){
    distances[i]=distances[previous]+Math.hypot(...vsub(centers[i],centers[previous]));
   }
  }
  function fitRoot(point,c,i){
   const distance=distances[i],length=Math.min(radius*2.6,reach*.62);
   if(distance>=length)return point;
   const u=distance/length,weight=1-u*u*(3-2*u);
   const fillet=Math.max(0,(distance-embed)/(length-embed));
   const spread=1+.48*(1-Math.sqrt(fillet*(2-fillet)));
   const end=centers[i<n/2?0:n],angle=Math.atan2(end[1],end[0]);
   const side=(-(point[0]-c[0])*Math.sin(angle)+(point[1]-c[1])*Math.cos(angle))*spread;
   const z=clamp(c[2]+(point[2]-c[2])*spread,.04,p.height-.04);
   const theta=Math.atan2(c[1],c[0])+side/Math.max(radius,skin(z,angle));
   const r=skin(z,theta)-embed+distance;
   return [r*Math.cos(theta),r*Math.sin(theta),z].map((v,j)=>point[j]+weight*(v-point[j]));
  }
  // Subdivide the buried cap so its triangles also follow a sharply curved ledge.
  function capRoot(i,faces,outer){
   const c=centers[i],angle=Math.atan2(c[1],c[0]);
   let prior=null;
   for(let step=1;step<=6;step++){
    const f=step/6;
    const ring=step===6?outer:outer.map(pt=>{
     const a=Math.atan2(pt[1],pt[0]),delta=Math.atan2(Math.sin(a-angle),Math.cos(a-angle));
     const theta=angle+f*delta,z=c[2]+f*(pt[2]-c[2]),r=skin(z,theta)-embed;
     return [r*Math.cos(theta),r*Math.sin(theta),z];
    });
    const add=(a,b,d)=>faces.push(i===0?[a,d,b]:[a,b,d]);
    for(let j=0;j<k;j++){
     const l=(j+1)%k;
     if(!prior)add(c,ring[j],ring[l]);
     else{add(prior[j],ring[j],ring[l]);add(prior[j],ring[l],prior[l]);}
    }
    prior=ring;
   }
  }
