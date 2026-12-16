// Armory: the Glox pistol family, gun colours and attachments. Embedded by scripts/embed-backyard-mode.mjs.
// Every attachment has its own mounting point (slide top, muzzle, under-rail, side, slide plate, magazine),
// so any combination fits without two parts sharing the same space.
const ARMORY = (() => {
  const KEY = 'blk.loadout.v1';
  const COLORS = {
    Black: 0x1c1d20, Tan: 0x9c8462, Olive: 0x4f5836, Steel: 0xaab0b8, White: 0xe4e6e8,
    Purple: 0x6f4cf0, Green: 0x35d118, Lime: 0xc2f000, Red: 0xe01208, Blue: 0x2a6fd6, Pink: 0xe4649f
  };
  const C = Object.keys(COLORS);
  const VARIANTS = {
    'Glox 17': { k: 1, w: 1, mag: 17, spr: .004, imp: 24, kick: .035, rc: .006, cd: .2 },
    'Glox 19': { k: .8, w: 1, mag: 15, spr: .006, imp: 23, kick: .042, rc: .009, cd: .18 },
    'Glox 34': { k: 1.28, w: 1, mag: 17, spr: .0025, imp: 25, kick: .03, rc: .005, cd: .2 },
    'Glox 40': { k: 1.07, w: 1.16, mag: 10, spr: .004, imp: 34, kick: .065, rc: .016, cd: .27 }
  };
  // what each gun can take; the first choice is the factory one
  const YN = ['Off', 'On'];
  const OPTIONS = {
    glox: { variant: Object.keys(VARIANTS), slide: C, frame: C, magbase: C, mag: ['Standard', 'Extended 33', 'Drum 50'], sight: ['Iron', 'Red dot'], muzzle: ['None', 'Compensator', 'Suppressor'], light: YN, laser: YN, switch: YN },
    draco: { furniture: ['Wood', ...C.slice(1)], magbase: C, mag: ['Standard', 'Drum 75'], sight: ['Iron', 'Red dot'], muzzle: ['None', 'Compensator', 'Suppressor'], light: YN, laser: YN },
    rifle: { furniture: ['Wood', ...C.slice(1)], magbase: C, sight: ['Iron', 'Red dot'], muzzle: ['None', 'Compensator', 'Suppressor'], light: YN, laser: YN },
    shotgun: { sight: ['Iron', 'Red dot'], light: YN, laser: YN },
    sniper: { furniture: ['Tan', 'Black', 'Olive', 'Grey', 'White'], sight: ['Scope 6x', 'Red dot'], muzzle: ['Brake', 'Suppressor'], bipod: ['Folded', 'Deployed'], laser: YN }
  };
  const GUNS = { glox: 'Glox', draco: 'Draco', rifle: 'Rifle', shotgun: 'Shotgun', sniper: 'Sniper' };
  const load = {};
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { }
  for (const g in OPTIONS) {
    load[g] = {};
    for (const s in OPTIONS[g]) load[g][s] = OPTIONS[g][s].includes(saved[g]?.[s]) ? saved[g][s] : OPTIONS[g][s][0];
  }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(load)); } catch (e) { } };

  /* ---------- shared part materials ---------- */
  const std = (color, roughness, metalness) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
  const BODY = std(0x151619, .5, .45), TRIM = std(0x26282d, .4, .6), GLASS = new THREE.MeshStandardMaterial({ color: 0x9fd4ff, transparent: true, opacity: .12, roughness: .05, depthWrite: false });
  const DOT = new THREE.MeshBasicMaterial({ color: 0xff1a10, transparent: true, depthWrite: false });
  const LENS = new THREE.MeshBasicMaterial({ color: 0xfff6d8 }), LENS_OFF = std(0x555a60, .1, .5), EMIT = new THREE.MeshBasicMaterial({ color: 0xff2a1a });
  const baseMats = {};
  const baseMat = name => baseMats[name] || (baseMats[name] = std(COLORS[name], .55, .15));

  const solidBox = (g, m, w, h, d, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); g.add(o); return o; };
  const tube = (g, m, r, len, x, y, z, seg) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, seg || 18), m); o.rotation.x = Math.PI / 2; o.position.set(x, y, z); g.add(o); return o; };
  const finish = g => { g.traverse(o => { o.raycast = () => {}; if (o.isMesh) { o.castShadow = false; o.userData.keep = true; } }); return g; };

  // the open-window red dot from the sketch: a squared hood that widens upward on a low clamp base
  function redDot(s) {
    const g = new THREE.Group();
    solidBox(g, BODY, .03, .008, .05, 0, .004, 0);
    for (const x of [-1, 1]) solidBox(g, TRIM, .003, .011, .044, x * .0155, .004, 0);
    solidBox(g, BODY, .026, .006, .016, 0, .011, -.012);
    for (const x of [-1, 1]) { const p = solidBox(g, BODY, .0038, .03, .012, x * .0143, .028, -.012); p.rotation.z = -x * .09; }
    solidBox(g, BODY, .0348, .0045, .012, 0, .0435, -.012);
    solidBox(g, TRIM, .02, .0012, .0125, 0, .0143, -.012);
    solidBox(g, GLASS, .025, .027, .001, 0, .0278, -.013);
    const dot = new THREE.Mesh(new THREE.CircleGeometry(.0014, 12), DOT);
    dot.position.set(0, .0285, -.011);
    dot.renderOrder = 9;
    g.add(dot);
    // the sight line starts at the dot and runs straight ahead; the window is the glass the dot is drawn on
    const glass = g.children.find(o => o.material === GLASS);
    const aim = new THREE.Object3D(); aim.position.copy(dot.position); g.add(aim);
    g.userData = { dot, glass, aim, rest: dot.position.clone(), half: [.0118, .0128] };
    g.scale.setScalar(s);
    return g;
  }
  function muzzleDevice(kind, r) {
    const g = new THREE.Group();
    if (kind === 'Suppressor') {
      tube(g, BODY, r * 1.75, .14, 0, 0, -.07);
      for (const z of [-.008, -.132]) tube(g, TRIM, r * 1.83, .012, 0, 0, z);
      tube(g, TRIM, r * .55, .004, 0, 0, -.141);
      g.userData.len = .14;
    } else {
      solidBox(g, TRIM, r * 2.6, r * 2.6, .036, 0, 0, -.018);
      for (const z of [-.012, -.025]) solidBox(g, BODY, r * 1.2, .002, .006, 0, r * 1.32, z);
      tube(g, BODY, r * .6, .004, 0, 0, -.037);
      g.userData.len = .037;
    }
    return g;
  }
  function flashlight(on) {
    const g = new THREE.Group();
    solidBox(g, TRIM, .016, .007, .022, 0, .0115, 0);
    tube(g, BODY, .0095, .05, 0, 0, 0);
    tube(g, TRIM, .0118, .014, 0, 0, -.028);
    tube(g, on ? LENS : LENS_OFF, .0092, .002, 0, 0, -.0355);
    const tip = new THREE.Object3D(); tip.position.set(0, 0, -.038); g.add(tip); g.userData.tip = tip;
    return g;
  }
  function laserBox() {
    const g = new THREE.Group();
    solidBox(g, BODY, .016, .015, .04, 0, 0, 0);
    solidBox(g, TRIM, .018, .004, .012, 0, .0085, .006);
    tube(g, EMIT, .0028, .002, 0, 0, -.0206, 10);
    const tip = new THREE.Object3D(); tip.position.set(0, 0, -.022); g.add(tip); g.userData.tip = tip;
    return g;
  }

  /* ---------- magazines ---------- */
  // lowest end of a magazine and the direction it points, in its own space
  function magTail(mag) {
    mag.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(mag.matrixWorld).invert(), M = new THREE.Matrix4(), v = new V3(), pts = [];
    mag.traverse(o => {
      if (!o.isMesh) return;
      M.multiplyMatrices(inv, o.matrixWorld);
      const p = o.geometry.attributes.position;
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(M); pts.push(v.x, v.y, v.z); }
    });
    let low = 1e9;
    for (let i = 1; i < pts.length; i += 3) low = Math.min(low, pts[i]);
    const mid = (a, b) => {
      let z0 = 1e9, z1 = -1e9, y = 0, n = 0;
      for (let i = 0; i < pts.length; i += 3) if (pts[i + 1] >= low + a && pts[i + 1] < low + b) { z0 = Math.min(z0, pts[i + 2]); z1 = Math.max(z1, pts[i + 2]); y += pts[i + 1]; n++; }
      return n ? { y: y / n, z: (z0 + z1) / 2, d: z1 - z0 } : null;
    };
    const end = mid(0, .02), up = mid(.02, .07) || end;
    return { y: low, z: end.z, d: end.d, a: Math.atan2(end.z - up.z, up.y - end.y || 1) };
  }
  function dressMag(mag, k) {
    const gun = k === 0 ? 'glox' : DRACO.cur, L = load[gun];
    if (gun === 'sniper') return mag;
    const T = magTail(mag);
    const add = new THREE.Group(), color = baseMat(L.magbase);
    add.position.set(0, T.y + .004, T.z);
    add.rotation.x = T.a;
    if (k === 0) {
      if (L.mag === 'Extended 33') {
        solidBox(add, BODY, .0225, .092, .033, 0, -.046, 0);
        for (let i = 0; i < 4; i++) solidBox(add, TRIM, .0235, .006, .006, 0, -.022 - i * .019, .009);
        solidBox(add, color, .029, .012, .044, 0, -.098, 0);
      } else if (L.mag === 'Drum 50') {
        solidBox(add, BODY, .022, .024, .032, 0, -.01, 0);
        for (const [m, r, w] of [[BODY, .046, .034], [TRIM, .038, .037], [color, .014, .041]]) {
          const d = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 28), m);
          d.rotation.z = Math.PI / 2; d.position.set(0, -.062, -.006); add.add(d);
        }
      } else solidBox(add, color, .0285, .011, .045, 0, -.004, 0);
    } else if (L.mag === 'Drum 75') {
      const at = -.055;
      for (const [m, r, w] of [[BODY, .082, .05], [TRIM, .07, .054], [BODY, .05, .057], [color, .024, .062]]) {
        const d = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 32), m);
        d.rotation.z = Math.PI / 2; d.position.set(0, at, .004); add.add(d);
      }
    } else solidBox(add, color, .034, .012, T.d + .008, 0, -.003, 0);
    finish(add);
    mag.add(add);
    return mag;
  }
  const AR_magClone = magClone;
  magClone = function (k) { return dressMag(AR_magClone(k), k); };

  function clearBelt() { for (const S of BELT.slots) for (let k = 0; k < 2; k++) if (S.disp && S.disp[k]) { S.g.remove(S.disp[k]); S.disp[k] = null; } }
  function remag(gun) {
    const k = gun === 'glox' ? 0 : 1;
    if (k === 1 && DRACO.cur !== gun) { DRACO.forget(gun); return; }
    const A = AMO[k];
    if (RLD.on) rldEnd();
    if (A.drop) { magKill(A.drop.m); A.drop = null; }
    if (A.mag) magKill(A.mag);
    A.mag = magNew(k);
    magSeatGun(A.mag, k, 0);
    A.ch = true; A.lock = false;
    clearBelt();
    ammoHud();
  }

  /* ---------- the Glox itself ---------- */
  WPN[0].n = 'Glox';
  const U = GM[0].userData.gl.userData.gun, gframe = U.m.children[0];
  const M7 = G7M(), slideMat = M7.sl.clone(), frameMat = M7.fs.clone(), originals = [];
  let gripMat = null;
  U.sl.traverse(o => { if (o.isMesh && o.material === M7.sl) o.material = slideMat; });
  gframe.traverse(o => {
    if (!o.isMesh) return;
    if (o.material === M7.fs) o.material = frameMat;
    else if (o.material.map && o.material.color.getHex() === 0x4c4c4e) o.material = gripMat || (gripMat = o.material.clone());
  });
  U.m.updateMatrixWorld(true);
  for (const [root, isSlide] of [[U.sl, true], [gframe, false]]) root.traverse(o => {
    if (!o.isMesh || !o.material.visible || o.material.opacity === 0) return;
    o.geometry = o.geometry.clone();
    originals.push({ o, isSlide, pos: o.geometry.attributes.position.array.slice() });
  });
  // stretch or squash everything ahead of the trigger guard; widen the slide for the heavy frame
  const PIVOT = -.03;
  function shapeGlox(V) {
    U.m.updateMatrixWorld(true);
    const slideZ = U.sl.position.z, toGun = new THREE.Matrix4(), back = new THREE.Matrix4(), inv = new THREE.Matrix4().copy(U.m.matrixWorld).invert(), v = new V3();
    for (const { o, isSlide, pos } of originals) {
      toGun.multiplyMatrices(inv, o.matrixWorld);
      back.copy(toGun).invert();
      const p = o.geometry.attributes.position;
      for (let i = 0; i < p.count; i++) {
        v.set(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]).applyMatrix4(toGun);
        const rest = v.z - (isSlide ? slideZ : 0);
        if (rest < PIVOT) v.z += (rest - PIVOT) * (V.k - 1);
        if (isSlide) v.x *= V.w;
        v.applyMatrix4(back);
        p.setXYZ(i, v.x, v.y, v.z);
      }
      p.needsUpdate = true;
      o.geometry.computeBoundingSphere();
      o.geometry.computeBoundingBox();
    }
  }
  const gloxMuz = GM[0].userData.muz.clone(), MUZ_Z = -.095, tipOf = k => PIVOT + (MUZ_Z - PIVOT) * k;
  const paint = (mat, name) => {
    mat.color.setHex(COLORS[name]);
    if (name !== 'Black') { mat.metalness = name === 'Steel' ? .75 : .2; mat.roughness = name === 'Steel' ? .28 : .5; }
    else { mat.metalness = .42; mat.roughness = .46; }
  };

  /* ---------- rifle and Draco furniture ---------- */
  const woodMap = akMats().wd.map;
  const furniture = {};
  function colorFurniture(gun) {
    const akg = DRACO.model(gun);
    let list = furniture[gun];
    if (!list) {
      list = furniture[gun] = [];
      const own = new Map();
      akg.traverse(o => {
        if (!o.isMesh || !o.material.map || o.material.map !== woodMap) return;
        let m = own.get(o.material);
        if (!m) { own.set(o.material, m = o.material.clone()); list.push({ m, color: m.color.clone(), rough: m.roughness }); }
        o.material = m;
      });
    }
    const name = load[gun].furniture;
    for (const F of list) {
      if (name === 'Wood') { F.m.map = woodMap; F.m.color.copy(F.color); F.m.roughness = F.rough; }
      else { F.m.map = null; F.m.color.setHex(COLORS[name]); F.m.roughness = .55; }
      F.m.needsUpdate = true;
    }
  }

  /* ---------- mounting ---------- */
  const rigs = {};
  // z of the muzzle, top of the receiver, rail and side positions for each model
  const MOUNT = {
    draco: { muz: -.262, r: .011, sight: [0, .046, .13, .95], light: [0, -.052, -.07], light2: null, side: [.033, -.006, -.07] },
    rifle: { muz: -.372, r: .011, sight: [0, .047, .13, .95], light: [0, -.052, -.09], side: [.033, -.004, -.09] },
    shotgun: { muz: -.49, r: .012, sight: [0, .012, .02, .95], light: [0, -.062, -.3], side: [.034, -.008, -.3] },
    sniper: { muz: -.7, r: .0095, sight: [0, .052, .02, .9], light: [0, -.034, -.3], side: [.03, -.004, -.29] }
  };
  function unmount(gun) { for (const o of rigs[gun]?.parts || []) o.parent && o.parent.remove(o); }
  function mountGun(gun) {
    unmount(gun);
    const L = load[gun], R = rigs[gun] = { parts: [], light: null, laser: null, root: null };
    const put = (parent, o, x, y, z) => { o.position.set(x, y, z); finish(o); parent.add(o); R.parts.push(o); return o; };
    if (gun === 'glox') {
      const V = VARIANTS[L.variant], tip = tipOf(V.k);
      R.root = U.m;
      if (L.sight === 'Red dot') put(U.sl, redDot(.82), 0, .0132, .048);
      if (L.switch === 'On') {
        const sw = new THREE.Group();
        solidBox(sw, TRIM, .02 * V.w, .019, .009, 0, 0, 0);
        solidBox(sw, BODY, .006, .006, .006, -.0115 * V.w, .002, 0);
        solidBox(sw, baseMat('Red'), .0022, .0022, .0022, -.0155 * V.w, .002, 0);
        put(U.sl, sw, 0, -.001, .0875);
      }
      let len = 0;
      if (L.muzzle !== 'None') { const d = muzzleDevice(L.muzzle, .0085); len = d.userData.len; put(U.m, d, 0, 0, tip); }
      // light under the dust cover; the laser hangs beneath it, or takes the rail itself
      const railZ = Math.min(-.052, tip + .036);
      if (L.light === 'On') R.light = put(U.m, flashlight(true), 0, -.036, railZ);
      if (L.laser === 'On') R.laser = put(U.m, laserBox(), 0, L.light === 'On' ? -.0535 : -.0305, railZ + .002);
      GM[0].userData.muz.set(gloxMuz.x, gloxMuz.y, gloxMuz.z + (tip - MUZ_Z - len) * G7K);
    } else {
      const P = MOUNT[gun], root = gun === 'shotgun' ? (GM[2].userData.sgg || GM[2]) : DRACO.model(gun);
      R.root = root;
      if (L.sight === 'Red dot') {
        put(root, redDot(P.sight[3]), P.sight[0], P.sight[1], P.sight[2]);
        if (gun === 'sniper') { const r = new THREE.Group(); solidBox(r, BODY, .022, .022, .05, 0, -.011, 0); for (const x of [-1, 1]) solidBox(r, TRIM, .004, .006, .046, x * .012, -.019, 0); put(root, r, 0, P.sight[1], P.sight[2]); }
      }
      let len = 0;
      if (gun === 'sniper') { SNIPER.configure(L); len = .055; }
      if (L.muzzle && L.muzzle !== 'None' && L.muzzle !== 'Brake') { const d = muzzleDevice(L.muzzle, P.r); len = d.userData.len; put(root, d, 0, 0, P.muz); }
      if (L.light === 'On') R.light = put(root, flashlight(true), P.light[0], P.light[1], P.light[2]);
      if (L.laser === 'On') R.laser = put(root, laserBox(), P.side[0], P.side[1], P.side[2]);
      if (gun !== 'shotgun') DRACO.muzzle(gun, len);
    }
  }

  function stats() {
    const L = load.glox, V = VARIANTS[L.variant], sw = L.switch === 'On', comp = L.muzzle === 'Compensator', supp = L.muzzle === 'Suppressor';
    Object.assign(WPN[0], {
      auto: sw, cd: sw ? .085 : V.cd, spr: sw ? V.spr + .016 : V.spr, imp: V.imp - (supp ? 2 : 0),
      k: V.kick * (comp ? .65 : supp ? .85 : 1), rc: V.rc * (comp ? .65 : 1)
    });
    AM73.cap[0] = L.mag === 'Extended 33' ? 33 : L.mag === 'Drum 50' ? 50 : V.mag;
    DRACO.cap('draco', load.draco.mag === 'Drum 75' ? 75 : 40);
  }

  const equipped = () => wi === 0 ? 'glox' : wi === 1 ? DRACO.cur : wi === 2 ? 'shotgun' : null;

  function apply(gun, slot) {
    const L = load[gun];
    stats();
    if (gun === 'glox') {
      shapeGlox(VARIANTS[L.variant]);
      paint(slideMat, L.slide);
      paint(frameMat, L.frame);
      if (gripMat) gripMat.color.setHex(L.frame === 'Black' ? 0x4c4c4e : COLORS[L.frame]);
    } else if (L.furniture && gun !== 'sniper') colorFurniture(gun);
    mountGun(gun);
    if (slot === undefined || slot === 'mag' || slot === 'magbase' || slot === 'variant') {
      if (gun !== 'shotgun') remag(gun);
    }
  }
  function set(gun, slot, value) {
    if (!OPTIONS[gun]?.[slot]?.includes(value)) return false;
    load[gun][slot] = value;
    save();
    apply(gun, slot);
    return true;
  }
  const cycle = (gun, slot, step) => { const O = OPTIONS[gun][slot]; return set(gun, slot, O[(O.indexOf(load[gun][slot]) + (step || 1) + O.length) % O.length]); };

  /* ---------- suppressed shots sound suppressed ---------- */
  const AR_sfxShot = sfxShot;
  sfxShot = function (W) {
    const g = equipped();
    // a suppressed shot is also a quiet one: hearShot (teams.js) only lets Pushes very close by hear it
    if (g && load[g].muzzle === 'Suppressor') { window.__QUIET = TNOW; MECH.play('slback', null, .55); MECH.play('action', null, .5); return; }
    return AR_sfxShot(W);
  };

  /* ---------- working light and laser for the gun in hand ---------- */
  let spot = null, beam = null, dot = null, tick = 0, reach = 8;
  const from = new V3(), dirv = new V3(), q = new Q4(), scl = new V3();
  function fx() {
    const g = equipped(), R = g && rigs[g];
    if (R && R.light) {
      if (!spot) {
        // one light for the whole session: adding or removing lights would recompile every shader
        spot = new THREE.SpotLight(0xfff2d6, 0, 18, .36, .55, 1.4);
        scene.add(spot, spot.target);
      }
      R.light.userData.tip.getWorldPosition(from);
      R.light.getWorldQuaternion(q);
      dirv.set(0, 0, -1).applyQuaternion(q);
      spot.position.copy(from);
      spot.target.position.copy(from).add(dirv);
      spot.intensity = 2.4;
    } else if (spot) spot.intensity = 0;
    const on = R && R.laser;
    if (on && !beam) {
      beam = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new V3(0, 0, 0), new V3(0, 0, -1)]),
        new THREE.LineBasicMaterial({ color: 0xff2418, transparent: true, opacity: .45, depthWrite: false }));
      dot = new THREE.Sprite(new THREE.SpriteMaterial({ map: radTex(255, 40, 30), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      beam.frustumCulled = false;
      beam.raycast = dot.raycast = () => {};
      scene.add(beam, dot);
    }
    if (!beam) return;
    beam.visible = dot.visible = !!on;
    if (!on) return;
    R.laser.userData.tip.getWorldPosition(from);
    R.laser.getWorldQuaternion(q);
    dirv.set(0, 0, -1).applyQuaternion(q);
    if (tick++ % 3 === 0) {
      RC.set(from, dirv); RC.far = 40;
      const a = RC.intersectObjects(ENV, false)[0], b = RC.intersectObjects(DMESH, false)[0];
      reach = Math.min(a ? a.distance : 40, b ? b.distance : 40);
    }
    beam.position.copy(from);
    beam.quaternion.copy(q);
    beam.scale.set(1, 1, reach);
    dot.position.copy(from).addScaledVector(dirv, Math.max(0, reach - .012));
    dot.scale.setScalar(.012 + reach * .004);
  }
  const AR_frame = frame;
  frame = function (rdt, dt) {
    AR_frame(rdt, dt);
    try { fx(); } catch (e) { bugLog('armory', e); }
  };

  for (const g in OPTIONS) apply(g);
  setW(curW());

  // the model a gun's attachments hang on, for the 3D bench
  const rootOf = gun => { if (!rigs[gun]) try { mountGun(gun); } catch (e) { } return rigs[gun] && rigs[gun].root; };
  return { OPTIONS, COLORS, VARIANTS, GUNS, MOUNT, load, set, cycle, equipped, rootOf, rig: g => rigs[g] };
})();
window.__ARMORY = ARMORY;
