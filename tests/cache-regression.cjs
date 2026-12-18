const fs=require("node:fs"), vm=require("node:vm"), assert=require("node:assert/strict");
const listeners={}, cacheMap=new Map([["http://localhost/index.html",new Response("<html>ok</html>")]]);
const deleted=[], installed=[];
const origin="http://localhost", vaultVideo="media/vault/vault-reveal-v3.mp4?v=6";
const oldCaches=[...Array.from({length:65},(_,i)=>`sekigae-v${47+i}`),"sekigae-v115","sekigae-v116","sekigae-v117","sekigae-v118","sekigae-v119","sekigae-v120","sekigae-v121","sekigae-v122","sekigae-v123","sekigae-v124","sekigae-v125","sekigae-v126","sekigae-v127","sekigae-v128","sekigae-v129","sekigae-v130","sekigae-v131","sekigae-v132","sekigae-v133","sekigae-v134","sekigae-v135","sekigae-v136","sekigae-v137","sekigae-v138"];
const cache={match:async req=>cacheMap.get(typeof req==="string"?new URL(req,"http://localhost/").href:req.url)?.clone(),put:async()=>{},addAll:async urls=>installed.push(...urls)};
const context={self:{registration:{scope:origin+"/"},addEventListener:(n,f)=>listeners[n]=f,skipWaiting:async()=>{},clients:{claim:async()=>{}}},
caches:{open:async()=>cache,keys:async()=>[...oldCaches,"sekigae-v146","other-app"],delete:async k=>deleted.push(k)},
location:{origin:"http://localhost"},fetch:async()=>{throw Error("offline")},URL,Response};
vm.runInNewContext(fs.readFileSync("sw.js","utf8"),context);
(async()=>{
  let p; listeners.activate({waitUntil:v=>p=v}); await p;
  assert.deepEqual(deleted,oldCaches);
  listeners.install({waitUntil:v=>p=v}); await p;
  for (const asset of [
    "media/mc/cup-label.woff2", "fx-audience.js", "fx-audience.css", "fx-crane.js","fx-detour.js","fx-clone.js","fx-swap.js","fx-rebound.js","fx-suction.js","fx-toast.js","fx-rabbit.js",
    vaultVideo,"vault-party.js","vault-choreo.js","vault-closeup.js","desk-vault.js","media/vault-last.webp",
    "vault-book.js", "media/vault/narration-paper.webp","media/vault/narration-mincho.woff2",
    "media/vault/voice/party-bgm.m4a","media/vault/voice/caught-bgm.m4a",
    ...["mc1","mc2","man1","mc3","woman1","mc6","mc4","mc5"].map(name=>`media/vault/voice/${name}.wav`),
  ]) {
    assert.ok(installed.includes(asset), `${asset} is precached`);
    assert.ok(fs.existsSync(asset.split("?")[0]), `${asset} is present on disk`);
  }
  const offlineVideo=origin+"/"+vaultVideo;
  cacheMap.set(offlineVideo,new Response("cached video"));
  const request=async(url,mode,range=false)=>{let result;listeners.fetch({request:{url,mode,method:"GET",headers:{has:name=>range&&name==="range"}},respondWith:p=>result=p});return await result;};
  assert.equal((await request("http://localhost/missing.js","cors")).status,503);
  assert.equal(await (await request("http://localhost/unknown","navigate")).text(),"<html>ok</html>");
  assert.equal(await (await request("http://localhost/index.html","cors")).text(),"<html>ok</html>");
  assert.equal(await (await request(offlineVideo,"cors")).text(),"cached video");
  assert.equal(await request(offlineVideo,"cors",true),undefined);
  console.log("Service Worker offline fallback and cache isolation checks passed.");
})().catch(e=>{console.error(e);process.exitCode=1;});
