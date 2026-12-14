"use strict";
const ArenaPresentation=(()=>{
 const basic={};
 for(const [kana,romaji] of [
 ["あいうえお","a i u e o"],["かきくけこ","ka ki ku ke ko"],["さしすせそ","sa shi su se so"],["たちつてと","ta chi tsu te to"],["なにぬねの","na ni nu ne no"],["はひふへほ","ha hi fu he ho"],["まみむめも","ma mi mu me mo"],["やゆよ","ya yu yo"],["らりるれろ","ra ri ru re ro"],["わをん","wa o n"],["がぎぐげご","ga gi gu ge go"],["ざじずぜぞ","za ji zu ze zo"],["だぢづでど","da ji zu de do"],["ばびぶべぼ","ba bi bu be bo"],["ぱぴぷぺぽ","pa pi pu pe po"],["ぁぃぅぇぉ","a i u e o"],["ゃゅょ","ya yu yo"],["ゔ","vu"]]){
  [...kana].forEach((k,i)=>basic[k]=romaji.split(" ")[i]);
 }
 const digraph={};
 for(const [k,r] of Object.entries({"き":"ky","ぎ":"gy","し":"sh","じ":"j","ち":"ch","ぢ":"j","に":"ny","ひ":"hy","び":"by","ぴ":"py","み":"my","り":"ry"}))
  for(const [y,v] of [["ゃ","a"],["ゅ","u"],["ょ","o"]])digraph[k+y]=r+v;
 Object.assign(digraph,{"ふぁ":"fa","ふぃ":"fi","ふぇ":"fe","ふぉ":"fo","てぃ":"ti","でぃ":"di","しぇ":"she","じぇ":"je","ちぇ":"che","うぃ":"wi","うぇ":"we","うぉ":"wo","つぁ":"tsa","つぃ":"tsi","つぇ":"tse","つぉ":"tso","ゔぁ":"va","ゔぃ":"vi","ゔぇ":"ve","ゔぉ":"vo"});
 function romanize(kana){
  const k=kana.normalize("NFKC").replace(/[ァ-ヶ]/g,x=>String.fromCharCode(x.charCodeAt(0)-96));
  let out="",geminate=false;
  for(let i=0;i<k.length;i++){
   if(k[i]==="っ"){geminate=true;continue;}
   if(k[i]==="ー"){const v=out.match(/[aeiou]$/);if(v)out+=v[0];continue;}
   let syll=digraph[k.slice(i,i+2)];if(syll)i++;else syll=basic[k[i]]??k[i];
   if(geminate){out+=syll.startsWith("ch")?"t":/^[bcdfghjklmnpqrstvwxyz]/.test(syll)?syll[0]:"";geminate=false;}
   if(k[i]==="ん"&&/^[あいうえおやゆよ]/.test(k[i+1]||""))syll="n'";
   out+=syll;
  }
  return out;
 }
 function english(kana){const p=String(kana||"").trim().split(/\s+/).filter(Boolean).map(romanize);return (p.length>1?[...p.slice(1),p[0]]:p).join(" ").toUpperCase();}
 function finaleEnvelope(age,beat){const b=Math.max(.25,beat),at=[.0,4,8,12,16,20,24],pulse=at.reduce((n,k)=>{const t=age-k*b;return Math.max(n,t<0?0:Math.sin(Math.PI*Math.min(1,t/(b*1.8))));},0);return Math.max(0,pulse);}
 // HDR intensity rises smoothly as the camera pulls away; keep the reading view unchanged.
 function stickPower(wide,distance,pulse,wave,sectorWave,ambient,final){
  const x=wide?Math.max(0,Math.min(1,(distance-2)/13)):0,q=x*x*(3-2*x);
  return .8+pulse*.55+wave*sectorWave*2+q*(1.9+pulse*.9+ambient*.95+wave*sectorWave*.9+(final?.7:0));
 }
 return {romanize,english,finaleEnvelope,stickPower};
})();
if(typeof module!=="undefined")module.exports=ArenaPresentation;