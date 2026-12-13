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
  FRONT_ROW: { key: "0-3" },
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
const app = load("app.js").split("/* ---------- \u8d77\u52d5 ---------- */")[0];
assert.ok(app.length < load("app.js").length);
run(app);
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
    if (creator && movable.some(k => Number(k.split("-")[0]) >= rows - 2)) {
      const pos = movable[result.findIndex(s => s.no === CREATOR_STUDENT_NO)];
      if (Number(pos.split("-")[0]) < rows - 2) throw Error("reserved-seat condition");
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
