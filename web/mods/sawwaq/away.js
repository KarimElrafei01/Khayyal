// The van and the lane when he gets out. If the kerb beside it is really free it pulls in first; if not, he gets out
// where he is and it drives itself home as soon as he has walked away, in plain sight if need be, never vanishing there.
import { BODY, toLocal } from './drive.js';
import { route as wayTo, roadAt } from './nav.js';
const T = `../../${globalThis.KH_TOWN}`;
const { ROADS } = await import(`${T}/plan.js`);
const { abs, hypot, min, max, sin, cos, sign, atan2, PI } = Math;
const HOMEWARD = { road: roadAt(-4.9, 112).id, s: 112, dir: 1 };
const wrap = a => atan2(sin(a), cos(a));

export function makeAway({ city, cars, p, people, st, put }) {
  // the road he is standing in the lanes of (not merely beside its kerb), or null
  function lane() {
    for (const r of ROADS) {
      const z = r.axis === 'z', s = z ? p.z : p.x, lat = (z ? p.x : p.z) - r.c;
      if (s > r.a && s < r.b && abs(lat) < r.road - 1.7 && (r.elev ? p.y > 2 : p.y < 1.5)) return { r, z, s, lat };
    }
    return null;
  }
  const crossing = (r, s) => ROADS.some(o => o !== r && !o.elev && o.axis !== r.axis && r.c >= o.a - 1 && r.c <= o.b + 1 && abs(s - o.c) < o.road + .6);
  const someone = (x, z, yaw) => people().some(list => list.some(a => { if (a.gone || a.inside || abs(a.x - x) > 5 || abs(a.z - z) > 5) return false; const [lx, lz] = toLocal({ x, z, yaw }, a.x, a.z); return abs(lx) < BODY.hx + .6 && abs(lz) < BODY.hz + .7; }));
  const clear = (x, z, yaw) => BODY.circles.every(off => { const cx = x + sin(yaw) * off, cz = z + cos(yaw) * off, q = city.solve(cx, cz, .95, p.y + .2, p.y + 1.9); return hypot(q.x - cx, q.z - cz) < .03; }) && !someone(x, z, yaw);

  // a two-second move to the kerb, or null if anything at all is in the way of it
  function plan() {
    const L = lane(); if (!L || L.r.elev) return null;
    const { r, z, s, lat } = L, f = z ? cos(p.yaw) : sin(p.yaw); if (abs(f) < .77) return null;
    const dir = sign(f), yaw1 = z ? (dir > 0 ? 0 : PI) : dir * PI / 2, side = abs(lat) > .5 ? sign(lat) : (z ? -dir : dir), lat1 = side * (r.road - 1.15), s1 = s + dir * 5;
    for (let k = -2; k <= 2; k++) if (crossing(r, s1 + k * BODY.hz / 2)) return null;
    const at = u => { const e = u * u * (3 - 2 * u), along = s + (s1 - s) * u, across = r.c + lat + (lat1 - lat) * e, slope = (lat1 - lat) * 6 * u * (1 - u) / (s1 - s); const x = z ? across : along, zz = z ? along : across;
      return { x, z: zz, yaw: u >= 1 ? yaw1 : yaw1 + wrap(atan2(z ? slope * dir : dir, z ? dir : slope * dir) - yaw1) }; };
    for (let u = .2; u <= 1.001; u += .1) { const q = at(u); if (!clear(q.x, q.z, q.yaw)) return null; }
    return { at, t: 0, dur: 2 };
  }
  function follow(pl, dt) {
    pl.t += dt; const u = min(1, pl.t / pl.dur), q = pl.at(u), x0 = p.x, z0 = p.z; p.x = q.x; p.z = q.z; p.yaw = q.yaw; p.vx = (p.x - x0) / dt; p.vz = (p.z - z0) / dt; p.vf = hypot(p.vx, p.vz); p.steer = 0;
    return u >= 1;
  }

  let gone = null;
  function start() { gone = lane() ? { pts: null, len: null, s: 0, v: 0 } : null; }
  function way() {
    const L = lane();
    if (L && !L.r.elev) { const w = wayTo(p.x, p.z, p.yaw, HOMEWARD); if (w) return w.pts.slice(0, -1); }   // (the last point runs past the place)
    if (!L) return null;                                               // up on the flyover: straight on until out of sight
    const dir = sign(L.z ? cos(p.yaw) : sin(p.yaw)) || 1, end = dir > 0 ? L.r.b - 4 : L.r.a + 4;
    return [{ x: p.x, z: p.z }, L.z ? { x: p.x, z: end } : { x: end, z: p.z }];
  }
  // a rail from where it stands: a soft curve onto the first point of the way that lies well ahead of its nose
  function rail(w) {
    const fx = sin(p.yaw), fz = cos(p.yaw);
    w = w.flatMap((a, i) => { const b = w[i + 1]; if (!b) return [a]; const n = max(1, Math.ceil(hypot(b.x - a.x, b.z - a.z) / 2)); return Array.from({ length: n }, (_, k) => ({ x: a.x + (b.x - a.x) * k / n, z: a.z + (b.z - a.z) * k / n })); });
    let j = w.findIndex((q, i) => i > 0 && (q.x - p.x) * fx + (q.z - p.z) * fz > 2 && hypot(q.x - p.x, q.z - p.z) > 8);
    if (j < 0) j = w.length - 1;
    const q = w[j], d = min(6, hypot(q.x - p.x, q.z - p.z) * .6), c = { x: p.x + fx * d, z: p.z + fz * d }, P = [];
    for (let k = 0; k <= 10; k++) { const u = k / 10, v = 1 - u; P.push({ x: v * v * p.x + 2 * u * v * c.x + u * u * q.x, z: v * v * p.z + 2 * u * v * c.z + u * u * q.z }); }
    P.push(...w.slice(j + 1));
    const len = [0]; for (let i = 1; i < P.length; i++) len.push(len[i - 1] + hypot(P[i].x - P[i - 1].x, P[i].z - P[i - 1].z));
    return { P, len };
  }
  const point = s => { const { pts: P, len } = gone; let i = 1; while (i < P.length - 1 && len[i] < s) i++; const u = max(0, min(1, (s - len[i - 1]) / (len[i] - len[i - 1] || 1))); return { x: P[i - 1].x + (P[i].x - P[i - 1].x) * u, z: P[i - 1].z + (P[i].z - P[i - 1].z) * u, yaw: atan2(P[i].x - P[i - 1].x, P[i].z - P[i - 1].z) }; };
  // true while it is on its way
  function step(dt) {
    if (!gone) return false;
    if (!gone.pts) { if (hypot(st.x - p.x, st.z - p.z) < 15) return false; const w = way(); if (!w) { gone = null; return false; } const R = rail(w); gone.pts = R.P; gone.len = R.len; }
    const total = gone.len[gone.len.length - 1], left = total - gone.s;
    let block = false;
    for (let a = 3.2; a <= 4.4 + gone.v * gone.v / 6 && a < left + 2.4 && !block; a += 1.2) { const { x, z, yaw } = point(gone.s + a);
      block = someone(x, z, yaw) || (hypot(st.x - x, st.z - z) < 1.8 && abs(st.base - p.y) < 2) || cars.dynamic.some(c => c.h && abs(c.x - x) < 4 && abs(c.z - z) < 4 && abs((c.y || 0) - p.y) < 2 && (() => { const [lx, lz] = toLocal(c, x, z); return abs(lx) < c.hx + .7 && abs(lz) < c.hz + .5; })()); }
    const bend = abs(wrap(point(gone.s + 6).yaw - p.yaw)), top = block ? 0 : min(bend > .25 ? 3 : 6, .8 + left * .5);
    gone.v += max(-9 * dt, min(1.6 * dt, top - gone.v)); gone.s = min(total, gone.s + gone.v * dt);
    const q = point(gone.s), x0 = p.x, z0 = p.z; p.x = q.x; p.z = q.z; p.yaw += wrap(point(gone.s + 1.6).yaw - p.yaw) * min(1, dt * 5);
    p.vx = (p.x - x0) / (dt || 1); p.vz = (p.z - z0) / (dt || 1); p.vf = gone.v; p.steer = 0;
    p.y += (city.floor(p.x, p.z, p.y + .5) - p.y) * min(1, dt * 14); put();
    if (total - gone.s < .2) { gone = null; p.vx = p.vz = p.vf = 0; return false; }
    return true;
  }
  return { lane, plan, follow, start, step, stop() { gone = null; }, get on() { return !!gone?.pts; }, get waiting() { return !!gone && !gone.pts; } };
}
