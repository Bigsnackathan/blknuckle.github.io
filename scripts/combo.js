/* ===== Combos and style points =====
   Kills and brutal moves score points; each one within 4 seconds of the last raises the multiplier (up to x10).
   Moves: kill, headshot, heart shot, head pop, decapitation, dismemberment, gutting (organs out), melee kill,
   slow-motion kill, long shot, payback (killing the Push that took your gun), double/triple kill and massacre.
   Points also earn cash (a tenth of the points) for the shop. The feed shows on screen, and in VR on a small
   display on the left wrist. Embedded by scripts/embed-backyard-mode.mjs after teams.js. */
const COMBO = (() => {
  const KEY = 'blk.combo.v1', USD = '\u0024';
  const S = { score: 0, best: 0, cash: 0, bestCombo: 1 };
  try { Object.assign(S, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ best: S.best, cash: S.cash, bestCombo: S.bestCombo })); } catch (e) { } };
  S.score = 0;
  let mult = 1, lastT = -9, run = 0;
  const feed = [];
  const kills = [];

  function add(name, pts) {
    const now = performance.now() / 1000;
    if (now - lastT < 4) mult = Math.min(10, mult + 1); else mult = 1;
    lastT = now;
    const got = Math.round(pts * mult);
    S.score += got; run += got;
    S.cash += Math.max(1, Math.round(got / 10));
    S.best = Math.max(S.best, S.score); S.bestCombo = Math.max(S.bestCombo, mult);
    feed.unshift({ name, got, mult, t: now });
    if (feed.length > 5) feed.pop();
    save(); draw();
    try { window.dispatchEvent(new CustomEvent('bk:score', { detail: { name, got, mult, score: S.score } })); } catch (e) { }
    if (VR.on && VR.L) try { vrPulse(VR.L, .25 + Math.min(.6, mult * .06), 35); } catch (e) { }
  }

  /* ---------- who did it: the player's own hits mark a Push for a while ---------- */
  const mark = (d, how) => { if (d) { d.__pHit = TNOW; d.__pHow = how; } };
  const mine = d => d && TNOW - (d.__pHit || -99) < 10;
  const C_hit = hitDoll;
  hitDoll = function (d, obj, pt, nrm, dir, W, dist, budget) {
    try { if (!(window.__TEAMS && __TEAMS.shooter)) { mark(d, 'gun'); d.__pPart = obj && obj.userData.k; d.__pDist = dist; } } catch (e) { }
    return C_hit(d, obj, pt, nrm, dir, W, dist, budget);
  };
  const C_blunt = bluntHit;
  bluntHit = function (d, k, P, N, V, o) {
    if (!(o && o.npc)) mark(d, 'melee');
    return C_blunt(d, k, P, N, V, o);
  };
  const C_mac = macBlade;
  macBlade = function (d, ...a) {
    const h = d && d.__pHit, w = d && d.__pHow;
    mark(d, 'blade');
    const r = C_mac(d, ...a);
    if (!(r && r.K) && d && !d.__cut) { d.__pHit = h; d.__pHow = w; }
    return r;
  };
  const C_explode = explode;
  let boomT = -9;
  explode = function (...a) { boomT = TNOW; return C_explode(...a); };

  /* ---------- the moves ---------- */
  const C_die = die;
  die = function (d, why) {
    const was = d.alive;
    C_die(d, why);
    if (!was || d.alive) return;
    try {
      const boom = TNOW - boomT < 1.5;
      if (!mine(d) && !boom) return;
      add('Kill', 100);
      const w = String(why || '');
      if (/мозг/.test(w) || d.__pPart === 'head' && d.__pHow === 'gun') add('Headshot', 60);
      else if (/сердц/.test(w)) add('Heart shot', 50);
      if (d.__pHow === 'melee' && TNOW - d.__pHit < 1.5) add('Melee kill', 60);
      if (d.__pHow === 'blade' && TNOW - d.__pHit < 1.5) add('Blade kill', 60);
      if (boom) add('Blown up', 70);
      if (TSC < .9) add('Slow-mo kill', 40);
      if (d.__pHow === 'gun' && (d.__pDist || 0) > 25) add('Long shot', 80);
      if (d.tmStole) add('Payback', 150);
      const now = performance.now() / 1000;
      kills.push(now);
      while (kills.length && now - kills[0] > 2) kills.shift();
      if (kills.length === 2) add('Double kill', 100);
      else if (kills.length === 3) add('Triple kill', 200);
      else if (kills.length >= 4) add('Massacre', 400);
    } catch (e) { bugLog('combo', e); }
  };
  const C_burst = headBurst;
  headBurst = function (d, dir, W) {
    const r = C_burst(d, dir, W);
    if (r) add('Head pop', 120);
    return r;
  };
  const C_stat = statAdd;
  statAdd = function (n, c) {
    C_stat(n, c);
    if (n === 'hc') add('Decapitation', 200);
    else if (n === 'l') add(c > 1 ? 'Dismember x' + c : 'Dismember', 60 * (c || 1));
  };
  window.addEventListener('bk:organs', () => add('Gutted', 80));
  window.addEventListener('bk:disarmed', () => { mult = 1; lastT = -9; });

  /* ---------- screen feed ---------- */
  const box = document.createElement('div');
  box.id = 'comboFeed';
  box.style.cssText = 'position:fixed;right:calc(env(safe-area-inset-right,0px) + 178px);top:calc(env(safe-area-inset-top,0px) + 10px);z-index:8;pointer-events:none;text-align:right;font:800 14px system-ui,sans-serif;color:#fff;text-shadow:0 1px 3px #000;display:none';
  document.body.append(box);
  const st = document.createElement('style');
  st.textContent = '#comboFeed .cm{font-size:26px;color:#ffcf4a;letter-spacing:.02em}#comboFeed .sc{font-size:13px;opacity:.85}#comboFeed .ln{opacity:.95}body.edit #comboFeed{display:none!important}';
  document.head.append(st);
  function draw() {
    const now = performance.now() / 1000, live = now - lastT < 4;
    if (!feed.length || now - feed[0].t > 7) { box.style.display = 'none'; wrist(); return; }
    box.style.display = VR.on ? 'none' : '';
    box.innerHTML = (live && mult > 1 ? `<div class="cm">x${mult} COMBO</div>` : '') + `<div class="sc">${S.score.toLocaleString()} pts · ${USD}${S.cash.toLocaleString()}</div>` +
      feed.filter(f => now - f.t < 6).map(f => `<div class="ln" style="opacity:${Math.max(.2, 1 - (now - f.t) / 6).toFixed(2)}">${f.name} +${f.got}</div>`).join('');
    wrist();
  }

  /* ---------- VR: a small display on the left wrist ---------- */
  const cv = document.createElement('canvas'); cv.width = 384; cv.height = 176;
  const cx = cv.getContext('2d'), tex = new THREE.CanvasTexture(cv);
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(.1, .046), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
  plate.renderOrder = 20; plate.visible = false;
  scene.add(plate);
  const WP = new V3(), CP = new V3();
  let wristSig = '';
  function wrist() {
    const L = VR.on && VR.L && VR.L.grip;
    if (!L) { plate.visible = false; return; }
    const now = performance.now() / 1000, live = now - lastT < 4, f = feed[0];
    const show = f && now - f.t < 7;
    // the wrist menu uses the same hand: the score display steps aside while it is open
    const menu = VR.panel === true || !!(VR.panel && VR.panel.visible) || !!(window.__ORIP && __ORIP.hold && __ORIP.hold.src === VR.L);
    plate.visible = !!show && !menu;
    if (!plate.visible) return;
    // just above the left wrist, turned to face you
    L.getWorldPosition(WP); cam.getWorldPosition(CP);
    plate.position.copy(WP).addScaledVector(CP.clone().sub(WP).normalize(), .07); plate.position.y += .075;
    plate.lookAt(CP);
    const sig = S.score + ':' + mult + ':' + live + ':' + f.name;
    if (sig === wristSig) return;
    wristSig = sig;
    cx.clearRect(0, 0, 384, 176);
    cx.fillStyle = 'rgba(10,12,16,.78)'; cx.beginPath(); cx.roundRect ? cx.roundRect(4, 4, 376, 168, 18) : cx.rect(4, 4, 376, 168); cx.fill();
    cx.textAlign = 'center';
    cx.fillStyle = live && mult > 1 ? '#ffcf4a' : '#fff'; cx.font = '800 54px system-ui,sans-serif';
    cx.fillText(live && mult > 1 ? 'x' + mult + ' COMBO' : f.name, 192, 66);
    cx.fillStyle = '#fff'; cx.font = '700 30px system-ui,sans-serif';
    cx.fillText((live && mult > 1 ? f.name + ' ' : '') + '+' + f.got, 192, 112);
    cx.fillStyle = '#9fb0c0'; cx.font = '600 24px system-ui,sans-serif';
    cx.fillText(S.score.toLocaleString() + ' pts · ' + USD + S.cash.toLocaleString(), 192, 150);
    tex.needsUpdate = true;
  }
  let tick = 0;
  const C_frame = frame;
  frame = function (rdt, dt) {
    C_frame(rdt, dt);
    if ((tick -= rdt) <= 0) { tick = .25; try { draw(); } catch (e) { bugLog('comboHud', e); } }
    else if (plate.visible) try { wrist(); } catch (e) { }
  };

  return {
    S, add, get mult() { return mult; },
    spend(n) { if (S.cash < n) return false; S.cash -= n; save(); return true; },
    resetRun() { S.score = 0; run = 0; mult = 1; feed.length = 0; draw(); }
  };
})();
window.__COMBO = COMBO;
