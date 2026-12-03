/* FERVOR / Art wallpaper selection: fit and pixel-density rules.
 * Image geometry is verified at decode-time, never inferred from a JPEG URL.
 * No image is promoted to wallpaper unless it meets the policy for this screen.
 */
(()=>{'use strict';
 const badMedia=/(?:sculptur|statu(?:e|ette)|figurine|ceramic|pottery|vase|vessel|bronze|metalwork|jewell?ery|necklace|mask\b|coin\b|armor|armour|weapon|\bbust\b|\brelief\b|\bcarving\b)/i;
 const quality={
  dpr:()=>Math.min(2.5,Math.max(1,window.devicePixelRatio||1)),
  viewport:()=>({w:Math.max(1,window.innerWidth),h:Math.max(1,window.innerHeight)}),
  excluded(art){return !art.wallpaperSafe&&badMedia.test([art.medium,art.type,art.classification].filter(Boolean).join(' '));},
  crop(aspect,vw=window.innerWidth,vh=window.innerHeight){const screen=vw/Math.max(1,vh);return Math.min(aspect/screen,screen/aspect);},
  check(art,width,height,vw=window.innerWidth,vh=window.innerHeight,dpr=quality.dpr()){
   if(quality.excluded(art))return {ok:false,reason:'Object photography is excluded from wallpapers'};
   if(!(width>0&&height>0))return {ok:false,reason:'Missing image dimensions'};
   const crop=quality.crop(width/height,vw,vh),minCrop=vw<700?.57:.69;
   if(crop<minCrop)return {ok:false,reason:'Composition does not fit the screen',crop};
   const pixelDensity=Math.min(width/Math.max(1,vw),height/Math.max(1,vh));
   if(pixelDensity<(vw<700?1.12:1.08))return {ok:false,reason:'Artwork is below display resolution',pixelDensity};
   return {ok:true,reason:'HD image',crop,pixelDensity};
  },
  known(art,vw=window.innerWidth,vh=window.innerHeight,dpr=quality.dpr()){
   if(quality.excluded(art))return false;
   const width=Number(art.imageWidth)||0,height=Number(art.imageHeight)||0,aspect=Number(art.aspect)||(width&&height?width/height:0);
   const cap=Number(art.maxServedWidth)||0;
   if(cap&&cap<vw*1.08)return false;
   if(aspect&&quality.crop(aspect,vw,vh)<(vw<700?.57:.69))return false;
   if(width&&height&&!quality.check(art,width,height,vw,vh,dpr).ok)return false;
   return true;
  },
  requestedWidth(art,fullscreen=false){const {w,h}=quality.viewport(),aspect=Number(art.aspect)||w/h;
   const pixels=Math.ceil(Math.max(w,h*aspect)*quality.dpr()*(fullscreen?1.2:1.09));
   return Math.max(fullscreen?3000:1800,Math.min(fullscreen?6000:4700,Math.ceil(pixels/200)*200));
  }
 };
 window.FervorArtQuality=quality;
})();

/* Company wallpaper. Studio supplies the museum records and open-access filters at build time. */
(() => {
  'use strict';
  const artwork=(id,title,artist,date,collection,image,source,context,topic='European painting')=>({
 id:'aic:'+id,title,artist,date,collection,src:`https://www.artic.edu/iiif/2/${image}/full/1686,/0/default.jpg`,
 full:`https://www.artic.edu/iiif/2/${image}/full/1686,/0/default.jpg`,
 fallback:`https://www.artic.edu/iiif/2/${image}/full/1200,/0/default.jpg`,maxServedWidth:1686,source:source,context:context,topic:topic,
 medium:'Painting',provider:'Art Institute of Chicago',license:'Public-domain artwork; museum image terms apply.'});
const FEATURED_ID='cma:1970.162:featured';
const FEATURED_BACKUP='met:436535';
const SEEDS=[
 {id:FEATURED_ID,title:'A Home in the Wilderness',artist:'Sanford Robinson Gifford',date:'1866',collection:'Cleveland Museum of Art',
  src:'https://openaccess-cdn.clevelandart.org/1970.162/1970.162_print.jpg',
  full:'https://openaccess-cdn.clevelandart.org/1970.162/1970.162_print.jpg',
  fallback:'https://openaccess-cdn.clevelandart.org/1970.162/1970.162_print.jpg',
  source:'https://www.clevelandart.org/art/1970.162',
  context:'Gifford depicts Mount Hayes reflected in a still lake at sunset. A cabin, cleared land and an arriving canoe place human activity within the broad mountain landscape.',
  topic:'American landscape painting',styles:['Hudson River School'],medium:'Oil on canvas',type:'Painting',provider:'Cleveland Museum of Art',
  imageWidth:3400,imageHeight:1910,aspect:3400/1910,dimensions:'Unframed: 76.8 × 135.7 cm',license:'CC0',wallpaperSafe:true},
 artwork(27992,'A Sunday on La Grande Jatte — 1884','Georges Seurat','1884–1886','Art Institute of Chicago','2d484387-2509-5e8e-2c43-22f9981972eb','https://www.artic.edu/artworks/27992/a-sunday-on-la-grande-jatte-1884','Seurat arranged individual touches of color into a measured riverside composition.','European painting'),
 artwork(28560,'The Bedroom','Vincent van Gogh','1889','Art Institute of Chicago','6644829f-f292-c5c4-a73c-0356a6fdbf0d','https://www.artic.edu/artworks/28560/the-bedroom','The artist represents the bedroom in his Yellow House at Arles through forceful contours and expressive color.','European painting'),
 artwork(111442,'The Child’s Bath','Mary Cassatt','1893','Art Institute of Chicago','c418c213-c246-1883-cd09-ca8496c69c9a','https://www.artic.edu/artworks/111442/the-childs-bath','Cassatt depicts the intimate act of bathing a child from an elevated viewpoint.','North American painting'),
 {id:'met:436535',title:'Wheat Field with Cypresses',artist:'Vincent van Gogh',date:'1889',collection:'The Metropolitan Museum of Art',
  src:'https://images.metmuseum.org/CRDImages/ep/web-large/DT1567.jpg',full:'https://images.metmuseum.org/CRDImages/ep/original/DT1567.jpg',
  fallback:'https://images.metmuseum.org/CRDImages/ep/web-large/DT1567.jpg',source:'https://www.metmuseum.org/art/collection/search/436535',
  context:'Van Gogh painted this landscape in Saint-Rémy; its cypress, sky, and wheat field are rendered with directional brushwork.',
  topic:'European painting',genre:'Landscape',styles:['Post-Impressionism'],medium:'Oil painting',provider:'The Metropolitan Museum of Art',license:'Public domain (Met Open Access)'}
];

const FLAT_MEDIUM=/\b(?:paintings?|painted canvas|oil on|acrylic on|tempera|gouache|watercolou?rs?|pastel drawing|drawings?|sketch(?:es)?|etchings?|engravings?|lithographs?|woodblock|woodcuts?|screenprints?|screen print|printmaking|intaglio|fresco(?:es)?|illuminat(?:ed|ion)|manuscript page|graphic art|ink on paper|hanging scroll|screen painting|photogravure|linocut|monotype|aquatint|fine art print|prints?)\b/i;
const OBJECT_MEDIUM=/\b(?:sculptur(?:es?|al)|statues?|statuettes?|figurines?|ceramics?|pottery|vases?|vessels?|bowls?|jars?|jugs?|teapots?|earthenware|porcelain|stoneware|bronze|metalwork|jewell?ery|necklace|mask|coin|armor|armour|weapon|bust|carvings?|reliefs?|furniture|costume|garment|dress|rug|carpet|tapestry|fabric|textile|photographs?|photography|installation|decorative arts|plate|ornament|figurative object|object\b)\b/i;
function excludedArtwork(item){
 const labels=[item?.provider,item?.collection].filter(Boolean).join(' ');
 return /^commons:/i.test(String(item?.id||''))||/wikimedia|wikicommons/i.test(labels)||excludedArtworkURL(item?.source)||excludedArtworkURL(item?.src);
}
function excludedArtworkURL(value){try{return /(^|\.)wikimedia\.org$/i.test(new URL(value).hostname);}catch(_){return false;}}
function paintingEvidence(item){
 if(excludedArtwork(item))return false;
 if(item?.wallpaperSafe===true)return true; // Explicitly curated seeds only.
 const fields=[item?.medium,item?.type,item?.classification].filter(Boolean).join(' ');
 return Boolean(FLAT_MEDIUM.test(fields)&&!OBJECT_MEDIUM.test(fields));
}

function safeUrl(str){try{const u=new URL(str);return u.protocol==='https:'&&!excludedArtworkURL(u.href)?u.href:'';}catch(_){return '';}}
function plain(text){return String(text||'').replace(/<[^>]*>/g,' ').replace(/&nbsp;|&#160;/gi,' ').replace(/&amp;/gi,'&').replace(/&lt;/gi,'<').replace(/&gt;/gi,'>').replace(/\s+/g,' ').trim().slice(0,1500);}
function sourceText(text){
 if(typeof text!=='string'||!text.trim())return '';
 const doc=new DOMParser().parseFromString(text.replace(/<\/?(?:p|div|li|br)\b[^>]*>/gi,'\n'),'text/html');
 doc.querySelectorAll('script,style,template').forEach(element=>element.remove());
 return (doc.body.textContent||'').replace(/\r\n?/g,'\n').replace(/[^\S\n]+/g,' ')
  .replace(/ *\n */g,'\n').replace(/\n{3,}/g,'\n\n').trim();
}
function getArtist(item){const c=item.creators;return Array.isArray(c)&&c.length?(c[0].description||c[0].name||'Unknown artist'):(item.tombstone?.split('\n')[1]||'Artist not identified');}
function workDimensions(item){
 const value=item?.measurements||item?.dimensions;
 if(typeof value==='string'){
  const parts=value.split(';').map(part=>plain(part)).filter(Boolean);
  const unframed=parts.find(part=>/^unframed\s*:/i.test(part));
  return (unframed||parts.join(' · ')).slice(0,600);
 }
 if(!value||typeof value!=='object')return '';
 return Object.entries(value).filter(([,entry])=>typeof entry==='string'&&entry.trim())
  .sort(([a],[b])=>Number(/unframed|overall|sheet/i.test(b))-Number(/unframed|overall|sheet/i.test(a)))
  .map(([label,entry])=>/^\d+$/.test(label)?plain(entry):plain(label[0].toUpperCase()+label.slice(1).replaceAll('_',' '))+' '+plain(entry))
  .join(' · ').slice(0,600);
}
function fromCleveland(item,topic){
 if(!item||item.share_license_status!=='CC0')return null;
 if(!paintingEvidence({medium:item.type,type:item.type,classification:item.technique}))return null;
 const images=item.images||{},src=safeUrl(images.print?.url||images.web?.url);
 if(!src)return null;
 const full=safeUrl(images.full?.url)||src;const fallback=safeUrl(images.web?.url)||src;
 const artist=getArtist(item),culture=Array.isArray(item.culture)?item.culture.join(', '):(item.culture||'');
 const context=plain(item.description||item.fun_fact||item.tombstone||'Explore the museum catalog for further historical and material context.');
 return {id:'cma:'+item.id,title:plain(item.title)||'Untitled',artist:plain(artist),date:plain(item.creation_date||item.date_text||''),collection:'Cleveland Museum of Art',
 src,full,fallback,thumb:safeUrl(images.web?.url)||fallback,source:safeUrl(item.url)||`https://www.clevelandart.org/art/${encodeURIComponent(item.accession_number||'')}`,
 context,sourceDescription:sourceText(item.description),dimensions:workDimensions(item),topic,culture:plain(culture),medium:plain(item.type||item.technique||''),provider:'Cleveland Museum of Art',license:'CC0',
 pixels:images.print?.width&&images.print?.height?`${images.print.width} × ${images.print.height}`:'',
  imageWidth:images.print?.width||images.web?.width||null,imageHeight:images.print?.height||images.web?.height||null,
  aspect:images.print?.width&&images.print?.height?images.print.width/images.print.height:(images.web?.width&&images.web?.height?images.web.width/images.web.height:null)};
}
/* Museum adapters accept only publicly licensed artwork records and real image URLs. */
function fromMet(item,topic){
 if(!item||item.isPublicDomain!==true||!paintingEvidence({medium:item.medium,type:item.objectName,classification:item.classification}))return null;
 const full=safeUrl(item.primaryImage),src=full;
 if(!full||!src)return null;
 const name=plain(item.artistDisplayName||item.culture||'Artist not identified');
 return {id:'met:'+item.objectID,title:plain(item.title)||'Untitled',artist:name,
  date:plain(item.objectDate||''),collection:'The Metropolitan Museum of Art',src,full,fallback:full,
  source:safeUrl(item.objectURL)||`https://www.metmuseum.org/art/collection/search/${item.objectID}`,
  context:plain(item.objectName?`${item.objectName}. ${item.medium||''} ${item.department||''}`:'Explore the Metropolitan Museum catalog for this artwork.'),
  sourceDescription:sourceText(item.description),dimensions:workDimensions(item),topic,culture:plain(item.culture||item.period||''),medium:plain(item.medium||item.classification||''),type:plain(item.classification||''),
  provider:'The Metropolitan Museum of Art',license:'Public domain (Met Open Access)'};
}
function fromChicago(item,topic,iiif){
 if(!item||item.is_public_domain!==true||!item.image_id||!paintingEvidence({medium:item.medium_display,type:item.artwork_type_title}))return null;
 const base=safeUrl(iiif)||'https://www.artic.edu/iiif/2',image=encodeURIComponent(item.image_id);
 const path=`${base.replace(/\/$/,'')}/${image}/full/`;
 return {id:'aic:'+item.id,title:plain(item.title)||'Untitled',artist:plain(item.artist_title||'Artist not identified'),
  date:plain(item.date_display||''),collection:'Art Institute of Chicago',
  src:path+'1686,/0/default.jpg',full:path+'1686,/0/default.jpg',fallback:path+'1200,/0/default.jpg',
  maxServedWidth:1686,
  source:`https://www.artic.edu/artworks/${item.id}`,context:plain(item.short_description||item.description||'The museum record contains further information about this work.'),
  sourceDescription:sourceText(item.description||item.short_description),dimensions:workDimensions(item),topic,culture:plain(item.place_of_origin||''),medium:plain(item.artwork_type_title||item.medium_display||''),type:plain(item.artwork_type_title||''),
  styles:Array.isArray(item.style_titles)?item.style_titles.map(plain).filter(Boolean):[],provider:'Art Institute of Chicago',license:'Public-domain artwork; museum image terms apply.'};
}

async function fetchCleveland(topic,q){
 const params=new URLSearchParams({q,has_image:'1',limit:'100',skip:String(((scanRound-1)%8)*35)});
 const data=await getJSON(`https://openaccess-api.clevelandart.org/api/artworks/?${params.toString()}&cc0`);
 const works=(data.data||[]).map(x=>fromCleveland(x,topic)).filter(x=>x&&quality.known(x));
 const seen=new Set();return works.filter(x=>{const key=x.artist+'|'+x.title;if(seen.has(key))return false;seen.add(key);return true;}).slice(0,18);
}
async function fetchChicago(topic,q){
 const params=new URLSearchParams({q,page:String(1+(scanRound-1)%6),limit:'60',fields:'id,title,artist_title,date_display,image_id,is_public_domain,artwork_type_title,place_of_origin,short_description,description,style_titles,dimensions,medium_display'});
 params.set('query[term][is_public_domain]','true');
 const data=await getJSON(`https://api.artic.edu/api/v1/artworks/search?${params}`);
 const seen=new Set(),list=[];
 for(const item of data.data||[]){const work=fromChicago(item,topic,data.config?.iiif_url);if(!work||!quality.known(work)||seen.has(work.artist))continue;
  seen.add(work.artist);list.push(work);if(list.length===18)break;}
 return list;
}
async function fetchMet(topic,q){
 /* Since October 2026 use the paginated Met v1.1 endpoint (not the retired v1 search). */
 const params=new URLSearchParams({q,hasImages:'true',limit:'32',offset:String(((scanRound-1)%5)*24)});
 const found=await getJSON(`https://collectionapi.metmuseum.org/public/collection/v1.1/search?${params}`);
 const ids=(found.objectIDs||[]).slice(0,21),works=[],seen=new Set();
 /* Limit object detail requests to batches of three. Slow or unavailable images
    cannot stall all other providers for an unbounded number of serial timeouts. */
 for(let i=0;i<ids.length&&works.length<8;i+=3){
  const results=await Promise.allSettled(ids.slice(i,i+3).map(id=>
   getJSON(`https://collectionapi.metmuseum.org/public/collection/v1/objects/${encodeURIComponent(id)}`,3900)));
  for(const result of results){
   if(result.status!=='fulfilled')continue;
   const item=fromMet(result.value,topic);if(item&&quality.known(item)&&!seen.has(item.artist+'|'+item.title)){works.push(item);seen.add(item.artist+'|'+item.title);}
   if(works.length>=8)break;
  }
 }
 return works;
}

  const quality = window.FervorArtQuality;
  const root = document.documentElement;
  const wall = document.getElementById('wallpaper');
  const caption = document.querySelector('.art-caption');
  const credit = caption.querySelector('.art-credit');
  const play = caption.querySelector('[data-art-play]');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const interval = 15000;
  const storageKey = 'fv-company-art-v1';
  function read(key, fallback) {
    try { return JSON.parse(sessionStorage.getItem(storageKey + key)) ?? fallback; }
    catch { return fallback; }
  }
  function save(key, value) {
    try { sessionStorage.setItem(storageKey + key, JSON.stringify(value)); } catch {}
  }
  const curated = [SEEDS[0], SEEDS[1], SEEDS.find(work => work.id === FEATURED_BACKUP), ...SEEDS.slice(2,4)];
  const works = [...curated];
  const bundled = new Map([
    [FEATURED_ID, getComputedStyle(wall).backgroundImage.slice(5,-2)],
    ['aic:27992', 'seurat-grande-jatte.jpg'],
    [FEATURED_BACKUP, 'wheat-field-cypresses.jpg']
  ]);
  const cached = read('catalog', []);
  const allowed = work => /^(cma|aic|met):/.test(work?.id) && safeUrl(work.source) && safeUrl(work.src);
  function addWorks(items) {
    const ids = new Set(works.map(work => work.id));
    for (const work of items) {
      if (!allowed(work) || ids.has(work.id)) continue;
      works.push(work);
      ids.add(work.id);
    }
  }
  if (Array.isArray(cached)) addWorks(cached);
  let remainingRequests = 10;
  const scanRound = 1 + Math.floor(Math.random()*6);
  const active = () => root.dataset.theme === 'art';
  async function getJSON(url, timeout=5000) {
    if (!active() || !remainingRequests) throw Error('Discovery paused');
    remainingRequests--;
    const result = await fetch(url, {signal:AbortSignal.timeout(timeout),headers:{Accept:'application/json'}});
    if (!result.ok) throw Error('Museum request unavailable');
    return result.json();
  }
  let discovering = false;
  async function discover() {
    if (discovering || cached.length || !remainingRequests) return;
    discovering = true;
    const topic = innerWidth < 700 ? 'portrait painting' : 'landscape painting';
    const results = await Promise.allSettled([fetchCleveland(topic,topic),fetchChicago(topic,topic),fetchMet(topic,topic)]);
    // Interleave providers so a long response from one museum does not dominate playback.
    const lists = results.map(result => result.status === 'fulfilled' ? result.value : []);
    for (let i=0; lists.some(list => i<list.length); i++) addWorks(lists.flatMap(list => list.slice(i,i+1)));
    save('catalog', works.slice(curated.length));
  }

  const panels = [...document.querySelectorAll('.section > .wrap')];
  const labels = [...document.querySelectorAll('.masthead summary,.masthead nav > a,#theme,#fv-radio,.summary b,.byline,.hero-base .art-caption')];
  const footer = document.querySelector('footer');
  const canvas = document.createElement('canvas');
  canvas.width = 96; canvas.height = 96;
  const ctx = canvas.getContext('2d',{willReadFrequently:true});
  let pixels, imageRatio=1, frame=0;
  const linear = Array.from({length:256},(_,i) => {
    const value=i/255; return value<=.04045 ? value/12.92 : ((value+.055)/1.055)**2.4;
  });
  const luminance = (r,g,b) => .2126*linear[r]+.7152*linear[g]+.0722*linear[b];
  function brightness(rect) {
    const w=Math.max(innerWidth,innerHeight*imageRatio), h=w/imageRatio;
    const left=Math.max(0,rect.left),right=Math.min(innerWidth,rect.right);
    const top=Math.max(0,rect.top),bottom=Math.min(innerHeight,rect.bottom);
    const samples=[];
    for(let y=0;y<6;y++) for(let x=0;x<12;x++) {
      const px=left+(x+.5)*(right-left)/12, py=top+(y+.5)*(bottom-top)/6;
      const sx=Math.min(95,Math.max(0,Math.floor((px+(w-innerWidth)/2)*96/w)));
      const sy=Math.min(95,Math.max(0,Math.floor((py+(h-innerHeight)/2)*96/h)));
      const i=4*(sy*96+sx);
      samples.push(luminance(pixels[i],pixels[i+1],pixels[i+2]));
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
    const lightText=blackTint+(panel.dataset.artInk==='light'?-.08:.02)<whiteTint;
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
      let lightText;
      if (over) lightText=over.panel.dataset.artInk==='light';
      else if (y>=footerTop) lightText=true;
      else {
        const l=brightness(rect);
        lightText=1.05/(l[60]+.05)>(l[11]+.05)/(.0052+.05);
      }
      setInk(el.matches('.summary b')?el.parentElement:el,lightText);
    }
  }
  function queueAdapt() { if(active()&&!frame) frame=requestAnimationFrame(adapt); }

  let current=-1, serial=0, timer=0, busy=false;
  let paused=read('paused',motion.matches);
  const rejected=new Set();
  function schedule() {
    clearTimeout(timer);
    const label=paused?'Play artwork slideshow':'Pause artwork slideshow';
    play.setAttribute('aria-label',label);
    play.title=label;
    play.querySelector('path').setAttribute('d',paused?'m5 3 7 5-7 5z':'M5 3v10M11 3v10');
    if (active() && !document.hidden && !paused && !busy) timer=setTimeout(next,interval);
  }
  function loadImage(url) {
    return new Promise((resolve,reject)=>{
      const image=new Image();
      let timeout;
      const done=ok=>{
        clearTimeout(timeout);image.onload=image.onerror=null;
        if (ok) resolve(image);
        else {image.removeAttribute('src');reject(Error('Artwork unavailable'));}
      };
      image.alt='';image.decoding='async';
      if (/^https?:/.test(url)) image.crossOrigin='anonymous';
      image.onload=()=>done(true);image.onerror=()=>done(false);
      timeout=setTimeout(()=>done(false),5000);
      image.src=url;
    });
  }
  async function show(start) {
    const run=++serial;
    busy=true;clearTimeout(timer);
    try {
      for (let i=0;i<works.length;i++) {
        const index=(start+i)%works.length, work=works[index];
        if (rejected.has(work.id) || (index===current&&works.length>1)) continue;
        try {
          const image=await loadImage(bundled.get(work.id)||work.src);
          if(run!==serial||!active()) return;
          if(!bundled.has(work.id)&&!quality.check(work,image.naturalWidth,image.naturalHeight).ok) continue;
          ctx.drawImage(image,0,0,96,96);
          let nextPixels;
          try { nextPixels=ctx.getImageData(0,0,96,96).data; }
          catch(error) {canvas.width=96; if(location.protocol!=='file:') throw error;}
          pixels=nextPixels;imageRatio=image.naturalWidth/image.naturalHeight;
          wall.replaceChildren(image);wall.dataset.artId=work.id;
          credit.href=work.source;credit.title=[work.title,work.artist,work.license].filter(Boolean).join(' · ');
          credit.querySelector('b').textContent=work.title;
          credit.querySelector('span').textContent=[work.artist,work.date,work.collection].filter(Boolean).join(' · ');
          current=index;save('current',work.id);adapt();
          return;
        } catch {
          if(run!==serial || !active()) return;
          rejected.add(work.id);
        }
      }
    } finally {
      if(run===serial) {busy=false;schedule();}
    }
  }
  function next() { if(!busy && active()) show((current+1)%works.length); }
  caption.querySelector('[data-art-next]').addEventListener('click',next);
  play.addEventListener('click',()=>{paused=!paused;save('paused',paused);if(paused&&busy){serial++;busy=false;}schedule();});
  function sync() {
    if(!active()||document.hidden){serial++;busy=false;clearTimeout(timer);return;}
    if(current<0) show(Math.max(0,works.findIndex(w=>w.id===read('current',FEATURED_ID))));
    else {schedule();queueAdapt();}
    discover();
  }
  motion.addEventListener('change',e=>{paused=e.matches;save('paused',paused);sync();});
  window.addEventListener('scroll',queueAdapt,{passive:true});
  window.addEventListener('resize',queueAdapt);
  document.fonts.ready.then(queueAdapt);
  document.addEventListener('visibilitychange',sync);
  new MutationObserver(sync).observe(root,{attributes:true,attributeFilter:['data-theme']});
  sync();
})();
