// The extra poses of Al Maw2af, added to the people's clip table before it is baked (import this before loadCrowd runs).
import { pose } from '../anim.js';
import { CLIPS, clipNames, clipIndex } from './people-clips.js';
const { sin, cos, PI, max, min } = Math, TAU = PI * 2, ss = (a, b, x) => { x = min(1, max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); }, mix = (a, b, t) => a + (b - a) * t;
const stand = o => pose({ Lc: .18, Rc: .18, Lfx: .13, Rfx: .13, Lfz: .04, Rfz: -.04, Lfy: .16, Rfy: .2, sp: .02, np: 0, ...o });
const sit = o => pose({ h: .60, hz: -.04, sp: .04, np: -.02, pp: .04, Lfx: .12, Rfx: .12, Lfz: .40, Rfz: .34, Lfy: .14, Rfy: .26, Lkx: .14, Rkx: .14, Lky: .3, Rky: .3, Lkz: 1, Rkz: 1,
  Lux: .14, Luy: -.9, Luz: .3, Llx: -.15, Lly: -.45, Llz: .85, Lc: .5, Rux: .16, Ruy: -.92, Ruz: .24, Rlx: -.12, Rly: -.02, Rlz: 1, Rc: .7, ...o });

const EXTRA = {
  // the caller: one arm up and beckoning, the head sweeping the lot, weight going from foot to foot
  call: { n: 48, loop: 1, dur: 3.2, f: u => { const s = sin(TAU * u), w = sin(TAU * 3 * u), up = ss(0, .14, u) * ss(1, .72, u);
      return stand({ h: .968, hx: .035 * s, pr: .04 * s, sr: -.05 * s, sp: -.01, np: -.07, ny: .55 * sin(TAU * u + .7), sy: .14 * sin(TAU * u + .7),
        Rux: mix(.3, .72, up), Ruy: mix(-1, .62, up), Ruz: mix(0, .42, up), Rlx: mix(.14, .12 + .28 * w, up), Rly: mix(-.9, 1, up), Rlz: mix(.3, .42 - .2 * w, up), Rc: .1,
        Lux: .34, Luy: -.72, Luz: .36, Llx: -.5, Lly: .72, Llz: .5, Lc: .25 }); } },
  // beckoning people in at the open door: the arm sweeps from them to the van
  callIn: { n: 40, loop: 1, dur: 1.9, f: u => { const s = sin(TAU * u), k = .5 + .5 * s;
      return stand({ h: .968, sp: .05, np: -.03, ny: .3 * sin(TAU * u + 1.4), sy: .2 * s, hx: .02 * s,
        Lux: mix(.75, .3, k), Luy: -.3, Luz: mix(.3, .8, k), Llx: mix(.55, -.45, k), Lly: .15 + .15 * s, Llz: mix(.5, .65, k), Lc: .12,
        Rux: .3, Ruy: -.86, Ruz: .24, Rlx: -.1, Rly: -.5, Rlz: .85, Rc: .5 }); } },
  // a driver leaning back against his van, arms folded, one foot crossed
  lean: { n: 36, loop: 1, dur: 5.5, f: u => { const s = sin(TAU * u);
      return stand({ h: .958, hz: -.035, pp: -.1, sp: -.02 + .008 * s, np: .1, ny: .34 * sin(TAU * u), Lfz: .2, Lfx: .12, Rfz: .1, Rfx: -.02, Rfy: .5,
        Lux: .24, Luy: -.82, Luz: .3, Llx: -.82, Lly: .16, Llz: .5, Lc: .55, Rux: .26, Ruy: -.78, Ruz: .36, Rlx: -.82, Rly: .3, Rlz: .46, Rc: .55 }); } },
  // standing with a glass of tea: held at the chest, now and then up to the mouth
  holdTea: { n: 60, loop: 1, dur: 6.5, f: u => { const s = sin(TAU * u), d = ss(.55, .68, u) * ss(.86, .74, u);
      return stand({ h: .972, hx: .014 * s, sp: .03 - .03 * d, np: .02 - .2 * d, ny: .2 * sin(TAU * u * 2) * (1 - d),
        Rux: mix(.24, .3, d), Ruy: mix(-.92, -.5, d), Ruz: mix(.22, .62, d), Rlx: mix(-.2, -.62, d), Rly: mix(.08, .86, d), Rlz: mix(.98, .34, d), Rc: .62, Lux: .28, Lc: .3 }); } },
  sitTea: { n: 60, loop: 1, dur: 7, f: u => { const s = sin(TAU * u), d = ss(.52, .66, u) * ss(.86, .72, u);
      return sit({ sp: .05 - .05 * d + .008 * s, np: -.03 - .2 * d, ny: .28 * sin(TAU * u * 2) * (1 - d),
        Rux: mix(.18, .28, d), Ruy: mix(-.92, -.55, d), Ruz: mix(.24, .66, d), Rlx: mix(-.14, -.62, d), Rly: mix(.0, .84, d), Rlz: mix(1, .3, d) }); } },
  // sitting and talking with the hands
  sitTalk: { n: 40, loop: 1, dur: 4.2, f: u => { const s = sin(TAU * u), s2 = sin(TAU * 3 * u), g = ss(.1, .35, u) * ss(.8, .6, u);
      return sit({ sp: .08 + .03 * s, np: -.04 + .04 * s2, ny: .42 + .1 * s, sy: .1,
        Lux: mix(.14, .42, g), Luy: mix(-.9, -.66, g), Luz: mix(.3, .46, g), Llx: mix(-.15, .2 + .1 * s2, g), Lly: mix(-.45, .25 + .2 * s2, g), Llz: .9, Lc: .2 }); } },
  // the tyre man, down on his heels, working a lever
  squat: { n: 30, loop: 1, dur: 1.5, f: u => { const s = sin(TAU * u), k = .5 + .5 * s;
      return pose({ h: .50, hz: -.1, pp: .34, sp: .32 + .08 * k, np: -.2, Lfx: .22, Rfx: .22, Lfz: .14, Rfz: -.08, Lfy: .4, Rfy: .45, Lkx: .45, Rkx: .45, Lkz: 1, Rkz: 1,
        Lik: 1, Ltx: .1, Lty: .42 + .07 * k, Ltz: .44, Rik: 1, Rtx: .12, Rty: .40 + .11 * k, Rtz: .40, Lc: .9, Rc: .9 }); } },
  // a food seller serving: 2.4 s of work on the counter, the right hand out over it with something small, a nod, and back (3.4 s in all)
  give: { n: 52, loop: 0, dur: 3.4, f: u => { const t = u * 3.4, w = 1 - ss(2.15, 2.4, t), s = sin(TAU * t / 1.6) * w, c = cos(TAU * t / 1.6) * w, g = ss(2.35, 2.75, t) * (1 - ss(3.12, 3.4, t)), nod = ss(2.76, 2.9, t) * (1 - ss(2.92, 3.08, t));
      return stand({ h: .96, pp: .06, sp: .24 - .04 * g, np: mix(.02, -.09, g) + .24 * nod, ny: .1 * s, sy: .09 * g, hz: .04, Lfx: .13, Rfx: .13, Lik: 1, Rik: 1,
        Ltx: .1 + .12 * s, Lty: .88, Ltz: .40 + .03 * c, Rtx: mix(.1 - .12 * s, .08, g), Rty: mix(.88, 1.06, g), Rtz: mix(.42 - .03 * c, .66, g), Lc: .4, Rc: mix(.4, .14, g) }); } },
};

// ---------- the poses of the living station (mods/maw2af.js): the boss's gestures, drivers, a quarrel. Added (and so baked) only when the feature asks.
const hands = (o, tx, ty, tz, c = .5) => stand({ Lik: 1, Rik: 1, Ltx: tx, Lty: ty, Ltz: tz, Rtx: tx, Rty: ty, Rtz: tz, Lc: c, Rc: c, ...o });
const feet = { Lfz: .2, Rfz: -.18, Lfx: .16, Rfx: .16 };   // braced, one foot forward
const loop = (n, dur, f) => ({ n, loop: 1, dur, f });
const LIFE = {
  // both hands going, the head forward: "that was my turn!"
  mq_argue1: loop(24, 1.6, u => { const s = sin(TAU * u), k = sin(TAU * 2 * u); return stand({ h: .965, sp: .1 + .04 * k, np: -.08 + .08 * k, ny: .12 * s, sy: .12 * s, Lfz: .12, Rfz: -.08,
    Lux: .5, Luy: -.55 + .2 * k, Luz: .45, Llx: .25 + .2 * s, Lly: .35 + .35 * k, Llz: .8, Lc: .1, Rux: .34, Ruy: -.75 - .2 * k, Ruz: .4, Rlx: .1, Rly: .15 - .3 * k, Rlz: .95, Rc: .15 }); }),
  // chest out, chins together, arms back and wide
  mq_film: loop(30, 3.2, u => { const s = sin(TAU * u); return stand({ sp: -.02, np: .03 + .015 * s, ny: .03 * s, Lfz: .1, Rfz: -.12, ux: .22, uy: -.82, uz: .52 + .012 * s, lx: -.42, ly: .66, lz: .62, c: .6 }); }),
  mq_argue2: loop(20, 1.1, u => { const s = sin(TAU * u); return stand({ h: .968, hz: .07, sp: -.1 + .03 * s, np: .02 - .08 * s, pp: .04, ...feet,
    ux: .55, uy: -.75, uz: -.3, lx: .2, ly: -.7, lz: .5, c: .85 }); }),
  mq_shove: loop(18, 1.3, u => { const a = ss(.1, .34, u) * ss(.85, .5, u); return hands({ h: .95, hz: mix(-.02, .12, a), sp: mix(.05, .3, a), np: -.12, ...feet }, .15, 1.3, mix(.22, .66, a), .15); }),
  mq_stagger: loop(20, 1.3, u => { const a = ss(.0, .25, u) * ss(1, .45, u), s = sin(TAU * 2 * u); return stand({ h: .965 - .03 * a, hz: -.16 * a, pp: -.12 * a, sp: -.2 * a, np: .1 * a, sr: .08 * s * a, Lfz: .12, Rfz: -.3 * a - .04, Rfl: .08 * a,
    Lux: mix(.3, .8, a), Luy: mix(-.95, -.2, a), Luz: .2, Llx: .5 * a, Lly: .1, Llz: .7, Rux: mix(.3, .65, a), Ruy: mix(-.95, -.35, a), Ruz: .35, Rlx: .2, Rly: .4, Rlz: .8, c: .2 }); }),
  // two fists in the other one's collar, twisting
  mq_grab: loop(20, 1.2, u => { const s = sin(TAU * u), c = cos(TAU * u); return hands({ h: .955, hz: .05, sp: .12 + .03 * s, sr: .07 * s, sy: .1 * c, np: -.08, ...feet }, .1 + .02 * s, 1.37 + .03 * c, .42, 1); }),
  // a wide, clumsy swing that goes nowhere near
  mq_swing: loop(24, 1.15, u => { const w = ss(0, .3, u) * ss(.45, .3, u), a = ss(.3, .55, u) * ss(1, .72, u); return stand({ h: .955, ...feet, sp: .06 + .14 * a, sy: .5 * w - .55 * a, np: -.05,
    Rux: mix(mix(.3, .95, w), .25, a), Ruy: mix(mix(-.8, .1, w), .05, a), Ruz: mix(mix(.3, -.45, w), 1, a), Rlx: mix(.1, -.5, a), Rly: mix(.5, .1, a), Rlz: mix(.5, .85, a), Rc: 1,
    Lux: .35, Luy: -.7, Luz: .45, Llx: -.2, Lly: .6, Llz: .7, Lc: .9 }); }),
  mq_block: loop(20, 1.15, u => { const k = ss(.3, .55, u) * ss(1, .7, u); return stand({ h: .95 - .03 * k, hz: -.06 * k, pp: -.04, sp: -.03 - .1 * k, np: .14 + .1 * k, sy: .2 * k, ...feet,
    ux: .34, uy: mix(-.6, -.15, k), uz: .62, lx: -.45, ly: .9, lz: .25, c: .7 }); }),
  // the boss between two men, an arm to each chest
  mq_holdback: loop(20, 1.4, u => { const s = sin(TAU * u); return stand({ h: .955, Lfx: .22, Rfx: .22, sr: .04 * s, ny: .55 * s, np: -.03, ux: .99, uy: -.12 + .04 * s, uz: .16, lx: .97, ly: .05, lz: .22, c: .08 }); }),
  // one step up into the van
  mq_board: { n: 24, loop: 0, dur: 1.2, f: u => { const a = ss(0, .45, u), b = ss(.45, 1, u); return pose({ h: mix(mix(.97, .9, a), .62, b), pp: mix(0, .3, a), sp: mix(.02, .5, a) - .2 * b, np: -.3 * a,
    Lfx: .12, Rfx: .12, Lfz: mix(.03, .34, a), Lfl: .3 * a * (1 - b), Rfz: mix(-.03, .14, b), Rfl: .26 * b, Lkz: 1, Rkz: 1,
    Lux: .3, Luy: mix(-1, .05, a) - .5 * b, Luz: mix(0, .85, a), Llx: -.1, Lly: mix(-1, .3, a), Llz: .8, Lc: .8, Rux: .25, Ruy: -.9, Ruz: .3, Rlx: -.2, Rly: -.3, Rlz: .9 }); } },
  mq_count: loop(16, .8, u => { const s = sin(TAU * u); return stand({ sp: .05, np: .32, Lik: 1, Ltx: .05, Lty: 1.14, Ltz: .3, Lc: .6, Rik: 1, Rtx: .03 + .03 * s, Rty: 1.19 + .02 * s, Rtz: .31, Rc: .7 }); }),
  mq_write: loop(20, 1.4, u => { const s = sin(TAU * 2 * u), c = cos(TAU * 3 * u); return stand({ sp: .06, np: .34, Lik: 1, Ltx: .07, Lty: 1.16, Ltz: .3, Lc: .45, Rik: 1, Rtx: .02 + .025 * s, Rty: 1.2 + .012 * c, Rtz: .32, Rc: .85 }); }),
  mq_whistle: loop(16, 1, u => stand({ sp: .03, np: -.05, Rik: 1, Rtx: .02, Rty: 1.56, Rtz: .17, Rc: .7, Lux: .7, Luy: .25 + .2 * sin(TAU * u), Luz: .55, Llx: .2, Lly: .8, Llz: .5, Lc: .1 })),
  mq_point: loop(20, 1.8, u => stand({ sp: .02, np: -.02, sy: -.12, Rux: .35, Ruy: -.05 + .06 * sin(TAU * u), Ruz: .95, Rlx: .08, Rly: .06, Rlz: 1, Rc: .75 })),
  mq_stop: loop(20, 1.6, u => stand({ sp: -.02, np: -.02, Rux: .3, Ruy: -.35, Ruz: .85, Rlx: .0, Rly: .72 + .08 * sin(TAU * u), Rlz: .7, Rc: .05, Lux: .28 })),
  mq_wave: loop(16, .8, u => { const s = sin(TAU * u); return stand({ np: -.03, Rux: .55, Ruy: .15, Ruz: .5, Rlx: .2 + .25 * s, Rly: .85, Rlz: .45, Rc: .15 }); }),
  mq_slap: loop(16, .55, u => { const a = sin(PI * u) ** .5; return hands({ h: .96, sp: .14, np: .04 }, .2, mix(1.12, .98, a), mix(.3, .56, a), .1); }),
  mq_thank: loop(20, 2.4, u => { const s = sin(TAU * u); return stand({ sp: .08 + .05 * max(0, s), np: .14 + .12 * max(0, s), Rik: 1, Rtx: -.06, Rty: 1.26, Rtz: .16, Rc: .15, Lux: .26 }); }),
  mq_beads: loop(30, 2.6, u => { const s = sin(TAU * u); return stand({ h: .972, hx: .014 * s, ny: .3 * sin(TAU * u + 1), np: .02, Rik: 1, Rtx: .15, Rty: 1.02 + .012 * sin(TAU * 4 * u), Rtz: .26, Rc: .6, Lux: .24, Luy: -.96, Luz: -.25, Llx: -.55, Lly: -.75, Llz: -.3 }); }),
  mq_wipe: loop(24, 1.4, u => { const s = sin(TAU * u), c = cos(TAU * u); return stand({ h: .958, sp: .26, np: -.06, pp: .05, ...feet, Rik: 1, Rtx: .12 + .2 * c, Rty: 1.2 + .14 * s, Rtz: .56, Rc: .25, Lux: .3, Luz: .15 }); }),
  mq_shake: loop(20, .9, u => stand({ sp: .08, np: -.02, Rik: 1, Rtx: -.02, Rty: 1.06 + .035 * sin(TAU * 2 * u), Rtz: .44, Rc: .75, Lux: .34, Luy: -.6, Luz: .6, Llx: .15, Lly: .1, Llz: 1, Lc: .1 })),
  mq_kiss: loop(20, 2.2, u => { const k = .85 + .15 * sin(TAU * u); return hands({ hz: .06, sp: .2 * k, np: .16 * k, h: .975 }, .2, 1.34, .34, .2); }),
  mq_bow: loop(20, 2.2, u => stand({ sp: .16 + .02 * sin(TAU * u), np: .36, ux: .3, uy: -.9, uz: .3, lx: .1, ly: -.6, lz: .75 })),
  mq_tied: loop(20, 1.3, u => { const s = sin(TAU * u), k = sin(TAU * 2 * u); return stand({ h: .97, hx: .025 * s, sr: .06 * k, sy: .14 * s, sp: .02, np: -.05, ny: .4 * s, ux: .08, uy: -1, uz: 0, lx: -.05, ly: -1, lz: .08, c: .9 }); }),
  // lost, looking about, a bag at the side
  mq_look: loop(36, 4, u => stand({ h: .974, ny: .75 * sin(TAU * u), sy: .2 * sin(TAU * u), np: -.05, Lik: 1, Ltx: .05, Lty: 1.62, Ltz: .2, Lc: .1, Rux: .27 })),
};
const add = set => { for (const [n, c] of Object.entries(set)) if (!CLIPS[n]) { CLIPS[n] = c; clipIndex[n] = clipNames.length; clipNames.push(n); } };
add(EXTRA);
// the living station's poses: asked for before the crowd is loaded and baked
export const addLifeClips = () => add(LIFE);
