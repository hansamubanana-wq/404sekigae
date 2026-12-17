"use strict";

// 第11回は跳ね返りではなく、アリーナ中央の巨大ホログラム・ルーレット。
// URL と演出ID rebound は以前のリンクとの互換性のために維持する。
function buildArenaRoulette(rx, rz) {
  const group = new THREE.Group(), wheel = new THREE.Group();
  group.add(wheel);
  const geometries = [], materials = [];
  function material(color, opacity) {
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity,
      side: THREE.DoubleSide, depthWrite: false, toneMapped: false });
    materials.push(mat); return mat;
  }
  function mesh(geo, mat, parent = wheel) {
    geometries.push(geo);
    const item = new THREE.Mesh(geo, mat); parent.add(item); return item;
  }
  const cyan = material(0x83dfff, .82), gold = material(0xffd594, .86);
  const dim = material(0x467cbe, .23);
  const floor = material(0x6799da, .34);
  function ring(inner, outer, y, mat, parent = wheel) {
    const item = mesh(new THREE.RingGeometry(inner, outer, 96), mat, parent);
    item.rotation.x = -Math.PI / 2; item.position.y = y; item.scale.set(rx, rz, 1);
    return item;
  }
  // 床の大きな輪と、机の上に浮かぶ見やすい回転盤。
  ring(.93, 1.04, .065, floor, group);
  ring(.94, 1.01, 1.48, cyan, group);
  ring(.76, .79, 1.48, dim, group);
  ring(.98, 1.03, 1.50, gold, group);
  const tickGeo = new THREE.BoxGeometry(.075, .035, .26);
  geometries.push(tickGeo);
  for (let i = 0; i < 32; i++) {
    const a = i * Math.PI / 16, radius = i % 4 === 0 ? .86 : .90;
    const tick = new THREE.Mesh(tickGeo, i % 4 === 0 ? gold : cyan);
    tick.position.set(Math.cos(a) * rx * radius, 1.52, Math.sin(a) * rz * radius);
    tick.rotation.y = Math.PI / 2 - a;
    wheel.add(tick);
  }
  // 終点の2つの出口。実際のカードの停止位置と一致させる。
  const gateMat = material(0xffe5a5, 0);
  const gates = [0, 1].map(() => {
    const g = mesh(new THREE.RingGeometry(.52, .66, 40), gateMat, group);
    g.rotation.x = -Math.PI / 2; g.visible = false; return g;
  });
  group.visible = false;
  V.scene.add(group);
  return {
    group, wheel, gates, gateMat,
    fade(t) { cyan.opacity = .82*t; gold.opacity = .86*t; dim.opacity = .23*t; floor.opacity = .34*t; },
    dispose() { group.removeFromParent(); geometries.forEach(g=>g.dispose()); materials.forEach(m=>m.dispose()); },
  };
}

async function feintRebound(list, cards, k, reveal) {
  const actual = list.map(x => x.key);
  const rx = Math.min(4.65, (cols - 1) * SX * .43);
  const rz = Math.min(3.35, (rows - 1) * SZ * .43);
  const roulette = buildArenaRoulette(rx, rz);
  const finalAngle = Math.PI * 2.72;
  const orbitPoint = (angle, i) => {
    const a = angle + i * Math.PI;
    return toLocal(v3(Math.cos(a) * rx * .88, 2.20 + .20 * i, Math.sin(a) * rz * .88));
  };
  try {
    focusAnnouncement(actual, false, true);
    cards.forEach(card => { card.visible = true; card.rotation.set(0, 0, 0); });
    cloneSfx("phase1.mp3", { vol: .43 });
    await tween(620, t => cards.forEach(card => {
      card.scale.setScalar(k * lerp(.75, 1, t)); setGroupOpacity(card, t);
    }), ease.out);
    protectGrooveNames(1800);
    cloneSfx("jingle_reveal.mp3", { vol: .72 });
    reveal();
    await sleep(1050);
    await veil(false, 300);
    // 名前が読めた後、カードを回転盤に乗せる。
    roulette.group.visible = true; roulette.fade(0);
    const from = cards.map(card => card.position.clone());
    const entry = cards.map((_, i) => orbitPoint(0, i));
    cloneSfx("powerup1.mp3", { vol: .55, rate: .95 });
    await tween(1050, t => {
      roulette.fade(t);
      cards.forEach((card, i) => {
        card.position.lerpVectors(from[i], entry[i], t); card.scale.setScalar(lerp(k, 1.13, t));
      });
    }, ease.inOut);

    // 速度を滑らかに落として止める。カードの正面は常に観客側。
    cloneSfx("whoosh1.mp3", { vol: .47, rate: .8 });
    let lastTick = -1;
    await tween(2950, t => {
      const progress = 1 - Math.pow(1 - t, 2.4);
      const angle = finalAngle * progress;
      // 楕円の外周は固定し、目盛りだけがカードと同じ軌道で回る。
      roulette.wheel.children.forEach((mark, index) => {
        const a = angle + index * Math.PI / 16;
        const radius = index % 4 === 0 ? .86 : .90;
        mark.position.set(Math.cos(a) * rx * radius, 1.52, Math.sin(a) * rz * radius);
        mark.rotation.y = Math.PI / 2 - a;
      });
      cards.forEach((card, i) => card.position.copy(orbitPoint(angle, i)));
      const tick = Math.floor(angle / (Math.PI / 4));
      if (tick !== lastTick) {
        lastTick = tick; cloneSfx("tick.mp3", { vol: .25, rate: lerp(1.3, .84, t) });
      }
    }, ease.linear);
    roulette.gates.forEach((gate, i) => {
      const a = finalAngle + i * Math.PI;
      gate.position.set(Math.cos(a) * rx * .88, 1.55, Math.sin(a) * rz * .88);
      gate.visible = true;
    });
    cloneSfx("chime1.mp3", { vol: .57, rate: .95 });
    await tween(420, t => { roulette.gateMat.opacity = .9 * t; }, ease.out);

    // 2つの出口から本当の席へ。回転盤は徐々に消える。
    const flights = cards.map((card, i) => {
      const from = card.position.clone(), end = plateLocal(actual[i]);
      return { card, from, end, arc: from.clone().lerp(end, .5).add(v3(0, 1.25 + .7*i, .7)) };
    });
    cloneSfx("whoosh2.mp3", { vol: .63, rate: 1.15 });
    await tween(1550, t => {
      roulette.fade(1-t); roulette.gateMat.opacity = .9*(1-t);
      flights.forEach(({ card, from, arc, end }) => {
        card.position.copy(bez(from, arc, end, t)); card.scale.setScalar(lerp(1.13, 1, t));
      });
    }, ease.inOut);
    await Promise.all(cards.map((card, i) => landCard(card, list[i].s, actual[i])));
    await sleep(420);
  } finally {
    roulette.dispose();
    focusAnnouncement([], true);
  }
}
