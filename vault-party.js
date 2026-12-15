"use strict";

const VAULT_SHOCK_LEAD = .15;
const VAULT_APOLOGY_AT = .32;
const VAULT_PARTY = [
  { pose: "peek", length: VAULT_DOWNBEAT + VAULT_BEAT },
  { pose: "escape", length: VAULT_BEAT },
  { pose: "step", voice: "mc1", text: "この金庫は、オレのダンスフロアだ！", length: 2.83, gap: .17 },
  { pose: "disco", length: VAULT_BEAT * 4 },
  { pose: "pivot", length: VAULT_BEAT * 2 },
  { pose: "sideSteps", length: VAULT_BEAT * 2 },
  { pose: "orbit", length: VAULT_BEAT * 3 },
  { pose: "mount", length: VAULT_BEAT * 2 },
  { pose: "platformDance", length: VAULT_BEAT * 3.5 },
  { pose: "notice", voice: "man1", text: "…は？", length: .63 },
  { pose: "puzzled", text: "ん？", length: .60 },
  { pose: "eyesOpen", length: .30 },
  { pose: "shock", length: VAULT_SHOCK_LEAD },
  { pose: "startled", voice: "mc2", text: "えっ!?", length: .40, gap: 2.30 },
  { pose: "excuse", voice: "mc3", text: "こ、これは違うんだ！", length: 2.88, gap: .34 },
  { pose: "speakerRestart", length: VAULT_APOLOGY_AT },
  { pose: "apology", voice: "mc8", optional: true, text: "あっ、ご、ごめん！", length: 1.90 },
  { pose: "awkward", length: 1.00 },
  { pose: "listen", voice: "woman1", text: "えっと…誰？ 最前列中央の名前がここにあるって聞いたんだけど。", length: 5.80, gap: .50 },
  { pose: "perk", voice: "mc6", text: "あ、名前？ 知ってるよ！", length: 1.67, gap: .16 },
  { pose: "mic", voice: "mc4", text: "ゴホン！ はいはい…", length: 2.98, gap: .16 },
  { pose: "hero", voice: "mc5", text: "最前列中央は…", length: 4.28 },
  { pose: "roll", length: VAULT_ROLL_LENGTH },
  { pose: "suspense", length: 1.00 },
  { pose: "card", voice: "mc7", optional: true, text: "…彼だ！", length: VAULT_CARD_LINE_TIME },
  { pose: "present", length: VAULT_CARD_HOLD_TIME + VAULT_CARD_RAISE_TIME - VAULT_CARD_LINE_TIME },
];

// 最終フレーム（1280×720）に合わせた天面中心と、台の幅のワールド単位。
const VAULT_PEDESTAL = { x: 644, y: 406, width: 168, units: 1.95 };
const VAULT_SHOCK_ZOOM_ORIGIN = { x: .503, y: .61 };
const VAULT_SHOCK_POSES = new Set(["shock", "startled"]);
const VAULT_SPEAKER_RESTART_AT = .12;
const VAULT_SPEAKER_CATCH_AT = .79;
const VAULT_SPEAKER_STOP_AT = 1.16;
function vaultPartyMusic(ctx, duration) {
  const { sampleRate } = ctx;
  const buffer = ctx.createBuffer(1, Math.ceil(duration * sampleRate), sampleRate);
  const samples = buffer.getChannelData(0);
  const notes = [72, 76, 79, 81, 79, 76, 74, 71];
  for (let i = 0; i < samples.length; i++) {
    const t = i / sampleRate;
    const stepLength = VAULT_BEAT / 4;
    const step = Math.floor(t / stepLength);
    const age = t - step * stepLength;
    const phase = 2 * Math.PI * 440 * 2 ** ((notes[step % notes.length] - 69) / 12) * age;
    const melody = (Math.sin(phase) + .26 * Math.sin(2 * phase)) * Math.min(1, age / .007) * Math.exp(-age * 22);
    const beat = (t + VAULT_BEAT - VAULT_DOWNBEAT) % VAULT_BEAT;
    const kick = Math.sin(2 * Math.PI * (62 * beat + 2 * (1 - Math.exp(-beat * 55)))) * Math.exp(-beat * 42);
    samples[i] = .38 * melody + .32 * kick;
  }
  return buffer;
}

function vaultDrumRoll(ctx, duration) {
  const rate = ctx.sampleRate;
  const audio = ctx.createBuffer(1, Math.ceil(duration * rate), rate);
  const samples = audio.getChannelData(0);
  const highPass = 1 - Math.exp(-2 * Math.PI * 720 / rate);
  const lowPass = 1 - Math.exp(-2 * Math.PI * 6800 / rate);
  const accents = [1, .72, .90, .62];
  for (let t = 0, hit = 0; t < duration - .031; hit++) {
    const progress = t / duration;
    const strength = lerp(.095, .63, progress ** 1.12) * accents[hit % accents.length];
    const from = Math.floor(t * rate);
    let bottom = 0, wire = 0;
    const ring = 188 + Math.sin(hit * 2.39996) * 12;
    for (let i = from; i < Math.min(from + .12 * rate, samples.length); i++) {
      const age = (i - from) / rate;
      const noise = Math.random() * 2 - 1;
      bottom += highPass * (noise - bottom);
      wire += lowPass * (noise - bottom - wire);
      const phase = 2 * Math.PI * (ring * age + .25 * (1 - Math.exp(-85 * age)));
      const head = (.52 * Math.sin(phase) + .18 * Math.sin(phase * 1.74)) * Math.exp(-age * 53);
      const snares = .95 * wire * Math.exp(-age * 37);
      samples[i] += strength * (head + snares) * smoothGroove(age / .0018);
    }
    t += lerp(.061, .029, progress ** .75) + .004 * Math.sin(hit * 2.39996);
  }
  for (let i = Math.max(0, samples.length - Math.ceil(.038 * rate)); i < samples.length; i++) {
    samples[i] *= smoothGroove((samples.length - 1 - i) / (.038 * rate));
  }
  return audio;
}

function vaultCardImpact(ctx) {
  const rate = ctx.sampleRate;
  const audio = ctx.createBuffer(1, Math.ceil(.59 * rate), rate);
  const samples = audio.getChannelData(0);
  for (let i = 0; i < samples.length; i++) {
    const t = i / rate;
    const low = .83 * Math.sin(2 * Math.PI * (48 * t + .91 * (1 - Math.exp(-47 * t)))) * Math.exp(-12.5 * t);
    const metal = .29 * Math.sin(2 * Math.PI * 277 * t) * Math.exp(-10.5 * t) +
      .16 * Math.sin(2 * Math.PI * 421 * t) * Math.exp(-14 * t) +
      .11 * Math.sin(2 * Math.PI * 643 * t) * Math.exp(-22 * t) +
      .10 * Math.sin(2 * Math.PI * 1031 * t) * Math.exp(-33 * t);
    const knock = .16 * (Math.random() * 2 - 1) * Math.exp(-120 * t);
    samples[i] = (low + metal + knock) * smoothGroove(t / .002) * smoothGroove((.59 - t) / .075);
  }
  return audio;
}

function vaultCymbal(ctx) {
  const rate = ctx.sampleRate;
  const audio = ctx.createBuffer(1, Math.ceil(2.06 * rate), rate);
  const samples = audio.getChannelData(0);
  const highPass = 1 - Math.exp(-2 * Math.PI * 2980 / rate);
  const edgePass = 1 - Math.exp(-2 * Math.PI * 11300 / rate);
  let low = 0, edge = 0, peak = 0;
  for (let i = 0; i < samples.length; i++) {
    const t = i / rate;
    const noise = Math.random() * 2 - 1;
    low += highPass * (noise - low);
    edge += edgePass * (noise - low - edge);
    const shimmer = .24 * Math.sin(t * 2 * Math.PI * 2497) * Math.cos(t * 2 * Math.PI * 18.3) +
      .21 * Math.sin(t * 2 * Math.PI * 3311) * Math.cos(t * 2 * Math.PI * 27.4) +
      .18 * Math.sin(t * 2 * Math.PI * 4801) + .15 * Math.sin(t * 2 * Math.PI * 6599);
    samples[i] = (edge * (1.21 * Math.exp(-9 * t) + .73 * Math.exp(-2.2 * t)) + shimmer * Math.exp(-1.66 * t)) *
      smoothGroove(t / .006) * smoothGroove((2.06 - t) / .27);
    peak = Math.max(peak, Math.abs(samples[i]));
  }
  const gain = 10 ** (-3 / 20) / peak;
  for (let i = 0; i < samples.length; i++) samples[i] *= gain;
  return audio;
}

function vaultRevealSound(ctx, voice) {
  const cymbal = vaultCymbal(ctx).getChannelData(0);
  const impact = vaultCardImpact(ctx).getChannelData(0);
  const mix = ctx.createBuffer(voice?.numberOfChannels ?? 1, Math.max(cymbal.length, voice?.length ?? 0), ctx.sampleRate);
  for (let channel = 0; channel < mix.numberOfChannels; channel++) {
    const samples = mix.getChannelData(channel);
    const line = voice?.getChannelData(channel);
    for (let i = 0; i < samples.length; i++) {
      // Let the crash sustain after the line without crowding its first syllable.
      const sustain = smoothGroove((i / ctx.sampleRate - .47) / .58);
      const sample = (2.25 + 10.6 * sustain) * (cymbal[i] ?? 0) + .10 * (impact[i] ?? 0) + .99 * (line?.[i] ?? 0);
      // Limit shared peaks from the voice and the strike without damping the cymbal's tail.
      const duringLine = i < (line?.length ?? 0);
      const knee = duringLine ? .69 : .96;
      const headroom = duringLine ? .29 : .41;
      const magnitude = Math.abs(sample);
      samples[i] = magnitude <= knee ? sample : Math.sign(sample) * (knee + headroom * (1 - Math.exp((knee - magnitude) / headroom)));
    }
  }
  return mix;
}

function vaultPedestalDepthMask() {
  const { x, y, width, units } = VAULT_PEDESTAL;
  const u = units / width;
  const px = n => (n - x) * u;
  const py = n => (y - n) * u;
  const outline = new THREE.Shape();
  outline.moveTo(px(560), py(407));
  outline.bezierCurveTo(px(560), py(396), px(728), py(396), px(728), py(407));
  outline.lineTo(px(728), py(573));
  outline.bezierCurveTo(px(728), py(596), px(560), py(596), px(560), py(573));
  outline.closePath();
  // 映像の台の輪郭に深度を書き、台より後ろにある部分だけを隠す。
  const mask = new THREE.Mesh(new THREE.ShapeGeometry(outline, 24),
    new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide }));
  mask.renderOrder = -10;
  return mask;
}

function buildVaultPartyProps(host, stage) {
  const add = (parent, geometry, color, x, y, z) => {
    const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color, roughness: .34, metalness: .19 }));
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  };
  const hat = new THREE.Group();
  host.head.add(hat);
  hat.position.set(-.048, .291, -.047);
  add(hat, new THREE.ConeGeometry(.187, .443, 18), 0x823edd, 0, .218, 0);
  add(hat, new THREE.CylinderGeometry(.169, .186, .053, 18), 0xffcc4f, 0, .043, 0);
  add(hat, new THREE.SphereGeometry(.047, 9, 6), 0xf9a5ff, 0, .445, 0);

  const speaker = new THREE.Group();
  const cabinet = new THREE.Group();
  const effects = new THREE.Group();
  stage.add(speaker, effects);
  speaker.add(cabinet);
  add(cabinet, new THREE.BoxGeometry(.55, .70, .40), 0x302537, 0, .35, 0);
  add(cabinet, new THREE.BoxGeometry(.49, .63, .026), 0x161320, 0, .35, .207);
  for (const side of [-1, 1]) {
    add(cabinet, new THREE.BoxGeometry(.065, .041, .31), 0x17111c, side * .18, .02, 0);
  }
  const cone = add(cabinet, new THREE.CylinderGeometry(.151, .186, .088, 24), 0x504c63, 0, .278, .247);
  cone.rotation.x = Math.PI / 2;
  const dustCap = add(cone, new THREE.SphereGeometry(.067, 16, 10), 0x9492a7, 0, .047, 0);
  dustCap.scale.y = .48;
  add(cabinet, new THREE.TorusGeometry(.184, .019, 10, 28), 0x837192, 0, .278, .245);
  add(cabinet, new THREE.TorusGeometry(.072, .014, 8, 18), 0x9b83b4, .041, .561, .231);
  add(cabinet, new THREE.SphereGeometry(.055, 12, 8), 0x272332, .041, .561, .224);
  const led = add(cabinet, new THREE.SphereGeometry(.021, 9, 6), 0xffbb54, -.143, .562, .232);
  led.material.emissive.setHex(0xff8e35);

  const waves = Array.from({ length: 3 }, () => {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1, .033, 6, 44),
      new THREE.MeshBasicMaterial({ color: 0xffc852, transparent: true, depthWrite: false }));
    effects.add(ring);
    return ring;
  });
  const notes = [0x79ebff, 0xeaa6ff, 0xffda75].map(color => {
    const note = new THREE.Group();
    const material = new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false });
    const head = new THREE.Mesh(new THREE.SphereGeometry(.068, 12, 8), material);
    head.scale.set(1, .67, .46);
    head.rotation.z = .26;
    const stem = new THREE.Mesh(new THREE.BoxGeometry(.027, .216, .032), material);
    stem.position.set(.055, .101, 0);
    const flag = new THREE.Mesh(new THREE.BoxGeometry(.098, .028, .033), material);
    flag.position.set(.094, .187, 0);
    flag.rotation.z = -.57;
    note.add(head, stem, flag);
    effects.add(note);
    return note;
  });

  const sweat = new THREE.Group();
  sweat.visible = false;
  const dropGeometry = new THREE.LatheGeometry([
    [0, -.061], [.042, -.045], [.058, 0], [.042, .055], [0, .128],
  ].map(point => new THREE.Vector2(...point)), 9);
  const drops = Array.from({ length: 5 }, () => add(sweat, dropGeometry, 0x66d9ff, 0, 0, 0));
  drops[0].material.emissive.setHex(0x2a7596);
  for (const drop of drops) drop.material.emissive.copy(drops[0].material.emissive);
  stage.add(sweat);
  const fingerGeometry = new THREE.CapsuleGeometry(.024, .126, 4, 7);
  const fingers = host.arms.map(({ palm, side }) => add(palm, fingerGeometry, 0xea9a62, side * .022, .180, .012));
  return { hat, sweat, fingers, speaker, cabinet, cone, led, effects, waves, notes,
    gripAt: v3(), heldAt: v3(), coneAt: v3() };
}

function poseVaultSweat(host, props, t, panic) {
  const { sweat } = props;
  sweat.visible = panic > .01;
  if (!sweat.visible) return;
  host.head.getWorldPosition(props.sweatAt);
  for (const [i, drop] of sweat.children.entries()) {
    const side = i % 2 ? -1 : 1;
    const age = (t + i * .15) % .75;
    drop.visible = age < .48;
    drop.position.set(props.sweatAt.x + side * (.31 + .64 * age + .04 * (i % 3)),
      props.sweatAt.y + .14 + .95 * age - 3.6 * age ** 2, props.sweatAt.z + .32 + .20 * age);
    drop.rotation.z = -side * (.48 + age);
    drop.scale.setScalar(panic * (.79 + .13 * (i % 3)) * smoothGroove(age / .052) * smoothGroove((.48 - age) / .15));
  }
}

function poseVaultSpeaker(host, props, cue, t, time) {
  const { speaker, cabinet, cone, led, effects, waves, notes, gripAt, heldAt, coneAt } = props;
  const dancing = VAULT_DANCE_POSES.has(cue.pose);
  const apologizing = cue.pose === "apology";
  const grabbing = cue.pose === "speakerRestart" || apologizing;
  const age = apologizing ? t + VAULT_APOLOGY_AT : t;
  speaker.visible = dancing || grabbing ||
    ["notice", "puzzled", "eyesOpen", "shock", "startled", "excuse"].includes(cue.pose);
  const playing = dancing || grabbing && age >= VAULT_SPEAKER_RESTART_AT && age < VAULT_SPEAKER_STOP_AT;
  effects.visible = playing;
  if (!speaker.visible) return;

  const volume = grabbing ? 1.25 : 1;
  const musicTime = grabbing ? age - VAULT_SPEAKER_RESTART_AT + VAULT_DOWNBEAT : time;
  const beat = ((musicTime - VAULT_DOWNBEAT) % VAULT_BEAT + VAULT_BEAT) % VAULT_BEAT;
  const catchMix = grabbing ? smoothGroove((age - VAULT_SPEAKER_CATCH_AT + .07) / .13) : 0;
  const motion = playing ? volume * (1 - catchMix) : 0;
  const jump = vaultDanceJump(beat / VAULT_BEAT, .25);
  const wobble = Math.sin((musicTime - VAULT_DOWNBEAT) * Math.PI / VAULT_BEAT);
  const squeeze = grabbing ? .15 * Math.sin(Math.PI * clamp01((age - VAULT_SPEAKER_STOP_AT + .10) / .20)) : 0;
  const stretch = 1 + motion * (jump.stretch - 1) - squeeze + (cue.pose === "notice" ? .13 * (1 - smoothGroove(t / .13)) : 0);
  speaker.position.set(-.65 + .085 * motion * wobble, .015 + motion * jump.lift, .47);
  speaker.rotation.set(0, -.12 + .13 * motion * wobble, .24 * motion * wobble);
  cabinet.scale.set(1 / Math.sqrt(stretch), stretch, 1 / Math.sqrt(stretch));
  cone.position.z = .247 + (playing ? volume * (.067 * Math.cos(beat * 54) * Math.exp(-beat * 7) + .026) : 0);
  led.material.emissiveIntensity = playing ? .8 + 1.9 * Math.exp(-beat * 11) : .10;

  if (catchMix > 0) {
    const hide = smoothGroove((age - VAULT_SPEAKER_STOP_AT) / .82);
    const armSwing = Math.sin(Math.PI * hide);
    host.body.localToWorld(heldAt.set(-.08 - .51 * armSwing, .81 - .12 * hide, lerp(.45, -.43, hide)));
    speaker.position.lerp(heldAt, catchMix);
    speaker.rotation.z = lerp(speaker.rotation.z, -.12 - .76 * armSwing, catchMix);
    speaker.rotation.y = lerp(speaker.rotation.y, -.12 - 1.28 * hide, catchMix);
  }
  speaker.updateMatrixWorld(true);
  const grab = grabbing ? smoothGroove((age - .39) / .36) : 0;
  if (grab > 0) {
    for (const arm of host.arms) {
      speaker.localToWorld(gripAt.set(arm.side * .29, .37, .025));
      host.body.worldToLocal(gripAt);
      gripAt.lerp(arm.palm.position, 1 - grab);
      placeMcArm(host, arm, gripAt.x, gripAt.y, gripAt.z);
      orientMcHand(host, arm.palm, host.axis.set(-arm.side * .62, .79, 0).normalize(), -.28 * arm.side);
    }
  }
  if (!playing) return;

  speaker.localToWorld(coneAt.set(0, .278, .31));
  for (const [i, ring] of waves.entries()) {
    const age = beat + i * VAULT_BEAT;
    ring.visible = age < .78;
    ring.position.copy(coneAt);
    ring.position.z += .05 + age * .80;
    ring.rotation.y = speaker.rotation.y + .28;
    ring.scale.setScalar((.17 + age * .75) * volume);
    ring.material.opacity = .67 * (1 - smoothGroove(age / .78));
  }
  for (const [i, note] of notes.entries()) {
    const age = (beat + (i + 1) * VAULT_BEAT / 3) % VAULT_BEAT;
    const side = i === 1 ? -1 : 1;
    note.position.copy(coneAt);
    note.position.x += side * (.13 + age * (.62 + .29 * i));
    note.position.y += .24 + age * 1.12;
    note.position.z += .15 + age * .29;
    note.rotation.z = side * (.20 + .72 * age);
    note.scale.setScalar(volume * (.77 + .66 * age));
    note.children[0].material.opacity = smoothGroove(age / .07) * (1 - smoothGroove((age - .22) / .28));
  }
}

function poseVaultHost(host, props, shadow, cue, t, time, voice) {
  const { pose } = cue;
  for (const finger of props.fingers) finger.visible = pose === "disco";
  if (VAULT_DANCE_POSES.has(pose)) {
    poseVaultDance(host, shadow, cue, t, time, voice);
    for (const { eye } of host.eyes) eye.scale.y = .054;
    props.sweat.visible = false;
    props.hat.rotation.set(.08 * Math.cos(time * Math.PI / VAULT_BEAT), 0, -.23);
    return;
  }
  const notice = pose === "notice", startled = VAULT_SHOCK_POSES.has(pose), excuse = pose === "excuse";
  const puzzled = pose === "puzzled", eyesOpen = pose === "eyesOpen";
  const apology = pose === "apology", awkward = pose === "awkward";
  const grabbing = pose === "speakerRestart" || apology;
  const speakerAge = apology ? t + VAULT_APOLOGY_AT : t;
  const perk = pose === "perk", micCue = pose === "mic";
  const rush = apology ? smoothGroove(t / .10) * (1 - smoothGroove((t - .56) / .39)) : 0;
  const panic = excuse ? smoothGroove(t / .14) * (1 - smoothGroove((t - cue.length + .12) / .42)) : .54 * rush;
  const dash = grabbing ? smoothGroove((speakerAge - .26) / .46) : 0;
  const lunge = Math.sin(Math.PI * dash);
  const returnToCenter = apology ? smoothGroove((speakerAge - VAULT_SPEAKER_STOP_AT - .09) / .74) : 0;
  const carrying = dash * (1 - returnToCenter);
  const flail = t * Math.PI * 2 * 4.8;
  const settle = notice ? smoothGroove(t / .28) : 1;
  const hop = notice ? .15 * (1 - settle) : 0;
  const gotIt = perk ? Math.sin(Math.PI * clamp01(t / .58)) : 0;
  const headTilt = puzzled ? smoothGroove(t / .19) : eyesOpen ? 1 - .50 * smoothGroove(t / .30) : 0;
  host.actor.position.set(-.53 * carrying, hop + .32 * lunge, .33 - .22 * carrying);
  host.actor.scale.setScalar(.97);
  shadow.position.set(host.actor.position.x, -.018, host.actor.position.z - .079);
  shadow.scale.setScalar(.97);
  shadow.material.opacity = .62 - .40 * hop;

  host.actor.rotation.y = 0;
  host.body.position.set(0, .075 * gotIt + .033 * panic * Math.sin(flail * 1.21) - .13 * carrying, 0);
  host.body.rotation.set(.095 * panic - .20 * hop + .18 * rush + .24 * carrying, .12 * panic * Math.sin(flail * .81),
    startled ? -.10 : .28 * lunge + .08 * gotIt + .12 * panic * Math.cos(flail * .83));
  host.head.rotation.set(startled ? -.10 : awkward ? .18 : .10 * panic * (1 + Math.sin(flail * 1.16)) + .25 * rush,
    awkward ? -.19 : -.46 * (lunge + .45 * carrying) - .12 * headTilt + .36 * panic * Math.sin(flail * .77),
    -.32 * headTilt + .10 * gotIt + .13 * panic * Math.sin(flail * 1.27));

  for (const { hip, knee, foot, side } of host.legs) {
    hip.position.y = .809;
    hip.rotation.set(-(side < 0 ? .64 : .82) * (hop + .52 * lunge), 0, side * .11);
    knee.rotation.set(1.28 * hop + .60 * lunge, 0, 0);
    foot.rotation.set(.27 * hop, .11 * side, -hip.rotation.z);
  }

  const hatFix = micCue ? Math.sin(Math.PI * clamp01(t / .96)) : 0;
  const useMic = micCue ? smoothGroove((t - .66) / .70) : 0;
  const armsUp = notice ? 1 - settle : 0;
  placeMcArm(host, host.arms[0],
    lerp(-.35 - .16 * armsUp, -.155, useMic) - panic * (.18 + .12 * Math.sin(flail)),
    lerp(.86 + .61 * armsUp + .30 * Number(startled), 1.443, useMic) +
      panic * (.44 + .24 * Math.cos(flail)),
    lerp(.08 + .14 * armsUp, .36, useMic) + panic * (.20 + .10 * Math.sin(flail + .5)));
  const free = host.arms[1];
  let handX = .36 + .19 * armsUp, handY = .87 + .72 * armsUp, handZ = .09 + .12 * armsUp;
  handX += panic * (.19 + .13 * Math.cos(.91 * flail + 1.8)) - .16 * hatFix;
  handY += .44 * Number(startled) + panic * (.51 + .26 * Math.sin(.91 * flail + 1.8)) +
    1.04 * hatFix + .69 * gotIt + .09 * Number(awkward) + .52 * lunge;
  handZ += .30 * Number(startled) + panic * (.22 + .11 * Math.cos(.91 * flail + .5)) + .16 * hatFix;
  placeMcArm(host, free, handX, handY, handZ);
  free.open.visible = true;
  free.fist.visible = false;
  host.arms[0].mic.visible = useMic > .28;
  poseMcHands(host, useMic, .80, .14 * voice + .41 * panic * Math.sin(flail));
  const poseTime = startled ? time - Math.max(0, t - cue.length) : awkward ? time - t : time;
  animateMcDetails(host, poseTime, voice + (puzzled ? .21 * Math.sin(Math.PI * clamp01(t / .24)) : 0),
    startled ? .89 : .28 + .42 * gotIt + .29 * panic,
    .40 * hatFix + .43 * panic * Math.sin(flail), 0);
  if (notice || puzzled || eyesOpen || startled) {
    const opening = startled ? 1 : eyesOpen ? smoothGroove(t / .075) : 0;
    for (const { eye } of host.eyes) eye.scale.y = lerp(.054, 1.10, opening);
  }
  poseVaultSweat(host, props, t, panic);

  props.hat.rotation.set(-.07, 0, -.23 * (1 - smoothGroove(micCue ? t / .92 : 0)));
}

function createVaultPartyScene(overlay, host, card, student) {
  const canvas = document.createElement("canvas");
  canvas.className = "fr-party";
  canvas.setAttribute("aria-hidden", "true");
  const spotlight = document.createElement("div");
  spotlight.className = "fr-vault-spotlight";
  spotlight.setAttribute("aria-hidden", "true");
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 30);
  const renderCamera = camera.clone();
  const reveal = createVaultCardReveal(host, card);
  const trackedPoint = v3();
  const headOnScreen = v3();
  const revealOrigin = { x: .5, y: .45 };
  let stageZoom = 1;
  let stageOrigin = VAULT_SHOCK_ZOOM_ORIGIN;
  let handoff = false;
  const { front, label } = card.userData;
  const labelMesh = front.userData.label;
  const originalMap = front.material.map;
  const labelWasVisible = labelMesh.visible;
  let faceTexture;
  const stage = new THREE.Group();
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.35, .34),
    new THREE.MeshBasicMaterial({ map: V.tex.softShadow, color: 0x1b0b1a, transparent: true, depthWrite: false }));
  host.shadow.visible = false;
  stage.add(host.actor, shadow, card, vaultPedestalDepthMask());
  scene.add(stage, new THREE.HemisphereLight(0xffe4b8, 0x6959cf, 1.65));
  const key = new THREE.DirectionalLight(0xffd09d, 2);
  key.position.set(2, 4, 5);
  const rim = new THREE.DirectionalLight(0x9b7aff, 2);
  rim.position.set(-3, 2, -2);
  scene.add(key, rim);
  const props = { ...buildVaultPartyProps(host, stage), sweatAt: v3() };

  const palette = [0xffcd69, 0x9b79ff, 0x536eff, 0xe592ff, 0x6ee7ff];
  const mirror = new THREE.Mesh(new THREE.IcosahedronGeometry(.25, 2),
    new THREE.MeshStandardMaterial({ color: 0xd0caef, metalness: .42, roughness: .23, flatShading: true }));
  mirror.position.set(0, 3.00, -.09);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(.009, .009, .46),
    new THREE.MeshBasicMaterial({ color: 0xb8a7d4 }));
  shaft.position.y = .45;
  mirror.add(shaft);
  const dots = new THREE.Group();
  const dotGeometry = new THREE.OctahedronGeometry(.026);
  const lights = palette.map(color => new THREE.MeshBasicMaterial({ color }));
  for (let i = 0; i < 28; i++) dots.add(new THREE.Mesh(dotGeometry, lights[i % lights.length]));
  stage.add(mirror, dots);

  function resizeCardFace(width, height, pixelRatio) {
    if (handoff) return;
    const displayWidth = Math.max(width, height * FACE_W / FACE_H);
    const textureWidth = Math.min(renderer.capabilities.maxTextureSize, 4096,
      Math.max(2048, Math.ceil(displayWidth * pixelRatio * 1.12 / 256) * 256));
    if (faceTexture?.image.width === textureWidth) return;
    faceTexture?.dispose();
    const textureHeight = Math.round(textureWidth * FACE_H / FACE_W);
    const face = makeCanvas(textureWidth, textureHeight);
    drawFace(face.getContext("2d"), textureWidth, textureHeight, student, { label });
    faceTexture = canvasTex(face);
    renderer.initTexture(faceTexture);
    front.material.map = faceTexture;
    labelMesh.visible = false;
  }

  function restoreCardFace() {
    if (!faceTexture) return;
    front.material.map = originalMap;
    labelMesh.visible = labelWasVisible;
    faceTexture.dispose();
    faceTexture = null;
  }

  function renderStage() {
    // Apply the still's 2D pan and scale before rasterizing the 3D layer.
    const viewWidth = camera.right - camera.left;
    const viewHeight = camera.top - camera.bottom;
    const crop = 1 - 1 / stageZoom;
    renderCamera.left = camera.left + viewWidth * stageOrigin.x * crop;
    renderCamera.right = renderCamera.left + viewWidth / stageZoom;
    renderCamera.top = camera.top - viewHeight * stageOrigin.y * crop;
    renderCamera.bottom = renderCamera.top - viewHeight / stageZoom;
    renderCamera.updateProjectionMatrix();
    renderer.render(scene, renderCamera);
  }

  const draw = (cue, t, voice, opacity, time = t) => {
    const announcing = VAULT_ANNOUNCEMENT_POSES.has(cue.pose);
    const focus = cue.pose === "hero" ? ease.out(clamp01(t / cue.length)) : Number(announcing);
    const shocked = VAULT_SHOCK_POSES.has(cue.pose);
    const shockTime = t + (cue.pose === "startled" ? VAULT_SHOCK_LEAD : 0);
    const shock = shocked ? clamp01(shockTime / .10) : cue.pose === "excuse" ? 1 - smoothGroove(t / .24) : 0;
    const punchIn = cue.pose === "card" ? ease.out(clamp01(t / VAULT_CARD_RAISE_TIME)) : Number(cue.pose === "present");
    const heldFor = cue.pose === "card" ? t - VAULT_CARD_RAISE_TIME :
      cue.pose === "present" ? VAULT_CARD_LINE_TIME - VAULT_CARD_RAISE_TIME + t : 0;
    const follow = cue.pose === "roll" ? smoothGroove(t / cue.length) : Number(announcing && cue.pose !== "hero");
    const settle = cue.pose === "suspense" ? smoothGroove(t / cue.length) :
      Number(cue.pose === "card" || cue.pose === "present");
    const revealZoom = 1 + .30 * focus + .85 * follow + .07 * settle + .53 * punchIn;
    canvas.style.opacity = opacity;
    spotlight.style.opacity = focus;
    if (announcing) {
      reveal.draw(cue, t, voice, time, shadow);
      const cardZoom = 1.06 * Math.max((camera.right - camera.left) / (FACE_W * card.scale.x),
        (camera.top - camera.bottom) / (FACE_H * card.scale.y));
      const zoom = lerp(revealZoom, cardZoom, clamp01(heldFor / VAULT_CARD_HOLD_TIME) ** 1.8);
      host.body.localToWorld(trackedPoint.set(0, 1.12, .16)).lerp(card.position, punchIn).project(camera);
      const trackedX = .5 + .5 * trackedPoint.x;
      const trackedY = .5 - .5 * trackedPoint.y;
      const zoomTravel = Math.max(.27, zoom - 1);
      // Match the same screen-space transform on the still and on the 3D projection.
      revealOrigin.x = clamp01(trackedX + (trackedX - .50) / zoomTravel);
      revealOrigin.y = clamp01(trackedY + (trackedY - lerp(.45, .50, punchIn)) / zoomTravel);
      host.head.getWorldPosition(headOnScreen).project(camera);
      stageZoom = zoom;
      stageOrigin = revealOrigin;
      frontRowShock(0, stageZoom, false, stageOrigin);
      spotlight.style.setProperty("--fr-light-x", `${50 + 50 * headOnScreen.x}%`);
      spotlight.style.setProperty("--fr-light-y", `${56 - 50 * headOnScreen.y}%`);
    } else {
      stageZoom = shocked ? 1 + .19 * smoothGroove(shockTime / .80) : 1 + .19 * shock;
      stageOrigin = VAULT_SHOCK_ZOOM_ORIGIN;
      frontRowShock(shock, stageZoom, shocked, stageOrigin);
      poseVaultHost(host, props, shadow, cue, t, time, voice);
    }
    poseVaultSpeaker(host, props, cue, t, time);
    const musicOn = VAULT_DANCE_POSES.has(cue.pose);
    mirror.visible = dots.visible = musicOn;
    mirror.rotation.y = 3.2 * time;
    for (const [i, dot] of dots.children.entries()) {
      const phase = i * 2.39996 + 2.8 * time;
      const radius = .72 + (i % 7) * .25;
      dot.position.set(radius * Math.cos(phase), -.48 + (i % 11) * .32 + .11 * Math.sin(phase), .83 * Math.sin(phase));
      dot.scale.setScalar(.43 + .88 * Math.max(0, Math.sin(2 * phase + time)));
    }
    renderStage();
  };
  const resize = (width, height) => {
    if (width <= 0 || height <= 0) return;
    const pixelRatio = Math.min(devicePixelRatio, 2, renderer.capabilities.maxTextureSize / Math.max(width, height));
    if (renderer.getPixelRatio() !== pixelRatio) renderer.setPixelRatio(pixelRatio);
    renderer.setSize(width, height, false);
    resizeCardFace(width, height, pixelRatio);
    const viewWidth = 1280 * VAULT_PEDESTAL.units / VAULT_PEDESTAL.width;
    const viewHeight = viewWidth * height / width;
    camera.left = -viewWidth / 2;
    camera.right = viewWidth / 2;
    camera.top = viewHeight / 2;
    camera.bottom = -viewHeight / 2;
    camera.position.set((.5 - VAULT_PEDESTAL.x / 1280) * viewWidth, (VAULT_PEDESTAL.y / 720 - .5) * viewHeight, 8);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    renderCamera.position.copy(camera.position);
    renderStage();
  };
  overlay.prepend(spotlight);
  frontRowDom().renderLayer.append(canvas);
  const dispose = () => {
    canvas.remove();
    spotlight.remove();
    restoreCardFace();
    if (!handoff) dropCard(card);
    stage.add(host.actor);
    host.coat.material.map.dispose();
    disposeVaultPartyMeshes(stage);
    renderer.dispose();
    renderer.forceContextLoss();
  };
  return { canvas, draw, resize, dispose, contextLost: () => renderer.getContext().isContextLost(),
    take() {
      restoreCardFace();
      V.stage.add(card);
      card.visible = false;
      handoff = true;
      return { card };
    },
  };
}

function disposeVaultPartyMeshes(group) {
  const resources = new Set();
  group.traverse(object => {
    if (!object.isMesh) return;
    resources.add(object.geometry);
    resources.add(object.material);
  });
  for (const resource of resources) resource.dispose();
}

function prepareVaultParty(overlay, student) {
  const controller = new AbortController();
  const { ctx } = SND;
  const buffers = Array(VAULT_PARTY.length).fill(null);
  const music = { party: null, caught: null };
  let scene, loadError;
  VAULT_PARTY.forEach((cue, i) => {
    if (!cue.voice) return;
    decodeMcVoice(ctx, `media/vault/voice/${cue.voice}.wav`, controller.signal, cue.optional)
      .then(buffer => { buffers[i] = buffer; });
  });
  decodeMcVoice(ctx, "media/vault/voice/party-bgm.m4a", controller.signal, true)
    .then(buffer => { music.party = buffer; });
  decodeMcVoice(ctx, "media/vault/voice/caught-bgm.m4a", controller.signal, true)
    .then(buffer => { music.caught = buffer; });
  import("three/addons/utils/BufferGeometryUtils.js").then(({ mergeGeometries }) => {
    if (controller.signal.aborted) return;
    const host = buildMcModel(mergeGeometries);
    const card = pairCard(student, pairLabel(0), .64);
    try { scene = createVaultPartyScene(overlay, host, card, student); }
    catch (error) {
      dropCard(card);
      disposeVaultPartyMeshes(host.actor);
      throw error;
    }
    scene.resize(overlay.clientWidth, overlay.clientHeight);
    scene.draw(VAULT_PARTY[0], 0, 0, 0);
  }).catch(error => { loadError = error; });

  return {
    resize(width, height) { scene?.resize(width, height); },
    take() { return scene.take(); },
    begin() {
      if (!scene || loadError) return;
      try { scene.draw(VAULT_PARTY[0], 0, 0, 1); }
      catch (error) { loadError = error; }
    },
    async play(onName) {
      if (loadError) throw loadError;
      if (!scene || VAULT_PARTY.some((cue, i) => cue.voice && !cue.optional && !buffers[i]) || ctx.state !== "running") {
        throw new Error("司会者または音声の準備ができませんでした");
      }
      await playVaultParty(scene, ctx, buffers, music, onName);
    },
    dispose() {
      controller.abort();
      scene?.dispose();
    },
  };
}

async function playVaultParty(scene, ctx, buffers, music, onName) {
  let duration = 0;
  const timeline = VAULT_PARTY.map((cue, i) => {
    const start = duration;
    const buffer = buffers[i];
    const length = cue.optional ? Math.max(cue.length, buffer?.duration ?? 0) : buffer?.duration ?? cue.length;
    duration += length + (cue.gap ?? 0);
    const speaker = cue.voice === "man1" ? "名人" : cue.voice === "woman1" ? "女性" : "MC";
    return { ...cue, start, at: start, end: start + length, length, buffer, speaker };
  });
  const caughtAt = timeline.find(cue => cue.pose === "shock").start;
  const noticeAt = timeline.find(cue => cue.pose === "notice").start;
  const restartAt = timeline.find(cue => cue.pose === "speakerRestart").start;
  const excuseAt = timeline.find(cue => cue.pose === "excuse").start;
  const finalCue = timeline.at(-1);
  const subtitles = timeline.filter(cue => cue.text);
  const effects = {
    roll: vaultDrumRoll(ctx, timeline.find(cue => cue.pose === "roll").length),
    card: vaultRevealSound(ctx, timeline.find(cue => cue.pose === "card").buffer),
  };
  const lead = .025;
  const audioStart = ctx.currentTime + lead;
  const start = performance.now() + lead * 1000;
  const sounds = [];
  let frame, deadline, nameShown = false;
  const showName = () => {
    if (!nameShown) onName();
    nameShown = true;
  };
  try {
    const partyTrack = music.party || vaultPartyMusic(ctx, noticeAt + VAULT_BEAT + 1);
    const looping = Boolean(music.party);
    sounds.push(playSfxBuffer(partyTrack, {
      at: audioStart, vol: .63, pan: -.17, loop: looping, duration: noticeAt,
    }));
    // Resume on a downbeat so the first cone hit lands with the music.
    const offset = VAULT_DOWNBEAT + Math.floor((noticeAt - VAULT_DOWNBEAT) / VAULT_BEAT) * VAULT_BEAT;
    const speakerStart = audioStart + restartAt + VAULT_SPEAKER_RESTART_AT;
    const apologyStart = audioStart + restartAt + VAULT_APOLOGY_AT;
    const speakerStop = audioStart + restartAt + VAULT_SPEAKER_STOP_AT;
    const restart = playSfxBuffer(partyTrack, { at: speakerStart, vol: 1.34, pan: -.17, loop: looping,
      offset: offset % partyTrack.duration, duration: speakerStop - speakerStart + .012 });
    const gain = restart.gain.value;
    restart.gain.setValueAtTime(gain, apologyStart - .025);
    restart.gain.linearRampToValueAtTime(gain * .40, apologyStart + .085);
    restart.gain.setValueAtTime(gain * .40, speakerStop - .072);
    restart.gain.linearRampToValueAtTime(0, speakerStop + .008);
    sounds.push(restart);
    if (music.caught) {
      const fade = .68;
      // 元音源の頭にある無音を飛ばし、最初の音を目が合う瞬間に重ねる。
      const offset = .73;
      const reaction = playSfxBuffer(music.caught,
        { at: audioStart + caughtAt, vol: .66, offset, duration: excuseAt - caughtAt + fade });
      sounds.push(reaction);
      reaction.gain.setValueAtTime(reaction.gain.value, audioStart + excuseAt);
      reaction.gain.linearRampToValueAtTime(0, audioStart + excuseAt + fade);
    }
    for (const cue of timeline) {
      const at = audioStart + cue.start;
      const effect = effects[cue.pose];
      if (effect) sounds.push(playSfxBuffer(effect, { at, vol: cue.pose === "card" ? 1 : .88 }));
      if (cue.buffer && cue.pose !== "card") sounds.push(playSfxBuffer(cue.buffer, { at, vol: 1.08 }));
    }
    await new Promise((resolve, reject) => {
      const tick = now => {
        try {
          if (scene.contextLost()) throw new Error("司会者の WebGL 描画が中断されました");
          const time = Math.max(0, (now - start) / 1000);
          if (time >= duration) { resolve(); return; }
          const cue = timeline.findLast(item => item.start <= time);
          const age = time - cue.start;
          const subtitleIndex = subtitles.findLastIndex(item => item.at <= time);
          frontRowSubtitle(subtitles[subtitleIndex], time, subtitles[subtitleIndex - 1]);
          const talk = cue.buffer && cue.voice?.startsWith("mc") && age < cue.buffer.duration;
          const voice = talk ? vaultPartyVoiceLevel(cue.buffer, age) : 0;
          scene.draw(cue, age, voice, 1, time);
          if (cue.pose === "card" && age >= .73) showName();
          frame = requestAnimationFrame(tick);
        } catch (error) { reject(error); }
      };
      deadline = setTimeout(resolve, (duration + lead) * 1000);
      tick(performance.now());
    });
    scene.draw(finalCue, finalCue.length, 0, 1, duration);
    showName();
  } finally {
    cancelAnimationFrame(frame);
    clearTimeout(deadline);
    for (const sound of sounds) sound?.stop(0);
  }
}

function vaultPartyVoiceLevel(buffer, age) {
  const samples = buffer.getChannelData(0);
  const from = Math.floor(age * buffer.sampleRate);
  const to = Math.min(samples.length, from + Math.ceil(buffer.sampleRate * .023));
  let power = 0, count = 0;
  for (let i = from; i < to; i += 8) {
    power += samples[i] ** 2;
    count++;
  }
  return count ? Math.min(1, 6 * Math.sqrt(power / count)) : 0;
}
