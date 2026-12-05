/* Local reference fitting. A photo supplies a silhouette, never hidden seams or true depth. */
(()=>{'use strict';
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),copy=o=>JSON.parse(JSON.stringify(o));
const families={tshirt:'Short-sleeve T-shirt',longtee:'Long-sleeve T-shirt',hoodie:'Hoodie',sweatshirt:'Sweatshirt'};
function maskPixels(rgba,w,h,tolerance=26){
 const N=w*h,edge=[];for(let y=0;y<h;y+=Math.max(1,Math.floor(h/20)))for(const x of [0,w-1])edge.push((y*w+x)*4);for(let x=0;x<w;x+=Math.max(1,Math.floor(w/20)))for(const y of [0,h-1])edge.push((y*w+x)*4);
 const median=a=>a.sort((a,b)=>a-b)[Math.floor(a.length/2)],bg=[0,1,2].map(c=>median(edge.map(i=>rgba[i+c]))),transparent=edge.filter(i=>rgba[i+3]<32).length>edge.length*.4;
 const outside=new Uint8Array(N),queue=new Int32Array(N);let start=0,end=0;
 const pass=i=>rgba[i*4+3]<32||(!transparent&&Math.hypot(...bg.map((v,c)=>rgba[i*4+c]-v))<tolerance);
 const add=i=>{if(!outside[i]&&pass(i)){outside[i]=1;queue[end++]=i;}};
 for(let x=0;x<w;x++){add(x);add((h-1)*w+x);}for(let y=0;y<h;y++){add(y*w);add(y*w+w-1);}
 while(start<end){const i=queue[start++],x=i%w;if(x)add(i-1);if(x<w-1)add(i+1);if(i>=w)add(i-w);if(i<N-w)add(i+w);}
 // The largest connected foreground excludes isolated labels, tags and background noise.
 const seen=new Uint8Array(N),mask=new Uint8Array(N);let best=[];
 for(let i=0;i<N;i++){if(outside[i]||seen[i]||rgba[i*4+3]<32)continue;const part=[];start=0;end=0;queue[end++]=i;seen[i]=1;
  while(start<end){const k=queue[start++];part.push(k);const x=k%w;for(const n of [x?k-1:-1,x<w-1?k+1:-1,k>=w?k-w:-1,k<N-w?k+w:-1])if(n>=0&&!outside[n]&&!seen[n]&&rgba[n*4+3]>=32){seen[n]=1;queue[end++]=n;}}
  if(part.length>best.length)best=part;
 }
 if(best.length<N*.012||best.length>N*.96)throw Error('The clothing outline could not be isolated. Use a front-facing blank on a plain contrasting or transparent background.');
 let x0=w,y0=h,x1=0,y1=0;for(const i of best){mask[i]=1;const x=i%w,y=Math.floor(i/w);x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);}
 const widths=[];for(let j=0;j<17;j++){const y=Math.round(y0+(y1-y0)*(.30+j*.65/16));let l=w,r=0;for(let x=x0;x<=x1;x++)if(mask[y*w+x]){l=Math.min(l,x);r=Math.max(r,x);}widths.push(r>=l?r-l+1:0);}
 const body=median(widths.slice(7).filter(Boolean));if(!body||x1-x0<10||y1-y0<15)throw Error('The clothing reference is too small to fit.');
 const profile=widths.map(n=>clamp(n/body,.65,1.35)),colours=[[],[],[]];for(let k=0;k<best.length;k+=Math.max(1,Math.floor(best.length/3000))){const i=best[k]*4;for(let c=0;c<3;c++)colours[c].push(rgba[i+c]);}
 const color='#'+colours.map(a=>median(a).toString(16).padStart(2,'0')).join('');
 return {mask,bounds:{x:x0,y:y0,width:x1-x0+1,height:y1-y0+1},profile,color,bodyPixels:body,coverage:best.length/N};
}
function sanitize(raw){
 if(!raw||raw.version!==1)return null;const finite=(key,def,a,b)=>clamp(Number.isFinite(+raw[key])?+raw[key]:def,a,b);
 return {version:1,id:String(raw.id||'custom').slice(0,80),revision:Math.max(1,Math.floor(finite('revision',1,1,1e9))),name:String(raw.name||'Custom clothing blank').slice(0,100),baseKind:Object.hasOwn(families,raw.baseKind)?raw.baseKind:'tshirt',width:finite('width',550,250,1000),length:finite('length',685,300,1200),sleeve:finite('sleeve',200,60,850),depth:finite('depth',240,100,500),fit:finite('fit',.65,0,1),color:/^#[0-9a-f]{6}$/i.test(raw.color)?raw.color:'#d8d5ce',profile:Array.from({length:17},(_,i)=>clamp(Number(raw.profile?.[i])||1,.65,1.35)),references:(Array.isArray(raw.references)?raw.references:[]).slice(0,2).filter(r=>r&&/^data:image\/(?:png|jpeg|webp);base64,[a-zA-Z0-9+/]+=*$/.test(r.src||'')&&r.src.length<=480000).map(r=>({name:String(r.name||'Reference').slice(0,120),src:r.src})),backEstimated:raw.backEstimated!==false,dimensionsConfirmed:raw.dimensionsConfirmed===true};
}
function fitMesh(mesh,raw){
 const c=sanitize(raw);if(!c)return mesh;const v=new Float32Array(mesh.vertices),sx=c.width/mesh.width,sy=c.length/mesh.height,sz=c.depth/(240*(mesh.width/550)),shoulder=594*(mesh.height/685),top=685*(mesh.height/685),baseSleeve=c.baseKind==='tshirt'?200:560,sleeve=c.sleeve/baseSleeve;
 // A single continuous spatial field keeps shared armhole/body seam positions identical.
 for(let i=0;i<v.length;i+=11){const x=v[i],y=v[i+1],z=v[i+2],zone=v[i+10],t=clamp((top-y)/Math.max(1,mesh.height),0,1)*16,j=Math.min(15,Math.floor(t)),f=t-j,p=c.profile[j]*(1-f)+c.profile[j+1]*f,shape=1+(p-1)*c.fit,side=Math.sign(x)||1;
  const u=clamp((Math.abs(x)-280*(mesh.width/550))/(100*(mesh.width/550)),0,1),blend=u*u*(3-2*u),root=side*235*(mesh.width/550),bodyY=top-(top-y)*sy;
  v[i]=x*sx*shape+(x-root)*sx*(sleeve-1)*blend;v[i+1]=bodyY+(shoulder+(y-shoulder)*sleeve-bodyY)*blend;v[i+2]=z*sz;
  v[i+6]*=sx*([8,9].includes(zone)?1:shape);v[i+7]*=[8,9].includes(zone)?sleeve:sy;v[i+8]*=sx;v[i+9]*=sy;
 }
 // Geometry normals follow the fitted surface rather than the original template.
 const normals=new Float32Array(v.length/11*3);for(let i=0;i<mesh.indices.length;i+=3){const a=mesh.indices[i],b=mesh.indices[i+1],c=mesh.indices[i+2],A=a*11,B=b*11,C=c*11,ux=v[B]-v[A],uy=v[B+1]-v[A+1],uz=v[B+2]-v[A+2],vx=v[C]-v[A],vy=v[C+1]-v[A+1],vz=v[C+2]-v[A+2],n=[uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx];for(const p of [a,b,c])for(let k=0;k<3;k++)normals[p*3+k]+=n[k];}
 for(let i=0;i<v.length/11;i++){const l=Math.hypot(normals[i*3],normals[i*3+1],normals[i*3+2]);if(l>1e-8)for(let k=0;k<3;k++)v[i*11+3+k]=normals[i*3+k]/l;}
 const periods=Object.fromEntries(Object.entries(mesh.periods).map(([k,n])=>[k,n*sx]));return {...mesh,vertices:v,visibility:null,width:c.width,height:c.length,span:mesh.span*Math.max(sx,sleeve),vertical:mesh.vertical*Math.max(sy,sleeve),center:[0,top-c.length/2,0],circumference:mesh.circumference*sx,periods,custom:true};
}
const core={maskPixels,sanitize,fitMesh,families};if(typeof module!=='undefined'&&module.exports)module.exports=core;
if(typeof window==='undefined')return;
const shapes=window.FervorGarmentShapes,make=shapes.make;shapes.materials.custom='jersey';shapes.make=(kind,size,custom)=>kind==='custom'?fitMesh(make(sanitize(custom)?.baseKind||'tshirt',size),custom):make(kind,size);
const current=()=>window.FervorWorkspace?.garmentSettings()?.appearance?.customGarment;
const notify=s=>window.FervorWorkspace?.notify(s);
function apply(raw){const c=sanitize(raw);if(!c)throw Error('This clothing blank is invalid.');window.FervorWorkspace.setCustomGarment(c);ensureControls();window.FervorPrint?.draw();window.FervorHub?.api('setting',{key:'customBlank:'+c.id,value:c}).catch(()=>{});return c;}
function ensureControls(){
 const select=document.getElementById('garment-kind');if(select&&!select.querySelector('[value=custom]')){const o=document.createElement('option');o.value='custom';o.textContent='Custom blank · from image';select.append(o);if(current()&&window.FervorWorkspace.garmentSettings()?.appearance?.kind==='custom')select.value='custom';}
 const fields=document.getElementById('garment-fields');if(fields&&!fields.querySelector('[data-custom-blank-edit]')){const b=document.createElement('button');b.type='button';b.dataset.customBlankEdit='';b.textContent='Custom 3D blanks…';b.onclick=edit;fields.prepend(b);}
}
async function fromReferences(references,text='',valid=()=>true){
 if(references?.length>2)throw Error('Use one front image and an optional back image for a blank. Remove the third attachment.');
 if(!references?.length)throw Error('Attach a front image of the blank. Add a back image as the second attachment if available.');
 const sources=await Promise.all(references.slice(0,2).map(async r=>({name:r.name,src:await window.FervorChatReferences.source(r)})));
 const im=new Image();im.src=sources[0].src;await im.decode();const scale=Math.min(1,512/Math.max(im.naturalWidth,im.naturalHeight)),canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(im.naturalWidth*scale));canvas.height=Math.max(1,Math.round(im.naturalHeight*scale));const ctx=canvas.getContext('2d');ctx.drawImage(im,0,0,canvas.width,canvas.height);const m=maskPixels(ctx.getImageData(0,0,canvas.width,canvas.height).data,canvas.width,canvas.height);
 const hint=(text+' '+sources[0].name).toLowerCase(),baseKind=/hood/.test(hint)?'hoodie':/sweatshirt|crewneck/.test(hint)?'sweatshirt':/long[ -]?sleeve/.test(hint)?'longtee':'tshirt';
 const measure=key=>{const match=text.match(new RegExp('(?:'+key+')\\s*(?:is|of|:|=)?\\s*(\\d+(?:\\.\\d+)?)\\s*(mm|cm|inches|inch|in)\\b','i'));return match?Number(match[1])*(match[2].toLowerCase()==='cm'?10:/^in/i.test(match[2])?25.4:1):null;};
 const width=measure('chest width|width'),length=measure('body length|length'),sleeve=measure('sleeve length|sleeve'),depth=measure('depth');
 const c=sanitize({version:1,id:crypto.randomUUID(),revision:1,name:sources[0].name.replace(/\.[^.]+$/,'')||'Custom blank',baseKind,width:width||550,length:length||685,sleeve:sleeve||(baseKind==='tshirt'?200:560),depth:depth||240,fit:.65,color:m.color,profile:m.profile,references:sources,backEstimated:sources.length<2,dimensionsConfirmed:!!(width&&length)});
 if(!valid())return 'The document changed before the clothing image was ready; no blank was applied.';
 apply(c);document.querySelector('#stitch-lab [data-view=garment]')?.click();
 return 'Created “'+c.name+'” as an editable 3D '+families[c.baseKind].toLowerCase()+'. '+(c.dimensionsConfirmed?'Using the supplied width and length.':'Dimensions start at size M; enter the blank’s measured width and length in Custom 3D blanks.')+' Silhouette and colour come from the front image. Depth, hidden seams and '+(c.backEstimated?'the back are estimated.':'back construction remain estimates; the second image is retained for comparison.')+' Existing artwork and placement are retained.';
}
let dialog;
function edit(){
 ensureControls();if(!dialog){dialog=document.createElement('dialog');dialog.id='fv8-custom-blank';dialog.className='fv8-custom-blank';document.body.append(dialog);}
 const original=current(),c=sanitize(original),id=window.FervorWorkspace.currentFileId();dialog.replaceChildren();
 const h=document.createElement('h2');h.textContent='Custom 3D clothing blank';dialog.append(h);const intro=document.createElement('p');intro.textContent=c?'Fit the reference to an editable garment construction. Photo dimensions, depth and hidden construction need measurements.':'In textile chat, choose Clothing blank, attach a front image and press Send. A plain contrasting or transparent background works best.';dialog.append(intro);
 const form=document.createElement('form');dialog.append(form);
 if(c){const refs=document.createElement('div');refs.className='fv8-blank-references';for(const [i,r]of c.references.entries()){const fig=document.createElement('figure'),im=document.createElement('img'),cap=document.createElement('figcaption');im.src=r.src;im.alt=(i?'Back reference':'Front reference')+' · '+r.name;cap.textContent=(i?'Back reference':'Front reference')+' · '+r.name;fig.append(im,cap);refs.append(fig);}form.append(refs);
  const label=(text,control)=>{const l=document.createElement('label');l.append(document.createTextNode(text),control);form.append(l);return control;};
  const name=document.createElement('input');name.name='name';name.value=c.name;name.maxLength=100;label('Blank name',name);
  const family=document.createElement('select');family.name='baseKind';for(const [value,text]of Object.entries(families)){const o=document.createElement('option');o.value=value;o.textContent=text;family.append(o);}family.value=c.baseKind;label('Base construction',family);
  for(const [key,text,min,max,step]of [['width','Chest width, mm',250,1000,1],['length','Body length, mm',300,1200,1],['sleeve','Sleeve length from armhole, mm',60,850,1],['depth','Torso depth, mm',100,500,1],['fit','Photo silhouette influence',0,1,.05]]){const n=document.createElement('input');Object.assign(n,{name:key,type:'number',min,max,step,value:c[key]});n.required=true;label(text,n);}
  const color=document.createElement('input');color.type='color';color.name='color';color.value=c.color;label('Cloth colour',color);
  const verified=document.createElement('input');verified.type='checkbox';verified.name='confirmed';verified.checked=c.dimensionsConfirmed;label('I entered measured chest width and body length',verified);
  const state=document.createElement('p');state.textContent=(c.backEstimated?'Back is inferred from the front. ':'Front and back references are retained. ')+'This is a fitted 3D preview; seam topology and cloth behaviour are estimates.';form.append(state);
  const save=document.createElement('button');save.type='submit';save.textContent='Apply to 3D blank';form.append(save);
  const exportButton=document.createElement('button');exportButton.type='button';exportButton.textContent='Download editable blank';exportButton.onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(c,null,2)],{type:'application/json'}));a.download='FERVOR_Custom_Blank.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);};form.append(exportButton);
  form.onsubmit=e=>{e.preventDefault();if(id!==window.FervorWorkspace.currentFileId()){notify('Open the blank editor again for the current project.');dialog.close();return;}const values=Object.fromEntries(new FormData(form));apply({...c,...values,dimensionsConfirmed:verified.checked,revision:c.revision+1});dialog.close();};
 }
 const importButton=document.createElement('button');importButton.type='button';importButton.textContent='Import editable blank';importButton.onclick=()=>{const p=document.createElement('input');p.type='file';p.accept='.json';p.onchange=async()=>{try{if(p.files[0].size>2000000)throw Error('Blank file exceeds 2 MB.');const value=sanitize(JSON.parse(await p.files[0].text()));if(!value)throw Error('Choose an exported FERVOR blank.');if(id!==window.FervorWorkspace.currentFileId())throw Error('The project changed. Open its blank editor again.');apply(value);dialog.close();}catch(e){notify(e.message);}};p.click();};dialog.append(importButton);
 const saved=document.createElement('select');saved.setAttribute('aria-label','Saved custom blanks');saved.innerHTML='<option value="">Choose a saved custom blank…</option>';dialog.append(saved);window.FervorHub?.api('overview').then(data=>{for(const [key,value]of Object.entries(data.settings))if(key.startsWith('customBlank:')){const s=sanitize(value);if(s){const o=document.createElement('option');o.value=key;o.textContent=s.name;saved.append(o);}}saved.onchange=()=>{if(saved.value&&id===window.FervorWorkspace.currentFileId()){apply(data.settings[saved.value]);dialog.close();}};}).catch(()=>{});
 const close=document.createElement('button');close.type='button';close.textContent='Close';close.onclick=()=>dialog.close();dialog.append(close);dialog.showModal();
}
window.FervorCustomGarment={...core,fromReferences,apply,edit,ensureControls};ensureControls();
})();
