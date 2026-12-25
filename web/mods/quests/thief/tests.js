// The bot plays the whole challenge with a player's keys through the real physics; the thief also drives alone and is checked for contacts.
// tests: 0-4 full runs (five seeds), 5-6 the thief alone (150 s each), 7 escape, 8 giving up in every phase and fainting, 9 cost, 10-25 pictures, 26-28 more seeds
const { sin, cos, atan2, hypot, min, max, abs, PI, round } = Math;

import { NEED as M_NEED } from '../thief.js';
export function makeTests(ctx, Q, h) {
  const need = M_NEED;
  const { st, city, crew, view } = ctx, { C, T, START } = h;
  const press = (code, down = true) => { if (down) { if (ctx.mods.some(m => m.key?.(code, true))) return; if (code === 'Space') ctx.jump(); else if (code === 'KeyJ') ctx.strike('punch'); else if (code === 'KeyK') ctx.strike('kick'); else if (code === 'KeyF') ctx.power(); } else for (const m of ctx.mods) m.key?.(code, false); };
  const tap = code => { press(code); press(code, false); };
  const look = (x, z) => { view.yaw = atan2(st.x - x, st.z - z); view.orb = 0; };
  const at = (seed, sim) => { C.seed = seed * 1009 + 17; C.runs = 0; Q.put(START.x + .3, START.z - .5, 0); sim(.3); };
  const start = () => { const p = h.place; Q.step(0); tap('KeyG'); if (!C.on) throw new Error('G did not start it (mode ' + st.mode + ', off ' + hypot(st.x - p.x, st.z - p.z).toFixed(1) + ')'); };
  const lastSaid = []; let listening = false; const listen = () => { if (!listening) { listening = true; ctx.on('quest', e => lastSaid.push(e)); } lastSaid.length = 0; };

  // a way to run and swing after something that moves: follow where it went
  function makeBot(sim) {
    const trail = [[START.bx, START.z]]; let eDown = false, swingT = 0, gapT = 0, stuckT = 0, px = st.x, pz = st.z, checkT = 0, run = false, punchT = 0, detour = 0, turn = 1, hop = 0;
    const E = down => { if (down !== eDown) { press('KeyE', down); eDown = down; if (down) swingT = 0; else gapT = 0; } };
    const sees = (x, z) => city.ray(st.x, st.base + st.y + 1.4, st.z, x, 1.6, z, .3) > .99;
    const aimAlong = (pts, gx, gz) => { if (hypot(gx - st.x, gz - st.z) < 45 && sees(gx, gz)) return [gx, gz]; let n = 0, bd = 1e9; for (let i = 0; i < pts.length; i++) { const d = hypot(pts[i][0] - st.x, pts[i][1] - st.z); if (d < bd) { bd = d; n = i; } } let best = pts[min(pts.length - 1, n + 4)]; for (let i = n + 4; i < min(pts.length, n + 16); i++) if (sees(pts[i][0], pts[i][1])) best = pts[i]; return best; };
    return {
      trail, record(o) { const l = trail[trail.length - 1]; if (hypot(o.x - l[0], o.z - l[1]) > 3) trail.push([o.x, o.z]); },
      // one twentieth of a second of going towards (gx, gz); far = swing, near = run
      go(pts, gx, gz, far = 14) {
        const d = hypot(gx - st.x, gz - st.z), [ax, az] = aimAlong(pts, gx, gz); look(ax, az); const dt = .05; gapT += dt;
        // held up by something: hop it, and if that fails go round it
        if (detour > 0) { detour -= dt; view.yaw += turn * (detour > .5 ? 1.5 : .7); }
        if (hop > 0 && (hop -= dt) <= 0) press('Space');
        if ((checkT += dt) > 1.5) { stuckT = hypot(st.x - px, st.z - pz) < 2 && d > 3 ? stuckT + 1 : 0; px = st.x; pz = st.z; checkT = 0; }
        if (d > far && !stuckT || stuckT > 2 && d > 4) {
          if (st.mode === 'swing') { swingT += dt; if (swingT > .45 && st.vy > 3.5 || swingT > 2.2) E(false); }
          else if (!eDown && gapT > .18 && (st.mode === 'ground' || st.mode === 'air' && st.vy < 1)) E(true);
          else if (eDown) { swingT += dt; if (swingT > .5) E(false); }
        } else { E(false); if (stuckT && st.mode === 'ground' && checkT === 0) { press('Space'); hop = .22; if (stuckT > 1) { detour = 1.4; turn = stuckT % 4 < 2 ? 1 : -1; } } }
        sim(dt, { w: d > 1, shift: d > 4 });
      },
      fight() {
        E(false); let b = null, bd = 1e9; for (let i = 0; i < C.bots; i++) { const c = crew.bots[i]; if (c.state === 'gone' || c.hp <= 0 || c.broken) continue; const d = hypot(c.p.x - st.x, c.p.z - st.z) + (c.down ? 6 : 0); if (d < bd) { bd = d; b = c; } }
        if (!b) return sim(.05, { w: false, shift: false });
        const d = hypot(b.p.x - st.x, b.p.z - st.z); look(b.p.x, b.p.z); punchT -= .05;
        if (d < 2.6 && !b.down && punchT <= 0) { if ((b.state === 'wind' || b.state === 'strike') && b.t > .2) tap('KeyL'); else tap(st.combo % 4 === 3 ? 'KeyK' : 'KeyJ'); punchT = .2; }
        sim(.05, { w: d > 1.6, shift: d > 5 });
      },
      stop() { E(false); sim(.02, { w: false, shift: false }); }
    };
  }

  function play(seed, { sim, draw }) {
    listen(); at(seed, sim); start(); const bot = makeBot(sim), o = { seed }, mark = {}; let t = 0, phase = '', lookT = 0, minGap = 1e9, far = 0, tried = 0;
    while (C.on && t < 240) {
      if (C.phase !== phase) { phase = C.phase; mark[phase] = +Q.time.toFixed(1); if (phase === 'off') o.how = C.how; if (phase === 'return') { o.limit = C.limit; o.bagFromStart = round(hypot(h.bagAt.x - START.x, h.bagAt.z - START.z)); bot.back = [[h.bagAt.x, h.bagAt.z], ...bot.trail.slice().reverse()]; } }
      if (C.phase === 'chase') { const D = C.D; bot.record(D); const d = hypot(st.x - D.x, st.z - D.z); minGap = min(minGap, d); far = max(far, d);
        if (d < 17 && (lookT -= .05) <= 0 && !C.pull && C.near >= need) { lookT = .15; look(D.x, D.z); view.pitch = .12; draw(0, true); if (h.inReach()) { tap('KeyR'); tried++; } }
        bot.go(bot.trail, D.x, D.z, 10); }
      else if (C.phase === 'off' || C.phase === 'call' || C.phase === 'giveup') { bot.stop(); sim(.05); }
      else if (C.phase === 'fight') bot.fight();
      else if (C.phase === 'bag') bot.go(bot.trail, h.bagAt.x, h.bagAt.z, 25);
      else if (C.phase === 'return') { bot.go(bot.back, START.x, START.z, 14); o.left = +C.left.toFixed(1); }
      t += .05;
    }
    bot.stop(); const e = lastSaid[lastSaid.length - 1];
    if (C.on) o.stuck = { phase: C.phase, hero: [st.x, st.z, st.base + st.y, st.mode].map(v => v.toFixed?.(1) ?? v), bag: h.bagAt.toArray().map(v => +v.toFixed(1)), bikeAt: [h.K.x, h.K.z].map(v => +v.toFixed(1)), ray: [.5, 1.4, 2.5].map(y => +city.ray(st.x, y, st.z, h.bagAt.x, y, h.bagAt.z, .2).toFixed(2)), solveBag: (q => [q.x, q.z].map(v => +v.toFixed(1)))(city.solve(h.bagAt.x, h.bagAt.z, .3, 0, 1.5)), thiefAt: [T.x, T.z].map(v => +v.toFixed(1)), bots: crew.bots.map(b => [b.state, b.p.x.toFixed(1), (b.p.y ?? 0).toFixed(1), b.p.z.toFixed(1), round(b.hp), city.ray(st.x, 1.2, st.z, b.p.x, 1.2, b.p.z, .2) > .99].join(' ')), walk: [...Array(12)].map((_, i) => { const x = st.x + (h.bagAt.x - st.x) * i / 11, z = st.z + (h.bagAt.z - st.z) * i / 11, q = city.solve(x, z, .35, .1, 1.7); return hypot(q.x - x, q.z - z) > .05 ? (q.car ? 'C' : 'W') : '.'; }).join('') };
    return { ...o, result: e?.why || 'still running in ' + C.phase, total: +Q.time.toFixed(1), phases: mark, pulls: tried, farthest: round(far), health: ctx.mods.find(m => m.C?.health !== undefined)?.C.health ?? undefined };
  }

  // the thief with nobody after him: he floats high above, so nothing on the street reacts to him
  function alone(seed, secs, { step }) {
    listen(); at(seed, s => { for (let i = 0; i < s * 120; i++) step(1 / 120); }); start(); const o = { seed, seconds: secs, car: 0, wall: 0, parked: 0, person: 0, carInto: 0 }, was = {}; let still = 0, longest = 0, top = 0, sum = 0, n = 0, min9 = 99;
    const R = h.R, count = (k, on) => { if (on && !was[k]) o[k]++; was[k] = on; };
    for (let i = 0; i < secs * 120; i++) {
      const D = C.D; st.x = D.x; st.z = D.z; st.y = 40; st.vy = 0; st.mode = 'air'; step(1 / 120); if (!C.on) break;
      const over = D.overlap(); if (D.v > .3) count('car', over > .03); else count('carInto', over > .03);
      count('wall', R.onWall(D.x, D.z, .26)); count('parked', R.onParked(D.x, D.z, .2));
      const P = city.parts.people?.people || []; let near = false; if (D.v > .5) for (const p of P) if (hypot(p.x - D.x, p.z - D.z) < .5) { near = true; break; } count('person', near);
      still = D.v < .5 && D.v > -.5 ? still + 1 / 120 : 0; if (still > 8 && !o.stuckAt) { const e = D.route[0]; o.stuckAt = { x: +D.x.toFixed(1), z: +D.z.toFixed(1), yaw: +D.yaw.toFixed(2), why: D.why, free: D.free, d: +D.d.toFixed(2), kind: e.kind, road: e.road, turns: D.turns, near: city.parts.cars.dynamic.filter(c => hypot(c.x - D.x, c.z - D.z) < 8).map(c => [c.type, c.x.toFixed(1), c.z.toFixed(1), hypot(c.vx, c.vz).toFixed(1)].join(' ')), people: city.parts.people.people.filter(p => hypot(p.x - D.x, p.z - D.z) < 3).map(p => p.x.toFixed(1) + ' ' + p.z.toFixed(1)) }; } longest = max(longest, still); top = max(top, D.v); sum += D.v; n++;
    }
    const D = C.D; Object.assign(o, { metres: round(D.dist), meanSpeed: +(sum / n).toFixed(1), top: +top.toFixed(1), longestStop: +longest.toFixed(1), uTurns: D.turns, secondsInAlleys: round(D.narrowTime) }); Q.stop('quit'); return o;
  }

  const state = () => ({ on: C.on, bike: h.bike.root.visible, rider: h.rider.root.visible, bag: h.rider.bag.visible, obstacles: city.parts.cars.obstacles.length, crewAuto: crew.auto, bots: crew.bots.filter(b => b.state !== 'gone' && b.state !== 'parked').length, wrapped: ctx.mods.filter(m => m.key?.name === 'mine').length, mode: st.mode, q: Q.now?.id || null });
  const stepTo = (sim, phase, max_ = 20) => { for (let t = 0; t < max_ && C.phase !== phase && C.on; t += .1) sim(.1); return C.phase; };
  function toPhase(seed, phase, { sim }) {
    at(seed, sim); start(); sim(4); if (phase === 'chase') return; C.near = 99;
    h.knockOff('pull'); if (phase === 'off') { sim(.7); return; }
    stepTo(sim, 'call'); if (phase === 'call') { sim(.8); return; }
    stepTo(sim, 'fight'); if (phase === 'fight') { sim(1); return; }
    const god = ctx.mods.find(m => m.C?.god !== undefined); if (god) god.C.god = true;
    for (let i = 0; i < C.bots; i++) { crew.bots[i].hp = 0; crew.park(crew.bots[i]); }
    stepTo(sim, 'giveup'); if (god) god.C.god = false; if (phase === 'giveup') { sim(.7); return; }
    stepTo(sim, 'bag'); if (phase === 'bag') { sim(1.5); return; }
    st.x = h.bagAt.x; st.z = h.bagAt.z; st.base = city.floor(st.x, st.z, 1); sim(.2); if (phase === 'return') return;
  }

  // ---------- pictures, seen the way the player sees it
  // the player's camera, turned as little as needed so that nothing stands between it, the hero and the subject
  const shoot = (draw, x, z, pitch = .2, dist = 4.6, turn = .2) => { look(x, z); const base = view.yaw; view.pitch = pitch; view.dist = dist; const clear = a => { const cx = st.x + sin(a) * (dist + .5), cz = st.z + cos(a) * (dist + .5), y = st.base + st.y + 1.5 + Math.sin(pitch) * dist; return city.ray(st.x, st.base + st.y + 1.5, st.z, cx, y, cz, .35) >= 1 && city.ray(cx, y, cz, x, 1, z, .3) > .97; }; view.yaw = base + turn; for (let i = 0; i < 36; i++) { const a = base + turn + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * .17; if (clear(a)) { view.yaw = a; break; } } draw(0, true); return { drawn: true }; };
  // him a little behind and to one side of the thief, somewhere with a clear view
  const near = (side, back) => { const D = C.phase === 'chase' ? C.D : T, r = hypot(side, back), a0 = D.yaw + PI + Math.atan2(side, back); for (let i = 0; i < 40; i++) { const a = a0 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * .15, x = D.x + sin(a) * r, z = D.z + cos(a) * r; if (city.ray(D.x, 1.3, D.z, x, 1.6, z, .5) < 1 || city.ray(D.x, 1.3, D.z, D.x + sin(a) * (r + 4), 2.4, D.z + cos(a) * (r + 4), .3) < 1) continue; Object.assign(st, { x, z }); break; } st.base = city.floor(st.x, st.z, 1); st.y = 0; st.yaw = atan2(D.x - st.x, D.z - st.z); return D; };
  const close = ({ sim, draw }, o, side, dist, pitch = .1) => { sim(.008); const x = o.x, z = o.z, yaw = o.yaw; st.x = x; st.z = z; st.base = city.floor(x, z, 1); st.y = -.45; view.up = .42; view.dist = dist; view.pitch = pitch; view.yaw = yaw + side; ctx.hero.root.visible = false; draw(0, true); ctx.hero.root.visible = true; return { drawn: true }; };
  const picture = fn => env => { view.up = .42; return fn(env); };
  const ride = (env, secs) => { at(1, env.sim); start(); env.sim(secs); };
  const hold = env => { near(0, 0); env.sim(.02); };

  return [
    ...[1, 2, 3, 4, 5].map(seed => env => JSON.stringify(play(seed, env))),
    env => JSON.stringify(alone(11, 150, env)), env => JSON.stringify(alone(23, 150, env)), 
    // 7 escape
    ({ sim }) => { listen(); const before = city.parts.cars.obstacles.length; at(3, sim); start(); let t = 0, far = 0; while (C.on && t < 120) { sim(.5); t += .5; if (C.on) far = max(far, round(hypot(st.x - C.D.x, st.z - C.D.z))); } sim(.5); return JSON.stringify({ lost: lastSaid[0]?.why, after: t, farthest: far, obstaclesBefore: before, retryOffered: h.retry.on, state: state() }); },
    // 8 giving up in every phase, and fainting
    env => { listen(); const o = { before: null }; env.sim(.5); o.before = state(); for (const p of ['chase', 'off', 'call', 'fight', 'giveup', 'bag', 'return']) { toPhase(4, p, env); const was = C.phase; tap('KeyX'); env.sim(.5); o[p] = { was, ...state() }; }
      toPhase(4, 'fight', env); ctx.go('out', .1); env.sim(.3); o.faint = { why: lastSaid[lastSaid.length - 1]?.why, ...state() }; env.sim(5); o.faintRetry = h.retry.on; if (h.retry.on) { st.x = h.retry.x; st.z = h.retry.z; st.base = city.floor(st.x, st.z, 1); st.y = 0; env.sim(.2); tap('KeyG'); o.again = state(); Q.stop('quit'); }
      return JSON.stringify(o); },
    // 9 cost
    ({ sim, draw, step }) => { at(2, sim); start(); sim(4); const api = h.api, time = fn => { const t = performance.now(); for (let i = 0; i < 600; i++) fn(); return +((performance.now() - t) / 600).toFixed(3); };
      look(C.D.x, C.D.z); draw(0, true); const o = { stepMsPer60Hz: time(() => { api.step(1 / 120); api.step(1 / 120); }), drawMs: time(() => api.draw(1 / 60)), bikeTris: h.bike.tris, riderTris: h.rider.tris, bagTris: h.rider.bag.geometry.attributes.position.count / 3 };
      const R = ctx.R; R.info.autoReset = false; R.info.reset(); R.render(ctx.S, ctx.cam); const a = R.info.render.calls, at_ = R.info.render.triangles; const vis = [h.bike.root.visible, h.rider.root.visible, h.rider.bag.visible]; h.bike.root.visible = h.rider.root.visible = h.rider.bag.visible = false; R.info.reset(); R.render(ctx.S, ctx.cam); o.start = [START.x, START.z]; o.addedCalls = a - R.info.render.calls; o.addedTrisDrawnWithShadows = at_ - R.info.render.triangles; R.info.autoReset = true; [h.bike.root.visible, h.rider.root.visible, h.rider.bag.visible] = vis; Q.stop('quit'); o.idleStepMs = time(() => api.step(1 / 120)); return JSON.stringify(o); },
    // 10 the start, 11-13 the chase, 14 the pull, 15 the slide, 16 rolling, 17 the call, 18 surrender, 19 carrying it back; 20-22 close up
    picture(env => { ride(env, .9); return shoot(env.draw, C.D.x, C.D.z); }),
    picture(env => { ride(env, 3); near(.6, 9); env.sim(.02); return shoot(env.draw, C.D.x, C.D.z); }),
    picture(env => { ride(env, 5.5); near(-1, 7); env.sim(.02); return shoot(env.draw, C.D.x, C.D.z, .26); }),
    picture(env => { ride(env, 8); near(1.5, 6); env.sim(.02); return shoot(env.draw, C.D.x, C.D.z, .2); }),
    picture(env => { ride(env, 11); C.near = 99; near(1, 9); env.sim(.02); shoot(env.draw, C.D.x, C.D.z); h.tryPull(); env.sim(.14); return shoot(env.draw, C.D.x, C.D.z, .14, 4.6, .25); }),
    picture(env => { ride(env, 5); near(1, 10); env.sim(.02); h.knockOff('pull'); env.sim(.55); return shoot(env.draw, h.K.x, h.K.z, .2, 4.6, .15); }),
    picture(env => { ride(env, 5); near(1, 8); env.sim(.02); h.knockOff('pull'); env.sim(1.15); return shoot(env.draw, T.x, T.z, .2); }),
    picture(env => { toPhase(1, 'call', env); near(1.5, -6); env.sim(.02); return shoot(env.draw, T.x, T.z, .2, 4.6, .45); }),
    picture(env => { toPhase(1, 'bag', env); st.x = T.x + sin(T.yaw) * 3.6; st.z = T.z + cos(T.yaw) * 3.6; st.base = city.floor(st.x, st.z, 1); env.sim(.3); return shoot(env.draw, T.x, T.z, .26, 3.2, .65); }),
    picture(env => { toPhase(1, 'return', env); env.sim(.4); st.yaw = PI / 2; view.yaw = st.yaw + PI + .5; view.pitch = .15; view.dist = 3.2; env.draw(0, true); return { drawn: true }; }),
    // close up (the hero hidden and standing where the subject is, so the camera circles the subject): side, front quarter, sitting with hands up
    picture(env => { ride(env, 3.5); return close(env, C.D, PI / 2, 2.4); }),
    picture(env => { ride(env, 3.5); return close(env, C.D, .55, 2.6); }),
    picture(env => { toPhase(1, 'bag', env); return close(env, T, .6, 2.6); }),
    // 23 the slide from close by, 24 the roll, 25 the pull from the side
    picture(env => { ride(env, 11); C.near = 99; h.knockOff('pull'); env.sim(.34); return close(env, h.K, -1.2, 3.4, .25); }),
    picture(env => { ride(env, 11); C.near = 99; h.knockOff('pull'); env.sim(.95); return close(env, T, -1.3, 3, .3); }),
    picture(env => { ride(env, 11); C.near = 99; near(2, 8); env.sim(.02); shoot(env.draw, C.D.x, C.D.z); h.tryPull(); env.sim(.12); return shoot(env.draw, C.D.x, C.D.z, .2, 3.6, .5); }),
    picture(env => { toPhase(1, 'bag', env); st.x = T.x + sin(T.yaw + .5) * 2.4; st.z = T.z + cos(T.yaw + .5) * 2.4; st.base = city.floor(st.x, st.z, 1); env.sim(.01); shoot(env.draw, T.x, T.z, .15, .9, .5); return { drawn: true }; }),
    // 26 many seeds, short lines
    env => JSON.stringify((env.seeds || [6, 7, 8, 9, 10, 11, 12, 13, 14, 15]).map(seed => { const o = play(seed, env); if (C.on) Q.stop('quit'); env.sim(1); const r = { seed, result: o.result, total: o.total, back: o.phases.return ? +(o.total - o.phases.return).toFixed(1) : null, bag: o.phases.return ? +(o.phases.return - o.phases.bag).toFixed(1) : null }; if (o.stuck) r.stuck = o.stuck; return r; })),
    ...[1, 2].map(k => env => { const all = [...Array(14)].map((_, i) => k * 100 + i).map(seed => { const o = play(seed, env); if (C.on) Q.stop('quit'); env.sim(1); return o; }); return JSON.stringify({ runs: all.length, won: all.filter(o => o.result === 'won').length, bad: all.filter(o => o.result !== 'won').map(o => ({ seed: o.seed, result: o.result, stuck: o.stuck })) }); })
  ];
}
