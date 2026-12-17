"use strict";

function buildCraneRig() {
  const root = new THREE.Group();
  const cube = new THREE.BoxGeometry(1, 1, 1);
  const dark = new THREE.MeshBasicMaterial({ color: 0x101831 });
  const cyan = new THREE.MeshBasicMaterial({ color: hdr(0x38dfff, 1.8) });
  const pink = new THREE.MeshBasicMaterial({ color: hdr(0xe478ff, 1.55) });
  const frame = new THREE.Group();
  const arm = new THREE.Group();
  const head = new THREE.Group();
  root.add(frame, arm);
  arm.add(head);

  function box(parent, material, x, y, z, w, h, d) {
    const mesh = new THREE.Mesh(cube, material);
    mesh.position.set(x, y, z);
    mesh.scale.set(w, h, d);
    parent.add(mesh);
    return mesh;
  }

  const desk = new THREE.Group();
  desk.position.set(.9, -1.78, 0);
  frame.add(desk);
  box(desk, dark, 0, -.16, 0, 4.55, .32, 2.5);
  box(desk, cyan, 0, -.04, 1.26, 4.55, .045, .04);
  box(desk, pink, 0, -.26, 1.26, 4.55, .035, .04);
  box(desk, dark, 0, -.55, -.13, 3.55, .6, 1.9);
  for (const side of [-1, 1]) {
    box(desk, cyan, side * 2.27, -.04, 0, .04, .045, 2.5);
    box(frame, dark, side * 4.55, .28, -.84, .21, 4.65, .24);
    box(frame, pink, side * 4.55, .28, -.69, .042, 4.65, .04);
  }
  box(frame, dark, 0, 2.62, -.84, 9.3, .34, .32);
  box(frame, cyan, 0, 2.53, -.64, 9.3, .054, .045);

  const blanks = [
    [-.32, .04, .28, -.25], [.37, .10, .15, .26], [-.23, .16, -.20, .19],
    [.21, .22, -.22, -.16],
  ];
  for (const [x, y, z, angle] of blanks) {
    const blank = box(desk, pink, x, y, z, 1.65, .052, .88);
    blank.rotation.y = angle;
    box(blank, dark, 0, .15, 0, .95, 1, .91);
  }

  const cable = box(arm, cyan, 0, 0, 0, .073, 1, .073);
  box(arm, dark, 0, 2.58, -.1, .95, .29, .54);
  box(arm, pink, 0, 2.53, .18, .73, .064, .042);
  box(head, dark, 0, .11, 0, 1.2, .49, .56);
  box(head, cyan, 0, .20, .30, .97, .066, .05);
  box(head, pink, 0, .04, .30, .45, .08, .05);
  const jaws = [-1, 1].map(side => {
    const jaw = new THREE.Group();
    jaw.position.set(side * .52, -.05, 0);
    head.add(jaw);
    const shank = box(jaw, cyan, side * .17, -.27, 0, .135, .65, .15);
    shank.rotation.z = side * .50;
    const tip = box(jaw, pink, side * .19, -.59, 0, .36, .13, .15);
    tip.rotation.z = side * .36;
    return jaw;
  });

  return {
    root, frame,
    pose(x, y, open, tilt = 0) {
      arm.position.x = x;
      head.position.y = y;
      head.rotation.z = tilt;
      const length = Math.max(.001, 2.62 - y);
      cable.scale.y = length;
      cable.position.y = y + length / 2;
      jaws.forEach((jaw, i) => { jaw.rotation.z = (i ? 1 : -1) * open; });
    },
    dispose() {
      root.removeFromParent();
      [cube, dark, cyan, pink].forEach(resource => resource.dispose());
    },
  };
}

async function playCraneReveal(list, cards, k, reveal, travel) {
  const rig = buildCraneRig();
  const unit = Math.min(V.visW / 10.5, V.visH / 6.3);
  const ceiling = V.visH / (2 * unit) + 1;
  const pileX = .9;
  const grabY = -.90;
  const raisedY = 1.60;
  const open = .76;
  const homeXs = cards.map(card => card.position.x);
  const small = unit * 1.1;
  const yOnPile = [-1.39, -1.46];
  const zOnPile = [.10, -.16];
  const camera = V.homePos.clone().add(V.camOffset);
  const front = { pos: camera, quat: V.homeQuat };
  const closer = { pos: camera.clone().addScaledVector(V.fwd, .48), quat: V.homeQuat };
  rig.root.scale.setScalar(unit);
  V.stage.add(rig.root);

  function flatCard(card, x, y, z, tilt) {
    card.position.set(x * unit, y * unit, z * unit);
    card.rotation.set(Math.PI / 2, 0, tilt);
    card.scale.setScalar(small);
  }

  try {
    cards.forEach((card, i) => {
      flatCard(card, pileX + i * .32, yOnPile[i], i ? -.35 : zOnPile[0], i ? .12 : -.09);
      card.visible = true;
    });
    rig.pose(-2.85, ceiling, open);
    sfx("phase", { vol: .37, rate: .8 });
    await Promise.all([
      camGo(front, 550),
      tween(1050, t => rig.pose(-2.85, lerp(ceiling, 1.82, t), open)),
    ]);
    sfx("whoosh", { vol: .55, rate: .8 });
    await tween(800, t => rig.pose(lerp(-2.85, pileX, t), 1.82, open));
    await tween(665, t => rig.pose(pileX, lerp(1.82, grabY, t), open));
    sfx("metal", { vol: .72 });
    await tween(220, t => rig.pose(pileX, grabY, lerp(open, 0, t)));

    // 先に1枚だけ浮き、滑って山へ戻るところで下の1枚も引っ掛ける。
    await tween(880, t => {
      const lift = .61 * Math.pow(Math.sin(Math.PI * t), 2);
      const wobble = .19 * Math.sin(4 * Math.PI * t) * Math.sin(Math.PI * t);
      rig.pose(pileX + wobble, grabY + lift, .4 * Math.sin(Math.PI * t), wobble);
      flatCard(cards[0], pileX + wobble, yOnPile[0] + lift, zOnPile[0], -.09 + wobble * 2);
      if (cards[1]) {
        const catchUp = ease.out(clamp01((t - .76) / .24));
        flatCard(cards[1], pileX + lerp(.32, .14, catchUp),
          yOnPile[1], lerp(-.35, zOnPile[1], catchUp), .12);
      }
    }, ease.linear);
    sfx("powerup", { vol: .5, rate: .9 });
    await tween(1270, t => {
      const x = lerp(pileX, 0, t);
      const y = lerp(grabY, raisedY, t);
      rig.pose(x, y, 0);
      cards.forEach((card, i) => {
        flatCard(card, x + i * lerp(.14, .07, t), yOnPile[i] + y - grabY, zOnPile[i], i ? .12 : -.09);
      });
    });

    const lifted = cards.map(card => card.position.clone());
    await Promise.all([
      camGo(closer, 850),
      tween(850, t => cards.forEach((card, i) => {
        card.position.lerpVectors(lifted[i], v3(homeXs[i], 0, 0), t);
        card.rotation.x = lerp(Math.PI / 2, 0, t);
        card.rotation.z = lerp(i ? .12 : -.09, 0, t);
        card.scale.setScalar(lerp(small, k, t));
      })),
    ]);
    protectGrooveNames(1600);
    sfx("jingle_reveal", { vol: .8 });
    reveal();
    await sleep(300);

    await travel(() => {
      sfx("phase", { vol: .32, rate: 1.2 });
      return Promise.all([
        camHome(800),
        tween(800, t => {
          rig.pose(0, lerp(raisedY, ceiling, t), open * Math.min(1, t * 3));
          rig.frame.position.y = -3 * t;
          rig.frame.scale.y = 1 - t;
          if (t === 1) rig.root.visible = false;
        }),
      ]);
    });
  } finally {
    rig.dispose();
  }
}

async function previewCrane() {
  const originalSeats = seats;
  const keys = realSeatPositions.filter(key => key !== FRONT_ROW.key).slice(0, 2);
  const list = keys.map((key, i) => ({
    key,
    s: { no: -1 - i, gender: "boy", name: i ? "テスト二郎" : "テスト一郎", kana: i ? "てすと じろう" : "てすと いちろう" },
  }));
  const texture = (s, w, h, options) => {
    const canvas = makeCanvas(w, h);
    drawFace(canvas.getContext("2d"), w, h, s, options);
    return canvasTex(canvas);
  };
  setBusy(true);
  try {
    seats = { ...seats };
    for (const { s, key } of list) {
      seats[key] = s;
      V.plateTex[s.no] = texture(s, 512, 274, { badge: true });
      V.cardFaces[s.no] = [texture(s, 640, 342), texture(s, 1024, 548, { label: true, separateLabel: true })];
    }
    hidden = new Set(keys);
    syncAllSeats();
    show2Start(list.length);
    resetPairDeck(list.length);
    await announcePair(list, { intro: "crane", travel: "spot" });
  } catch (error) {
    notifyProblem("クレーン演出でエラーが発生しました。", error);
  } finally {
    seats = originalSeats;
    hidden.clear();
    syncAllSeats();
    for (const { s } of list) {
      V.plateTex[s.no]?.dispose();
      V.cardFaces[s.no]?.forEach(face => face.dispose());
      delete V.plateTex[s.no];
      delete V.cardFaces[s.no];
    }
    show2End();
    setBusy(false);
  }
}
