# Bearded man, version 2

Same face as version 1 (`../bearded-man/`). New here: black blazer with cut lapels, pressed trousers, ribbed knit, detailed hands, watch, skeleton, movements and blinking. See both side by side: `../compare.html`.

Known flaws: ragged collar at his left shoulder, rough pocket flap edges, blazer stretching at the armpit on high punches, thumbs sticking out of the fists.

A separate 3D character. He is **not** in the game yet. The face is an imaginary, AI-generated person, not a real one.

- See him: run `node serve.mjs`, then open http://127.0.0.1:8790/web/characters/bearded-man-v2/index.html
- Single file: `bearded-man.glb` (about 41 MB), with skeleton and five movements (stand, lapel, walk, run, fight). Tested in the browser only. In the viewer add `?glb` to the address. It looks almost the same; the skin and knit are slightly simpler.
- In code: `import { makeMan } from './man.js'` then `scene.add(await makeMan())`. Metres, feet on y = 0, facing +z.

Skeleton of 68 bones with the same names as the hero's, so the hero's movements drive him: `man.play('walk')`, then `man.update(dt)` every frame. He blinks and his eyes move.

About 361,000 triangles. `man.detail(1)` switches to a light version of about 68,000 triangles for use at game distance.

How the face was made: `.claude/skills/face-from-references`.

Base body, suit and boots: MakeHuman and its asset packs, CC0 (boots by MRT).
