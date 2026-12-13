"use strict";
// Isolated preview: no lottery, no persistence, no modification of the actual seating result.
let directorPreviewState=null;
const directorPreviewEnabled=new URLSearchParams(location.search).get('directorPreview')==='1';
const directorPreviewRequest=new URLSearchParams(location.search).get('track');
const directorPreviewTrack=['tension','finale'].includes(directorPreviewRequest)?directorPreviewRequest:'main';
const directorPreviewLabel={main:'メイン',tension:'緊張',finale:'フィナーレ'}[directorPreviewTrack];
const previewSmooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
function directorPreviewInstall(){
 if(!directorPreviewEnabled)return;
 const button=document.getElementById('shuffleBtn');button.removeAttribute('onclick');button.textContent='▶ 音ハメ試写';button.onclick=()=>directorPreviewStart();
 const bar=document.createElement('div');bar.id='directorPreviewBar';bar.style.cssText='position:fixed;bottom:14px;left:14px;z-index:10000;display:flex;align-items:center;gap:12px;padding:10px 14px;background:#10172eee;color:white;border:1px solid #8da8dc;border-radius:12px;font:14px system-ui;max-width:calc(100vw - 28px);flex-wrap:wrap';
 const status=document.createElement('span');status.id='directorPreviewStatus';status.textContent='音ハメ試写 / 抽選・保存なし / '+directorPreviewLabel+'第1回';
 const stop=document.createElement('button');stop.textContent='停止';stop.onclick=()=>directorPreviewStop('停止しました');
 const back=document.createElement('a');back.textContent='制作画面へ';back.href='director.html';back.style.color='#b9d6ff';bar.append(status,stop,back);document.body.append(bar);
 for(const id of ['saveBtn','resetBtn','printBtn','historyBtn','seatTools','show2Tools']){const e=document.getElementById(id);if(e)e.style.display='none';}
}
function directorPreviewStatus(s){const e=document.getElementById('directorPreviewStatus');if(e)e.textContent=s;}
async function directorPreviewStart(){
 if(!directorPreviewEnabled||busy||!worldReady||!canStartShuffle)return;
 const plan={main:DirectorMainPlan,tension:DirectorTensionPlan,finale:DirectorFinalePlan}[directorPreviewTrack];
 // Preview only: existing seats, evenly spaced by deterministic traversal, excluding special seat.
 const keys=realSeatPositions.filter(k=>k!==FRONT_ROW.key);const order=[];for(let i=0;i<keys.length;i++)order.push(keys[(i*11)%keys.length]);
 const unique=[...new Set(order),...keys.filter(k=>!order.includes(k))].slice(directorPreviewTrack==='tension'?DirectorMainPlan.rounds.length*2:0).slice(0,plan.rounds.length*2);
 const previousHidden=new Set(hidden),priorFixed=V.fixedView,priorBeat=BGM_GRID[directorPreviewTrack].beat,priorFirst=BGM_GRID[directorPreviewTrack].first;
 const state={plan,keys:unique,previousHidden,priorFixed,priorBeat,priorFirst,track:null,remove:null,cards:[],active:-1,done:new Set(),cueIndex:0,lastTime:-1,stopped:false,basePower:V.spotPower,baseSpeed:V.spotSpeed,priorRig:V.camRig,priorOffset:V.camOffset.clone(),title:null,fx:null,sounds:[],audioCueIndex:0,baseTint:V.uniforms.uTint.value.clone(),baseColors:V.spots.map(x=>x.col.clone()),baseFocus:V.spotFocus,baseFocusAt:V.spotFocusAt.clone(),priorBillboard:V.billboard,baseTargets:[...(V.announcementTargets||[])],lastAccent:null};
 directorPreviewState=state;setBusy(true);V.fixedView=true;BGM_GRID[directorPreviewTrack].beat=60/plan.bpm;BGM_GRID[directorPreviewTrack].first=directorPreviewTrack==="main"?.03:plan.phase;V.camOffset.set(0,0,0);
 hidden=new Set(unique);syncAllSeats();show2Start(unique.length);crowdReset();state.fx=DirectorEffects.create();directorPreviewStatus('音楽を準備中…');
 try{await soundUnlock();if(!SND.ctx||SND.ctx.state!=='running')throw Error('音声を開始できません');fadeOutBgm(BGM.playing,.20);BGM.playing=BGM.request=null;const track=await bgm(directorPreviewTrack,BGM_VOLUME[directorPreviewTrack],SND.ctx.currentTime+.18);if(state!==directorPreviewState){if(track&&BGM.playing===track)bgmHome();return;}if(!track)throw Error('BGMが読み込めません');state.track=track;crowdAudioMode('normal');if(directorPreviewTrack==='finale')show2SetPhase('complete','FINALE');state.remove=addFrameHook(()=>directorPreviewFrame(audioOutputTime(SND.ctx)-track.playbackStart));}
 catch(e){directorPreviewStop('再生エラー: '+e.message);}
}
function directorPreviewSfx(name,vol,at){const file=SND.list?.[name]?.[0],buffer=SND.buf[file];if(buffer)return playSfxBuffer(buffer,{vol,at});}
function directorPreviewSoundCues(s){
 const now=SND.ctx.currentTime,track=s.track;if(!track)return;
 while(s.audioCueIndex<s.plan.markers.length&&track.playbackStart+s.plan.markers[s.audioCueIndex].time<=now+.18){
  const cue=s.plan.markers[s.audioCueIndex++],at=track.playbackStart+cue.time;if(at<now-.10)continue;
  const round=s.plan.rounds[cue.round-1],theme=DirectorEffects.styles[round?.style];let spec=null;
  if(cue.type==='entrance')spec=[theme?.sound||'whoosh',.25];else if(cue.type==='reveal')spec=['chime',.35];else if(cue.type==='land')spec=['land',.43];else if(directorPreviewTrack==='finale'&&cue.type==='caption')spec=['chime',.48];else if(directorPreviewTrack==='finale'&&cue.type==='transition')spec=['fanfare',.32];
  if(spec){const handle=directorPreviewSfx(spec[0],spec[1],Math.max(now,at));if(handle)s.sounds.push({handle,at});}
 }
 s.sounds=s.sounds.filter(x=>now-x.at<8);
}
function directorPreviewDrop(state){for(const g of state.cards){g.children[2].visible=true;g.children[3].visible=true;setGroupOpacity(g,1);dropCard(g);}state.cards=[];state.active=-1;DirectorEffects.hide(state.fx);}
function directorPreviewFrame(t){
 const s=directorPreviewState;if(!s||s.stopped)return;directorPreviewSoundCues(s);if(t<0)return;
 const plan=s.plan;const clamped=Math.min(t,plan.end);if(directorPreviewTrack==="finale"){directorPreviewFinale(s,clamped);if(t>=plan.end+.1)directorPreviewStop("試写完了 / フィナーレ / 座席データ変更なし");return;}
 // Audio time is authoritative. After a skipped frame, reveal completed seats immediately.
 while(s.cueIndex<plan.markers.length&&plan.markers[s.cueIndex].time<=clamped){const cue=plan.markers[s.cueIndex++],fresh=clamped-cue.time<.16;
  if(cue.type==='land'){const ix=(cue.round-1)*2;for(const key of s.keys.slice(ix,ix+2)){hidden.delete(key);seatLook(key);V.seat[key].flipper.rotation.y=0;s.done.add(key);if(fresh){burst(plateLocal(key),hdr(0x92baff,2),16,1.1,{life:.45,size:.035});}}if(fresh){boostGroove(500,.25);for(const key of s.keys.slice(ix,ix+2))protectGrooveName(key,1500);}show2State.done=s.done.size;show2Publish();}
  else if(cue.type==='entrance'&&fresh){crowdReact('round',cue.round-1);}
  else if(cue.type==='reveal'&&fresh){const theme=DirectorEffects.styles[plan.rounds[cue.round-1]?.style]||DirectorEffects.styles.hologram;const layout=pairLayout(s.keys.slice((cue.round-1)*2,cue.round*2).length);for(const x of layout.xs)burst(v3(x,0,-.10),[hdr(theme.color,2.5),hdr(theme.accent,2)],V.reducedEffects||QUALITY==='low'?32:56,1.8,{life:.7,size:.045,grav:-.12});boostGroove(600,.22);protectGrooveNames(1500);}
  else if(cue.type==='crowd'&&fresh)crowdReact('round',100);
 }
 const ix=plan.rounds.findIndex(r=>clamped>=r.entrance&&clamped<r.land),r=plan.rounds[ix];
 if(ix!==s.active){directorPreviewDrop(s);if(r){s.active=ix;const pair=s.keys.slice(ix*2,ix*2+2),layout=pairLayout(pair.length);s.cards=pair.map((key,i)=>{const g=pairCard(seats[key],'',layout.k);g.userData.previewX=layout.xs[i];return g;});focusAnnouncement(pair);show2SetPhase('reveal','ROUND '+r.round);}else focusAnnouncement([]);}
 if(r){const theme=DirectorEffects.styles[r.style]||DirectorEffects.styles.hologram,phase=DirectorEffects.timing(r,clamped),beat=60/plan.bpm;const pair=s.keys.slice(ix*2,ix*2+2);DirectorEffects.drawRound(s.fx,r,clamped,s.cards,pair,plan);
  const approach=Math.sin(Math.PI*phase.inT),flight=Math.sin(Math.PI*phase.travel),revealHit=phase.revealed?Math.exp(-(clamped-r.reveal)/beat*3):0;
  // Push in for the reveal, gently pull back during flight. Names stay front-facing and readable.
  V.camRig=()=>{V.camera.position.copy(V.homePos).addScaledVector(V.fwd,.27*approach+.17*revealHit-.42*flight);V.camera.position.addScaledVector(V.sway.set((ix%2?1:-1)*.22*flight,.10*flight,0).applyQuaternion(V.homeQuat),1);V.camera.quaternion.copy(V.homeQuat);};
  V.veilMesh.material.opacity=.36*(1-phase.travel)*phase.inT;V.uniforms.uDim.value=1-.26*(1-phase.travel)*phase.inT;
  const aim=pair.map(k=>seatXZ(k));V.spotFocusAt.set(aim.reduce((n,p)=>n+p.x,0)/aim.length,0,aim.reduce((n,p)=>n+p.z,0)/aim.length);V.spotFocus=.35*phase.inT*(1-phase.travel)+.40*flight;
  V.spots.forEach((spot,i)=>spot.col.copy(s.baseColors[i]).lerp(new THREE.Color(i%2?theme.accent:theme.color),.38+.28*phase.inT)); }else{DirectorEffects.hide(s.fx);V.spotFocus=0;V.spots.forEach((spot,i)=>spot.col.copy(s.baseColors[i]));V.veilMesh.material.opacity=0;V.uniforms.uDim.value=1;
  // Breathing room between selected highlights; drift returns to home before a card entrance.
  const prev=plan.rounds.filter(x=>x.land<=clamped).at(-1),next=plan.rounds.find(x=>x.entrance>clamped);
  const a=prev?.land??0,b=next?.entrance??plan.end,progress=Math.max(0,Math.min(1,(clamped-a)/Math.max(.01,b-a))),weight=Math.sin(Math.PI*progress)**2;DirectorEffects.drawInterlude(s.fx,clamped,plan,a,b);
  V.camRig=()=>{V.camera.position.copy(V.homePos);V.camera.position.addScaledVector(V.sway.set(Math.sin(progress*Math.PI*2)*.65,.32, .25).applyQuaternion(V.homeQuat),weight);V.camera.quaternion.copy(V.homeQuat);};
 }
 const last=plan.markers[s.cueIndex-1];const age=last?clamped-last.time:999;const accent=last&&['lights','transition','camera','reveal','land'].includes(last.type)?Math.exp(-age*6):0;const beat=60/plan.bpm,beatPhase=((clamped-plan.phase)/beat%1+1)%1,beatPulse=Math.exp(-beatPhase*4);V.spotPower=s.basePower*(1+.48*accent+.18*beatPulse);V.spotSpeed=s.baseSpeed*(1+.55*accent);V.uniforms.uTint.value.copy(s.baseTint).multiplyScalar(directorPreviewTrack==='tension'?.88+.12*accent:1);
 directorPreviewStatus(`${clamped.toFixed(3)}s / ${plan.end.toFixed(3)}s · ${r?'TURN '+r.round:'場面転換'} · ${s.done.size}/${s.keys.length}名`);
 if(t>=plan.end+.4)directorPreviewStop('試写完了 / '+directorPreviewLabel+'第1回・'+s.done.size+'名 / 座席データ変更なし');
}
function directorPreviewFinale(s,t){
 const plan=s.plan;const a=plan.time;
 while(s.cueIndex<plan.markers.length&&plan.markers[s.cueIndex].time<=t){const cue=plan.markers[s.cueIndex++],fresh=t-cue.time<.16;
  if(cue.type==='caption'){s.title=document.createElement('div');s.title.className='banner finale';s.title.style.pointerEvents='none';const label=document.createElement('div');label.className='big';label.textContent='全員決定！';s.title.append(label);document.body.append(s.title);if(fresh)boostGroove(850,.30);}
  if(cue.type==='lights'&&fresh)V.finaleFx?.play(realSeatPositions.map(key=>V.seat[key].pivot.position.clone()));
  if(cue.type==='crowd')crowdAudioMode('finale');
  if(cue.type==='transition'&&fresh){for(const x of [-.36,-.18,0,.18,.36])burst(v3(V.visW*x,V.visH*.25,-1),[hdr(0xffd58a,2.5),hdr(0x9cc8ff,2.1)],QUALITY==='low'||V.reducedEffects?35:65,2.8,{life:1.6,size:.055,grav:.7});}
 }
 const gold=hdr(0xffd58a,1),sweep=t>=a[1]?Math.min(1,(t-a[1])/(a[2]-a[1])):0;
 for(let i=0;i<realSeatPositions.length;i++){const key=realSeatPositions[i],o=V.seat[key],z=(seatXZ(key).z+10)/20;const pulse=t>=a[0]?Math.exp(-Math.max(0,t-a[0])*2):0;const wave=t>=a[1]?Math.max(0,1-Math.abs(sweep-z)*5):0;const amount=Math.max(pulse,wave);if(amount>.01)setDeskStrip(o,gold,2.4+3.5*amount);else seatLook(key);}
 const pull=previewSmooth((t-a[2])/2.4),sweepAngle=Math.sin(Math.PI*pull)*.10;V.billboard=pull>0;V.camRig=()=>{const offset=V.homePos.clone().sub(V.lookTarget);offset.applyAxisAngle(v3(0,1,0),sweepAngle);V.camera.position.copy(V.lookTarget).add(offset.multiplyScalar(1+.12*pull));V.camera.position.y+=.65*pull;V.camera.lookAt(V.lookTarget);};
 if(s.title){s.title.style.opacity=String(t<a[2]?1:Math.max(0,1-(t-a[2])/1.6));}
 const last=plan.markers[s.cueIndex-1],age=last?t-last.time:999;V.spotPower=s.basePower*(1+Math.exp(-age*4));V.spotSpeed=s.baseSpeed*(1.2+Math.exp(-age*4));
 directorPreviewStatus(`${t.toFixed(3)}s / ${plan.end.toFixed(3)}s · FINALE · 全員決定演出`);
}
function directorPreviewStop(message='停止しました'){
 const s=directorPreviewState;if(!s)return;directorPreviewState=null;s.stopped=true;s.remove?.();for(const x of s.sounds)x.handle.stop(.05);directorPreviewDrop(s);DirectorEffects.dispose(s.fx);V.finaleFx?.stop();V.billboard=s.priorBillboard;for(const key of realSeatPositions)V.seat[key].pivot.quaternion.copy(V.homeQuat);V.uniforms.uTint.value.copy(s.baseTint);V.spots.forEach((spot,i)=>spot.col.copy(s.baseColors[i]));V.spotFocus=s.baseFocus;V.spotFocusAt.copy(s.baseFocusAt);focusAnnouncement(s.baseTargets,true);hidden=s.previousHidden;syncAllSeats();V.fixedView=s.priorFixed;V.camRig=s.priorRig;V.camOffset.copy(s.priorOffset);s.title?.remove();V.veilMesh.material.opacity=0;V.uniforms.uDim.value=1;V.spotPower=s.basePower;V.spotSpeed=s.baseSpeed;BGM_GRID[directorPreviewTrack].beat=s.priorBeat;BGM_GRID[directorPreviewTrack].first=s.priorFirst;crowdReset();show2End();bgmHome();setBusy(false);directorPreviewStatus(message);
}
if(directorPreviewEnabled)document.addEventListener('DOMContentLoaded',directorPreviewInstall);