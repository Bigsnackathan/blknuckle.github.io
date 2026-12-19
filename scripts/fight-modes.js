/* ===== Fight modes: Boxing, MMA, Octagon sandbox, Training =====
   - A match setup screen (presets and custom: rounds, round length, rest, difficulty, your gloves, the opponent's
     gloves, the referee) then the match in the Boxing Ring or the Octagon (scripts/arenas.js), run by the backyard
     fight's rounds and knockdown rules (scripts/backyard-mode.js) with these settings.
   - A referee who moves: keeps his distance at the side of the fighters, steps in to break a clinch, walks to a
     fighter who is down and counts with his arm, waves it off at a stoppage, and raises his arm to the winner.
   - Three judges score each round 10-9 / 10-8 / 10-10 with their own small differences; a decision shows the cards.
   - The arena's big screen shows round, clock and condition; the crowd cheers knockdowns and the finish.
   - Non-graphic: no blood or gore in these modes (sweat flies instead).
   - Sandbox: the octagon with its gate open; spawn dummies and opponents, reset any time.
   - Training: the gym; heavy bags measure every punch (count, last, best), a dummy to work on.
   Embedded by scripts/embed-backyard-mode.mjs after arenas.js and gloves.js. */
const FIGHT = (() => {
  const KEY = 'blk.fight.v1';
  const DEF = { boxing: { rounds: 3, time: 60, rest: 20, level: 'Normal', glove: 'velcro', oppColor: 'red', ref: 'Normal' }, mma: { rounds: 3, time: 90, rest: 30, level: 'Normal', glove: 'mma', oppColor: 'black', ref: 'Normal' } };
  let C = JSON.parse(JSON.stringify(DEF));
  try { const s = JSON.parse(localStorage.getItem(KEY) || '{}'); for (const k in s) Object.assign(C[k] || {}, s[k]); } catch (e) { }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(C)); } catch (e) { } };
  const PRESETS = {
    boxing: [['Quick', 3, 60, 20], ['Amateur', 3, 180, 60], ['Pro', 10, 180, 60]],
    mma: [['Quick', 3, 90, 30], ['Standard', 3, 300, 60], ['Title', 5, 300, 60]]
  };
  const ARENA = { boxing: 'Boxing Ring', mma: 'Octagon', sandbox: 'Octagon', training: 'Training Gym' };
  const st = { mode: null, active: false, match: false, prevMap: null, ref: null, judges: null, cards: [], lastScore: 0, kdRound: { you: 0, push: 0 }, t: 0, scrT: 0, sweat: null };

  const BKF = () => window.__BKF;
  const A = () => window.__ARENAS && __ARENAS.cur;

  /* ---------- entering and leaving ---------- */
  function open(mode) {
    if (!ARENA[mode]) return;
    if ((mode === 'boxing' || mode === 'mma') && !VR.on) return setup(mode);
    go(mode);
  }
  function go(mode) {
    try { if (window.__START) __START.close(); } catch (e) { }
    // switching straight from one mode to another keeps the map you came from
    if (st.active) { const keep = st.prevMap; leave(true); st.prevMap = keep; }
    else st.prevMap = (window.__LOADOUT && __LOADOUT.P.map) || 'Test Chamber';
    if (Object.values(ARENA).includes(st.prevMap)) st.prevMap = 'Test Chamber';
    st.mode = mode; st.active = true; st.match = mode === 'boxing' || mode === 'mma';
    try { __LOADOUT.chooseMap(ARENA[mode]); } catch (e) { bugLog('fight map', e); }
    // the map's own wandering Pushes go
    for (const d of DOLLS.slice()) if (!d.crowd) removeDoll(d);
    const a = A();
    st.cards = []; st.lastScore = 0; st.kdRound = { you: 0, push: 0 }; DMG.you = DMG.push = 0; DMG.hp = DMG.php = 100;
    referee(a);
    if (st.match) {
      const c = C[mode], B = BKF();
      Object.assign(B.CFG, { rounds: c.rounds, time: c.time, rest: c.rest });
      try { localStorage.setItem('blacktop-knuckles.backyard.level', c.level); } catch (e) { }
      if (a && a.setLatch) a.setLatch(true);
      const H = a ? a.H : 0;
      const venue = mode === 'boxing' ? { you: [0, 1.6, 0], opp: [0, -1.3, 0], after: null } : { you: [0, 1.9, 0], opp: [0, -1.6, 0], after: null };
      B.start(true, venue);
      toast((mode === 'boxing' ? 'Boxing' : 'MMA') + ' · ' + c.rounds + ' × ' + fmt(c.time));
    } else if (mode === 'sandbox') {
      if (a && a.setLatch) a.setLatch(false);
      dummy(0, -1.5); dummy(1.6, .4);
      PL.x = 0; PL.z = 2.4; PL.yaw = 0; PL.feet = groundY(0, 2.4, 3);
      if (VR.on) try { vrRecenter(0, 2.4, 0); } catch (e) { }
      toast('Octagon sandbox · gate is open');
    } else if (mode === 'training') {
      try { setW(WI_HAND); } catch (e) { }
      dummy(0, -1.2);
      const bags = a ? a.bags : [];
      for (const b of bags) b.onHit = () => board();
      board();
      toast('Training · hit the bags');
    }
    try { if (VR.on) { VR.page = 'main'; vrPanel(); } } catch (e) { }
  }
  function leave(quiet) {
    if (!st.active) return;
    st.active = false; st.match = false;
    const B = BKF();
    try { if (B.F.active) B.exit(); } catch (e) { }
    if (st.ref) { st.ref.g.parent && st.ref.g.parent.remove(st.ref.g); st.ref = null; }
    hideSetup();
    const prev = st.prevMap || 'Test Chamber';
    st.mode = null;
    if (!quiet) try { __LOADOUT.chooseMap(prev); } catch (e) { }
    try { if (VR.on) vrPanel(); } catch (e) { }
  }
  // a Push made inside the ring or the cage stands on the platform, not on the floor under it
  const FM_make = makeDoll;
  makeDoll = function (x, z, h) {
    const d = FM_make(x, z, h);
    try {
      const a = A();
      if (d && st.active && a && a.H && a.inside(x, z)) { d.gy = a.H; for (const k in d.P) d.P[k].b.position.y += a.H; }
    } catch (e) { bugLog('fight spawn', e); }
    return d;
  };
  function dummy(x, z) {
    const d = makeDoll(x, z, Math.atan2(PL.x - x, PL.z - z));
    d.name = 'Dummy'; d.dummy = true;
    return d;
  }
  // a dummy just stands there; nothing else changes for the other Pushes
  const FM_think = think;
  think = function (d, dt) {
    if (st.active && d.dummy && d.alive && !d.rag) { d.st = 'idle'; return; }
    return FM_think(d, dt);
  };

  /* ---------- non-graphic: sweat instead of blood ---------- */
  const SW = { n: 220, i: 0, p: [] };
  const swGeo = new THREE.SphereGeometry(1, 6, 4);
  const swMat = new THREE.MeshStandardMaterial({ color: 0xdfeefa, roughness: .05, metalness: .1, transparent: true, opacity: .75 });
  const SWM = new THREE.InstancedMesh(swGeo, swMat, SW.n); SWM.count = 0; SWM.frustumCulled = false; scene.add(SWM);
  function sweat(p, dir, n) {
    for (let i = 0; i < n; i++) {
      const v = new V3(dir.x + rnd(-.6, .6), Math.abs(dir.y) + rnd(.3, 1.2), dir.z + rnd(-.6, .6)).multiplyScalar(rnd(1.2, 2.8));
      SW.p[SW.i] = { p: new V3(p.x, p.y, p.z), v, r: rnd(.003, .007), t: 0 };
      SW.i = (SW.i + 1) % SW.n;
    }
  }
  const SM = new THREE.Matrix4(), SQ = new THREE.Quaternion(), SS = new V3();
  function sweatTick(dt) {
    let n = 0;
    for (const s of SW.p) {
      if (!s || s.t > 1.2) continue;
      s.t += dt; s.v.y -= 9.8 * dt; s.p.addScaledVector(s.v, dt);
      if (s.p.y < (A() ? A().H : 0)) { s.t = 9; continue; }
      SS.setScalar(s.r * (1 - s.t / 1.3)); SM.compose(s.p, SQ, SS); SWM.setMatrixAt(n++, SM);
    }
    SWM.count = n; SWM.instanceMatrix.needsUpdate = true;
  }
  const noGore = () => st.active;
  const FM_gush = gush, FM_spray = spray, FM_emit = emit, FM_wound = addWound, FM_dis = dismember, FM_burst = headBurst;
  gush = function (p, dir, n, ...r) { if (noGore()) { sweat(p, dir || UPV, Math.min(6, n >> 2)); return; } return FM_gush(p, dir, n, ...r); };
  spray = function (p, dir, n, ...r) { if (noGore()) { sweat(p, dir || UPV, Math.min(5, n >> 2)); return; } return FM_spray(p, dir, n, ...r); };
  emit = function (...a) { if (noGore()) return; return FM_emit(...a); };
  // a wound that is never added to the body: code that sets things on the new wound still works
  addWound = function (...a) { if (noGore()) return { part: a[1], cut: false, K: { area: 0, full: 0 }, rate: 0, tags: {}, stub: true }; return FM_wound(...a); };
  dismember = function (d, k) { if (noGore()) return; return FM_dis(d, k); };
  headBurst = function (...a) { if (noGore()) return; return FM_burst(...a); };
  const FM_blunt = bluntHit;
  bluntHit = function (d, k, P, N, V, o) {
    const r = FM_blunt(d, k, P, N, V, o);
    try { if (st.active && P && (k === 'head' || k === 'chest')) { sweat(P, V ? V.clone().normalize() : UPV, k === 'head' ? 6 : 3); const a = A(); if (a && a.cheer) a.cheer.v = Math.min(1, a.cheer.v + .12); } } catch (e) { }
    return r;
  };

  /* ---------- the referee ---------- */
  function referee(a) {
    if (st.ref) { st.ref.g.parent && st.ref.g.parent.remove(st.ref.g); st.ref = null; }
    if (!a || a.kind === 'gym') return;
    const boxing = a.kind === 'ring';
    const shirt = new THREE.MeshStandardMaterial({ color: boxing ? 0xf2f2f2 : 0x161618, roughness: .8 });
    const pants = new THREE.MeshStandardMaterial({ color: 0x141416, roughness: .8 });
    const skin = new THREE.MeshStandardMaterial({ color: 0xd8a77f, roughness: .7 });
    const glove = new THREE.MeshStandardMaterial({ color: boxing ? 0x1e45a8 : 0x111111, roughness: .6 });
    const g = new THREE.Group(), part = (geo, m, x, y, z, parent) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; (parent || g).add(o); return o; };
    const hip = new THREE.Group(); hip.position.y = .95; g.add(hip);
    part(new THREE.CylinderGeometry(.16, .14, .5, 10), shirt, 0, .28, 0, hip);
    part(new THREE.SphereGeometry(.11, 12, 10), skin, 0, .67, 0, hip);
    part(new THREE.SphereGeometry(.113, 12, 8, 0, Math.PI * 2, 0, 1.2), new THREE.MeshStandardMaterial({ color: 0x2a1d14, roughness: .9 }), 0, .69, -.005, hip);
    if (boxing) { const bt = part(new THREE.BoxGeometry(.07, .03, .02), new THREE.MeshStandardMaterial({ color: 0x111111 }), 0, .5, .145, hip); }
    part(new THREE.CylinderGeometry(.15, .15, .14, 10), pants, 0, -.02, 0, hip);
    const limb = (x, y, len, r, m, parent) => { const j = new THREE.Group(); j.position.set(x, y, 0); parent.add(j); part(new THREE.CylinderGeometry(r, r * .85, len, 8), m, 0, -len / 2, 0, j); return j; };
    const legL = limb(-.08, -.05, .9, .065, pants, hip), legR = limb(.08, -.05, .9, .065, pants, hip);
    const armL = limb(-.2, .48, .6, .045, shirt, hip), armR = limb(.2, .48, .6, .045, shirt, hip);
    part(new THREE.SphereGeometry(.045, 8, 6), boxing ? skin : glove, 0, -.62, 0, armL); part(new THREE.SphereGeometry(.045, 8, 6), boxing ? skin : glove, 0, -.62, 0, armR);
    // the count shows as a number over his head
    const cc = mkCanvas(128, 128), cg = cc.getContext('2d'), ct = new THREE.CanvasTexture(cc);
    const num = new THREE.Sprite(new THREE.SpriteMaterial({ map: ct, depthTest: false, transparent: true })); num.scale.set(.42, .42, 1); num.position.y = 2.15; num.visible = false; num.renderOrder = 20; g.add(num);
    const showNum = n => { cg.clearRect(0, 0, 128, 128); cg.fillStyle = 'rgba(0,0,0,.55)'; cg.beginPath(); cg.arc(64, 64, 60, 0, Math.PI * 2); cg.fill(); cg.fillStyle = '#fff'; cg.font = '900 80px system-ui'; cg.textAlign = 'center'; cg.textBaseline = 'middle'; cg.fillText(String(n), 64, 68); ct.needsUpdate = true; num.visible = true; };
    g.position.set(1.4, a.H, -.4);
    scene.add(g);
    st.ref = { g, hip, legL, legR, armL, armR, num, showNum, walk: 0, side: 1, chop: 0, lastCount: -1, raise: 0, wave: 0, clinchT: 0, a };
  }
  const RT = new V3();
  function refTick(dt) {
    const R = st.ref; if (!R) return;
    const a = R.a, B = BKF(), F = B && B.F, d = F && F.active ? F.push : null;
    const you = new V3(PL.x, 0, PL.z), opp = d && DOLLS.includes(d) ? new V3(d.P.pelvis.b.position.x, 0, d.P.pelvis.b.position.z) : null;
    let target = null, face = null, mode = 'stand';
    const keepIn = p => { const lim = (a.kind === 'ring' ? a.S - .45 : a.R - .6); const r = Math.hypot(p.x, p.z); if (a.kind === 'ring') { p.x = clamp(p.x, -lim, lim); p.z = clamp(p.z, -lim, lim); } else if (r > lim) p.multiplyScalar(lim / r); return p; };
    if (F && F.active && opp) {
      const mid = you.clone().add(opp).multiplyScalar(.5), axis = opp.clone().sub(you); axis.y = 0;
      const L = axis.length() || 1; axis.multiplyScalar(1 / L);
      const perp = new V3(-axis.z, 0, axis.x);
      if (F.phase === 'count') { target = opp.clone().addScaledVector(perp, R.side * .9); face = opp; mode = 'count'; }
      else if (F.phase === 'pcount') { target = you.clone().addScaledVector(perp, R.side * .9); face = you; mode = 'count'; }
      else if (F.phase === 'over') { target = mid.clone().addScaledVector(perp, R.side * 1.0); face = mid.clone().addScaledVector(perp, R.side * 4); mode = 'over'; }
      else if (F.phase === 'intro') { target = mid.clone().addScaledVector(perp, .55); face = mid.clone().addScaledVector(perp, -3); mode = 'intro'; }
      else if (F.phase === 'rest') { target = a.kind === 'ring' ? new V3(a.S - .6, 0, -(a.S - .6)) : new V3(a.R - .9, 0, 0); face = new V3(0, 0, 0); }
      else {
        // fighting: stand off to the side of the line between them, on the side with more room
        const sA = mid.clone().addScaledVector(perp, 1.7), sB = mid.clone().addScaledVector(perp, -1.7);
        const room = p => a.kind === 'ring' ? Math.min(a.S - Math.abs(p.x), a.S - Math.abs(p.z)) : a.R - Math.hypot(p.x, p.z);
        if (room(R.side > 0 ? sA : sB) < .5 && room(R.side > 0 ? sB : sA) > room(R.side > 0 ? sA : sB)) R.side *= -1;
        target = R.side > 0 ? sA : sB; face = mid;
        // a clinch: they stay chest to chest; he steps in and breaks it
        if (L < .55) { R.clinchT += dt; if (R.clinchT > 1.6) { R.clinchT = 0; try { B.announce('BREAK!', .9); } catch (e) { } if (d.P.chest) d.P.chest.b.velocity.set(axis.x * 2.2, 0, axis.z * 2.2); PL.x -= axis.x * .35; PL.z -= axis.z * .35; mode = 'break'; target = mid; } }
        else R.clinchT = Math.max(0, R.clinchT - dt);
      }
    } else if (st.mode === 'sandbox') { target = new V3(a.R - .9, 0, -1); face = new V3(0, 0, 0); }
    else { target = new V3(1.4, 0, -.4); face = new V3(0, 0, 0); }
    keepIn(target);
    // never on top of the player
    if (Math.hypot(target.x - PL.x, target.z - PL.z) < .8) { const aw = target.clone().sub(you).setY(0).normalize(); target.copy(you).addScaledVector(aw, .8); keepIn(target); }
    const g = R.g, cur = new V3(g.position.x, 0, g.position.z), to = target.clone().sub(cur), dist = to.length();
    const sp = mode === 'break' ? 3 : 1.6;
    if (dist > .05) { cur.addScaledVector(to.normalize(), Math.min(dist, sp * dt)); R.walk += dt * 9 * Math.min(1, dist * 3); }
    g.position.set(cur.x, a.H, cur.z);
    if (face) { const yaw = Math.atan2(face.x - cur.x, face.z - cur.z); let dy = yaw - g.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); g.rotation.y += dy * Math.min(1, dt * 6); }
    // legs swing while he walks; arms by what he is doing
    const sw = dist > .05 ? Math.sin(R.walk) * .45 : 0;
    R.legL.rotation.x = sw; R.legR.rotation.x = -sw;
    R.hip.position.y = .95 + (dist > .05 ? Math.abs(Math.cos(R.walk)) * .02 : 0);
    let al = -sw * .6, ar = sw * .6, alz = .08, arz = -.08, bend = 0;
    if (mode === 'count') {
      bend = .35;
      const n = F.phase === 'pcount' ? F.count : F.count;
      if (n !== R.lastCount && n > 0 && n <= 10) { R.lastCount = n; R.chop = 1; R.showNum(n); try { SFXR.play('clink', g.position, { g: .25 }); } catch (e) { } }
      R.chop = Math.max(0, R.chop - dt * 3);
      ar = -2.4 + (1 - R.chop) * 1.4; arz = -.2;
    } else { R.lastCount = -1; R.num.visible = false; }
    if (mode === 'intro') { al = -1.4; ar = -1.4; alz = .9; arz = -.9; }
    if (mode === 'over') {
      R.raise = Math.min(1, R.raise + dt * 2);
      const won = F.result && F.result.won;
      // a stoppage: he waves it off first; then his arm goes up on the winner's side
      if (F.result && /knock/i.test(F.result.how) && F.t < 1.2) { R.wave += dt * 14; al = -2.2; ar = -2.2; alz = .6 + Math.sin(R.wave) * .5; arz = -.6 - Math.sin(R.wave) * .5; }
      else if (won === null) { al = -1.2; ar = -1.2; }
      else { const toYou = Math.sin(Math.atan2(PL.x - cur.x, PL.z - cur.z) - g.rotation.y) > 0; if (won ? toYou : !toYou) { al = -3 * R.raise; alz = .25; } else { ar = -3 * R.raise; arz = -.25; } }
    } else R.raise = 0;
    if (mode === 'break') { al = -1.5; ar = -1.5; alz = .3; arz = -.3; }
    R.armL.rotation.set(al, 0, alz); R.armR.rotation.set(ar, 0, arz);
    R.hip.rotation.x = bend;
  }

  /* ---------- judges' cards ---------- */
  // each judge scores the round on the damage each fighter did in it (with his own small differences) and the knockdowns
  const DMG = { you: 0, push: 0, hp: 100, php: 100 };
  function dmgTick() {
    const F = BKF().F; if (!F.active) return;
    if (F.hp < DMG.hp) DMG.push += DMG.hp - F.hp;          // damage the Push did to you
    if (F.pushHp < DMG.php) DMG.you += DMG.php - F.pushHp; // damage you did to the Push
    DMG.hp = F.hp; DMG.php = F.pushHp;
  }
  function scoreRound() {
    const cards = [0, 1, 2].map(j => {
      const d = (DMG.you - DMG.push) * (1 + (j - 1) * .15) + (Math.random() - .5) * 10;
      let you = 10, them = 10;
      if (Math.abs(d) > 6) { if (d > 0) them = 9; else you = 9; }
      them -= st.kdRound.push; you -= st.kdRound.you;
      return [Math.max(7, you), Math.max(7, them)];
    });
    st.cards.push(cards);
    st.kdRound = { you: 0, push: 0 };
    DMG.you = DMG.push = 0;
  }
  function cardText() {
    const tot = [0, 1, 2].map(j => st.cards.reduce((s, r) => [s[0] + r[j][0], s[1] + r[j][1]], [0, 0]));
    const wins = tot.filter(t => t[0] > t[1]).length, losses = tot.filter(t => t[0] < t[1]).length;
    const verdict = wins === 3 ? 'Unanimous decision' : losses === 3 ? 'Unanimous decision' : wins === 2 || losses === 2 ? 'Split decision' : 'Draw';
    return { line: tot.map(t => t[0] + '–' + t[1]).join('  ·  '), verdict, won: wins > losses ? true : losses > wins ? false : null };
  }
  try {
    BKF().on((type, data) => {
      if (!st.match) return;
      const a = A();
      if (type === 'round' && data > 1) scoreRound();
      if (type === 'kd') { st.kdRound[data.who === 'you' ? 'you' : 'push']++; if (a && a.cheer) a.cheer.v = 1; }
      if (type === 'finish') {
        if (a && a.cheer) a.cheer.v = 1;
        if (data.how === 'Decision') {
          scoreRound();
          const c = cardText();
          // in a judged match the cards decide
          data.won = c.won; data.how = c.verdict;
          setTimeout(() => {
            const card = document.getElementById('bkfResult');
            if (card && !card.querySelector('.cards')) {
              const dv = document.createElement('div'); dv.className = 'cards';
              dv.style.cssText = 'margin:8px 0 2px;font:600 14px system-ui;opacity:.9;letter-spacing:.04em';
              dv.textContent = 'Judges: ' + c.line + ' — ' + c.verdict;
              card.insertBefore(dv, card.children[2] || null);
            }
            if (a && a.screen) a.screen.draw(c.verdict.toUpperCase(), c.line, c.won === null ? 'DRAW' : c.won ? 'YOU WIN' : 'PUSH WINS');
          }, 50);
        }
      }
    });
  } catch (e) { bugLog('fight listen', e); }

  /* ---------- the big screen and the gym board ---------- */
  const fmt = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
  function screenTick(dt) {
    const a = A(); if (!a || !a.screen) return;
    if ((st.scrT -= dt) > 0) return; st.scrT = .5;
    const B = BKF(), F = B.F;
    if (st.match && F.active && F.phase !== 'over') {
      const c = C[st.mode];
      a.screen.draw((st.mode === 'mma' ? 'MMA' : 'BOXING') + ' · ROUND ' + F.round + '/' + c.rounds, F.phase === 'rest' ? 'REST' : fmt(Math.max(0, F.clock)), 'YOU ' + Math.ceil(F.hp) + '%   PUSH ' + Math.ceil(F.pushHp) + '%', st.mode === 'mma' ? '#2350b8' : '#d8261f');
    } else if (st.mode === 'sandbox') a.screen.draw('OCTAGON', 'SANDBOX', 'Gate open · spawn from the menu');
  }
  function board() {
    const a = A(); if (!a || !a.board) return;
    const bags = a.bags || [];
    const n = bags.reduce((s, b) => s + b.n, 0), last = bags.reduce((m, b) => b.n ? (b.lastT || 0) >= m.t ? { t: b.lastT || 0, kg: b.last } : m : m, { t: -1, kg: 0 }).kg, best = bags.reduce((m, b) => Math.max(m, b.best), 0);
    a.board(n, last, best);
  }
  // screen punches on a bag (VR hands hit them for real): Strike within reach of a bag hits it
  function bagPunch() {
    const a = A();
    if (!st.active || st.mode !== 'training' || VR.on || !a || !a.bags) return;
    cam.updateMatrixWorld();
    const o = new V3(), f = new V3(); cam.getWorldPosition(o); cam.getWorldDirection(f);
    for (const b of a.bags) {
      const c = new V3(b.b.position.x, b.b.position.y, b.b.position.z), to = c.clone().sub(o);
      const along = to.dot(f), off = to.clone().addScaledVector(f, -along).length();
      if (along > .15 && along < 1.5 && off < .38) {
        const kg = Math.round(120 + Math.random() * 160);
        b.b.applyImpulse(new CV(f.x * 34, 0, f.z * 34), new CV(c.x, c.y + .1, c.z));
        b.lastT = performance.now(); b.hit(kg);
        return true;
      }
    }
  }
  addEventListener('keydown', e => { if (e.code === 'Space' && !e.repeat) bagPunch(); });
  addEventListener('mousedown', e => { if (e.button === 0 && !document.querySelector('#bkStart:not(.hide), #bkSetup.on')) bagPunch(); });
  setTimeout(() => { const f = document.getElementById('fire'); if (f) f.addEventListener('pointerdown', bagPunch); }, 0);

  /* ---------- the octagon fence gives when a body hits it ---------- */
  function fenceTick() {
    const a = A(); if (!a || !a.hitFence) return;
    for (const d of DOLLS) {
      if (d.crowd) continue;
      for (const k of ['chest', 'pelvis', 'head']) {
        const b = d.P[k] && d.P[k].b; if (!b) continue;
        const r = Math.hypot(b.position.x, b.position.z), v = Math.hypot(b.velocity.x, b.velocity.z);
        if (r > a.R - .35 && v > 2 && !(d['__fh' + k] > 0)) { a.hitFence(b.position.x, b.position.z, v); d['__fh' + k] = .5; }
        if (d['__fh' + k] > 0) d['__fh' + k] -= 1 / 60;
      }
    }
  }

  /* ---------- every frame ---------- */
  const FM_frame = frame;
  frame = function (rdt, dt) {
    FM_frame(rdt, dt);
    if (!st.active) return;
    try {
      // the arena was left some other way (another map picked): the mode ends
      const a = A();
      if (!a || !WORLD.active || WORLD.name !== ARENA[st.mode]) { st.active = false; st.match = false; if (st.ref) { st.ref.g.parent && st.ref.g.parent.remove(st.ref.g); st.ref = null; } return; }
      // the match was left from its result card: back to where you came from
      if (st.match && !BKF().F.active) { leave(); return; }
      if (st.match) dmgTick();
      refTick(rdt);
      sweatTick(rdt);
      screenTick(rdt);
      fenceTick();
    } catch (e) { bugLog('fight', e); }
  };

  /* ---------- match setup (screen and phone; VR starts with the saved settings) ---------- */
  const css = document.createElement('style');
  css.textContent = `#bkSetup{position:fixed;inset:0;z-index:61;display:none;align-items:center;justify-content:center;background:rgba(6,6,8,.78);font-family:system-ui,sans-serif;color:#eee}
body.bkf #bkModes,body.bkFight #bkModes,body.bkFight #bkfOpen{display:none!important}#bkSetup.on{display:flex}#bkSetup .card{width:min(560px,92vw);max-height:90vh;overflow:auto;background:#121316;border:1px solid #26282d;border-radius:16px;padding:22px 22px 18px}
#bkSetup h2{font-family:BKAnton,Impact,sans-serif;font-weight:400;font-size:40px;letter-spacing:.02em;margin:0 0 2px;text-transform:uppercase}#bkSetup .sub{color:#8f857c;font-size:12px;letter-spacing:.2em;text-transform:uppercase;margin-bottom:16px}
#bkSetup .row{display:flex;align-items:center;gap:10px;margin:7px 0;flex-wrap:wrap}#bkSetup .row>label{width:120px;color:#aaa;font-size:14px}
#bkSetup .chips{display:flex;gap:6px;flex-wrap:wrap}#bkSetup .chip{all:unset;cursor:pointer;padding:7px 12px;border-radius:999px;background:#1f2126;font:600 14px system-ui;color:#ddd}#bkSetup .chip.on{background:#d8261f;color:#fff}
#bkSetup input[type=range]{width:180px}#bkSetup .val{font:700 14px system-ui;min-width:56px}
#bkSetup .go{all:unset;cursor:pointer;display:block;position:sticky;bottom:0;box-shadow:0 -14px 18px #121316;text-align:center;margin-top:18px;padding:13px;border-radius:12px;background:#d8261f;font:800 18px system-ui;letter-spacing:.06em;text-transform:uppercase}
#bkSetup .back{all:unset;cursor:pointer;display:block;text-align:center;margin-top:8px;padding:9px;color:#aaa;font:600 14px system-ui}
#bkSetup .gl{display:flex;gap:8px}#bkSetup .gl button{all:unset;cursor:pointer;border-radius:10px;padding:4px;background:#1f2126;text-align:center;font:600 12px system-ui;width:88px}#bkSetup .gl button.on{outline:2px solid #d8261f}#bkSetup .gl img{width:80px;height:80px;border-radius:8px;display:block}`;
  document.head.append(css);
  const box = document.createElement('div'); box.id = 'bkSetup'; document.body.append(box);
  const el = (t, p, ...k) => { const e = Object.assign(document.createElement(t), p || {}); e.append(...k); return e; };
  function hideSetup() { box.classList.remove('on'); }
  function setup(mode) {
    const c = C[mode];
    box.innerHTML = '';
    const card = el('div', { className: 'card' });
    card.append(el('h2', { textContent: mode === 'mma' ? 'MMA' : 'Boxing' }), el('div', { className: 'sub', textContent: (mode === 'mma' ? 'Octagon' : 'Boxing ring') + ' · match setup' }));
    const chips = (label, list, cur, on) => { const r = el('div', { className: 'row' }, el('label', { textContent: label })), w = el('div', { className: 'chips' }); for (const [t, v] of list) w.append(el('button', { className: 'chip' + (v === cur ? ' on' : ''), textContent: t, onclick: () => { on(v); save(); setup(mode); } })); r.append(w); return r; };
    const slider = (label, min, max, step, val, show, on) => { const v = el('span', { className: 'val', textContent: show(val) }); return el('div', { className: 'row' }, el('label', { textContent: label }), el('input', { type: 'range', min, max, step, value: val, oninput: e => { on(+e.target.value); v.textContent = show(+e.target.value); save(); } }), v); };
    card.append(chips('Preset', PRESETS[mode].map(p => [p[0], p[0]]), (PRESETS[mode].find(p => p[1] === c.rounds && p[2] === c.time) || [])[0], v => { const p = PRESETS[mode].find(q => q[0] === v); Object.assign(c, { rounds: p[1], time: p[2], rest: p[3] }); }));
    card.append(slider('Rounds', 1, 12, 1, c.rounds, v => v, v => c.rounds = v));
    card.append(slider('Round length', 30, 300, 15, c.time, fmt, v => c.time = v));
    card.append(slider('Rest', 10, 60, 5, c.rest, v => v + ' s', v => c.rest = v));
    card.append(chips('Opponent', [['Easy', 'Easy'], ['Normal', 'Normal'], ['Hard', 'Hard']], c.level, v => c.level = v));
    card.append(chips('Referee', [['Lenient', 'Lenient'], ['Normal', 'Normal'], ['Strict', 'Strict']], c.ref, v => c.ref = v));
    const gl = el('div', { className: 'gl' });
    for (const id in GLOVES.DEFS) { const b = el('button', { className: c.glove === id ? 'on' : '', onclick: () => { c.glove = id; save(); setup(mode); } }); const src = GLOVES.thumb(id, GLOVES.S.color); if (src) b.append(el('img', { src })); b.append(GLOVES.DEFS[id].name); gl.append(b); }
    card.append(el('div', { className: 'row' }, el('label', { textContent: 'Your gloves' }), gl));
    card.append(chips('Glove colour', Object.keys(GLOVES.COLORS).map(k => [k[0].toUpperCase() + k.slice(1), k]), GLOVES.S.color, v => GLOVES.set('color', v)));
    card.append(chips('Opponent colour', Object.keys(GLOVES.COLORS).map(k => [k[0].toUpperCase() + k.slice(1), k]), c.oppColor, v => c.oppColor = v));
    card.append(el('button', { className: 'go', textContent: 'Start ' + (mode === 'mma' ? 'fight' : 'match'), onclick: () => { hideSetup(); go(mode); } }));
    card.append(el('button', { className: 'back', textContent: 'Back', onclick: () => { hideSetup(); try { __START.open('fight'); } catch (e) { } } }));
    box.append(card);
    box.classList.add('on');
    try { if (window.__START) __START.close(); } catch (e) { }
  }

  // the tool column gets a Leave button while a mode is on
  const lv = el('button', { className: 'btn keep', id: 'bkLeaveFight', textContent: '✕ Leave fight', style: 'display:none', onclick: () => leave() });
  try { const t = document.getElementById('tools'); t.insertBefore(lv, t.children[1] || null); } catch (e) { }
  setInterval(() => { lv.style.display = st.active ? '' : 'none'; document.body.classList.toggle('bkFight', st.active); }, 400);

  return {
    open, go, leave, setup, C, PRESETS, sweat, bagPunch,
    get active() { return st.active; }, get mode() { return st.mode; }, get gloves() { return st.active && st.mode !== null; },
    get oppGlove() { return st.mode && C[st.mode] ? C[st.mode].glove : (st.mode === 'mma' || st.mode === 'sandbox' ? 'mma' : 'velcro'); },
    // what the player wears: the match's own choice, MMA gloves in the cage sandbox, your saved pick in training
    get playerGlove() { return st.match && C[st.mode] ? C[st.mode].glove : st.mode === 'sandbox' ? 'mma' : GLOVES.S.id; },
    get oppColor() { return st.mode && C[st.mode] ? C[st.mode].oppColor : 'red'; },
    get ref() { return st.ref; }, get cards() { return st.cards; }
  };
})();
window.__FIGHT = FIGHT;
