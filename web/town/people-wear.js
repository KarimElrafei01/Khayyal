// What people in New Cairo carry and wear: takeaway coffee cups, handbags, sunglasses, caps.
// Four instanced meshes, filled each frame from the baked bone texture (the hand, or the head with the same turn the shader gives it). Only near him.
import * as THREE from 'three';
import { mergeGeometries } from '/node_modules/three/examples/jsm/utils/BufferGeometryUtils.js';
const sendN = (a, n) => { a.clearUpdateRanges(); if (n > 0) { a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; } };
const { floor, min, abs, sin, cos } = Math;
const paint = (g, color) => { const c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g.index ? g.toNonIndexed() : g; };
const lathe = (pts, seg = 12) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), seg);
const tube = (pts, r, color, closed = false) => paint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), closed), 14, r, 5, closed), color);
function cupGeo() { // white paper cup, brown sleeve, black lid
  return mergeGeometries([paint(lathe([[.001, -.055], [.027, -.055], [.0345, .052]]), 0xf1eee6), paint(lathe([[.0303, -.02], [.0336, .022]]), 0x8a6236),
    paint(lathe([[.037, .05], [.037, .058], [.028, .061], [.026, .07], [.001, .07]]), 0x151515)]);
}
function bagGeo() { // structured handbag hanging from the hand (or forearm)
  const g = new THREE.BoxGeometry(.11, .2, .3, 4, 6, 8), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), t = .5 - y / .2, ex = abs(x) / .055, ez = abs(z) / .15; p.setXYZ(i, x * (.55 + .45 * t) * (1 - .25 * ez ** 6), y, z * (.82 + .18 * t) * (1 - .06 * ex ** 4)); }
  g.computeVertexNormals();
  return mergeGeometries([paint(g.translate(0, -.21, 0), 0xffffff), tube([[0, -.115, -.08], [0, -.02, -.045], [0, .006, 0], [0, -.02, .045], [0, -.115, .08]], .007, 0x9a9a9a),
    paint(new THREE.BoxGeometry(.012, .018, .04).translate(.05, -.16, 0), 0xd9b96a)]);
}
function shadesGeo() { // origin between the eyes, just in front of the face
  const lens = s => paint(new THREE.CylinderGeometry(.027, .027, .005, 14).rotateX(Math.PI / 2).scale(1.12, .82, 1).translate(s * .034, -.002, .004), 0x0b0d10);
  const rim = s => tube(Array.from({ length: 10 }, (_, i) => [s * .034 + cos(i / 10 * 6.283) * .031, -.002 + sin(i / 10 * 6.283) * .0225, .005]), .0028, 0x1a1a1a, true);
  return mergeGeometries([lens(1), lens(-1), rim(1), rim(-1), tube([[-.01, .006, .008], [0, .011, .01], [.01, .006, .008]], .0025, 0x1a1a1a),
    tube([[.063, .004, .002], [.078, .006, -.035], [.082, .002, -.09], [.08, -.02, -.115]], .0028, 0x1a1a1a), tube([[-.063, .004, .002], [-.078, .006, -.035], [-.082, .002, -.09], [-.08, -.02, -.115]], .0028, 0x1a1a1a)]);
}
function capGeo() { // origin at the crown of the head
  const dome = new THREE.SphereGeometry(.104, 16, 7, 0, Math.PI * 2, 0, Math.PI * .52).scale(1, .82, 1.13).translate(0, -.068, -.008);
  const brim = new THREE.CylinderGeometry(.078, .078, .008, 14, 1, false, -Math.PI / 2, Math.PI).scale(1, 1, 1.12).translate(0, -.062, .085).rotateX(.0);
  return mergeGeometries([paint(dome, 0xffffff), paint(brim, 0xd0d0d0), paint(new THREE.SphereGeometry(.009, 6, 4).translate(0, .018, -.008), 0xd0d0d0)]);
}
const TINTS = { cup: [0xffffff], bag: [0x141414, 0x8a6a4a, 0xd8c7ae, 0x5a1f26, 0xe9e4da], shades: [0xffffff], cap: [0x17181c, 0x1f2c4c, 0xe8e6e0, 0x8c1f1a, 0x56604a] };

export function makeWear(parent, assets, list) {
  const N = 40, matte = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .7 }), gloss = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .12, metalness: .3, envMapIntensity: 1.5 });
  const mk = (name, g, m, shadow) => { const im = new THREE.InstancedMesh(g, m, N); im.count = 0; im.visible = false; im.frustumCulled = false; im.castShadow = shadow; im.receiveShadow = true; im.name = 'wear-' + name; im.setColorAt(0, new THREE.Color(1, 1, 1)); parent.add(im); return im; };
  const M_ = { cup: mk('cup', cupGeo(), matte, false), bag: mk('bag', bagGeo(), matte, true), shades: mk('shades', shadesGeo(), gloss, false), cap: mk('cap', capGeo(), matte, false) };
  // where the eyes, the face and the crown are on each body
  const fit = assets.archs.map(a => { const bi = n => a.e.bones.findIndex(b => b[0] === n), of = n => ({ i: bi(n), p: new THREE.Vector3(...a.e.bones[bi(n)][2]) }), P = a.geos[0].attributes.position, eye = a.e.eyeY; let zf = 0, hw = 0;
    for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i); if (abs(y - eye) < .012 && abs(x) > .02 && abs(x) < .045) zf = Math.max(zf, z); if (abs(y - eye - .04) < .012) hw = Math.max(hw, abs(x)); }
    let top = 0; for (let i = 0; i < P.count; i++) if (abs(P.getX(i)) < .055 && P.getZ(i) > -.08 && P.getZ(i) < .09) top = Math.max(top, P.getY(i));     // the top of the hair, not of the skull
    return { head: of('head'), w: of('wrist.R'), l: of('wrist.L'), f: of('finger3-1.R'), fl: of('finger3-1.L'), eye, top: a.e.headTop - .032, zf, k: Math.min(1.22, Math.max(.98, hw / .083)) }; });
  const width = assets.bones.image.width, M = new THREE.Matrix4(), P = new THREE.Matrix4(), Mi = new THREE.Matrix4(), R = new THREE.Matrix4(), T = new THREE.Matrix4(), v = new THREE.Vector3(), v2 = new THREE.Vector3(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), up = new THREE.Vector3(0, 1, 0), col = new THREE.Color(), c = {};
  const boneM = (p, b, out) => { const data = assets.archs[p.arch].bones.image.data, n = p.n, f = p.info.loop ? p.fr % n : min(p.fr, n - 1), r = p.row + (floor(f + .5) % n), o = (r * width + b * 3) * 4; return out.set(data[o], data[o + 1], data[o + 2], data[o + 3], data[o + 4], data[o + 5], data[o + 6], data[o + 7], data[o + 8], data[o + 9], data[o + 10], data[o + 11], 0, 0, 0, 1); };
  const add = (k, p, m) => { const im = M_[k], n = c[k]; if (n >= N) return; im.setMatrixAt(n, m); im.setColorAt(n, col.set(k === 'cap' && p.capColor !== undefined ? p.capColor : TINTS[k][(p.id * 7 + (k === 'cap' ? p.id >> 2 : 0)) % TINTS[k].length])); c[k] = n + 1; };
  const hold = (p, B, b, fb, k, lift) => { boneM(p, B[b].i, Mi); v.copy(B[b].p).lerp(B[fb].p, k).applyMatrix4(Mi).applyMatrix4(P); v.y += lift; M.compose(v, q.setFromAxisAngle(up, p.yaw), one); };
  return (hx, hz) => {
    for (const k in M_) c[k] = 0;
    for (let i = 0; i < list.length; i++) { const p = list[i]; if (!(p.face || p.cup || p.bag) || !p.vis || !p.info || p.state === 'flee' || p.state === 'act') continue; if (abs(p.x - hx) > 40 || abs(p.z - hz) > 40) continue;
      const B = fit[p.arch]; P.compose(v.set(p.x, p.y, p.z), q.setFromAxisAngle(up, p.yaw), v2.set(p.sw, p.sh, p.sw));
      if (p.cup) { hold(p, B, 'w', 'f', 1.15, .015); add('cup', p, M); }
      if (p.bag && p.state !== 'sit') { hold(p, B, 'l', 'fl', .8, 0); add('bag', p, M); }
      if (p.face) { boneM(p, B.head.i, Mi); M.copy(P).multiply(Mi).multiply(T.makeTranslation(B.head.p.x, B.head.p.y, B.head.p.z)).multiply(R.makeRotationX(p.hp)).multiply(T.makeRotationY(p.hy)).multiply(R.makeTranslation(-B.head.p.x, -B.head.p.y, -B.head.p.z));
        if (p.face & 1) add('shades', p, T.makeTranslation(0, B.eye, B.zf + .006).premultiply(M));
        else if (p.face & 4) add('shades', p, T.makeRotationX(-.55).setPosition(0, B.top - .02, B.zf - .002).premultiply(M));      // pushed up into the hair
        if (p.face & 2) add('cap', p, T.makeScale(B.k, 1, B.k).setPosition(0, B.top + .004, .012).premultiply(M)); } }
    for (const k in M_) { const m = M_[k]; m.count = c[k]; m.visible = c[k] > 0; if (c[k]) { sendN(m.instanceMatrix, c[k]); sendN(m.instanceColor, c[k]); } }
  };
}
