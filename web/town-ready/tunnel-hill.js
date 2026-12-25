// The Mokattam hill: one closed skin of weathered limestone. A closed loop of columns runs round the footprint; up every column go the rows of
// fourteen uneven beds, then the rim rolls over into the plateau. Hard beds stick out over soft ones, buttresses, gullies and cracks break up the
// plan, and scree fans lie against the foot. The collision boxes are read back off the drawn triangles.
import * as THREE from 'three';
import { HILL } from './plan.js';
import { Geo, C, lcg, noise, clamp, smooth } from './tunnel-mat.js';

const { x0, x1, z0, z1 } = HILL, BZ = HILL.bore.z;
const CORE = { x0: x0 + 30, x1: x1 - 30, z0: z0 + 30, z1: z1 - 30 };
// nominal tops of the beds (no two alike) and which of them are hard
const BED = [0, 2.6, 3.5, 6.6, 8.1, 9.0, 12.3, 13.3, 16.5, 18.1, 19.1, 22.6, 23.9, 25.2, 26.6];
const NB = BED.length - 1, HARD = [0, 1, 0, 1, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1];
const FRAC = [0, .07, .3, .68, .93];
const LIP = [.35, -.7, -.95, -.8, -.3], SOFT = [.1, .5, .85, .55, .2];
const BENCH = [[3, 1.9], [6, 1.4], [8, 2.4], [11, 2.2]];
const TINT = [0xcdc0a2, 0xc5b697, 0xd8ceb4, 0xbdac8c, 0xd1c5a8, 0xc9bb9c, 0xdcd2b9, 0xc0b092, 0xd4c9ac, 0xc7b99a, 0xd9cfb6, 0xc2b294, 0xd0c4a6, 0xddd4bd];
const PAL = TINT.map(h => { const c = C(h, .78); return [c[0] * 1.04, c[1], c[2] * .9]; });
// sides in the order the loop runs, seen from above; n = which way is into the hill
const SIDES = [
  { id: 'S', a: x0, b: x1, at: t => [t, z0], core: f => [CORE.x0 + f * (CORE.x1 - CORE.x0), CORE.z0], n: [0, 1], gully: [[229, 5, 3.2], [276, 3.5, 2.2], [203, 2.5, 1.5]] },
  { id: 'E', a: z0, b: z1, at: t => [x1, t], core: f => [CORE.x1, CORE.z0 + f * (CORE.z1 - CORE.z0)], n: [-1, 0], gully: [[6, 4.5, 3], [91, 4, 2.8], [-18, 3, 1.8]] },
  { id: 'N', a: x0, b: x1, back: true, at: t => [t, z1], core: f => [CORE.x0 + f * (CORE.x1 - CORE.x0), CORE.z1], n: [0, -1], gully: [[211, 4.5, 3], [262, 6, 2.6], [238, 2.5, 1.6]] },
  { id: 'W', a: z0, b: z1, back: true, at: t => [x0, t], core: f => [CORE.x0, CORE.z0 + f * (CORE.z1 - CORE.z0)], n: [1, 0], gully: [[-14, 4, 2.6], [99, 4.5, 3.2], [70, 2.5, 1.5]] }];

export function topAt(x, z) { // height of the plateau
  const dIn = Math.min(x - CORE.x0, CORE.x1 - x, z - CORE.z0, CORE.z1 - z);
  return 27.6 + smooth(0, 13, dIn) * 1.8 + (noise(x * .11, 5, z * .11) - .5) * 1.4 * smooth(0, 4, dIn);
}

// ---------- the loop of columns
function columns() {
  const r = lcg(77), cols = [];
  SIDES.forEach((s, k) => {
    const len = s.b - s.a, n = Math.round(len / .82), portal = k === 1 || k === 3, ts = [];
    for (let j = 0; j < n; j++) { const t = s.a + len * (j + (j ? (r() - .5) * .45 : 0)) / n; if (!portal || Math.abs(Math.abs(t - BZ) - 9) > .4) ts.push({ t }); }
    // beside the bore mouth: a doubled column, so that the skin stops in a clean edge behind the portal
    if (portal) { ts.push({ t: BZ - 9 }, { t: BZ - 9, cut: true, late: 1 }, { t: BZ + 9, cut: true }, { t: BZ + 9, late: 1 }); ts.sort((a, b) => a.t - b.t || (a.late || 0) - (b.late || 0)); for (const c of ts) if (Math.abs(c.t - BZ) < 8.99) c.cut = true; }
    if (s.back) { ts.reverse(); if (ts[ts.length - 1].t <= s.a + .01) ts.pop(); ts.unshift({ t: s.b }); }
    for (const c of ts) {
      const [bx, bz] = s.at(c.t), [cx, cz] = s.core((c.t - s.a) / len), L = Math.hypot(cx - bx, cz - bz), dx = (cx - bx) / L, dz = (cz - bz) / L;
      cols.push({ ...c, k, s, bx, bz, cx, cz, dx, dz, dp: Math.max(.45, dx * s.n[0] + dz * s.n[1]), keep: c.cut !== undefined || portal && Math.abs(Math.abs(c.t - BZ) - 9) < .01 });
    }
  });
  cols.forEach((c, j) => { if (j % 4 === 0) c.keep = true; shape(c); });
  return cols;
}
// everything about one column that does not change with height
function shape(c) {
  const { bx, bz, s, t } = c, portal = c.k === 1 || c.k === 3, b = c.b = [0];
  c.pw = portal ? smooth(16.5, 12.8, Math.abs(t - BZ)) : 0;
  for (let i = 1; i <= NB; i++) {
    const w = (noise(bx * .045, i * 5.1, bz * .045) - .5) * 2.6 + (noise(bx * .17, i * 2.3, bz * .17) - .5) * .9;
    b.push(Math.max(b[i - 1] + .3, BED[i] + w * (BED[i] <= 12.5 ? 1 - c.pw : 1)));
  }
  c.amp = Array.from({ length: NB }, (_, i) => .3 + 1.05 * smooth(.3, .68, noise(bx * .085, i * 7.7, bz * .085)));
  c.bench = BENCH.map(([, d], q) => d * 1.5 * smooth(.3, .66, noise(bx * .042, q * 3.7 + 20, bz * .042)));
  c.big = (noise(bx * .048, 1.3, bz * .048) - .5) * 11;
  c.corner = Math.pow(clamp(1 - Math.min(t - s.a, s.b - t) / 22, 0, 1), 2);
  c.gw = 0; c.gully = s.gully.map(([g, w, deep]) => { c.gw = Math.max(c.gw, Math.exp(-(((t - g) / (w * 1.3)) ** 2))); return [t - g, w, deep, g]; });
  c.ht = (1.7 + 4.6 * Math.pow(noise(bx * .07, 2, bz * .07), 2) + 6.5 * c.gw * (.5 + noise(bx * .03, 8, bz * .03))) * (portal ? 1 - smooth(15.5, 11.5, Math.abs(t - BZ)) : 1);
  c.t0 = .3 + noise(bx * .21, 5, bz * .21) * .9;
}
let crackNow = 0;
// how far the rock stands back from the footprint: column c, bed i, fraction f up the bed, at height y
function cliff(c, i, f, row, y) {
  const { bx, bz } = c, h = y / 27;
  let v = 1.9 + 6.2 * Math.pow(Math.max(0, h), 1.35) + c.big + (noise(bx * .125, y * .07 + 3, bz * .125) - .5) * 4.6 + c.corner * (3 + 6 * h);
  for (let q = 0; q < BENCH.length; q++) if (i > BENCH[q][0] || (i === BENCH[q][0] && f > 0)) v += c.bench[q];
  for (const [d0, w, deep] of c.gully) { if (Math.abs(d0) > w * 5) continue; const d = d0 + (noise(y * .13, w * 3, c.k * 9) - .5) * 5; v += deep * (.55 + 1.1 * h) * Math.exp(-Math.pow(Math.abs(d) / (w * (.55 + .75 * h)), 1.3)); }
  const th = c.b[i + 1] - c.b[i]; v += (HARD[i] ? LIP : SOFT)[row] * c.amp[i] * Math.min(1, .35 + th / 2.6);
  v += (noise(bx * .26, i * 3 + f * 2.7, bz * .26) - .5) * .75;
  const n = noise(bx * .4 + y * .045, Math.floor((i + 1) / 3) * 13.1 + y * .03, bz * .4);
  crackNow = (1 - smooth(0, .1, Math.abs(n - .5))) * smooth(.3, .62, noise(bx * .07, i * 1.7, bz * .07));
  v += crackNow * 1.7;
  v += (noise(bx * .75, y * .85, bz * .75) - .5) * .6 + (noise(bx * 1.9, y * 2.1, bz * 1.9) - .5) * .42;
  return v;
}
const bedOf = (c, y) => { let i = 0; while (i < NB - 1 && y > c.b[i + 1]) i++; return i; };
// one point of the skin: [x, y, z, crack, scree?]
function point(c, i, row) {
  const f = row < 0 ? 1 : FRAC[row]; let y = c.b[i] + f * (c.b[i + 1] - c.b[i]); if (c.cut) y = Math.max(y, 8.8);
  let v = cliff(c, i, f, Math.max(0, row), y), cr = crackNow, scree = 0;
  if (row < 0) v += 1.1; // the lip of the top bed is rounded off
  if (y < c.ht) {
    if (c.foot === undefined) { const j = bedOf(c, c.ht), ff = clamp((c.ht - c.b[j]) / (c.b[j + 1] - c.b[j]), 0, 1); c.foot = Math.max(c.t0 + .4, cliff(c, j, ff, 2, c.ht)); }
    const tal = c.t0 + (c.foot - c.t0) * Math.pow(y / c.ht, 1.25) + (noise(c.bx * .6, y * 1.3, c.bz * .6) - .5) * 1.1 + (noise(c.bx * 1.7, y * 3.1, c.bz * 1.7) - .5) * .6;
    scree = smooth(-.35, .45, v - tal); if (tal < v) v = tal; cr *= 1 - scree;
  }
  v = clamp(v, .25, 26.5);
  if (c.pw > 0) { const w = c.pw * smooth(14.5, 11.4, y); v += (1.35 - v) * w; cr *= 1 - w; scree *= 1 - w; if (Math.abs(c.t - BZ) < 13 && y < 12) v = Math.max(v, 1.35); }
  const l = v / c.dp; return [c.bx + c.dx * l, y, c.bz + c.dz * l, cr, scree];
}

// ---------- rings of points, stitched into one skin
function skin(cols, far) {
  const P = [], T = [], add = p => { p[0] = clamp(p[0], x0, x1); p[2] = clamp(p[2], z0, z1); P.push(p); return P.length - 1; };
  const tri = (a, b, c, bed) => T.push(a, b, c, bed);
  const strip = (A, B, bed) => { const n = A.length; for (let j = 0; j < n; j++) { const a = A[j], b = A[(j + 1) % n], c = B[(j + 1) % n], d = B[j], A_ = P[a], B_ = P[b], Cc = P[c], D = P[d];
    if (Math.hypot(Cc[0] - A_[0], Cc[1] - A_[1], Cc[2] - A_[2]) <= Math.hypot(D[0] - B_[0], D[1] - B_[1], D[2] - B_[2])) { tri(a, c, b, bed); tri(a, d, c, bed); } else { tri(a, d, b, bed); tri(b, d, c, bed); } } };
  const rows = far ? [0, 1, 3] : [0, 1, 2, 3, 4], rings = [];
  for (let i = 0; i < NB; i++) for (const row of rows) rings.push({ i, ring: cols.map(c => add(point(c, i, row))) });
  const rim = cols.map(c => add(point(c, NB - 1, -1))); rings.push({ i: NB - 1, ring: rim });
  for (let k = 0; k + 1 < rings.length; k++) strip(rings[k].ring, rings[k + 1].ring, rings[k].i);
  // the top: in from the rim to the core, then on to the middle with fewer columns
  let prev = rim; const cap = [rim];
  for (const g of far ? [.25, .6, 1] : [.05, .13, .24, .38, .54, .7, .85, 1]) {
    const ring = cols.map((c, j) => { const a = P[rim[j]], x = a[0] + (c.cx - a[0]) * g, z = a[2] + (c.cz - a[2]) * g; return add([x, a[1] + (topAt(x, z) - a[1]) * smooth(0, 1, g) + (noise(x * .35, 2, z * .35) - .5) * 1.3 * Math.sin(Math.PI * g), z, 0, 0]); });
    strip(prev, ring, NB); prev = ring; cap.push(ring);
  }
  const step = far ? 1 : 4, few = [], at = []; for (let j = 0; j < cols.length; j += step) { at.push(j); few.push(prev[j]); }
  const mx = (CORE.x0 + CORE.x1) / 2, mz = (CORE.z0 + CORE.z1) / 2;
  const inner = g => at.map(j => { const c = cols[j], x = mx + (c.cx - mx) * g, z = mz + (c.cz - mz) * g; return add([x, topAt(x, z), z, 0, 0]); });
  let cur = inner(far ? .5 : .84);
  // (stitch the full ring to the thinner one: every run of columns fans into one edge of it)
  for (let q = 0; q < at.length; q++) { const a = at[q], b = q + 1 < at.length ? at[q + 1] : cols.length, m = (q + 1) % at.length;
    for (let j = a; j < b; j++) tri(prev[j], cur[q], prev[(j + 1) % cols.length], NB); tri(prev[b % cols.length], cur[q], cur[m], NB); }
  for (const g of far ? [0] : [.64, .44, .22, 0]) { const ring = inner(g); strip(cur, ring, NB); cur = ring; }
  return { P, T, rings, cap };
}
// vertex normals: smooth where the faces nearly agree, sharp at the edges of beds
function emit({ P, T }, bucket) {
  const N = new Float32Array(P.length * 3), F = new Float32Array(T.length / 4 * 3);
  for (let q = 0, m = 0; q < T.length; q += 4, m += 3) {
    const a = P[T[q]], b = P[T[q + 1]], c = P[T[q + 2]], ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, L = Math.sqrt(nx * nx + ny * ny + nz * nz);
    if (L < 1e-7) continue; F[m] = nx / L; F[m + 1] = ny / L; F[m + 2] = nz / L;
    for (let e = 0; e < 3; e++) { const o = T[q + e] * 3; N[o] += nx; N[o + 1] += ny; N[o + 2] += nz; }
  }
  for (let o = 0; o < N.length; o += 3) { const L = Math.hypot(N[o], N[o + 1], N[o + 2]) || 1; N[o] /= L; N[o + 1] /= L; N[o + 2] /= L; }
  const shade = P.map((p, v) => { const under = smooth(.05, -.6, N[v * 3 + 1]), stain = noise(p[0] * .21, p[1] * .05, p[2] * .21); return (1 - .4 * p[3]) * (1 - .24 * under) * (.9 + .2 * stain); });
  const scree = C(0xbcac8c, .72), top = C(0xd8ccae, .74), warm = C(0xbf9f72, .72);
  for (let q = 0, m = 0; q < T.length; q += 4, m += 3) {
    const fx = F[m], fy = F[m + 1], fz = F[m + 2]; if (!fx && !fy && !fz) continue;
    const i = T[q + 3], a = P[T[q]], b = P[T[q + 1]], c = P[T[q + 2]];
    const cx = (a[0] + b[0] + c[0]) / 3, cz = (a[2] + b[2] + c[2]) / 3, g = bucket(cx, cz);
    let col = i >= NB ? top : PAL[i];
    if (i < NB) { const o = smooth(.52, .8, noise(cx * .09, i * .9, cz * .09)); col = [col[0] + (warm[0] - col[0]) * o * .7, col[1] + (warm[1] - col[1]) * o * .7, col[2] + (warm[2] - col[2]) * o * .7]; }
    for (let e = 0; e < 3; e++) {
      const v = T[q + e], p = P[v], o = v * 3, sm = N[o] * fx + N[o + 1] * fy + N[o + 2] * fz > .74, s = shade[v] * 255, f = p[4];
      g.vert(p[0], p[1], p[2], sm ? N[o] : fx, sm ? N[o + 1] : fy, sm ? N[o + 2] : fz, Math.min(255, (col[0] + (scree[0] - col[0]) * f) * s + .5 | 0), Math.min(255, (col[1] + (scree[1] - col[1]) * f) * s + .5 | 0), Math.min(255, (col[2] + (scree[2] - col[2]) * f) * s + .5 | 0), f, 0, 0);
    }
  }
}

// (built in steps, so that the game can draw a frame between them)
export function makeHill() { const it = steps(); let s; while (!(s = it.next()).done); return s.value; }
export async function makeHillAsync(breathe) { const it = steps(); let s; while (!(s = it.next()).done) await breathe(); return s.value; }
function* steps() {
  const cols = columns(), nearSkin = skin(cols, false); yield;
  const farSkin = skin(cols.filter(c => c.keep), true);
  const buckets = [Array.from({ length: 6 }, () => new Geo()), [new Geo()]], bk = (x, z) => buckets[0][(x < 240 ? 0 : 1) + 2 * (z < 22 ? 0 : z < 66 ? 1 : 2)], farG = buckets[1][0];
  emit(nearSkin, bk); yield; emit(farSkin, () => farG); yield;

  // ---------- fallen blocks, stones and dry scrub (the larger ones are in the far version too)
  const colliders = [], r = lcg(4242), ico = [0, 1].map(d => new THREE.IcosahedronGeometry(1, d).attributes.position.array);
  const rock = (x, y, z, s, col) => {
    const d = s > .5 ? 1 : 0, sx = s * (.8 + r() * .6), sy = s * (.45 + r() * .45), sz = s * (.8 + r() * .5), a = r() * 6.28, ca = Math.cos(a), sa = Math.sin(a), seed = r() * 90, tilt = (r() - .5) * .7;
    const m_ = Math.max(sx, sz) * 1.25; x = clamp(x, x0 + m_, x1 - m_); z = clamp(z, z0 + m_, z1 - m_);
    const put = (g, P) => { const v = k => { const px = P[k], py = P[k + 1], pz = P[k + 2], m = .62 + noise(px * 1.7 + seed, py * 1.7, pz * 1.7) * .8, u = px * m * sx, w = pz * m * sz; return [clamp(x + u * ca + w * sa, x0, x1), y + py * m * sy + u * tilt * .4, clamp(z - u * sa + w * ca, z0, z1)]; };
      for (let k = 0; k < P.length; k += 9) { const A = v(k), B = v(k + 3), D = v(k + 6); g.tri(A, B, D, col, [(A[0] + B[0] + D[0]) / 3 - x, (A[1] + B[1] + D[1]) / 3 - y, (A[2] + B[2] + D[2]) / 3 - z]); } };
    put(bk(x, z), ico[d]); if (s > .5) put(farG, ico[0]);
  };
  const stone = () => { const c = PAL[(r() * NB) | 0], m = .8 + r() * .3; return [c[0] * m, c[1] * m, c[2] * m]; };
  const bush = (x, y, z, s) => {
    if (x < x0 + 1.5 || x > x1 - 1.5 || z < z0 + 1.5 || z > z1 - 1.5) return;
    const g = bk(x, z), olive = r() < .45, col = C(olive ? 0x6f7444 : 0x9a8558, .7 + r() * .35), dark = [col[0] * .7, col[1] * .7, col[2] * .7];
    for (let q = 0, n = 16 + ((r() * 10) | 0); q < n; q++) {
      const a = r() * 6.28, el = .2 + r() * 1.25, len = s * (.4 + r() * .65), dx = Math.cos(a) * Math.cos(el), dz = Math.sin(a) * Math.cos(el), dy = Math.sin(el), w = s * (.035 + r() * .055);
      const o = [x + dx * s * .1, y + .02, z + dz * s * .1], tip = [o[0] + dx * len, o[1] + dy * len, o[2] + dz * len], L = [o[0] - dz * w + dx * len * .5, o[1] + dy * len * .5, o[2] + dx * w + dz * len * .5], R = [o[0] + dz * w + dx * len * .5, o[1] + dy * len * .5, o[2] - dx * w + dz * len * .5], nr = [dx * .4, .9, dz * .4];
      g.tri(L, R, tip, col, null, null, 1, nr); g.tri(L, tip, R, col, null, null, 1, nr); g.tri(o, L, R, dark, null, null, 1, nr); g.tri(o, R, L, dark, null, null, 1, nr);
    }
    // far off: a squat dark tuft of the same size
    const h = s * .6, w = s * .5, A = [x - w, y, z - w * .6], B = [x + w, y, z - w * .6], Cc = [x, y, z + w], D = [x, y + h, z];
    for (const [p, q, u] of [[A, D, B], [B, D, Cc], [Cc, D, A]]) farG.tri(p, q, u, dark, [(p[0] + q[0] + u[0]) / 3 - x, 1, (p[2] + q[2] + u[2]) / 3 - z], null, 1);
  };
  const { rings, cap } = nearSkin, P = nearSkin.P, R = rings.length, n = cols.length;
  const clear = c => (c.k === 1 || c.k === 3) && Math.abs(c.t - BZ) < 13;
  // the point of column j at height y
  const onColumn = (j, y) => { let k = 0; while (k < R - 2 && P[rings[k + 1].ring[j]][1] < y) k++; const a = P[rings[k].ring[j]], b = P[rings[k + 1].ring[j]], f = clamp((y - a[1]) / ((b[1] - a[1]) || 1), 0, 1); return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]; };
  for (let q = 0; q < 1050; q++) { // stones on the scree, the big ones rolled to the bottom
    const j = (r() * n) | 0, c = cols[j]; if (clear(c) || c.ht < .8) continue;
    const big = r() > .95, y = c.ht * (big ? r() * r() * .4 : r() * .95), p = onColumn(j, y), size = big ? .5 + r() * r() * 1.1 : .08 + r() * r() * .32, out = r() * r() * (big ? 1.6 : .8);
    const s_ = stone(), m_ = r() < .5 ? .7 : 1.2; rock(p[0] - c.dx * out, Math.max(0, p[1] - out * .5) + size * .25, p[2] - c.dz * out, size, [s_[0] * m_, s_[1] * m_, s_[2] * m_]);
  }
  for (let q = 0; q < 420; q++) { const j = (r() * n) | 0, c = cols[j]; if (clear(c)) continue; const p = onColumn(j, .1), size = .07 + r() * r() * .26, out = r() * 1.4; rock(p[0] - c.dx * out, size * .2, p[2] - c.dz * out, size, stone()); }
  // what has gathered on the ledges
  for (let j = 0; j < n; j += 3) { const c = cols[j]; if (c.cut) continue;
    for (let k = 4; k + 1 < R; k++) { const a = P[rings[k].ring[j]], b = P[rings[k + 1].ring[j]], run = Math.hypot(b[0] - a[0], b[2] - a[2]); if (a[4] > .3 || run < .9 || b[1] - a[1] > run * .6 || r() > .2) continue;
      if (r() < .65) { const size = .1 + r() * r() * .4; rock((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + size * .2, (a[2] + b[2]) / 2, size, stone()); } else bush((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - .06, (a[2] + b[2]) / 2, .35 + r() * .6); } }
  // the top: scrub in drifts and loose rubble, thickest toward the brink
  for (let q = 0; q < 500; q++) {
    const j = (r() * n) | 0, g = 1 + Math.floor(r() * (cap.length - 2)), f = r(), a = P[cap[g][j]], b = P[cap[g + 1][j]], x = a[0] + (b[0] - a[0]) * f, y = a[1] + (b[1] - a[1]) * f, z = a[2] + (b[2] - a[2]) * f;
    if (noise(x * .08, 9, z * .08) < .44) continue; if (q % 4 === 0) { const s = .1 + r() * r() * .55; rock(x, y + s * .15, z, s, stone()); } else bush(x, y - .08, z, .6 + r() * r() * 1.3);
  }
  for (let q = 0; q < 110; q++) { const x = CORE.x0 + r() * (CORE.x1 - CORE.x0), z = CORE.z0 + r() * (CORE.z1 - CORE.z0); if (q % 3) bush(x, topAt(x, z) - .08, z, .6 + r() * 1.1); else { const s = .15 + r() * r() * .6; rock(x, topAt(x, z) + s * .15, z, s, stone()); } }

  yield;
  colliders.push(...hillBoxes(buckets[0]));
  return { buckets, colliders };
}

// stepped boxes read off the drawn rock itself: its height at the middle of every .7 m cell, merged into rectangles of one height
// (.7 m cells put a cell edge exactly on both walls of the bore)
function hillBoxes(buckets) {
  const out = [], D = .7, nx = Math.ceil((x1 - x0) / D), nz = Math.ceil((z1 - z0) / D), B = HILL.bore, Q = .4, H = new Float32Array(nx * nz);
  for (const g of buckets) { const p = g.p; for (let v = 0; v < g.nv; v += 3) { if (g.k[v] === 1) continue; const o = v * 3, ax = (p[o] - x0) / D - .5, ay = p[o + 1], az = (p[o + 2] - z0) / D - .5, bx = (p[o + 3] - x0) / D - .5, by = p[o + 4], bz = (p[o + 5] - z0) / D - .5, cx = (p[o + 6] - x0) / D - .5, cy = p[o + 7], cz = (p[o + 8] - z0) / D - .5;
    const d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz); if (Math.abs(d) < 1e-6) continue;
    for (let j = Math.max(0, Math.ceil(Math.min(az, bz, cz))), je = Math.min(nz - 1, Math.floor(Math.max(az, bz, cz))); j <= je; j++) for (let i = Math.max(0, Math.ceil(Math.min(ax, bx, cx))), ie = Math.min(nx - 1, Math.floor(Math.max(ax, bx, cx))); i <= ie; i++) {
      const u = ((bz - cz) * (i - cx) + (cx - bx) * (j - cz)) / d, w = ((cz - az) * (i - cx) + (ax - cx) * (j - cz)) / d; if (u < -.001 || w < -.001 || u + w > 1.001) continue; const y = u * ay + w * by + (1 - u - w) * cy; if (y > H[j * nx + i]) H[j * nx + i] = y; } } }
  const push = (a, b, c, d, y0, y1) => { const box = { x0: x0 + a * D, x1: Math.min(x1, x0 + b * D), z0: z0 + c * D, z1: Math.min(z1, z0 + d * D), y0, y1 };
    // (city.js looks for cracks between tall ground boxes: keep these out of that by cutting them in two)
    if (y0 < 1 && y1 - y0 > 2.5 && box.x1 - box.x0 > 2 && box.z1 - box.z0 > 2) out.push({ ...box, y1: 2.5 }, { ...box, y0: 2.5 }); else out.push(box); };
  let open = new Map();
  const close = (o, j) => { const [a, b, from, h, under] = o; push(a, b, from, j, under ? B.crown : 0, h * Q); };
  for (let j = 0; j <= nz; j++) {
    const next = new Map();
    if (j < nz) { const z = z0 + (j + .5) * D, under = Math.abs(z - B.z) < B.half; let a = 0, h = 0;
      for (let c = 0; c <= nx; c++) { let v = 0; if (c < nx) { const x = x0 + (c + .5) * D; v = x > x0 + 1.4 && x < x1 - 1.4 || Math.abs(z - B.z) > 11 ? Math.round(H[j * nx + c] / Q) : 0; if (v * Q <= (under ? B.crown : .3)) v = 0; }
        if (v !== h) { if (h > 0) { const key = (((a * 512 + c) * 1024) + h) * 2 + under; next.set(key, open.get(key) || [a, c, j, h, under]); open.delete(key); } a = c; h = v; } } }
    for (const o of open.values()) close(o, j); open = next;
  }
  return out;
}
