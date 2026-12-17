"use strict";

async function feintRebound(list, cards, faces, sizes) {
  const start = cards.map(card => card.position.clone());
  const low = list.map(({ key }) => feintAboveSeat(key, .76));
  const arc = start.map((point, i) => point.clone().lerp(low[i], .42).add(v3(0, V.visH * .26, -.7)));
  sfx("down", { vol: .55 });
  await tween(1840, t => cards.forEach((card, i) => {
    feintPose(card, bez(start[i], arc[i], low[i], t), lerp(sizes.back, sizes.back * .72, t),
      (i ? .23 : -.23) * Math.sin(Math.PI * t));
  }), ease.in);

  sfx("boing", { vol: .47, rate: .82 });
  low.forEach((point, i) => burst(point, hdr(HEX[list[i].s.gender], 1.7), 18, 1.3, { life: .55, size: .04 }));
  const rebound = low.map((point, i) => point.clone().lerp(faces[i], .48).add(v3(0, V.visH * .64, -.9)));
  await tween(2030, t => cards.forEach((card, i) => {
    const travel = t * (2 - t);
    feintPose(card, bez(low[i], rebound[i], faces[i], travel), lerp(sizes.back * .72, sizes.face, travel),
      (i ? -.25 : .25) * Math.sin(Math.PI * travel));
  }), ease.linear);
}
