// The things he carries: a small red plastic shopping basket (on his forearm), a thin carrier bag, and the merged goods inside them.
import * as THREE from 'three';
import { mergeGeometries } from '/node_modules/three/examples/jsm/utils/BufferGeometryUtils.js';
const { PI, cos, sin, min, max } = Math;

const at = (g, x, y, z, rx = 0, ry = 0, rz = 0) => g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1)));
const tube = (pts, r, closed = false, seg = 40) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), closed, 'centripetal'), seg, r, 6, closed);
// a rounded rectangle, half widths a (x) and b (z), corner r, at height y
const ring = (a, b, r, y) => { const o = []; for (const [sx, sz, a0] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]]) for (let i = 0; i <= 3; i++) { const t = (a0 + i / 3) * PI / 2; o.push([sx * (a - r) + cos(t) * r, y, sz * (b - r) + sin(t) * r]); } return o; };

// origin = where the handles rest on the forearm; the body hangs below it. Long side along z (along the forearm).
export function makeBasket() {
  const H = .15, top = -.13, bot = top - H, A = .105, B = .17, a = .088, b = .145, red = [], dark = [];
  red.push(tube(ring(A, B, .035, top), .007, true, 64), tube(ring(A - .004, B - .006, .034, top - .025), .0035, true, 48), tube(ring((A + a) / 2 - .001, (B + b) / 2 - .002, .032, top - H * .55), .0035, true, 48), tube(ring(a, b, .03, bot), .006, true, 48));
  const lo = ring(a, b, .03, bot), hi = ring(A, B, .035, top);
  const along = (pts, t) => { const L = []; let s = 0; for (let i = 0; i < pts.length; i++) { const d = Math.hypot(pts[(i + 1) % pts.length][0] - pts[i][0], pts[(i + 1) % pts.length][2] - pts[i][2]); L.push(d); s += d; } let u = t * s; for (let i = 0; i < pts.length; i++) { if (u <= L[i]) { const q = pts[(i + 1) % pts.length], k = u / (L[i] || 1); return [pts[i][0] + (q[0] - pts[i][0]) * k, pts[i][1], pts[i][2] + (q[2] - pts[i][2]) * k]; } u -= L[i]; } return pts[0]; };
  for (let i = 0; i < 40; i++) red.push(tube([along(lo, i / 40), along(hi, i / 40)], .0032, false, 1));
  for (let i = -3; i <= 3; i++) red.push(at(new THREE.BoxGeometry(a * 2 - .006, .004, .014), 0, bot, i * .04));
  red.push(at(new THREE.BoxGeometry(.016, .005, b * 2), 0, bot, 0));
  // two swinging handles that meet over the arm
  for (const s of [-1, 1]) {
    dark.push(tube([[s * A, top, -.08], [s * A * .78, top + .07, -.055], [s * .018, -.006, -.03], [s * .012, 0, 0], [s * .018, -.006, .03], [s * A * .78, top + .07, .055], [s * A, top, .08]], .0065));
    dark.push(at(new THREE.CylinderGeometry(.012, .012, .075, 10), s * .013, -.001, 0, PI / 2));
    for (const z of [-.08, .08]) dark.push(at(new THREE.SphereGeometry(.011, 10, 8), s * A, top, z));
  }
  const g = new THREE.Group(), M = (list, m) => { const mesh = new THREE.Mesh(mergeGeometries(list), m); mesh.castShadow = true; g.add(mesh); };
  M(red, new THREE.MeshStandardMaterial({ color: 0xb5231c, roughness: .42, metalness: .02 }));
  M(dark, new THREE.MeshStandardMaterial({ color: 0x25272a, roughness: .5, metalness: .25 }));
  // where the goods sit: x, z, floor height; a second layer on top
  const slots = []; for (let l = 0; l < 2; l++) for (const z of [-.095, -.03, .035, .1]) slots.push([(slots.length & 1 ? .025 : -.025) * (l ? -1 : 1), bot + .006 + l * .062, z + l * .012]);
  g.userData.slots = slots; return g;
}

// a thin white carrier bag held by its two loops; origin = the grip. Goods peep out of the top.
export function makeBag() {
  const geo = new THREE.CylinderGeometry(1, 1, 1, 28, 10, true), p = geo.attributes.position, H = .27;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), v = p.getY(i) + .5, an = Math.atan2(z, x);
    const belly = 1 - .55 * v ** 3, wr = 1 + .07 * sin(an * 7 + v * 9) * sin(v * PI) + .04 * sin(an * 13 - v * 23);
    const lip = v > .99 ? .035 * Math.abs(cos(an)) - .02 : 0; // the top rises towards the two loops
    p.setXYZ(i, x * .085 * belly * wr * (v < .02 ? .8 : 1), -.36 + v * H + lip, z * .13 * belly * wr * (v < .02 ? .85 : 1));
  }
  geo.computeVertexNormals();
  const parts = [geo, at(new THREE.CircleGeometry(1, 28).rotateX(-PI / 2).scale(.068, 1, .11), 0, -.359, 0)];
  for (const s of [-1, 1]) parts.push(tube([[s * .03, -.095, -.05], [s * .015, -.04, -.03], [s * .004, 0, 0], [s * .015, -.04, .03], [s * .03, -.095, .05]], .0045, false, 16));
  const mat = new THREE.MeshStandardMaterial({ color: 0xe9ece8, roughness: .34, transparent: true, opacity: .86, side: THREE.DoubleSide, depthWrite: true });
  const g = new THREE.Group(), m = new THREE.Mesh(mergeGeometries(parts.map(x => x.index ? x.toNonIndexed() : x)), mat); m.castShadow = true; g.add(m);
  g.userData.slots = [[.0, -.345, -.05], [.0, -.345, .045], [-.02, -.26, 0], [.025, -.27, -.04], [.02, -.25, .05], [-.02, -.2, -.02], [.01, -.19, .03], [0, -.17, 0]];
  return g;
}

// the units in a carrier, merged so that the whole load is one draw call per material
export function makeLoad(parent, goods, info, room) {
  let meshes = [], last = '';
  const clear = () => { for (const m of meshes) { parent.remove(m); m.geometry.dispose(); } meshes = []; };
  return {
    set(ids) {
      const key = ids.join(); if (key === last) return; last = key; clear(); const by = new Map(), slots = parent.userData.slots;
      ids.slice(0, slots.length).forEach((id, i) => {
        const it = info(id), src = goods.geometry(id); if (!it || !src) return; const g = src.clone();
        const tall = it.h > room, k = min(1, .22 / max(it.w, it.h, it.d));
        g.translate(0, -it.h / 2, 0); if (tall) g.rotateX(PI / 2); g.scale(k, k, k);
        const [x, y, z] = slots[i], rx = max(0, .085 - it.w * k / 2), rz = max(0, .135 - (tall ? it.h : it.d) * k / 2);
        g.rotateY(((i * 37) % 7 - 3) * .05); g.translate(max(-rx, min(rx, x)), y + (tall ? it.d : it.h) * k / 2, max(-rz, min(rz, z)));
        const mat = src.userData.material || goods.material; if (!by.has(mat)) by.set(mat, []); by.get(mat).push(g);
      });
      for (const [mat, list] of by) {
        const flat = list.some(g => !g.index) ? list.map(g => g.index ? g.toNonIndexed() : g) : list, one = mergeGeometries(flat);
        for (const g of one ? [one] : flat) { const m = new THREE.Mesh(g, mat); parent.add(m); meshes.push(m); }
      }
    },
    clear() { clear(); last = ''; }
  };
}
