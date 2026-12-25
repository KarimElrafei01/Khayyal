// The players and the kids on the wall: the city's own young people, drawn by the city's crowd renderer (instanced skinning),
// with football clips added to the people's clip table before it is baked. The bibs are in bib.js.
import * as THREE from 'three';
import { makeBibArchs } from './bib.js';

const { sin, cos, PI, hypot, atan2, max, min, abs } = Math, TAU = PI * 2;
const ss = (a, b, x) => { x = min(1, max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };

// called while the mod is being imported: before the city bakes its people
export async function addClips(T) {
  const { pose, blend } = await import('../../anim.js'), { CLIPS, clipNames, clipIndex } = await import(`../../${T}/people-clips.js`);
  const stand = o => pose({ Lc: .25, Rc: .25, Lfx: .14, Rfx: .14, Lfz: .04, Rfz: -.04, Lfy: .18, Rfy: .22, sp: .03, ...o });
  const arms = o => ({ Lux: .42, Luy: -.88, Luz: .05, Llx: .15, Lly: -.75, Llz: .65, Rux: .42, Ruy: -.88, Ruz: .05, Rlx: .15, Rly: -.75, Rlz: .65, ...o });
  // a clip through key poses: [[u, pose], ...]
  const keys = k => u => { let i = 0; while (i < k.length - 2 && u > k[i + 1][0]) i++; const [a, p] = k[i], [b, q] = k[i + 1]; return blend(p, q, ss(a, b, u)); };
  const ready = u => { const s = sin(TAU * u), s2 = sin(2 * TAU * u); return stand({ h: .91 + .012 * s2, pp: .12, sp: .2, np: -.24, hx: .03 * s, pr: .03 * s, Lfx: .2, Rfx: .2, Lfz: .08, Rfz: -.1, kx: .2, ...arms({ Lux: .5 + .03 * s2, Rux: .5 - .03 * s2 }) }); };
  const R0 = stand({ h: .93, pp: .08, sp: .12, np: -.12, ...arms() });
  const kickKeys = keys([[0, R0],
    [.32, stand({ h: .93, pp: .1, sp: .12, sy: -.3, py: -.2, np: -.05, Lfz: .14, Rfz: -.55, Rfl: .34, Rfp: 1.0, ...arms({ Lux: .9, Luy: -.3, Luz: .35, Llx: .7, Lly: -.1, Llz: .6, Ruz: -.55, Rlz: -.2 }) })],
    [.5, stand({ h: .945, pp: -.02, sp: .1, sy: .12, py: .15, np: .12, Lfz: -.02, Rfz: .42, Rfl: .14, Rfp: .75, ...arms({ Lux: .95, Luy: -.3, Luz: -.3, Llx: .85, Lly: -.2, Llz: .2, Ruz: .1 }) })],
    [.72, stand({ h: .97, pp: -.14, sp: -.06, sy: .34, py: .3, Lfz: -.04, Rfz: .72, Rfl: .66, Rfp: .5, ...arms({ Lux: .9, Luy: -.2, Luz: -.4, Llx: .8, Lly: 0, Llz: 0 }) })],
    [1, R0]]);
  const passKeys = keys([[0, R0],
    [.38, stand({ h: .92, sp: .16, np: .1, py: -.25, Rfz: -.3, Rfl: .16, Rfy: .9, Lfz: .1, ...arms({ Lux: .65, Ruz: -.3 }) })],
    [.6, stand({ h: .93, sp: .1, np: .12, py: .2, Rfz: .38, Rfl: .1, Rfy: 1.1, Lfz: 0, ...arms({ Lux: .7, Ruz: .1 }) })],
    [1, R0]]);
  const keep = u => { const s = sin(TAU * u), s2 = sin(2 * TAU * u); return stand({ h: .87 + .015 * s2, pp: .14, sp: .2, np: -.3, hx: .05 * s, Lfx: .29, Rfx: .29, Lfz: .08, Rfz: .08, kx: .3, ux: .78, uy: -.52, uz: .24, lx: .28, ly: -.1, lz: .9, Lc: 0, Rc: 0 }); };
  const flat = (side, u) => { // side +1: toward his own +x
    const stretched = pose({ h: .66, pr: -1.22 * side, sr: -.14 * side, np: -.1, nr: .35 * side, hx: .1 * side, Lfx: .2, Rfx: .2, Lfl: .2, Rfl: .34, Lfz: .05, Rfz: -.2, ux: .42, uy: .92, uz: .2, lx: .18, ly: 1, lz: .2, Lc: 0, Rc: 0 });
    const push = stand({ h: .8, pr: -.45 * side, hx: .12 * side, Lfx: .24, Rfx: .24, ux: .85, uy: .1, uz: .35, lx: .5, ly: .5, lz: .6, Lc: 0, Rc: 0 });
    const down = { ...stretched, h: .28, pr: -1.45 * side };
    return keys([[0, keep(0)], [.2, push], [.45, stretched], [.75, down], [1, down]])(u); };
  const slide = stand({ h: .34, pp: -.95, sp: .25, np: .55, py: .25, Rfx: .06, Rfz: .86, Rfl: .06, Rfp: -.2, Rky: 1, Lfx: .2, Lfz: .28, Lfl: .02, Lkx: 1, Lky: .5, Lkz: .2, ux: .7, uy: -.6, uz: -.4, lx: .5, ly: -.85, lz: .1 });
  const knee = stand({ h: .5, pp: -.1, sp: -.2, np: -.3, Lfz: -.3, Rfz: -.36, Lfp: 1.1, Rfp: 1.1, Lky: -1, Rky: -1, Lkz: .5, Rkz: .5, ux: .75, uy: .55, uz: .2, lx: .4, ly: .9, lz: .2, Lc: 1, Rc: 1 });
  const add = {
    fbKnee: { n: 16, loop: 1, dur: 1.2, f: u => ({ ...knee, sp: -.2 + .05 * sin(TAU * u), Luy: .55 + .15 * sin(TAU * u), Ruy: .55 + .15 * sin(TAU * u) }) },
    fbPoint: { n: 20, loop: 1, dur: 1.6, f: u => stand({ h: .97, sp: -.1, np: -.4, Rux: .16, Ruy: 1, Ruz: .1, Rlx: .02, Rly: 1, Rlz: .05, Lux: .16, Luy: .96 + .04 * sin(TAU * u), Luz: .1, Llx: .02, Lly: 1, Llz: .05, Lc: .9, Rc: .9 }) },
    fbDance: { n: 24, loop: 1, dur: .9, f: u => { const s = sin(TAU * u), s2 = sin(2 * TAU * u); return stand({ h: .93 + .03 * s2, hx: .07 * s, pr: .09 * s, sr: -.12 * s, Lux: .7, Luy: -.3 + .5 * s, Luz: .3, Llx: .2, Lly: .5, Llz: .8, Rux: .7, Ruy: -.3 - .5 * s, Ruz: .3, Rlx: .2, Rly: .5, Rlz: .8 }); } },
    fbCall: { n: 20, loop: 1, dur: .8, f: u => stand({ h: .94, sp: .05, np: -.1, Rux: .35, Ruy: .9, Ruz: .2, Rlx: .2 * sin(TAU * u), Rly: 1, Rlz: .1, Rc: .1 }) },
    fbReady: { n: 24, loop: 1, dur: 1.4, f: ready },
    fbKick: { n: 24, loop: 0, dur: .62, f: kickKeys },
    fbPass: { n: 18, loop: 0, dur: .46, f: passKeys },
    fbKeep: { n: 24, loop: 1, dur: 1.2, f: keep },
    fbDiveL: { n: 24, loop: 0, dur: .9, f: u => flat(1, u) },
    fbDiveR: { n: 24, loop: 0, dur: .9, f: u => flat(-1, u) },
    fbSlide: { n: 18, loop: 0, dur: .75, f: keys([[0, R0], [.22, slide], [.8, slide], [1, { ...slide, h: .42, pp: -.6 }]]) },
    fbUp: { n: 12, loop: 0, dur: .45, f: keys([[0, stand({ h: .5, pp: .5, sp: .4, np: -.4, Lfz: .35, Rfz: -.3, ux: .5, uy: -.8, uz: .5 })], [1, R0]]) },
    fbHop: { n: 18, loop: 0, dur: .7, f: keys([[0, R0], [.3, stand({ h: 1.02, pp: .25, sp: .15, Lfl: .34, Rfl: .46, Lfz: .25, Rfz: -.2, ux: .9, uy: -.1, uz: .2, lx: .8, ly: .3, lz: .4 })], [.65, stand({ h: .8, pp: .35, sp: .3, np: -.3, Lfz: .4, Rfz: -.3, ux: .8, uy: -.4, uz: .5 })], [1, R0]]) },
    fbHold: { n: 20, loop: 1, dur: 2.6, f: u => stand({ h: .95, sp: .04 + .01 * sin(TAU * u), ny: .4 * sin(TAU * u), ik: 1, tx: .14, ty: 1.12, tz: .3, ey: -1.2, c: .2 }) },
    fbShake: { n: 24, loop: 1, dur: .9, f: u => stand({ h: .97, sp: .07, np: .02, Rux: .12, Ruy: -.72, Ruz: .68, Rlx: -.12, Rly: -.08 + .14 * sin(TAU * u), Rlz: 1, Rc: .5 }) },
    fbSad: { n: 30, loop: 1, dur: 4, f: u => stand({ h: .95, sp: .22, np: .45, ny: .12 * sin(TAU * u), ik: 1, tx: .12, ty: .98, tz: .12, ey: -.2, c: .3 }) },
    fbShirt: { n: 24, loop: 1, dur: .8, f: u => stand({ h: .96 + .02 * sin(TAU * u), sp: -.1, np: -.25, Lux: .9, Luy: .35, Luz: .2, Llx: .6, Lly: .8, Llz: .2, Rux: .9, Ruy: .35, Ruz: .2, Rlx: .6, Rly: .8, Rlz: .2, Lc: .2, Rc: .2 }) },
  };
  for (const [n, c] of Object.entries(add)) if (!CLIPS[n]) { CLIPS[n] = c; clipIndex[n] = clipNames.length; clipNames.push(n); }
}

const SHIRTS = [0x9a3b30, 0x2f5f8a, 0xd8d3c8, 0x3f6f4f, 0x3a3a40, 0x7a4a7a, 0xc9a24a, 0x8fb0c8, 0x6a2a30, 0xe6e1d3], BOTS = [0x5a6888, 0x8794b0, 0x3a4660, 0x30323c, 0xc4cad6];
export const BIB = 0xb8e812;

export async function makeActors(S, city, T, rnd) {
  const { makeCrowdMeshes, newPerson, setClip, playClip } = await import(`../../${T}/people-render.js`);
  const assets = city.parts.people?.assets; if (!assets) throw new Error('football: the city has no people');
  const pick = n => assets.archs[assets.names.indexOf(n)] || assets.archs[0];
  const plain = ['teen', 'youth_tee', 'youth_hoodie', 'man_tee', 'man_polo'].map(pick);
  const mine = { archs: plain }, list = [];
  const group = new THREE.Group(); group.name = 'football-people'; S.add(group);
  const crowd = makeCrowdMeshes(group, mine, list, { lodDist: 10.5, farDist: 90, own: true });
  for (const r of crowd.recs) r.mesh.castShadow = false;
  const col = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
  function person(arch, { top, bot, h = 1.66, seed = 1 }) {
    const a = mine.archs[arch], st = new Float32Array(24), k = .9 + rnd() * .14;
    st.set([...col(top), .3 + rnd() * .5], 0); st.set([...col(bot), .4], 4); st.set([...col(0x333333), rnd()], 8); st.set([k * 1.01, k, k * .98, 0], 12); st.set([...col([0x16100c, 0x1f150e, 0x2a1b12, 0x111111][seed % 4]), 0], 16); st.set([...col([0xdadada, 0x8a3a30, 0x2a2a30, 0xc8c0b8][(seed >> 1) % 4]), .7], 20);
    const sh = h / a.e.height, p = newPerson(mine, arch, { st, sh, sw: sh * (.95 + rnd() * .05), kin: 'teen', speed: 1, wide: false }, { vis: true, rate: 1, clip: null, blob: .85 });
    setClip(mine, p, 'idle', rnd()); list.push(p); for (const r of crowd.recs) if (r.arch === arch) r.people.push(p);
    return p;
  }
  const play = (p, clip, rate = 1, fade = .18, phase) => { p.rate = rate; if (p.clip === clip) return; playClip(mine, p, clip, phase ?? (mine.archs[p.arch].info[clip].loop ? p.fr / p.n : 0), fade); p.rate = rate; };
  const restart = (p, clip, rate = 1, fade = .12) => { if (p.clip === clip) { setClip(mine, p, clip, 0); p.rate = rate; return; } play(p, clip, rate, fade, 0); };
  // the bibs: one more "person" per wearer, drawn with the vest mesh and copying the wearer's every move
  const worn = []; let bibCrowd = null;
  async function wear(who) { // [{ p, number, colour, tape }]
    const assetsB = await makeBibArchs(assets, who.map(w => ({ arch: mine.archs[w.p.arch], number: w.number })), T), bibs = [];
    bibCrowd = makeCrowdMeshes(group, assetsB, [], { lodDist: 10.5, farDist: 90, own: false });
    who.forEach((w, i) => { const st = new Float32Array(w.p.st); st.set([...col(w.colour), 0], 8); st.set([...col(w.tape), 0], 20); st[3] = st[7] = .15; const b = { ...w.p, arch: i, st }; bibs.push(b); worn.push([w.p, b, st, i]); });
    for (const r of bibCrowd.recs) { r.mesh.castShadow = false; r.people.push(bibs[r.arch]); }
  }
  function follow() { for (const [p, b, st, i] of worn) Object.assign(b, p, { arch: i, st }); }
  function advance(dt, hero) {
    for (const p of list) { const c = p.info, k = dt * p.rate * c.n / c.dur; p.fr = c.loop ? (p.fr + k + c.n * 1e3) % c.n : max(0, min(c.n - 1, p.fr + k)); if (p.bW > 0) p.bW = max(0, p.bW - dt / p.bFade);
      let ty = 0, tp = 0; if (p.gaze) { const a = atan2(p.gaze.x - p.x, p.gaze.z - p.z) - p.yaw, w = atan2(sin(a), cos(a)); if (abs(w) < 2) { ty = max(-.9, min(.9, w)); tp = max(-.45, min(.4, -atan2(p.gaze.y - (p.y + 1.45 * p.sh), hypot(p.gaze.x - p.x, p.gaze.z - p.z) || 1))); } }
      const e = min(1, dt * 6); p.hy += (ty - p.hy) * e; p.hp += (tp - p.hp) * e; }
    follow();
  }
  return { group, list, person, play, restart, advance, wear, info: (p, n) => mine.archs[p.arch].info[n], plain: plain.length, SHIRTS, BOTS };
}
