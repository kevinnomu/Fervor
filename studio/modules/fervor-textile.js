// Periodic yarn and slub maps in fabric space. Mipmaps integrate the fine yarns at a distance.
window.FervorTextile=(()=>{
  const S=256,tau=Math.PI*2,cache=new Map();
  function map(material,rib=false){
    const key=material+rib;if(cache.has(key))return cache.get(key);
    let seed=11891;
    const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    const coarse=new Float32Array(32*32).map(()=>rand()-.5);
    function noise(x,y,period){
      const u=x*period/S,v=y*period/S,ix=Math.floor(u),iy=Math.floor(v);
      let a=u-ix,b=v-iy;a*=a*(3-2*a);b*=b*(3-2*b);
      const n=(x,y)=>coarse[(y%period)*32+(x%period)];
      return (1-b)*((1-a)*n(ix,iy)+a*n(ix+1,iy))+b*((1-a)*n(ix,iy+1)+a*n(ix+1,iy+1));
    }
    const sample=window.FervorCapYarn && (material==='denim'||material==='twill') ? atob(window.FervorCapYarn) : null;
    const height=new Float32Array(S*S),color=new Uint8Array(S*S*4),normal=new Uint8Array(S*S*4);
    for(let j=0;j<S;j++)for(let i=0;i<S;i++){
      const idx=j*S+i,wide=noise(i,j,4),slub=noise(i,j,16),fuzz=rand()-.5;
      // Each knit column has two sloping legs and a curved head. Changing course
      // offset breaks perfect alignment while preserving a continuous knit structure.
      const wale=i/12.8+.14*slub+.09*wide, course=j/9.846153846+.10*slub;
      const foot=course-Math.floor(course), offset=2*Math.abs(wale-Math.round(wale));
      const legDistance=Math.abs(offset-(.14+.72*foot));
      const legs=Math.exp(-legDistance*legDistance/.065);
      const head=Math.exp(-((foot-.93)**2)/.013-((offset-.80)**2)/.12);
      const knit=legs+.43*head-.49;
      const woven=Math.sin(tau*(i+j)/12.8+.64*slub);
      const twill=material==='twill'||material==='denim',nylon=material==='nylon';
      const observed=sample?(sample.charCodeAt(idx)-128)/85:0;
      let yarn=twill?.55*woven+.41*observed:nylon?
        .38*Math.cos(tau*i/8)*Math.cos(tau*j/8):knit;
      if(material==='canvas'||material==='linen'){
        const linen=material==='linen',cols=linen?32:24,rows=linen?28:24;
        const u=i*cols/S+(linen?.14:.025)*slub,v=j*rows/S+(linen?.18:.04)*wide;
        const over=(Math.floor(u)+Math.floor(v))%2===0;
        const warp=Math.sin(Math.PI*(u-Math.floor(u))),weft=Math.sin(Math.PI*(v-Math.floor(v)));
        yarn=(over?warp*(.42+.58*weft):weft*(.42+.58*warp))-.44+(linen?.24:.07)*slub;
      }
      if(material==='pile'){
        // Tufts gather into clusters. A directional nap bends around each cluster,
        // with smaller flyaway fibres breaking up the edge of the highlight.
        const drift=noise(i,j,8),cluster=noise(i+S*.078125,j,32);
        const comb=Math.cos(tau*(i*31/S+j*17/S+.78*slub+1.4*drift));
        yarn=1.46*cluster+.64*slub+.24*wide+.24*comb+.21*fuzz;
      }
      if(rib)yarn=.8*Math.cos(tau*i/32+.4*slub)+.33*knit;
      const loft=rib?1.02:material==='jersey'?.24:material==='pile'?1.52:nylon?.26:material==='terry'?.76:.66;
      height[idx]=loft*yarn+.19*slub+fuzz*(nylon?.05:.14);
      const level=222+(rib?19:twill?23:nylon?9:20)*yarn+(twill?12:9)*slub+
        (material==='fleece'?4:3)*wide+fuzz*(nylon?3:7),k=idx*4;
      color[k]=color[k+1]=color[k+2]=level;color[k+3]=255;
    }
    for(let j=0;j<S;j++)for(let i=0;i<S;i++){
      const dx=height[j*S+((i+1)&255)]-height[j*S+((i-1)&255)],dy=height[((j+1)&255)*S+i]-height[((j-1)&255)*S+i];
      const k=(j*S+i)*4,n=1/Math.hypot(dx,dy,1);
      normal[k]=127.5*(1-dx*n);normal[k+1]=127.5*(1-dy*n);normal[k+2]=127.5*(1+n);normal[k+3]=255;
    }
    const result={size:S,color,normal};cache.set(key,result);return result;
  }
  return {map};
})();
