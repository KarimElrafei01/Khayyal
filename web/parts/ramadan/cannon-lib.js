// Shared by the cannon and the mesaharaty: loads their Sculta models and gives them worn surfaces (patina, grain, chipped
// paint, rust), and the soft sprite pictures the smoke and dust are drawn with. Everything painted here, no image files.
import * as THREE from 'three';
import { GLTFLoader } from '/node_modules/three/examples/jsm/loaders/GLTFLoader.js';
import { mergeGeometries } from '/node_modules/three/examples/jsm/utils/BufferGeometryUtils.js';

export const seeded = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
export function canvasTex(w, h, draw, { srgb = true, repeat = true } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}
const blots = (g, rnd, w, h, n, rgb, a, r0, r1) => { for (let i = 0; i < n; i++) { const x = rnd() * w, y = rnd() * h, r = r0 + rnd() * rnd() * (r1 - r0);
  for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) { if (x + dx < -r || x + dx > w + r || y + dy < -r || y + dy > h + r) continue; const q = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r); q.addColorStop(0, `rgba(${rgb},${a})`); q.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = q; g.fillRect(x + dx - r, y + dy - r, r * 2, r * 2); } } };
const speck = (g, rnd, w, h, n, rgb, a, sw = 2, sh = 2) => { for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${rgb},${a * rnd()})`; g.fillRect(rnd() * w, rnd() * h, .5 + rnd() * sw, .5 + rnd() * sh); } };

let TEX = null;
function textures() {
  if (TEX) return TEX;
  const r = seeded(4111);
  // colours multiply the model's own base colour, so they are painted near white
  const patina = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#d9d2c8'; g.fillRect(0, 0, w, h); blots(g, r, w, h, 70, '110,170,135', .5, 6, 60); blots(g, r, w, h, 90, '40,30,20', .35, 4, 50); blots(g, r, w, h, 40, '255,225,170', .45, 4, 40);
    speck(g, r, w, h, 5000, '30,24,16', .5); speck(g, r, w, h, 1500, '255,240,200', .5); for (let i = 0; i < 180; i++) { g.strokeStyle = `rgba(255,235,190,${.1 + .2 * r()})`; g.lineWidth = .5 + r(); const x = r() * w, y = r() * h; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - .5) * 40, y + (r() - .5) * 8); g.stroke(); } });
  const metalRough = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#c4c4c4'; g.fillRect(0, 0, w, h); blots(g, r, w, h, 60, '255,255,255', .6, 4, 40); blots(g, r, w, h, 60, '60,60,60', .55, 4, 34); speck(g, r, w, h, 1800, '30,30,30', .5); }, { srgb: false });
  const rust = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#e8e4e0'; g.fillRect(0, 0, w, h); blots(g, r, w, h, 60, '190,100,45', .65, 3, 24); blots(g, r, w, h, 30, '50,30,20', .5, 3, 18); speck(g, r, w, h, 2200, '120,60,25', .8); });
  const grain = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#ddd5ca'; g.fillRect(0, 0, w, h); for (let i = 0; i < 300; i++) { const y = r() * h, amp = 2 + r() * 6, ph = r() * 9; g.strokeStyle = `rgba(50,28,10,${.08 + r() * .28})`; g.lineWidth = .6 + r() * 2.4; g.beginPath(); for (let x = 0; x <= w; x += 16) g.lineTo(x, y + Math.sin(x / w * Math.PI * 2 + ph) * amp); g.stroke(); }
    for (let i = 0; i < 40; i++) { g.strokeStyle = 'rgba(30,15,5,.6)'; g.lineWidth = 1; const x = r() * w, y = r() * h; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 20 + r() * 70, y + (r() - .5) * 4); g.stroke(); } blots(g, r, w, h, 25, '255,245,225', .35, 8, 40); blots(g, r, w, h, 30, '30,18,8', .35, 6, 34); });
  // old paint: brush streaks, sun-faded patches and chips down to pale wood
  const paint = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#dcdcd8'; g.fillRect(0, 0, w, h); for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(${r() < .5 ? '0,0,0' : '255,255,255'},${.03 + r() * .07})`; g.fillRect(r() * w, r() * h, 30 + r() * 90, 1 + r() * 2); }
    blots(g, r, w, h, 30, '255,255,235', .4, 10, 60); blots(g, r, w, h, 40, '20,15,5', .4, 5, 40);
    for (let i = 0; i < 90; i++) { const x = r() * w, y = r() * h; g.fillStyle = r() < .65 ? 'rgba(255,215,150,.95)' : 'rgba(40,20,10,.9)'; g.beginPath(); for (let k = 0; k < 7; k++) { const a = k / 7 * 6.3, q = 1 + r() * r() * 9; g.lineTo(x + Math.cos(a) * q * 1.8, y + Math.sin(a) * q); } g.fill(); } speck(g, r, w, h, 3000, '10,8,4', .6); });
  const weave = canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#e8e2d6'; g.fillRect(0, 0, w, h); for (let i = 0; i < w; i += 3) { g.fillStyle = 'rgba(0,0,0,.14)'; g.fillRect(i, 0, 1, h); g.fillRect(0, i, w, 1); } blots(g, r, w, h, 14, '90,70,40', .25, 6, 30); speck(g, r, w, h, 900, '50,35,20', .5); });
  return TEX = { patina, metalRough, rust, grain, paint, weave };
}
// UVs from the face normal, in metres (the models come without any)
export function boxUV(geo, scale) {
  const p = geo.attributes.position, n = geo.attributes.normal, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    const [u, v] = ay >= ax && ay >= az ? [x, z] : ax >= az ? [z, y] : [x, y]; uv[i * 2] = u * scale; uv[i * 2 + 1] = v * scale; }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

const MATS = new Map();
function material(src) {
  const n = src.name; if (MATS.has(n)) return MATS.get(n);
  const T = textures(), m = new THREE.MeshStandardMaterial({ color: src.color.clone(), roughness: src.roughness, metalness: src.metalness, side: src.side }); m.name = n; let uv = 1;
  if (/^bronze|brass|tin/.test(n)) { m.map = T.patina; m.roughnessMap = T.metalRough; m.roughness = Math.min(1, m.roughness * 1.45); m.color.multiplyScalar(2.1); m.metalness = .72; uv = 1.7; }
  else if (/^iron/.test(n)) { m.map = T.rust; m.roughnessMap = T.metalRough; m.roughness = Math.min(1, m.roughness * 1.4); m.color.multiplyScalar(1.5); m.metalness = .6; uv = 2.2; }
  else if (/^steel/.test(n)) { m.roughnessMap = T.metalRough; m.roughness = Math.min(1, m.roughness * 1.6); uv = 3; }
  else if (/^wood|^hide_rim/.test(n)) { m.map = T.grain; m.bumpMap = T.grain; m.bumpScale = 1.5; m.color.multiplyScalar(1.3); uv = 1.6; }
  else if (/^paint/.test(n)) { m.map = T.paint; m.bumpMap = T.paint; m.bumpScale = .8; m.color.multiplyScalar(2.3); uv = 1.1; }
  else if (/^canvas|^cord|^wool|^hide|^felt|^cloth/.test(n)) { m.map = T.weave; uv = 4; }
  if (src.opacity < 1) { m.transparent = true; m.opacity = src.opacity; m.depthWrite = false; }
  if (/^glass/.test(n)) { m.emissive.copy(m.color); m.emissiveIntensity = .35; m.roughness = .12; }
  m.userData.uv = uv; MATS.set(n, m); return m;
}

const LOADER = new GLTFLoader();
/** a group with one mesh per material of the model (so a model is a handful of draws) */
export async function loadModel(url, { shadow = true } = {}) {
  const gltf = await LOADER.loadAsync(url); gltf.scene.updateMatrixWorld(true);
  const by = new Map();
  gltf.scene.traverse(o => { if (!o.isMesh) return; let g = o.geometry.clone().applyMatrix4(o.matrixWorld); for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k); if (g.index) g = g.toNonIndexed();
    const key = o.material.name; if (!by.has(key)) by.set(key, { src: o.material, list: [] }); by.get(key).list.push(g); });
  const root = new THREE.Group();
  for (const { src, list } of by.values()) { const geo = mergeGeometries(list, false), mat = material(src); boxUV(geo, mat.userData.uv); const mesh = new THREE.Mesh(geo, mat); mesh.name = mat.name; mesh.castShadow = shadow && !mat.transparent; mesh.receiveShadow = true; root.add(mesh); }
  return root;
}
/** send textures and shaders to the graphics chip ahead of time, so nothing stalls when it first comes into view */
export async function warm(ctx, group) {
  const { R, S, cam } = ctx, seen = new Set();
  group.traverse(o => { for (const m of [].concat(o.material || [])) for (const k of ['map', 'roughnessMap', 'bumpMap']) if (m[k] && !seen.has(m[k])) { seen.add(m[k]); R.initTexture(m[k]); } });
  const v = group.visible; group.visible = true; try { if (R.compileAsync) await R.compileAsync(group, cam, S); else R.compile(group, cam, S); } finally { group.visible = v; }
}
