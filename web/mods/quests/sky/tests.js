// Proof and pictures for the sky route. 0: the bot plays it start to gate with the player's keys. 1: falls on purpose and starts
// again from the roof. 2: a cable is found all along the way. 10+: pictures from the player's camera.
import { ROUTE, GOAL } from './route.js';
const DT = 1 / 120;

export function makeTests(ctx, Q, M) {
  const { st, view, keys, cam, FOV } = ctx, { hypot, atan2, PI } = Math, { R } = M;
  const press = (code, down) => { const eaten = ctx.mods.some(m => m.key?.(code, down)); if (!eaten && down && code === 'Space') ctx.jump(); };
  const face = (x, z) => { view.yaw = atan2(-(x - st.x), -(z - st.z)); view.orb = 0; };
  const look = (x, y, z) => { const dx = x - st.x, dz = z - st.z, l = hypot(dx, dz) || 1, hy = st.base + st.y; view.yaw = atan2(-dx, -dz); view.orb = 0; cam.position.set(st.x - dx / l * 5, hy + 2.6, st.z - dz / l * 5); cam.lookAt(x, y, z); cam.updateMatrixWorld(true); };
  const quiet = () => { for (const b of ctx.crew.bots) { b.down = -1e9; b.p.set(900, 0, 0); b.v.set(0, 0, 0); } };
  const POINTS = [[-119, -41, 10], [-92, -41, 10], [-66, -41, 11], [-36, -41, 10], [-4, -41, 10], [26, -41, 10], [56, -41, 14], [78.5, -44, 14], [78.5, -68, 14]];

  function fly(sim, stop) {
    quiet(); Q.reset(); M.begin(0, 0);
    let E = false, held = 0, t = 0, i = 0, zip = 0, low = 99, groundMost = 0, touch = 0, next = 0; const path = [], roofs = [];
    const setE = v => { if (v !== E) { press('KeyE', v); E = v; held = 0; } };
    while (Q.now && t < 120) {
      if (stop?.(t)) break;
      const last = i >= POINTS.length, p = last ? [GOAL.x, GOAL.z, 17] : POINTS[i], d = hypot(p[0] - st.x, p[1] - st.z), y = st.base + st.y;
      if (!last && d < 9) { i++; continue; }
      held += DT; zip -= DT; keys.w = keys.shift = true; face(p[0], p[1]);
      let want = !(st.mode === 'air' && st.vy > 4) && y < p[2] + 2;
      if (st.mode === 'swing') { want = !(y > p[2] && st.vy > 2); const a = atan2(p[0] - st.x, p[1] - st.z) - atan2(st.vx, st.vz); if (Math.abs(atan2(Math.sin(a), Math.cos(a))) > .9 && held > .35) want = false; }
      if (st.mode === 'air' && y < 5 && st.vy < 0) want = true;
      if (last && d < 30) { if (st.mode !== 'zip' && zip <= 0 && st.mode !== 'ground') { setE(false); look(GOAL.x, GOAL.y - .3, GOAL.z0 + 9); press('KeyR', true); press('KeyR', false); zip = .4; } want = st.mode === 'air' && y < 7 && st.vy < 0; }
      if (st.mode === 'zip') want = false;
      if (st.mode === 'ground') { if (E && held > .2) setE(false); else if (!E && held > .03) setE(true); } else setE(want);
      sim(DT); t += DT;
      if (Q.now) { if (R.armed) { low = Math.min(low, st.base + st.y); groundMost = Math.max(groundMost, R.touch); } if (R.roof > roofs.length) roofs.push(+t.toFixed(1)); }
      if (t >= next) { next += .5; path.push(`${st.x.toFixed(0)},${(st.base + st.y).toFixed(0)},${st.z.toFixed(0)}${st.mode[0]}`); }
    }
    setE(false); keys.w = keys.shift = false;
    return { t, path, roofs, low, groundMost, at: [st.x, st.base + st.y, st.z].map(v => +v.toFixed(1)) };
  }

  const tests = [
    ({ sim }) => { let won = null; ctx.on('quest', e => { if (e.id === 'sky') won = e; }); const o = fly(sim); const s = JSON.stringify({ result: won?.why, botSeconds: +o.t.toFixed(1), metres: Math.round(M.total), roofsAt: o.roofs.join(' '), lowestFeet: +o.low.toFixed(1), mostSecondsOnGround: +o.groundMost.toFixed(2), end: o.at, path: won?.why === 'won' ? undefined : o.path.join(' ') }); Q.reset(); return s; },
    // fly past the first roof, let go of everything and drop, then press G
    ({ sim }) => {
      const out = {}; fly(sim, () => R.roof >= 1 && st.x > -55);
      press('KeyE', false); keys.w = keys.shift = false; let i = 0; while (Q.now && i++ < 1200) sim(DT); out.lost = !Q.now; out.afterS = +(i * DT).toFixed(2); out.fellAt = [+st.x.toFixed(1), +(st.base + st.y).toFixed(1)];
      press('KeyG', true); sim(.5); out.retry = !!Q.now && [st.x, st.base + st.y, st.z].map(v => +v.toFixed(1)).join('/') + ' ' + st.mode + ' clock ' + R.t.toFixed(1);
      Q.reset(); return JSON.stringify(out);
    },
    // every 6 m of the way, at swinging height (6 m up, or 3 m under the market's lower roofs), E must find something to hold
    ({ sim }) => {
      quiet(); Q.reset(); const bad = []; let n = 0;
      for (let l = 0; l < ROUTE.length - 1; l++) { const [ax, az] = ROUTE[l], [bx, bz] = ROUTE[l + 1], len = hypot(bx - ax, bz - az); for (let u = 0; u < len; u += 6) {
        const x = ax + (bx - ax) * u / len, z = az + (bz - az) * u / len; if (hypot(x - GOAL.x, z - GOAL.z) < 16) continue;
        let ok = false; n++;
        for (const h of [6, 3]) { if (ok) break; for (const m of ctx.mods) m.reset?.(); quiet(); st.x = x; st.z = z; st.yaw = atan2(bx - ax, bz - az); st.base = ctx.city.floor(x, z, 1); st.y = h; st.vx = Math.sin(st.yaw) * 9; st.vz = Math.cos(st.yaw) * 9; st.vy = 0; ctx.go('air', .1); face(bx, bz); view.yaw = st.yaw + PI;
        press('KeyE', true); sim(DT * 2); ok = st.mode === 'swing'; press('KeyE', false); }
        if (!ok) bad.push(x.toFixed(0) + ',' + z.toFixed(0));
      } }
      for (const m of ctx.mods) m.reset?.(); return `cable found at ${n - bad.length} of ${n} points` + (bad.length ? '; none at ' + bad.join(' ') : '');
    }
  ];
  while (tests.length < 10) tests.push(() => 'unused');
  // pictures: stop when he has got this far east (or south on the last leg)
  const shot = (done) => ({ sim, draw }) => {
    fly(sim, () => done());
    const v = hypot(st.vx, st.vz), yaw = v > 3 ? atan2(st.vx, st.vz) : st.yaw;
    view.yaw = yaw + PI; view.orb = 0; view.pitch = .14; view.dist = 5.2; view.up = .42 + Math.max(0, st.y * .2); FOV[0] = 55; cam.fov = 55; cam.updateProjectionMatrix(); view.x = st.x; view.z = st.z; view.y = st.base + st.y + 1.2;
    draw(0, true); view.up = 0; FOV[0] = 34; return { drawn: true };
  };
  tests.push(shot(() => st.x > -112), shot(() => st.x > -20), shot(() => st.x > 40), shot(() => st.x > 70 && st.z < -60));
  return tests;
}
