// Wardrobe: clothes are painted onto a body's own copy of the skin atlas (so they bend with the body
// exactly), and hats, glasses, vests, packs and belts are small meshes that ride on the body parts.
// Used by the player's body (avatar.js) and, optionally, by Pushes. Embedded by embed-backyard-mode.mjs.
const WARDROBE = (() => {
  const KEY = 'blk.outfit.v1';
  const COLORS = { Red: '#c4302b', Blue: '#2f5fb8', Black: '#1d1f22', White: '#e9e9e6', Grey: '#8d9094', Green: '#3d7a45', Yellow: '#e2b62f', Purple: '#6b2cd9', Orange: '#e06a1f', Pink: '#e07aa8', Navy: '#1e2a4a', Brown: '#6b4427' };
  const SKINS = { 'Tone 1': '#f1d2b6', 'Tone 2': '#e2b897', 'Tone 3': '#b5a08a', 'Tone 4': '#c08a63', 'Tone 5': '#9a6a48', 'Tone 6': '#6e4a33', 'Tone 7': '#4a3123' };
  const TOPS = ['None', 'T-shirt', 'Tank top', 'Hoodie', 'Flannel', 'Hawaiian shirt', 'Leather jacket', 'Varsity jacket', 'Suit jacket', 'Puffer jacket', 'Camo shirt', 'Cowboy vest', 'Firefighter coat', 'Astronaut suit', 'Pirate coat', 'Tactical jacket', 'Streetwear hoodie', 'Biker jacket', 'Viper varsity'];
  const PANTS = ['Push shorts', 'Jeans', 'Ripped jeans', 'Dark jeans', 'Camo', 'Joggers', 'Khaki', 'Red sweats', 'Plaid', 'Overalls', 'Purple shorts', 'Green cargo', 'Orange cargo', 'Suit pants', 'Firefighter', 'Astronaut', 'Pirate stripes', 'Tactical cargo', 'Baggy jeans', 'Black ripped jeans', 'Viper joggers'];
  const SHOES = ['Barefoot', 'Sneakers', 'Boots', 'Black boots', 'Dress shoes', 'Space boots', 'Biker boots', 'Viper sneakers'];
  const GLOVES = ['None', 'Black', 'Olive', 'White', 'Brown', 'Fingerless'];
  const HATS = ['None', 'Cap', 'Cap backwards', 'Cowboy hat', 'Beanie', 'Military helmet', 'Chef hat', 'Fire helmet', 'Pirate hat', 'Headband', 'Space helmet', 'Tactical hood', 'Skull bandana', 'Green cap backwards', 'Black cap backwards'];
  const FACES = ['None', 'Sunglasses', 'Eye patch', 'Headphones', 'Balaclava', 'Viper bandana'];
  const NECKS = ['None', 'Scarf', 'Neck headphones', 'Gold chain'];
  const BACKS = ['None', 'Backpack', 'Crossbody bag'];
  const VESTS = ['None', 'Plate carrier', 'Black plate carrier'];
  const BELTS = ['None', 'Belt', 'Cowboy belt', 'Studded belt', 'Wallet chain'];
  const SLOTS = { skin: Object.keys(SKINS), top: TOPS, color: Object.keys(COLORS), pants: PANTS, shoes: SHOES, gloves: GLOVES, hat: HATS, face: FACES, neck: NECKS, back: BACKS, vest: VESTS, belt: BELTS };
  const PRESETS = {
    'Push classic': { top: 'None', pants: 'Push shorts', shoes: 'Barefoot', gloves: 'None', hat: 'None', face: 'None', neck: 'None', back: 'None', vest: 'None', belt: 'None' },
    'Casual': { top: 'Hoodie', color: 'Red', pants: 'Jeans', shoes: 'Sneakers', gloves: 'None', hat: 'Cap backwards', face: 'None', neck: 'None', back: 'None', vest: 'None', belt: 'None' },
    'Soldier': { top: 'Camo shirt', pants: 'Camo', shoes: 'Boots', gloves: 'Olive', hat: 'Military helmet', face: 'None', neck: 'None', back: 'None', vest: 'Plate carrier', belt: 'Belt' },
    'Winter': { top: 'Puffer jacket', color: 'Blue', pants: 'Orange cargo', shoes: 'Boots', gloves: 'Black', hat: 'Beanie', face: 'None', neck: 'Scarf', back: 'Backpack', vest: 'None', belt: 'None' },
    'Cowboy': { top: 'Cowboy vest', color: 'Red', pants: 'Ripped jeans', shoes: 'Boots', gloves: 'None', hat: 'Cowboy hat', face: 'None', neck: 'None', back: 'None', vest: 'None', belt: 'Cowboy belt' },
    'Suit': { top: 'Suit jacket', pants: 'Suit pants', shoes: 'Dress shoes', gloves: 'None', hat: 'None', face: 'None', neck: 'None', back: 'None', vest: 'None', belt: 'None' },
    'Gym': { top: 'Tank top', color: 'Grey', pants: 'Joggers', shoes: 'Sneakers', gloves: 'None', hat: 'Headband', face: 'None', neck: 'None', back: 'None', vest: 'None', belt: 'None' },
    'Astronaut': { top: 'Astronaut suit', pants: 'Astronaut', shoes: 'Space boots', gloves: 'White', hat: 'Space helmet', face: 'None', neck: 'None', back: 'None', vest: 'None', belt: 'None' },
    'Firefighter': { top: 'Firefighter coat', pants: 'Firefighter', shoes: 'Black boots', gloves: 'Black', hat: 'Fire helmet', face: 'None', neck: 'None', back: 'None', vest: 'None', belt: 'None' },
    'Pirate': { top: 'Pirate coat', pants: 'Pirate stripes', shoes: 'Boots', gloves: 'None', hat: 'Pirate hat', face: 'Eye patch', neck: 'None', back: 'None', vest: 'None', belt: 'Belt' },
    'Tactical': { top: 'Tactical jacket', pants: 'Tactical cargo', shoes: 'Black boots', gloves: 'Black', hat: 'Tactical hood', face: 'Balaclava', neck: 'None', back: 'None', vest: 'Black plate carrier', belt: 'Belt' },
    'Streetwear': { top: 'Streetwear hoodie', pants: 'Baggy jeans', shoes: 'Sneakers', gloves: 'None', hat: 'Green cap backwards', face: 'None', neck: 'Neck headphones', back: 'Crossbody bag', vest: 'None', belt: 'Wallet chain' },
    'Iron Skulls': { top: 'Biker jacket', pants: 'Black ripped jeans', shoes: 'Biker boots', gloves: 'Fingerless', hat: 'Skull bandana', face: 'Sunglasses', neck: 'None', back: 'None', vest: 'None', belt: 'Studded belt' },
    'Neon Vipers': { top: 'Viper varsity', pants: 'Viper joggers', shoes: 'Viper sneakers', gloves: 'None', hat: 'Black cap backwards', face: 'Viper bandana', neck: 'Gold chain', back: 'None', vest: 'None', belt: 'None' }
  };
  const O = Object.assign({ preset: 'Casual', skin: 'Tone 3', color: 'Red', npc: 'Push shorts' }, PRESETS.Casual);
  try { Object.assign(O, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(O)); } catch (e) { } };

  /* ---------- painting ---------- */
  const INK = '#0b0a0a';
  function painter(g) {
    const yOf = (R, t) => R.rect[1] + clamp((t - R.t0) / (R.t1 - R.t0), 0, 1) * R.rect[3];
    const box = (R, t0, t1, u0 = 0, u1 = 1) => { const r = R.rect, a = yOf(R, t0), b = yOf(R, t1); return [r[0] + u0 * r[2], Math.min(a, b), (u1 - u0) * r[2], Math.max(1, Math.abs(b - a))]; };
    const P = {
      rect(R, t0, t1, col, u0, u1) { const [x, y, w, h] = box(R, t0, t1, u0, u1); g.fillStyle = col; g.fillRect(x, y, w, h); },
      // u = 0 and 1 are the front centre, .5 the back, .25 / .75 the sides
      front(R, t0, t1, col, hw) { P.rect(R, t0, t1, col, 0, hw); P.rect(R, t0, t1, col, 1 - hw, 1); },
      line(R, t, w, col) { P.rect(R, t - w / 2, t + w / 2, col || INK); },
      clip(R, t0, t1, fn, u0, u1) { const [x, y, w, h] = box(R, t0, t1, u0, u1); g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); fn(x, y, w, h); g.restore(); },
      noise(R, t0, t1, cols, n, sz, seed) {
        const r = rng(seed || 7);
        P.clip(R, t0, t1, (x, y, w, h) => { for (let i = 0; i < n; i++) { g.fillStyle = cols[i % cols.length]; const s = sz * (.4 + r()); g.fillRect(x + r() * w, y + r() * h, s, s * (.4 + r() * .8)); } });
      },
      camo(R, t0, t1, seed) {
        const r = rng(seed || 3), cols = ['#5c6a3c', '#3e4a2a', '#8a7a52', '#2c2a22'];
        P.rect(R, t0, t1, '#6f7a4a');
        P.clip(R, t0, t1, (x, y, w, h) => { for (let i = 0; i < 60; i++) { g.fillStyle = cols[i % 4]; g.beginPath(); g.ellipse(x + r() * w, y + r() * h, 3 + r() * 9, 2 + r() * 6, r() * 3, 0, TAU); g.fill(); } });
      },
      plaid(R, t0, t1, a, b) {
        P.rect(R, t0, t1, a);
        P.clip(R, t0, t1, (x, y, w, h) => {
          g.globalAlpha = .55; g.fillStyle = b;
          for (let i = 0; i < w; i += 12) g.fillRect(x + i, y, 4, h);
          for (let j = 0; j < h; j += 12) g.fillRect(x, y + j, w, 4);
          g.globalAlpha = .35; g.fillStyle = '#111';
          for (let i = 6; i < w; i += 12) g.fillRect(x + i, y, 1, h);
          for (let j = 6; j < h; j += 12) g.fillRect(x, y + j, w, 1);
          g.globalAlpha = 1;
        });
      },
      stripesV(R, t0, t1, a, b, step) { P.rect(R, t0, t1, a); P.clip(R, t0, t1, (x, y, w, h) => { g.fillStyle = b; for (let i = 0; i < w; i += step) g.fillRect(x + i, y, step / 2, h); }); },
      flowers(R, t0, t1) {
        P.rect(R, t0, t1, '#3fb4c2');
        const r = rng(11);
        P.clip(R, t0, t1, (x, y, w, h) => { for (let i = 0; i < 40; i++) { const cx = x + r() * w, cy = y + r() * h; g.fillStyle = ['#f2d43a', '#f7f2e0', '#2c7d5a'][i % 3]; for (let k = 0; k < 5; k++) { g.beginPath(); g.ellipse(cx + Math.cos(k * 1.26) * 3, cy + Math.sin(k * 1.26) * 3, 2.6, 1.6, k * 1.26, 0, TAU); g.fill(); } } });
      },
      quilt(R, t0, t1, col) { P.rect(R, t0, t1, col); for (let t = t1 + .045; t < t0; t += .055) P.line(R, t, .006, 'rgba(0,0,0,.28)'); }
    };
    return P;
  }
  const shade = (hex, k) => { const c = new THREE.Color(hex); c.multiplyScalar(k); return '#' + c.getHexString(); };

  function paintOutfit(o) {
    const c = mkCanvas(ATL, ATL), g = c.getContext('2d'), P = painter(g);
    const skin = SKINS[o.skin] || SKINS['Tone 3'], col = COLORS[o.color] || COLORS.Red;
    g.fillStyle = skin; g.fillRect(0, 0, ATL, ATL);
    const T = REG.torso, arms = [REG.armL, REG.armR], legs = [REG.legL, REG.legR], feet = [REG.footL, REG.footR];
    P.line(T, 1.466, .009);
    /* pants first: the top may hang over them */
    const pant = (base, fn, cuff = .1) => {
      P.rect(T, .99, .795, base);
      for (const L of legs) P.rect(L, .95, cuff, base);
      if (fn) fn();
      P.line(T, .99, .012);
      for (const L of legs) { P.line(L, cuff, .012); P.rect(L, .95, cuff, INK, .245, .255); P.rect(L, .95, cuff, INK, .745, .755); }
    };
    const denim = (base, seed) => () => { P.noise(T, .99, .795, ['rgba(255,255,255,.08)', 'rgba(0,0,0,.12)'], 260, 3, seed); for (const L of legs) P.noise(L, .95, .1, ['rgba(255,255,255,.08)', 'rgba(0,0,0,.12)'], 260, 3, seed + 1); };
    switch (o.pants) {
      case 'Jeans': pant('#3b5a8c', denim('#3b5a8c', 5)); break;
      case 'Dark jeans': pant('#26385c', denim('#26385c', 6)); break;
      case 'Ripped jeans': pant('#4a6a9c', () => { denim(0, 7)(); for (const L of legs) { P.rect(L, .53, .5, skin, .05, .16); P.rect(L, .7, .68, skin, .86, .95); P.rect(L, .45, .44, '#e8e8e8', .05, .16); } }); break;
      case 'Camo': pant('#6f7a4a', () => { P.camo(T, .99, .795, 21); for (const L of legs) P.camo(L, .95, .1, 22 + L.rect[0]); for (const L of legs) P.rect(L, .55, .42, '#3a3f2a', .02, .2); }); break;
      case 'Joggers': pant('#1f2124', () => { for (const L of legs) { P.rect(L, .95, .1, '#e8e8e8', .23, .27); P.rect(L, .13, .1, '#333', 0, 1); } }); break;
      case 'Khaki': pant('#b8a272'); break;
      case 'Red sweats': pant('#c0302a', () => { for (const L of legs) P.rect(L, .13, .1, '#8e211d'); }); break;
      case 'Plaid': pant('#5a4a3a', () => { P.plaid(T, .99, .795, '#5d4a3a', '#2b2b2b'); for (const L of legs) P.plaid(L, .95, .1, '#5d4a3a', '#2b2b2b'); }); break;
      case 'Overalls': pant('#3f5f90', () => { P.front(T, 1.28, .99, '#3f5f90', .14); P.rect(T, 1.4, 1.0, '#3f5f90', .06, .1); P.rect(T, 1.4, 1.0, '#3f5f90', .9, .94); P.rect(T, 1.32, 1.3, '#d8b040', .07, .09); P.rect(T, 1.32, 1.3, '#d8b040', .91, .93); }); break;
      case 'Purple shorts': pant('#7a3ce0', null, .63); break;
      case 'Green cargo': pant('#4f5a3a', () => { for (const L of legs) { P.rect(L, .7, .55, '#434c31', .2, .3); P.rect(L, .7, .55, '#434c31', .7, .8); } }); break;
      case 'Orange cargo': pant('#e06a1f', () => { for (const L of legs) { P.rect(L, .7, .55, '#c4581a', .2, .3); P.rect(L, .7, .55, '#c4581a', .7, .8); } }); break;
      case 'Suit pants': pant('#1e2a4a', () => { for (const L of legs) P.rect(L, .95, .1, '#16203a', .49, .51); }); break;
      case 'Firefighter': pant('#d9b22e', () => { for (const L of legs) { P.rect(L, .46, .41, '#c9cfd4'); P.rect(L, .2, .16, '#c9cfd4'); } }); break;
      case 'Astronaut': pant('#e4e4e0', () => { for (const L of legs) { P.rect(L, .55, .5, '#b9b9b5'); P.rect(L, .7, .66, '#c64a3a', .2, .3); } }); break;
      case 'Pirate stripes': pant('#e4ddc8', () => { P.stripesV(T, .99, .795, '#e4ddc8', '#4d4a52', 8); for (const L of legs) P.stripesV(L, .95, .45, '#e4ddc8', '#4d4a52', 8); }, .45); break;
      case 'Tactical cargo': pant('#1b1c1e', () => {
        P.noise(T, .99, .795, ['rgba(255,255,255,.04)'], 120, 3, 41);
        for (const L of legs) { P.noise(L, .95, .1, ['rgba(255,255,255,.04)'], 120, 3, 42); P.rect(L, .53, .4, '#0b0b0c', 0, .14); P.rect(L, .53, .4, '#0b0b0c', .86, 1); P.rect(L, .75, .58, '#141516', .2, .31); P.rect(L, .75, .58, '#141516', .69, .8); P.line(L, .75, .006, '#2a2b2e'); }
      }); break;
      case 'Baggy jeans': pant('#6a8fc0', () => { denim(0, 43)(); for (const L of legs) { P.rect(L, .53, .49, skin, .03, .18); P.rect(L, .47, .46, '#eef1f5', .03, .18); P.rect(L, .16, .1, '#86a6d0'); P.line(L, .16, .006, '#4a6a98'); } }); break;
      case 'Black ripped jeans': pant('#27282b', () => { denim(0, 44)(); for (const L of legs) { P.rect(L, .54, .5, skin, .04, .15); P.rect(L, .5, .49, '#cfcfcf', .04, .15); P.rect(L, .72, .7, skin, .87, .95); } }); break;
      case 'Viper joggers': pant('#151517', () => { for (const L of legs) { P.rect(L, .95, .1, '#8ee03a', .225, .275); P.rect(L, .95, .1, '#8ee03a', .725, .775); P.rect(L, .7, .66, '#8ee03a', .3, .4); P.rect(L, .5, .46, '#8ee03a', .62, .7); P.rect(L, .13, .1, '#2a2a2c'); } P.front(T, .99, .9, '#8ee03a', .006); }); break;
      default: // Push shorts
        P.rect(T, .975, .795, '#6b2cd9'); P.line(T, .975, .017);
        for (const L of legs) { P.rect(L, .95, .63, '#6b2cd9'); P.line(L, .63, .018); P.rect(L, .95, .63, INK, .234, .266); P.rect(L, .95, .63, INK, .734, .766); }
    }
    /* tops */
    const sleeves = (len, base, fn) => { for (const A of arms) { P.rect(A, 1.5, len, base); if (fn) fn(A); P.line(A, len, .012); } };
    const shirt = (base, hem = .985, len = .87, fn) => { P.rect(T, 1.47, hem, base); if (len) sleeves(len, base); if (fn) fn(); P.line(T, hem, .012); };
    switch (o.top) {
      case 'T-shirt': shirt(col, .985, 1.27); break;
      case 'Tank top': P.rect(T, 1.42, .985, col); P.rect(T, 1.47, 1.42, col, 0, .14); P.rect(T, 1.47, 1.42, col, .86, 1); P.rect(T, 1.47, 1.42, col, .36, .64); P.line(T, .985, .012); break;
      case 'Hoodie': shirt(col, .9, .87, () => { P.front(T, 1.08, .92, shade(col, .78), .12); P.rect(T, 1.47, 1.4, shade(col, .7)); P.front(T, 1.4, 1.26, '#ddd', .006); for (const A of arms) P.rect(A, .9, .87, shade(col, .75)); }); break;
      case 'Flannel': shirt('#333', .95, .87, () => { P.plaid(T, 1.47, .95, col, '#2a2a2a'); for (const A of arms) P.plaid(A, 1.5, .87, col, '#2a2a2a'); P.front(T, 1.47, .95, 'rgba(0,0,0,.35)', .004); }); break;
      case 'Hawaiian shirt': shirt('#3fb4c2', .96, 1.27, () => { P.flowers(T, 1.47, .96); for (const A of arms) P.flowers(A, 1.5, 1.27); P.front(T, 1.47, .96, '#2c8a96', .004); }); break;
      case 'Leather jacket': shirt('#1b1b1d', .93, .87, () => { P.noise(T, 1.47, .93, ['rgba(255,255,255,.06)'], 160, 3, 9); P.front(T, 1.47, .93, '#9a9a9a', .004); P.rect(T, 1.47, 1.36, '#111', .9, 1); P.rect(T, 1.47, 1.36, '#111', 0, .1); }); break;
      case 'Varsity jacket': shirt(col, .93, .87, () => { for (const A of arms) P.rect(A, 1.47, .9, '#ecebe6'); P.rect(T, .96, .93, '#ecebe6'); P.front(T, 1.47, .93, '#ecebe6', .006); P.rect(T, 1.3, 1.18, '#ecebe6', .06, .13); }); break;
      case 'Suit jacket': shirt('#1e2a4a', .93, .87, () => { P.front(T, 1.47, 1.18, '#f2f2f2', .07); P.front(T, 1.42, 1.12, '#8e1f26', .015); P.front(T, 1.11, 1.0, '#c9c9c9', .004); for (const A of arms) P.rect(A, .89, .87, '#f2f2f2'); }); break;
      case 'Puffer jacket': shirt(col, .9, .87, () => { P.quilt(T, 1.47, .9, col); for (const A of arms) P.quilt(A, 1.5, .87, col); P.front(T, 1.47, .9, '#222', .004); P.rect(T, 1.5, 1.42, '#8a6a44'); }); break;
      case 'Camo shirt': shirt('#6f7a4a', .96, .87, () => { P.camo(T, 1.47, .96, 31); for (const A of arms) P.camo(A, 1.5, .87, 32 + A.rect[0]); }); break;
      case 'Cowboy vest': shirt('#333', .96, .87, () => { for (const A of arms) P.plaid(A, 1.5, .87, col, '#2a2a2a'); P.plaid(T, 1.47, .96, col, '#2a2a2a'); P.rect(T, 1.44, .96, '#6b4427', .1, .9); P.noise(T, 1.44, .96, ['rgba(0,0,0,.15)'], 120, 3, 4, .1, .9); }); break;
      case 'Firefighter coat': shirt('#202225', .86, .87, () => { for (const t of [1.2, .95]) { P.rect(T, t + .025, t - .025, '#d9b22e'); P.line(T, t, .012, '#c9cfd4'); } for (const A of arms) { P.rect(A, 1.0, .95, '#d9b22e'); P.line(A, .975, .012, '#c9cfd4'); } P.front(T, 1.47, .86, '#111', .006); }); break;
      case 'Astronaut suit': shirt('#e4e4e0', .97, .87, () => { P.rect(T, 1.3, 1.18, '#2b56b8', .05, .14); P.rect(T, 1.3, 1.18, '#c64a3a', .86, .95); P.front(T, 1.2, 1.05, '#9aa', .05); for (const A of arms) P.rect(A, 1.36, 1.3, '#2b56b8', .2, .3); }); break;
      case 'Tactical jacket': shirt('#18191b', .9, .87, () => {
        P.noise(T, 1.47, .9, ['rgba(255,255,255,.035)'], 160, 3, 51);
        for (const A of arms) { P.noise(A, 1.5, .87, ['rgba(255,255,255,.035)'], 80, 3, 52 + A.rect[0]); P.rect(A, 1.36, 1.3, '#0d0d0e', .6, .95); }
        P.front(T, 1.47, .9, '#3a3b3e', .004); P.rect(T, 1.47, 1.38, '#0d0d0e');
      }); break;
      case 'Streetwear hoodie': {
        const base = '#d8c7a4';
        P.rect(T, .93, .87, '#f1f1ee');
        shirt(base, .93, .87, () => {
          P.front(T, 1.08, .94, '#c9b791', .13); P.rect(T, 1.47, 1.4, '#c4b28c'); P.front(T, 1.4, 1.25, '#f3f0e8', .006);
          // scribbled graphic across the chest
          const r = rng(61);
          P.clip(T, 1.34, 1.12, (x, y, w, h) => { g.strokeStyle = '#3b3a38'; g.lineWidth = 1.4; for (let k = 0; k < 2; k++) { const cx = x + k * w; for (let i = 0; i < 14; i++) { g.beginPath(); const sx = cx - 22 + r() * 44, sy = y + r() * h; g.moveTo(sx, sy); g.bezierCurveTo(sx + r() * 10, sy - 6, sx + r() * 12, sy + 6, sx + 6 + r() * 10, sy + r() * 4); g.stroke(); } } });
          for (const A of arms) P.rect(A, .9, .87, '#c4b28c');
        });
        break;
      }
      case 'Biker jacket': shirt('#1c1c1e', .93, .87, () => {
        P.noise(T, 1.47, .93, ['rgba(255,255,255,.07)', 'rgba(0,0,0,.2)'], 220, 3, 71);
        for (const A of arms) P.noise(A, 1.5, .87, ['rgba(255,255,255,.07)'], 90, 3, 72 + A.rect[0]);
        // open front: the dark hoodie underneath, with a skull on it
        P.front(T, 1.47, .93, '#2c2d30', .085);
        P.clip(T, 1.36, 1.1, (x, y, w, h) => { for (const cx of [x, x + w]) { g.fillStyle = '#d9d9d5'; g.beginPath(); g.ellipse(cx, y + h * .42, 9, 10, 0, 0, TAU); g.fill(); g.fillRect(cx - 5, y + h * .55, 10, 8); g.fillStyle = '#2c2d30'; g.beginPath(); g.ellipse(cx - 3.5, y + h * .42, 2.6, 3, 0, 0, TAU); g.ellipse(cx + 3.5, y + h * .42, 2.6, 3, 0, 0, TAU); g.fill(); g.strokeStyle = '#d9d9d5'; g.lineWidth = 2; g.beginPath(); g.moveTo(cx - 14, y + h * .8); g.lineTo(cx + 14, y + h * .95); g.moveTo(cx + 14, y + h * .8); g.lineTo(cx - 14, y + h * .95); g.stroke(); } });
        P.front(T, 1.47, .93, '#9a9a9a', .089); P.front(T, 1.47, .93, '#2c2d30', .085);
        P.rect(T, 1.47, 1.36, '#111', .08, .16); P.rect(T, 1.47, 1.36, '#111', .84, .92);
        P.rect(T, 1.25, 1.17, '#7a2a24', .17, .23);
      }); break;
      case 'Viper varsity': shirt('#7a2fd0', .93, .87, () => {
        for (const A of arms) { P.rect(A, 1.5, .87, '#8ee03a'); P.rect(A, .9, .87, '#151517'); P.line(A, .895, .006, '#7a2fd0'); P.rect(A, .97, .93, '#7a2fd0'); }
        P.front(T, 1.47, .93, skin, .07);
        P.front(T, 1.47, .93, '#8ee03a', .078); P.front(T, 1.47, .93, skin, .07);
        P.rect(T, .97, .93, '#151517', .08, .92); P.line(T, .95, .008, '#8ee03a');
        P.rect(T, 1.3, 1.2, '#8ee03a', .11, .17); P.rect(T, 1.28, 1.22, '#151517', .125, .155);
        P.clip(T, 1.32, 1.17, (x, y, w, h) => { g.fillStyle = '#8ee03a'; g.font = '900 13px system-ui,sans-serif'; g.fillText('V', x + w * .86, y + h * .75); });
        P.line(T, 1.215, .012, '#1d1d1f');
      }); break;
      case 'Pirate coat': shirt('#9a1f22', .985, .87, () => {
        P.front(T, 1.47, 1.05, '#ece5d2', .08);
        P.front(T, 1.47, .985, '#d8b040', .095); P.front(T, 1.47, .985, '#ece5d2', .08); P.front(T, 1.47, 1.05, '#ece5d2', .08);
        P.rect(T, .99, .795, '#9a1f22', .1, .9);
        for (const L of legs) P.rect(L, .95, .7, '#9a1f22', .3, .7);
        for (const A of arms) { P.rect(A, .95, .87, '#d8b040'); }
      }); break;
    }
    /* gloves, shoes */
    const gl = { Black: '#1a1a1c', Olive: '#5b6440', White: '#e4e4e0', Brown: '#6b4427', Fingerless: '#1a1a1c' }[o.gloves];
    if (gl) for (const A of arms) P.rect(A, .87, o.gloves === 'Fingerless' ? .8 : .765, gl);
    const shoe = (base, sole, top) => {
      for (const F of feet) { P.rect(F, -.05, .175, base); P.rect(F, -.05, .175, sole, 0, .12); P.rect(F, -.05, .175, sole, .88, 1); }
      for (const L of legs) { P.rect(L, top, .03, base); P.line(L, top, .01); }
    };
    switch (o.shoes) {
      case 'Sneakers': shoe('#ececea', '#9a9a9a', .1); break;
      case 'Boots': shoe('#6b4427', '#2a1d12', .28); break;
      case 'Black boots': shoe('#1b1b1d', '#0a0a0a', .3); break;
      case 'Dress shoes': shoe('#151517', '#050505', .08); break;
      case 'Space boots': shoe('#e4e4e0', '#9a9a9a', .32); break;
      case 'Biker boots': shoe('#141416', '#050505', .34); for (const L of legs) { P.rect(L, .2, .18, '#8a8a8a', .15, .35); P.rect(L, .2, .18, '#8a8a8a', .65, .85); } break;
      case 'Viper sneakers': shoe('#7a2fd0', '#8ee03a', .11); for (const F of feet) P.rect(F, .05, -.02, '#8ee03a', .3, .7); break;
      default: for (const F of feet) P.rect(F, -.05, .175, shade(skin, .88));
    }
    return c;
  }

  /* ---------- accessories ---------- */
  const MATS = {};
  const mat = (hex, o) => MATS[hex + (o ? 'x' : '')] || (MATS[hex + (o ? 'x' : '')] = new THREE.MeshStandardMaterial(Object.assign({ color: hex, roughness: .7 }, o)));
  const G = {
    sph: new THREE.SphereGeometry(1, 16, 10, 0, TAU, 0, Math.PI / 2),
    ball: new THREE.SphereGeometry(1, 12, 8),
    cyl: new THREE.CylinderGeometry(1, 1, 1, 18),
    tri: new THREE.CylinderGeometry(1, 1, 1, 3),
    box: new THREE.BoxGeometry(1, 1, 1),
    tor: new THREE.TorusGeometry(1, .14, 6, 20)
  };
  function piece(grp, geo, m, sx, sy, sz, x, y, z, rx, ry, rz) {
    const o = new THREE.Mesh(geo, m);
    o.scale.set(sx, sy, sz); o.position.set(x, y, z); o.rotation.set(rx || 0, ry || 0, rz || 0);
    o.castShadow = true; o.raycast = () => { };
    grp.add(o); return o;
  }
  // part-local coordinates: head centre 1.6 m, chest centre 1.335 m, pelvis .95 m; +z is the front
  function accessory(kind, name, o) {
    const g = new THREE.Group(), col = COLORS[o.color] || COLORS.Red;
    if (kind === 'hat') switch (name) {
      case 'Cap': case 'Cap backwards': case 'Green cap backwards': case 'Black cap backwards': {
        const m = mat(name[0] === 'G' ? '#2f6b3a' : name[0] === 'B' ? '#18191b' : col), b = name === 'Cap' ? 1 : -1;
        piece(g, G.sph, m, .108, .085, .113, 0, .03, 0); piece(g, G.box, m, .15, .01, .09, 0, .035, b * .14, b * -.12);
        piece(g, G.ball, m, .012, .006, .012, 0, .115, 0); break;
      }
      case 'Cowboy hat': { const m = mat('#7a4f2c'); piece(g, G.cyl, m, .2, .012, .2, 0, .075, 0); piece(g, G.cyl, m, .092, .11, .09, 0, .13, 0); piece(g, G.cyl, mat('#3a2616'), .094, .02, .092, 0, .09, 0); piece(g, G.sph, m, .2, .03, .2, 0, .07, 0, Math.PI); break; }
      case 'Beanie': { const m = mat(col); piece(g, G.sph, m, .114, .12, .118, 0, .015, 0); piece(g, G.cyl, mat(shade(col, .8)), .116, .04, .12, 0, .03, 0); piece(g, G.ball, mat('#eeeeee'), .032, .032, .032, 0, .14, 0); break; }
      case 'Military helmet': { const m = mat('#59603f', { roughness: .85 }); piece(g, G.sph, m, .132, .125, .14, 0, .01, 0); piece(g, G.tor, m, .132, .14, .02, 0, .012, 0, Math.PI / 2); piece(g, G.box, mat('#2c2e25'), .06, .03, .02, 0, .08, .128); break; }
      case 'Chef hat': { const m = mat('#f4f4f2'); piece(g, G.cyl, m, .1, .12, .1, 0, .1, 0); piece(g, G.ball, m, .125, .07, .125, 0, .17, 0); break; }
      case 'Fire helmet': { const m = mat('#e0b21f', { roughness: .4 }); piece(g, G.sph, m, .13, .13, .14, 0, .02, 0); piece(g, G.cyl, m, .17, .012, .2, 0, .02, -.04); piece(g, G.box, mat('#c0302a'), .05, .06, .015, 0, .09, .13, -.3); break; }
      case 'Pirate hat': { const m = mat('#1b1b1d'); piece(g, G.tri, m, .2, .07, .2, 0, .1, 0, 0, Math.PI); piece(g, G.tri, mat('#d8b040'), .205, .012, .205, 0, .066, 0, 0, Math.PI); piece(g, G.sph, m, .105, .06, .105, 0, .075, 0); break; }
      case 'Headband': piece(g, G.tor, mat('#e8e8e8'), .106, .108, .12, 0, .05, 0, Math.PI / 2); break;
      case 'Space helmet': { piece(g, G.ball, mat('#f0f0ee', { roughness: .45 }), .19, .2, .19, 0, .015, 0); piece(g, G.ball, mat('#20242c', { roughness: .1, metalness: .6 }), .15, .12, .1, 0, .02, .12); piece(g, G.cyl, mat('#cfcfcb'), .16, .05, .16, 0, -.17, 0); break; }
      case 'Tactical hood': {
        const m = mat('#141416', { roughness: .95 });
        piece(g, G.sph, m, .142, .155, .148, 0, -.005, -.005, -Math.PI / 2);
        piece(g, G.sph, m, .142, .12, .148, 0, -.005, -.005, -Math.PI / 2, 0, Math.PI);
        piece(g, G.box, m, .2, .16, .13, 0, -.12, -.06);
        break;
      }
      case 'Skull bandana': {
        const m = mat('#141416');
        piece(g, G.sph, m, .113, .075, .117, 0, .035, 0); piece(g, G.box, m, .05, .04, .03, 0, .05, -.118);
        piece(g, G.box, m, .02, .07, .012, .015, .0, -.125, 0, 0, .3); piece(g, G.box, m, .02, .07, .012, -.015, .0, -.125, 0, 0, -.3);
        const w = mat('#e8e8e4');
        piece(g, G.ball, w, .024, .021, .008, 0, .085, .102, -.5); piece(g, G.box, w, .014, .012, .006, 0, .066, .108, -.4);
        piece(g, G.ball, m, .006, .006, .004, -.008, .087, .109, -.5); piece(g, G.ball, m, .006, .006, .004, .008, .087, .109, -.5);
        for (const [x, y] of [[-.07, .07], [.07, .07], [-.05, .1], [.05, .1]]) piece(g, G.ball, w, .006, .006, .004, x, y, .088, -.6);
        break;
      }
      default: return null;
    }
    if (kind === 'face') switch (name) {
      case 'Sunglasses': { const m = mat('#111', { roughness: .15, metalness: .4 }); for (const s of [-1, 1]) piece(g, G.box, m, .052, .028, .01, s * .037, .022, .104); piece(g, G.box, m, .03, .006, .008, 0, .03, .107); for (const s of [-1, 1]) piece(g, G.box, m, .006, .006, .1, s * .088, .028, .055); break; }
      case 'Eye patch': { const m = mat('#111'); piece(g, G.ball, m, .026, .022, .008, .037, .022, .103); piece(g, G.tor, m, .108, .03, .112, 0, .045, 0, Math.PI / 2 - .35, 0, .5); break; }
      case 'Balaclava': {
        const m = mat('#121214', { roughness: .95 });
        piece(g, G.ball, m, .108, .062, .113, 0, -.045, .004);
        piece(g, G.sph, m, .108, .1, .113, 0, .045, .002);
        piece(g, G.cyl, m, .066, .09, .066, 0, -.12, 0);
        break;
      }
      case 'Viper bandana': {
        const m = mat('#8a35c8');
        piece(g, G.ball, m, .108, .052, .116, 0, -.05, .006);
        piece(g, G.tri, m, .07, .01, .05, 0, -.105, .1, Math.PI / 2 - .25, 0, Math.PI / 2);
        const gl = mat('#5fe04a', { roughness: .15 });
        for (const s of [-1, 1]) piece(g, G.box, gl, .052, .028, .01, s * .037, .022, .104);
        piece(g, G.box, mat('#111'), .03, .006, .008, 0, .03, .107);
        for (const s of [-1, 1]) piece(g, G.box, mat('#111'), .006, .006, .1, s * .088, .028, .055);
        break;
      }
      case 'Headphones': { const m = mat('#1d1f22'); piece(g, G.tor, m, .118, .118, .12, 0, .01, 0, 0, Math.PI / 2); for (const s of [-1, 1]) piece(g, G.cyl, mat('#2b2e33'), .045, .03, .045, s * .108, 0, 0, 0, 0, Math.PI / 2); break; }
      default: return null;
    }
    if (kind === 'neck' && name === 'Scarf') { const m = mat('#b33a30'); piece(g, G.tor, m, .085, .08, .26, 0, .13, .005, Math.PI / 2); piece(g, G.box, m, .055, .16, .02, .04, .02, .12, .1); }
    if (kind === 'neck' && name === 'Neck headphones') { const m = mat('#1d1f22'); piece(g, G.tor, m, .095, .085, .2, 0, .135, .01, Math.PI / 2 - .3); for (const s of [-1, 1]) piece(g, G.cyl, mat('#2b2e33'), .045, .03, .045, s * .085, .11, .07, 0, 0, Math.PI / 2); }
    if (kind === 'neck' && name === 'Gold chain') { const m = mat('#d8b040', { metalness: .8, roughness: .25 }); piece(g, G.tor, m, .09, .08, .1, 0, .07, .075, Math.PI / 2 - .9); piece(g, G.ball, m, .018, .022, .008, 0, .005, .115); }
    if (kind === 'back' && name === 'Crossbody bag') {
      const m = mat('#161618');
      piece(g, G.box, m, .2, .085, .07, .06, -.13, .145, 0, 0, .35); piece(g, G.box, mat('#2a2a2c'), .18, .01, .072, .06, -.1, .146, 0, 0, .35);
      piece(g, G.box, m, .03, .5, .012, 0, 0, .118, 0, 0, -.75); piece(g, G.box, m, .03, .5, .012, 0, 0, -.116, 0, 0, .75);
    }
    if (kind === 'back' && name === 'Backpack') { const m = mat('#5b6440'); piece(g, G.box, m, .26, .32, .12, 0, -.02, -.17); piece(g, G.box, mat('#4a5234'), .2, .12, .05, 0, -.1, -.24); for (const s of [-1, 1]) piece(g, G.box, mat('#2f3424'), .035, .3, .02, s * .1, .02, .112, .05); }
    if (kind === 'vest' && (name === 'Plate carrier' || name === 'Black plate carrier')) {
      const blk = name[0] === 'B', m = mat(blk ? '#17181a' : '#4f5638', { roughness: .9 });
      piece(g, G.box, m, .34, .3, .05, 0, -.02, .125); piece(g, G.box, m, .34, .3, .05, 0, -.02, -.125);
      for (const s of [-1, 1]) piece(g, G.box, m, .06, .03, .25, s * .11, .135, 0);
      for (let i = 0; i < 3; i++) piece(g, G.box, mat(blk ? '#0e0f10' : '#434a30'), .085, .1, .04, -.11 + i * .11, -.11, .16);
      if (blk) { for (const s of [-1, 1]) piece(g, G.box, mat('#0e0f10'), .06, .13, .05, s * .2, -.06, 0); piece(g, G.box, mat('#0e0f10'), .2, .06, .04, 0, .06, .16); piece(g, G.box, mat('#0e0f10'), .22, .14, .05, 0, -.06, -.165); }
    }
    if (kind === 'belt') {
      const m = mat('#2b1d12');
      piece(g, G.tor, m, .168, .108, .1, 0, .04, 0, Math.PI / 2);
      if (name === 'Cowboy belt') piece(g, G.box, mat('#d8b040', { metalness: .7, roughness: .3 }), .07, .05, .015, 0, .04, .112);
      else if (name === 'Studded belt' || name === 'Wallet chain') {
        const st = mat('#b9b9b9', { metalness: .8, roughness: .3 });
        if (name === 'Studded belt') for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; piece(g, G.ball, st, .007, .007, .007, Math.sin(a) * .172, .04, Math.cos(a) * .112); }
        piece(g, G.box, st, .04, .035, .012, 0, .04, .11);
        piece(g, G.tor, st, .032, .05, .02, .15, -.02, .05, 0, -1.1);
      }
      else piece(g, G.box, mat('#9a9a9a', { metalness: .7, roughness: .3 }), .04, .035, .012, 0, .04, .11);
    }
    return g.children.length ? g : null;
  }
  // each accessory becomes one mesh with vertex colours (one draw call), shared between everyone wearing it
  const BAKED = {}, vcMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .6, metalness: .1 });
  function baked(kind, name, o) {
    const key = kind + '|' + name + '|' + (/Cap|Beanie/.test(name) ? o.color : '');
    if (!(key in BAKED)) {
      const g = accessory(kind, name, o);
      if (!g) { BAKED[key] = null; }
      else {
        g.updateMatrixWorld(true);
        const parts = [];
        let n = 0;
        for (const m of g.children) {
          const q = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
          q.applyMatrix4(m.matrix);
          const c = m.material.color, cnt = q.attributes.position.count, col = new Float32Array(cnt * 3);
          for (let i = 0; i < cnt; i++) col.set([c.r, c.g, c.b], i * 3);
          q.setAttribute('color', new THREE.BufferAttribute(col, 3));
          parts.push(q); n += cnt;
        }
        const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3);
        let at = 0;
        for (const q of parts) { pos.set(q.attributes.position.array, at * 3); nor.set(q.attributes.normal.array, at * 3); col.set(q.attributes.color.array, at * 3); at += q.attributes.position.count; q.dispose(); }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
        geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
        geo.computeBoundingSphere();
        BAKED[key] = geo;
      }
    }
    if (!BAKED[key]) return null;
    const m = new THREE.Mesh(BAKED[key], vcMat);
    m.castShadow = true; m.raycast = () => { };
    return m;
  }
  const PART = { hat: 'head', face: 'head', neck: 'chest', back: 'chest', vest: 'chest', belt: 'pelvis' };

  /* ---------- putting it on a body ---------- */
  function undress(d) {
    if (d.wear) for (const w of d.wear) scene.remove(w.g);
    d.wear = null;
  }
  function apply(d, o) {
    if (!d || !d.skin) return;
    o = Object.assign({}, PRESETS['Push classic'], { skin: 'Tone 3', color: 'Red' }, o);
    d.outfit = paintOutfit(o);
    d.outfitO = o;
    d.skin.full = true; d.skin.dirty = true; d.skin.t = 0;
    // face skin follows the tone
    try { const F = d.face; if (F && F.skm) F.skm.color.set(SKINS[o.skin] || SKINS['Tone 3']); if (F && F.lid) F.lid.color.set(shade(SKINS[o.skin] || SKINS['Tone 3'], .92)); } catch (e) { }
    undress(d);
    d.wear = [];
    for (const k of ['hat', 'face', 'neck', 'back', 'vest', 'belt']) {
      const g = o[k] && o[k] !== 'None' ? baked(k, o[k], o) : null;
      if (!g) continue;
      scene.add(g);
      d.wear.push({ g, k: PART[k], kind: k });
    }
  }
  const TQ = new Q4(), TV = new V3();
  function sync(d) {
    if (!d.wear) return;
    for (const w of d.wear) {
      const P = d.P[w.k];
      if (!P || P.loose) { w.g.visible = false; continue; }
      const b = P.b;
      TQ.set(b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w);
      w.g.position.set(b.position.x, b.position.y, b.position.z);
      w.g.quaternion.copy(TQ);
      w.g.visible = !(d.headBurst && w.k === 'head');
    }
  }
  function randomOutfit(seed) {
    const r = rng(seed), pick = a => a[Math.floor(r() * a.length)];
    const names = Object.keys(PRESETS).filter(n => n !== 'Push classic');
    if (r() < .45) return Object.assign({ skin: pick(Object.keys(SKINS)), color: pick(Object.keys(COLORS)) }, PRESETS[pick(names)]);
    return { skin: pick(Object.keys(SKINS)), color: pick(Object.keys(COLORS)), top: pick(TOPS.slice(0, 11)), pants: pick(PANTS.slice(1, 13)), shoes: pick(SHOES.slice(1, 5)), gloves: r() < .8 ? 'None' : pick(GLOVES), hat: r() < .5 ? 'None' : pick(['Cap', 'Cap backwards', 'Beanie', 'Cowboy hat', 'Headband']), face: r() < .8 ? 'None' : pick(['Sunglasses', 'Headphones']), neck: 'None', back: r() < .85 ? 'None' : 'Backpack', vest: 'None', belt: 'None' };
  }
  // each team wears what the Teams menu says: its uniform in the team colour, a preset, random, or Push shorts
  function teamOutfit(d) {
    if (!d.team || !window.__TEAMS) return false;
    const pick = __TEAMS.S['o' + d.team] || 'Uniform', c = __TEAMS.colorOf(d.team), base = randomOutfit(d.id * 13 + 5);
    if (pick === 'Push shorts') { if (d.outfit) { d.outfit = null; undress(d); d.skin.full = true; d.skin.dirty = true; } return true; }
    if (pick === 'Random') { apply(d, base); return true; }
    if (PRESETS[pick]) { apply(d, Object.assign({}, PRESETS[pick], { skin: base.skin, color: c })); return true; }
    apply(d, Object.assign(base, { top: 'T-shirt', color: c, pants: 'Camo', shoes: 'Boots', vest: 'Plate carrier', hat: 'None', face: 'None', back: 'None', neck: 'None', belt: 'Belt' }));
    return true;
  }
  function npcDress(d) {
    if (!d || !d.skin || d.isAvatar) return;
    if (teamOutfit(d)) return;
    if (O.npc !== 'Push shorts') apply(d, randomOutfit(d.id * 7919 + 1));
    else if (d.outfit) { d.outfit = null; undress(d); d.skin.full = true; d.skin.dirty = true; }
  }
  const W_makeDoll = makeDoll;
  makeDoll = function (x, z, h) { const d = W_makeDoll(x, z, h); try { npcDress(d); } catch (e) { bugLog('wardrobe', e); } return d; };
  const W_removeDoll = removeDoll;
  removeDoll = function (d) { undress(d); return W_removeDoll(d); };
  const W_frame = frame;
  frame = function (rdt, dt) {
    W_frame(rdt, dt);
    try { for (const d of DOLLS) if (d.wear) sync(d); } catch (e) { bugLog('wear', e); }
  };

  function set(k, v) {
    if (k === 'preset') { Object.assign(O, PRESETS[v]); O.preset = v; }
    else { O[k] = v; if (k !== 'skin' && k !== 'color' && k !== 'npc') O.preset = 'Custom'; }
    save();
    if (k === 'npc') for (const d of DOLLS) npcDress(d);
    if (window.__AVATAR) __AVATAR.redress();
  }
  function cycle(k, step) { const L = k === 'preset' ? Object.keys(PRESETS) : k === 'npc' ? NPC : SLOTS[k]; const i = L.indexOf(O[k]); set(k, L[(i + step + L.length) % L.length]); }
  const NPC = ['Push shorts', 'Random outfits'];
  if (!NPC.includes(O.npc)) O.npc = 'Random outfits';
  // VR wrist menu page: every slot is a button that steps to the next choice
  try { UIPT.body = 'Body'; } catch (e) { }
  const WB_vrBtns = vrBtns;
  vrBtns = function () {
    if (VR.page !== 'body') return WB_vrBtns();
    const B = [], half = (VPW - 46) / 2;
    const rows = [['preset', 'Outfit'], ['skin', 'Skin'], ['top', 'Top'], ['color', 'Colour'], ['pants', 'Pants'], ['shoes', 'Shoes'], ['gloves', 'Gloves'], ['hat', 'Hat'], ['face', 'Face'], ['neck', 'Neck'], ['back', 'Back'], ['vest', 'Vest'], ['belt', 'Belt'], ['npc', 'Pushes']];
    rows.forEach(([k, label], i) => B.push({ t: () => label + ': ' + O[k], x: 18 + (i % 2) * (half + 10), y: 132 + Math.floor(i / 2) * 54, w: half, h: 46, fn: () => { cycle(k, 1); vrPanel(); } }));
    B.push({ t: 'Back', x: 18, y: 672, w: VPW - 36, h: 50, fn: () => { VR.page = 'loadout'; vrPanel(); } });
    return B;
  };
  return { O, PRESETS, SLOTS, SKINS, COLORS, NPC, apply, sync, undress, paintOutfit, set, cycle, npcDress, randomOutfit };
})();
window.__WARDROBE = WARDROBE;
