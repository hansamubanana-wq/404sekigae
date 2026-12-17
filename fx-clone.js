"use strict";

// 本物と未発表の席をできるだけ離す。2人に同じ数の分身を割り当てる。
function cloneSeatKeys(list, pool) {
  const actual = list.map(x => x.key);
  const candidates = [...new Set(pool)].filter(key =>
    !actual.includes(key) && key !== FRONT_ROW.key && !REAR_EDGE_SEATS.includes(key) && V.seat[key]
  ).sort();
  const chosen = [];
  const count = Math.min(4, Math.floor(candidates.length / list.length) * list.length);
  while (chosen.length < count) {
    const anchors = [...actual, ...chosen].map(plateLocal);
    let best = 0, score = -Infinity;
    candidates.forEach((key, i) => {
      const point = plateLocal(key);
      const gap = Math.min(...anchors.map(anchor => point.distanceToSquared(anchor)));
      if (gap > score) { best = i; score = gap; }
    });
    chosen.push(candidates.splice(best, 1)[0]);
  }
  return chosen;
}

// ネオンの薄い煙。粒子数を固定し、フラッシュやランダムな動きを使わない。
function cloneSmoke() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext("2d");
  const gradient = ctx.createRadialGradient(32, 32, 2, 32, 32, 32);
  gradient.addColorStop(0, "rgba(255,255,255,0.94)");
  gradient.addColorStop(.42, "rgba(220,237,255,0.76)");
  gradient.addColorStop(1, "rgba(180,208,255,0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 64, 64);
  const texture = new THREE.CanvasTexture(canvas);
  const geometry = new THREE.PlaneGeometry(1, 1);
  const material = new THREE.MeshBasicMaterial({
    map: texture, color: 0xaac7ee, transparent: true, depthWrite: false, opacity: 0,
  });
  const group = new THREE.Group();
  const clouds = Array.from({ length: 7 }, () => {
    const cloud = new THREE.Mesh(geometry, material);
    group.add(cloud);
    return cloud;
  });
  group.visible = false;
  V.stage.add(group);
  return {
    async vanish(card) {
      const start = card.position.clone(), size = card.scale.x;
      group.position.copy(start).add(v3(0, 0, .4));
      group.visible = true;
      await tween(510, t => {
        material.opacity = .8 * Math.sin(Math.PI * t);
        clouds.forEach((cloud, i) => {
          const angle = i * Math.PI * 2 / 6;
          const radius = i === 6 ? 0 : .22 + .65 * t;
          cloud.position.set(Math.cos(angle) * radius * size,
            (Math.sin(angle) * radius + .36 * t) * size, i * .012);
          cloud.scale.setScalar(size * (.45 + .75 * t));
        });
        const fade = clamp01(t / .52);
        card.scale.setScalar(size * (1 - .65 * fade));
        setGroupOpacity(card, 1 - fade);
      }, ease.linear);
      dropCard(card);
      group.visible = false;
    },
    dispose() {
      group.removeFromParent();
      geometry.dispose(); material.dispose(); texture.dispose();
    },
  };
}

// 固定の既存素材を使い、分身の出現・移動・消失に音を合わせる。
function cloneSfx(file, options) {
  const buffer = SND.buf[file];
  if (SND.ctx?.state === "running" && buffer) return playSfxBuffer(buffer, options);
}

async function feintClone(list, cards, k, reveal) {
  const fakeKeys = cloneSeatKeys(list, pendingExcept(list));
  const copies = [];
  const entries = list.map(({ key, s }, i) => ({ card: cards[i], key, s, owner: i, real: true }));
  const smoke = cloneSmoke();
  try {
    // まず名前を大きく読ませる。分身にも本物と同じ表面を使う。
    cards.forEach(card => { card.visible = true; card.rotation.set(0, 0, 0); });
    focusAnnouncement([...list.map(x => x.key), ...fakeKeys], false, true);
    cloneSfx("phase1.mp3", { vol: .42, rate: 1.1 });
    await tween(620, t => cards.forEach(card => {
      card.scale.setScalar(k * lerp(.75, 1, t));
      setGroupOpacity(card, t);
    }), ease.out);
    protectGrooveNames(1800);
    cloneSfx("jingle_reveal.mp3", { vol: .72 });
    reveal();
    await sleep(1050);

    fakeKeys.forEach((key, index) => {
      const owner = index % list.length;
      const { s } = list[owner], source = cards[owner];
      const card = pairCard(s, source.userData.label, k);
      card.position.copy(source.position);
      card.visible = false;
      copies.push(card);
      entries.push({ card, key, s, owner, real: false });
    });

    // 2段に並ぶ同名カードを一度見せてから、全員同時に別々の席へ。
    const perName = 1 + fakeKeys.length / list.length;
    const splitSize = Math.min(k * .54, V.visW * .78 / (perName * FACE_W * 1.16));
    const split = entries.map(entry => {
      const siblings = entries.filter(e => e.owner === entry.owner).sort((a, b) =>
        plateLocal(a.key).x - plateLocal(b.key).x);
      const index = siblings.indexOf(entry);
      return {
        ...entry, from: entry.card.position.clone(),
        spread: v3((index - (perName - 1) / 2) * FACE_W * splitSize * 1.16,
          (entry.owner === 0 ? 1 : -1) * FACE_H * splitSize * .65, 0),
        seat: plateLocal(entry.key).add(v3(0, .12, .15)),
      };
    });
    copies.forEach(card => { card.visible = true; });
    cloneSfx("switch1.mp3", { vol: .6 });
    cloneSfx("pop1.mp3", { vol: .36, rate: 1.08, pan: -.55, delay: .13 });
    cloneSfx("pop1.mp3", { vol: .36, rate: 1.24, pan: .55, delay: .29 });
    await tween(650, t => split.forEach(({ card, from, spread }) => {
      card.position.lerpVectors(from, spread, t);
      card.scale.setScalar(lerp(k, splitSize, t));
    }), ease.inOut);
    await sleep(350);
    await veil(false, 300);
    cloneSfx("whoosh1.mp3", { vol: .64, rate: .86 });
    cloneSfx("whoosh2.mp3", { vol: .30, rate: 1.14, delay: .34 });
    const flights = split.map(entry => ({
      ...entry, control: entry.spread.clone().lerp(entry.seat, .48).add(v3(0, 1.5, .8)),
    }));
    await tween(1500, t => flights.forEach(({ card, spread, control, seat }) => {
      card.position.copy(bez(spread, control, seat, t));
      card.scale.setScalar(lerp(splitSize, 1.1, t));
    }), ease.inOut);
    cloneSfx("land1.mp3", { vol: .55, rate: 1.15 });
    cloneSfx("tick.mp3", { vol: .23, delay: .10 });
    await sleep(650);

    // 偽の席は最後まで確定させない。1枚ずつ煙で消し、本物だけ残す。
    const remaining = new Set(entries.map(entry => entry.key));
    for (const [index, entry] of entries.filter(e => !e.real).entries()) {
      const pan = panOf(entry.card.position);
      cloneSfx("pop2.mp3", { vol: .62, rate: 1 + index * .08, pan });
      cloneSfx("magic2.mp3", { vol: .36, rate: 1.35, pan, delay: .035 });
      await smoke.vanish(entry.card);
      remaining.delete(entry.key);
      focusAnnouncement([...remaining], false, true);
      await sleep(130);
    }
    cloneSfx("chime1.mp3", { vol: .52, rate: 1.16 });
    await sleep(350);
    const finish = cards.map((card, i) => ({
      card, from: card.position.clone(), to: plateLocal(list[i].key),
    }));
    await tween(300, t => finish.forEach(({ card, from, to }) => {
      card.position.lerpVectors(from, to, t);
      card.scale.setScalar(lerp(1.1, 1, t));
    }), ease.out);
    await Promise.all(cards.map((card, i) => landCard(card, list[i].s, list[i].key)));
    await sleep(450);
  } finally {
    copies.forEach(dropCard);
    smoke.dispose();
    focusAnnouncement([], true);
  }
}
