// Soft things for balconies: garments hung on a line (sheet, shirt, trousers), curtains, and potted plants with leaf cards.
// All geometry is authored in metres, local +z outward, hanging items have their origin on the line (top centre) and hang down -y.
import * as THREE from 'three';

class Soup { // tiny triangle soup builder with per-vertex colour
  constructor() { this.p = []; this.c = []; this.i = []; }
  grid(bl, br, tr, tl, nx, ny, zf, col = [1, 1, 1], colf) {
    const base = this.p.length / 3;
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
      const u = i / nx, v = j / ny;
      const x = (bl[0] * (1 - u) + br[0] * u) * (1 - v) + (tl[0] * (1 - u) + tr[0] * u) * v, y = (bl[1] * (1 - u) + br[1] * u) * (1 - v) + (tl[1] * (1 - u) + tr[1] * u) * v;
      this.p.push(x, y, zf ? zf(u, v, x, y) : 0); const cc = colf ? colf(u, v) : col; this.c.push(cc[0], cc[1], cc[2]);
    }
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = base + j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1; this.i.push(a, b, d, a, d, c); }
  }
  geo(tris) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setIndex(this.i); g.computeVertexNormals(); g.userData.tris = this.i.length / 3; void tris; return g; }
}
// cloth folds: vertical pleats that open toward the hem, a little drape toward the line
const fold = (amp, freq, ph = 0) => (u, v) => Math.sin(u * freq + ph) * amp * (.25 + .75 * (1 - v)) + (1 - v) * (1 - v) * .006;

export const makeCloth = () => { // curtains, rugs, sheets inside windows: 1 x 1, origin centre
  const s = new Soup(); s.grid([-.5, -.5], [.5, -.5], [.5, .5], [-.5, .5], 6, 3, (u, v) => Math.sin(u * 31.4 + v * 1.5) * .035 * (.4 + .6 * (1 - v)) + Math.sin(u * 11) * .012, [1, 1, 1], (u, v) => { const k = .84 + .16 * Math.cos(u * 31.4 + v * 1.5); return [k, k, k]; }); return s.geo();
};
export const makeSheet = () => { // a bedsheet or towel: 1 wide x 1.1 tall, top edge on the line
  const s = new Soup(); s.grid([-.5, -1.1], [.5, -1.1 - .04], [.5, 0], [-.5, 0], 9, 6, (u, v) => { const dv = 1 - v; return Math.sin(u * 22 + 1.1) * .03 * (.3 + .7 * dv) + Math.sin(u * 9) * .015 + .02 * (1 - dv) * 0; }, [1, 1, 1], (u, v) => { const k = .82 + .18 * Math.cos(u * 22 + 1.1) * (1 - v * .5); return [k, k, k * 1.0]; });
  return s.geo();
};
export const makeShirt = () => { // short-sleeved shirt hanging by its shoulders, .56 wide with sleeves, .66 tall
  const s = new Soup(), z = fold(.032, 18, .6); const tone = (u, v) => { const k = .84 + .16 * Math.cos(u * 18 + .6) * (1 - v * .4); return [k, k, k]; };
  s.grid([-.2, -.66], [.2, -.66], [.2, 0], [-.2, 0], 9, 6, z, [1, 1, 1], tone);
  s.grid([-.4, -.2], [-.2, -.34], [-.2, 0], [-.3, 0], 2, 2, (u, v) => .02 + z(u, v) * .6, [.92, .92, .92]);
  s.grid([.2, -.34], [.4, -.2], [.3, 0], [.2, 0], 2, 2, (u, v) => .02 + z(u, v) * .6, [.92, .92, .92]);
  return s.geo();
};
export const makeTrousers = () => { // waist at the line, two legs
  const s = new Soup(), z = fold(.034, 26, 1.4); const tone = (u, v) => { const k = .82 + .18 * Math.cos(u * 26 + 1.4); return [k, k, k]; };
  s.grid([-.22, -.2], [.22, -.2], [.22, 0], [-.22, 0], 8, 2, z, [1, 1, 1], tone);
  s.grid([-.25, -.92], [-.015, -.92], [-.015, -.2], [-.22, -.2], 6, 7, (u, v, x, y) => z(u, v) + (.01 - y * .01), [1, 1, 1], tone);
  s.grid([.015, -.92], [.25, -.92], [.22, -.2], [.015, -.2], 6, 7, (u, v, x, y) => z(u, v) + (.01 - y * .01), [1, 1, 1], tone);
  return s.geo();
};

// potted plant: tapered terracotta pot with a soil disc and 8 curved leaf cards, authored ~1.4 m tall at scale 1 (callers scale ~.35)
export const makePlant = () => {
  const s = new Soup(), pot = [.55, .13, .1], soil = [.09, .06, .04];
  const R0 = .32, R1 = .46, H = .7, N = 6;
  for (let k = 0; k < N; k++) { const a0 = k / N * Math.PI * 2, a1 = (k + 1) / N * Math.PI * 2, b = s.p.length / 3;
    s.p.push(Math.cos(a0) * R0, 0, Math.sin(a0) * R0, Math.cos(a1) * R0, 0, Math.sin(a1) * R0, Math.cos(a1) * R1, H, Math.sin(a1) * R1, Math.cos(a0) * R1, H, Math.sin(a0) * R1);
    for (let q = 0; q < 4; q++) s.c.push(pot[0] * (q < 2 ? .7 : 1), pot[1] * (q < 2 ? .7 : 1), pot[2] * (q < 2 ? .7 : 1)); s.i.push(b, b + 1, b + 2, b, b + 2, b + 3);
    const t = s.p.length / 3; s.p.push(0, H - .02, 0, Math.cos(a0) * (R1 - .03), H - .02, Math.sin(a0) * (R1 - .03), Math.cos(a1) * (R1 - .03), H - .02, Math.sin(a1) * (R1 - .03)); for (let q = 0; q < 3; q++) s.c.push(...soil); s.i.push(t, t + 2, t + 1); }
  // leaf cards: a bent diamond from the pot rim, dusty olive darkening toward the base
  const olive = [[.13, .15, .06], [.17, .18, .07], [.15, .16, .08]];
  for (let k = 0; k < 7; k++) { const a = k / 7 * Math.PI * 2 + (k % 2) * .3, tilt = .7 + (k % 3) * .35, len = .75 + (k % 4) * .1, w = .27 + (k % 3) * .05, ca = Math.cos(a), sa = Math.sin(a);
    const P = (t, side) => { const r = t * len * Math.sin(tilt) + .05, y = H + t * len * Math.cos(tilt) - t * t * .38 * len * Math.sin(tilt); const ww = w * Math.sin(Math.PI * Math.min(1, t * 1.15)) * (1 - t * .3) * side; return [ca * r - sa * ww, y, sa * r + ca * ww]; };
    const b = s.p.length / 3, ts = [0, .5, 1]; for (const t of ts) for (const sd of [-1, 1]) { const p = P(t, sd); s.p.push(...p); const o = olive[k % 3], m = .6 + .55 * t; s.c.push(o[0] * m, o[1] * m, o[2] * m); }
    for (let j = 0; j < 2; j++) { const q = b + j * 2; s.i.push(q, q + 1, q + 3, q, q + 3, q + 2); } }
  return s.geo();
};
