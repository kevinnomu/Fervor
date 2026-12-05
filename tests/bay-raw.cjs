const assert=require('node:assert/strict');
const r=require('../studio/suite/file-routes.js');
const f=name=>({name});
assert.ok(r.accept.includes('.dng'));
assert.equal(r.classify([f('SDIM0022.DNG')],'bay'),'bay-images');
assert.equal(r.classify([f('SDIM0022.DNG'),f('SDIM0022.JPG')],'bay'),'bay-images');
assert.equal(r.classify([f('SDIM0022.DNG')],'stitch'),'bay-images');

assert.equal(r.classify([f('1.DNG'),f('2.DNG'),f('3.JPG')],'bay'),'bay-images');
assert.equal(r.classify([f('1.DNG'),f('2.DNG')],'stitch'),'bay-images');
assert.equal(r.classify([f('1.AVIF'),f('2.jpg')],'bay'),'bay-images');
assert.equal(r.classify([f('1.jpg'),f('2.png'),f('3.jpeg')],'bay'),'bay-images');
