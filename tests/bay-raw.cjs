const assert=require('node:assert/strict');
const r=require('../studio/suite/file-routes.js');
const f=name=>({name});
assert.ok(r.accept.includes('.dng'));
assert.equal(r.classify([f('SDIM0022.DNG')],'bay'),'bay-images');
assert.equal(r.classify([f('SDIM0022.DNG'),f('SDIM0022.JPG')],'bay'),'bay-images');
assert.equal(r.classify([f('SDIM0022.DNG')],'stitch'),'bay-images');
