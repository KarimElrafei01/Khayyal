// The stops of the shift and the kerb at each. Pure data from plan.js, so it can be read before the city is built.
const T = `../../${globalThis.KH_TOWN}`;
const { ROADS } = await import(`${T}/plan.js`);
const { PI } = Math;

// road, how far along it, which way the van is heading when the kerb is on its right
export const STOPS = [
  { ar: 'رمسيس', en: 'Ramses', road: 'north', s: -40, dir: -1, board: 2 },
  { ar: 'الكورنيش', en: 'The Corniche', road: 'corniche', s: 90, dir: -1, board: 2 },
  { ar: 'الدقي', en: 'Dokki', road: 'wcorn', s: -20, dir: -1, board: 2 },
  { ar: 'الجيزة', en: 'Giza', road: 'dokki', s: -40, dir: 1, board: 2 },
  { ar: 'التجمع', en: 'New Cairo', road: 'newc', s: -40, dir: -1, board: 0 },
];

export function kerb(stop, out = 0) {                                  // the van's place at the kerb; out > 0 goes onto the pavement
  const r = ROADS.find(o => o.id === stop.road), lat = r.road - 1.15 + out * 1, s = stop.s;
  return r.axis === 'z' ? { x: r.c - stop.dir * lat, z: s, yaw: stop.dir > 0 ? 0 : PI, road: r } : { x: s, z: r.c + stop.dir * lat, yaw: stop.dir > 0 ? PI / 2 : -PI / 2, road: r };
}
