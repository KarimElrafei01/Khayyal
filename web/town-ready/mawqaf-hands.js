// Things the people of Al Maw2af carry: tea glasses, travel bags, plastic shopping bags, backpacks.
// Five instanced meshes (the fifth is the food a seller hands over); each frame the hand (or the back) of the few who carry something is read from the baked bone texture.
import * as THREE from 'three';
import { mergeGeometries } from '/node_modules/three/examples/jsm/utils/BufferGeometryUtils.js';
// send only the used part of an instance list to the graphics chip (the lists are sized for the worst case)
const sendN = (a, n) => { a.clearUpdateRanges(); if (n > 0) { a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; } };
const { sin, cos, floor, min } = Math;

const paint = (g, color, r = 0) => { const c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const j = 1 + r * (((i * 2654435761) >>> 24) / 255 - .5); a.set([c.r * j, c.g * j, c.b * j], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g.index ? g.toNonIndexed() : g; };
const lathe = (pts, seg = 14) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), seg);
// a small waisted tea glass with tea in it and mint leaves
function glassGeo() {
  return mergeGeometries([paint(lathe([[.001, -.04], [.026, -.04], [.0245, -.01], [.027, .02], [.031, .052]], 12), 0x8a3c06), paint(lathe([[.031, .052], [.033, .062], [.031, .0635], [.029, .058]], 12), 0xcfd8d4),
    paint(new THREE.CircleGeometry(.0305, 12).rotateX(-Math.PI / 2).translate(0, .05, 0), 0x8c3408), paint(new THREE.IcosahedronGeometry(.011, 0).scale(1.6, .35, 1).translate(.006, .056, .004), 0x3d6b24)]);
}
// soft box: a subdivided box pulled towards an ellipsoid, then sagged and creased
function soft(w, h, d, round, crease, seed) {
  const g = new THREE.BoxGeometry(w, h, d, 10, 8, 6), p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const nx = v.x / (w / 2), ny = v.y / (h / 2), nz = v.z / (d / 2), l = Math.hypot(nx, ny, nz) || 1, k = 1 - round + round * 1.22 / l;
    v.x *= k; v.y *= k; v.z *= k; const c = crease * (sin(v.x * 41 + seed) * sin(v.y * 53 + seed * 2) + .6 * sin(v.z * 67 + v.x * 29));
    v.z += c; v.x += c * .5; v.z *= 1 + .18 * -ny; p.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals(); return g;
}
const strap = (pts, r, color) => paint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), 12, r, 5), color);
function duffelGeo() { // hangs from the hand at the origin
  return mergeGeometries([paint(soft(.2, .24, .46, .55, .006, 1).translate(0, -.27, 0), 0xffffff, .12),
    strap([[0, -.17, -.13], [0, -.05, -.07], [0, .005, 0], [0, -.05, .07], [0, -.17, .13]], .011, 0x303030),
    strap([[0, -.152, -.2], [0, -.14, 0], [0, -.152, .2]], .006, 0x1c1c1c), paint(new THREE.BoxGeometry(.205, .03, .3).translate(0, -.29, 0), 0x55585c),
    paint(new THREE.BoxGeometry(.012, .035, .006).translate(.012, -.15, .18), 0xc8b070)]);
}
function shopGeo() { // a thin plastic bag, knotted at the hand, full of bread and vegetables
  const body = lathe([[.001, -.40], [.085, -.39], [.125, -.34], [.12, -.27], [.085, -.2], [.035, -.13], [.018, -.1]], 14), p = body.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), k = 1 + .14 * sin(a * 5 + y * 30) + .08 * sin(a * 11 - y * 60); p.setXYZ(i, x * k, y, z * k * .72); }
  body.computeVertexNormals();
  return mergeGeometries([paint(body, 0xffffff, .14), strap([[0, -.1, -.015], [0, .0, -.02], [0, .012, 0], [0, .0, .02], [0, -.1, .015]], .006, 0xdcdcdc),
    paint(new THREE.CylinderGeometry(.012, .016, .12, 6).rotateZ(.4).translate(.03, -.13, .01), 0x5a8030), paint(new THREE.SphereGeometry(.028, 8, 6).translate(-.035, -.155, 0), 0xb04020)]);
}
function packGeo() { // worn on the back: modelled behind the chest, z = -.0 at the shirt
  return mergeGeometries([paint(soft(.29, .38, .15, .5, .004, 3).translate(0, 0, -.075), 0xffffff, .12), paint(soft(.22, .2, .06, .55, .003, 5).translate(0, -.06, -.165), 0x9a9a9a, .1),
    strap([[-.085, .15, -.03], [-.11, .22, .08], [-.12, .12, .2], [-.13, -.1, .17], [-.11, -.17, -.02]], .014, 0x2a2a2a), strap([[.085, .15, -.03], [.11, .22, .08], [.12, .12, .2], [.13, -.1, .17], [.11, -.17, -.02]], .014, 0x2a2a2a),
    strap([[-.05, .19, -.08], [0, .24, -.07], [.05, .19, -.08]], .008, 0x1c1c1c)]);
}
function wrapGeo() { // food in a twist of paper, lying in an open palm
  return mergeGeometries([paint(lathe([[.001, -.035], [.02, -.02], [.033, .025], [.036, .04]], 9), 0xd9cfb6, .18), paint(new THREE.IcosahedronGeometry(.03, 1).scale(1, .75, 1).translate(0, .042, 0), 0xc08a35, .5)]);
}
export const HOLD = { glass: 0, duffel: 1, shop: 2, pack: 3, food: 4 };
const TINTS = [[0xffffff], [0x2c3e5c, 0x5a2a28, 0x34342f, 0x4a5a3a, 0x6a5236], [0xe8e6de, 0x8fb4d8, 0x39404a, 0xe0d0a8], [0x28344a, 0x6a2c30, 0x2f4a3a, 0x222226], [0xffffff]];

export function makeHands(parent, assets, list) {
  const N = 24, mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .72, metalness: 0 }), gm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .12, metalness: 0, envMapIntensity: 1.6 });
  const meshes = [glassGeo(), duffelGeo(), shopGeo(), packGeo(), wrapGeo()].map((g, k) => { const m = new THREE.InstancedMesh(g, k ? mat : gm, N); m.count = 0; m.frustumCulled = false; m.castShadow = k > 0; m.receiveShadow = true; m.name = 'mq-hands-' + k; m.setColorAt(0, new THREE.Color(1, 1, 1)); m.visible = false; parent.add(m); return m; });
  const bone = assets.archs.map(a => { const bi = n => a.e.bones.findIndex(b => b[0] === n), of = n => ({ i: bi(n), p: new THREE.Vector3(...a.e.bones[bi(n)][2]) }); return { w: of('wrist.R'), f: of('finger3-1.R'), c: of('spine01') }; });
  const width = assets.bones.image.width, M = new THREE.Matrix4(), P = new THREE.Matrix4(), Mi = new THREE.Matrix4(), v = new THREE.Vector3(), v2 = new THREE.Vector3(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), up = new THREE.Vector3(0, 1, 0), col = new THREE.Color(), T = new THREE.Matrix4();
  const boneM = (p, b, out) => { const data = assets.archs[p.arch].bones.image.data, n = p.n, f = p.info.loop ? p.fr % n : min(p.fr, n - 1), r = p.row + (floor(f + .5) % n), o = (r * width + b * 3) * 4; return out.set(data[o], data[o + 1], data[o + 2], data[o + 3], data[o + 4], data[o + 5], data[o + 6], data[o + 7], data[o + 8], data[o + 9], data[o + 10], data[o + 11], 0, 0, 0, 1); };
  const person = p => P.compose(v.set(p.x, p.y, p.z), q.setFromAxisAngle(up, p.yaw), v2.set(p.sw, p.sh, p.sw));
  return () => {
    const c = [0, 0, 0, 0, 0];
    for (let i = 0; i < list.length; i++) { const p = list[i]; if (!p.vis || !p.info || p.holds == null || p.state === 'flee' || p.state === 'act') continue; const k = p.holds; if (c[k] >= N) continue; const B = bone[p.arch]; person(p);
      if (k === 3) { boneM(p, B.c.i, Mi); M.copy(P).multiply(Mi).multiply(T.makeTranslation(B.c.p.x, B.c.p.y - .02, B.c.p.z - (p.wide ? .15 : p.name?.startsWith('youth') ? .08 : .115))); }
      else { boneM(p, B.w.i, Mi); v.copy(B.w.p).lerp(B.f.p, k && k < 4 ? .8 : 1.15).applyMatrix4(Mi).applyMatrix4(P); if (k === 4) v.y += .03; if (k === 0) { v.y += .012; v.x += sin(p.yaw) * .012; v.z += cos(p.yaw) * .012; } M.compose(v, q.setFromAxisAngle(up, p.yaw), one); }
      meshes[k].setMatrixAt(c[k], M); meshes[k].setColorAt(c[k], col.set(TINTS[k][p.id % TINTS[k].length])); c[k]++; }
    for (let k = 0; k < 5; k++) { const m = meshes[k]; m.count = c[k]; m.visible = c[k] > 0; if (c[k]) { sendN(m.instanceMatrix, c[k]); sendN(m.instanceColor, c[k]); } }
  };
}
