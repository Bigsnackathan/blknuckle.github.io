// Bigger test chamber with three drop towers. Embedded by scripts/embed-backyard-mode.mjs.
// ROOM and the ceiling height are enlarged by the core patches in that script.
const ARENA = (() => {
  const TOWERS = [
    { id: 'A', x: -11.5, z: -9, h: 4, s: 3.4 },
    { id: 'B', x: 12.5, z: -10, h: 7, s: 3.4 },
    { id: 'C', x: 0, z: -17, h: 10.5, s: 3.8 }
  ];
  const PADS = [];
  const extras = [];

  /* ---------- static boxes, batched into one mesh per material ---------- */
  const M = {
    shaft: new THREE.MeshStandardMaterial({ color: 0x8d97a3, roughness: .92 }),
    band: new THREE.MeshStandardMaterial({ color: 0x3f4650, roughness: .85 }),
    deck: new THREE.MeshStandardMaterial({ color: 0xd6dbe0, roughness: .85 }),
    trim: new THREE.MeshStandardMaterial({ color: 0xd8642f, roughness: .7 })
  };
  const bins = new Map();
  function box(mat, w, h, d, x, y, z) {
    const g = new THREE.BoxGeometry(w, h, d).toNonIndexed();
    g.translate(x, y, z);
    let B = bins.get(mat);
    if (!B) bins.set(mat, B = []);
    B.push(g);
  }
  function flush() {
    for (const [mat, list] of bins) {
      const g = new THREE.BufferGeometry();
      for (const name of ['position', 'normal', 'uv']) {
        const size = list[0].attributes[name].itemSize;
        const out = new Float32Array(list.reduce((n, p) => n + p.attributes[name].array.length, 0));
        let at = 0;
        for (const p of list) { out.set(p.attributes[name].array, at); at += p.attributes[name].array.length; }
        g.setAttribute(name, new THREE.BufferAttribute(out, size));
      }
      list.forEach(p => p.dispose());
      const mesh = new THREE.Mesh(g, mat);
      mesh.receiveShadow = true;
      mesh.castShadow = true;
      scene.add(mesh);
      ENV.push(mesh);
    }
    bins.clear();
  }

  function collider(w, h, d, x, z) {
    const b = new CANNON.Body({ mass: 0, material: GROUNDM });
    b.addShape(new CANNON.Box(new CV(w / 2, h / 2, d / 2)));
    b.position.set(x, h / 2, z);
    b.collisionFilterMask = -1;
    world.addBody(b);
    const o = { x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, top: h };
    const sx = w, sz = d;
    // blood surfaces: the top and the four sides
    o.sf = [
      obSurf(new V3(o.x0, h, o.z0), AX, AZ, sx, sz, true, .7),
      obSurf(new V3(o.x0, h, o.z1), AX, DN, sx, Math.min(h, 4), false, .85),
      obSurf(new V3(o.x1, h, o.z0), NAX, DN, sx, Math.min(h, 4), false, .85),
      obSurf(new V3(o.x1, h, o.z1), NAZ, DN, sz, Math.min(h, 4), false, .85),
      obSurf(new V3(o.x0, h, o.z0), AZ, DN, sz, Math.min(h, 4), false, .85)
    ];
    OB.push(o);
    return o;
  }

  function sign(text, x, y, z, w) {
    const c = mkCanvas(256, 96), g = c.getContext('2d');
    g.fillStyle = '#23282f'; g.fillRect(0, 0, 256, 96);
    g.fillStyle = '#ff8a4c'; g.font = '800 58px system-ui,sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 128, 52);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w * .375),
      new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c) }));
    m.position.set(x, y, z);
    m.raycast = () => {};
    scene.add(m);
    ENV.push(m);
  }

  function tower(t) {
    const { x, z, h, s } = t, half = s / 2;
    box(M.shaft, s - .06, h - .12, s - .06, x, (h - .12) / 2, z);
    box(M.deck, s, .12, s, x, h - .06, z);
    // ribs every two metres make the height easy to judge in the headset
    for (let y = 2; y < h - .5; y += 2) box(M.band, s, .09, s, x, y, z);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(M.band, .14, h, .14, x + sx * (half - .06), h / 2, z + sz * (half - .06));
    // coloured lip around the deck, open in the middle of the front edge (the throwing side)
    box(M.trim, s, .05, .1, x, h + .012, z - half + .05);
    for (const sx of [-1, 1]) {
      box(M.trim, .1, .05, s, x + sx * (half - .05), h + .012, z);
      box(M.trim, s * .28, .05, .1, x + sx * s * .36, h + .012, z + half - .05);
      // posts and a rail along the sides
      for (const k of [-.45, 0, .45]) box(M.band, .06, .95, .06, x + sx * (half - .07), h + .475, z + k * s);
      box(M.trim, .07, .07, s, x + sx * (half - .07), h + .95, z);
    }
    collider(s, h, s, x, z);
    sign(t.h + ' m', x, Math.min(2.4, h - .6), z + half + .012, 1.3);
    PADS.push({ t, up: true, x, z: z + half + .8, y: 0, tx: x - half + .65, tz: z - half + .65 + .9, ty: h });
    PADS.push({ t, up: false, x: x - half + .65, z: z - half + .65, y: h, tx: x + 1.2, tz: z + half + 1.3, ty: 0 });
  }

  function padMesh(p) {
    const g = new THREE.Group();
    const ring = new THREE.Mesh(new THREE.RingGeometry(.36, .48, 32),
      new THREE.MeshBasicMaterial({ color: p.up ? 0x35d07f : 0x49a6ff, transparent: true, opacity: .9, depthWrite: false }));
    const fill = new THREE.Mesh(new THREE.CircleGeometry(.36, 32),
      new THREE.MeshBasicMaterial({ color: p.up ? 0x35d07f : 0x49a6ff, transparent: true, opacity: .18, depthWrite: false }));
    for (const m of [ring, fill]) { m.rotation.x = -Math.PI / 2; m.raycast = () => {}; g.add(m); }
    g.position.set(p.x, p.y + .025, p.z);
    scene.add(g);
    // the backyard hides everything listed in ENV
    ENV.push(ring, fill);
    p.fill = fill;
    p.wait = 0;
  }

  /* ---------- extra cover further out, so the bigger floor is not empty ---------- */
  function extraCover() {
    const before = OB.length;
    cover(-16.5, 2, 2.6, 1.5, .3, 'УКРЫТИЕ / 11');
    cover(16.5, -2.5, 2.6, 1.5, .3, 'УКРЫТИЕ / 12');
    cover(-14, 14.5, 2.8, 1.6, .3, 'УКРЫТИЕ / 13');
    cover(13.5, 15.5, 2.8, 1.6, .3, 'УКРЫТИЕ / 14');
    cover(6, -13.5, 2.2, 1.3, .3, 'УКРЫТИЕ / 15');
    cover(-6, -14, 2.2, 1.3, .3, 'УКРЫТИЕ / 16');
    for (const [x, z] of [[-18, -6], [18, 10], [0, 18], [-9, 17], [10, -4.6]]) solid(x, .6, z, 1.2, 1.2, 1.2, MAT.grey);
    for (let i = before; i < OB.length; i++) {
      const o = OB[i], w = o.x1 - o.x0, dz = o.z1 - o.z0, h = o.top;
      o.sf = [obSurf(new V3(o.x0, h, o.z0), AX, AZ, w, dz, true, .6),
        obSurf(new V3(o.x0, h, o.z1), AX, DN, w, h, false, .85), obSurf(new V3(o.x1, h, o.z0), NAX, DN, w, h, false, .85),
        obSurf(new V3(o.x1, h, o.z1), NAZ, DN, dz, h, false, .85), obSurf(new V3(o.x0, h, o.z0), AZ, DN, dz, h, false, .85)];
    }
    for (const b of world.bodies) if (b.mass === 0) { b.material = GROUNDM; b.collisionFilterMask = -1; }
  }

  function rebuildNav() {
    for (let j = 0; j < NG.n; j++) for (let i = 0; i < NG.n; i++) {
      NG.b[j * NG.n + i] = dollBlocked(NG.o + (i + .5) * NG.cs, NG.o + (j + .5) * NG.cs, 0) ? 1 : 0;
    }
    HS = null;
  }

  extraCover();
  TOWERS.forEach(tower);
  flush();
  PADS.forEach(padMesh);
  rebuildNav();
  for (const d of DOLLS) { d.path = null; }

  const away = () => typeof YARD !== 'undefined' && YARD.active;
  const towerAt = (x, z, y) => TOWERS.find(t => Math.abs(x - t.x) < t.s / 2 + .05 && Math.abs(z - t.z) < t.s / 2 + .05 && y > t.h - .6);

  /* ---------- a Push that waits on the deck ---------- */
  function lift(d, dx, dy, dz) {
    for (const k in d.P) {
      const b = d.P[k].b;
      b.position.x += dx; b.position.y += dy; b.position.z += dz;
      b.previousPosition.x += dx; b.previousPosition.y += dy; b.previousPosition.z += dz;
      b.interpolatedPosition.copy(b.position);
      b.velocity.set(0, 0, 0); b.angularVelocity.set(0, 0, 0);
      b.wakeUp();
    }
    d.x += dx; d.z += dz; d.gy += dy;
    syncMeshes(d);
  }

  function perchOn(t) {
    if (DOLLS.length >= 24) {
      const dead = DOLLS.find(d => !d.alive);
      if (!dead) return null;
      removeDoll(dead);
    }
    const x = t.x + .35, z = t.z + t.s * .12;
    const d = makeDoll(x, z, 0);
    if (!d) return null;
    lift(d, 0, t.h, 0);
    d.perch = true;
    d.st = 'idle';
    d.path = null;
    sel = d;
    return d;
  }

  const AR_think = think;
  think = function (d, dt) {
    if (d.perch) {
      if (d.gy < 1) d.perch = false;
      else { d.spd = 0; d.vx = d.vz = 0; d.path = null; d.st = 'idle'; return; }
    }
    return AR_think(d, dt);
  };

  const AR_spawn = spawnDoll;
  spawnDoll = function () {
    const t = !away() && PL.feet > 1.5 && towerAt(PL.x, PL.z, PL.feet);
    if (t) return perchOn(t);
    return AR_spawn();
  };

  /* ---------- lift pads ---------- */
  const heldDolls = () => {
    const out = new Set();
    if (grab && grab.d && !grab.piece) out.add(grab.d);
    for (const c of VR.C) if (c.g && c.g.d) out.add(c.g.d);
    return out;
  };

  // In the headset the camera pose lags a frame or two behind a rig move. Without this the floor
  // follow reads the old spot and drops you back off the deck, so hold the target until it arrives.
  let hop = null;
  const AR_vrPlayer = vrPlayer;
  vrPlayer = function (dt) {
    AR_vrPlayer(dt);
    if (!hop) return;
    vrMove(0, hop.y + VR.eye + VR.seat - VR.M.elements[13], 0);
    const there = Math.hypot(cam.position.x - hop.x, cam.position.z - hop.z) < .7;
    PL.x = hop.x; PL.z = hop.z; PL.feet = hop.y;
    VR.lx = VR.lz = null;
    if ((there && --hop.settle <= 0) || --hop.frames <= 0 || !VR.on) hop = null;
  };

  // The same lag bites anything that recentres twice in one frame (reset, then a fight corner):
  // the second move starts from the old pose and flings you away. Keep the camera current.
  const AR_recenter = vrRecenter, UP = new THREE.Vector3(0, 1, 0), turn = new THREE.Quaternion(), look = new THREE.Vector3();
  vrRecenter = function (x, z, yaw) {
    cam.getWorldDirection(look);
    const delta = yaw - Math.atan2(-look.x, -look.z);
    AR_recenter(x, z, yaw);
    cam.position.set(x, cam.position.y, z);
    cam.quaternion.premultiply(turn.setFromAxisAngle(UP, delta));
    cam.updateMatrixWorld(true);
  };

  function travel(p) {
    const held = heldDolls();
    const dx = p.tx - PL.x, dy = p.ty - PL.feet, dz = p.tz - PL.z;
    for (const d of held) { d.perch = false; lift(d, dx, dy + .05, dz); }
    if (VR.on) {
      vrMove(dx, dy, dz);
      hop = { x: p.tx, y: p.ty, z: p.tz, frames: 30, settle: 2 };
      VR.lx = VR.lz = null;
      for (const c of VR.C) if (c.g) c.g.pv = null;
    } else {
      PL.x = p.tx; PL.z = p.tz; PL.vy = 0;
    }
    PL.x = p.tx; PL.z = p.tz; PL.feet = p.ty;
    for (const q of PADS) { q.wait = -1.2; q.armed = false; }
    if (window.MECH) MECH.play('winch', null, .8);
    if (p.up) {
      const taken = DOLLS.some(d => d.alive && Math.abs(d.P.pelvis.b.position.y - p.t.h - .9) < 1 &&
        Math.hypot(d.P.pelvis.b.position.x - p.t.x, d.P.pelvis.b.position.z - p.t.z) < p.t.s);
      if (!taken && !held.size) perchOn(p.t);
    }
  }

  function padsFrame(dt) {
    if (away() || paused) return;
    for (const p of PADS) {
      const on = Math.abs(PL.feet - p.y) < .5 && Math.hypot(PL.x - p.x, PL.z - p.z) < .48;
      // a pad arms only after the player has been off it
      if (!on) { p.armed = true; p.wait = Math.min(0, p.wait + dt); }
      else if (p.armed) p.wait += dt;
      const f = clamp(p.wait / .7, 0, 1);
      p.fill.material.opacity = .18 + .62 * f;
      p.fill.scale.setScalar(1);
      if (p.wait >= .7) { travel(p); break; }
    }
  }

  // nobody strolls off the edge of a tower by accident; the pad is the way down
  const AR_plBlocked = plBlocked;
  plBlocked = function (x, z, feet) {
    if (!away() && feet > 1.5) {
      const t = towerAt(PL.x, PL.z, feet);
      if (t && (Math.abs(x - t.x) > t.s / 2 - .16 || Math.abs(z - t.z) > t.s / 2 - .16)) return true;
    }
    return AR_plBlocked(x, z, feet);
  };

  /* ---------- keep the sun's shadow box around the player so it stays sharp in the big room ---------- */
  const sunOff = sun.position.clone();
  scene.add(sun.target);
  Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, far: 70 });
  sun.shadow.camera.updateProjectionMatrix();
  let sunAt = '';
  function followSun() {
    // the backyard has its own sun; forget our last position so it is re-applied on return
    if (away()) { sun.target.position.set(0, 0, 0); sunAt = ''; return; }
    const x = Math.round(PL.x), z = Math.round(PL.z);
    if (sunAt === x + ',' + z) return;
    sunAt = x + ',' + z;
    sun.target.position.set(x, 0, z);
    sun.position.set(x + sunOff.x, sunOff.y + 6, z + sunOff.z);
  }

  const AR_frame = frame;
  frame = function (rdt, dt) {
    AR_frame(rdt, dt);
    try { padsFrame(rdt); followSun(); } catch (e) { bugLog('arena', e); }
  };

  return { TOWERS, PADS, travel, perchOn };
})();
window.__ARENA = ARENA;
