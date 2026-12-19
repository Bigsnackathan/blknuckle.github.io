# Blacktop Knuckles

An original browser and VR physics game by **Bigsnackathan**.

Play at <https://bigsnackathan.github.io/blknuckle.github.io/>.

Source code is published under the [MIT License](LICENSE).

**Backyard Fight** (button at the top of the menu column) is a three-round boxing match in a fenced backyard, with knockdowns, a 10-count, blocking and three difficulty levels. A free-fight variant allows weapons.

Controls: Strike to punch, hold Block (or right mouse / V) to guard, Crouch to duck. In VR, keep your hands up by your face to block.

## Start menu and fight modes

The game opens on a title screen: **Play** (sandbox), **Fight modes**, **Waves · Raid**, **Loadout**, **Settings** and **Enter VR**. The ☰ Menu button or Esc brings it back. On a phone or a short window the tool column folds behind **More**.

**Fight modes** (start menu, or Fight modes on the VR wrist menu):
- **Boxing** in a raised ring (four spring ropes with ties, red / blue / neutral corners, turnbuckle pads, stools, steps, judges' tables, light trusses, a big screen, a crowd that cheers).
- **MMA** in the octagon (eight chain-link panels, each its own collider, padded posts with blue and red corners, a gate on a real hinge that is latched during a match, apron, judges, screen, crowd).
- **Octagon sandbox**: the cage with its gate open and two dummies.
- **Training**: a gym with four heavy bags that swing on their hooks and measure each punch (count, last, best kg) and a dummy.
- A match setup screen sets the preset or custom rounds (1–12), round length (0:30–5:00), rest, opponent level, referee, your gloves and both glove colours. In VR a match starts with the saved settings.
- The referee keeps to the side of the fighters, breaks clinches, walks over and counts a knockdown with his arm (the count shows over his head), waves off a stoppage and raises his arm to the winner. Three judges score each round on the damage dealt and the knockdowns, and a decision shows their cards (unanimous, split or draw).
- Fight modes are non-graphic: no blood, wounds or dismemberment, sweat flies instead.

**Gloves** (Loadout → Gloves, the match setup, or the VR gloves page): an open-finger MMA glove, a hook-and-loop boxing glove and a pro lace-up glove with a long cuff, each with its own model, in seven colours. They go on your VR hands, your fists on a screen and the opponent's hands. Fit sliders move them on each VR hand. An option lets you wear them outside fights.

**VR wrist menu**: a compact main page (no Push stats), More for the rest and the controls, Fight modes, and the fight's round, clock and condition in the header during a match.

## Lighting, sound and reflexes

- **Studio lighting** (`scripts/graphics.js`): soft filmic colour (ACES) plus every map is also lit by a soft image-based light room tinted from
  the map's own sky, so bodies look round instead of flat, even in Night Lab. Settings has a switch.
- **Quest speed**: indoor arenas skip the dim sun's shadow pass (the arena spotlight casts the shadows), the crowd
  uses lighter heads, and in the headset only 55% of the crowd is drawn, thinned evenly.
- **Fight atmosphere** (`scripts/fight-audio.js`): a live crowd in the Octagon and the Boxing Ring (a murmur, a roar
  that swells with hits and knockdowns, applause between rounds), all synthesised. A ring announcer opens the match
  and calls the rounds; the referee says "Fight!", counts knockdowns out loud, calls "Break!" and the result (uses the
  device's speech voice where it has one). Both can be switched off in Settings.
- **Protective reflexes** (`scripts/reflexes.js`): a Push that sees a fist or a melee swing coming throws its
  forearms up to cover its face and turns away, after a human reaction delay, so fast jabs can still land. In VR it
  reacts to your real hand speed; on screen to your swings. A Push that was hit stays wary and covers up faster.

### Headshots
A headshot that kills or knocks a Push out drops it where it stands: the knees buckle and it folds forward, to a side
or (less often) back, instead of tipping backwards like a plank. Brain posturing, if any, starts once it is down
(`scripts/headshot-drop.js`).

## Android / VR APK

Download the signed packages:

- [Android APK](https://bigsnackathan.github.io/blknuckle.github.io/blacktop-knuckles.apk)
- [Meta Quest immersive APK](https://bigsnackathan.github.io/blknuckle.github.io/blacktop-knuckles-quest.apk)
- [Meta Quest ZIP](https://bigsnackathan.github.io/blknuckle.github.io/blacktop-knuckles-quest.zip)

The Android APK is a 2D Trusted Web Activity. The separate Quest APK is configured for Meta Horizon OS immersive mode and launches in the Quest VR app category; it still uses WebXR internally to access headset tracking and controllers. Both load the live game at <https://bigsnackathan.github.io/blknuckle.github.io/>, so game commits appear after they are deployed and the app reloads. An internet connection is required. Changes to the Android wrapper itself require downloading and installing a new APK.

**Test chamber** has three drop towers (4 m, 7 m, 10.5 m). Stand on a green pad to ride up (a held Push comes with you), and on the blue pad to come back down. A Push waits on the deck when you arrive.

**Draco** is a short AK pistol with a 40-round magazine, in the weapon list next to the rifle.

**Sniper** is a bolt-action rifle on a black chassis with a tan adjustable stock, M-LOK handguard, fluted barrel, ported brake, folding bipod and a 5-round magazine. Its 6x scope is a real magnified sight: the scope has its own camera that draws into the eyepiece, with a mil-dot reticle, both on screen and in the headset. Every red dot is parallax-free, so the dot stays on the target wherever your eye is. Bullets from a gun with a scope or red dot land exactly where the reticle or dot sits. On a computer, hold the right mouse button or Z to aim down the sight; on a phone, tap Aim. In VR, just bring the scope or dot up to your eye. Loadout → Guns → Sniper changes the stock colour, scope or red dot, brake or suppressor, bipod and laser.

**Sound** comes from real recordings instead of sounds made in code: each gun fires its own recorded shots (a Walther pistol for the Glox, AK-47 takes for the rifle and Draco, Mossberg and Nova shotguns, Tikka and Savage bolt rifles for the sniper, and real suppressed shots), and reloads, slides, pumps, shells, punches, slaps, body falls, bone breaks, gore, screams, footsteps, grenades and bombs are recorded too, with several takes of each so nothing repeats. All of them are CC0 recordings, listed with their authors in `assets/sfx/CREDITS.md`, and they load as one small file (`assets/sfx/sounds.bin`, about 1.6 MB).

**Combos** score every brutal move: kills, headshots, heart shots, head pops, decapitations, dismemberment, gutting, melee and blade kills, explosions, slow-motion kills, long shots, payback on the Push that took your gun, and double/triple kills and massacres. Each move within 4 seconds of the last raises the multiplier up to x10. The feed sits at the top right, and in VR on a small display above your left wrist. Points earn cash.

**Waves · Raid · Shop** (red button under Backyard fight, Loadout → Modes, or the VR panel's bottom row): Waves sends ever bigger, better-armed waves at you on the current map (melee first, then grabbers, pistols, rifles and shotguns); clearing one heals you and refills your guns. Raid puts guards around the map who wander until they hear gunfire, plus a target with a gold headband; take them all out and reach the green exit, with a bonus if nobody heard you. The Shop spends your cash on Armour I and II, Adrenaline (slow motion at a x5 combo), Quick hands and a gold finish for the melee weapons.

The additions are maintained in `scripts/` (ragdoll, head reactions, towers, Push skin, Draco, sounds, gore and the backyard); run `node scripts/embed-backyard-mode.mjs` to update both game pages.

## Loadout, guns and maps

- **Loadout board** stands near the spawn point. Open the menu with the Loadout button or the B key (VR: wrist menu, Loadout). Choose name, glove colour, gun parts and map. The Body tab dresses your character: outfit presets (Casual, Soldier, Winter, Cowboy, Suit, Gym, Astronaut, Firefighter, Pirate, Tactical, Streetwear, Iron Skulls, Neon Vipers) or single pieces (skin tone, top and colour, pants, shoes, gloves, hat, face, neck, back, vest, belt), with a live front view. Pushes can wear their shorts or random outfits, and each team has its own Outfit setting (uniform in the team colour, any preset, random or shorts), so you can run gang wars like Iron Skulls vs Neon Vipers.
- Suppressors are quiet: Pushes more than about 6 m away don't hear a suppressed shot.
- You have a full body on the same rig as the Pushes. It walks with you, wears your outfit and casts your shadow; look down to see it. In VR its arms follow your controllers.
- **Glox** pistol family: Glox 17, 19, 34 and 40. Slide, frame and magazine base colours; extended (33) and drum (50) magazines; red dot sight, compensator or suppressor, flashlight, laser, and a full-auto switch. Each part has its own mount point, so any combination fits without overlapping.
- Red dot, muzzle devices, light and laser also fit the Draco, rifle and shotgun where they have a mount. Draco gets furniture colours and a 75-round drum.
- Maps: Test Chamber, Sunset Roof, Night Lab, Overcast Yard, Trenches, City, Backyard, Castle Arena, School Bathroom and School Yard. Trenches is a battlefield with two trench lines, bunkers, wire and craters. City has streets, cars, shops, a warehouse and two-storey apartments you can walk into and climb.
- Performance: the venue crowds are baked into still statues (one or two draw calls each, no skeleton, physics or AI), which halves the draw calls in the school maps and cuts their physics time by about three quarters. The scope only renders its picture while you are looking through it.
- Fight venues: Castle Arena is you against one Push inside a walled courtyard with BK banners, torches and a fenced ring. School Bathroom and School Yard put you against one aggressive Push while a crowd of Pushes watches. The crowd is solid (you can't walk through it) but can't be hurt, grabbed or knocked over. End fight takes you out of the venue.
- Team Pushes find their way around buildings, cover and trench walls with pathfinding.
- Teams (Loadout → Teams, or VR menu → Loadout → Teams and battles): pick your side (Neutral, Red or Blue), team colours, each team's weapon (Fists, Knife, Bat, Grabber, Glox, Draco, Shotgun, or Mixed for a bit of everything), behaviour (Aggressive, Wander, AI off) and size, then Start battle. No friendly fire. Wanderers join in when they hear a shot, get shot or see a gun pointed at them. If you wear a colour the other side comes for you; you respawn after being taken out. Knife and bat Pushes rush in and swing; Grabbers go for your gun and wrestle it out of your hands unless you hit them or back off (then they shoot you with it). Gunmen run behind cover to reload or when they are hurt, then pop back out. Badly hurt Pushes run, beg on their knees with their hands up, or play dead and sneak off once you look away.
- Time: ◀ ▶ arrows next to the Time button (or [ and ]) step from ×0.2 to ×10.
- Gun bench: the Guns tab shows the gun in 3D; drag to turn it, tap a dot to change that part.
- Heavy weapons sit after the sniper in the weapon list: Sledgehammer, Bat, Crowbar (with a tearing hook) and Pitchfork (four tines that puncture). Each has its own weight and hit profile; in VR the heavy head trails a fast wrist turn and has to be swung through, and a sledgehammer breaks bones and knocks out far harder than the hammer.
- Fast machete swings cut straight through limbs, however fast you swing: the blade is tracked along its whole path between frames, so even a swing that crosses a neck in one frame takes the head off. A fast swing leaves a white trail; a clean cut kicks the controller, bursts blood both ways and dips time for a moment; a running chainsaw cuts quickly. Deep belly cuts can spill bowel, and a cut through the trunk drops the organs it opens (liver, stomach, kidneys, heart, lungs) as wet, bleeding physical organs. Standing Pushes press a hand onto their worst wound. Where a Push is hit decides how it goes down: a heart shot drops it within a couple of seconds; a cut or shot throat makes it clamp both hands on its neck and cough blood before it collapses; a gut wound doubles it over holding its belly until it sinks and crawls away; a leg wound makes it limp.
- A Push on the ground moves only with the limbs it still has touching the floor: a planted hand pulls the shoulders up to it, a lower leg pushes the hips. One arm means a lurching crawl, no legs means dragging on the arms, no arms means worming on the legs. Cut through the waist and the upper half drags itself on its hands until it bleeds out. Fast-flying bodies can't pass through walls.
- **Realistic ragdolls.** Bullets push with their real momentum, a hit makes a Push take a short step rather than stagger across the room, knockdowns start with a small shove and gravity does the rest, flesh does not bounce, and a limp body's limbs are damped like soft tissue instead of thrashing.
- **3D blood.** Flying drops are lit, glossy teardrops. Splats, drips and pools have real relief (a raised wet rim and a flat film in the middle) and reflect the room's lights like liquid. Big drops leave raised glossy beads that flatten and darken as they dry, and a big fast drop that hits a hard surface throws a crown of small droplets that land as their own spatter.
- Blood that sprays at you from close range lands on your view as liquid drops (uneven edges, highlights, light shining through) on screen and in the headset, and runs down before it fades; turn it off in Loadout → Modes.
- X-ray shows a detailed anatomy through glass-clear skin: a skull with jaw and teeth, vertebrae with discs, 12 pairs of ribs with cartilage, sternum, collarbones, shoulder blades, an open pelvis, hand and foot bones, a folded brain, heart, lungs, liver, stomach, kidneys, coiled intestines and colon, trachea, oesophagus, pancreas, gallbladder and eyes.
- **Reach in and rip it out.** A deep cut into the chest, belly or pelvis (or a point-blank shotgun blast) opens a real hole: torn red flesh round the rim, skin soaked dark around it, strips hanging down, and the organs that really sit there in their anatomical places. Each Push gets one of 5 insides: fresh, flooded with blood, shredded (clots and bone shards), fatty membranes, or burst gut with intestines spilling out.
  - Grab an organ through the hole (VR: grip with your hand in the hole; screen: aim at the hole and hold E or the right mouse button). It is tied in by tissue strands you can see stretch; each needs 3–18 kg to tear. Pull and they snap one by one with blood and a kick in the hand. Too weak? Cut them with a knife or machete (VR: slice across them; screen: attack while holding). Heart out kills; lungs, liver, spleen and kidneys cause collapse and blood loss.
  - Grip strength (10–150 kg) is set in Loadout → Modes or on the VR Shop page; the display shows the organ, strands left, what the next one needs and your grip.
  - Pull hard on a held head (55 kg), arm (45) or leg (75) to tear it off at the joint, with stringy tissue stretching between stump and piece until it snaps. Grab at the mouth and pull down to rip the jaw off. On a screen, hold G while holding a Push to yank.
- **Gore parts.** Severed arms, legs, heads and torsos in 9 kinds each (clean, ragged, bone out, tendons, crushed, burnt, shot, degloved, stripped). A grenade or bomb right next to a Push tears it into them; Loadout → Modes → Spawn gore pile (or VR Shop page) drops a pile. Head bursts, face hits, blasts and close shotgun hits also throw eyes, teeth, jaw, brain, skull, scalp, ribs, fingers, gut and clots.
- Choices are saved in the browser (`blk.loadout.v1`, `blk.profile.v1`).
- Mods live in `scripts/`. After editing, run `node scripts/embed-backyard-mode.mjs` to embed them in both HTML files.

## Controls

**Keyboard and mouse:** W A S D move, Shift run, mouse look (click the game to capture the mouse), left click or Space fire/strike, hold E or right click to grab, C crouch, G jump, [ ] time slower / faster, Q next weapon, 1-6 pick a weapon, R reload, X X-ray, K kick, T slow motion, B loadout, F fire mode on the medical/special tools.
**Phone and touch:** left circle walks, drag the screen to look, Strike fires, hold Grab to drag a push, Crouch and Jump buttons beside them, Loadout in the right-hand column.
**VR:** left stick walks, right stick turns and changes height, grip makes a fist or grabs, trigger fires, A drops the magazine, B works the slide (hold to reset), X spawns a dummy, Y opens the panel (hold to clean blood), pressing the left stick toggles X-ray and the right stick opens the weapon wheel. Point the beam and pull the trigger to press menu buttons.
