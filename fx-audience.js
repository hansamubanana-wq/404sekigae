"use strict";

// to[i] は移動前の位置 i のカップが着く位置。lane は手前を通る方向。
const CUP_MOVES = [
  {to:[1,0,2], lane: 1, ms:980},
  {to:[0,2,1], lane:-1, ms:860},
  {to:[2,0,1], lane: 1, ms:1430},
  {to:[0,1,2], lane:-1, ms:730, feint:true},
  {to:[0,2,1], lane: 1, ms:740},
  {to:[1,2,0], lane: 1, ms:1320},
  {to:[0,2,1], lane:-1, ms:680},
  {to:[1,0,2], lane: 1, ms:620},
  // 右側のフェイントから、前半と逆のレーンで3個を回す。
  {to:[0,1,2], lane: 1, ms:780, feint:true, right:true},
  {to:[1,2,0], lane:-1, ms:1350},
  {to:[1,0,2], lane: 1, ms:740},
  {to:[0,2,1], lane:-1, ms:690},
  {to:[2,0,1], lane:-1, ms:1300},
  {to:[1,0,2], lane:-1, ms:620},
];
const CUP_GAP = .69;

function cupPath(move,i,t) {
  if (t === 1) return [CUP_GAP*(move.to[i]-1),0];
  const dx = move.to[i]-i;
  const u = .5-.5*Math.cos(Math.PI*t);
  const left = move.right ? 1 : 0;
  if (move.feint && (i===left || i===left+1)) {
    // 途中で折り返す。位置も奥行きも同じ軌道を戻る。
    const a = .35*Math.sin(Math.PI*t)**2;
    const dir = i===left ? 1 : -1;
    return [CUP_GAP*(i-1+dir*a),dir*move.lane*.338*2*Math.sqrt(a*(1-a))];
  }
  // 3個の巡回では、長距離を進む1個が他の2個とすれ違う間、前後の間隔を保つ。
  const cycle = move.to[0]===2 || move.to[2]===0;
  const depth = cycle ? Math.sin(Math.PI*.5*Math.min(1,t*3.1,(1-t)*3.1)) : Math.sin(Math.PI*t);
  return [CUP_GAP*(i-1+dx*u),Math.sign(dx)*move.lane*.338*depth];
}

async function shuffleCups(rig,state) {
  const {slots,moves,gap} = rig;
  for (const [j,move] of moves.entries()) {
    const from = state.aim;
    const aim = move.right ? gap/2 : move.to[2]===2 ? -gap/2 : move.to[0]===0 ? gap/2 : 0;
    sfx("whoosh",{vol:.28,rate:1+.385*j/(moves.length-1)});
    await tween(move.ms,t=>{
      const arc = Math.sin(Math.PI*t);
      state.aim = lerp(from,aim,smoothGroove(t*1.7))+.10*Math.sin(2*Math.PI*t);
      state.slide = (t-.5)*gap*move.lane;
      state.sweep = state.lift = arc;
      slots.forEach(({token},i)=>{
        const [x,z] = cupPath(move,i,t);
        token.position.set(x,0,z);
      });
    },ease.linear);
    const before = slots.slice();
    move.to.forEach((dest,i)=>{ slots[dest] = before[i]; });
    if (j<moves.length-1) await sleep(move.feint ? 180 : 100);
  }
}

function audienceBooth(list) {
  const group = new THREE.Group();
  group.position.set(0,1.244,PODIUM_Z);
  V.scene.add(group);
  const gap = CUP_GAP;
  const x = i => (i-(list.length-1)/2)*gap;
  const resources = new Set();
  const keep = obj => { resources.add(obj); return obj; };
  const metal = keep(new THREE.MeshStandardMaterial({color:0x273651,metalness:.68,roughness:.24}));
  const edge = keep(new THREE.MeshBasicMaterial({color:hdr(0x49e6f9,.88)}));
  const gold = keep(new THREE.MeshBasicMaterial({color:hdr(0xfbbf24,1.65)}));
  const surface = new THREE.Mesh(keep(new V.RoundedBox(2.44,.045,1.16,2,.02)),metal);
  surface.position.y = -.024;
  group.add(surface);
  // 側面に沿わせた絵と、俯瞰で見える天面の絵は同じテクスチャを使う。
  const print = V.cupPrint || keep(new THREE.TextureLoader().load("media/mc/futaba-cup.png"));
  print.colorSpace = THREE.SRGBColorSpace;
  const decal = keep(new THREE.MeshBasicMaterial({map:print,transparent:true,depthWrite:false,toneMapped:false}));
  const curved = keep(new THREE.CylinderGeometry(.235,.306,.296,24,1,true,-.575,1.15));
  const top = keep(new THREE.PlaneGeometry(.28,.28));
  const enamel = keep(new THREE.MeshStandardMaterial({color:0x285590,metalness:.22,roughness:.36}));
  const shell = keep(new THREE.CylinderGeometry(.217,.313,.405,48));
  const rim = keep(new THREE.TorusGeometry(.309,.012,8,48));
  const light = new THREE.PointLight(0xfff0d0,1.15,4);
  light.position.set(-.45,1.6,1.25);
  group.add(light);
  const slots = list.map((entry,i) => {
    const token = new THREE.Group();
    group.add(token);
    const card = pairCard(entry.s,"",.313);
    token.add(card);
    card.position.y = .157;
    const cup = new THREE.Group();
    token.add(cup);
    const body = new THREE.Mesh(shell,enamel);
    const face = new THREE.Mesh(curved,decal);
    face.position.y = -.013;
    const cap = new THREE.Mesh(top,decal);
    cap.rotation.x = -Math.PI/2;
    cap.position.y = .205;
    body.add(face,cap);
    body.position.y = .209;
    cup.add(body);
    for (const [y,size] of [[.016,1],[.367,.735],[.412,.705]]) {
      const line = new THREE.Mesh(rim,edge);
      line.rotation.x = Math.PI/2;
      line.scale.setScalar(size);
      line.position.y = y;
      cup.add(line);
    }
    return {entry,token,card,cup,destination:i};
  });
  // カップの親ではなく、教卓の前縁に固定。上向きの印は常に中央の位置を指す。
  const front = list[1].key === FRONT_ROW.key;
  const sign = makeCanvas(768,186);
  const ink = sign.getContext("2d");
  ink.fillStyle = "#ffcf58";
  ink.beginPath();
  ink.roundRect(3,30,762,153,24);
  ink.fill();
  ink.beginPath();
  ink.moveTo(344,34); ink.lineTo(384,0); ink.lineTo(424,34); ink.fill();
  const lettering = makeCanvas(sign.width,sign.height);
  const pen = lettering.getContext("2d");
  pen.fillStyle = "#10182c";
  pen.font = '900 115px "Cup Noto","Yu Gothic",sans-serif';
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  pen.fillText(front ? "最前列中央" : "中央のカップ",384,110,712);
  // 背景と文字は一度だけ転送。文字の左端を固定して表示範囲だけを伸ばす。
  const textMap = keep(canvasTex(lettering));
  const letters = new THREE.Mesh(keep(new THREE.PlaneGeometry(.81,.196)),
    keep(new THREE.MeshBasicMaterial({map:textMap,transparent:true,depthWrite:false,toneMapped:false})));
  const plaque = new THREE.Mesh(keep(new THREE.PlaneGeometry(.81,.196)),
    keep(new THREE.MeshBasicMaterial({map:keep(canvasTex(sign)),transparent:true,toneMapped:false})));
  plaque.position.set(0,-.057,.649);
  plaque.rotation.x = -.24;
  plaque.visible = false;
  letters.position.z = .001;
  plaque.add(letters);
  group.add(plaque);
  const mark = new THREE.Mesh(keep(new THREE.BoxGeometry(gap*.87,.025,.045)),gold);
  mark.position.set(x(1),.003,.365);
  mark.visible = false;
  group.add(mark);
  function writeLabel(t) {
    plaque.visible = mark.visible = true;
    letters.visible = t>0;
    letters.position.x = .405*(t-1);
    letters.scale.x = textMap.repeat.x = t;
  }
  const moves = CUP_MOVES;
  for (const move of [...moves].reverse()) {
    const after = slots.slice();
    move.to.forEach((dest,i)=>{ slots[i] = after[dest]; });
  }
  slots.forEach(({token},i) => token.position.x = x(i));
  function cover({cup,card},t) {
    cup.position.y = .32*Math.sin(t*Math.PI);
    cup.position.z = -.22*(1-t);
    card.position.z = .32*(1-t);
    card.rotation.x = -t*1.42;
    card.position.y = .015+.146*Math.cos(1.42*t);
    card.visible = t < .995;
  }
  // 中央の縁だけを暖色に変える。左右のカップには共通の青い素材を残す。
  const trim = keep(edge.clone());
  const keyLight = new THREE.PointLight(0xffbc49,0,1.85);
  keyLight.position.set(0,.73,.52);
  group.add(keyLight);
  const foil = new THREE.InstancedMesh(keep(new THREE.PlaneGeometry(.025,.06)),
    keep(new THREE.MeshBasicMaterial({side:THREE.DoubleSide})),88);
  const chip = new THREE.Object3D();
  foil.visible = foil.frustumCulled = false;
  group.add(foil);
  for (let i=0;i<foil.count;i++) foil.setColorAt(i,hdr([0xffbe37,0xffebae,0x60dcff][i%3],1.25));
  function shower(t) {
    foil.visible = t<1;
    for (let i=0;i<foil.count;i++) {
      const side = i%2 ? 1 : -1;
      const u = Math.max(0,t*2.1-(i%9)*.022);
      const speed = 1.85+.95*Math.sin(i*73)**2;
      chip.position.set(side*(.46+u*(.14+.66*Math.sin(i*47))),
        .18+speed*u-1.72*u*u,.12+.33*Math.sin(i*13+u));
      chip.rotation.set(i+u*9,i*3+u*5,i*7+side*u*6);
      chip.scale.setScalar(smoothGroove(u*14)*(1-smoothGroove((u-1.25)/.5)));
      chip.updateMatrix();
      foil.setMatrixAt(i,chip.matrix);
    }
    foil.instanceMatrix.needsUpdate = true;
  }
  // 名札の後ろから放射状に伸びる金の光。1回だけ広がって消える。
  const rays = new THREE.InstancedMesh(keep(new THREE.PlaneGeometry(1,1)),
    keep(new THREE.MeshBasicMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending})),48);
  rays.visible = rays.frustumCulled = false;
  group.add(rays);
  for (let i=0;i<rays.count;i++) rays.setColorAt(i,hdr(i%3 ? 0xffbc45 : 0xfff1bc,1.25));
  function radiate(t) {
    rays.visible = t>0 && t<1;
    rays.material.opacity = .86*(1-smoothGroove(t));
    for (let i=0;i<rays.count;i++) {
      const angle = i*2*Math.PI/rays.count + t*.08;
      const speed = .69+.31*Math.cos(i*2.4);
      const radius = .13 + speed*ease.out(t);
      const length = .025 + speed*.57*Math.sin(Math.PI*t);
      chip.position.set(Math.cos(angle)*radius,.34+Math.sin(angle)*radius,.31);
      chip.rotation.set(0,0,angle);
      chip.scale.set(length,i%3 ? .009 : .016,1);
      chip.updateMatrix();
      rays.setMatrixAt(i,chip.matrix);
    }
    rays.instanceMatrix.needsUpdate = true;
  }
  function spotlight(t) {
    trim.color.copy(edge.color).lerp(gold.color,t);
    keyLight.intensity = .68*t;
    light.intensity = 1.15-.86*t;
  }
  return {group,slots,mark,plaque,front,moves,writeLabel,cover,x,gap,trim,spotlight,shower,radiate,dispose() {
    rays.dispose();
    foil.dispose();
    slots.forEach(({card}) => dropCard(card));
    group.removeFromParent();
    resources.forEach(r => r.dispose());
  }};
}

// 通常の待機モーションの後に手首の目標を与える。腕の長さと肘は既存のIKに任せる。
function audienceDealer(state) {
  const h = mcHost;
  if (!h?.arms) return () => {};
  const {actor,arms,body,head} = h;
  const start = actor.position.clone(), scale = actor.scale.clone(), visible = actor.visible;
  const mic = arms[0].mic;
  const remove = addFrameHook((dt,time) => {
    actor.visible = true;
    const talk = state.talk;
    const voice = state.meter ? mcVoiceLevel(state.meter,state.wave,state.bands,h.voiceShape) : 0;
    poseMcWaiting(h,time,voice,0,false);
    const {mix,aim,sweep,lift} = state;
    actor.scale.copy(scale).multiplyScalar(1+.17*mix);
    actor.position.set(lerp(start.x,aim*.54,mix),start.y,lerp(start.z,PODIUM_Z-.72-.33*state.dealing,mix));
    head.rotation.x = (.10+.19*sweep-.15*state.present-.13*talk+.035*voice)*mix;
    const {look,listen,surprise} = state;
    head.rotation.y = .36*aim + .39*look - .24*listen;
    head.rotation.x += .16*Math.abs(look) - .14*listen - .19*surprise;
    head.rotation.z += .21*listen - .085*look;
    body.rotation.z += .105*listen;
    for (const {eye,pupil,brow,side} of h.eyes) {
      pupil.position.x += .022*look;
      pupil.position.y -= .016*Math.abs(look);
      eye.scale.y *= 1-.22*Math.abs(look)+.21*surprise;
      brow.position.y += .035*surprise+.032*listen*(side>0 ? 1 : .25)-.016*Math.abs(look);
      brow.rotation.z += side*(.21*listen-.23*Math.abs(look));
    }
    if (surprise && !state.meter) h.mouth.morphTargetInfluences[3] = .88*surprise;
    body.rotation.x = (.055+.065*sweep)*mix*(1-.65*state.dealing);
    body.position.x = .08*aim;
    mic.visible = mix < .35 || talk > .08;
    if (mix < .01) return;
    for (const arm of arms) {
      const side = arm.side;
      const reach = sweep*clamp01(.85+side*aim*1.4);
      const tx = side*(.36-.15*reach)+.28*aim+state.slide*reach;
      const grip = state.present;
      const wristX = lerp(tx,side*.31,grip);
      const wristY = lerp(1.22+.12*lift+.055*reach+.10*state.dealing,1.34,grip);
      placeMcArm(h,arm,lerp(side*.34,wristX,mix),lerp(.84,wristY,mix),
        lerp(.05,lerp(.24+.25*reach,.48,grip),mix));
      orientMcHand(h,arm.palm,h.axis.set(-side*.25,-.57,1).normalize(),side*1.1);
    }
    if (talk > 0) {
      const hand = arms[0].palm.position;
      placeMcArm(h,arms[0],lerp(hand.x,-.165,talk),lerp(hand.y,1.42,talk),lerp(hand.z,.37,talk));
      placeMcArm(h,arms[1],.36-.22*talk,1.22+.055*talk,.24+.235*talk);
      poseMcHands(h,talk,talk,0);
    }
    if (listen) {
      const hand = arms[1].palm.position;
      placeMcArm(h,arms[1],lerp(hand.x,.33,listen),lerp(hand.y,1.65,listen),lerp(hand.z,.12,listen));
      orientMcHand(h,arms[1].palm,h.axis.set(-.25,.2,1).normalize(),.25);
    }
    arms[1].open.visible = true;
    arms[1].fist.visible = false;
  });
  return () => {
    remove();
    actor.position.copy(start);
    actor.scale.copy(scale);
    actor.visible = visible;
    body.rotation.x = 0;
    mic.visible = true;
    poseMcWaiting(h,V.time,0,0,false);
  };
}

const cupVoices = new Map();
async function prepareCupVoice(path) {
  if (!SND.ctx) return null;
  if (!cupVoices.has(path)) {
    const buffer = await loadMcAsset(path,signal=>decodeMcVoice(SND.ctx,path,signal));
    if (buffer) cupVoices.set(path,buffer);
    return buffer;
  }
  return cupVoices.get(path);
}

function playCupVoice(state,buffer) {
  state.meter = SND.ctx.createAnalyser();
  state.meter.fftSize = 512;
  state.wave = new Float32Array(state.meter.fftSize);
  state.bands = new Uint8Array(state.meter.frequencyBinCount);
  return playSfxBuffer(buffer,{vol:1,rate:TIME_SCALE,meter:state.meter});
}

async function callCupPosition(rig,state,buffer,beforeLift=false) {
  const label = document.createElement("div");
  label.className = "caption cup-call";
  label.textContent = rig.front ? "最前列中央は…" : "中央のカップに注目！";
  if (beforeLift) {
    label.classList.add("cup-reveal");
    label.textContent = "真ん中のカップに注目。中にいるのは…";
  }
  await speakAtCups(state,label,buffer,1480,false,beforeLift);
}

// 予告・座席コール・問いかけの字幕とマイク、口の動きを同じ音源に合わせる。
async function speakAtCups(state,label,buffer,minimumMs,waitForReply=false,beforeLift=false) {
  let audio;
  try {
    if (buffer && SND.ctx?.state === "running") await tween(260,t=>state.talk=t);
    document.body.append(label);
    if (buffer && SND.ctx?.state === "running") {
      bgmDuck(true,beforeLift ? 0 : .24);
      audio = playCupVoice(state,buffer);
    }
    const ms = audio ? buffer.duration*1000 : minimumMs;
    await tween(ms,t=>{
      state.aim = .18*Math.sin(Math.PI*t);
      state.sweep = .6*Math.sin(Math.PI*t);
    },ease.linear);
    if (state.talk) await tween(250,t=>state.talk=1-t);
    if (audio && !beforeLift && !waitForReply && ms < minimumMs) bgmDuck(false);
    if (ms < minimumMs) await sleep(minimumMs-ms);
    if (waitForReply) {
      if (audio) bgmDuck(false);
      // 問いを残して耳に手を添え、客席の声を待つ。
      await tween(3000,t=>{
        state.listen = smoothGroove(t/.21)*smoothGroove((1-t)/.22);
        state.aim = .26*state.listen*Math.sin(2*Math.PI*t);
      },ease.linear);
    }
  } finally {
    label.remove();
    state.meter?.disconnect();
    state.meter = null;
    state.listen = state.talk = state.aim = state.sweep = 0;
    if (audio) { audio.stop(.04); if (!beforeLift) bgmDuck(false); }
  }
}

async function cupPrompt(rig,state,remember) {
  const panel = document.createElement("div");
  panel.className = "cup-prompt "+(remember ? "cup-memory" : "cup-question");
  const title = document.createElement("strong");
  title.textContent = remember ? "名前と位置を覚えてください" :
    (rig.front ? "最前列中央は誰？" : "真ん中のカップは誰？");
  panel.append(title);
  const row = document.createElement("div");
  if (remember) row.textContent = "このあとカップをシャッフルします";
  else {
    // 正解を並び順で明かさないように出席番号順で表示する。
    for (const {entry} of [...rig.slots].sort((a,b)=>a.entry.s.no-b.entry.s.no)) {
      const name = document.createElement("span");
      name.textContent = entry.s.name;
      row.append(name);
    }
  }
  panel.append(row);
  const voice = await (remember ? rig.reminder : rig.question);
  await speakAtCups(state,panel,voice,remember ? 8000 : 3700, !remember);
}

// 伏せた名札を胸元でめくり、読める間を置いてから対応するカップの前へ置く。
async function presentCupNames(rig,state) {
  for (const [i,{card}] of rig.slots.entries()) {
    const home = rig.x(i);
    const pose = t => {
      card.position.set(-home,.39+.02*t,.34);
      card.rotation.y = Math.PI*(1-t);
      card.scale.setScalar(.34+.105*t);
      state.present = t;
    };
    pose(0);
    card.visible = true;
    sfx("flip",{vol:.55,rate:.92+i*.07});
    await tween(315,pose);
    await sleep(620);
    await tween(410,t=>{
      const arc = Math.sin(t*Math.PI);
      state.aim = home*.57*arc;
      state.present = 1-t;
      card.position.set(-home*(1-t),lerp(.41,.161,t)+.065*arc,lerp(.34,.32,t)+.10*arc);
      card.scale.setScalar(lerp(.445,.313,t));
      card.rotation.z = -.12*home*arc;
    });
    sfx("land",{vol:.30,pan:home,rate:1+i*.1});
  }
  await cupPrompt(rig,state,true);
}

const CUP_ROLL_MS = 3200;
let cupAudio;
function cupRevealAudio(preparing=false) {
  const ctx = SND.ctx;
  if (!ctx || (!preparing && ctx.state !== "running")) return null;
  if (cupAudio?.ctx !== ctx) {
    cupAudio = {ctx,roll:vaultDrumRoll(ctx,CUP_ROLL_MS/1000),impact:vaultCardImpact(ctx),crash:vaultCymbal(ctx)};
  }
  return cupAudio;
}

// 中央の名前を見せた後、両端を先に着席させる。
async function settleSideCups(rig,state,shot) {
  const sides = [rig.slots[0],rig.slots[2]];
  const middle = rig.slots[1];
  // 中央の答えを残し、左右の名札と重ならない幅まで引く。
  await Promise.all([camGo(shot(.31,2.12),480),tween(480,t=>{
    middle.card.scale.setScalar(lerp(.568,.36,t));
    middle.card.position.set(0,lerp(.349,.21,t),lerp(.50,.32,t));
    middle.card.rotation.x = -.19*(1-t);
    rig.spotlight(1-t);
    state.present = state.lift = state.sweep = 1-t;
  })]);
  sfx("flip",{vol:.48});
  await tween(680,t=>{
    state.lift = state.sweep = Math.sin(t*Math.PI);
    sides.forEach((side,i)=>{
      const u = clamp01((t-i*.14)/.86);
      rig.cover(side,1-smoothGroove(u/.76));
      side.cup.scale.setScalar(1-smoothGroove((u-.65)/.35));
      side.card.scale.setScalar(lerp(.313,.36,u));
      side.card.position.y += .049*smoothGroove((u-.76)/.24);
    });
  },ease.linear);
  sides.forEach(side=>side.cup.visible=false);
  show2SetPhase("reveal","NOW REVEALING",sides.map(o=>o.entry.s.name));
  await sleep(650);
  const flights = sides.map(({card,entry})=>{
    V.scene.attach(card);
    return {card,from:card.position.clone(),to:V.seat[entry.key].pivot.position.clone()};
  });
  const fromAim = state.aim;
  sfx("whoosh",{vol:.64});
  await Promise.all([camHome(1300),tween(1300,t=>{
    state.aim = fromAim*(1-t);
    flights.forEach(({card,from,to},i)=>{
      const u = smoothGroove((t-.15-i*.055)/.79);
      const arc = Math.sin(Math.PI*u);
      card.position.lerpVectors(from,to,u);
      card.position.y += arc*1.55;
      card.position.x += (i ? 1 : -1)*arc*.68;
      card.quaternion.identity().slerp(V.homeQuat,u);
      card.scale.setScalar(lerp(.36,1,u)+arc*.34);
    });
  },ease.linear)]);
  await Promise.all(sides.map(({card,entry})=>landCard(card,entry.s,entry.key)));
  pairCount += 2;
  focusAnnouncement([rig.slots[1].entry.key]);
  await sleep(320);
  show2SetPhase("reveal","NOW REVEALING",[middle.entry.s.name]);
  await Promise.all([camGo(shot(.26,1.80,1.82,1.405),990),tween(990,t=>{
    middle.card.scale.setScalar(lerp(.36,.568,t));
    middle.card.position.set(0,lerp(.21,.349,t),lerp(.32,.50,t));
    middle.card.rotation.x = -.19*t;
    rig.spotlight(t);
    state.present = state.sweep = state.lift = t;
  })]);
}

// 最後の名札だけを追い、着地した席から会場全体に波を広げる。
async function landMiddleCup(rig,state,audio) {
  if (audio) {
    playSfxBuffer(audio.impact,{vol:.92});
    playSfxBuffer(audio.crash,{vol:.48});
  }
  boostGroove(2600,.50);
  sfx("applause",{vol:.42,delay:.13,duration:2.65});
  await tween(1140,t=>{
    rig.radiate(clamp01(t*1.5));
    rig.shower(t);
  },ease.linear);
  const {card,entry:{s,key}} = rig.slots[1];
  V.scene.attach(card);
  const start = card.position.clone(), end = V.seat[key].pivot.position.clone();
  const rotation = card.quaternion.clone();
  const eye = CAM.pos.clone(), view = CAM.quat.clone();
  const distance = Math.max(5.5,4.2/V.camera.aspect);
  const finish = camPoseLook(end.clone().add(v3(0,distance*.60,distance*.8)),end);
  rig.plaque.visible = false;
  sfx("whoosh",{rate:.8,vol:.75});
  await tween(1440,t=>{
    const u = smoothGroove(t);
    const arc = Math.sin(Math.PI*u);
    rig.group.scale.y = Math.max(.001,1-u);
    state.mix = state.present = state.lift = state.sweep = 1-u;
    card.position.lerpVectors(start,end,u);
    card.position.y += 1.05*arc;
    card.quaternion.slerpQuaternions(rotation,V.homeQuat,u);
    card.scale.setScalar(lerp(.568,1,u)+.26*arc);
    CAM.pos.lerpVectors(eye,finish.pos,u);
    CAM.pos.y += 1.05*arc;
    CAM.quat.slerpQuaternions(view,finish.quat,u);
  },ease.linear);
  await landCard(card,s,key);
  pairCount++;
  if (!V.frontImpactRings) V.frontImpactRings = buildFrontImpactRings();
  boostGroove(2100,.52);
  // フィナーレの曲は通常進行の showFinale に引き継ぐ。
  await frontRowLandingImpact(key,false);
}

async function openMiddleCup(rig,state,shot,audio) {
  const {slots,trim,mark} = rig;
  const winner = slots[1], {cup,card} = winner;
  for (const rim of cup.children.slice(1)) rim.material = trim;
  const close = shot(.26,1.80,1.82,1.405);
  const him = await rig.him;
  let roll,voice;
  try {
    bgmDuck(true);
    // 机の札と字幕が重ならないよう、司会の台詞中だけ少し引く。
    const lead = await rig.lead;
    await Promise.all([camGo(shot(.27,2.82,3.1,1.88),250),callCupPosition(rig,state,lead,true)]);
    const rollStart = audio?.ctx.currentTime;
    if (audio) roll = playSfxBuffer(audio.roll,{vol:1.05,rate:TIME_SCALE,at:rollStart});
    await Promise.all([camGo(close,CUP_ROLL_MS),tween(CUP_ROLL_MS,t=>{
      rig.spotlight(t);
      state.sweep = smoothGroove(t/.75);
      state.lift = .48*state.sweep;
      // 一瞬だけ縁を浮かせて止める。答えはまだ隠す。
      cup.position.y = .04*smoothGroove((t-.68)/.32);
    },ease.linear)]);
    // 最後の打音まで流し切り、カップに手を添えたまま静止する。
    roll = null;
    // 描画フレームの端数を静止時間に足さず、音声の終端を基準にする。
    const elapsed = audio ? (audio.ctx.currentTime-rollStart)*1000*TIME_SCALE : CUP_ROLL_MS;
    await sleep(Math.max(0,CUP_ROLL_MS+1500-elapsed));
    mark.visible = false;
    card.visible = true;
    // 正解が見えた瞬間に曲を切り替え、着席後も同じ曲を続ける。
    void bgm("finale",BGM_VOLUME.finale,null,.09);
    show2SetPhase("reveal","NOW REVEALING",[winner.entry.s.name]);
    card.children[1].material.color.setHex(0xffc54a).multiplyScalar(1.32);
    if (audio) {
      if (him) voice = playCupVoice(state,him);
      playSfxBuffer(audio.impact,{vol:.65,rate:TIME_SCALE});
      playSfxBuffer(audio.crash,{vol:.48,rate:TIME_SCALE});
    }
    bgmDuck(!!voice,.24);
    const answer = caption((voice ? "…彼だ！　" : "")+winner.entry.s.name,1500,"audience-answer");
    await Promise.all([answer,tween(1550,t=>{
      const ms = t*1550;
      if (voice) {
        state.talk = smoothGroove(ms/120)*smoothGroove((him.duration*1000+200-ms)/260);
        if (ms >= him.duration*1000 && state.meter) {
          state.meter.disconnect();
          state.meter = null;
          bgmDuck(false);
        }
      }
      state.surprise = smoothGroove(ms/170)*smoothGroove((1250-ms)/610);
      const rise = ease.out(clamp01(ms/430));
      const settle = smoothGroove((ms-310)/430);
      const scale = .313+.31*rise-.055*settle;
      card.position.set(0,.04+.284*rise+.025*settle,.37+.13*rise);
      card.rotation.x = lerp(-1.42,-.19,rise);
      card.scale.setScalar(scale);
      const lift = ease.out(clamp01(ms/230));
      state.lift = .48+.52*lift;
      cup.position.set(0,(.04+.32*lift)*(1-settle),-.19*lift-.04*settle);
      cup.rotation.z = -.16*lift*(1-settle);
      state.present = rise;
      cup.scale.setScalar(1-settle);
      cup.visible = settle<1;
    },ease.linear)]);
  } finally {
    roll?.stop(.04);
    voice?.stop(.04);
    state.meter?.disconnect();
    state.meter = null;
    state.talk = 0;
    bgmDuck(false);
  }
}

// 起動時に音声の展開、GPU転送、教卓の追加照明を含む描画を済ませる。
async function warmUpCups() {
  cupRevealAudio(true);
  const voices = ["mc/cup-remember","mc/cup-question","mc/cup-question-alt",
    "mc/cup-reveal","vault/voice/mc5","vault/voice/mc7"];
  await Promise.allSettled([
    ...voices.map(name=>prepareCupVoice("media/"+name+".wav")),
    document.fonts.load('900 115px "Cup Noto"', "最前列中央のカップ"),
    new THREE.TextureLoader().loadAsync("media/mc/futaba-cup.png").then(tex=>{
      tex.colorSpace = THREE.SRGBColorSpace;
      V.renderer.initTexture(tex);
      V.cupPrint = tex;
    }),
  ]);
  const keys = [REAR_EDGE_SEATS[0],FRONT_ROW.key,REAR_EDGE_SEATS[1]];
  const rig = audienceBooth(keys.map((key,i)=>({key,s:studentsOriginal[i]})));
  const actor = mcHost?.actor, hand = mcHost?.arms?.[1]?.open;
  const actorVisible = actor?.visible, handVisible = hand?.visible;
  try {
    if (actor) actor.visible = true;
    if (hand) hand.visible = true;
    // 準備中に実名を見せず、カードの表面もGPUへ転送する。
    rig.slots.forEach(slot=>slot.card.rotation.y=Math.PI);
    rig.writeLabel(1);
    rig.shower(.35);
    rig.radiate(.45);
    await V.renderer.compileAsync(V.scene,V.camera);
    V.composer.render();
    rig.writeLabel(0);
    rig.plaque.visible = rig.mark.visible = false;
    rig.shower(1);
    rig.radiate(1);
    rig.group.removeFromParent();
    V.preparedCups = rig;
  } finally {
    if (actor) actor.visible = actorVisible;
    if (hand) hand.visible = handVisible;
    rig.slots.forEach(slot=>slot.card.rotation.y=0);
    if (V.preparedCups!==rig) rig.dispose();
  }
}

function takeCupBooth(list) {
  const rig = V.preparedCups;
  if (!rig || list[1].key!==FRONT_ROW.key) return audienceBooth(list);
  V.preparedCups = null;
  // 逆算済みの開始位置を維持し、終了時の位置に合わせて名前だけ差し替える。
  for (const slot of rig.slots) {
    slot.entry = list[slot.destination];
    slot.card.userData.setFace(slot.entry.s);
  }
  V.scene.add(rig.group);
  return rig;
}

async function announceFinalCups(keys) {
  const list = keys.map(key => ({key,s:seats[key]}));
  const previous = show2State.canPauseNow;
  // Canvas はフォントの到着後も自動で再描画されないため、描く前に待つ。
  await document.fonts.load('900 115px "Cup Noto"', "最前列中央のカップ").catch(()=>{});
  const rig = takeCupBooth(list);
  const {slots,cover,x} = rig;
  const state = {mix:0,aim:0,sweep:0,lift:0,slide:0,present:0,talk:0,dealing:0,look:0,listen:0,surprise:0};
  const release = audienceDealer(state);
  show2State.canPauseNow = true;
  const shot = (height,span,width=2.91,aimY=1.50) => {
    const distance = Math.max(span,width/V.camera.aspect)/(2*Math.tan(V.camera.fov*Math.PI/360));
    return camPoseLook(v3(0,aimY+distance*Math.sin(height),PODIUM_Z+distance*Math.cos(height)),v3(0,aimY,PODIUM_Z));
  };
  try {
    stopMcReaction();
    focusAnnouncement(keys);
    if (SND.music) void loadBgm("finale").catch(()=>{});
    const audio = cupRevealAudio();
    rig.reminder = prepareCupVoice("media/mc/cup-remember.wav");
    rig.question = prepareCupVoice(rig.front ? "media/mc/cup-question.wav" : "media/mc/cup-question-alt.wav");
    const call = rig.front ? prepareCupVoice("media/vault/voice/mc5.wav") : null;
    rig.him = rig.front && slots.find(o=>o.entry.key===FRONT_ROW.key)?.entry.s.gender==="boy"
      ? prepareCupVoice("media/vault/voice/mc7.wav") : null;
    rig.lead = prepareCupVoice("media/mc/cup-reveal.wav");
    slots.forEach(e=>{ cover(e,0); e.card.visible = false; });
    await Promise.all([camGo(shot(.24,2.05),950),tween(850,t=>state.mix=t)]);
    await presentCupNames(rig,state);
    sfx("whoosh");
    await tween(440,t=>{
      state.sweep = Math.sin(t*Math.PI);
      slots.forEach(e=>cover(e,t));
    });
    await callCupPosition(rig,state,await call);
    await tween(810,rig.writeLabel,ease.linear);
    await Promise.all([camGo(shot(.765,1.92,2.92,1.42),600),tween(600,t=>state.dealing=t)]);
    await shuffleCups(rig,state);
    state.slide = 0;
    const lastAim = state.aim;
    // 全部のカップが止まってから、どの位置も同じように見渡す。
    await Promise.all([camGo(shot(.27,2.55,3.1,1.93),1450),tween(2500,t=>{
      state.dealing = 1-smoothGroove(t/.54);
      state.look = -smoothGroove(t/.25)+2*smoothGroove((t-.34)/.30)-smoothGroove((t-.75)/.25);
      state.aim = lastAim*(1-smoothGroove(t/.23))+.24*state.look;
      state.lift = .62*Math.sin(t*Math.PI);
    },ease.linear)]);
    await cupPrompt(rig,state,false);
    await openMiddleCup(rig,state,shot,audio);
    await settleSideCups(rig,state,shot);
    await landMiddleCup(rig,state,audio);
    show2React();
  } finally {
    release();
    rig.dispose();
    if (V.camRig) await camHome(350);
    show2State.canPauseNow = previous;
    focusAnnouncement();
    for (const {s,key} of list) if (hidden.has(key)) await land(s,key,"pop");
  }
}

async function previewFinalCups() {
  document.body.classList.add("audience-preview");
  const panel = document.createElement("div");
  panel.className = "audience-menu";
  document.body.append(panel);
  try {
    await initWorld(async()=>{});
    await soundInit();
    await prepareMcIntro();
    await Promise.allSettled([warmUpCups(),loadBgm("tension"),loadBgm("finale")]);
    V.renderer.setAnimationLoop(frame);
    document.body.classList.add("ready");
    const names = ["青山 そら","星野 りく","水野 あお"];
    const people = names.map((name,i)=>({name,no:101+i,kana:"",gender:i%2 ? "boy" : "girl"}));
    for (const s of people) {
      const face = makeCanvas(640,342);
      drawFace(face.getContext("2d"),640,342,s,{});
      V.cardFaces[s.no] = [canvasTex(face)];
      V.plateTex[s.no] = V.cardFaces[s.no][0];
    }
    const button = document.createElement("button");
    button.textContent = "最後の3席を再生";
    panel.append(button);
    hidden = new Set(realSeatPositions);
    syncAllSeats();
    button.onclick = async()=>{
      panel.hidden = true;
      const keys = [REAR_EDGE_SEATS[0], FRONT_ROW.key, REAR_EDGE_SEATS[1]];
      keys.forEach((key,i)=>seats[key]=people[i]);
      hidden = new Set(realSeatPositions);
      syncAllSeats();
      resetPairDeck(keys.length);
      show2Start(keys.length);
      beginMcShow();
      try {
        await soundUnlock();
        await bgm("tension");
        await announceFinalCups(keys);
        await sleep(2150);
      } finally {
        fadeOutBgm(BGM.playing,.4);
        BGM.request = BGM.playing = null;
        endMcShow();
        show2End();
        panel.hidden = false;
      }
    };
  } catch(error) { panel.textContent="3Dの準備に失敗しました"; console.error(error); }
}
