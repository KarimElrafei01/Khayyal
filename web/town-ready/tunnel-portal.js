// The two portals: a dressed-stone arch in a concrete face, stone piers, cornice and parapet with the name, wing walls, signs and signals.
import { HILL } from './plan.js';
import { Geo, C, UV, lcg } from './tunnel-mat.js';

const B = HILL.bore, BZ = B.z, HW = B.half, RISE = B.crown - B.wall, DEPTH = 1.45;
export const archY = dz => Math.abs(dz) >= HW ? B.wall : B.wall + RISE * Math.sqrt(1 - (dz / HW) ** 2);
const CONC = 0xaa9a7e, STONE = [0xc3ab82, 0xb59a70, 0xcdb890], ROSE = 0xa9785c, DARK = 0x2b2c2a, STEEL = 0x6d6f6a;

export function makePortal(end) { // end: -1 west, +1 east
  const g = new Geo(), colliders = [], r = lcg(end < 0 ? 71 : 72), o = end, fx = end < 0 ? HILL.x0 : HILL.x1;
  const X = d => fx + o * d; // d metres out from the face (negative: into the hill)
  const box = (d0, d1, y0, y1, dz0, dz1, col, k = 0, skip) => g.box(Math.min(X(d0), X(d1)), Math.max(X(d0), X(d1)), y0, y1, BZ + dz0, BZ + dz1, C(col), k, skip);
  const solid = (d0, d1, y0, y1, dz0, dz1) => colliders.push({ x0: Math.min(X(d0), X(d1)), x1: Math.max(X(d0), X(d1)), y0, y1, z0: BZ + dz0, z1: BZ + dz1 });
  const stone = (d, y0, y1, dz0, dz1, depth, col, k = 0) => g.stone(X(d), o, y0, y1, BZ + dz0, BZ + dz1, depth, C(col, .9 + r() * .2), k);
  // a sign: quad facing out, centre (d, y, dz), size w x h, atlas region
  const sign = (name, d, y, dz, w, h, k = 0, tone = 1) => { const [u0, v0, u1, v1] = UV[name], x = X(d), a = BZ + dz - o * w / 2, b = BZ + dz + o * w / 2; // text reads left to right seen from outside
    g.quad([x, y - h / 2, b], [x, y - h / 2, a], [x, y + h / 2, a], [x, y + h / 2, b], [tone, tone, tone], [o, 0, 0], end < 0 ? [[u0, v0], [u1, v0], [u1, v1], [u0, v1]] : [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], k); };
  const disc = (name, d, y, dz, R, tone = 1, k = 0) => { const [u0, v0, u1, v1] = UV[name], cu = (u0 + u1) / 2, cv = (v0 + v1) / 2, x = X(d), side = -o;
    for (let i = 0; i < 20; i++) { const a = i / 20 * 6.2832, b = (i + 1) / 20 * 6.2832, p = t => [x, y + Math.sin(t) * R, BZ + dz + side * Math.cos(t) * R], uv = t => [cu + Math.cos(t) * (u1 - u0) / 2, cv + Math.sin(t) * (v1 - v0) / 2];
      g.tri([x, y, BZ + dz], p(a), p(b), [tone, tone, tone], [o, 0, 0], [[cu, cv], uv(a), uv(b)], k); } };

  // ---------- concrete face round the arch, with form-panel joints as separate tiles
  const top = 9.55, cols = [];
  for (let z = -11; z < -HW - .01; z += 1) cols.push(z); for (let i = 0; i <= 28; i++) cols.push(-HW * Math.cos(i / 28 * Math.PI)); for (let z = HW + 1; z <= 11.01; z += 1) cols.push(z);
  for (let i = 0; i < cols.length - 1; i++) { const a = cols[i], b = cols[i + 1], in_ = Math.abs((a + b) / 2) < HW, ya = in_ ? archY(a) : 0, yb = in_ ? archY(b) : 0;
    g.quad([fx, ya, BZ + a], [fx, yb, BZ + b], [fx, top, BZ + b], [fx, top, BZ + a], C(CONC), [o, 0, 0]); }
  for (const z of [-11, 11]) g.quad([fx, 0, BZ + z], [X(-DEPTH), 0, BZ + z], [X(-DEPTH), 11.3, BZ + z], [fx, 11.3, BZ + z], C(CONC, .9), [0, 0, Math.sign(z)]);
  box(-DEPTH, 0, 9.55, 11.3, -11, 11, CONC, 0, 'zZy');
  solid(-DEPTH, 0, 0, 11.3, -11, -HW); solid(-DEPTH, 0, 0, 11.3, HW, 11);
  for (let z = -HW; z < HW - .01; z += 1) solid(-DEPTH, 0, Math.min(archY(z), archY(z + 1)), 11.3, z, z + 1);

  // ---------- arch ring: voussoirs and jambs of dressed stone, alternating tones
  const N = 23, RING = 1.0;
  for (let i = 0; i < N; i++) {
    const g0 = .004, a = i / N * Math.PI + g0, b = (i + 1) / N * Math.PI - g0, key = i === (N - 1) / 2, depth = key ? .55 : .34, ext = key ? .28 : 0;
    const col = C(key ? ROSE : i % 2 ? STONE[0] : ROSE, .92 + r() * .16), in_ = t => [BZ - HW * Math.cos(t), B.wall + RISE * Math.sin(t)], out = t => [BZ - (HW + RING) * Math.cos(t), B.wall + (RISE + RING + ext) * Math.sin(t)];
    const P = [in_(a), in_(b), out(b), out(a)], cz = (P[0][0] + P[2][0]) / 2, cy = (P[0][1] + P[2][1]) / 2;
    const F = P.map(([z, y]) => [X(depth), y + (cy - y) * .035, z + (cz - z) * .035]), M = P.map(([z, y]) => [X(depth - .06), y, z]), W = P.map(([z, y]) => [fx, y, z]);
    g.quad(F[0], F[1], F[2], F[3], col, [o, 0, 0]);
    for (let q = 0; q < 4; q++) { const s = (q + 1) % 4, mz = (P[q][0] + P[s][0]) / 2 - cz, my = (P[q][1] + P[s][1]) / 2 - cy; g.quad(M[q], M[s], F[s], F[q], col, [o, my, mz]); g.quad(W[q], W[s], M[s], M[q], col, [0, my, mz]); }
  }
  for (const s of [-1, 1]) {
    for (let y = 0; y < B.wall - .01; y += .7) { const h = Math.min(.7, B.wall - y); stone(0, y + .012, y + h - .012, s < 0 ? -HW - RING : HW, s < 0 ? -HW : HW + RING, .34, Math.round(y / .7) % 2 ? STONE[0] : ROSE); }
    // hazard stripes on the jambs
    sign('hazard', .36, 1.55, s * (HW + .34), .6, 2.7);
    solid(0, .36, 0, B.wall, s < 0 ? -HW - RING : HW, s < 0 ? -HW : HW + RING);
    // pier: ashlar courses, plinth and cap
    const p0 = s < 0 ? -11.25 : 8.45, p1 = p0 + 2.8;
    box(0, .5, 0, 11.6, p0 + .08, p1 - .08, 0x6b6355);
    for (let q = 0, y = .85; y < 11.55; q++, y += .62) { const cut = q % 2 ? [p0, p0 + 1.05, p1] : [p0, p0 + 1.75, p1]; for (let k = 0; k < 2; k++) stone(.5, y + .014, Math.min(11.6, y + .62) - .014, cut[k] + .012, cut[k + 1] - .012, .14, STONE[(q + k * 2 + (r() * 2 | 0)) % 3]);
      for (const [z, zs] of [[p0, -1], [p1, 1]]) box(0, .63, y + .014, Math.min(11.6, y + .62) - .014, z - (zs < 0 ? .03 : .05), z + (zs < 0 ? .05 : .03), STONE[q % 3], 0); }
    box(0, .82, 0, .85, p0 - .14, p1 + .14, 0x8d8069);
    box(-.4, .86, 11.6, 11.86, p0 - .2, p1 + .2, STONE[2]); box(-.2, .72, 11.86, 12.05, p0 - .05, p1 + .05, STONE[0]);
    solid(0, .7, 0, 11.6, p0, p1); solid(-.4, .86, 11.6, 11.86, p0 - .2, p1 + .2);
    // amber beacon on the cap, wall lamp, signal head
    box(.2, .44, 12.05, 12.11, (p0 + p1) / 2 - .14, (p0 + p1) / 2 + .14, DARK, 0); box(.22, .42, 12.11, 12.3, (p0 + p1) / 2 - .1, (p0 + p1) / 2 + .1, 0xff9a14, 3);
    const inner = s < 0 ? p1 - .55 : p0 + .55, outer = s < 0 ? p0 + .9 : p1 - .9;
    box(.64, 1.0, 6.9, 7.0, inner - .22, inner + .22, DARK); box(.7, .96, 6.66, 6.9, inner - .15, inner + .15, 0xffd08a, 2);
    box(.64, .9, 3.0, 4.05, inner - .19, inner + .19, DARK); for (let k = 0; k < 3; k++) { const on = k === 2; box(.9, .93, 3.77 - k * .32, 3.97 - k * .32, inner - .1, inner + .1, [0x3a0f0c, 0x3a2a08, 0x35e08a][k], on ? 2 : 0); box(.9, 1.08, 3.99 - k * .32, 4.03 - k * .32, inner - .13, inner + .13, DARK); }
    if ((s > 0) === (o < 0)) { disc('speed', .66, 3.35, outer, .55); sign('lights', .66, 2.35, outer, 1.85, .4); }
    else { sign('plaque', .66, 3.4, outer, 1.8, .42); sign('lights', .66, 2.8, outer, 1.8, .4); }
    // the face between arch and pier gets a conduit and junction box
    box(.02, .09, 0, 8.9, s * 8.22 - .03, s * 8.22 + .03, STEEL, 0); box(.0, .2, 2.1, 2.6, s * 8.22 - .18, s * 8.22 + .18, STEEL, 0);
    // wing wall running out beside the road, stepping down
    const w0 = s < 0 ? -7.95 : 7.2, w1 = w0 + .75, L = 6.2, hAt = d => 7.6 - (7.6 - 1.5) * Math.max(0, d - .34) / (L - .34);
    { const d0 = .34, q = (d, y, z) => [X(d), y, BZ + z], h1 = hAt(L), H = hAt(d0), body = C(0x8a7d68), cope = C(STONE[2]);
      for (const [z, n] of [[w0, -1], [w1, 1]]) g.quad(q(d0, 0, z), q(L, 0, z), q(L, h1, z), q(d0, H, z), body, [0, 0, n]);
      g.quad(q(d0, H, w0 - .08), q(d0, H, w1 + .08), q(L, h1, w1 + .08), q(L, h1, w0 - .08), cope, [o, 1, 0]); // sloping coping and its drip edges
      for (const [z, n] of [[w0 - .08, -1], [w1 + .08, 1]]) g.quad(q(d0, H, z), q(L, h1, z), q(L, h1 + .17, z), q(d0, H + .17, z), cope, [0, 0, n]);
      g.quad(q(d0, H + .17, w0 - .08), q(d0, H + .17, w1 + .08), q(L, h1 + .17, w1 + .08), q(L, h1 + .17, w0 - .08), cope, [o, 1, 0]);
      // coursed stone on both faces, cut off by the slope
      for (const [z, n] of [[w0, -1], [w1, 1]]) for (let y = 0, k = 0; y < H - .1; y += .5, k++) for (let d = d0 - (k % 2) * .45; d < L; d += .9) { const a = Math.max(d0, d) + .012, b = Math.min(L, d + .9) - .012; if (b - a < .1) continue; const col = C(STONE[(k + (r() * 3 | 0)) % 3], .9 + r() * .2), zz = z + n * (.012 + r() * .02), ya = Math.min(y + .5, hAt(a)) - .012, yb = Math.min(y + .5, hAt(b)) - .012; if (Math.max(ya, yb) < y + .02) continue;
        g.quad(q(a, y + .012, zz), q(b, y + .012, zz), q(b, Math.max(y + .012, yb), zz), q(a, Math.max(y + .012, ya), zz), col, [0, 0, n]); }
      for (let d = d0; d < L - .01; d += .73) { const d1 = Math.min(L, d + .73); solid(d, d1, 0, hAt((d + d1) / 2) + .17, w0, w1); } }
    box(L, L + .45, 0, 1.75, w0 - .08, w1 + .08, 0x8d8069); sign('hazard', L + .46, .9, (w0 + w1) / 2, .7, 1.5); solid(L, L + .45, 0, 1.75, w0, w1);
  }
  // ---------- cornice on corbels, parapet with the name
  box(0, .24, 9.2, 9.55, -8.4, 8.4, STONE[1]);
  for (let z = -8.1; z <= 8.15; z += .6) box(.24, .5, 9.24, 9.52, z - .14, z + .14, STONE[0]);
  for (let z = -8.4; z < 8.39; z += 1.4) box(0, .66, 9.55, 9.85, z + .006, z + 1.394, STONE[(r() * 3) | 0]);
  for (let z = -8.4; z < 8.39; z += 2.1) box(-.5, .4, 11.3, 11.58, z + .008, z + 2.092, STONE[(r() * 3) | 0]);
  solid(0, .66, 9.2, 9.85, -8.4, 8.4); solid(-.5, .4, 11.3, 11.58, -8.4, 8.4);
  box(0, .14, 9.96, 11.24, -3.85, 3.85, DARK); sign('name', .15, 10.6, 0, 7.4, 1.15);
  // height limit over the keystone
  box(.5, .57, 7.82, 9.08, -.63, .63, DARK); disc('height', .59, 8.45, 0, .6);
  // lane signals under the arch: green over the lane going in, red cross over the other
  for (const dz of [-2, 2]) { box(.1, .42, 5.45, 6.05, dz - .34, dz + .34, DARK); box(.2, .3, 6.05, archY(dz) + .1, dz - .03, dz + .03, STEEL);
    sign((dz > 0) === (end < 0) ? 'arrow' : 'cross', .43, 5.75, dz, .48, .48, 2, .8); }
  return { geo: g.build(), colliders, tris: g.tris };
}
