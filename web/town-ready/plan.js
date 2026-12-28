// The street plan of the big city. Every module builds on this file; only the integrator edits it. Metres; y up; the hero starts near the origin facing +z.
// Traffic keeps right: on a z-road +z traffic is at c - lane, on an x-road +x traffic is at c + lane.
export const KERB = .15, SHOP_H = 4.2, FLOOR_H = 3.3; // pavements are KERB high; roads, lanes and alleys are y = 0
// ---- vehicle roads: centre line c, half widths road / walk, from a to b along the axis. They form a closed grid: every end is a T-junction (the bridge leaves into the haze).
const R = (id, axis, c, road, walk, a, b, zone, o = {}) => ({ id, axis, c, road, walk, a, b, zone, lane: road * .5 > 2.2 ? 1.8 + (road - 6) * .3 : 1.7, park: road >= 6 ? road - 1.1 : 0, ...o });
export const ROADS = [
  R('main', 'z', 0, 6, 9.5, -118, 140, 'downtown'), R('corniche', 'z', -128, 6, 9.5, -118, 140, 'nile'), R('garden', 'z', -66, 4, 7, -118, 140, 'nile'), R('wall', 'z', 160, 4, 8, -118, 140, 'old'),
  R('south', 'x', -118, 5, 8.5, -128, 160, 'downtown'), R('cross', 'x', 43, 4, 7, -128, 160, 'downtown'), R('north', 'x', 140, 4, 7, -128, 160, 'brick'), R('bridge', 'x', 43, 4, 7, -396, -128, 'nile'),
  // the wider city: the flyover (raised, see deckY), the west bank, and the tunnel road through the hill to the new district
  R('october', 'x', -168, 6, 7.5, -396, 320, 'downtown', { elev: true, park: 0 }), R('wallS', 'z', 160, 4, 8, -168, -118, 'old'), R('tunnel', 'x', 43, 4, 7, 160, 320, 'brick', { park: 0 }),
  R('wcorn', 'z', -318, 5, 8.5, -118, 43, 'nile'), R('dokki', 'z', -396, 5, 8.5, -168, 43, 'nile'), R('wsouth', 'x', -118, 4, 7, -396, -318, 'nile'), R('newc', 'z', 320, 5, 8.5, -168, 43, 'downtown')];
// ---- the flyover ('october'): road surface height at x. Level with the ground east of x = 150 and west of x = -384, DECK_H metres up from x = 62 to x = -300
export const DECK = { z: -168, half: 7.5, road: 6, h: 8, thick: 1.3, x0: -396, x1: 320, up0: 150, up1: 62, down1: -300, down0: -384 };
const ease = t => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t) * .35 + t * .65; };
export const deckY = x => DECK.h * Math.min(ease((DECK.up0 - x) / (DECK.up0 - DECK.up1)), ease((x - DECK.down0) / (DECK.down1 - DECK.down0)));
export const deckAt = (x, z) => Math.abs(z - DECK.z) <= DECK.half && x > DECK.down0 && x < DECK.up0 ? deckY(x) : null; // null = no raised road here
// ---- the hill and the tunnel through it (road 'tunnel', level, y = 0). bore = the clear inside: half width, wall height, crown height
export const HILL = { x0: 184, x1: 296, z0: -34, z1: 118, h: 30, bore: { z: 43, half: 7, wall: 4.2, crown: 6.6 } };
for (const r of ROADS) for (const [k, e] of [['ea', 'a'], ['eb', 'b']]) { const o = ROADS.find(o => o.axis !== r.axis && Math.abs(o.c - r[e]) < .1 && r.c >= o.a - .1 && r.c <= o.b + .1); r[k] = o ? o.walk : 0; } // how far the pavement runs past each end: across the road it meets
// ---- lanes without a kerb, stone or dirt, half width w. tuktuk: narrow vehicles may use it
const A = (id, axis, c, w, a, b, zone, o = {}) => ({ id, axis, c, w, a, b, zone, ...o });
export const LANES = [
  A('alley', 'x', -41, 3, 9.5, 74, 'downtown', { market: true }), A('westlane', 'x', -41, 3, -118.5, -9.5, 'nile', { trees: true }), A('eastlane', 'z', 69, 3, 50, 133, 'brick', { tuktuk: true }),
  A('oldmain', 'z', 78.5, 4.5, -109.5, 36, 'old', { market: true }), A('old2', 'z', 116, 2.2, -109.5, 36, 'old'), A('oldA', 'x', -78, 2.2, 83, 152, 'old'), A('oldB', 'x', -41, 2.5, 83, 152, 'old', { market: true }), A('oldC', 'x', 0, 2.2, 83, 152, 'old'),
  ...[-73, -35, 0, 40, 78, 116].map((x, i) => A('brick' + i, 'z', x, i === 2 ? 3.5 : 2.6, 147, 225, 'brick', { tuktuk: true, market: i === 2 })), A('brickX', 'x', 186, 3, -118.5, 152, 'brick', { tuktuk: true })];
export const SQUARE = { x0: -59, x1: 74, z0: -109.5, z1: -88, zone: 'downtown' }; // paved and planted, KERB high; the main road runs through it
// Al Maw2af: the microbus station, an open lot between the main road and the red-brick quarter; worn asphalt and dirt at road height (y = 0)
export const MAWQAF = { x0: -59, x1: -9.5, z0: 92, z1: 133, zone: 'downtown' };
export const inMawqaf = (x, z) => x > MAWQAF.x0 && x < MAWQAF.x1 && z > MAWQAF.z0 && z < MAWQAF.z1;
// its layout: three rows of buses, nose to the aisle; two aisles run through from the garden road to the main road; people gather on the platform between rows B and C
export const MQ = { walkS: [92, 95.4], rowA: 98.6, aisle1: [102, 107.4], rowB: 110.4, platform: [113.6, 117.6], aisle2: [117.8, 123.6], rowC: 126.8, walkN: [130.4, 133], bayX: [-53, -16], gates: [{ x: -9.5, z: 104.7, side: '+x' }, { x: -9.5, z: 120.7, side: '+x' }, { x: -59, z: 104.7, side: '-x' }, { x: -59, z: 120.7, side: '-x' }] };
// parked buses: { id, x, z, yaw, open } ; open = the sliding door stands open and people get in
export const BAYS = []; { let q = 1234; const u = () => (q = (q * 16807) % 2147483647) / 2147483647;
  const rows = [['A', MQ.rowA, 0, ['microbus', 'highvan', 'microbus', 'longvan', 'minivan', 'highvan']], ['B', MQ.rowB, Math.PI, ['highvan', 'microbus', 'minivan', 'microbus', 'longvan', 'microbus']], ['C', MQ.rowC, Math.PI, ['minibus', 'longvan', 'minivan', 'highvan', 'minivan', 'minibus']]];
  for (const [row, z, yaw, mix] of rows) { let x = MQ.bayX[0] + 1.4, i = 0; while (x < MQ.bayX[1] - 1) { if (u() > .2 || i < 2) BAYS.push({ row, id: mix[i % mix.length], x: x + (u() - .5) * .25, z: z + (u() - .5) * .7, yaw: yaw + (u() - .5) * .09, open: u() < .5 }); i++; x += 3.25 + u() * .5; } } }
export const RIVER = { x0: -300, x1: -146, z0: -330, z1: 330, y: -3.2 };           // the promenade is x -146..-137.5, KERB high, with a stone parapet at x = -146
export const PLAY = { x0: -406, x1: 468, z0: -177, z1: 225 };                     // outer limits; keep() below also stops him at the water, except on the bridge
export const keep = (x, z, o, free) => { x = Math.min(PLAY.x1, Math.max(PLAY.x0, x)); z = Math.min(PLAY.z1, Math.max(PLAY.z0, z));
  if (z > 53 && x > 270) x = Math.max(298.6, x);   // the university campus, north of New Cairo (mods/guc), is open ground behind the open end of the north row
  const campus = x > 296 && z > 51.4; if (!campus && x > 371) x = 371; if (!campus && x > 341 && (z < -23 || z > 51)) { if (x - 341 < Math.min(Math.abs(z + 23), Math.abs(z - 51))) x = 341; else z = z < -23 ? -23 : 51; }   // east of x 341 only the petrol station is open
  if (!free && x < -145.6 && x > -300.4) { if (Math.abs(z - 43) < 30) z = Math.min(49.6, Math.max(36.4, z)); else if (Math.abs(z - DECK.z) < 30) z = Math.min(DECK.z + 7.1, Math.max(DECK.z - 7.1, z)); else x = x > -222 ? -145.6 : -300.4; }
  if (campus) { z = Math.min(204.5, z); x = Math.min(464.5, x); } else if (x <= -300.4 || x > 168) z = Math.min(51.4, z); else if (x < -117.9 || x > 151.4) z = Math.min(148.2, z); o.x = x; o.z = z; return o; };
export const ZONES = ['downtown', 'nile', 'old', 'brick'];
// ---- New Cairo, along road 'newc' (x 311.5..328.5 with its pavements): no ordinary lots there, newcairo.js builds all of it
export const NC = { x0: 181, x1: 372, z0: -196, z1: 70,
  compound: { x0: 184, x1: 309, z0: -157, z1: -40, gate: { x: 309, z: -92, w: 14 } },   // walled, with a guarded gate; he can walk in: villas, lawns, lagoon
  cafes: { x0: 297, x1: 309, z0: -34, z1: 34 },                                          // low modern cafe and shop strip, between the street and the hill
  mall: { x0: 341, x1: 372, z0: -112, z1: -28 }, plaza: { x0: 328.5, x1: 341, z0: -112, z1: -28 }, // the mall and the open paved front with fountains
  offices: [{ x0: 336, x1: 372, z0: -178, z1: -116 }],                                    // glass and stone offices, set back behind planting
  fuel: { x0: 328.5, x1: 372, z0: -24, z1: 52, drives: [[-18, -8], [20, 30]] },            // the petrol station (station.js): drive openings in the pavement at x = 328.5, z ranges
  south: { x0: 170, x1: 336, z0: -196, z1: -178 }, north: { x0: 297, x1: 336, z0: 52, z1: 70 } };   // buildings that close the view across the roads october and tunnel
export const inNewCairo = (x, z) => x > NC.x0 && z < NC.z1 && !(x < HILL.x1 + 1 && z > HILL.z0 - 5);
export const zoneAt = (x, z) => x > 181 || (z < -143 && x > -62.5) ? 'downtown' : z > 140 || (x > 66 && z > 43) ? 'brick' : x > 74 ? 'old' : x < -62.5 ? 'nile' : 'downtown';
// ---- what is under a point: 'road' | 'walk' | 'lane' | 'square' | 'river' | 'yard'
export const surface = (x, z) => {
  if (x < RIVER.x1 && x > RIVER.x0 && Math.abs(z - 43) > 7) return 'river'; let s = 'yard'; { const d = deckAt(x, z); if (d !== null && d >= KERB) return 'walk'; } // under the flyover (its own surface is deckY)
  for (const r of ROADS) { const u = r.axis === 'z' ? x : z, v = r.axis === 'z' ? z : x, d = Math.abs(u - r.c); if (d > r.walk || v < r.a - r.ea || v > r.b + r.eb) continue; if (d < r.road && v > r.a - 6 && v < r.b + 6 && !(v < r.a && !joined(r, r.a, v)) && !(v > r.b && !joined(r, r.b, v))) return 'road'; s = 'walk'; }
  if ((x < -137.4 && x >= -146) || (x <= -300 && x > -309.6)) return 'walk'; if (z < -142 && z > -178 && x > -146 && x < 152) return 'walk'; if (s === 'walk') return s;
  for (const l of LANES) { const u = l.axis === 'z' ? x : z, v = l.axis === 'z' ? z : x; if (Math.abs(u - l.c) < l.w && v >= l.a && v <= l.b) return 'lane'; }
  if (inMawqaf(x, z)) return 'mawqaf';
  return x > SQUARE.x0 && x < SQUARE.x1 && z > SQUARE.z0 && z < SQUARE.z1 ? 'square' : s; };
const joined = (r, end, v) => ROADS.some(o => o !== r && o.axis !== r.axis && Math.abs(o.c - end) < .1 && Math.abs(v - o.c) < o.road && r.c >= o.a - .1 && r.c <= o.b + .1);
export const ground = (x, z) => { const s = surface(x, z); return s === 'road' || s === 'lane' || s === 'mawqaf' ? 0 : s === 'river' ? RIVER.y : KERB; };
// ---- building lots. faces: sides with a detailed front; the first is the main one. style decides the look, zone the materials and clutter
let s = 41; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, ri = (a, b) => a + Math.floor(rnd() * (b - a + 1)), one = a => a[Math.floor(rnd() * a.length)];
export const LOTS = []; const lot = (x0, x1, z0, z1, faces, o = {}) => LOTS.push({ id: LOTS.length, x0, x1, z0, z1, faces, style: 'belle', floors: 5, seed: 1 + Math.floor(rnd() * 1e6), shops: true, zone: zoneAt((x0 + x1) / 2, (z0 + z1) / 2), ...o });
const run = (a, b, lo, hi, put) => { let p = a; while (b - p > .01) { let w = lo + Math.floor(rnd() * (hi - lo + 1)); if (b - p - w < lo) w = b - p; if (w > hi * 1.45) w /= 2; put(p, p + w); p += w; } };
const KIND = {
  downtown: () => ({ style: one(['belle', 'belle', 'modern', 'belle', 'brick', 'modern']), floors: ri(4, 8) }),
  nile: () => rnd() < .4 ? { style: 'tower', floors: ri(9, 14) } : rnd() < .5 ? { style: 'villa', floors: ri(2, 4), shops: false } : { style: 'belle', floors: ri(5, 8), shops: rnd() < .4 },
  old: () => ({ style: one(['oldhouse', 'oldhouse', 'old', 'oldhouse', 'sabil']), floors: ri(2, 4) }),
  brick: () => ({ style: rnd() < .8 ? 'redbrick' : 'modern', floors: ri(5, 11) }) };
const W = { downtown: [12, 19, 14], nile: [14, 20, 15], old: [7, 12, 8], brick: [8, 13, 11] }; // narrowest, widest, depth
function block(x0, x1, z0, z1, zone, o = {}) {
  const [lo, hi, D0] = W[zone], D = Math.min(D0, (x1 - x0) / 2, (z1 - z0) / 2), k = KIND[zone], wz = o.wz ?? z0, sx = o.sx ?? x0 + D, thin = z1 - z0 < 2 * D0 + 4;
  const ends = (p, q, a, b) => [...(p === a ? ['-z'] : []), ...(q === b ? ['+z'] : [])];
  run(wz, z1, lo, hi, (p, q) => lot(x0, x0 + D, p, q, ['-x', ...ends(p, q, z0, z1)], k())); run(z0, z1, lo, hi, (p, q) => lot(x1 - D, x1, p, q, ['+x', ...ends(p, q, z0, z1)], k()));
  if (x1 - x0 - 2 * D < 3) return; const Dz = thin ? (z1 - z0) / 2 : D;
  run(sx, x1 - D, lo, hi, (p, q) => lot(p, q, z0, z0 + Dz, ['-z'], k())); run(x0 + D, x1 - D, lo, hi, (p, q) => lot(p, q, z1 - Dz, z1, ['+z'], k()));
  const ix0 = x0 + D, ix1 = x1 - D, iz0 = Math.max(z0 + D, o.iz ?? -1e9), iz1 = z1 - D; if (thin) return; if (iz1 - iz0 < 6 || ix1 - ix0 < 6) { if (iz1 - iz0 > .5 && ix1 - ix0 > .5) lot(ix0, ix1, iz0, iz1, [], { style: 'infill', floors: 2, shops: false }); return; } // plain houses fill the middle, with low roofs between them (no closed courtyards: he could not get out)
  run(ix0, ix1, 9, 14, (a, b) => run(iz0, iz1, 9, 15, (p, q) => { const low = rnd() >= .7, floors = zone === 'old' ? ri(2, 3) : zone === 'brick' ? ri(4, 9) : ri(3, 6); lot(a, b, p, q, [], { style: 'infill', floors: low ? 2 : floors, shops: false }); })); }
// downtown, with the square to its south
block(-59, -9.5, -88, -44, 'downtown'); block(-59, -9.5, -38, 36, 'downtown'); block(-59, -9.5, 50, 133, 'downtown');
block(9.5, 74, -88, -44, 'downtown'); block(9.5, 74, -38, 36, 'downtown'); block(9.5, 66, 50, 133, 'downtown', { wz: 72, sx: 27, iz: 72 });
lot(9.5, 27, 50, 72, ['-x', '-z'], { style: 'mosque', floors: 3, shops: false }); lot(27, 52, 64, 72, [], { style: 'infill', floors: 2, shops: false });
// the market alley cuts through old houses and ends at the gate into Old Cairo
for (let i = LOTS.length; i--;) { const l = LOTS[i]; if (l.x0 > 23 && l.x1 <= 74 && (l.z1 === -44 || l.z0 === -38)) Object.assign(l, { style: 'old', floors: 2 + (l.seed % 2) }); }
export const GATES = [{ x0: 62, x1: 74, z0: -44, z1: -38, axis: 'x', h: 5.4 }, { x0: 74, x1: 83, z0: -109.5, z1: -101.5, axis: 'z', h: 7 }]; // stone gate bridges across a lane: solid above h, open below, 1 m piers at both sides
for (const g of GATES) lot(g.x0, g.x1, g.z0, g.z1, g.axis === 'x' ? ['-x', '+x'] : ['-z', '+z'], { style: 'gate', floors: 3, shops: false, pass: g });
// Nile side
for (const [a, b] of [[-109.5, -44], [-38, 36], [50, 133]]) block(-118.5, -73, a, b, 'nile');
// Old Cairo
for (const [a, b] of [[-109.5, -80.2], [-75.8, -43.5], [-38.5, -2.2], [2.2, 36]]) { if (a === -38.5) lot(83, 113.8, a, b, ['-x', '-z', '+z', '+x'], { style: 'grandmosque', floors: 3, shops: false }); else block(83, 113.8, a, b, 'old'); block(118.2, 152, a, b, 'old'); }
// red-brick quarter
block(72, 152, 50, 133, 'brick'); { const e = [-118.5, -75.6, -70.4, -37.6, -32.4, -3.5, 3.5, 37.4, 42.6, 75.4, 80.6, 113.4, 118.6, 152]; for (let i = 0; i < e.length; i += 2) { block(e[i], e[i + 1], 147, 183, 'brick'); block(e[i], e[i + 1], 189, 225, 'brick'); } }
// the rim: rows that close every view
run(-118.5, -31, 14, 20, (p, q) => lot(p, q, -142, -126.5, ['+z'], KIND.downtown())); lot(-31, 31, -150, -126.5, ['+z'], { style: 'palace', floors: 4, shops: false }); run(31, 152, 14, 20, (p, q) => lot(p, q, -142, -126.5, ['+z'], KIND.downtown()));
run(-126.5, 36, 26, 34, (p, q) => lot(168, 176, p, q, ['-x'], { style: 'citywall', floors: 3, shops: false })); run(36, 147, 9, 13, (p, q) => lot(168, 180, p, q, ['-x'], KIND.brick())); run(-118.5, 152, 9, 13, (p, q) => lot(p, q, 225, 237, ['-z'], KIND.brick()));
// the station takes the north end of one downtown block: houses inside go, those on its edge end there with a front on it (ids and seeds of all others stay, so they look as before)
for (let i = LOTS.length; i--;) { const l = LOTS[i]; if (l.x0 < MAWQAF.x0 - .1 || l.x1 > MAWQAF.x1 + .1 || l.z0 < 50 || l.z1 > MAWQAF.z1 + .1) continue;
  if (l.z0 >= 82) { LOTS.splice(i, 1); continue; } if (l.z1 > 75 && !LOTS.some(o => o !== l && o.z0 < 82 && o.z0 >= l.z1 - .1 && o.x0 < l.x1 - .1 && o.x1 > l.x0 + .1)) Object.assign(l, { z1: MAWQAF.z0, style: 'redbrick', shops: true, faces: [...l.faces, '+z'], floors: Math.max(3, l.floors) }); }
// ---- the wider city. Added after everything else, so all older lots keep their ids, seeds and looks. area: 'west' (Dokki, Agouza), 'south' (along the flyover), 'east' (the new district)
for (let i = LOTS.length; i--;) { const l = LOTS[i]; if (l.x0 === 168 && l.z1 > 36.1 && l.z0 < 51.5) LOTS.splice(i, 1); } // the tunnel road leaves through the east rim
{ const from = LOTS.length, wide = () => rnd() < .45 ? { style: 'tower', floors: ri(8, 13) } : { style: 'modern', floors: ri(5, 9) }, villa = () => rnd() < .6 ? { style: 'villa', floors: ri(2, 4), shops: false } : { style: 'modern', floors: ri(4, 6) };
  block(-387.5, -326.5, -111, -40, 'nile'); block(-387.5, -326.5, -33, 36, 'nile'); block(-387.5, -309, -158.5, -125, 'nile');
  run(-160, 52, 14, 20, (p, q) => lot(-422, -406, p, q, ['+x'], KIND.nile())); run(-406, -309, 14, 20, (p, q) => lot(p, q, 52, 68, ['-z'], KIND.nile())); run(-406, -309, 14, 20, (p, q) => lot(p, q, -194, -178, ['+z'], KIND.nile()));
  for (const l of LOTS.slice(from)) l.area = 'west'; const a = LOTS.length;
  run(-122, 150, 14, 20, (p, q) => { if (q > -31 && p < 31) lot(p, q, -158.5, -150.5, ['-z'], { style: 'belle', floors: ri(4, 6) }); else lot(p, q, -158.5, -142.5, ['-z'], KIND.downtown()); }); run(-137, 169, 14, 20, (p, q) => lot(p, q, -194, -178, ['+z'], KIND.downtown()));
  for (const l of LOTS.slice(a)) l.area = 'south'; }
{ let n = 1000; for (const l of LOTS) if (l.area) l.id = n++; } // older lots keep their numbers (some looks depend on them); new ones start at 1000
export const heightOf = l => SHOP_H + (l.floors - 1) * FLOOR_H + 1;
// ---- drawing distance: static things are grouped in square chunks; city.js shows the near version, the far version or nothing
export const CHUNK = 48, chunkKey = (x, z) => Math.floor(x / CHUNK) + ',' + Math.floor(z / CHUNK), NEAR = 70, FAR = 225;
export const LIGHT = { sun: [.27, .33, .90], sunColor: 0xffb066, sunI: 5.2, hemiSky: 0x8fa3cc, hemiGround: 0x7a5a3e, hemiI: .75, fog: 0xc98d58, fogNear: 30, fogFar: 210, exposure: .82 };
// old names, for code that still means the first street
export const MAIN = { road: 6, walk: 9.5, z0: -118, z1: 140, lanes: [{ x: -1.8, dir: 1 }, { x: 1.8, dir: -1 }], park: [-4.9, 4.9] }, CROSS = { z: 43, road: 4, walk: 7, x0: -128, x1: 160, lanes: [{ z: 44.7, dir: 1 }, { z: 41.3, dir: -1 }] }, ALLEY = { z0: -44, z1: -38, x0: 9.5, x1: 62 };
