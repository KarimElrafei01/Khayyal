# Bearded man

A separate 3D character. He is **not** in the game yet. The face is an imaginary, AI-generated person, not a real one.

- See him: run `node serve.mjs`, then open http://127.0.0.1:8790/web/characters/bearded-man/index.html
- Single file: `bearded-man.glb` (28 MB) opens in Blender and other 3D tools. In the viewer add `?glb` to the address. It looks almost the same; the skin and knit are slightly simpler.
- In code: `import { makeMan } from './man.js'` then `scene.add(await makeMan())`. Metres, feet on y = 0, facing +z.

One fixed pose, no skeleton. About 375,000 triangles, so the game would need a lighter version.

How the face was made: `.claude/skills/face-from-references`.

Base body, suit and boots: MakeHuman and its asset packs, CC0 (boots by MRT).
