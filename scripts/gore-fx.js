// Gore tuned for headsets: every flesh, bone and brain fragment lives in one instanced mesh (one draw call),
// with no physics-engine bodies. Embedded by scripts/embed-backyard-mode.mjs.
const GORE = (() => {
  const MAX = 160;
  const geo = new THREE.IcosahedronGeometry(1, 0);
  {
    // knock the corners about so the pieces read as torn, not as gems
    const p = geo.attributes.position, seen = new Map();
    for (let i = 0; i < p.count; i++) {
      const key = [p.getX(i), p.getY(i), p.getZ(i)].map(v => v.toFixed(3)).join();
      let k = seen.get(key);
      if (!k) seen.set(key, k = .62 + Math.random() * .75);
      p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k);
    }
    geo.computeVertexNormals();
  }
  const mesh = new THREE.InstancedMesh(geo, new THREE.MeshPhongMaterial({ color: 0xffffff, shininess: 55, specular: 0x444444, flatShading: true }), MAX);
  mesh.frustumCulled = false;
  mesh.raycast = () => {};
  const KIND = {
    meat: { col: [0x6e0409, 0x8c0f14, 0x55030a], s: [.011, .026], sh: [1.25, .6, .85], bleed: true },
    bone: { col: [0xded3bd, 0xcbbd9f], s: [.008, .019], sh: [1.5, .3, .8] },
    brain: { col: [0xb9837e, 0xa56a68, 0xc79992], s: [.009, .019], sh: [1.1, .75, .95], bleed: true },
    skin: { col: [0xa98f76, 0x8f7560], s: [.01, .022], sh: [1.35, .22, 1], bleed: true }
  };
  const colour = new THREE.Color(), M = new THREE.Matrix4(), Q = new Q4(), S = new V3(), DQ = new Q4(), AX2 = new V3();
  const P = [];
  for (let i = 0; i < MAX; i++) {
    mesh.setColorAt(i, colour.setHex(0x6e0409));
    P.push({ p: new V3(), v: new V3(), q: new Q4(), w: new V3(), s: new V3(), t: 0, on: false, rest: false, bleed: false, hits: 0 });
  }
  mesh.count = 0;
  scene.add(mesh);
  let cursor = 0, used = 0;
  const R = (a, b) => a + Math.random() * (b - a);
  const enabled = () => GFX.gore !== false && GFX.blood > 0;
  const budget = n => Math.ceil(n * (VR.on ? .65 : 1));

  function put(i) {
    const c = P[i];
    const fade = c.on ? clamp((40 - c.t) / 2, 0, 1) : 0;
    S.copy(c.s).multiplyScalar(fade);
    M.compose(c.p, c.q, S);
    mesh.setMatrixAt(i, M);
  }

  function chunk(kind, pos, dir, speed, spread) {
    const K = KIND[kind], i = cursor, c = P[i];
    cursor = (cursor + 1) % (VR.on ? 110 : MAX);
    used = Math.max(used, i + 1);
    const size = R(K.s[0], K.s[1]);
    c.s.set(size * K.sh[0], size * K.sh[1], size * K.sh[2]);
    c.p.copy(pos);
    runit();
    c.v.copy(dir).multiplyScalar(speed * R(.4, 1)).addScaledVector(RU, speed * spread * Math.random());
    c.v.y += R(.3, 1.6);
    runit();
    c.w.copy(RU).multiplyScalar(R(4, 18));
    c.q.setFromAxisAngle(RU, R(0, 6));
    c.t = 0; c.on = true; c.rest = false; c.bleed = !!K.bleed; c.hits = 0;
    mesh.setColorAt(i, colour.setHex(K.col[Math.random() * K.col.length | 0]));
    mesh.instanceColor.needsUpdate = true;
  }

  function spatter(pos, vx, vy, vz, r) {
    TV.set(vx, vy, vz);
    emit(pos, TV, r, 0, 1);
  }

  function update(dt) {
    if (!used) return;
    let changed = false;
    for (let i = 0; i < used; i++) {
      const c = P[i];
      if (!c.on) continue;
      c.t += dt;
      if (c.t > 40) { c.on = false; put(i); changed = true; continue; }
      if (c.rest) { if (c.t > 38) { put(i); changed = true; } continue; }
      c.v.y -= 9.82 * dt;
      c.p.addScaledVector(c.v, dt);
      const spin = c.w.length();
      if (spin > .01) c.q.premultiply(DQ.setFromAxisAngle(AX2.copy(c.w).divideScalar(spin), spin * dt)).normalize();
      for (const axis of ['x', 'z']) if (Math.abs(c.p[axis]) > ROOM - .05) { c.p[axis] = clamp(c.p[axis], -ROOM + .05, ROOM - .05); c.v[axis] *= -.2; }
      const gy = groundY(c.p.x, c.p.z, c.p.y + .1) + c.s.y * .7;
      if (c.p.y < gy) {
        const speed = -c.v.y;
        c.p.y = gy;
        if (c.bleed && c.hits < 2 && speed > .8) {
          spatter(c.p, c.v.x * .3, -.6, c.v.z * .3, R(.0022, .0042));
          if (c.hits === 0 && speed > 2.4 && Math.random() < .4) MECH.play('drip', c.p, .4);
          c.hits++;
        }
        c.v.y = speed > 1 ? speed * .22 : 0;
        c.v.x *= .55; c.v.z *= .55;
        c.w.multiplyScalar(.45);
        if (speed < .5 && c.v.lengthSq() < .03) {
          c.rest = true;
          // lie flat
          c.q.setFromAxisAngle(AX2.set(0, 1, 0), R(0, 6.28));
          c.p.y = gy - c.s.y * .25;
        }
      }
      put(i);
      changed = true;
    }
    mesh.count = used;
    if (changed) mesh.instanceMatrix.needsUpdate = true;
  }

  const DIR2 = new V3();
  function headshot(d, pt, dir, W, exitP) {
    if (!enabled()) return;
    const heavy = W.rc > .02 || W.pel > 1;
    const from = exitP || pt;
    const n = budget(heavy ? 9 : 4);
    for (let i = 0; i < n; i++) chunk(i % 3 === 0 ? 'bone' : heavy && i % 3 === 1 ? 'brain' : 'meat', from, dir, heavy ? 3.6 : 1.9, .55);
    chunk('skin', from, dir, 2.2, .6);
    DIR2.copy(dir).negate();
    spray(from, dir, budget(heavy ? 34 : 16), 1.5, heavy ? 8 : 5, .42, .0006, .0028, 1);
    spray(pt, DIR2, budget(10), .8, 3, .8, .0003, .0012, 1);
    mist(from, heavy ? .16 : .1, false, dir, 1.6);
    MECH.play('splat', from, heavy ? .85 : .55, { ref: 2.5 });
  }

  // a body that lands hard bursts open a ring of blood; the highest drops also shed pieces
  function splat(d, pos, speed) {
    if (!enabled()) return;
    const k = clamp((speed - 5) / 8, .15, 1);
    const at = T4.set(pos.x, pos.y + .05, pos.z).clone();
    const n = budget(Math.round(18 + 44 * k));
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU, s = R(.5, 2 + 3.5 * k);
      spatter(at, Math.cos(a) * s, R(.2, 1.6), Math.sin(a) * s, R(.0012, .0045));
    }
    mist(at, .2 + .2 * k, false);
    if (speed > 9.5) for (let i = 0, m = budget(Math.round(3 + 6 * k)); i < m; i++) chunk(i % 4 ? 'meat' : 'bone', at, DIR2.set(R(-1, 1), .4, R(-1, 1)).normalize(), 2.4, .5);
    MECH.play('splat', at, .5 + .5 * k, { ref: 3 });
    if (speed > 8) MECH.play('crunch', at, .7, { ref: 3 });
  }

  const G_hitDoll = hitDoll;
  hitDoll = function (d, obj, pt, nrm, dir, W, dist, budgetE) {
    const had = d.headBurst;
    const r = G_hitDoll(d, obj, pt, nrm, dir, W, dist, budgetE);
    if (obj.userData.k === 'head') headshot(d, pt, dir, W, r && r.p);
    else if (r && r.p && (W.rc > .02 || W.pel > 1) && enabled()) {
      for (let i = 0; i < 2; i++) chunk('meat', r.p, dir, 2.2, .5);
    }
    if (!had && d.headBurst && enabled()) {
      for (let i = 0, n = budget(22); i < n; i++) chunk(['meat', 'bone', 'brain', 'skin'][i % 4], pt, dir, 3.4, 1.1);
      spray(pt, dir, budget(50), 2, 9, 1, .001, .004, 1);
    }
    return r;
  };

  const G_dismember = dismember;
  dismember = function (d, name) {
    const before = d.P[name] && d.P[name].loose;
    G_dismember(d, name);
    const part = d.P[name];
    if (before || !part || !part.loose || !enabled()) return;
    const b = part.b, at = new V3(b.position.x, b.position.y, b.position.z);
    for (let i = 0, n = budget(7); i < n; i++) chunk(i % 3 ? 'meat' : 'bone', at, DIR2.set(R(-1, 1), R(0, 1), R(-1, 1)).normalize(), 2, .6);
    MECH.play('crunch', at, .9, { ref: 3 });
    MECH.play('splat', at, .8, { ref: 3 });
  };

  const G_frame = frame;
  frame = function (rdt, dt) {
    G_frame(rdt, dt);
    if (dt > 0) try { update(Math.min(dt, 1 / 30)); } catch (e) { bugLog('gorefx', e); }
  };

  function clear() {
    for (let i = 0; i < used; i++) { P[i].on = false; put(i); }
    used = cursor = 0;
    mesh.count = 0;
    mesh.instanceMatrix.needsUpdate = true;
  }
  const G_clean = cleanBlood;
  cleanBlood = function () { G_clean(); clear(); };

  return { chunk, splat, headshot, clear, get live() { return P.filter(c => c.on).length; } };
})();
window.GORE = GORE;
