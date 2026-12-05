const colorButton=$('sl-digitize-colors'),colorFile=$('sl-color-file');
colorButton.onclick=()=>{
 if(sourceImage&&mode==='image'&&!vectorHandoff&&!document.body.classList.contains('fv18-empty'))digitizeColors(sourceImage,sourceName);
 else colorFile.click();
};
colorFile.onchange=async()=>{
 const file=colorFile.files[0];colorFile.value='';if(!file)return;
 try{await digitizeColors(await imageFrom(await readAsDataUrl(file)),file.name);}
 catch(error){alertMessage(error.message,true);}
};
let digitizingColors=false;
async function digitizeColors(image,name){
 if(digitizingColors)return;
 digitizingColors=true;colorButton.disabled=true;
 try{
  const scale=Math.min(1,700/Math.max(image.naturalWidth,image.naturalHeight));
  const canvas=document.createElement('canvas');
  canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  ctx.drawImage(image,0,0,canvas.width,canvas.height);
  const pixels=ctx.getImageData(0,0,canvas.width,canvas.height);
  const trace=FervorVectorTrace.trace(pixels,null,{mode:'color',colors:Number($('sl-color-count').value),ignoreWhite:$('sl-color-white').checked,maxSide:700,paths:82,noise:8});
  if(!trace.shapes.length)throw Error('No stitchable colors found. Try including white or choosing different artwork.');
  if(trace.count>trace.shapes.length)throw Error('This artwork has too many separate regions. Use fewer colors or simpler artwork.');
  const shapes=trace.shapes.map(part=>{
   const code=fvNearestJefThread(part.fill);
   return {name:'Thread '+code,fill:JefCore.threadHex(code),contours:part.loops.map(nodes=>({closed:true,nodes}))};
  });
  await fvImportVectorPaths({shapes,name:(name||'Artwork')+' · color',widthMm:document.body.classList.contains('fv18-empty')?80:getSettings().width,colorDigitization:true});
 }catch(error){alertMessage(error.message,true);}
 finally{digitizingColors=false;colorButton.disabled=false;}
}
