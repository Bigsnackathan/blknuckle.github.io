/* ===== Combat sports arenas: Octagon, Boxing ring, Training gym =====
   Built from the reference photos.
   OCTAGON: raised eight-sided platform, white canvas with the octagon markings, eight black chain-link fence
     panels (each its own collider, no gaps), black padded top rail, padded black posts with a blue and a red corner
     pad, an entry gate on a real hinge (latched during a match), steps, a black apron with metal grates, judges'
     tables, red and blue corner stools, light trusses, a big screen with the clock and score, tiered stands with a
     crowd that cheers.
   BOXING RING: raised square ring, white canvas and skirt, four white ropes with black ties that give and spring
     back when someone falls into them (stiffness, damping and how far they can bend are settings), red / blue /
     neutral corner posts with turnbuckle pads, stools, aluminium steps, buckets, tables with microphones, trusses,
     crowd.
   TRAINING GYM: heavy bags on chains (physics: they swing when you hit them and measure the punch), a dummy, a
     board with punch count and power.
   Each is a world map (scripts/world-maps.js); scripts/fight-modes.js decides what happens in them.
   Embedded by scripts/embed-backyard-mode.mjs after venues.js. */
const ARENAS = (() => {
  const TAU2 = Math.PI * 2;
  const canvasTex = (w, h, paint, rep) => {
    const c = mkCanvas(w, h), g = c.getContext('2d'); paint(g, w, h);
    const t = new THREE.CanvasTexture(c); t.anisotropy = 4;
    if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); }
    return t;
  };
  const R = (() => { let s = 1234567; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();

  /* ---------- shared pieces ---------- */
  // chain-link: black wire diamonds, see-through between
  const chainTex = () => canvasTex(128, 128, (g, w, h) => {
    g.clearRect(0, 0, w, h); g.strokeStyle = '#1c1d20'; g.lineWidth = 11; g.lineCap = 'round';
    g.beginPath(); g.moveTo(0, h / 2); g.lineTo(w / 2, 0); g.lineTo(w, h / 2); g.lineTo(w / 2, h); g.closePath(); g.stroke();
    g.strokeStyle = '#4a4c52'; g.lineWidth = 3; g.stroke();
  }, [1, 1]);
  const canvasMat = (paint) => new THREE.MeshStandardMaterial({ map: canvasTex(1024, 1024, paint), roughness: .92 });
  // a crowd: low-poly people in tiers, one instanced mesh for bodies and one for heads; they bob and cheer
  function crowd(KIT, rings, cheerRef) {
    const body = new THREE.CylinderGeometry(.19, .23, .62, 7); body.translate(0, .31, 0);
    const head = new THREE.OctahedronGeometry(.12, 1); head.translate(0, .76, 0); // 32 triangles a head, round enough from the stands
    const N = rings.reduce((s, r) => s + r.n, 0);
    const uni = { uT: { value: 0 }, uCheer: { value: 0 } };
    const mk = (geo, rough) => {
      const m = new THREE.MeshStandardMaterial({ roughness: rough });
      m.onBeforeCompile = sh => {
        sh.uniforms.uT = uni.uT; sh.uniforms.uCheer = uni.uCheer;
        sh.vertexShader = 'uniform float uT;uniform float uCheer;\n' + sh.vertexShader.replace('#include <begin_vertex>',
          '#include <begin_vertex>\nfloat sd=fract(sin(dot(instanceMatrix[3].xz,vec2(12.9898,78.233)))*43758.5453);\n' +
          'float bob=sin(uT*(2.0+sd*3.0)+sd*40.0);transformed.y+=bob*(0.012+uCheer*0.09*step(0.35,sd))+max(0.0,bob)*uCheer*0.12*step(0.6,sd);');
      };
      m.customProgramCacheKey = () => 'crowd';
      const im = new THREE.InstancedMesh(geo, m, N);
      im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3);
      return im;
    };
    const B = mk(body, .9), H = mk(head, .7);
    const shirts = [0x1d1f24, 0x2b2f38, 0x3b4a6b, 0x6b2b2b, 0xd9d9d9, 0x2f4f3a, 0x111111, 0x5a5a5a, 0x8a1c1c, 0x1c3f8a];
    const skins = [0xf1c9a5, 0xd8a77f, 0xa8714a, 0x6e4528, 0xe8b894];
    const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new V3(), C = new THREE.Color();
    // seats are filled in a shuffled order, so drawing only the first part of the list (in the headset) thins the
    // crowd evenly instead of emptying the back rows
    const order = Array.from({ length: N }, (_, k) => k);
    for (let k = N - 1; k > 0; k--) { const j = (R() * (k + 1)) | 0; [order[k], order[j]] = [order[j], order[k]]; }
    let i = 0;
    for (const r of rings) {
      for (let k = 0; k < r.n; k++) {
        const p = r.at(k / r.n, k);
        Q.setFromAxisAngle(new V3(0, 1, 0), Math.atan2(-p.x, -p.z) + (R() - .5) * .4);
        const s = .9 + R() * .25;
        S.set(s, s, s);
        M4.compose(new V3(p.x, p.y, p.z), Q, S);
        const j = order[i];
        B.setMatrixAt(j, M4); H.setMatrixAt(j, M4);
        B.setColorAt(j, C.setHex(shirts[(R() * shirts.length) | 0]));
        H.setColorAt(j, C.setHex(skins[(R() * skins.length) | 0]));
        i++;
      }
    }
    const sc = KIT.scene();
    sc.add(B, H); KIT.meshes.push(B, H);
    return { tick: dt => { const n = VR.on ? Math.ceil(N * .55) : N; B.count = H.count = n; uni.uT.value += dt; uni.uCheer.value += ((cheerRef.v || 0) - uni.uCheer.value) * Math.min(1, dt * 3); cheerRef.v = Math.max(0, (cheerRef.v || 0) - dt * .25); } };
  }
  // tiered stands: concrete steps rising away from the centre on a ring of radius r0..r1
  function stands(KIT, shape, r0, r1, tiers, mat) {
    const { box, add, place } = KIT;
    const rows = [];
    for (let t = 0; t < tiers; t++) {
      const r = r0 + (r1 - r0) * t / tiers, y = t * .45;
      if (shape === 'circle') {
        const ring = new THREE.RingGeometry(r, r + (r1 - r0) / tiers, 48, 1);
        ring.rotateX(-Math.PI / 2); ring.translate(0, y + .45, 0);
        add(ring, mat, null, false);
        const side = new THREE.CylinderGeometry(r, r, .45, 48, 1, true); side.translate(0, y + .225, 0);
        add(side, mat, null, false);
      } else {
        const L = r * 2 + 1.2;
        for (const [x, z, w, d] of [[0, -r - .6, L, (r1 - r0) / tiers + .2], [0, r + .6, L, (r1 - r0) / tiers + .2], [-r - .6, 0, (r1 - r0) / tiers + .2, L], [r + .6, 0, (r1 - r0) / tiers + .2, L]])
          box(mat, w, .45, d, x, y + .225, z);
      }
      rows.push({ r: r + (r1 - r0) / tiers * .5, y: y + .45 });
    }
    return rows;
  }
  // overhead truss with lamps; a spotlight (the only shadow caster) and a few fill lights
  function rig(KIT, size, h, warm) {
    const { box, add, place } = KIT;
    const steel = KIT.mat(0xb8bcc2, { metalness: .8, roughness: .35 }), red = KIT.mat(0x8a1c1c, { metalness: .5, roughness: .4 });
    const lampM = new THREE.MeshBasicMaterial({ color: warm ? 0xfff1d6 : 0xffffff });
    const s = size;
    for (const [x, z, w, d] of [[0, -s, s * 2, .35], [0, s, s * 2, .35], [-s, 0, .35, s * 2], [s, 0, .35, s * 2]]) {
      box(steel, w, .35, d, x, h, z);
      box(steel, w, .05, d + .05, x, h - .2, z);
      const along = w > d, n = Math.round((along ? w : d) / 1.1);
      for (let k = 0; k < n; k++) {
        const t = -(along ? w : d) / 2 + .55 + k * 1.1;
        const lx = along ? x + t : x, lz = along ? z : z + t;
        const lamp = new THREE.Mesh(new THREE.CylinderGeometry(.13, .1, .18, 10), lampM);
        lamp.position.set(lx, h - .32, lz); KIT.scene().add(lamp); KIT.meshes.push(lamp);
        box(KIT.mat(0x222222), .26, .22, .26, lx, h - .2, lz);
      }
    }
    // red diagonal truss arms over the corners (as in the boxing photo)
    for (const sx of [-1, 1]) add(new THREE.BoxGeometry(s * 2.8, .3, .3), red, place(0, h + .1, 0, 0, sx * Math.PI / 4, 0), false);
    const spot = new THREE.SpotLight(warm ? 0xfff0dc : 0xffffff, 1.15, 30, .62, .55, 1.2);
    spot.position.set(0, h + 6, .5); spot.target.position.set(0, 0, 0);
    spot.castShadow = true; spot.shadow.mapSize.set(1024, 1024); spot.shadow.camera.near = 4; spot.shadow.camera.far = 24; spot.shadow.bias = -.0008;
    const fill = new THREE.PointLight(0xffffff, .55, 30, 1.6); fill.position.set(0, h - 1, 0);
    const sc = KIT.scene(); sc.add(spot, spot.target, fill); KIT.meshes.push(spot, spot.target, fill);
    return { spot, fill };
  }
  // the big screen: clock, round, names and score, redrawn by the fight
  function screen(KIT, w, h, x, y, z, ry, faces) {
    const c = mkCanvas(512, 256), g = c.getContext('2d'), t = new THREE.CanvasTexture(c);
    const m = new THREE.MeshBasicMaterial({ map: t, toneMapped: false });
    const out = [];
    for (let i = 0; i < faces; i++) {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
      const a = ry + i * TAU2 / faces;
      p.position.set(x + Math.sin(a) * w * .5 / Math.tan(Math.PI / faces), y, z + Math.cos(a) * w * .5 / Math.tan(Math.PI / faces));
      p.rotation.y = a;
      KIT.scene().add(p); KIT.meshes.push(p); out.push(p);
    }
    KIT.box(KIT.mat(0x111111), w * 1.6, h * 1.05, w * 1.6, x, y, z);
    const draw = (title, line1, line2, accent) => {
      g.fillStyle = '#05060a'; g.fillRect(0, 0, 512, 256);
      g.fillStyle = accent || '#d8261f'; g.fillRect(0, 0, 512, 10);
      g.fillStyle = '#fff'; g.textAlign = 'center';
      g.font = '900 54px system-ui,sans-serif'; g.fillText(title, 256, 92);
      g.font = '700 38px system-ui,sans-serif'; g.fillStyle = '#e8e8e8'; g.fillText(line1 || '', 256, 160);
      g.font = '600 30px system-ui,sans-serif'; g.fillStyle = '#9aa3ad'; g.fillText(line2 || '', 256, 214);
      t.needsUpdate = true;
    };
    draw('BLACKTOP KNUCKLES', 'FIGHT NIGHT', '');
    return { draw };
  }
  // red and blue corner stools, judges' tables with monitors and chairs
  function stool(KIT, color, x, y, z) {
    const m = KIT.mat(color, { roughness: .5 });
    KIT.add(new THREE.CylinderGeometry(.2, .2, .05, 16), m, KIT.place(x, y + .45, z), true);
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + .78; KIT.add(new THREE.CylinderGeometry(.018, .018, .45, 6), m, KIT.place(x + Math.cos(a) * .15, y + .225, z + Math.sin(a) * .15, Math.sin(a) * .15, 0, -Math.cos(a) * .15), true); }
  }
  function judgeTable(KIT, x, z, ry) {
    const black = KIT.mat(0x0e0e10, { roughness: .8 }), screenM = KIT.mat(0x3a6db0, { roughness: .3, emissive: 0x1a2f55 }), metal = KIT.mat(0x8a8f96, { metalness: .7, roughness: .4 });
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry;
    const part = (geo, m, px, py, pz, rx) => { const o = new THREE.Mesh(geo, m); o.position.set(px, py, pz); if (rx) o.rotation.x = rx; o.castShadow = true; g.add(o); return o; };
    part(new THREE.BoxGeometry(2.2, .05, .8), black, 0, .76, 0);
    part(new THREE.BoxGeometry(2.2, .74, .02), black, 0, .38, .39);
    for (const s of [-1, 1]) { part(new THREE.BoxGeometry(.32, .22, .02), screenM, s * .5, .9, 0, -.25); part(new THREE.CylinderGeometry(.01, .01, .3, 6), metal, s * .2, .92, .12, -.6); }
    for (const s of [-1, 0, 1]) { part(new THREE.BoxGeometry(.42, .05, .42), KIT.mat(0x1b2a4a), s * .65, .46, -.55); part(new THREE.BoxGeometry(.42, .45, .04), KIT.mat(0x1b2a4a), s * .65, .7, -.76); }
    KIT.scene().add(g); KIT.meshes.push(g);
    // a seated judge at the middle chair
    const shirt = KIT.mat(0x111216), skin = KIT.mat(0xd8a77f);
    part(new THREE.CylinderGeometry(.17, .2, .55, 8), shirt, 0, .78, -.55);
    part(new THREE.SphereGeometry(.11, 10, 8), skin, 0, 1.17, -.55);
  }

  /* ---------- OCTAGON ---------- */
  const OCT = { R: 4.4, H: .8, FH: 1.75 };   // inner radius to the fence (flat side), platform height, fence height
  function octagon(KIT) {
    const { mat, box, solid, add, place, flush } = KIT;
    const r = OCT.R, H = OCT.H, FH = OCT.FH, cheer = { v: 0 };
    KIT.sky(0x050608, 0x0b0d12, 0x14161b);
    const floorM = mat(0x1a1b1f, { roughness: .9 });
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), floorM); fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true;
    KIT.scene().add(fl); KIT.meshes.push(fl); ENV.push(fl);
    // the platform: an octagonal prism, black apron, metal grate trim
    const rc = r / Math.cos(Math.PI / 8);              // corner radius
    const apron = mat(0x101113, { roughness: .7 }), grate = mat(0x6e7378, { metalness: .8, roughness: .45 });
    const plat = new THREE.CylinderGeometry(rc + 1.2, rc + 1.25, H, 8, 1); plat.rotateY(Math.PI / 8); plat.translate(0, H / 2, 0);
    add(plat, apron, null, true);
    const trim = new THREE.CylinderGeometry(rc + 1.22, rc + 1.22, .05, 8, 1, true); trim.rotateY(Math.PI / 8); trim.translate(0, H - .02, 0);
    add(trim, grate, null, false);
    // the canvas with its markings: brand ring, centre logo, corner colours
    const cv = canvasMat((g, w, h) => {
      g.fillStyle = '#cfd0d2'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(0,0,0,${R() * .02})`; g.fillRect(R() * w, R() * h, 3, 3); }
      const oct = (rr, lw, col) => { g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); for (let i = 0; i <= 8; i++) { const a = Math.PI / 8 + i * Math.PI / 4; g.lineTo(w / 2 + Math.cos(a) * rr, h / 2 + Math.sin(a) * rr); } g.stroke(); };
      oct(300, 10, '#2b2d33'); oct(170, 6, '#3a3c42');
      g.fillStyle = '#c8c9cc'; g.font = '900 64px system-ui'; g.textAlign = 'center'; g.fillText('BLACKTOP', w / 2, h / 2 - 6); g.fillText('KNUCKLES', w / 2, h / 2 + 58);
      g.fillStyle = '#c0282a'; g.fillRect(w / 2 - 380, h / 2 - 12, 26, 26); g.fillStyle = '#2350b8'; g.fillRect(w / 2 + 354, h / 2 - 12, 26, 26);
    });
    const top = new THREE.CircleGeometry(rc + .05, 8); top.rotateZ(Math.PI / 8); top.rotateX(-Math.PI / 2); top.translate(0, H + .003, 0);
    { const uv = top.attributes.uv, p = top.attributes.position; for (let i = 0; i < p.count; i++) uv.setXY(i, .5 + p.getX(i) / (rc * 2.1), .5 - p.getZ(i) / (rc * 2.1)); }
    const topM = new THREE.Mesh(top, cv); topM.receiveShadow = true; KIT.scene().add(topM); KIT.meshes.push(topM); ENV.push(topM);
    // physics for the platform: walkable top (three boxes cover the octagon), one solid body
    for (const [w, d] of [[rc * 2, r * 2 * Math.tan(Math.PI / 8) * 2.4], [r * 2, r * 2], [r * 2 * Math.tan(Math.PI / 8) * 2.4, rc * 2]]) solid(-w / 2, w / 2, -d / 2, d / 2, 0, H);
    // steps up to the gate on the south side (+z)
    for (let s = 0; s < 3; s++) { box(grate, 1.1, .27 * (s + 1), .4, 0, .135 * (s + 1), rc + 1.25 + .2 + (2 - s) * .4, { solid: true }); solid(-.55, .55, rc + 1.25 + (2 - s) * .4, rc + 1.25 + (3 - s) * .4, 0, .27 * (s + 1)); }
    // the fence: eight panels between padded posts. Each panel is its own collider; the posts overlap them, so no gaps
    const post = mat(0x0b0b0c, { roughness: .6 }), pad = mat(0x141416, { roughness: .55 }), blue = mat(0x2350b8, { roughness: .5 }), red = mat(0xc0282a, { roughness: .5 });
    const chainM = new THREE.MeshStandardMaterial({ map: chainTex(), transparent: true, alphaTest: .35, side: THREE.DoubleSide, roughness: .5, metalness: .4 });
    const side = 2 * r * Math.tan(Math.PI / 8);
    const panels = [];
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4, cx = Math.sin(a) * r, cz = Math.cos(a) * r;
      const gate = i === 0;
      // chain-link panel (the gate's own panel is built further down, on its hinge)
      if (!gate) {
        const pg = new THREE.PlaneGeometry(side, FH - .12, 1, 1);
        const uv = pg.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * side / .075, uv.getY(k) * (FH - .12) / .075);
        const pm = new THREE.Mesh(pg, chainM); pm.position.set(cx, H + (FH - .12) / 2 + .06, cz); pm.rotation.y = a;
        KIT.scene().add(pm); KIT.meshes.push(pm); panels.push({ m: pm, a, cx, cz, v: 0, d: 0 });
        // rails: bottom, top pad
        box(pad, side, .2, .22, cx + Math.sin(a) * .04, H + FH - .02, cz + Math.cos(a) * .04, { ry: a });
        box(post, side, .06, .05, cx, H + .05, cz, { ry: a });
      }
      // collider: a thick slab just outside the fence line
      const body = new CANNON.Body({ mass: 0, material: GROUNDM });
      body.addShape(new CANNON.Box(new CV(side / 2 + .12, (FH + .3) / 2, .12)));
      body.position.set(cx + Math.sin(a) * .12, H + (FH + .3) / 2, cz + Math.cos(a) * .12);
      body.quaternion.setFromAxisAngle(new CV(0, 1, 0), a);
      if (!gate) { world.addBody(body); KIT.bodies.push(body); }
      // walking: the fence line as an obstacle for the player and the Pushes (outer side too, so nobody climbs in)
      if (!gate) {
        const ex = Math.cos(a) * side / 2, ez = -Math.sin(a) * side / 2, ox = Math.sin(a) * .15, oz = Math.cos(a) * .15;
        for (let k = 0; k <= 6; k++) { const t = k / 6 - .5, px = cx + ex * 2 * t + ox, pz = cz + ez * 2 * t + oz; OB.push({ x0: px - .2, x1: px + .2, z0: pz - .2, z1: pz + .2, top: H + FH }); }
      }
      // a padded post at every corner, with blue and red corner pads on two of them
      const pa = a + Math.PI / 8, px = Math.sin(pa) * rc, pz = Math.cos(pa) * rc;
      add(new THREE.CylinderGeometry(.11, .11, FH + .05, 12), post, place(px, H + FH / 2, pz), true);
      add(new THREE.CylinderGeometry(.16, .16, FH - .45, 12), i === 2 ? blue : i === 6 ? red : pad, place(px * .985, H + (FH - .45) / 2 + .3, pz * .985), true);
      const pb = new CANNON.Body({ mass: 0, material: GROUNDM }); pb.addShape(new CANNON.Cylinder(.16, .16, FH, 10));
      pb.quaternion.setFromAxisAngle(new CV(1, 0, 0), -Math.PI / 2); pb.position.set(px, H + FH / 2, pz); world.addBody(pb); KIT.bodies.push(pb);
    }
    // the gate: a panel on a hinge at the south-west post. Latched shut during a match, free in the sandbox
    const gA = 0, gx = Math.sin(gA) * r, gz = Math.cos(gA) * r, hingeA = gA - Math.PI / 8;
    const hx = Math.sin(hingeA) * rc, hz = Math.cos(hingeA) * rc;
    const gateG = new THREE.Group();
    { const pg = new THREE.PlaneGeometry(side, FH - .12), uv = pg.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * side / .075, uv.getY(k) * (FH - .12) / .075);
      const pm = new THREE.Mesh(pg, chainM); pm.position.set(side / 2, 0, 0); gateG.add(pm);
      for (const [y, hh] of [[FH / 2 - .02, .2], [-FH / 2 + .1, .06]]) { const rail = new THREE.Mesh(new THREE.BoxGeometry(side, hh, .2), pad); rail.position.set(side / 2, y, 0); rail.castShadow = true; gateG.add(rail); }
      const frame = new THREE.Mesh(new THREE.BoxGeometry(.06, FH - .1, .06), post); frame.position.set(side - .03, 0, 0); gateG.add(frame);
      const handle = new THREE.Mesh(new THREE.BoxGeometry(.04, .25, .08), mat(0x8a8f96, { metalness: .8 })); handle.position.set(side - .12, 0, .1); gateG.add(handle); }
    KIT.scene().add(gateG); KIT.meshes.push(gateG);
    const gateB = new CANNON.Body({ mass: 14, material: GROUNDM, angularDamping: .6, linearDamping: .3 });
    gateB.addShape(new CANNON.Box(new CV(side / 2, (FH - .1) / 2, .06)), new CV(side / 2, 0, 0));
    gateB.position.set(hx, H + FH / 2 + .02, hz);
    gateB.quaternion.setFromAxisAngle(new CV(0, 1, 0), gA);
    // the gate swings past the static cage parts it touches at the hinge; it still hits Pushes and loose things
    gateB.collisionFilterGroup = 8; gateB.collisionFilterMask = -1 ^ 1;
    world.addBody(gateB); KIT.bodies.push(gateB);
    const anchor = new CANNON.Body({ mass: 0 }); anchor.position.copy(gateB.position); world.addBody(anchor); KIT.bodies.push(anchor);
    const hinge = new CANNON.HingeConstraint(anchor, gateB, { pivotA: new CV(0, 0, 0), axisA: new CV(0, 1, 0), pivotB: new CV(0, 0, 0), axisB: new CV(0, 1, 0) });
    world.addConstraint(hinge);
    const gateOB = { x0: Math.min(hx, hx + Math.cos(gA) * side) - .2, x1: Math.max(hx, hx + Math.cos(gA) * side) + .2, z0: Math.min(hz, hz - Math.sin(gA) * side) - .2, z1: Math.max(hz, hz - Math.sin(gA) * side) + .2, top: H + FH };
    let latched = true;
    const Q0 = new CANNON.Quaternion(); Q0.setFromAxisAngle(new CV(0, 1, 0), gA);
    const setLatch = on => { latched = on; const i = OB.indexOf(gateOB); if (on && i < 0) OB.push(gateOB); if (!on && i >= 0) OB.splice(i, 1); };
    setLatch(true);
    // corners and furniture outside the cage
    stool(KIT, 0xc0282a, Math.sin(-Math.PI * .75) * (rc + .7), H, Math.cos(-Math.PI * .75) * (rc + .7));
    stool(KIT, 0x2350b8, Math.sin(Math.PI * .75) * (rc + .7), H, Math.cos(Math.PI * .75) * (rc + .7));
    judgeTable(KIT, -(rc + 3.2), 0, Math.PI / 2); judgeTable(KIT, rc + 3.2, 0, -Math.PI / 2); judgeTable(KIT, 0, -(rc + 3.2), 0);
    // barriers, stands and crowd
    const barrier = mat(0x0c0c0e, { roughness: .8 });
    for (let i = 0; i < 24; i++) { const a = i / 24 * TAU2; box(barrier, 2.1, 1, .08, Math.sin(a) * (rc + 5.3), .5, Math.cos(a) * (rc + 5.3), { ry: a }); }
    const standM = mat(0x23252b, { roughness: .95 });
    const rows = stands(KIT, 'circle', rc + 6, rc + 16, 9, standM);
    const ringRows = rows.map((rw, t) => ({ n: Math.round(rw.r * 4.2), at: (u, k) => { const a = u * TAU2 + t * .13; return { x: Math.sin(a) * rw.r, y: rw.y, z: Math.cos(a) * rw.r }; } }));
    // floor seats near the cage
    ringRows.unshift({ n: 70, at: (u) => { const a = u * TAU2; return { x: Math.sin(a) * (rc + 4.4), y: 0, z: Math.cos(a) * (rc + 4.4) }; } });
    const cr = crowd(KIT, ringRows, cheer);
    const lights = rig(KIT, rc + .6, 7.2, false);
    const scr = screen(KIT, 3.2, 1.8, 0, 9.4, 0, 0, 4);
    flush();
    const tick = dt => {
      cr.tick(dt);
      // the gate swings free in the sandbox, and is held shut during a match
      if (latched) { gateB.quaternion.copy(Q0); gateB.angularVelocity.set(0, 0, 0); gateB.velocity.set(0, 0, 0); }
      gateG.position.set(gateB.position.x, gateB.position.y, gateB.position.z);
      gateG.quaternion.set(gateB.quaternion.x, gateB.quaternion.y, gateB.quaternion.z, gateB.quaternion.w);
      // the fence gives a little where a body hits it and springs back
      for (const p of panels) {
        p.v += (-p.d * 90 - p.v * 9) * dt; p.d += p.v * dt;
        p.m.position.set(p.cx + Math.sin(p.a) * p.d, p.m.position.y, p.cz + Math.cos(p.a) * p.d);
      }
    };
    const hitFence = (x, z, speed) => {
      let best = null, bd = 9;
      for (const p of panels) { const d = Math.hypot(p.cx - x, p.cz - z); if (d < bd) { bd = d; best = p; } }
      if (best && bd < 1.6) { best.v += Math.min(1.2, speed * .12); cheer.v = Math.min(1, cheer.v + .2); try { SFXR.play('gthud', new V3(x, H + .9, z), { g: Math.min(1, speed * .12) }); } catch (e) { } }
    };
    return {
      bounds: [-(rc + 15), rc + 15, -(rc + 15), rc + 15],
      fog: [0x07080b, 22, 60], sun: [0xffffff, .25, [4, 22, 6]], hemi: [0x8a93a3, 0x101114, .38], bg: 0x06070a,
      zones: { 1: { x: -2, z: 0, w: 1, d: 2, face: Math.PI / 2 }, 2: { x: 2, z: 0, w: 1, d: 2, face: -Math.PI / 2 } },
      spawns: { 0: { x: 0, z: 2.6, yaw: 0 }, 1: { x: -2.4, z: 0, yaw: -Math.PI / 2 }, 2: { x: 2.4, z: 0, yaw: Math.PI / 2 } },
      tick, dispose: () => { world.removeConstraint(hinge); },
      arena: { kind: 'octagon', H, R: r, rc, cheer, screen: scr, lights, setLatch, get latched() { return latched; }, hitFence, inside: (x, z) => Math.hypot(x, z) < r - .25, centre: { x: 0, z: 0 } }
    };
  }

  /* ---------- BOXING RING ---------- */
  const RING = { S: 3.05, H: 1.0, ropes: [.45, .8, 1.15, 1.5] };   // half of the inside width (6.1 m ring), height, rope heights
  const ROPE = { stiffness: 140, damping: 9, maxBend: .32 };       // settings: scripts/fight-modes.js can change these
  function boxing(KIT, gym) {
    const { mat, box, solid, add, place, flush } = KIT;
    const S = RING.S, H = RING.H, cheer = { v: 0 };
    KIT.sky(0x050608, 0x0c0e13, 0x15171c);
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), mat(0x2a2b2f, { roughness: .85 })); fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true;
    KIT.scene().add(fl); KIT.meshes.push(fl); ENV.push(fl);
    // platform with the white skirt (apron), canvas on top
    const skirt = new THREE.MeshStandardMaterial({ map: canvasTex(512, 128, (g, w, h) => { g.fillStyle = '#e6e2da'; g.fillRect(0, 0, w, h); for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(0,0,0,.05)'; g.fillRect(i * 13 + R() * 6, 0, 3, h); } g.fillStyle = '#b8b2a8'; g.fillRect(0, 0, w, 6); }, [4, 1]), roughness: .95 });
    const E = S + .65;                                    // the apron reaches past the ropes
    box(skirt, E * 2, H, E * 2, 0, H / 2, 0, { solid: true });
    solid(-E, E, -E, E, 0, H);
    const cv = canvasMat((g, w, h) => {
      g.fillStyle = '#d6d2ca'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 12000; i++) { g.fillStyle = `rgba(80,70,60,${R() * .03})`; g.fillRect(R() * w, R() * h, 4, 2); }
      g.strokeStyle = 'rgba(0,0,0,.06)'; g.lineWidth = 3; for (let i = 1; i < 6; i++) { g.beginPath(); g.moveTo(i * w / 6, 0); g.lineTo(i * w / 6, h); g.stroke(); }
      g.fillStyle = 'rgba(30,30,34,.16)'; g.font = '900 86px system-ui'; g.textAlign = 'center'; g.fillText('BLACKTOP', w / 2, h / 2 - 10); g.fillText('KNUCKLES', w / 2, h / 2 + 76);
    });
    const topG = new THREE.PlaneGeometry(E * 2 - .02, E * 2 - .02); topG.rotateX(-Math.PI / 2); topG.translate(0, H + .004, 0);
    const topM = new THREE.Mesh(topG, cv); topM.receiveShadow = true; KIT.scene().add(topM); KIT.meshes.push(topM); ENV.push(topM);
    // corner posts: red (north-west), blue (south-east), two white neutral ones, with turnbuckle pads
    const C = S + .12, postH = RING.ropes[3] + .22;
    const cols = { nw: 0xc0282a, se: 0x2350b8, ne: 0xeeeeee, sw: 0xeeeeee };
    for (const [k, sx, sz] of [['nw', -1, -1], ['ne', 1, -1], ['se', 1, 1], ['sw', -1, 1]]) {
      const m = mat(cols[k], { roughness: .45 });
      add(new THREE.CylinderGeometry(.075, .075, postH, 14), m, place(sx * C, H + postH / 2, sz * C), true);
      // turnbuckle pads: one long pad on the coloured corners, little cushions on the rope ends on the white ones
      if (k === 'nw' || k === 'se') box(mat(cols[k], { roughness: .55 }), .26, RING.ropes[3] - RING.ropes[0] + .26, .26, sx * (C - .14), H + (RING.ropes[0] + RING.ropes[3]) / 2, sz * (C - .14), { ry: Math.PI / 4 });
      else for (const ry of RING.ropes) box(mat(0xeeeeee, { roughness: .6 }), .18, .12, .18, sx * (C - .1), H + ry, sz * (C - .1), { ry: Math.PI / 4 });
      const pb = new CANNON.Body({ mass: 0, material: GROUNDM }); pb.addShape(new CANNON.Box(new CV(.2, postH / 2, .2)));
      pb.position.set(sx * C, H + postH / 2, sz * C); world.addBody(pb); KIT.bodies.push(pb);
    }
    // ropes: four per side; each is a spring that bends where a body leans into it and springs back
    const ropeM = mat(0xf2f2f2, { roughness: .5 }), tieM = mat(0x111111, { roughness: .7 });
    const SEG = 16, ropes = [];
    const sides = [[0, -1], [1, 0], [0, 1], [-1, 0]];
    for (const [nx, nz] of sides) {
      for (const ry of RING.ropes) {
        const pts = []; for (let i = 0; i <= SEG; i++) pts.push({ o: 0, v: 0 });
        const geo = new THREE.TubeGeometry(new THREE.LineCurve3(new V3(), new V3(1, 0, 0)), SEG, .028, 6, false);
        const m = new THREE.Mesh(geo, ropeM); m.castShadow = true; KIT.scene().add(m); KIT.meshes.push(m);
        ropes.push({ nx, nz, y: H + ry, pts, m, geo });
      }
      // black ties holding the ropes together, three per side
      for (const t of [-.5, 0, .5]) {
        const x = nz ? t * S * 2 * .8 : nx * (S + .02), z = nx ? t * S * 2 * .8 : nz * (S + .02);
        box(tieM, nz ? .05 : .03, RING.ropes[3] - RING.ropes[0] + .06, nz ? .03 : .05, x, H + (RING.ropes[0] + RING.ropes[3]) / 2, z);
      }
      // collider: a slab behind the rope line; bodies that lean on it push the rope out
      const body = new CANNON.Body({ mass: 0, material: GROUNDM });
      body.addShape(new CANNON.Box(new CV(nz ? S + .1 : .1, (RING.ropes[3] + .1) / 2, nx ? S + .1 : .1)));
      body.position.set(nx * (S + .22), H + (RING.ropes[3] + .1) / 2 + .1, nz * (S + .22));
      world.addBody(body); KIT.bodies.push(body);
      for (let k = 0; k <= 8; k++) { const t = k / 8 - .5, px = nz ? t * 2 * S : nx * (S + .2), pz = nx ? t * 2 * S : nz * (S + .2); OB.push({ x0: px - .2, x1: px + .2, z0: pz - .2, z1: pz + .2, top: H + RING.ropes[3] + .1 }); }
    }
    const P0 = new V3(), P1 = new V3(), TMP = new V3();
    function rebuildRope(r) {
      const L = 2 * C, pos = r.geo.attributes.position;
      // tube rebuilt along the bent path (cheap: 16 segments x 6 sides)
      const path = new THREE.CatmullRomCurve3(r.pts.map((p, i) => {
        const t = i / SEG - .5;
        const x = r.nz ? t * L : r.nx * C, z = r.nx ? t * L : r.nz * C;
        return new V3(x + r.nx * p.o, r.y - Math.abs(p.o) * .25, z + r.nz * p.o);
      }));
      const g2 = new THREE.TubeGeometry(path, SEG, .028, 6, false);
      r.m.geometry.dispose(); r.m.geometry = g2; r.geo = g2;
    }
    ropes.forEach(rebuildRope);
    // judges, stools, steps, buckets
    stool(KIT, 0xc0282a, -C - .5, H, -C + .3); stool(KIT, 0x2350b8, C + .5, H, C - .3); stool(KIT, 0xeeeeee, -C - .5, H, C - .3);
    const alu = mat(0xb9bdc3, { metalness: .85, roughness: .35 });
    for (const [sx, sz] of [[-1, 1], [1, -1]]) for (let s = 0; s < 3; s++) box(alu, .9, .33 * (s + 1), .38, sx * (E + .2 + (2 - s) * .38), .165 * (s + 1), sz * (E - .6), { solid: true, ry: Math.PI / 2 });
    for (const [x, z] of [[-E - .3, E - 1.4], [E + .3, -E + 1.4]]) add(new THREE.CylinderGeometry(.16, .13, .32, 12), mat(0x9a9ea4, { metalness: .6 }), place(x, .16, z), true);
    if (!gym) { judgeTable(KIT, 0, E + 2.2, Math.PI); judgeTable(KIT, -E - 2.2, 0, Math.PI / 2); judgeTable(KIT, E + 2.2, 0, -Math.PI / 2); }
    // the gym gets heavy bags instead of a crowd
    let bags = [];
    if (gym) {
      bags = heavyBags(KIT, [[-E - 2.6, -2], [-E - 2.6, 1.2], [E + 2.6, -2], [E + 2.6, 1.2]]);
      for (const sx of [-1, 1]) { const l = new THREE.PointLight(0xfff0dc, .9, 9, 1.5); l.position.set(sx * (E + 2.6), 3.2, -.4); KIT.scene().add(l); KIT.meshes.push(l); }
    }
    const standM = mat(0x23252b, { roughness: .95 });
    let cr = { tick() { } };
    if (!gym) {
      const rows = stands(KIT, 'square', E + 5, E + 14, 8, standM);
      const rr = rows.map(rw => ({ n: Math.round(rw.r * 2 * 4 * 1.9), at: (u) => { const L = rw.r * 2 + 1.2, per = u * 4, sd = per | 0, t = per - sd - .5; const xs = [[t * L, -rw.r - .6], [rw.r + .6, t * L], [-t * L, rw.r + .6], [-rw.r - .6, -t * L]][sd]; return { x: xs[0], y: rw.y, z: xs[1] }; } }));
      rr.unshift({ n: 60, at: (u) => { const L = (E + 3.6) * 2, per = u * 4, sd = per | 0, t = per - sd - .5; const xs = [[t * L, -E - 3.6], [E + 3.6, t * L], [-t * L, E + 3.6], [-E - 3.6, -t * L]][sd]; return { x: xs[0], y: 0, z: xs[1] }; } });
      cr = crowd(KIT, rr, cheer);
    }
    const lights = rig(KIT, E + .4, 6.6, true);
    const scr = gym ? null : screen(KIT, 3, 1.7, 0, 9, 0, 0, 4);
    let board = null;
    if (gym) {
      const c = mkCanvas(512, 320), g = c.getContext('2d'), t = new THREE.CanvasTexture(c);
      const p = new THREE.Mesh(new THREE.PlaneGeometry(3, 1.9), new THREE.MeshBasicMaterial({ map: t, toneMapped: false }));
      p.position.set(0, 2.9, -E - 5.9); KIT.scene().add(p); KIT.meshes.push(p);
      box(mat(0x2a2b2f), 3.2, 2.1, .1, 0, 2.9, -E - 6);
      box(mat(0x3a3c42), 30, 6, .3, 0, 3, -E - 6.2, { solid: true });
      board = (n, kg, best) => {
        g.fillStyle = '#07080b'; g.fillRect(0, 0, 512, 320); g.fillStyle = '#d8261f'; g.fillRect(0, 0, 512, 10);
        g.fillStyle = '#fff'; g.font = '900 40px system-ui'; g.fillText('TRAINING', 26, 62);
        g.font = '700 34px system-ui'; g.fillStyle = '#ddd';
        g.fillText('Punches  ' + n, 26, 140); g.fillText('Last  ' + kg + ' kg', 26, 200); g.fillText('Best  ' + best + ' kg', 26, 260);
        t.needsUpdate = true;
      };
      board(0, 0, 0);
    }
    flush();
    const tick = dt => {
      cr.tick(dt);
      // ropes: spring back, and give where a body part presses on them
      for (const r of ropes) {
        let moved = false;
        for (let i = 1; i < SEG; i++) {
          const p = r.pts[i];
          const t = i / SEG - .5, x = r.nz ? t * 2 * C : r.nx * C, z = r.nx ? t * 2 * C : r.nz * C;
          let push = 0;
          for (const d of DOLLS) {
            if (d.crowd) continue;
            for (const k in d.P) {
              const b = d.P[k].b, by = b.position.y;
              if (Math.abs(by - r.y) > .22) continue;
              const out = r.nx ? b.position.x * r.nx : b.position.z * r.nz, along = r.nx ? b.position.z - z : b.position.x - x;
              if (Math.abs(along) > .35) continue;
              const pen = out - (C - .12);
              if (pen > push) push = pen;
            }
          }
          // the player too
          { const out = r.nx ? PL.x * r.nx : PL.z * r.nz, along = r.nx ? PL.z - z : PL.x - x, feet = PL.feet || 0;
            if (Math.abs(along) < .4 && r.y > feet + .3 && r.y < feet + 1.6) push = Math.max(push, out - (C - .3)); }
          const target = clamp(push, 0, ROPE.maxBend);
          // the rope is pushed out to the body; otherwise it springs back
          p.v += ((target > p.o ? (target - p.o) * ROPE.stiffness * 2 : -p.o * ROPE.stiffness) - p.v * ROPE.damping) * dt;
          p.o = clamp(p.o + p.v * dt, -.06, ROPE.maxBend);
          if (Math.abs(p.v) > .002 || Math.abs(p.o) > .002) moved = true;
        }
        // neighbours pull on each other so the rope bends in one smooth curve
        for (let it = 0; it < 2; it++) for (let i = 1; i < SEG; i++) r.pts[i].o += ((r.pts[i - 1].o + r.pts[i + 1].o) / 2 - r.pts[i].o) * .35;
        if (moved) rebuildRope(r);
      }
      for (const b of bags) b.tick(dt);
    };
    return {
      bounds: [-(E + 14), E + 14, -(E + 14), E + 14],
      fog: [0x07080b, 22, 60], sun: [0xfff4e6, .25, [4, 22, 6]], hemi: [0x9a958a, 0x15130f, .4], bg: 0x06070a,
      zones: { 1: { x: -1.6, z: -1.6, w: 1, d: 1, face: Math.PI * .75 }, 2: { x: 1.6, z: 1.6, w: 1, d: 1, face: -Math.PI / 4 } },
      spawns: { 0: { x: 0, z: gym ? E + 2.4 : 1.8, yaw: 0 }, 1: { x: -1.8, z: -1.8, yaw: Math.PI * .75 }, 2: { x: 1.8, z: 1.8, yaw: -Math.PI / 4 } },
      tick,
      arena: { kind: gym ? 'gym' : 'ring', H, S, E, cheer, screen: scr, lights, ROPE, bags, board, inside: (x, z) => Math.abs(x) < S - .2 && Math.abs(z) < S - .2, centre: { x: 0, z: 0 } }
    };
  }
  // heavy bags: a body on a distance constraint from a ceiling hook, so it swings; punches are measured from its
  // collisions with your hands (VR) or from your strike (screen)
  function heavyBags(KIT, spots) {
    const leather = new THREE.MeshStandardMaterial({ map: canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#1b1c20'; g.fillRect(0, 0, w, h); for (let i = 0; i < 800; i++) { g.fillStyle = `rgba(255,255,255,${R() * .03})`; g.fillRect(R() * w, R() * h, 2, 2); } g.fillStyle = '#c0282a'; g.fillRect(0, h * .45, w, h * .1); g.fillStyle = '#e9e9e9'; g.font = '900 30px system-ui'; g.fillText('BK', w * .4, h * .53); }), roughness: .55 });
    const chainM = KIT.mat(0x9a9ea4, { metalness: .9, roughness: .3 });
    const out = [];
    for (const [x, z] of spots) {
      const top = 2.45, L = 1.2, r = .19, CH = .3;   // hook height, bag length, radius, chain: the bag hangs from 0.95 m to 2.15 m
      const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, L, 18), leather); m.castShadow = true;
      const capT = new THREE.Mesh(new THREE.CylinderGeometry(r * .9, r, .06, 18), KIT.mat(0x111111)); capT.position.y = L / 2; m.add(capT);
      KIT.scene().add(m); KIT.meshes.push(m);
      const chain = new THREE.Mesh(new THREE.CylinderGeometry(.012, .012, 1, 6), chainM); KIT.scene().add(chain); KIT.meshes.push(chain);
      KIT.box(KIT.mat(0x3a3c42), .5, .12, .5, x, top + .06, z);
      KIT.box(KIT.mat(0x3a3c42), .12, 3.6 - top, .12, x, (top + 3.6) / 2, z);
      const b = new CANNON.Body({ mass: 30, linearDamping: .35, angularDamping: .6 });
      b.addShape(new CANNON.Cylinder(r, r, L, 12), new CV(0, 0, 0), new CANNON.Quaternion().setFromAxisAngle(new CV(1, 0, 0), -Math.PI / 2));
      b.position.set(x, top - CH - L / 2, z);
      world.addBody(b); KIT.bodies.push(b);
      const hook = new CANNON.Body({ mass: 0 }); hook.position.set(x, top, z); world.addBody(hook); KIT.bodies.push(hook);
      const con = new CANNON.PointToPointConstraint(hook, new CV(0, 0, 0), b, new CV(0, L / 2 + CH, 0));
      world.addConstraint(con);
      const bag = { b, m, hook, last: 0, n: 0, best: 0, hits: 0, onHit: null };
      b.addEventListener('collide', e => {
        const v = Math.abs(e.contact.getImpactVelocityAlongNormal());
        if (v < 1.2 || bag.cool > 0) return;
        bag.cool = .12;
        bag.hit(v * 8);
      });
      bag.cool = 0;
      bag.hit = kg => { kg = Math.round(kg); bag.n++; bag.last = kg; bag.best = Math.max(bag.best, kg); if (bag.onHit) bag.onHit(bag); try { SFXR.play('punch', m.position, { g: clamp(kg / 300, .2, .9) }); } catch (e) { } };
      bag.tick = dt => {
        bag.cool -= dt;
        m.position.set(b.position.x, b.position.y, b.position.z); m.quaternion.set(b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w);
        const tp = new V3(0, L / 2, 0).applyQuaternion(m.quaternion).add(m.position), hk = new V3(x, top, z);
        chain.position.copy(tp).add(hk).multiplyScalar(.5); chain.scale.set(1, tp.distanceTo(hk), 1);
        chain.quaternion.setFromUnitVectors(new V3(0, 1, 0), hk.clone().sub(tp).normalize());
      };
      bag.dispose = () => world.removeConstraint(con);
      out.push(bag);
    }
    return out;
  }

  WORLD.addMap('Octagon', octagon);
  WORLD.addMap('Boxing Ring', KIT => boxing(KIT, false));
  WORLD.addMap('Training Gym', KIT => { const m = boxing(KIT, true); const d0 = m.dispose; m.dispose = () => { for (const b of m.arena.bags) b.dispose(); if (d0) d0(); }; return m; });
  return { OCT, RING, ROPE, get cur() { return WORLD.cur && WORLD.cur.arena; } };
})();
window.__ARENAS = ARENAS;
