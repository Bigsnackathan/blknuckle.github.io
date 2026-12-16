/* ===== Heavy melee weapons: sledgehammer, baseball bat, crowbar, pitchfork =====
   They share the hammer's slot and strike system (the same way the Draco shares the rifle's), each with its
   own model, contact points and hit profile (mass, fracture and knockout power, tearing). In VR heavy
   weapons have weight: the head lags behind a fast turn of the wrist and catches up, so a sledgehammer swing
   has to be wound up and carried through, and it lands harder the faster it travels.
   Pick them from the weapon list / wheel after the hammer. Embedded by scripts/embed-backyard-mode.mjs. */
const HEAVY = (() => {
  // hit profiles (same fields as the core's BKIND entries)
  Object.assign(BKIND, {
    sledge: { hg: 1, n: 'Кувалда', m: 5.5, lac: 1.5, fr: 4.2, ko: 2.6, J: 34, Jk: 2.8, v0: .9, bz: 'disc' },
    bat: { hg: 1, n: 'Бита', m: 1.15, lac: .45, fr: 1.7, ko: 2.1, J: 19, Jk: 1.6, v0: 1.1, bz: 'rod' },
    crowbar: { hg: 1, n: 'Монтировка', m: 1.7, lac: 1.4, fr: 2.3, ko: 1.5, J: 15, Jk: 1.5, v0: 1.1, bz: 'rod' },
    hook: { hg: 1, n: 'Крюк монтировки', m: 1.7, lac: 2.8, fr: 1.4, ko: .9, J: 12, Jk: 1.3, v0: 1.2, bz: 'claw' },
    tine: { hg: 1, n: 'Вилы', m: 1.6, lac: 3.2, fr: .7, ko: .6, J: 11, Jk: 1.2, v0: 1.0, bz: 'claw' }
  });
  Object.assign(SNDBL, { sledge: 'hammer', bat: 'stock', crowbar: 'hammer', hook: 'hammer', tine: 'stock' });

  const C = { wood: [.5, .32, .17], dark: [.12, .12, .13], steel: [.62, .65, .7], red: [.55, .1, .08], grip: [.08, .08, .09], ash: [.78, .6, .38] };
  const vc = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5, metalness: .35 });
  function build(parts) {
    const P = [], N = [], Cc = [], I = []; let off = 0;
    for (const [g, m, col] of parts) {
      g.applyMatrix4(m);
      const p = g.attributes.position, n = g.attributes.normal;
      for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(n.getX(i), n.getY(i), n.getZ(i)); Cc.push(...col); }
      if (g.index) for (const k of g.index.array) I.push(k + off); else for (let i = 0; i < p.count; i++) I.push(i + off);
      off += p.count;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(Cc, 3)); g.setIndex(I);
    const m = new THREE.Mesh(g, vc); m.castShadow = true;
    return m;
  }
  const M = (x, y, z, rx, ry, rz) => new THREE.Matrix4().compose(new V3(x, y, z), new Q4().setFromEuler(new THREE.Euler(rx || 0, ry || 0, rz || 0)), new V3(1, 1, 1));
  // a cylinder along -z from z0 to z1
  const rodZ = (r0, r1, z0, z1, seg) => { const g = new THREE.CylinderGeometry(r1, r0, Math.abs(z1 - z0), seg || 10); g.rotateX(-Math.PI / 2); g.translate(0, 0, (z0 + z1) / 2); return g; };

  const V = {
    sledge: {
      label: 'Sledgehammer', cd: .9, lag: 7, speed: 1.15, d2: .4,
      model: () => build([
        [rodZ(.016, .015, .05, -.62), new THREE.Matrix4(), C.ash],
        [rodZ(.019, .019, .06, -.1, 8), new THREE.Matrix4(), C.grip],
        [new THREE.BoxGeometry(.06, .2, .065), M(0, 0, -.64), C.dark],
        [new THREE.CylinderGeometry(.036, .036, .025, 12), M(0, -.105, -.64), C.steel],
        [new THREE.CylinderGeometry(.036, .036, .025, 12), M(0, .105, -.64), C.steel]
      ]),
      strikers: [['sf', 0, -.112, -.64, .034, 'sledge'], ['sb', 0, .112, -.64, .034, 'sledge'], ['sm', 0, 0, -.64, .04, 'sledge'], ['s1', 0, 0, -.5, .02, 'rod'], ['s2', 0, 0, -.35, .019, 'rod'], ['s3', 0, 0, -.2, .019, 'rod']]
    },
    bat: {
      label: 'Bat', cd: .55, lag: 16, speed: 1, d2: .34,
      model: () => build([
        [rodZ(.014, .016, .04, -.3, 10), new THREE.Matrix4(), C.wood],
        [rodZ(.016, .034, -.3, -.62, 12), new THREE.Matrix4(), C.wood],
        [new THREE.SphereGeometry(.034, 12, 8), M(0, 0, -.62), C.wood],
        [new THREE.CylinderGeometry(.02, .02, .015, 10), M(0, 0, .05, Math.PI / 2), C.dark],
        [rodZ(.017, .017, .03, -.12, 10), new THREE.Matrix4(), C.grip]
      ]),
      strikers: [['b1', 0, 0, -.62, .036, 'bat'], ['b2', 0, 0, -.54, .034, 'bat'], ['b3', 0, 0, -.45, .03, 'bat'], ['b4', 0, 0, -.36, .025, 'bat'], ['b5', 0, 0, -.26, .019, 'rod']]
    },
    crowbar: {
      label: 'Crowbar', cd: .6, lag: 14, speed: 1, d2: .34,
      model: () => {
        const bar = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, -.005, .07], [0, 0, -.1], [0, 0, -.55], [0, .02, -.6], [0, .06, -.615], [0, .085, -.6]].map(a => new V3(...a))), 30, .011, 6, false);
        return build([[bar, new THREE.Matrix4(), C.red], [new THREE.BoxGeometry(.03, .006, .03), M(0, -.008, .085, -.2), C.dark]]);
      },
      strikers: [['c1', 0, .07, -.615, .016, 'hook'], ['c2', 0, .03, -.605, .016, 'crowbar'], ['c3', 0, 0, -.52, .015, 'crowbar'], ['c4', 0, 0, -.42, .014, 'crowbar'], ['c5', 0, 0, -.3, .014, 'crowbar'], ['c6', 0, 0, -.18, .014, 'rod']]
    },
    pitchfork: {
      label: 'Pitchfork', cd: .7, lag: 11, speed: 1, d2: .8,
      model: () => {
        const parts = [[rodZ(.015, .014, .12, -.85, 10), new THREE.Matrix4(), C.ash], [new THREE.BoxGeometry(.17, .018, .018), M(0, 0, -.86), C.dark], [rodZ(.02, .012, -.84, -.9, 8), new THREE.Matrix4(), C.dark]];
        for (let i = 0; i < 4; i++) parts.push([rodZ(.0055, .002, -.86, -1.1, 6), M(-.072 + i * .048, 0, 0), C.steel]);
        return build(parts);
      },
      strikers: [['t0', -.072, 0, -1.09, .008, 'tine'], ['t1', -.024, 0, -1.09, .008, 'tine'], ['t2', .024, 0, -1.09, .008, 'tine'], ['t3', .072, 0, -1.09, .008, 'tine'], ['t4', 0, 0, -.9, .02, 'rod'], ['t5', 0, 0, -.6, .016, 'rod']]
    }
  };
  // models hang under the hammer's group; the hammer's own meshes are hidden while a variant is out
  const own = HGRP.children.slice();
  for (const k in V) { const m = V[k].model(); m.visible = false; HGRP.add(m); V[k].mesh = m; }
  let cur = 'hammer';
  for (const k in V) { V[k].index = WPN.length; WPN.push({ n: V[k].label, blunt: true, nogun: true, heavy: k, cd: V[k].cd, rc: 0, dmg: 0, pel: 1, imp: 0, mz: 0 }); }
  const variantAt = n => Object.keys(V).find(k => V[k].index === n);

  function use(name) {
    cur = name;
    for (const o of own) o.visible = name === 'hammer';
    for (const k in V) V[k].mesh.visible = k === name;
    WPN[WI_HAM].cd = name === 'hammer' ? .42 : V[name].cd;
    if (VR.on && VR.R && HGRP.parent === VR.R.grip) HGRP.quaternion.copy(HQT);
  }
  const HV_curW = window.__curW;
  window.__curW = () => cur !== 'hammer' && wi === WI_HAM ? V[cur].index : HV_curW ? HV_curW() : wi;
  const HV_setW = setW;
  setW = function (i) {
    const n = ((i % WPN.length) + WPN.length) % WPN.length, v = variantAt(n);
    if (v) { use(v); HV_setW(WI_HAM); }
    else { if (n === WI_HAM) use('hammer'); HV_setW(i); }
    if (cur !== 'hammer' && wi === WI_HAM) { const e = $('wpn'); if (e) e.textContent = V[cur].label; }
  };
  const HV_wpnKey = wpnKey;
  wpnKey = function (i) { return variantAt(i) ? HV_wpnKey(WI_HAM) : HV_wpnKey(i); };

  // VR contact points along the chosen weapon
  const HV_str = mStrikers;
  mStrikers = function (c) {
    const L = HV_str(c);
    if (cur === 'hammer' || c !== VR.R || !WPN[wi].blunt || wi !== WI_HAM || HGRP.parent !== c.grip || !L.n) return L;
    HGRP.updateMatrixWorld(true);
    const Mw = HGRP.matrixWorld;
    L.n = 0;
    for (const [id, x, y, z, r, kind] of V[cur].strikers) {
      let e = L.a[L.n];
      if (!e) e = L.a[L.n] = { id: '', p: new V3(), r: 0, kind: '', ax: new V3(), gun: false };
      e.id = cur[0] + id; e.p.set(x, y, z).applyMatrix4(Mw); e.r = r; e.kind = kind; e.gun = false; e.ax.set(0, 0, -1).transformDirection(Mw);
      L.n++;
    }
    return L;
  };
  // without a headset: the swing uses the weapon's own hit profile and speed
  const HV_shoot = meleeShoot;
  meleeShoot = function (W) {
    HV_shoot(W);
    if (cur === 'hammer' || wi !== WI_HAM || !M2.pend) return;
    const S = V[cur].strikers.find(s => s[5] !== 'rod');
    M2.pend.kind = S[5]; M2.pend.V.multiplyScalar(V[cur].speed * (cur === 'pitchfork' ? .8 : 1.05));
    if (cur === 'pitchfork') { M2.pend.V.y += 2.5; }
  };

  // weight: in VR the weapon's head trails a fast wrist turn
  const GQ = new Q4(), TQ = new Q4(), AQ = new Q4(), IQ = new Q4();
  let lagQ = null;
  const HV_frame = frame;
  frame = function (rdt, dt) {
    HV_frame(rdt, dt);
    try {
      // on a flat screen the long ones are held further back so the head sits where the hammer's does
      if (cur !== 'hammer') V[cur].mesh.position.z = HGRP.parent === cam ? V[cur].d2 : 0;
      const R = VR.on && VR.R;
      if (!R || cur === 'hammer' || wi !== WI_HAM || HGRP.parent !== R.grip) { lagQ = null; return; }
      R.grip.getWorldQuaternion(GQ);
      TQ.copy(GQ).multiply(HQT);
      if (!lagQ) lagQ = TQ.clone();
      lagQ.slerp(TQ, 1 - Math.exp(-V[cur].lag * Math.max(rdt, 1 / 240)));
      if (lagQ.angleTo(TQ) > .9) lagQ.slerp(TQ, .5);
      HGRP.quaternion.copy(IQ.copy(GQ).invert().multiply(lagQ));
    } catch (e) { bugLog('heavy', e); }
  };
  // a front kick (K on a keyboard): shoves the Push in front of you off its feet
  const KF = new V3();
  function kick() {
    cam.getWorldDirection(KF); KF.y = 0; KF.normalize();
    let best = null, bd = 1.45;
    for (const d of DOLLS) {
      if (d.crowd) continue;
      const p = d.P.pelvis.b.position, dx = p.x - PL.x, dz = p.z - PL.z, dist = Math.hypot(dx, dz);
      if (dist > bd || dist < .05 || (dx * KF.x + dz * KF.z) / dist < .5) continue;
      best = d; bd = dist;
    }
    try { sfxWhoosh(7); } catch (e) { }
    if (!best || best.P.belly.loose) return;
    const b = best.P.belly.b, at = new V3(b.position.x, b.position.y, b.position.z);
    try { bluntHit(best, 'belly', at.clone().addScaledVector(KF, -.1), KF.clone().negate(), KF.clone().multiplyScalar(6.5), { kind: 'stock' }); } catch (e) { bugLog('kick', e); }
    b.applyImpulse(new CV(KF.x * 55, 14, KF.z * 55), new CV(at.x, at.y, at.z));
    if (!best.rag) try { startFallStep(best, KF.x, KF.z, { imp: 1.8 }); } catch (e) { }
  }
  addEventListener('keydown', e => {
    if (e.code !== 'KeyK' || e.repeat || VR.on || /INPUT|SELECT|TEXTAREA/.test((e.target || {}).tagName || '')) return;
    kick();
  });
  return { kick, V, use, get cur() { return cur; }, pts: () => { const L = mStrikers(VR.R); return [...Array(L.n)].map((_, i) => [L.a[i].kind, ...L.a[i].p.toArray()]); } };
})();
window.__HEAVY = HEAVY;
