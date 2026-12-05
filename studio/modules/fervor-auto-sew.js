/* Estimate row turnarounds and disconnected spans in physical units before digitizing. */
window.FervorAutoSew=(()=>{
 const fabrics={'structured-cap':{spacing:.27,pull:.22},woven:{spacing:.28,pull:.17},knit:{spacing:.29,pull:.24},fleece:{spacing:.27,pull:.25}};
 function settings(subject,fabric){const f=fabrics[fabric]||fabrics.woven;const lettering=['Lettering','Logo','Crest'].includes(subject);
  return {...f,spacing:lettering?Math.min(.27,f.spacing):f.spacing,length:lettering?3.1:3.6,satinStep:lettering?.34:.36}
 }
 function angle(rings,preferred){
  const costs=[];for(let degrees=0;degrees<180;degrees+=15){
   const a=degrees*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
   let low=Infinity,high=-Infinity;const edges=[];
   for(const ring of rings){for(let i=1;i<ring.length;i++){const p=ring[i-1],q=ring[i],u=p.x*c+p.y*s,v=-p.x*s+p.y*c,x=q.x*c+q.y*s,y=-q.x*s+q.y*c;
    low=Math.min(low,v,y);high=Math.max(high,v,y);if(Math.abs(y-v)>1e-7)edges.push([u,v,x,y])}}
   if(!edges.length)continue;
   const steps=Math.max(2,Math.min(54,Math.ceil((high-low)/.9))),pitch=(high-low)/steps;
   let branches=0,small=0;for(let k=0;k<steps;k++){const y=low+(k+.5)*pitch,spans=[];
    for(const [x0,y0,x1,y1] of edges)if((y0>y)!==(y1>y))spans.push(x0+(y-y0)*(x1-x0)/(y1-y0));
    spans.sort((a,b)=>a-b);branches+=Math.max(0,spans.length/2-1);
    for(let i=1;i<spans.length;i+=2)if(spans[i]-spans[i-1]<1.1)small++;
   }
   const pref=(Number(preferred)||0)*Math.PI/180;
   costs.push([degrees,(high-low)*(1+1.4*branches/steps+.20*small/steps)*(1+.035*Math.abs(Math.sin(a-pref)))])
  }
  costs.sort((a,b)=>a[1]-b[1]);return costs[0]?.[0]??preferred??0
 }
 return {settings,angle}
})();
