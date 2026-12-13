"use strict";
// Production uses the exact same card renderer as the approved independent preview.
const DirectorLive=(()=>{
 const ms=t=>Math.round(t*1000)/1000;
 function section(base,count,keepEnd=false){
  if(!count)return null;
  const n=Math.ceil(count/2);
  if(n>base.rounds.length)throw Error('発表枠が不足しています');
  const selected=base.rounds.slice(0,n);
  if(keepEnd&&n<base.rounds.length)selected[n-1]=base.rounds.at(-1);
  const remap=new Map(selected.map((r,i)=>[r.round,i+1]));
  const rounds=selected.map((r,i)=>({...r,round:i+1}));
  const end=keepEnd||n===base.rounds.length?base.end:Math.min(base.end,ms(rounds.at(-1).land+60/base.bpm));
  const markers=base.markers.filter(m=>m.time<=end).flatMap(m=>{
   if(m.round==null)return [m];
   if(remap.has(m.round))return [{...m,round:remap.get(m.round)}];
   // Unused reveal slots remain musical accents rather than announcing nobody.
   return m.type==='entrance'?[]:[{...m,type:'lights',round:null,note:'空き発表枠：照明アクセント'}];
  });
  return {...base,rounds,markers,end};
 }
 function build(order,front,main,tension,finale){
  if(new Set(order).size!==order.length)throw Error('発表順の重複');
  const ordinary=order.filter(k=>k!==front),special=order.includes(front)?[front,...ordinary.splice(Math.max(0,ordinary.length-2))]:[];
  const mainKeys=ordinary.slice(0,main.rounds.length*2),tensionKeys=ordinary.slice(mainKeys.length);
  const full=order.length===38;
  const sections=[];
  if(mainKeys.length)sections.push({mode:'main',keys:mainKeys,plan:section(main,mainKeys.length,full)});
  if(tensionKeys.length)sections.push({mode:'tension',keys:tensionKeys,plan:section(tension,tensionKeys.length,full)});
  const assigned=[...mainKeys,...tensionKeys,...special];
  if(assigned.length!==order.length||new Set(assigned).size!==order.length)throw Error('発表対象の不整合');
  return {sections,special,finale};
 }
 function nextBar(now,start,beat,phase=0,lead=.25){const bar=beat*4;return start+phase+Math.ceil((now+lead-start-phase)/bar)*bar;}
 return {build,section,nextBar};
})();
if(typeof module!=='undefined')module.exports=DirectorLive;

// Scheduled crossfade: the old song remains audible until the exact new-track entry.
async function directorCueTrack(name,at){
 const ctx=SND.ctx,buffer=BGM.buffers.get(name)||await loadBgm(name);
 if(ctx.state!=='running')throw Error('音声を開始できません');
 const now=ctx.currentTime,start=Math.max(now+.12,at??now+.12),old=BGM.playing;
 const src=ctx.createBufferSource(),gain=ctx.createGain(),level=BGM_VOLUME[name];
 src.buffer=buffer;src.loop=true;src.connect(gain).connect(SND.music);
 gain.gain.setValueAtTime(0,now);gain.gain.setValueAtTime(0,start);gain.gain.linearRampToValueAtTime(level,start+.20);
 const track={name,src,gain,playbackStart:start,cued:true,from:0,to:level,started:start,duration:.20};
 src.onended=()=>{if(BGM.outgoing===track)BGM.outgoing=null;src.disconnect();gain.disconnect();};
 if(old){const fadeAt=Math.max(now,start-.18),v=bgmLevelAt(old,fadeAt);old.gain.gain.cancelScheduledValues(fadeAt);old.gain.gain.setValueAtTime(v,fadeAt);old.gain.gain.linearRampToValueAtTime(0,start+.20);try{old.src.stop(start+.21);}catch{}BGM.outgoing=old;}
 BGM.request={name,level,cue:start};BGM.playing=track;src.start(start);return track;
}
function directorLiveAccents(s,t){
 if(s.mode!=='tension')return;
 const beat=60/s.plan.bpm;
 // Fixed midpoint title, then a short fixed MC line. No asynchronous cut interrupts the music.
 if(!s.midpoint&&t>=s.plan.phase+beat*4){s.midpoint=true;const el=document.createElement('div');el.className='banner mode';el.style.pointerEvents='none';const text=document.createElement('div');text.className='big';text.textContent='折り返し地点！';el.append(text);document.body.append(el);s.transitionTitle=el;if(show2Config.mc)playMcReaction('nice',true);}
 if(s.transitionTitle&&t>=s.plan.phase+beat*8){s.transitionTitle.remove();s.transitionTitle=null;}
}
async function directorRunSection(mode,keys,plan,roundOffset,at){
 const state={mode,live:true,roundOffset,plan,keys,priorFixed:V.fixedView,priorBeat:BGM_GRID[mode].beat,priorFirst:BGM_GRID[mode].first,track:null,remove:null,cards:[],active:-1,done:new Set(),cueIndex:0,stopped:false,basePower:V.spotPower,baseSpeed:V.spotSpeed,priorRig:V.camRig,priorOffset:V.camOffset.clone(),title:null,fx:null,sounds:[],audioCueIndex:0,baseTint:V.uniforms.uTint.value.clone(),baseColors:V.spots.map(x=>x.col.clone()),baseFocus:V.spotFocus,baseFocusAt:V.spotFocusAt.clone(),priorBillboard:V.billboard,baseTargets:[...(V.announcementTargets||[])]};
 const complete=new Promise(resolve=>{state.resolve=resolve;});
 directorPreviewState=state;
 try{
  V.fixedView=true;V.camRig=null;V.camOffset.set(0,0,0);
  BGM_GRID[mode].beat=60/plan.bpm;BGM_GRID[mode].first=mode==='main'?.03:plan.phase;
  state.fx=DirectorEffects.create();state.track=await directorCueTrack(mode,at);
  crowdAudioMode('normal');show2SetPhase(mode==='finale'?'complete':'reveal',mode==='finale'?'FINALE':mode==='tension'?'SECOND HALF':'SHOW START');
  state.remove=addFrameHook(()=>{try{directorPreviewFrame(audioOutputTime(SND.ctx)-state.track.playbackStart);}catch(e){state.error=e;directorPreviewStop();}});
  show2State.canPauseNow=true;
  await complete;
  if(state.error)throw state.error;
  if(keys.some(k=>hidden.has(k)))throw Error('未発表の座席が残っています');
 }finally{
  show2State.canPauseNow=false;
  if(directorPreviewState===state){if(state.fx)directorPreviewStop();else directorPreviewState=null;}
 }
}
function directorBeatPhase(){const track=BGM.playing;if(!track||!SND.ctx)return 0;const grid=BGM_GRID[track.name],duration=track.src.buffer.duration,t=Math.max(0,audioOutputTime(SND.ctx)-track.playbackStart)%duration;return ((t-grid.first)/grid.beat%1+1)%1;}
async function directorWaitBeat(){const track=BGM.playing;if(!track||SND.ctx?.state!=='running')return;const grid=BGM_GRID[track.name],duration=track.src.buffer.duration,t=Math.max(0,audioOutputTime(SND.ctx)-track.playbackStart)%duration;let next=grid.first+Math.ceil((t+.035-grid.first)/grid.beat)*grid.beat;if(next>=duration)next=duration+grid.first;await sleep(Math.max(0,next-t)*1000*TIME_SCALE);}
async function directorRunLive(order){
 const run=DirectorLive.build(order,FRONT_ROW.key,DirectorMainPlan,DirectorTensionPlan,DirectorFinalePlan);
 await Promise.all(['main','tension','finale'].map(loadBgm));
 if(SND.ctx.state!=='running')await soundUnlock();
 let offset=0;
 const old=BGM.playing,ctx=SND.ctx;
 // MC already uses a short musical prelude. Reprise the main track on its next bar.
 let at=old?.name==='main'?DirectorLive.nextBar(ctx.currentTime,old.playbackStart,60/110,0):ctx.currentTime+.18;
 for(const part of run.sections){
  await show2Checkpoint();
  await directorRunSection(part.mode,part.keys,part.plan,offset,at);
  offset+=part.plan.rounds.length;
  // The last selected musical cue is the boundary, not a wall-clock delay.
  at=ctx.currentTime+.14;
 }
 if(run.special.length){
  await show2Checkpoint();crowdAudioMode('silent');stopMcReaction();show2SetPhase('reveal','SPECIAL REVEAL');
  // Preserve the original film and candidate sequence, including its retry/skip handling.
  V.fixedView=false;resetPairDeck(order.length);pairCount=order.length-run.special.length;
  try{await announceFrontRow(run.special[0],run.special.slice(1).map(key=>({s:seats[key],key})),{finalRound:true,beatSync:true});}
  finally{crowdAudioMode('normal');}
 }
 if(hidden.size)throw Error('発表対象が残っています');
 show2State.done=show2State.total;show2DrawBoard();show2Publish();await show2Checkpoint();
 stopMcReaction();endTension();focusAnnouncement([],true);
 await directorRunSection('finale',[],run.finale,offset,ctx.currentTime+.18);
}