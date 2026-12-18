"use strict";
// Resolution governor: protect 60Hz while retaining a CSS-pixel readability floor.
const RenderBudget=(()=>{
 const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
 function ipad(ua,platform,touch){return /iPad/i.test(ua)||platform==="MacIntel"&&touch>1;}
 function tablet(ua,platform,touch){return /iPad|iPhone|iPod|Android/i.test(ua)||platform==="MacIntel"&&touch>1;}
 function ratio(w,h,dpr,mobile,low,level){
  const cap=mobile?[6000000,4500000,3200000,2300000]:[4200000,3200000,2400000,1700000];
  const max=low?1:mobile?Math.max(2,dpr||1):2;
  const base=Math.min(dpr||1,max,Math.sqrt(cap[clamp(level,0,3)]/(w*h)));
  return Math.min(dpr||1,Math.max(Math.min(1.25,Math.sqrt(2300000/(w*h))),Math.floor(base*20)/20));
 }
 function state(){return {level:0,elapsed:0,frames:0,late:0,slow:0,steady:0,lastChange:-Infinity,fps:0};}
 function sample(s,gap,interval,now){
  if(!Number.isFinite(gap)||gap<=0||gap>250){s.elapsed=s.frames=s.late=s.slow=s.steady=0;return false;}
  s.elapsed+=gap;s.frames++;if(gap>interval*1.38)s.late++;
  if(s.elapsed<1600)return false;
  const late=s.late/s.frames;s.fps=1000*s.frames/s.elapsed;
  const slow=late>.20||s.fps<1000/interval*.94,steady=late<.035&&s.fps>1000/interval*.975;
  s.slow=slow?s.slow+1:0;s.steady=steady?s.steady+1:0;
  s.elapsed=s.frames=s.late=0;
  let next=s.level;
  if(s.slow>=2&&now-s.lastChange>=3000)next=Math.min(3,s.level+1);
  else if(s.steady>=6&&now-s.lastChange>=12000)next=Math.max(0,s.level-1);
  if(next===s.level)return false;
  s.level=next;s.lastChange=now;s.slow=s.steady=0;return true;
 }
 return {ipad,tablet,ratio,state,sample};
})();
if(typeof module!=="undefined")module.exports=RenderBudget;