  const paletteMenu=document.createElement('div');
  paletteMenu.id='fv-art-palette';paletteMenu.setAttribute('popover','auto');
  paletteMenu.setAttribute('role','group');paletteMenu.setAttribute('aria-label','Art palette');
  const heading=document.createElement('strong');heading.textContent='Art palette';paletteMenu.append(heading);
  let paletteTrigger=null;
  const swatches=[];
  for(const [hex,name] of Object.entries(PALETTE)){
   const swatch=document.createElement('button');swatch.type='button';swatch.value=hex;
   swatch.className='fv-palette-choice';swatch.style.setProperty('--sample',hex);
   swatch.textContent=name;
   swatch.onclick=()=>{setTint(hex);paletteMenu.hidePopover();paletteTrigger?.focus();};
   paletteMenu.append(swatch);swatches.push(swatch);
  }
  function positionPalette(){
   if(!paletteMenu.matches(':popover-open')||!paletteTrigger)return;
   const r=paletteTrigger.getBoundingClientRect(),w=paletteMenu.offsetWidth,h=paletteMenu.offsetHeight;
   paletteMenu.style.left=Math.max(6,Math.min(innerWidth-w-6,r.right-w))+'px';
   paletteMenu.style.top=Math.max(6,Math.min(innerHeight-h-6,r.bottom+7))+'px';
  }
  paletteMenu.addEventListener('toggle',()=>{paletteTrigger?.setAttribute('aria-expanded',String(paletteMenu.matches(':popover-open')));});
  paletteMenu.addEventListener('keydown',e=>{
   const index=swatches.indexOf(e.target);if(index<0)return;
   const offset={ArrowRight:1,ArrowLeft:-1,ArrowDown:2,ArrowUp:-2}[e.key];
   if(offset){e.preventDefault();swatches[(index+offset+swatches.length)%swatches.length].focus();}
   if(e.key==='Escape'){e.preventDefault();paletteMenu.hidePopover();paletteTrigger.focus();}
  });
  window.addEventListener('resize',positionPalette);
  function attachPicker(button){
   if(!button||pickers.has(button))return;
   const input=document.createElement('button');input.type='button';input.className='fv9-art-tint';
   input.setAttribute('aria-controls',paletteMenu.id);input.setAttribute('aria-expanded','false');
   let closing=false;
   input.onpointerdown=()=>{closing=paletteTrigger===input&&paletteMenu.matches(':popover-open');};
   input.onclick=e=>{
    if(e.detail&&closing){closing=false;if(paletteMenu.matches(':popover-open'))paletteMenu.hidePopover();return;}
    if(paletteMenu.matches(':popover-open')){paletteMenu.hidePopover();if(paletteTrigger===input)return;}
    paletteTrigger?.setAttribute('aria-expanded','false');paletteTrigger=input;
    (input.closest('dialog')||document.body).append(paletteMenu);
    for(const item of swatches)item.setAttribute('aria-pressed',String(item.value===tint));
    paletteMenu.showPopover();positionPalette();swatches.find(item=>item.value===tint)?.focus({preventScroll:true});
   };
   if(button.className==='fv84-theme')button.before(input);else button.after(input);
   pickers.set(button,input);
  }
