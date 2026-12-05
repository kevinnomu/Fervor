// A route preview is independent of the making assignment and the saved design.
window.MoldRoutePreview=(canvas,faces)=>{
 const bounds=FervorDesignSpecs.geometry(faces),extent=Math.max(...bounds.size);
 let renderer;
 try{
  renderer=FervorBuilderSurface.create(canvas);
  const data=new Float32Array(faces.length*18);let i=0;
  for(const triangle of faces){const normal=MoldMesh.normal(triangle);for(const vertex of triangle){
   data.set([vertex[0]-bounds.mid[0],vertex[1]-bounds.mid[1],vertex[2]-bounds.mid[2],...normal],i);i+=6;
  }}
  renderer.setMesh(data);
 }catch{canvas.hidden=true;return {show(){},close(){}};}
 const swatches={gold:['#cba44d',1],silver:['#c7c8c9',1],copper:['#b76f48',1],brass:['#a78446',1],bronze:['#a87947',1],titanium:['#969aa3',1],steel:['#a6a9ae',1],aluminum:['#b7bdc0',1],aluminium:['#b7bdc0',1],porcelain:['#f2e9dd',0],resin:['#929692',0],clay:['#ad7255',0]};
 function show(r){
  const match=name=>Object.keys(swatches).find(k=>String(name||'').toLowerCase().includes(k));
  const key=match(r.coatingName)||match(r.substrate),profile=MoldMaterialGuide.profiles[r.substrate];
  const [hex,metalness]=swatches[key]||[profile?.color||'#aaa69e',0];
  const finish=String(r.finishName||'').toLowerCase(),roughness=/polish|mirror|gloss/.test(finish)?.14:/satin|brush/.test(finish)?.44:.76;
  const w=canvas.clientWidth||400,h=canvas.clientHeight||150;
  renderer.draw({w,h,dpr:Math.min(devicePixelRatio,2),s:h*.80/extent,cx:w/2,cy:h/2,ca:.9,sa:.435,ce:.96,se:.28,pigment:[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255),finish:{metalness,roughness},key:[.5,-.6,.8],brightness:1,extent,height:extent});
 }
 return {show,close:()=>renderer.dispose()};
};
