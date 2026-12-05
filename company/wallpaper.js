{{FV:file:studio/modules/js-art-quality.js}}
{{FV:file:studio/modules/js-art-index.js}}
{{FV:file:studio/modules/js-art-contemporary.js}}
{{FV:file:studio/modules/js-art-repository.js}}

export function openWallpaper() {
  'use strict';
  const repository = window.FervorArtworkRepository;
  const quality = window.FervorArtQuality;
  const root = document.documentElement;
  const wall = document.getElementById('wallpaper');
  const caption = document.querySelector('.art-caption');
  const credit = caption.querySelector('.art-credit');
  const play = caption.querySelector('[data-art-play]');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const interval = 15000;
  const storageKey = 'fv-company-art-v2';
  function read(key, fallback) {
    try { return JSON.parse(sessionStorage.getItem(storageKey + key)) ?? fallback; }
    catch { return fallback; }
  }
  function save(key, value) {
    try { sessionStorage.setItem(storageKey + key, JSON.stringify(value)); } catch {}
  }
  const works = new Map();
  const identities = new Set();
  const active = () => root.dataset.theme === 'art';
  const bundled = new Map([
    [repository.featured, getComputedStyle(wall).getPropertyValue('--bundled-landscape').trim().slice(1,-1)],
    ['aic:27992', 'seurat-grande-jatte.jpg'],
    [repository.backup, 'wheat-field-cypresses.jpg']
  ]);
  function addWorks(records) {
    for (const record of records) {
      const work = repository.normalize(record);
      if (!work || !work.source || works.has(work.id)) continue;
      const identity = window.FervorArtIndex.identity(work);
      if (identities.has(identity)) continue;
      works.set(work.id, work);
      identities.add(identity);
    }
  }
  addWorks(repository.seeds);
  const seedIds = new Set(works.keys());
  const sourceOpening = !!document.getElementById('wordmark-slot');
  const cached = read('catalog', []);
  if (Array.isArray(cached)) addWorks(cached);
  const previousOpening = read('opening', null);
  const savedSeen = read('seen', []);
  const seen = new Set(Array.isArray(savedSeen) ? savedSeen : []);
  const hasAlternative = [...works.keys()].some(id => !seedIds.has(id) && id !== previousOpening);
  let lastScan = hasAlternative ? Number(read('lastScan', 0)) || 0 : 0;
  let discovering = false;
  let scanFinished = false;
  async function discover() {
    if (!active() || document.hidden || discovering || Date.now()-lastScan<60000) return;
    discovering = true;
    lastScan = Date.now();
    save('lastScan', lastScan);
    const round = (Number(read('round',0)) || (sourceOpening ? Math.floor(Math.random()*120) : 0))+1;
    save('round',round);
    try {
      await repository.scan({
        round, limit: 12, randomOrder: sourceOpening && !current, active: () => active() && !document.hidden,
        onBatch(items) {
          addWorks(items);
          if (items.length && !current && !busy && active() && !document.hidden) showOpening();
          if(items.length) save('catalog',[...works.values()].filter(work=>!seedIds.has(work.id)).slice(-500));
        }
      });
    } finally {
      discovering = false;
      scanFinished = true;
      if (!current && !busy) showOpening();
    }
  }

  const panels = [...document.querySelectorAll('.section > .wrap')];
  const labels = [...document.querySelectorAll('.masthead summary,.masthead nav > a,#theme,#fv-radio,.summary b,.company-intro .launch,.byline,.hero-base .art-caption')];
  const footer = document.querySelector('footer');
  const canvas = document.createElement('canvas');
  canvas.width = 96; canvas.height = 96;
  const ctx = canvas.getContext('2d',{willReadFrequently:true});
  let pixels, imageRatio=1, frame=0;
  const linear = Array.from({length:256},(_,i) => {
    const value=i/255; return value<=.04045 ? value/12.92 : ((value+.055)/1.055)**2.4;
  });
  const luminance = (r,g,b) => .2126*linear[r]+.7152*linear[g]+.0722*linear[b];
  function brightness(rect, tintTarget) {
    const w=Math.max(innerWidth,innerHeight*imageRatio), h=w/imageRatio;
    const left=Math.max(0,rect.left),right=Math.min(innerWidth,rect.right);
    const top=Math.max(0,rect.top),bottom=Math.min(innerHeight,rect.bottom);
    const samples=[];
    let red=0, green=0, blue=0;
    for(let y=0;y<6;y++) for(let x=0;x<12;x++) {
      const px=left+(x+.5)*(right-left)/12, py=top+(y+.5)*(bottom-top)/6;
      const sx=Math.min(95,Math.max(0,Math.floor((px+(w-innerWidth)/2)*96/w)));
      const sy=Math.min(95,Math.max(0,Math.floor((py+(h-innerHeight)/2)*96/h)));
      const i=4*(sy*96+sx);
      samples.push(luminance(pixels[i],pixels[i+1],pixels[i+2]));
      if(tintTarget){red+=pixels[i];green+=pixels[i+1];blue+=pixels[i+2];}
    }
    if(tintTarget){
      const rgb=[red,green,blue].map(sum=>Math.round(sum/samples.length));
      tintTarget.style.setProperty('--signature-backdrop', 'rgb('+rgb.join(' ')+')');
    }
    samples.sort((a,b)=>a-b);
    return samples;
  }
  function setInk(el, lightText) {
    const tone = lightText ? 'light' : 'dark';
    if(el.dataset.artInk===tone) return;
    el.dataset.artInk=tone;
    el.style.setProperty('--art-ink',lightText?'#fff':'#101010');
    el.style.setProperty('--art-halo',lightText?'#231f1bd9':'#fff9');
    el.style.setProperty('--art-icon',lightText?'invert(1)':'none');
    el.style.setProperty('--art-button-ink',lightText?'#101010':'#fff');
  }
  // Find a single ink and the lightest viable frost for the whole visible panel.
  // Check conservative extremes, and retain the previous tone when two choices nearly tie.
  function glass(rect, panel) {
    const samples=brightness(rect),low=samples[0],high=samples.at(-1);
    const srgb = l => l<=.0031308 ? 12.92*l : 1.055*l**(1/2.4)-.055;
    const whiteTint=Math.max(.18,(srgb(.35)-srgb(low))/Math.max(.001,1-srgb(low)));
    const blackTint=Math.max(.18,1-srgb(.098)/Math.max(.001,srgb(high)));
    // Avoid reversing the panel tone for small changes in the visible crop.
    const margin = panel.dataset.artInk === 'light' ? .12 : panel.dataset.artInk === 'dark' ? -.12 : 0;
    const lightText = blackTint < whiteTint + margin;
    setInk(panel,lightText);
    const alpha=Math.min(.73,Math.max(.18,lightText?blackTint:whiteTint)).toFixed(2);
    panel.style.setProperty('--art-glass','rgba('+(lightText?'0,0,0,':'255,255,255,')+alpha+')');
  }
  function adapt() {
    frame=0;
    if (!active() || !pixels) return;
    const visiblePanels=[];
    for (const panel of panels) {
      const rect=panel.getBoundingClientRect();
      if (rect.bottom<=0 || rect.top>=innerHeight) continue;
      glass(rect,panel);
      visiblePanels.push({rect,panel});
    }
    const footerTop=footer.getBoundingClientRect().top;
    for (const el of labels) {
      const rect=el.getBoundingClientRect();
      if(!rect.width || rect.bottom<=0 || rect.top>=innerHeight) continue;
      const x=(rect.left+rect.right)/2, y=(rect.top+rect.bottom)/2;
      const over=el.closest('header') && visiblePanels.find(({rect:r})=>x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom);
      const target=el.matches('.summary b') ? el.parentElement : el;
      let lightText;
      if (over) lightText=over.panel.dataset.artInk==='light';
      else if (y>=footerTop) lightText=true;
      else {
        const l=brightness(rect, target.matches('.signature .summary') ? target : null);
        const whiteContrast=1.05/(l[60]+.05);
        const darkContrast=(l[11]+.05)/(.0052+.05);
        const threshold=target.dataset.artInk==='light' ? .83 : target.dataset.artInk==='dark' ? 1.2 : 1;
        lightText=whiteContrast > darkContrast*threshold;
      }
      setInk(target,lightText);
    }
  }
  function queueAdapt() { if(active()&&!frame) frame=requestAnimationFrame(adapt); }

  let current=null, serial=0, timer=0, busy=false;
  let paused = true;
  let playbackOpened = false;
  const rejected=new Map();
  function schedule() {
    clearTimeout(timer);
    const label=paused?'Play artwork slideshow':'Pause artwork slideshow';
    play.setAttribute('aria-label',label);
    play.title=label;
    play.querySelector('path').setAttribute('d',paused?'m5 3 7 5-7 5z':'M5 3v10M11 3v10');
    if (playbackOpened && active() && !document.hidden && !paused && !busy) timer=setTimeout(next,interval);
  }
  function loadImage(url, samplePixels=true) {
    return new Promise((resolve,reject)=>{
      const image=new Image();
      let timeout;
      const done=ok=>{
        clearTimeout(timeout);image.onload=image.onerror=null;
        if (ok) resolve(image);
        else {image.removeAttribute('src');reject(Error('Artwork unavailable'));}
      };
      image.alt='';image.decoding='async';
      if (samplePixels && /^https?:/.test(url)) image.crossOrigin='anonymous';
      image.onload=()=>done(true);image.onerror=()=>done(false);
      timeout=setTimeout(()=>done(false),5000);
      image.src=url;
    });
  }
  async function imageFor(work) {
    const local=bundled.get(work.id);
    if (local) return loadImage(local);
    for (const url of repository.uniqueUrls(work)) {
      let image;
      try { image=await loadImage(url); }
      catch {
        // Some providers allow images to display but do not allow canvas sampling.
        try { image=await loadImage(url,false); } catch { continue; }
      }
      if (quality.check(work,image.naturalWidth,image.naturalHeight).ok) return image;
    }
    throw Error('No suitable artwork image');
  }
  function candidates() {
    const options=[...works.values()].filter(work=>work.id!==current &&
      !(rejected.get(work.id)>Date.now()) && (bundled.has(work.id)||quality.known(work)));

    const lastProvider=works.get(current)?.provider;
    const ranked=options.map(work=>({work,rank:
      (!current && work.id === previousOpening ? -32 : 0) + (!seen.has(work.id)?8:0) +
      (!seedIds.has(work.id)?5:bundled.has(work.id)?3:0) + (work.provider!==lastProvider?2:0) + Math.random()}));
    return ranked.sort((a,b)=>b.rank-a.rank).map(item=>item.work);
  }
  // Let a displayed painting advance the existing tagline fade. A paused painting holds its phrase.
  const endings = document.querySelector('.signature-endings');
  let phraseStep = -1, phraseTimer = 0, phraseAnimations = [], phraseDrift;
  function releaseTagline() {
    clearTimeout(phraseTimer);
    phraseDrift?.cancel();
    for (const animation of phraseAnimations) animation.play();
    phraseAnimations = [];
    phraseStep = -1;
    if (endings) delete endings.dataset.artPhrase;
  }
  function cueTagline() {
    if (!endings) return;
    clearTimeout(phraseTimer);
    const steps = endings.querySelectorAll('.signature-opening,.signature-objects em').length;
    phraseStep++;
    endings.dataset.artPhrase = String(phraseStep % steps);
    if (motion.matches) return;
    phraseAnimations = endings.getAnimations({subtree:true}).filter(animation =>
      ['signature-ending','signature-verb','signature-width'].includes(animation.animationName));
    if (!phraseAnimations.length) return;
    const cycle = phraseAnimations[0].effect.getComputedTiming().duration;
    const span = cycle / steps;
    const target = phraseStep * span;
    // Leave the sketch-to-vessel accent time to settle after the text becomes visible.
    const holdAt = target + 2000;
    function hold() {
      for (const animation of phraseAnimations) {
        animation.pause();
        animation.currentTime = holdAt;
      }
    }
    if (!phraseStep) {hold();return;}
    const fadeStart = target - cycle * .06;
    phraseDrift?.cancel();
    phraseDrift = endings.closest('.summary').animate([
      {transform:'translateY(0)', easing:'ease-in-out'},
      {transform:'translateY(-2px)', offset:.5, easing:'ease-in-out'},
      {transform:'translateY(0)'}
    ], target - fadeStart);
    for (const animation of phraseAnimations) {
      animation.currentTime = fadeStart;
      animation.play();
    }
    phraseTimer = setTimeout(hold, holdAt - fadeStart);
  }
  const fades = new Set();
  function displayPainting(image) {
    const previous = wall.lastElementChild;
    wall.append(image);
    if (motion.matches) {
      previous?.remove();
      return;
    }
    const transition = image.animate([{opacity:0},{opacity:1}], {
      duration:previous ? 1450 : 550, easing:'cubic-bezier(.42,0,.25,1)'
    });
    fades.add(transition);
    transition.onfinish = () => {
      previous?.remove();
      fades.delete(transition);
    };
  }
  async function show(options = candidates()) {
    const run=++serial;
    busy=true;clearTimeout(timer);
    try {

      for (const work of options) {
        if(run!==serial || !active()) return;
        try {
          const image=await imageFor(work);
          if(run!==serial || !active()) return;
          ctx.drawImage(image,0,0,96,96);
          try { pixels=ctx.getImageData(0,0,96,96).data; }
          catch {
            canvas.width=96; pixels=null;
            for(const el of [...panels,...labels]) {
              const target=el.matches('.summary b')?el.parentElement:el;
              if(target.matches('.signature .summary'))target.style.removeProperty('--signature-backdrop');
              setInk(target,true);
              if(panels.includes(el))target.style.setProperty('--art-glass','rgba(0,0,0,.68)');
            }
          }
          imageRatio=image.naturalWidth/image.naturalHeight;
          displayPainting(image);wall.dataset.artId=work.id;
          cueTagline();
          credit.href=work.source;credit.title=[work.title,work.artist,work.license].filter(Boolean).join(' · ');
          credit.querySelector('b').textContent=work.title;
          credit.querySelector('span').textContent=[work.artist,work.date,work.collection].filter(Boolean).join(' · ');
          if (!current) save('opening',work.id);
          current=work.id;
          if(options.every(item=>seen.has(item.id))) seen.clear();
          seen.add(current);save('seen',[...seen].slice(-500));adapt();
          return;
        } catch {
          if(run!==serial || !active()) return;
          rejected.set(work.id,Date.now()+90000);
        }
      }
    } finally {
      if(run===serial) {busy=false;schedule();}
    }
  }
  async function showOpening() {
    // More candidates can arrive while an earlier batch is trying its images.
    while (!current && !busy && active() && !document.hidden) {
      const fresh = candidates().filter(work => !seedIds.has(work.id) &&
        (work.id !== previousOpening || scanFinished));
      if (!fresh.length) return;
      const version = serial + 1;
      await show(fresh);
      if (serial !== version) return;
    }
  }
  function next() {
    if (busy || !active()) return;
    discover();
    if (current) show();
    else showOpening();
  }
  function openPlayback(playOnOpen) {
    playbackOpened = true;
    serial++;
    busy = false;
    paused = !playOnOpen;
    caption.querySelector('[data-art-next]').addEventListener('click',next);
    play.addEventListener('click',()=>{paused=!paused;save('paused',paused);if(paused&&busy){serial++;busy=false;}schedule();});
    schedule();
    if (paused || !current) next();
  }
  function sync() {
    if (!active()) releaseTagline();
    else if (current && phraseStep < 0) cueTagline();
    if(!active()||document.hidden){serial++;busy=false;clearTimeout(timer);return;}
    if(!current && !busy) showOpening();
    else {schedule();queueAdapt();}
    discover();
  }
  motion.addEventListener('change',e=>{if(e.matches){phraseDrift?.cancel();for(const fade of fades)fade.finish();}if(playbackOpened) paused=e.matches;save('paused',paused);sync();});
  window.addEventListener('scroll',queueAdapt,{passive:true});
  window.addEventListener('resize',queueAdapt);
  document.fonts.ready.then(queueAdapt);
  document.addEventListener('visibilitychange',sync);
  new MutationObserver(sync).observe(root,{attributes:true,attributeFilter:['data-theme']});
  window.addEventListener('online', () => { lastScan=0; sync(); });
  sync();
  return {openPlayback};
}
