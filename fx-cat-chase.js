"use strict";

// 2匹のデフォルメ3D猫。名札は口のアンカーに固定して机まで運ぶ。
// 旧猫モデルの移植ではなく、軽量なトイ風の造形と足のアニメーションを使う。
function buildDeliveryCat(index) {
  const root = new THREE.Group(), body = new THREE.Group();
  root.add(body);
  const geometries = [
    new THREE.SphereGeometry(1, 16, 12),
    new THREE.ConeGeometry(1, 2, 5),
  ];
  const [sphere, cone] = geometries;
  const material = color => new THREE.MeshStandardMaterial({color,roughness:.72,metalness:.03,envMapIntensity:.32});
  const fur = material(index ? 0x8798b3 : 0xf1ae61);
  const dark = material(index ? 0x485775 : 0xc47b3e);
  const cream = material(0xffedd8), pink = material(0xe6a0ae), ink = material(0x272139);
  const white = material(0xffffff), collar = material(index ? 0xffd47c : 0x76dfff);
  const mats = [fur,dark,cream,pink,ink,white,collar];
  const part = (parent, mat, x,y,z,sx,sy,sz,geo=sphere) => {
    const mesh = new THREE.Mesh(geo,mat); mesh.position.set(x,y,z); mesh.scale.set(sx,sy,sz);
    parent.add(mesh); return mesh;
  };
  part(body,fur,0,.42,-.12,.245,.265,.40);
  part(body,cream,0,.48,.13,.21,.25,.23);
  part(body,fur,0,.78,.21,.20,.28,.22);
  part(body,collar,0,.81,.24,.23,.075,.23);
  part(body,collar,0,.75,.46,.065,.075,.04);
  const head = new THREE.Group(); head.position.set(0,1.08,.23); body.add(head);
  part(head,fur,0,0,.06,.31,.29,.29);
  for (const s of [-1,1]) {
    const ear=part(head,fur,s*.21,.24,.02,.125,.17,.10,cone); ear.rotation.z=-s*.22;
    const inner=part(head,pink,s*.21,.265,.087,.071,.10,.036,cone); inner.rotation.z=-s*.22;
    part(head,white,s*.115,.035,.31,.061,.083,.027);
    part(head,ink,s*.115,.035,.337,.033,.059,.013);
    part(head,white,s*.105,.064,.348,.012,.018,.006);
    part(head,cream,s*.083,-.105,.306,.112,.081,.080);
  }
  part(head,pink,0,-.071,.39,.047,.032,.033);
  part(head,ink,0,-.151,.375,.062,.023,.024);
  const mouth = new THREE.Object3D(); mouth.position.set(0,-.145,.398); head.add(mouth);
  const legs=[];
  for(const [x,z,phase] of [[-.17,.16,0],[.17,.16,Math.PI],[-.17,-.32,Math.PI],[.17,-.32,0]]){
    const pivot=new THREE.Group();pivot.position.set(x,.35,z);body.add(pivot);
    part(pivot,fur,0,-.13,0,.086,.17,.085);
    part(pivot,cream,0,-.27,.036,.103,.067,.128);
    legs.push({pivot,phase});
  }
  const tailJoint=new THREE.Group();tailJoint.position.set(0,.45,-.46);body.add(tailJoint);
  const tailCurve=new THREE.CatmullRomCurve3([v3(),v3(0,.10,-.17),v3(0,.27,-.28),v3(0,.43,-.24),v3(0,.47,-.13)]);
  const tailGeo=new THREE.TubeGeometry(tailCurve,14,.062,6);geometries.push(tailGeo);
  part(tailJoint,dark,0,0,0,1,1,1,tailGeo);
  root.visible=false;V.scene.add(root);
  return {
    root,mouth,
    gait(phase,amount=1){
      body.position.y=.035*Math.abs(Math.sin(phase))*amount;
      legs.forEach(({pivot,phase:p})=>{pivot.rotation.x=.58*Math.sin(phase+p)*amount;});
      head.rotation.x=.035*Math.sin(phase)*amount;
      tailJoint.rotation.z=.25*Math.sin(phase*.55)*amount;
      tailJoint.rotation.y=.20*Math.cos(phase*.55)*amount;
    },
    dispose(){root.removeFromParent();geometries.forEach(g=>g.dispose());mats.forEach(m=>m.dispose());},
  };
}

function catDeliveryRoute(points) {
  const distances=[0];
  for(let i=1;i<points.length;i++)distances.push(distances.at(-1)+points[i-1].distanceTo(points[i]));
  const length=distances.at(-1);
  return {
    length,
    at(t){
      const d=clamp01(t)*length;
      let i=1;while(i<distances.length-1&&distances[i]<d)i++;
      return points[i-1].clone().lerp(points[i],(d-distances[i-1])/Math.max(.0001,distances[i]-distances[i-1]));
    },
  };
}
function catDeliveryYaw(from,to,fallback){
  const dx=to.x-from.x,dz=to.z-from.z;
  return Math.hypot(dx,dz)>.0001?Math.atan2(dx,dz):fallback;
}
function catDeliveryAngle(a,b,t){return a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*t;}

async function feintCatChase(list,cards,k,reveal) {
  // 既に決まった席は読み書きしない。今回の本当の2席にのみ着地する。
  const actual=list.map(x=>x.key);
  const order=[0,1].sort((a,b)=>seatXZ(actual[a]).x-seatXZ(actual[b]).x||seatXZ(actual[a]).z-seatXZ(actual[b]).z);
  const apron=(rows-1)*SZ/2+.78, edge=(cols-1)*SX/2+.85;
  const carry=.82, catScale=1.02, placedScale=.86;
  const cardXs=cards.map(c=>c.position.x).sort((a,b)=>a-b);
  const actors=order.map((i,j)=>{
    const side=j?1:-1, dir=-side, yaw=dir*Math.PI/2;
    const cat=buildDeliveryCat(j), {x,z}=seatXZ(actual[i]);
    return {cat,card:cards[i],s:list[i].s,key:actual[i],side,dir,yaw,x,z,
      pickup:v3(side*1.55,0,apron),lane:z-SZ*.5,heroX:cardXs[j]};
  });
  // 口の位置をカード上辺に合わせる。くわえてから配達するまでこの拘束を外さない。
  function grip(item,size){
    const anchor=toLocal(item.cat.mouth.getWorldPosition(v3()));
    return anchor.add(v3(0,-FACE_H*size*.5,0));
  }
  function attach(item,size){
    item.card.position.copy(grip(item,size));
    item.card.scale.setScalar(size);item.card.rotation.set(0,0,0);
  }
  function rootPose(item,p,yaw,scale,phase,amount=1){
    item.cat.root.position.copy(p);item.cat.root.rotation.y=yaw;
    item.cat.root.scale.setScalar(scale);item.cat.gait(phase,amount);
  }
  function walk(item,route,t,scale,phase,withCard=true){
    const p=route.at(t),prev=route.at(Math.max(0,t-.018)),next=route.at(Math.min(1,t+.018));
    const yaw=catDeliveryYaw(prev,next,item.yaw);
    rootPose(item,p,yaw,scale,phase,1);
    if(withCard)attach(item,carry);
  }
  try{
    focusAnnouncement(actual,false,true);
    actors.forEach(item=>{
      item.card.position.x=item.heroX;item.card.visible=true;item.card.rotation.set(0,0,0);
    });
    cloneSfx("phase1.mp3",{vol:.42});
    await tween(620,t=>cards.forEach(card=>{card.scale.setScalar(k*lerp(.75,1,t));setGroupOpacity(card,t);}),ease.out);
    protectGrooveNames(1800);cloneSfx("jingle_reveal.mp3",{vol:.72});reveal();await sleep(1050);
    await veil(false,300);

    // 左右から2匹が乱入。画面中央に浮かぶ名前をそれぞれ取りに来る。
    actors.forEach(item=>{
      item.cat.root.visible=true;
      const start=v3(catOffscreenX(item.side,apron),0,apron);
      item.entry=catDeliveryRoute([start,item.pickup]);rootPose(item,start,item.yaw,catScale,0);
    });
    cloneSfx("step1.mp3",{vol:.44,rate:1.65,pan:-.5});
    cloneSfx("step2.mp3",{vol:.38,rate:1.55,pan:.5,delay:.12});
    await tween(900,t=>actors.forEach(item=>walk(item,item.entry,t,catScale,t*22,false)),ease.out);
    actors.forEach(item=>rootPose(item,item.pickup,item.yaw,catScale,0,0));
    bubble("お届けにゃ！",v3(0,-V.visH*.17,.3),850);
    const starts=actors.map(item=>item.card.position.clone());
    await tween(650,t=>actors.forEach((item,i)=>{
      const size=lerp(k,carry,t);
      item.card.position.lerpVectors(starts[i],grip(item,size),t);
      item.card.scale.setScalar(size);
    }),ease.inOut);
    actors.forEach(item=>attach(item,carry));
    cloneSfx("pop1.mp3",{vol:.48,pan:-.55});
    cloneSfx("pop2.mp3",{vol:.48,pan:.55,delay:.06});

    // 外周から机の間の通路へ。各猫が持ったカードはずっと同じまま。
    actors.forEach(item=>{
      const aisleX=item.side*edge;
      const approachX=item.x-item.dir*.56;
      item.route=catDeliveryRoute([item.pickup,v3(aisleX,0,apron),v3(aisleX,0,item.lane),v3(approachX,0,item.lane)]);
    });
    let step=-1;
    await tween(2650,t=>{
      actors.forEach(item=>walk(item,item.route,t,catScale,t*46));
      const tick=Math.floor(t*8);
      if(tick!==step){step=tick;cloneSfx(tick%2?"step1.mp3":"step2.mp3",{vol:.22,rate:1.7});}
    },ease.linear);

    // 本物の机に飛び乗り、口にある名札そのものを所定の位置へ置く。
    // カードを中央へ戻す処理も、猫から離して飛ばす処理も一切ない。
    actors.forEach(item=>{
      item.hopFrom=item.cat.root.position.clone();item.hopYaw=item.cat.root.rotation.y;
    });
    cloneSfx("boing1.mp3",{vol:.44,rate:1.15});
    await tween(710,t=>actors.forEach(item=>{
      const size=lerp(carry,1,t), scale=lerp(catScale,placedScale,t);
      const yaw=catDeliveryAngle(item.hopYaw,item.yaw,t);
      // 最終姿勢での口の位置から逆算し、名札を机の既存座標にぴったり合わせる。
      rootPose(item,v3(),yaw,scale,0,0);
      const offset=item.cat.mouth.getWorldPosition(v3());
      const target=V.stage.localToWorld(plateLocal(item.key).add(v3(0,FACE_H*size*.5,0))).sub(offset);
      const p=item.hopFrom.clone().lerp(target,t);p.y+=Math.sin(Math.PI*t)*.36;
      rootPose(item,p,yaw,scale,0,0);attach(item,size);
    }),ease.inOut);
    await sleep(240);
    // 浮遊アニメーション分も追従させた状態で、猫がくわえていた札を確定名札に切り替える。
    actors.forEach(item=>{
      const delta=plateLocal(item.key).sub(item.card.position);
      const origin=V.stage.localToWorld(v3());
      const worldDelta=V.stage.localToWorld(delta).sub(origin);
      item.cat.root.position.add(worldDelta);attach(item,1);
    });
    await Promise.all(actors.map(item=>landCard(item.card,item.s,item.key,"place")));
    cloneSfx("chime1.mp3",{vol:.45});
    bubble("配達完了！",v3(0,V.visH*.08,.4),800);

    // 配達した後にだけ猫が帰る。席はそのまま。
    actors.forEach(item=>{item.leaveFrom=item.cat.root.position.clone();});
    await tween(420,t=>actors.forEach(item=>{
      const p=item.leaveFrom.clone().lerp(v3(item.leaveFrom.x,0,item.lane),t);
      p.y+=Math.sin(Math.PI*t)*.20;
      rootPose(item,p,catDeliveryAngle(item.yaw,-item.yaw,t),placedScale,0,0);
    }),ease.inOut);
    actors.forEach(item=>{
      item.exitRoute=catDeliveryRoute([item.cat.root.position.clone(),v3(catOffscreenX(item.side,item.lane),0,item.lane)]);
    });
    await tween(1050,t=>actors.forEach(item=>walk(item,item.exitRoute,t,placedScale,t*24,false)),ease.in);
  }finally{
    actors.forEach(item=>item.cat.dispose());focusAnnouncement([],true);
  }
}
