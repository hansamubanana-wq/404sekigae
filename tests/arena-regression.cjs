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