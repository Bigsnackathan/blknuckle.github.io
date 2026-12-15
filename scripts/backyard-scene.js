// Backyard map: a small fenced yard behind a house, with a neighborhood around it.
// Embedded into the game by scripts/embed-backyard-mode.mjs.
const YARD = (() => {
  const X = 6, Z0 = -4.5, Z1 = 6;       // inside of the fences and the back wall of the house
  const meshes = [], bodies = [];
  let saved = null;

  /* ---------- geometry is merged per material to keep draw calls low on headsets ---------- */
  let buckets, materials;
  function mat(color, opts) {
    const key = color + (opts ? JSON.stringify(opts) : '');
    if (!materials[key]) {
      const o = Object.assign({ color, roughness: .92, metalness: 0 }, opts);
      materials[key] = new THREE.MeshStandardMaterial(o);
      materials[key].userData.key = key;
    }
    return materials[key];
  }
  function add(geometry, material, matrix, solid) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    if (matrix) g.applyMatrix4(matrix);
    const key = (solid ? 's' : 'd') + material.userData.key;
    (buckets[key] || (buckets[key] = { material, solid, list: [] })).list.push(g);
    if (g !== geometry) geometry.dispose();
  }
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), ONE = new V3(1, 1, 1);
  function place(x, y, z, rx, ry, rz) {
    return M.compose(new V3(x, y, z), Q.setFromEuler(E.set(rx || 0, ry || 0, rz || 0)), ONE);
  }
  // box at (x,y,z) inside an optional parent frame
  function box(material, w, h, d, x, y, z, o) {
    o = o || {};
    const m = place(x, y, z, o.rx, o.ry, o.rz).clone();
    if (o.parent) m.premultiply(o.parent);
    add(new THREE.BoxGeometry(w, h, d), material, m, o.solid);
  }
  function flush() {
    for (const key in buckets) {
      const b = buckets[key];
      let n = 0;
      for (const g of b.list) n += g.attributes.position.count;
      const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2);
      let at = 0;
      for (const g of b.list) {
        pos.set(g.attributes.position.array, at * 3);
        nor.set(g.attributes.normal.array, at * 3);
        if (g.attributes.uv) uv.set(g.attributes.uv.array, at * 2);
        at += g.attributes.position.count;
        g.dispose();
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
      geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      const mesh = new THREE.Mesh(geo, b.material);
      mesh.castShadow = mesh.receiveShadow = !!b.solid;
      scene.add(mesh);
      meshes.push(mesh);
      if (b.solid) ENV.push(mesh);
    }
  }
  // invisible physics box plus the walking obstacle
  function collide(w, h, d, x, z, top) {
    const body = new CANNON.Body({ mass: 0 });
    body.addShape(new CANNON.Box(new CV(w / 2, h / 2, d / 2)));
    body.position.set(x, h / 2, z);
    body.material = GROUNDM;
    // ragdoll parts live in collision group 2; without this mask they pass straight through
    body.collisionFilterMask = -1;
    world.addBody(body);
    bodies.push(body);
    OB.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, top: top === undefined ? h : top });
  }

  /* ---------- houses ---------- */
  function gable(w, d, rise) {
    const a = w / 2, b = d / 2;
    const P = [[-a, 0, -b], [a, 0, -b], [a, 0, b], [-a, 0, b], [-a, rise, 0], [a, rise, 0]];
    const faces = [[3, 2, 5], [3, 5, 4], [1, 0, 4], [1, 4, 5], [0, 3, 4], [2, 1, 5]];
    const v = [];
    for (const f of faces) for (const i of f) v.push(...P[i]);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    g.computeVertexNormals();
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(v.length / 3 * 2), 2));
    return g;
  }
  // A house whose front (+z in its own frame) is turned by ry.
  function house(o) {
    const H = new THREE.Matrix4().compose(new V3(o.x, 0, o.z),
      new THREE.Quaternion().setFromAxisAngle(UPV, o.ry || 0), ONE);
    const wall = mat(o.wall), trim = mat(0xf1ede4), roof = mat(o.roof, { side: THREE.DoubleSide });
    const glass = mat(0x2c4258, { roughness: .25, metalness: .35 });
    const lit = mat(0xffd98a, { emissive: 0xcf8a2a, emissiveIntensity: .75 });
    const solid = !!o.solid, P = { parent: H, solid };
    box(wall, o.w, o.h, o.d, 0, o.h / 2, 0, P);
    add(gable(o.w + .7, o.d + .9, o.rise), roof, place(0, o.h, 0).clone().premultiply(H), solid);
    box(trim, o.w + .06, .16, o.d + .06, 0, o.h - .08, 0, P);
    box(mat(0x8d8a84), o.w + .08, .35, o.d + .08, 0, .17, 0, P);
    for (const s of [-1, 1]) for (const c of [-1, 1]) box(trim, .14, o.h, .14, s * o.w / 2, o.h / 2, c * o.d / 2, P);
    box(mat(0x9b5443), .55, 1.5, .55, o.w * .27, o.h + o.rise * .75, -o.d * .12, P);
    for (let y = .55; y < o.h - .2; y += .34) box(mat(o.seam), o.w + .025, .025, o.d + .025, 0, y, 0, { parent: H });
    const win = (x, y, z, ry, on) => {
      const F = { parent: H.clone().multiply(place(x, y, z, 0, ry, 0).clone()), solid };
      box(trim, 1.12, 1.12, .07, 0, 0, 0, F);
      box(on ? lit : glass, .94, .94, .03, 0, 0, .045, F);
      box(trim, .05, .94, .02, 0, 0, .066, F);
      box(trim, .94, .05, .02, 0, 0, .066, F);
      box(trim, 1.24, .09, .17, 0, -.6, .03, F);
    };
    const xs = o.w > 8 ? [-3.5, -1.2, 1.2, 3.5] : [-o.w * .28, o.w * .28];
    xs.forEach((x, i) => {
      win(x, o.h - 1.25, o.d / 2 + .02, 0, (i + o.lit) % 3 === 0);
      if (!o.main) win(x, o.h - 1.25, -o.d / 2 - .02, Math.PI, (i + o.lit) % 2 === 0);
    });
    for (const s of [-1, 1]) win(s * (o.w / 2 + .02), o.h - 1.25, 0, s * Math.PI / 2, o.lit % 2 === 0);
    if (!o.main) {
      box(mat(o.door), .95, 2.05, .09, 0, 1.03, o.d / 2 + .03, P);
      box(trim, 1.2, .12, .2, 0, 2.14, o.d / 2 + .05, P);
      box(mat(0xd9b45a, { metalness: .7, roughness: .35 }), .07, .07, .07, .3, 1.02, o.d / 2 + .11, P);
      win(-o.w * .28, 1.35, o.d / 2 + .02, 0, o.lit % 2 === 1);
      win(o.w * .28, 1.35, o.d / 2 + .02, 0, false);
      win(o.w * .2, 1.35, -o.d / 2 - .02, Math.PI, false);
    }
    return H;
  }

  // our house: its back wall closes the north side of the yard
  function mainHouse() {
    house({ x: 0, z: Z0 - 3, w: 10.6, d: 6, h: 5.1, rise: 1.9, wall: 0xc9b694, seam: 0xb29f7e, roof: 0x5a3b33, door: 0x34506b, lit: 0, solid: true, main: true });
    const trim = mat(0xf1ede4), glass = mat(0x223548, { roughness: .2, metalness: .4 }), wood = mat(0x9a6c43), S = { solid: true };
    // sliding glass door out to the deck
    box(trim, 2.34, 2.3, .08, -.6, 1.29, Z0 + .03, S);
    for (const s of [-1, 1]) box(glass, 1.04, 2.08, .04, -.6 + s * .55, 1.23, Z0 + .08, S);
    box(mat(0xbfc4c8, { metalness: .7, roughness: .3 }), .04, .5, .05, -.5, 1.2, Z0 + .13, S);
    // kitchen windows
    for (const x of [2.6, -3.6]) {
      box(trim, 1.3, 1.15, .07, x, 1.55, Z0 + .03, S);
      box(mat(0xffd98a, { emissive: 0xcf8a2a, emissiveIntensity: .75 }), 1.1, .95, .03, x, 1.55, Z0 + .07, S);
      box(trim, .05, .95, .02, x, 1.55, Z0 + .095, S);
    }
    // deck, step, awning
    for (let i = 0; i < 16; i++) box(i % 2 ? wood : mat(0x8c5f39), .39, .12, 1.4, -2.93 + i * .39, .08, Z0 + .7, S);
    collide(6.25, .14, 1.4, 0, Z0 + .7);
    box(mat(0x6e4a2c), 2.2, .07, .35, -.6, .035, Z0 + 1.57, S);
    box(mat(0x5a3b33), 6.4, .09, 1.6, 0, 2.95, Z0 + .72, { rx: .16, solid: true });
    for (const x of [-3.05, 3.05]) {
      box(trim, .13, 2.85, .13, x, 1.42, Z0 + 1.34, S);
      collide(.14, 2.85, .14, x, Z0 + 1.34);
    }
    // porch light and downspout
    box(mat(0x2b2b2e), .14, .26, .1, .85, 2.1, Z0 + .05, S);
    box(mat(0xfff0c2, { emissive: 0xffc65c, emissiveIntensity: 1 }), .09, .14, .08, .85, 2.08, Z0 + .12);
    box(trim, .09, 5, .09, 5.18, 2.5, Z0 + .1, S);
  }

  /* ---------- fences ---------- */
  function fenceRun(x0, z0, x1, z1, height, solid) {
    const len = Math.hypot(x1 - x0, z1 - z0), n = Math.round(len / .2);
    const ry = -Math.atan2(z1 - z0, x1 - x0);
    const F = place((x0 + x1) / 2, 0, (z0 + z1) / 2, 0, ry, 0).clone();
    const a = mat(0xa9784a), b = mat(0x99693f), dark = mat(0x73502f);
    for (let i = 0; i < n; i++) {
      const x = -len / 2 + (i + .5) * len / n, h = height + (i % 3) * .012;
      box(i % 4 === 1 ? b : a, len / n - .012, h, .035, x, h / 2 + .03, 0, { parent: F, solid });
    }
    for (const y of [.35, height - .25]) box(dark, len, .09, .09, 0, y, 0, { parent: F, solid });
    for (let x = -len / 2; x <= len / 2 + .01; x += len / Math.max(1, Math.round(len / 2.2))) {
      box(dark, .12, height + .14, .12, x, (height + .14) / 2, 0, { parent: F, solid });
    }
  }

  function yardFences() {
    const h = 1.6;
    fenceRun(-X, Z0, -X, Z1, h, true);
    fenceRun(X, Z0, X, Z1, h, true);
    fenceRun(-X, Z1, X, Z1, h, true);
    fenceRun(-X, Z0, -5.3, Z0, h, true);
    fenceRun(5.3, Z0, X, Z0, h, true);
    // colliders match the fence height, so nothing can come to rest on thin air above it
    const fh = h + .14;
    collide(.2, fh, Z1 - Z0 + .2, -X - .06, (Z0 + Z1) / 2);
    collide(.2, fh, Z1 - Z0 + .2, X + .06, (Z0 + Z1) / 2);
    collide(X * 2 + .2, fh, .2, 0, Z1 + .06);
    for (const s of [-1, 1]) collide(.7, fh, .2, s * 5.65, Z0 - .06);
    collide(10.6, 5, .3, 0, Z0 - .15);
    // back gate
    box(mat(0x2b2b2e), .08, .3, .05, 2.45, 1, Z1 - .05);
    for (const x of [1.55, 2.65]) box(mat(0x5b3d24), .12, 1.85, .14, x, .92, Z1 - .03, { solid: true });
  }

  /* ---------- yard props ---------- */
  function tree(x, z, s, solid) {
    add(new THREE.CylinderGeometry(.13 * s, .2 * s, 2.2 * s, 8), mat(0x5d412a), place(x, 1.1 * s, z), solid);
    const leaves = [mat(0x47723a, { flatShading: true }), mat(0x5a8842, { flatShading: true })];
    [[0, 2.7, 0, 1], [.55, 2.35, .2, .7], [-.5, 2.4, -.25, .72], [.05, 3.3, -.1, .68]].forEach((p, i) => {
      add(new THREE.IcosahedronGeometry(p[3] * s, 1), leaves[i % 2], place(x + p[0] * s, p[1] * s, z + p[2] * s), solid);
    });
  }

  function props() {
    const S = { solid: true };
    const steel = mat(0x26282c, { metalness: .55, roughness: .4 }), white = mat(0xe9e6de);
    // grill
    add(new THREE.CylinderGeometry(.3, .3, .72, 14), steel, place(-2.45, 1.02, Z0 + .55, 0, 0, Math.PI / 2), true);
    for (const x of [-2.7, -2.2]) for (const z of [.38, .72]) box(steel, .05, .75, .05, x, .5, Z0 + z, S);
    box(mat(0x9a6c43), .28, .05, .4, -1.9, .98, Z0 + .55, S);
    collide(1, 1.3, .62, -2.35, Z0 + .55);
    // patio table and chairs
    add(new THREE.CylinderGeometry(.42, .42, .05, 18), white, place(2.25, .86, Z0 + .72), true);
    add(new THREE.CylinderGeometry(.04, .06, .72, 8), white, place(2.25, .49, Z0 + .72), true);
    collide(.84, .9, .84, 2.25, Z0 + .72);
    for (const s of [-1, 1]) {
      const x = 2.25 + s * .66;
      box(white, .42, .05, .42, x, .58, Z0 + .72, S);
      box(white, .05, .5, .42, x + s * .19, .85, Z0 + .72, S);
      for (const a of [-.17, .17]) for (const b of [-.17, .17]) box(white, .04, .43, .04, x + a, .35, Z0 + .72 + b, S);
      collide(.42, .6, .42, x, Z0 + .72);
      collide(.06, 1.1, .42, x + s * .19, Z0 + .72);
    }
    // shed
    const red = mat(0x8f3f34), dark = mat(0x3c3a3a, { side: THREE.DoubleSide });
    box(red, 1.6, 1.9, 1.4, -5.15, .95, 5.25, S);
    add(gable(1.85, 1.65, .55), dark, place(-5.15, 1.9, 5.25), true);
    box(white, .72, 1.6, .05, -5.15, .82, 4.53, S);
    box(red, .62, 1.5, .03, -5.15, .82, 4.5, S);
    collide(1.6, 2.4, 1.4, -5.15, 5.25);
    // trees, bushes, flower bed
    tree(5.15, 5.1, 1.05, true);
    collide(.4, 2.4, .4, 5.15, 5.1);
    const bush = mat(0x3f6b35, { flatShading: true });
    for (const [x, z, r] of [[5.62, -2.6, .42], [5.66, -1.9, .34], [-5.64, -3.4, .38], [-5.62, -2.6, .46], [-5.68, -1.75, .3]]) {
      add(new THREE.IcosahedronGeometry(r, 1), bush, place(x, r * .7, z), true);
    }
    for (let i = 0; i < 22; i++) {
      const c = [0xe35d6a, 0xf2c14e, 0xb678d6, 0xf4f1ea][i % 4];
      box(mat(c), .07, .07, .07, 5.72 + (i % 3) * .07, .2 + (i % 5) * .02, -1 + i * .11);
      box(mat(0x3f6b35), .02, .2, .02, 5.72 + (i % 3) * .07, .1, -1 + i * .11);
    }
    // stepping stones from the deck
    for (let i = 0; i < 4; i++) {
      add(new THREE.CylinderGeometry(.3, .32, .035, 9), mat(0x93958d), place(-.6 + (i % 2) * .18, .022, Z0 + 2.15 + i * .72), false);
    }
    // old tire, cooler, trash cans, a ball
    add(new THREE.TorusGeometry(.27, .11, 8, 18), mat(0x1c1c1e), place(-5.55, .11, .6, Math.PI / 2, 0, 0), true);
    box(mat(0x2f6f9f), .6, .34, .38, 5.5, .18, 2.3, S);
    box(white, .62, .07, .4, 5.5, .39, 2.3, S);
    for (const z of [3.2, 3.85]) {
      add(new THREE.CylinderGeometry(.26, .22, .8, 12), mat(0x4b5660, { metalness: .4 }), place(-5.58, .4, z), true);
      add(new THREE.CylinderGeometry(.29, .29, .06, 12), mat(0x3a434b), place(-5.58, .83, z), true);
    }
    collide(.6, .9, 1.25, -5.58, 3.52);
    add(new THREE.IcosahedronGeometry(.13, 2), mat(0xe8743b), place(4.2, .13, 4.3), true);
    // string lights from the awning to poles at the back fence
    const bulb = mat(0xfff2c8, { emissive: 0xffcf6e, emissiveIntensity: 1 });
    for (const s of [-1, 1]) {
      box(steel, .07, 2.9, .07, s * 5.85, 1.45, 5.82, S);
      for (let i = 0; i <= 22; i++) {
        const t = i / 22, x = s * (3.05 + 2.8 * t), z = Z0 + 1.4 + (5.82 - Z0 - 1.4) * t, y = 2.88 - Math.sin(t * Math.PI) * .32;
        add(new THREE.SphereGeometry(.035, 6, 5), bulb, place(x, y, z), false);
      }
    }
  }

  /* ---------- the neighborhood ---------- */
  function neighborhood() {
    const looks = [
      { wall: 0x8fa9b8, seam: 0x7d97a6, roof: 0x3f4550, door: 0x7a2f2f },
      { wall: 0xd8d2c4, seam: 0xc4beb0, roof: 0x6b3a32, door: 0x2f4f3a },
      { wall: 0xa8b58c, seam: 0x94a178, roof: 0x4a4038, door: 0x5a3b28 },
      { wall: 0xd9a066, seam: 0xc28c55, roof: 0x4c3f4f, door: 0x274a63 },
      { wall: 0xb9766a, seam: 0xa6655a, roof: 0x3b3f46, door: 0xe9e2d2 }
    ];
    const lots = [
      [-12, -6, Math.PI / 2], [-12.5, 3.5, Math.PI / 2], [12, -5.5, -Math.PI / 2], [12.5, 4.2, -Math.PI / 2],
      [-7, 14.5, Math.PI], [3.5, 15, Math.PI], [13.5, 14, Math.PI], [-16, 14, Math.PI],
      [-12, -19, 0], [-1, -20, 0], [10.5, -19.5, 0]
    ];
    lots.forEach(([x, z, ry], i) => {
      house(Object.assign({ x, z, ry, w: 6.2 + i % 3 * .5, d: 5.2, h: i % 4 === 1 ? 3.3 : 4.7, rise: 1.5 + i % 2 * .4, lit: i }, looks[i % looks.length]));
    });
    // property lines between the neighbors
    fenceRun(-X, Z1, -X, 11, 1.4, false);
    fenceRun(X, Z1, X, 11, 1.4, false);
    fenceRun(-9, Z0, -X, Z0, 1.4, false);
    fenceRun(X, Z0, 9, Z0, 1.4, false);
    fenceRun(-9, .2, -X, .2, 1.4, false);
    fenceRun(X, 0, 9, 0, 1.4, false);
    // street in front of the houses, driveways and the neighbors' trees
    box(mat(0x3c3f44), 60, .02, 4, 0, .004, -14.2);
    for (let x = -28; x < 29; x += 3) box(mat(0xe8d47a), 1.4, .022, .12, x, .006, -14.2);
    for (const x of [-8.6, 7.8]) box(mat(0x9b9c98), 2.4, .024, 7.6, x, .006, -8.4);
    box(mat(0x2f6fb3, { metalness: .35, roughness: .4 }), 1.7, .6, 3.6, -8.6, .62, -8.6);
    box(mat(0x223548, { metalness: .4, roughness: .2 }), 1.55, .5, 1.8, -8.6, 1.15, -8.8);
    for (const x of [-9.4, -7.8]) for (const z of [-9.8, -7.4]) {
      add(new THREE.CylinderGeometry(.33, .33, .22, 12), mat(0x161618), place(x, .33, z, 0, 0, Math.PI / 2), false);
    }
    for (const [x, z, s] of [[-8, 8.6, 1.25], [8.4, 9.2, 1.1], [-8.6, -1.6, .95], [8.3, 1.9, 1], [0, 10, .9], [-18, 2, 1.4], [18, -2, 1.3], [-6, -15.8, 1], [5.5, -16, 1.1], [19, 10, 1.3], [-20, -10, 1.3]]) {
      tree(x, z, s, false);
    }
    // street lamps
    for (const x of [-6.5, 6.5]) {
      box(mat(0x2b2f35), .1, 3.8, .1, x, 1.9, -12);
      box(mat(0xfff0c2, { emissive: 0xffc65c, emissiveIntensity: 1 }), .3, .14, .3, x, 3.85, -12);
    }
  }

  /* ---------- ground, sky, light ---------- */
  function grassTexture(size, ring) {
    const c = mkCanvas(size, size), g = c.getContext('2d'), R = rng(7);
    g.fillStyle = '#54813b';
    g.fillRect(0, 0, size, size);
    if (ring) {
      for (let y = 0; y < 14; y += 2) {
        g.fillStyle = 'rgba(190,220,120,.07)';
        g.fillRect(0, y * size / 14, size, size / 14);
      }
    }
    for (let i = 0; i < size * 14; i++) {
      g.fillStyle = ['rgba(176,214,110,.28)', 'rgba(24,62,22,.26)', 'rgba(120,168,66,.3)', 'rgba(150,140,70,.16)'][i % 4];
      g.fillRect(R() * size, R() * size, 1 + R() * 2, 2 + R() * 5);
    }
    if (ring) {
      // worn dirt where the fights happen
      const cx = size / 2, cy = size * (1.4 - Z0) / (Z1 - Z0), px = size / (X * 2);
      const soil = g.createRadialGradient(cx, cy, 0, cx, cy, 2.5 * px);
      soil.addColorStop(0, 'rgba(132,104,68,.85)');
      soil.addColorStop(.65, 'rgba(128,105,66,.5)');
      soil.addColorStop(1, 'rgba(128,105,66,0)');
      g.fillStyle = soil;
      g.fillRect(0, 0, size, size);
      for (let i = 0; i < 1400; i++) {
        const a = R() * TAU, r = Math.sqrt(R()) * 2 * px;
        g.fillStyle = R() < .5 ? 'rgba(70,50,30,.35)' : 'rgba(190,165,115,.3)';
        g.fillRect(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 2, 2);
      }
      g.strokeStyle = 'rgba(240,236,220,.38)';
      g.lineWidth = 5;
      g.setLineDash([22, 12]);
      g.beginPath();
      g.arc(cx, cy, 2.55 * px, 0, TAU);
      g.stroke();
    }
    const t = new THREE.CanvasTexture(c);
    t.anisotropy = ANI;
    return t;
  }

  function ground() {
    const lawn = new THREE.Mesh(new THREE.PlaneGeometry(X * 2, Z1 - Z0),
      new THREE.MeshStandardMaterial({ map: grassTexture(1024, true), roughness: 1 }));
    lawn.rotation.x = -Math.PI / 2;
    lawn.position.set(0, .001, (Z0 + Z1) / 2); // under the blood layer (6 mm), or blood vanishes into the grass
    lawn.receiveShadow = true;
    const outer = grassTexture(256, false);
    outer.wrapS = outer.wrapT = THREE.RepeatWrapping;
    outer.repeat.set(16, 16);
    const field = new THREE.Mesh(new THREE.PlaneGeometry(90, 90),
      new THREE.MeshStandardMaterial({ map: outer, color: 0xc9d4b8, roughness: 1 }));
    field.rotation.x = -Math.PI / 2;
    field.position.y = -.025; // well apart from the lawn so the two never flicker
    for (const m of [lawn, field]) { scene.add(m); meshes.push(m); ENV.push(m); }
  }

  function sky() {
    // the camera's far plane is 80 m: a bigger dome gets a hole cut in it as you walk off centre
    const g = new THREE.SphereGeometry(55, 24, 16), p = g.attributes.position, col = [];
    const top = new THREE.Color(0x3f6fb5), mid = new THREE.Color(0x9cc3e8), low = new THREE.Color(0xf6c99a), c = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      const h = clamp(p.getY(i) / 55, 0, 1);
      if (h < .18) c.copy(low).lerp(mid, h / .18);
      else c.copy(mid).lerp(top, clamp((h - .18) / .6, 0, 1));
      col.push(c.r, c.g, c.b);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    const dome = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, depthWrite: false }));
    dome.renderOrder = -1;
    scene.add(dome);
    meshes.push(dome);
  }

  function lights() {
    const sun = scene.children.find(o => o.isDirectionalLight), hemi = scene.children.find(o => o.isHemisphereLight);
    const cam2 = sun.shadow.camera;
    saved.light = {
      sun, hemi, sunColor: sun.color.getHex(), sunI: sun.intensity, sunPos: sun.position.clone(),
      hemiColor: hemi.color.getHex(), ground: hemi.groundColor.getHex(), hemiI: hemi.intensity,
      shadow: [cam2.left, cam2.right, cam2.top, cam2.bottom]
    };
    sun.color.setHex(0xffd7a3);
    sun.intensity = .8;
    sun.position.set(8, 11, 6);
    hemi.color.setHex(0xcfe0ff);
    hemi.groundColor.setHex(0x6b6a44);
    hemi.intensity = .68;
    Object.assign(cam2, { left: -10, right: 10, top: 10, bottom: -10 });
    cam2.updateProjectionMatrix();
  }

  function restoreLights() {
    const L = saved.light, cam2 = L.sun.shadow.camera;
    L.sun.color.setHex(L.sunColor);
    L.sun.intensity = L.sunI;
    L.sun.position.copy(L.sunPos);
    L.hemi.color.setHex(L.hemiColor);
    L.hemi.groundColor.setHex(L.ground);
    L.hemi.intensity = L.hemiI;
    Object.assign(cam2, { left: L.shadow[0], right: L.shadow[1], top: L.shadow[2], bottom: L.shadow[3] });
    cam2.updateProjectionMatrix();
  }

  // the pathfinding grid was computed for the test chamber; rebuild it for whatever is loaded
  function navGrid() {
    for (let j = 0; j < NG.n; j++) for (let i = 0; i < NG.n; i++) {
      NG.b[j * NG.n + i] = dollBlocked(NG.o + (i + .5) * NG.cs, NG.o + (j + .5) * NG.cs, 0) ? 1 : 0;
    }
  }

  const outside = (x, z, m) => Math.abs(x) > X - m || z < Z0 + m || z > Z1 - m;

  return {
    active: false,
    outside,
    meshes,
    enter() {
      if (this.active) return;
      saved = {
        env: ENV.slice(), ob: OB.slice(), covers: COVERS.slice(),
        bodies: world.bodies.filter(b => b !== groundBody && b.type === CANNON.Body.STATIC),
        hidden: [], background: scene.background
      };
      for (const b of saved.bodies) world.removeBody(b);
      const env = new Set(saved.env);
      for (const o of scene.children) {
        if (!o.isMesh) continue;
        const list = Array.isArray(o.material) ? o.material : [o.material];
        if (env.has(o) || list.some(m => m === MAT.light || m === MAT.orange || m && SIGN.t && m.map === SIGN.t)) {
          saved.hidden.push([o, o.visible]);
          o.visible = false;
        }
      }
      ENV.length = OB.length = COVERS.length = 0;
      this.active = true;
      buckets = {};
      materials = {};
      ground();
      sky();
      mainHouse();
      yardFences();
      props();
      neighborhood();
      flush();
      lights();
      scene.background = new THREE.Color(0x9cc3e8);
      navGrid();
    },
    exit() {
      if (!this.active) return;
      this.active = false;
      for (const b of bodies) world.removeBody(b);
      const used = new Set();
      for (const mesh of meshes) {
        scene.remove(mesh);
        mesh.geometry.dispose();
        used.add(mesh.material);
      }
      for (const m of used) {
        if (m.map) m.map.dispose();
        m.dispose();
      }
      meshes.length = bodies.length = 0;
      for (const b of saved.bodies) world.addBody(b);
      ENV.length = OB.length = COVERS.length = 0;
      ENV.push(...saved.env);
      OB.push(...saved.ob);
      COVERS.push(...saved.covers);
      for (const [o, visible] of saved.hidden) o.visible = visible;
      restoreLights();
      scene.background = saved.background;
      saved = null;
      navGrid();
    }
  };
})();
