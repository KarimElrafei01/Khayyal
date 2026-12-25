// The weight of a loaded microbus: pure arithmetic, no three.js, so node can test it. +z forward, +x (local) to the left.
// world = { solve(x, z, r, y0, y1) -> {x, z} pushed out of anything solid, floor(x, z, y) -> height }
const { sin, cos, tan, atan2, atan, abs, sign, min, max, hypot, exp } = Math;
export const BODY = { hx: .9, hz: 2.4, wb: 2.75, circles: [1.5, 0, -1.5], r: .93 };
export const toWorld = (p, lx, lz) => [p.x + cos(p.yaw) * lx + sin(p.yaw) * lz, p.z - sin(p.yaw) * lx + cos(p.yaw) * lz];
export const toLocal = (p, x, z) => { const dx = x - p.x, dz = z - p.z, s = sin(p.yaw), c = cos(p.yaw); return [dx * c - dz * s, dx * s + dz * c]; };
export const makeState = (x, z, yaw, y = 0) => ({ x, y, z, yaw, vx: 0, vz: 0, w: 0, steer: 0, vf: 0, ax: 0, al: 0, pitch: 0, roll: 0, slip: 0, stuck: 0 });
const to = (v, t, d) => v + max(-d, min(d, t - v));

// input = { gas: -1..1 (W/S), turn: -1..1 (D = +1), hand: bool }. Returns the hardest knock of this step or null.
export function drive(p, dt, input, world) {
  const s = sin(p.yaw), c = cos(p.yaw);
  let vf = p.vx * s + p.vz * c, vl = p.vx * c - p.vz * s; const vf0 = vf;
  const gas = input.gas;
  if (gas > 0) vf += (vf < -.3 ? 8 : 3.9 * max(0, 1 - vf / 19)) * gas * dt;
  else if (gas < 0) vf += (vf > .3 ? 8 : 2.8 * max(0, 1 + vf / 5)) * gas * dt;
  vf = to(vf, 0, (.32 + .0017 * vf * vf + (gas ? 0 : .35) + (input.hand ? 4.6 : 0)) * dt * (gas && !input.hand ? .3 : 1));
  vl *= exp(-(input.hand && abs(vf) > 3 ? 1.5 : 8.5) * dt);
  const lock = .64 / (1 + abs(vf) / 10);
  p.steer = to(p.steer, -input.turn * lock, (input.turn ? 1.5 : 2.4) * dt);
  const want = vf * tan(p.steer) / BODY.wb * (input.hand && abs(vf) > 3 ? 1.75 : 1);
  p.w += (want - p.w) * min(1, dt * (input.hand ? 3 : 7));
  p.vx = vf * s + vl * c; p.vz = vf * c - vl * s;
  p.yaw += p.w * dt; p.x += p.vx * dt; p.z += p.vz * dt;
  p.ax += ((vf - vf0) / dt - p.ax) * min(1, dt * 6); p.al += (vf * p.w - p.al) * min(1, dt * 6); p.slip = abs(vl);
  // ---- solid things: three circles along the body are pushed out, the speed into the thing is lost and turns the van
  let knock = null;
  for (let it = 0; it < 3; it++) { let moved = false;
    for (const off of BODY.circles) {
      const [cx, cz] = toWorld(p, 0, off), q = world.solve(cx, cz, BODY.r, p.y, p.y + 1.9), dx = q.x - cx, dz = q.z - cz, d = hypot(dx, dz);
      if (d < 1e-4) continue; moved = true; const nx = dx / d, nz = dz / d; p.x += dx; p.z += dz;
      // speed of this circle into the thing (the turn counts too)
      const rx = sin(p.yaw) * off, rz = cos(p.yaw) * off, pvx = p.vx + p.w * rz, pvz = p.vz - p.w * rx, vn = pvx * nx + pvz * nz;
      if (vn >= 0) continue;
      const arm = rz * nx - rx * nz, j = -vn * 1.12 / (1 + arm * arm / 2.6);
      p.vx += nx * j; p.vz += nz * j; p.w += arm * j / 2.6; p.vx *= .995; p.vz *= .995;
      if (!knock || -vn > knock.v) knock = { v: -vn, lx: 0, lz: off, nx, nz };
    }
    if (!moved) break;
  }
  if (knock) { const c2 = cos(p.yaw), s2 = sin(p.yaw), lnx = knock.nx * c2 - knock.nz * s2, lnz = knock.nx * s2 + knock.nz * c2;   // the thing's push, seen from the van
    knock.nx = lnx; knock.nz = lnz; if (abs(lnx) > abs(lnz) * .8) knock.lx = -sign(lnx) * BODY.hx; else { knock.lx = .45 * (lnz > 0 ? 1 : -1) * 0; knock.lz = -sign(lnz) * BODY.hz; } }
  // ---- the road under the wheels: kerbs, ramps, the bridge
  const h = [[.75, 1.4], [-.75, 1.4], [.75, -1.4], [-.75, -1.4]].map(([lx, lz]) => { const [x, z] = toWorld(p, lx, lz); return world.floor(x, z, p.y + .25); });
  const y = (h[0] + h[1] + h[2] + h[3]) / 4, k = min(1, dt * 14);
  p.y += (y - p.y) * k;
  p.pitch += (atan((h[2] + h[3] - h[0] - h[1]) / 2 / 2.8) - p.ax * .0045 - p.pitch) * min(1, dt * 7);
  p.roll += (atan((h[0] + h[2] - h[1] - h[3]) / 2 / 1.5) + max(-.07, min(.07, p.al * .007)) - p.roll) * min(1, dt * 7);
  p.vf = p.vx * sin(p.yaw) + p.vz * cos(p.yaw);
  p.stuck = gas && abs(p.vf) < .25 && !input.hand ? p.stuck + dt : 0;
  return knock;
}

// the nearest free place in a lane of a road: where X puts the van back
export function roadPose(p, ROADS, deckY, deckAt, free) {
  const list = [];
  for (const r of ROADS) {
    const lane = r.id === 'newc' ? 1.9 : r.elev ? 2.8 : r.lane ?? 1.8;
    for (const dir of [1, -1]) {
      const lat = r.c + (r.axis === 'z' ? -dir : dir) * lane, v0 = r.axis === 'z' ? p.z : p.x;
      for (let k = 0; k <= 8; k++) for (const sgn of k ? [1, -1] : [1]) {
        const v = max(r.a + 9, min(r.b - 9, v0 + sgn * k * 3)), x = r.axis === 'z' ? lat : v, z = r.axis === 'z' ? v : lat, y = r.elev ? deckY(x) : 0;
        list.push({ x, z, y, yaw: r.axis === 'z' ? (dir > 0 ? 0 : Math.PI) : dir * Math.PI / 2, d: hypot(x - p.x, z - p.z) + abs(y - p.y) * 4 + k * .01 });
      }
    }
  }
  list.sort((a, b) => a.d - b.d);
  return list.find(free) || list[0];
}
