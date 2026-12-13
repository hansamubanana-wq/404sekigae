const assert=require('node:assert/strict'),E=require('../director-effects');const m=require('../director-main-plan'),t=require('../director-tension-plan');
assert.equal(Object.keys(E.styles).length,8);assert.equal(new Set(m.rounds.map(r=>r.style)).size,8);
for(const r of [...m.rounds,...t.rounds]){const theme=E.styles[r.style];assert.ok(theme);const start=E.timing(r,r.entrance),reveal=E.timing(r,r.reveal),end=E.timing(r,r.land);assert.equal(start.inT,0);assert.equal(start.revealed,false);assert.equal(reveal.revealed,true);assert.equal(reveal.travel,0);assert.ok(reveal.hold>=.55);assert.equal(end.travel,1);assert.ok(reveal.travelStart<r.land);for(const side of [-1,1]){const x=side*1.7,target={x:3,y:-1,z:-5};const e=E.entrance(r.style,x,side,1,1);assert.ok(Math.abs(e[0]-x)<1e-8&&Math.abs(e[1])<1e-8&&Math.abs(e[2])<1e-8);for(const p of [0,.25,.5,.75,1])assert.ok(E.path(theme.path,x,target,side,p).every(Number.isFinite));const a=E.path(theme.path,x,target,side,0),b=E.path(theme.path,x,target,side,1);assert.ok(Math.abs(a[0]-x)<1e-8&&Math.abs(a[1])<1e-8&&Math.abs(a[2])<1e-8);assert.ok(Math.abs(b[0]-target.x)<1e-8&&Math.abs(b[1]-target.y)<1e-8&&Math.abs(b[2]-target.z)<1e-8);}}
console.log('Director effects: eight fixed styles, name hold, beat timing and exact flight endpoints passed.');
for(const [plan] of [[m],[t]])for(const r of plan.rounds){const beat=60/plan.bpm;for(const side of [-1,1]){const x=side*1.7;const end=E.impactEntrance(r.style,x,side,r.reveal,r,beat,10,7);assert.ok(Math.abs(end[0]-x)<1e-8&&Math.abs(end[1])<1e-8&&Math.abs(end[2])<1e-8);const pre=E.impactEntrance(r.style,x,side,r.reveal-beat*.5,r,beat,10,7);assert.ok(pre.every(Number.isFinite));}assert.equal(E.impactEnvelope(r.reveal-.001,r.reveal,beat),0);assert.equal(E.impactEnvelope(r.reveal,r.reveal,beat),1);assert.equal(E.impactEnvelope(r.reveal+beat*3,r.reveal,beat),0);}
const K=require('../director-kinetic');
for(const plan of [m,t])for(const r of plan.rounds){
 const beat=60/plan.bpm,w=10,h=7,k=2,x=1.7;let distance=0,rot=0,prev;
 for(let i=0;i<=100;i++){const time=r.entrance+(r.reveal-r.entrance)*i/100;const pose=E.cardMotion(r.style,x,1,time,r,beat,w,h,k);assert.ok(pose.every(Number.isFinite));assert.ok(pose[6]>0);if(prev){distance+=Math.hypot(...pose.slice(0,3).map((v,j)=>v-prev[j]));rot+=Math.hypot(...pose.slice(3,6).map((v,j)=>v-prev[j+3]));}prev=pose;}
 assert.ok(distance>1.0);assert.ok(rot>3);assert.deepEqual(prev,[x,0,0,0,0,0,1]);
 const first=E.cardMotion(r.style,x,1,r.entrance,r,beat,w,h,k);
 if(['ribbon','split','comet'].includes(r.style))assert.ok(Math.abs(first[0])>w/2+k);
 if(['rise','comet'].includes(r.style))assert.ok(Math.abs(first[1])>h/2+k);
 assert.equal(K.envelope(r.entrance,r,beat).fade,0);assert.equal(K.envelope(r.reveal,r,beat).fade,1);
 assert.equal(E.mechanism(r.style,r.reveal-.001,r,beat).pre,true);
 assert.equal(E.mechanism(r.style,r.reveal,r,beat).pre,false);
}
assert.equal(new Set(Object.values(E.styles).map(s=>s.hit)).size,8);
console.log('Card choreography: eight moving poses, full off-screen starts, exact face-on lock and smooth light fade passed.');