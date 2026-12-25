// Tack built from the horse's own surface: leather bridle, breastplate and girth, a woven saddle cloth and a light saddle, brass fittings.
// Everything is cast onto the rest-pose skin (rest frame: Y up, Z toward the head), then converted to the file's raw frame and skinned like the skin it sits on.
import * as THREE from 'three';
const V3 = THREE.Vector3;

// attributes: tk = (along metres, across metres, total along, total across); kd = material kind (0 leather, 1 brass, 2 cloth, 3 saddle leather, 4 girth webbing, 5 teal tassel/trim thread)
export const KIND = { leather: 0, brass: 1, cloth: 2, saddle: 3, webbing: 4, tassel: 5 };

export function buildTack({ pos, nrm, si, sw, F, nSkin, sc, seatRest }) {
  const u = sc.unit, R = new Float32Array(nSkin * 3), RN = new Float32Array(nSkin * 3);
  for (let i = 0; i < nSkin; i++) { R.set(sc.rest(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]), i * 3); RN.set(sc.rest(nrm[i * 3], nrm[i * 3 + 1], nrm[i * 3 + 2]), i * 3); const l = Math.hypot(RN[i * 3], RN[i * 3 + 1], RN[i * 3 + 2]) || 1; RN[i * 3] /= l; RN[i * 3 + 1] /= l; RN[i * 3 + 2] /= l; }
  // spatial grid over the skin vertices, for nearest-vertex lookups
  const CELL = .05, grid = new Map(), key = (x, y, z) => ((Math.floor(x / CELL) + 200) * 1000 + Math.floor(y / CELL) + 200) * 1000 + Math.floor(z / CELL) + 200;
  for (let i = 0; i < nSkin; i++) { const k = key(R[i * 3], R[i * 3 + 1], R[i * 3 + 2]); let a = grid.get(k); if (!a) grid.set(k, a = []); a.push(i); }
  const nearest = (x, y, z) => { let best = -1, bd = 1e9; for (let r = 1; r < 6 && best < 0; r++) { for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) for (let dz = -r; dz <= r; dz++) { const a = grid.get(key(x + dx * CELL, y + dy * CELL, z + dz * CELL)); if (a) for (const i of a) { const d = (R[i * 3] - x) ** 2 + (R[i * 3 + 1] - y) ** 2 + (R[i * 3 + 2] - z) ** 2; if (d < bd) { bd = d; best = i; } } } } return best; };
  const head = [], body = []; for (let i = 0; i < nSkin; i++) { const X = R[i * 3], Y = R[i * 3 + 1], Z = R[i * 3 + 2]; if (Z > 1.0 && Y > 1.45 && Y < 1.97) head.push(i); if (Z > -.6 && Z < .95 && Y > .75 && Y < 1.75) body.push(i); }
  // cast a ray from c along d inside the plane with normal n; the outermost skin vertex near the ray is the hit
  const hitRay = (set, c, d, n, tolP = .016, tolN = .014) => { let best = -1, bt = 0; for (const i of set) { const x = R[i * 3] - c.x, y = R[i * 3 + 1] - c.y, z = R[i * 3 + 2] - c.z, tn = x * n.x + y * n.y + z * n.z; if (Math.abs(tn) > tolN) continue; const t = x * d.x + y * d.y + z * d.z; if (t < .02) continue; const px = x - d.x * t - n.x * tn, py = y - d.y * t - n.y * tn, pz = z - d.z * t - n.z * tn; if (px * px + py * py + pz * pz > tolP * tolP) continue; if (t > bt) { bt = t; best = i; } } return best; };
  const hitR = (set, c, d, n) => { for (const t of [[.016, .014], [.026, .022], [.04, .03], [.06, .04]]) { const i = hitRay(set, c, d, n, t[0], t[1]); if (i >= 0) return i; } return -1; };
  const at3 = i => new V3(R[i * 3], R[i * 3 + 1], R[i * 3 + 2]), nm3 = i => new V3(RN[i * 3], RN[i * 3 + 1], RN[i * 3 + 2]);
  // ring around axis n through c: points on the skin and their outward normals, for angles th (radians, 0 = up)
  const ring = (set, c, n, ths, off) => { const ex = new V3(1, 0, 0), ey = new V3().crossVectors(n, ex).normalize(), out = []; for (const th of ths) { const d = ey.clone().multiplyScalar(Math.cos(th)).addScaledVector(ex, Math.sin(th)); const i = hitR(set, c, d, n); if (i < 0) { out.push(null); continue; } out.push({ p: at3(i), n: nm3(i) }); } fill(out); return out; };
  const fill = a => { for (let k = 0; k < a.length; k++) if (!a[k]) { let p = k - 1, q = k + 1; while (p >= 0 && !a[p]) p--; while (q < a.length && !a[q]) q++; const A = a[p] || a[q], B = a[q] || a[p]; if (A) a[k] = { p: A.p.clone().lerp(B.p, .5), n: A.n.clone().lerp(B.n, .5).normalize() }; } };
  const smooth = (a, loop, it = 7) => { for (let s = 0; s < it; s++) { const b = a.map(x => ({ p: x.p.clone(), n: x.n.clone() })); for (let k = 0; k < a.length; k++) { const p = loop ? (k + a.length - 1) % a.length : Math.max(0, k - 1), q = loop ? (k + 1) % a.length : Math.min(a.length - 1, k + 1); a[k].p.copy(b[p].p).add(b[q].p).add(b[k].p.clone().multiplyScalar(2)).multiplyScalar(.25); a[k].n.copy(b[p].n).add(b[q].n).add(b[k].n).normalize(); } } };
  // a polyline of control points snapped onto the skin (nearest vertex), resampled with Catmull-Rom
  const snapPath = (ctrl, per = 6) => { const cr = []; for (let i = 0; i < ctrl.length - 1; i++) { const p0 = ctrl[Math.max(0, i - 1)], p1 = ctrl[i], p2 = ctrl[i + 1], p3 = ctrl[Math.min(ctrl.length - 1, i + 2)]; for (let k = 0; k < per; k++) { const t = k / per, t2 = t * t, t3 = t2 * t; cr.push(new V3().set(0, 0, 0).addScaledVector(p0, -.5 * t3 + t2 - .5 * t).addScaledVector(p1, 1.5 * t3 - 2.5 * t2 + 1).addScaledVector(p2, -1.5 * t3 + 2 * t2 + .5 * t).addScaledVector(p3, .5 * t3 - .5 * t2)); } } cr.push(ctrl[ctrl.length - 1].clone()); return cr.map(p => { const i = nearest(p.x, p.y, p.z); return { p: at3(i), n: nm3(i) }; }); };

  // ---- output buffers (rest frame until the end)
  const P = [], NN = [], TK = [], KD = [], IX = [], rings = []; let count = 0;
  const vert = (p, n, tk, kd) => { P.push(p.x, p.y, p.z); NN.push(n.x, n.y, n.z); TK.push(tk[0], tk[1], tk[2], tk[3]); KD.push(kd); return count++; };
  // flat strap with thickness along a surface path: top face plus two bevelled sides
  const strap = (a, loop, width, thick, off, kd, tkScale = 1) => { const m = a.length, T = []; let len = 0; const seg = [0]; for (let k = 1; k < m; k++) seg.push(seg[k - 1] + a[k].p.distanceTo(a[k - 1].p)); if (loop) len = seg[m - 1] + a[0].p.distanceTo(a[m - 1].p); else len = seg[m - 1]; const base = count, ids = [];
    for (let k = 0; k < m; k++) { const p = a[k].p, n = a[k].n, nx = loop ? a[(k + 1) % m].p : a[Math.min(m - 1, k + 1)].p, pv = loop ? a[(k + m - 1) % m].p : a[Math.max(0, k - 1)].p, t = nx.clone().sub(pv).normalize(), s = new V3().crossVectors(n, t).normalize(), hw = width / 2;
      const lo = off, hi = off + thick, row = [];
      for (const [side, h, kn] of [[-1, lo, -1], [-1, hi, 0], [1, hi, 0], [1, lo, 1]]) { const q = p.clone().addScaledVector(n, h).addScaledVector(s, side * hw * (h === hi ? .94 : 1)), nn = kn === 0 ? n.clone() : s.clone().multiplyScalar(kn).addScaledVector(n, .2).normalize(); row.push(vert(q, nn, [seg[k] * tkScale, (side * hw * (h === hi ? .94 : 1) + hw), len * tkScale, width], kd)); }
      ids.push(row); }
    const last = loop ? m : m - 1; for (let k = 0; k < last; k++) { const A = ids[k], B = ids[(k + 1) % m]; for (let j = 0; j < 3; j++) IX.push(A[j], A[j + 1], B[j], A[j + 1], B[j + 1], B[j]); } };
  // a sheet draped over the skin on a grid: f(i, j) -> { p, n, off }
  // a sheet draped over the barrel: rays from the body axis at each (z, angle); holes are filled from neighbours, then the grid is smoothed like fabric.
  // offFn(i, j, t, th) gives the lift above the skin; tkf gives the strap coordinates
  const drape = (Zv, THv0, offFn, kd, tkf, smoothIt = 3) => { const rn = Zv.length, tha = Array.isArray(THv0[0]) ? THv0 : null, cn = tha ? THv0[0].length : THv0.length, THa = (i, j) => tha ? tha[i][j] : THv0[j], G = []; for (let i = 0; i < rn; i++) { const r = []; for (let j = 0; j < cn; j++) { const c = new V3(0, 1.15, Zv[i]), th = THa(i, j), d = new V3(Math.sin(th), Math.cos(th), 0), k = hitR(body, c, d, bodyN); r.push(k < 0 ? null : { p: at3(k), n: nm3(k) }); } fill(r); G.push(r); }
    for (let j = 0; j < cn; j++) { const col = G.map(r => r[j]); fill(col); col.forEach((q, i) => G[i][j] = q); }
    // robust radius: median over neighbours removes stray hits on legs or the far side
    const dirs = G.map((r, i) => r.map((q, j) => new V3(Math.sin(THa(i, j)), Math.cos(THa(i, j)), 0))), cen = i => new V3(0, 1.15, Zv[i]), rad = G.map((r, i) => r.map(q => q.p.distanceTo(cen(i)))), med = (arr) => arr.slice().sort((a, b) => a - b)[arr.length >> 1];
    const rad2 = rad.map((r, i) => r.map((v, j) => { const w = []; for (let di = -1; di <= 1; di++) for (let dj = -2; dj <= 2; dj++) { const ii = Math.min(rn - 1, Math.max(0, i + di)), jj = Math.min(cn - 1, Math.max(0, j + dj)); w.push(rad[ii][jj]); } return med(w); }));
    for (let i = 0; i < rn; i++) for (let j = 0; j < cn; j++) G[i][j].p.copy(cen(i)).addScaledVector(dirs[i][j], rad2[i][j]);
    for (let it = 0; it < smoothIt + 2; it++) { const B = G.map(r => r.map(q => ({ p: q.p.clone(), n: q.n.clone() }))); for (let i = 1; i < rn - 1; i++) for (let j = 1; j < cn - 1; j++) { G[i][j].p.copy(B[i - 1][j].p).add(B[i + 1][j].p).add(B[i][j - 1].p).add(B[i][j + 1].p).addScaledVector(B[i][j].p, 4).multiplyScalar(1 / 8); G[i][j].n.copy(B[i - 1][j].n).add(B[i + 1][j].n).add(B[i][j - 1].n).add(B[i][j + 1].n).add(B[i][j].n).normalize(); } }
    const ids = []; for (let i = 0; i < rn; i++) { const r = []; for (let j = 0; j < cn; j++) { const q = G[i][j]; r.push(vert(q.p.clone().addScaledVector(q.n, offFn(i, j, i / (rn - 1), THa(i, j))), q.n, tkf(i, j), kd)); } ids.push(r); }
    for (let i = 0; i < rn - 1; i++) for (let j = 0; j < cn - 1; j++) { const a = ids[i][j], b = ids[i + 1][j], c = ids[i][j + 1], d = ids[i + 1][j + 1]; IX.push(a, b, c, c, b, d); } return ids; };
  const disc = (c, n, rad, teeth, h, kd) => { const ex = new V3().crossVectors(n, Math.abs(n.y) < .9 ? new V3(0, 1, 0) : new V3(1, 0, 0)).normalize(), ey = new V3().crossVectors(n, ex), o = vert(c.clone().addScaledVector(n, h), n, [0, 0, 1, 1], kd), ids = []; for (let k = 0; k < teeth * 2; k++) { const a = k / (teeth * 2) * Math.PI * 2, r = rad * (k % 2 ? .62 : 1); ids.push(vert(c.clone().addScaledVector(ex, Math.cos(a) * r).addScaledVector(ey, Math.sin(a) * r).addScaledVector(n, h * .35), n, [k, 0, 1, 1], kd)); } for (let k = 0; k < ids.length; k++) IX.push(o, ids[k], ids[(k + 1) % ids.length]); };
  const torus = (c, n, R0, r0, kd, seg = 14, tube = 6) => { const ex = new V3().crossVectors(n, Math.abs(n.y) < .9 ? new V3(0, 1, 0) : new V3(1, 0, 0)).normalize(), ey = new V3().crossVectors(n, ex), ids = []; for (let i = 0; i < seg; i++) { const a = i / seg * Math.PI * 2, d = ex.clone().multiplyScalar(Math.cos(a)).addScaledVector(ey, Math.sin(a)), r = []; for (let j = 0; j < tube; j++) { const b = j / tube * Math.PI * 2, nn = d.clone().multiplyScalar(Math.cos(b)).addScaledVector(n, Math.sin(b)); r.push(vert(c.clone().addScaledVector(d, R0).addScaledVector(nn, r0), nn, [i, j, 1, 1], kd)); } ids.push(r); } for (let i = 0; i < seg; i++) for (let j = 0; j < tube; j++) { const a = ids[i][j], b = ids[(i + 1) % seg][j], c2 = ids[i][(j + 1) % tube], d = ids[(i + 1) % seg][(j + 1) % tube]; IX.push(a, b, c2, c2, b, d); } return ids[0][0]; };
  const tube = (pts, loop, r0, kd, seg = 6) => { const m = pts.length, ids = []; for (let k = 0; k < m; k++) { const t = pts[loop ? (k + 1) % m : Math.min(m - 1, k + 1)].clone().sub(pts[loop ? (k + m - 1) % m : Math.max(0, k - 1)]).normalize(), u = new V3(0, 0, 1), vv = new V3().crossVectors(t, u).normalize(), row = []; for (let j = 0; j < seg; j++) { const b = j / seg * Math.PI * 2, nn = u.clone().multiplyScalar(Math.cos(b)).addScaledVector(vv, Math.sin(b)); row.push(vert(pts[k].clone().addScaledVector(nn, r0), nn, [k * .01, j, 1, 1], kd)); } ids.push(row); } const last = loop ? m : m - 1; for (let k = 0; k < last; k++) for (let j = 0; j < seg; j++) { const a = ids[k][j], b = ids[(k + 1) % m][j], c = ids[k][(j + 1) % seg], d = ids[(k + 1) % m][(j + 1) % seg]; IX.push(a, b, c, c, b, d); } };
  const dbg = {};
  const arc = (a0, a1, n) => Array.from({ length: n }, (_, k) => a0 + (a1 - a0) * k / (n - 1));
  const TAU = Math.PI * 2;

  // ---- bridle. Rings are cast at stations along the head axis. Axis of the muzzle slopes down toward the nose.
  const axisN = new V3(0, -.3, .95).normalize(), zAxis = new V3(0, 0, 1);
  const nose = ring(head, new V3(0, 1.63, 1.42), axisN, arc(0, TAU * (1 - 1 / 44), 44), 0); smooth(nose, true); strap(nose, true, .028, .006, .006, KIND.leather);
  const crown = ring(head, new V3(0, 1.78, 1.095), zAxis, arc(0, TAU * (1 - 1 / 56), 56), 0); smooth(crown, true); strap(crown, true, .028, .006, .006, KIND.leather);
  const brow = ring(head, new V3(0, 1.80, 1.27), zAxis, arc(-1.28, 1.28, 28), 0); smooth(brow, false); strap(brow, false, .024, .006, .006, KIND.leather);
  dbg.nose = nose.length; dbg.crown0 = crown[0].p.toArray().map(v => +v.toFixed(2)); dbg.brow0 = brow[0].p.toArray().map(v => +v.toFixed(2)); dbg.brow1 = brow[27].p.toArray().map(v => +v.toFixed(2));
  // cheekpieces from the browband ends down to the bit rings
  for (const s of [1, -1]) { const top = brow[s > 0 ? brow.length - 1 : 0].p, ctrl = [top.clone(), new V3(s * .15, 1.77, 1.265), new V3(s * .15, 1.68, 1.30), new V3(s * .12, 1.60, 1.36), new V3(s * .09, 1.56, 1.41)], path = snapPath(ctrl, 5); smooth(path, false, 8); strap(path, false, .020, .005, .006, KIND.leather);
    const end = path[path.length - 1]; const rn = new V3(s, 0, 0); const rc = end.p.clone().addScaledVector(end.n, .02); rings.push(torus(rc, rn, .026, .0045, KIND.brass)); disc(path[0].p.clone().addScaledVector(path[0].n, .012), path[0].n, .02, 8, .008, KIND.brass);
    // tassel hanging from the rosette, teal thread
    const tp = path[1].p.clone().addScaledVector(path[1].n, .012), tid = []; const tn = path[1].n; for (let k = 0; k < 8; k++) { const a = k / 8 * TAU, c = Math.cos(a), sn = Math.sin(a); const top = vert(tp.clone().add(new V3(c * .004, 0, sn * .004)), tn, [k, 0, 1, 1], KIND.tassel), bot = vert(tp.clone().add(new V3(c * .008, -.075, sn * .008)), tn, [k, 1, 1, 1], KIND.tassel); tid.push([top, bot]); } for (let k = 0; k < 8; k++) { const a = tid[k], b = tid[(k + 1) % 8]; IX.push(a[0], a[1], b[0], b[0], a[1], b[1]); } }
  // throatlatch cheek strap (second band along the jaw) and the noseband keepers: brass studs
  for (let k = 0; k < 6; k++) { const q = nose[Math.round(k * 44 / 6)]; if (q) disc(q.p.clone().addScaledVector(q.n, .014), q.n, .006, 6, .004, KIND.brass); }

  // ---- body: saddle cloth, saddle, girth, breastplate
  const sz = seatRest ? seatRest.z : .12, bodyN = new V3(0, 0, 1);
  const Zs = arc(sz - .36, sz + .34, 22), TH = arc(-1.3, 1.3, 35);
  const cl = drape(Zs, TH, (i, j, t, th) => .013 + .003 * Math.sin(t * 9 + th * 3), KIND.cloth, (i, j) => [Zs[i] - Zs[0], (TH[j] + 1.3) * .26, Zs[Zs.length - 1] - Zs[0], 2.6 * .26]);
  // saddle: a seat shell with a dip, a raised cantle behind and a pommel arch in front, two flaps with a rolled edge, and stirrup leathers with brass-and-steel irons
  const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const pathOf = list => list.map(a => ({ p: new V3(P[a * 3], P[a * 3 + 1], P[a * 3 + 2]), n: new V3(NN[a * 3], NN[a * 3 + 1], NN[a * 3 + 2]) }));
  const SZ = arc(sz - .20, sz + .22, 21), STH = arc(-.52, .52, 17), seatTop = STH[STH.length - 1];
  const seat = drape(SZ, STH, (i, j, t, th) => { const dip = Math.exp(-(((t - .42) / .20) ** 2)) * Math.exp(-((th / .30) ** 2)), cantle = Math.exp(-(((t - .015) / .075) ** 2)) * (.35 + .65 * Math.exp(-((th / .55) ** 2))), pommel = Math.exp(-(((t - .975) / .055) ** 2)) * Math.exp(-((th / .20) ** 2)), side = sstep(.30, .52, Math.abs(th)); return .034 - .011 * dip + .052 * cantle + .058 * pommel - .004 * side; }, KIND.saddle, (i, j) => [SZ[i] - SZ[0], (STH[j] + .52) * .3, SZ[SZ.length - 1] - SZ[0], 1.04 * .3], 3);
  { const rn = seat.length, cn = seat[0].length, ring = []; for (let j = 0; j < cn; j++) ring.push(seat[0][j]); for (let i = 1; i < rn; i++) ring.push(seat[i][cn - 1]); for (let j = cn - 2; j >= 0; j--) ring.push(seat[rn - 1][j]); for (let i = rn - 2; i >= 1; i--) ring.push(seat[i][0]); const pr = pathOf(ring); smooth(pr, true, 2); strap(pr, true, .015, .009, .0, KIND.saddle); }
  for (const sd of [1, -1]) {
    const FZ = arc(sz - .15, sz + .21, 15), thMax = t => 1.06 + .06 * t - .22 * Math.pow(1 - t, 4) - .20 * Math.pow(Math.max(0, (t - .88) / .12), 2), FTH = FZ.map((z, i) => { const m = thMax(i / (FZ.length - 1)); return arc(.40, m, 9).map(v => v * sd); });
    const flap = drape(FZ, FTH, (i, j, t, th) => { const a = Math.abs(th); return .042 + .012 * Math.exp(-(((a - .42) / .09) ** 2)) + .010 * sstep(.8, 1.1, a); }, KIND.saddle, (i, j) => [FZ[i] - FZ[0], (Math.abs(FTH[i][j]) - .4) * .3, FZ[FZ.length - 1] - FZ[0], (Math.abs(FTH[i][FTH[i].length - 1]) - .4) * .3], 3);
    const rn = flap.length, cn = flap[0].length, edge = []; for (let j = 0; j < cn; j++) edge.push(flap[0][j]); for (let i = 1; i < rn; i++) edge.push(flap[i][cn - 1]); for (let j = cn - 2; j >= 1; j--) edge.push(flap[rn - 1][j]);
    const pe = pathOf(edge); smooth(pe, false, 2); strap(pe, false, .013, .009, -.001, KIND.saddle);
    // stirrup leather: from under the flap down to the iron, with a brass buckle; the iron is a steel loop with a tread plate under the ball of the foot
    const xs = sd, lp = [new V3(xs * .272, 1.30, sz + .035), new V3(xs * .305, 1.16, sz + .075), new V3(xs * .322, .99, sz + .105), new V3(xs * .330, .90, sz + .115)].map(p => ({ p, n: new V3(xs, 0, 0) }));
    strap(lp, false, .030, .006, 0, KIND.saddle); const bk = lp[1]; disc(bk.p.clone().addScaledVector(bk.n, .009), bk.n, .017, 4, .006, KIND.brass);
    const ic = new V3(xs * .333, .84, sz + .115), loop = [], hw = .056, hh = .052, rr = .022; for (let k = 0; k < 36; k++) { const a = k / 36 * TAU; let cx = Math.cos(a), cy = Math.sin(a), e = Math.pow(Math.abs(cx), 4) + Math.pow(Math.abs(cy), 4); const r = Math.pow(e, -.25); loop.push(new V3(ic.x + cx * r * hw, ic.y + .008 + cy * r * hh, ic.z)); } void rr;
    tube(loop, true, .0058, KIND.brass);
    strap([{ p: new V3(ic.x - hw, ic.y - hh + .004, ic.z), n: new V3(0, 1, 0) }, { p: new V3(ic.x, ic.y - hh + .004, ic.z), n: new V3(0, 1, 0) }, { p: new V3(ic.x + hw, ic.y - hh + .004, ic.z), n: new V3(0, 1, 0) }], false, .048, .006, .0, KIND.leather);
  }
  // girth: leather and webbing band under the belly, running up both sides to the skirts
  const ctrG = [[-1, .15]], gz = sz + .13, GA = arc(.95, TAU - .95, 40), gi = ring(body, new V3(0, 1.15, gz), bodyN, GA, 0); smooth(gi, false, 8); strap(gi, false, .075, .008, .010, KIND.webbing);
  // breastplate: leather band from the saddle front, across the shoulders and chest, with a brass medallion and rings
  const bc = [new V3(-.28, 1.28, sz + .16), new V3(-.31, 1.20, sz + .40), new V3(-.285, 1.12, sz + .58), new V3(-.19, 1.03, sz + .68), new V3(-.09, .98, sz + .71), new V3(0, .965, sz + .72), new V3(.09, .98, sz + .71), new V3(.19, 1.03, sz + .68), new V3(.285, 1.12, sz + .58), new V3(.31, 1.20, sz + .40), new V3(.28, 1.28, sz + .16)];
  const bp = snapPath(bc, 5); smooth(bp, false, 8); strap(bp, false, .032, .007, .008, KIND.leather); const mid = bp[Math.floor(bp.length / 2)]; disc(mid.p.clone().addScaledVector(mid.n, .014), mid.n, .036, 8, .012, KIND.brass); torus(mid.p.clone().addScaledVector(mid.n, .026), mid.n, .018, .004, KIND.brass, 12, 5);
  // brass studs along the saddle cloth border
  for (const s of [-1, 1]) for (let k = 0; k < 8; k++) { const i = 1 + Math.round(k * (Zs.length - 3) / 7), j = s > 0 ? TH.length - 2 : 1, a = cl[i][j]; const p = new V3(P[a * 3], P[a * 3 + 1], P[a * 3 + 2]), n = new V3(NN[a * 3], NN[a * 3 + 1], NN[a * 3 + 2]); disc(p.clone().addScaledVector(n, .004), n, .008, 6, .005, KIND.brass); }

  // ---- convert to the raw frame and copy skin weights from the nearest skin vertex
  const nV = count, rp = new Float32Array(nV * 3), rn = new Float32Array(nV * 3), SI = new Uint16Array(nV * 4), SW = new Float32Array(nV * 4);
  for (let i = 0; i < nV; i++) { rp.set(sc.raw(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]), i * 3); const k = nearest(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); for (let c = 0; c < 4; c++) { SI[i * 4 + c] = si[k * 4 + c]; SW[i * 4 + c] = sw[k * 4 + c]; } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(rp, 3)); g.setAttribute('skinIndex', new THREE.BufferAttribute(SI, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(SW, 4)); g.setAttribute('tk', new THREE.BufferAttribute(new Float32Array(TK), 4)); g.setAttribute('kd', new THREE.BufferAttribute(new Float32Array(KD), 1)); g.setAttribute('rp', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setIndex(IX); g.computeVertexNormals();
  void rn;
  return { geometry: g, tris: IX.length / 3, rings, debug: { ...dbg, verts: nV } };
}
