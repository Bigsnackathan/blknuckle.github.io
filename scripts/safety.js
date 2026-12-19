/* ===== Safety net =====
   One NaN anywhere (a grenade thrown with no wind-up time, a body knocked to infinity) used to reach a light or a
   mesh, and three.js then failed to draw the whole scene every frame from then on. This module:
   - cleans the numbers going into a grenade throw,
   - watches lights, meshes and physics bodies twice a second and puts anything that has gone NaN out of harm's way,
   - keeps the debug handles (__G.setW, __G.shoot ...) pointing at the current, wrapped functions.
   Embedded last by scripts/embed-backyard-mode.mjs. */
const SAFETY = (() => {
  const ok = v => v && isFinite(v.x) && isFinite(v.y) && isFinite(v.z);
  const fix = (v, d) => { if (!ok(v)) v.set(d ? d.x : 0, d ? d.y : 1, d ? d.z : 0); return v; };

  const SF_gren = grenThrow;
  grenThrow = function (pos, vel, spin) {
    try {
      const P = new V3(PL.x || 0, (PL.feet || 0) + 1.4, PL.z || 0);
      fix(pos, P); fix(vel, new V3(0, 2, 0)); if (spin) fix(spin, new V3());
      if (typeof GREN === 'object' && !(GREN.hold >= 0)) GREN.hold = 0;
    } catch (e) { }
    return SF_gren(pos, vel, spin);
  };

  let t = 0, fixed = 0;
  const W0 = new V3();
  function sweep() {
    // lights and drawable things whose world position has gone NaN would break the whole frame
    scene.traverse(o => {
      if (!(o.isLight || o.isMesh || o.isPoints || o.isLine || o.isSprite)) return;
      if (!ok(o.position) || !isFinite(o.scale.x) || !isFinite(o.quaternion.w)) {
        o.position.set(0, -500, 0); o.scale.set(1, 1, 1); o.quaternion.set(0, 0, 0, 1); o.visible = false;
        if (o.isLight) o.intensity = 0;
        fixed++;
      }
    });
    for (const b of world.bodies.slice()) {
      if (!ok(b.position) || !ok(b.velocity)) {
        // a Push's body part goes back next to the body; anything else is taken out of the world
        let doll = null;
        for (const d of DOLLS) for (const k in d.P) if (d.P[k].b === b) doll = d;
        if (doll) {
          const c = doll.P.pelvis && ok(doll.P.pelvis.b.position) ? doll.P.pelvis.b.position : { x: PL.x + 2, y: 1, z: PL.z };
          b.position.set(c.x, c.y + .2, c.z); b.velocity.set(0, 0, 0); b.angularVelocity.set(0, 0, 0);
          if (!isFinite(b.quaternion.w)) b.quaternion.set(0, 0, 0, 1);
        } else world.removeBody(b);
        fixed++;
      }
    }
    if (!isFinite(PL.x) || !isFinite(PL.z)) { PL.x = 0; PL.z = 0; fixed++; }
  }
  const SF_frame = frame;
  frame = function (rdt, dt) {
    SF_frame(rdt, dt);
    if ((t -= rdt) > 0) return;
    t = .5;
    try { sweep(); } catch (e) { bugLog('safety', e); }
  };

  // debug handles: keep them on the wrapped versions
  try {
    const G = window.__G;
    if (G) Object.assign(G, { setW: i => setW(i), shoot: (...a) => shoot(...a), removeDoll: d => removeDoll(d), spawnDoll: (...a) => spawnDoll(...a), hitDoll: (...a) => hitDoll(...a), bluntHit: (...a) => bluntHit(...a), dismember: (d, n) => dismember(d, n), explode: (...a) => explode(...a) });
  } catch (e) { }

  return { sweep, get fixed() { return fixed; } };
})();
window.__SAFETY = SAFETY;
