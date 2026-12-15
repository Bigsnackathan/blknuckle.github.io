// Wound grabbing: a Push that is still on its feet presses a hand onto its worst fresh wound — the actual spot,
// found with a small inverse-kinematics search over the shoulder and elbow — and looks down at it.
// A wound on one arm is held with the other hand. Embedded by scripts/embed-backyard-mode.mjs.
(() => {
  const LU = .28, LF = .36;
  const RQ = new Q4(), E1 = new THREE.Euler(), QA = new Q4(), QB = new Q4(), V1 = new V3(), V2 = new V3(), DOWN = new V3(0, -1, 0);
  const REACH = { chest: 1, belly: 1, pelvis: 1, head: 1, uaL: 1, laL: 1, uaR: 1, laR: 1, ulL: 1, ulR: 1 };
  // forward kinematics in the chest's joint frame, same conventions as the pose code (jq + turn about Y)
  function hand(side, sh, ab, ry, el, out) {
    const s = side > 0 ? 1 : -1;
    QA.setFromEuler(E1.set(-sh, 0, s * ab)).premultiply(RQ.setFromAxisAngle(UPV, -s * ry));
    QB.setFromEuler(E1.set(-el, 0, 0)).premultiply(QA);
    out.set(s * .235, .095, 0);
    out.add(V1.copy(DOWN).multiplyScalar(LU).applyQuaternion(QA));
    EL.copy(out);
    out.add(V2.copy(DOWN).multiplyScalar(LF).applyQuaternion(QB));
    return out;
  }
  const H = new V3(), EL = new V3(), MID = new V3();
  // the elbow and forearm must stay outside the trunk (a box in front of the spine)
  const inTrunk = p => Math.abs(p.x) < .19 && p.z < .11 && p.z > -.12 && p.y < .2 && p.y > -.55;
  function solve(side, T) {
    let best = null, bd = 1e9;
    const R = [[0, 2.6, .3], [-.3, 1.5, .25], [-.4, 1.1, .25], [0, 2.5, .25]];
    const tryP = (a, b, c, e) => {
      let d2 = hand(side, a, b, c, e, H).distanceToSquared(T);
      MID.copy(EL).lerp(H, .5);
      if (inTrunk(EL) || inTrunk(MID)) d2 += .25;
      if (d2 < bd) { bd = d2; best = [a, b, c, e]; }
    };
    for (let a = R[0][0]; a <= R[0][1]; a += R[0][2]) for (let b = R[1][0]; b <= R[1][1]; b += R[1][2])
      for (let c = R[2][0]; c <= R[2][1]; c += R[2][2]) for (let e = R[3][0]; e <= R[3][1]; e += R[3][2]) tryP(a, b, c, e);
    // refine around the best guess
    let st = [.17, .15, .15, .15];
    for (let it = 0; it < 4; it++) {
      const b0 = best.slice();
      for (let k = 0; k < 4; k++) for (const sg of [-1, 1]) { const p = b0.slice(); p[k] += sg * st[k]; tryP(p[0], p[1], p[2], p[3]); }
      st = st.map(v => v * .5);
    }
    return { p: best, err: Math.sqrt(bd) };
  }

  const WP = new V3(), WN = new V3(), CQ = new Q4(), CQI = new Q4(), CP = new V3();
  function woundWorld(d, w, out, nrm) {
    const P = d.P[w.part];
    if (!P || P.loose) return false;
    const b = P.b, q = b.quaternion;
    CQ.set(q.x, q.y, q.z, q.w);
    out.set(w.lp.x, w.lp.y, w.lp.z).applyQuaternion(CQ).add(V1.set(b.position.x, b.position.y, b.position.z));
    nrm.set(w.ln.x, w.ln.y, w.ln.z).applyQuaternion(CQ);
    return true;
  }
  function pick(d) {
    let best = null, score = 0;
    for (const w of d.wounds || []) {
      if (!REACH[w.part] || !w.lp || !w.ln) continue;
      const s = (w.rate || 0) * 4000 + (w.art ? 3 : 0) + (w.cut ? 1 : 0) + 1 / (1 + (w.t || 0) / 8);
      if (s > score) { score = s; best = w; }
    }
    return best;
  }
  const calm = d => d.alive && !d.rag && !d.hold && !d.fst && d.conc > 40 && (d.pain > 12 || d.blood < 4.7) &&
    !(d.tm && d.tm.target) && !/getup|grabbed|gsit|surrender|fight|held|crawl/.test(d.st);

  function update(d) {
    const G = d.wg || (d.wg = { t: 0, w: null, side: 1, sol: null, k: 0 });
    G.t -= 1 / 60;
    if (G.t > 0 && G.sol) return G;
    G.t = .35;
    const w = pick(d);
    G.w = w;
    if (!w) { G.sol = null; return G; }
    // which hand: the other one for an arm wound, otherwise the one on the wound's side
    const ch = d.P.chest.b;
    if (!woundWorld(d, w, WP, WN)) { G.sol = null; return G; }
    WP.addScaledVector(WN, .035);
    CQ.set(ch.quaternion.x, ch.quaternion.y, ch.quaternion.z, ch.quaternion.w);
    CQI.copy(CQ).invert();
    CP.copy(WP).sub(V2.set(ch.position.x, ch.position.y, ch.position.z)).applyQuaternion(CQI);
    let side = CP.x >= 0 ? 1 : -1;
    if (w.part === 'uaR' || w.part === 'laR') side = -1;
    if (w.part === 'uaL' || w.part === 'laL') side = 1;
    if (!d.arms[side > 0 ? 1 : 0]) side = -side;
    if (!d.arms[side > 0 ? 1 : 0]) { G.sol = null; return G; }
    const r = solve(side, CP);
    G.side = side;
    G.sol = r.err < .14 ? r.p : null;
    return G;
  }

  const WG_animate = animate;
  animate = function (d, dt) {
    WG_animate(d, dt);
    if (!d.wounds || !d.wounds.length || !calm(d)) { if (d.wg) d.wg.k = 0; return; }
    const G = update(d);
    if (!G.sol) { G.k = Math.max(0, G.k - dt * 3); return; }
    G.k = Math.min(1, G.k + dt * 3.5);
    const [sh, ab, ry, el] = G.sol, s = G.side, k = smt(G.k), n = s > 0 ? 'R' : 'L';
    // blend from whatever the arm was doing toward the wound, with a small pressing tremor
    const tr = Math.sin(performance.now() * .012 + d.id) * .03;
    const QT = new Q4().setFromEuler(E1.set(-(sh + tr), 0, s * ab)).premultiply(RQ.setFromAxisAngle(UPV, -s * ry));
    d.J['ua' + n].slerp(QT, k);
    d.J['la' + n].slerp(QB.setFromEuler(E1.set(-el, 0, 0)), k);
    // look down at it, shoulders round a little
    d.J.head.slerp(QA.setFromEuler(E1.set(.45, 0, 0)).premultiply(d.J.head.clone()), k * .6);
    d.boost = Object.assign({}, d.boost, { ['ua' + n]: 3.5, ['la' + n]: 4 });
  };
  const FOLLOW = new Q4();
  const WG_postRag = postRag;
  postRag = function (d, dt) {
    WG_postRag(d, dt);
    const G = d.wg;
    if (!G || !G.sol || !(G.k > .3) || d.rag || !calm(d)) return;
    const n = G.side > 0 ? 'R' : 'L';
    for (const k of ['ua' + n, 'la' + n]) {
      const P = d.P[k];
      if (!P || P.loose || !P.pose) continue;
      const w = (1 - Math.exp(-10 * dt)) * G.k, b = P.b, T = P.pose, q = b.quaternion;
      b.position.x += (T.p.x - b.position.x) * w; b.position.y += (T.p.y - b.position.y) * w; b.position.z += (T.p.z - b.position.z) * w;
      FOLLOW.set(q.x, q.y, q.z, q.w).slerp(T.q, w);
      q.set(FOLLOW.x, FOLLOW.y, FOLLOW.z, FOLLOW.w);
    }
  };
  window.__WGRAB = { solve, hand };
})();
