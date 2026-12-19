/* ===== Headshot drop =====
   A shot that switches the brain off doesn't throw a person backwards: all muscle tone goes at once, the knees
   buckle and the body sinks almost straight down, then folds whichever way its balance takes it — most often
   forward or to a side, sometimes back, but not along the bullet (bullets carry almost no push).
   Before this, two things made Pushes tip back like a plank: the fall was started along the bullet direction, and
   brain posturing (rigid extension) started while still standing. Posturing is real, but it appears in someone
   already down, so here it waits until the body has landed.
   Embedded by scripts/embed-backyard-mode.mjs after ragdoll-realism.js. */
const HSDROP = (() => {
  const CFG = { on: true, fw: .5, side: .3 }; // the rest falls back
  const HD_hit = hitDoll;
  hitDoll = function (d, obj, pt, nrm, dir, W, dist, budget) {
    const head = obj && obj.userData && obj.userData.k === 'head';
    const standing = !d.rag && d.alive && d.P && d.P.pelvis && d.P.pelvis.b.position.y - d.gy > .6;
    const r = HD_hit.apply(this, arguments);
    try { if (CFG.on && head && standing && (d.rag || d.fst) && (!d.alive || d.conc < 25 || d.brx || d.st === 'unconscious' || d.st === 'dead')) drop(d); } catch (e) { bugLog('headshot drop', e); }
    return r;
  };
  function drop(d) {
    if (!d.rag) { try { toRag(d, 0, 0, 0); } catch (e) { return; } }
    d.fst = null; d.frx = null; d.stag = null;
    // hold any posturing until the body is on the ground
    if (d.brx && d.brx.type !== 'off') { d.hsBrx = d.brx; d.brx = null; }
    const r = Math.random(), fw = r < CFG.fw ? 1 : r < CFG.fw + CFG.side ? 0 : -1;
    // the body's own facing, not the bullet's direction
    const f = d.P.chest.b.quaternion.vmult(FZC), fl = Math.hypot(f.x, f.z) || 1, fx = f.x / fl, fz = f.z / fl;
    const sd = Math.random() < .5 ? -1 : 1;
    // fall direction: forward, a side, or back, with some spread
    let gx, gz;
    if (fw === 1) { gx = fx; gz = fz; } else if (fw === -1) { gx = -fx; gz = -fz; } else { gx = fz * sd; gz = -fx * sd; }
    const a = (Math.random() - .5) * .6, c = Math.cos(a), s = Math.sin(a);
    const tx = gx * c - gz * s, tz = gx * s + gz * c;
    for (const k in d.P) {
      const P = d.P[k]; if (P.loose) continue;
      const v = P.b.velocity, y = Math.max(0, P.b.position.y - d.gy);
      // cancel the shove from the shot, sink, and lean the top of the body a little toward the fall side
      v.x = v.x * .15 + tx * .22 * y; v.z = v.z * .15 + tz * .22 * y;
      v.y = Math.min(v.y, -.25);
      P.b.angularVelocity.scale(.2, P.b.angularVelocity);
      P.b.wakeUp();
    }
    d.buck = { t: 0, dur: rnd(.45, .65), fw: fw >= 0 };
    d.hsDrop = { t: 0, tx, tz, k: fw === 1 ? 1.6 : fw === 0 ? 1.3 : .6 };
    if (d.alive) d.st = 'down'; d.downT = rnd(2.5, 3.5);
    wakeDoll(d);
  }
  const HD_rag = ragMuscles;
  ragMuscles = function (d, dt) {
    HD_rag(d, dt);
    const H = d.hsDrop; if (!H) return;
    H.t += dt;
    // keep the upper body tipping toward the fall side while the knees give way, so the weight goes over the
    // knees (forward / sideways) instead of sitting back onto the bottom
    if (H.t < .55 && d.rag) {
      const ramp = Math.min(1, H.t / .15) * (1 - H.t / .55);
      for (const [k, w] of [['head', 1], ['chest', .85], ['belly', .45]]) {
        const P = d.P[k]; if (!P || P.loose) continue;
        P.b.velocity.x += H.tx * H.k * w * ramp * dt * 6; P.b.velocity.z += H.tz * H.k * w * ramp * dt * 6;
      }
    }
    if (d.hsBrx) {
      const ch = d.P.chest.b, low = ch.position.y - groundY(ch.position.x, ch.position.z, ch.position.y) < .35;
      if (low && !d.buck && !d.slump && ch.velocity.length() < 1.2) { if (d.alive) { d.brx = d.hsBrx; d.brx.t = 0; } d.hsBrx = null; }
    }
    if (H.t > 6 || !d.rag) { d.hsDrop = null; d.hsBrx = null; }
  };
  return { CFG };
})();
window.__HSDROP = HSDROP;
