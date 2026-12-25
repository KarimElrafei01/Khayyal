// Who reacts, when, and how. Plugs into web/city/people.js as people.director: begin() reads what he is doing,
// person() decides for each passer-by (each with their own delay and nerve), act() moves the ones who are reacting.
const { sin, cos, atan2, hypot, min, max, abs, PI, sign, floor } = Math, TAU = PI * 2, cl = (x, a, b) => x < a ? a : x > b ? b : x;
const wrap = a => atan2(sin(a), cos(a));
export const onRoad = (x, z) => abs(x) < 6.05 || abs(z - 43) < 4.05;
const GONE = new Set(['gone', 'parked', 'down', 'dead', 'broken']);

export function makeDirector(ctx, P, say, honkFor) {
  // in the big city (web/town) the people module hands over its own geometry as kit.geo; without it this is the two streets of web/city
  const { st, crew, city } = ctx, K = P.kit, list = K.list, rnd = K.rnd, G = K.geo, road = G ? G.road : onRoad, rg = (a, b) => a + (b - a) * rnd(), pick = a => a[floor(rnd() * a.length)];
  // each person's own temper
  for (const p of list) p.c = { keen: rnd(), bold: rnd(), slow: rg(.15, .9), rate: rg(.86, 1.16), seen: 0, cool: 0, due: 0, what: null, glance: 0 };
  const W = { time: 0, mood: .25, sky: { up: false, id: 0, air: 0, top: 0, ground: 0, x: 0, y: 0, z: 0 }, fight: { on: false, id: 0, x: 0, z: 0, quiet: 0, hot: -9, kos: 0, foes: new Set() }, party: [], spots: [], stats: { reacted: 0, celebrations: 0, fights: 0, wins: 0, stunts: 0, gasps: 0 } };
  const F = W.fight, S = W.sky;

  // ---------- the ground
  // cafe chairs are not solid to people, so keep reacting passers-by out of them
  const seatGrid = new Map(), seatKey = (i, j) => i * 4096 + j; for (const s of city.parts.street?.seats || []) { const k = seatKey(floor(s.x / 4), floor(s.z / 4)); (seatGrid.get(k) || seatGrid.set(k, []).get(k)).push(s); }
  const atSeat = (x, z, m) => { for (let i = floor((x - m) / 4); i <= floor((x + m) / 4); i++) for (let j = floor((z - m) / 4); j <= floor((z + m) / 4); j++) { const a = seatGrid.get(seatKey(i, j)); if (a) for (const s of a) if (abs(s.x - x) < m && abs(s.z - z) < m) return true; } return false; };
  const free = (x, z, m = .45) => !K.blocked(x, z, m) && (G ? G.open(x, z) : x > -78 && x < 78 && z > -105 && z < 105);
  const pathOK = (ax, az, bx, bz) => { const d = hypot(bx - ax, bz - az), n = Math.ceil(d / .45); let left = road(ax, az); for (let i = 1; i <= n; i++) { const x = ax + (bx - ax) * i / n, z = az + (bz - az) * i / n, r = road(x, z); if (!r) left = false; else if (!left) return false; if (i > 1 && !free(x, z, .3)) return false; if (i * d / n > 1.3 && atSeat(x, z, .5)) return false; } return true; };
  const nearPavement = p => G ? G.pavement(p) : Math.abs(p.z - 43) < 7 && abs(p.x) > 9.5 ? [p.x, p.z < 43 ? 37.5 : 48.5] : [(p.x < 0 ? -1 : 1) * rg(7, 8.4), p.z];
  // a free spot on the pavement between r0 and r1 from (cx, cz), reachable in a straight walk
  function spot(p, cx, cz, r0, r1, spread, tries = 16, apart = .75) {
    const a0 = atan2(p.x - cx, p.z - cz);
    for (let k = 0; k < tries; k++) { const a = a0 + rg(-1, 1) * spread * (.35 + k / tries), r = rg(r0, r1), x = cx + sin(a) * r, z = cz + cos(a) * r;
      if (road(x, z) || !free(x, z) || hypot(x - st.x, z - st.z) < 3 || atSeat(x, z, .8) || hypot(x - p.x, z - p.z) > 26 || !pathOK(p.x, p.z, x, z)) continue; if (W.spots.some(s => s.p !== p && hypot(s.x - x, s.z - z) < apart)) continue; return [x, z]; }
    return null;
  }

  // ---------- doing things
  const take = p => { if (p.state !== 'act') { p.c.was = p.state; W.stats.reacted++; } p.state = 'act'; p.v = p.v || 0; };
  const mode = (p, m, o) => { p.mode = m; p.m = { t: 0, ...o }; };
  const clip = (p, name, rate = p.c.rate, phase) => { K.play(p, name, rate, phase ?? rnd()); p.lean = name === 'lookup' || name === 'shade' ? .32 : name === 'pointUp' ? .2 : 0; };
  const seated = p => p.state === 'sit' || p.onSeat;
  const unclaim = p => { const i = W.spots.findIndex(s => s.p === p); if (i >= 0) W.spots.splice(i, 1); };
  const release = p => { unclaim(p); p.look = null; p.lean = 0; p.onSeat = false; p.mode = null; p.m = null;
    if (p.role === 'walk' && G) G.resume(p);
    else if (p.role === 'walk') { p.state = 'walk'; const ax = p.lane.axis === 'z'; p.latT = ax ? p.x : p.z; p.stuck = 0; p.t = 0; }
    else { p.state = p.role === 'sit' ? (p.seat ? 'sit' : 'stand') : p.role === 'customer' ? 'stand' : p.role; p.x = p.home.x; p.z = p.home.z; p.v = 0; p.t = 0; p.tn = rg(3, 7); }
    p.c.cool = W.time + rg(2, 6); };
  // walk to a place, round whatever is in the way; true on arrival
  const TURNS = [0, .55, -.55, 1.1, -1.1, 1.7, -1.7];
  function go(p, tx, tz, speed, dt, faceAt) {
    if (p.kin === 'old') speed = min(speed, 1.9); else if (p.kin === 'woman') speed = min(speed, 2.4);     // robes and old legs hurry, they do not sprint
    const dx = tx - p.x, dz = tz - p.z, d = hypot(dx, dz); if (d < .18) { p.v = 0; return true; }
    let b = atan2(dx, dz); const look = min(.75, d); for (const t of TURNS) { const qx = p.x + sin(b + t) * look, qz = p.z + cos(b + t) * look; if (!K.blocked(qx, qz, .28) && !(!(p.seat && hypot(p.x - p.seat.x, p.z - p.seat.z) < 1.4) && atSeat(qx, qz, .42))) { b += t * (p.id % 2 ? 1 : 1); break; } }
    p.v += (min(speed, .5 + d * 2) - p.v) * min(1, dt * 4); let nx = p.x + sin(b) * p.v * dt, nz = p.z + cos(b) * p.v * dt;
    for (let j = 0; j < list.length; j++) { const q = list[j]; if (q === p) continue; const ox = nx - q.x, oz = nz - q.z, e2 = ox * ox + oz * oz; if (e2 < .3 && e2 > 1e-6 && !q.onSeat) { const e = Math.sqrt(e2), k = min(.55 - e, dt * 1.2) / e; if (k > 0) { nx += ox * k; nz += oz * k; } } }
    p.x = nx; p.z = nz;
    const back = faceAt && abs(wrap(atan2(faceAt.x - p.x, faceAt.z - p.z) - b)) > 1.9 && speed < 2;
    if (back) { K.face(p, atan2(faceAt.x - p.x, faceAt.z - p.z), dt, 4); K.play(p, 'back', max(.6, p.v / .9), rnd()); }
    else { K.face(p, b, dt, speed > 2.5 ? 9 : 6); if (p.v > .15) K.walk(p, p.v); else K.play(p, 'idle', 1, rnd()); }
    p.m.stall = p.v > .2 && hypot(nx - tx, nz - tz) > d - p.v * dt * .2 ? (p.m.stall || 0) + dt : 0; return false;
  }
  // ---------- what to do while standing: a short run of different things
  const PARTY = { man: ['clap', 'clap', 'clapHi', 'cheer1', 'cheer2', 'cheerW', 'film', 'point'], teen: ['cheer2', 'cheer1', 'cheer2', 'clapHi', 'film', 'film', 'point'], old: ['clap', 'clap', 'clap', 'clapHi', 'cheerW', 'point', 'idle'], woman: ['clap', 'clap', 'clapHi', 'cheerW', 'cheerW', 'film', 'point'] };
  const next = p => { let n = pick(PARTY[p.kin] || PARTY.man); if (n === p.m.last) n = pick(PARTY[p.kin] || PARTY.man); if (p.m.n === 0 && (n === 'film' || n === 'point' || n === 'idle') && rnd() < .7) n = p.kin === 'teen' ? 'cheer2' : 'clap'; p.m.last = n; p.m.n++; p.m.next = p.m.t + rg(1.2, 2.8);
    clip(p, n, p.c.rate);
    if (n.startsWith('clap')) say('clap', p); else if (n.startsWith('cheer')) { say('cheer', p); if (rnd() < .3) say('clap', p, .6); } };

  // ---------- getting up and sitting down again
  const standUp = (p, then) => { take(p); p.onSeat = true; K.replay(p, 'standup', 0, .25, p.c.rate); mode(p, 'rise', { then }); };
  const goHome = p => { unclaim(p); p.look = null; if (p.role === 'sit' && p.seat) { const s = p.seat; mode(p, 'home', { x: s.x + sin(s.yaw || 0) * K.STAND_Z, z: s.z + cos(s.yaw || 0) * K.STAND_Z }); }
    else if (p.role === 'walk' && G) { const [x, z] = G.home(p); mode(p, 'home', { x, z }); }
    else if (p.role === 'walk') { let l = p.lane; const along = l.axis === 'z' ? p.z : p.x, lat = l.axis === 'z' ? p.x : p.z, tl = cl(lat, l.lat[0] + .15, l.lat[1] - .15); let t = l.axis === 'z' ? [tl, along] : [along, tl];
      if (!pathOK(p.x, p.z, t[0], t[1])) for (const n of K.LANES) { const a2 = n.axis === 'z' ? p.z : p.x, l2 = cl(n.axis === 'z' ? p.x : p.z, n.lat[0] + .15, n.lat[1] - .15), u = n.axis === 'z' ? [l2, a2] : [a2, l2]; if (a2 > n.s[0] && a2 < n.s[1] && pathOK(p.x, p.z, u[0], u[1])) { p.lane = n; t = u; break; } }
      mode(p, 'home', { x: t[0], z: t[1] }); }
    else mode(p, 'home', { x: p.home.x, z: p.home.z }); };

  // ---------- the three kinds of moment
  function celebrate(x, z, s) {
    W.stats.celebrations++; W.mood = min(1, W.mood + .28 * s);
    const near = list.map(p => [p, hypot(p.x - x, p.z - z)]).filter(([p, d]) => d < 36 && p.vis).sort((a, b) => a[1] - b[1]); let n = 0, most = min(20, Math.ceil(near.length * .72)), sat = 0;
    for (const [p, d] of near) { if (p.state === 'cross' || (p.mode === 'flee' || p.mode === 'back')) continue;
      const join = rnd() < .2 + .34 * W.mood + .4 * p.c.keen + .15 * s - d * .007 || (seated(p) && sat < 2 && W.mood > .4);
      if (!join || n >= most) { if (rnd() < .6) { p.c.glance = W.time + rg(1.5, 4); p.c.from = W.time + rg(.3, 1.6); p.c.at = { x, y: 1.2, z }; } continue; }
      n++; if (seated(p)) sat++; p.c.due = W.time + .25 + p.c.slow * 1.3 + d * .035 + rg(0, .8); p.c.what = { k: 'party', x, z, s }; }
    honkFor(x, z, 'happy');
  }
  const danger = (p, d) => { p.c.due = W.time + .1 + p.c.slow * (d < 6 ? .35 : 1) + max(0, d - 6) * .05; p.c.what = { k: 'danger', id: F.id }; };
  function startDanger(p) {
    const dx = p.x - F.x, dz = p.z - F.z, d = hypot(dx, dz), c = p.c;
    if (seated(p)) { if (d < 8) { standUp(p, 'danger'); say('gasp', p); } else if (d < 17 && c.keen > .35) standUp(p, 'danger'); else { c.glance = W.time + rg(4, 9); c.from = W.time; c.at = F; } return; }
    if (p.role === 'vendor' && d > 6.5) { c.glance = W.time + rg(5, 12); c.from = W.time; c.at = F; return; }
    const near = d < 8 + (.5 - c.bold) * 2, mid = !near && d < 12.5;
    if (near || mid) { const s = spot(p, F.x, F.z, near ? 12.5 : 12, near ? 18 : 15.5, near ? 1.1 : .8, 24, .7) || spot(p, F.x, F.z, 9, 13, 1.7, 16, .5) || (road(p.x, p.z) ? nearPavement(p) : null);
      take(p); unclaim(p); if (s) { W.spots.push({ p, x: s[0], z: s[1] }); if (near && d < 7 && c.bold < .8) { K.replay(p, 'startle', 0, .15); mode(p, 'flinch', { x: s[0], z: s[1], v: rg(3.1, 4.6), hold: rg(.25, .55) }); } else mode(p, near && c.bold < .55 ? 'flee' : 'back', { x: s[0], z: s[1], v: near ? rg(2.6, 4) : rg(.8, 1.25) }); } else mode(p, 'watch', {});
      if (near && rnd() < .45) say('gasp', p, c.slow * .4); }
    else if (d < 24 && (c.keen > .42 || d < 15) && !road(p.x, p.z)) { take(p); mode(p, 'watch', {}); }
  }
  function skyWatch(p, dh) {
    const c = p.c, r = rnd();
    if (seated(p) || p.role === 'vendor' || p.state === 'cross' || road(p.x, p.z) || r > .45 + .35 * c.keen + .3 * W.mood - .25) { c.glance = W.time + rg(1.6, 4.5); c.from = W.time; c.at = S; return; }
    if (list.filter(q => q.mode === 'sky').length >= 14) return;
    take(p); mode(p, 'sky', { until: W.time + rg(2.2, 5) + W.mood * 3 }); const q = rnd();
    let n = q < .2 ? 'film' : q < .38 ? 'pointUp' : q < .5 ? 'point' : q < .66 ? 'shade' : 'lookup'; if (n === 'film' && !c.keen) n = 'lookup';
    if (p.kin === 'woman' && (n === 'shade' || n === 'pointUp' && c.bold < .5)) n = 'lookup'; if (dh < 6 && n === 'point') n = 'pointUp';
    p.m.clip = n; p.m.turn = rg(2, 5); if (rnd() < .12) say('murmur', p, .4);
  }

  // ---------- once per step: what is he doing?
  const engaged = () => { const out = []; for (const b of crew.bots) { if (b.held) { out.push(b); continue; } if (b.down || b.broken || b.born < .5 || b.p.x > 800) continue; const d = hypot(b.p.x - st.x, b.p.z - st.z);
    if (b.state !== undefined ? !GONE.has(b.state) && b.state !== 'idle' && d < 26 : d < 6 && W.time - F.hot < 3) out.push(b); } return out; };
  ctx.on('hit', e => { F.hot = W.time; if (e.ko) F.kos++; });
  ctx.on('boom', e => { if (W.E?.length) F.hot = W.time; W.boom = { x: e.x, z: e.z, t: W.time }; });
  ctx.on('mode', e => { if (e.mode === 'special') { F.hot = W.time; F.kos++; } if (e.mode === 'fight') F.swung = W.time; });
  function begin(dt, hero) {
    W.time += dt; W.decided = false; const h = hero.y - (st.base || 0), flying = st.mode === 'swing' || st.mode === 'zip' || st.mode === 'yank' || (st.mode === 'air' || st.mode === 'special') && st.y > 1.6 || st.base > 3;
    // keep some people around him when he has crossed half the city
    if ((W.fill = (W.fill || 0) - dt) <= 0) { W.fill = .4; { let n = 0; for (const p of list) if (hypot(p.x - hero.x, p.z - hero.z) < 50) n++; if (n < 20) { K.bring(hero.x, hero.z, hero.vx, hero.vz); K.bring(hero.x, hero.z, hero.vx, hero.vz); } } }
    const E = engaged(), fighting = E.length > 0 || W.time - F.hot < 1.8 || st.mode === 'fight' && !hero.riding;
    // the fight
    if (fighting && !(flying && !E.length)) { let x = hero.x, z = hero.z, n = 1; for (const b of E) { if (hypot(b.p.x - hero.x, b.p.z - hero.z) < 12) { x += b.p.x; z += b.p.z; n++; } F.foes.add(b); } x /= n; z /= n;
      if (!F.on) { F.on = true; F.id++; F.x = x; F.z = z; F.y = 1.2; W.stats.fights++; honkFor(x, z, 'fright'); } else { F.x += (x - F.x) * min(1, dt * 2); F.z += (z - F.z) * min(1, dt * 2); } F.quiet = 0; }
    else if (F.on) { F.quiet += dt; if (F.quiet > 1.2) { F.on = false; const all = [...F.foes], beaten = all.length && all.every(b => b.broken || b.hp !== undefined && b.hp <= 0 || b.state === 'gone'), knocked = F.kos > 0 && !all.some(b => b.state !== undefined && !GONE.has(b.state) && b.state !== 'idle');
          if (beaten || knocked) { W.stats.wins++; celebrate(F.x, F.z, beaten ? 1 : .6); } F.foes.clear(); F.kos = 0; } }
    // stunts: time and height in the air, paid out when he touches down
    S.x = hero.x; S.y = hero.y + 1.1; S.z = hero.z;
    if (flying) { if (!S.up && S.ground > 1.5) S.id++; S.up = true; S.ground = 0; if (h > 2.5 || st.mode === 'swing') S.air += dt; S.top = max(S.top, hero.y); }
    else { S.ground += dt; if (S.up && S.ground > .35) { S.up = false; if (S.air > 1.8 && S.top > 3.5 && !F.on) { W.stats.stunts++; celebrate(hero.x, hero.z, cl(S.air / 9 + S.top / 22, .3, 1)); W.boom = null; } S.air = 0; S.top = 0; } }
    if (W.boom && W.time - W.boom.t > .8) { if (!F.foes.size && !E.length) { W.stats.stunts++; celebrate(W.boom.x, W.boom.z, .55); } W.boom = null; }
    W.mood += (.25 - W.mood) * dt * .012; W.near = 0; W.hero = hero; W.E = E;
    if (F.on) { let close = 0; for (const p of list) if (p.vis && hypot(p.x - F.x, p.z - F.z) < 5) close++; if (close) W.mood = max(0, W.mood - dt * .05 * min(3, close)); }
  }

  function person(p, dt, hero, dh) {
    const c = p.c;
    if (p.state !== 'act') {
      // looking without stopping
      if (c.glance > W.time && c.at && W.time >= c.from) { p.look = c.at; p.lookK = 3 + c.keen * 3; } else if (p.look) p.look = null;
      if (dh > 45) return;
    }
    const d = F.on ? hypot(p.x - F.x, p.z - F.z) : 99;
    // danger first: it interrupts anything else
    if (F.on && d < 24 && c.seen !== F.id && p.mode !== 'flee' && p.mode !== 'flinch' && p.mode !== 'back') { c.seen = F.id; danger(p, d); }
    else if (F.on && d < 7 && c.what?.k !== 'danger' && (!p.mode || p.mode === 'watch' || p.mode === 'party' || p.mode === 'gather' || p.mode === 'sky' || p.mode === 'home')) danger(p, d);
    // a horse bearing down, or him dropping out of the sky right on top of them
    if (p.state !== 'act' && p.state !== 'sit' && dh < 4.5 && hero.y - p.y < 2.5 && (hero.riding && hypot(hero.vx, hero.vz) > 5.2 || W.boom && dh < 4)) { take(p); K.replay(p, 'startle', 0, .15); const s = spot(p, hero.x, hero.z, 5, 8, 1.3) || [p.x, p.z]; mode(p, 'flinch', { x: s[0], z: s[1], v: rg(2, 3.4), hold: rg(.4, .9) }); if (rnd() < .5) say('gasp', p); }
    // him, overhead
    if (S.up && dh < 30 && c.sky !== S.id && c.cool < W.time && p.state !== 'act' && !F.on && S.air > .35) { c.sky = S.id; if (rnd() < .3 + .45 * c.keen + .25 * W.mood) { c.due = W.time + .2 + c.slow + dh * .025 + rg(0, .9); c.what = { k: 'sky', id: S.id }; } }
    // and every so often someone else looks up again on a long swing
    if (S.up && !c.what && p.state !== 'act' && dh < 22 && c.cool < W.time && !F.on && rnd() < dt * .05 * (c.keen + W.mood)) { c.due = W.time + c.slow; c.what = { k: 'sky', id: S.id }; }
    if (c.what && W.time >= c.due && !(W.decided && c.what.k !== 'sky')) { const w = c.what; c.what = null; if (w.k !== 'sky') W.decided = true;      // finding a spot costs: one person per step
      if (w.k === 'danger') { if (F.on && F.id === w.id) startDanger(p); }
      else if (w.k === 'sky') { if (S.up && !F.on && p.state !== 'act') skyWatch(p, dh); }
      else if (w.k === 'party' && !F.on && p.mode !== 'flee' && p.mode !== 'back') {
        if (p.onSeat && p.mode !== null && p.state === 'act') return;
        if (seated(p)) standUp(p, w);
        else if (p.role === 'vendor') { take(p); mode(p, 'party', { x: w.x, z: w.z, until: rg(3, 6.5), n: 0, next: 0 }); }
        else { const mine = W.spots.length && rnd() < .5 ? pick(W.spots) : null, s = (mine && hypot(mine.x - p.x, mine.z - p.z) < 9 && spot(p, mine.x, mine.z, .75, 1.3, PI, 8, .7)) || spot(p, w.x, w.z, 3.5, 7, 1.3);
          if (!s && road(p.x, p.z)) return; take(p); unclaim(p); if (s) { W.spots.push({ p, x: s[0], z: s[1] }); mode(p, 'gather', { x: s[0], z: s[1], cx: w.x, cz: w.z, v: hypot(s[0] - p.x, s[1] - p.z) > 11 ? rg(2.6, 3.6) : rg(1.1, 2.2), w }); } else mode(p, 'party', { x: w.x, z: w.z, until: rg(3, 6), n: 0, next: 0 }); } }
    }
  }

  function act(p, dt, hero, dh) {
    const m = p.m, c = p.c; if (!m) return release(p); m.t += dt; p.look = null;
    if (dh > 120) return release(p);
    const toward = (x, z, rate = 4) => K.face(p, atan2(x - p.x, z - p.z), dt, rate);
    const heroNear = dh < 14 && (S.up || dh < 9);
    switch (p.mode) {
      case 'sky': { p.v = 0; p.look = S; if (m.t > m.turn * .08) toward(S.x, S.z, 2 + c.keen * 2); clip(p, m.clip, c.rate);
        if (m.t > m.turn) { m.turn = m.t + rg(1.5, 4); if (rnd() < .3) m.clip = pick(p.kin === 'woman' ? ['lookup', 'lookup', 'point', 'film'] : ['lookup', 'shade', 'pointUp', 'film', 'point']); }
        if (W.time > m.until || !S.up && S.ground > rg(.6, 1.2) && m.t > 1.5) release(p); break; }
      case 'gather': { if (go(p, m.x, m.z, m.v, dt) || m.t > 11 || m.stall > 1.5) mode(p, 'party', { x: m.cx, z: m.cz, until: rg(4.5, 10) + W.mood * 3, n: 0, next: 0, wait: rg(.1, .7) }); else if (dh < 12) p.look = { x: hero.x, y: hero.y + 1.4, z: hero.z }; break; }
      case 'party': { p.v = 0; const near = hypot(hero.x - m.x, hero.z - m.z) < 12 || heroNear, tx = near ? hero.x : m.x, tz = near ? hero.z : m.z; toward(tx, tz, 3); p.look = { x: tx, y: near ? hero.y + 1.45 : 1.4, z: tz };
        if (m.t < (m.wait || 0)) { K.play(p, 'idle', 1, rnd()); break; } if (m.t >= m.next) next(p); if (m.t > m.until) { if (rnd() < .5) { p.look = null; goHome(p); } else { mode(p, 'linger', { until: rg(.5, 3) }); } } break; }
      case 'linger': { p.v = 0; K.play(p, 'idle', 1, rnd()); if (heroNear) p.look = { x: hero.x, y: hero.y + 1.4, z: hero.z }; if (m.t > m.until) goHome(p); break; }
      case 'flinch': { toward(F.on ? F.x : hero.x, F.on ? F.z : hero.z, 9); p.v = 0; if (m.t > m.hold) mode(p, 'flee', { x: m.x, z: m.z, v: m.v }); break; }
      case 'flee': case 'back': { const done = go(p, m.x, m.z, m.v, dt, p.mode === 'back' && F.on ? F : null); if (F.on) p.look = m.t > .8 || p.mode === 'back' ? F : null; if (done || m.t > 10 || m.stall > 1.2) { unclaim(p); mode(p, 'watch', {}); } break; }
      case 'watch': { p.v = 0; const t = F.on ? F : { x: hero.x, y: hero.y + 1.2, z: hero.z }; toward(t.x, t.z, 2.5); p.look = t;
        if (m.turn === undefined || m.t > m.turn) { m.turn = m.t + rg(2, 5); const q = rnd(); m.clip = q < .2 + .15 * c.keen ? 'film' : q < .45 ? 'point' : 'idle'; if (rnd() < .18) say('murmur', p); }
        clip(p, m.clip, 1);
        if (!F.on) { m.off ??= m.t + rg(.6, 5) + c.keen * 3; if (m.t > m.off && !(c.what?.k === 'party')) goHome(p); } else { m.off = undefined; if (hypot(p.x - F.x, p.z - F.z) < 7.5) { c.seen = F.id; danger(p, hypot(p.x - F.x, p.z - F.z)); mode(p, 'linger', { until: 2 }); } } break; }
      case 'rise': { p.v = 0; if (m.t > 1.1 / c.rate) { const s = p.seat; p.x += sin(p.yaw) * K.STAND_Z; p.z += cos(p.yaw) * K.STAND_Z; p.onSeat = false; K.replay(p, 'idle', rnd(), 0);
          if (m.then === 'danger') { if (F.on) startDanger(p); else goHome(p); } else mode(p, 'party', { x: m.then.x, z: m.then.z, until: rg(3, 6), n: 0, next: 0 }); } break; }
      case 'home': { if (p.role === 'walk' && heroNear && S.up) p.look = S; if (go(p, m.x, m.z, 1.15 + c.keen * .3, dt) || m.t > 25 || m.stall > 3) {
          if (p.role === 'sit' && p.seat) mode(p, 'settle', {}); else release(p); } break; }
      case 'settle': { p.v = 0; const s = p.seat, y = s.yaw || 0; if (!m.down) { K.face(p, y, dt, 5); K.play(p, 'idle', 1, rnd()); if (abs(wrap(y - p.yaw)) < .08 || m.t > 2) { m.down = m.t; p.yaw = y; p.x = s.x; p.z = s.z; p.onSeat = true; K.replay(p, 'sitdown', 0, 0, 1); } }
          else if (m.t - m.down > 1.2) release(p); break; }
      case 'pose': p.v = 0; break;          // tests hold people in one motion
      default: release(p);
    }
  }

  const reset = () => { for (const p of list) { if (p.state === 'act') release(p); p.look = null; Object.assign(p.c, { seen: 0, cool: 0, due: 0, what: null, glance: 0, sky: 0, at: null }); } W.spots.length = 0; W.mood = .25; W.boom = null; Object.assign(F, { on: false, quiet: 0, hot: -9, kos: 0 }); F.foes.clear(); Object.assign(S, { up: false, air: 0, top: 0, ground: 9 }); for (const k in W.stats) W.stats[k] = 0; };
  return { begin, person, act, reset, celebrate, W };
}
