
(()=>{
'use strict';const $=id=>document.getElementById(id);
// Photo review is opt-in and does not change embroidery geometry.
let photoData=null,photoName='';const photo=$('fv23-photo'),thumb=$('fv23-photo-thumb'),holder=$('fv23-photo-preview'),log=$('fv23-chat-log');
const message=$('fv23-message'),send=$('fv23-send');
function append(text,who){const p=document.createElement('div');p.className='fv23-msg '+who;p.textContent=text;log.append(p);log.scrollTop=log.scrollHeight;}
async function processPhoto(file){if(!file){photoData=null;holder.hidden=true;return;}
 if(file.size>14*1024*1024)throw Error('Photo exceeds 14 MB. Choose a smaller file.');
 const url=URL.createObjectURL(file);try{const img=new Image();await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=reject;img.src=url;});
 const c=document.createElement('canvas');const scale=Math.min(1,1350/Math.max(img.naturalWidth,img.naturalHeight));c.width=Math.max(1,Math.round(img.naturalWidth*scale));c.height=Math.max(1,Math.round(img.naturalHeight*scale));
 const ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(img,0,0,c.width,c.height);
 photoData=c.toDataURL('image/jpeg',.77);thumb.src=photoData;photoName=file.name.slice(0,90);$('fv23-photo-name').textContent=photoName;holder.hidden=false;
 }finally{URL.revokeObjectURL(url);}}
photo.addEventListener('change',async()=>{try{await processPhoto(photo.files?.[0]);}catch(e){append(e.message,'ai');photo.value='';}});
$('fv23-remove-photo').addEventListener('click',()=>{photoData=null;photoName='';photo.value='';holder.hidden=true;});
async function analyze(){const txt=message.value.trim();if(!txt&&!photoData)return;
 append((txt||'Please inspect this embroidery stitch-out.')+(photoData?'\nAttached: '+photoName:''),'user');message.value='';send.disabled=true;send.textContent='Analyzing…';
 const snap=window.FervorWorkspace?.snapshot?.();const st=snap?.settings||{};
 const ctx={stitches:$('stitch-count')?.textContent||'',jumps:$('jump-count')?.textContent||'',dimensions:$('design-size')?.textContent||'',hoop:snap?.selectedMachineHoop||'',width:st.width||null,fillSpacing:st.spacing||null,stitchStyle:st.style||null,secureRuns:snap?.secureRuns===true};
 try{
  if(location.protocol!=='http:'||!['127.0.0.1','localhost'].includes(location.hostname))throw Error('AI photo review needs the included local server. Start FERVOR with the Mac launcher and use the address it opens.');
  const res=await fetch('/api/feedback',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({message:txt||'Review this embroidery photograph.',image:photoData||null,context:ctx})});
  const json=await res.json();if(!res.ok)throw Error(json.error||'Unable to analyze stitch-out');
  append(json.reply||'No advice returned.','ai');
  if(json.reply&&window.FervorDesignChat){const b=document.createElement('button');b.className='sl-pill';b.textContent='Discuss this review';b.onclick=()=>FervorDesignChat.fromNote('stitch',null,null,json.reply);log.append(b);}
 }catch(e){append('Analysis unavailable: '+e.message+'\nThe existing design was not changed.','ai');}
 finally{send.disabled=false;send.textContent='Analyze ↗';}
}
send.addEventListener('click',analyze);message.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();analyze();}});
})();
