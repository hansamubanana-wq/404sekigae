const assert=require('node:assert/strict'),B=require('../render-budget');
assert.ok(B.tablet('Mozilla iPad','MacIntel',5));assert.ok(B.tablet('Mozilla','MacIntel',5));assert.ok(!B.tablet('Mozilla','MacIntel',0));
for(const [w,h] of [[1180,820],[1024,768],[1366,1024],[768,1024]]){let prev=Infinity;for(let level=0;level<4;level++){const r=B.ratio(w,h,2,true,false,level);assert.ok(r<=prev&&r>0);assert.ok(w*h*r*r<=6000000+1);prev=r;}}
const s=B.state();let now=0;for(let i=0;i<500;i++){now+=30;B.sample(s,30,1000/60,now);}assert.equal(s.level,3);for(let i=0;i<2500;i++){now+=1000/60;B.sample(s,1000/60,1000/60,now);}assert.equal(s.level,0);
console.log('Render budget: iPad detection, bounded resolution, sustained load reduction, slow recovery PASS');
assert.equal(B.ratio(1180,820,2,true,false,0),2);assert.equal(B.ratio(1180,820,2,true,false,1),2);assert.ok(B.ratio(1180,820,2,true,false,3)>=1.5);

assert.ok(B.ipad('Mozilla iPad','iPad',5));
assert.ok(B.ipad('Mozilla','MacIntel',5));
assert.ok(!B.ipad('Mozilla','MacIntel',0));
assert.ok(!B.ipad('iPhone','iPhone',5));
