// Interpret placement in the same physical coordinate system used by the Place tool.
window.FervorGarmentChat=(()=>{
  const kinds={fleeceJacket:/\b(?:zip(?:ped)? fleece|fleece jacket|polar fleece jacket)\b/,hoodie:/\bhoodie\b/,tote:/\btote\b/,apron:/\bapron\b/,chore:/\b(?:chore jacket|overshirt)\b/,bandanaFold:/\bfold(?:ed)?(?: the)? bandana\b/,bandana:/\b(?:unfold|flat bandana|bandana)\b/,towel:/\btea towel\b/,napkin:/\bnapkin\b/,pocket:/\bloose pocket\b/,patch:/\bpatch sheet\b/,hat:/\b(?:baseball cap|hat)\b/,sweatshirt:/\b(?:sweatshirt|crewneck)\b/};
  const materials={pile:/\b(?:brushed|polar|pile|fluffy|fuzzy)\b/,canvas:/\bcanvas\b/,linen:/\blinen\b/,denim:/\bdenim\b/,terry:/\bterry\b/,nylon:/\bnylon\b/,twill:/\btwill\b/,fleece:/\bfleece\b/};
  const ask=(text,choices)=>({text,choices});
  function parse(raw,ctx,last){
    const t=raw.toLowerCase().trim().replace(/[!?.,]+$/,'').replace(/\b(?:flleece|flece|fleese)\b/g,'fleece').replace(/\bhodie\b/g,'hoodie').replace(/\b(?:bak|bcak)\b/g,'back').replace(/\b(?:garmentt|garmet)\b/g,'garment').replace(/\b(?:moev|mvoe)\b/g,'move').replace(/\b(?:poket|pockt)\b/g,'pocket').replace(/\b(?:pls|plz)\b/g,'please');
    if(!ctx||/\b(?:don't|do not|never|except|without changing|instead of)\b/.test(t)||/^(why|should|would|what if|could i|can i)\b/.test(t))return null;
    const kind=Object.entries(kinds).find(([,re])=>re.test(t))?.[0];
    const garment=ctx.shown||/\b(?:blank|garment|wearing|on garment|jacket|tote|bandana|hoodie)\b/.test(t);
    if(!garment)return null;
    if(/\b(?:what|which|where|list)\b/.test(t)&&/\b(?:hoops?|placements?|designs?)\b/.test(t))
      return {text:ctx.hoops.map((h,i)=>(i+1)+'. '+h.name+' · '+h.side+' · X '+h.x+' mm, Y '+h.y+' mm').join('\n')};
    if(/^(?:please )?(?:make |a |it |this |the |a little |slightly |bit )*(lighter|softer)$/.test(t))return ask('What should change?',/lighter/.test(t)?['Lighten the cloth color','Less stiff']:['Use brushed pile fabric','Less stiff']);
    if(/^(?:lighten|darken) (?:the )?(?:cloth|garment|fabric) colou?r$/.test(t))return {action:{type:'dye',value:t.startsWith('lighten')?'lighter':'darker'}};
    if(/(?:close.?up|zoom in|look closer|see the nap|show (?:me )?(?:the )?(?:fabric |cloth )?texture)/.test(t))return {action:{type:'detail'}};
    const sizing=t.match(/\bsize\s+(xs|s|m|l|xl|2xl)\b/)||t.match(/\b(?:size|jacket|garment|hoodie)\s+(small|medium|large)\b/);
    if(sizing&&!/\b(?:hoop|stitch|embroidery|logo|mark)\b/.test(t))return {action:{type:'size',kind,value:({small:'S',medium:'M',large:'L'}[sizing[1]]||sizing[1].toUpperCase())}};
    const transfer=t.match(/\b(?:put|move|place|transfer)\s+(.+?)\s+(?:to|on|onto)\s+(?:the\s+)?(back|reverse|front)(?:\s+(?:side|face))?$/);
    if(transfer){
      const name=transfer[1],words=name.match(/[a-z0-9]+/g)||[],number=name.match(/\bhoop\s+(\d+)\b/);
      const matches=ctx.hoops.map((h,i)=>({h,i})).filter(({h})=>words.some(w=>w.length>=3&&!['the','one','design','logo','mark','active','this'].includes(w)&&h.name.toLowerCase().includes(w)));
      const indices=number?[Number(number[1])-1]:/^(?:it|this|the active hoop|the design)$/.test(name)?[ctx.active]:matches.map(x=>x.i);
      if(indices.length!==1||!ctx.hoops[indices[0]])return ask('Which hoop belongs on that face?',ctx.hoops.map((h,i)=>'Place hoop '+(i+1)+' on the '+transfer[2]));
      return {action:{type:'face',index:indices[0],value:transfer[2]==='front'?'front':'back'}};
    }
    if(kind && /^(?:please |can you |could you )?(?:use|try|show|switch|change|preview|put|fold|unfold|make)\b/.test(t)&&!/\b(?:move|shift|nudge|spacing|border|satin|stitches)\b/.test(t))return {action:{type:'kind',value:kind}};
    if(/\b(?:pile|brushed|cloth|fabric|material|texture|fluffy|fuzzy)\b/.test(t)){
      const mat=Object.entries(materials).find(([,re])=>re.test(t))?.[0];
      if(mat && !/^(?:what|how|which|is|explain)\b/.test(t))return {action:{type:'material',value:mat}};
      if(!mat && /texture|fabric|material|softer/.test(t))return ask('Which fabric finish should I preview?',['Use brushed pile fabric','Use linen fabric','Use canvas fabric']);
    }
    if(/^(?:show|view|orbit to|turn to|look at) (?:me |the )*(front|back)(?: face| side| of it)?$/.test(t))return {action:{type:'view',value:/back/.test(t)?'back':'front'}};
    const repeat=/^(?:a (?:little|bit) more|more|again|same again|other way|the other way)$/.test(t);
    if(repeat&&last?.type==='move'&&ctx.hoops[last.index]?.name===last.name)return {action:{...last,dx:/other/.test(t)?-last.dx:last.dx,dy:/other/.test(t)?-last.dy:last.dy}};
    if(!/\b(move|shift|nudge|place|reposition|raise|lower|slide)\b/.test(t))return null;
    const num=t.match(/\bhoop\s+(\d+)\b/);
    const side=t.match(/\b(back|reverse|front)\b/)?.[1],face=side==='reverse'?'back':side;
    const named=ctx.hoops.map((h,i)=>({h,i})).filter(({h})=>h.name&&t.includes(h.name.toLowerCase()));
    let targets=num?[Number(num[1])-1]:named.length?named.map(x=>x.i):face?ctx.hoops.map((h,i)=>h.side===face?i:-1).filter(i=>i>=0):[ctx.active];
    if(targets.some(i=>!ctx.hoops[i])||!targets.length)return {text:'No matching hoop on this design.',choices:['List hoop placements']};
    const dir=t.match(/\b(left|right|up|down|higher|lower|raise)\b/)?.[0];
    const amount=t.match(/(\d+(?:\.\d+)?)\s*(mm|cm|inches|inch|in)\b/);
    const unit=amount?.[2],mm=amount?Number(amount[1])*(unit==='cm'?10:unit?.startsWith('in')?25.4:1):null;
    if(targets.length>1)return ask('Which '+face+' hoop should move?',targets.map(i=>'Move hoop '+(i+1)+' ('+ctx.hoops[i].name+')'+(dir?' '+dir:'')+(mm!==null?' '+mm+' mm':'')));
    const index=targets[0],label='Move hoop '+(index+1),h=ctx.hoops[index];
    if(!dir)return ask('Which way should '+h.name+' move?', ['left','right','up','down'].map(d=>label+' '+d+' '+(mm??5)+' mm'));
    if(mm===null)return ask('How far '+dir+' should '+h.name+' move?', [5,10,20].map(n=>label+' '+dir+' '+n+' mm'));
    if(mm<=0||mm>850)return {text:'Choose a distance between 0 and 850 mm.'};
    return {action:{type:'move',index,name:h.name,dx:dir==='left'?-mm:dir==='right'?mm:0,dy:['up','higher','raise'].includes(dir)?-mm:['down','lower'].includes(dir)?mm:0}};
  }
  return {parse};
})();
