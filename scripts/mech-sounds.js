// Mechanical, material-based sound effects: everything is built from noise transients and short, damped
// resonances (latches, bolts, ratchets, wet thuds) instead of tones and sweeps. Buffers are rendered once.
// Embedded by scripts/embed-backyard-mode.mjs.
const MECH = (() => {
  const R = (a, b) => a + Math.random() * (b - a);
  const cache = {};

  // one metal or plastic contact: a very short noise hit that rings a few inharmonic resonances
  function contact(out, at, gain, pitch, ring) {
    const hit = sgNoise(.004, 1, 0, .0005);
    sgMix(out, sgBQ(hit, 'hp', 1600 * pitch), at, gain);
    for (const [f, q, a] of [[1150, 9, .9], [2380, 13, .75], [3920, 15, .5], [6100, 12, .3]]) {
      const x = sgN(ring), src = sgNoise(.0016, 1, 0, .0006);
      x.set(src.subarray(0, Math.min(src.length, x.length)));
      sgBQ(x, 'bp', f * pitch * R(.93, 1.07), q * 1.6);
      sgMix(out, x, at, gain * a * 5);
    }
  }
  // the dull body of an impact: low-passed noise, no tone
  function knock(out, at, gain, cut, tau) {
    const x = sgBQ(sgNoise(tau * 6, 1, .0006, tau), 'lp', cut);
    sgMix(out, sgBQ(x, 'lp', cut * 1.4), at, gain * 2.2);
  }
  function scrape(out, at, len, gain, f) {
    const x = sgNoise(len, 1, len * .3, len * .6);
    sgBQ(x, 'bp', f, 1.4);
    for (let i = 0; i < x.length; i++) x[i] *= .55 + .45 * Math.sin(i * f / SND.sr * .22 + Math.random());
    sgMix(out, x, at, gain);
  }
  function wet(out, at, len, gain) {
    const x = sgNoise(len, 1, .008, len * .34);
    const f0 = R(500, 900);
    sgBQv(x, t => f0 + 900 * Math.abs(Math.sin(t * R(46, 52))) , 2.2);
    sgMix(out, x, at, gain);
    for (let i = 0; i < 7; i++) {
      const drop = sgBQ(sgNoise(.008, 1, 0, .0016), 'bp', R(900, 2600), 2.5);
      sgMix(out, drop, at + R(.01, len * .8), gain * R(.25, .7));
    }
  }

  const GEN = {
    magin() { const x = sgN(.2); scrape(x, 0, .05, .35, 2400); contact(x, .045, .7, .75, .05); knock(x, .047, .8, 700, .012); contact(x, .082, 1, .95, .06); return x; },
    magout() { const x = sgN(.2); contact(x, 0, .65, 1.15, .03); contact(x, .024, .4, .8, .04); scrape(x, .03, .09, .4, 1700); knock(x, .03, .35, 900, .008); return x; },
    slback() { const x = sgN(.2); contact(x, 0, .4, 1.1, .03); scrape(x, .006, .085, .55, 3100); contact(x, .088, .85, .82, .06); knock(x, .09, .5, 1100, .008); return x; },
    slfwd() { const x = sgN(.2); scrape(x, 0, .025, .45, 3600); contact(x, .024, 1, .9, .08); knock(x, .025, .9, 900, .012); contact(x, .046, .35, 1.25, .04); return x; },
    lock() { const x = sgN(.09); contact(x, 0, .8, 1.3, .035); contact(x, .019, .35, 1.7, .025); return x; },
    shell() { const x = sgN(.12); contact(x, 0, .5, .9, .03); knock(x, .004, .45, 1500, .006); contact(x, .04, .7, 1.2, .035); return x; },
    action() { const x = sgN(.11); contact(x, 0, .65, 1, .03); scrape(x, .008, .022, .25, 4200); contact(x, .038, .55, .85, .04); knock(x, .038, .3, 1200, .006); return x; },
    rattle() { const x = sgN(.24); let t = 0; for (let i = 0; i < 6; i++) { contact(x, t, R(.18, .55), R(.8, 1.6), .025); t += R(.018, .045); } return x; },
    winch() { const x = sgN(.85); scrape(x, 0, .8, .22, 620); for (let t = 0, i = 0; t < .62; i++) { contact(x, t, .42, i % 2 ? .62 : .72, .03); knock(x, t, .28, 500, .006); t += .082 - .042 * (t / .62) * .8; } contact(x, .68, 1, .6, .09); knock(x, .682, 1, 500, .03); return x; },
    meat() { const x = sgN(.2); knock(x, 0, 1, R(380, 560), .018); wet(x, .006, .13, .55); return x; },
    crunch() { const x = sgN(.16); let t = 0; for (let i = 0; i < 6; i++) { sgMix(x, sgBQ(sgNoise(.006, 1, 0, .0009), 'bp', R(1700, 4200), 1.6), t, 1 - i * .11); t += R(.004, .016); } knock(x, 0, .9, 500, .014); return x; },
    splat() { const x = sgN(.42); knock(x, 0, 1.1, 420, .03); wet(x, .004, .3, .85); return x; },
    drip() { const x = sgN(.06); sgMix(x, sgBQ(sgNoise(.02, 1, .001, .004), 'bp', R(1100, 2100), 4)); knock(x, 0, .25, 700, .004); return x; },
    boom() { const x = sgN(.4); knock(x, 0, 1.2, 240, .05); knock(x, .002, .6, 900, .022); contact(x, .012, .25, .6, .05); return x; }
  };
  const VARIANTS = { meat: 3, crunch: 3, splat: 3, drip: 3, rattle: 2 };

  // the real recording of the same thing, once real-sfx.js has loaded them (action: a hard knock)
  const REAL = { magin: 'magin', magout: 'magout', slback: 'slback', slfwd: 'slfwd', lock: 'lock', shell: 'shell', rattle: 'rattle', winch: 'winch', meat: 'meat', crunch: 'crunch', splat: 'splat', drip: 'drip', boom: 'boom0', action: 'skull' };
  function buffer(name) {
    const a = AC;
    if (!a) return null;
    sndInit(a);
    const real = window.SFXR && REAL[name] && SFXR.pick(REAL[name]);
    if (real) return real;
    let L = cache[name];
    if (!L) {
      L = cache[name] = [];
      for (let i = 0; i < (VARIANTS[name] || 1); i++) {
        const x = sgNorm(sgFade(GEN[name](), .012), .92);
        const b = a.createBuffer(1, x.length, SND.sr);
        b.getChannelData(0).set(x);
        L.push(b);
      }
    }
    return L[Math.random() * L.length | 0];
  }

  let lastT = {};
  function play(name, pos, gain, opt) {
    const b = buffer(name);
    if (!b) return;
    // never stack the same sound on the same instant
    const now = AC.currentTime;
    if (now - (lastT[name] || -1) < .025) return;
    lastT[name] = now;
    sndPlay(b, pos || null, Object.assign({ g: gain === undefined ? .7 : gain, wet: .14, ref: 1.6, rate: R(.95, 1.05), tag: name }, opt));
  }

  /* ---------- hook into the game ---------- */
  // handling clicks of every gun (the recorded pistol sounds still take priority)
  const MS_g7Buf = g7Buf;
  g7Buf = function (k) { return GEN[k] ? buffer(k) : MS_g7Buf(k); };

  // synthesised thumps (oscillator sweeps) become real knocks
  thump = function (f0, dur, gain) {
    const b = buffer(f0 > 160 ? 'action' : 'meat');
    if (b) sndPlay(b, null, { g: Math.min(1, gain * 1.1), rate: clamp(f0 / (f0 > 160 ? 230 : 95), .7, 1.35), wet: .1, tag: 'thump' });
  };

  // other tone-based effects: dry fire, footsteps and body falls
  SGEN.dry = () => { const x = sgN(.08); contact(x, 0, .8, 1.25, .03); return sgNorm(x, .75); };
  SGEN.step = (v, k) => {
    const x = sgN(.22), hard = k !== 1;
    const hit = (t, g) => {
      sgMix(x, sgBQ(sgNoise(.006, 1, 0, hard ? .001 : .0018), 'bp', (hard ? 2900 : 1700) * R(.9, 1.1), .9), t, g * (hard ? .7 : .45));
      knock(x, t, g * .75, 520, .012);
      sgMix(x, sgBQ(sgNoise(.05, .2, .002, .015), 'lp', 1700), t + .002, g);
    };
    hit(0, 1); hit(R(.062, .095), R(.4, .55));
    return sgFade(sgNorm(x, .9), .03);
  };
  SGEN.fall = (v, k) => {
    const x = sgN(.4);
    if (k === 2) { knock(x, 0, 1, 900, .012); sgMix(x, sgBQ(sgNoise(.01, 1, 0, .0015), 'bp', 1500, 1.4)); }
    else { knock(x, 0, k === 0 ? 1.2 : .7, k === 0 ? 330 : 600, k === 0 ? .04 : .02); sgMix(x, sgBQ(sgNoise(.04, .6, .0003, .006), 'bp', 1400, .8)); sgMix(x, sgBQ(sgNoise(.18, .14, .004, .045), 'lp', 1300), .004); }
    return sgFade(sgNorm(x, .95), .04);
  };
  for (const key in SND.bank) delete SND.bank[key];

  // the action cycling behind every shot; the Draco also gets a heavier report
  const MS_sfxShot = sfxShot;
  sfxShot = function (W) {
    MS_sfxShot(W);
    const draco = window.__DRACO && __DRACO.on && wi === 1, sniper = W.sniper && wi === 1;
    if (draco || sniper) play('boom', null, sniper ? 1 : .7, { wet: sniper ? .45 : .3 });
    // a bolt gun has no action cycling on its own: the bolt is worked afterwards
    if (W.pel <= 1 && !sniper) play('action', null, draco ? .42 : .3, { at: .035, wet: .06 });
  };

  const MS_setW = setW;
  setW = function (i) {
    const before = window.__curW ? __curW() : wi;
    MS_setW(i);
    if ((window.__curW ? __curW() : wi) !== before) play('rattle', null, .35);
  };

  const MS_hitDoll = hitDoll;
  hitDoll = function (d, obj, pt, nrm, dir, W, dist, budget) {
    const r = MS_hitDoll(d, obj, pt, nrm, dir, W, dist, budget);
    play('meat', pt, .75, { ref: 2.5 });
    if (obj.userData.k === 'head') play('crunch', pt, .8, { ref: 2.5 });
    return r;
  };
  const MS_bluntHit = bluntHit;
  bluntHit = function (d, k, P, N, V, o) {
    const r = MS_bluntHit(d, k, P, N, V, o);
    if (r && !(o && o.fall) && (r.E || 0) > 6) {
      play('meat', P, clamp(r.E / 40, .25, .9), { ref: 2 });
      if (k === 'head' && r.E > 22) play('crunch', P, .6, { ref: 2 });
    }
    return r;
  };

  return { play, buffer, names: Object.keys(GEN) };
})();
window.MECH = MECH;
