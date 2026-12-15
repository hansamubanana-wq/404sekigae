"use strict";
// Optional arena test venue. Student desk coordinates, picking and show timing are untouched.
const ARENA_MODE=!(new URLSearchParams(location.search).get("dev")==="1"&&new URLSearchParams(location.search).get("venue")==="classic");
 // Wide venue: two tiers of seating around a large event floor. The distant audience
 // uses instanced low-poly bodies, heads and lights, not individual skeletons.
function arenaBowlLayout(low){
 const blocks=[],lights=[],people=[],steps=low?48:72;
 const tiers=low?9:14;
 for(let r=0;r<tiers;r++){
  const upper=r>=Math.ceil(tiers*.55);
  const rx=10.5+r*.79+(upper?2.0:0),rz=14.0+r*.90+(upper?2.4:0),y=.35+r*.62+(upper?1.65:0);
  for(let j=0;j<steps;j++){
   const a=j/steps*Math.PI*2, x=Math.cos(a)*rx,z=Math.sin(a)*rz-1.4;
   const yaw=Math.atan2(-rz*Math.cos(a),-rx*Math.sin(a));
   const length=Math.hypot(rx*Math.sin(a),rz*Math.cos(a))*Math.PI*2/steps;
   const aisle=j%Math.floor(steps/8)===0;
   blocks.push({x,y:y-.325,z,w:length*1.035,h:.65,d:1.02,rot:yaw,color:aisle?0x4e5767:upper?0x26354b:0x1d2b41});
   if(r===0||r===tiers-1||r===Math.ceil(tiers*.55))lights.push({x,y:y+.04,z,w:length*.94,h:.055,d:.055,rot:yaw,color:0x70a8ee});
   if(!aisle)for(let q=0;q<(low?2:3);q++){
    const aa=a+(q-((low?2:3)-1)/2)*.65*Math.PI*2/steps;
    people.push({x:Math.cos(aa)*rx,y:y+.16,z:Math.sin(aa)*rz-1.4,seed:(r*97+j*13+q*37)%101/101,sector:Math.floor(j*12/steps),band:upper?1:0});
   }
  }
 }
 return {blocks,lights,people,tiers,steps};
}
function buildArena(){
 if(!ARENA_MODE)return;
 const T=THREE,group=new T.Group();group.name='arena-architecture';V.scene.add(group);group.visible=true;V.roomBackdrop.visible=false;
 const low=QUALITY==='low',layout=arenaBowlLayout(low),boxes=layout.blocks,rails=layout.lights,lamps=[];
 const box=(arr,x,y,z,w,h,d,rot=0,color)=>arr.push({x,y,z,w,h,d,rot,color});
 const outer=low?21:25,depth=low?25:30;
 // Upper wall, balcony fascia and roof supports remain outside all shot positions.
 for(const side of [-1,1]){
  box(boxes,side*outer,6.5,-1.4,.4,13,depth*2,0,0x111c2c);
  box(boxes,0,6.5,-1.4+side*depth,outer*2,13,.4,0,0x111c2c);
  for(let z=-depth+3;z<depth;z+=5.5){box(boxes,side*(outer-.3),7,z,.55,14,.48,0,0x29384d);box(rails,side*(outer-.6),9,z,.06,4,.06,0,0x568cd4);}
  box(boxes,side*(outer-.6),14.8,-1.4,.38,.38,depth*1.8,0,0x29384d);
  box(rails,side*(outer-.6),14.6,-1.4,.065,.07,depth*1.8,0,0x77aaff);
  // Floor perimeter: no geometry over student desks.
  box(boxes,side*6.25,.04,-1.3,.24,.08,12.6,0,0x26374c);
  box(rails,side*6.25,.092,-1.3,.055,.03,12.6,0,0x62b5ff);
  box(rails,0,.092,-1.3+side*6.3,12.7,.03,.055,0,0x62b5ff);
 }
 // Big main scoreboard and a pair of vertical stage screens.
 box(boxes,0,6.5,-12.4,16.6,5.0,.5,0,0x344357);
 box(boxes,0,6.5,-12.10,16.3,4.73,.14,0,0x080e1b);
 for(const side of [-1,1]){
  box(rails,0,6.5+side*2.43,-12.0,16.5,.065,.06,0,0x75baff);
  box(rails,side*8.25,6.5,-12.0,.065,4.9,.06,0,0x75baff);
  box(boxes,side*9.0,4.3,-11.7,.5,8.6,.6,0,0x26374c);
  box(rails,side*8.8,4.3,-11.35,.08,7.7,.06,0,0x74afff);
 }
 // Suspended elliptical light rig, open in the middle to keep every seat unobscured.
 for(let j=0;j<48;j++){
  const a=j*Math.PI*2/48,x=Math.cos(a)*10.0,z=Math.sin(a)*12.4-1.4,y=18.6;
  const rot=Math.atan2(-12.4*Math.cos(a),-10*Math.sin(a));
  box(boxes,x,y,z,1.55,.22,.28,rot,0x38475a);
  box(rails,x,y-.15,z,1.48,.06,.07,rot,0x7baeff);
  if(j%3===0)box(lamps,x,y-.31,z,.35,.25,.33,rot,0x9acfff);
 }
 const dummy=new T.Object3D(),col=new T.Color(),geo=new T.BoxGeometry(1,1,1);
 const batch=(items,mat,geometry=geo,parent=group)=>{const m=new T.InstancedMesh(geometry,mat,items.length);m.name='arena-batch';for(let i=0;i<items.length;i++){const p=items[i];dummy.position.set(p.x,p.y,p.z);dummy.rotation.set(0,p.rot||0,0);dummy.scale.set(p.w,p.h,p.d);dummy.updateMatrix();m.setMatrixAt(i,dummy.matrix);m.setColorAt(i,col.setHex(p.color));}m.instanceMatrix.needsUpdate=true;m.instanceColor.needsUpdate=true;m.computeBoundingSphere();parent.add(m);return m;};
 batch(boxes,new T.MeshStandardMaterial({color:0xffffff,roughness:.7,metalness:.15}));
 const railMat=new T.MeshBasicMaterial({color:0xffffff,toneMapped:false});batch(rails,railMat);
 const lampMat=new T.MeshBasicMaterial({color:0xffffff,toneMapped:false});batch(lamps,lampMat);
 // Keep the same bowl, screen and stage at every camera distance.
 // Pack body + head into one small mesh. Split spectators into bounded sectors:
 // Three.js frustum-culls whole off-camera sectors without changing the visible venue.
 const crowdRoot=new T.Group();crowdRoot.name='arena-spectators';group.add(crowdRoot);
 let silhouette,bodyMat;
 if(MOBILE_GPU){
  // Distant spectators remain full-density, but are four-triangle, alpha-tested impostors.
  // Crossed silhouettes keep their shape during a camera sweep without a per-person update.
  const canvas=document.createElement('canvas');canvas.width=64;canvas.height=96;
  const c=canvas.getContext('2d'),g=c.createLinearGradient(8,0,54,0);
  g.addColorStop(0,'#a7b3c5');g.addColorStop(.5,'#ffffff');g.addColorStop(1,'#a9b7c9');
  c.fillStyle=g;c.beginPath();c.ellipse(32,20,12,15,0,0,Math.PI*2);c.fill();
  c.beginPath();c.moveTo(23,37);c.quadraticCurveTo(8,39,7,59);c.lineTo(9,94);c.lineTo(55,94);c.lineTo(57,59);c.quadraticCurveTo(56,39,41,37);c.closePath();c.fill();
  const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=2;
  const pos=[],uv=[];for(const [x,z] of [[.19,0],[0,.19]]){
   pos.push(-x,0,-z,x,0,z,x,.73,z,-x,0,-z,x,.73,z,-x,.73,-z);
   uv.push(0,0,1,0,1,1,0,0,1,1,0,1);
  }
  silhouette=new T.BufferGeometry();silhouette.setAttribute('position',new T.Float32BufferAttribute(pos,3));silhouette.setAttribute('uv',new T.Float32BufferAttribute(uv,2));silhouette.computeBoundingSphere();
  bodyMat=new T.MeshBasicMaterial({color:0xffffff,map:tex,alphaTest:.42,side:T.DoubleSide});
 }else{
  const bodyGeo=new T.CapsuleGeometry(.5,.5,1,5),headGeo=new T.SphereGeometry(.5,5,3);
  bodyGeo.scale(.35,.49,.30).translate(0,.20,0);headGeo.scale(.25,.26,.25).translate(0,.58,0);
  const pos=[];
  for(const g of [bodyGeo,headGeo]){const v=g.index?g.toNonIndexed():g;pos.push(...v.attributes.position.array);if(v!==g)v.dispose();g.dispose();}
  silhouette=new T.BufferGeometry();silhouette.setAttribute('position',new T.Float32BufferAttribute(pos,3));silhouette.computeBoundingSphere();
  bodyMat=new T.MeshBasicMaterial({color:0xffffff});
 }
 const audienceMat=new T.MeshBasicMaterial({color:0xffffff,toneMapped:false}),sectors=[];
 // Dedicated stick geometry, still one instanced draw per visible sector.
 const stickGeo=new T.BoxGeometry(1,1,1);
 if(CROWD_ENABLED)for(let i=0;i<12;i++)for(let band=0;band<2;band++){
  const people=layout.people.filter(p=>p.sector===i&&p.band===band);
  const bodies=people.map(p=>({...p,w:1,h:1,d:1,color:p.seed>.5?0x26334b:0x152138}));
  const sticks=people.map(p=>({...p,x:p.x+.19,y:p.y+.67,w:.064,h:.30,d:.064,color:[0x669bff,0x95caff,0xb5a0ff][Math.floor(p.seed*3)]}));
  const body=batch(bodies,bodyMat,silhouette,crowdRoot),stick=batch(sticks,audienceMat.clone(),stickGeo,crowdRoot);
  body.name='arena-spectators-'+i+'-'+band;stick.name='arena-sticks-'+i+'-'+band;
  body.computeBoundingBox();stick.computeBoundingBox();const bounds=body.boundingBox.clone().union(stick.boundingBox);sectors.push({body,stick,bounds,count:people.length,angle:i/12*Math.PI*2,band});
 }
 const canvas=document.createElement('canvas');canvas.width=2048;canvas.height=592;const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=Math.min(4,V.maxAniso||1);
 const screen=new T.Mesh(new T.PlaneGeometry(16.1,4.6),new T.MeshBasicMaterial({map:tex,toneMapped:false}));screen.position.set(0,6.5,-11.98);group.add(screen);
 V.arena={group,screen,crowdRoot,sectors,frustum:new T.Frustum(),viewProjection:new T.Matrix4(),canvas,tex,railMat,lampMat,audienceMat,last:'',clock:0,wide:false,people:layout.people.length,tiers:layout.tiers};
 arenaBuildShowFx();arenaBuildScreenMotion();addFrameHook(dt=>arenaFrame(dt));
}
function arenaSetWide(wide){
 const a=V.arena;if(!a)return;
 // This flag now describes the camera only, not the scene or its visibility.
 a.wide=!!wide;
}
function arenaPose(kind){
 const aspect=V.camera.aspect,fit=Math.max(1,1.35/aspect);
 const shots={wide:[0,27,36,0,3,-2],side:[-20,25,22,0,3,-3],reverse:[18,28,-19,0,2,1],crowd:[-15,14,18,7,5,-6],upper:[0,36,23,0,1,-2],sweep:[-12,26,32,0,3,-2],sweepRight:[12,26,32,0,3,-2]};
 const p=shots[kind]||shots.wide;return camPoseLook(v3(p[0]*fit,p[1]*fit,p[2]*fit),v3(p[3],p[4],p[5]));
}
// A finite camera flight: ease into each shot, hold long enough to read the venue,
// and return to the exact reading pose before the next card is created.
function arenaEase(p){p=Math.max(0,Math.min(1,p));return p*p*p*(10+p*(-15+6*p));}
function arenaTimeline(shots,duration){
 const n=Math.max(1,shots.length),travel=n===1?.32:.25;
 const span=1-2*travel,hold=n===1?span:span*.52/n,move=n===1?0:(span-n*hold)/(n-1);
 const keys=[{at:0,kind:'home'},{at:travel,kind:shots[0]}];let at=travel;
 for(let i=0;i<n;i++){at+=hold;keys.push({at,kind:shots[i]});if(i<n-1){at+=move;keys.push({at,kind:shots[i+1]});}}
 keys.push({at:1,kind:'home'});
 return keys.map(k=>({...k,at:k.at*duration}));
}
function arenaSegment(keys,elapsed){
 let i=1;while(i<keys.length-1&&elapsed>keys[i].at)i++;
 const a=keys[i-1],b=keys[i],p=arenaEase((elapsed-a.at)/Math.max(.001,b.at-a.at));
 return {a:a.kind,b:b.kind,p};
}
async function arenaDuring(fn,shots=['wide'],force=false,duration=5400){
 if(!V.arena||(!force&&!show2Config.camera)||replayScope)return fn();
 const old=V.camRig,oldFixed=V.fixedView,oldBillboard=V.billboard;
 const start=show2Now(),home={pos:V.homePos.clone().add(V.camOffset),quat:V.homeQuat.clone()};
 const from={pos:V.camera.position.clone(),quat:V.camera.quaternion.clone()};
 const keys=arenaTimeline(shots,duration),poses={home};
 for(const name of shots)poses[name]=arenaPose(name);
 // A separate first pose handles a pre-existing intentional camera offset.
 const frame=()=>{const elapsed=Math.min(duration,Math.max(0,(show2Now()-start)*TIME_SCALE)),s=arenaSegment(keys,elapsed);
  home.pos.copy(V.homePos).add(V.camOffset);home.quat.copy(V.homeQuat);const a=elapsed<keys[1].at?from:poses[s.a],b=poses[s.b];
  V.camera.position.lerpVectors(a.pos,b.pos,s.p);V.camera.quaternion.slerpQuaternions(a.quat,b.quat,s.p);
 };
 arenaSetWide(true);V.fixedView=true;V.shakeAmt=0;V.billboard=true;V.camRig=frame;frame();
 try{
  // Run the original milestone simultaneously; do not interrupt its sound or timeline.
  const [result]=await Promise.all([Promise.resolve().then(fn),sleep(duration)]);
  frame();return result;
 }finally{
  arenaSetWide(false);V.camRig=old;V.fixedView=oldFixed;V.billboard=oldBillboard;home.pos.copy(V.homePos).add(V.camOffset);home.quat.copy(V.homeQuat);
  V.camera.position.copy(home.pos);V.camera.quaternion.copy(home.quat);
  for(const key of realSeatPositions)V.seat[key].pivot.quaternion.copy(V.homeQuat);
 }
}
function arenaFrame(dt){
 const a=V.arena;if(!a)return;
 a.clock+=dt;
 V.camera.updateMatrixWorld();a.frustum.setFromProjectionMatrix(a.viewProjection.multiplyMatrices(V.camera.projectionMatrix,V.camera.matrixWorldInverse));
 for(const sector of a.sectors){const visible=a.frustum.intersectsBox(sector.bounds);sector.body.visible=sector.stick.visible=visible;}
 const state=busy&&!a.tour?show2State.phase:'ready',track=BGM.playing?.name;
 const isFinal=state==='complete'||track==='finale',ten=busy&&track==='tension';
 const color=isFinal?0xffc66e:ten?0xa398ff:0x83baff;
 const pulse=Math.min(1,groove?.pulse||0);
 a.railMat.color.setHex(color).multiplyScalar(.7+.65*pulse);a.lampMat.color.setHex(color).multiplyScalar(.8+.8*pulse);a.audienceMat.color.setHex(color).multiplyScalar(1.2+.8*pulse);
 const total=busy&&!a.tour?show2State.total:realSeatPositions.length,done=busy&&!a.tour?Math.min(total,Math.max(show2State.done,0,total-hidden.size)):0;
 arenaShowFxFrame(a,pulse);
 const names=busy&&state==="reveal"?(show2State.names||[]):[];
 const sig=[state,track,done,total,...names].join(':');const changed=sig!==a.last;if(changed){a.last=sig;a.screenChangedAt=show2Now();}arenaScreenMotion(a,state,pulse);const opening=state==="opening"||state==="ready";const tick=Math.floor(show2Now()/100);const animate=opening&&!a.mcFeed?.active&&tick!==a.screenTick&&a.frustum.intersectsObject(a.screen);if(!changed&&!animate)return;a.screenTick=tick;
 const c=a.canvas.getContext('2d'),w=a.canvas.width,h=a.canvas.height;
 const g=c.createLinearGradient(0,0,w,h);g.addColorStop(0,'#0d1833');g.addColorStop(.5,'#192e50');g.addColorStop(1,'#070f21');c.fillStyle=g;c.fillRect(0,0,w,h);
 c.strokeStyle='#719bca35';c.lineWidth=2;for(let i=-h;i<w;i+=72){c.beginPath();c.moveTo(i,0);c.lineTo(i+h,h);c.stroke();}
 c.fillStyle='#0a1126';c.fillRect(0,0,w,74);c.fillRect(0,h-73,w,73);
 c.textAlign='left';c.font='700 32px sans-serif';c.fillStyle='#a8c9fb';c.fillText('404  /  LIVE ARENA',50,49);
 c.textAlign='right';c.fillText('●  ON AIR',w-50,49);
 const title=isFinal?'ALL SEATS CONFIRMED':ten?'FINAL REVEAL':state==='opening'?'404  /  SHOW START':state==='reveal'?'SEAT SHUFFLE':'404 ARENA';
 c.textAlign='center';
 if(names.length){
  // Only already revealed names enter the screen; kana comes from the existing local roster.
  const roman=names.map(name=>ArenaPresentation.english(studentsOriginal.find(s=>s.name===name)?.kana)||name);
  c.fillStyle='#80b9ff';c.font='700 36px sans-serif';c.fillText('NOW REVEALING  /  404 LIVE',w/2,128);
  c.fillStyle='#f8fbff';c.font='900 '+(roman.length===1?126:roman.length===2?92:72)+'px sans-serif';
  const cell=(w-100)/roman.length;
  roman.forEach((name,i)=>{
   const x=50+cell*(i+.5);c.fillText(name,x,307,cell-58);
   c.font='600 30px sans-serif';c.fillStyle='#b4d2f9';c.fillText('SEAT SHUFFLE  •  '+String(i+1).padStart(2,'0'),x,368,cell-40);
   c.font='900 '+(roman.length===1?126:roman.length===2?92:72)+'px sans-serif';c.fillStyle='#f8fbff';
   if(i<roman.length-1){c.fillStyle='#80b9ff66';c.fillRect(50+cell*(i+1),184,2,208);c.fillStyle='#f8fbff';}
  });
 }else{
    if(opening){
   const t=show2Now()/1000,q=.5+.5*Math.sin(t*1.6);
   c.save();c.translate(w/2,285);c.strokeStyle='#75baff55';c.lineWidth=3;
   for(let i=0;i<3;i++){const r=136+i*25;c.beginPath();c.ellipse(0,0,r*2.9,r*.84,0,t*.65+i*1.8,t*.65+i*1.8+2.0);c.stroke();}
   c.font='900 164px sans-serif';c.fillStyle='#f0f5ff';c.shadowColor='#438aff';c.shadowBlur=14+q*16;c.fillText('404',0,44);c.restore();
   c.fillStyle='#c2dfff';c.font='700 38px sans-serif';c.fillText(state==='opening'?'THE SHOW BEGINS':'LIVE SEAT SHUFFLE',w/2,400);
  }else{c.font='900 128px sans-serif';c.fillStyle=isFinal?'#ffe0a4':'#f0f5ff';c.fillText(title,w/2,300,w-120);}
  if(!opening){c.font='600 48px sans-serif';c.fillStyle='#a8c9fb';c.fillText(busy&&!a.tour?done+' / '+total+'  CONFIRMED':'THE SEAT SHUFFLE SHOW',w/2,386);}
 }
 c.fillStyle='#334967';c.fillRect(68,h-53,w-136,12);c.fillStyle=isFinal?'#ffd68b':'#8fc8ff';c.fillRect(68,h-53,(w-136)*(total?done/total:0),12);
 a.tex.needsUpdate=true;
}
async function arenaTour(){
 if(!V.arena||busy||!worldReady)return;
 V.arena.tour=true;setBusy(true);
 try{await arenaDuring(()=>sleep(12500),["sweep","wide","sweepRight"],true,12500);}
 finally{V.arena.tour=false;setBusy(false);}
}
addEventListener("DOMContentLoaded",()=>{const b=document.getElementById("arenaTourBtn");if(b)b.hidden=!ARENA_MODE;});
function arenaMcPrepare(host){
 const a=V.arena;if(!a||a.mcLift)return;
 const T=THREE,p=host.path.getPointAt(0);
 const lift=new T.Group();lift.name='mc-stage-lift';lift.position.set(p.x,0,p.z);V.scene.add(lift);
 const rim=new T.Mesh(new T.CylinderGeometry(.96,.96,.075,48),new T.MeshStandardMaterial({color:0x101827,metalness:.62,roughness:.4}));rim.position.y=.004;lift.add(rim);
 const platform=new T.Mesh(new T.CylinderGeometry(.77,.77,.045,48),new T.MeshStandardMaterial({color:0x303f58,metalness:.55,roughness:.42}));platform.position.y=.049;lift.add(platform);
 const ring=new T.Mesh(new T.RingGeometry(.80,.87,48),new T.MeshBasicMaterial({color:0x88c7ff,side:T.DoubleSide,toneMapped:false}));ring.rotation.x=-Math.PI/2;ring.position.y=.052;lift.add(ring);
 a.mcLift={lift,platform,ring,active:false};
 // Dedicated broadcast layer: actual venue, spectator stands, stage and MC; never the screen itself.
 host.actor.traverse(o=>o.layers.enable(2));V.scene.traverse(o=>{if(o.isLight)o.layers.enable(2);});
 a.group.traverse(o=>{if(o!==a.screen&&o!==a.screenMotion&&o!==a.liveLabel)o.layers.enable(2);});
 lift.traverse(o=>o.layers.enable(2));V.floor.layers.enable(2);
 for(const spot of V.spots)spot.mesh.layers.enable(2);
 const clip=new T.Plane(new T.Vector3(0,1,0),-.045),materials=new Set();
 host.actor.traverse(o=>{if(o.material)for(const m of Array.isArray(o.material)?o.material:[o.material])materials.add(m);});
 for(const m of materials){m.clippingPlanes=[clip];m.needsUpdate=true;}
 V.renderer.localClippingEnabled=true;
 const rt=new T.WebGLRenderTarget(MOBILE_GPU||QUALITY==='low'?640:960,MOBILE_GPU||QUALITY==='low'?184:276,{depthBuffer:true});
 const camera=new T.PerspectiveCamera(28,rt.width/rt.height,.1,100);camera.layers.set(2);
 a.mcFeed={rt,camera,last:-Infinity,active:false,frames:0,frustum:new T.Frustum(),vp:new T.Matrix4(),saved:new Uint8Array(a.sectors.length),visibleSectors:0,started:0};
}
function arenaMcLift(host,p,active=true){
 const a=V.arena;if(!a?.mcLift)return;
 a.mcLift.active=active;
 a.mcLift.platform.position.y=.049-1.9*(1-p);
 a.mcLift.ring.material.color.setHex(active?0x9bd8ff:0x406a99).multiplyScalar(active?1.35:1);
}
function arenaMcScreen(host,active){
 const a=V.arena,f=a?.mcFeed;if(!f)return;
 if(!active){if(f.active){f.active=false;a.screenMotionUniforms.uLive.value=0;a.liveLabel.visible=false;a.screen.material.map=a.tex;a.screen.material.needsUpdate=true;}return;}
 if(!f.active){f.active=true;a.screenMotionUniforms.uLive.value=1;a.liveLabel.visible=true;f.last=-Infinity;f.started=show2Now();a.screen.material.map=f.rt.texture;a.screen.material.needsUpdate=true;}
 const now=performance.now();if(now-f.last<1000/(MOBILE_GPU||QUALITY==='low'?12:18))return;f.last=now;
 const camera=f.camera,p=host.actor.position,age=(show2Now()-f.started)*TIME_SCALE/1000;
 // Gentle broadcast dolly, slightly off-axis so the real stands and lights fill the background.
 const q=arenaEase(Math.min(1,age/7));
 camera.position.set(p.x+2.7-.75*q,1.47+.12*q,p.z+3.65-.25*q);
 camera.lookAt(p.x-.16,Math.max(.82,p.y+1.04),p.z);
 camera.updateMatrixWorld();f.frustum.setFromProjectionMatrix(f.vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
 // Main-view culling must not erase spectators visible from the TV camera.
 f.visibleSectors=0;
 for(let i=0;i<a.sectors.length;i++){
  const s=a.sectors[i];f.saved[i]=Number(s.body.visible)|Number(s.stick.visible)<<1;
  const visible=f.frustum.intersectsBox(s.bounds);s.body.visible=s.stick.visible=visible;if(visible)f.visibleSectors++;
 }
 const renderer=V.renderer,prior=renderer.getRenderTarget();
 try{renderer.setRenderTarget(f.rt);renderer.clear();renderer.render(V.scene,camera);f.frames++;}
 finally{
  renderer.setRenderTarget(prior);
  for(let i=0;i<a.sectors.length;i++){const s=a.sectors[i];s.body.visible=!!(f.saved[i]&1);s.stick.visible=!!(f.saved[i]&2);}
 }
}
// A single cheap LED-overlay shader makes the board feel alive, without uploading a canvas every frame.
function arenaBuildScreenMotion(){
 const a=V.arena,T=THREE,u={uTime:{value:0},uPulse:{value:0},uLive:{value:0},uOpening:{value:1},uAge:{value:0}};
 const m=new T.ShaderMaterial({uniforms:u,transparent:true,depthWrite:false,toneMapped:false,
 vertexShader:`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`varying vec2 vUv;uniform float uTime,uPulse,uLive,uOpening,uAge;
 void main(){vec2 p=vUv;float t=uTime;float edge=min(min(p.x,1.-p.x)*3.5,min(p.y,1.-p.y));float frame=1.-smoothstep(.005,.012,edge);float beam=exp(-pow((p.x-p.y*.24-fract(t*.19)*1.4+.2)/.075,2.));float grid=pow(max(0.,sin((p.x+p.y*.2)*90.-t*2.5)),18.);float top=step(.88,p.y),bottom=1.-step(.13,p.y);
 float dash=step(.68,fract(p.x*15.-t*.8));float travel=1.-smoothstep(.015,.045,abs(p.x-fract(t*.24)));float bracket=step(p.x,.045)+step(.955,p.x);
 float a=frame*(.22+.12*uPulse)+(top+bottom)*(.10*dash+.20*travel)+beam*.14+grid*.035*uOpening;
 a*=1.-uLive*.72;vec3 col=mix(vec3(.14,.42,1.),vec3(.52,.85,1.),beam);
 // A persistent broadcast lower-third, only when the live camera is on.
 float lower=step(.035,p.y)*(1.-step(.115,p.y))*step(.025,p.x)*(1.-step(.36,p.x));
 float liveDot=(1.-smoothstep(.007,.012,length((p-vec2(.045,.075))*vec2(3.48,1.))))*(.65+.35*sin(t*4.));
 if(uLive>.5){a=max(a,lower*.77);col=mix(col,vec3(.015,.035,.08),lower);col=mix(col,vec3(1.,.22,.27),liveDot);a=max(a,liveDot);}
 gl_FragColor=vec4(col,clamp(a,0.,.8));}`});
 const screen=new T.Mesh(new T.PlaneGeometry(16.1,4.6),m);screen.position.copy(a.screen.position);screen.position.z+=.015;screen.renderOrder=2;screen.layers.disable(2);a.group.add(screen);
  a.screenMotion=screen;a.screenMotionUniforms=u;
 const label=document.createElement("canvas");label.width=512;label.height=64;
 const c=label.getContext("2d");c.fillStyle="#f4f8ff";c.font="800 33px sans-serif";c.textBaseline="middle";c.fillText("LIVE  /  MC CAMERA",12,32);
 const texture=new T.CanvasTexture(label);texture.colorSpace=T.SRGBColorSpace;
 const live=new T.Mesh(new T.PlaneGeometry(4.8,.6),new T.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false,toneMapped:false}));
 live.position.copy(a.screen.position);live.position.x-=4.58;live.position.y-=1.95;live.position.z+=.028;live.renderOrder=3;live.visible=false;a.group.add(live);a.liveLabel=live;
}
function arenaScreenMotion(a,state,pulse){
 const u=a.screenMotionUniforms;if(!u)return;
 u.uTime.value=show2Now()/1000;u.uPulse.value=pulse;u.uLive.value=a.mcFeed?.active?1:0;u.uOpening.value=state==="ready"||state==="opening"?1:0;u.uAge.value=(show2Now()-(a.screenChangedAt||0))/1000;
}
function arenaBuildShowFx(){
 const a=V.arena,T=THREE,root=new T.Group();root.name="arena-show-fx";V.scene.add(root);
 // Virtual stage fire: a reusable crossed-plane GPU shader, not real pyrotechnics.
 const pos=[],uv=[];for(const [x,z] of [[.55,0],[0,.55]]){
  pos.push(-x,0,-z,x,0,z,x,1,z,-x,0,-z,x,1,z,-x,1,-z);uv.push(0,0,1,0,1,1,0,0,1,1,0,1);
 }
 const geo=new T.BufferGeometry();geo.setAttribute("position",new T.Float32BufferAttribute(pos,3));geo.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
 const u={time:{value:0},power:{value:0}};
 const mat=new T.ShaderMaterial({uniforms:u,transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,toneMapped:false,
 vertexShader:`varying vec2 vUv;varying float vSeed;uniform float time,power;void main(){vUv=uv;vSeed=instanceMatrix[3].x*.27+instanceMatrix[3].z*.17;vec3 p=position;p.y*=power*(.8+.2*sin(time*9.+vSeed));gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(p,1.);}`,
 fragmentShader:`varying vec2 vUv;varying float vSeed;uniform float time,power;void main(){float y=vUv.y,x=vUv.x-.5;float wave=sin(y*19.-time*13.+vSeed)*.10*y+sin(y*34.-time*18.)*.045*y;float width=.43*pow(max(.001,1.-y),.65);float core=1.-smoothstep(width*.22,width,abs(x-wave));float a=core*smoothstep(0.,.09,y)*(1.-smoothstep(.65,1.,y))*power;vec3 c=mix(vec3(3.4,.21,.018),vec3(3.4,1.65,.34),core*(1.-y*.6));gl_FragColor=vec4(c,a*.82);}`});
 const points=[];for(const side of [-1,1])for(const z of [-7.6,-4.5,-1.4,1.7,4.8])points.push([side*7.4,.07,z]);for(const x of [-4.5,0,4.5])points.push([x,.07,-9.4]);
 const flames=new T.InstancedMesh(geo,mat,points.length),dummy=new T.Object3D();
 points.forEach((p,i)=>{dummy.position.set(...p);dummy.scale.set(1,3.7+(i%3)*.55,1);dummy.rotation.set(0,i*.47,0);dummy.updateMatrix();flames.setMatrixAt(i,dummy.matrix);});
 flames.instanceMatrix.needsUpdate=true;flames.frustumCulled=false;flames.visible=false;root.add(flames);
 const rings=[];for(let i=0;i<2;i++){const m=new T.Mesh(new T.RingGeometry(.94,1,96),new T.MeshBasicMaterial({color:0x8ccaff,transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,toneMapped:false}));m.rotation.x=-Math.PI/2;m.position.set(0,.085,-1.4);m.visible=false;root.add(m);rings.push(m);}
 // Gold confetti across the full arena, evaluated on the GPU.
 const n=MOBILE_GPU?850:1500,data=new Float32Array(n*3);
 for(let i=0;i<n;i++){data[i*3]=((i*73)%997)/997;data[i*3+1]=((i*137+11)%991)/991;data[i*3+2]=((i*233+43)%983)/983;}
 const cg=new T.BufferGeometry();cg.setAttribute("position",new T.BufferAttribute(data,3));
 const cu={age:{value:0},pix:{value:1}};
 const cm=new T.ShaderMaterial({uniforms:cu,transparent:true,depthWrite:false,toneMapped:false,
 vertexShader:`uniform float age,pix;varying float vA,vHue;void main(){vec3 s=position;float t=age-s.z*3.;vec3 p=vec3((s.x-.5)*32.+sin(t*2.+s.y*30.)*.8,13.+s.y*5.-max(0.,t)*(1.5+s.z*.9),(s.z-.5)*34.+cos(t+s.x*20.)*.7);vA=smoothstep(0.,.4,t)*smoothstep(0.,2.,p.y)*(1.-smoothstep(12.,15.,age));vHue=s.x;vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;gl_PointSize=clamp(pix*3.2/max(4.,-mv.z),1.,9.);}`,
 fragmentShader:`varying float vA,vHue;void main(){vec2 q=abs(gl_PointCoord-.5);float a=(1.-smoothstep(.36,.5,q.x))*(1.-smoothstep(.22,.35,q.y));vec3 c=mix(vec3(1.,.55,.08),vec3(1.,.95,.65),vHue);gl_FragColor=vec4(c*1.7,a*vA);}`});
 const confetti=new T.Points(cg,cm);confetti.frustumCulled=false;confetti.visible=false;root.add(confetti);
 a.fx={root,flames,u,rings,confetti,cu,revealAt:-Infinity,finalAt:null,mode:"idle"};
}
function arenaReveal(){const f=V.arena?.fx;if(f){f.revealAt=show2Now();f.mode="reveal";}}
function arenaFinaleStart(){const f=V.arena?.fx;if(f){f.finalAt=show2Now();f.mode="finale";const m=directorCurrentMusic();f.music=m?.track||null;f.audioStart=m?Math.ceil((m.elapsed-m.phase)/m.beat)*m.beat+m.phase:0;}}
function arenaFinaleStop(){const f=V.arena?.fx;if(f){f.finalAt=null;f.music=null;f.revealAt=-Infinity;f.mode="idle";f.flames.visible=f.confetti.visible=false;f.rings.forEach(r=>r.visible=false);}}
function arenaShowFxFrame(a,pulse){
 const f=a.fx;if(!f)return;const now=show2Now(),age=(now-f.revealAt)*TIME_SCALE/1000;
 const final=f.finalAt!==null,fa=final?(now-f.finalAt)*TIME_SCALE/1000:0,beat=60/125;
 const wave=final?Math.max(.25,ArenaPresentation.finaleEnvelope(fa,beat)):Math.max(0,1-age/1.8);
 const tint=final?0xffcc74:BGM.playing?.name==="tension"?0xa398ff:0x8dc9ff;
 const distance=a.wide?V.camera.position.distanceTo(V.homePos):0;
 for(const s of a.sectors){
  const w=wave>0?Math.max(0,Math.cos(s.angle-(final?fa:age)*3.0-s.band*.9)):0;
  const ambient=.5+.5*Math.cos(s.angle-a.clock*1.8-s.band*.7);
  const power=ArenaPresentation.stickPower(a.wide,distance,pulse,wave,w,ambient,final);
  s.stick.material.color.setHex(tint).multiplyScalar(power);
 }
 if(wave>0){a.railMat.color.setHex(tint).multiplyScalar(1+wave*.9);a.lampMat.color.setHex(tint).multiplyScalar(1+wave*1.3);}
 f.u.time.value=final?fa:0;
 const clock=final&&f.music&&f.music===BGM.playing&&SND.ctx?.state==="running"?audioOutputTime(SND.ctx)-f.music.playbackStart-f.audioStart:fa;const p=final?ArenaPresentation.finaleEnvelope(clock,beat):0;
 f.u.power.value=p;f.flames.visible=final&&p>.035;
 f.confetti.visible=final&&fa>1.8&&fa<15;f.cu.age.value=fa;f.cu.pix.value=V.pixelRatio;
 for(let i=0;i<f.rings.length;i++){
  const r=f.rings[i],t=final?(fa-i*beat*2)%(beat*8):age-i*.30;
  const q=t/(final?beat*8:1.65);r.visible=q>=0&&q<1&&wave>0;
  if(r.visible){r.scale.setScalar(4.5+q*20);r.material.color.setHex(tint).multiplyScalar(1.4);r.material.opacity=(1-q)*Math.min(1,q*8)*.62;}
 }
}
