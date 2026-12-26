// Surface fitting for horse gear. Everything here works in the horse's rest frame (y up, +z to the head, its left side +x).
// A "chart" is a grid of rays cast onto the skin; flat Sculta panels are wrapped onto it at true size, and every vertex
// gets the skin weights of the surface under it.
import * as THREE from 'three';
const V = THREE.Vector3, J = 50;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), lerp = (a, b, t) => a + (b - a) * t;

export function fit(skin, info) {
  const g = skin.geometry, rp = g.attributes.rp.array, si = g.attributes.skinIndex.array, sw = g.attributes.skinWeight.array, F = g.index.array, ch = g.attributes.ch.array, names = skin.skeleton.bones.map(b => b.name.replace(/[.]/g, ''));
  const unit = info.dbg.unit, n = rp.length / 3;
  const nrm = new Float32Array(n * 3); { const a = new V(), b = new V(), c = new V(), e = new V(), f = new V(); for (let i = 0; i < F.length; i += 3) { a.fromArray(rp, F[i] * 3); b.fromArray(rp, F[i + 1] * 3); c.fromArray(rp, F[i + 2] * 3); e.subVectors(b, a).cross(f.subVectors(c, a)); for (let k = 0; k < 3; k++) { const j = F[i + k] * 3; nrm[j] += e.x; nrm[j + 1] += e.y; nrm[j + 2] += e.z; } } }
  const dom = new Array(n); for (let i = 0; i < n; i++) { let b = 0; for (let c = 1; c < 4; c++) if (sw[i * 4 + c] > sw[i * 4 + b]) b = c; dom[i] = names[si[i * 4 + b]]; }
  // world size of one rest metre, and the seat position along the body (same rule as horse2.js)
  let z0 = 1e9, z1 = -1e9, lo = 1e9, hi = -1e9; const used = new Uint8Array(n); for (const i of F) used[i] = 1;
  for (let i = 0; i < n; i++) if (used[i]) { lo = Math.min(lo, rp[i * 3 + 2]); hi = Math.max(hi, rp[i * 3 + 2]); if (ch[i * 4] > .5) { z0 = Math.min(z0, rp[i * 3 + 2]); z1 = Math.max(z1, rp[i * 3 + 2]); } }
  const scale = info.size[2] / (hi - lo), sz = z0 + (z1 - z0) * .66;

  // triangles of the bones a region is made of
  const region = (re, keep) => { const out = []; for (let i = 0; i < F.length; i += 3) { const a = F[i], b = F[i + 1], c = F[i + 2]; if (!re.test(dom[a])) continue; if (keep && !keep(rp[a * 3], rp[a * 3 + 1], rp[a * 3 + 2])) continue; out.push(a, b, c); } return out; };
  const REG = {
    head: region(/^(Head|Neck3)$/),
    neck: region(/^(Neck\d|Head|Torso3)$/),
    trunk: region(/^(Back$|Torso|Neck1|Neck2|BackShoulder|BackLeg|BackUpperLeg|FrontShoulder|FrontUpperLeg)/, (x, y) => y > .84),
    legFL: region(/^(Front(Lower|Upper)LegL|IKFrontLegL|FFL)$/), legFR: region(/^(Front(Lower|Upper)LegR|IKFrontLegR|FFR)$/),
    legBL: region(/^(Back(Lower|Upper)LegL|IKBackLegL|FFBL)$/), legBR: region(/^(Back(Lower|Upper)LegR|IKBackLegR|FFBR)$/),
  };

  // a bounding ball per triangle, so most are thrown out before the exact test
  const balls = new WeakMap(), ballsOf = tris => { let B = balls.get(tris); if (B) return B; B = new Float32Array(tris.length / 3 * 4); for (let i = 0; i < tris.length; i += 3) { const k = i / 3 * 4, v = [tris[i] * 3, tris[i + 1] * 3, tris[i + 2] * 3]; for (let c = 0; c < 3; c++) B[k + c] = (rp[v[0] + c] + rp[v[1] + c] + rp[v[2] + c]) / 3; let r = 0; for (const a of v) r = Math.max(r, (rp[a] - B[k]) ** 2 + (rp[a + 1] - B[k + 1]) ** 2 + (rp[a + 2] - B[k + 2]) ** 2); B[k + 3] = r * 1.02; } balls.set(tris, B); return B; };
  // the farthest hit of a ray among a region's triangles
  const cast = (tris, o, d) => { const B = ballsOf(tris), dd = d.x * d.x + d.y * d.y + d.z * d.z; let best = -1, bt = 0, bu = 0, bv = 0; for (let i = 0, k = 0; i < tris.length; i += 3, k += 4) { const mx = B[k] - o.x, my = B[k + 1] - o.y, mz = B[k + 2] - o.z, md = mx * d.x + my * d.y + mz * d.z; if (mx * mx + my * my + mz * mz - md * md / dd > B[k + 3]) continue; const a = tris[i] * 3, b = tris[i + 1] * 3, c = tris[i + 2] * 3, e1x = rp[b] - rp[a], e1y = rp[b + 1] - rp[a + 1], e1z = rp[b + 2] - rp[a + 2], e2x = rp[c] - rp[a], e2y = rp[c + 1] - rp[a + 1], e2z = rp[c + 2] - rp[a + 2], px = d.y * e2z - d.z * e2y, py = d.z * e2x - d.x * e2z, pz = d.x * e2y - d.y * e2x, det = e1x * px + e1y * py + e1z * pz; if (det > -1e-12 && det < 1e-12) continue; const tx = o.x - rp[a], ty = o.y - rp[a + 1], tz = o.z - rp[a + 2], u = (tx * px + ty * py + tz * pz) / det; if (u < -1e-4 || u > 1.0001) continue; const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x, v = (d.x * qx + d.y * qy + d.z * qz) / det; if (v < -1e-4 || u + v > 1.0002) continue; const t = (e2x * qx + e2y * qy + e2z * qz) / det; if (t > bt) { bt = t; best = i; bu = u; bv = v; } } return best < 0 ? null : { t: bt, i: best, u: bu, v: bv }; };
  const weigh = (W, idx, k) => { for (let c = 0; c < 4; c++) W[si[idx * 4 + c]] += sw[idx * 4 + c] * k; };

  // chart(na, nb, (a, b) => { o, d }, region): a runs "down" the panel (model +y), b across it (model +x); b = .5 is the middle
  function chart(na, nb, ray, tris, { smooth = 3 } = {}) {
    const O = [], D = [], T = new Float32Array(na * nb).fill(-1), W = [];
    for (let i = 0; i < na; i++) for (let j = 0; j < nb; j++) { const k = i * nb + j, r = ray(i / (na - 1), j / (nb - 1)), h = cast(tris, r.o, r.d); O.push(r.o); D.push(r.d); const w = new Float32Array(J); if (h) { T[k] = h.t; weigh(w, tris[h.i], 1 - h.u - h.v); weigh(w, tris[h.i + 1], h.u); weigh(w, tris[h.i + 2], h.v); } W.push(w); }
    const nbs = (i, j) => [[i - 1, j], [i + 1, j], [i, j - 1], [i, j + 1]].filter(([a, b]) => a >= 0 && a < na && b >= 0 && b < nb).map(([a, b]) => a * nb + b);
    for (let it = 0; it < na + nb; it++) { let left = 0; const add = []; for (let i = 0; i < na; i++) for (let j = 0; j < nb; j++) { const k = i * nb + j; if (T[k] >= 0) continue; const s = nbs(i, j).filter(q => T[q] >= 0); if (!s.length) { left++; continue; } add.push([k, s]); } for (const [k, s] of add) { T[k] = s.reduce((a, q) => a + T[q], 0) / s.length; W[k].set(W[s[0]]); } if (!left && !add.length) break; }
    // median removes stray hits, then the surface is relaxed outward only, so nothing ever dips into the skin
    { const B = T.slice(); for (let i = 1; i < na - 1; i++) for (let j = 1; j < nb - 1; j++) { const s = []; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) s.push(B[(i + a) * nb + j + b]); s.sort((x, y) => x - y); if (Math.abs(B[i * nb + j] - s[4]) > .05) T[i * nb + j] = s[4]; } }
    for (let it = 0; it < smooth; it++) { const B = T.slice(); for (let i = 0; i < na; i++) for (let j = 0; j < nb; j++) { const s = nbs(i, j); T[i * nb + j] = Math.max(B[i * nb + j], s.reduce((a, q) => a + B[q], 0) / s.length); } }
    const P = []; for (let k = 0; k < na * nb; k++) P.push(D[k].clone().multiplyScalar(T[k]).add(O[k]));
    const N = []; for (let i = 0; i < na; i++) for (let j = 0; j < nb; j++) { const k = i * nb + j, da = P[Math.min(na - 1, i + 1) * nb + j].clone().sub(P[Math.max(0, i - 1) * nb + j]), db = P[i * nb + Math.min(nb - 1, j + 1)].clone().sub(P[i * nb + Math.max(0, j - 1)]), nn = da.cross(db).normalize(); if (nn.dot(D[k]) < 0) nn.negate(); if (nn.lengthSq() < .5) nn.copy(D[k]); N.push(nn); }
    // metric coordinates: metres down the middle column, and metres across each row from the middle
    const jc = (nb - 1) / 2, mid = i => P[i * nb + Math.floor(jc)].clone().lerp(P[i * nb + Math.ceil(jc)], jc % 1);
    const A = [0]; for (let i = 1; i < na; i++) A.push(A[i - 1] + mid(i).distanceTo(mid(i - 1)));
    const C = []; for (let i = 0; i < na; i++) { const c = [0]; for (let j = 1; j < nb; j++) c.push(c[j - 1] + P[i * nb + j].distanceTo(P[i * nb + j - 1])); const m = lerp(c[Math.floor(jc)], c[Math.ceil(jc)], jc % 1); C.push(c.map(v => v - m)); }
    const inv = (arr, v) => { let k = 0; while (k < arr.length - 2 && arr[k + 1] < v) k++; return k + (v - arr[k]) / ((arr[k + 1] - arr[k]) || 1e-6); };
    // bilinear sample at fractional grid position; beyond the edges it carries on along the tangent
    const grid = (fi, fj) => { const ci = clamp(fi, 0, na - 1), cj = clamp(fj, 0, nb - 1), i = Math.min(na - 2, Math.floor(ci)), j = Math.min(nb - 2, Math.floor(cj)), u = ci - i, v = cj - j, k = i * nb + j, q = [[k, (1 - u) * (1 - v)], [k + 1, (1 - u) * v], [k + nb, u * (1 - v)], [k + nb + 1, u * v]];
      const p = new V(), nn = new V(), w = new Float32Array(J); for (const [a, f] of q) { p.addScaledVector(P[a], f); nn.addScaledVector(N[a], f); for (let b = 0; b < J; b++) w[b] += W[a][b] * f; }
      const tb = P[k + 1].clone().sub(P[k]).lerp(P[k + nb + 1].clone().sub(P[k + nb]), u), ta = P[k + nb].clone().sub(P[k]).lerp(P[k + nb + 1].clone().sub(P[k + 1]), v);
      if (fi !== ci) p.addScaledVector(ta, fi - ci); if (fj !== cj) p.addScaledVector(tb, fj - cj);
      return { p, n: nn.normalize(), ta: ta.normalize(), tb: tb.normalize(), w }; };
    const at = (a, b) => grid(a * (na - 1), b * (nb - 1));
    const metric = (y, x) => { const fi = inv(A, y), i = clamp(Math.floor(fi), 0, na - 2), t = clamp(fi - i, 0, 1), row = C[i].map((v, j) => lerp(v, C[i + 1][j], t)); return grid(fi, inv(row, x)); };
    // metres down and across of a fractional position
    const coords = (a, b) => { const i = Math.min(na - 2, Math.floor(a * (na - 1))), t = a * (na - 1) - i, j = Math.min(nb - 2, Math.floor(b * (nb - 1))), u = b * (nb - 1) - j; return [lerp(A[i], A[i + 1], t), lerp(lerp(C[i][j], C[i][j + 1], u), lerp(C[i + 1][j], C[i + 1][j + 1], u), t)]; };
    return { at, metric, coords, len: A[na - 1], width: a => { const i = Math.round(clamp(a, 0, 1) * (na - 1)); return C[i][nb - 1] - C[i][0]; }, na, nb };
  }

  // split long edges so a flat panel can bend round the surface
  function fine(geo, max) {
    const src = geo.index ? geo.toNonIndexed() : geo, p = src.attributes.position.array, nn = src.attributes.normal.array, P = [], N = [];
    const tri = (v, m, depth) => { const d = [0, 1, 2].map(k => Math.hypot(v[k][0] - v[(k + 1) % 3][0], v[k][1] - v[(k + 1) % 3][1], v[k][2] - v[(k + 1) % 3][2])), k = d[0] >= d[1] && d[0] >= d[2] ? 0 : d[1] >= d[2] ? 1 : 2; if (d[k] <= max || depth > 8) { for (let i = 0; i < 3; i++) { P.push(...v[i]); N.push(...m[i]); } return; } const a = k, b = (k + 1) % 3, c = (k + 2) % 3, q = [0, 1, 2].map(i => (v[a][i] + v[b][i]) / 2), r = [0, 1, 2].map(i => (m[a][i] + m[b][i]) / 2), l = Math.hypot(...r) || 1; const rn = r.map(x => x / l); tri([v[a], q, v[c]], [m[a], rn, m[c]], depth + 1); tri([q, v[b], v[c]], [rn, m[b], m[c]], depth + 1); };
    for (let i = 0; i < p.length; i += 9) tri([0, 3, 6].map(o => [p[i + o], p[i + o + 1], p[i + o + 2]]), [0, 3, 6].map(o => [nn[i + o], nn[i + o + 1], nn[i + o + 2]]), 0);
    return { p: P, n: N };
  }

  // collects pieces by material and turns them into skinned geometry in the horse file's own frame
  const flat = new WeakMap(), tops = new WeakMap();
  function bag() {
    const B = new Map();
    const get = (key, shadow) => { let b = B.get(key + (shadow ? '!' : '')); if (!b) B.set(key + (shadow ? '!' : ''), b = { key, shadow, P: [], N: [], UV: [], SI: [], SW: [] }); return b; };
    const skinOf = w => { let k = tops.get(w); if (k) return k; const top = []; for (let i = 0; i < J; i++) if (w[i] > 1e-3) top.push([i, w[i]]); top.sort((a, c) => c[1] - a[1]); const s = top.slice(0, 4).reduce((a, x) => a + x[1], 0) || 1; k = [0, 1, 2, 3].map(c => [top[c]?.[0] || 0, (top[c]?.[1] || 0) / s]); tops.set(w, k); return k; };
    const push = (b, p, nn, uv, w) => { b.P.push(p.x, p.y, p.z); b.N.push(nn.x, nn.y, nn.z); b.UV.push(uv[0], uv[1]); for (const [i, v] of skinOf(w)) { b.SI.push(i); b.SW.push(v); } };
    const api = {
      // a whole Sculta part wrapped on a chart. map(x, y) -> [metres down, metres across]; lift above the skin; zk scales the relief
      wrap(part, ch, { map = (x, y) => [y, x], lift = .016, zk = 1, mats = {}, max = .034, shadow = true } = {}) {
        for (const { mat, geo } of part) { const f = fine(geo, max), b = get(mats[mat] || mat, shadow);
          const put = i => { const x = f.p[i], y = -f.p[i + 2], z = f.p[i + 1], [a, c] = map(x, y), s = ch.metric(a, c), tx = s.tb, N = s.n, ty = s.ta.clone().addScaledVector(N, -s.ta.dot(N)).normalize(), nn = tx.clone().multiplyScalar(f.n[i]).addScaledVector(ty, -f.n[i + 2]).addScaledVector(N, f.n[i + 1]).normalize(); push(b, s.p.clone().addScaledVector(N, lift + z * zk), nn, [x * 8, y * 8], s.w); };
          const m = map(0, .1), s = ch.metric(m[0], m[1]), flip = s.tb.clone().cross(s.ta).dot(s.n) < 0;
          for (let i = 0; i < f.p.length; i += 9) { put(i); put(i + (flip ? 6 : 3)); put(i + (flip ? 3 : 6)); } }
      },
      // a rigid part: placed with a rest-frame matrix, moving with the weights of one surface sample
      rigid(part, matrix, w, { mats = {}, shadow = true, bend, uvOf } = {}) {
        const nm = new THREE.Matrix3().getNormalMatrix(matrix), det = matrix.determinant(), p = new V(), q = new V();
        for (const { mat, geo } of part) { let src = flat.get(geo); if (!src) flat.set(geo, src = geo.index ? geo.toNonIndexed() : geo); const pa = src.attributes.position, na = src.attributes.normal, b = get(mats[mat] || mat, shadow);
          const put = i => { p.fromBufferAttribute(pa, i); const uv = uvOf ? uvOf(p) : [(p.x + p.z) * 8, p.y * 8]; if (bend) bend(p); push(b, p.applyMatrix4(matrix), q.fromBufferAttribute(na, i).applyMatrix3(nm).normalize(), uv, w); };
          for (let i = 0; i < pa.count; i += 3) { put(i); put(i + (det < 0 ? 2 : 1)); put(i + (det < 0 ? 1 : 2)); } }
      },
      // a sheet draped on a chart over a-range and b-range, lifted above the skin; keep(a, b) cuts its outline
      drape(ch, mat, { a = [0, 1], b = [0, 1], na = 30, nb = 40, lift = () => .02, keep, shadow = true, uv = (u, v) => [v, u] } = {}) {
        const out = get(mat, shadow), S = [];
        for (let i = 0; i < na; i++) for (let j = 0; j < nb; j++) { const u = i / (na - 1), v = j / (nb - 1), aa = lerp(a[0], a[1], u), br = typeof b === 'function' ? b(aa) : b, bb = lerp(br[0], br[1], v), s = ch.at(aa, bb); s.q = s.p.clone().addScaledVector(s.n, lift(aa, bb, s.p)); s.uv = uv(u, v); S.push(s); }
        const m = S[Math.floor(na / 2) * nb + Math.floor(nb / 2)], right = S[Math.floor(na / 2) * nb + Math.floor(nb / 2) + 1].p.clone().sub(m.p), down = S[(Math.floor(na / 2) + 1) * nb + Math.floor(nb / 2)].p.clone().sub(m.p), flip = down.cross(right).dot(m.n) < 0;
        const put = s => push(out, s.q, s.n, s.uv, s.w);
        for (let i = 0; i < na - 1; i++) for (let j = 0; j < nb - 1; j++) { if (keep && !keep((i + .5) / (na - 1), (j + .5) / (nb - 1))) continue; const p = S[i * nb + j], q = S[(i + 1) * nb + j], r = S[i * nb + j + 1], t = S[(i + 1) * nb + j + 1]; for (const s of flip ? [p, r, q, r, t, q] : [p, q, r, r, q, t]) put(s); }
        return S;
      },
      // a round cord or piping along surface samples [{ q, n, w }]
      cord(path, r, mat, { seg = 5, loop = false, shadow = false, bead = false } = {}) {
        const b = get(mat, shadow), R = [], m = path.length;
        for (let k = 0; k < m; k++) { const s = path[k], t = path[loop ? (k + 1) % m : Math.min(m - 1, k + 1)].q.clone().sub(path[loop ? (k + m - 1) % m : Math.max(0, k - 1)].q).normalize(), e = new V().crossVectors(t, s.n).normalize(), f = new V().crossVectors(e, t).normalize(), row = []; for (let j = 0; j < seg; j++) { const an = j / seg * Math.PI * 2, nn = e.clone().multiplyScalar(Math.cos(an)).addScaledVector(f, Math.sin(an)); row.push({ p: s.q.clone().addScaledVector(nn, bead && k % 2 === 0 ? r * .45 : r), n: nn, uv: [k * .2, j / seg], w: s.w }); } R.push(row); }
        for (let k = 0; k < (loop ? m : m - 1); k++) for (let j = 0; j < seg; j++) { const A = R[k][j], B2 = R[(k + 1) % m][j], C = R[k][(j + 1) % seg], D2 = R[(k + 1) % m][(j + 1) % seg]; for (const s of [A, C, B2, C, D2, B2]) push(b, s.p, s.n, s.uv, s.w); }
      },
      merge() {
        const out = [];
        for (const b of B.values()) { const rpA = new Float32Array(b.P), rnA = new Float32Array(b.N), m = rpA.length / 3, pos = new Float32Array(m * 3), nor = new Float32Array(m * 3);
          for (let i = 0; i < m * 3; i += 3) { pos[i] = rpA[i] / unit; pos[i + 1] = -rpA[i + 2] / unit; pos[i + 2] = rpA[i + 1] / unit; nor[i] = rnA[i]; nor[i + 1] = -rnA[i + 2]; nor[i + 2] = rnA[i + 1]; }
          const G = new THREE.BufferGeometry(), A = (k, a, s) => G.setAttribute(k, new THREE.BufferAttribute(a, s));
          A('position', pos, 3); A('normal', nor, 3); A('rp', rpA, 3); A('rn', rnA, 3); A('uv', new Float32Array(b.UV), 2); A('skinIndex', new Uint16Array(b.SI), 4); A('skinWeight', new Float32Array(b.SW), 4);
          out.push([b.key, G, b.shadow]); }
        return out;
      },
    };
    return api;
  }

  // frames: x across, y "up the piece", z out of the surface
  const frame = (p, z, up, s = 1) => { const Z = z.clone().normalize(), Y = up.clone().addScaledVector(Z, -up.dot(Z)).normalize(), X = new V().crossVectors(Y, Z); return new THREE.Matrix4().makeBasis(X, Y, Z).scale(new V(s, s, s)).setPosition(p); };

  // the standard charts of this horse
  const cache = {}, memo = (k, f) => cache[k] ||= f();
  const charts = {
    // face: from the poll down to the nose; a: along the head, b: round it (.5 = the front line)
    face: () => memo('face', () => { const A = new V(0, 1.815, 1.135), B = new V(0, 1.605, 1.485), ax = B.clone().sub(A).normalize(), up = new V(0, -ax.z, ax.y); if (up.y < 0) up.negate(); const X = new V(1, 0, 0);
      return chart(36, 49, (a, b) => { const th = (b - .5) * 4.4; return { o: A.clone().lerp(B, a), d: up.clone().multiplyScalar(Math.cos(th)).addScaledVector(X, Math.sin(th)) }; }, REG.head, { smooth: 2 }); }),
    // barrel and quarters: a from the shoulders (0) back to the tail (1), b from the right flank (0) over the back to the left (1)
    barrel: () => memo('barrel', () => chart(44, 57, (a, b) => { const th = (b - .5) * 5.0, z = lerp(.62, -.80, a); return { o: new V(0, 1.22, z), d: new V(Math.sin(th), Math.cos(th), 0) }; }, REG.trunk, { smooth: 4 })),
    // chest: a from the base of the neck (0) down (1), b round the front from right to left
    chest: () => memo('chest', () => chart(22, 49, (a, b) => { const ph = (b - .5) * 4.0; return { o: new V(0, lerp(1.46, 1.00, a), .36), d: new V(Math.sin(ph), 0, Math.cos(ph)) }; }, REG.trunk, { smooth: 4 })),
    // neck: a from below the ears (0) to the withers (1), b round the neck with .5 on the crest
    neck: () => memo('neck', () => { const A = new V(0, 1.77, 1.04), B = new V(0, 1.36, .70), ax = B.clone().sub(A).normalize(), up = new V(0, -ax.z, ax.y); if (up.y < 0) up.negate(); const X = new V(1, 0, 0);
      return chart(24, 45, (a, b) => { const th = (b - .5) * 5.2; return { o: A.clone().lerp(B, a), d: up.clone().multiplyScalar(Math.cos(th)).addScaledVector(X, Math.sin(th)) }; }, REG.neck, { smooth: 3 }); }),
    // a leg below the knee or hock: a from the top (0) down, b round it with .5 at the front
    leg: k => memo('leg' + k, () => { const tris = REG['leg' + k], front = k[0] === 'F', top = .60, bot = .10, rows = [];
      for (let y = top; y >= bot - .03; y -= .025) { let x = 0, z = 0, m = 0, x0 = 1e9, x1 = -1e9, a = 1e9, b = -1e9; for (const i of tris) { if (Math.abs(rp[i * 3 + 1] - y) > .03) continue; x0 = Math.min(x0, rp[i * 3]); x1 = Math.max(x1, rp[i * 3]); a = Math.min(a, rp[i * 3 + 2]); b = Math.max(b, rp[i * 3 + 2]); m++; } if (m) rows.push({ y, x: (x0 + x1) / 2, z: (a + b) / 2 }); }
      const mid = y => { let i = 0; while (i < rows.length - 2 && rows[i + 1].y > y) i++; const A = rows[i], B = rows[i + 1], t = clamp((A.y - y) / (A.y - B.y || 1), 0, 1); return new V(lerp(A.x, B.x, t), y, lerp(A.z, B.z, t)); };
      return chart(28, 41, (a, b) => { const th = (b - .5) * Math.PI * 2; return { o: mid(lerp(top, bot, a)), d: new V(Math.sin(th), 0, Math.cos(th)) }; }, tris, { smooth: 2 }); }),
  };
  return { bag, charts, frame, scale, sz, lerp, clamp, eye: s => new V(s * .111, 1.852, 1.307), eyeN: s => new V(s * .657, -.2, .571).normalize() };
}
