// Clean cuts. The blade system normally needs energy or sawing to get through tissue and bone.
// A swing faster than MCUT.v (m/s) gets MCUT.k times the cutting energy, so it follows the blade straight
// through a limb or the neck; the trunk only takes a deep wound (MCUT.part). A running chainsaw cuts MCUT.cs
// times faster. The patches that use this live in embed-backyard-mode.mjs.
var MCUT = { v: 3, k: 30, cs: 18, part: { pelvis: .02, belly: .02, chest: .015 } };
window.__MCUT = MCUT;
