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

/* Browsing and rotation share the same catalog identity and filters. */
(() => {
 const fold=text=>String(text||'').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
 function identity(art){
  const title=fold(art.title),artist=fold(String(art.artist||'').split(/\s*\(|[,;]\s*\d{4}/)[0]);
  if(title&&!/^untitled$/.test(title)&&artist&&!/^(unknown|anonymous|artist not)/.test(artist))return title+'|'+artist;
  return art.source||art.id;
 }
 function unique(items){
  const used=new Set();
  return items.filter(art=>{const key=identity(art);if(used.has(key))return false;used.add(key);return true;});
 }
 const genres=[
  ['Still life',/\bstill life\b/i],['Seascape',/seascape|marine painting|harbou?r|shipwreck|ocean view|coastal view/i],
  ['Portrait',/\bportrait|self portrait|head study|bust length/i],['Landscape',/landscape|mountain|horizon|riverside|view of|waterfall/i],
  ['Botanical & animals',/botanical|bird painting|flower study|animal study|wildlife/i],
  ['Figure & everyday life',/figure|genre painting|interior|everyday life|bathers/i],
  ['Religion & mythology',/religious|mythology|madonna|buddha|saint\b|deity|illuminated manuscript/i],
  ['Abstract',/abstract|nonobjective|geometric abstraction/i]
 ];
 const styles=[
  ['Post-Impressionism',/post[- ]impressionis/i],['Impressionism',/\bimpressionis/i],['Pointillism',/pointillis|neo[- ]impressionis/i],
  ['Renaissance',/renaissance/i],['Baroque',/baroque/i],['Ukiyo-e',/ukiyo[- ]?e|japanese.*woodblock/i],
  ['Mughal painting',/mughal/i],['Persian miniature',/persian miniature/i],['Ink painting',/ink painting|ink wash/i],
  ['Romanticism',/romanticism/i],['Realism',/\brealism\b/i],['Cubism',/cubi(?:sm|st)/i],['Expressionism',/expressionis/i],['Fauvism',/fauvis|fauve/i],['Surrealism',/surrealis/i],['Modernism',/modernism|modern art/i]
 ];
 function labels(art){
  const text=[art.title,art.topic,art.medium,art.context,art.culture].filter(Boolean).join(' ');
  const names=(array,limit)=>array.filter(x=>x[1].test(text)).slice(0,limit).map(x=>x[0]);
  const museumStyles=Array.isArray(art.styles)?art.styles.filter(x=>typeof x==='string'&&x.trim()):[];
  const g=typeof art.genre==='string'&&art.genre?[art.genre]:
   /\b(?:abstract|nonobjective)\b/i.test(art.title)?['Abstract']:names(genres,1);
  return {genre:g[0]||'Other subjects',styles:museumStyles.length?museumStyles:names(styles,2)};
 }
 // Use creation dates only. Acquisition and image-upload years are not artwork dates.
 function years(art){
  const start=art.year??art.startYear,end=art.endYear??start;
  if(start!==undefined&&start!==null&&start!==''&&Number.isFinite(Number(start))){
   const a=Number(start),b=Number(end);return {start:Math.min(a,b),end:Math.max(a,b)};
  }
  const date=String(art.date||'').trim();if(!date||/^(?:n\.?\s*d\.?|undated|unknown|not dated)$/i.test(date))return null;
  const iso=date.match(/^(\d{4})-\d{2}-\d{2}(?:[T\s]|$)/);if(iso)return {start:+iso[1],end:+iso[1]};
  const bce=/\b(?:b\.?c\.?e?\.?|before common era)\b/i.test(date);
  const century=date.match(/(\d{1,2})(?:st|nd|rd|th)(?:\s*[–—-]\s*(?:early\s+|mid\s+|late\s+)?(\d{1,2})(?:st|nd|rd|th))?\s+centur(?:y|ies)/i);
  if(century){
   const first=+century[1],last=+(century[2]||century[1]);
   let a=(Math.min(first,last)-1)*100,b=Math.max(first,last)*100-1;
   if(!century[2]){if(/\bearly\b/i.test(date))b=a+32;else if(/\blate\b/i.test(date))a+=67;else if(/\bmid\b/i.test(date)){a+=33;b=a+33;}}
   return bce?{start:-b-1,end:-a-1}:{start:a,end:b};
  }
  const decade=date.match(/\b(\d{3,4})s\b/);if(decade){const a=+decade[1];return bce?{start:-(a+9),end:-a}:{start:a,end:a+9};}
  const range=date.match(/(?:^|[^\d])(\d{1,4})\s*[–—\/-]\s*(\d{1,4})(?!\d)/);
  if(range){let a=+range[1],b=+range[2];if(range[2].length<range[1].length){const power=10**range[2].length;b=Math.floor(a/power)*power+b;if(b<a&&!bce)b+=power;}
   if(bce){a=-a;b=-b;}return {start:Math.min(a,b),end:Math.max(a,b)};}
  const exact=date.match(/(?:^|[^\d])(\d{1,4})(?!\d)/);if(!exact)return null;
  const year=(bce?-1:1)*+exact[1];return {start:year,end:year};
 }
 function inPeriod(art,period){
  if(!period)return true;const range=years(art);if(!range)return period==='undated';
  if(period==='2000+')return range.start>=2000;
  if(period==='before-1900')return range.end<1900;
  if(period==='undated')return false;
  const bounds=period.match(/^(\d{4})-(\d{4})$/);return !!bounds&&range.start<=+bounds[2]&&range.end>=+bounds[1];
 }
 function matches(art,filters={}){
  const {genre,style,query,period}=filters;
  if(!inPeriod(art,period))return false;
  if(!genre&&!style&&!query)return true;
  const l=labels(art);
  if(genre&&genre!==l.genre)return false;
  if(style&&!l.styles.includes(style))return false;
  return !query||fold([art.title,art.artist,art.date,art.collection,l.genre,...l.styles].join(' ')).includes(fold(query));
 }
 function sorted(items,order){
  const list=items.slice();
  if(order==='recent')return list.reverse();
  if(order==='year-asc'||order==='year-desc')return list.sort((a,b)=>{
   const aa=years(a),bb=years(b);if(!aa||!bb)return aa?-1:bb?1:0;
   const ay=(aa.start+aa.end)/2,by=(bb.start+bb.end)/2;
   return (order==='year-desc'?by-ay:ay-by)||String(a.title||'').localeCompare(String(b.title||''));
  });
  if(order==='title'||order==='artist')return list.sort((a,b)=>String(a[order]||'').localeCompare(String(b[order]||''))||a.title.localeCompare(b.title));
  return list;
 }
 function unused(items,seen){return items.filter(art=>!seen.has(identity(art)));}
 function similarity(art,reference){
  if(!reference||identity(art)===identity(reference))return 0;
  const a=labels(art),b=labels(reference),same=(left,right)=>fold(left)&&fold(left)===fold(right);
  let points=0;
  if(same(art.artist,reference.artist)&&!/^(unknown|anonymous|artist not)/.test(fold(art.artist)))points+=8;
  if(a.genre!=='Other subjects'&&a.genre===b.genre)points+=3;
  if(a.styles.some(style=>b.styles.some(other=>same(style,other))))points+=5;
  else if(a.styles.length&&b.styles.length)points-=3;
  if(same(art.topic,reference.topic)&&fold(art.topic)!=='collection discovery')points+=2;
  if(same(art.medium,reference.medium))points+=1;
  if(same(art.culture,reference.culture))points+=1;
  return points;
 }
 function rank(items,references){
  const watched=new Set(references.map(identity));
  const scored=[];
  for(const art of items){
   if(watched.has(identity(art)))continue;
   let score=0,anchor=null,matches=0;
   for(const reference of references){
    const value=similarity(art,reference);if(value>=3)matches++;
    if(value>score){score=value;anchor=reference;}
   }
   if(score>=3)scored.push({art,anchor,score:score+Math.min(3,matches-1)*.6});
  }
  return scored.sort((a,b)=>b.score-a.score||a.art.title.localeCompare(b.art.title));
 }
 function diversify(results){
  const seen=new Map(),first=[],later=[];
  for(const item of results){
   const artist=fold(item.art.artist),count=seen.get(artist)||0;
   (count<2?first:later).push(item);
   seen.set(artist,count+1);
  }
  return first.concat(later);
 }
 const api={identity,unique,labels,years,inPeriod,matches,sorted,unused,similarity,rank,diversify};
 if(typeof module==='object')module.exports=api;else window.FervorArtIndex=api;
})();

/* Contemporary works are discovered from the retained museum providers.
   No external repository seed is eligible after its provider is removed. */
(()=>{const works=Object.freeze([]);if(typeof module==='object'&&module.exports)module.exports=works;else window.FervorContemporaryArt=works;})();

/* Shared by the Studio wallpaper browser and the company slideshow. */
(() => {
'use strict';
const quality=window.FervorArtQuality;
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
 artwork(111442,'The Child’s Bath','Mary Cassatt','1893','Art Institute of Chicago','3b885ae0-4d46-5fe4-d70a-00474827f02c','https://www.artic.edu/artworks/111442/the-childs-bath','Cassatt depicts the intimate act of bathing a child from an elevated viewpoint.','North American painting'),
 {id:'met:436535',title:'Wheat Field with Cypresses',artist:'Vincent van Gogh',date:'1889',collection:'The Metropolitan Museum of Art',
  src:'https://images.metmuseum.org/CRDImages/ep/web-large/DT1567.jpg',full:'https://images.metmuseum.org/CRDImages/ep/original/DT1567.jpg',
  fallback:'https://images.metmuseum.org/CRDImages/ep/web-large/DT1567.jpg',source:'https://www.metmuseum.org/art/collection/search/436535',
  context:'Van Gogh painted this landscape in Saint-Rémy; its cypress, sky, and wheat field are rendered with directional brushwork.',
  topic:'European painting',genre:'Landscape',styles:['Post-Impressionism'],medium:'Oil painting',provider:'The Metropolitan Museum of Art',license:'Public domain (Met Open Access)'}
];
/* Searches cover regions and forms, rather than simply expanding European names.
 * Result provenance is sourced from Cleveland's live catalog, never inferred from search terms.
 * Queries are discovery prompts, not automatic assertions about an object's origin. */
const TOPICS=[
 ['Japanese landscape prints','Japanese landscape woodblock'],['Japanese painting','Japanese painting'],
 ['Chinese landscape painting','Chinese landscape painting'],['Korean painting','Korean landscape'],
 ['Indian court painting','Indian painting'],['Mughal paintings','Mughal painting'],
 ['Persian miniature paintings','Persian painting'],['Ottoman illuminated pages','Ottoman manuscript painting'],
 ['African textile design','African textile'],['Ethiopian paintings','Ethiopian painting'],
 ['Egyptian wall painting','Egyptian wall painting'],['Andean tapestry','Peruvian textile'],
 ['Southeast Asian painting','Thai painting'],['Indonesian textiles','Indonesian textile'],
 ['South Asian paintings','Indian landscape'],['North American landscapes','American landscape painting'],
 ['European landscapes','landscape painting'],['European Baroque','Baroque landscape painting'],
 ['European Renaissance','Italian Renaissance painting'],['Dutch painting','Dutch landscape painting'],
 ['Seascapes','seascape painting'],['French landscape','French landscape painting'],
 ['Himalayan painting','Tibetan painting'],['East Asian folding screens','Japanese folding screen'],
 ['African woven art','woven textile'],['Oceanic textile','Oceanic textile'],
 ['American painting','American painting'],['Impressionist landscapes','Impressionist landscape'],
 ['Post-Impressionism','Post-Impressionism'],['Still life painting','still life with flowers painting'],
 ['Botanical drawing','botanical drawing'],['Romantic landscape','Romanticism landscape'],
 ['Contemporary abstract painting','contemporary abstract painting CC0'],['Modern abstract painting','abstract modernist painting'],['Italian figure study','Italian figure drawing']
];
const MOBILE_TOPICS=[
 ['Portrait paintings','portrait painting'],['Japanese vertical prints','Japanese portrait woodblock print'],
 ['Chinese figure scrolls','Chinese figure painting scroll'],['Indian miniature paintings','Indian court portrait painting'],
 ['Mughal illustrated pages','Mughal manuscript painting'],['Persian miniature pages','Persian miniature painting'],
 ['Korean ink paintings','Korean hanging scroll painting'],['Ethiopian icon paintings','Ethiopian painted icon'],
 ['African portrait paintings','African portrait painting'],['Mexican portrait paintings','Mexican portrait painting'],
 ['Illuminated manuscripts','illuminated manuscript page'],['Figure drawings','figure drawing art'],
 ['Japanese bird paintings','Japanese bird painting scroll'],['Baroque portraits','Baroque portrait painting'],
 ['Indian watercolor','Indian watercolor painting'],['Renaissance portrait','Renaissance portrait painting'],
 ['Andean paintings','Andean painting portrait'],['North American portraits','American portrait painting']
];
// A catalog result isn't wallpaper. Require positive evidence of a flat artwork.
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
function paintingTitle(title){
 // Open indexes describe uploaded images, not curated object classifications.
 // For wallpaper they must explicitly identify a painted work.
 return /\b(?:painting|painted|watercolou?r|gouache|fresco|tempera|oil on canvas|acrylic on|ink painting|mural painting)\b/i.test(String(title||''));
}
function flatTitle(title){
 const t=String(title||'').replace(/^File:/i,'');
 if(/(?:sculptur|statu(?:e|ette)|figurine|ceramic|vase|bowl|pottery|vessel|carving|museum gallery|exhibit|artist at work|photo of|poster mockup)/i.test(t))return false;
 return /\b(?:painting|watercolou?r|gouache|drawing|etching|engraving|lithograph|woodblock|woodcut|fresco|printmaking|illustration|illuminated manuscript|art print|oil on canvas)\b/i.test(t);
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
function fromMinneapolis(item){
 if(!item||item.rights_type!=='Public Domain'||item.image!=='valid'||item.Rights_Image_Display!=='Full')return null;
 const year=String(item.dated||''),id=Number(item.id),sourceDescription=sourceText(item.text);
 if(!Number.isSafeInteger(id)||!sourceDescription||
   !/\b(?:19\d\d|20\d\d|20th|21st)\b/.test(year+' '+(item.style||'')))return null;
 const type=plain(item.object_name||item.classification),classification=plain(item.classification),medium=plain(item.medium);
 if(!paintingEvidence({type,classification,medium}))return null;
 const folder=String(item.Cache_Location||'').split(/[/\\]/),rendition=String(item.Primary_RenditionNumber||'');
 if(folder.length!==4||!folder.every(part=>/^\d+$/.test(part))||Number(folder.at(-1))!==id||!/^mia_\d+\.jpe?g$/i.test(rendition))return null;
 const width=Number(item.image_width),height=Number(item.image_height);
 if(!(Math.min(width,height)>=900&&Math.max(width,height)>=1500))return null;
 const image='https://img.artsmia.org/web_objects_cache/'+folder.join('/')+'/'+rendition.replace(/\.jpe?g$/i,'');
 return {id:'mia:'+id,title:plain(item.title)||'Untitled',artist:plain(item.artist)||'Artist not identified',date:plain(year),
  collection:'Minneapolis Institute of Art',provider:'Minneapolis Institute of Art',source:'https://collections.artsmia.org/art/'+id,
  src:image+'_full.jpg',full:image+'_full.jpg',thumb:image+'_800.jpg',license:'Public Domain · Mia',
  context:sourceDescription,sourceDescription,dimensions:workDimensions({dimensions:item.dimension}),
  culture:plain(item.country||item.culture),medium,type,classification,topic:'Modern art',
  imageWidth:width,imageHeight:height,aspect:width/height};
}
function normalize(item){if(!item||typeof item.id!=='string'||!item.title||!safeUrl(item.src)||!paintingEvidence(item))return null;
 return {...item,src:safeUrl(item.src),full:safeUrl(item.full)||safeUrl(item.src),fallback:safeUrl(item.fallback)||safeUrl(item.src),thumb:safeUrl(item.thumb)||safeUrl(item.src),source:safeUrl(item.source)||'',topic:item.topic||'Collection discovery'};}
SEEDS.push(...(window.FervorContemporaryArt||[]));
function uniqueUrls(art,fullscreen=false){
 const urls=[];
 const chicago=(art.full||art.src||'').match(/^(https:\/\/[^/]+\/iiif\/2\/[^/]+)\/full\/[^/]+\/0\/default\.jpg/i);
 if(chicago){/* Chicago permits 1686px, 1200px and smaller fixed sizes, not arbitrary 3–5K requests. */
  urls.push(`${chicago[1]}/full/1686,/0/default.jpg`);}
 // The Met's web-large preview is not wallpaper quality. Ask for the original.
 if(art.provider==='The Metropolitan Museum of Art'){urls.push(art.full);if(fullscreen)urls.push(art.src,art.fallback);}
 else if(art.provider==='Cleveland Museum of Art'){
  urls.push(art.full,art.src,art.fallback);
 }else urls.push(fullscreen?art.full:art.src,art.full,art.src,art.fallback);
 return [...new Set(urls.map(safeUrl).filter(Boolean))];
}
async function getJSON(url,timeout=5200){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeout);
 try{const response=await fetch(url,{signal:controller.signal,headers:{Accept:'application/json'}});
  if(!response.ok)throw new Error(`Museum HTTP ${response.status}`);return await response.json();
 }finally{clearTimeout(timer);}
}

function sources(getJSON, scanRound) {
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
/* Openverse searches open-license artwork across many independent collections.
   Only CC0 and Public Domain Mark records are eligible for wallpaper. */
async function fetchOpenverse(topic,q){
 const params=new URLSearchParams({q:q+' artwork',license:'cc0,pdm',page_size:'20',page:String(1+((scanRound-1)%6)),mature:'false'});
 const data=await getJSON(`https://api.openverse.org/v1/images/?${params}`);const output=[];
 for(const x of data.results||[]){
  if(!['cc0','pdm'].includes(String(x.license||'').toLowerCase()))continue;
  if(excludedArtwork({src:x.url,source:x.foreign_landing_url||x.detail_url,provider:[x.source,x.provider].filter(Boolean).join(' ')}))continue;
  const title=plain(x.title||'');const url=safeUrl(x.url),land=safeUrl(x.foreign_landing_url),width=Number(x.width),height=Number(x.height);
  if(!url||width<1800||height<900||!/\.(jpg|jpeg|png|webp)(?:\?|$)/i.test(url))continue;
  if(!flatTitle(title)||!paintingTitle(title)||/\b(?:photograph|photo|snapshot|reproduction|museum visit|copy of painting|after the painting)\b/i.test(title))continue;
  if(x.mature||/sculptur|statu(?:e|ette)|figurine|ceramic|vase|bust|3d render|AI generated|mockup|stock photo|vector icon/i.test(title))continue;
  if(String(x.category||'').toLowerCase()==='photograph'&&!/painting|drawing|fresco|artwork|woodblock|print|tapestry|textile/i.test(title))continue;
  if(!/paint|art|drawing|landscape|print|woodblock|engraving|tapestry|textile|fresco|manuscript|etching|watercolor/i.test(title+' '+q))continue;
  const art={id:'ov:'+x.id,title:title||'Untitled',artist:plain(x.creator)||'Artist not recorded',date:'',collection:plain(x.source||x.provider)||'Openverse source',src:url,full:url,fallback:url,source:land||safeUrl(x.detail_url),topic,medium:'Painting / print',type:'Image of painting or print',wallpaperSafe:true,imageWidth:width,imageHeight:height,aspect:width/height,provider:'Openverse · '+plain(x.source||x.provider),license:x.license==='pdm'?'Public Domain Mark':'CC0',context:'Openly licensed artwork indexed through Openverse. Follow the source record for full metadata.'};
  if(paintingEvidence(art)&&quality.known(art))output.push(art);if(output.length>=14)break;
 }
 return output;
}
const modernQuery='rights_type:"Public Domain" AND image:valid AND (dated:19* OR dated:20* OR style:"20th century" OR style:"21st century") AND (classification:Paintings OR classification:Drawings OR classification:Prints) AND _exists_:text';
async function fetchMinneapolis(_topic,_query,count=32,scan=true){
 const search=new URLSearchParams({q:modernQuery,size:String(count)});
 const rows=await getJSON('https://search.artsmia.org/random/art?'+search,6500,scan);
 return (Array.isArray(rows)?rows:rows.hits?.hits||[]).map(row=>fromMinneapolis(row._source||row)).filter(Boolean);
}
const PROVIDERS=[{name:'Minneapolis Institute of Art',search:fetchMinneapolis},
 {name:'Art Institute of Chicago',search:fetchChicago},
 {name:'Cleveland Museum of Art',search:fetchCleveland},
 {name:'The Metropolitan Museum of Art',search:fetchMet},
 {name:'Openverse public-domain index',search:fetchOpenverse}];

 return {providers:PROVIDERS, fetchCleveland, fetchMinneapolis};
}

async function scan({round,limit,onBatch,active=()=>true,randomOrder=false}){
 let requests=0, allowance=0, errors=0, successes=0;
 const attempted=new Set();
 const batchSources=sources(async (url,timeout)=>{
  if(!active()||requests>=limit||allowance<1)throw Error('Artwork scan paused');
  requests++;allowance--;return getJSON(url,timeout);
 },round).providers;
 if(randomOrder){
  for(let i=batchSources.length-1;i>0;i--){
   const j=Math.floor(Math.random()*(i+1));
   [batchSources[i],batchSources[j]]=[batchSources[j],batchSources[i]];
  }
 }
 const topicBank=innerWidth<700?MOBILE_TOPICS:TOPICS;
 const stats=()=>({requests,errors,successes,sources:attempted.size});
 // On the first pass reserve a request for every source and a second for Met detail.
 const rounds=Math.ceil(limit/batchSources.length);
 for(let pass=0;pass<rounds&&requests<limit&&active();pass++){
  for(const [i,src] of batchSources.entries()){
   if(!active()||requests>=limit)break;
   const isMet=item=>item.name==='The Metropolitan Museum of Art';
   const reserve=pass===0?batchSources.length-i-1+Number(limit>batchSources.length&&batchSources.slice(i+1).some(isMet)):0;
   allowance=Math.min(isMet(src)?(pass===0?2:4):1,limit-requests-reserve);
   if(allowance<1)continue;
   attempted.add(src.name);
   const [topic,query]=topicBank[(round*7+pass*batchSources.length+i)%topicBank.length];
   let works=[];
   try{works=await src.search(topic,query);successes++;}catch{errors++;}
   if(active())onBatch(works,stats());
  }
  if(!successes)break;
 }
 return stats();
}
window.FervorArtworkRepository=Object.freeze({
 seeds:SEEDS, featured:FEATURED_ID, backup:FEATURED_BACKUP, sourceCount:sources(getJSON,1).providers.length,
 normalize, paintingEvidence, safeUrl, plain, sourceText, workDimensions, uniqueUrls, getJSON, sources, scan
});
})();

/* The company player uses the same artwork repository and search as Studio. */
(() => {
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
  const savedSeen = read('seen', []);
  const seen = new Set(Array.isArray(savedSeen) ? savedSeen : []);
  let lastScan = works.size > seedIds.size ? Number(read('lastScan', 0)) || 0 : 0;
  let discovering = false;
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
          if (items.length && sourceOpening && !current && !busy && active() && !document.hidden) show();
          if(items.length) save('catalog',[...works.values()].filter(work=>!seedIds.has(work.id)).slice(-500));
        }
      });
    } finally { discovering = false; }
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
  let paused=read('paused',motion.matches);
  const rejected=new Map();
  function schedule() {
    clearTimeout(timer);
    const label=paused?'Play artwork slideshow':'Pause artwork slideshow';
    play.setAttribute('aria-label',label);
    play.title=label;
    play.querySelector('path').setAttribute('d',paused?'m5 3 7 5-7 5z':'M5 3v10M11 3v10');
    if (active() && !document.hidden && (!paused || !current) && !busy) timer=setTimeout(next,interval);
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
    if (!current && sourceOpening) {
      const previous = read('opening', null);
      const pool = options.filter(work => !seedIds.has(work.id));
      return pool.map(work => ({work, rank: Math.random() + (work.id === previous ? 0 : 2) +
        (seen.has(work.id) ? 0 : 1)})).sort((a,b) => b.rank-a.rank).map(item => item.work);
    }
    if (!current) {
      const previous = read('opening', null);
      const opening = options.filter(work => work.id !== repository.featured);
      const shuffled = opening.map(work => ({work, rank: Math.random() + (work.id === previous ? 0 : 1)}));
      return shuffled.sort((a,b) => b.rank-a.rank).map(item => item.work);
    }
    const lastProvider=works.get(current)?.provider;
    const ranked=options.map(work=>({work,rank:
      (!seen.has(work.id)?8:0) +
      (!seedIds.has(work.id)?4:0) + (work.provider!==lastProvider?2:0) + Math.random()}));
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
  async function show() {
    const run=++serial;
    busy=true;clearTimeout(timer);
    try {
      const options=candidates();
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
  function next() {
    if(!busy && active()) { discover(); show(); }
  }
  caption.querySelector('[data-art-next]').addEventListener('click',next);
  play.addEventListener('click',()=>{paused=!paused;save('paused',paused);if(paused&&busy){serial++;busy=false;}schedule();});
  function sync() {
    if (!active()) releaseTagline();
    else if (current && phraseStep < 0) cueTagline();
    if(!active()||document.hidden){serial++;busy=false;clearTimeout(timer);return;}
    if(!current && !busy) show();
    else {schedule();queueAdapt();}
    discover();
  }
  motion.addEventListener('change',e=>{if(e.matches){phraseDrift?.cancel();for(const fade of fades)fade.finish();}paused=e.matches;save('paused',paused);sync();});
  window.addEventListener('scroll',queueAdapt,{passive:true});
  window.addEventListener('resize',queueAdapt);
  document.fonts.ready.then(queueAdapt);
  document.addEventListener('visibilitychange',sync);
  new MutationObserver(sync).observe(root,{attributes:true,attributeFilter:['data-theme']});
  sync();
})();
