"use strict";

async function feintSwap(list, cards, faces, sizes) {
  const start = cards.map(card => card.position.clone());
  const targets = list.map(({ key }) => feintAboveSeat(key, 1.35));
  const wrong = start.map((point, i) => {
    const position = point.clone().lerp(targets[1 - i], .46);
    position.x = -Math.sign(faces[i].x) * V.visW * .28;
    return position;
  });
  const across = faces.map(face => v3(Math.sign(face.x) * V.visW * .22, V.visH * .11, -.65));
  const arcs = start.map((point, i) => point.clone().lerp(wrong[i], .6).add(v3(0, V.visH * .17, .6)));
  sfx("whoosh", { vol: .6 });
  await tween(1540, t => cards.forEach((card, i) => {
    feintPose(card, bez(start[i], arcs[i], wrong[i], t), lerp(sizes.back, sizes.back * .76, t), i ? -.13 : .13);
  }));

  const cross = wrong.map((point, i) => {
    const middle = point.clone().lerp(across[i], .5);
    middle.y += V.visH * (i ? -.22 : .27);
    middle.z += i ? -1.5 : 1.45;
    return middle;
  });
  sfx("phase", { vol: .55 });
  await tween(1130, t => cards.forEach((card, i) => {
    const direction = i ? -1 : 1;
    feintPose(card, bez(wrong[i], cross[i], across[i], t), sizes.back * .76, direction * .42 * Math.sin(Math.PI * t));
  }));

  sfx("whoosh", { vol: .45, rate: 1.16 });
  await tween(1280, t => cards.forEach((card, i) => {
    const turn = across[i].clone().lerp(targets[i], .30).add(v3(0, V.visH * .13, 0));
    feintPose(card, bez(across[i], turn, faces[i], t), lerp(sizes.back * .76, sizes.face, t), 0);
  }));
}
