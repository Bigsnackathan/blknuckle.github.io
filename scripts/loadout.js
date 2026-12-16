// Loadout board, player profile and maps. Embedded by scripts/embed-backyard-mode.mjs after the other modules.
// A board stands near the spawn point; the same choices are on the Loadout button (B key) and in the VR wrist menu.
const LOADOUT = (() => {
  const KEY = 'blk.profile.v1';
  const MAPS = {
    'Test Chamber': { bg: 0x30353b, fog: null, sun: [0xffffff, .55], hemi: [0xf4f7fb, 0x5d636b, .66], floor: 0xffffff, roof: true },
    'Sunset Roof': { bg: 0xf0a070, fog: [0xf0a070, 26, 75], sun: [0xffb070, .95], hemi: [0xffd9b8, 0x6a4a40, .62], floor: 0xffd9c0, roof: false },
    'Night Lab': { bg: 0x070b14, fog: [0x070b14, 18, 55], sun: [0x8fa8ff, .28], hemi: [0x4a5c90, 0x1c2234, .8], floor: 0x8a93a8, roof: true },
    'Overcast Yard': { bg: 0x9aa3ad, fog: [0x9aa3ad, 22, 70], sun: [0xdfe6ee, .42], hemi: [0xe4eaf0, 0x7b838b, .85], floor: 0xcfd6dc, roof: false },
    'Backyard': null
  };
  const MAP_NAMES = Object.keys(MAPS);
  const GLOVES = [
    ['Red', [.55, .05, .04]], ['Blue', [.08, .2, .55]], ['Green', [.1, .42, .1]], ['Purple', [.3, .15, .6]],
    ['Pink', [.7, .25, .45]], ['White', [.75, .76, .78]], ['Orange', [.75, .32, .05]]
  ];
  const base = G73SK.length;
  for (const [n, t] of GLOVES) G73SK.push({ n, t, b: [.06, .06, .07], c: t.map(v => v * .45), fl: 0, pd: 1.1, wv: .07 });
  const GLOVE_NAMES = G73SK.map((s, i) => i < base ? ['Sand', 'Black', 'Black fingerless', 'Olive', 'Grey', 'Sand fingerless'][i] : s.n);

  const P = { name: 'Player', glove: G73SKI, map: 'Test Chamber' };
  try { Object.assign(P, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { }
  if (typeof P.name !== 'string') P.name = 'Player';
  P.name = P.name.replace(/[^\w \-]/g, '').slice(0, 14) || 'Player';
  if (!(P.glove >= 0 && P.glove < G73SK.length)) P.glove = 0;
  if (!(P.map in MAPS)) P.map = 'Test Chamber';
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(P)); } catch (e) { } };

  /* ---------- maps ---------- */
  const A = ARMORY;
  const sunL = scene.children.find(o => o.isDirectionalLight), hemiL = scene.children.find(o => o.isHemisphereLight);
  const roofMeshes = scene.children.filter(o => o.isMesh && (o.material === MAT.ceil || o.material === MAT.light));
  function applyMap(name) {
    const T = MAPS[name];
    if (!T) return;
    scene.background = new THREE.Color(T.bg);
    scene.fog = T.fog ? new THREE.Fog(T.fog[0], T.fog[1], T.fog[2]) : null;
    sunL.color.setHex(T.sun[0]); sunL.intensity = T.sun[1];
    hemiL.color.setHex(T.hemi[0]); hemiL.groundColor.setHex(T.hemi[1]); hemiL.intensity = T.hemi[2];
    floorMesh.material.color.setHex(T.floor);
    for (const m of roofMeshes) m.visible = T.roof;
  }
  // big maps (trenches, city) are built by their own module and registered here
  const leaveWorld = () => { if (typeof WORLD !== 'undefined' && WORLD.active) WORLD.exit(); };
  function chooseMap(name) {
    if (!(name in MAPS)) return;
    const yard = typeof YARD !== 'undefined' && YARD.active;
    if (name === 'Backyard') {
      leaveWorld();
      P.map = name; save(); redraw();
      if (!yard) window.__BKF.start(false);
      return;
    }
    if (yard) window.__BKF.exit();
    leaveWorld();
    P.map = name; save();
    const T = MAPS[name];
    if (T && T.world) { applyMap('Test Chamber'); WORLD.enter(T.world); }
    else applyMap(name);
    redraw();
    if (window.__TEAMS) __TEAMS.mapChanged();
  }
  function registerMap(name, def) {
    if (!(name in MAPS)) { MAPS[name] = def; MAP_NAMES.splice(MAP_NAMES.indexOf('Backyard'), 0, name); }
  }

  /* ---------- gloves and name ---------- */
  function setGlove(i) { P.glove = ((i % G73SK.length) + G73SK.length) % G73SK.length; g73Skin(P.glove); save(); redraw(); }
  function setName(n) { P.name = (n || '').replace(/[^\w \-]/g, '').slice(0, 14) || 'Player'; save(); redraw(); }

  /* ---------- the board in the world ---------- */
  const board = new THREE.Group();
  const cv = mkCanvas(768, 512), bg = cv.getContext('2d'), btex = new THREE.CanvasTexture(cv);
  btex.anisotropy = 4;
  const panelMat = new THREE.MeshBasicMaterial({ map: btex });
  const face = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.2), panelMat);
  face.position.set(0, 1.75, .045);
  board.add(face);
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x23272d, roughness: .6 });
  for (const [w, h, d, x, y, z] of [[1.9, 1.3, .06, 0, 1.75, 0], [.08, 1.15, .08, -.7, .575, -.02], [.08, 1.15, .08, .7, .575, -.02]]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), frameMat);
    m.position.set(x, y, z); m.castShadow = true; board.add(m);
  }
  board.position.set(3.2, 0, 6.2);
  board.rotation.y = .12;
  scene.add(board);
  const bw = 768, bh = 512;
  function redraw() {
    const g = bg, L = A.load, gun = A.equipped() || 'glox', cur = L[gun];
    g.fillStyle = '#12161b'; g.fillRect(0, 0, bw, bh);
    g.fillStyle = '#d8642f'; g.fillRect(0, 0, bw, 8);
    g.textBaseline = 'alphabetic';
    g.fillStyle = '#fff'; g.font = '900 italic 52px system-ui,sans-serif'; g.fillText('LOADOUT', 30, 78);
    g.font = '600 24px system-ui,sans-serif'; g.fillStyle = '#9aa5b1';
    g.fillText('Press B or use the Loadout button', 32, 112);
    const row = (label, value, y, color) => {
      g.fillStyle = '#6f7a86'; g.font = '700 22px system-ui,sans-serif'; g.fillText(label.toUpperCase(), 32, y);
      g.fillStyle = color || '#fff'; g.font = '700 30px system-ui,sans-serif'; g.fillText(value, 190, y);
    };
    row('Name', P.name, 168);
    const s = G73SK[P.glove], sw = 'rgb(' + s.t.map(v => Math.min(255, Math.round(255 * Math.pow(v, .6)))).join(',') + ')';
    row('Gloves', GLOVE_NAMES[P.glove], 214);
    g.fillStyle = sw; g.fillRect(560, 190, 40, 30);
    row('Map', P.map, 260);
    row('Gun', GUNS_LABEL(gun), 306);
    g.fillStyle = '#9aa5b1'; g.font = '600 22px system-ui,sans-serif';
    const parts = Object.keys(cur).filter(k => k !== 'variant' && cur[k] !== A.OPTIONS[gun][k][0]).map(k => k + ': ' + cur[k]);
    const text = (cur.variant ? cur.variant + '  ·  ' : '') + (parts.length ? parts.join('  ·  ') : 'factory');
    let line = '', y = 342;
    for (const word of text.split('  ·  ')) {
      if (g.measureText(line + word).width > 700) { g.fillText(line, 32, y); y += 28; line = ''; }
      line += (line ? '  ·  ' : '') + word;
    }
    g.fillText(line, 32, y);
    g.fillStyle = '#1d2229'; g.fillRect(30, 430, 708, 56);
    g.fillStyle = '#58626d'; g.font = '700 22px system-ui,sans-serif';
    const Wo = window.__WARDROBE && __WARDROBE.O;
    g.fillText('BODY', 46, 465);
    g.fillStyle = '#d8dde3'; g.fillText(Wo ? (Wo.preset === 'Custom' ? Wo.top + ' · ' + Wo.pants : Wo.preset) + ' · ' + Wo.skin : 'coming later', 130, 465);
    btex.needsUpdate = true;
  }
  const GUNS_LABEL = g => A.GUNS[g];

  /* ---------- 2D menu ---------- */
  const css = document.createElement('style');
  css.textContent = `
#loMenu{position:fixed;inset:0;display:none;align-items:center;justify-content:center;background:rgba(0,0,0,.6);z-index:30;font-family:system-ui,sans-serif;color:#fff}
#loMenu .box{background:#16191e;border:1px solid var(--ln,#333);border-top:4px solid var(--acc,#d8642f);border-radius:14px;padding:16px;width:min(560px,calc(100% - 24px));max-height:calc(100% - 24px);overflow:auto;box-sizing:border-box}
#loMenu h3{margin:0 0 8px;font:900 italic 24px system-ui,sans-serif;text-transform:uppercase}
#loMenu .tabs{display:flex;gap:6px;margin-bottom:10px;flex-wrap:wrap}#loMenu .tabs .btn{flex:1}
#loMenu .row{display:flex;align-items:center;gap:10px;margin:6px 0}#loMenu label{flex:0 0 110px;color:#9aa5b1;text-transform:capitalize}
#loMenu select,#loMenu input[type=text]{flex:1;min-width:0;background:#0f1216;color:#fff;border:1px solid #38414b;border-radius:8px;padding:9px;font-size:15px}
#loMenu .soon{display:flex;flex-wrap:wrap;gap:8px;margin-top:6px}#loMenu .soon span{padding:9px 14px;border-radius:8px;background:#1d2229;color:#6b7682}
#loMenu .sw{display:flex;gap:6px;flex-wrap:wrap}#loMenu .sw .btn{min-width:84px}
#loOpen{white-space:nowrap}
#loMenu.side{justify-content:flex-start;padding-left:12px;background:linear-gradient(90deg,rgba(0,0,0,.55),rgba(0,0,0,0) 70%)}
#loMenu.side .box{width:min(430px,calc(100% - 24px))}`;
  document.head.appendChild(css);
  const el = (tag, props, ...kids) => { const n = Object.assign(document.createElement(tag), props || {}); n.append(...kids); return n; };
  const menu = el('div', { id: 'loMenu' }), box = el('div', { className: 'box' }), body = el('div');
  let tab = 'Player', gunTab = 'glox';
  const tabs = el('div', { className: 'tabs' });
  const TABS = ['Player', 'Guns', 'Maps', 'Body'], EXTRA = {};
  function registerTab(name, fn) { if (!EXTRA[name]) { TABS.splice(TABS.length - 1, 0, name); EXTRA[name] = fn; } }
  function sel(label, options, value, on) {
    const s = el('select');
    for (const o of options) s.append(el('option', { value: o, textContent: o, selected: o === value }));
    s.onchange = () => on(s.value);
    return el('div', { className: 'row' }, el('label', { textContent: label }), s);
  }
  function build() {
    tabs.replaceChildren(...TABS.map(t => el('button', { className: 'btn' + (t === tab ? ' on' : ''), textContent: t, onclick: () => { tab = t; build(); } })));
    body.replaceChildren();
    if (tab === 'Player') {
      const input = el('input', { type: 'text', value: P.name, maxLength: 14 });
      input.onchange = () => { setName(input.value); input.value = P.name; };
      input.onkeydown = e => e.stopPropagation();
      body.append(el('div', { className: 'row' }, el('label', { textContent: 'Name' }), input));
      body.append(sel('Gloves', GLOVE_NAMES, GLOVE_NAMES[P.glove], v => setGlove(GLOVE_NAMES.indexOf(v))));
    } else if (tab === 'Guns') {
      const gs = el('div', { className: 'tabs' }, ...Object.keys(A.OPTIONS).map(g => el('button', { className: 'btn' + (g === gunTab ? ' on' : ''), textContent: A.GUNS[g], onclick: () => { gunTab = g; build(); } })));
      body.append(gs);
      if (window.__BENCH) __BENCH.mount(body, gunTab, () => { redraw(); build(); });
      for (const slot in A.OPTIONS[gunTab]) body.append(sel(slot, A.OPTIONS[gunTab][slot], A.load[gunTab][slot], v => { A.set(gunTab, slot, v); redraw(); build(); }));
    } else if (tab === 'Maps') {
      body.append(el('div', { className: 'sw' }, ...MAP_NAMES.map(m => el('button', { className: 'btn' + (m === P.map ? ' on' : ''), textContent: m, onclick: () => { chooseMap(m); close(); } }))));
    } else if (EXTRA[tab]) {
      EXTRA[tab]({ body, el, sel, rebuild: build, close });
    } else if (window.__WARDROBE) {
      const Wd = __WARDROBE, O = Wd.O, ch = () => { redraw(); build(); };
      body.append(el('div', { className: 'sw' }, ...Object.keys(Wd.PRESETS).map(n => el('button', { className: 'btn' + (n === O.preset ? ' on' : ''), textContent: n, onclick: () => { Wd.set('preset', n); ch(); } }))));
      const names = { skin: 'Skin tone', top: 'Top', color: 'Colour', pants: 'Pants', shoes: 'Shoes', gloves: 'Gloves', hat: 'Hat', face: 'Face', neck: 'Neck', back: 'Back', vest: 'Vest', belt: 'Belt' };
      for (const k in names) body.append(sel(names[k], Wd.SLOTS[k], O[k], v => { Wd.set(k, v); ch(); }));
      body.append(sel('Pushes wear', Wd.NPC, O.npc, v => { Wd.set('npc', v); ch(); }));
    } else {
      body.append(el('p', { textContent: 'Your whole character is coming later in the game.', style: 'color:#9aa5b1' }));
    }
    menu.classList.toggle('side', tab === 'Body');
    if (window.__AVATAR) __AVATAR.preview(tab === 'Body' && menu.style.display === 'flex');
  }
  function open(t) {
    if (typeof t === 'string' && TABS.includes(t)) tab = t;
    if (document.pointerLockElement) document.exitPointerLock();
    menu.style.display = 'flex';
    build();
  }
  function close() { menu.style.display = 'none'; if (window.__AVATAR) __AVATAR.preview(false); }
  box.append(el('h3', { textContent: 'Loadout' }), tabs, body, el('button', { className: 'btn on', textContent: 'Done', style: 'width:100%;margin-top:10px', onclick: close }));
  menu.append(box);
  menu.addEventListener('pointerdown', e => { if (e.target === menu) close(); });
  document.body.append(menu);
  const openBtn = el('button', { className: 'btn', id: 'loOpen', textContent: 'Loadout', onclick: open });
  (document.getElementById('tools') || document.body).append(openBtn);
  addEventListener('keydown', e => {
    if (e.code !== 'KeyB' || e.repeat || /INPUT|SELECT|TEXTAREA/.test((e.target || {}).tagName || '')) return;
    menu.style.display === 'flex' ? close() : open();
  });

  /* ---------- VR page ---------- */
  const VL = { gun: 'glox', off: 0 };
  try { UIPT.loadout = 'Loadout'; } catch (e) { }
  const AR_vrBtns = vrBtns;
  vrBtns = function () {
    if (VR.page === 'loadout') {
      // rows start below the panel's header bar; two columns, the same 46 px buttons as the core pages
      const B = [], W = VPW - 36, half = (W - 10) / 2, R = 52, top = 172;
      const btn = (t, col, row, fn, wide, on) => B.push({ t, x: 18 + (wide ? 0 : col * (half + 10)), y: top + row * R, w: wide ? W : half, h: 46, fn, on });
      btn(() => 'Gloves: ' + GLOVE_NAMES[P.glove], 0, 0, () => { setGlove(P.glove + 1); vrPanel(); });
      btn(() => 'Map: ' + P.map, 1, 0, () => { chooseMap(MAP_NAMES[(MAP_NAMES.indexOf(P.map) + 1) % MAP_NAMES.length]); vrPanel(); });
      const guns = Object.keys(A.OPTIONS);
      btn(() => 'Gun: ' + A.GUNS[VL.gun] + '   (tap for next gun)', 0, 1, () => { VL.gun = guns[(guns.indexOf(VL.gun) + 1) % guns.length]; VL.off = 0; vrPanel(); }, true);
      const slots = Object.keys(A.OPTIONS[VL.gun]), per = 8;
      slots.slice(VL.off, VL.off + per).forEach((s, i) => btn(() => s[0].toUpperCase() + s.slice(1) + ': ' + A.load[VL.gun][s], i % 2, 2 + (i >> 1), () => { A.cycle(VL.gun, s, 1); redraw(); vrPanel(); }));
      if (slots.length > per) {
        btn('◀ Previous parts', 0, 6, () => { VL.off = Math.max(0, VL.off - per); vrPanel(); });
        btn('More parts ▶', 1, 6, () => { if (VL.off + per < slots.length) VL.off += per; vrPanel(); });
      }
      btn('Teams and battles ▶', 0, 8, () => { VR.page = 'teams'; vrPanel(); });
      btn('Body and outfit ▶', 1, 8, () => { VR.page = 'body'; vrPanel(); });
      B.push({ t: 'Back', x: 18, y: 790, w: W, h: 50, fn: () => { VR.page = 'main'; vrPanel(); } });
      return B;
    }
    const buttons = AR_vrBtns();
    if (VR.page === 'main') buttons.push({ t: 'Loadout', x: 18, y: 504, w: VPW - 36, h: 44, fn: () => { VR.page = 'loadout'; } });
    return buttons;
  };

  /* ---------- jump: G key, Jump button, gamepad A is left alone ---------- */
  css.textContent += `
#jump{position:fixed;width:calc(64px*var(--bs,1));height:calc(64px*var(--bs,1));border-radius:50%;right:calc(env(safe-area-inset-right,0px) + 142px + 68px*var(--bs,1));bottom:calc(env(safe-area-inset-bottom,0px) + 46px + 72px*var(--bs,1));font-size:12px;padding:0;opacity:var(--op,.85);z-index:3}
body.vr #jump{display:none}`;
  function jump() {
    if (VR.on || (typeof paused !== 'undefined' && paused)) return;
    const g = groundY(PL.x, PL.z, PL.feet);
    if (PL.feet - g > .06 || PL.crouch) return;
    PL.vy = 4.3;
    PL.feet += .03;
  }
  const jumpBtn = el('button', { className: 'btn', id: 'jump', textContent: 'Jump' });
  jumpBtn.addEventListener('pointerdown', e => { e.preventDefault(); jump(); });
  document.body.append(jumpBtn);
  addEventListener('keydown', e => {
    if (e.code !== 'KeyG' || e.repeat || /INPUT|SELECT|TEXTAREA/.test((e.target || {}).tagName || '')) return;
    jump();
  });

  /* ---------- walk up to the board ---------- */
  let hinted = 0;
  const AR_frame2 = frame;
  frame = function (rdt, dt) {
    AR_frame2(rdt, dt);
    try {
      jumpBtn.style.display = VR.on ? 'none' : '';
      if (board.visible = !(typeof YARD !== 'undefined' && YARD.active) && !(typeof WORLD !== 'undefined' && WORLD.active)) {
        const dx = PL.x - board.position.x, dz = PL.z - board.position.z;
        if (dx * dx + dz * dz < 6 && hinted <= 0) { hinted = 20; toast('Loadout board: press B'); }
        hinted -= rdt;
      }
    } catch (e) { bugLog('loadout', e); }
  };

  g73Skin(P.glove);
  if (P.map !== 'Backyard') applyMap(P.map);
  redraw();
  return { P, MAPS, MAP_NAMES, open, close, chooseMap, setGlove, setName, redraw, board, registerTab, registerMap };
})();
window.__LOADOUT = LOADOUT;
