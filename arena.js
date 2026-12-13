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
 if(CROWD_ENABLED)for(let i=0;i<12;i++)for(let band=0;band<2;band++){
  const people=layout.people.filter(p=>p.sector===i&&p.band===band);
  const bodies=people.map(p=>({...p,w:1,h:1,d:1,color:p.seed>.5?0x26334b:0x152138}));
  const sticks=people.map(p=>({...p,x:p.x+.19,y:p.y+.67,w:.048,h:.27,d:.048,color:[0x669bff,0x95caff,0xb5a0ff][Math.floor(p.seed*3)]}));
  const body=batch(bodies,bodyMat,silhouette,crowdRoot),stick=batch(sticks,audienceMat,geo,crowdRoot);
  body.name='arena-spectators-'+i+'-'+band;stick.name='arena-sticks-'+i+'-'+band;
  body.computeBoundingBox();stick.computeBoundingBox();const bounds=body.boundingBox.clone().union(stick.boundingBox);sectors.push({body,stick,bounds,count:people.length});
 }
 const canvas=document.createElement('canvas');canvas.width=1536;canvas.height=448;const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=Math.min(4,V.maxAniso||1);
 const screen=new T.Mesh(new T.PlaneGeometry(16.1,4.6),new T.MeshBasicMaterial({map:tex,toneMapped:false}));screen.position.set(0,6.5,-11.98);group.add(screen);
 V.arena={group,screen,crowdRoot,sectors,frustum:new T.Frustum(),viewProjection:new T.Matrix4(),canvas,tex,railMat,lampMat,audienceMat,last:'',clock:0,wide:false,people:layout.people.length,tiers:layout.tiers};
 addFrameHook(dt=>arenaFrame(dt));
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
 const sig=[state,track,done,total].join(':');if(sig===a.last)return;a.last=sig;
 const c=a.canvas.getContext('2d'),w=a.canvas.width,h=a.canvas.height;
 const g=c.createLinearGradient(0,0,w,h);g.addColorStop(0,'#0d1833');g.addColorStop(.5,'#192e50');g.addColorStop(1,'#070f21');c.fillStyle=g;c.fillRect(0,0,w,h);
 c.strokeStyle='#719bca35';c.lineWidth=2;for(let i=-h;i<w;i+=72){c.beginPath();c.moveTo(i,0);c.lineTo(i+h,h);c.stroke();}
 c.fillStyle='#0a1126';c.fillRect(0,0,w,74);c.fillRect(0,h-73,w,73);
 c.textAlign='left';c.font='700 32px sans-serif';c.fillStyle='#a8c9fb';c.fillText('404  /  LIVE ARENA',50,49);
 c.textAlign='right';c.fillText('●  ON AIR',w-50,49);
 const title=isFinal?'ALL SEATS CONFIRMED':ten?'FINAL REVEAL':state==='opening'?'SHOW START':state==='reveal'?'SEAT SHUFFLE':'404 ARENA';
 c.textAlign='center';c.font='900 94px sans-serif';c.fillStyle='#f0f5ff';c.fillText(title,w/2,220,w-120);
 c.font='600 38px sans-serif';c.fillStyle='#a8c9fb';c.fillText(busy&&!a.tour?done+' / '+total+'  CONFIRMED':'THE SEAT SHUFFLE SHOW',w/2,290);
 c.fillStyle='#334967';c.fillRect(68,400,w-136,12);c.fillStyle=isFinal?'#ffd68b':'#8fc8ff';c.fillRect(68,400,(w-136)*(total?done/total:0),12);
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
 // MC layer is only drawn by the small screen camera. The main camera retains layer 0.
 host.actor.traverse(o=>o.layers.enable(2));V.scene.traverse(o=>{if(o.isLight)o.layers.enable(2);});
 const clip=new T.Plane(new T.Vector3(0,1,0),-.045),materials=new Set();
 host.actor.traverse(o=>{if(o.material)for(const m of Array.isArray(o.material)?o.material:[o.material])materials.add(m);});
 for(const m of materials){m.clippingPlanes=[clip];m.needsUpdate=true;}
 V.renderer.localClippingEnabled=true;
 const rt=new T.WebGLRenderTarget(MOBILE_GPU||QUALITY==='low'?640:960,MOBILE_GPU||QUALITY==='low'?184:276,{depthBuffer:true});
 const camera=new T.PerspectiveCamera(29,rt.width/rt.height,.1,30);camera.layers.set(2);
 a.mcFeed={rt,camera,last:-Infinity,active:false,frames:0};
}
function arenaMcLift(host,p,active=true){
 const a=V.arena;if(!a?.mcLift)return;
 a.mcLift.active=active;
 a.mcLift.platform.position.y=.049-1.9*(1-p);
 a.mcLift.ring.material.color.setHex(active?0x9bd8ff:0x406a99).multiplyScalar(active?1.35:1);
}
function arenaMcScreen(host,active){
 const a=V.arena,f=a?.mcFeed;if(!f)return;
 if(!active){if(f.active){f.active=false;a.screen.material.map=a.tex;a.screen.material.needsUpdate=true;}return;}
 if(!f.active){f.active=true;f.last=-Infinity;a.screen.material.map=f.rt.texture;a.screen.material.needsUpdate=true;}
 const now=performance.now();if(now-f.last<1000/(MOBILE_GPU||QUALITY==='low'?12:15))return;f.last=now;
 const camera=f.camera,p=host.actor.position;
 camera.position.set(p.x+.10,1.15,p.z+3.8);camera.lookAt(p.x,Math.max(.85,p.y+1.08),p.z);
 const renderer=V.renderer,prior=renderer.getRenderTarget(),bg=V.scene.background;
 try{V.scene.background=a.mcFeed.background||(a.mcFeed.background=new THREE.Color(0x101b31));renderer.setRenderTarget(f.rt);renderer.clear();renderer.render(V.scene,camera);f.frames++;}
 finally{renderer.setRenderTarget(prior);V.scene.background=bg;}
}