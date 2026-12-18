const fs = require("node:fs");
const vm = require("node:vm");
const assert = require("node:assert/strict");
const path = require("node:path");
const root = path.resolve(__dirname, "..");
const load = name => fs.readFileSync(path.join(root, name), "utf8");
const storage = new Map();
const notices = { hidden: true, textContent: "" };
const classes = new Set();
let failStorage = false, soundCount = 0;
const ctx = vm.createContext({
  console: { warn() {}, error() {} },
  Intl, URLSearchParams, location: { search: "" },
  DEV_UI: false,
  document: { getElementById: id => id === "appNotice" ? notices : {
    classList: { add: c => classes.add(c), remove: c => classes.delete(c) }
  }},
  localStorage: { getItem: key => storage.get(key) ?? null, setItem: (key, value) => {
    if (failStorage) throw Error("storage blocked");
    storage.set(key, value);
  }},
  sfx: () => soundCount++, setTimeout: () => 0, clearTimeout: () => {},
});
const run = code => vm.runInContext(code, ctx);
run(load("students.js"));
run(load("seat-mix.js"));
run(load("frontrow.js"));
for (const name of ["detour", "clone", "swap", "rebound", "cat-chase", "suction", "toast", "rabbit"]) run(load(`fx-${name}.js`));
run(load("pair.js"));
run(load("director-live.js"));
const app = load("app.js").split("/* ---------- \u8d77\u52d5 ---------- */")[0];
assert.ok(app.length < load("app.js").length);
run(app);
// 3席の再抽選は選んだ座席の組み合わせにかかわらず1回のカップ演出。
for (const keys of [["1-1","2-2","4-3"],["0-3","2-2","4-3"],["5-1","0-3","5-5"]]) {
  const rounds = ctx.announcementRounds(keys,true);
  assert.equal(rounds.length,1);
  const cups = ctx.finalCupKeys(rounds[0],true);
  assert.deepEqual([...cups].sort(),[...keys].sort());
  if (keys.includes("0-3")) assert.equal(cups[1],"0-3");
}
assert.equal(ctx.finalCupKeys(["0-3","2-2"],true),null);
assert.equal(ctx.finalCupKeys(["1-1","2-2","3-3"],false),null);
assert.deepEqual([...ctx.finalCupKeys(["0-3","5-1","5-5"],false)],["5-1","0-3","5-5"]);
assert.equal(run('FEATURED_ROUNDS.get(17) === "rabbit" && PAIR_FEINTS.rabbit === feintRabbit'), true);
assert.equal(run('FEATURED_ROUNDS.get(15) === "toast" && PAIR_FEINTS.toast === feintToast'), true);
assert.equal(run('FEATURED_ROUNDS.get(13) === "suction" && PAIR_FEINTS.suction === feintSuction'), true);
// 投影上の左右が発表順と逆でも、各カードが本人の実席に同じ見かけの幅で重なる。
const projection = Object.assign(ctx, {
  STAGE_D: 9, lerp: (a,b,t) => a+(b-a)*t,
  plateLocal: key => key === "right" ? {x:4,y:1,z:-9} : {x:-3,y:-2,z:-6},
});
const deliveryList = [{key:"right",s:1},{key:"left",s:2}];
const mockCards = deliveryList.map(({s}) => ({
  s, position: {set(x,y,z) { Object.assign(this,{x,y,z}); }},
  scale: {setScalar(x) { this.x=x; }},
}));
const deliveries = projection.pairDelivery(deliveryList,mockCards);
assert.equal(deliveries[0].key,"left");
for (const a of deliveries) {
  assert.equal(a.card.s,a.s);
  for (const onStage of [false,true]) {
    projection.pairDeliveryPose(a,a.side*2,-1,2,1,0,0,onStage);
    const end = projection.plateLocal(a.key), p = a.card.position;
    const projected = (x,z) => x/(1-z/projection.STAGE_D);
    assert.ok(Math.abs(projected(p.x,p.z)-projected(end.x,end.z))<1e-9);
    assert.ok(Math.abs(projected(p.y,p.z)-projected(end.y,end.z))<1e-9);
    assert.ok(Math.abs(projected(a.card.scale.x,p.z)-projected(1,end.z))<1e-9);
  }
}
delete ctx.STAGE_D;
delete ctx.lerp;
delete ctx.plateLocal;
const specialRound = run(`(() => {
  const base = createInitialSeats();
  const savedRandom = Math.random;
  Math.random = () => .999;
  try {
    const full = makeAnnouncementOrder(realSeatPositions, base);
    const partial = makeAnnouncementOrder(["5-5", "0-3", "5-1", "0-2", "0-4", "3-2"], base);
    const missingEnd = makeAnnouncementOrder(["5-1", "0-3", "2-1", "2-3", "4-4"], base);
    const withoutFront = makeAnnouncementOrder(["5-1", "2-1", "5-5", "2-3", "4-4"], base);
    const round = order => (DirectorTiming.rounds(order, FRONT_ROW.key) || makeRounds(order)).at(-1);
    const creatorKey = Object.keys(base).find(key => base[key].no === CREATOR_STUDENT_NO);
    const draw = (movable, layout = base) => {
      const warnings = [];
      const result = shuffleSeatStudents(layout, movable, warnings);
      return {
        creatorSeat: movable[result.findIndex(student => student.no === CREATOR_STUDENT_NO)],
        warned: warnings.some(message => message.includes("現在の席を維持")),
      };
    };
    const olderLayout = { ...base, [creatorKey]: base["5-1"], "5-1": base[creatorKey] };
    return {
      fullRound: round(full), creatorOrder: full.indexOf(creatorKey),
      uniqueSeats: new Set(full).size === realSeatPositions.length && full.length === realSeatPositions.length,
      partialRound: round(partial), missingEndRound: round(missingEnd), withoutFrontRound: round(withoutFront),
      eligible: draw([creatorKey, "5-1", "5-5", "4-3"]),
      endsOnly: draw([creatorKey, "5-1", "5-5", "5-3", "4-0", "4-6"]),
      alreadyAtEnd: draw(["5-1", "5-5"], olderLayout),
      creatorKey,
    };
  } finally {
    Math.random = savedRandom;
  }
})()`);
assert.deepEqual(Array.from(specialRound.fullRound), ["0-3", "5-1", "5-5"], "full draw saves both rear end seats for the final round");
assert.deepEqual(Array.from(specialRound.partialRound), ["0-3", "5-1", "5-5"], "partial draw uses both ends when available");
assert.deepEqual(Array.from(specialRound.missingEndRound), ["0-3", "2-3", "4-4"], "a missing end seat uses the existing selection");
assert.deepEqual(Array.from(specialRound.withoutFrontRound), ["4-4"], "a fixed front seat uses the existing round grouping");
assert.ok(specialRound.uniqueSeats);
assert.ok(specialRound.creatorOrder >= 8 && specialRound.creatorOrder <= 10);
assert.equal(specialRound.eligible.creatorSeat, "4-3", "creator can use a non-end seat in the second-to-last row");
assert.equal(specialRound.endsOnly.creatorSeat, specialRound.creatorKey, "creator keeps their seat when only the back row and the second-to-last row ends are available");
assert.ok(specialRound.endsOnly.warned);
assert.equal(specialRound.alreadyAtEnd.creatorSeat, "5-1", "an existing end seat is kept when the creator has no eligible move");
assert.ok(specialRound.alreadyAtEnd.warned);
console.log("Final-round seat and creator reservation checks passed.");
const outcome = run(`(() => {
  let seed = 982137;
  Math.random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  const base = createInitialSeats();
  const counts = { full: 0, partial: 0, refused: 0, fallback: 0 };
  for (let t = 0; t < 1000; t++) {
    const movable = t < 250 ? [...realSeatPositions] :
      shuffleArray(realSeatPositions).slice(0, 1 + Math.floor(Math.random() * (realSeatPositions.length - 1)));
    const warnings = [];
    const result = shuffleSeatStudents(base, movable, warnings);
    if (!result) { if (!warnings.length) throw Error("silent refusal"); counts.refused++; continue; }
    if (result.length !== movable.length || result.some(s => !s) ||
        new Set(result).size !== movable.length ||
        result.some(s => !movable.some(k => base[k] === s))) throw Error("invalid assignment");
    if (movable.includes(FRONT_ROW.key) && result[movable.indexOf(FRONT_ROW.key)].gender !== "boy") throw Error("front-seat condition");
    const creator = movable.find(k => base[k].no === CREATOR_STUDENT_NO);
    if (creator) {
      const pos = movable[result.findIndex(s => s.no === CREATOR_STUDENT_NO)];
      const eligible = key => ["4-1", "4-2", "4-3", "4-4", "4-5"].includes(key);
      if (movable.some(eligible) ? !eligible(pos) : pos !== creator) throw Error("reserved-seat condition");
    }
    if (warnings.length) counts.fallback++;
    counts[t < 250 ? "full" : "partial"]++;
  }
  return counts;
})()`);
assert.equal(outcome.full, 250);
assert.equal(outcome.full + outcome.partial + outcome.refused, 1000);
console.log("Draw results:", JSON.stringify(outcome));
assert.equal(run("saveSeats()"), true);
assert.ok(classes.has("done"));
assert.ok(storage.has("404seats"));
const oldSound = soundCount;
failStorage = true;
assert.equal(run("saveSeats()"), false);
assert.equal(soundCount, oldSound);
assert.equal(classes.has("done"), false);
assert.equal(notices.hidden, false);
run('recordSeatHistory("test")');
assert.equal(notices.hidden, false);
failStorage = false;
assert.equal(run("saveSeats()"), true);
assert.equal(notices.hidden, true);
assert.equal(run("decodeSeatSnapshot(seatSnapshot()) !== null"), true);
assert.equal(run("decodeSeatSnapshot({seats:{}})"), null);
console.log("Save, failure notification, history and snapshot checks passed.");
