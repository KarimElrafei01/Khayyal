// UP Mart: the goods on the shelves. Real Egyptian products; the artwork is the genuine front of each pack (sources in work/bridge/mart/goods/SOURCES.md).
// One material, one atlas. fill() draws two meshes: full shapes for the units near the camera, plain ones for the rest; hidden units are not drawn.
import * as THREE from 'three';
import { ATLAS, ITEMS } from '../parts/mart/goods-data.js';

const ORDER = Object.keys(ITEMS);
export const GOODS = ORDER.map(id => { const t = ITEMS[id], round = ROUND(t.shape); return { id, name: t.name, ar: t.ar, price: t.price, cat: t.cat, type: t.type, dept: t.dept, use: t.use, w: t.w, h: t.shape === 'disc' ? t.w : t.h, d: round ? t.w : t.d }; });
export const selfLit = true;                                     // the material lifts itself under the roof (material.userData.lift.value)
function ROUND(s) { return s === 'can' || s === 'water' || s === 'soda' || s === 'milk' || s === 'jar' || s === 'tin' || s === 'tub' || s === 'cup' || s === 'cone' || s === 'spray'; }

const { PI, sin, cos, abs, min, max, hypot } = Math;
const clamp = (v, a, b) => max(a, min(b, v)), smooth = v => { v = clamp(v, 0, 1); return v * v * (3 - 2 * v); };
const [AW, AH] = ATLAS;
const WHITE = [(16 + 32) / AW, 1 - (320 + 32) / AH];
const backUV = (s, v) => [(16 + 4 + s * 184) / AW, 1 - (8 + 4 + v * 280) / AH];
const rgb = hex => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
const shade = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
const ONE = [1, 1, 1];
// [roughness, metalness]
const FOIL = [.27, .22], FILM = [.3, .05], CARTON = [.62, 0], PAINTED = [.3, .45], ALU = [.34, .85], PET = [.14, .08], GLASS = [.1, .05], FROST = [.42, .05];
const hash = n => { const s = sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

function mesher() {
  const P = [], N = [], U = [], C = [], S = [], I = [];
  const v = (x, y, z, uv, col = ONE, surf = FILM) => { P.push(x, y, z); N.push(0, 0, 0); U.push(uv[0], uv[1]); C.push(col[0], col[1], col[2]); S.push(surf[0], surf[1]); return P.length / 3 - 1; };
  const tri = (a, b, c) => I.push(a, b, c);
  const quad = (a, b, c, d) => I.push(a, b, c, a, c, d);        // counter-clockwise seen from outside
  // a flat four-cornered face with its own vertices: corners in order bottom-left, bottom-right, top-right, top-left
  const face = (p, uvs, col, surf) => { const k = p.map((q, i) => v(q[0], q[1], q[2], uvs[i], col, surf)); quad(k[0], k[1], k[2], k[3]); };
  // a grid of (nu+1)x(nv+1) vertices from f(i/nu, j/nv) -> [x,y,z,uv]; j runs downwards
  const grid = (nu, nv, f, col, surf, flip) => {
    const k0 = P.length / 3;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const q = f(i / nu, j / nv, i, j); v(q[0], q[1], q[2], q[3], col, surf); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = k0 + j * (nu + 1) + i, b = a + 1, c = a + nu + 2, d = a + nu + 1; flip ? quad(a, b, c, d) : quad(a, d, c, b); }
  };
  const done = () => {
    for (let t = 0; t < I.length; t += 3) {
      const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3;
      const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], wx = P[c] - P[a], wy = P[c + 1] - P[a + 1], wz = P[c + 2] - P[a + 2];
      const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
      for (const k of [a, b, c]) { N[k] += nx; N[k + 1] += ny; N[k + 2] += nz; }
    }
    for (let i = 0; i < N.length; i += 3) { const l = hypot(N[i], N[i + 1], N[i + 2]) || 1; N[i] /= l; N[i + 1] /= l; N[i + 2] /= l; }
    return { P: Float32Array.from(P), N: Float32Array.from(N), U: Float32Array.from(U), C: Float32Array.from(C), S: Float32Array.from(S), I: Uint32Array.from(I), nv: P.length / 3 };
  };
  return { v, tri, quad, face, grid, done };
}

// the picture's outline at height v (0 top .. 1 bottom): [left, right] in picture widths
function outline(t, v) { const n = t.sil.length - 1, f = clamp(v, 0, 1) * n, i = min(n - 1, f | 0), k = f - i, a = t.sil[i], b = t.sil[i + 1]; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; }
const artUV = t => (u, v) => [(t.uv[0] + clamp(u, 0, 1) * t.uv[2]) / AW, 1 - (t.uv[1] + clamp(v, 0, 1) * t.uv[3]) / AH];

// ---- soft packs: bags, flow packs, freezer bags. Their front is the photo's own outline, puffed, with pressed seams.
function pillow(m, t, W, H, D, lod) {
  const art = artUV(t), col = rgb(t.col), shape = t.shape;
  const endSeals = shape === 'flow' && !t.vert, freezer = shape === 'freezer', loaf = shape === 'loaf', soft = shape === 'soft', jug = shape === 'jug';
  const surf = jug ? [.3, .06] : freezer ? FROST : shape === 'bag' || shape === 'flow' ? FOIL : FILM;
  const puff = (s, v) => {
    if (jug) return Math.pow(smooth(min(s, 1 - s) / .16), .5) * Math.pow(smooth(min(v, 1 - v) / .09), .5);      // a moulded can: flat faces, round edges
    let across = Math.pow(max(0, sin(PI * s)), loaf || soft ? .25 : .45), down;
    if (endSeals) { across = smooth((min(s, 1 - s) - .045) / .14); down = Math.pow(max(0, sin(PI * v)), .4); }
    else down = smooth((min(v, 1 - v) - .03) / (loaf || soft ? .1 : .24)) * (shape === 'bag' ? .82 + .18 * sin(PI * v * .9 + .35) : 1);
    return across * down;
  };
  const dent = (s, v) => jug ? 0 : (sin(s * 11.3 + v * 7.1) * sin(v * 13.7 - s * 4.3) + .6 * sin(s * 23 + 2) * sin(v * 19)) * (freezer ? .2 : loaf || soft ? .03 : .07);
  const point = (s, v, sign, uv) => {
    const [l, r] = outline(t, v), u = l + (r - l) * s;
    const p = puff(s, v), z = sign * D * .5 * p * (1 + dent(s, v));
    return [(u - .5) * W, (1 - v) * H, z, uv || art(u, v)];
  };
  if (lod) { m.grid(2, 3, (s, a) => point(s, [0, .2, .8, 1][Math.round(a * 3)], 1), ONE, surf); return; }
  const rows = [0, .035, .075, .16, .3, .45, .62, .78, .88, .935, .97, 1], cols = endSeals ? [0, .05, .12, .25, .42, .58, .75, .88, .95, 1] : [0, .06, .18, .34, .5, .66, .82, .94, 1];
  const nu = cols.length - 1, nv = rows.length - 1;
  m.grid(nu, nv, (a, b, i, j) => {
    const s = cols[i], v = rows[j], q = point(s, v, 1);
    const seam = endSeals ? i <= 1 || i >= nu - 1 : j <= 1 || j >= nv - 1;
    if (seam && !soft && !loaf && !jug) q[2] += ((endSeals ? j : i) & 1 ? 1 : -1) * .0011;      // crimp ridges
    return q;
  }, ONE, surf);
  const br = [0, .06, .22, .5, .78, .94, 1], bc = [0, .12, .5, .88, 1];
  m.grid(bc.length - 1, br.length - 1, (a, b, i, j) => point(bc[i], br[j], -1, backUV(1 - bc[i], br[j])), col, surf, true);
}

// ---- hard packs: boxes, brick and gable cartons
function box(m, t, W, H, D, lod) {
  const art = artUV(t), col = rgb(t.col), surf = t.shape === 'box' ? CARTON : [.45, 0];
  const gable = t.shape === 'gable', body = gable ? H * .875 : H, x = W / 2, z = D / 2;
  const vb = gable ? 1 - body / H : 0;                            // the photo's top part belongs to the sloped roof
  const uvQ = (u0, v0, u1, v1) => [art(u0, v1), art(u1, v1), art(u1, v0), art(u0, v0)];
  const plain = [WHITE, WHITE, WHITE, WHITE];
  const b = lod ? 0 : min(W, H, D) * .07;                         // rounded edges
  const bu = b / W, bv = b / H;
  m.face([[-x + b, b, z], [x - b, b, z], [x - b, body - b, z], [-x + b, body - b, z]], uvQ(bu, vb + bv, 1 - bu, 1 - bv), ONE, surf);
  const sideCol = shade(col, .92), sx = x, sz = z - b;
  const sideUV = [backUV(0, 1), backUV(1, 1), backUV(1, 0), backUV(0, 0)];
  m.face([[sx, b, sz], [sx, b, -z], [sx, body - b, -z], [sx, body - b, sz]], lod ? plain : sideUV, sideCol, surf);
  m.face([[-sx, b, -z], [-sx, b, sz], [-sx, body - b, sz], [-sx, body - b, -z]], lod ? plain : sideUV, sideCol, surf);
  if (!gable) m.face([[-x + b, body, sz], [x - b, body, sz], [x - b, body, -z], [-x + b, body, -z]], plain, shade(col, 1.08), surf);
  else {
    const ridge = H * .985, cz = 0;
    m.face([[-x, body, z], [x, body, z], [x, ridge, cz + .004], [-x, ridge, cz + .004]], uvQ(0, 0, 1, vb), ONE, surf);
    m.face([[x, body, -z], [-x, body, -z], [-x, ridge, cz - .004], [x, ridge, cz - .004]], plain, col, surf);
    for (const s of [1, -1]) { const a = m.v(s * x, body, s * z, WHITE, sideCol, surf), c = m.v(s * x, body, -s * z, WHITE, sideCol, surf), p = m.v(s * x, ridge, 0, WHITE, sideCol, surf); m.tri(a, c, p); }
    if (!lod) m.face([[-x, ridge, .004], [x, ridge, .004], [x, H, 0], [-x, H, 0]], plain, rgb('#e8ecf0'), surf);
    if (!lod) cap(m, 0, (body + ridge) / 2 + .004, z * .48, min(W, D) * .17, H * .045, rgb('#f2f4f6'), PI * .2);
  }
  if (lod) return;
  // edge bevels carry the picture's own border round the corner
  const e = .012;
  m.face([[x - b, b, z], [x, b, sz], [x, body - b, sz], [x - b, body - b, z]], uvQ(1 - bu, vb + bv, 1 - e, 1 - bv), ONE, surf);
  m.face([[-x, b, sz], [-x + b, b, z], [-x + b, body - b, z], [-x, body - b, sz]], uvQ(e, vb + bv, bu, 1 - bv), ONE, surf);
  if (!gable) m.face([[-x + b, body - b, z], [x - b, body - b, z], [x - b, body, sz], [-x + b, body, sz]], uvQ(bu, e, 1 - bu, bv), ONE, surf);
  m.face([[-x + b, 0, sz], [x - b, 0, sz], [x - b, b, z], [-x + b, b, z]], uvQ(bu, 1 - bv, 1 - bu, 1 - e), ONE, surf);
  m.face([[x, b, -z], [-x, b, -z], [-x, body - b, -z], [x, body - b, -z]], [backUV(0, 1), backUV(1, 1), backUV(1, 0), backUV(0, 0)], col, surf);
  if (t.screw) cap(m, W * .14, H, 0, W * .17, H * .03, rgb('#d9661f'), 0);
  if (t.straw) {                                                  // the straw in its wrapper, stuck diagonally on the side
    const X = x + .0016, w = .0022, a = [H * .18, D * .22], c = [H * .86, -D * .24];
    m.face([[X, a[0], a[1] + w], [X, a[0], a[1] - w], [X, c[0], c[1] - w], [X, c[0], c[1] + w]], plain, rgb('#f4f4f0'), PET);
  }
}
function cap(m, cx, y, cz, r, h, col, tilt) {
  const n = 8, c = cos(tilt), s = sin(tilt), at = (px, py, pz) => [cx + px, y + py * c - pz * s, cz + py * s + pz * c];
  for (let i = 0; i < n; i++) {
    const a0 = i / n * PI * 2, a1 = (i + 1) / n * PI * 2, p = (a, py) => at(r * sin(a), py, r * cos(a));
    m.face([p(a0, 0), p(a1, 0), p(a1, h), p(a0, h)], [WHITE, WHITE, WHITE, WHITE], shade(col, i & 1 ? 1 : .86), FILM);
    const k = m.v(...at(0, h * 1.02, 0), WHITE, col, FILM), q = m.v(...p(a0, h), WHITE, col, FILM), w = m.v(...p(a1, h), WHITE, col, FILM); m.tri(k, q, w);
  }
}

// ---- round packs: cans, bottles, jars, cups, tubs, cones. The photo is laid on the front half and again on the back half, so it never reads mirrored.
function profile(t, W, H) {                                       // [v (0 top), radius, picture centre, picture half width]
  const at = v => { const [l, r] = outline(t, v); return [(l + r) / 2, (r - l) / 2]; };
  if (t.shape === 'can') {
    const c = at(.5), R = c[1] * W;
    return [[1, R * .8, .03], [.975, R * .9], [.93, R], [.5, R], [.1, R], [.05, R * .93], [.02, R * .84]].map(([v, r]) => [v, r, c[0], at(clamp(v, .1, .93))[1] * min(1, r / R + .06)]);
  }
  const n = t.sil.length - 1, pts = [];
  if (t.shape === 'tub' || t.shape === 'cup') { const [c, h] = at(.55), R = W / 2, k = t.shape === 'tub' ? .86 : 1; return [[1, R * k * .76, c, h * .8], [.97, R * k * .79, c, h * .83], [.5, R * k * .9, c, h * .93], [.02, R * k, c, h]]; }
  const foot = at(.88)[1];
  for (let i = n; i >= 0; i--) { const v = i / n, a = at(v), c = a[0], h = v > .9 ? min(a[1], foot) : a[1]; pts.push([v, h * W, c, h]); }
  const keep = [0, pts.length - 1];                               // keep the rows that carry the shape
  while (keep.length < 13) {
    let best = -1, err = .0004;
    for (let s = 0; s + 1 < keep.length; s++) for (let i = keep[s] + 1; i < keep[s + 1]; i++) {
      const a = pts[keep[s]], b = pts[keep[s + 1]], k = (pts[i][0] - a[0]) / (b[0] - a[0]), e = abs(pts[i][1] - (a[1] + (b[1] - a[1]) * k));
      if (e > err) { err = e; best = i; }
    }
    if (best < 0) break;
    keep.push(best); keep.sort((a, b) => a - b);
  }
  return keep.map(i => pts[i]);
}
function lathe(m, t, W, H, D, lod) {
  const art = artUV(t), shape = t.shape;
  const surf = shape === 'can' ? PAINTED : shape === 'water' || shape === 'soda' || shape === 'spray' ? PET : shape === 'jar' ? GLASS : shape === 'tin' ? [.32, .4] : shape === 'milk' ? FILM : [.5, 0];
  let pr = profile(t, W, H);
  if (lod) { const n = pr.length - 1; pr = [...new Set([0, Math.round(n * .3), Math.round(n * .72), n])].map(i => pr[i]); }
  const seg = lod ? 3 : 7;
  const halves = lod ? [0] : [0, PI];
  for (const half of halves) {
    const k0 = [];
    for (const [v, r, c, hw] of pr) {
      const row = [];
      for (let i = 0; i <= seg; i++) { const a = -PI / 2 + i / seg * PI, th = a + half; row.push(m.v(r * sin(th), (1 - v) * H, r * cos(th), art(c + sin(a) * hw * .965, v), ONE, surf)); }
      k0.push(row);
    }
    for (let j = 0; j + 1 < k0.length; j++) for (let i = 0; i < seg; i++) m.quad(k0[j][i], k0[j][i + 1], k0[j + 1][i + 1], k0[j + 1][i]);   // rows run upwards
  }
  const top = pr[pr.length - 1], ty = (1 - top[0]) * H, R = top[1], n = lod ? 4 : 14;
  const disc = (y, r, col, sf, lift = 0) => { const c = m.v(0, y + lift, 0, WHITE, col, sf), ring = []; for (let i = 0; i <= n; i++) { const a = -PI + i / n * 2 * PI; ring.push(m.v(r * sin(a), y, r * cos(a), WHITE, col, sf)); } for (let i = 0; i < n; i++) m.tri(c, ring[i], ring[i + 1]); };
  if (lod) { disc(ty, R, shape === 'can' ? rgb('#aeb4ba') : rgb(t.tc), shape === 'can' ? ALU : FILM); return; }
  const wall = (y0, r0, y1, r1, col, sf) => { for (let i = 0; i < n; i++) { const a = i / n * 2 * PI, b = (i + 1) / n * 2 * PI; m.face([[r0 * sin(a), y0, r0 * cos(a)], [r0 * sin(b), y0, r0 * cos(b)], [r1 * sin(b), y1, r1 * cos(b)], [r1 * sin(a), y1, r1 * cos(a)]], [WHITE, WHITE, WHITE, WHITE], col, sf); } };
  if (shape === 'can') {                                          // rim, sunken lid, pull tab
    const silver = rgb('#c3c8ce');
    wall(ty, R, ty + .0025, R * .96, silver, ALU); wall(ty + .0025, R * .96, ty - .0025, R * .86, silver, ALU); disc(ty - .0025, R * .86, shade(silver, .8), ALU);
    m.face([[-R * .2, ty - .0012, R * .42], [R * .2, ty - .0012, R * .42], [R * .2, ty - .0012, -R * .16], [-R * .2, ty - .0012, -R * .16]], [WHITE, WHITE, WHITE, WHITE], silver, ALU);
  } else if (shape === 'water' || shape === 'soda' || shape === 'milk') {
    const col = rgb(t.tc); wall(ty - H * .03, R * 1.05, ty + .002, R * 1.05, col, FILM); disc(ty + .002, R * 1.05, col, FILM);
  } else if (shape === 'tin' || shape === 'tub' || shape === 'cup' || shape === 'jar') {
    const col = shape === 'jar' ? rgb('#3b2318') : shape === 'tin' ? rgb('#d8dade') : rgb(t.tc);
    wall(ty - .006, R * 1.035, ty + .002, R * 1.035, col, FILM); disc(ty + .002, R * 1.035, col, FILM, shape === 'cup' ? .001 : .003);
  } else disc(ty, R, rgb(t.tc), FILM, .004);
  const bot = pr[0]; const c = m.v(0, (1 - bot[0]) * H + .002, 0, WHITE, rgb('#555a60'), surf), ring = []; for (let i = 0; i <= n; i++) { const a = -PI + i / n * 2 * PI; ring.push(m.v(bot[1] * sin(a), (1 - bot[0]) * H, bot[1] * cos(a), WHITE, rgb('#7a8088'), surf)); } for (let i = 0; i < n; i++) m.tri(c, ring[i + 1], ring[i]);
}

// ---- the round cheese box, standing on its edge so that the lid faces the aisle
function disc(m, t, W, H, D, lod) {
  const art = artUV(t), R = W / 2, n = lod ? 8 : 22, z = D / 2, col = rgb('#dfe6f2');
  const c = m.v(0, R, z, art(.5, .5), ONE, CARTON), ring = [];
  for (let i = 0; i <= n; i++) { const a = i / n * 2 * PI; ring.push(m.v(R * cos(a), R + R * sin(a), z, art(.5 + .495 * cos(a), .5 - .495 * sin(a)), ONE, CARTON)); }
  for (let i = 0; i < n; i++) m.tri(c, ring[i], ring[i + 1]);
  for (let i = 0; i < n; i++) {
    const a = i / n * 2 * PI, b = (i + 1) / n * 2 * PI;
    if (lod && sin((a + b) / 2) < 0) continue;
    m.face([[R * cos(a), R + R * sin(a), -z], [R * cos(b), R + R * sin(b), -z], [R * cos(b), R + R * sin(b), z], [R * cos(a), R + R * sin(a), z]], [WHITE, WHITE, WHITE, WHITE], i % 3 ? col : rgb('#2a54a0'), CARTON);
  }
}

function makeShape(id, lod) {
  const t = ITEMS[id], g = BY.get(id), m = mesher(), s = t.shape;
  (s === 'disc' ? disc : ROUND(s) ? lathe : s === 'box' || s === 'brick' || s === 'gable' ? box : pillow)(m, t, g.w, g.h, g.d, lod);
  return m.done();
}
const BY = new Map(GOODS.map(g => [g.id, g]));

function patch(material, lift) {
  material.onBeforeCompile = sh => {
    sh.uniforms.uLift = lift;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aSurf; varying vec2 vSurf;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vSurf = aSurf;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vSurf; uniform float uLift;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vSurf.x;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vSurf.y;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * uLift;');
  };
  material.customProgramCacheKey = () => 'mart-goods';
}

function buffers(nv, ni) {
  const g = new THREE.BufferGeometry(), a = (name, size) => { const x = new THREE.BufferAttribute(new Float32Array(nv * size), size); g.setAttribute(name, x); return x; };
  a('position', 3); a('normal', 3); a('uv', 2); a('color', 3); a('aSurf', 2); g.setIndex(new THREE.BufferAttribute(new Uint32Array(ni), 1));
  return g;
}
// copy a shape into the big buffers, turned by yaw and moved into place
function stamp(g, at, s, u) {
  const P = g.attributes.position.array, N = g.attributes.normal.array, c = u.c, q = u.s;
  for (let i = 0, k = at * 3; i < s.nv * 3; i += 3, k += 3) {
    const x = s.P[i], z = s.P[i + 2], nx = s.N[i], nz = s.N[i + 2];
    P[k] = u.x + x * c + z * q; P[k + 1] = u.y + s.P[i + 1]; P[k + 2] = u.z - x * q + z * c;
    N[k] = nx * c + nz * q; N[k + 1] = s.N[i + 1]; N[k + 2] = -nx * q + nz * c;
  }
  g.attributes.uv.array.set(s.U, at * 2); g.attributes.color.array.set(s.C, at * 3); g.attributes.aSurf.array.set(s.S, at * 2);
}

export async function makeGoods(opts = {}) {
  const url = new URL('../parts/mart/goods-atlas.webp', import.meta.url).href;
  // an ImageBitmap is decoded off the main thread, so the first frame that shows the goods only has to upload it
  const bitmap = await new THREE.ImageBitmapLoader().setOptions({ imageOrientation: 'flipY', premultiplyAlpha: 'none' }).loadAsync(url);
  const map = new THREE.Texture(bitmap); map.flipY = false; map.needsUpdate = true;
  map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const lift = { value: opts.lift ?? .28 };
  const material = new THREE.MeshStandardMaterial({ map, vertexColors: true, alphaTest: .45, envMapIntensity: 1 });
  material.userData.selfLit = true; material.userData.lift = lift; patch(material, lift);
  const cache = [new Map(), new Map()];
  const shape = (id, lod) => { let s = cache[lod].get(id); if (!s) cache[lod].set(id, s = makeShape(id, lod)); return s; };
  // in the ice cream chest the wrappers and cones lie on their backs, so that their faces are read from above
  const flat = [new Map(), new Map()];
  const lying = (id, lod) => {
    let s = flat[lod].get(id); if (s) return s;
    const a = shape(id, lod), g = BY.get(id), P = a.P.slice(), N = a.N.slice();
    for (let i = 0; i < P.length; i += 3) { P[i + 1] = a.P[i + 2] + g.d / 2; P[i + 2] = g.h / 2 - a.P[i + 1]; N[i + 1] = a.N[i + 2]; N[i + 2] = -a.N[i + 1]; }
    flat[lod].set(id, s = { ...a, P, N }); return s;
  };
  const of = (F, lod) => F.flat ? lying(F.g.id, lod) : shape(F.g.id, lod);
  const units = new Map(), made = [];
  const geometry = id => {
    let g = units.get(id); if (g) return g;
    const s = shape(id, 0); g = buffers(s.nv, s.I.length); stamp(g, 0, s, { x: 0, y: 0, z: 0, c: 1, s: 0 }); g.index.array.set(s.I); g.computeBoundingSphere(); g.computeBoundingBox(); units.set(id, g); return g;
  };
  const stats = { units: 0, nearTris: 0, farTris: 0 };

  function fill(facings) {
    const list = [], byF = new Map();
    let n = 0;
    for (const f of facings) {
      const g = BY.get(f.good); if (!g) continue;
      const c = cos(f.yaw), s = sin(f.yaw), F = { f, g, c, s, us: [], chest: f.door !== undefined && f.y < .9 };      // the ice cream chest is looked into from above
      F.flat = F.chest && (ITEMS[g.id].shape === 'flow' || ITEMS[g.id].shape === 'cone');
      byF.set(f, F); if (f.id !== undefined) byF.set(f.id, F); list.push(F);
      for (let k = 0; k < min(f.deep, 3); k++) for (let j = 0; j < f.rows; j++) for (let i = 0; i < f.cols; i++) {
        const r = n++, u = (i - (f.cols - 1) / 2) * f.stepX + (hash(r) - .5) * min(.007, (f.stepX - g.w) * .8);
        const v = -g.d / 2 - k * f.stepZ - hash(r + .37) * .012, yaw = f.yaw + (hash(r + .71) - .5) * (ROUND(ITEMS[g.id].shape) ? .5 : .13);
        F.us.push({ F, i, j, k, x: f.x + c * u + s * v, y: f.y + (F.flat ? j * g.d + k * .005 : j * (g.h + .002)), z: f.z - s * u + c * v, c: cos(yaw), s: sin(yaw), taken: false, shown: false, near: false, at: 0 });
      }
    }
    // Everything is stamped once and stays: the pack in front of each place on the shelf in its full shape, in blocks that are skipped when out
    // of view; those behind it in the plain shape. Nothing is rebuilt while he walks or turns (it was, inside the drawing of a frame, and
    // that frame came out wrong: the shelves flickered). Only taking a pack or putting it back changes anything.
    const slots = [], blocks = new Map(), all = []; let nv = 0, ni = 0;
    for (const F of list) {
      const f = F.f, s1 = of(F, 1), s0 = of(F, 0), key = Math.round(f.yaw * 4) + '|' + Math.floor(f.x / 2.4) + '|' + Math.floor(f.z / 2.4);
      let B = blocks.get(key); if (!B) blocks.set(key, B = { nv: 0, ni: 0, slots: [] });
      for (const u of F.us) { u.at = nv; nv += s1.nv; ni += s1.I.length; all.push(u);
        if (u.k === 0) { const sl = u.slot = { F, i: u.i, j: u.j, at: B.nv, B }; B.nv += s0.nv; B.ni += s0.I.length; B.slots.push(sl); slots.push(sl); } }
    }
    const unit = (F, i, j, k) => F.us[(k * F.f.rows + j) * F.f.cols + i], depth = F => min(F.f.deep, 3);
    const first = (F, i, j) => { for (let k = 0; k < depth(F); k++) { const u = unit(F, i, j, k); if (!u.taken) return u; } return null; };
    const GONE = { x: 0, y: -50, z: 0, c: 0, s: 0 }, meshes = [];
    const place = sl => stamp(sl.B.g, sl.at, of(sl.F, 0), first(sl.F, sl.i, sl.j) || { ...GONE, x: sl.F.f.x, z: sl.F.f.z });
    for (const B of blocks.values()) {
      B.g = buffers(B.nv, B.ni); let i = 0; const I = B.g.index.array;
      for (const sl of B.slots) { place(sl); const s = of(sl.F, 0); for (let k = 0; k < s.I.length; k++) I[i++] = s.I[k] + sl.at; }
      B.g.computeBoundingSphere(); const m = new THREE.Mesh(B.g, material); m.name = 'mart-goods-front'; m.receiveShadow = false; meshes.push(m); stats.nearTris += B.ni / 3; made.push(B.g);
    }
    const backG = buffers(nv, ni); for (const u of all) stamp(backG, u.at, of(u.F, 1), u);
    backG.boundingSphere = new THREE.Box3().setFromBufferAttribute(backG.attributes.position).getBoundingSphere(new THREE.Sphere()); backG.index.setUsage(THREE.DynamicDrawUsage);
    const back = new THREE.Mesh(backG, material); back.name = 'mart-goods-back'; back.receiveShadow = false; meshes.push(back); made.push(backG); stats.units = all.length;
    // of those behind, the ones that show: over the top of the first on the low shelves, and in the chest
    function backs() {
      let j = 0; const I = backG.index.array;
      for (const F of list) { const s = of(F, 1), f = F.f; if (!(f.y < 1.05 || F.chest)) continue;
        for (const u of F.us) { if (u.taken || !u.k || u.j !== f.rows - 1 || !(u.k === 1 || F.chest || unit(F, u.i, u.j, u.k - 2 < 0 ? 0 : u.k - 2).taken) || first(F, u.i, u.j) === u) continue; for (let k = 0; k < s.I.length; k++) I[j++] = s.I[k] + u.at; } }
      backG.setDrawRange(0, j); backG.index.needsUpdate = true; stats.farTris = j / 3;
    }
    backs();
    const front = u => first(u.F, u.i, u.j) === u;
    const changed = u => { const sl = unit(u.F, u.i, u.j, 0).slot, n = of(u.F, 0).nv; place(sl); for (const a of ['position', 'normal']) { const x = sl.B.g.attributes[a]; x.addUpdateRange(sl.at * 3, n * 3); x.needsUpdate = true; } backs(); };

    const stack = [];
    const take = facing => {
      const F = byF.get(facing) || byF.get(facing?.id); if (!F) return null;
      const f = F.f, mid = (f.cols - 1) / 2;
      let best = null, score = 1e9;
      for (const u of F.us) { if (u.taken || !front(u)) continue; const s = u.k * 100 + (f.rows - 1 - u.j) * 10 + abs(u.i - mid); if (s < score) { score = s; best = u; } }
      if (!best) return null;
      best.taken = true; stack.push(best); changed(best); return F.g.id;
    };
    const putBack = () => { const u = stack.pop(); if (!u) return null; u.taken = false; changed(u); return u.F.g.id; };
    return { meshes, take, putBack, stats };
  }

  return { material, geometry, fill, stats, dispose() { material.dispose(); map.dispose(); bitmap.close(); for (const g of [...units.values(), ...made]) g.dispose(); } };
}
