/* Shared production geometry, pose records and printing dimensions. */
(function(host){
'use strict';
const clone=x=>JSON.parse(JSON.stringify(x)),clamp=(v,a,b)=>Math.max(a,Math.min(b,Number(v)||0));
const mm=v=>{v=Number(v);if(!Number.isFinite(v)||v<=0||v>10000)throw Error('Use a dimension greater than zero and at most 10,000 mm.');return v;};
const poseDefaults=()=>({leftArm:12,rightArm:12,leftForearm:0,rightForearm:0,leftElbowTwist:0,rightElbowTwist:0,leftArmForward:0,rightArmForward:0,leftHip:0,rightHip:0,leftKnee:0,rightKnee:0,head:0,leftWrist:0,rightWrist:0});
const presets={neutral:{leftArm:12,rightArm:12},relaxed:{leftArm:10,rightArm:12,leftForearm:5,rightForearm:8},'T pose':{leftArm:90,rightArm:90},'Hand on hip':{leftArm:24,leftForearm:95,leftElbowTwist:-90,leftArmForward:5},'Arms forward':{leftArm:14,rightArm:14,leftArmForward:75,rightArmForward:75},'Walking':{leftHip:22,rightHip:-16,leftKnee:12,rightKnee:24,leftArmForward:-15,rightArmForward:18}};
function pose(value={}){const out=poseDefaults();for(const key in out)if(value[key]!=null)out[key]=clamp(value[key],key.includes('ElbowTwist')?-180:key.includes('Knee')?0:key.includes('Forearm')?0:-90,key.includes('ElbowTwist')?180:key.includes('Forearm')?145:key.includes('Knee')?135:135);return out;}
function tiles(width,height,printer={}){
 width=mm(width);height=mm(height);
 const pw=mm(printer.width||215.9),ph=mm(printer.height||279.4),margin=clamp(printer.margin??8,0,50),overlap=clamp(printer.overlap??8,0,30);
 const usableW=pw-2*margin,usableH=ph-2*margin-15;
 if(usableW<=overlap+2||usableH<=overlap+2)throw Error('The printable area is too small for the selected margins and overlap.');
 const cols=Math.max(1,Math.ceil((width+12-overlap)/(usableW-overlap))),rows=Math.max(1,Math.ceil((height+12-overlap)/(usableH-overlap)));
 if(cols*rows>200)throw Error('This design needs more than 200 sheets per separation. Choose a larger printer.');
 return {width,height,pw,ph,margin,overlap,usableW,usableH,cols,rows,count:cols*rows,stepX:usableW-overlap,stepY:usableH-overlap};
}
function pattern(p={}){const w=mm(p.width||360),h=mm(p.height||400),allowance=clamp(p.allowance??10,0,60);return {width:w,height:h,allowance,cutWidth:w+2*allowance,cutHeight:h+2*allowance,perimeter:2*(w+h),cut:[[0,0],[w+2*allowance,0],[w+2*allowance,h+2*allowance],[0,h+2*allowance]],seam:[[allowance,allowance],[w+allowance,allowance],[w+allowance,h+allowance],[allowance,h+allowance]]};}
function laser(p={}){const w=mm(p.width||120),h=mm(p.height||80),k=clamp(p.kerf??.15,0,3),inner=!!p.inner,offset=(inner?-1:1)*k/2;return {width:w,height:h,kerf:k,path:[[-offset,-offset],[w+offset,-offset],[w+offset,h+offset],[-offset,h+offset]],length:2*(w+h+4*offset)};}
function bounds(pieces){const pts=pieces.flatMap(p=>p.loops.flat());if(!pts.length)throw Error('The design has no paths.');const minx=Math.min(...pts.map(p=>p.x)),miny=Math.min(...pts.map(p=>p.y)),maxx=Math.max(...pts.map(p=>p.x)),maxy=Math.max(...pts.map(p=>p.y));return {minx,miny,maxx,maxy,width:maxx-minx,height:maxy-miny};}
function pathLength(pieces){let length=0;for(const p of pieces)for(const [j,r]of p.loops.entries()){for(let i=1;i<r.length;i++)length+=Math.hypot(r[i].x-r[i-1].x,r[i].y-r[i-1].y);if(p.closed?.[j]!==false&&r.length>2)length+=Math.hypot(r[0].x-r.at(-1).x,r[0].y-r.at(-1).y);}return length;}
function compensate(pieces,kerf){if(pieces.some(p=>p.closed?.includes(false)))throw Error('Kerf compensation requires closed cut contours.');const L=host.ClipperLib;if(!L)throw Error('The offset engine is unavailable.');const scale=10000,all=pieces.flatMap(p=>p.loops).map(r=>r.map(p=>({X:Math.round(p.x*scale),Y:Math.round(p.y*scale)})));
 const offset=new L.ClipperOffset(2,.02*scale);for(const path of all){const depth=all.filter(other=>other!==path&&L.Clipper.PointInPolygon(path[0],other)===1).length,want=depth%2===0;if(L.Clipper.Orientation(path)!==want)path.reverse();offset.AddPath(path,L.JoinType.jtMiter,L.EndType.etClosedPolygon);}const result=[];offset.Execute(result,Number(kerf)*scale/2);if(!result.length)throw Error('Kerf compensation removes this geometry. Reduce the offset or repair the paths.');return [{name:'Compensated cut',quantity:1,loops:result.map(r=>r.map(p=>({x:p.X/scale,y:p.Y/scale})))}];}
const api={clone,clamp,mm,pose,poseDefaults,presets,tiles,pattern,laser,compensate,bounds,pathLength};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else host.FervorFabricationCore=api;
})(typeof window!=='undefined'?window:globalThis);
