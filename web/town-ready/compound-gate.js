// The gate and the things of daily life: barrier arms that move and their cabinets, speed bumps, cameras, the guard's cabin, and in the
// gardens and on the fronts: lit windows with curtains, doors left ajar, a pram, toys, a barbecue, bicycles. The solid things are modelled
// in Sculta (web/parts/compound/props.glb) and share one finish with the golf cart (compound-cart.js).
import * as THREE from 'three';
import { rng } from './newcairo-geo.js';
import { mergeGeometries } from '/node_modules/three/examples/jsm/utils/BufferGeometryUtils.js';
import { Y, bag, stdMat } from './compound-kit.js';
import { contact } from './compound-cart.js';

export function makeGate(group, solid, A) {
  const mat = stdMat(.55), matte = stdMat(.85, 0), glow = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), P = A.props;
  const things = [], shades = [];
  const set = (name, x, y, z, yaw = 0, roll = 0) => { const g = P[name].clone(); if (roll) g.rotateZ(roll); g.rotateY(yaw); g.translate(x, y, z); things.push(g); };
  const shade = (x, z, w, d, yaw = 0, y = Y) => shades.push(new THREE.Matrix4().compose(new THREE.Vector3(x, y + .012, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw), new THREE.Vector3(w, 1, d)));
  // ---- the two arms: banded, with a red lamp at the tip; each turns about its hub on the side of its cabinet
  const arms = [[-93.2, -1], [-90.8, 1]].map(([bz, dir]) => {
    const m = new THREE.Mesh(P.arm.clone().rotateY(dir > 0 ? 0 : Math.PI), A.mat); m.name = 'arm'; m.castShadow = m.receiveShadow = true; m.position.set(306.87, Y + 1.055, bz); group.add(m);
    set('unit', 306.6, Y + .18, bz); shade(306.6, bz, .95, .95, 0, Y + .18);
    const box = solid.add(306.6, bz + dir * 2.9, .15, 2.75, Y + .8, Y + 1.35);
    return { m, dir, box, k: 0, req: false, hold: 0, z: bz + dir * 2.9 };
  });
  // ---- still things at the gate
  const s = bag(), l = bag();
  for (let i = 0; i < 14; i++) for (const x of [310.5, 297.9]) { const z = -99 + i + .5; if (z > -93.7 && z < -90.3) continue; set(i % 2 ? 'bumpa' : 'bumpb', x, Y, z); }
  for (const [x, z, f] of [[309.66, -99.7, 1], [309.66, -84.3, 1], [299.44, -99.7, -1], [299.44, -84.3, -1]]) set('cam', x, Y + 4.55, z, f > 0 ? 0 : Math.PI);
  // the cabin, with clear glass so that the man in it is seen
  const B = Y + .18, cx = 301.6, cz = -92, hx = .85, hz = 1.0;
  set('cab', cx, B, cz);
  const panes = []; for (const e of [-1, 1]) { panes.push(new THREE.PlaneGeometry(hx * 2 - .08, 1.2).translate(cx, B + 1.71, cz + e * hz)); panes.push(new THREE.PlaneGeometry(hz * 2 - .08, 1.2).rotateY(Math.PI / 2).translate(cx + e * hx, B + 1.71, cz)); }
  const glass = new THREE.Mesh(mergeGeometries(panes), new THREE.MeshStandardMaterial({ color: 0xa8c4cc, transparent: true, opacity: .15, roughness: .05, metalness: .4, envMap: A.mat.envMap, depthWrite: false, side: THREE.DoubleSide })); glass.name = 'cabin-glass'; group.add(glass);
  // ---- daily life. Lit windows with curtains, on the apartment blocks (east faces) and the villas that face the drive
  const R = rng(9001), warm = [0xffd9a0, 0xf6c988, 0xffe6bd, 0xd8e4ee], curtain = [0xe8d8c0, 0xc9a58a, 0x9fb0b8, 0xd8c8d0, 0xf0ead8];
  const windowAt = (x, z, w, y0, y1, nx, nz) => { const cw = warm[(R() * 4) | 0], cc = curtain[(R() * 5) | 0], tx = Math.abs(nz), tz = Math.abs(nx), yaw = 0;
    l.box(tx ? w : .02, y1 - y0, tz ? w : .02, new THREE.Color(cw).multiplyScalar(.82), x, (y0 + y1) / 2, z, yaw);
    for (const e of [-1, 1]) for (let i = 0; i < 4; i++) { const u = e * (w / 2 - .08 - i * .09 * (.6 + R() * .6)); l.box(tx ? .085 : .025, y1 - y0 - .04, tz ? .085 : .025, new THREE.Color(cc).multiplyScalar(i % 2 ? .78 : .6), x + u * tx + nx * .012, (y0 + y1) / 2, z + u * tz + nz * .012); }
    s.box(tx ? .06 : .05, y1 - y0, tz ? .06 : .05, 0x2a2b2d, x + nx * .03, (y0 + y1) / 2, z + nz * .03); };
  for (const cz of [-135, -97, -59]) for (let f = 0; f < 4; f++) for (let i = 0; i < 5; i++) if (R() < .34) { const u = -13 + 1.2 + i * 5 + 1.45, y = Y + f * 3.2; windowAt(193 + 5 - .06, cz - u, 2.7, y + (f ? .2 : .95), y + 2.6, 1, 0); }
  // a door left ajar at two villas: the dark inside and the leaf swung in
  for (const [x, z, f] of [[232.9, -52.2, -1], [268.9, -142.0, 1]]) { l.box(1.1, 2.4, .02, 0x3a2a18, x, Y + 1.22, z + f * .09); l.box(.25, 2.35, .03, 0xffd9a0, x + .4, Y + 1.2, z + f * .1); s.box(.75, 2.45, .06, 0x7d5432, x - .25, Y + 1.24, z + f * .3, f * .55); solid.add(x - .25, z + f * .3, .38, .1, Y, Y + 2.4, f * .55); }
  // ---- toys, a pram, a barbecue, bicycles standing about
  const toys = (x, z) => { const kinds = ['toyball', 'toyblocka', 'toyblockb', 'toyblockc', 'toyduck', 'toyrings', 'toyblocka']; kinds.forEach((k, i) => { const px = x + (R() - .5) * 2.0, pz = z + (R() - .5) * 1.4; set(k, px, Y, pz, R() * 6); shade(px, pz, .24, .26); });
    set('toytruck', x + .9, Y, z, 2.2); shade(x + .9, z, .34, .56, 2.2); set('toypail', x - .9, Y, z + .5, 1); shade(x - .9, z + .5, .34, .34); };
  toys(223.5, -63.6); toys(258, -122);
  const pram = (x, z, yaw) => { set('pram', x, Y, z, yaw); shade(x, z, .72, 1.0, yaw); solid.add(x, z, .3, .45, Y, Y + 1, yaw); };
  pram(236.5, -123.4, .6);
  set('bbq', 262.6, Y, -122.2); shade(262.6, -122.2, 1.3, .9); solid.add(262.6, -122.2, .35, .35, Y, Y + 1.1);
  for (const [x, z, yaw, k] of [[214.6, -66, 1.4, 'bikeb'], [249, -121.6, -1.2, 'bike']]) { set(k, x, Y, z, yaw, .09); shade(x, z, .4, 1.3, yaw); solid.add(x, z, .16, .8, Y, Y + 1, yaw); }
  const all = new THREE.Mesh(mergeGeometries(things), A.mat); all.name = 'compound-things'; all.castShadow = all.receiveShadow = true;
  const blob = contact(1, 1, .55), blobs = new THREE.InstancedMesh(blob.geometry, blob.material, shades.length); shades.forEach((m, i) => blobs.setMatrixAt(i, m)); blobs.name = 'compound-contact'; blobs.renderOrder = 1; blobs.computeBoundingSphere();
  group.add(all, blobs, s.mesh(mat, 'compound-doors'), l.mesh(glow, 'compound-lit', false));
  return { arms, mat, matte, glow, // an arm stays up while somebody asks for it (req), and a moment longer
    step(dt) { for (const a of arms) { if (a.req) a.hold = 1.2; else a.hold -= dt; a.req = false; const want = a.hold > 0 ? 1 : 0; if (a.k === want) continue; a.k = Math.max(0, Math.min(1, a.k + Math.sign(want - a.k) * dt / 1.6)); const e = a.k * a.k * (3 - 2 * a.k); a.m.rotation.x = -a.dir * e * 1.45; a.box.on = a.k < .55; } } };
}
