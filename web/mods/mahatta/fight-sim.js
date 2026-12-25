// A quarrel over the turn: words, chest to chest, shoving, collars, wild swings, a ring of onlookers; the boss or the hero ends it. Nobody gets hurt.
// the town files of the city in use (game.js sets KH_TOWN before the mods load; node tests have none)
const T = `../../${globalThis.KH_TOWN || 'town'}`;
const { BAYS } = await import(`${T}/plan.js`);
import { depart, toWorld, toLocal } from './drive.js';
import { EXITS, BODIES } from './folk-sim.js';
import { L } from './lines.js';
const { hypot, min, max, abs, floor, sin, cos, atan2, PI } = Math;

// open ground with room for two men, the boss, him and a ring: aisles and the ends of the lot, no bench, post or bin (checked again when it starts)
const SPOTS = [[-15, 105, 'west'], [-22.5, 104.75, 'west'], [-44.5, 105, 'west'], [-55.5, 105, 'west'], [-14.5, 120.5, 'east'], [-23, 120.75, 'east'], [-32.5, 120, 'east'], [-46, 120.5, 'east'], [-54.5, 119.5, 'east'], [-39.5, 96.25, null], [-15.5, 112, null], [-15, 95.25, null], [-16, 131.5, null]];
const CLEAR = 3;
const WAIT_BOSS = 25;

export function makeFights(S, opts) {
  const W = S.W, F = S.folk, rg = S.rg, pick = S.pick;
  const Q = { now: null, next: opts.now ? 2 : rg(95, 150), near: 0, count: 0, taken: null };
  const set = (f, stage) => { f.stage = stage; f.t = 0; f.sub = 0; };
  const say = (who, l, secs, a) => S.say(who, l, secs, a);

  // how far it is from a point to the nearest thing standing: walls, benches, posts, bins, vans
  const room = Q.room = (x, z) => { let m = 9; for (const [x0, x1, z0, z1] of W.boxes) m = min(m, hypot(max(x0 - x, 0, x - x1), max(z0 - z, 0, z - z1)));
    for (const v of S.vans) { const [lx, lz] = toLocal(v, x, z); m = min(m, hypot(max(abs(lx) - v.spec.hx, 0), max(abs(lz) - v.spec.hz, 0))); } return m; };
  function start() {
    const h = W.hero;
    const free = SPOTS.filter(s => (!s[2] || !S.lanes[s[2]]) && room(s[0], s[1]) >= CLEAR).map(s => [hypot(s[0] - h.x, s[1] - h.z), s]).sort((a, b) => (a[0] < 4) - (b[0] < 4) || a[0] - b[0]);
    if (!free.length) return false;
    const [x, z, lane] = free[0][1], f = Q.now = { x, z, lane, stage: 'gather', t: 0, sub: 0, d: 1.5, calm: 0, angry: 0, ring: [], shoveAt: null, engaged: false, helped: false, lineT: 0, line: 0, held: [] };
    if (lane) S.lanes[lane] = 'fight';
    // they stand side on to him
    let ux = -(z - h.z), uz = x - h.x; const l = hypot(ux, uz) || 1; ux /= l; uz /= l; if (lane || abs(ux) > .5) { ux = ux >= 0 ? 1 : -1; uz = 0; } f.ux = ux; f.uz = uz;
    const near = F.agents.filter(a => a.kind === 'driver' && a.rest && !a.anim).sort((a, b) => hypot(a.x - x, a.z - z) - hypot(b.x - x, b.z - z)).slice(0, 2);
    while (near.length < 2) { const e = [...EXITS].sort((a, b) => hypot(a[0] - x, a[1] - z) - hypot(b[0] - x, b[1] - z))[near.length], a = F.make('driver', e[0], e[1], { arch: 'driver' + (near.length + 2) }); near.push(a); }
    [f.A, f.B] = near;
    if (f.A.arch === f.B.arch) f.B.arch = 'driver' + (1 + (+f.A.arch.slice(-1)) % 4);
    for (const [i, a] of near.entries()) { if (a.van) { f.held.push(a.van); a.van.held = true; a.van.driver = null; } a.kind = 'fighter'; a.rest = false; a.holds = null; a.anim = null; F.go(a, x + (i ? 1 : -1) * f.ux * .8, z + (i ? 1 : -1) * f.uz * .8, { jog: true }); }
    S.stats.fights++; Q.count++; W.emit('fight', { x, z });
    return true;
  }

  // the two of them, d apart round the middle, facing each other
  function hold(f, dt, d, k = 6) {
    for (const [a, s] of [[f.A, -1], [f.B, 1]]) { if (a.path || a.gone) continue; const tx = f.x + f.ux * s * d / 2, tz = f.z + f.uz * s * d / 2, e = min(1, dt * k); a.x += (tx - a.x) * e; a.z += (tz - a.z) * e; F.face(a, f.x - f.ux * s * .1, f.z - f.uz * s * .1, dt, 10); }
  }
  // the embrace: chest to chest, each a little to his own side so the heads pass cheek to cheek
  function hug(f, dt) {
    for (const [a, s] of [[f.A, -1], [f.B, 1]]) { if (a.path || a.gone) continue; const e = min(1, dt * 3), tx = f.x + f.ux * s * .2 - f.uz * s * .09, tz = f.z + f.uz * s * .2 + f.ux * s * .09;
      a.x += (tx - a.x) * e; a.z += (tz - a.z) * e; F.face(a, a.x - f.ux * s, a.z - f.uz * s, dt, 10); }
  }
  function ring(f) {
    if (f.ring.length >= 8) return;
    const h = W.hero, ha = atan2(h.x - f.x, h.z - f.z), taken = f.ring.map(a => a.ang);
    for (let k = 0; k < 12; k++) {
      const ang = rg(-PI, PI); if (abs(atan2(sin(ang - ha), cos(ang - ha))) < .75 || taken.some(t => abs(atan2(sin(ang - t), cos(ang - t))) < .5)) continue;
      const r = rg(2.35, 2.95), x = f.x + sin(ang) * r, z = f.z + cos(ang) * r; if (S.nav.blocked(x, z)) continue;
      // never the same body twice in one ring
      // ... and nobody who could be taken for the boss: the galabeyas stay out of his ring
      const used = new Set(['man_gala', 'man_gala2', ...f.ring.map(a => a.body)]);
      let a = F.agents.filter(p => (p.kind === 'wait' || p.kind === 'leave') && !p.anim && !used.has(p.body) && hypot(p.x - x, p.z - z) < 24).sort((p, q) => hypot(p.x - x, p.z - z) - hypot(q.x - x, q.z - z))[0];
      if (!a) { const left = BODIES.filter(b => !used.has(b)); if (!left.length) return; const e = F.exitFor(x, z); a = F.passenger(e[0], e[1], 'onlook'); a.body = pick(left); }
      a.kind = 'onlook'; a.ang = ang; a.then = null; a.holds = null; a.shows = W.rnd(); f.ring.push(a); F.go(a, x, z, { jog: true }); return;
    }
  }
  function onlookers(f, dt, over) {
    for (const a of f.ring) { if (a.path || a.gone) continue; F.face(a, f.x, f.z, dt, 4); if ((a.t -= dt) <= 0) { a.t = rg(2, 5); a.doing = over ? 'clap' : a.shows < .5 && !/gala|abaya|older|dress/.test(a.body) ? 'mq_film' : pick(['idle', 'idle', 'talk', 'mq_point', 'mq_stop']); } F.play(a, a.doing || 'idle'); }
    if ((f.crowdT = (f.crowdT ?? 6) - dt) <= 0 && f.ring.length && !over) { f.crowdT = rg(5, 8); say('crowd', pick(L.crowd), 2.2, pick(f.ring)); }
  }

  function end(f, how) { how = opts.end || how; set(f, 'end'); f.how = how; f.engaged = false; W.emit('fightEnd', { how, helped: f.helped }); Q.ended = how; }
  const anyEnd = () => { const r = W.rnd(); return r < .45 ? 'kiss' : r < .75 ? 'send' : 'drive'; };
  function callBoss(f) { set(f, f.tied ? 'tied' : 'boss'); f.bossGo = true; F.bossTask('fight'); F.boss.path = null; say('crowd', L.crowd[1], 2, f.ring[0]); }
  function bossTo(f, dt) {
    const b = F.boss; if (hypot(b.x - f.x, b.z - f.z) > 1.1) { if (!b.path || (f.repath = (f.repath || 0) - dt) <= 0) { f.repath = 1.5; F.go(b, f.x - f.uz * .35, f.z + f.ux * .35, { jog: true }); } if (!f.shouted && hypot(b.x - f.x, b.z - f.z) < 9) { f.shouted = true; say('boss', L.run, 2.4, b); b.holds = 'whistle'; } return false; }
    b.path = null; return true;
  }

  function finish(f) {
    for (const a of f.ring) if (!a.gone) { a.kind = 'wait'; a.then = null; a.doing = null; const e = W.rnd() < .5; if (e) F.leave(a); else { a.goal = null; } }
    const back = a => { if (!a || a.gone) return; const v = f.held.find(v => v === a.van); if (v && S.vans.includes(v) && v.mode !== 'departing' && !v.driverIn && !v.driver) { a.kind = 'driver'; v.driver = a; const [x, z] = toWorld(v, v.spec.hx + .42, v.spec.hz - .5); F.go(a, x, z, { then: () => { a.rest = true; a.t = 0; a.next = 1; } }); } else { a.kind = 'leave'; F.leave(a); } };
    if (f.how !== 'drive') { if (f.how !== 'send') back(f.B); back(f.A); } else back(f.A);
    for (const v of f.held) { v.held = false; if (!v.driver) v.driverIn = true; }
    if (f.lane && S.lanes[f.lane] === 'fight') S.lanes[f.lane] = null;
    if (F.B.task === 'fight') F.bossTask('idle', { t: 4 });
    const helped = f.helped; Q.now = null; Q.next = rg(240, 360); Q.near = 0;
    if (helped) S.later(1, () => thank());
  }
  function thank() {
    const h = W.hero, b = F.boss; if (hypot(b.x - h.x, b.z - h.z) > 30) return;
    F.bossTask('held'); F.go(b, h.x + sin(h.yaw) * 1.3, h.z + cos(h.yaw) * 1.3, { jog: hypot(b.x - h.x, b.z - h.z) > 6 });
    let n = 0; const wait = () => { const h = W.hero, d = hypot(b.x - h.x, b.z - h.z); if (d > 2.2 && b.path && ++n < 40) { if (n % 5 === 0) F.go(b, h.x + sin(h.yaw) * 1.2, h.z + cos(h.yaw) * 1.2, { jog: true }); return S.later(.3, wait); } b.path = null; F.face(b, h.x, h.z, 1, 1); F.play(b, 'mq_thank'); b.holds = 'glass'; say('boss', L.thanks, 4.5, b); W.pay(20, 'thanks'); W.emit('mawqafHero', {}); S.later(3.5, () => F.bossTask('idle', { t: 2 })); };
    wait();
  }

  function ending(f, dt) {
    const { A, B } = f, b = F.boss, byBoss = F.B.task === 'fight';
    if (byBoss) { F.face(b, f.x, f.z, dt); if (!b.path) F.play(b, f.how === 'send' && f.t < 3 ? 'mq_point' : f.how === 'kiss' && f.t > 5 ? 'clap' : 'idle'); }
    if (f.how === 'kiss') {
      if (byBoss && !f.moved) { f.moved = true; F.go(b, f.x - f.uz * 1.2, f.z + f.ux * 1.2); }
      if (f.t < 3) { hold(f, dt, .82, 2); F.play(A, 'mq_shake'); F.play(B, 'mq_shake'); if (!f.sub) { f.sub = 1; say('driver', L.kiss2, 2.4, B); } }
      else if (f.t < 5.6) { hold(f, dt, .5, 2.5); F.play(A, 'mq_kiss'); F.play(B, 'mq_bow'); if (f.sub < 2) { f.sub = 2; say('driver', L.kiss, 2.8, A); } onlookers(f, dt, true); }
      else if (f.t < 8.4) { hug(f, dt); F.play(A, 'mq_hug'); F.play(B, 'mq_hug'); onlookers(f, dt, true); }
      else if (f.t < 10) { hold(f, dt, 1.1, 2); F.play(A, 'idle'); F.play(B, 'mq_thank'); onlookers(f, dt, true); }
      else finish(f);
    } else if (f.how === 'send') {
      if (f.sub === 0) { hold(f, dt, 1.7, 3); F.play(A, 'idle'); F.play(B, 'idle'); if (f.t > .6) { f.sub = 1; say('boss', L.send, 2.6, b); } }
      else if (f.sub === 1) { if (f.t > 3) { f.sub = 2; f.tied = null; W.emit('untie', {}); say('driver', L.sent, 2.4, B); B.kind = 'leave'; B.speed = 1; F.leave(B); } }
      else { if (!A.path) { F.play(A, f.t < 5 ? 'mq_thank' : 'idle'); } onlookers(f, dt, false); if (f.t > 6.5) finish(f); }
    } else {   // one drives off angrily
      if (f.sub === 0) { hold(f, dt, 1.8, 3); F.play(B, 'mq_argue1'); F.play(A, 'idle'); if (f.t > .5 && !f.said) { f.said = true; say('driver', L.angry, 2.6, B); } if (f.t > 2.2) { f.sub = 1; f.car = angryVan(f, B); if (!f.car) { f.sub = 3; B.kind = 'leave'; B.speed = 2; F.leave(B); } else { const v = f.car; v.held = true; const [x, z] = toWorld(v, v.spec.hx + .45, v.spec.hz - 1.25); F.go(B, x, z, { jog: true, then: () => { B.kind = 'driver'; B.van = v; v.driver = B; B.anim = { t: 0, dur: .9, out: false }; B.inside = true; F.play(B, 'mq_board'); f.sub = 2; } }); } } }
      else if (f.sub === 2) { const v = f.car, lane = S.laneKey(v.bay); if (v.driverIn && (!S.lanes[lane] || S.lanes[lane] === 'fight' && lane === f.lane)) { if (lane === f.lane) f.lane = null; S.lanes[lane] = v; v.dest = v.dest < 0 ? 0 : v.dest; v.path = depart(v.bay, v.type, lane === 'west' ? 45 : 150); v.s = 0; v.hint = 0; v.mode = 'departing'; v.doorWant = 0; v.speedMul = 1.55; v.held = false; S.navDirty = true; S.say('driver', L.angry, 2, v); f.sub = 3; f.t = 0; } else if (f.t > 40) { f.sub = 3; f.car.held = false; } }
      if (f.sub >= 3) { if (!A.path) F.play(A, 'idle'); if (byBoss && !b.path) F.play(b, 'mq_stop'); onlookers(f, dt, false); if (f.t > 4) finish(f); }
    }
  }
  function angryVan(f, B) {
    const ok = v => v && S.vans.includes(v) && !v.path && (v.mode === 'static' || v.mode === 'wait') && !S.leaning.has(v.bay);
    if (ok(f.held.find(v => v === B.van))) return B.van;
    return S.vans.filter(ok).sort((a, b) => hypot(a.x - f.x, a.z - f.z) - hypot(b.x - f.x, b.z - f.z))[0];
  }

  Q.update = dt => {
    const f = Q.now, h = W.hero;
    if (!f) { if (hypot(h.x + 33, h.z - 112) < 45) Q.near += dt; if (Q.near >= Q.next && !S.jobs.now) { if (!start()) Q.near = Q.next - 4; } return; }
    f.t += dt; const { A, B } = f, dh = hypot(h.x - f.x, h.z - f.z);
    const fighting = ['words', 'chest', 'shove', 'grab', 'swing'].includes(f.stage);
    if (f.stage !== 'gather' && f.stage !== 'end') { if (f.ring.length < 8 && (f.ringT = (f.ringT ?? 3) - dt) <= 0) { f.ringT = .7; ring(f); } onlookers(f, dt, false); }
    if (fighting) {
      if (f.shoveAt !== null && !f.engaged) f.shoveAt += dt;
      if (f.shoveAt !== null && f.shoveAt > WAIT_BOSS && !f.engaged) return callBoss(f);
      if (f.engaged && dh > 3.4) f.engaged = false;
      if ((f.lineT -= dt) <= 0) { f.lineT = rg(2.4, 3.4); const i = f.stage === 'words' ? f.line % 3 : f.stage === 'chest' ? 2 : f.stage === 'shove' ? 3 : f.stage === 'grab' ? 4 : 1 + f.line % 4; say('driver', L.turnFight[i], 2.2, f.line % 2 ? B : A); f.line++; }
    }
    switch (f.stage) {
      case 'gather': if (!A.path && !B.path || f.t > 20) { for (const a of [A, B]) a.path = null; set(f, 'words'); } break;
      case 'words': if (!f.engaged) { hold(f, dt, 1.45); const turn = floor(f.t / 1.6) % 2; F.play(A, turn ? 'talk' : 'mq_argue1'); F.play(B, turn ? 'mq_argue1' : 'mq_stop'); if (f.t > 8) set(f, 'chest'); } break;
      case 'chest': if (!f.engaged) { hold(f, dt, .6, 3); F.play(A, 'mq_argue2'); F.play(B, 'mq_argue2'); if (f.t > 6) { set(f, 'shove'); f.shoveAt = 0; } } break;
      case 'shove': if (!f.engaged) { const turn = floor(f.t / 1.3) % 2, u = (f.t / 1.3) % 1; hold(f, dt, .7 + (u > .3 ? .75 * min(1, (u - .3) * 4) * (1 - max(0, u - .7) * 2) : 0), 8); F.play(A, turn ? 'mq_stagger' : 'mq_shove'); F.play(B, turn ? 'mq_shove' : 'mq_stagger'); if (f.t > 8) set(f, 'grab'); } break;
      case 'grab': if (!f.engaged) { const s = sin(f.t * 3); hold(f, dt, .58, 5); A.x += f.uz * s * dt * .25; B.x += f.uz * s * dt * .25; A.z -= f.ux * s * dt * .25; B.z -= f.ux * s * dt * .25; F.play(A, 'mq_grab'); F.play(B, 'mq_grab'); if (f.t > 6) set(f, 'swing'); } break;
      case 'swing': if (!f.engaged) { const turn = floor(f.t / 1.15) % 2; hold(f, dt, .95 + .25 * sin(f.t * 2.7), 7); F.play(A, turn ? 'mq_block' : 'mq_swing'); F.play(B, turn ? 'mq_swing' : 'mq_block'); } break;
      case 'boss': { if (!bossTo(f, dt)) { const turn = floor(f.t / 1.2) % 2; hold(f, dt, .9, 4); F.play(A, turn ? 'mq_block' : 'mq_swing'); F.play(B, turn ? 'mq_swing' : 'mq_block'); break; } set(f, 'holding'); f.sub = 0; F.play(F.boss, 'mq_holdback'); F.boss.x = f.x; F.boss.z = f.z; break; }
      case 'holding': { const b = F.boss; hold(f, dt, 1.75, 5); b.x += (f.x - b.x) * min(1, dt * 6); b.z += (f.z - b.z) * min(1, dt * 6); F.face(b, f.x - f.uz * 3, f.z + f.ux * 3, dt); if (f.t < 3.4) { F.play(b, 'mq_holdback'); F.play(A, f.t < 1.2 ? 'mq_stagger' : 'mq_argue1'); F.play(B, f.t < 1.2 ? 'mq_stagger' : 'mq_argue1'); }
          else { F.play(b, 'mq_stop'); F.play(A, 'idle'); F.play(B, 'idle'); if (!f.sub) { f.sub = 1; say('boss', L.verdict, 3.2, b); } if (f.t > 6.8) end(f, anyEnd()); } break; }
      case 'tied': { const t = f.tied, o = t === A ? B : A; F.play(t, 'mq_tied'); if (!o.path) { F.face(o, t.x, t.z, dt, 4); F.play(o, f.t < 1 ? 'mq_stagger' : 'idle'); } if (bossTo(f, dt)) { F.face(F.boss, t.x, t.z, dt); F.play(F.boss, 'mq_argue1'); f.sub += dt; if (f.sub > 1.8) { if (t === A) { f.A = B; f.B = t; } end(f, 'send'); } } break; }
      case 'shock': F.play(A, 'mq_stagger'); F.play(B, 'mq_stagger'); hold(f, dt, 1.8, 2); if (f.t > 2.4) { if (F.B.task !== 'fight') F.bossTask('fight'); if (bossTo(f, dt) || f.t > 9) end(f, W.rnd() < .5 ? 'drive' : 'kiss'); } break;
      case 'end': ending(f, dt); break;
    }
    // ---------- him between them
    if (f.engaged && ['words', 'chest', 'shove', 'grab', 'swing'].includes(f.stage)) pushing(f, dt);
  };

  // every couple of seconds they go for each other: G held at that moment throws both back a step
  const BEAT = 2.3, FROM = .95, TO = 1.75;
  Q.beat = () => { const f = Q.now; if (!f || !f.engaged) return null; const p = (f.beat % BEAT) / BEAT; return { p, from: FROM / BEAT, to: TO / BEAT, calm: f.calm, now: f.beat % BEAT > FROM && f.beat % BEAT < TO }; };
  function pushing(f, dt) {
    const before = f.beat % BEAT; f.beat += dt; const u = f.beat % BEAT, window = u > FROM && u < TO, base = 1.15 + f.calm * .35;
    if (u < FROM) { hold(f, dt, base + .15, 4); F.play(f.A, 'mq_argue1'); F.play(f.B, 'mq_argue1'); f.got = 0; f.done = false; }
    else if (window) { if (!f.done) { hold(f, dt, base - .5, 7); F.play(f.A, 'mq_shove'); F.play(f.B, 'mq_shove'); } if (Q.g && Q.gAt > f.time - (u - FROM) - .4) f.got += dt; if (f.got >= .32 && !f.done) { f.done = true; f.calm++; f.flash = .9; say('hero', L.hero, 1.6, W.hero); W.emit('pushApart', { calm: f.calm }); } }
    if (f.done && u >= FROM) { hold(f, dt, base + .65, 6); F.play(f.A, 'mq_stagger'); F.play(f.B, 'mq_stagger'); }
    else if (u >= TO) { hold(f, dt, base, 4); F.play(f.A, 'mq_argue2'); F.play(f.B, 'mq_argue2'); }
    f.time += dt;
    if (f.calm >= 3 && u > TO + .3) { f.helped = true; if (F.B.task !== 'fight') F.bossTask('held'); end(f, W.rnd() < .8 ? 'kiss' : 'drive'); F.bossTask('idle', { t: 6 }); }
  }

  // ---------- what he does
  Q.g = false; Q.gAt = -9;
  const open = f => f && !['end', 'tied', 'shock', 'gather', 'holding'].includes(f.stage);
  Q.canStep = () => open(Q.now) && !Q.now.engaged && hypot(W.hero.x - Q.now.x, W.hero.z - Q.now.z) < 1.9 && W.hero.y < .8;
  Q.key = down => { const f = Q.now; Q.g = down; if (down && f) Q.gAt = f.time || 0;
    if (down && Q.canStep()) { f.engaged = true; f.beat = 0; f.time = 0; Q.gAt = -9; f.got = 0; f.done = false; if (f.stage === 'boss') { set(f, 'swing'); F.bossTask('idle', { t: 30 }); } return true; }
    return !!(f && f.engaged); };
  // his cable ties one of them
  Q.tie = () => { const f = Q.now; if (!open(f)) return null; const h = W.hero; if (hypot(h.x - f.x, h.z - f.z) > 9) return null; const t = hypot(f.A.x - h.x, f.A.z - h.z) < hypot(f.B.x - h.x, f.B.z - h.z) ? f.A : f.B; f.tied = t; f.helped = true; f.engaged = false; callBoss(f); say('driver', L.tied, 2.6, t); W.emit('tied', { a: t }); return t; };
  Q.boom = (x, z) => { const f = Q.now; if (!open(f) || hypot(x - f.x, z - f.z) > 9) return false; f.helped = true; f.engaged = false; set(f, 'shock'); say('crowd', L.boom, 2.4, f.ring[0] || f.A); for (const a of f.ring) a.doing = 'mq_stagger', a.t = 1.2; return true; };
  return Q;
}
