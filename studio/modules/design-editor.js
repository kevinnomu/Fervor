(()=>{
'use strict';
const workspaces=new Map(), node=(tag,text)=>{const el=document.createElement(tag);if(text)el.textContent=text;return el;};
const uid=()=>globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2);
const rules={stitch:['sew','lighter','cleanup','simplify','removeEdge','insertShape','insertText'],vector:['color','outline','simplify','insertShape'],mold:['color','simplify','signet','primitive','modelFromImage','cutHole','resize'],builder:['color','simplify','height','signet','primitive','modelFromImage','cutHole','resize'],bay:['monochrome','exposure','contrast']};
rules.builder.push('setMaterial','vesselProfile');rules.mold.push('setMaterial');
const dimensionFields={width:[1,300],depth:[1,300],height:[1,300]};
const schema={vesselProfile:{rimRadius:[.25,150],baseThickness:[.4,300]},setMaterial:{materialId:'material'},resize:dimensionFields,cutHole:{diameter:[.1,300],axis:['x','y','z']},modelFromImage:{},primitive:{...dimensionFields,shape:['sphere','cube','cylinder','cone'],value:[1,300]},signet:{size:[3,16],wall:[.8,4],faceWidth:[7,25],faceLength:[6,22],recess:[0,2],edge:[.15,1],allowance:[0,5]},removeEdge:{},insertShape:{shape:['rectangle','circle','triangle','diamond','hexagon','line','star','heart','arrow','cross','spark','lightning']},insertText:{text:'lettering'},sew:{style:['satin','raised-satin','fill','border','edge','motif','embossed'],pattern:['smooth','ribbed','wave'],direction:['auto','angle'],angle:[0,179],spacing:[.25,1],width:[.8,6],widthScale:[.5,1.5],designPattern:'catalogue'},simplify:{},lighter:{},cleanup:{},color:{color:'hex'},outline:{},height:{value:[1,300]},monochrome:{},exposure:{value:[-5,5]},contrast:{value:[-100,100]}};
const colors={red:'#ae3638',blue:'#315e9b',navy:'#142d50',white:'#ffffff',black:'#181818',gold:'#bf974f',bronze:'#986b48',silver:'#b9bdc1',green:'#427252',cream:'#eee4cf',pink:'#d797ae'};
function validate(w,a){
 if(!a||!rules[w]?.includes(a.op))return null;
 const result={op:a.op},allowed=schema[a.op];
 for(const [k,v] of Object.entries(a)){if(k==='op'||v==null)continue;
  const r=allowed[k];if(!r)return null;
  if(r==='material'){if(typeof v!=='string'||!Object.hasOwn(window.MoldMaterialGuide?.profiles||{},v))return null;result[k]=v;continue;}
  if(r==='lettering'){if(typeof v!=='string'||!v.trim()||v.length>80)return null;result[k]=v;continue;}
  if(r==='catalogue'){const family=window.FervorPatterns?.family(a.style);if(!Object.hasOwn(window.FervorPatterns?.choices[family]||{},v))return null;result[k]=v;continue;}
  if(r==='hex'?!/^#[0-9a-f]{6}$/i.test(v):typeof r[0]==='number'?typeof v!=='number'||!Number.isFinite(v)||v<r[0]||v>r[1]:!r.includes(v))return null;
  result[k]=v;
 }
 if(a.op==='vesselProfile'&&result.rimRadius==null&&result.baseThickness==null)return null;
 if(a.op==='setMaterial'&&!result.materialId)return null;
 if(a.op==='cutHole'&&(result.diameter==null||!result.axis)||a.op==='resize'&&Object.keys(result).length===1)return null;
 if(a.op==='primitive'&&result.shape==='sphere'&&Object.keys(dimensionFields).some(k=>result[k]!=null&&result[k]!==result.value))return null;
 if(a.op==='primitive'&&['cylinder','cone'].includes(result.shape)&&(result.width??result.value)!==(result.depth??result.value))return null;
 if(a.op==='primitive'&&(!result.shape||result.value==null)||w==='vector'&&a.op==='insertShape'&&!['circle','rectangle'].includes(a.shape))return null;
 if(a.op==='insertText'&&!result.text||a.op==='insertShape'&&!result.shape)return null;
 if(a.op==='sew'&&a.direction==='angle'&&a.angle==null)return null;
 if(a.op==='sew'&&(!a.style&&!a.pattern&&!a.direction&&a.angle==null&&a.spacing==null))return null;
 if(a.op==='color'&&!result.color||['exposure','height','contrast'].includes(a.op)&&result.value==null)return null;
 return result;
}
const words='shinier lighter less stiff smoother edges just clean small bits add change make satin tatami border outline only fill spacing smooth shiny silky tight tighter thinner thicker horizontal vertical diagonal simplify motifs motif patterns pattern design canvas entire whole show recommend stitches embroidery options ribbed wave suggest'.split(' ');
const aliases={sating:'satin',sattin:'satin',satain:'satin',satinng:'satin',motiffs:'motifs',motves:'motifs',bordr:'border',boder:'border',boarder:'border',brdr:'border',simpify:'simplify',desgin:'design',plz:'please',chng:'change',selec:'select'};
function near(a,b){if(a===b)return true;if(Math.abs(a.length-b.length)>1)return false;
 let i=0;while(i<a.length&&a[i]===b[i])i++;
 if(a.length===b.length)return a.slice(i+1)===b.slice(i+1)||(a[i]===b[i+1]&&a[i+1]===b[i]&&a.slice(i+2)===b.slice(i+2));
 return a.length>b.length?a.slice(i+1)===b.slice(i):a.slice(i)===b.slice(i+1);}
function clean(s){return s.toLowerCase().replace(/[a-z]+/g,w=>{if(aliases[w])return aliases[w];if(words.includes(w)||w.length<4)return w;const matches=words.filter(v=>v.length>=5&&near(w,v));return matches.length===1?matches[0]:w;});}
function galleryFor(t){if(!/\b(show|browse|see|list|view|pick|choose|options|choices|available|gallery)\b/.test(t)&&!/^motifs?[?!. ]*$/.test(t))return null;
 if(/\b(motifs?|patterns?|options|textures|embossed)\b/.test(t))return /satin/.test(t)?'satin':/tatami/.test(t)?'fill':/emboss/.test(t)?'embossed':'motif';return null;}
function question(t){return /^(?:(?:please|so)[ ,]+)*(why|what|which|would|should|is|are|how|will|could (?:i|we)|can (?:i|we)|do you think|tell me|explain|discuss|compare|suggest|recommend|describe|help me (?:decide|understand))\b/i.test(t)||/\b(?:never|avoid|keep (?:it|the design) unchanged|don't|do not|without (?:changing|editing)|no changes|just discuss)\b/i.test(t);}
const lengthNumber='(-?(?:\\d+(?:\\.\\d+)?|\\.\\d+))',unitPattern='(millimet(?:er|re)s?|mm|centimet(?:er|re)s?|cm|inches|inch|in\\b|")';
function millimeters(value,units='mm'){return Number((Number(value)*(/^cm|^centi/.test(units)?10:/^in|^"/.test(units)?25.4:1)).toFixed(5));}
function precisionRequest(text,lastAction,target){
 const t=text.toLowerCase().replace(/[×✕]/g,'x'),hole=/\b(?:holes?|bores?|drill(?:ing|ed)?)\b/.test(t);
 const numbers=[...t.matchAll(new RegExp(lengthNumber+'\\s*'+unitPattern,'g'))];
 if(hole){
  if(/\b(?:keep|preserve|leave)\b.*\b(?:hole|bore)\b|\b(?:sphere|cube|box|cylinder|cone)\b.*\b(?:with|and add|and drill)\b/.test(t))return {clarify:'Send the shape dimensions first, then a separate request for the hole diameter and axis.'};
  if(!target&&/\b(?:ear|head|leg|limb|tail|handle|lid|wing|paw|letter)\b/.test(t))return {clarify:'Pin the particular part you named to center a hole on that part. Whole design centers it on the model.'};
  if(/\b(?:cancel|remove the hole|fill (?:in )?(?:the |this )?hole|no hole|without|blind|pocket|off[ -]?cent(?:er|re)|offset|from (?:the )?(?:left|right|edge)|deep|left of|right of|above|below|diagonal|slanted|off[ -]?axis|degrees?|angle[ds]?|depth|countersink|threaded|holes|slots?)\b/.test(t)||/[°]/.test(t))return {clarify:'This command cuts one centered through-hole. Specify its diameter and X, Y or Z axis.'};
  if(numbers.length!==1||t.match(/-?(?:\d+\.?\d*|\.\d+)/g)?.length!==1)return {clarify:'What diameter should the centered through-hole be? For example, 12 mm.'};
  const diam=millimeters(numbers[0][1],numbers[0][2])*(/\bradius\b/.test(t)?2:1);
  const axes=[...t.matchAll(/\b([xyz])(?:[ -]?axis)?\b/g)].map(m=>m[1]);
  if(new Set(axes).size>1||/\bhorizontal\b/.test(t)&&!axes.length)return {clarify:'Which horizontal printer axis should the hole follow, X or Y?'};
  if(diam<.1||diam>300)return {clarify:'Choose a hole diameter between 0.1 and 300 mm.'};
  const previousAxis=lastAction?.op==='cutHole'&&/\b(?:the|this|that|same) (?:hole|bore)\b/.test(t)?lastAction.axis:'z';
  return {action:{op:'cutHole',diameter:diam,axis:axes[0]||(/\bvertical(?:ly)?\b/.test(t)?'z':previousAxis)}};
 }
 const kind=t.match(/\b(box|cuboid|cube|cylinder|cone|sphere|ball)\b/)?.[1];
 const triple=t.match(new RegExp(lengthNumber+'\\s*x\\s*'+lengthNumber+'\\s*x\\s*'+lengthNumber+'\\s*'+unitPattern));
 const dims={};
 if(triple){for(const [i,k] of ['width','depth','height'].entries())dims[k]=millimeters(triple[i+1],triple[4]);}
 else{
  for(const [k,label] of Object.entries({width:'width|wide',depth:'depth|deep',height:'height|tall|high',diameter:'diameter|across'})){
   const suffix=t.match(new RegExp(lengthNumber+'\\s*'+unitPattern+'\\s*(?:in\\s+)?(?:'+label+')\\b'));
   const prefix=t.match(new RegExp('\\b(?:'+label+')\\s*(?:(?:of|to|is)\\s*|[:=]\\s*)?'+lengthNumber+'\\s*'+unitPattern));
   const m=suffix||prefix;if(m)dims[k]=millimeters(m[1],m[2]);
  }
 }
 if(!Object.keys(dims).length)return null;
 if(/\b(?:size|minimum wall|wall thickness|signet|rotate|degrees?|offset|move|subtract|hole|radius)\b/.test(t))return null;
 const create=kind&&(/\b(?:create|build|generate|draw|new|replace|turn .* into|change .* (?:into|to) (?:an? )?)\b/.test(t)||/^(?:please )?(?:make |add )?(?:me )?(?:an? |one )?(?:[\d.]+\s*(?:mm|cm|in)?\s*(?:x\s*[\d.]+\s*)*)?(?:box|cuboid|cube|cylinder|cone|sphere|ball)\b/.test(t)||/^make (?:me )?an?\b/.test(t));
 if(dims.diameter!=null){
  if(dims.width!=null||dims.depth!=null)return {clarify:'Specify either a diameter or separate width and depth.'};
  dims.width=dims.depth=dims.diameter;delete dims.diameter;
  if(kind==='sphere'||kind==='ball')dims.height??=dims.width;
 }
 if(Object.values(dims).some(n=>n<1||n>300))return {clarify:'Use model dimensions from 1 to 300 mm.'};
 if(create){
  const shape=({box:'cube',cuboid:'cube',ball:'sphere'})[kind]||kind;
  const value=dims.width??dims.depth??dims.height;
  if(shape==='sphere'&&Object.values(dims).some(n=>n!==value)||['cylinder','cone'].includes(shape)&&dims.width!=null&&dims.depth!=null&&dims.width!==dims.depth)return {clarify:'For a round solid, specify one diameter. A cone or cylinder can also have a separate height.'};
  return {action:{op:'primitive',shape,value,...dims}};
 }
 if(/\b(?:resize|scale|set|make|change|adjust|widen|stretch)\b/.test(t))return {action:{op:'resize',...dims}};
 return null;
}

function parse(w,s,previous,last){
 const t=clean(s),num=t.match(/[-+]?(?:\d+(?:\.\d+)?|\.\d+)/),confirm=/^(?:yes[, ]*|ok(?:ay)?[, ]*)?(?:do it|apply(?: it| that)?|go ahead|use that|do what you (?:think|feel) is best|yes|okay)[.! ]*$/.test(t);
 if(confirm&&previous)return previous;
 if(['mold','builder'].includes(w)){
  if(!/\b(?:sphere|cube|cone|cylinder|signet)\b/.test(t)&&/\b(?:make|build|turn|convert|model|use)\b/.test(t)&&/\b(?:this|attached|reference|image|photo|sketch|drawing)\b/.test(t)&&/\b(?:a |into |to |as )?(?:3d|3-d|model from|as (?:the )?model)\b/.test(t))return {op:'modelFromImage'};
  const shape=t.match(/\b(sphere|ball|cube|cylinder|cone)\b/);
  const size=t.match(/(-?\d+(?:\.\d+)?)\s*mm\b/);
  const building=/^(?:(?:please|could you|can you)\s+)*(?:(?:make|create|build|draw|generate|start with|replace|turn|change|convert)\b|(?:a |an )?(?:[\d.]+\s*mm )?(?:sphere|ball|cube|cone|cylinder)\b)/.test(t);
  if(shape&&building&&!/\b(?:remove|cut|engrave|hollow|emboss|hole|attach|on top of|except|without|red|green|blue|color|silver|reference|image|texture|logo|like|paint|smooth the|leave|keep)\b/.test(t)&&!(/\d/.test(t)&&!size)&&(!num||t.match(/-?\d+(?:\.\d+)?/g)?.length===1))return {op:'primitive',shape:shape[1]==='ball'?'sphere':shape[1],value:size?Number(size[1]):50};
 }
 if(w==='vector'){const match=t.match(/\b(?:draw|add|make|create|insert|start with)\s+(?:an?\s+)?(circle|rectangle)\b/);if(match)return {op:'insertShape',shape:match[1]};}
 if(['mold','builder'].includes(w)&&(/\b(?:signet|s[iy]gnet|singet|s[iy]gnt)\b/.test(t)||last?.op==='signet'&&/\b(?:size|wall|recess|radius|allowance)\b/.test(t))){
  if(/\b(?:gold|platinum|titanium|copper|brass|stone|gemstone|engrave|engraving|inscription|prongs?)\b/.test(t))return null;
  const a={op:'signet'};
  for(const [k,re] of Object.entries({size:/\bsize\s*(?:(?:to|of|is)\s*|[=:]\s*)?(\d+(?:\.\d+)?)/,wall:/(\d+(?:\.\d+)?)\s*mm\s*(?:minimum\s+|thick\s+)?wall/,recess:/(\d*\.?\d+)\s*mm\s*(?:deep\s*)?recess/,edge:/(\d*\.?\d+)\s*mm\s*(?:edge|fillet)\s*radius/,allowance:/(\d*\.?\d+)\s*%\s*(?:casting\s*)?allowance/})){const m=t.match(re);if(m)a[k]=Number(m[1]);}
  const mm='(-?(?:\\d+(?:\\.\\d+)?|\\.\\d+))';
  for(const [k,phrase] of Object.entries({wall:'(?:minimum )?(?:wall(?: thickness)?|shank thickness)',faceWidth:'face width',faceLength:'face length',edge:'(?:edge|fillet) radius',recess:'recess(?: depth)?',allowance:'(?:casting )?allowance'})){
   const m=t.match(new RegExp('\\b'+phrase+'\\s*(?:to|of|at|is|=|:)?\\s*'+mm+'\\s*'+(k==='allowance'?'%':'(?:mm\\b)?')));
   if(m)a[k]=Number(m[1]);
  }
  if(/\bflat face|no recess\b/.test(t))a.recess=0;
  return a;
 }
 if(/\bsimplif(?:y|ication)|\bfewer (?:nodes|points|faces|triangles)\b/.test(t))return {op:'simplify'};
 if(w==='stitch'){
  if(/\bsmoother edges\b/.test(t))return {op:'simplify'};
  if(/\bclean up (?:the )?(?:small|tiny) (?:bits|fragments|islands)\b/.test(t))return {op:'cleanup'};
  if(/\b(?:less stiff|lighter)\b/.test(t))return {op:'lighter'};
  if(/\bshinier\b/.test(t))return {op:'sew',style:'satin'};
  if(/\bfill it in\b/.test(t))return {op:'sew',style:'fill'};
  if(/\bjust the outline\b/.test(t))return {op:'sew',style:'border'};
  if(/\b(remove|clear|turn off)\b.*\b(border|edge|outline)\b/.test(t))return {op:'removeEdge'};
  if(/\b(delete|remove|erase)\b/.test(t))return null;
  const shape=t.match(/\b(?:add|draw|insert|create|make|start with) (?:a |an )?(rectangle|circle|triangle|diamond|hexagon|line|star|heart|arrow|cross|spark|lightning)\b/);
  if(shape)return {op:'insertShape',shape:shape[1]};
  const text=s.match(/(?:add|insert) (?:text|lettering)\s*[:=]?\s*["“'](.{1,80}?)["”']/i);if(text)return {op:'insertText',text:text[1]};
  const lettering=s.match(/^(?:please\s+)?(?:write|add (?:text|lettering)|stitch the word)\s+["“']?([^"”'\n]{1,80}?)["”']?[.!]?$/i);
  if(lettering&&!/\s(?:in|using|with)\s/i.test(lettering[1]))return {op:'insertText',text:lettering[1].trim()};
  const a={op:'sew'};
  if(last&&['edge','border'].includes(last.style)&&/\b(thinner|narrower|thicker|wider)\b/.test(t)&&!/spacing/.test(t))return {op:'sew',style:last.style,widthScale:/thinner|narrower/.test(t)?.8:1.2};
  if(/\bmotif\b|\b(?:use|apply|choose|select|make)\b/.test(t)){for(const [key,name] of Object.entries(window.FervorPatterns?.choices.motif||{})){if(new RegExp('\\b'+(name.toLowerCase())+'\\b').test(t)||new RegExp('\\b'+key+'\\b').test(t)){if(key==='wave'&&/satin/.test(t))continue;return {op:'sew',style:'motif',designPattern:key};}}}

  if(/\b(?:border|outline)\b/.test(t)&&(/\bonly\b|no fill|without fill/.test(t)))a.style='border';
  else if(/\b(?:border|edge|outline)\b/.test(t))a.style='edge';
  else if(/raised|padded/.test(t))a.style='raised-satin';
  else if(/tatami/.test(t))a.style='fill';
  else if(/satin/.test(t))a.style='satin';
  if(/ribbed|ridges/.test(t))a.pattern='ribbed';else if(/wav[ey]/.test(t))a.pattern='wave';else if(/smooth|silky|sleek|glossy/.test(t))a.pattern='smooth';
  const angle=t.match(/(-?\d+(?:\.\d+)?)\s*(?:deg(?:rees?)?\b|°)/);
  if(angle||/\b(horizontal|vertical|diagonal)\b/.test(t)){a.direction='angle';a.angle=angle?((Math.round(+angle[1])%180)+180)%180:/vertical/.test(t)?90:/diagonal/.test(t)?45:0;}
  else if(/follow (?:the |its )?(?:shape|contour)|automatic direction/.test(t))a.direction='auto';
  const spacing=t.match(/(?:spacing|pitch|rows?)\s*(?:of|at|to|=|:)?\s*((?:\d*\.)?\d+)\s*(?:mm)?|((?:\d*\.)?\d+)\s*mm\s*(?:spacing|apart|pitch)/);
  if(spacing)a.spacing=+(spacing[1]||spacing[2]);else if(/tighter|dense|densely|tightly|better coverage|close together/.test(t))a.spacing=.30;
  if(['edge','border'].includes(a.style)){const n=t.match(/((?:\d*\.)?\d+)\s*mm\s*(?:wide|border)|(?:width|wide)\s*(?:of|to)?\s*((?:\d*\.)?\d+)/);if(n)a.width=+(n[1]||n[2]);}
  if(Object.keys(a).length>1){if(!a.style&&['edge','border'].includes(last?.style)){a.style=last.style;a.widthScale=1;}return a;}
 }
 if(w==='bay'){if(/black (?:and|&) white|monochrome|gr[ae]yscale/.test(t))return {op:'monochrome'};
  if(/exposure|brighten|darken/.test(t))return {op:'exposure',value:num?+num[0]:/darken/.test(t)?-.5:.5};
  if(/contrast/.test(t))return {op:'contrast',value:num?+num[0]:/lower|less|soft/.test(t)?-15:15};}
 if(w==='builder'&&/height|tall/.test(t)&&num)return {op:'height',value:+num[0]};
 if(w==='vector'&&/outline|no fill/.test(t))return {op:'outline'};
 const color=t.match(/#[0-9a-f]{6}\b/)?.[0]||colors[Object.keys(colors).find(c=>new RegExp('\\b'+c+'\\b').test(t))];
 return color?{op:'color',color}:null;
}
// Built-in advice uses the same scoped commands as the editor and remains available offline.
// A relative size suggestion is measured again for each design.
const profileTerms = {
  'lower profile': ['height', -1], 'low profile': ['height', -1],
  'shorter': ['height', -1], 'taller': ['height', 1],
  'wider': ['width', 1], 'narrower': ['width', -1],
  'deeper': ['depth', 1], 'shallower': ['depth', -1]
};
function chatPhrase(text) {
  return text.toLowerCase().trim().replace(/[.!]+$/, '').replace(/\s+/g, ' ');
}
function fabricationTools(workspace) {
  const profiles = window.MoldMaterialGuide?.profiles;
  if (!profiles) return null;
  if (workspace === 'builder') return {
    profiles, read: () => window.FervorMold.builderDefinition(),
    assign: id => window.FervorMold.setFabrication({id}, true)
  };
  if (workspace === 'mold') return {
    profiles, read: () => window.FervorMoldStudio.materialDefinition(),
    assign: id => window.FervorMoldStudio.setFabrication({id}, true)
  };
  return null;
}

function editorState(workspace, scope, context) {
  const tool = fabricationTools(workspace);
  const materials = tool && scope === 'all' ? Object.values(tool.profiles).map(({id,name}) => ({id,name})) : [];
  return {version:1, workspace, scope, context,
    operations:(rules[workspace] || []).filter(op => op !== 'setMaterial' || materials.length),
    currentMaterial:tool?.read()?.fabrication?.id || null, materials};
}

function assignFabricationMaterial(workspace, scope, id) {
  const tool = fabricationTools(workspace);
  if (!tool || scope !== 'all') throw Error('Choose Whole design in Mold to assign a fabrication material.');
  if (!Object.hasOwn(tool.profiles,id)) throw Error('That material is unavailable in this editor.');
  const name=tool.profiles[id].name;
  if(tool.read()?.fabrication?.id===id)return 'This design already uses '+name+'.';
  tool.assign(id);
  if(tool.read()?.fabrication?.id!==id) throw Error('The editor could not confirm the material change.');
  return 'Assigned '+name+' as the fabrication material. Undo is available.';
}

function namedMaterial(text,workspace) {
  const tool=fabricationTools(workspace);
  if(!tool)return null;
  const match=text.trim().match(/^(?:please\s+)?(?:set|switch|assign|change|use)\s+(?:(?:the |its |this |my )?(?:fabrication material|material|vessel|model)|it)?\s*(?:to\s+)?(.+?)(?:\s+please)?[.!]?$/i);
  if(!match)return null;
  const target=match[1].toLowerCase().trim();
  const profile=Object.values(tool.profiles).find(p=>[p.id,p.name,p.name.split(' · ')[0]].some(v=>v.toLowerCase()===target));
  return profile ? {op:'setMaterial',materialId:profile.id} : null;
}

function profileTurn(text, workspace, scope, context, pending, library) {
  if (!['mold', 'builder'].includes(workspace) || scope !== 'all') return null;
  const bounds = context.match(/([\d.]+)\s*×\s*([\d.]+)\s*×\s*([\d.]+)\s*mm\b/);
  if (!bounds) return null;
  const phrase = chatPhrase(text);
  const signature = JSON.stringify([workspace, context]);
  const current = pending?.signature === signature ? pending : null;
  let spec = library.find(item => item.phrase === phrase);
  const simple = phrase.match(/^(?:please )?(?:make (?:it|this|the (?:mug|model|design)) )?(?:a |a bit |a little |slightly )?(lower profile|low profile|shorter|taller|wider|narrower|deeper|shallower)(?: please)?$/);
  if (!spec && simple) {
    const [axis, sign] = profileTerms[simple[1]];
    spec = {axis, percent: sign * (/a bit|a little|slightly/.test(phrase) ? 5 : 10)};
  }
  if (current && /^(?:(?:a |a bit |a little )?less(?: than that)?|half (?:that|as much))$/.test(phrase)) {
    spec = {axis: current.axis, percent: current.percent / 2};
  }
  if (current && /^(?:a bit more|a little more|more than that)$/.test(phrase)) {
    spec = {axis: current.axis, percent: current.percent * 1.5};
  }
  if (current && /^(?:actually |try |make (?:it|that) )?(\d+(?:\.\d+)?)\s*%$/.test(phrase)) {
    spec = {axis: current.axis, percent: Math.sign(current.percent) * parseFloat(phrase.match(/[\d.]+/)[0])};
  }
  if (!spec || !['width','depth','height'].includes(spec.axis) || !Number.isFinite(spec.percent)) return null;
  const value = Number(bounds[1 + ['width','depth','height'].indexOf(spec.axis)]);
  const next = Math.round(value * (1 + spec.percent / 100) * 100) / 100;
  if (next < 1 || next > 300 || next === value) return {reply:'That adjustment falls outside the usable range or leaves the measurement unchanged.'};
  const percent = Math.round(spec.percent * 100) / 100;
  const proposal = {op:'resize', [spec.axis]:next};
  return {proposal, recipe:{axis:spec.axis,percent,signature},
    reply:'The '+spec.axis+' is '+value+' mm. I suggest '+next+' mm ('+Math.abs(percent)+'% '+(percent<0?'smaller':'larger')+'). The other two dimensions stay the same. Apply it, or tell me how much to change it.'};
}
function loadChatSkills() {
  try { return checkChatSkills(JSON.parse(localStorage.getItem('fervor-profile-skills-v1') || '[]')); }
  catch { return []; }
}
function checkChatSkills(items) {
  if (!Array.isArray(items) || items.length > 100) throw Error('Use a FERVOR saved-phrases file with at most 100 entries.');
  return items.map(item => {
    if (typeof item?.phrase !== 'string' || !/^[\p{L}\p{N}][\p{L}\p{N} '’-]{1,59}$/u.test(item.phrase)
        || !['width','height','depth'].includes(item.axis) || !Number.isFinite(item.percent)
        || !item.percent || Math.abs(item.percent) > 90) throw Error('This phrase file contains an unsupported edit.');
    return {phrase:chatPhrase(item.phrase),axis:item.axis,percent:item.percent};
  });
}
function profileLibrary(last, notice) {
  const dlg = document.createElement('dialog');
  dlg.className = 'fv-app-dialog';
  dlg.innerHTML='<header><h2>Saved phrases</h2><button type="button" data-close aria-label="Close">×</button></header><p>Save a relative size adjustment after applying it. Each phrase uses the dimensions of the current design. Export your phrases to use them in the offline app.</p><form><label>Name this adjustment <input required maxlength="60" placeholder="My display proportions"></label><button>Save phrase</button></form><p data-list></p><footer><button data-export>Export phrases</button><button data-import>Import phrases</button></footer><input type="file" accept=".json,application/json" hidden><p role="status"></p>';
  document.body.append(dlg);
  const q = s=>dlg.querySelector(s), status=q('[role=status]');
  const render=()=>{const items=loadChatSkills();q('[data-list]').textContent=items.map(i=>i.phrase+' ('+i.percent+'% '+i.axis+')').join(' · ') || 'No saved phrases yet.';q('[data-export]').disabled=!items.length;};
  const save=items=>{localStorage.setItem('fervor-profile-skills-v1',JSON.stringify(checkChatSkills(items)));render();};
  if(!last){q('form').hidden=true;status.textContent='Try “lower profile”, then “apply it”, to save your first adjustment.';}
  else status.textContent='Last adjustment: '+last.percent+'% '+last.axis+'.';
  q('form').onsubmit=e=>{e.preventDefault();try {
    const phrase=chatPhrase(q('form input').value);
    save([...loadChatSkills().filter(i=>i.phrase!==phrase),{phrase,axis:last.axis,percent:last.percent}]);
    status.textContent='Saved on this device. Type the phrase in Mold to preview the edit.';q('form input').value='';
  } catch(e){status.textContent=e.message;}};
  q('[data-export]').onclick=()=>window.FervorFiles.download(new Blob([JSON.stringify({format:'FERVOR saved phrases',version:1,skills:loadChatSkills()},null,2)],{type:'application/json'}),'FERVOR saved phrases.json');
  const file=q('[type=file]');q('[data-import]').onclick=()=>file.click();
  file.onchange=async()=>{try {
    const f=file.files[0];if(!f)return;if(f.size>32768)throw Error('Choose a phrase file smaller than 32 KB.');
    const data=JSON.parse(await f.text());if(data.format!=='FERVOR saved phrases'||data.version!==1)throw Error('Choose a FERVOR saved-phrases file.');
    const merged=new Map(loadChatSkills().map(i=>[i.phrase,i]));
    for(const item of checkChatSkills(data.skills))if(!merged.has(item.phrase))merged.set(item.phrase,item);
    save([...merged.values()]);status.textContent='Imported. Your existing phrases were preserved.';
  }catch(e){status.textContent=e.message;}};
  q('[data-close]').onclick=()=>dlg.close();dlg.addEventListener('close',()=>dlg.remove(),{once:true});
  render();dlg.showModal();
}

function materialTurn(text, state, connected) {
  const t=chatPhrase(text).replace(/\b(?:materail|matieral|materil)\b/g,'material')
    .replace(/\b(?:ressiilirent|resiliant|resilliant|resilent)\b/g,'resilient').replace(/\bitt\b/g,'it');
  const confirm=/^(?:yes[, ]*)?(?:apply it|change (?:it|the material) to (?:that|that one|it)|make it that|use (?:it|that|that one)|switch to that|do it)[.! ]*$/;
  if(state?.id && confirm.test(t))return {apply:state.id};
  const cost=/\b(cheapest|cheap|budget|least expensive|lowest.cost|affordable)\b/.test(t);
  const strength=/\b(resilient|durable|strongest|toughest|tougher|tough)\b/.test(t);
  const onTopic=/\b(material|vessel|mug|cup|filament)\b/.test(t);
  const serviceUse=/\b(drink|food|hot liquid|coffee|tea|dishwasher|food.contact|food.safe|microwave)\b/.test(t);
  if(serviceUse && (onTopic||state))return {reply:'For a vessel used with food or hot drinks, the finished material, glaze or coating, and fabrication process all matter. What will it hold, at what temperature, and how will it be cleaned? A design preset alone cannot establish suitability.',state:{topic:'service'}};
  if((cost||strength)&&onTopic && /\b(?:and|or)\b/.test(t)&&cost&&strength)return {reply:'Which should I optimize first: cost per finished vessel or resistance to damage?',state:{topic:'priority'}};
  if(cost&&(onTopic||state?.topic==='priority')&&!/\b(?:roll|spool|quote|sku)\b/.test(t))return {reply:'Are you making one display prototype on a filament printer, or a batch of finished vessels? Quantity, machine time, finishing and rejects can change which option costs least.',state:{topic:'cost'},choices:['One printed display prototype','A batch of finished vessels']};
  if(strength&&(onTopic||state?.topic==='priority'))return {reply:'What does this vessel need to withstand: drops, high temperatures, or surface wear?',state:{topic:'resilience'},choices:['Drops on a rigid display prototype','High temperatures','Surface wear']};
  if(state?.topic==='cost' && /\b(prototype|display|one.off)\b/.test(t)&&!/[?]|\b(no|not|without|instead|except)\b/.test(t))
    return {reply:'For a single decorative filament print, I’d start with PLA. It prints readily, which can save setup time. The cheapest finished option depends on your spool price, part weight, print time and failed prints. I can assign the PLA fabrication profile to this vessel.',state:{topic:'choice',id:'pla'},choices:['Change it to that']};
  if(state?.topic==='cost' && /batch|finished vessels/.test(t))
    return {reply:'How many vessels, what finished size, and which processes can your supplier run? Compare tooling plus material, labor, firing or finishing, and scrap per usable piece. I need those figures to rank quotes.',state:{topic:'batch'}};
  if(state?.topic==='resilience' && /\b(drops?|impact)\b/.test(t)&&!/[?]|\b(no|not|without|instead|except)\b/.test(t))
    return {reply:'For a rigid filament-printed display prototype exposed to knocks, I’d try PETG. Wall shape, print orientation and layer bonding also affect impact performance. Test a sample from the intended printer. I can assign PETG to this design.',state:{topic:'choice',id:'petg'},choices:['Change it to that']};
  if(state?.topic==='resilience'&&/heat|high temperatures|wear/.test(t))
    return {reply:/wear/.test(t)?'What rubs against the vessel, and how often? Abrasion and scratching call for different surface choices.':'What peak temperature must the finished vessel tolerate, and for how long? Is this a display object or a vessel that will hold something hot?',state:{topic:'requirements'}};
  return null;
}

function vesselManufacturingReport(p, mesh) {
  const unavailable='This check requires a circular vessel in Shape Builder. Imported meshes, outline shapes, utensils and noncircular cross-sections need a separate geometry assessment.';
  if(!p || p.mode!=='vessel' || p.hollow===false || (p.crossSection && p.crossSection!=='circle') || !Array.isArray(p.profile) || p.profile.length!==9 || !p.profile.every(Number.isFinite) || ![p.height,p.wall,p.base].every(Number.isFinite) || p.height<=0 || p.wall<=0 || p.base<=0 || p.base>=p.height || !mesh?.radiusAt || !mesh?.outerRadius)return unavailable;
  const fmt=n=>Number(n.toFixed(2)).toString(), tol=.05;
  const z0=p.base,h=p.height;
  const levels=(a,b)=>[...new Set([...Array.from({length:513},(_,i)=>a+(b-a)*i/512),...(mesh.profileKnots?.(p.profile,p.profileZ)||[]).map(t=>t*h).filter(z=>z>a&&z<b)])].sort((a,b)=>a-b);
  const inner=z=>mesh.radiusAt(p.profile,z/h,p.profileZ)-p.wall;
  const outer=z=>mesh.outerRadius(p,z);
  function measure(fn,a,b){
    const zs=levels(a,b),rs=zs.map(fn);
    if(rs.some(v=>!Number.isFinite(v)))return null;
    let peak=rs[0],reverse=0,minAngle=Infinity,maxAngle=-Infinity,curve=Infinity;
    for(let i=1;i<rs.length;i++){
      const dz=zs[i]-zs[i-1];if(dz<1e-6)continue;
      const slope=(rs[i]-rs[i-1])/dz,angle=Math.atan(slope)*180/Math.PI;
      minAngle=Math.min(minAngle,angle);maxAngle=Math.max(maxAngle,angle);
      reverse=Math.max(reverse,peak-rs[i]);peak=Math.max(peak,rs[i]);
      if(i>1&&zs[i-1]-zs[i-2]>1e-6){
        const x=rs[i-1]-rs[i-2],y=zs[i-1]-zs[i-2],u=rs[i]-rs[i-1],v=dz,cross=Math.abs(x*v-y*u);
        if(cross>1e-10)curve=Math.min(curve,Math.hypot(x,y)*Math.hypot(u,v)*Math.hypot(x+u,y+v)/(2*cross));
      }
    }
    return {min:Math.min(...rs),max:Math.max(...rs),reverse,minAngle,maxAngle,curve};
  }
  const i=measure(inner,z0,h),o=measure(outer,0,h);
  if(!i||!o)return unavailable;
  const mouth=inner(h),obstructed=i.reverse>tol,outerUp=o.reverse>tol;
  const decorated=!!(p.handleStyle&&p.handleStyle!=='none'||p.marks?.length||p.bands?.length||p.clay?.length||p.parts?.length||p.texture&&p.texture!=='smooth'||p.pattern&&p.pattern!=='none');
  const lines=[
    'Manufacturability — sampled circular side profile (not supplier approval).',
    'Height '+fmt(h)+' mm; maximum outer diameter '+fmt(2*o.max)+' mm; rim opening '+fmt(2*mouth)+' mm; nominal radial wall '+fmt(p.wall)+' mm; base '+fmt(p.base)+' mm.',
    'Internal upward-release draft: '+fmt(i.minAngle)+'° to '+fmt(i.maxAngle)+'° (positive widens toward the opening). External draft: '+fmt(o.minAngle)+'° to '+fmt(o.maxAngle)+'°.',
    'Internal axial undercut: '+(obstructed?fmt(i.reverse)+' mm radial obstruction; a rigid one-piece core cannot withdraw through the top.':'none detected within '+tol+' mm radial sampling tolerance.'),
    'External upward-release undercut: '+(outerUp?fmt(o.reverse)+' mm radial obstruction; review tooling split and release direction.':'none detected in the sampled profile.')
  ];
  if(i.min<=0 || mouth<=0){lines.push('BLOCKER: the nominal cavity closes or has a nonpositive radius. Increase the affected radius or reduce wall thickness before selecting a process.');return lines.join('\n');}
  if(i.minAngle<1&&!obstructed)lines.push('Low draft: the minimum internal draft is below 1° (screening threshold only, not a supplier requirement). Confirm release clearance.');
  if(Number.isFinite(o.curve))lines.push('Tightest sampled external meridian curvature radius: '+fmt(o.curve)+' mm. Compare with the actual tooling and material limits; rim/base edges are not covered by this estimate.');
  lines.push('Process candidates:');
  lines.push('• Ceramic slip casting: consider a split plaster mold; confirm drainage, demolding, shrinkage and fired thickness.');
  lines.push('• Metal investment casting: '+(obstructed?'requires a removable or sacrificial internal core; confirm core removal and metal flow.':'a candidate; confirm alloy, core design and minimum casting thickness.'));
  lines.push('• Metal spinning / axial CNC turning: '+(obstructed||outerUp?'not a simple one-piece axial setup; specialist tooling or a different route may be needed.':'potential candidates for this tapered profile; confirm forming limits, tool access and stock.'));
  lines.push('• Direct 3D printing: no rigid mold release needed; confirm supports, trapped resin/powder removal, minimum wall and build orientation.');
  if(decorated)lines.push('Additional features are present. Handles, relief, sculpted surfaces and attached parts are not assessed by this side-profile check.');
  lines.push('Next: verify the exported mesh, actual normal wall thickness, material-specific process limits and supplier quotation. No design changes were made.');
  return lines.join('\n');
}
function isVesselManufacturingQuestion(text){
  const t=text.trim().toLowerCase();
  if(/^(?:please\s+)?(?:check|assess|analy[sz]e|evaluate|show|calculate|inspect|review)\b/.test(t))return /\b(manufacturability|manufactur(?:ing|e)|draft angles?|undercuts?|curvature|mold release|mould release|fabrication feasibility)\b/.test(t)&&!/\b(?:and then|and (?:make|change|set|remove|add|fix|resize))\b/.test(t);
  return /^(?:can|could|would|is|are|how|what|which|does|will|explain|recommend|tell me)\b/.test(t)&&/\b(?:manufactur(?:e|ed|able|ability|ing)|fabricat(?:e|ed|able|ion)|made|cast(?:ing)?|slip casting|metal spinning|draft angles?|undercuts?|curvature|mold release|mould release|demold|demould)\b/.test(t)&&!/\b(?:make it|change it|set it|add a|remove the|fix it)\b/.test(t);
}

function localAnswer(name, text, context, candidate) {
 if(/(?:api key|offline|without (?:a )?key|on device)/.test(text))return {reply:'Design chat works here without a key. Try “'+examples[name]+'”. A running local language model can also discuss open-ended questions.',proposal:null};
 if(name==='stitch'&&/satin|tatami|sheen|stiff|coverage|spacing/.test(text))return {reply:tips.stitch,proposal:candidate||null};
 if(['mold','builder'].includes(name)&&/proportion|profile|silhouette|wider|shorter|taller/.test(text))return {reply:'Current design: '+context+'. Lowering height alone gives the silhouette a broader look. Try “lower profile” to preview a smaller height and compare measurements.',proposal:null};
 if(name==='vector'&&/anchor|simplif|path|curve/.test(text))return {reply:tips.vector,proposal:candidate||null};
 const design = /(?:what(?:'s| is) (?:here|selected|on)|describe (?:this|my|the)|current (?:design|model|selection)|how (?:big|large|many)|dimensions)/.test(text);
 if(design) return {reply:context,proposal:null};
 if(/^(?:hi|hello|hey|help|what can you do|how do i start)[?!. ]*$/.test(text))
  return {reply:'You can edit this '+({stitch:'embroidery design',builder:'model',mold:'model',bay:'photo',vector:'drawing',screen:'print design',pattern:'pattern',laser:'laser job',fabrication:'design'})[name]+' here. Try “'+examples[name]+'”.',proposal:null};
 const commands=name==='stitch'?'“Fill it in”, “just the outline”, “make it shinier”, “less stiff” or “clean up small bits”':'“'+examples[name]+'”';
 return {reply:'Local mode can describe the current selection and apply supported edits. Try '+commands+'.',proposal:candidate||null};
}
function describe(a){
 if(!a)return '';
 if(a.op==='cutHole')return 'a centered '+a.diameter+' mm through-hole along '+a.axis.toUpperCase();
 if(a.op==='setMaterial')return 'fabrication material '+(window.MoldMaterialGuide.profiles[a.materialId]?.name||a.materialId);
 if(a.op==='resize')return Object.keys(dimensionFields).filter(k=>a[k]!=null).map(k=>k+' '+a[k]+' mm').join(', ');
 if(a.op==='sew'){return [({fill:'tatami',satin:'satin','raised-satin':'raised satin',border:'satin border only',edge:'satin border',motif:'motif'})[a.style],a.pattern,a.direction==='auto'?'follow the shape':null,a.angle!=null?a.angle+'°':null,a.spacing!=null?a.spacing+' mm spacing':null,a.width!=null?a.width+' mm border':null].filter(Boolean).join(' · ');}
 return a.op+(a.color?' '+a.color:a.value!=null?' '+a.value:'');
}
const tips={stitch:'Satin runs side to side across a column and gives narrow strokes a continuous sheen. Tatami divides broad areas into shorter, staggered rows. Smaller row spacing increases coverage and stitch count.',vector:'Simplify removes redundant anchors along an outline. Corners, open ends and existing Bézier handles are protected.',mold:'Simplify reduces triangles within an error tolerance. A curved silhouette may limit how many faces can be removed.',builder:'Simplify softens a vessel profile or removes redundant outline points. Set a height in millimeters for a precise change.',bay:'Exposure lifts or lowers brightness in stops. Contrast changes the separation between light and dark tones. These settings develop the whole photo.'};
const examples={screen:'Set ink colour to navy',pattern:'Make it 20% smaller',laser:'Move it right 10 mm',fabrication:'Make it 20% smaller',stitch:'Add a satin border',vector:'Simplify',mold:'Simplify',builder:'Set height to 60 mm',bay:'Make it black and white'};
function book(){return {id:uid(),threads:[]};}
function restore(raw){return raw&&typeof raw.id==='string'&&Array.isArray(raw.threads)?{id:raw.id,active:raw.active,threads:raw.threads.filter(t=>t&&typeof t.id==='string'&&Array.isArray(t.messages)).slice(-120)}:book();}
// Each placement remembers its own size. The viewport always bounds the panel.
function panelSizing(name,panel,stage,dock,handle){
 const narrow=()=>window.innerWidth<=900;
 const key=()=>panel.dataset.layout==='floating'?'floating':narrow()?'bottom':'side';
 const pref='fervor-chat-size-v1-'+name;
 let saved={},drag=null;
 try{saved=JSON.parse(localStorage.getItem(pref))||{};}catch{}
 function save(){try{localStorage.setItem(pref,JSON.stringify(saved));}catch{}}
 function apply(){
  if(panel.hidden)return;
  const mode=key(),size=saved[mode],rect=(mode==='floating'?stage:dock).getBoundingClientRect();
  const holder=mode==='bottom'?stage.getBoundingClientRect():rect;
  dock.style.removeProperty('--dc-side');dock.style.removeProperty('--dc-bottom');
  panel.style.removeProperty('--dc-user-w');panel.style.removeProperty('--dc-user-h');
  panel.toggleAttribute('data-sized',!!size);
  handle.dataset.corner=mode==='side'?'sw':'ne';
  if(!size||!rect.width||!rect.height)return;
  const offset=parseFloat(getComputedStyle(panel).bottom)||62;
  const maxW=mode==='side'?Math.max(1,rect.width-Math.min(280,rect.width*.40)):Math.max(1,holder.width-(mode==='floating'?12:0));
  const maxH=Math.max(1,mode==='floating'?rect.height-offset-6:mode==='bottom'?rect.height*.72:rect.height);
  const clamp=(v,min,max)=>Math.round(Math.min(max,Math.max(Math.min(min,max),v)));
  const w=clamp(size.w,246,maxW),h=clamp(size.h,194,maxH);
  panel.style.setProperty('--dc-user-w',w+'px');panel.style.setProperty('--dc-user-h',h+'px');
  if(mode==='side')dock.style.setProperty('--dc-side',w+'px');
  if(mode==='bottom')dock.style.setProperty('--dc-bottom',h+'px');
 }
 function set(w,h){if(!Number.isFinite(w)||!Number.isFinite(h))return;saved[key()]={w,h};apply();
  saved[key()]={w:parseFloat(panel.style.getPropertyValue('--dc-user-w'))||w,h:parseFloat(panel.style.getPropertyValue('--dc-user-h'))||h};}
 function reset(){delete saved[key()];apply();save();}
 handle.addEventListener('pointerdown',e=>{
  if(e.button!==0||drag)return;e.preventDefault();e.stopPropagation();
  const rect=panel.getBoundingClientRect();drag={id:e.pointerId,x:e.clientX,y:e.clientY,w:rect.width,h:rect.height,mode:key()};
  panel.setAttribute('data-resizing','');handle.setPointerCapture(e.pointerId);
 });
 handle.addEventListener('pointermove',e=>{if(!drag||drag.id!==e.pointerId||key()!==drag.mode)return;
  const side=drag.mode==='side';set(drag.w+(e.clientX-drag.x)*(side?-1:drag.mode==='floating'?2:1),drag.h+(e.clientY-drag.y)*(side?1:-1));});
 function finish(){if(!drag)return;drag=null;panel.removeAttribute('data-resizing');save();}
 for(const event of ['pointerup','pointercancel','lostpointercapture'])handle.addEventListener(event,finish);
 handle.ondblclick=reset;
 handle.onkeydown=e=>{if(e.key==='Home'){e.preventDefault();reset();return;}
  const directions={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,1],ArrowDown:[0,-1]},direction=directions[e.key];
  if(!direction)return;e.preventDefault();e.stopPropagation();const rect=panel.getBoundingClientRect(),step=e.shiftKey?32:8;
  set(rect.width+direction[0]*step,rect.height+direction[1]*step);save();
 };
 const observer=new ResizeObserver(()=>requestAnimationFrame(apply));observer.observe(stage);observer.observe(dock);
 window.addEventListener('resize',apply);return apply;
}

function register(name,a){
 const button=document.querySelector('[data-design-chat="'+name+'"]'),stage=document.getElementById(a.stage);
 if(!button||!stage)return;
 const dock=stage.closest('.sl-body,.fvv-main,#ms-body,.md-body,.bay-work,.fv8-fab-body');
 if(!dock)return;
 const host=document.createElement('div');host.className='dc-layer';stage.append(host);
 const pins=node('div');pins.className='dc-pins';host.append(pins);
 const panel=node('section');panel.className='dc-card';panel.hidden=true;panel.id='design-chat-'+name;button.setAttribute('aria-controls',panel.id);button.setAttribute('aria-keyshortcuts','Meta+K Control+K');panel.setAttribute('aria-label','Design chat');host.append(panel);
 panel.innerHTML='<header><button type="button" data-move aria-label="Move chat">•••</button><strong>Design chat</strong><button type="button" data-new>New chat</button><button type="button" data-free>Unpin</button><button type="button" data-dock>Dock</button><button type="button" data-close aria-label="Close chat">×</button></header><div class="dc-controls"><select aria-label="Edit scope"><option value="all">Whole design</option><option value="selection">Current selection</option><option value="part">Pinned part</option></select><button type="button" data-pin>Pin on canvas</button><button type="button" data-threads aria-label="Previous conversations" title="Previous conversations">History</button><button type="button" data-report>Report a failure</button><button type="button" data-skills>Saved phrases</button></div><div class="dc-history" hidden></div><p class="dc-context"></p><div class="dc-log" role="log" aria-live="polite"></div><form><div class="dc-attachments" hidden></div><small class="dc-file-status" role="status" hidden></small><textarea rows="2" maxlength="2500" aria-label="Message to Fervor" placeholder="Ask about the design or describe an edit…"></textarea><div class="dc-send"><input type="file" data-images accept="image/png,image/jpeg,image/webp,image/gif" multiple hidden><button type="button" data-attach title="Choose, drop or paste reference images">＋ Image</button><button type="button" data-image-mode>Create image</button><button type="button" data-connection title="Conversation settings"></button><button type="submit">Send ↗</button></div></form>';
 const shortcut=node('kbd',/Mac|iPhone|iPad/.test(navigator.platform)?'⌘ K':'Ctrl K');shortcut.setAttribute('aria-hidden','true');button.append(shortcut);button.title='Ask about tools and settings, even offline · '+shortcut.textContent;
 const q=s=>panel.querySelector(s),input=q('textarea'),log=q('.dc-log'),scope=q('select'),mode=q('[data-connection]'),history=q('.dc-history');
 let thread=null,identity=null,placing=false,connected=false,localModel=null,dirtyPins=true,lastBook=null,pinMap=new Map(),inFlight=false,restoringUndo=false,epoch=0,encoding=false,docked=false,selectionAtClose=null;
 q('[data-skills]').hidden=!['builder','mold'].includes(name);
 q('[data-skills]').onclick=()=>profileLibrary(thread?.appliedProfile);
 const refs=window.FervorChatReferences;
 function icon(el,key,label){
  const graphic=window.FervorIcon?.(key,16);
  el.setAttribute('aria-label',label);el.title=label;
  if(graphic){el.innerHTML=graphic;el.classList.add('dc-icon');}
 }
 for(const [selector,key,label] of [
  ['[data-report]','flag','Report a bug'],['[data-new]','newChat','New chat'],['[data-close]','close','Close chat'],
  ['[data-pin]','pin','Pin on canvas'],['[data-threads]','versions','Conversation history'],
  ['[data-attach]','bay','Attach reference images'],['[type=submit]','send','Send message']
 ])icon(q(selector),key,label);
 const handle=node('button');handle.type='button';handle.className='dc-size-grip';
 const sizingHint='Resize chat · drag, use arrow keys, or double-click to reset';
 handle.textContent='↗';icon(handle,'sizeGrip',sizingHint);panel.append(handle);
 const sizePanel=panelSizing(name,panel,stage,dock,handle);
 const placement=window.FervorChatPosition(panel,stage,q('[data-free]'),q('[data-move]'),icon,()=>{if(docked)layout(false);});
 q('[data-free]').onclick=()=>{if(docked)layout(false);placement.toggle();};
 const domain=()=>a.workspace?.()||(name==='stitch'&&window.FervorScreen?.active?'screen':name),get=()=>a.book(),persist=()=>{a.save();dirtyPins=true;};
 function latest(){return thread&&get()?.threads.find(t=>t.id===thread.id);}
 function layout(side){
  const focus=panel.contains(document.activeElement)?document.activeElement:null,start=input.selectionStart,end=input.selectionEnd;
  if(side)placement.reset();
  docked=side;dock.classList.toggle('dc-open',side);panel.dataset.layout=side?'docked':'floating';
  const parent=side?dock:host;if(panel.parentNode!==parent)parent.append(panel);
  const toggle=q('[data-dock]');toggle.textContent=side?'Float':'Dock';
  icon(toggle,side?'floatChat':'panel',side?'Float above Design Chat':'Dock conversation beside canvas');sizePanel();toggle.setAttribute('aria-pressed',String(side));
  if(focus){focus.focus({preventScroll:true});if(focus===input)input.setSelectionRange(start,end);}
 }
 function close(focus=true){placement.reset();endCanvasActivity();selectionAtClose=a.selection?.()?.id||null;if(thread&&get()?.threads.includes(thread)){thread.draft=input.value;persist();}epoch++;inFlight=false;placing=false;host.classList.remove('placing');panel.hidden=true;stage.classList.remove('dc-chat-visible');dock.classList.remove('dc-open');history.hidden=true;button.setAttribute('aria-expanded','false');if(focus)button.focus({preventScroll:true});}
 function thumbnails(container,images,removable){
  for(const [index,image] of (images||[]).entries()){
   if(!refs?.safe(image.thumb))continue;
   const box=node('span');box.className='dc-thumbnail';
   const img=node('img');img.src=image.thumb;img.alt=image.name;img.title=image.name;box.append(img);
   if(removable){const remove=node('button','×');remove.type='button';remove.setAttribute('aria-label','Remove '+image.name);
    remove.onclick=()=>{thread.draftImages.splice(index,1);refs.remove(image);persist();draw();};box.append(remove);}
   container.append(box);
  }
 }
 function fileStatus(text){const status=q('.dc-file-status');status.textContent=text;status.hidden=!text;}
 async function attach(files){
  if(encoding||inFlight||!latest()||!files.length)return;
  const t=thread,b=get(),remaining=3-(t.draftImages?.length||0);
  if(!remaining){fileStatus('Three images are attached. Remove one to add another.');return;}
  encoding=true;fileStatus('Reading images…');draw();const errors=[];
  try{
   for(const file of [...files].slice(0,remaining)){
    try{const image=await refs.encode(file);
     if(get()!==b||!b.threads.includes(t)){refs.remove(image);break;}
     (t.draftImages||=[]).push(image);persist();
    }catch(e){errors.push(e.message||'Could not read this image.');}
   }
   if(files.length>remaining)errors.push('Up to three images fit in one message.');
  }finally{encoding=false;if(latest()===t)fileStatus(errors.join(' '));if(!panel.hidden)draw();}
 }
 function imageMode(on){
  if(!thread)return;thread.imageMode=on;if(on)thread.garmentMode=false;persist();draw();
 }
 q('[data-image-mode]').onclick=()=>{imageMode(!thread.imageMode);input.focus();};
 const picker=q('[data-images]');q('[data-attach]').onclick=()=>picker.click();
 const blankToggle=name==='stitch'?node('button','Clothing blank'):null;
 if(blankToggle){blankToggle.type='button';blankToggle.dataset.garmentMode='';blankToggle.title='Attach a clothing blank to build an editable 3D garment on device';q('[data-image-mode]').before(blankToggle);blankToggle.onclick=()=>{thread.garmentMode=!thread.garmentMode;if(thread.garmentMode){thread.imageMode=false;fileStatus('Attach a front image, plus an optional back image. Press Send to create the 3D blank.');picker.click();}persist();draw();};}
 picker.onchange=()=>{attach(Array.from(picker.files));picker.value='';};
 panel.addEventListener('paste',e=>{const files=[...(e.clipboardData?.files||[])].filter(f=>f.type.startsWith('image/'));if(files.length){e.preventDefault();e.stopPropagation();attach(files);}});
 for(const type of ['dragenter','dragover','dragleave','drop'])panel.addEventListener(type,e=>{
  if(!Array.from(e.dataTransfer?.types||[]).includes('Files'))return;
  e.preventDefault();e.stopPropagation();panel.classList.toggle('dc-drag',type==='dragover'||type==='dragenter');
  if(type==='drop')attach(e.dataTransfer.files);
 });
 function item(text,kind){const msg=node('div',text);msg.className='dc-message '+kind;log.append(msg);return msg;}
 function draw(){if(!thread)return;q('[data-pin]').setAttribute('aria-pressed',String(placing||!!thread.anchor));icon(q('[data-pin]'),thread.anchor?'unpin':'pin',thread.anchor?'Remove canvas note pin':'Pin a note on canvas');q('[data-threads]').setAttribute('aria-expanded',String(!history.hidden));scope.querySelector('[value=part]').disabled=!thread.target;scope.querySelector('[value=selection]').disabled=!a.selection?.();scope.value=thread.scope;scope.querySelector('[value=part]').textContent=thread.target?.name||'Pinned part';q('.dc-context').textContent=placing?'Click a point on the canvas. Escape cancels.':a.context(thread.scope==='part'?thread.target:thread.scope==='selection'?a.selection?.():null);
  a.clearTiles?.(log);log.replaceChildren();if(!thread.messages.length){const chips=node('div');chips.className='dc-chips';for(const label of (domain()==='screen'?['Make it 20% smaller','Set ink colour to navy','Explain the warnings']:domain()==='stitch'?['Make it 20% smaller','Add a satin border','Use linen fabric']:name==='builder'?['Check manufacturability','Lower profile','Make it 20% smaller','Explain the warnings']:name==='mold'?['Lower profile','Make it 20% smaller','Explain the warnings']:name==='fabrication'?['Make it 20% smaller','Move it right 10 mm','Explain the warnings']:name==='vector'?['Make it 20% smaller','Set colour to navy','Simplify paths']:[examples[name],'What would you suggest?'])){const ex=node('button',domain()==='screen'&&/satin|motif|fill/i.test(label)?'Set ink colour to navy':label);ex.type='button';ex.className='dc-example';ex.onclick=()=>send(ex.textContent);chips.append(ex);}const guide=node('button','Find a setting');
    guide.type='button';guide.className='dc-example';guide.onclick=()=>send('Find a setting');chips.prepend(guide);
    const imageStart=node('button','Create image');imageStart.type='button';imageStart.className='dc-example';imageStart.dataset.imageStart='';imageStart.onclick=()=>{imageMode(true);input.focus();};chips.append(imageStart);log.append(chips);}
  for(const m of thread.messages){const msg=item(m.text,m.role);if(m.viewIncluded){const caption=node('small','Workspace view included');caption.className='dc-view-caption';msg.append(caption);}if(Array.isArray(m.choices)&&m===thread.messages.at(-1)){const chips=node('div');chips.className='dc-chips';for(const choice of m.choices){const button=node('button',choice);button.type='button';button.className='dc-example';button.onclick=()=>send(choice);chips.append(button);}msg.append(chips);}if(m.navTopic && window.FervorNavigation.canGuide(m.navTopic)){
      msg.append(' ',window.FervorNavigation.action(m.navTopic));
    }else if(m.role==='assistant'&&domain()==='builder'){
      const routes=[[/wall thickness/i,'Set wall thickness','Show me wall thickness'],[/base thickness/i,'Set base thickness','Show me base thickness'],[/undercut|profile nodes|cavity depth|rim radius/i,'Adjust the rim or profile','Show me profile nodes'],[/process envelope|fabrication envelope|shrinkage|making settings/i,'Open material making settings','Show me making settings']];
      if(/\b(?:adjust|increase|reduce|change|required|review|verify|undercut|thickness|manufacturability)\b/i.test(m.text||''))for(const [re,topic,label] of routes)if(re.test(m.text||''))msg.append(' ',window.FervorNavigation.action('builder/'+topic,label));
    }if(m.undoToken){const undo=node('button','Undo change');undo.type='button';undo.dataset.chatUndo=m.undoToken;undo.onclick=async()=>{if(inFlight)return;const conversation=thread,bookId=get()?.id,token=m.undoToken;undo.disabled=true;inFlight=true;restoringUndo=true;try{const reply=await window.FervorChatEdits.undo(token);const current=get();if(current?.id!==bookId)return;const restored=current.threads.find(t=>t.id===conversation.id);if(!restored)return;thread=restored;identity=bookId;restored.messages.push({role:'assistant',text:reply});for(const message of restored.messages)if(message.undoToken===token)delete message.undoToken;persist();}catch(e){fileStatus(e.message);undo.disabled=false;}finally{restoringUndo=false;inFlight=false;if(!panel.hidden&&latest()===thread)draw();}};msg.append(document.createElement('br'),undo);}if(m.operation&&a.showSetting){const button=node('button','Show setting');button.type='button';button.onclick=()=>a.showSetting(m.operation);msg.append(document.createElement('br'),button);}if(m.customBlank){const edit=node('button','Edit custom 3D blank');edit.type='button';edit.onclick=()=>window.FervorCustomGarment.edit();msg.append(document.createElement('br'),edit);}if(m.artwork)window.FervorChatImages.card(msg,m.artwork,fileStatus);if(m.images?.length){const strip=node('div');strip.className='dc-sent-images';thumbnails(strip,m.images,false);msg.append(strip);}if(m.gallery&&a.tiles&&m===thread.messages.findLast(x=>x.gallery)){const grid=node('div');grid.className='dc-gallery';for(const tile of a.tiles(m.gallery)){tile.button.onclick=()=>send('Apply '+tile.title,{op:'sew',style:m.gallery,designPattern:tile.key});grid.append(tile.button);}log.append(grid);}}if(inFlight)item(thread.imageMode||window.FervorChatImages.request(thread.messages.at(-1)?.text||'')?'Creating image…':'Checking the current design…','status');log.scrollTop=thread.messages.at(-1)?.gallery?Math.max(0,(log.querySelector('.dc-gallery')?.offsetTop||0)-log.offsetTop-24):log.scrollHeight;
  log.setAttribute('aria-busy',String(inFlight));panel.toggleAttribute('data-working',inFlight||encoding);
  const imageToggle=q('[data-image-mode]');icon(imageToggle,'createImage',thread.imageMode?'Return to design chat':'Create an image from a description');imageToggle.setAttribute('aria-pressed',String(!!thread.imageMode));imageToggle.disabled=inFlight||encoding;imageToggle.hidden=true;for(const b of log.querySelectorAll('[data-image-start]'))b.hidden=true;
  if(blankToggle){blankToggle.hidden=domain()==='screen';blankToggle.setAttribute('aria-pressed',String(!!thread.garmentMode));blankToggle.disabled=inFlight||encoding;}
  input.placeholder=thread.garmentMode?'Front image first, optional back second. Add measurements or press Send…':thread.imageMode?'Describe the image to create…':thread.starter?'Describe the design you want to make…':'Ask about the design or describe an edit…';
  if(window.FervorPublicChat?.enabled&&!thread.garmentMode&&!thread.imageMode)input.placeholder='Ask about this view or describe your edits…';
  const service = window.FervorPublicChat;
  mode.textContent = service?.active ? 'API connected' : service?.enabled ? (window.FervorConnection?.state === 'connecting' ? 'Connecting…' : 'Retry connection') : service ? 'Use online AI' : 'On device';
  mode.title = service ? 'Online messages include the current design view. Open connection settings' : 'Built-in design commands and navigation help work offline.';const tray=q('.dc-attachments');tray.replaceChildren();thumbnails(tray,thread.draftImages,true);tray.hidden=!tray.childElementCount;
  q('[type=submit]').disabled=q('[data-new]').disabled=q('[data-threads]').disabled=inFlight||encoding;
  q('[data-attach]').disabled=inFlight||encoding||(thread.draftImages?.length||0)>=3;
 }
 mode.disabled = !window.FervorPublicChat;
 mode.onclick = () => {
   if (window.FervorPublicChat?.enabled && window.FervorConnection.state === 'online') {
     window.FervorConnection.refresh();
   } else window.FervorPublicChat?.configure();
 };
 function health() {
   connected = window.FervorPublicChat?.active === true;
   localModel = null;
 }
 for (const event of ['fervor:connection', 'fervor:connection-status']) {
   window.addEventListener(event, () => { health(); if (!panel.hidden) draw(); });
 }
 function show(t,side=panel.hidden?false:docked){if(!t)return;const opening=panel.hidden;if(thread!==t||panel.hidden){epoch++;inFlight=false;input.value=t.draft||'';fileStatus('');}thread=t;const b=get();identity=b?.id;if(b&&b.active!==t.id){b.active=t.id;persist();}placing=false;panel.hidden=false;stage.classList.add('dc-chat-visible');layout(side);input.placeholder=t.starter?'Describe the design you want to make…':'Ask about the design or describe an edit…';history.hidden=true;host.classList.remove('placing');button.setAttribute('aria-expanded','true');draw();position();input.focus({preventScroll:true});if(opening)window.FervorPublicChat?.openChat();health();}
 function make(target=null,anchor=null){const b=get();if(!b)return null;const t={id:uid(),scope:target?'part':'all',target,anchor,messages:[]};b.threads.push(t);persist();return t;}
 function open(){a.prepare?.();const b=get();if(!b)return;
  const existing=[...b.threads].reverse().find(t=>!t.anchor&&!t.target),sel=a.selection?.();
  const resumed=b.threads.includes(thread)?thread:b.threads.find(t=>t.id===b.active);
  if(resumed&&(!sel||sel.id===resumed.target?.id||sel.id===selectionAtClose||!thread)){show(resumed);return;}
  show(sel?(b.threads.find(t=>!t.anchor&&t.target?.id===sel.id)||make(sel)):existing||make());}
 function newChat(starter=false){
  a.prepare?.();if(!get())return;
  const t=make();t.starter=starter;persist();show(t,starter?false:!panel.hidden&&docked);
 }
 q('[data-new]').onclick=()=>newChat();
 q('[data-dock]').onclick=()=>layout(!docked);
 document.querySelectorAll('[data-start-design-chat="'+name+'"]').forEach(b=>b.addEventListener('click',()=>newChat(true)));
 for(const el of [host,button,panel])for(const event of ['pointerdown','pointerup','click','dblclick','wheel'])el.addEventListener(event,e=>e.stopPropagation());
 button.setAttribute('aria-expanded','false');button.onclick=()=>panel.hidden?open():close();q('[data-close]').onclick=()=>close();
 q('[data-pin]').onclick=()=>{if(inFlight)return;if(thread?.anchor){thread.anchor=null;thread.target=null;thread.scope='all';persist();draw();position();return;}placing=!placing;host.classList.toggle('placing',placing);draw();};
 scope.onchange=()=>{if(thread&&!inFlight){thread.scope=scope.value;persist();draw();}else if(thread)scope.value=thread.scope;};
 q('[data-threads]').onclick=()=>{history.hidden=!history.hidden;q('[data-threads]').setAttribute('aria-expanded',String(!history.hidden));if(history.hidden)return;history.replaceChildren();for(const t of [...get().threads].reverse()){const b=node('button',t.messages.find(m=>m.role==='user')?.text||t.draft||t.target?.name||(t.draftImages?.length?'Image references':'New conversation'));b.type='button';b.onclick=()=>show(t);history.append(b);}};
 stage.addEventListener('pointerdown',e=>{if(!placing||panel.contains(e.target)||pins.contains(e.target)||e.button!==0)return;e.preventDefault();e.stopImmediatePropagation();
  const picked=a.pick?.(e)||{},r=stage.getBoundingClientRect(),anchor=picked.anchor||{u:(e.clientX-r.left)/r.width,v:(e.clientY-r.top)/r.height};
  show(make(picked.target||null,anchor));},true);
 let canvasPointer=null,settleTimer=0;
 function endCanvasActivity(){
  clearTimeout(settleTimer);canvasPointer=null;delete panel.dataset.canvasActive;
 }
 function onCanvas(e){
  return !panel.hidden&&!placing&&!panel.contains(e.target)&&!host.contains(e.target)&&!button.contains(e.target);
 }
 function settle(){clearTimeout(settleTimer);settleTimer=setTimeout(endCanvasActivity,420);}
 stage.addEventListener('pointerdown',e=>{
  if(!onCanvas(e))return;
  clearTimeout(settleTimer);canvasPointer=e.pointerId;panel.dataset.canvasActive='true';
 },true);
 stage.addEventListener('wheel',e=>{
  if(!onCanvas(e))return;
  panel.dataset.canvasActive='true';if(canvasPointer===null)settle();
 },{passive:true,capture:true});
 function releaseCanvas(e){if(canvasPointer!==null&&canvasPointer===e.pointerId){canvasPointer=null;settle();}}
 for(const type of ['pointerup','pointercancel'])window.addEventListener(type,releaseCanvas,true);
 window.addEventListener('blur',endCanvasActivity);
 for(const type of ['pointerenter','focusin','keydown'])panel.addEventListener(type,endCanvasActivity);
 stage.addEventListener('pointerdown',e=>{if(!placing&&!panel.hidden&&!host.contains(e.target)&&!button.contains(e.target)&&panel.contains(document.activeElement))document.activeElement.blur();},true);
 input.addEventListener('input',()=>{if(thread&&latest()===thread){thread.draft=input.value;a.save();}});
 window.addEventListener('keydown',e=>{if(e.defaultPrevented||!(e.metaKey||e.ctrlKey)||e.altKey||e.key.toLowerCase()!=='k'||!button.getClientRects().length||button.hidden)return;
  const modal=[...document.querySelectorAll('dialog[open]')].at(-1);if(modal&&!modal.contains(button))return;
  e.preventDefault();e.stopImmediatePropagation();if(panel.hidden)open();else input.focus({preventScroll:true});},true);
 function position(){const b=get();if(!b||!stage.getClientRects().length||!stage.offsetWidth)return;
  if(dirtyPins||lastBook!==b){pins.replaceChildren();pinMap.clear();b.threads.filter(t=>t.anchor).forEach((t,i)=>{const p=node('button',String(i+1));p.type='button';p.className='dc-pin';p.setAttribute('aria-label','Open design note '+(i+1));p.onclick=()=>show(t);pins.append(p);pinMap.set(t,p);});dirtyPins=false;lastBook=b;}
  for(const [t,p] of pinMap){const pt=a.project?.(t.anchor,t.target)||t.anchor,visible=Number.isFinite(pt.u)&&pt.u>=0&&pt.u<=1&&pt.v>=0&&pt.v<=1;
   p.hidden=!visible;if(visible){p.style.left=pt.u*100+'%';p.style.top=pt.v*100+'%';}}
 }
 function poll(){if(panel.hidden&&!stage.getClientRects().length)return;const b=get();if(!panel.hidden&&!restoringUndo&&(b?.id!==identity||latest()!==thread)){close(false);thread=null;}
  if(!stage.getClientRects().length)return;button.hidden=!b;if(!b){if(lastBook){pins.replaceChildren();pinMap.clear();lastBook=null;}return;}
  if(!panel.hidden||lastBook!==b||dirtyPins||pinMap.size)position();}
 const timer=setInterval(poll,200);window.addEventListener('pagehide',e=>{if(!e.persisted)clearInterval(timer);},{once:true});
 async function send(raw,chosen=null){
  if(inFlight||encoding||!latest())return;
  const combined=/\b(?:and|then|both|all of|all from|all the|everything|those changes)\b|[;,\n]/i.test(raw) && !!window.FervorPublicChat?.enabled && !chosen;
  const preceding=thread.messages.at(-1),ordinal=raw.trim().toLowerCase().match(/^(?:(?:option|number|the) )?(1st|2nd|3rd|4th|first|second|third|fourth|[1-4])(?: one)?[.!]?$/);
  const pick=ordinal?({'first':0,'second':1,'third':2,'fourth':3}[ordinal[1]]??(parseInt(ordinal[1])-1)):-1;
  if(preceding?.choices?.[pick])raw=preceding.choices[pick];
  if(preceding?.choices?.length&&!ordinal){
    const answer=raw.trim().toLowerCase(),moves=preceding.choices.filter(x=>/^Move hoop \d+/i.test(x));
    if(moves.length && /^(?:(?:a |the |to |by |just |a little |little |bit |further |it |please |about )*(?:up|down|left|right|higher|lower)(?:\s+(?:a little|a bit|by|please|\d+(?:\.\d+)?|mm|cm|inches?|in))*|(?:by |about )?\d+(?:\.\d+)?\s*(?:mm|cm|inches?|in)?)$/i.test(answer)){
      const base=moves[0].match(/^Move hoop \d+/i)[0],direction=answer.match(/\b(up|down|left|right|higher|lower)\b/)?.[0]||moves[0].match(/\b(up|down|left|right|higher|lower)\b/i)?.[0];
      if(!moves.every(x=>x.match(/^Move hoop [0-9]+/i)[0]===base)&&direction && a.garmentChat){
        const amount=answer.match(/\d+(?:\.\d+)?\s*(?:mm|cm|inches?|in)?/)?.[0]?.trim()||'5 mm';
        const action=direction+' '+amount+(/\d$/.test(amount)?' mm':'');
        thread.messages.push({role:'user',text:raw},{role:'assistant',text:'Which hoop should move '+action+'?',choices:moves.map(m=>m.split(')')[0]+(m.includes(')')?')':'')+' '+action)});
        input.value='';thread.draft='';persist();draw();return;
      }
      if(moves.every(x=>x.match(/^Move hoop [0-9]+/i)[0]===base)&&direction){
        const distance=answer.match(/\d+(?:\.\d+)?\s*(?:mm|cm|inches?|in)?/)?.[0]||moves[0].match(/(\d+(?:\.\d+)?) mm$/)?.[0]||'5 mm';
        raw=base+' '+direction+' '+distance.trim()+(/\d$/.test(distance.trim())?' mm':'');
      }
    }
  }
  const images=thread.draftImages||[],text=raw.trim()||(images.length?(thread.garmentMode?'Create a custom 3D clothing blank.':'Discuss these reference images.'):'');if(!text)return;
  if(!chosen&&/^\s*(?:please\s+)?(?:check fabrication|fabrication check|check (?:this|my) (?:job|design) for fabrication)[.! ]*$/i.test(text)){input.value='';thread.draft='';persist();await window.FervorIntelligence.open(window.FervorApp.active());return;}
  const t=thread,b=get(),token=++epoch,sourceWorkspace=window.FervorApp?.active(),sourceId=a.documentId?.()||b?.id,selectionId=t.scope==='selection'?a.selection?.()?.id:null,commandDomain=domain();
  if(commandDomain==='builder'&&!chosen&&!images.length&&!t.imageMode&&isVesselManufacturingQuestion(text)){
    const reply=t.scope==='all'?vesselManufacturingReport(window.FervorMold?.builderDefinition?.(),window.MoldMesh):'Choose Whole design to check the complete vessel profile.';
    t.messages.push({role:'user',text},{role:'assistant',text:reply});
    t.draft='';input.value='';fileStatus('');t.proposal=null;t.pendingProfile=null;t.materialDialogue=null;
    persist();draw();position();return;
  }
  if(!chosen&&!images.length&&!t.imageMode&&!t.garmentMode){
    const guide=window.FervorNavigation.answer(commandDomain,text,preceding?.navTopic);
    if(guide){
      t.messages.push({role:'user',text},{role:'assistant',...guide});
      t.draft='';input.value='';fileStatus('');t.proposal=null;t.pendingProfile=null;t.materialDialogue=null;
      persist();draw();return;
    }
  }
  const garmentRequest=name==='stitch'&&!chosen&&(t.garmentMode||/\b(?:custom|3d|three dimensional)\b.*\b(?:garment|clothing|blank|t[- ]?shirt|hoodie)\b|\b(?:garment|clothing|blank|t[- ]?shirt|hoodie)\b.*\b(?:3d|custom)\b/i.test(text));
  const imageRequest=!garmentRequest&&!chosen&&window.FervorChatImages.request(text,t.imageMode);
  if(imageRequest&&window.FervorWebServices?.hosted){fileStatus('Image generation is not enabled in this web beta. Attach a reference image for design chat instead.');return;}if(imageRequest&&images.length){fileStatus('Create image starts from text. Remove the references or return to design chat.');return;}
  if(imageRequest&&!connected){await health();if(epoch!==token||latest()!==t)return;if(!connected){fileStatus('Image generation uses a connected image service. For an on-device design, return to design chat and try “'+examples[name]+'”.');return;}}
  const normalized=clean(text),all=/\b(entire|whole|full) (?:canvas|design|model|image|photo|drawing)\b|\ball (?:parts|shapes|objects|layers)\b/i.test(normalized);
  if(all)t.scope='all';const target=t.scope==='part'?t.target:t.scope==='selection'?a.selection?.():null;
  const advisory=question(normalized)||/^(maybe|i wonder|what if|help me choose)\b/.test(normalized), prior=t.proposal||null;
  const visibility=commandDomain==='stitch'&&!chosen?galleryFor(normalized):null;
  const checking=!!a.deviceReport&&/\b(?:printable|printability|fit (?:in |on )?(?:my |the |this )?(?:machine|printer|bed)|(?:can|will) (?:this|it|my design|my model) (?:fit|print)|(?:check|inspect) (?:machine|device|bed|build volume))\b/.test(normalized);
  const simulate=!!a.simulate&&!advisory&&/^(?:please )?(?:simulate(?: (?:this|the|my))?(?: (?:build|print|model|design))?|show (?:me )?(?:how (?:this|it) (?:is|would be|gets) (?:made|printed|cut)|(?:the )?(?:print|build|fabrication) (?:preview|simulation))|preview (?:the )?(?:build|print))[.! ]*$/.test(normalized);
  const precision=['builder','mold'].includes(name)?precisionRequest(text,t.lastAction,target):null;
  const profileContext=a.context(target);
  const profileApproval=!chosen&&!images.length&&/^(?:yes|okay|ok|apply|apply it|do it|go ahead)[.! ]*$/i.test(text.trim())&&t.pendingProfile;
  const matchingApproval=profileApproval&&t.scope==='all'&&profileApproval.signature===JSON.stringify([commandDomain,profileContext]);
  const profile=(!combined&&!chosen&&!images.length&&!advisory)?profileTurn(text,commandDomain,t.scope,profileContext,t.pendingProfile,loadChatSkills()):null;
  const acceptMaterial=!chosen&&!images.length&&prior?.op==='setMaterial'&&/^(?:yes|use that|make it that|change it to that|apply it|do it)[. !]*$/i.test(text.trim());
  const proposalKey=JSON.stringify([sourceId,t.scope,profileContext,fabricationTools(commandDomain)?.read()?.fabrication?.id||null]);
  const proposed=chosen||(acceptMaterial&&t.materialProposalKey===proposalKey&&prior)||(!images.length&&namedMaterial(text,commandDomain))||(matchingApproval&&t.proposal)||precision?.action||(!precision&&parse(commandDomain,text,prior,t.lastAction));
  const candidate=validate(commandDomain,proposed);
  t.messages.push({role:'user',text,...(images.length?{images}:{})});t.draftImages=[];fileStatus('');t.draft='';input.value='';inFlight=true;persist();draw();
  const valid=()=>get()===b&&epoch===token&&latest()===t&&window.FervorApp?.active()===sourceWorkspace&&(a.documentId?.()||get()?.id)===sourceId&&(t.scope!=='selection'||a.selection?.()?.id===selectionId);
  try{
   const materialKey=JSON.stringify([commandDomain,sourceId,t.scope,profileContext]);
   const held=t.materialDialogue?.key===materialKey?t.materialDialogue:null;
   const material=!combined&&!chosen&&!images.length&&['builder','mold'].includes(commandDomain)&&t.scope==='all'?materialTurn(text,held,connected):null;
   if(!chosen&&!images.length&&/^(?:what(?:'s| is) (?:the |my |its |this (?:design.s |model.s )?)?(?:current )?(?:fabrication )?material|what material (?:is (?:this|it)(?: made (?:of|from))?|am i using))\??$/i.test(text.trim())){
    const tool=fabricationTools(commandDomain);
    if(tool){const id=tool.read()?.fabrication?.id;t.materialDialogue=null;t.proposal=null;t.pendingProfile=null;
     t.messages.push({role:'assistant',text:id?'Current fabrication material: '+tool.profiles[id].name+'.':'This design has no assigned fabrication material.'});return;}
   }
   if(acceptMaterial&&t.materialProposalKey!==proposalKey){
    t.proposal=null;t.messages.push({role:'assistant',text:'The target changed. Ask for a material recommendation for this design.'});return;
   }
   if(material){
    t.pendingProfile=null;t.proposal=null;t.materialDialogue=null;
    if(material.apply){
     if(!valid())return;
     t.messages.push({role:'assistant',text:assignFabricationMaterial(commandDomain,t.scope,material.apply)});
    }else{
     t.materialDialogue={...material.state,key:materialKey};
     t.messages.push({role:'assistant',text:material.reply,choices:material.choices});
    }
    return;
   }
   t.materialDialogue=null;
   if(profile){
    t.pendingProfile=profile.recipe||null;t.proposal=profile.proposal||null;
    t.messages.push({role:'assistant',text:profile.reply,...(profile.proposal?{choices:['Apply it','Less than that']}: {})});return;
   }
   if(profileApproval&&!matchingApproval){
    t.proposal=null;t.pendingProfile=null;t.messages.push({role:'assistant',text:'The design or scope changed. Ask for the adjustment again so I can use its current dimensions.'});return;
   }
   if(!matchingApproval){if(t.pendingProfile)t.proposal=null;t.pendingProfile=null;}
   if(t.scope==='selection'&&!target){t.messages.push({role:'assistant',text:'Select a single editable part, or choose Whole design.'});return;}
   if(!combined&&candidate?.op!=='setMaterial'&&!matchingApproval&&!advisory&&!chosen&&!images.length&&window.FervorChatEdits&&['stitch','screen','vector','mold','pattern','laser'].includes(commandDomain)){const result=await window.FervorChatEdits.execute(commandDomain,text,target,valid);if(result){if(valid())t.messages.push({role:'assistant',text:result.reply,choices:result.choices,...(result.undoToken?{undoToken:result.undoToken,scope:result.scope}: {})});return;}}
   if(garmentRequest){const source=images.length?images:t.messages.findLast(m=>m.role==='user'&&m.images?.length)?.images;if(!source?.length)throw Error('Attach the front image of the clothing blank first.');const reply=await window.FervorCustomGarment.fromReferences(source,text,valid);if(!valid())return;t.garmentMode=false;t.messages.push({role:'assistant',text:reply,customBlank:true});return;}
   if(!combined&&name==='stitch'&&!chosen&&!images.length&&!advisory&&valid()){const custom=window.FervorPoseUI?.chat(text);if(custom){t.messages.push({role:'assistant',text:custom});return;}}
   if(imageRequest){
    const result=await window.FervorChatImages.generate(imageRequest);
    t.messages.push({role:'assistant',text:'Created an image and saved the original in Bay.',artwork:result});t.imageMode=false;
    if(get()===b){persist();await a.flush?.();}
    return;
   }
   if(!combined&&!chosen&&!images.length&&!target&&!advisory&&a.garmentChat){
    const response=a.garmentChat(text,t.garmentAction);if(response){
      if(response.action)t.garmentAction=response.action;
      t.messages.push({role:'assistant',text:response.text,choices:response.choices,garmentEdit:response.action});return;
    }
   }
   const vague=/^(?:please )?(?:make (?:it|this)(?: look)? (?:better|nicer|cleaner|more refined)|clean (?:this|it) up|improve (?:this|it)|help me (?:refine|improve) (?:this|it))[.! ]*$/i.test(text.trim());
   const onlineService = window.FervorPublicChat;
   // A first question can arrive while the service is waking. Keep that turn in this thread.
   if (onlineService?.enabled && navigator.onLine && !onlineService.active && !chosen && (combined || advisory || vague || images.length || !candidate)) {
     const ready = await window.FervorConnection.refresh();
     if (!valid()) return;
     if (!ready && onlineService.enabled && navigator.onLine) {
       t.draft = text;
       input.value = text;
       throw Object.assign(Error('Online design chat could not connect. Your message is ready to retry.'),{reportCode:'connection'});
     }
   }
   if(vague&&!window.FervorPublicChat?.active&&!connected&&!localModel&&!chosen&&!images.length){
    const choices=name==='stitch'?(a.context(target).includes('Hoop ')?['Use brushed pile fabric','Show back','List hoop placements']:['Smoother edges','Clean up small bits','Add a satin border']):name==='vector'?['Simplify paths','Change the outline to black']:['Smooth the surface','Simulate build'];
    t.messages.push({role:'assistant',text:'Which change would you like to see first?',choices});return;
   }
   let reply='',act=candidate,propose=null,batch=[];
   if(!chosen&&t.lastIssue&&/^(?:why|how come|what happened|what went wrong)\b/.test(normalized)&&/change|appl|fail|work|happen|wrong/.test(normalized)){
    t.messages.push({role:'assistant',text:t.lastIssue});return;
   }
   if(!combined&&precision?.clarify&&!advisory){t.lastIssue=precision.clarify;t.messages.push({role:'assistant',text:precision.clarify});return;}
   if(checking&&!combined){t.messages.push({role:'assistant',text:a.deviceReport()});return;}
   if(simulate&&!combined){t.messages.push({role:'assistant',text:'Opening the orbital fabrication preview.'});persist();await a.simulate();if(get()===b&&!panel.hidden)close(false);return;}
   if(visibility&&!combined){t.proposal=null;t.messages.push({role:'assistant',gallery:visibility,text:'Choose a '+(visibility==='fill'?'tatami':visibility)+' pattern to apply.'});return;}
   const scopedPart=!target&&!all&&/\b(?:only (?:the |this )?(?:ear|head|tail|leg|letter)|(?:on|to|around) (?:the |its )?(?:ear|head|tail|leg))\b/.test(normalized);
   const complexOnline=window.FervorPublicChat?.active && (text.trim().split(/\s+/).length>12 || /[?]|\b(?:because|except|instead|while|but|and then|without)\b/i.test(text));
   const direct=chosen||(!combined&&!complexOnline&&!images.length&&!advisory&&!scopedPart&&candidate&&!/\b(?:and (?:then |also )?(?:add|remove|make|change|set|cut|apply|move|turn|resize|draw)|except|instead of)\b/.test(normalized));
   let data=null;
   if(!direct&&!scopedPart&&(window.FervorPublicChat?.active||connected||localModel)){
    try{
     const before=editorState(commandDomain,t.scope,a.context(target));const messages=refs?await refs.turns(t.messages):t.messages.slice(-16);if(!valid())return;
     let currentView=null;
     try { currentView=await refs.view(await a.captureView?.()); } catch {}
     if(!valid())return;
     if(currentView){t.messages.at(-1).viewIncluded=true;draw();}
     const cloud=window.FervorPublicChat;const res=await (cloud?.request||fetch)('/api/design-chat',{method:'POST',headers:{'Content-Type':'application/json',...window.FervorWebServices?.headers()},body:JSON.stringify({chatVersion:2,currentView,workspace:commandDomain,scope:t.scope,context:a.context(target),messages,proposal:prior,editor:before})});
     if(!res.ok){const detail=await res.json().catch(()=>({}));
        throw Object.assign(Error(detail.error||'Online AI could not complete this request.'),{reportCode:res.status===429?'usage-limit':'service-error'});}
     if(res.ok){
      data=await res.json();
      if(!valid())return;
      if((data.action||data.actions?.length) && JSON.stringify(editorState(commandDomain,t.scope,a.context(target)))!==JSON.stringify(before)){
       t.proposal=null;t.messages.push({role:'assistant',text:'The design changed while I was considering the edit. Ask again using the current design.'});return;
      }
     }
    }catch(error){throw Object.assign(error,{reportCode:error.reportCode||'connection'});}
    if(!valid())return;
   }
   if(direct){act=candidate;}
   else if(data){
    if(data.intent==='browse'&&a.tiles&&['motif','satin','fill','embossed'].includes(data.gallery)){t.messages.push({role:'assistant',gallery:data.gallery,text:data.reply||'Choose a pattern to apply.'});t.proposal=null;return;}
    const actions=data.actions ?? (data.action?[data.action]:[]);
    if(!Array.isArray(actions)||actions.length>6)throw Error('The edit plan could not be read. Please retry.');
    batch=actions.map(action=>validate(commandDomain,action));
    if(batch.some(action=>!action))throw Error('This plan contains an unsupported edit. The design is unchanged.');
    if(batch.length>1 && batch.slice(0,-1).some(action=>['signet','modelFromImage'].includes(action.op)||name==='builder'&&['resize','cutHole'].includes(action.op)))throw Error('Finish the edits in this workspace before changing to a new model.');
    const parsed=batch[0];reply=data.reply||'';
    act=data.intent==='edit'&&!advisory?parsed:null;
    if(data.intent==='edit'&&!act&&!advisory){reply=reply||'No supported command was returned for this edit.';t.lastIssue=reply;}propose=(data.intent==='suggest'||advisory)&&batch.length===1?parsed:null;
   }else if(!advisory&&scopedPart){act=null;reply='Pin the part you mean, then send the edit in that note.';}
   else if(images.length&&!candidate){act=null;reply='Saved '+images.length+' reference image'+(images.length===1?'':'s')+' in this conversation. Describe the detail you want to use, or ask to build a model from the reference in Mold.';}
   else if(advisory||/^(?:hi|hello|hey|help)[!. ]*$/.test(normalized)){const answer=localAnswer(name,normalized,a.context(target),candidate);act=null;propose=answer.proposal;reply=answer.reply;}
   else if(candidate&&!direct){act=null;reply='Which change should I apply first? Give me one edit and I’ll keep the rest of the design as it is.';}
   else if(!act&&proposed){reply=name==='stitch'&&proposed.op==='sew'?'Use 0.25–1 mm for stitch spacing or 0.8–6 mm for border width.':'That operation or value is unavailable in this workspace.';}
   else if(!act){reply='What would you like to change? Try “'+examples[name]+'”. Name the part and the change you want.';}
   if(!valid())return;
   if(act){t.lastIssue=null;
    const receipts=[];
    for(const command of (data && batch.length ? batch : [act])){
    if(!valid())return;
    act=command;
    let result;
    try {
    if(act.op==='modelFromImage'){
     const source=t.messages.findLast(m=>m.role==='user'&&m.images?.length);
     if(target)result='Choose Whole design to build a model from a reference.';
     else if(!source)result='Attach the image you want to build from.';
     else if(source.images.length!==1)result='Attach the one image to use for this model in a new message.';
     else{const ref=source.images[0],data=await refs.source(ref);if(!valid())return;
      result=await window.FervorMoldStudio.fromReference(data,ref.name,name==='builder',valid);}
    }else if(act.op==='setMaterial'){
     if(!valid())return;
     result=assignFabricationMaterial(commandDomain,t.scope,act.materialId);
    }else result=await a.apply(act,target,valid);
    } catch(error) { if(!receipts.length)throw error;receipts.push(error.message||'The next edit failed.');break; }
    if(matchingApproval){
     const message=typeof result==='string'?result:result?.reply||'';
     if(/resized the target|undo is available/i.test(message))t.appliedProfile={axis:profileApproval.axis,percent:profileApproval.percent};
     t.pendingProfile=null;
    }
    if(result?.workspace&&result.documentId&&epoch===token){
     t.messages.push({role:'assistant',text:[...receipts,result.reply].join('\n')});t.proposal=null;t.lastAction=act;
     if(get()===b)persist();
     const next=structuredClone(t),side=docked;close(false);
     workspaces.get(result.workspace)?.adopt(next,result.documentId,side);return;
    }
    if(!valid())return;
    const receipt=typeof result==='string'?result:'No change was applied.';
    receipts.push(receipt);t.proposal=null;t.lastAction=act;
    if(/^(?:no |choose |return to |open |select |color is locked|attach |cannot |could not )/i.test(receipt))break;
    }
    reply=receipts.join('\n');
   }
   else if(propose){t.proposal=propose;t.materialProposalKey=propose.op==='setMaterial'?proposalKey:null;}
   else if(!advisory)t.proposal=null;
   if(data&&!act&&!reply)reply='What would you like to explore next?';t.messages.push({role:'assistant',text:(reply||'Describe the change you want.').slice(0,5000),...(act?{operation:structuredClone(act),target:target?.id||null}:{})});
  }catch(e){if(valid()){if((imageRequest||e.reportCode)&&!input.value){t.draft=text;input.value=text;}t.lastIssue=String(e.message||e).slice(0,500);t.messages.push({role:'assistant',text:t.lastIssue});if(e.reportCode)void reportFailure(t,e.reportCode,true);}}
  finally{if(valid()){inFlight=false;persist();draw();position();}}
 }
 async function reportFailure(conversation, code, automatic) {
  const entry={role:'assistant',text:'Chat failure report · '+code,reportCode:code};
  conversation.messages.push(entry);
  const service=window.FervorPublicChat;
  const finish=message=>{
   entry.text='Chat failure · '+code+' · '+message;
   if(get()?.threads.includes(conversation)){
    persist();if(thread===conversation&&!panel.hidden)draw();
   }
  };
  if(!service?.report){finish('Recorded in this conversation.');return;}
  try {
   await service.report(name,code,automatic);
   finish('Sent to FERVOR.');
  } catch {finish('Recorded here. Use the flag to send again when connected.');}
 }
 q('[data-report]').onclick=()=>window.FervorBugReport(name,async()=>refs.view(await a.captureView?.()));
 q('form').onsubmit=e=>{e.preventDefault();send(input.value);};
 input.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();send(input.value);}});
 panel.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Escape'){e.preventDefault();close();}});
 stage.addEventListener('keydown',e=>{if(placing&&e.key==='Escape'){placing=false;host.classList.remove('placing');draw();}},true);
 workspaces.set(name,{capture:async()=>refs.view(await a.captureView?.()),open,show,make,send,close,newChat,adopt(previous,id,side=false){
  const b=get();if(b?.id!==id)return;
  const t={...previous,id:uid(),anchor:null,target:null,scope:'all',draft:''};
  b.threads.push(t);persist();show(t,side);
 },draft(text){input.value=text||'';input.focus();}});return workspaces.get(name);
}
window.FervorDesignChat={report(w){const active=[...workspaces].find(([key,entry])=>document.querySelector('[data-design-chat="'+key+'" ]')?.getClientRects().length);const [key,entry]=active||[w,workspaces.get(w)];return window.FervorBugReport(key,entry?.capture);},book,restore,register,validate,hasContent:b=>!!b?.threads.some(t=>t.draft?.trim()||t.draftImages?.length||t.messages.length),start(w){workspaces.get(w)?.newChat(true);},dismiss(w){workspaces.get(w)?.close(false);},draft(w,text){const x=workspaces.get(w);if(!x)return;x.open();x.draft(text);},open(w){workspaces.get(w)?.open();},fromNote(w,target,anchor,text){const x=workspaces.get(w);if(!x)return;const t=x.make(target,anchor);if(!t)return;if(text)t.messages.push({role:'user',text:'Design note: '+text});x.show(t);}};
})();
