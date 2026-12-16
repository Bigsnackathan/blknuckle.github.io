// Draco AK pistol: 7.62x39, no stock, short barrel, orange wood handguards, black grip, extended steel magazine.
// It shares the rifle slot's mechanics (magazine out, rock-in, charging handle, two-hand hold, 2D and VR reloads)
// with its own model, magazine, ammunition state and ballistics. Embedded by scripts/embed-backyard-mode.mjs.
const DRACO = (() => {
  const E = g7env();
  const K = akMats();
  const tint = (m, r, g, b, extra) => { const c = m.clone(); c.color.setRGB(r, g, b); Object.assign(c, extra || {}); return c; };
  const wood = tint(K.wd, 1.55, 1.12, .72, { roughness: .42 });
  const poly = tint(K.pg, .2, .2, .21, { roughness: .72 });
  const magSteel = g7im({ color: 0x1b1d20, roughness: .42, metalness: .62, envMap: E, envMapIntensity: .55 });
  const finish = g => {
    g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.raycast = () => {}; } });
    return g;
  };

  /* ---------- extended magazine ---------- */
  const MAG_LEN = .262;
  function dracoMag() {
    const M = G7M(), g = new THREE.Group(), L = MAG_LEN;
    g.add(akSweep(0, .0125, 3, () => ({ w: .0225, d: .051, r: .0035 }), K.sd));
    g.add(akSweep(.0125, L - .009, 30, s => ({ w: .0256 + .002 * s / L, d: .056 + .008 * s / L, r: .004 }), magSteel));
    g.add(akSweep(.0125, .042, 6, () => ({ w: .028, d: .058, r: .005 }), magSteel));
    g.add(akSweep(L - .009, L, 2, () => ({ w: .0305, d: .069, r: .004 }), K.st));
    // three pressed ribs down each side, following the curve
    for (const sx of [-1, 1]) for (const off of [-.016, 0, .016]) {
      const rib = akSweep(.05, L - .018, 18, () => ({ w: .0022, d: .0062, r: .0008, off }), K.st);
      rib.position.x = sx * .0137;
      g.add(rib);
    }
    g.add(akSweep(.042, L - .012, 18, s => ({ w: .0095, d: .0032, r: .0012, off: (.056 + .008 * s / L) / 2 + .0005 }), K.st));
    akBox(g, K.sd, -.0085, .0085, -.004, .001, -.034, -.026);
    akBox(g, K.sd, -.007, .007, -.024, -.017, .025, .031);
    akBox(g, K.sd, -.0112, -.0092, -.003, .0035, -.022, .024);
    akBox(g, K.sd, .0092, .0112, -.003, .0035, -.022, .024);
    const top = akCart(M);
    top.position.set(.0026, .0045, -.001);
    top.traverse(o => { o.userData.keep = true; });
    g.add(top);
    g.userData.top = top;
    g7merge(g);
    return finish(g);
  }

  /* ---------- the pistol ---------- */
  function build() {
    const M = G7M(), g = new THREE.Group(), bo = new THREE.Group();
    g.add(bo);
    // receiver: stamped walls with the ejection port, magazine well and end blocks
    const wall = (x, port) => {
      const H = port ? [[[-.052, -.006], [-.112, -.006], [-.112, .0058], [-.15, .0058], [-.15, .0108], [-.112, .0108], [-.112, .0135], [-.052, .0135]]] : null;
      const me = akExt(AKP.recv, .0016, 0, K.st, null, H);
      me.position.x = x;
      g.add(me);
    };
    wall(.0138, true);
    wall(-.0138, false);
    akBox(g, K.st, -.0146, .0146, -.0275, -.0255, 0, .047);
    akBox(g, K.st, -.0146, .0146, -.0275, -.0255, .113, .253);
    akBox(g, K.sd, -.013, .013, -.0255, .012, 0, .016);
    akBox(g, K.sd, -.013, .013, -.0255, .012, .222, .253);
    // rear trunnion cap and sling loop where a stock would be
    akBox(g, K.st, -.0155, .0155, -.0285, .017, .251, .262);
    {
      const loop = g7mesh(new THREE.TorusGeometry(.0085, .0018, 6, 16), K.sp, -.017, -.012, .258);
      loop.rotation.y = Math.PI / 2;
      g.add(loop);
    }
    const rivet = (x, y, z) => {
      const me = g7mesh(g7cyl(.0022, .0022, .0012, 10), K.sp, x, y, z);
      me.rotation.z = Math.PI / 2;
      g.add(me);
    };
    for (const sx of [-1, 1]) {
      const x = sx * .0149;
      for (const p of [[.010, -.006], [.019, .006], [.019, -.019], [.010, -.021], [.142, -.019], [.153, -.019], [.234, -.014], [.244, .001], [.234, .009]]) rivet(x, p[1], p[0]);
      const dimple = g7mesh(new THREE.SphereGeometry(.007, 12, 8), K.st, x * .985, -.017, .08);
      dimple.scale.set(.18, .5, 1.4);
      g.add(dimple);
    }
    // ribbed dust cover
    g.add(akExt(AKP.cover, .0308, .004, K.st));
    for (const z of [.085, .12, .155, .19]) g.add(akExt([[-z + .004, .012], [-z + .004, .0462], [-z - .004, .0462], [-z - .004, .012]], .0316, .0012, K.sd));
    akBox(g, K.sp, -.004, .004, .026, .034, .248, .258);
    // rear sight block, tangent leaf
    g.add(akExt(AKP.rsb, .026, .003, K.st));
    {
      const leaf = akBox(g, K.st, -.0095, .0095, .0395, .043, -.04, .014);
      leaf.rotation.x = -.05;
    }
    for (let i = 0; i < 6; i++) akBox(g, K.sp, -.0097, -.006, .043, .0445, -.032 + i * .007, -.029 + i * .007);
    akBox(g, K.sd, -.011, .011, .038, .046, -.022, -.012);
    // short barrel, combined gas block and front sight, slanted muzzle nut
    g.add(akLathe([[.0102, -.004], [.0102, -.03], [.0095, -.09], [.0088, -.17], [.0082, -.232]], K.st, 20));
    akCylZ(g, K.st, .0113, -.262, -.228, 0, 0, 18);
    akCylZ(g, K.sp, .0122, -.233, -.228, 0, 0, 18);
    akCylZ(g, K.dk, .0046, -.2625, -.25, 0, 0, 12);
    {
      const lip = g7mesh(new THREE.BoxGeometry(.015, .007, .02), K.st, 0, .0078, -.253);
      lip.rotation.x = .55;
      g.add(lip);
    }
    akCylZ(g, K.st, .0128, -.196, -.162, 0, 0, 18);
    akBox(g, K.st, -.0085, .0085, .006, .036, -.19, -.166);
    akCylZ(g, K.st, .0108, -.192, -.158, .029, 0, 16);
    akBox(g, K.st, -.0062, .0062, .034, .054, -.188, -.17);
    for (const sx of [-1, 1]) akBox(g, K.st, sx * .0078 - .0016, sx * .0078 + .0016, .048, .066, -.188, -.17);
    g.add(g7mesh(g7cyl(.0012, .0014, .013, 8), K.sp, 0, .058, -.179));
    akCylZ(g, K.sp, .003, -.23, -.14, -.0158, 0, 8);
    akCylZ(g, K.st, .0102, -.162, -.13, .029, 0, 16);
    // lower handguard: wood with a swell under the fingers
    const LOWER = [[.138, .012], [0, .012], [0, -.0225], [.01, -.027], [.032, -.031], [.072, -.0345], [.108, -.034], [.128, -.03], [.138, -.022]];
    g.add(akExt(LOWER, .045, .0055, wood, (f, y) => {
      const t = clamp((f - .012) / .115, 0, 1);
      return 1 + (y < -.006 ? .09 * Math.sin(Math.PI * t) : 0);
    }));
    // upper handguard with two vent slots
    {
      const up = g7mesh(g7cyl(.0148, .0148, .11, 22), wood, 0, .0315, -.073);
      up.rotation.x = Math.PI / 2;
      up.scale.set(.98, 1, 1.05);
      g.add(up);
      for (const sx of [-1, 1]) for (const z of [-.094, -.055]) {
        const slot = g7mesh(new THREE.BoxGeometry(.0012, .0052, .026), K.dk, sx * .0146, .03, z);
        g.add(slot);
      }
    }
    akBox(g, K.st, -.0238, .0238, -.029, .0128, -.143, -.137);
    akCylZ(g, K.st, .0158, -.143, -.134, .031, 0, 18);
    akBox(g, K.st, -.0228, .0228, -.027, .012, -.004, .002);
    // trigger, guard, selector, magazine catch
    g.add(akExt(AKP.guard, .0072, .0008, K.st));
    const trg = new THREE.Group();
    trg.position.set(0, -.024, .165);
    g.add(trg);
    trg.add(g7mesh(g7Ext(akSh([[.003, 0], [.006, -.006], [.0055, -.016], [.0015, -.022], [-.002, -.0225], [0, -.015], [.0005, -.006], [-.002, 0]]), .0055, .0006), K.sp));
    const sel = new THREE.Group();
    sel.position.set(.0158, .0075, .222);
    g.add(sel);
    sel.add(g7mesh(g7Ext(akSh([[-.008, .005], [.004, .005], [.012, 0], [.096, -.0035], [.1, -.012], [.088, -.0125], [.012, -.007], [-.008, -.005]]), .0018, .0004), K.sp));
    sel.rotation.x = -.07;
    const pad = new THREE.Group();
    pad.position.set(0, -.0275, .119);
    g.add(pad);
    pad.add(g7mesh(g7Ext(akSh([[.003, 0], [.003, -.009], [.008, -.028], [.0045, -.031], [-.0005, -.016], [-.002, 0]]), .011, .0008), K.st));
    // black polymer pistol grip with a stippled panel on each side
    g.add(akExt(AKP.grip, .0305, .0052, poly));
    for (const sx of [-1, 1]) for (let row = 0; row < 9; row++) for (let col = 0; col < 3; col++) {
      const y = -.047 - row * .0082, z = .199 + col * .0085 + row * .0042;
      g.add(g7mesh(new THREE.BoxGeometry(.0014, .0042, .0042), K.sd, sx * .0158, y, z));
    }
    // bolt carrier and charging handle (they ride back when fired or racked)
    akBox(bo, K.sp, .0005, .0118, -.004, .012, .03, .19);
    akCylZ(bo, K.sp, .0082, .016, .032, 0, 0, 16);
    akBox(bo, K.st, .0118, .022, .0065, .0105, .05, .062);
    {
      const knob = g7mesh(new THREE.SphereGeometry(.0072, 14, 10), K.sp, .0264, .0085, .056);
      knob.scale.set(1, .85, 1.25);
      bo.add(knob);
    }
    g7merge(g);
    g7merge(bo);
    g.userData = {
      bolt: bo, trg, pad, sel,
      muz: new V3(0, 0, -.265), ej: new V3(.017, .004, .082), ch: new V3(.0262, .0085, .056),
      pg: new V3(0, -.08, .222), fore: new V3(0, -.012, -.07)
    };
    return finish(g);
  }

  // place the model in the rifle slot exactly like the rifle, so hand poses line up with its grips
  function mount() {
    const A = build();
    A.scale.setScalar(AKS);
    A.position.set(0, .032, -.206);
    const sc = v => v.clone().multiplyScalar(AKS).add(A.position);
    const ghost = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
    const box = (sx, sy, sz, x, y, z, rx) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), ghost);
      m.position.set(x, y, z);
      m.rotation.x = rx || 0;
      m.raycast = () => {};
      m.castShadow = false;
      A.add(m);
      return m;
    };
    const grip = box(.03, .105, .05, 0, -.08, .222, -.2), fore = box(.046, .046, .13, 0, -.011, -.07);
    box(.031, .074, .26, 0, .008, .127);
    A.visible = false;
    GM[1].add(A);
    return { bolt: A.userData.bolt, grip, fore, akg: A, muz: sc(A.userData.muz), ej: sc(A.userData.ej), tg: [] };
  }

  /* ---------- switching between the rifle and the Draco ---------- */
  const rifleData = GM[1].userData;
  const rifleStats = Object.assign({}, WPN[1]);
  delete rifleStats.n;
  const stats = { auto: true, pel: 1, spr: .03, imp: 23, dmg: 1, f: 2900, k: .033, mz: -.39, pen: 68, rc: .048, cd: .098 };
  const rifleKick = RCLK[1].slice(), dracoKick = [1.55, 7.8, 1.6, .46];
  const V = {
    rifle: { data: rifleData, cap: AM73.cap[1], stats: rifleStats, kick: rifleKick, proto: null, ammo: null },
    draco: { data: mount(), cap: 40, stats, kick: dracoKick, proto: null, ammo: null }
  };
  let cur = 'rifle';
  const baseMuz = { rifle: rifleData.muz.clone(), draco: V.draco.data.muz.clone() };

  const DR_akmMag = akmMag;
  akmMag = function () { return V[cur].mag ? V[cur].mag() : DR_akmMag(); };

  const index = WPN.length;
  WPN.push(Object.assign({ n: 'Draco', draco: true }, stats));
  V.draco.index = index; V.draco.mag = dracoMag; V.draco.label = 'Draco';
  // other long guns (the sniper) can share the rifle slot the same way
  function register(name, o) {
    const i = WPN.length;
    WPN.push(Object.assign({ n: o.label }, o.stats));
    V[name] = { data: o.data, cap: o.cap, stats: o.stats, kick: o.kick, proto: null, ammo: null, index: i, mag: o.mag, label: o.label };
    baseMuz[name] = o.data.muz.clone();
    return i;
  }

  function use(name) {
    if (name === cur) return;
    const A = AMO[1], from = V[cur], to = V[name];
    if (RLD.on) { RLD.on = false; RLD.tilt = 0; RLD.sl = 0; if (RLD.nm) magKill(RLD.nm); RLD.nm = null; }
    if (DRP.g && DRP.k === 1) gunBack73();
    if (A.drop) { magKill(A.drop.m); A.drop = null; }
    from.ammo = { mag: A.mag, ch: A.ch, lock: A.lock };
    if (A.mag && A.mag.g.parent) A.mag.g.parent.remove(A.mag.g);
    from.proto = MPROTO[1];
    cur = name;
    MPROTO[1] = to.proto;
    AM73.cap[1] = to.cap;
    // keys only the old gun had (the sniper's `sniper` flag) must not stay on the rifle slot
    for (const k in from.stats) if (!(k in to.stats)) delete WPN[1][k];
    Object.assign(WPN[1], to.stats);
    RCLK[1].splice(0, 4, ...to.kick);
    GM[1].userData = to.data;
    from.data.akg.visible = false;
    to.data.akg.visible = true;
    const st = to.ammo || { mag: magNew(1), ch: true, lock: false };
    A.mag = st.mag; A.ch = st.ch; A.lock = st.lock; A.sl = 0; A.slH = null;
    if (A.mag) magSeatGun(A.mag, 1, 0);
    // the belt shows a spare magazine of the gun in hand
    for (const S of BELT.slots) if (S.disp && S.disp[1]) { S.g.remove(S.disp[1]); S.disp[1] = null; }
  }

  window.__curW = () => cur !== 'rifle' && wi === 1 ? V[cur].index : wi;
  const label = () => { if (cur !== 'rifle' && wi === 1) $('wpn').textContent = V[cur].label; };
  const variantAt = n => Object.keys(V).find(k => V[k].index === n);

  const DR_setW = setW;
  setW = function (i) {
    let n = ((i % WPN.length) + WPN.length) % WPN.length;
    const v = variantAt(n);
    if (v) { use(v); n = 1; }
    else if (n === 1) use('rifle');
    DR_setW(n);
    label();
  };
  const DR_wpnKey = wpnKey;
  wpnKey = function (i) { return variantAt(i) ? 'ak' : DR_wpnKey(i); };

  /* ---------- hooks for the armory ---------- */
  const model = name => V[name].data.akg;
  const forget = name => { V[name].ammo = null; V[name].proto = null; };
  const cap = (name, n) => { V[name].cap = n; if (cur === name) AM73.cap[1] = n; };
  // a muzzle device moves the flash and the bullet origin forward
  const muzzle = (name, len) => { V[name].data.muz.copy(baseMuz[name]); V[name].data.muz.z -= len * V[name].data.akg.scale.z; };

  return { index, use, build, model, forget, cap, muzzle, register, get cur() { return cur; }, get on() { return cur === 'draco'; }, get state() { const A = AMO[1]; return { mag: !!A.mag, rounds: A.mag ? A.mag.n : 0, chamber: A.ch }; } };
})();
window.__DRACO = DRACO;
