/* All prepared forms use the same editable outline and profile data as imports. */
window.MoldForms = (() => {
  const vessels = {
    'Studio vessel':[80,MoldMesh.example], 'Bud vase':[90,[14,18,22,24,22,16,8,7,9]],
    'Amphora':[88,[11,16,23,29,34,29,18,10,15]], 'Carafe':[102,[21,24,25,26,27,24,15,13,17]],
    'Tumbler':[70,[21,22,23,24,25,26,27,28,29]], 'Cylinder':[65,Array(9).fill(26)],
    'Flared bowl':[36,[14,19,24,29,34,38,42,45,47]], 'Ring dish':[14,[18,22,26,30,33,35,36,37,38]],
    'Planter':[60,[22,23,24,25,27,28,30,32,33]], 'Urn':[75,[15,20,27,31,32,28,20,16,21]],
    'Hourglass':[72,[25,23,19,14,12,14,19,23,25]], 'Bulb vase':[65,[15,24,29,31,29,24,13,9,10]]
  };
  const rounded=radius=>Array.from({length:9},(_,i)=>radius*Math.sqrt(Math.max(0,1-(i/4-1)**2)));
  const blocks={
    'Sphere':{height:50,profile:rounded(25)},'Ellipsoid':{height:72,profile:rounded(24)},
    'Cone':{height:58,profile:[26,22.75,19.5,16.25,13,9.75,6.5,3.25,0]},
    'Solid cylinder':{height:48,profile:Array(9).fill(22)},
    'Cube':{height:40,loop:()=>[[-20,-20],[20,-20],[20,20],[-20,20]]},
    'Triangular prism':{height:38,loop:()=>radial(3,()=>26,Math.PI/2)},
    'Hexagonal prism':{height:48,loop:()=>radial(6,()=>24)},
    'Octagonal prism':{height:45,loop:()=>radial(8,()=>24,Math.PI/8)}
  };
  const tau=2*Math.PI;
  const sample=(n,fn)=>Array.from({length:n},(_,i)=>fn(tau*i/n));
  const radial=(n,fn,rotation=0)=>sample(n,t=>{const r=fn(t);return [r*Math.cos(t+rotation),r*Math.sin(t+rotation)];});
  const circle=(r,x=0,y=0)=>sample(40,t=>[x+r*Math.cos(t),y+r*Math.sin(t)]);
  const ring=(outer,...holes)=>[outer,...holes.map(loop=>loop.slice().reverse())];
  const solids={
    'Inscription plate':()=>ring([[-35,-20],[35,-20],[35,20],[-35,20]]),
    'Disc':()=>ring(circle(26)), 'Washer':()=>ring(circle(28),circle(13)),
    'Oval':()=>ring(sample(36,t=>[32*Math.cos(t),20*Math.sin(t)])),
    'Rectangle':()=>ring([[-30,-18],[30,-18],[30,18],[-30,18]]),
    'Triangle':()=>ring(radial(3,()=>30,Math.PI/2)), 'Hexagon':()=>ring(radial(6,()=>28)),
    'Octagon':()=>ring(radial(8,()=>28,Math.PI/8)),
    'Five-point star':()=>ring(radial(10,t=>Math.cos(5*t)>0?30:13,Math.PI/2)),
    'Heart':()=>ring(sample(50,t=>[27*Math.sin(-t)**3,1.7*(13*Math.cos(t)-5*Math.cos(2*t)-2*Math.cos(3*t)-Math.cos(4*t))])),
    'Flower':()=>ring(radial(64,t=>23+4*Math.cos(6*t))),
    'Quatrefoil':()=>ring(radial(48,t=>22+5*Math.cos(4*t))),
    'Arch':()=>ring([[-24,-25],[24,-25],[24,0],...Array.from({length:24},(_,i)=>[24*Math.cos((i+1)*Math.PI/24),24*Math.sin((i+1)*Math.PI/24)])]),
    'Key tag':()=>ring([[-28,-9],[-22,-15],[23,-15],[29,-9],[29,9],[23,15],[-22,15],[-28,9]],circle(3.5,-18,0)),
    'Pendant':()=>ring(sample(48,t=>[22*Math.cos(t),28*Math.sin(t)]),circle(4,0,19)),
    'Capsule':()=>ring([...Array.from({length:17},(_,i)=>[17+12*Math.cos(-Math.PI/2+i*Math.PI/16),12*Math.sin(-Math.PI/2+i*Math.PI/16)]),...Array.from({length:17},(_,i)=>[-17+12*Math.cos(Math.PI/2+i*Math.PI/16),12*Math.sin(Math.PI/2+i*Math.PI/16)])])
  };
  // Additional starting forms are profile recipes or closed outlines; all remain editable.
  Object.assign(blocks,{
    'Hemisphere':{height:28,profile:Array.from({length:9},(_,i)=>28*Math.sqrt(Math.max(0,1-(i/8)**2)))},
    'Truncated cone':{height:45,profile:[31,29,27,25,23,21,19,17,15]},
    'Rounded column':{height:72,profile:[17,22,24,24,24,24,24,22,17]},
    'Pebble':{height:26,profile:rounded(34),crossSection:'oval',aspect:.72},
    'Square taper':{height:55,profile:[27,25,23,21,19,17,15,13,11],crossSection:'rounded-square',aspect:1},
    'Pillow block':{height:24,profile:[16,24,29,31,32,31,29,24,16],crossSection:'rounded-rectangle',aspect:.7},
    'Oval column':{height:75,profile:Array(9).fill(23),crossSection:'oval',aspect:.65},
    'Soft pyramid':{height:48,profile:[28,25,21,18,14,11,7,4,0],crossSection:'rounded-square',aspect:1}
  });
  // [height, nine editable radial control points, optional cross-section and starting details].
  Object.assign(vessels,{
    'Espresso cup':[55,[20,21,22,23,24,25,26,27,28]],
    'Tea cup':[59,[22,25,29,32,35,38,40,42,43]],
    'Coffee mug':[88,[35,36,37,37,37,37,37,37,38]],
    'Cappuccino bowl':[62,[21,27,33,38,42,45,47,49,50]],
    'Dinner plate':[22,[44,56,68,80,92,104,115,124,132]],
    'Side plate':[18,[34,42,50,58,66,74,81,87,91]],
    'Saucer':[16,[24,33,42,50,58,64,70,73,75]],
    'Soup bowl':[58,[23,31,39,47,54,60,65,68,70]],
    'Serving bowl':[75,[35,45,56,67,78,88,96,102,105]],
    'Goblet':[115,[30,30,20,12,18,29,36,38,37]],
    'Stemless glass':[88,[24,32,39,43,45,45,43,39,36]],
    'Pitcher blank':[145,[37,43,48,50,49,45,38,33,36]],
    'Decanter blank':[160,[42,49,53,54,48,36,19,15,18]],
    'Candle cup':[70,[37,38,39,39,39,39,39,39,40]],
    'Tealight holder':[24,[25,25,25,25,25,25,25,26,26]],
    'Incense dish':[18,[24,32,41,50,58,65,70,73,75]],
    'Tall vase':[220,[28,37,45,48,44,35,23,20,25]],
    'Lamp shade blank':[145,[82,77,72,67,62,57,52,47,43]],
    'Small storage jar':[85,[31,34,36,37,37,36,34,31,32]],
    'Desk pen cup':[100,[36,36,36,36,36,36,36,36,36]],
    'Toothbrush cup':[105,[29,30,31,32,33,33,33,32,31]],
    'Oval vase':[115,[21,28,34,38,38,34,26,20,22],{crossSection:'oval',aspect:.68}],
    'Oval catchall':[23,[45,52,61,70,78,84,88,90,91],{crossSection:'oval',aspect:.58}],
    'Square vessel':[80,Array(9).fill(32),{crossSection:'rounded-square',aspect:1}],
    'Rectangular planter':[95,[48,49,50,51,52,53,54,55,56],{crossSection:'rounded-rectangle',aspect:.62}],
    'Rectangular desk tray':[20,[68,72,75,78,80,81,82,83,84],{crossSection:'rounded-rectangle',aspect:.52}],
    'Soap dish blank':[19,[34,38,42,46,49,51,52,53,54],{crossSection:'oval',aspect:.63}],
    'Jewellery catchall':[18,[30,35,39,43,47,50,52,53,54],{crossSection:'rounded-square',aspect:1}],
    'Bathroom organizer':[70,[49,50,51,52,53,54,54,55,55],{crossSection:'rounded-rectangle',aspect:.64}],
    'Oval serving dish':[35,[61,72,83,94,104,111,116,119,120],{crossSection:'oval',aspect:.58}],
    'Rounded-square bowl':[62,[25,32,39,45,51,56,60,63,65],{crossSection:'rounded-square',aspect:1}],
    'Perfume bottle blank':[95,[28,30,32,32,31,29,18,11,12],{crossSection:'rounded-rectangle',aspect:.7}],
    'Oval candle vessel':[65,[42,43,44,45,45,45,45,45,46],{crossSection:'oval',aspect:.72}],
    'Vase with square base':[125,[32,35,39,42,40,36,26,17,19],{crossSection:'rounded-square',aspect:1}]
  });
  const rect=(w,h)=>[[-w/2,-h/2],[w/2,-h/2],[w/2,h/2],[-w/2,h/2]];
  const soft=(w,h)=>{const r=Math.min(w,h)*.15;return [[1,1],[-1,1],[-1,-1],[1,-1]].flatMap(([sx,sy],j)=>Array.from({length:9},(_,i)=>{const t=(j+i/8)*Math.PI/2;return [sx*(w/2-r)+r*Math.cos(t),sy*(h/2-r)+r*Math.sin(t)];}));};
  const oval=(w,h)=>sample(64,t=>[w/2*Math.cos(t),h/2*Math.sin(t)]);
  const tag=(w,h,r)=>ring(soft(w,h),circle(r,-w*.32,0));
  Object.assign(solids,{
    'Round coaster':()=>ring(circle(48)), 'Square coaster':()=>ring(soft(96,96)),
    'Oval coaster':()=>ring(oval(98,72)), 'Nameplate':()=>ring(soft(92,30)),
    'House number plaque':()=>ring(soft(130,78),circle(2.5,-53,0),circle(2.5,53,0)),
    'Cabinet pull blank':()=>ring(soft(110,23),circle(2.5,-40,0),circle(2.5,40,0)),
    'Drawer knob blank':()=>ring(circle(19)), 'Round tile':()=>ring(circle(48)),
    'Square tile':()=>ring(rect(90,90)), 'Scalloped tile':()=>ring(radial(64,t=>40+3*Math.cos(8*t))),
    'Medallion':()=>ring(circle(23),circle(2.3,0,16)), 'Brooch blank':()=>ring(oval(52,32)),
    'Ring band blank':()=>ring(circle(11.5),circle(8.5)),
    'Bangle blank':()=>ring(oval(78,66),oval(66,54)),
    'Hoop earring blank':()=>ring(circle(18),circle(14)),
    'Oval pendant blank':()=>ring(oval(29,43),circle(2.2,0,15)),
    'Luggage tag blank':()=>tag(90,49,4), 'Bag charm blank':()=>tag(48,30,3),
    'Key fob blank':()=>tag(52,27,3), 'Desk cable guide blank':()=>ring(soft(65,33),circle(8,0,0)),
    'Picture frame blank':()=>ring(soft(110,145),rect(77,110)),
    'Switch plate blank':()=>ring(soft(80,120),rect(25,42)),
    'Bookend blank':()=>ring([[-34,-30],[34,-30],[34,-20],[-22,-20],[-22,45],[-34,45]]),
    'Open arch sculpture':()=>ring([[-28,-30],[28,-30],[28,0],...Array.from({length:24},(_,i)=>[28*Math.cos((i+1)*Math.PI/24),28*Math.sin((i+1)*Math.PI/24)])],[[-17,-20],[17,-20],[17,0],...Array.from({length:24},(_,i)=>[17*Math.cos((i+1)*Math.PI/24),17*Math.sin((i+1)*Math.PI/24)])]),
    'Wave plaque':()=>ring([...Array.from({length:33},(_,i)=>[-44+i*2.75,-13+5*Math.sin(i*Math.PI/16)]),...Array.from({length:33},(_,i)=>[44-i*2.75,13+5*Math.sin((32-i)*Math.PI/16)])]),
    'Crescent pendant':()=>{const R=24,r=21,d=11,x=(R*R-r*r+d*d)/(2*d),a=Math.acos(x/R),b=Math.acos((x-d)/r);return ring([...Array.from({length:65},(_,i)=>{const t=a+(2*Math.PI-2*a)*i/64;return [R*Math.cos(t),R*Math.sin(t)];}),...Array.from({length:47},(_,i)=>{const t=-b-(2*Math.PI-2*b)*(i+1)/48;return [d+r*Math.cos(t),r*Math.sin(t)];})]);}
  });
  const utensilNames=['Spoon blank','Fork blank','Butter spreader blank','Serving paddle blank','Chopstick blank'];
  const symmetric=pts=>ring([...pts,...pts.slice(1,-1).reverse().map(([x,y])=>[-x,y])]);
  Object.assign(solids,{
    'Spoon blank':()=>symmetric([[0,-94],[6,-92],[7,-84],[5,14],[9,27],[17,39],[19,56],[16,72],[9,83],[0,87]]),
    'Fork blank':()=>ring([[-7,-94],[7,-94],[6,22],[15,35],[15,91],[10,91],[10,53],[5,53],[5,91],[1,91],[1,53],[-3,53],[-3,91],[-7,91],[-7,53],[-11,53],[-11,91],[-15,91],[-15,35],[-6,22]]),
    'Butter spreader blank':()=>ring([[-8,-95],[8,-95],[9,-20],[18,-8],[18,72],[12,89],[2,95],[-5,91],[-5,-12],[-8,-24]]),
    'Serving paddle blank':()=>symmetric([[0,-110],[9,-108],[10,-26],[30,-12],[36,14],[36,80],[27,100],[0,106]]),
    'Chopstick blank':()=>ring([[-4,-115],[4,-115],[2,112],[0,115],[-2,112]])
  });
  const outlineDepths={'Inscription plate':3,'Round coaster':4,'Square coaster':4,'Oval coaster':4,'Nameplate':3,'House number plaque':5,'Cabinet pull blank':10,'Drawer knob blank':20,'Round tile':6,'Square tile':6,'Scalloped tile':6,'Medallion':3,'Brooch blank':3,'Ring band blank':6,'Bangle blank':8,'Hoop earring blank':3,'Oval pendant blank':3,'Luggage tag blank':3,'Bag charm blank':3,'Key fob blank':4,'Desk cable guide blank':10,'Picture frame blank':8,'Switch plate blank':3,'Bookend blank':20,'Open arch sculpture':18,'Wave plaque':5,'Crescent pendant':3};
  Object.assign(outlineDepths,{'Spoon blank':3,'Fork blank':3,'Butter spreader blank':4,'Serving paddle blank':5,'Chopstick blank':6});
  Object.assign(blocks,FervorUtensils.presets);
  const groups=()=>{
    const names=(obj,filter)=>Object.keys(obj).filter(filter||(()=>true));
    const lifestyle=['Desk','Bathroom','Toothbrush','Soap','Jewellery','Candle','Tealight','Incense','Lamp','Storage','Perfume','Rectangular desk','Oval candle','Small storage','Rectangular planter','Oval catchall','Square vessel'];
    const table=['Espresso','Tea cup','Coffee','Cappuccino','Dinner','Side plate','Saucer','Soup','Serving','Goblet','Stemless','Pitcher','Decanter','Oval serving','Rounded-square bowl'];
    const jewelry=['Medallion','Brooch','Ring band','Bangle','Hoop earring','Oval pendant','Crescent pendant','Pendant','Bag charm','Luggage tag','Key fob','Key tag'];
    const starts=(name,terms)=>terms.some(t=>name.toLowerCase().startsWith(t.toLowerCase()));
    return [['3D solids',names(blocks,n=>!Object.hasOwn(FervorUtensils.presets,n))],['Vessels',names(vessels,n=>!starts(n,table)&&!starts(n,lifestyle)&&n!=='Ring dish')],['Tableware',names(vessels,n=>starts(n,table))],['Homeware',names(vessels,n=>starts(n,lifestyle)&&n!=='Jewellery catchall'&&n!=='Perfume bottle blank')],['Utensils',Object.keys(FervorUtensils.presets)],['Outline shapes & functional blanks',names(solids,n=>!starts(n,jewelry)&&!utensilNames.includes(n))]].map(([category,entries])=>({category,entries}));
  };
  const textures={smooth:'Smooth',pebbled:'Pebbled',hammered:'Hammered',woven:'Woven',sand:'Fine sand',orange:'Orange peel',brushed:'Brushed grain',linen:'Linen',leather:'Grained leather',bark:'Bark grain',stone:'Weathered stone',stippling:'Stippled',water:'Water ripple',knurl:'Knurled'};
  const patterns={none:'None',flutes:'Flutes',bands:'Bands',diagonal:'Diagonal ribs',diamond:'Diamonds',dots:'Raised dots',chevron:'Chevron',basket:'Basket weave',checker:'Checker',honeycomb:'Honeycomb',scales:'Scales',waves:'Wave ribs',spiral:'Spiral ribs',lattice:'Cross lattice',rope:'Rope twist',scallop:'Scalloped ribs',fan:'Fan arcs',pyramid:'Pyramids',rings:'Concentric cells',reed:'Reeded bands',deco:'Art deco fan',herringbone:'Herringbone'};
  const active=p=>p.relief>0&&(p.texture!=='smooth'||p.pattern!=='none');
  function reliefAt(p,x,y,wrap=0){
    if(!active(p))return 0;
    const freq=tau/p.pitch;
    const u=wrap?tau*Math.round(wrap/p.pitch)*x/wrap:x*freq,v=y*freq;
    let texture=0,pattern=0;
    if(p.texture==='pebbled')texture=(1+Math.cos(u*2+.62*Math.sin(v*2))*Math.cos(v*2+.56*Math.sin(u*2)))/2;
    if(p.texture==='hammered')texture=1-Math.max(0,Math.cos(u+.48*Math.sin(v))*Math.cos(v+.45*Math.sin(u)))**2;
    if(p.texture==='woven')texture=(2+Math.sin(u*2)*Math.cos(v)+Math.sin(v*2)*Math.cos(u))/4;
    if(p.pattern==='flutes')pattern=(1+Math.cos(u))/2;
    if(p.pattern==='bands')pattern=(1+Math.cos(v))/2;
    if(p.pattern==='diagonal')pattern=(1+Math.cos(u+v))/2;
    if(p.pattern==='diamond')pattern=(2+Math.cos(u+v)+Math.cos(u-v))/4;
    if(p.pattern==='dots')pattern=Math.max(0,(Math.cos(u)+Math.cos(v))/2)**1.5;
    const unit=a=>(1+Math.cos(a))/2, ridge=a=>unit(a)**3;
    if(p.texture==='sand')texture=.38*unit(u*3+.8*Math.sin(v*2))*unit(v*3+.8*Math.sin(u*2));
    if(p.texture==='orange')texture=.8*unit(u*2+.9*Math.sin(v))*unit(v*2+.9*Math.cos(u));
    if(p.texture==='brushed')texture=.42*unit(u*3+.14*Math.sin(v*2));
    if(p.texture==='linen')texture=.7*(ridge(u*2)+ridge(v*2))/2;
    if(p.texture==='leather')texture=.75*(1-unit(u*2+.8*Math.sin(v*2))*unit(v*2+.65*Math.cos(u)));
    if(p.texture==='bark')texture=.8*unit(2*u+1.1*Math.sin(v)+.3*Math.sin(2*v));
    if(p.texture==='stone')texture=.55*unit(u+v+Math.sin(2*u))*unit(2*v+Math.sin(u))+.2*unit(u-v);
    if(p.texture==='stippling')texture=.7*(unit(u*2)*unit(v*2))**2;
    if(p.texture==='water')texture=.6*unit(u+1.5*Math.sin(v))*unit(v+.8*Math.sin(u));
    if(p.texture==='knurl')texture=.8*unit(u+v)*unit(u-v);
    if(p.pattern==='chevron')pattern=ridge(v+Math.acos(Math.cos(u))*1.4);
    if(p.pattern==='basket')pattern=.5*(unit(2*u)*unit(v)+unit(2*v)*unit(u));
    if(p.pattern==='checker')pattern=unit(u)**3*unit(v)**3+(1-unit(u))**3*(1-unit(v))**3;
    if(p.pattern==='honeycomb')pattern=Math.max(ridge(2*u),ridge(u+v),ridge(u-v))*.8;
    if(p.pattern==='scales')pattern=ridge(v+Math.acos(Math.cos(u))*.75)*(.65+.35*unit(u));
    if(p.pattern==='waves')pattern=ridge(v+1.3*Math.sin(u));
    if(p.pattern==='spiral')pattern=ridge(u+2*v);
    if(p.pattern==='lattice')pattern=Math.max(ridge(u+v),ridge(u-v));
    if(p.pattern==='rope')pattern=unit(u+v+.5*Math.sin(2*u-2*v));
    if(p.pattern==='scallop')pattern=ridge(u+1.5*Math.sin(v));
    if(p.pattern==='fan')pattern=ridge(2*v+1.8*Math.sin(u));
    if(p.pattern==='pyramid')pattern=Math.max(0,1-Math.max(Math.acos(Math.cos(u)),Math.acos(Math.cos(v)))/Math.PI);
    if(p.pattern==='rings')pattern=ridge(3*Math.hypot(Math.acos(Math.cos(u)),Math.acos(Math.cos(v))));
    if(p.pattern==='reed')pattern=.8*ridge(2*u)+.2*unit(v);
    if(p.pattern==='deco')pattern=ridge(2*v+2*Math.acos(Math.cos(u)));
    if(p.pattern==='herringbone')pattern=ridge(2*v+Math.acos(Math.cos(2*u)));
    const both=p.texture!=='smooth'&&p.pattern!=='none';
    return p.relief*(both?.38*texture+.62*pattern:texture+pattern);
  }
  return {vessels,solids,blocks,outlineDepths,groups,textures,patterns,active,reliefAt};
})();
