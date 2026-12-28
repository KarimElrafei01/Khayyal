// The Platform: the open food court between the C and D buildings. Outline, corner shelters, kiosk places and names follow
// OpenStreetMap (map data (c) OpenStreetMap contributors, ODbL); the looks follow GUC's own campus films: a paved square of
// square tan parasols over aluminium tables, white kiosks with slatted timber roofs, a raised lawn and the big screen on
// the north side, and the little brick Brandenburg Gate at the south entrance.
import { PLATFORM } from './plan.js';
const P = PLATFORM, { PI, cos, sin } = Math;
export const LAWN = { x0: 366.8, x1: 382.4, z0: 196.8, z1: 204.2 };
export const SCREEN = { x: 374.3, z: 203 }, ARCH = { x: 374.5, z: 180.4 };
// face: +1 the counter looks toward +x (kiosks on the east side), -1 toward -x (the west side)
export const KIOSKS = [
  { x: 386.7, z: 196.2, face: -1, name: 'Friends', ar: 'فريندز', color: 0x2f5d3a },
  { x: 386.7, z: 188.6, face: -1, name: 'Peking', ar: 'بكين', color: 0x8c2a24 },
  { x: 364.3, z: 195.6, face: 1, name: 'Pronto', ar: 'برونتو', color: 0x23485f },
  { x: 364.3, z: 184.6, face: 1, name: "L'Aroma", ar: 'لاروما', color: 0x4a3325 },
];
export const PAVILIONS = [[384.9, 201], [363.9, 200.4], [384.9, 180.9], [364, 180.9]];
export const TENT = { x: 386.4, z: 183.9 };
// the table sets under the parasols, each with the chairs round it
export const SETS = [];
for (const x of [367.4, 370.1, 372.8, 375.5, 378.2, 380.9, 383.6]) for (const z of [183.4, 186.1, 188.8, 191.5, 194.2]) SETS.push({ x, z });
export const CHAIRS = [];
SETS.forEach((s, i) => { for (let k = 0; k < 4; k++) { if ((i * 3 + k) % 11 === 5) continue; const a = k * PI / 2, j = sin(i * 7.3 + k * 2.1); CHAIRS.push({ x: s.x + sin(a) * (.57 + j * .04) + j * .03, z: s.z + cos(a) * (.57 + j * .04), yaw: a + PI + j * .22, set: i, k }); } });

export function platformZone(C, G, far, { Y, K, palm, hedge, shrub }) {
  const box = (x0, x1, y0, y1, z0, z1, kind, color, o) => G.box(x0, x1, Y + y0, Y + y1, z0, z1, kind, color, o);
  const solid = (x0, x1, y1, z0, z1, y0 = 0) => C.col(x0, x1, y0 ? Y + y0 : 0, Y + y1, z0, z1);
  // ---- the raised lawn on the north side: a brick kerb, stone coping, grass, a clipped hedge to the back
  const L = LAWN;
  box(L.x0, L.x1, 0, .34, L.z0, L.z1, K.stone, 0x9c5a3c); G.rect(L.x0 + .3, L.x1 - .3, L.z0 + .3, L.z1 - .3, Y + .355, K.lawn, 0x58822c);
  for (const [a, b, c, d] of [[L.x0 - .05, L.x1 + .05, L.z0 - .05, L.z0 + .3], [L.x0 - .05, L.x1 + .05, L.z1 - .3, L.z1 + .05], [L.x0 - .05, L.x0 + .3, L.z0 + .3, L.z1 - .3], [L.x1 - .3, L.x1 + .05, L.z0 + .3, L.z1 - .3]]) box(a, b, .32, .4, c, d, K.stone, 0xd8c7a8);
  solid(L.x0, L.x1, .36, L.z0, L.z1);
  hedge(C, G, L.x0 + .35, L.x1 - .35, L.z0 + .4, L.z0 + .85, .72, far, 0);
  // ---- the big screen on its grey pylon
  const s = SCREEN;
  box(s.x - 1.55, s.x + 1.55, .34, 6.4, s.z - .3, s.z + .4, K.panel, 0x8f9296); box(s.x - 1.7, s.x + 1.7, 6.4, 6.6, s.z - .42, s.z + .52, K.panel, 0x55585e, { bottom: true });
  box(s.x - 1.4, s.x + 1.4, 3.5, 5.9, s.z - .36, s.z - .3, K.metal, 0x111214); box(s.x - 1.27, s.x + 1.27, 3.63, 5.77, s.z - .375, s.z - .36, K.gShop, 0x1b3c5a);
  if (!far) for (let y = 1; y < 3.2; y += .55) box(s.x - 1.56, s.x + 1.56, y, y + .03, s.z - .32, s.z - .3, K.metal, 0x6c6f73);
  solid(s.x - 1.55, s.x + 1.55, 6.6, s.z - .42, s.z + .5);
  // ---- the kiosks: white walls, a serving window under a fascia, a timber counter, a roof of slats on beams
  for (const k of KIOSKS) {
    const f = k.face, x = k.x, z = k.z, bx = (u0, u1, y0, y1, z0, z1, kind, color, o) => box(Math.min(x + u0 * f, x + u1 * f), Math.max(x + u0 * f, x + u1 * f), y0, y1, z + z0, z + z1, kind, color, o);
    bx(-1.1, -.95, 0, 2.75, -1.7, 1.7, K.stucco, 0xeeeae0); for (const d of [-1, 1]) bx(-1.1, .9, 0, 2.75, d < 0 ? -1.7 : 1.55, d < 0 ? -1.55 : 1.7, K.stucco, 0xeeeae0);
    bx(.62, .9, 0, 1.0, -1.55, 1.55, K.stucco, 0xeeeae0); bx(.55, 1.12, 1.0, 1.08, -1.6, 1.6, K.wood, 0x8a5a2e, { bottom: true });
    bx(.62, .92, 2.2, 2.75, -1.55, 1.55, K.paint, k.color, { bottom: true }); bx(-.95, .62, .0, .04, -1.55, 1.55, K.deck, 0x6b5138);
    bx(-.95, -.55, .0, 1.9, -1.4, -.5, K.metal, 0x9aa2ab); bx(-.55, -.53, .25, 1.75, -1.32, -.58, K.gShop, 0x2a4f66); // the drinks fridge
    bx(-.95, -.9, 1.35, 2.1, -.25, 1.35, K.paint, 0x222326); // the menu board
    bx(-.9, -.4, 0, .95, -.2, 1.45, K.metal, 0xb9bec4, { bottom: true });
    if (!far) {
      for (let i = 0; i < 4; i++) bx(-.84, -.56, .95, 1.2 + (i % 2) * .1, .0 + i * .36, .22 + i * .36, K.metal, i % 2 ? 0x777c82 : 0xd9dcdf); // urns and trays
      for (let i = 0; i < 6; i++) bx(.78, .96, 1.08, 1.2 + (i % 3) * .05, -1.35 + i * .2, -1.23 + i * .2, K.paint, [0xc0392b, 0xe8a01e, 0x2f7d4a, 0xf0ede4][i % 4]);
      for (let v = -1.95; v <= 1.96; v += .22) bx(-1.35, 1.75, 2.93, 2.98, v - .065, v + .065, K.wood, 0xc58a4c, { bottom: true });
      for (const u of [-1.2, .1, 1.5]) bx(u, u + .12, 2.76, 2.93, -2.0, 2.0, K.wood, 0x9a6634, { bottom: true });
      for (const d of [-1.62, 1.5]) bx(1.45, 1.57, 0, 2.76, d, d + .12, K.paint, 0xeeeae0);
      bx(.9, .93, .12, .9, -1.45, 1.45, K.wood, 0xa8703c);
    } else bx(-1.35, 1.75, 2.8, 2.96, -2.0, 2.0, K.wood, 0xc58a4c, { bottom: true });
    solid(x - 1.12, x + 1.12, 2.98, z - 1.72, z + 1.72);
    for (const d of [-1.56, 1.56]) solid(x + 1.51 * f - .08, x + 1.51 * f + .08, 2.8, z + d - .08, z + d + .08);
  }
  // ---- the round canvas pavilions at the four corners
  PAVILIONS.forEach(([x, z], n) => {
    const red = n === 1;
    G.cyl(x, z, Y, Y + 1.0, .82, .82, 8, K.stucco, 0xeeeae0, false); G.cyl(x, z, Y + 1.0, Y + 1.07, 1.0, 1.0, 8, K.wood, 0x8a5a2e);
    for (let i = 0; i < 8; i++) { const a = (i + .5) * PI / 4; G.cyl(x + cos(a) * 1.35, z + sin(a) * 1.35, Y, Y + 2.45, .045, .045, 8, K.wood, 0x8a5a2e, false); }
    G.cyl(x, z, Y + 2.3, Y + 2.48, 1.66, 1.66, 8, K.paint, red ? 0xa63a30 : 0xd9c9a4, false);
    G.cyl(x, z, Y + 2.48, Y + 3.35, 1.7, .22, 8, K.paint, red ? 0xb8453a : 0xe8dbb8, false); G.cyl(x, z, Y + 3.35, Y + 3.6, .3, .02, 8, K.paint, red ? 0x8c2a24 : 0xd9c9a4); G.cyl(x, z, Y + 3.55, Y + 3.9, .025, .015, 6, K.metal, 0x2a2b2d);
    solid(x - .9, x + .9, 1.07, z - .9, z + .9);
  });
  // ---- the maroon tent stall with its striped awning
  { const { x, z } = TENT;
    box(x - 1.0, x + 1.0, 0, 1.0, z - 1.1, z + 1.1, K.paint, 0x7c2430); for (const [u, v] of [[-1, -1.1], [1, -1.1], [-1, 1.1], [1, 1.1]]) box(x + u - .04, x + u + .04, 1, 2.35, z + v - .04, z + v + .04, K.metal, 0x2a2b2d);
    G.cyl(x, z, Y + 2.35, Y + 3.25, 1.95, .05, 4, K.paint, 0x8a2b36, false);
    for (let i = 0; i < 9; i++) box(x - 1.75, x - 1.02, 2.14, 2.2, z - 1.26 + i * .28, z - .98 + i * .28, K.paint, i % 2 ? 0xf0ede4 : 0xe0761f, { bottom: true });
    solid(x - 1.02, x + 1.02, 1.05, z - 1.12, z + 1.12); }
  // ---- the little Brandenburg Gate: six brick piers, the entablature, a stepped attic and its chariot
  { const { x, z } = ARCH, BR = 0x7a4a34;
    for (const u of [-2.45, -1.3, 1.3, 2.45]) { box(x + u - .24, x + u + .24, 0, .22, z - .52, z + .52, K.stone, 0x9a8a78); box(x + u - .19, x + u + .19, .22, 3.5, z - .45, z + .45, K.stone, BR); box(x + u - .25, x + u + .25, 3.3, 3.5, z - .53, z + .53, K.stone, 0x9a8a78, { bottom: true }); solid(x + u - .24, x + u + .24, 3.5, z - .5, z + .5); }
    box(x - 2.85, x + 2.85, 3.5, 4.05, z - .56, z + .56, K.stone, BR, { bottom: true }); box(x - 3, x + 3, 4.05, 4.18, z - .66, z + .66, K.stone, 0xb8a890, { bottom: true });
    box(x - 1.5, x + 1.5, 4.18, 4.68, z - .42, z + .42, K.stone, BR); box(x - 1.62, x + 1.62, 4.68, 4.76, z - .5, z + .5, K.stone, 0xb8a890, { bottom: true });
    for (const u of [-.45, -.15, .15, .45]) { box(x + u - .07, x + u + .07, 4.95, 5.2, z - .2, z + .15, K.metal, 0x3c5a4a, { bottom: true }); box(x + u - .045, x + u + .045, 5.15, 5.45, z - .34, z - .18, K.metal, 0x3c5a4a, { bottom: true }); for (const d of [-.14, .1]) box(x + u - .025, x + u + .025, 4.76, 4.97, z + d - .025, z + d + .025, K.metal, 0x3c5a4a); }
    box(x - .12, x + .12, 4.76, 5.55, z + .18, z + .34, K.metal, 0x3c5a4a); box(x - .3, x + .3, 5.45, 5.5, z + .22, z + .28, K.metal, 0x3c5a4a, { bottom: true });
    solid(x - 2.85, x + 2.85, 4.76, z - .56, z + .56, 3.5); }
  // ---- bins, palms round the outside
  for (const [x, z] of [[365.6, 181.9], [385.4, 193], [365.6, 190.2], [383.8, 197.9]]) { G.cyl(x, z, Y, Y + .85, .24, .27, 12, K.paint, 0x1f5d9c); G.cyl(x, z, Y + .85, Y + .93, .3, .3, 12, K.metal, 0x2a2b2d); solid(x - .28, x + .28, .93, z - .28, z + .28); }
  for (const z of [184, 193, 202]) { palm(C, G, P.x0 - 1.3, z, 4.6, far); palm(C, G, P.x1 + 1.3, z, 4.4, far); }
  // clipped planters along the outer edges, between the kiosks
  for (const x of [P.x0 + .3, P.x1 - .3]) for (const [z0, z1] of [[190.6, 193.4], [198.2, 199.4]]) { box(x - .34, x + .34, 0, .42, z0, z1, K.stone, 0xc2ac8c); hedge(C, G, x - .26, x + .26, z0 + .1, z1 - .1, .85, far, 0); solid(x - .34, x + .34, .45, z0, z1); }
}
