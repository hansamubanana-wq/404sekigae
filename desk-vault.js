"use strict";

function buildDeskVault() {
  const key = FRONT_ROW.key;
  const { x, z } = seatXZ(key);
  const seat = V.seat[key];
  const group = new THREE.Group();
  group.name = "Front-row desk vault";
  // 旧小道具と同じ机上の基準点。金庫の底をこの点から天板まで下げる。
  const anchor = v3(x, .66, z + .1);
  const floor = DESK_SURFACE_Y - anchor.y;
  group.position.copy(anchor);
  group.visible = false;

  const steel = stdMat(0xa4a9be, { metalness: .86, roughness: .25, envMapIntensity: 1.15, vertexColors: true });
  const darkSteel = stdMat(0x34374d, { metalness: .65, roughness: .31 });
  const brass = stdMat(0xd9a052, { metalness: .76, roughness: .24, envMapIntensity: 1.35, emissive: 0x301304 });
  const recess = new THREE.MeshBasicMaterial({ color: 0x160f21 });
  const inside = new THREE.MeshBasicMaterial({ color: hdr(0xffb351, 2), transparent: true, opacity: 0, depthWrite: false });
  const gleam = new THREE.Sprite(new THREE.SpriteMaterial({
    map: V.tex.glow, color: hdr(0xffc569, 1.7), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  gleam.position.set(-.225, floor + .34, .199);
  gleam.scale.set(.28, .55, 1);
  gleam.visible = false;

  const add = (parent, geometry, material, x, y, z) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  };
  const turned = profile => new THREE.LatheGeometry(profile.map(p => new THREE.Vector2(...p)), 40).rotateX(Math.PI / 2);
  // 広い鋼面に青紫と金の反射を入れる。会場の環境マップも同じマテリアルに効く。
  const polished = profile => {
    const geo = turned(profile);
    const p = geo.attributes.position;
    const colors = [];
    for (let i = 0; i < p.count; i++) {
      const a = Math.atan2(p.getY(i), p.getX(i));
      const band = angle => Math.max(0, Math.cos(a - angle)) ** 34;
      const violet = band(2.72) + .55 * band(-.54);
      const blue = band(-2.5) + .40 * band(.55);
      const warm = band(1.43) + .55 * band(-1.55);
      colors.push(.42 + .70 * violet + .74 * warm, .44 + .15 * violet + .38 * blue + .44 * warm,
        .59 + .65 * violet + .85 * blue + .14 * warm);
    }
    geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    return geo;
  };
  const center = floor + .325;
  add(group, new V.RoundedBox(1.02, .65, .49, 1, .043), darkSteel, 0, center, -.115);
  add(group, polished([[.271, .136], [.312, .136], [.321, .155], [.319, .168], [.272, .168]]), steel, -.045, center, 0);
  add(group, turned([[.280, .166], [.288, .166], [.287, .176], [.280, .176]]), brass, -.045, center, 0);
  add(group, new THREE.CircleGeometry(.281, 40), recess, -.045, center, .149);
  add(group, new THREE.CircleGeometry(.276, 40), inside, -.045, center, .156);

  const hinge = new THREE.Group();
  hinge.position.set(.254, center, .183);
  group.add(hinge, gleam);
  const door = new THREE.Group();
  door.position.x = -.299;
  hinge.add(door);
  add(door, polished([[0, -.015], [.259, -.015], [.276, 0], [.276, .025], [.260, .038],
    [.205, .041], [.190, .032], [0, .032]]), steel, 0, 0, 0);
  add(door, turned([[.244, .037], [.250, .037], [.250, .043], [.244, .043]]), brass, 0, 0, 0);
  add(door, turned([[.155, .031], [.161, .031], [.161, .037], [.155, .037]]), brass, 0, 0, 0);
  add(door, turned([[0, .035], [.043, .035], [.052, .049], [.050, .070], [0, .070]]), brass, 0, 0, 0);

  const ringBolts = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.010, 0), brass, 24);
  const spokes = new THREE.InstancedMesh(new THREE.CylinderGeometry(.007, .010, .118, 8), brass, 8);
  const tips = new THREE.InstancedMesh(new THREE.SphereGeometry(.010, 8, 4), brass, 8);
  const ticks = new THREE.InstancedMesh(new THREE.BoxGeometry(.0028, .008, .002), brass, 12);
  const part = new THREE.Object3D();
  function radial(mesh, count, radius, z) {
    for (let i = 0; i < count; i++) {
      const a = i * Math.PI * 2 / count;
      part.position.set(Math.sin(a) * radius, Math.cos(a) * radius, z);
      part.rotation.z = -a;
      part.updateMatrix();
      mesh.setMatrixAt(i, part.matrix);
    }
  }
  radial(ringBolts, 24, .265, .034);
  radial(spokes, 8, .097, .066);
  radial(tips, 8, .157, .066);
  door.add(ringBolts, spokes, tips);

  const dial = new THREE.Group();
  dial.position.set(.369, center + .012, .148);
  group.add(dial);
  add(dial, turned([[0, 0], [.082, 0], [.082, .018], [.070, .025], [0, .025]]), brass, 0, 0, 0);
  add(dial, new THREE.CircleGeometry(.063, 24), recess, 0, 0, .026);
  add(dial, turned([[0, .026], [.034, .026], [.041, .036], [.038, .054], [0, .054]]), brass, 0, 0, 0);
  radial(ticks, 12, .054, .028);
  dial.add(ticks);
  const pin = new THREE.CylinderGeometry(.032, .032, .105, 12);
  const pinCap = new THREE.CylinderGeometry(.033, .033, .012, 12);
  for (const offset of [-.180, .180]) {
    add(group, pin, darkSteel, hinge.position.x, center + offset, .188);
    add(group, pinCap, brass, hinge.position.x, center + offset + .053, .188);
    add(group, pinCap, brass, hinge.position.x, center + offset - .053, .188);
  }

  let landing = false;
  const sync = () => {
    const waiting = hidden.has(key);
    group.visible = waiting || landing;
    seat.pivot.visible = !waiting;
    if (group.visible) group.position.set(anchor.x + (seat.rippleX || 0), anchor.y + (seat.rippleY || 0), anchor.z + (seat.rippleZ || 0));
  };
  V.scene.add(group);
  addFrameHook(sync);
  return {
    warmup(visible) { group.visible = gleam.visible = visible; },
    async open() {
      if (!hidden.has(key) || landing) return;
      landing = gleam.visible = true;
      try {
        await tween(700, t => {
          hinge.rotation.y = .46 * ease.out(clamp01(t / .55));
          const light = ease.out(clamp01(t / .40)) * (1 - clamp01((t - .62) / .38));
          inside.opacity = light;
          gleam.material.opacity = .58 * light;
          group.scale.setScalar(1 - .99 * ease.in(clamp01((t - .73) / .27)));
        }, ease.linear);
      } finally {
        hinge.rotation.y = inside.opacity = gleam.material.opacity = 0;
        landing = gleam.visible = false;
        group.scale.setScalar(1);
        sync();
      }
    },
  };
}
