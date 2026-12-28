// The riders' stand: a steel-framed canvas gazebo, a panelled timber counter and the small things riders leave about, and the soft
// insulated bags stacked beside it. +z is the side that faces the road. Merged by material, so the whole stand is a few draw calls.
import * as THREE from 'three';
import { mergeGeometries } from '/node_modules/three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from '/node_modules/three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { boxArt, canvasTex, fabric, ORANGE } from './bike.js';
const { sin, cos, PI, abs, random } = Math;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const tube = (pts, r, seg = 20, rs = 8, closed = false) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V(...p)), closed, 'catmullrom', .15), seg, r, rs, closed);
const rbox = (w, h, d, x, y, z, r = .012, ry = 0) => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.01, h / 2.01, d / 2.01)).rotateY(ry).translate(x, y, z);
const cyl = (r0, r1, h, x, y, z, n = 16) => new THREE.CylinderGeometry(r1, r0, h, n).translate(x, y, z);
const grain = (base, dark, n, long) => canvasTex(512, 512, g => { g.fillStyle = base; g.fillRect(0, 0, 512, 512); for (let i = 0; i < n; i++) { g.fillStyle = random() < .5 ? dark : 'rgba(255,225,190,.08)'; g.fillRect(random() * 512, random() * 512, long ? 1 + random() * 2 : 2, long ? 20 + random() * 120 : 2); } });

export function makeStand() {
  const S = o => new THREE.MeshStandardMaterial(o), weave = fabric();
  const mats = {
    orange: S({ color: ORANGE, roughness: .72, bumpMap: weave, bumpScale: 1.2 }), cream: S({ color: 0xf0e6d4, roughness: .8, bumpMap: weave, bumpScale: 1.2, side: THREE.DoubleSide }),
    canvas: S({ color: ORANGE, roughness: .8, bumpMap: weave, bumpScale: 1.2, side: THREE.DoubleSide }), black: S({ color: 0x17140f, roughness: .6 }), strap: S({ color: 0x23201c, roughness: .9, bumpMap: weave, bumpScale: 2 }),
    steel: S({ color: 0x9a9ea4, roughness: .34, metalness: .85 }), wood: S({ map: grain('#8a5c36', 'rgba(40,20,5,.3)', 900, true), roughness: .6 }), wood2: S({ map: grain('#5d3b22', 'rgba(20,10,2,.35)', 700, true), roughness: .65 }),
    reflect: S({ color: 0xdfe4e8, roughness: .24, metalness: .8, emissive: 0x3a3f44, emissiveIntensity: .5 }), white: S({ color: 0xf4f1ea, roughness: .35 }), glass: S({ color: 0x8a3d12, roughness: .08, metalness: .1, transparent: true, opacity: .8 }),
    glow: S({ color: 0xfff2cc, emissive: 0xffd27a, emissiveIntensity: 1.4 }),
  };
  const art = S({ map: boxArt(), roughness: .66, bumpMap: weave, bumpScale: 1 });
  const by = new Map(), add = (m, ...gs) => { let l = by.get(m); if (!l) by.set(m, l = []); for (let g of gs) { if (g.index) g = g.toNonIndexed(); if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(g.attributes.position.count * 2, 2)); g.clearGroups(); l.push(g); } };
  const g = new THREE.Group(); g.name = 'talabat-stand';

  // ---- a soft insulated bag: rounded and a little overstuffed, piped edges, a zip under the lid, straps, a pocket and reflective tape
  function bag(x, y, z, ry, w = .48, h = .42, d = .4) {
    const M = new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), ry), V(1, 1, 1)), put = (m, ...gs) => add(m, ...gs.map(q => q.applyMatrix4(M)));
    const puff = (px, py, pz) => { const u = px / (w / 2), v = (py - h / 2) / (h / 2), t = pz / (d / 2), k = (a, b) => Math.max(0, 1 - a * a) * Math.max(0, 1 - b * b);
      const wr = .0035 * sin(px * 61 + py * 23) * sin(py * 47 + pz * 31); return [px + (abs(u) > .8 ? Math.sign(u) * (.022 * k(v, t) + wr) : 0), py + (v > .8 ? .016 * k(u, t) : 0), pz + (abs(t) > .8 ? Math.sign(t) * (.022 * k(u, v) + wr) : 0)]; };
    const shell = new RoundedBoxGeometry(w, h, d, 9, .06).translate(0, h / 2, 0), P = shell.attributes.position; for (let i = 0; i < P.count; i++) P.setXYZ(i, ...puff(P.getX(i), P.getY(i), P.getZ(i))); shell.computeVertexNormals(); put(mats.orange, shell);
    const ring = (yy, r, m, in_ = .012) => { const a = w / 2 - in_, b = d / 2 - in_; put(m, tube([[-a + .04, yy, b], [a - .04, yy, b], [a, yy, b - .04], [a, yy, -b + .04], [a - .04, yy, -b], [-a + .04, yy, -b], [-a, yy, -b + .04], [-a, yy, b - .04]], r, 90, 6, true)); };
    ring(h - .012, .008, mats.black, .018); ring(.014, .012, mats.black, .016); ring(h * .78, .0075, mats.black, .002);
    for (let i = 0; i < 26; i++) put(mats.steel, rbox(.006, .012, .005, -w * .4 + i * w * .8 / 25, h * .78, d / 2 + .006, .001));
    put(mats.steel, rbox(.016, .026, .008, w * .36, h * .76, d / 2 + .012, .003)); put(mats.strap, rbox(.012, .05, .004, w * .36, h * .73, d / 2 + .016, .002));
    for (const s of [-1, 1]) put(mats.black, tube([[s * (w / 2 - .015), .03, d / 2 - .015], [s * (w / 2 - .008), h / 2, d / 2 - .008], [s * (w / 2 - .015), h - .03, d / 2 - .015]], .009, 14, 6), tube([[s * (w / 2 - .015), .03, -d / 2 + .015], [s * (w / 2 - .008), h / 2, -d / 2 + .008], [s * (w / 2 - .015), h - .03, -d / 2 + .015]], .009, 14, 6));
    for (const s of [-1, 1]) put(mats.strap, rbox(.04, h * .8, .006, s * w * .27, h * .42, -d / 2 - .032, .002), tube([[s * w * .27, h * .8, -d / 2 - .03], [s * w * .33, h * .55, -d / 2 - .085], [s * w * .3, h * .18, -d / 2 - .065], [s * w * .27, h * .05, -d / 2 - .03]], .014, 18, 6));
    put(mats.strap, tube([[-.09, h + .012, 0], [-.05, h + .06, 0], [.05, h + .06, 0], [.09, h + .012, 0]], .012, 16, 6));
    for (const s of [-1, 1]) put(mats.orange, rbox(.035, h * .42, d * .62, s * (w / 2 + .026), h * .3, 0, .016)), put(mats.black, rbox(.006, .008, d * .52, s * (w / 2 + .046), h * .46, 0, .002));
    const face = new THREE.PlaneGeometry(w * .82, h * .66, 16, 14), F = face.attributes.position; for (let i = 0; i < F.count; i++) { const q = puff(F.getX(i), F.getY(i) + h * .39, d / 2); F.setXYZ(i, q[0], q[1], q[2] + .003); } face.computeVertexNormals(); put(art, face);
  }
  bag(.7, 0, -.5, .16); bag(.72, .44, -.52, -.12, .46, .4, .38); bag(1.2, 0, .02, -.55);

  // ---- the gazebo: four poles with braces, a pitched canvas top and a scalloped valance in two colours
  const X = 1.55, Z0 = -1.0, Z1 = .55, H = 2.3;
  for (const x of [-X, X]) for (const z of [Z0, Z1]) { add(mats.steel, cyl(.028, .028, H, x, H / 2, z, 12), cyl(.05, .05, .05, x, H - .02, z, 12), tube([[x, H - .42, z], [x - Math.sign(x) * .36, H - .02, z]], .014, 4)); add(mats.black, cyl(.13, .11, .07, x, .035, z, 20), cyl(.038, .038, .09, x, 1.15, z, 12)); }
  for (const z of [Z0, Z1]) add(mats.steel, tube([[-X, H, z], [X, H, z]], .02, 4)); for (const x of [-X, X]) add(mats.steel, tube([[x, H, Z0], [x, H, Z1]], .02, 4));
  const zm = (Z0 + Z1) / 2, apex = [0, H + .55, zm], corners = [[-X - .08, Z0 - .08], [X + .08, Z0 - .08], [X + .08, Z1 + .08], [-X - .08, Z1 + .08]];
  for (let s = 0; s < 4; s++) { const a = corners[s], b = corners[(s + 1) % 4];
    for (let k = 0; k < 4; k++) { const pos = [], uv = [], idx = [], n = 6, m = 4;
      for (let j = 0; j <= n; j++) { const t = j / n; for (let i = 0; i <= m; i++) { const u = (k + i / m) / 4, ex = a[0] + (b[0] - a[0]) * u, ez = a[1] + (b[1] - a[1]) * u, sag = sin(t * PI) * (.05 + .02 * sin(u * PI * 8));
          pos.push(ex + (apex[0] - ex) * t, H + .03 + (apex[1] - H - .03) * t - sag * sin(u * PI) - .012 * sin(PI * i / m), ez + (apex[2] - ez) * t); uv.push(u * 4, t * 2); } }
      for (let j = 0; j < n; j++) for (let i = 0; i < m; i++) { const q = j * (m + 1) + i, r = q + m + 1; idx.push(q, q + 1, r, q + 1, r + 1, r); }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals(); add(k % 2 ? mats.cream : mats.canvas, geo); }
    for (let k = 0; k < 9; k++) { const pos = [], uv = [], idx = [], n = 8; for (let i = 0; i <= n; i++) { const u = (k + i / n) / 9, x = a[0] + (b[0] - a[0]) * u, z = a[1] + (b[1] - a[1]) * u, fold = .022 * sin(i / n * PI * 2 + k), ox = (b[1] - a[1]), oz = -(b[0] - a[0]), l = Math.hypot(ox, oz);
          pos.push(x, H + .04, z, x + ox / l * fold, H - .1 - .08 * sin(i / n * PI), z + oz / l * fold); uv.push(u * 9, 1, u * 9, 0); } for (let i = 0; i < n; i++) { const q = i * 2; idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals(); add(k % 2 ? mats.cream : mats.canvas, geo); }
    add(mats.strap, tube([[a[0], H + .04, a[1]], [(a[0] + apex[0]) / 2, (H + apex[1]) / 2 - .03, (a[1] + apex[2]) / 2], apex], .01, 10, 5)); }
  add(mats.steel, cyl(.03, .008, .14, 0, apex[1] + .06, zm, 10));
  // the sign, hung in a steel frame under the back rail
  const sign = canvasTex(1024, 256, (c, w, h) => { c.fillStyle = '#ff5a00'; c.fillRect(0, 0, w, h); for (let i = 0; i < 4000; i++) { c.fillStyle = i % 2 ? 'rgba(255,255,255,.06)' : 'rgba(90,20,0,.08)'; c.fillRect(random() * w, random() * h, 3, 3); } c.strokeStyle = '#fff'; c.lineWidth = 8; c.strokeRect(16, 16, w - 32, h - 32); c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '800 98px "Cairo","Segoe UI",sans-serif'; c.direction = 'rtl'; c.fillText('طلبات · استاند الطيارين', w / 2, 92); c.direction = 'ltr'; c.font = '700 64px "Segoe UI",sans-serif'; c.fillText('talabat riders', w / 2, 188); });
  const face = new THREE.Mesh(new THREE.PlaneGeometry(1.9, .46), S({ map: sign, emissive: 0xffffff, emissiveMap: sign, emissiveIntensity: .22, roughness: .5 })); face.position.set(0, 1.93, Z0 + .04); g.add(face);
  add(mats.wood2, rbox(1.98, .54, .03, 0, 1.93, Z0 + .012)); for (const x of [-.85, .85]) add(mats.steel, tube([[x, 2.19, Z0 + .02], [x, H, Z0]], .007, 3));
  // string of bulbs along the front
  const wire = []; for (let i = 0; i <= 12; i++) { const u = i / 12; wire.push([-X + 2 * X * u, H - .07 - .09 * sin(u * PI * 3) ** 2, Z1 + .02]); } add(mats.black, tube(wire, .006, 60, 4));
  for (let i = 1; i < 12; i++) add(mats.glow, new THREE.SphereGeometry(.028, 12, 8).translate(wire[i][0], wire[i][1] - .045, wire[i][2])), add(mats.black, cyl(.012, .012, .03, wire[i][0], wire[i][1] - .014, wire[i][2], 8));
  // ---- the counter: legs, rails, recessed panels and an overhanging plank top
  const cx = -.75, cz = -.5;
  for (const x of [-.55, .55]) for (const z of [-.22, .22]) add(mats.wood2, rbox(.07, .88, .07, cx + x, .44, cz + z));
  for (const y of [.12, .84]) { for (const z of [-.22, .22]) add(mats.wood2, rbox(1.04, .07, .045, cx, y, cz + z)); for (const x of [-.55, .55]) add(mats.wood2, rbox(.045, .07, .38, cx + x, y, cz)); }
  for (let i = 0; i < 7; i++) add(mats.wood, rbox(.142, .66, .02, cx - .45 + i * .15, .48, cz + .215, .006)); for (const x of [-.54, .54]) for (let i = 0; i < 3; i++) add(mats.wood, rbox(.02, .66, .125, cx + x, .48, cz - .13 + i * .13, .006));
  for (let i = 0; i < 4; i++) add(mats.wood, rbox(1.24, .045, .148, cx, .91, cz - .23 + i * .153, .01));
  const plaque = new THREE.Mesh(new THREE.PlaneGeometry(.6, .36), S({ roughness: .55, map: canvasTex(640, 384, (c, w, h) => { c.fillStyle = '#ff5a00'; c.fillRect(0, 0, w, h); c.strokeStyle = '#fff'; c.lineWidth = 7; c.strokeRect(14, 14, w - 28, h - 28); c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.direction = 'rtl'; c.font = '800 92px "Cairo","Segoe UI",sans-serif'; c.fillText('استلام الأوردرات', w / 2, 128); c.direction = 'ltr'; c.font = '800 60px "Segoe UI",sans-serif'; c.fillText('talabat', w / 2, 238); c.font = '600 40px "Segoe UI",sans-serif'; c.fillText('order pick-up', w / 2, 308); }) })); plaque.position.set(cx, .5, cz + .232); g.add(plaque); add(mats.black, rbox(.63, .39, .008, cx, .5, cz + .224, .004));
  // on the counter: a tea glass and saucer, a thermos, a phone on charge, a clipboard of orders, a helmet, a lamp
  add(mats.glass, cyl(.026, .036, .085, cx + .1, .975, cz + .13)); add(mats.white, cyl(.055, .06, .008, cx + .1, .937, cz + .13, 20));
  add(mats.steel, cyl(.055, .055, .24, cx - .42, 1.05, cz - .1, 20), cyl(.038, .034, .05, cx - .42, 1.195, cz - .1, 16)); add(mats.black, cyl(.057, .057, .05, cx - .42, .96, cz - .1, 20), tube([[cx - .365, 1.14, cz - .1], [cx - .32, 1.08, cz - .1], [cx - .365, 1.0, cz - .1]], .009, 10));
  add(mats.black, rbox(.075, .012, .15, cx - .18, .938, cz + .08, .004, .4), tube([[cx - .2, .94, cz + .02], [cx - .28, .937, cz - .12], [cx - .24, .937, cz - .25], [cx - .2, .7, cz - .27]], .004, 20, 4));
  add(mats.wood2, rbox(.2, .012, .27, cx + .34, .94, cz + .06, .003, -.25)); add(mats.white, rbox(.175, .006, .23, cx + .34, .949, cz + .06, .002, -.25)); add(mats.steel, rbox(.08, .016, .025, cx + .31, .958, cz - .045, .004, -.25));
  add(mats.orange, new THREE.SphereGeometry(.135, 24, 14, 0, PI * 2, 0, PI * .64).scale(1, 1, 1.15).translate(cx + .36, 1.0, cz - .16)); add(mats.black, new THREE.TorusGeometry(.12, .014, 8, 28).rotateX(PI / 2).scale(1, 1, 1.15).translate(cx + .36, .945, cz - .16), new THREE.SphereGeometry(.138, 20, 6, PI * .2, PI * .6, PI * .34, PI * .2).scale(1, 1, 1.15).translate(cx + .36, 1.0, cz - .16));
  // a plastic stool and two cones
  for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) add(mats.white, tube([[-.1 + a * .13, .44, .22 + b * .13], [-.1 + a * .17, 0, .22 + b * .17]], .018, 3)); add(mats.white, rbox(.34, .04, .34, -.1, .455, .22, .018));
  for (const x of [-1.85, 1.85]) { add(mats.black, rbox(.28, .035, .28, x, .018, .75, .008)); add(mats.canvas, cyl(.1, .025, .46, x, .265, .75, 20)); add(mats.reflect, cyl(.07, .052, .09, x, .28, .75, 20)); }

  for (const [m, l] of by) { const mesh = new THREE.Mesh(mergeGeometries(l, false), m); mesh.castShadow = mesh.receiveShadow = true; g.add(mesh); }
  g.userData.solids = [[-X, Z0, .12, .12], [X, Z0, .12, .12], [-X, Z1, .12, .12], [X, Z1, .12, .12], [cx, cz, .62, .32], [.72, -.5, .3, .28], [1.2, .02, .28, .28]];
  return g;
}
