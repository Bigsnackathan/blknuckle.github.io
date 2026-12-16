// Fight venues: the BK castle Arena (you vs one Push), a school Bathroom and a School Yard (a frozen crowd of
// Pushes watches you fight one aggressive Push). Built with the map kit from world-maps.js; the fight itself is
// the backyard fight system (backyard-mode.js) pointed at this map. Embedded after world-maps.js.
const VENUES = (() => {
  const K = WORLD;
  const kit = () => K.KIT_ || null;

  /* ---------- painted textures ---------- */
  function canvasTex(w, h, paint, rx, ry) {
    const c = mkCanvas(w, h), g = c.getContext('2d');
    paint(g, w, h);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx || 1, ry || 1); t.anisotropy = 4;
    t.encoding = THREE.sRGBEncoding;
    return t;
  }
  const stoneTex = (rx, ry, base) => canvasTex(512, 512, (g, w, h) => {
    const r = rng(17);
    g.fillStyle = '#2d3238'; g.fillRect(0, 0, w, h);
    const bw = 64, bh = 64;
    for (let y = 0; y < h; y += bh) for (let x = 0; x < w; x += bw) {
      const k = .82 + r() * .3, c = new THREE.Color(base || 0x8e9aa6).multiplyScalar(k);
      g.fillStyle = '#' + c.getHexString(); g.fillRect(x + 2, y + 2, bw - 4, bh - 4);
      for (let i = 0; i < 26; i++) { g.fillStyle = r() < .5 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.07)'; g.fillRect(x + 2 + r() * (bw - 8), y + 2 + r() * (bh - 8), 2 + r() * 8, 2 + r() * 8); }
      g.strokeStyle = 'rgba(255,255,255,.1)'; g.strokeRect(x + 3.5, y + 3.5, bw - 7, bh - 7);
    }
  }, rx, ry);
  const roughStoneTex = (rx, ry) => canvasTex(256, 512, (g, w, h) => {
    const r = rng(23);
    g.fillStyle = '#76818a'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) { g.fillStyle = ['rgba(30,36,42,.35)', 'rgba(150,160,170,.18)', 'rgba(80,90,100,.3)'][i % 3]; g.beginPath(); g.ellipse(r() * w, r() * h, 3 + r() * 16, 2 + r() * 10, r() * 3, 0, TAU); g.fill(); }
  }, rx, ry);
  const sandTileTex = rep => canvasTex(512, 512, (g, w, h) => {
    const r = rng(31), n = 8, s = w / n;
    g.fillStyle = '#b9a47c'; g.fillRect(0, 0, w, h);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const c = new THREE.Color(0xe3cf9f).multiplyScalar(.9 + r() * .14);
      g.fillStyle = '#' + c.getHexString(); g.fillRect(i * s + 1.5, j * s + 1.5, s - 3, s - 3);
      for (let k = 0; k < 14; k++) { g.fillStyle = 'rgba(120,95,60,.12)'; g.fillRect(i * s + r() * s, j * s + r() * s, 2 + r() * 5, 2 + r() * 5); }
    }
    g.strokeStyle = 'rgba(70,58,40,.45)'; g.lineWidth = 1.3;
    for (let k = 0; k < 7; k++) { g.beginPath(); let x = r() * w, y = r() * h; g.moveTo(x, y); for (let q = 0; q < 6; q++) { x += (r() - .5) * 60; y += (r() - .5) * 60; g.lineTo(x, y); } g.stroke(); }
  }, rep, rep);
  const tileTex = (size, grout, base, rep, band) => canvasTex(512, 512, (g, w, h) => {
    const r = rng(size * 7 + 3), n = Math.round(w / size);
    g.fillStyle = grout; g.fillRect(0, 0, w, h);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const c = new THREE.Color(base).multiplyScalar(.96 + r() * .05);
      if (band) { const p = r(); if (p < .3) c.set(0x9aa3ab); else if (p < .45) c.set(0x7f97b0); else if (p < .6) c.set(0xd7dade); }
      g.fillStyle = '#' + c.getHexString(); g.fillRect(i * size + 1, j * size + 1, size - 2, size - 2);
    }
  }, rep[0], rep[1]);
  const woodTex = (rx, ry, base) => canvasTex(256, 256, (g, w, h) => {
    const r = rng(41);
    g.fillStyle = base || '#5a3a22'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 70; i++) { g.strokeStyle = r() < .5 ? 'rgba(0,0,0,.18)' : 'rgba(255,220,180,.08)'; g.lineWidth = 1 + r() * 2; g.beginPath(); const y = r() * h; g.moveTo(0, y); g.bezierCurveTo(w * .3, y + (r() - .5) * 10, w * .6, y + (r() - .5) * 10, w, y + (r() - .5) * 6); g.stroke(); }
  }, rx, ry);
  function bannerTex() {
    return canvasTex(256, 512, (g, w, h) => {
      g.fillStyle = '#8e1414'; g.fillRect(0, 0, w, h);
      const grd = g.createLinearGradient(0, 0, w, 0); grd.addColorStop(0, 'rgba(0,0,0,.25)'); grd.addColorStop(.5, 'rgba(255,255,255,.06)'); grd.addColorStop(1, 'rgba(0,0,0,.25)');
      g.fillStyle = grd; g.fillRect(0, 0, w, h);
      g.strokeStyle = '#d9b13a'; g.lineWidth = 10;
      g.beginPath(); g.moveTo(14, 0); g.lineTo(14, h * .78); g.lineTo(w / 2, h - 14); g.lineTo(w - 14, h * .78); g.lineTo(w - 14, 0); g.stroke();
      g.fillStyle = '#7a1010'; g.beginPath(); g.arc(w / 2, h * .36, 70, 0, TAU); g.fill();
      g.strokeStyle = '#d9b13a'; g.lineWidth = 7; g.beginPath(); g.arc(w / 2, h * .36, 70, 0, TAU); g.stroke();
      g.lineWidth = 3; g.beginPath(); g.arc(w / 2, h * .36, 58, 0, TAU); g.stroke();
      g.fillStyle = '#e8c454'; g.font = 'italic 900 64px Georgia,serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('BK', w / 2, h * .36 + 4);
    });
  }
  function boardTex(title, rows) {
    return canvasTex(512, 640, (g, w, h) => {
      g.fillStyle = '#1b130d'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#e9d6a6'; g.font = '700 38px Georgia,serif'; g.textAlign = 'center'; g.fillText(title, w / 2, 56);
      g.fillStyle = '#d9b13a'; g.fillRect(40, 72, w - 80, 3);
      g.font = '600 26px Georgia,serif';
      rows.forEach((r, i) => { g.textAlign = 'left'; g.fillStyle = '#efe3c6'; g.fillText((i + 1) + '.  ' + r[0], 50, 120 + i * 50); g.textAlign = 'right'; g.fillText(String(r[1]), w - 50, 120 + i * 50); });
    });
  }

  /* ---------- torch flames (animated) ---------- */
  const flameTex = canvasTex(64, 128, (g, w, h) => {
    const grd = g.createRadialGradient(w / 2, h * .7, 2, w / 2, h * .6, w * .6);
    grd.addColorStop(0, 'rgba(255,250,200,1)'); grd.addColorStop(.35, 'rgba(255,170,40,.95)'); grd.addColorStop(1, 'rgba(255,60,0,0)');
    g.fillStyle = grd; g.beginPath(); g.ellipse(w / 2, h * .62, w * .42, h * .42, 0, 0, TAU); g.fill();
  });
  function torches(list, store) {
    const mat = new THREE.SpriteMaterial({ map: flameTex, color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    for (const [x, y, z] of list) {
      const s = new THREE.Sprite(mat); s.position.set(x, y + .16, z); s.scale.set(.28, .5, .28);
      s.userData.ph = Math.random() * 10;
      scene.add(s); store.push(s);
    }
    return mat;
  }

  /* ---------- the crowd: Pushes that watch the fight and cannot be hurt ---------- */
  // Spectators are spawned as real Pushes, struck into a cheering pose, then baked into still statues: one merged
  // mesh per material with no skeleton, no physics bodies and no AI. A full Push costs ~20 draw calls and a dozen
  // physics bodies every frame; a statue costs one or two draws and a single static box.
  const CROWD = new Set();
  let crowdOB = [], statues = [], bakeIn = -1;
  function spawnCrowd(spots, look) {
    clearCrowd();
    for (const [x, z] of spots) {
      const h = Math.atan2(look[0] - x, look[1] - z);
      const d = makeDoll(x, z, h);
      if (!d) continue;
      d.crowd = true; d.name = 'Spectator';
      try { __WARDROBE.apply(d, __WARDROBE.randomOutfit(d.id * 31 + 7)); } catch (e) { } d.st = 'idle'; d.fear = 0; d.conc = 100;
      d.cheer = { ph: Math.random() * 10, rate: .6 + Math.random() * .9, style: Math.floor(Math.random() * 3) };
      d.statueAt = { x, z, h };
      for (const k in d.P) { const b = d.P[k].b; b.type = CANNON.Body.KINEMATIC; b.mass = 0; b.updateMassProperties(); b.velocity.set(0, 0, 0); b.angularVelocity.set(0, 0, 0); }
      const o = { x0: x - .26, x1: x + .26, z0: z - .26, z1: z + .26, top: 1.75 };
      OB.push(o); crowdOB.push(o);
      CROWD.add(d);
    }
    bakeIn = 4; // let them strike their pose for a few frames first
  }
  function clearCrowd() {
    bakeIn = -1;
    for (const d of CROWD) if (DOLLS.includes(d)) removeDoll(d);
    CROWD.clear();
    for (const o of crowdOB) { const i = OB.indexOf(o); if (i >= 0) OB.splice(i, 1); }
    crowdOB = [];
    for (const S of statues) {
      scene.remove(S.g);
      S.g.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material && o.material.userData.statueOwn) o.material.dispose(); });
      if (S.body) world.removeBody(S.body);
      const i = ENV.indexOf(S.proxy); if (i >= 0) ENV.splice(i, 1);
    }
    statues = [];
  }

  // CPU skinning of one vertex: what the GPU would draw this frame, in world space
  const SKN = { v: new V3(), n: new V3(), t: new V3(), m: new THREE.Matrix4(), acc: new THREE.Matrix4(), w: new THREE.Vector4(), i: new THREE.Vector4(), nm: new THREE.Matrix3() };
  function bakeMesh(o, out) {
    const g = o.geometry, P = g.attributes.position, N = g.attributes.normal, UV = g.attributes.uv;
    if (!P) return;
    const n = P.count, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2);
    const skin = o.isSkinnedMesh && g.attributes.skinIndex;
    if (skin) o.skeleton.update();
    const SI = skin && g.attributes.skinIndex, SW = skin && g.attributes.skinWeight;
    for (let i = 0; i < n; i++) {
      SKN.v.fromBufferAttribute(P, i);
      if (N) SKN.n.fromBufferAttribute(N, i); else SKN.n.set(0, 1, 0);
      if (skin) {
        // bindMatrixInverse * Σ w·boneMatrix * bindMatrix, exactly as the skinning shader does it
        SKN.i.fromBufferAttribute(SI, i); SKN.w.fromBufferAttribute(SW, i);
        const e = SKN.acc.elements; e.fill(0);
        const bm = o.skeleton.boneMatrices;
        for (let j = 0; j < 4; j++) {
          const w = SKN.w.getComponent(j); if (!w) continue;
          const bi = SKN.i.getComponent(j) * 16;
          for (let k = 0; k < 16; k++) e[k] += bm[bi + k] * w;
        }
        SKN.m.multiplyMatrices(SKN.acc, o.bindMatrix).premultiply(o.bindMatrixInverse).premultiply(o.matrixWorld);
      } else SKN.m.copy(o.matrixWorld);
      SKN.v.applyMatrix4(SKN.m);
      SKN.nm.getNormalMatrix(SKN.m); SKN.n.applyMatrix3(SKN.nm).normalize();
      pos[i * 3] = SKN.v.x; pos[i * 3 + 1] = SKN.v.y; pos[i * 3 + 2] = SKN.v.z;
      nor[i * 3] = SKN.n.x; nor[i * 3 + 1] = SKN.n.y; nor[i * 3 + 2] = SKN.n.z;
      if (UV) { uv[i * 2] = UV.getX(i); uv[i * 2 + 1] = UV.getY(i); }
    }
    const idx = g.index ? Array.from(g.index.array) : null;
    const groups = Array.isArray(o.material) ? (g.groups.length ? g.groups : [{ start: 0, count: idx ? idx.length : n, materialIndex: 0 }]) : [{ start: 0, count: idx ? idx.length : n, materialIndex: -1 }];
    for (const G of groups) {
      const m = G.materialIndex < 0 ? o.material : o.material[G.materialIndex];
      if (!m || !m.visible || m.opacity === 0) continue;
      let B = out.get(m);
      if (!B) out.set(m, B = { pos: [], nor: [], uv: [], idx: [], shadow: o.castShadow });
      const base = B.pos.length / 3;
      // copy only the vertices this group uses
      const map = new Map();
      for (let k = G.start; k < G.start + G.count && k < (idx ? idx.length : n); k++) {
        const vi = idx ? idx[k] : k;
        let ni = map.get(vi);
        if (ni === undefined) {
          ni = base + map.size; map.set(vi, ni);
          B.pos.push(pos[vi * 3], pos[vi * 3 + 1], pos[vi * 3 + 2]);
          B.nor.push(nor[vi * 3], nor[vi * 3 + 1], nor[vi * 3 + 2]);
          B.uv.push(uv[vi * 2], uv[vi * 2 + 1]);
        }
        B.idx.push(ni);
      }
    }
  }
  const shown = o => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
  function bakeStatue(d) {
    scene.updateMatrixWorld(true);
    const roots = [d.skin.root, ...Object.values(d.P).map(P => P.g)], out = new Map();
    for (const r of roots) r.traverse(o => { if (o.isMesh && !o.isInstancedMesh && shown(o)) bakeMesh(o, out); });
    const g = new THREE.Group();
    for (const [m0, B] of out) {
      if (!B.idx.length) continue;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(B.pos, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(B.nor, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(B.uv, 2));
      geo.setIndex(B.idx);
      geo.computeBoundingSphere();
      let m = m0;
      if (m0.skinning) { m = m0.clone(); m.skinning = false; m.userData.statueOwn = true; }
      const mesh = new THREE.Mesh(geo, m);
      mesh.castShadow = B.shadow; mesh.receiveShadow = true;
      mesh.matrixAutoUpdate = false;
      mesh.raycast = () => { };
      g.add(mesh);
    }
    g.matrixAutoUpdate = false;
    scene.add(g);
    const { x, z, h } = d.statueAt;
    // a still box for ragdolls to bump into, and an invisible one that stops bullets without marking anything
    const body = new CANNON.Body({ mass: 0 });
    body.addShape(new CANNON.Box(new CV(.22, .88, .16)));
    body.position.set(x, groundY(x, z, 1) + .88, z);
    body.quaternion.setFromAxisAngle(new CV(0, 1, 0), h);
    body.material = GROUNDM; body.collisionFilterMask = -1;
    world.addBody(body);
    const proxy = new THREE.Mesh(new THREE.BoxGeometry(.44, 1.76, .32), new THREE.MeshBasicMaterial({ visible: false }));
    proxy.position.set(x, body.position.y, z); proxy.rotation.y = h; proxy.updateMatrixWorld(true);
    proxy.matrixAutoUpdate = false; proxy.userData.statue = true;
    ENV.push(proxy);
    statues.push({ g, body, proxy });
    g.add(proxy);
  }
  function bakeCrowd() {
    for (const d of [...CROWD]) {
      if (!DOLLS.includes(d) || !d.skin) continue;
      try { bakeStatue(d); } catch (e) { bugLog('statue', e); continue; }
      removeDoll(d);
    }
    CROWD.clear();
  }
  // bullets that hit a spectator just stop: no puff, no bullet hole
  const C_envHit = envHit;
  envHit = function (h, dir) { if (h && h.object && h.object.userData.statue) return; return C_envHit(h, dir); };
  const isCrowd = d => d && d.crowd;
  // nothing hurts, moves or knocks over a spectator
  const C_hitDoll = hitDoll;
  hitDoll = function (d, obj, pt, nrm, dir, W, dist, budget) { return isCrowd(d) ? { left: 0, p: pt } : C_hitDoll(d, obj, pt, nrm, dir, W, dist, budget); };
  const C_bluntHit = bluntHit;
  bluntHit = function (d, k, P, N, V, o) { return isCrowd(d) ? null : C_bluntHit(d, k, P, N, V, o); };
  const C_toRag = toRag;
  toRag = function (d, a, b, c) { if (isCrowd(d)) return; return C_toRag(d, a, b, c); };
  // blades, shrapnel, explosions and grabs can't touch them either
  const C_dism = dismember; dismember = function (d, n) { if (isCrowd(d)) return; return C_dism(d, n); };
  const C_stab = kStab; kStab = function (d, ...a) { if (isCrowd(d)) return; return C_stab(d, ...a); };
  const C_frag = fragHit; fragHit = function (d, obj, pt, ...a) { if (isCrowd(d)) return { left: 0, p: pt }; return C_frag(d, obj, pt, ...a); };
  const C_burst = headBurst; headBurst = function (d, ...a) { if (isCrowd(d)) return; return C_burst(d, ...a); };
  const C_vframe = frame;
  frame = function (rdt, dt) {
    C_vframe(rdt, dt);
    if (bakeIn > 0 && --bakeIn === 0) { bakeIn = -1; bakeCrowd(); }
    if (!CROWD.size) return;
    try { if (typeof grab !== 'undefined' && grab && isCrowd(grab.d)) grabEnd(); } catch (e) { }
    for (const d of CROWD) try { if (isHeld(d)) vrRelease(d); } catch (e) { }
  };
  const C_stag = startStagger;
  startStagger = function (d, a, b, c) { if (isCrowd(d)) return; return C_stag(d, a, b, c); };
  const C_think = think;
  think = function (d, dt) {
    if (!isCrowd(d)) return C_think(d, dt);
    // keep watching the fight: turn toward the two fighters
    const F = __BKF.F, p = F.push && DOLLS.includes(F.push) ? F.push : null;
    const tx = p ? (p.x + PL.x) / 2 : PL.x, tz = p ? (p.z + PL.z) / 2 : PL.z;
    face(d, { x: tx, y: 1, z: tz }, dt, 2);
    d.st = 'idle'; d.spd = d.vx = d.vz = 0; d.fear = 0; d.conc = 100; d.pain = 0; d.blood = Math.max(d.blood, 4.5);
    d.lookP = new V3(tx, 1.4, tz);
  };
  const C_animate = animate;
  animate = function (d, dt) {
    C_animate(d, dt);
    if (!isCrowd(d)) return;
    const c = d.cheer, t = performance.now() * .001 * c.rate + c.ph, F = __BKF.F;
    const hype = F.phase === 'count' || F.phase === 'pcount' || F.phase === 'over' ? 1 : .45 + .35 * Math.max(0, Math.sin(t * .7));
    for (const [n, s] of [['R', 1], ['L', -1]]) {
      const up = c.style === 0 ? Math.max(0, Math.sin(t * 3 + (s > 0 ? 0 : 1.6))) * hype : c.style === 1 ? hype * .9 : (s > 0 ? Math.max(0, Math.sin(t * 4)) * hype : .1);
      jq(d, 'ua' + n, -(.15 + up * 2.6), 0, s * (.12 + up * .25));
      jq(d, 'la' + n, -(.4 + up * .9), 0, 0);
    }
    d.boost = { uaR: 4, laR: 4, uaL: 4, laL: 4 };
  };
  // spectators ride their pose exactly (kinematic bodies), so they look alive yet never budge
  const C_postRag = postRag;
  postRag = function (d, dt) {
    if (!isCrowd(d)) return C_postRag(d, dt);
    for (const def of PD) { const P = d.P[def.n], T = P.pose; if (!T) continue; P.b.position.set(T.p.x, T.p.y, T.p.z); P.b.quaternion.set(T.q.x, T.q.y, T.q.z, T.q.w); P.b.velocity.set(0, 0, 0); }
  };
  const C_remove = removeDoll;
  removeDoll = function (d) { CROWD.delete(d); return C_remove(d); };

  /* ---------- ARENA: the BK castle courtyard ---------- */
  function arena(KIT) {
    const { mat, box, block, solid, add, place, flush, sky, meshes } = KIT;
    const R = rng(77), HW = 17.5, WH = 9;
    T.length = banners.length = shields.length = flames.length = 0;
    sky(0x2f6fb8, 0x8fc0e8, 0xd7e6f0);
    // floor: sand tiles, cracks, pebbles, tufts of grass
    const floorM = new THREE.MeshStandardMaterial({ map: sandTileTex(9), roughness: 1, color: 0xffffff });
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(HW * 2, HW * 2), floorM); fl.rotation.x = -Math.PI / 2; fl.position.y = .002; fl.receiveShadow = true;
    scene.add(fl); meshes.push(fl); ENV.push(fl);
    const pebble = mat(0x5d6368);
    for (let i = 0; i < 140; i++) box(pebble, .08 + R() * .1, .05, .06 + R() * .09, (R() - .5) * HW * 1.9, .025, (R() - .5) * HW * 1.9, { ry: R() * 3 });
    // walls with crenellations, the walkway beam, pillars with iron bands
    const wallM = new THREE.MeshStandardMaterial({ map: stoneTex(10, 2.6), roughness: .95 }), pillarM = new THREE.MeshStandardMaterial({ map: roughStoneTex(1, 4), roughness: 1 });
    wallM.userData.key = 'arenaWall'; pillarM.userData.key = 'arenaPillar';
    const dark = mat(0x2b2f35), band = mat(0x202326, { metalness: .5, roughness: .5 }), beamM = mat(0x3a2a1c), gold = mat(0xc9a03a, { metalness: .7, roughness: .3 });
    for (const [x, z, w, d] of [[0, -HW - .5, HW * 2 + 2, 1], [0, HW + .5, HW * 2 + 2, 1], [-HW - .5, 0, 1, HW * 2], [HW + .5, 0, 1, HW * 2]]) {
      block(wallM, x, WH / 2, z, w, WH, d);
      box(dark, w + .2, .5, d + .3, x, WH + .25, z, { solid: true });
      const along = w > d, n = Math.floor((along ? w : d) / 2.2);
      for (let i = 0; i < n; i++) { const t = -((along ? w : d) / 2) + 1.1 + i * 2.2; box(wallM, along ? 1.1 : w + .1, 1.2, along ? d + .1 : 1.1, along ? x + t : x, WH + 1.1, along ? z : z + t, { solid: true }); }
    }
    for (const [ax, az, nx, nz, len] of [[0, -HW, 0, 1, HW * 2], [0, HW, 0, -1, HW * 2], [-HW, 0, 1, 0, HW * 2], [HW, 0, -1, 0, HW * 2]]) {
      const along = nz !== 0;
      box(beamM, along ? len : .35, .4, along ? .35 : len, ax + nx * .15, WH - .6, az + nz * .15, { solid: true });
      for (let k = -len / 2 + 2; k < len / 2; k += 3) box(gold, .08, .08, .05, along ? k : ax + nx * .34, WH - .6, along ? az + nz * .34 : k);
      // pillars every 6 m
      for (let k = -len / 2 + 3; k < len / 2 - 1; k += 6) {
        const px = along ? k : ax + nx * .45, pz = along ? az + nz * .45 : k;
        box(pillarM, along ? 1 : .9, WH, along ? .9 : 1, px, WH / 2, pz, { solid: true });
        solid(px - .5, px + .5, pz - .5, pz + .5, 0, WH);
        for (const y of [3.3, 6.3]) box(band, along ? 1.08 : .98, .18, along ? .98 : 1.08, px, y, pz);
        // a torch on every pillar
        const tx = px + nx * .55, tz = pz + nz * .55;
        box(dark, .06, .35, .06, tx, 2.75, tz, { rx: nz * .5, rz: -nx * .5 });
        add(new THREE.CylinderGeometry(.05, .035, .38, 6), beamM, place(tx + nx * .1, 3.05, tz + nz * .1, nz * .35, 0, -nx * .35), false);
        T.push([tx + nx * .16, 3.25, tz + nz * .16]);
      }
      // banners between the pillars, and shields with crossed swords on every other gap
      for (let k = -len / 2 + 6, i = 0; k < len / 2 - 1; k += 6, i++) {
        const bx = along ? k : ax + nx * .08, bz = along ? az + nz * .08 : k;
        banners.push([bx, bz, along ? (nz > 0 ? 0 : Math.PI) : (nx > 0 ? Math.PI / 2 : -Math.PI / 2)]);
        if (i % 2 === 0) shields.push([along ? k + 3 : ax + nx * .1, along ? az + nz * .1 : k + 3, along ? (nz > 0 ? 0 : Math.PI) : (nx > 0 ? Math.PI / 2 : -Math.PI / 2)]);
      }
    }
    // the gate on the north wall: stone frame, arch, studded double door, timber canopy
    const doorM = new THREE.MeshStandardMaterial({ map: woodTex(1, 2, '#3b2617'), roughness: .9 }); doorM.userData.key = 'arenaDoor';
    const gz = -HW + .05;
    box(doorM, 3.2, 3.6, .2, 0, 1.8, gz + .1);
    box(band, 3.2, .14, .22, 0, 1.1, gz + .12); box(band, 3.2, .14, .22, 0, 2.6, gz + .12); box(band, .1, 3.6, .22, 0, 1.8, gz + .12);
    for (const s of [-1, 1]) block(wallM, s * 2.15, 2.2, gz + .35, .9, 4.4, .7);
    add(new THREE.CylinderGeometry(2.15, 2.15, .7, 20, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(Math.PI / 2), wallM, place(0, 3.6, gz + .35), true);
    box(wallM, 5.2, .6, .7, 0, 4.7, gz + .35, { solid: true });
    box(beamM, 5.8, .14, 1.8, 0, 5.25, gz + .95, { solid: true, rx: .28 });
    box(mat(0x2c2622), 5.9, .06, 1.9, 0, 5.36, gz + .95, { rx: .28 });
    for (const s of [-1, 1]) box(beamM, .14, .9, .14, s * 2.6, 4.75, gz + .9, { rx: -.6 });
    // two KO leaderboards on the south wall with torches either side
    const wins = (() => { try { return +localStorage.getItem('blk.arena.wins') || 0; } catch (e) { return 0; } })();
    const name = window.__LOADOUT ? __LOADOUT.P.name : 'Player';
    const boards = [['KO LEADERBOARD', [[name, wins * 3 + 1], ['Iron Skull', 41], ['Viper', 37], ['Big Push', 30], ['Knuckles', 24], ['Rookie', 12], ['Dummy', 3]]],
      ['ARENA WINS', [[name, wins], ['Iron Skull', 19], ['Viper', 15], ['Big Push', 11], ['Knuckles', 9], ['Rookie', 4], ['Dummy', 0]]]];
    boards.forEach(([title, rows], i) => {
      const bx = i ? 2.6 : -2.6, bz = HW - .08;
      const m = new THREE.MeshBasicMaterial({ map: boardTex(title, rows) });
      const p = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.75), m); p.position.set(bx, 4.2, bz - .07); p.rotation.y = Math.PI;
      scene.add(p); meshes.push(p);
      box(beamM, 2.5, 3.05, .1, bx, 4.2, bz);
      box(beamM, 2.7, .25, .3, bx, 5.75, bz - .1);
      for (const s of [-1, 1]) { box(dark, .06, .35, .06, bx + s * 1.5, 4.5, bz - .15); T.push([bx + s * 1.5, 4.95, bz - .2]); add(new THREE.CylinderGeometry(.05, .035, .38, 6), beamM, place(bx + s * 1.5, 4.75, bz - .2), false); }
    });
    // the ring fence: rails, pointed posts, braces
    const fenceM = new THREE.MeshStandardMaterial({ map: woodTex(4, 1, '#5b3c24'), roughness: .9 }); fenceM.userData.key = 'arenaFence';
    const capM = mat(0xb08a52), RF = 11.5;
    for (const [x, z, w, d] of [[0, -RF, RF * 2, .16], [0, RF, RF * 2, .16], [-RF, 0, .16, RF * 2], [RF, 0, .16, RF * 2]]) {
      const along = w > d;
      box(fenceM, along ? w : .14, .16, along ? .14 : d, x, 1.0, z, { solid: true });
      box(fenceM, along ? w : .1, .12, along ? .1 : d, x, .5, z, { solid: true });
      solid(x - w / 2, x + w / 2, z - d / 2, z + d / 2, 0, 1.12);
      const L = along ? w : d;
      for (let k = -L / 2; k <= L / 2 + .01; k += 2.3) {
        const px = along ? x + k : x, pz = along ? z : z + k;
        box(fenceM, .2, 1.25, .2, px, .62, pz, { solid: true });
        add(new THREE.ConeGeometry(.17, .28, 4).rotateY(Math.PI / 4), capM, place(px, 1.39, pz), true);
        if (k < L / 2 - 1) box(fenceM, .08, .08, 1.5, along ? px + 1.15 : px, .55, along ? pz : pz + 1.15, { rx: along ? 0 : .8, rz: along ? .8 : 0, ry: along ? Math.PI / 2 : 0 });
      }
    }
    flush();
    // banners (a real shape with a point), shields with crossed swords
    const bT = bannerTex(), bM = new THREE.MeshStandardMaterial({ map: bT, roughness: .85, side: THREE.DoubleSide });
    const shape = new THREE.Shape(); shape.moveTo(-.65, 0); shape.lineTo(.65, 0); shape.lineTo(.65, -2.4); shape.lineTo(0, -3.0); shape.lineTo(-.65, -2.4); shape.lineTo(-.65, 0);
    const bG = new THREE.ShapeGeometry(shape);
    { const p = bG.attributes.position, uv = bG.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + .65) / 1.3, 1 + p.getY(i) / 3); }
    for (const [x, z, ry] of banners) {
      const m = new THREE.Mesh(bG, bM); m.position.set(x, 8.25, z); m.rotation.y = ry; m.castShadow = true;
      scene.add(m); meshes.push(m);
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, 1.5, 6), gold.clone()); rod.rotation.z = Math.PI / 2; rod.rotation.y = ry; rod.position.set(x, 8.27, z);
      scene.add(rod); meshes.push(rod);
    }
    const shT = canvasTex(256, 256, (g, w, h) => {
      g.fillStyle = '#9a1c16'; g.beginPath(); g.arc(w / 2, h / 2, 124, 0, TAU); g.fill();
      g.fillStyle = '#d9b13a'; g.fillRect(w / 2 - 22, 4, 44, h - 8); g.fillRect(4, h / 2 - 22, w - 8, 44);
      g.strokeStyle = '#5a3a22'; g.lineWidth = 12; g.beginPath(); g.arc(w / 2, h / 2, 120, 0, TAU); g.stroke();
      g.fillStyle = '#2b2f35'; g.beginPath(); g.arc(w / 2, h / 2, 26, 0, TAU); g.fill();
    });
    const shM = new THREE.MeshStandardMaterial({ map: shT, roughness: .7 }), sw = new THREE.MeshStandardMaterial({ color: 0xb9c0c6, metalness: .8, roughness: .3 });
    for (const [x, z, ry] of shields) {
      const g = new THREE.Group(); g.position.set(x, 6.2, z); g.rotation.y = ry;
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(.62, .62, .08, 28), shM); disc.rotation.x = Math.PI / 2; disc.position.z = .14; g.add(disc);
      for (const s of [-1, 1]) { const b = new THREE.Mesh(new THREE.BoxGeometry(.06, 1.9, .03), sw); b.rotation.z = s * .78; b.position.z = .06; g.add(b); const h = new THREE.Mesh(new THREE.BoxGeometry(.32, .06, .05), dark); h.rotation.z = s * .78; h.position.set(s * .55, -.55, .06); g.add(h); }
      g.traverse(o => { if (o.isMesh) o.castShadow = true; });
      scene.add(g); meshes.push(g);
    }
    // grass tufts: one instanced mesh of crossed blades
    const blade = new THREE.PlaneGeometry(.035, .26); blade.translate(0, .13, 0);
    const tufts = new THREE.InstancedMesh(blade, new THREE.MeshStandardMaterial({ color: 0x2f5a2c, side: THREE.DoubleSide, roughness: 1 }), 900);
    const M4 = new THREE.Matrix4(), Qq = new Q4(), S = new V3();
    for (let i = 0; i < 900; i++) {
      const c = i % 30 === 0 || !tufts.userData.c ? (tufts.userData.c = [(R() - .5) * HW * 1.9, (R() - .5) * HW * 1.9]) : tufts.userData.c;
      Qq.setFromEuler(new THREE.Euler((R() - .5) * .9, R() * 6, (R() - .5) * .9));
      S.set(1, .5 + R(), 1);
      M4.compose(new V3(c[0] + (R() - .5) * 1.4, 0, c[1] + (R() - .5) * 1.4), Qq, S);
      tufts.setMatrixAt(i, M4);
    }
    scene.add(tufts); meshes.push(tufts);
    const fm = torches(T, flames);
    return {
      bounds: [-RF + .3, RF - .3, -RF + .3, RF - .3],
      fog: [0xb9cde0, 45, 120], sun: [0xfff2dc, 1.05, [10, 24, 14]], hemi: [0xe8f0fa, 0x9a8a6a, 1.05], bg: 0x8fc0e8,
      zones: { 1: { x: -6, z: 0, w: 3, d: 10, face: Math.PI / 2 }, 2: { x: 6, z: 0, w: 3, d: 10, face: -Math.PI / 2 } },
      spawns: { 0: { x: 0, z: 6, yaw: 0 }, 1: { x: -6, z: 0, yaw: Math.PI / 2 }, 2: { x: 6, z: 0, yaw: -Math.PI / 2 } },
      venue: { you: [0, 4.5, 0], opp: [0, -1.5, 0], after: null },
      tick: dt => flicker(dt),
      dispose: () => { for (const s of flames) scene.remove(s); flames.length = 0; fm.dispose(); }
    };
  }
  const T = [], banners = [], shields = [], flames = [];
  function flicker() {
    const t = performance.now() * .001;
    for (const s of flames) { const k = 1 + .14 * Math.sin(t * 13 + s.userData.ph) + .08 * Math.sin(t * 29 + s.userData.ph * 2); s.scale.set(.26 * k, .48 * k, 1); }
  }

  /* ---------- SCHOOL BATHROOM ---------- */
  function bathroom(KIT) {
    const { mat, box, block, solid, add, place, flush, meshes } = KIT;
    const W = 7, D = 5, H = 3; // half sizes: 14 x 10 m, 3 m ceiling
    const wallT = new THREE.MeshStandardMaterial({ map: tileTex(32, '#c9ccce', 0xf2f2ef, [W * 2 / 1.6, H / 1.6]), roughness: .35 }); wallT.userData.key = 'bWall';
    const bandT = new THREE.MeshStandardMaterial({ map: tileTex(16, '#b9bcbf', 0xeef0f0, [W * 2 / .8, .25 / .8], true), roughness: .3 }); bandT.userData.key = 'bBand';
    const floorT = new THREE.MeshStandardMaterial({ map: tileTex(16, '#9fa4a7', 0xe6e7e4, [W * 2 / .8, D * 2 / .8]), roughness: .55 }); floorT.userData.key = 'bFloor';
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(W * 2, D * 2), floorT); fl.rotation.x = -Math.PI / 2; fl.position.y = .002; fl.receiveShadow = true;
    scene.add(fl); meshes.push(fl); ENV.push(fl);
    const ceil = mat(0xf4f4f2, { emissive: 0xffffff, emissiveIntensity: .32 });
    box(ceil, W * 2, .1, D * 2, 0, H + .05, 0);
    // walls (tile), with the mosaic stripe at shoulder height
    for (const [x, z, w, d] of [[0, -D - .1, W * 2 + .4, .2], [0, D + .1, W * 2 + .4, .2], [-W - .1, 0, .2, D * 2], [W + .1, 0, .2, D * 2]]) {
      block(wallT, x, H / 2, z, w, H, d);
      const along = w > d;
      box(bandT, along ? w - .4 : .02, .26, along ? .02 : d, x + (along ? 0 : (x < 0 ? .11 : -.11)), 1.72, z + (along ? (z < 0 ? .11 : -.11) : 0));
    }
    // fluorescent lights: housings with glowing tubes
    const housing = mat(0xdadcdc, { metalness: .4, roughness: .4 }), glow = mat(0xffffff, { emissive: 0xf2f6ff, emissiveIntensity: 1.2 });
    for (const x of [-4.5, 0, 4.5]) for (const z of [-2.5, 2.5]) { box(housing, 1.3, .08, .32, x, H - .04, z); box(glow, 1.2, .03, .2, x, H - .09, z); }
    box(mat(0xe8e8e6), .12, .04, .12, 1.5, H - .02, 0); box(mat(0xc8c8c4), .6, .02, .6, -2, H - .01, 0);
    // stalls along the north wall: partitions raised off the floor, aluminium posts and head rail, toilets
    const panel = mat(0xd3d6d8, { roughness: .45 }), alu = mat(0xb6bcc1, { metalness: .8, roughness: .25 }), porcelain = mat(0xf6f6f4, { roughness: .2 });
    const sz0 = -D, depth = 1.55, sw = 1.0, n = 5, x0 = -W + .3;
    for (let i = 0; i <= n; i++) {
      const x = x0 + i * sw;
      box(panel, .03, 1.55, depth - .05, x, .33 + .775, sz0 + depth / 2, { solid: true });
      solid(x - .04, x + .04, sz0, sz0 + depth, .3, 1.9);
      box(alu, .05, 2.05, .05, x, 1.025, sz0 + depth, { solid: true });
      solid(x - .05, x + .05, sz0 + depth - .05, sz0 + depth + .05, 0, 2.05);
    }
    box(alu, n * sw + .1, .05, .06, x0 + n * sw / 2, 2.05, sz0 + depth);
    for (let i = 0; i < n; i++) {
      const cx = x0 + i * sw + sw / 2;
      // doors: most closed, one swung open
      const open = i === 2;
      if (open) box(panel, .03, 1.55, .9, cx - sw / 2 + .45 * Math.sin(.9) + .03, 1.105, sz0 + depth + .45 * Math.cos(.9) - .02, { solid: true, ry: .9 });
      else { box(panel, sw - .1, 1.55, .03, cx, 1.105, sz0 + depth, { solid: true }); solid(cx - sw / 2, cx + sw / 2, sz0 + depth - .03, sz0 + depth + .03, .3, 1.9); box(alu, .02, .08, .04, cx + .35, 1.1, sz0 + depth + .02); }
      // toilet
      add(new THREE.CylinderGeometry(.19, .15, .4, 14), porcelain, place(cx, .2, sz0 + .45), true);
      add(new THREE.TorusGeometry(.17, .035, 6, 16).rotateX(Math.PI / 2), porcelain, place(cx, .42, sz0 + .47), true);
      box(porcelain, .38, .34, .16, cx, .6, sz0 + .13, { solid: true });
      box(alu, .12, .12, .08, cx + .38, .75, sz0 + .55);
      solid(cx - .2, cx + .2, sz0 + .05, sz0 + .66, 0, .45);
    }
    // sinks on the south wall with mirrors, chrome taps and pipes; towel and soap dispensers
    const mc = document.createElement('canvas'); mc.width = 64; mc.height = 128; { const g = mc.getContext('2d'), gr = g.createLinearGradient(0, 0, 64, 128); gr.addColorStop(0, '#e9eef2'); gr.addColorStop(.45, '#b9c4cc'); gr.addColorStop(.55, '#cfd8de'); gr.addColorStop(1, '#9aa6ae'); g.fillStyle = gr; g.fillRect(0, 0, 64, 128); g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 5; g.beginPath(); g.moveTo(8, 40); g.lineTo(40, 8); g.moveTo(14, 64); g.lineTo(56, 22); g.stroke(); }
    const mt = new THREE.CanvasTexture(mc); T.push(mt);
    const mirror = new THREE.MeshStandardMaterial({ map: mt, metalness: .1, roughness: .1, emissive: 0x2a3036, emissiveMap: mt, emissiveIntensity: .25 }); mirror.userData.key = 'bMirror';
    for (const x of [-3, -1, 1, 3]) {
      const z = D - .02;
      add(new THREE.SphereGeometry(.3, 16, 8, 0, TAU, Math.PI / 2, Math.PI / 2).scale(1.1, .55, .9), porcelain, place(x, .86, z - .28), true);
      box(porcelain, .62, .06, .5, x, .87, z - .26, { solid: true });
      solid(x - .33, x + .33, z - .52, z, .55, .9);
      add(new THREE.CylinderGeometry(.018, .018, .18, 8), alu, place(x, .99, z - .1), false);
      box(alu, .03, .03, .12, x, 1.07, z - .15);
      add(new THREE.CylinderGeometry(.02, .02, .4, 8), alu, place(x, .55, z - .12), false);
      box(alu, .08, .02, .8, x, 1.65, z - .02);
      box(mirror, .7, .9, .02, x, 1.72, z - .02);
      box(alu, .74, .94, .015, x, 1.72, z - .005);
    }
    box(alu, .32, .4, .14, 4.6, 1.5, D - .08, { solid: true }); box(mat(0x1b1b1d), .12, .18, .08, 2, 1.45, D - .05);
    box(mat(0x6d7378, { metalness: .5, roughness: .4 }), .45, .7, .45, 5.6, .35, D - .35, { solid: true }); solid(5.37, 5.83, D - .58, D - .12, 0, .7);
    // urinals on the east wall, the entrance door on the west wall
    for (const z of [-1.2, 0, 1.2]) { add(new THREE.CylinderGeometry(.2, .16, .6, 14, 1, false, Math.PI, Math.PI).rotateY(Math.PI / 2), porcelain, place(W - .02, .95, z), true); solid(W - .25, W, z - .22, z + .22, .6, 1.3); box(alu, .04, .16, .04, W - .06, 1.38, z); }
    for (const z of [-.6, .6]) box(panel, .02, 1.3, .55, W - .4, 1.05, z * 1, { solid: true });
    box(mat(0x8d9399, { metalness: .4, roughness: .5 }), .06, 2.2, 1.05, -W + .02, 1.1, 2.2);
    box(alu, .08, .04, .3, -W + .08, 1.05, 2.55);
    flush();
    const look = [0, .5];
    const spots = [[-5.2, 2.2], [-4.4, 3.4], [-3.2, 3.9], [-1.6, 4.1], [0, 4.2], [1.6, 4.1], [3.2, 3.9], [4.5, 3.2], [5.3, 1.8], [5.4, .2], [4.6, -1.8], [2.8, -2.6], [-2.4, -2.6], [-4.2, -2.1]];
    return {
      bounds: [-W + .3, W - .3, -D + .3, D - .3],
      fog: [0xe6e8ea, 30, 80], sun: [0xffffff, .35, [4, 20, 3]], hemi: [0xf4f6f8, 0xb9bcbf, 1.05], bg: 0xe6e8ea,
      zones: { 1: { x: -4, z: 0, w: 2, d: 3, face: Math.PI / 2 }, 2: { x: 4, z: 0, w: 2, d: 3, face: -Math.PI / 2 } },
      spawns: { 0: { x: -5.6, z: 1.6, yaw: Math.PI / 2 }, 1: { x: -4, z: 0, yaw: Math.PI / 2 }, 2: { x: 4, z: 0, yaw: -Math.PI / 2 } },
      venue: { you: [-1.6, .5, -Math.PI / 2], opp: [1.4, .5, -Math.PI / 2], after: () => spawnCrowd(spots, look) },
      dispose: clearCrowd
    };
  }

  /* ---------- SCHOOL YARD ---------- */
  function schoolyard(KIT) {
    const { mat, box, block, solid, add, place, flush, sky, groundPlane, tex, meshes } = KIT;
    const R = rng(9);
    sky(0x3a78c4, 0xa8cdea, 0xe4ecf0);
    const grass = tex(512, (g, s, r) => { g.fillStyle = '#4d7a35'; g.fillRect(0, 0, s, s); for (let i = 0; i < 5000; i++) { g.fillStyle = ['rgba(90,140,60,.35)', 'rgba(40,70,25,.35)'][i % 2]; g.fillRect(r() * s, r() * s, 1 + r() * 2, 2 + r() * 4); } }, 40);
    groundPlane(220, grass, 0xffffff);
    // the asphalt court and its painted lines
    const asphalt = new THREE.MeshStandardMaterial({ map: canvasTex(512, 512, (g, w, h) => { const r = rng(3); g.fillStyle = '#4a4c50'; g.fillRect(0, 0, w, h); for (let i = 0; i < 6000; i++) { g.fillStyle = ['rgba(255,255,255,.06)', 'rgba(0,0,0,.14)'][i % 2]; g.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2); } }, 6, 5), roughness: .95 });
    asphalt.userData.key = 'yardAsphalt';
    const court = new THREE.Mesh(new THREE.PlaneGeometry(32, 26), asphalt); court.rotation.x = -Math.PI / 2; court.position.set(0, .006, 2); court.receiveShadow = true;
    scene.add(court); meshes.push(court); ENV.push(court);
    const white = mat(0xeeeeea), yellow = mat(0xe4c037), blue = mat(0x2f6ab8);
    const line = (x, z, w, d, m) => box(m || white, w, .006, d, x, .011, z);
    line(0, -6, 22, .08); line(0, 10, 22, .08); line(-11, 2, .08, 16); line(11, 2, .08, 16); line(0, 2, 22, .08);
    for (const zc of [-6, 10]) { const s = zc < 0 ? 1 : -1; line(0, zc + s * 2.9, 3.6, .08); line(-1.8, zc + s * 1.45, .08, 2.9); line(1.8, zc + s * 1.45, .08, 2.9); add(new THREE.RingGeometry(1.75, 1.83, 32, 1, s > 0 ? 0 : Math.PI, Math.PI).rotateX(-Math.PI / 2), white, place(0, .011, zc + s * 2.9), false); add(new THREE.RingGeometry(6.6, 6.68, 48, 1, s > 0 ? 0 : Math.PI, Math.PI).rotateX(-Math.PI / 2), white, place(0, .011, zc), false); }
    add(new THREE.RingGeometry(1.75, 1.83, 32).rotateX(-Math.PI / 2), white, place(0, .011, 2), false);
    // four-square and hopscotch by the building
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { line(-14 + i * 1.6, -9 + j * 1.6, 1.6, .06, yellow); line(-14.8 + i * 1.6 + .8, -9 + j * 1.6, .06, 1.6, yellow); }
    for (let i = 0; i < 6; i++) { line(13, -10 + i * .6, .6, .05, blue); line(12.7, -10 + i * .6 + .3, .05, .6, blue); line(13.3, -10 + i * .6 + .3, .05, .6, blue); }
    // two hoops
    const pole = mat(0x2b2d31, { metalness: .5, roughness: .5 }), board = mat(0xf2f2f2), rim = mat(0xe05a1e, { metalness: .4 });
    for (const zc of [-6, 10]) {
      const s = zc < 0 ? -1 : 1;
      add(new THREE.CylinderGeometry(.08, .1, 3.4, 10), pole, place(0, 1.7, zc + s * 1.3), true); solid(-.12, .12, zc + s * 1.3 - .12, zc + s * 1.3 + .12, 0, 3.4);
      box(pole, .08, .08, 1.1, 0, 3.3, zc + s * .8);
      box(board, 1.8, 1.05, .05, 0, 3.4, zc + s * .25, { solid: true }); box(mat(0xd8452a), .6, .45, .055, 0, 3.25, zc + s * .25);
      add(new THREE.TorusGeometry(.23, .02, 6, 18).rotateX(Math.PI / 2), rim, place(0, 3.05, zc - s * .05), true);
      add(new THREE.CylinderGeometry(.23, .15, .4, 10, 1, true), mat(0xf4f4f4, { wireframe: true }), place(0, 2.85, zc - s * .05), false);
    }
    // the school: brick, three floors of windows, steps and doors, sign
    const brick = new THREE.MeshStandardMaterial({ map: canvasTex(256, 256, (g, w, h) => { const r = rng(5); g.fillStyle = '#c7c0b4'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 16) for (let x = (y / 16) % 2 ? -16 : 0; x < w; x += 32) { const c = new THREE.Color(0x9c4b36).multiplyScalar(.85 + r() * .25); g.fillStyle = '#' + c.getHexString(); g.fillRect(x + 1, y + 1, 30, 14); } }, 10, 5), roughness: .9 });
    brick.userData.key = 'yardBrick';
    const sz = -15;
    block(brick, 0, 6.5, sz - 2.5, 44, 13, 5);
    const glass = mat(0x7fa2bd, { metalness: .4, roughness: .1 }), frame = mat(0xe8e6e0), trimM = mat(0x8e8a80);
    for (let fl = 0; fl < 3; fl++) for (let i = -9; i <= 9; i++) {
      if (fl === 0 && Math.abs(i) <= 1) continue;
      const x = i * 2.2, y = 2.2 + fl * 3.8;
      box(frame, 1.5, 2.1, .08, x, y, sz + .02); box(glass, 1.32, 1.92, .06, x, y, sz + .04);
      box(frame, 1.5, .06, .1, x, y, sz + .06); box(trimM, 1.7, .1, .25, x, y - 1.1, sz + .12);
    }
    box(trimM, 44.4, .5, .6, 0, 13.2, sz - 2.3);
    box(mat(0x3c4a63), 6, 3.2, .1, 0, 1.6, sz + .02);
    for (const s of [-1, 1]) { box(mat(0x2b3c5a, { metalness: .3 }), 1.3, 2.5, .08, s * .7, 1.45, sz + .08); box(glass, .6, 1.2, .06, s * .7, 1.9, sz + .12); }
    for (let k = 0; k < 3; k++) { box(mat(0x9a9890), 8 - k * .6, .15, .5, 0, .075 + k * .15, sz + 1.3 - k * .45, { solid: true }); }
    solid(-4, 4, sz, sz + 1.55, 0, .15);
    const sign = new THREE.MeshBasicMaterial({ map: canvasTex(1024, 128, (g, w, h) => { g.fillStyle = '#1e2c48'; g.fillRect(0, 0, w, h); g.fillStyle = '#f2d34a'; g.font = '900 80px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('BLACKTOP HIGH SCHOOL', w / 2, h / 2 + 4); }) });
    const sp = new THREE.Mesh(new THREE.PlaneGeometry(9, 1.1), sign); sp.position.set(0, 4.05, sz + .06); scene.add(sp); meshes.push(sp);
    // chain-link fence around the yard (see-through mesh)
    const chain = new THREE.MeshStandardMaterial({ map: canvasTex(64, 64, (g, w, h) => { g.clearRect(0, 0, w, h); g.strokeStyle = '#b8bcc0'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, 0); g.lineTo(w, h); g.moveTo(w, 0); g.lineTo(0, h); g.stroke(); }, 40, 2), transparent: true, alphaTest: .4, side: THREE.DoubleSide, metalness: .6, roughness: .4 });
    for (const [x, z, w, ry] of [[-20, 3, 36, Math.PI / 2], [20, 3, 36, Math.PI / 2], [0, 21, 40, 0]]) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, 2.4), chain); m.position.set(x, 1.2, z); m.rotation.y = ry; scene.add(m); meshes.push(m);
      const along = ry === 0;
      for (let k = -w / 2; k <= w / 2; k += 3) add(new THREE.CylinderGeometry(.04, .04, 2.5, 6), pole, place(along ? x + k : x, 1.25, along ? z : z + k), true);
      box(pole, along ? w : .05, .05, along ? .05 : w, x, 2.45, z);
      solid(along ? x - w / 2 : x - .05, along ? x + w / 2 : x + .05, along ? z - .05 : z - w / 2, along ? z + .05 : z + w / 2, 0, 2.5);
    }
    // benches, picnic tables, a bike rack, trees, trash cans
    const wood = mat(0x8a6a44), metal = mat(0x45484d, { metalness: .5 });
    for (const [x, z, ry] of [[-17, 4, Math.PI / 2], [-17, 9, Math.PI / 2], [17, 4, -Math.PI / 2], [17, 9, -Math.PI / 2]]) {
      const ax = Math.abs(Math.sin(ry)) > .5;
      box(wood, ax ? .45 : 1.8, .06, ax ? 1.8 : .45, x, .45, z, { solid: true }); box(wood, ax ? .06 : 1.8, .4, ax ? 1.8 : .06, x + (ax ? Math.sign(-x) * -.22 : 0), .72, z);
      for (const s of [-.7, .7]) box(metal, .06, .45, .4, x + (ax ? 0 : s), .22, z + (ax ? s : 0));
      solid(x - (ax ? .25 : .9), x + (ax ? .25 : .9), z - (ax ? .9 : .25), z + (ax ? .9 : .25), 0, .5);
    }
    for (const [x, z] of [[-15, 15], [-9, 16], [12, 15]]) {
      box(wood, 1.8, .06, .8, x, .75, z, { solid: true });
      for (const s of [-1, 1]) { box(wood, 1.8, .05, .3, x, .45, z + s * .65, { solid: true }); box(metal, .06, .75, 1.6, x + s * .7, .37, z, { rx: 0 }); }
      solid(x - .9, x + .9, z - .8, z + .8, 0, .78);
    }
    for (let i = 0; i < 6; i++) add(new THREE.TorusGeometry(.35, .025, 6, 14, Math.PI), metal, place(6 + i * .6, 0, -12.5), true);
    solid(5.6, 9.4, -12.7, -12.3, 0, .4);
    const trunk = mat(0x5a3e28), leaf = mat(0x3f6e34);
    for (const [x, z] of [[-18.5, -11], [18.5, -11], [-18.5, 17], [18.5, 17], [-6, 19], [6, 19]]) {
      add(new THREE.CylinderGeometry(.18, .26, 3, 7), trunk, place(x, 1.5, z), true); solid(x - .25, x + .25, z - .25, z + .25, 0, 3);
      add(new THREE.IcosahedronGeometry(1.8, 0), leaf, place(x, 4, z, R(), R(), R()), true);
      add(new THREE.IcosahedronGeometry(1.3, 0), leaf, place(x + .8, 3.4, z + .4, R(), R(), R()), true);
    }
    for (const [x, z] of [[-4.6, -12.4], [4.6, -12.4]]) { add(new THREE.CylinderGeometry(.3, .26, .9, 12), mat(0x2f6b3a), place(x, .45, z), true); solid(x - .3, x + .3, z - .3, z + .3, 0, .9); }
    flush();
    // the crowd stands in a ring around the fight on the centre circle
    const look = [0, 2], spots = [];
    for (let i = 0; i < 14; i++) { const a = i / 14 * TAU + .2, r = 4.2 + (i % 2) * .7; if (Math.abs(Math.sin(a)) > .93 && Math.cos(a) > 0) continue; spots.push([Math.cos(a) * r, 2 + Math.sin(a) * r]); }
    return {
      bounds: [-19.6, 19.6, -14.6, 20.6],
      fog: [0xcfdbe6, 40, 110], sun: [0xfff2dc, .95, [12, 26, 10]], hemi: [0xdfeaf7, 0x5d6a48, .75], bg: 0xa8cdea,
      zones: { 1: { x: -9, z: 2, w: 3, d: 8, face: Math.PI / 2 }, 2: { x: 9, z: 2, w: 3, d: 8, face: -Math.PI / 2 } },
      spawns: { 0: { x: 0, z: 14, yaw: 0 }, 1: { x: -9, z: 2, yaw: Math.PI / 2 }, 2: { x: 9, z: 2, yaw: -Math.PI / 2 } },
      venue: { you: [0, 4.0, 0], opp: [0, .3, 0], after: () => spawnCrowd(spots, look) },
      dispose: clearCrowd
    };
  }

  WORLD.addMap('Castle Arena', arena);
  WORLD.addMap('School Bathroom', bathroom);
  WORLD.addMap('School Yard', schoolyard);
  return { CROWD, spawnCrowd, clearCrowd, get statues() { return statues; } };
})();
window.__VENUES = VENUES;
