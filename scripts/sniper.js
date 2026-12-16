// Sniper rifle: bolt-action .308 on a black aluminium chassis with a tan adjustable stock, free-float M-LOK
// handguard, fluted barrel, ported brake, folding bipod and a 5-round detachable magazine.
// It shares the rifle slot with the rifle and the Draco (magazine out, insert, work the bolt, two-hand hold),
// and carries the optics system for every gun:
//   - the 6x scope is a real magnified sight: a second camera on the scope's axis renders into the eyepiece,
//     with a mil-dot reticle on top, in 2D and in the headset;
//   - the red dot is parallax-free: the dot is drawn where the sight's line meets the glass, as seen from
//     your eye, so it sits on the target from any head position;
//   - bullets from a gun with an optic go exactly where the reticle or dot sits (the bore is zeroed to the sight).
// In 2D, hold the right mouse button (or Z) with a scope or red dot to aim down the sight.
// Embedded by scripts/embed-backyard-mode.mjs after draco.js.
const SNIPER = (() => {
  const E = g7env();
  const K = akMats();
  const std = (color, roughness, metalness, extra) => g7im(Object.assign({ color, roughness, metalness, envMap: E, envMapIntensity: .5 }, extra || {}));
  const ANOD = std(0x17181b, .5, .55), DARK = std(0x0c0d0f, .7, .3), STEEL = std(0x202226, .32, .8), RUB = std(0x101113, .9, 0);
  const TAN = std(0x9a8461, .72, .08), SCOPE = std(0x141518, .58, .35), KNURL = std(0x2b2d31, .45, .6);
  const GLASS_OBJ = new THREE.MeshStandardMaterial({ color: 0x1b2a3a, roughness: .05, metalness: .9, envMap: E, envMapIntensity: 1.2 });
  const BRASS = std(0xb08a3e, .3, .85);
  const COLORS = { Tan: 0x9a8461, Black: 0x1e1f22, Olive: 0x55603d, Grey: 0x6d7176, White: 0xd9dbdd };

  const box = (g, m, x0, x1, y0, y1, z0, z1) => akBox(g, m, x0, x1, y0, y1, z0, z1);
  const cylZ = (g, m, r, z0, z1, y, x, seg) => akCylZ(g, m, r, z0, z1, y || 0, x || 0, seg || 20);
  // a turned profile [[r, z], ...] built from frustums (z in any order)
  const lathe = (g, P, m, seg, y) => {
    const pts = P.slice().sort((a, b) => a[1] - b[1]);
    for (let i = 0; i < pts.length - 1; i++) {
      const [r0, z0] = pts[i], [r1, z1] = pts[i + 1];
      if (z1 - z0 < 1e-5) continue;
      const me = g7mesh(g7cyl(r1, r0, z1 - z0, seg || 24), m, 0, y || 0, (z0 + z1) / 2);
      me.rotation.x = Math.PI / 2; g.add(me);
    }
  };
  // a side profile [[z, y], ...] extruded across x
  function slab(g, m, pts, w, holes) {
    const sh = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1])));
    for (const h of holes || []) sh.holes.push(new THREE.Path(h.map(p => new THREE.Vector2(p[0], p[1]))));
    const geo = new THREE.ExtrudeGeometry(sh, { depth: w, bevelEnabled: true, bevelThickness: .002, bevelSize: .002, bevelSegments: 1, curveSegments: 6 });
    geo.translate(0, 0, -w / 2);
    geo.rotateY(-Math.PI / 2); // shape x -> model z, extrusion -> across x
    const me = g7mesh(geo, m);
    g.add(me);
    return me;
  }

  /* ---------- 5-round AICS-style magazine ---------- */
  function sniperMag() {
    const M = G7M(), g = new THREE.Group();
    box(g, ANOD, -.0115, .0115, -.066, 0, -.034, .034);
    for (const sx of [-1, 1]) box(g, DARK, sx * .0117 - .0006, sx * .0117 + .0006, -.058, -.012, -.026, .026);
    box(g, RUB, -.0135, .0135, -.075, -.066, -.037, .037);
    box(g, DARK, -.006, .006, -.003, .001, .028, .034);
    const top = new THREE.Group();
    const c = akCart(M); c.scale.setScalar(1.3); c.position.set(.0022, .003, -.006); top.add(c);
    top.traverse(o => { o.userData.keep = true; });
    g.add(top);
    g.userData.top = top;
    g7merge(g);
    g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.raycast = () => { }; } });
    return g;
  }

  /* ---------- the rifle, in the same space as the AK model (bore on y = 0, forward = -z) ---------- */
  function build() {
    const g = new THREE.Group(), bolt = new THREE.Group(), handle = new THREE.Group(), scope = new THREE.Group(), bipod = new THREE.Group();
    g.add(bolt, scope, bipod);
    const stockParts = [];
    // round action and its bolt
    cylZ(g, STEEL, .0158, -.04, .19, .003);
    box(g, DARK, .0128, .0162, -.006, .012, .055, .125); // ejection port
    cylZ(bolt, STEEL, .0094, .06, .2, .003, .003);
    handle.position.set(0, .003, .178);
    bolt.add(handle);
    {
      const arm = g7mesh(g7cyl(.0042, .0042, .042, 10), STEEL, .025, -.006, 0);
      arm.rotation.z = Math.PI / 2 + .38;
      handle.add(arm);
      const knob = g7mesh(new THREE.SphereGeometry(.0095, 16, 12), RUB, .047, -.015, 0);
      handle.add(knob);
    }
    // chassis: receiver bed, magazine well, trigger guard, pistol grip
    box(g, ANOD, -.0195, .0195, -.034, -.006, -.045, .21);
    slab(g, ANOD, [[.03, -.034], [.13, -.034], [.13, -.068], [.035, -.068], [.026, -.05]], .04);
    box(g, ANOD, -.0205, .0205, -.012, -.004, -.045, .21);
    box(g, ANOD, -.004, .004, -.064, -.058, .135, .2);
    slab(g, ANOD, [[.13, -.034], [.205, -.034], [.205, -.062], [.196, -.062], [.196, -.04], [.138, -.04], [.138, -.064], [.13, -.064]], .009);
    const trg = new THREE.Group(); trg.position.set(0, -.036, .168); g.add(trg);
    const pad = new THREE.Object3D(); g.add(pad); // the AK code turns a magazine paddle; this rifle has none
    trg.add(g7mesh(new THREE.BoxGeometry(.004, .02, .005), STEEL, 0, -.01, 0));
    box(g, ANOD, -.004, .004, -.018, -.006, .2, .215); // safety
    {
      const grip = new THREE.Group(); grip.position.set(0, -.034, .21); grip.rotation.x = -.32; g.add(grip);
      slab(grip, RUB, [[-.002, 0], [.04, 0], [.046, -.02], [.05, -.1], [.044, -.108], [.012, -.108], [.004, -.09], [.006, -.07], [-.002, -.06], [.004, -.045], [-.002, -.03]], .03);
      for (let i = 0; i < 6; i++) box(grip, DARK, -.0158, .0158, -.022 - i * .013, -.016 - i * .013, .016, .038);
    }
    // stock: tan skeleton with an adjustable cheek riser and black butt pad
    box(g, ANOD, -.016, .016, -.03, .012, .205, .27);
    stockParts.push(slab(g, TAN, [[.265, .034], [.52, .034], [.535, .045], [.552, .045], [.552, -.085], [.53, -.085], [.5, -.068], [.36, -.068], [.3, -.03], [.265, -.03]], .034,
      [[[.33, .006], [.49, .006], [.49, -.04], [.375, -.04]]]));
    stockParts.push(slab(g, TAN, [[.31, .034], [.46, .034], [.46, .064], [.44, .07], [.33, .07], [.31, .06]], .03));
    for (const z of [.355, .415]) {
      const k = g7mesh(g7cyl(.007, .007, .006, 14), ANOD, .019, .046, z); k.rotation.z = Math.PI / 2; g.add(k);
      box(g, DARK, .017, .019, .036, .056, z - .003, z + .003);
    }
    box(g, RUB, -.019, .019, -.092, .05, .552, .574);
    box(g, ANOD, -.012, .012, -.075, -.06, .455, .51); // monopod
    { const k = g7mesh(g7cyl(.008, .008, .012, 14), KNURL, 0, -.08, .482); g.add(k); }
    // free-float M-LOK handguard with a full-length top rail
    {
      const hg = g7mesh(g7cyl(.026, .026, .37, 8), ANOD, 0, -.003, -.225);
      hg.rotation.x = Math.PI / 2; hg.rotation.y = Math.PI / 8;
      g.add(hg);
      for (const sx of [-1, 1]) for (let i = 0; i < 7; i++) box(g, DARK, sx * .0236 - .0008, sx * .0236 + .0008, -.01, .002, -.07 - i * .045, -.095 - i * .045);
      for (let i = 0; i < 7; i++) box(g, DARK, -.007, .007, -.0275, -.0255, -.07 - i * .045, -.095 - i * .045);
    }
    box(g, ANOD, -.0085, .0085, .016, .028, -.41, .2);
    for (let z = .19; z > -.41; z -= .02) box(g, ANOD, -.0105, .0105, .024, .03, z - .006, z);
    // fluted barrel and a three-port brake
    lathe(g, [[.0092, -.41], [.0088, -.55], [.0082, -.7]], STEEL, 18, 0);
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * TAU, f = g7mesh(new THREE.BoxGeometry(.002, .002, .23), DARK, Math.cos(a) * .0083, Math.sin(a) * .0083, -.555);
      g.add(f);
    }
    const brake = new THREE.Group(); g.add(brake);
    cylZ(brake, STEEL, .0125, -.755, -.7, 0, 0, 16);
    for (const sx of [-1, 1]) for (const z of [-.717, -.729, -.741]) box(brake, DARK, sx * .0115 - .002, sx * .0115 + .002, -.0065, .0065, z - .0045, z + .0045);
    cylZ(brake, DARK, .0046, -.7555, -.75, 0, 0, 10);
    // folding bipod under the front of the handguard
    {
      box(bipod, ANOD, -.012, .012, -.042, -.028, -.345, -.315);
      const legs = [];
      for (const sx of [-1, 1]) {
        const leg = new THREE.Group(); leg.position.set(sx * .011, -.044, -.33); bipod.add(leg);
        const up = g7mesh(g7cyl(.0045, .0045, .16, 10), ANOD, 0, -.08, 0); leg.add(up);
        const lo = g7mesh(g7cyl(.0034, .0034, .09, 10), STEEL, 0, -.18, 0); leg.add(lo);
        const ft = g7mesh(new THREE.SphereGeometry(.0065, 10, 8), RUB, 0, -.226, 0); leg.add(ft);
        legs.push({ leg, sx });
      }
      bipod.userData.legs = legs;
    }
    // 6x scope: objective bell, turrets, ocular with the eyepiece the scope camera draws into
    const AY = .068, OBJ = -.215, OCU = .232;
    scope.position.y = 0;
    for (const z of [-.04, .11]) {
      box(scope, ANOD, -.011, .011, .028, .048, z - .009, z + .009);
      const ring = g7mesh(new THREE.TorusGeometry(.0158, .0034, 8, 24), ANOD, 0, AY, z);
      ring.scale.z = 2.4; scope.add(ring);
    }
    cylZ(scope, SCOPE, .0138, -.085, .15, AY, 0, 24);
    lathe(scope, [[.0138, -.085], [.0175, -.11], [.0232, -.135], [.0236, OBJ]], SCOPE, 28, AY);
    cylZ(scope, KNURL, .0244, OBJ - .004, OBJ + .012, AY, 0, 28);
    { const L = g7mesh(new THREE.CircleGeometry(.0218, 28), GLASS_OBJ, 0, AY, OBJ - .0042); L.rotation.y = Math.PI; scope.add(L); }
    lathe(scope, [[.0138, .15], [.0168, .175], [.0192, .19], [.0192, OCU - .004]], SCOPE, 28, AY);
    cylZ(scope, RUB, .0204, OCU - .02, OCU + .006, AY, 0, 28);
    cylZ(scope, KNURL, .0175, .005, .045, AY, 0, 24);
    { const t = g7mesh(g7cyl(.0125, .0125, .024, 22), KNURL, 0, AY + .026, .024); scope.add(t); box(scope, DARK, -.0125, .0125, AY + .037, AY + .039, .023, .025); }
    { const t = g7mesh(g7cyl(.011, .011, .02, 22), KNURL, .026, AY, .024); t.rotation.z = Math.PI / 2; scope.add(t); }
    { const t = g7mesh(g7cyl(.012, .012, .018, 22), KNURL, -.025, AY, .024); t.rotation.z = Math.PI / 2; scope.add(t); }
    { const t = g7mesh(new THREE.BoxGeometry(.004, .016, .006), ANOD, .014, AY - .016, OCU - .03); t.rotation.z = -.4; scope.add(t); }
    // the eyepiece: a live picture while you look through it, dark glass otherwise
    const eye = new THREE.Mesh(new THREE.CircleGeometry(.0186, 40), new THREE.MeshBasicMaterial({ color: 0x0a0d12 }));
    eye.position.set(0, AY, OCU + .0068);
    eye.userData.keep = true;
    scope.add(eye);
    const ret = new THREE.Mesh(new THREE.CircleGeometry(.0186, 40), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, map: reticleTex() }));
    ret.position.set(0, AY, OCU + .007); ret.renderOrder = 4; ret.userData.keep = true;
    scope.add(ret);
    const view = new THREE.Object3D(); view.position.set(0, AY, OBJ - .01); scope.add(view);

    // moving and optional parts are merged on their own and kept out of the body's merge
    const own = [handle, bolt, scope, brake, ...bipod.userData.legs.map(L => L.leg), bipod];
    for (const p of own) {
      for (const c of p.children.filter(c => !c.isMesh)) c.parent.remove(c), p.userData.sub = (p.userData.sub || []).concat(c);
      g7merge(p);
      for (const c of p.userData.sub || []) p.add(c);
      delete p.userData.sub;
      p.traverse(o => { if (o.isMesh) o.userData.keep = true; });
    }
    g7merge(g);
    g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.raycast = () => { }; } });
    eye.castShadow = ret.castShadow = false;
    g.userData = {
      bolt, handle, trg, pad, scope, bipod, brake, eye, ret, view, AY, OCU,
      stock: [], muz: new V3(0, 0, -.755), ej: new V3(.018, .006, .09), ch: new V3(.047, -.012, .178),
      pg: new V3(0, -.08, .222), fore: new V3(0, -.01, -.2)
    };
    // the stock pieces were merged; find them again by material for recolouring
    g.traverse(o => { if (o.isMesh && o.material === TAN) g.userData.stock.push(o); });
    return g;
  }

  // mil-dot duplex reticle with a fine red centre and a soft vignette at the edge of the eyepiece
  function reticleTex() {
    const S = 512, c = mkCanvas(S, S), x = c.getContext('2d'), m = S / 2;
    x.clearRect(0, 0, S, S);
    const vg = x.createRadialGradient(m, m, m * .78, m, m, m);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.95)');
    x.fillStyle = vg; x.fillRect(0, 0, S, S);
    x.fillStyle = '#060606';
    const thick = 9, gap = m * .42;
    x.fillRect(0, m - thick / 2, m - gap, thick); x.fillRect(m + gap, m - thick / 2, m - gap, thick);
    x.fillRect(m - thick / 2, m + gap, thick, m - gap); x.fillRect(m - thick / 2, 0, thick, m - gap);
    x.fillRect(m - gap, m - 1, gap * 2, 2); x.fillRect(m - 1, m - gap, 2, gap * 2);
    const step = gap / 5;
    for (let i = 1; i < 5; i++) for (const s of [-1, 1]) {
      x.beginPath(); x.arc(m + s * i * step, m, 3.2, 0, TAU); x.fill();
      x.beginPath(); x.arc(m, m + s * i * step, 3.2, 0, TAU); x.fill();
    }
    x.fillStyle = '#ff2a12'; x.beginPath(); x.arc(m, m, 2.6, 0, TAU); x.fill();
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4;
    return t;
  }

  /* ---------- in the rifle slot ---------- */
  function mount() {
    const A = build();
    A.scale.setScalar(AKS);
    A.position.set(0, .032, -.206);
    const sc = v => v.clone().multiplyScalar(AKS).add(A.position);
    const ghost = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
    const gbox = (sx, sy, sz, x, y, z, rx) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), ghost);
      m.position.set(x, y, z); m.rotation.x = rx || 0; m.raycast = () => { }; m.castShadow = false; A.add(m); return m;
    };
    const grip = gbox(.03, .105, .05, 0, -.08, .232, -.32), fore = gbox(.052, .052, .2, 0, -.004, -.2);
    gbox(.04, .07, .26, 0, -.01, .08); gbox(.036, .12, .3, 0, -.02, .41);
    A.visible = false;
    GM[1].add(A);
    return { bolt: A.userData.bolt, grip, fore, akg: A, muz: sc(A.userData.muz), ej: sc(A.userData.ej), ch: sc(A.userData.ch), tg: [] };
  }
  const data = mount();
  const U = data.akg.userData;
  const stats = { auto: false, pel: 1, spr: .0002, imp: 46, dmg: 3, f: 4200, k: .09, mz: -.62, pen: 160, pv: .05, rc: .085, cd: 1.15, sniper: true };
  const index = DRACO.register('sniper', { data, cap: 5, stats, kick: [2.6, 5.2, 2.4, .9], mag: sniperMag, label: 'Sniper' });

  const active = () => wi === 1 && DRACO.cur === 'sniper';

  // magazines go straight up into the well instead of rocking in like an AK's
  const SN_seat = akSeatPose;
  akSeatPose = function (o, a, ex) {
    if (DRACO.cur !== 'sniper' || o.parent !== data.akg) return SN_seat(o, a, ex);
    o.quaternion.set(0, 0, 0, 1);
    o.position.set(0, AKMAG.top - (a / AKA0) * .03 - (ex || 0), AKMAG.pz);
  };
  // working the bolt takes a moment: lift, pull, push, lock
  const SN_cyc = cycUpd;
  cycUpd = function (dt) { return SN_cyc(CYC.w === 1 && active() ? dt * .072 : dt); };
  let lastZ = 0;
  function boltPose() {
    const travel = CYC.t >= 0 && CYC.w === 1 ? (CYC.z || 0) / .07 : Math.max(0, Math.min(1, U.bolt.position.z / AKT));
    // the handle lifts before the bolt can move, and comes down last
    U.handle.rotation.z = Math.min(1, travel * 4) * 1.15;
    if (active() && CYC.t >= 0) {
      if (lastZ < .5 && travel >= .5) MECH.play('slback', null, .5);
      if (lastZ > .5 && travel <= .5) MECH.play('slfwd', null, .55);
    }
    lastZ = travel;
  }

  /* ---------- options: stock colour, scope, brake, bipod ---------- */
  const stockMat = TAN.clone();
  for (const o of U.stock) o.material = stockMat;
  function configure(L) {
    stockMat.color.setHex(COLORS[L.furniture] || COLORS.Tan);
    U.scope.visible = L.sight === 'Scope 6x';
    U.brake.visible = L.muzzle !== 'Suppressor';
    const out = L.bipod === 'Deployed';
    for (const { leg, sx } of U.bipod.userData.legs) leg.rotation.set(out ? .35 : Math.PI / 2 - .04, 0, out ? sx * .32 : 0);
  }

  /* ================= optics ================= */
  const OPT = { kind: null, ads: 0, want: false, rt: null, cam: null, live: false, fov: 4.4 };
  const RCO = new THREE.Raycaster(), P0 = new V3(), D0 = new V3(), T0 = new V3(), Q0 = new Q4(), CAMP = new V3(), N0 = new V3();
  function arm() { return window.__ARMORY; }
  function optic() {
    const A = arm(); if (!A) return null;
    const g = A.equipped(); if (!g) return null;
    if (g === 'sniper' && A.load.sniper.sight === 'Scope 6x') return { kind: 'scope', g };
    if (A.load[g] && A.load[g].sight === 'Red dot') { const R = A.rig && A.rig(g), rd = R && R.parts.find(p => p.userData.dot); if (rd) return { kind: 'dot', g, rd }; }
    return null;
  }
  // the sight's line in the world: where it starts and where it points
  function sightLine(o, p, d) {
    if (o.kind === 'scope') { U.view.updateMatrixWorld(true); U.view.getWorldPosition(p); U.view.getWorldQuaternion(Q0); }
    else { const c = o.rd.userData.aim; c.updateMatrixWorld(true); c.getWorldPosition(p); c.getWorldQuaternion(Q0); }
    d.set(0, 0, -1).applyQuaternion(Q0);
  }
  // first thing the sight line meets: that's where the reticle (and so the bullet) points
  function sightTarget(o, out) {
    sightLine(o, P0, D0);
    RCO.set(P0, D0); RCO.far = 400;
    let best = 400;
    const a = RCO.intersectObjects(ENV, false)[0]; if (a) best = Math.min(best, a.distance);
    const b = RCO.intersectObjects(DMESH, false)[0]; if (b) best = Math.min(best, b.distance);
    return out.copy(P0).addScaledVector(D0, best);
  }
  // zero the bore to the sight: in the headset the bullet leaves the muzzle toward the reticle's point
  const SN_aimRay = aimRay;
  aimRay = function (o, d) {
    SN_aimRay(o, d);
    try {
      const op = optic();
      if (!op) return;
      if (VR.on && VR.R && VR.R.src) { sightTarget(op, T0); d.copy(T0).sub(o).normalize(); }
    } catch (e) { bugLog('optic', e); }
  };

  // the scope's own camera renders into the eyepiece while you're looking through it
  function scopeRender() {
    const R = rd;
    if (!OPT.rt) {
      OPT.rt = new THREE.WebGLRenderTarget(512, 512, { encoding: THREE.sRGBEncoding });
      OPT.cam = new THREE.PerspectiveCamera(OPT.fov, 1, .05, 300);
      OPT.mat = new THREE.MeshBasicMaterial({ map: OPT.rt.texture });
    }
    const sz = VR.on ? 448 : 512;
    if (OPT.rt.width !== sz) OPT.rt.setSize(sz, sz);
    U.view.updateMatrixWorld(true);
    U.view.getWorldPosition(OPT.cam.position);
    U.view.getWorldQuaternion(OPT.cam.quaternion);
    OPT.cam.updateMatrixWorld(true);
    const xr = R.xr.enabled, sh = R.shadowMap.autoUpdate, prev = R.getRenderTarget();
    const hide = [U.eye, U.ret];
    for (const h of hide) h.visible = false;
    try {
      R.xr.enabled = false; R.shadowMap.autoUpdate = false;
      R.setRenderTarget(OPT.rt);
      R.clear();
      R.render(scene, OPT.cam);
    } finally {
      R.setRenderTarget(prev); R.xr.enabled = xr; R.shadowMap.autoUpdate = sh;
      for (const h of hide) h.visible = true;
    }
    U.eye.material = OPT.mat;
  }
  const DARKEYE = new THREE.MeshBasicMaterial({ color: 0x0a0d12 });
  // is the eyepiece close to an eye and facing it?
  function eyeOnScope() {
    cam.getWorldPosition(CAMP);
    U.eye.getWorldPosition(T0);
    const dist = T0.distanceTo(CAMP);
    U.eye.getWorldQuaternion(Q0); N0.set(0, 0, 1).applyQuaternion(Q0);
    const facing = N0.dot(CAMP.clone().sub(T0).normalize());
    return dist < (VR.on ? .3 : .5) && facing > .6;
  }

  // red dot: place the dot where the line from your eye to the far aim point crosses the glass
  const DP = new V3(), PL3 = new THREE.Plane(), RAY = new THREE.Ray(), HIT = new V3(), INV = new THREE.Matrix4();
  function redDotUpdate(o) {
    const S = o.rd, dot = S.userData.dot, glass = S.userData.glass;
    sightLine(o, P0, D0);
    DP.copy(P0).addScaledVector(D0, 60);
    cam.getWorldPosition(CAMP);
    S.updateMatrixWorld(true);
    glass.getWorldPosition(T0); glass.getWorldQuaternion(Q0); N0.set(0, 0, 1).applyQuaternion(Q0);
    PL3.setFromNormalAndCoplanarPoint(N0, T0);
    RAY.set(CAMP, DP.sub(CAMP).normalize());
    if (!RAY.intersectPlane(PL3, HIT)) { dot.visible = false; return; }
    INV.copy(S.matrixWorld).invert();
    HIT.applyMatrix4(INV);
    const gp = glass.position, half = S.userData.half;
    const inside = Math.abs(HIT.x - gp.x) < half[0] && Math.abs(HIT.y - gp.y) < half[1];
    dot.visible = inside;
    dot.position.set(HIT.x, HIT.y, gp.z + .0006);
  }
  function redDotRest(rdg) { const dot = rdg.userData.dot, r = rdg.userData.rest; dot.position.copy(r); dot.visible = true; }

  /* ---------- aiming down the sight in 2D ---------- */
  const HIP = new V3(.19, -.19, -.46), ADSP = new V3(), EYE = new V3(), LOC = new V3();
  let baseFov = null;
  addEventListener('pointerdown', e => {
    if (VR.on || e.pointerType !== 'mouse' || e.button !== 2 || document.pointerLockElement !== rd.domElement) return;
    if (!optic()) return;
    OPT.want = true; e.stopImmediatePropagation();
  }, true);
  addEventListener('pointerup', e => {
    if (e.pointerType !== 'mouse' || e.button !== 2 || !OPT.want) return;
    OPT.want = false; e.stopImmediatePropagation();
  }, true);
  addEventListener('keydown', e => { if (e.code === 'KeyZ' && !e.repeat && !VR.on && optic() && !e.target.closest?.('input,textarea')) OPT.zhold = true; });
  addEventListener('keyup', e => { if (e.code === 'KeyZ') OPT.zhold = false; });
  // touch screens get an Aim button next to Crouch while a scope or red dot is on the gun
  const aimB = document.createElement('button');
  aimB.className = 'btn hud'; aimB.id = 'aimB'; aimB.textContent = 'Aim';
  aimB.style.cssText = 'position:fixed;width:calc(64px*var(--bs,1));height:calc(64px*var(--bs,1));border-radius:50%;right:calc(env(safe-area-inset-right,0px) + 150px + 132px*var(--bs,1));bottom:calc(env(safe-area-inset-bottom,0px) + 46px + 72px*var(--bs));font-size:11px;padding:0;opacity:var(--op);z-index:3;display:none';
  aimB.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); OPT.tap = !OPT.tap; aimB.classList.toggle('on', OPT.tap); });
  document.body.appendChild(aimB);
  function aimButton(o) {
    const crouch = $('crouch'), show = !VR.on && !!o && crouch && getComputedStyle(crouch).display !== 'none';
    aimB.style.display = show ? '' : 'none';
    if (!show && OPT.tap) { OPT.tap = false; aimB.classList.remove('on'); }
  }
  function ads2D(rdt, o) {
    // working the bolt brings the rifle off the eye for a moment, then back on target
    const cycling = active() && CYC.t >= 0 && CYC.w === 1;
    const want = (OPT.want || OPT.zhold || OPT.tap) && !!o && GUN.parent === cam && !RLD.on && !cycling;
    OPT.ads += ((want ? 1 : 0) - OPT.ads) * Math.min(1, rdt * 12);
    if (OPT.ads < .002) { OPT.ads = 0; if (baseFov !== null) { cam.fov = baseFov; cam.updateProjectionMatrix(); baseFov = null; } $('cross').style.opacity = ''; return; }
    if (!o) return;
    // the sight's eye point in the gun's own space
    if (o.kind === 'scope') U.eye.getWorldPosition(EYE); else o.rd.userData.aim.getWorldPosition(EYE);
    GUN.updateMatrixWorld(true);
    LOC.copy(EYE); GUN.worldToLocal(LOC);
    const back = o.kind === 'scope' ? .075 : .28, s = GUN.scale.x;
    ADSP.set(-LOC.x * s, -LOC.y * s, -back - LOC.z * s);
    const k = smt(OPT.ads);
    GUN.position.lerpVectors(HIP, ADSP, k);
    GUN.position.z += RCL.p * (1 - .6 * k);
    GUN.rotation.set(RCL.a * (1 - .7 * k), RCL.y * .4 * (1 - k), 0);
    if (baseFov === null) baseFov = cam.fov;
    cam.fov = baseFov - (o.kind === 'scope' ? 14 : 9) * k;
    cam.updateProjectionMatrix();
    $('cross').style.opacity = String(1 - k);
  }

  /* ---------- every frame ---------- */
  let wasDot = null;
  const SN_frame = frame;
  frame = function (rdt, dt) {
    SN_frame(rdt, dt);
    try {
      boltPose();
      const o = optic();
      if (wasDot && (!o || o.rd !== wasDot)) { redDotRest(wasDot); wasDot = null; }
      aimButton(o);
      if (!VR.on) ads2D(rdt, o); else if (OPT.ads) { OPT.ads = 0; OPT.want = false; }
      if (o && o.kind === 'dot') { redDotUpdate(o); wasDot = o.rd; }
      const look = o && o.kind === 'scope' && U.scope.visible && data.akg.visible && (VR.on ? eyeOnScope() : OPT.ads > .3);
      if (look) scopeRender(); else if (U.eye.material !== DARKEYE) U.eye.material = DARKEYE;
      OPT.live = !!look;
    } catch (e) { bugLog('sniper', e); }
  };

  // for checks: where the bullet would go next shot vs. where the reticle points
  function aimCheck() {
    const o = new V3(), d = new V3(); aimRay(o, d);
    const op = optic(); if (!op) return null;
    const T = sightTarget(op, new V3()), dist = T.distanceTo(o), P = o.clone().addScaledVector(d, dist);
    return { kind: op.kind, range: +dist.toFixed(2), miss: +P.distanceTo(T).toFixed(4) };
  }
  return { index, aimCheck, equip: () => setW(index), configure, data, model: () => data.akg, OPT, optic, sightTarget, active, COLORS: Object.keys(COLORS) };
})();
window.__SNIPER = SNIPER;
