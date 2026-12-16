/* ===== Loose gore parts =====
   Small physical body parts that come off in violent hits:
   - a head bursting: eyeballs (with optic nerve), teeth, brain chunks, skull fragments with scalp and hair,
     a jaw fragment, a tongue, an ear;
   - a heavy blow to the face: knocked-out teeth;
   - an explosion next to a Push: flesh chunks (skin, fat and muscle), fingers, rib and bone shards with
     marrow, a vertebra, intestine pieces and clots;
   - a close shotgun blast: flesh chunks.
   Each part is a sculpted mesh with wet, blood-darkened colours, tumbles with physics, drips for a few
   seconds and slaps when it lands. Embedded by scripts/embed-backyard-mode.mjs after gore-organs.js. */
const GPARTS = (() => {
  /* ---------- colours ---------- */
  const COL = {
    skin: [.86, .66, .56], fat: [.96, .86, .56], muscle: [.58, .08, .08], blood: [.32, .02, .03], bone: [.93, .89, .79],
    marrow: [.62, .14, .1], brain: [.88, .62, .64], white: [.97, .96, .93], nerve: [.95, .86, .7], hair: [.09, .06, .05],
    gum: [.83, .42, .45], nail: [.95, .8, .76], cord: [.95, .85, .55], gut: [.88, .62, .5], tongue: [.84, .38, .42]
  };
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  // smooth pseudo-noise from layered sines (cheap and seedable)
  const n3 = (x, y, z, s) => (Math.sin(x * 1.7 + s + Math.sin(y * 2.3 + s * .7)) + Math.sin(y * 2.1 - s + Math.sin(z * 1.9 + s * 1.3)) + Math.sin(z * 2.6 + s * .4 + Math.sin(x * 1.3 - s))) / 3;
  const fold = (x, y, z) => Math.sin(x * 9.1 + Math.sin(y * 6.3) * 2) * Math.sin(y * 8.3 + Math.sin(z * 7.7) * 2) * Math.sin(z * 9.7 + Math.sin(x * 5.9) * 2);

  // geometry with a colour per vertex from a function of the (unit-space) position and normal
  function paint(g, f) {
    const p = g.attributes.position, n = g.attributes.normal, c = new Float32Array(p.count * 3), P = new V3(), N = new V3();
    for (let i = 0; i < p.count; i++) { P.set(p.getX(i), p.getY(i), p.getZ(i)); N.set(n.getX(i), n.getY(i), n.getZ(i)); c.set(f(P, N, i), i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    return g;
  }
  function deform(g, f) { const p = g.attributes.position, o = new V3(); for (let i = 0; i < p.count; i++) { o.set(p.getX(i), p.getY(i), p.getZ(i)); f(o, i); p.setXYZ(i, o.x, o.y, o.z); } g.computeVertexNormals(); return g; }
  function merge(list) {
    const P = [], N = [], Cc = [], I = []; let off = 0;
    for (const g0 of list) {
      const g = g0.index ? g0 : g0, p = g.attributes.position, n = g.attributes.normal, c = g.attributes.color;
      for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(n.getX(i), n.getY(i), n.getZ(i)); Cc.push(c ? c.getX(i) : 1, c ? c.getY(i) : 1, c ? c.getZ(i) : 1); }
      if (g.index) for (const k of g.index.array) I.push(k + off); else for (let i = 0; i < p.count; i++) I.push(i + off);
      off += p.count;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(Cc, 3)); g.setIndex(I);
    return g;
  }
  const T = (g, x, y, z, rx, ry, rz, s) => { g.applyMatrix4(new THREE.Matrix4().compose(new V3(x, y, z), new Q4().setFromEuler(new THREE.Euler(rx || 0, ry || 0, rz || 0)), s ? (s.isVector3 ? s : new V3(s, s, s)) : new V3(1, 1, 1))); return g; };
  // a tube through points with radius r(t), closed caps optional
  function tube(pts, r, seg, rs) {
    const curve = new THREE.CatmullRomCurve3(pts.map(a => new V3(...a)));
    const g = new THREE.TubeGeometry(curve, seg || 16, 1, rs || 8, false), p = g.attributes.position, tmp = new V3();
    for (let i = 0; i < p.count; i++) {
      const ring = Math.floor(i / ((rs || 8) + 1)), t = ring / (seg || 16), c = curve.getPointAt(t);
      tmp.set(p.getX(i), p.getY(i), p.getZ(i)).sub(c).normalize().multiplyScalar(typeof r === 'function' ? r(t) : r).add(c);
      p.setXYZ(i, tmp.x, tmp.y, tmp.z);
    }
    g.computeVertexNormals();
    return g;
  }
  const sph = (w, h) => new THREE.SphereGeometry(1, w || 18, h || 12);

  /* ---------- the parts (sizes in metres) ---------- */
  const B = {};
  B.eyeball = () => {
    const eye = paint(T(deform(sph(24, 18), o => { if (o.z > .82) o.z = .82 + (o.z - .82) * 1.6; }), 0, 0, 0, 0, 0, 0, .012), (P, N) => {
      const z = P.z / .012, r = Math.hypot(P.x, P.y) / .012;
      if (z > .9 && r < .18) return [.02, .02, .02];
      if (z > .8 && r < .45) return mix([.18, .42, .62], [.08, .2, .35], r / .45);
      const v = Math.abs(n3(P.x * 900, P.y * 900, P.z * 900, 3)) < .05 && z < .6 ? .6 : 0;
      return mix(COL.white, [.8, .12, .1], v + Math.max(0, -z - .4) * .6);
    });
    const nerve = paint(tube([[0, 0, -.011], [.002, -.003, -.02], [.004, -.008, -.03]], t => .0028 * (1 - t * .3), 8, 6), (P) => P.z < -.026 ? COL.blood : COL.nerve);
    const m1 = paint(tube([[.006, .009, -.004], [.01, .012, -.014], [.012, .01, -.02]], .0015, 6, 5), () => COL.muscle);
    return merge([eye, nerve, m1]);
  };
  function tooth(molar) {
    // crown: a rounded block (cusps on top for a molar, a flat blade for a front tooth); roots taper below
    const crown = paint(deform(sph(16, 12), o => {
      if (molar) { o.y *= .8; if (o.y > .3) o.y += .12 * Math.cos(o.x * 5.5) * Math.cos(o.z * 5.5); }
      else { o.z *= .42; o.y *= 1.25; if (o.y > .5) o.y = .5 + (o.y - .5) * .5; }
      if (o.y < -.4) o.y = -.4 + (o.y + .4) * .3;
    }), P => mix(COL.white, [.88, .84, .72], Math.max(0, -P.y) * .8));
    T(crown, 0, 0, 0, 0, 0, 0, molar ? new V3(.0052, .0045, .0052) : new V3(.0042, .0048, .0042));
    const roots = [];
    for (const dx of molar ? [-.0022, .0022] : [0]) roots.push(paint(T(new THREE.ConeGeometry(molar ? .0017 : .002, .0068, 8), dx, -.0052, 0, Math.PI, 0, dx * 40), P => P.y < -.0075 ? COL.blood : [.9, .82, .66]));
    return merge([crown, ...roots]);
  }
  B.molar = () => tooth(true);
  B.incisor = () => tooth(false);
  B.jaw = () => {
    // half a lower jaw: the bone arch, gum along the top, a row of teeth, the torn end at the chin
    const arch = [[-.045, .03, -.048], [-.047, .0, -.02], [-.04, -.004, .01], [-.024, -.006, .032], [-.004, -.008, .044], [.01, -.008, .046]];
    const bone = paint(tube(arch, t => .0085 + .004 * Math.sin(t * Math.PI), 24, 10), P => P.x > .005 ? COL.marrow : COL.bone);
    const gum = paint(tube(arch.slice(1).map(a => [a[0] * .97, a[1] + .009, a[2] * .97]), .0055, 18, 7), () => COL.gum);
    const teeth = [];
    for (let i = 0; i < 6; i++) {
      const t = .12 + i / 6 * .86, c = new THREE.CatmullRomCurve3(arch.slice(1).map(a => new V3(a[0] * .97, a[1] + .015, a[2] * .97))).getPointAt(Math.min(1, t));
      const g = tooth(i < 3); T(g, c.x, c.y, c.z, 0, -1.4 + t * 1.6, 0, 1.25); teeth.push(g);
    }
    const torn = paint(T(sph(12, 8), .011, -.006, .046, 0, 0, 0, new V3(.005, .012, .011)), () => COL.blood);
    return merge([bone, gum, torn, ...teeth]);
  };
  B.brainChunk = () => paint(T(deform(sph(30, 22), o => { const s = n3(o.x * 2, o.y * 2, o.z * 2, 1.3); o.multiplyScalar(1 + .22 * s + .13 * fold(o.x * 1.6, o.y * 1.6, o.z * 1.6)); if (o.y < -.2) o.y = -.2 + (o.y + .2) * .3; }), 0, 0, 0, 0, 0, 0, new V3(.03, .022, .026)),
    P => { const f = fold(P.x / .03 * 1.6, P.y / .022 * 1.6, P.z / .026 * 1.6); return P.y < -.004 ? mix(COL.blood, COL.brain, .35) : mix(COL.brain, [.6, .3, .33], Math.max(0, -f) * .8); });
  B.skull = () => {
    // a thick curved plate of skull: bone outside smeared with blood, a red spongy edge, bloody inside, jagged outline
    const sd = Math.random() * 10, R = .09, g = new THREE.SphereGeometry(1, 30, 20), p = g.attributes.position, side = new Float32Array(p.count);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), q = Math.hypot(x, z);
      const edge = 1 + .22 * n3(Math.cos(a) * 3, Math.sin(a) * 3, 0, sd) + .08 * Math.sin(a * 11 + sd);
      const rho = .5 * q * edge, r = y >= 0 ? R : R * .9;
      side[i] = y >= 0 ? 1 : 0;
      p.setXYZ(i, Math.sin(rho) * Math.cos(a) * r, Math.cos(rho) * r - R * .95, Math.sin(rho) * Math.sin(a) * r);
    }
    g.computeVertexNormals();
    return paint(g, (P, N, i) => {
      const n = Math.abs(n3(P.x * 120, P.y * 120, P.z * 120, sd));
      if (side[i]) return mix(COL.bone, COL.blood, n > .45 ? .6 : .08);
      return mix(COL.marrow, COL.blood, .5 + .4 * n);
    });
  };
  B.tongue = () => paint(T(deform(sph(22, 14), o => { o.z *= 1 + .5 * Math.max(0, -o.z); o.y *= .5 * (1 - .3 * Math.max(0, o.z)); if (o.y > 0 && Math.abs(o.x) < .15) o.y *= .8; o.x *= 1 - .25 * Math.max(0, o.z); if (o.y > 0) o.y += .02 * Math.sin(o.z * 20); }), 0, 0, 0, 0, 0, 0, new V3(.022, .022, .04)),
    P => P.z < -.045 ? COL.blood : mix(COL.tongue, [.65, .2, .25], .25 + .25 * n3(P.x * 300, P.y * 300, P.z * 300, 1)));
  B.ear = () => {
    const lobe = paint(T(deform(sph(20, 14), o => { o.z *= .2; o.y *= 1.55; o.x *= .95; if (o.x < -.6) o.x = -.6 + (o.x + .6) * .4; }), 0, 0, 0, 0, 0, 0, .02), P => P.x < -.011 ? COL.blood : COL.skin);
    const rim = paint(T(new THREE.TorusGeometry(.016, .0035, 6, 20, Math.PI * 1.3), .002, .006, .003, 0, 0, -.9), () => mix(COL.skin, [.8, .5, .45], .3));
    const hole = paint(T(sph(8, 6), .002, -.004, .004, 0, 0, 0, new V3(.005, .006, .003)), () => [.35, .15, .12]);
    return merge([lobe, rim, hole]);
  };
  B.flesh = () => {
    // a torn lump: skin on top, a yellow fat layer under it, dark muscle below, all ragged
    const s = Math.random() * 10;
    return paint(T(deform(sph(22, 16), o => { o.multiplyScalar(1 + .35 * n3(o.x * 2.5, o.y * 2.5, o.z * 2.5, s)); if (o.y > .55) o.y = .55 + (o.y - .55) * .25; }), 0, 0, 0, 0, 0, 0, new V3(.04, .028, .034)),
      P => { const y = P.y / .028; return y > .5 ? COL.skin : y > .25 ? mix(COL.fat, COL.skin, (y - .25) * 2) : y > .05 ? COL.fat : mix(COL.muscle, COL.blood, .3 + .4 * Math.abs(n3(P.x * 200, P.y * 200, P.z * 200, s))); });
  };
  B.rib = () => {
    const shaft = paint(tube([[-.06, 0, 0], [-.02, .012, .004], [.02, .016, .006], [.055, .01, .004]], .0068, 18, 8), P => P.x > .05 ? COL.marrow : COL.bone);
    const sp = [];
    for (let i = 0; i < 4; i++) sp.push(paint(T(new THREE.ConeGeometry(.0035, .02, 5), .062 + Math.random() * .004, .01 + (i - 1.5) * .0028, .004 + (i % 2 - .5) * .004, 0, 0, -Math.PI / 2 + (i - 1.5) * .3), P => P.x > .07 ? COL.bone : COL.marrow));
    const end = paint(T(sph(8, 6), -.06, 0, 0, 0, 0, 0, .0062), () => COL.blood);
    return merge([shaft, end, ...sp]);
  };
  B.boneShard = () => {
    const sh = paint(deform(new THREE.CylinderGeometry(.013, .015, .09, 14, 6, true), o => { if (o.y > .03) o.y += .02 * Math.abs(Math.sin(Math.atan2(o.z, o.x) * 2.5 + 1)) + .008 * n3(o.x * 300, 0, o.z * 300, 4); }), P => P.y > .05 ? mix(COL.bone, COL.blood, .45) : COL.bone);
    const mar = paint(new THREE.CylinderGeometry(.0095, .0095, .088, 10), P => P.y > .035 ? COL.marrow : [.75, .55, .35]);
    const knob = paint(T(sph(14, 10), 0, -.05, 0, 0, 0, 0, new V3(.026, .02, .023)), P => P.y < -.06 ? mix(COL.bone, COL.blood, .5) : COL.bone);
    return merge([sh, mar, knob]);
  };
  B.finger = () => {
    const segs = [], L = [.024, .018, .016];
    let y = 0;
    for (let i = 0; i < 3; i++) {
      const rr = .0085 - i * .0007, cap = merge([new THREE.CylinderGeometry(rr, rr, L[i], 12, 1, true), T(sph(12, 8), 0, L[i] / 2, 0, 0, 0, 0, rr), T(sph(12, 8), 0, -L[i] / 2, 0, 0, 0, 0, rr)]);
      const g = paint(T(cap, 0, y + L[i] / 2, 0), (P) => Math.abs(P.y - (y + L[i])) < .0012 ? [.72, .5, .44] : COL.skin);
      segs.push(g); y += L[i] + .002;
    }
    const nail = paint(T(sph(10, 6), 0, y - .006, .006, 0, 0, 0, new V3(.0068, .009, .0022)), () => COL.nail);
    const stump = paint(T(sph(10, 8), 0, -.002, 0, 0, 0, 0, new V3(.0086, .004, .0086)), () => COL.muscle);
    const bone = paint(T(sph(8, 6), 0, -.0045, 0, 0, 0, 0, .0035), () => COL.bone);
    const g = merge([...segs, nail, stump, bone]);
    g.translate(0, -y / 2, 0);
    return g;
  };
  B.vertebra = () => {
    // a vertebral body, the ring behind it with the spinal cord through it, spine and side processes, a disc on top
    const body = paint(T(new THREE.CylinderGeometry(1, 1, 1, 18), 0, 0, 0, 0, 0, 0, new V3(.019, .018, .016)), P => Math.abs(P.y) > .0085 ? [.86, .74, .62] : COL.bone);
    const ring = paint(T(new THREE.TorusGeometry(.011, .0035, 7, 18), 0, 0, -.025, Math.PI / 2, 0, 0), () => COL.bone);
    const spin = paint(T(new THREE.ConeGeometry(.0055, .03, 7), 0, -.006, -.05, -Math.PI / 2 - .45, 0, 0), () => COL.bone);
    const tr = [-1, 1].map(s => paint(T(new THREE.ConeGeometry(.0045, .026, 6), s * .024, 0, -.026, 0, 0, s * Math.PI / 2), () => COL.bone));
    const cord = paint(T(new THREE.CylinderGeometry(.0068, .0068, .036, 12), 0, 0, -.025), P => Math.abs(P.y) > .015 ? COL.blood : COL.cord);
    const disc = paint(T(new THREE.CylinderGeometry(1, 1, 1, 18), 0, .0105, 0, 0, 0, 0, new V3(.018, .004, .015)), () => [.74, .82, .87]);
    return merge([body, ring, spin, ...tr, cord, disc]);
  };
  B.gut = () => paint(tube([[-.06, 0, 0], [-.03, .02, .015], [0, 0, .025], [.03, -.015, .01], [.055, .005, -.01]], t => .011 * (1 + .15 * Math.abs(Math.sin(t * 30))), 40, 10),
    P => Math.abs(P.x) > .052 ? COL.blood : mix(COL.gut, [.7, .35, .3], .3 + .3 * n3(P.x * 200, P.y * 200, P.z * 200, 2)));
  B.clot = () => { const s = Math.random() * 10; return paint(T(deform(sph(16, 12), o => o.multiplyScalar(1 + .4 * n3(o.x * 3, o.y * 3, o.z * 3, s))), 0, 0, 0, 0, 0, 0, new V3(.018, .01, .016)), () => [.28, .01, .02]); };
  B.scalp = () => {
    // a torn flap of scalp: combed hair on top, raw red underside, ragged edge
    const sd = Math.random() * 10;
    const g = deform(new THREE.PlaneGeometry(.07, .06, 14, 12), o => { const r = Math.hypot(o.x / .035, o.y / .03), k = 1 - .2 * Math.abs(n3(Math.atan2(o.y, o.x) * 3, 0, 0, sd)); o.x *= k; o.y *= k; o.z = -6 * (o.x * o.x + o.y * o.y) + .002 * n3(o.x * 90, o.y * 90, 0, 3); });
    paint(g, P => mix(COL.hair, [.25, .17, .12], .5 + .5 * Math.sin(P.x * 900 + P.y * 300)));
    const under = g.clone(); under.setIndex([...g.index.array].reverse()); under.translate(0, 0, -.0025); under.computeVertexNormals();
    paint(under, P => mix(COL.blood, COL.muscle, .4 + .4 * n3(P.x * 100, P.y * 100, 0, 7)));
    const hair = [];
    for (let i = 0; i < 70; i++) {
      const x = rnd(-.026, .026), y = rnd(-.022, .022);
      hair.push(paint(T(new THREE.ConeGeometry(.0016, .02, 4), x + .006, y, .006 - 6 * (x * x + y * y), Math.PI / 2 - .9 + rnd(-.25, .25), 0, -.5 + rnd(-.3, .3)), () => mix(COL.hair, [.3, .2, .14], Math.random() * .5)));
    }
    return merge([g, under, ...hair]);
  };
  // organs from the X-ray anatomy, as loose pieces
  const OGS = () => window.__ANATX ? __ANATX.OG : null;
  const ORGC = { heart: [.62, .1, .12], kidL: [.55, .18, .16], lungL: [.8, .5, .58], liver: [.42, .12, .09], stomach: [.85, .6, .52] };
  const capEnds = g => g;
  for (const [k, sc] of [['heart', [.045, .055, .042]], ['kidL', [.026, .045, .024]], ['lungL', [.05, .08, .055]], ['liver', [.075, .045, .055]], ['stomach', [.05, .036, .034]]]) {
    B[k] = () => { const O = OGS(); const g = (O && O[k] ? O[k] : sph(16, 12)).clone(); g.scale(sc[0], sc[1], sc[2]); const base = ORGC[k], c = g.attributes.color; return paint(g, (P, N, i) => { const s = c ? c.getX(i) : 1; return [base[0] * s, base[1] * s, base[2] * s]; }); };
  }

  const NAMES = { eyeball: 'Eyeball', molar: 'Molar', incisor: 'Front tooth', jaw: 'Jaw fragment', brainChunk: 'Brain chunk', skull: 'Skull fragment', tongue: 'Tongue', ear: 'Ear', scalp: 'Scalp with hair', flesh: 'Flesh chunk', rib: 'Broken rib', boneShard: 'Bone shard with marrow', finger: 'Finger', vertebra: 'Vertebra with cord', gut: 'Intestine piece', clot: 'Blood clot', heart: 'Heart', kidL: 'Kidney', lungL: 'Lung', liver: 'Liver', stomach: 'Stomach' };
  const GEO = {}, geo = k => GEO[k] || (GEO[k] = B[k]());
  const mat = new (THREE.MeshPhysicalMaterial || THREE.MeshStandardMaterial)({ vertexColors: true, roughness: .38, metalness: 0, clearcoat: .7, clearcoatRoughness: .25 });
  const mesh = k => { const m = new THREE.Mesh(geo(k), mat); m.castShadow = true; return m; };

  /* ---------- loose physical parts ---------- */
  const LIVE = [], MAX = () => VR.on ? 18 : 32;
  function spawn(k, at, v, src) {
    if (!B[k]) return null;
    if (LIVE.length >= MAX()) { const o = LIVE.shift(); scene.remove(o.mesh); world.removeBody(o.b); }
    const m = mesh(k), g = geo(k);
    if (!g.boundingSphere) g.computeBoundingSphere();
    const r = clamp(g.boundingSphere.radius * .55, .006, .06);
    const b = new CANNON.Body({ mass: clamp(r * r * r * 9000, .01, .9), linearDamping: .3, angularDamping: .45 });
    b.addShape(new CANNON.Sphere(r));
    b.position.set(at.x, at.y, at.z);
    b.velocity.set(v.x, v.y, v.z);
    b.angularVelocity.set(rnd(-12, 12), rnd(-12, 12), rnd(-12, 12));
    m.quaternion.setFromEuler(new THREE.Euler(rnd(0, 6), rnd(0, 6), rnd(0, 6)));
    b.quaternion.set(m.quaternion.x, m.quaternion.y, m.quaternion.z, m.quaternion.w);
    world.addBody(b);
    scene.add(m);
    const o = { b, mesh: m, t: 0, k, landed: false, src };
    b.addEventListener('collide', () => {
      if (o.landed || o.t < .06) return;
      o.landed = true;
      try { if (window.SFXR) SFXR.play(/tooth|molar|incisor|rib|bone|vertebra|skull|jaw/i.test(k) ? 'clink' : 'splat', m.position, { g: r > .02 ? .45 : .25, rate: rnd(1, 1.4), wet: .15, ref: 1.2 }); } catch (e) { }
    });
    LIVE.push(o);
    return o;
  }
  // a burst of parts from a point, thrown along dir
  function burst(list, at, dir, speed, src) {
    const D = dir ? dir.clone().normalize() : new V3(0, 1, 0);
    for (const k of list) {
      const v = D.clone().multiplyScalar(speed * rnd(.5, 1.2)).add(new V3(rnd(-1, 1), rnd(.2, 1.4), rnd(-1, 1)).multiplyScalar(speed * .35));
      spawn(k, at.clone().add(new V3(rnd(-.04, .04), rnd(-.03, .03), rnd(-.04, .04))), v, src);
    }
  }
  const pick = (arr, n) => { const o = []; for (let i = 0; i < n; i++) o.push(arr[ri(arr.length)]); return o; };

  // a head bursting
  const GP_burst = headBurst;
  headBurst = function (d, dir, W) {
    const r = GP_burst(d, dir, W);
    if (r) try {
      const h = d.P.head.b.position, at = new V3(h.x, h.y, h.z), D = dir ? new V3(dir.x, dir.y, dir.z) : new V3(0, 1, 0);
      const list = ['eyeball', ...(Math.random() < .55 ? ['eyeball'] : []), ...pick(['molar', 'incisor', 'molar'], 2 + ri(3)), ...pick(['brainChunk'], 2 + ri(2)), ...pick(['skull', 'scalp', 'skull'], 2 + ri(3))];
      if (Math.random() < .45) list.push('jaw');
      if (Math.random() < .35) list.push('tongue');
      if (Math.random() < .5) list.push('ear');
      burst(list, at, D, W && W.rc > .02 ? 5.5 : 3.6, d);
    } catch (e) { bugLog('goreParts', e); }
    return r;
  };
  // a heavy blow to the face knocks teeth out
  const GP_blunt = bluntHit;
  bluntHit = function (d, k, P, N, V, o) {
    const res = GP_blunt(d, k, P, N, V, o);
    try {
      const sp = V ? V.length() : 0, kind = o && o.kind, heavy = kind === 'sledge' || kind === 'bat' || kind === 'hammer' || kind === 'crowbar' || kind === 'stock';
      if (k === 'head' && d.P.head && !d.P.head.loose && sp > (heavy ? 4 : 7.5) && Math.random() < (heavy ? .7 : .3)) {
        const hb = d.P.head.b, mouth = new CV(), lp = new CV(0, -.045, .09);
        hb.pointToWorldFrame(lp, mouth);
        const dir = V.clone().normalize();
        burst(pick(['molar', 'incisor', 'incisor'], 1 + ri(heavy ? 3 : 2)), new V3(mouth.x, mouth.y, mouth.z), dir, 2.2, d);
        if (heavy && Math.random() < .25) burst(['eyeball'], new V3(mouth.x, mouth.y + .04, mouth.z), dir, 1.6, d);
      }
    } catch (e) { bugLog('teeth', e); }
    return res;
  };
  // an explosion next to a Push
  const GP_explode = explode;
  explode = function (C0, kind, att) {
    const r = GP_explode(C0, kind, att);
    try {
      const big = kind === 'bomb';
      for (const d of DOLLS) {
        const p = d.P.chest.b.position, dist = Math.hypot(p.x - C0.x, p.y - C0.y, p.z - C0.z);
        if (dist > (big ? 4 : 2.6)) continue;
        const k = 1 - dist / (big ? 4 : 2.6), n = Math.round((big ? 9 : 5) * k) + 1;
        const list = pick(['flesh', 'flesh', 'flesh', 'finger', 'rib', 'boneShard', 'gut', 'clot', 'clot'], n);
        if (k > .6 && Math.random() < .5) list.push('vertebra');
        const D = new V3(p.x - C0.x, p.y - C0.y + .3, p.z - C0.z);
        burst(list, new V3(p.x, p.y, p.z), D, 4 + 6 * k, d);
      }
    } catch (e) { bugLog('goreBlast', e); }
    return r;
  };
  // a shotgun at close range tears out chunks
  const GP_hit = hitDoll;
  hitDoll = function (d, obj, pt, nrm, dir, W, dist, budget) {
    const r = GP_hit(d, obj, pt, nrm, dir, W, dist, budget);
    try { if (W && W.pel > 1 && dist < 3.5 && Math.random() < .12) burst(['flesh'], new V3(pt.x, pt.y, pt.z), new V3(dir.x, dir.y, dir.z), 3, d); } catch (e) { }
    return r;
  };

  const GP_frame = frame;
  frame = function (rdt, dt) {
    GP_frame(rdt, dt);
    if (!(dt > 0) || !LIVE.length) return;
    try {
      for (const o of LIVE) {
        o.t += dt;
        const b = o.b;
        o.mesh.position.set(b.position.x, b.position.y, b.position.z);
        o.mesh.quaternion.set(b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w);
        if (o.t < 3 && Math.random() < dt * 4) { const es = EMIT_SRC; EMIT_SRC = null; emit(o.mesh.position.clone(), new V3(rnd(-.15, .15), -.2, rnd(-.15, .15)), .0025, 8e-9, 0); EMIT_SRC = es; }
      }
    } catch (e) { bugLog('goreParts', e); }
  };
  const GP_clean = cleanBlood;
  cleanBlood = function () { GP_clean(); for (const o of LIVE) { scene.remove(o.mesh); world.removeBody(o.b); } LIVE.length = 0; };

  return { B, NAMES, mesh, geo, spawn, burst, LIVE, mat };
})();
window.__GPARTS = GPARTS;
