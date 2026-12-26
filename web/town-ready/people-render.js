// People rendering: loads the archetype meshes, bakes the clips into ONE shared bone texture, and draws every person as an instance.
// Visible instances are packed into the instance buffers right before each draw (the main pass and the shadow pass separately).
import * as THREE from 'three';
import { bake, clipNames, CLIPS } from './people-clips.js';
import { detailTexture, makeMaterials, ATTR } from './people-shader.js';
import { applyTunnelShade } from './tunnel-shared.js';
// send only the used part of an instance list to the graphics chip (the lists are sized for the worst case)
const sendN = (a, n) => { a.clearUpdateRanges(); if (n > 0) { a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; } };

async function loadAtlas(url, srgb) {
  const r = await fetch(url); if (!r.ok) return null; const bmp = await createImageBitmap(await r.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
  const t = new THREE.Texture(bmp); t.flipY = false; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 8; t.needsUpdate = true; return t;
}
/** base: the city's people; youth: the few extra young bodies, with their own small atlases (src/people.py, PEOPLE_SET=youth) */
export async function loadCrowd(base = '/web/people/', youth = '/web/people-youth2/') {
  const load = async b => { const [j, bin, a0, a1, a2, a3, n1] = await Promise.all([fetch(b + 'people.json').then(r => r.json()), fetch(b + 'people.bin').then(r => r.arrayBuffer()), ...[0, 1, 2, 3].map(i => loadAtlas(b + `atlas${i}.webp`, true)), loadAtlas(b + 'atlas1n.webp', false)]); return { j, bin, atlases: { a: [a0, a1, a2, a3], n1 } }; };
  const packs = await Promise.all([base, youth].map(load)), j = {}, src = {};
  for (const p of packs) for (const n in p.j) { j[n] = p.j[n]; src[n] = p; }
  const atlases = packs[0].atlases;
  const names = Object.keys(j), baked = names.map(n => bake(j[n])), nb = baked[0].nb, rows = baked[0].tex.image.height, width = nb * 3;
  // bone textures in blocks of as many bodies as fit under the largest height a texture may have
  const PER = Math.max(1, Math.floor(16384 / rows));
  for (const p of packs) { const all = Object.keys(p.j); for (let at = 0; at < all.length; at += PER) { const ns = all.slice(at, at + PER), data = new Float32Array(width * rows * ns.length * 4); ns.forEach((n, i) => { data.set(baked[names.indexOf(n)].tex.image.data, i * width * rows * 4); p.j[n].rowBase = i * rows; });
    const t = new THREE.DataTexture(data, width, rows * ns.length, THREE.RGBAFormat, THREE.FloatType); t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true; for (const n of ns) p.j[n].bones_ = t; } }
  const detail = detailTexture(), archs = [], bones = packs[0].j[Object.keys(packs[0].j)[0]].bones_;
  names.forEach((n, ai) => { const e = j[n], { bin, atlases } = src[n], bones = e.bones_, bk = baked[ai], bi = nm => e.bones.findIndex(b => b[0] === nm);
    const { mat, depth, u } = makeMaterials({ bones, detail, atlases, e }); applyTunnelShade(mat);
    u.uHeadIdx.value.set(bi('neck01'), bi('neck02'), bi('neck03'), bi('head')); u.uPivot.value.set(...e.bones[bi('head')][2]);
    const geos = [e, e.lod].map(g => { const o = new THREE.InstancedBufferGeometry(), nv = g.nv;
      o.setAttribute('position', new THREE.BufferAttribute(new Float32Array(bin, g.pos, nv * 3), 3));
      o.setAttribute('normal', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(new Int8Array(bin, g.nor, nv * 4), 4), 3, 0, true));
      o.setAttribute('aUV', new THREE.BufferAttribute(new Uint16Array(bin, g.uv, nv * 4), 4, true)); o.setAttribute('aSI', new THREE.BufferAttribute(new Uint8Array(bin, g.si, nv * 4), 4)); o.setAttribute('aSW', new THREE.BufferAttribute(new Uint8Array(bin, g.sw, nv * 4), 4, true));
      o.setIndex(new THREE.BufferAttribute(new Uint32Array(bin, g.idx, g.ni), 1)); o.instanceCount = 0; return o; });
    archs.push({ name: n, e, info: bk.info, rowBase: e.rowBase, bones, H0: bk.H0, mat, depth, u, geos, tris: [e.ni / 3, e.lod.ni / 3] }); });
  return { archs, bones, detail, names, rows, atlases };
}

const share = g => { const o = new THREE.InstancedBufferGeometry(); for (const k in g.attributes) if (!ATTR.includes(k)) o.setAttribute(k, g.attributes[k]); o.setIndex(g.index); o.instanceCount = 0; return o; };
const MAXI = 72, fr = new THREE.Frustum(), pm = new THREE.Matrix4(), sph = new THREE.Sphere(), tv = new THREE.Vector3();
/** Create the meshes for a crowd. `list` is an array of person objects; each needs the fields written in put(). */
export function makeCrowdMeshes(scene, assets, list, opts = {}) {
  const group = new THREE.Group(); group.name = 'people'; scene.add(group); const recs = [], stats = { drawn: 0 };
  const put = (rec, k, p) => { const A = rec.attr, st = p.st;
    A.iPos.array.set([p.x, p.y, p.z, p.yaw], k * 4); A.iScl.array.set([p.sh, p.sw, p.row, p.n], k * 4); A.iAnim.array.set([p.fr, p.flags, p.hy, p.hp], k * 4);
    A.iTop.array.set(st.subarray(0, 4), k * 4); A.iBot.array.set(st.subarray(4, 8), k * 4); A.iHead.array.set(st.subarray(8, 12), k * 4); A.iSkin.array.set(st.subarray(12, 16), k * 4); A.iHair.array.set(st.subarray(16, 20), k * 4); A.iAcc.array.set(st.subarray(20, 24), k * 4); A.iBlend.array.set([p.bRow || 0, p.bN || 1, p.bFr || 0, p.bW || 0], k * 4); };
  const camFr = new THREE.Frustum(), frus = (cam) => { pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); fr.setFromProjectionMatrix(pm); return fr; };
  let eye = null;   // the camera that draws this crowd, learnt from the first fill
  const fill = (rec, cam, shadow, shCam) => {
    if (!shadow) eye = cam;
    const F = shadow ? frus(shCam) : frus(cam), cx = cam.matrixWorld.elements[12], cy = cam.matrixWorld.elements[13], cz = cam.matrixWorld.elements[14]; let k = 0;
    for (const p of rec.people) { if (!p.vis) continue; sph.center.set(p.x, p.y + .9 * p.sh, p.z); sph.radius = 1.35 * p.sh + (p.wide ? .25 : 0);
      if (!F.intersectsSphere(sph)) continue; const d = Math.hypot(p.x - cx, p.z - cz); if ((d >= rec.lodDist) !== (rec.lod === 1)) continue; if (d > (opts.farDist ?? 150)) continue;
      put(rec, k++, p); if (k >= MAXI) break; }
    rec.geo.instanceCount = k; for (const a of ATTR) sendN(rec.attr[a], k); stats.drawn += k; };
  assets.archs.forEach((a, ai) => { for (let lod = 0; lod < 2; lod++) { const geo = opts.own ? share(a.geos[lod]) : a.geos[lod]; const attr = {};
      for (const n of ATTR) { attr[n] = new THREE.InstancedBufferAttribute(new Float32Array(MAXI * 4), 4); attr[n].setUsage(THREE.DynamicDrawUsage); geo.setAttribute(n, attr[n]); }
      const m = new THREE.Mesh(geo, a.mat); m.customDepthMaterial = a.depth; m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.name = `people-${a.name}-${lod}`;
      const rec = { arch: ai, lod, lodDist: opts.lodDist ?? 22, geo, attr, mesh: m, people: [] }; recs.push(rec);
      m.onBeforeRender = (r, sc, cam) => fill(rec, cam, false); m.onBeforeShadow = (r, sc, cam, shCam) => fill(rec, cam, true, shCam); group.add(m); } });
  // soft contact patches under every pair of feet: one instanced quad, one draw call
  const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d'), gr = g.createRadialGradient(32, 32, 2, 32, 32, 31); gr.addColorStop(0, 'rgba(20,12,6,.55)'); gr.addColorStop(.45, 'rgba(20,12,6,.28)'); gr.addColorStop(1, 'rgba(20,12,6,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  const bt = new THREE.CanvasTexture(cv), blobs = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: bt, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, fog: true }), 128); blobs.frustumCulled = false; blobs.count = 0; blobs.renderOrder = 1; group.add(blobs);
  const bm = new THREE.Matrix4(), bq = new THREE.Quaternion(), bs = new THREE.Vector3(), bp = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  blobs.onBeforeRender = (r, sc, cam) => { const F = frus(cam); camFr.copy(F); stats.rendered = true; let k = 0; for (const p of list) { if (!p.vis || k >= 128) continue; sph.center.set(p.x, p.y, p.z); sph.radius = 1; if (!F.intersectsSphere(sph)) continue; const sz = p.blob || .9; bq.setFromAxisAngle(up, p.yaw); bs.set(sz * p.sw, 1, sz * p.sw * 1.15); bp.set(p.x, p.y + .014, p.z); bm.compose(bp, bq, bs); blobs.setMatrixAt(k++, bm); } blobs.count = k; sendN(blobs.instanceMatrix, k); };
  // A mesh with nobody to draw is hidden: with a count of nought three.js still sets up its shader and buffers, in the
  // picture and again in the shadows. Decided just before each render, by the same rules as fill(): the near or the far
  // body by distance, and in view or close enough to throw a shadow into it.
  const upd = group.updateMatrixWorld;
  group.updateMatrixWorld = function (force) {
    if (eye) { eye.updateMatrixWorld(); const F = frus(eye), cx = eye.matrixWorld.elements[12], cz = eye.matrixWorld.elements[14], far = opts.farDist ?? 150;
      for (const rec of recs) { let any = false;
        for (const p of rec.people) { if (!p.vis) continue; const d = Math.hypot(p.x - cx, p.z - cz); if ((d >= rec.lodDist) !== (rec.lod === 1) || d > far) continue;
          if (d >= 45) { sph.center.set(p.x, p.y + .9 * p.sh, p.z); sph.radius = 1.35 * p.sh + (p.wide ? .25 : 0); if (!F.intersectsSphere(sph)) continue; }
          any = true; break; }
        rec.mesh.visible = any; } }
    upd.call(this, force);
  };
  list.forEach(p => recs.filter(r => r.arch === p.arch).forEach(r => r.people.push(p)));
  // give a person another body (when he comes back round as somebody else)
  const move = (p, arch) => { if (p.arch === arch) return; for (const r of recs) if (r.arch === p.arch) r.people.splice(r.people.indexOf(p), 1); p.arch = arch; for (const r of recs) if (r.arch === arch) r.people.push(p); };
  return { group, recs, blobs, stats, camFr, move };
}

export function setClip(assets, p, name, phase = 0) { const a = assets.archs[p.arch], c = a.info[name]; p.clip = name; p.row = a.rowBase + c.row; p.n = c.n; p.flags = c.loop | (c.phone << 1); p.fr = c.loop ? (phase % 1) * c.n : phase * (c.n - 1); p.info = c; }
/** switch clips with a short cross-fade from the one we leave */
export function playClip(assets, p, name, phase = 0, fade = .25) { if (p.clip === name) return; if (p.clip && fade > 0) { p.bRow = p.row; p.bN = p.info.loop ? p.n : -p.n; p.bFr = p.fr; p.bW = 1; p.bRate = p.rate || 0; p.bFade = fade; } setClip(assets, p, name, phase); }
export function newPerson(assets, arch, look, extra = {}) { return { arch, st: look.st, sh: look.sh, sw: look.sw, kin: look.kin, vendor: look.vendor, speed: look.speed, wide: look.wide, x: 0, y: 0, z: 0, yaw: 0, row: 0, n: 1, fr: 0, flags: 1, hy: 0, hp: 0, vis: true, ...extra }; }
