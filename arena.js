"use strict";
// Optional arena test venue. Student desk coordinates, picking and show timing are untouched.
const ARENA_MODE=new URLSearchParams(location.search).get("venue")==="arena";
function arenaCrowdPositions(low){
 const p=[],add=(x,z,y,angle)=>p.push({x,z,y,angle,seed:((p.length*73+19)%101)/101});
 const tiers=low?3:5,step=low?1.18:.83;
 for(const side of [-1,1])for(let r=0;r<tiers;r++){
  const x=side*(7.0+r*.85),y=.28+r*.43;
  for(let z=-7.3;z<=5.8;z+=step)if(Math.abs(z+1.0)>.65)add(x,z,y,-side*Math.PI/2);
 }
 for(let r=0;r<tiers;r++)for(let x=-9.7;x<=9.7;x+=step){
  if(Math.abs(x)<4.8&&r<3)continue;
  add(x,-9.35-r*.84,.35+r*.43,0);
 }
 for(let r=0;r<2;r++)for(let x=-5.7;x<=5.7;x+=step)add(x,5.7+r*.78,.22+r*.32,Math.PI);
 return p;
}
function buildArena(){
 if(!ARENA_MODE)return;
 const T=THREE,group=new T.Group();group.name='arena-architecture';V.scene.add(group);V.scene.background.setHex(0x040712);
 if(V.roomBackdrop)V.roomBackdrop.visible=false;
 const boxes=[],rails=[],lamps=[],seats=[];
 const box=(arr,x,y,z,w,h,d,rot=0,color)=>arr.push({x,y,z,w,h,d,rot,color});
 const low=QUALITY==='low',tiers=low?3:5;
 // Tiered terraces with continuous fascia and breaks for the stair aisles.
 for(const side of [-1,1]){
  for(let i=0;i<tiers;i++){
   const x=side*(7+i*.85),y=.28+i*.43;
   for(const [z,len] of [[-4.35,5.9],[2.65,5.8]]){
    box(boxes,x,y/2,z,.82,y,len,0,0x233044);
    box(rails,x-side*.39,y+.035,z,.055,.055,len,0,0x517eb2);
    for(let zz=z-len/2+.35;zz<z+len/2;zz+=.83)box(seats,x,y+.13,zz,.48,.26,.58,0,0x283b53);
   }
   box(boxes,x,y/2,-.95,.82,y,1.0,0,0x3b4555);
  }
  box(boxes,side*11.45,3.5,-1, .30,7,17,0,0x101a2a);
  for(let z=-8;z<7;z+=3.4){
   box(boxes,side*11.22,3.4,z,.36,6.8,.28,0,0x354359);
   box(rails,side*11.02,4.8,z,.045,3.2,.06,0,0x4d8bd9);
  }
  for(const z of [-7.7,5.0])box(rails,side*6.45,.055,z,.07,.075,1.5,0,0x7ebaff);
 }
 for(let i=0;i<tiers;i++){
  const y=.35+i*.43,z=-9.35-i*.84;
  box(boxes,0,y/2,z,20.8,y,.82,0,0x233044);
  box(rails,0,y+.04,z+.39,20.8,.055,.055,0,0x517eb2);
  for(let x=-9.7;x<=9.7;x+=.83)if(Math.abs(x)>4.8||i>=3)box(seats,x,y+.13,z,.58,.25,.48,0,0x283b53);
 }
 for(let i=0;i<2;i++){
  const y=.22+i*.32,z=5.7+i*.78;
  box(boxes,0,y/2,z,12.5,y,.75,0,0x233044);
  box(rails,0,y+.035,z-.35,12.5,.04,.05,0,0x517eb2);
 }
 box(boxes,0,3.8,-14.1,23,7.6,.35,0,0x121b2a);
 // Raised stage perimeter, existing floor stays reflective and desk shadows remain intact.
 for(const s of [-1,1]){
  box(boxes,s*6.25,.04,-1.3,.24,.08,12.6,0,0x26374c);
  box(rails,s*6.25,.092,-1.3,.055,.03,12.6,0,0x62b5ff);
  box(boxes,0,.04,-1.3+s*6.3,12.7,.08,.24,0,0x26374c);
  box(rails,0,.092,-1.3+s*6.3,12.7,.03,.055,0,0x62b5ff);
 }
 // Main LED wall, deliberately behind the DJ/MC and below the roof line.
 box(boxes,0,3.65,-8.85,9.45,3.02,.36,0,0x344357);
 box(boxes,0,3.65,-8.61,9.18,2.79,.12,0,0x080e1b);
 for(const s of [-1,1]){
  box(boxes,s*5.05,2.8,-8.8,.32,5.6,.48,0,0x25334b);
  box(rails,s*4.69,3.65,-8.51,.045,2.8,.06,0,0x75baff);
  box(rails,0,3.65+s*1.4,-8.51,9.42,.045,.06,0,0x75baff);
 }
 // Upper arena lighting structure: perimeter beams, thin truss lattice, LED ribbons.
 for(const s of [-1,1]){
  box(boxes,s*10.8,6.1,-3.3,.25,.25,17,0,0x26364c);
  box(rails,s*10.65,5.95,-3.3,.07,.065,17,0,0x619cf2);
  if(s<0)box(boxes,0,6.1,-3.3+s*8.5,21.8,.25,.25,0,0x26364c);
  if(s<0)box(rails,0,5.95,-3.3+s*8.5,21.6,.07,.06,0,0x619cf2);
 }
 for(let i=0;i<12;i++){
  const x=(i-5.5)*1.75;box(lamps,x,5.73,-11.75,.27,.22,.24,0,0x9acfff);
 }
 const geo=new T.BoxGeometry(1,1,1),dummy=new T.Object3D(),col=new T.Color();
 const batch=(items,mat)=>{const m=new T.InstancedMesh(geo,mat,items.length);m.name='arena-batch';for(let i=0;i<items.length;i++){const p=items[i];dummy.position.set(p.x,p.y,p.z);dummy.rotation.set(0,p.rot,0);dummy.scale.set(p.w,p.h,p.d);dummy.updateMatrix();m.setMatrixAt(i,dummy.matrix);m.setColorAt(i,col.setHex(p.color));}m.instanceMatrix.needsUpdate=true;m.instanceColor.needsUpdate=true;group.add(m);return m;};
 batch(boxes,new T.MeshStandardMaterial({color:0xffffff,roughness:.62,metalness:.24}));
 batch(seats,new T.MeshStandardMaterial({color:0xffffff,roughness:.82,metalness:.05}));
 const railMat=new T.MeshBasicMaterial({color:0xffffff,toneMapped:false});batch(rails,railMat);
 const lampMat=new T.MeshBasicMaterial({color:0xffffff,toneMapped:false});batch(lamps,lampMat);
 const canvas=document.createElement('canvas');canvas.width=1536;canvas.height=448;const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=Math.min(4,V.maxAniso||1);
 const screen=new T.Mesh(new T.PlaneGeometry(9.05,2.68),new T.MeshBasicMaterial({map:tex,toneMapped:false}));screen.position.set(0,3.65,-8.48);group.add(screen);
 V.arena={group,canvas,tex,railMat,lampMat,last:'',clock:0};
 arenaFrame(0);
 addFrameHook(dt=>arenaFrame(dt));
}
function arenaFrame(dt){
 const a=V.arena;if(!a)return;
 a.clock+=dt;
 const state=busy?show2State.phase:'ready',track=BGM.playing?.name;
 const isFinal=state==='complete'||track==='finale',ten=busy&&track==='tension';
 const color=isFinal?0xffc66e:ten?0xa398ff:0x83baff;
 const pulse=Math.min(1,groove?.pulse||0);
 a.railMat.color.setHex(color).multiplyScalar(.7+.65*pulse);a.lampMat.color.setHex(color).multiplyScalar(.8+.8*pulse);
 const total=busy?show2State.total:realSeatPositions.length,done=busy?Math.min(total,Math.max(show2State.done,0,total-hidden.size)):0;
 const sig=[state,track,done,total].join(':');if(sig===a.last)return;a.last=sig;
 const c=a.canvas.getContext('2d'),w=a.canvas.width,h=a.canvas.height;
 const g=c.createLinearGradient(0,0,w,h);g.addColorStop(0,'#0d1833');g.addColorStop(.5,'#192e50');g.addColorStop(1,'#070f21');c.fillStyle=g;c.fillRect(0,0,w,h);
 c.strokeStyle='#719bca35';c.lineWidth=2;for(let i=-h;i<w;i+=72){c.beginPath();c.moveTo(i,0);c.lineTo(i+h,h);c.stroke();}
 c.fillStyle='#0a1126';c.fillRect(0,0,w,74);c.fillRect(0,h-73,w,73);
 c.textAlign='left';c.font='700 32px sans-serif';c.fillStyle='#a8c9fb';c.fillText('404  /  LIVE ARENA',50,49);
 c.textAlign='right';c.fillText('●  ON AIR',w-50,49);
 const title=isFinal?'ALL SEATS CONFIRMED':ten?'FINAL REVEAL':state==='opening'?'SHOW START':state==='reveal'?'SEAT SHUFFLE':'404 ARENA';
 c.textAlign='center';c.font='900 94px sans-serif';c.fillStyle='#f0f5ff';c.fillText(title,w/2,220,w-120);
 c.font='600 38px sans-serif';c.fillStyle='#a8c9fb';c.fillText(busy?done+' / '+total+'  CONFIRMED':'THE SEAT SHUFFLE SHOW',w/2,290);
 c.fillStyle='#334967';c.fillRect(68,400,w-136,12);c.fillStyle=isFinal?'#ffd68b':'#8fc8ff';c.fillRect(68,400,(w-136)*(total?done/total:0),12);
 a.tex.needsUpdate=true;
}