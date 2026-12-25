// The poses of the new characters (boss, drivers, collectors, El Sayes, people of the street), and their own baker.
// Nothing here touches the city's clip table. A clip: { n, dur, loop, f(u, s) -> pose }, s = body height / 1.74 (hand targets scale with it);
// hip = height of the hips in metres for poses on the ground (scaled by s). Hand targets (ik) use mirrored x: positive is away from the body,
// so a right hand on the heart (left of the chest) has a negative tx.
import * as THREE from 'three';
import { makeRig, pose, blend, gait, cadence, cl, mix, ss } from '../anim.js';
const { sin, cos, PI, max, min, abs } = Math, TAU = PI * 2;

const stand = (o = {}) => pose({ h: .972, Lc: .2, Rc: .2, Lfx: .13, Rfx: .13, Lfz: .035, Rfz: -.035, Lfy: .15, Rfy: .19, sp: .025, np: .02, ...o });
const breathe = (u, o = {}) => { const s = sin(TAU * u); return stand({ h: .972 + .0035 * s, hx: .016 * s, pr: .018 * s, sr: -.022 * s, sp: .03 + .012 * s, ny: .04 * sin(TAU * u * 2), ...o }); };
const R = (o) => { const q = {}; for (const k in o) q['R' + k] = o[k]; return q; }, L = (o) => { const q = {}; for (const k in o) q['L' + k] = o[k]; return q; };
// arm directions (upper, forearm), x away from the body, curl of the fingers
const arm = (ux, uy, uz, lx, ly, lz, c = .3) => ({ ux, uy, uz, lx, ly, lz, c, ik: 0 });
// a hand at a point: tx, ty, tz in metres for a 1.74 m body, ey = where the elbow goes (negative: down)
const at = (s, tx, ty, tz, c = .3, ey = -1) => ({ ik: 1, tx: tx * s, ty: ty * s, tz: tz * s, c, ey });
const HANG = arm(.26, -1, -.03, .12, -1, .22, .42);

// sitting on the ground, legs folded (ankles crossed in front)
const sitg = (o = {}) => pose({ pp: -.06, sp: .2, np: -.06, Lfx: -.1, Rfx: -.04, Lfz: .28, Rfz: .2, Lfl: .03, Rfl: -.02, Lfy: 1.2, Rfy: 1.2, fp: .15, kx: 1, ky: .12, kz: .42,
  ...L(arm(.24, -.9, .3, -.3, -.55, .75, .35)), ...R(arm(.24, -.9, .3, -.3, -.55, .75, .35)), ...o });
// back against a wall, knees up
const sitk = (o = {}) => pose({ pp: -.2, sp: .14, np: .02, Lfx: .14, Rfx: .17, Lfz: .48, Rfz: .56, Lfy: .2, Rfy: .3, kx: .12, ky: 1, kz: .35,
  ...L(arm(.2, -.75, .65, -.5, -.05, .85, .4)), ...R(arm(.22, -.75, .65, -.5, -.05, .85, .4)), ...o });
// squatting on the heels
const squat = (o = {}) => pose({ pp: .32, sp: .34, np: -.3, Lfx: .17, Rfx: .17, Lfz: .14, Rfz: .04, Lfy: .3, Rfy: .34, kx: .35, ky: .55, kz: 1, Rfp: .0, ...o });
const lying = (o = {}) => pose({ pp: -1.52, sp: -.02, np: .2, ny: .25, Lfx: .13, Rfx: .1, Lfz: .8, Rfz: .72, Lfy: .25, Rfy: .3, Lfl: .01, Rfl: .03, Lfp: -.8, Rfp: -.5, kx: .15, ky: 1, kz: .1,
  ...L(arm(.42, -.92, .02, .06, -1, .12, .3)), ...R(arm(.3, -.9, .25, -.75, -.35, .5, .3)), ...o });

const sitGround = sitg(), standing = stand();
export const CLIPS = {
  idle: { n: 30, dur: 4.6, f: u => breathe(u, { ...L(HANG), ...R(HANG) }) },
  walk: { n: 28, v: 1.25, f: u => { const p = gait(u, 1.25); p.Lc = p.Rc = .3; return p; } },
  jog: { n: 22, v: 3.4, f: u => { const p = gait(u, 3.4); p.Lc = p.Rc = .6; return p; } },
  talk: { n: 36, dur: 4.2, f: u => { const s = sin(TAU * u), s2 = sin(TAU * 2 * u), g = ss(.08, .3, u) * ss(.72, .5, u), g2 = ss(.45, .62, u) * ss(.97, .8, u);
      return breathe(u, { np: -.02 + .05 * s2, ny: .1 * sin(TAU * u * 2 + 1), sy: .05 * s,
        Lux: mix(.26, .34, g), Luy: mix(-1, -.75, g), Luz: mix(-.03, .34, g), Llx: mix(.12, .05, g), Lly: mix(-1, -.1, g) + .28 * s2 * g, Llz: mix(.22, .95, g), Lc: mix(.45, .08, g),
        Rux: mix(.26, .36, g2), Ruy: mix(-1, -.7, g2), Ruz: mix(-.03, .34, g2), Rlx: mix(.12, .2, g2), Rly: mix(-1, -.05, g2) + .2 * s2 * g2, Rlz: mix(.22, .9, g2), Rc: mix(.45, .1, g2) }); } },
  // ---- the station
  wave: { n: 24, dur: 1.5, f: u => { const s = sin(TAU * 2 * u); return breathe(u, { sp: -.02, np: -.03, ...L(HANG), ...R(arm(.62, .5, .08, .42 + .42 * s, .86, .16, .1)) }); } },
  beckon: { n: 24, dur: 1.2, f: u => { const s = sin(TAU * u), k = ss(-.6, 1, s); return breathe(u, { sp: -.01, np: -.04, ny: .06, ...L(HANG), ...R(arm(.42, -.28, .74, mix(.05, -.12, k), mix(.25, 1, k), mix(.95, -.12, k), mix(.05, .3, k))) }); } },
  stop: { n: 16, dur: 2.2, f: u => breathe(u, { sp: -.04, np: -.03, Lfz: .12, Rfz: -.1, ...L(HANG), ...R(arm(.34, -.16, .93, .02, .82, .57, 0)) }) },
  point: { n: 24, dur: 2.4, f: u => { const e = sin(TAU * 2 * u); return breathe(u, { np: -.04, ...L(HANG), ...R(arm(.3, -.1 + .03 * e, .95, .06, .08 + .06 * e, 1, .18)), Rc: .2 }); } },
  whistle: { n: 20, dur: 1.4, f: (u, s) => { const b = ss(.1, .2, u) * ss(.8, .65, u); return breathe(u, { sp: .02 - .05 * b, np: -.03 - .05 * b, ...L(HANG), ...R(at(s, .015, 1.545 + .008 * b, .165, .8, -.8)) }); } },
  count: { n: 24, dur: 1.6, f: (u, s) => { const k = (u * 2) % 1, lick = ss(0, .25, k) * ss(.6, .4, k); return breathe(u, { sp: .07, np: .3, ny: -.04,
        ...L(at(s, .03, 1.13, .27, .75, -1.2)), ...R(at(s, .02 - .05 * lick, 1.155 + .03 * lick, .29 + .02 * lick, .55, -1.2)) }); } },
  write: { n: 24, dur: 2.0, f: (u, s) => { const w = sin(TAU * 4 * u) * .012, d = sin(TAU * u) * .02; return breathe(u, { sp: .08, np: .32, ny: -.08,
        ...L(at(s, .05, 1.17, .25, .45, -1.2)), ...R(at(s, -.015 + w + d, 1.19 + w * .5, .27, .85, -1)) }); } },
  argue1: { n: 36, dur: 2.2, f: u => { const s = sin(TAU * u), j = sin(TAU * 3 * u); return stand({ h: .96, sp: .17 + .03 * j, pp: .04, np: -.14 + .03 * j, ny: .08 * s, sy: -.12, hz: .05, Lfz: .2, Rfz: -.2,
        ...R(arm(.3, -.3 + .14 * j, .9, -.02, .12 + .3 * j, .96, .75)), Ruz: .9, ...L(arm(.5, -.82, -.1, .3, -.6, .6, .85)) }); } },
  argue2: { n: 36, dur: 2.0, f: (u, s) => { const k = sin(TAU * 2 * u), j = sin(TAU * u); return stand({ h: .96, sp: .14 + .04 * k, pp: .06, np: -.16, ny: .06 * j, hz: .08 + .03 * k, Lfz: .22, Rfz: -.2,
        ...L(arm(.62, -.62 + .12 * k, .3, .5, .1 + .2 * k, .82, .1)), ...R(arm(.62, -.62 - .12 * k, .3, .5, .1 - .2 * k, .82, .1)) }); } },
  shove: { n: 24, dur: .9, loop: 0, f: (u, s) => { const wind = ss(0, .28, u) * ss(.45, .3, u), go = ss(.3, .45, u) * ss(1, .7, u);
      const p = stand({ h: .955, hz: -.06 * wind + .14 * go, sp: .02 - .08 * wind + .26 * go, np: -.1, Lfz: .08 + .26 * go, Rfz: -.2, ...L(HANG), ...R(HANG) });
      const back = stand({ ...p, ...L(at(s, .16, 1.22, .14, .15, -1)), ...R(at(s, .16, 1.22, .14, .15, -1)) }), out = stand({ ...p, ...L(at(s, .13, 1.34, .62, .05, -.8)), ...R(at(s, .13, 1.34, .62, .05, -.8)) });
      return go > 0 ? blend(p, out, go) : blend(p, back, wind); } },
  grab: { n: 24, dur: 1.3, f: (u, s) => { const k = sin(TAU * u), j = sin(TAU * 3 * u); return stand({ h: .958, sp: .12 + .05 * k, np: -.1, sy: .07 * k, hz: .05 + .03 * k, Lfz: .24, Rfz: -.2,
        ...L(at(s, .05 + .015 * j, 1.35 + .02 * j, .44 - .05 * k, .95, -1)), ...R(at(s, .06 - .015 * j, 1.37 - .02 * j, .46 - .05 * k, .95, -1)) }); } },
  swing: { n: 26, dur: .85, loop: 0, f: (u, s) => { const w = ss(0, .34, u), go = ss(.36, .54, u), rec = ss(.66, 1, u);
      const guard = stand({ h: .95, Lfz: .24, Rfz: -.22, np: -.02, ...L(arm(.3, -.8, .5, -.35, .75, .55, 1)), ...R(arm(.3, -.9, .25, -.3, .8, .5, 1)) });
      const back = pose({ ...guard, sy: -.55, py: -.22, hz: -.03, ...R(arm(.8, -.35, -.5, .3, .35, .85, 1)) }, guard);
      const hit = pose({ sy: .5, py: .25, hz: .15, sp: .14, ...R(arm(.34, .02, .94, -.62, .05, .78, 1)), ...L(arm(.4, -.85, .25, -.3, .7, .6, 1)) }, guard);
      return blend(blend(blend(guard, back, w), hit, go), guard, rec); } },
  block: { n: 20, dur: 1.4, f: u => { const k = sin(TAU * 2 * u); return stand({ h: .93, sp: .14, np: .16, hz: -.03, Lfz: .22, Rfz: -.22, sy: .08 * k,
        ...L(arm(.16, -.3, .94, -.72, .68, .1, .7)), ...R(arm(.2, -.5, .85, -.5, .86, .08, .7)) }); } },
  stagger: { n: 24, dur: 1.0, loop: 0, f: u => { const a = sin(PI * cl(u * 1.15)), b = ss(.1, .5, u) * ss(1, .6, u);
      return stand({ h: .972 - .05 * a, hz: -.2 * ss(0, .6, u), hx: .07 * b, sp: -.3 * a, pp: -.08 * a, np: -.22 * a, ny: .25 * b, sr: .14 * b, Lfz: .035 - .12 * ss(.35, .8, u), Rfz: -.035 - .34 * ss(0, .4, u), Rfl: .09 * sin(PI * cl(u / .4)),
        ...L(arm(.26 + .6 * a, -1 + .7 * a, -.03 + .35 * a, .12 + .4 * a, -1 + a, .22 + .5 * a, .2)), ...R(arm(.26 + .7 * a, -1 + .9 * a, .2 * a, .12 + .5 * a, -1 + 1.3 * a, .4, .2)) }); } },
  // knocked off his feet: backwards, ending flat on the ground (the hips drop from standing to .13 m)
  fall: { n: 36, dur: 1.15, loop: 0, hip: u => mix(.93, .13, ss(.08, .78, u) ** 1.4), f: (u, s) => { const a = ss(0, .35, u), b = ss(.25, .8, u), bump = sin(PI * cl((u - .72) / .28)) * .05;
      const p0 = stand({ ...L(HANG), ...R(HANG) }), p1 = pose({ pp: -.55, sp: -.3, np: -.1, Lfz: .28, Rfz: .1, Lfx: .16, Rfx: .18, ky: .2, ...L(arm(.75, .1, .5, .5, .5, .6, .15)), ...R(arm(.8, .2, .4, .6, .6, .5, .15)) }, p0);
      const p2 = pose({ ...lying(), pp: -1.52, np: .25 + bump * 3, ...L(arm(.8, -.55, -.1, .65, -.55, .3, .2)), ...R(arm(.75, -.6, .05, .5, -.3, .7, .2)) }, p0);
      return blend(blend(p0, p1, a), p2, b); } },
  getup: { n: 44, dur: 2.0, loop: 0, hip: u => u < .35 ? mix(.13, .2, ss(0, .35, u)) : mix(.2, .93, ss(.45, 1, u)), f: (u, s) => {
      const p0 = pose({ ...lying(), ...L(arm(.8, -.55, -.1, .65, -.55, .3, .2)), ...R(arm(.75, -.6, .05, .5, -.3, .7, .2)) });
      const p1 = pose({ pp: -.3, sp: .5, np: -.1, Lfx: .16, Rfx: .2, Lfz: .5, Rfz: .34, kx: .2, ky: 1, kz: .2, ...L(arm(.5, -.75, -.45, .3, -.9, -.2, .2)), ...R(arm(.4, -.7, .5, -.1, -.6, .8, .3)) });
      const p2 = squat({ pp: .45, sp: .45, np: -.45, Lfz: .25, Rfz: -.1, ...L(arm(.25, -.7, .65, -.1, -.85, .5, .35)), ...R(arm(.4, -.9, .1, .1, -1, .15, .25)) });
      return blend(blend(blend(p0, p1, ss(0, .35, u)), p2, ss(.32, .66, u)), stand({ ...L(HANG), ...R(HANG) }), ss(.62, 1, u)); } },
  holdback: { n: 30, dur: 1.8, f: (u, s) => { const k = sin(TAU * u), j = sin(TAU * 2 * u); return stand({ h: .945, sp: .04, sy: .08 * k, np: -.02, ny: .65 * sin(TAU * u), hx: .03 * k, Lfx: .25, Rfx: .25, Lfz: .05, Rfz: -.05, Lfy: .4, Rfy: .4,
        ...L(arm(.95, -.12 + .05 * j, .26, .92, .12, .36, 0)), ...R(arm(.95, -.12 - .05 * j, .26, .92, .12, .36, 0)) }); } },
  // up into a van or microbus: right foot onto the step, head and shoulders ducking in, the left following
  board: { n: 40, dur: 1.7, loop: 0, f: u => { const lift = ss(0, .3, u), over = ss(.3, .7, u), up = ss(.6, 1, u);
      const p0 = stand({ ...L(HANG), ...R(HANG) });
      const p1 = pose({ h: .96, pp: .1, sp: .2, np: -.1, Rfz: .34, Rfl: .34, Rfp: .1, Lfz: -.04, ...L(arm(.3, -.8, .4, 0, -.5, .85, .4)), ...R(arm(.35, -.35, .9, 0, .3, .95, .6)) }, p0);
      const p2 = pose({ h: 1.12, hz: .34, pp: .42, sp: .5, np: -.3, Rfz: .42, Rfl: .36, Rfp: 0, Lfz: .2, Lfl: .2, Lfp: .8, ...L(arm(.35, -.6, .7, -.1, -.2, .97, .5)), ...R(arm(.4, -.3, .85, 0, .2, .98, .6)) }, p0);
      const p3 = pose({ h: 1.24, hz: .62, pp: .25, sp: .55, np: -.35, Rfz: .72, Rfl: .36, Rfp: 0, Lfz: .55, Lfl: .37, Lfp: .1, ...L(arm(.3, -.75, .55, 0, -.6, .8, .4)), ...R(arm(.3, -.8, .5, 0, -.6, .8, .4)) }, p0);
      return blend(blend(blend(p0, p1, lift), p2, over), p3, up); } },
  slap: { n: 30, dur: 1.1, loop: 0, f: u => { const hit = max(sin(PI * cl((u - .2) / .2)), sin(PI * cl((u - .55) / .2))), ready = ss(0, .18, u) * ss(1, .85, u);
      const p0 = stand({ ...L(HANG), ...R(HANG) }), p1 = stand({ sp: .1 + .1 * hit, np: .02, sy: .1 - .22 * hit, hz: .03 * hit, Lfz: .16, Rfz: -.14, ...L(HANG), ...R(arm(.46, mix(-.05, -.55, hit), mix(.6, .85, hit), mix(.1, -.05, hit), mix(.95, -.05, hit), mix(.25, .98, hit), 0)) });
      return blend(p0, p1, ready); } },
  accept: { n: 30, dur: 1.8, loop: 0, f: (u, s) => { const k = ss(0, .3, u) * ss(1, .78, u), p0 = stand({ ...L(HANG), ...R(HANG) });
      return blend(p0, stand({ sp: .09, np: .16, ...L(HANG), ...R(at(s, .09, 1.1, .46, .25, -1)) }), k); } },
  thank: { n: 36, dur: 2.4, loop: 0, f: (u, s) => { const k = ss(0, .25, u) * ss(1, .82, u), bow = ss(.25, .5, u) * ss(.85, .6, u), p0 = stand({ ...L(HANG), ...R(HANG) });
      return blend(p0, stand({ sp: .04 + .16 * bow, np: .06 + .2 * bow, ...L(HANG), ...R(at(s, -.07, 1.27 - .02 * bow, .17 + .05 * bow, .15, -1)) }), k); } },
  wipe: { n: 24, dur: 1.4, f: (u, s) => { const c = cos(TAU * u), q = sin(TAU * u); return stand({ h: .95, sp: .26, pp: .06, np: .1, hx: .05 * c, Lfz: .14, Rfz: -.12, ...L(at(s, .24, .98, .3, .4, -.6)), ...R(at(s, .1 + .2 * c, 1.22 + .12 * q, .56, .15, -1)) }); } },
  shrug: { n: 24, dur: 2.0, f: u => { const k = ss(.1, .35, u) * ss(.85, .6, u); return breathe(u, { np: -.04 * k, sr: .05 * k, ...L(arm(.26 + .14 * k, -1, .12 * k, .12 + .6 * k, -1 + .9 * k, .22 + .6 * k, .15)), ...R(arm(.26 + .14 * k, -1, .12 * k, .12 + .6 * k, -1 + .9 * k, .22 + .6 * k, .15)) }); } },
  // ---- sitting, on a chair and on the ground
  sit: { n: 30, dur: 5.2, f: u => { const s = sin(TAU * u); return pose({ h: .6, hz: -.04, sp: .05 + .01 * s, np: -.02, ny: .12 * sin(TAU * u * 2), pp: .02, Lfx: .12, Rfx: .14, Lfz: .42, Rfz: .34, Lfy: .2, Rfy: .34, kx: .2, ky: .3, kz: 1,
        ...L(arm(.16, -.9, .34, -.2, -.45, .87, .4)), ...R(arm(.18, -.9, .3, -.22, -.42, .87, .4)) }); } },
  sittea: { n: 48, dur: 6.5, f: (u, s) => { const d = ss(.22, .36, u) * ss(.62, .48, u), base = CLIPS.sit.f(u, s); const up = pose({ np: -.06, ...R({ ...arm(.2, -.85, .42, -.55, .82, .1, .7) }) }, base), low = pose({ ...R({ ...arm(.2, -.9, .3, -.25, -.1, .96, .7) }) }, base);
      return blend(low, up, d); } },
  sitground: { n: 30, hip: () => .15, dur: 5.4, f: u => { const s = sin(TAU * u); return sitg({ sp: .2 + .012 * s, ny: .14 * sin(TAU * u * 2) }); } },
  sitknees: { n: 30, hip: () => .14, dur: 5.8, f: u => { const s = sin(TAU * u); return sitk({ sp: .14 + .012 * s, np: .03 + .03 * s, ny: .1 * sin(TAU * u * 2) }); } },
  sitlook: { n: 30, hip: () => .15, dur: 4.8, f: u => sitg({ sp: .1, np: -.3, ny: .06 * sin(TAU * u) }) },
  sittalk: { n: 40, hip: () => .15, dur: 4.4, f: u => { const s = sin(TAU * 2 * u), g = ss(.1, .3, u) * ss(.8, .6, u); return sitg({ sp: .2 + .02 * s, np: -.1 + .05 * s, ny: .1 * sin(TAU * u), ...R(arm(.3, -.8, .5, .1, mix(-.55, .15, g) + .15 * s * g, .85, mix(.35, .05, g))) }); } },
  drink: { n: 48, hip: () => .15, dur: 5.5, f: (u, s) => { const d = ss(.2, .36, u) * ss(.66, .5, u); return blend(sitg({ ...R(arm(.26, -.9, .3, -.3, -.2, .93, .75)) }), sitg({ np: -.14, sp: .14, ...R(arm(.24, -.8, .52, -.62, .78, -.05, .75)) }), d); } },
  eat: { n: 32, hip: () => .15, dur: 2.8, f: (u, s) => { const d = ss(.18, .42, u) * ss(.7, .5, u), ch = sin(TAU * 4 * u) * ss(.6, .7, u); return blend(sitg({ np: .12 + .03 * ch, ...L(arm(.24, -.9, .35, -.5, -.05, .85, .6)), ...R(arm(.24, -.9, .35, -.5, -.1, .85, .6)) }), sitg({ np: .0, ...L(arm(.22, -.82, .5, -.66, .72, .05, .65)), ...R(arm(.22, -.82, .5, -.66, .72, .05, .65)) }), d); } },
  standdrink: { n: 40, dur: 5, f: u => { const d = ss(.2, .36, u) * ss(.66, .5, u); return blend(breathe(u, { ...L(HANG), ...R(arm(.24, -.95, .12, -.1, -.35, .93, .75)) }), breathe(u, { np: -.12, ...L(HANG), ...R(arm(.24, -.66, .66, -.55, .82, -.1, .75)) }), d); } },
  warm: { n: 36, hip: () => .15, dur: 4.2, f: u => { const s = sin(TAU * 3 * u); return sitg({ sp: .34, np: -.02, ...L(arm(.22, -.6, .78, -.2, .02 + .06 * s, .98, .08)), ...R(arm(.22, -.6, .78, -.2, .02 - .06 * s, .98, .08)) }); } },
  stir: { n: 36, hip: () => .15, dur: 2.6, f: u => { const s = sin(TAU * u), c = cos(TAU * u); return sitg({ sp: .36, np: .06, sy: .08 * s, ...R(arm(.24 + .06 * c, -.62, .76, -.2 + .1 * s, -.35, .9, .8)) }); } },
  sleep: { n: 24, hip: () => .12, dur: 5.6, f: u => { const s = sin(TAU * u); return lying({ sp: -.02 + .018 * s, np: .22 }); } },
  lie: { n: 24, hip: () => .12, dur: 5.6, f: u => { const s = sin(TAU * u); return lying({ sp: -.02 + .015 * s, np: .1, ny: .5, ...R(arm(.4, -.85, .1, .0, -1, .15, .3)) }); } },
  // squatting: sorting bottles into a sack, feeding a cat
  sort: { n: 40, hip: () => .42, dur: 3.2, f: u => { const a = ss(.05, .35, u) * ss(.75, .45, u), s = sin(TAU * u); return squat({ sp: .42 + .08 * a, np: -.3 + .25 * (1 - a), sy: .3 - .6 * a,
        ...L(arm(.3, -.6, .74, -.1, -.6, .8, .7)), ...R(arm(.42 - .2 * a, -.75 + .2 * a, .55 + .2 * a, -.1, -.75, .65, .75)) }); } },
  feed: { n: 36, hip: () => .42, dur: 3.4, f: u => { const a = .5 + .5 * sin(TAU * u); return squat({ sp: .36, np: .02 + .06 * a, ny: -.1, ...L(arm(.28, -.8, .5, -.2, -.3, .92, .3)), ...R(arm(.16, -.72 + .08 * a, .68, -.04, -.6 + .1 * a, .8, .35)) }); } },
  // cowering from a blow that was not meant for them
  duck: { n: 24, dur: 1.6, loop: 0, f: u => { const k = ss(0, .18, u) * ss(1, .7, u); return blend(stand({ ...L(HANG), ...R(HANG) }), squat({ h: .7, sp: .42, np: .3, ny: .4, ...L(arm(.3, -.2, .92, -.55, .8, -.15, .2)), ...R(arm(.34, -.05, .9, -.6, .75, -.25, .2)) }), k); } },
  flinch: { n: 24, hip: () => .15, dur: 1.6, loop: 0, f: u => { const k = ss(0, .18, u) * ss(1, .7, u); return blend(sitg(), sitg({ sp: -.05, sr: .2, np: .1, ny: .5, ...L(arm(.3, -.2, .9, -.5, .85, -.1, .15)), ...R(arm(.36, -.1, .9, -.6, .75, -.2, .15)) }), k); } },
  // thanks without getting up: the right hand on the heart and a small bow of the head (on the ground, on a seat)
  gthank: { n: 36, dur: 2.6, loop: 0, hip: () => .15, f: (u, s) => { const k = ss(0, .25, u) * ss(1, .8, u), bow = ss(.25, .5, u) * ss(.85, .6, u); return blend(sitg({ np: -.2 }), sitg({ sp: .18 + .16 * bow, np: -.12 + .34 * bow, ...R(at(s, -.07, .66 - .02 * bow, .2 + .06 * bow, .15, -1)) }), k); } },
  sitthank: { n: 36, dur: 2.6, loop: 0, f: (u, s) => { const k = ss(0, .25, u) * ss(1, .8, u), bow = ss(.25, .5, u) * ss(.85, .6, u), p0 = CLIPS.sit.f(0, s); return blend(p0, pose({ np: -.06 + .3 * bow, sp: .04 + .18 * bow, ...R(at(s, -.07, .95 - .02 * bow, .16 + .08 * bow, .15, -1)) }, p0), k); } },
  siteat: { n: 32, dur: 2.8, f: (u, s) => { const d = ss(.18, .42, u) * ss(.7, .5, u), ch = sin(TAU * 4 * u) * ss(.6, .7, u), p0 = CLIPS.sit.f(0, s); return blend(pose({ np: .1 + .03 * ch, ...R(arm(.22, -.9, .3, -.3, -.15, .93, .65)) }, p0), pose({ np: 0, ...R(arm(.22, -.82, .5, -.66, .72, .05, .65)) }, p0), d); } },
  push: { n: 28, v: .8, f: u => { const p = gait(u, .8); Object.assign(p, { sp: .24, pp: .08, np: -.2 }); for (const S of 'LR') Object.assign(p, { [S + 'ux']: .2, [S + 'uy']: -.82, [S + 'uz']: .55, [S + 'lx']: .02, [S + 'ly']: -.3, [S + 'lz']: .95, [S + 'c']: .95 }); return p; } },
};
// the names used in the brief, and the other words people will try
export const ALIAS = { 'count money': 'count', 'grab collar': 'grab', 'hold back': 'holdback', 'stop hand': 'stop', 'step into a vehicle': 'board', 'slap on the bodywork': 'slap', sitchair: 'sit', walkS: 'walk', walkM: 'walk', stand: 'idle' };
export const clipNames = Object.keys(CLIPS);
export const clipDur = n => { const c = CLIPS[n]; return c.v ? 1 / cadence(c.v) : c.dur; };

/** Build the skeleton of one body and bake every clip into a float texture of bone matrices (same layout as the city's). */
export function bake(e) {
  const root = new THREE.Group(), B = e.bones.map(([n, p, w]) => { const o = new THREE.Bone(); o.name = n; o.userData.rest = new THREE.Vector3(...w); return o; });
  e.bones.forEach(([n, p], i) => { B[i].position.copy(B[i].userData.rest); if (p >= 0) B[i].position.sub(B[p].userData.rest); (p >= 0 ? B[p] : root).add(B[i]); }); root.updateMatrixWorld(true);
  const bone = Object.fromEntries(B.map(o => [o.name, o])), rig = makeRig({ bone, root }), nb = B.length, inv = B.map(o => new THREE.Matrix4().makeTranslation(-o.userData.rest.x, -o.userData.rest.y, -o.userData.rest.z));
  const hipDrop = bone['upperleg01.L'].userData.rest.y - bone.root.userData.rest.y, s = e.height / 1.74;
  let rows = 0; const info = {}; for (const n of clipNames) { const c = CLIPS[n]; info[n] = { row: rows, n: c.n, loop: c.loop === 0 ? 0 : 1, phone: 0, dur: clipDur(n), v: (c.v || 0) * s }; rows += c.n; }
  const data = new Float32Array(nb * 3 * rows * 4), m = new THREE.Matrix4(); let r = 0;
  for (const n of clipNames) { const c = CLIPS[n], loop = info[n].loop; for (let k = 0; k < c.n; k++) { const u = loop ? k / c.n : k / (c.n - 1), p = c.f(u, s);
      if (c.hip) p.h = (c.hip(u) * s + hipDrop * (1 - cos(p.pp))) / rig.H0;
      rig.apply(p); root.updateMatrixWorld(true);
      for (let b = 0; b < nb; b++) { m.multiplyMatrices(B[b].matrixWorld, inv[b]); const el = m.elements, o = (r * nb * 3 + b * 3) * 4; for (let q = 0; q < 3; q++) { data[o + q * 4] = el[q]; data[o + q * 4 + 1] = el[4 + q]; data[o + q * 4 + 2] = el[8 + q]; data[o + q * 4 + 3] = el[12 + q]; } } r++; } }
  const tex = new THREE.DataTexture(data, nb * 3, rows, THREE.RGBAFormat, THREE.FloatType); tex.minFilter = tex.magFilter = THREE.NearestFilter; tex.generateMipmaps = false; tex.needsUpdate = true;
  return { tex, info, nb, rows };
}
