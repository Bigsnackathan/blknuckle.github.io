// 3D gun bench in the Loadout menu: the real gun model with its attachments, turning slowly on a stand.
// Drag to rotate it; tap a marker on the gun to change that part (sight, muzzle, light, laser, magazine,
// switch, colours). Rendered by a small second renderer only while the Guns tab is open.
const BENCH = (() => {
  const A = ARMORY;
  let R = null, S = null, C = null, holder = null, model = null, gun = null, host = null, raf = 0, yaw = .6, pitch = .12, drag = null, onChange = null, auto = true;
  const W = 520, H = 250;
  // where each part's marker sits, in the gun model's own coordinates
  const SPOTS = {
    glox: { sight: [0, .03, .03], muzzle: [0, .0, -.11], light: [0, -.04, -.06], laser: [0, -.058, -.045], switch: [0, .015, .09], mag: [0, -.12, .065], slide: [0, .016, -.03], frame: [0, -.06, .075], magbase: [0, -.135, .07] },
    draco: { sight: 'sight', muzzle: 'muz', light: 'light', laser: 'side', mag: 'mag', furniture: 'hand', magbase: 'magb' },
    rifle: { sight: 'sight', muzzle: 'muz', light: 'light', laser: 'side', furniture: 'hand', magbase: 'magb' },
    shotgun: { sight: 'sight', light: 'light', laser: 'side' },
    sniper: { sight: [0, .085, .02], muzzle: [0, 0, -.72], laser: 'side', furniture: [0, .02, .42], bipod: [0, -.06, -.33] }
  };
  const LABEL = { sight: 'Sight', muzzle: 'Muzzle', light: 'Light', laser: 'Laser', switch: 'Switch', mag: 'Magazine', slide: 'Slide', frame: 'Frame', magbase: 'Mag base', furniture: 'Furniture', bipod: 'Bipod' };
  function spot(g, slot, box) {
    const v = SPOTS[g][slot];
    if (Array.isArray(v)) return new V3(v[0], v[1], v[2]);
    const P = A.MOUNT[g];
    if (!P) return null;
    if (v === 'sight') return new V3(P.sight[0], P.sight[1] + .02, P.sight[2]);
    if (v === 'muz') return new V3(0, 0, P.muz);
    if (v === 'light') return new V3(P.light[0], P.light[1], P.light[2]);
    if (v === 'side') return new V3(P.side[0] + .01, P.side[1], P.side[2]);
    if (v === 'hand') return new V3(0, P.light[1] + .04, P.light[2] + .03);
    if (v === 'mag') return new V3(0, box.min.y + .07, (box.min.z + box.max.z) / 2 + .06);
    if (v === 'magb') return new V3(0, box.min.y + .01, (box.min.z + box.max.z) / 2 + .1);
    return null;
  }

  function init() {
    if (R) return;
    R = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    R.setPixelRatio(Math.min(2, devicePixelRatio || 1));
    R.setSize(W, H, false);
    R.outputEncoding = THREE.sRGBEncoding;
    R.domElement.style.cssText = 'width:100%;height:auto;display:block;border-radius:10px;background:radial-gradient(ellipse at 50% 70%,#2a3037,#121519);touch-action:none;cursor:grab';
    S = new THREE.Scene();
    C = new THREE.PerspectiveCamera(26, W / H, .01, 10);
    S.add(new THREE.HemisphereLight(0xe8eef6, 0x30281f, .9));
    const key = new THREE.DirectionalLight(0xffffff, 1.1); key.position.set(1.2, 2, 1.5); S.add(key);
    const rim = new THREE.DirectionalLight(0x9fc4ff, .6); rim.position.set(-1.5, .6, -1.2); S.add(rim);
    holder = new THREE.Group(); S.add(holder);
    const c = R.domElement;
    c.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, yaw, pitch, moved: false }; auto = false; c.setPointerCapture(e.pointerId); });
    c.addEventListener('pointermove', e => {
      if (!drag) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (Math.abs(dx) + Math.abs(dy) > 4) drag.moved = true;
      yaw = drag.yaw + dx * .012; pitch = clamp(drag.pitch + dy * .006, -.6, .8);
    });
    c.addEventListener('pointerup', () => { drag = null; });
  }

  function build() {
    if (model) holder.remove(model);
    model = null;
    const root = A.rootOf(gun);
    if (!root) return;
    // userData holds textures and other live objects: keep it out of the copy
    const kept = [];
    root.traverse(o => { kept.push([o, o.userData]); o.userData = {}; });
    try { model = root.clone(true); } finally { for (const [o, u] of kept) o.userData = u; }
    model.position.set(0, 0, 0); model.quaternion.identity(); model.scale.set(1, 1, 1);
    model.traverse(o => { if (o.isLight) o.visible = false; });
    model.visible = true;
    holder.add(model);
    // centre it and fit the camera to it
    model.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(model), c = box.getCenter(new V3()), size = box.getSize(new V3());
    model.position.sub(c);
    model.userData.box = box.translate(c.clone().negate());
    const r = Math.max(size.x, size.y, size.z);
    C.position.set(0, r * .1, r * 2.05); C.lookAt(0, 0, 0);
    holder.userData.r = r;
  }

  function markers() {
    host.querySelectorAll('.bmk').forEach(e => e.remove());
    const box = model && model.userData.box;
    if (!box) return;
    for (const slot in SPOTS[gun]) {
      if (!(slot in A.OPTIONS[gun])) continue;
      const p = spot(gun, slot, box);
      if (!p) continue;
      const b = document.createElement('button');
      b.className = 'bmk';
      b.dataset.slot = slot;
      b.title = LABEL[slot];
      b.innerHTML = '<i></i><span>' + LABEL[slot] + ': ' + A.load[gun][slot] + '</span>';
      b.onclick = e => { e.stopPropagation(); A.cycle(gun, slot, 1); build(); markers(); if (onChange) onChange(true); };
      b.userData = p;
      host.append(b);
    }
  }
  const TP = new V3();
  function place() {
    if (!model) return;
    for (const b of host.querySelectorAll('.bmk')) {
      TP.copy(b.userData).add(model.position).applyMatrix4(holder.matrixWorld).project(C);
      b.style.left = ((TP.x + 1) / 2 * 100).toFixed(1) + '%';
      b.style.top = ((1 - TP.y) / 2 * 100).toFixed(1) + '%';
      b.style.zIndex = TP.z < .5 ? 2 : 1;
    }
  }
  function loop() {
    raf = 0;
    if (!host || !host.isConnected || host.offsetParent === null) return;
    if (auto) yaw += .006;
    holder.rotation.set(pitch, yaw, 0);
    holder.updateMatrixWorld(true);
    R.render(S, C);
    place();
    raf = requestAnimationFrame(loop);
  }

  const css = document.createElement('style');
  css.textContent = `
.bench{position:relative;margin:4px 0 10px}
.bench .bmk{position:absolute;transform:translate(-50%,-50%);border:0;background:none;padding:0;cursor:pointer;color:#fff;font:600 11px system-ui,sans-serif}
.bench .bmk i{display:block;width:16px;height:16px;border-radius:50%;background:rgba(216,100,47,.9);box-shadow:0 0 0 3px rgba(216,100,47,.3),0 1px 4px rgba(0,0,0,.5)}
.bench .bmk span{position:absolute;left:12px;top:-20px;white-space:nowrap;background:rgba(10,12,15,.78);padding:2px 6px;border-radius:5px;opacity:0;pointer-events:none;transition:opacity .15s}
.bench .bmk:hover span,.bench .bmk:focus span{opacity:1}
.bench .hint{position:absolute;left:8px;bottom:6px;font:600 11px system-ui,sans-serif;color:#9aa5b1;pointer-events:none}`;
  document.head.appendChild(css);

  function mount(body, g, changed) {
    try { init(); } catch (e) { bugLog('bench', e); return; }
    gun = g; onChange = changed;
    host = document.createElement('div');
    host.className = 'bench';
    host.append(R.domElement);
    const hint = document.createElement('div'); hint.className = 'hint'; hint.textContent = 'Drag to turn · tap a dot to change that part';
    host.append(hint);
    body.append(host);
    auto = true;
    build();
    markers();
    if (!raf) raf = requestAnimationFrame(loop);
  }
  return { mount };
})();
window.__BENCH = BENCH;
