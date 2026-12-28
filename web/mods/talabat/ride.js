// How the delivery bike moves: plain arithmetic. +z forward, D turns the yaw down, a left turn leans the top towards +x (roll < 0).
// world = { solve(x, z, r, y0, y1) -> {x, z} pushed out of anything solid, floor(x, z, y) -> height }
const { sin, cos, tan, atan, abs, sign, min, max, hypot, exp } = Math;
export const WB = 1.29, CIRCLES = [.62, 0, -.66], RAD = .36, TOP = 17;
export const makeState = (x, z, yaw, y = 0) => ({ x, y, z, yaw, vx: 0, vz: 0, w: 0, steer: 0, vf: 0, al: 0, roll: 0, pitch: 0, sus: 0, sv: 0, spin: 0, brake: false, stuck: 0, parked: false });
const to = (v, t, d) => v + max(-d, min(d, t - v));

// input = { gas: -1..1, turn: -1..1 (D = +1), hand: bool }. Returns the hardest knock of this step or null.
export function ride(p, dt, input, world) {
  const s = sin(p.yaw), c = cos(p.yaw), ox = p.x, oz = p.z;
  let vf = p.vx * s + p.vz * c, vl = p.vx * c - p.vz * s; const vf0 = vf, gas = input.gas;
  if (gas > 0) vf += (vf < -.2 ? 9 : 6.4 * max(0, 1 - vf / TOP)) * gas * dt;
  else if (gas < 0) vf += (vf > .3 ? 10 : 2.2 * max(0, 1 + vf / 2.4)) * gas * dt;
  vf = to(vf, 0, (.3 + .0022 * vf * vf + (gas ? 0 : .7) + (input.hand ? 7 : 0)) * dt * (gas && !input.hand ? .3 : 1));
  p.brake = input.hand || gas < 0 && vf > .3;
  vl *= exp(-(input.hand && abs(vf) > 4 ? 3 : 11) * dt);
  p.steer = to(p.steer, -input.turn * .62 / (1 + abs(vf) / 5.5), (input.turn ? 2 : 3.4) * dt);
  let want = vf * tan(p.steer) / WB; const grip = 7.6 / max(1.2, abs(vf)); want = max(-grip, min(grip, want));
  // held against something: he paddles it round with his feet
  if (p.stuck > .35) want = -(input.turn || (gas ? .8 : 0)) * 1.7;
  p.w += (want - p.w) * min(1, dt * 9);
  p.vx = vf * s + vl * c; p.vz = vf * c - vl * s;
  p.yaw += p.w * dt; p.x += p.vx * dt; p.z += p.vz * dt;
  p.al += (vf * p.w - p.al) * min(1, dt * 7);
  let knock = null;
  for (let it = 0; it < 3; it++) { let moved = false;
    for (const off of CIRCLES) {
      const cx = p.x + sin(p.yaw) * off, cz = p.z + cos(p.yaw) * off, q = world.solve(cx, cz, RAD, p.y, p.y + 1.6), dx = q.x - cx, dz = q.z - cz, d = hypot(dx, dz);
      if (d < 1e-4) continue; moved = true; const nx = dx / d, nz = dz / d; p.x += dx; p.z += dz;
      const rx = sin(p.yaw) * off, rz = cos(p.yaw) * off, vn = (p.vx + p.w * rz) * nx + (p.vz - p.w * rx) * nz;
      if (vn >= 0) continue;
      p.vx -= nx * vn * 1.15; p.vz -= nz * vn * 1.15; p.w += (rz * nx - rx * nz) * -vn * .55; p.vx *= .99; p.vz *= .99;
      if (!knock || -vn > knock.v) knock = { v: -vn, nx, nz };
    }
    if (!moved) break;
  }
  // the road under the two wheels: kerbs, ramps, the bridge; never off into the river
  const hf = world.floor(p.x + sin(p.yaw) * .65, p.z + cos(p.yaw) * .65, p.y + .3), hb = world.floor(p.x - sin(p.yaw) * .65, p.z - cos(p.yaw) * .65, p.y + .3);
  if (min(hf, hb) < p.y - 1.5) { p.x = ox; p.z = oz; p.vx = p.vz = 0; }
  else { const y = (hf + hb) / 2, was = p.y; p.y += (y - p.y) * min(1, dt * 16); p.sv -= (p.y - was) * 5; p.pitch += (atan((hb - hf) / WB) - p.pitch) * min(1, dt * 10); }
  p.vf = p.vx * sin(p.yaw) + p.vz * cos(p.yaw);
  // suspension: a damped spring, pushed by bumps, braking and pulling away, with the shiver of a single cylinder
  p.sv += (-p.sus * 130 - p.sv * 13 - abs(p.vf - vf0) / dt * .012) * dt; p.sus = max(-.05, min(.04, p.sus + p.sv * dt));
  p.roll += (-atan(p.al / 9.8) * .95 - p.roll) * min(1, dt * 8);
  p.spin += p.vf * dt / .292;
  p.stuck = gas && abs(p.vf) < .4 && !input.hand ? p.stuck + dt : 0;
  return knock;
}
