"use strict";

// Cat life の低音の立ち上がりに合わせた120 BPMの拍。
const VAULT_BEAT = .50;
const VAULT_DOWNBEAT = .32;
const VAULT_DANCE_POSES = new Set(["peek", "escape", "step", "disco", "pivot", "sideSteps", "orbit", "mount", "platformDance"]);
// Facing angles keep the MC visible from the vault entrance.
const VAULT_FACE_LEFT = -.68;
const VAULT_FACE_RIGHT = .68;

function vaultDanceJump(phase, height) {
  const preparation = smoothGroove(phase / .18);
  const flight = clamp01((phase - .18) / .64);
  const recovery = clamp01((phase - .82) / .18);
  let stretch;
  if (phase < .18) stretch = 1 - .25 * preparation;
  else if (phase < .82) {
    stretch = .75 + .49 * smoothGroove(flight / .12) - .24 * smoothGroove((flight - .12) / .54) -
      .16 * smoothGroove((flight - .72) / .28);
  } else stretch = .82 - .10 * Math.sin(2 * Math.PI * recovery) + .18 * recovery;
  return { flight, lift: 4 * height * flight * (1 - flight), stretch };
}

function vaultDancePosition(pose, t, duration) {
  const p = clamp01(t / duration);
  const step = Math.sin(t * Math.PI / VAULT_BEAT);
  const beat = (t % VAULT_BEAT) / VAULT_BEAT;
  const jump = (pose === "escape" || pose === "mount") ? vaultDanceJump(p, pose === "escape" ? .83 : .68) :
    pose === "platformDance" ? vaultDanceJump(beat, .60) : { flight: 0, lift: 0, stretch: 1 };
  const { flight } = jump;
  let x = 0, floor = 0, z = .33, yaw = VAULT_FACE_LEFT, lean = 0, stepWeight = 0;
  if (pose === "peek") {
    floor = -1.76;
    z = -1.82;
    jump.lift = .80 * smoothGroove((t - .12) / .26) - .22 * smoothGroove((t - .64) / .18);
    jump.stretch = .90 + .15 * smoothGroove(t / .34);
  } else if (pose === "escape") {
    x = -1.54 * smoothGroove(flight);
    floor = lerp(-1.76, -2.43, flight);
    z = lerp(-1.82, .87, smoothGroove(flight));
    yaw -= .23 * Math.sin(Math.PI * flight);
    lean = .16 * Math.sin(Math.PI * flight);
    jump.lift += .58 * (1 - smoothGroove(p / .18));
  } else if (pose === "step") {
    x = -1.54 - .43 * step;
    floor = -2.43;
    z = .87;
    yaw = lerp(VAULT_FACE_LEFT, 0, smoothGroove(t / .22));
    stepWeight = .68;
  } else if (pose === "disco") {
    x = lerp(-1.54, .93, p);
    floor = -2.43;
    z = .87;
    yaw = lerp(0, VAULT_FACE_RIGHT, smoothGroove(t / .26)) + .11 * Math.abs(step);
    stepWeight = .58;
  } else if (pose === "pivot") {
    x = lerp(.93, 1.58, smoothGroove(p / .56));
    floor = -2.43;
    z = .87;
    yaw = lerp(VAULT_FACE_RIGHT, VAULT_FACE_LEFT, smoothGroove((p - .57) / .30));
    jump.stretch = 1 + .16 * Math.sin(Math.PI * p);
    jump.lift = .13 * Math.sin(Math.PI * p);
  } else if (pose === "sideSteps") {
    x = lerp(1.58, -1.66, p);
    floor = lerp(-2.43, -2.18, p);
    z = lerp(.87, .03, p);
    yaw = lerp(VAULT_FACE_LEFT, 0, smoothGroove((p - .72) / .28));
    lean = -.09;
    stepWeight = .55;
  } else if (pose === "orbit") {
    x = -1.66 * Math.cos(Math.PI * p);
    z = -1.83 * Math.sin(Math.PI * p);
    floor = -2.18 - .24 * z;
    yaw = lerp(0, VAULT_FACE_RIGHT, smoothGroove(p / .34));
    lean = .25;
    stepWeight = 1;
  } else if (pose === "mount") {
    x = 1.66 * (1 - smoothGroove(flight));
    z = lerp(0, .33, flight);
    floor = lerp(-2.18, 0, smoothGroove(flight));
    yaw = lerp(lerp(VAULT_FACE_RIGHT, VAULT_FACE_LEFT, smoothGroove(p / .18)),
      0, smoothGroove((p - .59) / .41));
    lean = .18 * Math.sin(Math.PI * flight);
  } else {
    yaw = .24 * step * (1 - smoothGroove((p - .78) / .22));
  }
  const depthScale = clamp01((z + 1.82) / 2.69);
  const scale = pose === "mount" ? lerp(.89, .97, flight) : pose === "platformDance" ? .97 : lerp(.66, 1.04, depthScale);
  return { x, floor, z, yaw, lean, step, beat, stepWeight, scale, ...jump };
}

function poseVaultSteps(host, pose, t, duration, p) {
  const strideTime = pose === "step" ? .50 : pose === "sideSteps" ? .39 : .36;
  const point = (out, side, time) => {
    const foot = vaultDancePosition(pose, clamp01(time / duration) * duration, duration);
    out.set(side * .20 * foot.scale, .13 * foot.scale, .05 * foot.scale)
      .applyAxisAngle(host.up, foot.yaw).add(v3(foot.x, foot.floor, foot.z));
  };
  let hipHeight = .77;
  for (const leg of host.legs) {
    const offset = leg.side > 0 ? strideTime * .5 : 0;
    const count = (t + offset) / strideTime;
    const last = Math.floor(count) * strideTime - offset;
    const swing = clamp01((count % 1 - .53) / .47);
    point(leg.ankle, leg.side, last + strideTime * .26);
    if (swing > 0) point(host.elbow, leg.side, last + strideTime * 1.26);
    if (swing > 0) leg.ankle.lerp(host.elbow, smoothGroove(swing));
    leg.ankle.y += .17 * p.scale * Math.sin(Math.PI * swing);
    host.actor.worldToLocal(leg.ankle);
    leg.footYaw = .07 * leg.side;
    leg.footPitch = .23 * Math.sin(2 * Math.PI * swing);
    const span = Math.hypot(leg.ankle.x - leg.hip.position.x, leg.ankle.z);
    hipHeight = Math.min(hipHeight, leg.ankle.y + Math.sqrt(Math.max(.09, .65 ** 2 - span ** 2)));
  }
  for (const leg of host.legs) placeMcLeg(host, leg, hipHeight);
}

function poseVaultDance(host, shadow, cue, t, time, voice) {
  const { pose } = cue;
  const p = vaultDancePosition(pose, t, cue.length + (cue.gap ?? 0));
  const { step, beat, stepWeight, stretch, scale, flight } = p;
  const bounce = stepWeight * .10 * Math.sin(Math.PI * beat);
  host.actor.position.set(p.x, p.floor + p.lift + bounce, p.z);
  host.actor.rotation.y = p.yaw;
  const width = scale / Math.sqrt(stretch);
  host.actor.scale.set(width, scale * stretch, width);
  shadow.position.set(p.x, p.floor - .018, p.z - .079);
  shadow.scale.setScalar(scale);
  shadow.material.opacity = .61 - .40 * clamp01(p.lift + bounce);

  const spring = Math.sin(Math.PI * flight);
  host.body.position.y = -.085 * (1 - stretch) + .047 * stepWeight * Math.abs(step);
  host.body.rotation.set(p.lean - .14 * spring, .13 * stepWeight * step, -.12 * stepWeight * step);
  host.head.rotation.set(.04 - .12 * spring, .13 * stepWeight * step, .08 * stepWeight * step);
  for (const { hip, knee, foot, side } of host.legs) {
    const stride = step * side * stepWeight;
    const airborne = spring * (side < 0 ? .72 : 1);
    hip.position.y = .809 + .10 * Math.max(0, stride);
    hip.rotation.set(-.64 * stride - .50 * airborne, 0, side * .11);
    knee.rotation.set(.86 * Math.max(0, stride) + .78 * airborne + .54 * Math.max(0, 1 - stretch), 0, 0);
    foot.rotation.set(-.27 * stride + .17 * airborne, .09 * side, -hip.rotation.z);
  }
  if (stepWeight) poseVaultSteps(host, pose, t, cue.length + (cue.gap ?? 0), p);

  const clap = pose === "step" ? Math.max(0, Math.cos(beat * 2 * Math.PI)) ** 6 : 0;
  const discoUp = .5 + .5 * Math.cos(t * Math.PI / VAULT_BEAT);
  for (const arm of host.arms) {
    const { side } = arm;
    const stride = step * side;
    let x = side * (.39 + .17 * spring), y = 1.00 + .63 * spring - .16 * stride * stepWeight;
    let z = .10 - .29 * stride * stepWeight + .12 * spring;
    if (pose === "step") {
      x = side * lerp(.53, .038, clap);
      y = lerp(1.23 + .12 * stride, 1.34, clap);
      z = lerp(.20, .42, clap);
    } else if (pose === "disco") {
      const up = side > 0 ? discoUp : 1 - discoUp;
      x = side * lerp(.44, .68, up);
      y = lerp(.88, 1.68, up);
      z = .16 + .15 * up;
    } else if (pose === "pivot") {
      x = side * (.32 + .14 * Math.cos(2 * Math.PI * t));
      y = 1.26 + .21 * Math.sin(2 * Math.PI * t + side * .56);
      z = .31 + side * .08 + .11 * Math.cos(2 * Math.PI * t + side);
    }
    placeMcArm(host, arm, x, y, z);
  }
  host.arms[0].mic.visible = false;
  host.arms[1].open.visible = pose !== "orbit";
  host.arms[1].fist.visible = pose === "orbit";
  poseMcHands(host, 0, clap * .82 + (pose === "disco" ? .57 : 0), .65 * step * stepWeight);
  if (pose === "disco") {
    for (const { palm, side } of host.arms) {
      const up = side > 0 ? discoUp : 1 - discoUp;
      host.axis.set(side * .68, lerp(-.85, .93, up), .10).normalize();
      orientMcHand(host, palm, host.axis, side * .16);
    }
  }
  animateMcDetails(host, time, voice, .42 + .25 * spring, .61 * step * stepWeight + .42 * spring, 0);
}
