"use strict";
// Optional arena test venue. Student desk coordinates, picking and show timing are untouched.
const ARENA_MODE=new URLSearchParams(location.search).get("venue")==="arena";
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
    people.push({x:Math.cos(aa)*rx,y:y+.16,z:Math.sin(aa)*rz-1.4,seed:(r*97+j*13+q*37)%101/101});
   }
  }
 }
 return {blocks,lights,people,tiers,steps};
}
function buildArena(){
 if(!ARENA_MODE)return;
 const T=THREE,group=new T.Group();group.name='arena-architecture';V.scene.add(group);group.visible=false;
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
  const a=j*Math.PI*2/48,x=Math.cos(a)*10.0,z=Math.sin(a)*12.4-1.4,y=12.5;
  const rot=Math.atan2(-12.4*Math.cos(a),-10*Math.sin(a));
  box(boxes,x,y,z,1.55,.22,.28,rot,0x38475a);
  box(rails,x,y-.15,z,1.48,.06,.07,rot,0x7baeff);
  if(j%3===0)box(lamps,x,y-.31,z,.35,.25,.33,rot,0x9acfff);
 }
 const dummy=new T.Object3D(),col=new T.Color(),geo=new T.BoxGeometry(1,1,1);
 const batch=(items,mat,geometry=geo)=>{const m=new T.InstancedMesh(geometry,mat,items.length);m.name='arena-batch';for(let i=0;i<items.length;i++){const p=items[i];dummy.position.set(p.x,p.y,p.z);dummy.rotation.set(0,p.rot||0,0);dummy.scale.set(p.w,p.h,p.d);dummy.updateMatrix();m.setMatrixAt(i,dummy.matrix);m.setColorAt(i,col.setHex(p.color));}m.instanceMatrix.needsUpdate=true;m.instanceColor.needsUpdate=true;m.computeBoundingSphere();group.add(m);return m;};
 batch(boxes,new T.MeshStandardMaterial({color:0xffffff,roughness:.7,metalness:.15}));
 const railMat=new T.MeshBasicMaterial({color:0xffffff,toneMapped:false});batch(rails,railMat);
 const lampMat=new T.MeshBasicMaterial({color:0xffffff,toneMapped:false});batch(lamps,lampMat);
 const audience=layout.people.map(p=>({...p,y:p.y+.20,w:.35,h:.49,d:.30,color:p.seed>.5?0x162239:0x26344c}));
 batch(audience,new T.MeshBasicMaterial({color:0xffffff}),new T.CapsuleGeometry(.5,.5,1,5));
 const heads=layout.people.map(p=>({...p,y:p.y+.58,w:.25,h:.26,d:.25,color:p.seed>.5?0x26334b:0x152138}));
 batch(heads,new T.MeshBasicMaterial({color:0xffffff}),new T.SphereGeometry(.5,5,3));
 // One tiny light per distant spectator; animation is a material tint, no per-frame matrix uploads.
 const sticks=layout.people.map(p=>({...p,x:p.x+.19,y:p.y+.67,w:.048,h:.27,d:.048,color:[0x669bff,0x95caff,0xb5a0ff][Math.floor(p.seed*3)]}));
 const audienceMat=new T.MeshBasicMaterial({color:0xffffff,toneMapped:false});batch(sticks,audienceMat);
 const canvas=document.createElement('canvas');canvas.width=1536;canvas.height=448;const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=Math.min(4,V.maxAniso||1);
 const screen=new T.Mesh(new T.PlaneGeometry(16.1,4.6),new T.MeshBasicMaterial({map:tex,toneMapped:false}));screen.position.set(0,6.5,-11.98);group.add(screen);
 V.arena={group,canvas,tex,railMat,lampMat,audienceMat,last:'',clock:0,wide:false,people:layout.people.length,tiers:layout.tiers};
 addFrameHook(dt=>arenaFrame(dt));
}
function arenaSetWide(wide){
 const a=V.arena;if(!a)return;a.wide=!!wide;a.group.visible=!!wide;
 V.roomBackdrop.visible=!wide;
 if(V.crowd)V.crowd.group.visible=!wide;
 if(wide){a.last='';arenaFrame(0);}
}
function arenaPose(kind){
 const aspect=V.camera.aspect,fit=Math.max(1,1.35/aspect);
 const shots={wide:[0,27,36,0,3,-2],side:[-20,19,16,0,3,-3],reverse:[18,23,-19,0,2,1],crowd:[-19,10,4,12,5,-6],upper:[0,36,19,0,1,-2]};
 const p=shots[kind]||shots.wide;return camPoseLook(v3(p[0]*fit,p[1]*fit,p[2]*fit),v3(p[3],p[4],p[5]));
}
// Deliberate static broadcast cuts only; no camera drift and no added wait.
async function arenaDuring(fn,shots=['wide'],force=false){
 if(!V.arena||(!force&&!show2Config.camera)||replayScope)return fn();
 const old=V.camRig,oldFixed=V.fixedView,oldBillboard=V.billboard,start=show2Now();let last=-1,pose;
 arenaSetWide(true);V.fixedView=true;V.shakeAmt=0;V.billboard=true;
 V.camRig=()=>{const i=Math.min(shots.length-1,Math.max(0,Math.floor((show2Now()-start)/(2400*TIME_SCALE))));if(i!==last){last=i;pose=arenaPose(shots[i]);}V.camera.position.copy(pose.pos);V.camera.quaternion.copy(pose.quat);};
 try{return await fn();}finally{arenaSetWide(false);V.camRig=old;V.fixedView=oldFixed;V.billboard=oldBillboard;V.camera.position.copy(V.homePos).add(V.camOffset);V.camera.quaternion.copy(V.homeQuat);for(const key of realSeatPositions)V.seat[key].pivot.quaternion.copy(V.homeQuat);}
}
function arenaFrame(dt){
 const a=V.arena;if(!a)return;
 if(!a.wide)return;a.clock+=dt;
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
 try{await arenaDuring(()=>sleep(9600),["wide","side","crowd","upper"],true);}
 finally{V.arena.tour=false;setBusy(false);}
}
addEventListener("DOMContentLoaded",()=>{const b=document.getElementById("arenaTourBtn");if(b)b.hidden=!ARENA_MODE;});