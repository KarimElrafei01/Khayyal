// The lanterns of Ramadan: the Sculta models (web/parts/ramadan/fanoos-*.glb, sources in src/) given painted glass and brass,
// and a field that hangs any number of them: three levels of detail by distance, a little swing, a soft glow after dark.
import * as THREE from 'three';
import { GLTFLoader } from '/node_modules/three/examples/jsm/loaders/GLTFLoader.js';
import { mergeGeometries } from '/node_modules/three/examples/jsm/utils/BufferGeometryUtils.js';
import { canvas } from './ramadan-kit.js';

const { sin, cos, PI, min, max, abs, floor, atan2, hypot } = Math, TAU = PI * 2;
export const DESIGNS = ['burg', 'malak', 'batteekha', 'mokhammas', 'abuwelad'];
const HANG = .97; // height of the ring it hangs by, in a lantern 1 tall
// for the far level: sides, metal colour, glass colours, outline of the glass, of the dome and of the foot
const FAR = {
  burg: [6, 0xc9a140, [0xd8231a, 0x14a04a, 0x1c4cc8], [[.115, .25], [.135, .66]], [[.17, .675], [.105, .74], [.02, .9]], [[.02, .06], [.04, .12], [.13, .235]]],
  malak: [8, 0xbdb8aa, [0x1c4cc8, 0xf0a010], [[.10, .24], [.195, .63]], [[.235, .645], [.11, .775], [.02, .9]], [[.02, .04], [.11, .13], [.115, .225]]],
  batteekha: [10, 0xb06a38, [0xf0a010, 0xd8231a, 0x14a04a, 0xd8231a, 0x1c4cc8], [[.095, .23], [.215, .43], [.20, .54], [.08, .69]], [[.11, .70], [.06, .81], [.02, .9]], [[.02, .03], [.075, .13], [.11, .215]]],
  mokhammas: [5, 0x8c6c30, [0x0a98a8, 0x861e9c], [[.07, .22], [.23, .47], [.085, .70]], [[.12, .71], [.05, .8], [.02, .89]], [[.02, .03], [.06, .125], [.095, .205]]],
  abuwelad: [6, 0xc9a140, [0x14a04a, 0xf0a010, 0xd8231a], [[.105, .25], [.15, .60]], [[.185, .615], [.09, .745], [.02, .9]], [[.02, .03], [.08, .145], [.12, .235]]],
};

let shared = null;
function materials() {
  if (shared) return shared;
  let k = 11; const R = () => (k = (k * 16807) % 2147483647) / 2147483647;
  // one face of painted glass: a keel arch and a rosette stencilled in white gold, brush streaks, soot and dust
  const paint = canvas(256, 512, (g, w, h) => {
    g.fillStyle = '#cfcfcf'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 700; i++) { g.fillStyle = R() < .5 ? 'rgba(255,255,255,.10)' : 'rgba(40,30,20,.07)'; g.fillRect(R() * w, R() * h, 1 + R() * 3, 8 + R() * 60); }
    g.strokeStyle = 'rgba(255,246,214,.95)'; g.lineWidth = 5; g.beginPath(); g.moveTo(34, h - 34); g.lineTo(34, 170); g.quadraticCurveTo(40, 90, w / 2, 34); g.quadraticCurveTo(w - 40, 90, w - 34, 170); g.lineTo(w - 34, h - 34); g.closePath(); g.stroke();
    g.lineWidth = 2; g.strokeRect(14, 14, w - 28, h - 28);
    const rosette = (cx, cy, r, n) => { for (let j = 0; j < n; j++) { const a = j * TAU / n; g.beginPath(); g.ellipse(cx + cos(a) * r * .55, cy + sin(a) * r * .55, r * .46, r * .17, a, 0, TAU); g.stroke(); } g.beginPath(); g.arc(cx, cy, r, 0, TAU); g.stroke(); g.fillStyle = 'rgba(255,246,214,.9)'; g.beginPath(); g.arc(cx, cy, r * .18, 0, TAU); g.fill(); };
    g.lineWidth = 3; rosette(w / 2, h * .48, 62, 8); rosette(w / 2, h * .2, 22, 6); rosette(w / 2, h * .78, 34, 8);
    g.fillStyle = 'rgba(255,246,214,.85)'; for (let j = 0; j < 90; j++) { const t = j / 90, x = j % 2 ? 24 : w - 24; g.beginPath(); g.arc(x, 24 + t * (h - 48), 2.4, 0, TAU); g.fill(); }
    const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, 'rgba(30,20,10,.35)'); s.addColorStop(.2, 'rgba(0,0,0,0)'); s.addColorStop(.86, 'rgba(0,0,0,0)'); s.addColorStop(1, 'rgba(120,95,65,.45)'); g.fillStyle = s; g.fillRect(0, 0, w, h);
  });
  // what the flame lights: hot in the middle, falling off to the frame
  const flame = canvas(256, 512, (g, w, h) => {
    const s = g.createRadialGradient(w / 2, h * .56, 8, w / 2, h * .54, h * .56); s.addColorStop(0, '#ffffff'); s.addColorStop(.3, '#c9c0ac'); s.addColorStop(1, '#4a443a'); g.fillStyle = s; g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = 'multiply'; g.drawImage(paint.image, 0, 0); g.globalCompositeOperation = 'source-over';
  });
  const wear = canvas(256, 256, (g, w, h) => { g.fillStyle = '#a8a8a8'; g.fillRect(0, 0, w, h); for (let i = 0; i < 700; i++) { const v = 90 + R() * 160 | 0, x = R() * w, y = R() * h, r = 2 + R() * R() * 24; const s = g.createRadialGradient(x, y, 0, x, y, r); s.addColorStop(0, `rgba(${v},${v},${v},.4)`); s.addColorStop(1, `rgba(${v},${v},${v},0)`); g.fillStyle = s; g.fillRect(x - r, y - r, r * 2, r * 2); } }, { srgb: false });
  const metal = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: .82, roughness: .55, roughnessMap: wear });
  const stone = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9 });
  // the glass gives its own colour out: the flame map times the colour of the pane
  const glass = new THREE.MeshStandardMaterial({ vertexColors: true, map: paint, emissive: 0xfff2da, emissiveMap: flame, emissiveIntensity: .15, roughness: .16, metalness: .1, side: THREE.DoubleSide });
  glass.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance *= vColor.rgb * vColor.rgb * .35 + vColor.rgb * .75;'); };
  glass.customProgramCacheKey = () => 'kh-fanoos-glass';
  shared = { metal, glass, stone, paint, flame, wear };
  return shared;
}

// Loads models and merges each into at most one mesh per kind of surface, with its colours in the vertices.
// panes: how many faces the painted glass has around, so that each gets one picture
export async function loadModel(name, panes = 6) {
  const mats = materials(), gltf = await new GLTFLoader().loadAsync(`/web/parts/ramadan/${name}.glb`); gltf.scene.updateMatrixWorld(true);
  const by = new Map();
  gltf.scene.traverse(o => {
    if (!o.isMesh) return; let g = o.geometry.clone().applyMatrix4(o.matrixWorld); for (const a of Object.keys(g.attributes)) if (a !== 'position' && a !== 'normal') g.deleteAttribute(a); if (g.index) g = g.toNonIndexed();
    const kind = /^glass/.test(o.material.name) ? 'glass' : /^(stone|wood)/.test(o.material.name) ? 'stone' : 'metal', c = o.material.color, n = g.attributes.position.count, col = new Float32Array(n * 3), uv = new Float32Array(n * 2), p = g.attributes.position;
    for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
    if (kind === 'glass') { const step = TAU / panes; for (let i = 0; i < n; i += 3) { let cx = 0, cz = 0; for (let j = 0; j < 3; j++) { cx += p.getX(i + j) / 3; cz += p.getZ(i + j) / 3; }
      const a0 = floor((atan2(-cz, cx) + TAU) % TAU / step) * step;
      for (let j = 0; j < 3; j++) { let d = (atan2(-p.getZ(i + j), p.getX(i + j)) - a0 + TAU * 2) % TAU; if (d > PI) d -= TAU; uv[(i + j) * 2] = min(1, max(0, d / step)); uv[(i + j) * 2 + 1] = (p.getY(i + j) - .2) / .52; } } }
    else for (let i = 0; i < n; i++) uv.set([(p.getX(i) + p.getZ(i)) * 3, p.getY(i) * 3], i * 2);
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    if (!by.has(kind)) by.set(kind, []); by.get(kind).push(g);
  });
  return [...by].map(([kind, list]) => { const geo = mergeGeometries(list, false); geo.computeBoundingSphere(); for (const g of list) g.dispose(); return { kind, geo, mat: mats[kind] }; });
}

function farModel(design) {
  const mats = materials(), [n, metal, cols, body, cap, foot] = FAR[design], col = new THREE.Color();
  const make = (prof, colour) => { let g = new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), n, PI / 2).toNonIndexed(); g.computeVertexNormals(); const p = g.attributes.position, c = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i += 3) { let cx = 0, cz = 0; for (let j = 0; j < 3; j++) { cx += p.getX(i + j); cz += p.getZ(i + j); } col.set(colour(floor((atan2(-cz, cx) + TAU) % TAU / (TAU / n)))); for (let j = 0; j < 3; j++) c.set([col.r, col.g, col.b], (i + j) * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; };
  return [{ kind: 'glass', geo: make(body, k => cols[k % cols.length]), mat: mats.glass }, { kind: 'metal', geo: mergeGeometries([make(cap, () => metal), make(foot, () => metal)]), mat: mats.metal }];
}

export async function loadFanoos() {
  const near = {}, mid = {}, far = {};
  await Promise.all(DESIGNS.map(async d => { [near[d], mid[d]] = await Promise.all([loadModel(`fanoos-${d}`, FAR[d][0]), loadModel(`fanoos-${d}-mid`, FAR[d][0])]); far[d] = farModel(d); }));
  return { near, mid, far, ...materials() };
}

const DIST = [10, 30, 125]; // where the full model, the simple one and the outline end
// list: { x, y (of the ring), z, size, design, yaw, ph, tint (THREE.Color or null), swing (radians), glow }
export class Field {
  constructor(group, kit, list) {
    this.list = list; this.levels = [kit.near, kit.mid, kit.far].map(models => { const L = {}; for (const d of DESIGNS) { const max = list.filter(l => l.design === d).length; if (!max) continue;
      L[d] = models[d].map(({ geo, mat }) => { const m = new THREE.InstancedMesh(geo, mat, max); m.frustumCulled = false; m.count = 0; m.visible = false; m.castShadow = false; m.receiveShadow = false; m.name = 'fanoos';
        m.setColorAt(0, new THREE.Color(1, 1, 1)); group.add(m); return m; }); } return L; });
    for (const l of list) { l.level = -1; l.ph ??= (l.x * 1.7 + l.z * 2.3) % TAU; l.yaw ??= l.ph * 3; l.swing ??= .035; l.sphere = new THREE.Sphere(new THREE.Vector3(l.x, l.y - l.size * .5, l.z), l.size * .65); }
    // the haze round each lamp, the colour of its glass mixed with candle light
    const lit = list.filter(l => l.glow !== false), pos = new Float32Array(lit.length * 3), col = new Float32Array(lit.length * 3), size = new Float32Array(lit.length), c = new THREE.Color(), warm = new THREE.Color(1, .62, .25);
    lit.forEach((l, i) => { pos.set([l.x, l.y - l.size * .5, l.z], i * 3); c.set(FAR[l.design][2][i % FAR[l.design][2].length]).lerp(warm, .72); if (l.tint) c.multiply(l.tint); col.set([c.r, c.g, c.b], i * 3); size[i] = l.size * 2.4; });
    this.halo = halos(pos, col, size); group.add(this.halo);
    this.M = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.e = new THREE.Euler(0, 0, 0, 'ZXY'); this.v = new THREE.Vector3(); this.s = new THREE.Vector3(); this.t = new THREE.Matrix4();
    this.frustum = new THREE.Frustum(); this.pm = new THREE.Matrix4(); this.white = new THREE.Color(1, 1, 1);
  }
  update(cam, time) {
    this.pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); this.frustum.setFromProjectionMatrix(this.pm);
    const counts = new Map(), c = cam.position;
    for (const l of this.list) {
      const d = hypot(l.x - c.x, l.y - l.size * .5 - c.y, l.z - c.z) / max(1, l.size * .9) * (l.lod || 1); // (lod above 1: the simpler shape sooner, for small ones on the carts)
      // a lantern keeps its level until it is clearly past the line, so nothing flips back and forth
      let k = 0; while (k < 3 && d > DIST[k] * (k < l.level ? .88 : k === l.level ? 1.08 : 1)) k++; l.level = k;
      // one that would sit on the lens (mid jump or swing) is left out
      if (k > 2 || l.sphere.distanceToPoint(c) < .35 || !this.frustum.intersectsSphere(l.sphere)) continue;
      const a = l.swing * sin(time * 1.25 + l.ph), b = l.swing * .6 * sin(time * .9 + l.ph * 2);
      this.e.set(b, 0, a); this.q.setFromEuler(this.e); this.M.compose(this.v.set(l.x, l.y, l.z), this.q, this.s.setScalar(l.size));
      this.e.set(0, l.yaw, 0); this.q.setFromEuler(this.e); this.t.compose(this.v.set(0, 0, 0), this.q, this.s.setScalar(1)); this.M.multiply(this.t); this.t.makeTranslation(0, -HANG, 0); this.M.multiply(this.t);
      const meshes = this.levels[k][l.design], i = counts.get(meshes) || 0; counts.set(meshes, i + 1);
      for (const m of meshes) { m.setMatrixAt(i, this.M); m.setColorAt(i, l.tint || this.white); }
    }
    for (const L of this.levels) for (const meshes of Object.values(L)) { const n = counts.get(meshes) || 0; for (const m of meshes) { m.count = n; m.visible = n > 0; if (n) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; } } }
  }
}

// soft round points that add their light; strength is set by halo.material.uniforms.k
export function halos(pos, col, size, reach = 190) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('size', new THREE.BufferAttribute(size, 1));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { k: { value: 0 }, h: { value: 900 }, reach: { value: reach } },
    vertexShader: 'attribute vec3 color; attribute float size; uniform float h, reach; varying vec3 c; varying float f; void main() { vec4 mv = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mv; gl_PointSize = min(220., size * h * projectionMatrix[1][1] * .5 / -mv.z); c = color; f = (1. - smoothstep(reach * .35, reach, -mv.z)) * smoothstep(.6, 2.5, -mv.z); }',
    fragmentShader: 'uniform float k; varying vec3 c; varying float f; void main() { float d = length(gl_PointCoord - .5) * 2.; float a = pow(max(0., 1. - d), 2.6); gl_FragColor = vec4(c * a * k * f, 1.); }' });
  const p = new THREE.Points(g, m); p.frustumCulled = false; p.renderOrder = 3; p.name = 'fanoos-glow'; return p;
}
