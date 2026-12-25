// Inside the bore: tiled lower walls, concrete vault with ribs, two rows of lamps, jet fans, cable trays, phone cabinets, exit signs, drains.
import * as THREE from 'three';
import { HILL, KERB } from './plan.js';
import { Geo, C, UV, lcg } from './tunnel-mat.js';
import { archY } from './tunnel-portal.js';

const B = HILL.bore, BZ = B.z, HW = B.half, X0 = HILL.x0, X1 = HILL.x1, RISE = B.crown - B.wall;
export const CUTS = [X0, X0 + 38, X1 - 38, X1];

// merge a loaded model into a Geo: place(vec3) moves a point, turn(vec3) a normal
function addModel(g, model, place, turn) {
  const v = new THREE.Vector3(), n = new THREE.Vector3();
  for (const { geo, color } of model) { const p = geo.attributes.position, nn = geo.attributes.normal, idx = geo.index, count = idx ? idx.count : p.count;
    for (let i = 0; i < count; i++) { const j = idx ? idx.getX(i) : i; place(v.fromBufferAttribute(p, j)); turn(n.fromBufferAttribute(nn, j)); g.vert(v.x, v.y, v.z, n.x, n.y, n.z, color[0] * 255, color[1] * 255, color[2] * 255, 0, 0, 2); } }
}

export function boreChunk(c, far, models) {
  const g = new Geo(), colliders = [], a = CUTS[c], b = CUTS[c + 1], r = lcg(300 + c);
  const conc = C(0x8a8378), pale = C(0xd9d2bd), dark = C(0x1c1b19), steel = C(0x77786f), green = C(0x1f6b4a);
  const step = far ? 16 : 4, xs = [a]; for (let x = X0 + Math.floor((a - X0) / step + 1) * step; x < b - .01; x += step) xs.push(x); xs.push(b);
  const NV = far ? 10 : 24, vp = (i, x, pull = 0) => { const t = i / NV * Math.PI; return [x, B.wall + (RISE - pull) * Math.sin(t), BZ - (HW - pull) * Math.cos(t)]; };
  const solid = (x0, x1, y0, y1, z0, z1) => colliders.push({ x0, x1, y0, y1, z0, z1 });
  for (let i = 0; i < xs.length - 1; i++) { const p = xs[i], q = xs[i + 1];
    for (let j = 0; j < NV; j++) { const A = vp(j, p), M = vp(j + .5, p); g.quad(A, vp(j, q), vp(j + 1, q), vp(j + 1, p), conc, [0, B.wall - M[1], BZ - M[2]], null, 0); }
    for (const s of [-1, 1]) { const z = BZ + s * HW, zp = BZ + s * (HW - .07), h = [0, 0, -s];
      g.quad([p, 0, z], [q, 0, z], [q, B.wall, z], [p, B.wall, z], conc, h);
      const uv = [[p - X0, .15], [q - X0, .15], [q - X0, 2.85], [p - X0, 2.85]];
      g.quad([p, KERB, zp], [q, KERB, zp], [q, 2.85, zp], [p, 2.85, zp], pale, h, uv, 1);
      g.quad([p, 2.85, zp], [q, 2.85, zp], [q, 2.85, z], [p, 2.85, z], steel, [0, 1, 0], null, 2);
      const zs = BZ + s * (HW - .075); g.quad([p, 2.55, zs], [q, 2.55, zs], [q, 2.72, zs], [p, 2.72, zs], green, h, null, 2);
      if (!far) { // slot drain at the foot of the wall, kerbside channel
        g.quad([p, KERB + .004, BZ + s * 6.62], [q, KERB + .004, BZ + s * 6.62], [q, KERB + .004, BZ + s * 6.93], [p, KERB + .004, BZ + s * 6.93], C(0x3a352d), [0, 1, 0], null, 0);
      } } }
  // the lamps: the same pattern the shader lights with
  for (let cell = 0; X0 + cell * 3.2 + 1.6 < X1; cell++) { const x = X0 + cell * 3.2 + 1.6; if (x < a || x >= b) continue;
    for (let i = 0; i < 2; i++) { const s = i ? 1 : -1, z = BZ + s * 4.6, white = (cell + i) % 5 === 2, dead = (cell + i * 3) % 17 === 5, lc = white ? C(0xfff4e2) : C(0xffca7a);
      const tone = dead ? .03 : 1, L = [lc[0] * tone, lc[1] * tone, lc[2] * tone];
      g.box(x - .84, x + .84, 5.77, 5.9, z - .19, z + .19, steel, 2, far ? 'Y' : '');
      g.box(x - .77, x + .77, 5.72, 5.77, z - .13, z + .13, L, 3, 'Y');
      if (!far) for (const e of [-.6, .6]) g.box(x + e - .02, x + e + .02, 5.9, archY(4.6) + .06, z - .02, z + .02, dark, 2);
    } }
  if (!far) {
    // arch ribs at the ring joints
    for (let x = X0 + 8; x < X1 - 2; x += 8) { if (x < a || x >= b) continue; for (let j = 0; j < NV; j++) { const M = vp(j + .5, 0), h = [0, B.wall - M[1], BZ - M[2]], c2 = C(0x6f695f);
      g.quad(vp(j, x - .18, .09), vp(j, x + .18, .09), vp(j + 1, x + .18, .09), vp(j + 1, x - .18, .09), c2, h, null, 0);
      for (const e of [-.18, .18]) g.quad(vp(j, x + e), vp(j, x + e, .09), vp(j + 1, x + e, .09), vp(j + 1, x + e), c2, [Math.sign(e), 0, 0], null, 0); } }
    for (const s of [-1, 1]) {
      const zw = BZ + s * HW, Z = (u, v) => [Math.min(zw - s * u, zw - s * v), Math.max(zw - s * u, zw - s * v)];
      // cable tray with its cables on brackets
      const t = Z(.02, .34); g.box(a, b, 3.55, 3.58, t[0], t[1], steel, 2, 'xX'); const lip = Z(.32, .35); g.box(a, b, 3.55, 3.66, lip[0], lip[1], steel, 2, 'xXy');
      for (const [u, col, th] of [[.07, 0x14140f, .07], [.17, 0x2a1b12, .06], [.26, 0x151a20, .05]]) { const q = Z(u, u + th); g.box(a, b, 3.58, 3.58 + th, q[0], q[1], C(col), 2, 'xXy'); }
      for (let x = a + 1; x < b; x += 2.4) { const q = Z(0, .36); g.box(x - .025, x + .025, 3.49, 3.55, q[0], q[1], dark, 2); const q2 = Z(0, .04); g.box(x - .025, x + .025, 3.2, 3.55, q2[0], q2[1], dark, 2); }
      const pipe = Z(.02, .1); g.box(a, b, 3.05, 3.13, pipe[0], pipe[1], C(0x8c2a1e), 2, 'xX'); // fire main
      // conduit along the vault beside the lamps
      g.box(a, b, archY(4.95) - .07, archY(4.95) - .01, BZ + s * 4.95 - .03, BZ + s * 4.95 + .03, dark, 2, 'xX');
      // gully grates at the kerb
      for (let x = a + 3; x < b - 1; x += 6) { const zg = BZ + s * 4.24, y = KERB + .006; g.quad([x - .32, y, zg - .16], [x + .32, y, zg - .16], [x + .32, y, zg + .16], [x - .32, y, zg + .16], dark, [0, 1, 0], null, 6); for (let k = 0; k < 5; k++) g.box(x - .27 + k * .125, x - .23 + k * .125, y, y + .006, zg - .14, zg + .14, C(0x55544c), 2, 'y'); }
    }
    // wall signs and cabinets
    const panel = (s, x, y, w, h, name, k, tone, out = .09) => { const [u0, v0, u1, v1] = UV[name], z = BZ + s * (HW - out), p = x + s * w / 2, q = x - s * w / 2; // reads left to right from the road
      g.quad([p, y - h / 2, z], [q, y - h / 2, z], [q, y + h / 2, z], [p, y + h / 2, z], [tone, tone, tone], [0, 0, -s], [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], k);
      g.box(x - w / 2 - .03, x + w / 2 + .03, y - h / 2 - .03, y + h / 2 + .03, Math.min(z + s * .008, BZ + s * HW), Math.max(z + s * .008, BZ + s * HW), dark, 2); };
    for (let n = 0; n < 7; n++) for (const s of [-1, 1]) { const x = X0 + 9 + n * 16 + (s > 0 ? 7 : 0); if (x >= a && x < b && x < X1 - 3) panel(s, x, 2.2, .92, .38, 'exit', 5, .55); }
    for (let n = 0; n < 4; n++) { const s = n % 2 ? 1 : -1, x = X0 + 17 + n * 26; if (x < a || x >= b) continue;
      addModel(g, models.sos, v => { v.set(x + v.x * s, v.y + KERB, BZ + s * (HW - .06) + v.z * s); return v; }, m => m.set(m.x * s, m.y, m.z * s));
      panel(s, x, 2.52, .9, .3, 'sos', 5, .5); solid(x - .5, x + .5, KERB, 2.3, Math.min(BZ + s * HW, BZ + s * (HW - .45)), Math.max(BZ + s * HW, BZ + s * (HW - .45))); }
    for (let n = 0; n < 3; n++) { const s = n % 2 ? -1 : 1, x = X0 + 30 + n * 31; if (x < a || x >= b) continue; const z = [BZ + s * (HW - .3), BZ + s * HW].sort((p, q) => p - q);
      g.box(x - .35, x + .35, .5, 1.35, z[0], z[1], C(0x9c1d14), 2); panel(s, x, 1.62, .7, .34, 'fire', 4, 1); solid(x - .35, x + .35, .5, 1.35, z[0], z[1]); }
    // escape door half way
    for (const s of [-1, 1]) { const x = X0 + 56 + s * 3; if (x < a || x >= b) continue; const q = (u, v) => [BZ + s * (HW - u), BZ + s * (HW - v)].sort((m, n) => m - n);
      let z = q(.12, 0); g.box(x - .8, x - .65, KERB, 2.5, z[0], z[1], C(0xc9a62c), 2); g.box(x + .65, x + .8, KERB, 2.5, z[0], z[1], C(0xc9a62c), 2); g.box(x - .8, x + .8, 2.35, 2.5, z[0], z[1], C(0xc9a62c), 2);
      z = q(.09, 0); g.box(x - .65, x + .65, KERB, 2.35, z[0], z[1], C(0x4b5a54), 2); z = q(.12, .09); g.box(x - .5, x + .3, 1.15, 1.2, z[0], z[1], steel, 2); }
    // jet fans, in pairs under the crown
    for (const x of [X0 + 27, X0 + 57, X0 + 87]) { if (x < a || x >= b) continue; for (const s of [-1, 1]) addModel(g, models.jetfan, v => { v.set(x + v.x, 5.62 + v.y, BZ + s * 1.75 + v.z); return v; }, m => m); }
  }
  return { geo: g.build(), colliders, tris: g.tris };
}

// the vault overhead: stepped boxes across the arch, the whole length
export function vaultBoxes() {
  const out = [];
  for (const [z0, z1, y0] of [[-3, 3, 6.45], [3, 4.4, 6.0], [-4.4, -3, 6.0], [4.4, 5.6, 5.65], [-5.6, -4.4, 5.65], [5.6, 6.5, 5.1], [-6.5, -5.6, 5.1], [6.5, 7, 4.45], [-7, -6.5, 4.45]]) out.push({ x0: X0, x1: X1, y0, y1: B.crown, z0: BZ + z0, z1: BZ + z1 });
  return out;
}
