// People rendering: loads the archetype meshes, bakes the clips into ONE shared bone texture, and draws every person as an instance.
// Visible instances are packed into the instance buffers right before each draw (the main pass and the shadow pass separately).
import * as THREE from 'three';
import { bake, clipNames, CLIPS } from './people-clips.js';
import { detailTexture, makeMaterials, ATTR } from './people-shader.js';

async function loadAtlas(url, srgb) {
  const r = await fetch(url); if (!r.ok) return null; const bmp = await createImageBitmap(await r.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
  const t = new THREE.Texture(bmp); t.flipY = false; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 8; t.needsUpdate = true; return t;
}
export async function loadCrowd(base = '/web/people/') {
  const [j, bin, a0, a1, a2, a3, n1] = await Promise.all([fetch(base + 'people.json').then(r => r.json()), fetch(base + 'people.bin').then(r => r.arrayBuffer()), ...[0, 1, 2, 3].map(i => loadAtlas(base + `atlas${i}.webp`, true)), loadAtlas(base + 'atlas1n.webp', false)]);
  const atlases = { a: [a0, a1, a2, a3], n1 };
  const names = Object.keys(j), baked = names.map(n => bake(j[n])), nb = baked[0].nb, rows = baked[0].tex.image.height, width = nb * 3;
  const data = new Float32Array(width * rows * names.length * 4); baked.forEach((b, i) => data.set(b.tex.image.data, i * width * rows * 4));
  const bones = new THREE.DataTexture(data, width, rows * names.length, THREE.RGBAFormat, THREE.FloatType); bones.minFilter = bones.magFilter = THREE.NearestFilter; bones.generateMipmaps = false; bones.needsUpdate = true;
  const detail = detailTexture(), archs = [];
  names.forEach((n, ai) => { const e = j[n], bk = baked[ai], bi = nm => e.bones.findIndex(b => b[0] === nm);
    const { mat, depth, u } = makeMaterials({ bones, detail, atlases, e });
    u.uHeadIdx.value.set(bi('neck01'), bi('neck02'), bi('neck03'), bi('head')); u.uPivot.value.set(...e.bones[bi('head')][2]);
    const geos = [e, e.lod].map(g => { const o = new THREE.InstancedBufferGeometry(), nv = g.nv;
      o.setAttribute('position', new THREE.BufferAttribute(new Float32Array(bin, g.pos, nv * 3), 3));
      o.setAttribute('normal', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(new Int8Array(bin, g.nor, nv * 4), 4), 3, 0, true));
      o.setAttribute('aUV', new THREE.BufferAttribute(new Uint16Array(bin, g.uv, nv * 4), 4, true)); o.setAttribute('aSI', new THREE.BufferAttribute(new Uint8Array(bin, g.si, nv * 4), 4)); o.setAttribute('aSW', new THREE.BufferAttribute(new Uint8Array(bin, g.sw, nv * 4), 4, true));
      o.setIndex(new THREE.BufferAttribute(new Uint32Array(bin, g.idx, g.ni), 1)); o.instanceCount = 0; return o; });
    archs.push({ name: n, e, info: bk.info, rowBase: ai * rows, H0: bk.H0, mat, depth, u, geos, tris: [e.ni / 3, e.lod.ni / 3] }); });
  return { archs, bones, detail, names, rows, atlases };
}

const MAXI = 72, fr = new THREE.Frustum(), pm = new THREE.Matrix4(), sph = new THREE.Sphere(), tv = new THREE.Vector3();
/** Create the meshes for a crowd. `list` is an array of person objects; each needs the fields written in put(). */
export function makeCrowdMeshes(scene, assets, list) {
  const group = new THREE.Group(); group.name = 'people'; scene.add(group); const recs = [], stats = { drawn: 0 };
  const put = (rec, k, p) => { const A = rec.attr, st = p.st;
    A.iPos.array.set([p.x, p.y, p.z, p.yaw], k * 4); A.iScl.array.set([p.sh, p.sw, p.row, p.n], k * 4); A.iAnim.array.set([p.fr, p.flags, p.hy, p.hp], k * 4);
    A.iTop.array.set(st.subarray(0, 4), k * 4); A.iBot.array.set(st.subarray(4, 8), k * 4); A.iHead.array.set(st.subarray(8, 12), k * 4); A.iSkin.array.set(st.subarray(12, 16), k * 4); A.iHair.array.set(st.subarray(16, 20), k * 4); A.iAcc.array.set(st.subarray(20, 24), k * 4); A.iBlend.array.set([p.bRow || 0, p.bN || 1, p.bFr || 0, p.bW || 0], k * 4); };
  const camFr = new THREE.Frustum(), frus = (cam) => { pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); fr.setFromProjectionMatrix(pm); return fr; };
  const fill = (rec, cam, shadow, shCam) => {
    const F = shadow ? frus(shCam) : frus(cam), cx = cam.matrixWorld.elements[12], cy = cam.matrixWorld.elements[13], cz = cam.matrixWorld.elements[14]; let k = 0;
    for (const p of rec.people) { if (!p.vis) continue; sph.center.set(p.x, p.y + .9 * p.sh, p.z); sph.radius = 1.35 * p.sh + (p.wide ? .25 : 0);
      if (!F.intersectsSphere(sph)) continue; const d = Math.hypot(p.x - cx, p.z - cz); if ((d >= rec.lodDist) !== (rec.lod === 1)) continue; if (d > 150) continue;
      put(rec, k++, p); if (k >= MAXI) break; }
    rec.geo.instanceCount = k; for (const a of ATTR) rec.attr[a].needsUpdate = true; stats.drawn += k; };
  assets.archs.forEach((a, ai) => { for (let lod = 0; lod < 2; lod++) { const geo = a.geos[lod].clone ? a.geos[lod] : a.geos[lod]; const attr = {};
      for (const n of ATTR) { attr[n] = new THREE.InstancedBufferAttribute(new Float32Array(MAXI * 4), 4); attr[n].setUsage(THREE.DynamicDrawUsage); geo.setAttribute(n, attr[n]); }
      const m = new THREE.Mesh(geo, a.mat); m.customDepthMaterial = a.depth; m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.name = `people-${a.name}-${lod}`;
      const rec = { arch: ai, lod, lodDist: 22, geo, attr, mesh: m, people: [] }; recs.push(rec);
      m.onBeforeRender = (r, sc, cam) => fill(rec, cam, false); m.onBeforeShadow = (r, sc, cam, shCam) => fill(rec, cam, true, shCam); group.add(m); } });
  // soft contact patches under every pair of feet: one instanced quad, one draw call
  const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d'), gr = g.createRadialGradient(32, 32, 2, 32, 32, 31); gr.addColorStop(0, 'rgba(20,12,6,.55)'); gr.addColorStop(.45, 'rgba(20,12,6,.28)'); gr.addColorStop(1, 'rgba(20,12,6,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  const bt = new THREE.CanvasTexture(cv), blobs = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: bt, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, fog: true }), 96); blobs.frustumCulled = false; blobs.count = 0; blobs.renderOrder = 1; group.add(blobs);
  const bm = new THREE.Matrix4(), bq = new THREE.Quaternion(), bs = new THREE.Vector3(), bp = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  blobs.onBeforeRender = (r, sc, cam) => { const F = frus(cam); camFr.copy(F); let k = 0; for (const p of list) { if (!p.vis || k >= 96) continue; sph.center.set(p.x, p.y, p.z); sph.radius = 1; if (!F.intersectsSphere(sph)) continue; const sz = p.blob || .9; bq.setFromAxisAngle(up, p.yaw); bs.set(sz * p.sw, 1, sz * p.sw * 1.15); bp.set(p.x, p.y + .014, p.z); bm.compose(bp, bq, bs); blobs.setMatrixAt(k++, bm); } blobs.count = k; blobs.instanceMatrix.needsUpdate = true; };
  list.forEach(p => recs.filter(r => r.arch === p.arch).forEach(r => r.people.push(p)));
  return { group, recs, blobs, stats, camFr };
}

export function setClip(assets, p, name, phase = 0) { const a = assets.archs[p.arch], c = a.info[name]; p.clip = name; p.row = a.rowBase + c.row; p.n = c.n; p.flags = c.loop | (c.phone << 1); p.fr = c.loop ? (phase % 1) * c.n : phase * (c.n - 1); p.info = c; }
/** switch clips with a short cross-fade from the one we leave */
export function playClip(assets, p, name, phase = 0, fade = .25) { if (p.clip === name) return; if (p.clip && fade > 0) { p.bRow = p.row; p.bN = p.info.loop ? p.n : -p.n; p.bFr = p.fr; p.bW = 1; p.bRate = p.rate || 0; p.bFade = fade; } setClip(assets, p, name, phase); }
export function newPerson(assets, arch, look, extra = {}) { return { arch, st: look.st, sh: look.sh, sw: look.sw, kin: look.kin, vendor: look.vendor, speed: look.speed, wide: look.wide, x: 0, y: 0, z: 0, yaw: 0, row: 0, n: 1, fr: 0, flags: 1, hy: 0, hp: 0, vis: true, ...extra }; }
