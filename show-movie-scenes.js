"use strict";

let showMovieSpace;

function buildShowMovieSpace() {
  const group = new THREE.Group();
  group.position.set(0, 540, 0);
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");
  const sea = ctx.createLinearGradient(0, 0, 0, 512);
  sea.addColorStop(0, "#06264b");
  sea.addColorStop(.5, "#083e79");
  sea.addColorStop(1, "#142553");
  ctx.fillStyle = sea;
  ctx.fillRect(0, 0, 1024, 512);
  // Equirectangular silhouettes for the neon globe.
  const continents = [
    [[-167,60],[-146,72],[-105,81],[-69,68],[-57,50],[-79,25],[-89,18],[-83,9],[-96,17],[-118,29],[-126,48]],
    [[-81,11],[-68,13],[-51,3],[-34,-7],[-42,-23],[-59,-38],[-67,-55],[-75,-40],[-72,-21]],
    [[-69,62],[-49,59],[-22,72],[-26,82],[-56,83]],
    [[-12,36],[-9,55],[9,63],[29,72],[65,75],[92,69],[132,72],[168,66],[178,55],[145,44],[135,31],[111,19],[103,2],[84,9],[76,23],[57,26],[37,36],[22,44],[7,40]],
    [[-17,33],[8,37],[32,30],[51,10],[41,-14],[32,-34],[17,-36],[7,-19],[-1,3],[-17,14]],
    [[112,-22],[131,-12],[143,-14],[154,-28],[148,-43],[124,-35],[113,-34]],
    [[130,31],[139,34],[145,45],[141,44],[135,37]], [[47,-13],[51,-17],[47,-26],[43,-23]],
  ];
  const x = lon => (lon + 180) * 1024 / 360;
  const y = lat => (90 - lat) * 512 / 180;
  ctx.strokeStyle = "rgba(91, 222, 251, .25)";
  ctx.beginPath();
  for (let lon = -180; lon < 180; lon += 15) { ctx.moveTo(x(lon), 0); ctx.lineTo(x(lon), 512); }
  for (let lat = -75; lat <= 75; lat += 15) { ctx.moveTo(0, y(lat)); ctx.lineTo(1024, y(lat)); }
  ctx.stroke();
  ctx.fillStyle = "#08797e";
  ctx.strokeStyle = "#5ff7de";
  ctx.lineWidth = 2;
  for (const continent of continents) {
    ctx.beginPath();
    continent.forEach(([lon, lat], index) => index ? ctx.lineTo(x(lon), y(lat)) : ctx.moveTo(x(lon), y(lat)));
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const globe = new THREE.Mesh(new THREE.SphereGeometry(7, 56, 32),
    new THREE.MeshBasicMaterial({ map, fog: false }));
  group.add(globe);
  const halo = new THREE.Mesh(new THREE.SphereGeometry(7.25, 44, 24), new THREE.ShaderMaterial({
    uniforms: { glow: { value: new THREE.Color(0x65bdff) } },
    vertexShader: `varying vec3 n, v;
      void main() {
        vec4 p = modelViewMatrix * vec4(position, 1.0);
        n = normalize(normalMatrix * normal); v = -p.xyz;
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: `uniform vec3 glow; varying vec3 n, v;
      void main() {
        float rim = pow(1.0 - abs(dot(normalize(n), normalize(v))), 3.0);
        gl_FragColor = vec4(glow * 1.6, rim * 0.7);
      }`,
    blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.BackSide,
  }));
  group.add(halo);
  const points = [];
  for (let i = 0; i < 640; i++) {
    const z = 1 - (i + .5) / 320, radius = Math.sqrt(1 - z * z);
    const angle = i * 2.399963, distance = 54 + i % 13;
    points.push(Math.cos(angle) * radius * distance, z * distance, Math.sin(angle) * radius * distance);
  }
  const stars = new THREE.BufferGeometry();
  stars.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  group.add(new THREE.Points(stars, new THREE.PointsMaterial({
    color: 0xa5cdff, size: 1.8, sizeAttenuation: false, fog: false,
  })));
  group.visible = false;
  V.scene.add(group);
  return { group, globe };
}

async function warmUpShowMovie() {
  showMovieSpace ||= buildShowMovieSpace();
  const { group } = showMovieSpace;
  const camera = V.camera.clone();
  camera.position.copy(group.position).add(v3(0, 2, 32));
  camera.lookAt(group.position);
  group.visible = true;
  try {
    await V.renderer.compileAsync(V.scene, camera);
    V.renderer.render(V.scene, camera);
  } finally {
    group.visible = false;
  }
}

function createShowMovieScene(cue) {
  const { scene, keys, finalPair } = cue;
  const soloSwap = scene === "swap" && keys.length === 1;
  const list = keys.map(key => ({ key, student: seats[key], seat: V.seat[key] }));
  const { k, xs } = pairLayout(list.length + Number(soloSwap));
  const home = V.homePos.clone().add(V.camOffset);
  const startRotation = V.homeQuat.clone();
  const center = list.reduce((sum, item) => sum.add(item.seat.base), v3()).multiplyScalar(1 / list.length);
  const roomWide = arenaPose("upper");
  const span = list.length > 1 ? list[0].seat.base.distanceTo(list[1].seat.base) : 0;
  const roomOffset = home.clone().sub(V.lookTarget);
  const seatDistance = Math.min(roomOffset.length(), Math.max(8, span * 1.3 / Math.min(V.camera.aspect, 1.5)));
  const seatView = camPoseLook(center.clone().add(roomOffset.setLength(seatDistance)), center);
  const position = v3();
  const look = v3();
  const { group: space, globe } = scene === "space" ? (showMovieSpace ||= buildShowMovieSpace()) : {};
  const target = V.stage.localToWorld(v3(0, .18, 0));
  const front = home.clone().sub(target);
  const landingPoints = list.map(({ seat }) => V.stage.worldToLocal(seat.base.clone()));
  const nearTargets = landingPoints.map(point => point.clone().add(v3(0, .78, .36)));
  const soloDecoy = nearTargets[0].clone().add(v3(nearTargets[0].x > 0 ? -2.2 : 2.2, 0, 0));
  const cards = xs.map((x, i) => {
    const isDummy = i >= list.length;
    const student = (list[i] || list[0]).student;
    const card = pairCard(student, "", k);
    const face = card.userData.front;
    const back = card.children[3];
    const map = face.material.map;
    const from = v3(x, .18, 0);
    const destination = nearTargets[i] || soloDecoy;
    const wrong = nearTargets[1 - i] || soloDecoy;
    const cross = v3(xs[1 - i] ?? x, .18 + (i === 0 ? .05 : 1.15), -.5 - i * .35);
    const meet = from.clone().lerp(cross, .62).add(v3(0, .42, .18));
    const send = cross.clone().lerp(destination, .35).add(v3(0, 1.3, .4));
    const approach = from.clone().lerp(wrong, .58).add(v3(0, 1.5 + i * .7, .4));
    const returnArc = wrong.clone().lerp(destination, .5).add(v3(0, 1.8 + i * .7, .55));
    const arc = from.clone().lerp(destination, .52).add(v3((i ? 1 : -1) * .55, 2, 1.05));
    if (isDummy) {
      face.visible = false;
      back.visible = false;
      card.children[1].material.color.set(0x9feaff).multiplyScalar(1.25);
    } else {
      face.material.map = back.material.map;
    }
    return { card, face, back, map, from, destination, wrong, cross, meet, send, approach, returnArc, arc, isDummy };
  });
  const seatGlow = new THREE.Color();
  const spotTargets = Array.from({ length: V.spots.length }, (_, i) => list[i % list.length].seat.base.clone().setY(0));
  const dim = V.uniforms.uDim;
  const savedDim = dim.value;
  const savedLock = V.spotLock;
  const savedLockAmt = V.spotLockAmt;
  const savedWide = V.arena?.wide;
  const savedBackground = V.scene.background;
  const spaceBlack = new THREE.Color(0x030617);
  const cameraEnabled = show2Config.camera;
  const cardFlight = scene === "pair" ? .43 : scene === "space" ? .2 : 0;
  const phase = (t, a, b) => clamp01((t - a) / (b - a));
  let isInSpace = false;

  function drawCamera(intro, flight, recovery) {
    const camera = V.camera;
    camera.position.copy(home);
    camera.quaternion.copy(startRotation);
    if (!cameraEnabled) return;
    if (scene === "space") {
      const inSpace = intro >= .38 && intro < .82;
      if (inSpace !== isInSpace) {
        space.visible = inSpace;
        V.scene.background = inSpace ? spaceBlack : savedBackground;
        isInSpace = inSpace;
      }
      if (inSpace) {
        const p = phase(intro, .38, .82);
        const distance = 8 + 28 * Math.sin(Math.PI * p) ** 1.15;
        globe.rotation.set(.11, 1.65 + .55 * p, -.08);
        camera.position.copy(space.position).add(position.set(-3 + p * 4, distance * .1, distance));
        camera.lookAt(space.position);
      } else if (intro < 1) {
        const wide = intro < .38 ? ease.in(phase(intro, 0, .38)) : (1 - ease.in(phase(intro, .82, 1)));
        camera.position.lerp(roomWide.pos, wide);
        camera.quaternion.slerp(roomWide.quat, wide);
      } else {
        const dive = ease.inOut(phase(flight, .24, 1)) * (1 - ease.inOut(recovery));
        camera.position.lerp(seatView.pos, dive);
        camera.quaternion.slerp(seatView.quat, dive);
      }
      arenaSetWide(intro < 1);
    } else if (scene === "freeze" && intro < 1) {
      const turn = ease.inOut(phase(intro, .18, 1));
      const angle = turn * Math.PI * 2;
      const lift = Math.sin(Math.PI * turn);
      const c = Math.cos(angle), s = Math.sin(angle);
      camera.position.copy(target).add(position.set(
        front.x * c + front.z * s, front.y + 1.65 * lift, front.z * c - front.x * s,
      ));
      camera.lookAt(look.copy(target).lerp(V.lookTarget, 1 - lift));
      arenaSetWide(turn > .12 && turn < .88);
    } else {
      arenaSetWide(false);
    }
  }

  function draw(t) {
    const intro = phase(t, cue.start, cue.reveal);
    const flight = phase(t, cue.reveal, cue.land);
    const recovery = phase(t, cue.land, cue.end);
    const revealed = t >= cue.reveal;
    const settled = t >= cue.land;
    const run = ease.inOut(phase(flight, cardFlight, 1));
    drawCamera(intro, flight, recovery);
    const brightness = (finalPair ? .35 : scene === "freeze" ? .24 : .13) *
      ease.out(phase(intro, 0, .4)) * (1 - ease.out(recovery));
    dim.value = savedDim * (1 - brightness);
    V.spotLock = spotTargets;
    V.spotLockAmt = (.55 + (finalPair ? .45 : .22) * flight) * (1 - recovery);

    cards.forEach(({ card, face, back, map, from, destination, wrong, cross, meet, send, approach, returnArc, arc, isDummy }, i) => {
      if (settled) {
        card.visible = false;
        if (isDummy) return;
        const { seat, student } = list[i];
        const pulse = Math.sin(Math.PI * Math.sqrt(recovery));
        seat.pivot.scale.setScalar(1 + pulse * .23);
        setDeskStrip(seat, seatGlow.setHex(HEX[student.gender]), 2.4 + 3.1 * (1 - recovery));
        return;
      }
      const rise = ease.out(phase(intro, 0, scene === "freeze" ? .18 : .8));
      card.visible = intro > 0 && (scene !== "space" || revealed);
      face.material.map = revealed ? map : back.material.map;
      card.position.copy(from);
      card.scale.setScalar(lerp(k * Math.max(.04, rise), isDummy ? .52 : 1, run));
      card.rotation.set(0, (scene === "pair" && !revealed ? -Math.PI * 2 * (1 - rise) : 0), 0);
      if (scene === "turnback") {
        if (!revealed) {
          card.position.copy(bez(from, approach, wrong, ease.inOut(intro)));
          card.rotation.z = Math.sin(intro * Math.PI) * (i ? -.34 : .34);
        } else {
          card.position.copy(bez(wrong, returnArc, destination, run));
          card.rotation.z = Math.sin(run * Math.PI) * (i ? .32 : -.32);
        }
      } else if (scene === "swap") {
        if (!revealed) {
          card.position.copy(bez(from, meet, cross, ease.inOut(intro)));
          card.rotation.z = Math.sin(Math.PI * intro) * (i ? .45 : -.45);
        } else {
          card.position.copy(bez(cross, send, destination, run));
          card.rotation.z = Math.sin(run * Math.PI) * (i ? -.42 : .42);
        }
      } else {
        card.position.copy(bez(from, arc, destination, run));
      }
      if (revealed) {
        if (landingPoints[i]) {
          card.position.lerp(landingPoints[i], ease.in(phase(flight, .72, 1)));
        } else {
          setGroupOpacity(card, 1 - phase(flight, .55, .85));
        }
      }
    });
  }

  return {
    draw,
    land() {
      for (const { key } of list) settleLandedSeat(key).flipper.rotation.y = 0;
      updateStatus();
    },
    dispose() {
      dim.value = savedDim;
      V.spotLock = savedLock;
      V.spotLockAmt = savedLockAmt;
      V.scene.background = savedBackground;
      if (space) space.visible = false;
      arenaSetWide(savedWide);
      for (const { card, face, back, map } of cards) {
        face.material.map = map;
        face.visible = back.visible = true;
        dropCard(card);
      }
      for (const { key, seat, student } of list) {
        if (!hidden.has(key)) {
          seat.pivot.scale.setScalar(1);
          setDeskStrip(seat, seatGlow.setHex(HEX[student.gender]), 2.4);
        }
      }
    },
  };
}
