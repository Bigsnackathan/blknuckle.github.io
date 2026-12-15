// Time scale from 0.2x to 10x with back / forward arrows (2D toolbar, [ and ] keys, VR panel).
// Below 1x the frame time is scaled; above 1x the engine runs extra simulation steps per frame (GTW).
const TIMECTL = (() => {
  const SPEEDS = [.2, .25, .5, .75, 1, 2, 3, 5, 10];
  let idx = SPEEDS.indexOf(1);
  const label = s => '×' + (s < 1 ? String(s).replace(/^0/, '') : s);
  function apply(quiet) {
    const s = SPEEDS[idx];
    if (s <= 1) { TSC = s; twSet(1, true); }
    else { TSC = 1; twSet(s, true); }
    const v = document.getElementById('twv');
    if (v) v.textContent = label(s);
    const b = document.getElementById('bTime');
    if (b) b.classList.toggle('on', s !== 1);
    if (!quiet) toast('Time ' + label(s));
  }
  function step(k) { idx = clamp(idx + k, 0, SPEEDS.length - 1); apply(); }
  function set(s) { const i = SPEEDS.indexOf(s); if (i >= 0) { idx = i; apply(true); } }

  // toolbar: ◀ Time ×1 ▶
  const bt = document.getElementById('bTime');
  if (bt) {
    bt.onclick = e => { e.stopPropagation(); idx = SPEEDS.indexOf(1); apply(); };
    const mk = (t, k) => {
      const b = document.createElement('button');
      b.className = 'btn tArrow'; b.textContent = t;
      b.onclick = e => { e.stopPropagation(); step(k); };
      return b;
    };
    const wrap = document.createElement('div');
    wrap.className = 'tGroup';
    bt.parentNode.insertBefore(wrap, bt);
    wrap.append(mk('◀', -1), bt, mk('▶', 1));
    const st = document.createElement('style');
    st.textContent = '.tGroup{display:flex;gap:4px;align-items:stretch}.tGroup #bTime{flex:1;min-width:0}.tGroup .tArrow{flex:0 0 36px;padding:0}';
    document.head.appendChild(st);
  }
  addEventListener('keydown', e => {
    if (/INPUT|SELECT|TEXTAREA/.test((e.target || {}).tagName || '')) return;
    if (e.code === 'BracketLeft') step(-1);
    else if (e.code === 'BracketRight') step(1);
  });

  // VR panel: the core Time button becomes ◀ Time ×n ▶
  const TC_vrBtns = vrBtns;
  vrBtns = function () {
    const B = TC_vrBtns();
    if (VR.page !== 'main') return B;
    const i = B.findIndex(b => b.x === 340 && b.y === 668);
    if (i >= 0) {
      const o = B[i];
      B.splice(i, 1,
        { t: '◀', x: o.x, y: o.y, w: 38, h: o.h, fn: () => step(-1) },
        { t: () => 'Time ' + label(SPEEDS[idx]), x: o.x + 41, y: o.y, w: o.w - 82, h: o.h, fn: () => { idx = SPEEDS.indexOf(1); apply(); }, on: () => SPEEDS[idx] !== 1 },
        { t: '▶', x: o.x + o.w - 38, y: o.y, w: 38, h: o.h, fn: () => step(1) });
    }
    return B;
  };
  apply(true);
  return { SPEEDS, step, set, get speed() { return SPEEDS[idx]; } };
})();
window.__TIME = TIMECTL;
