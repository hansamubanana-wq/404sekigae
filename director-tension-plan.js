"use strict";
// Tension track: user taps describe a beat grid, not compulsory individual reveals.
const DirectorTensionPlan=(()=>{
 const raw=[1.477,2.760,4.088,5.419,6.781,8.068,9.410,10.741,12.104,13.446,14.758,15.401,16.099,16.761,17.444,18.124,18.768,19.438,20.098,20.811,21.479,22.123,22.766,23.415,24.091,24.771,25.432,26.075,26.726,27.424,28.068,28.769,29.430,30.077,30.754,31.443,32.102,32.775,33.426,34.071,34.796,35.458,36.101,36.756,37.394,38.068,38.730,39.410,42.074,42.747,43.447,44.096,44.758,45.419,46.115,46.782,47.426,48.048,48.768,49.396,50.073,50.760,51.403,52.116];
 const bpm=90,phase=.025,step=60/bpm;
 const time=raw.map(t=>Math.round((phase+Math.round((t-phase)/step)*step)*1000)/1000);
 const definitions=[[0,2,4,'rise'],[5,7,9,'hologram'],[11,15,19,'orbit'],[22,25,29,'ribbon'],[32,36,40,'rise'],[44,49,56,'hologram']];
 const rounds=definitions.map(([a,b,c,style],i)=>({round:i+1,entrance:time[a],reveal:time[b],land:time[c],style}));
 const roles=new Map();definitions.forEach(([a,b,c,style],i)=>{roles.set(a,{type:'entrance',round:i+1,note:'緊張区間の固定登場 '+style});roles.set(b,{type:'reveal',round:i+1,note:'拍に合わせてカードを正面へ'});roles.set(c,{type:'land',round:i+1,note:'強拍で着地'});});
 for(let i=0;i<time.length;i++)if(!roles.has(i))roles.set(i,{type:i===time.length-1?'transition':'lights',round:null,note:i===time.length-1?'特別発表へつなぐ候補位置':'控えめな拍同期の光アクセント'});
 const markers=time.map((t,i)=>({id:'tension-v1-'+(i+1),track:'tension',occurrence:1,time:t,...roles.get(i)}));
 return {bpm,phase,raw,time,rounds,markers,project:{schema:1,markers},end:time.at(-1)};
})();
if(typeof module!=='undefined')module.exports=DirectorTensionPlan;