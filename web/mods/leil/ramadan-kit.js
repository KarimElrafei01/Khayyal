// Loads the Ramadan models (modelled in Sculta, work/life/time/models) and gives them surfaces: wood grain, brass, glazed china,
// coloured glass. Each model comes back as one merged mesh per material, ready to be drawn many times with one call each.
import * as THREE from 'three';
import { GLTFLoader } from '/node_modules/three/examples/jsm/loaders/GLTFLoader.js';
import { mergeGeometries } from '/node_modules/three/examples/jsm/utils/BufferGeometryUtils.js';

const rnd = (() => { let s = 99; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
export function canvas(w, h, draw, { srgb = true, repeat = true } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}
// grain running along u: long wavy lines, knots, worn pale patches
const grain = () => canvas(512, 512, (g, w, h) => {
  g.fillStyle = '#d8d0c4'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 260; i++) { const y = rnd() * h, a = .05 + rnd() * .2, amp = 2 + rnd() * 6, ph = rnd() * 9; g.strokeStyle = `rgba(70,40,18,${a})`; g.lineWidth = .6 + rnd() * 2.2; g.beginPath(); for (let x = 0; x <= w; x += 16) g.lineTo(x, y + Math.sin(x / w * Math.PI * 2 + ph) * amp + Math.sin(x / w * Math.PI * 6 + ph * 2) * amp * .3); g.stroke(); }
  for (let i = 0; i < 7; i++) { const x = rnd() * w, y = rnd() * h; for (let r = 9; r > 1; r -= 2) { g.strokeStyle = 'rgba(60,32,14,.35)'; g.beginPath(); g.ellipse(x, y, r * 2.2, r, 0, 0, 7); g.stroke(); } }
  for (let i = 0; i < 2600; i++) { g.fillStyle = rnd() < .5 ? 'rgba(255,248,235,.10)' : 'rgba(40,22,10,.16)'; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 7, 1); }
});
// dents, tarnish and finger marks as a roughness map
const tarnish = () => canvas(256, 256, (g, w, h) => {
  g.fillStyle = '#b4b4b4'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 900; i++) { const v = 110 + rnd() * 140 | 0, x = rnd() * w, y = rnd() * h, r = 1 + rnd() * rnd() * 22; const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(${v},${v},${v},.35)`); gr.addColorStop(1, `rgba(${v},${v},${v},0)`); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }
}, { srgb: false });
// UVs from the face normal (the models come without): u along the length of the piece, in metres
function boxUV(geo, scale) {
  const p = geo.attributes.position, n = geo.attributes.normal, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    const [u, v] = ay >= ax && ay >= az ? [x, z] : ax >= az ? [z, y] : [x, y]; uv[i * 2] = u * scale; uv[i * 2 + 1] = v * scale; }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

export async function loadKit(names) {
  const L = new GLTFLoader(), wood = grain(), tn = tarnish(), mats = new Map(), glass = [];
  const material = src => {
    const n = src.name; if (mats.has(n)) return mats.get(n);
    const m = new THREE.MeshStandardMaterial({ color: src.color.clone(), roughness: src.roughness, metalness: src.metalness }); m.name = n;
    if (/^wood|drum_wood/.test(n)) { m.map = wood; m.color.multiplyScalar(1.35); m.bumpMap = wood; m.bumpScale = 1.2; }
    if (/brass|gunmetal|iron|steel/.test(n)) { m.roughnessMap = tn; m.roughness = Math.min(1, m.roughness * 1.5); }
    if (/^glass_/.test(n)) { m.emissive.copy(m.color); m.emissiveIntensity = .12; glass.push(m); }
    if (n === 'glass') { m.transparent = true; m.opacity = .28; m.depthWrite = false; }
    mats.set(n, m); return m;
  };
  const models = {};
  await Promise.all(names.map(async name => {
    const gltf = await L.loadAsync(`/web/parts/ramadan/${name}.glb`); gltf.scene.updateMatrixWorld(true);
    const by = new Map();
    gltf.scene.traverse(o => { if (!o.isMesh) return; const g = o.geometry.clone().applyMatrix4(o.matrixWorld); for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
      const key = o.material.name; if (!by.has(key)) by.set(key, { src: o.material, list: [] }); by.get(key).list.push(g); });
    models[name] = [...by.values()].map(({ src, list }) => { const geo = mergeGeometries(list, false), mat = material(src); if (mat.map || mat.roughnessMap) boxUV(geo, mat.map ? 1.1 : 3); return { geo, mat }; });
  }));
  return { models, glass };
}
// one InstancedMesh per material of a model; set(i, matrix) places copy i, count(n) says how many are drawn
export function instances(group, model, max, { shadow = true } = {}) {
  const meshes = model.map(({ geo, mat }) => { const m = new THREE.InstancedMesh(geo, mat, max); m.castShadow = shadow && !mat.transparent; m.receiveShadow = true; m.frustumCulled = false; m.count = 0; group.add(m); return m; });
  return {
    meshes,
    set(i, M) { for (const m of meshes) m.setMatrixAt(i, M); },
    count(n) { for (const m of meshes) { m.count = n; m.visible = n > 0; m.instanceMatrix.needsUpdate = true; } },
  };
}
