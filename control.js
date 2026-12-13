"use strict";
const token=decodeURIComponent(location.hash.slice(1));
const $=id=>document.getElementById(id);
if(token&&"BroadcastChannel" in window){
  const c=new BroadcastChannel("404-show2-"+token);
  c.onmessage=({data:s})=>{if(s?.type!=="state")return;$("conn").textContent="接続中";$("count").textContent=s.done+" / "+s.total;$("progress").max=Math.max(1,s.total);$("progress").value=s.done;$("phase").textContent=s.phase;$("start").disabled=!s.ready;};
  $("start").onclick=()=>c.postMessage({type:"start"});$("exit").onclick=()=>c.postMessage({type:"exit"});c.postMessage({type:"hello"});
}else $("conn").textContent="上映画面から開いてください。";