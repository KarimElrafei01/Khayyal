// The cannon crew's movements, in the hero's pose system (anim.js). Hand targets (ik) are metres in the man's own space,
// x positive = away from the body on that side; y up; z forward.
import { pose, gait, cadence, ss } from '../../anim.js';
const { sin, PI } = Math, TAU = PI * 2;
const stand = (o = {}) => pose({ h: .975, Lc: .2, Rc: .2, Lfx: .12, Rfx: .12, Lfz: .035, Rfz: -.035, Lfy: .14, Rfy: .18, sp: .02, np: .01, ...o });
const at = (s, tx, ty, tz, c = .3, ey = -1) => ({ [s + 'ik']: 1, [s + 'tx']: tx, [s + 'ty']: ty, [s + 'tz']: tz, [s + 'c']: c, [s + 'ey']: ey });
const hang = { ux: .2, uy: -1, uz: -.02, lx: .06, ly: -1, lz: .14, c: .35 };
export const CLIPS = {
  walk: { n: 30, dur: 1 / cadence(1.3), v: 1.3, f: u => { const p = gait(u, 1.3); p.Lc = p.Rc = .3; return p; } },
  attn: { n: 24, dur: 4.5, f: u => stand({ h: .985 + .002 * sin(TAU * u), Lfx: .08, Rfx: .08, Lfz: 0, Rfz: 0, np: -.02, ny: .12 * sin(TAU * u), ...hang }) },
  lanyard_wait: { n: 24, dur: 4, f: u => stand({ h: .978 + .002 * sin(TAU * u), ny: .1 * sin(TAU * u), Lfx: .16, Rfx: .16, ...hang, ...at('R', .2, 1.0, .26, .95, -1) }) },
  lanyard_pull: { n: 16, loop: 0, dur: .6, f: u => { const k = ss(.05, .55, u); return stand({ h: .975 - .04 * k, sp: -.08 * k, sy: -.35 * k, np: .08 * k, Lfx: .2, Rfx: .16, Lfz: .22, Rfz: -.2, ...hang, ...at('R', .2 + .2 * k, 1.0 + .04 * k, .26 - .42 * k, .95, -1), ...at('L', .12, 1.5 * k + .9 * (1 - k), .08, .2, -.4) }); } },
  cover: { n: 24, dur: 2, f: u => stand({ h: .91, pp: .08, sp: .12, np: .12, sy: .1, Lfx: .18, Rfx: .18, Lfz: .14, Rfz: -.1, ...at('L', .12, 1.52, .06, .12, -.3), ...at('R', .12, 1.52, .06, .12, -.3) }) },
  push: { n: 30, dur: 1.1, f: u => { const p = gait(u, .7); return Object.assign(p, { h: p.h - .07, pp: .24, sp: .3, np: -.3, ...at('L', .2, 1.0, .5, .75, -.6), ...at('R', .2, 1.0, .5, .75, -.6) }); } },
  load: { n: 36, dur: 2.2, f: u => { const s = sin(TAU * u); return stand({ h: .9, pp: .22, sp: .26, np: .12, Lfx: .16, Rfx: .16, Lfz: .24, Rfz: -.16, ...at('L', .1, 1.0 + .06 * s, .42 + .08 * s, .6, -.8), ...at('R', .06, 1.04 - .08 * s, .40 - .06 * s, .6, -.8) }); } },
  salute: { n: 30, dur: 3, f: u => stand({ h: .985, Lfx: .08, Rfx: .08, Lfz: 0, Rfz: 0, np: -.03, ...hang, ...at('R', .14, 1.62, .13, .05, 1.0) }) },
};
