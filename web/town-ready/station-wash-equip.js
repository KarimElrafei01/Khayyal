// Everything that stands still: walls, roof, portals, spray arches, brush gantries, conveyor, dryer frame, signs, plant.
import * as THREE from 'three';
import { Kit, T, Y, X0, X1, Z0, Z1, MID, ARCH, CURTAIN_X, BRUSH_A, TOP_X, BRUSH_B, DRY_X, rng } from './station-wash-kit.js';
import { CELL } from './station-wash-mat.js';

export const NOZZLES = [];       // { p: [x,y,z], d: [dx,dy,dz], arch }
export const ARCH_LED = [0x1a8cff, 0xff2a8c, 0x19b4ff, 0x9a40ff];
const ORANGE = 0xd9491a, CHAR = 0x26282d;
const GALV = { color: 0xa7adb2, rough: .46, metal: .9, type: T.galv }, STEEL = { color: 0xc4c8cc, rough: .24, metal: 1, type: T.steel },
  RUBBER = { color: 0x0f1012, rough: .5, type: T.rubber }, COAT = { color: ORANGE, rough: .34, metal: .05 }, DARK = { color: CHAR, rough: .42, metal: .2 };
const hose = c => ({ color: c, rough: .42, type: T.rubber });

// the same from further off: the shapes and colours only
export function makeFar() {
  const K = new Kit(), tile = { color: 0x66737a, rough: .4 }, galv = { color: 0x9ca2a8, rough: .5, metal: .7 }, coat = { color: ORANGE, rough: .36 };
  for (const [a, b] of [[Z0 + .02, Z0 + .22], [Z1 - .22, Z1 - .02]]) { K.box(X0, X1, 0, Y + .95, a, b, tile); K.box(X0, X1, Y + 3.3, Y + 3.84, a, b, coat); for (let i = 0; i <= 5; i++) { const x = X0 + .12 + i * (X1 - X0 - .24) / 5; K.box(x - .05, x + .05, Y + .95, Y + 3.3, a + .05, b - .05, galv); } }
  K.box(X0, X1, Y + 3.56, Y + 3.8, Z0, Z1, galv);
  for (const [a, b, out] of [[X0 - .36, X0 + .14, -1], [X1 - .14, X1 + .36, 1]]) {
    for (const [za, zb] of [[Z0 - .22, Z0 + .3], [Z1 - .3, Z1 + .22]]) K.box(a, b, 0, Y + 3.52, za, zb, coat);
    K.box(a, b, Y + 3.5, Y + 4.55, Z0 - .22, Z1 + .22, coat);
    const g = new THREE.PlaneGeometry(3.95, .864), c = CELL.head, uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, c[0] + uv.getX(i) * (c[2] - c[0]), c[1] + uv.getY(i) * (c[3] - c[1]));
    g.rotateY(out * Math.PI / 2); g.translate(out < 0 ? a - .02 : b + .02, Y + 4.02, MID); K.add(g, { type: T.sign, param: .55 });
  }
  for (const x of [BRUSH_A, BRUSH_B]) for (const s of [-1, 1]) K.cyl([x, Y + .25, MID + s * 1.5], [x, Y + 2.45, MID + s * 1.5], .34, { color: 0x3a2f8a, rough: .7 }, 8);
  K.box(CURTAIN_X - .1, CURTAIN_X + .1, Y + 1.4, Y + 3.1, MID - 1.65, MID + 1.65, { color: 0x3a1c50, rough: .6 });
  for (const x of ARCH) for (const s of [-1, 1]) K.box(x - .05, x + .05, 0, Y + 3.05, MID + s * 1.93 - .05, MID + s * 1.93 + .05, galv);
  K.box(338.78, 339.02, Y, Y + 2.05, Z0 - 1.22, Z0 - .2, { color: CHAR }); K.box(329.6, 330.5, Y, Y + 1.5, 39.1, 39.45, { color: CHAR });
  return K.geometry();
}

export function makeEquipment(mod) {
  const K = new Kit(), colliders = [], lamps = [], r = rng(7781), glass = [];
  const col = (x0, x1, z0, z1, y0 = 0, y1 = Y + 2) => colliders.push({ x0, x1, y0, y1, z0, z1 });
  const sign = (cell, x, y, z, yaw, w, h, glow = .35, param) => { const g = new THREE.PlaneGeometry(w, h), c = CELL[cell], uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, c[0] + uv.getX(i) * (c[2] - c[0]), c[1] + uv.getY(i) * (c[3] - c[1]));
    g.rotateY(yaw); g.translate(x, y, z); K.add(g, { type: T.sign, param: param ?? glow }); };
  const plate = (x, z, s = .24) => { K.box(x - s / 2, x + s / 2, Y, Y + .018, z - s / 2, z + s / 2, GALV); for (const a of [-1, 1]) for (const b of [-1, 1]) K.bolt(x + a * s * .34, Y + .018, z + b * s * .34); };

  // ---- side walls: a tiled upstand, galvanised posts, glazing, top beam; roof over
  for (const s of [-1, 1]) {
    const zo = s < 0 ? Z0 : Z1, zi = d => zo - s * d;           // d metres in from the outer face
    const zz = (a, b) => [Math.min(zi(a), zi(b)), Math.max(zi(a), zi(b))];
    K.box(X0, X1, 0, Y + .9, ...zz(.02, .22), { color: 0x7d8b92, type: T.tile, rough: .2 });
    K.box(X0, X1, Y + .9, Y + .96, ...zz(0, .26), STEEL);
    K.box(X0, X1, 0, Y + .07, ...zz(.2, .3), { color: 0x54554f, type: T.concrete, rough: .8 });
    const posts = []; for (let i = 0; i <= 5; i++) posts.push(X0 + .12 + i * (X1 - X0 - .24) / 5);
    for (const x of posts) { K.box(x - .05, x + .05, Y + .9, Y + 3.34, ...zz(.07, .17), GALV);
      K.box(x - .08, x + .08, Y + .96, Y + .985, ...zz(.04, .2), GALV); for (const a of [-.055, .055]) for (const d of [.065, .175]) K.bolt(x + a, Y + .985, zi(d), [0, 1, 0], .011);
      K.box(x - .075, x + .075, Y + 3.2, Y + 3.34, ...zz(.165, .2), GALV); for (const a of [-.045, .045]) for (const h of [3.23, 3.31]) K.bolt(x + a, Y + h, zi(.2), [0, 0, -s], .011); }
    for (let i = 0; i < 5; i++) { const g = new THREE.PlaneGeometry(posts[i + 1] - posts[i] - .1, 2.26); g.translate((posts[i] + posts[i + 1]) / 2, Y + 2.12, zi(.12)); glass.push(g);
      for (const h of [.97, 3.25]) K.box(posts[i] + .05, posts[i + 1] - .05, Y + h, Y + h + .035, ...zz(.1, .145), RUBBER);
      K.box(posts[i] + .05, posts[i + 1] - .05, Y + 2.08, Y + 2.12, ...zz(.095, .15), GALV); }
    K.box(X0, X1, Y + 3.3, Y + 3.52, ...zz(.04, .24), DARK);
    K.box(X0, X1, Y + 3.5, Y + 3.86, ...zz(-.06, .1), COAT);                  // eaves fascia outside
    K.box(X0, X1, Y + 3.62, Y + 3.66, ...zz(-.075, -.06), STEEL);
    // the light tubes, in sealed housings on brackets
    for (let x = 342.4; x < 354; x += 2.8) {
      const z = zi(.42);
      K.box(x - .7, x + .7, Y + 3.23, Y + 3.3, z - .07, z + .07, { color: 0xd8d9d4, rough: .35 });
      K.box(x - .66, x + .66, Y + 3.185, Y + 3.232, z - .045, z + .045, { color: 0xe6f2ff, type: T.lamp, param: 2.6, r: .02 });
      for (const a of [-.55, .55]) { K.box(x + a - .02, x + a + .02, Y + 3.3, Y + 3.5, z - .02, z + .02, GALV); K.box(x + a - .03, x + a + .03, Y + 3.215, Y + 3.3, z - .075, z - .07 + .004, STEEL); }
    }
    col(X0, X1, ...zz(0, .26), 0, Y + 3.8);
    // water main and air line along the wall, on clips
    K.tube([[X0 + .2, Y + 3.04, zi(.26)], [X1 - .2, Y + 3.04, zi(.26)]], .034, STEEL, 8);
    K.tube([[X0 + .2, Y + 2.94, zi(.25)], [X1 - .2, Y + 2.94, zi(.25)]], .018, hose(s < 0 ? 0x1b56b0 : 0xb02a1c), 6);
    for (let x = X0 + .7; x < X1 - .4; x += 1.4) K.box(x - .02, x + .02, Y + 2.9, Y + 3.09, ...zz(.17, .275), GALV);
  }
  // roof: corrugated sheet on purlins
  K.box(X0, X1, Y + 3.56, Y + 3.6, Z0 + .02, Z1 - .02, { color: 0xaab0b4, rough: .42, metal: .75, type: T.roof });
  K.box(X0, X1, Y + 3.68, Y + 3.8, Z0 - .05, Z1 + .05, { color: 0x6f7378, rough: .55, metal: .6, type: T.roof });
  for (let x = X0 + .9; x < X1; x += 2.05) { K.box(x - .04, x + .04, Y + 3.44, Y + 3.56, Z0 + .24, Z1 - .24, GALV); for (const z of [Z0 + .4, MID - .9, MID + .9, Z1 - .4]) K.bolt(x, Y + 3.44, z, [0, -1, 0]); }
  col(X0, X1, Z0, Z1, Y + 3.45, Y + 3.8);

  // ---- the two portals
  for (const [a, b, out] of [[X0 - .36, X0 + .14, -1], [X1 - .14, X1 + .36, 1]]) {
    for (const [za, zb] of [[Z0 - .22, Z0 + .3], [Z1 - .3, Z1 + .22]]) {
      K.box(a, b, Y, Y + 3.52, za, zb, { ...COAT, r: .06 }); K.box(a - .012, b + .012, Y, Y + .5, za - .012, zb + .012, { color: CHAR, rough: .4, metal: .5 });
      for (let i = 0; i < 4; i++) K.box(out < 0 ? a - .02 : b + .008, out < 0 ? a - .008 : b + .02, Y + .1 + i * .11, Y + .15 + i * .11, za + .04, zb - .04, { color: 0xf2c019, rough: .4 });
      for (const x of [a + .08, b - .08]) for (const z of [za + .06, zb - .06]) K.bolt(x, Y + .5, z, [0, 1, 0], .016);
      col(a, b, za, zb, 0, Y + 4);
    }
    const face = out < 0 ? a - .012 : b + .012;
    // sheet-metal cladding: shadow joints and their fixings
    for (const [za, zb] of [[Z0 - .22, Z0 + .3], [Z1 - .3, Z1 + .22]]) for (const h of [1.25, 2.4]) { K.box(a - .006, b + .006, Y + h, Y + h + .014, za - .006, zb + .006, { color: 0x3a1a10, rough: .6 });
      for (const z of [za + .05, zb - .05]) for (const d of [-.06, .07]) K.bolt(out < 0 ? a : b, Y + h + d, z, [out, 0, 0], .012); }
    for (let z = Z0 + .5; z < Z1 - .4; z += 1.3) K.box(a - .006, b + .006, Y + 3.52, Y + 4.53, z, z + .012, { color: 0x3a1a10, rough: .6 });
    K.box(a, b, Y + 3.5, Y + 4.55, Z0 - .22, Z1 + .22, { ...COAT, r: .08 });
    K.box(a - .03, b + .03, Y + 4.53, Y + 4.62, Z0 - .26, Z1 + .26, STEEL);
    sign('head', face + out * .006, Y + 4.02, MID, out * Math.PI / 2, 3.95, .864, .55);
    // warm strips round the mouth
    K.box(a + .2, a + .28, Y + 3.47, Y + 3.5, Z0 + .32, Z1 - .32, { color: 0xffc47a, type: T.lamp, param: 3 });
    for (const z of [Z0 + .3, Z1 - .33]) K.box(a + .2, a + .28, Y + .55, Y + 3.45, z, z + .03, { color: 0xffc47a, type: T.lamp, param: 1.8 });
  }
  // the clearance bar hung at the way in
  for (const z of [MID - .9, MID + .9]) K.cyl([X0 - .2, Y + 3.5, z], [X0 - .2, Y + 3.3, z], .008, STEEL, 5);
  K.box(X0 - .23, X0 - .17, Y + 3.02, Y + 3.3, MID - 1.05, MID + 1.05, { color: 0xf2c019, rough: .4 });
  sign('height', X0 - .236, Y + 3.16, MID, -Math.PI / 2, 2.0, .26, .3); sign('rules', X0 - .378, Y + 1.75, Z0 + .04, -Math.PI / 2, .42, .62, .25);
  sign('warn', X0 - .378, Y + 1.25, Z1 - .04, -Math.PI / 2, .4, .2, .25);

  // ---- spray arches: a stainless pipe, a manifold behind it, separate brass nozzles, feed hoses, a thin coloured LED
  const Q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), M = new THREE.Matrix4(), one = new THREE.Vector3(1.25, 1.25, 1.25);
  const nozzle = (p, d, arch) => {
    Q.setFromUnitVectors(up, new THREE.Vector3(...d).normalize()); M.compose(new THREE.Vector3(...p), Q, one);
    for (const part of mod.nozzle) K.add(part.geo, part.o, M);
    NOZZLES.push({ p: p.map((v, i) => v + d[i] * .065), d, arch });
  };
  ARCH.forEach((x, k) => {
    const w = 1.93, top = 3.06, arch = k === 0 ? 0 : k === 1 ? 1 : k === 2 ? 3 : 4;
    K.tube([[x, Y, MID - w], [x, Y + top, MID - w], [x, Y + top, MID + w], [x, Y, MID + w]], .048, STEEL, 10, false, .4);
    K.tube([[x + .11, Y + .3, MID - w - .02], [x + .11, Y + top + .04, MID - w - .02], [x + .11, Y + top + .04, MID + w + .02], [x + .11, Y + .3, MID + w + .02]], .022, STEEL, 6, false, .4);
    K.tube([[x - .056, Y + .5, MID - w], [x - .056, Y + top + .01, MID - w], [x - .056, Y + top + .01, MID + w], [x - .056, Y + .5, MID + w]], .009, { color: ARCH_LED[k], type: T.lamp, param: 4 }, 5, false, .4);
    for (const s of [-1, 1]) {
      plate(x, MID + s * w, .22); col(x - .06, x + .12, MID + s * w - .06, MID + s * w + .06, 0, Y + 3);
      for (const h of [.6, 1.5, 2.4]) K.box(x - .06, x + .135, Y + h, Y + h + .05, MID + s * w - .062, MID + s * w + .062, DARK);
      for (let h = .55; h < 2.8; h += k === 1 ? .28 : .37) nozzle([x + .02, Y + h, MID + s * (w - .045)], [0, -.12, -s], arch);
      K.tube([[x + .11, Y + 2.6, MID + s * (w + .03)], [x + .22, Y + 2.3, MID + s * 2.06], [x + .34, Y + 2.62, MID + s * 2.14], [x + .3, Y + 3.0, MID + s * 2.17]], .024, hose(k === 1 ? 0xc8317a : k === 3 ? 0x6b39a8 : 0x14171c), 7, true);
      K.cyl([x + .11, Y + 2.56, MID + s * (w + .02)], [x + .11, Y + 2.66, MID + s * (w + .02)], .032, { color: 0xc59a4a, rough: .3, metal: 1 }, 6);
    }
    for (let z = -1.55; z <= 1.56; z += k === 1 ? .28 : .34) nozzle([x + .02, Y + top - .045, MID + z], [0, -1, -z * .12], arch);
    if (k === 1 || k === 3) { // a second, lower foam bar with drip lips
      K.tube([[x + .2, Y + top - .02, MID - 1.6], [x + .2, Y + top - .02, MID + 1.6]], .03, { color: 0xe9e6e0, rough: .3 }, 8);
      for (let z = -1.5; z < 1.6; z += .5) K.box(x + .1, x + .22, Y + top - .035, Y + top, MID + z - .015, MID + z + .015, GALV);
    }
  });

  // ---- brush gantries: posts on plates, a channel across, cable chain
  const chain = (a, b, sag, n = 26) => { for (let i = 0; i < n; i++) { const t = (i + .5) / n, p = a.map((v, j) => v + (b[j] - v) * t); p[1] -= sag * 4 * t * (1 - t); K.box(p[0] - .04, p[0] + .04, p[1] - .02, p[1] + .02, p[2] - .03, p[2] + .03, { color: 0x141518, rough: .5, r: .008 }); } };
  for (const x of [BRUSH_A, TOP_X, BRUSH_B]) {
    for (const s of [-1, 1]) {
      const z = MID + s * 2.02;
      K.box(x - .07, x + .07, Y, Y + 3.3, z - .06, z + .06, GALV); plate(x, z - s * .02, .26);
      for (const h of [1.2, 2.35]) { K.box(x - .1, x + .1, Y + h, Y + h + .1, z - .08, z + .08, DARK); for (const a of [-.06, .06]) K.bolt(x + a, Y + h + .05, z - s * .08, [0, 0, -s]); }
      col(x - .08, x + .08, z - .07, z + .07, 0, Y + 3.3);
    }
    if (x === TOP_X) { // guide rails the top brush rides on
      for (const s of [-1, 1]) { K.box(x + .12, x + .18, Y + 1.5, Y + 3.3, MID + s * 1.9 - .03, MID + s * 1.9 + .03, STEEL); K.box(x - .08, x + .2, Y + 3.2, Y + 3.3, MID + s * 1.96 - .08, MID + s * 1.96 + .08, DARK);
        K.cyl([x + .15, Y + 3.34, MID + s * 1.9], [x + .15, Y + 3.34, MID + s * 1.82], .085, { color: 0x1c4a86, rough: .4, metal: .3 }, 14); }
      for (const p of mod.gearmotor) K.add(p.geo, p.o, M.compose(new THREE.Vector3(x + .1, Y + 3.42, MID - 1.55), Q.setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2), new THREE.Vector3(.85, .85, .85)));
      chain([x + .18, Y + 3.36, MID - .2], [x + .2, Y + 2.7, MID - 1.85], .25);
    }
    K.box(x - .06, x + .06, Y + 3.34, Y + 3.44, MID - 2.1, MID + 2.1, GALV);
    for (let z = -1.8; z <= 1.8; z += .6) K.bolt(x, Y + 3.34, MID + z, [0, -1, 0]);
    chain([x - .09, Y + 3.32, MID - 1.9], [x - .09, Y + 3.32, MID - .5], .14, 18); chain([x - .09, Y + 3.32, MID + .5], [x - .09, Y + 3.32, MID + 1.9], .14, 18);
    for (const s of [-1, 1]) K.tube([[x + .05, Y + 3.34, MID + s * .4], [x + .1, Y + 3.12, MID + s * 1.1], [x + .08, Y + 3.3, MID + s * 2.0]], .016, RUBBER, 6, true);
  }
  // the curtain's frame: two swing arms on a shaft, driven by a geared motor
  { const x = CURTAIN_X;
    for (const z of [MID - 1.72, MID + 1.72]) { K.box(x - .04, x + .04, Y + 3.1, Y + 3.46, z - .03, z + .03, GALV); K.cyl([x, Y + 3.12, z - .07], [x, Y + 3.12, z + .07], .06, DARK, 12); }
    K.tube([[x, Y + 3.12, MID - 1.75], [x, Y + 3.12, MID + 1.75]], .035, STEEL, 10);
    for (const p of mod.gearmotor) K.add(p.geo, p.o, M.compose(new THREE.Vector3(x, Y + 3.12, MID + 1.8), Q.setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2), new THREE.Vector3(.8, .8, .8)));
  }
  // ---- dryer: a frame with two side blowers (the top one rides up and down, station-wash-moving.js)
  for (const s of [-1, 1]) {
    const z = MID + s * 1.86;
    K.box(DRY_X - .06, DRY_X + .06, Y, Y + 3.3, z + s * .16, z + s * .28, GALV); plate(DRY_X, z + s * .22, .26);
    for (const h of [1.05, 2.05]) {
      M.compose(new THREE.Vector3(DRY_X, Y + h, z), Q.setFromEuler(new THREE.Euler(s * Math.PI / 2, 0, 0)), new THREE.Vector3(1, 1, 1));
      for (const p of mod.blower) K.add(p.geo, p.o, M);
      K.box(DRY_X - .04, DRY_X + .04, Y + h - .05, Y + h + .05, z + s * .1, z + s * .2, DARK);
    }
    col(DRY_X - .27, DRY_X + .27, z - .1, z + .3, 0, Y + 2.4);
    K.tube([[DRY_X + .1, Y + 2.3, z + s * .16], [DRY_X + .2, Y + 2.8, z + s * .24], [DRY_X + .1, Y + 3.3, z + s * .2]], .02, RUBBER, 6, true);
  }
  K.box(DRY_X - .07, DRY_X + .07, Y + 3.34, Y + 3.46, MID - 2.14, MID + 2.14, GALV);

  // ---- conveyor: guide rails with worn paint, rollers between them, drain channel under a grate
  const YEL = { color: 0xd6a316, rough: .38, metal: .35 };
  for (const [z, h] of [[MID + .56, .075], [MID + 1.04, .1], [MID - 1.04, .06]]) {
    K.tube([[X0 - .9, Y + .02, z + (z > MID + .8 ? .14 : 0)], [X0 - .2, Y + h - .03, z], [X1 + .5, Y + h - .03, z]], .034, YEL, 8, false, .2);
    for (let x = X0 - .2; x < X1 + .5; x += 1.55) { K.box(x - .06, x + .06, Y, Y + .02, z - .07, z + .07, GALV); K.bolt(x, Y + .02, z + .05); K.bolt(x, Y + .02, z - .05); K.box(x - .02, x + .02, Y, Y + h - .03, z - .02, z + .02, YEL); }
  }
  for (let x = X0 - .1; x < X1 + .3; x += .34) K.cyl([x, Y + .028, MID + .62], [x, Y + .028, MID + .97], .026, STEEL, 8);
  for (let x = X0 - .9; x < X1 + 1.6; x += .075) K.box(x, x + .032, Y + .004, Y + .022, MID - .17, MID + .17, { color: 0x5c6065, rough: .35, metal: .9, type: T.galv, r: .001 });
  for (const z of [MID - .2, MID + .17]) K.box(X0 - .9, X1 + 1.6, Y, Y + .026, z, z + .03, STEEL);

  // ---- outside: signal post, programme board, control cabinet, street sign, chemical drums and pump
  { const x = X0 - .65, z = Z0 - .42;
    K.cyl([x, Y, z], [x, Y + 2.75, z], .045, GALV, 12); plate(x, z, .24); col(x - .1, x + .1, z - .1, z + .1, 0, Y + 2.8);
    K.box(x - .1, x + .06, Y + 2.05, Y + 2.68, z - .14, z + .14, DARK);
    [[2.52, 0xff2414, 1], [2.22, 0x17e05a, 2]].forEach(([h, c, p]) => { const d = new THREE.CylinderGeometry(.095, .095, .02, 18); d.rotateZ(Math.PI / 2); d.translate(x - .112, Y + h, z); K.add(d, { color: c, type: T.state, param: p, rough: .1 });
      const hood = new THREE.CylinderGeometry(.115, .115, .11, 18, 1, true, 0, Math.PI); hood.rotateZ(Math.PI / 2); hood.translate(x - .16, Y + h, z); K.add(hood, DARK); });
    K.box(x - .09, x + .03, Y + 1.42, Y + 1.96, z - .62, z + .14, DARK);
    { const g = new THREE.PlaneGeometry(.7, .42), c = CELL.drive, uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, c[0] + uv.getX(i) * (c[2] - c[0]), c[1] + uv.getY(i) * (c[3] - c[1]));
      g.rotateY(-Math.PI / 2); g.translate(x - .097, Y + 1.69, z - .24); K.add(g, { type: T.sign, param: 2.2 }); }   // param > 2: follows the light
  }
  { K.box(338.78, 339.02, Y, Y + 2.05, Z0 - 1.22, Z0 - .2, DARK); K.box(338.75, 339.05, Y + 2.05, Y + 2.1, Z0 - 1.25, Z0 - .17, COAT); sign('menu', 338.772, Y + 1.22, Z0 - .71, -Math.PI / 2, .9, 1.35, .5); col(338.8, 339.0, Z0 - 1.2, Z0 - .2, 0, Y + 2.1); }
  { const x = X0 + .55, z = Z0 - .22; // control cabinet on the outer face of the south wall
    K.box(x, x + .6, Y + .75, Y + 1.65, z - .02, z + .2, { color: 0xbfc3c6, rough: .35, metal: .4 }); K.box(x + .03, x + .57, Y + .78, Y + 1.62, z - .035, z - .02, { color: 0xd4d6d4, rough: .3 });
    for (let i = 0; i < 6; i++) K.cyl([x + .12 + (i % 3) * .15, Y + 1.35 - ((i / 3) | 0) * .16, z - .035], [x + .12 + (i % 3) * .15, Y + 1.35 - ((i / 3) | 0) * .16, z - .06], .028, { color: [0x1aa84a, 0xd6a316, 0x2464c8][i % 3], rough: .25 }, 12);
    K.cyl([x + .3, Y + .95, z - .035], [x + .3, Y + .95, z - .075], .035, { color: 0xd6a316, rough: .4 }, 12); K.cyl([x + .3, Y + .95, z - .075], [x + .3, Y + .95, z - .1], .05, { color: 0xc8140c, rough: .25 }, 14);
    K.cyl([x + .2, Y + 1.56, z - .035], [x + .2, Y + 1.56, z - .06], .02, { color: 0xff5530, type: T.lamp, param: 2 }, 10);
    for (const a of [.1, .3, .5]) K.tube([[x + a, Y + .76, z + .08], [x + a, Y + .2, z + .08], [x + a + .1, Y + .05, z + .1]], .018, RUBBER, 6, false, .1);
    col(x, x + .6, z - .05, Z0, 0, Y + 1.7); }
  { K.box(329.6, 330.5, Y, Y + 1.5, 39.1, 39.45, DARK); sign('head', 330.05, Y + 1.1, 39.092, Math.PI, .84, .19, .8); sign('head', 329.592, Y + 1.1, 39.275, -Math.PI / 2, .34, .08, .8); sign('head', 330.05, Y + 1.1, 39.458, 0, .84, .19, .8); col(329.6, 330.5, 39.1, 39.45, 0, Y + 1.5); }
  { [[344.2, 0x1f58c2], [344.85, 0xd8d6cc], [345.5, 0xc2317a], [346.15, 0x1f58c2]].forEach(([x, c], i) => {
      const z = Z1 + .48; K.cyl([x, Y, z], [x, Y + .86, z], .27, { color: c, rough: .36 }, 18);
      for (const h of [.04, .3, .58, .83]) { const t = new THREE.TorusGeometry(.272, .014, 5, 20); t.rotateX(Math.PI / 2); t.translate(x, Y + h, z); K.add(t, { color: c, rough: .36 }); }
      K.cyl([x + .1, Y + .86, z], [x + .1, Y + .92, z], .05, DARK, 8);
      K.tube([[x + .1, Y + .9, z], [x + .15, Y + 1.25, z - .05], [x + .3, Y + 1.0, Z1 + .3], [x + .2, Y + 2.9, Z1 + .04]], .014, hose([0x2255bb, 0xdddddd, 0xc8317a, 0x14171c][i]), 6, true); });
    K.box(347, 348.3, Y, Y + .1, Z1 + .15, Z1 + .85, DARK);
    for (const x of [347.3, 348]) { K.cyl([x, Y + .25, Z1 + .3], [x, Y + .25, Z1 + .72], .13, { color: 0x1c4a86, rough: .4, metal: .3 }, 14); K.cyl([x, Y + .25, Z1 + .72], [x, Y + .25, Z1 + .82], .09, STEEL, 12); K.box(x - .1, x + .1, Y + .1, Y + .2, Z1 + .35, Z1 + .65, DARK);
      K.tube([[x, Y + .38, Z1 + .5], [x, Y + .9, Z1 + .4], [x - .4, Y + 1.4, Z1 + .08], [x - .4, Y + 3.0, Z1 + .04]], .03, STEEL, 8, false, .2); }
    col(343.9, 348.4, Z1, Z1 + .9, 0, Y + 1.1); }

  lamps.push({ x: X0 - .6, y: 3.4, z: MID }, { x: 348, y: 3, z: MID });
  return { geo: K.geometry(), glass, colliders, lamps };
}
