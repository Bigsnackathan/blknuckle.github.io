// Backyard Fight: rounds, knockdowns, blocking, an opponent that boxes back, and its own HUD.
// Embedded into the game by scripts/embed-backyard-mode.mjs (after backyard-scene.js).
(() => {
  const BKF_I18N = {
    ru: {
      'Backyard fight': 'Дворовая драка', 'Boxing only': 'Только бокс', 'Free fight (weapons)': 'Свободный бой (оружие)',
      'Exit backyard': 'Выйти со двора', 'Easy': 'Легко', 'Normal': 'Нормально', 'Hard': 'Сложно', 'Block': 'Блок',
      'Round': 'Раунд', 'FIGHT!': 'БОЙ!', 'You': 'Ты', 'KNOCKDOWN!': 'НОКДАУН!', 'You are down!': 'Ты на полу!',
      'Tap Strike to get up': 'Жми «Удар», чтобы встать', 'End of round': 'Конец раунда', 'YOU WIN': 'ПОБЕДА',
      'YOU LOSE': 'ПОРАЖЕНИЕ', 'DRAW': 'НИЧЬЯ', 'Knockout': 'Нокаут', 'Technical knockout': 'Технический нокаут',
      'Decision': 'По очкам', 'Rematch': 'Реванш', 'Leave': 'Уйти', 'BLOCKED': 'БЛОК', 'COUNTER!': 'КОНТРУДАР!',
      'Weapons are disabled in boxing mode': 'В режиме бокса оружие отключено', 'Close': 'Закрыть',
      'Hold Block to guard. Duck or step back to dodge.': 'Держи «Блок», чтобы закрыться. Приседай или отходи, чтобы уклониться.',
      '+ Манекен': '+ Push'
    },
    pl: {
      'Backyard fight': 'Walka na podwórku', 'Boxing only': 'Tylko boks', 'Free fight (weapons)': 'Wolna walka (broń)',
      'Exit backyard': 'Wyjdź z podwórka', 'Easy': 'Łatwy', 'Normal': 'Normalny', 'Hard': 'Trudny', 'Block': 'Blok',
      'Round': 'Runda', 'FIGHT!': 'WALKA!', 'You': 'Ty', 'KNOCKDOWN!': 'NOKDAUN!', 'You are down!': 'Leżysz!',
      'Tap Strike to get up': 'Stukaj „Uderz”, aby wstać', 'End of round': 'Koniec rundy', 'YOU WIN': 'WYGRANA',
      'YOU LOSE': 'PRZEGRANA', 'DRAW': 'REMIS', 'Knockout': 'Nokaut', 'Technical knockout': 'Techniczny nokaut',
      'Decision': 'Na punkty', 'Rematch': 'Rewanż', 'Leave': 'Wyjdź', 'BLOCKED': 'BLOK', 'COUNTER!': 'KONTRA!',
      'Weapons are disabled in boxing mode': 'Broń jest wyłączona w trybie boksu', 'Close': 'Zamknij',
      'Hold Block to guard. Duck or step back to dodge.': 'Trzymaj „Blok”, aby się osłonić. Kucnij lub cofnij się, by uniknąć.',
      '+ Манекен': '+ Push'
    },
    en: { '+ Манекен': '+ Push', 'Aim at a mannequin': 'Aim at Push', 'Drag a mannequin': 'Drag Push' }
  };
  const BKF_tr = tr;
  tr = function (text) {
    const table = BKF_I18N[LANG];
    return table && table[text] || BKF_tr(text);
  };

  const DIFF = {
    Easy: { gap: 1.5, block: .12, power: .42, windup: .3, speed: 1 },
    Normal: { gap: 1, block: .28, power: .62, windup: .22, speed: 1.3 },
    Hard: { gap: .6, block: .45, power: .9, windup: .16, speed: 1.65 }
  };
  // rounds, their length and the rest between them can be changed by a fight mode (scripts/fight-modes.js)
  const CFG = { rounds: 3, time: 60, rest: 4 };
  const HOLD = .09;   // a punch stays at full extension this long so the arm visibly arrives
  // kept from the earlier balance pass: the first punches of a fight land softer
  const PUNCHES_BEFORE_FULL_FORCE = 8, EARLY_PUNCH_FORCE = .35;
  let level = 'Normal';
  try { level = localStorage.getItem('blacktop-knuckles.backyard.level') || level; } catch (e) { /* private mode */ }
  if (!DIFF[level]) level = 'Normal';

  const F = {
    active: false, boxing: true, push: null, phase: 'intro', clock: 0, t: 0, round: 1,
    hp: 100, st: 100, pushHp: 100, kd: 0, pushKd: 0, score: 0, punches: 0,
    blockHeld: false, blockKey: false, blockUntil: 0, count: 0, taps: 0, needTaps: 0, fall: 0,
    hand: 0, standY: 0, downFor: 0, result: null, combo: 0, comboT: 0, staggerT: 0, holdUp: false, wantsDown: false, getUpAt: 0, staysDown: false
  };

  const orig = {
    reset: resetScene, bluntHit, think, frame, animate, setW, whlToggle, wgrid, wpnVrBtns, vrBtns, vrPanel, setLang,
    dollBlocked, plBlocked, freeSpot, plBump, updPlayer, meleeShoot, melee2D, grabStart, grabEnd, decide,
    toRag, startStagger, startFallStep, procHit, postRag
  };

  /* ---------- sound ---------- */
  function sound(fn) {
    const a = ac();
    if (!a || !(GFX.vol > 0)) return;
    const out = a.createGain();
    out.gain.value = GFX.vol;
    out.connect(a.destination);
    fn(a, out, a.currentTime);
  }
  function bell(times) {
    // a real ringing bell take, struck once per ring
    if (window.SFXR && SFXR.has('pin')) {
      for (let i = 0; i < times; i++) SFXR.play('pin', null, { g: .7, rate: .62, wet: .3, at: i * .32, tag: 'bell' });
      return;
    }
    sound((a, out, now) => {
      for (let i = 0; i < times; i++) {
        for (const [freq, vol] of [[880, .22], [1318, .12], [2210, .07]]) {
          const o = a.createOscillator(), g = a.createGain(), at = now + i * .32;
          o.frequency.value = freq;
          g.gain.setValueAtTime(vol, at);
          g.gain.exponentialRampToValueAtTime(.001, at + 1.1);
          o.connect(g); g.connect(out); o.start(at); o.stop(at + 1.15);
        }
      }
    });
  }
  function thud(strength, sharp) {
    if (window.SFXR && SFXR.has('punch')) { SFXR.play(sharp ? 'slap' : 'punch', null, { g: Math.min(1, .5 + strength * .5), rate: .95 + Math.random() * .1, wet: .2 }); return; }
    sound((a, out, now) => {
      const o = a.createOscillator(), g = a.createGain();
      o.type = sharp ? 'square' : 'sine';
      o.frequency.setValueAtTime(sharp ? 240 : 130, now);
      o.frequency.exponentialRampToValueAtTime(45, now + .14);
      g.gain.setValueAtTime(.35 * strength, now);
      g.gain.exponentialRampToValueAtTime(.001, now + .18);
      o.connect(g); g.connect(out); o.start(now); o.stop(now + .2);
    });
  }

  /* ---------- the opponent's body ---------- */
  // Local "R" limbs sit on +x, which is the lead side of his stance; "L" limbs are the power side.
  const KEYS = ['yaw', 'y', 'lean', 'roll', 'tw', 'head', 'hipL', 'hipR', 'knL', 'knR', 'adL', 'adR',
    'shL', 'shR', 'abL', 'abR', 'elL', 'elR', 'ryL', 'ryR'];
  const STANCE = {
    yaw: -.38, y: .91, lean: .14, roll: 0, tw: 0, head: .12,
    hipL: -.14, hipR: .34, knL: .34, knR: .3, adL: .08, adR: .1,
    shL: .62, shR: .82, abL: .14, abR: .14, elL: 2.2, elR: 1.95, ryL: .22, ryR: .22
  };
  const HIGH_GUARD = { lean: .24, head: .3, shL: 1.12, shR: 1.15, abL: .02, abR: .02, elL: 2.25, elR: 2.2, ryL: .4, ryR: .4, y: .88, knL: .45, knR: .42 };
  // windup pose, contact pose, seconds to strike / recover, damage, which part of you it goes for
  const ATTACKS = {
    jab: { wind: { tw: .1, elR: 2.15 }, hit: { shR: 1.55, elR: .06, abR: .06, ryR: 0, tw: -.3, lean: .2, hipR: .42 }, strike: .09, back: .2, dmg: 7, high: true, arm: 'R' },
    cross: { wind: { tw: -.2, shL: .5 }, hit: { shL: 1.55, elL: .06, abL: .04, ryL: 0, tw: .62, lean: .3, hipL: .06, knL: .5, yaw: -.2 }, strike: .12, back: .28, dmg: 13, high: true, arm: 'L' },
    hook: { wind: { tw: .5, abR: 1.2, shR: .35, elR: 1.6, ryR: -.2 }, hit: { tw: -.6, abR: 1.38, shR: .85, elR: 1.45, ryR: .5, lean: .18 }, strike: .13, back: .3, dmg: 15, high: true, arm: 'R' },
    uppercut: { wind: { y: .8, lean: .36, knL: .75, knR: .7, hipL: .2, hipR: .6, shL: .05, elL: 1.6, tw: -.3 }, hit: { y: .93, lean: .02, shL: 1.45, elL: 1.35, abL: .02, ryL: .35, tw: .42 }, strike: .13, back: .32, dmg: 17, high: true, arm: 'L' },
    body: { wind: { y: .82, lean: .35, knL: .6, knR: .6, hipL: .1, hipR: .55, tw: -.3 }, hit: { y: .78, lean: .6, shL: 1.05, elL: .25, abL: .08, tw: .5, knL: .75, knR: .7, hipR: .7 }, strike: .12, back: .3, dmg: 10, high: false, arm: 'L' }
  };

  function newBrain() {
    return { cd: 1.2, atk: null, combo: [], mode: 'press', modeT: 1, side: Math.random() < .5 ? 1 : -1, guardT: 0, slipT: 0, slip: 1, step: 0, moving: 0, stamina: 100, pose: null };
  }

  function chooseCombo() {
    const list = F.push && F.pushHp < 35 ? [['jab'], ['cross'], ['hook']] :
      [['jab'], ['jab', 'cross'], ['jab', 'jab', 'cross'], ['cross'], ['hook'], ['jab', 'cross', 'hook'], ['body', 'hook'], ['uppercut'], ['jab', 'body']];
    return list[ri(list.length)].slice();
  }

  function moveBrain(d, mx, mz, dt) {
    const x = d.x, z = d.z;
    if (!dollBlocked(d.x + mx, d.z, d.gy)) d.x += mx;
    if (!dollBlocked(d.x, d.z + mz, d.gy)) d.z += mz;
    d.vx = dt > 0 ? (d.x - x) / dt : 0;
    d.vz = dt > 0 ? (d.z - z) / dt : 0;
    d.spd = Math.hypot(d.vx, d.vz);
  }

  function fightThink(d, dt) {
    const b = d.brain || (d.brain = newBrain()), D = DIFF[level];
    d.st = 'fightGuard';
    d.path = null;
    d.fear = 0;
    d.knowsGun = false;
    d.mus += (1 - d.mus) * Math.min(1, dt * 4);
    const dx = cam.position.x - d.x, dz = cam.position.z - d.z, dist = Math.hypot(dx, dz) || .001;
    const nx = dx / dist, nz = dz / dist;
    face(d, cam.position, dt, 5.5);
    d.lookP = cam.position;
    b.guardT = Math.max(0, b.guardT - dt);
    b.slipT = Math.max(0, b.slipT - dt);
    b.stamina = Math.min(100, b.stamina + dt * 14);
    if (b.rocked > 0) {
      b.rocked -= dt;
      moveBrain(d, -nx * dt * .6, -nz * dt * .6, dt);
      return;
    }

    const fighting = !AIOFF && !GHOST && (!F.boxing || F.phase === 'fight');
    const hurt = d.clutch > 0 || F.pushHp < 22;
    if (b.atk) {
      const a = b.atk, A = ATTACKS[a.name];
      a.t += dt;
      d.st = 'fightPunch';
      if (!a.done && a.t >= a.wind + A.strike + HOLD / 2) {
        a.done = true;
        if (fighting) resolveHit(d, A, dist);
      }
      // step into the punch so it has a chance to connect
      if (a.t < a.wind + A.strike && dist > .92) moveBrain(d, nx * dt * 1.1, nz * dt * 1.1, dt);
      else moveBrain(d, 0, 0, dt);
      if (a.t >= a.wind + A.strike + HOLD + A.back) {
        b.atk = null;
        if (!b.combo.length) b.cd = D.gap * rnd(.6, 1.4) * (b.stamina < 30 ? 1.8 : 1);
      }
    } else {
      b.cd -= dt;
      b.modeT -= dt;
      if (b.modeT <= 0) {
        const r = Math.random();
        b.mode = hurt ? 'out' : r < .5 ? 'press' : r < .85 ? 'circle' : 'out';
        b.modeT = rnd(.7, 1.9);
        if (Math.random() < .5) b.side *= -1;
      }
      // neutral corner while you are on the floor
      const want = F.phase === 'pcount' ? 2.6 : b.mode === 'out' ? 1.7 : b.cd <= .25 ? .98 : 1.12;
      let vx = 0, vz = 0;
      if (dist > want + .06) { vx = nx; vz = nz; }
      else if (dist < want - .12) { vx = -nx; vz = -nz; }
      if (b.mode === 'circle' && dist < 2) { vx += -nz * b.side * .8; vz += nx * b.side * .8; }
      const L = Math.hypot(vx, vz), speed = D.speed * (hurt ? .6 : 1);
      if (L > .01) moveBrain(d, vx / L * speed * dt, vz / L * speed * dt, dt);
      else moveBrain(d, 0, 0, dt);
      if (b.combo.length || (b.cd <= 0 && dist < 1.35 && fighting && F.phase !== 'pcount')) {
        if (!b.combo.length) b.combo = chooseCombo();
        const name = b.combo.shift();
        b.atk = { name, t: 0, done: false, wind: D.windup * (name === 'jab' ? .8 : 1.15) * (hurt ? 1.5 : 1) };
        b.stamina -= ATTACKS[name].dmg;
      }
    }
    // never stand inside the player's face
    const near = Math.hypot(cam.position.x - d.x, cam.position.z - d.z);
    if (near < .74) {
      const k = (.74 - near) * Math.min(1, dt * 14);
      if (!dollBlocked(d.x - nx * k, d.z - nz * k, d.gy)) { d.x -= nx * k; d.z -= nz * k; }
    }
    d.guard = b.guardT > 0;
    d.gy = groundY(d.x, d.z, d.gy);
  }

  const RY = new Q4();
  function fightPose(d, dt) {
    const b = d.brain || (d.brain = newBrain()), now = performance.now() / 1000;
    const P = Object.assign({}, STANCE);
    const tired = F.boxing && F.pushHp < 30 ? 1 : b.stamina < 25 ? .5 : 0;
    // bounce, breathing and footwork
    const speed = clamp(d.spd / 1.2, 0, 1);
    b.moving += (speed - b.moving) * Math.min(1, dt * 8);
    b.step += dt * (6.5 + d.spd * 3.5);
    const s = Math.sin(b.step) * b.moving, c = Math.cos(b.step) * b.moving;
    P.y += Math.sin(now * 8.5 + d.id) * .011 * (1 - tired * .6) - .012 * b.moving;
    P.roll += Math.sin(now * 2.7 + d.id) * .035;
    P.hipR += s * .24; P.hipL -= s * .24;
    P.knR += Math.max(0, c) * .42; P.knL += Math.max(0, -c) * .42;
    P.shL += Math.sin(now * 5) * .03; P.shR += Math.sin(now * 5 + 1.4) * .05;
    if (tired) {
      P.shL -= .25 * tired; P.shR -= .3 * tired; P.elL -= .45 * tired; P.elR -= .55 * tired;
      P.lean += .12 * tired; P.head += .08 * tired; P.roll += Math.sin(now * 3.4) * .1 * tired;
    }
    if (b.guardT > 0) Object.assign(P, HIGH_GUARD);
    if (b.slipT > 0) {
      const k = Math.sin(Math.PI * clamp(1 - b.slipT / .45, 0, 1));
      P.roll += .42 * b.slip * k; P.y -= .1 * k; P.knL += .4 * k; P.knR += .4 * k; P.lean += .2 * k;
    }
    if (b.rocked > 0) {
      const k = clamp(b.rocked / .7, 0, 1);
      P.lean -= .35 * k; P.head -= .3 * k; P.abL += .5 * k; P.abR += .5 * k; P.shL -= .3 * k; P.shR -= .3 * k;
      P.roll += Math.sin(now * 11) * .18 * k; P.knL += .35 * k; P.knR += .35 * k; P.y -= .06 * k;
    }
    let rate = 14, boost = null;
    const a = b.atk;
    if (a) {
      const A = ATTACKS[a.name];
      const mix = (to, k) => { for (const key in to) P[key] += (to[key] - P[key]) * k; };
      if (a.t < a.wind) { mix(A.wind, smt(a.t / a.wind)); rate = 22; }
      else {
        mix(A.wind, 1);
        const t = a.t - a.wind;
        if (t < A.strike + HOLD) { mix(A.hit, smt(t / A.strike)); rate = 55; }
        else {
          const out = 1 - smt((t - A.strike - HOLD) / A.back);
          const Q = Object.assign({}, STANCE);
          for (const key in A.hit) Q[key] = A.hit[key];
          for (const key in P) if (key in Q) P[key] = STANCE[key] + (Q[key] - STANCE[key]) * out;
          rate = 24;
        }
      }
      const arm = A.arm;
      boost = { chest: 2.2, belly: 1.8, ['ua' + arm]: 6, ['la' + arm]: 7 };
    }
    d.animRate = rate;
    d.boost = boost || { uaL: 1.5, laL: 1.7, uaR: 1.5, laR: 1.7 };
    if (!b.pose) b.pose = Object.assign({}, P);
    const k = 1 - Math.exp(-rate * dt);
    for (const key of KEYS) b.pose[key] += (P[key] - b.pose[key]) * k;
    const q = b.pose;

    d.root.p.set(d.x, d.gy + q.y, d.z);
    QT.setFromAxisAngle(UPV, d.h + q.yaw);
    d.root.q.setFromAxisAngle(AX, .02).premultiply(QT);
    jq(d, 'belly', q.lean * .4, q.tw * .45, q.roll * .5);
    jq(d, 'chest', q.lean * .6, q.tw * .55, q.roll * .5);
    jq(d, 'head', q.head - q.lean * .5, -q.yaw - q.tw * .8, -q.roll * .6);
    // the upper arms turn inward about the vertical so the fists meet in front of the chin
    jq(d, 'uaL', -q.shL, 0, -q.abL);
    d.J.uaL.premultiply(RY.setFromAxisAngle(UPV, q.ryL));
    jq(d, 'uaR', -q.shR, 0, q.abR);
    d.J.uaR.premultiply(RY.setFromAxisAngle(UPV, -q.ryR));
    jq(d, 'laL', -q.elL, 0, 0);
    jq(d, 'laR', -q.elR, 0, 0);
    jq(d, 'ulL', -q.hipL, 0, -q.adL);
    jq(d, 'ulR', -q.hipR, 0, q.adR);
    jq(d, 'llL', q.knL, 0, 0);
    jq(d, 'llR', q.knR, 0, 0);
  }

  // Muscles alone lag behind a punch, so his upper body is also eased straight onto the pose.
  // A part that has just been hit (d.weak) is left to the physics.
  const FOLLOW = new Q4();
  const UPPER = { uaL: 'armL', laL: 'armL', uaR: 'armR', laR: 'armR', chest: 'core', head: 'head' };
  postRag = function (d, dt) {
    orig.postRag(d, dt);
    if (!F.active || d !== F.push || d.rag || !d.alive || d.st !== 'fightGuard' && d.st !== 'fightPunch') return;
    const atk = d.brain && d.brain.atk;
    for (const n in UPPER) {
      const P = d.P[n];
      if (P.loose) continue;
      const punching = atk && n.slice(2) === ATTACKS[atk.name].arm;
      const base = punching ? 26 : n[1] === 'a' ? 12 : 5;
      const w = (1 - Math.exp(-base * dt)) * (1 - (d.weak && d.weak[UPPER[n]] || 0));
      const b = P.b, T = P.pose, q = b.quaternion;
      b.position.x += (T.p.x - b.position.x) * w;
      b.position.y += (T.p.y - b.position.y) * w;
      b.position.z += (T.p.z - b.position.z) * w;
      FOLLOW.set(q.x, q.y, q.z, q.w).slerp(T.q, w);
      q.set(FOLLOW.x, FOLLOW.y, FOLLOW.z, FOLLOW.w);
    }
  };

  animate = function (d, dt) {
    if (F.active && d === F.push && (d.st === 'fightGuard' || d.st === 'fightPunch')) {
      fightPose(d, dt);
      d.sj = null;
      return;
    }
    if (d.boost) { d.boost = null; d.animRate = 0; }
    orig.animate(d, dt);
  };

  /* ---------- hits, both ways ---------- */
  function handsGuarding() {
    if (F.blockHeld || F.blockKey) return true;
    if (!VR.on) return false;
    let n = 0;
    for (const c of VR.C) {
      const h = c.col && c.col.position;
      if (h && Math.hypot(h.x - cam.position.x, h.y - cam.position.y + .08, h.z - cam.position.z) < .36) n++;
    }
    return n > 0;
  }
  function ducking() {
    return VR.on ? cam.position.y < F.standY - .28 : (PL.cr || 0) > .55;
  }

  function resolveHit(d, A, dist) {
    if (F.phase === 'pcount' || F.phase === 'over') return;
    let off = Math.atan2(cam.position.x - d.x, cam.position.z - d.z) - d.h;
    off = Math.atan2(Math.sin(off), Math.cos(off));
    if (dist > 1.32 || Math.abs(off) > .9) return;
    if (A.high && ducking()) return;
    const blocked = handsGuarding();
    const tiredness = .7 + .3 * clamp(d.brain.stamina / 100, 0, 1);
    let damage = A.dmg * DIFF[level].power * tiredness;
    if (blocked) {
      damage *= .15;
      F.st = Math.max(0, F.st - A.dmg);
      // a guard with no stamina behind it gets broken
      if (F.st <= 0) damage = A.dmg * .5;
      thud(.5, true);
    } else {
      thud(clamp(A.dmg / 14, .5, 1), false);
      flash(clamp(damage / 18, .3, 1));
    }
    XSH.a = Math.max(XSH.a, blocked ? .025 : .03 + damage * .004);
    kick += blocked ? .015 : .05;
    if (VR.on) for (const c of VR.C) if (c.src) vrPulse(c, blocked ? .5 : .8, blocked ? 40 : 90);
    F.hp = Math.max(0, F.hp - damage);
    F.score -= damage;
    if (F.hp <= 0) playerDown();
  }

  bluntHit = function (d, k, P, N, V, o) {
    const punch = F.active && d === F.push && o && o.kind === 'fist';
    if (!punch) return orig.bluntHit(d, k, P, N, V, o);
    const b = d.brain || (d.brain = newBrain());
    const soft = F.punches < PUNCHES_BEFORE_FULL_FORCE ? EARLY_PUNCH_FORCE : 1;
    const power = .55 + .45 * F.st / 100;
    const arm = k[1] === 'a';
    const guarded = arm || b.guardT > 0 && (k === 'head' || k === 'chest');
    const counter = !guarded && b.atk && b.atk.t < b.atk.wind + ATTACKS[b.atk.name].strike;
    // In boxing the score decides when he goes down, so the physics engine's own trips are held back.
    F.holdUp = F.boxing;
    F.wantsDown = false;
    let result;
    try { result = orig.bluntHit(d, k, P, N, V.clone().multiplyScalar(soft * power), o); }
    finally { F.holdUp = false; }
    if (!result) return result;
    F.punches++;
    if (F.boxing) {
      // boxing is not lethal: injuries show but never bleed him out or break him
      d.blood = 5; d.internal = 0; d.edhT = 0; d.livT = 0; d.legs = [1, 1]; d.arms = [1, 1]; d.limp = 1;
      if (F.phase === 'fight') {
        let damage = (k === 'head' ? 5 : k[1] === 'l' ? 1.5 : 3.8) * power * (guarded ? .2 : 1) * (counter ? 1.6 : 1);
        if (o.big) damage *= 1.3;
        const now = performance.now();
        F.combo = now - F.comboT < 1100 && !guarded ? F.combo + 1 : guarded ? 0 : 1;
        F.comboT = now;
        if (F.combo > 2) damage *= 1.15;
        F.pushHp = Math.max(0, F.pushHp - damage);
        F.score += damage;
        const knockedCold = F.wantsDown && F.pushHp < 30;
        d.conc = 100; d.headInj = Math.min(d.headInj, 20); d.hitQ = null;
        if (guarded) pop('BLOCKED');
        else if (counter) { pop('COUNTER!'); if (Math.random() < .4) { b.atk = null; b.combo.length = 0; b.cd = .5; } }
        else if (F.combo > 1) pop('×' + F.combo);
        if (F.pushHp <= 0 || knockedCold && !guarded) opponentDown();
        else if (!guarded && k === 'head' && damage > 6 && Math.random() < .14 && now - F.staggerT > 4000) {
          // a clean shot now and then rocks him
          F.staggerT = now;
          b.atk = null;
          b.combo.length = 0;
          b.cd = .8;
          b.rocked = .7;
        }
      } else d.conc = 100;
    }
    return result;
  };

  const held = d => F.active && F.boxing && d === F.push && d.alive && (F.holdUp || F.phase === 'fight');
  toRag = function (d, dx, dz, pw) {
    if (held(d) && F.holdUp) { F.wantsDown = true; return; }
    return orig.toRag(d, dx, dz, pw);
  };
  startStagger = function (d, dx, dz, imp) { if (!held(d)) return orig.startStagger(d, dx, dz, imp); };
  startFallStep = function (d, dx, dz, o) {
    if (held(d)) { if (F.holdUp) F.wantsDown = true; return; }
    return orig.startFallStep(d, dx, dz, o);
  };
  // walking into him is not a knockdown either
  procHit = function (d) {
    if (held(d)) { d.hitQ = null; return; }
    return orig.procHit(d);
  };

  /* ---------- rounds and knockdowns ---------- */
  function spawnOpponent() {
    if (F.push && DOLLS.includes(F.push)) removeDoll(F.push);
    // a venue (a big map such as the castle arena) says where the fighters stand
    const V = F.venue, o = V ? V.opp : [0, 1.1, 0];
    const d = makeDoll(o[0], o[1], o[2]);
    d.name = 'Push';
    d.st = 'fightGuard';
    d.brain = newBrain();
    d.fear = 0;
    d.conc = 100;
    F.push = d;
    sel = d;
    return d;
  }

  function corners() {
    const p = F.venue ? F.venue.you : [0, 3.1, 0];
    PL.x = p[0]; PL.z = p[1]; PL.feet = groundY(p[0], p[1], 2); PL.vy = 0; PL.yaw = p[2]; PL.pitch = -.06;
    if (VR.on) vrRecenter(p[0], p[1], p[2]);
  }

  // other modules (the referee, the scoreboard) listen here
  const LISTEN = [];
  function fightEmit(type, data) { for (const f of LISTEN) try { f(type, data); } catch (e) { bugLog('fight event', e); } }
  function setPhase(phase) {
    F.phase = phase;
    F.t = 0;
    fightEmit('phase', phase);
  }

  function startRound() {
    setPhase('intro');
    F.clock = CFG.time;
    F.st = 100;
    corners();
    spawnOpponent();
    F.pushHp = 100;
    announce(tr('Round') + ' ' + F.round, 1.3);
    bell(1);
    fightEmit('round', F.round);
  }

  function opponentDown() {
    if (F.phase !== 'fight') return;
    const d = F.push;
    F.pushKd++;
    F.score += 30;
    d.conc = 20;
    d.brain.atk = null;
    d.brain.combo.length = 0;
    toRag(d, 0, 0, 1.2);
    d.st = 'unconscious';
    setPhase('count');
    F.count = 0;
    F.staysDown = F.pushKd >= 3 || F.pushKd === 2 && Math.random() < .3;
    F.getUpAt = 3 + F.pushKd * 2 + ri(2);
    announce(tr('KNOCKDOWN!'), 1.4);
    thud(1, false);
    bell(1);
    fightEmit('kd', { who: 'push', d });
  }

  function playerDown() {
    if (F.phase === 'pcount' || F.phase === 'over') return;
    F.kd++;
    F.score -= 30;
    F.blockHeld = F.blockKey = false;
    trig = trigNew = false;
    if (!F.boxing) {
      // free fight has no referee: shake it off after a moment
      F.hp = 0;
      setPhase('pcount');
      F.count = 0; F.taps = 0; F.needTaps = 4;
      announce(tr('You are down!'), 1.4);
      return;
    }
    if (F.kd >= 3) return finish(false, 'Technical knockout');
    setPhase('pcount');
    F.count = 0;
    F.taps = 0;
    F.needTaps = 4 + F.kd * 3;
    announce(tr('You are down!'), 1.6);
    bell(1);
    fightEmit('kd', { who: 'you' });
  }

  function finish(won, how) {
    setPhase('over');
    F.result = { won, how };
    bell(3);
    // a listener (the judges of a scored match) may change the result before it is announced
    fightEmit('finish', F.result);
    announce(tr(F.result.won === null ? 'DRAW' : F.result.won ? 'YOU WIN' : 'YOU LOSE'), 2.4);
  }

  function getUpOpponent(d, hp) {
    d.conc = 85;
    d.headInj = 0;
    d.st = 'down';
    F.pushHp = hp;
    d.brain = newBrain();
    startGetup(d, 'floor');
  }

  function fightUpdate(dt) {
    const d = F.push;
    F.t += dt;
    F.st = Math.min(100, F.st + dt * (F.blockHeld || F.blockKey ? 8 : 20));
    F.fall += ((F.phase === 'pcount' || F.phase === 'over' && F.result && !F.result.won && F.hp <= 0 ? 1 : 0) - F.fall) * Math.min(1, dt * 5);
    if (VR.on) F.standY = Math.max(F.standY, cam.position.y);
    if (!d || !DOLLS.includes(d)) return;
    const onFeet = !d.rag && d.st !== 'getup';

    if (F.boxing && F.phase === 'intro') {
      if (F.t > 1.6) { setPhase('fight'); announce(tr('FIGHT!'), .8); }
    } else if (F.phase === 'fight') {
      if (F.boxing) {
        F.clock -= dt;
        if (F.clock <= 0) {
          F.clock = 0;
          if (F.round >= CFG.rounds) return finish(Math.abs(F.score) < 4 ? null : F.score > 0, 'Decision');
          setPhase('rest');
          announce(tr('End of round'), 2);
          bell(2);
          return;
        }
      }
      // tripped or shoved over without a knockdown: scramble back up
      if (d.rag && d.alive) {
        F.downFor += dt;
        if (F.boxing) {
          d.downT = Math.max(d.downT, 3);
          if (F.downFor > 1.3) { F.downFor = 0; getUpOpponent(d, F.pushHp); }
        }
      } else F.downFor = 0;
      if (!F.boxing) {
        F.pushHp = d.alive ? clamp(Math.min(d.conc, (d.blood - 2) / 3 * 100), 0, 100) : 0;
        // dead, or down for good: call it and send out a fresh opponent
        if (!d.alive || F.downFor > 12) { setPhase('count'); F.count = 0; announce(tr('Knockout'), 1.6); bell(3); }
      }
    } else if (F.phase === 'count') {
      if (!F.boxing) {
        if (F.t > 6) { spawnOpponent(); F.pushHp = 100; setPhase('fight'); announce(tr('FIGHT!'), .8); }
        return;
      }
      if (F.count < 100) {
        d.downT = 5;
        if (d.rag) { d.conc = Math.min(d.conc, 20); d.st = 'unconscious'; }
        const n = Math.floor(F.t / .85);
        if (n > F.count) {
          F.count = n;
          if (F.pushKd >= 3 && n >= 3) return finish(true, 'Technical knockout');
          if (n >= 10) return finish(true, 'Knockout');
          announce(String(n), .7);
          if (!F.staysDown && n >= F.getUpAt) { F.count = 100; getUpOpponent(d, F.pushKd === 1 ? 75 : 55); }
        }
      } else if (onFeet) { setPhase('fight'); announce(tr('FIGHT!'), .8); }
      else if (d.rag) {
        // knocked off balance while rising: try again
        F.downFor += dt;
        if (F.downFor > 1.2) { F.downFor = 0; getUpOpponent(d, F.pushHp); }
      }
    } else if (F.phase === 'pcount') {
      const n = Math.floor(F.t / .9);
      if (n > F.count) {
        F.count = n;
        if (F.boxing && n >= 10) return finish(false, 'Knockout');
        announce(String(n) + (VR.on ? '' : ' · ' + tr('Tap Strike to get up')), .85);
      }
      if (F.count >= 2 && (F.taps >= F.needTaps || VR.on && F.count >= 6 || !F.boxing && F.count >= 5)) {
        F.hp = Math.max(30, 70 - F.kd * 15);
        setPhase('fight');
        if (d.brain) d.brain.cd = 1.4;
        announce(tr('FIGHT!'), .8);
      }
    } else if (F.phase === 'rest') {
      if (F.t > CFG.rest) {
        F.round++;
        F.hp = Math.min(100, F.hp + 35);
        startRound();
      }
    }
  }

  /* ---------- player ---------- */
  // left fist, mirrored from the right one
  const FIST2 = FIST.clone(true);
  FIST2.scale.x = -1;
  FIST2.visible = false;
  cam.add(FIST2);

  meleeShoot = function (W) {
    if (!F.active || !W.hand) return orig.meleeShoot(W);
    if (F.phase === 'pcount') { F.taps++; thud(.25, true); cool = .08; return; }
    // no hitting a man who is down or still getting up
    if (F.phase === 'over' || F.phase === 'rest' || F.phase === 'count' && F.boxing || F.blockHeld || F.blockKey) return;
    const d = F.push, b = d && d.brain;
    if (b && !b.atk && F.phase === 'fight' && !d.rag) {
      const r = Math.random(), p = DIFF[level].block;
      if (r < p) b.guardT = rnd(.35, .8);
      else if (r < p * 1.35) { b.slipT = .45; b.slip = Math.random() < .5 ? 1 : -1; }
    }
    orig.meleeShoot(W);
    F.hand ^= 1;
    if (M2.pend) M2.pend.big = !F.hand;
    cool = W.cd * (F.st < 20 ? 1.7 : 1);
    F.st = Math.max(0, F.st - 8);
  };

  melee2D = function (rdt) {
    const t = M2.t;
    orig.melee2D(rdt);
    const on = F.active && !VR.on && wi === WI_HAND;
    FIST2.visible = on;
    if (!on) return;
    const guard = F.blockHeld || F.blockKey;
    const swing = M2.t >= 0 && M2.kind === 'fist' && t >= 0;
    const k = swing ? (M2.t < .09 ? smt(M2.t / .09) : M2.t < .3 ? 1 - smt((M2.t - .09) / .21) : 0) : 0;
    const bob = Math.sin(performance.now() * .006) * .006;
    [FIST, FIST2].forEach((hand, i) => {
      const side = i ? -1 : 1, punch = swing && F.hand === i ? k : 0;
      const x = guard ? .085 : .19, y = guard ? -.075 : -.185, z = guard ? -.36 : -.42;
      hand.position.set(side * (x - .15 * punch), y + .1 * punch + bob * side, z - .3 * punch);
      hand.rotation.set(guard ? .75 : .2 + .05 * punch, side * (-.12 + .28 * punch), guard ? side * .35 : side * .12);
    });
  };

  updPlayer = function (dt) {
    if (!F.active || VR.on) return orig.updPlayer(dt);
    const x = PL.x, z = PL.z;
    orig.updPlayer(dt);
    if (F.phase === 'pcount') { PL.x = x; PL.z = z; cam.position.x = x; cam.position.z = z; }
    if (F.fall > .01) {
      cam.position.y -= 1.15 * F.fall;
      cam.rotation.z = .5 * F.fall;
      cam.rotation.x += .45 * F.fall;
    } else cam.rotation.z = 0;
  };
  plBump = function (dt) { if (!F.active) orig.plBump(dt); };
  dollBlocked = function (x, z, gy) { return YARD.active && YARD.outside(x, z, .3) || orig.dollBlocked(x, z, gy); };
  plBlocked = function (x, z, feet) { return YARD.active && YARD.outside(x, z, .28) || orig.plBlocked(x, z, feet); };
  freeSpot = function (minPl) {
    if (!YARD.active) return orig.freeSpot(minPl);
    for (let i = 0; i < 40; i++) {
      const x = rnd(-4.8, 4.8), z = rnd(-2.6, 4.8);
      if (!dollBlocked(x, z, 0) && Math.hypot(x - PL.x, z - PL.z) > (minPl ? 2 : 0)) return { x, z };
    }
    return { x: 0, z: 0 };
  };
  // in boxing the grab control (button, right mouse, E, left trigger) raises your guard instead
  grabStart = function () {
    if (F.active && F.boxing) { F.blockHeld = true; return; }
    return orig.grabStart();
  };
  grabEnd = function () {
    F.blockHeld = false;
    return orig.grabEnd();
  };
  addEventListener('keydown', e => { if (e.code === 'KeyV') F.blockKey = true; });
  addEventListener('keyup', e => { if (e.code === 'KeyV') F.blockKey = false; });
  addEventListener('blur', () => { F.blockKey = F.blockHeld = false; });
  addEventListener('pointerup', e => { if (e.pointerType === 'mouse' && e.button === 2) F.blockHeld = false; });

  /* ---------- HUD and menus ---------- */
  const css = document.createElement('style');
  css.textContent = `
#bkfHud{display:none;position:fixed;top:calc(env(safe-area-inset-top,0px) + 8px);left:50%;transform:translateX(-50%);width:min(560px,calc(100% - 270px));min-width:250px;z-index:5;pointer-events:none;grid-template-columns:1fr auto 1fr;gap:10px;align-items:start;font:700 12px system-ui,sans-serif;color:#fff;text-shadow:0 1px 3px #000}
#bkfHud .side{min-width:0}#bkfHud .side.r{text-align:right}
#bkfHud .nm{display:flex;justify-content:space-between;gap:6px;text-transform:uppercase;letter-spacing:.06em}#bkfHud .r .nm{flex-direction:row-reverse}
#bkfHud .bar{height:13px;margin:4px 0 3px;background:rgba(0,0,0,.55);border:1px solid rgba(255,255,255,.35);border-radius:3px;overflow:hidden;transform:skewX(-14deg)}
#bkfHud .bar i{display:block;height:100%;background:linear-gradient(#ffb347,#e2462d);transition:width .18s}#bkfHud .r .bar i{margin-left:auto}
#bkfHud .bar.s{height:5px}#bkfHud .bar.s i{background:#6fc7ff}
#bkfHud .mid{background:rgba(12,14,18,.82);border-radius:8px;padding:5px 12px;text-align:center;min-width:64px}#bkfHud .mid b{display:block;font-size:21px;font-variant-numeric:tabular-nums}
#bkfSay,#bkfPop{position:fixed;left:50%;transform:translateX(-50%);pointer-events:none;z-index:8;font-family:system-ui,sans-serif;font-weight:900;font-style:italic;text-align:center;white-space:nowrap;opacity:0;transition:opacity .2s}
#bkfSay{top:24%;font-size:clamp(28px,6vw,58px);color:#fff;text-shadow:0 3px 0 #b3261e,0 6px 18px rgba(0,0,0,.6)}
#bkfPop{top:42%;margin-left:90px;font-size:22px;color:#ffd35a;text-shadow:0 2px 6px #000}
#bkfRed{position:fixed;inset:0;pointer-events:none;opacity:0;z-index:4;background:radial-gradient(ellipse at center,transparent 45%,rgba(175,10,10,.9) 100%)}
.bkfCard{position:fixed;inset:0;display:none;align-items:center;justify-content:center;background:rgba(0,0,0,.55);z-index:24}
.bkfCard .box{background:#16191e;border:1px solid var(--ln);border-top:4px solid var(--acc);border-radius:14px;padding:18px;width:min(360px,calc(100% - 32px));box-sizing:border-box;text-align:center;display:flex;flex-direction:column;gap:10px;max-height:calc(100% - 20px);overflow:auto}
.bkfCard h3{margin:0;font:900 italic 24px system-ui,sans-serif;text-transform:uppercase}.bkfCard p{margin:0;color:var(--mut)}
.bkfCard .seg .btn{flex:1}
#bkfOpen{position:fixed;left:50%;top:calc(env(safe-area-inset-top,0px) + 46px);transform:translateX(-50%);z-index:3;background:rgba(58,128,60,.94);border-color:transparent;font-weight:800;padding:10px 18px;white-space:nowrap}
body.edit #bkfOpen{display:none}
body.bkf:not(.bkfBox) #bSlow,body.bkf:not(.bkfBox) #bTime,body.bkf:not(.bkfBox) #bStat{display:none!important}
body.bkf #tel{display:none}
body.bkf.bkfBox #bAdd,body.bkf.bkfBox #bAi,body.bkf.bkfBox #bGhost,body.bkf.bkfBox #bSlow,body.bkf.bkfBox #bTime,body.bkf.bkfBox #bXr,body.bkf.bkfBox #bStat,body.bkf.bkfBox #wpn{display:none!important}
body.bkf #hint{display:none}
@media (max-width:700px){#bkfHud{width:calc(100% - 130px);left:8px;transform:none}}
@media (max-height:440px){#bkfHud{width:calc(100% - 270px);left:8px;transform:none}}
@media (min-height:441px) and (max-height:640px){#tools{display:grid;grid-template-columns:1fr 1fr;gap:5px}#bkfHud{width:min(560px,calc(100% - 470px))}}`;
  document.head.appendChild(css);

  function el(tag, attrs, ...children) {
    const node = document.createElement(tag);
    Object.assign(node, attrs);
    node.append(...children);
    return node;
  }
  const hud = el('div', { id: 'bkfHud' });
  function fighter(cls) {
    const name = el('span'), downs = el('span'), hp = el('i'), st = el('i');
    const node = el('div', { className: 'side ' + cls }, el('div', { className: 'nm' }, name, downs),
      el('div', { className: 'bar' }, hp), el('div', { className: 'bar s' }, st));
    return { node, name, downs, hp, st };
  }
  const me = fighter('l'), them = fighter('r');
  const roundLabel = el('span'), clockLabel = el('b');
  hud.append(me.node, el('div', { className: 'mid' }, roundLabel, clockLabel), them.node);
  const say = el('div', { id: 'bkfSay' }), popup = el('div', { id: 'bkfPop' }), red = el('div', { id: 'bkfRed' });
  document.body.append(hud, say, popup, red);

  let sayUntil = 0, popUntil = 0, redLevel = 0, vrText = '';
  function announce(text, seconds) {
    say.textContent = text;
    say.style.opacity = 1;
    sayUntil = performance.now() + seconds * 1000;
    vrText = text;
    if (VR.on) { VR.msg = text; VR.msgT = seconds; vrPanel(); }
  }
  function pop(text) {
    popup.textContent = tr(text);
    popup.style.opacity = 1;
    popUntil = performance.now() + 550;
  }
  function flash(amount) { redLevel = Math.max(redLevel, amount); }

  const text = (node, value) => { if (node.textContent !== value) node.textContent = value; };
  const width = (node, value) => { const w = Math.round(clamp(value, 0, 100)) + '%'; if (node.style.width !== w) node.style.width = w; };

  const result = el('div', { className: 'bkfCard', id: 'bkfResult' });
  const resultTitle = el('h3'), resultHow = el('p');
  const rematch = el('button', { className: 'btn on' }), leave = el('button', { className: 'btn' });
  result.append(el('div', { className: 'box' }, resultTitle, resultHow, rematch, leave));

  const menu = el('div', { className: 'bkfCard', id: 'bkfMenu' });
  const menuTitle = el('h3'), menuHelp = el('p');
  const levels = Object.keys(DIFF).map(name => el('button', {
    className: 'btn', id: 'bkfLevel' + name,
    onclick: () => {
      level = name;
      try { localStorage.setItem('blacktop-knuckles.backyard.level', name); } catch (e) { /* private mode */ }
      labels();
    }
  }));
  const goBox = el('button', { className: 'btn on', id: 'bkfGoBox', onclick: () => start(true) });
  const goFree = el('button', { className: 'btn', id: 'bkfGoFree', onclick: () => start(false) });
  const close = el('button', { className: 'btn', onclick: () => { menu.style.display = 'none'; } });
  menu.append(el('div', { className: 'box' }, menuTitle, el('div', { className: 'seg' }, ...levels), goBox, goFree, menuHelp, close));
  document.body.append(result, menu);
  rematch.onclick = () => resetFight();
  leave.onclick = () => exit();

  const tools = document.getElementById('tools');
  const openButton = el('button', {
    className: 'btn', id: 'bkfOpen',
    onclick: () => { ac(); if (document.pointerLockElement) document.exitPointerLock(); menu.style.display = 'flex'; }
  });
  const exitButton = el('button', { className: 'btn', id: 'backyardExit', onclick: () => exit() });
  exitButton.style.display = 'none';
  document.body.appendChild(openButton);
  tools.append(exitButton);

  // the settings row keeps the two direct entries
  const editButton = document.getElementById('bEdit');
  const rowLabel = el('label', { id: 'backyardModeLabel' });
  const rowBox = el('button', { className: 'btn', id: 'backyardBoxing', onclick: () => start(true) });
  const rowFree = el('button', { className: 'btn', id: 'backyardFree', onclick: () => start(false) });
  editButton.parentNode.insertBefore(el('div', { className: 'crow', id: 'backyardModeRow' }, rowLabel,
    el('div', { className: 'seg' }, rowBox, rowFree)), editButton);

  const grabButton = document.getElementById('grab');
  let grabLabel = grabButton.textContent;

  function labels() {
    text(openButton, tr('Backyard fight'));
    text(exitButton, tr(F.venue ? 'End fight' : 'Exit backyard'));
    text(rowLabel, tr('Backyard fight'));
    text(rowBox, tr('Boxing only'));
    text(rowFree, tr('Free fight (weapons)'));
    text(menuTitle, tr('Backyard fight'));
    text(goBox, tr('Boxing only'));
    text(goFree, tr('Free fight (weapons)'));
    text(menuHelp, tr('Hold Block to guard. Duck or step back to dodge.'));
    text(close, tr('Close'));
    text(rematch, tr('Rematch'));
    text(leave, tr('Leave'));
    Object.keys(DIFF).forEach((name, i) => {
      text(levels[i], tr(name));
      levels[i].classList.toggle('on', name === level);
    });
    const add = document.getElementById('bAdd');
    if (add) add.textContent = tr('+ Манекен');
    if (F.active && F.boxing) text(grabButton, tr('Block'));
  }

  function updateHud(dt) {
    const now = performance.now();
    if (now > sayUntil) say.style.opacity = 0;
    if (now > popUntil) popup.style.opacity = 0;
    redLevel = Math.max(0, redLevel - dt * 2.2);
    const low = F.active && F.hp < 30 ? (30 - F.hp) / 60 : 0;
    red.style.opacity = F.active ? Math.max(redLevel, low, F.fall * .8).toFixed(2) : 0;
    if (!F.active) return;
    text(me.name, tr('You'));
    text(them.name, 'Push');
    text(me.downs, '●'.repeat(F.kd));
    text(them.downs, '●'.repeat(F.pushKd));
    width(me.hp, F.hp);
    width(me.st, F.st);
    width(them.hp, F.pushHp);
    width(them.st, F.push && F.push.brain ? F.push.brain.stamina : 0);
    text(roundLabel, F.boxing ? tr('Round') + ' ' + F.round + '/' + CFG.rounds : '∞');
    const s = Math.ceil(F.clock);
    text(clockLabel, F.boxing ? Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0') : 'VS');
    const over = F.phase === 'over' && F.t > 2.2 && !VR.on;
    if (over) {
      if (document.pointerLockElement) document.exitPointerLock();
      text(resultTitle, tr(F.result.won === null ? 'DRAW' : F.result.won ? 'YOU WIN' : 'YOU LOSE'));
      text(resultHow, tr(F.result.how) + ' · ' + tr('Round') + ' ' + F.round);
    }
    result.style.display = over ? 'flex' : 'none';
  }

  /* ---------- entering and leaving ---------- */
  function resetFight() {
    if (F.venue) cleanBlood(); else orig.reset();
    while (DOLLS.length) removeDoll(DOLLS[0]);
    if (F.venue && F.venue.after) F.venue.after();
    Object.assign(F, {
      push: null, round: 1, hp: 100, st: 100, pushHp: 100, kd: 0, pushKd: 0, score: 0, punches: 0,
      blockHeld: false, fall: 0, result: null, combo: 0, downFor: 0, standY: VR.on ? cam.position.y : 1.6
    });
    result.style.display = 'none';
    if (F.boxing) startRound();
    else {
      corners();
      spawnOpponent();
      F.clock = 0;
      setPhase('fight');
      announce(tr('FIGHT!'), 1);
      bell(1);
    }
    setW(WI_HAND);
    if (VR.on) vrPanel();
  }

  function start(boxing, venue) {
    menu.style.display = 'none';
    ac();
    if (F.active && !!F.venue !== !!venue) exit();
    if (!F.active) {
      grabLabel = grabButton.textContent;
      F.venue = venue || null;
      if (!venue) { orig.reset(); YARD.enter(); }
    }
    F.active = true;
    F.boxing = !!boxing;
    AIOFF = false;
    document.body.classList.add('bkf');
    document.body.classList.toggle('bkfBox', F.boxing);
    hud.style.display = 'grid';
    exitButton.style.display = '';
    openButton.style.display = 'none';
    if (typeof closeCfg === 'function') closeCfg();
    if (!F.boxing) text(grabButton, grabLabel);
    resetFight();
    labels();
  }

  function exit() {
    if (!F.active) return;
    F.active = false;
    F.push = null;
    F.fall = 0;
    F.blockHeld = F.blockKey = false;
    cam.rotation.z = 0;
    FIST2.visible = false;
    document.body.classList.remove('bkf', 'bkfBox');
    hud.style.display = result.style.display = exitButton.style.display = 'none';
    openButton.style.display = '';
    say.style.opacity = popup.style.opacity = red.style.opacity = 0;
    text(grabButton, grabLabel);
    while (DOLLS.length) removeDoll(DOLLS[0]);
    const venue = F.venue;
    F.venue = null;
    if (venue) { if (venue.after) venue.after(); }
    else { YARD.exit(); orig.reset(); }
    setW(WI_HAND);
    if (VR.on) vrPanel();
  }

  /* ---------- hooks into the game ---------- */
  resetScene = function () {
    return F.active ? resetFight() : orig.reset();
  };
  ST.fightGuard = 'Guarding';
  ST.fightPunch = 'Punching';
  think = function (d, dt) {
    if (F.active && d === F.push && d.alive && !d.rag && !d.hold && !d.stag && !d.fst && d.st !== 'getup' && !isHeld(d)) {
      return fightThink(d, dt);
    }
    return orig.think(d, dt);
  };
  // he doesn't flee, crawl or surrender: he gets back up and fights
  decide = function (d) {
    if (F.active && d === F.push && d.alive && d.conc >= 22) {
      if (F.phase === 'count' && F.boxing && F.count < 100) { d.downT = 2; return; }
      return startGetup(d, 'floor');
    }
    return orig.decide(d);
  };
  frame = function (rdt, dt) {
    orig.frame(rdt, dt);
    if (F.active && dt > 0) fightUpdate(dt);
    updateHud(rdt);
  };
  setW = function (index) {
    if (F.active && F.boxing && index !== WI_HAND) {
      toast('Weapons are disabled in boxing mode');
      return;
    }
    return orig.setW(index);
  };
  whlToggle = function (controller) {
    if (F.active && F.boxing) {
      toast('Weapons are disabled in boxing mode');
      return;
    }
    return orig.whlToggle(controller);
  };
  wgrid = function (on) {
    if (F.active && F.boxing) return;
    return orig.wgrid(on);
  };
  wpnVrBtns = function (buttons, add) {
    if (F.active && F.boxing) {
      const w = (VPW - 46) / 2;
      add(WPN[WI_HAND].n, 18, 170, w, 50, () => { setW(WI_HAND); VR.page = 'main'; }, () => wi === WI_HAND);
      add('Back', 28 + w, 170, w, 50, () => { VR.page = 'main'; });
      return buttons;
    }
    return orig.wpnVrBtns(buttons, add);
  };
  setLang = function (language) {
    orig.setLang(language);
    if (!F.active) grabLabel = grabButton.textContent;
    labels();
    if (VR.on) vrPanel();
  };
  try { UIPT.yard = 'Backyard fight'; } catch (error) { console.warn('Could not add the backyard page title to the VR menu', error); }
  vrBtns = function () {
    if (VR.page === 'yard') {
      const w = (VPW - 56) / 3;
      return [
        ...Object.keys(DIFF).map((name, i) => ({
          t: (name === level ? '● ' : '') + tr(name), x: 18 + i * (w + 10), y: 172, w, h: 46,
          fn: () => { level = name; labels(); }
        })),
        { t: 'Boxing only', x: 18, y: 232, w: VPW - 36, h: 54, fn: () => { VR.page = 'main'; start(true); } },
        { t: 'Free fight (weapons)', x: 18, y: 298, w: VPW - 36, h: 54, fn: () => { VR.page = 'main'; start(false); } },
        { t: 'Back', x: 18, y: 790, w: VPW - 36, h: 50, fn: () => { VR.page = 'main'; } }
      ];
    }
    const buttons = orig.vrBtns();
    if (VR.page === 'main') {
      buttons.push({
        t: F.active ? (F.venue ? 'End fight' : 'Exit backyard') : 'Backyard fight', x: 18, y: 448, w: VPW - 36, h: 44,
        fn: () => F.active ? exit() : (VR.page = 'yard')
      });
    }
    return buttons;
  };
  vrPanel = function () {
    orig.vrPanel();
    if (!VR.on || !F.active) return;
    const g = VP.g;
    g.font = '700 17px system-ui,-apple-system,"Segoe UI",Roboto,sans-serif';
    g.fillStyle = '#ffcdb9';
    const status = F.phase === 'over' ? vrText + ' · ' + tr('Rematch') + ': ' + tr('Сброс') :
      (F.boxing ? tr('Round') + ' ' + F.round + ' · ' + Math.ceil(F.clock) + 's  ·  ' : '') +
      tr('You') + ' ' + Math.ceil(F.hp) + '%  ·  Push ' + Math.ceil(F.pushHp) + '%';
    // the fight score takes the last hint line's place instead of printing over it
    g.fillStyle = '#121418'; g.fillRect(0, VPH - 44, VPW, 44);
    g.fillStyle = '#ffcdb9';
    g.fillText(status, 24, VPH - 16);
    VP.tex.needsUpdate = true;
  };

  labels();
  window.__BKF = { F, YARD, start, exit, ATTACKS, STANCE, rd, scene, CFG, FIST2, on: f => LISTEN.push(f), announce: (t, s) => announce(t, s), bell: n => bell(n) };
})();
