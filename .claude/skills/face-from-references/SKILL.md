---
name: face-from-references
description: Step-by-step method for rebuilding a head and face as a textured, real-time 3D model (Three.js) from reference videos or pictures, using a MakeHuman base mesh, MediaPipe landmarks, differentiable fitting, optical flow, light removal and real hair strands. Use when someone gives a turntable video, screen recording or close-up pictures of a face or character head and wants a matching 3D model, or wants such a model refined (eyes, beard, skin tone, lashes).
---

# Face from references

Turns reference footage of a head into a mesh with skin, bump and roughness maps, eyes, lashes, brows and beard that runs in the browser.

Built and tested on one head: two screen recordings (face about 150 px wide) plus one 982 x 948 close-up. Result: outline error 0.65 px on average (1.8 in the worst view), skin tone within about 5 to 8% of the close-up. It is a close likeness, not "pixel perfect"; say so to the user.

## Before starting

1. **Who is it?** Ask whether the face is imaginary, the user themself, or someone else. Do this for a fictional character or a person who agreed. If later material names a real person, stop and ask again.
2. **Keep it private.** Do not publish the footage, face maps or model, or push them to a public repo, unless asked.
3. **Ask for the best input early.** Resolution decides the quality more than any later step:
   - a slow full turn at eye level, plain background, constant light, neutral face
   - a second pass from above and below
   - a front and a side close-up, face at least 600 px wide
   - the original 3D file, if the head came from a generator: better than any video

## Tools

| Tool | Used for |
|---|---|
| ffmpeg | video to frames |
| Python 3.12 in its own venv (about 900 MB): numpy, scipy, opencv-python-headless, torch (CPU is enough), mediapipe, trimesh, rtree, pillow, scikit-image | all fitting and maps |
| C compiler (`cc`) | `ras.c`, a small z-buffer rasteriser returning triangle id and barycentrics per pixel |
| MediaPipe `face_landmarker.task` | 478 face landmarks |
| MakeHuman base mesh and targets (CC0) | clean topology and UVs, face shape sliders, eye and lash helpers |
| Three.js r0.188 (Node for the test server) | materials and viewer |
| Headless Chrome through a Node script | the same test pictures every round |

```bash
mkdir -p work/face/{v1,v2,model} && cd work/face
uv venv --python 3.12 .venv
uv pip install --python .venv/bin/python numpy scipy opencv-python-headless pillow scikit-image trimesh rtree torch mediapipe
curl -sSfL -o model/face_landmarker.task https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/latest/face_landmarker.task
cc -O3 -shared -fPIC ras.c -o libras.dylib     # .so on Linux; core.py loads libras.dylib
```

MakeHuman data: https://github.com/makehumancommunity/makehuman (`makehuman/data`). Needed: `base.obj`, the young male/female macro targets, every face target (168 files here), a skin picture, the eyelash asset.

## Pipeline at a glance

| # | Step | Script | Reads -> writes |
|---|---|---|---|
| 1 | Frames | ffmpeg | video -> `v1/*.png`, `v2/*.png` |
| 2 | Landmarks per frame | `land.py` | -> `land_v1.npz`, `land_v2.npz` |
| 3 | Tie landmarks to the mesh | `corr.py` | -> `corr.npz` |
| 4 | First shape and camera fit | `fit.py` | -> `fit.npz` |
| 5 | First detail pass | `refine.py` | -> `refined.npz` |
| 6 | Side and back angles | `resolve.py` | -> `side.npz` |
| 7 | Fit again with those angles | `fit2.py` | -> `fit.npz` |
| 8 | Detail pass by optical flow | `refine2.py` | -> `refined.npz` |
| 9 | Match the outline | `outline.py` | -> `refined3.npz` |
| 10 | Skin without the video's light | `texture3.py` | -> `skin.npz` |
| 11 | First export | `export3.py` | -> `web/parts/face/*`, `final.npz` |
| 12 | Align a close-up picture | `close.py` | `ref_close.png` -> `close.npz` |
| 13 | Full export: eyes, hair, detail | `export13.py` | -> `web/parts/face/*` |
| 14 | Viewer, pictures, corrections | `face.js`, `face.html`, `shots2.mjs`, `sheet2.py`, `lids.py`, `tone.py` | -> comparison sheets |

**The scripts are a worked example, not a general tool.** Before reuse change: project paths (`K` in `core.py`, the `out/` picture folder, which you must create, and the paths in the `.mjs` files), background colour and crop limits, frame ranges, and the coordinates in the export that belong to this one head. Keep the file names: `outline.py` runs parts of `fit.py`, and `texture3.py` parts of `refine2.py`. `export13.py` also needs the project's `garments.py` (reads MakeHuman `.mhclo` files), and `shots2.mjs` its browser helper `lib.mjs`; neither is included.

## Steps

### 1. Frames
- Look at a contact sheet first. Note the turn direction, the frames without a face, wireframe or grey display modes, and any interface over the picture.
- Crop away the interface but keep the whole head and shoulders. The first crop here cut the chin and cost a full redo.
- `ffmpeg -i in.mp4 -vf "crop=392:530:0:120" -fps_mode passthrough v1/%04d.png`

### 2. Landmarks
- Enlarge frames 3x (cubic) before detection. Save points, frame number and head angles.
- Drop unreliable frames. Used here: yaw beyond 47 degrees, pitch beyond 36, roll beyond 7.

### 3. Tie landmarks to the mesh
- Render the textured base head from 21 known angles, run the same detector on the renders, and cast each point back to a triangle and barycentric position. Take the median over the angles, then snap to the surface.
- This measures how *this detector* sees *this mesh*, which beats picking points by hand.
- Draw the points on the render and look at them.

### 4. Shape and camera
- Camera: one orbit camera per video. Yaw and pitch per frame; shared centre, distance, scale and picture centre.
- Shape = base + slider weights x targets + small free offsets. Solve with Adam in this order: camera only, then camera and sliders, then offsets with a Laplacian smoothness term.
- Use a robust loss. Give the face-outline landmarks low weight (0.15): they slide over the skin as the head turns.
- Expected: about 1 to 1.5 px median landmark error.

### 5 to 7. Sides and back
- No landmarks exist there, and outline matching alone sticks at wrong angles, which then wrinkles the face.
- Bake a texture from the solved frames, then work inwards from both ends of the gap: render each next frame at candidate angles, score by texture correlation plus outline overlap, take the best, add it to the bake, continue.
- Check: the angle must change smoothly over the whole turn. Then refit with these angles.

### 8. Detail by optical flow
- Loop 6 times: bake the texture from all frames, render each frame, normalise local contrast, measure optical flow (DIS) from render to frame, then move vertices and angles to reduce it.
- Keep only flow that agrees forwards and backwards (under 1 px), has real gradients and is under 8 px.
- Lower the smoothness weight each round (600, 300, 200, 120, 90, 90).
- Leave out frames in another display mode: grey frames left a white patch in the beard.

### 9. Outline
- Pull the model's outline onto the picture's outline in every frame, moving along the outline normal only.
- Smooth strongly (Laplacian weight 90). At 8 it fixed the outline but put lumps on the cheeks and temples.
- Look at the bare grey shape here. Skin hides lumps.

### 10. Skin without the baked light
- In log space: pixel = skin + light(normal facing the camera). Light is 9 spherical-harmonic coefficients per video and colour channel. Solve skin and light in turns, with outliers weighted down.
- Combine a smooth layer from many views with a sharp layer from the most frontal views.
- Skip pixels near depth jumps, or the background bleeds onto ears and jaw.

### 11 to 12. Add a close-up
- Detect landmarks in the picture and fit yaw, pitch, roll, scale and distance to the finished head. A different expression leaves a few pixels of error; a thin-plate warp over the **inner** landmarks removes most of it. Leave the outline landmarks out of the warp.
- Transfer only the fine detail (log picture minus its own blur). Keep colour and large shading from step 10, limit how dark or bright the detail may go, and use only surfaces that face the picture.
- Fade the edge of the used area widely, or a line shows at the temple. Block places where the picture is hair and the model is skin, or beard patches land on the cheek.

### 13. Eyes, lashes, hair
Eyes decide whether it looks like the person.
- **Eyeball:** fit a sphere to the helper geometry; keep the lids just outside it (1.03 to 1.05 radius).
- **Opening:** measure height / width with landmarks in the reference *and* in the render (0.25 against 0.33 here). Simply turning the lids down gives a straight slot and an angry look. Instead find the opening's upper and lower curves and move them to an almond: peak nearer the nose, tapered corners. Do this on the subdivided mesh.
- **Gaze:** if the iris is cut flat by the upper lid, turn the eyeballs down slightly (0.10 rad) instead of closing the lids more.
- **Colour:** eye whites much darker than expected, darker still under the upper lid and in the corners. One small light spot in the iris.
- **Lashes:** short strands along the real lid edge, unlit near-black material. Lit ones turn blue-grey.
- **Beard and brows:** painted hair in the skin map plus real strands (about 14,000 and 1,500), each a tapered strip of 5 triangles that starts under the skin, follows a direction field, and varies in length, curl and shade. No strands over the lips or in the ears.
- **Fade:** one value from 0 to 1 controls everything together: painted hair, strand count, strand length **and the pressed bump pattern**. If the bump stays, faded areas look like wrinkled skin. Add fine stubble dots at low values.

### 14. Material, viewer, corrections
- `MeshPhysicalMaterial` with colour, bump and roughness maps; a little wrap light for soft skin; lower specular in hair. Clamp extreme highlights to remove white specks, but do not replace them with black.
- Viewer: studio, daylight and night light, plus a bare-shape button. Always check all four.
- **Skin tone by numbers:** compare the median linear colour of forehead, cheeks and nose in both pictures and multiply the material by the ratio (`tone.py`). Orange skin here needed 27% more green and 53% more blue.
- For one portable file, export a `.glb` with `GLTFExporter`. Custom shader changes are lost, so first bake them: strand and hand colours into vertex colours, bump into a normal map, eye shading into the eye picture. Load the file again and compare it with the original.
- Render the same angles every round, and put reference and render side by side.

## Working rules

- Fix in this order: outline, bare shape, eyes, skin tone, hair, small marks.
- Change a few things, render, look at the picture at full size, then go on. A low error number does not mean it looks right.
- Keep every exporter version and a copy of the exported files, so any look can be restored.
- Save numbered progress pictures with before and after, and show them to the user during the work.
- Tell the user what still differs.

## Problems seen

| What you see | Cause | Fix |
|---|---|---|
| Wrinkled face after fitting | wrong side or back angles | steps 5 to 7 |
| Lumps on cheeks or temples | outline pass too loose | higher smoothness weight |
| Seam at the back of the neck | UV boxes cut through it | move the box edges |
| Dark squares on the cheeks | beard from the close-up on bare skin | hair/skin agreement mask |
| Black marks in daylight | highlight filter replaced pixels | scale down instead |
| Flat, angry eyes | lids turned instead of reshaped | almond remap |
| Skin like crumpled paper in the fade | hair bump not faded | fade bump with the beard |
| `cv2.remap` size error | more than 32,767 points in a row | reshape into blocks (`rm()`) |

## Done when

- [ ] Outline error under about 1 px on average, and no lumps in the bare shape
- [ ] Eye opening within about 0.03 of the reference
- [ ] Skin tone within about 10% per channel
- [ ] No specks, seams or patches in studio, day and night light, from front, both sides, back and below
- [ ] No browser errors
- [ ] Comparison pictures saved, remaining differences reported

Weight: this head is about 120,000 triangles with all strands. For a crowd or a distant camera make a light version: fewer strands, painted beard only, smaller maps.
