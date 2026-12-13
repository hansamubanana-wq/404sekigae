"use strict";
// v2: the director's preferred accents; reserve selected points for reveal and landing, not every beat.
const DirectorTensionPlan=(()=>{
 const raw=[16.077,17.422,18.782,20.068,21.400,22.685,24.009,25.351,26.722,28.026,29.350,30.700,32.055,33.354,34.737,36.071,37.420,38.685,40.015,42.054,44.061,46.657,49.402,52.037,54.743,57.378,60.013,62.718,64.176,65.390,66.685,68.044,69.349,70.694,72.018,73.366,74.671,76.035,77.401,78.689,80.048,81.412,82.724,84.029];
 const bpm=90,phase=.025,step=60/bpm,ms=t=>Math.round(t*1000)/1000;
 const time=raw.map(t=>ms(phase+Math.round((t-phase)/step)*step));
 const definitions=[[0,2,'rise'],[4,6,'hologram'],[8,10,'orbit'],[12,14,'ribbon'],[16,18,'rise'],[20,21,'hologram'],[22,23,'orbit'],[24,25,'ribbon'],[27,29,'rise'],[33,35,'hologram'],[40,42,'orbit']];
 const rounds=definitions.map(([a,b,style],i)=>({round:i+1,entrance:ms(time[a]-step*(i===0?4:2)),reveal:time[a],land:time[b],style}));
 const roles=new Map();definitions.forEach(([a,b],i)=>{roles.set(a,{type:'reveal',round:i+1,note:'選択した見せ場：名前表示'});roles.set(b,{type:'land',round:i+1,note:'選択した見せ場：着地'});});
 // Spare points are optional accents; only selected ones produce a visual pulse.
 const accentIndices=new Set([1,5,9,13,17,19,26,28,30,31,32,34,36,37,38,39,41]);
 for(let i=0;i<time.length;i++)if(!roles.has(i))roles.set(i,{type:i===time.length-1?'transition':accentIndices.has(i)?'lights':'other',round:null,note:i===time.length-1?'特別発表へのつなぎ候補':accentIndices.has(i)?'控えめな光のアクセント':'予備の見せ場・発表は追加しない'});
 const anchors=time.map((t,i)=>({id:'tension-v2-anchor-'+(i+1),track:'tension',occurrence:1,time:t,...roles.get(i)}));
 const support=rounds.map(r=>({id:'tension-v2-in-'+r.round,track:'tension',occurrence:1,time:r.entrance,type:'entrance',round:r.round,note:'登場の溜め'}));
 const markers=[...anchors,...support].sort((a,b)=>a.time-b.time);
 return {bpm,phase,raw,time,rounds,markers,project:{schema:1,markers:anchors},end:time.at(-1)};
})();
if(typeof module!=='undefined')module.exports=DirectorTensionPlan;