// Where everything stands. Building footprints are traced from OpenStreetMap (map data (c) OpenStreetMap contributors,
// ODbL), shrunk to SCALE of life size, gate to the south. World metres; east on the real map is -x here.
export const SCALE = .42;
export const GATE = { x: 378, z: 74 }, AREA = { x0: 298, x1: 465, z0: 71.2, z1: 205 };
// PLATFORM is OpenStreetMap's "The Platform" food court between the C and D buildings; GARDEN is the gazebo garden before B;
// CIRCLE is the round, "The Social Hub".
export const CIRCLE = { x: 376, z: 143, r: 16 }, PLATFORM = { x: 375.5, z: 191.8, x0: 362.4, x1: 388.6, z0: 179.2, z1: 204.4, r: 3 }, GARDEN = { x: 407.5, z: 133, r: 9 }, OCT = { x: 440, z: 192 };
// the tall galvanised wire-mesh court fence round the Social Hub, as in GUC's films and photos; a gateway to the south (the main gate) and one to the north (the Platform)
export const FENCE = { r: 15.8, h: 4, door: 3, gap: .115, gates: [-Math.PI / 2, Math.PI / 2] };
export const inGateway = (a, more = 0) => FENCE.gates.some(g => Math.abs(Math.atan2(Math.sin(a - g), Math.cos(a - g))) < FENCE.gap + more);
export const BOOTHS = [{ x: 369, z: 154.6, a: 2.26, name: 'Am Saad', ar: 'عم سعد' }, { x: 389.4, z: 143, a: 0 }, { x: 362.6, z: 143, a: Math.PI }];
const P = s => s.split(' ').map(p => p.split(',').map(Number));
const B = (name, style, floors, pts, o) => ({ name, style, floors, pts: P(pts), ...o });
export const BLOCKS = [
  B('B1', 'stone', 4, '420.2,119.6 427.4,119.6 428.2,119.7 429.4,118.6 430.5,117.7 430.6,113.3 430.7,109.6 429,109.6 426.7,107.4 424.4,105 424.4,103.4 417.4,103.2 415.8,104.7 414.1,106.4 414.2,113.7 415.5,113.7 417.8,116 420.2,118.2', { hub: true }),
  B('B2', 'stone', 4, '414.2,113.7 398.9,113.6 399,106.3 414.1,106.4'),
  B('B3', 'stone', 4, '424.4,103.4 417.4,103.2 417.3,95.9 421,92.2 424.7,88.5 424.5,102.6'),
  B('B4', 'stone', 4, '424.7,88.5 399.2,88.4 399.2,95.7 417.3,95.9 421,92.2'),
  B('B5', 'stone', 4, '427.3,134.7 420,134.6 420.2,119.6 427.4,119.6'),
  B('B6', 'stone', 4, '430.5,117 430.7,109.6 445.7,109.8 442,113.5 438.3,117.2'),
  B('B7', 'stone', 4, '445.3,135 438.1,134.9 438.3,117.2 442,113.5 445.7,109.8 445.5,124.5'),
  B('C1', 'stone', 4, '413.1,180.9 416.1,183.8 423.6,183.9 426.8,180.4 429.9,177.1 430.1,169.5 429.6,169.5 426.8,166.8 426.8,166.1 419.4,166 419.4,167.6 416.3,170.5 413.2,173.4', { hub: true }),
  B('C2', 'stone', 4, '413.2,180.8 398.1,180.7 398.1,173.3 413.2,173.4'),
  B('C3', 'stone', 4, '423.6,183.9 423.6,198.7 416,191.3 416.1,183.8'),
  B('C4', 'stone', 4, '423.6,198.7 397.9,198.4 397.9,191.2 416,191.3'),
  B('C5', 'stone', 4, '426.8,166.1 426.9,151.5 419.5,151.4 419.4,166'),
  B('C6', 'stone', 4, '444.8,177.2 437.5,169.6 430.1,169.5 429.9,177.1'),
  B('C7', 'stone', 4, '444.9,151.7 437.6,151.6 437.5,169.6 444.8,177.2'),
  B('D2', 'glass', 4, '336,168 351.4,168 351.4,180 336,180', { door: 343.7 }),
  B('D3', 'glass', 4, '333,190.6 333,183.1 325.7,183 325.6,190.6'),
  B('D4', 'glass', 4, '325.6,190.6 351.2,190.6 351.2,199.6 325.6,199.6', { door: 338 }),
  B('D5', 'glass', 4, '304.4,166 319.3,166 319.3,178 304.4,178', { door: 312 }),
  B('D6', 'glass', 4, '330.1,166 330.3,158.1 322.7,158.1 322.8,166'),
  B('D7', 'glass', 4, '304.6,148 330.4,148 330.4,158.1 304.6,158.1', { door: 320 }),
  B('H1', 'hall', 0, '441.8,101 444,101.5 446.7,101.2 449.1,100.2 451.8,97.8 446.8,93.6 445.5,94.7 443.3,94.4'),
  B('H4', 'hall', 0, '432.7,93.9 441.4,92.1 443.5,93.7 441.8,101 440.3,102 438.1,101.1 436,99.7 434.4,97.8 433.2,95.6'),
  B('H3', 'hall', 0, '436.3,83.4 441.3,88.2 440.1,90.2 440.6,92.3 433.6,93.7 433.3,89.2 434,86.8 435,85'),
];
