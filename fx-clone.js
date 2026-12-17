"use strict";

async function feintClone(list, cards, faces, sizes) {
  const group = new THREE.Group();
  const shell = new THREE.MeshBasicMaterial({ color: 0x15203f, transparent: true });
  const rim = new THREE.MeshBasicMaterial({
    color: hdr(0x65d8ff, 1.65), transparent: true, depthWrite: false,
  });
  const copies = Array.from({ length: 8 }, () => {
    const copy = new THREE.Group();
    copy.add(new THREE.Mesh(V.card.body.geometry, shell), new THREE.Mesh(V.card.rim.geometry, rim));
    group.add(copy);
    return copy;
  });
  V.stage.add(group);
  const swarm = [...cards, ...copies];
  const start = cards.map(card => card.position.clone());

  function orbit(card, i, t, spread) {
    const angle = i * Math.PI * .2 + t * Math.PI * 3.6;
    const route = v3(
      V.visW * .35 * Math.cos(angle),
      V.visH * (.25 * Math.sin(angle) + .08 * Math.sin(angle * 2 + t * 2)),
      -2.2 + 1.9 * Math.sin(angle + t * 4),
    );
    const point = start[i % cards.length].clone().lerp(route, spread);
    feintPose(card, point, sizes.back * (i < cards.length ? lerp(1, .67, spread) : lerp(.1, .69, spread)),
      .42 * Math.cos(angle) * spread);
  }

  try {
    sfx("switch", { vol: .6 });
    await tween(850, t => swarm.forEach((card, i) => orbit(card, i, 0, t)));
    sfx("whoosh", { vol: .56, rate: .75 });
    await tween(2150, t => swarm.forEach((card, i) => orbit(card, i, t, 1)), ease.linear);
    const from = cards.map(card => card.position.clone());
    copies.forEach(copy => burst(copy.position, hdr(0x87ddff, 1.65), 8, .85, { life: .68, size: .041, grav: -.35 }));
    sfx("magic", { vol: .54 });
    await tween(1120, t => {
      shell.opacity = rim.opacity = 1 - clamp01(t * 1.8);
      copies.forEach((copy, i) => {
        orbit(copy, i + cards.length, 1 + t * .14, 1);
        copy.scale.multiplyScalar(1 - t * .72);
      });
      cards.forEach((card, i) => {
        const control = from[i].clone().lerp(faces[i], .5).add(v3(0, V.visH * .2, -.4));
        feintPose(card, bez(from[i], control, faces[i], t), lerp(sizes.back * .67, sizes.face, t),
          Math.cos(i * Math.PI * .2 + Math.PI * 3.6) * .42 * (1 - t));
      });
    });
  } finally {
    group.removeFromParent();
    shell.dispose();
    rim.dispose();
  }
}
