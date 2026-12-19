/* ===== Gloves =====
   A glove is data (GloveDefinition) plus its own geometry, built from the reference photos:
   - 'mma'    open-finger MMA glove: padded finger rolls with openings, a knuckle block, a thumb pad with its loop,
              open palm, a wide wrist strap with an embossed logo
   - 'velcro' boxing glove with a hook-and-loop strap: curled padded fist, attached thumb, piped seams, a palm slit,
              ventilation holes, a wide strap with the logo
   - 'lace'   pro fight glove: same fist on a long cuff with "14 oz" embossed on it and white laces down the palm
   Every glove is built in one frame: origin at the middle of the wrist, +Y towards the fingertips, +Z the back of
   the hand (knuckles), +X the thumb side of a RIGHT hand. A left glove is the right one mirrored. So any glove
   fits any hand through the same attachment: equip(target, side).
   Offsets (per glove, per hand, VR and screen separately) can be changed in Loadout -> Gloves and are saved.
   Embedded by scripts/embed-backyard-mode.mjs after loadout.js. */
const GLOVES = (() => {
  const KEY = 'blk.gloves.v1';
  const S = { id: 'velcro', color: 'white', on: false, cal: {} };
  try { Object.assign(S, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { } };
  const COLORS = { white: 0xf3f1ec, black: 0x1c1c1f, red: 0xb3191c, blue: 0x1e45a8, gold: 0xc9a23a, pink: 0xe58fb0, green: 0x2f6b3a };

  /* ---------- leather ---------- */
  const leatherTex = (() => {
    const c = mkCanvas(512, 512), g = c.getContext('2d');
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, 512, 512);
    let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 26000; i++) { const v = 228 + r() * 27 | 0; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(r() * 512, r() * 512, 1 + r() * 2, 1 + r() * 2); }
    // creases where the leather folds over the knuckles
    g.strokeStyle = 'rgba(0,0,0,.06)'; g.lineWidth = 2;
    for (let i = 0; i < 70; i++) { g.beginPath(); const x = r() * 512, y = r() * 512; g.moveTo(x, y); g.quadraticCurveTo(x + 20 - r() * 40, y + 6, x + 30 - r() * 60, y + 2 - r() * 4); g.stroke(); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 2); t.anisotropy = 4;
    return t;
  })();
  const emboss = (text, w, h, size) => {
    const c = mkCanvas(w, h), g = c.getContext('2d');
    g.fillStyle = '#808080'; g.fillRect(0, 0, w, h);
    g.font = '900 ' + size + 'px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#5a5a5a'; g.fillText(text, w / 2 + 2, h / 2 + 2);
    g.fillStyle = '#b0b0b0'; g.fillText(text, w / 2, h / 2);
    return new THREE.CanvasTexture(c);
  };
  const mats = {};
  function M(color, kind) {
    const k = color + kind;
    if (mats[k]) return mats[k];
    const c = new THREE.Color(color);
    let m;
    if (kind === 'leather') m = new THREE.MeshStandardMaterial({ color: c, map: leatherTex, bumpMap: leatherTex, bumpScale: .004, roughness: .42, metalness: 0, emissive: c.clone().multiplyScalar(.12) });
    else if (kind === 'seam') m = new THREE.MeshStandardMaterial({ color: c.clone().multiplyScalar(.86), roughness: .5 });
    else if (kind === 'inner') m = new THREE.MeshStandardMaterial({ color: 0x1a1a1d, roughness: .9 });
    else if (kind === 'velcro') m = new THREE.MeshStandardMaterial({ color: c.clone().multiplyScalar(.92), roughness: 1 });
    else if (kind === 'lace') m = new THREE.MeshStandardMaterial({ color: 0xf6f6f2, roughness: .7 });
    else if (kind === 'skin') m = new THREE.MeshStandardMaterial({ color: 0xd9a77f, roughness: .6 });
    mats[k] = m;
    return m;
  }

  /* ---------- shapes ---------- */
  // a loft: rounded-rectangle cross-sections stacked along +Y. A profile gives, for each height, the half width,
  // the depth in front (knuckles, +Z) and behind (palm, -Z), the roundness and a forward shift. The top is closed
  // with a dome. One smooth surface from the cuff to the knuckles, so there are no gaps.
  const smooth = (keys, y) => {          // Catmull-Rom through [y, values...] rows
    let i = 0; while (i < keys.length - 2 && keys[i + 1][0] < y) i++;
    const k0 = keys[Math.max(0, i - 1)], k1 = keys[i], k2 = keys[i + 1], k3 = keys[Math.min(keys.length - 1, i + 2)];
    const t = clamp((y - k1[0]) / Math.max(1e-6, k2[0] - k1[0]), 0, 1), t2 = t * t, t3 = t2 * t;
    return k1.map((_, c) => c === 0 ? y : .5 * ((2 * k1[c]) + (-k0[c] + k2[c]) * t + (2 * k0[c] - 5 * k1[c] + 4 * k2[c] - k3[c]) * t2 + (-k0[c] + 3 * k1[c] - 3 * k2[c] + k3[c]) * t3));
  };
  // keys rows: [y, halfWidth, front, back, roundness, shiftZ]
  function sect(keys, y, a) {
    const [, w, f, b, n, sz] = smooth(keys, y);
    const ca = Math.cos(a), sa = Math.sin(a), e = 2 / Math.max(2, n);
    const x = Math.sign(ca) * Math.pow(Math.abs(ca), e) * w, zz = Math.sign(sa) * Math.pow(Math.abs(sa), e) * (sa > 0 ? f : b);
    return new V3(x, y, zz + sz);
  }
  function loft(keys, y0, y1, rows, cols, domeRows) {
    const pos = [], uv = [], idx = [];
    const total = rows + (domeRows || 0);
    const top = keys[keys.length - 1][0];
    for (let r = 0; r <= total; r++) {
      let y, k = 1;
      if (r <= rows) y = y0 + (y1 - y0) * r / rows;
      else { const t = (r - rows) / domeRows; y = y1 + (top - y1) * Math.sin(t * Math.PI / 2); k = Math.cos(t * Math.PI / 2); }
      for (let c = 0; c <= cols; c++) {
        const a = c / cols * Math.PI * 2, p = sect(keys, Math.min(y, y1), a);
        const cz = smooth(keys, Math.min(y, y1))[5];
        pos.push(p.x * k, y, (p.z - cz) * k + cz); uv.push(c / cols * 2, r / total * 2);
      }
    }
    for (let r = 0; r < total; r++) for (let c = 0; c < cols; c++) { const a = r * (cols + 1) + c, b = a + cols + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals();
    return g;
  }
  // a band round the loft at height y0..y1, pushed out by t (a strap, a cuff edge)
  function band(keys, y0, y1, t, cols) {
    const pos = [], idx = [], uv = [], R = 4;
    cols = cols || 40;
    const ys = [y0, y0, y1, y1], out = [0, t, t, 0];
    for (let r = 0; r < R; r++) for (let c = 0; c <= cols; c++) {
      const a = c / cols * Math.PI * 2, p = sect(keys, ys[r], a), cz = smooth(keys, ys[r])[5];
      const d = new V3(p.x, 0, p.z - cz).normalize();
      pos.push(p.x + d.x * out[r], ys[r], p.z + d.z * out[r]); uv.push(c / cols * 3, r / 3);
    }
    for (let r = 0; r < R - 1; r++) for (let c = 0; c < cols; c++) { const a = r * (cols + 1) + c, b = a + cols + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals();
    return g;
  }
  // a seam (piping) lying on the surface round height y, or along a set of (y, angle) points
  function seamRing(keys, y, out, r) {
    const pts = []; for (let i = 0; i < 40; i++) { const a = i / 40 * Math.PI * 2, p = sect(keys, y, a), cz = smooth(keys, y)[5]; const d = new V3(p.x, 0, p.z - cz).normalize(); pts.push(p.addScaledVector(d, out)); }
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 80, r, 5, true);
  }
  function seamLine(keys, list, out, r) {
    const pts = list.map(([y, a]) => { const p = sect(keys, y, a), cz = smooth(keys, y)[5]; const d = new V3(p.x, 0, p.z - cz).normalize(); return p.addScaledVector(d, out); });
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), list.length * 8, r, 5, false);
  }
  function blob(segW, segH, f) {
    const g = new THREE.SphereGeometry(1, segW, segH), p = g.attributes.position, v = new V3();
    for (let i = 0; i < p.count; i++) { v.set(p.getX(i), p.getY(i), p.getZ(i)); f(v); p.setXYZ(i, v.x, v.y, v.z); }
    g.computeVertexNormals();
    return g;
  }
  const tube = (pts, r, closed) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, !!closed), Math.max(12, pts.length * 6), r, 6, !!closed);
  function logo(text, size) {
    const t = emboss(text, 256, 128, size || 70);
    return new THREE.MeshStandardMaterial({ transparent: true, opacity: 0, bumpMap: t, bumpScale: .006, depthWrite: false });
  }

  /* ---------- the gloves ---------- */
  // boxing glove profile (metres): cuff from the bottom, the fist swelling out, the top curling forward over the
  // fingers; the palm side ("back" depth) drawn in where the fingers curl into the palm
  const BOX = (cuffBottom) => [
    [cuffBottom, .049, .045, .045, 2.3, 0],
    [cuffBottom + .01, .048, .044, .044, 2.3, 0],
    [0, .047, .043, .043, 2.4, 0],
    [.035, .052, .048, .046, 2.6, .002],
    [.07, .066, .064, .05, 3.2, .006],
    [.115, .073, .072, .042, 3.6, .01],
    [.16, .074, .071, .05, 3.6, .008],
    [.2, .068, .064, .06, 3.0, .002],
    [.228, .05, .046, .048, 2.4, -.004],
    [.244, .0, .0, .0, 2, -.006]
  ];
  function buildBoxing(color, lace) {
    const g = new THREE.Group(), L = M(color, 'leather'), seam = M(color, 'seam'), inner = M(color, 'inner');
    const add = (geo, m, cast) => { const o = new THREE.Mesh(geo, m); o.castShadow = cast !== false; g.add(o); return o; };
    const y0 = lace ? -.165 : -.1, K = BOX(y0);
    add(loft(K, y0, .228, 44, 48, 10), L);
    // the cuff's rolled bottom edge, the seam where the cuff meets the fist, and the side seams of the front panel
    add(band(K, y0, y0 + .008, .0035), seam, false);
    add(seamRing(K, .034, .0012, .0026), seam, false);
    add(seamLine(K, [[.04, .35], [.1, .25], [.16, .28], [.2, .5], [.225, Math.PI / 2], [.2, Math.PI - .5], [.16, Math.PI - .28], [.1, Math.PI - .25], [.04, Math.PI - .35]], .0012, .0024), seam, false);
    // the thumb, sewn flat against the side of the fist and its tip tucked in
    const th = add(blob(28, 20, v => { const t = (v.y + 1) / 2; v.set(v.x * .023 * (1 - .25 * t * t), v.y * .056, v.z * .028 * (1 - .2 * t)); }), L);
    th.position.set(.062, .1, -.018); th.rotation.set(-.12, 0, -.2);
    add(seamLine(K, [[.05, -.5], [.1, -.3], [.15, -.22]], .0011, .0022), seam, false);
    // palm side: the grip slit and ventilation holes
    const sl = add(new THREE.CylinderGeometry(.0028, .0028, .05, 8), inner, false); sl.position.set(.004, .045, -.0452); sl.scale.z = .45;
    for (let i = 0; i < 8; i++) { const p = sect(K, .118 - (i > 3 ? .013 : 0), -Math.PI / 2 + (-.36 + (i % 4) * .2 + (i > 3 ? .1 : 0))); const h = add(new THREE.CircleGeometry(.0021, 8), inner, false); h.position.copy(p).multiplyScalar(1.002); h.lookAt(p.x * 2, p.y, p.z * 2 - .1); }
    if (lace) {
      // laces down the palm side of the long cuff, "14 oz" on the back
      const pts = []; for (let i = 0; i <= 10; i++) { const y = .02 - i * .016; const p = sect(K, y, -Math.PI / 2 + (i % 2 ? .22 : -.22)); pts.push(p.multiplyScalar(1.03)); }
      add(tube(pts, .0026), M(color, 'lace'), false);
      add(seamRing(K, -.005, .0012, .0024), seam, false);
      const lg = add(new THREE.PlaneGeometry(.048, .024), logo('14 oz', 54), false); lg.position.copy(sect(K, -.07, Math.PI / 2)).add(new V3(0, 0, .0015));
    } else {
      // the wide strap wrapping the cuff, its rolled edges, the velcro tab end, the embossed logo on the back
      add(band(K, -.062, -.006, .0045), L);
      add(band(K, -.006, -.003, .0028), seam, false); add(band(K, -.065, -.062, .0028), seam, false);
      const tab = add(new THREE.BoxGeometry(.006, .052, .016), M(color, 'velcro'), false); tab.position.copy(sect(K, -.034, Math.PI + .25)).add(new V3(-.004, 0, 0)); tab.rotation.y = .25;
      const lg = add(new THREE.PlaneGeometry(.05, .028), logo('BK', 80), false); lg.position.copy(sect(K, -.034, Math.PI / 2)).add(new V3(0, 0, .0058));
    }
    return g;
  }
  // MMA glove: a short padded shell over the back of the hand and wrist, a thick knuckle block, four short padded
  // finger rolls with open ends (the fingers come out of them), a thumb pad with its loop, an open palm, the strap
  const MMA = [
    [-.05, .047, .042, .04, 2.3, 0], [0, .046, .04, .038, 2.4, 0], [.04, .05, .04, .032, 3, .004], [.08, .052, .044, .03, 3.4, .006], [.098, .05, .044, .028, 3.4, .006], [.1, .0, .0, .0, 2, .006]
  ];
  function buildMMA(color) {
    const g = new THREE.Group(), L = M(color, 'leather'), seam = M(color, 'seam'), inner = M(color, 'inner'), skin = M(color, 'skin');
    const add = (geo, m, cast) => { const o = new THREE.Mesh(geo, m); o.castShadow = cast !== false; g.add(o); return o; };
    add(loft(MMA, -.05, .098, 30, 44, 4), L);
    // knuckle block: a padded roll across the back of the knuckles, stitched where it meets the hand
    const kb = add(blob(36, 22, v => v.set(v.x * .054, v.y * .03, v.z * .022)), L); kb.position.set(0, .088, .04);
    add(seamLine(MMA, [[.065, .25], [.068, Math.PI / 2], [.065, Math.PI - .25]], .006, .0022), seam, false);
    // four finger rolls, curled forward and down, each open at the end with the finger showing
    for (let i = 0; i < 4; i++) {
      const x = -.036 + i * .024, len = i === 0 || i === 3 ? .022 : .026;
      const pts = [new V3(x, .1, .02), new V3(x, .118, .012), new V3(x, .126, -.004)];
      const f = add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 10, .0118, 12, false), L);
      const rim = add(new THREE.TorusGeometry(.0112, .0026, 6, 14), seam, false); rim.position.copy(pts[2]); rim.lookAt(pts[2].clone().add(pts[2].clone().sub(pts[1])));
      const hole = add(new THREE.CircleGeometry(.0096, 12), inner, false); hole.position.copy(pts[2]).addScaledVector(pts[2].clone().sub(pts[1]).normalize(), -.002); hole.lookAt(pts[2].clone().add(pts[2].clone().sub(pts[1])));
      // the finger: curled down into the palm
      const fp = [pts[2].clone(), new V3(x, .124, -.022), new V3(x, .108, -.034), new V3(x, .09, -.03)];
      add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(fp), 10, .0088, 8, false), skin, false);
      const tip = add(new THREE.SphereGeometry(.0088, 10, 8), skin, false); tip.position.copy(fp[3]);
    }
    // thumb pad and loop on the side
    const th = add(blob(22, 16, v => { const t = (v.y + 1) / 2; v.set(v.x * .017 * (1 - .2 * t), v.y * .036, v.z * .018); }), L); th.position.set(.056, .062, -.006); th.rotation.set(-.3, 0, -.45);
    const lp = add(new THREE.TorusGeometry(.011, .0035, 6, 14), L); lp.position.set(.07, .092, -.014); lp.rotation.set(.6, .7, 0);
    const tt = add(new THREE.SphereGeometry(.0095, 10, 8), skin, false); tt.position.set(.073, .096, -.018);
    // the palm is open: dark lining between the finger rolls and the strap
    const pm = add(new THREE.PlaneGeometry(.068, .05), inner, false); pm.position.copy(sect(MMA, .07, -Math.PI / 2)).add(new V3(0, 0, -.0012)); pm.rotation.y = Math.PI;
    // strap with rolled edges and the logo
    add(band(MMA, -.044, .006, .0045), L);
    add(band(MMA, .006, .009, .0026), seam, false); add(band(MMA, -.047, -.044, .0026), seam, false);
    add(band(MMA, -.05, -.044, .0025), seam, false);
    const lg = add(new THREE.PlaneGeometry(.046, .026), logo('BK', 80), false); lg.position.copy(sect(MMA, -.019, Math.PI / 2)).add(new V3(0, 0, .0058));
    return g;
  }

  const DEFS = {
    mma: { id: 'mma', name: 'MMA', desc: '4 oz open-finger', build: buildMMA, scale: 1, cuff: 'short + strap',
      off: { vrR: [0, .03, .05, -2.09, 0, 0], vrL: [0, .03, .05, -2.09, 0, 0], scrR: [.03, -.1, .03, -.35, Math.PI, 0, .78], scrL: [.03, -.1, .03, -.35, Math.PI, 0, .78], doll: [0, -.03, 0, 0, 0, 0] } },
    velcro: { id: 'velcro', name: 'Boxing', desc: '14 oz hook-and-loop', build: c => buildBoxing(c, false), scale: 1, cuff: 'strap',
      off: { vrR: [0, .035, .065, -2.09, 0, 0], vrL: [0, .035, .065, -2.09, 0, 0], scrR: [.03, -.1, .03, -.35, Math.PI, 0, .78], scrL: [.03, -.1, .03, -.35, Math.PI, 0, .78], doll: [0, -.03, 0, 0, 0, 0] } },
    lace: { id: 'lace', name: 'Pro lace-up', desc: '14 oz, long cuff', build: c => buildBoxing(c, true), scale: 1, cuff: 'long laced',
      off: { vrR: [0, .035, .065, -2.09, 0, 0], vrL: [0, .035, .065, -2.09, 0, 0], scrR: [.03, -.1, .03, -.35, Math.PI, 0, .78], scrL: [.03, -.1, .03, -.35, Math.PI, 0, .78], doll: [0, -.03, 0, 0, 0, 0] } }
  };
  const cache = {};
  function make(id, color, side) {
    const def = DEFS[id] || DEFS.velcro, col = COLORS[color] || COLORS.white;
    const key = id + col;
    if (!cache[key]) cache[key] = def.build(col);
    const g = cache[key].clone(true);
    if (side === 'L') g.scale.set(-def.scale, def.scale, def.scale); else g.scale.setScalar(def.scale);
    g.userData.glove = { id, color, side };
    const w = new THREE.Group(); w.add(g); w.userData.gloveRoot = true;
    return w;
  }
  // offsets: the definition's default plus the player's calibration
  const offOf = (id, slot) => { const d = ((DEFS[id] || DEFS.velcro).off[slot] || [0, 0, 0, 0, 0, 0]).slice(0, 6), c = (S.cal[id] || {})[slot] || [0, 0, 0, 0, 0, 0]; return d.map((v, i) => v + (c[i] || 0)); };
  function applyOff(w, id, slot) { const o = offOf(id, slot), d = (DEFS[id] || DEFS.velcro).off[slot] || []; w.position.set(o[0], o[1], o[2]); w.rotation.set(o[3], o[4], o[5]); w.scale.setScalar(d[6] || 1); }

  /* ---------- wearing them ---------- */
  const worn = [];   // { host, w, hide: [[obj, visible]] }
  function wear(host, id, color, side, slot, hideKids) {
    const w = make(id, color, side);
    applyOff(w, id, slot);
    const hide = [];
    if (hideKids) for (const o of host.children) if (!o.userData.gloveRoot) { hide.push([o, o.visible]); o.visible = false; }
    host.add(w);
    worn.push({ host, w, hide, slot, id });
    return w;
  }
  function strip() {
    for (const x of worn.splice(0)) { if (x.w.parent) x.w.parent.remove(x.w); for (const [o, v] of x.hide) o.visible = v; }
    for (const d of DOLLS) if (d.__gloves) d.__gloves = null;
  }
  // the player's hands: VR controllers' hand models, the screen's fists
  function wearPlayer(id, color) {
    id = id || (window.__FIGHT && __FIGHT.active ? __FIGHT.playerGlove : S.id); color = color || S.color;
    if (VR.on) {
      for (const c of VR.C || []) {
        if (!c.model) continue;
        const side = c === VR.L ? 'L' : 'R';
        // the left hand model is already a mirror image of the right one; a mirrored glove on it would be mirrored twice
        const mirrored = c.model.scale.x < 0;
        wear(c.model, id, color, mirrored ? 'R' : side, 'vr' + side, true);
      }
    } else {
      try { wear(FIST, id, color, 'R', 'scrR', true); } catch (e) { }
      try { const F2 = window.__BKF && __BKF.FIST2; if (F2) wear(F2, id, color, 'R', 'scrL', true); } catch (e) { }   // FIST2 is already the mirror image of FIST
    }
  }
  // a Push's hands: on the end of each forearm
  function wearDoll(d, id, color) {
    if (!d || d.__gloves) return;
    d.__gloves = [];
    for (const [k, side] of [['laL', 'L'], ['laR', 'R']]) {
      const P = d.P[k], def = PDM[k];
      if (!P || !P.g || !def) continue;
      const elbow = new V3(def.j[0] - def.c[0], def.j[1] - def.c[1], def.j[2] - def.c[2]);
      const dir = elbow.clone().multiplyScalar(-1).normalize();
      const host = new THREE.Group();
      host.position.copy(dir.clone().multiplyScalar(elbow.length() + .02));
      host.quaternion.setFromUnitVectors(new V3(0, 1, 0), dir);
      P.g.add(host);
      const w = wear(host, id || S.id, color || 'red', side, 'doll', false);
      d.__gloves.push(host);
      worn.push({ host: P.g, w: host, hide: [] });
    }
  }
  let playerOn = false, sig = '';
  function refresh() { strip(); playerOn = false; sig = ''; }
  // the fight mode turns gloves on; outside one they are an option (Loadout -> Gloves -> Wear outside fights)
  const G_frame = frame;
  frame = function (rdt, dt) {
    G_frame(rdt, dt);
    const want = !!(S.on || window.__FIGHT && __FIGHT.gloves);
    const s = want + S.id + S.color + (window.__FIGHT && __FIGHT.active ? __FIGHT.playerGlove + __FIGHT.mode : '') + VR.on + (VR.C ? VR.C.map(c => !!c.model).join() : '');
    if (s !== sig) { strip(); sig = s; if (want) wearPlayer(); playerOn = want; }
    if (want && window.__FIGHT && __FIGHT.active) for (const d of DOLLS) if (!d.crowd && !d.__gloves && !d.__ref) wearDoll(d, __FIGHT.oppGlove || S.id, __FIGHT.oppColor || 'red');
  };

  /* ---------- previews (for the menu): rendered once into a picture ---------- */
  const thumbs = {};
  function thumb(id, color) {
    const key = id + color;
    if (thumbs[key]) return thumbs[key];
    try {
      const sc = new THREE.Scene(), cm = new THREE.PerspectiveCamera(30, 1, .01, 5);
      sc.add(new THREE.HemisphereLight(0xffffff, 0x666666, 1.1)); const dl = new THREE.DirectionalLight(0xffffff, .9); dl.position.set(.5, 1, 1); sc.add(dl);
      const g = make(id, color, 'R'); g.rotation.set(0, -.5, 0); sc.add(g);
      cm.position.set(.2, .16, .62); cm.lookAt(0, .07, 0);
      const T = new THREE.WebGLRenderTarget(160, 160);
      const keep = rd.getRenderTarget(), xr = rd.xr.enabled; rd.xr.enabled = false;
      rd.setRenderTarget(T); rd.setClearColor(0xe9e7e3, 1); rd.clear(); rd.render(sc, cm);
      const px = new Uint8Array(160 * 160 * 4); rd.readRenderTargetPixels(T, 0, 0, 160, 160, px);
      rd.setRenderTarget(keep); rd.xr.enabled = xr; T.dispose();
      const c = mkCanvas(160, 160), cg = c.getContext('2d'), im = cg.createImageData(160, 160);
      for (let y = 0; y < 160; y++) im.data.set(px.subarray((159 - y) * 640, (160 - y) * 640), y * 640);
      cg.putImageData(im, 0, 0);
      thumbs[key] = c.toDataURL();
    } catch (e) { bugLog('glove thumb', e); thumbs[key] = ''; }
    return thumbs[key];
  }

  /* ---------- menus ---------- */
  function set(k, v) { S[k] = v; save(); sig = ''; try { if (VR.on) vrPanel(); } catch (e) { } }
  function tab({ body, el }) {
    body.append(el('h4', { textContent: 'Gloves', style: 'margin:4px 0 8px' }));
    const row = el('div', { style: 'display:flex;gap:10px;flex-wrap:wrap' });
    for (const id in DEFS) {
      const d = DEFS[id], on = S.id === id;
      const card = el('button', { className: 'btn' + (on ? ' on' : ''), style: 'display:flex;flex-direction:column;align-items:center;gap:4px;padding:8px;width:138px', onclick: () => { set('id', id); LOADOUT.open('Gloves'); } });
      const src = thumb(id, S.color);
      if (src) card.append(el('img', { src, style: 'width:110px;height:110px;border-radius:8px' }));
      card.append(el('b', { textContent: d.name }), el('small', { textContent: d.desc, style: 'opacity:.75' }));
      row.append(card);
    }
    body.append(row);
    body.append(el('h4', { textContent: 'Colour', style: 'margin:12px 0 6px' }));
    const cr = el('div', { style: 'display:flex;gap:8px;flex-wrap:wrap' });
    for (const k in COLORS) cr.append(el('button', { className: 'btn' + (S.color === k ? ' on' : ''), title: k, style: `width:40px;height:40px;padding:0;border-radius:50%;background:#${COLORS[k].toString(16).padStart(6, '0')};border:3px solid ${S.color === k ? '#fff' : 'transparent'}`, onclick: () => { set('color', k); LOADOUT.open('Gloves'); } }));
    body.append(cr);
    body.append(el('div', { className: 'sw', style: 'margin-top:12px' }, el('label', {}, el('input', { type: 'checkbox', checked: !!S.on, onchange: e => set('on', e.target.checked) }), ' Wear gloves outside fight modes')));
    // calibration: move the glove on your hand (VR left / right, screen), saved per glove
    body.append(el('h4', { textContent: 'Fit (VR)', style: 'margin:12px 0 6px' }));
    for (const slot of ['vrR', 'vrL']) {
      const c = (S.cal[S.id] = S.cal[S.id] || {})[slot] = (S.cal[S.id][slot] || [0, 0, 0, 0, 0, 0]);
      const line = el('div', { style: 'display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin:4px 0' }, el('b', { textContent: slot === 'vrR' ? 'Right' : 'Left', style: 'width:44px' }));
      ['Fwd', 'Up', 'Side'].forEach((n, i) => {
        const idx = [2, 1, 0][i];
        line.append(el('span', { textContent: n, style: 'font-size:12px;opacity:.7' }), el('input', { type: 'range', min: -40, max: 40, value: Math.round(c[idx] * 1000), style: 'width:80px', oninput: e => { c[idx] = +e.target.value / 1000; save(); sig = ''; } }));
      });
      body.append(line);
    }
    body.append(el('button', { className: 'btn', textContent: 'Reset fit', onclick: () => { S.cal[S.id] = {}; save(); sig = ''; LOADOUT.open('Gloves'); } }));
  }
  try { LOADOUT.registerTab('Gloves', tab); } catch (e) { bugLog('gloves tab', e); }
  // VR: a gloves page (reached from the fight modes page)
  try { UIPT.gloves = 'Gloves'; } catch (e) { }
  const GV_vrBtns = vrBtns;
  vrBtns = function () {
    if (VR.page !== 'gloves') return GV_vrBtns();
    const W = VPW - 36, w3 = (W - 20) / 3, out = [];
    Object.keys(DEFS).forEach((id, i) => out.push({ t: DEFS[id].name, x: 18 + i * (w3 + 10), y: 172, w: w3, h: 50, on: () => S.id === id, fn: () => set('id', id) }));
    Object.keys(COLORS).forEach((k, i) => out.push({ t: k[0].toUpperCase() + k.slice(1), x: 18 + (i % 4) * ((W - 30) / 4 + 10), y: 236 + Math.floor(i / 4) * 56, w: (W - 30) / 4, h: 46, on: () => S.color === k, fn: () => set('color', k) }));
    out.push({ t: 'Wear outside fights', x: 18, y: 360, w: W, h: 46, on: () => !!S.on, fn: () => set('on', !S.on) });
    out.push({ t: '‹ Back', x: 18, y: 420, w: W, h: 46, fn: () => { VR.page = 'fight'; vrPanel(); } });
    return out;
  };
  return { S, DEFS, COLORS, make, wear, wearPlayer, wearDoll, strip, refresh, set, thumb, offOf };
})();
window.__GLOVES = GLOVES;
