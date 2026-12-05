/* Original, editable studio examples. Recipes are immutable; opening creates a copy. */
(()=>{'use strict';
const circle=(x,y,rx,ry=rx,n=64)=>Array.from({length:n},(_,i)=>({x:x+rx*Math.cos(i/n*Math.PI*2),y:y+ry*Math.sin(i/n*Math.PI*2)}));
const polygon=a=>a.map(([x,y])=>({x,y})),shape=(name,loops,fill,stroke='none',strokeWidth=0)=>({id:name,name,fill,stroke,strokeWidth,fillRule:'evenodd',lastFill:fill,visible:true,locked:false,contours:loops.map(points=>({closed:true,nodes:points.map(p=>({...p,in:null,out:null}))}))});
const leaf=(x,y,sx,sy,a=0)=>Array.from({length:48},(_,i)=>{const t=i/48*Math.PI*2,u=Math.cos(t)*sx,v=Math.sin(t)*Math.sin(t)*Math.sign(Math.sin(t))*sy;return {x:x+u*Math.cos(a)-v*Math.sin(a),y:y+u*Math.sin(a)+v*Math.cos(a)}});
function artwork(kind,colors=['#273e36','#b89a5e','#e5d7b8']){const [a,b,c]=colors,parts=[];
 if(kind==='monogram'){parts.push(shape('N',[polygon([[115,440],[115,200],[158,200],[260,360],[260,200],[306,200],[306,440],[263,440],[160,280],[160,440]])],a));parts.push(shape('O',[circle(410,320,83,125),circle(410,320,39,80).reverse()],a));parts.push(shape('M',[polygon([[523,440],[523,200],[568,200],[628,326],[688,200],[733,200],[733,440],[690,440],[690,292],[645,385],[611,385],[566,292],[566,440]])],a));parts.push(shape('U',[polygon([[765,200],[809,200],[809,370],...Array.from({length:25},(_,i)=>[844+35*Math.cos(Math.PI-i/24*Math.PI),370+35*Math.sin(Math.PI-i/24*Math.PI)]),[879,200],[923,200],[923,370],...Array.from({length:25},(_,i)=>[844+79*Math.cos(i/24*Math.PI),370+79*Math.sin(i/24*Math.PI)])])],a));}
 else if(kind==='ginkgo'){for(const sign of [-1,1]){const pts=[{x:480,y:475}];for(let i=0;i<=48;i++){const t=-Math.PI*.93+i/48*Math.PI*.76;pts.push({x:480+Math.cos(t)*245*sign,y:425+Math.sin(t)*240});}parts.push(shape(sign<0?'Left ginkgo fan':'Right ginkgo fan',[pts],sign<0?a:b));}parts.push(shape('Stem',[polygon([[472,420],[490,420],[512,540],[495,540]])],a));}
 else if(kind==='flower'){for(let j=0;j<7;j++){const t=j/7*Math.PI*2;parts.push(shape('Petal '+(j+1),[leaf(480+Math.cos(t)*135,310+Math.sin(t)*135,115,48,t)],j%2?a:b));}parts.push(shape('Flower heart',[circle(480,310,65)],c));parts.push(shape('Stem',[polygon([[471,455],[489,455],[501,570],[483,570]])],a));}
 else if(kind==='crane'){parts.push(shape('Wing',[polygon([[147,375],[397,120],[476,342],[731,180],[621,366],[810,408],[524,434],[490,494],[452,432],[325,438]])],a));parts.push(shape('Neck',[polygon([[482,387],[532,289],[603,265],[635,239],[627,280],[572,308],[543,418]])],a));parts.push(shape('Sun',[circle(744,194,51)],b));parts.push(shape('Waterline',[polygon([[183,510],[778,510],[778,525],[183,525]])],b));}
 else if(kind==='horizon'){for(let j=0;j<4;j++){const pts=[];for(let i=0;i<=32;i++)pts.push({x:180+i*19,y:210+j*70+Math.sin(i/32*Math.PI*2+j*.8)*32});for(let i=32;i>=0;i--)pts.push({x:180+i*19,y:251+j*70+Math.sin(i/32*Math.PI*2+j*.8)*32});parts.push(shape('Wave '+(j+1),[pts],[a,b,c,a][j]));}parts.push(shape('Rising sun',[circle(690,130,49)],b));}
 else if(kind==='orbit'){parts.push(shape('Orbital ring',[circle(480,320,228,179),circle(480,320,197,148).reverse()],a));parts.push(shape('Disc',[circle(480,320,104)],b));parts.push(shape('Satellite',[circle(686,210,47)],c));parts.push(shape('Axis',[polygon([[200,447],[756,170],[766,192],[211,468]])],a));}
 else if(kind==='grid'){for(let j=0;j<5;j++)for(let k=0;k<7;k++){if((j+k)%4===0)continue;const x=180+k*89,y=110+j*89;parts.push(shape('Tile '+(j*7+k),[polygon([[x,y],[x+61,y],[x+61,y+61],[x,y+61]])],(j+k)%2?a:b));}}
 else if(kind==='badge'){parts.push(shape('Frame',[circle(480,320,235,235),circle(480,320,220,220).reverse()],a));parts.push(...artwork('ginkgo',[a,b,c]).map(s=>({...s,contours:s.contours.map(c=>({...c,nodes:c.nodes.map(p=>({...p,x:480+(p.x-480)*.55,y:320+(p.y-320)*.55}))}))})));}
 return parts;
}
const entries=[
 ['embro-ginkgo','Ginkgo study','stitch','Fill embroidery','Botanical','ginkgo',{kind:'tshirt',color:'#e4dfd2',material:'jersey',width:94,style:'tatami'}],
 ['embro-monogram','Studio monogram','stitch','Satin lettering','Identity','monogram',{kind:'sweatshirt',color:'#263b36',material:'fleece',width:108,style:'satin',colors:['#e8d7a7','#b89a5e','#e5d7b8']}],
 ['embro-crane','Crane at dawn','stitch','Multicolour embroidery','Nature','crane',{kind:'tshirt',color:'#ddd1b9',material:'jersey',width:118,style:'tatami',colors:['#263d4a','#be6845','#dfc995']}],
 ['embro-flower','Field flower','stitch','Multicolour embroidery','Botanical','flower',{kind:'sweatshirt',color:'#b9b3a1',material:'fleece',width:104,style:'tatami',colors:['#344a3e','#8e4c46','#dab675']}],
 ['embro-badge','Botanical badge','stitch','Border embroidery','Botanical','badge',{kind:'tshirt',color:'#d0b88d',material:'jersey',width:116,style:'auto'}],
 ['embro-horizon','Woven horizon','stitch','Fill embroidery','Landscape','horizon',{kind:'longtee',color:'#d4d1bd',material:'jersey',width:120,style:'tatami',colors:['#244e59','#b18056','#d2ae72']}],
 ['print-orbit','Orbit atelier','screen','Spot-colour print','Geometric','orbit',{kind:'tshirt',color:'#1f3034',material:'jersey',width:190,colors:['#e1d5af','#c27348','#8aa19b']}],
 ['print-horizon','Horizon field','screen','Spot-colour print','Landscape','horizon',{kind:'tshirt',color:'#e1d7c0',material:'jersey',width:220,colors:['#285d67','#bc7746','#d7b777']}],
 ['print-flower','Botanic edition','screen','Spot-colour print','Botanical','flower',{kind:'sweatshirt',color:'#ded5c4',material:'fleece',width:170,colors:['#354c3a','#a44a3d','#d69c5f']}],
 ['print-monogram','Raised studio mark','screen','Relief print','Identity','monogram',{kind:'sweatshirt',color:'#282c34',material:'fleece',width:190,effect:'puff',colors:['#e6d2b0','#b89a5e','#e5d7b8']}],
 ['vector-orbit','Orbit identity','vector','Logo','Geometric','orbit',{proof:'brass',colors:['#2d4b49','#c29658','#acb9a5']}],
 ['vector-monogram','NOMU letterforms','vector','Lettering','Identity','monogram',{proof:'bronze',colors:['#324c41','#c29658','#acb9a5']}],
 ['vector-flower','Petal system','vector','Illustration','Botanical','flower',{proof:'ceramic',colors:['#2f4a3e','#a15e50','#d5b77c']}],
 ['vector-grid','Architectural rhythm','vector','Pattern','Geometric','grid',{proof:'aluminium',colors:['#35434a','#a8b9b5','#e2d6bb']}],
 ['mold-vessel','Fluted vessel','mold','Vessel','Objects','vessel',{material:'ceramic',color:'#d7c3a7',height:125,radius:49,flutes:20}],
 ['mold-signet','Wave signet','mold','Jewellery','Accessories','signet',{material:'gold',color:'#c8a45c',height:25,radius:10}],
 ['mold-cup','Tidal candle cup','mold','Vessel','Objects','cup',{material:'ceramic',color:'#527270',height:80,radius:54,flutes:9}],
 ['mold-pendant','Orbit pendant','mold','Jewellery','Accessories','pendant',{material:'silver',color:'#bfc3c5',height:40,radius:22}],
 ['pattern-market','Market tote','pattern','Bag pattern','Everyday','tote',{width:360,height:400,depth:95,handle:150,color:'#cfb387',material:'Canvas'}],
 ['pattern-book','Indigo book tote','pattern','Bag pattern','Everyday','tote',{width:285,height:390,depth:70,handle:135,color:'#334f60',material:'Denim'}],
 ['pattern-weekend','Weekend linen tote','pattern','Bag pattern','Everyday','tote',{width:430,height:335,depth:120,handle:170,color:'#d8d2ba',material:'Linen'}],
 ['laser-coaster','Botanical coaster','laser','Cut and engrave','Botanical','coaster',{width:102,height:102,thickness:4,color:'#be9a67',material:'Birch plywood'}],
 ['laser-tag','Orbit key tag','laser','Cut and engrave','Accessories','tag',{width:65,height:38,thickness:2,color:'#c5a46c',material:'Brass'}],
 ['laser-plate','Studio nameplate','laser','Cut and engrave','Identity','plate',{width:160,height:75,thickness:5,color:'#977351',material:'Walnut'}]
].map(([id,name,workspace,type,category,art,recipe])=>Object.freeze({id,name,workspace,type,category,art,recipe:Object.freeze(recipe),description:({stitch:'Editable contours, thread colours and stitch recipes.',screen:'Editable print regions, ink colours and garment placement.',vector:'Editable nodes and colours with an extruded material proof.',mold:'Editable 3D geometry, materials and dimensions.',pattern:'Dimensioned panels, seam allowance and assembled textile preview.',laser:'Editable cut contours, engraving and thickness.'})[workspace]}));
function documentFor(e){return {format:'fervor-vector',version:1,name:e.name,artboard:{width:960,height:640},shapes:artwork(e.art,e.recipe.colors),source:null};}
function filter({workspace='all',type='all',category='all',search=''}={}){const query=search.trim().toLowerCase();return entries.filter(e=>(workspace==='all'||e.workspace===workspace)&&(type==='all'||e.type===type)&&(category==='all'||e.category===category)&&(!query||[e.name,e.type,e.category,e.description].join(' ').toLowerCase().includes(query)));}
window.FervorExampleCatalog={entries:Object.freeze(entries),get:id=>entries.find(e=>e.id===id),document:documentFor,artwork,circle,polygon,filter};
})();
