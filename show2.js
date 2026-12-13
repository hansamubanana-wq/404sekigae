"use strict";
// 2.0 show configuration, local control and room additions.
const SHOW2_DEFAULT = Object.freeze({ opening:true, openingSeconds:2.8, board:false, lights:true, camera:true, mc:true, newEffects:true, finale:true, finaleSeconds:10, lightPower:0.85, palette:"#79aaff", holdMs:1200, boardTitle:"404 SEAT SHUFFLE" });
const SHOW2_KEY="404-show2-config-v3";
function show2Normalize(raw) {
  const out={...SHOW2_DEFAULT};
  for(const key of Object.keys(out)) if(typeof raw?.[key]===typeof out[key]) out[key]=raw[key];
  for(const [k,min,max] of [["openingSeconds",1.5,5],["finaleSeconds",5,20],["lightPower",0,1.5],["holdMs",500,4000]]) out[k]=Number.isFinite(out[k])?Math.min(max,Math.max(min,out[k])):SHOW2_DEFAULT[k];
  if(!/^#[0-9a-f]{6}$/i.test(out.palette)) out.palette=SHOW2_DEFAULT.palette;
  out.boardTitle=out.boardTitle.slice(0,48);
  return out;
}
let show2Config=(()=>{try{const current=localStorage.getItem(SHOW2_KEY);if(current)return show2Normalize(JSON.parse(current));const legacy=JSON.parse(localStorage.getItem("404-show2-config-v2")||localStorage.getItem("404-show2-config")||"null");return show2Normalize({...legacy,openingSeconds:Math.max(2.8,Number(legacy?.openingSeconds)||0),board:false});}catch{return {...SHOW2_DEFAULT}}})();
const show2State={phase:"ready",paused:false,pauseRequested:false,done:0,total:0,boardText:"READY",names:[],waiters:[],channel:null,controller:null,preview:false,canPauseNow:false,pausedAt:0,pausedTotal:0};
function show2Publish(){
  const data={type:"state",phase:show2State.phase,paused:show2State.paused,pauseRequested:show2State.pauseRequested,done:show2State.done,total:show2State.total,busy,ready:canStartShuffle&&!busy};
  show2State.channel?.postMessage(data);
}
function show2SetPhase(phase,text,names=[]){Object.assign(show2State,{phase,boardText:text,names});show2DrawBoard();show2Publish();}
function show2Now(){return (show2State.paused?show2State.pausedAt:performance.now())-show2State.pausedTotal;}
function show2Delay(ms){const target=show2Now()+ms;return new Promise(resolve=>{const tick=()=>{const left=target-show2Now();if(left<=0&&!show2State.paused)resolve();else setTimeout(tick,Math.max(16,Math.min(80,left)));};tick();});}
function show2Resume(){
  if(!show2State.paused)return;
  show2State.pausedTotal+=performance.now()-show2State.pausedAt;
  show2State.paused=false;show2State.pauseRequested=false;document.body.classList.remove("show2-paused");
  show2State.waiters.splice(0).forEach(r=>r());
  if(SND.ctx?.state==="suspended")SND.ctx.resume().catch(()=>{});
  show2DrawBoard();show2Publish();
}
function show2PauseNow(){
  if(!busy||show2State.paused)return;
  if(!show2State.canPauseNow){show2State.pauseRequested=true;show2Publish();return;}
  show2State.pausedAt=performance.now();show2State.paused=true;show2State.pauseRequested=false;document.body.classList.add("show2-paused");
  if(SND.ctx?.state==="running")SND.ctx.suspend().catch(()=>{});
  show2DrawBoard();show2Publish();try{V.composer?.render();}catch{}
}
function show2TogglePause(){
  if(!busy) return;
  if(show2State.paused){show2Resume();}
  else show2State.pauseRequested=!show2State.pauseRequested;
  show2Publish();
}
async function show2Checkpoint(){
  if(!show2State.pauseRequested)return;
  show2State.pauseRequested=false;show2State.pausedAt=performance.now();show2State.paused=true;document.body.classList.add("show2-paused");
  // Pause between reveals so legacy video and voice timing remain intact.
  if(SND.ctx?.state==="running") await SND.ctx.suspend().catch(()=>{});
  if(!show2State.paused)return;
  show2DrawBoard();show2Publish();
  try { V.composer?.render(); } catch {}
  if(show2State.paused) await new Promise(resolve=>show2State.waiters.push(resolve));
  show2DrawBoard();
}
function show2Start(total){Object.assign(show2State,{done:0,total,paused:false,pauseRequested:false,mcMilestones:new Set()});show2SetPhase("opening","SHOW START");}
function show2Round(){show2State.done=show2State.total-hidden.size;show2SetPhase("reveal","NEXT REVEAL");}
function show2End(){show2Resume();show2State.canPauseNow=false;show2State.pauseRequested=false;show2State.waiters.splice(0).forEach(r=>r());show2SetPhase(show2State.done&&show2State.done===show2State.total?"complete":"ready",show2State.done&&show2State.done===show2State.total?"COMPLETE":"READY");}
function show2BuildRoom(){
  const group=new THREE.Group();V.show2Room=group;V.scene.add(group);
  const mat=(color,roughness=.7,metalness=0)=>new THREE.MeshStandardMaterial({color,roughness,metalness});
  const frame=mat(0x303b4a,.32,.65), trim=mat(0x242a33,.64);
  const block=(w,h,d,x,y,z,m)=>{const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);mesh.position.set(x,y,z);group.add(mesh);return mesh;};
  // Compact, upright chalkboard just behind the DJ stage. No side walls or roof props.
  const z=PODIUM_Z-1.94, y=3.62, bw=7.65, bh=1.72;
  const accent=new THREE.MeshBasicMaterial({color:new THREE.Color(0x79aaff).multiplyScalar(1.3)});
  block(bw+.12,bh+.12,.13,0,y,z,frame);
  block(bw,bh,.12,0,y,z+.075,mat(0x111b22,.85));
  const canvas=document.createElement("canvas");canvas.width=2048;canvas.height=448;
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
  texture.anisotropy=Math.min(8,V.maxAniso||1);
  const screen=new THREE.Mesh(new THREE.PlaneGeometry(bw-.13,bh-.12),new THREE.MeshBasicMaterial({map:texture}));
  screen.position.set(0,y,z+.15);group.add(screen);
  block(bw+.16,.024,.035,0,y+bh/2+.018,z+.15,accent);
  block(bw+.16,.024,.035,0,y-bh/2-.018,z+.15,accent);
  for(const side of [-1,1])block(.024,bh,.035,side*(bw/2+.04),y,z+.15,accent);
  block(bw+.18,.06,.22,0,y-bh/2-.085,z+.12,frame);
  block(.23,.03,.055,bw/2-.62,y-bh/2-.035,z+.19,mat(0xe7e8e1));
  block(.28,.055,.09,bw/2-.25,y-bh/2-.023,z+.19,trim);
  V.show2Board={canvas,texture,screen,group};
  V.show2AccentMat=accent;show2DrawBoard();
}
function show2DrawBoard(){
  const b=V.show2Board;if(!b)return;
  b.group.visible=show2Config.board;
  const c=b.canvas.getContext("2d"),w=b.canvas.width,h=b.canvas.height;
  const grad=c.createLinearGradient(0,0,w,h);grad.addColorStop(0,"#14252e");grad.addColorStop(.5,"#0e1b21");grad.addColorStop(1,"#091219");c.fillStyle=grad;c.fillRect(0,0,w,h);
  const ambient=c.createRadialGradient(w*.5,h*.4,20,w*.5,h*.4,w*.6);ambient.addColorStop(0,"#83d9ff12");ambient.addColorStop(1,"#00000000");c.fillStyle=ambient;c.fillRect(0,0,w,h);
  c.fillStyle="#c7ecff0b";for(let i=0;i<260;i++){const x=(i*113.7)%w,y=(i*71.3)%h;c.fillRect(x,y,1+(i%4),1);}
  c.strokeStyle="#94bfe544";c.lineWidth=2;c.strokeRect(24,20,w-48,h-40);
  const neon=(str,x,y,size,color,weight=800,max=w-100)=>{c.save();c.font=weight+" "+size+'px "M PLUS Rounded 1c", "Yu Gothic", sans-serif';c.shadowColor=color;c.shadowBlur=22;c.fillStyle=color;c.fillText(str,x,y,max);c.shadowBlur=0;c.fillStyle="#f7fbff";c.globalAlpha=.94;c.fillText(str,x,y,max);c.restore();};
  c.textAlign="left";c.fillStyle="#b9d4ed";c.font='700 30px "M PLUS Rounded 1c", sans-serif';c.fillText(show2Config.boardTitle,68,72,w-160);
  c.textAlign="right";c.fillStyle="#91cfff";c.font="600 25px sans-serif";c.fillText("●  404 LIVE",w-68,72);
  c.strokeStyle="#79aaff50";c.beginPath();c.moveTo(68,94);c.lineTo(w-68,94);c.stroke();
  c.textAlign="center";
  neon(show2State.boardText,w/2,213,100,show2State.phase==="complete"?"#ffcc66":"#88c7ff",900);
  neon(show2State.names.join("  /  ") || (show2State.total?String(show2State.done)+" / "+show2State.total:"WELCOME"),w/2,310,52,"#b8c9ff",800);
  if(show2State.phase==="complete"&&show2State.total){
    c.fillStyle="#24332e";c.fillRect(30,103,w-60,272);
    const cw=(w-100)/cols,ch=42;
    for(const key of realSeatPositions){const [row,col]=key.split("-").map(Number),x=50+col*cw,y=112+row*ch;const s=seats[key];c.strokeStyle="#e6e8da66";c.strokeRect(x,y,cw-8,ch-4);c.fillStyle="#f1f1e3";c.font="bold 24px sans-serif";c.fillText(s?.name||"",x+(cw-8)/2,y+27,cw-18);}
  }
  c.fillStyle="#c7ceb955";c.fillRect(55,385,w-110,10);c.fillStyle="#e4d5a0";c.fillRect(55,385,(w-110)*Math.min(1,show2State.total?show2State.done/show2State.total:0),10);
  b.texture.needsUpdate=true;
}
const show2Audio={low:0,mid:0,high:0};
function show2Frame(dt){
  if(!V.show2Board)return;
  const a=SND.show2Analyser;
  if(a&&SND.ctx.state==="running"){const bins=SND.show2Bins;a.getByteFrequencyData(bins);const sample=(start,end)=>{let sum=0;for(let i=start;i<end;i++)sum+=bins[i];return sum/Math.max(1,end-start)/255;};const rate=1-Math.exp(-dt*7);show2Audio.low+=(sample(1,7)-show2Audio.low)*rate;show2Audio.mid+=(sample(7,42)-show2Audio.mid)*rate;show2Audio.high+=(sample(42,120)-show2Audio.high)*rate;}
  const p=show2Config.lights?show2Config.lightPower:0;
  V.show2AccentMat.color.set(show2Config.palette).multiplyScalar(.55+p*(.35+show2Audio.mid*.85));
  if(V.roomWarmLight)V.roomWarmLight.intensity=10+p*show2Audio.low*2.5;
  if(V.floor?.material?.uniforms?.uBeatAmt) V.floor.material.uniforms.uBeatAmt.value+=p*show2Audio.low*.28;
}
async function show2Opening(){
  if(!show2Config.opening)return;
  show2SetPhase("opening","404 SEAT SHUFFLE");
  const overlay=document.getElementById("show2Title");
  const duration=show2Config.openingSeconds*1000;
  overlay.style.setProperty("--intro-duration",duration/TIME_SCALE+"ms");
  document.body.classList.add("show2-opening");
  overlay.hidden=false;
  sfx("jingle_start",{vol:.65});
  try { await sleep(duration); } finally {
    overlay.hidden=true;
    document.body.classList.remove("show2-opening");
  }
}
async function show2Complete(){
  if(!show2Config.finale)return;
  show2State.done=show2State.total;show2SetPhase("complete","COMPLETE");
  const d=show2Config.finaleSeconds*1000;
  if(V.arena&&show2Config.camera&&!replayScope){await arenaDuring(()=>sleep(d),["crowd","side","wide","upper"]);}else if(show2Config.camera){await camGo(camPoseLook(v3(0,13.5,8.8),v3(0,0,-.4)),d*.28);await sleep(d*.5);await camHome(d*.22);}
  else await sleep(d);
}
function show2React(){
  if(!show2Config.mc||!mcShow||!hidden.size)return;
  const milestones=show2State.mcMilestones;if(!milestones)return;
  if(hidden.size<=3&&!milestones.has("last")){milestones.add("last");playMcReaction("next",true);}
  else if(hidden.size<=Math.ceil(show2State.total/2)&&!milestones.has("half")){milestones.add("half");playMcReaction("nice",true);}
}
function show2Install(){
  const buttons=document.getElementById("show2Tools");
  const token=globalThis.crypto?.randomUUID?.() || String(Math.random()).slice(2);
  if("BroadcastChannel" in window){
    show2State.channel=new BroadcastChannel("404-show2-"+token);
    show2State.channel.onmessage=({data})=>{if(data?.type==="hello")show2Publish();if(data?.type==="start"&&!busy&&canStartShuffle)shuffleSeats();if(data?.type==="exit")document.body.classList.remove("show2-projector");};
  }
  document.getElementById("show2Control").onclick=()=>{
    if(!show2State.channel){notifyProblem("このブラウザでは別ウィンドウ操作に対応していません。");return;}
    soundUnlock();
    const w=window.open("control.html#"+encodeURIComponent(token),"404-control","popup,width=470,height=620");
    if(w){show2State.controller=w;document.body.classList.add("show2-projector");show2Publish();}else notifyProblem("操作ウィンドウを開けませんでした。ポップアップを許可してください。");
  };
  document.getElementById("show2Edit").onclick=()=>{if(!busy)show2EditorOpen();};
  document.addEventListener("keydown",e=>{if(e.key==="Escape"&&document.body.classList.contains("show2-projector"))document.body.classList.remove("show2-projector");});
  show2Publish();
}
function show2EditorOpen(){
  const dialog=document.getElementById("show2Editor"), form=document.getElementById("show2Form");
  const apply=cfg=>{for(const [key,value] of Object.entries(cfg)){const el=form.elements.namedItem(key);if(el){if(el.type==="checkbox")el.checked=value;else el.value=value;}}};
  const read=()=>{const raw={};for(const [key,def] of Object.entries(SHOW2_DEFAULT)){const el=form.elements.namedItem(key);raw[key]=typeof def==="boolean"?el.checked:typeof def==="number"?Number(el.value):el.value;}return show2Normalize(raw);};
  const renderTimeline=()=>{const track=document.getElementById("show2Timeline");const span=document.createElement("span");span.textContent="Logo "+read().openingSeconds.toFixed(1)+"s";track.replaceChildren(span);};
  form.oninput=renderTimeline;
  apply(show2Config);renderTimeline();
  form.onsubmit=e=>{e.preventDefault();const next=read();try{localStorage.setItem(SHOW2_KEY,JSON.stringify(next));show2Config=next;show2DrawBoard();dialog.close();}catch(err){notifyProblem("演出設定を保存できませんでした。",err);}};
  document.getElementById("show2Defaults").onclick=()=>{apply(SHOW2_DEFAULT);renderTimeline();};
  document.getElementById("show2Preview").onclick=async()=>{if(!worldReady||busy)return;const old=show2Config, prior={phase:show2State.phase,boardText:show2State.boardText,names:show2State.names};show2Config=read();show2DrawBoard();dialog.close();setBusy(true);show2State.canPauseNow=true;try{await show2Opening();}finally{show2Resume();show2State.canPauseNow=false;show2Config=old;show2SetPhase(prior.phase,prior.boardText,prior.names);setBusy(false);dialog.showModal();}};
  document.getElementById("show2Export").onclick=()=>{const blob=new Blob([JSON.stringify(read(),null,2)],{type:"application/json"});const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="404-show-config.json";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);};
  document.getElementById("show2Import").onchange=async e=>{try{const file=e.target.files[0];if(file){apply(show2Normalize(JSON.parse(await file.text())));renderTimeline();}}catch(err){notifyProblem("設定ファイルを読み込めませんでした。",err);}e.target.value="";};
  dialog.showModal();
}
addEventListener("DOMContentLoaded",show2Install);
