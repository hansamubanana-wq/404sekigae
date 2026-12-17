"use strict";

function rabbitHat(p, fabric, gold, ribbon) {
  const hat = p.group(p.root);
  const drum = (mat,r1,r2,h,y) =>
    p.mesh(hat,new THREE.CylinderGeometry(r1,r2,h,48),mat,0,y,0);
  drum(p.paint(0x5638c8),.84,.97,1.12,-.59);
  drum(gold,.969,.975,.048,-1.13);
  drum(ribbon,.865,.9,.23,-.24);
  drum(gold,.903,.905,.036,-.36);
  drum(fabric,1.29,1.29,.104,0);
  drum(p.light(0x09051d),.78,.78,.01,.054);
  const rim = p.mesh(hat,new THREE.TorusGeometry(1.27,.034,8,56),gold,0,.018,0);
  rim.rotation.x = Math.PI/2;
  const star = new THREE.Shape();
  for (let i=0;i<10;i++) {
    const t=i*Math.PI/5, r=i%2 ? .085 : .19;
    if (!i) star.moveTo(0,r);
    else star.lineTo(r*Math.sin(t),r*Math.cos(t));
  }
  star.closePath();
  p.mesh(hat,new THREE.ExtrudeGeometry(star,{depth:.024,bevelThickness:.01,bevelSize:.01,bevelSegments:1}),
    gold,0,-.235,.894);
  return hat;
}

function rabbitMagician(p, actors) {
  const {root,group,paint,light,oval,mesh} = p;
  const fur=paint(0xfff6eb), pink=paint(0xff839e), nose=paint(0xf15d81);
  const black=light(0x21132d), glint=light(0xffffff), gold=paint(0xffc247);
  const fabric=paint(0x332375), ribbon=paint(0xe42664);
  const hat=rabbitHat(p,fabric,gold,ribbon);
  const bunny=group(root), head=group(bunny), folded=group(bunny);
  oval(bunny,fabric,0,-1.26,-.09,1.03,.87,.55);
  oval(bunny,fur,0,-1.32,.32,.62,.67,.18);
  oval(head,fur,0,0,0,1.45,1.01,.76);
  const ears=[], eyes=[];
  for (const d of [-1,1]) {
    const ear=group(head,d*.62,.56,-.17);
    oval(ear,fur,0,.84,0,.32,1.02,.235);
    oval(ear,pink,0,.86,.116,.194,.817,.136);
    ears.push(ear);
    oval(head,fur,d*.84,-.26,.04,.675,.58,.59);
    const eye=group(head,d*.595,.047,.696);
    oval(eye,black,0,0,0,.144,.197,.081);
    oval(eye,glint,-.043,.072,.073,.048,.052,.016);
    oval(eye,glint,.049,-.069,.073,.022,.022,.009);
    eyes.push(eye);
    oval(head,pink,d*.94,-.245,.61,.207,.091,.042);
    oval(head,fur,d*.146,-.245,.747,.195,.144,.095);
    const bow=oval(bunny,ribbon,d*.258,-1.064,.538,.294,.202,.136);
    bow.rotation.z=d*.24;
    oval(bunny,fur,d*.61,-1.94,.13,.39,.214,.36);
    oval(folded,fabric,d*.85,-1.32,.22,.292,.46,.251).rotation.z=-d*.54;
    oval(folded,fur,d*.625,-1.49,.483,.226,.217,.181);
  }
  oval(head,black,0,-.39,.721,.11,.094,.053);
  oval(head,nose,0,-.147,.85,.121,.079,.055);
  oval(bunny,gold,0,-1.06,.64,.144,.144,.12);
  // 袖から出る左右の手。親指を名札の縁に掛け、名前の面は空けておく。
  for (const a of actors) {
    const d=a.side;
    a.paw=group(root);
    oval(a.paw,fur,0,0,-.056,.205,.258,.136);
    for (let i=-1;i<=1;i++) {
      oval(a.paw,fur,-d*(.105-.025*Math.abs(i)),i*.119,.053,.115,.089,.077);
    }
    oval(a.paw,gold,0,.214,-.12,.177,.092,.087);
    a.sleeve=mesh(root,new THREE.CylinderGeometry(.82,1,1,16),fabric,0,0,0);
    a.shoulder=oval(root,fabric,0,0,0,.2,.2,.2);
    a.paw.visible=a.sleeve.visible=a.shoulder.visible=false;
  }
  const up=v3(0,1,0), delta=v3();
  function reach(a,size,x,y) {
    a.paw.visible=a.sleeve.visible=a.shoulder.visible=true;
    const d=a.side, from=a.shoulder.position, to=a.paw.position;
    to.set(x+d*.934*size,y,0);
    a.paw.scale.setScalar(size);
    const scale=bunny.scale.x;
    from.copy(bunny.position);
    from.x+=d*.78*scale;
    from.y-=1.29*scale;
    const radius=.17*size;
    a.shoulder.scale.setScalar(radius);
    delta.copy(to).sub(from);
    delta.z-=.18*size;
    a.sleeve.position.copy(from).addScaledVector(delta,.5);
    a.sleeve.scale.set(radius,delta.length(),radius);
    a.sleeve.quaternion.setFromUnitVectors(up,delta.normalize());
  }
  function face(blink,flop) {
    eyes.forEach(eye=>eye.scale.y=1-.92*blink);
    ears.forEach((ear,i)=>ear.rotation.z=(i ? -1 : 1)*(.28+flop));
  }
  return {hat,bunny,head,ears,face,reach,folded};
}

async function feintRabbit(list,cards,k,reveal) {
  const p=pairProps();
  try {
    const actors=pairDelivery(list,cards);
    const {hat,bunny,head,ears,face,reach,folded}=rabbitMagician(p,actors);
    const {sound}=p, pi=Math.PI, sin=Math.sin;
    const unit=Math.min(V.visH/4.38,V.visW/4.84);
    const size=Math.min(k,unit*1.05);
    const beat=(ms,fn)=>tween(ms,fn,ease.linear);
    const smooth=t=>t*t*(3-2*t);
    focusAnnouncement(list.map(a=>a.key),false,true);
    bunny.visible=false;
    // 同じ耳を帽子の中に仮置きし、跳ね出す直前に頭へ戻す。
    ears.forEach(ear=>{p.root.add(ear); ear.visible=false;});
    function hatPose(y,scale,spin) {
      hat.position.set(0,y*unit,0);
      hat.scale.setScalar(scale*unit);
      hat.rotation.set(.21*Math.cos(spin),0,spin);
    }
    sound("magic1",.48,1.1);
    await beat(510,t=>hatPose(.04,.02+.98*ease.back(t),.15*sin(pi*t)));
    sound("pop1",.43,1.36);
    await beat(1350,t=>{
      const rise=ease.out(clamp01(t*3.8)), sink=ease.inOut(clamp01((t-.74)/.26));
      ears.forEach((ear,i)=>{
        const d=i ? 1 : -1;
        ear.visible=t>.005 && t<.995;
        ear.position.set(d*.235*unit,unit*(-.91+.86*(rise-sink)),0);
        ear.scale.setScalar(.51*unit);
        ear.rotation.z=-d*(.16+.15*sin(5*pi*t+i*.84));
      });
    });
    sound("boing2",.42,1.26);
    await beat(340,t=>hatPose(.04-.17*sin(pi*t),1+.055*sin(pi*t),.105*sin(4*pi*t)));
    ears.forEach((ear,i)=>{
      head.add(ear);
      ear.scale.setScalar(1);
      ear.position.set((i ? 1 : -1)*.62,.56,-.17);
      ear.visible=true;
    });
    // 帽子が舞い上がり、下から現れた顔に対して初めて大きさが逆転する。
    bunny.visible=true;
    function actor(y,scale,roll,blink,flop) {
      bunny.scale.setScalar(scale*unit);
      bunny.position.set(0,y*unit,-1.04*scale*unit);
      head.rotation.z=roll;
      face(blink,flop);
    }
    function wear() {
      hat.position.copy(bunny.position);
      hat.position.y+=.985*bunny.scale.x;
      hat.position.z+=.16*bunny.scale.x;
      hat.scale.setScalar(.342*bunny.scale.x);
      hat.rotation.set(-.16,0,pi-.095);
    }
    sound("whoosh3",.51,.86);
    const off=-V.visH/unit*.5-2.6;
    await beat(970,t=>{
      const rise=ease.out(clamp01((t-.28)/.72));
      actor(lerp(off,-.23,rise),1.12,0,1-rise,.57*(1-rise));
      const u=smooth(t);
      hatPose(lerp(.04,.873,u)+.64*sin(pi*t),lerp(1,.383,u),(pi-.095)*u);
      hat.position.z=-.986*unit*u;
    });
    sound("boing1",.6,.74);
    // 帽子を載せたまま客席へ顔を突き出し、名札を見せる前に引く。
    const closeScale=Math.min(1.91,V.visW/(3.22*unit));
    await beat(980,t=>{
      const bob=sin(3*pi*t)*(1-t);
      const close=ease.out(clamp01(t/.32))*(1-smooth(clamp01((t-.65)/.35)));
      actor(-.23-.11*bob-.18*close,lerp(1.12,closeScale,close),.035*bob,
        sin(pi*clamp01((t-.58)/.23))**4,.34*bob+.19*close);
      wear();
    });
    sound("cloth1",.42,1.09);
    const y0=-.83*unit;
    await beat(850,t=>{
      const u=smooth(t);
      actor(lerp(-.23,.45,u),lerp(1.12,.73,u),0,0,.16*u);
      wear();
      folded.visible=t<.2;
      folded.position.y=-ease.in(clamp01(t/.2))*.96;
      for (const a of actors) {
        a.card.visible=true;
        a.x0=a.side*size*.96;
        a.card.position.set(a.x0,lerp(-V.visH*.5-size,y0,u),0);
        a.card.scale.setScalar(size);
        if (t>=.2) reach(a,size,a.x0,a.card.position.y);
      }
    });
    protectGrooveNames(1950);
    reveal();
    sound("jingle_reveal",.64);
    await beat(1480,t=>{
      face(sin(pi*t)**22,.16+.065*sin(2*pi*t));
      head.rotation.z=.052*sin(2*pi*t);
    });
    const clear=veil(false,510);
    sound("magic2",.46,1.1);
    // 手と名札は同じ投影面で運び、袖は必ず名前の後ろを通す。
    await beat(2230,t=>{
      const u=smooth(t), arc=sin(pi*u);
      actor(lerp(.45,V.visH*.397/unit,u),lerp(.73,.205,u),0,0,.16+.24*arc);
      wear();
      for (const a of actors) {
        pairDeliveryPose(a,a.x0,y0,size,u,a.side*unit*.23*arc,unit*.25*arc,true);
        reach(a,a.card.scale.x,a.card.position.x,a.card.position.y);
      }
    });
    await clear;
    sound("pop2",.5,1.14);
    await Promise.all(actors.map(a=>{
      a.release=a.card.position.clone();
      a.width=a.card.scale.x;
      a.card.position.copy(plateLocal(a.key));
      a.card.scale.setScalar(1);
      return landCard(a.card,a.s,a.key,"place");
    }));
    await beat(850,t=>{
      const u=smooth(t), pull=smooth(clamp01((t-.18)/.82));
      actor(V.visH*(.397+.25*u*u)/unit,.205,0,sin(pi*t)**8,.16);
      wear();
      for (const a of actors) {
        const x=lerp(a.release.x,a.side*.1*unit,pull*pull)+a.side*.42*unit*sin(pi*t);
        reach(a,a.width*(1-.64*u),x,lerp(a.release.y,bunny.position.y,ease.out(pull)));
      }
    });
  } finally {
    p.dispose();
    focusAnnouncement([],true);
  }
}
