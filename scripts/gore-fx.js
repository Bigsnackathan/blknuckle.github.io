// Gore tuned for headsets: flesh, bone and brain fragments are three instanced meshes (three draw calls),
// with no physics-engine bodies. Embedded by scripts/embed-backyard-mode.mjs.
const GORE = (() => {
  const MAX = 160;
  const rand = (a, b) => a + Math.random() * (b - a);
  // Three kinds of fragment, each one instanced mesh: soft torn tissue, splintered bone, folded brain.
  // Vertex colours give marbling (fat, clot, membrane) without any textures.
  function shape(geo, bump, paint) {
    const p = geo.attributes.position, seen = new Map(), col = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const v = [p.getX(i), p.getY(i), p.getZ(i)];
      const key = v.map(n => n.toFixed(3)).join();
      let got = seen.get(key);
      if (!got) seen.set(key, got = { k: bump(v), c: paint(v) });
      p.setXYZ(i, v[0] * got.k, v[1] * got.k, v[2] * got.k);
      col.set(got.c, i * 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.computeVertexNormals();
    return geo;
  }
  const mottle = list => () => { const c = list[Math.random() * list.length | 0], k = rand(.8, 1.15); return [c[0] * k, c[1] * k, c[2] * k]; };
  const tissueGeo = shape(new THREE.IcosahedronGeometry(1, 1), () => rand(.55, 1.3),
    mottle([[1, 1, 1], [1, 1, 1], [.55, .4, .4], [.55, .4, .4], [1.55, 2.6, 1.8]]));
  const boneGeo = shape(new THREE.TetrahedronGeometry(1, 1), () => rand(.55, 1.35),
    mottle([[1, 1, 1], [1, 1, 1], [.92, .86, .7], [.62, .2, .18]]));
  const brainGeo = shape(new THREE.IcosahedronGeometry(1, 2),
    v => 1 + .13 * Math.sin(v[0] * 11 + Math.sin(v[1] * 7) * 2) * Math.sin(v[2] * 9 + v[0] * 4) + rand(-.03, .03),
    mottle([[1, 1, 1], [1, 1, 1], [.86, .72, .72], [.6, .22, .2]]));
  const mat = (shininess, specular, flat) => new THREE.MeshPhongMaterial({ color: 0xffffff, vertexColors: true, shininess, specular, flatShading: flat });
  const meshes = [
    new THREE.InstancedMesh(tissueGeo, mat(90, 0x665555, false), MAX),
    new THREE.InstancedMesh(boneGeo, mat(35, 0x333333, true), MAX),
    new THREE.InstancedMesh(brainGeo, mat(70, 0x554444, false), MAX)
  ];
  const KIND = {
    meat: { m: 0, col: [0x6e0409, 0x85100f, 0x4c0308], s: [.008, .022], sh: [1.45, .55, .85], bleed: true },
    bone: { m: 1, col: [0xe2d8c2, 0xd0c2a4], s: [.007, .018], sh: [1.6, .28, .75] },
    brain: { m: 2, col: [0xb9837e, 0xa56a68, 0xbd8d88], s: [.008, .019], sh: [1.2, .7, .95], bleed: true },
    skin: { m: 0, col: [0xa98f76, 0x8f7560], s: [.009, .02], sh: [1.5, .16, 1.05], bleed: true }
  };
  const colour = new THREE.Color(), M = new THREE.Matrix4(), Q = new Q4(), S = new V3(), DQ = new Q4(), AX2 = new V3();
  const P = [];
  const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < MAX; i++) {
    for (const m of meshes) { m.setColorAt(i, colour.setHex(0x6e0409)); m.setMatrixAt(i, ZERO); }
    P.push({ p: new V3(), v: new V3(), q: new Q4(), w: new V3(), s: new V3(), m: 0, t: 0, on: false, rest: false, bleed: false, hits: 0 });
  }
  for (const m of meshes) { m.count = 0; m.frustumCulled = false; m.raycast = () => {}; scene.add(m); }
  let cursor = 0, used = 0;
  const R = rand;
  const enabled = () => GFX.gore !== false && GFX.blood > 0;
  const budget = n => Math.ceil(n * (VR.on ? .65 : 1));

  function put(i) {
    const c = P[i];
    const fade = c.on ? clamp((40 - c.t) / 2, 0, 1) : 0;
    S.copy(c.s).multiplyScalar(fade);
    M.compose(c.p, c.q, S);
    meshes[c.m].setMatrixAt(i, M);
  }

  function chunk(kind, pos, dir, speed, spread) {
    const K = KIND[kind], i = cursor, c = P[i];
    cursor = (cursor + 1) % (VR.on ? 110 : MAX);
    used = Math.max(used, i + 1);
    meshes[c.m].setMatrixAt(i, ZERO); // the slot may be reused by a different kind of fragment
    meshes[c.m].instanceMatrix.needsUpdate = true;
    c.m = K.m;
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
    meshes[c.m].setColorAt(i, colour.setHex(K.col[Math.random() * K.col.length | 0]));
    meshes[c.m].instanceColor.needsUpdate = true;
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
    for (const m of meshes) { m.count = used; if (changed) m.instanceMatrix.needsUpdate = true; }
  }

  /* ---------- what a wound keeps doing: pulsing jets, then a pool that creeps out ---------- */
  const JETS = [], POOLS = [];
  const NECK = new V3(), OUT = new V3(), LP = new CV();
  function jet(d, part, lp, dir, strength, dur) {
    const b = d.P[part] && d.P[part].b;
    if (!b || JETS.length >= (VR.on ? 4 : 8)) return;
    const local = new CV(), ld = new CV();
    b.pointToLocalFrame(new CV(lp.x, lp.y, lp.z), local);
    b.vectorToLocalFrame(new CV(dir.x, dir.y, dir.z), ld);
    JETS.push({ d, b, local, ld, strength, dur, t: 0, next: 0, beat: R(.42, .55) });
  }
  function seep(d, part, ml, dur) {
    if (POOLS.length >= 10) POOLS.shift();
    POOLS.push({ d, part, rate: ml / dur, t: 0, dur, next: .3, pool: null, at: new V3() });
  }
  function wounds(dt) {
    for (let i = JETS.length - 1; i >= 0; i--) {
      const J = JETS[i];
      J.t += dt;
      if (J.t > J.dur || !DOLLS.includes(J.d)) { JETS.splice(i, 1); continue; }
      J.next -= dt;
      if (J.next > 0) continue;
      // each heartbeat is weaker and later than the one before
      const fade = 1 - J.t / J.dur;
      J.next = J.beat * (1 + J.t * .12);
      J.b.pointToWorldFrame(J.local, LP);
      NECK.set(LP.x, LP.y, LP.z);
      J.b.vectorToWorldFrame(J.ld, LP);
      OUT.set(LP.x, LP.y + .35, LP.z).normalize();
      spray(NECK, OUT, budget(Math.round(6 + 16 * J.strength * fade)), .6 * J.strength, (.9 + 2.6 * J.strength) * (.35 + .65 * fade), .14, .0012, .0031, 2);
    }
    for (let i = POOLS.length - 1; i >= 0; i--) {
      const S = POOLS[i];
      S.t += dt;
      if (S.t > S.dur || !DOLLS.includes(S.d)) { POOLS.splice(i, 1); continue; }
      S.next -= dt;
      if (S.next > 0) continue;
      S.next = .25;
      const part = S.d.P[S.part];
      if (!part) continue;
      const b = part.b, x = b.position.x, z = b.position.z, gy = groundY(x, z, b.position.y);
      if (b.position.y - gy > .32 || b.velocity.lengthSquared() > .25) continue;
      if (!S.pool || Math.hypot(x - S.at.x, z - S.at.z) > .14) {
        const surf = flatSurf(x, gy, z);
        if (!surf) continue;
        S.at.set(x, gy, z);
        const [px, py] = toPx(surf, S.at);
        S.pool = poolAt(surf, px, py) || newPool(surf, px, py);
      }
      feedPool(S.pool, S.rate * .25 * GFX.blood / 1000); // the engine counts litres
    }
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
    if (!d.alive) {
      jet(d, 'head', from, dir, heavy ? .9 : .6, heavy ? 3.5 : 5);
      seep(d, 'head', heavy ? 900 : 550, 24);
    } else seep(d, 'head', 60, 8);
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
    // the stump on the body keeps pumping
    const def = PDM[name], body = def && def.p && d.P[def.p];
    if (body) {
      DIR2.set(at.x - body.b.position.x, at.y - body.b.position.y, at.z - body.b.position.z).normalize();
      jet(d, def.p, at, DIR2, 1.1, 7);
      seep(d, def.p, 380, 20);
    }
  };

  const G_frame = frame;
  frame = function (rdt, dt) {
    G_frame(rdt, dt);
    if (dt > 0) try { update(Math.min(dt, 1 / 30)); if (enabled()) wounds(Math.min(dt, 1 / 20)); } catch (e) { bugLog('gorefx', e); }
  };

  function clear() {
    for (let i = 0; i < used; i++) { P[i].on = false; put(i); }
    used = cursor = 0;
    for (const m of meshes) { m.count = 0; m.instanceMatrix.needsUpdate = true; }
    JETS.length = POOLS.length = 0;
  }
  const G_clean = cleanBlood;
  cleanBlood = function () { G_clean(); clear(); };

  return { chunk, splat, headshot, clear, jet, seep, get live() { return P.filter(c => c.on).length; }, get wounds() { return [JETS.length, POOLS.length]; } };
})();
window.GORE = GORE;
