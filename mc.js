"use strict";

const MC_LINES = [
  { at: .19, end: 2.92, text: "皆さん、お待たせしました！" },
  { at: 3.67, end: 10.40, text: "404席替え、ただいまスタート！" },
  { at: 11.07, end: 13.28, text: "さあ、最初の発表は……" },
];
const MC_SHORT_AT = 10.76;
const MC_FANFARE_AT = 8.23;
const MC_RISE_AT = 12.68;
const MC_END = 13.34;
const MC_WALK_END = 4.14;
const MC_ARENA_LEAD = 4.6;
const USE_KENNEY_MC = false;
const MC_STEP_INTERVAL = .65;
const MC_SOLE_AT = .052;
const MC_STEP_COUNT = 6;
const MC_LAST_STEP = MC_STEP_INTERVAL * MC_STEP_COUNT;
const MC_GREETING_AT = 4.95;
const MC_GREETING_CUT = 3.16;  // 1文目と2文目の間の無音
const MC_DIALOGUE_RESUME = 3.49;
const MC_DIALOGUE_CUT = 10.63;
const MC_THANKS_AT = MC_GREETING_AT + 4.03;
const MC_THANKS_CAPTION = "本日はお集まりいただき、ありがとうございます！";
const MC_MUSIC_START_OFFSET = 2.17;  // 「START」の頭から0.85秒待って曲を入れる
const MC_MUSIC_CAPTION = "MUSIC START!!";
const MC_WIDE_AT = BGM_GRID.main.first + 2 * BGM_GRID.main.beat;
const MC_PUSH_IN_AT = BGM_GRID.main.first + 8 * BGM_GRID.main.beat;
const MC_NEXT_LINE_AT = BGM_GRID.main.first + 10 * BGM_GRID.main.beat;
const MC_QUERY = new URLSearchParams(location.search);
const MC_TUNE_BEAT = DEV_UI && MC_QUERY.has("beatOffset");
const MC_BEAT_KEY = "404-mc-beat-offset";

function mcBeatOffset(value) {
  return Math.max(-25, Math.min(25, Math.round(value * 100))) / 100;
}

let mcBeatOffsetSeconds = 0;
try { mcBeatOffsetSeconds = mcBeatOffset(Number(localStorage.getItem(MC_BEAT_KEY)) || 0); } catch {}
const mcOffsetParam = MC_QUERY.get("beatOffset")?.trim();
if (mcOffsetParam && Number.isFinite(Number(mcOffsetParam))) mcBeatOffsetSeconds = mcBeatOffset(Number(mcOffsetParam));

if (MC_TUNE_BEAT) {
  const controls = document.getElementById("mcBeatControls");
  const value = controls.querySelector("output");
  const refresh = () => { value.value = `${mcBeatOffsetSeconds > 0 ? "+" : ""}${mcBeatOffsetSeconds.toFixed(2)} s`; };
  for (const button of controls.querySelectorAll("button")) {
    button.addEventListener("click", () => {
      mcBeatOffsetSeconds = mcBeatOffset(mcBeatOffsetSeconds + Number(button.dataset.delta));
      refresh();
      try { localStorage.setItem(MC_BEAT_KEY, String(mcBeatOffsetSeconds)); } catch {}
      const url = new URL(location.href);
      url.searchParams.set("beatOffset", mcBeatOffsetSeconds.toFixed(2));
      history.replaceState(history.state, "", url);
    });
  }
  refresh();
  controls.hidden = false;
}

const MC_REACTIONS = {
  good: "GOOD!!",
  nice: "NICE ONE!!",
  oh: "OHHH!!",
  wow: "WOW!!",
  yes: "YES!!",
  next: "NEXT UP!!",
  unbelievable: "UNBELIEVABLE!!",
};
 // Reserve milestone vocabulary so casual reactions cannot duplicate the next announcement.
const MC_CASUAL_REACTIONS = ["good", "oh", "yes"];
const MC_REACTION_GAP = 3.0; // silence after the preceding clip, not start-to-start
const MC_REPEAT_GAP = 25.0;
function mcReactionAllowed(show,name,now){
  return !!show && !show.reaction && now >= show.nextVoiceAt &&
    name !== show.last && now >= (show.lastVoiceAt.get(name) ?? -Infinity) + MC_REPEAT_GAP;
}
let mcHost = null;
let mcShow = null;

async function decodeMcVoice(ctx, path, signal, optional = false) {
  if (!ctx) return null;
  try {
    const response = await fetch(path, { signal });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return await ctx.decodeAudioData(await response.arrayBuffer());
  } catch (error) {
    if (!optional && !signal?.aborted) console.warn(`司会者の声を読み込めませんでした (${path})`, error);
    return null;
  }
}

async function loadMcHost() {
  const ctx = SND.ctx;
  const [voice, host, reactions, musicCall, thanks] = await Promise.all([
    decodeMcVoice(ctx, "media/mc/voice.m4a"),
    loadMcActor(),
    Promise.all(Object.keys(MC_REACTIONS).map(async name =>
      [name, await decodeMcVoice(ctx, `media/mc/react/${name}.m4a`)]
    )).then(Object.fromEntries),
    decodeMcVoice(ctx, "media/mc/music-start.m4a"),
    decodeMcVoice(ctx, "media/mc/thanks.m4a"),
    document.fonts.load('900 32px "MC Noto Sans"', "MC" + MC_THANKS_CAPTION + MC_MUSIC_CAPTION + MC_LINES.map(line => line.text).join("")),
  ]);
  host.voice = voice;
  host.musicCall = musicCall;
  host.thanks = thanks;
  host.reactions = reactions;
  if (ctx) {
    host.reactionMeter = ctx.createAnalyser();
    host.reactionMeter.fftSize = 256;
    host.reactionWave = new Float32Array(host.reactionMeter.fftSize);
    host.reactionBands = new Uint8Array(host.reactionMeter.frequencyBinCount);
  }
  // 手作り人形の短い脚に合わせ、教卓の左奥から短い歩幅で回り込む。
  host.path = new THREE.CatmullRomCurve3(host.mixer ? [
    v3(-2.84, 0, PODIUM_Z - .39),
    v3(-2.31, 0, PODIUM_Z - .90),
    v3(-1.80, 0, PODIUM_Z - 1.17),
    v3(-.14, 0, PODIUM_Z - 1.20),
  ] : [
    v3(-1.95, 0, PODIUM_Z - 1.01),
    v3(-1.67, 0, PODIUM_Z - 1.15),
    v3(-1.18, 0, PODIUM_Z - 1.20),
    v3(-.14, 0, PODIUM_Z - 1.20),
  ]);
  if (ARENA_MODE) host.path = new THREE.CatmullRomCurve3([v3(0,0,PODIUM_Z-3.05),v3(-.10,0,PODIUM_Z-2.48),v3(-.14,0,PODIUM_Z-1.72),v3(-.14,0,PODIUM_Z-1.20)]);
  if (host.mixer) {
    prepareMcSuitWalk(host);
    moveMcSuit(host, MC_WALK_END);
    poseMcSuit(host, MC_WALK_END, 0);
  } else {
    for (const [index, leg] of host.legs.entries()) {
      leg.marks = [mcFootMark(host, leg.side, 0, 0)];
      for (let step = index + 1; step <= MC_STEP_COUNT; step += 2) {
        const at = step * MC_STEP_INTERVAL;
        const pace = step >= MC_STEP_COUNT - 1 ? 1 : mcWalkPace(at + .34);
        leg.marks.push(mcFootMark(host, leg.side, at, pace));
      }
    }
    host.path.getPointAt(1, host.actor.position);
    poseMc(host, 0, MC_WALK_END, 0, 0);
  }
  return host;
}

async function loadMcActor() {
  if (USE_KENNEY_MC) {
    try { return await loadMcSuit(); } catch (error) {
      console.warn("司会者のモデルを読み込めませんでした", error);
    }
  }
  const { mergeGeometries } = await import("three/addons/utils/BufferGeometryUtils.js");
  return buildMcModel(mergeGeometries);
}

function mcWalkPace(t) {
  const progress = clamp01((t - .06) / (MC_LAST_STEP - .18));
  const ramp = .12;
  if (progress < ramp) return progress ** 2 / (2 * ramp * (1 - ramp));
  if (progress > 1 - ramp) return 1 - (1 - progress) ** 2 / (2 * ramp * (1 - ramp));
  return (progress - ramp / 2) / (1 - ramp);
}

function mcFootMark(host, side, at, pace) {
  const position = host.path.getPointAt(pace);
  const tangent = host.path.getTangentAt(pace);
  const yaw = pace < 1 ? Math.atan2(tangent.x, tangent.z) : 0;
  position.add(v3(side * .137, .130, 0).applyAxisAngle(v3(0, 1, 0), yaw));
  return { at, position, yaw };
}

function mcVoiceLevel(meter, wave, bands, shape) {
  meter.getFloatTimeDomainData(wave);
  let energy = 0;
  for (const sample of wave) energy += sample * sample;
  const level = Math.min(1, Math.sqrt(energy / wave.length) * 6);
  if (shape && level > .035) {
    meter.getByteFrequencyData(bands);
    const binHz = meter.context.sampleRate / meter.fftSize;
    let low = 0, mid = 0, back = 0, front = 0;
    for (let i = Math.ceil(230 / binHz); i * binHz < 3150; i++) {
      const hz = i * binHz;
      const signal = Math.max(0,bands[i] - 105) ** 2;
      if (hz < 510) low = Math.max(low,signal);
      else if (hz < 1030) mid = Math.max(mid,signal);
      if (hz >= 720 && hz < 1630) back = Math.max(back,signal);
      else if (hz >= 1630) front = Math.max(front,signal);
    }
    // 母音に多い帯域から丸さと開きを近似する。単語の判定はしない。
    shape[0] = clamp01(.54 + 1.45 * (front - back) / (front + back + 700));
    shape[1] = clamp01(.62 + 1.25 * (mid - low) / (mid + low + 700));
  }
  return level;
}

function beginMcShow() {
  const host = mcHost;
  if (!host) return;
  if (host.motion) host.motion.at = null;
  const caption = document.getElementById("mcReaction");
  mcShow = {
    host, caption, text: caption.querySelector(".mc-text"), signVisible: V.podiumSign.visible,
    untilReaction: 4, casualCursor: 0, nextVoiceAt: (SND.ctx?.currentTime ?? 0) + MC_REACTION_GAP, lastVoiceAt: new Map(),
    last: null, reaction: null, voiceLevel: 0,
    center: host.path.getPointAt(1).add(v3(0, 1.1, 0)),
  };
  host.path.getPointAt(1, host.actor.position);
  host.actor.rotation.y = 0;
  host.actor.visible = true;
  V.podiumSign.visible = false;
  const draw = addFrameHook(updateMcShow);
  function onHidden() {
    if (document.hidden) stopMcReaction();
  }
  const ctx = SND.ctx;
  function onAudioState() {
    if (ctx.state !== "running") stopMcReaction();
  }
  document.addEventListener("visibilitychange", onHidden);
  ctx?.addEventListener("statechange", onAudioState);
  mcShow.cleanup = () => {
    draw();
    document.removeEventListener("visibilitychange", onHidden);
    ctx?.removeEventListener("statechange", onAudioState);
  };
}

function updateMcShow(dt, t) {
  const { host, center, caption, reaction } = mcShow;
  // 教卓の近くまで寄るカットでは、司会者が大きく写って発表を遮るのを防ぐ。
  host.actor.visible = V.camera.position.distanceToSquared(center) >= 4.8 ** 2;
  const elapsed = reaction ? SND.ctx.currentTime - reaction.start : -1;
  const speaking = elapsed >= 0 && elapsed < reaction.source.buffer.duration;
  if (caption.hidden === speaking) caption.hidden = !speaking;
  const energy = speaking ? mcVoiceLevel(host.reactionMeter, host.reactionWave, host.reactionBands, host.voiceShape) : 0;
  mcShow.voiceLevel = lerp(mcShow.voiceLevel, energy, 1 - Math.exp(-32 * dt / TIME_SCALE));
  const gesture = speaking
    ? ease.out(clamp01(elapsed / .14)) * ease.out(clamp01((reaction.source.buffer.duration - elapsed) / .21))
    : 0;
  if (!host.actor.visible) return;
  if (host.mixer) poseMcSuit(host, MC_WALK_END, t, Math.max(0, elapsed) * 1.3, gesture * (reaction?.strong ? .95 : .66));
  else {
    poseMcWaiting(host, t, mcShow.voiceLevel, gesture, !!reaction?.strong);
    grooveMc(host, 1 - .65 * clamp01(mcShow.voiceLevel));
  }
}

function mcSeatLanded(key) {
  const show=mcShow;
  if (!show || !show2Config.mc) return;
  if (key === FRONT_ROW.key) {
    playMcReaction("unbelievable", true, .20);
    show.untilReaction = 4;
    return;
  }
  // The midpoint and last-three cues are reserved for show2React, not this callback.
  if (hidden.size <= 3 || (hidden.size <= Math.ceil(show2State.total/2) && !show2State.mcMilestones?.has("half"))) return;
  if (--show.untilReaction > 0) return;
  // A blocked cue is dropped; do not queue stale commentary or interrupt another voice.
  show.untilReaction=4;
  for(let i=0;i<MC_CASUAL_REACTIONS.length;i++){
    const j=(show.casualCursor+i)%MC_CASUAL_REACTIONS.length,name=MC_CASUAL_REACTIONS[j];
    if(playMcReaction(name)){show.casualCursor=(j+1)%MC_CASUAL_REACTIONS.length;break;}
  }
}

function playMcReaction(name, strong = false, delay = 0) {
  const ctx = SND.ctx, show=mcShow;
  const buffer = show?.host.reactions[name];
  if (!show2Config.mc || !buffer || ctx?.state !== "running" || document.hidden ||
      !mcReactionAllowed(show,name,ctx.currentTime)) return false;
  const source = ctx.createBufferSource();
  const gain = ctx.createGain();
  const start = ctx.currentTime + Math.max(0,delay);
  const end=start+buffer.duration;
  gain.gain.value = strong ? .95 : .84;
  source.buffer = buffer;
  source.connect(gain).connect(SND.master);
  source.connect(show.host.reactionMeter);
  show.reaction = { source, gain, start, end, strong };
  show.last = name;
  show.lastVoiceAt.set(name,start);
  show.nextVoiceAt=end+MC_REACTION_GAP;
  show.text.textContent = MC_REACTIONS[name];
  source.onended = () => {
    source.disconnect();
    gain.disconnect();
    if (mcShow===show && show.reaction?.source === source) {
      show.reaction = null;
      show.caption.hidden = true;
      bgmReactionDuck(false);
    }
  };
  source.start(start);
  bgmReactionDuck(true, start);
  return true;
}

function stopMcReaction() {
  const show=mcShow;
  if (!show?.reaction) return;
  const { source, gain } = show.reaction;
  show.reaction = null;
  show.caption.hidden = true;
  const now = SND.ctx.currentTime;
  // Even explicit cancellation (movie, pause, page hidden) must leave a silent gap.
  show.nextVoiceAt=Math.max(now+.045+MC_REACTION_GAP,show.nextVoiceAt);
  gain.gain.cancelScheduledValues(now);
  gain.gain.setTargetAtTime(0, now, .012);
  try { source.stop(now + .045); } catch {}
  bgmReactionDuck(false);
}

function endMcShow() {
  if (!mcShow) return;
  stopMcReaction();
  mcShow.cleanup();
  mcShow.host.actor.visible = false;
  V.podiumSign.visible = mcShow.signVisible;
  mcShow = null;
}

async function warmUpMc(host) {
  const expressions = host.mixer ? [] : [host.arms[1].open];
  const visibility = expressions.map(mesh => mesh.visible);
  for (const mesh of expressions) mesh.visible = true;
  V.scene.add(host.actor);
  if(V.arena)arenaMcPrepare(host);
  try {
    await V.renderer.compileAsync(V.scene, V.camera);
    if(V.arena){arenaMcScreen(host,true);arenaMcScreen(host,false);}
    V.composer.render();
    V.renderer.getContext().finish();
    mcHost = host;
  } finally {
    expressions.forEach((mesh, i) => { mesh.visible = visibility[i]; });
    host.actor.visible = false;
  }
}

function mcCaptionParts(box) {
  const previous = box.querySelector(".mc-previous");
  const current = box.querySelector(".mc-current");
  return {
    box, previous, current,
    previousText: previous.querySelector(".mc-text"), currentText: current.querySelector(".mc-text"),
    previousSpeaker: previous.querySelector(".mc-speaker"), currentSpeaker: current.querySelector(".mc-speaker"),
  };
}

function mcFitCaption(box) {
  box.style.removeProperty("font-size");
  if (box.scrollHeight <= box.clientHeight) return;
  let high = parseFloat(getComputedStyle(box).fontSize);
  let low = 1;
  while (high - low > .25) {
    const size = (high + low) / 2;
    box.style.fontSize = `${size}px`;
    if (box.scrollHeight > box.clientHeight) high = size;
    else low = size;
  }
  box.style.fontSize = `${low}px`;
}

function mcShowCaption(t, cue, prior, caption) {
  const { box, previous, current, previousText, currentText, previousSpeaker, currentSpeaker } = caption;
  if (!cue || t < cue.at || t >= cue.end) {
    box.hidden = true;
    return;
  }
  const showPrevious = prior && !prior.center && cue.at - prior.end < 1.5;
  const changed = caption.cue !== cue || caption.prior !== prior;
  if (changed) {
    currentText.textContent = cue.text;
    currentText.lang = cue.lang || "";
    currentSpeaker.textContent = cue.speaker ?? "MC";
    previousText.textContent = showPrevious ? prior.text : "";
    previousText.lang = showPrevious ? prior.lang || "" : "";
    previousSpeaker.textContent = showPrevious ? prior.speaker ?? "MC" : "";
    previous.hidden = !showPrevious;
    caption.cue = cue;
    caption.prior = prior;
  }
  box.hidden = false;
  const viewport = `${innerWidth}x${innerHeight}:${document.fonts?.status}`;
  if (changed || caption.viewport !== viewport) {
    mcFitCaption(box);
    caption.viewport = viewport;
  }
  const progress = clamp01((t - cue.at) / .30);
  const slide = ease.out(progress);
  previous.style.transform = `translateY(${(1 - slide) * 100}%)`;
  previous.style.opacity = 1 - slide * .4;
  current.style.transform = `translateY(${(1 - slide) * 30}%)`;
  current.style.opacity = clamp01((progress - .18) / .82);
  const fade = .21;
  box.style.opacity = 1 - ease.inOut(clamp01((t - (cue.end - fade)) / fade));
}

function mcCamera(rig, actor, t, dialogue, short, offset, anticipation, musicWide) {
  const { camera, aim, from, fromRotation, defaultPos, defaultRotation } = rig;
  const tracking = ease.inOut(clamp01((t - .65) / 1.7));
  const settle = ease.inOut(clamp01((t - 3.73) / 1.12));
  const emphasis = .32 * smoothGroove((dialogue - (MC_FANFARE_AT - .60)) / 1.2);
  const pullBackAt = MC_LINES[2].at + (short ? .16 : 0);
  const wide = Math.max(musicWide, ease.inOut(clamp01((dialogue - pullBackAt) / (MC_END - pullBackAt))));
  const x = lerp(lerp(3.85, 3.90, tracking), lerp(1.02, .55, emphasis), settle);
  const y = lerp(lerp(.74, 1.18, tracking), lerp(1.70, 1.82, emphasis), settle);
  const z = lerp(3.77, 2.73, emphasis);
  const fit = clamp01((1.15 - camera.aspect) / .62);
  // 歩き出しは黒板側から足元を映し、カメラを横から手前へ回す。
  const walkZ = actor.position.z - .75;
  const frontZ = Math.max(actor.position.z + z * (1 + fit * .45) - .18 * anticipation, PODIUM_Z + 1.05);
  const cameraZ = lerp(walkZ, frontZ, settle);
  camera.position.set(actor.position.x + x * (1 + fit * .24), y, cameraZ);
  aim.set(actor.position.x, lerp(lerp(.96, .97, tracking), lerp(1.48, 1.58, emphasis), settle), actor.position.z);
  camera.lookAt(aim);
  // 歩き始めは足元へのカット。教室全景から補間して教卓を横切らない。
  const enterDuration = short ? .30 : 1.75;
  const enter = 1 - ease.inOut(clamp01((t - offset) / enterDuration));
  camera.position.lerp(from, enter).lerp(defaultPos, wide);
  camera.quaternion.slerp(fromRotation, enter).slerp(defaultRotation, wide);
  return wide;
}

async function playMcIntro(unlocked) {
  const host = mcHost;
  if (!host?.voice) return null;
  await Promise.race([unlocked, new Promise(resolve => setTimeout(resolve, 650))]);
  const ctx = SND.ctx;
  if (ctx.state !== "running" || document.hidden) return null;

  const ui = document.getElementById("mcIntro");
  const skip = ui.querySelector(".mc-skip");
  const subtitles = ui.querySelector(".mc-subtitles");
  const caption = mcCaptionParts(subtitles);
  // Always play the complete MC introduction for a full seat shuffle.
  const short = false;
  const offset = short ? MC_SHORT_AT : 0;
  const main = !short && host.musicCall && (BGM.buffers.get("main") || await loadBgm("main").catch(error => {
    console.warn("司会者のBGMを読み込めませんでした", error);
    return null;
  }));
  const withMusicCall = !!main;
  const thanks = withMusicCall ? host.thanks : null;
  const musicCallAt = MC_THANKS_AT + (thanks ? thanks.duration + .99 : 0);
  const musicStartAt = musicCallAt + MC_MUSIC_START_OFFSET;
  const callEnd = musicCallAt + (host.musicCall?.duration ?? 0);
  const entranceLead=V.arena?MC_ARENA_LEAD:0;
  const start = ctx.currentTime + .035 + entranceLead;
  const musicTrack = withMusicCall ? await cueMcBgm(start + musicStartAt) : null;
  const musicShift = musicTrack ? Math.max(0, musicTrack.playbackStart - start - musicStartAt) : 0;
  const middleAt = musicStartAt + musicShift + MC_NEXT_LINE_AT - (MC_LINES[1].at - MC_DIALOGUE_RESUME);
  const lastAt = middleAt + (MC_DIALOGUE_CUT - MC_DIALOGUE_RESUME) + .92;
  const fallbackAt = short ? 0 : MC_WALK_END + .23;
  const lastShift = withMusicCall ? lastAt - MC_SHORT_AT : fallbackAt;
  const end = lastShift + MC_END + (withMusicCall ? .49 : 0);
  const shiftCue = (cue, shift) => ({ ...cue, at: cue.at + shift, end: cue.end + shift });
  const cues = withMusicCall ? [
    shiftCue(MC_LINES[0], MC_GREETING_AT),
    ...(thanks ? [{ at: MC_THANKS_AT, end: MC_THANKS_AT + thanks.duration, text: MC_THANKS_CAPTION }] : []),
    { at: musicCallAt, end: callEnd, text: MC_MUSIC_CAPTION, lang: "en" },
    shiftCue(MC_LINES[1], middleAt - MC_DIALOGUE_RESUME),
    shiftCue(MC_LINES[2], lastShift),
  ] : MC_LINES.filter(cue => cue.at > offset).map(cue => shiftCue(cue, fallbackAt));
  const parts = withMusicCall ? [
    { buffer: host.voice, at: MC_GREETING_AT, from: 0, duration: MC_GREETING_CUT },
    ...(thanks ? [{ buffer: thanks, at: MC_THANKS_AT, from: 0 }] : []),
    { buffer: host.musicCall, at: musicCallAt, from: 0 },
    { buffer: host.voice, at: middleAt, from: MC_DIALOGUE_RESUME, duration: MC_DIALOGUE_CUT - MC_DIALOGUE_RESUME },
    { buffer: host.voice, at: lastAt, from: MC_SHORT_AT },
  ] : [{ buffer: host.voice, at: fallbackAt + offset, from: offset }];
  const gain = ctx.createGain();
  const meter = ctx.createAnalyser();
  meter.fftSize = 256;
  const wave = new Float32Array(meter.fftSize);
  const bands = new Uint8Array(meter.frequencyBinCount);
  if (host.motion) host.motion.at = null;
  meter.connect(gain).connect(SND.master);
  let pendingVoices = parts.length;
  const voices = parts.map(part => {
    const source = ctx.createBufferSource();
    source.buffer = part.buffer;
    source.connect(meter);
    source.onended = () => {
      source.disconnect();
      if (--pendingVoices === 0) { meter.disconnect(); gain.disconnect(); }
    };
    return source;
  });
  const camera = V.camera;
  const defaultPos = V.homePos.clone().add(V.camOffset);
  const defaultRotation = V.homeQuat.clone();
  const rig = { camera, defaultPos, defaultRotation, from: camera.position.clone(), fromRotation: camera.quaternion.clone(), aim: v3() };
  const heading = v3();
  const entryPose=V.arena?camPoseLook(v3(0,6.9,PODIUM_Z+16.4*Math.max(1,1.33/V.camera.aspect)),v3(0,4.1,PODIUM_Z-3.0)):null;
  const light = V.spotFocusAt.clone();
  const focus = V.spotFocus;
  const spotPower = V.spotPower;
  const warm = V.roomWarmLight.intensity;
  const signVisible = V.podiumSign.visible;
  let line = -1, fanfare = false, voiceLevel = 0, watchdog, rise, dialogueDucked = false;
  const footsteps = [];
  let resolve;
  const complete = new Promise(done => { resolve = done; });
  const finish = () => resolve(false);
  const onHidden = () => { if (document.hidden) finish(); };
  const onAudioState = () => { if (ctx.state !== "running") finish(); };
  let completed = false;

  function updateArenaEntrance(t) {
    const p=clamp01((t+entranceLead-.45)/2.15),lift=arenaEase(p);
    const age=t+entranceLead,wave=arenaEase((age-2.65)/.30)*(1-arenaEase((age-4.05)/.40));
    host.path.getPointAt(0,host.actor.position);host.actor.rotation.y=0;
    if(host.mixer)poseMcSuit(host,MC_WALK_END,age,age,wave);
    else {
      poseMcWaiting(host,age,0,0,false);
      placeMcArm(host,host.arms[1],.35+wave*(.32+.16*Math.sin(age*10)),.84+wave*.84,.06+wave*.23);
      host.arms[1].open.visible=wave>.25;host.arms[1].fist.visible=wave<=.25;
      poseMcHands(host,0,wave,0);
    }
    host.actor.position.y=-1.9*(1-lift)+.045;
    host.actor.visible=lift>.035;
    arenaMcLift(host,lift,true);
    const q=arenaEase(age/1.7);
    camera.position.lerpVectors(rig.from,entryPose.pos,q);camera.quaternion.slerpQuaternions(rig.fromRotation,entryPose.quat,q);
    V.spotFocusAt.copy(host.actor.position);V.spotFocus=.65;V.spotPower=spotPower*.75;
    arenaMcScreen(host,true);
  }

  function update(t, audioNow) {
    let dialogue = t - lastShift;
    if (withMusicCall && t < middleAt) dialogue = Math.min(t - MC_GREETING_AT, MC_GREETING_CUT);
    else if (withMusicCall && t < lastAt) dialogue = Math.min(MC_DIALOGUE_RESUME + t - middleAt, MC_DIALOGUE_CUT);
    const nextLine = cues.findLastIndex(cue => t >= cue.at);
    const lead = (cues[nextLine + 1]?.at ?? Infinity) - t;
    const anticipation = withMusicCall && t >= MC_WALK_END && lead < .9 ? Math.sin(Math.PI * lead / .9) : 0;
    if (host.mixer) moveMcSuit(host, t);
    else {
      const pace = mcWalkPace(t);
      host.path.getPointAt(pace, host.actor.position);
      host.path.getTangentAt(pace, heading);
      const turn = ease.inOut(clamp01((t - 3.12) / 1.02));
      host.actor.rotation.y = lerp(Math.atan2(heading.x, heading.z), 0, turn);
    }
    const walking = (1 - ease.out(clamp01((t - 3.90) / .24))) * clamp01(t / .28);
    const musicTime = musicTrack ? audioNow - musicTrack.playbackStart - mcBeatOffsetSeconds : -Infinity;
    const musicHit = musicTrack ? ease.out(clamp01((musicTime + .18) / .25)) *
      (1 - ease.inOut(clamp01((musicTime - .46) / .65))) : 0;
    if (musicTrack && musicTime >= 0) crowdAudioMode('normal');
    const musicMic = withMusicCall ? ease.out(clamp01((t - musicCallAt + .19) / .19)) *
      (1 - ease.inOut(clamp01((t - callEnd) / .20))) : 0;
    const musicWide = musicTrack ? smoothGroove(musicTime / MC_WIDE_AT) *
      smoothGroove((MC_NEXT_LINE_AT - musicTime) / (MC_NEXT_LINE_AT - MC_PUSH_IN_AT)) : 0;
    const inSpeech = (dialogue >= MC_LINES[0].at && dialogue < host.voice.duration) || musicMic > 0;
    const speaking = inSpeech ? mcVoiceLevel(meter, wave, bands, host.voiceShape) : 0;
    voiceLevel = lerp(voiceLevel, speaking, .47);
    const wide = mcCamera(rig, host.actor, t, dialogue, short, offset, anticipation, musicWide);
    if(entryPose&&t<MC_WALK_END){const q=arenaEase((t-.5)/(MC_WALK_END-.5));camera.position.lerp(entryPose.pos,1-q);camera.quaternion.slerp(entryPose.quat,1-q);}
    if (host.mixer) {
      const gestureTime = Math.max(0, t - (cues[line]?.at ?? t));
      const speakingGesture = voiceLevel * ease.out(clamp01((1.5 - gestureTime) / .35));
      poseMcSuit(host, t, t, musicHit > .25 ? .7 : gestureTime * 1.2, Math.max(speakingGesture * .55, musicHit));
    } else {
      const angle = Math.atan2(camera.position.x - host.actor.position.x, camera.position.z - host.actor.position.z) - host.actor.rotation.y;
      const lineAge = t - (cues[nextLine]?.at ?? -Infinity);
      const phrase = smoothGroove(lineAge / .18) * smoothGroove((.82 - lineAge) / .60);
      poseMc(host, dialogue, Math.min(t, MC_WALK_END), walking, voiceLevel, Math.atan2(Math.sin(angle), Math.cos(angle)),
        musicHit, musicMic, anticipation, Math.sin(t * 2.8), t, phrase);
      grooveMc(host, (1 - walking) * (1 - .65 * clamp01(voiceLevel)));
    }
    if(entryPose){arenaMcLift(host,1,false);arenaMcScreen(host,true);}
    V.spotFocusAt.copy(host.actor.position);
    V.spotFocus = .43 * (1 - wide);
    V.spotPower = lerp(spotPower * .32, spotPower, wide);
    V.roomWarmLight.intensity = warm * lerp(.45, 1, wide);

    if (withMusicCall && !dialogueDucked && t >= middleAt) {
      dialogueDucked = true;
      bgmDuck(true, .59);
    }
    if (!fanfare && dialogue >= (short ? MC_SHORT_AT + .08 : MC_FANFARE_AT)) {
      fanfare = true;
      sfx("jingle_start", { vol: short ? .27 : .33 });
      const { x, z } = host.actor.position;
      const at = V.stage.worldToLocal(v3(x + .30, 1.41, z + .26));
      burst(at, [hdr(0xa7d7ff, 2.6), hdr(0xffd199, 2.8)], 24, 1.5, { life: .52, size: .039, grav: .2 });
    }
    line = nextLine;
    mcShowCaption(t, cues[line], cues[line - 1], caption);
  }

  try {
    host.actor.visible = !entryPose;
    V.podiumSign.visible = false;
    ui.hidden = false;
    subtitles.hidden = true;
    skip?.addEventListener("click", finish);
    document.addEventListener("visibilitychange", onHidden);
    ctx.addEventListener("statechange", onAudioState);
    bgmDuck(true, withMusicCall ? .82 : .35);
    if (!musicTrack) bgm("main");
    parts.forEach(({ at, from, duration }, i) => {
      const when = start + at - offset;
      if (duration === undefined) voices[i].start(when, from);
      else voices[i].start(when, from, duration);
    });
    if (!short) {
      for (let step = 1; step <= MC_STEP_COUNT; step++) {
        const left = step % 2 === (host.mixer ? 0 : 1);
        footsteps.push(mcFootstep(step - 1, {
          at: start + step * MC_STEP_INTERVAL,
          vol: (left ? .88 : .80) * rand(.94, 1.06),
          vary: .065,
          pan: -.38 + .32 * (step / MC_STEP_COUNT) + (left ? -.035 : .035),
        }));
      }
    }
    rise = mcTransitionSfx("rise", { vol: .29, delay: Math.max(0, start + lastShift + MC_RISE_AT - offset - ctx.currentTime) });
    V.camRig = () => {
      const audioNow = audioOutputTime(ctx);
      const t = offset + Math.max(-entranceLead, audioNow - start);
      try {
        if(entryPose&&t<0)updateArenaEntrance(t);else {host.actor.visible=true;update(Math.min(t, end), audioNow);}
        if (t >= end) resolve(true);
      } catch (error) {
        console.warn("司会者の演出を続けられませんでした", error);
        finish();
      }
    };
    // 描画が止まっても、発表への引き継ぎを待ち続けない。
    watchdog = setTimeout(finish, (end - offset + entranceLead + 1.5) * 1000);
    completed = await complete;
  } finally {
    clearTimeout(watchdog);
    const now = ctx.currentTime;
    gain.gain.setTargetAtTime(0, now, .025);
    for (const voice of voices) {
      try { voice.stop(now + .10); } catch {}
    }
    if (!completed) {
      cancelMcBgmCue();
      rise?.stop(.035);
      for (const footstep of footsteps) footstep?.stop(.055);
    }
    skip?.removeEventListener("click", finish);
    document.removeEventListener("visibilitychange", onHidden);
    ctx.removeEventListener("statechange", onAudioState);
    if(entryPose){arenaMcScreen(host,false);arenaMcLift(host,1,false);}
    ui.hidden = true;
    subtitles.hidden = true;
    host.actor.visible = false;
    V.podiumSign.visible = signVisible;
    V.camRig = null;
    camera.position.copy(defaultPos);
    camera.quaternion.copy(defaultRotation);
    V.spotFocusAt.copy(light);
    V.spotFocus = focus;
    V.spotPower = spotPower;
    V.roomWarmLight.intensity = warm;
    bgmDuck(false);
  }
  return { announced: fanfare, quick: completed };
}
