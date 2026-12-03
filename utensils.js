// The length axis is Z, shared with Shape Builder's editable profile and layer view.
window.FervorUtensils = (() => {
  // Stations are [fraction of length, half-width in mm], from heel to tip.
  function blank(kind,height,neck,stations,options={}){
    return {kind,height,neck,knots:stations.map(v=>v[0]),profile:stations.map(v=>v[1]),...options};
  }
  const presets={
    'Spoon':blank('bowl',181,.53,[[0,2.7],[.024,7],[.09,7.4],[.24,5.8],[.42,4.4],[.53,3.7],[.605,4.6],[.66,9.2],[.735,16],[.84,19],[.905,17.6],[.95,14],[.983,8],[1,1.1]],{depth:9.6}),
    'Table fork':blank('fork',192,.49,[[0,1.8],[.035,7],[.12,7.4],[.23,5.9],[.39,4.8],[.49,4],[.58,3.5],[.65,7.3],[.71,11.8],[.764,13],[.82,12.8],[.90,12],[.965,11.2],[1,10.2]],{split:.764}),
    'Butter spreader':blank('blade',183,.40,[[0,2],[.035,7.4],[.12,7.8],[.24,6.7],[.34,5.6],[.40,5],[.49,4.5],[.55,7.5],[.64,9.6],[.78,10],[.89,9.8],[.96,8.1],[1,1.2]]),
    'Serving paddle':blank('paddle',212,.40,[[0,2],[.03,9],[.12,9.1],[.23,7.5],[.34,6],[.40,5.5],[.49,6],[.56,11],[.64,23],[.72,30],[.83,32],[.91,30],[.97,22],[1,2]]),
    'Chopstick':blank('stick',230,.48,[[0,3.7],[.015,4],[.12,4],[.24,3.85],[.39,3.55],[.48,3.3],[.64,2.8],[.76,2.35],[.87,1.8],[.95,1.5],[.985,1.15],[1,.85]]),
    'Teaspoon':blank('bowl',138,.55,[[0,2],[.035,6],[.13,5.6],[.3,4.4],[.46,3.1],[.55,2.7],[.615,3.5],[.68,8],[.77,13.4],[.85,14],[.925,12],[.97,8],[1,.9]],{depth:6.4}),
    'Soup ladle':blank('bowl',255,.60,[[0,3],[.03,9],[.13,8.1],[.32,6],[.5,5.3],[.60,5.1],[.665,6.2],[.70,12],[.745,23],[.815,32],[.87,33],[.925,30],[.97,21],[1,2]],{depth:27,rise:17}),
    'Salad fork':blank('fork',165,.46,[[0,2.2],[.035,7.6],[.14,7.2],[.27,5.7],[.40,4.2],[.46,4],[.55,4.3],[.62,8.4],[.69,12.4],[.745,14.3],[.82,14.1],[.91,13.4],[.97,12.7],[1,12.1]],{split:.745,tines:3}),
    'Offset turner':blank('turner',245,.455,[[0,3],[.03,10],[.15,10],[.30,8.6],[.40,6.2],[.455,5.4],[.535,4.7],[.60,6.8],[.655,19],[.72,29],[.82,31.5],[.945,32],[.985,31],[1,28]])
  };
  const has = p => p.mode==='vessel' && Object.hasOwn(presets,p.startingPreset);
  const smooth = x => { x=Math.max(0,Math.min(1,x));return x*x*(3-2*x); };
  function profileRadius(p,t){
    const radius=MoldMesh.radiusAt(p.profile,t,p.profileZ);
    if(p.startingPreset==='Chopstick')return radius;
    // Round the nose and heel while passing through every editable width station.
    const k=p.profileZ||p.profile.map((_,i)=>i/(p.profile.length-1));
    const tip=!['fork','turner'].includes(presets[p.startingPreset].kind)&&t>k.at(-2),heel=t<k[1];
    if(!tip&&!heel)return radius;
    const u=tip?(t-k.at(-2))/(1-k.at(-2)):(k[1]-t)/k[1];
    const end=tip?p.profile.at(-1):p.profile[0],shoulder=tip?p.profile.at(-2):p.profile[1];
    const oval=end+(shoulder-end)*Math.sqrt(Math.max(0,1-u*u));
    return radius+(oval-radius)*smooth(u);
  }
  // The transition follows editable profile stations, so resizing or moving the
  // shoulder moves the protected working end with it.
  const necks={'Spoon':3,'Table fork':4,'Butter spreader':3,'Serving paddle':3,'Chopstick':4};
  function handleWeight(p,t){
    if(p.utensilHandleOnly!==true)return 1;
    const spec=presets[p.startingPreset],k=MoldMesh.profileKnots(p.profile,p.profileZ);
    const i=p.profile.length===9?necks[p.startingPreset]:spec.knots.indexOf(spec.neck);
    return 1-smooth((t-k[i])/Math.max(.0001,k[i+1]-k[i]));
  }
  function build(p,limit){
    const name=p.startingPreset, end=Math.min(limit,p.height);
    if(end<=0)return [];
    const spec=presets[name],fork=spec.kind==='fork',knots=MoldMesh.profileKnots(p.profile,p.profileZ);
    const station=t=>p.profile.length===spec.knots.length?knots[spec.knots.indexOf(t)]:t;
    const split=fork?station(spec.split):1;
    const wrap=2*Math.PI*Math.max(...p.profile);
    const field=p.clay?.length||p.marks?.length||p.bands?.length?MoldEmboss.field(p):null;
    const texture=MoldForms.active(p);
    const detailed=texture||field;
    const zLevels=MoldMesh.vesselLevels(p,detailed?192:112,end);
    if(name!=='Chopstick')for(const fraction of [.001,.003,.006,.994,.997,.999]){const z=fraction*p.height;if(z<end)zLevels.push(z);}
    if(fork && split*p.height<end)zLevels.push(split*p.height);
    const levels=[...new Set(zLevels.map(z=>Math.round(z*1e7)/1e7))].sort((a,b)=>a-b);
    const subdivisions=detailed?2:1,cols=32*subdivisions;
    const spans=(spec.tines===3?[[0,8],[12,20],[24,32]]:[[0,6],[9,15],[17,23],[26,32]]).map(pair=>pair.map(j=>j*subdivisions));
    const isGap=j=>fork&&!spans.some(([a,b])=>j>=a&&j<b);
    const amount=p.utensilDepth??1;
    function section(z){
      const t=z/p.height,r=Math.max(.15,profileRadius(p,t));
      const head=smooth((t-.51)/.19),tail=smooth(t/.055),weight=handleWeight(p,t);
      return Array.from({length:cols+1},(_,j)=>{
        let u=j/cols*2-1,x=r*u;
        let belly=0, half=(1.25+1.30*tail)*(1-.48*head)*(.29+.71*Math.sqrt(Math.max(0,1-u*u)));
        if(spec.kind==='bowl'){
          const throat=station(spec.knots[spec.knots.indexOf(spec.neck)+1]);
          const bowl=Math.sin(Math.PI*Math.max(0,Math.min(1,(t-throat)/(1-throat))))**1.65;
          belly=((spec.rise||4.8)*head-spec.depth*bowl*(1-u*u)+2.0*(1-head)*Math.sin(Math.PI*t/.62))*amount;
        }else if(fork){
          belly=(5*head-7*Math.exp(-(((t-.78)/.135)**2)))*amount;
          const span=spans.find(([a,b])=>j>=a&&j<=b);
          if(span&&t>split){
            const center=(span[0]+span[1])/cols-1;
            x=r*(center+(u-center)*(1-.82*smooth((t-.83)/.17)));
            const along=(2*j-span[0]-span[1])/(span[1]-span[0]);
            const crown=.38+.62*Math.sqrt(Math.max(0,1-along*along));
            half*=(1-.68*smooth((t-.83)/.17))*(1-(1-crown)*smooth((t-split)/.04));
            belly+=1.8*smooth((t-.89)/.11)*amount;
          }
        }else if(spec.kind==='turner'){
          const offset=smooth((t-.46)/.19);
          belly=(10*offset+2.8*head*(1-u*u))*amount;
          half*=1-.67*head-.17*smooth((t-.90)/.10);
        }else if(name==='Butter spreader'){
          x+=r*.38*head; 
          const bevel=smooth((u+.18)/1.18);
          half*=1-head*(.21+.65*bevel);
          belly=(1.9*Math.sin(t*Math.PI)+head*.85*bevel)*amount;
        }else if(name==='Serving paddle'){
          belly=(3.7*head-4*head*(1-u*u)*Math.sin(Math.PI*smooth((t-.52)/.48)))*amount;
          half*=1.2-.52*smooth((t-.77)/.23);
          half*=1-.22*head*u*u;
        }else{
          // A softly squared grip blends into a round eating tip.
          const power=2+1.6*(1-smooth((t-.32)/.42));
          half=r*(.055+.945*(Math.max(0,1-Math.abs(u)**power))**(1/power))*amount;
        }
        const point=side=>{
          const uv=(side<0?u/4:.5-u/4)*wrap;
          const bump=(field?field.lift(uv>wrap/2?uv-wrap:uv,z):0)+(texture?MoldForms.reliefAt(p,uv,z,wrap):0);
          return [x,belly+side*Math.max(.12,half+weight*bump),z];
        };
        return [point(-1),point(1)];
      });
    }
    const rings=levels.map(section),faces=[];
    const quad=(a,b,c,d)=>faces.push([a,b,c],[a,c,d]);
    for(let i=0;i+1<levels.length;i++){
      const prongs=fork&&levels[i]/p.height>=split-1e-8;
      const startProngs=prongs&&(i===0||levels[i-1]/p.height<split-1e-8);
      for(let j=0;j<cols;j++){
        const [a,A]=rings[i][j],[b,B]=rings[i][j+1];
        if(prongs&&isGap(j)){
          if(startProngs)quad(a,b,B,A);
          continue;
        }
        const [d,D]=rings[i+1][j],[c,C]=rings[i+1][j+1];
        quad(a,b,c,d);quad(A,D,C,B);
        if(j===0||prongs&&isGap(j-1))quad(a,d,D,A);
        if(j===cols-1||prongs&&isGap(j+1))quad(b,B,C,c);
        if(i===0)quad(a,A,B,b);
        if(i===levels.length-2)quad(d,c,C,D);
      }
    }
    return faces;
  }
  return {presets,has,build,profileRadius,handleWeight};
})();
