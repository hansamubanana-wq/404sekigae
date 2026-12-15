"use strict";

// Node.js 22+, Chrome, ffmpeg and ffprobe. Run: node tools/record-vault.cjs
// Set CHROME_PATH to use a specific Chrome installation.
const { spawn } = require("node:child_process");
const fs = require("node:fs");
const fsp = require("node:fs/promises");
const http = require("node:http");
const os = require("node:os");
const path = require("node:path");
const { pipeline } = require("node:stream/promises");
const vm = require("node:vm");

const root = path.resolve(__dirname, "..");
const output = path.join(root, "media", "vault", "preview", "vault-sequence.mp4");
const width = 1280;
const height = 720;
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

async function until(check, ms, description) {
  const end = Date.now() + ms;
  do {
    const result = await check();
    if (result) return result;
    await delay(250);
  } while (Date.now() < end);
  throw new Error(`Timed out waiting for ${description}`);
}

function chromePath() {
  const candidates = process.platform === "win32" ? [
    ...[process.env.PROGRAMFILES, process.env["PROGRAMFILES(X86)"], process.env.LOCALAPPDATA]
      .filter(Boolean).map(dir => path.join(dir, "Google", "Chrome", "Application", "chrome.exe")),
  ] : ["/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/usr/bin/google-chrome", "/usr/bin/chromium"];
  const executable = process.env.CHROME_PATH || candidates.find(candidate => fs.existsSync(candidate));
  if (!executable) throw new Error("Chrome was not found. Set CHROME_PATH.");
  return executable;
}

function fixtureRoster() {
  const source = fs.readFileSync(path.join(root, "students.js"), "utf8");
  const { studentsOriginal, empty, rows, cols } = vm.runInNewContext(
    source + "\n({studentsOriginal,empty:[...emptyPositions],rows,cols})");
  const keys = [];
  for (let col = 0; col < cols; col++) {
    for (let row = 0; row < rows; row++) {
      const key = `${row}-${col}`;
      if (!empty.includes(key)) keys.push(key);
    }
  }
  const center = (cols - 1) / 2;
  const names = new Map([
    [`0-${center}`, ["テスト 太郎", "てすと たろう"]],
    [`0-${center - 1}`, ["デモ 花子", "でも はなこ"]],
    [`0-${center + 1}`, ["サンプル 次郎", "さんぷる じろう"]],
  ]);
  const roster = [...studentsOriginal].sort((a, b) => a.no - b.no).map(({ no, gender }, i) => {
    const [name, kana] = names.get(keys[i]) ?? [`架空 ${String(i + 1).padStart(2, "0")}`, ""];
    return { no, gender, name, kana };
  });
  return `const studentsOriginal = ${JSON.stringify(roster)};
const emptyPositions = new Set(${JSON.stringify(empty)});
const rows = ${rows}, cols = ${cols};\n`;
}

function serve(roster, recording) {
  const types = {
    ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript; charset=utf-8",
    ".json": "application/json", ".webmanifest": "application/manifest+json", ".woff2": "font/woff2",
    ".png": "image/png", ".svg": "image/svg+xml", ".webp": "image/webp", ".ico": "image/x-icon",
    ".mp4": "video/mp4", ".m4a": "audio/mp4", ".wav": "audio/wav", ".mp3": "audio/mpeg",
  };
  return http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, "http://localhost");
      if (req.method === "POST" && url.pathname === "/__vault_recording") {
        await pipeline(req, fs.createWriteStream(recording, { flags: "wx" }));
        res.writeHead(201).end();
        return;
      }
      if (req.method !== "GET" && req.method !== "HEAD") {
        res.writeHead(405).end();
        return;
      }
      const pathname = decodeURIComponent(url.pathname);
      if (pathname === "/students.js") {
        res.writeHead(200, { "Content-Type": types[".js"], "Cache-Control": "no-store" }).end(roster);
        return;
      }
      const file = path.resolve(root, "." + (pathname === "/" ? "/index.html" : pathname));
      if (path.relative(root, file).startsWith("..") || !file.startsWith(root + path.sep)) {
        res.writeHead(403).end();
        return;
      }
      const stat = await fsp.stat(file);
      if (!stat.isFile()) {
        res.writeHead(404).end();
        return;
      }
      const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || "");
      const start = range ? Number(range[1]) : 0;
      const end = range?.[2] ? Math.min(Number(range[2]), stat.size - 1) : stat.size - 1;
      const headers = { "Content-Type": types[path.extname(file)] || "application/octet-stream", "Accept-Ranges": "bytes" };
      if (range && (start > end || start >= stat.size)) {
        res.writeHead(416, { ...headers, "Content-Range": `bytes */${stat.size}` }).end();
        return;
      }
      if (range) headers["Content-Range"] = `bytes ${start}-${end}/${stat.size}`;
      res.writeHead(range ? 206 : 200, { ...headers, "Content-Length": stat.size ? end - start + 1 : 0 });
      if (req.method === "HEAD" || !stat.size) res.end();
      else await pipeline(fs.createReadStream(file, { start, end }), res);
    } catch (error) {
      if (!res.headersSent) res.writeHead(error.code === "ENOENT" ? 404 : 500).end();
    }
  });
}

async function devtools(url) {
  const socket = new WebSocket(url);
  await new Promise((resolve, reject) => {
    socket.addEventListener("open", resolve, { once: true });
    socket.addEventListener("error", reject, { once: true });
  });
  let next = 0;
  const pending = new Map();
  socket.addEventListener("message", ({ data }) => {
    const { id, error, result } = JSON.parse(data);
    if (!pending.has(id)) return;
    const { resolve, reject, timer } = pending.get(id);
    pending.delete(id);
    clearTimeout(timer);
    if (error) reject(new Error(error.message));
    else resolve(result);
  });
  socket.addEventListener("close", () => {
    for (const { reject, timer } of pending.values()) {
      clearTimeout(timer);
      reject(new Error("Chrome closed the debugging connection"));
    }
    pending.clear();
  });
  function call(method, params = {}, timeout = 15000) {
    if (socket.readyState !== WebSocket.OPEN) return Promise.reject(new Error("Chrome debugging connection is closed"));
    return new Promise((resolve, reject) => {
      const id = ++next;
      const timer = setTimeout(() => { pending.delete(id); reject(new Error(`${method} timed out`)); }, timeout);
      pending.set(id, { timer, resolve, reject });
      socket.send(JSON.stringify({ id, method, params }));
    });
  }
  return {
    call,
    close: () => socket.close(),
    async evaluate(expression, options = {}) {
      const value = await call("Runtime.evaluate", {
        expression, awaitPromise: true, returnByValue: true, userGesture: true, ...options,
      }, options.awaitPromise === false ? 15000 : 150000);
      if (value.exceptionDetails) throw new Error(value.exceptionDetails.exception?.description || value.exceptionDetails.text);
      return value.result.value;
    },
  };
}

// This function runs in the dedicated capture tab. The app executes its regular
// announcement. The recording ends after the central card has landed.
async function captureSequence(width, height) {
  const key = FRONT_ROW.key;
  const [row, col] = key.split("-").map(Number);
  const others = [col - 1, col + 1].map(c => {
    const key = `${row}-${c}`;
    return { key, s: seats[key] };
  });
  if (seats[key].name !== "テスト 太郎" || others.some(item => !item.s)) throw new Error("Capture fixture is missing");

  const unlock = soundUnlock();
  frontRowPrime([key]);
  const stream = await navigator.mediaDevices.getDisplayMedia({
    video: { width: { ideal: width }, height: { ideal: height }, aspectRatio: { ideal: width / height }, frameRate: { ideal: 30, max: 30 } },
    audio: { suppressLocalAudioPlayback: false }, preferCurrentTab: true, selfBrowserSurface: "include", systemAudio: "exclude",
  });
  const [videoTrack] = stream.getVideoTracks();
  if (videoTrack?.getSettings().displaySurface !== "browser" || !stream.getAudioTracks().length) {
    stream.getTracks().forEach(track => track.stop());
    throw new Error("Chrome did not capture the tab with its audio");
  }
  const type = ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus"].find(MediaRecorder.isTypeSupported);
  const recorder = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 9_000_000, audioBitsPerSecond: 160_000 });
  const chunks = [];
  const started = new Promise(resolve => recorder.addEventListener("start", resolve, { once: true }));
  const stopped = new Promise((resolve, reject) => {
    recorder.addEventListener("stop", resolve, { once: true });
    recorder.addEventListener("error", event => reject(event.error), { once: true });
  });
  recorder.addEventListener("dataavailable", event => { if (event.data.size) chunks.push(event.data); });
  let zero;
  const marks = {};
  const audioSources = {};
  const mark = name => { marks[name] ??= (performance.now() - zero) / 1000; };
  const d = frontRowDom();
  const watchVideo = () => { if (d.active) mark("video"); };
  d.video.addEventListener("playing", watchVideo);
  const watchName = new MutationObserver(() => {
    if (!d.name.classList.contains("on")) return;
    if (/^[123]$/.test(d.name.textContent)) mark("unexpectedCountdown");
    if (d.name.textContent === seats[key].name && d.name.classList.contains("on-card")) mark("name");
  });
  watchName.observe(d.name, { attributes: true, childList: true, attributeFilter: ["class"] });
  const watchSubtitle = new MutationObserver(() => {
    if (d.subtitle.textContent === "この金庫は、オレのダンスフロアだ！") mark("mc1");
    if (d.subtitle.textContent === "あっ、ご、ごめん！") mark("mc8");
    if (d.subtitle.textContent === "…彼だ！") mark("him");
  });
  watchSubtitle.observe(d.subtitle, { childList: true });
  const playParty = playVaultParty;
  playVaultParty = function (scene, ctx, buffers, music, onName) {
    mark("party");
    audioSources.mc7 = Boolean(buffers[VAULT_PARTY.findIndex(cue => cue.voice === "mc7")]);
    audioSources.mc8 = Boolean(buffers[VAULT_PARTY.findIndex(cue => cue.voice === "mc8")]);
    audioSources.partyBgm = Boolean(music.party);
    audioSources.caughtBgm = Boolean(music.caught);
    const draw = scene.draw;
    const beats = new Set(["peek", "step", "disco", "notice", "puzzled", "eyesOpen", "excuse", "apology", "awkward", "listen", "perk", "hero", "roll", "suspense", "card", "present"]);
    scene.draw = function (cue, ...args) {
      if (beats.has(cue.pose)) mark(cue.pose);
      const result = draw(cue, ...args);
      if (cue.pose === "present" && args[0] >= cue.length - .045 && Number(d.frame.style.getPropertyValue("--fr-zoom")) > 15) {
        mark("cardFill");
      }
      if (!cue.text && !d.caption.box.hidden) mark("unexpectedBlankSubtitle");
      const shocked = d.frame.classList.contains("is-shocked");
      if (cue.pose === "peek" && args[0] >= .30) mark("face");
      if (cue.pose === "escape" && args[0] >= cue.length * .18) mark("jump");
      if (cue.pose === "mount" && args[0] >= cue.length * .18) mark("mount");
      if (cue.pose === "roll" && args[0] >= VAULT_PICKUP_AT) mark("pickup");
      if (cue.pose === "roll" && args[0] >= VAULT_CLIMB_AT) mark("climb");
      if (cue.pose === "roll" && args[0] >= VAULT_CLIMB_END) mark("backOnPedestal");
      if (cue.pose === "speakerRestart" && args[0] >= VAULT_SPEAKER_RESTART_AT) mark("speakerRestart");
      if (cue.pose === "apology" && args[0] + VAULT_APOLOGY_AT >= VAULT_SPEAKER_STOP_AT) mark("speakerStop");
      if (cue.pose === "shock" && shocked) mark("shock");
      if (cue.pose === "startled" && shocked) {
        mark("mc2");
        if (args[0] >= cue.length) mark("freeze");
      }
      if (cue.pose === "excuse" && !shocked) mark("color");
      return result;
    };
    return playParty(scene, ctx, buffers, music, onName).finally(() => { scene.draw = draw; });
  };
  const openVault = V.deskVault.open;
  V.deskVault.open = function (...args) {
    mark("door");
    return openVault.apply(this, args);
  };
  const announce = announcePair;
  announcePair = async function (...args) {
    if (!args[1]?.frontRowImpact) return;
    if (args[1].vaultHandoff?.card.parent === V.stage) mark("handoff");
    await announce(...args);
    mark("plate");
  };
  const gl = V.renderer.getContext();
  const debug = gl.getExtension("WEBGL_debug_renderer_info");
  const gpu = debug && gl.getParameter(debug.UNMASKED_RENDERER_WEBGL);

  try {
    window.__vaultCaptureReady = true;
    const resizeDeadline = performance.now() + 20000;
    while (!window.__vaultCaptureViewport && performance.now() < resizeDeadline) {
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    if (innerWidth !== width || innerHeight !== height) throw new Error(`Unexpected Chrome viewport: ${innerWidth}×${innerHeight}`);
    const trackSettings = videoTrack.getSettings();
    await unlock;
    if (SND.ctx.state !== "running") throw new Error("The app's audio context did not unlock");
    if (!gpu || /SwiftShader|llvmpipe|WARP/i.test(gpu)) throw new Error(`Hardware WebGL unavailable: ${gpu}`);
    hidden = new Set([key, ...others.map(item => item.key)]);
    setBusy(true);
    show2Start(hidden.size);
    syncAllSeats();
    await bgm("tension");
    const p = seatW(key);
    await camGo(camPoseLook(p.clone().add(v3(1.3, 1.55, 2.9)), p.clone().add(v3(0, -.04, 0))), 650);
    const model = V.scene.getObjectByName("Front-row desk vault");
    if (!model?.visible) throw new Error("The desk vault is not visible");
    recorder.start(1000);
    await started;
    zero = performance.now();
    mark("desk");
    await sleep(1600);
    await camHome(700);
    const result = await announceFrontRow(key, others, { finalRound: true });
    const required = ["desk", "video", "party", "peek", "face", "jump", "mc1", "mount", "notice", "puzzled", "eyesOpen", "shock", "mc2", "freeze",
      "excuse", "color", "speakerRestart", "speakerStop", "apology", "mc8", "awkward", "listen", "perk", "hero",
      "roll", "pickup", "climb", "backOnPedestal", "suspense", "card", "present", "cardFill", "him", "name", "handoff", "door", "plate"];
    const reactionTiming = Math.abs(marks.eyesOpen - marks.puzzled - .60) < .08 &&
      Math.abs(marks.shock - marks.eyesOpen - .30) < .08 && marks.shock < marks.mc2;
    const speakerTiming = marks.speakerRestart < marks.mc8 && marks.mc8 < marks.speakerStop && marks.speakerStop < marks.awkward;
    const holdTime = marks.handoff - marks.card - VAULT_CARD_RAISE_TIME;
    const flightTime = marks.door - marks.handoff;
    const cardTiming = Math.abs(holdTime - VAULT_CARD_HOLD_TIME) < .10 && Math.abs(flightTime - VAULT_ARENA_FLIGHT_MS / 1000) < .12;
    if (result !== "done" || required.some(key => !Object.hasOwn(marks, key)) || !reactionTiming || !speakerTiming || !cardTiming ||
        Object.hasOwn(marks, "unexpectedCountdown") || Object.hasOwn(marks, "unexpectedBlankSubtitle") ||
        model.visible || !V.seat[key].pivot.visible) {
      throw new Error(`Incomplete sequence: ${JSON.stringify({ result, marks })}`);
    }
    await sleep(1050);
    recorder.stop();
    await stopped;
    const response = await fetch("/__vault_recording", { method: "POST", body: new Blob(chunks, { type }) });
    if (!response.ok) throw new Error(`Cannot save tab capture: HTTP ${response.status}`);
    return { marks, gpu, trackSettings, audioSources };
  } finally {
    if (recorder.state !== "inactive") recorder.stop();
    stream.getTracks().forEach(track => track.stop());
    watchName.disconnect();
    watchSubtitle.disconnect();
    d.video.removeEventListener("playing", watchVideo);
    playVaultParty = playParty;
    announcePair = announce;
    V.deskVault.open = openVault;
  }
}

function run(command, args) {
  return new Promise((resolve, reject) => {
    const process = spawn(command, args, { windowsHide: true });
    const stdout = [], stderr = [];
    process.stdout.on("data", data => stdout.push(data));
    process.stderr.on("data", data => stderr.push(data));
    process.on("error", reject);
    process.on("close", code => {
      const out = Buffer.concat(stdout).toString();
      const err = Buffer.concat(stderr).toString();
      if (code === 0) resolve({ out, err });
      else reject(new Error(`${command} exited with ${code}\n${err}`));
    });
  });
}

async function verify(file, capture) {
  const { out } = await run("ffprobe", ["-v", "error", "-show_streams", "-show_format", "-of", "json", file]);
  const metadata = JSON.parse(out);
  const video = metadata.streams.find(stream => stream.codec_type === "video");
  const audio = metadata.streams.find(stream => stream.codec_type === "audio");
  if (video?.codec_name !== "h264" || audio?.codec_name !== "aac" || video.width !== width || video.height !== height) {
    throw new Error("FFprobe did not find the expected H.264 video and AAC audio");
  }
  const duration = Number(metadata.format.duration);
  if (duration < capture.marks.plate || duration > capture.marks.plate + 4) throw new Error("Unexpected recording duration");
  const levels = {};
  const windows = [
    ["film", capture.marks.video, 8], ["party", capture.marks.party, 8],
    ["roll", capture.marks.roll, capture.marks.suspense - capture.marks.roll - .10], ["landing", capture.marks.plate - 3, 3],
    ["beforeWoman", capture.marks.awkward + .32, .38, true], ["beforeMc6", capture.marks.perk - .16, .17, true],
    ["cardHit", capture.marks.card, .48],
    ["speakerRestart", capture.marks.speakerRestart + .10, .59], ["cymbal", capture.marks.card + 1.09, .59],
  ];
  if (capture.audioSources.caughtBgm) {
    windows.push(["caught", capture.marks.shock, 1.15], ["caughtBetweenLines", capture.marks.mc2 + .53, .18]);
  }
  if (capture.audioSources.mc7) windows.push(["mc7", capture.marks.him, .85]);
  if (capture.audioSources.mc8) windows.push(["mc8", capture.marks.speakerStop + .22, .64]);
  for (const [name, at, duration, silent = false] of windows) {
    const { err } = await run("ffmpeg", ["-hide_banner", "-nostats", "-ss", String(Math.max(0, at)),
      "-i", file, "-t", String(duration), "-map", "0:a:0", "-af", "volumedetect", "-f", "null", "-"]);
    const mean = Number(/mean_volume:\s*(-?\d+(?:\.\d+)?) dB/.exec(err)?.[1]);
    const peak = Number(/max_volume:\s*(-?\d+(?:\.\d+)?) dB/.exec(err)?.[1]);
    if (silent ? !(mean < -58 && peak < -48) : !(mean > -55 && peak > -40)) {
      throw new Error(`Unexpected audio in ${name}: mean ${mean} dB, peak ${peak} dB`);
    }
    levels[name] = { mean, peak };
  }
  // A tab capture can timestamp audio later than the corresponding animation frame.
  const scanStart = capture.marks.suspense - .45;
  const { err } = await run("ffmpeg", ["-hide_banner", "-nostats", "-ss", String(scanStart), "-i", file,
    "-t", "2", "-map", "0:a:0", "-af", "silencedetect=noise=-48dB:d=0.80", "-f", "null", "-"]);
  const pause = [...err.matchAll(/silence_start:\s*([\d.]+)[\s\S]*?silence_end:\s*([\d.]+)\s*\|\s*silence_duration:\s*([\d.]+)/g)]
    .find(([, start, end, length]) => Math.abs(Number(start) - .45) < .45 &&
      Math.abs(Number(end) - 1.45) < .45 && Number(length) >= .80);
  if (!pause) throw new Error("No sustained silence between the drumroll and HIM");
  levels.beforeHim = { start: scanStart + Number(pause[1]), duration: Number(pause[3]) };
  return { duration, video: `${video.width}×${video.height} H.264`, audio: `AAC ${audio.sample_rate} Hz / ${audio.channels} ch`, levels };
}

async function main() {
  const tempRoot = path.resolve(os.tmpdir());
  const temp = await fsp.mkdtemp(path.join(tempRoot, "404-vault-capture-"));
  const raw = path.join(temp, "capture.webm");
  const converted = path.join(temp, "capture.mp4");
  const server = serve(fixtureRoster(), raw);
  let browser, tab, chrome, chromeError;
  try {
    await new Promise((resolve, reject) => {
      server.once("error", reject);
      server.listen(0, "127.0.0.1", resolve);
    });
    const profile = path.join(temp, "chrome");
    chrome = spawn(chromePath(), [
      `--user-data-dir=${profile}`, "--remote-debugging-port=0", "--no-first-run", "--no-default-browser-check",
      "--auto-accept-this-tab-capture", "--window-size=1340,860", "--window-position=30,30",
      "--force-device-scale-factor=1", "--disable-background-timer-throttling",
      "--disable-renderer-backgrounding", "--disable-backgrounding-occluded-windows", "about:blank",
    ], { stdio: "ignore" });
    chrome.on("error", error => { chromeError = error; });
    const port = await until(async () => {
      if (chromeError) throw chromeError;
      const content = await fsp.readFile(path.join(profile, "DevToolsActivePort"), "utf8").catch(() => "");
      return Number(content.split("\n")[0]);
    }, 20000, "Chrome debugging port");
    const debugRoot = `http://127.0.0.1:${port}`;
    browser = await devtools((await (await fetch(debugRoot + "/json/version")).json()).webSocketDebuggerUrl);
    const target = (await (await fetch(debugRoot + "/json/list")).json()).find(item => item.type === "page");
    tab = await devtools(target.webSocketDebuggerUrl);
    await tab.call("Page.bringToFront");
    await tab.call("Page.navigate", { url: `http://127.0.0.1:${server.address().port}/` });
    await until(async () => {
      const state = await tab.evaluate("document.body?.className").catch(() => "");
      if (state?.includes("fallback")) throw new Error("App failed to initialize WebGL");
      return state?.split(/\s+/).includes("ready");
    }, 90000, "app assets and WebGL");
    console.log("Recording the current Chrome tab…");
    await tab.evaluate(`(window.__vaultResult = (${captureSequence})(${width}, ${height})
      .then(capture => ({ capture }), error => ({ error: String(error) })), true)`);
    await until(async () => {
      const state = await tab.evaluate("window.__vaultCaptureReady || false");
      return state;
    }, 20000, "tab sharing");
    const { windowId } = await browser.call("Browser.getWindowForTarget", { targetId: target.id });
    await until(async () => {
      const { w, h } = await tab.evaluate("({ w: innerWidth, h: innerHeight })");
      if (w === width && h === height) return true;
      const { bounds } = await browser.call("Browser.getWindowBounds", { windowId });
      await browser.call("Browser.setWindowBounds", { windowId, bounds: {
        width: bounds.width + width - w, height: bounds.height + height - h,
      } });
      return false;
    }, 6000, "1280×720 Chrome viewport");
    await tab.evaluate("window.__vaultCaptureViewport = true");
    const { capture, error } = await tab.evaluate("window.__vaultResult");
    if (error) throw new Error(error);
    console.log(JSON.stringify(capture));
    await browser.call("Browser.close").catch(() => {});
    browser.close();
    browser = null;
    await run("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", "-i", raw,
      "-map", "0:v:0", "-map", "0:a:0", "-vf", `scale=${width}:${height}:flags=lanczos,setsar=1,fps=30`,
      "-c:v", "libx264", "-preset", "fast", "-crf", "18", "-pix_fmt", "yuv420p",
      "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", converted]);
    const report = await verify(converted, capture);
    await fsp.mkdir(path.dirname(output), { recursive: true });
    await fsp.copyFile(converted, output);
    console.log(JSON.stringify({ output, ...report }));
  } finally {
    tab?.close();
    if (browser) {
      await browser.call("Browser.close").catch(() => {});
      browser.close();
    }
    if (chrome && chrome.exitCode === null) chrome.kill();
    server.close();
    if (path.dirname(temp) === tempRoot && path.basename(temp).startsWith("404-vault-capture-")) {
      await fsp.rm(temp, { recursive: true, force: true, maxRetries: 5, retryDelay: 350 }).catch(() => {});
    }
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
