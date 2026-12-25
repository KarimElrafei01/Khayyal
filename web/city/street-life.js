// Everyday life on the street. Solid objects come from Sculta models (street-models.js); fruit, cloth, signs, magazines, spices and litter are built here.
// Local frame: origin on the ground at the kerb line, +x along the pavement, +z towards the road, so things against the facade sit at negative z.
import { SIGN_UV } from './street-props.js';
import { MODELS } from './street-models.js';
const rgb = (r, g, b) => (r << 16) | (g << 8) | b;
const pick = (r, a) => a[(r() * a.length) | 0];
export const CLOTH_UV = {}; const CL = CLOTH_UV;

export function lantern(M, x, y, z, s = 1, hi = false) { M.at(x, y, z, 0, () => M.model(hi ? MODELS.lantern : MODELS.lanternlo, null, .06), s); }

function chair(M, kind, col, yaw, x, z) { M.at(x, 0, z, yaw, () => M.model(kind === 'plastic' ? MODELS['chair-plastic'] : MODELS['chair-wood'], col, .1)); }
function table(M, kind, x, z, col, r) {
  M.at(x, 0, z, r() * 6, () => M.model(kind === 'round' ? MODELS['table-round'] : MODELS['table-square'], col, .06));
  M.at(x + (r() - .5) * .1, .72, z + (r() - .5) * .1, r() * 6, () => M.model(MODELS.tea, null, .05), .9);
  if (r() < .35) { M.box('vc', x, .742, z + .02, .3, .02, .24, rgb(120, 76, 40), .2); M.box('vc', x, .754, z + .02, .27, .004, .21, rgb(190, 150, 90), .2); for (let k = 0; k < 6; k++) M.cyl('vc', x - .1 + k * .04, .758, z + .02, .012, .012, .008, k % 2 ? 0x111111 : 0xeeeeee, 6); }
}
function shisha(M, x, z, r) { M.at(x, 0, z, r() * 6, () => M.model(MODELS.shisha, null, .08)); }

// ahwa cafe: n table groups along +x, back chairs at the wall, front chairs by the road. Returns seats in local coordinates.
export function cafe(M, n, r, wallZ = -3.5) {
  const seats = [], tables = []; const colsP = [rgb(48, 96, 150), rgb(188, 52, 44), rgb(226, 218, 196), rgb(60, 130, 78), rgb(230, 160, 44), rgb(70, 74, 82)];
  const bz = wallZ + .32, tz = wallZ + .95, fz = wallZ + 1.5; let x = 0;
  for (let i = 0; i < n; i++) {
    const kind = r() < .55 ? 'round' : 'square', tc = pick(r, [rgb(40, 76, 128), rgb(176, 60, 52), rgb(205, 196, 170), rgb(150, 100, 56)]);
    table(M, kind, x, tz, tc, r); tables.push({ x, z: tz, d: .64 });
    for (const sx of [-1, 1]) {
      const wood = r() < .35, c = pick(r, colsP), jx = (r() - .5) * .14;
      if (!(i % 3 === 1 && sx > 0)) { const yw = (r() - .5) * .5; chair(M, wood ? 'wood' : 'plastic', c, yw, x + sx * .38 + jx, bz + (r() - .5) * .1); seats.push({ x: x + sx * .38 + jx, z: bz, yaw: yw }); }
      const wood2 = r() < .35, c2 = pick(r, colsP); const toStreet = r() < .22, yw2 = Math.PI + (r() - .5) * .5 + (toStreet ? Math.PI * .45 * sx : 0);
      const cx = x + sx * .3 + (r() - .5) * .1, cz = fz + (r() - .5) * .1; chair(M, wood2 ? 'wood' : 'plastic', c2, yw2, cx, cz); seats.push({ x: cx, z: cz, yaw: yw2 });
    }
    if (r() < .4) shisha(M, x + (r() < .5 ? -.62 : .62), tz + .12, r);
    x += 1.55 + r() * .25;
  }
  const bx = x - .2; M.box('vc', bx + .3, .42, wallZ + .3, 1.5, .05, .4, rgb(98, 64, 36)); for (let k = 0; k < 9; k++) M.box('vc', bx + .3, .452, wallZ + .12 + k * .045, 1.42, .018, .028, rgb(172, 140, 84)); for (const dx of [-.4, .4, 1.0]) for (const dz of [.12, .48]) M.box('vc', bx + dx, .2, wallZ + dz, .05, .4, .05, rgb(98, 64, 36));
  seats.push({ x: bx + .1, z: wallZ + .3, yaw: 0, bench: true }, { x: bx + .6, z: wallZ + .3, yaw: 0, bench: true });
  const kx = -1.1; M.box('vc', kx, .46, wallZ + .4, .7, .04, .5, rgb(96, 64, 38)); for (const [dx, dz] of [[-.3, -.2], [.3, -.2], [-.3, .2], [.3, .2]]) M.box('vc', kx + dx, .22, wallZ + .4 + dz, .04, .44, .04, rgb(80, 54, 32));
  M.cyl('metal', kx - .1, .48, wallZ + .4, .09, .13, .2, rgb(150, 150, 146), 10); M.cyl('metal', kx - .1, .68, wallZ + .4, .05, .09, .06, rgb(150, 150, 146), 10);
  M.at(kx + .15, .48, wallZ + .4, 0.4, () => M.model(MODELS.tea, null, .05), .9);
  return { seats, tables, minX: -1.5, maxX: bx + 1.1 };
}

// newspaper kiosk: Sculta body, centred at the origin, window towards +z. Magazines, snacks, awning and signs are cloth and paper.
export function kiosk(M, r, variant = 0) {
  const W = 1.6, D = 1.5, zf = .8;
  M.model(variant ? MODELS.kiosk2 : MODELS.kiosk, null, .05);
  const trimc = variant ? rgb(228, 200, 140) : rgb(238, 212, 120);
  // goods on the counter
  for (let i = 0; i < 8; i++) M.box('vc', -.6 + i * .17, 1.15, .93, .12, .15, .1, [rgb(200, 60, 50), rgb(240, 200, 60), rgb(60, 120, 190), rgb(230, 230, 220), rgb(60, 150, 90)][i % 5], r() * .3);
  for (let i = 0; i < 3; i++) M.cyl('vc', -.45 + i * .4, 1.125, .98, .04, .04, .2, pick(r, [rgb(190, 40, 40), rgb(40, 110, 60), rgb(230, 200, 50)]), 8);
  // newspapers and magazines hung by clips: lower front panel and both side walls
  const mag = (x0, z0, x1, z1, y, id, tilt) => M.quad('sign', [[x0, y, z0], [x1, y, z1], [x1 + tilt, y + .36, z1], [x0 + tilt, y + .36, z0]], 0xf2eee4, SIGN_UV['mag' + id], true);
  for (const row of [0, 1]) for (let k = 0; k < 3; k++) { const x = -.5 + k * .5 + (r() - .5) * .06, id = (r() * 16) | 0; mag(x - .17, zf + .02, x + .17, zf + .02, .26 + row * .38, id, (r() - .5) * .1); }
  for (const sx of [-1, 1]) for (const row of [0, 1, 2]) for (let k = 0; k < 4; k++) { const z = -.55 + k * .38, id = (r() * 16) | 0; mag(sx * (W / 2 + .01), z, sx * (W / 2 + .01), z + .33, .5 + row * .42, id, 0); }
  for (let k = 0; k < 7; k++) { const bx = -.42 + k * .14; M.tube('vc', [[bx, 1.98, zf + .02], [bx, 1.9, zf + .05]], .003, 0x555555); M.quad('sign', [[bx - .055, 1.74, zf + .06], [bx + .055, 1.74, zf + .06], [bx + .055, 1.9, zf + .06], [bx - .055, 1.9, zf + .06]], 0xffffff, SIGN_UV['bag' + (k % 6)], true); }
  M.quad('sign', [[-.65, 2.44, .64], [.65, 2.44, .64], [.65, 2.84, .64], [-.65, 2.84, .64]], 0xffffff, SIGN_UV[variant ? 'kiosk1' : 'kiosk0']);
  for (const [sx, id] of [[-1, 3], [1, 6]]) M.quad('sign', [[sx * (W / 2 + .004), .3, .5 * sx], [sx * (W / 2 + .004), .3, -.5 * sx], [sx * (W / 2 + .004), 1.5, -.5 * sx], [sx * (W / 2 + .004), 1.5, .5 * sx]], 0xeeeeee, SIGN_UV['poster' + id], false);
  M.sw = 1; M.quad('cloth', [[-W / 2 - .05, 2.0, zf + .65], [W / 2 + .05, 2.0, zf + .65], [W / 2 + .05, 2.24, zf - .02], [-W / 2 - .05, 2.24, zf - .02]], 0xffffff, CL['stripe' + (variant ? 0 : 2)], true); M.sw = 0;
  return { w: W, d: D, h: 2.4, zf };
}

function bananas(M, x, y, z, r, yaw) {
  M.at(x, y, z, yaw, () => {
    M.cyl('vc', 0, 0, 0, .02, .03, .2, rgb(90, 110, 40), 5, 0, 0, .3);
    for (let h = 0; h < 5; h++) for (let f = 0; f < 7; f++) { const hy = .03 + h * .035; M.cyl('vc', 0, hy, 0, .012, .026, .19 - h * .012, [rgb(224, 190, 52), rgb(214, 176, 44), rgb(232, 200, 66), rgb(190, 180, 60)][(r() * 4) | 0], 5, 0, 1.15 + (f - 3) * .06 - h * .12, (f - 3) * .26); }
  });
}
// fruit cart: wooden cart, wheels, crates and frame are the Sculta model (centred, customer side +z); fruit and the parasol are added here
export function fruitCart(M, r) {
  M.model(MODELS.fruitcart, null, .05);
  for (let i = 0; i < 9; i++) bananas(M, -.8 + i * .2, 1.65, -.42, r, (r() - .5) * .5);
  for (let i = 0; i < 6; i++) bananas(M, -.65 + i * .26 + (r() - .5) * .05, .95 + (i % 2) * .01, .0 + (i % 2) * .08, r, r() * 6);
  for (const [cx, col, n] of [[.55, rgb(236, 130, 20), 48], [-.1, rgb(190, 40, 34), 36], [.95, rgb(240, 160, 30), 24]]) {
    for (let k = 0; k < n; k++) { const a = r() * Math.PI * 2, rr = Math.sqrt(r()) * .17, lv = Math.floor(k / 14), ox = Math.cos(a) * rr, oz = Math.sin(a) * rr * .85; const c = col === rgb(190, 40, 34) && r() < .3 ? rgb(130, 170, 50) : col; M.ico('vc', cx + ox, .97 + lv * .04 + (.17 - rr) * .25, .22 + oz, .036 + r() * .006, c, 0); }
  }
  M.quad('sign', [[-.35, 1.18, .5], [.35, 1.18, .5], [.35, 1.55, .5], [-.35, 1.55, .5]], 0xffffff, SIGN_UV.price0);
  M.sw = .4; const px = -.6, pz = -.2, py = 2.4, rad = 1.35; const seg = 10;
  for (let i = 0; i < seg; i++) { const a0 = i / seg * Math.PI * 2, a1 = (i + 1) / seg * Math.PI * 2; M.quad('cloth', [[px, py + .42, pz], [px + Math.cos(a0) * rad, py, pz + Math.sin(a0) * rad], [px + Math.cos(a1) * rad, py, pz + Math.sin(a1) * rad], [px + .002, py + .42, pz]], i % 2 ? 0xf6efe0 : 0xd8493a, CL.stripe3, true); } M.sw = 0;
  return { w: 2.3, d: 1.1 };
}
export function fulCart(M, r, variant = 0) {
  M.model(variant ? MODELS.koshary : MODELS.ful, null, .05);
  M.sw = .5; M.quad('cloth', [[-.95, 2.35, -.5], [.95, 2.35, -.5], [.95, 2.15, .55], [-.95, 2.15, .55]], 0xf2e8d2, CL['stripe' + (variant ? 3 : 1)], true); M.sw = 0;
  M.quad('sign', [[-.55, 1.7, .505], [.55, 1.7, .505], [.55, 2.04, .505], [-.55, 2.04, .505]], 0xffffff, SIGN_UV[variant ? 'koshary' : 'ful'], false);
  M.quad('sign', [[.96, .74, .2], [.96, .74, -.2], [.96, 1.1, -.2], [.96, 1.1, .2]], 0xffffff, SIGN_UV[variant ? 'price1' : 'price2']);
  return { w: 1.9, d: 1.1 };
}
export function scooter(M, r, tint) { M.model(MODELS.scooter, tint, .08); }
