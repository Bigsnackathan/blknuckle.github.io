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
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1.15), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, opacity: .88 }));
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
  // one drop of blood on a lens: an uneven blob, thin and see-through at the edge, thick and dark in the middle,
  // light bent through it shows as a bright crescent on the far side, a sharp highlight near the top
  function blobPath(ctx, x, y, r, seed, sx) {
    ctx.beginPath();
    for (let i = 0; i <= 24; i++) {
      const a = i / 24 * Math.PI * 2, k = 1 + .1 * Math.sin(a * 3 + seed) + .06 * Math.sin(a * 7 + seed * 1.7);
      const px = x + Math.cos(a) * r * k * (sx || 1), py = y + Math.sin(a) * r * k;
      i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
    }
    ctx.closePath();
  }
  function drop(ctx, x, y, r, al, f, seed, sx) {
    const dk = 1 - f;
    const gr = ctx.createRadialGradient(x - r * .15, y + r * .2, r * .1, x, y, r * 1.05);
    gr.addColorStop(0, `rgba(${70 - 30 * dk | 0},0,4,${al})`);
    gr.addColorStop(.6, `rgba(${118 - 40 * dk | 0},6,12,${al * .92})`);
    gr.addColorStop(.9, `rgba(${150 - 40 * dk | 0},16,22,${al * .6})`);
    gr.addColorStop(1, `rgba(120,10,16,${al * .25})`);
    ctx.fillStyle = gr; blobPath(ctx, x, y, r, seed, sx); ctx.fill();
    if (r < 3) return;
    // refracted light: a bright crescent low inside the drop
    ctx.save(); blobPath(ctx, x, y, r * .86, seed, sx); ctx.clip();
    const cr = ctx.createRadialGradient(x, y + r * .55, r * .05, x, y + r * .55, r * .7);
    cr.addColorStop(0, `rgba(235,60,60,${al * .55})`); cr.addColorStop(1, 'rgba(235,60,60,0)');
    ctx.fillStyle = cr; ctx.fillRect(x - r * 1.5, y - r, r * 3, r * 2.2);
    ctx.restore();
    // specular highlight
    ctx.fillStyle = `rgba(255,235,235,${al * .8})`;
    ctx.beginPath(); ctx.ellipse(x - r * .35, y - r * .4, r * .17, r * .1, -.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = `rgba(255,220,220,${al * .45})`;
    ctx.beginPath(); ctx.arc(x + r * .3, y - r * .5, r * .05, 0, Math.PI * 2); ctx.fill();
    // a thin dark edge where the drop meets the lens
    ctx.strokeStyle = `rgba(40,0,3,${al * .45})`; ctx.lineWidth = Math.max(.8, r * .05);
    blobPath(ctx, x, y, r * .98, seed, sx); ctx.stroke();
  }
  function paint(ctx, W, H) {
    ctx.clearRect(0, 0, W, H);
    for (const d of drops) {
      const f = Math.max(0, 1 - d.t / d.life), al = d.a * Math.min(1, f * 2.2);
      if (al <= .01) continue;
      const x = d.x * W, y = d.y * H, r = d.r * Math.min(W, H), run = d.run * Math.min(1, d.t / 2) * H;
      // a run: a rivulet that thins as it goes, with a bead at the bottom
      if (run > 1) {
        const g2 = ctx.createLinearGradient(x - r * .3, 0, x + r * .3, 0);
        g2.addColorStop(0, `rgba(110,6,12,${al * .5})`); g2.addColorStop(.5, `rgba(80,0,6,${al * .9})`); g2.addColorStop(1, `rgba(110,6,12,${al * .5})`);
        ctx.fillStyle = g2; ctx.beginPath();
        const wob = Math.sin(d.seed) * r * .25;
        ctx.moveTo(x - r * .42, y); ctx.quadraticCurveTo(x - r * .3 + wob, y + run * .5, x - r * .18 + wob * .5, y + run);
        ctx.lineTo(x + r * .18 + wob * .5, y + run); ctx.quadraticCurveTo(x + r * .3 + wob, y + run * .5, x + r * .42, y); ctx.closePath(); ctx.fill();
        drop(ctx, x + wob * .5, y + run + r * .2, r * .42, al, f, d.seed + 3, .9);
      }
      drop(ctx, x, y, r, al, f, d.seed, 1);
      for (let s = 0; s < d.sat; s++) {
        const a = d.seed + s * 2.4, dd = r * (1.4 + (s % 3) * .6);
        drop(ctx, x + Math.cos(a) * dd, y + Math.sin(a) * dd, r * (.12 + .08 * (s % 2)), al, f, d.seed + s, 1);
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
