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
