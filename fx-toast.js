"use strict";

// レバーを押す → パンでなく本体が飛ぶ → 逆さの口から名前入りのパンが出る。
function buildToaster(p) {
  const {root, group, mesh, oval, paint, light} = p;
  const body = group(root);
  const dark = paint(0x10152b), steel = paint(0xcceaff);
  const enamel = paint(0x15c5c6), red = paint(0xff394e);
  const strip = light(0x74ffff,1.35), white = light(0xfffada), black = light(0x0b1228);
  const box = (parent,mat,x,y,z,w,h,d,r) =>
    mesh(parent,new V.RoundedBox(w,h,d,2,r),mat,x,y,z);
  box(body,dark,0,-.55,0,3.98,.25,1.02,.12);
  box(body,enamel,0,0,0,4.12,1.18,1.14,.29);
  box(body,strip,0,-.47,.01,3.99,.044,1.08,.02);
  box(body,steel,0,.49,0,4.03,.3,1.06,.14);
  const slots = [], eyes = [];
  for (const d of [-1,1]) {
    box(body,steel,d*1.44,-.72,0,.47,.19,.69,.08);
    box(body,dark,d*1.44,-.81,0,.46,.085,.68,.04);
    box(body,black,d*.98,.64,0,1.88,.035,.55,.017);
    slots.push(box(body,light(0xff9138),d*.98,.66,.24,1.74,.027,.043,.012));
    const eye = group(body,d*.43,.005,.57);
    oval(eye,black,0,0,0,.115,.166,.048);
    oval(eye,white,-.028,.063,.044,.033,.035,.01);
    eyes.push(eye);
    oval(body,red,d*.72,-.135,.57,.12,.055,.018);
  }
  const mouth = oval(body,black,0,-.13,.571,.14,.035,.021);
  // 温度つまみとレバーは正面の左右に離し、上下が反転したことを残す。
  oval(body,steel,-1.48,0,.56,.265,.265,.08);
  oval(body,dark,-1.48,0,.62,.21,.21,.067);
  const dial = group(body,-1.48,0,.69);
  box(dial,white,0,.105,0,.048,.14,.03,.012);
  box(body,dark,1.5,0,.574,.105,.79,.042,.02);
  const lever = box(body,red,1.5,.33,.73,.53,.165,.35,.076);
  function expression(blink, surprise) {
    eyes.forEach(eye => eye.scale.set(1+surprise*.27,1-.86*blink+surprise*.32,1));
    mouth.scale.set(.14-.045*surprise,.035+.086*surprise,.021);
  }
  return {body, lever, slots, dial, expression};
}

function toastSlices(p, actors) {
  const crust = p.paint(0xb54a18), crumb = p.paint(0xffcf74);
  const shape = new THREE.Shape();
  shape.moveTo(-.82,-.53);
  shape.lineTo(-.82,.29);
  shape.bezierCurveTo(-1.16,.56,-.67,.95,0,.84);
  shape.bezierCurveTo(.67,.95,1.16,.56,.82,.29);
  shape.lineTo(.82,-.53);
  shape.quadraticCurveTo(.82,-.62,.71,-.62);
  shape.lineTo(-.71,-.62);
  shape.quadraticCurveTo(-.82,-.62,-.82,-.53);
  const loaf = new THREE.ExtrudeGeometry(shape,{depth:.105, bevelSegments:2,
    bevelSize:.042, bevelThickness:.035, curveSegments:12});
  for (const a of actors) {
    a.slice = p.group(p.root);
    p.mesh(a.slice,loaf,crust,0,0,-.22);
    p.mesh(a.slice,loaf,crumb,0,0,-.18,.92,.89,1);
  }
}

async function feintToast(list,cards,k,reveal) {
  const p = pairProps();
  try {
    const {sound} = p, {body,lever,slots,dial,expression} = buildToaster(p);
    const actors = pairDelivery(list,cards);
    toastSlices(p,actors);
    focusAnnouncement(list.map(a=>a.key),false,true);
    const unit = Math.min(k,V.visW/5.05,V.visH/3.93);
    const pi = Math.PI, sin = Math.sin;
    const beat = (ms,fn) => tween(ms,fn,ease.linear);
    // パンは筐体の奥に差し込み、ひっくり返る間も同じスロットに保持する。
    function pose(y, angle, offset, scale=1, squash=1) {
      body.position.set(0,unit*y,0);
      body.rotation.set(.16*Math.cos(angle),0,angle);
      body.scale.set(unit*scale,unit*scale*squash,unit*scale);
      for (const a of actors) {
        const x = a.side*.98*(angle > pi/2 ? -1 : 1);
        a.slice.visible = offset > -.22;
        a.slice.position.set(unit*scale*(x*Math.cos(angle)-offset*sin(angle)),
          unit*(y+scale*(x*sin(angle)+offset*Math.cos(angle))),0);
        a.slice.scale.setScalar(unit*scale);
        a.slice.rotation.z = angle;
      }
    }
    sound("whoosh1",.36,1.3);
    await beat(480,t=>pose(-.54,0,.93,.01+.99*ease.back(t)));
    await beat(520,t=>{
      pose(-.54,0,.93+.045*sin(pi*t));
      dial.rotation.z = lerp(1.1,-1.1,ease.inOut(t));
    });
    sound("switch1",.54,.94);
    await beat(420,t=>{
      const u = ease.inOut(t);
      lever.position.y = .33-.66*u;
      pose(-.54,0,.93-1.16*u);
      expression(sin(pi*t),0);
    });
    sound("click",.48);
    await beat(590,t=>{
      pose(-.54-.13*t,0,-.23,1,1-.18*t);
      slots.forEach(slot=>slot.material.color.setRGB(.8+.35*t,.24+.26*t,.04));
      expression(t,0);
    });
    // 跳ねた本体を半回転させ、逆さの顔を一度止めて見せる。
    sound("boing1",.68,.81);
    await beat(960,t=>{
      const u = t*t*(3-2*t);
      pose(lerp(-.67,.49,u)+.39*sin(pi*t),pi*u,-.23,1-.34*sin(pi*t),1-.18*(1-ease.out(t)));
      expression(1-ease.out(t),ease.out(t));
      lever.position.y = -.33+.66*ease.out(t);
    });
    sound("question",.36,1.2);
    await beat(570,t=>{
      pose(.49,pi+.06*sin(2*pi*t)*(1-t),-.23);
      expression(sin(pi*t)**14,1);
    });
    // 焼き上がったパンの下端が先に見え、機械から抜けたところで名前を出す。
    sound("metal1",.33,1.35);
    const startY = -.63*unit, size = unit*.91;
    await beat(780,t=>{
      const u=t*t*(3-2*t);
      pose(.49+.36*u,pi,lerp(-.23,1.48,u));
      expression(0,1-u);
    });
    for (const a of actors) {
      a.startX = a.side*.98*unit;
      a.card.position.set(a.startX,startY,0);
      a.card.visible = true;
    }
    sound("bell",.52,1.12);
    protectGrooveNames(2100);
    reveal();
    await beat(1580,t=>{
      const u = ease.out(clamp01(t*5));
      for (const a of actors) {
        a.card.scale.setScalar(size*(.83+.17*u));
        setGroupOpacity(a.card,u);
      }
      expression(sin(pi*t)**18,0);
    });
    const clear = veil(false,480);
    sound("whoosh2",.4,.85);
    // 逆さの投入口から落ちたパン自体が名札。最後に耳だけを縁の裏へ収める。
    await beat(2220,t=>{
      const u = t*t*(3-2*t), arc = sin(pi*u);
      body.position.y = .85*unit+V.visH*ease.in(clamp01(t*1.9));
      for (const a of actors) {
        pairDeliveryPose(a,a.startX,startY,size,u,a.side*.23*unit*arc,-.28*unit*arc);
        a.slice.position.copy(a.card.position);
        const trim = ease.inOut(clamp01((t-.72)/.28));
        a.slice.scale.setScalar(a.card.scale.x/.91*(1-.52*trim));
      }
    });
    await clear;
    sound("land1",.48,1.22);
    await Promise.all(actors.map(a=>{
      a.slice.visible=false;
      a.card.position.copy(plateLocal(a.key));
      return landCard(a.card,a.s,a.key,"place");
    }));
    await sleep(440);
  } finally {
    p.dispose();
    focusAnnouncement([],true);
  }
}
