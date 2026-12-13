const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),A=require('../arena-presentation');
assert.equal(A.english('やまだ たろう'),'TAROU YAMADA');
assert.equal(A.english('スズキ キョウコ'),'KYOUKO SUZUKI');
assert.equal(A.romanize('まっちゃ'),'matcha');assert.equal(A.romanize('しんよう'),"shin'you");
const c=vm.createContext({});vm.runInContext(fs.readFileSync('students.js','utf8')+';globalThis.roster=studentsOriginal',c);
assert.ok(c.roster.every(s=>/^[A-Z' -]+$/.test(A.english(s.kana))));
assert.equal(A.finaleEnvelope(-.1,.48),0);assert.ok(A.finaleEnvelope(.432,.48)>.99);assert.ok(A.finaleEnvelope(8*.48+.432,.48)>.99);assert.ok(A.finaleEnvelope(16,.48)<.001);
console.log('Arena presentation: all roster kana romanize, English order, finale cue envelope PASS');