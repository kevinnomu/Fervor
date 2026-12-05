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
 artwork(111442,'The Child’s Bath','Mary Cassatt','1893','Art Institute of Chicago','c418c213-c246-1883-cd09-ca8496c69c9a','https://www.artic.edu/artworks/111442/the-childs-bath','Cassatt depicts the intimate act of bathing a child from an elevated viewpoint.','North American painting'),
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

async function scan({round,limit,onBatch,active=()=>true}){
 let requests=0, allowance=0, errors=0, successes=0;
 const attempted=new Set();
 const batchSources=sources(async (url,timeout)=>{
  if(!active()||requests>=limit||allowance<1)throw Error('Artwork scan paused');
  requests++;allowance--;return getJSON(url,timeout);
 },round).providers;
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
