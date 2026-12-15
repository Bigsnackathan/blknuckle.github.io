# Blacktop Knuckles

An original browser and VR physics game by **Bigsnackathan**.

Play at <https://bigsnackathan.github.io/blknuckle.github.io/>.

Source code is published under the [MIT License](LICENSE).

**Backyard Fight** (button at the top of the menu column) is a three-round boxing match in a fenced backyard, with knockdowns, a 10-count, blocking and three difficulty levels. A free-fight variant allows weapons.

Controls: Strike to punch, hold Block (or right mouse / V) to guard, Crouch to duck. In VR, keep your hands up by your face to block.

## Android / VR APK

Download the signed packages:

- [Android / Meta Quest APK](https://bigsnackathan.github.io/blknuckle.github.io/blacktop-knuckles.apk)
- [Meta Quest ZIP](https://bigsnackathan.github.io/blknuckle.github.io/blacktop-knuckles-quest.zip)

The APK is a Trusted Web Activity wrapper, not a bundled game snapshot. It loads the live game at <https://bigsnackathan.github.io/blknuckle.github.io/>, so new game commits appear after they are deployed to GitHub Pages and the app loads the page again. An internet connection is required. Changes to the Android wrapper itself still require downloading and installing a new APK.

**Test chamber** has three drop towers (4 m, 7 m, 10.5 m). Stand on a green pad to ride up (a held Push comes with you), and on the blue pad to come back down. A Push waits on the deck when you arrive.

**Draco** is a short AK pistol with a 40-round magazine, in the weapon list next to the rifle.

The additions are maintained in `scripts/` (ragdoll, head reactions, towers, Push skin, Draco, sounds, gore and the backyard); run `node scripts/embed-backyard-mode.mjs` to update both game pages.
