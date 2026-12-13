(() => {
  const BKF_I18N = {
    ru: {
      'Backyard fight': 'Дворовая драка',
      'Boxing only': 'Только бокс',
      'Free fight (weapons)': 'Свободный бой (оружие)',
      'Exit backyard': 'Выйти со двора',
      'Push': 'Пуш',
      'Player': 'Игрок',
      'Push is down': 'Пуш сбит с ног',
      'Push got back up': 'Пуш поднялся',
      'Down': 'Сбит с ног',
      'Guarding': 'Защищается',
      'Punching': 'Бьёт',
      'Knocked out': 'Нокаутирован',
      'Aim at a mannequin': 'Наведи на Пуш',
      'Drag a mannequin': 'Тащи Пуша',
      'You were knocked out': 'Вы нокаутированы',
      'You are back up': 'Вы пришли в себя',
      'Weapons are disabled in boxing mode': 'В режиме бокса оружие отключено',
      '+ Манекен': '+ Push'
    },
    pl: {
      'Backyard fight': 'Walka na podwórku',
      'Boxing only': 'Tylko boks',
      'Free fight (weapons)': 'Wolna walka (broń)',
      'Exit backyard': 'Wyjdź z podwórka',
      'Push': 'Push',
      'Player': 'Gracz',
      'Push is down': 'Push powalony',
      'Push got back up': 'Push wstał',
      'Down': 'Powalony',
      'Guarding': 'Osłania się',
      'Punching': 'Uderza',
      'Knocked out': 'Znokautowany',
      'Aim at a mannequin': 'Wyceluj w Push',
      'Drag a mannequin': 'Przeciągnij Push',
      'You were knocked out': 'Zostałeś znokautowany',
      'You are back up': 'Odzyskałeś przytomność',
      'Weapons are disabled in boxing mode': 'Broń jest wyłączona w trybie boksu',
      '+ Манекен': '+ Push'
    },
    en: {
      '+ Манекен': '+ Push',
      'Aim at a mannequin': 'Aim at Push',
      'Drag a mannequin': 'Drag Push'
    }
  };
  const BKF_tr = tr;
  tr = function (text) {
    const table = BKF_I18N[LANG];
    return table && table[text] || BKF_tr(text);
  };

  const BKF = {
    active: false,
    boxing: true,
    push: null,
    pushPunches: 0,
    playerHealth: 100,
    playerKOUntil: 0,
    pushDown: false,
    baseEnv: null,
    baseOb: null,
    baseBodies: null,
    baseVisibility: null,
    hiddenExtras: [],
    yardMeshes: [],
    yardBodies: [],
    oldSky: null,
    hud: null,
    healthBar: null,
    pushBar: null,
    state: null
  };
  const BKF_PUNCHES_BEFORE_FULL_FORCE = 8;
  const BKF_EARLY_PUNCH_FORCE = .35;

  const BKF_originalReset = resetScene;
  const BKF_originalBluntHit = bluntHit;
  const BKF_originalThink = think;
  const BKF_originalSimStep = simStep;
  const BKF_originalFrame = frame;
  const BKF_originalTel = tel;
  const BKF_originalSetW = setW;
  const BKF_originalWhlToggle = whlToggle;
  const BKF_originalWgrid = wgrid;
  const BKF_originalWpnVrBtns = wpnVrBtns;
  const BKF_originalVrBtns = vrBtns;
  const BKF_originalVrPanel = vrPanel;
  const BKF_originalSetLang = setLang;

  function bkfYardMesh(geometry, material, x, y, z, collider) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
    ENV.push(mesh);
    BKF.yardMeshes.push(mesh);
    if (collider) {
      const body = new CANNON.Body({ mass: 0 });
      body.addShape(new CANNON.Box(new CV(
        geometry.parameters.width / 2,
        geometry.parameters.height / 2,
        geometry.parameters.depth / 2
      )));
      body.position.set(x, y, z);
      body.material = GROUNDM;
      world.addBody(body);
      BKF.yardBodies.push(body);
      OB.push({
        x0: x - geometry.parameters.width / 2,
        x1: x + geometry.parameters.width / 2,
        z0: z - geometry.parameters.depth / 2,
        z1: z + geometry.parameters.depth / 2,
        top: y + geometry.parameters.height / 2
      });
    }
    return mesh;
  }

  function bkfFence() {
    const wood = new THREE.MeshStandardMaterial({ color: 0x765033, roughness: 0.9 });
    const lightWood = new THREE.MeshStandardMaterial({ color: 0x987047, roughness: 0.88 });
    const panel = new THREE.BoxGeometry(2.15, 2.25, 0.13);
    for (let side = 0; side < 4; side++) {
      const horizontal = side < 2;
      const edge = side === 0 || side === 2 ? -12 : 12;
      for (let i = -5; i <= 5; i++) {
        const along = i * 2.18;
        const x = horizontal ? along : edge;
        const z = horizontal ? edge : along;
        const geo = horizontal
          ? panel
          : new THREE.BoxGeometry(0.13, 2.25, 2.15);
        bkfYardMesh(geo, i % 2 ? wood : lightWood, x, 1.14, z, true);
      }
    }
  }

  function bkfTree(x, z, scale) {
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x59402c, roughness: 1 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x426b3b, roughness: 1 });
    const trunk = new THREE.CylinderGeometry(0.16 * scale, 0.22 * scale, 2.2 * scale, 8);
    const foliage = new THREE.SphereGeometry(0.95 * scale, 10, 8);
    bkfYardMesh(trunk, trunkMat, x, 1.1 * scale, z, false);
    bkfYardMesh(foliage, leafMat, x, 2.55 * scale, z, false);
    const body = new CANNON.Body({ mass: 0 });
    body.addShape(new CANNON.Cylinder(0.22 * scale, 0.22 * scale, 2.2 * scale, 8));
    body.position.set(x, 1.1 * scale, z);
    body.material = GROUNDM;
    world.addBody(body);
    BKF.yardBodies.push(body);
    OB.push({ x0: x - .3 * scale, x1: x + .3 * scale, z0: z - .3 * scale, z1: z + .3 * scale, top: 2.2 * scale });
  }

  function bkfBuildYard() {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 512;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#527b3d';
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 5000; i++) {
      ctx.fillStyle = Math.random() < .5 ? 'rgba(204,224,153,.12)' : 'rgba(21,54,24,.12)';
      ctx.fillRect(Math.random() * 512, Math.random() * 512, 1 + Math.random() * 3, 1 + Math.random() * 5);
    }
    const grass = new THREE.CanvasTexture(canvas);
    grass.wrapS = grass.wrapT = THREE.RepeatWrapping;
    grass.repeat.set(8, 8);
    const lawn = new THREE.Mesh(
      new THREE.PlaneGeometry(ROOM * 2, ROOM * 2),
      new THREE.MeshStandardMaterial({ map: grass, color: 0xffffff, roughness: 1 })
    );
    lawn.rotation.x = -Math.PI / 2;
    lawn.position.y = .008;
    lawn.receiveShadow = true;
    scene.add(lawn);
    ENV.push(lawn);
    BKF.yardMeshes.push(lawn);

    bkfFence();
    bkfTree(-8.8, -8.7, 1);
    bkfTree(8.7, -8.5, .82);
    bkfTree(-9, 8.4, .75);

    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x777b72, roughness: 1 });
    for (let i = 0; i < 5; i++) {
      bkfYardMesh(new THREE.BoxGeometry(.8, .08, .55), stoneMat, -4.8 + i * 1.05, .04, 8.8, false);
    }
    scene.background = new THREE.Color(0x8bb8d1);
  }

  function bkfSaveEnvironment() {
    BKF.baseEnv = ENV.slice();
    BKF.baseOb = OB.slice();
    BKF.baseBodies = world.bodies.filter(b => b !== groundBody && b.type === CANNON.Body.STATIC);
    BKF.baseVisibility = BKF.baseEnv.map(mesh => [mesh, mesh.visible]);
    BKF.oldSky = scene.background && scene.background.clone ? scene.background.clone() : scene.background;

    for (const mesh of BKF.baseEnv) mesh.visible = false;
    for (const body of BKF.baseBodies) world.removeBody(body);
    ENV.length = 0;
    OB.length = 0;

    scene.traverse(object => {
      if (!object.isMesh || BKF.baseEnv.includes(object)) return;
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      if (materials.some(material => material === MAT.light || material && material.map === SIGN.t)) {
        BKF.hiddenExtras.push([object, object.visible]);
        object.visible = false;
      }
    });
    bkfBuildYard();
  }

  function bkfRestoreEnvironment() {
    for (const body of BKF.yardBodies) world.removeBody(body);
    const materials = new Set();
    const geometries = new Set();
    for (const mesh of BKF.yardMeshes) {
      scene.remove(mesh);
      if (mesh.geometry && !geometries.has(mesh.geometry)) {
        geometries.add(mesh.geometry);
        mesh.geometry.dispose();
      }
      const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const material of list) {
        if (material && !materials.has(material)) {
          materials.add(material);
          if (material.map) material.map.dispose();
          material.dispose();
        }
      }
    }
    BKF.yardMeshes.length = 0;
    BKF.yardBodies.length = 0;
    for (const body of BKF.baseBodies || []) world.addBody(body);
    ENV.length = 0;
    ENV.push(...(BKF.baseEnv || []));
    OB.length = 0;
    OB.push(...(BKF.baseOb || []));
    for (const [mesh, visible] of BKF.baseVisibility || []) mesh.visible = visible;
    for (const [object, visible] of BKF.hiddenExtras) object.visible = visible;
    BKF.hiddenExtras.length = 0;
    if (BKF.oldSky && scene.background && scene.background.copy) scene.background.copy(BKF.oldSky);
    else scene.background = BKF.oldSky;
    BKF.baseEnv = BKF.baseOb = BKF.baseBodies = BKF.baseVisibility = BKF.oldSky = null;
  }

  function bkfCreateHud() {
    if (BKF.hud) return;
    const root = document.createElement('div');
    root.id = 'backyardFightHud';
    root.style.cssText = 'display:none;position:fixed;top:12px;left:50%;transform:translateX(-50%);z-index:5;min-width:220px;padding:9px 13px;border-radius:10px;background:rgba(15,17,21,.82);color:#eef1f4;font:600 12px system-ui,sans-serif;pointer-events:none';
    const title = document.createElement('div');
    title.style.cssText = 'font-weight:800;text-align:center;margin-bottom:5px';
    const player = document.createElement('div');
    const push = document.createElement('div');
    const playerBar = document.createElement('div');
    const pushBar = document.createElement('div');
    for (const bar of [playerBar, pushBar]) {
      bar.style.cssText = 'height:5px;margin:3px 0 6px;background:rgba(255,255,255,.16);border-radius:4px;overflow:hidden';
      const fill = document.createElement('i');
      fill.style.cssText = 'display:block;height:100%;width:100%;background:#79c66b;transition:width .1s';
      bar.appendChild(fill);
    }
    root.append(title, player, playerBar, push, pushBar);
    document.body.appendChild(root);
    BKF.hud = root;
    BKF.healthBar = playerBar.firstChild;
    BKF.pushBar = pushBar.firstChild;
  }

  function bkfUpdateLabels() {
    if (BKF.hud) {
      const title = BKF.hud.firstChild;
      const text = tr('Backyard fight') + (BKF.active ? ' · ' + tr(BKF.boxing ? 'Boxing only' : 'Free fight (weapons)') : '');
      if (title.textContent !== text) title.textContent = text;
    }
    const label = document.getElementById('backyardModeLabel');
    if (label) label.textContent = tr('Backyard fight');
    const boxButton = document.getElementById('backyardBoxing');
    if (boxButton) boxButton.textContent = tr('Boxing only');
    const freeButton = document.getElementById('backyardFree');
    if (freeButton) freeButton.textContent = tr('Free fight (weapons)');
    const exitButton = document.getElementById('backyardExit');
    if (exitButton) exitButton.textContent = tr('Exit backyard');
    const addButton = document.getElementById('bAdd');
    if (addButton) addButton.textContent = tr('+ Манекен');
  }

  function bkfUpdateHud() {
    if (!BKF.hud || !BKF.active) return;
    const playerText = tr('Player') + ': ' + Math.ceil(BKF.playerHealth) + '%';
    const pushHealth = clamp(BKF.push && BKF.push.alive ? BKF.push.conc : 0, 0, 100);
    const pushAction = !BKF.push ? 'Down' : BKF.push.st === 'unconscious' ? 'Knocked out' : BKF.push.rag ? 'Down' : BKF.push.st === 'fightPunch' ? 'Punching' : 'Guarding';
    const pushText = tr('Push') + ': ' + Math.ceil(pushHealth) + '% · ' + tr(pushAction);
    if (BKF.hud.children[1].textContent !== playerText) BKF.hud.children[1].textContent = playerText;
    if (BKF.hud.children[3].textContent !== pushText) BKF.hud.children[3].textContent = pushText;
    const playerWidth = clamp(BKF.playerHealth, 0, 100) + '%';
    const pushWidth = clamp(pushHealth, 0, 100) + '%';
    if (BKF.healthBar.style.width !== playerWidth) BKF.healthBar.style.width = playerWidth;
    if (BKF.pushBar.style.width !== pushWidth) BKF.pushBar.style.width = pushWidth;
  }

  function bkfCreateMenu() {
    const configBox = document.querySelector('#cfg .box');
    const editButton = document.getElementById('bEdit');
    if (configBox && editButton && !document.getElementById('backyardModeRow')) {
      const row = document.createElement('div');
      row.id = 'backyardModeRow';
      row.className = 'crow';
      const label = document.createElement('label');
      label.id = 'backyardModeLabel';
      const choices = document.createElement('div');
      choices.className = 'seg';
      const boxing = document.createElement('button');
      boxing.id = 'backyardBoxing';
      boxing.className = 'btn';
      boxing.addEventListener('click', () => bkfStart(true));
      const free = document.createElement('button');
      free.id = 'backyardFree';
      free.className = 'btn';
      free.addEventListener('click', () => bkfStart(false));
      choices.append(boxing, free);
      row.append(label, choices);
      editButton.parentNode.insertBefore(row, editButton);
    }
    const tools = document.getElementById('tools');
    if (tools && !document.getElementById('backyardExit')) {
      const button = document.createElement('button');
      button.id = 'backyardExit';
      button.className = 'btn';
      button.style.display = 'none';
      button.addEventListener('click', bkfExit);
      tools.appendChild(button);
    }
    bkfCreateHud();
    bkfUpdateLabels();
  }

  function bkfFightPose(push, now) {
    const guard = Object.assign({}, POSE.stand, {
      shL: 1.05 + Math.sin(now * .006 + push.id) * .06,
      shR: 1.1 - Math.sin(now * .006 + push.id) * .06,
      abL: .48,
      abR: -.48,
      elL: 1.35,
      elR: 1.35,
      head: .16,
      lean: .08,
      hipL: .14,
      hipR: .14,
      knL: .14,
      knR: .14,
      arm: 1.5
    });
    const footwork = Math.sin(now * .012 + push.id) * clamp(push.spd / 1.4, 0, 1) * .1;
    guard.hipL += footwork;
    guard.hipR -= footwork;
    guard.knL += Math.max(0, footwork) * .7;
    guard.knR += Math.max(0, -footwork) * .7;
    POSE.fightGuard = guard;
    POSE_OF.fightGuard = 'fightGuard';

    const pose = Object.assign({}, guard);
    const attack = push.fightAttack;
    if (attack) {
      const t = attack.t;
      const extend = t < .2 ? smt(t / .2) : t < .38 ? 1 : 1 - smt((t - .38) / .24);
      const side = attack.side;
      const shoulder = side === 'L' ? 'shL' : 'shR';
      const elbow = side === 'L' ? 'elL' : 'elR';
      const abduct = side === 'L' ? 'abL' : 'abR';
      pose[shoulder] = 1.05 - extend * .72;
      pose[elbow] = 1.35 - extend * 1.2;
      pose[abduct] = (side === 'L' ? .48 : -.48) + (side === 'L' ? -.15 : .15) * extend;
      pose.lean = .08 + extend * .17;
      pose.hy = (side === 'L' ? -.12 : .12) * extend;
      pose.hipL += (side === 'L' ? .16 : -.06) * extend;
      pose.hipR += (side === 'R' ? .16 : -.06) * extend;
    }
    POSE.fightPunch = pose;
    POSE_OF.fightPunch = 'fightPunch';
  }

  function bkfFightThink(push, dt) {
    if (AIOFF || GHOST) {
      push.spd = push.vx = push.vz = 0;
      push.path = null;
      push.guard = false;
      push.st = 'fightGuard';
      return;
    }
    const target = cam.position;
    let dx = target.x - push.x;
    let dz = target.z - push.z;
    let distance = Math.hypot(dx, dz) || .001;
    const yaw = Math.atan2(dx, dz);
    let turn = Math.atan2(Math.sin(yaw - push.h), Math.cos(yaw - push.h));
    push.h += turn * Math.min(1, dt * 5);
    push.lookP = target;
    push.guard = true;
    push.fear = 0;
    push.path = null;

    const cooldown = Math.max(0, (push.fightCooldown || 0) - dt);
    push.fightCooldown = cooldown;
    if (push.fightAttack) {
      const attack = push.fightAttack;
      attack.t += dt;
      push.st = 'fightPunch';
      if (!attack.hit && attack.t >= .2 && attack.t <= .4) {
        attack.hit = true;
        if (distance < 1.8 && performance.now() >= BKF.playerKOUntil) {
          BKF.playerHealth = Math.max(0, BKF.playerHealth - 17);
          if (typeof XSH !== 'undefined') XSH.a = Math.max(XSH.a, .12);
          if (BKF.playerHealth <= 0) {
            BKF.playerKOUntil = performance.now() + 2600;
            toast('You were knocked out');
          }
        }
      }
      if (attack.t >= .64) {
        push.fightAttack = null;
        push.fightCooldown = .42 + Math.random() * .28;
      }
    } else {
      push.st = 'fightGuard';
      if (distance > 1.12) {
        const speed = clamp((distance - .85) * 1.45, .55, 1.55);
        const step = Math.min(distance - 1.05, speed * dt);
        const mx = dx / distance * step;
        const mz = dz / distance * step;
        if (!dollBlocked(push.x + mx, push.z, push.gy)) push.x += mx;
        if (!dollBlocked(push.x, push.z + mz, push.gy)) push.z += mz;
        push.spd = dt > 0 ? Math.hypot(mx, mz) / dt : 0;
        push.vx = dt > 0 ? mx / dt : 0;
        push.vz = dt > 0 ? mz / dt : 0;
      } else {
        push.spd = push.vx = push.vz = 0;
        if (cooldown <= 0) {
          push.fightAttack = { side: Math.random() < .5 ? 'L' : 'R', t: 0, hit: false };
          push.fightCooldown = .1;
        }
      }
    }
    push.gy = groundY(push.x, push.z, push.gy);
    bkfFightPose(push, performance.now());
  }

  function bkfResetFight() {
    BKF_originalReset();
    while (DOLLS.length) removeDoll(DOLLS[0]);
    PL.x = 0;
    PL.z = 8;
    PL.feet = 0;
    PL.yaw = 0;
    PL.pitch = -.04;
    const push = makeDoll(0, 1.25, 0);
    if (!push) throw new Error('Could not create backyard opponent');
    push.name = 'Push';
    push.st = 'fightGuard';
    push.guard = true;
    push.fear = 0;
    push.knowsGun = false;
    push.conc = 100;
    push.blood = 5;
    push.mus = 1;
    push.fightCooldown = 1;
    push.fightAttack = null;
    BKF.push = push;
    BKF.pushPunches = 0;
    BKF.playerHealth = 100;
    BKF.playerKOUntil = 0;
    BKF.pushDown = false;
    sel = push;
    setW(WI_HAND);
    if (VR.on) vrRecenter(0, 8, 0);
    bkfUpdateLabels();
    bkfUpdateHud();
    if (VR.on) vrPanel();
  }

  function bkfStart(boxingOnly) {
    if (!BKF.active) {
      BKF_originalReset();
      bkfSaveEnvironment();
    }
    BKF.active = true;
    BKF.boxing = !!boxingOnly;
    AIOFF = false;
    bkfResetFight();
    const exit = document.getElementById('backyardExit');
    if (exit) exit.style.display = '';
    const hud = document.getElementById('backyardFightHud');
    if (hud) hud.style.display = 'block';
    if (typeof closeCfg === 'function') closeCfg();
    bkfUpdateLabels();
    bkfUpdateHud();
    toast(BKF.boxing ? 'Boxing only' : 'Free fight (weapons)');
  }

  function bkfExit() {
    if (!BKF.active) return;
    BKF.active = false;
    BKF.push = null;
    if (document.getElementById('backyardExit')) document.getElementById('backyardExit').style.display = 'none';
    if (document.getElementById('backyardFightHud')) document.getElementById('backyardFightHud').style.display = 'none';
    bkfRestoreEnvironment();
    BKF_originalReset();
    bkfUpdateLabels();
    bkfUpdateHud();
    if (VR.on) vrPanel();
  }

  resetScene = function () {
    if (BKF.active) return bkfResetFight();
    return BKF_originalReset();
  };
  ST.fightGuard = 'Guarding';
  ST.fightPunch = 'Punching';
  bluntHit = function (d, k, P, N, V, o) {
    const fightPunch = BKF.active && d === BKF.push && o && o.kind === 'fist';
    const hitV = fightPunch && BKF.pushPunches < BKF_PUNCHES_BEFORE_FULL_FORCE
      ? V.clone().multiplyScalar(BKF_EARLY_PUNCH_FORCE)
      : V;
    const result = BKF_originalBluntHit(d, k, P, N, hitV, o);
    if (fightPunch && result) BKF.pushPunches++;
    if (BKF.active && d === BKF.push && result) {
      if (k === 'head' && fightPunch) d.conc -= Math.min(8, result.E * .4);
      d.conc = clamp(d.conc, 0, 100);
    }
    return result;
  };
  tel = function () {
    BKF_originalTel();
    if (BKF.active && sel === BKF.push) {
      const id = document.querySelector('#tel .id');
      if (id) id.textContent = tr('Push');
    }
  };
  think = function (d, dt) {
    if (BKF.active && d === BKF.push && d.alive && !d.rag && !d.hold && !d.stag && !d.fst) {
      return bkfFightThink(d, dt);
    }
    return BKF_originalThink(d, dt);
  };
  simStep = function (rdt, dt, gdt, W) {
    BKF_originalSimStep(rdt, dt, gdt, W);
    if (!BKF.active || !BKF.push || BKF.pushDown) return;
    const push = BKF.push;
    if (!push.alive || push.conc < 25 && push.rag) {
      BKF.pushDown = true;
      toast('Push is down');
    } else if (BKF.pushDown && push.alive && !push.rag && push.conc > 40) {
      BKF.pushDown = false;
      toast('Push got back up');
    }
  };
  frame = function (rdt, dt) {
    BKF_originalFrame(rdt, dt);
    if (!BKF.active) return;
    if (BKF.playerKOUntil && performance.now() >= BKF.playerKOUntil) {
      BKF.playerKOUntil = 0;
      BKF.playerHealth = 65;
      toast('You are back up');
    }
    bkfUpdateLabels();
    bkfUpdateHud();
  };
  setW = function (index) {
    if (BKF.active && BKF.boxing && index !== WI_HAND) {
      toast('Weapons are disabled in boxing mode');
      return;
    }
    return BKF_originalSetW(index);
  };
  whlToggle = function (controller) {
    if (BKF.active && BKF.boxing) {
      toast('Weapons are disabled in boxing mode');
      return;
    }
    return BKF_originalWhlToggle(controller);
  };
  wgrid = function (on) {
    const result = BKF_originalWgrid(on);
    if (BKF.active && BKF.boxing && on !== false) {
      const grid = document.getElementById('wgrid');
      if (grid) {
        Array.from(grid.children).forEach((button, index) => {
          if (index !== WI_HAND) button.remove();
        });
        grid.style.gridTemplateColumns = '1fr';
      }
    }
    return result;
  };
  wpnVrBtns = function (buttons, add) {
    if (BKF.active && BKF.boxing) {
      const width = (VPW - 46) / 2;
      add(WPN[WI_HAND].n, 18, 170, width, 50, () => {
        setW(WI_HAND);
        VR.page = 'main';
      }, () => wi === WI_HAND);
      add('Back', 28 + width, 170, width, 50, () => { VR.page = 'main'; });
      return buttons;
    }
    return BKF_originalWpnVrBtns(buttons, add);
  };
  setLang = function (language) {
    BKF_originalSetLang(language);
    bkfUpdateLabels();
    if (VR.on) vrPanel();
  };

  try {
    UIPT.yard = 'Backyard fight';
  } catch (error) {
    console.warn('Could not add the backyard page title to the VR menu', error);
  }
  vrBtns = function () {
    if (VR.page === 'yard') {
      return [
        { t: 'Boxing only', x: 18, y: 170, w: VPW - 36, h: 54, fn: () => bkfStart(true) },
        { t: 'Free fight (weapons)', x: 18, y: 236, w: VPW - 36, h: 54, fn: () => bkfStart(false) },
        { t: 'Back', x: 18, y: 302, w: VPW - 36, h: 50, fn: () => { VR.page = 'main'; } }
      ];
    }
    const buttons = BKF_originalVrBtns();
    if (VR.page === 'main') {
      buttons.push({
        t: BKF.active ? 'Exit backyard' : 'Backyard fight',
        x: 18, y: 448, w: VPW - 36, h: 44,
        fn: () => BKF.active ? bkfExit() : (VR.page = 'yard')
      });
    }
    return buttons;
  };
  vrPanel = function () {
    BKF_originalVrPanel();
    if (!VR.on || !BKF.active) return;
    const g = VP.g;
    g.font = '700 17px system-ui,-apple-system,"Segoe UI",Roboto,sans-serif';
    g.fillStyle = '#ffcdb9';
    const pushAction = !BKF.push || BKF.push.rag ? 'Down' : BKF.push.st === 'fightPunch' ? 'Punching' : 'Guarding';
    const text = tr('Push') + ': ' + Math.ceil(BKF.push && BKF.push.alive ? BKF.push.conc : 0) +
      '% · ' + tr(pushAction) + '  ·  ' + tr('Player') + ': ' + Math.ceil(BKF.playerHealth) + '%';
    g.fillText(text, 24, VPH - 24);
    VP.tex.needsUpdate = true;
  };

  bkfCreateMenu();
  const BKF_addButton = document.getElementById('bAdd');
  if (BKF_addButton) BKF_addButton.textContent = tr('+ Манекен');
})();
