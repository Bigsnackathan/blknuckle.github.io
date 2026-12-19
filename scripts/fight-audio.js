/* ===== Fight atmosphere: crowd, referee and ring announcer =====
   - A live crowd in the Octagon and the Boxing Ring: a murmur that never loops audibly (made from many short
     random "voices" in noise), a roar that swells with the arena's cheer level (hits, knockdowns, the finish),
     and claps between rounds. All synthesised with Web Audio: no files to download.
   - A voice (the browser's speech engine, where it has one): the announcer opens the match and calls each round,
     the referee says "Fight!", counts a knockdown out loud, calls "Break!" and the result.
   Settings has switches for both. Embedded by scripts/embed-backyard-mode.mjs after fight-modes.js. */
const FAUDIO = (() => {
  const KEY = 'blk.faudio.v1';
  const S = { crowd: true, voice: true };
  try { Object.assign(S, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { } };
  const B = window.__BKF;
  const vol = () => (GFX.vol === undefined ? 1 : GFX.vol);
  const arena = () => window.__ARENAS && __ARENAS.cur;
  const live = () => { const a = arena(); return a && (a.kind === 'octagon' || a.kind === 'ring') && a.cheer; };

  /* ---------- crowd ---------- */
  let C = null;
  function noiseBuf(a, sec, fn) {
    const n = (a.sampleRate * sec) | 0, b = a.createBuffer(2, n, a.sampleRate);
    for (let ch = 0; ch < 2; ch++) fn(b.getChannelData(ch), a.sampleRate, ch);
    return b;
  }
  function build(a) {
    // murmur: lots of overlapping "talkers" — noise bursts shaped like syllables, each through its own formant
    const mur = noiseBuf(a, 9, (d, sr) => {
      const talkers = 70;
      for (let t = 0; t < talkers; t++) {
        const f = 260 + Math.random() * 900, q = Math.exp(-2 * Math.PI * f / sr * .35), c = 2 * Math.cos(2 * Math.PI * f / sr);
        let y1 = 0, y2 = 0, pos = (Math.random() * d.length) | 0;
        const amp = .02 + Math.random() * .03;
        while (pos < d.length) {
          const len = (sr * (.08 + Math.random() * .22)) | 0;
          for (let i = 0; i < len; i++) {
            const e = Math.sin(Math.PI * i / len), x = (Math.random() * 2 - 1) * e * amp;
            const y = x + c * q * y1 - q * q * y2; y2 = y1; y1 = y;
            d[(pos + i) % d.length] += y * .5;
          }
          pos += len + ((sr * Math.random() * .5) | 0);
        }
      }
    });
    // roar: broadband shouting noise, brighter
    const roar = noiseBuf(a, 7, (d) => {
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < d.length; i++) {
        const w = Math.random() * 2 - 1;
        b0 = .99765 * b0 + w * .099; b1 = .963 * b1 + w * .2965; b2 = .57 * b2 + w * 1.0526;
        d[i] = (b0 + b1 + b2 + w * .1848) * .11 * (.75 + .25 * Math.sin(i / 2400 + Math.random() * .3));
      }
    });
    const out = a.createGain(); out.gain.value = 0; out.connect(acOut(a)); // through the game's master bus (volume, limiter)
    const loop = (buf, f0, f1) => {
      const s = a.createBufferSource(); s.buffer = buf; s.loop = true;
      const hp = a.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = f0;
      const lp = a.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = f1;
      const g = a.createGain(); g.gain.value = 0;
      s.connect(hp); hp.connect(lp); lp.connect(g); g.connect(out); s.start();
      return { g, lp };
    };
    C = { a, out, mur: loop(mur, 160, 2400), roar: loop(roar, 350, 3800), clapT: 0, cheer: 0 };
  }
  function clap(n) {
    if (!C) return;
    const a = C.a, now = a.currentTime;
    for (let i = 0; i < n; i++) {
      const at = now + Math.random() * 1.6, len = .03;
      const s = a.createBufferSource();
      s.buffer = C.clapBuf || (C.clapBuf = noiseBuf(a, len, d => { for (let k = 0; k < d.length; k++) d[k] = (Math.random() * 2 - 1) * Math.exp(-k / (d.length * .18)); }));
      const bp = a.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 900 + Math.random() * 1400; bp.Q.value = 1.2;
      const g = a.createGain(); g.gain.value = .05 + Math.random() * .06;
      const p = a.createStereoPanner ? a.createStereoPanner() : null;
      s.connect(bp); bp.connect(g);
      if (p) { p.pan.value = Math.random() * 2 - 1; g.connect(p); p.connect(C.out); } else g.connect(C.out);
      s.start(at);
    }
  }
  function crowdTick(dt) {
    const on = S.crowd && live() && vol() > 0;
    if (!C) { if (!on || typeof AC === 'undefined' || !AC || AC.state !== 'running') return; try { build(AC); } catch (e) { return bugLog('crowd', e); } }
    const a = arena(), now = C.a.currentTime;
    const target = on ? 1 : 0; // the master bus applies the volume setting
    C.out.gain.setTargetAtTime(target, now, .4);
    if (!on) return;
    const ch = Math.min(1, a.cheer.v || 0);
    C.cheer += (ch - C.cheer) * Math.min(1, dt * 4);
    const F = B && B.F, fighting = F && F.active && F.phase === 'fight';
    C.mur.g.gain.setTargetAtTime(.55 + C.cheer * .3 + (fighting ? .1 : 0), now, .3);
    C.roar.g.gain.setTargetAtTime(Math.pow(C.cheer, 1.6) * .9, now, .12);
    C.roar.lp.frequency.setTargetAtTime(2200 + C.cheer * 2600, now, .2);
    // applause between rounds and at the end
    if (F && F.active && (F.phase === 'rest' || F.phase === 'over' || F.phase === 'intro')) {
      if ((C.clapT -= dt) <= 0) { C.clapT = 1.4; clap(F.phase === 'rest' ? 10 : 26); }
    }
  }

  /* ---------- voice ---------- */
  const synth = window.speechSynthesis;
  let voice = null;
  function pickVoice() {
    if (!synth) return;
    const vs = synth.getVoices().filter(v => /^en/i.test(v.lang));
    voice = vs.find(v => /male|daniel|david|george|alex|fred|guy/i.test(v.name)) || vs[0] || null;
  }
  if (synth) { pickVoice(); try { synth.addEventListener('voiceschanged', pickVoice); } catch (e) { } }
  function say(text, o = {}) {
    if (!S.voice || !synth || !(vol() > 0) || !live()) return;
    try {
      if (o.cut) synth.cancel();
      const u = new SpeechSynthesisUtterance(text);
      if (voice) u.voice = voice;
      u.rate = o.rate || 1.05; u.pitch = o.pitch || .8; u.volume = Math.min(1, vol() * (o.vol || 1));
      synth.speak(u);
    } catch (e) { }
  }
  const NUM = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];
  let lastCount = -1, introDone = false, lastPhase = '';
  if (B && B.on) {
    B.on((type, data) => {
      const F = B.F, mode = window.__FIGHT && __FIGHT.mode;
      if (type === 'phase') {
        const ph = F.phase;
        if (ph === 'intro' && !introDone && F.round <= 1) {
          introDone = true;
          const c = B.CFG;
          say(mode === 'mma' ? 'Ladies and gentlemen! ' + c.rounds + ' rounds of mixed martial arts. Fighting out of the blue corner, the challenger! And in the black corner, the Push!'
            : 'Ladies and gentlemen! ' + c.rounds + ' rounds of boxing. In the blue corner, the challenger! In the red corner, the Push!', { rate: 1.08, pitch: .7, cut: true });
        }
        if (ph === 'fight' && lastPhase !== 'fight') say(lastPhase === 'count' || lastPhase === 'pcount' ? 'Fight on!' : 'Fight!', { rate: 1.2, pitch: .85 });
        if (ph === 'count' || ph === 'pcount' || ph === 'fight') lastCount = -1;
        if (ph === 'rest') say('End of round ' + F.round + '.', { rate: 1.05 });
        lastPhase = ph;
      }
      if (type === 'round' && F.round > 1) say('Round ' + NUM[Math.min(10, F.round)] + '!', { rate: 1.05, pitch: .7, cut: true });
      if (type === 'finish') {
        // the judges' listener was added first, so F.result already holds their decision
        const r = F.result || {};
        const how = r.how ? String(r.how).replace(/^by /i, '') : '';
        const ten = lastCount >= 7 ? 'Ten! ' : '';
        say(ten + (r.won === null ? 'This fight is a draw!' : 'And the winner' + (how ? ', by ' + how : '') + (r.won ? ', the challenger!' : ', the Push!')), { rate: 1.02, pitch: .7, cut: true });
        lastCount = -1;
      }
    });
  }
  // BREAK! is called by the referee through the exported announce
  if (B && B.announce) {
    const ann = B.announce;
    B.announce = function (text, sec) { const r = ann.apply(this, arguments); if (/BREAK/i.test(text)) say('Break!', { rate: 1.25, pitch: .9, cut: true }); return r; };
  }
  function countTick() {
    const F = B && B.F;
    if (!F || !F.active) { introDone = false; lastPhase = ''; return; }
    if (F.phase !== 'count' && F.phase !== 'pcount') return;
    const n = Math.floor(F.count || 0);
    if (n !== lastCount && n >= 1 && n <= 10) { lastCount = n; say(NUM[n], { rate: 1.1, pitch: .85, cut: true }); }
  }

  const FA_frame = frame;
  frame = function (rdt, dt) {
    FA_frame(rdt, dt);
    try { crowdTick(rdt); countTick(); } catch (e) { bugLog('fight audio', e); }
  };
  setTimeout(() => {
    try {
      const cfg = document.getElementById('cfg'); if (!cfg) return;
      const row = document.createElement('div'); row.className = 'row';
      row.innerHTML = '<label style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="faC"> Crowd sound</label><label style="display:flex;gap:8px;align-items:center;margin-left:12px"><input type="checkbox" id="faV"> Referee &amp; announcer voice</label>';
      cfg.appendChild(row);
      const c = row.querySelector('#faC'), v = row.querySelector('#faV');
      c.checked = S.crowd; v.checked = S.voice;
      c.onchange = () => { S.crowd = c.checked; save(); };
      v.onchange = () => { S.voice = v.checked; save(); if (!S.voice && synth) synth.cancel(); };
    } catch (e) { }
  }, 0);
  return { S, say, clap, get C() { return C; } };
})();
window.__FAUDIO = FAUDIO;
