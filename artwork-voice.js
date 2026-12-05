// Run the English voice on the listener's device, after an explicit Listen gesture.
function prepareArtworkVoice(task){
 const AudioContext=window.AudioContext||window.webkitAudioContext;
 if(!AudioContext||!window.Worker)return;
 try{
  const context=new AudioContext();
  task.voiceContext=context;
  task.voiceReady=context.resume().then(()=>true,()=>false);
  task.abort.signal.addEventListener('abort',()=>context.close().catch(()=>{}),{once:true});
 }catch{}
}
function artworkVoiceWorker(){
 let engine;
 self.onmessage=async({data})=>{
  try{
   if(!engine){
    const {KokoroTTS}=await import('https://cdn.jsdelivr.net/npm/kokoro-js@1.2.1/dist/kokoro.web.js');
    engine=await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX',{dtype:'q8',device:'wasm'});
   }
   const clip=await engine.generate(data,{voice:'bf_emma'});
   self.postMessage({samples:clip.audio,rate:clip.sampling_rate},[clip.audio.buffer]);
  }catch{self.postMessage({error:true});}
 };
}
async function readWithArtworkVoice(task,text){
 const context=task.voiceContext;
 const ready=await task.voiceReady;
 if(task!==active)return;
 if(!ready||context?.state!=='running'){readLocally(task,text);return;}
 // Keep chunks within the model's phoneme limit and allow immediate cancellation.
 const sentences=text.match(/[^.!?。！？]+[.!?。！？]*|[.!?。！？]+/gu)||[text];
 const chunks=sentences.flatMap(sentence=>sentence.trim().match(/.{1,230}(?:\s+|$)|.{1,230}/gs)||[]).filter(s=>s.trim());
 if(!chunks.length){readLocally(task,text);return;}
 const url=URL.createObjectURL(new Blob(['(',artworkVoiceWorker.toString(),')()'],{type:'text/javascript'}));
 let worker;
 try{worker=new Worker(url,{type:'module'});}catch{URL.revokeObjectURL(url);readLocally(task,text);return;}
 let index=0,played=0,tail=context.currentTime,closed=false,requestTimer;
 function release(){
  if(closed)return;
  closed=true;clearTimeout(requestTimer);worker.terminate();URL.revokeObjectURL(url);
 }
 task.abort.signal.addEventListener('abort',release,{once:true});
 function fallback(){
  if(closed||task!==active)return;
  release();context.close().catch(()=>{});
  readLocally(task,chunks.slice(played).join(' '));
 }
 function request(){
  if(index>=chunks.length)return;
  requestTimer=setTimeout(fallback,120000);
  worker.postMessage(chunks[index++]);
 }
 task.controls.setStatus('Loading British AI voice…');
 worker.onerror=fallback;
 worker.onmessage=({data})=>{
  if(closed||task!==active)return;
  clearTimeout(requestTimer);
  if(data.error||!data.samples?.length){fallback();return;}
  try{
   const buffer=context.createBuffer(1,data.samples.length,data.rate);
   buffer.copyToChannel(data.samples,0);
   const source=context.createBufferSource();source.buffer=buffer;source.connect(context.destination);
   tail=Math.max(tail,context.currentTime);
   source.start(tail);tail+=buffer.duration;
   source.onended=()=>{
    if(closed||task!==active)return;
    played++;
    if(played===chunks.length)stop();
    else if(index===played+1&&index<chunks.length&&!requestTimer)request();
   };
   task.controls.setStatus('AI narration · British English');
   requestTimer=0;
   if(index-played<2)request();
  }catch{fallback();}
 };
 request();
}
