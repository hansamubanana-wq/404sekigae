"use strict";

async function feintDetour(list, cards, faces, sizes) {
  const start = cards.map(card => card.position.clone());
  const destinations = list.map(({ key }) => feintAboveSeat(key, 1.05));
  const candidates = pendingExcept(list).filter(key => key !== FRONT_ROW.key)
    .map(key => feintAboveSeat(key, 1.05));
  const wrong = candidates.reduce((best, point) =>
    Math.abs(point.x - destinations[0].x) > Math.abs(best.x - destinations[0].x) ? point : best,
    candidates[0] ?? destinations[0].clone().add(v3(-V.visW * .22, 0, 0)));
  const approach = [wrong, start[1].clone().lerp(destinations[1], .67)];
  const arc = start.map((point, i) => point.clone().lerp(approach[i], .5).add(v3(0, V.visH * .19, .9)));
  const drift = [wrong.clone().sub(start[0]).normalize().multiplyScalar(.31), v3(0, .28, -.16)];
  sfx("whoosh", { vol: .55 });
  await tween(1760, t => cards.forEach((card, i) => {
    feintPose(card, bez(start[i], arc[i], approach[i], t), lerp(sizes.back, sizes.back * .7, t), i ? .10 : -.17);
  }), ease.out);
  sfx("tick", { vol: .55, pan: panOf(wrong) });
  await tween(470, t => cards.forEach((card, i) => {
    feintPose(card, approach[i].clone().addScaledVector(drift[i], t), sizes.back * .7, i ? .10 : lerp(-.17, .23, t));
  }), ease.linear);

  const turn = cards.map(card => card.position.clone());
  const bend = [destinations[0].clone().lerp(faces[0], .36), destinations[1].clone().lerp(faces[1], .58)];
  bend[0].y += V.visH * .22;
  bend[1].y += V.visH * .13;
  sfx("switch", { vol: .5, pan: panOf(wrong) });
  await tween(1650, t => cards.forEach((card, i) => {
    feintPose(card, bez(turn[i], bend[i], faces[i], t), lerp(sizes.back * .7, sizes.face, t),
      (i ? -.15 : .35) * Math.sin(Math.PI * t));
  }));
}
