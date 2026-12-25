// The hero on the pitch, in a state of his own ('fb'): running with the ball, passes and shots off G, headers, volleys and
// bicycle kicks off Space (his flips made into trick shots), a slide off K that hurts nobody.
import { pose, blend, gait, cadence } from '../../anim.js';
import { PITCH as P, GOAL as G } from './layout.js';
import { HERO, R, cl, wrap } from './sim.js';

const { sin, cos, PI, min, max, abs, hypot, atan2, exp, random } = Math;
const ss = (a, b, x) => { x = cl((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const stand = o => pose({ Lc: .25, Rc: .25, Lfx: .14, Rfx: .14, Lfz: .04, Rfz: -.04, Lfy: .18, Rfy: .22, sp: .03, ux: .42, uy: -.88, uz: .05, lx: .15, ly: -.75, lz: .65, ...o });
const R0 = stand({ h: .93, pp: .08, sp: .12, np: -.12 });
const keys = k => u => { let i = 0; while (i < k.length - 2 && u > k[i + 1][0]) i++; const [a, p] = k[i], [b, q] = k[i + 1]; return blend(p, q, ss(a, b, u)); };
const KICK = keys([[0, R0], [.3, stand({ h: .93, pp: .1, sy: -.3, py: -.2, Lfz: .14, Rfz: -.55, Rfl: .34, Rfp: 1, Lux: .9, Luy: -.3, Luz: .35, Ruz: -.55 })], [.48, stand({ h: .945, sp: .1, sy: .12, py: .15, np: .12, Rfz: .44, Rfl: .14, Rfp: .75, Lux: .95, Luy: -.3, Luz: -.3 })], [.72, stand({ h: .97, pp: -.14, sp: -.06, sy: .34, py: .3, Rfz: .74, Rfl: .66, Rfp: .5, Lux: .9, Luy: -.2, Luz: -.4 })], [1, R0]]);
const PASSK = keys([[0, R0], [.34, stand({ h: .92, sp: .16, np: .1, py: -.25, Rfz: -.3, Rfl: .16, Rfy: .9, Lfz: .1 })], [.56, stand({ h: .93, sp: .1, np: .12, py: .2, Rfz: .38, Rfl: .1, Rfy: 1.1, Lfz: 0 })], [1, R0]]);
const HEAD = keys([[0, stand({ h: .82, pp: .3, sp: .2 })], [.25, stand({ h: 1.0, pp: -.2, sp: -.35, np: -.35, Lfz: -.1, Rfz: -.3, Lfl: .25, Rfl: .4, Lfp: .6, Rfp: .9, ux: .85, uy: -.2, uz: -.4 })], [.45, stand({ h: 1.0, pp: .2, sp: .35, np: .35, Lfz: .1, Rfz: -.15, Lfl: .3, Rfl: .35, ux: .75, uy: -.5, uz: .3 })], [1, R0]]);
const BIKE = keys([[0, stand({ h: .8, pp: .1, sp: .2 })],
  [.22, stand({ h: 1.0, pp: -.1, sp: .05, np: .3, Lfz: .55, Lfl: .55, Rfz: -.1, Rfl: .2, ux: .9, uy: .1, uz: -.3, lx: .8, ly: .2, lz: -.2 })],
  [.44, stand({ h: 1.0, pp: -.2, sp: .25, np: .55, Rfz: .72, Rfl: .9, Rfp: .3, Lfz: -.15, Lfl: .15, ux: .9, uy: -.3, uz: -.3, lx: .8, ly: -.1, lz: -.2 })],
  [.75, stand({ h: .96, sp: .25, np: .3, Lfz: .25, Lfl: .2, Rfz: .1, Rfl: .25, ux: .7, uy: -.6, uz: -.2 })], [1, R0]]);
const SLIDE = stand({ h: .34, pp: -.95, sp: .25, np: .55, py: .25, Rfx: .06, Rfz: .86, Rfl: .06, Rfp: -.2, Rky: 1, Lfx: .2, Lfz: .28, Lfl: .02, Lkx: 1, Lky: .5, Lkz: .2, ux: .7, uy: -.6, uz: -.4, lx: .5, ly: -.85, lz: .1 });
const CHEER = t => stand({ h: .95 + .03 * sin(t * 11), sp: -.12, np: -.22, ux: .55, uy: .75 + .1 * sin(t * 11), uz: .25, lx: .15, ly: 1, lz: .2, c: 1 });
const SAD = stand({ h: .94, sp: .24, np: .45, ik: 1, tx: .12, ty: .98, tz: .12, ey: -.2 });
const SHAKE = t => stand({ h: .97, sp: .07, Rux: .12, Ruy: -.72, Ruz: .68, Rlx: -.12, Rly: -.08 + .14 * sin(t * 7), Rlz: 1, Rc: .5 });

export function makeHero(ctx, M) {
  const { st, custom } = ctx;
  const H = { act: null, t: 0, charge: -1, ph: 0, wx: 0, wz: 0, il: 0, clock: 0, stats: { pass: 0, shot: 0, header: 0, bike: 0, volley: 0, slide: 0 } };
  const me = () => M.sim.players[HERO];
  const goalYaw = () => atan2(P.x1 - M.sim.ball.x, P.cz - M.sim.ball.z);
  const aimYaw = () => H.il > .2 ? atan2(H.wx, H.wz) : st.yaw;
  const near = (d = 1.15, y = .7) => { const b = M.sim.ball; return b.held < 0 && b.y < y && hypot(b.x - st.x, b.z - st.z) < d; };

  // ---- what the keys ask for
  function press() { if (H.charge < 0) H.charge = 0; }
  function release() {
    const c = H.charge; H.charge = -1; if (c < 0 || M.sim.phase !== 'play' && M.sim.phase !== 'free') return;
    if (H.act) return;
    if (M.sim.ball.owner !== HERO && !near()) { me().call = 2.2; M.say('باصي!', 'Here, pass it!', 1.1); return; }
    if (c < .22) start('pass', .42, .14); else start('shot', .56, .24, { power: cl((c - .22) / .78, .08, 1) });
  }
  function start(kind, dur, at, o = {}) { H.act = { kind, t: 0, dur, at, done: false, yaw: aimYaw(), aimed: H.il > .2, ...o }; H.stats[kind]++; }

  // Space: something off the ball if it is in the air, else an ordinary hop
  function air() {
    if (H.act) return; const b = M.sim.ball, d = hypot(b.x - st.x, b.z - st.z), lead = .25;
    const px = b.x + b.vx * lead, pz = b.z + b.vz * lead, py = max(R, b.y + b.vy * lead - 4.9 * lead * lead), dp = hypot(px - st.x, pz - st.z), high = max(py, b.y);
    const live = (M.sim.phase === 'play' || M.sim.phase === 'free') && b.held < 0 && min(d, dp) < 1.9 && high > .35 && high < 2.8 && !(b.owner >= 0 && b.owner !== HERO);
    if (!live) { if (st.y <= 0) st.vy = 4.6; return; }
    const back = abs(wrap(st.yaw - goalYaw())) > 1.75;
    if (back && high < 2.4) { start('bike', 1.0, .4); st.vy = 4.2; ctx.snd('flip', { g: .7 }); }
    else if (high > 1.15) { start('header', .7, .2); st.vy = 4.4; ctx.snd('jump', { g: .6 }); }
    else start('volley', .56, .2);
  }
  function slide() { if (H.act || st.y > .05 || me().cd > 0) return; const y = aimYaw(); H.act = { kind: 'slide', t: 0, dur: .75, at: 0, done: true, yaw: y }; H.stats.slide++; st.yaw = y; M.sim.slide(me(), sin(y), cos(y)); ctx.puff?.(st.x, st.z, 16, 1.6, .18); ctx.snd('land', { g: .5, rate: .8 }); }

  // ---- the moment of contact
  function strike(a) {
    const S = M.sim, p = me(), b = S.ball; if (b.held >= 0) return;
    const reach = a.kind === 'bike' || a.kind === 'header' ? 2.1 : 1.35; if (hypot(b.x - st.x, b.z - st.z) > reach || (a.kind === 'pass' || a.kind === 'shot') && b.y > .8) return;
    if (a.kind === 'pass') {
      let best = null, bs = -9; for (const m of S.players) { if (m.team !== 0 || m === p) continue; const dx = m.x - st.x, dz = m.z - st.z, d = hypot(dx, dz); if (d < 1) continue; const al = (dx * sin(a.yaw) + dz * cos(a.yaw)) / d, s = al * 5 + min(S.lane(0, b.x, b.z, m.x, m.z), 1.5) - d * .08; if (al > .35 && s > bs) { bs = s; best = m; } }
      if (best) S.passTo(p, best, false, .25); else S.launch(p, sin(a.yaw) * 9, 0, cos(a.yaw) * 9, 0, 'pass');
      return;
    }
    // shots: toward the goal he is facing, the keys steer it across the mouth; running across the ball bends it
    const keeper = S.players[5], gy = goalYaw(), far = hypot(P.x1 - b.x, P.cz - b.z), trick = a.kind !== 'shot';
    const power = trick ? .8 : a.power;
    let z = null;
    if (trick) z = P.cz + (keeper.z > P.cz ? -1 : 1) * (.75 + random() * .4);
    else if (abs(wrap(a.yaw - gy)) < 1.2) {
      const dx = sin(a.yaw), dz = cos(a.yaw), cross = dx > .15 ? b.z + dz / dx * (P.x1 - b.x) : null;
      z = a.aimed && cross !== null ? cl(cross, P.cz - G.w / 2 + .2, P.cz + G.w / 2 - .2) : P.cz + (keeper.z > P.cz ? -1.1 : 1.1);
    }
    if (z !== null) {
      z += (random() - .5) * (.2 + far * .045 + max(0, power - .8) * 2);
      const y = a.kind === 'header' ? .25 + random() * .6 : a.kind === 'bike' ? .5 + random() * .7 : .18 + power * power * 1.25 + (power > .93 && random() < .4 ? .8 : 0);
      const v = a.kind === 'header' ? 11.5 : a.kind === 'bike' ? 17 : a.kind === 'volley' ? 15.5 : 9 + power * 9;
      const run = hypot(st.vx, st.vz), spin = trick || run < 1.5 ? 0 : cl((st.vx * (z - b.z) - st.vz * (P.x1 - b.x)) / (run * far), -1, 1) * .75;
      S.shootAt(p, z, y, v, spin, a.kind);
    } else { const v = 8 + power * 8; S.launch(p, sin(a.yaw) * v, power * power * 3.5, cos(a.yaw) * v, 0, a.kind); }
    st.shake = power > .7 || trick ? .3 : .12;
    if (a.kind === 'bike') M.say('يا ولد! مقص!', 'What a bicycle kick!', 1.8); else if (a.kind === 'volley') M.say('على الطاير!', 'On the volley!', 1.4);
  }

  custom.fb = {
    free: true,
    step(dt, inp) {
      if (H.playback) { st.vx = st.vz = st.vy = 0; return H.playback; }
      H.clock += dt; H.il = inp.il; H.wx = inp.wx; H.wz = inp.wz;
      const S = M.sim, p = me(), mine = S.ball.owner === HERO, a = H.act;
      if (H.charge >= 0) { H.charge += dt; if (H.charge > 1.25) release(); }
      // running
      const stopped = S.phase === 'goal' || S.phase === 'over' || S.phase === 'kickoff', top = stopped ? 0 : (inp.run ? 5.7 : 4.2) * (mine ? .9 : 1) * (H.charge > .22 ? .6 : 1) * (p.state === 'hop' ? .35 : 1);
      let tx = inp.il > .1 ? inp.wx * top : 0, tz = inp.il > .1 ? inp.wz * top : 0;
      if (a?.kind === 'slide') { const v = 6.6 * max(0, 1 - a.t / a.dur); st.vx = sin(a.yaw) * v; st.vz = cos(a.yaw) * v; }
      else { const k = a ? 3 : 20, dx = (a ? st.vx * .4 : tx) - st.vx, dz = (a ? st.vz * .4 : tz) - st.vz, d = hypot(dx, dz), m = min(1, k * dt / (d || 1)); st.vx += dx * m; st.vz += dz * m; }
      // height
      if (st.y > 0 || st.vy > 0) { st.vy -= 13 * dt; st.y = max(0, st.y + st.vy * dt); if (st.y === 0) { if (st.vy < -3) ctx.snd('land', { g: .5 }); st.vy = 0; } }
      // facing
      const v = hypot(st.vx, st.vz); let face = null;
      if (a) face = a.kind === 'bike' ? wrap(goalYaw() + PI) : a.kind === 'header' || a.kind === 'volley' ? goalYaw() : a.yaw;
      else if (H.charge > .22) face = aimYaw(); else if (v > .4) face = atan2(st.vx, st.vz); else if (!stopped) face = atan2(S.ball.x - st.x, S.ball.z - st.z);
      if (face !== null) st.yaw += wrap(face - st.yaw) * (1 - exp(-dt * (a ? 18 : 12)));
      // the pose
      H.ph = (H.ph + cadence(v) * dt * cl(v * 4, 0, 1)) % 1;
      let out = blend(R0, gait(H.ph, v), ss(.1, .9, v)); st.an = 0;
      if (a) {
        a.t += dt; const u = min(1, a.t / a.dur);
        if (a.kind === 'bike' || a.kind === 'header' || a.kind === 'volley') { // the ball is met where the foot or the head will be
          if (!a.done) { const b = S.ball, y = a.yaw = st.yaw, f = a.kind === 'bike' ? .15 : .42, h = a.kind === 'header' ? 1.68 + st.y : a.kind === 'bike' ? 1.55 + st.y : .5, k = min(1, dt * 11);
            if (b.held < 0 && hypot(b.x - st.x, b.z - st.z) < 2.1) { b.x += (st.x + sin(y) * f - b.x) * k; b.z += (st.z + cos(y) * f - b.z) * k; b.y += (h - b.y) * k; b.vx *= 1 - k; b.vz *= 1 - k; b.vy = 0; b.owner = -1; p.noTouch = .5; } } }
        if (!a.done && a.t >= a.at) { a.done = true; strike(a); }
        if (a.kind === 'bike') { out = BIKE(u); st.an = -2.05 * ss(.05, .42, u) * (1 - ss(.58, .92, u)); }
        else if (a.kind === 'header') out = HEAD(u);
        else if (a.kind === 'slide') out = blend(blend(out, SLIDE, ss(0, .2, u)), R0, ss(.82, 1, u));
        else out = (a.kind === 'pass' ? PASSK : KICK)(u);
        if (u >= 1) H.act = null;
      } else if (H.charge > .22) { const u = min(1, (H.charge - .22) / .5); out = blend(out, KICK(.3), u * .75); }
      if (S.phase === 'goal' && S.pt > .3) out = S.goalTeam === 0 ? CHEER(H.clock) : SAD;
      if (S.phase === 'over' && S.pt > .5) out = S.pt < 2.6 ? (S.winner === 0 ? CHEER(H.clock) : S.winner === 1 ? SAD : R0) : v < .3 ? SHAKE(H.clock) : out;
      if (p.state === 'hop' && !a) out = blend(out, stand({ h: .82, pp: .35, sp: .3, ux: .85, uy: -.3, uz: .4 }), sin(min(1, p.t / p.dur) * PI));
      return out;
    }
  };
  H.press = press; H.release = release; H.air = air; H.slide = slide; H.reset = () => { H.act = null; H.charge = -1; };
  return H;
}
