"use strict";
/* =========================================================
   状態 / 保存 / ボタン
   (名簿と席の配置は students.js、3D は world.js、演出は show.js)
   ========================================================= */

let seats = createInitialSeats();
let locked = new Set();
let hidden = new Set();   // 発表待ちの席
let busy = false;
let canStartShuffle = false;
let seatMode = null;
const selectedSeats = new Set();
let replayScope = null;

function createSeatPositionsColumnFirst() {
  const positions = [];
  for (let col = 0; col < cols; col++) {
    for (let row = 0; row < rows; row++) {
      const key = `${row}-${col}`;
      if (!emptyPositions.has(key)) positions.push(key);
    }
  }
  return positions;
}

const realSeatPositions = createSeatPositionsColumnFirst();
const rearRowSeats = realSeatPositions.filter(key => key.startsWith(`${rows - 1}-`));
const REAR_EDGE_SEATS = rearRowSeats.length >= 2 ? [rearRowSeats[0], rearRowSeats.at(-1)] : [];
// 制作者の席と発表順を指定する。
const CREATOR_STUDENT_NO = 24;
const creatorSeats = realSeatPositions.filter(key => key.startsWith(`${rows - 2}-`)).slice(1, -1);
const seatIndices = new Map(realSeatPositions.map((key, index) => [key, index]));
const seatNeighbors = realSeatPositions.map(key => {
  const [row, col] = key.split("-").map(Number);
  return [`${row - 1}-${col}`, `${row + 1}-${col}`, `${row}-${col - 1}`, `${row}-${col + 1}`]
    .filter(neighbor => seatIndices.has(neighbor))
    .map(neighbor => seatIndices.get(neighbor));
});

if (realSeatPositions.length !== studentsOriginal.length) {
  console.warn(`席の数(${realSeatPositions.length})と生徒の数(${studentsOriginal.length})が合っていません`);
}

function createInitialSeats() {
  const result = {};
  const sorted = [...studentsOriginal].sort((a, b) => a.no - b.no);
  const positions = createSeatPositionsColumnFirst();
  sorted.forEach((student, i) => { result[positions[i]] = student; });
  return result;
}

/* ---------- 道具 ---------- */
// ?slow=0.2 で全体をスロー再生 (確認用)
const TIME_SCALE = Math.min(1, +new URLSearchParams(location.search).get("slow") || 1);
const sleep = ms => typeof show2Delay === "function" ? show2Delay(ms / TIME_SCALE) : new Promise(r => setTimeout(r, ms / TIME_SCALE));
const rand = (a, b) => a + Math.random() * (b - a);
const pick = arr => arr[Math.floor(Math.random() * arr.length)];

const ease = {
  linear: t => t,
  in: t => t * t * t,
  out: t => 1 - Math.pow(1 - t, 3),
  inOut: t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2,
  back: t => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); },
};

const activeTweens = new Set();

function tween(ms, fn, e = ease.inOut) {
  return new Promise((resolve, reject) => {
    const clock = () => typeof show2Now === "function" ? show2Now() : performance.now();
    const start = clock();
    const managed = worldReady;
    fn(e(0));   // 最初の状態をすぐ反映 (1コマだけ完成形が見えるのを防ぐ)
    function step(now) {
      try {
        const t = Math.min(1, Math.max(0, clock() - start) * TIME_SCALE / ms);
        fn(e(t));
        if (t >= 1) {
          activeTweens.delete(step);
          resolve();
        } else if (!managed) requestAnimationFrame(step);
      } catch (error) {
        activeTweens.delete(step);
        reject(error);
      }
    }
    if (managed) activeTweens.add(step);
    else requestAnimationFrame(step);
  });
}

function shuffleArray(array) {
  const a = [...array];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const seatMix = buildSeatMix(realSeatPositions, seatNeighbors, seatIndices);

function shuffleSeatStudents(layout, movable, warnings = []) {
  const creatorIndex = movable.findIndex(key => layout[key].no === CREATOR_STUDENT_NO);
  const creator = layout[movable[creatorIndex]];
  const rear = creator ? movable.filter(key =>
    creatorSeats.includes(key)) : [];
  const keepCreator = creator && !rear.length;
  if (keepCreator) {
    warnings.push("後ろから2列目の両端を除いた範囲に移動可能な席がないため、対象者の現在の席を維持します。");
  }
  const drawing = keepCreator ? movable.filter((_, i) => i !== creatorIndex) : movable;
  const reserved = rear.length ? { student: creator, seats: rear } : undefined;
  const boySeat = drawing.includes(FRONT_ROW.key) ? FRONT_ROW.key : undefined;
  if (!boySeat && layout[FRONT_ROW.key].gender !== "boy") {
    warnings.push("最前列中央が固定または対象外のため、現在の配置を維持します。");
  }
  if (boySeat && !drawing.some(key => layout[key].gender === "boy" && layout[key] !== reserved?.student)) {
    warnings.push("最前列中央の条件を満たす生徒が移動可能な席にいないため、席替えを実行できません。");
    return null;
  }
  const result = chooseSeatMix(layout, drawing, realSeatPositions, seatNeighbors, seatMix, { reserved, boySeat, onFallback: ({ violations, largest }) => warnings.push(`隣席条件を完全に満たす配置が見つかりませんでした（条件違反 ${violations} 人、最大の同性グループ ${largest} 人）。`) });
  if (keepCreator) result.splice(creatorIndex, 0, creator);
  return result;
}

/* ---------- 保存 / 読み込み ---------- */
const HISTORY_KEY = "404seatHistory";
const HISTORY_LIMIT = 30;
const historyDate = new Intl.DateTimeFormat("ja-JP", { dateStyle: "medium", timeStyle: "medium" });

function seatSnapshot() {
  return {
    seats: Object.fromEntries(Object.entries(seats).map(([k, v]) => [k, v.no])),
    locked: [...locked],
  };
}

function decodeSeatSnapshot(data) {
  const byNo = new Map(studentsOriginal.map(s => [s.no, s]));
  const loaded = Object.fromEntries(realSeatPositions.map(pos => [pos, byNo.get(data?.seats?.[pos])]));
  const students = Object.values(loaded);
  if (students.includes(undefined) || new Set(students).size !== realSeatPositions.length) return null;
  const locks = Array.isArray(data.locked) ? data.locked : [];
  return { seats: loaded, locked: new Set(locks.filter(k => realSeatPositions.includes(k))) };
}

function notifyProblem(message, error) {
  if (error) console.warn(message, error);
  const notice = document.getElementById("appNotice");
  if (!notice) return;
  notice.textContent = message;
  notice.hidden = false;
}
function clearProblem() {
  const notice = document.getElementById("appNotice");
  if (notice) { notice.hidden = true; notice.textContent = ""; }
}
let saveFeedbackTimer;
function saveSeats() {
  clearProblem();
  const btn = document.getElementById("saveBtn");
  clearTimeout(saveFeedbackTimer);
  btn.classList.remove("done");
  try {
    localStorage.setItem("404seats", JSON.stringify(seatSnapshot()));
  } catch (error) {
    notifyProblem("座席を保存できませんでした。ブラウザの保存設定・空き容量を確認してください。", error);
    return false;
  }
  btn.classList.add("done");
  sfx("save");
  saveFeedbackTimer = setTimeout(() => btn.classList.remove("done"), 1300);
  return true;
}

function loadSeats() {
  try {
    const raw = localStorage.getItem("404seats");
    if (!raw) return;
    const loaded = decodeSeatSnapshot(JSON.parse(raw));
    if (loaded) ({ seats, locked } = loaded);
    else notifyProblem("保存された座席表を読み込めませんでした。初期配置を表示しています。");
  } catch (error) {
    notifyProblem("座席表の読み込みに失敗しました。初期配置を表示しています。", error);
  }
}

function readSeatHistory() {
  try {
    const history = JSON.parse(localStorage.getItem(HISTORY_KEY));
    if (Array.isArray(history)) return history.filter(entry =>
      typeof entry?.operation === "string" && typeof entry.at === "number" &&
      Number.isFinite(new Date(entry.at).getTime()) && decodeSeatSnapshot(entry)
    ).slice(0, HISTORY_LIMIT);
  } catch {}
  return [];
}

function writeSeatHistory(...entries) {
  try {
    const history = [...entries, ...readSeatHistory()].slice(0, HISTORY_LIMIT);
    localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
    return true;
  } catch {
    return false;
  }
}

function recordSeatHistory(operation) {
  if (!writeSeatHistory({ ...seatSnapshot(), at: Date.now(), operation })) {
    notifyProblem("座席履歴を保存できませんでした。現在の座席表はそのままです。");
  }
}

function openSeatHistory() {
  const dialog = document.getElementById("seatHistory");
  if (busy || dialog.open) return;
  const list = document.getElementById("seatHistoryList");
  const status = document.getElementById("seatHistoryStatus");
  const history = readSeatHistory();
  list.replaceChildren();
  status.textContent = history.length ? "" : "履歴はまだありません";
  for (const entry of history) {
    const item = document.createElement("li");
    const button = document.createElement("button");
    const date = document.createElement("time");
    button.type = "button";
    date.dateTime = new Date(entry.at).toISOString();
    date.textContent = historyDate.format(entry.at);
    button.append(entry.operation, date);
    button.addEventListener("click", () => {
      if (busy) return;
      const restored = decodeSeatSnapshot(entry);
      const at = Date.now();
      if (!writeSeatHistory(
        { seats: entry.seats, locked: [...restored.locked], at, operation: "履歴から復元" },
        { ...seatSnapshot(), at, operation: "履歴から復元する前" },
      )) {
        status.textContent = "現在の席を履歴に記録できませんでした";
        return;
      }
      ({ seats, locked } = restored);
      setSeatMode(null);
      if (worldReady) syncAllSeats();
      sfx("switch");
      dialog.close();
    });
    item.append(button);
    list.append(item);
  }
  dialog.showModal();
}

/* ---------- 画面 ---------- */
function updateStatus() {
  const el = document.getElementById("status");
  el.innerHTML = busy && hidden.size > 0 ? `のこり <b>${hidden.size}</b> 人` : "";
}

function setBusy(state) {
  busy = state;
  document.getElementById("historyBtn").hidden = state;
  if (state) document.getElementById("seatHistory").close();
  ["shuffleBtn", "saveBtn", "resetBtn", "printBtn"].forEach(id => {
    document.getElementById(id).disabled = state || (id === "shuffleBtn" && !canStartShuffle);
  });
  document.body.classList.toggle("busy", state);
  updateStatus();
  updateSeatTools();
  if (typeof show2Publish === 'function') show2Publish();
}

function seatIsLocked(key) {
  return locked.has(key) || (replayScope !== null && !replayScope.has(key));
}

function updateSeatTools() {
  const tools = document.getElementById("seatTools");
  const count = selectedSeats.size;
  tools.hidden = busy || !(document.body.classList.contains("ready") || document.body.classList.contains("fallback"));
  for (const button of tools.querySelectorAll("[data-mode]")) {
    button.setAttribute("aria-pressed", String(button.dataset.mode === seatMode));
  }
  document.getElementById("seatActions").hidden = !seatMode;
  document.getElementById("clearSeatsBtn").hidden = !count;
  const run = document.getElementById("runSelectedBtn");
  run.hidden = seatMode !== "retry";
  run.disabled = count < 2;
  run.textContent = count ? `実行（${count}席）` : "実行";
}

function refreshSeatSelection(...keys) {
  if (worldReady) keys.forEach(seatLook);
  renderSheet();
  updateSeatTools();
}

function setSeatMode(mode) {
  const previous = [...selectedSeats];
  seatMode = mode;
  selectedSeats.clear();
  refreshSeatSelection(...previous);
}

// 印刷用 (3D が使えないときは画面にも出す) の座席表
function renderSheet() {
  const grid = document.getElementById("sheet");
  grid.innerHTML = "";
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const key = `${row}-${col}`;
      const el = document.createElement("div");
      if (emptyPositions.has(key)) {
        el.className = "empty";
      } else {
        const s = seats[key];
        el.className = `seat ${s.gender}${seatIsLocked(key) ? " locked" : ""}${selectedSeats.has(key) ? " selected" : ""}`;
        el.innerHTML = `<span class="no">${s.no}</span><span class="kana">${s.kana}</span><span class="name">${s.name}</span>`;
        el.dataset.seat = key;
      }
      grid.appendChild(el);
    }
  }
}

function onSeatTap(key) {
  if (busy || !seatMode) return;
  soundUnlock();
  if (seatMode === "lock") {
    sfx(locked.has(key) ? "switch" : "toggle", { vol: .8 });
    locked.has(key) ? locked.delete(key) : locked.add(key);
    if (worldReady) tapPulse(key);
    refreshSeatSelection(key);
    return;
  }
  if (seatIsLocked(key)) return;
  if (selectedSeats.has(key)) {
    selectedSeats.delete(key);
  } else if (seatMode === "manual" && selectedSeats.size) {
    const [first] = selectedSeats;
    setSeatMode("manual");
    swapSeats(first, key);
    return;
  } else {
    selectedSeats.add(key);
  }
  sfx("toggle", { vol: .48 });
  refreshSeatSelection(key);
}

function bindSeatTaps(surface, seatAt) {
  let press = null;
  surface.addEventListener("pointerdown", e => {
    if (busy || !seatMode || !e.isPrimary || e.button !== 0) return;
    const key = seatAt(e.clientX, e.clientY);
    if (key) press = { key, mode: seatMode, id: e.pointerId, x: e.clientX, y: e.clientY, at: e.timeStamp };
  });
  const moved = e => Math.hypot(e.clientX - press.x, e.clientY - press.y) >= 10;
  surface.addEventListener("pointermove", e => {
    if (press?.id === e.pointerId && moved(e)) press = null;
  });
  surface.addEventListener("pointerup", e => {
    if (press?.id !== e.pointerId) return;
    const { key, mode } = press;
    const tap = !moved(e) && mode === seatMode && e.timeStamp - press.at < 550;
    press = null;
    if (tap) onSeatTap(key);
  });
  for (const event of ["pointercancel", "pointerleave"]) surface.addEventListener(event, e => {
    if (press?.id === e.pointerId) press = null;
  });
  surface.addEventListener("contextmenu", e => e.preventDefault());
}

async function swapSeats(key, other) {
  if (busy || key === other || locked.has(key) || locked.has(other)) return;
  const moves = [{ s: seats[key], from: key, key: other }, { s: seats[other], from: other, key }];
  const assign = () => { for (const move of moves) seats[move.key] = move.s; };

  soundUnlock();
  if (!worldReady) {
    assign();
    recordSeatHistory("手動で入れ替え");
    sfx("switch");
    renderSheet();
    return;
  }
  setBusy(true);
  try {
    await animateSeatReplay(moves, assign);
  } catch (error) {
    notifyProblem("入れ替え演出でエラーが発生しました。座席結果は反映されます。", error);
  } finally {
    assign();
    recordSeatHistory("手動で入れ替え");
    hidden.clear();
    syncAllSeats();
    setBusy(false);
    renderSheet();
  }
}

/* ---------- 席替え ---------- */
const FEATURED_ROUNDS = new Map([[3, "crane"], [5, "detour"], [7, "clone"], [9, "swap"], [11, "rebound"], [13, "suction"], [15, "toast"], [17, "rabbit"]]);

function makeAnnouncementOrder(movable, layout) {
  const order = shuffleArray(movable);
  const finalGroup = [FRONT_ROW.key, ...REAR_EDGE_SEATS];
  if (REAR_EDGE_SEATS.length === 2 && finalGroup.every(key => order.includes(key))) {
    const earlier = order.filter(key => !finalGroup.includes(key));
    return [...placeCreatorInOrder(earlier, layout), ...finalGroup];
  }
  return placeCreatorInOrder(placeFrontRowLate(order), layout);
}

function placeCreatorInOrder(order, layout) {
  const creatorIndex = order.findIndex(key => layout[key].no === CREATOR_STUDENT_NO);
  if (creatorIndex < 0) return order;
  const creatorSeat = order[creatorIndex];
  const frontIndex = creatorSeat === FRONT_ROW.key ? -1 : order.indexOf(FRONT_ROW.key);
  const target = order.length < 10 ? order.length - 1 :
    pick([8, 9, 10].filter(index => index < order.length && index !== frontIndex));
  order.splice(creatorIndex, 1);
  if (frontIndex >= 0) {
    order.splice(order.indexOf(FRONT_ROW.key), 1);
    order.splice(target - Number(frontIndex < target), 0, creatorSeat);
    order.splice(frontIndex, 0, FRONT_ROW.key);
  } else {
    order.splice(target, 0, creatorSeat);
  }
  return order;
}

// 3席のやり直しは2人と1人に分けず、同じ教卓で答え合わせをする。
function announcementRounds(order, partial) {
  if (partial && order.length === 3) return [order.slice()];
  return (!partial && DirectorTiming.rounds(order, FRONT_ROW.key)) || makeRounds(order);
}

function finalCupKeys(keys, threeSeatRetry) {
  if (keys.length !== 3) return null;
  const front = FRONT_ROW.key;
  if (!keys.includes(front)) return threeSeatRetry ? keys.slice() : null;
  const sides = keys.filter(key => key !== front);
  return [sides[0], front, sides[1]];
}

async function shuffleSeats(scope = null) {
  if (busy || !canStartShuffle) return;
  const movable = realSeatPositions.filter(pos => !locked.has(pos) && (!scope || scope.has(pos)));
  if (movable.length < (scope ? 2 : 1)) return;
  clearProblem();
  const warnings = [];
  let shuffled;
  try {
    shuffled = shuffleSeatStudents(seats, movable, warnings);
    if (shuffled && (shuffled.length !== movable.length ||
        shuffled.some(s => !s) ||
        new Set(shuffled).size !== movable.length ||
        shuffled.some(s => !movable.some(key => seats[key] === s)))) {
      throw new Error("Invalid seat assignment");
    }
  } catch (error) {
    notifyProblem("抽選中にエラーが発生しました。現在の座席を維持します。", error);
    return;
  }
  if (!shuffled) {
    notifyProblem(warnings.join(" ") || "条件を満たす席替えができませんでした。");
    return;
  }
  if (warnings.length && !window.confirm(warnings.join("\n") + "\n\nこの条件で続行しますか？")) {
    notifyProblem("席替えを中止しました。現在の座席は変更されていません。");
    return;
  }
  setSeatMode(null);
  movable.forEach((pos, i) => { seats[pos] = shuffled[i]; });

  const operation = scope ? "選んだ席でやり直し" : "席替え";
  if (!worldReady) { recordSeatHistory(operation); renderSheet(); return; }
  const unlocked = soundUnlock();
  if (scope) sfx("click");

  replayScope = scope;
  setBusy(true);
  show2Start(movable.length);
  crowdReset();
  try {
    directorBeatEnabled = !scope;
    V.fixedView = false;
    hidden = new Set(movable);
    if (scope) realSeatPositions.forEach(seatLook);
    lastIntro = lastFly = null;
    if (!scope) { crowdAudioMode("entrance"); show2State.canPauseNow=true; try { if(show2Config.opening)await arenaDuring(()=>show2Opening(),["sweep","wide"],false,7900); } finally { show2State.canPauseNow=false; } }
    await show2Checkpoint();
    if (!scope) crowdAudioMode('entrance');
    const mc = scope ? null : await playMcIntro(unlocked);
    crowdAudioMode('normal');
    bgmShowBoost(true);
    bgm("main");
    beginMcShow();
    await showStart(movable, mc ?? undefined);
    updateStatus();
    const order = makeAnnouncementOrder(movable, seats);
    const rounds = announcementRounds(order, !!scope);
    const frontAtEnd = rounds.at(-1).includes(FRONT_ROW.key);
    const R = rounds.length;
    let tensionStarted = false;
    resetDecks();
    resetPairDeck(order.length);
    for (let r = 0; r < R; r++) {
      show2Round();
      await show2Checkpoint();
      if (R >= 6 && r === Math.floor(R / 2)) await arenaDuring(()=>cutHalfway(hidden.size),["side","wide"],false,6400);
      if (!scope && !tensionStarted && hidden.size <= 3) { tensionStarted = true; await arenaDuring(()=>cutTension(hidden.size),["wide"],false,5200); }
      else if (scope && !frontAtEnd && R >= 4 && r === R - 2) await arenaDuring(()=>cutTension(hidden.size),["wide"],false,5200);
      const cups = r === R - 1 && finalCupKeys(rounds[r], !!scope && movable.length === 3);
      const specialRound = cups || rounds[r].includes(FRONT_ROW.key);
      if (specialRound) crowdAudioMode('silent');
      else { crowdAudioMode('normal'); crowdReact('round', r); }
      const list = rounds[r].map(key => ({ s: seats[key], key }));
      const featured = !scope && list.length === 2 && FEATURED_ROUNDS.get(r + 1);
      if (r === 0 && mc?.quick) {
        mcTransitionSfx("hit", { vol: .32 });
        shake(.065);
      }
      if (specialRound) {
        const finalRound = r === R - 1;
        if (scope && finalRound && list.length >= 3) await arenaDuring(()=>cutTension(hidden.size),["wide"],false,5200);
        try {
          if (cups) {
            await announceFinalCups(cups);
          } else {
            for (let i = 0; i < list.length; i += 2) {
              await announcePair(list.slice(i,i+2), { intro:"curtain", travel:"arc" });
            }
          }
        }
        finally { crowdAudioMode('normal'); }
      } else if (featured) {
        await announcePair(list, { intro: featured, travel: "spot" });
      } else if (r === R - 1 && R >= 3) {
        letterbox(true);
        await banner(list.length > 1 ? "最後の2人…" : "最後の1人…", 1500, "alert");
        letterbox(false);
        await announcePair(list, { intro: scope ? pick(["curtain", "warp", "search", "particles"]) : "curtain", travel: scope ? pick(["dive", "rockets", "meteorDrop", "spot"]) : "spot" });
      } else {
        await announcePair(list);
      }
    }
    show2State.done = movable.length;
    await show2Checkpoint();
    crowdAudioMode('finale');
    await showFinale();
    show2State.canPauseNow=true;
    try { await show2Complete(); } finally { show2State.canPauseNow=false; }
  } catch (e) {
    notifyProblem("発表演出でエラーが発生しました。座席結果は保持されています。", e);
  } finally {
    directorBeatEnabled = false;
    crowdReset();
    show2End();
    endMcShow();
    bgmHome();
    if (worldReady) {
      endTension();
      letterbox(false);
      arenaFinaleStop();arenaSetWide(false);
      V.camRig = null;
      V.billboard = false;
      V.uniforms.uDim.value = 1;
      V.spotPower = 1;
      focusAnnouncement([], true);
    }
    hidden.clear();
    replayScope = null;
    recordSeatHistory(operation);
    syncAllSeats();
    setBusy(false);
    renderSheet();
  }
}

function resetSeats() {
  if (busy) return;
  setSeatMode(null);
  sfx("down", { vol: .7 });
  seats = createInitialSeats();
  locked.clear();
  hidden.clear();
  recordSeatHistory("元に戻す");
  if (worldReady) syncAllSeats();
  renderSheet();
}

/* ---------- 起動 ---------- */
loadSeats();
function unlockPageAudio() {
  soundUnlock();
}
for (const event of ["click", "touchend", "keydown"]) {
  addEventListener(event, unlockPageAudio, { passive: true });
}
// ホーム画面に追加 (PWA) 用。オフラインでも開けるようにする
if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
}

async function previewPairEffect(intro) {
  const originalSeats = seats;
  const available = realSeatPositions.filter(key => key !== FRONT_ROW.key);
  let keys = intro === "crane" ? available.slice(0, 2) : [available[1], available.at(-2)];
  if (intro === "detour" || (["suction", "toast", "rabbit"].includes(intro) && new URLSearchParams(location.search).has("case"))) {
    // 試写も左右両端だけに固定しない。番号指定で3通りの配置を確認できる。
    const cases = intro !== "detour"
      ? [[[.4, .5], [.6, .5]], [[.4, .83], [.4, .67]], [[.8, 0], [.2, 1]]]
      : [[[.25, .25], [.55, .68]], [[.1, .7], [.75, .32]], [[.55, .1], [.4, .9]]];
    const variant = Number(new URLSearchParams(location.search).get("case")) || 1;
    const selected = cases[Math.max(0, Math.min(cases.length - 1, Math.floor(variant) - 1))];
    const pool = available.filter(key => !REAR_EDGE_SEATS.includes(key));
    keys = selected.map(([r, c]) => {
      const distance = key => {
        const [row, col] = key.split("-").map(Number);
        return (row - r * (rows - 1)) ** 2 + (col - c * (cols - 1)) ** 2;
      };
      pool.sort((a, b) => distance(a) - distance(b) || a.localeCompare(b));
      return pool.shift();
    });
  }
  const list = keys.map((key, i) => ({
    key,
    s: { no: -1 - i, gender: "boy", name: i ? "テスト二郎" : "テスト一郎", kana: i ? "てすと じろう" : "てすと いちろう" },
  }));
  const texture = (s, w, h, options) => {
    const canvas = makeCanvas(w, h);
    drawFace(canvas.getContext("2d"), w, h, s, options);
    return canvasTex(canvas);
  };
  setBusy(true);
  try {
    seats = { ...seats };
    for (const { s, key } of list) {
      seats[key] = s;
      V.plateTex[s.no] = texture(s, 512, 274, { badge: true });
      V.cardFaces[s.no] = [texture(s, 640, 342), texture(s, 1024, 548, { label: true, separateLabel: true })];
    }
    hidden = new Set(keys);
    if (intro === "detour") {
      const priorCount = Math.min(8, Math.max(0, realSeatPositions.length - 4));
      const keep = new Set([...keys, ...detourSeatKeys(list, available), FRONT_ROW.key, ...REAR_EDGE_SEATS]);
      const confirmed = new Set(realSeatPositions.filter(key => !keep.has(key)).slice(0, priorCount));
      hidden = new Set(realSeatPositions.filter(key => !confirmed.has(key)));
    }
    if (intro === "clone") {
      // 第7回開始時点の残り人数を再現し、前の試写と同じ分身先を残す。
      const priorCount = Math.min(12, Math.max(0, realSeatPositions.length - 6));
      const keep = new Set([...keys, ...cloneSeatKeys(list, available), FRONT_ROW.key, ...REAR_EDGE_SEATS]);
      const confirmed = new Set(realSeatPositions.filter(key => !keep.has(key)).slice(0, priorCount));
      hidden = new Set(realSeatPositions.filter(key => !confirmed.has(key)));
    }
    if (["swap", "rebound", "suction", "toast", "rabbit", "cat-chase"].includes(intro)) {
      const round = [...FEATURED_ROUNDS].find(([, effect]) => effect === intro)?.[0] ?? 13;
      const priorCount = (round - 1) * 2;
      const keep = new Set([...keys, FRONT_ROW.key, ...REAR_EDGE_SEATS]);
      const confirmed = new Set(realSeatPositions.filter(key => !keep.has(key)).slice(0, priorCount));
      hidden = new Set(realSeatPositions.filter(key => !confirmed.has(key)));
    }
    syncAllSeats();
    updateStatus();
    const fullContext = Object.hasOwn(PAIR_FEINTS, intro);
    const total = fullContext ? realSeatPositions.length : list.length;
    show2Start(total);
    if (fullContext) show2Round();
    resetPairDeck(total);
    if (fullContext) pairCount = total - hidden.size;
    await announcePair(list, { intro, travel: "spot" });
  } catch (error) {
    notifyProblem("試写の再生中にエラーが発生しました。", error);
  } finally {
    seats = originalSeats;
    hidden.clear();
    syncAllSeats();
    for (const { s } of list) {
      V.plateTex[s.no]?.dispose();
      V.cardFaces[s.no]?.forEach(face => face.dispose());
      delete V.plateTex[s.no];
      delete V.cardFaces[s.no];
    }
    show2End();
    setBusy(false);
  }
}

addEventListener("DOMContentLoaded", () => {
  const sheet = document.getElementById("sheet");
  bindSeatTaps(sheet, (x, y) => {
    const seat = document.elementFromPoint(x, y)?.closest("[data-seat]");
    if (seat && sheet.contains(seat)) return seat.dataset.seat;
  });
  for (const button of document.querySelectorAll("#seatTools [data-mode]")) {
    button.addEventListener("click", () => { if (!busy) setSeatMode(button.dataset.mode); });
  }
  document.getElementById("clearSeatsBtn").addEventListener("click", () => { if (!busy) setSeatMode(seatMode); });
  document.getElementById("closeSeatModeBtn").addEventListener("click", () => { if (!busy) setSeatMode(null); });
  document.getElementById("runSelectedBtn").addEventListener("click", () => {
    if (seatMode === "retry") shuffleSeats(new Set(selectedSeats));
  });
  document.getElementById("historyBtn").addEventListener("click", openSeatHistory);
  renderSheet();
  const stage = (number, text) => {
    document.getElementById("loadStage").textContent = `${number} / 5　${text}`;
    document.getElementById("loadProgress").value = number - 1;
    return nextLoadingFrame();
  };
  const preview = new URLSearchParams(location.search).get("try");
  if (preview === "cups") return previewFinalCups();
  if (preview === "vault-opening") {
    previewFrontRowVideo();
    return;
  }
  const soundReady = soundInit();
  if ([...FEATURED_ROUNDS.values(), "cat-chase"].includes(preview)) {
    addEventListener("click", soundUnlock, { once: true });
    initWorld(() => stage(2, "名札と文字を準備")).then(async () => {
      V.renderer.setAnimationLoop(frame);
      document.body.classList.add("ready");
      if (Object.hasOwn(PAIR_FEINTS, preview) && new URLSearchParams(location.search).get("sound") === "1") {
        await soundReady;
        const button = document.createElement("button");
        button.textContent = "タップして音ありで試写";
        Object.assign(button.style, { position: "fixed", left: "50%", top: "50%", transform: "translate(-50%, -50%)",
          zIndex: "9999", padding: "18px 26px", borderRadius: "16px", border: "1px solid #a6d8ff",
          background: "#18243d", color: "#fff", fontSize: "20px", fontWeight: "bold" });
        document.body.appendChild(button);
        await new Promise(resolve => button.addEventListener("click", () => {
          Promise.resolve(soundUnlock()).finally(() => { button.remove(); resolve(); });
        }, { once: true }));
      }
      // 無音の単独試写でも初回描画が前振りの時間を使い切らないようにする。
      if (preview === "toast" || preview === "rabbit") await nextLoadingFrame();
      return previewPairEffect(preview);
    }).catch(error => {
      notifyProblem("試写の3D表示を初期化できませんでした。", error);
      worldReady = false;
      document.body.classList.add("fallback");
    }).finally(() => {
      removeEventListener("click", soundUnlock);
      canStartShuffle = true;
      document.getElementById("shuffleBtn").disabled = busy;
      updateSeatTools();
    });
    return;
  }
  const musicReady = bgmPrepare();
  initWorld(() => stage(2, "名札と文字を準備"))
    .then(async () => {
      prepareMcIntro();
      await stage(3, "3D演出と司会者を準備");
      await warmUpShaders().catch(error => console.warn("演出の準備", error));
      await warmUpDirectorLive().catch(error=>console.warn("音ハメ演出の準備",error));
      if (mcHost) {
        try { await warmUpMc(mcHost); } catch (error) { console.warn("司会者の描画を準備できませんでした", error); }
      }
      await warmUpCups().catch(error=>console.warn("カップの準備",error));
      await stage(4, "BGMと効果音を準備");
      await Promise.allSettled([soundReady, musicReady]);
      await stage(5, "座席を表示");
      document.getElementById("loadStage").textContent = "準備完了";
      document.getElementById("loadProgress").value = 5;
      V.renderer.setAnimationLoop(frame);
      document.body.classList.add("ready");
    })
    .catch(e => {
      notifyProblem("3D表示を初期化できなかったため、2D座席表で続行します。", e);
      worldReady = false;
      try { V.renderer?.setAnimationLoop(null); } catch {}
      document.body.classList.add("fallback");
    })
    .finally(() => {
      canStartShuffle = true;
      document.getElementById("shuffleBtn").disabled = busy;
      updateSeatTools();
      show2Publish();
    });
});
