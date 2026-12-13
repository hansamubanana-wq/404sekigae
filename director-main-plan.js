"use strict";
// First main-track choreography, derived from the 48 user-tapped cues.
const DirectorMainPlan=(()=>{
 const raw=[6.889,9.065,10.214,11.261,12.322,13.420,14.482,15.626,16.692,18.891,21.094,23.255,24.339,25.465,27.599,28.718,29.823,31.976,33.081,34.178,36.390,37.468,38.512,40.708,41.769,42.867,43.910,45.066,46.179,46.808,47.263,47.804,48.396,50.516,52.702,54.893,55.974,57.096,58.133,59.286,60.350,61.474,62.546,63.636,64.724,65.727,66.789,67.993];
 const bpm=110,phase=.285,step=60/bpm;
 const time=raw.map(t=>Math.round((phase+Math.round((t-phase)/step)*step)*1000)/1000);
 // Each row: entrance, reveal, landing, deterministic style. Round 1 has an extra travel accent.
 const definitions=[[0,1,3,'hologram'],[4,5,7,'ribbon'],[8,9,10,'rise'],[11,12,13,'orbit'],[14,15,16,'hologram'],[17,18,19,'ribbon'],[20,21,22,'rise'],[23,24,25,'orbit'],[32,33,34,'hologram'],[35,36,37,'ribbon'],[38,39,40,'rise'],[41,42,43,'orbit'],[44,45,46,'hologram']];
 const rounds=definitions.map(([a,b,c,style],i)=>({round:i+1,entrance:time[a],reveal:time[b],land:time[c],style}));
 const roles=new Map();definitions.forEach(([a,b,c,style],i)=>{roles.set(a,{type:'entrance',round:i+1,note:'固定登場 '+style});roles.set(b,{type:'reveal',round:i+1,note:'強拍でカードを正面へ'});roles.set(c,{type:'land',round:i+1,note:'音の立ち上がりで着地・名札確定'});});
 const accents={2:['camera','第1ターンの移動開始'],6:['lights','移動と同時に光を走らせる'],26:['transition','中間ブレイクへ'],27:['lights','暗めの青紫へ'],28:['crowd','観客の盛り上がり'],29:['lights','光のリズムアクセント'],30:['lights','光のリズムアクセント'],31:['lights','光のリズムアクセント'],47:['transition','第1メイン区間終了']};
 for(const [i,[type,note]] of Object.entries(accents))roles.set(Number(i),{type,round:null,note});
 const markers=time.map((t,i)=>({id:'main-v1-'+(i+1),track:'main',occurrence:1,time:t,...roles.get(i)}));
 return {bpm,phase,raw,time,rounds,markers,project:{schema:1,markers},end:time.at(-1)};
})();
if(typeof module!=='undefined')module.exports=DirectorMainPlan;