// The streets a wedding may take, and how a stretch is closed: cars are held only where they would come IN (one point in each entering
// lane), so those already inside drive out; walkers wait at the kerb; he bumps into the party instead of walking through it.
// Frame of a route: a = how far along (world z or x), l = to the left of the procession.
export const ROUTES = [
  { id: 'A', road: 'garden', axis: 'z', c: -66, lo: -100, hi: -8, a0: -60, a1: -30, end: 'hall', zone: 'nile', en: 'Garden City street', ar: 'شارع الجنينة' },
  { id: 'B', road: 'wall', axis: 'z', c: 160, lo: -96, hi: 8, a0: -48, a1: -16, end: 'tent', zone: 'old', en: 'the street by the old wall', ar: 'شارع السور' },
  { id: 'C', road: 'north', axis: 'x', c: 140, lo: 34, hi: 124, a0: 74, a1: 102, end: 'tent', zone: 'brick', en: 'the brick quarter', ar: 'الحارة' },
];
export const HALF = 4;   // half width of the asphalt on all three
for (const r of ROUTES) {
  r.yaw = r.axis === 'z' ? 0 : Math.PI / 2;
  r.w = (l, a, o = {}) => { if (r.axis === 'z') { o.x = r.c + l; o.z = a; } else { o.x = a; o.z = r.c - l; } return o; };
  r.local = (x, z) => r.axis === 'z' ? { l: x - r.c, a: z } : { l: r.c - z, a: x };
  r.dist = (x, z) => { const q = r.local(x, z); return Math.hypot(Math.max(r.lo - q.a, 0, q.a - r.hi), Math.max(Math.abs(q.l) - HALF, 0)); };
}

export async function makeClosure(ctx) {
  const { city } = ctx, town = globalThis.KH_TOWN, nav = await import(`../../${town}/people-nav.js`), net = await import(`../../${town}/cars-net.js`);
  const cars = () => city.parts.cars, mine = new Set(), stats = { diverted: 0 };
  let route = null, points = [], crossings = new Set(), lanes = [], tick = 0;
  const circles = [], boxes = [], floors = [];
  // ---------- solid things of the party, for him and the camera's world
  const solve0 = city.solve, floor0 = city.floor;
  city.solve = function (x, z, r, y0, y1) {
    const q = solve0.call(city, x, z, r, y0, y1);
    if (route && y0 < 1.9) { for (const c of circles) { const dx = q.x - c.x, dz = q.z - c.z, d = Math.hypot(dx, dz), m = r + c.r; if (d < m && d > 1e-4) { q.x += dx / d * (m - d); q.z += dz / d * (m - d); } }
      for (const b of boxes) if (y0 < b.h && q.x > b.x0 - r && q.x < b.x1 + r && q.z > b.z0 - r && q.z < b.z1 + r) { const p = [q.x - (b.x0 - r), b.x1 + r - q.x, q.z - (b.z0 - r), b.z1 + r - q.z], k = p.indexOf(Math.min(...p)); if (k === 0) q.x = b.x0 - r; else if (k === 1) q.x = b.x1 + r; else if (k === 2) q.z = b.z0 - r; else q.z = b.z1 + r; } }
    return q;
  };
  city.floor = function (x, z, y, r) { let h = floor0.call(city, x, z, y, r); if (route && y !== undefined) for (const f of floors) if (f.y <= y + .42 && f.y > h && x > f.x0 && x < f.x1 && z > f.z0 && z < f.z1) h = f.y; return h; };

  function close(r) {
    open(); route = r; const lane = 1.7, L = cars()?.obstacles;
    points = [[-lane, r.lo], [lane, r.hi]].map(([l, a]) => Object.assign(r.w(l, a), { r: .9, y: 0, vx: 0, vz: 0 }));
    if (L) for (const p of points) { L.push(p); mine.add(p); }
    crossings = new Set(nav.edges.filter(e => { if (e.kind !== 'cross' || e.road?.id !== r.road) return false; const q = r.local((e.a.x + e.b.x) / 2, (e.a.z + e.b.z) / 2); return q.a > r.lo - 4 && q.a < r.hi + 4; }));
    lanes = net.lanes.filter(l => l.road.id === r.road && !l.narrow && (() => { const a = r.local(l.x0, l.z0).a, b = r.local(l.x1, l.z1).a; return Math.min(a, b) < r.hi && Math.max(a, b) > r.lo; })());
  }
  function open() {
    const L = cars()?.obstacles; if (L) for (let i = L.length; i--;) if (mine.has(L[i])) L.splice(i, 1);
    mine.clear(); points = []; crossings = new Set(); lanes = []; route = null; circles.length = boxes.length = floors.length = 0;
  }
  // extra points (round the party itself), in case anything gets past the barriers
  function guard(list) {
    const L = cars()?.obstacles; if (!L || !route) return;
    for (const p of list) if (!mine.has(p)) { L.push(p); mine.add(p); }
  }
  const inside = (x, z, pad = 0) => { if (!route) return false; const q = route.local(x, z); return q.a > route.lo + 1.5 - pad && q.a < route.hi - 1.5 + pad && Math.abs(q.l) < HALF + pad; };
  /** nobody left in the stretch: no vehicle (the city's, or another feature's van) and no walker on the asphalt */
  function clear() {
    if (!route) return false;
    for (const c of cars()?.dynamic || []) if (c.h > 0 && !c.zaffa && Math.abs(c.y || 0) < 2 && inside(c.x, c.z)) return false;
    for (const p of cars()?.obstacles || []) if (!mine.has(p) && p.x < 1e4 && inside(p.x, p.z)) return false;
    for (const p of city.parts.people?.list || []) if (p.onRoad && p.vis !== false && inside(p.x, p.z)) return false;
    return true;
  }
  // after the city has moved: hold walkers at the kerb; if a queue is long enough, send newcomers another way
  function after(dt) {
    if (!route) return;
    for (const p of city.parts.people?.list || []) if (p.wait && crossings.has(p.wait)) { p.t = 0; p.waitT = 0; }
    if ((tick -= dt) > 0) return; tick = .4;
    const all = net.LIVE.cars; if (!all) return;
    for (const v of all) {
      if (!v.next || v.hold || v.e.kind !== 'lane' || !lanes.includes(v.next.to) || v.next.to.cars.length < 2) continue;
      const other = v.e.conns.find(c => !lanes.includes(c.to) && !(v.hz > 2.6)); if (other) { v.next = other; stats.diverted++; }
    }
  }
  return { close, open, guard, clear, after, inside, circles, boxes, floors, stats, get route() { return route; }, get crossings() { return crossings; } };
}
