// New Cairo (the Fifth Settlement): the gated compound, the mall and its plaza, offices, the cafe strip and the rows that
// close the views, laid out by NC in plan.js. Names are invented. One material, one mesh per chunk and level.
// makeNewCairo(opts) -> { group, colliders, chunks, lampPositions, seats, spots, update(dt, time, hero), stats }
import * as THREE from 'three';
import { KERB } from './plan.js';
import { Geo, Dry, K } from './newcairo-geo.js';
import { Leaves } from './newcairo-nature.js';
import { makeRoyal, instanceRoyal } from './street-trees.js';
import { makeMaterials, makeLeafAtlas } from './street-mat.js';
import { makeMaterial } from './newcairo-mat.js';
import { loadModels } from './newcairo-models.js';
import { makeCompound } from './newcairo-compound.js';
import { makeMall } from './newcairo-mall.js';
import { makeBlocks } from './newcairo-blocks.js';
import { makeGarden } from './newcairo-garden.js';

const P = new THREE.Vector3(), CH = 64; // metres: one mesh per square and level, so a view costs few draw calls
export async function makeNewCairo(opts = {}) {
  const T0 = performance.now(), mod = await loadModels(), T1 = performance.now();
  const material = makeMaterial();
  // the street's leaf material (for our cards) and its royal palm; made here only when the module is run on its own
  const mats = opts.mats || (atlas => makeMaterials(atlas, atlas))(makeLeafAtlas()), ROYAL = makeRoyal(mats.leaf);
  // our bushes are low and seen from close by, so they keep their leaves where the trees' material thins out near the eye
  const bushMat = mats.leaf.clone(); bushMat.name = 'newcairo-leaf';
  bushMat.onBeforeCompile = (sh, r) => { mats.leaf.onBeforeCompile(sh, r); sh.fragmentShader = sh.fragmentShader.replace(/\{ float nd = length\(vViewPosition\);[^\n]*discard; \}/, ''); };
  bushMat.customProgramCacheKey = () => mats.leaf.customProgramCacheKey() + '-nc';
  const group = new THREE.Group(); group.name = 'newcairo';
  const colliders = [], lampPositions = [], seats = [], spots = [], cells = new Map(), chunks = [], dry = new Dry();
  const stats = { nearTris: 0, farTris: 0, palms: 0, chunks: 0, done: false, workMs: 0, maxStepMs: 0 };
  let building = false; // false: the layout pass, which records colliders, seats and lamps; true: drawing
  const cell = (x, z) => { const k = Math.floor(x / CH) + ',' + Math.floor(z / CH); let c = cells.get(k); if (!c) { c = { k, x: (Math.floor(x / CH) + .5) * CH, z: (Math.floor(z / CH) + .5) * CH, jobs: [], at: 0, near: new Geo(), far: new Geo() }; c.near.leaf = new Leaves(); c.near.palms = []; c.near.fine = new Geo(); c.near.small = new Geo(); /* fine: no shadow; small: hidden beyond a few dozen metres */ cells.set(k, c); } return c; };
  const C = {
    mod, seats, spots, root: group,
    col: (x0, x1, y0, y1, z0, z1, hip) => { if (!building) colliders.push({ x0, x1, y0, y1, z0, z1, ...(hip && { hip }) }); },
    // one object for both distances; fn(geo, far). It runs once now without drawing, and again when its chunk is built.
    add: (x, z, fn) => { fn(dry, false); cell(x, z).jobs.push(fn); },
    lamp: (x, y, z) => { if (!building) lampPositions.push({ x, y, z }); },
    // a sign face on a wall: centre, outward normal [nx, nz], size, atlas cell, glow
    sign: (G, x, y, z, n, w, h, c, glow = 40, kind = K.sign) => { const tx = n[1], tz = -n[0], P = (u, v) => [x + tx * u, y + v, z + tz * u];
      G.quad(P(-w / 2, -h / 2), P(w / 2, -h / 2), P(w / 2, h / 2), P(-w / 2, h / 2), kind, 0xffffff, { uv: [[c[0], c[1]], [c[2], c[1]], [c[2], c[3]], [c[0], c[3]]], glow }); },
    // ground of one kind over a rectangle, cut at the chunk borders
    ground: (x0, x1, z0, z1, kind, color, y = KERB + .004) => // a few mm over the city's own ground, which would otherwise flicker through
      { for (let x = x0; x < x1 - .01;) { const nx = Math.min(x1, (Math.floor(x / CH) + 1) * CH); for (let z = z0; z < z1 - .01;) { const nz = Math.min(z1, (Math.floor(z / CH) + 1) * CH); const ax = x, az = z; C.add((x + nx) / 2, (z + nz) / 2, G => G.rect(ax, nx, az, nz, y, kind, color)); z = nz; } x = nx; } },
  };
  C.garden = makeGarden();
  for (const [name, fn] of [['compound', makeCompound], ['mall', makeMall], ['blocks', makeBlocks]]) { try { fn(C); } catch (e) { console.warn('newcairo:', name, 'not built', String(e.stack || e).slice(0, 400)); } }
  try { C.garden.build(colliders); group.add(C.garden.group); stats.gardenMs = C.garden.ms; } catch (e) { console.warn('newcairo: garden not built', String(e.stack || e).slice(0, 400)); }
  // drawing starts: seats and spots are complete, so anything pushed from here on is thrown away
  const draw = () => { building = true; C.seats = []; C.spots = []; };

  function finish(c) {
    const near = new THREE.Group(), far = new THREE.Group(), box = new THREE.Box3(); near.name = 'newcairo-near ' + c.k; far.name = 'newcairo-far ' + c.k; near.visible = far.visible = false;
    for (const [list, parent, cast, mat, name, key] of [[c.near, near, true, material, 'newcairo', 'nearTris'], [c.near.leaf, near, true, bushMat, 'newcairo-leaf', 'nearTris'], [c.near.fine, near, false, material, 'newcairo', 'nearTris'], [c.near.small, near, false, material, 'newcairo-small', 'nearTris'], [c.far, far, false, material, 'newcairo', 'farTris']]) {
      const g = list.geometry(); if (!g) continue; const m = new THREE.Mesh(g, mat); m.name = name; m.castShadow = cast; m.receiveShadow = true; m.matrixAutoUpdate = false; parent.add(m); box.union(g.boundingBox); if (name === 'newcairo-small') little.push(m); stats[key] += g.index.count / 3; if (mat === bushMat) stats.leafTris = (stats.leafTris || 0) + g.index.count / 3; }
    const palms = c.near.palms;
    if (palms.length) for (const [parent, isFar, key] of [[near, false, 'nearTris'], [far, true, 'farTris']]) { const im = instanceRoyal(ROYAL, palms, parent, isFar); im.name = 'newcairo-palm'; stats[key] += im.geometry.index.count / 3 * palms.length; if (!isFar) stats.palmTris = (stats.palmTris || 0) + im.geometry.index.count / 3 * palms.length; for (const p of palms) box.expandByPoint(new THREE.Vector3(p.x, p.y, p.z)); }
    stats.palms += palms.length; c.near = c.far = null; c.jobs = null;
    if (box.isEmpty()) return;
    group.add(near, far); group.userData.warm?.(near); chunks.push({ x0: box.min.x, x1: box.max.x, z0: box.min.z, z1: box.max.z, near, far }); stats.chunks = chunks.length;
  }
  const little = [];
  // a slice of building, nearest chunk first; true while something is left
  const steps = material.userData.steps; let now = null;
  function work(ms, x = 0, z = 0) {
    if (stats.done) return false;
    const t0 = performance.now(), spent = () => performance.now() - t0;
    const out = left => { const d = spent(); stats.workMs = Math.round((stats.workMs + d) * 10) / 10; stats.maxStepMs = Math.max(stats.maxStepMs, Math.round(d)); return left; };
    while (steps.length) { steps.shift()(); if (spent() >= ms) return out(true); }
    if (!building) draw();
    for (;;) {
      if (!now) { let best = 1e18; for (const c of cells.values()) if (c.jobs) { const d = (c.x - x) ** 2 + (c.z - z) ** 2; if (d < best) { best = d; now = c; } } }
      if (!now) { stats.done = true; cells.clear(); for (const k in mod) delete mod[k]; return out(false); } // nothing of the builders stays alive
      while (now.at < now.jobs.length) { const fn = now.jobs[now.at]; now.jobs[now.at++] = null; try { fn(now.near, false); fn(now.far, true); } catch (e) { console.warn('newcairo:', String(e.stack || e).slice(0, 300)); } if (spent() >= ms) return out(true); }
      finish(now); now = null; if (spent() >= ms) return out(true);
    }
  }
  Object.assign(stats, { colliders: colliders.length, lamps: lampPositions.length, seats: seats.length, spots: spots.length, loadMs: Math.round(T1 - T0), syncMs: Math.round(performance.now() - T1) });
  return { group, colliders, chunks, lampPositions, seats, spots, stats, work, update(dt, time, hero) { material.userData.U.uTime.value = time; C.garden.update(dt, time, hero); if (hero) for (const m of little) m.visible = m.geometry.boundingBox.distanceToPoint(P.set(hero.x, KERB + 1, hero.z)) < (m.visible ? 40 : 34); } };
}
