// Market alley: stalls (clothes, lanterns, spices, rugs), string lights, fabric shades, clay water jars. Stall frame: origin on the wall line, +z towards the alley.
import { SIGN_UV } from './street-props.js';
import { CLOTH_UV as CL, lantern } from './street-life.js';
const rgb = (r, g, b) => (r << 16) | (g << 8) | b;
const pick = (r, a) => a[(r() * a.length) | 0];

function legsTable(M, w, d, h, z0, top, leg) {
  M.box('vc', 0, h, z0 + d / 2, w, .05, d, top); for (const sx of [-1, 1]) for (const sz of [0, 1]) M.box('vc', sx * (w / 2 - .06), h / 2, z0 + .06 + sz * (d - .12), .05, h, .05, leg);
  M.box('vc', 0, h * .45, z0 + d / 2, w - .1, .03, d - .1, leg);
}
function garment(M, x, y, z, yaw, id, w = .46, h = .66) { M.at(x, y, z, yaw, () => { M.sw = 1; const ph = (x * 7.3 + id) % 6.28; M.surface('cloth', (u, v) => [(u - .5) * w * (1 - .06 * v), -h * (1 - v) - 0, .035 * Math.sin(u * 9 + ph) * (.35 + .65 * (1 - v)) + .05 * (1 - v) * Math.sin(u * 3.1 + ph)], 4, 3, 0xffffff, CL['garm' + id], true); M.sw = 0; M.box('vc', 0, .015, 0, .3, .012, .012, rgb(80, 60, 40)); }); }
function awning(M, w, y0, y1, z1, id, col = 0xffffff) { M.sw = .5; M.quad('cloth', [[-w / 2, y0, .05], [w / 2, y0, .05], [w / 2, y1, z1], [-w / 2, y1, z1]], col, CL['stripe' + id], true); M.sw = 0; for (const sx of [-1, 1]) { M.cyl('vc', sx * (w / 2 - .03), 0, z1 - .05, .022, .026, y1 + .02, rgb(100, 72, 44), 6); } M.tube('vc', [[-w / 2, y1, z1], [w / 2, y1, z1]], .012, rgb(70, 50, 30)); }
function board(M, name, w, y, z, x = 0) { M.quad('sign', [[x - w / 2, y, z], [x + w / 2, y, z], [x + w / 2, y + w * .3, z], [x - w / 2, y + w * .3, z]], 0xffffff, SIGN_UV[name]); M.box('paint', x, y + w * .15, z - .018, w + .05, w * .3 + .05, .03, rgb(60, 44, 30)); }

export function clothesStall(M, r, w = 2.4) {
  legsTable(M, w - .2, .55, .8, .15, rgb(116, 84, 52), rgb(80, 58, 36));
  for (let k = 0; k < 6; k++) M.box('vc', -.8 + k * .32, .86 + (k % 2) * .01, .43, .28, .1 + (k % 3) * .03, .22, [rgb(200, 70, 60), rgb(60, 110, 170), rgb(230, 200, 90), rgb(240, 238, 230), rgb(70, 140, 90)][k % 5], (r() - .5) * .3);
  M.box('vc', 0, .5, .08, w - .2, .8, .1, rgb(90, 66, 42)); M.box('vc', 0, 2.1, .1, w - .1, .04, .04, rgb(80, 58, 36));
  for (const row of [[1.0, 2.0], [.35, 2.1]]) { const z = row[0], y = row[1]; for (const sx of [-1, 1]) M.cyl('vc', sx * (w / 2 - .04), 0, z, .022, .026, y + .1, rgb(100, 72, 44), 6); M.cyl('vc', 0, y, z, .017, .017, w - .04, rgb(150, 150, 146), 6, 0, 0, Math.PI / 2); const n = Math.floor((w - .3) / .26); for (let i = 0; i < n; i++) garment(M, -w / 2 + .28 + i * .26, y - .02, z, (r() - .5) * 1.1, (r() * 9) | 0); }
  awning(M, w + .2, 2.75, 2.45, 1.2, 1 + ((r() * 3) | 0)); board(M, 'clothes', 1.3, 2.95, .1);
  return { w, d: 1.25 };
}
// a small brass lantern for the crowded shelves: a glass body between two brass cones (about a quarter of the model's triangles)
function trinket(M, x, y, z, s, n = 6) { const brass = rgb(170, 128, 58), glass = [rgb(255, 176, 76), rgb(255, 130, 60), rgb(255, 206, 120), rgb(120, 190, 150)][(Math.abs(x * 31 + y * 17) | 0) % 4];
  M.cyl('metal', x, y, z, .075 * s, .045 * s, .05 * s, brass, n); M.cyl('emis', x, y + .05 * s, z, .085 * s, .065 * s, .14 * s, glass, n, 0, 0, 0, true); M.cyl('metal', x, y + .19 * s, z, .012 * s, .1 * s, .09 * s, brass, n); M.cyl('metal', x, y + .28 * s, z, .012 * s, .012 * s, .04 * s, brass, 4); }
export function lanternStall(M, r, w = 2.4) {
  legsTable(M, w - .2, .6, .78, .15, rgb(84, 56, 34), rgb(60, 42, 26));
  for (const y of [1.3, 1.8, 2.3]) M.box('vc', 0, y, .12, w - .1, .04, .22, rgb(84, 56, 34));
  for (let i = 0; i < 5; i++) lantern(M, -.8 + i * .38, .8, .5 + (r() - .5) * .14, .6 + r() * .35);
  M.detail = true;
  for (const y of [1.34, 1.84]) for (let i = 0; i < 5; i++) { const s = .5 + r() * .5; trinket(M, -.85 + i * .42 + (r() - .5) * .06, y, .15 + (r() - .5) * .06, s * .75); }
  for (const z of [.55, 1.0]) { M.cyl('vc', 0, 2.15, z, .017, .017, w - .1, rgb(120, 120, 116), 6, 0, 0, Math.PI / 2); for (const sx of [-1, 1]) M.cyl('vc', sx * (w / 2 - .05), 0, z, .022, .026, 2.25, rgb(96, 70, 42), 6); for (let i = 0; i < 6; i++) { const s = .85 + r() * .6; M.tube('metal', [[-w / 2 + .2 + i * .38, 2.15, z], [-w / 2 + .2 + i * .25, 2.15 - .12 * s, z]], .004, rgb(150, 110, 50)); trinket(M, -w / 2 + .2 + i * .38, 2.15 - .12 * s - .3 * s, z, s, 8); } }
  for (let i = 0; i < 2; i++) { const lx = -.6 + i * 1.2 + (r() - .5) * .2; M.tube('vc', [[lx, 2.6, .85], [lx, 2.12 + .3 * 1.15, .85]], .004, 0x222222); lantern(M, lx, 2.12, .85, 1.15, i === 0); } // hung above 2.1 m, pierced brass
  M.detail = false;
  for (let i = 0; i < 3; i++) { const a = i % 3; M.cyl('metal', -.9 + a * .9, 1.0 + Math.floor(i / 3) * .6 - .0, .02, .24, .24, .015, rgb(184, 134, 60), 14, 0, Math.PI / 2, 0); }
  awning(M, w + .2, 2.85, 2.55, 1.25, 4); board(M, 'lantern', 1.3, 3.05, .1);
  return { w, d: 1.3 };
}
export function spiceStall(M, r, w = 2.4) {
  legsTable(M, w - .2, .55, .5, .1, rgb(110, 78, 48), rgb(76, 54, 34));
  const cols = [rgb(190, 40, 25), rgb(226, 170, 30), rgb(120, 70, 30), rgb(112, 132, 40), rgb(216, 110, 30), rgb(60, 40, 30), rgb(200, 180, 120)];
  for (let i = 0; i < 6; i++) { const x = -.95 + i * .38, c = cols[i % cols.length]; M.cyl('vc', x, .18, .9, .17, .19, .32, rgb(178, 150, 100), 9); M.ring('vc', x, .5, .9, .17, .02, rgb(160, 132, 88), Math.PI / 2, 0, 9, 4); M.cyl('vc', x, .48, .9, .0, .16, .13, c, 9); }
  M.detail = true;
  for (let i = 0; i < 8; i++) { const x = -.95 + i * .27, c = cols[(i + 2) % cols.length]; M.cyl('vc', x, .6, .3, .1, .1, .1, rgb(196, 190, 180), 8); M.cyl('vc', x, .7, .3, .0, .1, .09, c, 8); }
  for (const y of [1.2, 1.7, 2.2]) { M.box('vc', 0, y, .09, w - .1, .04, .18, rgb(84, 58, 36)); for (let i = 0; i < 9; i++) { M.cyl('vc', -.95 + i * .23, y + .02, .1, .06, .06, .17, pick(r, [rgb(150, 70, 40), rgb(80, 110, 60), rgb(170, 150, 90), rgb(120, 60, 60)]), 8); M.cyl('vc', -.95 + i * .23, y + .19, .1, .052, .052, .025, rgb(60, 50, 40), 8); } }
  M.cyl('metal', .7, .52, .3, .002, .12, .025, rgb(200, 160, 70), 10); M.cyl('metal', .7, .55, .3, .01, .01, .25, rgb(170, 130, 60), 5); M.box('metal', .7, .8, .3, .3, .012, .012, rgb(170, 130, 60));
  for (let i = 0; i < 7; i++) { M.sw = .5; const x = -1 + i * .33; M.tube('vc', [[x, 2.62, 1.05], [x, 2.35, 1.05]], .004, 0x555544); M.cyl('vc', x, 2.0, 1.05, .0, .07, .38, pick(r, [rgb(90, 110, 50), rgb(130, 120, 60), rgb(150, 90, 50)]), 7); M.sw = 0; }
  for (let i = 0; i < 4; i++) { const x = -.9 + i * .6; M.tube('vc', [[x, 2.6, .5], [x + .05, 2.1, .5]], .005, rgb(120, 50, 30)); for (let k = 0; k < 9; k++) M.cyl('vc', x + .05 * k / 9, 2.55 - k * .05, .5, .0, .022, .06, rgb(190, 36, 26), 5); }
  M.detail = false;
  awning(M, w + .2, 2.8, 2.55, 1.2, 3 + ((r() * 2) | 0)); board(M, 'spice', 1.3, 2.9, .1);
  return { w, d: 1.25 };
}
export function rugStall(M, r, w = 2.4) {
  M.cyl('vc', 0, 2.5, .22, .02, .02, w, rgb(90, 66, 40), 6, 0, 0, Math.PI / 2); M.cyl('vc', 0, 2.2, .75, .02, .02, w, rgb(90, 66, 40), 6, 0, 0, Math.PI / 2);
  for (const sx of [-1, 1]) M.cyl('vc', sx * (w / 2 - .03), 0, .75, .022, .026, 2.3, rgb(96, 70, 42), 6);
  for (let i = 0; i < 2; i++) { const x = -.6 + i * 1.2 + (r() - .5) * .1, id = (r() * 4) | 0; M.sw = .3; M.quad('cloth', [[x - .55, 1.4, .26], [x + .55, 1.4, .26], [x + .55, 2.48, .26], [x - .55, 2.48, .26]], 0xffffff, CL['rug' + id], true); M.sw = 0; }
  for (let i = 0; i < 3; i++) { const x = -.8 + i * .8, id = (r() * 4) | 0; M.sw = .5; M.quad('cloth', [[x - .35, 1.0, .78], [x + .35, 1.0, .78], [x + .35, 2.16, .78], [x - .35, 2.16, .78]], 0xffffff, CL['rug' + ((id + i) % 4)], true); M.sw = 0; }
  for (let k = 0; k < 4; k++) { const h = .06 + k * .06; M.box('cloth', -.5, .02 + k * .09, 1.05, 1.2 - k * .08, .08, .8, 0xffffff, (r() - .5) * .1, 0, 0, CL['rug' + (k % 4)]); }
  for (let k = 0; k < 3; k++) M.cyl('cloth', .7 + k * .05, .15 + k * .0, 1.3 - k * .22, .11, .11, 1.0, 0xe0d4c0, 10, 0, 0, Math.PI / 2 * 1, false);
  M.cyl('vc', .9, 0, .5, .2, .2, .38, rgb(120, 78, 44), 8); M.cyl('vc', .9, .38, .5, .21, .2, .03, rgb(70, 50, 30), 8);
  awning(M, w + .2, 2.85, 2.6, 1.25, 5); board(M, 'rugs', 1.3, 3.0, .1);
  return { w, d: 1.3 };
}
export function crates(M, r, n = 4) { for (let i = 0; i < n; i++) M.box('vc', (r() - .5) * .6 + (i % 2) * .3, .16 + Math.floor(i / 2) * .32, (i % 3) * .1, .5, .3, .38, pick(r, [rgb(150, 112, 66), rgb(130, 96, 56), rgb(98, 112, 80)]), (r() - .5) * .5); }
export function zeer(M) { // clay water jar on an iron stand with a tin cup
  M.at(0, 0, 0, 0, () => { for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2; M.box('metal', Math.cos(a) * .2, .45, Math.sin(a) * .2, .03, .9, .03, rgb(50, 50, 52), 0, Math.sin(a) * .18, -Math.cos(a) * .18); }
    M.ring('metal', 0, .8, 0, .22, .015, rgb(50, 50, 52), Math.PI / 2, 0, 14, 4); M.sph('vc', 0, 1.0, 0, .3, .32, .3, rgb(170, 108, 70), 14, 10); M.cyl('vc', 0, 1.24, 0, .14, .2, .1, rgb(160, 98, 62), 12); M.cyl('vc', 0, 1.33, 0, .15, .14, .03, rgb(140, 86, 54), 12); M.cyl('vc', 0, .33, 0, .1, .12, .06, rgb(120, 72, 44), 8); M.sph('vc', .22, .78, .12, .0, .0, .0, 0, 3, 3); M.cyl('metal', .3, .35, 0, .035, .03, .08, rgb(190, 190, 186), 8); });
}

// string lights, fabric shades and hanging lanterns across the alley (walls at z = z0 and z1)
export function alleyOverhead(M, r, z0, z1, xa, xb) {
  const bulbCols = [rgb(255, 210, 120), rgb(255, 238, 190), rgb(255, 120, 80), rgb(120, 190, 255), rgb(255, 170, 60)];
  for (let x = xa; x <= xb; x += 4.2 + r() * .6) {
    const y = 3.9 + r() * .5, sag = .22 + r() * .12, n = 10;
    M.cable('vc', [x, y, z0 + .02], [x, y, z1 - .02], sag, .006, 0x1a1a18, 14);
    for (let i = 1; i < n; i++) { const t = i / n, bz = z0 + (z1 - z0) * t, by = y - sag * 4 * t * (1 - t) - .06; M.cyl('vc', x, by, bz, .012, .012, .05, 0x222222, 5); M.sph('emis', x, by - .03, bz, .032, .04, .032, pick(r, bulbCols), 6, 5); }
  }
  for (const [x0, x1, id] of [[13.5, 21.6, 0], [29.4, 40, 1], [47.4, 56.5, 2]]) { // smooth sagging cloth shades: continuous surface, soft folds, frayed hems, patches
    const y = 3.4 + r() * .15, sag = .42, za = z0 + .05, zb = z1 - .05, ph = r() * 6, ph2 = r() * 6;
    const fn = (X) => (u, v) => { const x = X(u), t = v, ys = y - sag * 4 * t * (1 - t) - .06 * Math.sin(Math.PI * Math.min(1, (x - x0) / (x1 - x0)) * 1) ;
      const fold = (.045 * Math.sin(x * 2.3 + ph + t * 2.2) + .03 * Math.sin(x * 5.1 + ph2 - t * 3.)) * Math.sin(Math.PI * t) ** .7; return [x, ys + fold, za + (zb - za) * t + .04 * Math.sin(x * 1.7 + ph2) * Math.sin(Math.PI * t)]; };
    let k = 0; for (let x = x0; x < x1 - .01; x += 1.35, k++) { const xe = Math.min(x1, x + 1.35); M.sw = .5; const uv = CL['stripe' + ((id + k) % 6)];
      M.surface('cloth', fn(u => x + (xe - x) * u), Math.max(3, Math.round((xe - x) / .4)), 10, 0xffffff, uv, true); M.sw = 0; }
    // frayed hems at both ends and a couple of sewn patches
    for (const xe of [x0, x1]) for (let i = 0; i < 14; i++) { const t = (i + .5) / 14, pt = fn(u => xe)(0, t), ln = .05 + r() * .13; M.sw = .8; M.quad('cloth', [[pt[0], pt[1], pt[2] - .05], [pt[0], pt[1], pt[2] + .05], [pt[0] + (xe === x0 ? -.015 : .015), pt[1] - ln, pt[2] + .045], [pt[0] + (xe === x0 ? -.015 : .015), pt[1] - ln, pt[2] - .045]], 0xcfc4a6, CL['stripe' + id], true); M.sw = 0; }
    for (let i = 0; i < 3; i++) { const xp = x0 + 1 + r() * (x1 - x0 - 2), tp = .25 + r() * .5, w = .35 + r() * .3, h = .3 + r() * .3; const f2 = fn(u => xp + (u - .5) * w); const q0 = tp - h / 2 / (z1 - z0), q1 = tp + h / 2 / (z1 - z0);
      const pf = (u, v) => { const a = f2(u, q0 + (q1 - q0) * v); return [a[0], a[1] + .012, a[2]]; }; M.surface('cloth', pf, 3, 3, 0xffffff, CL['stripe' + ((id + i + 3) % 6)], true); }
  }
  for (let i = 0; i < 9; i++) { const x = xa + 2 + r() * (xb - xa - 4), zz = z0 + 1.5 + r() * (z1 - z0 - 3); M.tube('vc', [[x, 4.05, zz], [x, 3.35 + r() * .1, zz]], .004, 0x222222); lantern(M, x, 3.0 + r() * .1, zz, 1.3, i === 0); }
  // laundry lines high up
  for (const [x, y] of [[26, 5.6], [51, 5.9]]) { M.cable('vc', [x, y, z0 + .02], [x + 1.5, y + .2, z1 - .02], .5, .005, 0x333333, 12); for (let i = 0; i < 6; i++) { const t = (i + .8) / 7, zz = z0 + (z1 - z0) * t, yy = y + .2 * t - .5 * 4 * t * (1 - t) - .02; M.at(x + 1.5 * t, yy, zz, 1.57 + (r() - .5) * .4, () => { M.sw = 1; M.quad('cloth', [[-.2, -.6, 0], [.2, -.6, 0], [.2, 0, 0], [-.2, 0, 0]], 0xffffff, CL['garm' + ((r() * 9) | 0)], true); M.sw = 0; }); } }
}
