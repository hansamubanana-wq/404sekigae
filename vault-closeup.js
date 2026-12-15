"use strict";

const VAULT_DESCEND_END = .84;
const VAULT_WALK_END = VAULT_DESCEND_END + 1.60;
const VAULT_PICKUP_AT = VAULT_WALK_END + .30;
const VAULT_STAND_TIME = .72;
const VAULT_RETURN_AT = VAULT_PICKUP_AT + VAULT_STAND_TIME;
const VAULT_CLIMB_AT = VAULT_RETURN_AT + .61;
const VAULT_CLIMB_END = VAULT_CLIMB_AT + .91;
const VAULT_ROLL_LENGTH = VAULT_CLIMB_END + .27;
const VAULT_CARD_RAISE_TIME = .26;
const VAULT_CARD_LINE_TIME = .97;
const VAULT_CARD_HOLD_TIME = 3.05;
const VAULT_ANNOUNCEMENT_POSES = new Set(["hero", "roll", "suspense", "card", "present"]);

function createVaultCardReveal(host, card) {
  const floorY = -1.73;
  const actorX = 1.81, actorZ = .63;
  const stored = v3(actorX, floorY + .033, 1.21);
  const carried = v3();
  const grips = [v3(), v3()];
  const handDirection = v3();
  const cardScale = .62;
  const platformZ = .33;
  const landingX = 1.22, landingZ = .12;
  const climbX = .13;
  const steps = [
    [[0, 1.04, .16], [.57, 1.38, .43], [1.17, 1.58, .60], [1.56, actorX - .19, .68]],
    [[0, 1.42, .11], [.31, 1.60, .33], [.89, 1.86, .51], [1.43, actorX + .20, .64]],
  ];

  function restCard() {
    card.position.copy(stored);
    card.rotation.set(1.22, Math.PI, 0, "YXZ");
    card.scale.setScalar(cardScale);
  }
  restCard();

  function draw(cue, t, voice, time, shadow) {
    const hero = cue.pose === "hero";
    const rolling = cue.pose === "roll";
    const reveal = cue.pose === "card";
    const walk = rolling ? Math.min(t, VAULT_WALK_END) : VAULT_WALK_END;
    const lift = rolling ? smoothGroove((t - VAULT_PICKUP_AT) / VAULT_STAND_TIME) : 1;
    const crouch = rolling ? smoothGroove((t - VAULT_WALK_END) / (VAULT_PICKUP_AT - VAULT_WALK_END)) * (1 - lift) : 0;
    const uncover = reveal ? ease.out(clamp01(t / VAULT_CARD_RAISE_TIME)) : Number(cue.pose === "present");
    const floorWalk = Math.max(0, walk - VAULT_DESCEND_END);
    const hop = clamp01((walk - .14) / (VAULT_DESCEND_END - .14));
    const approach = smoothGroove(floorWalk / (VAULT_WALK_END - VAULT_DESCEND_END));
    const landing = Math.sin(Math.PI * clamp01(floorWalk / .30));
    const strideMix = smoothGroove(floorWalk / .22) * (1 - smoothGroove((walk - VAULT_WALK_END + .27) / .27));
    const returning = rolling ? clamp01((t - VAULT_RETURN_AT) / (VAULT_CLIMB_AT - VAULT_RETURN_AT)) : 1;
    const climb = rolling ? clamp01((t - VAULT_CLIMB_AT) / (VAULT_CLIMB_END - VAULT_CLIMB_AT)) : 1;
    const stepUp = smoothGroove((climb - .14) / .70);
    const travelBack = smoothGroove(returning);
    const returnStride = Math.sin(2 * Math.PI * returning) * Math.sin(Math.PI * returning);
    const plant = Math.sin(Math.PI * clamp01(climb / .26));
    const landOnTop = Math.sin(Math.PI * clamp01((climb - .81) / .19));
    const stride = Math.sin(floorWalk * Math.PI / .29) * strideMix - .68 * returnStride;
    const facing = lerp(1.40, .84, approach) * smoothGroove(walk / .32) *
      (1 - smoothGroove((walk - VAULT_WALK_END + .38) / .38));
    const leavePedestal = smoothGroove(hop / .80);
    const x = lerp(lerp(lerp(landingX * leavePedestal, actorX, approach), landingX, travelBack), climbX, stepUp);
    const z = lerp(lerp(lerp(platformZ, landingZ, leavePedestal), actorZ, approach), platformZ, travelBack);
    const fallProgress = smoothGroove((hop - .33) / .67);
    const groundY = lerp(floorY * fallProgress, 0, stepUp);
    const actorY = groundY + .27 * Math.sin(Math.PI * hop) + .23 * Math.sin(Math.PI * stepUp) -
      .040 * landing - .070 * plant - .025 * landOnTop + .025 * Math.abs(stride);
    const bend = 1.17 * crouch;
    const hipDrop = .48 * crouch + .12 * landing + .12 * plant + .065 * landOnTop;
    const climbFacing = -.62 * smoothGroove(returning / .55) * (1 - smoothGroove((climb - .57) / .43));
    const [mic, free] = host.arms;
    if (hero) {
      // Keep the stage and the pose established by the previous line.
      restCard();
      const gesture = Math.sin(Math.PI * clamp01(t / 1.2));
      placeMcArm(host, free, .37 + .21 * gesture, .91 + .35 * gesture, .12 + .18 * gesture);
      poseMcHands(host, 1, .74, voice * .14);
      animateMcDetails(host, time, voice, .43, .22, 0);
      return;
    }
    host.actor.position.set(x, actorY, z);
    const scale = lerp(lerp(.97, 1.06, leavePedestal), .97, stepUp);
    host.actor.scale.setScalar(scale);
    host.actor.rotation.set(0, facing + climbFacing, 0);
    // Keep the jacket over the hips as the torso bends to reach the card.
    const pitch = bend + .08 * strideMix + .14 * landing + .24 * plant + .12 * Math.sin(Math.PI * stepUp);
    host.body.position.set(0, .79 * (1 - Math.cos(pitch)) - hipDrop + .013 * Math.sin(time * 3) * (1 - crouch),
      -.79 * Math.sin(pitch) + .07 * crouch);
    host.body.rotation.set(pitch, -.075 * stride, .055 * stride);
    host.head.rotation.set(.08 + .24 * crouch - .14 * uncover, -.14 * stride, -.028 * (1 - crouch));
    host.actor.updateMatrixWorld();
    shadow.position.set(x, groundY - .018, z - .079);
    shadow.scale.setScalar(scale);
    shadow.material.opacity = .60 - .35 * Math.max(Math.sin(hop * Math.PI), Math.sin(stepUp * Math.PI));

    host.legs.forEach((leg, i) => {
      if (walk < VAULT_DESCEND_END) {
        const tuck = Math.sin(hop * Math.PI);
        leg.ankle.set(leg.side * .19, .155 + .31 * tuck, .05 + (.16 + leg.side * .08) * tuck);
      } else if (returning > 0) {
        const step = smoothGroove((returning - i * .39) / .61);
        const floorX = landingX + leg.side * .18;
        const stepX = lerp(actorX + leg.side * .19, floorX, step);
        const stepZ = lerp(actorZ, platformZ, step);
        const swing = clamp01((climb - (i ? .26 : .10)) / (i ? .62 : .50));
        const plantOnTop = smoothGroove(swing);
        leg.ankle.set(lerp(stepX, climbX + leg.side * .19, plantOnTop),
          lerp(floorY + .165, .155, plantOnTop) + .16 * Math.sin(Math.PI * step) + .52 * Math.sin(Math.PI * swing),
          lerp(stepZ, platformZ + .05, plantOnTop));
        host.actor.worldToLocal(leg.ankle);
      } else {
        const marks = steps[i];
        const next = marks.findIndex(([at]) => floorWalk < at);
        const planted = marks[next < 0 ? marks.length - 1 : next - 1];
        const target = marks[next] ?? planted;
        const swingTime = Math.min(.27, target[0] - planted[0]);
        const phase = next < 0 ? 0 : clamp01((floorWalk - target[0] + swingTime) / swingTime);
        const swing = smoothGroove(phase);
        leg.ankle.set(lerp(planted[1], target[1], swing), floorY + .165 + .16 * Math.sin(Math.PI * phase),
          lerp(planted[2], target[2], swing));
        host.actor.worldToLocal(leg.ankle);
      }
      leg.footYaw = -.56 * facing;
      leg.footPitch = .18 * Math.sin(Math.PI * hop);
      const span = Math.hypot(leg.ankle.x - leg.hip.position.x, leg.ankle.z);
      const reach = Math.sqrt(Math.max(0, .658 ** 2 - span ** 2));
      placeMcLeg(host, leg, Math.min(.794 - hipDrop, leg.ankle.y + reach));
    });

    host.body.localToWorld(carried.set(0, lerp(1.04, 1.43, uncover), lerp(.37, .45, uncover)));
    card.position.copy(stored).lerp(carried, lift);
    card.rotation.set(1.22 * (1 - lift), Math.PI * (1 - uncover) + climbFacing, 0, "YXZ");
    card.updateWorldMatrix(true, false);
    const reachAt = VAULT_WALK_END + .07;
    const grip = rolling ? smoothGroove((t - reachAt) / (VAULT_PICKUP_AT - reachAt)) : 1;
    const stowMic = rolling ? smoothGroove(t / .19) : 1;
    mic.mic.visible = stowMic < .94;
    if (grip > 0) {
      for (const [i, point] of grips.entries()) {
        point.set(i ? FACE_W * .47 : -FACE_W * .47, 0, 0).applyMatrix4(card.matrixWorld);
        host.body.worldToLocal(point);
      }
      if (grips[0].x > grips[1].x) grips.reverse();
    }
    const fall = Math.sin(hop * Math.PI);
    for (const [i, arm] of host.arms.entries()) {
      const x = lerp(i ? .37 : -.155, arm.side * (.38 + .15 * fall), stowMic);
      const y = lerp(i ? .91 : 1.443, .89 + .13 * stride * arm.side + .44 * fall, stowMic);
      const z = lerp(i ? .12 : .36, .12 - .25 * stride * arm.side + .09 * fall, stowMic);
      const point = grips[i];
      placeMcArm(host, arm, lerp(x, point.x, grip), lerp(y, point.y, grip), lerp(z, point.z, grip));
    }
    free.open.visible = true;
    free.fist.visible = false;
    poseMcHands(host, 1 - stowMic, grip, .15 * voice);
    if (grip > 0) {
      for (const arm of host.arms) {
        orientMcHand(host, arm.palm, handDirection.set(-arm.side * .42, .89, .20).normalize(), -.26 * arm.side);
      }
    }
    animateMcDetails(host, time, voice, .32 + .41 * uncover, 0, -.27);
  }
  return { draw };
}

