"use strict";
// Keep existing choreography: adjust decisive motion durations, never insert long empty intervals.
const DirectorTiming=(()=>{
 function duration(ms,elapsed,loop,beat,phase,anchors=[],scale=1){
  if(![ms,elapsed,loop,beat,phase,scale].every(Number.isFinite)||ms<=0||elapsed<0||loop<=0||beat<=0||scale<=0)return ms;
  const ideal=elapsed+ms/1000/scale,limit=Math.min(.19,ms/1000/scale*.18);
  let best=ideal,dist=Infinity,preferred=false;
  for(let cycle=Math.max(0,Math.floor(ideal/loop)-1);cycle<=Math.floor(ideal/loop)+1;cycle++){
   const start=cycle*loop,local=ideal-start,idx=Math.round((local-phase)/beat);
   for(const [t,isAnchor] of [...anchors.map(x=>[x,true]),...[-1,0,1].map(x=>[phase+(idx+x)*beat,false])]){
    if(t<0||t>=loop)continue;const hit=start+t,d=Math.abs(hit-ideal);
    if(d>limit||hit<=elapsed)continue;
    if((isAnchor&&!preferred)||(isAnchor===preferred&&d<dist)){best=hit;dist=d;preferred=isAnchor;}
   }
  }
  return (best-elapsed)*1000*scale;
 }
 function rounds(order,front){
  if(order.includes(front))return null;const out=[],cut=Math.max(0,order.length-3);
  for(let i=0;i<cut;i+=2)out.push(order.slice(i,Math.min(cut,i+2)));
  for(let i=cut;i<order.length;i+=2)out.push(order.slice(i,Math.min(order.length,i+2)));
  return out;
 }
 return {duration,rounds};
})();
if(typeof module!=='undefined')module.exports=DirectorTiming;
let directorBeatEnabled=false;
function directorCurrentMusic(){
 const track=BGM.playing,ctx=SND.ctx;if(!track||!ctx||ctx.state!=='running'||!track.src?.buffer)return null;
 const elapsed=audioOutputTime(ctx)-track.playbackStart,grid=BGM_GRID[track.name];if(!grid||elapsed<0)return null;
 const plan=({main:DirectorMainPlan,tension:DirectorTensionPlan,finale:DirectorFinalePlan})[track.name];
 return {elapsed,loop:track.src.buffer.duration,beat:grid.beat,phase:plan?.phase??grid.first,anchors:plan?.time||[]};
}
function directorBeatDuration(ms){if(!directorBeatEnabled)return ms;const m=directorCurrentMusic();return m?DirectorTiming.duration(ms,m.elapsed,m.loop,m.beat,m.phase,m.anchors,TIME_SCALE):ms;}
function directorBeatTween(ms,fn,e){return tween(directorBeatDuration(ms),fn,e);}
function directorBeatPhase(){const m=directorCurrentMusic();if(!m)return 0;return (((m.elapsed%m.loop-m.phase)/m.beat)%1+1)%1;}
async function directorWaitBeat(){if(!directorBeatEnabled)return;const m=directorCurrentMusic();if(!m)return;const t=m.elapsed%m.loop;let next=m.phase+Math.ceil((t+.025-m.phase)/m.beat)*m.beat;if(next>=m.loop)next=m.loop+m.phase;await sleep(Math.max(0,next-t)*1000*TIME_SCALE);}