// The VR wrist menu, compact: a small panel with the title, what is in your hand, and 15 buttons in a 3-column
// grid. No read-out of Push stats, no wall of help text. Everything else moved to "More"; Fight modes has its own
// page. The panel plane is cut to the height that is drawn, so it is half the size it was on your wrist.
// It takes the buttons the other modules made for the old main page and only moves them, so nothing is lost.
// Embedded near the end by scripts/embed-backyard-mode.mjs.
const VRMENU = (() => {
  const VM_vrBtns = vrBtns, VM_vrPanel = vrPanel;
  const F = 'system-ui,-apple-system,"Segoe UI",Roboto,sans-serif';
  const W = VPW - 36, PAD = 18, GAP = 10, BH = 50, w3 = (W - 2 * GAP) / 3;
  const go = p => () => { VR.page = p; vrPanel(); };
  const PAGES = { main: 1, more: 1, fight: 1 };

  // the old main page's buttons, found by where the old layout put them
  function old() {
    const keep = VR.page; VR.page = 'main';
    let B;
    try { B = VM_vrBtns(); } finally { VR.page = keep; }
    const at = (x, y) => B.find(b => b.x === x && b.y === y);
    const core = [];
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) core.push(at(18 + c * 161, 500 + r * 56));
    return {
      B, core,
      reset: core[0], seated: core[1], push: core[2], clean: core[3], hw: core[4], xray: core[5], weapon: core[6], cfg: core[7], exit: core[8],
      yard: B.find(b => b.y === 448 && b.w === VPW - 36), load: B.find(b => b.y === 504 && b.w === VPW - 36),
      ai: at(18, 668), ghost: at(179, 668), time: B.filter(b => b.y === 668 && b.x >= 340),
      med: B.filter(b => b.h === 38 && (b.y === 394 || b.y === 438))
    };
  }
  const place = (b, x, y, w, h) => b ? Object.assign({}, b, { x, y, w, h: h || BH }) : null;
  function grid(rows, top) {
    const out = [];
    rows.forEach((row, r) => {
      const y = top + r * (BH + GAP);
      row.forEach((b, c) => {
        const x = PAD + c * (w3 + GAP);
        if (b === 'time') {
          const t = O.time;
          if (t.length === 3) out.push(place(t[0], x, y, 40), place(t[1], x + 44, y, w3 - 88), place(t[2], x + w3 - 40, y, 40));
          return;
        }
        if (b) out.push(place(b, x, y, w3));
      });
    });
    return out.filter(Boolean);
  }
  let O = null;
  function buttons(top) {
    O = old();
    const modes = window.__MODES ? __MODES.vrRow() : [];
    const fightB = { t: 'Fight modes', fn: go('fight') };
    if (VR.page === 'main') {
      const out = O.med.map(b => Object.assign({}, b));      // a medical tool's own row stays on top
      const t0 = top + (O.med.length ? 92 : 0);
      out.push(...grid([
        [fightB, O.load, O.weapon],
        [O.push, O.reset, O.clean],
        [O.xray, 'time', O.seated],
        [modes[0], modes[1], modes[2]],
        [{ t: 'More', fn: go('more') }, O.cfg, O.exit]
      ], t0));
      return out;
    }
    if (VR.page === 'more') {
      const out = grid([
        [O.yard, { t: 'Teams', fn: go('teams') }, { t: 'Body', fn: go('body') }],
        [O.hw, O.ai, O.ghost]
      ], top);
      // anything a later module put on the old main page that has no place above
      const used = new Set([...O.core, O.yard, O.load, O.ai, O.ghost, ...O.time, ...O.med, ...modes].filter(Boolean).map(b => b.fn));
      let y = top + 2 * (BH + GAP), c = 0;
      for (const b of O.B) if (b.fn && !used.has(b.fn) && b.t) { out.push(place(b, PAD + c * (w3 + GAP), y, w3)); if (++c === 3) { c = 0; y += BH + GAP; } }
      if (c) y += BH + GAP;
      out.push({ t: '‹ Back', fn: go('main'), x: PAD, y: y + 4, w: W, h: 46 });
      return out;
    }
    if (VR.page === 'fight') {
      const FT = window.__FIGHT, f = m => () => { if (FT) FT.open(m); VR.page = 'main'; vrPanel(); };
      return [
        { t: 'Boxing', fn: f('boxing'), x: PAD, y: top, w: W, h: BH },
        { t: 'MMA', fn: f('mma'), x: PAD, y: top + 60, w: W, h: BH },
        { t: 'Octagon sandbox', fn: f('sandbox'), x: PAD, y: top + 120, w: W, h: BH },
        { t: 'Training', fn: f('training'), x: PAD, y: top + 180, w: W, h: BH },
        ...(FT && FT.active ? [{ t: 'Leave fight', fn: () => { FT.leave(); VR.page = 'main'; vrPanel(); }, x: PAD, y: top + 240, w: W, h: BH }] : []),
        { t: '‹ Back', fn: go('main'), x: PAD, y: top + (FT && FT.active ? 300 : 240), w: W, h: 46 }
      ];
    }
    return VM_vrBtns();
  }
  vrBtns = function () { return PAGES[VR.page] ? buttons(VR.__top || 104) : VM_vrBtns(); };

  /* ---------- the panel: only as tall as what is on it ---------- */
  const FULL = VP.m.geometry;
  let cutH = 0;
  function cut(h) {
    h = Math.min(VPH, Math.round(h));
    if (h === cutH) return;
    cutH = h;
    if (h >= VPH) { if (VP.m.geometry !== FULL) { VP.m.geometry.dispose(); VP.m.geometry = FULL; } return; }
    const g = new THREE.PlaneGeometry(.19, .19 * h / VPW), uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - (1 - uv.getY(i)) * h / VPH);
    uv.needsUpdate = true;
    if (VP.m.geometry !== FULL) VP.m.geometry.dispose();
    VP.m.geometry = g;
  }
  vrPanel = function () {
    if (!VR.on) return;
    if (!PAGES[VR.page]) { cut(VPH); return VM_vrPanel(); }
    const g = VP.g;
    g.clearRect(0, 0, VPW, VPH);
    let y = 44;
    // header: title, what is in your hand, the time of day
    const head = () => {
      g.fillStyle = '#eef1f4'; g.font = '800 23px ' + F; g.fillText('BLACKTOP KNUCKLES', 24, y);
      g.font = '600 18px ' + F; g.fillStyle = '#ffb08d';
      let ww = tr(WPN[wi].n) + (TSC < 1 ? ' · ' + tr('замедление') : '');
      // in a fight the second line is the fight: round, clock, both fighters' condition
      try { const F = window.__BKF && __BKF.F; if (F && F.active) ww = (F.boxing ? 'Round ' + F.round + '/' + __BKF.CFG.rounds + ' · ' + Math.floor(F.clock / 60) + ':' + String(Math.floor(F.clock % 60)).padStart(2, '0') + ' · ' : '') + 'You ' + Math.ceil(F.hp) + '% · Push ' + Math.ceil(F.pushHp) + '%'; } catch (e) { }
      g.fillText(ww, 24, y + 26);
      const sub = VR.page === 'more' ? 'More' : VR.page === 'fight' ? 'Fight modes' : '';
      if (sub) { g.font = '700 18px ' + F; g.fillStyle = '#a3abb5'; g.fillText(sub, VPW - 24 - g.measureText(sub).width, y); }
    };
    let top = 92;
    if (VR.msgT > 0 && VR.msg) top += 0;
    VR.__top = top + (VR.msgT > 0 && VR.msg ? 40 : 0);
    VR.btns = vrBtns();
    let bottom = 0;
    for (const B of VR.btns) bottom = Math.max(bottom, B.y + B.h);
    const H = bottom + (VR.page === 'main' ? 44 : 20);
    // background card
    g.fillStyle = '#121418'; g.beginPath(); rrect(g, 0, 0, VPW, H, 24); g.fill();
    g.fillStyle = '#e2622d'; g.fillRect(0, 24, 6, H - 48);
    head();
    if (VR.msgT > 0 && VR.msg) {
      g.font = '700 16px ' + F; const t = vrWrap(g, VR.msg, VPW - 64)[0] || '';
      g.fillStyle = 'rgba(226,98,45,.92)'; g.beginPath(); rrect(g, PAD, top - 4, W, 32, 9); g.fill();
      g.fillStyle = '#fff'; g.fillText(t, 30, top + 17);
    }
    for (let i = 0; i < VR.btns.length; i++) {
      const B = VR.btns[i];
      if (B.own) continue;
      const on = B.on && B.on(), hv = VR.hover === i;
      g.fillStyle = uiBtnCol(i, on, hv); g.beginPath(); rrect(g, B.x, B.y, B.w, B.h, 10); g.fill();
      if (hv) { g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 3; g.beginPath(); rrect(g, B.x + 1.5, B.y + 1.5, B.w - 3, B.h - 3, 9); g.stroke(); }
      let ox = 0; try { ox = uiBtnDeco(g, B) || 0; } catch (e) { }
      g.font = '700 18px ' + F; g.fillStyle = '#fff';
      const t = tr(typeof B.t === 'function' ? B.t() : B.t) + (on ? ' ✓' : '');
      let tw = g.measureText(t).width;
      if (tw > B.w - 12 - ox) { g.font = '700 15px ' + F; tw = g.measureText(t).width; }
      g.fillText(t, B.x + ox + (B.w - ox - tw) / 2, B.y + B.h / 2 + 6);
    }
    if (VR.page === 'main') {
      g.font = '14px ' + F; g.fillStyle = '#8b939c';
      g.fillText(VRC.lefty ? 'B — menu · press stick: X-ray / weapon wheel' : 'Y — menu · press stick: X-ray / weapon wheel', 24, H - 18);
    }
    if (VR.page === 'more') {
      // the controls, for whoever needs them, on the page that has room
      const LG = (VRC.lefty ? VRLEGL : VRLEG).slice(0, 5);
      let ly = H + 30;
      const lines = [];
      g.font = '15px ' + F;
      for (const t of LG) lines.push(...vrWrap(g, tr(t), VPW - 48));
      const H2 = H + 18 + lines.length * 21;
      g.fillStyle = '#121418'; g.beginPath(); rrect(g, 0, H - 24, VPW, H2 - H + 24, 24); g.fill();
      g.fillStyle = '#e2622d'; g.fillRect(0, H - 24, 6, H2 - H);
      g.fillStyle = '#8b939c';
      for (const t of lines) { g.fillText(t, 24, ly); ly += 21; }
      cut(H2); VP.tex.needsUpdate = true; return;
    }
    cut(H);
    VP.tex.needsUpdate = true;
  };
  return { cut, get height() { return cutH; } };
})();
window.__VRMENU = VRMENU;
