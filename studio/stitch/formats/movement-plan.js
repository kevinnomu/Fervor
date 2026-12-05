'use strict';

// Machine movements are relative and measured in tenths of a millimetre.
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

module.exports = collect;
