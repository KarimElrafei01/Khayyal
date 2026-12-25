// Make way: whoever is in front of a rolling van, or hears his horn, steps out of its path within about a second.
// city persons (walkers, standers, the station's own crowd) live in the crowd's records; the maw2af's people and the cast have their own lists.
import { toLocal, toWorld, BODY } from './drive.js';
const { abs, hypot, min, sign, atan2 } = Math;
const SIDE = BODY.hx + 1.15, HALF = BODY.hx + .65, SPEED = 2.6;

export function makeWay(city, p) {
  let persons = [], t = 0;
  const move = new Map();                                             // who -> where to
  const gather = () => { const recs = city.parts.people?.crowd?.recs || [], out = []; for (const r of recs) if (r.lod === 0) for (const a of r.people) if (a.role && abs(a.x - p.x) < 24 && abs(a.z - p.z) < 24) out.push(a); persons = out; };
  const others = () => { const M = globalThis.KH_MAW2AF?.sim?.folk, C = globalThis.KH_CAST?.cast?.list; return [...(M ? [...M.agents, M.boss] : []), ...(C || [])]; };
  const sitting = a => a.state === 'sit' || a.onSeat || a.rest || a.anim || a.inside || a.gone || a.hidden || (a.clip && /sit|sleep|lie/.test(a.clip));
  const free = (x, z) => { const q = city.solve(x, z, .28, p.y, p.y + 1.7); return hypot(q.x - x, q.z - z) < .04; };
  // a clear place off to one side of the path, the nearer side first
  function place(a, lx, lz) {
    for (const s of [sign(lx) || 1, -(sign(lx) || 1)]) for (const [w, dz] of [[SIDE, 0], [SIDE + .8, 0], [SIDE, 1.2], [SIDE, -1.2], [SIDE + 1.8, 0]]) { const [x, z] = toWorld(p, s * w, lz + dz); if (free(x, z)) return { x, z, t: 0 }; }
    return null;
  }
  return {
    // dir = +1 rolling or about to roll forward, -1 backwards; reach = how far ahead to clear, 0 = nothing to do
    update(dt, dir, reach) {
      if ((t -= dt) <= 0) { t = .25; if (reach > 0) gather(); }
      if (reach > 0) for (const list of [persons, others()]) for (const a of list) {
        if (move.has(a) || abs(a.x - p.x) > 16 || abs(a.z - p.z) > 16 || sitting(a)) continue;
        const [lx, lz] = toLocal(p, a.x, a.z), f = lz * dir; if (abs(lx) > HALF || f < -.5 || f > BODY.hz + reach) continue;
        const to = place(a, lx, lz); if (to) move.set(a, to);
      }
    },
    // after the crowd has had its turn
    carry(dt) {
      for (const [a, to] of move) {
        const dx = to.x - a.x, dz = to.z - a.z, d = hypot(dx, dz); to.t += dt;
        const k = min(d, SPEED * dt); if (d > .01) { a.x += dx / d * k; a.z += dz / d * k; }
        if (a.role) { if (d > .25 && to.t < 2.5) { a.home = { x: to.x, z: to.z, yaw: a.yaw }; if (a.state !== 'aside') { a.state = 'aside'; a.t = 0; a.seat = null; } a.yaw = atan2(dx, dz); } }
        if (d < .12 || to.t > 2.5) { if (a.role && a.state === 'aside') { a.home = { x: a.x, z: a.z, yaw: a.yaw }; a.state = a.role === 'customer' ? 'stand' : a.role; if (a.role === 'walk') a.e = null; a.t = 0; a.tn = 5; } move.delete(a); }
      }
    },
    get moving() { return move.size; },
  };
}
