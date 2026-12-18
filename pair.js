"use strict";
/* =========================================================
   2人ずつの発表
   1回の発表 = 登場 (2人の名前を画面の真ん中に大きく出す)
             → 少し見せる
             → 移動 (それぞれの席へ。カメラや3D空間を使う)
   登場と移動はそれぞれ山札から選ぶので、組み合わせが毎回変わる
   list = [{ s: 生徒, key: 席 }, ...] (1〜2人)
   ========================================================= */

/* ---------------- 道具 ---------------- */
const seatW = key => { const { x, z } = seatXZ(key); return v3(x, PLATE_Y, z); };
const toLocal = w => V.stage.worldToLocal(w.clone());

// カメラを自由に動かす (終わったら camHome で元の位置へ)
const CAM = { pos: null, quat: null };
function camPoseLook(pos, look) {
  const m = new THREE.Matrix4().lookAt(pos, look, v3(0, 1, 0));
  return { pos: pos.clone(), quat: new THREE.Quaternion().setFromRotationMatrix(m) };
}
function camGo(pose, ms, e = ease.inOut) {
  if (!V.camRig) {
    CAM.pos = V.camera.position.clone();
    CAM.quat = V.camera.quaternion.clone();
    V.camRig = () => { V.camera.position.copy(CAM.pos); V.camera.quaternion.copy(CAM.quat); };
  }
  if (ms === 0) {
    CAM.pos.copy(pose.pos);
    CAM.quat.copy(pose.quat);
    V.camRig();
    return Promise.resolve();
  }
  const from = { pos: CAM.pos.clone(), quat: CAM.quat.clone() };
  return tween(ms, t => { CAM.pos.lerpVectors(from.pos, pose.pos, t); CAM.quat.slerpQuaternions(from.quat, pose.quat, t); }, e);
}
function camHome(ms = 700) {
  if (!V.camRig) return Promise.resolve();
  return camGo({ pos: V.homePos.clone().add(V.camOffset), quat: V.homeQuat.clone() }, ms).then(() => { V.camRig = null; });
}

// 名前カード (表に名前、裏に「?」)。setFace で別の名前に描き直せる
const pairCardPool = [];

function buildPairCard() {
  const src = V.card;
  const g = new THREE.Group();
  const body = new THREE.Mesh(src.body.geometry, src.body.material.clone());
  const rim = new THREE.Mesh(src.rim.geometry, new THREE.MeshBasicMaterial({ transparent: true }));
  const front = makeCardFront(src.front.geometry);
  front.position.z = .034;
  g.userData.front = front;
  const back = new THREE.Mesh(src.back.geometry, new THREE.MeshBasicMaterial({ map: V.tex.back, transparent: true }));
  back.rotation.y = Math.PI;
  back.position.z = -.034;
  g.add(body, rim, front, back);
  g.userData.setFace = st => {
    setCardFront(front, st, g.userData.label);
    rim.material.color.setHex(HEX[st.gender]).multiplyScalar(1.7);
  };
  return g;
}

function pairCard(s, label, k) {
  const g = pairCardPool.pop() || buildPairCard();
  g.userData.label = label;
  g.userData.setFace(s);
  g.position.set(0, 0, 0);
  g.rotation.set(0, 0, 0);
  g.scale.setScalar(k);
  g.visible = true;
  setGroupOpacity(g, 1);
  V.stage.add(g);
  return g;
}
function dropCard(g) {
  if (!g.parent) return;
  g.removeFromParent();
  pairCardPool.push(g);
}
// カードを消して、席に名前を入れる
async function landCard(g, s, key, style = "pop") {
  dropCard(g);
  await land(s, key, style);
}
function setGroupOpacity(g, a) {
  g.traverse(o => { if (o.material) { o.material.transparent = true; o.material.opacity = a; } });
}

// 2枚並べるときの大きさと位置
function pairLayout(n) {
  if (n < 2) return { k: V.heroK, xs: [0] };
  const k = Math.min(V.heroK * .64, V.visW * .37 / FACE_W);
  return { k, xs: [-FACE_W * k * .6, FACE_W * k * .6] };
}

function popIn(g, k, ms = 450) {
  g.visible = true;
  return tween(ms, t => g.scale.setScalar(Math.max(.01, k * t)), ease.back);
}
function revealBurst(g, s) {
  boostGroove(850, .32);
  protectGrooveNames(1600);
  burst(g.position.clone().add(v3(0, 0, .3)), [hdr(HEX[s.gender], 3), hdr(HEX.gold, 3), hdr(0xffffff, 2.5)], 120, 4);
}

async function animateSeatReplay(moves, assign) {
  const flights = moves.map(({ s, from, key }) => {
    const start = plateLocal(from), end = plateLocal(key);
    const control = start.clone().lerp(end, .5);
    const dx = end.x - start.x, dz = end.z - start.z;
    const bend = .9 / (Math.hypot(dx, dz) || 1);
    control.x += dz * bend;
    control.y += 2.2;
    control.z -= dx * bend;
    const card = pairCard(s, "", 1);
    const tint = hdr(HEX[s.gender], 1.8);
    card.position.copy(start);
    card.visible = false;
    return { card, key, curve: new THREE.QuadraticBezierCurve3(start, control, end), tint, spark: -1 };
  });
  try {
    for (const { from } of moves) {
      hidden.add(from);
      seatLook(from);
    }
    sfx("switch");
    await Promise.all(moves.map(({ from }) => flipPlate(from, true, 270)));
    for (const { card } of flights) card.visible = true;
    await tween(950, t => {
      for (const flight of flights) {
        const { card, curve } = flight;
        curve.getPoint(t, card.position);
        card.rotation.z = Math.sin(Math.PI * t) * .22;
        sparkOnRoute(flight, t);
      }
    }, ease.inOut);
    assign();
    for (const { card, key, tint } of flights) {
      hidden.delete(key);
      seatLook(key);
      protectGrooveName(key);
      burst(card.position, tint, 26, 1.6, { life: .6, size: .045 });
      dropCard(card);
    }
    sfx("land", { vol: .7 });
    await Promise.all(flights.map(({ key }) => flipPlate(key, false, 320)));
  } finally {
    flights.forEach(({ card }) => dropCard(card));
  }
}

// 新しい演出は少数の小道具と既存の火花バッファを共有する。
function showRingRig() {
  const group = new THREE.Group();
  const geometry = new THREE.TorusGeometry(1, .045, 8, 48);
  for (const color of [0x38bdf8, 0xf0abfc, 0xfbbf24]) {
    const material = new THREE.MeshBasicMaterial({
      color: hdr(color, 2.2), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    group.add(new THREE.Mesh(geometry, material));
  }
  return group;
}

function showCrystalRig() {
  const group = new THREE.Group();
  const geometry = new THREE.OctahedronGeometry(.58);
  const edges = new THREE.EdgesGeometry(geometry);
  for (const color of [0x38bdf8, 0xe879f9, 0xfbbf24]) {
    const crystal = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({
      color, emissive: color, emissiveIntensity: .34, roughness: .24, metalness: .45,
    }));
    crystal.add(new THREE.LineSegments(edges, new THREE.LineBasicMaterial({
      color: hdr(color, 2.5), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    })));
    group.add(crystal);
  }
  group.userData.reset = () => group.children.forEach(crystal => { crystal.visible = true; });
  return group;
}

function showConstellation() {
  const shape = new THREE.IcosahedronGeometry(1);
  const lines = new THREE.LineSegments(new THREE.EdgesGeometry(shape), new THREE.LineBasicMaterial({
    color: hdr(0x93c5fd, 2.6), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  const stars = new THREE.Points(shape, new THREE.PointsMaterial({
    color: hdr(0xffe5a3, 2.5), map: V.tex.glow, size: .16, transparent: true,
    depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  const group = new THREE.Group();
  group.add(lines, stars);
  return group;
}

const ROUTE_POINTS = 25;
function showLightRails() {
  const group = new THREE.Group();
  for (let i = 0; i < 2; i++) {
    const geometry = new THREE.BufferGeometry();
    const positions = new THREE.BufferAttribute(new Float32Array(ROUTE_POINTS * 3), 3).setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute("position", positions);
    const line = new THREE.Line(geometry, new THREE.LineBasicMaterial({
      color: hdr(0xffffff, 2), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    line.frustumCulled = false;
    group.add(line);
  }
  group.userData.reset = () => group.children.forEach(line => { line.visible = true; });
  return group;
}

function sparkOnRoute(flight, t) {
  const step = Math.floor(t * 16);
  if (step === flight.spark) return;
  flight.spark = step;
  burst(flight.card.position, flight.tint, 3, .8, { life: .65, size: .06, grav: -.2 });
}

async function travelShowRoute(list, cards, duration, move) {
  const flights = cards.map((card, i) => ({
    card, from: card.position.clone(), to: plateLocal(list[i].key), size: card.scale.x,
    tint: hdr(HEX[list[i].s.gender], 2.2), spark: -1,
  }));
  sfx("whoosh", { vol: .75 });
  await directorBeatTween(duration, t => {
    flights.forEach((flight, i) => {
      move(flight, t, i);
      flight.card.scale.setScalar(lerp(flight.size, 1, t));
      sparkOnRoute(flight, t);
    });
  }, ease.inOut);
  await Promise.all(list.map(({ s, key }, i) => landCard(cards[i], s, key)));
}

function showParallax(direction) {
  const offset = v3(direction * .72, .42, .15).applyQuaternion(V.homeQuat);
  return camGo(camPoseLook(V.homePos.clone().add(offset), V.stage.position), 850);
}

function buildFrontImpactRings() {
  const rig = new THREE.Group();
  const geometry = new THREE.RingGeometry(.94, 1, 64);
  for (const color of [0xffcc72, 0xffe9b0]) {
    const ring = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
      color: hdr(color, 3.2), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = .035 + rig.children.length * .02;
    rig.add(ring);
  }
  V.scene.add(rig);
  return rig;
}

async function frontRowLandingImpact(key, finalRound) {
  const rig = V.frontImpactRings;
  const { x, z } = seatXZ(key);
  rig.position.set(x, 0, z);
  rig.visible = true;
  if (finalRound && (!directorBeatEnabled || hidden.size === 0)) bgm("finale");
  sfx("magic", { vol: .7 });
  const point = plateLocal(key);
  const gold = hdr(0xffca73, 2.2);
  burst(point, [gold, hdr(0xffe9ac, 2.5)], 140, 4.1,
    { life: 1.2, size: .065, grav: .8, up: .65, flat: true, even: true });
  try {
    await Promise.all([
      rippleFromSeat(key),
      camHome(1850),
      flashAt(point, gold, 3.2),
      tween(1530, t => {
        rig.children.forEach((ring, i) => {
          const spread = clamp01((t - i * .065) / (1 - i * .065));
          ring.scale.setScalar(.24 + 14 * spread);
          ring.material.opacity = spread > 0 ? (.95 - i * .22) * (1 - spread) ** 1.25 : 0;
        });
      }, ease.linear),
    ]);
  } finally {
    rig.visible = false;
  }
}

const VAULT_ARENA_FLIGHT_MS = 3200;

async function flyVaultCard(g, { s, key }, finalRound) {
  const toWorld = V.seat[key].pivot.getWorldPosition(v3());
  const landingShot = camPoseLook(toWorld.clone().add(v3(0, 3.1, 6.9)), toWorld.clone().add(v3(0, .42, 0)));
  const sweep = V.arena ? arenaPose("sweep") :
    camPoseLook(toWorld.clone().add(v3(-6, 9, 13)), toWorld);
  const wide = V.arena ? arenaPose("wide") : { pos: V.homePos, quat: V.homeQuat };
  // The opening uses sweep, wide, then the reading pose. Bend the return down to the desk.
  const track = new THREE.CubicBezierCurve3(sweep.pos,
    sweep.pos.clone().lerp(wide.pos, .28).lerp(V.homePos, .32),
    V.homePos.clone().lerp(landingShot.pos, .42), landingShot.pos);
  const stopAt = .79;
  const eye = v3();
  const view = new THREE.Quaternion();
  const worldToStageRotation = V.stage.getWorldQuaternion(new THREE.Quaternion()).invert();
  const landedRotation = new THREE.Quaternion();
  const cardTilt = new THREE.Quaternion();
  const forward = v3(0, 0, 1);
  const bankedView = new THREE.Quaternion();
  function sampleFlight(t, point) {
    const p = 1 - (1 - clamp01(t / stopAt)) ** 1.23;
    track.getPoint(p, eye);
    view.slerpQuaternions(sweep.quat, wide.quat, .38 * Math.sin(Math.PI * p));
    view.slerp(V.homeQuat, p);
    view.slerp(landingShot.quat, smoothGroove((p - .62) / .38));
    // The lens stays just behind and above the card until it stops in front of the desk.
    point.set(.18 * (1 - p), -.34, -lerp(4.9, 4.2, p)).applyQuaternion(view).add(eye);
    const approach = clamp01((t - stopAt) / (1 - stopAt));
    point.lerp(toWorld, smoothGroove(approach));
    return V.stage.worldToLocal(point);
  }

  const trail = new THREE.Group();
  const outer = new THREE.Mesh(new THREE.CylinderGeometry(.22, 0, 1, 10),
    new THREE.MeshBasicMaterial({ color: hdr(0xff9f35, 1.55), opacity: .42, transparent: true,
      depthWrite: false, blending: THREE.AdditiveBlending }));
  const core = new THREE.Mesh(new THREE.CylinderGeometry(.077, 0, 1, 8),
    new THREE.MeshBasicMaterial({ color: hdr(0xffe9b0, 2.1), opacity: .90, transparent: true,
      depthWrite: false, blending: THREE.AdditiveBlending }));
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: V.tex.glow, color: hdr(0xffc65e, 1.6),
    opacity: .65, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  trail.add(outer, core);
  glow.scale.setScalar(1.35);
  V.stage.add(trail, glow);
  const up = v3(0, 1, 0);
  const tail = v3();
  const axis = v3();
  try {
    await camGo(sweep, 0);
    sfx("whoosh", { rate: .76, vol: 1.05 });
    await tween(VAULT_ARENA_FLIGHT_MS, t => {
      const progress = smoothGroove(t);
      sampleFlight(smoothGroove(Math.max(0, t - .10)), tail);
      sampleFlight(progress, g.position);
      CAM.pos.copy(eye);
      CAM.quat.copy(view);
      cardTilt.setFromAxisAngle(forward, -.14 * Math.cos(progress * Math.PI) * (1 - progress));
      bankedView.copy(worldToStageRotation).multiply(view).multiply(cardTilt);
      g.quaternion.copy(bankedView).slerp(landedRotation, smoothGroove((progress - stopAt) / (1 - stopAt)));
      g.scale.setScalar(lerp(.94, 1, progress));
      g.visible = true;
      axis.subVectors(g.position, tail);
      const length = Math.min(3.25, axis.length());
      axis.normalize();
      trail.position.copy(g.position).addScaledVector(axis, -.5 * length);
      if (length > .001) trail.quaternion.setFromUnitVectors(up, axis);
      trail.scale.y = Math.max(.001, length);
      glow.position.copy(g.position);
      glow.material.opacity = .65 * (1 - .52 * t);
    }, ease.linear);
  } finally {
    trail.removeFromParent();
    glow.removeFromParent();
    for (const mesh of [outer, core]) {
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
    glow.material.dispose();
  }
  g.rotation.set(0, 0, 0);
  const vaultOpening = V.deskVault?.open();
  await landCard(g, s, key);
  await Promise.all([frontRowLandingImpact(key, finalRound), vaultOpening]);
}

// 発表中の席以外で、まだ決まっていない席
const pendingExcept = list => [...hidden].filter(k => !list.some(x => x.key === k));

/* =========================================================
   登場: 名前カードを画面の真ん中に大きく出す
   (呼ばれた時点でカードは見えない状態。終わったら定位置・表向き・大きさ k)
   ========================================================= */
function buildWarpTunnel() {
  const geo = new THREE.BufferGeometry();
  const count = 420;
  geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(count * 6), 3).setUsage(THREE.DynamicDrawUsage));
  const lines = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({
    color: new THREE.Color(1.6, 1.8, 2.6), transparent: true,
    blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  lines.frustumCulled = false;
  lines.userData.stars = new Float32Array(count * 3);
  lines.userData.reset = () => { lines.material.opacity = 1; };
  return lines;
}

function buildCurtains() {
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ map: V.tex.curtain, roughness: .7 });
  const left = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
  const top = new THREE.Mesh(new THREE.BoxGeometry(1, .7, .3), new THREE.MeshStandardMaterial({ color: 0xc8901c, metalness: 1, roughness: .3 }));
  group.add(left, left.clone(), top);
  return group;
}

function buildTeleportPillar() {
  return new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({
    map: V.tex.glow, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
}

function buildRiseBeam() { return beamMesh(0xfff2cc, 0); }

const INTRO2 = {
  async show2Chalk(list,cards,k) {
    show2SetPhase("reveal","CHALK REVEAL");
    const xs=cards.map(g=>g.position.x);
    sfx("magic");
    cards.forEach(g=>{g.visible=true;});
    await directorBeatTween(1550,t=>{cards.forEach((g,i)=>{g.position.set(xs[i],lerp(1.7,0,t),lerp(-4,0,t));g.rotation.z=(1-t)*(i%2?.14:-.14);g.scale.setScalar(k*lerp(.3,1,t));setGroupOpacity(g,Math.min(1,t*2));});},ease.inOut);
  },
  async show2Hologram(list,cards,k) {
    show2SetPhase("reveal","HOLOGRAM");
    sfx("phase");
    cards.forEach(g=>{g.visible=true;});
    await directorBeatTween(1500,t=>{cards.forEach((g,i)=>{g.position.y=(1-t)*Math.sin(t*Math.PI*3+i)*.65;g.position.z=lerp(-4,0,t);g.rotation.y=(1-t)*(i%2?1:-1);g.scale.setScalar(k*lerp(.55,1,t));setGroupOpacity(g,Math.min(1,t*1.8));});},ease.inOut);
  },
  async show2Ribbon(list,cards,k) {
    const xs=cards.map(g=>g.position.x);
    show2SetPhase("reveal","LIGHT RIBBON");
    cards.forEach(g=>{g.visible=true;});
    sfx("whoosh");
    await directorBeatTween(1700,t=>{cards.forEach((g,i)=>{g.position.set(xs[i]+Math.sin(t*Math.PI*2+i)*(1-t)*2,Math.sin(t*Math.PI)*(i%2?-.8:.8),-3*(1-t));g.rotation.z=Math.sin(t*Math.PI*2)*.2*(1-t);g.scale.setScalar(k*lerp(.45,1,t));});},ease.inOut);
  },
  async show2Freeze(list,cards,k) {
    show2SetPhase("reveal","TIME FREEZE");
    cards.forEach(g=>{g.visible=true;});
    await directorBeatTween(1050,t=>{cards.forEach(g=>{g.position.z=-2*(1-t);g.scale.setScalar(k*lerp(.7,1,t));});},ease.out);
    await sleep(350);
  },

  // ジャイロリング: 傾いた輪が回り、奥から名前が現れる。
  async gyroscope(list, cards, k) {
    const rig = stageActor(showRingRig);
    const turn = showParallax(-1);
    sfx("phase");
    cards.forEach(g => { g.visible = true; });
    try {
      await directorBeatTween(1650, t => {
        rig.position.z = lerp(-3, -.6, t);
        rig.children.forEach((ring, i) => {
          ring.position.set(0, 0, 0);
          ring.rotation.set(t * 4.5 + i, t * 3 + i * 1.5, t * 2.4);
          ring.scale.setScalar((.8 + i * .24) * lerp(.55, 2.6, t));
          ring.material.opacity = Math.sin(Math.PI * t) * .75;
        });
        cards.forEach((g, i) => {
          g.position.z = lerp(-5, 0, t);
          g.rotation.y = (1 - t) * (i ? 1.6 : -1.6);
          g.scale.setScalar(k * lerp(.25, 1, t));
        });
      }, ease.inOut);
      await turn;
    } finally {
      rig.userData.remove();
      await camHome(550);
    }
  },

  // 水晶のせり上がり: 回転する水晶と一緒に、下から名前がせり上がる。
  async crystalRise(list, cards, k) {
    const rig = stageActor(showCrystalRig);
    sfx("magic");
    cards.forEach(g => { g.visible = true; });
    try {
      await directorBeatTween(1550, t => {
        rig.children.forEach((crystal, i) => {
          crystal.position.set((i - 1) * Math.min(V.visW * .2, 3.2), lerp(-V.visH * .43, -1.6 - i * .2, t), -1.7 - i * .3);
          crystal.rotation.set(t * 3 + i, t * 5, t * 2);
          crystal.scale.setScalar(.02 + Math.sin(Math.PI * t) * 1.15);
        });
        cards.forEach((g, i) => {
          g.position.y = lerp(-V.visH * .45, 0, t);
          g.position.z = -1.4 * (1 - t);
          g.rotation.z = Math.sin(Math.PI * t) * (i ? -.35 : .35);
          g.scale.setScalar(k * lerp(.4, 1, t));
        });
      }, ease.out);
    } finally { rig.userData.remove(); }
  },

  // 三重ゲート: 遠くの輪を順にくぐって手前に飛び出す。
  async depthGates(list, cards, k) {
    const rig = stageActor(showRingRig);
    sfx("beam");
    cards.forEach(g => { g.visible = true; });
    try {
      await directorBeatTween(1450, t => {
        rig.children.forEach((ring, i) => {
          ring.position.set(0, 0, -7 + i * 2.5);
          ring.rotation.set(.16 * t, .18 * i, t);
          ring.scale.setScalar((2.9 + i * .3) * Math.min(1, V.visW / 8));
          ring.material.opacity = Math.max(0, 1 - Math.abs(-7 + i * 2.5 + 9 * (1 - t)) * .28) * (1 - t);
        });
        cards.forEach(g => {
          g.position.z = -9 * (1 - t);
          g.scale.setScalar(k * lerp(.5, 1, t));
        });
      }, ease.inOut);
    } finally { rig.userData.remove(); }
  },

  // 星座の展開: 立体の星座が展開し、頂点から名前が前に浮かぶ。
  async starMap(list, cards, k) {
    const rig = stageActor(showConstellation);
    const turn = showParallax(1);
    const xs = cards.map(g => g.position.x);
    sfx("chime");
    cards.forEach(g => { g.visible = true; });
    try {
      await directorBeatTween(1650, t => {
        rig.position.z = lerp(-4, -1, t);
        rig.rotation.set(t * 2.4, t * 4.2, t * .7);
        rig.scale.setScalar(1 + Math.sin(t * Math.PI) * 2.2);
        rig.children.forEach(m => { m.material.opacity = Math.sin(t * Math.PI); });
        cards.forEach((g, i) => {
          g.position.set(xs[i] * lerp(.25, 1, t), Math.sin(t * Math.PI) * (i ? .8 : -.8), -3 * (1 - t));
          g.scale.setScalar(k * lerp(.16, 1, t));
        });
      }, ease.inOut);
      await turn;
    } finally {
      rig.userData.remove();
      await camHome(550);
    }
  },

  // ポン: 回りながら飛び出す
  async pop(list, cards, k) {
    for (let i = 0; i < cards.length; i++) {
      const g = cards[i];
      g.scale.setScalar(.01); g.visible = true;
      sfx("whoosh"); sfx("pop", { delay: .2 });
      revealBurst(g, list[i].s);
      directorBeatTween(600, t => { g.scale.setScalar(Math.max(.01, k * t)); g.rotation.y = (1 - t) * Math.PI * 2; }, ease.back).then(() => { g.rotation.y = 0; });
      await sleep(260);
    }
    await sleep(450);
  },

  // 粒子2本: 光の粒が渦から集まって2人分の名前になる
  async particles(list, cards, k) {
    const P = V.particles, N = P.N, u = P.u;
    const side = P.geo.attributes.aSide.array;
    list.forEach((it, i) => {
      const i0 = Math.floor(N * i / list.length), i1 = Math.floor(N * (i + 1) / list.length);
      nameTargets(it.s, cards[i].userData.label, k, cards[i].position, i === 1);
      side.fill(i, i0, i1);
    });
    P.geo.attributes.aSide.needsUpdate = true;
    particleStart("galaxy");
    u.uColA.value.copy(hdr(HEX[list[0].s.gender], 1.5));
    u.uColA2.value.copy(hdr(HEX[(list[1] || list[0]).s.gender], 1.5));
    u.uColB.value.set(1.6, 1.45, 1.1);
    u.uForm.value = 0; u.uStream.value = 0; u.uFade.value = 1; u.uSwirl.value = 5;
    P.pts.visible = true;
    sfx("magic", { vol: .8 });
    await directorBeatTween(1800, t => { u.uForm.value = t; }, ease.linear);
    cards.forEach(g => { g.visible = true; setGroupOpacity(g, 0); });
    sfx("jingle_reveal", { vol: .8 });
    cards.forEach((g, i) => revealBurst(g, list[i].s));
    await tween(500, t => { cards.forEach(g => setGroupOpacity(g, t)); u.uFade.value = 1 - t; }, ease.out);
    P.pts.visible = false;
    side.fill(0);
    P.geo.attributes.aSide.needsUpdate = true;
  },

  // カードシャッフル: 裏向きで入れ替わってから、同時にめくれる
  async shell(list, cards, k) {
    cards.forEach(g => { g.rotation.y = Math.PI; g.scale.setScalar(.01); g.visible = true; });
    sfx("flip");
    await tween(380, t => cards.forEach(g => g.scale.setScalar(Math.max(.01, k * t))), ease.back);
    if (cards.length > 1) {
      for (let r = 0; r < 3; r++) {
        const x0 = cards.map(g => g.position.x);
        sfx("whoosh", { vol: .6, vary: .2 });
        await directorBeatTween(320, t => cards.forEach((g, i) => {
          g.position.x = lerp(x0[i], -x0[i], t);
          g.position.z = Math.sin(t * Math.PI) * (i ? 1.5 : -1.5) * (r % 2 ? 1 : -1);
        }), ease.inOut);
      }
    }
    await sleep(250);
    sfx("flip");
    await directorBeatTween(450, t => cards.forEach(g => { g.rotation.y = Math.PI * (1 - t); }), ease.back);
    cards.forEach((g, i) => { g.rotation.set(0, 0, 0); revealBurst(g, list[i].s); });
    sfx("jingle_reveal", { vol: .8 });
  },

  // 隕石: 奥の空から火の玉になって落ちてくる
  async meteor(list, cards, k) {
    bubble("…なにか来る！", v3(0, V.visH * .32, 0), 900);
    await sleep(500);
    await Promise.all(cards.map((g, i) => sleep(i * 260).then(async () => {
      const home = g.position.clone();
      const from = home.clone().add(v3(V.visW * .7 * (i ? 1 : -1), V.visH * 1.1, -24));
      g.position.copy(from); g.scale.setScalar(k); g.visible = true;
      sfx("windbig", { rate: 1.2, vol: .6 });
      await directorBeatTween(900, t => { g.position.lerpVectors(from, home, t); g.rotation.set(t * 4, t * 3, t * 6); fireTrail(g.position, 8); }, ease.in);
      g.rotation.set(0, 0, 0);
      shake(.35); sfx("boom", { vol: .7 }); sfx("crunch", { vol: .6 });
      flashAt(home.clone().add(v3(0, 0, .3)), hdr(0xffb020, 2), 6);
      burst(home.clone().add(v3(0, 0, .3)), [hdr(0xffb020, 3), hdr(0xff5a1f, 3), hdr(HEX[list[i].s.gender], 3)], 160, 6, { life: 1.1 });
      await tween(400, t => g.scale.set(k * (1 + (1 - t) * .3), k * (1 - (1 - t) * .3), k), ease.back);
    })));
    bubble("ドーン！", v3(0, V.visH * .3, 0), 800);
  },

  // ワープ: 光のトンネルから飛び出してくる
  async warp(list, cards, k) {
    const lines = stageActor(buildWarpTunnel);
    const position = lines.geometry.attributes.position;
    const pos = position.array, stars = lines.userData.stars;
    for (let i = 0; i < stars.length; i += 3) {
      const a = Math.random() * 6.28, r = .6 + Math.pow(Math.random(), .6) * V.visW;
      stars[i] = Math.cos(a) * r;
      stars[i + 1] = Math.sin(a) * r * .7;
      stars[i + 2] = -Math.random() * 70;
    }
    let speed = 10;
    const un = addFrameHook(dt => {
      const len = Math.min(18, speed * .06);
      for (let i = 0, j = 0; i < stars.length; i += 3, j += 6) {
        const z = stars[i + 2] + speed * dt;
        stars[i + 2] = z > 6 ? z - 76 : z;
        pos[j] = pos[j + 3] = stars[i];
        pos[j + 1] = pos[j + 4] = stars[i + 1];
        pos[j + 2] = stars[i + 2];
        pos[j + 5] = stars[i + 2] - len;
      }
      position.needsUpdate = true;
    });
    try {
      sfx("powerup", { rate: .7 }); sfx("ufo", { vol: .4, rate: 1.5 });
      await directorBeatTween(1500, t => { speed = 10 + t * t * 140; }, ease.linear);
      cards.forEach(g => { g.visible = true; g.scale.setScalar(k); });
      await directorBeatTween(500, t => { cards.forEach(g => { g.position.z = lerp(-60, 0, t); }); speed = 150 * (1 - t) + 5; }, ease.out);
      sfx("laser", { rate: .7 }); sfx("jingle_reveal", { vol: .8 });
      cards.forEach((g, i) => revealBurst(g, list[i].s));
      flashAt(v3(0, 0, .3), hdr(0x9fd8ff, 2), 8);
      await tween(450, t => { lines.material.opacity = 1 - t; }, ease.out);
    } finally {
      un();
      lines.userData.remove();
    }
  },

  // 幕開け: 赤い幕が閉じて、ドラムロールのあと開く
  async curtain(list, cards, k) {
    const W = V.visW + 2, H = V.visH + 2;
    const curtain = stageActor(buildCurtains);
    const [L, Rr, val] = curtain.children;
    const width = W / 2 + .4;
    L.scale.set(width, H, 1);
    Rr.scale.copy(L.scale);
    val.scale.x = W + 1;
    val.position.set(0, V.visH / 2 - .1, 1.3);
    L.position.set(-W * .8, 0, 1.2); Rr.position.set(W * .8, 0, 1.2);
    try {
      sfx("cloth"); sfx("cloth", { delay: .1 });
      await directorBeatTween(450, t => { L.position.x = lerp(-W * .8, -W / 4, t); Rr.position.x = lerp(W * .8, W / 4, t); }, ease.out);
      cards.forEach(g => { g.visible = true; g.scale.setScalar(k); });   // 幕が閉じてから置く
      bubble("ドゥルルルル…", v3(0, V.visH * .25, 1.4), 1400);
      await sleep(1400);
      bubble("ジャーン！", v3(0, V.visH * .25, 1.4), 800);
      sfx("cloth"); sfx("cloth", { delay: .15 });
      await directorBeatTween(800, t => {
        L.position.x = lerp(-W / 4, -W * .75, t); Rr.position.x = lerp(W / 4, W * .75, t);
        L.scale.x = Rr.scale.x = width * (1 - t * .5);
      }, ease.inOut);
      cards.forEach((g, i) => revealBurst(g, list[i].s));
    } finally {
      curtain.userData.remove();
    }
  },

  // ルーレット: 名前が高速で入れ替わり、1人ずつ止まる
  async roulette(list, cards, k) {
    const pool = studentsOriginal;
    cards.forEach(g => { g.visible = true; g.scale.setScalar(k); });
    const stopAt = cards.map((g, i) => directorBeatDuration(1500 + i * 700));
    const t0 = show2Now();
    const stopped = cards.map(() => false);
    await new Promise(res => {
      const step = () => {
        const el = (show2Now() - t0) * TIME_SCALE;
        let all = true;
        cards.forEach((g, i) => {
          if (stopped[i]) return;
          if (el >= stopAt[i]) {
            stopped[i] = true;
            g.userData.setFace(list[i].s);
            sfx("stop"); revealBurst(g, list[i].s);
            tween(300, t => g.scale.setScalar(k * (1 + Math.sin(t * Math.PI) * .1)), ease.out);
            return;
          }
          all = false;
          g.userData.setFace(pick(pool));
          sfx("tick", { vol: .5, vary: .2 });
        });
        if (all) return res();
        const remain = Math.min(...stopAt.filter((s2, i) => !stopped[i])) - el;
        show2Delay(Math.max(55, Math.min(260, 1800 / Math.max(1, remain / 20))) / TIME_SCALE).then(step);
      };
      step();
    });
    sfx("jingle_reveal", { vol: .8 });
  },

  // サーチライト: ライトが探しまわり、下からせり上がる
  async search(list, cards, k) {
    await veil(false, 250);
    V.spotSpeed = 7;
    bubble("どこだ…？", v3(0, V.visH * .3, 0), 1300);
    sfx("suspense");
    await sleep(1400);
    V.spotSpeed = 1;
    V.spotFocusAt.set(0, 0, -.5);
    await tween(500, t => { V.spotFocus = t; }, ease.inOut);
    await veil(true, 250);
    const homes = cards.map(g => g.position.clone());
    cards.forEach(g => { g.visible = true; g.scale.setScalar(k); });
    sfx("powerup");
    await directorBeatTween(900, t => cards.forEach((g, i) => { g.position.y = lerp(-V.visH * .8, homes[i].y, t); g.rotation.y = (1 - t) * Math.PI * 3; }), ease.out);
    cards.forEach((g, i) => { g.rotation.set(0, 0, 0); revealBurst(g, list[i].s); });
    tween(500, t => { V.spotFocus = 1 - t; }, ease.inOut);
  },

  // ノイズ: 電波が乱れて別人が映る → 調整して本人に
  async glitch(list, cards, k) {
    cards.forEach(g => { g.visible = true; g.scale.setScalar(k); });
    bubble("ザザッ…", v3(0, V.visH * .3, 0), 1300);
    const homes = cards.map(g => g.position.clone());
    const end = show2Now() + 1400 / TIME_SCALE;
    while (show2Now() < end) {
      cards.forEach((g, i) => {
        g.userData.setFace(pick(studentsOriginal));
        g.position.x = homes[i].x + rand(-.2, .2);
        g.scale.set(k * rand(.9, 1.12), k * rand(.85, 1.1), k);
      });
      sfx("glitch", { vol: .5, vary: .3 });
      await sleep(rand(60, 110));
    }
    cards.forEach((g, i) => { g.position.copy(homes[i]); g.scale.setScalar(k); });
    bubble("…チャンネル調整中", v3(0, V.visH * .3, 0), 900);
    await tween(400, t => cards.forEach(g => g.scale.set(k, k * (1 - t * .97), k)), ease.in);
    cards.forEach((g, i) => g.userData.setFace(list[i].s));
    await directorBeatTween(420, t => cards.forEach(g => g.scale.set(k, k * Math.max(.03, t), k)), ease.back);
    cards.forEach((g, i) => revealBurst(g, list[i].s));
    sfx("jingle_reveal", { vol: .8 });
  },
};

/* =========================================================
   移動: それぞれの席へ (最後に全員着地させる)
   ========================================================= */
const TRAVEL2 = {
  // 光のレール: それぞれの着地点へつながる曲線の上を滑る。
  async lightRails(list, cards) {
    const rig = stageActor(showLightRails);
    const sample = v3();
    const paths = list.map(({ s, key }, i) => {
      const start = cards[i].position.clone(), end = plateLocal(key);
      const a = start.clone().add(v3(i ? 1.3 : -1.3, 2.3, -1));
      const b = end.clone().add(v3(i ? -1.5 : 1.5, 1.4, 2));
      const curve = new THREE.CubicBezierCurve3(start, a, b, end);
      const line = rig.children[i], attr = line.geometry.attributes.position;
      line.material.color.setHex(HEX[s.gender]).multiplyScalar(3);
      for (let j = 0; j < ROUTE_POINTS; j++) {
        curve.getPoint(j / (ROUTE_POINTS - 1), sample);
        attr.setXYZ(j, sample.x, sample.y, sample.z);
      }
      attr.needsUpdate = true;
      return curve;
    });
    if (cards.length < 2) rig.children[1].visible = false;
    try {
      await travelShowRoute(list, cards, 1750, ({ card }, t, i) => {
        paths[i].getPoint(t, card.position);
        rig.children[i].material.opacity = .78 * (1 - t);
        card.rotation.z = Math.sin(Math.PI * t) * (i ? -.3 : .3);
      });
    } finally { rig.userData.remove(); }
  },

  // リング・スラローム: 斜めに並ぶ輪を縫ってから左右の席へ別れる。
  async ringSlalom(list, cards) {
    const rig = stageActor(showRingRig);
    const turn = showParallax(1);
    const centers = [v3(.8, .7, -.9), v3(-1.1, 1, -2.6), v3(.65, .6, -4.2)];
    const paths = list.map(({ key }, i) => new THREE.CatmullRomCurve3([
      cards[i].position.clone(),
      ...centers.map(p => p.clone().add(v3(i ? .28 : -.28, 0, 0))),
      plateLocal(key),
    ]));
    rig.children.forEach((ring, i) => {
      ring.position.copy(centers[i]);
      ring.rotation.set(.15 * i, i % 2 ? -.45 : .4, 0);
      ring.scale.setScalar(1.65);
      ring.material.opacity = .7;
    });
    try {
      await travelShowRoute(list, cards, 2100, ({ card }, t, i) => {
        paths[i].getPoint(t, card.position);
        rig.children.forEach(ring => { ring.material.opacity = .7 * (1 - t); });
        card.rotation.y = Math.sin(t * Math.PI * 3) * .5;
      });
      await turn;
    } finally {
      rig.userData.remove();
      await camHome(550);
    }
  },

  // 二重らせん: 互いの周りを回ってから、それぞれ着地する。
  async doubleHelix(list, cards) {
    await travelShowRoute(list, cards, 1650, ({ card, from, to }, t, i) => {
      const angle = t * Math.PI * 4 + i * Math.PI;
      const envelope = Math.sin(t * Math.PI);
      card.position.lerpVectors(from, to, t);
      card.position.x += Math.cos(angle) * envelope * 1.25;
      card.position.y += (1.8 + Math.sin(angle) * .85) * envelope;
      card.position.z += Math.sin(angle) * envelope * 1.15;
      card.rotation.z = Math.cos(angle) * envelope * .6;
    });
  },

  // 天井クレーン: 水晶がカードを吸い上げ、席の真上から下ろす。
  async ceilingCrane(list, cards) {
    const rig = stageActor(showCrystalRig);
    const lift = Math.min(2.8, V.visH * .23);
    rig.children.forEach((crystal, i) => { crystal.visible = i < cards.length; });
    sfx("beam", { vol: .5 });
    try {
      await travelShowRoute(list, cards, 2100, ({ card, from, to }, t, i) => {
        const across = clamp01((t - .28) / .46);
        const up = Math.min(1, t / .28, (1 - t) / .26);
        card.position.lerpVectors(from, to, ease.inOut(across));
        card.position.y += lift * ease.inOut(up);
        const crystal = rig.children[i];
        crystal.position.copy(card.position);
        crystal.position.y += .85;
        crystal.rotation.set(t * 3, t * 5, .2);
        crystal.scale.setScalar(.01 + .9 * Math.sin(Math.PI * t));
      });
    } finally { rig.userData.remove(); }
  },

  // 弧: それぞれ弧を描いて飛んでいく
  async arc(list, cards) {
    dolly(.12, list[0].key, 900);
    await Promise.all(cards.map((g, i) => {
      const { s, key } = list[i];
      const P = plateLocal(key), p0 = g.position.clone(), s0 = g.scale.x;
      const ctrl = p0.clone().lerp(P, .4).add(v3((i ? 1 : -1) * .8, 2.3, 1.2));
      return sleep(i * 200).then(() => {
        sfx("whoosh", { pan: P.x / V.visW });
        return directorBeatTween(1050, t => {
          g.position.copy(bez(p0, ctrl, P, t));
          g.scale.setScalar(lerp(s0, 1, t));
          g.rotation.set(0, Math.sin(t * Math.PI) * (i ? -.7 : .7), -Math.sin(t * Math.PI) * .15);
        }, ease.inOut);
      }).then(() => landCard(g, s, key));
    }));
  },

  // カメラ追跡: カードと一緒にカメラも席へ飛び込む (1人ずつ)
  async dive(list, cards, { frontRowImpact, frontRowFinalRound = true, vaultHandoff } = {}) {
    if (vaultHandoff && frontRowImpact && list[0].key === FRONT_ROW.key) {
      return flyVaultCard(cards[0], list[0], frontRowFinalRound);
    }
    for (let i = 0; i < cards.length; i++) {
      const g = cards[i], { s, key } = list[i];
      const W = seatW(key), side = W.x > 0 ? -1 : 1;
      const offset = v3(side * rand(.8, 1.6), rand(1.4, 2), rand(2.8, 3.3));
      if (frontRowImpact) offset.multiplyScalar(.78);
      const pose = camPoseLook(W.clone().add(offset), W.clone().add(v3(0, .1, 0)));
      const P = plateLocal(key), p0 = g.position.clone(), s0 = g.scale.x;
      const ctrl = p0.clone().lerp(P, .5).add(v3(0, 2, 1.5));
      sfx("whoosh", { rate: .8 });
      if (i === 0 && cards[1]) tween(400, t => cards[1].position.x = lerp(cards[1].position.x, V.visW * .7, t), ease.in);
      // 最前列中央では、最後の2割を約1秒から約2秒に伸ばす。
      const approachMs = 731, slowMs = 1938;
      const split = approachMs / (approachMs + slowMs);
      const approach = frontRowImpact
        ? t => t < split ? .8 * ease.out(t / split) : lerp(.8, 1, (t - split) / (1 - split))
        : ease.inOut;
      const diveMs = directorBeatDuration(frontRowImpact ? approachMs + slowMs : 1000);
      await Promise.all([
        camGo(pose, diveMs, approach),
        tween(directorBeatEnabled ? diveMs : frontRowImpact ? approachMs + slowMs : 950, t => {
          g.position.copy(bez(p0, ctrl, P, t));
          g.scale.setScalar(lerp(s0, 1, t));
          g.rotation.y = Math.sin(t * Math.PI) * .6;
        }, approach),
      ]);
      g.rotation.set(0, 0, 0);
      const vaultOpening = frontRowImpact && key === FRONT_ROW.key ? V.deskVault?.open() : null;
      await landCard(g, s, key);
      if (frontRowImpact) {
        await Promise.all([frontRowLandingImpact(key, frontRowFinalRound), vaultOpening]);
        return;
      }
      shake(.05);
      await sleep(750);
    }
    await camHome(800);
  },

  // 空から落下: いったん画面の外へ消えて、席めがけて火の玉で落ちてくる
  async meteorDrop(list, cards) {
    sfx("whoosh", { rate: .7 });
    await tween(550, t => cards.forEach(g => { g.position.y += t * .6; g.rotation.z = t * 1.5; g.scale.setScalar(g.scale.x * .985); }), ease.in);
    cards.forEach(g => { g.visible = false; g.rotation.set(0, 0, 0); });
    dolly(-1.4, null, 600);
    bubble("…ヒュ～", v3(0, V.visH * .3, 0), 900);
    await sleep(800);
    await Promise.all(cards.map((g, i) => sleep(i * 380).then(async () => {
      const { s, key } = list[i];
      const P = plateLocal(key), from = P.clone().add(v3(rand(-2, 2), V.visH * 1.3, 3));
      g.visible = true;
      sfx("windbig", { rate: 1.3, vol: .6 });
      await directorBeatTween(650, t => { g.position.lerpVectors(from, P, t); g.scale.setScalar(lerp(.6, 1, t)); g.rotation.set(0, 0, (1 - t) * 3); fireTrail(g.position, 8); }, ease.in);
      g.rotation.set(0, 0, 0);
      impact(key, s, 1.1);
      await landCard(g, s, key);
    })));
    await sleep(300);
    await dolly(0, null, 600);
  },

  // ロケット: カードを乗せて打ち上がり、教室の上を回って席へ
  async rockets(list, cards) {
    bubble("発射！", v3(0, V.visH * .3, 0), 800);
    dolly(-1.2, null, 700);
    await Promise.all(cards.map((g, i) => sleep(i * 250).then(async () => {
      const { s, key } = list[i];
      const rk = stageActor(buildRocket);
      rk.scale.setScalar(.9);
      const P = plateLocal(key), p0 = g.position.clone(), s0 = g.scale.x;
      const sx = p0.x === 0 ? (P.x > 0 ? 1 : -1) : Math.sign(p0.x);
      const top = p0.clone().add(v3(sx * V.visW * .35, V.visH * .6, -6));
      const climb = new THREE.QuadraticBezierCurve3(p0, p0.clone().add(v3(0, V.visH * .5, 0)), top);
      const descent = new THREE.QuadraticBezierCurve3(top, P.clone().add(v3(0, 4.5, 1.5)), P);
      const prev = p0.clone(), d = v3(), trail = v3(), UPV = v3(0, 1, 0), turn = new THREE.Quaternion();
      await directorBeatTween(2200, t => {
        const p = t < .45 ? climb.getPoint(t / .45, g.position) : descent.getPoint((t - .45) / .55, g.position);
        d.subVectors(p, prev);
        prev.copy(p);
        g.scale.setScalar(lerp(s0 * .55, 1, t) * (t < .1 ? 1 + (1 - t / .1) * .8 : 1));
        if (d.lengthSq() > 1e-8) {
          const dir = d.normalize();
          rk.quaternion.slerp(turn.setFromUnitVectors(UPV, dir), .35);
          rk.position.copy(p).addScaledVector(dir, -(FACE_H * g.scale.x * .5 + .5));
          rk.position.z -= .2;
          fireTrail(trail.copy(rk.position).addScaledVector(dir, -.85), 4);
          g.rotation.z = Math.max(-.5, Math.min(.5, Math.atan2(dir.y, dir.x) * .12));
        }
      }, ease.inOut);
      g.rotation.set(0, 0, 0);
      rk.userData.remove();
      impact(key, s, .9);
      await landCard(g, s, key);
    })));
    await sleep(300);
    await dolly(0, null, 600);
  },

  // UFO: 2枚まとめて吸い上げ、席ごとにビームで降ろす
  async ufo(list, cards) {
    const W = V.visW, H = V.visH;
    const ufo = stageUfo();
    const hum = sfx("ufo", { loop: true, vol: .55 });
    const top = v3(0, H * .38, 0);
    ufo.g.position.set(0, H / 2 + 2, 0);
    bubble("！？", v3(0, H * .2, 0), 800);
    await tween(800, t => ufo.g.position.lerpVectors(v3(0, H / 2 + 2, 0), top, t), ease.out);
    ufo.beam.visible = true; ufo.beam.material.uniforms.uOpacity.value = .85; sfx("beam");
    ufo.beam.scale.set(1.6, H * .7, 1.6);
    const c0 = cards.map(g => g.position.clone()), s0 = cards.map(g => g.scale.x);
    await tween(900, t => cards.forEach((g, i) => {
      g.position.lerpVectors(c0[i], top.clone().add(v3(0, -.2, 0)), t);
      g.scale.setScalar(s0[i] * (1 - t * .9));
      g.rotation.z = Math.sin(t * Math.PI * 5) * .3;
    }), ease.in);
    cards.forEach(g => { g.visible = false; g.rotation.set(0, 0, 0); });
    ufo.beam.visible = false;
    for (let i = 0; i < cards.length; i++) {
      const g = cards[i], { s, key } = list[i];
      const P = plateLocal(key), above = P.clone().add(v3(0, 2.4, 0));
      const u0 = ufo.g.position.clone();
      dolly(.12, key, 800);
      await tween(800, t => ufo.g.position.lerpVectors(u0, above, t), ease.inOut);
      ufo.beam.visible = true; sfx("beam");
      const st = above.clone().add(v3(0, -.2, 0));
      g.visible = true; g.position.copy(st);
      await directorBeatTween(600, t => { g.position.lerpVectors(st, P, t); g.scale.setScalar(lerp(.1, 1, t)); ufo.beam.scale.set(.9, Math.max(.01, ufo.g.position.y - g.position.y), .9); }, ease.out);
      ufo.beam.visible = false;
      await landCard(g, s, key);
    }
    const u1 = ufo.g.position.clone();
    tween(800, t => ufo.g.position.set(u1.x + t * 3, u1.y + t * (H + 4), u1.z), ease.in).then(() => { ufo.remove(); if (hum) hum.stop(.5); });
    await dolly(0, null, 500);
  },

  // 猫: 机伝いに歩き、くわえたカードを決まった机に置く
  async cats(list, cards) {
    await deliverCatCards(list, cards);
  },

  // フェイント: 1枚が違う席に降りかけて「…ではなく！」
  async decoy(list, cards) {
    const pool = pendingExcept(list);
    const fi = Math.floor(Math.random() * cards.length);
    await Promise.all(cards.map((g, i) => (async () => {
      const { s, key } = list[i];
      if (i === fi && pool.length) {
        const d = farSeats(key, pool, 1)[0], o = V.seat[d];
        const D = plateLocal(d).add(v3(0, .55, .2));
        const p0 = g.position.clone(), s0 = g.scale.x;
        sfx("whoosh");
        await tween(1000, t => { g.position.copy(bez(p0, p0.clone().lerp(D, .5).add(v3(0, 2, 1)), D, t)); g.scale.setScalar(lerp(s0, 1.05, t)); }, ease.inOut);
        const un = addFrameHook((dt, tt) => { o.pivot.rotation.z = Math.sin(tt * 30) * .06; });
        bubble("ここ…？", D.clone().add(v3(0, .5, 0)), 800);
        await sleep(900);
        bubble("…ではなく！", D.clone().add(v3(0, .5, 0)), 800);
        await sleep(600);
        un(); o.pivot.rotation.z = 0;
        const P = plateLocal(key), q0 = g.position.clone();
        sfx("whoosh");
        await directorBeatTween(800, t => { g.position.copy(bez(q0, q0.clone().lerp(P, .5).add(v3(0, 1.6, .5)), P, t)); g.scale.setScalar(lerp(1.05, 1, t)); }, ease.inOut);
        await landCard(g, s, key);
      } else {
        const P = plateLocal(key), p0 = g.position.clone(), s0 = g.scale.x;
        await sleep(300);
        sfx("whoosh");
        await directorBeatTween(1000, t => { g.position.copy(bez(p0, p0.clone().lerp(P, .4).add(v3(0, 2.2, 1)), P, t)); g.scale.setScalar(lerp(s0, 1, t)); }, ease.inOut);
        await landCard(g, s, key);
      }
    })()));
  },

  // バウンド: 机の上を跳ねて、本当の席へ
  async bounce(list, cards) {
    const pool = pendingExcept(list);
    await Promise.all(cards.map((g, i) => sleep(i * 250).then(async () => {
      const { s, key } = list[i];
      const hops = pool.length ? shuffleArray(farSeats(key, pool, Math.min(2, pool.length))) : [];
      const pts = [...hops, key];
      let from = g.position.clone(), s0 = g.scale.x;
      for (let h = 0; h < pts.length; h++) {
        const last = h === pts.length - 1;
        const to = plateLocal(pts[h]).add(last ? v3() : v3(0, .45, .2));
        const ctrl = from.clone().lerp(to, .5).add(v3(0, 2.6, .5));
        await directorBeatTween(h === 0 ? 800 : 600, t => { g.position.copy(bez(from, ctrl, to, t)); g.scale.setScalar(lerp(s0, 1, h === 0 ? t : 1)); g.rotation.z = Math.sin(t * Math.PI * 2) * .2; }, ease.linear);
        g.rotation.z = 0;
        if (!last) {
          bubble(pick(["ボヨン", "ぽよん", "ボイン"]), to.clone().add(v3(0, .6, 0)), 600);
          const o = V.seat[pts[h]];
          tween(300, t => o.pivot.scale.set(1 + Math.sin(t * Math.PI) * .15, 1 - Math.sin(t * Math.PI) * .3, 1), ease.out);
        }
        from = g.position.clone(); s0 = 1;
      }
      await landCard(g, s, key);
    })));
  },

  // テレポート: 光の柱で消えて、席の上に光の柱で現れる
  async teleport(list, cards) {
    const pillar = (local, h, col) => {
      const m = stageActor(buildTeleportPillar);
      m.material.color.copy(col);
      m.position.copy(local); m.scale.set(.01, h, 1);
      return m;
    };
    const col = hdr(0x9fd8ff, 2.2);
    const ps = cards.map(g => pillar(g.position, V.visH * 1.4, col));
    await tween(300, t => ps.forEach(m => { m.scale.x = t * 2.2; }), ease.out);
    bubble("シュン！", v3(0, V.visH * .3, 0), 700);
    const ks = cards.map(g => g.scale.x);
    await tween(450, t => cards.forEach((g, i) => { g.scale.set(ks[i] * (1 - t), ks[i] * (1 + t * .5), ks[i]); g.rotation.y = t * 8; }), ease.in);
    cards.forEach(g => { g.visible = false; g.rotation.set(0, 0, 0); });
    await tween(250, t => ps.forEach(m => { m.scale.x = 2.2 * (1 - t); }), ease.in);
    ps.forEach(m => m.userData.remove());
    dolly(.12, list[0].key, 700);
    await sleep(350);
    await Promise.all(cards.map((g, i) => sleep(i * 300).then(async () => {
      const { s, key } = list[i], P = plateLocal(key);
      const p2 = pillar(P, 6, col);
      sfx("beam"); sfx("phase", { rate: .8, delay: .15 });
      await tween(300, t => { p2.scale.x = t * 1.8; }, ease.out);
      g.visible = true; g.position.copy(P);
      await directorBeatTween(450, t => { g.scale.set(Math.max(.01, t), 1 + (1 - t) * .5, 1); g.visible = t > .9 || Math.random() < .7; }, ease.out);
      g.visible = true;
      await tween(250, t => { p2.scale.x = 1.8 * (1 - t); }, ease.in);
      p2.userData.remove();
      await landCard(g, s, key);
    })));
    await dolly(0, null, 500);
  },

  // 強風: 吹き飛ばされて、木の葉みたいにひらひら席へ舞い降りる
  async wind(list, cards) {
    const W = V.visW, H = V.visH, toRight = Math.random() < .5;
    const gust = stageGust(toRight ? 1 : -1);
    bubble("ビュオォォ！", v3(toRight ? -W * .3 : W * .3, H * .3, .5), 1000);
    const gusting = tween(2000, t => gust.userData.progress(t), ease.linear);
    await sleep(400);
    const p0 = cards.map(g => g.position.clone()), s0 = cards.map(g => g.scale.x);
    await tween(1200, t => cards.forEach((g, i) => {
      g.position.set(lerp(p0[i].x, toRight ? W + 4 : -W - 4, t), p0[i].y + Math.sin(t * Math.PI * 3 + i) * 1.1 - t, p0[i].z + t * 2);
      g.rotation.set(t * 9, t * 6 * (toRight ? 1 : -1), t * (12 + i * 3) * (toRight ? -1 : 1));
      g.scale.setScalar(s0[i] * (1 - t * .4));
    }), ease.in);
    gusting.then(() => gust.userData.remove());
    dolly(.1, list[0].key, 1400);
    await sleep(500);
    await Promise.all(cards.map((g, i) => sleep(i * 300).then(async () => {
      const { s, key } = list[i], P = plateLocal(key);
      const start = v3(P.x + (P.x > 0 ? -1 : 1) * W * .3, H / 2 + 1.5, -2);
      await directorBeatTween(2300, t => {
        const p = start.clone().lerp(P, t);
        p.x += Math.sin(t * Math.PI * 3.5 + i) * W * .22 * (1 - t);
        g.position.copy(p);
        g.scale.setScalar(lerp(V.heroK * .45, 1, t));
        g.rotation.set(Math.sin(t * Math.PI * 3) * .9 * (1 - t), Math.sin(t * Math.PI * 2.3) * .6 * (1 - t), Math.sin(t * Math.PI * 7) * .5 * (1 - t));
      }, ease.linear);
      g.rotation.set(0, 0, 0);
      await landCard(g, s, key, "pop");
    })));
    await dolly(0, null, 500);
  },

  // せり上がり: カードが席の光の柱に吸い込まれ、札が浮かびながら名前が出る
  async rise(list, cards) {
    const pillars = list.map(({ key }) => {
      const W = seatW(key), m = stageActor(buildRiseBeam);
      m.material.uniforms.uOpacity.value = 0;
      V.scene.add(m);
      aimBeam(m, v3(W.x, 11, W.z), v3(W.x, 0, W.z), .95);
      return m;
    });
    sfx("powerup");
    await Promise.all(cards.map((g, i) => {
      const P = plateLocal(list[i].key), p0 = g.position.clone(), s0 = g.scale.x;
      return tween(900, t => {
        g.position.copy(bez(p0, p0.clone().lerp(P, .5).add(v3(0, 2.5, 1)), P.clone().add(v3(0, 1.4, 0)), t));
        g.scale.setScalar(lerp(s0, .5, t));
        pillars[i].material.uniforms.uOpacity.value = .6 * t;
      }, ease.inOut);
    }));
    cards.forEach(dropCard);
    await directorBeatTween(700, t => list.forEach(({ key }) => {
      const o = V.seat[key];
      o.jump = 1.3 * t; o.pivot.scale.setScalar(1 + .6 * t); o.flipper.rotation.y = Math.PI + t * Math.PI * 4;
    }), ease.out);
    for (const { s, key } of list) { V.seat[key].flipper.rotation.y = Math.PI; land(s, key, "flip"); await sleep(220); }
    await sleep(700);
    await tween(450, t => {
      list.forEach(({ key }) => { const o = V.seat[key]; o.jump = 1.3 * (1 - t); o.pivot.scale.setScalar(1 + .6 * (1 - t)); });
      pillars.forEach(m => { m.material.uniforms.uOpacity.value = .6 * (1 - t); });
    }, ease.inOut);
    pillars.forEach(m => m.userData.remove());
    list.forEach(({ key }) => { V.seat[key].jump = 0; V.seat[key].pivot.scale.setScalar(1); });
  },

  // スポットライト: 暗くなった教室で、ライトが2つの席に止まり、そこへカードが飛ぶ
  async spot(list, cards, { motion = directorBeatTween, release } = {}) {
    const roomLight = V.uniforms.uDim;
    const cover = V.veilMesh.material;
    const dim = release ? roomLight.value : 1;
    const opacity = cover.opacity;
    await tween(300, t => {
      roomLight.value = lerp(dim, .4, t);
      if (release) cover.opacity = lerp(opacity, 0, t);
    }, ease.out);
    V.spotLock = [0, 1, 2, 3].map(i => seatW(list[i % list.length].key).setY(0));
    V.spotLockAmt = 0;
    sfx("suspense");
    await tween(600, t => { V.spotLockAmt = t; }, ease.inOut);
    const flights = cards.map((g, i) => {
      const { s, key } = list[i], P = plateLocal(key), p0 = g.position.clone(), s0 = g.scale.x;
      return sleep(i * 200).then(() => {
        sfx("whoosh");
        return motion(950, t => { g.position.copy(bez(p0, p0.clone().lerp(P, .4).add(v3(0, 2.2, 1)), P, t)); g.scale.setScalar(lerp(s0, 1, t)); }, ease.inOut);
      }).then(() => landCard(g, s, key));
    });
    await Promise.all([release?.(), ...flights]);
    await sleep(600);
    await tween(400, t => { roomLight.value = lerp(.4, 1, t); V.spotLockAmt = 1 - t; }, ease.inOut);
    V.spotLock = null;
  },
};
const TRAVEL_NEEDS = { decoy: 1 };

const PAIR_FEINTS = { detour: feintDetour, clone: feintClone, swap: feintSwap, rebound: feintRebound, suction: feintSuction, toast: feintToast, rabbit: feintRabbit, "cat-chase": feintCatChase };

// コント用の小道具。カード本体や共有テクスチャは破棄対象に含めない。
function pairProps() {
  const root = new THREE.Group(), assets = new Set();
  V.stage.add(root);
  const own = asset => { assets.add(asset); return asset; };
  const ball = own(new THREE.SphereGeometry(1, 24, 16));
  // 大きな面が会場の反射で白飛びしないよう、視線と法線に対して固定した照明を使う。
  const paint = color => own(new THREE.ShaderMaterial({
    uniforms: { tint: { value: new THREE.Color(color) } },
    vertexShader: `
      varying vec3 n;
      void main() {
        n = normalMatrix * normal;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      varying vec3 n;
      uniform vec3 tint;
      void main() {
        vec3 N = normalize(n);
        float key = max(0., dot(N, vec3(-.38,.55,.74)));
        float gloss = pow(max(0., dot(N, normalize(vec3(-.27,.44,1.)))), 36.);
        float rim = pow(1.-abs(N.z), 3.);
        vec3 color = tint * (.34 + .66 * key) + .23 * gloss + rim * vec3(.07,.14,.22);
        gl_FragColor = vec4(min(color, vec3(.88)), 1.);
      }`
  }));
  const light = (color, power = 1) => own(new THREE.MeshBasicMaterial({color: hdr(color, power)}));
  function put(parent, object, x, y, z) {
    parent.add(object);
    object.position.set(x, y, z);
    return object;
  }
  const group = (parent, x=0, y=0, z=0) => put(parent, new THREE.Group(), x, y, z);
  function mesh(parent, geometry, material, x, y, z, w=1, h=w, d=w) {
    const m = put(parent, new THREE.Mesh(own(geometry), material), x, y, z);
    m.scale.set(w, h, d);
    return m;
  }
  function oval(parent, material, x, y, z, w, h, d) {
    return mesh(parent, ball, material, x, y, z, w, h, d);
  }
  function sound(file, vol, rate=1, pan=0) {
    const buffer = SND.buf[file + ".mp3"];
    if (buffer && SND.ctx?.state === "running") playSfxBuffer(buffer, {vol, rate, pan});
  }
  function dispose() {
    root.removeFromParent();
    assets.forEach(resource => resource.dispose());
  }
  return {root, paint, light, group, mesh, oval, sound, dispose};
}

// 名札と抽選結果を組にしたまま投影位置の左から並べる。
function pairDelivery(list, cards) {
  return list.map(({s,key}, i) => {
    const end = plateLocal(key);
    return {s, key, card:cards[i], screenX:end.x / (1-end.z/STAGE_D)};
  }).sort((a,b) => a.screenX-b.screenX).map((a,i) => ({...a, side:i ? 1 : -1}));
}

// 画面上の始点・幅から実席へ。小道具も同じ変換を使って手渡す。
function pairDeliveryPose(a, startX, startY, size, u, dx, dy, onStage=false) {
  const end = plateLocal(a.key), depth = 1-end.z/STAGE_D;
  const z = onStage ? 0 : end.z*u, factor = 1-z/STAGE_D;
  a.card.position.set((lerp(startX,end.x/depth,u)+dx)*factor,
    (lerp(startY,end.y/depth,u)+dy)*factor,z);
  a.card.scale.setScalar(lerp(size,1/depth,u)*factor);
}

function feintAboveSeat(key, height) {
  const point = seatW(key);
  point.y += height;
  return toLocal(point);
}

async function playPairFeint(effect, list, cards, k, reveal) {
  // すべて名前公開から着地まで、各演出が一貫して担当する。
  await PAIR_FEINTS[effect](list, cards, k, reveal);
}

/* ---------------- 進行 ---------------- */
let introDeck2 = null, travelDeck2 = null, lastI2 = null, lastT2 = null, pairCount = 0, pairTotal = 0;
let pairIntroCursor=0,pairTravelCursor=0;
const PAIR_INTRO_ORDER=["particles","beat:hologram","shell","beat:ribbon","meteor","beat:rise","warp","beat:orbit","curtain","beat:prism","roulette","beat:comet","search","beat:iris","glitch","beat:split","gyroscope","starMap","crystalRise","depthGates","show2Chalk","show2Hologram","show2Ribbon","show2Freeze","pop"];
const PAIR_TRAVEL_ORDER=["arc","rockets","teleport","meteorDrop","lightRails","doubleHelix","ufo","bounce","ringSlalom","spot","ceilingCrane","decoy","rise","wind","dive","cats"];
function pairFixedChoice(list,cursor,ok){for(let i=0;i<list.length;i++){const j=(cursor+i)%list.length;if(ok(list[j]))return [list[j],(j+1)%list.length];}return [list.find(ok),cursor];}
function resetPairDeck(total = 0) {
  pairIntroCursor=pairTravelCursor=0;
  introDeck2 = new Deck(Object.keys(INTRO2).filter(name => show2Config.newEffects || !name.startsWith('show2')));
  travelDeck2 = new Deck(Object.keys(TRAVEL2).filter(name => ENABLE_CAT || name !== "cats"));
  lastI2 = lastT2 = null;
  pairCount = 0;
  pairTotal = total;
}

function pairLabel(index) {
  const number = pairCount + index + 1;
  return number === pairTotal ? "ラスト！" : `${number}人目`;
}

// force: { intro, travel } で演出を指定できる
async function announcePair(list, force = {}) {
  const previousPause = show2State.canPauseNow;
  show2State.canPauseNow = true;
  try {
  const pending = pendingExcept(list).length;
  const crane = force.intro === "crane";
  const feint = list.length === 2 && Object.hasOwn(PAIR_FEINTS, force.intro);
  const featured = crane || feint;
  // 指定演出に差し替えても、既存の演出順はその回の分だけ進める。
  let intro=featured ? null : force.intro;
  if(!intro&&directorBeatEnabled)[intro,pairIntroCursor]=pairFixedChoice(PAIR_INTRO_ORDER,pairIntroCursor,x=>x!==lastI2&&(Object.hasOwn(INTRO2,x)&&(show2Config.newEffects||!x.startsWith("show2"))||show2Config.newEffects&&x.startsWith("beat:")));
  intro ||= introDeck2.draw(x => x !== lastI2);
  const forcedTravel = !featured && (ENABLE_CAT || force.travel !== "cats") ? force.travel : null;
  let travel=forcedTravel;
  if(!travel&&directorBeatEnabled)[travel,pairTravelCursor]=pairFixedChoice(PAIR_TRAVEL_ORDER,pairTravelCursor,x=>Object.hasOwn(TRAVEL2,x)&&x!==lastT2&&(ENABLE_CAT||x!=="cats")&&(TRAVEL_NEEDS[x]||0)<=pending);
  travel ||= travelDeck2.draw(x => x !== lastT2 && (TRAVEL_NEEDS[x] || 0) <= pending);
  lastI2 = intro; lastT2 = travel;
  const { k, xs } = pairLayout(list.length);
  const handoff = force.vaultHandoff;
  const cards = handoff ? [handoff.card] :
    list.map(({ s }, i) => { const g = pairCard(s, pairLabel(i), k); g.position.set(xs[i], 0, 0); g.visible = false; return g; });
  try {
    show2SetPhase("reveal","NEXT REVEAL");focusAnnouncement(list.map(({ key }) => key));
    boostGroove(2100, .24);
    if (!handoff) veil(true, 400);
    if (crane) {
      await playCraneReveal(list, cards, k,
        () => show2SetPhase("reveal", "NOW REVEALING", list.map(x => x.s.name)),
        release => TRAVEL2.spot(list, cards, { motion: tween, release }));
    } else if (feint) {
      await playPairFeint(force.intro, list, cards, k,
        () => show2SetPhase("reveal", "NOW REVEALING", list.map(x => x.s.name)));
    } else if (handoff) {
      show2SetPhase('reveal','NOW REVEALING',list.map(x=>x.s.name));
    } else if (intro.startsWith("beat:")) {
      await directorChoreographedIntro(intro.slice(5),list,cards,k,force.hold ?? show2Config.holdMs);
    } else {
    await INTRO2[intro](list, cards, k);
    show2SetPhase('reveal','NOW REVEALING',list.map(x=>x.s.name));
    for (let i = 0; i < cards.length; i++) {
      burst(cards[i].position, hdr(HEX[list[i].s.gender], 1.8), 18, 1.05, { life: .8, size: .045, grav: -.2 });
    }
    await sleep(force.hold ?? show2Config.holdMs);         // 名前を大きく見せておく
    }
    if (!featured) {
      veil(false, 500);
      await TRAVEL2[travel](list, cards, force);
    }
  } finally {
    // 途中で何かあっても、カメラや照明を元に戻し、全員を着地させる
    cards.forEach(dropCard);
    focusAnnouncement();
    if (V.camRig) await camHome(400);
    V.spotLock = null; V.spotSpeed = 1; V.spotFocus = 0;
    V.uniforms.uDim.value = 1;
    for (const { s, key } of list) if (hidden.has(key)) await land(s, key, "pop");
    veil(false, 200);
  }
  pairCount += list.length;
  show2React();
  const settleRound=async()=>{await Promise.all([sleep(750),dolly(0,null,600)]);};
  if(V.arena&&hidden.size>3&&(pairCount===8||pairCount===24))await arenaDuring(settleRound,["crowd"],false,4200);
  else await settleRound();
  } finally { show2State.canPauseNow = previousPause; }
}

// 動画の組には最前列中央と直後の最大2人を入れる。通常の組は2人ずつ。
function makeRounds(order) {
  const rounds = [];
  if (!order.length) return rounds;
  const fi = order.indexOf(FRONT_ROW.key);
  const addPairs = (start, end) => {
    for (let i = start; i < end; i += 2) rounds.push(order.slice(i, Math.min(end, i + 2)));
  };
  if (fi >= 0) {
    addPairs(0, fi);
    const videoEnd = Math.min(order.length, fi + FRONT_ROW.fromLast);
    rounds.push(order.slice(fi, videoEnd));
    if (videoEnd === order.length) return rounds;
    addPairs(videoEnd, order.length - 1);
  } else {
    addPairs(0, order.length - 1);
  }
  rounds.push(order.slice(-1));
  return rounds;
}

/* ---------------- 起動時の準備 ----------------
   演出で初めて使う物が出た瞬間に、描画プログラムの準備で一瞬止まる (カクつく) のを防ぐため、
   起動時に一度ずつ作って準備させ、見えない状態で残しておく */
async function warmUpShaders() {
  V.frontImpactRings = buildFrontImpactRings();
  const g = new THREE.Group();
  V.stage.add(g);
  const ufo = stageUfo();
  ufo.beam.visible = true;
  const wind = stageGust(1);
  wind.userData.progress(.5);
  const confetti = stageActor(buildConfetti, CONFETTI_COUNT);
  confetti.count = 1;
  const actors = [
    wind, ufo.g, confetti, stageActor(buildRocket), stageActor(buildRocket),
    stageActor(buildClock), stageActor(buildZs), stageActor(buildWarpTunnel), stageActor(buildCurtains),
    stageActor(buildTeleportPillar), stageActor(buildTeleportPillar), stageActor(buildRiseBeam), stageActor(buildRiseBeam),
    stageActor(buildShockwave), stageActor(buildShockwave), stageActor(buildShockwave),
    stageActor(showRingRig), stageActor(showCrystalRig), stageActor(showConstellation), stageActor(showLightRails),
    ...(ENABLE_CAT ? CAT_COATS.map(coat => stageActor(buildCat, coat)) : []),
  ];
  const glass = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), new THREE.ShaderMaterial({
    vertexShader: GLASS_VERT, fragmentShader: GLASS_FRAG,
    uniforms: { uColor: { value: new THREE.Color(1, 1, 1) }, uOpacity: { value: 1 } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  }));
  const balls = new THREE.InstancedMesh(new THREE.SphereGeometry(.1, 8, 6), new THREE.MeshPhysicalMaterial({ metalness: .15, roughness: .15, clearcoat: 1 }), 2);
  balls.setColorAt(0, new THREE.Color(1, 1, 1));
  balls.setColorAt(1, new THREE.Color(1, 0, 0));
  const gift = new THREE.Mesh(new THREE.TorusKnotGeometry(.1, .03, 16, 4), new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: .3, metalness: .8, emissive: 0x553300, emissiveIntensity: .4 }));
  g.add(glass, balls, gift);
  const cards = [0, 1, 2].map(() => pairCard(studentsOriginal[0], "1人目", 1));
  const pv = V.particles.pts.visible, cv = V.card.obj.visible, sv = V.sparks.pts.visible;
  V.particles.pts.visible = true;
  V.card.obj.visible = true;
  V.sparks.pts.visible = true;
  const culled = [];
  V.stage.traverseVisible(object => {
    if (object.geometry && object.frustumCulled) {
      culled.push(object);
      object.frustumCulled = false;
    }
  });
  try {
    V.deskVault?.warmup(true);
    await V.renderer.compileAsync(V.scene, V.camera);
    V.composer.render();
    if (V.lightBloom) {
      setReducedEffects(true);
      V.composer.render();
    }
    V.renderer.getContext().finish();
  } finally {
    V.deskVault?.warmup(false);
    setReducedEffects(false);
    culled.forEach(object => { object.frustumCulled = true; });
    V.frontImpactRings.visible = false;
    V.particles.pts.visible = pv;
    V.card.obj.visible = cv;
    V.sparks.pts.visible = sv;
    // 非表示の代表素材を残し、コンパイル済みのプログラムを保持する。
    g.visible = false;
    cards.forEach(dropCard);
    actors.forEach(actor => actor.userData.remove());
  }
}
