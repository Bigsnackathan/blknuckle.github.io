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
  window.__ORGANS = { spill, SPILLS };
})();
