"use strict";
const DirectorFinalePlan=(()=>{
 const raw=[5.652,6.583,7.534,8.481,9.406],bpm=125,phase=.245,step=60/bpm;
 const time=raw.map(t=>Math.round((phase+Math.round((t-phase)/step)*step)*1000)/1000);
 const roles=[['caption','全員決定：タイトルと全席の点灯'],['lights','金色の光を全席に広げる'],['lights','固定画角のまま全席に光を広げる'],['crowd','歓声を盛り上げる'],['transition','金色の粒子・締めの見せ場']];
 const markers=time.map((t,i)=>({id:'finale-v2-anchor-'+(i+1),track:'finale',occurrence:1,time:t,type:roles[i][0],round:null,note:roles[i][1]}));
 return {bpm,phase,raw,time,rounds:[],markers,project:{schema:1,markers},end:12.245};
})();
if(typeof module!=='undefined')module.exports=DirectorFinalePlan;