# Blacktop Knuckles

An original browser and VR physics game by **Bigsnackathan**.

Play at <https://bigsnackathan.github.io/blknuckle.github.io/>.

Source code is published under the [MIT License](LICENSE).

**Backyard Fight** (button at the top of the menu column) is a three-round boxing match in a fenced backyard, with knockdowns, a 10-count, blocking and three difficulty levels. A free-fight variant allows weapons.

Controls: Strike to punch, hold Block (or right mouse / V) to guard, Crouch to duck. In VR, keep your hands up by your face to block.

## Android / VR APK

The repository includes a signed `blacktop-knuckles.apk` Trusted Web Activity wrapper for Android and Meta Quest devices. It launches the current GitHub Pages build at `https://bigsnackathan.github.io/blknuckle.github.io/` and uses the Blacktop Knuckles name and icon.

The mode and the ragdoll/animation changes are maintained in `scripts/` (`ragdoll-overhaul.js`, `backyard-scene.js`, `backyard-mode.js`); run `node scripts/embed-backyard-mode.mjs` to update both game pages.
