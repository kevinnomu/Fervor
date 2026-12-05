
(()=>{
 const header=document.querySelector('#fervor-home .fv-home-header');
 if(header && !document.getElementById('fv-theme-toggle')){
  const btn=document.createElement('button');btn.type='button';btn.id='fv-theme-toggle';btn.className='fv-theme-toggle';btn.setAttribute('aria-live','polite');header.appendChild(btn);
  btn.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3a9 9 0 1 0 0 18c1.7 0 2.5-1.5 1.6-2.9-.9-1.5-.2-3.1 1.7-3.1h1.9c2.3 0 3.8-1.6 3.8-3.9C21 6.7 17 3 12 3Z"/><g fill="currentColor" stroke="none"><circle cx="7.5" cy="11" r="1.2"/><circle cx="10.4" cy="7.6" r="1.2"/><circle cx="14.9" cy="7.6" r="1.2"/><circle cx="17.2" cy="10.9" r="1.2"/></g></svg>';
  function copyPaletteIcon(button){
    if(button)button.replaceChildren(btn.querySelector('svg').cloneNode(true));
  }
  const KEY='fervor_theme_mode_v1',TINT='fervor_art_tint_v9',DEFAULT_TINT='#211b17';const mq=window.matchMedia('(prefers-color-scheme: dark)');
  const PALETTE=Object.freeze({'#211b17':'Original','#39302a':'Umber','#48352f':'Clay','#423029':'Cocoa','#343b31':'Olive','#293b39':'Forest','#303b46':'Slate','#3e3543':'Heather','#46413a':'Stone','#2f3032':'Graphite'});
  const pastels={'#211b17':'#f2e8de','#39302a':'#ead8c6','#48352f':'#f2d4cc','#423029':'#e8cebf','#343b31':'#e1e7ca','#293b39':'#cfe8db','#303b46':'#d4e4f0','#3e3543':'#e9dced','#46413a':'#e6dfcf','#2f3032':'#dde1e5'};
  const modes=['auto','dark','light','art','art-light','art-auto'];
  const isArt=p=>p==='art'||p==='art-light'||p==='art-auto';
  const modeLabel=p=>p==='art'?'Art Dark':p==='art-light'?'Art Light':p==='art-auto'?'Art Auto':p.charAt(0).toUpperCase()+p.slice(1);
  function allowedTint(value){return Object.hasOwn(PALETTE,String(value).toLowerCase());}
  function savedTint(value){value=String(value||'').toLowerCase();if(allowedTint(value))return value;if(!/^#[0-9a-f]{6}$/.test(value))return DEFAULT_TINT;const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)),v=rgb(value),dist=h=>rgb(h).reduce((sum,c,i)=>sum+(c-v[i])**2,0);return Object.keys(PALETTE).reduce((best,h)=>dist(h)<dist(best)?h:best,DEFAULT_TINT);}
  const bar=document.querySelector('body > .topbar .top-actions');
  let editorBtn=document.getElementById('fv-editor-theme-toggle');
  if(bar&&!editorBtn){editorBtn=document.createElement('button');editorBtn.id='fv-editor-theme-toggle';editorBtn.className='fv-editor-theme-toggle';editorBtn.type='button';bar.insertBefore(editorBtn,bar.firstChild);}
  copyPaletteIcon(editorBtn);
  const MIGRATION='fervor_5_8_start_in_art_v1';
  try{if(!localStorage.getItem(MIGRATION)){if (!localStorage.getItem(KEY)) localStorage.setItem(KEY,'art');localStorage.setItem(MIGRATION,'1');}}catch(_){}
  function pref(){try{return sessionTheme||localStorage.getItem(KEY)||'art'}catch(_){return sessionTheme||'art'}}
  let tint=DEFAULT_TINT;try{tint=savedTint(localStorage.getItem(TINT));localStorage.setItem(TINT,tint);}catch(_){}
  const pickers=new Map(),resets=new Map(),tokenNames=new Set();
  const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
  const mix=(a,b,f)=>'#'+rgb(a).map((v,i)=>Math.round(v+(rgb(b)[i]-v)*f).toString(16).padStart(2,'0')).join('');
  function applyTint(){const pastel=pref()==='art-light'||pref()==='art-auto'&&!mq.matches,art=isArt(pref()),surface=pastel?pastels[tint]:tint,el=document.body.style;for(const k of tokenNames)el.removeProperty(k);tokenNames.clear();for(const [button,input] of pickers){input.hidden=false;input.value=tint;input.style.setProperty('--fv-selected-tint',art?surface:'var(--fx-bg)');input.title=art?modeLabel(pref())+' palette · '+PALETTE[tint]:modeLabel(pref())+' appearance settings';input.setAttribute('aria-label',input.title);}for(const button of resets.values()){button.hidden=!art;button.disabled=tint.toLowerCase()===DEFAULT_TINT;}artSwitch.checked=art;for(const b of modeButtons)b.setAttribute('aria-pressed',String(b.value===appearance(pref())));heading.hidden=!art;for(const item of swatches){item.hidden=!art;item.style.setProperty('--sample',pastel?pastels[item.value]:item.value);}heading.textContent=art?modeLabel(pref())+' palette':'Art palette';if(!art)return;
   const lin=rgb(surface).map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;});const light=.2126*lin[0]+.7152*lin[1]+.0722*lin[2]>.179,ink=light?'#111111':'#fff8f1',opp=light?'#000000':'#ffffff',raise=mix(surface,opp,.085),hover=mix(surface,opp,.16);
   const tokens={'--fv-home-art-accent':surface,'--fx-bg':surface,'--fx-raise':raise,'--fx-hover':hover,'--fx-text':ink,'--fx-strong':ink,'--fx-muted':mix(ink,surface,.22),'--fx-faint':mix(ink,surface,.36),'--fx-line':mix(surface,opp,.20),'--fx-line-2':mix(surface,opp,.42),'--fx-accent':ink,'--fx-ink':surface,'--fv-frame-line':mix(surface,opp,.42),'--fv-reading-surface':raise,'--fv-art-glass':raise+'d9','--fv-art-line':mix(surface,opp,.42)+'c0','--fv-art-draft-line':ink+'22','--fv-art-draft-major':ink+'38','--fv-art-radio-ink':ink,'--fv-art-radio-paper':raise,'--fv-stage-sky':pastel?mix(surface,'#ffffff',.38):mix(tint,'#08090b',.16),'--fv-stage-ground':pastel?mix(surface,'#ffffff',.16):mix(tint,'#908e85',.22),'--fv-stage-bed':pastel?raise:mix(tint,'#cfcbc1',.13)};for(const [key,value] of Object.entries(tokens)){el.setProperty(key,value);tokenNames.add(key);}
  }
  function setTint(value){if(!allowedTint(value))return false;tint=String(value).toLowerCase();try{localStorage.setItem(TINT,tint);}catch(_){}applyTint();for(const item of swatches)item.setAttribute('aria-pressed',String(item.value===tint));window.dispatchEvent(new Event('fervor:theme-change'));}
    const paletteMenu=document.createElement('div');
  paletteMenu.id='fv-art-palette';paletteMenu.setAttribute('popover','auto');
  paletteMenu.setAttribute('role','group');paletteMenu.setAttribute('aria-label','Art palette');
  const heading=document.createElement('strong');heading.textContent='Art palette';paletteMenu.append(heading);
  const modeGroup=document.createElement('div');
  modeGroup.className='fv-mode-choices';
  modeGroup.setAttribute('role','group');modeGroup.setAttribute('aria-label','Appearance');
  const appearance=p=>p==='art'?'dark':p.replace('art-','');
  const preference=(mode,art)=>art?(mode==='dark'?'art':'art-'+mode):mode;
  const artLabel=document.createElement('label');artLabel.className='fv-art-switch';
  const artSwitch=document.createElement('input');artSwitch.type='checkbox';
  artLabel.append(artSwitch,'Art wallpaper');
  artSwitch.onchange=()=>{set(preference(appearance(pref()),artSwitch.checked));if(artSwitch.checked)window.FervorOptional.load('art').catch(error=>{artSwitch.title=error.message;});positionPalette();};
  const modeButtons=[];
  for(const mode of ['light','dark','auto']){
   const choice=document.createElement('button');choice.type='button';choice.value=mode;
   choice.textContent=modeLabel(mode);choice.onclick=()=>{set(preference(mode,artSwitch.checked));if(artSwitch.checked)window.FervorOptional.load('art').catch(error=>{artSwitch.title=error.message;});positionPalette();};
   modeGroup.append(choice);modeButtons.push(choice);
  }
  heading.before(modeGroup,artLabel);
  let paletteTrigger=null;
  const swatches=[];
  for(const [hex,name] of Object.entries(PALETTE)){
   const swatch=document.createElement('button');swatch.type='button';swatch.value=hex;
   swatch.className='fv-palette-choice';swatch.style.setProperty('--sample',hex);
   swatch.textContent=name;
   swatch.onclick=()=>{if(!isArt(pref()))set('art');setTint(hex);paletteMenu.hidePopover();paletteTrigger?.focus();};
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
    (input.closest('dialog,.fv-app-studio,#fervor-home')||document.body).append(paletteMenu);
    for(const item of swatches)item.setAttribute('aria-pressed',String(item.value===tint));
    paletteMenu.showPopover();positionPalette();(isArt(pref())?swatches.find(item=>item.value===tint):modeButtons.find(item=>item.value===appearance(pref())))?.focus({preventScroll:true});
   };
   button.setAttribute('aria-haspopup','true');button.setAttribute('aria-controls',paletteMenu.id);
   button.onclick=()=>input.click();
   button.after(input);
   pickers.set(button,input);
  }

  function apply(){
    const p=pref(),dark=p==='dark'||p==='art'||((p==='art-auto'||p==='auto')&&mq.matches);
    document.body.classList.toggle('fv-theme-art',isArt(p));
    document.body.classList.toggle('fv-theme-art-light',p==='art-light'||p==='art-auto'&&!mq.matches);
    document.body.classList.toggle('fv-theme-dark',dark);
    for(const b of [btn,editorBtn,...attached])if(b){b.setAttribute('aria-label','Theme '+modeLabel(p)+'. Change appearance');b.title='Theme: '+modeLabel(p)+' · Change appearance';}
    applyTint();window.dispatchEvent(new Event('fervor:theme-change'));
  }
  const attached=new Set();let sessionTheme;
  function set(theme){if(!modes.includes(theme))throw Error('Unknown theme.');sessionTheme=theme;try{localStorage.setItem(KEY,theme);}catch(_){}apply();}
  function rotate(){set(modes[(modes.indexOf(pref())+1)%modes.length]);}
  window.FervorTheme={set,get:pref,rotate,palette:PALETTE,setTint,resetTint:()=>setTint(DEFAULT_TINT),getTint:()=>tint,attach(button){copyPaletteIcon(button);attached.add(button);attachPicker(button);apply();}};window.addEventListener('storage',e=>{if(e.key===KEY){sessionTheme=undefined;apply();}else if(e.key===TINT){tint=savedTint(e.newValue);apply();}});
  attachPicker(btn);attachPicker(editorBtn);
  mq.addEventListener?.('change',()=>{if(appearance(pref())==='auto')apply()});apply();
 }
})();
