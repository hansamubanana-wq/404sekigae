const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const source = fs.readFileSync(require.resolve("../fx-audience.js"),"utf8");
const {moves,path,gap} = vm.runInNewContext(source + ";({moves:CUP_MOVES,path:cupPath,gap:CUP_GAP})");
const target = ["left","middle","right"];
let slots = target.slice();
for (const move of [...moves].reverse()) {
  slots = Array.from(move.to, dest => slots[dest]);
}
assert.notEqual(slots[1],target[1]);
assert.equal(moves.length,14);
assert.equal(moves.filter(m=>m.feint).length,2);
const duration = moves.reduce((ms,m)=>ms+m.ms+(m.feint?180:100),-100);
assert.equal(duration,14300);
let minimum = Infinity;
for (const move of moves) {
  assert.ok(move.ms >= 620);
  for (let i=0;i<3;i++) {
    assert.equal(path(move,i,0)[0],(i-1)*gap);
    assert.equal(path(move,i,1)[0],(move.to[i]-1)*gap);
  }
  for (let n=0;n<=1000;n++) {
    const cups = slots.map((_,i)=>path(move,i,n/1000));
    for (let i=1;i<3;i++) for (let k=0;k<i;k++) {
      const distance = Math.hypot(cups[i][0]-cups[k][0],cups[i][1]-cups[k][1]);
      minimum = Math.min(minimum,distance);
      assert.ok(distance >= 2*(.309+.012),"cup rims intersect");
    }
  }
  const before = slots.slice();
  move.to.forEach((dest,i)=>{ slots[dest]=before[i]; });
}
assert.deepEqual(slots,target);
console.log("Cups: verified 14 paths, final positions and minimum separation",minimum);

// A delayed frame at the end of the roll must not extend the hold.
async function checkRevealTiming() {
  const ctx = {currentTime:0}, cues = [];
  const env = vm.createContext({
    ctx,cues,TIME_SCALE:1, BGM_VOLUME:{finale:1}, ease:{linear:t=>t,out:t=>t},
    smoothGroove:t=>Math.min(1,Math.max(0,t)), clamp01:t=>Math.min(1,Math.max(0,t)),
    lerp:(a,b,t)=>a+(b-a)*t, bgmDuck(){},bgm(){},show2SetPhase(){},caption(){},camGo(){},
    tween(ms,fn){ctx.currentTime+=ms/1000+(ms===3200 ? .04 : 0);fn(1);},
    sleep(ms){ctx.currentTime+=ms/1000;},
    playSfxBuffer(id,o){cues.push([id,(o.at??ctx.currentTime)+(o.delay||0)]);return {stop(){}};}
  });
  const open = vm.runInContext(source+`
    callCupPosition=async()=>{cues.push(["lead",0]);ctx.currentTime=5.06;};
    playCupVoice=()=>playSfxBuffer("him",{});
    openMiddleCup`,env);
  const obj=()=>({position:{set(){}},rotation:{},scale:{setScalar(){}},children:[]});
  const card=obj();
  card.children[1]={material:{color:{setHex(){return {multiplyScalar(){}}}}}};
  await open({slots:[null,{entry:{s:{name:"test"}},cup:obj(),card}],mark:{},him:true,spotlight(){}},
    {},()=>({}),{ctx,roll:"roll",impact:"impact",crash:"crash"});
  assert.deepEqual(cues.map(c=>c[0]),["lead","roll","him","impact","crash"]);
  for(const [,at] of cues.slice(2)) assert.ok(Math.abs(at-cues[1][1]-3.2-1.5)<1e-6);
  console.log("Cups: 1.5s after roll, synchronized voice, impact and cymbal PASS");
}
checkRevealTiming().catch(error=>{console.error(error);process.exitCode=1;});
