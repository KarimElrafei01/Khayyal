// Rest-pose surface sculpting (muscle and face definition) and the hair-flow field used for the coat sheen.
// Frames: raw = the file's frame (z up, head toward -y); rest = (x, z, -y) * unit: Y up, Z toward the head, metres at model scale.
import * as THREE from 'three';
const V3 = THREE.Vector3, sm = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };

// BLOBS: smooth bumps along the surface normal. c centre, r radii (X,Y,Z), a metres of push (negative digs in). Mirrored across X unless m === 0.
export const BLOBS = [
  // body: chest, shoulder, forearm, haunch, gaskin, neck crest and base, croup
  { c: [.09, 1.10, .76], r: [.16, .22, .13], a: .032 }, { c: [.20, 1.15, .52], r: [.12, .26, .20], a: .020 }, { c: [.20, 1.0, .46], r: [.10, .15, .15], a: .010 },
  { c: [.24, 1.30, -.62], r: [.14, .24, .26], a: .030 }, { c: [.20, 1.05, -.42], r: [.09, .16, .14], a: .012 }, { c: [0, 1.55, -.62], r: [.12, .08, .20], a: .018, m: 0 },
  { c: [0, 1.80, .82], r: [.10, .26, .30], a: .040, m: 0 }, { c: [0, 1.62, .92], r: [.10, .14, .20], a: .018, m: 0 }, { c: [.12, 1.50, .62], r: [.12, .25, .20], a: .022 }, { c: [.08, 1.62, .75], r: [.08, .18, .30], a: .012 },
  // front legs (x .178, z .585): forearm muscle, knee, flat cannon with tendon behind it, fetlock, slim pastern
  { c: [.178, .84, .60], r: [.08, .14, .07], a: .020 }, { c: [.178, .60, .60], r: [.06, .07, .07], a: .026 }, { c: [.178, .36, .585], r: [.07, .14, .07], a: -.011 },
  { c: [.178, .40, .52], r: [.04, .16, .028], a: .017 }, { c: [.178, .19, .58], r: [.06, .05, .07], a: .028 }, { c: [.178, .11, .60], r: [.06, .035, .06], a: -.010 },
  // hind legs (x .188, z -.80): gaskin muscle, point of the hock, cannon, rear tendon, fetlock, pastern
  { c: [.18, .85, -.68], r: [.08, .18, .10], a: .022 }, { c: [.18, .58, -.87], r: [.06, .08, .06], a: .032 }, { c: [.18, .58, -.70], r: [.06, .07, .06], a: .012 },
  { c: [.188, .34, -.80], r: [.07, .14, .07], a: -.011 }, { c: [.188, .38, -.87], r: [.04, .16, .03], a: .017 }, { c: [.19, .19, -.81], r: [.06, .05, .07], a: .028 }, { c: [.19, .11, -.80], r: [.06, .035, .06], a: -.010 },
  // head: cheek and jaw, brow, dish of the face, nostrils, hollow at the throat
  { c: [.12, 1.70, 1.20], r: [.07, .15, .12], a: .010 }, { c: [.12, 1.90, 1.31], r: [.05, .04, .06], a: .010 }, { c: [0, 1.80, 1.37], r: [.09, .07, .09], a: -.010, m: 0 },
  { c: [.05, 1.64, 1.55], r: [.02, .025, .03], a: -.014 }, { c: [0, 1.62, 1.12], r: [.07, .06, .06], a: -.012, m: 0 }, { c: [.11, 1.80, 1.32], r: [.04, .05, .05], a: -.007 },
];

export function sculpt(pos, ch, F, sc) {
  const n = pos.length / 3, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(F); g.computeVertexNormals(); const nr = g.attributes.normal.array, u = sc.unit;
  // displace along the normal
  const d = new Float32Array(n);
  for (const b of BLOBS) for (const mir of b.m === 0 ? [1] : [1, -1]) { const cx = b.c[0] * mir; for (let i = 0; i < n; i++) { const r = sc.rest(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]), dx = (r[0] - cx) / b.r[0], dy = (r[1] - b.c[1]) / b.r[1], dz = (r[2] - b.c[2]) / b.r[2], q = dx * dx + dy * dy + dz * dz; if (q < 9) d[i] += b.a * Math.exp(-q * 1.2); } }
  for (let i = 0; i < n; i++) if (d[i]) for (let c = 0; c < 3; c++) pos[i * 3 + c] += nr[i * 3 + c] * d[i] / u;
  // muzzle: narrower and shallower toward the nose, a finer Arab profile
  for (let i = 0; i < n; i++) { const r = sc.rest(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]); if (r[2] < 1.25 || r[1] < 1.42 || r[1] > 2.0) continue; const t = sm(1.28, 1.56, r[2]); r[0] *= 1 - .24 * t; r[1] = 1.64 + (r[1] - 1.64) * (1 - .14 * t); pos.set(sc.raw(r[0], r[1], r[2]), i * 3); }
  // landmarks from the eye vertices: centre and outward axis of each eyeball, its in-plane axes and size
  g.computeVertexNormals(); const nr2 = g.attributes.normal.array;
  const eye = [{ c: new V3(), a: new V3(), k: 0 }, { c: new V3(), a: new V3(), k: 0 }];
  for (let i = 0; i < n; i++) if (ch[i * 4 + 2] > .9) { const r = sc.rest(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]), e = eye[r[0] > 0 ? 0 : 1], rn = sc.rest(nr2[i * 3], nr2[i * 3 + 1], nr2[i * 3 + 2]); e.c.add(new V3(...r)); e.a.add(new V3(...rn)); e.k++; }
  for (const e of eye) { if (e.k) { e.c.divideScalar(e.k); e.a.normalize(); } e.u = new V3(0, -.35, .94); e.u.addScaledVector(e.a, -e.u.dot(e.a)).normalize(); e.v = new V3().crossVectors(e.a, e.u).normalize(); e.e = [0, 0]; }
  for (let i = 0; i < n; i++) if (ch[i * 4 + 2] > .9) { const r = new V3(...sc.rest(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2])), e = eye[r.x > 0 ? 0 : 1], dd = r.sub(e.c); e.e[0] = Math.max(e.e[0], Math.abs(dd.dot(e.u))); e.e[1] = Math.max(e.e[1], Math.abs(dd.dot(e.v))); }
  return { uniforms: { eyeC: { value: eye.map(e => e.c) }, eyeU: { value: eye.map(e => e.u) }, eyeV: { value: eye.map(e => e.v) }, eyeE: { value: eye.map(e => new THREE.Vector2(e.e[0] * 1.05, e.e[1] * 1.05)) } }, eye, debug: { eye: eye.map(e => [...e.c.toArray(), ...e.a.toArray(), ...e.e].map(v => +v.toFixed(3))) } };
}

// The direction the coat lies in, per vertex, in the raw frame: toward the tail on the body, down on the legs, down the neck toward the withers,
// toward the muzzle on the face; then flattened onto the surface.
const WHORLS = [[.09, .98, .60, .07], [.02, 1.84, 1.27, .05]];
export function flowField(rp, nr, sc, out, nSkin, F) {
  const n = rp.length / 3, t = new V3(), N = new V3(), cr = new V3(), sm = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  for (let i = 0; i < n; i++) {
    const X = rp[i * 3], Y = rp[i * 3 + 1], Z = rp[i * 3 + 2];
    const leg = sm(1.05, .75, Y), neck = sm(.5, .85, Z) * sm(1.0, 1.6, Y), head = sm(1.05, 1.25, Z) * sm(1.5, 1.75, Y);
    t.set(0, -.18, -1); t.lerp(N.set(0, -1, -.1), leg); t.lerp(N.set(0, -.74, -.67), neck); t.lerp(N.set(0, -.7, .7), head); t.normalize();
    const [nx, ny, nz] = sc.rest(nr[i * 3], nr[i * 3 + 1], nr[i * 3 + 2]); N.set(nx, ny, nz); t.addScaledVector(N, -t.dot(N)); if (t.lengthSq() < 1e-4) t.set(0, -1, 0); t.normalize();
    // whorls: the hair circles a centre on the flank, the chest and the forehead
    for (const [cx, cy, cz, r] of WHORLS) for (const m of [1, -1]) { const dx = X - cx * m, dy = Y - cy, dz = Z - cz, d2 = dx * dx + dy * dy + dz * dz, w = Math.exp(-d2 / (r * r)); if (w < .02) continue; cr.set(dx, dy, dz).cross(N).multiplyScalar(-m); if (cr.lengthSq() > 1e-8) { cr.normalize(); t.lerp(cr, Math.min(1, w * 1.2)); } }
    t.addScaledVector(N, -t.dot(N)); if (t.lengthSq() < 1e-4) t.set(0, -1, 0); t.normalize();
    out.set(sc.raw(t.x, t.y, t.z), i * 3);
  }
  // smooth the field over the mesh so the whorls swirl gently instead of changing from triangle to triangle
  if (F) { const nb = Array.from({ length: n }, () => []); for (let f = 0; f < F.length; f += 3) for (let k = 0; k < 3; k++) { const a = F[f + k], b = F[f + (k + 1) % 3]; if (a < n && b < n) { nb[a].push(b); nb[b].push(a); } }
    const tmp = new Float32Array(out.length), v = new V3(), w = new V3();
    for (let it = 0; it < 8; it++) { tmp.set(out); for (let i = 0; i < n; i++) { const L = nb[i]; if (!L.length) continue; v.set(tmp[i * 3] * 2, tmp[i * 3 + 1] * 2, tmp[i * 3 + 2] * 2); for (const k of L) { v.x += tmp[k * 3]; v.y += tmp[k * 3 + 1]; v.z += tmp[k * 3 + 2]; } const [nx, ny, nz] = sc.rest(nr[i * 3], nr[i * 3 + 1], nr[i * 3 + 2]); const r = sc.rest(v.x, v.y, v.z); w.set(r[0], r[1], r[2]); N.set(nx, ny, nz); w.addScaledVector(N, -w.dot(N)); if (w.lengthSq() < 1e-8) continue; w.normalize(); out.set(sc.raw(w.x, w.y, w.z), i * 3); } } }
}

// Veins of light: branching lines that follow anatomy, thick (about 7 mm) where they leave the heart and thinning to 1 mm. Each line is a list of [x, y, z, width] in the rest frame
// for one side (mirrored in the shader). The points are snapped to the skin at load time.
export const VEINS = [
  [[.14, 1.62, 1.16, .006], [.13, 1.60, 1.26, .005], [.10, 1.58, 1.36, .003], [.07, 1.57, 1.46, .0015]],                        // jaw
  [[.14, 1.60, 1.14, .008], [.17, 1.50, .98, .007], [.19, 1.38, .82, .006], [.18, 1.22, .70, .005], [.14, 1.08, .62, .003]],  // jugular groove
  [[.19, 1.38, .82, .004], [.24, 1.30, .66, .003], [.27, 1.20, .55, .0015]],                                                   // branch
  [[.15, 1.56, .55, .006], [.24, 1.40, .50, .006], [.26, 1.22, .50, .005], [.22, 1.06, .58, .003]],                            // shoulder blade
  [[.24, 1.40, .50, .004], [.27, 1.34, .38, .003], [.28, 1.26, .28, .0015]],                                                   // to the ribs
  [[.17, 1.03, .62, .005], [.15, .88, .64, .004], [.13, .74, .62, .003], [.11, .58, .62, .0015]],                              // forearm
  [[.15, .88, .64, .003], [.14, .80, .55, .002], [.12, .70, .54, .001]],                                                       // branch
  [[.29, 1.43, .08, .004], [.33, 1.31, .13, .003], [.33, 1.17, .22, .0025], [.29, 1.03, .30, .0018], [.24, .94, .33, .0012]],                            // ribs
  [[.29, 1.42, -.14, .004], [.33, 1.30, -.10, .003], [.33, 1.15, -.02, .0025], [.29, 1.02, .06, .0018], [.24, .94, .10, .0012]],
  [[.28, 1.40, -.36, .0035], [.32, 1.27, -.32, .0025], [.31, 1.12, -.24, .002], [.27, 1.00, -.18, .0012]],
  [[.16, 1.50, -.70, .006], [.26, 1.32, -.80, .006], [.30, 1.16, -.72, .005], [.24, 1.00, -.56, .004]],                        // gluteal to the stifle
  [[.30, 1.16, -.72, .003], [.27, 1.20, -.45, .002], [.26, 1.14, -.30, .0012]],                                                // branch
  [[.22, .95, -.60, .004], [.17, .78, -.78, .004], [.13, .60, -.88, .003], [.12, .50, -.90, .002], [.10, .30, -.88, .0012]],   // gaskin and hock
];
export function snapVeins(rp, nSkin, out) {
  let n = 0;
  for (const L of VEINS) for (let k = 0; k < L.length; k++) {
    const [x, y, z, w] = L[k], best = [];
    for (let i = 0; i < nSkin; i++) { const X = rp[i * 3]; if (X < .03) continue; const dx = X - x, dy = rp[i * 3 + 1] - y, dz = rp[i * 3 + 2] - z, d = dx * dx + dy * dy + dz * dz; if (best.length < 4 || d < best[best.length - 1][0]) { best.push([d, i]); best.sort((a, b) => a[0] - b[0]); if (best.length > 4) best.pop(); } }
    let sx = 0, sy = 0, sz = 0; for (const [, i] of best) { sx += rp[i * 3]; sy += rp[i * 3 + 1]; sz += rp[i * 3 + 2]; }
    out[n++].set(sx / best.length, sy / best.length, sz / best.length, k === L.length - 1 ? -w : w);
  }
  return n;
}
