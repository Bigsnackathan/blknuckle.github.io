/* ===== Real recorded sound effects =====
   Every gunshot, reload, hit, bone break, scream, footstep and explosion now plays a real recording
   (CC0 recordings from OpenGameArt and The Free Firearm Sound Library; see assets/sfx/CREDITS.md)
   instead of a sound synthesised in code. The recordings are packed into assets/sfx/sounds.bin
   (one download); sounds.json says where each take starts. Until they have loaded, and if they
   fail to load, the game keeps its old sounds. */
const SFXR = (() => {
  const BASE = 'assets/sfx/';
  const B = {}, last = {};
  let started = false, ready = false, err = null;
  const R = (a, b) => a + Math.random() * (b - a);

  function start() {
    const a = AC;
    if (started || !a) return;
    started = true;
    sndInit(a);
    Promise.all([fetch(BASE + 'sounds.json').then(r => r.json()), fetch(BASE + 'sounds.bin').then(r => r.arrayBuffer())])
      .then(([idx, bin]) => Promise.all(Object.entries(idx).map(([k, L]) => Promise.all(L.map(([o, n], i) => new Promise(res => {
        const ok = b => { (B[k] = B[k] || [])[i] = b; res(); };
        try {
          const p = a.decodeAudioData(bin.slice(o, o + n), ok, () => res());
          if (p && p.catch) p.catch(() => res());
        } catch (e) { res(); }
      }))))))
      .then(() => { for (const k in B) B[k] = B[k].filter(Boolean); ready = true; })
      .catch(e => { err = String(e); });
  }
  // the AudioContext only exists after the first tap or key press
  const poll = setInterval(() => { if (AC) { start(); clearInterval(poll); } }, 400);

  const has = k => !!(B[k] && B[k].length);
  function pick(k) {
    const L = B[k];
    if (!L || !L.length) return null;
    let i = Math.random() * L.length | 0;
    if (L.length > 2 && i === last[k]) i = (i + 1) % L.length;   // never the same take twice in a row
    last[k] = i;
    return L[i];
  }
  function play(k, p, o) {
    const b = pick(k);
    if (!b) return null;
    if (window.__SFXR_LOG) window.__SFXR_LOG.push(k);
    return sndPlay(b, p || null, Object.assign({ tag: k }, o));
  }

  /* ---------- guns ---------- */
  const SHOT = {
    glox: { g: .95, wet: .28 },
    rifle: { g: .85, wet: .26, dur: .95 },
    draco: { g: 1, wet: .32, rate: .97 },
    shotgun: { g: 1, wet: .3 },
    sniper: { g: 1, wet: .42 }
  };
  function gunKey(W) {
    if (W.sniper) return 'sniper';
    if (wi === 0) return 'glox';
    if (wi === 2 || W.pel > 1) return 'shotgun';
    if (wi === 1 && SHOT[DRACO.cur]) return DRACO.cur;
    return W.auto ? 'rifle' : 'glox';
  }
  const suppressed = () => {
    try { const g = ARMORY.equipped(); return !!(g && ARMORY.load[g].muzzle === 'Suppressor'); } catch (e) { return false; }
  };
  const RS_sfxShot = sfxShot;
  sfxShot = function (W) {
    const g = gunKey(W), S = SHOT[g];
    if (!has('shot_' + g)) return RS_sfxShot(W);
    sfxCnt('shot');
    if (suppressed() && has('shot_supp')) {
      // a suppressed shot is also a quiet one: hearShot (teams.js) only lets Pushes very close by hear it
      window.__QUIET = TNOW;
      play('shot_supp', null, { g: g === 'sniper' ? .85 : .7, rate: R(.96, 1.04) * (g === 'glox' ? 1.06 : 1), wet: .14, tag: 'shot' });
      return;
    }
    play('shot_' + g, null, { g: S.g, rate: (S.rate || 1) * R(.98, 1.02), wet: S.wet, dur: S.dur, tag: 'shot' });
  };
  const RS_sfxDry = sfxDry;
  sfxDry = function () { if (!play('dry', null, { g: .5, wet: .1, rate: R(.96, 1.04), tag: 'dry' })) RS_sfxDry(); };
  const RS_sfxPump = sfxPump;
  sfxPump = function (f) {
    if (!has('pumpb')) return RS_sfxPump(f);
    sfxCnt('pump');
    play(f ? 'pumpf' : 'pumpb', null, { g: .8, wet: .12, rate: R(.97, 1.03), tag: 'pump' });
  };

  /* ---------- bodies ---------- */
  // recorded keys of the original sound set that now have several real takes
  const REC = { punch: 'punch', slap: 'slap', stock: 'stock', fall: 'fall' };
  const RS_sndRec = sndRec;
  sndRec = function (k, p, o) {
    const r = REC[k];
    if (r && has(r) && !(o && (o.off !== undefined || o.dur !== undefined))) return play(r, p, o);
    return RS_sndRec(k, p, o);
  };
  const RS_sfxBone = sfxBone;
  sfxBone = function (p) {
    if (!has('bone')) return RS_sfxBone(p);
    sfxCnt('bone');
    play('bone', p || null, { g: .8, rate: R(.93, 1.08), wet: .18, ref: 1.6, tag: 'bone' });
  };
  // a body part hitting the floor: which part it was (sfxBlunt knows, the old synth did not)
  let floorPart = '';
  const RS_sfxBlunt = sfxBlunt;
  sfxBlunt = function (kind, E, bone, at, k, fall, ny, d) {
    floorPart = kind === 'floor' ? (k || '') : '';
    return RS_sfxBlunt(kind, E, bone, at, k, fall, ny, d);
  };
  const RS_sfxBlunt0 = sfxBlunt0;
  sfxBlunt0 = function (kind, E, bone, at) {
    let v = clamp(.25 + E / 60, .25, 1);
    if (kind === 'floor') {
      const head = floorPart === 'head', tor = /chest|belly|pelvis/.test(floorPart), key = head ? 'skull' : tor ? 'fall' : 'limb';
      if (!has(key)) return RS_sfxBlunt0(kind, E, bone, at);
      play(key, at || null, { g: v * (head ? .7 : tor ? .85 : .75), rate: R(.92, 1.08) * (tor ? .95 : 1.05), wet: .22, ref: 2, lp: 2500 + 15000 * v, tag: 'fall_' + key });
      if (bone) sfxBone(at);
      return;
    }
    const key = kind === 'palm' ? 'slap' : kind === 'stock' ? 'stock' : kind === 'hammer' || kind === 'claw' ? 'skull' : 'punch';
    if (!has(key)) return RS_sfxBlunt0(kind, E, bone, at);
    play(key, at || null, { g: v, rate: R(.94, 1.06), wet: .2, ref: 1.4, tag: 'blunt_' + key });
    if (bone) sfxBone(at);
  };
  const RS_sfxScream = sfxScream;
  sfxScream = function (p, lvl) {
    const key = lvl >= 1 ? (Math.random() < .3 && has('death') ? 'death' : 'scream') : 'grunt';
    const b = pick(key);
    if (!b) return RS_sfxScream(p, lvl);
    const rate = R(.94, 1.08);
    sndPlay(b, p, { g: lvl >= 1 ? .6 : lvl > .3 ? .45 : .35, rate, wet: .2, ref: 3, max: 32, tag: 'scream' });
    return b.duration / rate;
  };
  const RS_sfxSlash = sfxSlash;
  sfxSlash = function (dep) {
    if (!has('whoosh')) return RS_sfxSlash(dep);
    play('whoosh', null, { g: clamp(.12 + dep * 4, .12, .35), rate: R(2.5, 3), wet: .1, tag: 'slash' });
    RS_sndRec('stabW', null, { g: clamp(dep * 12, .05, .4), rate: 1.4, dur: .15, wet: .1 });
  };
  const RS_sfxSwish = sfxSwish;
  sfxSwish = function () { if (!play('whoosh', null, { g: .22, rate: R(2.6, 3.1), wet: .08, tag: 'swish' })) RS_sfxSwish(); };
  const RS_sfxWhoosh = sfxWhoosh;
  sfxWhoosh = function (v) {
    if (!play('whoosh', null, { g: clamp((v - 3.4) * .07, .04, .34), rate: clamp(1.5 + v * .12, 1.7, 2.9), wet: .1, tag: 'whoosh' })) RS_sfxWhoosh(v);
  };

  /* ---------- the synthesised bank (sndPick) ---------- */
  const PICK = { step: 'step', bone: 'bone', dry: 'dry', hiss: 'splat', beep: 'beep', detc: 'detc', gthud: 'gthud', pin: 'pin', spoon: 'spoon', ring: 'clink' };
  const PICKG = { hiss: .35 };   // a blood spurt: the splat takes are louder than the hiss was
  const RS_sndPick = sndPick;
  sndPick = function (n, k) {
    const r = n === 'boom' ? (k === 1 ? 'boom1' : 'boom0') : PICK[n];
    const b = r && pick(r);
    if (b && window.__SFXR_LOG) window.__SFXR_LOG.push('pick:' + r);
    if (b && PICKG[n]) return scaled(b, PICKG[n]);
    return b || RS_sndPick(n, k);
  };
  // a quieter copy of a take, made once
  const SC = new Map();
  function scaled(b, g) {
    let s = SC.get(b);
    if (!s) {
      s = AC.createBuffer(b.numberOfChannels, b.length, b.sampleRate);
      for (let c = 0; c < b.numberOfChannels; c++) { const d = b.getChannelData(c), o = s.getChannelData(c); for (let i = 0; i < d.length; i++) o[i] = d[i] * g; }
      SC.set(b, s);
    }
    return s;
  }

  return { start, has, pick, play, get ready() { return ready; }, get error() { return err; }, keys: () => Object.keys(B).filter(has) };
})();
window.SFXR = SFXR;
