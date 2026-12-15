// The player's own body: a Push rig (same skeleton, skin and walk cycle) that follows you, wears your
// outfit and casts your shadow. Its head is never drawn for your own eyes (it would fill the view), and on
// a flat screen the arms are hidden too because the first-person hands are there; in VR the arms reach
// for your controllers. The Body tab of the Loadout menu swings a camera round to show you from the front.
// The body has no physics and is not one of the Pushes, so nothing shoots, cuts or grabs it by mistake.
const AVATAR = (() => {
  const LAYER = 6;
  let d = null, on = true, prev = false, mode = '';
  const sunL = scene.children.find(o => o.isDirectionalLight);
  sunL.shadow.camera.layers.enable(LAYER);
  const pcam = new THREE.PerspectiveCamera(38, 1, .05, 80);
  pcam.layers.enable(LAYER);
  POSE_OF.avCrouch = 'squat';
  WALKST.avMove = 1;

  function create() {
    if (d) return d;
    const n = DOLLS.length;
    d = makeDoll(PL.x, PL.z, PL.yaw + Math.PI);
    if (!d) return null;
    if (DOLLS.length > n) DOLLS.splice(DOLLS.indexOf(d), 1);
    d.isAvatar = true;
    for (const k in d.P) { const b = d.P[k].b; if (b.world) world.removeBody(b); }
    d.alive = true; d.conc = 100; d.fear = 0; d.mus = 1;
    redress();
    return d;
  }
  // which parts your own eyes skip: the head always, the arms on a flat screen
  function hideSet() { return VR.on ? ['head'] : ['head', 'armL', 'armR']; }
  function layering() {
    if (!d) return;
    const hide = new Set(hideSet()), M = d.skin.meshes;
    for (const k in M) {
      const m = M[k], hidden = !prev && hide.has(k);
      m.layers.set(hidden ? LAYER : 0);
      m.userData.noLine = hidden;
      m.castShadow = true;
    }
    if (d.face && d.face.root) d.face.root.traverse(o => o.layers.set(prev ? 0 : LAYER));
    if (d.wear) for (const w of d.wear) w.g.traverse(o => o.layers.set(!prev && (w.k === 'head') ? LAYER : 0));
    try { __PSKIN.outline(d); } catch (e) { }
    mode = (VR.on ? 'vr' : '2d') + (prev ? 'p' : '');
  }
  function redress() {
    if (!d) return;
    try { __WARDROBE.apply(d, __WARDROBE.O); } catch (e) { bugLog('avatar dress', e); }
    // the body texture is normally rebuilt by the per-Push loop, which this body is not in
    try { flushOne(); } catch (e) { }
    layering();
    try { LOADOUT.redraw(); } catch (e) { }
  }
  function flushOne() {
    const S = d.skin;
    S.cg.drawImage(d.outfit || SKINBASE, 0, 0);
    if (S.bc) S.cg.drawImage(S.bc, 0, 0);
    S.tex.needsUpdate = true;
    S.dirty = false; S.full = false;
  }

  /* ---------- following the player ---------- */
  const HP = new V3(), HD = new V3(), last = { x: 0, z: 0, ok: false };
  let bodyYaw = 0, spd = 0;
  const ARM = { L: null, R: null };
  function update(dt) {
    if (!d) return;
    const visible = on;
    for (const k in d.skin.meshes) d.skin.meshes[k].visible = visible;
    if (d.skin.line) d.skin.line.visible = visible;
    if (d.face && d.face.root) d.face.root.visible = visible;
    if (d.wear) for (const w of d.wear) w.g.visible = visible;
    if (!visible || dt <= 0) return;
    if (mode !== (VR.on ? 'vr' : '2d') + (prev ? 'p' : '')) layering();
    let x, z, yaw;
    if (VR.on) {
      cam.getWorldPosition(HP); cam.getWorldDirection(HD);
      yaw = Math.atan2(HD.x, HD.z);
      let dy = yaw - bodyYaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      // the body turns with the head once the head has turned well past the shoulders, or while walking
      if (Math.abs(dy) > .7 || spd > .3) bodyYaw += dy * Math.min(1, dt * (spd > .3 ? 6 : 3));
      x = HP.x - Math.sin(bodyYaw) * .13; z = HP.z - Math.cos(bodyYaw) * .13;
      d.h = bodyYaw;
      const stand = PL.feet + 1.6, crouch = HP.y < stand - .38;
      d.st = crouch ? 'avCrouch' : 'idle';
    } else {
      yaw = PL.yaw;
      bodyYaw = yaw + Math.PI;
      // looking down, the body sits a little further back so you see your chest and legs, not your collar
      const back = .16 + Math.max(0, -(PL.pitch || 0)) * .14;
      x = PL.x + Math.sin(yaw) * back; z = PL.z + Math.cos(yaw) * back;
      d.h = bodyYaw;
      d.st = PL.crouch ? 'avCrouch' : 'idle';
    }
    const v = last.ok ? Math.hypot(x - last.x, z - last.z) / dt : 0;
    last.x = x; last.z = z; last.ok = true;
    spd += (Math.min(v, 6) - spd) * Math.min(1, dt * 8);
    if (spd > .25 && d.st !== 'avCrouch') d.st = 'avMove';
    d.vx = (x - d.x) / dt; d.vz = (z - d.z) / dt;
    d.x = x; d.z = z; d.spd = spd; d.gy = PL.feet;
    d.alive = true; d.conc = 100; d.pain = 0; d.fear = 0;
    animate(d, dt);
    if (VR.on) reach();
    else relaxArms();
    fk(d);
    for (const def of PD) { const P = d.P[def.n], T = P.pose; P.b.position.set(T.p.x, T.p.y, T.p.z); P.b.quaternion.set(T.q.x, T.q.y, T.q.z, T.q.w); }
    syncMeshes(d);
    try { __WARDROBE.sync(d); } catch (e) { }
  }

  // VR: shoulder and elbow angles that put each wrist on its controller
  const CQ = new Q4(), CQI = new Q4(), TG = new V3(), CP = new V3(), RQ = new Q4(), E1 = new THREE.Euler();
  function reach() {
    const W = window.__WGRAB;
    if (!W) return;
    fk(d);
    const ch = d.P.chest.pose;
    CQ.copy(ch.q); CQI.copy(CQ).invert();
    for (const c of VR.C) {
      if (!c.grip || !c.hand) continue;
      const side = c.hand === 'right' ? 1 : -1, n = side > 0 ? 'R' : 'L';
      c.grip.getWorldPosition(TG);
      CP.copy(TG).sub(ch.p).applyQuaternion(CQI);
      let A = ARM[n];
      if (!A) A = ARM[n] = W.solve(side, CP).p;
      else {
        // follow the hand by nudging last frame's answer
        let best = W.hand(side, A[0], A[1], A[2], A[3], TG.clone()).distanceToSquared(CP), st = .12;
        for (let it = 0; it < 3; it++, st *= .5) for (let k = 0; k < 4; k++) for (const sg of [-1, 1]) {
          const p = A.slice(); p[k] += sg * st;
          const e = W.hand(side, p[0], p[1], p[2], p[3], TG.clone()).distanceToSquared(CP);
          if (e < best) { best = e; A = p; }
        }
        if (best > .04) A = W.solve(side, CP).p;
        A[3] = clamp(A[3], 0, 2.5);
        ARM[n] = A;
      }
      const [sh, ab, ry, el] = A;
      d.J['ua' + n].setFromEuler(E1.set(-sh, 0, side * ab)).premultiply(RQ.setFromAxisAngle(UPV, -side * ry));
      d.J['la' + n].setFromEuler(E1.set(-el, 0, 0));
    }
  }

  // on a flat screen the arms hang naturally (you see them in your shadow and in the Body preview)
  const RA = new Q4();
  function relaxArms() {
    const sw = Math.sin(performance.now() * .006 * Math.min(2, spd)) * Math.min(.35, spd * .15);
    for (const [n, s] of [['L', -1], ['R', 1]]) {
      d.J['ua' + n].setFromEuler(E1.set(-(.08 + s * sw), 0, s * .1));
      d.J['la' + n].setFromEuler(E1.set(-.28, 0, 0));
    }
  }

  /* ---------- front view for the Body tab ---------- */
  const PV = new V3();
  function preview(v) {
    prev = !!v && !VR.on;
    layering();
  }
  const R0 = rd.render.bind(rd);
  rd.render = function (s, c) {
    if (prev && d && c === cam && !VR.on) {
      const ch = d.P.chest.b.position, fx = Math.sin(d.h), fz = Math.cos(d.h);
      pcam.aspect = innerWidth / innerHeight; pcam.updateProjectionMatrix();
      // stand in front of the body, a little to the right so the menu does not cover it
      const side = innerWidth > 700 ? .55 : 0;
      pcam.position.set(ch.x + fx * 3.3 - fz * side, d.gy + 1.15, ch.z + fz * 3.3 + fx * side);
      PV.set(ch.x - fz * side, d.gy + .88, ch.z + fx * side);
      pcam.lookAt(PV);
      // the first-person hands ride on the player camera: keep them out of the front view
      const kids = cam.children.map(o => [o, o.visible]);
      for (const [o] of kids) o.visible = false;
      try { return R0(s, pcam); } finally { for (const [o, v] of kids) o.visible = v; }
    }
    return R0(s, c);
  };

  const AV_frame = frame;
  frame = function (rdt, dt) {
    AV_frame(rdt, dt);
    try { if (!d) create(); update(rdt); } catch (e) { bugLog('avatar', e); }
  };
  // bullets and blades never touch your own body
  const AV_hitDoll = hitDoll;
  hitDoll = function (dd, obj, pt, nrm, dir, Wp, dist, budget) {
    if (dd && dd.isAvatar) return { left: budget, p: pt };
    return AV_hitDoll(dd, obj, pt, nrm, dir, Wp, dist, budget);
  };
  return { get doll() { return d; }, redress, preview, set visible(v) { on = !!v; }, get visible() { return on; } };
})();
window.__AVATAR = AVATAR;
