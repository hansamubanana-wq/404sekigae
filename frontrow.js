"use strict";
// 最前列中央の発表: 前振り → 金庫動画 → 締め → 名前カードの着地
// 語りの区切りと再生時刻に合わせ、紙面に1文字ずつインクを浮かべる。
const FRONT_ROW_NARRATION = [
  { text: "どんな金庫でも", times: [.34, .52, .74, 1.22, 1.54, 1.82, 2.12] },
  { text: "開けてしまう男が、", times: [2.82, 3.00, 3.17, 3.34, 3.51, 3.70, 4.05, 4.32, 4.50] },
  { text: "いるという。", times: [4.94, 5.06, 5.19, 5.33, 5.47, 5.58] },
];
const FRONT_ROW = {
  key: `0-${(cols - 1) / 2}`,  // 最前列 (教卓側の1列目) の中央の席
  src: "media/vault/vault-reveal-v3.mp4?v=6",
  still: "media/vault-last.webp",
  duration: 36.6,
  nameX: .505,
  nameY: .285,
  nameMaxWidth: .72,
  nameSize: .15,
  nameFade: .45,
  subtitles: [
    [.3, 6.25, "語り", FRONT_ROW_NARRATION.map(line => line.text).join(""), true],
    [7, 12.4, "女性", "力を貸して。最前列中央の名前が、金庫の中にあるの。"],
    [13, 15.2, "名人", "任せろ。"],
    [19, 21, "女性", "来てくれたのね。"],
    [21.6, 23.6, "名人", "仕事は断らない。"],
    [33.2, 34.6, "女性", "わぁ…"],
  ].map(([at, end, speaker, text, center]) => ({ at, end, speaker, text, center })),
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
    <div class="fr-frame">
      <div class="fr-picture">
        <video class="fr-video" playsinline webkit-playsinline preload="none" disablepictureinpicture disableremoteplayback></video>
        <img class="fr-still fr-video" alt="" hidden>
        <div class="fr-stage"></div>
      </div>
      <div class="fr-stage fr-render-layer"></div>
      <div class="fr-shock" aria-hidden="true"></div>
    </div>
    <div class="fr-overlay">
      <div class="fr-narration" lang="ja" hidden>
        <div class="fr-narration-page">
          <img class="fr-narration-paper" src="media/vault/narration-paper.webp" alt="" draggable="false">
          <div class="fr-narration-copy" role="img" aria-label="${FRONT_ROW.subtitles[0].text}"></div>
        </div>
      </div>
    </div>
    <div class="fr-screen"><div class="fr-name" aria-live="polite"></div></div>
    <div class="fr-panel" hidden>
      <p class="fr-status" role="status"></p>
      <button type="button" class="fr-retry" hidden>タップで再生</button>
      ${DEV_UI ? '<button type="button" class="fr-skip" hidden>動画をスキップ</button>' : ""}
    </div>`;
  const iris = document.createElement("div");
  iris.className = "fr-iris";
  iris.hidden = true;
  const overlay = root.querySelector(".fr-overlay");
  const narrationCopy = overlay.querySelector(".fr-narration-copy");
  const narrationLetters = [];
  for (const { text, times } of FRONT_ROW_NARRATION) {
    const line = document.createElement("div");
    line.className = "fr-narration-line";
    Array.from(text).forEach((character, index) => {
      const letter = document.createElement("span");
      letter.textContent = character;
      line.append(letter);
      narrationLetters.push({ letter, at: times[index] });
    });
    narrationCopy.append(line);
  }
  document.fonts?.load('600 32px "Vault Mincho"', FRONT_ROW.subtitles[0].text).catch(() => {});
  const box = document.querySelector("#mcIntro .mc-subtitles").cloneNode(true);
  box.hidden = true;
  overlay.append(box);
  const caption = mcCaptionParts(box);
  document.body.append(root, iris);
  FR = {
    root, iris, video: root.querySelector(".fr-video"), name: root.querySelector(".fr-name"),
    still: root.querySelector(".fr-still"), overlay,
    frame: root.querySelector(".fr-frame"), stage: root.querySelector(".fr-stage"),
    renderLayer: root.querySelector(".fr-render-layer"),
    caption, subtitle: caption.currentText, narration: overlay.querySelector(".fr-narration"), narrationLetters,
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
  const { video: v, still } = frontRowDom();
  if (!still.hasAttribute("src")) still.src = FRONT_ROW.still;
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
  const { root, video } = FR;
  const box = root.getBoundingClientRect();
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

function frontRowSubtitle(cue, time = 0, prior) {
  const { caption, narration, narrationLetters } = FR;
  const centered = cue?.center && time >= cue.at && time < cue.end;
  narration.hidden = !centered;
  if (centered) {
    const arrival = smoothGroove((time - cue.at) / .48);
    const departure = smoothGroove((cue.end - time) / .47);
    narration.style.opacity = arrival * departure;
    narration.style.setProperty("--fr-page-scale", .98 + .04 * smoothGroove((time - cue.at) / (cue.end - cue.at)));
    narration.style.setProperty("--fr-page-light", .52 + .48 * departure);
    for (const { letter, at } of narrationLetters) {
      const ink = smoothGroove((time - at) / .25);
      letter.style.setProperty("--fr-ink", ink);
    }
  }
  mcShowCaption(time, cue?.text && !cue.center ? cue : null, prior, caption);
}

// iPadで金庫動画と字幕だけを確認する入口。通常の席替えを始めなくても試写できる。
function previewFrontRowVideo() {
  const start = document.createElement("div");
  start.className = "fr-preview-start";
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = "金庫動画を再生";
  start.append(button);
  document.body.append(start);
  frontRowPreload();
  button.addEventListener("click", async () => {
    button.disabled = true;
    try {
      await playFrontRow({ name: "" });
      await frontRowClose(0);
    } finally {
      button.disabled = false;
      button.textContent = "もう一度再生";
    }
  });
}

function frontRowShock(amount = 0, zoom = 1, lines = false, origin = null) {
  const { frame } = FR;
  const zoomed = zoom > 1.0005;
  frame.classList.toggle("is-zoomed", zoomed);
  frame.classList.toggle("is-shocked", amount > 0);
  if (zoomed) frame.style.setProperty("--fr-zoom", zoom);
  if (zoomed && origin) {
    const { left, top, width, height } = frontRowRect();
    frame.style.setProperty("--fr-zoom-origin", `${left + width * origin.x}px ${top + height * origin.y}px`);
  } else if (frame.style.getPropertyValue("--fr-zoom-origin")) {
    frame.style.removeProperty("--fr-zoom-origin");
  }
  if (!amount) return;
  frame.style.setProperty("--fr-shock", amount);
  frame.style.setProperty("--fr-lines", Number(lines));
  frame.style.setProperty("--fr-shock-brightness", 1 - .24 * amount);
}

function frontRowLayout() {
  const { left, top, width, height } = frontRowRect();
  const box = {
    left: `${left}px`, top: `${top}px`, width: `${width}px`, height: `${height}px`,
  };
  FR.overlay.style.setProperty("--fr-caption-size", `${height * .0936}px`);
  FR.caption.viewport = null;
  Object.assign(FR.stage.style, box);
  Object.assign(FR.renderLayer.style, box);
  const { frame, root } = FR;
  frame.style.setProperty("--fr-shock-origin", `${left + width * .503}px ${top + height * .39}px`);
  frame.style.setProperty("--fr-clip", `${top}px ${Math.max(0, root.clientWidth - left - width)}px ${Math.max(0, root.clientHeight - top - height)}px ${left}px`);
  FR.party?.resize(width, height);
  frontRowLayoutName();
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
  const cap = caption("最前列の中央は……", 2700, "caption-front-row");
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
      frontRowSubtitle();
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
    frontRowLayout();

    const syncPlayback = t => {
      if (v.seeking || waitingForTap) return;
      const index = FRONT_ROW.subtitles.findIndex(cue => t >= cue.at && t < cue.end);
      frontRowSubtitle(FRONT_ROW.subtitles[index], t, FRONT_ROW.subtitles[index - 1]);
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
    listen(v, "seeked", () => syncPlayback(v.currentTime));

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
    listen(v, "loadedmetadata", frontRowLayout);
    listen(v, "ended", () => {
      // 最終フレームの複製を重ね、終了時に映像面を消す端末でも同じ絵を維持する。
      if (d.still.complete && d.still.naturalWidth) d.still.hidden = false;
      d.party?.begin();
      frontRowSubtitle();
      finish("done");
    });

    try {
      if (v.readyState > 0) v.currentTime = 0;
    } catch (error) { frontRowReport("再生位置を戻せませんでした", error); }
    frontRowSubtitle();
    start();
  });
}

function frontRowReveal(student, onCard = false) {
  const d = frontRowDom();
  d.name.classList.remove("on");
  d.name.classList.toggle("on-card", onCard);
  d.name.textContent = student.name;
  if (!onCard) frontRowLayoutName();
  void d.name.offsetWidth;
  d.name.classList.add("on");
  if (!onCard) {
    sfx("chime", { vol: .9 });
    sfx("magic", { vol: .7 });
  }
}

function frontRowClose(ms = 0) {
  const d = frontRowDom();
  d.root.style.setProperty("--fr-out", `${ms}ms`);
  d.root.classList.add("out");
  return sleep(ms).then(() => {
    d.root.hidden = true;
    d.party?.dispose();
    d.party = null;
    d.still.hidden = true;
    frontRowShock();
    frontRowSubtitle();
    d.caption.cue = null;
    d.caption.previousText.textContent = d.caption.currentText.textContent = "";
    d.root.classList.remove("on", "out");
    d.name.classList.remove("on", "on-card");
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
  await caption(n > 1 ? `この${n}人のうち、最前列の中央は……` : "最前列の中央は……", 2600, "caption-front-row");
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
  const d = frontRowDom();
  try { d.party = prepareVaultParty(d.stage, s); }
  catch (error) { frontRowReport("司会者パーティーを準備できませんでした", error); }
  const at = await frontRowIntro(key, beatSync);
  let result = "failed";
  const landing = { intro: "pop", travel: "dive", frontRowImpact: true, frontRowFinalRound: finalRound };
  let handoff;
  stopMcReaction(); // the film owns the voice channel
  bgmDuck(true);
  const resize = new ResizeObserver(frontRowLayout);
  resize.observe(d.video);
  try {
    result = await playFrontRow(s);
    if (result === "done") {
      let onCard = false;
      try {
        if (d.party) {
          await d.party.play(() => frontRowReveal(s, true));
          V.camOffset.set(0, 0, 0);
          handoff = d.party.take();
          onCard = true;
        }
      }
      catch (error) {
        frontRowReport("司会者パーティーをスキップ", error);
        d.party?.dispose();
        d.party = null;
        frontRowShock();
      }
      frontRowSubtitle();
      if (!onCard) frontRowReveal(s);
    }
  } catch (error) { frontRowReport("動画の準備に失敗", error); }
  finally { bgmDuck(false); }
  if (handoff) {
    V.renderHold = false;
    V.uniforms.uDim.value = 1;
    d.iris.hidden = true;
    letterbox(false);
    spotFocus(null, 650);
    await Promise.all([
      frontRowClose(0),
      announcePair([{ s, key }], { ...landing, vaultHandoff: handoff }),
    ]);
  } else if (result === "done") {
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
  resize.disconnect();
  if (!handoff) await announcePair([{ s, key }], landing);
  crowdAudioMode('normal'); // special atmosphere ends after the central seat lands
  // 残りの2人は短い演出で一気に
  if (others.length) {
    await announcePair(others, { intro: "pop", travel: "arc", hold: 600 });
  }
  return result;
}
