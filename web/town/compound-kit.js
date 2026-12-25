// Small shared pieces of the compound mod: a vertex-coloured geometry bag, and solid boxes that can move.
import * as THREE from 'three';
import { mergeGeometries } from '/node_modules/three/examples/jsm/utils/BufferGeometryUtils.js';
import { KERB } from './plan.js';
export const Y = KERB, E = { x: 245, z: -98, rx: 44, rz: 33 };   // the ring drive (newcairo-compound.js)
export const ringAt = (a, off = 0) => [E.x + Math.cos(a) * (E.rx + off), E.z + Math.sin(a) * (E.rz + off)];
export const lagoon = (x, z, grow = 4) => { const dx = x - 232, dz = z + 98, a = Math.atan2(dz, dx), k = 1 + .17 * Math.sin(3 * a + 1.2) + .09 * Math.sin(2 * a); return (dx / (15 * k + grow)) ** 2 + (dz / (10 * k + grow)) ** 2 < 1; };

export function bag() {
  const list = [], c = new THREE.Color();
  const add = (g, color, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0) => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); c.set(color); const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    if (rx) g.rotateX(rx); if (rz) g.rotateZ(rz); if (ry) g.rotateY(ry); g.translate(x, y, z); list.push(g); return g; };
  return { add,
    box: (w, h, d, color, x, y, z, ry, rx, rz) => add(new THREE.BoxGeometry(w, h, d), color, x, y, z, ry, rx, rz),
    cyl: (r0, r1, h, color, x, y, z, ry, rx, rz, seg = 10) => add(new THREE.CylinderGeometry(r0, r1, h, seg), color, x, y, z, ry, rx, rz),
    ball: (r, color, x, y, z, sx = 1, sy = 1, sz = 1) => add(new THREE.SphereGeometry(r, 12, 9).scale(sx, sy, sz), color, x, y, z),
    tube: (pts, r, color, seg = 24) => add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), seg, r, 6), color),
    torus: (R, r, color, x, y, z, ry, rx) => add(new THREE.TorusGeometry(R, r, 6, 18), color, x, y, z, ry, rx),
    mesh(mat, name, cast = true) { if (!list.length) return null; const m = new THREE.Mesh(mergeGeometries(list), mat); m.name = name; m.castShadow = cast; m.receiveShadow = true; list.length = 0; return m; },
  };
}
export const stdMat = (rough = .6, metal = .05) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough, metalness: metal });

// solid boxes of our own, some of which move: { x, z, yaw, hx, hz, y0, y1, on }
export function solids(city) {
  const list = [], solve = city.solve;
  const push = (o, r, y0, y1) => { for (let i = 0; i < list.length; i++) { const b = list[i]; if (!b.on || b.y1 < y0 + .42 || b.y0 > y1) continue; const dx = o.x - b.x, dz = o.z - b.z; if (dx * dx + dz * dz > (b.hx + b.hz + r + 1) ** 2) continue;
      const s = Math.sin(b.yaw), c = Math.cos(b.yaw), u = dx * c - dz * s, v = dx * s + dz * c, pu = b.hx + r - Math.abs(u), pv = b.hz + r - Math.abs(v); if (pu <= 0 || pv <= 0) continue;
      if (pu < pv) { const k = u < 0 ? -pu : pu; o.x += k * c; o.z -= k * s; } else { const k = v < 0 ? -pv : pv; o.x += k * s; o.z += k * c; } o.pushed = true; } return o; };
  city.solve = (x, z, r, y0, y1) => push(solve.call(city, x, z, r, y0, y1), r, y0, y1);
  return { list, add: (x, z, hx, hz, y0, y1, yaw = 0) => { const b = { x, z, hx, hz, y0, y1, yaw, on: true }; list.push(b); return b; },
    hit: (x, z, r) => { const o = push({ x, z }, r, Y, Y + 1.7); return Math.abs(o.x - x) + Math.abs(o.z - z) > .02; },
    still: (x, z, r) => { const o = solve.call(city, x, z, r, Y, Y + 1.7), d = Math.abs(o.x - x) + Math.abs(o.z - z); return d > .02; } };
}
