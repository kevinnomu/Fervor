/* Shared offline image interpretation. File names and SVG titles never enter the classifier. */
window.FervorVision=(()=>{
 const mean=[.48145466,.4578275,.40821073],sd=[.26862954,.26130258,.27577711];
 const pending=new Map(),results=new Map(),requests=new Map();let serial=0,workerPromise;
 const prefix='fervor-vision-v1:';
 function saved(key){try{return JSON.parse(localStorage.getItem(prefix+key))}catch{return null}}
 function remember(r){results.set(r.key,r);try{localStorage.setItem(prefix+r.key,JSON.stringify(r))}catch{}return r}
 function urlList(){
  if(location.protocol!=='file:')return [new URL('/vision/subjects.js',location.href).href];
  return (location.pathname.endsWith('FERVOR_7_0.html')?['Vision/subjects.js']:['FERVOR.app/Contents/Resources/Vision/subjects.js','Vision/subjects.js']).map(s=>new URL(s,location.href).href)
 }
 function loadScript(url){return new Promise((resolve,reject)=>{const e=document.createElement('script');e.src=url;e.onload=()=>{e.remove();resolve()};e.onerror=()=>{e.remove();reject(Error('Image recognition data unavailable'))};document.head.append(e)})}
 function inferWorker(){
  let session,labels,features;
  self.onmessage=async({data:m})=>{try{
   if(m.init){ort.env.wasm.numThreads=1;ort.env.wasm.proxy=false;ort.env.wasm.simd=true;
    const uri=URL.createObjectURL(new Blob([m.wasm],{type:'application/wasm'}));ort.env.wasm.wasmPaths={'ort-wasm-simd.wasm':uri};
    try{session=await ort.InferenceSession.create(m.model,{executionProviders:['wasm'],graphOptimizationLevel:'all'})}finally{URL.revokeObjectURL(uri)}
    labels=m.labels;features=new Float32Array(m.features.buffer,m.features.byteOffset,m.features.byteLength/4);self.postMessage({id:0});return;
   }
   const out=await session.run({pixel_values:new ort.Tensor('float32',m.input,[1,3,224,224])});
   const v=out.image_embeds.data,l=Math.sqrt(v.reduce((a,b)=>a+b*b,0))||1;
   const ranks=labels.map((label,j)=>{let sum=0;for(let i=0;i<512;i++)sum+=v[i]*features[j*512+i];return {label,score:sum/l}}).sort((a,b)=>b.score-a.score).slice(0,4);
   self.postMessage({id:m.id,ranks})
  }catch(e){self.postMessage({id:m.id||0,error:String(e.message||e)})}};
 }
 async function start(){
  let pack;for(const u of urlList()){try{await loadScript(u);pack=window.FervorVisionAssets;break}catch{}}
  if(!pack)throw Error('Open FERVOR with its Vision folder to enable recognition.');
  const decode=v=>Uint8Array.fromBase64?Uint8Array.fromBase64(v):Uint8Array.from(atob(v),c=>c.charCodeAt(0));
  const url=URL.createObjectURL(new Blob([pack.runtime,'\n;(',inferWorker.toString(),')()'],{type:'application/javascript'}));
  const worker=new Worker(url),model=decode(pack.weights),wasm=decode(pack.wasm),features=decode(pack.features);
  const ready=new Promise((resolve,reject)=>requests.set(0,{resolve,reject}));
  worker.onmessage=({data:m})=>{const r=requests.get(m.id);if(!r)return;requests.delete(m.id);m.error?r.reject(Error(m.error)):r.resolve(m.ranks)};
  worker.onerror=e=>{for(const r of requests.values())r.reject(Error(e.message||'Recognition worker stopped'));requests.clear();worker.terminate();workerPromise=null};
  worker.postMessage({init:true,model,wasm,features,labels:pack.labels},[model.buffer,wasm.buffer,features.buffer]);window.FervorVisionAssets=null;
  const timer=setTimeout(()=>{const r=requests.get(0);if(r){requests.delete(0);r.reject(Error('Recognition startup timed out'))}},45000);
  try{await ready;return worker}catch(e){worker.terminate();throw e}finally{clearTimeout(timer);URL.revokeObjectURL(url)}
 }
 function normalized(img){
  const w=img.naturalWidth||img.width,h=img.naturalHeight||img.height,c=document.createElement('canvas');c.width=c.height=224;
  const g=c.getContext('2d',{willReadFrequently:true});g.fillStyle='#fff';g.fillRect(0,0,224,224);g.drawImage(img,0,0,9,9);
  const sample=g.getImageData(0,0,9,9).data,channels=[[],[],[]];
  for(let i=0;i<81;i++)if(i<9||i>=72||i%9===0||i%9===8)channels.forEach((a,k)=>a.push(sample[4*i+k]));
  const bg=channels.map(a=>a.sort((x,y)=>x-y)[a.length>>1]);g.fillStyle='rgb('+bg.join(',')+')';g.fillRect(0,0,224,224);
  const scale=224/Math.max(w,h),iw=Math.max(1,Math.round(w*scale)),ih=Math.max(1,Math.round(h*scale));g.imageSmoothingQuality='high';
  g.drawImage(img,Math.floor((224-iw)/2),Math.floor((224-ih)/2),iw,ih);
  const d=g.getImageData(0,0,224,224).data,p=new Float32Array(224*224*3);let diff=0;
  for(let i=0;i<224*224;i++){for(let k=0;k<3;k++)p[k*224*224+i]=(d[i*4+k]/255-mean[k])/sd[k];if(Math.max(...bg.map((v,k)=>Math.abs(v-d[i*4+k])))>18)diff++}
  return {p,d,blank:diff<18}
 }
 async function keyOf(d){if(crypto.subtle){const bytes=new Uint8Array(await crypto.subtle.digest('SHA-256',d));return Array.from(bytes,x=>x.toString(16).padStart(2,'0')).join('')}
  let v=2166136261;for(const x of d)v=Math.imul(v^x,16777619);return 'pixel-'+(v>>>0).toString(16)}
 async function analyze(img){
  const {p,d,blank}=normalized(img),key=await keyOf(d);const prior=results.get(key)||saved(key);if(prior)return prior;if(pending.has(key))return pending.get(key);
  const task=(async()=>{if(blank)return remember({key,label:'Unknown',ranks:[],reason:'Empty image'});
   let worker;try{worker=await (workerPromise??=start().catch(e=>{workerPromise=null;throw e}))}catch{return {key,label:'Unknown',ranks:[],reason:'Recognition unavailable'}}const id=++serial;
   const ranks=await new Promise((resolve,reject)=>{requests.set(id,{resolve,reject});worker.postMessage({id,input:p},[p.buffer])});
   const [a,b]=ranks,confident=a.score>=.235&&a.score-b.score>=.008&&a.label!=='Background'&&a.label!=='Drawing';
   const equine=a.score>=.255&&[a,b].every(v=>['Horse','Horse and rider'].includes(v.label));
   return remember({key,label:confident?a.label:equine?'Horse':'Unknown',ranks,reason:confident?'Recognized':equine?'Horse recognized · rider uncertain':'Needs review'})
  })();pending.set(key,task);try{return await task}finally{pending.delete(key)}
 }
 function correct(r,label){label=String(label||'').trim().slice(0,80);if(!label)return r;const value=remember({...r,label,reason:'Your correction'});window.dispatchEvent(new CustomEvent('fervor-subject',{detail:value}));return value}
 function get(r){return r&&(results.get(r.key)||saved(r.key)||r)}
 function panel(el,r,apply){if(!el)return;el.replaceChildren();el.hidden=!r;if(!r)return;r=get(r);
  const summary=document.createElement('summary');summary.textContent='Subject · '+(r.label==='Unknown'?'Review image':r.label);el.append(summary);
  if(r.label==='Unknown'){const reason=document.createElement('p');reason.textContent=r.reason==='Recognition unavailable'?'Recognition is unavailable. Enter the subject to choose a starting method.':'Choose a suggestion or enter the subject.';el.append(reason)}
  const input=document.createElement('input');input.setAttribute('aria-label','Correct subject');input.placeholder='Correct subject';input.value=r.label==='Unknown'?'':r.label;
  const options=document.createElement('select');options.setAttribute('aria-label','Subject suggestions');options.add(new Option('Suggestions',''));
  for(const n of new Set([...(r.ranks||[]).map(x=>x.label),'Horse','Horse and rider','Ring','Lettering','Artwork']))options.add(new Option(n,n));
  options.onchange=()=>{if(options.value)input.value=options.value};const go=document.createElement('button');go.type='button';go.textContent=apply?'Apply to artwork':'Save subject';
  go.onclick=async()=>{if(!input.value.trim())return;go.disabled=true;try{const updated=correct(r,input.value);if(apply)await apply(updated);panel(el,updated,apply)}finally{go.disabled=false}};
  el.append(options,input,go);
 }
 function matte(image,label){
  const {data:d,width:w,height:h}=image;
  if(label==='Ring'){const scan=window.FervorPhotoMatte?.(d,w,h);if(scan&&scan.box[2]-scan.box[0]>w*.12)return scan.bits;return null}
  if(['Horse','Horse and rider'].includes(label)){
   let dark=0,light=0,edgeDark=0,edgeLight=0,clear=0;
   for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=4*(y*w+x);if(d[i+3]<40){clear++;continue}
    const lum=.21*d[i]+.72*d[i+1]+.07*d[i+2],border=x===0||y===0||x===w-1||y===h-1;
    if(lum<48){dark++;if(border)edgeDark++}if(lum>210){light++;if(border)edgeLight++}}
   if(clear>w*h*.025)return Uint8Array.from({length:w*h},(_,i)=>+(d[i*4+3]>=48));
   if(dark+light<w*h*.86||Math.min(dark,light)<w*h*.01)return null;
   const darkPaper=edgeDark>edgeLight;
   return Uint8Array.from({length:w*h},(_,i)=>{const k=i*4,l=.21*d[k]+.72*d[k+1]+.07*d[k+2];return +(darkPaper?l>125:l<160)})
  }
  if(!['Lettering','Logo','Crest'].includes(label))return null;
  const bins=new Uint32Array(4096);let paper=0;
  for(let i=0;i<d.length;i+=4){
   if(d[i+3]<48||Math.min(d[i],d[i+1],d[i+2])>210){paper++;continue}
   if(.21*d[i]+.72*d[i+1]+.07*d[i+2]<153)bins[(d[i]>>4)*256+(d[i+1]>>4)*16+(d[i+2]>>4)]++
  }
  if(paper<w*h*.45)return null;let best=0;for(let i=1;i<4096;i++)if(bins[i]>bins[best])best=i;
  if(bins[best]<w*h*.016)return null;
  const rgb=[(best>>8)*16+8,((best>>4)&15)*16+8,(best&15)*16+8],out=new Uint8Array(w*h);
  for(let j=0;j<out.length;j++){const i=j*4;out[j]=d[i+3]>=48&&(d[i]-rgb[0])**2+(d[i+1]-rgb[1])**2+(d[i+2]-rgb[2])**2<64**2}
  return out
 }
 return {analyze,correct,get,panel,normalized,inferWorker,matte}
})();
