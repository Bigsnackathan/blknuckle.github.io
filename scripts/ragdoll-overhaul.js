// Ragdoll and animation overhaul. Embedded into the game by scripts/embed-backyard-mode.mjs.
(() => {
  /* ---------- physics: finer steps and stiffer joints while the scene is small ---------- */
  const RG_step = world.step.bind(world);
  world.step = function (h, dt, max) {
    // headsets get a lighter version: the frame budget matters more there
    if (VR.on) {
      if (DOLLS.length > 3) return RG_step(h, dt, max);
      world.solver.iterations += 2;
      return RG_step(1 / 90, dt, 3);
    }
    if (DOLLS.length <= 3) {
      world.solver.iterations += 4;
      return RG_step(1 / 120, dt, 5);
    }
    return RG_step(h, dt, max);
  };

  /* ---------- muscles that give way locally when a body part is hit ---------- */
  const GROUP = {
    pelvis: 'core', belly: 'core', chest: 'core', head: 'head',
    uaL: 'armL', laL: 'armL', uaR: 'armR', laR: 'armR',
    ulL: 'legL', llL: 'legL', ulR: 'legR', llR: 'legR'
  };
  // [part, share of the impulse] for each part that can be struck
  const CHAIN = {
    head: [['head', 1.5], ['chest', .45]],
    chest: [['chest', .9], ['belly', .5], ['head', .45]],
    belly: [['belly', .9], ['chest', .5], ['pelvis', .35]],
    pelvis: [['pelvis', .8], ['belly', .4]],
    uaL: [['uaL', 1.2], ['chest', .3]], laL: [['laL', 1.5], ['uaL', .5]],
    uaR: [['uaR', 1.2], ['chest', .3]], laR: [['laR', 1.5], ['uaR', .5]],
    ulL: [['ulL', .9], ['pelvis', .25]], llL: [['llL', 1], ['ulL', .4]],
    ulR: [['ulR', .9], ['pelvis', .25]], llR: [['llR', 1], ['ulR', .4]]
  };

  function weaken(d, group, amount) {
    const w = d.weak || (d.weak = {});
    w[group] = Math.max(w[group] || 0, amount);
  }

  function react(d, k, V, force) {
    const len = Math.hypot(V.x, V.z) || 1, dx = V.x / len, dz = V.z / len;
    const group = GROUP[k] || 'core';
    weaken(d, group, .85 * force);
    if (group === 'head') weaken(d, 'core', .3 * force);
    if (group === 'core') {
      weaken(d, 'armL', .3 * force);
      weaken(d, 'armR', .3 * force);
      weaken(d, 'legL', .2 * force);
      weaken(d, 'legR', .2 * force);
    }
    for (const [part, share] of CHAIN[k] || []) {
      const P = d.P[part];
      if (!P || P.loose) continue;
      const b = P.b, s = share * force;
      // realistic: a punch moves the part it lands on a little; the rest is the muscles giving way
      b.velocity.x += dx * .45 * s;
      b.velocity.z += dz * .45 * s;
      // spin so the top of the part is carried along the blow (up x direction)
      b.angularVelocity.x += dz * 1.8 * s;
      b.angularVelocity.z -= dx * 1.8 * s;
      b.wakeUp();
    }
    d.lastHit = { dx, dz, force, t: TNOW };
  }

  drive = function (d, dt) {
    const mu = d.mus;
    if (mu < .02 || dt <= 0) return;
    const kb = Math.min(1, dt * 18);
    for (const def of PD) {
      const P = d.P[def.n];
      if (P.loose) continue;
      let w = mu;
      const n = def.n, i = def.side > 0 ? 1 : 0;
      if (n[1] === 'l') w *= d.legs[i] ? 1 : (d.st === 'lean' || d.st === 'getup') ? .3 : .1;
      else if (n[1] === 'a') {
        w *= d.arms[i] ? 1 : 0;
        if (d.stag && w > 0 && !(d.clutch > 0)) w = Math.max(w, .8);
      }
      if (d.weak) w *= 1 - (d.weak[GROUP[n]] || 0);
      if (w <= 0) continue;
      const boost = d.boost && d.boost[n] || 1;
      const b = P.b, T = P.pose, bq = b.quaternion;
      QC.set(bq.x, bq.y, bq.z, bq.w).invert();
      QE.copy(T.q).multiply(QC);
      if (QE.w < 0) { QE.x = -QE.x; QE.y = -QE.y; QE.z = -QE.z; QE.w = -QE.w; }
      const sn = Math.sqrt(QE.x * QE.x + QE.y * QE.y + QE.z * QE.z), ang = 2 * Math.atan2(sn, QE.w);
      let wx = 0, wy = 0, wz = 0;
      if (sn > 1e-6) {
        const k = Math.min(ang * 16 * boost, 20 * boost) / sn;
        wx = QE.x * k; wy = QE.y * k; wz = QE.z * k;
      }
      const av = b.angularVelocity, ka = Math.min(1, kb * w * ORI[n] * boost);
      av.x += (wx - av.x) * ka;
      av.y += (wy - av.y) * ka;
      av.z += (wz - av.z) * ka;
      const pin = PIN[n] * w;
      if (pin > 0) {
        const kl = Math.min(1, kb * pin * 2.2 * boost), v = b.velocity, gain = 10 * Math.min(boost, 1.8);
        v.x += ((T.p.x - b.position.x) * gain + d.vx - v.x) * kl;
        v.y += ((T.p.y - b.position.y) * gain - v.y) * kl + 9.82 * dt * Math.min(1, pin * 1.3);
        v.z += ((T.p.z - b.position.z) * gain + d.vz - v.z) * kl;
      }
    }
  };

  const RG_simStep = simStep;
  simStep = function (rdt, dt, gdt, W) {
    for (const d of DOLLS) {
      const w = d.weak;
      if (!w) continue;
      let left = 0;
      for (const g in w) {
        w[g] *= Math.exp(-dt * (g === 'head' ? 6.5 : 5));
        left = Math.max(left, w[g]);
      }
      if (left < .02) d.weak = null;
    }
    RG_simStep(rdt, dt, gdt, W);
  };

  const RG_bluntHit = bluntHit;
  bluntHit = function (d, k, P, N, V, o) {
    const wasRag = d.rag;
    const result = RG_bluntHit(d, k, P, N, V, o);
    if (result && !(o && o.fall)) {
      react(d, k, V, clamp((result.E || 8) / 20, .25, 1));
      if (!wasRag && d.rag) followThrough(d);
    }
    return result;
  };

  // A body dropped by a punch keeps the momentum of that punch and folds at the knees.
  function followThrough(d) {
    const h = d.lastHit;
    if (!h) return;
    for (const [part, share] of [['pelvis', .15], ['belly', .25], ['chest', .35], ['head', .4]]) {
      const P = d.P[part];
      if (!P || P.loose) continue;
      P.b.velocity.x += h.dx * h.force * share;
      P.b.velocity.z += h.dz * h.force * share;
      P.b.wakeUp();
    }
    d.buck = { t: 0, dur: .4, fw: h.dx * Math.sin(d.h) + h.dz * Math.cos(d.h) > 0 };
  }

  const RG_toRag = toRag;
  toRag = function (d, dx, dz, pw) {
    const wasRag = d.rag, h = d.lastHit, punched = h && TNOW - h.t < .45;
    if (punched && !dx && !dz) { dx = h.dx; dz = h.dz; }
    RG_toRag(d, dx, dz, pw);
    if (!wasRag) {
      d.sj = null;
      if (punched) followThrough(d);
    }
  };

  /* ---------- a body, not a puppet: anatomical joint limits, soft-tissue friction, dead weight ---------- */
  // [x min, x max, y min, y max, z min, z max] relative to the parent. Elbows and knees are hinges.
  const LIMIT = {
    belly: [-.22, .45, -.3, .3, -.22, .22], chest: [-.22, .42, -.32, .32, -.24, .24], head: [-.65, .7, -.95, .95, -.42, .42],
    laL: [-2.45, .03, -.55, .55, -.12, .12], laR: [-2.45, .03, -.55, .55, -.12, .12],
    llL: [-.03, 2.4, -.1, .1, -.08, .08], llR: [-.03, 2.4, -.1, .1, -.08, .08],
    ulL: [-1.9, .42, -.45, .45, -.3, .75], ulR: [-1.9, .42, -.45, .45, -.75, .3]
  };
  const RQP = new Q4(), RQC = new Q4(), EU = new THREE.Euler(), goal = [0, 0, 0];
  function realism(d, dt) {
    const still = !d.alive || d.conc < 30, active = d.myo;
    const friction = Math.min(.5, dt * (!d.alive ? 5 : still ? 4 : 2));
    for (const def of PD) {
      if (!def.p) continue;
      const P = d.P[def.n], Q = d.P[def.p];
      if (P.loose || !Q || Q.loose) continue;
      const c = P.b, par = Q.b;
      // joints resist being swung: kills the wet-noodle flop and the jitter on the floor
      if (!active) {
        const sc = Q.m / (P.m + Q.m), sp = 1 - sc, w = c.angularVelocity, wp = par.angularVelocity;
        const x = (w.x - wp.x) * friction, y = (w.y - wp.y) * friction, z = (w.z - wp.z) * friction;
        w.x -= x * sc; w.y -= y * sc; w.z -= z * sc;
        wp.x += x * sp; wp.y += y * sp; wp.z += z * sp;
      }
      const L = LIMIT[def.n];
      if (!L) continue;
      RQP.set(par.quaternion.x, par.quaternion.y, par.quaternion.z, par.quaternion.w).invert();
      RQC.set(c.quaternion.x, c.quaternion.y, c.quaternion.z, c.quaternion.w).premultiply(RQP);
      EU.setFromQuaternion(RQC, 'XYZ');
      const at = [EU.x, EU.y, EU.z];
      let worst = 0;
      for (let i = 0; i < 3; i++) {
        goal[i] = clamp(at[i], L[i * 2], L[i * 2 + 1]);
        worst = Math.max(worst, Math.abs(goal[i] - at[i]));
      }
      // small overshoots are just flesh giving; past that the joint pushes back
      if (worst > .08 && worst < 2.2) jpdP(d, def, goal, 5 + 9 * Math.min(1, worst), 14, dt);
    }
    if (!still || active) return;
    // nobody who has gone limp stays balanced on their knees: tip them the way they already lean
    const ch = d.P.chest, pe = d.P.pelvis.b;
    if (!ch.loose && !(d.brx && d.brx.t < .5)) {
      const up = ch.b.position.y - groundY(ch.b.position.x, ch.b.position.z, ch.b.position.y);
      if (up > .5 && Math.abs(ch.b.velocity.y) < .7) {
        d.tipT = (d.tipT || 0) + dt;
        let x = ch.b.position.x - pe.position.x, z = ch.b.position.z - pe.position.z;
        if (Math.hypot(x, z) < .05) { x = Math.sin(d.h); z = Math.cos(d.h); }
        const l = Math.hypot(x, z), a = Math.min(1, d.tipT) * 3.5 * dt;
        if (d.tipT > .25) { ch.b.velocity.x += x / l * a; ch.b.velocity.z += z / l * a; ch.b.wakeUp(); d.rest = false; d.restT = 0; }
      } else d.tipT = 0;
    }
    // flesh does not bounce, and a body that has nearly stopped settles instead of creeping
    const pv = d.P.pelvis.b.velocity, calm = Math.hypot(pv.x, pv.y, pv.z) < .45;
    for (const k in d.P) {
      const P = d.P[k];
      if (P.loose) continue;
      const b = P.b, v = b.velocity;
      if (v.y > .5 && b.position.y - groundY(b.position.x, b.position.z, b.position.y) < .28) v.y *= .35;
      if (calm && v.lengthSquared() < .25) {
        const k2 = 1 - Math.min(.3, dt * 4);
        v.x *= k2; v.z *= k2;
        b.angularVelocity.scale(k2, b.angularVelocity);
      }
    }
  }

  // no helicoptering limbs: cap how fast a loose body can spin
  const RG_postRag = postRag;
  postRag = function (d, dt) {
    RG_postRag(d, dt);
    if (!d.rag) return;
    if (dt > 0 && !isHeld(d)) realism(d, dt);
    for (const k in d.P) {
      if (d.P[k].loose) continue;
      const w = d.P[k].b.angularVelocity, s = w.length();
      if (s > 16) w.scale(16 / s, w);
    }
  };

  /* ---------- animation: eased transitions and a proper walk cycle ---------- */
  const JOINTS = ['belly', 'chest', 'head', 'uaL', 'laL', 'uaR', 'laR', 'ulL', 'llL', 'ulR', 'llR'];
  const Z_AXIS = new V3(0, 0, 1), ROLL = new Q4();

  function walkCycle(d) {
    if (d.st === 'getup' || d.st === 'grabbed' || d.stag || d.fst || d.clutch > 0 || d.limp < 1) return;
    if (!d.legs[0] || !d.legs[1] || !d.arms[0] || !d.arms[1]) return;
    const v = d.spd, s = Math.sin(d.ph), c = Math.cos(d.ph);
    const dir = d.st === 'backoff' || d.st === 'recoil' ? -1 : 1;
    const stride = clamp(.24 + v * .19, .24, .82), run = clamp((v - 1.6) / 1.4, 0, 1);
    const knee = side => {
      const swing = Math.max(0, side * c * dir);
      return .08 + (stride * 1.25 + .22) * swing * Math.sqrt(swing) + .14 * Math.max(0, -side * c * dir) * Math.abs(s);
    };
    const hipL = stride * s, hipR = -stride * s;
    jq(d, 'ulL', -hipL - run * .12, 0, 0);
    jq(d, 'ulR', -hipR - run * .12, 0, 0);
    jq(d, 'llL', knee(1) + run * .3, 0, 0);
    jq(d, 'llR', knee(-1) + run * .3, 0, 0);
    if (d.st !== 'backoff' && d.st !== 'recoil') {
      const lean = .04 + v * .065, twist = stride * .2 * s;
      jq(d, 'belly', lean * .4, -twist * .4, 0);
      jq(d, 'chest', lean * .6, -twist, 0);
      jq(d, 'head', -lean * .5, twist * 1.3 + d.lk.yaw * .6, 0);
      jq(d, 'uaL', hipL * .85, 0, -.09);
      jq(d, 'uaR', hipR * .85, 0, .09);
      jq(d, 'laL', -(.22 + run * .9 + Math.max(0, -s) * .45), 0, 0);
      jq(d, 'laR', -(.22 + run * .9 + Math.max(0, s) * .45), 0, 0);
    }
    d.root.q.multiply(ROLL.setFromAxisAngle(Z_AXIS, s * .045 * Math.min(1, v)));
  }

  const RG_animate = animate;
  animate = function (d, dt) {
    RG_animate(d, dt);
    if (dt > 0 && d.spd > .05 && WALKST[d.st]) walkCycle(d);
    if (!d.sj || dt <= 0) {
      d.sj = {};
      for (const n of JOINTS) d.sj[n] = d.J[n].clone();
      d.sq = d.root.q.clone();
      d.sy = d.root.p.y - d.gy;
      return;
    }
    const a = 1 - Math.exp(-(d.animRate || 15) * dt);
    for (const n of JOINTS) {
      d.sj[n].slerp(d.J[n], a);
      d.J[n].copy(d.sj[n]);
    }
    d.sq.slerp(d.root.q, a);
    d.root.q.copy(d.sq);
    d.sy += (d.root.p.y - d.gy - d.sy) * a;
    d.root.p.y = d.gy + d.sy;
  };

  // a body that is still flying or tumbling must not start crawling, sitting up or heading for a wall
  function airborne(d) {
    if (!d.rag) return false;
    const pe = d.P.pelvis.b, ch = d.P.chest.b;
    const h = Math.min(pe.position.y, ch.position.y) - groundY(pe.position.x, pe.position.z, pe.position.y);
    return h > .45 || pe.velocity.length() > 2.6;
  }
  const RG_decide = decide;
  decide = function (d) {
    if (d.alive && airborne(d)) { d.downT = Math.max(d.downT, .35); return; }
    return RG_decide(d);
  };
  const RG_writhe = writhe;
  writhe = function (d, dt) { if (airborne(d)) return; return RG_writhe(d, dt); };
  const RG_crawl = crawl;
  crawl = function (d, dt) {
    if (airborne(d)) return;
    return RG_crawl(d, dt);
  };

  // throwing: the release speed cap was far too low, so a hard throw barely left the hand
  throwCap = function (d, two) {
    let m = 0, vx = 0, vy = 0, vz = 0;
    for (const k in d.P) { const P = d.P[k]; if (P.loose) continue; const b = P.b; m += b.mass; vx += b.velocity.x * b.mass; vy += b.velocity.y * b.mass; vz += b.velocity.z * b.mass; }
    if (!m) return;
    vx /= m; vy /= m; vz /= m;
    const H = two ? 10 : 7.5, U = two ? 6.5 : 5, hs = Math.hypot(vx, vz), kh = hs > H ? H / hs : 1, ny = Math.min(vy, U), cx = vx * kh, cz = vz * kh;
    for (const k in d.P) {
      const P = d.P[k]; if (P.loose) continue;
      const b = P.b, v = b.velocity;
      let rx = v.x - vx, ry = v.y - vy, rz = v.z - vz;
      const rl = Math.sqrt(rx * rx + ry * ry + rz * rz);
      if (rl > 4) { const q = 4 / rl; rx *= q; ry *= q; rz *= q; }
      v.x = cx + rx; v.y = ny + ry; v.z = cz + rz;
      const w = b.angularVelocity, wl = w.length();
      if (wl > 9) w.scale(9 / wl, w);
    }
    d.thrown = 1.5;
  };

  const RG_startGetup = startGetup;
  startGetup = function (d, kind, wall) {
    if (airborne(d)) return;
    d.sj = null;
    d.weak = null;
    return RG_startGetup(d, kind, wall);
  };
})();
