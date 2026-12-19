/* ===== Protective reflexes =====
   People don't stand still while a fist or a bat comes at their face. A standing Push that can see the swing
   coming throws its forearms up in front of the face, tucks the chin, turns the head away and leans back — after
   a human reaction delay (about 0.15–0.25 s, slower when hurt, drunk on fear or dazed), so a quick jab can still
   land before the arms are up. A Push that was hit keeps a wary guard for a moment and covers up faster next time.
   - VR: watches both hands; a hand moving fast toward a Push's head within reach starts the reflex.
   - Screen: a melee swing or punch (click / Space / fire button) at a Push in front of you starts it.
   Purely a pose layer on top of the existing animation; fight opponents (who have their own guard) are skipped.
   Embedded by scripts/embed-backyard-mode.mjs after wound-react.js. */
const REFLEX = (() => {
  const CFG = { on: true, reach: 1.05, speed: 1.9, delay: [.14, .26], hold: .55, chance: .85 };
  const V0 = new V3(), V1 = new V3(), V2 = new V3();
  const hands = [{ p: new V3(), ok: false }, { p: new V3(), ok: false }];
  const GUARD = { shL: 1.45, shR: 1.45, elL: 2.2, elR: 2.2, abL: -.35, abR: -.35, head: .38, lean: -.12 };
  const busy = d => !d.alive || d.rag || d.brain || d.crowd || d.st === 'getup' || d.st === 'sit' || d.st === 'gsit' || d.st === 'lean' || d.kimp > TNOW;
  function sees(d, from) {
    // within about 75° of where the Push is facing
    const dx = from.x - d.x, dz = from.z - d.z;
    const a = Math.atan2(dx, dz) - d.h;
    return Math.cos(a) > .26;
  }
  function trigger(d, from, force) {
    if (!CFG.on || busy(d)) return;
    const R = d.rfx || (d.rfx = { k: 0, wait: -1, hold: 0, wary: 0, side: 1 });
    if (R.wait >= 0 || R.hold > .15) return;
    if (!force && !sees(d, from)) return;
    if (!force && Math.random() > CFG.chance + R.wary * .1) return;
    // slower when hurt or terrified, faster when already wary
    const hurt = 1 - Math.max(0, Math.min(1, (d.hp === undefined ? 100 : d.hp) / 100));
    R.wait = CFG.delay[0] + Math.random() * (CFG.delay[1] - CFG.delay[0]) + hurt * .12 + (d.fear > .7 ? .06 : 0) - R.wary * .08;
    R.side = (from.x - d.x) * Math.cos(d.h) - (from.z - d.z) * Math.sin(d.h) > 0 ? -1 : 1; // turn away from the side it comes from
  }
  function headOf(d, out) { const h = d.P && d.P.head; if (!h) return null; return out.copy(h.pose ? h.pose.p : h.b.position); }

  // VR hands
  function watchHands(dt) {
    if (!VR.on || dt <= 0) { hands[0].ok = hands[1].ok = false; return; }
    [VR.L, VR.R].forEach((c, i) => {
      const H = hands[i];
      if (!c || !c.grip) { H.ok = false; return; }
      c.grip.getWorldPosition(V0);
      if (H.ok) {
        V1.copy(V0).sub(H.p).divideScalar(dt); // hand velocity
        const sp = V1.length();
        if (sp > CFG.speed) {
          for (const d of DOLLS) {
            if (busy(d) || !headOf(d, V2)) continue;
            const dist = V2.distanceTo(V0);
            if (dist > CFG.reach + .25 || dist < .08) continue;
            V2.sub(V0).divideScalar(dist);
            if (V1.dot(V2) / sp > .55) trigger(d, cam.getWorldPosition(new V3()));
          }
        }
      }
      H.p.copy(V0); H.ok = true;
    });
  }
  // screen swings
  function swing() {
    try {
      if (VR.on) return;
      const W = WPN[wi]; if (!W || !(W.melee || W.hand || W.blunt || W.blade)) return;
      cam.getWorldPosition(V0); cam.getWorldDirection(V1);
      for (const d of DOLLS) {
        if (busy(d) || !headOf(d, V2)) continue;
        V2.sub(V0); const L = V2.length();
        if (L > 2.2) continue;
        if (V2.dot(V1) / L > .8) trigger(d, V0);
      }
    } catch (e) { }
  }
  addEventListener('mousedown', e => { if (e.button === 0 && document.pointerLockElement) swing(); });
  addEventListener('keydown', e => { if (e.code === 'Space' && !e.repeat) swing(); });
  setTimeout(() => { const f = document.getElementById('fire'); if (f) f.addEventListener('touchstart', swing, { passive: true }); }, 0);
  // getting hit makes a Push wary: it covers up quicker for a while
  const RF_hit = hitDoll;
  hitDoll = function (d) {
    const r = RF_hit.apply(this, arguments);
    try { if (d && d.alive && !d.rag) { const R = d.rfx || (d.rfx = { k: 0, wait: -1, hold: 0, wary: 0, side: 1 }); R.wary = Math.min(1, R.wary + .5); } } catch (e) { }
    return r;
  };

  function tickDoll(d, dt) {
    const R = d.rfx; if (!R) return;
    if (busy(d)) { R.k = 0; R.wait = -1; R.hold = 0; return; }
    if (R.wait >= 0) { R.wait -= dt; if (R.wait < 0) { R.wait = -1; R.hold = CFG.hold + R.wary * .4; } }
    R.hold = Math.max(0, R.hold - dt);
    R.wary = Math.max(0, R.wary - dt * .12);
    // arms come up fast (about 0.1 s) and drop slowly
    const want = R.hold > 0 ? 1 : 0;
    R.k += (want - R.k) * Math.min(1, dt * (want ? 16 : 3.5));
  }
  // pose layer: after the normal animation, blend arms, head and chest toward the cover-up
  const RF_animate = animate;
  animate = function (d, dt) {
    RF_animate(d, dt);
    const R = d.rfx;
    if (!R || R.k < .01 || busy(d)) return;
    try {
      const P = PT0, k = R.k * R.k * (3 - 2 * R.k);
      for (const q in GUARD) P[q] = P[q] + (GUARD[q] - P[q]) * k;
      const tw = R.side * .45 * k;
      for (let i = 0; i < 2; i++) { const s = i ? 'R' : 'L'; if (!d.arms[i]) { P['sh' + s] = .05; P['el' + s] = .1; P['ab' + s] = .05; } }
      jq(d, 'chest', P.lean * .6, tw * .5, 0);
      jq(d, 'head', P.head - P.lean * .5, tw, 0);
      jq(d, 'uaL', -P.shL, 0, -P.abL); jq(d, 'laL', -P.elL, 0, 0);
      jq(d, 'uaR', -P.shR, 0, P.abR); jq(d, 'laR', -P.elR, 0, 0);
    } catch (e) { bugLog('reflex', e); }
  };
  const RF_frame = frame;
  frame = function (rdt, dt) {
    RF_frame(rdt, dt);
    try { watchHands(rdt); for (const d of DOLLS) if (d.rfx) tickDoll(d, rdt); } catch (e) { bugLog('reflex', e); }
  };
  return { CFG, trigger, swing, G: GUARD };
})();
window.__REFLEX = REFLEX;
