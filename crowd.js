"use strict";
// Anonymous arena crowd. Four instanced meshes; no per-person lights or shadows.
const CROWD_ENABLED = new URLSearchParams(location.search).get("crowd") !== "0";
const CROWD_PALETTES = {
  ready: [0x416dff, 0x8a65ff, 0x48cfff],
  opening: [0x52aaff, 0x675bff, 0xb482ff],
  reveal: [0x548eff, 0xb780ff, 0x64d9ff],
  tension: [0x8067ff, 0x5377cb, 0xa88bff],
  complete: [0xffc66c, 0xffe3a3, 0x91baff],
};
function crowdPositions(cols, rows, sx, sz, podiumZ, low) {
  const result = [], edge = (cols - 1) * sx / 2, rear = (rows - 1) * sz / 2;
  const add = (x,z,y,angle,i) => result.push({x,z,y,angle,seed:((i*73+19)%101)/101});
  // Leave the stage entrance and all student desks clear; low seated silhouettes.
  for(const side of [-1,1]) for(let tier=0;tier<(low?1:2);tier++) {
    for(let i=0;i<14;i++) add(side*(edge+1.38+tier*.69), podiumZ+.22+i*.76+tier*.33, tier*.24, -side*Math.PI/2, result.length);
  }
  for(let tier=0;tier<(low?1:2);tier++) for(let i=0;i<15;i++) {
    add((i-7)*.77+(tier?.35:0),rear+1.27+tier*.74,tier*.22,Math.PI,result.length);
  }
  // Small wings alongside the DJ stage, not behind the wall or in the MC path.
  for(const side of [-1,1]) for(let i=0;i<4;i++) add(side*(3.95+i*.76),podiumZ-.62,.13,0,result.length);
  return result;
}
function crowdMood(phase,track) {
  return phase==='complete'||phase==='finale'?'complete':track==='tension'?'tension':phase==='opening'?'opening':phase==='reveal'?'reveal':'ready';
}
function buildCrowd() {
  if(!CROWD_ENABLED)return;
  const low=QUALITY==='low', people=crowdPositions(cols,rows,SX,SZ,PODIUM_Z,low);
  const T=THREE, group=new T.Group(); group.name='anonymous-crowd'; V.scene.add(group);if(ARENA_MODE)group.visible=false;
  const bodyMat=new T.MeshBasicMaterial({color:0xffffff}), stickMat=new T.MeshBasicMaterial({color:0xffffff,toneMapped:false});
  const make=(geometry,material,dynamic=false)=>{const m=new T.InstancedMesh(geometry,material,people.length);if(dynamic)m.instanceMatrix.setUsage(T.DynamicDrawUsage);m.frustumCulled=false;group.add(m);return m;};
  const body=make(new T.CapsuleGeometry(.24,.29,2,6),bodyMat), head=make(new T.SphereGeometry(.19,8,5),bodyMat), arm=make(new T.CylinderGeometry(.065,.075,1,6),bodyMat,true), stick=make(new T.CapsuleGeometry(.043,.25,2,5),stickMat,true);
  const dummy=new T.Object3D(), c=new T.Color();
  for(let i=0;i<people.length;i++) {
    const p=people[i], scale=.85+p.seed*.23; p.scale=scale;
    dummy.rotation.set(0,p.angle,0);dummy.scale.set(scale,scale,scale*.76);dummy.position.set(p.x,p.y+.36*scale,p.z);dummy.updateMatrix();body.setMatrixAt(i,dummy.matrix);
    dummy.scale.setScalar(scale);dummy.position.set(p.x,p.y+.80*scale,p.z);dummy.updateMatrix();head.setMatrixAt(i,dummy.matrix);
    c.setHex([0x121a31,0x18213b,0x20213a,0x111929][i%4]);body.setColorAt(i,c);head.setColorAt(i,c);arm.setColorAt(i,c);
  }
  for(const m of [body,head,arm])m.instanceColor.needsUpdate=true;
  body.instanceMatrix.needsUpdate=head.instanceMatrix.needsUpdate=true;
  V.crowd={group,people,body,head,arm,stick,dummy,up:new T.Vector3(0,1,0),a:new T.Vector3(),b:new T.Vector3(),dir:new T.Vector3(),color:new T.Color(),next:new T.Color(),palette:CROWD_PALETTES.ready.map(x=>new T.Color(x)),mood:'ready',elapsed:0,accent:0,reacted:new Set(),sound:null};
  crowdFrame(.1,0);
}
function crowdFrame(dt,t) {
  const q=V.crowd;if(!q||!q.group.visible)return;
  q.elapsed+=dt;if(q.elapsed<1/(QUALITY==='low'||V.reducedEffects?20:30))return;
  const elapsed=q.elapsed;q.elapsed=0;
  const phase=busy?(q.reacted.has('finale')?'finale':show2State.phase):'ready', track=groove.track?.name;
  const mood=crowdMood(phase,track), colors=CROWD_PALETTES[mood];
  q.mood=mood;q.accent=Math.max(0,q.accent-elapsed*.62);
  for(let j=0;j<3;j++)q.palette[j].lerp(q.next.setHex(colors[j]),1-Math.exp(-elapsed*1.8));
  const lead=grooveLayers[0].weight>=grooveLayers[1].weight?grooveLayers[0]:grooveLayers[1];
  const musical=Math.min(1,groove.presence||0), beat=musical>.05?lead.phase*Math.PI:t*2.1;
  const level=.92+.27*musical*(groove.pulse||0)+.42*q.accent;
  for(let i=0;i<q.people.length;i++) {
    const p=q.people[i], sc=p.scale, side=i%2?1:-1;
    const localX=Math.cos(p.angle)*side, localZ=-Math.sin(p.angle)*side;
    const forwardX=Math.sin(p.angle),forwardZ=Math.cos(p.angle);
    const wave=Math.sin(beat+p.seed*2.6+p.z*.29), sway=.19*wave;
    q.a.set(p.x+localX*.17*sc,p.y+.50*sc,p.z+localZ*.17*sc);
    q.b.set(p.x+(localX*(.35+sway)+forwardX*.13)*sc,p.y+(.94+.08*wave+.10*q.accent)*sc,p.z+(localZ*(.35+sway)+forwardZ*.13)*sc);
    q.dir.subVectors(q.b,q.a);const len=q.dir.length();q.dir.normalize();
    q.dummy.quaternion.setFromUnitVectors(q.up,q.dir);q.dummy.position.copy(q.a).lerp(q.b,.5);q.dummy.scale.set(sc,len,sc);q.dummy.updateMatrix();q.arm.setMatrixAt(i,q.dummy.matrix);
    // Lightstick follows the hand; gradients travel along the seating perimeter.
    q.dir.set(localX*(.24*wave),1,localZ*(.24*wave)).normalize();
    q.dummy.quaternion.setFromUnitVectors(q.up,q.dir);q.dummy.position.copy(q.b).addScaledVector(q.dir,.14*sc);q.dummy.scale.setScalar(sc);q.dummy.updateMatrix();q.stick.setMatrixAt(i,q.dummy.matrix);
    const f=((t*.13+(p.x+p.z)*.043+p.seed*.12)%3+3)%3, k=Math.floor(f);
    q.color.copy(q.palette[k]).lerp(q.palette[(k+1)%3],f-k).multiplyScalar(level*(mood==='tension'?1.0:2.25));q.stick.setColorAt(i,q.color);
  }
  q.arm.instanceMatrix.needsUpdate=q.stick.instanceMatrix.needsUpdate=q.stick.instanceColor.needsUpdate=true;
}
// One seamless crowd bed, using the audio clock for all transitions.
const CROWD_VOLUME={entrance:1.05,normal:.48,round:.94,finale:1.08};
function crowdGain(value,fade=.25,returnTo=null){
  const q=V.crowd, sound=q?.sound, ctx=SND.ctx;
  if(!sound||!ctx)return;
  const g=sound.gain, now=ctx.currentTime, target=value*SFX_VOLUME;
  if(typeof g.cancelAndHoldAtTime==='function')g.cancelAndHoldAtTime(now);
  else{const current=g.value;g.cancelScheduledValues(now);g.setValueAtTime(current,now);}
  g.linearRampToValueAtTime(target,now+fade);
  if(returnTo!==null){g.setValueAtTime(target,now+fade+.40);g.linearRampToValueAtTime(returnTo*SFX_VOLUME,now+fade+1.55);}
}
function crowdReset(){const q=V.crowd;if(!q)return;q.reacted.clear();q.accent=0;q.audioMode='idle';q.sound?.stop(.22);q.sound=null;}
function crowdAudioMode(mode){
  const q=V.crowd;if(!q||!busy||replayScope)return;
  if(!['entrance','normal','silent','finale'].includes(mode))return;
  if(q.audioMode===mode&&q.sound)return;
  q.audioMode=mode;
  if(!q.sound&&mode!=='silent')q.sound=sfx('crowd_loop',{vol:0,loop:true});
  if(mode==='silent'){q.accent=0;crowdGain(0,.12);return;}
  if(mode==='entrance'||mode==='finale')q.accent=1;
  crowdGain(CROWD_VOLUME[mode],mode==='entrance'?.28:.35);
}
function crowdReact(event,round){
  const q=V.crowd;if(!q||!busy||replayScope||event!=='round'||!Number.isInteger(round)||round<0||q.audioMode==='silent')return;
  const key=`round:${round}`;if(q.reacted.has(key))return;
  q.reacted.add(key);q.accent=.65;
  if(!q.sound)crowdAudioMode('normal');
  crowdGain(CROWD_VOLUME.round,.12,CROWD_VOLUME.normal);
}
