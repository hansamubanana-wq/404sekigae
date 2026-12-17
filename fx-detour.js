"use strict";

// 前後・左右とも大きく動く組み合わせを、2人分まとめて選ぶ。
function detourSeatKeys(list, pool) {
  const actual = list.map(x => x.key);
  const reserved = new Set([...actual, FRONT_ROW.key, ...REAR_EDGE_SEATS]);
  const available = [...new Set(pool)].filter(key => !reserved.has(key) && V.seat[key]).sort();
  const coords = key => key.split("-").map(Number);
  const delta = (a, b) => {
    const [ar, ac] = coords(a), [br, bc] = coords(b);
    return [Math.abs(ar - br), Math.abs(ac - bc)];
  };
  function score(key, i) {
    const [dr, dc] = delta(actual[i], key);
    // 単なる左右入れ替えより、奥行きと斜めの大移動を優先。
    const diagonal = dr >= 2 && dc >= 2 ? 35 : 0;
    const other = actual[1 - i];
    const [or, oc] = other ? delta(other, key) : [9, 9];
    const nearOther = Math.max(0, 3 - (or + oc)) * 12;
    return diagonal + 8 * dr + 4 * dc + 5 * Math.min(dr, dc) - nearOther;
  }
  if (available.length < 2) return actual.map((key, i) => available[i] ?? key);
  let best = [available[0], available[1]], bestScore = -Infinity;
  for (const a of available) for (const b of available) {
    if (a === b) continue;
    const sa = score(a, 0), sb = score(b, 1);
    const [gapR, gapC] = delta(a, b);
    // 片方だけ遠い組や、仮の2席が隣接する組を避ける。
    const value = sa + sb + .65 * Math.min(sa, sb) + 2 * Math.min(gapR + gapC, 4);
    if (value > bestScore) { bestScore = value; best = [a, b]; }
  }
  return best;
}

// ステージのローカル座標でも、実際の教室の真上に弧を描く。
function detourLift(key, height) {
  return feintAboveSeat(key, height).sub(feintAboveSeat(key, 0));
}

async function feintDetour(list, cards, k, reveal) {
  const actual = list.map(x => x.key);
  const wrong = detourSeatKeys(list, pendingExcept(list));
  const flights = cards.map((card, i) => {
    const from = card.position.clone();
    const hover = plateLocal(wrong[i]).add(v3(0, .42, .35));
    const end = plateLocal(actual[i]);
    const lift = detourLift(wrong[i], 2.0 + i * .65);
    return { card, from, hover, end, control: from.clone().lerp(hover, .5).add(lift) };
  });
  try {
    focusAnnouncement(wrong, false, true);
    cards.forEach(card => { card.visible = true; card.rotation.set(0, 0, 0); });
    cloneSfx("phase1.mp3", { vol: .42, rate: 1.1 });
    await tween(620, t => cards.forEach(card => {
      card.scale.setScalar(k * lerp(.75, 1, t));
      setGroupOpacity(card, t);
    }), ease.out);
    protectGrooveNames(1800);
    cloneSfx("jingle_reveal.mp3", { vol: .72 });
    reveal();
    await sleep(1050);
    await veil(false, 300);

    cloneSfx("whoosh1.mp3", { vol: .63, rate: .95 });
    await tween(1900, t => flights.forEach(({ card, from, control, hover }) => {
      card.position.copy(bez(from, control, hover, t));
      card.scale.setScalar(lerp(k, 1.1, t));
    }), ease.inOut);

    // 名札は席の少し手前で停止。偽の席を確定させない。
    const changed = wrong.some((key, i) => key !== actual[i]);
    if (changed) {
      const midpoint = flights[0].hover.clone().lerp(flights.at(-1).hover, .5).add(v3(0, .95, .3));
      cloneSfx("stop1.mp3", { vol: .38, rate: 1.18 });
      bubble("あれ…？", midpoint, 780);
      cloneSfx("question.mp3", { vol: .46, delay: .1 });
      await tween(800, t => flights.forEach(({ card, hover }, i) => {
        card.position.copy(hover).add(v3(0, .055 * Math.sin(t * Math.PI * 2), 0));
        card.rotation.z = (i ? -1 : 1) * .075 * Math.sin(t * Math.PI * 2);
      }), ease.linear);
      bubble("ここじゃない！", midpoint, 790);
      cloneSfx("switch1.mp3", { vol: .60, rate: 1.1 });
      await tween(700, t => flights.forEach(({ card, hover }, i) => {
        card.position.copy(hover).addScaledVector(detourLift(wrong[i], 1.1 + i * .25), t);
        card.rotation.z = (i ? -.17 : .17) * Math.sin(Math.PI * t);
      }), ease.inOut);
    }

    focusAnnouncement(actual, false, true);
    cloneSfx("whoosh2.mp3", { vol: .67, rate: 1.12 });
    const redirects = flights.map((entry, i) => {
      const from = entry.card.position.clone();
      const lift = detourLift(actual[i], 3.0 + i * .9);
      return { ...entry, from, control: from.clone().lerp(entry.end, .5).add(lift) };
    });
    await tween(1850, t => redirects.forEach(({ card, from, control, end }, i) => {
      card.position.copy(bez(from, control, end, t));
      card.scale.setScalar(lerp(1.1, 1, t));
      card.rotation.set(0, 0, (i ? -.12 : .12) * Math.sin(Math.PI * t));
    }), ease.inOut);
    await Promise.all(cards.map((card, i) => landCard(card, list[i].s, actual[i])));
    await sleep(550);
  } finally {
    focusAnnouncement([], true);
  }
}
