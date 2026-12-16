// The VR wrist panel's main page, laid out as one tidy 3-column grid under the read-out:
//   Loadout · Backyard fight · weapon      Teams · Body · Settings      Reset · Seated · + Dummy
//   Clean blood · Hands & weapons · X-ray  Disable AI · Invisible · ◀ Time ▶      Waves · Raid · Shop · Exit VR
// It takes the buttons the other modules made for the page and only moves them, so nothing is lost.
// Embedded last by scripts/embed-backyard-mode.mjs.
(() => {
  const VM_vrBtns = vrBtns;
  vrBtns = function () {
    const B = VM_vrBtns();
    if (VR.page !== 'main') return B;
    const med = B.filter(b => b.h === 38 && (b.y === 394 || b.y === 438));
    const at = (x, y) => B.find(b => b.x === x && b.y === y);
    const core = [];
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) core.push(at(18 + c * 161, 500 + r * 56));
    const yard = B.find(b => b.y === 448 && b.w === VPW - 36);
    const load = B.find(b => b.y === 504 && b.w === VPW - 36);
    const ai = at(18, 668), ghost = at(179, 668);
    const time = B.filter(b => b.y === 668 && b.x >= 340);
    const go = p => () => { VR.page = p; vrPanel(); };
    const teams = { t: 'Teams', fn: go('teams') }, body = { t: 'Body', fn: go('body') };
    const grid = [
      [load, yard, core[6]],
      [teams, body, core[7]],
      [core[0], core[1], core[2]],
      [core[3], core[4], core[5]],
      [ai, ghost, 'time'],
      window.__MODES ? [...__MODES.vrRow(), core[8]] : [core[8]]
    ];
    // with a medical tool in hand its tool row sits above, so the grid starts lower and packs tighter
    const top = med.length ? 484 : 414, step = med.length ? 44 : 52, h = med.length ? 40 : 46;
    const W = VPW - 36, w = (W - 20) / 3;
    const out = med.slice();
    grid.forEach((row, r) => {
      const y = top + r * step;
      if (row.length === 1) { if (row[0]) out.push(Object.assign({}, row[0], { x: 18, y, w: W, h })); return; }
      // the last row: Waves · Raid · Shop · Exit VR in four narrower columns
      if (row.length === 4) { const w4 = (W - 30) / 4; row.forEach((b, c) => { if (b) out.push(Object.assign({}, b, { x: 18 + c * (w4 + 10), y, w: w4, h })); }); return; }
      row.forEach((b, c) => {
        const x = 18 + c * (w + 10);
        if (b === 'time') {
          if (time.length === 3) {
            const [l, m, rr] = time;
            out.push(Object.assign({}, l, { x, y, w: 36, h }), Object.assign({}, m, { x: x + 40, y, w: w - 80, h }), Object.assign({}, rr, { x: x + w - 36, y, w: 36, h }));
          } else for (const t of time) out.push(Object.assign({}, t, { x, y, w, h }));
          return;
        }
        if (b) out.push(Object.assign({}, b, { x, y, w, h }));
      });
    });
    // anything a later module adds that the grid does not know about still gets a place at the bottom
    for (const b of B) if (!out.some(o => o.fn === b.fn) && !med.includes(b) && ![...core, yard, load, ai, ghost, ...time].includes(b)) out.push(b);
    return out;
  };
})();
