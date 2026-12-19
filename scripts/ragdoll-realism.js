/* ===== Realistic ragdolls =====
   Bodies used to be thrown about: a pistol round moved a head at 5 m/s, a punch slid a Push over a metre and
   bounced it off the floor, limbs kept thrashing at 16 rad/s after the body had landed. Real bodies drop where
   they are: a bullet carries a few newton-seconds, a falling person folds and stops.
   - bullets push with their real momentum (about 15% of the old impulse),
   - knockdowns start with a small shove, not a throw,
   - flesh does not bounce off the floor or off other bodies, and slides less,
   - a limp body's limbs are damped like soft tissue and can never spin faster than an arm can whip.
   Embedded by scripts/embed-backyard-mode.mjs after the ragdoll and gore modules. */
const REALISM = (() => {
  const CFG = { bullet: .15, knock: .3, maxW: { la: 9, ua: 8, ll: 7, ul: 6, head: 8, other: 6 }, limbDamp: .55, coreDamp: .45 };

  // bullets: the weapon's impulse scaled to real momentum (the hit still flinches through the hit reactions)
  const RL_hit = hitDoll;
  hitDoll = function (d, obj, pt, nrm, dir, W, dist, budget) {
    if (W && W.imp) { const W2 = Object.create(W); W2.imp = W.imp * CFG.bullet; return RL_hit(d, obj, pt, nrm, dir, W2, dist, budget); }
    return RL_hit(d, obj, pt, nrm, dir, W, dist, budget);
  };
  // going limp: the first shove is small
  const RL_rag = toRag;
  toRag = function (d, dx, dz, pw) { return RL_rag(d, dx, dz, pw === undefined ? CFG.knock : pw * CFG.knock); };

  // a hit makes a Push take a short step to keep his balance, not a run backwards
  const RL_stag = startStagger;
  startStagger = function (d, dx, dz, imp) {
    const had = d.stag;
    const r = RL_stag(d, dx, dz, imp);
    if (d.stag && d.stag !== had) { d.stag.v *= .42; d.stag.dur *= .62; }
    return r;
  };
  const RL_fst = startFallStep;
  startFallStep = function (d, dx, dz, o) {
    const had = d.fst;
    const r = RL_fst(d, dx, dz, o);
    if (d.fst && d.fst !== had && !d.fst.run) d.fst.v0 *= .55;
    return r;
  };

  // no bounce: flesh on floors and walls, flesh on flesh
  try {
    const flesh = (DOLLS[0] && DOLLS[0].P.chest.b.material) || null;
    if (flesh) {
      world.addContactMaterial(new CANNON.ContactMaterial(flesh, GROUNDM, { friction: .62, restitution: 0 }));
      world.addContactMaterial(new CANNON.ContactMaterial(flesh, flesh, { friction: .5, restitution: 0 }));
    }
    world.defaultContactMaterial.restitution = 0;
  } catch (e) { bugLog('realism contact', e); }

  // limp bodies: soft-tissue damping and a cap on how fast a limb can spin
  const key = k => /^la/.test(k) ? 'la' : /^ua/.test(k) ? 'ua' : /^ll/.test(k) ? 'll' : /^ul/.test(k) ? 'ul' : k === 'head' ? 'head' : 'other';
  const RL_frame = frame;
  frame = function (rdt, dt) {
    RL_frame(rdt, dt);
    if (!(dt > 0)) return;
    for (const d of DOLLS) {
      if (d.crowd) continue;
      const limp = d.rag;
      for (const k in d.P) {
        const b = d.P[k].b, kk = key(k);
        const wantA = limp ? (kk === 'other' || kk === 'head' ? CFG.coreDamp : CFG.limbDamp) : .3;
        if (b.angularDamping !== wantA) b.angularDamping = wantA;
        const wantL = limp ? .12 : .05;
        if (b.linearDamping !== wantL) b.linearDamping = wantL;
        if (!limp) continue;
        const a = b.angularVelocity, w = Math.hypot(a.x, a.y, a.z), m = CFG.maxW[kk];
        if (w > m) { const s = m / w; a.x *= s; a.y *= s; a.z *= s; }
      }
    }
  };
  return { CFG };
})();
window.__REALISM = REALISM;
