const assert=require('node:assert/strict');const F=require('../studio/stitch/engine/compiler-math.js');
const r=(x,y,w,h)=>[{x,y},{x:x+w,y},{x:x+w,y:y+h},{x,y:y+h},{x,y}];
const mesh=F.triangulate([r(0,0,30,20),r(10,6,10,8)]);
let area=0;for(const t of mesh.triangles){const [a,b,c]=t.map(i=>mesh.vertices[i]);area+=((b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x))/2;}
assert.ok(mesh.converged);assert.ok(Math.abs(area-520)<1e-7);
const route=F.postman([{}, {}, {}, {}],[{a:0,b:1,w:2},{a:1,b:2,w:3},{a:1,b:3,w:4}]);assert.equal(route.cost,18);assert.equal(route.route[0],route.route.at(-1));
assert.throws(()=>F.postman([{}, {}, {}, {}],[{a:0,b:1,w:1},{a:2,b:3,w:1}]),/disconnected/);
const p=F.posterior(.17,[{breaks:0,rating:5,expected:20,actual:19.8,appliedPull:.17}]);assert.ok(p.mean>.17&&p.sd<.12);
const zero=F.membrane([[{x:0,y:0},{x:8,y:0}]],{tension:0});assert.equal(zero.maxDisplacement,0);
const fe=F.membrane([[{x:0,y:0},{x:8,y:0}]],{tension:.04});assert.ok(fe.converged&&fe.maxDisplacement>0);
const f2=F.membrane([[{x:0,y:0},{x:8,y:0}]],{tension:.08});assert.ok(Math.abs(f2.maxDisplacement/fe.maxDisplacement-2)<1e-4);
