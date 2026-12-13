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
 const state={plan,keys:unique,previousHidden,priorFixed,priorBeat,priorFirst,track:null,remove:null,cards:[],active:-1,done:new Set(),cueIndex:0,lastTime:-1,stopped:false,basePower:V.spotPower,baseSpeed:V.spotSpeed,priorRig:V.camRig,priorOffset:V.camOffset.clone(),title:null};
 directorPreviewState=state;setBusy(true);V.fixedView=true;BGM_GRID[directorPreviewTrack].beat=60/plan.bpm;BGM_GRID[directorPreviewTrack].first=directorPreviewTrack==="main"?.03:plan.phase;V.camOffset.set(0,0,0);
 hidden=new Set(unique);syncAllSeats();show2Start(unique.length);crowdReset();directorPreviewStatus('音楽を準備中…');
 try{await soundUnlock();if(!SND.ctx||SND.ctx.state!=='running')throw Error('音声を開始できません');fadeOutBgm(BGM.playing,.20);BGM.playing=BGM.request=null;const track=await bgm(directorPreviewTrack,BGM_VOLUME[directorPreviewTrack],SND.ctx.currentTime+.18);if(state!==directorPreviewState){if(track&&BGM.playing===track)bgmHome();return;}if(!track)throw Error('BGMが読み込めません');state.track=track;crowdAudioMode('normal');if(directorPreviewTrack==='finale')show2SetPhase('complete','FINALE');state.remove=addFrameHook(()=>directorPreviewFrame(audioOutputTime(SND.ctx)-track.playbackStart));}
 catch(e){directorPreviewStop('再生エラー: '+e.message);}
}
function directorPreviewSfx(name,vol){const file=SND.list?.[name]?.[0],buffer=SND.buf[file];if(buffer)return playSfxBuffer(buffer,{vol});}
function directorPreviewDrop(state){for(const g of state.cards)dropCard(g);state.cards=[];state.active=-1;}
function directorPreviewFrame(t){
 const s=directorPreviewState;if(!s||s.stopped||t<0)return;
 const plan=s.plan;const clamped=Math.min(t,plan.end);if(directorPreviewTrack==="finale"){directorPreviewFinale(s,clamped);if(t>=plan.end+.1)directorPreviewStop("試写完了 / フィナーレ / 座席データ変更なし");return;}
 // Audio time is authoritative. After a skipped frame, reveal completed seats immediately.
 while(s.cueIndex<plan.markers.length&&plan.markers[s.cueIndex].time<=clamped){const cue=plan.markers[s.cueIndex++],fresh=clamped-cue.time<.16;
  if(cue.type==='land'){const ix=(cue.round-1)*2;for(const key of s.keys.slice(ix,ix+2)){hidden.delete(key);seatLook(key);V.seat[key].flipper.rotation.y=0;s.done.add(key);if(fresh){burst(plateLocal(key),hdr(0x92baff,2),16,1.1,{life:.45,size:.035});}}if(fresh)directorPreviewSfx('land',.38);show2State.done=s.done.size;}
  else if(cue.type==='entrance'&&fresh){crowdReact('round',cue.round-1);directorPreviewSfx('whoosh',.26);}
  else if(cue.type==='reveal'&&fresh){directorPreviewSfx('chime',.32);burst(v3(),hdr(0xb8cfff,2),28,1.4,{life:.5,size:.04});}
  else if(cue.type==='crowd'&&fresh)crowdReact('round',100);
 }
 const ix=plan.rounds.findIndex(r=>clamped>=r.entrance&&clamped<r.land),r=plan.rounds[ix];
 if(ix!==s.active){directorPreviewDrop(s);if(r){s.active=ix;const pair=s.keys.slice(ix*2,ix*2+2),layout=pairLayout(pair.length);s.cards=pair.map((key,i)=>{const g=pairCard(seats[key],'',layout.k);g.userData.previewX=layout.xs[i];return g;});show2SetPhase('reveal','ROUND '+r.round);}}
 if(r){V.camRig=null;const layout=pairLayout(s.cards.length),entrance=previewSmooth((clamped-r.entrance)/(r.reveal-r.entrance)),travelStart=r.reveal+(r.land-r.reveal)*.35,travel=previewSmooth((clamped-travelStart)/(r.land-travelStart));
  s.cards.forEach((g,i)=>{const side=i===0?-1:1,x=layout.xs[i],key=s.keys[ix*2+i],target=seatLocal(key);const from=v3(x,0,0);let p=from.clone();
   if(clamped<r.reveal){if(r.style==='ribbon')p.set(x+side*2.2*(1-entrance),Math.sin(entrance*Math.PI)*.45,-2*(1-entrance));else if(r.style==='rise')p.set(x,-1.5*(1-entrance),-1.7*(1-entrance));else if(r.style==='orbit')p.set(x+side*.6*Math.sin(entrance*Math.PI),.8*(1-entrance),-2.4*(1-entrance));else p.set(x,.22*Math.sin(entrance*Math.PI*3),-2.8*(1-entrance));}
   else{p.lerp(target,travel);p.y+=Math.sin(travel*Math.PI)*(r.style==='rise'?.7:r.style==='orbit'?.55:.3);}
   g.position.copy(p);g.rotation.set(0,clamped<r.reveal?Math.PI:0,r.style==='ribbon'?(1-entrance)*side*.13:0);g.scale.setScalar(clamped<r.reveal?layout.k*(.35+.65*entrance):lerp(layout.k,1,travel));setGroupOpacity(g,clamped<r.reveal?Math.min(1,.25+entrance):1);});
  V.veilMesh.material.opacity=.46*(1-travel)*entrance;V.uniforms.uDim.value=1-.35*(1-travel)*entrance;
 }else{V.veilMesh.material.opacity=0;V.uniforms.uDim.value=1;
  // Breathing room between selected highlights; drift returns to home before a card entrance.
  const prev=plan.rounds.filter(x=>x.land<=clamped).at(-1),next=plan.rounds.find(x=>x.entrance>clamped);
  const a=prev?.land??0,b=next?.entrance??plan.end,progress=Math.max(0,Math.min(1,(clamped-a)/Math.max(.01,b-a))),weight=Math.sin(Math.PI*progress)**2;
  V.camRig=()=>{V.camera.position.copy(V.homePos);V.camera.position.addScaledVector(V.sway.set(Math.sin(progress*Math.PI*2)*.65,.32, .25).applyQuaternion(V.homeQuat),weight);V.camera.quaternion.copy(V.homeQuat);};
 }
 const last=plan.markers[s.cueIndex-1];const age=last?clamped-last.time:999;const accent=last&&['lights','transition','camera','reveal','land'].includes(last.type)?Math.exp(-age*6):0;V.spotPower=s.basePower*(1+.75*accent);V.spotSpeed=s.baseSpeed*(1+accent*1.5);
 directorPreviewStatus(`${clamped.toFixed(3)}s / ${plan.end.toFixed(3)}s · ${r?'TURN '+r.round:'場面転換'} · ${s.done.size}/${s.keys.length}名`);
 if(t>=plan.end+.4)directorPreviewStop('試写完了 / '+directorPreviewLabel+'第1回・'+s.done.size+'名 / 座席データ変更なし');
}
function directorPreviewFinale(s,t){
 const plan=s.plan;const a=plan.time;
 while(s.cueIndex<plan.markers.length&&plan.markers[s.cueIndex].time<=t){const cue=plan.markers[s.cueIndex++],fresh=t-cue.time<.16;
  if(cue.type==='caption'){s.title=document.createElement('div');s.title.className='banner finale';s.title.style.pointerEvents='none';const label=document.createElement('div');label.className='big';label.textContent='全員決定！';s.title.append(label);document.body.append(s.title);if(fresh)directorPreviewSfx('chime',.45);}
  if(cue.type==='crowd')crowdAudioMode('finale');
  if(cue.type==='transition'&&fresh){directorPreviewSfx('chime',.5);for(const x of [-.32,0,.32])burst(v3(V.visW*x,V.visH*.20,-1),hdr(0xffd58a,2.5),55,2.5,{life:1.4,size:.055,grav:.6});}
 }
 const gold=hdr(0xffd58a,1),sweep=t>=a[1]?Math.min(1,(t-a[1])/(a[2]-a[1])):0;
 for(let i=0;i<realSeatPositions.length;i++){const key=realSeatPositions[i],o=V.seat[key],z=(seatXZ(key).z+10)/20;const pulse=t>=a[0]?Math.exp(-Math.max(0,t-a[0])*2):0;const wave=t>=a[1]?Math.max(0,1-Math.abs(sweep-z)*5):0;const amount=Math.max(pulse,wave);if(amount>.01)setDeskStrip(o,gold,2.4+3.5*amount);else seatLook(key);}
 const pull=previewSmooth((t-a[2])/2.4);V.camRig=()=>{V.camera.position.copy(V.homePos).addScaledVector(V.fwd,-1.4*pull);V.camera.quaternion.copy(V.homeQuat);};
 if(s.title){s.title.style.opacity=String(t<a[4]?1:Math.max(0,1-(t-a[4])/2.6));}
 const last=plan.markers[s.cueIndex-1],age=last?t-last.time:999;V.spotPower=s.basePower*(1+Math.exp(-age*4));V.spotSpeed=s.baseSpeed*(1.2+Math.exp(-age*4));
 directorPreviewStatus(`${t.toFixed(3)}s / ${plan.end.toFixed(3)}s · FINALE · 全員決定演出`);
}
function directorPreviewStop(message='停止しました'){
 const s=directorPreviewState;if(!s)return;directorPreviewState=null;s.stopped=true;s.remove?.();directorPreviewDrop(s);hidden=s.previousHidden;syncAllSeats();V.fixedView=s.priorFixed;V.camRig=s.priorRig;V.camOffset.copy(s.priorOffset);s.title?.remove();V.veilMesh.material.opacity=0;V.uniforms.uDim.value=1;V.spotPower=s.basePower;V.spotSpeed=s.baseSpeed;BGM_GRID[directorPreviewTrack].beat=s.priorBeat;BGM_GRID[directorPreviewTrack].first=s.priorFirst;crowdReset();show2End();bgmHome();setBusy(false);directorPreviewStatus(message);
}
if(directorPreviewEnabled)document.addEventListener('DOMContentLoaded',directorPreviewInstall);