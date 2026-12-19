import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const root = process.cwd();
// order matters: each module wraps functions that the ones before it may already have wrapped
const sources = ['ragdoll-overhaul.js', 'limb-physics.js', 'head-reactions.js', 'arena-towers.js', 'push-skin.js', 'draco.js', 'sniper.js', 'mech-sounds.js', 'gore-fx.js', 'blood3d.js', 'armory.js', 'real-sfx.js', 'heavy.js', 'backyard-scene.js', 'backyard-mode.js', 'loadout.js', 'gloves.js', 'time-control.js', 'teams.js', 'combo.js', 'modes.js', 'world-maps.js', 'venues.js', 'arenas.js', 'slicing.js', 'gore-organs.js', 'gore-face.js', 'anatomy-plus.js', 'gore-parts.js', 'gore-limbs.js', 'organ-rip.js', 'wound-grab.js', 'wound-react.js', 'reflexes.js', 'ragdoll-realism.js', 'headshot-drop.js', 'gun-bench.js', 'wardrobe.js', 'avatar.js', 'fight-modes.js', 'fight-audio.js', 'vr-menu.js', 'start-menu.js', 'graphics.js', 'safety.js'];

// small edits to the core runtime that a module cannot make from outside (constants, hard-coded layout)
const patches = [
  // spectators in a fight venue cannot be cut
  ["for(const d of DOLLS){if(!d.skin)continue;if(d.sl&&d.sl.K&&d.sl.K.eng)continue;", "for(const d of DOLLS){if(!d.skin||d.crowd)continue;if(d.sl&&d.sl.K&&d.sl.K.eng)continue;"],
  // the main VR page's read-out stops above the button grid (vr-menu.js)
  ["(MEDF.d?438:482)", "(MEDF.d?438:404)"],
  // the VR panel's control hint fits the panel width
  ["'Grip — fist or grab · both hands on the neck + both triggers — strangle'", "'Grip — fist or grab · hands on neck + triggers — choke'"],
  // outfits: a Push can have its own clothed base texture instead of the shared bare skin
  ["cg.drawImage(d.dec?d.dec.c:SKINBASE,x,y,w,h,x,y,w,h)", "cg.drawImage(d.dec?d.dec.c:(d.outfit||SKINBASE),x,y,w,h,x,y,w,h)"],
  ["else{cg.drawImage(d.dec?d.dec.c:SKINBASE,0,0);", "else{cg.drawImage(d.dec?d.dec.c:(d.outfit||SKINBASE),0,0);"],
  ["D.g.drawImage(SKINBASE,0,0);D.n2=", "D.g.drawImage(d.outfit||SKINBASE,0,0);D.n2="],
  // slicing: check every point along the blade for a fast swing, and a fast chop or a running chainsaw goes straight through
  ["for(let i=0;i<N;i+=2){const L=vel[i].length()*dt;if(L<.012)continue;const n=Math.min(24,", "for(let i=0;i<N;i++){const L=vel[i].length()*dt;if(L<.008)continue;const n=Math.min(40,"],
  ["if(ve>1.2){K.E+=.5*MMASS*ve*ve*(1-.3*Math.min(1,vf/ve));", "if(ve>1.2){K.E+=.5*MMASS*ve*ve*(1-.3*Math.min(1,vf/ve))*(ve>MCUT.v?MCUT.k*(MCUT.part[C.k]||1):1);"],
  ["MBW.sl=csSlide(dt);", "MBW.sl=csSlide(dt)*MCUT.cs;"],
  // heavy melee weapons (heavy.js) get blood on them like the hammer
  ["s.kind==='hammer'||s.kind==='claw'||s.kind==='rod')wBloodAt(HGRP,MP,MN,pb)", "s.kind==='hammer'||s.kind==='claw'||s.kind==='rod'||BKIND[s.kind].hg)wBloodAt(HGRP,MP,MN,pb)"],
  // a very fast swing can move the blade more than 60 cm between two frames: still give it a speed (slicing.js)
  ["const ok=MBPF===MFR-1&&MBPV.length===N&&MBPV[N-1].distanceTo(P[N-1])<.6;", "const ok=MBPF===MFR-1&&MBPV.length===N&&MBPV[N-1].distanceTo(P[N-1])<MCUT.jump;"],
  // the closed beta at blacktop-knuckles-beta.netlify.app serves this same build to code holders
  ["var _ok=(_h===''||", "var _ok=(_h===''||_h==='blacktop-knuckles-beta.netlify.app'||"],
  ["if(!has('pelvis')&&d.alive){d.legs=[0,0];die(d,'тело рассечено')}", "if(!has('pelvis')&&d.alive){d.legs=[0,0];if(window.__LIMB&&has('chest'))__LIMB.severWaist(d,'slice');else die(d,'тело рассечено')}"],
  ["for(const c of CRW){const Q=P[c[0]];if(Q.loose)continue;", "if(!(window.__LIMB&&__LIMB.drive(d,P,Dx,Dz,vt,side,ph,pls,dt,gy)))for(const c of CRW){const Q=P[c[0]];if(Q.loose)continue;"],
  // VR: walking off an edge is a real fall, not a slow glide down
  ["if(Math.abs(g-fy)>.003)vrMove(0,(g-fy)*Math.min(1,dt*9),0);", "if(g<fy-.25||VR.fvy<0){VR.fvy=(VR.fvy||0)-9.8*dt;const s=Math.max(g-fy,VR.fvy*dt);vrMove(0,s,0);if(fy+s<=g+.001)VR.fvy=0}else if(Math.abs(g-fy)>.003)vrMove(0,(g-fy)*Math.min(1,dt*9),0);"],
  // markings on the slide follow the new name
  ["g.fillText('GLOCK',", "g.fillText('GLOX',"],
  ["g.fillText('19',X(99)", "g.fillText('X1',X(99)"],
  ["g.fillText('Gen5',", "g.fillText('MK2',"],
  ["g.fillText('AUSTRIA',", "g.fillText('BLACKTOP',"],
  // bigger, taller test chamber
  ['const ROOM=14,RXO=ROOM-9.8,HGT=5,', 'const ROOM=22,RXO=ROOM-9.8,HGT=16,'],
  ['for(let m=-13;m<=13;m++){', 'for(let m=-21;m<=21;m++){'],
  ['for(const x of[-11,-6.6,-2.2,2.2,6.6,11]){', 'for(const x of[-17.6,-11,-4.4,4.4,11,17.6]){'],
  // the weapon menus can show a gun that shares another gun's slot
  ['function setW0(i){', 'function curW(){return window.__curW?window.__curW():wi}\nfunction setW0(i){'],
  ['cur=i===wi,po=pp*16', 'cur=i===curW(),po=pp*16'],
  ['on:()=>wi===i,ic:i', 'on:()=>curW()===i,ic:i'],
  ["b.className='btn'+(i===wi?' on':'')", "b.className='btn'+(i===curW()?' on':'')"],
  ['setW(wi+1)', 'setW(curW()+1)'],
  ['setW(wi+(e.deltaY>0?1:-1))', 'setW(curW()+(e.deltaY>0?1:-1))']
];
const source = (await Promise.all(sources.map(name => readFile(path.join(root, 'scripts', name), 'utf8')))).join('\n');
const files = ['index.html', 'blacktop-knuckles.html'];
const begin = '/* BACKYARD_MODE_BEGIN */';
const end = '/* BACKYARD_MODE_END */';

for (const file of files) {
  const htmlPath = path.join(root, file);
  const html = await readFile(htmlPath, 'utf8');
  const match = html.match(/var _b="([A-Za-z0-9+/=]+)";/);
  if (!match) throw new Error(`Could not find encoded runtime in ${file}`);

  let runtime = Buffer.from(match[1], 'base64').toString('utf8');
  const oldStart = runtime.indexOf(begin);
  if (oldStart !== -1) {
    const oldEnd = runtime.indexOf(end, oldStart);
    if (oldEnd === -1) throw new Error(`Incomplete backyard-mode marker in ${file}`);
    const blockStart = oldStart > 0 && runtime[oldStart - 1] === '\n' ? oldStart - 1 : oldStart;
    let blockEnd = oldEnd + end.length;
    if (runtime[blockEnd] === '\n') blockEnd++;
    runtime = runtime.slice(0, blockStart) + '\n' + runtime.slice(blockEnd);
  }

  for (const [from, to] of patches) {
    if (runtime.includes(to)) continue;
    if (!runtime.includes(from)) throw new Error(`Patch target not found in ${file}: ${from}`);
    runtime = runtime.replaceAll(from, () => to);
  }

  const anchor = /applyLang\(\);\s*\nrd\.setAnimationLoop\(loop\)/;
  if (!anchor.test(runtime)) throw new Error(`Could not find runtime injection point in ${file}`);
  const block = `${begin}\n${source}\n${end}\n`;
  // a function replacer keeps a literal $ in the modules ($' and $& are patterns in a replacement string)
  runtime = runtime.replace(anchor, () => `applyLang();\n${block}rd.setAnimationLoop(loop)`);
  const encoded = Buffer.from(runtime, 'utf8').toString('base64');
  await writeFile(htmlPath, html.replace(match[1], () => encoded));
  console.log(`Embedded backyard mode in ${file}`);
}
