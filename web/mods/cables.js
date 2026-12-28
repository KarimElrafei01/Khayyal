// Light cables from the wrists: hold E to swing, tap R to zip to a ledge or to yank an opponent in.
import { makeWorld } from './cables/world.js';
import { makeFx, makeSound } from './cables/fx.js';
import { makeTests } from './cables/tests.js';

export async function init(ctx) {
  const { THREE, S, cam, st, city, hero, rig, actor, body, crew, custom, view, FOV, keys, go, snd, puff, pose, blend, mix, ss, cl } = ctx;
  const world = makeWorld(city, st), fx = makeFx(S, cam), sound = makeSound(st, cam); ctx.cableColor = fx.color; ctx.cableWorld = world;
  const V3 = THREE.Vector3, Y = new V3(0, 1, 0), { sin, cos, atan2, hypot, abs, min, max, exp, PI } = Math;
  const G = 25, BODY = 1.2; // swing gravity; the point of him the rope holds (metres above his feet)
  const floorAt = (x, z, y) => city ? city.floor(x, z, y) : 0;
  const py = () => st.base + st.y, speed = () => hypot(st.vx, st.vz);
  const wrap = a => atan2(sin(a), cos(a));

  // ---- poses
  const Pz = {
    shoot: pose({ pp: .10, sp: -.06, np: -.12, Lfz: -.10, Lfl: .16, Lfp: .7, Rfz: -.36, Rfl: .30, Rfp: 1.0, ux: .55, uy: -.65, uz: -.45, lx: .4, ly: -.75, lz: -.3, c: .6 }),
    dive: pose({ pp: -.04, sp: -.18, np: -.10, Lfz: -.26, Lfl: .20, Lfp: 1.0, Rfz: -.55, Rfl: .46, Rfp: 1.15, ux: .65, uy: -.45, uz: -.65, lx: .5, ly: -.45, lz: -.6, c: .5 }),
    bottom: pose({ pp: .08, sp: .10, np: -.10, Lfz: .12, Lfl: .26, Lfp: .5, Rfz: -.30, Rfl: .50, Rfp: 1.0, ux: .95, uy: -.25, uz: -.15, lx: .8, ly: .05, lz: .25, c: .5 }),
    up: pose({ pp: -.20, sp: .34, np: .15, Lfz: .48, Lfl: .55, Lfp: .15, Rfz: .24, Rfl: .34, Rfp: .6, ux: .80, uy: .10, uz: .30, lx: .35, ly: .55, lz: .65, c: .6 }),
    fling: pose({ pp: -.24, sp: -.18, sy: .18, np: -.12, Lfz: .38, Lfl: .40, Lfp: .2, Rfz: -.46, Rfl: .32, Rfp: 1.1, Lux: 1, Luy: .30, Luz: -.25, Llx: .9, Lly: .55, Llz: 0, Rux: .75, Ruy: .65, Ruz: -.1, Rlx: .65, Rly: .75, Rlz: .15, c: .25 }),
    zip: pose({ pp: .08, sp: -.05, np: -.22, Lfz: -.24, Lfl: .18, Lfp: 1.0, Rfz: -.46, Rfl: .40, Rfp: 1.15, ux: .38, uy: -.80, uz: -.48, lx: .22, ly: -.90, lz: -.38, c: .8 }),
    perch: pose({ h: .98, pp: .10, sp: .24, np: -.15, Lfz: .40, Lfl: .42, Lfp: -.15, Rfz: .14, Rfl: .26, Rfp: .2, ux: .85, uy: -.25, uz: .25, lx: .5, ly: .2, lz: .7, c: .4 }),
    yank: pose({ h: .90, py: -.34, sy: -.26, sp: -.14, np: -.02, ny: .5, Lfx: .16, Lfz: .34, Rfx: .18, Rfz: -.34, Rfy: .6, ux: .40, uy: -.75, uz: -.55, lx: -.12, ly: .25, lz: 1, c: 1 })
  };
  const q1 = new THREE.Quaternion(), dirT = new V3();
  // point one arm at a place in the world, whatever way the body is tilted
  function aim(p, side, to, w, an = 0, roll = 0) {
    const k = side === 'L' ? 1 : -1;
    dirT.set(to.x - st.x, to.y - (py() + 1.45), to.z - st.z).normalize().applyAxisAngle(Y, -st.yaw).applyQuaternion(q1.setFromEuler(new THREE.Euler(an, 0, roll, 'XYZ')).invert()).applyQuaternion(q1.setFromEuler(new THREE.Euler(p.pp + p.sp, p.py + p.sy, p.pr + p.sr, 'YXZ')).invert());
    const o = { ...p }; for (const n of ['u', 'l']) { o[side + n + 'x'] = mix(p[side + n + 'x'], dirT.x * k, w); o[side + n + 'y'] = mix(p[side + n + 'y'], dirT.y, w); o[side + n + 'z'] = mix(p[side + n + 'z'], dirT.z, w); }
    o[side + 'ik'] = p[side + 'ik'] * (1 - w); o[side + 'c'] = mix(p[side + 'c'], 1, w); return o;
  }

  // ---- cables
  const lines = [], handAt = (side, out) => hero.bone['finger3-1.' + side].getWorldPosition(out);
  const shoot = (kind, side, to, o = {}) => { const l = { kind, side, to: new V3(to.x, to.y, to.z), t: 0, cut: -1, from: new V3(), ...o }; lines.unshift(l); lines.length = min(lines.length, 3); return l; };
  const cut = l => { if (l && l.cut < 0) { l.cut = 0; handAt(l.side, l.from); } };
  const cutAll = () => lines.forEach(cut);

  // ---- state
  const C = { held: false, again: 0, line: null, inp: { il: 0, wx: 0, wz: 0 }, mom: null, pre: [0, 0], sw: null, zip: null, yank: null, fling: 9, arm: null, res: { an: 0, roll: 0, c: .98 }, mark: { swing: null, zip: null, t: 0 }, lastSide: 0, stat: { swings: 0, misses: 0, zips: 0, yanks: 0 } };
  const heading = () => {
    const i = C.inp; let x, z; if (i.il > .1) { x = i.wx; z = i.wz; } else if (speed() > 2) { x = st.vx; z = st.vz; } else { x = sin(st.yaw); z = cos(st.yaw); }
    if (i.il <= .1) { const h = atan2(x, z), q = Math.round(h / (PI / 2)) * (PI / 2); if (abs(wrap(q - h)) < .45) { x = sin(q); z = cos(q); } }
    const l = hypot(x, z) || 1; return [x / l, z / l];
  };

  // ---- the anchor he would use: ahead, well above, in plain sight, preferably on the other side from the last one
  function findAnchor(f = heading()) {
    if (!city) return null;
    const px = st.x, pz = st.z, qy = py() + BODY, list = [];
    world.anchors.near(px + f[0] * 14, pz + f[1] * 14, 22, a => {
      const dx = a.x - px, dz = a.z - pz, ahead = dx * f[0] + dz * f[1], side = dz * f[0] - dx * f[1], up = a.y - qy, lamp = a.kind === 'lamp';
      if (ahead < 2.5 || ahead > 28 || abs(side) > 16 || up < (lamp ? 2.4 : 4.5)) return;
      const d = hypot(dx, up, dz); if (d > 34) return;
      const P = city.PLAY; if (a.x + f[0] * 4 > P.x1 + 14 || a.x + f[0] * 4 < P.x0 - 14 || a.z + f[1] * 4 > P.z1 + 6 || a.z + f[1] * 4 < P.z0 - 6) return; // no swinging out of the playing area
      let score = -(abs(ahead - 16) * .55 + abs(up - 11) * .7 + abs(side) * .12); if (lamp) score -= 9; if (C.lastSide && side * C.lastSide < 0) score += 2.5;
      list.push({ a, score, ahead, side, up });
    });
    list.sort((p, q) => q.score - p.score);
    for (let i = 0; i < min(list.length, 14); i++) { const a = list[i].a, k = a.kind === 'lamp' ? .9 : .965; if (city.ray(px, qy, pz, mix(px, a.x, k), mix(qy, a.y, k), mix(pz, a.z, k), .02) > .995) return list[i]; }
    return null;
  }

  // ---- swing
  const busy = () => st.mode === 'special' || st.mode === 'knee' || st.mode === 'mount';
  function fire() {
    if (busy()) return false;
    if (st.mode === 'ride') ctx.summon(); // he leaves the horse first
    if (st.mode === 'zip' || st.mode === 'yank') endOwn();
    const f = heading(), hit = findAnchor(f);
    if (!hit) { miss(f); return false; }
    const ground = st.mode === 'ground' || st.mode === 'crouch' || st.mode === 'fight' || st.mode === 'yank';
    const a = hit.a, side = hit.side >= 0 ? 'R' : 'L';
    if (ground) { const v = max(9, speed()); st.vx = f[0] * v; st.vz = f[1] * v; st.vy = 9.5; puff(st.x, st.z, 10, 1.1, .13); snd('jump', { rate: 1.05 }); }
    // the rope really hangs close to his line of travel, so a swing carries him down the street and not into the wall he fired at
    const qy = py() + BODY, ahead = max(7, hit.ahead), lat = cl(hit.side * .22, -3, 3);
    const piv = new V3(st.x + f[0] * ahead - f[1] * lat, max(a.y, qy + 6.5 * (a.kind !== 'lamp')), st.z + f[1] * ahead + f[0] * lat);
    if (city) { // and leans toward the middle of whatever he is swinging through, so a chain of swings does not creep into a wall
      const open = k => city.ray(piv.x, 7, piv.z, piv.x - f[1] * k * 20, 7, piv.z + f[0] * k * 20, 0) * 20, r = open(1), l = open(-1), shift = r < 19.5 && l < 19.5 ? cl((r - l) * .45, -4, 4) : 0; piv.x -= f[1] * shift; piv.z += f[0] * shift; }
    if (city) { const q = city.solve(piv.x, piv.z, 3, 8, 9); piv.x = q.x; piv.z = q.z; }
    cutAll();
    const L = hypot(piv.x - st.x, piv.y - qy, piv.z - st.z);
    C.sw = { t: 0, piv, anchor: new V3(a.x, a.y, a.z), L, Lt: 0, side, f: [f[0], f[1]], slow: 0, an: C.res.an, roll: C.res.roll, rose: false, bottom: false };
    C.sw.Lt = max(3, min(L * .9, piv.y - floorAt(st.x + f[0] * ahead, st.z + f[1] * ahead, qy) - BODY - 3, 17));
    C.line = shoot('swing', side, C.sw.anchor); C.lastSide = hit.side >= 0 ? 1 : -1; C.mom = null; C.again = 0; C.fling = 9; C.stat.swings++;
    st.flip = 0; st.airT = 0; st.heavy = false; st.combat = 0; go('swing', .1);
    sound.play('fire', { x: st.x, z: st.z }); sound.play('bite', a, 1);
    return true;
  }
  function miss(f) {
    C.stat.misses++;
    const side = 'R', to = new V3(st.x + f[0] * 4.5, py() + 4.2, st.z + f[1] * 4.5);
    shoot('miss', side, to); C.arm = { side, to, t: 0, dur: .32 }; sound.play('miss', { x: st.x, z: st.z });
  }
  function release(how = 'let') {
    if (st.mode !== 'swing' || !C.sw) return;
    let v = speed(), vy = st.vy;
    if (how !== 'bump') { // let go on the way up and he is flung; let go early and he still gets a little lift
      if (vy > 0) { const k = min(1.13, (v + 2.2) / (v || 1)); st.vx *= k; st.vz *= k; vy = vy * 1.12 + 3.2; } else vy = max(vy * .4, -3) + 3.5;
    }
    v = speed(); if (v > 24) { st.vx *= 24 / v; st.vz *= 24 / v; }
    st.vy = min(vy, 15); st.dbl = false; st.flip = 0; st.airT = 0; st.heavy = false; st.airDone = false;
    C.mom = { on: true }; C.pre = [st.vx, st.vz]; C.fling = 0; C.res = { an: C.sw.an, roll: C.sw.roll, c: BODY }; cut(C.line); C.sw = null;
    go('air', .22);
    if (v > 13 && st.vy > 4) sound.play('launch', { x: st.x, z: st.z }, min(1, v / 20));
    C.again = C.held ? .24 : 0;
  }
  custom.swing = {
    free: true, air: true,
    step(dt, inp) {
      const w = C.sw; if (!w) { go('air', .15); return st.cur; }
      w.t += dt;
      let y = py(), vy = st.vy - G * dt;
      // gentle steering: the whole swing turns with him
      if (inp.il > .1) {
        const v = speed(), a = atan2(st.vx, st.vz), e = wrap(atan2(inp.wx, inp.wz) - a), d = cl(e, -1.25 * dt, 1.25 * dt);
        if (v > 1 && abs(e) < 2.5) { st.vx = sin(a + d) * v; st.vz = cos(a + d) * v; const ox = w.piv.x - st.x, oz = w.piv.z - st.z, c = cos(d), s = sin(d); w.piv.x = st.x + ox * c + oz * s; w.piv.z = st.z - ox * s + oz * c; const fx0 = w.f[0], fz0 = w.f[1]; w.f = [fx0 * c + fz0 * s, -fx0 * s + fz0 * c]; }
      }
      else if (speed() > 6) { // hands off: he settles onto the line of the street (they all run square to each other)
        const v = speed(), a = atan2(st.vx, st.vz), e = wrap(Math.round(a / (PI / 2)) * (PI / 2) - a);
        if (abs(e) < .55) { const d = cl(e, -.8 * dt, .8 * dt), t = a + d; st.vx = sin(t) * v; st.vz = cos(t) * v; const ox = w.piv.x - st.x, oz = w.piv.z - st.z, c = cos(d), s = sin(d); w.piv.x = st.x + ox * c + oz * s; w.piv.z = st.z - ox * s + oz * c; const fx1 = w.f[0], fz1 = w.f[1]; w.f = [fx1 * c + fz1 * s, -fx1 * s + fz1 * c]; }
      }
      const [fx0, fz0] = w.f, vf = st.vx * fx0 + st.vz * fz0, on = w.t > .06;
      // pumping: never let the speed sag
      if (vf < 13) { st.vx += fx0 * 22 * dt; st.vz += fz0 * 22 * dt; } else if (vf < 20 && on) { st.vx += fx0 * 6 * dt; st.vz += fz0 * 6 * dt; }
      y += vy * dt;
      // keep his feet clear of the street and of car roofs
      const here = floorAt(st.x, st.z, y), fl = max(here, floorAt(st.x + st.vx * .22, st.z + st.vz * .22, y + .8)), clear = y - fl;
      if (clear < 2.6 && vy < 6 && w.t > .12) vy += (2.6 - clear) * 34 * dt;
      if (clear < .45 && w.t > .12) vy = max(vy, 3);
      if (on) {
        w.L = max(w.Lt, w.L - 13 * dt);
        const dx = st.x - w.piv.x, dy = y + BODY - w.piv.y, dz = st.z - w.piv.z, d = hypot(dx, dy, dz);
        if (d > w.L) {
          const nx = dx / d, ny = dy / d, nz = dz / d, pull = min(d - w.L, 16 * dt); // reeling in is eased, never a snap
          st.x -= nx * pull; y -= ny * pull; st.z -= nz * pull;
          const vr = st.vx * nx + vy * ny + st.vz * nz;
          if (vr > 0) { const before = hypot(st.vx, vy, st.vz); st.vx -= vr * nx; vy -= vr * ny; st.vz -= vr * nz; const after = hypot(st.vx, vy, st.vz), k = min(1.35, mix(1, before / (after || 1), .7)); st.vx *= k; vy *= k; st.vz *= k; } // keep most of the speed as the rope comes taut
        }
      }
      y = max(y, min(here + .02, y + .1)); // never below the floor, and never snapped up onto something
      const v = speed(); if (v > 23) { st.vx *= 23 / v; st.vz *= 23 / v; }
      st.vy = cl(vy, -18, 18); st.y = y - st.base;
      if (v > 1) st.yaw += wrap(atan2(st.vx, st.vz) - st.yaw) * (1 - exp(-dt * 12));
      // where the rope is, as seen by him
      const rx = w.piv.x - st.x, ry = max(.1, w.piv.y - y - BODY), rz = w.piv.z - st.z, rl = hypot(rx, ry, rz), ahead = (rx * fx0 + rz * fz0) / rl, lat = (rz * fx0 - rx * fz0) / rl;
      w.an += (cl(atan2(ahead, ry / rl) * .9, -1.0, 1.05) - w.an) * (1 - exp(-dt * 9)); w.roll += (cl(atan2(lat, ry / rl) * .7, -.45, .45) - w.roll) * (1 - exp(-dt * 6));
      st.an = w.an; st.roll = w.roll; st.c = BODY; C.res = { an: w.an, roll: w.roll, c: BODY };
      let p = ahead > .08 ? blend(Pz.bottom, Pz.dive, ss(.08, .55, ahead)) : blend(Pz.bottom, Pz.up, ss(-.08, .6, -ahead));
      p = blend(Pz.shoot, p, ss(.08, .38, w.t));
      p = aim(p, w.side, w.anchor, ss(0, .06, w.t), w.an, w.roll);
      // letting go
      if (ahead < 0 && !w.bottom) { w.bottom = true; snd('swing', { rate: .72 + min(.4, v / 60), g: cl((v - 8) / 14, .25, 1) }); }
      if (vy > 3) w.rose = true;
      w.slow = v < 3 ? w.slow + dt : 0;
      const past = (rx * fx0 + rz * fz0) < 0, ang = atan2(hypot(rx, rz), ry);
      if (!C.held && w.t > .18) release();
      else if (past && (ang > .95 || w.rose && vy < 1)) release();
      else if (w.slow > .35 || w.t > 3.5 || (w.t > .4 && st.vx * fx0 + st.vz * fz0 < 2)) release('bump');
      return p;
    }
  };

  // ---- zip: to the roof edge, balcony or ledge nearest the middle of the view
  const camD = new V3(), pr = new V3();
  const bez = (z, k, out) => { const a = 1 - k, [p0, p1, p2, p3] = z.p, c0 = a * a * a, c1 = 3 * a * a * k, c2 = 3 * a * k * k, c3 = k * k * k; return out.set(c0 * p0.x + c1 * p1.x + c2 * p2.x + c3 * p3.x, c0 * p0.y + c1 * p1.y + c2 * p2.y + c3 * p3.y, c0 * p0.z + c1 * p1.z + c2 * p2.z + c3 * p3.z); };
  function pathTo(t) {
    const p0 = new V3(st.x, py(), st.z), p3 = new V3(t.x, t.y, t.z); let nx = t.nx, nz = t.nz; if (!nx && !nz) { const l = hypot(st.x - t.x, st.z - t.z) || 1; nx = (st.x - t.x) / l; nz = (st.z - t.z) / l; }
    for (const [out, lift] of [[2.4, 2.4], [3.6, 3.2], [5.5, 4]]) {
      const p1 = p0.clone().lerp(p3, .3); p1.y += 1.2; const p2 = new V3(p3.x + nx * out, p3.y + lift, p3.z + nz * out);
      if (t.kind !== 'roof') { p2.y = p3.y + lift * .6; p2.x = p3.x + nx * out * .6; p2.z = p3.z + nz * out * .6; }
      const z = { p: [p0, p1, p2, p3] }; let ok = true;
      for (let i = 1; i < 30 && ok; i++) { bez(z, i / 30, pr); if (pr.distanceTo(p3) < 1.3) continue; if (world.inside(pr.x, pr.y + .25, pr.z, .2) || world.inside(pr.x, pr.y + 1.5, pr.z, .2)) ok = false; }
      if (ok) return z;
    }
    return null;
  }
  // boxed in: walls close by in every direction and no way to walk out
  const enclosed = () => { const y = py() + 1.4; for (let i = 0; i < 12; i++) { const a = i * PI / 6; if (city.ray(st.x, y, st.z, st.x + sin(a) * 40, y, st.z + cos(a) * 40, .02) > .999) return false; } return true; };
  function findOut() { // the nearest edge he can reach, wherever the camera looks
    const qy = py(), list = []; world.perches.near(st.x, st.z, 42, t => { const d = hypot(t.x - st.x, t.z - st.z); if (t.y < qy + 1.2 || t.y > qy + 48 || d > 42 || t.nx * (st.x - t.x) + t.nz * (st.z - t.z) < -.2) return; list.push({ t, score: (t.y - qy) + d * .3 }); });
    list.sort((p, q) => p.score - q.score); for (let i = 0; i < min(list.length, 400); i++) { const t = list[i].t; if (city.ray(st.x, qy + 1.5, st.z, t.x + t.nx * .7, t.y + .7, t.z + t.nz * .7, .02) < .97) continue; const path = pathTo(t); if (path) return { ...t, path }; } return null;
  }
  function findZip() { return aimed() || (city && city.town && enclosed() ? findOut() : null); }
  function aimed() {
    if (!city) return null;
    cam.getWorldDirection(camD); const o = cam.position, qy = py(), list = [];
    // where the middle of the screen lands on something solid
    const far = city.ray(o.x, o.y, o.z, o.x + camD.x * 55, o.y + camD.y * 55, o.z + camD.z * 55, .02), hx = o.x + camD.x * 55 * far, hy = o.y + camD.y * 55 * far, hz = o.z + camD.z * 55 * far;
    world.perches.near(st.x, st.z, 38, t => {
      const d = hypot(t.x - st.x, t.z - st.z); if (d < 2.2 && abs(t.y - qy) < 2 || d > 38 || t.y < qy - 6 || t.y > qy + 34) return;
      const vx = t.x - o.x, vy = t.y + .4 - o.y, vz = t.z - o.z, l = hypot(vx, vy, vz), ang = Math.acos(cl((vx * camD.x + vy * camD.y + vz * camD.z) / l, -1, 1));
      const off = far < 1 ? hypot(t.x - hx, t.y - hy, t.z - hz) : 99;
      if (ang > .42 && off > 6) return; if (t.nx * (st.x - t.x) + t.nz * (st.z - t.z) < -.2) return; // only ledges that face him
      list.push({ t, score: min(ang, off < 6 ? off * .05 : ang) + d * .004 });
    });
    list.sort((p, q) => p.score - q.score);
    for (let i = 0; i < min(list.length, 16); i++) {
      const t = list[i].t, ex = t.x + t.nx * .7, ey = t.y + .7, ez = t.z + t.nz * .7;
      if (city.ray(st.x, qy + 1.5, st.z, ex, ey, ez, .02) < .97) continue;
      const path = pathTo(t); if (path) return { ...t, path };
    }
    return null;
  }
  function zip() {
    const t = findZip(); if (!t) return false;
    if (st.mode === 'ride') { ctx.summon(); }
    if (st.mode === 'swing') release('bump');
    const z = t.path; z.p[0].set(st.x, py(), st.z);
    let len = 0; const a = new V3().copy(z.p[0]), b = new V3(); for (let i = 1; i <= 16; i++) { bez(z, i / 16, b); len += a.distanceTo(b); a.copy(b); }
    const yaw = hypot(t.x - st.x, t.z - st.z) > .5 ? atan2(t.x - st.x, t.z - st.z) : st.yaw, side = wrap(yaw - st.yaw) > 0 ? 'L' : 'R';
    cutAll(); C.zip = { ...z, t: 0, dur: cl(len / 25, .34, 1.15), end: t, side, yaw, at: new V3(t.x, t.y + .05, t.z), an: C.res.an };
    C.line = shoot('zip', side, C.zip.at); C.mom = null; C.again = 0; C.stat.zips++;
    st.flip = 0; st.airT = 0; st.heavy = false; st.vy = 0; go('zip', .12);
    sound.play('fire', { x: st.x, z: st.z }); sound.play('bite', C.zip.at); sound.play('zip', { x: st.x, z: st.z });
    return true;
  }
  custom.zip = {
    free: true, air: true, ghost: true,
    step(dt) {
      const z = C.zip; if (!z) { go('air', .15); return st.cur; }
      z.t += dt;
      const k = cl((z.t - .09) / z.dur), u = mix(k, ss(0, 1, k), .6), ox = st.x, oz = st.z, oy = py();
      bez(z, u, pr); st.x = pr.x; st.z = pr.z; st.y = pr.y - st.base;
      if (z.t > .09) { st.vx = (st.x - ox) / dt; st.vz = (st.z - oz) / dt; st.vy = (pr.y - oy) / dt; } else { st.vx *= exp(-dt * 12); st.vz *= exp(-dt * 12); st.x = ox; st.z = oz; st.y = oy - st.base; z.p[0].set(ox, oy, oz); }
      st.yaw += wrap(z.yaw - st.yaw) * (1 - exp(-dt * 16));
      z.an += (mix(.95 * cl(1 - (z.p[3].y - z.p[0].y) * .03, .4, 1), -.12, ss(.55, .9, k)) * ss(.05, .25, k) - z.an) * (1 - exp(-dt * 14));
      st.an = z.an; st.roll = 0; st.c = BODY; C.res = { an: z.an, roll: 0, c: BODY };
      let p = blend(Pz.shoot, Pz.zip, ss(.02, .2, k)); p = blend(p, Pz.perch, ss(.62, .92, k));
      p = aim(p, z.side, z.at, 1 - ss(.55, .8, k), z.an, 0);
      if (k > .6 && C.line && C.line.kind === 'zip') cut(C.line);
      if (k >= 1) {
        const e = z.end; st.x = e.x; st.z = e.z; st.base = e.y; st.y = 0; st.off = 0; st.vx = st.vz = st.vy = 0; st.dbl = false; st.yaw = z.yaw;
        C.zip = null; C.res.an = z.an; st.dv = 1.5; go('ground', .2); puff(e.x, e.z, 8, .8, .1); sound.play('perch', e);
      }
      return p;
    }
  };

  // ---- yank: pull an opponent in front of his fist
  function findFoe() {
    cam.getWorldDirection(camD); const cl0 = hypot(camD.x, camD.z) || 1, cx = camD.x / cl0, cz = camD.z / cl0; let best = null, bs = .36;
    for (const b of crew.bots) {
      if (b.down || b.held || b.broken || b.born < .6 || abs((b.base || 0) - st.base) > 1.6) continue;
      const d = hypot(b.p.x - st.x, b.p.z - st.z); if (d > 12 || d < 1.1) continue;
      const vx = b.p.x - cam.position.x, vz = b.p.z - cam.position.z, a = Math.acos(cl((vx * cx + vz * cz) / (hypot(vx, vz) || 1), -1, 1));
      if ((b.p.x - st.x) * cx + (b.p.z - st.z) * cz < 0 || a >= bs) continue;
      if (city && city.ray(st.x, py() + 1.3, st.z, b.p.x, (b.base || 0) + 1.3, b.p.z, .02) < .98) continue;
      bs = a; best = b;
    }
    return best;
  }
  function yank() {
    const b = findFoe(); if (!b) return false;
    if (st.mode === 'swing') release('bump');
    cutAll(); C.stat.yanks++;
    const side = 'R', at = new V3(b.p.x, (b.base || 0) + b.p.y + 1.3, b.p.z);
    C.yank = { b, t: 0, x: b.p.x, z: b.p.z, side, at, pulled: false };
    C.line = shoot('yank', side, at); st.yaw = atan2(b.p.x - st.x, b.p.z - st.z); st.aim = b; st.combat = 3;
    if (st.mode === 'ground' || st.mode === 'fight') { st.vx = st.vz = 0; go('yank', .08); }
    sound.play('fire', { x: st.x, z: st.z }); sound.play('yank', at);
    return true;
  }
  function yankStep(dt) {
    const k = C.yank; if (!k) return; k.t += dt; const b = k.b;
    if (b.down || b.held || b.broken) { cut(C.line); C.yank = null; return; }
    const d = hypot(k.x - st.x, k.z - st.z) || 1, tx = st.x + (k.x - st.x) / d * .95, tz = st.z + (k.z - st.z) / d * .95;
    if (k.t > .09) {
      if (!k.pulled) { k.pulled = true; crew.hit(b, { push: 0, up: 2.6, ko: false }, st.yaw); }
      const e = ss(.09, .34, k.t); b.p.x = mix(k.x, tx, e); b.p.z = mix(k.z, tz, e); b.v.x = b.v.z = 0;
    }
    k.at.set(b.p.x, (b.base || 0) + b.p.y + 1.3, b.p.z); if (C.line?.kind === 'yank') C.line.to.copy(k.at);
    if (k.t >= .34) { cut(C.line); C.yank = null; st.aim = b; st.combat = 3; }
  }
  custom.yank = {
    free: true,
    step() {
      st.vx *= .8; st.vz *= .8; st.an = 0; st.roll = 0; st.c = .98;
      const k = C.yank; if (!k || st.t > .3) { go('ground', .14); return st.cur; }
      st.yaw = atan2(k.at.x - st.x, k.at.z - st.z);
      return aim(blend(st.from || ctx.P.stand, Pz.yank, ss(.05, .2, st.t)), k.side, k.at, 1 - ss(.08, .22, st.t));
    }
  };
  function endOwn() {
    if (st.mode === 'swing') release('bump');
    else if (st.mode === 'zip') { C.zip = null; st.dbl = false; st.flip = 0; st.airT = 0; st.heavy = false; const v = speed(); if (v > 14) { st.vx *= 14 / v; st.vz *= 14 / v; } st.vy = cl(st.vy, -4, 9); C.mom = { on: true }; C.pre = [st.vx, st.vz]; cutAll(); go('air', .18); }
    else if (st.mode === 'yank') go('ground', .1);
  }

  // ---- input
  const down = (code, on) => {
    if (code === 'KeyE') { if (on) { sound.unlock(); C.held = true; fire(); if (st.mode !== 'swing') C.again = st.mode === 'air' ? .2 : 0; } else { C.held = false; C.again = 0; } return on; }
    if (code === 'KeyR') { if (on && ctx.claimR?.()) return true; if (on) { sound.unlock(); if (!busy()) { if (!yank() && !zip()) miss(heading()); } } return on; }
    if (!on) return false;
    // other moves cut the cable first, then happen as usual
    if (code === 'Space' && (st.mode === 'swing' || st.mode === 'zip')) { if (st.mode === 'swing') { C.held = false; release(); } else endOwn(); st.dbl = false; return false; }
    if (['KeyF', 'KeyK', 'KeyJ', 'KeyH'].includes(code) && (st.mode === 'swing' || st.mode === 'zip' || st.mode === 'yank')) { C.held = false; endOwn(); }
    return false;
  };
  // a button reports "up" whenever the pointer merely leaves it, so only let go of what it pressed itself
  let touching = false;
  ctx.button('swing', 'E', 'Swing', on => { if (on) { touching = true; down('KeyE', true); } else if (touching) { touching = false; down('KeyE', false); } });
  ctx.button('zip', 'R', 'Zip / yank', on => { if (on) down('KeyR', true); });

  // ---- camera: a little further back and wider with speed, keeping up with him, then back to normal
  const cv = { k: 0, m: 0, dist: 1, up: 0, fov: [FOV[0], FOV[1]], last: null };
  function viewStep(dt) {
    const fast = st.mode === 'swing' || st.mode === 'zip' || st.mode === 'air' && C.mom?.on;
    const want = fast ? ss(7, 21, hypot(speed(), st.vy * .5)) : 0;
    cv.k += (want - cv.k) * (1 - exp(-dt * (want > cv.k ? 2.6 : 1.8))); if (cv.k < .002 && !want) cv.k = 0;
    cv.m += ((fast ? 1 : 0) - cv.m) * (1 - exp(-dt * (fast ? 7 : 3.5))); if (cv.m < .002 && !fast) cv.m = 0;
    const dist = 1 + .34 * cv.k; view.dist *= dist / cv.dist; cv.dist = dist;
    // the follow camera assumes a jump of a metre or two; up high it has to aim at him, and lean toward where he is going
    const up = fast ? cv.m * (cl(st.y * .2, -.3, 8) + cl(st.vy * .025, -.3, .3)) : cv.m * cv.up, nu = fast ? up : cv.up * exp(-dt * 4); view.up += nu - cv.up; cv.up = nu;
    if (abs(cv.up) < .002 && !fast) { view.up -= cv.up; cv.up = 0; }
    for (const i of [0, 1]) FOV[i] = cv.fov[i] + 9 * cv.k;
    const p = { x: st.x, y: py(), z: st.z };
    if (cv.last && fast && dt > 0) { const dx = p.x - cv.last.x, dy = p.y - cv.last.y, dz = p.z - cv.last.z; if (hypot(dx, dy, dz) < 2) { view.x += dx; view.z += dz; view.y += dy * .8; view.y += (st.base + st.y * .8 + .9 + view.up - view.y) * cv.m * (1 - exp(-dt * 10)); } }
    cv.last = p;
  }

  function reset() {
    C.held = false; C.again = 0; C.sw = C.zip = C.yank = C.arm = C.mom = C.line = null; C.fling = 9; C.res = { an: 0, roll: 0, c: .98 }; C.lastSide = 0; C.inp = { il: 0, wx: 0, wz: 0 }; C.mark = { swing: null, zip: null, t: 0 }; lines.length = 0; fx.cables.forEach(fx.hide); fx.marks(null, null);
    view.dist /= cv.dist; view.up -= cv.up; cv.k = 0; cv.m = 0; cv.dist = 1; cv.up = 0; cv.last = null; for (const i of [0, 1]) FOV[i] = cv.fov[i];
    st.an = 0; st.roll = 0; body.rotation.z = 0;
  }

  const tmp = new V3();
  const api = {
    step(dt, inp) {
      C.inp = inp; C.pre = [st.vx, st.vz]; C.fling += dt;
      if (C.again > 0 && C.held) { C.again -= dt; if (C.again <= 0 && st.mode === 'air') { if (!st.heavy && !st.airT && st.vy < 9 && findAnchor()) fire(); else C.again = .1; } }
      yankStep(dt);
      for (let i = lines.length - 1; i >= 0; i--) { const l = lines[i]; l.t += dt; if (l.cut >= 0) l.cut += dt; if (l.kind === 'miss' && l.t > .14 && l.cut < 0) cut(l); if (l.cut > .2) lines.splice(i, 1); }
      // a mode change from outside (kick, landing, restart) drops whatever was attached
      if (C.sw && st.mode !== 'swing') { cut(C.line); C.sw = null; }
      if (C.zip && st.mode !== 'zip') { cut(C.line); C.zip = null; }
    },
    after(dt) {
      // momentum: the air control of a normal jump must not brake a fling
      if (C.mom?.on) {
        if (st.mode === 'air') {
          const [px, pz] = C.pre;
          if (hypot(st.vx - px, st.vz - pz) <= 3 * dt + 1e-3) { let v = hypot(px, pz) * (1 - .03 * dt), a = atan2(px, pz); if (C.inp.il > .1) { const e = wrap(atan2(C.inp.wx, C.inp.wz) - a); if (abs(e) > 2.3) v = max(0, v - 9 * dt); else a += cl(e, -dt, dt); } st.vx = sin(a) * v; st.vz = cos(a) * v; } else C.mom = null;
        } else if (st.mode !== 'swing' && st.mode !== 'zip') C.mom = null;
      }
      let out = null;
      const free = st.mode === 'air' && !st.airT && !st.heavy && !(st.flip > 0);
      if (free && C.fling < .7) out = blend(st.cur, Pz.fling, ss(0, .12, C.fling) * (1 - ss(.36, .7, C.fling)));
      if (C.arm) { C.arm.t += dt; const a = C.arm; if (a.t > a.dur || !['ground', 'air'].includes(st.mode)) C.arm = null; else out = aim(out || st.cur, a.side, a.to, ss(0, .07, a.t) * (1 - ss(a.dur * .6, a.dur, a.t))); }
      if (C.yank && st.mode === 'air') out = aim(out || st.cur, C.yank.side, C.yank.at, 1);
      if (out) rig.apply(out);
      // ease the body upright after a swing instead of snapping
      if (!custom[st.mode]) {
        const r = C.res;
        if ((st.mode === 'air' && !(st.flip > 0) || st.mode === 'ground' || st.mode === 'crouch') && (abs(r.an) > .004 || abs(r.roll) > .004)) {
          const k = exp(-dt * (st.mode === 'air' ? 4.5 : 15)); r.an *= k; r.roll *= k;
          body.rotation.x = r.an; body.rotation.z = r.roll; body.position.set(0, r.c - cos(r.an) * r.c, -sin(r.an) * r.c);
        } else { r.an = r.roll = 0; body.rotation.z = 0; }
      }
    },
    view: viewStep,
    draw(dt, snap) {
      sound.sync();
      actor.updateMatrixWorld(true);
      lines.forEach((l, i) => {
        const c = fx.cables[i];
        handAt(l.side, c.from); c.to.copy(l.to);
        const shootT = l.kind === 'miss' ? .12 : l.kind === 'yank' ? .09 : .065;
        let grow = cl(l.t / shootT), wave = .28 * exp(-max(0, l.t - shootT) * 9) + .012, fade = 1;
        if (l.cut >= 0) { const k = cl(l.cut / .2); c.from.copy(l.from).lerp(tmp.copy(l.to), ss(0, 1, k) * .8); fade = 1 - k; wave = .06 + .25 * k; }
        if (l.kind === 'miss') { fade *= .42; wave = .16; }
        fx.draw(c, { grow, wave, fade, phase: l.t * 38, flash: l.kind === 'miss' ? 9 : l.t - shootT, sag: l.cut >= 0 ? l.cut * 1.5 : 0 });
      });
      for (let i = lines.length; i < 3; i++) fx.hide(fx.cables[i]);
      // the quiet markers: the anchor E would take, and the ledge R would take
      const m = C.mark; m.t -= dt || 1;
      if (m.t <= 0) {
        m.t = .12; const move = st.mode === 'air' || st.mode === 'zip' || st.mode === 'ground' && speed() > .5;
        const a = city && move && st.mode !== 'zip' ? findAnchor()?.a : null; m.swing = a || null;
        m.zip = city && (st.mode === 'ground' || st.mode === 'air') && !findFoe() ? findZip() : null;
      }
      let ms = m.swing; if (ms) { tmp.set(ms.x, ms.y, ms.z).project(cam); if (tmp.z < 1 && (abs(tmp.x) > .9 || tmp.y > .82)) { tmp.x = cl(tmp.x, -.9, .9); tmp.y = min(tmp.y, .82); tmp.unproject(cam); ms = { x: tmp.x, y: tmp.y, z: tmp.z }; } } // an anchor above the frame is marked at its edge
      fx.marks(st.mode === 'swing' || st.mode === 'special' || st.riding ? null : ms, st.mode === 'zip' || st.riding || !m.zip || m.zip.y - py() < 1 ? null : { x: m.zip.x + m.zip.nx * .1, y: m.zip.y + .15, z: m.zip.z + m.zip.nz * .1 });
    },
    key: down,
    blur() { C.held = false; C.again = 0; },
    reset
  };
  api.tests = makeTests(ctx, { api, C, world, fx, sound, findAnchor, findZip, findFoe, lines, viewStep });
  return api;
}
