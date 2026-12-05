window.MoldSlice=(()=>{
  const devices={
    mini:['Bambu Lab A1 mini',180,180,180,'FDM',.4,'https://bambulab.com/en/a1-mini/tech-specs'],
    a1:['Bambu Lab A1',256,256,256,'FDM',.4,'https://bambulab.com/en/a1/tech-specs'],
    p1s:['Bambu Lab P1S',256,256,256,'FDM',.4,'https://bambulab.com/en/p1/tech-specs'],
    ender:['Creality Ender-3 V3 SE',220,220,250,'FDM',.4,'https://cdn.creality.com/ow/official/283c1cdf-77de-4b47-84ec-125f394bf543.pdf'],
    mk4:['Prusa MK4S',250,210,220,'FDM',.4,'https://www.prusa3d.com/product/original-prusa-mk4s/'],
    kobra:['Anycubic Kobra 3 V2',250,250,260,'FDM',.4,'https://wiki.anycubic.com/en/software-and-app/new-page-anycubic-slicer-beta%28orca-version%29/print-size-range-restrictions'],
    core:['Prusa CORE One+',250,220,270,'FDM',.4,'https://www.prusa3d.com/product/prusa-core-one/'],
    saturn:['Elegoo Saturn 4 Ultra 16K',211.68,118.37,220,'MSLA',.019,'https://global.elegoo.com/products/saturn-4-ultra-16k-10inch-monochrome-lcd-resin-3d-printer','14 × 19 µm pixels'],
    fuse:['Formlabs Fuse 1+ 30W',165,165,300,'SLS',.11,'https://formlabs.com/global/3d-printers/fuse-1/'],
    nomad:['Carbide 3D Nomad 3',203.2,203.2,76.2,'CNC',3.175,'https://carbide3d.com/files/pdf/Nomad3_Getting_Started_Guide_12_22_2020_v1_smaller.pdf'],
    xtool:['xTool S1 40W',498,319,0,'Laser',.1,'https://www.xtool.com/products/xtool-s1-laser-cutter'],
    mars:['Elegoo Mars 5 Ultra',153.36,77.76,165,'MSLA',.018,'https://www.elegoo.com/products/mars-5-ultra-9k-7inch-monochrome-lcd-resin-3d-printer']
  };
  const key=p=>p.map(x=>Math.round(x*1e5)).join('/');
  function index(faces){
    let lowZ=Infinity,highZ=-Infinity;for(const f of faces)for(const p of f){lowZ=Math.min(lowZ,p[2]);highZ=Math.max(highZ,p[2]);}
    const bins=new Map(),step=Math.max(2,(highZ-lowZ)/160),packed=!Array.isArray(faces);let id=-1;
    for(const face of faces){
      id++;const z=face.map(p=>p[2]),low=Math.min(...z),high=Math.max(...z);if(high-low<1e-9)continue;
      for(let i=Math.floor(low/step);i<=Math.floor(high/step);i++){if(!bins.has(i))bins.set(i,[]);bins.get(i).push(packed?id:face);}
    }
    return z=>{const found=bins.get(Math.floor(z/step))||[];return packed?{*[Symbol.iterator](){for(const i of found)yield faces.at(i);}}:found;};
  }
  function section(faces,z){
    const points=new Map(),links=new Map();
    for(const f of faces){
      const pair=[];
      for(let i=0;i<3;i++){
        const a=f[i],b=f[(i+1)%3];if((a[2]>z)===(b[2]>z))continue;
        const t=(z-a[2])/(b[2]-a[2]);pair.push([a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])]);
      }
      if(pair.length!==2)continue;
      const [a,b]=pair.map(key);if(a===b)continue;
      points.set(a,pair[0]);points.set(b,pair[1]);
      for(const [from,to] of [[a,b],[b,a]]){if(!links.has(from))links.set(from,new Set());links.get(from).add(to);}
    }
    const paths=[];
    for(const [start,edges] of links)while(edges.size){
      const path=[points.get(start)];let k=start;
      do{const next=links.get(k).values().next().value;if(next===undefined)break;
        links.get(k).delete(next);links.get(next).delete(k);path.push(points.get(next));k=next;
      }while(k!==start);
      if(path.length>3&&k===start)paths.push(path);
    }
    return paths;
  }
  function hatch(loops,pitch,alternate){
    const rows=new Map(),out=[];
    for(const loop of loops)for(let i=1;i<loop.length;i++){
      let [ax,ay]=loop[i-1],[bx,by]=loop[i];
      if(alternate){[ax,ay]=[ay,ax];[bx,by]=[by,bx];}
      const low=Math.ceil(Math.min(ay,by)/pitch),high=Math.ceil(Math.max(ay,by)/pitch);
      for(let j=low;j<high;j++){if(!rows.has(j))rows.set(j,[]);rows.get(j).push(ax+(bx-ax)*(j*pitch-ay)/(by-ay));}
    }
    for(const j of [...rows.keys()].sort((a,b)=>a-b)){
      const hits=rows.get(j).sort((a,b)=>a-b);
      for(let i=0;i+1<hits.length;i+=2){
        const a=hits[i]+pitch*.12,b=hits[i+1]-pitch*.12;if(b<=a)continue;
        const line=(j%2?[b,a]:[a,b]).map(x=>alternate?[j*pitch,x]:[x,j*pitch]);out.push(line);
      }
    }
    return out;
  }
  function moves(paths){
    const result=[];let last=null;
    for(const [points,kind] of paths){if(!points.length)continue;
      if(last)result.push({a:last,b:points[0],kind:'travel'});
      for(let i=1;i<points.length;i++)result.push({a:points[i-1],b:points[i],kind});
      last=points.at(-1);
    }
    return result;
  }
  function plan(lookup,height,layer,dz,device){
    const n=Math.max(1,Math.ceil(height/dz-1e-9)),top=Math.min(height,layer*dz);
    const z=(top+(layer-1)*dz)/2+1e-8;
    const loops=section(lookup(z),z);
    if(device[4]==='Laser')return {loops,z:top,moves:moves(loops.map(p=>[p,'cut']))};
    if(device[4]==='SLS')return {loops,z:top,moves:moves(hatch(loops,Math.max(.8,device[5]*8),layer%2===0).map(p=>[p,'scan']))};
    if(device[4]==='MSLA')return {loops,z:top,moves:[]};
    const solid=layer<=3||layer>n-3;
    const fill=hatch(loops,solid?device[5]:device[5]*5,layer%2===0);
    return {loops,z:top,moves:moves([...loops.map(p=>[p,'wall']),...fill.map(p=>[p,'fill'])])};
  }
  // Read common planar slicer output locally. Unsupported motion is reported before playback.
  function gcode(text){
    let absolute=true,absoluteE=true,units=1,pos={X:0,Y:0,Z:0,E:0},pending=[],layers=[],count=0;
    for(const raw of text.split(/\r?\n/)){
      const line=raw.split(';')[0].replace(/\([^)]*\)/g,'').trim().toUpperCase().replace(/^N\d+\s*/,'');
      const command=line.match(/^([GMT])0*(\d+)(?![.\d])/);if(!command)continue;
      const op=command[1]+Number(command[2]),v={};
      for(const m of line.slice(command[0].length).matchAll(/([XYZEFIJKR])\s*([-+]?(?:\d+\.?\d*|\.\d+))/g))v[m[1]]=Number(m[2])*units;
      if(op==='G20'||op==='G21'){units=op==='G20'?25.4:1;continue;}
      if(op==='G90'||op==='G91'){absolute=absoluteE=op==='G90';continue;}
      if(op==='M82'||op==='M83'){absoluteE=op==='M82';continue;}
      if(op==='G92'){for(const k of ['X','Y','Z','E'])if(k in v)pos[k]=v[k];continue;}
      if(['G2','G3','G18','G19','G5'].includes(op))throw Error('Export planar G-code with arc fitting disabled for playback.');
      if(op!=='G0'&&op!=='G1')continue;
      const next={...pos};for(const k of ['X','Y','Z','E'])if(k in v)next[k]=((k==='E'?absoluteE:absolute)?0:pos[k])+v[k];
      if(pos.X!==next.X||pos.Y!==next.Y||pos.Z!==next.Z){
        const planar=pos.X!==next.X||pos.Y!==next.Y;
        const extrude=planar&&next.E>pos.E+1e-7;
        const move={a:[pos.X,pos.Y],b:[next.X,next.Y],za:pos.Z,zb:next.Z,filament:extrude?next.E-pos.E:0,kind:extrude?'wall':'travel'};
        if(extrude){
          if(Math.abs(next.Z-pos.Z)>.002)throw Error('Use planar layers for G-code playback.');
          if(!layers.length||Math.abs(layers.at(-1).z-next.Z)>.01)layers.push({z:next.Z,moves:[],loops:[]});
          const dest=layers.at(-1).moves;for(const m of pending)dest.push(m);pending=[];dest.push(move);
        }else pending.push(move);
        if(++count>700000)throw Error('Use a file with fewer than 700,000 XY moves.');
      }
      pos=next;
    }
    if(!layers.length)throw Error('No filament extrusion moves found.');
    for(const m of pending)layers.at(-1).moves.push(m);
    return layers;
  }
  return {devices,index,section,hatch,plan,gcode};
})();
