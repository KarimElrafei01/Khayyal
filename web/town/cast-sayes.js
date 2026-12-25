// El Sayes: the man who looks after a stretch of kerb. He calls drivers into the free place, slaps the boot twice when they are in,
// takes his coin, stops the traffic to see them off, wipes windscreens and drinks tea on his chair. The hero can greet him, tip him,
// and wave a car in himself. makeSayes(ctx, cast, ui) -> { update(dt), panel(), reset(), rows }
import * as THREE from 'three';
import * as T from './cast-things.js';
import { loadModels, makeRowCar } from './cast-sayescars.js';
const { sin, cos, PI, max, min, abs, hypot, atan2 } = Math;

// x = the parking line, z = the middle of the free place (a gap between the cars that always stand there)
const ROWS = [
  { id: 'downtown', x: -4.9, z: -18.5, w: 3.1, lift: 5.2, exit: 48, kind: 'sayes1', name: 'عم شعبان · Uncle Shaaban', chair: -5.6 },
  { id: 'corniche', x: -132.9, z: -18, w: 3.1, lift: 5.4, exit: 48, kind: 'sayes2', name: 'أبو كريم · Abu Karim', chair: -6 },
  { id: 'mall', x: 315.85, z: -43, w: 2.65, lift: 5.0, back: 1.5, out: 5.4, exit: 66, from: 40, kind: 'sayes1', name: 'عم بيومي · Uncle Bayoumi', chair: -4.5 },
];
const L = {
  call: [['تعالى، تعالى…', "Come on, come on…"], ['ارجع يا باشا، ارجع', 'Back you come, boss'], ['اكسر على اليمين كله', 'All the way to the right'], ['تعالى كمان شوية', 'A bit more']],
  stop: [['بس! بس! كده تمام', 'Stop! Stop! Perfect']], coin: [['ربنا يخليك يا باشا', 'God keep you, boss'], ['تسلم يا ريس، العربية في عينيا', 'Thanks, chief. I will guard it with my eyes']],
  halt: [['استنى يا كابتن، استنى!', 'Hold it, captain, hold it!']], go: [['اطلع، اطلع، مع السلامة', 'Out you come, safe travels']], wipe: [['خليني ألمّعلك الإزاز', 'Let me shine that glass for you']],
  hello: [['أهلاً يا باشا، تركن ولا إيه؟', 'Welcome, boss. Parking, are we?'], ['منوّر الشارع كله', 'You light up the whole street'], ['أي خدمة يا ريس؟', 'At your service, chief']],
  tip: [['ده كرم كبير، ربنا يباركلك', 'Very generous, God bless you']], good: [['الله ينور! سايس بالفطرة', 'Bravo! A born sayes']], ok: [['ماشي، مش بطال', 'All right, not bad']], bad: [['يا ساتر! كنت هتخبّط العربية', 'Heavens! You nearly bumped it']],
};
const pick = (a, r) => a[r() * a.length | 0];

export async function makeSayes(ctx, cast, ui) {
  const { city, st, S } = ctx, rnd = T.seeded(9133), M = T.mats(), root = new THREE.Group(); root.name = 'cast-sayes'; S.add(root);
  const rows = [];
  let models = null, loading = false, clock = 0, game = null, held = false, menu = null;
  const Q = () => ctx.mods.find(m => m.Q)?.Q;
  const money = () => { const q = Q(); if (!q) return 100; if (!Number.isFinite(q.mem.money)) q.mem.money = 100; return q.mem.money; };
  const pay = n => { const q = Q(); if (q) { q.mem.money = money() + n; q.save(); } };
  const tell = (a, b, s) => Q()?.say(a, b, s);
  const floorAt = (x, z) => city.floor(x, z, .5);
  const free = (x, z, r) => { const q = city.solve(x, z, r, .3, 1.7); return abs(q.x - x) + abs(q.z - z) < .03; };

  for (const def of ROWS) {
    const row = { ...def }, X = w => row.x + w, Z = u => row.z + u, KERB = -1.75;
    // a free bit of pavement for the chair
    let cu = def.chair; for (const o of [0, -1, 1, -2, 2, -3, 3, -4, 9, 10, 11]) if (free(X(KERB - .45), Z(def.chair + o), .45)) { cu = def.chair + o; break; }
    row.cu = cu;
    const p = cast.spawn(def.kind, { x: X(KERB), z: Z(cu), y: floorAt(X(KERB), Z(cu)), yaw: PI / 2, seed: rows.length * 13 + 5 });
    p.hold('towel', 'L');
    const g = [];
    g.push(...T.put(T.chair(), X(KERB - .5) - row.x, 0, cu, PI / 2), ...T.put(T.crate(0x8a9a8a, .34), X(KERB - .45) - row.x, 0, cu + .7, .2), ...T.put(T.glassTea(), X(KERB - .42) - row.x, .34, cu + .66), ...T.put(T.teapot(), X(KERB - .5) - row.x, .34, cu + .82, 1), ...T.put(T.bucket(rnd), X(KERB - .5) - row.x, 0, cu - .75));
    T.solids(city).add(X(KERB - .5), Z(cu), .25, .25, 0, 1.1); T.solids(city).add(X(KERB - .45), Z(cu + .7), .24, .2, 0, .8);
    const things = new THREE.Mesh(T.merge(g), M.solid); things.receiveShadow = true; things.position.set(row.x, floorAt(X(KERB - .5), Z(cu)), row.z); root.add(things);
    rows.push({ row, p, things, name: def.name, car: null, task: null, q: [], t: rnd() * 4, wait: 4 + rnd() * 6, stay: 0, saidAt: -99, X, Z });
  }

  const say = (R, pair, s = 2.6) => { R.p.say(pair[0], pair[1], s); R.saidAt = clock; };
  // ---------------------------------------------------------------- his to-do list: steps run one after another
  const walkTo = (u, w, run = false) => ({ kind: 'walk', u, w, run });
  const act = (clip, dur, o = {}) => ({ kind: 'act', clip, dur, ...o });
  const until = (fn, clip = 'idle', o = {}) => ({ kind: 'until', fn, clip, ...o });
  const does = fn => ({ kind: 'do', fn });
  function run(R, dt) {
    const p = R.p, s = R.q[0]; if (!s) return;
    if (!s.on) { s.on = true; s.t = 0; if (s.kind === 'act') { p.play(s.clip, { fade: .25, loop: s.loop }); if (s.say) say(R, s.say); if (s.hold !== undefined) p.hold(s.hold, s.hand || 'R'); } if (s.kind === 'until') { p.play(s.clip, { fade: .25 }); if (s.say) say(R, s.say); } }
    s.t += dt;
    let done = false;
    if (s.kind === 'walk') {
      const tx = R.X(s.w), tz = R.Z(s.u), dx = tx - p.x, dz = tz - p.z, d = hypot(dx, dz), v = s.run && d > 1.2 ? 2.9 : 1.15, clip = v > 2 ? 'jog' : 'walk';
      if (d < .08) done = true; else { p.play(clip, { speed: v / p.speedOf(clip), fade: .2 }); const k = min(d, v * dt); let nx = p.x + dx / d * k, nz = p.z + dz / d * k; const hd = hypot(nx - st.x, nz - st.z); if (hd < .55 && hd > 1e-3 && !st.riding) { nx = st.x + (nx - st.x) / hd * .55; nz = st.z + (nz - st.z) / hd * .55; if (s.t > d / v + 2) done = true; } p.x = nx; p.z = nz; turn(p, atan2(dx, dz), dt, 9); }
    } else if (s.kind === 'act') { if (s.face) turn(p, atan2(R.X(s.face[1]) - p.x, R.Z(s.face[0]) - p.z), dt, 8); done = s.t >= s.dur; }
    else if (s.kind === 'until') { if (s.face) { const f = s.face(); turn(p, atan2(R.X(f[1]) - p.x, R.Z(f[0]) - p.z), dt, 7); } if (s.every && clock - R.saidAt > s.every) say(R, pick(s.lines, rnd), 1.7); done = s.fn() || !s.forever && s.t > 60; }
    else { s.fn(); done = true; }
    if (done) R.q.shift();
    p.y = floorAt(p.x, p.z);
  }
  function turn(p, yaw, dt, k) { const a = atan2(sin(yaw - p.yaw), cos(yaw - p.yaw)); p.yaw += a * min(1, dt * k); }
  const KERB = -1.75;

  function arriveJob(R) {
    const row = R.row, C = R.car, hz = C.len / 2;
    R.task = 'in';
    R.q = [ walkTo(R.p.z - R.row.z, KERB, true), walkTo(-hz - .6, KERB, true),
      until(() => C.state !== 'in', 'beckon', { forever: true, face: () => [C.u, C.w], say: pick(L.call, rnd) }),
      until(() => C.state !== 'wait' || C.gap(-7, row.lift + 3), 'stop', { forever: true, face: () => [-30, R.row.w] }),
      does(() => { if (C.state === 'wait') C.reverse(); }),
      walkTo(-hz - 1.3, -.55),
      until(() => C.state === 'parked' || C.state === 'none', 'beckon', { forever: true, face: () => [C.u, C.w], every: 2.2, lines: L.call }),
      act('stop', 1.1, { say: L.stop[0], face: [0, 0] }),
      walkTo(-hz - .45, -.15), act('slap', 1.2, { face: [0, 0] }),
      walkTo(-hz - .5, C.wid / 2 + .35), walkTo(.35, C.wid / 2 + .38),
      act('accept', 1.8, { face: [.35, 0], hold: 'coin', say: pick(L.coin, rnd) }), does(() => R.p.hold(null)),
      walkTo(-hz - .5, C.wid / 2 + .35), walkTo(-hz - .7, KERB), does(() => { R.task = null; R.stay = 25 + rnd() * 30; }) ];
  }
  function leaveJob(R) {
    const C = R.car, hz = C.len / 2;
    R.task = 'out';
    R.q = [ walkTo(-hz - 1, KERB, true), walkTo(-hz - 1.1, -.2, true),
      does(() => C.leave()), walkTo(-hz - 1.1, .75),
      until(() => C.gap(), 'stop', { forever: true, face: () => [-30, R.row.w], say: L.halt[0] }),
      does(() => C.pull()), walkTo(-hz - 2.4, R.row.w - .55),
      until(() => C.state === 'none' || C.u > 7, 'stop', { forever: true, face: () => [-30, R.row.w], say: L.go[0] }),
      act('wave', 1.5, { face: [20, R.row.w] }),
      walkTo(-hz - 1.4, KERB), does(() => { R.task = null; R.wait = 12 + rnd() * 20; }) ];
  }
  function idleJob(R) {
    const C = R.car, k = rnd();
    R.task = 'idle';
    if (C && C.state === 'parked' && k < .4) { const u = C.len * .22, w = -C.wid / 2 - .28; R.q = [walkTo(u, KERB), walkTo(u, w), act('wipe', 5.5, { face: [u, 0], hold: 'rag', say: rnd() < .5 ? L.wipe[0] : undefined }), does(() => R.p.hold(null)), walkTo(u, KERB), does(() => { R.task = null; })]; }
    else if (k < .72) R.q = [walkTo(R.row.cu, KERB - .1), walkTo(R.row.cu, KERB - .5), act('sittea', 13, { face: [R.row.cu, 4], hold: 'glass' }), does(() => R.p.hold(null)), walkTo(R.row.cu, KERB), does(() => { R.task = null; })];
    else if (k < .9) R.q = [walkTo(-6 + rnd() * 3, KERB), act('idle', 2.5, { face: [-30, R.row.w] }), walkTo(3 + rnd() * 3, KERB), act('whistle', 1.4, { face: [10, R.row.w], hold: 'whistle' }), does(() => R.p.hold(null)), does(() => { R.task = null; })];
    else R.q = [act('count', 3.2, { hold: 'money' }), does(() => R.p.hold(null)), does(() => { R.task = null; })];
  }

  // ---------------------------------------------------------------- the hero's turn: hold G to wave the car in, let go to stop it
  function startGame(R) {
    const C = R.car; if (game || !C) return false;
    if (C.state === 'parked' || C.state === 'ready') C.gone();
    if (C.state === 'none') C.arrive(-42, true);      // if the lane is busy he comes as soon as it is free
    else if (C.state !== 'in' && C.state !== 'wait') return false;
    C.held = false; held = false; game = { R, t: 0, stage: 'come', done: 0 }; R.task = 'game'; R.p.hold(null);
    R.q = [walkTo(-C.len / 2 - 1.4, KERB, true), until(() => !game, 'idle', { face: () => [C.u, C.w] })];
    tell('Wave him in', 'Stand on the pavement. Hold G: he reverses. Let go: he stops. Stop him square in the place.', 6);
    return true;
  }
  function endGame(msg) {
    const G = game; if (!G) return; game = null; held = false; const C = G.R.car; C.held = null; G.R.task = null; G.R.q = [];
    ui.hide(); if (C.state === 'wait') arriveJob(G.R);
  }
  function runGame(dt) {
    const G = game, R = G.R, C = R.car; G.t += dt;
    if (hypot(st.x - R.row.x, st.z - R.row.z) > 22 || G.t > 90) return endGame();
    if (C.state === 'none') { C.arrive(-42, true); C.held = false; return; }
    C.held = held;
    if (C.state === 'wait') { if (held && C.gap(-7, R.row.lift + 3)) { C.reverse(); C.held = true; } else if (held && clock - R.saidAt > 2.5) say(R, ['استنى العربيات تعدي', 'Wait for the cars to pass'], 2); return; }
    if (C.state !== 'rev') return;
    if (C.blocked === 'hero' && clock - R.saidAt > 2.5) say(R, ['اوعى! انت ورا العربية', 'Look out! You are behind the car'], 2);
    if (held && clock - R.saidAt > 2.3) say(R, pick(L.call, rnd), 1.4);
    if (C.u <= -1.55) return score(-1.6);
    if (!held && C.u < 1.1 && C.v < .05) return score(C.u);
  }
  function score(u) {
    const G = game, R = G.R, C = R.car, e = abs(u), n = u <= -1.5 ? 0 : e < .35 ? 10 : e < .8 ? 5 : 0;
    game = null; held = false; C.held = null; ui.hide();
    say(R, pick(u <= -1.5 ? L.bad : n === 10 ? L.good : L.ok, rnd), 3);
    if (n) { pay(n); globalThis.KH_REP?.add('', n === 10 ? 2 : 1, 'You helped El Sayes'); tell(`${n} pounds`, n === 10 ? 'Square in the place. The driver is pleased.' : 'A little off, but it will do.', 3.5); } else tell('No coin this time', u <= -1.5 ? 'You let him back too far.' : 'He is sticking out.', 3);
    // he finishes the job himself: straighten up, two slaps
    const hz = C.len / 2; C.state = 'parked'; C.u = u; C.settle = u; R.task = 'in';
    R.q = [walkTo(u - hz - .6, KERB), walkTo(u - hz - .45, -.15), act('slap', 1.2, { face: [u, 0] }), walkTo(u - hz - .7, KERB), does(() => { R.task = null; R.stay = 20 + rnd() * 20; })];
  }

  // ---------------------------------------------------------------- what the hero is offered
  const near = () => { if (st.riding || st.mode !== 'ground' && st.mode !== 'fight') return null; let best = null, bd = 2.4; for (const R of rows) { const d = hypot(R.p.x - st.x, R.p.z - st.z); if (d < bd) { bd = d; best = R; } } return best; };
  function panel() {
    if (game) { ui.show('Wave him back into the place', [['KeyG', 'G', 'Hold: come back · let go: stop', d => { held = d; }]]); return true; }
    const R = near(); if (!R) { menu = null; return false; }
    if (menu !== R) { ui.show(R.name, [['KeyG', 'G', 'Greet El Sayes', d => { if (!d) return; menu = R; say(R, pick(L.hello, rnd), 3); if (!R.task || R.task === 'idle') { R.task = 'greet'; R.p.hold(null); R.q = [act('wave', 1.5, { face: [st.z - R.row.z, st.x - R.row.x] }), until(() => menu !== R, 'idle', { face: () => [st.z - R.row.z, st.x - R.row.x] }), does(() => { R.task = null; })]; } }]]); return true; }
    const items = [['Digit1', '1', 'Tip him 5 pounds', d => { if (!d) return; if (money() < 5) return tell('Not enough money', `You have ${money()} pounds`, 2); pay(-5); globalThis.KH_REP?.add('', 1, 'You tipped El Sayes'); menu = null; R.p.hold('money'); R.task = 'tip'; say(R, L.tip[0], 3); R.q = [act('thank', 2.4, { face: [st.z - R.row.z, st.x - R.row.x] }), does(() => { R.p.hold(null); R.task = null; })]; }]];
    if (R.car && !['in', 'out'].includes(R.task)) items.push(['Digit2', '2', 'Wave a car in yourself', d => { if (d && startGame(R)) menu = null; }]);
    items.push(['KeyG', 'G', 'Not now', d => d && (menu = null)]);
    ui.show(`${R.name} · you have ${money()} pounds`, items); return true;
  }

  function update(dt) {
    clock += dt;
    for (const R of rows) {
      const d = hypot(R.row.x - st.x, R.row.z - st.z), close = d < 120; R.things.visible = d < 90;
      if (close && !models && !loading) { loading = true; loadModels().then(m => { models = m; }); }
      if (!close) { if (R.car && R.car.state !== 'none') { R.car.gone(); R.task = null; R.q = []; } continue; }
      if (models && !R.car) { R.car = makeRowCar(ctx, root, R.row, models, rnd); R.stay = 14 + rnd() * 20; if (rnd() < .5 || R.row.id === 'mall') R.car.park(); }
      const C = R.car;
      if (C) {
        C.step(dt, d);
        // the driver's turns: one arrives at an empty place, one leaves a full one
        if (!R.task || R.task === 'idle') {
          if (C.state === 'none') { R.wait -= dt; if (R.wait <= 0 && d < 80) { const from = -(52 + rnd() * 8); if (C.arrive(R.row.from ? -R.row.from : from)) arriveJob(R); else R.wait = 2; } }
          else if (C.state === 'parked') { R.stay -= dt; if (R.stay <= 0 && d < 80) leaveJob(R); }
        }
        if ((C.state === 'in' || C.state === 'wait') && !R.task) arriveJob(R);
      }
      if (!R.task && !R.q.length) { R.t -= dt; if (R.t <= 0) { idleJob(R); R.t = 3 + rnd() * 4; } else { R.p.play('idle'); } }
      run(R, dt);
      if (R.task === 'idle' && menu === R) menu = null;
      const hd = hypot(R.p.x - st.x, R.p.z - st.z); R.p.gaze = hd < 5 && !R.task ? { x: st.x, y: st.base + st.y + 1.5, z: st.z } : undefined;
    }
    if (game) runGame(dt);
  }
  return { update, panel, rows, startGame, endGame, get game() { return game; }, reset() { endGame(); menu = null; for (const R of rows) { R.task = null; R.q = []; R.car?.gone(); R.wait = 4; R.p.hold(null); R.p.x = R.X(KERB); R.p.z = R.Z(R.row.cu); } } };
}
