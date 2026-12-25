// The people of the ahwa: the city's own bodies (their meshes and atlases are shared with people.js) with poses of their own,
// baked once. Poses are for anim.js's rig, so the hero uses the very same ones when he sits down.
//   const K = makeAhwaPeople(parent, city.parts.people.assets);
//   const p = K.spawn('man_gala', { x, y, z, yaw, clip: 'idle' });
//   p.play(name, { fade, phase, rate }); p.done; p.hand('R', v); p.head(v); K.update(dt, lookAt)
import * as THREE from 'three';
import { makeRig, pose, blend, gait, ss, cl, mix } from '../anim.js';
import { makeCrowdMeshes, playClip, setClip, newPerson } from './people-render.js';
import { makeMaterials } from './people-shader.js';
import { makeLook } from './people-looks.js';
const { sin, cos, PI, max, min, abs, atan2, hypot, floor } = Math, TAU = PI * 2, wrap = a => atan2(sin(a), cos(a));

// ---------- poses. u = 0..1 through the clip, s = height / 1.74 (hand targets scale with it)
const stand = (o = {}) => pose({ h: .972, Lc: .2, Rc: .2, Lfx: .13, Rfx: .13, Lfz: .035, Rfz: -.035, Lfy: .15, Rfy: .19, sp: .025, np: .02, ...o });
const sit = (o = {}) => pose({ h: .60, hz: -.04, sp: .05, np: -.02, pp: .03, Lfx: .12, Rfx: .12, Lfz: .40, Rfz: .34, Lfy: .14, Rfy: .26, Lkx: .14, Rkx: .14, Lky: .3, Rky: .3, Lkz: 1, Rkz: 1, Lc: .4, Rc: .4, ...o });
// a wrist at a point (metres for a 1.74 m body; tx positive = out from the body)
const R = (s, tx, ty, tz, c = .45, ey = -1) => ({ Rik: 1, Rtx: tx * s, Rty: ty * s, Rtz: tz * s, Rc: c, Rey: ey });
const L = (s, tx, ty, tz, c = .45, ey = -1) => ({ Lik: 1, Ltx: tx * s, Lty: ty * s, Ltz: tz * s, Lc: c, Ley: ey });
const lerp3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const LAP = [.13, .66, .27], MOUTH = [.055, 1.13, .29], TABLE = [.16, .775, .42], FAR = [.08, .775, .52];
const lapL = s => L(s, .14, .66, .3, .4), lapR = s => R(s, .14, .66, .3, .4);
// the shisha cycle, 9 s: resting on the knee, to the lips, the long pull, holding it in, lowering, breathing out. Shared with the sounds and bubbles.
export const SMOKE = { up: [.06, .17], pull: [.17, .40], down: [.42, .54], out: [.55, .72], dur: 9 };
export const smokeAt = u => { const up = ss(SMOKE.up[0], SMOKE.up[1], u) * ss(SMOKE.down[1], SMOKE.down[0], u), pull = ss(SMOKE.pull[0], .24, u) * ss(SMOKE.pull[1], .34, u), out = u > SMOKE.out[0] && u < SMOKE.out[1] ? sin(PI * (u - SMOKE.out[0]) / (SMOKE.out[1] - SMOKE.out[0])) : 0; return { up, pull, out }; };

const C = (n, dur, f, o = {}) => ({ n, dur, loop: 1, f, ...o });
export const CLIPS = {
  // boys on the ground in front of the big screen, and a man with his shoulder to a pole
  floor: C(36, 4.2, (u, s) => { const w = sin(TAU * u); return pose({ h: .17, hz: -.06, sp: .12 + .02 * w, np: -.3, ny: .1 * w, pp: -.12, Lfx: .17, Rfx: .15, Lfz: .50, Rfz: .44, Lfy: .09, Rfy: .1, Lkx: .2, Rkx: .2, Lky: 1, Rky: 1, Lkz: .35, Rkz: .35, ...R(s, .17, .46, .3, .5), ...L(s, .17, .46, .3, .5) }); }),
  floorUp: C(24, .9, (u, s) => { const k = .5 + .5 * sin(TAU * u); return pose({ h: .2 + .03 * k, hz: -.06, sp: -.04, np: -.28, Lfx: .17, Rfx: .15, Lfz: .50, Rfz: .44, Lfy: .09, Rfy: .1, Lkx: .2, Rkx: .2, Lky: 1, Rky: 1, Lkz: .35, Rkz: .35, ...R(s, .3, .9 + .22 * k, .18, .9, 0), ...L(s, .3, .9 + .22 * k, .18, .9, 0) }); }),
  lean: C(36, 6, (u, s) => { const w = sin(TAU * u); return stand({ h: .95, hx: .1, sr: -.16, np: -.1, ny: .08 * w, Rfx: .0, Rfz: .1, ...R(s, -.08, 1.16, .2, .5), ...L(s, -.1, 1.12, .23, .5) }); }),
  // ---- sitting
  rest: C(36, 5.2, (u, s) => { const w = sin(TAU * u); return sit({ sp: .03 + .012 * w, ny: .12 * sin(TAU * u), ...lapL(s), ...R(s, .2, .68 + .004 * w, .3, .5) }); }),
  talk: C(48, 4.6, (u, s) => { const w = sin(TAU * u), w3 = sin(TAU * 3 * u), g = ss(.08, .3, u) * ss(.82, .6, u), h = lerp3(LAP, [.26 + .05 * w3, 1.0 + .06 * w3, .42], g);
    return sit({ sp: .09 + .04 * w, np: -.05 + .06 * w3 * g, ny: .34 + .12 * w, sy: .12, ...lapL(s), ...R(s, ...h, mix(.4, .08, g)) }); }),
  talk2: C(48, 5.2, (u, s) => { const w = sin(TAU * 2 * u), g = ss(.2, .4, u) * ss(.9, .7, u), g2 = ss(.45, .6, u) * ss(.95, .8, u);
    return sit({ sp: -.04 + .03 * w, np: -.06 + .07 * w * g, ny: -.3 + .1 * w, sy: -.1, ...R(s, ...lerp3(LAP, [.34, .98 + .05 * w, .36], g), mix(.4, .1, g)), ...L(s, ...lerp3(LAP, [.33, .96 - .05 * w, .34], g2), mix(.4, .1, g2)) }); }),
  listen: C(36, 6, (u, s) => { const w = sin(TAU * u), n = max(0, sin(TAU * 3 * u)) * ss(.3, .4, u) * ss(.7, .6, u); return sit({ sp: -.08, pp: -.04, np: .02 + .14 * n, ny: .26 + .08 * w, ...L(s, .05, .8, .26, .5), ...R(s, .07, .78, .3, .5) }); }),
  smoke: C(108, SMOKE.dur, (u, s) => { const k = smokeAt(u), h = lerp3([.14, .80, .34], MOUTH, k.up);
    return sit({ sp: -.07 + .05 * (1 - k.up) - .03 * k.out, pp: -.03, np: -.04 * k.pull + .03 * k.up - .16 * k.out, ny: .1 * sin(TAU * u) * (1 - k.up), ...lapL(s), ...R(s, ...h, .72, mix(-1, -.7, k.up)) }); }),
  sip: C(96, 8.5, (u, s) => { const k = ss(.34, .46, u) * ss(.66, .56, u), g = ss(.2, .3, u) * ss(.82, .72, u), at = lerp3(lerp3([.2, .68, .3], [.1, .78, .43], g), [.045, 1.11, .27], k);
    return sit({ sp: .06 - .08 * k + .08 * g * (1 - k), np: .04 - .2 * k, ny: .2 * sin(TAU * u) * (1 - k), ...lapL(s), ...R(s, ...at, .68) }); }),
  stir: C(36, 1.5, (u, s) => sit({ sp: .14, np: .2, ny: -.08, ...L(s, .11, .79, .42, .6), ...R(s, .07 + .022 * cos(TAU * u), .875 + .006 * sin(TAU * 2 * u), .43 + .022 * sin(TAU * u), .8, -.5) })),
  paper: C(48, 7, (u, s) => { const w = sin(TAU * u), flip = ss(.82, .87, u) * ss(.95, .9, u); return sit({ sp: .05, np: .1 + .03 * w, ny: .14 * w, pp: -.02, ...L(s, .22, 1.0, .40, .7), ...R(s, .22 - .2 * flip, 1.0 + .05 * flip, .40 + .04 * flip, .7) }); }),
  think: C(48, 5, (u, s) => { const w = sin(TAU * u), rub = ss(.2, .35, u) * ss(.8, .65, u); return sit({ sp: .2 + .015 * w, np: .12, ny: .1 * sin(TAU * u), ...L(s, .2, .775, .38, .5), ...R(s, ...lerp3(TABLE, [.035, 1.07, .32], rub), .6) }); }),
  // the tile raised high and smacked down
  slam: C(30, 1.15, (u, s) => { const up = ss(0, .42, u) * ss(.56, .46, u), hit = ss(.46, .56, u) * ss(1, .78, u), at = lerp3(lerp3(TABLE, [.3, 1.34, .3], up), [.04, .765, .55], hit);
    return sit({ sp: .14 - .12 * up + .18 * hit, np: .1 - .1 * up, ...L(s, .2, .775, .38, .5), ...R(s, ...at, .8, mix(-1, 0, up)) }); }, { loop: 0 }),
  dice: C(36, 1.5, (u, s) => { const shake = ss(0, .14, u) * ss(.62, .5, u), w = sin(TAU * u * 7) * shake, throwK = ss(.52, .66, u) * ss(1, .8, u), at = lerp3(lerp3(TABLE, [.12 + .05 * w, 1.0 + .06 * w, .38], shake), [.06, .84, .54], throwK);
    return sit({ sp: .14 + .12 * throwK, np: .1, ...L(s, .2, .775, .38, .5), ...R(s, ...at, mix(.95, .15, throwK)) }); }, { loop: 0 }),
  reach: C(30, 1.3, (u, s) => { const k = ss(0, .42, u) * ss(1, .62, u); return sit({ sp: .12 + .16 * k, np: .14, ...L(s, .2, .775, .38, .5), ...R(s, ...lerp3(TABLE, FAR, k), .6) }); }, { loop: 0 }),
  // watching the match: leaning in, hands on the knees
  watch: C(36, 3.4, (u, s) => { const w = sin(TAU * u); return sit({ sp: .2 + .025 * w, pp: .07, np: -.3, ...L(s, .16, .69, .42, .4), ...R(s, .16, .69, .42, .4) }); }),
  watch2: C(36, 5, (u, s) => { const w = sin(TAU * u); return sit({ sp: -.08, pp: -.05, np: -.1 + .02 * w, ny: .06 * w, ...R(s, -.08, .93, .25, .5), ...L(s, -.1, .9, .27, .5) }); }),
  groan: C(48, 2.8, (u, s) => { const k = ss(.02, .2, u) * ss(.96, .7, u), sh = sin(TAU * u * 4) * k; return sit({ sp: .05 - .18 * k, np: -.2 - .06 * k, ny: .2 * sh, ...R(s, ...lerp3(LAP, [.11, 1.34, .07], k), .2, mix(-1, .3, k)), ...L(s, ...lerp3(LAP, [.11, 1.34, .07], k), .2, mix(-1, .3, k)) }); }),
  argue: C(36, 1.7, (u, s) => { const w = sin(TAU * u), j = sin(TAU * 3 * u); return sit({ sp: .2 + .05 * j, np: -.16 + .06 * j, ny: .1 * w, ...R(s, .22, 1.06 + .1 * j, .55, .1), ...L(s, .34 + .05 * w, .93, .34, .1) }); }),
  clapS: C(16, .48, (u, s) => { const o = sin(PI * u) ** .7; return sit({ sp: .06, np: -.2, ...R(s, .03 + .12 * o, 1.0, .36, .06, -1.2), ...L(s, .03 + .12 * o, 1.0, .36, .06, -1.2) }); }),
  // ---- standing
  idle: C(36, 4.4, u => { const w = sin(TAU * u); return stand({ h: .972 + .0035 * w, hx: .016 * w, sp: .03 + .012 * w, ny: .05 * sin(TAU * u * 2), Lux: .27, Rux: .27 }); }),
  stalk: C(40, 4, (u, s) => { const w = sin(TAU * u), w3 = sin(TAU * 3 * u), g = ss(.1, .35, u) * ss(.85, .6, u); return stand({ sp: .03, np: -.03 + .05 * w3 * g, ny: .1 * w, ...R(s, ...lerp3([.3, .8, .08], [.2, 1.18 + .06 * w3, .38], g), .12) }); }),
  folded: C(36, 5.5, (u, s) => { const w = sin(TAU * u); return stand({ sp: -.02 + .01 * w, np: -.08, ny: .06 * w, ...R(s, -.08, 1.18, .2, .5), ...L(s, -.1, 1.14, .23, .5) }); }),
  jump: C(24, .72, (u, s) => { const k = max(0, sin(TAU * u)), dip = max(0, -sin(TAU * u)), w = sin(TAU * u); return stand({ h: .97 + .2 * k - .07 * dip, sp: -.09, np: -.2, Lfl: .2 * k, Rfl: .17 * k, Lfp: .6 * k, Rfp: .6 * k, ux: .55, uy: .9, uz: .2 + .12 * w, lx: .15, ly: 1, lz: .2, c: .9 }); }),
  cheer: C(24, .9, (u, s) => { const k = .5 + .5 * sin(TAU * u); return stand({ h: .96 + .02 * k, sp: -.06, np: -.14, ux: .6, uy: mix(.45, .95, k), uz: .35, lx: .1, ly: 1, lz: mix(.45, .1, k), c: .95 }); }),
  hug: C(24, 1.3, (u, s) => { const w = sin(TAU * u); return stand({ h: .965 + .012 * abs(w), hz: .05, sp: .1, sr: .08 * w, np: .06, ...R(s, -.04, 1.36 + .02 * w, .46, .3, -.6), ...L(s, .2, 1.24 - .02 * w, .46, .3, -.6) }); }),
  flag: C(36, 1.6, (u, s) => { const w = sin(TAU * u); return stand({ h: .97 + .008 * abs(w), sp: -.05, sr: .08 * w, hx: .025 * w, np: -.12, ...R(s, .06 + .3 * w, 1.82 - .06 * abs(w), .2, .95, 0), ...L(s, .06 + .2 * w, 1.52, .2, .95, -.4) }); }),
  drum: C(24, .62, (u, s) => { const a = sin(TAU * u), w = sin(TAU * u * .5 * 2); return stand({ h: .955 + .012 * abs(a), sp: .09 + .03 * a, np: -.08 + .1 * abs(a), ...R(s, .07, 1.04 + .1 * max(0, a), .3, .12), ...L(s, .09, 1.04 + .1 * max(0, -a), .3, .12) }); }),
  flare: C(30, 2.6, (u, s) => { const w = sin(TAU * u); return stand({ sp: -.07, np: -.16, sr: .04 * w, hx: .015 * w, ...R(s, .16 + .06 * w, 1.96, .22 + .04 * w, .95, 0), ...L(s, .26, .9, .12, .4) }); }),
  sgroan: C(48, 2.8, (u, s) => { const k = ss(.02, .2, u) * ss(.96, .7, u); return stand({ sp: .03 - .12 * k, np: -.2 * k, h: .97 - .03 * k, ...R(s, ...lerp3([.3, .8, .08], [.12, 1.72, .08], k), .2, mix(-1, .4, k)), ...L(s, ...lerp3([.3, .8, .08], [.12, 1.72, .08], k), .2, mix(-1, .4, k)) }); }),
  sargue: C(36, 1.7, (u, s) => { const w = sin(TAU * u), j = sin(TAU * 3 * u); return stand({ sp: .09 + .04 * j, np: -.1 + .05 * j, ny: .12 * w, ...R(s, .2, 1.38 + .12 * j, .55, .1), ...L(s, .46 + .04 * w, 1.12, .2, .1) }); }),
  clap: C(16, .46, (u, s) => { const o = sin(PI * u) ** .7; return stand({ sp: .03, np: -.1, ...R(s, .03 + .12 * o, 1.3, .34, .06, -1.3), ...L(s, .03 + .12 * o, 1.3, .34, .06, -1.3) }); }),
  // ---- the waiter (tray flat on the right hand at the shoulder) and the charcoal boy (tongs forward)
  wwalk: C(28, 1.0, (u, s) => { const p = gait(u, 1.25); Object.assign(p, R(s, .27, 1.32, .27, .15, -1)); p.Lc = .3; return p; }, { v: 1.25 }),
  widle: C(36, 4, (u, s) => stand({ ny: .2 * sin(TAU * u), ...R(s, .27, 1.32, .27, .15, -1) })),
  wserve: C(36, 2.2, (u, s) => { const k = ss(0, .36, u) * ss(1, .66, u); return stand({ h: .97 - .07 * k, hz: .02 * k, sp: .05 + .42 * k, np: .12 * k, pp: .1 * k, ...R(s, .27, mix(1.32, 1.2, k), .27, .15, -1), ...L(s, ...lerp3([.3, .82, .1], [.07, .86, .66], k), .5) }); }, { loop: 0 }),
  cwalk: C(28, 1.0, (u, s) => { const p = gait(u, 1.25); Object.assign(p, R(s, .2, 1.0, .34, .9, -1)); p.Lc = .3; return p; }, { v: 1.25 }),
  cbend: C(48, 3.2, (u, s) => { const k = ss(0, .22, u) * ss(1, .78, u), w = sin(TAU * u * 5) * ss(.3, .4, u) * ss(.7, .6, u); return stand({ h: .97 - .1 * k, sp: .05 + .42 * k, np: .2 * k, pp: .12 * k, ...R(s, .08 + .03 * w, mix(1.0, .93, k) + .02 * abs(w), mix(.34, .5, k), .9), ...L(s, .3, .8, .2, .4) }); }, { loop: 0 }),
};
export const NAMES = Object.keys(CLIPS);

// bones at every frame of every clip of one body, as people.js keeps them
async function bake(e, pause) {
  const root = new THREE.Group(), B = e.bones.map(([n, p, w]) => { const o = new THREE.Bone(); o.name = n; o.userData.rest = new THREE.Vector3(...w); return o; });
  e.bones.forEach(([n, p], i) => { B[i].position.copy(B[i].userData.rest); if (p >= 0) B[i].position.sub(B[p].userData.rest); (p >= 0 ? B[p] : root).add(B[i]); }); root.updateMatrixWorld(true);
  const rig = makeRig({ bone: Object.fromEntries(B.map(o => [o.name, o])), root }), nb = B.length, inv = B.map(o => new THREE.Matrix4().makeTranslation(-o.userData.rest.x, -o.userData.rest.y, -o.userData.rest.z)), s = e.height / 1.74;
  let rows = 0; const info = {}; for (const n of NAMES) { const c = CLIPS[n]; info[n] = { row: rows, n: c.n, loop: c.loop, phone: 0, dur: c.dur, v: (c.v || 0) * s }; rows += c.n; }
  const data = new Float32Array(nb * 3 * rows * 4), m = new THREE.Matrix4(); let r = 0, mark = performance.now();
  for (const n of NAMES) { if (pause && performance.now() - mark > 7) { await pause(); mark = performance.now(); } const c = CLIPS[n]; for (let k = 0; k < c.n; k++) { rig.apply(c.f(c.loop ? k / c.n : k / (c.n - 1), s)); root.updateMatrixWorld(true);
      for (let b = 0; b < nb; b++) { m.multiplyMatrices(B[b].matrixWorld, inv[b]); const el = m.elements, o = (r * nb * 3 + b * 3) * 4; for (let q = 0; q < 3; q++) { data[o + q * 4] = el[q]; data[o + q * 4 + 1] = el[4 + q]; data[o + q * 4 + 2] = el[8 + q]; data[o + q * 4 + 3] = el[12 + q]; } } r++; } }
  const tex = new THREE.DataTexture(data, nb * 3, rows, THREE.RGBAFormat, THREE.FloatType); tex.minFilter = tex.magFilter = THREE.NearestFilter; tex.generateMipmaps = false; tex.needsUpdate = true;
  return { tex, info };
}

export const BODIES = ['man_gala', 'man_gala2', 'man_shirt', 'man_sweater', 'man_polo', 'man_tee', 'man_jacket', 'woman_tunic', 'woman_dress', 'teen'];
export async function makeAhwaPeople(parent, assets, { rnd = Math.random, names = BODIES, pause = null } = {}) {
  const group = new THREE.Group(); group.name = 'ahwa-people'; parent.add(group);
  const list = [], t0 = performance.now();
  // one bone texture and one material per body; all of them drawn by one crowd (two levels of detail and one patch of contact shade)
  const archs = [];
  for (const n of names) { const src = assets.archs.find(a => a.name === n); if (!src) continue; if (pause) await pause(); const bk = await bake(src.e, pause), bi = b => src.e.bones.findIndex(x => x[0] === b), { mat, depth, u } = makeMaterials({ bones: bk.tex, detail: assets.detail, atlases: assets.atlases, e: src.e });
    u.uHeadIdx.value.set(bi('neck01'), bi('neck02'), bi('neck03'), bi('head')); u.uPivot.value.set(...src.e.bones[bi('head')][2]); archs.push({ ...src, info: bk.info, rowBase: 0, bones: bk.tex, mat, depth, u }); }
  const one = { archs };
  // (the crowd keeps our list: its patch of contact shade walks it)
  const all = makeCrowdMeshes(group, one, list, { own: true, lodDist: 8, farDist: 90 }); for (const r of all.recs) r.mesh.castShadow = false;
  const bakeMs = performance.now() - t0;
  const M = new THREE.Matrix4(), PM = new THREE.Matrix4(), V = new THREE.Vector3(), W = new THREE.Vector3(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), SC = new THREE.Vector3();
  const boneM = (p, b) => { const t = archs[p.arch].bones.image, d = t.data, f = p.info.loop ? p.fr % p.n : min(p.fr, p.n - 1), r = p.row + (floor(f + .5) % p.n), o = (r * t.width + b * 3) * 4; return M.set(d[o], d[o + 1], d[o + 2], d[o + 3], d[o + 4], d[o + 5], d[o + 6], d[o + 7], d[o + 8], d[o + 9], d[o + 10], d[o + 11], 0, 0, 0, 1); };
  const idx = (p, n) => archs[p.arch].e.bones.findIndex(b => b[0] === n), rest = (p, i) => archs[p.arch].e.bones[i][2];
  const toWorld = (p, i, v) => { PM.compose(V.set(p.x, p.y, p.z), Q.setFromAxisAngle(UP, p.yaw), SC.set(p.sw, p.sh, p.sw)); return v.applyMatrix4(boneM(p, i)).applyMatrix4(PM); };

  function spawn(name, o = {}) {
    let ai = archs.findIndex(a => a.name === name); if (ai < 0) ai = 0; const look = makeLook(name, rnd); if (o.top !== undefined) { const q = new THREE.Color(o.top); look.st.set([q.r, q.g, q.b], 0); }
    const p = newPerson(one, ai, look, { x: o.x || 0, y: o.y || 0, z: o.z || 0, yaw: o.yaw || 0, kind: name, rate: 1, done: false, hidden: false, blob: 1, gaze: null, bW: 0 });
    p.play = (n, opt = {}) => { const C = CLIPS[n]; if (!C) return p; if (p.clip === n && C.loop && !opt.restart) return p; p.rate = opt.rate ?? 1; if (p.clip === n) setClip(one, p, n, opt.phase ?? 0); else playClip(one, p, n, opt.phase ?? (C.loop ? rnd() : 0), opt.fade ?? .3); p.info = archs[p.arch].info[n]; p.done = false; return p; };
    p.u = () => p.info.loop ? (p.fr % p.n) / p.n : p.fr / (p.n - 1);
    // the palm of a hand and the lips, in the world
    p.hand = (side, out) => { const w = idx(p, 'wrist.' + side), f = idx(p, 'finger3-1.' + side); out.set(...rest(p, w)).lerp(W.set(...rest(p, f)), .85); return toWorld(p, w, out); };
    p.lips = out => { const h = idx(p, 'head'), r = rest(p, h); out.set(r[0], r[1] - .025, r[2] + .1); return toWorld(p, h, out); };
    p.speed = () => archs[p.arch].info.wwalk.v * p.sw;
    list.push(p); for (const r of all.recs) if (r.arch === p.arch) r.people.push(p); p.play(o.clip || 'idle', { fade: 0 }); return p;
  }
  function update(dt) {
    for (const p of list) { p.vis = !p.hidden && !p.camHide; const c = p.info, k = dt * p.rate * c.n / c.dur;
      if (c.loop) p.fr = (p.fr + k) % c.n; else { p.fr = min(c.n - 1, p.fr + k); p.done = p.fr >= c.n - 1.001; }
      if (p.bW > 0) p.bW = max(0, p.bW - dt / p.bFade);
      // the head turns to what he looks at
      let ty = 0, tp = 0; const g = p.gaze; if (g) { const a = wrap(atan2(g.x - p.x, g.z - p.z) - p.yaw), eye = p.y + (p.seated ? 1.2 : 1.6); if (abs(a) < 2.3) { ty = cl(a, -1.1, 1.1); tp = cl(-atan2((g.y ?? eye) - eye, hypot(g.x - p.x, g.z - p.z) || 1), -.45, .35); } }
      const e = min(1, dt * 5); p.hy += (ty - p.hy) * e; p.hp += (tp - p.hp) * e; }
  }
  return { group, spawn, update, list, materials: archs.map(a => a.mat), get bakeMs() { return bakeMs; }, clips: CLIPS };
}
