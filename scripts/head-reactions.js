// Lifelike reactions for a downed or dying Push. Embedded by scripts/embed-backyard-mode.mjs.
//  - every head shot, punch or slap on a Push that is on the ground sets off a myoclonic jerk
//  - a fatal head wound snaps the arms into decorticate posturing, which then lets go into a limp body
//  - falling bodies windmill their limbs, and hard landings jolt them
(() => {
  const RQ = new Q4(), RQP2 = new Q4(), REL = new THREE.Euler();
  const ARM = n => n[1] === 'a';
  const LEG = n => n[1] === 'l';

  /* ---------- myoclonus: fast attack, quick release, sometimes a second or third beat ---------- */
  // per-joint range of the jerk: [x min, x max, y range, z range] in radians
  const JERK = {
    belly: [.12, .34, .1, .08], chest: [.12, .3, .12, .1], head: [-.45, .4, .35, .22],
    ua: [-.75, -.2, .2, .45], la: [-1.0, -.35, .2, .1], ul: [-.7, -.15, .12, .18], ll: [.25, .95, .08, .05]
  };
  const pick = (a, b) => a + Math.random() * (b - a);
  const RANGE = { la: [-2.15, -.02], ll: [.02, 2.15], ua: [-2.4, .8], ul: [-1.5, .35] };
  // upward speed given to each part on a beat
  const HOP = [['chest', 1.5, .35], ['belly', .9, .2], ['pelvis', .95, .25], ['head', 1.5, .7], ['laL', 2.4, 1.1], ['laR', 2.4, 1.1], ['llL', 1.7, .9], ['llR', 1.7, .9]];

  function capture(d, def) {
    const c = d.P[def.n].b.quaternion, p = d.P[def.p].b.quaternion;
    RQP2.set(p.x, p.y, p.z, p.w).invert();
    RQ.set(c.x, c.y, c.z, c.w).premultiply(RQP2);
    REL.setFromQuaternion(RQ, 'XYZ');
    return [REL.x, REL.y, REL.z];
  }

  function jerk(d, strength) {
    if (!d.rag || d.headBurst && !d.alive && d.myoCount > 2) return;
    strength = clamp(strength, .35, 1.25);
    const beats = [[0, 1]];
    let t = 0;
    for (let i = Math.random() < .45 ? 1 + (Math.random() < .35) : 0; i > 0; i--) {
      t += pick(.11, .24);
      beats.push([t, pick(.3, .65)]);
    }
    const sideBias = Math.random() < .5 ? -1 : 1;
    const joints = [];
    for (const def of PD) {
      if (!def.p) continue;
      const P = d.P[def.n];
      if (P.loose || d.P[def.p].loose) continue;
      const n = def.n, key = ARM(n) || LEG(n) ? n.slice(0, 2) : n;
      const R = JERK[key];
      if (!R) continue;
      // one side usually fires harder than the other
      const amp = strength * (def.side ? (def.side === sideBias ? pick(.8, 1.15) : pick(.3, .9)) : pick(.75, 1.1));
      const base = capture(d, def);
      const off = [pick(R[0], R[1]) * amp, pick(-R[2], R[2]) * amp, (def.side || 1) * pick(-R[3] * .4, R[3]) * amp];
      // a joint already at the end of its range snaps the other way, so it always moves
      const lim = RANGE[key];
      if (lim && (base[0] + off[0] < lim[0] || base[0] + off[0] > lim[1])) off[0] = -off[0];
      joints.push({ def, base, off });
    }
    d.myo = { t: 0, beats, next: 0, joints, strength, end: t + .55 };
    d.myoCount = (d.myoCount || 0) + 1;
    d.rest = false; d.restT = 0;
    wakeDoll(d);
  }

  const envelope = (M) => {
    let e = 0;
    for (const [t0, a] of M.beats) {
      const x = M.t - t0;
      if (x > 0) e += a * (x < .045 ? x / .045 : Math.exp(-(x - .045) / .085));
    }
    return Math.min(1.2, e);
  };

  const target = [0, 0, 0];
  function driveJerk(d, dt) {
    const M = d.myo;
    M.t += dt;
    const e = envelope(M);
    // each beat also lifts the trunk a little, so the whole body hops with it
    while (M.next < M.beats.length && M.t >= M.beats[M.next][0]) {
      const a = M.beats[M.next++][1] * M.strength;
      for (const [k, up, side] of HOP) {
        const P = d.P[k];
        if (P.loose) continue;
        const v = P.b.velocity;
        v.x += pick(-side, side) * a; v.z += pick(-side, side) * a;
        v.y += up * a * pick(.6, 1.15);
        P.b.wakeUp();
      }
    }
    for (const J of M.joints) {
      const P = d.P[J.def.n];
      if (P.loose) continue;
      for (let i = 0; i < 3; i++) target[i] = J.base[i] + J.off[i] * e;
      // strong while contracting, then soft so gravity takes the limb back
      const kp = 6 + 26 * Math.min(1, e), kd = 8 + 40 * Math.min(1, e);
      jpdP(d, J.def, target, kp, kd, dt);
    }
    if (M.t > M.end) d.myo = null;
  }

  /* ---------- decorticate posturing ---------- */
  // Only the arms act: they curl up onto the chest against gravity on soft springs, while the head,
  // trunk and legs stay completely limp.
  Object.assign(BRXN, { fat: 'decorticate posturing' });
  BRXP.fat = {};

  function posture(d) {
    if (!d.P.head || d.P.head.loose || d.headBurst || d.para === 'всё тело') return;
    d.brx = { type: 'fat', t: 0, I: 0, E: null, q: [], hits: d.hits || 0, t0: TNOW, cur: 'fat',
      // ws stays zero so the engine's stiff whole-body pose never applies
      ws: { '-1': 0, 1: 0 }, side: [pick(.78, 1), pick(.78, 1)], attack: pick(.3, .45), hold: pick(1.8, 3.2), release: pick(2, 3) };
    d.tw = null;
    d.rest = false; d.restT = 0;
    wakeDoll(d);
  }

  const HR_brxStart = brxStart;
  brxStart = function (d, type) {
    if (type === 'dec') return posture(d);
    HR_brxStart(d, type);
    if (d.brx) for (const k in d.brx.ws) d.brx.ws[k] *= .55;
  };

  const HR_brxStep = brxStep;
  brxStep = function (d, dt) {
    const B = d.brx;
    if (B.type !== 'fat') return HR_brxStep(d, dt);
    B.t += dt;
    const h = B.attack + B.hold;
    let I;
    if (B.t < B.attack) I = smt(B.t / B.attack);
    else if (B.t < h) I = .93 + .07 * Math.sin(B.t * 31) * Math.sin(B.t * 11);
    else I = 1 - smt(clamp((B.t - h) / B.release, 0, 1));
    B.I = I;
    if (B.t > h + B.release * .6 && !d.relax) d.relax = 2.2;
    if (B.t > h + B.release) d.brx = null;
    return B;
  };

  const FLEX = { uaL: [-.4, .8, .2], laL: [-2.3, .25, 0], uaR: [-.4, -.8, -.2], laR: [-2.3, -.25, 0] };
  function driveFlexors(d, dt) {
    const B = d.brx;
    if (!B || B.type !== 'fat' || B.I < .04) return;
    for (const def of PD) {
      const t = FLEX[def.n];
      if (!t) continue;
      const i = def.side > 0 ? 1 : 0;
      if (d.P[def.n].loose || !d.arms[i]) continue;
      const w = B.I * B.side[i];
      jpdP(d, def, t, 13 * w, 17 * w, dt);
    }
  }

  // after the posturing lets go, the arms fall open instead of staying folded
  const SLACK = { uaL: [-.15, 0, -.55], laL: [-.35, 0, 0], uaR: [-.15, 0, .55], laR: [-.35, 0, 0] };
  function driveSlack(d, dt) {
    d.relax -= dt;
    const w = clamp(d.relax / 1.2, 0, 1);
    for (const def of PD) {
      const t = SLACK[def.n];
      if (!t || d.P[def.n].loose) continue;
      jpdP(d, def, t, 4 + 14 * w, 5 + 18 * w, dt);
    }
    if (d.relax <= 0) d.relax = 0;
  }

  const HR_ragMuscles = ragMuscles;
  ragMuscles = function (d, dt) {
    HR_ragMuscles(d, dt);
    if (!d.rag) { d.myo = null; return; }
    driveFlexors(d, dt);
    if (d.relax > 0) driveSlack(d, dt);
    if (d.myo) driveJerk(d, dt);
  };

  // limbs that are contracting must slide over the floor instead of sticking to it
  const HR_postRag = postRag;
  const FREE = { I: 1 };
  postRag = function (d, dt) {
    // the engine already lets posturing limbs slide; a jerking or slackening body needs the same freedom
    if (d.rag && (d.myo || d.relax > 0)) {
      const keep = d.brx;
      d.brx = FREE;
      HR_postRag(d, dt);
      d.brx = keep;
    } else HR_postRag(d, dt);
  };

  /* ---------- what sets these off ---------- */
  const HR_die = die;
  die = function (d, why) {
    const was = d.alive;
    HR_die(d, why);
    if (was && !d.alive && d.headHit !== undefined && TNOW - d.headHit < 2.5) posture(d);
  };

  const HR_hitDoll = hitDoll;
  hitDoll = function (d, obj, pt, nrm, dir, W, dist, budget) {
    const head = obj.userData.k === 'head', wasRag = d.rag;
    if (head) d.headHit = TNOW;
    const r = HR_hitDoll(d, obj, pt, nrm, dir, W, dist, budget);
    if (head && wasRag) jerk(d, W.rc > .02 || W.pel > 1 ? 1.15 : .9);
    return r;
  };

  const HR_bluntHit = bluntHit;
  bluntHit = function (d, k, P, N, V, o) {
    const head = k === 'head' && !(o && o.fall), wasRag = d.rag;
    if (k === 'head') d.headHit = TNOW;
    const r = HR_bluntHit(d, k, P, N, V, o);
    if (r && head && wasRag && !(d.myo && d.myo.t < .06)) jerk(d, .45 + (r.E || 8) / 40);
    return r;
  };

  /* ---------- falls ---------- */
  const HR_simStep = simStep;
  simStep = function (rdt, dt, gdt, W) {
    for (const d of DOLLS) {
      if (d.myo || d.relax > 0 || d.brx && d.brx.type === 'fat') { d.rest = false; d.restT = 0; }
      if (!d.rag || !d.alive || d.conc < 30) continue;
      const pe = d.P.pelvis.b;
      if (pe.velocity.y < -2.6 && !isHeld(d) && pe.position.y - groundY(pe.position.x, pe.position.z, pe.position.y) > .7) {
        flail(d, dt);
      }
    }
    HR_simStep(rdt, dt, gdt, W);
  };

  const HR_fallProc = fallProc;
  fallProc = function () {
    const hits = FIQ.slice();
    HR_fallProc();
    for (const f of hits) {
      const d = f.d;
      if (!DOLLS.includes(d) || !(f.vn > 4.6) || TNOW - (d.landT || -9) < .6) continue;
      d.landT = TNOW;
      if (window.GORE && f.vn > 6) GORE.splat(d, f.P, f.vn);
      // a long drop onto the head or chest is not survived
      if (d.alive && f.vn > 9 && (f.k === 'head' || f.k === 'chest')) { d.headHit = f.k === 'head' ? TNOW : d.headHit; die(d, 'падение с высоты'); }
      else if (!d.myo && d.rag) jerk(d, clamp((f.vn - 4) / 7, .35, .8));
    }
  };

  window.__REACT = { jerk, posture, FLEX, SLACK };
})();
