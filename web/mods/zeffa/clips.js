// The wedding's own movements, in the hero's pose system (anim.js), baked to bone matrices per body. One beat is BEAT seconds.
// Hand targets (ik) are in metres in the person's own space, x mirrored (positive = away from the body).
import * as THREE from 'three';
import { makeRig, pose, gait, cadence, cl, mix, ss } from '../../anim.js';
const { sin, cos, PI, abs, max } = Math, TAU = PI * 2;
export const BEAT = .5;
export const WALK_V = .55;   // ground speed the shuffling feet match
const stand = (o = {}) => pose({ h: .972, Lc: .2, Rc: .2, Lfx: .12, Rfx: .12, Lfz: .035, Rfz: -.035, Lfy: .15, Rfy: .19, sp: .02, np: .01, ...o });
const at = (side, tx, ty, tz, c = .3, ey = -1) => ({ [side + 'ik']: 1, [side + 'tx']: tx, [side + 'ty']: ty, [side + 'tz']: tz, [side + 'c']: c, [side + 'ey']: ey });
const arm = (side, ux, uy, uz, lx, ly, lz, c = .3) => ({ [side + 'ux']: ux, [side + 'uy']: uy, [side + 'uz']: uz, [side + 'lx']: lx, [side + 'ly']: ly, [side + 'lz']: lz, [side + 'c']: c, [side + 'ik']: 0 });
const HANG = s => arm(s, .26, -1, -.02, .12, -1, .2, .42);
// the zaffa's slow step under whatever the arms do: two steps per clip
const step = (u, over, dir = 1) => { const p = gait(dir > 0 ? u : (1 - u) % 1, WALK_V); Object.assign(p, over, { sp: (over.sp || 0) + .02 }); return p; };
const bounce = u => .006 * abs(sin(TAU * u * 2));
const clapAt = (u, y, z, n) => { const o = abs(sin(PI * u * n)) ** .6; return { ...at('L', .03 + .12 * o, y, z, .06, -1.4), ...at('R', .03 + .12 * o, y, z, .06, -1.4) }; };

export const CLIPS = {
  idle: { n: 32, dur: 4, f: u => stand({ h: .972 + .003 * sin(TAU * u), hx: .015 * sin(TAU * u), ny: .1 * sin(TAU * u), ...HANG('L'), ...HANG('R') }) },
  walk: { n: 32, dur: 4 * BEAT, f: u => step(u, { ...HANG('L'), ...HANG('R'), np: 0 }) },
  walkclap: { n: 32, dur: 4 * BEAT, f: u => step(u, { ...clapAt(u, 1.24, .3, 4), np: -.03, ny: .25 * sin(TAU * u) }) },
  clap: { n: 24, dur: 2 * BEAT, f: u => stand({ h: .968 + bounce(u), hx: .03 * sin(TAU * u), sp: .03, ...clapAt(u, 1.22, .3, 2) }) },
  clapHi: { n: 24, dur: 2 * BEAT, f: u => stand({ h: .968 + bounce(u), np: -.07, sr: .04 * sin(TAU * u), ...clapAt(u, 1.52, .32, 2) }) },
  // hand beside the mouth, head back, the whole body trilling
  zagh: { n: 36, dur: 3 * BEAT, f: u => { const t = sin(TAU * u * 12) * ss(.05, .2, u) * ss(.95, .8, u); return stand({ np: -.2 + .012 * t, sp: -.05, h: .972 + .002 * t, ...at('R', .03, 1.52, .17, .05, -.6), ...HANG('L') }); } },
  // arm in arm: her right hand in the bend of his left arm; bouquet in her other hand
  bride: { n: 32, dur: 4 * BEAT, f: u => step(u, { ...at('R', .19, 1.1, .13, .6, -1), ...at('L', .08, 1.13, .26, .8, -1), np: -.02, ny: .08 * sin(TAU * u), pr: 0, py: 0, sy: 0 }) },
  bridewave: { n: 32, dur: 4 * BEAT, f: u => step(u, { ...at('R', .19, 1.1, .13, .6, -1), ...arm('L', .6, .35, .15, .2 + .3 * sin(TAU * u * 2), .95, .25, .7), np: -.06, pr: 0, py: 0, sy: 0 }) },
  groom: { n: 32, dur: 4 * BEAT, f: u => step(u, { ...at('L', .17, 1.11, .15, .5, -1), ...HANG('R'), np: -.02, pr: 0, py: 0, sy: 0 }) },
  groomwave: { n: 32, dur: 4 * BEAT, f: u => step(u, { ...at('L', .17, 1.11, .15, .5, -1), ...arm('R', .62, .48, .12, .2 + .4 * sin(TAU * u * 2), .92, .2, .1), np: -.06, pr: 0, py: 0, sy: 0 }) },
  // the guests never just walk
  wdance: { n: 32, dur: 4 * BEAT, f: u => { const s = sin(TAU * u * 2), c = sin(TAU * u); return step(u, { sr: -.09 * s, sy: .14 * c, np: -.06, ...arm('L', .68, .3 + .3 * c, .3, .15 - .25 * s, .95, .3, .15), ...arm('R', .68, .3 - .3 * c, .3, .15 + .25 * s, .95, .3, .15) }); } },
  wup: { n: 32, dur: 2 * BEAT, f: u => { const o = abs(sin(PI * u * 2)) ** .6; return step(u, { ...at('L', .05 + .17 * o, 1.78, .16, .1, -.4), ...at('R', .05 + .17 * o, 1.78, .16, .1, -.4), np: -.14 }); } },
  wzagh: { n: 36, dur: 4 * BEAT, f: u => { const t = sin(TAU * u * 16); return step(u, { np: -.18 + .014 * t, sp: -.05, ...at('R', .03, 1.52, .17, .05, -.6), ...arm('L', .55, .45, .25, .3, .9, .2, .2) }); } },
  cheer: { n: 32, dur: 2 * BEAT, f: u => { const s = abs(sin(TAU * u)); return stand({ h: .96 + .025 * s, np: -.12, ...arm('L', .5, .8, .15, .2 + .2 * s, 1, .15, .2), ...arm('R', .5, .8, .15, .2 - .1 * s, 1, .15, .2) }); } },
  trumpet: { n: 32, dur: 4 * BEAT, f: u => { const s = sin(TAU * u); return step(u, { ...at('L', .03, 1.46, .24, .8, -1), ...at('R', .02, 1.49, .30, .5 + .2 * sin(TAU * u * 8), -1), np: -.12 + .06 * s, sy: .2 * s, sp: -.05 }); } },
  ride: { n: 24, dur: 4, f: u => pose({ h: .6, hz: -.04, sp: .22, np: -.18, ny: .06 * sin(TAU * u), pp: .05, Lfx: .2, Rfx: .2, Lfz: .42, Rfz: .42, Lfy: .2, Rfy: .2, kx: .16, ky: .2, kz: 1, ...at('L', .2, .98, .42, .8, -1), ...at('R', .2, .98, .42, .8, -1) }) },
  stand_bride: { n: 32, dur: 5, f: u => stand({ hx: .008 * sin(TAU * u), ny: .2 * sin(TAU * u), ...at('L', .035, 1.08, .25, .75), ...at('R', .035, 1.07, .25, .75) }) },
  stand_groom: { n: 32, dur: 5, f: u => stand({ ny: -.2 * sin(TAU * u), ...at('L', .03, 1.0, .2, .6), ...at('R', .03, .98, .2, .6) }) },
  sit: { n: 32, dur: 5, f: u => pose({ h: .6, hz: -.04, sp: .03 + .008 * sin(TAU * u), np: -.03, ny: .3 * sin(TAU * u), pp: .02, Lfx: .1, Rfx: .1, Lfz: .38, Rfz: .36, Lfy: .12, Rfy: .14, kx: .06, ky: .3, kz: 1,
    ...at('L', .06, .74, .24, .3, -1), ...at('R', .06, .74, .24, .3, -1) }) },
  // the band
  tabla: { n: 32, dur: 4 * BEAT, f: u => { const k = (u * 8) % 1, hit = sin(PI * cl(k * 1.8)), roll = (u * 4 | 0) % 2; return step(u, { ...at('L', .17, 1.17 + .025 * sin(TAU * u * 8 + 2) * roll, .25, .15, -1), ...at('R', -.015, 1.19 + .09 * (1 - hit), .29, .12, -.8), np: .05, ny: .15 * sin(TAU * u * 2), sr: .03 * sin(TAU * u * 2) }); } },
  baladi: { n: 32, dur: 4 * BEAT, f: u => { const big = max(0, cos(TAU * u * 4)) ** 3, sw = max(0, sin(TAU * u * 8)) ** 2; return step(u, { ...at('R', .25 + .2 * (1 - big), 1.08 + .1 * (1 - big), .34, .9, -.6), ...at('L', .25 + .07 * (1 - sw), 1.02 + .06 * (1 - sw), .34, .85, -.6), sp: -.09, pp: -.04, np: -.02, ny: .12 * sin(TAU * u) }); } },
  mizmar: { n: 32, dur: 4 * BEAT, f: u => { const s = sin(TAU * u), t = sin(TAU * u * 8) * .006; return step(u, { ...at('L', .015, 1.405 + t, .20 , .75, -1), ...at('R', .015, 1.30 - t, .265, .75, -1), np: -.1 + .05 * s, sy: .22 * s, ny: .05 * s, sp: -.04 }); } },
  duff: { n: 32, dur: 4 * BEAT, f: u => { const k = (u * 8) % 1, hit = sin(PI * cl(k * 2)); return step(u, { ...at('L', .2, 1.43, .24, .55, -1), ...at('R', .0 - .06 * (1 - hit), 1.4, .25 + .09 * (1 - hit), .05, -1), np: -.05, ny: .2 * sin(TAU * u * 2) }); } },
  sagat: { n: 32, dur: 4 * BEAT, f: u => { const o = abs(sin(PI * u * 8)); return step(u, { ...at('L', .2 + .02 * o, 1.42 + .05 * sin(TAU * u), .3, .7 - .5 * o, -1), ...at('R', .2 + .02 * o, 1.42 - .05 * sin(TAU * u), .3, .7 - .5 * o, -1), np: -.05, ny: .25 * sin(TAU * u), hx: .03 * sin(TAU * u * 2) }); } },
  // the tannoura dancer turns (the game turns him): one arm to the sky, one to the earth
  tanoura: { n: 48, dur: 8 * BEAT, f: u => { const s = sin(TAU * u), w = sin(TAU * u * 4); return stand({ h: .968 + .008 * w, np: -.08, nr: .14, Lfx: .09, Rfx: .09, ...arm('L', .75, .66 + .1 * s, .05, .35, 1, .1, .05), ...arm('R', .95, -.12 - .25 * s, .2, .9, -.3 - .2 * s, .25, .1) }); } },
  tanoura2: { n: 48, dur: 4 * BEAT, f: u => { const s = sin(TAU * u); return stand({ h: .968 + .01 * sin(TAU * u * 2), np: -.12, ...arm('L', .42, .9, .1, -.1 + .1 * s, 1, .1, .1), ...arm('R', .42, .9, .1, -.1 - .1 * s, 1, .1, .1) }); } },
  // tahtib: knees bent, circling; the stick itself is turned by the game
  tahtib: { n: 48, dur: 4 * BEAT, f: u => { const s = sin(TAU * u), c = cos(TAU * u), lunge = max(0, sin(TAU * u * 2)); return stand({ h: .92 + .02 * lunge, hz: .06 * s, hx: .05 * c, sp: .1, sy: .25 * s, np: -.05, Lfx: .2, Rfx: .2, Lfz: .2, Rfz: -.2, Lfy: .3, Rfy: .5,
    ...at('R', .2 + .2 * c, 1.62 + .12 * s, .25 + .2 * s, .95, -.5), ...arm('L', .7, -.35, .35, .2, .55, .8, .6) }); } },
  // family dancing: hips and shoulders, arms up
  danceW: { n: 32, dur: 4 * BEAT, f: u => { const s = sin(TAU * u * 2), c = sin(TAU * u); return stand({ h: .955 + .012 * abs(s), hx: .06 * s, pr: .14 * s, sr: -.1 * s, sy: .12 * c, np: -.04, ny: .2 * c, ...arm('L', .7, .15 + .25 * c, .35, .2 - .2 * s, .9, .35, .15), ...arm('R', .7, .15 - .25 * c, .35, .2 + .2 * s, .9, .35, .15) }); } },
  danceM: { n: 32, dur: 4 * BEAT, f: u => { const s = sin(TAU * u * 2), c = sin(TAU * u); return stand({ h: .95 + .02 * abs(s), hx: .03 * s, sr: .1 * s, sy: .18 * c, np: -.05, Lfx: .17, Rfx: .17, ...arm('L', 1, .05 + .2 * s, .2, .75, .55, .2, .2), ...arm('R', 1, .05 - .2 * s, .2, .75, .55, .2, .2) }); } },
  // uncles walking backwards, phone up
  film: { n: 32, dur: 4 * BEAT, f: u => step(u, { ...at('L', .08, 1.46, .34, .7, -1), ...at('R', .08, 1.46, .34, .7, -1), np: .02 }, -1) },
  filmS: { n: 32, dur: 5, f: u => stand({ ny: .08 * sin(TAU * u), sy: .06 * sin(TAU * u), ...at('L', .08, 1.46, .34, .7), ...at('R', .08, 1.46, .34, .7) }) },
  // a bundle of small notes in the left hand, flicking them off with the right
  notes: { n: 32, dur: 2 * BEAT, f: u => { const fl = ss(.15, .45, u) * ss(.9, .6, u); return step(u, { ...at('L', .04, 1.22, .3, .8, -1), ...at('R', .02 + .25 * fl, 1.26 + .22 * fl, .3 + .14 * fl, .3 - .25 * fl, -1), np: -.02 }); } },
  flowers: { n: 32, dur: 4 * BEAT, f: u => { const fl = ss(.4, .6, u) * ss(.95, .75, u); return step(u, { ...at('L', .09, .98, .24, .8, -1), ...at('R', .1 + .2 * fl, .9 + .45 * fl, .25 + .1 * fl, .2, -1), np: .02, ny: .2 * sin(TAU * u) }); } },
  // for the photo
  pose1: { n: 24, dur: 4, f: u => stand({ np: -.02, hx: .005 * sin(TAU * u), ...HANG('L'), ...HANG('R') }) },
  pose2: { n: 24, dur: 4, f: u => stand({ np: -.04, ...arm('R', .75, .55, .15, .05, 1, .2, .1), ...HANG('L') }) },
  wave: { n: 24, dur: 2 * BEAT, f: u => stand({ np: -.04, ...arm('R', .62, .5, .08, .42 + .42 * sin(TAU * u), .86, .16, .1), ...HANG('L') }) },
};
export const names = Object.keys(CLIPS);

// a bigger head on shorter arms and legs, the feet still on the ground
const childProportions = bone => { bone.head.scale.setScalar(1.3); for (const s of ['L', 'R']) { bone['upperleg01.' + s].scale.setScalar(.82); bone['upperarm01.' + s].scale.setScalar(.84); } bone.root.position.y -= .155; };
export function bake(e, kid = false) { const it = bakeSteps(e, kid); for (;;) { const q = it.next(); if (q.done) return q.value; } }
// the same, stopping after each pose so that it can be spread over frames
export function* bakeSteps(e, kid = false) {
  const root = new THREE.Group(), B = e.bones.map(([n, p, w]) => { const o = new THREE.Bone(); o.name = n; o.userData.rest = new THREE.Vector3(...w); return o; });
  e.bones.forEach(([n, p], i) => { B[i].position.copy(B[i].userData.rest); if (p >= 0) B[i].position.sub(B[p].userData.rest); (p >= 0 ? B[p] : root).add(B[i]); }); root.updateMatrixWorld(true);
  const bone = Object.fromEntries(B.map(o => [o.name, o])), rig = makeRig({ bone, root }), nb = B.length, inv = B.map(o => new THREE.Matrix4().makeTranslation(-o.userData.rest.x, -o.userData.rest.y, -o.userData.rest.z));
  let rows = 0; const info = {}; for (const n of names) { info[n] = { row: rows, n: CLIPS[n].n, loop: 1, phone: 0, dur: CLIPS[n].dur }; rows += CLIPS[n].n; }
  const data = new Float32Array(nb * 3 * rows * 4), m = new THREE.Matrix4(); let r = 0;
  for (const n of names) { const c = CLIPS[n]; for (let k = 0; k < c.n; k++) { rig.apply(c.f(k / c.n)); if (kid) childProportions(bone); root.updateMatrixWorld(true);
      for (let b = 0; b < nb; b++) { m.multiplyMatrices(B[b].matrixWorld, inv[b]); const el = m.elements, o = (r * nb * 3 + b * 3) * 4; for (let q = 0; q < 3; q++) { data[o + q * 4] = el[q]; data[o + q * 4 + 1] = el[4 + q]; data[o + q * 4 + 2] = el[8 + q]; data[o + q * 4 + 3] = el[12 + q]; } } r++; yield; } }
  const tex = new THREE.DataTexture(data, nb * 3, rows, THREE.RGBAFormat, THREE.FloatType); tex.minFilter = tex.magFilter = THREE.NearestFilter; tex.generateMipmaps = false; tex.needsUpdate = true;
  return { tex, info, nb };
}
