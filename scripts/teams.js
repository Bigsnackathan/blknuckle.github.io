// Teams and battles: two coloured teams of Pushes with their own weapon and behaviour.
//  - Aggressive: hunts the nearest enemy.  Wander: strolls until it hears a shot, is shot at or has a gun pointed at it.
//  - AI off: stands still.  No friendly fire.  The player picks a colour (or stays neutral) and is a target for the other side.
// Embedded by scripts/embed-backyard-mode.mjs after loadout.js.
const TEAMS = (() => {
  const KEY = 'blk.teams.v1';
  const WEAPONS = ['Fists', 'Knife', 'Bat', 'Grabber', 'Glox', 'Draco', 'Shotgun', 'Mixed'];
  const MODES = ['Aggressive', 'Wander', 'AI off'];
  const COLORS = { Red: 0xc8322a, Blue: 0x2a62d0 };
  const S = { player: 'Neutral', t1: 'Red', w1: 'Glox', w2: 'Draco', m1: 'Aggressive', m2: 'Aggressive', n1: 4, n2: 4, o1: 'Uniform', o2: 'Uniform' };
  const OUTFITS = () => ['Uniform', ...(window.__WARDROBE ? Object.keys(__WARDROBE.PRESETS).filter(n => n !== 'Push classic') : []), 'Random', 'Push shorts'];
  try { Object.assign(S, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { } };
  const colorOf = t => t === 1 ? S.t1 : t === 2 ? (S.t1 === 'Red' ? 'Blue' : 'Red') : null;
  const playerTeam = () => S.player === 'Neutral' ? 0 : (S.player === S.t1 ? 1 : 2);
  const weaponOf = t => S['w' + t], modeOf = t => S['m' + t];
  // a Push can carry its own weapon (Mixed teams, a stolen gun, waves)
  const wOf = d => d.tmW || weaponOf(d.team);
  const MIXED = ['Knife', 'Bat', 'Grabber', 'Glox', 'Glox', 'Draco', 'Shotgun', 'Fists'];
  // close-combat weapons: damage to the player, reach, swing rhythm, rush speed
  const MELEE = {
    Fists: { dmg: [8, 14], reach: .85, cd: [.7, 1.2], speed: 2.6, swing: .22 },
    Knife: { dmg: [16, 24], reach: .95, cd: [.5, .85], speed: 3.5, swing: .2, blade: true },
    Bat: { dmg: [15, 23], reach: 1.2, cd: [.85, 1.25], speed: 3.1, swing: .32, heavy: true },
    Grabber: { dmg: [4, 7], reach: .8, cd: [1, 1.5], speed: 3.8, swing: .25, grab: true }
  };

  // weapon handling for Pushes: which player weapon it fires, how far it likes to fight, cadence, magazine
  const GUN = {
    Glox: { wi: 0, range: 10, far: 30, cd: [.32, .55], mag: 17, reload: 1.9, spread: .011, muzzle: [0, .05, .13], two: false },
    Draco: { wi: 1, range: 17, far: 55, cd: [.09, .12], burst: [3, 6], rest: [.35, .8], mag: 30, reload: 2.6, spread: .014, muzzle: [0, .05, .46], two: true },
    Shotgun: { wi: 2, range: 8, far: 18, cd: [.85, 1.15], mag: 6, reload: 3.2, spread: .01, muzzle: [0, .06, .64], two: true }
  };

  /* ---------- simple gun models for Pushes (shared geometry and material) ---------- */
  const gunMat = new THREE.MeshStandardMaterial({ color: 0x1d1f22, roughness: .5, metalness: .4 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x6b4022, roughness: .75 });
  const boxG = new THREE.BoxGeometry(1, 1, 1);
  // each gun is one merged mesh with vertex colours: one draw call per armed Push
  function part(g, m, sx, sy, sz, x, y, z, rx) {
    const geo = boxG.clone().toNonIndexed();
    geo.applyMatrix4(new THREE.Matrix4().compose(new V3(x, y, z), new Q4().setFromEuler(new THREE.Euler(rx || 0, 0, 0)), new V3(sx, sy, sz)));
    const c = m === woodMat ? [.42, .25, .13] : m === steelMat ? [.72, .75, .78] : [.11, .12, .13], n = geo.attributes.position.count, col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) col.set(c, i * 3);
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    (g.userData.parts || (g.userData.parts = [])).push(geo);
  }
  const vcMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .55, metalness: .3 });
  const merged = {};
  function bake(name, g) {
    if (!merged[name]) {
      const list = g.userData.parts;
      let n = 0;
      for (const q of list) n += q.attributes.position.count;
      const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3);
      let at = 0;
      for (const q of list) { pos.set(q.attributes.position.array, at * 3); nor.set(q.attributes.normal.array, at * 3); col.set(q.attributes.color.array, at * 3); at += q.attributes.position.count; q.dispose(); }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
      merged[name] = geo;
    }
    const m = new THREE.Mesh(merged[name], vcMat);
    m.castShadow = true;
    return m;
  }
  const steelMat = new THREE.MeshStandardMaterial({ color: 0xb8bec6, roughness: .3, metalness: .8 });
  const TEMPLATE = {
    Knife: () => { const g = new THREE.Group(); part(g, gunMat, .024, .03, .11, 0, 0, 0); part(g, steelMat, .006, .028, .17, 0, .004, .14); return g; },
    Bat: () => { const g = new THREE.Group(); part(g, woodMat, .03, .03, .3, 0, 0, .08); part(g, woodMat, .046, .046, .36, 0, 0, .4); part(g, woodMat, .056, .056, .12, 0, 0, .62); return g; },
    Glox: () => { const g = new THREE.Group(); part(g, gunMat, .03, .034, .19, 0, .045, .035); part(g, gunMat, .028, .1, .045, 0, -.01, -.025, .25); return g; },
    Draco: () => {
      const g = new THREE.Group();
      part(g, gunMat, .042, .06, .3, 0, .04, .09); part(g, gunMat, .018, .018, .2, 0, .052, .34);
      part(g, woodMat, .048, .048, .15, 0, .045, .2); part(g, gunMat, .03, .16, .06, 0, -.045, .14, .38);
      part(g, gunMat, .03, .09, .04, 0, -.02, -.02, .3); return g;
    },
    Shotgun: () => {
      const g = new THREE.Group();
      part(g, gunMat, .045, .06, .28, 0, .04, .07); part(g, gunMat, .022, .022, .46, 0, .062, .41);
      part(g, woodMat, .042, .042, .15, 0, .028, .33); part(g, woodMat, .04, .09, .3, 0, .0, -.2, -.12);
      part(g, gunMat, .03, .085, .04, 0, -.02, -.02, .3); return g;
    }
  };

  /* ---------- team marks: headband and armbands ---------- */
  const markMat = { Red: new THREE.MeshStandardMaterial({ color: COLORS.Red, roughness: .7 }), Blue: new THREE.MeshStandardMaterial({ color: COLORS.Blue, roughness: .7 }) };
  const bandG = new THREE.TorusGeometry(.104, .018, 5, 16), armG = new THREE.TorusGeometry(.054, .02, 5, 12);
  bandG.rotateX(Math.PI / 2); armG.rotateX(Math.PI / 2);
  function dress(d) {
    undress(d);
    const c = colorOf(d.team);
    if (!c) return;
    const m = markMat[c];
    const marks = [['head', new THREE.Mesh(bandG, m), [0, .035, 0]], ['uaL', new THREE.Mesh(armG, m), [0, .06, 0]], ['uaR', new THREE.Mesh(armG, m), [0, .06, 0]]];
    for (const [, o] of marks) scene.add(o);
    d.tmMarks = marks;
    let w = weaponOf(d.team);
    if (w === 'Mixed' && !d.tmW) d.tmW = MIXED[ri(MIXED.length)];
    w = wOf(d);
    if (TEMPLATE[w]) { d.tmGun = merged[w] ? bake(w) : bake(w, TEMPLATE[w]()); d.tmGun.userData.melee = !GUN[w]; scene.add(d.tmGun); }
    try { if (window.__WARDROBE) __WARDROBE.npcDress(d); } catch (e) { }
  }
  function undress(d) {
    if (d.tmMarks) for (const [, o] of d.tmMarks) scene.remove(o);
    if (d.tmGun) scene.remove(d.tmGun);
    d.tmMarks = d.tmGun = null;
  }
  const TV = new V3(), TQ = new Q4();
  function syncMarks(d) {
    if (!d.tmMarks) return;
    for (const [k, o, off] of d.tmMarks) {
      const P = d.P[k];
      if (!P || P.loose) { o.visible = false; continue; }
      const b = P.b;
      o.visible = true;
      TQ.set(b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w);
      o.position.set(off[0], off[1], off[2]).applyQuaternion(TQ).add(TV.set(b.position.x, b.position.y, b.position.z));
      o.quaternion.copy(TQ);
    }
  }

  /* ---------- brain ---------- */
  const brain = d => d.tm || (d.tm = { alert: 0, target: null, seeT: 0, sees: false, cool: .5, burst: 0, mag: 0, reload: 0, pitch: 0, aim: 0, punch: 0, strafe: Math.random() < .5 ? 1 : -1, strafeT: 0, lastSeen: null, ff: 0 });
  const RCT = new THREE.Raycaster(), RO = new V3(), RD = new V3(), HEADP = new V3();
  function headOf(d, out) { const p = d.P.head.b.position; return out.set(p.x, p.y, p.z); }
  function chestOf(d, out) { const p = d.P.chest.b.position; return out.set(p.x, p.y, p.z); }
  const playerAlive = () => PH.hp > 0 && !GHOST;
  function enemyOk(e) { return e.alive && e.conc >= 30 && e.st !== 'unconscious' && !e.tmFake && !(e.tm && e.tm.hurt === 'beg') && !(e.rag && e.st !== 'crawl' && e.st !== 'down'); }
  function los(from, to) {
    RD.subVectors(to, from);
    const L = RD.length();
    if (L < .01) return true;
    RCT.set(from, RD.divideScalar(L)); RCT.far = L - .25;
    return RCT.intersectObjects(ENV, false).length === 0;
  }
  // nearest enemy: other team's Pushes, and the player when they wear the other colour
  function pickTarget(d, B) {
    let best = null, bd = 1e9;
    headOf(d, HEADP);
    for (const e of DOLLS) {
      if (e === d || !e.team || e.team === d.team || !enemyOk(e)) continue;
      const dist = Math.hypot(e.x - d.x, e.z - d.z);
      if (dist > 70 || dist >= bd) continue;
      bd = dist; best = e;
    }
    const pt = playerTeam();
    if (pt && pt !== d.team && playerAlive()) {
      const dist = Math.hypot(PL.x - d.x, PL.z - d.z);
      if (dist < bd) { bd = dist; best = 'player'; }
    }
    B.target = best;
    B.dist = bd;
    if (best) {
      const tp = targetPoint(best, new V3());
      B.sees = los(HEADP, tp);
      if (B.sees) B.lastSeen = tp.clone();
    } else B.sees = false;
  }
  function targetPoint(t, out) {
    if (t === 'player') return out.set(cam.position.x, cam.position.y - .3, cam.position.z);
    return chestOf(t, out);
  }

  /* ---------- player health (only matters when someone is shooting at you) ---------- */
  const PH = { hp: 100, lastHit: -9, down: 0 };
  const vign = document.createElement('div');
  vign.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:9;opacity:0;transition:opacity .25s;background:radial-gradient(ellipse at center,rgba(150,0,0,0) 45%,rgba(150,0,0,.75) 100%)';
  document.body.append(vign);
  const hpBar = document.createElement('div');
  hpBar.style.cssText = 'position:fixed;left:50%;bottom:calc(env(safe-area-inset-bottom,0px) + 8px);transform:translateX(-50%);width:160px;height:8px;border-radius:4px;background:rgba(0,0,0,.45);z-index:8;display:none;overflow:hidden';
  const hpFill = document.createElement('div');
  hpFill.style.cssText = 'height:100%;width:100%;background:#e14a3b';
  hpBar.append(hpFill); document.body.append(hpBar);
  const vrRed = new THREE.Mesh(new THREE.SphereGeometry(.3, 12, 8), new THREE.MeshBasicMaterial({ color: 0x8a0000, transparent: true, opacity: 0, side: THREE.BackSide, depthTest: false }));
  vrRed.renderOrder = 999; vrRed.visible = false;
  cam.add(vrRed);
  let redA = 0;
  function hurtPlayer(n, from) {
    if (PH.hp <= 0) return;
    n *= PH.armor || 1;
    PH.hp -= n; PH.lastHit = TNOW;
    redA = Math.min(1, redA + n / 35);
    try { if (VR.on) { if (VR.R) vrPulse(VR.R, .6, 60); if (VR.L) vrPulse(VR.L, .6, 60); } } catch (e) { }
    if (PH.hp <= 0) {
      PH.hp = 0; PH.down = 3;
      toast('You were taken out');
    }
  }
  function playerTick(dt) {
    if (PH.down > 0) {
      PH.down -= dt;
      redA = Math.max(redA, .9);
      if (PH.down <= 0) respawn();
    } else if (TNOW - PH.lastHit > 5 && PH.hp < 100) PH.hp = Math.min(100, PH.hp + dt * 6);
    redA = Math.max(0, redA - dt * .8);
    vign.style.opacity = redA.toFixed(2);
    vrRed.visible = VR.on && redA > .02;
    vrRed.material.opacity = redA * .45;
    const show = playerTeam() && active();
    hpBar.style.display = show && !VR.on ? '' : 'none';
    if (show) hpFill.style.width = PH.hp.toFixed(0) + '%';
  }
  function respawn() {
    PH.hp = 100; PH.lastHit = TNOW;
    const s = spawnPoint();
    PL.x = s.x; PL.z = s.z; PL.feet = s.y || 0; PL.vy = 0;
    if (VR.on) try { vrRecenter(s.x, s.z, s.yaw || 0); } catch (e) { }
    toast('Respawned');
  }
  function spawnPoint() {
    if (typeof WORLD !== 'undefined' && WORLD.active) return WORLD.spawn(playerTeam());
    return { x: 0, z: 10.5, yaw: 0 };
  }
  // closest approach of a shot to the player's body (feet to head)
  const PA = new V3(), PB = new V3(), W0 = new V3();
  function rayHitsPlayer(o, dir, far) {
    if (!playerAlive()) return 0;
    PA.set(PL.x, PL.feet + .25, PL.z); PB.set(cam.position.x, cam.position.y + .05, cam.position.z);
    const u = dir, v = PB.clone().sub(PA), w = W0.subVectors(o, PA);
    const a = 1, b = u.dot(v), c = v.dot(v), dd = u.dot(w), e = v.dot(w), D = a * c - b * b;
    let sc, tc;
    if (D < 1e-6) { sc = 0; tc = b > c ? dd / b : e / c; }
    else { sc = (b * e - c * dd) / D; tc = (a * e - b * dd) / D; }
    tc = clamp(tc, 0, 1);
    if (sc < 0 || sc > far) return 0;
    const pc = o.clone().addScaledVector(u, sc), qc = PA.clone().lerp(PB, tc);
    if (pc.distanceTo(qc) > .24) return 0;
    return tc > .85 ? 2 : 1;
  }

  /* ---------- shooting ---------- */
  let SHOOTER = null, shotSnd = 0;
  const MZ = new V3(), AIMP = new V3(), DIRV = new V3();
  function fire(d, B, G) {
    const W = WPN[G.wi];
    if (!W || !d.tmGun) return;
    d.tmGun.updateMatrixWorld();
    MZ.set(G.muzzle[0], G.muzzle[1], G.muzzle[2]).applyMatrix4(d.tmGun.matrixWorld);
    targetPoint(B.target, AIMP);
    // aim a little high or low on the body, and less steady while moving or under fire
    if (B.target !== 'player') AIMP.y += rnd(-.35, .3);
    const spread = G.spread * (1 + d.spd * .4 + (TNOW - (d.tmHitT || -9) < 1.5 ? .8 : 0)) * (1 + Math.max(0, B.dist - G.range) / 45);
    SHOOTER = d;
    try {
      for (let i = 0; i < (W.pel || 1); i++) {
        DIRV.subVectors(AIMP, MZ).normalize();
        const sp = W.pel > 1 ? spread + W.spr * .9 : spread;
        DIRV.x += rnd(-1, 1) * sp; DIRV.y += rnd(-1, 1) * sp; DIRV.z += rnd(-1, 1) * sp;
        DIRV.normalize();
        const hit = B.target === 'player' ? rayHitsPlayer(MZ, DIRV, MZ.distanceTo(AIMP) + 2) : 0;
        if (hit) { hurtPlayer((W.pel > 1 ? 9 : G.wi === 1 ? 26 : 22) * (hit === 2 ? 2 : 1), d); tracer(MZ, DIRV, MZ.distanceTo(AIMP)); continue; }
        bullet(MZ.clone(), DIRV.clone(), W);
        tracer(MZ, DIRV, 40);
      }
    } catch (e) { bugLog('teamFire', e); }
    SHOOTER = null;
    flash(d, MZ);
    // sound and other Pushes reacting to it, a few per second at most
    if (shotSnd <= 0) {
      shotSnd = .06;
      try {
        if (W.pel > 1) { const b = SND.buf.shotgun; if (b) sndPlay(b, MZ.clone(), { g: 1, off: SND.sgShot || .765, dur: 1.15, max: 80, ref: 3, wet: .35, tag: 'shot' }); }
        else sndRec(W.auto ? 'shotR' : 'shotP', MZ.clone(), { g: .95, max: 80, ref: 3, wet: .35, tag: 'shot' });
      } catch (e) { }
    }
    try { hearShot(MZ.clone()); } catch (e) { }
  }

  // bullet tracers and muzzle flashes: one pooled line set and a few sprites
  const TR_N = 32, trPos = new Float32Array(TR_N * 6), trAge = new Float32Array(TR_N).fill(9);
  const trGeo = new THREE.BufferGeometry();
  trGeo.setAttribute('position', new THREE.BufferAttribute(trPos, 3));
  const trLines = new THREE.LineSegments(trGeo, new THREE.LineBasicMaterial({ color: 0xffe2a0, transparent: true, opacity: .55 }));
  trLines.frustumCulled = false; scene.add(trLines);
  let trI = 0;
  const TE = new V3();
  function tracer(o, dir, len) {
    RCT.set(o, dir); RCT.far = len;
    const h = RCT.intersectObjects(ENV, false)[0];
    TE.copy(o).addScaledVector(dir, h ? h.distance : len);
    const i = trI++ % TR_N;
    trPos.set([o.x, o.y, o.z, TE.x, TE.y, TE.z], i * 6);
    trAge[i] = 0;
    trGeo.attributes.position.needsUpdate = true;
  }
  const flashMat = new THREE.SpriteMaterial({ color: 0xffc46a, transparent: true, opacity: .9, depthWrite: false });
  const flashes = [];
  for (let i = 0; i < 8; i++) { const s = new THREE.Sprite(flashMat); s.scale.set(.16, .16, .16); s.visible = false; scene.add(s); flashes.push({ s, t: 0 }); }
  let flI = 0;
  function flash(d, p) { const f = flashes[flI++ % flashes.length]; f.s.position.copy(p); f.s.visible = true; f.t = .05; }
  function fxTick(dt) {
    let any = false;
    for (let i = 0; i < TR_N; i++) {
      if (trAge[i] > 5) continue;
      trAge[i] += dt;
      if (trAge[i] > .06) { trAge[i] = 9; for (let k = 0; k < 6; k++) trPos[i * 6 + k] = 0; any = true; }
    }
    if (any) trGeo.attributes.position.needsUpdate = true;
    for (const f of flashes) if (f.s.visible && (f.t -= dt) <= 0) f.s.visible = false;
    shotSnd -= dt;
  }

  /* ---------- fists ---------- */
  const NV = new V3(), VV = new V3(), PP = new V3();
  function punch(d, B, M) {
    M = M || MELEE.Fists;
    try { if (window.SFXR) SFXR.play('whoosh', d.P.laR.b.position, { g: .25, rate: 2.6, wet: .1 }); } catch (e) { }
    if (B.target === 'player') {
      hurtPlayer(rnd(M.dmg[0], M.dmg[1]), d);
      try { if (window.SFXR) SFXR.play(M.blade ? 'meat' : M.heavy ? 'skull' : 'punch', cam.position.clone(), { g: .8, wet: .1 }); } catch (e) { }
      return;
    }
    const t = B.target, k = Math.random() < .6 ? 'head' : 'chest', b = t.P[k] && t.P[k].b;
    if (!b || t.P[k].loose) return;
    PP.set(b.position.x, b.position.y, b.position.z);
    VV.set(PP.x - d.x, 0, PP.z - d.z).normalize();
    NV.copy(VV).negate();
    VV.multiplyScalar(rnd(5.5, 8.5));
    PP.addScaledVector(NV, .09);
    if (M.heavy) VV.multiplyScalar(1.6);
    try { bluntHit(t, k, PP, NV, VV, { kind: M.heavy ? 'hammer' : 'fist', npc: true }); } catch (e) { bugLog('teamPunch', e); }
    if (M.blade) try {
      const tb = t.P[k].b, lp = new CV(), ln = new CV();
      tb.pointToLocalFrame(new CV(PP.x, PP.y, PP.z), lp); tb.vectorToLocalFrame(new CV(NV.x, NV.y, NV.z), ln);
      addWound(t, k, lp, ln, .0016, false, ['ножевое ранение'], false);
    } catch (e) { bugLog('teamStab', e); }
  }


  /* ---------- pathfinding: a walk grid per map, A* with straight-line shortcuts ---------- */
  const NAV = { key: '', cs: .5, w: 0, h: 0, x0: 0, z0: 0, free: null, obN: -1 };
  function navKey() { return (typeof WORLD !== 'undefined' && WORLD.active ? WORLD.name : 'arena') + ':' + OB.length; }
  function navBuild() {
    const k = navKey();
    if (NAV.key === k) return;
    NAV.key = k;
    const b = typeof WORLD !== 'undefined' && WORLD.active ? WORLD.bounds : [-21.6, 21.6, -21.6, 21.6];
    NAV.x0 = b[0]; NAV.z0 = b[2];
    NAV.w = Math.ceil((b[1] - b[0]) / NAV.cs); NAV.h = Math.ceil((b[3] - b[2]) / NAV.cs);
    NAV.free = new Uint8Array(NAV.w * NAV.h);
    for (let j = 0; j < NAV.h; j++) for (let i = 0; i < NAV.w; i++)
      NAV.free[j * NAV.w + i] = dollBlocked(NAV.x0 + (i + .5) * NAV.cs, NAV.z0 + (j + .5) * NAV.cs, 0) ? 0 : 1;
    NAV.g = new Float32Array(NAV.w * NAV.h); NAV.from = new Int32Array(NAV.w * NAV.h); NAV.seen = new Uint32Array(NAV.w * NAV.h); NAV.stamp = 0;
  }
  const cellOf = (x, z) => [clamp(Math.floor((x - NAV.x0) / NAV.cs), 0, NAV.w - 1), clamp(Math.floor((z - NAV.z0) / NAV.cs), 0, NAV.h - 1)];
  function nearFree(i, j) {
    if (NAV.free[j * NAV.w + i]) return [i, j];
    for (let r = 1; r < 6; r++) for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) {
      const a = i + di, b = j + dj;
      if (a >= 0 && b >= 0 && a < NAV.w && b < NAV.h && NAV.free[b * NAV.w + a]) return [a, b];
    }
    return null;
  }
  function clearLine(ax, az, bx, bz, gy) {
    const L = Math.hypot(bx - ax, bz - az), n = Math.ceil(L / .35);
    for (let i = 1; i <= n; i++) { const t = i / n; if (dollBlocked(ax + (bx - ax) * t, az + (bz - az) * t, gy)) return false; }
    return true;
  }
  const HEAP = [];
  function findPath(ax, az, bx, bz) {
    navBuild();
    const s = nearFree(...cellOf(ax, az)), e = nearFree(...cellOf(bx, bz));
    if (!s || !e) return null;
    const W = NAV.w, st = ++NAV.stamp, si = s[1] * W + s[0], ei = e[1] * W + e[0];
    const hf = i => { const dx = Math.abs(i % W - e[0]), dz = Math.abs((i / W | 0) - e[1]); return Math.max(dx, dz) + .414 * Math.min(dx, dz); };
    HEAP.length = 0;
    const push = (f, i) => { HEAP.push([f, i]); let c = HEAP.length - 1; while (c) { const p = (c - 1) >> 1; if (HEAP[p][0] <= HEAP[c][0]) break; [HEAP[p], HEAP[c]] = [HEAP[c], HEAP[p]]; c = p; } };
    const pop = () => { const top = HEAP[0], last = HEAP.pop(); if (HEAP.length) { HEAP[0] = last; let c = 0; for (;;) { const l = 2 * c + 1, r = l + 1; let m = c; if (l < HEAP.length && HEAP[l][0] < HEAP[m][0]) m = l; if (r < HEAP.length && HEAP[r][0] < HEAP[m][0]) m = r; if (m === c) break; [HEAP[m], HEAP[c]] = [HEAP[c], HEAP[m]]; c = m; } } return top; };
    NAV.seen[si] = st; NAV.g[si] = 0; NAV.from[si] = -1;
    push(hf(si), si);
    let found = false, n = 0;
    while (HEAP.length && n++ < 9000) {
      const [, i] = pop();
      if (i === ei) { found = true; break; }
      const x = i % W, z = i / W | 0, g0 = NAV.g[i];
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dz) continue;
        const nx = x + dx, nz = z + dz;
        if (nx < 0 || nz < 0 || nx >= W || nz >= NAV.h) continue;
        const j = nz * W + nx;
        if (!NAV.free[j]) continue;
        if (dx && dz && (!NAV.free[z * W + nx] || !NAV.free[nz * W + x])) continue;
        const g = g0 + (dx && dz ? 1.414 : 1);
        if (NAV.seen[j] === st && NAV.g[j] <= g) continue;
        NAV.seen[j] = st; NAV.g[j] = g; NAV.from[j] = i;
        push(g + hf(j), j);
      }
    }
    if (!found) return null;
    const pts = [];
    for (let i = ei; i !== -1; i = NAV.from[i]) pts.push([NAV.x0 + (i % W + .5) * NAV.cs, NAV.z0 + ((i / W | 0) + .5) * NAV.cs]);
    pts.reverse();
    // shortcut: keep only the corners we cannot see past
    const out = [];
    let cx = ax, cz = az, k = 0;
    while (k < pts.length - 1) {
      let far = k + 1;
      for (let m = pts.length - 1; m > k + 1; m--) if (clearLine(cx, cz, pts[m][0], pts[m][1], 0)) { far = m; break; }
      out.push(pts[far]); cx = pts[far][0]; cz = pts[far][1]; k = far;
    }
    out.push([bx, bz]);
    return out;
  }
  // direction to walk toward (tx, tz): straight when the way is clear, otherwise along a path
  function steer(d, B, tx, tz, dt) {
    if (clearLine(d.x, d.z, tx, tz, d.gy)) { B.path = null; const L = Math.hypot(tx - d.x, tz - d.z) || 1; return [(tx - d.x) / L, (tz - d.z) / L]; }
    B.pathT = (B.pathT || 0) - dt;
    if (!B.path || B.pathT <= 0 || Math.hypot(B.goal[0] - tx, B.goal[1] - tz) > 2.5) {
      B.pathT = rnd(1, 1.6); B.goal = [tx, tz];
      B.path = findPath(d.x, d.z, tx, tz);
    }
    const P = B.path;
    if (!P || !P.length) { const L = Math.hypot(tx - d.x, tz - d.z) || 1; return [(tx - d.x) / L, (tz - d.z) / L]; }
    while (P.length > 1 && Math.hypot(P[0][0] - d.x, P[0][1] - d.z) < .45) P.shift();
    const L = Math.hypot(P[0][0] - d.x, P[0][1] - d.z) || 1;
    return [(P[0][0] - d.x) / L, (P[0][1] - d.z) / L];
  }

  /* ---------- thinking ---------- */
  const active = () => DOLLS.some(d => d.team);
  function canControl(d) {
    return d.team && d.alive && !d.rag && !d.hold && !d.stag && !d.fst && d.conc >= 35 && d.st !== 'getup' && d.st !== 'grabbed' && d.st !== 'gsit' && !isHeld(d) && !(typeof YARD !== 'undefined' && YARD.active);
  }
  function move(d, mx, mz, dt) {
    const x = d.x, z = d.z;
    let moved = false;
    if (!dollBlocked(d.x + mx, d.z, d.gy)) { d.x += mx; moved = true; }
    if (!dollBlocked(d.x, d.z + mz, d.gy)) { d.z += mz; moved = true; }
    if (!moved && (mx || mz)) {
      // slide around whatever is in the way
      const s = d.tm.strafe;
      if (!dollBlocked(d.x - mz * s, d.z + mx * s, d.gy)) { d.x -= mz * s; d.z += mx * s; } else d.tm.strafe = -s;
    }
    d.vx = dt > 0 ? (d.x - x) / dt : 0; d.vz = dt > 0 ? (d.z - z) / dt : 0;
    d.spd = Math.hypot(d.vx, d.vz);
    d.gy = groundY(d.x, d.z, d.gy);
  }
  /* ---------- grabbers: wrestle the gun out of the player's hands ---------- */
  const GUNW = () => { const W = WPN[wi]; return W && !W.nogun; };
  function grabTick(d, B, dist, dt) {
    if (B.grabT > 0) {
      // let go when it gets hurt, knocked away or the player backs off
      if (d.pain > B.grabPain + 18 || dist > 1.25 || !GUNW()) { B.grabT = 0; B.punch = rnd(1, 1.6); toast('You shook it off'); return false; }
      B.grabT -= dt;
      move(d, 0, 0, dt); d.st = 'tmAim';
      if (VR.on) { try { if (VR.R) vrPulse(VR.R, .5, 30); if (VR.L) vrPulse(VR.L, .4, 30); } catch (e) { } }
      else PL.yaw += Math.sin(TNOW * 47) * .012;
      if (B.grabT <= 0) {
        const from = WPN[wi], stolen = wi === 0 ? 'Glox' : wi === 2 ? 'Shotgun' : 'Draco';
        setW(4);
        d.tmW = stolen; d.tmStole = true; B.mag = GUN[stolen].mag; dress(d);
        toast('Disarmed! It took your ' + (from && from.n || 'gun'));
        try { window.dispatchEvent(new CustomEvent('bk:disarmed', { detail: { d } })); } catch (e) { }
      }
      return true;
    }
    if (dist < .8 && GUNW() && B.punch <= 0) { B.grabT = 1.3; B.grabPain = d.pain; toast('A Push is grabbing your gun — hit it or back off!'); return true; }
    return false;
  }

  /* ---------- cover: behind the nearest box that hides it from its target ---------- */
  const CV0 = new V3(), CV1 = new V3();
  function coverSpot(d, TP) {
    let best = null, bd = 1e9;
    for (const c of (typeof COVERS !== 'undefined' ? COVERS : [])) {
      const dc = Math.hypot(c.cx - d.x, c.cz - d.z);
      if (dc > 12 || c.top < .9) continue;
      const ax = c.cx - TP.x, az = c.cz - TP.z, L = Math.hypot(ax, az) || 1;
      const x = c.cx + ax / L * (Math.max(c.sx, c.sz) / 2 + .55), z = c.cz + az / L * (Math.max(c.sx, c.sz) / 2 + .55);
      if (dollBlocked(x, z, 0)) continue;
      CV0.set(x, 1.1, z); CV1.set(TP.x, TP.y, TP.z);
      if (los(CV1, CV0)) continue;
      if (dc < bd) { bd = dc; best = { x, z }; }
    }
    return best;
  }
  function coverTick(d, B, G, TP, dist, dt) {
    const hurt = TNOW - (d.tmHitT || -9) < 2.5 && d.pain > 35;
    if (!B.cover && (B.reload > 0 || hurt) && B.coverT <= 0) { B.cover = coverSpot(d, TP); B.coverT = B.cover ? 0 : 1.5; B.coverHold = rnd(1.5, 3); }
    B.coverT = (B.coverT || 0) - dt;
    if (!B.cover) return false;
    const dx = B.cover.x - d.x, dz = B.cover.z - d.z, L = Math.hypot(dx, dz);
    if (L > .35) { const [sx, sz] = steer(d, B, B.cover.x, B.cover.z, dt); move(d, sx * dt * 3.2, sz * dt * 3.2, dt); d.st = 'tmMove'; return true; }
    // in cover: crouch until reloaded and a moment has passed, then pop back out to fight
    move(d, 0, 0, dt); d.st = 'hide';
    if (B.reload > 0) { B.reload -= dt; if (B.reload <= 0) B.mag = G.mag; }
    if ((B.coverHold -= dt) <= 0 && B.reload <= 0) { B.cover = null; B.coverT = rnd(4, 8); }
    return true;
  }

  /* ---------- badly hurt: run, beg or play dead ---------- */
  function hurtPick(d, B) {
    if (B.hurt !== undefined) return B.hurt;
    const bad = d.pain > 82 || d.blood < 3.5 || !d.arms[1] || (d.limp < .6 && d.pain > 60);
    if (!bad) return '';
    const r = Math.random(), brave = d.pers ? d.pers.brave : .5;
    B.hurt = r < .2 + brave * .3 ? '' : r < .55 ? 'flee' : r < .8 ? 'beg' : 'dead';
    B.hurtT = 0;
    if (B.hurt === 'dead') { d.tmFake = true; d.tmFakeT = 0; try { toRag(d, rnd(-1, 1), rnd(-1, 1), .3); d.st = 'down'; d.downT = 99; } catch (e) { } }
    return B.hurt;
  }
  function hurtThink(d, B, dt) {
    B.hurtT += dt;
    const tp = B.target ? targetPoint(B.target, new V3()) : cam.position;
    if (B.hurt === 'flee') {
      const ax = d.x - tp.x, az = d.z - tp.z, L = Math.hypot(ax, az) || 1;
      if (L > 18) { move(d, 0, 0, dt); d.st = 'cower'; return true; }
      const [sx, sz] = steer(d, B, d.x + ax / L * 6, d.z + az / L * 6, dt);
      move(d, sx * dt * 3.1 * (d.limp < 1 ? .55 : 1), sz * dt * 3.1 * (d.limp < 1 ? .55 : 1), dt);
      d.st = 'flee'; d.fear = 1;
      return true;
    }
    if (B.hurt === 'beg') {
      move(d, 0, 0, dt);
      face(d, tp, dt, 4);
      const near = Math.hypot(tp.x - d.x, tp.z - d.z) < 2.2;
      d.st = near ? 'cower' : 'surrender'; d.lookP = tp.clone();
      if ((B.plea = (B.plea || 0) - dt) <= 0) { B.plea = rnd(1.8, 3.2); try { if (window.SFXR) SFXR.play('grunt', d.P.head.b.position, { g: .35, rate: rnd(1.05, 1.2), wet: .2, ref: 2.5 }); } catch (e) { } }
      return true;
    }
    return false;
  }
  // fakers lie still until the coast is clear (or they get hit again), then get up and run
  function fakeTick(d, dt) {
    if (!d.tmFake) return;
    if (!d.alive) { d.tmFake = false; return; }
    d.tmFakeT += dt;
    const far = Math.hypot(PL.x - d.x, PL.z - d.z) > 7;
    if (d.pain > (d.tmFakeP || (d.tmFakeP = d.pain + 15))) { d.tmFake = false; d.downT = rnd(1, 2); return; }
    if ((far && d.tmFakeT > 5) || d.tmFakeT > 16) { d.tmFake = false; d.downT = 0; if (d.tm) { d.tm.hurt = 'flee'; } return; }
    d.downT = 99; d.st = 'down';
  }

  const TP = new V3();
  function teamThink(d, dt) {
    const B = brain(d), mode = modeOf(d.team), w = wOf(d), G = GUN[w];
    d.fear = 0; d.path = null; d.knowsGun = false;
    if (mode === 'AI off') { d.st = 'idle'; d.spd = d.vx = d.vz = 0; B.target = null; return true; }
    if (hurtPick(d, B) && hurtThink(d, B, dt)) return true;
    if (d.aimed && playerTeam() !== d.team) B.alert = Math.max(B.alert, 20);
    B.alert = Math.max(0, B.alert - dt);
    const hunting = mode === 'Aggressive' || B.alert > 0;
    if (!hunting) { B.target = null; return false; }
    B.seeT -= dt;
    if (B.seeT <= 0 || (B.target && B.target !== 'player' && !enemyOk(B.target))) { B.seeT = rnd(.3, .5); pickTarget(d, B); }
    if (!B.target) {
      if (mode === 'Aggressive') return false;
      return false;
    }
    targetPoint(B.target, TP);
    const dx = TP.x - d.x, dz = TP.z - d.z, dist = Math.hypot(dx, dz) || .01, nx = dx / dist, nz = dz / dist;
    B.dist = dist;
    face(d, TP, dt, 7);
    d.lookP = TP.clone();
    headOf(d, HEADP);
    B.pitch = Math.atan2(TP.y - (HEADP.y - .15), dist);
    if (!G) {
      // close combat: rush in and swing; a grabber goes for the player's gun
      const M = MELEE[w] || MELEE.Fists;
      d.st = 'tmMove';
      B.punch = Math.max(0, B.punch - dt);
      if (M.grab && B.target === 'player' && grabTick(d, B, dist, dt)) return true;
      if (dist > M.reach) { const [sx, sz] = steer(d, B, TP.x, TP.z, dt); move(d, sx * dt * M.speed * (d.limp < 1 ? .6 : 1), sz * dt * M.speed * (d.limp < 1 ? .6 : 1), dt); }
      else { move(d, 0, 0, dt); d.st = 'tmAim'; if (B.punch <= 0) { B.punch = rnd(M.cd[0], M.cd[1]); B.swing = M.swing; B.swing0 = M.swing; punch(d, B, M); } }
      B.swing = Math.max(0, (B.swing || 0) - dt);
      return true;
    }
    // gunmen: reloading, or hurt and under fire, go behind cover
    if (coverTick(d, B, G, TP, dist, dt)) return true;
    if (B.mag <= 0 && B.reload <= 0) B.reload = G.reload;
    if (B.reload > 0) { B.reload -= dt; if (B.reload <= 0) B.mag = G.mag; }
    // close the distance until it has a clear shot within its range; back off if far too close
    let mx = 0, mz = 0, spd = 0;
    // with a clear shot inside its reach it holds ground and fights; otherwise it moves up
    if (!B.sees || dist > G.far || (dist > G.range && B.pushT > 0)) { [mx, mz] = steer(d, B, TP.x, TP.z, dt); spd = B.sees ? 1.6 : 2.9; }
    else if (dist < G.range * .35) { mx = -nx; mz = -nz; spd = 1.2; }
    else {
      B.strafeT -= dt;
      if (B.strafeT <= 0) { B.strafeT = rnd(1, 2.6); B.strafe = Math.random() < .5 ? -1 : 1; B.stand = Math.random() < .55; }
      if (!B.stand) { mx = -nz * B.strafe; mz = nx * B.strafe; spd = .8; }
    }
    if (!B.sees && B.lastSeen && dist > 60) { B.target = null; }
    move(d, mx * spd * dt, mz * spd * dt, dt);
    d.st = d.spd > .15 ? 'tmMove' : 'tmAim';
    // turn to face before shooting; fire in its rhythm
    let da = Math.atan2(dx, dz) - d.h; da = Math.atan2(Math.sin(da), Math.cos(da));
    B.aim = Math.abs(da) < .25 ? Math.min(1, B.aim + dt * 2.5) : Math.max(0, B.aim - dt * 4);
    B.cool -= dt;
    B.pushT = (B.pushT || 0) - dt;
    if (B.pushT < -6 && Math.random() < dt * .15) B.pushT = rnd(2, 4);
    if (B.sees && B.aim > .6 && B.reload <= 0 && B.mag > 0 && B.cool <= 0 && dist < G.far) {
      fire(d, B, G);
      B.mag--;
      if (G.burst) {
        if (B.burst <= 0) B.burst = ri(G.burst[1] - G.burst[0] + 1) + G.burst[0];
        B.burst--;
        B.cool = B.burst > 0 ? rnd(G.cd[0], G.cd[1]) : rnd(G.rest[0], G.rest[1]);
      } else B.cool = rnd(G.cd[0], G.cd[1]);
    }
    return true;
  }

  /* ---------- aiming pose ---------- */
  const RYQ = new Q4();
  function armPose(d, sh, el, ab, ry, side) {
    if (side > 0) { jq(d, 'uaR', -sh, 0, ab); d.J.uaR.premultiply(RYQ.setFromAxisAngle(UPV, -ry)); jq(d, 'laR', -el, 0, 0); }
    else { jq(d, 'uaL', -sh, 0, -ab); d.J.uaL.premultiply(RYQ.setFromAxisAngle(UPV, ry)); jq(d, 'laL', -el, 0, 0); }
  }
  function teamPose(d) {
    const B = d.tm, G = GUN[wOf(d)];
    const up = clamp(B.pitch || 0, -.8, .8), ready = B.target ? 1 : 0;
    if (!G) {
      const w = wOf(d), M = MELEE[w] || MELEE.Fists, sw = B.swing > 0 ? Math.sin(Math.PI * (1 - B.swing / (B.swing0 || .22))) : 0;
      if (B.grabT > 0) { armPose(d, 1.45, .35, .05, .15, 1); armPose(d, 1.45, .35, .05, .15, -1); d.boost = { uaR: 6, laR: 6, uaL: 6, laL: 6 }; return; }
      if (M.heavy) { armPose(d, 2.4 - sw * 2.1, .6 + sw * .3, .15, .05, 1); armPose(d, 2.1 - sw * 1.8, .9, .1, .5, -1); }
      else if (M.blade) { armPose(d, .6 + sw * 1.1, 1.7 - sw * 1.6, .1, .15, 1); armPose(d, .7, 1.6, .2, .4, -1); }
      else { armPose(d, .7 + sw * .9, 1.9 - sw * 1.8, .12, .25, 1); armPose(d, .65, 2.05, .12, .25, -1); }
      d.boost = { uaR: 5, laR: 6, uaL: 3, laL: 3 };
      return;
    }
    if (!ready) {
      armPose(d, .35, .9, .1, .2, 1);
      if (G.two) armPose(d, .55, 1.1, .05, .55, -1);
      d.boost = { uaR: 2.5, laR: 2.5, uaL: 2, laL: 2 };
      return;
    }
    if (G.two) { armPose(d, .7 + up * .7, 1.45, .4, .1, 1); armPose(d, 1.3 + up, .4, 0, .6, -1); }
    else { armPose(d, 1.5 + up, .05, 0, .28, 1); armPose(d, 1.42 + up, .35, 0, .55, -1); }
    jq(d, 'head', -up * .7, 0, 0);
    d.boost = { uaR: 6, laR: 7, uaL: 5, laL: 6, chest: 1.5 };
  }

  // the arms are eased onto the aim directly as well, so they hold steady instead of sagging
  const FOLLOW = new Q4();
  function holdArms(d, dt) {
    for (const n of ['uaR', 'laR', 'uaL', 'laL']) {
      const P = d.P[n];
      if (!P || P.loose || !P.pose) continue;
      const w = 1 - Math.exp(-16 * dt), b = P.b, T = P.pose, q = b.quaternion;
      b.position.x += (T.p.x - b.position.x) * w; b.position.y += (T.p.y - b.position.y) * w; b.position.z += (T.p.z - b.position.z) * w;
      FOLLOW.set(q.x, q.y, q.z, q.w).slerp(T.q, w);
      q.set(FOLLOW.x, FOLLOW.y, FOLLOW.z, FOLLOW.w);
    }
  }
  const GQ = new Q4(), GE = new THREE.Euler(0, 0, 0, 'YXZ'), HV = new V3();
  function syncGun(d) {
    const g = d.tmGun;
    if (!g) return;
    const P = d.P.laR;
    if (!P || P.loose) { g.visible = false; return; }
    const b = P.b, q = b.quaternion;
    GQ.set(q.x, q.y, q.z, q.w);
    HV.set(0, -.2, 0).applyQuaternion(GQ).add(TV.set(b.position.x, b.position.y, b.position.z));
    g.position.copy(HV);
    if (g.userData.melee) { HV.set(0, -.19, .0).applyQuaternion(GQ).add(TV.set(b.position.x, b.position.y, b.position.z)); g.position.copy(HV); g.quaternion.copy(GQ).multiply(RYQ.setFromAxisAngle(new V3(1, 0, 0), Math.PI / 2)); }
    else if (!d.rag && d.tm && d.tm.target) { GE.set(-(d.tm.pitch || 0), d.h, 0); g.quaternion.setFromEuler(GE); }
    else {
      // lowered or limp: the gun follows the hand
      g.quaternion.copy(GQ).multiply(RYQ.setFromAxisAngle(new V3(1, 0, 0), Math.PI / 2));
    }
    g.visible = true;
  }

  /* ---------- hooks ---------- */
  WALKST.tmMove = 1;
  try { ST.tmMove = 'Advancing'; ST.tmAim = 'Fighting'; } catch (e) { }
  const T_think = think;
  think = function (d, dt) {
    if (canControl(d)) { try { if (teamThink(d, dt)) return; } catch (e) { bugLog('teamThink', e); } }
    else if (d.tm) d.tm.target = null;
    return T_think(d, dt);
  };
  const T_animate = animate;
  animate = function (d, dt) {
    T_animate(d, dt);
    if (d.tm && canControl(d) && !d.tm.hurt && (d.st === 'tmMove' || d.st === 'tmAim' || d.st === 'hide' || d.tm.target)) teamPose(d);
  };
  const T_postRag = postRag;
  postRag = function (d, dt) {
    T_postRag(d, dt);
    if (d.tm && d.tm.target && canControl(d) && GUN[wOf(d)] && !d.tm.hurt) holdArms(d, dt);
  };
  // other Pushes on a team don't run from gunfire: they take it as a call to fight
  const T_hearShot = hearShot;
  // a suppressed shot from the player carries only a few metres: Pushes further away never hear it
  const QUIET_R = 6;
  hearShot = function (p) {
    const keep = [], quiet = window.__QUIET === TNOW && !SHOOTER;
    const R = quiet ? QUIET_R : 45;
    for (const d of DOLLS) {
      const far = p.distanceTo(d.P.head.b.position) > R;
      if (quiet && far) { keep.push([d, d.deafT]); d.deafT = TNOW + 1e-3; continue; }
      if (!d.team || modeOf(d.team) === 'AI off' || !d.alive) continue;
      if (!far) brain(d).alert = Math.max(brain(d).alert, 25);
      keep.push([d, d.deafT]);
      d.deafT = TNOW + 1e-3;
    }
    try { T_hearShot(p); } finally { for (const [d, v] of keep) d.deafT = v; }
  };
  // no friendly fire, from Pushes or from the player
  const T_hitDoll = hitDoll;
  hitDoll = function (d, obj, pt, nrm, dir, W, dist, budget) {
    if (d.team && (SHOOTER ? (SHOOTER === d || SHOOTER.team === d.team) : playerTeam() === d.team)) return { left: budget, p: pt };
    if (d.team) { const B = brain(d); B.alert = Math.max(B.alert, 30); d.tmHitT = TNOW; }
    return T_hitDoll(d, obj, pt, nrm, dir, W, dist, budget);
  };
  const T_removeDoll = removeDoll;
  removeDoll = function (d) { undress(d); return T_removeDoll(d); };
  const T_frame = frame;
  frame = function (rdt, dt) {
    T_frame(rdt, dt);
    try {
      for (const d of DOLLS) { if (d.team) { syncMarks(d); syncGun(d); fakeTick(d, dt); } }
      fxTick(dt);
      playerTick(dt);
      hud();
    } catch (e) { bugLog('teams', e); }
  };

  /* ---------- spawning ---------- */
  function zone(t) {
    if (typeof WORLD !== 'undefined' && WORLD.active) return WORLD.zone(t);
    return t === 1 ? { x: -15, z: 2, w: 6, d: 16, face: Math.PI / 2 } : { x: 15, z: 2, w: 6, d: 16, face: -Math.PI / 2 };
  }
  function spawnTeams() {
    if (typeof YARD !== 'undefined' && YARD.active) { toast('Teams fight on the other maps'); return; }
    for (const d of DOLLS.slice()) if (d.team) removeDoll(d);
    const cap = VR.on ? 12 : 32;
    for (const t of [1, 2]) {
      const Z = zone(t), n = Math.min(S['n' + t], cap / 2);
      for (let i = 0; i < n; i++) {
        let x = 0, z = 0;
        for (let k = 0; k < 30; k++) { x = Z.x + rnd(-Z.w / 2, Z.w / 2); z = Z.z + rnd(-Z.d / 2, Z.d / 2); if (!dollBlocked(x, z, 0)) break; }
        const d = makeDoll(x, z, Z.face + rnd(-.3, .3));
        if (!d) continue;
        d.team = t;
        dress(d);
        brain(d).mag = (GUN[wOf(d)] || {}).mag || 0;
      }
    }
    toast(colorOf(1) + ' vs ' + colorOf(2));
  }
  function clearAll() { while (DOLLS.length) removeDoll(DOLLS[0]); }
  function restyle() { for (const d of DOLLS) if (d.team) { if (!d.tmStole) d.tmW = null; dress(d); const B = brain(d); B.mag = (GUN[wOf(d)] || {}).mag || 0; } }

  /* ---------- small score line ---------- */
  const score = document.createElement('div');
  score.style.cssText = 'position:fixed;top:calc(env(safe-area-inset-top,0px) + 8px);left:50%;transform:translateX(-50%);z-index:8;font:800 14px system-ui,sans-serif;color:#fff;background:rgba(0,0,0,.45);padding:5px 12px;border-radius:8px;display:none;letter-spacing:.04em';
  document.body.append(score);
  let hudT = 0;
  function hud() {
    hudT -= 1 / 60;
    if (hudT > 0) return;
    hudT = .25;
    if (!active() || VR.on) { score.style.display = 'none'; return; }
    const up = t => DOLLS.filter(d => d.team === t && enemyOk(d)).length;
    const c1 = colorOf(1), c2 = colorOf(2);
    score.style.display = '';
    score.innerHTML = `<span style="color:${c1 === 'Red' ? '#ff6b5e' : '#6fa0ff'}">${c1} ${up(1)}</span> · <span style="color:${c2 === 'Red' ? '#ff6b5e' : '#6fa0ff'}">${c2} ${up(2)}</span>` + (S.player !== 'Neutral' ? ` · you: ${S.player}` : '');
  }

  /* ---------- menus ---------- */
  function setOpt(k, v) {
    S[k] = v;
    if (k === 'n1' || k === 'n2') S[k] = clamp(+v | 0, 1, 12);
    save();
    if (k === 't1' || k === 'w1' || k === 'w2' || k === 'o1' || k === 'o2') restyle();
  }
  LOADOUT.registerTab('Teams', ({ body, el, sel, rebuild, close }) => {
    body.append(sel('You', ['Neutral', 'Red', 'Blue'], S.player, v => { setOpt('player', v); rebuild(); }));
    body.append(sel('Team 1 colour', ['Red', 'Blue'], S.t1, v => { setOpt('t1', v); rebuild(); }));
    for (const t of [1, 2]) {
      body.append(el('h4', { textContent: 'Team ' + t + ' · ' + colorOf(t), style: 'margin:12px 0 4px;color:' + (colorOf(t) === 'Red' ? '#ff6b5e' : '#6fa0ff') }));
      body.append(sel('Weapon', WEAPONS, S['w' + t], v => setOpt('w' + t, v)));
      body.append(sel('Behaviour', MODES, S['m' + t], v => setOpt('m' + t, v)));
      body.append(sel('Outfit', OUTFITS(), S['o' + t], v => setOpt('o' + t, v)));
      body.append(sel('Pushes', ['1', '2', '3', '4', '6', '8', '10', '12'], String(S['n' + t]), v => setOpt('n' + t, v)));
    }
    body.append(el('p', { textContent: 'No friendly fire. Wanderers join in when they hear a shot, get shot at or see a gun pointed at them.', style: 'color:#9aa5b1;font-size:13px' }));
    body.append(el('div', { className: 'sw' },
      el('button', { className: 'btn on', textContent: 'Start battle', onclick: () => { spawnTeams(); close(); } }),
      el('button', { className: 'btn', textContent: 'Clear pushes', onclick: () => { clearAll(); } })));
  });
  try { UIPT.teams = 'Teams'; } catch (e) { }
  const T_vrBtns = vrBtns;
  vrBtns = function () {
    if (VR.page !== 'teams') return T_vrBtns();
    const B = [], W = VPW - 36, half = (W - 10) / 2, add = (t, x, y, w, fn, on) => B.push({ t, x, y, w, h: 46, fn, on });
    const cyc = (k, list) => () => { setOpt(k, list[(list.indexOf(String(S[k])) + 1) % list.length]); vrPanel(); };
    add('You: ' + S.player, 18, 172, half, cyc('player', ['Neutral', 'Red', 'Blue']));
    add('Team 1 colour: ' + S.t1, 28 + half, 172, half, cyc('t1', ['Red', 'Blue']));
    let y = 236;
    for (const t of [1, 2]) {
      add(colorOf(t) + ' weapon: ' + S['w' + t], 18, y, half, cyc('w' + t, WEAPONS));
      add(S['m' + t], 28 + half, y, half, cyc('m' + t, MODES));
      add(colorOf(t) + ' pushes: ' + S['n' + t], 18, y + 52, half, cyc('n' + t, ['1', '2', '3', '4', '6', '8', '10', '12']));
      add('Wear: ' + S['o' + t], 28 + half, y + 52, half, () => { const L = OUTFITS(); setOpt('o' + t, L[(L.indexOf(S['o' + t]) + 1) % L.length]); vrPanel(); });
      y += 112;
    }
    add('Start battle', 18, y + 6, half, () => { spawnTeams(); VR.page = 'main'; vrPanel(); }, () => true);
    add('Clear pushes', 28 + half, y + 6, half, () => { clearAll(); vrPanel(); });
    add('Back', 18, 790, W, () => { VR.page = 'loadout'; vrPanel(); });
    return B;
  };

  return { get shooter() { return SHOOTER; }, S, spawnTeams, clearAll, colorOf, playerTeam, PH, GUN, MELEE, mapChanged() { if (active()) spawnTeams(); }, hurtPlayer, respawn, dress, brain, wOf, enemyOk };
})();
window.__TEAMS = TEAMS;
