const assert=require('node:assert/strict');
const D=require('../studio/modules/js-bay-develop.js');
const w=240,h=192;
function fixture(axis,banded){const d=new Uint8ClampedArray(w*h*4);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const j=(y*w+x)*4, t=axis==='horizontal'?y/h:x/w;const v=(90+x*.12+y*.08)*(banded?Math.exp(.13*Math.sin(2*Math.PI*5*t)):1);d[j]=v;d[j+1]=v*.85;d[j+2]=v*.7;d[j+3]=255;}return d;}
for(const axis of ['horizontal','vertical']){
 const clean=fixture(axis,false), original=fixture(axis,true), edited=new Uint8ClampedArray(original);
 const mse=a=>a.reduce((v,x,i)=>v+(x-clean[i])**2,0)/a.length;
 D.deband(edited,w,h,100,'auto');assert.ok(mse(edited)<mse(original)*.2,axis);
 const no=new Uint8ClampedArray(clean);D.deband(no,w,h,100,'auto');assert.deepEqual(no,clean);
 const off=new Uint8ClampedArray(original);D.deband(off,w,h,0);assert.deepEqual(off,original);
 assert.equal(D.isNeutral({...D.defaults(),deband:100}),false);
}
