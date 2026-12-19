/* ===== Severed body parts: 9 variants each of arm, leg, head and torso =====
   Push-style body parts (beige skin, purple shorts) with different kinds of damage at the wound:
   clean cut, ragged tear, bone sticking out, tendons and vessels hanging, crushed, burnt, shotgunned,
   degloved (skin peeled back) and stripped to the bone. Heads add a crushed skull, a scalped brain and an
   eye hanging out; torsos add hanging guts and an opened chest. Built procedurally with vertex colours.
   Embedded by scripts/embed-backyard-mode.mjs after gore-parts.js. */
const GLIMBS = (() => {
  const C = {
    skin: [.84, .72, .6], shorts: [.36, .2, .72], fat: [.9, .78, .42], muscle: [.42, .03, .04], blood: [.24, .01, .02],
    bone: [.94, .9, .8], marrow: [.6, .13, .1], char: [.07, .05, .04], bruise: [.32, .14, .3], brain: [.88, .62, .64],
    nail: [.92, .76, .7], cord: [.95, .85, .55], vein: [.3, .32, .62], gut: [.88, .62, .5], eye: [.97, .96, .93], dark: [.08, .05, .05]
  };
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const n3 = (x, y, z, s) => (Math.sin(x * 1.7 + s + Math.sin(y * 2.3 + s * .7)) + Math.sin(y * 2.1 - s + Math.sin(z * 1.9 + s * 1.3)) + Math.sin(z * 2.6 + s * .4 + Math.sin(x * 1.3 - s))) / 3;
  const fold = (x, y, z) => Math.sin(x * 9.1 + Math.sin(y * 6.3) * 2) * Math.sin(y * 8.3 + Math.sin(z * 7.7) * 2) * Math.sin(z * 9.7 + Math.sin(x * 5.9) * 2);
  const v = (x, y, z) => new V3(x, y, z);

  /* ---------- geometry kit ---------- */
  function paint(g, f) {
    const p = g.attributes.position, n = g.attributes.normal, c = new Float32Array(p.count * 3), P = new V3(), N = new V3();
    for (let i = 0; i < p.count; i++) { P.set(p.getX(i), p.getY(i), p.getZ(i)); N.set(n.getX(i), n.getY(i), n.getZ(i)); c.set(f(P, N, i), i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    return g;
  }
  function deform(g, f) { const p = g.attributes.position, o = new V3(); for (let i = 0; i < p.count; i++) { o.set(p.getX(i), p.getY(i), p.getZ(i)); f(o, i); p.setXYZ(i, o.x, o.y, o.z); } g.computeVertexNormals(); return g; }
  function merge(list) {
    const P = [], N = [], Cc = [], I = []; let off = 0;
    for (const g of list) {
      const p = g.attributes.position, n = g.attributes.normal, c = g.attributes.color;
      for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(n.getX(i), n.getY(i), n.getZ(i)); Cc.push(c ? c.getX(i) : 1, c ? c.getY(i) : 1, c ? c.getZ(i) : 1); }
      if (g.index) for (const k of g.index.array) I.push(k + off); else for (let i = 0; i < p.count; i++) I.push(i + off);
      off += p.count;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(Cc, 3)); g.setIndex(I);
    return g;
  }
  const M = (x, y, z, rx, ry, rz, s) => new THREE.Matrix4().compose(v(x, y, z), new Q4().setFromEuler(new THREE.Euler(rx || 0, ry || 0, rz || 0)), s ? (s.isVector3 ? s : v(s, s, s)) : v(1, 1, 1));
  const at = (g, ...a) => g.applyMatrix4(M(...a));
  const sph = (w, h) => new THREE.SphereGeometry(1, w || 16, h || 12);
  // a smooth limb or body: radius profile [[y, r], ...] turned around the y axis
  // resampled along a smooth curve so painted detail (eyes, wounds, holes) has enough vertices
  const lathe = (prof, seg) => {
    const curve = new THREE.SplineCurve(prof.map(([y, r]) => new THREE.Vector2(Math.max(1e-4, r), y)));
    return new THREE.LatheGeometry(curve.getSpacedPoints(Math.max(60, prof.length * 10)), Math.max(48, seg || 48));
  };
  function tube(pts, r, seg, rs) {
    const curve = new THREE.CatmullRomCurve3(pts.map(a => v(...a)));
    const S = seg || 16, R = rs || 7, g = new THREE.TubeGeometry(curve, S, 1, R, false), p = g.attributes.position, tmp = new V3();
    for (let i = 0; i < p.count; i++) { const t = Math.floor(i / (R + 1)) / S, c = curve.getPointAt(t); tmp.set(p.getX(i), p.getY(i), p.getZ(i)).sub(c).normalize().multiplyScalar(typeof r === 'function' ? r(t) : r).add(c); p.setXYZ(i, tmp.x, tmp.y, tmp.z); }
    g.computeVertexNormals();
    return g;
  }

  // pellet holes: dark centres with a bruised rim, at random spots on the painted surface
  function holes(g, n, pred, seed, r) {
    const p = g.attributes.position, c = g.attributes.color, cand = [];
    for (let i = 0; i < p.count; i += 3) if (pred(p.getX(i), p.getY(i), p.getZ(i))) cand.push(i);
    let st = Math.floor(seed * 9973);
    const ctr = [];
    for (let k = 0; k < n && cand.length; k++) { st = (st * 16807 + 11) % 2147483647; const i = cand[st % cand.length]; ctr.push([p.getX(i), p.getY(i), p.getZ(i)]); }
    for (let i = 0; i < p.count; i++) {
      let d = 1e9; for (const q of ctr) d = Math.min(d, Math.hypot(p.getX(i) - q[0], p.getY(i) - q[1], p.getZ(i) - q[2]));
      if (d < r) c.setXYZ(i, ...(d < r * .55 ? C.dark : C.blood));
      else if (d < r * 1.7) { const k = .5; c.setXYZ(i, c.getX(i) * (1 - k) + C.bruise[0] * k, c.getY(i) * (1 - k) + C.bruise[1] * k, c.getZ(i) * (1 - k) + C.bruise[2] * k); }
    }
    return g;
  }
  // open a hole in a surface: drop the triangles whose centre is inside the region
  function cutHole(g, pred) {
    const p = g.attributes.position, ix = g.index.array, keep = [];
    for (let t = 0; t < ix.length; t += 3) {
      const a = ix[t], b = ix[t + 1], e = ix[t + 2];
      const x = (p.getX(a) + p.getX(b) + p.getX(e)) / 3, y = (p.getY(a) + p.getY(b) + p.getY(e)) / 3, z = (p.getZ(a) + p.getZ(b) + p.getZ(e)) / 3;
      if (!pred(x, y, z)) keep.push(a, b, e);
    }
    g.setIndex(keep);
    return g;
  }

  /* ---------- wounds at a cut: centre c, outward normal n, radius r ---------- */
  // kinds: clean, ragged, bone, tendons, crushed, burnt, shot, degloved, stripped
  function cap(c, n, r, kind, seed, list, boneR) {
    const q = new Q4().setFromUnitVectors(v(0, 1, 0), n.clone().normalize());
    const R4 = new THREE.Matrix4().makeRotationFromQuaternion(q), put = g => { g.applyMatrix4(R4); g.translate(c.x, c.y, c.z); list.push(g); return g; };
    const br = boneR || r * .22;
    if (kind === 'clean' || kind === 'tendons' || kind === 'shot') {
      // the cross-section: skin ring, fat, muscle, bone with marrow
      put(paint(new THREE.CircleGeometry(r * .995, 36).rotateX(-Math.PI / 2), P => {
        const d = Math.hypot(P.x, P.z) / r;
        return d > .9 ? C.skin : d > .78 ? C.fat : Math.hypot(P.x - r * .05, P.z) < br ? (Math.hypot(P.x - r * .05, P.z) < br * .5 ? C.marrow : C.bone) : mix(C.muscle, C.blood, .25 + .3 * Math.abs(n3(P.x * 150, 0, P.z * 150, seed)));
      }));
    } else {
      // a ragged, bulging wound surface
      const g = deform(new THREE.CircleGeometry(r, 30, 0, Math.PI * 2).rotateX(-Math.PI / 2), o => {
        const d = Math.hypot(o.x, o.z) / r;
        o.y += r * (kind === 'crushed' ? .15 : .45) * (1 - d * d) * (.5 + .5 * n3(o.x / r * 3, 0, o.z / r * 3, seed)) + r * .12 * n3(o.x / r * 9, 0, o.z / r * 9, seed + 2);
      });
      put(paint(g, P => {
        const d = Math.hypot(P.x, P.z) / r, k = Math.abs(n3(P.x / r * 6, P.y, P.z / r * 6, seed));
        if (kind === 'burnt') return mix(C.char, C.muscle, k * .5);
        if (kind === 'crushed') return mix(C.bruise, C.blood, k);
        return d > .85 ? mix(C.fat, C.blood, .4) : mix(C.muscle, C.blood, .2 + .6 * k);
      }));
      // skin flaps hanging past the edge
      if (kind === 'ragged' || kind === 'degloved' || kind === 'bone') for (let i = 0; i < 5; i++) {
        const a = seed * 3 + i * 1.3, fl = paint(new THREE.PlaneGeometry(r * .5, r * .7, 2, 3), P => P.y > r * .2 ? C.skin : mix(C.skin, C.blood, .6));
        fl.translate(0, r * .3, 0); fl.rotateX(-.7 - Math.random() * .6);
        fl.translate(0, 0, r * .95); fl.rotateY(a);
        put(fl);
      }
    }
    if (kind === 'bone' || kind === 'stripped') {
      // the bone sticks out, splintered
      const L = kind === 'stripped' ? r * 3.2 : r * 1.6;
      put(paint(at(new THREE.CylinderGeometry(br, br * 1.05, L, 10), r * .05, L / 2, 0), P => P.y > L * .85 ? mix(C.bone, C.marrow, .5) : mix(C.bone, C.blood, P.y < L * .3 ? .35 : .05)));
      for (let i = 0; i < 4; i++) put(paint(at(new THREE.ConeGeometry(br * .45, r * .5, 5), r * .05 + Math.cos(i * 1.6) * br * .6, L + r * .15, Math.sin(i * 1.6) * br * .6, (Math.random() - .5) * .5, 0, (Math.random() - .5) * .5), () => C.bone));
      if (kind === 'stripped') for (let i = 0; i < 4; i++) {
        const a = i * 1.57 + seed, x = Math.cos(a) * br * 1.6, z = Math.sin(a) * br * 1.6;
        put(paint(tube([[x, 0, z], [x * 1.4, L * .3, z * 1.4], [x * .6, L * .55, z * .6], [x * .3, L * .7, z * .3]], br * .35, 10, 5), P => P.y > L * .5 ? C.blood : C.muscle));
      }
    }
    if (kind === 'tendons' || kind === 'stripped') {
      // tendons and vessels hanging out of the cut (down, in the part's own frame they just droop outward)
      const cols = [C.bone, C.muscle, C.vein, C.cord, C.muscle, [.85, .1, .12]];
      for (let i = 0; i < 6; i++) {
        const a = seed + i * 1.05, rr = r * (.25 + .5 * ((i * 7) % 5) / 5), x = Math.cos(a) * rr, z = Math.sin(a) * rr, L = r * (1.2 + (i % 3) * .7);
        put(paint(tube([[x, -r * .1, z], [x * 1.1, L * .4, z * 1.1], [x * 1.3 + r * .2, L * .75, z * 1.3], [x * 1.4 + r * .25, L, z * 1.2]], r * (i % 2 ? .05 : .08), 10, 5), P => P.y > L * .9 ? C.blood : cols[i]));
      }
    }
  }

  /* ---------- whole-part damage on the skin colour ---------- */
  function skinTone(kind, seed, P, base, nearEnd) {
    let c = base;
    if (kind === 'burnt') c = mix(c, C.char, clamp(.35 + .6 * n3(P.x * 30, P.y * 30, P.z * 30, seed) + nearEnd * .5, 0, 1));
    if (kind === 'crushed') c = mix(c, C.bruise, clamp(nearEnd * 1.2 - .2 + .3 * n3(P.x * 25, P.y * 25, P.z * 25, seed), 0, .9));
    if (kind === 'degloved' && nearEnd > .35 + .15 * n3(P.x * 40, 0, P.z * 40, seed)) c = mix(C.muscle, C.blood, .3);
    if (kind === 'stripped' && nearEnd > .55) c = mix(C.muscle, C.blood, .5);
    if (kind !== 'burnt' && kind !== 'clean' && nearEnd > .85) c = mix(c, C.blood, .5);
    return c;
  }

  /* ---------- ARM: cut at the shoulder (origin), hanging down -y ---------- */
  const KINDS = ['clean', 'ragged', 'bone', 'tendons', 'crushed', 'burnt', 'shot', 'degloved', 'stripped'];
  const LABEL = { clean: 'Clean cut', ragged: 'Ragged tear', bone: 'Bone sticking out', tendons: 'Tendons hanging', crushed: 'Crushed', burnt: 'Burnt', shot: 'Shotgunned', degloved: 'Skin peeled back', stripped: 'Stripped to the bone' };
  function bend(g, pivotY, ang, axis) {
    return deform(g, o => { if (o.y < pivotY) { const k = clamp((pivotY - o.y) / .04, 0, 1); const d = v(0, o.y - pivotY, o.z).applyAxisAngle(axis || v(1, 0, 0), ang * k); o.y = pivotY + d.y; o.z = d.z; } });
  }
  function hand(list, y, skin) {
    const palm = paint(at(deform(sph(16, 12), o => { if (o.y < 0) o.y *= 1.1; }), 0, y - .05, .004, 0, 0, 0, v(.026, .056, .042)), skin);
    list.push(palm);
    for (let i = 0; i < 4; i++) {
      const z = -.024 + i * .016, len = [.07, .08, .078, .062][i];
      list.push(paint(tube([[0, y - .095, z * 1.15], [.006, y - .095 - len * .5, z * 1.2], [.018, y - .095 - len, z * 1.25]], .0095, 10, 8), skin));
    }
    list.push(paint(tube([[0, y - .035, .035], [.014, y - .065, .052], [.026, y - .09, .054]], .0105, 10, 8), skin));
  }
  function arm(kind, seed) {
    const L = [], prof = [[0, .047], [-.03, .049], [-.15, .044], [-.27, .036], [-.3, .035], [-.34, .04], [-.42, .038], [-.54, .029], [-.56, .028]];
    const elbow = -.3;
    const body = lathe(prof.slice().reverse().map(([y, r]) => [y, r]), 24);
    const tone = (P, base) => skinTone(kind, seed, P, base, clamp(1 + P.y / .12, 0, 1));
    paint(body, P => tone(P, C.skin));
    if (kind === 'crushed') deform(body, o => { if (o.y > -.14) { const k = (o.y + .14) / .14; o.x *= 1 - .5 * k; o.z *= 1 + .35 * k; o.y += .01 * Math.sin(o.z * 90) * k; } });
    if (kind === 'shot') holes(body, 16, (x, y) => y > -.3, seed, .0065);
    if (kind === 'stripped') deform(body, o => { if (o.y > -.1) { const k = (o.y + .1) / .1; o.x *= 1 - .45 * k; o.z *= 1 - .45 * k; o.y -= .05 * k; } });
    L.push(body);
    hand(L, -.56, P => tone(P, C.skin));
    let g = merge(L);
    g = bend(g, elbow, .35 + (seed % 3) * .2);
    const parts = [g];
    const top = kind === 'stripped' ? v(0, -.05, 0) : v(0, 0, 0);
    cap(top, v(0, 1, 0), kind === 'crushed' ? .04 : .047, kind, seed, parts, .012);
    return merge(parts);
  }
  /* ---------- LEG: cut at the hip (origin), down -y; shorts on the thigh ---------- */
  function leg(kind, seed) {
    const L = [], prof = [[0, .072], [-.05, .072], [-.25, .062], [-.4, .047], [-.44, .045], [-.5, .052], [-.62, .05], [-.8, .034], [-.86, .033]];
    const body = lathe(prof.slice().reverse(), 26);
    paint(body, P => skinTone(kind, seed, P, P.y > -.195 ? C.shorts : P.y > -.207 ? C.dark : C.skin, clamp(1 + P.y / .14, 0, 1)));
    if (kind === 'crushed') deform(body, o => { if (o.y > -.18) { const k = (o.y + .18) / .18; o.x *= 1 - .45 * k; o.z *= 1 + .3 * k; } });
    if (kind === 'shot') holes(body, 20, (x, y) => y > -.45, seed, .008);
    if (kind === 'stripped') deform(body, o => { if (o.y > -.12) { const k = (o.y + .12) / .12; o.x *= 1 - .5 * k; o.z *= 1 - .5 * k; o.y -= .06 * k; } });
    L.push(body);
    const foot = paint(at(deform(sph(16, 12), o => { if (o.y < -.3) o.y = -.3 + (o.y + .3) * .2; }), 0, -.885, .045, 0, 0, 0, v(.042, .035, .1)), P => skinTone(kind, seed, P, C.skin, 0));
    L.push(foot);
    let g = merge(L);
    g = bend(g, -.44, -(.15 + (seed % 3) * .18));
    const parts = [g];
    cap(kind === 'stripped' ? v(0, -.06, 0) : v(0, 0, 0), v(0, 1, 0), kind === 'crushed' ? .06 : .072, kind, seed, parts, .016);
    return merge(parts);
  }
  /* ---------- HEAD: cut at the neck (origin), head above ---------- */
  function face(P, kind, seed) {
    // simple Push face: eyes, brows, nose shadow, mouth line
    const y = P.y, x = P.x, z = P.z;
    if (z > .07) {
      if (Math.hypot(Math.abs(x) - .033, y - .175) < .011) return C.dark;
      if (Math.abs(y - .199) < .004 && Math.abs(Math.abs(x) - .034) < .016) return [.25, .18, .14];
      if (Math.abs(y - .118) < .003 && Math.abs(x) < .025) return [.42, .2, .2];
    }
    return null;
  }
  function head(kind, seed) {
    const parts = [];
    const prof = [[0, .045], [.05, .046], [.07, .06], [.1, .088], [.17, .1], [.24, .09], [.29, .05], [.305, 0]];
    let g = lathe(prof.slice().reverse(), 30);
    deform(g, o => { o.z *= .95; if (o.z > 0 && o.y > .09 && o.y < .22) o.z *= 1.06; });
    if (kind === 'crushed') deform(g, o => { const d = Math.hypot(o.x - .06, o.y - .23, o.z - .02); if (d < .1) { const k = (1 - d / .1); o.x -= .06 * k; o.y -= .03 * k; o.z += .01 * Math.sin(o.y * 120) * k; } });
    if (kind === 'degloved') deform(g, o => { if (o.y > .25) o.y = .25 + (o.y - .25) * .3; });   // the top of the skull is gone
    const hasEye = kind !== 'tendons';
    paint(g, P => {
      if (kind === 'degloved' && P.y > .245) return mix(C.brain, C.blood, .3 + .4 * Math.max(0, fold(P.x * 60, P.y * 60, P.z * 60)));
      if (kind === 'crushed' && Math.hypot(P.x - .06, P.y - .23, P.z - .02) < .06) return mix(C.blood, C.bruise, .4);
      if (kind === 'tendons' && P.x > 0 && Math.hypot(P.x - .033, P.y - .175) < .014 && P.z > .06) return C.blood;
      return skinTone(kind, seed, P, C.skin, clamp(1 - P.y / .06, 0, 1));
    });
    parts.push(g);
    // eyes, brows, mouth
    for (const s of [-1, 1]) {
      if (!(kind === 'tendons' && s > 0)) parts.push(paint(at(sph(12, 8), s * .033, .175, .093, 0, 0, 0, v(.0105, .012, .006)), () => kind === 'burnt' ? C.char : C.dark));
      else parts.push(paint(at(sph(12, 8), s * .033, .175, .09, 0, 0, 0, v(.013, .014, .008)), () => C.blood));
      parts.push(paint(at(new THREE.BoxGeometry(.03, .006, .006), s * .034, .2, .092, 0, 0, s * -.12), () => [.22, .16, .12]));
    }
    parts.push(paint(at(new THREE.TorusGeometry(.02, .0025, 4, 14, Math.PI * .7), 0, .128, .09, 0, 0, Math.PI * 1.15), () => [.4, .18, .18]));
    // nose and ears
    parts.push(paint(at(sph(10, 8), 0, .15, .093, 0, 0, 0, v(.012, .02, .014)), P => skinTone(kind, seed, P, C.skin, 0)));
    for (const s of [-1, 1]) parts.push(paint(at(sph(10, 8), s * .097, .17, -.005, 0, 0, 0, v(.012, .03, .02)), P => skinTone(kind, seed, P, C.skin, 0)));
    if (kind === 'degloved') {
      // scalped: brain showing above a ragged ring of bone
      parts.push(paint(at(new THREE.TorusGeometry(.083, .008, 6, 30), 0, .25, 0, Math.PI / 2, 0, 0), () => mix(C.bone, C.blood, .3)));
      parts.push(paint(at(deform(sph(26, 18), o => o.multiplyScalar(1 + .05 * fold(o.x * 1.5, o.y * 1.5, o.z * 1.5))), 0, .255, -.005, 0, 0, 0, v(.078, .045, .082)), P => mix(C.brain, [.6, .3, .33], Math.max(0, -fold(P.x * 60, P.y * 60, P.z * 60)) * .8)));
    }
    if (kind === 'tendons') {
      // an eye hanging out on its nerve
      parts.push(paint(tube([[.033, .175, .085], [.04, .15, .11], [.042, .11, .12], [.04, .085, .118]], .0035, 10, 5), () => mix(C.cord, C.blood, .3)));
      parts.push(paint(at(sph(16, 12), .04, .072, .118, 0, 0, 0, .013), P => P.z > .128 ? (Math.hypot(P.x - .04, P.y - .072) < .004 ? C.dark : [.2, .4, .6]) : C.eye));
    }
    if (kind === 'shot') holes(g, 18, (x, y, z) => z > .02 && y > .08, seed, .009);
    const neckKind = kind === 'degloved' ? 'ragged' : kind;
    cap(v(0, 0, 0), v(0, -1, 0), .045, neckKind, seed, parts, .014);
    if (neckKind !== 'clean' && neckKind !== 'shot') parts.push(paint(at(new THREE.CylinderGeometry(.009, .009, .05, 8), 0, -.02, -.02), P => P.y < -.035 ? C.blood : C.cord));
    return merge(parts);
  }
  /* ---------- TORSO: neck, shoulders and hips are wounds ---------- */
  function torso(kind, seed) {
    const parts = [];
    const prof = [[0, .13], [.06, .145], [.15, .13], [.22, .122], [.32, .14], [.42, .155], [.47, .14], [.5, .07], [.53, .045], [.56, .045]];
    const g = lathe(prof.slice().reverse(), 32);
    deform(g, o => { o.x *= 1.25; o.z *= .72; });
    if (kind === 'crushed') deform(g, o => { if (o.y > .3) { o.z *= .6; o.x *= 1.08; } });
    const open = kind === 'degloved';   // chest opened
    paint(g, P => {
      if (open && P.z > .04 && P.y > .25 && P.y < .46 && Math.abs(P.x) < .1 + .02 * n3(P.y * 30, 0, 0, seed)) {
        const rib = Math.abs(Math.sin(P.y * 140)) > .7;
        return rib ? C.bone : mix(C.muscle, C.blood, .5);
      }
      if (kind === 'tendons' && P.z > .05 && P.y > .1 && P.y < .2 && Math.abs(P.x) < .08) return mix(C.muscle, C.blood, .4);
      const base = P.y < .113 ? C.shorts : P.y < .122 ? C.dark : C.skin;
      const near = Math.max(clamp(1 - P.y / .05, 0, 1), clamp((P.y - .5) / .06, 0, 1));
      return skinTone(kind, seed, P, base, near);
    });
    if (kind === 'shot') holes(g, 26, (x, y, z) => z > 0 && y > .15 && y < .48, seed, .011);
    if (open || kind === 'tendons') {
      const inChest = (x, y, z) => z > .03 && y > .25 && y < .45 && Math.abs(x) < .085 + .01 * Math.sin(y * 60 + seed);
      const inBelly = (x, y, z) => z > .03 && y > .1 && y < .21 && Math.abs(x) < .07 + .008 * Math.sin(y * 70 + seed);
      cutHole(g, open ? inChest : inBelly);
      // the inside: a dark red wall behind the opening
      const wall = paint(at(new THREE.PlaneGeometry(.2, .22), 0, open ? .35 : .155, .0, 0, 0, 0), () => mix(C.muscle, C.blood, .6));
      parts.push(wall);
      if (open) for (let i = 0; i < 6; i++) { const y = .275 + i * .032; for (const sd of [-1, 1]) parts.push(paint(tube([[sd * .1, y + .01, .07], [sd * .055, y, .1], [sd * .012, y - .008, .108]], .0055, 8, 6), () => C.bone)); }
      if (open) parts.push(paint(at(new THREE.BoxGeometry(.022, .17, .01), 0, .36, .105), () => C.bone));
      // ragged red rim
      parts.push(paint(at(new THREE.TorusGeometry(1, .08, 5, 28), 0, open ? .35 : .155, .085, 0, 0, 0, v(open ? .09 : .075, open ? .1 : .058, .5)), () => C.blood));
    }
    parts.push(g);
    const ck = kind === 'degloved' || kind === 'tendons' ? 'ragged' : kind;
    cap(v(0, .56, 0), v(0, 1, 0), .045, ck, seed, parts, .012);
    const stump = (a, b, r) => { const A = v(...a), Bv = v(...b), D = Bv.clone().sub(A), c = new THREE.CylinderGeometry(r, r * 1.05, D.length(), 20, 1, true); c.applyMatrix4(new THREE.Matrix4().compose(A.clone().add(Bv).multiplyScalar(.5), new Q4().setFromUnitVectors(v(0, 1, 0), D.normalize()), v(1, 1, 1))); return c; };
    for (const s of [-1, 1]) {
      parts.push(paint(stump([s * .14, .43, 0], [s * .215, .45, 0], .047), P => skinTone(kind, seed, P, C.skin, .6)));
      cap(v(s * .215, .45, 0), v(s, .27, 0), .047, ck, seed + s, parts, .013);
      parts.push(paint(stump([s * .085, .06, 0], [s * .092, -.05, 0], .069), P => skinTone(kind, seed, P, P.y > -.03 ? C.shorts : C.skin, .6)));
      cap(v(s * .092, -.05, 0), v(s * .06, -1, 0), .07, ck, seed + s * 2, parts, .016);
    }
    if (kind === 'tendons') {
      // guts hanging out of a belly wound
      for (let i = 0; i < 3; i++) parts.push(paint(tube([[-.03 + i * .03, .16, .08], [-.04 + i * .04, .1, .14], [-.02 + i * .02, .04, .15], [i * .015, -.04, .12], [.01, -.1, .1 + i * .01]], t => .017 * (1 + .15 * Math.abs(Math.sin(t * 40))), 30, 8), P => P.y < -.08 ? C.blood : mix(C.gut, [.7, .35, .3], .3 + .3 * n3(P.x * 200, P.y * 200, P.z * 200, i))));
    }
    if (open) {
      // heart and lungs inside the opened chest
      parts.push(paint(at(sph(16, 12), .012, .33, .045, 0, 0, .4, v(.035, .045, .03)), () => [.6, .08, .1]));
      for (const s of [-1, 1]) parts.push(paint(at(sph(14, 10), s * .052, .37, .035, 0, 0, 0, v(.035, .065, .035)), () => [.8, .48, .55]));
    }
    return merge(parts);
  }

  const BUILD = { arm, leg, head, torso };
  const HEAD_LABEL = { clean: 'Clean cut', ragged: 'Ragged neck', bone: 'Spine sticking out', tendons: 'Eye hanging out', crushed: 'Crushed skull', burnt: 'Burnt', shot: 'Shotgunned face', degloved: 'Scalped, brain showing', stripped: 'Neck stripped to spine' };
  const TORSO_LABEL = { clean: 'Clean cuts', ragged: 'Ragged tears', bone: 'Bones sticking out', tendons: 'Guts hanging out', crushed: 'Crushed chest', burnt: 'Burnt', shot: 'Shotgunned', degloved: 'Chest opened', stripped: 'Stripped stumps' };
  const label = (part, k) => (part === 'head' ? HEAD_LABEL : part === 'torso' ? TORSO_LABEL : LABEL)[k];
  const CACHE = {};
  const geo = (part, i) => CACHE[part + i] || (CACHE[part + i] = BUILD[part](KINDS[i], 3 + i * 1.7));
  const mat = new (THREE.MeshPhysicalMaterial || THREE.MeshStandardMaterial)({ vertexColors: true, roughness: .5, clearcoat: .35, clearcoatRoughness: .4, side: THREE.DoubleSide });
  const mesh = (part, i) => { const m = new THREE.Mesh(geo(part, i), mat); m.castShadow = true; return m; };
  /* ---------- loose severed parts in the world ---------- */
  const CENT = {};
  function centred(part, i) {
    const key = part + i;
    if (CENT[key]) return CENT[key];
    const g = geo(part, i).clone();
    g.computeBoundingBox();
    const c = new V3(); g.boundingBox.getCenter(c); g.translate(-c.x, -c.y, -c.z);
    const sz = new V3(); g.boundingBox.getSize(sz);
    return (CENT[key] = { g, half: sz.multiplyScalar(.5), off: c });
  }
  const LIVE = [], MAX = () => VR.on ? 10 : 24;
  function spawn(part, i, at, vel, q) {
    if (LIVE.length >= MAX()) { const o = LIVE.shift(); scene.remove(o.mesh); world.removeBody(o.b); }
    const C0 = centred(part, i), m = new THREE.Mesh(C0.g, mat);
    m.castShadow = true;
    const h = C0.half, b = new CANNON.Body({ mass: part === 'torso' ? 22 : part === 'leg' ? 8 : part === 'head' ? 4.5 : 3, linearDamping: .2, angularDamping: .35 });
    b.addShape(new CANNON.Box(new CV(Math.max(.02, h.x * .8), Math.max(.02, h.y * .9), Math.max(.02, h.z * .8))));
    b.position.set(at.x, at.y, at.z);
    if (q) b.quaternion.set(q.x, q.y, q.z, q.w);
    if (vel) b.velocity.set(vel.x, vel.y, vel.z);
    b.angularVelocity.set(rnd(-6, 6), rnd(-6, 6), rnd(-6, 6));
    world.addBody(b); scene.add(m);
    const o = { b, mesh: m, part, i, t: 0, landed: false };
    b.addEventListener('collide', () => { if (o.landed || o.t < .1) return; o.landed = true; try { if (window.SFXR) SFXR.play(part === 'torso' ? 'fall' : 'limb', m.position, { g: .7, wet: .2 }); } catch (e) { } });
    LIVE.push(o);
    return o;
  }
  // a Push torn apart (a bomb or grenade right next to it): its pieces become severed parts
  const PARTS = [['torso', 'chest'], ['head', 'head'], ['arm', 'uaL'], ['arm', 'uaR'], ['leg', 'ulL'], ['leg', 'ulR']];
  function gib(d, from, kindList) {
    if (!d || d.__gibbed) return;
    d.__gibbed = true;
    const list = kindList || [5, 1, 2, 7, 3];
    for (const [part, k] of PARTS) {
      const P = d.P[k];
      if (!P || P.loose) continue;
      const p = P.b.position, at = new V3(p.x, p.y, p.z), dir = from ? at.clone().sub(from).normalize() : new V3(rnd(-1, 1), 1, rnd(-1, 1)).normalize();
      spawn(part, list[ri(list.length)], at, dir.multiplyScalar(rnd(4, 9)).add(new V3(0, rnd(1, 3), 0)), P.b.quaternion);
    }
    try { if (window.__GPARTS) __GPARTS.burst(['flesh', 'flesh', 'gut', 'clot', 'rib', 'boneShard', 'flesh', 'clot'], new V3(d.P.belly.b.position.x, d.P.belly.b.position.y, d.P.belly.b.position.z), new V3(0, 1, 0), 5, d); } catch (e) { }
    try { const es = EMIT_SRC; EMIT_SRC = d; const c = d.P.chest.b.position; gush(new V3(c.x, c.y, c.z), new V3(0, 1, 0), 40, 2, 6, .9, 6e-7, 2.4e-6); EMIT_SRC = es; } catch (e) { }
    try { if (d.alive) die(d, 'разорван взрывом'); } catch (e) { }
    removeDoll(d);
  }
  const GL_explode = explode;
  explode = function (C0, kind, att) {
    const close = [];
    try { for (const d of DOLLS) { if (d.crowd) continue; const p = d.P.chest.b.position; if (Math.hypot(p.x - C0.x, p.y - C0.y, p.z - C0.z) < (kind === 'bomb' ? 1.6 : .9)) close.push(d); } } catch (e) { }
    const r = GL_explode(C0, kind, att);
    for (const d of close) try { gib(d, new V3(C0.x, C0.y, C0.z)); } catch (e) { bugLog('gib', e); }
    return r;
  };
  // a pile of every kind in front of the player (Loadout -> Modes, VR shop page)
  function pile() {
    const f = new V3(); cam.getWorldDirection(f); f.y = 0; f.normalize();
    const base = new V3(PL.x, 0, PL.z).addScaledVector(f, 1.6);
    let n = 0;
    for (let i = 0; i < 9; i++) for (const part of ['torso', 'head', 'arm', 'leg']) {
      if (n++ > (VR.on ? 10 : 24)) return;
      spawn(part, i, base.clone().add(new V3(rnd(-.6, .6), 1 + rnd(0, 1.2), rnd(-.6, .6))), new V3(rnd(-1, 1), 0, rnd(-1, 1)));
    }
  }
  const GL_frame = frame;
  frame = function (rdt, dt) {
    GL_frame(rdt, dt);
    if (!(dt > 0) || !LIVE.length) return;
    for (const o of LIVE) {
      o.t += dt;
      o.mesh.position.set(o.b.position.x, o.b.position.y, o.b.position.z);
      o.mesh.quaternion.set(o.b.quaternion.x, o.b.quaternion.y, o.b.quaternion.z, o.b.quaternion.w);
      if (o.t < 5 && Math.random() < dt * 5) try { const es = EMIT_SRC; EMIT_SRC = null; emit(o.mesh.position.clone(), new V3(rnd(-.2, .2), -.3, rnd(-.2, .2)), .003, 2e-8, 0); EMIT_SRC = es; } catch (e) { }
    }
  };
  const GL_clean = cleanBlood;
  cleanBlood = function () { GL_clean(); for (const o of LIVE) { scene.remove(o.mesh); world.removeBody(o.b); } LIVE.length = 0; };

  return { KINDS, label, geo, mesh, mat, BUILD, spawn, gib, pile, LIVE, explode: (...a) => explode(...a) };
})();
window.__GLIMBS = GLIMBS;
