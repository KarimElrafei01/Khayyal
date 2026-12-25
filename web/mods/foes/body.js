// The three machines' shells and frames. One family: worn painted armour over a dark steel frame, a lit eye and a chest lamp.
// Every piece is rigid and bound to one bone, so a whole machine is one draw call and can still come apart.
import * as THREE from 'three';
const PI = Math.PI, C = h => new THREE.Color(h), { sign, abs, cos, sin } = Math;
export const BONES = ['pelvis', 'chest', 'head', 'uaL', 'faL', 'uaR', 'faR', 'thL', 'shL', 'ftL', 'thR', 'shR', 'ftR'];
// thigh/shin/upper/fore: segment lengths; spine: pelvis to chest pivot; neck: chest pivot to neck; sh: shoulder from chest pivot
export const SPEC = {
  darter: { hipH: .94, hipW: .105, thigh: .45, shin: .45, ankle: .085, spine: .07, neck: .60, sh: [.235, .47], upper: .30, fore: .33, thick: .16, radius: .30 },
  crusher: { hipH: .90, hipW: .175, thigh: .42, shin: .44, ankle: .10, spine: .08, neck: .72, sh: [.43, .54], upper: .37, fore: .42, thick: .32, radius: .46 },
  lobber: { hipH: .94, hipW: .12, thigh: .45, shin: .45, ankle: .085, spine: .07, neck: .60, sh: [.26, .46], upper: .31, fore: .33, thick: .20, radius: .33 }
};

// ---- shapes ----------------------------------------------------------------
const se = (a, n) => { const c = cos(a), s = sin(a); return [sign(c) * abs(c) ** (2 / n), sign(s) * abs(s) ** (2 / n)]; };
function geom(P, I, E) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('edge', new THREE.Float32BufferAttribute(E, 1)); g.setIndex(I); g.computeVertexNormals(); return g; }
// a strip of rings; rows: [[x,y,z],...], closed wraps the ring
function sheet(P, I, E, rows, closed, flip, edge) { const base = P.length / 3, w = rows[0].length, m = closed ? w : w - 1; rows.forEach((r, i) => r.forEach(p => { P.push(...p); E.push(typeof edge === 'function' ? edge(i) : edge); }));
  for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < m; j++) { const a = base + i * w + j, b = base + (i + 1) * w + j, c = base + i * w + (j + 1) % w, d = base + (i + 1) * w + (j + 1) % w; flip ? I.push(a, c, b, c, d, b) : I.push(a, b, c, c, b, d); } }
// sections: [y, rx, rz, cz, cx, n] from any end; a solid with bevelled, capped ends
export function loft(sections, segs = 20, bev = .008, cap = true) {
  segs = Math.max(6, Math.round(segs * .60));
  const s = sections.map(([y, rx, rz, cz = 0, cx = 0, n = 2.6]) => ({ y, rx, rz, cz, cx, n })).sort((a, b) => a.y - b.y), P = [], I = [], E = [], ring = (q, shrink = 0, dy = 0) => Array.from({ length: segs }, (_, j) => { const [c, sn] = se(j / segs * PI * 2, q.n); return [q.cx + c * Math.max(.001, q.rx - shrink), q.y + dy, q.cz + sn * Math.max(.001, q.rz - shrink)]; });
  const lo = s[0], hi = s.at(-1), rows = [ring(lo, bev, 0), ring(lo, 0, bev), ...s.slice(1, -1).map(q => ring(q)), ring(hi, 0, -bev), ring(hi, bev, 0)]; sheet(P, I, E, rows, true, false, i => i < 2 || i > rows.length - 3 ? 1 : 0);
  if (cap) for (const [q, row, top] of [[lo, rows[0], false], [hi, rows.at(-1), true]]) { const o = P.length / 3; P.push(q.cx, q.y, q.cz); E.push(0); for (const p of row) { P.push(...p); E.push(.6); } for (let j = 0; j < segs; j++) { const a = o + 1 + j, b = o + 1 + (j + 1) % segs; top ? I.push(o, b, a) : I.push(o, a, b); } }
  return geom(P, I, E); }
// an armour plate: part of a loft between two angles (PI/2 faces front), with thickness and a rolled rim
export function plate(sections, a0, a1, t = .016, segs = 14) {
  segs = Math.max(4, Math.round(segs * .56));
  const s = sections.map(([y, rx, rz, cz = 0, cx = 0, n = 2.6]) => ({ y, rx, rz, cz, cx, n })).sort((a, b) => a.y - b.y), P = [], I = [], E = [], b = Math.min(.007, t * .45);
  const at = (q, a, d, dy = 0) => { const [c, sn] = se(a, q.n); return [q.cx + c * (q.rx - d), q.y + dy, q.cz + sn * (q.rz - d)]; };
  const angs = d => Array.from({ length: segs + 1 }, (_, j) => a0 + (a1 - a0) * j / segs + (j === 0 ? d : j === segs ? -d : 0));
  const rowsOf = (d, da) => { const q = [s[0], s[0], ...s.slice(1, -1), s.at(-1), s.at(-1)]; return q.map((v, i) => { const end = i === 0 || i === q.length - 1, inn = i === 1 ? b : i === q.length - 2 ? -b : 0; return angs(end ? da : 0).map(a => at(v, a, d + (end ? (d ? -b : b) : 0), inn)); }); };
  const outer = rowsOf(0, b * 2), inner = s.map(v => angs(0).map(a => at(v, a, t))), n = outer.length, edge = i => i < 2 || i > n - 3 ? 1 : 0;
  sheet(P, I, E, outer, false, false, edge); sheet(P, I, E, inner, false, true, 0);
  for (const [ri, ro, flip] of [[0, 0, false], [inner.length - 1, n - 1, true]]) sheet(P, I, E, [inner[ri], outer[ro]], false, flip, 1);
  for (const [j, flip] of [[0, true], [segs, false]]) sheet(P, I, E, [outer.slice(1, -1).map((r, i) => inner[i][j]), outer.slice(1, -1).map(r => r[j])], false, flip, 1);
  // side edges of the outer skin catch wear too
  for (let i = 0; i < n; i++) E[i * (segs + 1)] = E[i * (segs + 1) + segs] = 1;
  return geom(P, I, E); }
export const rod = (a, b, r, segs = 9) => { const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), L = d.length(), g = loft([[0, r, r, 0, 0, 2], [L, r, r, 0, 0, 2]], segs, r * .3); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); g.translate(A.x, A.y, A.z); return g; };
export const drum = (r, w, x, y, z, axis = 'x', segs = 16) => { const g = loft([[-w / 2, r, r, 0, 0, 2], [w / 2, r, r, 0, 0, 2]], segs, Math.min(.012, r * .2)); if (axis === 'x') g.rotateZ(PI / 2); if (axis === 'z') g.rotateX(PI / 2); g.translate(x, y, z); return g; };
export const ringG = (r, t, x, y, z, axis = 'y', segs = 20, arc = PI * 2) => { const g = new THREE.TorusGeometry(r, t, 4, Math.max(8, Math.round(segs * .7)), arc); if (axis === 'y') g.rotateX(PI / 2); if (axis === 'x') g.rotateY(PI / 2); g.translate(x, y, z); g.setAttribute('edge', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count), 1)); g.deleteAttribute('uv'); return g; };
const bolt = (x, y, z, r = .011, axis = 'z') => drum(r, r * 1.1, x, y, z, axis, 7);

// ---- assembling ------------------------------------------------------------
function builder() {
  const P = [], N = [], Col = [], S = [], W = [], B = [], I = []; let seed = 11, n = 0; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const add = (g, bone, mat, seam = [-9, -9]) => { const k = BONES.indexOf(bone), base = P.length / 3, p = g.attributes.position, q = g.attributes.normal, e = g.attributes.edge, v = .92 + .16 * rnd(); if (k < 0) throw new Error('bone ' + bone);
    for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(q.getX(i), q.getY(i), q.getZ(i)); Col.push(mat.c.r * v, mat.c.g * v, mat.c.b * v); S.push(mat.r, mat.m, mat.glow || 0, mat.paint ? 1 : 0); W.push(e ? e.getX(i) : 0, seam[0], seam[1]); B.push(k, 0, 0, 0); }
    if (g.index) for (const i of g.index.array) I.push(base + i); else for (let i = 0; i < p.count; i++) I.push(base + i); n++; };
  const done = () => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(Col, 3)); g.setAttribute('surf', new THREE.Float32BufferAttribute(S, 4)); g.setAttribute('wear', new THREE.Float32BufferAttribute(W, 3)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(B, 4)); const sw = new Float32Array(B.length); for (let i = 0; i < sw.length; i += 4) sw[i] = 1; g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); g.setIndex(I); g.userData.tris = I.length / 3; return g; };
  return { add, done };
}
const paint = (c, r = .48) => ({ c: C(c), r, m: .08, paint: true }), metal = (c, r, m = .9) => ({ c: C(c), r, m }), FRAME = metal(0x2c2f34, .52, .75), DARK = metal(0x17191c, .66, .5), STEEL = metal(0x8d9299, .30), BRASS = metal(0x8a6a37, .42), RUBBER = { c: C(0x141413), r: .88, m: 0 }, GLOW = { c: C(0x101010), r: .3, m: 0, glow: 1 }, HOT = { c: C(0x101010), r: .2, m: 0, glow: 2 };
const F = PI / 2, BK = PI * 1.5;

// legs are shared in layout, not in size: k widens them
function legs(B, S, main, trim, k, foot) {
  for (const [s, x] of [['L', 1], ['R', -1]]) {
    const th = 'th' + s, sh = 'sh' + s, ft = 'ft' + s, L = S.thigh, M = S.shin;
    B.add(drum(.052 * k, .08 * k, x * .012, 0, 0), th, FRAME); B.add(rod([0, -.02, -.01], [0, -L + .02, -.01], .030 * k), th, FRAME); B.add(rod([x * .035 * k, -.06, -.045 * k], [x * .030 * k, -L + .08, -.040 * k], .011 * k), th, STEEL); B.add(rod([x * .035 * k, -L * .45, -.043 * k], [x * .030 * k, -L + .07, -.040 * k], .017 * k), th, DARK);
    B.add(plate([[-.045, .066 * k, .070 * k, .004], [-L * .4, .074 * k, .080 * k, .006], [-L + .085, .050 * k, .056 * k, .006]], F - 1.55, F + 1.55, .016), th, main, [-L * .52, -9]);
    B.add(drum(.026 * k, .012, x * .078 * k, -.07, 0), th, trim); for (const y of [-.10, -L + .12]) B.add(bolt(x * .040 * k, y, .066 * k, .009 * k), th, STEEL);
    B.add(drum(.047 * k, .105 * k, 0, 0, 0), sh, FRAME); B.add(drum(.022 * k, .125 * k, 0, 0, 0, 'x', 10), sh, STEEL); B.add(plate([[.055, .030 * k, .050 * k, .024], [.0, .056 * k, .074 * k, .016], [-.075, .040 * k, .058 * k, .012]], F - 1.1, F + 1.1, .015, 10), sh, trim);
    B.add(rod([0, -.03, 0], [0, -M + .02, 0], .024 * k), sh, FRAME); for (const u of [-1, 1]) { B.add(rod([u * .028 * k, -.06, -.042 * k], [u * .022 * k, -M * .6, -.040 * k], .013 * k), sh, DARK); B.add(rod([u * .022 * k, -M * .55, -.040 * k], [u * .016 * k, -M + .035, -.030 * k], .008 * k), sh, STEEL); }
    B.add(plate([[-.095, .060 * k, .072 * k, .008], [-M * .42, .068 * k, .080 * k, .004], [-M + .06, .040 * k, .052 * k, .006]], F - 1.45, F + 1.45, .015), sh, main, [-M * .66, 0]);
    B.add(plate([[-.11, .046 * k, .060 * k, -.006], [-M * .5, .050 * k, .068 * k, -.012], [-M + .12, .030 * k, .040 * k, -.006]], BK - .8, BK + .8, .012, 8), sh, DARK);
    B.add(drum(.032 * k, .085 * k, 0, 0, 0), ft, FRAME);
    const w = foot[0], len = foot[1], y = -S.ankle;
    B.add(loft([[y, w * 1.02, len * .50, len * .18, 0, 3.4], [y + .022, w * 1.02, len * .50, len * .18, 0, 3.4]], 18, .006), ft, RUBBER);
    B.add(loft([[y + .02, w * .94, len * .46, len * .17, 0, 3.2], [y + .055, w * .80, len * .36, len * .13, 0, 3], [-.005, w * .52, len * .18, 0]], 18, .007), ft, trim);
    B.add(plate([[y + .024, w * 1.04, len * .28, len * .43], [y + .058, w * .80, len * .22, len * .40]], F - 1.35, F + 1.35, .012, 10), ft, main);
    B.add(rod([0, -.01, -len * .12], [0, y + .045, -len * .30], .016 * k), ft, STEEL);
  }
}
function arm(B, S, s, x, main, trim, k) {
  const ua = 'ua' + s, fa = 'fa' + s, L = S.upper;
  B.add(drum(.042 * k, .085 * k, -x * .01, 0, 0), ua, FRAME); B.add(rod([0, -.02, 0], [0, -L, 0], .024 * k), ua, FRAME); B.add(rod([0, -.07, -.036 * k], [0, -L + .03, -.028 * k], .009 * k), ua, STEEL);
  B.add(plate([[-.08, .044 * k, .048 * k], [-L * .55, .048 * k, .052 * k], [-L + .055, .034 * k, .038 * k]], F - 1.9, F + 1.9, .012, 12), ua, trim, [-L * .5, -9]);
  B.add(drum(.038 * k, .092 * k, 0, 0, 0), fa, FRAME); B.add(drum(.016 * k, .108 * k, 0, 0, 0, 'x', 8), fa, STEEL); B.add(rod([0, -.02, 0], [0, -S.fore + .05, 0], .022 * k), fa, FRAME);
}

function darter(B) {
  const S = SPEC.darter, main = paint(0x2f7a72, .44), trim = paint(0xbcae8c, .55), stripe = paint(0xb4641f);
  legs(B, S, main, trim, .98, [.062, .235]);
  // pelvis
  B.add(loft([[-.07, .085, .06], [-.01, .135, .085], [.075, .10, .07]], 18), 'pelvis', FRAME); B.add(plate([[-.085, .050, .082, .012], [.0, .095, .100, .006], [.055, .12, .095]], F - 1.0, F + 1.0, .016), 'pelvis', main); B.add(plate([[-.05, .09, .09, -.006], [.05, .13, .10]], BK - 1.1, BK + 1.1, .014), 'pelvis', trim);
  for (const x of [-1, 1]) B.add(plate([[-.11, .165, .075], [.04, .155, .085]], x > 0 ? -.55 : PI - .55, x > 0 ? .55 : PI + .55, .012, 7), 'pelvis', trim);
  // waist and chest
  B.add(rod([0, -.03, -.015], [0, .20, -.025], .036), 'chest', FRAME); for (let i = 0; i < 4; i++) B.add(ringG(.062 + i * .004, .014, 0, .02 + i * .038, -.012), 'chest', RUBBER); for (const x of [-1, 1]) B.add(rod([x * .085, -.02, .015], [x * .12, .20, .02], .011), 'chest', STEEL);
  for (const [y, w] of [[.035, .085], [.10, .095]]) B.add(plate([[y, w, .085, 0], [y + .055, w + .012, .092, 0]], F - .95, F + .95, .016, 10), 'chest', y > .05 ? main : trim);
  for (const x of [-1, 1]) B.add(rod([x * .095, -.04, -.02], [x * .14, .22, -.03], .022), 'chest', DARK);
  B.add(loft([[.16, .085, .07], [.30, .150, .095], [.46, .165, .095, -.005], [.55, .10, .07, -.01]], 20), 'chest', DARK);
  B.add(plate([[.185, .095, .100, .006], [.29, .172, .128, .004], [.43, .196, .128], [.525, .15, .10]], F - 1.42, F + 1.42, .018, 18), 'chest', main, [.335, .062]);
  B.add(plate([[.20, .10, .10], [.34, .17, .128], [.53, .14, .105, -.005]], BK - 1.25, BK + 1.25, .018), 'chest', trim, [.40, 0]);
  B.add(drum(.046, .03, 0, .405, .125, 'z', 18), 'chest', FRAME); B.add(ringG(.038, .008, 0, .405, .142, 'z'), 'chest', BRASS); B.add(drum(.028, .014, 0, .405, .138, 'z', 16), 'chest', HOT);
  for (const x of [-1, 1]) { for (let i = 0; i < 3; i++) B.add(rod([x * .055, .262 - i * .022, .130 - i * .006], [x * .125, .280 - i * .022, .108 - i * .006], .0055, 6), 'chest', DARK); B.add(bolt(x * .13, .47, .098), 'chest', STEEL); B.add(rod([x * .08, .50, -.075], [x * .11, .66, -.135], .012), 'chest', FRAME); B.add(drum(.017, .03, x * .112, .668, -.137, 'y', 8), 'chest', stripe); }
  B.add(plate([[.50, .11, .085], [.575, .075, .068]], -.3, PI * 2 - 1.6, .012, 22), 'chest', FRAME);
  // head: narrow wedge helmet, wide slit
  B.add(rod([0, -.05, -.01], [0, .08, -.01], .028), 'head', FRAME); for (let i = 0; i < 3; i++) B.add(ringG(.040, .010, 0, -.02 + i * .028, -.008), 'head', RUBBER);
  B.add(loft([[.065, .050, .065, .012], [.11, .076, .092, .012], [.175, .084, .098, .004], [.215, .060, .078, -.008]], 20), 'head', DARK);
  B.add(plate([[.145, .094, .112, .006], [.19, .092, .110, .0], [.235, .066, .088, -.01], [.252, .028, .044, -.018]], -.35, PI + .35, .014, 18), 'head', main, [-9, 0]);
  B.add(plate([[.06, .058, .085, .016], [.115, .084, .108, .012]], F - 1.3, F + 1.3, .012, 14), 'head', trim);
  B.add(plate([[.118, .092, .114, .008], [.146, .095, .116, .008]], F - 1.2, F + 1.2, .008, 18), 'head', GLOW);
  B.add(plate([[.08, .09, .105], [.20, .094, .108]], BK - 1.6, BK + 1.6, .014, 14), 'head', trim);
  for (const x of [-1, 1]) { B.add(drum(.028, .022, x * .088, .13, -.004), 'head', FRAME); B.add(drum(.012, .006, x * .101, .13, -.004, 'x', 8), 'head', HOT); }
  B.add(loft([[.22, .006, .055, -.02], [.29, .005, .030, -.06], [.315, .004, .008, -.085]], 8, .002), 'head', stripe);
  // arms: ram fists
  for (const [s, x] of [['L', 1], ['R', -1]]) {
    arm(B, S, s, x, main, trim, 1);
    B.add(plate([[-.05, .084, .084, 0, x * .006], [.012, .082, .086, 0, x * .006], [.055, .052, .060]], x > 0 ? -1.9 : PI - 1.9, x > 0 ? 1.9 : PI + 1.9, .015), 'ua' + s, main, [.005, -9]); B.add(bolt(x * .085, -.015, 0, .016, 'x'), 'ua' + s, BRASS);
    B.add(loft([[-.07, .040, .044], [-.17, .056, .060], [-S.fore + .075, .044, .046]], 16), 'fa' + s, main, [-.15, -9]); B.add(ringG(.047, .009, 0, -S.fore + .068, 0), 'fa' + s, BRASS);
    B.add(loft([[-S.fore + .055, .038, .040], [-S.fore + .02, .052, .056, .004, 0, 3.6], [-S.fore - .045, .048, .052, .008, 0, 3.6]], 16), 'fa' + s, FRAME);
    for (const u of [-.024, 0, .024]) B.add(rod([u, -S.fore - .03, .045], [u, -S.fore - .062, .028], .010, 7), 'fa' + s, STEEL);
    B.add(plate([[-S.fore + .075, .062, .066], [-.10, .066, .072]], x > 0 ? -.8 : PI - .8, x > 0 ? .8 : PI + .8, .010, 8), 'fa' + s, trim);
  }
}

function crusher(B) {
  const S = SPEC.crusher, main = paint(0xb07c25, .52), trim = paint(0x50565a, .55), black = paint(0x1d1e1f, .6), rust = paint(0x80361f, .6);
  legs(B, S, main, trim, 1.62, [.115, .34]);
  B.add(loft([[-.10, .15, .10, 0, 0, 3], [-.02, .235, .14, 0, 0, 3], [.10, .185, .12]], 22), 'pelvis', FRAME); B.add(plate([[-.13, .09, .14, .01], [-.02, .16, .162, .004], [.08, .215, .15]], F - .95, F + .95, .022), 'pelvis', main);
  for (const x of [-1, 1]) { B.add(plate([[-.20, .285, .12], [-.04, .272, .14], [.07, .23, .12]], x > 0 ? -.65 : PI - .65, x > 0 ? .65 : PI + .65, .022, 10), 'pelvis', trim, [-.05, -9]); B.add(bolt(x * .275, -.12, 0, .018, 'x'), 'pelvis', STEEL); }
  B.add(plate([[-.08, .17, .15], [.08, .21, .155]], BK - 1, BK + 1, .022), 'pelvis', trim);
  B.add(rod([0, -.04, -.03], [0, .26, -.05], .075, 14), 'chest', FRAME); for (let i = 0; i < 3; i++) B.add(ringG(.125 + i * .018, .028, 0, .03 + i * .065, -.02), 'chest', RUBBER); for (const x of [-1, 1]) { B.add(rod([x * .17, -.03, .05], [x * .24, .24, .06], .028), 'chest', DARK); B.add(rod([x * .215, .14, .058], [x * .26, .33, .065], .018), 'chest', STEEL); }
  B.add(loft([[.19, .17, .13], [.36, .33, .20, -.02], [.62, .36, .21, -.05], [.76, .22, .14, -.07]], 26), 'chest', DARK);
  B.add(plate([[.215, .19, .175, .02], [.33, .33, .235, .0], [.55, .395, .245, -.02], [.69, .30, .175, -.02]], F - 1.38, F + 1.38, .030, 22), 'chest', main, [.405, 0]);
  B.add(plate([[.56, .41, .262, -.02], [.615, .37, .24, -.02]], F - 1.05, F + 1.05, .012, 18), 'chest', black);
  for (let i = -3; i <= 3; i++) B.add(rod([i * .075 - .018, .548, .245 - Math.abs(i) * Math.abs(i) * .0085], [i * .075 + .018, .622, .236 - i * i * .0085], .013, 6), 'chest', main);
  B.add(plate([[.24, .22, .18, -.02], [.45, .37, .26, -.06], [.72, .30, .21, -.08]], BK - 1.35, BK + 1.35, .03, 18), 'chest', trim, [.47, 0]);
  B.add(drum(.095, .05, 0, .40, .225, 'z', 22), 'chest', FRAME); B.add(ringG(.078, .018, 0, .40, .252, 'z', 24), 'chest', trim); B.add(drum(.052, .022, 0, .40, .245, 'z', 20), 'chest', HOT); for (const u of [-.028, .028]) B.add(rod([-.075, .40 + u, .262], [.075, .40 + u, .262], .008, 6), 'chest', DARK);
  for (const x of [-1, 1]) { for (const [bx, by, bz] of [[.20, .66, .14], [.30, .52, .150], [.27, .30, .150], [.11, .665, .165]]) B.add(bolt(x * bx, by, bz, .017), 'chest', STEEL);
    B.add(rod([x * .15, .48, -.29], [x * .18, .90, -.31], .052, 14), 'chest', FRAME); B.add(ringG(.056, .012, x * .18, .875, -.308), 'chest', rust); B.add(drum(.040, .012, x * .181, .906, -.311, 'y', 12), 'chest', DARK); for (const h of [.55, .66, .77]) B.add(ringG(.058, .007, x * (.155 + (h - .48) * .07), h, -.294), 'chest', DARK);
    B.add(rod([x * .30, .60, -.10], [x * .43, .55, -.02], .06, 12), 'chest', FRAME); }
  B.add(plate([[.68, .24, .19, -.05], [.79, .17, .15, -.06]], .35, PI - .35 + PI * 0, .02, 16), 'chest', trim); B.add(plate([[.66, .26, .20, -.05], [.80, .19, .16, -.07]], PI - .3, PI * 2 + .3, .024, 18), 'chest', main);
  // small head sunk between the shoulders, behind a cage
  B.add(rod([0, -.07, 0], [0, .05, 0], .065, 14), 'head', RUBBER);
  B.add(loft([[.0, .095, .10, .02, 0, 3], [.085, .125, .125, .02, 0, 3], [.165, .085, .09, .0]], 20), 'head', DARK);
  B.add(plate([[.095, .140, .150, .014], [.15, .122, .128, .008], [.195, .07, .08, -.005]], -.25, PI + .25, .022, 16), 'head', main);
  B.add(plate([[-.005, .11, .145, .025], [.05, .138, .160, .02]], F - 1.3, F + 1.3, .02, 14), 'head', trim);
  B.add(plate([[.056, .136, .158, .020], [.094, .140, .160, .018]], F - 1.0, F + 1.0, .008, 16), 'head', GLOW);
  for (const x of [-.055, 0, .055]) B.add(rod([x, .035, .198 - Math.abs(x) * .28], [x, .115, .195 - Math.abs(x) * .3], .0085, 7), 'head', STEEL);
  for (const [s, x] of [['L', 1], ['R', -1]]) {
    arm(B, S, s, x, main, trim, 1.75);
    const ua = 'ua' + s, fa = 'fa' + s, a = x > 0 ? 0 : PI;
    B.add(plate([[-.13, .185, .185, 0, x * .04], [.02, .19, .20, 0, x * .04], [.12, .14, .16, 0, x * .02], [.165, .05, .06]], a - 2.0, a + 2.0, .032, 18), ua, main, [.015, -9]);
    B.add(plate([[-.165, .198, .198, 0, x * .04], [-.11, .203, .203, 0, x * .04]], a - 1.85, a + 1.85, .016, 18), ua, black);
    for (const z of [-.11, 0, .11]) B.add(bolt(x * (.225 - Math.abs(z) * .3), -.045, z, .019, 'x'), ua, STEEL);
    B.add(loft([[-.08, .072, .078], [-.19, .120, .125, 0, 0, 3], [-S.fore + .08, .110, .115, 0, 0, 3], [-S.fore + .04, .072, .075]], 22), fa, main, [-.215, -9]); B.add(ringG(.118, .016, 0, -.30, 0, 'y', 22), fa, black);
    B.add(rod([x * .10, -.02, -.09], [x * .09, -.24, -.115], .020), fa, STEEL);
    B.add(loft([[-S.fore + .05, .085, .09, 0, 0, 3.5], [-S.fore - .03, .135, .14, .005, 0, 4], [-S.fore - .15, .128, .132, .01, 0, 4]], 22, .016), fa, trim, [-S.fore - .07, -9]);
    for (const u of [-.072, -.024, .024, .072]) B.add(loft([[-S.fore - .185, .018, .030, .075, u, 3], [-S.fore - .10, .022, .045, .10, u, 3], [-S.fore - .05, .018, .025, .125, u, 3]], 10, .005), fa, STEEL);
  }
}

function lobber(B) {
  const S = SPEC.lobber, main = paint(0x8c3528, .46), trim = paint(0xc3b390, .52), dk = paint(0x33383d, .55);
  legs(B, S, trim, main, 1.0, [.07, .25]);
  B.add(loft([[-.07, .09, .065], [-.01, .15, .095], [.08, .11, .075]], 18), 'pelvis', FRAME);
  // a split skirt of plates: the silhouette that says "thrower"
  for (const [a, w] of [[F - .62, .42], [F + .62, .42], [BK - .75, .50], [BK + .75, .50], [0, .40], [PI, .40]]) { B.add(plate([[-.29, .235, .185], [-.12, .20, .15], [.055, .145, .105]], a - w, a + w, .014, 8), 'pelvis', main, [-.215, -9]); B.add(plate([[-.305, .243, .192], [-.275, .237, .187]], a - w, a + w, .020, 8), 'pelvis', trim); }
  B.add(ringG(.135, .016, 0, .05, 0), 'pelvis', BRASS);
  B.add(rod([0, -.03, -.015], [0, .20, -.02], .042), 'chest', FRAME); for (let i = 0; i < 4; i++) B.add(ringG(.070 + i * .006, .015, 0, .02 + i * .04, -.008), 'chest', RUBBER);
  for (const [y, w] of [[.03, .105], [.10, .115]]) B.add(plate([[y, w, .10, 0], [y + .058, w + .012, .108, 0]], F - 1.05, F + 1.05, .018, 10), 'chest', y > .05 ? trim : dk);
  for (const x of [-1, 1]) B.add(rod([x * .12, -.04, -.03], [x * .16, .22, -.04], .026), 'chest', DARK);
  B.add(loft([[.16, .10, .085], [.32, .18, .12], [.47, .185, .115, -.01], [.56, .10, .08, -.012]], 22), 'chest', DARK);
  B.add(plate([[.20, .12, .12, .008], [.34, .205, .158, .002], [.46, .21, .15, -.004], [.535, .15, .11, -.006]], F - 1.3, F + 1.3, .020, 18), 'chest', trim, [.29, 0]);
  B.add(plate([[.40, .222, .170, -.004], [.47, .222, .164, -.006]], F - 1.45, F + 1.45, .010, 18), 'chest', main);
  B.add(drum(.050, .035, 0, .335, .148, 'z', 18), 'chest', FRAME); B.add(ringG(.043, .009, 0, .335, .168, 'z'), 'chest', BRASS); B.add(drum(.030, .016, 0, .335, .164, 'z', 16), 'chest', HOT);
  for (const x of [-1, 1]) for (const y of [.50, .24]) B.add(bolt(x * (y > .4 ? .13 : .09), y, y > .4 ? .116 : .122), 'chest', STEEL);
  // the magazine on its back: three spare discs standing in a rack
  B.add(loft([[.16, .14, .07, -.17, 0, 3.4], [.30, .19, .09, -.18, 0, 3.4], [.44, .13, .07, -.17, 0, 3.4]], 18), 'chest', main, [.30, 0]);
  for (let i = 0; i < 3; i++) { const x = (i - 1) * .11, y = i === 1 ? .66 : .60, z = -.20; B.add(ringG(.092, .019, x, y, z, 'x', 24), 'chest', FRAME); B.add(ringG(.066, .009, x, y, z, 'x', 24), 'chest', GLOW); B.add(drum(.030, .022, x, y, z, 'x', 12), 'chest', BRASS); B.add(rod([x, y - .12, z + .02], [x, .40, -.17], .012), 'chest', STEEL); }
  for (const x of [-1, 1]) B.add(plate([[.40, .205, .19, -.04], [.55, .175, .17, -.06], [.60, .12, .13, -.07]], BK + x * .9 - .35, BK + x * .9 + .35, .016, 8), 'chest', dk);
  B.add(plate([[.50, .12, .095], [.585, .085, .075]], -.2, PI * 2 - 1.7, .012, 22), 'chest', FRAME);
  // head: tall dome with one big lens
  B.add(rod([0, -.05, -.005], [0, .07, -.005], .030), 'head', FRAME); for (let i = 0; i < 3; i++) B.add(ringG(.044, .010, 0, -.022 + i * .027, -.004), 'head', RUBBER);
  B.add(loft([[.055, .060, .065], [.085, .100, .102, 0, 0, 2.2], [.19, .108, .108, 0, 0, 2], [.255, .085, .085, 0, 0, 2], [.29, .042, .042, 0, 0, 2]], 24), 'head', trim, [.19, 0]);
  B.add(plate([[.215, .116, .118], [.262, .094, .096], [.298, .048, .050]], -.2, PI * 2 - .2 - 0.001, .012, 24), 'head', main);
  B.add(drum(.058, .05, 0, .15, .095, 'z', 22), 'head', FRAME); B.add(ringG(.050, .011, 0, .15, .123, 'z', 22), 'head', BRASS); B.add(drum(.042, .016, 0, .15, .120, 'z', 18), 'head', GLOW); B.add(ringG(.017, .003, 0, .15, .128, 'z', 14), 'head', DARK);
  for (const x of [-1, 1]) { B.add(drum(.019, .03, x * .066, .105, .082, 'z', 10), 'head', FRAME); B.add(drum(.010, .006, x * .066, .105, .100, 'z', 8), 'head', HOT); B.add(drum(.038, .025, x * .108, .15, -.01), 'head', dk); }
  B.add(plate([[.135, .122, .122], [.168, .122, .122]], PI - .5, PI * 2 + .5, .010, 20), 'head', dk);
  B.add(rod([0, .29, 0], [0, .37, -.02], .007, 6), 'head', STEEL); B.add(drum(.014, .02, 0, .375, -.021, 'y', 8), 'head', HOT);
  for (const [s, x] of [['L', 1], ['R', -1]]) {
    arm(B, S, s, x, main, trim, 1.05);
    B.add(plate([[-.075, .082, .085, 0, x * .008], [.0, .090, .094, 0, x * .008], [.055, .060, .066], [.072, .02, .024]], x > 0 ? -2.1 : PI - 2.1, x > 0 ? 2.1 : PI + 2.1, .016, 16), 'ua' + s, main); B.add(ringG(.072, .010, x * .012, -.06, 0), 'ua' + s, BRASS);
    B.add(loft([[-.065, .044, .048], [-.15, .060, .064], [-S.fore + .06, .050, .052]], 16), 'fa' + s, s === 'R' ? main : trim, [-.13, -9]);
    B.add(loft([[-S.fore + .05, .032, .034], [-S.fore + .005, .046, .040, 0, 0, 3.4], [-S.fore - .035, .042, .030, 0, 0, 3.4]], 14), 'fa' + s, FRAME);
    for (const u of [-.028, 0, .028]) { B.add(rod([u, -S.fore - .02, .012], [u, -S.fore - .075, .028], .0095, 7), 'fa' + s, FRAME); B.add(rod([u, -S.fore - .075, .028], [u * .9, -S.fore - .11, .010], .0085, 7), 'fa' + s, STEEL); }
    B.add(rod([-x * .04, -S.fore + .01, .025], [-x * .05, -S.fore - .06, .040], .011, 7), 'fa' + s, STEEL);
    if (s === 'R') { for (const u of [-1, 1]) B.add(rod([u * .055, -.10, -.02], [u * .062, -S.fore - .02, -.045], .011), 'fa' + s, STEEL); B.add(plate([[-S.fore + .04, .075, .080], [-.09, .078, .084]], BK - 1, BK + 1, .012, 10), 'fa' + s, dk); }
  }
}

const cache = {};
export function geometry(type) { if (!cache[type]) { const B = builder(); ({ darter, crusher, lobber })[type](B); cache[type] = B.done(); } return cache[type]; }

// ---- one material for a whole machine: paint chips off edges to primer and steel, dust settles on top and low down
export function material(u) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true });
  m.onBeforeCompile = s => { Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 surf; attribute vec3 wear; varying vec4 vSurf; varying vec3 vWear, vB, vW, vWN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSurf = surf; vWear = wear; vB = position + vec3(skinIndex.x * 1.7, skinIndex.x * .9, 0.);').replace('#include <skinning_vertex>', '#include <skinning_vertex>\nvW = (modelMatrix * vec4(transformed, 1.)).xyz; vWN = normalize(mat3(modelMatrix) * objectNormal);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec4 vSurf; varying vec3 vWear, vB, vW, vWN; uniform vec3 uEye; uniform float uPow, uFlash, uGround, uSeed, uDead;
float fh(vec3 p){ p = fract(p * vec3(.1031,.1030,.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x+p.y)*p.z); }
float fn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(mix(fh(i),fh(i+vec3(1,0,0)),f.x), mix(fh(i+vec3(0,1,0)),fh(i+vec3(1,1,0)),f.x), f.y), mix(mix(fh(i+vec3(0,0,1)),fh(i+vec3(1,0,1)),f.x), mix(fh(i+vec3(0,1,1)),fh(i+vec3(1,1,1)),f.x), f.y), f.z); }
float fRough, fMetal, fH;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{ vec3 q = vB + uSeed; float big = fn(q * 7.), mid = fn(q * 26.), fine = fn(q * 90.), grain = fn(q * 260.), px = length(fwidth(vB)), near = smoothstep(.006, .0015, px);
  fRough = vSurf.x + (big - .5) * .22 + (mid - .5) * .10; fMetal = vSurf.y; fH = (grain - .5) * .00012 * near;
  if (vSurf.w > .5) {
    diffuseColor.rgb *= .84 + .34 * big + .08 * (fine - .5);
    float wv = mid * .62 + fine * .38 + vWear.x * .20 + (big - .5) * .22, chip = smoothstep(.69, .76, wv), deep = smoothstep(.77, .82, wv);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.16,.085,.048) * (.7 + .6 * grain), chip); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.34,.34,.35), deep);
    fMetal = mix(fMetal, .85, deep); fRough = mix(fRough, .34, deep); fH -= chip * .0005;
    float sc = smoothstep(.80, .92, fn(q * vec3(240., 14., 240.) + fn(q * 9.) * 6.)) * smoothstep(.45, .7, fn(q * 11. + 3.)) * near; diffuseColor.rgb += .10 * sc; fRough -= .12 * sc;
    float sd = 9.; if (vWear.y > -8.) sd = abs(vB.y - floor(vB.x / 1.0 + .5) * 0. - vWear.y - floor((vB.x + .85) / 1.7) * .9); if (vWear.z > -8.) sd = min(sd, abs(vB.x - floor((vB.x + .85) / 1.7) * 1.7 - vWear.z));
    float groove = smoothstep(.0042, .0016, sd), lip = smoothstep(.010, .005, sd) - groove; diffuseColor.rgb *= 1. - .72 * groove; diffuseColor.rgb *= 1. + .28 * lip; fRough = mix(fRough, .8, groove); fH -= groove * .0012;
  }
  float drip = smoothstep(.62, .86, fn(q * vec3(55., 5., 55.))) * smoothstep(.35, .8, big) * (1. - abs(vWN.y)); diffuseColor.rgb *= 1. - .30 * drip; fRough += .1 * drip;
  float h = vW.y - uGround, dust = clamp(smoothstep(.55, .95, vWN.y) * .55 + smoothstep(.55, .02, h) * .65, 0., 1.) * smoothstep(.25, .65, big * .5 + mid * .5); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.30,.215,.13) * (.8 + .4 * grain), dust * .75); fRough = mix(fRough, .93, dust); fMetal *= 1. - dust * .8;
  diffuseColor.rgb *= mix(.62, 1., smoothstep(-.05, .9, h)) * mix(.80, 1., smoothstep(-.9, .4, vWN.y)); diffuseColor.rgb *= 1. - .45 * uDead * smoothstep(.3, .7, mid); }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(fRough, .12, 1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = clamp(fMetal, 0., 1.);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n{ vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition), r1 = cross(dy, normal), r2 = cross(normal, dx); float det = dot(dx, r1); vec2 d = vec2(dFdx(fH), dFdy(fH)); vec3 g = sign(det) * (d.x * r1 + d.y * r2); normal = normalize(abs(det) * normal - g); }')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n{ if (vSurf.z > .5) { float core = vSurf.z > 1.5 ? 1.35 : 1.; totalEmissiveRadiance = uEye * uPow * core * (.85 + .3 * fn(vB * 140.)); diffuseColor.rgb = vec3(.01); } float rim = pow(1. - abs(dot(normal, normalize(vViewPosition))), 2.); totalEmissiveRadiance += vec3(1., .82, .6) * uFlash * (.10 + .9 * rim); }'); };
  m.customProgramCacheKey = () => 'foe'; return m;
}
// one machine's mesh and bones, to hang under a bot's tilt group
export function makeBody(type) {
  const u = { uEye: { value: new THREE.Color(0x88bbff) }, uPow: { value: 1 }, uFlash: { value: 0 }, uGround: { value: 0 }, uSeed: { value: 0 }, uDead: { value: 0 } };
  const geo = geometry(type), mesh = new THREE.SkinnedMesh(geo, material(u)), bones = BONES.map(n => { const b = new THREE.Bone(); b.name = n; return b; });
  mesh.bind(new THREE.Skeleton(bones, bones.map(() => new THREE.Matrix4())), new THREE.Matrix4()); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false;
  return { type, mesh, bones, u, tris: geo.userData.tris };
}
