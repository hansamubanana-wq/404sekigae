const assert=require('node:assert/strict'),C=require('../director-core');
const main=require('../director-main-plan'),tension=require('../director-tension-plan'),finale=require('../director-finale-plan');
for(const [k,p,n,r] of [['main',main,8,8],['tension',tension,44,11],['finale',finale,5,0]]){
 assert.equal(p.raw.length,n);assert.equal(p.project.markers.length,n);assert.equal(p.rounds.length,r);assert.equal(C.tracks[k].bpm,p.bpm);assert.equal(C.tracks[k].first,p.phase);assert.equal(C.normalize(p.project).markers.length,n);
 assert.ok(p.raw.every((t,i)=>Math.abs(t-p.time[i])<.16));assert.ok(p.time.every((t,i)=>!i||t>p.time[i-1]));assert.ok(p.rounds.every((q,i)=>q.entrance>=0&&q.entrance<q.reveal&&q.reveal<q.land&&(!i||p.rounds[i-1].land<q.entrance)));assert.equal(p.markers.filter(m=>m.type==='land').length,r);assert.ok(p.end<C.tracks[k].duration);
 assert.ok(p.rounds.every(q=>p.markers.some(m=>m.round===q.round&&m.type==='reveal'&&m.time===q.reveal)&&p.markers.some(m=>m.round===q.round&&m.type==='land'&&m.time===q.land)));assert.equal(new Set(p.markers.map(m=>m.id)).size,p.markers.length);assert.ok(p.markers.every((m,i)=>!i||m.time>=p.markers[i-1].time));
 console.log(`${k}: ${n} selected cues, ${r} rounds, timing and supporting cues passed.`);
}