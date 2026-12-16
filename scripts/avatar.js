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
      // in VR the arms carry no black outline: their hands are cut away (see flushOne) and the outline would still draw them
      m.userData.noLine = hidden || (VR.on && !prev && /^arm/.test(k));
      m.castShadow = true;
    }
    if (d.face && d.face.root) d.face.root.traverse(o => o.layers.set(prev ? 0 : LAYER));
    if (d.wear) for (const w of d.wear) w.g.traverse(o => o.layers.set(!prev && (w.k === 'head') ? LAYER : 0));
    try { flushOne(); } catch (e) { }
    try { __PSKIN.outline(d); } catch (e) { }
    applyClip();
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
    const S = d.skin, g = S.cg;
    g.clearRect(0, 0, ATL, ATL);
    g.drawImage(d.outfit || SKINBASE, 0, 0);
    // VR: your real hands are the gloves on the controllers, so the body's own hands are cut out of its skin
    if (VR.on && !prev) for (const R of [REG.armL, REG.armR]) {
      const r = R.rect, y = t => r[1] + clamp((t - R.t0) / (R.t1 - R.t0), 0, 1) * r[3];
      g.clearRect(r[0], y(.875), r[2], y(.76) - y(.875) + 2);
    }
    S.mat.alphaTest = .5;
    S.mat.needsUpdate = true;
    if (S.bc) S.cg.drawImage(S.bc, 0, 0);
    S.tex.needsUpdate = true;
    S.dirty = false; S.full = false;
  }

  /* ---------- following the player ---------- */
  const HP = new V3(), HD = new V3(), last = { x: 0, z: 0, ok: false };
  let bodyYaw = 0, spd = 0, tallest = 1.6;
  const QI = new Q4();
  // looking down in VR, the top of the torso (collar, shoulders, anything worn on the chest) is cut away just
  // under your eyes, so you look past it at your belly, legs and feet instead of into the inside of your shirt
  rd.localClippingEnabled = true;
  const CLIP = new THREE.Plane(new V3(0, -1, 0), 99), CLIPS = [CLIP];
  const clipped = new Map(), clones = new Set();
  function clipMat(m) {
    if (!m || clones.has(m)) return m;
    if (!clipped.has(m)) {
      const c = m.clone();
      c.clippingPlanes = CLIPS;
      if (m.onBeforeCompile) { c.onBeforeCompile = m.onBeforeCompile; c.customProgramCacheKey = () => 'avclip' + (m.customProgramCacheKey ? m.customProgramCacheKey() : ''); }
      clipped.set(m, c); clones.add(c);
    }
    return clipped.get(m);
  }
  function applyClip() {
    if (!d) return;
    const T = d.skin.meshes.torso;
    // the cut-open torso shows the inside of the shirt instead of a hole
    if (T) { T.material = clipMat(d.skin.mat); T.material.side = THREE.DoubleSide; }
    // the shadow keeps the whole body: the depth pass ignores the cut
    if (T && !T.customDepthMaterial) T.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, skinning: true });
    if (d.skin.line) d.skin.line.material = clipMat(d.skin.line.material);
    if (d.wear) for (const w of d.wear) if (w.k === 'chest') w.g.material = clipMat(w.g.material);
  }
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
      // the body hangs back further as you look down, so you see your chest and legs instead of the inside of your collar
      const back = .1 + Math.max(0, -HD.y - .5) * .3;
      x = HP.x - Math.sin(bodyYaw) * back; z = HP.z - Math.cos(bodyYaw) * back;
      const look = clamp((-HD.y - .35) / .25, 0, 1);
      CLIP.constant = look > 0 ? HP.y - .46 + (1 - look) * .8 : 99;
      d.h = bodyYaw;
      // crouching is judged against your own standing height, learned as you play
      tallest = Math.max(tallest * .9995, HP.y - PL.feet, 1.2);
      const crouch = HP.y - PL.feet < tallest * .76;
      d.st = crouch ? 'avCrouch' : 'idle';
    } else {
      yaw = PL.yaw;
      bodyYaw = yaw + Math.PI;
      // looking down, the body sits a little further back so you see your chest and legs, not your collar
      const back = .16 + Math.max(0, -(PL.pitch || 0)) * .14;
      x = PL.x + Math.sin(yaw) * back; z = PL.z + Math.cos(yaw) * back;
      d.h = bodyYaw;
      d.st = PL.crouch ? 'avCrouch' : 'idle';
      CLIP.constant = 99;
    }
    const v = last.ok ? Math.hypot(x - last.x, z - last.z) / dt : 0;
    last.x = x; last.z = z; last.ok = true;
    spd += (Math.min(v, 6) - spd) * Math.min(1, dt * 8);
    if (spd > .25 && d.st !== 'avCrouch') d.st = 'avMove';
    d.vx = (x - d.x) / dt; d.vz = (z - d.z) / dt;
    d.x = x; d.z = z; d.spd = spd; d.gy = PL.feet;
    d.alive = true; d.conc = 100; d.pain = 0; d.fear = 0;
    animate(d, dt);
    // crouching keeps the back fairly upright (the stock squat leans far forward)
    if (d.st === 'avCrouch') { d.J.belly.slerp(QI, .75); d.J.chest.slerp(QI, .75); if (d.J.head) d.J.head.slerp(QI, .5); }
    fk(d);
    // VR: never let the body's eyes sit above yours (crouching, a short player): sink it so the shoulders stay below the view
    let sink = 0;
    const shift = { x: 0, z: 0 };
    {
      // (on a flat screen too: crouching, the squat would put your own shoulders right under the camera)
      if (!VR.on) cam.getWorldPosition(HP);
      const eye = d.P.head.pose.p.y + .03, want = HP.y - (VR.on ? .06 : .14);
      if (eye > want && (VR.on || PL.crouch)) sink = Math.max(want - eye, VR.on ? -9 : -.25);
      // keep the chest at least a hand's width behind your eyes, whatever the pose leans
      const gap = VR.on ? .16 : .24, fx = Math.sin(d.h), fz = Math.cos(d.h), c = d.P.chest.pose.p, ahead = (c.x - HP.x) * fx + (c.z - HP.z) * fz;
      if (ahead > -gap) { shift.x = -fx * (ahead + gap); shift.z = -fz * (ahead + gap); }
    }
    if (VR.on) reach(sink, shift);
    else relaxArms();
    fk(d);
    // VR: never let the body's eyes sit above yours (crouching, a short player): sink it so the shoulders stay below the view
    for (const def of PD) { const P = d.P[def.n], T = P.pose; P.b.position.set(T.p.x + shift.x, T.p.y + sink, T.p.z + shift.z); P.b.quaternion.set(T.q.x, T.q.y, T.q.z, T.q.w); }
    syncMeshes(d);
    try { __WARDROBE.sync(d); } catch (e) { }
  }

  // VR: shoulder and elbow angles that put each wrist on its controller
  const CQ = new Q4(), CQI = new Q4(), TG = new V3(), CP = new V3(), RQ = new Q4(), E1 = new THREE.Euler();
  function reach(sink, shift) {
    fk(d);
    const ch = d.P.chest.pose;
    CQ.copy(ch.q); CQI.copy(CQ).invert();
    for (const c of VR.C) {
      if (!c.grip || !c.hand) continue;
      // the rig's 'R' limbs sit on its local +x, which is the body's left: the right controller drives the other arm
      const side = c.hand === 'right' ? -1 : 1, n = side > 0 ? 'R' : 'L';
      c.grip.getWorldPosition(TG);
      CP.copy(TG).sub(ch.p); CP.y -= sink; CP.x -= shift.x; CP.z -= shift.z; CP.applyQuaternion(CQI);
      twoBone(side, CP, d.J['ua' + n], d.J['la' + n]);
    }
  }
  // two-bone arm: the elbow bends by the law of cosines and points down, out and back, like a real elbow
  const SH = new V3(), AX = new V3(), PO = new V3(), UU = new V3(), EL = new V3(), FF = new V3(), DN = new V3(0, -1, 0), QU = new Q4(), QF = new Q4();
  const LU2 = .28, LF2 = .36;
  function twoBone(side, T, Jua, Jla) {
    SH.set(side * .235, .095, 0);
    AX.subVectors(T, SH);
    const dist = clamp(AX.length(), .08, LU2 + LF2 - .002);
    AX.normalize();
    const ca = clamp((LU2 * LU2 + dist * dist - LF2 * LF2) / (2 * LU2 * dist), -1, 1), sa = Math.sqrt(1 - ca * ca);
    PO.set(side * .45, -1, -.35).normalize();
    PO.addScaledVector(AX, -PO.dot(AX));
    if (PO.lengthSq() < 1e-6) PO.set(0, 0, -1).addScaledVector(AX, -AX.z);
    PO.normalize();
    UU.copy(AX).multiplyScalar(ca).addScaledVector(PO, sa).normalize();
    EL.copy(SH).addScaledVector(UU, LU2);
    FF.copy(SH).addScaledVector(AX, dist).sub(EL).normalize();
    QU.setFromUnitVectors(DN, UU);
    QF.setFromUnitVectors(DN, FF);
    Jua.copy(QU);
    Jla.copy(QU).invert().multiply(QF);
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
