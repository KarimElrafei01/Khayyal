// The great lantern by the square: 33 m of brass and coloured glass hung high between two steel masts, so it shows over the trees
// from the whole length of the main road and from the roofs. The masts wear bulbs up their legs and tent-makers' cloth round their feet.
import * as THREE from 'three';
import { mergeGeometries } from '/node_modules/three/examples/jsm/utils/BufferGeometryUtils.js';
import { halos } from './fanoos.js';
import { ATLAS } from './khayameya.js';
import { cloud } from './lights.js';

const { sin, max, round } = Math;
export const GIANT = { x: 0, z: -99, y: 54, size: 33, mast: 10.6, top: 57.5 };

// a square lattice mast: four legs drawing in towards the top, ties and crossed braces every bay
function mastGeometry(H) {
  const parts = [], up = new THREE.Vector3(0, 1, 0), V = (x, y, z) => new THREE.Vector3(x, y, z);
  const strut = (a, b, r) => { const d = b.clone().sub(a), l = d.length(), g = new THREE.CylinderGeometry(r, r, l, 5, 1, true); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, d.normalize())); g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); parts.push(g); };
  const corner = (k, y) => { const w = 1.05 - .68 * y / H; return V([-1, 1, 1, -1][k] * w, y, [-1, -1, 1, 1][k] * w); };
  const bays = 24;
  for (let k = 0; k < 4; k++) { strut(corner(k, 0), corner(k, H), .075);
    for (let i = 0; i <= bays; i++) strut(corner(k, i * H / bays), corner((k + 1) % 4, i * H / bays), .032);
    for (let i = 0; i < bays; i++) strut(corner((k + i % 2) % 4, i * H / bays), corner((k + 1 - i % 2) % 4, (i + 1) * H / bays), .026); }
  const cap = new THREE.ConeGeometry(.42, .9, 4).rotateY(Math.PI / 4).translate(0, H + .45, 0); parts.push(cap);
  for (const g of parts) g.deleteAttribute('uv');
  return { geo: mergeGeometries(parts, false), corner };
}

// the same materials as the small lanterns, lit harder and let through most of the haze
function carry(base, key, extra) {
  const m = base.clone(); Object.assign(m, extra);
  const before = base.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => { before.call(m, sh, r); sh.fragmentShader = sh.fragmentShader.replace('#include <fog_fragment>', '#ifdef USE_FOG\n  gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, smoothstep(fogNear, fogFar, vFogDepth) * .06);\n#endif'); };
  m.customProgramCacheKey = () => key; return m;
}

export function makeGreat({ group, model, crescent, lights, cloth, floorAt, string, cord, hangOn, at, Z, allBoxes, circles, posts }) {
  const giant = new THREE.Group(); giant.name = 'great-fanoos'; giant.position.set(GIANT.x, GIANT.y, GIANT.z); group.add(giant);
  const swing = new THREE.Group(); giant.add(swing);
  let glass = null; const metals = [];
  for (const { geo, mat, kind } of model) {
    const own = kind === 'glass' ? (glass = carry(mat, 'kh-great-glass', { emissiveIntensity: .2 })) : carry(mat, 'kh-great-' + kind, { emissive: new THREE.Color(0x6a4310), emissiveIntensity: 0 });
    if (own !== glass) metals.push(own);
    const m = new THREE.Mesh(geo, own); m.scale.setScalar(GIANT.size); m.position.y = -.97 * GIANT.size; m.castShadow = false; m.name = 'great-fanoos'; swing.add(m);
  }
  const bottom = GIANT.y - GIANT.size * .97;
  // the lantern is solid: he can land on its ledges but not pass through it
  const body = (w, y0, y1) => ({ x0: GIANT.x - w * GIANT.size, x1: GIANT.x + w * GIANT.size, y0: bottom + y0 * GIANT.size, y1: bottom + y1 * GIANT.size, z0: GIANT.z - w * GIANT.size, z1: GIANT.z + w * GIANT.size });
  allBoxes.push(body(.165, .14, .62), body(.11, .62, .85));
  // bulbs round its three ledges, turning with it: what picks its shape out from the other end of the city
  const own = cloud();
  for (const [y, r, c] of [[.535, .232, 0xffe6b8], [.715, .19, 0x46e08a], [.185, .14, 0xff6a4a]]) own.ring(0, (y - .97) * GIANT.size, 0, r * GIANT.size, c, .62);
  // and up its eight corners, foot to crown: the outline of a fanous against the sky
  const RIBS = [[.03, .03], [.185, .14], [.535, .232], [.715, .19], [.78, .13], [.9, .025]];
  for (let k = 0; k < 8; k++) { const a = (k + .5) / 8 * Math.PI * 2, p = ([y, r]) => [Math.cos(a) * r * 1.02 * GIANT.size, (y - .97) * GIANT.size, Math.sin(a) * r * 1.02 * GIANT.size];
    for (let i = 0; i + 1 < RIBS.length; i++) own.line(p(RIBS[i]), p(RIBS[i + 1]), 0xffc766, 1.1); }
  const ownMesh = own.mesh('great-own-lights'); swing.add(ownMesh);
  // one soft searchlight standing up from the crown (a single open cone, brightest where one looks through its middle)
  const beamMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { k: { value: 0 } },
    vertexShader: 'varying float v, f; void main() { v = uv.y; vec4 mv = modelViewMatrix * vec4(position, 1.); f = abs(dot(normalize(normalMatrix * vec3(normal.x, 0., normal.z)), normalize(vec3(-mv.x, 0., -mv.z)))); gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform float k; varying float v, f; void main() { gl_FragColor = vec4(vec3(1., .72, .36) * k * f * f * f * (1. - v) * (1. - v), 1.);\n#include <colorspace_fragment>\n }' });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(7, 1.2, 80, 24, 1, true).translate(0, 40, 0), beamMat); beam.position.set(GIANT.x, GIANT.y, GIANT.z); beam.name = 'great-beam'; group.add(beam);

  const { geo: mastGeo, corner } = mastGeometry(GIANT.top), steel = new THREE.MeshStandardMaterial({ color: 0x1d3a2f, roughness: .45, metalness: .7 });
  const masts = new THREE.InstancedMesh(mastGeo, steel, 2), crowns = [], wrap = { p: [], uv: [], s: [] };
  for (const side of [-1, 1]) {
    const x = GIANT.x + side * GIANT.mast, y = floorAt(x, GIANT.z), z = GIANT.z, top = [x, y + GIANT.top, z];
    masts.setMatrixAt((side + 1) / 2, at(x, y, z));
    allBoxes.push({ x0: x - .88, x1: x + .88, y0: y, y1: y + 3.3, z0: z - .88, z1: z + .88 }, { x0: x - .6, x1: x + .6, y0: y + 3.3, y1: y + GIANT.top, z0: z - .6, z1: z + .6 }); circles.push({ x, z, r: .9 });
    for (let k = 0; k < 4; k++) { const a = corner(k, 3.4), b = corner(k, GIANT.top); lights.line([x + a.x * 1.08, y + a.y, z + a.z * 1.08], [x + b.x * 1.08, y + b.y, z + b.z * 1.08], k % 2 ? 0x46e08a : 0xffc766, .62); }
    for (const h of [GIANT.top * .5, GIANT.top - .4]) lights.ring(x, y + h, z, .95 - .4 * h / GIANT.top, 0xff6a4a, .26);
    // the cable that carries the lantern, and its bulbs
    lights.line(top, [GIANT.x, GIANT.y + .1, GIANT.z], 0xffd9a0, .55, .5); cord(Z, new THREE.Vector3(...top), new THREE.Vector3(GIANT.x, GIANT.y, GIANT.z));
    crowns.push(at(x, y + GIANT.top + 1.9, z, 0, 3.2).clone());
    // cloth round the foot: four panels
    for (let f = 0; f < 4; f++) { const nx = [0, 1, 0, -1][f], nz = [1, 0, -1, 0][f], tx = nz, tz = -nx, w = .86, h = 3.3, u0 = [0, 1, 0, 2][f] * 512 / ATLAS.w, u1 = u0 + 512 / ATLAS.w, v0 = 1 - ATLAS.panel / ATLAS.h;
      const P = (i, j) => [x + nx * w + tx * (i ? w : -w), y + (j ? h : .05), z + nz * w + tz * (i ? w : -w)];
      for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { wrap.p.push(...P(i, j)); wrap.uv.push(i ? u1 : u0, j ? 1 : v0); wrap.s.push(0); } }
    // ropes of bulbs and pennants down to short posts along the pavement
    for (const dz of [-9, 9]) { const foot = new THREE.Vector3(x - side * 1.0, 5.6, z + dz); lights.line([x, y + 19, z], foot.toArray(), 0xffc766, .7, 1.4); cord(Z, new THREE.Vector3(x, y + 19, z), foot); cord(Z, foot, new THREE.Vector3(foot.x, y, foot.z)); string(Z, new THREE.Vector3(x, y + 7.5, z), new THREE.Vector3(foot.x, 4.2, foot.z), .5, 'flags');
      allBoxes.push({ x0: foot.x - .06, x1: foot.x + .06, y0: y, y1: 5.6, z0: foot.z - .06, z1: foot.z + .06 }); posts.push([foot.x, y, foot.z, 5.6 / 4.6]); }
    // two lanterns on arms from each mast
    for (const [dy, size, design] of [[15.5, 2.8, 'burg'], [9.6, 2, 'mokhammas']]) { const ax = x - side * 1.7; cord(Z, new THREE.Vector3(x, y + dy, z), new THREE.Vector3(ax, y + dy, z)); hangOn(Z, new THREE.Vector3(ax, y + dy, z), .12, size, design); }
  }
  masts.computeBoundingSphere(); group.add(masts);
  for (const { geo, mat } of crescent) { const m = new THREE.InstancedMesh(geo, mat, 2); crowns.forEach((c, i) => m.setMatrixAt(i, c)); m.computeBoundingSphere(); group.add(m); }
  const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wrap.p, 3)); wg.setAttribute('uv', new THREE.Float32BufferAttribute(wrap.uv, 2)); wg.setAttribute('aSway', new THREE.Float32BufferAttribute(wrap.s, 1)); wg.computeVertexNormals(); group.add(new THREE.Mesh(wg, cloth));

  // the light it gives off, seen as a soft ball in the haze from far away
  const mid = bottom + GIANT.size * .42;
  const glow = halos(new Float32Array([GIANT.x, mid, GIANT.z, GIANT.x, mid - 1, GIANT.z]), new Float32Array([.5, .3, .12, .36, .23, .1]), new Float32Array([64, 26]), 700); group.add(glow);
  return { swing, glow, bulbs: ownMesh,
    update(t, lit) {
      swing.rotation.z = .006 * sin(t * .62); swing.rotation.x = .004 * sin(t * .47 + 1); swing.rotation.y = .14 * sin(t * .09);
      if (glass) glass.emissiveIntensity = .2 + lit * 1.9;
      for (const m of metals) m.emissiveIntensity = lit * .7;
      beamMat.uniforms.k.value = lit * .09; beam.visible = lit > .05;
    } };
}
