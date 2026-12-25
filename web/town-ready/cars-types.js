// Concrete vehicle models. Local frame: +z forward, +x to the left of travel (driver side: left-hand drive), y up, origin on the ground at the footprint centre.
import { THREE, rgb, mulb, mix, clamp, Soup, emitGrid, sweep, Parts, mat } from './cars-util.js';
import { buildCar, finishCar, A } from './cars-models.js';

const BLACK = rgb(0x0c0c0d), RUBBER = rgb(0x171717), CHROME = rgb(0xc9ccd0), PLASTIC = rgb(0x26262a), SEAT = rgb(0x2a2420), WHITE = rgb(0xe8e6df);
const LAMP_HEAD = rgb(0xeee6cf), LAMP_TAIL = rgb(0xb01010), LAMP_AMBER = rgb(0xd88010), YELLOW = rgb(0xe3b11a);

// roof rack: perimeter rails, slats and feet. (x half-width, z0..z1, roof-height at each foot)
function roofRack(D, x, z0, z1, y, hgt = .085, bars = 11, col = rgb(0x1a1a1c)) {
  const P = D.parts, r = .0095;
  const ring = [[-x, y + hgt, z0], [x, y + hgt, z0], [x, y + hgt, z1], [-x, y + hgt, z1]];
  P.tubePath(ring, r, col, A.metal, 5, true);
  P.tubePath(ring.map(p => [p[0], y + .015, p[2]]), r * .9, col, A.metal, 5, true);
  for (let i = 0; i < 4; i++) P.tube([ring[i][0], y, ring[i][2]], ring[i], r, col, A.metal, 5);
  for (let i = 0; i <= bars; i++) { const z = z0 + (z1 - z0) * i / bars; P.tube([-x, y + .02, z], [x, y + .02, z], r * .8, col, A.metal, 4); }
  for (const sx of [-x, x]) for (let i = 1; i < 6; i++) { const z = z0 + (z1 - z0) * i / 6; P.tube([sx, y + .015, z], [sx, y + hgt, z], r * .8, col, A.metal, 4); }
  P.tube([-x * .5, y + .02, z0], [-x * .5, y + .02, z1], r * .8, col, A.metal, 4); P.tube([x * .5, y + .02, z0], [x * .5, y + .02, z1], r * .8, col, A.metal, 4);
}

function taxiSign(D, y, z, w = .36, h = .1, d = .15) {
  const P = D.parts; P.box(w, h, d, 0, y + h / 2, z, YELLOW, A.sign, .035, 0, 0, 0, 0); P.box(w * .85, h * .5, d * 1.02, 0, y + h * .55, z, rgb(0x2a2208), A.plastic, .02);
}

// dashboard, wheel, floor, seats and driver for a conventional car
function interior(D, o) {
  const P = D.parts, c = o.trim || rgb(0x2b2622);
  P.box(1.2, .03, o.floorL, 0, o.floorY ?? .26, o.floorZ, rgb(0x0a0908), A.cloth, .01);
  P.box(1.32, .18, .32, 0, o.dashY, o.dashZ, rgb(0x1b1917), A.plastic, .06, 0, -.15, 0, 0);
  const sx = .38, sy = o.seatY ?? .46;
  P.cyl(.18, .18, .02, sx, o.dashY + .13, o.dashZ - .17, rgb(0x121212), A.rubber, 1.15, 0, 0, 14); P.tube([sx, o.dashY + .06, o.dashZ - .03], [sx, o.dashY + .12, o.dashZ - .16], .018, rgb(0x121212), A.plastic, 5);
  D.seat(sx, o.seatZ, true, c); D.seat(-sx, o.seatZ, true, c);
  if (o.rear) D.seat(0, o.rearZ, false, c), P.box(1.3, .12, .5, 0, .46, o.rearZ, c, A.cloth, .05, 0, 0, 0, 2), P.box(1.3, .5, .12, 0, .76, o.rearZ - .24, c, A.cloth, .05, 0, -.12, 0, 0);
  if (o.driver !== false) D.person(sx, o.seatZ - .02, sy + .02, o.shirt || [.32, .34, .38], o.skin, o.hair, .1);
  if (o.passenger) D.person(-sx, o.seatZ - .02, sy + .02, o.pshirt || [.5, .42, .32], o.pskin, o.hair, .1);
}

export function oldTaxi(rng) {
  const rw = .29, tx = .67;
  const S = {
    rng, seed: 1, zmin: -2.05, zmax: 2.05, Rf: .55, nf: 2.5, Rr: .5, nr: 2.6,
    wheels: [{ x: tx, z: 1.27, r: rw, w: .17, steer: 1 }, { x: -tx, z: 1.27, r: rw, w: .17, steer: 1 }, { x: tx, z: -1.18, r: rw, w: .17 }, { x: -tx, z: -1.18, r: rw, w: .17 }],
    yb: [[-2.05, .36], [-1.85, .28], [-1.3, .22], [1.35, .22], [1.85, .27], [2.05, .33]],
    yT: [[-2.05, .8], [-1.95, .9], [-1.5, .96], [-.9, .965], [.2, .955], [.75, .94], [1.2, .88], [1.7, .81], [2.05, .74]],
    wB: .69, wM: .805, wT: .775, crown: .035, ymf: .45, rb: .05, rm: .32, rt: .08, dust: 1.2,
    hole: [-.88, .66],
    cab: {
      z0: -1.02, z1: .8, base: .9, roof: [[-1.02, .9], [-.95, .97], [-.72, 1.22], [-.52, 1.335], [-.1, 1.355], [.2, 1.345], [.46, 1.2], [.8, .93]],
      wBase: .745, wRoof: [[-1.02, .74], [-.5, .67], [.1, .66], [.5, .68], [.8, .74]], crown: .028, rr: .075,
      screen: [.3, .72], rear: [-.95, -.55], side: [[.06, .57], [-.64, -.02]], fill: [-.3, .15]
    },
    accent: (z, y, x, j) => (z > .62 || z < -.72) && (j <= 10 || j >= 22),
    accentPaint: false, roofZ: -.1
  };
  const { D, info } = buildCar(S), P = D.parts;
  const sh = D.S;
  // chrome bumpers with overriders
  D.sweepNose(1, .39, .1, .075, CHROME, A.chrome, .62, .99); D.sweepNose(-1, .41, .1, .075, CHROME, A.chrome, .62, .99);
  for (const s of [-1, 1]) { P.box(.07, .16, .09, s * .6, .4, D.endZ(s * .6, 1) + .03, rgb(0x1a1a1a), A.rubber, .03); P.box(.07, .16, .09, s * .6, .42, D.endZ(s * .6, -1) - .03, rgb(0x1a1a1a), A.rubber, .03); }
  // grille & lamps front
  D.lampRect(0, .6, .52, .14, 1, A.chrome, CHROME, .03, .012); D.lampRect(0, .6, .46, .1, 1, A.plastic, rgb(0x070707), .03, .02);
  for (const s of [-1, 1]) { D.lampRound(s * .56, .66, .09, 1, A.head, LAMP_HEAD); D.lampRect(s * .62, .52, .1, .05, 1, A.amber, LAMP_AMBER, .03, .006); }
  for (const s of [-1, 1]) { D.lampRect(s * .62, .73, .22, .12, -1, A.tail, LAMP_TAIL, .035, .004); D.lampRect(s * .48, .62, .1, .05, -1, A.head, rgb(0xd8d8d0), .03, .004); }
  D.lampRect(0, .6, .86, .03, -1, A.chrome, CHROME, .02, .004);
  // exhaust
  P.cyl(.032, .032, .3, .36, .27, D.endZ(.36, -1) - .02, rgb(0x2b2927), A.metal, Math.PI / 2, 0, 0, 8);
  // doors: seams, handles, belt trim
  for (const sd of [-1, 1]) {
    for (const z of [.62, -.05, -.1, -.74]) D.seam(z, .3, .905, rgb(0x050505), .007, sd);
    D.sideLine(-.74, .62, .3, .004, rgb(0x080808), .01, sd); D.sideLine(-1.75, 1.8, .905, .005, CHROME, .016, sd);
    D.handle(.0, .83, sd); D.handle(-.64, .83, sd);
    D.mirror(.7, .985, sd, rgb(0x1b1b1d));
  }
  // roof rack, sign
  roofRack(D, .6, -.62, .2, 1.355, .09);
  taxiSign(D, 1.36, .13, .38, .09, .14);
  // wipers, antenna
  P.tube([.38, .95, .6], [.05, 1.02, .52], .004, BLACK, A.rubber, 4); P.tube([-.05, .95, .6], [-.38, 1.02, .52], .004, BLACK, A.rubber, 4);
  interior(D, { dashY: .98, dashZ: .56, seatZ: -.05, rearZ: -.62, rear: true, floorL: 1.6, floorZ: -.1, skin: rgb(0x7a553b), shirt: [.36, .4, .44] });
  const g = finishCar(D, info);
  return { ...g, S, plates: [{ x: 0, y: .43, z: D.endZ(0, 1) + .012, ry: 0, w: .5, h: .12, col: 'o' }, { x: 0, y: .6, z: D.endZ(0, -1) - .012, ry: Math.PI, w: .5, h: .12, col: 'o' }], hx: .82, hz: 2.08, h: 1.36, name: 'oldtaxi', headlamps: [[.56, .66, 2.05], [-.56, .66, 2.05]], seatTop: 1.0 };
}

// black-and-white chequer stripe along the doors
function checker(D, z0, z1, y0, sq, rows) {
  const s = new Soup(), nb = Math.floor((z1 - z0) / sq), K = [.02, .02, .02];
  for (const sd of [-1, 1]) for (let r = 0; r < rows; r++) for (let i = 0; i < nb; i++) {
    if ((i + r) % 2) continue;
    const pt = (z, y) => { const x = D.sideX(z, y), n = D.sideN(z, y); return [sd * (x + .0035 * n[0]), y + .0035 * n[1], z]; };
    const za = z0 + i * sq, zb = za + sq, ya = y0 + r * sq, yb = ya + sq, a = pt(za, ya), b = pt(zb, ya), c = pt(zb, yb), d = pt(za, yb);
    s.tri(a, b, c, K, K, K, A.paintDetail); s.tri(a, c, d, K, K, K, A.paintDetail);
  }
  D.parts.addSoup(s, 2);
}
const PL = (D, x, y, end, w = .5, h = .12, col = 'o') => ({ x, y, z: D.endZ(x, end) + end * .012, ry: end > 0 ? D.noseYaw(x, end) : Math.PI + D.noseYaw(x, end), w, h, col });

export function newTaxi(rng) {
  const rw = .29, tx = .7;
  const S = {
    rng, seed: 2, zmin: -2.1, zmax: 2.13, Rf: .8, nf: 2.15, Rr: .62, nr: 2.3,
    wheels: [{ x: tx, z: 1.3, r: rw, w: .175, steer: 1, alloy: 1 }, { x: -tx, z: 1.3, r: rw, w: .175, steer: 1, alloy: 1 }, { x: tx, z: -1.25, r: rw, w: .175, alloy: 1 }, { x: -tx, z: -1.25, r: rw, w: .175, alloy: 1 }],
    yb: [[-2.1, .42], [-1.9, .3], [-1.3, .24], [1.35, .24], [1.9, .3], [2.13, .38]],
    yT: [[-2.1, .86], [-1.95, .93], [-1.5, .96], [-1.0, .955], [.2, .945], [.8, .925], [1.3, .85], [1.8, .77], [2.13, .7]],
    wB: .71, wM: .835, wT: .79, crown: .03, ymf: .42, rb: .06, rm: .36, rt: .1, dust: .7, hole: [-.95, .72],
    cab: {
      z0: -1.25, z1: .92, base: .88, roof: [[-1.25, .9], [-1.15, .98], [-.78, 1.28], [-.55, 1.395], [-.1, 1.43], [.3, 1.425], [.62, 1.3], [.92, .95]],
      wBase: .765, wRoof: [[-1.25, .74], [-.5, .67], [.3, .67], [.92, .75]], crown: .03, rr: .12,
      screen: [.36, .8], rear: [-1.15, -.62], side: [[.1, .66], [-.7, 0]], fill: [-.3, .2]
    },
    roofZ: -.1
  };
  const { D, info } = buildCar(S), P = D.parts;
  D.sweepNose(1, .36, .15, .06, PLASTIC, A.plastic, .7, .99); D.sweepNose(-1, .38, .15, .06, PLASTIC, A.plastic, .7, .99);
  D.lampRect(0, .6, .44, .08, 1, A.plastic, rgb(0x08080a), .03, .012); D.lampRect(0, .6, .5, .12, 1, A.chrome, CHROME, .028, .004);
  for (const s of [-1, 1]) { D.lampRect(s * .6, .7, .3, .11, 1, A.head, LAMP_HEAD, .04, .01); D.lampRect(s * .66, .55, .1, .05, 1, A.amber, LAMP_AMBER, .03, .006); D.lampRect(s * .62, .76, .3, .11, -1, A.tail, LAMP_TAIL, .04, .006); D.lampRect(s * .5, .56, .12, .04, -1, A.head, rgb(0xd8d8d0), .03, .004); D.lampRect(s * .6, .5, .08, .04, -1, A.amber, LAMP_AMBER, .03, .006); }
  P.cyl(.03, .03, .3, .38, .3, D.endZ(.38, -1) - .02, rgb(0x2b2927), A.metal, Math.PI / 2, 0, 0, 8);
  for (const sd of [-1, 1]) {
    for (const z of [.7, .08, .02, -.72, -.78]) D.seam(z, .32, .9, rgb(0x08080a), .006, sd);
    D.sideLine(-.78, .7, .32, .004, rgb(0x080808), .009, sd);
    D.handle(.1, .84, sd, rgb(0x2a2a2c)); D.handle(-.7, .84, sd, rgb(0x2a2a2c), .12);
    D.mirror(.75, 1.0, sd, rgb(0x1e1e20));
  }
  checker(D, -1.55, 1.55, .6, .055, 2);
  taxiSign(D, 1.43, .1, .36, .09, .15);
  P.tube([.38, .93, .8], [.05, 1.0, .72], .004, BLACK, A.rubber, 4); P.tube([-.05, .93, .8], [-.38, 1.0, .72], .004, BLACK, A.rubber, 4);
  interior(D, { dashY: .99, dashZ: .74, seatZ: -.1, rearZ: -.78, rear: true, floorL: 1.7, floorZ: -.1, trim: rgb(0x3a352f), shirt: [.55, .56, .6] });
  const g = finishCar(D, info);
  return { ...g, S, plates: [PL(D, 0, .44, 1), PL(D, 0, .62, -1)], hx: .85, hz: 2.15, h: 1.43, name: 'newtaxi', seatTop: 1.0 };
}

export function saloon(rng) {
  const rw = .295, tx = .69;
  const S = {
    rng, seed: 3, zmin: -2.15, zmax: 2.15, Rf: .7, nf: 2.4, Rr: .55, nr: 2.5,
    wheels: [{ x: tx, z: 1.33, r: rw, w: .17, steer: 1 }, { x: -tx, z: 1.33, r: rw, w: .17, steer: 1 }, { x: tx, z: -1.22, r: rw, w: .17 }, { x: -tx, z: -1.22, r: rw, w: .17 }],
    yb: [[-2.15, .4], [-1.95, .3], [-1.3, .25], [1.4, .25], [1.95, .3], [2.15, .38]],
    yT: [[-2.15, .84], [-2, .92], [-1.6, .975], [-1.0, .98], [.3, .97], [.9, .94], [1.4, .84], [1.85, .78], [2.15, .74]],
    wB: .7, wM: .82, wT: .79, crown: .028, ymf: .42, rb: .06, rm: .34, rt: .08, dust: 1.1, hole: [-.92, .74],
    cab: {
      z0: -1.2, z1: .93, base: .9, roof: [[-1.2, .92], [-1.1, 1.0], [-.78, 1.28], [-.5, 1.385], [-.1, 1.4], [.25, 1.395], [.55, 1.28], [.93, .96]],
      wBase: .765, wRoof: [[-1.2, .75], [-.5, .675], [.3, .675], [.93, .76]], crown: .028, rr: .09,
      screen: [.34, .8], rear: [-1.1, -.64], side: [[.08, .62], [-.68, 0]], fill: [-.3, .2]
    },
    roofZ: -.1
  };
  const { D, info } = buildCar(S), P = D.parts;
  D.sweepNose(1, .39, .12, .05, rgb(0x32302d), A.plastic, .66, .99); D.sweepNose(-1, .4, .12, .05, rgb(0x32302d), A.plastic, .66, .99);
  D.lampRect(0, .62, .6, .08, 1, A.plastic, rgb(0x0b0b0b), .03, .012); D.lampRect(0, .62, .64, .11, 1, A.chrome, rgb(0x6a6c6e), .028, .004);
  for (const s of [-1, 1]) { D.lampRect(s * .6, .7, .26, .12, 1, A.head, LAMP_HEAD, .04, .01); D.lampRect(s * .55, .52, .14, .05, 1, A.amber, LAMP_AMBER, .03, .006); D.lampRect(s * .6, .78, .26, .12, -1, A.tail, LAMP_TAIL, .04, .006); D.lampRect(s * .3, .6, .12, .04, -1, A.head, rgb(0xd8d8d0), .03, .004); }
  P.cyl(.03, .03, .26, .4, .3, D.endZ(.4, -1) - .02, rgb(0x2b2927), A.metal, Math.PI / 2, 0, 0, 8);
  for (const sd of [-1, 1]) {
    for (const z of [.66, .02, -.04, -.74]) D.seam(z, .32, .93, rgb(0x08080a), .006, sd);
    D.sideLine(-.74, .66, .32, .004, rgb(0x080808), .01, sd); D.sideLine(-1.8, 1.9, .72, .004, rgb(0x2a2a2a), .02, sd);
    D.handle(.08, .86, sd, rgb(0x2a2a2c)); D.handle(-.66, .86, sd, rgb(0x2a2a2c), .12);
    D.mirror(.72, 1.0, sd, rgb(0x1e1e20));
  }
  P.tube([.38, .96, .8], [.05, 1.02, .72], .004, BLACK, A.rubber, 4); P.tube([-.05, .96, .8], [-.38, 1.02, .72], .004, BLACK, A.rubber, 4);
  interior(D, { dashY: 1.0, dashZ: .76, seatZ: -.1, rearZ: -.78, rear: true, floorL: 1.7, floorZ: -.1, trim: rgb(0x46403a), shirt: [.4, .3, .22], passenger: 0 });
  const g = finishCar(D, info);
  return { ...g, S, plates: [PL(D, 0, .45, 1), PL(D, 0, .64, -1, .5, .12, 'b')], hx: .85, hz: 2.17, h: 1.4, name: 'saloon', seatTop: 1.0 };
}

export function hatch(rng) {
  const rw = .28, tx = .66;
  const S = {
    rng, seed: 4, zmin: -1.87, zmax: 1.88, Rf: .65, nf: 2.3, Rr: .4, nr: 2.6,
    wheels: [{ x: tx, z: 1.17, r: rw, w: .16, steer: 1 }, { x: -tx, z: 1.17, r: rw, w: .16, steer: 1 }, { x: tx, z: -1.1, r: rw, w: .16 }, { x: -tx, z: -1.1, r: rw, w: .16 }],
    yb: [[-1.87, .38], [-1.7, .3], [-1.2, .25], [1.25, .25], [1.7, .3], [1.88, .36]],
    yT: [[-1.87, .92], [-1.75, .96], [-1.3, .97], [.3, .95], [.8, .92], [1.25, .84], [1.7, .76], [1.88, .72]],
    wB: .67, wM: .795, wT: .765, crown: .028, ymf: .42, rb: .06, rm: .3, rt: .09, dust: 1.1, hole: [-1.6, .66],
    cab: {
      z0: -1.82, z1: .82, base: .9, roof: [[-1.82, .96], [-1.7, 1.06], [-1.35, 1.3], [-1.0, 1.405], [-.4, 1.425], [.15, 1.415], [.45, 1.3], [.82, .95]],
      wBase: .735, wRoof: [[-1.82, .7], [-1.2, .66], [.2, .66], [.82, .73]], crown: .03, rr: .1, Rr: .1,
      screen: [.3, .72], rear: [-1.74, -1.28], side: [[.0, .52], [-.74, -.06], [-1.26, -.8]], fill: [-.4, .2]
    },
    roofZ: -.4
  };
  const { D, info } = buildCar(S), P = D.parts;
  D.sweepNose(1, .38, .13, .05, rgb(0x2f2d2a), A.plastic, .62, .99); D.sweepNose(-1, .4, .13, .05, rgb(0x2f2d2a), A.plastic, .5, .99);
  D.lampRect(0, .62, .5, .09, 1, A.plastic, rgb(0x0b0b0b), .03, .012);
  for (const s of [-1, 1]) { D.lampRect(s * .52, .7, .24, .12, 1, A.head, LAMP_HEAD, .04, .01); D.lampRect(s * .56, .53, .12, .05, 1, A.amber, LAMP_AMBER, .03, .006); D.lampRect(s * .56, .84, .16, .2, -1, A.tail, LAMP_TAIL, .04, .006); }
  for (const sd of [-1, 1]) {
    for (const z of [.54, -.03, -.08, -.77, -.82]) D.seam(z, .32, .9, rgb(0x08080a), .006, sd);
    D.sideLine(-.82, .54, .32, .004, rgb(0x080808), .01, sd);
    D.handle(.0, .85, sd, rgb(0x2a2a2c), .1); D.handle(-.74, .85, sd, rgb(0x2a2a2c), .1);
    D.mirror(.62, .99, sd, rgb(0x1e1e20));
  }
  P.cyl(.03, .03, .26, .36, .3, D.endZ(.36, -1) - .02, rgb(0x2b2927), A.metal, Math.PI / 2, 0, 0, 8);
  P.tube([.36, .95, .74], [.05, 1.02, .66], .004, BLACK, A.rubber, 4); P.tube([-.05, .95, .74], [-.36, 1.02, .66], .004, BLACK, A.rubber, 4);
  interior(D, { dashY: .99, dashZ: .66, seatZ: -.12, rearZ: -.85, rear: true, floorL: 1.6, floorZ: -.35, trim: rgb(0x3b342d), shirt: [.62, .62, .6] });
  const g = finishCar(D, info);
  return { ...g, S, plates: [PL(D, 0, .46, 1), PL(D, 0, .72, -1, .5, .12, 'b')], hx: .82, hz: 1.9, h: 1.43, name: 'hatch', seatTop: 1.0 };
}

export function microbus(rng) {
  const rw = .31, tx = .73;
  const S = {
    rng, seed: 5, zmin: -2.4, zmax: 2.3, Rf: .6, nf: 2.5, Rr: .3, nr: 3,
    wheels: [{ x: tx, z: 1.45, r: rw, w: .19, steer: 1 }, { x: -tx, z: 1.45, r: rw, w: .19, steer: 1 }, { x: tx, z: -1.25, r: rw, w: .19 }, { x: -tx, z: -1.25, r: rw, w: .19 }],
    yb: [[-2.4, .42], [-2.2, .33], [-1.6, .28], [1.7, .28], [2.1, .33], [2.3, .4]],
    yT: [[-2.4, 1.0], [-2.2, 1.04], [.9, 1.04], [1.5, .98], [2.0, .88], [2.3, .78]],
    wB: .78, wM: .86, wT: .85, crown: .01, ymf: .5, rb: .06, rm: .3, rt: .07, dust: 1.3, hole: [-2.3, 1.15],
    cab: {
      z0: -2.37, z1: 1.8, base: 1.0, roof: [[-2.37, 1.9], [-2.0, 1.95], [.9, 1.97], [1.3, 1.9], [1.8, 1.05]],
      wBase: .86, wRoof: [[-2.37, .84], [1.3, .8], [1.8, .86]], crown: .03, rr: .1, Rr: .26, nr: 3,
      screen: [1.2, 1.7], side: [[.7, 1.4], [-.1, .6], [-.9, -.2], [-1.7, -1.0], [-2.25, -1.8]], accentPaint: true, fill: [-.5, .3, 1.0]
    },
    accent: null, accentPaint: true, roofZ: 0
  };
  const { D, info } = buildCar(S), P = D.parts;
  D.sweepNose(1, .4, .14, .05, rgb(0x4a4844), A.plastic, .6, .99); D.sweepNose(-1, .42, .14, .05, rgb(0x4a4844), A.plastic, .35, .99);
  D.lampRect(0, .66, .6, .16, 1, A.plastic, rgb(0x0b0b0b), .03, .012);
  for (const s of [-1, 1]) { D.lampRect(s * .62, .8, .22, .13, 1, A.head, LAMP_HEAD, .04, .01); D.lampRect(s * .66, .6, .12, .06, 1, A.amber, LAMP_AMBER, .03, .006); D.lampRect(s * .74, 1.1, .1, .5, -1, A.tail, LAMP_TAIL, .04, .004); }
  P.box(1.1, .5, .02, 0, 1.4, D.endZ(0, -1) - .01, rgb(0x080a0c), A.chrome, .02); // rear window
  for (const sd of [-1, 1]) {
    for (const z of [1.5, .62, -.15, .58]) D.seam(z, .36, 1.0, rgb(0x08080a), .006, sd);
    D.sideLine(-2.3, 1.9, .36, .004, rgb(0x080808), .012, sd);
    D.handle(.7, .9, sd, rgb(0x2a2a2c), .1); D.handle(-.2, .9, sd, rgb(0x2a2a2c), .1);
    D.mirror(1.55, 1.2, sd, rgb(0x1e1e20));
  }
  roofRack(D, .75, -2.1, .7, 1.99, .07, 10, rgb(0x2a2a2c));
  P.add(new THREE.TorusGeometry(.26, .1, 8, 14), mat(.1, 2.2, -.6, 0, 0, 0), RUBBER, A.rubber); P.cyl(.2, .2, .08, .1, 2.2, -.6, rgb(0x9a9a98), A.metal, Math.PI / 2, 0, 0, 12);
  P.tube([.4, 1.04, 1.55], [.05, 1.08, 1.5], .004, BLACK, A.rubber, 4); P.tube([-.05, 1.04, 1.55], [-.4, 1.08, 1.5], .004, BLACK, A.rubber, 4);
  // interior: driver + benches
  P.box(1.7, .03, 3.7, 0, .3, -.4, rgb(0x0a0908), A.cloth, .01);
  P.box(1.5, .2, .4, 0, 1.12, 1.45, rgb(0x1b1917), A.plastic, .06, 0, -.15, 0, 0);
  P.cyl(.19, .19, .02, .36, 1.22, 1.25, rgb(0x121212), A.rubber, 1.0, 0, 0, 14);
  D.seat(.36, 1.0, true, rgb(0x2a2a2e)); D.seat(-.36, 1.0, true, rgb(0x2a2a2e));
  for (const z of [.15, -.65, -1.45]) { P.box(1.55, .14, .5, 0, .62, z, rgb(0x2a2a2e), A.cloth, .05); P.box(1.55, .62, .12, 0, 1.0, z - .27, rgb(0x2a2a2e), A.cloth, .05, 0, -.08); }
  D.person(.36, .98, .56, [.45, .55, .62], rgb(0x7a553b), rgb(0x0e0b09), .1);
  D.person(-.4, -.55, .66, [.8, .78, .7], rgb(0x8a6246), rgb(0x1a1411), .05);
  D.person(.3, -.55, .66, [.55, .25, .2], rgb(0x6e4a34), rgb(0x0e0b09), .05);
  const g = finishCar(D, info);
  return { ...g, S, plates: [PL(D, 0, .52, 1, .5, .12, 'o'), PL(D, 0, .62, -1, .5, .12, 'o')], hx: .9, hz: 2.42, h: 1.97, name: 'microbus', seatTop: 2.0 };
}

export function pickup(rng) {
  const rw = .3, tx = .67;
  const S = {
    rng, seed: 6, zmin: -2.25, zmax: 2.25, Rf: .55, nf: 2.5, Rr: .12, nr: 3,
    wheels: [{ x: tx, z: 1.35, r: rw, w: .17, steer: 1 }, { x: -tx, z: 1.35, r: rw, w: .17, steer: 1 }, { x: tx, z: -1.3, r: rw, w: .17 }, { x: -tx, z: -1.3, r: rw, w: .17 }],
    yb: [[-2.25, .45], [-2.1, .38], [-1.7, .34], [1.7, .26], [2.05, .3], [2.25, .38]],
    yT: [[-2.25, .78], [-1.0, .8], [-.55, .9], [.7, .96], [1.3, .9], [1.8, .8], [2.25, .72]],
    wB: .7, wM: .82, wT: .8, crown: 0, ymf: .42, rb: .06, rm: .3, rt: .05, dust: 1.4, hole: [-.4, .62],
    cab: {
      z0: -.62, z1: .92, base: .9, roof: [[-.62, .95], [-.56, 1.3], [-.46, 1.52], [-.3, 1.585], [.1, 1.6], [.35, 1.55], [.6, 1.38], [.92, .98]],
      wBase: .78, wRoof: [[-.62, .76], [-.3, .7], [.4, .7], [.92, .77]], crown: .03, rr: .1, Rr: .1,
      screen: [.38, .78], rear: [-.57, -.47], side: [[0, .52], [-.4, -.06]], fill: [-.2, .2]
    },
    roofZ: 0
  };
  const { D, info } = buildCar(S), P = D.parts, PT = D.paint, W = [1, 1, 1];
  D.sweepNose(1, .4, .13, .06, rgb(0x2d2b28), A.plastic, .6, .99); D.sweepNose(-1, .5, .1, .05, rgb(0x3a3835), A.metal, .5, .99);
  D.lampRect(0, .62, .58, .14, 1, A.plastic, rgb(0x0b0b0b), .03, .012);
  for (const s of [-1, 1]) { D.lampRect(s * .6, .72, .2, .16, 1, A.head, LAMP_HEAD, .04, .01); D.lampRect(s * .66, .54, .12, .05, 1, A.amber, LAMP_AMBER, .03, .006); D.lampRect(s * .7, .82, .1, .16, -1, A.tail, LAMP_TAIL, .04, .004); }
  // bed: paint walls
  const bz0 = -2.23, bz1 = -.66, bh = .36, by = .8 + bh / 2;
  for (const s of [-1, 1]) PT.box(.05, bh, bz1 - bz0, s * .81, by, (bz0 + bz1) / 2, W, A.paintDetail, .01);
  PT.box(1.6, bh, .05, 0, by, bz1 - .03, W, A.paintDetail, .01); PT.box(1.6, bh * .95, .05, 0, by - .01, bz0 + .02, W, A.paintDetail, .01);
  P.box(1.58, .02, bz1 - bz0 - .06, 0, .82, (bz0 + bz1) / 2, rgb(0x2a2724), A.rubber, .005);
  for (const s of [-1, 1]) { P.box(.08, .04, bz1 - bz0, s * .83, .99 + bh * .45, (bz0 + bz1) / 2, rgb(0x3a3835), A.metal, .01); }
  D.lampRect(.7, .98, .1, .14, -1, A.tail, LAMP_TAIL, .04, .004); D.lampRect(-.7, .98, .1, .14, -1, A.tail, LAMP_TAIL, .04, .004);
  // load: sacks, crates, tarp
  const sack = [rgb(0xb9a47a), rgb(0xcbbf9d), rgb(0x9c8a64), rgb(0xd7cfbd)];
  let i = 0; for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) for (let l = 0; l < 2; l++) { P.sph(.2, -.45 + c * .45 + (r ? .1 : 0), .93 + r * .22 + (l ? 0 : 0), -1.0 - l * .55 - c * .02, sack[(i++) % 4], A.cloth, 1.15, .75, 1.35, 7); }
  for (let c = 0; c < 4; c++) P.box(.5, .3, .5, -.42 + (c % 2) * .55, 1.02 + (c > 1 ? .3 : 0), -1.95 + (c % 2) * .05, rgb(0x9a7344), A.cloth, .01, (c * .4));
  P.box(1.4, .08, .6, 0, 1.53, -1.45, rgb(0x2f5c8a), A.cloth, .03, .02, 0, .04);
  P.tube([-.7, 1.0, -1.7], [.7, 1.4, -1.2], .006, rgb(0xcfc9b8), A.cloth, 3);
  for (const sd of [-1, 1]) {
    for (const z of [.52, -.05, -.4]) D.seam(z, .34, .95, rgb(0x08080a), .006, sd);
    D.handle(0.02, .87, sd, rgb(0x2a2a2c), .1);
    D.mirror(.58, 1.12, sd, rgb(0x1e1e20));
  }
  P.tube([.38, .96, .8], [.05, 1.02, .72], .004, BLACK, A.rubber, 4);
  interior(D, { dashY: 1.0, dashZ: .76, seatZ: -.05, floorL: 1.2, floorZ: .1, trim: rgb(0x3b342d), shirt: [.3, .35, .28] });
  const g = finishCar(D, info);
  return { ...g, S, plates: [PL(D, 0, .46, 1), PL(D, .02, .7, -1, .5, .12, 'o')], hx: .86, hz: 2.27, h: 1.6, name: 'pickup', seatTop: 1.0 };
}

export function tuktuk(rng) {
  const rw = .21;
  const S = {
    rng, seed: 7, zmin: -1.3, zmax: 1.3, Rf: .75, nf: 2.2, Rr: .5, nr: 2.2,
    wheels: [{ x: 0, z: 1.0, r: rw, w: .1, steer: 1 }, { x: .6, z: -.72, r: rw, w: .1 }, { x: -.6, z: -.72, r: rw, w: .1 }],
    yb: [[-1.3, .34], [-1.0, .3], [1.0, .3], [1.3, .36]],
    yT: [[-1.3, .8], [-1.0, .82], [.2, .84], [.6, .9], [1.0, .84], [1.3, .62]],
    wB: .6, wM: .675, wT: .66, crown: .02, ymf: .4, rb: .05, rm: .25, rt: .07, dust: 1.5, hole: [-1.0, .55], archGap: .06, lip: .02,
    cab: {
      z0: -1.25, z1: 1.0, base: .86, roof: [[-1.25, .95], [-1.2, 1.5], [-1.1, 1.66], [-.5, 1.74], [.3, 1.72], [.7, 1.6], [1.0, .95]],
      wBase: .66, wRoof: [[-1.25, .65], [-.3, .66], [.7, .66], [1.0, .66]], crown: .06, rr: .12, Rr: .35,
      screen: [.52, .96], open: [[-.95, .45, 1, 6], [-.95, .45, 22, 27]], fill: [-.3, 0, .3]
    },
    accent: (z, y, x, j) => (y > .6 && (j <= 12 || j >= 20)) || (j > 12 && j < 20), accentPaint: true, roofZ: 0
  };
  const { D, info } = buildCar(S), P = D.parts, PT = D.paint;
  // front fairing details, handlebar, bench, driver
  D.lampRound(0, .68, .08, 1, A.head, LAMP_HEAD);
  for (const s of [-1, 1]) { D.lampRect(s * .38, .62, .06, .06, 1, A.amber, LAMP_AMBER, .03, .008); D.lampRect(s * .5, .78, .12, .08, -1, A.tail, LAMP_TAIL, .04, .004); }
  D.sweepNose(1, .42, .06, .03, CHROME, A.chrome, .5, .99); D.sweepNose(-1, .45, .08, .04, rgb(0x2a2a2a), A.plastic, .5, .99);
  // handlebar and cluster
  P.tube([-.28, .98, .72], [.28, .98, .72], .014, rgb(0x15151a), A.metal, 5); P.cyl(.1, .1, .05, 0, 1.0, .75, rgb(0x111113), A.plastic, Math.PI / 2 - .5, 0, 0, 10);
  P.tube([0, .85, .8], [0, .98, .72], .02, rgb(0x15151a), A.metal, 5);
  P.box(.6, .06, .5, 0, .35, .3, rgb(0x0a0908), A.cloth, .01);
  // seats: driver bench + rear passenger bench
  P.box(.5, .11, .42, .0, .54, .22, rgb(0x2a1f1a), A.cloth, .04); P.box(.5, .36, .08, 0, .76, -.0, rgb(0x2a1f1a), A.cloth, .04, 0, -.1);
  P.box(1.15, .14, .5, 0, .56, -.7, rgb(0x2a1f1a), A.cloth, .05); P.box(1.15, .5, .1, 0, .86, -.98, rgb(0x2a1f1a), A.cloth, .05, 0, -.12);
  D.person(0, .2, .55, [.55, .54, .5], rgb(0x7a553b), rgb(0x0e0b09), .12);
  // roof thickness + pillars + sunshade
  for (const s of [-1, 1]) { P.tube([s * .62, .88, .62], [s * .6, 1.58, .5], .016, rgb(0x1c1c1c), A.metal, 5); P.tube([s * .62, .88, -.95], [s * .62, 1.45, -1.15], .022, rgb(0x1c1c1c), A.metal, 5); }
  P.box(.04, .55, .03, .66, .96, .1, rgb(0x15151a), A.rubber, .01);
  D.mirror(.2, 1.08, 1, rgb(0x1e1e20)); D.mirror(.2, 1.08, -1, rgb(0x1e1e20));
  // low door panels (open sides): black rail
  for (const sd of [-1, 1]) { D.sideLine(-1.0, .6, .9, .01, rgb(0x15151a), .03, sd); D.seam(-.2, .34, .86, rgb(0x08080a), .006, sd); }
  // luggage rail / roof lamp / tailpipe
  P.cyl(.03, .03, .35, .3, .32, D.endZ(.3, -1) - .1, rgb(0x2b2927), A.metal, Math.PI / 2, 0, 0, 8);
  P.box(.02, .06, .2, 0, 1.78, .3, rgb(0xd8b020), A.sign, .01);
  const g = finishCar(D, info);
  return { ...g, S, plates: [PL(D, 0, .35, 1, .36, .1, 'o'), PL(D, 0, .55, -1, .4, .1, 'o')], hx: .72, hz: 1.35, h: 1.74, name: 'tuktuk', seatTop: 1.75 };
}

export function moto(rng) {
  const rw = .3, S = { rng, wheels: [{ x: 0, z: .66, r: rw, w: .09, steer: 1 }, { x: 0, z: -.62, r: rw, w: .1 }] };
  const parts = new Parts(), paint = new Parts();
  const MET = rgb(0x8a8c90), DK = rgb(0x1b1b1d), ENG = rgb(0x3a3a3c);
  const Wh = [1, 1, 1];
  // engine and frame
  parts.box(.2, .26, .36, 0, .38, -.05, ENG, A.metal, .02); parts.box(.16, .16, .22, 0, .5, .08, ENG, A.metal, .02, 0, .5);
  for (let i = 0; i < 5; i++) parts.box(.24, .012, .3, 0, .46 + i * .022, .12, rgb(0x2a2a2c), A.metal, 0, 0, .5);
  parts.tube([0, .98, .4], [0, .55, .12], .022, DK, A.metal, 5); parts.tube([0, .55, .12], [0, .33, -.2], .022, DK, A.metal, 5); parts.tube([0, .8, -.05], [0, .38, -.25], .02, DK, A.metal, 5);
  parts.tube([0, .62, -.1], [0, .64, -.78], .02, DK, A.metal, 5);
  // fork and bars
  for (const s of [-1, 1]) { parts.tube([s * .07, .3, .66], [s * .07, .95, .42], .022, MET, A.chrome, 6); parts.tube([s * .07, .3, .66], [s * .07, .62, .54], .028, rgb(0x2a2a2c), A.metal, 6); }
  parts.tube([-.34, .99, .38], [.34, .99, .38], .013, DK, A.metal, 5); parts.tube([0, .93, .42], [0, .99, .38], .02, DK, A.metal, 5);
  for (const s of [-1, 1]) { parts.tube([s * .22, .99, .38], [s * .36, .995, .36], .018, rgb(0x0a0a0a), A.rubber, 6); parts.box(.04, .03, .12, s * .27, 1.015, .43, rgb(0x101010), A.plastic, .01, 0.2 * s); }
  parts.cyl(.085, .085, .1, 0, .93, .5, rgb(0xd8d0b8), A.head, Math.PI / 2, 0, 0, 12); parts.cyl(.095, .095, .06, 0, .93, .44, CHROME, A.chrome, Math.PI / 2, 0, 0, 12);
  parts.box(.16, .08, .06, 0, 1.0, .4, rgb(0x1a1a1c), A.plastic, .02);
  parts.cyl(.025, .025, .06, .12, .93, .5, rgb(0xd88010), A.amber, 0, 0, Math.PI / 2, 6); parts.cyl(.025, .025, .06, -.12, .93, .5, rgb(0xd88010), A.amber, 0, 0, Math.PI / 2, 6);
  // seat, tail, exhaust
  parts.box(.22, .1, .62, 0, .8, -.3, rgb(0x141414), A.cloth, .03, 0, .06);
  parts.box(.13, .07, .1, 0, .74, -.77, LAMP_TAIL, A.tail, .02); parts.box(.12, .06, .04, .0, .62, -.86, rgb(0xd8d8d0), A.none, .01);
  parts.tube([.1, .3, -.05], [.12, .28, -.55], .04, rgb(0x6e6e70), A.metal, 7); parts.cyl(.05, .05, .35, .13, .3, -.72, rgb(0x6e6e70), A.metal, Math.PI / 2, 0, 0, 8);
  parts.tube([.17, .22, -.05], [.17, .22, .1], .01, MET, A.chrome, 4); parts.box(.03, .03, .13, .17, .24, -.02, DK, A.rubber); parts.box(.03, .03, .13, -.17, .24, -.02, DK, A.rubber);
  // paint pieces: tank, front and rear mudguards, side panels
  paint.sph(.2, 0, .92, .08, Wh, A.paintDetail, .62, .55, 1.3, 10);
  paint.box(.11, .03, .5, 0, .66, .58, Wh, A.paintDetail, .02, 0, .3);
  paint.box(.16, .035, .5, 0, .67, -.72, Wh, A.paintDetail, .02, 0, -.28);
  for (const s of [-1, 1]) paint.box(.03, .22, .34, s * .15, .58, -.26, Wh, A.paintDetail, .02);
  // fenders as half-rings over wheels
  for (const [z, len] of [[.66, .5], [-.62, .55]]) { const g = new THREE.TorusGeometry(rw + .035, .02, 4, 10, Math.PI * .9); paint.add(g, mat(0, rw, z, 0, Math.PI / 2, Math.PI * .05), Wh, A.paintDetail); }
  // rider: leaning forward, helmet
  const jacket = [.18, .22, .3], pants = [.1, .12, .2];
  parts.capsule(.17, .22, 0, 1.13, -.22, jacket, A.cloth, .5, 0, 0, 7);
  parts.sph(.115, 0, 1.52, -.07, rgb(0x2a4a7a), A.paintDetail, 1, 1.05, 1.1, 8); parts.box(.2, .06, .12, 0, 1.5, .02, rgb(0x0d0d10), A.chrome, .02);
  for (const s of [-1, 1]) {
    parts.tube([s * .2, 1.3, -.18], [s * .26, 1.12, .12], .05, jacket, A.cloth, 5); parts.tube([s * .26, 1.12, .12], [s * .27, 1.0, .38], .045, jacket, A.cloth, 5);
    parts.tube([s * .15, .92, -.35], [s * .22, .78, .04], .085, pants, A.cloth, 6); parts.tube([s * .22, .78, .04], [s * .2, .32, -.02], .06, pants, A.cloth, 6);
  }
  const body = mergeBody(paint), detail = parts.merged();
  return { body, accent: null, detail, glass: null, S, plates: [PL2(0, .68, -.88, Math.PI, .3, .1, 'o')], hx: .4, hz: 1.0, h: 1.62, name: 'motorbike', seatTop: 1.62 };
}
const PL2 = (x, y, z, ry, w, h, col) => ({ x, y, z, ry, w, h, col });
const mergeBody = p => p.merged();
