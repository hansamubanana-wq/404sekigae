(function(root){
 "use strict";
 const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 const channels={x:[-5,5],y:[-2.2,3],z:[-6,6],yaw:[-180,180],walk:[0,1],gesture:[0,1],voice:[0,1],scale:[.5,2]};
 const defaults={x:0,y:0,z:0,yaw:0,walk:0,gesture:0,voice:0,scale:1};
 function pose(v={}){const r={};for(const k in channels){const n=Number(v[k]);r[k]=Number.isFinite(n)?clamp(n,...channels[k]):defaults[k];}return r;}
 function normalize(p){
  if(!p||p.version!==1||!Array.isArray(p.keys)||!p.keys.length)throw Error("Invalid MC Studio project");
  const duration=clamp(Number(p.duration)||12,1,120);
  const keys=p.keys.slice(0,600).map(k=>({t:clamp(Number(k.t)||0,0,duration),pose:pose(k.pose),bones:Object.fromEntries(Object.entries(k.bones||{}).slice(0,250).filter(([k,v])=>typeof k==="string"&&Array.isArray(v)&&v.length===3&&v.every(Number.isFinite)).map(([k,v])=>[k,v.map(n=>clamp(n,-180,180))]))})).sort((a,b)=>a.t-b.t);
  const unique=keys.filter((k,i)=>i===keys.length-1||keys[i+1].t!==k.t);
  return {version:1,duration,model:String(p.model||"puppet").slice(0,120),clip:String(p.clip||"").slice(0,160),speed:clamp(Number(p.speed)||1,.1,3),keys:unique};
 }
 function sample(p,t){
  const keys=p.keys,t0=clamp(t,0,p.duration);let i=keys.findIndex(k=>k.t>=t0);
  if(i<=0){const k=i===0?keys[0]:keys.at(-1);return {pose:{...k.pose},bones:Object.fromEntries(Object.entries(k.bones).map(([n,v])=>[n,[...v]]))};}
  const a=keys[i-1],b=keys[i],f=clamp((t0-a.t)/(b.t-a.t),0,1),q=f*f*(3-2*f),mix=(a,b)=>a+(b-a)*q;
  const r={pose:{},bones:{}};for(const k in channels)r.pose[k]=mix(a.pose[k],b.pose[k]);
  for(const k of new Set([...Object.keys(a.bones),...Object.keys(b.bones)]))r.bones[k]=(a.bones[k]||[0,0,0]).map((v,j)=>mix(v,(b.bones[k]||[0,0,0])[j]));
  return r;
 }
 function setKey(p,t,value){t=Math.round(clamp(t,0,p.duration)*100)/100;return normalize({...p,keys:[...p.keys.filter(k=>Math.abs(k.t-t)>.005),{t,pose:value.pose,bones:value.bones}]});}
 function preset(kind){
  const key=(t,v,bones={})=>({t,pose:pose(v),bones});
  let keys,duration;
  if(kind==="walk"){duration=4.14;keys=[key(0,{z:-.925}),key(.35,{z:-.85,walk:1}),key(3.7,{z:.85,walk:1}),key(4.14,{z:.925})];}
  else if(kind==="wave"){duration=4;keys=[key(0,{}),key(.65,{gesture:1}),key(3,{gesture:1}),key(4,{})];}
  else if(kind==="talk"){duration=5;keys=[key(0,{}),key(.3,{gesture:.7,voice:.8}),key(2,{gesture:.6,voice:.5}),key(3,{gesture:.8,voice:1}),key(5,{})];}
  else{duration=12;keys=[key(0,{y:-1.9,z:-.925}),key(.45,{y:-1.9,z:-.925}),key(2.6,{z:-.925}),key(3,{z:-.925,gesture:1}),key(4.1,{z:-.925,gesture:1}),key(4.6,{z:-.925}),key(5,{z:-.85,walk:1}),key(8.3,{z:.85,walk:1}),key(8.74,{z:.925}),key(9.1,{z:.925,voice:.8,gesture:.65}),key(11,{z:.925,voice:.6,gesture:.7}),key(12,{z:.925})];}
  return normalize({version:1,duration,keys});
 }
 root.MCStudioCore={channels,defaults,pose,normalize,sample,setKey,preset};
 if(typeof module!=="undefined")module.exports=root.MCStudioCore;
})(globalThis);