"use strict";

// 発表中だけ残る短いネオン軌跡。カードの名前を隠さない。
function swapTrail(index) {
  const count = 26, data = new Float32Array(count * 3);
  const geometry = new THREE.BufferGeometry();
  const attr = new THREE.BufferAttribute(data, 3);
  attr.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute("position", attr);
  geometry.setDrawRange(0, 0);
  const material = new THREE.LineBasicMaterial({
    color: index ? 0xffd78c : 0xa8eaff, transparent: true, opacity: .8, depthWrite: false,
  });
  const line = new THREE.Line(geometry, material);
  line.frustumCulled = false;
  V.stage.add(line);
  let used = 0;
  return {
    push(p) {
      if (used === count) data.copyWithin(0, 3);
      else used++;
      const n = (used - 1) * 3;
      data[n] = p.x; data[n + 1] = p.y; data[n + 2] = p.z - .10;
      geometry.setDrawRange(0, used); attr.needsUpdate = true;
    },
    dispose() { line.removeFromParent(); geometry.dispose(); material.dispose(); },
  };
}

async function feintSwap(list, cards, k, reveal) {
  const actual = list.map(x => x.key);
  const wrong = [actual[1], actual[0]];
  const paths = cards.map((card, i) => {
    const from = card.position.clone();
    const hover = plateLocal(wrong[i]).add(v3(0, .48, .34));
    return { card, from, hover, end: plateLocal(actual[i]),
      arc: from.clone().lerp(hover, .5).add(v3(0, 1.45, .55)) };
  });
  const trails = [];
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

    cloneSfx("whoosh1.mp3", { vol: .6, rate: .95 });
    await tween(1750, t => paths.forEach(({ card, from, arc, hover }) => {
      card.position.copy(bez(from, arc, hover, t));
      card.scale.setScalar(lerp(k, 1.1, t));
    }), ease.inOut);

    // 2枚とも別の人の席の直前で困惑。まだどの席も確定させない。
    const midpoint = paths[0].hover.clone().lerp(paths[1].hover, .5).add(v3(0, .95, .4));
    cloneSfx("stop1.mp3", { vol: .36 });
    bubble("…ん？", midpoint, 790);
    cloneSfx("question.mp3", { vol: .46, delay: .1 });
    await tween(850, t => paths.forEach(({ card, hover }, i) => {
      card.position.copy(hover).add(v3(.07 * Math.sin(t * Math.PI * 4), .06 * Math.sin(t * Math.PI), 0));
      card.rotation.z = (i ? -1 : 1) * .085 * Math.sin(t * Math.PI * 4);
    }), ease.linear);
    bubble("逆だ！", midpoint, 850);
    cloneSfx("switch1.mp3", { vol: .65, rate: 1.06 });
    await sleep(420);

    // 同時に交換する。交差する中央で上下に十分な距離を確保。
    cards.forEach((_, i) => trails.push(swapTrail(i)));
    const crossing = paths.map((entry, i) => {
      const from = entry.card.position.clone();
      const center = from.clone().lerp(entry.end, .5);
      center.y += i ? -.95 : 2.5;
      center.z += i ? .4 : 1.0;
      return { ...entry, from, center };
    });
    cloneSfx("whoosh2.mp3", { vol: .54, pan: -.45, rate: 1.08 });
    cloneSfx("whoosh3.mp3", { vol: .49, pan: .45, rate: 1.18, delay: .11 });
    await tween(2050, t => crossing.forEach(({ card, from, center, end }, i) => {
      card.position.copy(bez(from, center, end, t));
      card.scale.setScalar(lerp(1.1, 1, t));
      card.rotation.set(0, 0, (i ? -.10 : .10) * Math.sin(Math.PI * t));
      trails[i].push(card.position);
    }), ease.inOut);
    trails.forEach(trail => trail.dispose()); trails.length = 0;
    cloneSfx("chime1.mp3", { vol: .45 });
    await Promise.all(cards.map((card, i) => landCard(card, list[i].s, actual[i])));
    await sleep(450);
  } finally {
    trails.forEach(trail => trail.dispose());
    focusAnnouncement([], true);
  }
}
