// Machine stitch files use integer tenths of a millimeter. FERVOR's canvas Y points down.
window.FervorMachineFiles = (() => {
  const profiles = {
    mc500: ['Janome MC500E / 500E LE', 'JEF', ['SQ14b','RE20b','SQ20b','RE28b'], 'RE20b'],
    mc550: ['Janome MC550E', 'DST', ['SQ14b','RE20b','SQ20b','RE36b'], 'RE36b'],
    mc400: ['Janome MC400E', 'JEF', ['SQ14b','RE20b','SQ20b'], 'SQ20b'],
    elna830: ['Elna eXpressive 830', 'JEF', ['SQ14b','RE20b','SQ20b','RE28b'], 'RE28b'],
    brother4: ['Brother PE535 / PE545 / SE600 / SE700', 'PES', ['100×100']],
    brother5: ['Brother PE800 / PE900 / SE1900 / SE2000', 'PES', ['130×180','100×100']],
    brother6: ['Brother Innov-ís NQ1700E', 'PES', ['160×260','130×180']],
    brotherpr: ['Brother PR680W', 'PES', ['300×200','180×130','100×100','60×40']],
    aurora: ['Baby Lock Aurora / Verve', 'PES', ['100×100']],
    flare: ['Baby Lock Flare', 'PES', ['160×260']],
    bernette: ['bernette b70 DECO / b79', 'PES', ['160×260','120×180','50×70']],
    bernina: ['BERNINA 790 PLUS', 'EXP', ['Medium','Large oval']],
    pfaff: ['PFAFF creative 4.5', 'PES', ['Master','Elite','120×120']],
    viking: ['Husqvarna Viking Designer Topaz 50', 'PES', ['Royal','120×120']],
    singer: ['SINGER EM9305', 'PES', ['150×240']],
    tajima: ['Tajima SAI', 'DST', ['300×200']],
    ricoma: ['Ricoma EM-1010', 'DST', ['310×210']],
    otherDst: ['Other machine · DST', 'DST', ['Custom']],
    otherPes: ['Other machine · PES', 'PES', ['Custom']],
    otherExp: ['Other machine · EXP', 'EXP', ['Custom']]
  };
  const hoops = {RE36b:[200,360],SQ14b:[140,140],RE20b:[140,200],SQ20b:[200,200],RE28b:[200,280],
    Medium:[100,130],'Large oval':[145,255],Master:[150,240],Elite:[200,260],Royal:[200,360]};
  for(const [, , keys] of Object.values(profiles)) for(const k of keys)
    if(k.includes('×')) hoops[k]=k.split('×').map(Number);

  function collect(events, limit, cuts) {
    let x=0,y=0,minX=0,minY=0,maxX=0,maxY=0,colors=1,sewn=0;
    const moves=[];
    for(const [i,ev] of events.entries()){
      if(ev.type==='color'){moves.push(['color',0,0]);colors++;continue;}
      if(ev.type!=='stitch'&&ev.type!=='jump')continue;
      if(cuts.has(i))moves.push(['trim',0,0]);
      const tx=Math.round(ev.x*10),ty=Math.round(ev.y*10);
      if(!Number.isFinite(tx)||!Number.isFinite(ty)||Math.max(Math.abs(tx),Math.abs(ty))>50000)throw Error('Invalid machine coordinate.');
      const dx=tx-x,dy=ty-y,steps=Math.ceil(Math.max(Math.abs(dx),Math.abs(dy))/limit);
      const sx=x,sy=y;
      for(let n=1;n<=steps;n++){
        const nx=sx+Math.round(dx*n/steps),ny=sy+Math.round(dy*n/steps);
        moves.push([ev.type,nx-x,ny-y]);x=nx;y=ny;
        if(ev.type==='stitch')sewn++;
      }
      minX=Math.min(minX,tx);minY=Math.min(minY,ty);maxX=Math.max(maxX,tx);maxY=Math.max(maxY,ty);
    }
    if(!sewn)throw Error('The design contains no sewing movements.');
    return {moves,minX,minY,maxX,maxY,x,y,colors};
  }

  function writeExp({moves}){
    const out=[];
    for(const [type,x,y] of moves){
      if(type==='color')out.push(128,1,0,0);
      else if(type==='trim')out.push(128,128,7,0);
      else {if(type==='jump')out.push(128,4);out.push(x&255,(-y)&255);}
    }
    return Uint8Array.from(out);
  }
  function dstMove(bytes,value,bits){
    // Balanced ternary expresses every signed movement from -121 through +121.
    for(let i=0;i<5;i++){
      const digit=((value+1)%3+3)%3-1;
      if(digit)bytes[[0,1,0,1,2][i]]|=1<<bits[i][digit>0?0:1];
      value=(value-digit)/3;
    }
  }
  function writeDst(plan,label){
    const commands=[];
    for(const [type,x,y] of plan.moves){
      if(type==='color')commands.push([0,0,195]);
      else if(type==='trim')commands.push([0,0,131],[0,0,131],[0,0,131]);
      else{
        const rec=[0,0,type==='jump'?131:3];
        dstMove(rec,x,[[0,1],[0,1],[2,3],[2,3],[2,3]]);
        dstMove(rec,-y,[[7,6],[7,6],[5,4],[5,4],[5,4]]);
        commands.push(rec);
      }
    }
    const num=(n,w)=>String(n).padStart(w,' '),signed=n=>(n<0?'-':'+')+num(Math.abs(n),5);
    const fields=['LA:'+label.padEnd(16),'ST:'+num(commands.length,7),'CO:'+num(plan.colors-1,3),
      '+X:'+num(plan.maxX,5),'-X:'+num(-plan.minX,5),'+Y:'+num(-plan.minY,5),'-Y:'+num(plan.maxY,5),
      'AX:'+signed(plan.x),'AY:'+signed(-plan.y),'MX:'+signed(0),'MY:'+signed(0),'PD:******'];
    const head=new TextEncoder().encode(fields.join('\r')+'\r\x1a');
    const bytes=new Uint8Array(512+3*(commands.length+1));bytes.fill(32,0,512);bytes.set(head);
    commands.push([0,0,243]);commands.forEach((cmd,i)=>bytes.set(cmd,512+3*i));return bytes;
  }

  function readDst(buffer){
    const b=new Uint8Array(buffer);
    if(b.length<515||b[0]!==76||b[1]!==65||b[2]!==58)throw Error('Invalid DST header.');
    const events=[],palette=[1];let x=0,y=0,zero=0,ended=false,stitches=0;
    let xmin=Infinity,xmax=-Infinity,ymin=Infinity,ymax=-Infinity;
    const weight=(byte,p,n)=>((byte>>p)&1)-((byte>>n)&1);
    for(let i=512;i+2<b.length;i+=3){
      const a=b[i],d=b[i+1],c=b[i+2];
      if(c===0xf3){ended=true;break;}
      if((c&3)!==3||events.length>=2000000)throw Error('Invalid or oversized DST design.');
      if((c&0xc3)===0xc3){events.push({type:'color',x,y});palette.push(1);zero=0;continue;}
      const dx=weight(a,0,1)+3*weight(d,0,1)+9*weight(a,2,3)+27*weight(d,2,3)+81*weight(c,2,3);
      const dy=weight(a,7,6)+3*weight(d,7,6)+9*weight(a,5,4)+27*weight(d,5,4)+81*weight(c,5,4);
      const jump=!!(c&0x80);
      if(jump&&!dx&&!dy){if(++zero===3){events.push({type:'jump',x,y,trimFromSource:true});zero=0;}continue;}
      zero=0;x+=dx;y-=dy;
      events.push({type:jump?'jump':'stitch',x,y});if(!jump)stitches++;
      xmin=Math.min(xmin,x);xmax=Math.max(xmax,x);ymin=Math.min(ymin,y);ymax=Math.max(ymax,y);
    }
    if(!ended||!stitches)throw Error('Incomplete DST design or no sewing stitches.');
    const cx=(xmin+xmax)/2,cy=(ymin+ymax)/2;
    for(const e of events){e.x=(e.x-cx)/10;e.y=(e.y-cy)/10;}
    return {sourceFormat:'DST',events,palette,colors:palette.length,colorChanges:palette.length-1,
      hoopCode:'auto',width:(xmax-xmin)/10,height:(ymax-ymin)/10,center:{x:0,y:0}};
  }
  // Fixed Brother PEC thread chart in machine index order.
  const pecColors='dcdcdc 1a0a94 0f75ff 00934c babdfe ec0000 e4995a cc48ab fdc4fa dd84cd 6bd38a e4a945 ffbd42 ffe600 6cd900 c1a941 b5ad97 ba9c5f faf59e 808080 000000 001cdf df00b8 626262 69260d ff0060 bf8200 f39178 ff6805 f0f0f0 c832cd b0bf9b 65bfeb ffba04 fff06c feca15 f38101 37a923 23465f a6a695 cebfa6 96aa02 ffe3c6 ff99d7 007004 edccfb c089d8 e7d9b4 e90e86 cf6829 408615 db1797 ffa704 b9ffff 228927 b612cd 00aa00 fea9dc fed510 0097df ffff84 cfe774 ffc864 ffc8c8 ffc8c8'.split(' ');
  function nearestPec(hex){
    const rgb=s=>[0,2,4].map(i=>parseInt(s.slice(i,i+2),16));
    const wanted=rgb((hex||'#000000').slice(1));let best=20,dist=Infinity;
    for(let i=1;i<pecColors.length;i++){
      const color=rgb(pecColors[i]);const d=color.reduce((s,v,j)=>s+(v-wanted[j])**2,0);
      if(d<dist){dist=d;best=i;}
    }
    return best;
  }
  function writePes(plan,label,palette){
    if(plan.colors>255)throw Error('PES supports at most 255 color blocks in this writer.');
    const prefix=22, header=new Uint8Array(prefix+512);
    header.set(new TextEncoder().encode('#PES0001'));header[8]=prefix;
    header.fill(32,prefix);header.set(new TextEncoder().encode('LA:'+label.padEnd(16)+'\r'),prefix);
    header.set([255,255,0,6,38],prefix+31);header[48+prefix]=plan.colors-1;
    for(let i=0;i<plan.colors;i++)header[prefix+49+i]=nearestPec(palette[i]);
    const records=[], width=plan.maxX-plan.minX,height=plan.maxY-plan.minY;
    const pictures=new Uint8Array(228*(plan.colors+1)),scale=Math.min(42/(width||1),32/(height||1));
    const pixel=(x,y)=>[Math.round(23.5+(x-(plan.minX+plan.maxX)/2)*scale),Math.round(18.5+(y-(plan.minY+plan.maxY)/2)*scale)];
    function coordinate(n,flags){if(!flags&&n>=-64&&n<64)records.push(n&127);else records.push(128|flags|((n>>8)&15),n&255);}
    let color=0,x=0,y=0;
    for(const [type,dx,dy] of plan.moves){
      if(type==='color'){records.push(254,176,(color++%2)?1:2);continue;}
      const flags=type==='trim'?32:type==='jump'?16:0;
      coordinate(dx,flags);coordinate(dy,flags);
      if(type==='stitch'){
        const [a,b]=pixel(x,y),[c,d]=pixel(x+dx,y+dy),n=Math.max(1,Math.abs(c-a),Math.abs(d-b));
        for(let j=0;j<=n;j++){const col=Math.round(a+(c-a)*j/n),row=Math.round(b+(d-b)*j/n),offset=row*6+(col>>3),bit=1<<(col%8);pictures[offset]|=bit;pictures[(color+1)*228+offset]|=bit;}
      }
      x+=dx;y+=dy;
    }
    records.push(255,0);
    const size=16+records.length;if(size>0xffffff)throw Error('PES stitch block is too large.');
    const out=new Uint8Array(header.length+size+pictures.length);
    out.set(header);let p=header.length;
    out.set([0,0,size&255,(size>>8)&255,size>>16,49,255,240,width&255,width>>8,height&255,height>>8,224,1,176,1],p);
    out.set(records,p+16);out.set(pictures,p+size);return out;
  }
  function write(format,events,{name='FERVOR',palette=[],cuts=[]}={}){
    const label=name.replace(/[^A-Za-z0-9 _-]/g,'_').slice(0,16);
    const plan=collect(events,format==='DST'?121:127,new Set(cuts));
    if(format==='DST')return writeDst(plan,label);
    if(format==='EXP')return writeExp(plan);
    if(format==='PES')return writePes(plan,label,palette);
    throw Error('Unsupported machine format.');
  }
  return {profiles,hoops,write,readDst,pecColor:index=>pecColors[index]?'#'+pecColors[index]:null};
})();
