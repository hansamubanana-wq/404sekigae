"use strict";
// 最前列中央の発表: 前振り → 金庫動画 → 締め → 名前カードの着地
const FRONT_ROW = {
  key: `0-${(cols - 1) / 2}`,  // 最前列 (教卓側の1列目) の中央の席
  src: "media/vault/vault-reveal.mp4?v=2",  // 動画を差し替えたら v を上げる
  duration: 24.156,
  nameAt: Infinity,           // reveal only after the video finishes
  nameX: .505,
  nameY: .455,
  nameMaxWidth: .72,
  nameSize: .15,
  nameFade: .45,
  cues: [],
  fromLast: 3,                // 発表の順番: 最後の3人の中に入れる
  waitTimeout: 25000,         // 再生開始やバッファ待ちの制限時間 (ミリ秒)
  endHold: 2600,              // 終了画面を見せておく時間 (ミリ秒)
};

let FR = null;
let frontRowSource = FRONT_ROW.src;
const frontRowDebug = DEV_UI && new URLSearchParams(location.search).has("debug");

function frontRowDom() {
  if (FR) return FR;
  const root = document.createElement("div");
  root.className = "frontrow";
  root.hidden = true;
  root.innerHTML = `
    <video class="fr-video" playsinline webkit-playsinline preload="none" disablepictureinpicture disableremoteplayback></video>
    <div class="fr-screen"><div class="fr-name" aria-live="polite"></div></div>
    <div class="fr-panel" hidden>
      <p class="fr-status" role="status"></p>
      <button type="button" class="fr-retry" hidden>タップで再生</button>
      ${DEV_UI ? '<button type="button" class="fr-skip" hidden>動画をスキップ</button>' : ""}
    </div>`;
  const iris = document.createElement("div");
  iris.className = "fr-iris";
  iris.hidden = true;
  document.body.append(root, iris);
  FR = {
    root, iris, video: root.querySelector(".fr-video"), name: root.querySelector(".fr-name"),
    screen: root.querySelector(".fr-screen"),
    panel: root.querySelector(".fr-panel"), status: root.querySelector(".fr-status"),
    retry: root.querySelector(".fr-retry"), skip: root.querySelector(".fr-skip"), active: false,
  };
  if (frontRowDebug) {
    FR.debug = document.createElement("output");
    FR.debug.className = "fr-debug";
    FR.debug.hidden = true;
    document.body.append(FR.debug);
  }
  return FR;
}

function frontRowReport(stage, error, warning = true) {
  const { video, debug } = frontRowDom();
  const reason = error?.name || error?.code || error || "";
  const detail = error?.message || "";
  const state = `ready=${video.readyState} network=${video.networkState} time=${video.currentTime.toFixed(2)}`;
  const message = `[最前列動画] ${stage} ${reason} ${detail} (${state})`;
  if (warning) console.warn(message, video.currentSrc || video.getAttribute("src"));
  if (debug) {
    debug.hidden = false;
    debug.textContent = [...debug.textContent.split("\n").filter(Boolean).slice(-3), message].join("\n");
  }
}

// 発表の順番: 最前列中央の席は最後の3人の中に入れる。
// 「残りの3人」を見せてから動画で誰が最前列の中央かを明かし、残りの2人は短い演出で決める
function placeFrontRowLate(order) {
  const i = order.indexOf(FRONT_ROW.key);
  if (i < 0) return order;
  order.splice(i, 1);
  order.splice(Math.max(0, order.length + 1 - FRONT_ROW.fromLast), 0, FRONT_ROW.key);
  return order;
}

// 起動時に動画の読み込みを始めておく
function frontRowPreload() {
  const v = frontRowDom().video;
  v.preload = "auto";
  if (v.getAttribute("src") !== frontRowSource) v.src = frontRowSource;
  return v;
}

// iPad が preload を抑える場合も、動画のデータ自体は発表前に端末へ置く。
async function frontRowPrepare() {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FRONT_ROW.waitTimeout);
  try {
    const response = await fetch(FRONT_ROW.src, { signal: controller.signal });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    frontRowSource = URL.createObjectURL(await response.blob());
  } catch (error) {
    frontRowReport("事前の動画取得に失敗", error);
  } finally {
    clearTimeout(timer);
  }
  const video = frontRowPreload();
  if (video.readyState >= 2) return;
  await new Promise(resolve => {
    const loaded = () => {
      clearTimeout(wait);
      video.removeEventListener("loadeddata", loaded);
      video.removeEventListener("error", loaded);
      resolve();
    };
    const wait = setTimeout(loaded, 1600);
    video.addEventListener("loadeddata", loaded);
    video.addEventListener("error", loaded);
  });
  if (video.error) frontRowUseNetwork();
}

function frontRowUseNetwork() {
  if (frontRowSource === FRONT_ROW.src) return;
  const previous = frontRowSource;
  frontRowSource = FRONT_ROW.src;
  frontRowPreload();
  URL.revokeObjectURL(previous);
}

// 席替えスタートのボタンを押した瞬間 (ユーザー操作の中) に呼ぶ。
// iPad / iPhone では、操作の中で一度 play() しておかないと、あとで音付きで再生できないため
function frontRowPrime(movable) {
  if (!movable.includes(FRONT_ROW.key)) return;
  const d = frontRowDom(), v = frontRowPreload();
  try {
    if (v.error) v.load();
    v.muted = false;
    // play() の完了前に pause() すると、操作中の再生要求まで中断される。
    v.play().then(() => {
      if (!d.active) v.pause();
      frontRowReport("事前再生できました", null, false);
    }, error => frontRowReport("事前再生に失敗", error));
  } catch (error) {
    frontRowReport("事前再生に失敗", error);
  }
}

// 映像が実際に映っている矩形 (黒帯を除く)
function frontRowRect() {
  const { video } = FR;
  const box = video.getBoundingClientRect();
  const ar = (video.videoWidth && video.videoHeight) ? video.videoWidth / video.videoHeight : 16 / 9;
  let w = box.width, h = box.width / ar;
  if (h > box.height) { h = box.height; w = h * ar; }
  return { left: box.left + (box.width - w) / 2, top: box.top + (box.height - h) / 2, width: w, height: h };
}

// 映像内の指定位置に名前を置き、長い名前は幅に合わせて縮める。
function frontRowLayoutName() {
  const { left, top, width, height } = frontRowRect();
  const { screen, name } = FR;
  screen.style.left = `${left + width * FRONT_ROW.nameX}px`;
  screen.style.top = `${top + height * FRONT_ROW.nameY}px`;
  const size = height * FRONT_ROW.nameSize;
  name.style.fontSize = `${size}px`;
  const maxWidth = width * FRONT_ROW.nameMaxWidth / 1.06;  // 登場時の拡大分を含める
  if (name.scrollWidth > maxWidth) name.style.fontSize = `${size * maxWidth / name.scrollWidth}px`;
}

function frontRowSyncName(t) {
  FR.name.classList.toggle("on", t >= FRONT_ROW.nameAt);
}

/* ---------- 丸くすぼまる暗転 (アイリス) ---------- */
// r: 穴の半径 (画面の対角線に対する割合。0 で真っ暗、1 以上で全部見える)
function irisSet(r, cx, cy) {
  const { iris } = FR;
  const R = Math.hypot(innerWidth, innerHeight) * r;
  iris.style.background = `radial-gradient(circle at ${cx}px ${cy}px, transparent ${R}px, #000 ${R + 1.5}px)`;
}
function irisTo(r0, r1, ms, at, e = ease.inOut) {
  const { iris } = FR;
  iris.hidden = false;
  return tween(ms, t => irisSet(lerp(r0, r1, t), at.x, at.y), e).then(() => { if (r1 >= 1) iris.hidden = true; });
}

/* ---------- 前振り ---------- */
async function frontRowIntro(key, beatSync = false) {
  const o = V.seat[key];
  letterbox(true);
  sfx("suspense", { vol: .9 });
  spotFocus(key, 1200);
  focusAnnouncement([key]);
  dolly(.42, key, 3200);
  const d0 = V.uniforms.uDim.value;
  tween(1200, t => { V.uniforms.uDim.value = lerp(d0, .5, t); }, ease.inOut);
  // 席の名札だけ明るいまま、金の枠が鼓動に合わせて光る
  o.frame.visible = true;
  const unhook = addFrameHook((dt, t) => {
    const beat = Math.pow(Math.max(0, beatSync ? Math.cos(directorBeatPhase()*Math.PI*2) : Math.sin(t * 5.2)), 12);
    o.pivot.scale.setScalar(1 + beat * .12);
    o.frame.material.color.copy(hdr(HEX.gold, .8 + beat * 2.2));
  });
  await sleep(600);
  const cap = caption("最前列の中央は……", 2700);
  for (let i = 0; i < 3; i++) {
    if (beatSync) await directorWaitBeat();
    sfx("heart", { vol: 1, rate: .7 }); sfx("heart", { vol: .7, rate: .7, delay: .18 });
    shake(.04);
    await sleep(beatSync ? 260 : 820);
  }
  await cap;
  // 席の位置に向かって丸く暗転
  const p = toScreen(plateLocal(key));
  sfx("down", { vol: .8 });
  await irisTo(1.05, 0, 1100, p, ease.in);
  unhook();
  o.pivot.scale.setScalar(1);
  o.frame.visible = locked.has(key);
  return p;
}

/* ---------- 締め (教室に戻る) ---------- */
async function frontRowOutro(key, at) {
  V.renderHold = false;
  focusAnnouncement();
  V.uniforms.uDim.value = 1;
  letterbox(true);
  await sleep(250);
  await irisTo(0, 1.05, 1300, toScreen(plateLocal(key)) || at, ease.out);
  await caption("― 最前列 中央 ―", 1700);
  // 寄っていたカメラとライトを元に戻してから結果表示へ (寄ったままだと名前カードが大写しになる)
  letterbox(false);
  spotFocus(null, 900);
  await dolly(0, null, 1000);
}

/* ---------- 動画・再生できなかった場合の再試行 ---------- */
// 戻り値: "done" (最後まで流れた) | "failed"
function playFrontRow(student) {
  const d = frontRowDom(), v = frontRowPreload();
  return new Promise(resolve => {
    let finished = false, waitingForTap = false, triedByTap = false, attempt = 0;
    let waitTimer = 0, loadingTimer = 0, recoveryTimer = 0, raf = 0, vfc = 0;
    const on = [];
    const playedCues = new Set();
    let previousTime = -Infinity;
    const listen = (el, ev, fn) => { el.addEventListener(ev, fn); on.push([el, ev, fn]); };

    const clearWait = () => {
      clearTimeout(waitTimer);
      clearTimeout(loadingTimer);clearTimeout(recoveryTimer);recoveryTimer=0;
      waitTimer = loadingTimer = 0;
    };
    const finish = result => {
      if (finished) return;
      finished = true;
      d.active = false;
      d.panel.hidden = true;
      clearWait(); cancelAnimationFrame(raf);
      if (vfc && v.cancelVideoFrameCallback) v.cancelVideoFrameCallback(vfc);
      on.forEach(([el, ev, fn]) => el.removeEventListener(ev, fn));
      v.pause();
      resolve(result);
    };

    const showPanel = (message, retry = false) => {
      d.status.textContent = message;
      d.retry.hidden = !retry;
      if(d.skip)d.skip.hidden = !retry || !triedByTap;
      d.panel.hidden = false;
      d.root.classList.add("on");
    };
    const recover = (stage, error) => {
      if (finished || waitingForTap) return;
      waitingForTap = true;
      attempt++;
      clearWait();
      frontRowReport(stage, error);
      v.pause();
      showPanel("動画を再生できませんでした", true);
      if(!DEV_UI){if(triedByTap){showPanel("映像なしで発表を続けます");recoveryTimer=setTimeout(()=>finish("failed"),1800);}else recoveryTimer=setTimeout(()=>finish("failed"),15000);}
    };
    const waitForPlayback = () => {
      if (finished || waitingForTap || waitTimer) return;
      loadingTimer = setTimeout(() => showPanel("動画を読み込み中…"), 650);
      waitTimer = setTimeout(() => recover("再生待ち", `${FRONT_ROW.waitTimeout / 1000}秒でタイムアウト`), FRONT_ROW.waitTimeout);
    };
    const start = (byTap = false) => {
      clearWait();
      waitingForTap = false;
      triedByTap ||= byTap;
      const current = ++attempt;
      d.panel.hidden = true;
      waitForPlayback();
      try {
        if (byTap && v.error) frontRowUseNetwork();
        if (byTap && (v.error || (v.readyState < 2 && v.currentTime === 0))) v.load();
        v.muted = false;
        // 再試行はタップのハンドラー内で直接呼ぶ。ブラウザの音付き再生許可を使うため。
        v.play().catch(error => {
          if (current === attempt) recover("再生要求が拒否", error);
        });
      } catch (error) {
        recover("再生要求が失敗", error);
      }
    };

    d.active = true;
    d.name.textContent = student.name;
    d.name.style.setProperty("--fr-name-fade", `${FRONT_ROW.nameFade}s`);
    d.name.classList.remove("on");
    d.root.classList.remove("on", "out");
    d.root.hidden = false;
    V.renderHold = true;   // 裏の3Dを止めて動画を滑らかに
    frontRowLayoutName();

    const syncPlayback = t => {
      if (v.seeking || waitingForTap) return;
      frontRowSyncName(t);
      FRONT_ROW.cues.forEach(({ t: at, sfx: sound, vol, rate }, i) => {
        if (at > t || at <= previousTime || playedCues.has(i)) return;
        playedCues.add(i);
        sfx(sound, { vol, rate });
      });
      previousTime = t;
    };

    // 表示されたコマの再生時刻を使う。未対応のブラウザでは currentTime で同期する。
    if (v.requestVideoFrameCallback) {
      const onFrame = (now, meta) => {
        if (!v.paused) syncPlayback(meta.mediaTime);
        vfc = v.requestVideoFrameCallback(onFrame);
      };
      vfc = v.requestVideoFrameCallback(onFrame);
    } else {
      const tick = () => {
        if (!v.paused) syncPlayback(v.currentTime);
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    }
    listen(v, "seeked", () => {
      // 先へ飛ばした区間の音はまとめて鳴らさず、再生済みの音も保持する。
      previousTime = v.currentTime === 0 ? -Infinity : v.currentTime;
      frontRowSyncName(v.currentTime);
    });

    listen(d.retry, "click", () => start(true));
    if(d.skip)listen(d.skip, "click", () => {
      frontRowReport("再試行後にスキップを選択", null, false);
      finish("failed");
    });
    listen(v, "error", () => recover("動画の読み込み・デコードエラー", v.error));
    listen(v, "waiting", waitForPlayback);
    listen(v, "pause", () => {
      if (v.paused && !v.ended) recover("再生が一時停止しました");
    });
    listen(v, "playing", () => {
      if (waitingForTap || v.paused) return;
      clearWait();
      d.panel.hidden = true;
      d.root.classList.add("on");
    });
    listen(v, "loadedmetadata", frontRowLayoutName);
    listen(window, "resize", frontRowLayoutName);
    listen(v, "ended", () => {
      syncPlayback(Number.isFinite(v.duration) ? v.duration : FRONT_ROW.duration);
      finish("done");
    });

    try {
      if (v.readyState > 0) v.currentTime = 0;
    } catch (error) { frontRowReport("再生位置を戻せませんでした", error); }
    frontRowSyncName(0);
    start();
  });
}

async function frontRowReveal(student) {
  const d = frontRowDom();
  // Hold the actual last video frame and overlay the live lottery result.
  for (let n = 3; n >= 1; n--) {
    d.name.classList.remove("on");
    d.name.textContent = String(n);
    frontRowLayoutName();
    void d.name.offsetWidth;
    d.name.classList.add("on");
    sfx("heart", { vol: .65, rate: 1.1 });
    await sleep(1000);
  }
  d.name.classList.remove("on");
  d.name.textContent = student.name;
  frontRowLayoutName();
  void d.name.offsetWidth;
  d.name.classList.add("on");
  sfx("chime", { vol: .9 });
  sfx("magic", { vol: .7 });
}

function frontRowClose(ms = 0) {
  const d = frontRowDom();
  d.root.classList.add("out");
  return sleep(ms).then(() => {
    d.root.hidden = true;
    d.root.classList.remove("on", "out");
    d.name.classList.remove("on");
    d.name.textContent = "";
    d.status.textContent = "";
    d.panel.hidden = true;
    d.retry.hidden = true;if(d.skip)d.skip.hidden=true;
    try {
      if (d.video.readyState > 0) d.video.currentTime = 0;
    } catch (error) { frontRowReport("再生位置を戻せませんでした", error); }
  });
}

// 同じ組の候補者を並べて見せる。
async function showRemaining(items, beatSync = false) {
  const n = items.length;
  const k = Math.min(V.heroK * .5, V.visW * .29 / FACE_W);
  const gap = FACE_W * k * 1.1;
  const cards = items.map((it, i) => {
    const g = pairCard(it.s, "", k);
    g.position.set((i - (n - 1) / 2) * gap, 0, 0);
    g.scale.setScalar(.01);
    return g;
  });
  veil(true, 400);
  letterbox(true);
  for (let i = 0; i < n; i++) {
    if (beatSync) await directorWaitBeat();
    sfx("pop"); revealBurst(cards[i], items[i].s);
    tween(450, t => cards[i].scale.setScalar(Math.max(.01, k * t)), ease.back);
    await sleep(beatSync ? 200 : 320);
  }
  show2SetPhase("reveal","FINAL CANDIDATES",items.map(x=>x.s.name));
  await caption(n > 1 ? `この${n}人のうち、最前列の中央は……` : "最前列の中央は……", 2600);
  sfx("whoosh", { rate: .7 });
  await tween(500, t => cards.forEach((g, i) => { g.position.y = t * V.visH; g.rotation.z = t * (i - 1) * .6; }), ease.in);
  cards.forEach(dropCard);
}

// 動画の対象者を見せ、最前列中央を動画で発表してから同じ組の残りを発表する。
async function announceFrontRow(key, others = [], { finalRound = true, beatSync = false } = {}) {
  const s = seats[key];
  const group = [{ s, key }, ...others];
  const preview = shuffleArray(group);
  const creatorIndex = group.findIndex(item => item.s.no === CREATOR_STUDENT_NO);
  if (creatorIndex >= 0) {
    const creator = group[creatorIndex];
    preview.splice(preview.indexOf(creator), 1);
    preview.splice(creatorIndex, 0, creator);
  }
  await showRemaining(preview, beatSync);
  const at = await frontRowIntro(key, beatSync);
  let result = "failed";
  stopMcReaction(); // the film owns the voice channel
  bgmDuck(true);
  try {
    result = await playFrontRow(s);
    if (result === "done") await frontRowReveal(s);
  } catch (error) { frontRowReport("動画の準備に失敗", error); }
  finally { bgmDuck(false); }
  if (result === "done") {
    await sleep(FRONT_ROW.endHold);   // 名前の出た終了画面を少し見せる
    await frontRowClose(1200);        // ゆっくり暗転
    await frontRowOutro(key, at);
  } else {
    // 再試行後にスキップを選んだ場合は、既存の結果表示へ
    await frontRowClose(0);
    V.renderHold = false;
    focusAnnouncement();
    V.uniforms.uDim.value = 1;
    await irisTo(0, 1.05, 500, toScreen(plateLocal(key)) || at, ease.out);
    letterbox(false);
    spotFocus(null, 500);
    await dolly(0, null, 500);
  }
  await announcePair([{ s, key }], { intro: "pop", travel: "dive", frontRowImpact: true, frontRowFinalRound: finalRound });
  crowdAudioMode('normal'); // special atmosphere ends after the central seat lands
  // 残りの2人は短い演出で一気に
  if (others.length) {
    await announcePair(others, { intro: "pop", travel: "arc", hold: 600 });
  }
  return result;
}
