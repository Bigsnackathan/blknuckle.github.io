/* ===== Graphics =====
   - Tone mapping is selectable (S.tm: none | aces | cine); 'none' is the default because ACES washed the map colours out.
     
   - Image-based lighting: every standard material is lit by a soft studio room (light panels overhead, a bright
     floor bounce, darker walls), so shapes read in 3D everywhere, not only where a lamp points. The direct lights
     are turned down to make room for it.
   - A little contact darkening under bodies comes from the existing shadows; the sun's shadow gets a softer edge.
   Cheap enough for the headset: one extra texture lookup per pixel, no post-processing pass.
   Settings -> Graphics (screen) keeps a switch. Embedded by scripts/embed-backyard-mode.mjs near the end. */
const GFXLOOK = (() => {
  const KEY = 'blk.gfx.v1';
  const S = { on: true, tm: 'none', exposure: 1, env: .6 };
  try { Object.assign(S, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { } };

  // the studio room: a box with light panels, rendered once into an environment map
  let ENV = null;
  // tinted by the map's own sky and ground light, so a sunset stays warm and a night stays blue
  function buildEnv(sky, ground) {
    const sc = new THREE.Scene();
    const sk = new THREE.Color(sky), gr = new THREE.Color(ground);
    const wall = sk.clone().lerp(gr, .5).multiplyScalar(.45);
    sc.add(new THREE.Mesh(new THREE.BoxGeometry(10, 6, 10), new THREE.MeshBasicMaterial({ color: wall, side: THREE.BackSide })));
    const panel = (w, h, x, y, z, rx, ry, c) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide })); m.position.set(x, y, z); m.rotation.set(rx, ry, 0); sc.add(m); };
    for (let i = -1; i <= 1; i++) panel(1.2, 7, i * 2.6, 2.95, 0, Math.PI / 2, 0, sk.clone().lerp(new THREE.Color(0xffffff), .5));
    panel(3.5, 2.2, -4.95, 1.4, -1, 0, Math.PI / 2, sk.clone().lerp(new THREE.Color(0xffe2c4), .55));
    panel(3.5, 2.2, 4.95, 1.4, 1, 0, -Math.PI / 2, sk.clone().lerp(new THREE.Color(0xbcd2ff), .4).multiplyScalar(.7));
    panel(9, 9, 0, -2.95, 0, -Math.PI / 2, 0, gr.clone().multiplyScalar(.8));
    const pm = new THREE.PMREMGenerator(rd);
    const t = pm.fromScene(sc, .04).texture;
    pm.dispose();
    sc.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
    return t;
  }
  let envKey = '';
  function env() {
    const h = scene.children.find(o => o.isHemisphereLight);
    const key = h ? h.color.getHexString() + h.groundColor.getHexString() : 'x';
    if (key !== envKey || !ENV) {
      envKey = key;
      if (ENV) ENV.dispose();
      ENV = buildEnv(h ? h.color : 0xffffff, h ? h.groundColor : 0x808080);
    }
    return ENV;
  }
  // the scene's own lights, remembered so the switch can put them back
  const base = new Map();
  function lights(k) {
    scene.traverse(o => {
      if (!(o.isHemisphereLight || o.isAmbientLight)) return;
      if (!base.has(o)) base.set(o, o.intensity);
    });
    for (const [o, i] of base) if (o.parent) o.intensity = i * k;
  }
  let lastBG = null;
  function apply() {
    try {
      if (S.on) {
        rd.toneMapping = S.tm === 'aces' ? THREE.ACESFilmicToneMapping : S.tm === 'cine' ? THREE.CineonToneMapping : THREE.NoToneMapping;
        rd.toneMappingExposure = S.exposure;
        scene.environment = env();
        // the env map gives the ambient light now: the hemisphere fill is lowered by as much
        lights(1 - S.env * .5);
      } else {
        rd.toneMapping = THREE.NoToneMapping;
        scene.environment = null;
        lights(1);
      }
      // materials compiled before need to pick up the tone mapping and the environment
      scene.traverse(o => { const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : []; for (const m of ms) if (m) { if (m.isMeshStandardMaterial && !m.envMap) m.envMapIntensity = S.env; m.needsUpdate = true; } });
    } catch (e) { bugLog('graphics', e); }
  }
  // new things (maps, Pushes, gloves) get the same treatment as they appear
  let seen = 0, t = 0;
  const GQ_frame = frame;
  frame = function (rdt, dt) {
    GQ_frame(rdt, dt);
    if ((t -= rdt) > 0) return; t = 1;
    // indoor arenas are lit by their own spotlight, which casts the shadows; the dim sun's shadow pass is skipped there
    try {
      const sun = scene.children.find(o => o.isDirectionalLight);
      const want = !(window.__ARENAS && __ARENAS.cur);
      if (sun && sun.castShadow !== want) sun.castShadow = want;
    } catch (e) { }
    if (S.on) scene.environment = env();
    let n = 0; scene.traverse(() => n++);
    if (n !== seen) {
      seen = n;
      if (S.on) {
        scene.environment = env();
        lights(1 - S.env * .5);
        scene.traverse(o => { const m = o.material; if (m && m.isMeshStandardMaterial && !m.envMap && m.envMapIntensity === 1 && !m.__gq) { m.envMapIntensity = S.env; m.__gq = 1; } });
      }
    }
  };
  apply();
  // a switch in Settings
  setTimeout(() => {
    try {
      const cfg = document.getElementById('cfg');
      if (!cfg) return;
      const row = document.createElement('div'); row.className = 'row';
      row.innerHTML = '<label style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="gfxq"> Studio lighting (rounder bodies, softer shadows)</label>';
      cfg.appendChild(row);
      const cb = row.querySelector('#gfxq'); cb.checked = S.on;
      cb.onchange = () => { S.on = cb.checked; save(); apply(); };
    } catch (e) { }
  }, 0);
  return { S, apply, set(k, v) { S[k] = v; save(); apply(); } };
})();
window.__GFXQ = GFXLOOK;
