// Things built for the big city: river wall, bridge, promenade and square furniture, lane clutter, ends of the streets.
// Local frame: origin on the ground, +z towards the front, unless a builder says otherwise. Builders never read the layout.
import { KERB, RIVER } from './plan.js';
import { MODELS } from './street-models.js';
import { SIGN_UV } from './street-props.js';
import { CLOTH_UV as CL, lantern } from './street-life.js';

const rgb = (r, g, b) => (r << 16) | (g << 8) | b;
const pick = (r, a) => a[(r() * a.length) | 0];
const STONE = [rgb(176, 158, 128), rgb(164, 146, 118), rgb(188, 170, 140), rgb(154, 138, 112)];
export const LEAF_UV = {};

export function bench(M) { // slatted wooden bench on cast iron ends, sitter faces +z
  const iron = rgb(38, 44, 40), wood = rgb(128, 82, 44);
  for (const x of [-.82, .82]) { M.box('metal', x, .22, .17, .06, .44, .06, iron); M.box('metal', x, .22, -.17, .06, .44, .06, iron); M.box('metal', x, .42, 0, .07, .05, .46, iron); M.box('metal', x, .66, -.23, .06, .56, .05, iron, 0, -.18); M.box('metal', x, .62, .02, .07, .04, .42, iron); M.box('metal', x, .53, .2, .05, .18, .04, iron); }
  for (let k = 0; k < 4; k++) M.box('vc', 0, .45, -.15 + k * .11, 1.76, .035, .095, wood);
  for (let k = 0; k < 3; k++) M.box('vc', 0, .6 + k * .13, -.22 - k * .024, 1.76, .1, .03, wood, 0, -.18);
}
// stone parapet with iron panels, along +x from 0 to len
export function parapet(M, len, far) {
  M.box('vc', len / 2, .09, 0, len, .18, .42, STONE[1]);
  for (let x = 0; x < len - .1; x += 2.4) { const L = Math.min(2.4, len - x); M.box('vc', x + .14, .55, 0, .28, .92, .34, STONE[0]); M.box('vc', x + .14, 1.05, 0, .36, .09, .42, STONE[2]); M.sph('vc', x + .14, 1.15, 0, .09, .09, .09, STONE[2], 14, 10);
    M.box('metal', x + L / 2 + .12, .9, 0, L - .24, .06, .09, rgb(36, 52, 46));
    if (far) continue;
    M.box('metal', x + L / 2 + .12, .3, 0, L - .24, .04, .05, rgb(36, 52, 46));
    for (let b = .46; b < L - .04; b += .2) M.box('metal', x + b, .56, 0, .028, .68, .028, rgb(36, 52, 46));
    M.ring('metal', x + L / 2 + .12, .6, 0, .17, .018, rgb(36, 52, 46), 0, 0, 24, 6); }
}
// embankment wall below the promenade: faces -x of its local frame's +z... local +x runs along the river, +z out over the water
export function embankment(M, len, r, far) {
  const y0 = RIVER.y - .4, H = KERB - y0;
  M.box('vc', len / 2, y0 + H / 2, -.3, len, H - .02, .5, rgb(92, 82, 68));
  M.box('vc', len / 2, KERB - .07, .08, len, .14, .34, STONE[2]);
  if (far) return;
  const rows = 6, rh = (H - .16) / rows;
  for (let j = 0; j < rows; j++) for (let x = (j % 2) * -.8; x < len; x += 1.6) { const a = Math.max(0, x), b = Math.min(len, x + 1.57); if (b - a < .2) continue; const c = j < 2 ? rgb(86, 90, 68) : pick(r, STONE); M.box('vc', (a + b) / 2, y0 + j * rh + rh / 2, -.02 - r() * .04, b - a, rh - .03, .12, c); }
}
// the quay under the bridge deck: centred on local x, from below the water to the underside of the girders
export function abutment(M, len, r, far) {
  const y0 = RIVER.y - .4, top = -.55, H = top - y0;
  M.box('vc', 0, y0 + H / 2, -.3, len, H, .5, rgb(88, 78, 64));
  if (far) return;
  const rows = 5, rh = H / rows;
  for (let j = 0; j < rows; j++) for (let x = -len / 2 + (j % 2) * -.8; x < len / 2; x += 1.6) { const a = Math.max(-len / 2, x), b = Math.min(len / 2, x + 1.57); if (b - a < .2 || (j < 4 && b > -1.4 && a < 1.4)) continue; M.box('vc', (a + b) / 2, y0 + (j + .5) * rh, .02 + r() * .025, b - a, rh - .02, .12, j < 2 ? rgb(86, 90, 68) : pick(r, STONE)); }
  M.box('vc', 0, y0 + H * .4, -.02, 2.7, H * .8, .04, rgb(16, 14, 12)); // the dark of the arch
  for (let x = -1.2; x <= 1.2; x += .24) M.box('metal', x, y0 + H * .4, .06, .035, H * .8, .035, rgb(44, 40, 36));
  for (let a = 0; a <= 8; a++) { const t = a / 8 * Math.PI; M.box('vc', -Math.cos(t) * 1.45, y0 + H * .68 + Math.sin(t) * .55, .08, .46, .34, .16, STONE[2], 0, 0, Math.PI / 2 - t); }
}
// the bridge: girder, parapets and lamps' feet between x0 and x0+len (local x = world x, origin at z of the road), piers where given
export function bridgeSpan(M, len, far) {
  const conc = rgb(150, 138, 118);
  for (const z of [-6.9, 6.9]) { M.box('vc', len / 2, -.33, z, len, .74, .34, conc); M.box('vc', len / 2, .13, z + Math.sign(z) * .08, len, .1, .42, STONE[2]); if (!far) for (let x = .6; x < len; x += 1.5) M.box('vc', x, -.34, z + Math.sign(z) * .2, .7, .44, .07, STONE[0]); }
  M.box('vc', len / 2, -.45, 0, len, .42, 13.4, rgb(98, 88, 74));
  for (const z of [-4.6, 0, 4.6]) M.box('vc', len / 2, -.9, z, len, .55, .5, rgb(84, 76, 66));
  for (const z of [-6.85, 6.85]) M.at(0, KERB, z, 0, () => parapet(M, len, far));
}
export function pier(M, r, far) {
  const base = RIVER.y - .6, h = -1.1 - base;
  M.box('vc', 0, base + h / 2, 0, 2.2, h, 12.4, STONE[3]);
  for (const s of [-1, 1]) { M.cyl('vc', 0, base, s * 6.2, 1.1, 1.1, h, STONE[1], far ? 6 : 14); M.cyl('vc', 0, base + h, s * 6.2, .2, 1.25, .5, STONE[2], far ? 6 : 14); }
  M.box('vc', 0, -1.12, 0, 2.6, .26, 13.6, STONE[2]);
  if (!far) for (let y = base + .5; y < -1.3; y += .45) for (const x of [-1.11, 1.11]) M.box('vc', x, y, 0, .03, .04, 12.4, rgb(90, 80, 66));
}
// a gap in the west quay's parapet: stone steps down along the wall (towards -z) to a low timber landing; local origin on the wall face line x = -300
export function quaySteps(M, r, far) {
  const y = RIVER.y, n = 14, H = KERB - (y + .45), rise = H / n;
  for (const z of [-1.6, 1.6]) { M.box('vc', -.2, KERB + .62, z, .44, 1.24, .44, STONE[0]); M.box('vc', -.2, KERB + 1.29, z, .56, .12, .56, STONE[2]); }
  for (let i = 0; i < n; i++) { const top = KERB - rise * (i + 1), z = 1.4 - i * .34; M.box('vc', .95, (top + y - .5) / 2, z, 1.3, top - y + .5, .345, i % 3 ? STONE[1] : STONE[3]); M.box('vc', .95, top - .03, z + .02, 1.36, .06, .38, STONE[2]); }
  M.box('vc', .95, y + .1, -4.9, 1.6, .7, 3.4, STONE[3]); M.box('vc', .95, y + .47, -4.9, 1.7, .08, 3.5, STONE[2]);
  if (far) return;
  M.box('metal', -.2, KERB + .95, 0, .05, .04, 2.8, rgb(36, 52, 46)); M.box('metal', -.2, KERB + .55, 0, .04, .03, 2.8, rgb(36, 52, 46)); // the chain across
  for (let i = 0; i <= 6; i++) { const z = 1.4 - i * .8, top = KERB - rise * Math.min(n, (1.4 - z) / .34); M.box('metal', 1.55, top + .45, z, .05, .9, .05, rgb(36, 52, 46)); if (i < 6) M.tube('metal', [[1.55, top + .9, z], [1.55, top + .9 - rise * .8 / .34, z - .8]], .025, rgb(36, 52, 46)); }
  for (const z of [-3.6, -6.2]) { M.cyl('vc', 1.85, y - .5, z, .09, .11, 1.5, rgb(74, 54, 38), 8); M.ring('vc', 1.85, y + .82, z, .12, .03, rgb(150, 128, 90)); }
  for (let i = 0; i < 9; i++) M.box('vc', 2.15, y + .42, -3.4 - i * .34, .9, .07, .3, rgb(120 - (i % 3) * 8, 90 - (i % 3) * 6, 58));
  M.ring('vc', .35, y + .62, -6.3, .2, .06, rgb(46, 44, 42));
}
// houseboat moored along the bank: hull along local z (= world z)
export function houseboat(M, r, far) {
  const y = RIVER.y, wall = pick(r, [rgb(226, 214, 188), rgb(180, 200, 196), rgb(214, 176, 130), rgb(236, 228, 210)]), trim = pick(r, [rgb(44, 92, 112), rgb(150, 62, 46), rgb(56, 100, 68)]);
  M.box('vc', 0, y + .35, 0, 5.4, .9, 15, rgb(74, 52, 36)); M.box('paint', 0, y + .84, 0, 5.6, .12, 15.3, trim);
  M.box('vc', 0, y + 2.1, -.8, 4.2, 2.4, 10.6, wall); M.box('vc', 0, y + 3.38, -.8, 4.7, .16, 11.2, trim);
  M.box('vc', 0, y + 4.3, -2.4, 3.2, 1.7, 5.4, wall); M.box('vc', 0, y + 5.22, -2.4, 3.8, .12, 6.2, trim);
  if (far) return;
  for (const s of [-1, 1]) for (let z = -5.2; z < 4; z += 1.7) { const lit = r() < .3; M.box('paint', s * 2.11, y + 2.15, z, .06, 1.25, .85, trim); M.box(lit ? 'emis' : 'metal', s * 2.14, y + 2.15, z, .03, 1.05, .66, lit ? rgb(150, 100, 50) : rgb(50, 56, 62)); M.box('paint', s * 2.17, y + 2.15, z, .02, 1.05, .04, trim); }
  for (let z = -4.4; z < .2; z += 1.5) for (const s of [-1, 1]) { M.box('metal', s * 1.61, y + 4.35, z, .04, .9, .7, rgb(56, 60, 66)); }
  for (const s of [-1, 1]) { M.box('paint', s * 2.55, y + 1.75, 0, .05, .05, 14.6, trim); M.box('paint', s * 2.2, y + 4.22, .4, .05, .05, 5.4, trim); for (let z = -7.2; z <= 7.2; z += .8) M.box('vc', s * 2.55, y + 1.32, z, .045, .86, .045, rgb(220, 210, 190)); for (let z = -2.2; z < 3.2; z += .7) M.box('vc', s * 2.2, y + 3.85, z, .035, .75, .035, rgb(220, 210, 190)); }
  M.sw = .6; M.quad('cloth', [[-2.3, y + 3.05, 4.4], [2.3, y + 3.05, 4.4], [2.3, y + 2.75, 7.3], [-2.3, y + 2.75, 7.3]], 0xffffff, CL['stripe' + ((r() * 6) | 0)], true); M.sw = 0;
  for (const s of [-1, 1]) M.cyl('vc', s * 2.2, y + .9, 7.2, .04, .04, 1.88, trim, 6);
  for (let i = 0; i < 6; i++) { const x = -2 + r() * 4, z = 4.8 + r() * 2.2; M.cyl('vc', x, y + .9, z, .2, .15, .34, rgb(160, 92, 60), 8); tuft(M, r, x, y + 1.2, z, .34, .85); tuft(M, r, x, y + 1.34, z, .24); }
  // roof deck: rail, a pergola with a striped cover, chairs, pots, a water tank
  for (let z = -5.4; z <= .2; z += .8) for (const s of [-1, 1]) M.box('vc', s * 1.75, y + 5.62, z, .04, .7, .04, rgb(220, 210, 190));
  for (const s of [-1, 1]) M.box('paint', s * 1.75, y + 5.98, -2.6, .05, .05, 5.6, trim);
  for (const x of [-1.5, 1.5]) for (const z of [-4.8, -2.2]) M.cyl('vc', x, y + 5.27, z, .035, .035, 1.7, rgb(110, 80, 52), 6);
  M.sw = .3; M.quad('cloth', [[-1.7, y + 6.95, -5], [1.7, y + 6.95, -5], [1.7, y + 7.02, -2], [-1.7, y + 7.02, -2]], 0xffffff, CL['stripe' + ((r() * 6) | 0)], true); M.sw = 0;
  for (const x of [-.6, .7]) M.at(x, y + 5.27, -3.4 + x * .5, x * 3, () => M.model(MODELS['chair-wood'], trim, .1));
  M.cyl('paint', -1, y + 5.27, -.6, .42, .42, .8, rgb(190, 190, 180), 10);
  for (let i = 0; i < 5; i++) { const x = .4 + r() * 1.1, z = -1.4 + r() * 1.2; M.cyl('vc', x, y + 5.27, z, .17, .12, .28, rgb(160, 92, 60), 8); tuft(M, r, x, y + 5.45, z, .3, .85); tuft(M, r, x, y + 5.56, z, .2); }
  for (const s of [-1, 1]) for (let z = -6; z < 6; z += 2.2) M.ring('vc', s * 2.72, y + .45, z, .3, .09, rgb(34, 32, 30), 0, Math.PI / 2, 10, 5);
  for (const z of [-6, 5]) M.tube('vc', [[2.6, y + .9, z], [4.4, y + 2.4, z + .6]], .025, rgb(120, 100, 70));
}
export function gangway(M) { for (let i = 0; i < 6; i++) M.box('vc', 0, RIVER.y + 1 + i * .02, i * .7, 1.1, .08, .66, rgb(110, 82, 54)); }

// ---------- carts of the promenade
function cartBase(M, col, trim) {
  M.box('paint', 0, .78, 0, 1.5, .5, .8, col); M.box('vc', 0, 1.06, 0, 1.62, .07, .92, rgb(150, 110, 70)); M.box('paint', 0, .6, .41, 1.52, .07, .02, trim); M.box('paint', 0, .98, .41, 1.52, .07, .02, trim);
  for (const x of [-.55, .55]) for (const z of [-.45, .45]) { M.ring('metal', x, .29, z, .26, .035, rgb(40, 40, 42), 0, 0, 14, 5); M.box('metal', x, .29, z, .48, .03, .03, rgb(90, 88, 84)); M.box('metal', x, .29, z, .03, .48, .03, rgb(90, 88, 84)); }
  M.box('metal', -.98, .86, 0, .5, .04, .05, rgb(60, 60, 62));
}
export function teaCart(M, r) {
  cartBase(M, rgb(48, 100, 130), rgb(230, 200, 120));
  for (const x of [-.7, .7]) M.cyl('metal', x, 1.08, -.3, .018, .018, 1.2, rgb(120, 110, 90), 6);
  M.sw = .4; M.quad('cloth', [[-.95, 2.3, -.55], [.95, 2.3, -.55], [.95, 2.12, .6], [-.95, 2.12, .6]], 0xf2e8d2, CL.stripe2, true); M.sw = 0;
  M.quad('sign', [[-.6, .64, .425], [.6, .64, .425], [.6, .96, .425], [-.6, .96, .425]], 0xffffff, SIGN_UV.tea);
  M.cyl('metal', -.45, 1.1, -.05, .13, .2, .34, rgb(196, 160, 90), 12); M.sph('metal', -.45, 1.46, -.05, .13, .08, .13, rgb(196, 160, 90), 10, 6); M.cyl('metal', -.45, 1.52, -.05, .02, .02, .1, rgb(150, 110, 60), 6); M.tube('metal', [[-.33, 1.28, -.05], [-.18, 1.45, -.05]], .018, rgb(150, 120, 70));
  for (let i = 0; i < 2; i++) M.at(.05 + i * .42, 1.1, .08, r() * 6, () => M.model(MODELS.tea, null, .05));
  for (let i = 0; i < 6; i++) M.cyl('vc', .1 + i * .1, 1.1, -.28, .045, .04, .17, pick(r, [rgb(160, 60, 40), rgb(90, 110, 50), rgb(190, 150, 70), rgb(120, 70, 40)]), 8);
}
export function cornCart(M, r) {
  cartBase(M, rgb(150, 60, 42), rgb(236, 208, 130));
  M.box('metal', -.25, 1.16, 0, .8, .14, .56, rgb(52, 50, 48)); M.box('emis', -.25, 1.235, 0, .66, .01, .42, rgb(150, 52, 12));
  for (let i = 0; i < 9; i++) M.box('metal', -.55 + i * .075, 1.25, 0, .012, .012, .52, rgb(70, 68, 64));
  const corn = (x, y, z, yaw, c) => M.cyl('vc', x, y, z, .022, .042, .25, c, 8, yaw, 0, Math.PI / 2);
  for (let i = 0; i < 4; i++) corn(-.3 + (i % 2) * .08, 1.28, -.18 + i * .11, (r() - .5) * .4, pick(r, [rgb(206, 150, 44), rgb(150, 96, 30), rgb(232, 190, 60)]));
  for (let i = 0; i < 14; i++) corn(.45 + (r() - .5) * .25, 1.12 + Math.floor(i / 5) * .06, (r() - .5) * .5, (r() - .5) * 2.6, pick(r, [rgb(196, 176, 90), rgb(130, 150, 60), rgb(224, 196, 80)]));
  M.quad('sign', [[-.55, .64, .425], [.55, .64, .425], [.55, .95, .425], [-.55, .95, .425]], 0xffffff, SIGN_UV.corn);
  M.cyl('metal', .66, 1.1, -.3, .02, .02, 1.1, rgb(120, 110, 90), 6); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283, b = (i + 1) / 8 * 6.283; M.quad('cloth', [[.66, 2.4, -.3], [.66 + Math.cos(a) * .9, 2.1, -.3 + Math.sin(a) * .9], [.66 + Math.cos(b) * .9, 2.1, -.3 + Math.sin(b) * .9], [.661, 2.4, -.3]], i % 2 ? 0xf2e8d2 : 0xd8a040, CL.stripe3, true); }
}

// ---------- planting
export function tuft(M, r, x, y, z, s, tone = 1) { // a clump of leaf cards: shrubs, hedges and grass borders
  for (let k = 0; k < 4; k++) { const a = r() * 6.28, lean = .25 + r() * .5, w = s * (.8 + r() * .5), h = s * (.9 + r() * .6), dx = Math.cos(a) * w / 2, dz = Math.sin(a) * w / 2, ox = -Math.sin(a) * h * lean * .6, oz = Math.cos(a) * h * lean * .6;
    const g = Math.min(255, (215 + r() * 60) * tone) | 0; M.quad('leaf', [[x - dx * .3, y, z - dz * .3], [x + dx * .3, y, z + dz * .3], [x + dx + ox, y + h * .8, z + dz + oz], [x - dx + ox, y + h * .8, z - dz + oz]], rgb(g, Math.min(255, g + 10), g * .72 | 0), r() < .5 ? LEAF_UV.ficusA : LEAF_UV.ficusB); }
}
// planted bed with a stone edge, centred at the origin
// one flower: stalk, two pointed leaves, then a tulip cup, a daisy with its yellow eye, or a broad five-petalled bloom
function flower(M, r, x, y, z, kind, col) {
  const h = .09 + r() * .14, lx = (r() - .5) * .06, lz = (r() - .5) * .06, X = x + lx, Y = y + h, Z = z + lz, turn = r() * 6.28;
  M.blade(x, y, z, .007, .004, h * 1.02, lx, lz, rgb(58, 102, 34));
  for (let k = 0; k < 2; k++) { const a = turn + k * 2.6, c = Math.cos(a), s = Math.sin(a), L = .06 + r() * .05, u = y + h * (.15 + r() * .25); M.petal([x, u, z], [x + c * L * .55 - s * .02, u + L * .45, z + s * L * .55 + c * .02], [x + c * L, u + L * .5, z + s * L], [x + c * L * .55 + s * .02, u + L * .45, z + s * L * .55 - c * .02], rgb(72, 118, 40)); }
  const [n, L, W, lift, mid] = kind === 0 ? [5, .042, .022, .058, .8] : kind === 1 ? [10, .048, .0075, .012, .55] : [5, .046, .019, .028, .7];
  for (let k = 0; k < n; k++) { const a = turn + k * 6.283 / n, c = Math.cos(a), s = Math.sin(a); M.petal([X, Y, Z], [X + c * L * mid - s * W, Y + lift * .7, Z + s * L * mid + c * W], [X + c * L, Y + lift * (kind === 0 ? 1.25 : .9), Z + s * L], [X + c * L * mid + s * W, Y + lift * .7, Z + s * L * mid - c * W], col); }
  const eye = kind === 0 ? rgb(90, 60, 30) : rgb(240, 196, 48);
  M.blade(X, Y, Z, .011, 0, .022, 0, 0, eye); M.blade(X, Y, Z, 0, .011, .022, 0, 0, eye);
}
export function bed(M, r, w, d, far, flowers = true) {
  for (const [x, z, sx, sz] of [[0, -d / 2 + .12, w, .24], [0, d / 2 - .12, w, .24], [-w / 2 + .12, 0, .24, d - .48], [w / 2 - .12, 0, .24, d - .48]]) M.box('vc', x, .1, z, sx, .2, sz, STONE[0]);
  M.box('turf', 0, .06, 0, w - .4, .14, d - .4, rgb(84, 112, 40));
  // a clipped box hedge inside the kerb, broken in the middle of the long sides
  const hx = w / 2 - .44, hz = d / 2 - .44, gap = 1.1;
  for (const s of [-1, 1]) { for (const t of [-1, 1]) M.box('hedge', t * (hx + gap + .15) / 2, .27, s * hz, hx - gap + .15, .3, .34, rgb(62, 92, 34)); M.box('hedge', s * hx, .27, 0, .34, .3, 2 * hz - .34, rgb(62, 92, 34)); }
  if (far) { for (let i = 0; i < w * d / 22; i++) M.ico('vc', (r() - .5) * (w - 2), .2, (r() - .5) * (d - 2), .35 + r() * .25, rgb(62, 86, 34), 0); return; }
  // flower beds: an oval of dark soil planted thick with real heads (petals round a centre) on leafy stalks of different heights
  const spots = []; if (flowers) { const n = w < 6 ? 1 : 3; for (let c = 0; c < n; c++) spots.push(n > 1 ? [(c - 1) * (w - 4) / 3 + (r() - .5) * 1.2, (r() - .5) * (d - 3.6), .9 + r() * .5, .55 + r() * .25] : [0, 0, w / 2 - .55, d / 2 - .36]); }
  const detail = M.detail; M.detail = true;
  for (const [cx, cz, rx, rz] of spots) { M.at(cx, 0, cz, 0, () => M.sph('turf', 0, .12, 0, rx + .12, .035, rz + .12, rgb(62, 44, 28), 14, 5));
    const col = pick(r, [rgb(204, 48, 60), rgb(238, 176, 40), rgb(196, 70, 160), rgb(236, 232, 218), rgb(232, 100, 44)]), kind = (r() * 3) | 0, n = Math.min(46, (rx * rz * 62) | 0);
    for (let i = 0; i < n; i++) { const a = r() * 6.28, q = Math.sqrt(r()); flower(M, r, cx + Math.cos(a) * q * rx, .14, cz + Math.sin(a) * q * rz, kind, col); } }
  // tufts of blades: scattered over the lawn, thicker against the hedge
  const tufts = (w * d * 1.5) | 0;
  for (let i = 0; i < tufts; i++) { let x = (r() - .5) * (w - 1.3), z = (r() - .5) * (d - 1.3); const edge = i % 4 === 0;
    if (edge) { if (r() < w / (w + d)) z = (r() < .5 ? -1 : 1) * (hz - .2 - r() * .15); else x = (r() < .5 ? -1 : 1) * (hx - .2 - r() * .15); }
    if (spots.some(p => ((x - p[0]) / p[2]) ** 2 + ((z - p[1]) / p[3]) ** 2 < 1.1)) continue;
    const k = .85 + r() * .3, col = rgb(86 * k + r() * 30, 120 * k, 40 * k);
    for (let n = 0; n < 4; n++) { const a = r() * 6.28, o = r() * .09, h = (edge ? .11 : .065) + r() * .065; M.blade(x + Math.cos(a) * o, .128, z + Math.sin(a) * o, -Math.sin(a) * .011, Math.cos(a) * .011, h, Math.cos(a) * h * .5, Math.sin(a) * h * .5, col); } }
  M.detail = detail;
}
export function fountain(M, r, far) {
  const s = far ? 8 : 28;
  M.cyl('vc', 0, 0, 0, 3.3, 3.45, .5, STONE[0], s, 0, 0, 0, true); M.cyl('vc', 0, 0, 0, 2.95, 2.95, .5, STONE[1], s, 0, 0, 0, true); M.ring('vc', 0, .52, 0, 3.12, .2, STONE[2], Math.PI / 2, 0, s, 6);
  M.cyl('metal', 0, .3, 0, 3.0, 3.0, .05, rgb(52, 92, 92), s);
  M.cyl('vc', 0, 0, 0, .45, .65, 1.3, STONE[1], 12); M.cyl('vc', 0, 1.3, 0, 1.45, .35, .34, STONE[0], s); M.ring('vc', 0, 1.66, 0, 1.4, .09, STONE[2], Math.PI / 2, 0, s, 5); M.cyl('metal', 0, 1.6, 0, 1.36, 1.36, .04, rgb(80, 130, 130), s);
  M.cyl('vc', 0, 1.6, 0, .18, .28, .9, STONE[1], 10); M.cyl('vc', 0, 2.5, 0, .7, .15, .2, STONE[0], far ? 8 : 18); M.sph('vc', 0, 2.95, 0, .18, .25, .18, STONE[2], 10, 8);
  if (far) return;
  const w = rgb(176, 204, 208);
  for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283, c = Math.cos(a), q = Math.sin(a); M.tube('paint', [[c * 1.44, 1.68, q * 1.44], [c * 1.66, 1.55, q * 1.66], [c * 1.82, 1.1, q * 1.82], [c * 1.92, .36, q * 1.92]], .012, w); M.ring('paint', c * 1.92, .355, q * 1.92, .14, .012, w, Math.PI / 2, 0, 9, 3); }
  for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283 + .2, c = Math.cos(a), q = Math.sin(a); M.tube('paint', [[c * .68, 2.72, q * .68], [c * .86, 2.62, q * .86], [c * 1.0, 1.68, q * 1.0]], .01, w); M.tube('paint', [[c * 2.9, .5, q * 2.9], [c * 2.5, 1.15, q * 2.5], [c * 2.05, 1.05, q * 2.05], [c * 1.8, .36, q * 1.8]], .014, w); }
  for (let i = 0; i < 40; i++) { const a = r() * 6.28, rr = .1 + r() * .25; M.ico('paint', Math.cos(a) * rr, 3.15 + r() * .35, Math.sin(a) * rr, .022, w, 0); }
}
// an invented abstract monument: four leaning granite blades that twist round a gilded ring, on a stepped plinth
export function monument(M, r, far) {
  const gr = rgb(120, 96, 88), gr2 = rgb(150, 124, 110);
  for (let k = 0; k < 3; k++) M.box('vc', 0, .18 + k * .34, 0, 5.2 - k * 1.1, .34, 5.2 - k * 1.1, STONE[k % 2]);
  M.box('vc', 0, 1.5, 0, 2.1, 1.0, 2.1, gr2); M.box('vc', 0, 2.06, 0, 2.4, .14, 2.4, STONE[2]);
  for (let b = 0; b < 4; b++) { const a0 = b * Math.PI / 2 + .4, n = far ? 5 : 16;
    for (let i = 0; i < n; i++) { const t = (i + .5) / n, a = a0 + t * 1.5, rr = .72 - .66 * t * t + .5 * Math.sin(Math.PI * t) * .5, h = 9.5 / n;
      M.box('vc', Math.cos(a) * rr, 2.13 + t * 9.5, Math.sin(a) * rr, .52 - .32 * t, h * 1.12, .24 - .12 * t, b % 2 ? gr : gr2, -a); } }
  M.ring('metal', 0, 7.3, 0, 1.15, .09, rgb(206, 160, 70), Math.PI / 2 - .35, 0, far ? 10 : 30, 6); M.sph('metal', 0, 11.9, 0, .24, .24, .24, rgb(214, 170, 80), 12, 8);
  if (!far) for (let i = 0; i < 4; i++) M.at(0, 0, 0, i * Math.PI / 2, () => { M.box('metal', 0, 1.5, 1.07, 1.2, .5, .03, rgb(92, 74, 46)); for (let k = -2; k <= 2; k++) M.box('metal', k * .22, 1.5, 1.09, .05, .34, .02, rgb(180, 140, 70)); });
}

// ---------- lamps and lanes
export function wallLantern(M, r) { // old city: iron bracket on a wall (wall at z = 0, lane towards +z) with a pierced brass lantern
  const iron = rgb(34, 30, 28);
  M.box('metal', 0, 3.3, .03, .1, .5, .05, iron); M.box('metal', 0, 3.5, .35, .035, .035, .66, iron); M.tube('metal', [[0, 3.12, .04], [0, 3.3, .3], [0, 3.48, .5]], .014, iron); M.tube('metal', [[0, 3.48, .66], [0, 3.28, .66]], .006, iron);
  lantern(M, 0, 2.82, .66, 1.25, r() < .1); M.sph('emis', 0, 2.99, .66, .055, .08, .055, rgb(255, 176, 84), 8, 6);
}
export function poleLamp(M) { // brick quarter: a bare concrete pole with a bent arm, +z towards the way
  M.cyl('vc', 0, 0, 0, .08, .15, 6.2, rgb(140, 134, 122), 8); M.tube('metal', [[0, 6.0, 0], [0, 6.4, .5], [0, 6.42, 1.0]], .03, rgb(80, 80, 76)); M.box('paint', 0, 6.38, 1.12, .2, .09, .34, rgb(100, 100, 96)); M.box('emis', 0, 6.33, 1.12, .14, .02, .26, rgb(255, 206, 130));
  M.box('paint', .0, 2.2, .14, .3, .4, .12, rgb(96, 100, 96)); for (let i = 0; i < 4; i++) M.box('metal', 0, 5.2 + i * .14, 0, .5, .025, .025, rgb(60, 60, 60), i);
}
export function copperStall(M, r, w = 2.4) {
  const cu = [rgb(184, 112, 66), rgb(196, 140, 70), rgb(160, 96, 60), rgb(206, 166, 90)], wd = rgb(86, 58, 36);
  M.box('vc', 0, .7, .66, w - .2, .06, .72, wd); for (const x of [-w / 2 + .18, w / 2 - .18]) for (const z of [.36, .96]) M.box('vc', x, .35, z, .06, .7, .06, wd);
  for (const y of [1.3, 1.85, 2.35]) M.box('vc', 0, y, .12, w - .1, .04, .24, wd);
  const pot = (x, y, z, s) => { const c = pick(r, cu), k = r(); if (k < .4) { M.sph('metal', x, y + .13 * s, z, .15 * s, .13 * s, .15 * s, c, 10, 7); M.cyl('metal', x, y + .23 * s, z, .08 * s, .06 * s, .08 * s, c, 10); M.ring('metal', x, y + .31 * s, z, .085 * s, .012 * s, c, Math.PI / 2, 0, 10, 4); }
    else if (k < .7) { M.cyl('metal', x, y, z, .06 * s, .1 * s, .2 * s, c, 10); M.cyl('metal', x, y + .2 * s, z, .03 * s, .06 * s, .14 * s, c, 8); M.tube('metal', [[x + .08 * s, y + .12 * s, z], [x + .2 * s, y + .3 * s, z]], .012 * s, c); }
    else { M.cyl('metal', x, y, z, .17 * s, .11 * s, .12 * s, c, 12); M.ring('metal', x, y + .12 * s, z, .17 * s, .012 * s, c, Math.PI / 2, 0, 12, 4); } };
  for (let i = 0; i < 6; i++) pot(-.95 + i * .38, .73, .5 + r() * .3, .9 + r() * .5);
  M.detail = true;
  for (const y of [1.32, 1.87]) for (let i = 0; i < 5; i++) pot(-.92 + i * .46 + (r() - .5) * .08, y, .14, .7 + r() * .4);
  for (let i = 0; i < 5; i++) M.cyl('metal', -.9 + i * .45, 2.62, .06, .2 + r() * .06, .2 + r() * .06, .02, pick(r, cu), 16, 0, Math.PI / 2, 0);
  for (let i = 0; i < 6; i++) { const x = -1 + i * .4; M.tube('vc', [[x, 2.45, 1.1], [x, 2.2, 1.1]], .004, 0x333333); pot(x, 1.92 - r() * .05, 1.1, .8); }
  M.detail = false;
  M.cyl('vc', 0, 2.45, 1.1, .018, .018, w - .1, rgb(110, 110, 106), 6, 0, 0, Math.PI / 2); for (const x of [-w / 2 + .05, w / 2 - .05]) M.cyl('vc', x, 0, 1.1, .022, .026, 2.55, wd, 6);
  for (let i = 0; i < 4; i++) pot(-.8 + i * .55, 0, 1.0 + r() * .1, 1.3);
  M.sw = .5; M.quad('cloth', [[-w / 2 - .1, 3.0, .05], [w / 2 + .1, 3.0, .05], [w / 2 + .1, 2.66, 1.25], [-w / 2 - .1, 2.66, 1.25]], 0xffffff, CL.appl0, true); M.sw = 0;
  return { w, d: 1.3 };
}
export function plasticChair(M, r, col) { M.model(MODELS['chair-plastic'], col ?? pick(r, [rgb(48, 96, 150), rgb(188, 52, 44), rgb(226, 218, 196), rgb(60, 130, 78), rgb(230, 160, 44)]), .1); }
export function barrel(M, r) { const c = pick(r, [rgb(50, 84, 130), rgb(140, 70, 40), rgb(96, 100, 92)]); M.cyl('paint', 0, 0, 0, .29, .29, .88, c, 14); for (const y of [.03, .3, .6, .86]) M.ring('paint', 0, y, 0, .295, .018, c, Math.PI / 2, 0, 14, 4); }
export function rubble(M, r) { // a heap of sand and broken brick
  M.sph('vc', 0, 0, 0, .75, .3, .45, rgb(170, 134, 92), 10, 6); for (let i = 0; i < 22; i++) { const a = r() * 6.28, q = Math.sqrt(r()); M.box('vc', Math.cos(a) * q * .7, .04 + (1 - q) * .28, Math.sin(a) * q * .4, .2, .09, .11, pick(r, [rgb(160, 76, 52), rgb(140, 66, 46), rgb(150, 140, 122)]), r() * 3, r() * .6, r() * .4); }
}
export function rebar(M, r) { for (let i = 0; i < 9; i++) M.tube('metal', [[-1.5 + r() * .2, .08 + r() * .14, r() * .3 - .15], [1.4 + r() * .2, .08 + r() * .12, r() * .3 - .15]], .009, rgb(120, 70, 48)); }
export function cementBags(M, r) { for (let i = 0; i < 5; i++) M.box('vc', (r() - .5) * .15 + (i % 2) * .1, .07 + Math.floor(i / 2) * .13, (i % 2) * .2 - .1, .62, .13, .36, rgb(168, 156, 132), (r() - .5) * .3); }
export function goal(M) { const w = rgb(220, 214, 200); for (const x of [-1, 1]) M.cyl('paint', x, 0, 0, .04, .04, 1.3, w, 8); M.cyl('paint', 0, 1.3, 0, .04, .04, 2.04, w, 8, 0, 0, Math.PI / 2); for (let i = 0; i <= 8; i++) M.tube('vc', [[-1 + i * .25, 1.3, 0], [-1 + i * .25, 0, -.5]], .006, rgb(140, 140, 130)); for (let j = 1; j < 5; j++) M.tube('vc', [[-1, 1.3 - j * .26, -j * .1], [1, 1.3 - j * .26, -j * .1]], .006, rgb(140, 140, 130)); M.ico('paint', .4, .13, 1.6, .13, rgb(226, 220, 208), 1); }

// ---------- ends of the streets
export function hoarding(M, len, r, far) { // works fencing along +x, front +z
  const g = [rgb(56, 100, 82), rgb(62, 110, 90), rgb(48, 90, 76)];
  for (let x = 0, i = 0; x < len - .05; x += 2.2, i++) { const w = Math.min(2.2, len - x); M.box('paint', x + w / 2, 1.3, 0, w - .03, 2.6, .06, g[i % 3]); if (far) continue;
    for (let k = .15; k < w - .1; k += .22) M.box('paint', x + k, 1.3, .04, .08, 2.5, .03, g[(i + 1) % 3]);
    M.box('metal', x, 1.35, .06, .09, 2.8, .09, rgb(90, 90, 88)); M.cyl('vc', x, 0, .3, .14, .2, .14, rgb(120, 112, 100), 8);
    if (i % 3 === 1) M.quad('sign', [[x + .1, 1.45, .075], [x + 2.1, 1.45, .075], [x + 2.1, 2.1, .075], [x + .1, 2.1, .075]], 0xffffff, SIGN_UV.hoard);
    else if (r() < .7) { const px = x + .3 + r() * .7; M.quad('sign', [[px, .9, .072], [px + .6, .9, .072], [px + .6, 1.75, .072], [px, 1.75, .072]], 0xe8e2d4, SIGN_UV['poster' + ((r() * 8) | 0)]); } }
}
export function ironGate(M, w, far) { // a shut park gate between stone piers, centred
  for (const x of [-w / 2 - .35, w / 2 + .35]) { M.box('vc', x, 1.6, 0, .7, 3.2, .7, STONE[0]); M.box('vc', x, 3.28, 0, .9, .18, .9, STONE[2]); M.sph('vc', x, 3.55, 0, .24, .24, .24, STONE[1], 10, 7); }
  const iron = rgb(34, 46, 40);
  for (const y of [.25, 2.2]) M.box('metal', 0, y, 0, w, .08, .08, iron);
  if (far) { M.box('metal', 0, 1.3, 0, w, 2.0, .04, iron); return; }
  for (let x = -w / 2 + .12; x < w / 2; x += .18) { const h = 2.45 + .45 * Math.cos(x / w * Math.PI); M.box('metal', x, h / 2 + .1, 0, .035, h, .035, iron); M.cyl('metal', x, h + .1, 0, .0, .05, .14, iron, 6); }
  M.ring('metal', 0, 1.25, .03, .45, .03, iron, 0, 0, 18, 5);
}
export function cone(M) { M.box('vc', 0, .02, 0, .42, .04, .42, rgb(40, 38, 36)); M.cyl('paint', 0, .04, 0, .03, .16, .66, rgb(222, 96, 36), 10); M.cyl('paint', 0, .3, 0, .09, .115, .12, rgb(228, 222, 206), 10); }
export function roadworks(M, r) { // across the bridge: local +x = the side he comes from, z = across the deck
  for (let z = -5.6; z <= 5.7; z += 1.9) M.at(0, z < -4 || z > 4 ? KERB : 0, z, Math.PI / 2, () => M.model(MODELS.barrier, null, .04));
  for (let z = -4.6; z <= 4.8; z += 1.55) M.at(1.1 + r() * .5, 0, z + (r() - .5) * .4, r(), () => cone(M));
  M.at(-1.6, 0, -2.6, 0, () => rubble(M, r)); M.at(-2.4, 0, 2.2, 1.2, () => rubble(M, r)); M.at(-1.2, 0, 1.0, 0, () => barrel(M, r)); M.at(-1.3, 0, -.5, 0, () => barrel(M, r)); M.at(-3, 0, -1, .4, () => cementBags(M, r)); M.at(-3.4, 0, .6, 1.4, () => rebar(M, r));
  for (const z of [-1.0, 1.0]) M.cyl('metal', .35, 0, z, .035, .035, 1.9, rgb(70, 70, 72), 6);
  M.quad('sign', [[.4, 1.35, 1.5], [.4, 1.35, -1.5], [.4, 2.3, -1.5], [.4, 2.3, 1.5]], 0xffffff, SIGN_UV.roadwork); M.box('paint', .36, 1.82, 0, .05, 1.0, 3.06, rgb(40, 40, 40));
  for (const z of [-6.2, -2, 2, 6.2]) M.sph('emis', .35, 1.28, z, .07, .09, .07, rgb(255, 150, 30), 8, 6);
}

// ---------- New Cairo street furniture: granite, graphite steel, clipped green. Local +x runs along the kerb, +z towards the road.
const GRAPHITE = rgb(52, 56, 60), STEEL = rgb(150, 154, 156), GRANITE = [rgb(158, 154, 150), rgb(146, 143, 141), rgb(168, 163, 156), rgb(138, 137, 138)], LEDC = rgb(255, 226, 182);
export function ledLamp(M, far) { // slim tapered mast, a flat arm over the kerb with the light on its underside
  M.cyl('metal', 0, 0, 0, .055, .11, 6.6, GRAPHITE, far ? 5 : 10); M.box('metal', 0, 6.62, .62, .08, .07, 1.36, GRAPHITE); M.box('metal', 0, 6.6, 1.42, .3, .09, .62, GRAPHITE);
  M.box('emis', 0, 6.548, 1.44, .22, .018, .5, LEDC);
  if (far) return;
  M.cyl('metal', 0, 0, 0, .17, .19, .1, STEEL, 12); M.box('metal', 0, .62, .1, .07, .34, .012, STEEL); M.cyl('metal', 0, 6.3, 0, .075, .075, .32, STEEL, 10);
}
export function ledPost(M, far) { // the low one: a mast with a flat lit disc
  M.cyl('metal', 0, 0, 0, .045, .08, 4.3, GRAPHITE, far ? 5 : 10); M.cyl('emis', 0, 4.3, 0, .2, .14, .09, LEDC, far ? 6 : 14); M.cyl('metal', 0, 4.39, 0, .34, .3, .07, GRAPHITE, far ? 6 : 16);
}
export function granite(M, r, len) { // kerb stones laid over the painted kerb
  for (let x = -len / 2; x < len / 2 - .05;) { const w = Math.min(1.2, len / 2 - x); M.box('vc', x + w / 2, KERB / 2 + .008, 0, w - .012, KERB + .012, .29, GRANITE[(r() * 4) | 0]); x += w; }
}
export function lawn(M, r, len, far) { // a strip of grass in a low stone edge
  M.box('turf', 0, .022, 0, len, .044, .76, rgb(74, 108, 40));
  for (const z of [-.41, .41]) M.box('vc', 0, .032, z, len + .1, .064, .06, GRANITE[2]);
  if (far) return;
  for (let i = 0; i < len * 7; i++) { const x = (r() - .5) * (len - .1), z = (r() - .5) * .66; M.blade(x, .04, z, .012, .006, .045 + r() * .04, (r() - .5) * .03, (r() - .5) * .03, rgb(78, 116, 42)); }
}
export function hedgeRun(M, r, len, far) { // a squarely clipped hedge in a stone trough
  M.box('vc', 0, .12, 0, len, .24, .5, GRANITE[0]); M.box('vc', 0, .25, 0, len + .04, .03, .54, GRANITE[2]);
  M.box('hedge', 0, .53, 0, len - .08, .52, .4, rgb(54, 88, 34));
  if (far) return;
  M.box('hedge', 0, .8, 0, len - .16, .05, .32, rgb(78, 114, 44));
  for (let i = 0; i < len * 16; i++) { const x = (r() - .5) * (len - .14), top = r() < .4, s = (r() - .5) * .34; M.blade(x, top ? .8 : .34 + r() * .42, top ? s : Math.sign(s || 1) * .2, .022, .01, .035 + r() * .03, (r() - .5) * .04, top ? 0 : Math.sign(s || 1) * .035, rgb(74, 112, 40)); }
}
export function planter(M, r, far) { // a square stone tub with a clipped ball over low flowers
  M.box('vc', 0, .26, 0, .72, .52, .72, GRANITE[2]); M.box('vc', 0, .53, 0, .8, .05, .8, GRANITE[0]); M.box('vc', 0, .03, 0, .6, .06, .76, GRANITE[3]);
  M.sph('hedge', 0, .86, 0, .31, .31, .31, rgb(56, 92, 36), far ? 6 : 14, far ? 4 : 10);
  if (far) return;
  for (let i = 0; i < 26; i++) { const a = r() * 6.28, d = .24 + r() * .1, x = Math.cos(a) * d, z = Math.sin(a) * d; M.blade(x, .55, z, .02, .008, .06 + r() * .04, (r() - .5) * .04, (r() - .5) * .04, rgb(70, 108, 40)); M.ico('vc', x * 1.02, .61 + r() * .03, z * 1.02, .022, i % 3 ? rgb(236, 232, 224) : rgb(196, 70, 130), 0); }
}
export function newBench(M, far) { // timber slats on two stone blocks, a low back on steel stays; sitter faces +z
  for (const x of [-.72, .72]) M.box('vc', x, .2, 0, .2, .4, .5, GRANITE[0]);
  for (let i = 0; i < 4; i++) M.box('vc', 0, .43, -.17 + i * .115, 1.82, .05, .095, rgb(148, 104, 66));
  for (const y of [.64, .77]) M.box('vc', 0, y, -.27, 1.82, .09, .04, rgb(148, 104, 66));
  if (far) return;
  for (const x of [-.72, .72]) M.box('metal', x, .62, -.3, .05, .42, .025, STEEL, 0, -.08);
}
export function newBin(M) { // brushed steel, dark hood
  M.cyl('metal', 0, 0, 0, .2, .2, .06, GRAPHITE, 14); M.cyl('metal', 0, .06, 0, .23, .21, .76, STEEL, 16); M.cyl('metal', 0, .86, 0, .25, .25, .06, GRAPHITE, 16); M.cyl('metal', 0, .92, 0, .1, .23, .08, GRAPHITE, 16);
  for (let i = 0; i < 3; i++) M.ring('metal', 0, .2 + i * .25, 0, .228, .008, GRAPHITE);
}
export function steelPost(M) { M.cyl('metal', 0, 0, 0, .075, .085, .74, STEEL, 12); M.cyl('metal', 0, .66, 0, .088, .088, .04, GRAPHITE, 12); M.sph('metal', 0, .74, 0, .075, .03, .075, STEEL, 10, 6); }
export function waySign(M, far) { // a district way-finding blade: graphite panel, white lines of lettering, a gold arrow
  for (const x of [-.46, .46]) M.cyl('metal', x, 0, 0, .025, .025, 2.3, STEEL, 8);
  M.box('paint', 0, 1.82, 0, 1.16, .86, .05, GRAPHITE);
  if (far) return;
  M.box('paint', 0, 2.3, 0, 1.2, .06, .06, rgb(190, 152, 84));
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const y = 2.08 - i * .26; let x = -.48; for (const w of [.19, .11, .24, .08].slice(i % 2)) { M.box('vc', x + w / 2, y, s * .028, w, .075, .004, rgb(232, 232, 226)); x += w + .045; } M.box('vc', .43, y, s * .028, .09, .025, .004, rgb(214, 172, 92)); M.box('vc', .46, y + .022, s * .028, .05, .022, .004, rgb(214, 172, 92), 0, 0, -.7); M.box('vc', .46, y - .022, s * .028, .05, .022, .004, rgb(214, 172, 92), 0, 0, .7); }
}
