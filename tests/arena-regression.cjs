const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const c=vm.createContext({URLSearchParams,location:{search:'?venue=arena'},addEventListener(){}});
vm.runInContext(fs.readFileSync('arena.js','utf8'),c);
for(const low of [true,false]){
 const a=vm.runInContext('arenaBowlLayout('+low+')',c);
 assert.equal(a.tiers,low?9:14);assert.ok(a.people.length>(low?650:2400));
 assert.ok(a.people.every(p=>Math.hypot(p.x,p.z+1.4)>=10.49));
 assert.ok(a.blocks.every(p=>Number.isFinite(p.rot)&&p.w>0));
}
console.log('Arena bowl: two tiers, distant crowd outside floor, finite geometry PASS');
for(const [shots,duration] of [[['wide'],4200],[['sweep','wide'],7900],[['sweep','wide','sweepRight'],12000]]){
 c.shots=shots;c.duration=duration;
 const keys=vm.runInContext('arenaTimeline(shots,duration)',c);
 assert.equal(keys[0].at,0);assert.equal(keys.at(-1).at,duration);
 assert.equal(keys[0].kind,'home');assert.equal(keys.at(-1).kind,'home');
 for(let i=1;i<keys.length;i++)assert.ok(keys[i].at>keys[i-1].at);
 for(const name of shots)assert.ok(keys.some((k,i)=>i&&k.kind===name&&keys[i-1].kind===name&&k.at-keys[i-1].at>=900));
 c.keys=keys;
 for(const key of keys.slice(1,-1)){c.at=key.at;const p=vm.runInContext('arenaSegment(keys,at)',c);assert.ok(p.p===1||p.p===0);}
}
assert.equal(vm.runInContext('arenaEase(0)',c),0);assert.equal(vm.runInContext('arenaEase(1)',c),1);
console.log('Camera flight: eased endpoints, sustained shots, exact home return PASS');
for(const low of [true,false]){
 const a=vm.runInContext('arenaBowlLayout('+low+')',c);
 const groups=new Map();for(const p of a.people){assert.ok(p.sector>=0&&p.sector<12&&[0,1].includes(p.band));const key=p.sector+':'+p.band;groups.set(key,(groups.get(key)||0)+1);}
 assert.equal(groups.size,24);assert.equal([...groups.values()].reduce((n,x)=>n+x,0),a.people.length);
}
c.V={arena:{wide:false,group:{visible:true}},roomBackdrop:{visible:false},crowd:{group:{visible:false}}};
for(const wide of [true,false,true,false]){
 c.wide=wide;vm.runInContext('arenaSetWide(wide)',c);assert.equal(c.V.arena.wide,wide);
 assert.equal(c.V.arena.group.visible,true);assert.equal(c.V.roomBackdrop.visible,false);assert.equal(c.V.crowd.group.visible,false);
}
console.log('Single arena: 24 spectator sectors, no venue swap on camera transition PASS');