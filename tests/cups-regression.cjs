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
