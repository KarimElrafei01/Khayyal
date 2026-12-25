// The street plan every city module builds on. Metres; y up; hero starts near the origin facing +z. Change nothing here without telling the integrator.
// Main street runs along z. Cross street runs along x at z = 43. A narrow market alley leaves the east side at z = -41.
export const MAIN = { road: 6, walk: 9.5, z0: -150, z1: 150, lanes: [{ x: -1.8, dir: 1 }, { x: 1.8, dir: -1 }], park: [-4.9, 4.9] }; // road |x| < 6, pavement to 9.5; traffic keeps right, so +z traffic is on x < 0
export const CROSS = { z: 43, road: 4, walk: 7, x0: -95, x1: 95, lanes: [{ z: 44.7, dir: 1 }, { z: 41.3, dir: -1 }] }; // road |z-43| < 4, pavement to 7
export const ALLEY = { z0: -44, z1: -38, x0: 9.5, x1: 62 }; // pedestrians only, stone paved, no kerb
export const KERB = .15; // pavement height; the road surface and the alley floor are y = 0
export const PLAY = { x0: -78, x1: 78, z0: -105, z1: 105 }; // where the hero may go; everything beyond is scenery fading into haze
let s = 41; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
export const LOTS = []; const lot = (x0, x1, z0, z1, faces, o = {}) => LOTS.push({ id: LOTS.length, x0, x1, z0, z1, faces, style: 'belle', floors: 5, seed: 1 + Math.floor(rnd() * 1e6), shops: true, ...o });
const run = (a, b, put) => { let z = a; while (b - z > .01) { let w = 12 + Math.floor(rnd() * 8); if (b - z - w < 11) w = b - z; put(z, z + w); z += w; } }, styles = ['belle', 'belle', 'modern', 'belle', 'brick', 'modern'];
const pick = () => ({ style: styles[Math.floor(rnd() * styles.length)], floors: 4 + Math.floor(rnd() * 5) });
for (const [a, b] of [[-150, 36], [50, 150]]) run(a, b, (p, q) => lot(-23.5, -9.5, p, q, ['+x', ...(q === 36 ? ['+z'] : p === 50 ? ['-z'] : [])], pick()));
for (const [a, b] of [[-150, -44], [-38, 36], [72, 150]]) run(a, b, (p, q) => lot(9.5, 23.5, p, q, ['-x', ...(q === 36 || q === -44 ? ['+z'] : p === -38 ? ['-z'] : [])], pick()));
lot(9.5, 27, 50, 72, ['-x', '-z'], { style: 'mosque', floors: 3, shops: false }); // corner landmark: stone mosque, dome and minaret
for (const [a, b] of [[-95, -23.5], [23.5, 95]]) run(a, b, (p, q) => lot(p, q, 24, 36, ['+z'], pick()));
for (const [a, b] of [[-95, -23.5], [27, 95]]) run(a, b, (p, q) => lot(p, q, 50, 62, ['-z'], pick()));
run(23.5, 62, (p, q) => lot(p, q, -38, -29, ['-z'], { style: 'old', floors: 2 + Math.floor(rnd() * 2) })); run(23.5, 62, (p, q) => lot(p, q, -53, -44, ['+z'], { style: 'old', floors: 2 + Math.floor(rnd() * 2) }));
lot(62, 74, -50, -32, ['-x'], { style: 'old', floors: 3, shops: false, gate: true }); // the alley ends at an old stone gate
export const SHOP_H = 4.2, FLOOR_H = 3.3; // ground floor with shops, then each storey above
export const heightOf = l => SHOP_H + (l.floors - 1) * FLOOR_H + 1;
export const ground = (x, z) => Math.abs(x) < MAIN.road || (Math.abs(z - CROSS.z) < CROSS.road) || (z > ALLEY.z0 && z < ALLEY.z1 && x > MAIN.walk) ? 0 : KERB;
// soft golden-hour light: the integrator sets this up in the game; preview pages should use the same values
export const LIGHT = { sun: [.27, .33, .90], sunColor: 0xffb066, sunI: 5.2, hemiSky: 0x8fa3cc, hemiGround: 0x7a5a3e, hemiI: .75, fog: 0xc98d58, fogNear: 30, fogFar: 210, exposure: .82 };
