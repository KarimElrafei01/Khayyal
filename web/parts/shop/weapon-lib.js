// Shared by the shop's weapons: loads their Sculta models (one mesh per material), paints the worn surfaces (no image
// files), and holds the small things the effects are made of: flying food, feathers, notes, rings and speech bubbles.
import * as THREE from 'three';
import { GLTFLoader } from '/node_modules/three/examples/jsm/loaders/GLTFLoader.js';
import { mergeGeometries } from '/node_modules/three/examples/jsm/utils/BufferGeometryUtils.js';

const DIR = '/web/parts/shop/';
export const seeded = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
const rnd = seeded(9173);
export function canvasTex(w, h, draw, { srgb = true, repeat = true } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}
const blots = (g, w, h, n, rgb, a, r0, r1) => { for (let i = 0; i < n; i++) { const x = rnd() * w, y = rnd() * h, r = r0 + rnd() * rnd() * (r1 - r0);
  for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) { if (x + dx < -r || x + dx > w + r || y + dy < -r || y + dy > h + r) continue; const q = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r); q.addColorStop(0, `rgba(${rgb},${a})`); q.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = q; g.fillRect(x + dx - r, y + dy - r, r * 2, r * 2); } } };
const speck = (g, w, h, n, rgb, a, s = 2) => { for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${rgb},${a * (.3 + .7 * rnd())})`; g.fillRect(rnd() * w, rnd() * h, .6 + rnd() * s, .6 + rnd() * s); } };
const fill = (g, w, h, c) => { g.fillStyle = c; g.fillRect(0, 0, w, h); };
const lines = (g, w, h, n, style, len, lw, jitter) => { for (let i = 0; i < n; i++) { g.strokeStyle = style(); g.lineWidth = lw * (.4 + rnd()); const x = rnd() * w, y = rnd() * h; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + len * .5, y + (rnd() - .5) * jitter, x + len * (.4 + rnd()), y + (rnd() - .5) * jitter); g.stroke(); } };

let TEX = null;
// the colour maps multiply the model's own colour, so they are painted near white
function textures() {
  return TEX ||= {
    metal: canvasTex(256, 256, (g, w, h) => { fill(g, w, h, '#e2e0dc'); blots(g, w, h, 40, '255,255,255', .5, 5, 40); blots(g, w, h, 50, '70,55,35', .28, 4, 34); lines(g, w, h, 260, () => `rgba(${rnd() < .5 ? '255,255,255' : '40,30,20'},.35)`, 26, .9, 4); speck(g, w, h, 1200, '40,30,20', .4); }),
    metalRough: canvasTex(256, 256, (g, w, h) => { fill(g, w, h, '#bdbdbd'); blots(g, w, h, 60, '255,255,255', .7, 4, 40); blots(g, w, h, 60, '50,50,50', .55, 4, 30); lines(g, w, h, 160, () => 'rgba(255,255,255,.4)', 30, .8, 3); }, { srgb: false }),
    wood: canvasTex(256, 256, (g, w, h) => { fill(g, w, h, '#e0d4c4'); for (let i = 0; i < 170; i++) { const y = rnd() * h, amp = 2 + rnd() * 5, ph = rnd() * 9; g.strokeStyle = `rgba(45,22,6,${.1 + rnd() * .35})`; g.lineWidth = .6 + rnd() * 2; g.beginPath(); for (let x = 0; x <= w; x += 8) g.lineTo(x, y + Math.sin(x / 40 + ph) * amp); g.stroke(); } blots(g, w, h, 18, '255,240,210', .4, 8, 34); speck(g, w, h, 600, '40,18,5', .5); }),
    paint: canvasTex(512, 512, (g, w, h) => { fill(g, w, h, '#dcdcda'); blots(g, w, h, 40, '255,255,255', .35, 10, 70); blots(g, w, h, 45, '20,18,14', .3, 6, 50); lines(g, w, h, 220, () => `rgba(255,255,255,${.15 + rnd() * .4})`, 34, 1.1, 8);
      for (let i = 0; i < 60; i++) { const x = rnd() * w, y = rnd() * h; g.fillStyle = rnd() < .5 ? 'rgba(120,70,30,.85)' : 'rgba(210,210,215,.9)'; g.beginPath(); for (let k = 0; k < 7; k++) { const a = k / 7 * 6.3, q = 1 + rnd() * rnd() * 7; g.lineTo(x + Math.cos(a) * q * 1.6, y + Math.sin(a) * q); } g.fill(); } speck(g, w, h, 1400, '20,15,10', .45); }),
    grain: canvasTex(256, 256, (g, w, h) => { fill(g, w, h, '#dedede'); speck(g, w, h, 5000, '30,30,30', .35); speck(g, w, h, 2500, '255,255,255', .7); blots(g, w, h, 20, '30,30,30', .2, 8, 30); }),
    crust: canvasTex(512, 512, (g, w, h) => { fill(g, w, h, '#c99a62'); blots(g, w, h, 200, '255,196,96', .75, 5, 34); blots(g, w, h, 150, '60,24,4', .7, 3, 30); blots(g, w, h, 60, '110,130,30', .45, 3, 16); speck(g, w, h, 6000, '40,14,0', .8, 3); speck(g, w, h, 2500, '255,222,150', .8, 3); }),
    green: canvasTex(256, 256, (g, w, h) => { fill(g, w, h, '#cfd8a8'); blots(g, w, h, 120, '50,100,10', .65, 2, 14); blots(g, w, h, 70, '235,240,170', .7, 2, 10); speck(g, w, h, 2500, '15,50,0', .8, 3); }),
    weave: canvasTex(128, 128, (g, w, h) => { fill(g, w, h, '#e6e0d4'); for (let i = 0; i < w; i += 3) { g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(i, 0, 1, h); g.fillRect(0, i, w, 1); } speck(g, w, h, 700, '40,30,20', .5); }),
    news: canvasTex(512, 512, (g, w, h) => { fill(g, w, h, '#eee6d2'); g.fillStyle = 'rgba(25,22,20,.75)'; g.font = 'bold 34px sans-serif'; g.direction = 'rtl'; g.textAlign = 'right';
      for (let y = 46; y < h; y += 120) { g.font = 'bold 30px sans-serif'; g.fillText(['أخبار الطعمية', 'سعر الفول اليوم', 'مطعم ابن البلد', 'الأهلي والزمالك'][(y / 120 | 0) % 4], w - 14, y); g.font = '13px sans-serif'; for (let k = 1; k < 6; k++) g.fillText('طعمية سخنة كل يوم الصبح من الفجر لحد ما العيش يخلص يا باشا', w - 14, y + 13 * k + 6); }
      blots(g, w, h, 30, '190,140,40', .35, 8, 50); }),
    feather: canvasTex(64, 256, (g, w, h) => { fill(g, w, h, '#fff'); for (let y = -40; y < h; y += 3) { g.strokeStyle = `rgba(0,0,0,${.12 + rnd() * .3})`; g.lineWidth = 1; g.beginPath(); g.moveTo(w / 2, y + 30); g.lineTo(0, y); g.moveTo(w / 2, y + 30); g.lineTo(w, y); g.stroke(); } }, { repeat: false })
  };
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
  const T = textures(), m = new THREE.MeshPhysicalMaterial({ color: src.color.clone(), roughness: src.roughness, metalness: src.metalness, side: src.side }); m.name = n; let uv = 3;
  const map = (t, k = 1, bump = 0) => { m.map = t; m.color.multiplyScalar(k); if (bump) { m.bumpMap = t; m.bumpScale = bump; } };
  if (/^(brass|alu|steel|tin|silver|iron)/.test(n)) { map(T.metal, 1.12); m.roughnessMap = T.metalRough; m.roughness = Math.min(1, m.roughness * 1.45); m.metalness = Math.min(m.metalness, .82); m.envMapIntensity = 1.35; uv = 3.5; }
  else if (/^wood/.test(n)) { map(T.wood, 1.2, 1); m.clearcoat = .4; m.clearcoatRoughness = .35; uv = 5; }
  else if (/^paint|^tin_paint/.test(n)) { map(T.paint, 1.25, .5); m.clearcoat = .5; m.clearcoatRoughness = .3; uv = 2.2; }
  else if (/^taamiya_crust/.test(n)) { map(T.crust, 1.9, 6); m.roughness = .62; uv = 4.2; }
  else if (/^taamiya_green/.test(n)) { map(T.green, 1.35, 4); uv = 7; }
  else if (/^paper/.test(n)) { map(T.news, 1.1); m.side = THREE.DoubleSide; uv = 7; }
  else if (/^leather/.test(n)) { map(T.grain, 1.25, 2); m.clearcoat = .25; uv = 9; }
  else if (/^energy/.test(n)) { m.emissive.copy(src.color); m.emissiveIntensity = 2.2; }
  else if (/^(rubber|foam|sole|tape|rice|pasta|chickpea|lentil|fried|sesame|bone|reed)/.test(n)) { map(T.grain, 1.12, 1.2); uv = 12; }
  else if (/^(cord|wool)/.test(n)) { map(T.weave, 1.15, 1); m.sheen = .5; uv = 22; }
  else if (/^(molokhia|tomato|shatta|strap|flower|plastic)/.test(n)) { m.clearcoat = 1; m.clearcoatRoughness = .12; }
  if (src.opacity < 1) { m.transparent = true; m.opacity = src.opacity; m.depthWrite = false; }
  m.userData.uv = uv; MATS.set(n, m); return m;
}

const LOADER = new GLTFLoader();
/** a group with one mesh per material of the model (so a model is a handful of draws) */
export async function loadModel(name) {
  const gltf = await LOADER.loadAsync(DIR + 'weapon-' + name + '.glb'); gltf.scene.updateMatrixWorld(true);
  const by = new Map();
  gltf.scene.traverse(o => { if (!o.isMesh) return; let g = o.geometry.clone().applyMatrix4(o.matrixWorld); for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k); if (g.index) g = g.toNonIndexed(); if (!g.attributes.normal) g.computeVertexNormals();
    const key = o.material.name; if (!by.has(key)) by.set(key, { src: o.material, list: [] }); by.get(key).list.push(g); });
  const root = new THREE.Group(); root.name = 'weapon-' + name;
  for (const { src, list } of by.values()) { const geo = mergeGeometries(list, false), mat = material(src); boxUV(geo, mat.userData.uv); const mesh = new THREE.Mesh(geo, mat); mesh.name = mat.name; mesh.castShadow = !mat.transparent; mesh.receiveShadow = true; root.add(mesh); }
  return root;
}
/** a printed label wrapped round a drum of radius r */
export function label(text, sub, r, h, arc, ink, paper) {
  const t = canvasTex(512, 256, (g, w, hh) => { fill(g, w, hh, paper); g.strokeStyle = ink; g.lineWidth = 10; g.strokeRect(14, 14, w - 28, hh - 28); g.lineWidth = 3; g.strokeRect(28, 28, w - 56, hh - 56); g.fillStyle = ink; g.textAlign = 'center'; g.direction = 'rtl'; g.font = 'bold 96px sans-serif'; g.fillText(text, w / 2, 134); g.direction = 'ltr'; g.font = 'bold 40px sans-serif'; g.fillText(sub, w / 2, 204); speck(g, w, hh, 1500, '60,40,20', .6, 3); blots(g, w, hh, 16, '120,80,30', .3, 10, 50); }, { repeat: false });
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 24, 1, true, -arc / 2, arc), new THREE.MeshStandardMaterial({ map: t, roughness: .55, metalness: .1 })); m.receiveShadow = true; return m;
}

// ---- flying things: one instanced mesh per kind, a ring buffer of pieces with gravity that come to rest on the floor
export function makeFlock(scene, geo, mat, max) {
  const mesh = new THREE.InstancedMesh(geo, mat, max); mesh.frustumCulled = false; mesh.count = 0; mesh.visible = false; scene.add(mesh);
  const P = Array.from({ length: max }, () => ({ life: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), r: new THREE.Euler(), w: new THREE.Vector3(), s: 1, t: 0, g: 9.8, drag: 0, grow: 0, floor: 0, flat: 1 }));
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), col = new THREE.Color(); let next = 0, live = 0;
  const add = (o) => { const q = P[next]; next = (next + 1) % max; q.life = o.life ?? 2; q.t = 0; q.p.copy(o.p); q.v.copy(o.v || S.set(0, 0, 0)); q.r.set(rnd() * 6.3, rnd() * 6.3, rnd() * 6.3); q.w.set(rnd() - .5, rnd() - .5, rnd() - .5).multiplyScalar(o.spin ?? 12); q.s = o.s ?? 1; q.g = o.g ?? 9.8; q.drag = o.drag ?? 0; q.grow = o.grow ?? 0; q.floor = o.floor ?? 0; q.flat = o.flat ?? 1;
    if (o.color !== undefined) { mesh.setColorAt((next + max - 1) % max, col.set(o.color)); if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true; } live = 1; };
  const step = dt => { if (!live) return; let any = 0;
    for (let i = 0; i < max; i++) { const q = P[i]; if (q.life <= 0) { M.makeScale(0, 0, 0); mesh.setMatrixAt(i, M); continue; } q.life -= dt; q.t += dt; any = 1;
      q.v.y -= q.g * dt; if (q.drag) q.v.multiplyScalar(Math.exp(-q.drag * dt)); q.p.addScaledVector(q.v, dt);
      let flat = 1; if (q.p.y < q.floor + .008) { q.p.y = q.floor + .008; q.v.set(0, 0, 0); q.w.set(0, 0, 0); flat = q.flat; if (flat < 1) q.r.x = q.r.z = 0; } else { q.r.x += q.w.x * dt; q.r.y += q.w.y * dt; q.r.z += q.w.z * dt; }
      const k = q.s * (1 + q.grow * q.t) * Math.min(1, q.life * 3); S.set(k / Math.sqrt(flat), k * flat, k / Math.sqrt(flat)); M.compose(q.p, Q.setFromEuler(q.r), S); mesh.setMatrixAt(i, M); }
    live = any; mesh.count = max; mesh.visible = !!any; mesh.instanceMatrix.needsUpdate = true; };
  const reset = () => { for (const q of P) q.life = 0; live = 0; mesh.visible = false; };
  return { mesh, add, step, reset };
}
/** flat shapes used by the flocks */
export function shapes() {
  const note = () => { const a = new THREE.SphereGeometry(.035, 12, 8).scale(1.25, .85, .5), b = new THREE.BoxGeometry(.009, .14, .012).translate(.036, .07, 0), c = new THREE.BoxGeometry(.05, .016, .012).rotateZ(-.6).translate(.055, .128, 0); return mergeGeometries([a.toNonIndexed(), b.toNonIndexed(), c.toNonIndexed()]); };
  const star = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 + Math.PI / 2, r = i % 2 ? .028 : .068; i ? star.lineTo(Math.cos(a) * r, Math.sin(a) * r) : star.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
  return { note: note(), star: new THREE.ExtrudeGeometry(star, { depth: .012, bevelEnabled: true, bevelSize: .006, bevelThickness: .006, bevelSegments: 2 }).translate(0, 0, -.006),
    grain: new THREE.CapsuleGeometry(.007, .014, 3, 6), ball: new THREE.IcosahedronGeometry(.018, 1), lens: new THREE.SphereGeometry(.011, 8, 5).scale(1, .45, 1), elbow: new THREE.TorusGeometry(.022, .0075, 6, 12, 3.6), blob: new THREE.IcosahedronGeometry(.045, 2), crumb: new THREE.DodecahedronGeometry(.02, 0), sesame: new THREE.SphereGeometry(.008, 6, 4).scale(1, .5, .6) };
}
/** a comic speech bubble with Arabic and a small English line */
const BUBBLES = new Map();
export function bubble(ar, en) {
  const key = ar + en; let mat = BUBBLES.get(key);
  if (!mat) { const t = canvasTex(512, 256, (g, w, h) => { g.fillStyle = '#fffdf4'; g.strokeStyle = '#14100c'; g.lineWidth = 9; g.beginPath(); g.ellipse(w / 2, 104, 240, 94, 0, 0, 7); g.fill(); g.stroke(); g.beginPath(); g.moveTo(200, 190); g.lineTo(226, 250); g.lineTo(270, 196); g.fill(); g.stroke(); g.fillRect(198, 176, 78, 18);
      g.fillStyle = '#14100c'; g.textAlign = 'center'; g.direction = 'rtl'; let px = 72; g.font = `bold ${px}px sans-serif`; while (g.measureText(ar).width > 410) g.font = `bold ${px -= 4}px sans-serif`; g.fillText(ar, w / 2, 112); g.direction = 'ltr'; g.font = '600 30px sans-serif'; g.fillStyle = '#6a4a20'; g.fillText(en, w / 2, 160); }, { repeat: false });
    BUBBLES.set(key, mat = new THREE.SpriteMaterial({ map: t, depthWrite: false, transparent: true })); }
  const s = new THREE.Sprite(mat); s.center.set(.45, 0); s.renderOrder = 9; return s;
}
