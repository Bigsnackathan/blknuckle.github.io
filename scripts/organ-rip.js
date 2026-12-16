/* ===== Reach in and rip it out =====
   - Holes: a deep cut (or a point-blank shotgun blast) into the chest, belly or pelvis opens a real hole: a torn
     rim of flesh chunks, a wet body cavity behind it (drawn only through the hole, with the stencil buffer) and
     the organs that really sit there, in their anatomical places.
   - 5 kinds of inside, one per Push: fresh, flooded with blood, shredded, fatty (membranes and fat) and burst gut
     (intestine loops already spilling out).
   - Reach in: grab (grip in VR, E / right mouse / Grab on a screen) at an organ inside a hole. It is tied in by
     connective tissue, vessels and muscle fibres: strands you can see stretch as you pull. Each strand needs a
     certain force; with enough grip strength they snap one by one (blood, sound, a kick in the hand), without it
     you cut them with a knife or machete. When the last one goes the organ is yours.
   - Tear things off: pull hard on a held head, arm or leg and it tears off at the joint, with stringy tissue
     stretching between the stump and the piece ("cheese pull") until it snaps. Pull down on the jaw to rip it off.
   - Grip strength (kg) is a setting (Loadout -> Modes, VR shop page); the display shows what each strand needs.
   Embedded by scripts/embed-backyard-mode.mjs after gore-limbs.js. */
const ORIP = (() => {
  // death causes in the game's phrase dictionary (Russian is the source language)
  try {
    const add = [['сердце вырвано', 'serce wyrwane', 'heart ripped out'], ['голова оторвана', 'głowa oderwana', 'head ripped off'], ['разорван взрывом', 'rozerwany wybuchem', 'torn apart by a blast']];
    for (const li of [1, 2]) {
      const T = TRI[LANGS[li]]; if (!T) continue;
      for (const e of add) for (const [k, v] of [[e[0], e[li]], [upF(e[0]), upF(e[li])]]) if (!(k in T.V)) { T.V[k] = v; (T.M[k[0]] || (T.M[k[0]] = [])).push(k); T.M[k[0]].sort((a, b) => b.length - a.length); }
    }
  } catch (e) { }
  const KEY = 'blk.grip.v1';
  let GRIP = 60;
  try { GRIP = +(localStorage.getItem(KEY) || 60) || 60; } catch (e) { }
  const setGrip = v => { GRIP = clamp(Math.round(v / 5) * 5, 10, 150); try { localStorage.setItem(KEY, String(GRIP)); } catch (e) { } };
  const NAME = { heart: 'Heart', lungL: 'Left lung', lungR: 'Right lung', liver: 'Liver', spleen: 'Spleen', stomach: 'Stomach', kidL: 'Left kidney', kidR: 'Right kidney', bowel: 'Intestines', bowel2: 'Intestines', bladder: 'Bladder' };
  // the tissue holding each organ: kg needed to tear each strand
  const TIE = { heart: [16, 13, 11, 9, 8], lungL: [11, 9, 7, 6], lungR: [11, 9, 7, 6], liver: [18, 15, 12, 10, 8, 8], spleen: [7, 6, 5], stomach: [10, 8, 6, 5], kidL: [9, 8, 6], kidR: [9, 8, 6], bowel: [6, 5, 4, 4, 3], bowel2: [6, 5, 4, 4, 3], bladder: [6, 5, 4] };
  const TEAR = { head: 55, uaL: 45, uaR: 45, laL: 35, laR: 35, ulL: 75, ulR: 75, llL: 55, llR: 55 };
  const TORSO = { chest: 1, belly: 1, pelvis: 1 };
  const n3 = (x, y, z, s) => (Math.sin(x * 1.7 + s + Math.sin(y * 2.3 + s * .7)) + Math.sin(y * 2.1 - s + Math.sin(z * 1.9 + s * 1.3)) + Math.sin(z * 2.6 + s * .4 + Math.sin(x * 1.3 - s))) / 3;
  const V0 = new V3(), V1 = new V3(), V2 = new V3(), Q0 = new Q4(), ZA = new V3(0, 0, 1);
  const pulse = (c, s, ms) => { try { if (c && c.src) vrPulse(c, s, ms); } catch (e) { } };
  const sfx = (k, p, g) => { try { if (window.SFXR) SFXR.play(k, p, { g: g || .6, rate: rnd(.85, 1.15), wet: .15, ref: 1.5 }); } catch (e) { } };
  const bleed = (d, p, dir, n) => { try { const es = EMIT_SRC; EMIT_SRC = d; gush(p.clone(), dir.clone(), n, .6, 2.4, .7, 3e-7, 1.4e-6); EMIT_SRC = es; } catch (e) { } };

  /* ---------- strands: stretched tissue drawn as bundles of thin fibres ---------- */
  const SEG = 6, FIB = 3, MAXI = 900;
  const cyl = new THREE.CylinderGeometry(1, 1, 1, 5, 1, true);
  const smat = new THREE.MeshStandardMaterial({ roughness: .35, metalness: 0 });
  const IM = new THREE.InstancedMesh(cyl, smat, MAXI);
  IM.frustumCulled = false; IM.count = 0; IM.renderOrder = 13;
  IM.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAXI * 3), 3);
  scene.add(IM);
  const STR = [];
  const COLS = [[.86, .55, .55], [.95, .88, .82], [.6, .06, .08], [.45, .1, .12], [.9, .72, .62], [.35, .38, .7]];
  function strand(o) { const s = Object.assign({ cut: false, r: .0022, col: COLS[ri(COLS.length)], seed: Math.random() * 9 }, o); STR.push(s); return s; }
  const M4 = new THREE.Matrix4(), SC = new V3(), PA = new V3(), PB = new V3(), PM = new V3(), D0 = new V3(), SIDE = new V3(), UPV0 = new V3(0, 1, 0), C3 = new THREE.Color();
  function drawStrands() {
    let n = 0;
    for (let i = STR.length - 1; i >= 0; i--) if (STR[i].cut || STR[i].dead && STR[i].dead()) STR.splice(i, 1);
    for (const s of STR) {
      s.a(PA); s.b(PB);
      const L = PA.distanceTo(PB);
      if (L < .002) continue;
      D0.subVectors(PB, PA).normalize();
      SIDE.crossVectors(D0, UPV0); if (SIDE.lengthSq() < 1e-6) SIDE.set(1, 0, 0); SIDE.normalize();
      const thin = Math.sqrt(Math.min(1, (s.L0 || L) / L)), sag = Math.max(0, (s.L0 || L) * 1.25 - L) * .5 + .006;
      for (let f = 0; f < FIB; f++) {
        const off = (f - 1) * s.r * 1.6, wob = Math.sin(s.seed + f * 2.1) * .004;
        let px = 0, py = 0, pz = 0;
        for (let k = 0; k <= SEG; k++) {
          const t = k / SEG, u = 1 - t;
          PM.copy(PA).multiplyScalar(u).addScaledVector(PB, t);
          PM.y -= sag * 4 * t * u;
          PM.addScaledVector(SIDE, (off + wob) * Math.sin(Math.PI * t));
          if (k && n < MAXI) {
            const dx = PM.x - px, dy = PM.y - py, dz = PM.z - pz, l = Math.hypot(dx, dy, dz);
            if (l > 1e-5) {
              Q0.setFromUnitVectors(UPV0, V0.set(dx / l, dy / l, dz / l));
              M4.compose(V1.set((PM.x + px) / 2, (PM.y + py) / 2, (PM.z + pz) / 2), Q0, SC.set(s.r * thin * (f === 1 ? 1.2 : .8), l, s.r * thin * (f === 1 ? 1.2 : .8)));
              IM.setMatrixAt(n, M4);
              const red = Math.min(1, (L / (s.L0 || L) - 1) * .5);
              C3.setRGB(s.col[0] * (1 - red * .3), s.col[1] * (1 - red * .6), s.col[2] * (1 - red * .6));
              IM.setColorAt(n, C3);
              n++;
            }
          }
          px = PM.x; py = PM.y; pz = PM.z;
        }
      }
    }
    IM.count = n;
    IM.instanceMatrix.needsUpdate = true;
    if (IM.instanceColor) IM.instanceColor.needsUpdate = true;
  }

  /* ---------- holes ---------- */
  const HOLES = [];
  let refN = 0;
  const wallCol = [[.42, .03, .05], [.26, .01, .02], [.5, .06, .06], [.6, .45, .3], [.4, .05, .05]];
  function stencilMat(base, ref, opts) {
    const m = base.clone();
    m.stencilWrite = true; m.stencilRef = ref; m.stencilFunc = THREE.EqualStencilFunc;
    m.stencilFail = m.stencilZFail = m.stencilZPass = THREE.KeepStencilOp;
    Object.assign(m, opts || {});
    return m;
  }
  const discBase = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
  const fleshM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .35 });
  const fatM = new THREE.MeshStandardMaterial({ color: 0xc9a248, roughness: .3 });
  const memM = new THREE.MeshStandardMaterial({ color: 0xf0d8d0, roughness: .3, transparent: true, opacity: .32, side: THREE.DoubleSide, depthWrite: false });
  const poolM = new THREE.MeshStandardMaterial({ color: 0x3a0306, roughness: .08, metalness: .1 });
  function colorize(g, f) { const p = g.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) c.set(f(p.getX(i), p.getY(i), p.getZ(i)), i * 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; }

  const CURV = 1 / (2 * .13), bend = (x, y) => -x * x * CURV - y * y * CURV * .15;   // torso: about a 13 cm radius side to side
  function chunkGeo() {
    const g = new THREE.IcosahedronGeometry(1, 1), p = g.attributes.position, sd = Math.random() * 9;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + .35 * n3(x * 2, y * 2, z * 2, sd); p.setXYZ(i, x * k * rnd(.9, 1.1), y * k, z * k * .8); }
    g.computeVertexNormals();
    return colorize(g, (x, y, z) => z > .75 ? [.55, .36, .3] : z > .5 && Math.random() < .3 ? [.78, .62, .3] : [.32 + Math.random() * .22, .015 + Math.random() * .03, .03]);
  }
  function soakGeo(r, sd) {
    const g = new THREE.RingGeometry(r * .92, r * 2.3, 40, 3), p = g.attributes.position, c = new Float32Array(p.count * 4);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), a = Math.atan2(y, x), rr = Math.hypot(x, y) / r;
      const edge = 1.6 + .5 * n3(Math.cos(a) * 2, Math.sin(a) * 2, 0, sd) + (y < 0 ? .5 : 0);   // runs further down
      p.setXYZ(i, x, y * .78, bend(x, y * .78));
      const al = clamp((edge - rr) / (edge - .92), 0, 1);
      c.set([.28, .01, .02, Math.pow(al, .6) * .95], i * 4);
    }
    g.setAttribute('color', new THREE.BufferAttribute(c, 4));
    return g;
  }
  const soakM = new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, roughness: .15, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  function stripGeo(L) {
    const g = new THREE.BoxGeometry(rnd(.006, .014), L, .004, 1, 5, 1), p = g.attributes.position, sd = Math.random() * 9;
    for (let i = 0; i < p.count; i++) { const y = p.getY(i), t = (L / 2 - y) / L; p.setXYZ(i, p.getX(i) * (1 - t * .6) + Math.sin(t * 5 + sd) * .004 * t, y - L / 2, p.getZ(i) + t * t * .02); }
    g.computeVertexNormals();
    return colorize(g, (x, y, z) => [.42 + Math.random() * .15, .02, .04]);
  }
  function makeHole(d, part, at, nrm, r) {
    const P = d.P[part];
    if (!P || P.loose || !P.g || !d.org) return null;
    if (HOLES.some(h => h.d === d && h.group.getWorldPosition(V0).distanceTo(at) < r * 1.4)) return null;
    if (HOLES.length >= (VR.on ? 4 : 7)) dropHole(HOLES[0]);
    const v = d.__gv !== undefined ? d.__gv : (d.__gv = ri(5));
    const ref = (refN++ % 7) + 1, sd = Math.random() * 9;
    const g = new THREE.Group();
    P.g.updateMatrixWorld(true);
    g.position.copy(P.g.worldToLocal(at.clone()));
    P.g.getWorldQuaternion(Q0);
    const nl = nrm.clone().applyQuaternion(Q0.clone().invert()).normalize();
    { const up = new V3(0, 1, 0), xa = new V3().crossVectors(up, nl); if (xa.lengthSq() < 1e-4) xa.set(1, 0, 0); xa.normalize(); const ya = new V3().crossVectors(nl, xa); g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(xa, ya, nl)); }
    P.g.add(g);
    g.updateMatrixWorld(true);
    const H = { d, part, group: g, r, ref, v, organs: [], parts: [] };
    const add = (m, ro) => { m.renderOrder = ro; g.add(m); H.parts.push(m); return m; };
    // the opening (writes the stencil only), slightly domed so it stays outside the skin
    const disc = new THREE.Mesh(new THREE.CircleGeometry(1, 28), discBase.clone());
    Object.assign(disc.material, { stencilWrite: true, stencilRef: ref, stencilFunc: THREE.AlwaysStencilFunc, stencilZPass: THREE.ReplaceStencilOp });
    { const p = disc.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), a = Math.atan2(y, x), k = 1 + .18 * n3(Math.cos(a) * 2, Math.sin(a) * 2, 0, sd); p.setXYZ(i, x * r * k, y * r * .75 * k, bend(x * r * k, y * r * .75 * k) + .006 + .01 * (1 - x * x - y * y)); } }
    disc.position.z = .004; add(disc, 10); H.disc = disc;
    // the cavity: the inside of a bowl, drawn only through the opening and always behind it
    const bowl = colorize(new THREE.SphereGeometry(1, 24, 16, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), (x, y, z) => {
      const k = Math.abs(n3(x * 6, y * 6, z * 6, sd)), w = wallCol[v];
      if (v === 4 && k > .62) return [.35, .4, .12];
      return [w[0] * (.7 + .6 * k), w[1] * (.7 + .6 * k), w[2] * (.7 + .6 * k)];
    });
    bowl.rotateX(Math.PI / 2);
    const cav = new THREE.Mesh(bowl, stencilMat(fleshM, ref, { side: THREE.BackSide, depthFunc: THREE.AlwaysDepth, depthWrite: true }));
    cav.scale.set(r * 1.7, r * 1.4, .12); add(cav, 11);
    // the organs that really sit behind the opening
    const GI = new THREE.Matrix4().copy(g.matrixWorld).invert();
    const found = [];
    for (const el of ANAT) {
      const m = d.org[el.id];
      if (!m || !TORSO[el.p] || !NAME[el.id]) continue;
      m.updateMatrixWorld(true);
      const loc = V0.setFromMatrixPosition(m.matrixWorld).applyMatrix4(GI), rad = Array.isArray(el.r) ? Math.max(el.r[0], el.r[1], el.r[2]) : el.r;
      if (loc.z > .04 || loc.z < -.2) continue;
      const lat = Math.hypot(loc.x / (r * 1.9), loc.y / (r * 1.6));
      if (lat > 1.2 + rad / r) continue;
      found.push({ el, m, lat });
    }
    found.sort((a, b) => a.lat - b.lat);
    for (const { el, m } of found.slice(0, 5)) {
      const mat = v === 2 && ORGD[el.k] ? ORGD[el.k] : m.material;
      const c = new THREE.Mesh(m.geometry, stencilMat(mat, ref));
      c.userData.free = mat;
      new THREE.Matrix4().multiplyMatrices(GI, m.matrixWorld).decompose(c.position, c.quaternion, c.scale);
      // pulled a little toward the opening so they fill it
      c.position.z = Math.max(c.position.z, -.07); c.position.x *= .8; c.position.y *= .8;
      add(c, 12);
      H.organs.push({ el, mesh: c, rest: c.position.clone(), restQ: c.quaternion.clone(), src: m, held: null, ties: null });
    }
    // what else is in there
    const inner = (geo, mat, x, y, z, s, ro) => { const m = new THREE.Mesh(geo, stencilMat(mat, ref)); m.position.set(x, y, z); if (s.isVector3) m.scale.copy(s); else m.scale.setScalar(s); return add(m, ro || 12); };
    const ball = new THREE.SphereGeometry(1, 10, 8);
    if (v === 0 || v === 3) for (let i = 0; i < (v === 3 ? 14 : 5); i++) { const m = inner(new THREE.DodecahedronGeometry(1, 0), fatM, rnd(-r, r), rnd(-r * .8, r * .8), rnd(-.06, -.015), rnd(.005, .011)); m.scale.y *= .6; m.rotation.set(rnd(0, 6), rnd(0, 6), 0); }
    if (v === 1) { const pool = inner(new THREE.CircleGeometry(1, 24), poolM, 0, -r * .25, -.05, new V3(r * 1.5, r * 1.1, 1), 13); }
    if (v === 2 && window.__GPARTS) for (let i = 0; i < 6; i++) { const k = ['clot', 'clot', 'rib', 'flesh'][i % 4]; const m = new THREE.Mesh(__GPARTS.geo(k), stencilMat(__GPARTS.mat, ref)); m.position.set(rnd(-r, r) * .8, rnd(-r, r) * .7, rnd(-.05, -.01)); m.rotation.set(rnd(0, 6), rnd(0, 6), 0); add(m, 12); }
    if (v === 3) for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 1.6, r * .9), stencilMat(memM, ref)); m.position.set(rnd(-.01, .01), rnd(-r * .4, r * .4), -.012 - i * .01); m.rotation.set(rnd(-.4, .4), rnd(-.4, .4), rnd(0, 3)); add(m, 14); }
    // torn flesh chunks round the rim: raw red meat with a thin rind of skin and yellow fat
    for (let i = 0; i < 22; i++) {
      const a = i / 22 * Math.PI * 2 + rnd(-.12, .12), m = new THREE.Mesh(chunkGeo(), fleshM);
      if (Math.random() < .2) continue;
      const rr = r * rnd(.9, 1.18), x = Math.cos(a) * rr, y = Math.sin(a) * rr * .77;
      m.position.set(x, y, bend(x, y) + rnd(-.004, .006));
      m.scale.setScalar(rnd(.006, .02)); m.scale.z *= rnd(.5, 1); m.scale.x *= rnd(.8, 1.6);
      m.rotation.set(rnd(-.5, .5), rnd(-.5, .5), a + rnd(-.4, .4));
      add(m, 0);
    }
    // skin soaked dark round the wound
    add(new THREE.Mesh(soakGeo(r, sd), soakM), 1).position.z = .002;
    // shredded strips hanging from the lower edge
    for (let i = 0; i < 4 + ri(4); i++) {
      const a = -Math.PI / 2 + rnd(-1.1, 1.1), L = rnd(.03, .09), m = new THREE.Mesh(stripGeo(L), fleshM);
      { const x = Math.cos(a) * r * .95, y = Math.sin(a) * r * .74; m.position.set(x, y, bend(x, y) + .004); }
      m.rotation.z = rnd(-.25, .25);
      add(m, 0);
    }
    if (v === 4 && window.__GPARTS) for (let i = 0; i < 2; i++) { const m = new THREE.Mesh(__GPARTS.geo('gut'), __GPARTS.mat); m.position.set(rnd(-r * .4, r * .4), -r * .6 - i * .03, .03 + i * .01); m.rotation.set(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)); m.scale.setScalar(1.3); add(m, 0); }
    HOLES.push(H);
    return H;
  }
  function dropHole(H) {
    const i = HOLES.indexOf(H); if (i >= 0) HOLES.splice(i, 1);
    if (H.group.parent) H.group.parent.remove(H.group);
    for (const o of H.organs) if (o.held) release(o.held);
  }
  // look for new deep wounds on the trunk
  let scanT = 0;
  function scan() {
    for (const d of DOLLS) {
      if (d.crowd || !d.wounds) continue;
      for (const w of d.wounds) {
        if (w.__hole || !TORSO[w.part] || !w.lp || !w.ln) continue;
        const deep = w.cut && w.K && w.K.area > .0014;
        if (!deep && !w.__blast) continue;
        w.__hole = true;
        const b = w.b || d.P[w.part].b;
        if (b !== d.P[w.part].b) continue;
        const at = new CV(); b.pointToWorldFrame(new CV(w.lp.x, w.lp.y, w.lp.z), at);
        const n = new CV(); b.vectorToWorldFrame(new CV(w.ln.x, w.ln.y, w.ln.z), n);
        makeHole(d, w.part, new V3(at.x, at.y, at.z), new V3(n.x, n.y, n.z), clamp(w.__blast ? .05 : Math.sqrt(w.K.area) * .9, .04, .075));
      }
    }
  }
  // a point-blank shotgun blast blows a hole straight in
  const OR_hit = hitDoll;
  hitDoll = function (d, obj, pt, nrm, dir, W, dist, budget) {
    const r = OR_hit(d, obj, pt, nrm, dir, W, dist, budget);
    try {
      const k = obj && obj.userData.k;
      if (W && W.pel > 1 && dist < 2.4 && TORSO[k] && !(TNOW - (d.__blastT || -9) < .5)) {
        d.__blastT = TNOW;
        setTimeout(() => { try { makeHole(d, k, new V3(pt.x, pt.y, pt.z), new V3(-dir.x, -dir.y, -dir.z), .055); } catch (e) { } }, 0);
      }
    } catch (e) { }
    return r;
  };

  /* ---------- holding an organ ---------- */
  let HOLD = null;
  const handPt = (src, out) => {
    if (src === 'desk') { cam.getWorldPosition(out); cam.getWorldDirection(V2); return out.addScaledVector(V2, HOLD ? HOLD.dist : .6); }
    if (src.grip) { src.grip.getWorldPosition(out); src.grip.getWorldQuaternion(Q0); return out.add(V2.set(0, -.02, -.06).applyQuaternion(Q0)); }
    return out;
  };
  function findOrgan(p, reach) {
    let best = null, bd = 1e9;
    for (const H of HOLES) for (const o of H.organs) {
      if (o.held || o.gone) continue;
      o.mesh.getWorldPosition(V1);
      const rad = Math.max(o.mesh.scale.x, o.mesh.scale.y, o.mesh.scale.z), dd = V1.distanceTo(p) - rad;
      if (dd < reach && dd < bd) { bd = dd; best = { H, o }; }
    }
    return best;
  }
  function begin(H, o, src) {
    const g = H.group;
    o.mesh.getWorldPosition(V1);
    const rad = Math.max(o.mesh.scale.x, o.mesh.scale.y, o.mesh.scale.z);
    if (!o.ties) {
      // tissue: anchors deeper in the cavity and to the sides, attached to the organ's surface
      o.ties = (TIE[o.el.id] || [6, 5, 4]).map((kg, i) => {
        const a = i / 6 * Math.PI * 2 + rnd(-.4, .4);
        const dir = new V3(Math.cos(a) * .8, Math.sin(a) * .6, -1).normalize();
        const A = o.rest.clone().addScaledVector(dir, rad * 1.25);   // in the hole's frame
        return { kg, A, dir, s: null };
      });
    }
    HOLD = { H, o, src, t: 0, over: 0, dist: src === 'desk' ? Math.max(.45, cam.getWorldPosition(V0).distanceTo(V1)) : 0, free: o.ties.every(t => t.cut), drip: 0 };
    o.held = HOLD;
    // strands drawn from the anchor in the body to the organ's surface
    for (const t of o.ties) {
      if (t.cut || t.s) continue;
      const O = t.dir.clone().multiplyScalar(-1).applyQuaternion(o.restQ.clone().invert()).normalize().multiplyScalar(-.9);
      t.s = strand({
        a: out => g.localToWorld(out.copy(t.A)),
        b: out => o.mesh.localToWorld(out.copy(O)),
        L0: rad * 1.25, r: .004 + t.kg * .00028, col: t.kg > 10 ? COLS[2] : COLS[ri(COLS.length)],
        dead: () => t.cut || o.gone
      });
    }
    sfx('meat', V1, .5);
    pulse(src, .5, 40);
  }
  function snapTie(t, o, H, reason) {
    t.cut = true; if (t.s) t.s.cut = true;
    H.group.localToWorld(V0.copy(t.A));
    bleed(H.d, V0, V1.set(rnd(-1, 1), 1, rnd(-1, 1)), reason === 'cut' ? 6 : 10);
    sfx(reason === 'cut' ? 'meat' : 'crunch', V0, .7);
    if (HOLD && HOLD.o === o) pulse(HOLD.src, reason === 'cut' ? .4 : .9, reason === 'cut' ? 30 : 70);
    if (o.ties.every(x => x.cut)) torn(o, H);
  }
  function torn(o, H) {
    if (HOLD && HOLD.o === o) HOLD.free = true;
    const d = H.d;
    try { if (d.org && d.org[o.el.id]) { const m = d.org[o.el.id]; if (m.parent) m.parent.remove(m); const i = d.xr.indexOf(m); if (i >= 0) d.xr.splice(i, 1); delete d.org[o.el.id]; } } catch (e) { }
    try {
      const k = o.el.k;
      if (k === 'heart' && d.alive) die(d, 'сердце вырвано');
      else if (k === 'lung') { d.lung = true; d.pneumo = 3; d.blood -= .4; }
      else { d.blood -= k === 'liver' ? .9 : .45; d.internal += .06; d.pain = 100; }
      if (d.alive) { try { scream(d, 1); } catch (e) { } }
    } catch (e) { }
    H.group.getWorldPosition(V0);
    bleed(d, V0, V1.set(0, 1, 0), 24);
    try { if (window.__COMBO) __COMBO.add('Ripped out ' + (NAME[o.el.id] || 'organ').toLowerCase(), 150); } catch (e) { }
  }
  function release(h) {
    const o = h.o, H = h.H;
    o.held = null; HOLD = null;
    if (h.free) {
      // a loose organ: physics, with the hand's throw
      o.gone = true;
      const m = o.mesh;
      m.getWorldPosition(V0); m.getWorldQuaternion(Q0); m.getWorldScale(V2);
      H.group.remove(m); scene.add(m); m.position.copy(V0); m.quaternion.copy(Q0); m.scale.copy(V2);
      const rad = Math.min(V2.x, V2.y, V2.z) * .9, b = new CANNON.Body({ mass: clamp(V2.x * V2.y * V2.z * 4000, .15, 1.5), linearDamping: .3, angularDamping: .5 });
      b.addShape(new CANNON.Sphere(Math.max(.02, rad))); b.position.set(V0.x, V0.y, V0.z); b.quaternion.set(Q0.x, Q0.y, Q0.z, Q0.w);
      const v = h.vel || V1.set(0, 0, 0); b.velocity.set(v.x, v.y, v.z);
      world.addBody(b);
      LOOSE.push({ b, m, t: 0, d: H.d });
      if (LOOSE.length > 12) { const x = LOOSE.shift(); scene.remove(x.m); world.removeBody(x.b); }
    } else {
      // still tied in: it slides back into place
      o.back = 1;
    }
    hud(null);
  }
  const LOOSE = [];
  const PREV = new V3(), VEL = new V3();
  function holdTick(dt) {
    const h = HOLD;
    if (!h) return;
    const { H, o } = h, g = H.group;
    if (!H.group.parent || !DOLLS.includes(H.d)) { release(h); return; }
    h.t += dt;
    if (h.src === 'desk') h.dist = Math.max(.3, h.dist - dt * .6);   // keep pulling towards you
    const T = handPt(h.src, V0).clone();
    VEL.subVectors(T, PREV).divideScalar(Math.max(dt, 1 / 120)); PREV.copy(T); h.vel = VEL.clone();
    const R = g.localToWorld(V1.copy(o.rest)).clone();
    // the organ leaves the cavity: it moves into the scene, keeping its world size
    if (o.mesh.parent !== scene) { o.stm = o.stm || o.mesh.material; o.mesh.material = o.mesh.userData.free; o.mesh.getWorldScale(V2); o.mesh.getWorldQuaternion(Q0); g.remove(o.mesh); scene.add(o.mesh); o.mesh.scale.copy(V2); o.mesh.quaternion.copy(Q0); o.mesh.renderOrder = 12; }
    const disp = T.clone().sub(R), L = disp.length();
    const live = o.ties.filter(t => !t.cut);
    let P = T, over = 0;
    if (!h.free && live.length) {
      const rad = Math.max(o.mesh.scale.x, o.mesh.scale.y, o.mesh.scale.z), allow = rad * 1.25 * 1.0 + .03;
      if (L > allow) { over = L - allow; P = R.clone().addScaledVector(disp.normalize(), allow + Math.min(over, .03) * .5); }
      const next = live.reduce((a, b) => a.kg <= b.kg ? a : b);
      h.need = next.kg; h.left = live.length; h.pullKg = Math.min(GRIP, over * 350);
      if (over > .025) {
        h.over += dt;
        // the body is dragged by the pull
        const b = H.d.P[H.part] && H.d.P[H.part].b;
        if (b) { const f = Math.min(GRIP, next.kg) * 9.8 * Math.min(dt, 1 / 45) * .6, n = disp.normalize(); b.applyImpulse(new CV(n.x * f, n.y * f, n.z * f), b.position); b.wakeUp(); }
        if ((h.creak = (h.creak || 0) - dt) <= 0) { h.creak = rnd(.25, .45); sfx('meat', P, .3); pulse(h.src, .25, 20); }
        if (GRIP >= next.kg && h.over > .14) { h.over = 0; snapTie(next, o, H, 'rip'); }
      } else h.over = Math.max(0, h.over - dt * 2);
    } else { h.need = 0; h.left = 0; h.pullKg = 0; }
    o.mesh.position.lerp(P, h.free ? 1 : .6);
    if ((h.drip -= dt) <= 0) { h.drip = .08; try { const es = EMIT_SRC; EMIT_SRC = H.d; emit(o.mesh.position.clone(), new V3(rnd(-.1, .1), -.4, rnd(-.1, .1)), .003, 3e-8, 0); EMIT_SRC = es; } catch (e) { } }
    hud(h);
  }
  // slide released organs back
  function backTick(dt) {
    for (const H of HOLES) for (const o of H.organs) {
      if (!o.back || o.held || o.gone) continue;
      if (o.mesh.parent === scene) {
        const R = H.group.localToWorld(V1.copy(o.rest));
        o.mesh.position.lerp(R, Math.min(1, dt * 8));
        if (o.mesh.position.distanceTo(R) < .004) {
          scene.remove(o.mesh); H.group.add(o.mesh); o.mesh.position.copy(o.rest); o.mesh.quaternion.copy(o.restQ);
          if (o.stm) o.mesh.material = o.stm;
          H.group.getWorldScale(V2); o.mesh.scale.divide(V2);
          o.back = 0;
        }
      } else o.back = 0;
    }
  }

  /* ---------- cutting tissue with a blade ---------- */
  function segDist(a, b, c, e) {
    const u = V0.subVectors(b, a), v = V1.subVectors(e, c), w = V2.subVectors(a, c);
    const A = u.dot(u), B = u.dot(v), C = v.dot(v), D = u.dot(w), E = v.dot(w), den = A * C - B * B;
    let s = den > 1e-9 ? clamp((B * E - C * D) / den, 0, 1) : 0, t = C > 1e-9 ? clamp((B * s + E) / C, 0, 1) : 0;
    s = A > 1e-9 ? clamp((B * t - D) / A, 0, 1) : 0;
    return a.clone().addScaledVector(u, s).distanceTo(c.clone().addScaledVector(v, t));
  }
  const BA = new V3(), BB = new V3(), BPrev = new V3();
  function bladeTick() {
    if (!VR.on || !VR.R || !VR.R.grip || !HOLD) return;
    const W = WPN[wi];
    if (!(W && (W.blade || W.melee))) return;
    const R = VR.R;
    if (W.blade && MBPV.length > 2) { BA.copy(MBPV[0]); BB.copy(MBPV[MBPV.length - 1]); }
    else { R.grip.getWorldPosition(BA); R.grip.getWorldQuaternion(Q0); BB.copy(BA).add(V2.set(0, 0, -.22).applyQuaternion(Q0)); }
    const moved = BB.distanceTo(BPrev); BPrev.copy(BB);
    if (moved < .004) return;
    const { H, o } = HOLD;
    for (const t of o.ties) {
      if (t.cut || !t.s) continue;
      t.s.a(PA); t.s.b(PB);
      if (segDist(BA, BB, PA, PB) < .02) snapTie(t, o, H, 'cut');
    }
  }
  // flat screen: with a knife or machete out, the attack button cuts the strand nearest the crosshair
  function deskCut() {
    if (!HOLD) return false;
    const W = WPN[wi];
    if (!(W && (W.blade || W.melee))) return false;
    cam.getWorldPosition(BA); cam.getWorldDirection(V2); BB.copy(BA).addScaledVector(V2, 2);
    let best = null, bd = .08;
    const { H, o } = HOLD;
    for (const t of o.ties) { if (t.cut || !t.s) continue; t.s.a(PA); t.s.b(PB); const dd = segDist(BA, BB, PA, PB); if (dd < bd) { bd = dd; best = t; } }
    if (!best) best = o.ties.find(t => !t.cut);
    if (best) { snapTie(best, o, H, 'cut'); try { sfxSwish(); } catch (e) { } }
    return true;
  }

  /* ---------- tearing off held limbs, heads and jaws ---------- */
  const TPULL = new Map();
  function partOf(d, b) { for (const k in d.P) if (d.P[k].b === b) return k; return null; }
  function grabbedPoint(con, b, out) {
    const pv = con.bodyA === b ? con.pivotA : con.pivotB, w = new CV();
    b.pointToWorldFrame(pv, w); return out.set(w.x, w.y, w.z);
  }
  function tearTick(dt) {
    const holds = [];
    if (VR.on) for (const c of VR.C || []) if (c.g && c.g.d && c.g.b && c.g.con) holds.push({ d: c.g.d, b: c.g.b, con: c.g.con, src: c, hand: c.hb });
    if (!VR.on && typeof grab !== 'undefined' && grab && grab.d && grab.con && !grab.piece) { const con = grab.con, hb = con.bodyA === hand ? con.bodyA : con.bodyB, b = con.bodyA === hb ? con.bodyB : con.bodyA; holds.push({ d: grab.d, b, con, src: 'desk', hand: hb }); }
    let shown = null;
    for (const h of holds) {
      const k = partOf(h.d, h.b);
      if (!k || !TEAR[k] || h.d.P[k].loose) continue;
      const gp = grabbedPoint(h.con, h.b, V0), hp = V1.set(h.hand.position.x, h.hand.position.y, h.hand.position.z);
      const st = gp.distanceTo(hp), key = h.d.id + k;
      // the jaw: a hand at the mouth pulling down
      if (k === 'head' && !h.d.__jaw) {
        const mouth = new CV(); h.b.pointToWorldFrame(new CV(0, -.045, .09), mouth);
        if (Math.hypot(gp.x - mouth.x, gp.y - mouth.y, gp.z - mouth.z) < .07 && (hp.y < gp.y - .05 && st > .09 || h.src === 'desk' && YANK)) {
          shown = { name: 'Jaw', need: 35, pull: Math.min(GRIP, st * 400) };
          if (GRIP >= 35 && (TPULL.set(key + 'j', (TPULL.get(key + 'j') || 0) + dt).get(key + 'j')) > .35) { ripJaw(h.d, mouth, h.src); TPULL.delete(key + 'j'); }
          continue;
        }
      }
      const yank = h.src === 'desk' && YANK;
      if (yank) { const n = V2.set(gp.x - h.d.P.chest.b.position.x, gp.y - h.d.P.chest.b.position.y, gp.z - h.d.P.chest.b.position.z).normalize(); h.b.applyImpulse(new CV(n.x * 4, n.y * 4, n.z * 4), h.b.position); }
      if (st > .1 || yank) {
        const key2 = key + 'y', yt = yank ? (TPULL.get(key2) || 0) + dt : 0; TPULL.set(key2, yt);
        const need = TEAR[k], pull = yank ? Math.min(GRIP, yt * 120) : Math.min(GRIP, (st - .1) * 450);
        shown = { name: { head: 'Head', uaL: 'Arm', uaR: 'Arm', laL: 'Forearm', laR: 'Forearm', ulL: 'Leg', ulR: 'Leg', llL: 'Lower leg', llR: 'Lower leg' }[k], need, pull };
        const t = (TPULL.get(key) || 0) + dt; TPULL.set(key, t);
        if ((t * 7 | 0) !== ((t - dt) * 7 | 0)) { pulse(h.src, .3, 25); sfx('meat', hp, .25); }
        if (GRIP >= need && pull >= need && (st > .16 || yank) && t > .4) { TPULL.delete(key); TPULL.delete(key2); tearOff(h.d, k, h.src); }
      } else { TPULL.delete(key); TPULL.delete(key + 'y'); }
    }
    if (!HOLD) hudTear(shown);
  }
  function tearOff(d, k, src) {
    const def = PDM[k], par = def && def.p && d.P[def.p];
    if (!par) return;
    const jw = new CV(), jl = new CV(def.j[0] - def.c[0], def.j[1] - def.c[1], def.j[2] - def.c[2]), pl = new CV(def.j[0] - PDM[def.p].c[0], def.j[1] - PDM[def.p].c[1], def.j[2] - PDM[def.p].c[2]);
    d.P[k].b.pointToWorldFrame(jl, jw);
    try { dismember(d, k); } catch (e) { bugLog('tearOff', e); return; }
    // the cheese pull: stringy tissue between the stump and the piece until it snaps
    const pb = d.P[k].b, sb = par.b, n = k === 'head' ? 9 : 7;
    for (let i = 0; i < n; i++) {
      const o1 = new CV(jl.x + rnd(-.03, .03), jl.y + rnd(-.01, .01), jl.z + rnd(-.03, .03)), o2 = new CV(pl.x + rnd(-.03, .03), pl.y + rnd(-.01, .01), pl.z + rnd(-.03, .03));
      const brk = rnd(.18, .85), W1 = new CV(), W2 = new CV();
      const s = strand({
        a: out => { sb.pointToWorldFrame(o2, W2); return out.set(W2.x, W2.y, W2.z); },
        b: out => { pb.pointToWorldFrame(o1, W1); return out.set(W1.x, W1.y, W1.z); },
        L0: .02, r: rnd(.0035, .0075), col: COLS[i % 3 === 0 ? 2 : i % 3 === 1 ? 0 : 1],
        dead: () => { if (!DOLLS.includes(d)) return true; s.a(PA); s.b(PB); if (PA.distanceTo(PB) > brk) { bleed(d, PA, V2.set(rnd(-1, 1), 1, rnd(-1, 1)), 4); sfx('drip', PA, .4); return true; } return false; }
      });
    }
    bleed(d, new V3(jw.x, jw.y, jw.z), new V3(0, 1, 0), 30);
    sfx('crunch', new V3(jw.x, jw.y, jw.z), .9); sfx('splat', new V3(jw.x, jw.y, jw.z), .7);
    pulse(src, 1, 120);
    try { if (d.alive && k === 'head') die(d, 'голова оторвана'); } catch (e) { }
    try { if (window.__COMBO) __COMBO.add(k === 'head' ? 'Head ripped off' : 'Limb ripped off', k === 'head' ? 300 : 150); } catch (e) { }
  }
  const mouthM = new THREE.MeshStandardMaterial({ color: 0x3a0508, roughness: .25 });
  function ripJaw(d, mouth, src) {
    d.__jaw = true;
    const P = d.P.head;
    // where the jaw was: a raw, wet gap
    const gap = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), mouthM);
    gap.scale.set(.045, .03, .03); gap.position.set(0 - PDM.head.c[0] * 0, -.05, .07); P.g.add(gap);
    let jaw = null;
    try { if (window.__GPARTS) { jaw = __GPARTS.spawn('jaw', new V3(mouth.x, mouth.y - .03, mouth.z), new V3(rnd(-.5, .5), -1, .8), d); __GPARTS.spawn('tongue', new V3(mouth.x, mouth.y - .05, mouth.z), new V3(0, -1, .5), d); } } catch (e) { }
    if (jaw) for (let i = 0; i < 6; i++) {
      const o1 = new CV(rnd(-.03, .03), -.06, rnd(.03, .08)), brk = rnd(.1, .45), W1 = new CV();
      const s = strand({ a: out => { P.b.pointToWorldFrame(o1, W1); return out.set(W1.x, W1.y, W1.z); }, b: out => out.copy(jaw.mesh.position).add(V2.set(rnd(-.01, .01), 0, 0)), L0: .02, r: rnd(.003, .006), col: COLS[i % 3 ? 0 : 2],
        dead: () => { s.a(PA); s.b(PB); return PA.distanceTo(PB) > brk || jaw.mesh.parent !== scene; } });
    }
    bleed(d, new V3(mouth.x, mouth.y, mouth.z), new V3(0, -.2, 1), 26);
    sfx('crunch', new V3(mouth.x, mouth.y, mouth.z), .9);
    pulse(src, 1, 100);
    try { if (d.alive) { d.pain = 100; scream(d, 1); } } catch (e) { }
    try { if (window.__COMBO) __COMBO.add('Jaw ripped off', 200); } catch (e) { }
  }

  /* ---------- input ---------- */
  const OR_vrGrab = vrGrab;
  vrGrab = function (c) {
    try {
      if (VR.on && c && c.grip && !c.g && !HOLD && HOLES.length) {
        const p = handPt(c, new V3());
        let f = findOrgan(p, .05);
        if (!f) for (const H of HOLES) {   // a hand in the opening takes whatever is nearest inside
          H.group.getWorldPosition(V1);
          if (p.distanceTo(V1) > H.r * 2.6) continue;
          let bd = 1e9;
          for (const o of H.organs) { if (o.held || o.gone) continue; o.mesh.getWorldPosition(V2); const dd = V2.distanceTo(p); if (dd < bd) { bd = dd; f = { H, o }; } }
          if (f) break;
        }
        if (f) { begin(f.H, f.o, c); return; }
      }
    } catch (e) { bugLog('organGrab', e); }
    return OR_vrGrab(c);
  };
  const OR_vrDrop = vrDrop;
  vrDrop = function (c) { if (HOLD && HOLD.src === c) { release(HOLD); return; } return OR_vrDrop(c); };
  function deskTry() {
    if (VR.on || HOLD || !HOLES.length) return false;
    cam.updateMatrixWorld();
    const rc = new THREE.Raycaster(); rc.setFromCamera({ x: 0, y: 0 }, cam); rc.far = 1.8;
    const hit = rc.intersectObjects(HOLES.map(h => h.disc), false)[0];
    if (!hit) return false;
    const H = HOLES.find(h => h.disc === hit.object);
    let best = null, bd = 1e9;
    for (const o of H.organs) { if (o.held || o.gone) continue; o.mesh.getWorldPosition(V1); const dd = rc.ray.distanceToPoint(V1); if (dd < bd) { bd = dd; best = o; } }
    if (!best) return false;
    begin(H, best, 'desk');
    return true;
  }
  // flat screen: hold G while holding a Push to yank the part you hold
  let YANK = false;
  addEventListener('keydown', e => { if (e.code === 'KeyG') YANK = true; });
  addEventListener('keyup', e => { if (e.code === 'KeyG') YANK = false; });
  const isGrabKey = e => e.code === 'KeyE';
  addEventListener('keydown', e => { if (!isGrabKey(e) || e.repeat || /INPUT|SELECT|TEXTAREA/.test((e.target || {}).tagName || '')) return; if (deskTry()) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);
  addEventListener('keyup', e => { if (isGrabKey(e) && HOLD && HOLD.src === 'desk') { release(HOLD); e.stopImmediatePropagation(); } }, true);
  addEventListener('mousedown', e => {
    if (e.button === 2 && deskTry()) { e.stopImmediatePropagation(); e.preventDefault(); return; }
    if (e.button === 0 && HOLD && HOLD.src === 'desk' && deskCut()) { e.stopImmediatePropagation(); e.preventDefault(); }
  }, true);
  addEventListener('mouseup', e => { if (e.button === 2 && HOLD && HOLD.src === 'desk') { release(HOLD); e.stopImmediatePropagation(); } }, true);
  addEventListener('keydown', e => { if (e.code === 'Space' && HOLD && HOLD.src === 'desk' && deskCut()) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);
  setTimeout(() => {
    const gb = document.getElementById('grab'), fb = document.getElementById('fire');
    if (gb) { gb.addEventListener('pointerdown', e => { if (deskTry()) { e.stopImmediatePropagation(); e.preventDefault(); } }, true); gb.addEventListener('pointerup', e => { if (HOLD && HOLD.src === 'desk') { release(HOLD); e.stopImmediatePropagation(); } }, true); }
    if (fb) fb.addEventListener('pointerdown', e => { if (HOLD && HOLD.src === 'desk' && deskCut()) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);
  }, 0);

  /* ---------- the display: what you are holding and what it takes ---------- */
  const box = document.createElement('div');
  box.style.cssText = 'position:fixed;left:50%;bottom:calc(env(safe-area-inset-bottom,0px) + 150px);transform:translateX(-50%);z-index:8;pointer-events:none;font:800 14px system-ui,sans-serif;color:#fff;background:rgba(20,0,0,.72);padding:8px 14px;border-radius:10px;display:none;text-align:center;min-width:220px';
  document.body.append(box);
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 160;
  const cx = cv.getContext('2d'), tex = new THREE.CanvasTexture(cv);
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(.2, .0625), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false }));
  plate.renderOrder = 30; plate.visible = false; scene.add(plate);
  let sig = '';
  function show(lines, frac, ok, at) {
    const s = lines.join('|') + (frac * 20 | 0) + ok;
    const bar = `<div style="height:6px;border-radius:3px;background:#3a1a1a;margin-top:6px;overflow:hidden"><div style="height:100%;width:${(frac * 100).toFixed(0)}%;background:${ok ? '#e33' : '#888'}"></div></div>`;
    if (!VR.on) { box.style.display = ''; if (s !== sig) box.innerHTML = lines.map((l, i) => `<div style="${i ? 'font-size:12px;opacity:.9' : ''}">${l}</div>`).join('') + bar; plate.visible = false; }
    else {
      box.style.display = 'none';
      if (s !== sig) {
        cx.clearRect(0, 0, 512, 160); cx.fillStyle = 'rgba(25,0,0,.82)'; cx.fillRect(0, 0, 512, 160);
        cx.fillStyle = '#fff'; cx.textAlign = 'center'; cx.font = '800 44px system-ui,sans-serif'; cx.fillText(lines[0], 256, 52);
        cx.font = '600 30px system-ui,sans-serif'; cx.fillText(lines[1] || '', 256, 96);
        cx.fillStyle = '#3a1a1a'; cx.fillRect(40, 120, 432, 16); cx.fillStyle = ok ? '#e33' : '#888'; cx.fillRect(40, 120, 432 * frac, 16);
        tex.needsUpdate = true;
      }
      plate.visible = !(VR.panel === true || !!(VR.panel && VR.panel.visible));
      cam.getWorldPosition(V2);
      plate.position.copy(at).add(V1.set(0, .14, 0)); plate.lookAt(V2);
    }
    sig = s;
  }
  function hide() { box.style.display = 'none'; plate.visible = false; sig = ''; }
  function hud(h) {
    if (!h) return hide();
    const nm = NAME[h.o.el.id] || 'Organ';
    if (h.free) return show([nm + ' torn out', 'Let go to drop it'], 1, true, h.o.mesh.position);
    const ok = GRIP >= h.need;
    show([nm + ' · ' + h.left + ' strand' + (h.left === 1 ? '' : 's') + ' left', 'Next needs ' + h.need + ' kg · your grip ' + GRIP + ' kg' + (ok ? '' : ' · cut it')], clamp(h.pullKg / Math.max(1, h.need), 0, 1), ok, h.o.mesh.position);
  }
  function hudTear(s) {
    if (!s) return hide();
    const ok = GRIP >= s.need, at = VR.on && VR.C ? (VR.C.find(c => c.g) || {}).grip : null;
    show([(ok ? 'Tearing: ' : 'Too strong: ') + s.name, 'Needs ' + s.need + ' kg · your grip ' + GRIP + ' kg'], clamp(s.pull / s.need, 0, 1), ok, at ? at.getWorldPosition(new V3()) : cam.position);
  }

  /* ---------- every frame ---------- */
  const OR_frame = frame;
  frame = function (rdt, dt) {
    OR_frame(rdt, dt);
    try {
      if ((scanT -= rdt) <= 0) { scanT = .3; scan(); for (const H of HOLES.slice()) if (!DOLLS.includes(H.d) || !H.group.parent) dropHole(H); }
      const t = Math.max(dt, 0);
      // VR: a hand reaching into a hole (or holding an organ) passes through the body instead of shoving it
      if (VR.on && HOLES.length) for (const c of VR.C || []) {
        if (!c.grip) continue;
        if (HOLD && HOLD.src === c) { c.cT = TNOW + .35; continue; }
        c.grip.getWorldPosition(V0);
        for (const H of HOLES) { H.group.getWorldPosition(V1); if (V0.distanceTo(V1) < H.r * 3.2) { c.cT = TNOW + .35; break; } }
      }
      if (HOLD) { holdTick(t || rdt); bladeTick(); }
      tearTick(rdt);
      backTick(rdt);
      for (const L of LOOSE) { L.t += dt; L.m.position.set(L.b.position.x, L.b.position.y, L.b.position.z); L.m.quaternion.set(L.b.quaternion.x, L.b.quaternion.y, L.b.quaternion.z, L.b.quaternion.w); }
      drawStrands();
    } catch (e) { bugLog('organRip', e); }
  };
  const OR_clean = cleanBlood;
  cleanBlood = function () {
    OR_clean();
    for (const L of LOOSE) { scene.remove(L.m); world.removeBody(L.b); }
    LOOSE.length = 0;
  };

  return {
    HOLES, STR, makeHole, begin, release, findOrgan, tearOff, ripJaw,
    get grip() { return GRIP; }, set grip(v) { setGrip(v); },
    get hold() { return HOLD; }
  };
})();
window.__ORIP = ORIP;
