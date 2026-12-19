// The "Push" look: flat tan skin, purple shorts, thick black cartoon outlines and a simple face,
// following the reference drawing. Embedded by scripts/embed-backyard-mode.mjs.
(() => {
  const SKIN = '#b5a08a', LEG = '#b19577', FOOT = '#99806a', SHORTS = '#6b2cd9', INK = '#0b0a0a';
  const WAIST = .975, HEM = .63;

  /* ---------- body texture ---------- */
  function paintAtlas() {
    const g = SKINBASE.getContext('2d');
    const rect = (R, t0, t1, col, u0, u1) => {
      const r = R.rect, y = t => r[1] + clamp((t - R.t0) / (R.t1 - R.t0), 0, 1) * r[3];
      const a = y(t0), b = y(t1), x0 = r[0] + (u0 || 0) * r[2], x1 = r[0] + (u1 === undefined ? 1 : u1) * r[2];
      g.fillStyle = col;
      g.fillRect(x0, Math.min(a, b), x1 - x0, Math.max(1, Math.abs(b - a)));
    };
    const line = (R, t, w) => rect(R, t - w / 2, t + w / 2, INK);
    g.fillStyle = SKIN;
    g.fillRect(0, 0, ATL, ATL);

    // torso: skin above, shorts from the waistline down, collar line at the neck
    rect(REG.torso, WAIST, .795, SHORTS);
    line(REG.torso, WAIST, .017);
    line(REG.torso, 1.466, .009);

    for (const sd of ['L', 'R']) {
      const leg = REG['leg' + sd];
      rect(leg, .95, .03, LEG);
      rect(leg, .95, HEM, SHORTS);
      line(leg, HEM, .018);
      line(leg, .085, .014);
      // u runs around the limb from the front; .25 and .75 are the sides
      for (const u of [.25, .75]) rect(leg, .95, HEM, INK, u - .016, u + .016);
      rect(REG['foot' + sd], -.05, .175, FOOT);
    }
  }

  /* ---------- face ---------- */
  const ink = new THREE.MeshBasicMaterial({ color: 0x0b0a0a });
  const ringGeo = new THREE.TorusGeometry(1, .17, 5, 18);
  const dotGeo = new THREE.SphereGeometry(1, 7, 5);
  FSKIN.color.set(SKIN);
  FLID.color.set(0xa8927c);
  FBROW.color.set(0x0b0a0a);
  if (FBROW.map) { FBROW.map = null; FBROW.needsUpdate = true; }
  for (const m of FIRIS) { m.color.set(0x0b0a0a); m.map = null; m.needsUpdate = true; }
  for (const c of [LIPO, LIPI]) { c[0] = .045; c[1] = .03; c[2] = .028; }

  function styleFace(d) {
    const F = d.face;
    if (!F || F.pushed) return;
    F.pushed = true;
    if (F.lid) F.lid.color.set(0xa8927c);
    if (F.skm) F.skm.color.set(SKIN);
    for (const b of F.brows) b.br.scale.set(b.br.scale.x * 1.12, b.br.scale.y * 2.1, b.br.scale.z * 1.2);
    for (const e of F.eyes) {
      const ring = new THREE.Mesh(ringGeo, ink);
      ring.scale.set(ER * .96, ER * .74, ER * .5);
      ring.position.set(e.g.position.x, e.g.position.y, e.g.position.z + ER * .93);
      ring.raycast = () => {};
      F.root.add(ring);
    }
    const nose = new THREE.Mesh(ringGeo, ink);
    nose.scale.set(.0072, .0142, .004);
    nose.position.set(0, F.nose.position.y - .002, F.nose.position.z + .0088);
    nose.raycast = () => {};
    F.root.add(nose);
  }

  /* ---------- black outline: one merged back-facing shell per Push (a single extra draw call) ---------- */
  const lineMat = new THREE.MeshBasicMaterial({ color: 0x0b0a0a, side: THREE.BackSide, skinning: true });
  lineMat.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n transformed += normalize(normal) * 0.0065;');
  };

  const parts = d => Object.values(d.skin.meshes);
  const looseKey = d => PD.map(def => d.P[def.n] && d.P[def.n].loose ? 1 : 0).join('');
  const signature = d => parts(d).map(m => m.geometry.uuid + (m.visible ? 1 : 0) + (m.geometry.index ? m.geometry.index.count : 0)).join() + (d.sl ? 's' : '') + looseKey(d);

  function outline(d) {
    const S = d.skin;
    if (!S) return;
    if (S.line) { S.root.remove(S.line); S.line.geometry.dispose(); S.line = null; }
    S.lineSig = signature(d);
    // a sliced body has its own cut meshes; the shell would not follow them
    if (d.sl) return;
    const list = parts(d).filter(m => m.visible && m.geometry.index && !m.userData.noLine);
    if (!list.length) return;
    const LB = PD.map(def => !!(d.P[def.n] && d.P[def.n].loose)), anyLoose = LB.some(x => x);
    let nv = 0, ni = 0;
    for (const m of list) { nv += m.geometry.attributes.position.count; ni += m.geometry.index.count; }
    const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), si = new Uint16Array(nv * 4), sw = new Float32Array(nv * 4), idx = new Uint32Array(ni);
    let v = 0, i = 0;
    for (const m of list) {
      const g = m.geometry, a = g.attributes;
      pos.set(a.position.array, v * 3); nor.set(a.normal.array, v * 3);
      si.set(a.skinIndex.array, v * 4); sw.set(a.skinWeight.array, v * 4);
      const ix = g.index.array;
      if (!anyLoose) for (let k = 0; k < g.index.count; k++) idx[i++] = ix[k] + v;
      else {
        // a limb or the head has come off: leave out the shell's triangles that would stretch across the cut
        const SI = a.skinIndex.array, SW = a.skinWeight.array, side = vi => {
          let lw = 0, aw = 0;
          for (let c = 0; c < 4; c++) { const w = SW[vi * 4 + c]; if (w < .02) continue; if (LB[SI[vi * 4 + c]]) lw += w; else aw += w; }
          return lw > .02 && aw > .02 ? 2 : lw > aw ? 1 : 0;
        };
        for (let k = 0; k + 2 < g.index.count; k += 3) {
          const s0 = side(ix[k]), s1 = side(ix[k + 1]), s2 = side(ix[k + 2]);
          if (s0 === 2 || s1 === 2 || s2 === 2 || s0 !== s1 || s1 !== s2) continue;
          idx[i++] = ix[k] + v; idx[i++] = ix[k + 1] + v; idx[i++] = ix[k + 2] + v;
        }
      }
      v += a.position.count;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
    g.setIndex(new THREE.BufferAttribute(i < idx.length ? idx.slice(0, i) : idx, 1));
    g.boundingSphere = new THREE.Sphere(new V3(0, 1, 0), 2);
    const line = new THREE.SkinnedMesh(g, lineMat);
    line.frustumCulled = false;
    line.raycast = () => {};
    S.root.add(line);
    line.bind(S.sk, list[0].bindMatrix);
    S.line = line;
  }

  function dress(d) {
    if (!d.skin) return;
    const S = d.skin;
    S.mat.roughness = Math.max(S.mat.roughness, .85);
    S.dirty = true; S.full = true; S.t = 0;
    styleFace(d);
    outline(d);
  }

  paintAtlas();
  DOLLS.forEach(dress);
  window.__PSKIN = { outline, SKIN, INK };

  const PS_makeDoll = makeDoll;
  makeDoll = function (x, z, h) {
    const d = PS_makeDoll(x, z, h);
    if (d) dress(d);
    return d;
  };
  const PS_removeDoll = removeDoll;
  removeDoll = function (d) {
    const line = d.skin && d.skin.line;
    PS_removeDoll(d);
    if (line) line.geometry.dispose();
  };

  // rebuild the shell when a limb comes off, the skull bursts or the body is cut
  let wait = 0;
  const PS_frame = frame;
  frame = function (rdt, dt) {
    PS_frame(rdt, dt);
    wait -= rdt;
    if (wait > 0) return;
    wait = .2;
    try { for (const d of DOLLS) if (d.skin && d.skin.lineSig !== signature(d)) outline(d); }
    catch (e) { bugLog('outline', e); }
  };
})();
