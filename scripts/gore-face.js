/* ===== Blood on your face =====
   Blood that sprays toward you from close by lands on your view: drops and spatter that run down and fade over
   a few seconds. Close-range gunshots, a slash or cut-off limb next to you and a head bursting in front of you
   all reach it. On a flat screen it is an overlay; in VR a thin layer just in front of the eyes, kept light so
   it never blinds. It can be turned off in Loadout → Modes. Embedded after gore-organs.js. */
const GFACE = (() => {
  const KEY = 'blk.visor.v1';
  let on = true;
  try { on = localStorage.getItem(KEY) !== '0'; } catch (e) { }
  const N = 512, cv = document.createElement('canvas'); cv.width = cv.height = N;
  const g = cv.getContext('2d');
  const drops = [];
  // flat screen overlay
  const ov = document.createElement('canvas');
  ov.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:6;opacity:.9;display:none';
  document.body.append(ov);
  const og = ov.getContext('2d');
  // VR layer
  const tex = new THREE.CanvasTexture(cv);
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1.15), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, opacity: .7 }));
  quad.position.set(0, 0, -.5);   // far enough for the eyes to focus comfortably quad.renderOrder = 998; quad.visible = false;
  cam.add(quad);

  function splash(k) {
    if (!on || !(k > 0)) return;
    const n = Math.min(14, Math.round(2 + k * 10));
    for (let i = 0; i < n; i++) {
      const big = Math.random() < .3;
      drops.push({ x: rnd(.08, .92), y: rnd(.05, .8), r: big ? rnd(.025, .05) : rnd(.006, .018), a: rnd(.55, .9), t: 0, life: rnd(4, 7), run: big ? rnd(.02, .07) : 0, sat: big ? ri(6) + 3 : 0, seed: Math.random() * 1e3 });
    }
    while (drops.length > 70) drops.shift();
  }
  function paint(ctx, W, H) {
    ctx.clearRect(0, 0, W, H);
    for (const d of drops) {
      const f = Math.max(0, 1 - d.t / d.life), al = d.a * Math.min(1, f * 2.2);
      if (al <= .01) continue;
      const x = d.x * W, y = d.y * H, r = d.r * Math.min(W, H), run = d.run * Math.min(1, d.t / 2) * H;
      ctx.fillStyle = `rgba(${110 - 40 * (1 - f) | 0},4,8,${al.toFixed(3)})`;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
      // wet highlight and a darker rim
      ctx.fillStyle = `rgba(210,60,60,${(al * .28).toFixed(3)})`; ctx.beginPath(); ctx.arc(x - r * .3, y - r * .3, r * .35, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = `rgba(50,0,4,${(al * .5).toFixed(3)})`; ctx.lineWidth = Math.max(1, r * .12); ctx.beginPath(); ctx.arc(x, y, r * .94, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = `rgba(${110 - 40 * (1 - f) | 0},4,8,${al.toFixed(3)})`;
      if (run > 1) { ctx.fillRect(x - r * .35, y, r * .7, run); ctx.beginPath(); ctx.arc(x, y + run, r * .45, 0, Math.PI * 2); ctx.fill(); }
      for (let s = 0; s < d.sat; s++) {
        const a = d.seed + s * 2.4, dd = r * (1.4 + (s % 3) * .6);
        ctx.beginPath(); ctx.arc(x + Math.cos(a) * dd, y + Math.sin(a) * dd, r * (.12 + .08 * (s % 2)), 0, Math.PI * 2); ctx.fill();
      }
    }
  }
  let dirty = false;
  function tick(dt) {
    if (!drops.length) { if (dirty) { ov.style.display = 'none'; quad.visible = false; dirty = false; } return; }
    for (const d of drops) d.t += dt;
    for (let i = drops.length - 1; i >= 0; i--) if (drops[i].t > drops[i].life) drops.splice(i, 1);
    dirty = true;
    if (VR.on) {
      ov.style.display = 'none';
      paint(g, N, N); tex.needsUpdate = true; quad.visible = true;
    } else {
      quad.visible = false;
      if (ov.width !== innerWidth || ov.height !== innerHeight) { ov.width = innerWidth; ov.height = innerHeight; }
      ov.style.display = '';
      paint(og, ov.width, ov.height);
    }
  }

  // how much of a spray comes at the eyes: close, and aimed this way
  const CP = new V3(), TD = new V3();
  function toward(p, dir, n) {
    cam.getWorldPosition(CP);
    TD.subVectors(CP, p);
    const dist = TD.length();
    if (dist > 1.6 || dist < .02) return 0;
    const c = dir ? TD.normalize().dot(SDIR0.copy(dir).normalize()) : .6;
    if (c < .35) return 0;
    return (n || 8) / 30 * (c - .3) * (1.7 - dist);
  }
  const SDIR0 = new V3();
  const GF_spray = spray;
  spray = function (p, dir, n, ...a) { try { splash(toward(p, dir, n)); } catch (e) { } return GF_spray(p, dir, n, ...a); };
  const GF_gush = gush;
  gush = function (p, dir, n, ...a) { try { splash(toward(p, dir, n) * 1.3); } catch (e) { } return GF_gush(p, dir, n, ...a); };
  const GF_burst = headBurst;
  headBurst = function (d, dir, W) {
    const r = GF_burst(d, dir, W);
    try { if (r) { const h = d.P.head.b.position; cam.getWorldPosition(CP); const dist = Math.hypot(h.x - CP.x, h.y - CP.y, h.z - CP.z); if (dist < 3) splash(1.2 * (3 - dist)); } } catch (e) { }
    return r;
  };
  const GF_frame = frame;
  frame = function (rdt, dt) { GF_frame(rdt, dt); try { tick(rdt || 0); } catch (e) { bugLog('gface', e); } };
  return {
    splash, get on() { return on; },
    set(v) { on = !!v; try { localStorage.setItem(KEY, on ? '1' : '0'); } catch (e) { } if (!on) drops.length = 0; }
  };
})();
window.__GFACE = GFACE;
