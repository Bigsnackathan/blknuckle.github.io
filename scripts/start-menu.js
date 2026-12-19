/* ===== Start menu =====
   A title screen over a slow camera orbit of the live arena: Play, Fight Modes (Boxing, MMA, Octagon sandbox,
   Training), Waves / Raid / Shop, Loadout, Settings and Enter VR. The Menu button (or Esc) brings it back.
   On a phone the long column of tool buttons folds behind one "More" button.
   Embedded by scripts/embed-backyard-mode.mjs after vr-menu.js. */
const START = (() => {
  const css = document.createElement('style');
  css.textContent = `
@font-face{font-family:BKAnton;src:url(assets/fonts/Anton.ttf) format('truetype');font-display:swap}
#bkStart{position:fixed;inset:0;z-index:60;display:flex;flex-direction:column;justify-content:center;align-items:flex-start;
 padding:calc(env(safe-area-inset-top,0px) + 6vh) 7vw calc(env(safe-area-inset-bottom,0px) + 6vh);
 background:radial-gradient(120% 90% at 70% 40%,rgba(0,0,0,0) 0%,rgba(0,0,0,.35) 55%,rgba(0,0,0,.82) 100%),linear-gradient(90deg,rgba(8,6,6,.86) 0%,rgba(8,6,6,.45) 45%,rgba(8,6,6,0) 75%);
 color:#f4efe9;font-family:system-ui,-apple-system,Segoe UI,sans-serif;user-select:none;-webkit-user-select:none;transition:opacity .35s}
#bkStart.hide{opacity:0;pointer-events:none}
body.bkMenu>*:not(#bkStart):not(canvas):not(script):not(style){visibility:hidden!important}
#bkStart .tt{font-family:BKAnton,Impact,'Arial Narrow Bold',sans-serif;font-size:min(9vw,13vh,112px);line-height:.88;letter-spacing:.01em;text-transform:uppercase;margin:0 0 6px;text-shadow:0 4px 30px rgba(0,0,0,.6)}
#bkStart .tt b{color:#d8261f;font-weight:400}
#bkStart .sub{font-size:clamp(12px,1.4vw,15px);letter-spacing:.32em;text-transform:uppercase;color:#b9aea4;margin:0 0 4.5vh}
#bkStart .list{display:flex;flex-direction:column;gap:2px;min-width:min(340px,86vw)}
#bkStart .it{all:unset;cursor:pointer;display:flex;align-items:baseline;gap:14px;padding:9px 4px 9px 0;font-family:BKAnton,Impact,sans-serif;font-size:min(38px,max(22px,3.4vw),5.2vh);letter-spacing:.02em;text-transform:uppercase;color:#e9e2da;transition:color .12s,transform .12s;border-bottom:1px solid rgba(255,255,255,.07)}
#bkStart .it small{font-family:system-ui,sans-serif;font-size:12px;letter-spacing:.18em;color:#8f857c;text-transform:uppercase}
#bkStart .it:hover,#bkStart .it:focus-visible{color:#fff;transform:translateX(6px)}
#bkStart .it.main{color:#fff}
#bkStart .it.main::before{content:'';width:10px;height:10px;background:#d8261f;align-self:center;margin-right:-2px}
#bkStart .it.vr{color:#ff8a4c}
#bkStart .back{all:unset;cursor:pointer;font-size:13px;letter-spacing:.2em;text-transform:uppercase;color:#b9aea4;margin:0 0 10px}
#bkStart .foot{position:absolute;right:5vw;bottom:calc(env(safe-area-inset-bottom,0px) + 4vh);font-size:12px;letter-spacing:.12em;color:#8f857c;text-align:right;max-width:40vw;line-height:1.6;text-transform:uppercase}
@media (max-width:700px){#bkStart{padding-left:7vw;justify-content:flex-end}#bkStart .foot{display:none}#bkStart .sub{margin-bottom:3vh;letter-spacing:.16em}#bkStart .it small{display:none}#bkStart .tt{font-size:min(15vw,9vh)}#bkStart .it{font-size:min(34px,4.6vh)}}
#bkMore{display:none}
@media (max-width:600px),(max-height:780px){
 #bkMore{display:block}#tools.fold>.btn:not(#bVR):not(#bkMore):not(.keep){display:none}}
`;
  document.head.append(css);

  const root = document.createElement('div');
  root.id = 'bkStart';
  document.body.append(root);
  const el = (t, p, ...k) => { const e = Object.assign(document.createElement(t), p || {}); e.append(...k); return e; };
  let page = 'main';

  const vrOk = () => { const b = document.getElementById('bVR'); return b && b.style.display !== 'none'; };
  const touch = matchMedia('(pointer:coarse)').matches;
  const hint = () => touch ? 'Left stick to move · drag to look · Strike to hit' : 'WASD move · mouse look · click to strike · E grab · Q switch weapon · Esc menu';

  function item(label, sub, fn, cls) {
    const b = el('button', { className: 'it ' + (cls || ''), onclick: () => { try { sfx(); } catch (e) { } fn(); } }, label);
    if (sub) b.append(el('small', { textContent: sub }));
    return b;
  }
  function sfx() { try { if (window.SFXR) SFXR.play('whoosh', null, { g: .25 }); } catch (e) { } }
  function draw() {
    root.innerHTML = '';
    const list = el('div', { className: 'list' });
    root.append(el('div', { className: 'tt', innerHTML: 'Blacktop<br><b>Knuckles</b>' }), el('div', { className: 'sub', textContent: 'Physics brawler · VR · phone · PC' }));
    if (page === 'main') {
      list.append(
        item('Play', 'Sandbox', () => close(), 'main'),
        item('Fight modes', 'Boxing · MMA · Octagon', () => { page = 'fight'; draw(); }),
        item('Waves · Raid', 'Shop', () => { close(); try { __LOADOUT.open('Modes'); } catch (e) { } }),
        item('Loadout', 'Weapons · map · look', () => { close(); try { __LOADOUT.open(); } catch (e) { } }),
        item('Settings', '', () => { close(); const b = document.getElementById('bCfg'); if (b) b.click(); }));
      if (vrOk()) list.append(item('Enter VR', 'Quest', () => { close(); document.getElementById('bVR').click(); }, 'vr'));
    } else if (page === 'fight') {
      root.append();
      list.append(el('button', { className: 'back', textContent: '‹ Back', onclick: () => { page = 'main'; draw(); } }));
      const F = window.__FIGHT;
      const go = m => () => { close(); if (F) F.open(m); };
      list.append(
        item('Boxing', 'Ring · rounds · referee', go('boxing'), 'main'),
        item('MMA', 'Octagon · rounds · referee', go('mma')),
        item('Octagon sandbox', 'Free play in the cage', go('sandbox')),
        item('Training', 'Bags · dummy · gloves', go('training')));
    }
    root.append(list, el('div', { className: 'foot', textContent: hint() }));
  }

  /* ---------- the camera slowly circles the arena while the menu is up ---------- */
  const MC = new THREE.PerspectiveCamera(42, 1, .05, 400);
  let open_ = false, ang = .6;
  const R0 = rd.render.bind(rd);
  rd.render = function (s, c) {
    if (open_ && c === cam && !rd.xr.isPresenting) {
      ang += .0016;
      const d = DOLLS.find(d => !d.crowd && d.alive) || null, cx = d ? d.P.chest.b.position : { x: PL.x, y: 1.2, z: PL.z - 3 };
      MC.aspect = rd.domElement.width / Math.max(1, rd.domElement.height); MC.fov = MC.aspect < 1 ? 58 : 40; MC.updateProjectionMatrix();
      const r = MC.aspect < 1 ? 3.4 : 4.4;
      MC.position.set(cx.x + Math.sin(ang) * r, (MC.aspect < 1 ? 2.3 : 1.75) + Math.sin(ang * .7) * .15, cx.z + Math.cos(ang) * r);
      // the Push sits right of centre on a wide screen (the menu is on the left), centred low on a phone
      MC.lookAt(cx.x - Math.cos(ang) * (MC.aspect < 1 ? 0 : 1.1), MC.aspect < 1 ? -.2 : 1.15, cx.z + Math.sin(ang) * (MC.aspect < 1 ? 0 : 1.1));
      const k = cam.children.map(o => [o, o.visible]); k.forEach(([o]) => o.visible = false);
      try { return R0(s, MC); } finally { k.forEach(([o, v]) => o.visible = v); }
    }
    return R0(s, c);
  };
  // keys do nothing to the game behind the menu (Esc toggles it)
  addEventListener('keydown', e => {
    if (e.code === 'Escape' && !document.querySelector('.bkLoad.open, #cfg.open')) { open_ ? close() : open(); e.preventDefault(); return; }
    if (open_ && !/INPUT|SELECT|TEXTAREA/.test((e.target || {}).tagName || '')) { e.stopImmediatePropagation(); }
  }, true);

  function open(p) { page = p || 'main'; draw(); open_ = true; root.classList.remove('hide'); document.body.classList.add('bkMenu'); try { if (document.pointerLockElement) document.exitPointerLock(); } catch (e) { } }
  function close() { open_ = false; root.classList.add('hide'); document.body.classList.remove('bkMenu'); }

  // the Menu button, and the phone's More fold for the tool column
  const tools = document.getElementById('tools');
  if (tools) {
    const mb = el('button', { className: 'btn keep', id: 'bkMenuBtn', textContent: '☰ Menu', onclick: () => open() });
    tools.insertBefore(mb, tools.children[1] || null);
    const more = el('button', { className: 'btn', id: 'bkMore', textContent: 'More ▾', onclick: () => { tools.classList.toggle('fold'); more.textContent = tools.classList.contains('fold') ? 'More ▾' : 'Less ▴'; } });
    tools.insertBefore(more, tools.children[1] || null);
    tools.classList.add('fold');
  }
  // hidden in VR (the headset has its own menu)
  const st = setInterval(() => { try { if (rd.xr.isPresenting && open_) close(); } catch (e) { } }, 500);

  // show on load unless the page was opened straight into a test (?nomenu)
  if (!/[?&]nomenu/.test(location.search)) open(); else close();
  return { open, close, get isOpen() { return open_; } };
})();
window.__START = START;
