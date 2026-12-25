// How the station's vans drive: paths of a rear axle (straights and arcs, forward or reverse), and the lanes they use. No three.js (tested in node).
// the town files of the city in use (game.js sets KH_TOWN before the mods load; node tests have none)
const T = `../../${globalThis.KH_TOWN || 'town'}`;
const { BAYS, MQ } = await import(`${T}/plan.js`);
const { sin, cos, PI, hypot, max, min, abs, atan2 } = Math, STEP = .1;
// what each body needs: half width, half length, how far the centre sits ahead of the rear axle, sliding door (centre z, half width), floor height
export const SPEC = {
  microbus: { hx: .85, hz: 2.37, off: 1.02, h: 1.98, door: .28, floor: .45, seat: .58, ride: 11 },
  highvan: { hx: .95, hz: 2.75, off: 1.45, h: 2.29, door: .22, floor: .55, seat: .94, ride: 13 },
  minivan: { hx: .72, hz: 1.74, off: .9, h: 1.9, door: .08, floor: .48, seat: .77, ride: 6 },
  longvan: { hx: 1.02, hz: 2.74, off: 1.4, h: 2.14, door: .02, floor: .56, seat: 1.05, ride: 12 },
  minibus: { hx: 1.06, hz: 3.61, off: 1.7, h: 2.72, door: 2.6, floor: .7, seat: 1.36, ride: 14 },
};
// which van stands in which bay: the plan's mix, but only the minibus at the west end (two more would leave no room to back in beside them)
export const typeOf = bay => bay === 22 ? 'highvan' : bay === 23 ? 'longvan' : BAYS[bay].id;
// world <-> van frame: +z of the van is its nose, +x its left (the driver's side), the passengers' door is on -x
export const toWorld = (v, lx, lz) => [v.x + cos(v.yaw) * lx + sin(v.yaw) * lz, v.z - sin(v.yaw) * lx + cos(v.yaw) * lz];
export const toLocal = (v, x, z) => { const dx = x - v.x, dz = z - v.z, s = sin(v.yaw), c = cos(v.yaw); return [dx * c - dz * s, dx * s + dz * c]; };

// a turtle that drives the rear axle: line(length, gear), arc(radius, newYaw, gear)
class Turtle {
  constructor(x, z, yaw, off) { this.x = x; this.z = z; this.yaw = yaw; this.off = off; this.p = []; this.s = 0; this.put(1); }
  put(g) { this.p.push({ x: this.x + sin(this.yaw) * this.off, z: this.z + cos(this.yaw) * this.off, yaw: this.yaw, g, s: this.s }); }
  go(d, k, g) { const n = max(1, Math.ceil(d / STEP)), q = d / n; for (let i = 0; i < n; i++) { const m = this.yaw + k * q / 2; this.x += sin(m) * g * q; this.z += cos(m) * g * q; this.yaw += k * q; this.s += q; this.put(g); } return this; }
  line(d, g = 1) { return d > 1e-3 ? this.go(d, 0, g) : this; }
  arc(r, yaw, g = 1) { let t = atan2(sin(yaw - this.yaw), cos(yaw - this.yaw)); return this.go(abs(t) * r, t / (abs(t) * r), g); }
}
const reversed = (p, g) => { const L = p[p.length - 1].s, out = []; for (let i = p.length - 1; i >= 0; i--) out.push({ ...p[i], s: L - p[i].s, g }); return out; };
const join = (...paths) => { const out = []; let s0 = 0; for (const p of paths) { for (let i = out.length ? 1 : 0; i < p.length; i++) out.push({ ...p[i], s: s0 + p[i].s }); s0 = out[out.length - 1].s; } return out; };

export const R = 3.8, TURN = 5;
// lane A: the aisle between rows A and B, one way west. lane C: the aisle before row C, one way east.
export const LANE = { west: { z: 104.7, dir: -1, yaw: -PI / 2 }, east: { z: 120.7, dir: 1, yaw: PI / 2 } };
export const laneOf = bay => BAYS[bay].row === 'C' ? LANE.east : LANE.west;
export const bayPose = (bay, type) => { const b = BAYS[bay]; return { x: b.x, z: b.z, yaw: b.row === 'A' ? b.yaw : b.yaw }; };
// backing into a bay: from the point of the aisle just past it, a quarter circle and straight in. Also used backwards to drive out.
function backIn(bay, type) {
  const b = BAYS[bay], S = SPEC[type], L = laneOf(bay), yaw = b.row === 'A' ? 0 : PI, nose = cos(yaw);
  const ax = b.x, az = b.z - nose * S.off, t = new Turtle(b.x + L.dir * R, L.z, L.yaw, S.off);
  t.arc(R, yaw, -1); t.line(abs((L.z - nose * R) - az), -1);
  // the row's little slant and jitter: ease the last metre and a half onto the exact parking pose
  const P = t.p, end = t.s, dx = b.x - P[P.length - 1].x, dz = b.z - P[P.length - 1].z, dy = atan2(sin(b.yaw - yaw), cos(b.yaw - yaw));
  for (const q of P) { const k = max(0, min(1, (q.s - (end - 2)) / 2)), e = k * k * (3 - 2 * k); q.x += dx * e; q.z += dz * e; q.yaw += dy * e; }
  return P;
}
// where the van stands (centre) when it starts to back in / has driven out
export const aisleX = (bay, type) => BAYS[bay].x + laneOf(bay).dir * (R + 0);
const straight = (x0, x1, z, type) => { const dir = x1 > x0 ? 1 : -1, t = new Turtle(x0 - dir * SPEC[type].off, z, dir * PI / 2, SPEC[type].off); t.line(abs(x1 - x0)); return t.p; };

export const ROAD = { main: -1.8, garden: -64.3 };
// from the street into a bay. z0: where on the road it appears
export function arrive(bay, type, z0) {
  const L = laneOf(bay), S = SPEC[type], sx = BAYS[bay].x + L.dir * R;
  let t;
  if (L === LANE.west) { t = new Turtle(ROAD.main, z0 - S.off, 0, S.off); t.line(L.z - TURN - (z0)); t.arc(TURN, -PI / 2); }
  else { t = new Turtle(ROAD.garden, z0 + S.off, PI, S.off); t.line(z0 - (L.z + TURN)); t.arc(TURN, PI / 2); }
  // along the aisle until the axle is at the start of the backing curve
  t.line(max(0, (sx - t.x) * L.dir));
  return join(t.p, backIn(bay, type));
}
// out of a bay to the street, up to the far end of the road leg
export function depart(bay, type, z1) {
  const L = laneOf(bay), S = SPEC[type], out = reversed(backIn(bay, type), 1), last = out[out.length - 1];
  const t = new Turtle(last.x - sin(last.yaw) * S.off, L.z, L.yaw, S.off);
  if (L === LANE.west) { t.line(max(0, t.x - (ROAD.garden + TURN))); t.arc(TURN, -PI); t.line(max(1, t.z - z1)); }
  else { t.line(max(0, (ROAD.main - TURN) - t.x)); t.arc(TURN, 0); t.line(max(1, z1 - t.z)); }
  return join(out, t.p);
}
// from a waiting bay up to the loading bay further along the lane
export function shift(from, to, type) {
  const L = laneOf(from), out = reversed(backIn(from, type), 1), last = out[out.length - 1], S = SPEC[type];
  const ax = last.x - sin(last.yaw) * S.off, sx = BAYS[to].x + L.dir * R, t = new Turtle(ax, L.z, L.yaw, S.off);
  t.line(max(0, (sx - ax) * L.dir));
  return join(out, t.p, backIn(to, type));
}
export const canShift = (from, to) => { const a = BAYS[from], b = BAYS[to], L = laneOf(from); return a.row === b.row && (a.x - b.x) * -L.dir > .5; };

export function poseAt(path, s, hint = 0) {
  let i = max(0, min(hint, path.length - 2)); while (i > 0 && path[i].s > s) i--; while (i < path.length - 2 && path[i + 1].s < s) i++;
  const a = path[i], b = path[i + 1] || a, k = b.s > a.s ? max(0, min(1, (s - a.s) / (b.s - a.s))) : 0;
  return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k, yaw: a.yaw + atan2(sin(b.yaw - a.yaw), cos(b.yaw - a.yaw)) * k, g: b.g, i };
}
// is (x, z) inside the van standing at pose v, grown by m
export const inVan = (v, type, x, z, m = 0) => { const S = SPEC[type], dx = x - v.x, dz = z - v.z; if (dx * dx + dz * dz > 42) return false; const s = sin(v.yaw), c = cos(v.yaw); return abs(dx * c - dz * s) < S.hx + m && abs(dx * s + dz * c) < S.hz + m; };
// do two standing vans touch (separating axes)
export function overlap(a, ta, b, tb, m = 0) {
  const A = SPEC[ta], B = SPEC[tb], dx = b.x - a.x, dz = b.z - a.z; if (dx * dx + dz * dz > 80) return false;
  const ax = [cos(a.yaw), -sin(a.yaw)], az = [sin(a.yaw), cos(a.yaw)], bx = [cos(b.yaw), -sin(b.yaw)], bz = [sin(b.yaw), cos(b.yaw)];
  for (const n of [ax, az, bx, bz]) { const d = abs(dx * n[0] + dz * n[1]), ra = (A.hx + m) * abs(ax[0] * n[0] + ax[1] * n[1]) + (A.hz + m) * abs(az[0] * n[0] + az[1] * n[1]), rb = B.hx * abs(bx[0] * n[0] + bx[1] * n[1]) + B.hz * abs(bz[0] * n[0] + bz[1] * n[1]); if (d > ra + rb) return false; }
  return true;
}
