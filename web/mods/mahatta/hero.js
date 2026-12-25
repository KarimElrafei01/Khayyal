// His part in it: standing between two men, putting his shoulder to a Suzuki, shouting for a van.
import { toWorld } from './drive.js';
const { sin, cos, atan2, min, PI } = Math;
export function heroPoses(ctx, sim) {
  const { st, custom, pose, blend, P, gait } = ctx, S = () => sim.fights.now, face = (yaw, dt) => { st.yaw += atan2(sin(yaw - st.yaw), cos(yaw - st.yaw)) * min(1, dt * 10); };
  const stand = o => pose({ h: .94, Lfx: .2, Rfx: .2, Lfz: .12, Rfz: -.14, ...o }, P.stand);
  const open = stand({ sp: .03, np: -.02, ux: .98, uy: -.14, uz: .14, lx: .96, ly: .1, lz: .24, c: .05 }), ready = stand({ sp: .08, np: -.03, ux: .6, uy: -.7, uz: .38, lx: .3, ly: .15, lz: .95, c: .15 });
  let held = 0;
  custom.mqbreak = { free: true, step(dt, inp) { const f = S(); st.vx = st.vz = 0; if (!f || !f.engaged || inp && (inp.ix || inp.iz)) { if (f && inp && (inp.ix || inp.iz)) f.engaged = false; ctx.go('ground', .25); return st.cur; } face(atan2(f.x - st.x, f.z - st.z), dt); held += ((sim.fights.g ? 1 : 0) - held) * min(1, dt * 12); return blend(ready, open, held); } };
  custom.mqpush = { free: true, step(dt) { const v = sim.jobs.now?.van; if (!sim.jobs.pushing || !v) { ctx.go('ground', .2); return st.cur; }
      const [x, z] = toWorld(v, 0, -v.spec.hz - .5); st.vx = st.vz = 0; st.x += (x - st.x) * min(1, dt * 9); st.z += (z - st.z) * min(1, dt * 9); face(v.yaw, dt); st.ph = (st.ph + dt * (.25 + v.v)) % 1;
      const w = gait(st.ph, .9), reach = stand({ sp: .4, np: -.28, pp: .14, ik: 1, tx: .24, ty: 1.14, tz: .56, c: .05 });
      return pose({ h: w.h - .07, sp: .42, np: -.3, pp: .14, Lik: 1, Rik: 1, Ltx: reach.Ltx, Lty: reach.Lty, Ltz: reach.Ltz, Rtx: reach.Rtx, Rty: reach.Rty, Rtz: reach.Rtz, Lc: .05, Rc: .05 }, w); } };
  custom.mqcall = { free: true, step(dt) { st.vx = st.vz = 0; if (st.t > .9) { ctx.go('ground', .25); return st.cur; } const k = sin(st.t * 14);
      return stand({ h: .968, sp: -.02, np: -.1, Lik: 1, Ltx: .09, Lty: 1.54, Ltz: .17, Lc: .1, Rux: .55, Ruy: .5 + .12 * k, Ruz: .55, Rlx: .1, Rly: .9, Rlz: .2 + .3 * k, Rc: .1 }); } };
  return { between() { if (st.mode === 'ground' || st.mode === 'fight') { st.vx = st.vz = 0; ctx.go('mqbreak', .16); } }, push() { if (st.mode === 'ground') ctx.go('mqpush', .2); }, call() { if (st.mode === 'ground' || st.mode === 'mqcall') ctx.go('mqcall', .15); } };
}
