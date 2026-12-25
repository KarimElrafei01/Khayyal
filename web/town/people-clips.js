// People clips: poses from the hero's pose system (anim.js), baked to bone matrices once at load.
// Row layout of the bone texture: one row per frame, three texels (matrix rows) per bone.
import * as THREE from 'three';
import { makeRig, base, pose, blend, gait, cadence, cl, mix, ss } from '../anim.js';
const { sin, cos, PI } = Math, TAU = PI * 2;
const stand = (o = {}) => pose({ Lc: .18, Rc: .18, Lfx: .12, Rfx: .12, Lfz: .035, Rfz: -.035, Lfy: .14, Rfy: .18, sp: .025, np: .02, ...o });
const eas = t => t * t * (3 - 2 * t);
const relax = p => { p.Lc = p.Rc = .2; return p; };

// getting up from a chair: lean forward, then rise; the body ends up STAND_Z in front of where it sat (people.js moves the person there)
export const STAND_Z = .24;
const rise = u => { const a = eas(cl(u / .42)), b = eas(cl((u - .3) / .7));
  const sit = CLIPS.sit.f(0), lean = pose({ h: .66, hz: .14, sp: .34, pp: .22, np: -.3, Lfz: .34, Rfz: .24, Lfy: .12, Rfy: .2, Lux: .2, Luy: -.85, Luz: .4, Llx: -.05, Lly: -.75, Llz: .6 }, sit);
  const up = stand({ h: .975, hz: STAND_Z, Lfz: STAND_Z + .035, Rfz: STAND_Z - .035 });
  return blend(blend(sit, lean, a), up, b); };

// each clip: n frames, loop flag, f(u) -> pose; v = ground speed the planted feet match (walks); phone = a phone is in the hand
export const CLIPS = {
  walkS: { n: 30, loop: 1, v: .95, f: u => relax(gait(u, .95)) },
  walkM: { n: 30, loop: 1, v: 1.45, f: u => relax(gait(u, 1.45)) },
  jog: { n: 24, loop: 1, v: 4.4, f: u => { const p = gait(u, 4.4); p.Lc = p.Rc = .5; return p; } },
  idle: { n: 36, loop: 1, dur: 4.2, f: u => { const s = sin(TAU * u), c = cos(TAU * u); return stand({ h: .975 + .0035 * s, hx: .018 * s, pr: .02 * s, sr: -.026 * s, sp: .03 + .012 * s, np: -.01 + .01 * s, ny: .03 * sin(TAU * u * 2), Lux: .27 + .01 * s, Rux: .27 - .01 * s }); } },
  talk: { n: 40, loop: 1, dur: 4., f: u => { const s = sin(TAU * u), s2 = sin(TAU * 2 * u), s3 = sin(TAU * 3 * u + 1), g = ss(.1, .4, u) * ss(.75, .55, u), g2 = ss(.45, .6, u) * ss(.95, .75, u);
      return stand({ h: .975 + .002 * s, hx: .012 * s, sp: .03 + .01 * s2, np: -.02 + .04 * s2, ny: .07 * sin(TAU * u * 2 + 1) + .04, sr: .03 * s,
        Lux: mix(.27, .42, g), Luy: mix(-1, -.62, g), Luz: mix(-.05, .38, g) + .08 * s3 * g, Llx: mix(.14, .08, g), Lly: mix(-1, -.22, g) + .25 * s2 * g, Llz: mix(.24, .96, g), Lc: mix(.45, .12, g) + .1 * s3 * g,
        Rux: mix(.27, .45, g2), Ruy: mix(-1, -.66, g2), Ruz: mix(-.05, .3, g2), Rlx: mix(.14, .12, g2), Rly: mix(-1, -.3, g2) + .2 * s3 * g2, Rlz: mix(.24, .9, g2), Rc: mix(.45, .15, g2) }); } },
  // friends at the petrol station: nodding and swaying to the music, laughing, a sip of coffee, leaning back on a car with folded arms
  vibe: { n: 40, loop: 1, dur: 2.1, f: u => { const s = sin(TAU * u), s2 = sin(TAU * 2 * u);
      return stand({ h: .968 + .007 * s2, hx: .028 * s, pr: .035 * s, sr: -.045 * s, sp: .035 + .018 * s2, np: .06 + .13 * s2, ny: .1 * s, Lux: .28 + .03 * s2, Luy: -.95, Luz: .06, Llx: .05, Lly: -.75, Llz: .65 + .08 * s2, Lc: .5, Rux: .28 - .03 * s2, Ruy: -.95, Ruz: .06, Rlx: .05, Rly: -.75, Rlz: .65 - .08 * s2, Rc: .5 }); } },
  laugh: { n: 44, loop: 1, dur: 2.8, f: u => { const g = ss(.05, .25, u) * ss(.95, .65, u), k = sin(TAU * 9 * u) * g;
      return stand({ h: .975 - .006 * g + .004 * k, sp: .03 - .12 * g + .022 * k, np: -.02 - .2 * g + .05 * k, ny: .12 * sin(TAU * u), sr: .03 * sin(TAU * u), Lux: .26, Luy: mix(-1, -.82, g), Luz: mix(0, .3, g), Llx: mix(.12, -.55, g), Lly: mix(-1, -.1, g), Llz: mix(.24, .75, g), Lc: .4, Rux: .27, Ruy: -1, Ruz: -.03 + .1 * g, Rlx: .14, Rly: -.95, Rlz: .3 + .2 * g, Rc: .45 }); } },
  show: { n: 40, loop: 1, dur: 4.4, phone: 1, f: u => { const s = sin(TAU * u), s2 = sin(TAU * 3 * u);
      return stand({ h: .975, hx: .012 * s, sp: .06, np: .22 + .04 * s2, ny: -.34 + .1 * s, sr: .03 * s, Lux: .25, Luy: -1, Luz: 0, Llx: .13, Lly: -1, Llz: .24, Lc: .45, Rux: .42, Ruy: -.75, Ruz: .42, Rlx: -.05, Rly: .2, Rlz: .97, Rc: .55 }); } },
  sip: { n: 48, loop: 1, dur: 5.5, f: u => { const d = ss(.2, .38, u) * ss(.68, .5, u), s = sin(TAU * u);
      return stand({ h: .975, hx: .012 * s, sp: .025 - .02 * d, np: .02 - .13 * d, ny: .08 * s * (1 - d), Lux: .27, Luy: -1, Luz: -.04, Llx: .14, Lly: -1, Llz: .24, Lc: .45,
        Rux: mix(.24, .24, d), Ruy: mix(-.95, -.66, d), Ruz: mix(.12, .62, d), Rlx: mix(-.05, -.5, d), Rly: mix(-.35, .86, d), Rlz: mix(.95, -.12, d), Rc: .75 }); } },
  leanb: { n: 36, loop: 1, dur: 5, f: u => { const s = sin(TAU * u);
      return stand({ h: .955, hz: -.035, pp: -.05, sp: -.045 + .006 * s, np: .05, ny: .14 * sin(TAU * u * 2) * .5, Lfx: .1, Rfx: .1, Lfz: .14, Rfz: .06, Lux: .2, Luy: -.96, Luz: .12, Llx: -.62, Lly: -.6, Llz: .5, Lc: .4, Rux: .2, Ruy: -.97, Ruz: .16, Rlx: -.58, Rly: -.55, Rlz: .58, Rc: .4 }); } },
  phone: { n: 36, loop: 1, dur: 4., phone: 1, f: u => { const s = sin(TAU * u), s2 = sin(TAU * 3 * u);
      return stand({ h: .975, hx: .01 * s, sp: .09, np: .42 + .03 * s, ny: .05 * s, Lux: .22, Luy: -.85, Luz: .30, Llx: -.30, Lly: .45, Llz: .85, Lc: .55, Rux: .2, Ruy: -.8, Ruz: .42, Rlx: -.42, Rly: .52, Rlz: .8 + .05 * s2, Rc: .7 }); } },
  film: { n: 30, loop: 1, dur: 3.2, phone: 1, f: u => { const s = sin(TAU * u), s2 = sin(TAU * 2 * u);
      return stand({ h: .975, pp: -.04, sp: -.03, np: .04 + .02 * s2, ny: .08 * s, hx: .01 * s, Lfz: .1, Rfz: -.12, Lux: .24, Luy: -.5, Luz: .75, Llx: -.35, Lly: .85, Llz: .45 + .04 * s, Lc: .6, Rux: .24, Ruy: -.55, Ruz: .72, Rlx: -.35, Rly: .85, Rlz: .45, Rc: .6 }); } },
  wave: { n: 30, loop: 1, dur: 1.8, f: u => { const s = sin(TAU * 2 * u);
      return stand({ h: .975, sp: -.02, np: -.03, ny: .06 * sin(TAU * u), Rux: .62, Ruy: .5, Ruz: .05, Rlx: .45 + .45 * s, Rly: .85, Rlz: .15, Rc: .1 }); } },
  sit: { n: 36, loop: 1, dur: 5., f: u => { const s = sin(TAU * u);
      return pose({ h: .60, hz: -.04, sp: .035 + .01 * s, np: -.04, ny: .06 * sin(TAU * u * 2), pp: .04, Lfx: .11, Rfx: .11, Lfz: .40, Rfz: .36, Lfy: .12, Rfy: .22, Lkx: .1, Rkx: .1, Lky: .3, Rky: .3, Lkz: 1, Rkz: 1,
        Lux: .12, Luy: -.9, Luz: .3, Llx: -.15, Lly: -.45, Llz: .85, Lc: .5, Rux: .12, Ruy: -.9, Ruz: .3, Rlx: -.2, Rly: -.4, Rlz: .85 + .05 * s, Rc: .5 }); } },
  vendor: { n: 40, loop: 1, dur: 4., f: u => { const s = sin(TAU * u), c = cos(TAU * u);
      return stand({ h: .96, pp: .06, sp: .24, np: .1 + .05 * sin(TAU * 2 * u), ny: .12 * s, hz: .04, Lfx: .13, Rfx: .13, Lik: 1, Rik: 1, Ltx: .06 + .13 * s, Lty: .88, Ltz: .42 + .03 * c, Rtx: .06 - .13 * s, Rty: .88, Rtz: .42 - .03 * c, Lc: .4, Rc: .4 }); } },
  startle: { n: 18, loop: 0, dur: .6, f: u => { const k = eas(cl(u / .45)), m = sin(PI * cl(u / .5));
      const p = blend(stand({ h: .975 }), stand({ h: .955, hz: -.1, pp: -.1, sp: -.14, np: -.2, Lfx: .13, Rfx: .13, Lfz: .05, Rfz: -.30, Lux: .5, Luy: -.4, Luz: .55, Llx: -.3, Lly: .5, Llz: .75, Lc: .15, Rux: .52, Ruy: -.35, Ruz: .5, Rlx: -.3, Rly: .55, Rlz: .75, Rc: .15 }), k);
      p.Rfl = .1 * m; p.Rfp = .3 * m; return p; } },
  // ---- reactions (used by web/mods/crowd.js). Raised arms stay in front of the body: that hides the scarf and robe folds behind them.
  point: { n: 30, loop: 1, dur: 2.6, f: u => { const s = sin(TAU * u), e = sin(TAU * 2 * u);
      return stand({ h: .975, sp: -.02, np: -.06, hx: .012 * s, Rux: .22, Ruy: -.12 + .03 * e, Ruz: 1, Rlx: -.02, Rly: .12 + .05 * e, Rlz: 1, Rc: .15, Lux: .27, Luz: .02 * s }); } },
  pointUp: { n: 30, loop: 1, dur: 2.8, f: u => { const s = sin(TAU * u), e = sin(TAU * 2 * u);
      return stand({ h: .975, sp: -.07, np: -.22, hx: .012 * s, Rux: .24, Ruy: .42 + .04 * e, Ruz: .88, Rlx: .02, Rly: .66 + .05 * e, Rlz: .75, Rc: .15 }); } },
  lookup: { n: 36, loop: 1, dur: 4.4, f: u => { const s = sin(TAU * u), c = cos(TAU * u);
      return stand({ h: .975, pp: -.04, sp: -.09 + .012 * s, np: -.30 + .03 * c, ny: .07 * sin(TAU * 2 * u), hx: .014 * s, Lfz: .07, Rfz: -.09, Lux: .26, Luz: .04, Rux: .26, Ruz: .02 }); } },
  shade: { n: 36, loop: 1, dur: 4.4, f: u => { const s = sin(TAU * u);
      return stand({ h: .975, pp: -.03, sp: -.08, np: -.24 + .02 * s, ny: .08 * s, hx: .01 * s, Lik: 1, Ltx: .09, Lty: 1.56, Ltz: .23, ey: -1.4, Lc: .12 }); } },
  clap: { n: 16, loop: 1, dur: .46, f: u => { const o = sin(PI * u) ** .7;
      return stand({ h: .975 - .004 * o, sp: .05, np: .0, ik: 1, tx: .042 + .10 * o, ty: 1.20 + .012 * o, tz: .31, ey: -1.4, c: .08 }); } },
  clapHi: { n: 16, loop: 1, dur: .52, f: u => { const o = sin(PI * u) ** .7;
      return stand({ h: .975 - .005 * o, sp: -.02, np: -.07, ik: 1, tx: .042 + .12 * o, ty: 1.30 + .01 * o, tz: .34, ey: -1.5, c: .05 }); } },
  cheer1: { n: 24, loop: 1, dur: .9, f: u => { const k = .5 + .5 * sin(TAU * u), b = sin(TAU * u + 1);
      return stand({ h: .968 + .014 * k, sp: -.05, np: -.12, sr: .05, hx: .015 * b, Rux: .42, Ruy: mix(.35, .85, k), Ruz: .50, Rlx: .0, Rly: 1, Rlz: mix(.55, .12, k), Rc: 1, Lux: .3, Luy: -.9, Luz: .28, Llx: -.05, Lly: -.35, Llz: .9, Lc: .8 }); } },
  cheer2: { n: 24, loop: 1, dur: 1.0, f: u => { const k = .5 + .5 * sin(TAU * u), b = sin(TAU * u * 1 + 2);
      return stand({ h: .966 + .018 * k, sp: -.07, np: -.14, hx: .016 * b, sr: .02 * b, ux: mix(.55, .48, k), uy: mix(.42, .80, k), uz: .42, lx: mix(.12, .22, k), ly: 1, lz: mix(.42, .15, k), c: .9 }); } },
  cheerW: { n: 24, loop: 1, dur: .84, f: u => { const k = .5 + .5 * sin(TAU * u), b = sin(TAU * u + .8);
      return stand({ h: .968 + .012 * k, sp: -.03, np: -.10, hx: .013 * b, ik: 1, tx: .13 + .015 * b, ty: mix(1.12, 1.29, k), tz: .29, ey: -2.2, c: .85 }); } },
  back: { n: 30, loop: 1, v: .9, f: u => { const p = gait(1 - u, .9); p.sp = -.04; p.np = .02; p.pp = -.03; const s = sin(TAU * u);
      p.Lux = .34; p.Luy = -.88; p.Luz = .24 + .03 * s; p.Llx = .02; p.Lly = -.35; p.Llz = .9; p.Rux = .34; p.Ruy = -.9; p.Ruz = .20 - .03 * s; p.Rlx = .0; p.Rly = -.4; p.Rlz = .88; p.Lc = p.Rc = .25; return p; } },
  standup: { n: 30, loop: 0, dur: 1.1, f: u => rise(u) },
  sitdown: { n: 30, loop: 0, dur: 1.2, f: u => rise(1 - u) },
};
export const clipNames = Object.keys(CLIPS); export const clipIndex = Object.fromEntries(clipNames.map((n, i) => [n, i]));
export const clipDur = n => { const c = CLIPS[n]; return c.v ? 1 / cadence(c.v) : c.dur; };

/** Build the skeleton of one archetype and bake every clip into a float texture of bone matrices. */
export function bake(e) {
  const root = new THREE.Group(), B = e.bones.map(([n, p, w]) => { const o = new THREE.Bone(); o.name = n; o.userData.rest = new THREE.Vector3(...w); return o; });
  e.bones.forEach(([n, p, w], i) => { B[i].position.copy(B[i].userData.rest); if (p >= 0) B[i].position.sub(B[p].userData.rest); (p >= 0 ? B[p] : root).add(B[i]); }); root.updateMatrixWorld(true);
  const bone = Object.fromEntries(B.map(o => [o.name, o])), rig = makeRig({ bone, root }), nb = B.length, inv = B.map(o => new THREE.Matrix4().makeTranslation(-o.userData.rest.x, -o.userData.rest.y, -o.userData.rest.z));
  let rows = 0; const info = {}; for (const n of clipNames) { info[n] = { row: rows, n: CLIPS[n].n, loop: CLIPS[n].loop, phone: CLIPS[n].phone ? 1 : 0, dur: clipDur(n), v: CLIPS[n].v || 0 }; rows += CLIPS[n].n; }
  const data = new Float32Array(nb * 3 * rows * 4), m = new THREE.Matrix4(); let r = 0;
  for (const n of clipNames) { const c = CLIPS[n]; for (let k = 0; k < c.n; k++) { rig.apply(c.f(c.loop ? k / c.n : k / (c.n - 1))); root.updateMatrixWorld(true);
      for (let b = 0; b < nb; b++) { m.multiplyMatrices(B[b].matrixWorld, inv[b]); const el = m.elements, o = (r * nb * 3 + b * 3) * 4; for (let q = 0; q < 3; q++) { data[o + q * 4] = el[q]; data[o + q * 4 + 1] = el[4 + q]; data[o + q * 4 + 2] = el[8 + q]; data[o + q * 4 + 3] = el[12 + q]; } } r++; } }
  const tex = new THREE.DataTexture(data, nb * 3, rows, THREE.RGBAFormat, THREE.FloatType); tex.minFilter = tex.magFilter = THREE.NearestFilter; tex.generateMipmaps = false; tex.needsUpdate = true;
  return { tex, info, nb, bone, B, H0: rig.H0, names: B.map(o => o.name) };
}
