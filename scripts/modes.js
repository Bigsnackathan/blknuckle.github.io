/* ===== Game modes: Waves, Raid, and the Shop =====
   Waves: endless waves of Pushes coming for you on the current map, each wave bigger and better armed
   (fists, knives and bats first, then grabbers, then pistols, then rifles and shotguns). Clearing a wave heals
   you, refills your guns and pays a bonus; going down ends the run.
   Raid: guards hold the map and wander until they hear gunfire (a suppressor keeps you quiet); one of them is
   the target, with a gold headband and a rifle. Take out the target and every guard, then reach the green
   exit beacon. A quiet raid pays a stealth bonus.
   Shop: spend the cash your combos earn on armour, adrenaline (slow motion when a combo reaches x5),
   quick hands and a gold finish for the melee weapons.
   Uses the team system (teams.js) for the Pushes and combo.js for points. Embedded after combo.js. */
const MODES = (() => {
  const T = () => window.__TEAMS, CB = () => window.__COMBO;
  const SHOPK = 'blk.shop.v1';
  const OWN = {};
  try { Object.assign(OWN, JSON.parse(localStorage.getItem(SHOPK) || '{}')); } catch (e) { }
  const saveShop = () => { try { localStorage.setItem(SHOPK, JSON.stringify(OWN)); } catch (e) { } };
  const M = { mode: '', wave: 0, breakT: 0, enemies: [], shots: 0, exit: null, target: null, phase: '' };

  /* ---------- spawning ---------- */
  function spot(far) {
    const W = typeof WORLD !== 'undefined' && WORLD.active ? WORLD : null;
    for (let k = 0; k < 40; k++) {
      let x, z;
      if (W && W.zone(2)) { const Z = W.zone(2); x = Z.x + rnd(-Z.w / 2, Z.w / 2); z = Z.z + rnd(-Z.d / 2, Z.d / 2); }
      else { const a = Math.random() * Math.PI * 2, r = rnd(far * .7, far); x = PL.x + Math.sin(a) * r; z = PL.z + Math.cos(a) * r; }
      if (!W && (Math.abs(x) > 19 || z < -16 || z > 16)) continue;
      if (dollBlocked(x, z, 0) || Math.hypot(x - PL.x, z - PL.z) < 6) continue;
      return { x, z };
    }
    return { x: PL.x + rnd(-8, 8), z: PL.z - 10 };
  }
  function enemy(w, at, mode) {
    const p = at || spot(15);
    const d = makeDoll(p.x, p.z, Math.atan2(PL.x - p.x, PL.z - p.z));
    if (!d) return null;
    d.team = 2; d.tmW = w; d.__mode = M.mode;
    T().dress(d);
    T().brain(d).mag = (T().GUN[w] || {}).mag || 0;
    M.enemies.push(d);
    return d;
  }
  function clearOld() {
    // keep the scene light: the oldest dead bodies go when there are too many Pushes
    const cap = VR.on ? 14 : 22;
    for (const d of DOLLS.slice()) { if (DOLLS.length <= cap) break; if (!d.alive) removeDoll(d); }
  }
  const left = () => M.enemies.filter(d => DOLLS.includes(d) && T().enemyOk(d)).length;

  function setup(mode2) {
    const S = T().S;
    M.save = { player: S.player, t1: S.t1, m2: S.m2, w2: S.w2 };
    T().clearAll();
    S.player = 'Red'; S.t1 = 'Red'; S.m2 = mode2;
    T().PH.hp = 100;
    M.enemies.length = 0;
    CB().resetRun();
  }
  function restore() {
    if (M.save) Object.assign(T().S, M.save);
    M.save = null;
  }

  /* ---------- waves ---------- */
  const POOL = w => w <= 1 ? ['Fists', 'Knife', 'Bat'] : w === 2 ? ['Knife', 'Bat', 'Grabber', 'Fists'] : w === 3 ? ['Knife', 'Bat', 'Grabber', 'Glox'] : ['Knife', 'Bat', 'Grabber', 'Glox', 'Glox', 'Draco', 'Shotgun'];
  function startWaves() {
    stop(true);
    setup('Aggressive');
    M.mode = 'waves'; M.wave = 0; M.breakT = 2;
    say('Waves: survive as long as you can');
  }
  function nextWave() {
    M.wave++;
    const n = Math.min(VR.on ? 8 : 12, 2 + M.wave * 2), pool = POOL(M.wave);
    for (let i = 0; i < n; i++) enemy(pool[ri(pool.length)]);
    say('Wave ' + M.wave + ' · ' + n + ' Pushes');
  }

  /* ---------- raid ---------- */
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xffc52e, metalness: .8, roughness: .3, emissive: 0x3a2800 });
  function startRaid() {
    stop(true);
    setup('Wander');
    M.mode = 'raid'; M.phase = 'clear'; M.shots = 0; M.away = false;
    const n = VR.on ? 7 : 10, pool = ['Glox', 'Glox', 'Knife', 'Bat', 'Shotgun', 'Draco', 'Grabber'];
    const spots = (typeof COVERS !== 'undefined' ? COVERS : []).map(c => ({ x: c.cx + rnd(-1, 1) * (c.sx / 2 + .7), z: c.cz + rnd(-1, 1) * (c.sz / 2 + .7) })).filter(p => !dollBlocked(p.x, p.z, 0) && Math.hypot(p.x - PL.x, p.z - PL.z) > 7);
    for (let i = 0; i < n; i++) enemy(pool[ri(pool.length)], spots.length ? spots.splice(ri(spots.length), 1)[0] : null);
    const boss = enemy('Draco', spots.length ? spots.splice(ri(spots.length), 1)[0] : null);
    if (boss) { M.target = boss; if (boss.tmMarks) boss.tmMarks[0][1].material = goldMat; }
    const s = typeof WORLD !== 'undefined' && WORLD.active ? WORLD.spawn(1) : { x: PL.x, z: PL.z };
    M.exit = { x: s.x, z: s.z };
    beacon.position.set(s.x, groundY(s.x, s.z, 0) + 1.5, s.z); beacon.visible = false;
    say('Raid: take out the target (gold headband) and ' + n + ' guards. Stay quiet: guards wander until they hear gunfire.');
  }
  const beacon = new THREE.Mesh(new THREE.CylinderGeometry(.45, .45, 3, 18, 1, true), new THREE.MeshBasicMaterial({ color: 0x3cff7a, transparent: true, opacity: .28, depthWrite: false, side: THREE.DoubleSide }));
  beacon.visible = false; scene.add(beacon);
  const R_hear = hearShot;
  hearShot = function (p) { if (M.mode === 'raid' && window.__QUIET !== TNOW) M.shots++; return R_hear(p); };

  function stop(quiet) {
    if (!M.mode) return;
    const was = M.mode;
    M.mode = ''; M.phase = '';
    for (const d of M.enemies) if (DOLLS.includes(d)) removeDoll(d);
    M.enemies.length = 0;
    beacon.visible = false;
    restore();
    if (!quiet) say(was === 'waves' ? 'Waves stopped' : 'Raid stopped');
    hud();
    if (VR.on) try { vrPanel(); } catch (e) { }
  }
  function say(t) { try { toast(t); } catch (e) { } hudT = 0; }

  /* ---------- running ---------- */
  let hudT = 0;
  function tick(dt) {
    const PH = T().PH;
    if (M.mode === 'waves') {
      if (PH.hp <= 0) {
        const s = CB().S;
        say('Run over · wave ' + M.wave + ' · ' + s.score.toLocaleString() + ' points');
        stop(true);
        return;
      }
      if (M.breakT > 0) { if ((M.breakT -= dt) <= 0) nextWave(); }
      else if (left() === 0) {
        CB().add('Wave ' + M.wave + ' cleared', 250 * M.wave);
        PH.hp = 100;
        try { ammoReset73(); } catch (e) { }
        M.breakT = 5;
        clearOld();
        say('Wave ' + M.wave + ' cleared · next in 5 s');
      }
    } else if (M.mode === 'raid') {
      if (PH.hp <= 0) { say('Raid failed'); stop(true); return; }
      const g = left(), tDown = !M.target || !T().enemyOk(M.target);
      if (M.phase === 'clear' && g === 0 && tDown) {
        M.phase = 'exit'; beacon.visible = true;
        say('Area clear: get to the green exit');
      }
      if (Math.hypot(PL.x - M.exit.x, PL.z - M.exit.z) > 6) M.away = true;
      if (M.phase === 'exit') {
        beacon.material.opacity = .2 + .12 * Math.sin(TNOW * 4);
        if (Math.hypot(PL.x - M.exit.x, PL.z - M.exit.z) < 1.6 && M.away) {
          CB().add('Raid complete', 1500);
          if (M.shots === 0) CB().add('Ghost (nobody heard you)', 1000);
          else if (M.shots < 6) CB().add('Quiet raid', 400);
          stop(true);
          say('Raid complete');
        }
      }
    }
    hudT -= dt;
    if (hudT <= 0) { hudT = .3; hud(); }
  }
  const hudEl = document.createElement('div');
  hudEl.style.cssText = 'position:fixed;left:50%;top:calc(env(safe-area-inset-top,0px) + 40px);transform:translateX(-50%);z-index:8;font:800 15px system-ui,sans-serif;color:#fff;background:rgba(0,0,0,.5);padding:6px 14px;border-radius:8px;display:none;pointer-events:none;white-space:nowrap';
  document.body.append(hudEl);
  function line() {
    if (M.mode === 'waves') return 'Wave ' + M.wave + (M.breakT > 0 ? ' · next in ' + Math.ceil(M.breakT) + ' s' : ' · ' + left() + ' left') + ' · HP ' + Math.round(T().PH.hp);
    if (M.mode === 'raid') return M.phase === 'exit' ? 'Raid · get to the green exit' : 'Raid · ' + left() + ' left' + (M.target && T().enemyOk(M.target) ? ' · target alive' : ' · target down') + (M.shots ? '' : ' · unheard');
    return '';
  }
  function hud() {
    const t = line();
    hudEl.style.display = t && !VR.on ? '' : 'none';
    hudEl.textContent = t;
    const yo = document.getElementById('bkfOpen');
    if (yo) yo.style.visibility = M.mode ? 'hidden' : '';
    const mb = document.getElementById('bkModes');
    if (mb) mb.style.visibility = M.mode ? 'hidden' : '';
  }
  const MD_frame = frame;
  frame = function (rdt, dt) {
    MD_frame(rdt, dt);
    if (M.mode && dt > 0) try { tick(dt); } catch (e) { bugLog('modes', e); }
  };

  /* ---------- shop ---------- */
  const ITEMS = [
    { id: 'armor1', name: 'Armour I', desc: 'Take 25% less damage', cost: 300 },
    { id: 'armor2', name: 'Armour II', desc: 'Take 50% less damage', cost: 900, need: 'armor1' },
    { id: 'adren', name: 'Adrenaline', desc: 'Time slows for 3 s when a combo reaches x5', cost: 600 },
    { id: 'quick', name: 'Quick hands', desc: 'Melee weapons recover 25% faster', cost: 700 },
    { id: 'gold', name: 'Gold finish', desc: 'Gold machete, knife and hammers', cost: 1500 }
  ];
  function apply() {
    T().PH.armor = OWN.armor2 ? .5 : OWN.armor1 ? .75 : 1;
    for (const W of WPN) if (W.nogun && (W.blunt || W.blade || W.melee)) { if (W.cd0 === undefined) W.cd0 = W.cd; W.cd = W.cd0 * (OWN.quick ? .75 : 1); }
    if (OWN.gold) for (const g of [typeof MGRP !== 'undefined' ? MGRP : null, typeof HGRP !== 'undefined' ? HGRP : null, GM[3]]) if (g) g.traverse(o => { if (o.isMesh && !o.userData.gold0) { o.userData.gold0 = o.material; o.material = goldMat; } });
  }
  function buy(id) {
    const it = ITEMS.find(i => i.id === id);
    if (!it || OWN[id]) return false;
    if (it.need && !OWN[it.need]) { say('Buy ' + ITEMS.find(i => i.id === it.need).name + ' first'); return false; }
    if (!CB().spend(it.cost)) { say('Not enough cash'); return false; }
    OWN[id] = 1; saveShop(); apply();
    say('Bought ' + it.name);
    return true;
  }
  setTimeout(() => { try { apply(); } catch (e) { bugLog('shop', e); } }, 0);
  let adrT = 0;
  window.addEventListener('bk:score', e => {
    if (!OWN.adren || e.detail.mult !== 5 || adrT > 0 || TSC < .9) return;
    adrT = 3; const t0 = TSC; TSC = .35; say('Adrenaline');
    setTimeout(() => { if (TSC === .35) TSC = t0; adrT = 0; }, 3000 * .35 + 2000);
  });

  /* ---------- menus ---------- */
  LOADOUT.registerTab('Modes', ({ body, el, close, rebuild }) => {
    const s = CB().S, USD = '$';
    body.append(el('p', { textContent: 'Cash ' + USD + s.cash.toLocaleString() + ' · best score ' + s.best.toLocaleString() + ' · best combo x' + s.bestCombo, style: 'font-weight:800' }));
    body.append(el('div', { className: 'sw' },
      el('button', { className: 'btn' + (M.mode === 'waves' ? ' on' : ''), textContent: M.mode === 'waves' ? 'Stop waves' : 'Start waves', onclick: () => { M.mode === 'waves' ? stop() : startWaves(); close(); } }),
      el('button', { className: 'btn' + (M.mode === 'raid' ? ' on' : ''), textContent: M.mode === 'raid' ? 'Stop raid' : 'Start raid', onclick: () => { M.mode === 'raid' ? stop() : startRaid(); close(); } })));
    body.append(el('p', { textContent: 'Waves: Pushes keep coming, better armed each wave. Raid: take out the gold-banded target and the guards, then reach the green exit; a suppressor keeps them from hearing you.', style: 'color:#9aa5b1;font-size:13px' }));
    if (window.__GFACE) body.append(el('div', { className: 'sw' }, el('button', { className: 'btn' + (__GFACE.on ? ' on' : ''), textContent: 'Blood on your view: ' + (__GFACE.on ? 'on' : 'off'), onclick: () => { __GFACE.set(!__GFACE.on); rebuild(); } })));
    if (window.__ORIP) {
      const lab = el('span', { textContent: 'Grip strength: ' + __ORIP.grip + ' kg', style: 'font-weight:800;align-self:center;min-width:170px' });
      const sl = el('input', { type: 'range', min: 10, max: 150, step: 5, value: __ORIP.grip, style: 'flex:1;min-width:140px', oninput: e => { __ORIP.grip = +e.target.value; lab.textContent = 'Grip strength: ' + __ORIP.grip + ' kg'; } });
      body.append(el('div', { className: 'sw', style: 'margin-top:10px' }, lab, sl));
      body.append(el('p', { textContent: 'How hard you can pull when you reach into a wound or hold a Push. Organs are tied in by tissue that takes 3–18 kg a strand; a head takes 55 kg, an arm 45, a leg 75. Too weak: cut the strands with a knife or machete. On a screen: aim at a hole, hold E (or right mouse) to reach in; hold G while holding a Push to yank.', style: 'color:#9aa5b1;font-size:13px' }));
    }
    if (window.__GLIMBS) body.append(el('div', { className: 'sw' }, el('button', { className: 'btn', textContent: 'Spawn gore pile', onclick: () => { __GLIMBS.pile(); close(); } })));
    body.append(el('h4', { textContent: 'Shop', style: 'margin:12px 0 4px' }));
    for (const it of ITEMS) body.append(el('div', { className: 'sw' },
      el('button', { className: 'btn' + (OWN[it.id] ? ' on' : ''), textContent: (OWN[it.id] ? '✓ ' : '') + it.name + (OWN[it.id] ? '' : ' · ' + USD + it.cost), onclick: () => { buy(it.id); rebuild(); } }),
      el('span', { textContent: it.desc, style: 'color:#9aa5b1;font-size:13px;align-self:center' })));
  });
  try { UIPT.modes = 'Modes'; UIPT.shop = 'Shop'; } catch (e) { }
  // flat screen: a button under "Backyard fight"
  const btn = document.createElement('button');
  btn.className = 'btn'; btn.id = 'bkModes'; btn.textContent = 'Waves · Raid · Shop';
  btn.onclick = () => { try { ac(); } catch (e) { } LOADOUT.open('Modes'); };
  document.body.append(btn);
  const css = document.createElement('style');
  css.textContent = '#bkModes{position:fixed;left:50%;top:calc(env(safe-area-inset-top,0px) + 92px);transform:translateX(-50%);z-index:3;background:rgba(170,60,40,.94);border-color:transparent;font-weight:800;padding:8px 16px;white-space:nowrap}body.edit #bkModes{display:none}@media (max-width:600px){#clk{left:10px;transform:none}#bkfOpen,#bkModes{left:10px;transform:none;max-width:calc(100% - 180px);overflow:hidden;text-overflow:ellipsis}}';
  document.head.append(css);
  // VR: buttons for the main page (laid out by vr-menu.js) and a shop page
  const MD_vrBtns = vrBtns;
  vrBtns = function () {
    if (VR.page !== 'shop') return MD_vrBtns();
    const B = [], W = VPW - 36, s = CB().S, USD = '$';
    B.push({ t: 'Cash ' + USD + s.cash.toLocaleString() + ' · best x' + s.bestCombo, x: 18, y: 172, w: W, h: 46, fn: () => { } });
    ITEMS.forEach((it, i) => B.push({ t: (OWN[it.id] ? '✓ ' + it.name : it.name + ' · ' + USD + it.cost), x: 18, y: 230 + i * 56, w: W, h: 46, fn: () => { buy(it.id); vrPanel(); }, on: () => !!OWN[it.id] }));
    const y0 = 230 + ITEMS.length * 56 + 14, w3 = (W - 16) / 3;
    if (window.__ORIP) {
      B.push({ t: '− 5 kg', x: 18, y: y0, w: w3, h: 46, fn: () => { __ORIP.grip -= 5; vrPanel(); } });
      B.push({ t: 'Grip ' + __ORIP.grip + ' kg', x: 18 + w3 + 8, y: y0, w: w3, h: 46, fn: () => { } });
      B.push({ t: '+ 5 kg', x: 18 + 2 * (w3 + 8), y: y0, w: w3, h: 46, fn: () => { __ORIP.grip += 5; vrPanel(); } });
    }
    if (window.__GLIMBS) B.push({ t: 'Spawn gore pile', x: 18, y: y0 + 56, w: W, h: 46, fn: () => { __GLIMBS.pile(); } });
    B.push({ t: 'Back', x: 18, y: 790, w: W, h: 46, fn: () => { VR.page = 'main'; vrPanel(); } });
    return B;
  };
  const vrRow = () => [
    { t: M.mode === 'waves' ? 'Stop waves' : 'Waves', fn: () => { M.mode === 'waves' ? stop() : startWaves(); vrPanel(); }, on: () => M.mode === 'waves' },
    { t: M.mode === 'raid' ? 'Stop raid' : 'Raid', fn: () => { M.mode === 'raid' ? stop() : startRaid(); vrPanel(); }, on: () => M.mode === 'raid' },
    { t: 'Shop', fn: () => { VR.page = 'shop'; vrPanel(); } }
  ];
  return { M, startWaves, startRaid, stop, buy, OWN, ITEMS, vrRow, line };
})();
window.__MODES = MODES;
