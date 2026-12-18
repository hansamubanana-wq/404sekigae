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
    const body = new THREE.Mesh(shell,metal);
    body.position.y = .209;
    cup.add(body);
    for (const [y,size] of [[.016,1],[.367,.735],[.412,.705]]) {
      const line = new THREE.Mesh(rim,edge);
      line.rotation.x = Math.PI/2;
      line.scale.setScalar(size);
      line.position.y = y;
      cup.add(line);
    }
    return {entry,token,card,cup};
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
  const plaque = new THREE.Mesh(keep(new THREE.PlaneGeometry(.81,.196)),
    keep(new THREE.MeshBasicMaterial({map:keep(canvasTex(sign)),transparent:true,toneMapped:false})));
  plaque.position.set(0,-.057,.649);
  plaque.rotation.x = -.24;
  plaque.visible = false;
  group.add(plaque);
  const mark = new THREE.Mesh(keep(new THREE.BoxGeometry(gap*.87,.025,.045)),gold);
  mark.position.set(x(1),.003,.365);
  mark.visible = false;
  group.add(mark);
  function writeLabel(t) {
    plaque.visible = mark.visible = true;
    const right = Math.ceil(sign.width*t);
    if (right>0) ink.drawImage(lettering,0,0,right,sign.height,0,0,right,sign.height);
    plaque.material.map.needsUpdate = true;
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
  function spotlight(t) {
    trim.color.copy(edge.color).lerp(gold.color,t);
    keyLight.intensity = .68*t;
    light.intensity = 1.15-.86*t;
  }
  return {group,slots,mark,plaque,front,moves,writeLabel,cover,x,gap,trim,spotlight,shower,dispose() {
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
    head.rotation.y = .36*aim;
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

let cupCallBuffer;
async function prepareCupCall() {
  if (!SND.ctx) return null;
  if (!cupCallBuffer) {
    cupCallBuffer = await loadMcAsset("最前列中央のコール",
      signal => decodeMcVoice(SND.ctx,"media/vault/voice/mc5.wav",signal));
  }
  return cupCallBuffer;
}

async function callCupPosition(rig,state,buffer) {
  const label = document.createElement("div");
  label.className = "caption cup-call";
  label.textContent = rig.front ? "最前列中央は…" : "中央のカップに注目！";
  let audio;
  try {
    if (buffer) await tween(260,t=>state.talk=t);
    document.body.append(label);
    if (buffer && SND.ctx?.state === "running") {
      bgmDuck(true,.24);
      state.meter = SND.ctx.createAnalyser();
      state.meter.fftSize = 512;
      state.wave = new Float32Array(state.meter.fftSize);
      state.bands = new Uint8Array(state.meter.frequencyBinCount);
      audio = playSfxBuffer(buffer,{vol:1,rate:TIME_SCALE,meter:state.meter});
    }
    const ms = audio ? buffer.duration*1000 : 1480;
    await tween(ms,t=>{
      state.aim = .18*Math.sin(Math.PI*t);
      state.sweep = .6*Math.sin(Math.PI*t);
    },ease.linear);
    if (state.talk) await tween(250,t=>state.talk=1-t);
  } finally {
    label.remove();
    state.meter?.disconnect();
    state.meter = null;
    state.talk = state.aim = state.sweep = 0;
    if (audio) { audio.stop(.04); bgmDuck(false); }
  }
}

async function audienceGuess(entries) {
  const panel = document.createElement("div");
  panel.className = "audience-vote";
  const question = document.createElement("strong");
  question.textContent = entries[1].entry.key === FRONT_ROW.key ? "最前列中央は誰？" : "真ん中のカップは誰？";
  panel.append(question);
  let choice;
  for (const {entry} of [...entries].sort((a,b)=>a.entry.s.no-b.entry.s.no)) {
    const btn = document.createElement("button");
    btn.textContent = entry.s.name;
    btn.onclick = () => {
      if (show2State.paused) return;
      choice = entry;
      panel.querySelectorAll("button").forEach(b=>b.setAttribute("aria-pressed",String(b===btn)));
      sfx("click");
    };
    panel.append(btn);
  }
  const bar = document.createElement("div");
  panel.append(bar);
  document.body.append(panel);
  try {
    await tween(3700,t=>bar.style.transform="scaleX("+(1-t)+")",ease.linear);
    return choice;
  } finally { panel.remove(); }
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
  await sleep(490);
}

const CUP_ROLL_MS = 2280;
let cupAudio;
function cupRevealAudio() {
  const ctx = SND.ctx;
  if (!ctx || ctx.state !== "running") return null;
  if (cupAudio?.ctx !== ctx) {
    cupAudio = {ctx,roll:vaultDrumRoll(ctx,CUP_ROLL_MS/1000),impact:vaultCardImpact(ctx),crash:vaultCymbal(ctx)};
  }
  return cupAudio;
}

async function openMiddleCup(rig,state,choice,shot,audio) {
  const {slots,cover,trim,mark} = rig;
  const winner = slots[1], {cup,card} = winner;
  for (const rim of cup.children.slice(1)) rim.material = trim;
  const close = shot(.26,1.80,1.82,1.405);
  const normal = shot(.365,2.09);
  let roll;
  try {
    bgmDuck(true);
    if (audio) roll = playSfxBuffer(audio.roll,{vol:1.05,rate:TIME_SCALE});
    await Promise.all([camGo(close,CUP_ROLL_MS),tween(CUP_ROLL_MS,t=>{
      rig.spotlight(t);
      state.sweep = smoothGroove(t/.75);
      state.lift = .48*state.sweep;
      // 一瞬だけ縁を浮かせて止める。答えはまだ隠す。
      cup.position.y = .04*smoothGroove((t-.68)/.32);
    },ease.linear)]);
    roll?.stop(.035);
    roll = null;
    await sleep(460);
    await tween(230,t=>{
      state.lift = .48+.52*t;
      cup.position.set(0,.04+.32*t,-.19*t);
      cup.rotation.z = -.16*t;
    },ease.out);
    mark.visible = false;
    card.visible = true;
    card.children[1].material.color.setHex(0xffc54a).multiplyScalar(1.32);
    if (audio) {
      playSfxBuffer(audio.impact,{vol:.92});
      playSfxBuffer(audio.crash,{vol:.48});
    }
    sfx("chime",{vol:.65});
    sfx("applause",{vol:.42,delay:.13,duration:2.65});
    bgmDuck(false);
    const hit = choice === winner.entry;
    const answer = caption((hit ? "正解！　" : "")+winner.entry.s.name,1770,"audience-answer");
    await Promise.all([answer,tween(2170,t=>{
      const ms = t*2170;
      const rise = ease.out(clamp01(ms/430));
      const settle = smoothGroove((ms-310)/430);
      const scale = .313+.31*rise-.055*settle;
      card.position.set(0,.04+.284*rise+.025*settle,.37+.13*rise);
      card.rotation.x = lerp(-1.42,-.19,rise);
      card.scale.setScalar(scale);
      cup.position.y = .36*(1-settle);
      cup.position.z = -.19-.04*settle;
      cup.rotation.z = -.16*(1-settle);
      state.present = rise;
      rig.shower(t);
    },ease.linear)]);
    await Promise.all([camGo(normal,540),tween(540,t=>{
      state.present = state.lift = state.sweep = 1-t;
      rig.spotlight(1-t);
      card.position.set(0,lerp(.349,.161,t),lerp(.50,.32,t));
      card.rotation.x = -.19*(1-t);
      card.scale.setScalar(lerp(.568,.313,t));
    })]);
    for (const i of [0,2]) {
      const entry = slots[i];
      const from = state.aim;
      sfx("flip",{vol:.45,pan:rig.x(i)});
      await tween(430,t=>{
        state.aim = lerp(from,rig.x(i)*.65,t);
        state.sweep = state.lift = Math.sin(t*Math.PI);
        cover(entry,1-t);
      });
      await sleep(180);
    }
    await sleep(660);
  } finally {
    roll?.stop(.04);
    bgmDuck(false);
  }
}

async function announceFinalCups(keys) {
  const list = keys.map(key => ({key,s:seats[key]}));
  const previous = show2State.canPauseNow;
  // Canvas はフォントの到着後も自動で再描画されないため、描く前に待つ。
  await document.fonts.load('900 115px "Cup Noto"', "最前列中央のカップ").catch(()=>{});
  const rig = audienceBooth(list);
  const {slots,cover,group,x} = rig;
  const state = {mix:0,aim:0,sweep:0,lift:0,slide:0,present:0,talk:0,dealing:0};
  const release = audienceDealer(state);
  show2State.canPauseNow = true;
  const shot = (height,span,width=2.91,aimY=1.50) => {
    const distance = Math.max(span,width/V.camera.aspect)/(2*Math.tan(V.camera.fov*Math.PI/360));
    return camPoseLook(v3(0,aimY+distance*Math.sin(height),PODIUM_Z+distance*Math.cos(height)),v3(0,aimY,PODIUM_Z));
  };
  try {
    stopMcReaction();
    focusAnnouncement(keys);
    const audio = cupRevealAudio();
    const call = rig.front ? prepareCupCall() : null;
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
    await tween(140,t=>state.aim=lerp(lastAim,x(1),t));
    const choice = await audienceGuess(slots);
    await openMiddleCup(rig,state,choice,shot,audio);
    show2SetPhase("reveal","NOW REVEALING",list.map(x=>x.s.name));
    // 同じカードを教卓から直接飛ばす。カメラが戻る間も座標はワールド空間で保持。
    const cards = slots.map(e=>e.card);
    cards.forEach(card=>V.scene.attach(card));
    const starts = cards.map(card=>card.position.clone());
    const ends = list.map(({key})=>V.seat[key].pivot.position.clone());
    rig.plaque.visible = false;
    const finalAim = state.aim;
    await Promise.all([camHome(1450),tween(1450,t=>{
      state.mix = 1-t;
      state.aim = finalAim*(1-t);
      group.scale.y = Math.max(.001,1-t);
      cards.forEach((card,i)=>{
        const u = smoothGroove((t-i*.042)/.86);
        card.position.lerpVectors(starts[i],ends[i],u);
        card.position.y += Math.sin(u*Math.PI)*1.65;
        card.quaternion.identity().slerp(V.homeQuat,u);
        card.scale.setScalar(lerp(.313,1,u));
      });
    },ease.linear)]);
    await Promise.all(list.map(({s,key},i)=>landCard(cards[i],s,key)));
    pairCount += list.length;
    show2React();
    await sleep(480);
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
