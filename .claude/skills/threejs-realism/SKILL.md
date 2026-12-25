---
name: threejs-realism
description: Rendering keywords and build order that turn a flat, toy-looking 3D scene into a realistic or cinematic one. Use whenever building, improving or prompting for a Three.js / WebGL / shader / procedural 3D scene or 3D video, and when a scene looks flat, plastic, low-poly or "like an old video game", or someone asks to "make it realistic" or "cinematic", even if they name no technique.
---

# Three.js realism keywords

"Make it realistic" does not say what to change. Name the technique and the visible result you expect from it, for example "roughness map, so puddles look glossy and wood stays dry".

## How to work

1. Build the plain scene first and keep a render of it as the baseline.
2. Add techniques in the order below: shapes, materials, lighting, water, atmosphere, finish. Later effects cannot rescue weak shapes.
3. Add one technique at a time, render, and look at the frame before adding the next. If nothing visibly changed, fix it first.
4. Pick only what the scene needs. A dry interior needs no water section.

## Keywords

### 1. Shapes
| Keyword | What it should visibly do |
|---|---|
| Procedural modeling | Plain boxes become objects built piece by piece (roof tiles, stones, planks) |
| Shape grammar | Rules assemble architecture, e.g. a box becomes a temple |
| Noise displacement | Flat blocks and ground become rough rock and terrain |
| Space colonization | Trees grow real branching instead of balls on sticks |
| Instancing | Thousands of tiles or blossoms from one object, cheaply (`InstancedMesh`) |
| Instanced foliage / blossoms | Dense leaves, grass and flowers, with size and rotation varied so no two look alike |

### 2. Materials
| Keyword | What it should visibly do |
|---|---|
| PBR materials | Stone, wood and metal react to light like the real thing |
| Procedural textures / procedural noise | Grain, stains and moss with no image files |
| Normal mapping | Grooves and bumps without extra geometry |
| Roughness map | Wet, glossy patches next to dry, matte ones |
| Subsurface scattering | Light seems to pass into a soft object |
| Translucency | Lantern paper and leaves glow with light from behind |

### 3. Lighting
| Keyword | What it should visibly do |
|---|---|
| Soft directional shadows / shadow mapping | Objects sit on the ground instead of floating |
| Ambient occlusion (`GTAOPass`) | Creases and contact points darken |
| Emissive lighting / lantern light | Windows, lanterns and neon look lit from within |
| Fresnel rim light | A soft bright edge separates shapes from the background |

### 4. Water
| Keyword | What it should visibly do |
|---|---|
| Water shader | Moving ripples and foam; waterfalls flow |
| Planar reflection (`Reflector`) | The scene is mirrored in the water |
| Refractive water | You can see into the pond |
| Water caustics | Moving webs of light on submerged surfaces |

### 5. Atmosphere and motion
| Keyword | What it should visibly do |
|---|---|
| Volumetric light | Visible sunbeams |
| Volumetric fog | Far things fade back, giving depth |
| Particle systems | Smoke, spray, fireflies, falling petals |
| Animation (e.g. koi) | Fish swim, water and foliage move |

### 6. Finish
| Keyword | What it should visibly do |
|---|---|
| Emissive bloom (`UnrealBloomPass`) | Bright sources bleed a soft glow |
| ACES filmic tone mapping (`ACESFilmicToneMapping`) | Highlights roll off instead of clipping |
| Color grading | One coherent movie-like palette |
| Cinematic finish | The overall pass: grading, glow, framing |

## Three.js pitfalls

- Shadows need all of: `renderer.shadowMap.enabled = true`, `light.castShadow = true`, and `castShadow` / `receiveShadow` on the meshes.
- Set ACES tone mapping **before** tuning light intensities, because it shifts brightness and color across the whole scene.
- With `EffectComposer`, add `OutputPass` at the end of the chain so tone mapping and color space are applied.
- Three.js has no one-line subsurface scattering. Fake it with emissive or wrap lighting, or use `MeshPhysicalMaterial` `transmission` for see-through materials.

## Lessons from a real project

Learned while building a large Three.js city game, where work was rejected mostly for looking like a toy.

### Models
- Collect real references first, and compare the render with them side by side.
- What reads as a toy: plain boxes, one flat colour, perfectly clean surfaces, edges with no bevel, and parts that are too thick. Fix the shape and proportions before adding texture.
- Detail the ground as carefully as the buildings. A bare street spoils good facades.
- Bodies: check the silhouette from the front, side and back. Shoulder, waist and hip proportions matter more than surface detail.
- Use a modelling tool for solid, high-detail parts and code for repeated or simple ones. Model once, then animate in Three.js.
- Water needs a direction of flow, ripples that change, foam where it meets something, and reflections. A moving texture alone looks static.

### Flicker
- Two surfaces in the same place fight for depth. Separate them, or remove the hidden one.
- Do not change an index, `drawRange` or vertex data in a mesh's `onBeforeRender`: its geometry has already been uploaded, so one wrong frame is drawn. Do it before `renderer.render()`.
- Do not swap detail levels on every small camera step. Use wide thresholds, or keep what is near in full detail.
- To prove flicker, move the camera, render the same view several times, and compare the first picture with the later ones.

### Frame rate without losing quality
- Measure standing, walking and turning, and look at the slowest frame as well as the average.
- Merge or instance repeated objects in blocks by area, so that blocks out of view are skipped.
- Freezes on entering a place usually come from textures and shaders reaching the graphics chip for the first time. Send textures early, one per frame, with `renderer.initTexture()`, and prepare shaders with `renderer.compileAsync()`.
- Rebuild only the part that changed, never a whole shelf or street.

### Checking
- Look at real frames from the player's camera, not only at a model on its own.
- Check that nothing floats, sinks into the ground or passes through something else.
- Save a before and after picture from the same camera for every visual change.

## Prompt pattern

```
Improve this Three.js scene. Change only one thing: <keyword>,
so that <visible result>. Keep camera and layout the same.
Render a frame before and after and compare them.
```
