/* ===== 3D blood =====
   - Flying drops: lit, glossy teardrops (round head, short tail along the flight) instead of flat unlit dots,
     with a bright highlight so they read as liquid in the headset.
   - Painted blood (splats, drips, pools) gets real relief: the edge of every patch is a raised, rounded rim
     (a meniscus) that catches the light, the middle is a flat wet film. Worked out in the shader from the
     blood's own coverage, so it costs no extra draw calls.
   - Beads: a big drop that lands leaves a raised glossy bead on the floor or wall, stretched the way it was
     flying. Beads slowly flatten and go dark as the blood dries.
   - Splash: a big, fast drop hitting a hard surface throws a crown of small droplets that fly off in 3D and
     land as their own little spatter.
   Embedded by scripts/embed-backyard-mode.mjs after gore-fx.js. */
const BLOOD3D = (() => {
  /* ---------- reflections: a small painted room (ceiling light strips, walls, floor) ---------- */
  let ENV = null;
  try {
    const c = document.createElement('canvas'); c.width = 512; c.height = 256;
    const g = c.getContext('2d');
    const gr = g.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, '#2a2c30'); gr.addColorStop(.38, '#3c3f45'); gr.addColorStop(.5, '#b9bfc6'); gr.addColorStop(.56, '#8d939a'); gr.addColorStop(1, '#5b6066');
    g.fillStyle = gr; g.fillRect(0, 0, 512, 256);
    g.fillStyle = '#ffffff';
    for (let i = 0; i < 9; i++) { const x = i * 57 + 10; g.fillRect(x, 18, 30, 7); g.fillRect(x + 12, 46, 22, 5); g.fillRect(x + 4, 74, 16, 4); }
    g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(0, 120, 512, 6);
    const tex = new THREE.CanvasTexture(c); tex.mapping = THREE.EquirectangularReflectionMapping; tex.encoding = THREE.sRGBEncoding;
    const pm = new THREE.PMREMGenerator(rd); ENV = pm.fromEquirectangular(tex).texture; pm.dispose(); tex.dispose();
  } catch (e) { bugLog('blood3d env', e); }
  const wet = m => { if (ENV && m) { m.envMap = ENV; m.envMapIntensity = .9; m.needsUpdate = true; } return m; };

  /* ---------- flying drops ---------- */
  // teardrop: round head forward (+y, the way the drop flies), gently tapering tail behind
  const tear = (() => {
    const pts = [];
    for (let i = 0; i <= 16; i++) {
      const th = i / 16 * Math.PI, y = -Math.cos(th);
      pts.push(new THREE.Vector2(Math.sin(th) * (.62 + .38 * (1 - Math.cos(th)) / 2), y));
    }
    const g = new THREE.LatheGeometry(pts, 10);
    g.computeVertexNormals();
    return g;
  })();
  try {
    INST.geometry = tear;
    INST.material = wet(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .12, metalness: 0, emissive: 0x160000 }));
  } catch (e) { bugLog('blood3d drops', e); }

  /* ---------- relief on painted blood ---------- */
  const B3_make = makeTile;
  makeTile = function (s, i, j) {
    const t = B3_make(s, i, j);
    try {
      if (t && t.m && t.m.material && !t.m.material.__b3) {
        const mat = t.m.material, prev = mat.onBeforeCompile;
        mat.__b3 = 1; wet(mat); mat.envMapIntensity = .75;
        mat.extensions = Object.assign(mat.extensions || {}, { derivatives: true });
        mat.onBeforeCompile = (sh, r) => {
          prev(sh, r);
          // a rounded rim where the blood gets thin, flat in the middle; the slope tilts the normal
          sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_maps>',
            '#include <normal_fragment_maps>\n' +
            '#ifdef USE_MAP\n{float h=thick*(1.0-0.55*thick)*2.2;vec3 sX=dFdx(-vViewPosition),sY=dFdy(-vViewPosition),n0=normal;' +
            'vec3 R1=cross(sY,n0),R2=cross(n0,sX);float det=dot(sX,R1);vec2 dh=vec2(dFdx(h),dFdy(h))*0.6;' +
            'vec3 gr=sign(det)*(dh.x*R1+dh.y*R2);normal=normalize(abs(det)*n0-gr);}\n#endif')
            // a little more shine on the wet film
            .replace('roughnessFactor*=mix(1.0,0.62,thick);', 'roughnessFactor*=mix(0.85,0.42,thick);');
        };
        mat.customProgramCacheKey = () => 'b3tile';
        mat.needsUpdate = true;
      }
    } catch (e) { bugLog('blood3d tile', e); }
    return t;
  };
  // tiles made before this module ran (none normally, but a restart can keep some)
  try { for (const t of TILES) if (t.m && t.m.material && !t.m.material.__b3) { /* leave as they are */ } } catch (e) { }

  /* ---------- beads ---------- */
  const MAXB = 420;
  const beadGeo = (() => {
    // a flattened dome with a wavy edge: thick in the middle, a rounded lip at the rim
    const g = new THREE.SphereGeometry(1, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), k = 1 + .09 * Math.sin(a * 5 + 1) + .06 * Math.sin(a * 9 + 2);
      p.setXYZ(i, x * k, Math.pow(Math.max(y, 0), .7), z * k);
    }
    g.computeVertexNormals();
    return g;
  })();
  const beadMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .1, metalness: 0 });
  wet(beadMat);
  const BI = new THREE.InstancedMesh(beadGeo, beadMat, MAXB);
  BI.frustumCulled = false; BI.count = 0; BI.renderOrder = 4; BI.receiveShadow = true;
  BI.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAXB * 3), 3);
  scene.add(BI);
  const BEADS = [];
  let bi = 0;
  const FRESH = new THREE.Color(0x960a14), DRY = new THREE.Color(0x340306), ART = new THREE.Color(0xb0101c), CB = new THREE.Color();
  const M = new THREE.Matrix4(), BQ = new THREE.Quaternion(), BS = new V3(), BX = new V3(), BY = new V3(), BZ = new V3(), BM = new THREE.Matrix4();
  function bead(at, n, dir, rad, e, art) {
    if (rad < .0008) return;
    BY.copy(n).normalize();
    BX.copy(dir).addScaledVector(BY, -dir.dot(BY)); if (BX.lengthSq() < 1e-8) { BX.set(1, 0, 0).addScaledVector(BY, -BY.x); } BX.normalize();
    BZ.crossVectors(BX, BY);
    BM.makeBasis(BX, BY, BZ); BQ.setFromRotationMatrix(BM);
    const b = { p: at.clone().addScaledVector(BY, .0035), q: BQ.clone(), rx: rad * clamp(e, 1, 2.6), rz: rad, h: rad * rnd(.16, .26), t: 0, art };
    if (BEADS.length < MAXB) BEADS.push(b); else { BEADS[bi] = b; bi = (bi + 1) % MAXB; }
    dirty = true;
  }
  let dirty = false, age = 0;
  function drawBeads(dt) {
    age += dt;
    if (!dirty && age < .5) return;
    const k = age; age = 0; dirty = false;
    let n = 0;
    for (const b of BEADS) {
      b.t += k;
      const dryK = clamp(b.t / 90, 0, 1);                // drying over a minute and a half
      BS.set(b.rx, b.h * (1 - .7 * dryK), b.rz);
      M.compose(b.p, b.q, BS);
      BI.setMatrixAt(n, M);
      CB.copy(b.art ? ART : FRESH).lerp(DRY, dryK);
      BI.setColorAt(n, CB);
      n++;
    }
    BI.count = n;
    BI.instanceMatrix.needsUpdate = true;
    BI.instanceColor.needsUpdate = true;
  }

  /* ---------- landing: beads and splash crowns ---------- */
  const B3_hit = splatHit;
  const AT = new V3(), DIRV = new V3(), TU = new V3(), TV2 = new V3();
  splatHit = function (s, x, y, q) {
    let inPool = false;
    try { inPool = s.flat && !!poolAt(s, x, y); } catch (e) { }
    const r = B3_hit(s, x, y, q);
    try {
      const v = q.v, sp = v.length(), vn = Math.max(.04, -v.dot(s.n)), d0 = dropD0(q);
      AT.copy(PHIT);
      DIRV.copy(v).addScaledVector(s.n, -v.dot(s.n));
      const vt = DIRV.length(); if (vt > 1e-4) DIRV.multiplyScalar(1 / vt); else DIRV.set(1, 0, 0);
      const e = clamp(sp / vn, 1, 9);
      if (!inPool && d0 > 1.1e-3 && Math.random() < (VR.on ? .6 : .85))
        bead(AT, s.n, DIRV, d0 * (.62 + .3 * Math.sqrt(Math.min(vn, 9))), e < 1.08 ? 1 : 1 + (e - 1) * .45, q.k === 2);
      // a big fast drop on a hard surface throws a crown of droplets
      if (d0 > 1.6e-3 && vn > 2.6 && PT.length < MAXP - 40) {
        const nn = Math.min(VR.on ? 4 : 7, 2 + Math.round((vn - 2.6) * 1.2 * (1.2 - (s.rough || .4))));
        TU.copy(s.u); TV2.copy(s.v);
        const es = EMIT_SRC; EMIT_SRC = null;
        for (let i = 0; i < nn; i++) {
          const a = Math.random() * Math.PI * 2, fw = e > 1.3 ? .55 : 0;   // a glancing hit throws them forward
          const cx = Math.cos(a), cy = Math.sin(a), out = V2T.set(0, 0, 0).addScaledVector(TU, cx).addScaledVector(TV2, cy).addScaledVector(DIRV, fw * 2).normalize();
          const vel = out.multiplyScalar(vn * rnd(.18, .42) + vt * .25).addScaledVector(s.n, vn * rnd(.1, .3));
          emit(AT.clone().addScaledVector(s.n, .004), vel, rnd(.00025, .0007), 0, q.k);
        }
        EMIT_SRC = es;
      }
    } catch (e) { bugLog('blood3d hit', e); }
    return r;
  };
  const V2T = new V3();

  const B3_frame = frame;
  frame = function (rdt, dt) { B3_frame(rdt, dt); try { if (dt > 0 || dirty) drawBeads(Math.max(dt, 0)); } catch (e) { bugLog('blood3d', e); } };
  const B3_clean = cleanBlood;
  cleanBlood = function () { B3_clean(); BEADS.length = 0; bi = 0; BI.count = 0; };

  return { BEADS, BI, bead, tear, gush: (...a) => gush(...a), get PT() { return PT; } };
})();
window.__B3D = BLOOD3D;
