// The Mokattam tunnel (in the spirit of Al-Azhar): a limestone hill, two portals and the lit bore. The road itself is street-ground.js's.
// makeTunnel(opts) -> { group, colliders, chunks: [{ x0, x1, z0, z1, near, far }], lampPositions, update(dt, time, hero), stats }
import * as THREE from 'three';
import { GLTFLoader } from '/node_modules/three/examples/jsm/loaders/GLTFLoader.js';
import { HILL } from './plan.js';
import { makeMaterials } from './tunnel-mat.js';
import { makeHillAsync } from './tunnel-hill.js';
import { makePortal } from './tunnel-portal.js';
import { boreChunk, vaultBoxes, CUTS } from './tunnel-bore.js';
import { releaseOnUpload } from './street-util.js';
export { tunnelShade, applyTunnelShade, TUNNEL_GLSL } from './tunnel-shared.js';

const ASSETS = new URL('../parts/tunnel/', import.meta.url).href;
async function model(name) {
  const gl = await new GLTFLoader().loadAsync(ASSETS + name + '.glb'), list = []; gl.scene.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(gl.scene), zUp = box.max.z - box.min.z > (box.max.y - box.min.y) * (name === 'sos' ? 1.5 : 1.1);
  gl.scene.traverse(o => { if (!o.isMesh) return; const geo = o.geometry.clone().applyMatrix4(o.matrixWorld); if (zUp) geo.rotateX(-Math.PI / 2); if (!geo.attributes.normal) geo.computeVertexNormals(); const c = o.material.color; list.push({ geo, color: [c.r, c.g, c.b] }); });
  return list;
}

export async function makeTunnel(opts = {}) {
  const T0 = performance.now(), [jetfan, sos] = await Promise.all([model('jetfan'), model('sos')]), T1 = performance.now();
  const group = new THREE.Group(); group.name = 'tunnel';
  const M = makeMaterials(), colliders = [], chunks = [], stats = { nearTris: 0, farTris: 0, buildMs: 0, loadMs: Math.round(T1 - T0), colliders: 0, meshes: 0 };
  const mesh = (geo, mat, name, cast, far) => { releaseOnUpload(geo); const m = new THREE.Mesh(geo, mat); m.name = name; m.castShadow = cast; m.receiveShadow = true; m.matrixAutoUpdate = false; stats.meshes++; stats[far ? 'farTris' : 'nearTris'] += geo.attributes.position.count / 3; return m; };
  const chunk = (nearList, farList, tag) => {
    const box = new THREE.Box3(), near = new THREE.Group(), far = new THREE.Group(); near.name = 'tn-near ' + tag; far.name = 'tn-far ' + tag;
    for (const m of nearList) { box.union(m.geometry.boundingBox); near.add(m); } for (const m of farList) far.add(m);
    near.visible = far.visible = false; group.add(near, far); chunks.push({ x0: box.min.x, x1: box.max.x, z0: box.min.z, z1: box.max.z, near, far });
  };
  // (a breath between the three parts, so that no single frame has to carry the whole build)
  let longest = 0, mark = performance.now(); const breathe = async () => { longest = Math.max(longest, performance.now() - mark); await new Promise(r => setTimeout(r, 0)); mark = performance.now(); };
  await breathe(); const hill = await makeHillAsync(breathe); colliders.push(...hill.colliders);
  // the hill is one entry: all of it is near or all of it is far, so the two versions never meet with a gap between them
  chunk(hill.buckets[0].filter(g => g.nv).map(g => mesh(g.build(), M.rock, 'tunnel-hill', true)), [mesh(hill.buckets[1][0].build(), M.rock, 'tunnel-hill', false, true)], 'hill');
  await breathe();
  for (const end of [-1, 1]) { const P = makePortal(end); colliders.push(...P.colliders);
    const near = mesh(P.geo, M.struct, 'tunnel-portal', true), far = new THREE.Mesh(P.geo, M.struct); far.name = near.name; far.matrixAutoUpdate = false; stats.farTris += P.tris; chunk([near], [far], 'portal ' + end); }
  await breathe();
  for (let c = 0; c < CUTS.length - 1; c++) { const N = boreChunk(c, false, { jetfan, sos }), F = boreChunk(c, true); colliders.push(...N.colliders);
    chunk([mesh(N.geo, M.bore, 'tunnel-bore', true)], [mesh(F.geo, M.bore, 'tunnel-bore', false, true)], 'bore ' + c); }
  colliders.push(...vaultBoxes());
  const lampPositions = []; for (let x = HILL.x0 + 4.8; x < HILL.x1 - 1; x += 9.6) for (const s of [-1, 1]) lampPositions.push({ x, y: 5.72, z: HILL.bore.z + s * 4.6 });
  longest = Math.max(longest, performance.now() - mark);
  Object.assign(stats, { longestMs: Math.round(longest), colliders: colliders.length, buildMs: Math.round(performance.now() - T1) });
  return { group, colliders, chunks, lampPositions, stats, materials: M, update(dt, time) { M.U.uTime.value = time; } };
}
