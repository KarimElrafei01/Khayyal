// 500+n: 0 queues, 1 pose sheet front, 2 pose sheet back, 3 pose sheet side, 4 numbers: swing, 5 numbers: fight, 6 cost,
// 7-9 pictures: follow camera while swinging / after landing, 10-13 around a fight, 14 cafe, 15 drivers, 16 numbers: stunts and reset
import { queueMetric } from './qmetric.js';
import { onRoad } from './director.js';
export function makeTests(ctx, M) {
  const { THREE, st, crew, city, view, cam, R, S, keys } = ctx, { director, drivers, P, heard, mod } = M, { sin, cos, atan2, hypot, min, max, abs, PI } = Math, DT = 1 / 120, K = P.kit, list = K.list, W = director.W;
  const feature = code => (window.KH_MODS || []).find(m => m !== mod && m.key && code);
  const E = on => { for (const m of window.KH_MODS || []) if (m !== mod) m.key?.('KeyE', on); };
  const park = () => { if (crew.park) { crew.auto = false; for (const b of crew.bots) { crew.park(b); b.p.set(900, 0, 0); } } else for (const b of crew.bots) { b.down = -1e9; b.p.set(900, 0, 0); } };
  const at = (x, z, yaw = 0) => { park(); st.x = x; st.z = z; st.yaw = yaw; st.base = city.floor(x, z, 1); st.y = 0; view.yaw = yaw + PI; };
  const run = (t, step, watch, every = 12) => { for (let i = 0; i < Math.round(t / DT); i++) { step(DT); if (watch && !(i % every)) watch(i * DT); } };
  const inWall = p => city.boxes.some(b => b.y0 < 1 && b.y1 > .6 && p.x > b.x0 + .05 && p.x < b.x1 - .05 && p.z > b.z0 + .05 && p.z < b.z1 - .05);
  const acting = () => list.filter(p => p.state === 'act');
  // follows everybody who reacts: how many, how soon, where they end up
  const ledger = () => { const L = { first: null, maxAct: 0, ever: new Set(), modes: {}, wall: 0, road: new Map(), worstRoad: 0, starts: [] };
    L.watch = t => { const a = acting(); L.maxAct = max(L.maxAct, a.length); if (L.first === null && (a.length || list.some(p => p.look))) L.first = +t.toFixed(2);
      for (const p of a) { if (!L.ever.has(p)) { L.ever.add(p); L.starts.push(+t.toFixed(2)); } L.modes[p.mode] = (L.modes[p.mode] || 0) + 1; if (p.mode !== 'pose' && !p.onSeat && inWall(p)) L.wall++; }
      for (const p of list) { if (p.state === 'act' && onRoad(p.x, p.z)) { const v = (L.road.get(p) || 0) + .1; L.road.set(p, v); if (v > L.worstRoad) { L.worstRoad = v; L.who = p.mode; } } else L.road.delete(p); } };
    L.out = () => ({ peopleWhoReacted: L.ever.size, mostAtOnce: L.maxAct, firstAfter_s: L.first, startsSpread_s: L.starts.length ? [Math.min(...L.starts), +[...L.starts].sort((a, b) => a - b)[L.starts.length >> 1], Math.max(...L.starts)] : null, insideWallSamples: L.wall, longestOnRoad_s: +L.worstRoad.toFixed(1), thatOneWas: L.who });
    return L; };
  const away = () => acting().map(p => p.role + ':' + p.mode).join(' ');

  // ---------- pictures with a free camera
  const shoot = (draw, from, to, fov = 34) => { draw(0, true); cam.position.set(...from); cam.fov = fov; cam.updateProjectionMatrix(); cam.lookAt(...to); for (const m of window.KH_MODS) m.draw?.(0, true); R.render(S, cam); R.render(S, cam); return { drawn: true }; };
  const follow = (draw, yaw, dist = 6.5, pitch = .12, raise = 0) => { view.yaw = yaw; view.dist = dist; view.pitch = pitch; view.up = max(0, st.y * .2) + raise; draw(0, true); };
  // a line of different people, each doing one motion
  const POSES = ['point', 'pointUp', 'lookup', 'shade', 'clap', 'clapHi', 'cheerW', 'cheer1', 'cheer2', 'film', 'back', 'standup'];
  const lineup = (step, rows, phase = .25) => { at(-20, 43 - 0, 0); st.x = 0; st.z = -62; st.base = 0; park();
    const free = [...list], take = name => { const i = free.findIndex(p => K.assets.names[p.arch] === name); return free.splice(max(0, i), 1)[0]; };
    for (const p of list) { p.state = 'act'; p.mode = 'pose'; p.m = { t: 0 }; p.x = 60 + p.id; p.z = -90; p.onSeat = false; }
    const out = [];
    rows.forEach((row, r) => row.forEach(([who, clip, ph], i) => { const p = take(who); p.x = (i - (row.length - 1) / 2) * 1.15; p.z = -60 + r * 1.6; p.yaw = 0; p.y = 0; p.hy = p.hp = 0; K.replay(p, clip, ph ?? phase, 0, 0); p.lean = 0; p.vis = true; out.push(p); }));
    step(DT); step(DT); return out; };
  const SHEETS = [
    [['woman_abaya', 'cheerW', .25], ['woman_dress', 'clap', .5], ['woman_older', 'clapHi', .5], ['woman_tunic', 'point'], ['man_gala', 'cheer1'], ['man_gala2', 'cheer2'], ['teen', 'cheer2', .75], ['man_tee', 'cheer1', .75]],
    [['woman_abaya', 'pointUp'], ['woman_dress', 'cheerW', .75], ['woman_tunic', 'film'], ['woman_older', 'lookup'], ['man_gala', 'clap', 0], ['man_shirt', 'clapHi', .5], ['man_jacket', 'shade'], ['man_polo', 'back'] ]];
  const sheet = (row, side) => ({ step, draw }) => { lineup(step, [SHEETS[0].concat(SHEETS[1]).slice(row * 4, row * 4 + 4)]); st.z = -90; st.z = -90; step(DT); const d = 4.3; return shoot(draw, side === 'back' ? [0, 1.55, -60 - d] : side === 'side' ? [3.9, 1.6, -60 + 3.9] : [0, 1.55, -60 + d], [0, 1.1, -60], 34); };
  // ---------- numbers
  const swing = ({ sim, reset, step }) => {
    reset(); at(-1, -55, 0); sim(6); const L = ledger(), o = {}; let top = 0, tl = 0;
    const has = (window.KH_MODS || []).length > 1;
    if (has) { E(true); run(4, step, t => { top = max(top, st.y); L.watch(t); }); E(false); } else { ctx.jump(); run(6, step, L.watch); }
    o.swingTop_m = +top.toFixed(1); o.travelled_m = +(st.z + 55).toFixed(0); o.whileSwinging = L.out(); o.lookingWithoutStopping = list.filter(p => p.look && p.state !== 'act').length;
    const L2 = ledger(); run(10, step, t => { if (st.mode === 'ground') tl ||= t; o.peopleWithin26m = max(o.peopleWithin26m || 0, list.filter(p => hypot(p.x - st.x, p.z - st.z) < 26).length); L2.watch(t); }); o.landedAfter_s = +tl.toFixed(1); o.afterLanding = { ...L2.out(), celebrations: W.stats.celebrations, modes: Object.keys(L2.modes).join(' ') };
    let back = null; run(40, step, t => { if (back === null && !acting().length) back = +(t + 10).toFixed(1); }); o.allBackAfter_s = back; o.stillActing = away(); o.mood = +W.mood.toFixed(2); o.sounds = { ...heard }; o.honks = drivers?.log.honks; o.flashes = drivers?.log.flashes;
    return 'SWING ' + JSON.stringify(o); };

  const fightAt = (step, x, z, types = ['darter', 'darter', 'lobber']) => { at(x, z, 0); step(DT); if (!crew.revive) return false; crew.auto = false; crew.ai = true;
    crew.bots.forEach((b, i) => { crew.revive(b, types[i]); b.p.set(x + [-1.2, 1.4, .3][i], 0, z + [3.5, 4.5, 6.5][i]); b.base = city.floor(b.p.x, b.p.z, 1); b.cool = 2 + i; b.born = 1; }); return true; };
  const finish = () => { for (const b of crew.bots) { if (!crew.revive) { continue; } b.hp = 0; crew.hit(b, { push: 4, up: 3, ko: true, limb: 'foot.R' }, st.yaw); b.hp = 0; if (b.state !== 'down' && b.state !== 'dead') { b.state = 'dead'; b.down = 1e-4; b.t = 0; } } ctx.emit('hit', { x: st.x, y: 1, z: st.z, ko: true }); };
  const fight = ({ sim, reset, step }) => {
    reset(); at(-1, -40, 0); sim(6); const o = {}, L = ledger(); const C = window.KH_MODS; if (!fightAt(step, -5.5, -14)) return 'FIGHT needs ?mods=...,foes';
    const hold = () => { st.health = 100; }; let nearest = [];
    run(9, step, t => { hold(); L.watch(t); }); const F = W.fight, ds = list.filter(p => hypot(p.x - F.x, p.z - F.z) < 30).map(p => hypot(p.x - F.x, p.z - F.z)).sort((a, b) => a - b);
    o.during = { ...L.out(), modes: [...new Set(Object.keys(L.modes))].join(' '), within6m: ds.filter(d => d < 6).length, from6to11m: ds.filter(d => d >= 6 && d < 11).length, from11to24m: ds.filter(d => d >= 11 && d < 24).length, moodNow: +W.mood.toFixed(2) };
    finish(); const L2 = ledger(); run(12, step, L2.watch); o.afterWin = { ...L2.out(), wins: W.stats.wins, modes: Object.keys(L2.modes).join(' '), mood: +W.mood.toFixed(2) };
    let back = null; run(45, step, t => { if (back === null && !acting().length) back = +(t + 12).toFixed(1); }); o.allBackAfter_s = back; o.stillActing = away(); o.sounds = { ...heard }; o.honks = drivers?.log.honks; o.brakes = drivers?.log.brakes; o.flashes = drivers?.log.flashes;
    return 'FIGHT ' + JSON.stringify(o); };

  const stunts = ({ sim, reset, step }) => {
    reset(); at(-7.7, -20, 0); sim(8); const o = {}; const L = ledger();
    ctx.power(); run(5, step, L.watch); o.heroLanding = { ...L.out(), celebrations: W.stats.celebrations };
    reset(); park(); o.afterReset_acting = acting().length; o.lookingAfterReset = list.filter(p => p.look).length; sim(20);
    let worst = 0, stuck = 0; for (const p of list) if (p.role !== 'walk' && p.home) { const d = hypot(p.x - p.home.x, p.z - p.home.z); worst = max(worst, d); if (d > .3) { stuck++; o.offWho = `${p.role}/${p.state}/${d.toFixed(2)}`; } } o.staticOffHome = stuck; o.inWalls = list.filter(inWall).filter(p => p.state !== 'sit').length;
    // repeat five big moments in one spot and see that nothing piles up
    let w = 0, road = 0; const L3 = ledger(); for (let k = 0; k < 5; k++) { director.celebrate(st.x, st.z, 1); run(9, step, L3.watch); } run(40, step, L3.watch); o.fiveInARow = { ...L3.out(), stillActing: away(), mood: +W.mood.toFixed(2) };
    let close = 0; director.celebrate(st.x, st.z, 1); run(6, step); const a = acting(); for (const p of a) for (const q of a) if (p.id < q.id && hypot(p.x - q.x, p.z - q.z) < .45) close++; o.overlappingPairsInCrowd = close;
    { reset(); at(-7.7, -10, 0); sim(20); const b = busy(); at(b.x, b.z, 0); sim(6); const g = [], near = r => list.filter(p => hypot(p.x - st.x, p.z - st.z) < r).length; const before = [near(10), near(25)]; director.celebrate(st.x, st.z, 1);
      for (let i = 1; i <= 6; i++) { run(2, step); g.push(`${2 * i}s: within10m ${near(10)}, performing ${list.filter(p => p.mode === 'party').length}, coming ${list.filter(p => p.mode === 'gather').length}`); } o.gathering = { nearBefore_10m_25m: before, timeline: g }; }
    return 'STUNTS ' + JSON.stringify(o); };

  const cost = ({ sim, reset, step }) => {
    reset(); at(-1, -20, 0); sim(6); const hero = { x: st.x, y: 0, z: st.z, vx: 0, vz: 0, riding: false, busy: false }, o = {};
    const time = (n = 3000) => { let t = performance.now(); for (let i = 0; i < n; i++) { mod.step(DT); P.update(DT, st.time + i * DT, hero); } return (performance.now() - t) / n; };
    const scene = () => { director.reset(); drivers?.reset(); director.celebrate(st.x, st.z, 1); for (let i = 0; i < 360; i++) P.update(DT, st.time, hero); };
    const on = [], off = []; for (let k = 0; k < 4; k++) { scene(); on.push(time()); director.reset(); P.director = null; const t = performance.now(); for (let i = 0; i < 3000; i++) P.update(DT, st.time + i * DT, hero); off.push((performance.now() - t) / 3000); P.director = director; }
    const med = a => a.sort((x, y) => x - y)[1]; o.peopleStepWithCrowd_ms = +med(on).toFixed(4); o.peopleStepWithout_ms = +med(off).toFixed(4); o.added_ms = +(med(on) - med(off)).toFixed(4);
    scene(); draw0(); const calls = R.info.render.calls; if (drivers) { drivers.flash(drivers.coming(st.x, st.z, 99) >= 0 ? drivers.coming(st.x, st.z, 99) : 0, 2); o.glowDraws = 1; } o.drawCalls = calls;
    // the worst single step while a whole crowd decides where to go
    let worst = 0; director.reset(); drivers?.reset(); for (let k = 0; k < 4; k++) { director.celebrate(st.x, st.z, 1); for (let i = 0; i < 600; i++) { const t = performance.now(); mod.step(DT); P.update(DT, st.time, hero); worst = max(worst, performance.now() - t); } director.reset(); } o.worstSingleStep_ms = +worst.toFixed(2);
    // the same length of run without the director, to tell its spikes from the browser's own pauses
    { let w0 = 0; P.director = null; for (let i = 0; i < 2400; i++) { const t = performance.now(); P.update(DT, st.time, hero); w0 = max(w0, performance.now() - t); } P.director = director; o.worstSingleStepWithout_ms = +w0.toFixed(2); }
    { const all = []; director.reset(); for (let k = 0; k < 4; k++) { director.celebrate(st.x, st.z, 1); for (let i = 0; i < 600; i++) { const t = performance.now(); mod.step(DT); P.update(DT, st.time, hero); all.push(performance.now() - t); } director.reset(); } all.sort((x, y) => x - y); o.step99_9th_ms = +all[Math.floor(all.length * .999)].toFixed(2); }
    return 'COST ' + JSON.stringify(o); };
  let draw0 = () => {};
  const costWrap = h => { draw0 = () => h.draw(0, true); return cost(h); };

  // ---------- pictures in play, taken where people actually are
  const busy = () => { let best = null, n = -1; for (const p of list) { if (abs(p.x) < 6.3 || abs(p.x) > 9.3 || abs(p.z) > 70 || abs(p.z - 43) < 12) continue; let k = 0; for (const q of list) if (hypot(q.x - p.x, q.z - p.z) < 20) k += q.x * p.x > 0 ? 1.5 : 1; if (k > n) { n = k; best = p; } } return { x: Math.sign(best.x) * 7.6, z: best.z, side: Math.sign(best.x) }; };
  const prep = ({ sim, reset }) => { reset(); at(-7.7, -10, 0); sim(12); return busy(); };
  const centre = a => { let x = 0, z = 0; for (const p of a) { x += p.x; z += p.z; } return a.length ? [x / a.length, z / a.length] : [st.x, st.z]; };
  const over = (draw, x, z, side, back = 9, high = 3.4, fov = 46) => shoot(draw, [side * .5, high, z - back], [x, 1.1, z + 1], fov);
  const swingShot = (secs, lead, yawOff, dist, pitch) => h => { const b = prep(h); at(b.x * .2, b.z - lead, 0); h.sim(.1); E(true); run(secs, h.step); follow(h.draw, st.yaw + PI + yawOff, dist, pitch, 0); E(false); return { drawn: true }; };
  const landShot = h => { const b = prep(h); at(b.x, b.z - 2, 0); h.sim(6); ctx.power(); run(5.5, h.step); const [x, z] = centre(acting().filter(p => p.x * b.x > 0 && hypot(p.x - st.x, p.z - st.z) < 14)); return over(h.draw, x, z, b.side); };
  const groupShot = (secs, back, high, fov) => h => { const b = prep(h); at(b.x, b.z, 0); h.sim(6); director.celebrate(st.x, st.z, 1); run(secs, h.step); const [x, z] = centre(acting().filter(p => p.mode === 'party' && p.x * b.x > 0 && hypot(p.x - st.x, p.z - st.z) < 14)); return over(h.draw, x, z, b.side, back, high, fov); };
  const fightShot = (secs, win, mode) => h => { const b = prep(h); fightAt(h.step, b.x * .75, b.z - 5); run(secs, h.step); if (win) { finish(); run(win, h.step); }
    if (mode === 'follow') { follow(h.draw, st.yaw + PI + .5, 8, .35, .6); return { drawn: true }; }
    const F = W.fight, a = acting().filter(p => hypot(p.x - F.x, p.z - F.z) < 22), side = a.filter(p => p.x * b.x > 0), [x, z] = centre(side.length ? side : a), dx = F.x - x, dz = F.z - z, d = hypot(dx, dz) || 1;
    return shoot(h.draw, [mode === 'high' ? -b.side * 5 : F.x + dx / d * 4 - b.side * 2.5, mode === 'high' ? 9 : 3.6, F.z + dz / d * 4], [(x + F.x) / 2, .8, (z + F.z) / 2], mode === 'high' ? 62 : 52); };
  const cafe = secs => ({ sim, reset, draw, step }) => { reset(); const sit = list.filter(p => p.role === 'sit' && p.seat); const c = sit[0]; if (!c) return; at(c.x > 0 ? c.x - 3 : c.x + 3, c.z, 0); sim(3); W.mood = .9; director.celebrate(st.x, st.z, 1); run(secs, step);
    const y = c.seat.yaw || 0; return shoot(draw, [c.x + sin(y) * 4 + cos(y) * 2.2, 2.4, c.z + cos(y) * 4 - sin(y) * 2.2], [c.x, 1, c.z], 45); };
  const driver = ({ sim, reset, draw, step }) => { reset(); at(-1, -40, 0); sim(5); let i = -1, c; for (let t = 0; t < 40 && i < 0; t++) { sim(.5); i = drivers.coming(st.x, st.z, 24); } if (i < 0) return 'DRIVER no car came';
    let t = 0; while (t++ < 900) { step(DT); c = city.parts.cars.dynamic[i]; if (hypot(c.x - st.x, c.z - st.z) < 9) break; } drivers.flash(i, 8); step(DT); c = city.parts.cars.dynamic[i]; const fx = sin(c.yaw), fz = cos(c.yaw); return shoot(draw, [c.x + fx * 8 + fz * 2.4, 2, c.z + fz * 8 - fx * 2.4], [c.x, .9, c.z], 34); };
  const c_ = k => city.parts.cars.dynamic[k];
  const brake = ({ sim, reset, step }) => { reset(); park(); at(-7.8, -40, 0); sim(5); let i = -1; const o = {}; for (let t = 0; t < 60 && i < 0; t++) { sim(.5); at(-1.8, -40, 0); i = drivers.coming(-1.8, -40, 40); if (i >= 0 && (hypot(c_(i).vx, c_(i).vz) < 4 || hypot(c_(i).x + 1.8, c_(i).z + 40) < 18)) i = -1; if (i < 0) at(-7.8, -40, 0); }
    if (i < 0) return 'BRAKE no car'; const c = () => city.parts.cars.dynamic[i]; o.startDist = +hypot(c().x - st.x, c().z - st.z).toFixed(1); o.startSpeed = +hypot(c().vx, c().vz).toFixed(1); let gap = 99; run(6, step, () => { gap = min(gap, hypot(c().x - st.x, c().z - st.z) - c().hz); }); o.endSpeed = +hypot(c().vx, c().vz).toFixed(1); o.closest_m = +gap.toFixed(2); o.honks = drivers.log.honks; o.flashes = drivers.log.flashes;
    // now a passer-by is caught in the lane while he stands on the pavement
    reset(); park(); at(-7.8, -40, 0); sim(5); const p = list.find(q => q.role === 'walk' && !q.buddy && !q.follower); const hold = () => { p.state = 'act'; p.mode = 'pose'; p.m = { t: 0 }; p.x = -1.8; p.z = -40; };
    i = -1; for (let t = 0; t < 120 && i < 0; t++) { sim(.5); park(); hold(); const k = drivers.coming(-1.8, -40, 36); if (k >= 0 && hypot(c_(k).vx, c_(k).vz) > 2.5 && hypot(c_(k).x + 1.8, c_(k).z + 40) > 8) i = k; }
    if (i >= 0) { let g2 = 99; const v0 = hypot(c_(i).vx, c_(i).vz); for (let k = 0; k < 720; k++) { hold(); step(DT); g2 = min(g2, hypot(c_(i).x - p.x, c_(i).z - p.z) - c_(i).hz); } o.forPerson = { startSpeed: +v0.toFixed(1), endSpeed: +hypot(c_(i).vx, c_(i).vz).toFixed(1), closest_m: +g2.toFixed(2) }; }
    return 'BRAKE ' + JSON.stringify(o); };

  const closeShot = (secs, who) => h => { const b = prep(h); at(b.x, b.z, 0); h.sim(6); director.celebrate(st.x, st.z, 1); W.mood = .9; run(secs, h.step);
    const a = list.filter(p => p.mode === 'party').map(p => [p, list.filter(q => q.mode === 'party' && hypot(q.x - p.x, q.z - p.z) < 3).length * 10 - hypot(p.x - st.x, p.z - st.z)]).sort((x, y) => y[1] - x[1]); const p = a[who]?.[0] || a[0]?.[0]; if (!p) return;
    const y = p.yaw; const t = abs(p.x + sin(y + .45) * 3.6) < abs(p.x + sin(y - .45) * 3.6) ? .45 : -.45, cx = Math.sign(p.x) * min(9, max(5, abs(p.x + sin(y + t) * 3.6))); return shoot(h.draw, [cx, p.y + 1.75, p.z + cos(y + t) * 3.6], [p.x, p.y + 1.15, p.z], 40); };
  const fleeShot = secs => h => { const b = prep(h); at(b.x, b.z, 0); h.sim(6); fightAt(h.step, b.x * .8, b.z - 2.5); run(secs, h.step); const a = list.filter(p => p.mode === 'flee' || p.mode === 'back' || p.mode === 'flinch').sort((p, q) => hypot(p.x - st.x, p.z - st.z) - hypot(q.x - st.x, q.z - st.z)); const p = a[0]; if (!p) return;
    return shoot(h.draw, [p.x - b.side * 3.4, 2.3, p.z + (p.z > st.z ? 4 : -4)], [p.x, 1, p.z], 48); };
  // the game's own sound bank builds our voices; mute keeps them silent
  const sounds = () => { const x = ctx.sfx; x.unlock(); const names = ['c_cheerM', 'c_cheerW', 'c_cheerT', 'c_gaspM', 'c_gaspW', 'c_murmur', 'c_clap']; const t = performance.now(); for (const n of names) x.play(n, { g: 0 }); const o = { state: x.state, askedToPlay: names.filter(n => x.log[n]).length, error: x.log.error || null, buildFirstTake_ms: +((performance.now() - t) / names.length).toFixed(1) };
    const v0 = x.voices; x.mute(true); for (const n of names) x.play(n, {}); o.voicesStartedWhileMuted = x.voices - v0; x.mute(false); return 'SOUND ' + JSON.stringify(o); };
  return [({ sim }) => 'QUEUE ' + JSON.stringify(queueMetric(ctx, sim, 100)),
    ...[0, 1, 2, 3].flatMap(r => [sheet(r, 'front'), sheet(r, 'back')]),
    swing, fight, stunts, costWrap,
    swingShot(2.2, 22, .5, 9, .4), swingShot(3, 30, -.5, 11, .5), landShot, groupShot(6, 7, 2.6, 40), groupShot(8, 11, 5, 45),
    fightShot(3.5, 0, 'follow'), fightShot(5, 0, 'high'), fightShot(5, 0, 'street'), fightShot(3, 6.5, 'street'),
    cafe(.7), cafe(3.5), driver, brake, closeShot(3, 0), closeShot(4.5, 1), closeShot(5.5, 2), fleeShot(1.6), fleeShot(2.6), sounds];
}
