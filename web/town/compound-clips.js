// The poses of the compound's guards and residents, added to the people's clip table before it is baked (import before the city is made).
import { CLIPS, clipNames, clipIndex } from './people-clips.js';
import { pose } from '../anim.js';
const { sin, cos, PI } = Math, TAU = PI * 2;
const stand = (o = {}) => pose({ Lc: .2, Rc: .2, Lfx: .12, Rfx: .12, Lfz: .035, Rfz: -.035, Lfy: .14, Rfy: .18, sp: .025, np: .02, ...o });
const hang = { Lux: .25, Luy: -1, Luz: -.02, Llx: .12, Lly: -1, Llz: .2 };
const EXTRA = {
  // "one moment": the flat hand raised in front of the shoulder
  halt: { n: 12, loop: 1, dur: 2.4, f: u => stand({ h: .975 + .002 * sin(TAU * u), ...hang, Rux: .4, Ruy: -.45, Ruz: .78, Rlx: -.05, Rly: .95, Rlz: .3, Rc: .05 }) },
  // the radio at the shoulder, talking into it
  radio: { n: 16, loop: 1, dur: 2.6, f: u => stand({ h: .975, np: .08 + .03 * sin(TAU * 2 * u), ny: .3, ...hang, Rux: .3, Ruy: -.8, Ruz: .52, Rlx: -.8, Rly: .58, Rlz: -.1, Rc: .8 }) },
  // holding a clipboard or the mirror stick, looking down at it
  inspect: { n: 16, loop: 1, dur: 3.4, f: u => { const s = sin(TAU * u); return stand({ h: .968, sp: .14, np: .34 + .05 * s, ny: .08 * s, Lux: .22, Luy: -.85, Luz: .4, Llx: -.45, Lly: -.05, Llz: .9, Lc: .6, Rux: .22, Ruy: -.8, Ruz: .55, Rlx: -.25, Rly: -.28 + .06 * s, Rlz: .93, Rc: .7 }); } },
  sweep: { n: 16, loop: 1, dur: 2.0, f: u => { const s = sin(TAU * u); return stand({ h: .945, sp: .3, pp: .08, np: .14, ny: .1 * s, hx: .03 * s, Lfz: .14, Rfz: -.12, Lux: .18, Luy: -.8, Luz: .55, Llx: -.4 + .25 * s, Lly: -.45, Llz: .8, Lc: .85, Rux: .2, Ruy: -.9, Ruz: .25 + .2 * s, Rlx: -.5 + .3 * s, Rly: -.6, Rlz: .65, Rc: .85 }); } },
  polish: { n: 16, loop: 1, dur: 1.7, f: u => { const s = sin(TAU * u), c = cos(TAU * u); return stand({ h: .955, sp: .22, pp: .06, np: .16, hx: .025 * c, Lux: .3, Luy: -.9, Luz: .15, Llx: .05, Lly: -.8, Llz: .5, Lc: .3, Rux: .3 + .14 * c, Ruy: -.45 + .16 * s, Ruz: .8, Rlx: -.2 + .2 * c, Rly: .05 + .3 * s, Rlz: .9, Rc: .1 }); } },
  // lying back on a lounger (the person is drawn low; legs out in front)
  lounge: { n: 12, loop: 1, dur: 5.5, f: u => { const s = sin(TAU * u); return pose({ h: .2, hz: -.06, pp: -.5, sp: -.3 + .008 * s, np: .46, ny: .08 * s, Lik: 0, Rik: 0, Lfx: .1, Rfx: .12, Lfz: .82, Rfz: .76, Lfy: .15, Rfy: .2, Lkx: .02, Rkx: .05, Lky: 1, Rky: 1, Lux: .24, Luy: -.9, Luz: .1, Llx: -.05, Lly: -.55, Llz: .8, Lc: .4, Rux: .24, Ruy: -.9, Ruz: .1, Rlx: -.3, Rly: -.3, Rlz: .85, Rc: .5 }); } },
  // on a bicycle: seated, feet going round, hands to the bars
  pedal: { n: 16, loop: 1, dur: .9, f: u => { const a = TAU * u; return pose({ h: .66, hz: -.02, sp: .34, pp: .12, np: -.24, Lfx: .09, Rfx: .09, Lfz: .28 + .13 * cos(a), Rfz: .28 - .13 * cos(a), Lfy: .24 + .12 * sin(a), Rfy: .24 - .12 * sin(a), Lkx: .04, Rkx: .04, Lky: .4, Rky: .4, ux: .2, uy: -.62, uz: .76, lx: -.02, ly: -.3, lz: .95, c: .9 }); } },
  // at the wheel of the golf cart: the hands on the rim at ten to two, moving with it. u = the wheel from hard right to hard left
  // (the frame is set by compound-life.js). The wheel's place is STEER / DRIVER in compound-cart.js, here relative to the driver.
  drive: { n: 21, loop: 0, dur: 1, f: u => { const d = (u - .5) * 1.8, tilt = 35 * PI / 180, R = .168, hand = (k, a) => [k * R * sin(a), .604 + R * cos(a) * cos(tilt) - .02, .42 + R * cos(a) * sin(tilt) - .05];
      const L = hand(1, 1.047 + d), Rr = hand(-1, -1.047 + d);
      return pose({ h: .60, hz: -.04, pp: .02, sp: .13, sr: -d * .03, np: -.09, ny: d * .22, Lfx: .09, Rfx: .09, Lfz: .50, Rfz: .47, Lfy: .14, Rfy: .15, Lfp: -.1, Rfp: .1, Lkx: .1, Rkx: .1, Lky: .3, Rky: .3, Lkz: 1, Rkz: 1,
        Lik: 1, Rik: 1, Ltx: L[0], Lty: L[1], Ltz: L[2], Rtx: Rr[0], Rty: Rr[1], Rtz: Rr[2], Ley: .15, Rey: .15, Lc: .82, Rc: .82 }); } },
};
for (const [n, c] of Object.entries(EXTRA)) if (!CLIPS[n]) { CLIPS[n] = c; clipIndex[n] = clipNames.length; clipNames.push(n); }
