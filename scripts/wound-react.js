/* ===== Wound reactions: a Push reacts to where it was hit =====
   - Heart: a few unsteady seconds at most, then the heart stops and the body drops.
   - Throat (carotid, jugular, or a deep arterial cut on the neck): both hands clamp onto the throat,
     blood comes up out of the mouth, it staggers and goes down within a few seconds, still clutching.
   - Gut (liver, spleen, stomach, kidney, bowel, or a deep belly cut): doubles over holding its belly with
     both hands, shuffles, then sinks and falls; once down, fear makes it crawl away (leaving a smear).
   - Leg flesh wound without a break: a real limp.
   The core's medical model (bleeding, organs, arrest, crawling) is unchanged; this adds the visible body
   language and the timing. Embedded by scripts/embed-backyard-mode.mjs after wound-grab.js. */
const WREACT = (() => {
  const GUT = { liver: 1, spleen: 1, stomach: 1, kidney: 1, bowel: 1 };
  const E1 = new THREE.Euler(), QA = new Q4(), QB = new Q4(), RQ = new Q4(), QP = new Q4(), FOLLOW = new Q4();
  // both-hand holds, solved once in the chest frame (same IK as wound-grab.js)
  const SOL = {};
  function sol(name, side, x, y, z) {
    if (SOL[name + side]) return SOL[name + side];
    const r = window.__WGRAB && __WGRAB.solve(side, new V3(x, y, z));
    return (SOL[name + side] = r && r.err < .16 ? r.p : null);
  }
  const holds = {
    neck: s => sol('neck', s, s * .032, .155, .07),
    gut: s => sol('gut', s, s * .065, -.2, .12)
  };

  const R = d => d.wr || (d.wr = { neck: -1, gut: -1, heart: -1, fallAt: -1, blood: 0 });
  function hit(d, kind) {
    if (!d.alive) return;
    const r = R(d);
    if (r[kind] < 0) {
      r[kind] = TNOW;
      const t = kind === 'neck' ? rnd(2.4, 4) : kind === 'gut' ? rnd(4, 7) : rnd(.8, 1.6);
      r.fallAt = r.fallAt < 0 ? TNOW + t : Math.min(r.fallAt, TNOW + t);
    }
    d.fear = 1; d.knowsGun = true;
  }

  // bullets: the core reports each organ it passes through
  const WR_apply = applyOrgan;
  applyOrgan = function (d, h, W, rec, ctx) {
    WR_apply(d, h, W, rec, ctx);
    try {
      const k = h.el.k;
      if (k === 'heart' && h.direct) { hit(d, 'heart'); if (d.heartT < 0 || d.heartT > 2.5) d.heartT = rnd(1, 2.2); }
      else if (k === 'carotid' || k === 'jugular') hit(d, 'neck');
      else if (GUT[k] && h.direct) hit(d, 'gut');
    } catch (e) { bugLog('wreact', e); }
  };
  // blades and anything else: look at the wounds themselves
  function scan(d) {
    const r = R(d);
    for (const w of d.wounds || []) {
      if (w.wrSeen) continue;
      w.wrSeen = true;
      const deep = w.cut && w.K && w.K.area > .0012;
      if (w.part === 'head' && (w.art || deep) && w.lp && w.lp.y < -.06) hit(d, 'neck');
      else if ((w.part === 'belly' || w.part === 'pelvis') && deep) hit(d, 'gut');
      else if ((w.part[0] === 'u' || w.part[0] === 'l') && w.part[1] === 'l' && d.legs[w.part.endsWith('R') ? 1 : 0]) d.limp = Math.min(d.limp, .5);
    }
    return r;
  }

  const standing = d => d.alive && !d.rag && !d.hold && !d.fst && d.conc > 25 && !/getup|grabbed|gsit|held|crawl|surrender/.test(d.st);
  const which = d => { const r = d.wr; if (!r) return null; if (r.neck >= 0) return 'neck'; if (r.gut >= 0) return 'gut'; return null; };

  const WR_animate = animate;
  animate = function (d, dt) {
    WR_animate(d, dt);
    try {
      if (!d.wounds || !d.wounds.length) return;
      const r = scan(d), kind = which(d);
      if (!kind) return;
      if (!standing(d)) { r.k = 0; return; }
      r.k = Math.min(1, (r.k || 0) + dt * 4);
      const k = smt(r.k), tr = Math.sin(performance.now() * .014 + d.id) * .035;
      for (const s of [-1, 1]) {
        const n = s > 0 ? 'R' : 'L', p = holds[kind](s);
        if (!p || !d.arms[s > 0 ? 1 : 0] || d.P['ua' + n].loose || d.P['la' + n].loose) continue;
        const [sh, ab, ry, el] = p;
        QA.setFromEuler(E1.set(-(sh + tr), 0, s * ab)).premultiply(RQ.setFromAxisAngle(UPV, -s * ry));
        d.J['ua' + n].slerp(QA, k);
        d.J['la' + n].slerp(QB.setFromEuler(E1.set(-el, 0, 0)), k);
      }
      if (kind === 'gut') {
        // doubled over
        d.J.belly.premultiply(QP.setFromEuler(E1.set(.32 * k, 0, 0)));
        d.J.chest.premultiply(QP.setFromEuler(E1.set(.28 * k, 0, 0)));
        d.J.head.premultiply(QP.setFromEuler(E1.set(.25 * k, 0, 0)));
        d.limp = Math.min(d.limp, .45);
      } else {
        d.J.head.premultiply(QP.setFromEuler(E1.set(-.15 * k, Math.sin(performance.now() * .006 + d.id) * .12, 0)));
      }
      d.boost = Object.assign({}, d.boost, { uaL: 3.5, laL: 4, uaR: 3.5, laR: 4 });
    } catch (e) { bugLog('wreactPose', e); }
  };

  const WR_post = postRag;
  postRag = function (d, dt) {
    WR_post(d, dt);
    const r = d.wr;
    if (!r || !(r.k > .3) || !which(d) || !standing(d)) return;
    for (const k of ['uaL', 'laL', 'uaR', 'laR']) {
      const P = d.P[k];
      if (!P || P.loose || !P.pose) continue;
      const w = (1 - Math.exp(-10 * dt)) * r.k, b = P.b, T = P.pose, q = b.quaternion;
      b.position.x += (T.p.x - b.position.x) * w; b.position.y += (T.p.y - b.position.y) * w; b.position.z += (T.p.z - b.position.z) * w;
      FOLLOW.set(q.x, q.y, q.z, q.w).slerp(T.q, w);
      q.set(FOLLOW.x, FOLLOW.y, FOLLOW.z, FOLLOW.w);
    }
  };

  // timing: they go down, and the throat-cut ones bring blood up
  let tick = 0;
  const WR_frame = frame;
  frame = function (rdt, dt) {
    WR_frame(rdt, dt);
    if (!(dt > 0)) return;
    tick -= dt;
    try {
      for (const d of DOLLS) {
        const r = d.wr;
        if (!r || !d.alive) continue;
        if (r.neck >= 0 && TNOW - r.neck < 9 && (r.blood -= dt) <= 0) {
          r.blood = rnd(.35, .8);
          const h = d.P.head;
          if (h && !h.loose) {
            const b = h.b, at = new CV(0, -.045, .085), w = new CV();
            b.pointToWorldFrame(at, w);
            const es = EMIT_SRC; EMIT_SRC = d;
            for (let i = 0; i < 3; i++) emit(new V3(w.x, w.y, w.z), new V3(rnd(-.15, .15), rnd(-.2, .25), rnd(-.1, .2)).add(new V3(b.velocity.x, b.velocity.y, b.velocity.z)), .003, rnd(1e-8, 4e-8), 0);
            EMIT_SRC = es;
            if (Math.random() < .35 && window.SFXR) SFXR.play('grunt', new V3(w.x, w.y, w.z), { g: .25, rate: rnd(.75, .9), wet: .2, ref: 2 });
          }
        }
        if (r.fallAt >= 0 && TNOW >= r.fallAt) {
          r.fallAt = -1;
          if (!d.rag && !d.hold) {
            const ch = d.P.chest.b, q = ch.quaternion, f = new V3(0, 0, 1).applyQuaternion(new Q4(q.x, q.y, q.z, q.w));
            try { startFallStep(d, f.x, f.z, { imp: r.heart >= 0 ? 1.2 : .7 }); } catch (e) { toRag(d, f.x, f.z, .4); d.st = 'down'; d.downT = rnd(2, 3); }
          }
        }
      }
    } catch (e) { bugLog('wreactTick', e); }
  };
  return { hit, holds, SOL };
})();
window.__WREACT = WREACT;
