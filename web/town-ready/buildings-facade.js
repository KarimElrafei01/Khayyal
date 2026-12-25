// Facade grammar for the buildings module: shopfronts, windows, shutters, balconies and the four street styles.
import { SHOP_H, FLOOR_H } from './plan.js';
import { box, wbox, slope, archRing, archFill, archApex, put, clamp, lerp, col, mul, jit, mixc, pick } from './buildings-core.js';
import { SHOPS, signUV, AWN_PAL, goodsUV } from './buildings-tex.js';

// yellowed, dusty casings: sun-bleached cream to nicotine yellow, a few grey replacements
export const acTint = r => pick(r, [[.52, .4, .2], [.48, .4, .22], [.44, .38, .27], [.58, .5, .32], [.36, .33, .29], [.5, .36, .17]]);
export const tierOf = (lc, k) => k <= 2 ? 1 : 2;           // 1 = low Sculta piece, 2 = code geometry (the hero goes everywhere: detail depends on the floor only)
const selP = (C, key, tier) => key === 'balc18' && C.has.balc18Lo ? (tier < 2 ? C.pc.balc18Lo : null) : tier === 0 ? (C.has[key] ? C.pc[key] : C.has[key + 'Lo'] ? C.pc[key + 'Lo'] : null) : tier === 1 ? (C.has[key + 'Lo'] ? C.pc[key + 'Lo'] : C.has[key] && key !== 'shutter' && key !== 'surround' ? C.pc[key] : null) : null;
export const acL = (C, tier = 1) => selP(C, 'ac', tier) || C.I.ac, dishL = (C, tier = 1) => selP(C, 'dish', tier) || C.I.dish, tankL = (C, tier = 1) => selP(C, 'tank', tier) || C.I.tank;
export const sel = selP;
export const T = .5;          // facade slab thickness (so openings have real reveals)
const GD = .28;
const UVQ = [0, 0, 1, 0, 1, 1, 0, 1];
// soot / occlusion band on the wall: dark at the top edge v1, fading to v0
export const sootBand = (B, F, u0, u1, v0, v1, k = 1) => B.soot.quad(F.P(u0, v0, .012), F.P(u1, v0, .012), F.P(u1, v1, .012), F.P(u0, v1, .012), F.N, [k, k, k], UVQ);
const rustStreak = (B, F, u, vTop, len, w = .13) => B.decal.quad(F.P(u - w / 2, vTop - len, .016), F.P(u + w / 2, vTop - len, .016), F.P(u + w / 2, vTop, .016), F.P(u - w / 2, vTop, .016), F.N, [4.2, 2.1, .75], UVQ);               // glass depth behind the wall line

// ------------------------------------------------------------------ palettes (sRGB hex -> linear)
export const BELLE_WALLS = ['#e6d6ae', '#dcc388', '#e4cf8c', '#d6cab0', '#d8bf98', '#eadfc6', '#cdb27c'].map(col);
export const MODERN_WALLS = ['#b5a68e', '#a99c88', '#bcae98', '#a89f8c', '#b0a898', '#b9a98a'].map(col);
export const OLD_WALLS = ['#d8c08c', '#cbb48a', '#c2a87a', '#d2bf98'].map(col);
const SHUT_COLS = ['#34573a', '#3f6a41', '#2c4a3a', '#5b3a22', '#6a4426', '#4d3220', '#7a5a38', '#3a5560'].map(col);
const DOOR_COLS = ['#3c2a1c', '#2c4a34', '#55341e', '#2a2a2a', '#5a4630', '#27455a'].map(col);
const SHUTTER_PAINT = ['#8c8e8a', '#6f8a6a', '#a89c80', '#7c6a58', '#4f6a82', '#9a4a3a', '#b9b6a6', '#6a6e70'].map(col);
const CURTAIN = ['#8a7a5a', '#6a8a6a', '#9a6a5a', '#7a8aa0', '#b8a888', '#9a8a9a'].map(col);

// ------------------------------------------------------------------ small builders
export function wallRow(B, F, vA, vB, ops, color, thick = T, ends = true) {
  const L = F.L; let u = 0;
  for (const o of ops) {
    if (o.u0 > u + 1e-3) box(B, F, u, o.u0, vA, vB, -thick, 0, color, 'fr' + (u > 1e-3 ? 'l' : ''));
    if (o.v0 > vA + 1e-3) box(B, F, o.u0, o.u1, vA, o.v0, -thick, 0, color, 'ft');
    if (o.v1 < vB - 1e-3) box(B, F, o.u0, o.u1, o.v1, vB, -thick, 0, color, 'fb');
    u = o.u1;
  }
  if (L > u + 1e-3) box(B, F, u, L, vA, vB, -thick, 0, color, 'f' + (u > 1e-3 ? 'l' : ''));
}
const paneColor = (r, P) => {
  const q = r();
  if (q < P.lit) { const k = .75 + r() * .55, t = r(); return t < .72 ? [1 * k, .56 * k, .24 * k] : t < .92 ? [1 * k, .8 * k, .6 * k] : [.55 * k, .78 * k, 1 * k]; }
  if (q < P.lit + P.curtain) return mul(pick(r, CURTAIN), .5 + r() * .5);
  const k = .8 + r() * 2.4; return [.03 * k, .04 * k, .05 * k];
};
// thin window frame bars (front faces only)
function frameBars(B, F, o, c, gd, bw = .055) {
  const { u0, u1, v0, v1 } = o, w = u1 - u0; const d0 = gd - .03, d1 = gd + .035;
  box(B, F, u0, u0 + bw, v0, v1, d0, d1, c, 'fr'); box(B, F, u1 - bw, u1, v0, v1, d0, d1, c, 'fl'); box(B, F, u0, u1, v1 - bw, v1, d0, d1, c, 'fb'); box(B, F, u0, u1, v0, v0 + bw, d0, d1, c, 'ft');
  if (w > .85) box(B, F, (u0 + u1) / 2 - .03, (u0 + u1) / 2 + .03, v0, v1, d0, d1, c, 'f');
  if (o.transom) box(B, F, u0, u1, v0 + (v1 - v0) * .74 - .03, v0 + (v1 - v0) * .74 + .03, d0, d1, c, 'fb');
}
// one window: glass, frame, shutters, surround, sill, stain, AC, dish
export function windowUnit(C, lc, F, o) {
  const { r } = lc, { B, I } = C, { u0, u1, v0, v1 } = o, w = u1 - u0, h = v1 - v0, uc = (u0 + u1) / 2, vm = (v0 + v1) / 2, gd = o.gd ?? -GD;
  if (!o.bare) {
    put(I.glass, F, uc, vm, gd, 0, w - .05, h - .05, 1, paneColor(r, lc.P));
    if (o.frame) frameBars(B.wood, F, o, o.frame, gd, o.hi ? .06 : .045);
  } else { // unglazed hole: dark interior panel
    put(I.glass, F, uc, vm, gd - .25, 0, w, h, 1, [.012, .012, .014]);
  }
  // shutters
  const sp = o.shutP ?? lc.shutP;
  if (!o.bare && sp > 0 && r() < sp) {
    const colr = o.shutCol || lc.shutCol, hi = o.hi, tl = o.tier ?? 2, gl = selP(C, 'shutter', tl), glb = !!gl, L = glb ? gl : hi ? I.shutHi : I.shutLo, lw = (w + .06) / 2, vv = v0 - .02, sh = h + .04;
    const st = r(), tint = jit(colr, r, .12);
    const leaf = (hinge, side, ang) => { // hinge: u position; side +1 left leaf (extends +t) / -1 right leaf
      const p = F.P(hinge, vv, o.shutD ?? .02); // direction of free edge in (t,n)
      const dt = side * Math.cos(ang), dn = Math.sin(ang), wx = F.tx * dt + F.nx * dn, wz = F.tz * dt + F.nz * dn;
      L.push(p[0], p[1], p[2], Math.atan2(-wz, wx), glb ? lw / .6 : lw, glb ? sh / 2.3 : sh, 1, tint);
    };
    if (st < .38) { leaf(u0 - .03, 1, 0); leaf(u1 + .03, -1, 0); }                                  // both closed
    else if (st < .66) { const a = Math.PI * (.82 + r() * .17), a2 = Math.PI * (.8 + r() * .19); leaf(u0 - .1, 1, a); leaf(u1 + .1, -1, a2); } // both open flat against the wall
    else if (st < .78) { leaf(u0 - .03, 1, 0); leaf(u1 + .1, -1, Math.PI * (.8 + r() * .18)); }       // one open
    else if (st < .9) { const a = Math.PI * (.12 + r() * .3); leaf(u0 - .03, 1, a); leaf(u1 + .03, -1, a * (.6 + r() * .6)); } // ajar
    else { leaf(u0 - .1, 1, Math.PI * .5); leaf(u1 + .1, -1, Math.PI * .5); }                          // swung out
  }
  // surround, sill
  const sgl = o.surround ? selP(C, 'surround', o.tier ?? 2) : null, glbS = !!sgl && Math.abs(w - 1.2) < .05;
  if (glbS) put(sgl, F, uc, v0, 0, 0, w / 1.2, h / 2.3, 1, jit(o.trim, r, .05));
  else if (o.surround) {
    const c = o.trim, jw = o.jw ?? .13, pr = .07;
    box(B.plaster, F, u0 - jw, u0, v0 - .05, v1 + .08, 0, pr, c, 'frl'); box(B.plaster, F, u1, u1 + jw, v0 - .05, v1 + .08, 0, pr, c, 'frl');
    box(B.plaster, F, u0 - jw - .03, u1 + jw + .03, v1, v1 + .16, 0, pr + .05, c, 'fltb');
    if (o.hood) { box(B.plaster, F, u0 - jw - .1, u1 + jw + .1, v1 + .16, v1 + .27, 0, pr + .16, c, 'fltrb'); }
  }
  if (o.sill && !glbS) { box(B.stone, F, u0 - .12, u1 + .12, v0 - .1, v0 + .02, -.02, .15, o.sillCol, 'fltrb'); if (o.apron) box(B.plaster, F, u0 - .02, u1 + .02, v0 - .55, v0 - .1, 0, .04, o.trim, 'f'); }
  // drip stain below the sill
  if (o.stain !== false && r() < .85) {
    const sw = w * (.8 + r() * .4), sv = v0 - .08, len = 1 + r() * 1.5, k = .45 + r() * .5;
    B.decal.quad(F.P(uc - sw / 2, sv - len, .02), F.P(uc + sw / 2, sv - len, .02), F.P(uc + sw / 2, sv, .02), F.P(uc - sw / 2, sv, .02), F.N, [k, k, k], [0, 0, 1, 0, 1, 1, 0, 1]);
  }
  // wall-mounted AC unit beside / below the window
  if (o.ac && r() < o.ac) {
    const side = r() < .5 ? -1 : 1, au = side < 0 ? u0 - .72 - r() * .2 : u1 + .72 + r() * .2, av = v0 + .2 + r() * .55 + (o.acLift || 0);
    if (au > .5 && au < F.L - .5) {
      const ca = acTint(r), s = .85 + r() * .35;
      put(acL(C, o.tier ?? 1), F, au, av, .02, 0, s, s, s, ca);
      B.decal.quad(F.P(au - .3, av - 1.4, .02), F.P(au + .3, av - 1.4, .02), F.P(au + .3, av, .02), F.P(au - .3, av, .02), F.N, [.5, .5, .5], [0, 0, 1, 0, 1, 1, 0, 1]);
      rustStreak(B.decal ? B : B, F, au - .3 + .06, av, .7 + r() * .8); rustStreak(B, F, au + .3 - .06, av, .6 + r() * .8);
      if (r() < .4) { const pu = au + (r() < .5 ? -.18 : .18); box(B.paint, F, pu - .015, pu + .015, av - 2.6, av - .1, .0, .04, [.07, .07, .07], 'f'); }
    }
  }
  if (o.dish && r() < o.dish) { const du = r() < .5 ? u0 - .6 : u1 + .6; if (du > .4 && du < F.L - .4) put(dishL(C, o.tier ?? 1), F, du, v0 + .4 + r() * .8, .02, (r() - .5) * .5, 1, 1, 1, pick(r, [[.8, .8, .78], [.55, .55, .5], [.85, .83, .7]]), 0); }
}


// a washing line: cords run back to the wall at both ends, the line sags, and separate garments hang from it
const WASH = [[.5, .48, .44], [.3, .36, .45], [.42, .24, .2], [.46, .4, .26], [.22, .3, .25], [.42, .32, .34], [.16, .18, .24], [.56, .54, .5], [.28, .2, .15], [.34, .4, .45]];
export function hangLine(C, F, r, ua, ub, v, d) {
  const { B, I } = C, wd = ub - ua, sag = .035 + r() * .05, yAt = t => v - sag * 4 * t * (1 - t), cord = [.1, .085, .07], tw = .014;
  box(B.paint, F, ua - tw, ua + tw, v - tw, v + tw, 0, d, cord, 'ft'); box(B.paint, F, ub - tw, ub + tw, v - tw, v + tw, 0, d, cord, 'ft');
  const N = 4; for (let k = 0; k < N; k++) { const y0 = yAt(k / N), y1 = yAt((k + 1) / N); box(B.paint, F, ua + wd * k / N, ua + wd * (k + 1) / N, Math.min(y0, y1) - tw, Math.max(y0, y1) + tw, d - tw, d + tw, cord, 'ft'); }
  const n = Math.max(2, Math.min(5, Math.round(wd / .52))), slot = (wd - .1) / n; let heavy = r() < .35;
  for (let k = 0; k < n; k++) {
    if (r() < .12) continue; const u = ua + .05 + slot * (k + .5) + (r() - .5) * slot * .12, y = yAt((u - ua) / wd) - .004, t = r(), c = jit(pick(r, WASH), r, .08), yaw = (r() - .5) * .3, rz = (r() - .5) * .05, dd = d + (r() - .5) * .03;
    if (heavy && k === 0 && slot > .6) { put(I.sheet, F, u, y, dd, yaw * .4, Math.min(slot * .95, .85 + r() * .25), .8 + r() * .35, 1, jit([.58, .56, .5], r, .06), rz); heavy = false; }
    else if (t < .36) { const s = Math.min(1.1, slot * 1.5) * (.85 + r() * .2); put(I.shirt, F, u, y, dd, yaw, s, s, 1, c, rz); }
    else if (t < .6) { const s = .85 + r() * .25; put(I.trou, F, u, y, dd, yaw, s, s, 1, c, rz); }
    else if (t < .8) { const s = Math.min(1.1, slot * 1.55) * (.85 + r() * .15); put(I.shirt, F, u, y, dd, yaw, s * 1.15, s * 2.05, 1, mul(c, 1.25), rz); } // galabeya: long shirt
    else put(I.sheet, F, u, y, dd, yaw, Math.min(slot * .8, .5), .55 + r() * .2, 1, jit([.46, .5, .52], r, .1), rz); // towel
  }
}

// ------------------------------------------------------------------ balconies (instanced) and laundry
function balconyInst(C, lc, F, uc, vb, kind, wide, tier = 0) {
  const { I } = C, r = lc.r; const c = kind === 'iron' ? mul([.9, .9, .9], .8 + r() * .3) : jit(lc.balcCol, r, .06);
  { const wd0 = kind === 'iron' ? 1.5 : wide ? 3.1 : 1.8; sootBand(C.B, F, uc - wd0 / 2 - .12, uc + wd0 / 2 + .12, vb - (kind === 'iron' ? .7 : 1.1), vb + .02, kind === 'iron' ? .7 : 1);
    if (kind === 'iron') { rustStreak(C.B, F, uc - .55, vb, 1.1 + r() * .8); rustStreak(C.B, F, uc + .45, vb, .9 + r() * .8); } }
  const hk = kind === 'iron' ? 'balcIron' : wide ? 'balc31' : 'balc18'; const list = selP(C, hk, tier) || (kind === 'iron' ? I.balcIron : wide ? I.balcStone2 : I.balcStone); put(list, F, uc, vb, -.02, 0, 1, 1, 1, c);
  if (kind !== 'iron') {
    const q = r();
    if (q < .28) { const wd = wide ? 3.1 : 1.8; hangLine(C, F, r, uc - wd / 2 + .12, uc + wd / 2 - .12, vb + 1.95 + r() * .1, .5);
    } else if (q < .5) { const n = 2 + Math.floor(r() * 3); for (let k = 0; k < n; k++) { const s = .34 + r() * .14; put(I.plant, F, uc + (r() - .5) * (wide ? 2.6 : 1.2), vb + .16, .4 + r() * .35, r() * 6, s, s * (.9 + r() * .3), s, jit([.9, .9, .88], r, .12)); } }
    else if (q < .6) put(I.sheet, F, uc + (r() - .5) * .3, vb + 1.0, .98, 0, wide ? 1.5 : .95, .5 + r() * .15, 1, jit(pick(r, [[.42, .2, .16], [.2, .26, .38], [.46, .38, .2], [.5, .48, .44]]), r, .1), (r() - .5) * .08); // sheet or rug draped over the rail
  }
}

// ------------------------------------------------------------------ the ground floor: shops, entrance door, roll-down shutters, awnings, signs
export function groundFloor(C, lc, F, st) {
  const { r } = lc, { B, I } = C, L = F.L, ops = [];
  const pierW = st.pierW ?? .55, dW = 2.2; let R = L - dW; let n = Math.max(1, Math.round(R / 4.1)); if (R / n > 5.2) n++; if (R / n < 3.1 && n > 1) n--; if (!lc.l.shops) n = 0;
  const wts = []; let sum = 0; for (let i = 0; i < n; i++) { const q = .85 + r() * .3; wts.push(q); sum += q; }
  const items = []; if (n === 0) items.push({ t: 'door', w: L }); else { const dpos = Math.floor(r() * (n + 1)); for (let i = 0; i <= n; i++) { if (i === dpos) items.push({ t: 'door', w: dW }); if (i < n) items.push({ t: 'shop', w: (L - dW) * wts[i] / sum }); } }
  let u = 0, prevIdx = -1;
  const fasc = st.fascia;
  for (const it of items) {
    const bu0 = u, bu1 = u + it.w; u = bu1;
    if (it.t === 'door') { doorway(C, lc, F, bu0, bu1, st, ops); continue; }
    const o = { u0: bu0 + pierW / 2, u1: bu1 - pierW / 2, v0: .5, v1: 3.0 }; ops.push(o);
    let si; do { si = Math.floor(r() * SHOPS.length); } while (si === prevIdx || (lc.recent && lc.recent.includes(si))); prevIdx = si; (lc.recent = lc.recent || []).push(si); if (lc.recent.length > 4) lc.recent.shift();
    const shop = SHOPS[si], q = r(), w = o.u1 - o.u0;
    const glassy = ['pharmacy', 'phone', 'jewel', 'optic', 'watch', 'dental', 'ladies', 'clothes', 'shoes', 'travel', 'print', 'barber'].includes(shop.type);
    const mode = q < (st.shutP ?? .26) ? 'shut' : q < (st.shutP ?? .26) + .07 ? 'half' : glassy && r() < .6 ? 'glass' : 'open';
    shopBay(C, lc, F, o, bu0, bu1, shop, si, mode, st);
  }
  // wall: stall risers + piers + fascia
  wallRow(B[st.wallBucket || 'plaster'], F, 0, SHOP_H, ops, fasc, T);
  // kerb-side plinth in dark stone over the bottom .5
  for (const o of ops) if (o.v0 > .4) box(B.stone, F, o.u0 - .02, o.u1 + .02, 0, o.v0, -.02, .05, st.plinth, 'ft');
  // heavy stone entablature / balcony course above the shops
  if (st.course) box(B[st.courseBucket || 'stone'], F, 0, L, SHOP_H - .06, SHOP_H + .32, -.05, st.courseOut ?? .2, st.course, 'fbt');
  // pilaster-like strips at ends
}
function doorway(C, lc, F, bu0, bu1, st, ops) {
  const { r } = lc, { B } = C, u0 = bu0 + .32, u1 = Math.min(bu1 - .32, u0 + 1.55), o = { u0, u1, v0: 0, v1: 2.65 }; ops.push(o);
  const dc = jit(pick(r, DOOR_COLS), r, .1), sc = st.stoneCol;
  const cu = (u0 + u1) / 2;
  const gd = C.has.door;
  if (gd) box(B.paint, F, u0, u1, 0, 2.66, -.36, -.3, [.025, .022, .02], 'f');
  if (gd) put(C.pc.door, F, cu, .02, -.28, 0, (u1 - u0) / 1.55, 1, 1, mul(dc, 2.2));
  else { box(B.wood, F, u0 + .03, u1 - .03, .1, 2.45, -.32, -.26, dc, 'f'); box(B.wood, F, cu - .02, cu + .02, .1, 2.45, -.33, -.24, mul(dc, .6), 'f');
  for (const s of [-1, 1]) { const a = s < 0 ? u0 + .15 : cu + .12, b = s < 0 ? cu - .12 : u1 - .15; B.glow.quad(F.P(a, 1.25, -.25), F.P(b, 1.25, -.25), F.P(b, 2.3, -.25), F.P(a, 2.3, -.25), F.N, mul([.62, .5, .3], .45 + r() * .4), [0, 0, 1, 0, 1, 1, 0, 1]); }
  box(B.wood, F, u0, u1, 2.45, 2.65, -.3, -.22, mul(dc, .8), 'f'); }
  // stone surround, step, lamp, brass plate
  box(B.stone, F, u0 - .2, u0, 0, 2.85, -.0, .12, sc, 'frl'); box(B.stone, F, u1, u1 + .2, 0, 2.85, -.0, .12, sc, 'frl'); box(B.stone, F, u0 - .26, u1 + .26, 2.65, 3.05, 0, .2, sc, 'fltrb');
  box(B.stone, F, u0 - .15, u1 + .15, 0, .15, 0, .38, sc, 'fltr'); box(B.stone, F, u0 - .15, u1 + .15, 0, .22, 0, .2, mul(sc, .9), 'f');
  box(B.glow, F, cu - .1, cu + .1, 3.06, 3.3, .02, .18, mul([1, .8, .5], .95), 'fltrb');
  box(B.paint, F, u1 + .28, u1 + .46, 1.45, 1.7, 0, .02, [.62, .46, .12], 'f');
}
function shopBay(C, lc, F, o, bu0, bu1, shop, si, mode, st) {
  const { r } = lc, { B, I } = C, w = o.u1 - o.u0, bw = bu1 - bu0;
  const uc = (bu0 + bu1) / 2, sw = bw - .1, sh = clamp(sw / 4, .78, 1.2), sv0 = 3.02 + (1.18 - sh) / 2, lit = mode !== 'shut' && mode !== 'half' ? 1 : mode === 'half' ? .55 : .3 + r() * .15;
  // signboard
  const ub = signUV(si), p0 = F.P(uc - sw / 2, sv0, .13), p1 = F.P(uc + sw / 2, sv0, .13), p2 = F.P(uc + sw / 2, sv0 + sh, .13), p3 = F.P(uc - sw / 2, sv0 + sh, .13);
  box(B.paint, F, uc - sw / 2 - .05, uc + sw / 2 + .05, sv0 - .05, sv0 + sh + .05, 0, .12, mul(st.signFrame || [.12, .12, .12], .9 + r() * .2), 'fltrb');
  B.sign.quad(p0, p1, p2, p3, F.N, [lit, lit, lit], [ub[0] + .004, ub[1] + .004, ub[2] - .004, ub[1] + .004, ub[2] - .004, ub[3] - .004, ub[0] + .004, ub[3] - .004]);
  // projecting small lamp above sign for some
  if (r() < .3) { const lu = uc + (r() - .5) * sw * .6; box(B.paint, F, lu - .015, lu + .015, sv0 + sh + .05, sv0 + sh + .35, .06, .1, [.1, .1, .1], 'f'); B.glow.quad(F.P(lu - .12, sv0 + sh + .33, .3), F.P(lu + .12, sv0 + sh + .33, .3), F.P(lu + .12, sv0 + sh + .33, .0), F.P(lu - .12, sv0 + sh + .33, .0), [0, 1, 0], [1, .9, .7], [0, 0, 1, 0, 1, 1, 0, 1]); }
  if (lit > .9 && C.signLights.length < 200) C.signLights.push({ x: F.P(uc, sv0, .5)[0], y: 3.3, z: F.P(uc, sv0, .5)[2], color: shop.bg, w: lit * (shop.type === 'phone' || shop.type === 'pharmacy' ? 1.4 : 1) });
  // awning
  if (mode !== 'shut' && r() < (st.awnP ?? .3)) {
    const row = Math.floor(r() * AWN_PAL.length), v = (row + .5) / AWN_PAL.length, u0 = o.u0 - .05, u1 = o.u1 + .05, ww = (u1 - u0) / 1.12, drop = .24;
    const dep = 1.1 + r() * .15, topv = 3.06, edge = 2.93; const cc = [.95, .95, .95];
    slope(B.awning, F, u0, u1, topv, .1, edge, dep, cc, [0, v, ww, v, ww, v, 0, v], false);
    const a = F.P(u0, edge, dep), b = F.P(u1, edge, dep), c2 = F.P(u1, edge - drop, dep), d2 = F.P(u0, edge - drop, dep);
    B.awning.quad(a, b, c2, d2, F.N, cc, [0, v, ww, v, ww, v, 0, v]);
    for (let k = 0; k < 8; k++) { const t = (k + .5) / 8, pp = lerp(u0, u1, t); void pp; }
    slope(B.awning, F, u0, u1, topv - .04, .1, edge - .04, dep - .03, [.4, .4, .4], [0, v, ww, v, ww, v, 0, v], false); // underside
    B.awning.quad(F.P(u0, topv, .1), F.P(u0, edge, dep), F.P(u0, edge - drop, dep), F.P(u0, 2.9, .1), [-F.tx, 0, -F.tz], [.7, .7, .7], [0, v, 1, v, 1, v, 0, v]);
    B.awning.quad(F.P(u1, topv, .1), F.P(u1, edge, dep), F.P(u1, edge - drop, dep), F.P(u1, 2.9, .1), [F.tx, 0, F.tz], [.7, .7, .7], [0, v, 1, v, 1, v, 0, v]);
    for (const uu of [o.u0 + .15, o.u1 - .15]) box(B.metal, F, uu - .015, uu + .015, edge - drop - .02, edge - .02, dep - .06, dep - .03, [.12, .12, .12], 'f');
    // poles for wide ones
  }
  if (mode === 'shut' || mode === 'half') {
    const paint = jit(pick(r, SHUTTER_PAINT), r, .08), y0 = mode === 'shut' ? o.v0 : 1.1 + r() * .9;
    B.metal.quad(F.P(o.u0, y0, -.1), F.P(o.u1, y0, -.1), F.P(o.u1, o.v1, -.1), F.P(o.u0, o.v1, -.1), F.N, paint, [0, y0 / .56, w / .56, y0 / .56, w / .56, o.v1 / .56, 0, o.v1 / .56]);
    box(B.metal, F, o.u0 - .02, o.u1 + .02, o.v1 - .22, o.v1 + .02, -.1, .2, mul(paint, .8), 'fltrb');          // roller housing
    box(B.metal, F, o.u0 + .02, o.u1 - .02, y0, y0 + .08, -.1, -.02, mul(paint, .55), 'fb');                      // bottom lip
    if (mode === 'half') { shopRoom(C, lc, F, o, shop, 'open'); }
    if (r() < .5) B.decal.quad(F.P(o.u0, y0 - .05, -.09), F.P(o.u1, y0 - .05, -.09), F.P(o.u1, y0 + .9, -.09), F.P(o.u0, y0 + .9, -.09), F.N, [.5, .5, .5], [0, 1, 1, 1, 1, 0, 0, 0]);
  } else {
    shopRoom(C, lc, F, o, shop, mode);
    if (mode === 'glass') { // transparent glass with aluminium mullions and a door leaf
      B.sglass.quad(F.P(o.u0, o.v0, -.08), F.P(o.u1, o.v0, -.08), F.P(o.u1, o.v1, -.08), F.P(o.u0, o.v1, -.08), F.N, [1, 1, 1]);
      const m = [.55, .55, .5]; box(B.metal, F, o.u0, o.u1, o.v1 - .08, o.v1, -.12, -.04, m, 'fb'); box(B.metal, F, o.u0, o.u1, o.v0, o.v0 + .06, -.12, -.04, m, 'ft');
      for (const t of [0, .5, 1]) { const uu = lerp(o.u0, o.u1, t); box(B.metal, F, uu - .035 + (t === 0 ? .035 : t === 1 ? -.035 : 0), uu + .035 + (t === 0 ? .035 : t === 1 ? -.035 : 0), o.v0, o.v1, -.12, -.04, m, 'f'); }
    } else if (r() < .25) { // open front: folding gate pulled aside
      box(B.metal, F, o.u0, o.u0 + .5, o.v0, o.v1, -.06, -.02, [.1, .1, .1], 'f');
    }
  }
  // ground stain splash
  B.decal.quad(F.P(o.u0, .0, .04), F.P(o.u1, .0, .04), F.P(o.u1, 1.1, .04), F.P(o.u0, 1.1, .04), F.N, [.35, .35, .35], [0, 1, 1, 1, 1, 0, 0, 0]);
}

// goods per shop type: [paletteLinear[], mode]
const goodsOf = {
  pharmacy: [['#e8f0ee', '#2a8f5a', '#f4f4f4', '#6aa7d8'], 'shelves'], juice: [['#f08a1c', '#e0442a', '#ffd23a', '#7ab648'], 'fruit'], bakery: [['#c88a4a', '#e0b070', '#8a5a2a'], 'bread'], koshary: [['#c0c0c0', '#e8d9a8', '#8a3a1a'], 'pots'],
  shoes: [['#f0f0f0', '#222', '#8a5a2a', '#c43a3a', '#2a5a9a'], 'shelves'], fabric: [['#b8283a', '#2a5ab0', '#e0b020', '#2a8a4a', '#8a2a8a', '#f0e0c0'], 'rolls'], phone: [['#111', '#30c0ff', '#e0e0e0', '#ff9a30'], 'shelves'],
  barber: [['#e8e8e8', '#202020', '#b0602a'], 'mirror'], books: [['#8a2a1e', '#1d3f2c', '#e8d8b0', '#2a4a8a', '#b88a2a'], 'books'], spices: [['#d8742a', '#a82a1a', '#e8c040', '#6a8a2a', '#8a5a2a'], 'sacks'],
  clothes: [['#2a5ab0', '#c43a3a', '#e8e8e8', '#2a8a6a', '#e0a020'], 'rolls'], laundry: [['#e0e8ee', '#8aa8c0'], 'shelves'], ful: [['#c8a050', '#a86a2a', '#d8d0b0'], 'pots'], jewel: [['#f3cb55', '#e8e0d0', '#c8a040'], 'shelves'],
  house: [['#cf4a22', '#c0c0c0', '#2a6ab0', '#e8e0c8'], 'shelves'], cafe: [['#6a4a2a', '#3a2a1a', '#c8a060'], 'chairs'], butcher: [['#b02a2a', '#e8c8c0', '#8a1a1a'], 'meat'], grocer: [['#d82a1a', '#f0c020', '#4a9a2a', '#e8841a'], 'fruit'],
  market: [['#d8262b', '#f2c21a', '#2a6ab0', '#e0e0e0', '#2a8a4a'], 'shelves'], print: [['#e8e8e8', '#2a5a8a', '#c8a030'], 'shelves'], elec: [['#f2c21a', '#e0e0e0', '#2a2a2a', '#c0c0c0'], 'shelves'], furniture: [['#8a5a2a', '#c8a060', '#a82a3a', '#e8e0c8'], 'chairs'],
  travel: [['#2a8fd0', '#e8e8e8', '#f0c020'], 'shelves'], dental: [['#e0f0f0', '#2aa8b0'], 'mirror'], sweets: [['#e8a6b4', '#c88a4a', '#f4e0c0', '#8a4a2a'], 'bread'], flowers: [['#e04a6a', '#f0c020', '#e8e8e8', '#3a8a3a', '#a03aa0'], 'fruit'],
  toys: [['#c4191c', '#1e5ab0', '#f2d41a', '#2a9a4a'], 'shelves'], watch: [['#c9a24a', '#222', '#e0e0e0'], 'shelves'], optic: [['#222', '#c9a24a', '#e0e0e0'], 'shelves'], gifts: [['#e8b84a', '#2d6a52', '#a84a2a', '#e8e0c0'], 'shelves'],
  fiteer: [['#e8c880', '#c8a050'], 'bread'], ladies: [['#a8326a', '#e8e0e0', '#f0a0c0'], 'mirror'],
};
const ROWS_OF = { pharmacy: [0, 1, 0], juice: [1, 7, 1], bakery: [8, 8, 10], koshary: [3, 2, 3], shoes: [5, 5, 5], fabric: [6, 6, 6], phone: [9, 9, 0], books: [4, 4, 4], spices: [11, 2, 11], clothes: [6, 6, 6], laundry: [0, 3, 0], ful: [2, 3, 2], jewel: [9, 0, 9], house: [3, 0, 2], market: [0, 1, 3], print: [4, 0, 4], elec: [9, 0, 9], travel: [0, 0, 0], toys: [0, 0, 0], watch: [9, 9, 9], optic: [9, 9, 9], gifts: [2, 0, 2], grocer: [7, 3, 7], sweets: [10, 10, 10], flowers: [7, 7, 7], fiteer: [8, 8, 8], fruit: [7], bread: [8, 10, 8], sacks: [11, 2], rolls: [6], pots: [2, 3] };
const goodsCache = {};
function shopRoom(C, lc, F, o, shop, mode) {
  const { r } = lc, { B, I } = C, w = o.u1 - o.u0, depth = 1.75, d0 = -T, dB = -depth, g = goodsOf[shop.type] || [['#ddd', '#888'], 'shelves'];
  const tintPool = [[1, .86, .6], [1, .94, .82], [.9, 1, .9], [1, .78, .5], [.92, .96, 1]], tint = mul(pick(r, tintPool), .8 + r() * .3);
  const ex = 0; // extend side walls back from the reveal
  const gl = B.glow; const u0 = o.u0, u1 = o.u1, v0 = .0, v1 = o.v1;
  // the room is lit by one visible lamp: every wall, the ceiling and the floor fall off with distance from it
  const lu = (u0 + u1) / 2 + (r() - .5) * w * .25, LP = F.P(lu, v1 - .14, -.95), fall = p => { const dx = p[0] - LP[0], dy = p[1] - LP[1], dz = p[2] - LP[2]; return .26 + 1.3 / (1 + (dx * dx + dy * dy + dz * dz) / 1.7); };
  const wall = (pa, pb, pc, pd, nrm, k, nx, ny) => { // bilinear grid with per-vertex lamp falloff
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const L = (s, t) => { const a = [lerp(pa[0], pb[0], s), lerp(pa[1], pb[1], s), lerp(pa[2], pb[2], s)], b = [lerp(pd[0], pc[0], s), lerp(pd[1], pc[1], s), lerp(pd[2], pc[2], s)]; return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; };
      const q = [L(i / nx, j / ny), L((i + 1) / nx, j / ny), L((i + 1) / nx, (j + 1) / ny), L(i / nx, (j + 1) / ny)]; gl.quad(q[0], q[1], q[2], q[3], nrm, q.map(p => mul(tint, k * fall(p))), [0, 0, 1, 0, 1, 1, 0, 1]); } };
  wall(F.P(u0, v0, dB), F.P(u1, v0, dB), F.P(u1, v1, dB), F.P(u0, v1, dB), F.N, .8, 4, 3);                              // back wall
  wall(F.P(u0, v0, d0), F.P(u0, v0, dB), F.P(u0, v1, dB), F.P(u0, v1, d0), F.Tn, .7, 2, 2);                              // left wall faces +t
  wall(F.P(u1, v0, d0), F.P(u1, v0, dB), F.P(u1, v1, dB), F.P(u1, v1, d0), [-F.tx, 0, -F.tz], .7, 2, 2);
  wall(F.P(u0, v1, d0), F.P(u1, v1, d0), F.P(u1, v1, dB), F.P(u0, v1, dB), [0, -1, 0], .55, 4, 2);                        // ceiling
  wall(F.P(u0, v0 + .02, d0), F.P(u1, v0 + .02, d0), F.P(u1, v0 + .02, dB), F.P(u0, v0 + .02, dB), [0, 1, 0], .4, 3, 2);   // floor
  // the lamp: a cord, a bare tube or a bulb with its halo on the ceiling
  box(gl, F, lu - .006, lu + .006, v1 - .16, v1, -.96, -.94, [.1, .09, .08], 'f');
  if (r() < .55) box(gl, F, lu - Math.min(.45, w * .3), lu + Math.min(.45, w * .3), v1 - .2, v1 - .15, -1.0, -.9, [3, 2.9, 2.5], 'fb'); else { box(gl, F, lu - .05, lu + .05, v1 - .24, v1 - .15, -1.0, -.9, [3.2, 2.7, 1.9], 'fltrb'); }
  B.decal.quad(F.P(lu - .5, v1 - .01, -1.45), F.P(lu + .5, v1 - .01, -1.45), F.P(lu + .5, v1 - .01, -.45), F.P(lu - .5, v1 - .01, -.45), [0, -1, 0], [.05, .05, .05], [0, 0, 1, 0, 1, 1, 0, 1]);
  // shelves along the back, counter near the front
  const pal = g[0].map(col), I2 = I.gbox, J = I.gsph, mode2 = g[1];
  const sh = [.75, 1.4, 2.05]; for (const y of sh) box(B.wood, F, u0 + .05, u1 - .05, y, y + .04, dB, dB + .38, [.3, .22, .15], 'ft');
  { // dense goods drawn on cards: a rear and a front strip per shelf, plus a few real shapes at the shelf edge
    const rows = ROWS_OF[shop.type] || ROWS_OF[mode2] || [0, 1, 3], ns = 3;
    for (let s = 0; s < ns; s++) {
      const y = sh[s] + .04, cw = (u1 - .05) - (u0 + .05);
      for (let layer = 0; layer < 2; layer++) {
        const row = rows[(s + layer * 2 + Math.floor(r() * 2)) % rows.length], [vb, vt] = goodsUV(row), sc = layer ? .8 : 1, hh = .46 * sc, off = r(), uw = cw / (6.3 * sc), dd = dB + (layer ? .31 : .13), cl = layer ? .95 : .6;
        const L = fall(F.P(lu, y + .2, dd)), cc = mul(tint, cl * Math.min(1.25, L) * .95);
        B.goods.quad(F.P(u0 + .05, y, dd), F.P(u1 - .05, y, dd), F.P(u1 - .05, y + hh, dd), F.P(u0 + .05, y + hh, dd), F.N, cc, [off, vb, off + uw, vb, off + uw, vt, off, vt]);
      }
    }
  }
  const nIt = Math.floor(w * 6);
  for (let s = 0; s < 3; s++) {
    const y = sh[s] + .04; let uu = u0 + .15;
    while (uu < u1 - .2) {
      const iw = .16 + r() * .24, ih = .16 + r() * .24, c = jit(pick(r, pal), r, .08); uu += iw / 2;
      if (r() < .1) {
        if (mode2 === 'fruit' || mode2 === 'sacks' || mode2 === 'bread' || mode2 === 'meat') put(J, F, uu, y + ih * .45, dB + .2, r() * 3, iw * 1.1, ih * 1.1, iw * 1.1, c);
        else if (mode2 === 'rolls') put(I2, F, uu, y + .35, dB + .14, r() * .3, .16, .7, .16, c);
        else if (mode2 === 'books') put(I2, F, uu, y + ih, dB + .14, r() * .2 - .1, .05 + r() * .03, .3 + r() * .1, .22, c);
        else put(I2, F, uu, y + ih / 2, dB + .17, (r() - .5) * .2, iw, ih, .22, c);
      }
      uu += iw / 2 + .05 + r() * .1;
    }
  }
  // counter or display table near the front
  if (mode2 !== 'mirror') { const cu0 = u0 + .3 + r() * .3, cu1 = u1 - .3 - r() * .3; box(B.wood, F, cu0, cu1, 0, .95, -1.2, -.7, mul([.45, .3, .18], .8 + r() * .5), 'fltr'); box(B.wood, F, cu0 - .02, cu1 + .02, .95, .99, -1.22, -.68, [.25, .2, .15], 'ft');
    const n = Math.floor((cu1 - cu0) * 2.4); for (let k = 0; k < n; k++) { const c = jit(pick(r, pal), r, .1), iw = .13 + r() * .14, ih = .1 + r() * .22, uu = lerp(cu0 + .15, cu1 - .15, (k + r() * .6) / n);
      if (mode2 === 'fruit' || mode2 === 'bread' || mode2 === 'sacks' || mode2 === 'meat') put(J, F, uu, .99 + ih * .4, -.95, r() * 3, iw * 1.2, ih * 1.2, iw * 1.2, c); else put(I2, F, uu, .99 + ih / 2, -.95, r() * .5, iw, ih, iw, c); }
    if (mode2 === 'pots') for (let k = 0; k < 3; k++) put(I.tank, F, lerp(cu0 + .3, cu1 - .3, (k + .5) / 3), 1.18, -.95, 0, .32, .3, .32, [.55, .55, .55]);
  } else { // mirror wall with chairs: bright panel
    gl.quad(F.P(u0 + .15, .9, dB + .01), F.P(u1 - .15, .9, dB + .01), F.P(u1 - .15, 2.2, dB + .01), F.P(u0 + .15, 2.2, dB + .01), F.N, [1.1, 1.15, 1.2], [.1, .1, .9, .1, .9, .9, .1, .9]);
    for (let k = 0; k < Math.floor(w / 1.2); k++) put(I2, F, o.u0 + .6 + k * 1.2, .45, -.9, 0, .5, .85, .5, [.12, .1, .1]);
  }
  if (mode2 === 'chairs') { for (let k = 0; k < 3; k++) put(I2, F, lerp(u0 + .4, u1 - .4, k / 2), .4, -.4 - r() * .3, r() * 2, .45, .8, .45, jit(pick(r, pal), r, .1)); }
  // hanging items
  if (mode2 === 'rolls' || mode2 === 'meat' || mode2 === 'sacks') for (let k = 0; k < Math.floor(w * 2); k++) put(I.cloth, F, u0 + .2 + r() * (w - .4), 2.0, -.35 - r() * .3, 0, .3, .8, 1, jit(pick(r, pal), r, .1));
}

// ------------------------------------------------------------------ BELLE EPOQUE
export function belleFacade(C, lc, F) {
  const { r, l } = lc, { B, I } = C, L = F.L, wall = lc.wall, trim = lc.trim, TOP = lc.TOP;
  const m = .6, nb = Math.max(2, Math.round((L - 2 * m) / (3.3 + r() * .3))), bw = (L - 2 * m) / nb, up = l.floors - 1;
  groundFloor(C, lc, F, { fascia: mul(wall, .98), plinth: mul(lc.stone, .75), stoneCol: lc.stone, course: lc.stone, courseOut: .26, shutP: .26 + r() * .2, awnP: .3, signFrame: [.1, .09, .08] });
  // balcony plan
  const bset = new Set(); const mode = r(); for (let i = 0; i < nb; i++) if (mode < .3 || (mode < .6 && i % 2 === 0) || (mode >= .6 && r() < .45)) bset.add(i);
  const balcFloor = k => k === 1 ? r() < .93 : k === up ? r() < .3 : r() < .25; const bf = []; for (let k = 1; k <= up; k++) bf[k] = balcFloor(k) || (bf[k - 1] && lc.stack && r() < .6);
  const wallC = wall, winW = 1.2, winH = 2.3;
  const topFloorArch = r() < .35;
  for (let k = 1; k <= up; k++) {
    const b = SHOP_H + (k - 1) * FLOOR_H, ops = [], near = k <= 2;
    const juliet = r() < .35;
    for (let i = 0; i < nb; i++) {
      const uc = m + (i + .5) * bw, o = { u0: uc - winW / 2, u1: uc + winW / 2, v0: b + .35, v1: b + .35 + winH };
      ops.push(o);
    }
    wallRow(B.plaster, F, b, b + FLOOR_H, ops, wallC, T);
    for (let i = 0; i < nb; i++) {
      const o = ops[i], uc = (o.u0 + o.u1) / 2, balc = bf[k] && bset.has(i);
      windowUnit(C, lc, F, { ...o, tier: tierOf(lc, k), hi: near, frame: lc.frameCol, transom: true, surround: near || r() < .5, hood: k === 1 || r() < .2, trim, sill: !balc, sillCol: lc.stone, apron: near, ac: .2, dish: .05, gd: -GD, shutP: lc.shutP, surroundJw: .13 });
      if (balc) balconyInst(C, lc, F, uc, b + .22, 'stone', false, tierOf(lc, k));
      else if (juliet && r() < .6) balconyInst(C, lc, F, uc, b + .3, 'iron', false, tierOf(lc, k));
    }
    // pilasters + floor belt
    box(B.plaster, F, 0, L, b - .1, b + .1, 0, .07, mul(trim, .98), 'ftb');
  }
  // pilasters across all upper floors
  for (let i = 0; i <= nb; i++) { const edge = i === 0 || i === nb, pw = edge ? m : .26, uc = edge ? (i === 0 ? m / 2 : L - m / 2) : m + i * bw; box(B.plaster, F, uc - pw / 2, uc + pw / 2, SHOP_H + .32, TOP + .05, 0, .1, trim, 'fltr'); }
  // top: cornice with corbels + parapet
  const cr = .75; box(B.plaster, F, 0, L, TOP - .05, TOP + .12, -T, .02, wall, 'f');
  box(B.plaster, F, 0, L, TOP + .12, TOP + .3, -.1, cr * .55, trim, 'fb'); box(B.plaster, F, 0, L, TOP + .3, TOP + .5, -.1, cr * .7, trim, 'fbt'); box(B.plaster, F, 0, L, TOP + .5, TOP + .68, -.1, cr, trim, 'fbt');
  for (let u = .45; u < L - .3; u += .9) box(B.plaster, F, u - .11, u + .11, TOP - .32, TOP + .12, 0, cr * .6, trim, 'fb' + 'lr');
  box(B.plaster, F, 0, L, TOP + .68, TOP + 1.0, -T, .05, wall, 'ftf');
  if (topFloorArch) { for (let i = 0; i < nb; i++) { const uc = m + (i + .5) * bw; archRing(B.plaster, F, uc, TOP - .62, winW / 2 + .05, .12, .0, .09, trim, false, 6); } }
  sootBand(B, F, 0, L, TOP - 1.9, TOP - .3, 1.2); sootBand(B, F, 0, L, SHOP_H + .3 - 1.6, SHOP_H - .06, .8);
  lc.frontDone = true;
}

// ------------------------------------------------------------------ MODERN: concrete slab block, continuous balconies
export function modernFacade(C, lc, F) {
  const { r, l } = lc, { B, I } = C, L = F.L, TOP = lc.TOP, wall = lc.wall, up = l.floors - 1;
  groundFloor(C, lc, F, { fascia: mul(wall, .75), plinth: [.2, .2, .2], stoneCol: [.5, .48, .45], course: mul(wall, .9), courseBucket: 'concrete', courseOut: .35, wallBucket: 'concrete', shutP: .3 + r() * .15, awnP: .2, signFrame: [.1, .1, .1], pierW: .6 });
  const m = .6, nb = Math.max(2, Math.round((L - 2 * m) / 3.1)), bw = (L - 2 * m) / nb;
  const runs = []; // balcony runs [bayStart, bayEnd) per facade; same on all floors, some floors skip
  let i = 0; while (i < nb) { const len = 2 + Math.floor(r() * 4); if (r() < .75) runs.push([i, Math.min(nb, i + len)]); i += len + (r() < .5 ? 1 : 0); }
  const balcFloorSkip = []; for (let k = 1; k <= up; k++) balcFloorSkip[k] = r() < .12;
  const glazed = runs.map(() => r() < .3), curtained = runs.map(() => r() < .4), solid = runs.map(() => r() < .5), runCol = runs.map(() => jit(mul(wall, pick(r, [1, .9, 1.1])), r, .05));
  for (let k = 1; k <= up; k++) {
    const b = SHOP_H + (k - 1) * FLOOR_H, ops = [], near = k <= 2;
    const bayRun = new Array(nb).fill(-1); runs.forEach((ru, ri) => { for (let q = ru[0]; q < ru[1]; q++) bayRun[q] = ri; });
    for (let q = 0; q < nb; q++) {
      const uc = m + (q + .5) * bw, hasB = bayRun[q] >= 0 && !balcFloorSkip[k];
      ops.push(hasB ? { u0: uc - .95, u1: uc + .95, v0: b + .1, v1: b + 2.3, door: true } : { u0: uc - .8, u1: uc + .8, v0: b + .95, v1: b + 2.25, door: false });
    }
    wallRow(B.concrete, F, b, b + FLOOR_H, ops, wall, T);
    for (let q = 0; q < nb; q++) {
      const o = ops[q]; windowUnit(C, lc, F, { ...o, tier: tierOf(lc, k), hi: near, frame: [.62, .62, .6], gd: -.22, surround: false, sill: !o.door, sillCol: mul(wall, .8), ac: o.door ? .1 : .38, dish: .06, shutP: lc.shutP, shutCol: pick(r, [mul([.6, .6, .55], 1)]), stain: !o.door });
    }
    // slab + parapet per run
    runs.forEach((ru, ri) => {
      if (balcFloorSkip[k]) return; const ua = m + ru[0] * bw + .05, ub = m + ru[1] * bw - .05, c = runCol[ri];
      box(B.concrete, F, ua, ub, b - .08, b + .12, -.02, 1.15, mul(wall, .86), 'fltrb'); sootBand(B, F, ua, ub, b - 1.0, b - .08, 1);
      if (!glazed[ri]) { const q = F.P((ua + ub) / 2, b - .08, 0); C.balcony({ x: q[0], y: b - .08, z: q[2], nx: F.nx, nz: F.nz, wd: ub - ua, D: 1.15, top: .2 }); }
      if (solid[ri] && !glazed[ri]) { box(B.concrete, F, ua, ub, b + .12, b + 1.05, 1.0, 1.15, c, 'fltrk'); box(B.concrete, F, ua, ub, b + 1.05, b + 1.1, .97, 1.18, mul(c, .9), 'ftlrb'); }
      else if (glazed[ri]) { B.sglass.quad(F.P(ua, b + .12, 1.1), F.P(ub, b + .12, 1.1), F.P(ub, b + 2.45, 1.1), F.P(ua, b + 2.45, 1.1), F.N, [1, 1, 1]); const mt = [.5, .5, .48]; for (let q = ru[0]; q <= ru[1]; q++) { const uu = clamp(m + q * bw, ua, ub); box(B.metal, F, uu - .03, uu + .03, b + .12, b + 2.45, 1.07, 1.13, mt, 'f'); } box(B.metal, F, ua, ub, b + 2.4, b + 2.46, 1.07, 1.13, mt, 'ft'); box(B.metal, F, ua, ub, b + .12, b + .2, 1.07, 1.13, mt, 'ft'); }
      else { box(B.metal, F, ua, ub, b + 1.0, b + 1.07, 1.05, 1.13, [.08, .08, .08], 'ftf'); box(B.concrete, F, ua, ub, b + .12, b + .38, 1.0, 1.15, c, 'ft'); for (let u = ua + .1; u < ub; u += .14) box(B.metal, F, u - .008, u + .008, b + .38, b + 1.0, 1.06, 1.1, [.1, .1, .1], 'f'); }
      box(B.concrete, F, ua - .1, ua, b + .12, b + 2.4, 0, 1.15, mul(wall, .8), 'flr'); box(B.concrete, F, ub, ub + .1, b + .12, b + 2.4, 0, 1.15, mul(wall, .8), 'flr'); // party walls
      // curtain / sheet hung inside the balcony, laundry, plants, dish
      const n = Math.floor((ub - ua) / .9);
      if (r() < .3 && !curtained[ri]) hangLine(C, F, r, ua + .02, ub - .02, b + 2.1 + r() * .1, .75);
      if (curtained[ri]) for (let q = 0; q < n; q++) if (r() < .6) put(I.cloth, F, ua + .5 + q * (ub - ua - .6) / Math.max(1, n - 1), b + 1.9, .96, 0, .7 + r() * .3, 1.6, 1, jit(pick(r, CURTAIN), r, .15));
      for (let q = 0; q < n; q++) { const z = r(); if (z < .22) { /* laundry: see the washing line above */ }
        else if (z < .36) { const s = .32 + r() * .12; put(I.plant, F, ua + .4 + r() * (ub - ua - .8), b + .12, .55 + r() * .3, r() * 6, s, s, s, jit([.9, .9, .88], r, .12)); } else if (z < .46) put(dishL(C, tierOf(lc, k)), F, ua + .4 + r() * (ub - ua - .8), b + .9, 1.1, (r() - .5) * .6, .9, .9, .9, [.8, .8, .78]); else if (z < .6) put(acL(C, tierOf(lc, k)), F, ua + .5 + r() * (ub - ua - 1), b + .5, 1.0, 0, 1, 1, 1, acTint(r)); }
    });
    box(B.concrete, F, 0, L, b - .06, b + .06, 0, .05, mul(wall, .85), 'fb');
  }
  sootBand(B, F, 0, L, TOP - 1.2, TOP, 1);
  // slab edges + roof parapet with a lip
  box(B.concrete, F, 0, L, TOP - .05, TOP + .9, -T, .05, wall, 'f'); box(B.concrete, F, 0, L, TOP + .9, TOP + 1.0, -T, .25, mul(wall, .85), 'ftb');
  // vertical rib columns at both ends
  box(B.concrete, F, 0, .5, SHOP_H, TOP + .9, 0, .12, mul(wall, .92), 'frl'); box(B.concrete, F, L - .5, L, SHOP_H, TOP + .9, 0, .12, mul(wall, .92), 'frl');
}

// ------------------------------------------------------------------ BRICK: infill brick, grey concrete frame, unfinished roof
export function brickFacade(C, lc, F) {
  const { r, l } = lc, { B, I } = C, L = F.L, TOP = lc.TOP, up = l.floors - 1;
  const brickC = jit(pick(r, [[1.1, .95, .85], [1, .85, .72], [1.15, 1, .9], [.95, .8, .7]]), r, .06), frame = jit([.62, .6, .56], r, .08);
  groundFloor(C, lc, F, { fascia: frame, plinth: [.3, .3, .3], stoneCol: [.5, .5, .48], course: frame, courseBucket: 'concrete', courseOut: .3, wallBucket: 'concrete', shutP: .4, awnP: .15, signFrame: [.12, .12, .12], pierW: .5 });
  const nb = Math.max(2, Math.round(L / 3.4)), bw = L / nb, unf = Math.min(up - 1, r() < .7 ? 1 + Math.floor(r() * 2) : 0);
  for (let k = 1; k <= up; k++) {
    const b = SHOP_H + (k - 1) * FLOOR_H, ops = [], bare = k > up - unf;
    for (let q = 0; q < nb; q++) { const uc = (q + .5) * bw, door = r() < .3; if (bare) continue; ops.push(door ? { u0: uc - .55, u1: uc + .55, v0: b + .2, v1: b + 2.2 } : { u0: uc - .65, u1: uc + .65, v0: b + .9, v1: b + 2.15 }); }
    if (bare) { // frame only, open to a dark void
      B.paint.quad(F.P(0, b, -T - .1), F.P(L, b, -T - .1), F.P(L, b + FLOOR_H, -T - .1), F.P(0, b + FLOOR_H, -T - .1), F.N, [.035, .033, .03]);
      for (let q = 0; q < nb; q++) if (r() < .45) { const uc = (q + .5) * bw, ww = 1 + r() * 1.5; box(B.brick, F, uc - ww / 2, uc + ww / 2, b + .0, b + .9 + r() * .8, -T, 0, brickC, 'ft'); }
    } else {
      wallRow(B.brick, F, b, b + FLOOR_H, ops, brickC, T);
      for (const o of ops) { const unglazed = r() < .2; windowUnit(C, lc, F, { ...o, tier: tierOf(lc, k), hi: k <= 2, bare: unglazed, frame: r() < .7 ? [.55, .55, .52] : null, gd: -.25, sill: true, sillCol: frame, ac: .4, dish: .15, shutP: 0, stain: true }); if (unglazed && r() < .5) box(B.wood, F, o.u0 + .1, o.u1 - .1, o.v0, o.v1 - .1, -.15, -.1, mul(pick(r, DOOR_COLS), 1.2), 'f'); }
      if (r() < .45) for (const o of ops) if (o.v1 - o.v0 > 1.7 && r() < .4) { const uc = (o.u0 + o.u1) / 2; balconyInst(C, lc, F, uc, b + .2, 'iron', false, tierOf(lc, k)); }
    }
    box(B.concrete, F, 0, L, b - .17, b + .17, -.05, .08, frame, 'fbt');
  }
  // columns
  const colTop = TOP + (unf > 0 ? .4 : 0);
  for (let q = 0; q <= nb; q++) { const u = clamp(q * bw, .2, L - .2); box(B.concrete, F, u - .19, u + .19, 0, colTop + .8, -.15, .1, frame, 'flr'); }
  for (let q = 0; q <= nb; q += 1) { const u = clamp(q * bw, .2, L - .2); if (r() < .75) for (const du of [-.1, .1]) box(B.paint, F, u + du - .012, u + du + .012, colTop + .8, colTop + .8 + 1.2 + r() * 1.1, -.03, .0, [.35, .18, .1], 'fr'); }
  box(B.concrete, F, 0, L, TOP - .15, TOP + .28, -T, .1, frame, 'fb' + 't');
  if (unf === 0) box(B.brick, F, 0, L, TOP + .28, TOP + 1.0, -T, 0, brickC, 'ft');
  lc.unfinished = unf;
}

// ------------------------------------------------------------------ OLD (Islamic Cairo): ashlar, arches, mashrabiya
export function oldFacade(C, lc, F) {
  const { r, l } = lc, { B, I } = C, L = F.L, TOP = lc.TOP, up = l.floors - 1, wall = lc.wall;
  // ground: stone wall with arched wooden doors, shop stalls with timber
  groundFloor(C, lc, F, { fascia: mul(wall, .95), plinth: mul(wall, .7), stoneCol: mul(wall, 1.05), course: mul(wall, 1.0), courseOut: .18, wallBucket: 'stone', shutP: .4, awnP: .25, signFrame: [.2, .12, .07], pierW: .7 });
  const nb = Math.max(2, Math.round(L / 3.6)), bw = L / nb;
  for (let k = 1; k <= up; k++) {
    const b = SHOP_H + (k - 1) * FLOOR_H, ops = [], bays = [];
    for (let q = 0; q < nb; q++) { const uc = (q + .5) * bw, kind = (q + k) % 2 === 0 && r() < .8 ? 'maf' : 'win'; bays.push({ uc, kind }); if (kind === 'win') ops.push({ u0: uc - .45, u1: uc + .45, v0: b + 1.0, v1: b + 2.2 }); else ops.push({ u0: uc - .85, u1: uc + .85, v0: b + .5, v1: b + 2.2 }); }
    wallRow(B.stone, F, b, b + FLOOR_H, ops, wall, T);
    bays.forEach((bay, q) => { const o = ops[q], uc = bay.uc;
      if (bay.kind === 'win') { windowUnit(C, lc, F, { ...o, tier: tierOf(lc, k), hi: true, frame: [.2, .12, .07], gd: -.3, sill: true, sillCol: mul(wall, 1.05), shutP: .3, ac: .05, dish: .03, shutCol: lc.shutCol, stain: true }); archRing(B.stone, F, uc, o.v1, .45, .1, 0, .1, mul(wall, 1.08), true, 6); archFill(B.stone, F, uc, o.v1, .45, -.02, mul(wall, .9), true, 6); }
      else if (C.has.mashrabiya && k === 1 && q % 4 === 0) { put(C.pc.mashrabiya, F, uc, o.v0 - .1, -.02, 0, 1, 1, 1, jit(mul(lc.woodCol, 2.2), r, .1)); put(I.glass, F, uc, (o.v0 + o.v1) / 2, .02, 0, 1.4, 1.4, 1, paneColor(r, { lit: .4, curtain: .1 })); }
      else { // mashrabiya bay: projecting lattice box
        const wb = 1.7, d1 = .75, v0b = o.v0 + .1, v1b = o.v1 - .1, wc = mul(lc.woodCol, 1), dark = mul(wc, .45);
        box(B.wood, F, uc - wb / 2, uc + wb / 2, v0b, v1b, 0, d1, dark, 'k');
        const step = .11, nu = Math.round(wb / step);
        for (let a = 0; a <= nu; a++) { const uu = uc - wb / 2 + a * step; box(B.wood, F, uu - .012, uu + .012, v0b + .12, v1b - .45, d1, d1 + .03, wc, 'fl'); }
        for (let a = 0; a * step <= v1b - v0b - .57; a++) { const vv = v0b + .12 + a * step; box(B.wood, F, uc - wb / 2, uc + wb / 2, vv - .012, vv + .012, d1, d1 + .03, wc, 'ft'); }
        box(B.wood, F, uc - wb / 2, uc + wb / 2, v1b - .45, v1b, d1, d1 + .04, mul(wc, .9), 'f'); box(B.wood, F, uc - wb / 2 - .06, uc + wb / 2 + .06, v1b, v1b + .1, -.02, d1 + .08, wc, 'fltrb'); box(B.wood, F, uc - wb / 2 - .04, uc + wb / 2 + .04, v0b - .1, v0b, -.02, d1 + .05, wc, 'fltrb');
        box(B.wood, F, uc - wb / 2, uc - wb / 2 + .05, v0b, v1b, 0, d1 + .03, wc, 'r' + 'k'); box(B.wood, F, uc + wb / 2 - .05, uc + wb / 2, v0b, v1b, 0, d1 + .03, wc, 'l' + 'k');
        for (let s = -1; s <= 1; s += 2) { const uu = uc + s * (wb / 2 - .1); box(B.wood, F, uu - .06, uu + .06, v0b - .45, v0b - .1, 0, d1 - .1, dark, 'fltr'); }
        put(I.glass, F, uc, (v0b + v1b) / 2, .1, 0, wb - .2, v1b - v0b - .2, 1, paneColor(r, { lit: .4, curtain: .1 }));
      }
    });
    box(B.stone, F, 0, L, b - .09, b + .09, 0, .09, mul(wall, 1.1), 'fb');
  }
  sootBand(B, F, 0, L, TOP - 1.6, TOP - .1, 1);
  // crenellated parapet with corbelled cornice
  box(B.stone, F, 0, L, TOP - .1, TOP + .5, -T, .02, wall, 'f'); box(B.stone, F, 0, L, TOP + .1, TOP + .3, 0, .22, mul(wall, 1.1), 'fbt');
  for (let u = .2; u < L - .2; u += .7) box(B.stone, F, u, u + .36, TOP + .5, TOP + 1.0, -.25, .02, wall, 'fltr');
  box(B.stone, F, 0, L, TOP + .45, TOP + .55, -.25, .25, mul(wall, 1.05), 'tf');
}
