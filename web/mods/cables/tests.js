// Numbers and pictures for the cables. Run: node tools/shot.mjs --page 'play.html?test&city&mods=cables' --times 500,501 --port 8811 --out work/cables/x
export function makeTests(ctx, M) {
  const { api, C, world, viewStep, lines } = M, { THREE, st, city, view, cam, crew, R, strike, jump, power, summon, H } = ctx, { hypot, abs, max, min, PI, sin, cos, atan2 } = Math;
  const DT = 1 / 120, py = () => st.base + st.y, E = on => api.key('KeyE', on), Rk = () => api.key('KeyR', true);
  const quiet = () => { for (const b of crew.bots) { b.down = -1e9; b.p.set(900, 0, 0); b.v.set(0, 0, 0); b.born = 1; } };
  const at = (x, z, yaw = 0) => { quiet(); st.x = x; st.z = z; st.yaw = yaw; st.base = city ? city.floor(x, z, 1) : 0; st.y = 0; view.yaw = yaw + PI; };
  const run = (t, step, watch) => { for (let i = 0; i < Math.round(t / DT); i++) { step(DT); watch?.(); } };
  const stuckIn = () => { const y = py(); if (!city) return y < -.01 ? 'under floor' : null; for (const h of [.2, .9, 1.5]) { const b = world.inside(st.x, y + h, st.z, -.08); if (b) return `inside box x${b.x0.toFixed(1)}..${b.x1.toFixed(1)} y${b.y1.toFixed(1)} z${b.z0.toFixed(1)}..${b.z1.toFixed(1)} at ${st.x.toFixed(1)}/${y.toFixed(1)}/${st.z.toFixed(1)} ${st.mode}`; } return y < -.01 ? 'below street ' + y.toFixed(2) : null; };
  // follow camera stand-in: behind him, or from a side
  const picture = (draw, off = .35, dist = 6.5, pitch = .06, raise = 0) => { view.yaw = st.yaw + PI + off; view.dist = dist; view.pitch = pitch; view.up = max(0, st.y * .2) + raise; draw(0, true); };
  const down = () => { E(false); };
  const chain = (step, secs, watch) => { at(-1, -98, 0); E(true); run(secs, step, watch); };

  const measure = ({ sim, reset, step }) => {
    const o = {};
    reset(); at(-1, -98); sim(10, { w: true, shift: true }); o.run10s_m = +hypot(st.x + 1, st.z + 98).toFixed(1); sim(0, { w: false, shift: false });
    reset(); at(-1, -98);
    let vmax = 0, hmax = 0, jumpMax = 0, extra = 0, sum = 0, n = 0, bad = null, last = [st.x, py(), st.z], lastV = [0, 0, 0], ground = 0, x0 = st.z;
    E(true); run(10, step, () => { const p = [st.x, py(), st.z], d = hypot(p[0] - last[0], p[1] - last[1], p[2] - last[2]), v = hypot(st.vx, st.vy, st.vz); if (d - v * DT > .06 && (o.jumps ||= []).length < 6) o.jumps.push(`${st.mode} d=${d.toFixed(2)} from ${last.map(q => q.toFixed(2))} to ${p.map(q => q.toFixed(2))} base ${st.base.toFixed(2)}`); jumpMax = max(jumpMax, d); extra = max(extra, d - v * DT); last = p; const h = hypot(st.vx, st.vz); vmax = max(vmax, h); hmax = max(hmax, p[1]); sum += h; n++; if (st.mode === 'ground') ground += DT; bad ||= stuckIn(); });
    down(); o.swing10s_m = +(st.z - x0).toFixed(1); o.avgSpeed = +(sum / n).toFixed(1); o.topSpeed = +vmax.toFixed(1); o.topHeight = +hmax.toFixed(1); o.cables = C.stat.swings; o.misses = C.stat.misses; o.secondsOnGround = +ground.toFixed(2); o.largestStepCm_120Hz = +(jumpMax * 100).toFixed(1); o.largestUnexplainedCm = +(extra * 100).toFixed(1); o.stuck = bad; o.endX = +st.x.toFixed(1);
    // the same without holding: press, ride up, let go, press again
    reset(); at(-1, -98); let t = 0, held = 0, seq = [];
    E(true); for (let i = 0; i < 1200; i++) { step(DT); t += DT; if (st.mode === 'swing' && C.sw) { held += DT; if (held > .5 && st.vy > 3) { E(false); held = 0; seq.push(py().toFixed(1) + '@' + hypot(st.vx, st.vz).toFixed(0)); } } else if (st.mode === 'air' && !C.held && st.vy < 1) { E(true); held = 0; } else if (st.mode === 'ground' && !C.held) E(true); else if (st.mode === 'ground') { E(false); E(true); } }
    down(); o.tapChain10s_m = +(st.z + 98).toFixed(1); o.releases_height_speed = seq.join(' ');
    return JSON.stringify(o);
  };

  const random = ({ sim, reset, step }) => {
    let s = 12345; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    const bad = [], o = { swings: 0, zips: 0, noZipFound: 0, zipEndErrorsCm: 0, endedStuck: 0, framesStuck: 0 }; let worst = 0, extra = 0, what = '';
    for (let k = 0; k < 40; k++) {
      reset();
      const alley = k % 8 === 6, cross = k % 8 === 7;
      const x = alley ? 14 + r() * 40 : cross ? -50 + r() * 100 : -8.6 + r() * 17.2, z = alley ? -41 + (r() - .5) * 3 : cross ? 43 + (r() - .5) * 8 : -95 + r() * 185;
      at(x, z, r() * 6.283);
      { const q = city.solve(st.x, st.z, .4, st.base, st.base + 1.7); st.x = q.x; st.z = q.z; st.base = city.floor(st.x, st.z, 1); }
      let was = stuckIn(); if (was) continue;
      let last = [st.x, py(), st.z], lastMode = st.mode, frames = 0, why = null; const watch = () => { const b = stuckIn(); if (b) { frames++; why ||= b; } const p = [st.x, py(), st.z]; const d = hypot(p[0] - last[0], p[1] - last[1], p[2] - last[2]); worst = max(worst, d); if (d - hypot(st.vx, st.vy, st.vz) * DT > extra) { extra = d - hypot(st.vx, st.vy, st.vz) * DT; what = `${lastMode}>${st.mode} ${d.toFixed(2)}`; } lastMode = st.mode; last = p; };
      if (k % 2 === 0) {
        o.swings++; const keysNow = { w: r() < .5, a: r() < .25, d: r() < .25 }; E(true); Object.assign(ctx.keys, keysNow);
        run(.3 + r() * 3.5, step, watch); E(false); run(.2 + r(), step, watch); if (r() < .7) { E(true); run(.3 + r() * 2, step, watch); E(false); }
        for (const q in ctx.keys) ctx.keys[q] = false; run(3, step, watch);
      } else {
        run(.2, step, watch); view.yaw = r() * 6.283; view.pitch = -.18 - 0; view.dist = 4.2; view.up = .42; view.x = st.x; view.y = py() + 1.3; view.z = st.z;
        // look up at a roof or balcony nearby
        const near = []; world.perches.near(st.x, st.z, 25, t => near.push(t)); if (!near.length) continue;
        const t = near[Math.floor(r() * near.length)]; view.yaw = atan2(st.x - t.x, st.z - t.z); cam.position.set(st.x + sin(view.yaw) * 4, py() + 1.8, st.z + cos(view.yaw) * 4); cam.lookAt(t.x, t.y, t.z); cam.updateMatrixWorld();
        const before = C.stat.zips; Rk(); if (C.stat.zips === before) { o.noZipFound++; run(1, step, watch); } else { o.zips++; const end = C.zip.end; run(1.6, step, watch); o.zipEndErrorsCm = max(o.zipEndErrorsCm, +(hypot(st.x - end.x, py() - end.y, st.z - end.z) * 100).toFixed(1)); }
      }
      if (stuckIn()) o.endedStuck++; if (frames) { o.framesStuck += frames; bad.push(k + ':' + why); }
    }
    o.largestStepCm_120Hz = +(worst * 100).toFixed(1); o.largestUnexplainedCm = +(extra * 100).toFixed(1); o.where = what; o.bad = bad.slice(0, 5);
    return JSON.stringify(o);
  };

  // after letting go, the old moves must still work
  const after = ({ reset, step }) => {
    const o = {};
    const go = (name, f) => { reset(); at(-1, -80); E(true); run(1.1, step); E(false); run(.35, step); const from = st.mode; f(); const saw = new Set([st.mode]); let flip = 0, heavy = false; run(6, step, () => { saw.add(st.mode); flip = max(flip, st.flip); heavy ||= st.heavy; }); o[name] = `${from}>${[...saw].join(',')}${flip ? ' flip' : ''}${heavy ? ' heavy' : ''} y${py().toFixed(2)}`; };
    go('space', () => jump()); go('F', () => power()); go('K', () => strike('kick')); go('H', () => summon());
    go('nothing', () => {});
    reset(); at(-1, -80); E(true); run(1, step); api.key('Space', true); o.spaceWhileSwinging = st.mode + ' dbl=' + st.dbl;
    reset(); at(-1, -80); summon(); run(1.6, step); const was = st.mode; E(true); run(.8, step); o.fromHorse = was + '>' + st.mode; E(false); run(3, step);
    reset(); quiet(); st.x = 0; st.z = 43; st.base = 0; view.yaw = 0; st.yaw = PI; const m0 = C.stat.misses; E(true); run(.3, step); o.crossStreetMissOrSwing = C.stat.misses > m0 ? 'miss' : st.mode; E(false); run(2, step);
    // yank
    reset(); at(0, -50); const b = crew.bots[0]; b.down = 0; b.born = 1; b.p.set(st.x, 0, st.z + 8); b.base = st.base; view.yaw = PI; view.dist = 4.2; view.pitch = .17; view.x = st.x; view.z = st.z; view.y = 1.3; cam.position.set(st.x, 2, st.z - 4.2); cam.lookAt(st.x, 1.2, st.z); cam.updateMatrixWorld(); Rk(); o.yankMode = st.mode; run(.6, step); o.yankDist = +hypot(b.p.x - st.x, b.p.z - st.z).toFixed(2); strike('punch'); run(.5, step); o.punchAfterYank = st.last?.hit ?? false;
    return JSON.stringify(o);
  };

  const camera = ({ reset, step, draw }) => {
    reset(); at(-1, -90); view.dist = 4.2; view.up = .42; const F = ctx.FOV[0]; E(true); let dmax = 0, fmax = 0, off = 9, worst = ''; const p = new THREE.Vector3();
    for (let i = 0; i < 600; i++) { step(DT); step(DT); viewStep(1 / 60); draw(1 / 60); dmax = max(dmax, view.dist); fmax = max(fmax, ctx.FOV[0]); p.set(st.x, py() + 1, st.z).project(cam); if (i > 30) { const m = 1 - max(abs(p.x), abs(p.y)); if (m < off) { off = m; worst = `t${(i / 60).toFixed(1)} ${st.mode} ndc ${p.x.toFixed(2)},${p.y.toFixed(2)} y ${st.y.toFixed(1)} base ${st.base.toFixed(1)} view ${view.x.toFixed(1)},${view.y.toFixed(1)},${view.z.toFixed(1)} him ${st.x.toFixed(1)},${py().toFixed(1)},${st.z.toFixed(1)}`; } } }
    E(false); for (let i = 0; i < 600; i++) { step(DT); step(DT); viewStep(1 / 60); }
    return JSON.stringify({ farthest: +dmax.toFixed(2), widestFov: +fmax.toFixed(1), closestToScreenEdge: +off.toFixed(2), worst, back: { dist: +view.dist.toFixed(3), up: +view.up.toFixed(3), fov: ctx.FOV[0], was: F }, mode: st.mode });
  };

  // ---- pictures
  const swingTo = (t, step) => { at(-1.5, -72, 0); E(true); run(t, step); };
  const shot = (t, off, dist, pitch, raise) => ({ reset, step, draw }) => { reset(); swingTo(t, step); picture(draw, off, dist, pitch, raise); };
  const released = ({ reset, step, draw }) => { reset(); at(-1.5, -72); E(true); let i = 0; while (!(st.mode === 'swing' && st.t > .8 && st.vy > 4) && i++ < 900) step(DT); E(false); run(.22, step); picture(draw, -1.2, 5.5); };
  const zipShot = (frac, off) => ({ reset, step, draw }) => {
    reset(); at(-2, -60, 0); run(.3, step);
    const near = []; world.perches.near(st.x, st.z, 30, t => { if (t.kind === 'balcony' && t.nx > 0 && t.z > st.z + 6 && t.z < st.z + 20 && t.y > 6 && t.y < 12) near.push(t); });
    const t = near[0] || { x: -9.4, y: 8, z: -48 }; cam.position.set(st.x + 1, 2, st.z - 4); cam.lookAt(t.x, t.y, t.z); cam.updateMatrixWorld(); Rk();
    if (!C.zip) throw new Error('no zip target ' + near.length);
    const d = C.zip.dur; run(frac > 1 ? frac : .09 + d * frac, step);
    if (frac > 1) { view.yaw = atan2(1, -.45); view.dist = 5; view.pitch = .06; view.up = 0; draw(0, true); } else picture(draw, off, 7, -.05);
  };
  const yankShot = T => ({ reset, step, draw }) => { reset(); at(0, -50); const b = crew.bots[0]; b.down = 0; b.born = 1; b.p.set(st.x, 0, st.z + 7); b.base = st.base; run(.1, step); cam.position.set(st.x, 2, st.z - 4.2); cam.lookAt(st.x, 1.2, st.z); cam.updateMatrixWorld(); Rk(); run(T, step); view.yaw = st.yaw - PI / 2 - .5; view.dist = 9.5; view.pitch = .2; st.aim = null; const b2 = crew.bots[0], mx = (st.x + b2.p.x) / 2, mz = (st.z + b2.p.z) / 2, hx = st.x, hz = st.z; st.x = mx; st.z = mz; const ax = hx, az = hz; draw(0, true); st.x = ax; st.z = az; R.render(ctx.S, cam); };
  // one swing as a contact sheet: every tile is a frame, read left to right, top to bottom
  const sheet = (n, from, every, off, dist) => ({ reset, step, draw }) => {
    reset(); at(-1.5, -72); E(true); run(from, step);
    const W = R.domElement.width, Ht = R.domElement.height, k = n; R.setScissorTest(true);
    for (let i = 0; i < k * k; i++) { if (i) run(every, step); R.setViewport((i % k) * W / k, Ht - (Math.floor(i / k) + 1) * Ht / k, W / k, Ht / k); R.setScissor((i % k) * W / k, Ht - (Math.floor(i / k) + 1) * Ht / k, W / k, Ht / k); picture(draw, off, dist); }
    R.setScissorTest(false); R.setViewport(0, 0, W, Ht); return { drawn: true };
  };
  // what the player sees: the follow camera running with the game
  const follow = T => ({ reset, step, draw }) => { reset(); at(-1.5, -80); view.dist = 4.2; view.up = .42; view.pitch = .17; view.yaw = PI; view.x = st.x; view.z = st.z; view.y = 1.4; E(true); for (let i = 0; i < T * 60; i++) { step(DT); step(DT); view.yaw += Math.atan2(sin(atan2(st.vx, st.vz) + PI - view.yaw), cos(atan2(st.vx, st.vz) + PI - view.yaw)) * .04; viewStep(1 / 60); draw(1 / 60); } };
  const missShot = ({ reset, step, draw }) => { reset(); quiet(); at(40, -100, PI / 2); run(.2, step); E(true); run(.1, step); picture(draw, 1.3, 5, .1); };

  const markers = ({ reset, step, draw }) => { reset(); at(-1.5, -70); view.yaw = PI; run(1, step); ctx.keys.w = true; ctx.keys.shift = true; run(.8, step); ctx.keys.w = ctx.keys.shift = false; view.dist = 5; view.pitch = .05; view.up = .9; view.yaw = st.yaw + PI; draw(0, true); C.mark.t = 0; draw(0, true); };
  const roofZip = ({ reset, step, draw }) => {
    reset(); at(3, -60, -PI / 2); run(.3, step);
    const near = []; world.perches.near(st.x, st.z, 36, t => { if (t.kind === 'roof' && t.nx > 0 && abs(t.z - st.z) < 4 && t.y < 26) near.push(t); });
    const t = near[0]; cam.position.set(st.x + 4, 2, st.z); cam.lookAt(t.x, t.y, t.z); cam.updateMatrixWorld(); Rk(); if (!C.zip) throw new Error('no roof target ' + near.length); run(2.2, step);
    view.yaw = atan2(1, -.8); view.dist = 6; view.pitch = .22; view.up = 0; draw(0, true); if (st.cr < .5) { view.yaw = atan2(1, .8); draw(0, true); }
  };
  const timing = ({ reset, step }) => { reset(); at(-1.5, -60); run(.3, step); cam.position.set(-1.5, 3, -64); cam.lookAt(-9, 10, -45); cam.updateMatrixWorld(); let t = performance.now(); for (let i = 0; i < 100; i++) M.findAnchor(); const a = (performance.now() - t) / 100; t = performance.now(); for (let i = 0; i < 100; i++) M.findZip(); return JSON.stringify({ findAnchorMs: +a.toFixed(2), findZipMs: +((performance.now() - t) / 100).toFixed(2), counts: world.counts }); };

  return [measure, random, after, camera,
    shot(.12, 1.25, 6), shot(.75, 1.57, 7), shot(1.35, 1.57, 7), released, // 504-507 start, middle, end, release
    zipShot(.45, .9), zipShot(1.6), yankShot(.17), yankShot(.5), // 508-511
    sheet(3, .1, .17, 1.45, 6), sheet(3, .06, .1, .5, 4.5), follow(.9), follow(2.6), missShot, sheet(3, 1.5, .1, 1.45, 6), markers, roofZip, timing]; // 512-520
}
