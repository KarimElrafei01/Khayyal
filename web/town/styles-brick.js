// The red-brick quarter: concrete frames with brick infill, never finished. Six house types (about 150 lots), pigeon towers on some.
import { SHOP_H, FLOOR_H, heightOf } from './plan.js';
import { makeFrame, box, wbox, slope, put, col, mul, jit, pick } from './buildings-core.js';
import { wallRow, windowUnit, groundFloor, sootBand, T, dishL, acL, acTint } from './buildings-facade.js';
import { balcony, hash, boxOf, UVQ } from './styles-kit.js';

const BRICK = [[1.12, .95, .84], [1.0, .82, .68], [1.2, 1.02, .88], [.93, .76, .66], [1.05, .72, .55]];
const PAINT = ['#4f9c98', '#d9a441', '#c96f6a', '#6d8fc4', '#8fae6b', '#d98a4e', '#e5d9bb', '#8a6fa8'].map(col);
const WOODS = ['#3c2a1c', '#2c4a34', '#55341e', '#27455a', '#6a4426'].map(col);
export const brickVariant = l => Math.floor(hash(l.seed, 7) * 6); // 0 plain infill, 1 painted, 2 cantilevered, 3 balcony stack, 4 raw top, 5 rendered below
const pigeon = l => { const W = l.x1 - l.x0, D = l.z1 - l.z0; if (hash(l.seed, 11) > .24 || W < 7 || D < 7) return null;
  // toward the back: away from the first face
  const f = l.faces[0] || '+z', x = f === '+x' ? l.x0 + 2.2 : f === '-x' ? l.x1 - 2.2 : (hash(l.seed, 12) < .5 ? l.x0 + 2.2 : l.x1 - 2.2), z = f === '+z' ? l.z0 + 2.2 : f === '-z' ? l.z1 - 2.2 : (hash(l.seed, 13) < .5 ? l.z0 + 2.2 : l.z1 - 2.2);
  return { x, z, h: 4.6 + hash(l.seed, 14) * 1.8 }; };
const jetty = l => brickVariant(l) === 2 ? .7 : 0;
const rebar = (B, F, u, d, v, r) => { for (const [du, dd] of [[-.09, -.07], [.09, -.07], [0, .05]]) { const h = .7 + r() * 1.1; box(B.paint, F, u + du - .011, u + du + .011, v, v + h, d + dd - .011, d + dd + .011, [.3, .15, .08], 'fr'); if (r() < .3) box(B.paint, F, u + du - .011, u + du + .14, v + h - .02, v + h, d + dd - .011, d + dd + .011, [.3, .15, .08], 'ft'); } };

function facade(C, lc, F, idx) {
  const { r, l } = lc, { B, I } = C, L = F.L, TOP = lc.TOP, up = l.floors - 1, v = lc.v, brick = lc.wall, frame = lc.stone, main = idx === 0;
  if (l.shops && L > 5 && (main || r() < .4)) groundFloor(C, lc, F, { fascia: v === 1 || v === 5 ? lc.paint : frame, plinth: [.3, .3, .3], stoneCol: [.5, .5, .48], course: frame, courseBucket: 'concrete', courseOut: .3, wallBucket: 'concrete', shutP: main ? .42 : .8, awnP: .22, signFrame: [.12, .12, .12], pierW: .5 });
  else { // closed ground floor: a painted door and barred windows
    const du = 1 + r() * Math.max(.1, L - 3), ops = [{ u0: du, u1: du + 1.2, v0: 0, v1: 2.6 }]; for (let u = 1.2; u < L - 1.2; u += 2.8) if (Math.abs(u - du - .6) > 2) ops.push({ u0: u - .55, u1: u + .55, v0: 1.5, v1: 2.8 });
    ops.sort((a, b) => a.u0 - b.u0); wallRow(B.plaster, F, 0, SHOP_H, ops, mul(lc.paint, .85), .3);
    for (const o of ops) { if (o.v0 === 0) box(B.metal, F, o.u0, o.u1, 0, o.v1, -.22, -.16, mul(pick(r, WOODS), 1.4), 'f'); else { put(I.glass, F, (o.u0 + o.u1) / 2, (o.v0 + o.v1) / 2, -.18, 0, o.u1 - o.u0, o.v1 - o.v0, 1, r() < .25 ? [1, .6, .26] : [.03, .035, .04]); for (let k = 0; k < 5; k++) box(B.metal, F, o.u0 + .1 + k * .22, o.u0 + .13 + k * .22, o.v0, o.v1, -.1, -.07, [.08, .07, .06], 'f'); } }
    box(B.concrete, F, 0, L, SHOP_H - .1, SHOP_H + .15, -.05, .22, frame, 'fbt');
  }
  const j = jetty(l), Fu = j ? makeFrame(l, F.face, j) : F, UL = Fu.L;
  const nb = Math.max(2, Math.round(UL / 3.3)), bw = UL / nb;
  const openTop = v === 4 ? Math.min(up - 2, 2) : lc.openTop, painted = v === 1 ? [1 + Math.floor(r() * (up - 1)), 1 + Math.floor(r() * up)] : [], rendered = v === 5 ? Math.min(up - openTop, 2 + Math.floor(r() * 3)) : 0;
  const stackBay = v === 3 ? (r() < .5 ? 0 : nb - 1) : -1, balBay = [...Array(nb)].map(() => r() < (v === 3 ? .45 : .22));
  if (j) { box(B.concrete, F, 0, L, SHOP_H - .12, SHOP_H + .18, -.05, j, mul(frame, .85), 'fbtlr'); for (let q = 0; q <= nb; q++) { const u = Math.min(L - .2, Math.max(.2, q * L / nb)); for (let s = 0; s < 2; s++) box(B.concrete, F, u - .14, u + .14, SHOP_H - .34 - .2 * s, SHOP_H - .12 - .2 * s, 0, j * (.75 - .35 * s), frame, 'flrb'); } }
  for (let k = 1; k <= up; k++) {
    const b = SHOP_H + (k - 1) * FLOOR_H, bare = k > up - openTop;
    if (bare) { // frame only: a dark floor, half walls, planks
      B.paint.quad(Fu.P(0, b, -1.3), Fu.P(UL, b, -1.3), Fu.P(UL, b + FLOOR_H, -1.3), Fu.P(0, b + FLOOR_H, -1.3), Fu.N, [.03, .026, .022]);
      B.concrete.quad(Fu.P(0, b + .17, -1.3), Fu.P(UL, b + .17, -1.3), Fu.P(UL, b + .17, 0), Fu.P(0, b + .17, 0), [0, 1, 0], mul(frame, .7));
      for (let q = 0; q < nb; q++) { const z = r(); if (z < .55) { const ww = bw * (.4 + r() * .55), a = q * bw + .2 + r() * Math.max(0, bw - ww - .4), h = .5 + r() * 1.2; box(B.brick, Fu, a, a + ww, b + .17, b + .17 + h, -.24, 0, brick, 'fktlr'); } else if (z < .7) box(B.wood, Fu, q * bw + .3, q * bw + bw - .3, b + .9, b + 1.02, .02, .08, [.45, .32, .18], 'fktb'); }
    } else {
      const ops = [], spec = [];
      for (let q = 0; q < nb; q++) { const uc = (q + .5) * bw, stack = q === stackBay, door = stack || balBay[q]; spec.push({ door, stack, uc }); ops.push(door ? { u0: uc - .6, u1: uc + .6, v0: b + .18, v1: b + 2.35 } : { u0: uc - .62, u1: uc + .62, v0: b + 1.0, v1: b + 2.3 }); }
      const isPaint = painted.includes(k), isRender = k <= rendered, wallB = isPaint || isRender ? B.plaster : B.brick;
      wallRow(wallB, Fu, b, b + FLOOR_H, ops, isPaint ? lc.paint : isRender ? lc.paint : brick, T);
      ops.forEach((o, q) => {
        const s = spec[q], unglazed = !s.door && r() < .12, shutters = !s.door && r() < .35;
        windowUnit(C, lc, Fu, { ...o, tier: 2, hi: false, bare: unglazed, frame: r() < .75 ? pick(r, [[.55, .55, .52], [.7, .68, .62], [.2, .28, .22]]) : null, gd: -.24, sill: !s.door, sillCol: frame, ac: .24, dish: .08, shutP: shutters ? 1 : 0, stain: r() < .5 });
        if (unglazed) box(B.wood, Fu, o.u0 + .1, o.u1 - .1, o.v0, o.v1 - .15, -.2, -.14, mul(pick(r, WOODS), 1.3), 'f');
        else if (!s.door && r() < .1) put(I.cloth, Fu, s.uc, (o.v0 + o.v1) / 2, -.1, 0, 1.2, 1.3, 1, jit(pick(r, [[.45, .2, .16], [.2, .3, .42], [.5, .4, .2], [.55, .52, .46]]), r, .1));
      });
      for (const s of spec) if (s.door) {
        const y = b + .18, wd = Math.min(bw - .25, s.stack ? 2.9 : 2.0), D = s.stack ? 1.1 : .8, q = r();
        if (q < .16 && s.stack) { // closed in with aluminium and glass
          balcony(C, Fu, s.uc, y, wd, D, { kind: 'solid', color: brick, bucket: 'brick', h: .95, slab: frame }); B.sglass.quad(Fu.P(s.uc - wd / 2, y + 1.02, D - .06), Fu.P(s.uc + wd / 2, y + 1.02, D - .06), Fu.P(s.uc + wd / 2, y + 2.5, D - .06), Fu.P(s.uc - wd / 2, y + 2.5, D - .06), Fu.N, [1, 1, 1]);
          for (let a = 0; a <= 4; a++) box(B.metal, Fu, s.uc - wd / 2 + a * wd / 4 - .025, s.uc - wd / 2 + a * wd / 4 + .025, y + 1.02, y + 2.5, D - .08, D - .02, [.6, .6, .58], 'flr'); box(B.metal, Fu, s.uc - wd / 2, s.uc + wd / 2, y + 2.48, y + 2.58, 0, D, [.55, .55, .52], 'ftb');
        } else {
          const kind = q < .45 ? 'iron' : 'solid', paint = r() < .3;
          balcony(C, Fu, s.uc, y, wd, D, { kind, color: paint ? pick(r, PAINT) : q < .7 ? brick : mul(frame, 1.1), bucket: paint ? 'plaster' : q < .7 ? 'brick' : 'concrete', slab: frame, th: .16, h: .95 + r() * .1, step: .2 });
          const z = r(); if (z < .34) { // washing on a line in front
            const ly = y + 1.0; for (let a = 0, u = s.uc - wd / 2 + .28; u < s.uc + wd / 2 - .2; u += .42 + r() * .2, a++) { const t = r(), c = jit(pick(r, PAINT), r, .15); if (t < .4) put(I.shirt, Fu, u, ly, D + .05, (r() - .5) * .3, .85, .85, 1, c); else if (t < .65) put(I.trou, Fu, u, ly, D + .05, (r() - .5) * .3, .8, .8, 1, mul(c, .6)); else if (t < .85) put(I.sheet, Fu, u, ly, D + .05, 0, .5, .7, 1, c); }
          } else if (z < .46) put(I.sheet, Fu, s.uc, y + 1.0, D + .03, 0, Math.min(1.4, wd - .4), .7, 1, jit(pick(r, PAINT), r, .12));
          else if (z < .58) put(dishL(C, 2), Fu, s.uc + wd * .3, y + 1.0, D, (r() - .5) * .8, .9, .9, .9, [.8, .8, .76]);
          else if (z < .68) for (let a = 0; a < 3; a++) put(I.plant, Fu, s.uc - wd / 3 + a * wd / 3, y, D - .35, r() * 6, .38, .38, .38, [.85, .95, .8]);
        }
      }
    }
    // concrete slab edge of every floor, the unmistakable frame
    box(B.concrete, Fu, 0, UL, b - .16, b + .17, -.3, .09, frame, 'fbt');
  }
  const colTop = TOP + (main ? .9 + r() * .7 : .6);
  for (let q = 0; q <= nb; q++) { const u = Math.min(UL - .2, Math.max(.2, q * bw)); box(B.concrete, Fu, u - .19, u + .19, j ? SHOP_H : 0, colTop, -.2, .11, frame, 'flrk'); if (r() < .8) rebar(B, Fu, u, -.05, colTop, r); }
  box(B.concrete, Fu, 0, UL, TOP - .15, TOP + .24, -.3, .1, frame, 'fbt');
  // parapet: a few courses of brick, left ragged
  for (let q = 0; q < nb; q++) if (openTop === 0 || r() < .5) { const a = q * bw + .2, e = (q + 1) * bw - .2, h = r() < .25 ? .35 + r() * .3 : .7; box(B.brick, Fu, a, e, TOP + .24, TOP + .24 + h, -.22, 0, brick, 'fktlr'); }
  if (v === 0 && r() < .5) { const u = r() < .5 ? .5 : UL - .5; box(B.paint, Fu, u - .06, u + .06, .3, TOP, .1, .2, [.2, .2, .2], 'flr'); }
  if (v === 1) for (let k = 0; k < 2; k++) { const u = .4 + r() * (UL - 2.6), y = SHOP_H + Math.floor(r() * up) * FLOOR_H + .2; box(B.plaster, Fu, u, u + 1 + r() * 1.2, y, y + .5 + r() * .5, -.01, .012, pick(r, PAINT), 'f'); }
}
function extras(C, lc) {
  const { l, r } = lc, { B, I } = C, t = lc.TOP + .05, p = pigeon(l);
  if (lc.v === 2) for (const f of l.faces) { const F = makeFrame(l, f); B.concrete.quad(F.P(0, t, -.3), F.P(F.L, t, -.3), F.P(F.L, t, .7), F.P(0, t, .7), [0, 1, 0], [.36, .34, .3]); for (const [u, s] of [[0, -1], [F.L, 1]]) box(B.brick, F, u - .02, u + .02, SHOP_H, lc.TOP, 0, .7, lc.wall, s < 0 ? 'l' : 'r'); }
  if (p) { // pigeon tower: stilts, a tapering painted coop with holes and perches, a flag
    const c = pick(r, PAINT), c2 = pick(r, [[.75, .72, .62], [.5, .1, .08], [.08, .2, .4]]), leg = 1.6, y0 = t + leg, y1 = t + p.h, { x, z } = p;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) wbox(B.wood, x + sx * .8 - .07, x + sx * .8 + .07, t, y0, z + sz * .8 - .07, z + sz * .8 + .07, [.4, .28, .16], 'fklr');
    for (const sz of [-1, 1]) B.wood.quad([x - .8, t + .2, z + sz * .8], [x - .66, t + .2, z + sz * .8], [x + .8, y0 - .2, z + sz * .8], [x + .66, y0 - .2, z + sz * .8], [0, 0, sz], [.4, .28, .16]);
    wbox(B.wood, x - 1.1, x + 1.1, y0 - .1, y0, z - 1.1, z + 1.1, [.45, .32, .18], 'fkltrb');
    const n = 3, h = (y1 - y0) / n; for (let k = 0; k < n; k++) { const w = 1.0 - k * .13, ya = y0 + k * h; wbox(B.plaster, x - w, x + w, ya, ya + h - .12, z - w, z + w, k % 2 ? c2 : c, 'fklr'); wbox(B.wood, x - w - .14, x + w + .14, ya + h - .12, ya + h, z - w - .14, z + w + .14, [.45, .32, .18], 'fkltrb');
      for (let a = -2; a <= 2; a++) for (const s of [-1, 1]) { const u = a * w * .38; wbox(B.paint, x + u - .08, x + u + .08, ya + .3, ya + .52, z + s * w - (s > 0 ? 0 : .012), z + s * w + (s > 0 ? .012 : 0), [.01, .008, .006], s > 0 ? 'f' : 'k'); wbox(B.paint, x + s * w - (s > 0 ? 0 : .012), x + s * w + (s > 0 ? .012 : 0), ya + .3, ya + .52, z + u - .08, z + u + .08, [.01, .008, .006], s > 0 ? 'r' : 'l'); } }
    wbox(B.paint, x - .02, x + .02, y1, y1 + 1.8, z - .02, z + .02, [.3, .2, .1], 'fklr'); B.plaster.quad([x, y1 + 1.3, z], [x + .8, y1 + 1.4, z], [x + .8, y1 + 1.75, z], [x, y1 + 1.8, z], [0, 0, 1], pick(r, PAINT)); B.plaster.quad([x, y1 + 1.3, z], [x + .8, y1 + 1.4, z], [x + .8, y1 + 1.75, z], [x, y1 + 1.8, z], [0, 0, -1], pick(r, PAINT));
  }
  // left-over bricks and a column stub with rebar in the middle of the roof
  const cx = (l.x0 + l.x1) / 2 + (r() - .5) * 2, cz = (l.z0 + l.z1) / 2 + (r() - .5) * 2; for (let k = 0; k < 3; k++) wbox(B.brick, cx - .7 + k * .12, cx + .7 - k * .12, t + k * .22, t + (k + 1) * .22, cz - .4, cz + .4, lc.wall, 'fkltr');
}
export const redbrick = {
  setup(lc, r) {
    lc.v = brickVariant(lc.l); lc.wall = jit(pick(r, BRICK), r, .06); lc.stone = jit(pick(r, [[.62, .6, .55], [.5, .47, .42], [.7, .66, .58]]), r, .06); lc.trim = lc.stone; lc.paint = jit(pick(r, PAINT), r, .06); lc.balcCol = lc.stone; lc.frameCol = null; lc.shutP = 0; lc.shutCol = jit(pick(r, WOODS), r, .1); lc.P.lit = .06 + r() * .14; lc.P.curtain = .2; lc.openTop = r() < .45 ? 1 : 0;
    const brickLin = [.3 * lc.wall[0], .13 * lc.wall[1], .075 * lc.wall[2]]; lc.far = { wall: lc.v === 5 || (lc.v === 1 && r() < .5) ? mul(lc.paint, .9) : brickLin, trim: mul(lc.stone, .7), bay: 3.3, winW: 1.25, winH: 1.35, sill: 1.0 };
  },
  facade, extras,
  colliders(l) {
    const t = heightOf(l) - .95, o = [boxOf(l.x0, l.x1, 0, t, l.z0, l.z1)], j = jetty(l), p = pigeon(l);
    if (j) for (const f of l.faces) { const F = makeFrame(l, f), a = F.P(0, 0, 0), b = F.P(F.L, 0, j); o.push(boxOf(Math.min(a[0], b[0]), Math.max(a[0], b[0]), SHOP_H - .12, t, Math.min(a[2], b[2]), Math.max(a[2], b[2]))); }
    if (p) o.push(boxOf(p.x - 1.1, p.x + 1.1, t + 1.5, t + p.h, p.z - 1.1, p.z + 1.1));
    return o;
  },
};
