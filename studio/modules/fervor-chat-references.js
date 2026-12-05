// Thumbnails travel with projects. Larger reference copies stay in the local image store.
window.FervorChatReferences=(()=>{
 const accepted=/^image\/(?:jpeg|png|webp|gif)$/i;
 const safe=src=>typeof src==='string'&&src.length<=480000&&/^data:image\/(?:jpeg|png|webp);base64,[a-zA-Z0-9+/]+=*$/.test(src);
 let database;
 async function store(method,...args){
  if(!database)database=new Promise((resolve,reject)=>{
   const req=indexedDB.open('fervor-chat-references',1);
   req.onupgradeneeded=()=>req.result.createObjectStore('images');
   req.onerror=()=>reject(req.error);req.onsuccess=()=>resolve(req.result);
  });
  const db=await database;
  return new Promise((resolve,reject)=>{
   const tx=db.transaction('images',method==='get'?'readonly':'readwrite');
   const req=tx.objectStore('images')[method](...args);
   tx.oncomplete=()=>resolve(req.result);tx.onabort=tx.onerror=()=>reject(tx.error);
  });
 }
 async function encode(file){
  if(!accepted.test(file.type))throw Error('Choose a PNG, JPEG, WebP or GIF image.');
  const encode=window.FervorNoteAttachments.encode;
  const thumb=await encode(file,120);
  const image={id:crypto.randomUUID(),name:(file.name||'Pasted image').slice(0,120),thumb:thumb.src};
  let full=await encode(file,960);
  if(!safe(full.src))full=await encode(file,448);
  if(!safe(full.src))full=thumb;
  try{await store('put',full.src,image.id);}catch{image.src=full.src.length<110000?full.src:thumb.src;}
  return image;
 }
 async function source(image){
  if(safe(image.src))return image.src;
  const full=await store('get',image.id).catch(()=>null);
  if(safe(full))return full;
  if(safe(image.thumb))return image.thumb;
  throw Error('This reference is unavailable. Attach it again.');
 }
 async function turns(messages){
  const history=messages.slice(-16).map(({role,text,images})=>({role,text,images:role==='user'?images:undefined}));
  let remaining=3;
  for(const turn of [...history].reverse()){
   const images=(turn.images||[]).slice(0,remaining);delete turn.images;
   if(images.length){turn.images=await Promise.all(images.map(source));remaining-=images.length;}
  }
  return history;
 }
 async function view(source) {
  if (!source) return null;
  let image=source, objectURL;
  try {
   if (source instanceof SVGSVGElement || typeof source==='string') {
    if (source instanceof SVGSVGElement) {
     const copy=source.cloneNode(true), rect=source.getBoundingClientRect();
     copy.setAttribute('width',Math.max(1,rect.width));copy.setAttribute('height',Math.max(1,rect.height));
     objectURL=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(copy)],{type:'image/svg+xml'}));
    }
    image=new Image();image.src=objectURL||source;await image.decode();
   }
   const width=image.naturalWidth||image.width,height=image.naturalHeight||image.height;
   if (!width || !height) return null;
   const canvas=document.createElement('canvas'),scale=Math.min(1,768/Math.max(width,height));
   canvas.width=Math.max(1,Math.round(width*scale));canvas.height=Math.max(1,Math.round(height*scale));
   const ctx=canvas.getContext('2d');ctx.fillStyle='#faf9f6';ctx.fillRect(0,0,canvas.width,canvas.height);
   ctx.drawImage(image,0,0,canvas.width,canvas.height);
   for(const quality of [.74,.48,.26]){
    const url=canvas.toDataURL('image/jpeg',quality);
    if(url.length<=180000 && safe(url))return url;
   }
   return null;
  } finally { if(objectURL) URL.revokeObjectURL(objectURL); }
 }
 return {view,encode,turns,source,remove:image=>store('delete',image.id).catch(()=>{}),safe};
})();
