// Clean cuts. The blade system normally needs energy or sawing to get through tissue and bone.
// A swing faster than MCUT.v (m/s) gets MCUT.k times the cutting energy, so it follows the blade straight
// through a limb or the neck; the trunk only takes a deep wound (MCUT.part). A running chainsaw cuts MCUT.cs
// times faster. The patches that use this live in embed-backyard-mode.mjs.
var MCUT = { v: 3, k: 30, cs: 18, jump: 2.5, part: { pelvis: .06, belly: .22, chest: .015 } };
window.__MCUT = MCUT;

// Debug view of the last blade sweep (tests read window.__MBP), and the moment a piece comes off
(() => {
  const SL_mb = macBlade;
  macBlade = function (d, pts, vel, D, En, Fn, dt, vr) {
    if (window.__MBT) window.__MBP = { pts: pts.map(p => p.toArray()), vel: vel.map(v => v.toArray()), D: D.toArray(), En: En.toArray(), dt };
    const K0 = d.sl && d.sl.K, E0 = K0 ? K0.E : null, f0 = K0 && K0.full ? K0.full.size : 0, r = SL_mb(d, pts, vel, D, En, Fn, dt, vr);
    const K1 = d.sl && d.sl.K, f1 = K1 && K1.full ? K1.full.size : 0;
    if (K1 && (K1 !== K0 ? f1 : f1 - f0) > 0) { d.__sev = (d.__sev || 0) + 1; try { SLJ.sever(d, pts, vel, En, Fn) } catch (e) { bugLog('sever', e) } }
    if (window.__MBT && r && d.sl && d.sl.K) { const K = d.sl.K; (window.__MBL = window.__MBL || []).push({ E0, E: K.E, area: K.area, eng: K.eng, hard: K.hard, ex: r.ex, dbg: K.dbg && K.dbg.s }); }
    return r;
  };
})();

/* ---------- feel of a clean cut ----------
   A fast swing leaves a short white trail behind the blade. When a swing takes a piece clean off, time
   dips to a third for a moment (hit-stop), the controller kicks hard, blood bursts both ways out of the
   cut, and a 'bk:sever' event goes out for the combo counter. */
const SLJ = (() => {
  const L = 7, base = [], tip = [];
  const pos = new Float32Array(L * 2 * 3), alpha = new Float32Array(L * 2);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('a', new THREE.BufferAttribute(alpha, 1));
  const idx = [];
  for (let i = 0; i < L - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  g.setIndex(idx);
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: 'attribute float a;varying float va;void main(){va=a;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying float va;void main(){gl_FragColor=vec4(vec3(.85,.9,1.)*va*.42,1.);}'
  });
  const mesh = new THREE.Mesh(g, mat);
  mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = 5;
  scene.add(mesh);
  let lastF = -1;

  // called after macBlock has updated MBPV (the blade points this frame)
  function trail() {
    const N = MBPV.length;
    if (N < 2 || MBPF === lastF) return;
    lastF = MBPF;
    base.unshift(MBPV[Math.round(N * .25)].clone()); tip.unshift(MBPV[N - 1].clone());
    if (base.length > L) { base.pop(); tip.pop(); }
    const sp = tip.length > 1 ? tip[0].distanceTo(tip[1]) / Math.max(1 / 120, SLJ.dt) : 0;
    SLJ.speed = sp;
    if (sp < 5.5 || tip.length < 3) { mesh.visible = false; return; }
    const n = tip.length;
    for (let i = 0; i < L; i++) {
      const k = Math.min(i, n - 1), b = base[k], t = tip[k], f = 1 - i / (n - 1);
      pos.set([b.x, b.y, b.z], i * 6); pos.set([t.x, t.y, t.z], i * 6 + 3);
      const v = i < n ? clamp(f * (sp - 5.5) / 6, 0, 1) : 0;
      alpha[i * 2] = v * .25; alpha[i * 2 + 1] = v;
    }
    g.attributes.position.needsUpdate = true; g.attributes.a.needsUpdate = true;
    mesh.visible = true;
  }
  const SL_mbk = macBlock;
  macBlock = function (c, B, V, Rp) {
    const r = SL_mbk(c, B, V, Rp);
    try { trail(); } catch (e) { bugLog('trail', e); }
    return r;
  };

  // hit-stop: real-time seconds left, and the time scale to go back to
  let stopT = 0, stopTSC = 1;
  function sever(d, pts, vel, En, Fn) {
    const N = pts.length, m = N >> 1, sp = vel[m] ? vel[m].length() : 0;
    const p = pts[m], dir = En.clone().negate();
    const es = EMIT_SRC; EMIT_SRC = d;
    gush(p, dir, 16, 1.2, 3.2, .45, 4e-7, 1.6e-6);
    gush(p, dir.clone().negate(), 10, .8, 2.2, .5, 3e-7, 1.2e-6);
    EMIT_SRC = es;
    if (VR.on && VR.R) vrPulse(VR.R, 1, 110);
    if (sp > 6 && stopT <= 0 && TSC > .5) { stopTSC = TSC; TSC = TSC * .3; stopT = .16; }
    window.dispatchEvent(new CustomEvent('bk:sever', { detail: { d, speed: sp, p: p.clone(), n: Fn ? Fn.clone() : null, dir: En.clone() } }));
  }
  const SL_frame = frame;
  frame = function (rdt, dt) {
    SLJ.dt = rdt || 1 / 72;
    if (stopT > 0 && (stopT -= rdt) <= 0) TSC = stopTSC;
    if (!(wi === WI_MAC && VR.on)) mesh.visible = false;
    SL_frame(rdt, dt);
  };
  return { sever, mesh, dt: 1 / 72, speed: 0, get hitStop() { return stopT > 0; } };
})();
window.__SLJ = SLJ;
