// Vehicle models built in code: lofted body shells with real wheel-arch cut-outs, inset glass, interiors, trims and lamps.
import { THREE, rgb, mulb, mix, clamp, sstep, spl, fn, rpoly, vnoise, Soup, emitGrid, sweep, Parts, mat, mergeGeometries } from './cars-util.js';

const BLACK = rgb(0x0c0c0d), RUBBER = rgb(0x171717), CHROME = rgb(0xc9ccd0), PLASTIC = rgb(0x26262a), SEAT = rgb(0x2a2420), DARK = [.012, .012, .012];
const SKIN = rgb(0x7a553b), SKIN2 = rgb(0x8a6246), HAIR = rgb(0x0e0b09);
export const A = { none: [0, 0, .6], chrome: [0, 1, .18], rubber: [0, 0, .85], plastic: [0, 0, .5], metal: [0, .8, .45], head: [1, 0, .08], tail: [2, 0, .1], amber: [3, 0, .12], sign: [4, 0, .3], cloth: [0, 0, .95], paintDetail: [0, 0, .4] };

// Body-colour factory (dust + paint variation) shared by body & cabin shells
export const dustCol = (p, strength = 1, seed = 0) => {
  const y = p[1], dust = clamp((1 - sstep(.12, .62, y)) * .55 * strength + (vnoise(p[0] * 2.3 + seed, y * 3.1, p[2] * 1.7) - .5) * .18 * strength, 0, .7);
  const v = .955 + (vnoise(p[0] * 1.3 + seed * 3, y * 1.7, p[2] * .9) - .5) * .12;
  const c = mix([1, 1, 1], [.66, .59, .48], dust); return [c[0] * v, c[1] * v, c[2] * v];
};

export function buildCar(S) {
  const rng = S.rng;
  const zmin = S.zmin, zmax = S.zmax;
  const yb = fn(S.yb), yT = fn(S.yT), wB = fn(S.wB), wM = fn(S.wM), wT = fn(S.wT);
  const crown = S.crown ?? .03, ymf = S.ymf ?? .42;
  const kfun = z => {
    let t = 1; const df = zmax - z, dr = z - zmin;
    if (df < S.Rf) t = Math.min(t, Math.pow(Math.max(0, 1 - Math.pow(1 - df / S.Rf, S.nf)), 1 / S.nf));
    if (dr < S.Rr) t = Math.min(t, Math.pow(Math.max(0, 1 - Math.pow(1 - dr / S.Rr, S.nr)), 1 / S.nr));
    return clamp(t, 0, 1);
  };
  const endZ = (x, end) => { const R = end > 0 ? S.Rf : S.Rr, n = end > 0 ? S.nf : S.nr, w = wM(end > 0 ? zmax - R : zmin + R) * .985, k = Math.min(Math.abs(x) / w, .9999); const d = R * (1 - Math.pow(1 - Math.pow(k, n), 1 / n)); return end > 0 ? zmax - d : zmin + d; };
  const noseYaw = (x, end) => { const e = 1e-3, dz = (endZ(x + e, end) - endZ(x - e, end)) / (2 * e); return Math.atan2(end * -dz, end); };
  const archR = w => w.r + (S.archGap ?? .05);
  const halfB = z => { const y0 = yb(z), y1 = yT(z), kk = kfun(z), ym = y0 + (y1 - y0) * ymf; return rpoly([[0, y0], [wB(z) * kk, y0], [wM(z) * kk, ym], [wT(z) * kk, y1], [0, y1 + crown * kk]], [S.rb ?? .05, S.rm ?? .3, S.rt ?? .07], [1, 1, 2, 3], [2, 3, 3]); };
  const KB = 17, NB = 2 * KB - 2;
  const bodyRing = z => {
    const h = halfB(z), ring = [];
    for (let i = 0; i < KB; i++) ring.push([h[i][0], h[i][1], z, 0]);
    for (let i = KB - 2; i >= 1; i--) ring.push([-h[i][0], h[i][1], z, 0]);
    for (const w of S.wheels) { if (w.x < 0) continue; const R = archR(w), dz = Math.abs(z - w.z); if (dz <= R + 1e-6) { const ceil = w.r + Math.sqrt(Math.max(0, R * R - dz * dz)); for (const p of ring) if (p[1] < ceil) { p[1] = ceil; p[3] = 1; } } else if (dz < R + (S.lip ?? .03)) for (const p of ring) if (p[1] < w.r + 0.02) p[3] = .5; }
    return ring;
  };
  const sideX = (z, y) => { const h = halfB(z); for (let i = 1; i < KB; i++) { const a = h[i - 1], b = h[i]; if (b[1] > a[1] + 1e-5 && y >= a[1] && y <= b[1] && b[0] > .1) return a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]); } return h[KB - 3][0]; };
  const sideN = (z, y) => { const e = .01, f = (sideX(z, y + e) - sideX(z, y - e)) / (2 * e), l = Math.hypot(1, f); return [1 / l, -f / l]; }; // outward normal in the xy plane (right side)
  const topY = (z, x = 0) => { const h = halfB(z); for (let i = KB - 5; i < KB - 1; i++) if (h[i][0] >= Math.abs(x) && h[i + 1][0] <= Math.abs(x) + 1e-9) { const a = h[i], b = h[i + 1], t = (Math.abs(x) - a[0]) / (b[0] - a[0] || 1); return a[1] + (b[1] - a[1]) * t; } return h[KB - 1][1]; };

  // stations
  const zs = [];
  const addZ = z => { if (z >= zmin && z <= zmax) zs.push(z); };
  for (const f of [0, .03, .09, .2, .36, .6, 1]) { addZ(zmax - S.Rf * f); addZ(zmin + S.Rr * f); }
  for (const w of S.wheels) if (w.x > 0) { const R = archR(w); for (const a of [0, 32, 62, 90, 118, 148, 180]) addZ(w.z + R * Math.cos(a * Math.PI / 180)); addZ(w.z - R - (S.lip ?? .03)); addZ(w.z + R + (S.lip ?? .03)); addZ(w.z - R - .004); addZ(w.z + R + .004); }
  for (const z of S.stations || []) addZ(z);
  for (let z = zmin; z <= zmax; z += .5) addZ(z);
  zs.sort((a, b) => a - b); const stz = []; for (const z of zs) if (!stz.length || z - stz[stz.length - 1] > .006) stz.push(z);

  const bodyP = new Soup(), accentP = new Soup(), glassP = new Soup(), parts = new Parts(), cab = S.cab;
  const rings = stz.map(bodyRing);
  const hole = S.hole || null;
  const jh = 13;
  const bodyCol = p => p[3] === 1 ? DARK : p[3] === .5 ? mulb(dustCol(p, 1.3), .5) : dustCol(p, S.dust ?? 1, S.seed ?? 0);
  const bodyAux = p => [0, 0, p[3] === 1 ? .9 : clamp(.3 + (1 - sstep(.1, .6, p[1])) * .45, .3, .8)];
  const isAccentCell = (k, j) => { if (!S.accent) return false; const a = rings[k][j], b = rings[k + 1][(j + 1) % NB], zc = (a[2] + b[2]) / 2, yc = (a[1] + b[1]) / 2, xc = (a[0] + b[0]) / 2; return S.accent(zc, yc, xc, j, k); };
  const bodySkip = (k, j) => { if (hole) { const zc = (rings[k][0][2] + rings[k + 1][0][2]) / 2; if (zc > hole[0] && zc < hole[1] && j >= jh && j <= NB - jh - 1) return true; } return false; };
  const bodyOnly = (k, j) => bodySkip(k, j) || isAccentCell(k, j), accOnly = (k, j) => bodySkip(k, j) || !isAccentCell(k, j);
  emitGrid(bodyP, rings, { wrap: true, skip: bodyOnly, col: bodyCol, aux: bodyAux });
  if (S.accent) emitGrid(accentP, rings, { wrap: true, skip: accOnly, col: bodyCol, aux: bodyAux });

  // cabin
  let cabRings = null, KC = 0, NC = 0;
  const cabinInfo = {};
  if (cab) {
    const nS = cab.nS ?? 6, nT = cab.nT ?? 4, ac = 3; KC = 1 + nS + ac + nT + 1; NC = 2 * KC - 1;
    const cB = fn(cab.base), cR = fn(cab.roof), cWB = fn(cab.wBase), cWR = fn(cab.wRoof);
    const ctaper = z => { let t = 1; if (cab.Rr && z - cab.z0 < cab.Rr) t = Math.min(t, Math.pow(Math.max(0, 1 - Math.pow(1 - (z - cab.z0) / cab.Rr, cab.nr ?? 2.4)), 1 / (cab.nr ?? 2.4))); if (cab.Rf && cab.z1 - z < cab.Rf) t = Math.min(t, Math.pow(Math.max(0, 1 - Math.pow(1 - (cab.z1 - z) / cab.Rf, cab.nf ?? 2.4)), 1 / (cab.nf ?? 2.4))); return t; };
    const half = z => { const t = ctaper(z); return rpoly([[cWB(z) * t, cB(z)], [cWR(z) * t, cR(z)], [0, cR(z) + (cab.crown ?? .03)]], [cab.rr ?? .1], [nS, nT], [ac]); };
    const wins = [];
    const side = (z0, z1) => { wins.push({ z0, z1, i0: 1, i1: nS }); wins.push({ z0, z1, i0: NC - 1 - nS, i1: NC - 2 }); };
    const top = (z0, z1, m = nT) => wins.push({ z0, z1, i0: KC - 1 - m, i1: KC - 1 + m });
    if (cab.screen) top(...cab.screen); if (cab.rear) top(...cab.rear); for (const s of cab.side || []) side(s[0], s[1]); for (const s of cab.extra || []) wins.push(s); for (const s of cab.open || []) wins.push({ z0: s[0], z1: s[1], i0: s[2], i1: s[3], open: true });
    const cz = []; const c0 = cab.z0, c1 = cab.z1;
    for (const w of wins) { cz.push(w.z0, w.z1); }
    cz.push(c0, c1); for (const f of cab.fill || []) cz.push(f);
    for (let i = 0; i <= 14; i++) cz.push(c0 + (c1 - c0) * i / 14); if (cab.Rr) for (const f of [.03, .1, .22, .4, .65]) cz.push(c0 + cab.Rr * f); if (cab.Rf) for (const f of [.03, .1, .22, .4, .65]) cz.push(c1 - cab.Rf * f);
    cz.sort((a, b) => a - b); const czs = []; for (const z of cz) if (!czs.length || z - czs[czs.length - 1] > .008) czs.push(z);
    cabRings = czs.map(z => { const h = half(z), r = []; for (let i = 0; i < KC; i++) r.push([h[i][0], h[i][1], z, 0]); for (let i = KC - 2; i >= 0; i--) r.push([-h[i][0], h[i][1], z, 0]); return r; });
    const inWin = (k, j) => { const zc = (czs[k] + czs[k + 1]) / 2; for (const w of wins) if (zc > w.z0 && zc < w.z1 && j >= w.i0 && j + 1 <= w.i1) return w; return null; };
    const cabCol = p => { const c = dustCol(p, .35, 5), r = p[1] > 1 ? 1.03 : 1; return [c[0] * r, c[1] * r, c[2] * r]; };
    const cabAux = p => [0, 0, .3];
    const cabTarget = cab.accentPaint ? accentP : bodyP;
    emitGrid(cabTarget, cabRings, { wrap: false, skip: (k, j) => !!inWin(k, j), col: cabCol, aux: cabAux });
    // glass patches: inset interior vertices
    const d = cab.inset ?? .016;
    const inset = (p, w, k, j) => { const onB = k < 0; };
    const glassRings = cabRings.map(r => r.map(p => p.slice()));
    // vertex is interior if all 4 surrounding cells (k-1..k, j-1..j) are in the same window
    const vWin = (k, j) => { const a = inWin(k, j), b = k > 0 ? inWin(k - 1, j) : null, c = j > 0 ? inWin(k, j - 1) : null, e = k > 0 && j > 0 ? inWin(k - 1, j - 1) : null; return a && b && c && e && a === b && a === c && a === e; };
    const gp = cabRings.map((r, k) => r.map((p, j) => { const q = p.slice(); if (k > 0 && j > 0 && k < cabRings.length - 1 && vWin(k, j)) { const yc = (cB((p[2])) + cR(p[2])) / 2 - .25; let dx = -p[0], dy = yc - p[1]; const l = Math.hypot(dx, dy) || 1; q[0] += dx / l * d; q[1] += dy / l * d; } return q; }));
    emitGrid(glassP, gp, { wrap: false, skip: (k, j) => { const w = inWin(k, j); return !w || w.open; }, col: () => [1, 1, 1], aux: () => [0, 0, .1] });
    cabinInfo.half = half; cabinInfo.nS = nS; cabinInfo.KC = KC;
    cabinInfo.top = z => cR(z) + (cab.crown ?? .03); cabinInfo.base = cB;
    cabinInfo.wR = cWR; cabinInfo.wB = cWB; cabinInfo.roofAt = cR;
  }

  const roofH = cab ? cabinInfo.top(S.roofZ ?? 0) : 1.3;
  const D = { parts, paint: new Parts(), sideX, sideN, topY, endZ, noseYaw, roofH, rng, S };
  // helpers on detail
  D.lampRect = (x, y, w, h, end, aux, col, depth = .035, push = 0) => { const z = endZ(x, end) + end * (push), yaw = noseYaw(x, end) + (end < 0 ? Math.PI : 0); parts.box(w, h, depth, x, y, z - end * (depth * .3), col, aux, Math.min(w, h) * .3, yaw, 0, 0, 0); };
  D.lampRound = (x, y, r, end, aux, col, ringCol = CHROME) => { const z = endZ(x, end), yaw = noseYaw(x, end) + (end < 0 ? Math.PI : 0); parts.cyl(r, r, .04, x, y, z - end * .006, col, aux, Math.PI / 2, yaw, 0, 14); parts.cyl(r * 1.12, r * 1.12, .03, x, y, z - end * .017, ringCol, A.chrome, Math.PI / 2, yaw, 0, 14); };
  D.sweepNose = (end, y, h, depth, col, aux, span = .55, xs = .985, grow = 0) => { // bumper-like band round a nose
    const w = wM(end > 0 ? zmax - S.Rf : zmin + S.Rr) * xs, zE = end > 0 ? zmax : zmin, P = [], zc = (zmin + zmax) / 2;
    for (let i = 0; i <= 10; i++) { const z = zE - end * span * (1 - i / 10); P.push([w * kfun(z), y, z]); }
    for (let i = 9; i >= 0; i--) { const z = zE - end * span * (1 - i / 10); P.push([-w * kfun(z), y, z]); }
    const nn = P.map((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)]; let tx = b[0] - a[0], tz = b[2] - a[2]; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l; let nx = -tz, nz = tx; if (nx * p[0] + nz * (p[2] - zc) < 0) { nx = -nx; nz = -nz; } return [nx, 0, nz]; });
    const hh = h / 2, prof = [[-hh, -.01], [-hh, depth * .5], [-hh * .75, depth * .92], [0, depth], [hh * .75, depth * .92], [hh, depth * .5], [hh, -.01]];
    const soup = new Soup(); sweep(soup, P, nn, prof, col, aux, { closed: false }); parts.addSoup(soup);
  };
  D.sideLine = (z0, z1, y, off = .004, col = BLACK, w = .012, side = 1) => { const pts = [], nr = []; for (let i = 0; i <= 12; i++) { const z = z0 + (z1 - z0) * i / 12, x = sideX(z, y), n = sideN(z, y); pts.push([side * (x + off), y, z]); nr.push([side * n[0], n[1], 0]); } const s = new Soup(); sweep(s, pts, nr, [[-w / 2, 0], [w / 2, 0]], col, A.rubber, { closed: false }); parts.addSoup(s, 2); };
  D.seam = (z, y0, y1, col = mulb(BLACK, 1), w = .008, side = 1) => { const pts = [], nr = []; for (let i = 0; i <= 8; i++) { const y = y0 + (y1 - y0) * i / 8, x = sideX(z, y), n = sideN(z, y); pts.push([side * (x + .003), y, z]); nr.push([side * n[0], n[1], 0]); } const s = new Soup(); sweep(s, pts, nr, [[-w / 2, 0], [w / 2, 0]], col, A.rubber, { closed: false }); parts.addSoup(s, 2); };
  D.handle = (z, y, side = 1, col = CHROME, len = .13) => { const x = sideX(z, y) + .012; parts.box(.022, .024, len, side * x, y, z, col, A.chrome, .008); };
  D.mirror = (z, y, side, col) => { const x = sideX(z, y); parts.box(.1, .12, .06, side * (x + .12), y + .02, z, col ?? PLASTIC, A.plastic, .03, 0, 0, 0, 0); parts.box(.1, .028, .028, side * (x + .06), y - .02, z, PLASTIC, A.plastic, .01); };
  D.seat = (x, z, front = true, col = SEAT) => { parts.box(.46, .12, .5, x, .46, z, col, A.cloth, .05, 0, 0, 0, 0); parts.box(.46, .52, .12, x, .76, z - .24, col, A.cloth, .05, 0, -.12, 0, 0); parts.box(.2, .13, .1, x, 1.06, z - .3, col, A.cloth, .05, 0, -.1, 0, 0); };
  D.person = (x, z, seatY = .5, col = [.2, .22, .26], skin = SKIN, hair = HAIR, lean = .12, steer = true) => {
    parts.capsule(.19, .2, x, seatY + .36, z - .02, col, A.cloth, lean, 0, 0, 8); // torso
    parts.sph(.1, x, seatY + .78, z + .01, skin, A.none, .9, 1.1, .95, 8);
    parts.sph(.104, x, seatY + .81, z - .01, hair, A.cloth, .95, .8, 1, 8);
    parts.capsule(.045, .26, x - .24, seatY + .45, z + .16, col, A.cloth, 1.15, 0, .15, 5); parts.capsule(.045, .26, x + .24, seatY + .45, z + .16, col, A.cloth, 1.15, 0, -.15, 5);
    parts.capsule(.075, .3, x - .1, seatY + .12, z + .2, [.12, .12, .15], A.cloth, 1.45, 0, 0, 5); parts.capsule(.075, .3, x + .1, seatY + .12, z + .2, [.12, .12, .15], A.cloth, 1.45, 0, 0, 5);
  };
  D.wheelWell = (w) => { };
  D.glassP = glassP;
  const info = { body: bodyP, accent: accentP, glass: glassP, cabin: cabinInfo, bodyRings: rings, endZ, wM, wB, wT, yb, yT, kfun, halfB, KB, NB, zmin, zmax, stz };
  return { D, info };
}

export function finishCar(D, info, { glassTint } = {}) {
  const S = D.S;
  const bodyG = info.body.empty ? null : info.body.geometry(.95); const body = D.paint && D.paint.list.length ? mergeGeometries([bodyG, ...D.paint.list], false) : bodyG,  accent = info.accent.empty ? null : info.accent.geometry(.95);
  const glass = info.glass.empty ? null : info.glass.geometry(1.2);
  const detail = D.parts.merged();
  return { body, accent, glass, detail };
}
