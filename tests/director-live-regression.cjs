const assert=require('node:assert/strict'),D=require('../director-live'),m=require('../director-main-plan'),t=require('../director-tension-plan'),f=require('../director-finale-plan');
let adjusted=0,total=0;
for(const [p,loop] of [[m,69.822],[t,85.333],[f,69.126]])for(let elapsed=0;elapsed<loop*3;elapsed+=.173)for(const ms of [300,450,650,900,1450,1600,1900,2300]){
 const value=D.duration(ms,elapsed,loop,60/p.bpm,p.phase,p.time,1),step=ms<700?30/p.bpm:60/p.bpm,hit=D.target(ms,elapsed,loop,60/p.bpm,p.phase,p.time);
 assert.ok(value>0&&value-ms<=step*550+1e-6);
 total++;
 if(hit!==null){adjusted++;const at=hit%loop;assert.ok(p.time.some(x=>Math.abs(at-x)<1e-6)||Math.abs((at-p.phase)/step-Math.round((at-p.phase)/step))<1e-6);}
}
assert.ok(adjusted/total>.99);assert.equal(D.duration(900,-1,70,.5,0),900);
const E=require('../director-effects');for(const s of Object.keys(E.styles)){const q=E.timing({style:s,entrance:0,reveal:1.8,land:5,introOnly:true},4.8);assert.equal(q.travel,0);assert.equal(q.revealed,true);}
for(let n=1;n<=38;n++){const keys=Array.from({length:n},(_,i)=>'s'+i),rounds=D.rounds(keys,'front');assert.deepEqual(rounds.flat(),keys);assert.ok(rounds.every(r=>r.length<=2));let remaining=n;const threshold=[];for(const r of rounds){threshold.push(remaining);remaining-=r.length;}if(n>=3)assert.ok(threshold.includes(3));}
assert.equal(D.rounds(['front','a','b'],'front'),null);
console.log('Beat correction: nearest-beat targets, preferred musical markers, loop boundaries, final-three grouping PASS',adjusted);
const A=require('../director-accent-map');
let majorCount=0,majorMiss=0;
for(const [name,p] of [['main',m],['tension',t],['finale',f]]){
 const map=A[name],loop=map.duration,beat=60/map.bpm;
 assert.equal(map.bpm,p.bpm);
 assert.ok(map.hits.every(([at,strength,i,strong])=>Math.abs(at-(map.phase+i*beat/2))<=.046&&strength>=0));
 if(name==='main')assert.ok(p.time.every(x=>Math.round((x-p.phase)/beat)%4===0));
 for(let el=0;el<loop*2;el+=.071)for(const natural of [1600,1900]){
  majorCount++;const hit=D.accentTarget(natural,el,loop,map,true,p.time);
  if(hit===null){majorMiss++;continue;}
  assert.ok(hit-el>=.949&&hit-el<=3.201);
  const local=hit%loop;
  assert.ok(map.hits.some(h=>h[3]&&Math.abs(local-h[0])<1e-6));
 }
}
assert.equal(majorMiss,0);
console.log('Measured accent timing: all',majorCount,'major-reveal targets use metrical accents; no distant wait.');
let protectedCount=0;
for(const map of Object.values(A))for(let el=0;el<map.duration*2;el+=.073)for(const ms of [320,650,1600,1900]){
 const major=ms>=1600,hit=D.protectedTarget(ms,el,map.duration,map,major,[]);
 if(hit===null)continue;
 assert.ok(hit-el>=ms/1000*(major?1:.95)-1e-8);
 assert.ok(hit-el<=ms/1000+(major?1.18:60/map.bpm*.62)+1e-8);
 assert.ok(map.hits.some(h=>Math.abs(h[0]-hit%map.duration)<1e-7));protectedCount++;
}
assert.ok(protectedCount>10000);console.log('Protected motion: no early major reveal, bounded minor retiming PASS',protectedCount);