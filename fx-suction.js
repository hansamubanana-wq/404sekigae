"use strict";

// 吸盤の縁を原点にする。腕が伸びても、接触している面は動かさない。
function suctionFleet() {
  const root = new THREE.Group();
  V.stage.add(root);
  const parts = new Set();
  const own = resource => { parts.add(resource); return resource; };
  const plastic = color => own(new THREE.MeshStandardMaterial({
    color, metalness: .28, roughness: .29, emissive: color, emissiveIntensity: .2,
  }));
  const led = color => own(new THREE.MeshBasicMaterial({ color: hdr(color, 1.12) }));
  const pearl = plastic(0xe2edff), rubber = plastic(0xff4658);
  const glass = plastic(0x040b22), light = led(0xe0ffff);
  const shell = own(new V.RoundedBox(.99, .62, .62, 2, .25));
  const visor = own(new V.RoundedBox(.86, .46, .32, 2, .155));
  const ball = own(new THREE.SphereGeometry(1, 16, 10));
  const tube = own(new THREE.CylinderGeometry(1, 1, 1, 16));
  const bell = own(new THREE.LatheGeometry([
    [.001, .19], [.08, .19], [.105, .13], [.17, .065], [.246, .045],
    [.25, .014], [.225, 0], [.14, .04], [.001, .09],
  ].map(([x,y]) => new THREE.Vector2(x,y)), 24));
  const lip = own(new THREE.TorusGeometry(.236, .016, 6, 24));
  function mesh(parent, geo, mat, x, y, z, w=1, h=w, d=w) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x,y,z);
    m.scale.set(w,h,d);
    parent.add(m);
    return m;
  }
  function robot(side) {
    const paint = plastic(side < 0 ? 0x00bfda : 0xffab21);
    const neon = led(side < 0 ? 0x39faff : 0xffcb48);
    const grip = new THREE.Group(), head = new THREE.Group();
    root.add(grip, head);
    mesh(grip, bell, rubber, 0,0,0);
    mesh(grip, lip, light, 0,.021,0).rotation.x = Math.PI/2;
    const rod = mesh(grip, tube, pearl, 0,0,0, .043,1,.043);
    mesh(grip, tube, paint, 0,.19,0, .091,.083,.091);
    const cuffs = [0,1,2].map(() => mesh(grip,tube,paint,0,0,0,.068,.047,.068));
    mesh(head, shell, pearl, 0,0,0);
    mesh(head, visor, glass, 0,-.014,.19);
    const eyes = [];
    for (const sign of [-1,1]) {
      mesh(head, ball, paint, sign*.474,0,0, .104,.18,.18);
      mesh(head, ball, neon, sign*.493,0,.108, .063,.085,.069);
      eyes.push(mesh(head, ball, neon, sign*.165,0,.352, .047,.114,.027));
      mesh(head, ball, rubber, sign*.296,-.095,.335, .047,.018,.013);
    }
    const antenna = new THREE.Group();
    antenna.position.y = .28;
    head.add(antenna);
    mesh(antenna,tube,paint,0,.09,0,.024,.18,.024);
    mesh(antenna,ball,neon,0,.2,0,.075);
    mesh(head,tube,paint,0,-.29,0,.158,.103,.158);
    const joint = v3();
    // angle = 0 で真下を吸う。左右に引っ張るときも顔は客席に向ける。
    function pose(point, size, angle, reach, roll, gaze, squint) {
      grip.position.copy(point);
      grip.scale.setScalar(size);
      grip.rotation.z = angle;
      rod.scale.y = reach - .18;
      rod.position.y = (reach + .18)/2;
      cuffs.forEach((m,i) => { m.position.y = .2 + (reach-.2)*(i+1)/4; });
      head.scale.setScalar(size);
      head.position.copy(point).addScaledVector(joint.set(-Math.sin(angle), Math.cos(angle), 0), reach*size);
      head.rotation.set(.09, gaze*.24, roll);
      antenna.rotation.z = -roll*1.8 + side*.16;
      eyes.forEach((m,i) => {
        m.position.x = (i ? .16 : -.16) + gaze*.046;
        m.scale.y = .114 * (1-.87*squint);
        m.rotation.z = (i ? 1 : -1)*squint*.42;
      });
    }
    return { pose };
  }
  return { robot, dispose() { root.removeFromParent(); parts.forEach(p => p.dispose()); } };
}

async function feintSuction(list, cards, k, reveal) {
  const fleet = suctionFleet();
  const pi = Math.PI, wave = Math.sin;
  const smooth = x => { const t = clamp01(x); return t*t*(3-2*t); };
  const sound = (name,vol,rate=1,pan=0) => {
    const buf = SND.buf[name+".mp3"];
    if (buf && SND.ctx?.state === "running") playSfxBuffer(buf,{vol,rate,pan});
  };
  // 左右は投影した着席位置で決め、名札と本人の組は一切変えない。
  const actors = list.map(({key,s},i) => {
    const end = plateLocal(key);
    return { key,s,card:cards[i], x:end.x*STAGE_D/(STAGE_D-end.z), end, tip:v3() };
  }).sort((a,b) => a.x-b.x);
  // 同じ列のとき、手前の機体は名札の外側へ回り込んで奥の名前を空ける。
  const stacked = actors[0].key.split("-")[1] === actors[1].key.split("-")[1];
  const lower = stacked && (actors[0].end.y < actors[1].end.y ? actors[0] : actors[1]);
  const unit = Math.min(k, V.visH*.335);
  const edge = (FACE_H+.14)/2;
  const base = -.43*unit;
  actors.forEach((a,i) => {
    a.side = i ? 1 : -1;
    a.bot = fleet.robot(a.side);
    a.start = v3(a.side*FACE_W*k*.6, base, 0);
    a.card.rotation.set(0,0,0);
    a.card.position.copy(a.start);
  });
  const both = (ms, fn) => tween(ms,t => actors.forEach(a => fn(a,t)),ease.linear);
  const y = base + edge*k;
  function stuck(a, pull, blink) {
    const d = a.side;
    a.bot.pose(a.tip.set(0,y,0), unit, -d*pi/2, .68+pull, -d*(.08+pull*.38), -d, blink);
  }
  function carry(a, reach, roll, gaze, blink, scale=1, progress=0) {
    const {card,tip} = a;
    const swing = a === lower ? smooth((progress-.2)/.48) : 0;
    tip.copy(card.position);
    tip.x += a.side*.72*swing*card.scale.x;
    tip.y += (edge-.08*swing)*card.scale.x;
    a.bot.pose(tip, unit*card.scale.x/k*scale, -a.side*swing*1.27, reach, roll, gaze, blink);
  }
  try {
    focusAnnouncement(list.map(a=>a.key), false, true);
    sound("whoosh1",.43,1.25);
    const close = camGo({pos:V.homePos.clone().addScaledVector(V.fwd,.88),quat:V.homeQuat}, 1250);
    await both(640,(a,t) => {
      const d=a.side, u=1-smooth(t);
      a.bot.pose(a.tip.set(d*u*V.visW*.69,y+unit*u*.65,0),unit,-d*pi/2,.68,-d*.08,-d,0);
    });
    sound("pop1",.68,.84);
    await both(410,(a,t) => stuck(a,-.13*wave(pi*t),wave(pi*t)**6));
    // 一度目は伸ばしても戻る。再び踏ん張り、今度は吸盤が外れる。
    sound("boing1",.42,1.32);
    await both(660,(a,t) => stuck(a,.36*wave(pi*t)**2,wave(pi*t)**2));
    await close;
    sound("boing2",.52,.87);
    await both(650,(a,t) => stuck(a,.57*smooth(t)+.018*wave(10*pi*t),smooth(t*2)));
    sound("pop2",.72,1.12);
    const pullBack = camHome(620);
    await both(620,(a,t) => {
      const d=a.side, u=ease.out(t), turn=smooth(t);
      const kick=wave(pi*t);
      a.tip.set(a.start.x*u,y+unit*.44*kick,0);
      a.bot.pose(a.tip,unit,-d*pi/2*(1-turn),lerp(1.25,.67,u),
        d*lerp(-.297,.32,u)*(1-turn),-d*(1-turn),1-u);
      // 下から上がる名札の上辺に、反動で吸盤が下りる。
      a.card.visible=t>.12;
      a.card.position.y=base-(1-smooth((t-.12)/.88))*V.visH*.82;
    });
    await pullBack;
    sound("switch1",.55,1.1);
    protectGrooveNames(2200);
    reveal();
    sound("jingle_reveal",.62);
    await both(1450,(a,t) => {
      const bob=wave(2*pi*t);
      a.card.position.y=base+unit*(.04*bob-.07*wave(pi*clamp01(t*4)));
      carry(a,.67-.18*wave(pi*clamp01(t*4)),a.side*.06*bob,-a.side*wave(pi*t),0);
    });
    const clear = veil(false,550);
    sound("whoosh2",.42,.82);
    // 画面上で軌道と大きさを補間し、奥行きに応じて透視投影を逆算する。
    await both(2600,(a,t) => {
      const u=smooth(t), arc=wave(pi*u);
      const end=plateLocal(a.key);
      const depth=1-end.z/STAGE_D;
      const z=end.z*u, projection=1-z/STAGE_D;
      const size=lerp(k,1/depth,u)*projection;
      const x=lerp(a.start.x,end.x/depth,u)+a.side*arc*unit*.16;
      const lift=unit*(.26+(stacked ? (a===lower ? -.18 : .18) : 0))*arc;
      a.card.position.set(x*projection,(lerp(base,end.y/depth,u)+lift)*projection,z);
      a.card.scale.setScalar(size);
      carry(a,.67+.12*arc,a.side*.17*arc,Math.sign(a.x-a.start.x)*arc,0,1-.29*u,u);
    });
    await clear;
    sound("land1",.52,1.08);
    await both(280,(a,t) => {
      a.card.position.copy(plateLocal(a.key));
      carry(a,.67-.2*smooth(t),0,0,smooth(t),.71,1);
    });
    // 直前の描画で更新された浮遊分も合わせ、同じ位置で席の名札に切り替える。
    await Promise.all(actors.map(a => {
      a.card.position.copy(plateLocal(a.key));
      return landCard(a.card,a.s,a.key,"place");
    }));
    sound("pop1",.46,1.4);
    await both(940,(a,t) => {
      const d=a.side, u=smooth(t), size=unit/k*.71;
      const point=a.tip.copy(plateLocal(a.key));
      const sideways = a===lower;
      point.y+=edge-(sideways ? .08 : 0)+size*.45*wave(pi*t)+u*u*V.visH*(1-point.z/STAGE_D);
      point.x+=d*((sideways ? .72 : 0)+u*size*1.7);
      a.bot.pose(point,size,sideways ? -d*1.27*(1-u) : 0,.47+.24*ease.out(t),-d*.28*u,d*u,1-smooth(t*5));
    });
  } finally {
    fleet.dispose();
    focusAnnouncement([],true);
  }
}
