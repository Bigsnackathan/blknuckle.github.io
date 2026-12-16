// More gore: a deep blade wound across the belly lets a loop of bowel slide out. Each spill is a short rope
// (verlet chain) hanging from the wound, drawn as one instanced mesh, that drapes and settles on the floor.
// Embedded by scripts/embed-backyard-mode.mjs after slicing.js.
(() => {
  const N = 18, SEG = .055, MAX = () => VR.on ? 2 : 4;
  const geo = new THREE.SphereGeometry(1, 10, 7);
  {
    const p = geo.attributes.position, col = [], c = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i), x = p.getX(i);
      c.setRGB(.84 + .08 * Math.sin(y * 9 + x * 4), .5 + .05 * Math.sin(x * 11), .47 + .04 * Math.cos(y * 7));
      col.push(c.r, c.g, c.b);
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  }
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .38, metalness: .05, color: 0xffffff });
  const SPILLS = [];
  const M4 = new THREE.Matrix4(), QQ = new Q4(), SC = new V3(), A = new V3(), B = new V3(), UP = new V3(0, 1, 0), DIRV = new V3();

  function spill(d, w, b) {
    if (SPILLS.length >= MAX()) { const o = SPILLS.shift(); scene.remove(o.mesh); }
    const mesh = new THREE.InstancedMesh(geo, mat, N);
    mesh.castShadow = true; mesh.frustumCulled = false;
    scene.add(mesh);
    const lp = new CV(w.lp.x, w.lp.y, w.lp.z), at = new CV();
    b.pointToWorldFrame(lp, at);
    const out = new CV(); b.vectorToWorldFrame(new CV(w.ln.x, w.ln.y, w.ln.z), out);
    const p = [], q = [];
    for (let i = 0; i < N; i++) {
      // starts bunched at the wound, already pushing outward
      const v = new V3(at.x + out.x * .01 * i, at.y + out.y * .01 * i - .004 * i, at.z + out.z * .01 * i);
      p.push(v); q.push(v.clone().addScaledVector(new V3(out.x, out.y, out.z), -.012));
    }
    SPILLS.push({ d, b, lp, mesh, p, q, t: 0, free: false, r: .022 + Math.random() * .006 });
  }

  function step(S, dt) {
    S.t += dt;
    const g = 9.8 * dt * dt, P = S.p, Qp = S.q;
    for (let i = 1; i < N; i++) {
      const p = P[i], q = Qp[i];
      const vx = (p.x - q.x) * .985, vy = (p.y - q.y) * .985, vz = (p.z - q.z) * .985;
      q.copy(p);
      p.x += vx; p.y += vy - g; p.z += vz;
      const fl = groundY(p.x, p.z, p.y + .2) + S.r;
      if (p.y < fl) { p.y = fl; q.x += (p.x - q.x) * .6; q.z += (p.z - q.z) * .6; }
    }
    // the first link stays in the wound until the body is moved hard or a while has passed
    if (!S.free) {
      const at = new CV();
      S.b.pointToWorldFrame(S.lp, at);
      P[0].set(at.x, at.y, at.z); Qp[0].copy(P[0]);
      const v = S.b.velocity;
      if (S.t > 25 || Math.hypot(v.x, v.y, v.z) > 7 || !DOLLS.includes(S.d)) S.free = true;
    }
    for (let it = 0; it < 4; it++) {
      for (let i = 0; i < N - 1; i++) {
        const a = P[i], b = P[i + 1];
        DIRV.subVectors(b, a);
        const L = DIRV.length() || 1e-6, k = (L - SEG) / L;
        if (i === 0 && !S.free) { b.addScaledVector(DIRV, -k); continue; }
        a.addScaledVector(DIRV, k * .5); b.addScaledVector(DIRV, -k * .5);
      }
    }
    for (let i = 0; i < N; i++) {
      const a = P[i], b = P[Math.min(N - 1, i + 1)], c = P[Math.max(0, i - 1)];
      DIRV.subVectors(b, c);
      if (DIRV.lengthSq() < 1e-8) DIRV.set(0, 1, 0);
      QQ.setFromUnitVectors(UP, DIRV.normalize());
      const swell = 1 + .18 * Math.sin(i * 1.7 + S.t * 1.3);
      SC.set(S.r * swell, SEG * .85, S.r * swell);
      M4.compose(a, QQ, SC);
      S.mesh.setMatrixAt(i, M4);
    }
    S.mesh.instanceMatrix.needsUpdate = true;
  }

  // look for deep belly cuts
  let scanT = 0;
  function scan() {
    for (const d of DOLLS) {
      if (d.spilled || !d.wounds) continue;
      for (const w of d.wounds) {
        if ((w.part !== 'belly' && w.part !== 'pelvis') || !w.cut || !w.K || !(w.K.area > .0032) || !w.b) continue;
        d.spilled = true;
        try { spill(d, w, w.b); } catch (e) { bugLog('spill', e); }
        break;
      }
    }
  }

  const GO_frame = frame;
  frame = function (rdt, dt) {
    GO_frame(rdt, dt);
    try {
      if ((scanT -= rdt) <= 0) { scanT = .25; scan(); }
      if (dt > 0) for (const S of SPILLS) step(S, Math.min(dt, 1 / 45));
    } catch (e) { bugLog('organs', e); }
  };
  const GO_clean = cleanBlood;
  cleanBlood = function () {
    GO_clean();
    for (const S of SPILLS) scene.remove(S.mesh);
    SPILLS.length = 0;
    for (const d of DOLLS) d.spilled = false;
  };
  /* ---------- organs falling out of a body cut through ----------
     When a cut takes a piece off the trunk (or the head), every organ the cut plane passes through or
     opens comes out as its own physical, wet organ: the same sculpted shape as in the X-ray, tumbling out
     of the cut with the blade's swing, bleeding for a few seconds and slapping when it lands. A cut through
     the belly or pelvis also lets the bowel out. */
  const LOOSE = [], MAXL = () => VR.on ? 8 : 14, WC = new V3(), TQ = new Q4();
  const TORSO = { chest: 1, belly: 1, pelvis: 1, head: 1 };
  function looseOrgan(d, el, m, at, v) {
    if (LOOSE.length >= MAXL()) { const o = LOOSE.shift(); scene.remove(o.mesh); world.removeBody(o.b); }
    const r = el.r, rad = Math.max(.02, Math.min(r[0], r[1], r[2]) * .9);
    const b = new CANNON.Body({ mass: clamp(r[0] * r[1] * r[2] * 4200, .15, 1.6), linearDamping: .35, angularDamping: .5 });
    b.addShape(new CANNON.Sphere(rad));
    b.position.set(at.x, at.y, at.z);
    m.getWorldQuaternion(TQ); b.quaternion.set(TQ.x, TQ.y, TQ.z, TQ.w);
    b.velocity.set(v.x, v.y, v.z);
    b.angularVelocity.set(rnd(-6, 6), rnd(-6, 6), rnd(-6, 6));
    world.addBody(b);
    const mesh = new THREE.Mesh(m.geometry, m.material === ORGD[el.k] ? ORGD[el.k] : ORGM[el.k]);
    mesh.scale.copy(m.scale); mesh.castShadow = true;
    scene.add(mesh);
    const o = { b, mesh, t: 0, landed: false, id: el.id };
    b.addEventListener('collide', () => {
      if (o.landed || o.t < .08) return;
      o.landed = true;
      try { if (window.SFXR) SFXR.play('splat', mesh.position, { g: .5, rate: rnd(.9, 1.15), wet: .15, ref: 1.4 }); } catch (e) {}
      try { const es = EMIT_SRC; EMIT_SRC = d; gush(mesh.position.clone(), new V3(0, 1, 0), 6, .4, 1.1, .8, 2e-7, 8e-7); EMIT_SRC = es; } catch (e) {}
    });
    LOOSE.push(o);
    // it is no longer inside the body
    m.visible = false; m.userData.out = 1;
    if (d.xr) { const i = d.xr.indexOf(m); if (i >= 0) d.xr.splice(i, 1); }
    if (m.parent) m.parent.remove(m);
    delete d.org[el.id];
    return o;
  }
  function spillCut(d, p, n, dir, speed) {
    if (!d || !d.org || !p || !n) return 0;
    let out = 0, bowelPart = null;
    const pv = new V3(p.x, p.y, p.z), nn = n.clone().normalize();
    for (const el of ANAT) {
      const m = d.org[el.id];
      if (!m || !TORSO[el.p] || m.userData.out) continue;
      const P = d.P[el.p];
      if (!P || !P.g) continue;
      P.g.updateMatrixWorld(true);
      m.getWorldPosition(WC);
      const rad = Math.max(el.r[0], el.r[1], el.r[2]), off = WC.clone().sub(pv).dot(nn);
      if (Math.abs(off) > rad + .035 || WC.distanceTo(pv) > .4) continue;
      if (el.k === 'bowel') { bowelPart = el.p; continue; }
      if (out >= (VR.on ? 3 : 4)) continue;
      const side = off >= 0 ? 1 : -1, v = nn.clone().multiplyScalar(side * rnd(.6, 1.4)).addScaledVector(dir || nn, Math.min(1.2, (speed || 2) * .07)).add(new V3(rnd(-.3, .3), rnd(0, .8), rnd(-.3, .3)));
      looseOrgan(d, el, m, WC.clone().addScaledVector(nn, side * .02), v);
      out++;
    }
    if (bowelPart && !d.spilled) {
      const b = d.P[bowelPart].b, lp = new CV(), at = new CV(p.x, p.y, p.z);
      b.pointToLocalFrame(at, lp);
      const ln = new CV(); b.vectorToLocalFrame(new CV(nn.x, nn.y, nn.z), ln);
      d.spilled = true;
      try { spill(d, { lp, ln }, b); } catch (e) { bugLog('spillCut', e); }
      out++;
    }
    return out;
  }
  window.addEventListener('bk:sever', e => { try { const x = e.detail; if (spillCut(x.d, x.p, x.n, x.dir, x.speed) > 0) window.dispatchEvent(new CustomEvent('bk:organs', { detail: { d: x.d } })); } catch (er) { bugLog('organsOut', er); } });
  function stepLoose(dt) {
    for (const o of LOOSE) {
      o.t += dt;
      const b = o.b;
      o.mesh.position.set(b.position.x, b.position.y, b.position.z);
      o.mesh.quaternion.set(b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w);
      // a few seconds of dripping
      if (o.t < 4 && Math.random() < dt * 6) try { const es = EMIT_SRC; EMIT_SRC = null; emit(o.mesh.position.clone(), new V3(rnd(-.2, .2), -.3, rnd(-.2, .2)), .004, 2e-8, 0); EMIT_SRC = es; } catch (e) {}
    }
  }
  const GO_frame2 = frame;
  frame = function (rdt, dt) {
    GO_frame2(rdt, dt);
    if (dt > 0 && LOOSE.length) try { stepLoose(dt); } catch (e) { bugLog('looseOrgan', e); }
  };
  const GO_clean2 = cleanBlood;
  cleanBlood = function () {
    GO_clean2();
    for (const o of LOOSE) { scene.remove(o.mesh); world.removeBody(o.b); }
    LOOSE.length = 0;
  };

  window.__ORGANS = { spill, SPILLS, spillCut, LOOSE };
})();
