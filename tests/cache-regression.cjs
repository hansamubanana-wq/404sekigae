const fs=require("node:fs"), vm=require("node:vm"), assert=require("node:assert/strict");
const listeners={}, cacheMap=new Map([["http://localhost/index.html",new Response("<html>ok</html>")]]);
const deleted=[];
const cache={match:async req=>cacheMap.get(typeof req==="string"?new URL(req,"http://localhost/").href:req.url)?.clone(),put:async()=>{},addAll:async()=>{}};
const context={self:{addEventListener:(n,f)=>listeners[n]=f,skipWaiting:async()=>{},clients:{claim:async()=>{}}},
caches:{open:async()=>cache,keys:async()=>["sekigae-v47","sekigae-v48","sekigae-v49","sekigae-v50","sekigae-v51","sekigae-v52","sekigae-v53","sekigae-v54","sekigae-v55","sekigae-v56","sekigae-v57","sekigae-v58","sekigae-v59","sekigae-v60","sekigae-v61","sekigae-v62","sekigae-v63","sekigae-v64","sekigae-v65","sekigae-v66","sekigae-v67","sekigae-v68","sekigae-v69","sekigae-v70","sekigae-v71","sekigae-v72","sekigae-v73","sekigae-v74","sekigae-v75","sekigae-v76","sekigae-v77","sekigae-v78","sekigae-v79","sekigae-v80","sekigae-v81","sekigae-v82","sekigae-v83","sekigae-v84","sekigae-v85","sekigae-v86","other-app"],delete:async k=>deleted.push(k)},
location:{origin:"http://localhost"},fetch:async()=>{throw Error("offline")},URL,Response};
vm.runInNewContext(fs.readFileSync("sw.js","utf8"),context);
(async()=>{
  let p; listeners.activate({waitUntil:v=>p=v}); await p;
  assert.deepEqual(deleted,["sekigae-v47","sekigae-v48","sekigae-v49","sekigae-v50","sekigae-v51","sekigae-v52","sekigae-v53","sekigae-v54","sekigae-v55","sekigae-v56","sekigae-v57","sekigae-v58","sekigae-v59","sekigae-v60","sekigae-v61","sekigae-v62","sekigae-v63","sekigae-v64","sekigae-v65","sekigae-v66","sekigae-v67","sekigae-v68","sekigae-v69","sekigae-v70","sekigae-v71","sekigae-v72","sekigae-v73","sekigae-v74","sekigae-v75","sekigae-v76","sekigae-v77","sekigae-v78","sekigae-v79","sekigae-v80","sekigae-v81","sekigae-v82","sekigae-v83","sekigae-v84","sekigae-v85"]);
  const request=async(url,mode)=>{let result;listeners.fetch({request:{url,mode,method:"GET",headers:{has:()=>false}},respondWith:p=>result=p});return await result;};
  assert.equal((await request("http://localhost/missing.js","cors")).status,503);
  assert.equal(await (await request("http://localhost/unknown","navigate")).text(),"<html>ok</html>");
  assert.equal(await (await request("http://localhost/index.html","cors")).text(),"<html>ok</html>");
  console.log("Service Worker offline fallback and cache isolation checks passed.");
})().catch(e=>{console.error(e);process.exitCode=1;});