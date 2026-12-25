// Proof and pictures. 500+i: a bot reaches target i (0..3 viewpoints, 4..23 kites) from the nearest street with the player's own keys and camera.
// 524 checks ties, strings and flight paths; 525.. pictures. Run: node tools/shot.mjs --page 'play.html?test&town&city&mods=cables,quests&quest=sights' --times 500,501 --port 8851 --out work/quests/sights
import { makeWorld } from '../../cables/world.js';
import { surface } from '../../../town/plan.js';
import { VIEWS } from './data.js';

export function makeTests(ctx, Q, H) {
  const { st, city, view, cam, crew, TEST } = ctx; if (!TEST) return [];
  const { list, places, map, have, gone } = H, { hypot, abs, atan2, PI, min, max } = Math, DT = 1 / 120;
  let world = null; const W = () => world ||= makeWorld(city, st);
  const cables = () => ctx.mods.find(m => m !== H.api && m.tests?.length > 10), quiet = () => { for (const b of crew.bots) { b.down = -1e9; b.p.set(900, 0, 0); b.v.set(0, 0, 0); b.born = 1; } };
  const forget = () => { have.clear(); gone.fill(0); H.M().kites.length = 0; };
  const set = n => { cables()?.reset(); quiet(); for (const k in ctx.keys) ctx.keys[k] = false; Object.assign(st, { x: n.x, z: n.z, base: n.y, y: 0, off: 0, vx: 0, vz: 0, vy: 0, dbl: false, heavy: false, airT: 0, flip: 0, combat: 0, dip: 0, dv: 0, an: 0, roll: 0, combo: 0 }); ctx.go('ground', .001); st.yaw = n.yaw || 0; view.orb = 0; };
  const here = () => ({ x: st.x, y: st.base + st.y, z: st.z, yaw: st.yaw });
  // the follow camera as the player has it, turned to look at a point
  const aim = (t, pitch, draw) => { const py = st.base + st.y; view.yaw = atan2(st.x - t.x, st.z - t.z); view.pitch = pitch; view.dist = 4.2; view.up = .42; view.x = st.x; view.z = st.z; view.y = py + 1.32; draw(0, true); };

  function goalOf(i) {
    if (i < 4) { const p = places[i]; return { name: 'view ' + VIEWS[i].zone, x: p.x, y: p.y, z: p.z, done: () => st.mode === 'ground' && hypot(st.x - p.x, st.z - p.z) + abs(st.base + st.y - p.y) * .7 < 2.4 }; }
    const k = list[i - 4]; return { name: `kite ${k.id} ${k.zone}: ${k.where}`, x: k.k[0], y: k.k[1] - 1, z: k.k[2], done: () => have.has(k.id) };
  }
  // nearest street, lane or square
  function street(g) {
    for (let r = 0; r < 90; r += 1.5) for (let a = 0; a < 6.28; a += r ? 2 / r : 7) { const x = g.x + Math.sin(a) * r, z = g.z + Math.cos(a) * r, s = surface(x, z); if (s !== 'road' && s !== 'walk' && s !== 'lane' && s !== 'square') continue; const q = city.solve(x, z, .5, .15, 1.9); if (hypot(q.x - x, q.z - z) > .01 || city.floor(x, z, .5) > .5) continue; return { x, z, y: city.floor(x, z, .5) }; }
    return null;
  }

  function search(i, { step, draw }, limit = 110) {
    forget(); let pre = null; const via = i >= 4 ? list[i - 4].via : undefined; if (via !== undefined) { pre = search(via, { step, draw }, limit); if (pre.fail) return pre; forget(); }
    const g = goalOf(i), start = pre ? pre.end : street(g); if (!start) return { g, fail: 'no street' };
    const h = n => (hypot(g.x - n.x, g.z - n.z) + abs(g.y - n.y) * 1.3) / 14;
    const open = [{ n: start, cost: pre ? pre.time : 0, path: pre ? [...pre.path, 'at the viewpoint'] : [] }], seen = new Set(); let used = 0, best = 1e9, bestN = start;
    const key = n => `${Math.round(n.x / 1.6)},${Math.round(n.y / 1.2)},${Math.round(n.z / 1.6)}`;
    const run = (secs, each) => { let t = 0; for (; t < secs; t += DT) { each?.(t); step(DT); if (g.done()) return { t, ok: true }; if (!each && t > .25 && st.mode === 'ground' && hypot(st.vx, st.vz) < .1) break; } return { t, ok: false }; };
    while (open.length && used < limit) {
      open.sort((a, b) => a.cost + h(a.n) - b.cost - h(b.n)); const c = open.shift(); used++;
      if (h(c.n) < best) { best = h(c.n); bestN = c.n; }
      // on foot: run at it, with or without jumps
      const d = hypot(g.x - c.n.x, g.z - c.n.z);
      if (d < 75 && g.y - c.n.y < 4.6 && g.y - c.n.y > -12) for (const [jumpAt, twice, fast] of d < 24 && g.y - c.n.y > -1.5 || d < 9 ? [[0, 0, 1], [1.2, 0, 0], [1.2, 1, 0], [2.6, 1, 0], [3, 0, 1], [5, 1, 1], [.4, 1, 0]] : [[0, 0, 1], [3, 1, 1]]) {
        set(c.n); let jumped = 0, t2 = 0, gave = false;
        const r = run(min(14, d / 4 + 3), t => { const dx = g.x - st.x, dz = g.z - st.z, dd = hypot(dx, dz); if (dd > .25) view.yaw = atan2(-dx, -dz); ctx.keys.w = dd > .25; ctx.keys.shift = !!fast && dd > 2.5; if (jumpAt && !jumped && dd < jumpAt) { ctx.jump(); jumped = 1; t2 = t; } else if (jumped === 1 && twice && st.mode === 'air' && t - t2 > .1 && st.vy < 1.5) { ctx.jump(); jumped = 2; } });
        for (const k in ctx.keys) ctx.keys[k] = false;
        if (r.ok) return { g, start: pre ? pre.start : start, end: here(), path: [...c.path, `run${jumpAt ? twice ? '+2jump' : '+jump' : ''} ${r.t.toFixed(1)}s`], time: c.cost + r.t, used };
      }
      // zips: aim the camera at edges that lead toward it and press R
      const edges = []; W().perches.near(c.n.x, c.n.z, 38, t => { const dh = hypot(t.x - c.n.x, t.z - c.n.z), dy = t.y - c.n.y; if (dh > 38 || dy < -6 || dy > 34 || dh < 2.2 && abs(dy) < 2) return; if (t.nx * (c.n.x - t.x) + t.nz * (c.n.z - t.z) < -.2 || dy > 3 && atan2(dy - 1, dh + 4) > .66) return; edges.push({ t, s: h(t) }); });
      edges.sort((a, b) => a.s - b.s); const picked = [], climbs = [];
      for (const e of edges) { if (picked.length >= 6) break; if (seen.has('t' + key(e.t)) || picked.some(p => hypot(p.t.x - e.t.x, p.t.z - e.t.z) + abs(p.t.y - e.t.y) < 3)) continue; if (city.ray(c.n.x, c.n.y + 1.5, c.n.z, e.t.x + e.t.nx * .7, e.t.y + .7, e.t.z + e.t.nz * .7, .02) < .97) continue; picked.push(e); }
      for (const e of edges) { if (climbs.length >= 5) break; if (e.t.y < c.n.y + 4 || picked.includes(e) || climbs.some(p => hypot(p.t.x - e.t.x, p.t.z - e.t.z) + abs(p.t.y - e.t.y) < 7)) continue; if (city.ray(c.n.x, c.n.y + 1.5, c.n.z, e.t.x + e.t.nx * .7, e.t.y + .7, e.t.z + e.t.nz * .7, .02) < .97) continue; climbs.push(e); }
      for (const e of [...picked, ...climbs]) {
        let went = null;
        for (const pitch of e.t.y > c.n.y + 3 ? [-.18, .02] : [.17, .5]) {
          set(c.n); aim(e.t, pitch, draw); const from = here(); cables().key('KeyR', true); if (st.mode !== 'zip') continue;
          let t = 0; for (; t < 2.4; t += DT) { step(DT); if (g.done() || t > .2 && st.mode === 'ground') break; }
          if (st.mode === 'ground' && hypot(st.x - from.x, st.base + st.y - from.y, st.z - from.z) > 1.5) { went = { n: here(), t: t + 1 }; break; }
          if (g.done()) { went = { n: here(), t: t + 1 }; break; }
        }
        if (!went) continue;
        const path = [...c.path, `zip ${went.n.x.toFixed(0)},${went.n.y.toFixed(0)},${went.n.z.toFixed(0)}`];
        if (g.done()) return { g, start: pre ? pre.start : start, end: here(), path, time: c.cost + went.t, used };
        const k = key(went.n); if (seen.has(k)) continue; seen.add(k); open.push({ n: went.n, cost: c.cost + went.t, path });
      }
      // higher than a zip reaches from here: swing toward it (E), or jump twice, then zip from the air
      if (g.y > c.n.y + 6 && d < 45) for (const [hold, side] of [[0, 0], [.7, 0], [1.3, 0], [2, 0], [1.3, 1.2], [1.3, -1.2], [2.2, 2.4]]) {
        const high = []; W().perches.near(c.n.x, c.n.z, 40, t => { if (t.y > c.n.y + 8 && t.y < c.n.y + 40) high.push(t); }); if (!high.length) break;
        set(c.n); st.yaw = atan2(g.x - st.x, g.z - st.z) + side; view.yaw = st.yaw + PI; let t = 0;
        if (hold) { cables().key('KeyE', true); for (; t < hold; t += DT) step(DT); cables().key('KeyE', false); for (let w = 0; w < .25; w += DT, t += DT) step(DT); }
        else { ctx.jump(); let second = false; for (; t < .9; t += DT) { step(DT); if (!second && st.mode === 'air' && st.vy < 1) { ctx.jump(); second = true; } if (second && st.vy < 1) break; } }
        // the edge he can see that gets closest
        const q = here(), list2 = []; for (const e of high) { const dh = hypot(e.x - q.x, e.z - q.z), dy = e.y - q.y; if (dh < 38 && dy > 2 && dy < 34 && atan2(dy - 1, dh + 4) < .66 && e.nx * (q.x - e.x) + e.nz * (q.z - e.z) > -.2) list2.push({ t: e, s: h(e) }); }
        list2.sort((a, b) => a.s - b.s); if (!list2.length) continue;
        aim(list2[0].t, -.18, draw); cables().key('KeyR', true); if (st.mode !== 'zip') continue;
        for (let w = 0; w < 2.4; w += DT, t += DT) { step(DT); if (g.done() || w > .2 && st.mode === 'ground') break; }
        if (st.mode !== 'ground' && !g.done()) continue; const n = here(); if (n.y < c.n.y + 2) continue;
        const path = [...c.path, `${hold ? 'swing ' + hold + 's' : 'double jump'}, zip ${n.x.toFixed(0)},${n.y.toFixed(0)},${n.z.toFixed(0)}`];
        if (g.done()) return { g, start: pre ? pre.start : start, end: here(), path, time: c.cost + t + 1, used };
        const k = key(n); if (seen.has(k)) continue; seen.add(k); open.push({ n, cost: c.cost + t + 1, path });
      }
    }
    return { g, start, fail: 'not reached', nearest: bestN, used };
  }
  const report = r => r.fail ? `${r.g.name}: FAIL ${r.fail} start ${r.start && [r.start.x, r.start.z].map(v => v.toFixed(0))} closest ${r.nearest && [r.nearest.x, r.nearest.y, r.nearest.z].map(v => v.toFixed(1))} (${r.used} places tried)` : `${r.g.name}: ${r.time.toFixed(1)}s from street ${r.start.x.toFixed(0)},${r.start.z.toFixed(0)} | ${r.path.join(' > ')} (${r.used} tried)`;

  const tests = [];
  for (let i = 0; i < 24; i++) tests.push(h => { const t = performance.now(), r = search(i, h); forget(); return report(r) + ` [${((performance.now() - t) / 1000).toFixed(0)}s to search]`; });

  // 524: every string is tied to something, no kite or string is inside a wall, and no flight goes through a building
  tests.push(({ reset, step, draw }) => {
    reset(); W(); quiet(); const out = [], boxes = city.boxes, inside = (x, y, z, m = 0) => boxes.find(b => x > b.x0 - m && x < b.x1 + m && z > b.z0 - m && z < b.z1 + m && y > b.y0 - m && y < b.y1 + m);
    for (const k of list) {
      const [x, y, z] = k.tie, lamp = !!k.lamp;
      let held = lamp || inside(x, y, z, .25) || abs(city.floor(x, z, y + .2) - y) < .3 || H.kites && k.where.includes('fountain'); if (!held) out.push(`kite ${k.id}: tie in the air (floor ${city.floor(x, z, y + .2).toFixed(2)}, tie ${y})`);
      const b = inside(k.k[0], k.k[1], k.k[2], .3); if (b) out.push(`kite ${k.id}: in a wall x${b.x0.toFixed(1)}..${b.x1.toFixed(1)} y${b.y1.toFixed(1)} z${b.z0.toFixed(1)}..${b.z1.toFixed(1)}`);
      for (let s = .25; s < 1; s += .1) { const c = inside(x + (k.k[0] - x) * s, y + (k.k[1] - y) * s, z + (k.k[2] - z) * s, -.05); if (c && !k.where.includes('fountain')) { out.push(`kite ${k.id}: string through a wall`); break; } }
    }
    for (const v of VIEWS) { const p = places[VIEWS.indexOf(v)]; const f = city.floor(p.x, p.z, p.y); if (abs(f - p.y) > .05) out.push(`view ${v.zone}: floor ${f.toFixed(2)} not ${p.y}`);
      set({ x: p.x, y: p.y, z: p.z, yaw: v.yaw }); for (let i = 0; i < 90; i++) step(DT); if (abs(st.base + st.y - p.y) > .1 || hypot(st.x - p.x, st.z - p.z) > .5) out.push(`view ${v.zone}: he moves to ${here().x.toFixed(2)},${here().y.toFixed(2)},${here().z.toFixed(2)}`);
      view.yaw = v.yaw + PI; view.pitch = .17; view.dist = 4.2; view.x = st.x; view.z = st.z; view.y = st.base + 1.32; draw(0, true); H.tour.plan(v); out.push(`flight ${v.zone}: ${H.tour.hits()} points inside solids`);
    }
    out.push(`kite mesh ${H.kites.tris | 0} triangles`);
    // rules of the rewards
    forget(); const m = H.M(); m.cable = 0; const r = [H.api.key('Digit1', true)]; for (const k of list.filter(k => k.zone === 'downtown')) { set({ x: k.k[0], y: k.k[1] - 1, z: k.k[2] }); H.api.step(DT); } r.push(have.size, H.earned(1), H.earned(2), H.api.key('Digit2', true), H.api.key('Digit1', true), m.cable, H.api.key('Digit1', true), m.cable); out.push('digits [unearned, got, earned1, earned2, key2, key1, cable, key1 again, cable] ' + r.join(' ')); forget(); H.paint(0);
    const t0 = performance.now(); for (let i = 0; i < 1000; i++) H.api.step(DT); const t1 = performance.now(); out.push(`step ${((t1 - t0) / 1000).toFixed(3)} ms`);
    return out.join('\n');
  });

  // ---- pictures: the follow camera, as the player sees it
  const look = (n, t, h, { dist = 4.2, pitch = .17, off = 0 } = {}) => { set(n); for (let i = 0; i < 30; i++) h.step(DT); aim(t, pitch, () => {}); st.yaw = view.yaw + PI; view.yaw += off; view.dist = dist; view.y = st.base + st.y + 1.32; for (let i = 0; i < 2; i++) h.draw(0, true); };
  // 525..528 the player at each viewpoint
  for (const v of VIEWS) tests.push(h => { h.reset(); forget(); W(); const p = places[VIEWS.indexOf(v)]; look({ x: p.x, y: p.y, z: p.z }, { x: p.x + Math.sin(v.yaw) * 10, z: p.z + Math.cos(v.yaw) * 10 }, h, { off: .35, dist: 5 }); });
  // 529..532 a moment in each flight
  for (const [vi, sec] of [[0, 2], [1, 2], [2, 2], [3, 2], [0, 4.5], [1, 4.5], [2, 4.5], [3, 4.5]]) tests.push(h => { h.reset(); W(); const v = VIEWS[vi], p = places[vi]; look({ x: p.x, y: p.y, z: p.z }, { x: p.x + Math.sin(v.yaw) * 10, z: p.z + Math.cos(v.yaw) * 10 }, h); H.tour.plan(v); H.tour.apply(sec); ctx.R.render(ctx.S, cam); return { drawn: true }; });
  // 537..: kites near (odd) and at 25 m
  for (const id of [0, 1, 3, 5, 7, 10, 11, 18]) for (const far of [false, true]) tests.push(h => {
    h.reset(); forget(); W(); const k = list[id], [x, y, z] = k.k, want = far ? 25 : 3.6; let best = null, bs = -1e9;
    for (let a = 0; a < 6.28; a += PI / 12) for (const up of far ? [0, 2, 5, 9, 14, -3] : [-1, .5, 2]) { const ex = x + Math.sin(a + k.yaw) * want, ez = z + Math.cos(a + k.yaw) * want, ey = y + up; if (city.floor(ex, ez, ey + .5) > ey - .2 && city.floor(ex, ez, 80) > ey - .2) continue; if (city.ray(ex, ey, ez, x, y, z, .1) < .93) continue; const s = Math.cos(a) * 2 - abs(up) * .12; if (s > bs) { bs = s; best = [ex, ey, ez]; } }
    if (!best) best = [x + want * .5, y + want * .8, z + want * .5];
    set({ x: best[0], y: best[1] - 1.4, z: best[2] }); H.api.step(0); for (let i = 0; i < 1; i++) h.draw(.7, true); ctx.actor.visible = !far; cam.fov = 48; cam.updateProjectionMatrix(); cam.position.set(...best); cam.lookAt(x, y - .4, z); cam.updateMatrixWorld(); city.show(x, z); ctx.S.updateMatrixWorld(); H.kites.draw(2.3, cam); ctx.R.render(ctx.S, cam); ctx.actor.visible = true; return { drawn: true };
  });
  return tests;
}
