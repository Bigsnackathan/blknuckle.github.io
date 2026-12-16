// Limb-driven ragdoll locomotion, waist severing and anti-tunnelling.
// Embedded into the game by scripts/embed-backyard-mode.mjs (after ragdoll-overhaul.js).
//
// A body on the ground only moves through the limbs it still has that are touching the ground:
//  - a hand that is planted pulls the shoulders towards it, and stops pulling once the shoulders reach it;
//  - a lower leg on the ground pushes the hips during its extension phase;
//  - no limb in contact means no traction at all (the body can only roll and writhe).
// So a push with one arm lurches, one with no legs drags itself on its arms, one with no arms worms
// along on its legs, and one cut in half at the waist pulls its upper body along with both hands.
(() => {
  const LP = { vmax: 1.6, arm: 1, leg: .45, lift: .16, ccd: true };
  window.__LIMB = LP;
  const V = new CANNON.Vec3();

  const attached = (d, k) => { const P = d.P[k]; if (!P || P.loose) return false; return k === 'pelvis' || !!d.C[k]; };
  const armOk = (d, i) => { const s = i ? 'R' : 'L'; return d.arms[i] && attached(d, 'la' + s) && attached(d, 'ua' + s) && !d.P['la' + s].loose && (!d.waist || true); };
  const legOk = (d, i) => { const s = i ? 'R' : 'L'; return d.legs[i] && !d.waist && attached(d, 'll' + s) && attached(d, 'ul' + s); };

  // the core calls this from crawl() in place of its old whole-body glide; returns true when it handled the drive
  LP.drive = function (d, P, Dx, Dz, vt, side, ph, pls, dt, gy) {
    if (LP.off) return false;
    const ch = P.chest.b, f = ch.quaternion.vmult(new CANNON.Vec3(0, 0, 1)), prone = Math.max(0, Math.min(1, -f.y + .15));
    let trac = 0, armN = 0, legN = 0;
    for (let i = 0; i < 2; i++) {
      if (!armOk(d, i)) continue;
      const s = i ? 'R' : 'L', la = P['la' + s].b, ua = P['ua' + s].b, pl = d.cr.pl[i];
      if (!pl || la.position.y > gy + .2) continue;
      // anchored hand ahead of the shoulder pulls; one level with or behind the shoulder has nothing left to give
      const a = (pl.x - ua.position.x) * Dx + (pl.z - ua.position.z) * Dz;
      if (a > .02) { trac += LP.arm * Math.min(1, a / .14); armN++; }
      // the muscles do the pulling: with the hand fixed on the floor, bending the elbow and bringing the
      // upper arm down to the side drags the shoulders up to the hand
      if (d.rpo) { d.rpo['el' + s] = Math.max(.3, Math.min(2.1, 2.1 - a * 4)); d.rpo['sh' + s] = Math.max(.6, Math.min(2.1, .6 + a * 3.2)); }
    }
    if (!d.para) for (let i = 0; i < 2; i++) {
      if (!legOk(d, i)) continue;
      const ll = P[i ? 'llR' : 'llL'].b, ext = ((ph + (i === side ? 0 : .5)) % 1) < .5;
      if (ext && ll.position.y < gy + .18) { trac += LP.leg; legN++; }
    }
    trac = Math.min(1.2, trac);
    const str = Math.max(.25, Math.min(1, (d.conc - 25) / 50)) * Math.max(.3, Math.min(1, (d.blood - 1.6) / 2)) * (d.fear > .6 ? 1.25 : 1);
    const sp = LP.vmax * str * trac * (.35 + .65 * Math.max(0, pls)) * (.3 + .7 * prone);
    const k = Math.min(1, 18 * dt);
    d.lpT = { trac, armN, legN, sp };
    // the upper body follows the hands; the hips follow the legs (or get dragged through the spine)
    const share = { chest: 1, belly: .85, head: .8, pelvis: legN ? .8 : .35 };
    for (const n in share) {
      const Q = P[n]; if (!Q || Q.loose) continue;
      if (n === 'pelvis' && d.waist) continue;
      const v = Q.b.velocity, along = v.x * Dx + v.z * Dz, want = sp * share[n];
      if (want <= along && trac === 0) continue; // no contact: leave it to friction
      const dv = (want - along) * k;
      v.x += Dx * dv; v.z += Dz * dv;
    }
    // arms take some of the chest's weight while pulling, so it scrapes rather than ploughs
    if (armN && ch.position.y < gy + .32) ch.velocity.y += (LP.lift * Math.min(1, trac) - ch.velocity.y) * k * .35;
    return true;
  };

  /* ---------- cut in half at the waist ---------- */
  const LOWER = ['pelvis', 'ulL', 'ulR', 'llL', 'llR'];
  function severWaist(d, at) {
    if (d.waist) return;
    d.waist = at;
    d.legs = [0, 0];
    if (!d.para) d.para = 'waist';
    // a slice already marked the lower half loose; a joint break marks it here
    if (at !== 'slice') { for (const k of LOWER) d.P[k].loose = true; }
    d.lower = Object.keys(d.P).filter(k => d.P[k].loose && (LOWER.includes(k) || k === 'belly'));
    d.waistT = 0; d.pain = 100; d.fear = 1;
    if (!d.rag) try { toRag(d); } catch (e) { }
    d.st = 'crawl'; d.rest = false; d.tgt = null; d.tt = -1;
  }
  LP.severWaist = severWaist;
  // the upper half is what the AI drives: hand crawl() and writhe() a view where the top part is the "pelvis"
  function upperView(d) {
    const top = d.P.belly.loose ? 'chest' : 'belly', Q = {};
    for (const k in d.P) if (!d.lower.includes(k)) Q[k] = d.P[k];
    Q.pelvis = d.P[top];
    return Q;
  }
  function withUpper(d, fn) {
    if (!d.waist) return fn();
    const P0 = d.P; d.P = upperView(d);
    try { return fn(); } finally { d.P = P0; }
  }
  const L_crawl = crawl;
  crawl = function (d, dt) { return withUpper(d, () => L_crawl(d, dt)); };
  const L_writhe = writhe;
  writhe = function (d, dt) { return withUpper(d, () => L_writhe(d, dt)); };
  const L_getup = startGetup;
  startGetup = function (d, kind, wall) { if (d.waist) { d.st = 'crawl'; return; } return L_getup(d, kind, wall); };
  const L_decide = decide;
  decide = function (d) {
    const r = L_decide(d);
    if (d.waist && d.alive && d.conc >= 22 && !/crawl|towall|grabbed|held/.test(d.st)) { d.st = 'crawl'; d.rest = false; }
    return r;
  };
  // cut in half the body bleeds out within a minute or so: long enough to drag itself a few metres
  function waistTick(d, dt) {
    if (!d.waist || !d.alive) return;
    d.waistT += dt;
    d.blood = Math.max(0, d.blood - dt * .055);
    d.pain = Math.max(d.pain, 90);
  }

  /* ---------- continuous collision: fast parts can't tunnel through walls between steps ---------- */
  const prev = new WeakMap(), RR = new CANNON.RaycastResult(), A = new CANNON.Vec3(), B = new CANNON.Vec3();
  world.addEventListener('preStep', () => {
    if (!LP.ccd) return;
    for (const d of DOLLS) { if (!d.rag && !d.thrown) continue; for (const k in d.P) { const b = d.P[k].b; let p = prev.get(b); if (!p) prev.set(b, p = new CANNON.Vec3()); p.copy(b.position); p.ok = 1; } }
  });
  world.addEventListener('postStep', () => {
    if (!LP.ccd) return;
    for (const d of DOLLS) {
      if (!d.rag && !d.thrown) continue;
      for (const k in d.P) {
        const b = d.P[k].b, p = prev.get(b); if (!p || !p.ok) continue; p.ok = 0;
        const dx = b.position.x - p.x, dy = b.position.y - p.y, dz = b.position.z - p.z, m = Math.hypot(dx, dy, dz);
        if (m < .09) continue; // slow enough that the contact solver sees every wall
        A.copy(p); B.copy(b.position); let hit = null, best = 1e9;
        world.raycastAll(A, B, { skipBackfaces: true, collisionFilterMask: -1 }, r => {
          if (r.body && r.body.mass === 0 && r.distance < best && !r.body.isTrigger && r.body.collisionResponse !== false) { best = r.distance; hit = { p: r.hitPointWorld.clone(), n: r.hitNormalWorld.clone() }; }
        });
        if (!hit) continue;
        const rad = Math.min(.08, b.boundingRadius * .5 || .05);
        b.position.set(hit.p.x + hit.n.x * rad, hit.p.y + hit.n.y * rad, hit.p.z + hit.n.z * rad);
        const vn = b.velocity.dot(hit.n);
        if (vn < 0) { b.velocity.x -= hit.n.x * vn * 1.15; b.velocity.y -= hit.n.y * vn * 1.15; b.velocity.z -= hit.n.z * vn * 1.15; }
        LP.ccdHits = (LP.ccdHits || 0) + 1;
      }
    }
  });

  const L_frame = frame;
  frame = function (rdt, dt) {
    L_frame(rdt, dt);
    for (const d of DOLLS) {
      if (d.crowd) continue;
      try { waistTick(d, dt); } catch (e) { bugLog('limbs', e); }
    }
  };
})();
