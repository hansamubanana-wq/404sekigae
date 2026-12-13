const assert=require('node:assert/strict'),D=require('../director-live'),m=require('../director-main-plan'),t=require('../director-tension-plan'),f=require('../director-finale-plan');
let adjusted=0;
for(const [p,loop] of [[m,69.822],[t,85.5],[f,15]])for(let elapsed=0;elapsed<loop*3;elapsed+=.173)for(const ms of [300,450,650,900,1450,2300]){
 const value=D.duration(ms,elapsed,loop,60/p.bpm,p.phase,p.time,1);
 assert.ok(Math.abs(value-ms)<=Math.min(190,ms*.18)+1e-6);
 if(Math.abs(value-ms)>1e-6){adjusted++;const at=(elapsed+value/1000)%loop;assert.ok(p.time.some(x=>Math.abs(at-x)<1e-6)||Math.abs((at-p.phase)/(60/p.bpm)-Math.round((at-p.phase)/(60/p.bpm)))<1e-6);}
}
assert.ok(adjusted>100);assert.equal(D.duration(900,-1,70,.5,0),900);
for(let n=1;n<=38;n++){const keys=Array.from({length:n},(_,i)=>'s'+i),rounds=D.rounds(keys,'front');assert.deepEqual(rounds.flat(),keys);assert.ok(rounds.every(r=>r.length<=2));let remaining=n;const threshold=[];for(const r of rounds){threshold.push(remaining);remaining-=r.length;}if(n>=3)assert.ok(threshold.includes(3));}
assert.equal(D.rounds(['front','a','b'],'front'),null);
console.log('Beat correction: bounded duration, preferred musical markers, loop boundaries, final-three grouping PASS',adjusted);