"use strict";
// Keep existing choreography: adjust decisive motion durations, never insert long empty intervals.
const DirectorTiming=(()=>{
 // Prefer a selected musical highlight if near the natural end; otherwise use the closest beat.
 // Never wait for the next distant highlight. Short motions use eighth-note subdivisions.
 function target(ms,elapsed,loop,beat,phase,anchors=[],scale=1){
  if(![ms,elapsed,loop,beat,phase,scale].every(Number.isFinite)||ms<=0||elapsed<0||loop<=0||beat<=0||scale<=0)return null;
  const natural=ms/1000/scale,ideal=elapsed+natural,step=natural<.70?beat/2:beat;
  const min=elapsed+Math.max(.08,natural*.62),max=ideal+step*.55;
  let best=null,dist=Infinity,preferred=false;
  for(let cycle=Math.max(0,Math.floor(ideal/loop)-1);cycle<=Math.floor(ideal/loop)+1;cycle++){
   const start=cycle*loop,idx=Math.round((ideal-start-phase)/step);
   for(const [t,anchor] of [...anchors.map(x=>[x,true]),...[-2,-1,0,1,2].map(x=>[phase+(idx+x)*step,false])]){
    const hit=start+t,d=Math.abs(hit-ideal);
    if(t<0||t>=loop||hit<min||hit>max||anchor&&d>Math.min(.18,step*.5))continue;
    if((anchor&&!preferred)||(anchor===preferred&&d<dist)){best=hit;dist=d;preferred=anchor;}
   }
  }
  return best;
 }
 // Major reveal beats use the user's preferred metrical class, not arbitrary nearby notes.
 function accentTarget(ms,elapsed,loop,map,major=false,anchors=[]){
  if(!map||!Number.isFinite(elapsed)||elapsed<0||!Number.isFinite(loop)||loop<=0)return null;
  const natural=ms/1000,beat=60/map.bpm,ideal=elapsed+natural;
  const min=elapsed+(major?Math.max(.95,natural-.95):Math.max(.08,natural*.62));
  const max=major?elapsed+Math.max(3.20,natural+1.22):ideal+beat*.55;
  let best=null,score=Infinity;
  for(let cycle=Math.max(0,Math.floor(min/loop));cycle<=Math.floor(max/loop);cycle++){
   const base=cycle*loop;
   for(const [t,strength,index,strong] of map.hits){
    const hit=base+t;if(t>=loop||hit<min||hit>max||major&&!strong||!major&&natural>=.7&&index%2!==0)continue;
    const preferred=anchors.some(x=>Math.abs(x-t)<.065);
    const cost=Math.abs(hit-ideal)-(preferred?.12:0)-Math.min(strength,2)*(major?.07:.06);
    if(cost<score){best=hit;score=cost;}
   }
  }
  return best;
 }
 function duration(ms,elapsed,loop,beat,phase,anchors=[],scale=1){const hit=target(ms,elapsed,loop,beat,phase,anchors,scale);return hit===null?ms:(hit-elapsed)*1000*scale;} function rounds(order,front){
  if(order.includes(front))return null;const out=[],cut=Math.max(0,order.length-3);
  for(let i=0;i<cut;i+=2)out.push(order.slice(i,Math.min(cut,i+2)));
  for(let i=cut;i<order.length;i+=2)out.push(order.slice(i,Math.min(order.length,i+2)));
  return out;
 }
 return {target,accentTarget,duration,rounds};
})();
if(typeof module!=='undefined')module.exports=DirectorTiming;
let directorBeatEnabled=false;
function directorCurrentMusic(){
 const track=BGM.playing,ctx=SND.ctx;if(!track||!ctx||ctx.state!=='running'||!track.src?.buffer)return null;
 const elapsed=audioOutputTime(ctx)-track.playbackStart,grid=BGM_GRID[track.name];if(!grid||elapsed<0)return null;
 const plan=({main:DirectorMainPlan,tension:DirectorTensionPlan,finale:DirectorFinalePlan})[track.name];
 return {track,ctx,elapsed,loop:track.src.buffer.duration,beat:grid.beat,phase:plan?.phase??grid.first,anchors:plan?.time||[],accentMap:DirectorAccentMap[track.name]};
}
function directorBeatDuration(ms){if(!directorBeatEnabled)return ms;const m=directorCurrentMusic();if(!m)return ms;const hit=DirectorTiming.accentTarget(ms/TIME_SCALE,m.elapsed,m.loop,m.accentMap,false,m.anchors);return hit===null?DirectorTiming.duration(ms,m.elapsed,m.loop,m.beat,m.phase,m.anchors,TIME_SCALE):(hit-m.elapsed)*1000*TIME_SCALE;}
function directorBeatTween(ms,fn,e=ease.inOut){
 const m=directorBeatEnabled&&TIME_SCALE===1?directorCurrentMusic():null;
 if(!m)return tween(ms,fn,e);
 const target=DirectorTiming.accentTarget(ms,m.elapsed,m.loop,m.accentMap,false,m.anchors)??DirectorTiming.target(ms,m.elapsed,m.loop,m.beat,m.phase,m.anchors);
 if(target===null)return tween(ms,fn,e);
 return directorAudioMotion(m,target,fn,e);
}
// The visual frame clock follows actual audio output, not a separately running wall-clock timer.
function directorAudioMotion(m,target,fn,e=ease.linear){
 return new Promise((resolve,reject)=>{
  const start=m.elapsed,wall=show2Now(),duration=Math.max(.001,target-start);
  let last=0;
  const step=()=>{
   try{
    if(show2State.paused)return;
    const same=BGM.playing===m.track;
    const elapsed=same&&m.ctx.state==='running'?audioOutputTime(m.ctx)-m.track.playbackStart:start+(show2Now()-wall)/1000;
    const p=Math.max(last,Math.min(1,Math.max(0,(elapsed-start)/duration)));last=p;fn(e(p));
    if(p>=1){activeTweens.delete(step);resolve();}
   }catch(err){activeTweens.delete(step);reject(err);}
  };
  try{fn(e(0));activeTweens.add(step);}catch(err){reject(err);}
 });
}
const DIRECTOR_INTRO_STYLES=['hologram','ribbon','rise','orbit','prism','comet','iris','split'];
async function directorChoreographedIntro(style,list,cards,k,holdMs){
 const m=directorCurrentMusic();
 if(!m||TIME_SCALE!==1){await INTRO2[({hologram:'show2Hologram',ribbon:'show2Ribbon',rise:'crystalRise',orbit:'gyroscope',prism:'particles',comet:'meteor',iris:'depthGates',split:'shell'})[style]](list,cards,k);show2SetPhase("reveal","NOW REVEALING",list.map(x=>x.s.name));await sleep(holdMs);return;}
 // Reuse V7's actual card animation and graphics, only retime its local reveal to this round.
 const natural=style==='comet'||style==='ribbon'?1600:1900;
 const target=DirectorTiming.accentTarget(natural,m.elapsed,m.loop,m.accentMap,true,m.anchors)??DirectorTiming.target(natural,m.elapsed,m.loop,m.beat,m.phase,m.anchors)??m.elapsed+natural/1000;
 const reveal=target-m.elapsed,hold=Math.max(.5,holdMs/1000),r={style,entrance:0,reveal,land:reveal+hold*3+2,introOnly:true,accentLock:true},plan={bpm:60/m.beat};
 const fx=DirectorEffects.create(),theme=DirectorEffects.styles[style],keys=list.map(x=>x.key);
 const fixed=V.fixedView,rig=V.camRig;
 const handles=[];let hit=false;
 try{
  V.fixedView=true;V.camRig=null;V.shakeAmt=0;
  directorPreviewSfx(theme.sound,.32);
  const at=m.track.playbackStart+target;
  for(const h of [directorPreviewSfx(theme.hit,.44,at),directorPreviewImpact(at,style)])if(h)handles.push(h);
  await directorAudioMotion(m,target+hold,p=>{
   const t=p*(reveal+hold);
   DirectorEffects.drawRound(fx,r,t,cards,keys,plan);
   if(!hit&&t>=reveal){
    hit=true;show2SetPhase('reveal','NOW REVEALING',list.map(x=>x.s.name));
    boostGroove(850,.32);protectGrooveNames(1600);
    for(const g of cards)burst(g.position,[hdr(theme.color,2.5),hdr(theme.accent,2)],QUALITY==='low'||V.reducedEffects?70:125,3.2,{life:1.05,size:.09,grav:.25,flat:true,up:.2});
   }
   // The original hold continues while the impact's light fades, never an empty wait.
   if(t>=reveal){const fade=Math.max(0,Math.min(1,(reveal+hold-t)/Math.min(.25,hold)));fx.kinetic.material.uniforms.uFade.value*=fade;}
  });
 }finally{
  if(!hit)for(const h of handles)h.stop(.05);
  DirectorEffects.dispose(fx);
  cards.forEach((g,i)=>{DirectorEffects.releaseCard(g);g.children[2].visible=true;g.children[3].visible=true;g.visible=true;g.position.set(pairLayout(cards.length).xs[i],0,0);g.rotation.set(0,0,0);g.scale.setScalar(k);setGroupOpacity(g,1);});
  V.fixedView=fixed;V.camRig=rig;V.shakeAmt=0;
 }
}
function directorBeatPhase(){const m=directorCurrentMusic();if(!m)return 0;return (((m.elapsed%m.loop-m.phase)/m.beat)%1+1)%1;}
async function directorWaitBeat(){if(!directorBeatEnabled)return;const m=directorCurrentMusic();if(!m)return;const t=m.elapsed%m.loop;let next=m.phase+Math.ceil((t+.025-m.phase)/m.beat)*m.beat;if(next>=m.loop)next=m.loop+m.phase;await sleep(Math.max(0,next-t)*1000*TIME_SCALE);}