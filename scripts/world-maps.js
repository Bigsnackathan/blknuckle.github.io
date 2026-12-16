// Big maps: Trenches (a battlefield for whole wars) and City (streets with buildings you can walk into,
// including a two-storey apartment with stairs). Geometry is merged per material, so each map costs a
// few dozen draw calls. Embedded by scripts/embed-backyard-mode.mjs after teams.js.
const WORLD = (() => {
  const meshes = [], bodies = [];
  let saved = null, cur = null, buckets, materials, dome = null;

  /* ---------- building blocks (merged per material) ---------- */
  function mat(color, opts) {
    const key = color + (opts ? JSON.stringify(Object.keys(opts).map(k => [k, opts[k] && opts[k].uuid || opts[k]])) : '');
    if (!materials[key]) {
      const o = Object.assign({ color, roughness: .92, metalness: 0 }, opts);
      materials[key] = new THREE.MeshStandardMaterial(o);
      materials[key].userData.key = key;
    }
    return materials[key];
  }
  function add(geometry, material, matrix, solid) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    if (matrix) g.applyMatrix4(matrix);
    const key = (solid ? 's' : 'd') + material.userData.key;
    (buckets[key] || (buckets[key] = { material, solid, list: [] })).list.push(g);
    if (g !== geometry) geometry.dispose();
  }
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), ONE = new V3(1, 1, 1);
  const place = (x, y, z, rx, ry, rz) => M.compose(new V3(x, y, z), Q.setFromEuler(E.set(rx || 0, ry || 0, rz || 0)), ONE).clone();
  function box(material, w, h, d, x, y, z, o) {
    o = o || {};
    add(new THREE.BoxGeometry(w, h, d), material, place(x, y, z, o.rx, o.ry, o.rz), o.solid);
  }
  function flush() {
    for (const key in buckets) {
      const b = buckets[key];
      let n = 0;
      for (const g of b.list) n += g.attributes.position.count;
      const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2);
      let at = 0;
      for (const g of b.list) {
        pos.set(g.attributes.position.array, at * 3);
        nor.set(g.attributes.normal.array, at * 3);
        if (g.attributes.uv) uv.set(g.attributes.uv.array, at * 2);
        at += g.attributes.position.count;
        g.dispose();
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
      geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      geo.computeBoundingSphere();
      const mesh = new THREE.Mesh(geo, b.material);
      mesh.castShadow = mesh.receiveShadow = !!b.solid;
      if (!b.solid) mesh.receiveShadow = true;
      scene.add(mesh); meshes.push(mesh);
      if (b.solid) ENV.push(mesh);
    }
    buckets = {};
  }
  // physics box and walking obstacle; bot lets you walk under it (upper floors, lintels)
  function solid(x0, x1, z0, z1, bot, top) {
    const w = x1 - x0, d = z1 - z0, h = top - bot;
    const body = new CANNON.Body({ mass: 0 });
    body.addShape(new CANNON.Box(new CV(w / 2, h / 2, d / 2)));
    body.position.set((x0 + x1) / 2, bot + h / 2, (z0 + z1) / 2);
    body.material = GROUNDM;
    body.collisionFilterMask = -1;
    world.addBody(body); bodies.push(body);
    OB.push({ x0, x1, z0, z1, top, bot: bot > .05 ? bot : undefined });
  }
  // a visible box that is also solid
  function block(material, x, y, z, w, h, d) {
    box(material, w, h, d, x, y, z, { solid: true });
    solid(x - w / 2, x + w / 2, z - d / 2, z + d / 2, y - h / 2, y + h / 2);
  }
  function tex(size, paint, rep) {
    const c = mkCanvas(size, size), g = c.getContext('2d');
    paint(g, size, rng(size + rep));
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); t.anisotropy = 4;
    return t;
  }
  function groundPlane(size, map, color) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshStandardMaterial({ map, color, roughness: 1 }));
    m.rotation.x = -Math.PI / 2; m.position.y = .001; m.receiveShadow = true;
    scene.add(m); meshes.push(m); ENV.push(m);
  }
  function sky(top, mid, low) {
    const g = new THREE.SphereGeometry(100, 24, 16), p = g.attributes.position, col = [];
    const A = new THREE.Color(top), B = new THREE.Color(mid), C = new THREE.Color(low), c = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      const h = clamp(p.getY(i) / 100, 0, 1);
      if (h < .15) c.copy(C).lerp(B, h / .15); else c.copy(B).lerp(A, clamp((h - .15) / .6, 0, 1));
      col.push(c.r, c.g, c.b);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    dome = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, depthWrite: false, fog: false }));
    dome.frustumCulled = false;
    dome.renderOrder = -1;
    scene.add(dome); meshes.push(dome);
  }

  /* ---------- TRENCHES ---------- */
  function trenches() {
    const R = rng(11);
    const mud = tex(512, (g, s, r) => {
      g.fillStyle = '#5b4a36'; g.fillRect(0, 0, s, s);
      for (let i = 0; i < 2600; i++) { g.fillStyle = ['rgba(40,30,20,.25)', 'rgba(120,100,70,.18)', 'rgba(70,60,40,.3)', 'rgba(30,26,20,.35)'][i % 4]; const w = 2 + r() * 14; g.fillRect(r() * s, r() * s, w, w * (.3 + r())); }
    }, 22);
    groundPlane(220, mud, 0xa08f7a);
    sky(0x5d6670, 0x8f9196, 0xa59c8c);
    const earth = mat(0x5a4632), earth2 = mat(0x4b3a2a), sand = mat(0xa08a62), sand2 = mat(0x8f7a55), wood = mat(0x5e4530), dark = mat(0x2a2622), wire = mat(0x3a3936, { metalness: .5, roughness: .6 });
    // one trench line: a parapet toward the enemy with sandbags, duckboards, a back wall, gaps to get out
    function line(zf, dir) {
      // dir = 1 when the enemy is toward +z
      const segs = [];
      for (let x = -32; x < 32; x += 8) segs.push([x, x + 8, (Math.floor((x + 32) / 8) % 2) * .9 * dir]);
      for (const [x0, x1, off] of segs) {
        const z = zf + off, gap = (x0 === -8 || x0 === 16);
        const parts = gap ? [[x0, x0 + 2.6], [x0 + 5.4, x1]] : [[x0, x1]];
        for (const [a, b] of parts) {
          const w = b - a, cx = (a + b) / 2;
          block(earth, cx, .45, z + .6 * dir, w, .9, 1.2);
          // sandbags along the top, a little uneven; low enough to shoot over standing up
          for (let x = a + .3; x < b - .2; x += .55) box(R() < .5 ? sand : sand2, .5, .16, .32, x, .98 + R() * .02, z + .3 * dir, { solid: true, ry: (R() - .5) * .2 });
          solid(a, b, z + .14 * dir - (dir < 0 ? .32 : 0), z + .46 * dir + (dir < 0 ? .32 : 0), 0, 1.08);
          // parados (back wall) and the duckboards between
          block(earth2, cx, .45, z - 2.7 * dir, w, .9, 1.1);
          for (let x = a + .2; x < b; x += .42) box(wood, .34, .05, 1.5, x, .03, z - 1.2 * dir);
        }
        // the zigzag joins
        if (off !== 0 || x0 === -32) block(earth, x0, .45, zf + .45 * dir, .5, .9, Math.abs(off) + .9);
      }
      // two bunkers set into the back of the line
      for (const bx of [-20, 22]) bunker(bx, zf - 5.2 * dir, dir);
      // ladders up and over the top
      for (const lx of [-26, -2, 12, 28]) {
        for (let i = 0; i < 5; i++) box(wood, .55, .05, .05, lx, .25 + i * .24, zf + .02 * dir);
        for (const s of [-.27, .27]) box(wood, .05, 1.35, .05, lx + s, .65, zf + .02 * dir, { rx: -.12 * dir });
      }
    }
    function bunker(x, z, dir) {
      const w = 5, d = 4, h = 2.3, t = .3;
      block(earth2, x - w / 2 + t / 2, h / 2, z, t, h, d);
      block(earth2, x + w / 2 - t / 2, h / 2, z, t, h, d);
      block(earth2, x, h / 2, z - d / 2 * dir + t / 2 * dir, w, h, t);
      // front wall with a doorway toward the trench and a firing slit
      block(earth2, x - 1.5, h / 2, z + d / 2 * dir - t / 2 * dir, 2, h, t);
      block(earth2, x + 1.9, h / 2, z + d / 2 * dir - t / 2 * dir, 1.2, h, t);
      block(earth2, x + .4, h - .25, z + d / 2 * dir - t / 2 * dir, 1.8, .5, t);
      // roof: timber and sandbags, walk-under
      box(wood, w + .2, .14, d + .2, x, h + .07, z, { solid: true });
      for (let i = 0; i < 16; i++) box(i % 2 ? sand : sand2, .55, .2, .34, x - 2 + (i % 8) * .55, h + .24, z - .8 + Math.floor(i / 8) * 1.6, { solid: true });
      solid(x - w / 2, x + w / 2, z - d / 2, z + d / 2, h, h + .3);
      box(wood, .1, .1, 1.6, x - 1.4, .9, z, { solid: true });
      box(dark, 1.2, .06, .7, x - 1.4, .78, z, { solid: true });
    }
    line(-22, 1);
    line(22, -1);
    // no man's land: craters, wire, stumps, a wrecked tank
    for (let i = 0; i < 26; i++) {
      const x = (R() - .5) * 60, z = (R() - .5) * 28, r = 1.2 + R() * 2.2;
      const ring = new THREE.TorusGeometry(r, .35 + R() * .2, 5, 14);
      ring.rotateX(Math.PI / 2); ring.scale(1, .45, 1);
      add(ring, earth, place(x, .02, z), true);
      add(new THREE.CircleGeometry(r * .95, 14).rotateX(-Math.PI / 2), dark, place(x, .012, z), false);
    }
    for (const zl of [-15, -10, 10, 15]) {
      for (let x = -30; x <= 30; x += 3) {
        box(wood, .07, 1, .07, x, .5, zl + (R() - .5) * .6, { rx: (R() - .5) * .3, rz: (R() - .5) * .3 });
        for (const y of [.35, .7, .95]) box(wire, 3.05, .012, .012, x + 1.5, y, zl, { ry: (R() - .5) * .2 });
      }
    }
    for (let i = 0; i < 9; i++) {
      const x = (R() - .5) * 60, z = (R() - .5) * 26, h = 1.5 + R() * 3;
      add(new THREE.CylinderGeometry(.12, .22, h, 6), dark, place(x, h / 2, z, (R() - .5) * .3, 0, (R() - .5) * .3), true);
      solid(x - .2, x + .2, z - .2, z + .2, 0, h);
      if (R() < .6) add(new THREE.CylinderGeometry(.04, .07, 1.2, 5), dark, place(x + .3, h * .7, z, 0, 0, 1.1), false);
    }
    const steel = mat(0x4a4c42, { metalness: .4, roughness: .7 });
    block(steel, 5, .9, 3, 6.4, 1.2, 3.2);
    box(steel, 4.6, .8, 2.6, 4.9, 1.6, 3.4, { solid: true, rz: .04 });
    box(steel, 2.6, .8, 2.2, 5, 2.3, 3.4, { solid: true, ry: .4 });
    box(steel, 3.6, .16, .16, 6.8, 2.35, 3.7, { solid: true, ry: .4 });
    box(dark, 6.6, .7, .6, 6.4, .35, 1.8, { solid: true });
    box(dark, 6.6, .7, .6, 6.4, .35, 4.6, { solid: true });
    // the edge of the world: dark tree line and berms
    for (const [x, z, w, d] of [[0, -40, 80, 3], [0, 40, 80, 3], [-38, 0, 3, 80], [38, 0, 3, 80]]) block(earth2, x, 1.2, z, w, 2.4, d);
    for (let i = 0; i < 60; i++) {
      const a = i / 60 * Math.PI * 2, x = Math.cos(a) * 46, z = Math.sin(a) * 46, h = 6 + R() * 5;
      add(new THREE.CylinderGeometry(.2, .35, h, 5), dark, place(clamp(x, -44, 44), h / 2, clamp(z, -44, 44)), false);
    }
    flush();
    return {
      bounds: [-36.3, 36.3, -38.3, 38.3],
      fog: [0x8d8b84, 22, 95], sun: [0xd8d2c4, .55, [14, 22, 8]], hemi: [0xb9bcc0, 0x4a3d30, .78], bg: 0x8d8b84,
      zones: { 1: { x: 0, z: -22.6, w: 56, d: .4, face: 0 }, 2: { x: 0, z: 22.6, w: 56, d: .4, face: Math.PI } },
      spawns: { 0: { x: 34, z: 0, yaw: Math.PI / 2 }, 1: { x: -11, z: -22.6, yaw: Math.PI }, 2: { x: 11, z: 22.6, yaw: 0 } }
    };
  }

  /* ---------- CITY ---------- */
  function city() {
    const R = rng(5);
    const asphalt = tex(512, (g, s, r) => {
      g.fillStyle = '#3d3f43'; g.fillRect(0, 0, s, s);
      for (let i = 0; i < 4000; i++) { g.fillStyle = ['rgba(255,255,255,.05)', 'rgba(0,0,0,.12)'][i % 2]; g.fillRect(r() * s, r() * s, 1 + r() * 2, 1 + r() * 2); }
    }, 30);
    groundPlane(220, asphalt, 0xffffff);
    sky(0x4a7cc0, 0xa9c6e6, 0xe9dccb);
    const walk = mat(0x9c9a94), line = mat(0xe9e4d2), yellow = mat(0xe0b53a);
    const brick = mat(0x9a5a45), brick2 = mat(0x7d4f40), plaster = mat(0xd9d2c3), plaster2 = mat(0xb8c2c8), concrete = mat(0x8f9194), concrete2 = mat(0x6f7276);
    const trim = mat(0x2d2f33), glass = mat(0x8fb3c9, { metalness: .3, roughness: .15, transparent: true, opacity: .45 }), wood = mat(0x7a5536), floor = mat(0xa99878), tile = mat(0xa9aca8), roof = mat(0x4a4b4f);
    // streets: two avenues crossing at the middle, sidewalks around every block
    for (const s of [-1, 1]) for (const t of [-1, 1]) {
      const cx = s * 22, cz = t * 22;
      box(walk, 34, .15, 34, cx, .075, cz, { solid: true });
      solid(cx - 17, cx + 17, cz - 17, cz + 17, 0, .15);
    }
    for (let i = -38; i <= 38; i += 4) { box(line, .15, .01, 2, 0, .012, i); box(line, 2, .01, .15, i, .012, 0); }
    for (const p of [-4.2, 4.2]) { box(yellow, .12, .01, 76, p * 0 + 0, .011, 0, {}); }
    // walls with door and window openings; returns nothing, adds visible boxes and colliders
    function wall(material, x0, z0, x1, z1, y0, h, t, holes) {
      const len = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / len, uz = (z1 - z0) / len;
      const cuts = (holes || []).slice().sort((a, b) => a.at - b.at);
      let s = 0;
      const seg = (a, b, yb, yt) => {
        if (b - a < .02 || yt - yb < .02) return;
        const m = (a + b) / 2, cx = x0 + ux * m, cz = z0 + uz * m, w = b - a;
        const ax = Math.abs(ux) > .5;
        box(material, ax ? w : t, yt - yb, ax ? t : w, cx, y0 + (yb + yt) / 2, cz, { solid: true });
        const hx = ax ? w / 2 : t / 2, hz = ax ? t / 2 : w / 2;
        solid(cx - hx, cx + hx, cz - hz, cz + hz, y0 + yb, y0 + yt);
      };
      for (const c of cuts) {
        const a = c.at - c.w / 2, b = c.at + c.w / 2;
        seg(s, a, 0, h);
        if (c.sill) seg(a, b, 0, c.sill);
        seg(a, b, c.top, h);
        if (c.sill) {
          const m = (a + b) / 2, ax = Math.abs(ux) > .5;
          box(glass, ax ? c.w : .02, c.top - c.sill, ax ? .02 : c.w, x0 + ux * m, y0 + (c.sill + c.top) / 2, z0 + uz * m);
        }
        s = b;
      }
      seg(s, len, 0, h);
    }
    const door = (at) => ({ at, w: 1.3, top: 2.25 });
    const win = (at, w) => ({ at, w: w || 1.4, sill: .95, top: 2.15 });
    // a single room building: four walls, floor, roof slab
    function shop(x, z, w, d, h, color, front, sign) {
      const x0 = x - w / 2, x1 = x + w / 2, z0 = z - d / 2, z1 = z + d / 2, t = .25;
      const F = { n: [], s: [], e: [], w: [] };
      const L = front === 'n' || front === 's' ? w : d;
      F[front] = [win(1.3, 1.4), door(L / 2 - .6), win(L / 2 + 1.6, Math.min(2.4, L / 2 - 2.2))];
      wall(color, x0, z0, x1, z0, .15, h, t, F.n);
      wall(color, x0, z1, x1, z1, .15, h, t, F.s);
      wall(color, x0, z0, x0, z1, .15, h, t, F.w.length ? F.w : [win(d / 2, 1.2)]);
      wall(color, x1, z0, x1, z1, .15, h, t, F.e.length ? F.e : [win(d / 2, 1.2)]);
      box(floor, w - .3, .04, d - .3, x, .17, z);
      box(roof, w + .3, .25, d + .3, x, .15 + h + .12, z, { solid: true });
      solid(x0, x1, z0, z1, .15 + h, .15 + h + .25);
      if (sign) box(mat(sign, { emissive: sign, emissiveIntensity: .35 }), Math.min(w - 1, 5), .6, .12, x, .15 + h - .45, front === 'n' ? z0 - .2 : z1 + .2);
      return { x0, x1, z0, z1, h };
    }
    // two storeys with stairs inside and windows on both floors
    function apartment(x, z) {
      const w = 12, d = 9, h1 = 3.2, t = .28, x0 = x - w / 2, x1 = x + w / 2, z0 = z - d / 2, z1 = z + d / 2, y1 = .15 + h1;
      for (const [y0, hs] of [[.15, [door(2.2), win(5.5), win(8.8)]], [y1, [win(2.2), win(5.5), win(8.8)]]]) {
        wall(brick, x0, z1, x1, z1, y0, h1, t, hs);
        wall(brick, x0, z0, x1, z0, y0, h1, t, [win(3), win(9)]);
        wall(brick2, x0, z0, x0, z1, y0, h1, t, [win(4.5, 1.2)]);
        wall(brick2, x1, z0, x1, z1, y0, h1, t, [win(4.5, 1.2)]);
      }
      // ground floor
      box(tile, w - .3, .04, d - .3, x, .17, z);
      // first floor slab with a stairwell hole along the east wall
      const sx0 = x1 - 1.4, sz0 = z0 + .3, sz1 = z0 + .3 + 4.2;
      const slab = (a, b, c, e) => { box(floor, b - a, .2, e - c, (a + b) / 2, y1 - .1, (c + e) / 2, { solid: true }); solid(a, b, c, e, y1 - .2, y1); };
      slab(x0, sx0, z0, z1);
      slab(sx0, x1, sz1, z1);
      // stairs: rises of .27 up to the slab, running toward +z along the east wall
      const steps = Math.ceil(h1 / .27), run = (sz1 - sz0) / steps;
      for (let i = 0; i < steps; i++) {
        const top = .15 + (i + 1) * (h1 / steps), za = sz0 + i * run;
        box(concrete, 1.2, .1, run + .02, x1 - .75, top - .05, za + run / 2, { solid: true });
        box(concrete2, 1.2, top - .15, .06, x1 - .75, .15 + (top - .15) / 2, za + run, {});
        solid(x1 - 1.35, x1 - .15, za, za + run, .15, top);
      }
      // rail around the stairwell on the upper floor
      box(trim, .05, .9, 4.2, sx0 - .05, y1 + .45, (sz0 + sz1) / 2, { solid: true });
      solid(sx0 - .1, sx0, sz0, sz1, y1, y1 + .95);
      // roof and a parapet
      box(roof, w + .4, .3, d + .4, x, y1 + h1 + .15, z, { solid: true });
      solid(x0, x1, z0, z1, y1 + h1, y1 + h1 + .3);
      // furniture
      box(wood, 1.8, .75, .9, x - 3, .55, z - 2, { solid: true }); solid(x - 3.9, x - 2.1, z - 2.45, z - 1.55, .15, .9);
      box(mat(0x4f5d73), 2.2, .5, .9, x - 3, y1 + .25, z + 2.8, { solid: true }); solid(x - 4.1, x - 1.9, z + 2.35, z + 3.25, y1, y1 + .5);
      box(wood, 1.2, .8, .6, x + 1, y1 + .4, z - 3.5, { solid: true }); solid(x + .4, x + 1.6, z - 3.8, z - 3.2, y1, y1 + .8);
    }
    function warehouse(x, z) {
      const w = 16, d = 12, h = 6, x0 = x - w / 2, x1 = x + w / 2, z0 = z - d / 2, z1 = z + d / 2, t = .3;
      wall(concrete2, x0, z0, x1, z0, .15, h, t, [{ at: 5, w: 4, top: 4 }, { at: 12, w: 1.3, top: 2.25 }]);
      wall(concrete2, x0, z1, x1, z1, .15, h, t, [win(4, 2), win(12, 2)]);
      wall(concrete, x0, z0, x0, z1, .15, h, t, [door(6)]);
      wall(concrete, x1, z0, x1, z1, .15, h, t, []);
      box(roof, w + .4, .3, d + .4, x, h + .3, z, { solid: true });
      solid(x0, x1, z0, z1, h + .15, h + .45);
      box(concrete, w - .3, .04, d - .3, x, .17, z);
      // crates and shelving for cover
      for (let i = 0; i < 12; i++) {
        const cx = x0 + 2 + (i % 4) * 3.6 + R() * .6, cz = z0 + 3 + Math.floor(i / 4) * 3.2 + R() * .6, s = .9 + R() * .5, st = R() < .35 ? 2 : 1;
        for (let k = 0; k < st; k++) box(wood, s, s, s, cx, .15 + s / 2 + k * s, cz, { solid: true, ry: R() * .3 });
        solid(cx - s / 2, cx + s / 2, cz - s / 2, cz + s / 2, .15, .15 + s * st);
      }
    }
    // north-west: apartment and a corner shop
    apartment(-24, -26);
    shop(-12, -26, 8, 8, 3.4, plaster, 's', 0xd94f3d);
    shop(-30, -12, 10, 7, 3.6, plaster2, 'e', 0x3d8bd9);
    // north-east: warehouse and garage
    warehouse(24, -24);
    shop(13, -12, 9, 6, 3.4, brick2, 'w', 0x46b06a);
    // south-west: diner and offices
    shop(-24, 14, 12, 8, 3.6, plaster, 'n', 0xe0b53a);
    apartment(-22, 30);
    // south-east: two shops and a parking court with cars
    shop(14, 13, 8, 7, 3.4, brick, 'n', 0xb05acf);
    shop(28, 26, 10, 9, 4, plaster2, 'w', 0xd94f3d);
    // cars along the streets: cover with colliders
    const carCols = [0xb3322a, 0x2b4f8a, 0xdedede, 0x262626, 0x3d6e45, 0xc9a03a];
    function car(x, z, ry) {
      const c = mat(carCols[Math.floor(R() * carCols.length)], { metalness: .35, roughness: .45 });
      const along = Math.abs(Math.sin(ry)) > .5;
      box(c, 1.8, .7, 4.2, x, .62, z, { solid: true, ry });
      box(c, 1.6, .55, 2.2, x, 1.24, z, { solid: true, ry });
      box(glass, 1.62, .45, 2.0, x, 1.25, z, { ry });
      for (const a of [-1.3, 1.3]) for (const s of [-.85, .85]) {
        const lx = along ? x + a : x + s, lz = along ? z + s : z + a;
        add(new THREE.CylinderGeometry(.33, .33, .24, 10).rotateZ(Math.PI / 2), trim, place(lx, .33, lz, 0, ry, 0), true);
      }
      const hw = along ? 2.1 : .9, hd = along ? .9 : 2.1;
      solid(x - hw, x + hw, z - hd, z + hd, 0, 1.5);
    }
    car(-3, -14, 0); car(3, -30, 0); car(-3, 20, 0); car(3, 8, 0);
    car(-14, 3, Math.PI / 2); car(-30, -3, Math.PI / 2); car(18, 3, Math.PI / 2); car(31, -3, Math.PI / 2);
    for (let i = 0; i < 4; i++) car(19 + i * 3.2, 18.4, 0);
    // street lights, benches, dumpsters, a bus stop
    for (const s of [-1, 1]) for (let k = -32; k <= 32; k += 12) {
      add(new THREE.CylinderGeometry(.07, .09, 5, 6), trim, place(s * 5.3, 2.65, k), true);
      box(trim, 1.2, .1, .2, s * 4.8, 5.1, k, { solid: true });
      box(mat(0xfff4d6, { emissive: 0xffe2a0, emissiveIntensity: .8 }), .5, .06, .22, s * 4.4, 5.03, k);
      solid(s * 5.3 - .12, s * 5.3 + .12, k - .12, k + .12, 0, 5);
    }
    for (const [x, z] of [[-9, -6], [9, 6], [-6, 9]]) { box(mat(0x2c6b3f), 1.8, 1.4, 1.1, x, .85, z, { solid: true }); solid(x - .9, x + .9, z - .55, z + .55, 0, 1.55); }
    box(trim, .08, 2.4, 3, 6, 1.35, -10, { solid: true }); box(glass, .05, 1.8, 2.9, 6.1, 1.4, -10); box(trim, 1.2, .08, 3.2, 6.4, 2.55, -10, { solid: true });
    box(wood, .45, .45, 2.4, 6.4, .45, -10, { solid: true }); solid(5.9, 6.8, -11.5, -8.5, 0, .7);
    // far edge: tall blank buildings so the street ends in a skyline
    for (let i = 0; i < 20; i++) {
      const side = i % 4, k = -36 + Math.floor(i / 4) * 18, h = 10 + R() * 18, c = [concrete, brick2, plaster2, concrete2][i % 4];
      const [x, z, w, d] = side === 0 ? [-44, k, 8, 16] : side === 1 ? [44, k, 8, 16] : side === 2 ? [k, -44, 16, 8] : [k, 44, 16, 8];
      block(c, x, h / 2, z, w, h, d);
    }
    flush();
    return {
      bounds: [-39.5, 39.5, -39.5, 39.5],
      fog: [0xc9d3dc, 30, 105], sun: [0xfff1d8, .85, [16, 26, 10]], hemi: [0xdfe8f2, 0x6d665d, .72], bg: 0xa9c6e6,
      zones: { 1: { x: -2.5, z: -30, w: 4, d: 12, face: 0 }, 2: { x: 2.5, z: 30, w: 4, d: 12, face: Math.PI } },
      spawns: { 0: { x: 0, z: 0, yaw: 0 }, 1: { x: 0, z: -34, yaw: Math.PI }, 2: { x: 0, z: 34, yaw: 0 } }
    };
  }

  /* ---------- collisions for big maps (core functions assume the 44 m test chamber) ---------- */
  const W_groundY = groundY, W_plBlocked = plBlocked, W_dollBlocked = dollBlocked, W_freeSpot = freeSpot;
  const inside = (o, x, z, m) => x > o.x0 - m && x < o.x1 + m && z > o.z0 - m && z < o.z1 + m;
  groundY = function (x, z, y) {
    if (!cur) return W_groundY(x, z, y);
    let g = 0;
    for (const o of OB) if (inside(o, x, z, 0) && o.top <= y + .35 && o.top > g) g = o.top;
    return g;
  };
  plBlocked = function (x, z, feet) {
    if (!cur) return W_plBlocked(x, z, feet);
    const b = cur.bounds;
    if (x < b[0] || x > b[1] || z < b[2] || z > b[3]) return true;
    // things overhead (an upper floor's edge) only stop your head when you are right under them
    for (const o of OB) if (o.top > feet + .4 && (o.bot === undefined || o.bot < feet + 1.75) && inside(o, x, z, o.bot > feet + .3 ? .02 : .3)) return true;
    return false;
  };
  dollBlocked = function (x, z, gy) {
    if (!cur) return W_dollBlocked(x, z, gy);
    const b = cur.bounds;
    if (x < b[0] + .2 || x > b[1] - .2 || z < b[2] + .2 || z > b[3] - .2) return true;
    for (const o of OB) if (o.top > gy + .32 && (o.bot === undefined || o.bot < gy + 1.75) && inside(o, x, z, o.bot > gy + .3 ? .02 : .28)) return true;
    return false;
  };
  freeSpot = function (minPl) {
    if (!cur) return W_freeSpot(minPl);
    const b = cur.bounds;
    for (let k = 0; k < 60; k++) {
      const x = rnd(b[0] + 2, b[1] - 2), z = rnd(b[2] + 2, b[3] - 2);
      if (dollBlocked(x, z, 0) || minPl && Math.hypot(x - PL.x, z - PL.z) < minPl) continue;
      return { x, z };
    }
    return { x: 0, z: 0 };
  };
  // keep the sun's shadow box on the player
  const sunL = scene.children.find(o => o.isDirectionalLight), hemiL = scene.children.find(o => o.isHemisphereLight);
  let sunAt = '';
  const TV0 = new V3();
  const W_frame = frame;
  frame = function (rdt, dt) {
    W_frame(rdt, dt);
    if (!cur) return;
    if (cur.tick) try { cur.tick(rdt); } catch (e) { bugLog('map tick', e); }
    // the sky travels with you, so the far plane never cuts into it
    if (dome) { cam.getWorldPosition(TV0); dome.position.set(TV0.x, 0, TV0.z); }
    const x = Math.round(PL.x / 2) * 2, z = Math.round(PL.z / 2) * 2;
    if (sunAt !== x + ',' + z) {
      sunAt = x + ',' + z;
      const o = cur.sun[2];
      sunL.target.position.set(x, 0, z);
      sunL.position.set(x + o[0], o[1], z + o[2]);
    }
  };

  function enter(name) {
    if (cur) exit();
    const L = sunL.shadow.camera;
    saved = {
      env: ENV.slice(), ob: OB.slice(), covers: COVERS.slice(),
      bodies: world.bodies.filter(b => b !== groundBody && b.type === CANNON.Body.STATIC),
      hidden: [], background: scene.background, fog: scene.fog, far: cam.far,
      light: { sc: sunL.color.getHex(), si: sunL.intensity, sp: sunL.position.clone(), hc: hemiL.color.getHex(), hg: hemiL.groundColor.getHex(), hi: hemiL.intensity, box: [L.left, L.right, L.top, L.bottom, L.far] },
      pl: { x: PL.x, z: PL.z, feet: PL.feet }
    };
    for (const b of saved.bodies) world.removeBody(b);
    const env = new Set(saved.env);
    for (const o of scene.children) {
      if (!o.isMesh && !o.isGroup) continue;
      const list = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
      if (env.has(o) || o === floorMesh || o === (window.__LOADOUT && __LOADOUT.board) || list.some(m => m === MAT.light || m === MAT.orange || m === MAT.ceil || m && SIGN.t && m.map === SIGN.t)) {
        saved.hidden.push([o, o.visible]); o.visible = false;
      }
    }
    ENV.length = OB.length = COVERS.length = 0;
    buckets = {}; materials = {};
    cur = BUILDERS[name](KIT);
    cur.name = name;
    scene.background = new THREE.Color(cur.bg);
    scene.fog = new THREE.Fog(cur.fog[0], cur.fog[1], cur.fog[2]);
    sunL.color.setHex(cur.sun[0]); sunL.intensity = cur.sun[1];
    hemiL.color.setHex(cur.hemi[0]); hemiL.groundColor.setHex(cur.hemi[1]); hemiL.intensity = cur.hemi[2];
    Object.assign(L, { left: -24, right: 24, top: 24, bottom: -24, far: 80 });
    L.updateProjectionMatrix();
    cam.far = 120; cam.updateProjectionMatrix();
    sunAt = '';
    // clear out the Pushes from the old room and start the player at this map's spawn
    for (const d of DOLLS.slice()) removeDoll(d);
    const s = spawn(window.__TEAMS ? __TEAMS.playerTeam() : 0);
    PL.x = s.x; PL.z = s.z; PL.feet = groundY(s.x, s.z, 5); PL.vy = 0; PL.yaw = s.yaw || 0;
    if (VR.on) try { vrRecenter(s.x, s.z, s.yaw || 0); } catch (e) { }
    // fight venues start their fight (and their crowd) straight away; other maps get a few wandering Pushes
    if (cur.venue) setTimeout(() => { if (cur && cur.name === name) __BKF.start(false, cur.venue); }, 0);
    else for (let i = 0; i < 4; i++) { const p = freeSpot(6); makeDoll(p.x, p.z, rnd(0, TAU)); }
  }
  function exit() {
    if (!cur) return;
    if (window.__BKF && __BKF.F.active && __BKF.F.venue) __BKF.exit();
    if (cur.dispose) try { cur.dispose(); } catch (e) { }
    cur = null; dome = null;
    for (const b of bodies) world.removeBody(b);
    const used = new Set();
    for (const m of meshes) { scene.remove(m); m.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) used.add(o.material); }); }
    for (const m of used) { if (m.map) m.map.dispose(); m.dispose(); }
    meshes.length = bodies.length = 0;
    for (const d of DOLLS.slice()) removeDoll(d);
    for (const b of saved.bodies) world.addBody(b);
    ENV.length = OB.length = COVERS.length = 0;
    ENV.push(...saved.env); OB.push(...saved.ob); COVERS.push(...saved.covers);
    for (const [o, v] of saved.hidden) o.visible = v;
    const L = saved.light, C = sunL.shadow.camera;
    sunL.color.setHex(L.sc); sunL.intensity = L.si; sunL.position.copy(L.sp); sunL.target.position.set(0, 0, 0);
    hemiL.color.setHex(L.hc); hemiL.groundColor.setHex(L.hg); hemiL.intensity = L.hi;
    Object.assign(C, { left: L.box[0], right: L.box[1], top: L.box[2], bottom: L.box[3], far: L.box[4] }); C.updateProjectionMatrix();
    scene.background = saved.background; scene.fog = saved.fog;
    cam.far = saved.far; cam.updateProjectionMatrix();
    PL.x = 0; PL.z = 10.5; PL.feet = 0; PL.vy = 0; PL.yaw = 0;
    if (VR.on) try { vrRecenter(0, 10.5, 0); } catch (e) { }
    saved = null;
    for (let i = 0; i < 5; i++) spawnDoll();
  }
  function spawn(team) { const s = cur.spawns[team] || cur.spawns[0]; return { x: s.x, z: s.z, yaw: s.yaw, y: 0 }; }
  function zone(t) { return cur.zones[t]; }

  const BUILDERS = { Trenches: trenches, City: city };
  const KIT = { mat, box, block, solid, tex, groundPlane, sky, add, place, flush, scene: () => scene, meshes, bodies };
  function addMap(name, fn) { BUILDERS[name] = fn; LOADOUT.registerMap(name, { world: name }); }
  LOADOUT.registerMap('Trenches', { world: 'Trenches' });
  LOADOUT.registerMap('City', { world: 'City' });
  // reopen the map the player was on last time
  try {
    const last = JSON.parse(localStorage.getItem('blk.profile.v1') || '{}').map;
    if (last && last !== 'Backyard') setTimeout(() => { if (BUILDERS[last]) LOADOUT.chooseMap(last); }, 0);
  } catch (e) { }
  return { get active() { return !!cur; }, get name() { return cur && cur.name; }, get bounds() { return cur && cur.bounds; }, enter, exit, spawn, zone, addMap, get cur() { return cur; } };
})();
window.__WORLD = WORLD;
