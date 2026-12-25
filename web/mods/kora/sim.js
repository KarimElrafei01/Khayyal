// The match itself: ball, ten players, keepers, rules. No drawing and no three.js, so that a bot can play it in node.
// Team 0 attacks +x, team 1 (bibs) attacks -x. Player 4 is the hero's place (played by the computer until he joins).
import { PITCH as P, GOAL as G, LOW } from './layout.js';

const { hypot, atan2, sin, cos, abs, min, max, sign, PI, sqrt, exp } = Math;
export const cl = (x, a, b) => min(b, max(a, x)), wrap = a => atan2(sin(a), cos(a));
export const R = .11, DURATION = 180, TO_WIN = 3, HERO = 4;
const POST = .045, HW = G.w / 2;
// skill by level for the bibs side (and the fixed skill of the hero's side)
export const LEVELS = [
  { speed: 3.55, react: .34, aim: .78, steal: .80, keeper: .80, think: .36, dive: 3.3 },
  { speed: 3.95, react: .26, aim: .55, steal: 1.0, keeper: 1.0, think: .28, dive: 3.8 },
  { speed: 4.35, react: .19, aim: .38, steal: 1.25, keeper: 1.15, think: .2, dive: 4.3 }];
const MATE = { speed: 3.8, react: .29, aim: .65, steal: .9, keeper: .85, think: .28, dive: 3.8 };
// formation: role, place as a fraction of the pitch seen from the own goal (along, across)
const FORM = [['gk', .03, .5], ['def', .24, .22], ['def', .24, .78], ['mid', .48, .66], ['fwd', .66, .34]];

export function makeSim({ level = 1, rnd = Math.random, human = false } = {}) {
  const players = [], ball = { x: P.cx, y: R, z: P.cz, vx: 0, vy: 0, vz: 0, spin: 0, owner: -1, last: -1, lastTeam: 0, held: -1, roll: 0 };
  const S = { players, ball, score: [0, 0], time: 0, phase: 'kickoff', pt: 0, kickTeam: 0, level, human, friendly: false, events: [], stuck: 0, stats: { shots: [0, 0], saves: [0, 0], passes: [0, 0], steals: [0, 0], walls: 0, fouls: 0, outs: 0 }, over: false, winner: -1 };
  for (let t = 0; t < 2; t++) FORM.forEach(([role, a, c], k) => players.push({ i: t * 5 + k, team: t, role, form: [a, c], x: 0, z: 0, y: 0, vx: 0, vz: 0, yaw: t ? -PI / 2 : PI / 2, state: 'run', t: 0, dur: 0, cd: 0, noTouch: 0, think: rnd() * .3, tx: 0, tz: 0, run: 0, dive: 0, k: 1 + (rnd() - .5) * .12, call: 0 }));
  const isHero = p => S.human && p.i === HERO, skill = p => p.team ? LEVELS[S.level] : MATE;
  const gx = team => team ? P.x0 : P.x1, own = team => team ? P.x1 : P.x0, dir = team => team ? -1 : 1;
  const ev = (type, o = {}) => S.events.push({ type, x: ball.x, y: ball.y, z: ball.z, ...o });
  const dist = (a, b) => hypot(a.x - b.x, a.z - b.z);

  function formation(p, attacking) {
    const d = dir(p.team), [a, c] = p.form, len = P.x1 - P.x0, bx = (ball.x - own(p.team)) * d / len;          // where the ball is, seen from his own goal
    let along = a + (bx - .5) * .55 + (attacking ? .14 : -.06); along = p.role === 'def' ? cl(along, .08, .66) : p.role === 'fwd' ? cl(along, .34, .9) : cl(along, .2, .8);
    let across = c + ((ball.z - P.z0) / (P.z1 - P.z0) - .5) * .35; if (attacking) across = .5 + (across - .5) * 1.25;
    return [own(p.team) + d * along * len, cl(P.z0 + across * (P.z1 - P.z0), P.z0 + .7, P.z1 - .7)];
  }
  function kickoff(team) {
    S.phase = 'kickoff'; S.pt = 0; S.kickTeam = team; Object.assign(ball, { x: P.cx, y: R, z: P.cz, vx: 0, vy: 0, vz: 0, spin: 0, owner: -1, held: -1 });
    for (const p of players) { const d = dir(p.team), [, a, c] = FORM[p.i % 5]; let x = own(p.team) + d * min(a, .44) * (P.x1 - P.x0), z = P.z0 + c * (P.z1 - P.z0);
      if (p.team === team && p.role === 'fwd') { x = P.cx - d * .7; z = P.cz; } else if (p.team === team && p.role === 'mid') { x = P.cx - d * 1.6; z = P.cz + 2.2; }
      p.hx = x; p.hz = z; p.state = 'run'; p.cd = p.noTouch = 0; }
    ev('kickoff', { team });
  }
  const snapKickoff = () => { for (const p of players) { p.x = p.hx; p.z = p.hz; p.vx = p.vz = 0; p.yaw = p.team ? -PI / 2 : PI / 2; } };

  // ---- kicking
  function launch(p, vx, vy, vz, spin = 0, kind = 'kick') {
    Object.assign(ball, { vx, vy, vz, spin, owner: -1, held: -1, last: p.i, lastTeam: p.team }); p.noTouch = .4;
    if (ball.y < R) ball.y = R; ev(kind, { p: p.i, speed: hypot(vx, vy, vz) });
  }
  // send it so that it arrives near (tx, tz): ground pass with the friction taken into account, or a lob
  function passTo(p, m, lob = false, err = 0) {
    let tx = m.x + m.vx * .45, tz = m.z + m.vz * .45; tx += (rnd() - .5) * err; tz += (rnd() - .5) * err;
    tx = cl(tx, P.x0 + .4, P.x1 - .4); tz = cl(tz, P.z0 + .4, P.z1 - .4);
    const dx = tx - ball.x, dz = tz - ball.z, d = hypot(dx, dz) || 1;
    if (lob) { const T = cl(d / 7, .6, 1.2); launch(p, dx / T * .95, 4.9 * T - .2, dz / T * .95, 0, 'pass'); }
    else { const v = min(13, 3.6 + d * 1.05); launch(p, dx / d * v, d > 8 ? 1.1 : 0, dz / d * v, 0, 'pass'); }
    S.stats.passes[p.team]++; m.expect = 1.4;
  }
  // a shot at (z, y) on the goal line, speed v, curl spin
  function shootAt(p, z, y, v, spin = 0, kind = 'shot') {
    const X = gx(p.team), dx = X - ball.x, dz = z - ball.z, d = hypot(dx, dz) || 1, T = d / v;
    // the curl bends it sideways by about spin * v * T^2 / 2: aim off by as much the other way
    const bend = spin * v * T * T * .42; let ax = dx, az = dz; const nx = dz / d, nz = -dx / d; ax -= nx * bend; az -= nz * bend; const l = hypot(ax, az) || 1;
    launch(p, ax / l * v, cl((y - ball.y) / T + 4.9 * T, -1, 7.5), az / l * v, spin, kind); S.stats.shots[p.team]++;
  }

  // how open the line from (x, z) to (tx, tz) is for side `team`: metres of the nearest opponent to the line
  function lane(team, x, z, tx, tz, keeper = true) {
    const dx = tx - x, dz = tz - z, L2 = dx * dx + dz * dz || 1; let best = 9;
    for (const o of players) { if (o.team === team || !keeper && o.role === 'gk') continue; const u = cl(((o.x - x) * dx + (o.z - z) * dz) / L2, 0, 1); if (u < .06) continue; best = min(best, hypot(o.x - x - dx * u, o.z - z - dz * u)); }
    return best;
  }
  const nearestOpp = p => { let d = 99, q = null; for (const o of players) if (o.team !== p.team) { const e = dist(o, p); if (e < d) { d = e; q = o; } } return [d, q]; };
  function bestMate(p, wantForward = true) {
    let best = null, bs = -99; const d = dir(p.team);
    for (const m of players) { if (m.team !== p.team || m === p || m.role === 'gk' && wantForward) continue;
      const [open] = nearestOpp(m), l = lane(p.team, ball.x, ball.z, m.x, m.z), far = dist(p, m); if (far < 1.8) continue;
      let s = min(l, 2) * 2.2 + min(open, 3) * .8 + (m.x - p.x) * d * (wantForward ? .34 : .08) - abs(far - 6) * .12;
      if (isHero(m)) s += .9 + (m.call > 0 ? 4.5 : 0);
      if (s > bs) { bs = s; best = m; } }
    return best ? [best, bs] : [null, -99];
  }

  // ---- what a computer player does
  function think(p) {
    const K = skill(p), d = dir(p.team), b = ball, mine = b.owner === p.i, has = b.owner >= 0 ? players[b.owner].team : -1;
    if (mine) {
      const X = gx(p.team), far = hypot(X - p.x, P.cz - p.z), [near] = nearestOpp(p), keeper = players[(1 - p.team) * 5];
      const open = max(lane(p.team, b.x, b.z, X, P.cz - .9, false), lane(p.team, b.x, b.z, X, P.cz + .9, false));
      if (far < 10 && abs(P.cz - p.z) < far * .95 && (open > .45 || far < 5) && rnd() < .9 || far < 12.5 && open > 1.3 && rnd() < .2) {
        const side = keeper.z > P.cz ? -1 : 1, z = P.cz + side * (HW - .28) + (rnd() - .5) * K.aim * (1.2 + far * .22);
        p.act = { kind: 'shot', z, y: .2 + rnd() * rnd() * 1.6, v: 11 + rnd() * 3 + skill(p).steal * 2, spin: (rnd() - .5) * .6 }; p.state = 'kick'; p.t = 0; p.dur = .42; return; }
      const [m, s] = bestMate(p);
      if (m && (near < 1.35 && s > 1.6 || s > 5.6 && rnd() < .35 || isHero(m) && m.call > 0 && s > 2.5 || p.hold > 3)) { p.act = { kind: 'pass', m: m.i, lob: lane(p.team, b.x, b.z, m.x, m.z) < .5 && dist(p, m) > 5 && rnd() < .6 }; p.state = 'kick'; p.t = 0; p.dur = .3; return; }
      // carry it: toward goal, leaning away from whoever is in the way, and off the walls
      let ax = X - p.x - d * 2.5, az = P.cz - p.z + sin(S.time * .7 + p.i * 2.1) * 3; let l = hypot(ax, az) || 1; ax /= l; az /= l;
      for (const o of players) if (o.team !== p.team) { const ex = p.x - o.x, ez = p.z - o.z, e = hypot(ex, ez); if (e < 2.6 && e > .01) { const k = (2.6 - e) * .8 / e; ax += ex * k; az += ez * k * 1.4; } }
      if (p.z < P.z0 + 1.2) az += 1; if (p.z > P.z1 - 1.2) az -= 1; if (p.x < P.x0 + 1.2) ax += 1; if (p.x > P.x1 - 1.2) ax -= 1;
      l = hypot(ax, az) || 1; p.tx = p.x + ax / l * 2; p.tz = p.z + az / l * 2; p.run = near < 2.5 ? .93 : .8; return;
    }
    // the nearest of each side goes for a loose ball or presses the man who has it
    let rank = 0; const lead = q => { const e = hypot(b.x + b.vx * .35 - q.x, b.z + b.vz * .35 - q.z); return e + (isHero(q) ? 1.2 : 0); }, me = lead(p);
    for (const q of players) if (q.team === p.team && q !== p && q.role !== 'gk' && lead(q) < me) rank++;
    if (p.expect > 0 && b.owner < 0 || rank === 0 && has !== p.team) {
      const T = min(1.1, hypot(b.x - p.x, b.z - p.z) / (K.speed + 1.5)); p.tx = cl(b.x + b.vx * T * .8, P.x0 + .3, P.x1 - .3); p.tz = cl(b.z + b.vz * T * .8, P.z0 + .3, P.z1 - .3);
      if (has >= 0 && has !== p.team) { const o = players[b.owner]; p.tx = b.x - dir(p.team) * .3 + o.vx * .2; p.tz = b.z + o.vz * .2; }
      p.run = 1; return;
    }
    if (rank === 1 && has >= 0 && has !== p.team) { // cover: between the ball and his own goal
      p.tx = (b.x * 1.3 + own(p.team)) / 2.3; p.tz = (b.z * 1.5 + P.cz) / 2.5; p.run = .85; return;
    }
    const attacking = has === p.team || has < 0 && b.lastTeam === p.team, [fx, fz] = formation(p, attacking);
    p.tx = fx; p.tz = fz;
    if (attacking) { // step out of the shadow of a marker so that a pass can reach him
      const [e, o] = nearestOpp(p); if (e < 2 && o) { p.tx += d * 1.2; p.tz += sign(p.z - o.z || 1) * 1.8; } }
    else { let m = null, md = 3.2; for (const o of players) if (o.team !== p.team && o.role !== 'gk' && o.i !== b.owner) { const e = hypot(o.x - fx, o.z - fz); if (e < md) { md = e; m = o; } } if (m) { p.tx = m.x - d * .9; p.tz = m.z + (b.z - m.z) * .15; } }
    p.tz = cl(p.tz, P.z0 + .5, P.z1 - .5); p.run = hypot(p.tx - p.x, p.tz - p.z) > 3 ? .9 : .65;
  }

  function keeper(p, dt) {
    const K = skill(p), b = ball, X = own(p.team), d = dir(p.team), home = X + d * .45;
    if (b.held === p.i) { p.hold += dt; p.vx *= .8; p.vz *= .8; if (p.hold > 1.3) { const [m] = bestMate(p, false); b.held = -1; b.y = .9; const t = m || players[p.team * 5 + 1]; passTo(p, t, dist(p, t) > 8, .5); b.y = max(b.y, .5); p.state = 'kick'; p.t = 0; p.dur = .35; p.act = null; ev('throw', { p: p.i }); } return; }
    // is a shot on its way?
    const toward = b.vx * -d;                                   // speed toward his own line
    let shot = null;
    if (b.owner < 0 && toward > 4.5 && (b.x - X) * d > 0) { const T = (b.x - home) / -b.vx; if (T > 0 && T < 1.5) { const z = b.z + b.vz * T + b.spin * toward * T * T * .42 * d, y = max(R, b.y + b.vy * T - 4.9 * T * T); if (abs(z - P.cz) < HW + .35 && y < G.h + .25) shot = { z, y, T }; } }
    if (shot) {
      p.seen = (p.seen || 0) + dt;
      if (p.seen > K.react) {
        const off = shot.z - p.z;
        if (abs(off) > .5 && shot.T < .42 && p.state === 'run') { p.state = 'dive'; p.t = 0; p.dur = .85; p.dive = sign(off); p.dz = cl(off, -1.5, 1.5); ev('dive', { p: p.i }); }
        else if (p.state === 'run') { p.vx = (home - p.x) * 4; p.vz = cl(off * 6, -K.dive, K.dive); }
      }
    } else { p.seen = 0;
      if (p.state === 'run') {
        const inBox = (b.x - X) * d < 3.2 && abs(b.z - P.cz) < 3 && b.owner < 0 && hypot(b.vx, b.vz) < 5 && b.y < 1.6;
        const holder = b.owner >= 0 ? players[b.owner] : null, close = holder && holder.team !== p.team && (b.x - X) * d < 2.6 && abs(b.z - P.cz) < 2.4;
        const tx = inBox || close ? b.x : home + d * cl(((b.x - X) * d - 8) * .08, 0, .7), tz = inBox || close ? b.z : P.cz + cl((b.z - P.cz) * .5, -HW + .45, HW - .45);
        const ex = tx - p.x, ez = tz - p.z, e = hypot(ex, ez), v = min(K.speed * .9, e * 5); p.vx = e > .01 ? ex / e * v : 0; p.vz = e > .01 ? ez / e * v : 0;
        if (b.y < 1.9 && hypot(b.x - p.x, b.z - p.z) < .75 && p.noTouch <= 0 && (inBox || close)) { if (b.owner >= 0) { if (rnd() > .7) { p.noTouch = .5; return; } ev('smother', { p: p.i }); S.stats.saves[p.team]++; } catchBall(p); }
      }
    }
    // the save itself: the ball within reach of his hands
    if (b.owner < 0 && b.held < 0 && p.noTouch <= 0 && toward > 2) {
      const diving = p.state === 'dive' && p.t > .08 && p.t < .6, reach = (diving ? .95 : .5) * (.55 + .45 * K.keeper), dz = b.z - p.z, ahead = abs(b.x - p.x), along = diving ? cl(dz * p.dive, 0, reach) * p.dive : 0;
      if (ahead < .5 + toward * dt && abs(dz - along) < (diving ? .45 : reach) && b.y < (diving ? 1.5 : 2.05)) {
        const hard = hypot(b.vx, b.vy, b.vz); S.stats.saves[p.team]++; ev('save', { p: p.i, dive: diving });
        if (!diving && hard < 13 && rnd() < .8 * K.keeper || hard < 8) catchBall(p);
        else { b.vx = d * abs(b.vx) * (.25 + rnd() * .25); b.vz = b.vz * .4 + (dz >= 0 ? 1 : -1) * (2 + rnd() * 3); b.vy = abs(b.vy) * .4 + rnd() * 3; b.spin = 0; b.last = p.i; b.lastTeam = p.team; p.noTouch = .4; }
      }
    }
  }
  function catchBall(p) { Object.assign(ball, { held: p.i, owner: -1, last: p.i, lastTeam: p.team, vx: 0, vy: 0, vz: 0, spin: 0 }); p.hold = 0; if (p.state === 'dive') p.caught = true; }

  // ---- slide tackle (also the hero's)
  function slide(p, dx, dz) { const l = hypot(dx, dz) || 1; p.state = 'slide'; p.t = 0; p.dur = .75; p.sx = dx / l; p.sz = dz / l; p.got = false; p.cd = 2.5; ev('slide', { p: p.i }); }
  function slideStep(p) {
    const fx = p.x + p.sx * .65, fz = p.z + p.sz * .65;
    if (p.t < .5 && !p.got && ball.held < 0 && ball.y < .7 && hypot(ball.x - fx, ball.z - fz) < .75) {
      const o = ball.owner >= 0 ? players[ball.owner] : null; p.got = true; launch(p, p.sx * 6.5 + (rnd() - .5) * 2, .8, p.sz * 6.5 + (rnd() - .5) * 2, 0, 'tackle');
      if (o && o.team !== p.team) { S.stats.steals[p.team]++; stumble(o); }
      return;
    }
    if (p.t < .45 && !p.got) for (const o of players) { if (o.team === p.team || o.state !== 'run' || hypot(o.x - fx, o.z - fz) > .6) continue;
      stumble(o); // nobody is hurt: he hops over. From behind, on the man with the ball, it is a foul
      if (ball.owner === o.i && sin(o.yaw) * p.sx + cos(o.yaw) * p.sz > .55) foul(p, o); p.got = true; break; }
  }
  const stumble = o => { if (o.state !== 'run' && o.state !== 'kick') return; o.state = 'hop'; o.t = 0; o.dur = .7; o.noTouch = .7; if (ball.owner === o.i) ball.owner = -1; ev('hop', { p: o.i }); };
  function foul(p, o) { S.stats.fouls++; S.phase = 'free'; S.pt = 0; S.taker = o.i; Object.assign(ball, { x: cl(o.x, P.x0 + 1, P.x1 - 1), z: cl(o.z, P.z0 + .6, P.z1 - .6), y: R, vx: 0, vy: 0, vz: 0, owner: -1, spin: 0 }); ev('foul', { p: p.i, on: o.i }); }

  function goal(team) {
    S.score[team]++; S.phase = 'goal'; S.pt = 0; S.scorer = ball.last; S.goalTeam = team; ev('goal', { team, p: ball.last });
  }

  // ---- the ball
  function ballStep(dt) {
    const b = ball; if (b.held >= 0) { const k = players[b.held]; b.x = k.x + sin(k.yaw) * .3; b.z = k.z + cos(k.yaw) * .3; b.y = k.state === 'dive' ? .45 : 1.0; return; }
    const ox = b.x;
    b.vy -= 9.81 * dt; const v = hypot(b.vx, b.vz), air = exp(-dt * (.06 + .004 * v)); b.vx *= air; b.vz *= air; b.vy *= air;
    if (b.spin && v > 1) { const nx = b.vz / v, nz = -b.vx / v, a = b.spin * v * .85; b.vx += nx * a * dt; b.vz += nz * a * dt; b.spin *= exp(-dt * .9); }
    b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
    if (b.y <= R) { b.y = R; if (b.vy < -1.1) { if (b.vy < -2.5) ev('bounce', { v: -b.vy }); b.vy = -b.vy * .6; b.vx *= .88; b.vz *= .88; b.spin *= .6; } else { b.vy = 0; const s = hypot(b.vx, b.vz), k = s > 0 ? max(0, s - 1.35 * dt) / s : 0; b.vx *= k; b.vz *= k; } }
    // walls: the house along the south side reaches the sky; the little walls stop what is low, what flies over them is thrown back
    const bounce = (axis, at, s) => { const k = 'v' + axis; b[axis] = at; if (b[k] * s < 0) { if (abs(b[k]) > 1.5) { ev('wall', { v: abs(b[k]) }); S.stats.walls++; } b[k] = -b[k] * .72; if (axis === 'x') b.vz *= .9; else b.vx *= .9; b.spin *= .4; } };
    if (b.z < P.z0 + R) bounce('z', P.z0 + R, 1);
    if (b.z > P.z1 - R) { if (b.y < 1.7) bounce('z', P.z1 - R, -1); else return out(); }
    // the goals: posts, bar, net
    for (const [X, s, team] of [[P.x0, -1, 1], [P.x1, 1, 0]]) {
      const past = (b.x - X) * s, mz = abs(b.z - P.cz);
      for (const pz of [P.cz - HW, P.cz + HW]) { const dx = b.x - X, dz = b.z - pz, e = hypot(dx, dz); if (b.y < G.h + POST && e < R + POST && e > 1e-4) { const nx = dx / e, nz = dz / e, into = b.vx * nx + b.vz * nz; b.x = X + nx * (R + POST); b.z = pz + nz * (R + POST); if (into < 0) { b.vx -= 1.75 * into * nx; b.vz -= 1.75 * into * nz; if (-into > 3) ev('post'); } } }
      { const dx = b.x - X, dy = b.y - G.h, e = hypot(dx, dy); if (mz < HW && e < R + POST && e > 1e-4) { const nx = dx / e, ny = dy / e, into = b.vx * nx + b.vy * ny; b.x = X + nx * (R + POST); b.y = G.h + ny * (R + POST); if (into < 0) { b.vx -= 1.7 * into * nx; b.vy -= 1.7 * into * ny; if (-into > 3) ev('post'); } } }
      if (past > -R) {
        const inMouth = mz < HW && b.y < G.h, wasOut = (ox - X) * s > R;
        if (inMouth || wasOut && mz < HW + .02) { // in the net
          if (past > R && inMouth && S.phase === 'play') goal(team);
          if (past > G.depth - R) { b.x = X + s * (G.depth - R); b.vx *= -.12; b.vz *= .5; }
          if (past > 0 && mz > HW - R) { b.z = P.cz + sign(b.z - P.cz) * (HW - R); b.vz *= -.2; b.vx *= .6; }
          if (past > R && S.phase !== 'play') { b.vx *= exp(-dt * 5); b.vz *= exp(-dt * 5); }
        } else if (past > -R) { if (b.y < 2.6) bounce('x', X - s * R, -s); else if (past > .3) return out(); }
      }
    }
  }
  function out() { S.stats.outs++; const b = ball; S.phase = 'out'; S.pt = 0; ev('out'); b.backX = cl(b.x, P.x0 + 1.5, P.x1 - 1.5); b.backZ = P.z1 - .3; b.owner = -1; }

  // ---- one step. hero = {x, z, y, vx, vz, yaw, busy} when a person plays
  function step(dt, hero) {
    const b = ball; S.pt += dt;
    if (S.human && hero) { const h = players[HERO]; h.x = hero.x; h.z = hero.z; h.y = hero.y || 0; h.vx = hero.vx; h.vz = hero.vz; h.yaw = hero.yaw; if (h.state !== 'slide' && h.state !== 'hop') h.state = hero.busy || 'run'; }
    if (S.phase === 'out') { if (S.pt > .5 && S.pt < 1.3) { b.x += (b.backX - b.x) * min(1, dt * 8); b.z += (b.backZ - b.z) * min(1, dt * 8); b.y = 1.4; } if (S.pt >= 1.3) { b.x = b.backX; b.z = b.backZ; b.y = 1.3; b.vx = (rnd() - .5) * 2; b.vz = -4; b.vy = 1; b.spin = 0; S.phase = 'play'; ev('throwin'); } }
    if (S.phase === 'kickoff' && S.pt > 2) { S.phase = 'play'; ev('whistle'); }
    if (S.phase === 'goal' && S.pt > 4.2) { if (!S.friendly && (S.score[0] >= TO_WIN || S.score[1] >= TO_WIN)) finish(); else kickoff(1 - S.goalTeam); }
    if (S.phase === 'free' && S.pt > 1.6) { S.phase = 'play'; const t = players[S.taker]; if (!isHero(t)) { b.owner = t.i; t.noTouch = 0; t.hold = 0; } ev('whistle'); }
    if (S.phase === 'play') { S.time += dt; if (!S.friendly && S.time >= DURATION) finish(); }

    for (const p of players) {
      p.t += dt; p.cd -= dt; p.noTouch -= dt; p.expect -= dt; p.call -= dt;
      if (p.state !== 'run' && p.state !== 'hero' && p.t >= p.dur && !isHero(p)) { if (p.state === 'slide') { p.state = 'up'; p.t = 0; p.dur = .4; } else if (p.state === 'dive') { p.state = 'up'; p.t = 0; p.dur = .45; } else { p.state = 'run'; p.t = 0; } }
      if (p.state === 'slide') { const v = 6.6 * max(0, 1 - p.t / p.dur); if (!isHero(p)) { p.vx = p.sx * v; p.vz = p.sz * v; } slideStep(p); if (isHero(p) && p.t >= p.dur) p.state = 'run'; }
      if (isHero(p)) { if (p.state === 'hop' && p.t >= p.dur) p.state = 'run'; continue; }
      if (S.phase === 'kickoff' || S.phase === 'goal' || S.phase === 'over') {
        // walk to their places, or celebrate where they are
        let tx = p.hx, tz = p.hz; if (S.phase === 'goal' && S.pt < 2.6 || S.phase === 'over') { tx = p.x; tz = p.z; if (p.team === S.goalTeam && S.phase === 'goal' && players[S.scorer]?.team === S.goalTeam && p.i !== S.scorer) { const s = players[S.scorer]; if (dist(p, s) > 1.2) { tx = s.x; tz = s.z; } } }
        const ex = tx - p.x, ez = tz - p.z, e = hypot(ex, ez), v = min(S.phase === 'kickoff' ? 6 : 3, e * 4); p.vx = e > .05 ? ex / e * v : 0; p.vz = e > .05 ? ez / e * v : 0;
      } else if (p.role === 'gk' && b.owner !== p.i) { if (S.phase === 'play') keeper(p, dt); else { p.vx *= .9; p.vz *= .9; } }
      else if (S.phase === 'free') { let tx = p.x, tz = p.z; if (p.i === S.taker) { tx = b.x - dir(p.team) * .6; tz = b.z; } else if (p.team !== players[S.taker].team && hypot(p.x - b.x, p.z - b.z) < 3) { tx = p.x + (p.x - b.x); tz = p.z + (p.z - b.z) + .1; } const ex = tx - p.x, ez = tz - p.z, e = hypot(ex, ez), v = min(3, e * 4); p.vx = e > .05 ? ex / e * v : 0; p.vz = e > .05 ? ez / e * v : 0; }
      else if (p.state === 'run') {
        p.think -= dt; const K = skill(p);
        if (b.owner === p.i) p.hold = (p.hold || 0) + dt;
        if (p.think <= 0) { p.think = K.think * (.6 + .8 * rnd()); think(p); }
        const ex = p.tx - p.x, ez = p.tz - p.z, e = hypot(ex, ez), v = min(K.speed * p.k * (p.run || .8) * (b.owner === p.i ? .86 : 1), e * 4.5), m = min(1, dt * 7);
        p.vx += ((e > .05 ? ex / e * v : 0) - p.vx) * m; p.vz += ((e > .05 ? ez / e * v : 0) - p.vz) * m;
        // a foot in: stand tackle, sometimes a slide
        if (b.owner >= 0 && players[b.owner].team !== p.team && b.held < 0 && p.cd <= 0) {
          const e2 = hypot(b.x - p.x, b.z - p.z), o = players[b.owner];
          if (e2 < .9) { p.cd = .55; if (rnd() < .36 * K.steal * (isHero(o) ? .45 + S.level * .2 : 1)) { launch(p, (b.x - p.x) * 3 + (rnd() - .5) * 3, 0, (b.z - p.z) * 3 + (rnd() - .5) * 3, 0, 'tackle'); p.noTouch = .1; o.noTouch = .55; S.stats.steals[p.team]++; } }
          else if (e2 < 2 && e2 > 1.2 && rnd() < dt * .35 * K.steal && sin(o.yaw) * (o.x - p.x) + cos(o.yaw) * (o.z - p.z) < .3 * e2) slide(p, b.x + o.vx * .2 - p.x, b.z + o.vz * .2 - p.z);
        }
      } else if (p.state === 'kick') {
        p.vx *= exp(-dt * 4); p.vz *= exp(-dt * 4);
        if (p.act && p.t > p.dur * .45) { const a = p.act; p.act = null; if (b.owner === p.i) { if (a.kind === 'shot') shootAt(p, a.z, a.y, a.v, a.spin); else passTo(p, players[a.m], a.lob, skill(p).aim * .9); } }
      } else if (p.state === 'hop' || p.state === 'up') { p.vx *= exp(-dt * 5); p.vz *= exp(-dt * 5); }
      else if (p.state === 'dive') { const u = p.t / p.dur; p.vz = u < .55 ? p.dz * 2.6 : 0; p.vx = 0; }
      p.x += p.vx * dt; p.z += p.vz * dt;
      p.x = cl(p.x, P.x0 + (p.role === 'gk' ? .15 : .3), P.x1 - (p.role === 'gk' ? .15 : .3)); p.z = cl(p.z, P.z0 + .3, P.z1 - .3);
      // face the way they run, or the ball
      if (p.state !== 'slide' && p.state !== 'dive') { const sp = hypot(p.vx, p.vz), want = p.state === 'kick' && b.owner === p.i && p.act ? atan2(p.act.kind === 'shot' ? gx(p.team) - p.x : players[p.act.m].x - p.x, p.act.kind === 'shot' ? p.act.z - p.z : players[p.act.m].z - p.z) : sp > 1.2 && p.role !== 'gk' ? atan2(p.vx, p.vz) : S.phase === 'over' ? p.yaw : atan2(b.x - p.x, b.z - p.z); p.yaw += wrap(want - p.yaw) * min(1, dt * 10); }
      else if (p.state === 'slide') p.yaw = atan2(p.sx, p.sz);
      else p.yaw = atan2(dir(p.team), 0);
    }
    // nobody stands inside anybody else
    for (let i = 0; i < 10; i++) for (let j = i + 1; j < 10; j++) { const p = players[i], q = players[j], dx = q.x - p.x, dz = q.z - p.z, e = hypot(dx, dz); if (e >= .56 || e < 1e-4) continue; const push = (.56 - e) / e * (isHero(p) || isHero(q) ? 1 : .5), kp = isHero(p) ? 0 : 1, kq = isHero(q) ? 0 : 1; p.x -= dx * push * kp; p.z -= dz * push * kp; q.x += dx * push * kq; q.z += dz * push * kq; }

    // who has the ball
    if (S.phase === 'play' && b.held < 0) {
      if (b.owner >= 0) { const o = players[b.owner];
        if (o.noTouch > 0 || hypot(b.x - o.x, b.z - o.z) > 1.5 || o.state === 'slide' || o.state === 'hop' || b.y > .8) b.owner = -1;
      } else {
        let best = null, bd = 9;
        for (const p of players) { if (p.noTouch > 0 || p.state !== 'run' || p.role === 'gk' && abs(p.x - own(p.team)) < 3) continue; const reach = isHero(p) ? .8 : .58, fx = p.x + sin(p.yaw) * .25, fz = p.z + cos(p.yaw) * .25, e = hypot(b.x - fx, b.z - fz);
          if (e < reach && e < bd && b.y < .65 && (p.y || 0) < .3) { bd = e; best = p; } }
        if (best) { const rel = hypot(b.vx - best.vx, b.vz - best.vz);
          if (rel < (isHero(best) ? 12 : 8.5) + rnd() * 2) { b.owner = best.i; b.last = best.i; b.lastTeam = best.team; b.spin = 0; best.hold = 0; best.think = min(best.think, skill(best).react); ev('control', { p: best.i }); }
          else { const nx = b.x - best.x, nz = b.z - best.z, n = hypot(nx, nz) || 1, into = (b.vx * nx + b.vz * nz) / n; if (into < 0) { b.vx -= 1.4 * into * nx / n; b.vz -= 1.4 * into * nz / n; b.vy += 1 + rnd(); b.last = best.i; b.lastTeam = best.team; best.noTouch = .3; ev('block', { p: best.i }); } } }
        // a body in the way of a flying ball
        else if (hypot(b.vx, b.vz) > 5) for (const p of players) { if (p.noTouch > 0 || p.role === 'gk' || b.y > 1.7 + (p.y || 0) || hypot(b.x - p.x, b.z - p.z) > .3) continue; const nx = b.x - p.x, nz = b.z - p.z, n = hypot(nx, nz) || 1, into = (b.vx * nx + b.vz * nz) / n; if (into < 0) { b.vx -= 1.5 * into * nx / n; b.vz -= 1.5 * into * nz / n; b.spin = 0; b.last = p.i; b.lastTeam = p.team; p.noTouch = .3; ev('block', { p: p.i }); } break; }
      }
      if (b.owner >= 0) { // the dribble: the ball is nudged ahead of his feet and rolls there
        const o = players[b.owner], sp = hypot(o.vx, o.vz), a = .46 + sp * .035 + (sp > 1 ? .09 * sin(S.time * (6 + sp)) : 0), tx = o.x + sin(o.yaw) * a, tz = o.z + cos(o.yaw) * a, m = min(1, dt * (isHero(o) ? 16 : 13));
        b.vx += (o.vx + (tx - b.x) * 9 - b.vx) * m; b.vz += (o.vz + (tz - b.z) * 9 - b.vz) * m;
      }
    }
    if (S.phase !== 'out') { const n = max(1, Math.ceil(hypot(b.vx, b.vy, b.vz) * dt / .08)); for (let i = 0; i < n; i++) { ballStep(dt / n); if (S.phase === 'out') break; } }
    // never stuck: if the ball has hardly moved for five seconds of play, it is dropped in the open
    if (S.phase === 'play') { S.sx ??= b.x; S.sz ??= b.z; S.st = (S.st || 0) + dt; if (hypot(b.x - S.sx, b.z - S.sz) > 1) { S.sx = b.x; S.sz = b.z; S.st = 0; }
      if (S.st > 6) { S.stuck++; S.st = 0; ev('drop', { bx: b.x, bz: b.z, owner: b.owner, held: b.held }); Object.assign(b, { owner: -1, held: -1, x: P.cx + (b.x - P.cx) * .5, z: P.cz, y: 1.2, vx: 0, vy: 0, vz: 0 }); } } else { S.st = 0; S.sx = null; S.sz = null; }
    b.roll += hypot(b.vx, b.vz) * dt / R;
  }
  function finish() { S.phase = 'over'; S.pt = 0; S.over = true; S.winner = S.score[0] > S.score[1] ? 0 : S.score[1] > S.score[0] ? 1 : -1; S.goalTeam = S.winner; ball.owner = ball.held = -1; ev('over', { winner: S.winner }); }

  Object.assign(S, { step, kickoff, snapKickoff, passTo, shootAt, launch, slide, bestMate, lane, finish, formation, gx, own, dir });
  kickoff(rnd() < .5 ? 0 : 1); snapKickoff();
  return S;
}
