/* ===== Detailed anatomy for the X-ray =====
   Replaces the simple X-ray skeleton and the ball-shaped organs with sculpted ones:
   - a skull with cranium, brow, orbits, cheekbones, nasal opening, upper and lower teeth and a jaw;
   - vertebrae with spinous and transverse processes and discs, twelve pairs of ribs with costal cartilage,
     a sternum, collarbones and shoulder blades, an open pelvis (iliac wings, sacrum, pubic ring, sockets),
     hand bones (carpals, five metacarpals, finger bones) and foot bones (heel, talus, metatarsals, toes);
   - a folded brain with two hemispheres and a cerebellum, a heart with its apex, lungs with a flat inner face
     and the heart notch, a wedge-shaped liver, a J-shaped stomach, bean kidneys, a coiled small intestine
     with the colon framing it, plus trachea with rings and bronchi, oesophagus, pancreas, gallbladder, eyes.
   In X-ray the skin turns into glass: almost clear in the middle, glowing blue at the edges.
   Organs keep their ids, so damage marking (markOrgan) and organ hits work as before.
   Embedded by scripts/embed-backyard-mode.mjs. */
const ANATX = (() => {
  const v = (x, y, z) => new V3(x, y, z);
  const C = {
    bone: new THREE.Color(0xeee6d2), dark: new THREE.Color(0x2a2224), cart: new THREE.Color(0xbfd6de),
    disc: new THREE.Color(0x8fa9bd), tooth: new THREE.Color(0xfbf8ee), art: new THREE.Color(0xc4262d),
    vein: new THREE.Color(0x3a55c0), cord: new THREE.Color(0xf2d24c)
  };
  const ID = new THREE.Matrix4();

  /* ---------- small geometry kit (all in standing-pose world coordinates) ---------- */
  const items = {};
  PD.forEach(d => items[d.n] = []);
  const add = (p, g, col, m) => items[p].push([g, m || ID, col]);
  const mat = (c, q, s) => new THREE.Matrix4().compose(c, q || new Q4(), s || v(1, 1, 1));
  function ell(p, c, r, col, ws, hs) { add(p, new THREE.SphereGeometry(1, ws || 10, hs || 7), col, mat(v(...c), null, v(...r))); }
  function rod(p, a, b, r, col, seg) {
    const A = v(...a), B = v(...b), D = new V3().subVectors(B, A), L = D.length();
    add(p, new THREE.CylinderGeometry(r, r, 1, seg || 6, 1), col, mat(A.clone().add(B).multiplyScalar(.5), new Q4().setFromUnitVectors(UPV, D.normalize()), v(1, L, 1)));
    ell(p, a, [r, r, r], col, 6, 4); ell(p, b, [r, r, r], col, 6, 4);
  }
  // a tube through points with a radius that can vary along it
  function tube(p, pts, r, col, seg, rs) {
    const curve = new THREE.CatmullRomCurve3(pts.map(a => v(...a)));
    const n = seg || 16, R = rs || 6, pos = [], nor = [], idx = [];
    const fr = curve.computeFrenetFrames(n, false);
    for (let i = 0; i <= n; i++) {
      const t = i / n, P = curve.getPointAt(t), N = fr.normals[i], B = fr.binormals[i], rr = typeof r === 'function' ? r(t) : r;
      for (let j = 0; j <= R; j++) {
        const a = j / R * Math.PI * 2, cx = Math.cos(a), sy = Math.sin(a);
        const nx = cx * N.x + sy * B.x, ny = cx * N.y + sy * B.y, nz = cx * N.z + sy * B.z;
        pos.push(P.x + nx * rr, P.y + ny * rr, P.z + nz * rr); nor.push(nx, ny, nz);
      }
    }
    for (let i = 0; i < n; i++) for (let j = 0; j < R; j++) {
      const a = i * (R + 1) + j, b = a + R + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setIndex(idx);
    add(p, g, col);
    return g;
  }
  function torus(p, c, r, t, col, q) { add(p, new THREE.TorusGeometry(r, t, 5, 14), col, mat(v(...c), q || new Q4().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0)))); }

  /* ---------- skull ---------- */
  {
    const H = 'head';
    // cranium: rounder at the back, flatter on the temples
    const g = new THREE.SphereGeometry(1, 30, 22), pa = g.attributes.position;
    for (let i = 0; i < pa.count; i++) {
      let x = pa.getX(i), y = pa.getY(i), z = pa.getZ(i);
      if (y < .1) x *= .9 + .1 * (y + 1) / 1.1;                          // temples
      if (z > .3 && y < -.1) { y = -.1 + (y + .1) * .45; }                // face side sits higher; jaw does the rest
      if (y < -.55) y = -.55 - (y + .55) * .3;                           // flat skull base
      pa.setXYZ(i, x, y, z);
    }
    g.computeVertexNormals();
    add(H, g, C.bone, mat(v(0, 1.637, -.01), null, v(.083, .093, .097)));
    ell(H, [0, 1.587, .048], [.056, .036, .044], C.bone, 14, 9);        // maxilla and cheeks
    ell(H, [0, 1.647, .074], [.054, .011, .018], C.bone, 14, 6);         // brow ridge
    for (const s of [-1, 1]) {
      ell(H, [s * .03, 1.626, .084], [.019, .017, .012], C.dark, 12, 8);   // orbit
      tube(H, [[s * .052, 1.607, .062], [s * .07, 1.605, .035], [s * .074, 1.6, .005]], .0065, C.bone, 6, 5); // cheekbone arch
      ell(H, [s * .045, 1.6, .066], [.012, .01, .01], C.bone, 8, 6);
    }
    ell(H, [0, 1.598, .092], [.009, .014, .006], C.dark, 8, 6);          // nasal opening
    ell(H, [0, 1.613, .096], [.006, .009, .006], C.bone, 6, 5);          // nasal bones
    // teeth: two arches of 14
    for (const [y, ry] of [[1.567, .0075], [1.553, .007]]) for (let i = 0; i < 14; i++) {
      const a = (i / 13 - .5) * 2.5, x = Math.sin(a) * .032, z = .044 + Math.cos(a) * .04, w = Math.abs(a) > .8 ? .0058 : .0042;
      add(H, new THREE.BoxGeometry(w, ry * 2, .006), C.tooth, mat(v(x, y, z), new Q4().setFromEuler(new THREE.Euler(0, a, 0))));
    }
    // jaw: ramus up to the joint in front of the ear, body round to the chin
    tube(H, [[-.058, 1.603, .004], [-.056, 1.565, .006], [-.046, 1.541, .03], [-.024, 1.533, .07], [0, 1.53, .086], [.024, 1.533, .07], [.046, 1.541, .03], [.056, 1.565, .006], [.058, 1.603, .004]], t => .0085 + .003 * Math.sin(t * Math.PI), C.bone, 26, 7);
    ell(H, [0, 1.532, .084], [.017, .011, .009], C.bone, 8, 6);          // chin
    ell(H, [0, 1.507, .035], [.014, .005, .008], C.bone, 6, 4);          // hyoid
    // neck: cervical vertebrae with processes and discs
    for (let i = 0; i < 5; i++) {
      const y = 1.476 + i * .017;
      ell(H, [0, y, -.035], [.018, .0065, .016], C.bone, 10, 6);
      rod(H, [0, y, -.045], [0, y - .004, -.066], .0042, C.bone, 5);
      for (const s of [-1, 1]) rod(H, [s * .012, y, -.04], [s * .028, y, -.042], .0035, C.bone, 5);
      if (i < 4) ell(H, [0, y + .0085, -.035], [.016, .0022, .014], C.disc, 8, 4);
    }
    rod(H, [0, 1.555, -.048], [0, 1.47, -.055], .004, C.cord);
    for (const s of [-1, 1]) {
      tube(H, [[s * .022, 1.47, .018], [s * .024, 1.51, .014], [s * .026, 1.545, .02], [s * .03, 1.575, .03]], .0045, C.art, 8, 5);
      tube(H, [[s * .04, 1.47, .005], [s * .038, 1.51, 0], [s * .042, 1.55, -.005]], .005, C.vein, 8, 5);
    }
  }

  /* ---------- chest: thoracic spine, ribs, sternum, shoulder girdle, great vessels ---------- */
  {
    const P = 'chest';
    for (let i = 0; i < 12; i++) {
      const y = 1.212 + i * .0215;
      ell(P, [0, y, -.075], [.02, .0085, .018], C.bone, 10, 6);
      rod(P, [0, y + .002, -.09], [0, y - .01, -.106], .0045, C.bone, 5);
      for (const s of [-1, 1]) rod(P, [s * .01, y + .002, -.08], [s * .032, y + .004, -.088], .004, C.bone, 5);
      ell(P, [0, y + .0108, -.075], [.018, .0024, .016], C.disc, 8, 4);
    }
    rod(P, [0, 1.47, -.092], [0, 1.21, -.09], .0042, C.cord);
    // 12 pairs: 1–7 reach the sternum through cartilage, 8–10 join the cartilage above, 11–12 float
    for (let i = 0; i < 12; i++) {
      const y = 1.45 - i * .0225, w = .8 + .24 * Math.sin(Math.PI * (i + 1.5) / 12), fl = i >= 10;
      for (const s of [-1, 1]) {
        const bone = [[s * .024, y, -.083], [s * .075 * w, y + .002, -.09], [s * .125 * w, y - .008, -.055], [s * .148 * w, y - .02, -.005], [s * .138 * w, y - .034, .042]];
        if (!fl) bone.push([s * .1 * w, y - .045, .072]);
        else bone.splice(4, 1);
        tube(P, bone, .0052, C.bone, 16, 5);
        if (fl) continue;
        const end = bone[bone.length - 1];
        const to = i < 7 ? [s * .016, 1.43 - i * .024, .092] : [s * (.06 - (i - 7) * .004) * w, 1.25 - (i - 7) * .01, .088];
        tube(P, [end, [(end[0] + to[0]) / 2, (end[1] + to[1]) / 2 - .008, .088], to], .0045, C.cart, 6, 5);
      }
    }
    // sternum: manubrium, body, xiphoid
    ell(P, [0, 1.44, .09], [.026, .02, .007], C.bone, 10, 6);
    add(P, new THREE.BoxGeometry(.024, .13, .01), C.bone, mat(v(0, 1.355, .093)));
    ell(P, [0, 1.282, .09], [.009, .016, .004], C.cart, 8, 5);
    for (const s of [-1, 1]) {
      tube(P, [[s * .02, 1.452, .085], [s * .07, 1.465, .07], [s * .12, 1.468, .045], [s * .172, 1.468, .006]], .0075, C.bone, 12, 6); // collarbone
      // shoulder blade: a thin triangle with a spine and the socket
      const sh = new THREE.BufferGeometry(), a = [s * .07, 1.42, -.095], b = [s * .155, 1.43, -.07], c = [s * .085, 1.28, -.095];
      sh.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, a[0], a[1], a[2] - .006, b[0], b[1], b[2] - .006, c[0], c[1], c[2] - .006], 3));
      sh.setIndex(s > 0 ? [0, 1, 2, 3, 5, 4, 0, 3, 1, 1, 3, 4, 1, 4, 2, 2, 4, 5, 2, 5, 0, 0, 5, 3] : [0, 2, 1, 3, 4, 5, 0, 1, 3, 1, 4, 3, 1, 2, 4, 2, 5, 4, 2, 0, 5, 0, 3, 5]);
      sh.computeVertexNormals();
      add(P, sh, C.bone);
      tube(P, [[s * .08, 1.405, -.1], [s * .12, 1.42, -.1], [s * .165, 1.445, -.075]], .005, C.bone, 6, 5);
      ell(P, [s * .163, 1.425, -.06], [.012, .016, .012], C.bone, 8, 6);
      // pulmonary vessels into each lung
      tube(P, [[.01 * s, 1.33, .02], [s * .045, 1.345, .005], [s * .075, 1.35, -.005]], .0055, C.vein, 8, 5);
      tube(P, [[-.005, 1.36, .025], [s * .04, 1.36, .012], [s * .07, 1.365, 0]], .0048, C.art, 8, 5);
    }
    // aortic arch with its three branches, the venae cavae
    tube(P, [[.008, 1.3, .035], [.012, 1.385, .02], [.02, 1.415, -.01], [.018, 1.39, -.045], [.014, 1.3, -.05], [.012, 1.21, -.048]], .011, C.art, 24, 8);
    rod(P, [.0, 1.41, .01], [-.018, 1.47, .016], .005, C.art);
    rod(P, [.016, 1.418, -.005], [.022, 1.47, .016], .0045, C.art);
    rod(P, [.026, 1.41, -.02], [.06, 1.44, -.01], .0045, C.art);
    rod(P, [-.025, 1.4, 0], [-.025, 1.27, .008], .0105, C.vein);
  }

  /* ---------- belly: lumbar spine, vessels ---------- */
  {
    const P = 'belly';
    for (let i = 0; i < 5; i++) {
      const y = 1.02 + i * .04;
      ell(P, [0, y, -.07], [.026, .014, .021], C.bone, 12, 7);
      rod(P, [0, y, -.088], [0, y - .006, -.108], .006, C.bone, 5);
      for (const s of [-1, 1]) rod(P, [s * .015, y + .003, -.076], [s * .05, y + .004, -.08], .0045, C.bone, 5);
      ell(P, [0, y + .0195, -.07], [.024, .005, .02], C.disc, 10, 5);
    }
    rod(P, [0, 1.205, -.09], [0, 1.03, -.088], .004, C.cord);
    rod(P, [.012, 1.205, -.048], [.01, 1.0, -.04], .009, C.art);
    rod(P, [-.02, 1.205, -.035], [-.02, 1.0, -.035], .01, C.vein);
    for (const s of [-1, 1]) {
      rod(P, [.01, 1.1, -.045], [s * .055, 1.1, -.055], .0042, C.art);
      rod(P, [-.02, 1.095, -.038], [s * .055, 1.093, -.05], .0045, C.vein);
      tube(P, [[s * .058, 1.08, -.05], [s * .05, 1.0, -.03], [s * .04, .95, -.01]], .0022, C.cord, 8, 4); // ureter
    }
  }

  /* ---------- pelvis ---------- */
  {
    const P = 'pelvis';
    for (const s of [-1, 1]) {
      // iliac wing: an open, curved plate
      const g = new THREE.SphereGeometry(1, 12, 8, s > 0 ? -.3 : Math.PI - 1.3, 1.6, .5, 1.25);
      add(P, g, C.bone, mat(v(s * .055, .965, -.02), null, v(.075, .075, .06)));
      add(P, g.clone(), C.bone, mat(v(s * .055, .965, -.022), null, v(.07, .07, .055)));
      tube(P, [[s * .03, 1.03, -.06], [s * .1, 1.035, -.03], [s * .13, 1.0, .02], [s * .118, .975, .045]], .006, C.bone, 12, 5); // crest
      tube(P, [[s * .11, .955, .03], [s * .1, .91, .04], [s * .072, .885, .055], [s * .015, .885, .062]], .009, C.bone, 10, 6); // pubic arm
      tube(P, [[s * .1, .92, -.01], [s * .085, .86, -.02], [s * .06, .855, .02], [s * .03, .88, .055]], .008, C.bone, 10, 6);  // ischium
      ell(P, [s * .093, .885, .005], [.024, .024, .024], C.dark, 10, 7);        // socket
      ell(P, [s * .092, .882, .004], [.021, .021, .021], C.bone, 12, 8);        // femoral head
      rod(P, [s * .092, .882, .004], [s * .105, .84, .0], .011, C.bone, 8);       // neck
      tube(P, [[.01, 1.0, -.04], [s * .04, .95, -.02], [s * .07, .89, .02]], .006, C.art, 8, 5);
      tube(P, [[-.02, 1.0, -.035], [s * .045, .95, -.018], [s * .08, .89, .012]], .0065, C.vein, 8, 5);
    }
    ell(P, [0, .885, .06], [.01, .018, .008], C.cart, 6, 5);                   // symphysis
    // sacrum and tail bone
    const sg = new THREE.ConeGeometry(.05, .11, 10, 1);
    add(P, sg, C.bone, mat(v(0, .945, -.07), new Q4().setFromEuler(new THREE.Euler(Math.PI - .35, 0, 0)), v(1, 1, .45)));
    for (let i = 0; i < 3; i++) ell(P, [0, .885 - i * .011, -.065 + i * .006], [.008 - i * .0015, .005, .006], C.bone, 6, 4);
  }

  /* ---------- arms: forearm bones, wrist, hand ---------- */
  for (const [sd, s] of [['L', -1], ['R', 1]]) {
    const U = 'ua' + sd, L = 'la' + sd;
    tube(U, [[s * .216, 1.39, .016], [s * .22, 1.28, .02], [s * .222, 1.18, .018]], .0035, C.art, 8, 5);
    tube(U, [[s * .25, 1.39, -.012], [s * .25, 1.28, -.012], [s * .248, 1.18, -.01]], .004, C.vein, 8, 5);
    rod(L, [s * .246, 1.125, -.01], [s * .246, .9, -.006], .0055, C.bone, 6);                 // ulna (radius is the separate breakable bone)
    tube(L, [[s * .226, 1.12, .012], [s * .228, 1.0, .014], [s * .23, .9, .012]], .0025, C.art, 8, 4);
    for (let k = 0; k < 8; k++) ell(L, [s * (.233 + (k % 2) * .006), .878 - Math.floor(k / 2) * .006, -.012 + (k % 4) * .008], [.0045, .004, .0045], C.bone, 6, 4); // carpals
    for (let k = 0; k < 4; k++) {
      const z = -.016 + k * .0105, x = s * .236, len = [.026, .03, .029, .025][k];
      rod(L, [x, .864, z], [x, .864 - .055, z * 1.15], .0032, C.bone, 5);
      let y = .864 - .058;
      for (const ph of [len * .5, len * .32, len * .22]) { rod(L, [x, y - .002, z * 1.18], [x, y - ph, z * 1.2], .0026, C.bone, 5); y -= ph + .004; }
    }
    rod(L, [s * .232, .87, .02], [s * .228, .842, .036], .0034, C.bone, 5);                      // thumb
    rod(L, [s * .228, .838, .038], [s * .226, .816, .046], .0028, C.bone, 5);
    rod(L, [s * .226, .812, .047], [s * .225, .797, .051], .0024, C.bone, 5);
  }

  /* ---------- legs: fibula, kneecap, foot ---------- */
  for (const [sd, s] of [['L', -1], ['R', 1]]) {
    const U = 'ul' + sd, L = 'll' + sd;
    tube(U, [[s * .07, .865, .032], [s * .075, .7, .02], [s * .08, .56, .008]], .0045, C.art, 8, 5);
    tube(U, [[s * .085, .865, .036], [s * .09, .7, .024], [s * .092, .56, .012]], .005, C.vein, 8, 5);
    ell(L, [s * .09, .49, .05], [.019, .021, .009], C.bone, 10, 7);                            // kneecap
    rod(L, [s * .109, .45, -.012], [s * .107, .08, -.01], .0055, C.bone, 6);                   // fibula
    tube(L, [[s * .08, .45, -.02], [s * .083, .25, -.022], [s * .085, .1, -.025]], .003, C.art, 8, 4);
    ell(L, [s * .09, .03, -.022], [.018, .02, .032], C.bone, 10, 7);                           // heel
    ell(L, [s * .09, .06, .005], [.016, .013, .02], C.bone, 10, 7);                            // talus
    for (let k = 0; k < 5; k++) ell(L, [s * (.074 + k * .008), .04, .028], [.0045, .006, .008], C.bone, 6, 4);
    for (let k = 0; k < 5; k++) {
      const x = s * (.07 + k * .009), r = k === 0 ? .0045 : .0032;
      rod(L, [x, .038, .04], [x, .022, .105], r, C.bone, 5);
      rod(L, [x, .021, .11], [x, .017, .132 - k * .004], r * .85, C.bone, 5);
    }
  }

  // build the merged skeleton per body part (same format the core uses), then swap it in
  const NEW = {};
  for (const def of PD) {
    const T = new THREE.Matrix4().makeTranslation(-def.c[0], -def.c[1], -def.c[2]);
    NEW[def.n] = mergeGeo(items[def.n].map(([g, m, col]) => [g, new THREE.Matrix4().multiplyMatrices(T, m), col]));
  }

  /* ---------- organs, each in the unit sphere the core scales by its radii ---------- */
  const shade = (g, f) => {
    const p = g.attributes.position, col = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { const k = f(p.getX(i), p.getY(i), p.getZ(i)); col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = k; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return g;
  };
  const sph = (w, h) => new THREE.SphereGeometry(1, w || 32, h || 22);
  const deform = (g, f) => { const p = g.attributes.position, o = new V3(); for (let i = 0; i < p.count; i++) { o.set(p.getX(i), p.getY(i), p.getZ(i)); f(o); p.setXYZ(i, o.x, o.y, o.z); } g.computeVertexNormals(); return g; };
  const fold = (x, y, z) => Math.sin(x * 9.1 + Math.sin(y * 6.3) * 2) * Math.sin(y * 8.3 + Math.sin(z * 7.7) * 2) * Math.sin(z * 9.7 + Math.sin(x * 5.9) * 2);
  const OG = {};
  // brain: two folded hemispheres, a split down the middle, the cerebellum below the back
  OG.brain = (() => {
    const g = deform(sph(56, 40), o => {
      const f = fold(o.x * 1.2, o.y * 1.2, o.z * 1.2), mid = Math.exp(-(o.x * o.x) / .004) * (o.y > -.2 ? 1 : 0);
      o.multiplyScalar(1 + .055 * f - .16 * mid);
      if (o.y < -.35) o.y = -.35 + (o.y + .35) * .55;
      if (o.z < -.45 && o.y < -.1) o.multiplyScalar(.86);
    });
    shade(g, (x, y, z) => .78 + .26 * fold(x * 1.2, y * 1.2, z * 1.2));
    const cb = deform(new THREE.SphereGeometry(1, 24, 16), o => { o.y *= 1 + .05 * Math.sin(o.y * 40); });
    cb.applyMatrix4(mat(v(0, -.52, -.6), null, v(.55, .3, .34)));
    shade(cb, (x, y) => .7 + .2 * Math.sin(y * 70));
    return mergeShaded([g, cb]);
  })();
  OG.heart = (() => {
    const g = deform(sph(28, 20), o => {
      const t = (1 - o.y) / 2;                       // 0 at the base, 1 at the apex
      o.x *= 1 - .55 * t * t; o.z *= 1 - .5 * t * t;
      if (o.y > .55) { o.x *= 1.12; o.z *= .92; }    // the atria are wider and flatter
      o.applyAxisAngle(v(0, 0, 1), .45).applyAxisAngle(v(1, 0, 0), -.25);
    });
    return shade(g, (x, y, z) => .82 + .12 * Math.sin(x * 11 + y * 5) + (Math.abs(Math.sin(x * 4 - y * 7)) < .06 ? -.35 : 0));
  })();
  // side s: the lung sits at +x (s=1) or -x (s=-1); its inner face is flat, and the left one has the heart notch
  const lung = s => {
    const g = deform(sph(30, 24), o => {
      const t = (o.y + 1) / 2;
      o.x *= .55 + .45 * Math.sin(Math.min(1, t * 1.25) * Math.PI / 2 + .25); o.z *= .6 + .4 * Math.sin(Math.min(1, t * 1.2) * Math.PI / 2 + .3);
      if (o.x * s < -.3) o.x = -.3 * s + (o.x + .3 * s) * .15;
      if (o.y < -.55) o.y = -.55 + (o.y + .55) * .35 - .25 * (1 - o.x * o.x - o.z * o.z) * .2;
      if (s > 0 && o.x < .1 && o.y < .1 && o.z > .1) o.x += .25 * Math.min(1, (o.z - .1) * 3) * Math.min(1, (.1 - o.y) * 3);
    });
    return shade(g, (x, y, z) => .8 + .14 * fold(x * 2, y * 2, z * 2) + (Math.abs(y + .2 - .5 * x * s) < .035 ? -.3 : 0));
  };
  OG.lungL = lung(1); OG.lungR = lung(-1);
  OG.liver = shade(deform(sph(28, 20), o => {
    const t = (o.x + 1) / 2;                            // thick on the body's right (-x), thin to the left
    o.y *= 1.05 - .7 * t; if (o.y < -.2) o.y = -.2 + (o.y + .2) * .35;
    o.z *= 1 - .3 * t; o.x = o.x * 1.05 - .05;
  }), (x, y, z) => .85 + .1 * Math.sin(x * 6 + z * 4));
  OG.spleen = shade(deform(sph(18, 14), o => { o.x *= .6; o.z += .35 * (1 - o.y * o.y) * .6; }), () => .9);
  OG.stomach = (() => {
    const pts = [[-.1, .8, -.2], [.45, .75, -.1], [.7, .25, .05], [.55, -.35, .25], [.05, -.6, .4], [-.45, -.45, .3], [-.75, -.1, .25]].map(a => v(...a));
    const curve = new THREE.CatmullRomCurve3(pts), g = new THREE.TubeGeometry(curve, 40, 1, 16, false), p = g.attributes.position;
    const tmp = new V3();
    for (let i = 0; i < p.count; i++) {
      const ring = Math.floor(i / 17), t = ring / 40, c = curve.getPointAt(t), r = .45 * (1 - .65 * Math.pow(t, 1.6)) + .07 * Math.sin(t * Math.PI);
      tmp.set(p.getX(i), p.getY(i), p.getZ(i)).sub(c).normalize().multiplyScalar(r).add(c);
      p.setXYZ(i, tmp.x, tmp.y, tmp.z);
    }
    g.computeVertexNormals();
    // close both ends
    const e0 = new THREE.SphereGeometry(1, 16, 12); e0.scale(.43, .43, .43); e0.translate(...pts[0].toArray());
    const e1 = new THREE.SphereGeometry(1, 12, 8); e1.scale(.13, .13, .13); e1.translate(...pts[pts.length - 1].toArray());
    const sh = q => shade(q, (x, y) => .85 + .12 * Math.sin(y * 30 + x * 9));
    return mergeShaded([sh(g), sh(e0), sh(e1)]);
  })();
  const kidney = s => shade(deform(sph(22, 16), o => {
    const m = Math.max(0, -o.x * s), k = Math.exp(-(o.y * o.y) / .12) * m;
    o.x += s * .55 * k; o.x *= .78; o.z *= .75;
  }), (x, y, z) => .85 + .1 * Math.sin(y * 9));
  OG.kidL = kidney(1); OG.kidR = kidney(-1);
  OG.bladder = shade(deform(sph(18, 14), o => { if (o.y > .2) o.y = .2 + (o.y - .2) * .6; }), () => .95);
  // small intestine: one long tube folded back and forth inside the belly
  OG.bowel = (() => {
    const pts = [];
    for (let row = 0; row < 6; row++) {
      const y = .75 - row * .3;
      for (let k = 0; k <= 8; k++) {
        const u = row % 2 ? 1 - k / 8 : k / 8, x = -.82 + u * 1.64, z = .25 * Math.sin(u * Math.PI * 4 + row) + .2 * Math.cos(row * 1.7);
        pts.push(v(x * (1 - .15 * Math.abs(y)), y + .12 * Math.sin(u * Math.PI * 3 + row * 2), z));
      }
    }
    const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 260, .14, 8, false);
    return shade(g, (x, y, z) => .82 + .15 * Math.sin(x * 23 + y * 17 + z * 13));
  })();
  OG.bowel2 = OG.bowel;
  function mergeShaded(list) {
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
  // organ colours are now multiplied by the shading above
  for (const k in ORGM) { ORGM[k].vertexColors = true; ORGM[k].roughness = .32; ORGM[k].needsUpdate = true; }
  for (const k in ORGD) { ORGD[k].vertexColors = true; ORGD[k].needsUpdate = true; }
  const COLON = new THREE.MeshStandardMaterial({ color: 0xdca581, roughness: .4, vertexColors: true });

  /* ---------- organs the core does not track (shown in X-ray only) ---------- */
  const EXTRA = (() => {
    const M = c => new THREE.MeshStandardMaterial({ color: c, roughness: .4, vertexColors: true });
    const list = [];
    const put = (part, g, m, c) => list.push({ part, g, m, c });
    // colon: up the body's right side, across under the stomach, down the left, haustra bulges
    {
      const pts = [[-.085, .96, .03], [-.095, 1.05, .04], [-.09, 1.13, .05], [-.04, 1.145, .07], [.04, 1.14, .07], [.095, 1.12, .05], [.1, 1.04, .04], [.09, .97, .035], [.04, .94, .02]].map(a => v(...a));
      const curve = new THREE.CatmullRomCurve3(pts), g = new THREE.TubeGeometry(curve, 90, 1, 10, false), p = g.attributes.position, tmp = new V3();
      for (let i = 0; i < p.count; i++) {
        const ring = Math.floor(i / 11), t = ring / 90, c = curve.getPointAt(t), r = .015 * (1 + .18 * Math.abs(Math.sin(t * 60)));
        tmp.set(p.getX(i), p.getY(i), p.getZ(i)).sub(c).normalize().multiplyScalar(r).add(c); p.setXYZ(i, tmp.x, tmp.y, tmp.z);
      }
      g.computeVertexNormals();
      put('belly', shade(g, (x, y, z) => .8 + .2 * Math.sin((x + y) * 160)), COLON, [0, 0, 0]);
    }
    // trachea with cartilage rings, splitting into the two bronchi
    {
      const parts = [];
      const tr = new THREE.CylinderGeometry(.0105, .0105, .13, 12, 1, true); tr.translate(0, 1.415, .03); parts.push(tr);
      for (let i = 0; i < 9; i++) { const t = new THREE.TorusGeometry(.011, .0022, 4, 12); t.rotateX(Math.PI / 2); t.translate(0, 1.36 + i * .013, .03); parts.push(t); }
      for (const s of [-1, 1]) { const b = new THREE.CylinderGeometry(.0072, .0072, .06, 8, 1, true); b.rotateZ(-s * .9); b.translate(s * .025, 1.335, .02); parts.push(b); }
      put('chest', mergeShaded(parts.map(g => shade(g, () => .95))), M(0xd9c9c0), [0, 0, 0]);
    }
    put('chest', shade((() => { const g = new THREE.CylinderGeometry(.0075, .0075, .26, 8, 1, true); g.translate(.004, 1.33, -.035); return g; })(), () => .9), M(0xc98f86), [0, 0, 0]); // oesophagus
    put('belly', shade(deform(new THREE.SphereGeometry(1, 18, 10), o => { o.y += .25 * o.x * o.x; }), () => .95), M(0xe5c07a), [.01, 1.12, -.012, .07, .014, .016]); // pancreas
    put('belly', shade(new THREE.SphereGeometry(1, 12, 9), () => 1), M(0x5f8a3a), [-.05, 1.13, .062, .012, .02, .012]);   // gallbladder
    for (const s of [-1, 1]) {
      put('head', shade(new THREE.SphereGeometry(1, 14, 10), (x, y, z) => z > .8 ? .15 : z > .7 ? .5 : 1), M(0xf4f1ea), [s * .03, 1.626, .083, .0125, .0125, .0125]);   // eye
    }
    return list;
  })();

  /* ---------- swapping it into the dolls ---------- */
  const OLD = Object.assign({}, STATIC);
  function upgrade(d) {
    if (!d || !d.P || d.__anx || !d.org) return;
    d.__anx = true;
    for (const def of PD) {
      const P = d.P[def.n];
      if (P && P.xb && (P.xb.geometry === OLD[def.n] || P.xb.geometry === STATIC[def.n])) P.xb.geometry = NEW[def.n];
    }
    for (const id in d.org) {
      const m = d.org[id];
      if (!OG[id] || m.userData.cut) continue;
      m.geometry = OG[id];
      if (id === 'bowel' || id === 'bowel2') { const el = ANAT.find(e => e.id === id); m.scale.set(el.r[0] * .95, el.r[1] * .95, el.r[2] * .95); }
    }
    for (const x of EXTRA) {
      const def = PDM[x.part], P = d.P[x.part];
      if (!P || !P.g) continue;
      const m = new THREE.Mesh(x.g, x.m);
      if (x.c.length === 6) { m.position.set(x.c[0] - def.c[0], x.c[1] - def.c[1], x.c[2] - def.c[2]); m.scale.set(x.c[3], x.c[4], x.c[5]); }
      else m.position.set(-def.c[0], -def.c[1], -def.c[2]);
      m.userData.anx = 1;
      xrAdd(d, P, m);
    }
  }
  for (const k in NEW) STATIC[k] = NEW[k];
  const AX_build = buildAnatomy;
  buildAnatomy = function (d) { AX_build(d); try { upgrade(d); } catch (e) { bugLog('anatomy', e); } };
  for (const d of DOLLS) try { upgrade(d); } catch (e) { bugLog('anatomy', e); }

  /* ---------- X-ray look ---------- */
  XBONE.emissive = new THREE.Color(0x15140f); XBONE.roughness = .45; XBONE.needsUpdate = true;
  const XSK = new Map();
  function glass(m0) {
    let m = XSK.get(m0);
    if (m) return m;
    m = new THREE.MeshStandardMaterial({ color: 0x9fd8ff, transparent: true, depthWrite: false, roughness: .3 });
    m.skinning = !!m0.skinning; m.morphTargets = !!m0.morphTargets;
    m.onBeforeCompile = sh => {
      sh.fragmentShader = sh.fragmentShader.replace('#include <dithering_fragment>',
        '#include <dithering_fragment>\n{float fr=pow(1.0-abs(dot(normalize(normal),normalize(vViewPosition))),2.4);gl_FragColor=vec4(mix(vec3(.18,.42,.62),vec3(.62,.9,1.),fr),.035+.5*fr);}');
    };
    XSK.set(m0, m);
    return m;
  }
  function look(d) {
    const s = d.skin;
    if (!s) return;
    const on = XR.on;
    const xr = new Set(d.xr || []), list = [];
    if (s.root) s.root.traverse(o => { if (o.isMesh && !xr.has(o) && o !== s.line && !o.userData.anx) list.push(o); });
    for (const k in s.meshes || {}) if (s.meshes[k] && s.meshes[k].isMesh && !list.includes(s.meshes[k])) list.push(s.meshes[k]);
    for (const o of list) {
      if (s.line && o.parent === s.line) continue;
      if (on) { if (!o.userData.mx0) o.userData.mx0 = o.material; o.material = Array.isArray(o.userData.mx0) ? o.userData.mx0.map(glass) : glass(o.userData.mx0); }
      else if (o.userData.mx0) { o.material = o.userData.mx0; o.userData.mx0 = null; }
    }
    if (s.line && s.line.isObject3D) s.line.visible = !on;
  }
  const AX_xr = xrDoll;
  xrDoll = function (d) { AX_xr(d); try { look(d); } catch (e) { bugLog('xrLook', e); } };
  if (XR.on) for (const d of DOLLS) xrDoll(d);

  return { NEW, OG, EXTRA, upgrade, glass };
})();
window.__ANATX = ANATX;
