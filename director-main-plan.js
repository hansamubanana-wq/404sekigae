"use strict";
// v2: eight musical highlights selected by the director, with supporting motion between them.
const DirectorMainPlan=(()=>{
 const raw=[6.901,15.556,24.341,37.398,46.172,50.587,59.241,67.938];
 const bpm=110,phase=.285,step=60/bpm,ms=t=>Math.round(t*1000)/1000;
 const time=raw.map(t=>ms(phase+Math.round((t-phase)/step)*step));
 const styles=['hologram','ribbon','rise','orbit','hologram','ribbon','rise','orbit'];
 const rounds=time.map((t,i)=>({round:i+1,entrance:ms(t-step*(i===0?4:i===7?8:i===5?2:4)),reveal:i===7?ms(t-step*4):t,land:i===7?t:ms(t+step*(i===4?3:4)),style:styles[i]}));
 const cue=(type,t,r,note,id)=>({id,track:'main',occurrence:1,time:t,type,round:r,note});
 const anchors=time.map((t,i)=>cue(i===7?'land':'reveal',t,i+1,i===7?'選択した見せ場：着地':'選択した見せ場：名前表示','main-v2-anchor-'+(i+1)));
 const support=rounds.flatMap((r,i)=>[cue('entrance',r.entrance,r.round,'登場の溜め','main-v2-in-'+r.round),cue(i===7?'reveal':'land',i===7?r.reveal:r.land,r.round,'補助キュー','main-v2-support-'+r.round)]);
 const markers=[...anchors,...support].sort((a,b)=>a.time-b.time);
 return {bpm,phase,raw,time,rounds,markers,project:{schema:1,markers:anchors},end:ms(time.at(-1)+step*2)};
})();
if(typeof module!=='undefined')module.exports=DirectorMainPlan;