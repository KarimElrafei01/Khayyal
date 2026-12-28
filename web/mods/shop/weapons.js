// The superhero shop's weapons: seven pieces of Egyptian fighting gear. While one is in his hand, J / click / Punch is its
// own three-blow combo and V is its special or ranged attack; K still kicks. Nothing here changes a bare-handed fight.
// Blows land only where the weapon itself (or its shot) really meets an opponent. Models: web/parts/shop/weapon-*.glb.
import * as THREE from 'three';
import { ATTACKS } from '/web/mods/foes.js';
import { mergeGeometries } from '/node_modules/three/examples/jsm/utils/BufferGeometryUtils.js';
import { loadModel, label, makeFlock, shapes, bubble, canvasTex, seeded } from '/web/parts/shop/weapon-lib.js';

const { sin, cos, PI, min, max, hypot, atan2, abs, exp } = Math, TAU = PI * 2;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), E = (x = 0, y = 0, z = 0) => Q().setFromEuler(new THREE.Euler(x, y, z));
const cl = (x, a = 0, b = 1) => min(b, max(a, x)), ss = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const UP = V(0, 1, 0), wrap = a => atan2(sin(a), cos(a));
const IN_HAND = ['ground', 'crouch', 'air', 'fight', 'weapon']; // anywhere else (swinging, riding, hero landing, sitting) it is put away

export async function make(ctx) {
  const { S, R, cam, st, hero, rig, actor, crew, custom, P, guard, pose, blend } = ctx, rnd = seeded(331), rg = (a, b) => a + (b - a) * rnd(), pick = a => a[rnd() * a.length | 0];
  const names = ['shibshib', 'koshari', 'flit', 'flit-rod', 'nabbout', 'mizmar', 'anbouba', 'wrench', 'duster', 'feather'];
  const M = Object.fromEntries(await Promise.all(names.map(async n => [n, await loadModel(n)])));

  // ---- the plume of the duster: one feather, many times, in bands of dyed colour
  const plume = () => { const src = M.feather.children, g = new THREE.Group(), N = 190, cols = [0x2b1a10, 0x6b3b16, 0xc9761b, 0x7a1f8f, 0x0f7a55, 0xd8b23a], d = new THREE.Object3D(), col = new THREE.Color(), r = seeded(77);
    const vane = src.find(m => /vane/.test(m.name)), quill = src.find(m => /quill/.test(m.name)), mat = vane.material.clone(); mat.side = THREE.DoubleSide; mat.color.set(0xffffff);
    const vg = vane.geometry.clone(), p = vg.attributes.position, uv = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { uv[i * 2] = p.getX(i) / .056 + .5; uv[i * 2 + 1] = p.getY(i) / .18; } vg.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    mat.map = canvasTex(64, 256, (c, w, h) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); for (let y = -40; y < h; y += 4) { c.strokeStyle = `rgba(0,0,0,${.15 + .35 * r()})`; c.beginPath(); c.moveTo(w / 2, y + 30); c.lineTo(0, y); c.moveTo(w / 2, y + 30); c.lineTo(w, y); c.stroke(); } }, { repeat: false });
    const a = new THREE.InstancedMesh(vg, mat, N), b = new THREE.InstancedMesh(quill.geometry, quill.material, N);
    for (let i = 0; i < N; i++) { const u = i / N, y = .335 + .27 * u, around = i * 2.39996, lean = .95 - .8 * u + (r() - .5) * .4; d.position.set(0, y, 0); d.rotation.set(0, 0, 0); d.quaternion.setFromAxisAngle(UP, around).multiply(E(lean, 0, 0)).multiply(Q().setFromAxisAngle(UP, (r() - .5) * 1.4)); d.scale.setScalar(.95 + r() * .5); d.updateMatrix(); a.setMatrixAt(i, d.matrix); b.setMatrixAt(i, d.matrix); a.setColorAt(i, col.setHex(cols[(u * 9 | 0) % cols.length]).multiplyScalar(.8 + r() * .5)); }
    a.castShadow = true; g.add(a, b); g.name = 'plume'; return g; };

  // ---- the body of each weapon (grip at the origin, shaft up +y, muzzle +z)
  const wrapG = (...c) => { const g = new THREE.Group(); g.add(...c); return g; };
  const BUILD = {
    shibshib: () => wrapG(M.shibshib.clone()),
    koshari: () => { const g = wrapG(M.koshari.clone()), l = label('كشري التحرير الخيالي', 'KOSHARI  •  EXTRA DA\'A', .1202, .1, 2.1, '#7a1408', '#f3e3bc'); l.rotation.set(PI / 2, 0, 0); l.position.set(0, .135, -.03); const l2 = l.clone(); l.rotateY(PI / 2); l2.rotateY(-PI / 2); g.add(l, l2); return g; },
    flit: () => { const g = wrapG(M.flit.clone()), rod = M['flit-rod'].clone(); rod.name = 'rod'; const l = label('ملوخية', 'FLIT  •  بالتقلية', .0614, .046, 2.6, '#0d4a16', '#f0e2b0'); l.position.set(0, -.099, .165); l.rotation.y = -PI / 2; const l2 = l.clone(); l2.rotation.y = PI / 2; g.add(rod, l, l2); return g; },
    nabbout: () => wrapG(M.nabbout.clone()),
    mizmar: () => wrapG(M.mizmar.clone()),
    anbouba: () => { const g = wrapG(M.anbouba.clone()); const l = label('بوتاجاز', 'مليانة  •  FULL', .1262, .085, 1.9, '#0b2a6b', '#e8e4d8'); l.position.y = -.335; const l2 = l.clone(); l2.rotation.y = PI / 2; const l3 = l.clone(); l3.rotation.y = -PI / 2; g.add(l, l2, l3); return g; },
    duster: () => wrapG(M.duster.clone(), plume())
  };

  // ================= the fighting =================
  // poses: x positive is away from the body; weapon directions are in the hero's own frame (+x his left, +z ahead)
  const stance = (o, from = guard) => pose(o, from), arm = (s, ux, uy, uz, lx, ly, lz, c = .9) => ({ [s + 'ux']: ux, [s + 'uy']: uy, [s + 'uz']: uz, [s + 'lx']: lx, [s + 'ly']: ly, [s + 'lz']: lz, [s + 'c']: c });
  const kf = (keys, t) => { let i = 1; while (i < keys.length - 1 && t > keys[i][0]) i++; return blend(keys[i - 1][1], keys[i][1], ss(keys[i - 1][0], keys[i][0], t)); };
  const stand = P.stand, feet = (a, b) => ({ Lfz: a, Rfz: b });
  const A = { // body positions, made for the right hand (l...: for the cylinder in the left)
    hiR: { ...arm('R', .75, .5, -.15, .1, .85, .1), ...arm('L', .3, -.6, .6, -.2, .3, 1), sy: -.5, py: -.3, ny: .6, ...feet(.24, -.22) },
    loL: { ...arm('R', 0, -.35, .95, -.6, -.3, .75), ...arm('L', .55, -.7, -.3, .2, -.2, .7), sy: .55, py: .3, ny: -.7, sp: .32, h: .86, hz: .14, ...feet(.32, -.24), Rfp: .7 },
    acrossL: { ...arm('R', -.15, -.2, 1, -.9, .15, .45), sy: .6, py: .3, ny: -.75, ...feet(.24, -.22) },
    outR: { ...arm('R', .92, -.1, .3, .8, 0, .6), sy: -.45, py: -.15, ny: .5, sp: .2, h: .88, ...feet(.3, -.25) },
    high: { ...arm('R', .22, 1, -.15, -.05, .75, -.6), ...arm('L', .3, .8, .2, -.3, .7, -.2), sp: -.3, np: .1, ...feet(.22, -.2) },
    slam: { ...arm('R', .12, -.35, .93, -.08, -.5, .86), ...arm('L', .2, -.45, .85, -.25, -.4, .9), sp: .65, h: .76, pp: .25, np: -.45, hz: .16, ...feet(.34, -.26), Rfp: .8 },
    cock: { ...arm('R', .5, -.85, -.45, -.05, 0, 1), sy: -.45, py: -.25, ny: .65, ...feet(.2, -.22) },
    thrust: { ...arm('R', .2, -.12, .98, -.05, 0, 1), ...arm('L', .55, -.7, -.3, .2, -.3, .6), sy: .5, py: .25, ny: -.65, hz: .2, sp: .22, h: .87, ...feet(.36, -.3), Rfp: .8 },
    wheel: { ...arm('R', .95, .05, .1, .95, .05, .15), ...arm('L', .95, 0, 0, .9, .1, .2), h: .86, ...feet(.2, -.2) },
    hip: { ...arm('R', .5, -.9, -.12, -.05, -.18, 1, .85), ...arm('L', .35, -.8, .4, -.3, -.1, 1, .8), h: .9, py: -.32, sy: -.2, ny: .5, sp: .12, ...feet(.28, -.26) },
    recoil: { ...arm('R', .55, -.85, -.5, 0, -.05, 1, .85), ...arm('L', .4, -.7, .3, -.3, 0, 1, .8), h: .88, hz: -.14, py: -.34, sy: -.22, ny: .52, sp: -.24, np: .1, ...feet(.28, -.34) },
    blow: { ...arm('R', .45, -.75, .5, -.55, .6, .6, .7), ...arm('L', .45, -.8, .5, -.6, .55, .6, .7), h: .9, sp: -.14, np: -.12, Lfx: .2, Rfx: .2, ...feet(.2, -.2) },
    lSwing: { ...arm('L', .1, -.25, .95, -.55, .05, .8), ...arm('R', .55, -.7, -.3, .2, -.2, .7), sy: -.55, py: -.25, ny: .7, sp: .25, h: .86, hz: .12, ...feet(.3, -.26) },
    lOut: { ...arm('L', .92, -.25, .3, .85, -.2, .5), ...arm('R', .3, -.7, .6, -.2, .3, 1), sy: .45, py: .2, ny: -.5, h: .88, ...feet(.26, -.24) },
    lHigh: { ...arm('L', .2, 1, -.15, -.05, .75, -.6), ...arm('R', .25, .8, .2, -.35, .7, -.1), sp: -.3, np: .1, ...feet(.22, -.2) },
    lSlam: { ...arm('L', .12, -.35, .93, -.08, -.5, .86), ...arm('R', .2, -.45, .85, -.25, -.4, .9), sp: .65, h: .76, pp: .25, np: -.45, hz: .16, ...feet(.34, -.26) },
    lHold: { ...arm('L', .42, -.55, .75, -.12, .12, 1, 1), ...arm('R', .85, -.1, -.15, .15, .7, .65, 1), sy: -.3, sp: -.05, ny: .4, ...feet(.2, -.2) },
    lBang: { ...arm('L', .42, -.55, .75, -.12, .12, 1, 1), ...arm('R', .35, -.6, .65, -.6, -.1, .8, 1), sy: .2, sp: .2, ny: -.3, h: .9, ...feet(.2, -.2) }
  };
  for (const k in A) A[k] = stance(A[k]);
  // a timed pose: [time, pose name]; a timed weapon direction: [time, x, y, z]
  const keys = (...list) => t => kf(list.map(([at, p]) => [at, p === 'stand' ? stand : p === 'guard' ? guard : A[p]]), t);
  const dirs = (...list) => { const k = list.map(([t, x, y, z]) => [t, V(x, y, z).normalize()]); return t => { let i = 1; while (i < k.length - 1 && t > k[i][0]) i++; return V().copy(k[i - 1][1]).lerp(k[i][1], ss(k[i - 1][0], k[i][0], t)).normalize(); }; };
  const swing = (dur, at, wind, strike) => keys([0, 'guard'], [at - .12, wind], [at + .05, strike], [at + .16, strike], [dur, 'guard']);
  // the swings most of them share
  const fore = (d, at, more) => ({ dur: d, next: at + .2, kind: 'melee', dist: .95, pose: swing(d, at, 'hiR', 'loL'), dir: dirs([0, -.2, .9, .3], [at - .12, -.6, .8, -.3], [at - .02, -.35, .5, .8], [at + .06, .75, -.2, .65], [d, .2, .6, .7]), on: [at - .07, at + .09], ...more });
  const back = (d, at, more) => ({ dur: d, next: at + .2, kind: 'melee', dist: .95, pose: swing(d, at, 'acrossL', 'outR'), dir: dirs([0, .2, .8, .4], [at - .12, .95, .25, .1], [at - .01, .1, .05, 1], [at + .08, -.95, .05, .25], [d, -.2, .8, .5]), on: [at - .07, at + .1], ...more });
  const over = (d, at, more) => ({ dur: d, next: d - .08, kind: 'melee', dist: 1.0, pose: keys([0, 'guard'], [at - .22, 'high'], [at - .12, 'high'], [at + .03, 'slam'], [at + .2, 'slam'], [d, 'guard']), dir: dirs([0, 0, .9, .3], [at - .22, 0, .55, -.85], [at - .12, 0, 1, -.1], [at - .03, 0, .5, .87], [at + .06, 0, -.4, .92], [at + .22, 0, -.4, .92], [d, 0, .6, .8]), on: [at - .07, at + .08], ...more });
  const jabM = (d, at, more) => ({ dur: d, next: at + .18, kind: 'melee', dist: 1.15, pose: swing(d, at, 'cock', 'thrust'), dir: dirs([0, 0, .5, .87], [at - .1, 0, .08, 1], [d, 0, .2, 1]), on: [at - .06, at + .09], ...more });
  const shot = (at, more) => ({ dur: .52, next: .34, kind: 'shot', at: [at], pose: keys([0, 'guard'], [at - .06, 'hip'], [at, 'hip'], [at + .07, 'recoil'], [.4, 'hip'], [.52, 'guard']), dir: dirs([0, 0, -.1, 1], [at, 0, 0, 1], [at + .07, 0, .28, 1], [.52, 0, -.15, 1]), ...more });

  const WEAPONS = [
    { id: 'shibshib', en: "Mama's War Shibshib", ar: 'شبشب ماما الحربي', price: 150, blurb: 'Brass studs, steel toe, the fastest hand in Cairo. Short reach; thrown, it finds its man and comes home.', scale: 1.3, tilt: .5, axis: 'y', seg: [.03, .27], rad: .14,
      stow: { bone: 'root', p: [-.12, .93, -.17], q: E(.1, PI, -.15) },
      combo: [fore(.42, .17, { dist: .85, dmg: 1.1, push: 1.6 }), back(.42, .17, { dist: .85, dmg: 1.2, push: 2.2, side: -1.5 }), over(.66, .34, { dist: .85, dmg: 2.2, push: 3, up: 2.5, stun: 'shibshib', hold: 1.1 })],
      special: { name: 'Boomerang slap', cd: 5, dur: .62, kind: 'throw', at: [.25], range: 16, dmg: 2.6, push: 2.4, stun: 'shibshib', hold: 2.0, pose: keys([0, 'stand'], [.16, 'hiR'], [.27, 'thrust'], [.42, 'loL'], [.62, 'stand']), air: true },
      stats: { Damage: 'combo 1.1 / 1.2 / 2.2', Reach: '1.1 m, thrown 16 m', Knockdown: 'no, stuns', Move: 'quick slaps', Special: 'Boomerang 2.6 (5 s)' } },
    { id: 'nabbout', en: 'Futuwwa’s Nabboot', ar: 'نبوت الفتوة', price: 1400, blurb: 'The tahtib staff of the old alley strongmen, brass shod. The longest reach there is, and a whirlwind.', scale: 1, axis: 'y', seg: [-.45, 1.14], rad: .06, orient: E(.1, 0, -.05),
      carry: arm('R', .42, -.92, .12, 0, -.05, 1, 1), stow: { bone: 'spine01', p: [.16, 1.06, -.19], q: E(-.04, 0, .52) },
      combo: [fore(.6, .28, { dist: 1.5, dmg: 2.2, push: 3 }), back(.66, .3, { dist: 1.45, dmg: 2, push: 4.2, side: -2 }),
        { dur: .98, next: .9, kind: 'melee', dist: 1.5, dmg: 3.6, push: 4.5, up: 4, ko: true, stun: 'nabbout', shock: 1.0, pose: keys([0, 'guard'], [.14, 'wheel'], [.34, 'high'], [.44, 'high'], [.6, 'slam'], [.76, 'slam'], [.98, 'guard']), dir: dirs([0, .8, .4, .4], [.07, 0, 1, .2], [.14, -1, 0, .2], [.21, 0, -1, .2], [.28, 1, 0, .2], [.36, 0, .6, -.8], [.46, 0, 1, -.1], [.53, 0, .5, .87], [.6, 0, -.36, .93], [.78, 0, -.36, .93], [.98, 0, .9, .4]), on: [.52, .68] }],
      special: { name: 'Tahtib whirlwind', cd: 7, dur: 1.15, kind: 'melee', dist: 1.1, travel: 5.5, dmg: 2.2, push: 5, up: 3.6, ko: true, side: -3, spin: t => -TAU * 2 * ss(.2, .92, t), rad: .12, pose: keys([0, 'guard'], [.2, 'wheel'], [.9, 'wheel'], [1.15, 'guard']), dir: dirs([0, -.8, .5, 0], [.2, -1, -.05, .15], [.92, -1, -.05, .15], [1.15, -.3, .9, .3]), on: [.24, .9], again: .36 },
      stats: { Damage: 'combo 2.2 / 2.0 / 3.6', Reach: '1.9 m', Knockdown: 'finisher and special', Move: 'sweeps, slam, shrugs off jabs', Special: 'Whirlwind 2.2 x2 (7 s)' } },
    { id: 'koshari', en: 'Koshari Cannon', ar: 'مدفع الكشري', price: 1200, blurb: 'Two shots and a swing of the drum. The special fires the whole cart.', scale: .82, bulky: true, axis: 'z', orient: E(.55, 0, 0), seg: [-.1, .3], rad: .17,
      carry: arm('R', .55, -.95, -.05, .05, -.7, .7, .85), stow: { bone: 'spine01', p: [.02, 1.12, -.17], q: E(-PI / 2 + .12, 0, -.25) },
      combo: [shot(.14, { range: 8, dmg: 1.4, push: 2 }), shot(.14, { range: 8, dmg: 1.4, push: 2 }), back(.8, .34, { dist: 1.0, dmg: 2.8, push: 5, up: 4, ko: true, dir: dirs([0, .2, 0, 1], [.2, 1, .1, .2], [.33, .1, 0, 1], [.44, -1, 0, .2], [.8, 0, -.2, 1]) })],
      special: { name: 'Full cart blast', cd: 6, dur: .9, kind: 'blast', at: [.23], range: 9, arc: .42, near: 3.6, dmg: 3, push: 5, up: 4, stun: 'koshari', hold: 2.4, pose: keys([0, 'stand'], [.16, 'hip'], [.22, 'hip'], [.30, 'recoil'], [.6, 'hip'], [.9, 'stand']), dir: dirs([0, 0, -.1, 1], [.22, 0, 0, 1], [.32, 0, .35, 1], [.9, 0, -.2, 1]) },
      twoHands: () => V(0, -.04, .17),
      stats: { Damage: 'shots 1.4 / 1.4, drum 2.8', Reach: '8 m shots, 9 m blast', Knockdown: 'drum, blast close up', Move: 'shoot, shoot, bash', Special: 'Cart blast 3.0 (6 s)' } },
    { id: 'flit', en: 'Molokhia Flit Pump', ar: 'طلمبة الملوخية', price: 650, blurb: 'Grandpa’s brass fly pump as a fighting club, refilled with molokhia. Jab, swipe, squirt: down he slides.', scale: 1.1, axis: 'z', orient: E(.5, 0, 0), seg: [-.2, .32], rad: .06,
      carry: arm('R', .42, -1, -.02, .1, -.85, .55, .85), stow: { bone: 'root', p: [-.215, .93, .02], q: E(PI / 2 + .1, 0, 0) },
      combo: [jabM(.44, .18, { dist: 1.05, dmg: 1.7, push: 2.4 }), back(.54, .24, { dist: 1.0, dmg: 2, push: 2.8, side: -1.5 }), shot(.16, { dur: .7, range: 5, dmg: 2.2, push: -1.6, up: 4.6, ko: true, slick: true })],
      special: { name: 'Molokhia flood', cd: 7, dur: 1.5, kind: 'stream', from: .22, to: 1.26, range: 6.5, arc: .45, dmg: 2.4, push: -1.6, up: 4.6, ko: true, stun: 'flit', hold: 2.4, pose: keys([0, 'stand'], [.18, 'hip'], [1.3, 'hip'], [1.5, 'stand']), dir: dirs([0, 0, 0, 1], [1.5, 0, 0, 1]) },
      twoHands: (t, sp) => sp ? V(0, 0, -.245 - .09 * pumpAt(t)) : null,
      stats: { Damage: 'combo 1.7 / 2.0 / 2.2', Reach: '1.4 m, squirt 5 m', Knockdown: 'squirt and flood slip', Move: 'jab, swipe, squirt', Special: 'Flood 2.4, 6.5 m (7 s)' } },
    { id: 'mizmar', en: 'War Mizmar', ar: 'مزمار الحرب', price: 900, blurb: 'Apricot wood and brass: a mace up close, a sound cannon at range. The wedding blast floors the near and sets the far dancing.', scale: 1.15, tilt: 1.0, axis: 'y', seg: [-.1, .36], rad: .1,
      stow: { bone: 'spine01', p: [-.02, 1.3, -.175], q: E(0, 0, .85) },
      combo: [fore(.5, .22, { dist: .95, dmg: 1.5, push: 2 }), back(.52, .23, { dist: .95, dmg: 1.6, push: 2.6, side: -1.5 }), jabM(.74, .3, { kind: 'blast', at: [.32], dist: 1.4, range: 3.6, arc: .6, dmg: 2.2, push: 6, up: 3, near: 3.6 })],
      special: { name: 'Wedding blast', cd: 9, dur: 1.7, kind: 'wedding', from: .35, to: 1.45, at: [.55], range: 7.5, dmg: 2.5, far: .8, near: 3.2, push: 5, up: 3.5, stun: 'mizmar', hold: 2.2, atMouth: true, pose: keys([0, 'stand'], [.3, 'blow'], [1.45, 'blow'], [1.7, 'stand']), dir: dirs([0, 0, -.3, 1], [1.7, 0, -.3, 1]) },
      stats: { Damage: 'combo 1.5 / 1.6 / 2.2', Reach: '1.3 m, toot 3.6 m', Knockdown: 'third blow, blast close up', Move: 'swings, sonic toot', Special: 'Wedding blast 7.5 m (9 s)' } },
    { id: 'anbouba', en: 'Butagaz Wrecker', ar: 'أنبوبة البوتاجاز', price: 500, blurb: 'A full cylinder swung by the collar: slow, very heavy. Bang it with the spanner and every ear in the alley rings.', scale: .8, bulky: true, left: true, axis: '-y', seg: [.12, .44], rad: .17,
      carry: arm('L', .72, -.95, .04, .12, -1, .1, 1), stow: { bone: 'spine01', p: [0, 1.62, -.24], q: E(.05, PI, 0) },
      combo: [{ dur: .76, next: .6, kind: 'melee', dist: 1.0, dmg: 2.2, push: 4.5, pose: swing(.76, .34, 'lOut', 'lSwing'), dir: dirs([0, .2, -1, 0], [.22, 1, -.2, -.3], [.33, .3, -.2, 1], [.42, -.8, 0, .6], [.76, 0, -1, .1]), on: [.27, .46] },
        { dur: .76, next: .6, kind: 'melee', dist: 1.0, dmg: 2.4, push: 5, side: 2, pose: swing(.76, .34, 'lSwing', 'lOut'), dir: dirs([0, -.2, -1, 0], [.22, -.8, -.1, .6], [.34, .1, -.1, 1], [.45, 1, 0, .2], [.76, .1, -1, .1]), on: [.27, .46] },
        { dur: 1.1, next: 1.0, kind: 'melee', dist: 1.05, dmg: 3.8, push: 5, up: 4.4, ko: true, shock: 1.6, stun: 'anbouba', pose: keys([0, 'guard'], [.3, 'lHigh'], [.44, 'lHigh'], [.62, 'lSlam'], [.82, 'lSlam'], [1.1, 'guard']), dir: dirs([0, 0, -1, .2], [.3, 0, .6, -.8], [.46, 0, 1, 0], [.55, 0, .3, 1], [.62, 0, -.7, .7], [.85, 0, -.7, .7], [1.1, 0, -1, 0]), on: [.54, .7] }],
      special: { name: 'Gas man’s clang', cd: 9, dur: 1.35, kind: 'clang', at: [.34, .7, 1.06], range: 5.5, dmg: 1.6, push: 1.5, stun: 'anbouba', hold: 2.4, pose: keys([0, 'stand'], [.22, 'lHold'], [.34, 'lBang'], [.56, 'lHold'], [.70, 'lBang'], [.92, 'lHold'], [1.06, 'lBang'], [1.35, 'stand']), dir: dirs([0, 0, -1, 0], [1.35, 0, -1, 0]) },
      stats: { Damage: 'combo 2.2 / 2.4 / 3.8', Reach: '1.4 m, slam shock 1.6 m', Knockdown: 'overhead slam', Move: 'slow slams, shrugs off jabs', Special: 'Clang stun 5.5 m (9 s)' } },
    { id: 'duster', en: 'Feather Lance', ar: 'رمح المنفضة', price: 300, blurb: 'A long bamboo lance under all those feathers. Fences from a distance; the feather storm leaves them helpless.', scale: 1.25, axis: 'y', seg: [0, .66], rad: .09, orient: E(-.5, 0, -.3),
      carry: arm('R', .42, -.9, .1, -.02, .25, 1, 1), stow: { bone: 'spine01', p: [.13, 1.13, -.19], q: E(0, 0, .6) },
      combo: [jabM(.4, .16, { dist: 1.25, dmg: 1.4, push: 2.2 }), fore(.48, .2, { dist: 1.15, dmg: 1.6, push: 2 }),
        { dur: .74, next: .66, kind: 'melee', dist: 1.3, dmg: 1.8, push: 4.5, again: .18, pose: keys([0, 'guard'], [.1, 'cock'], [.22, 'thrust'], [.32, 'cock'], [.44, 'thrust'], [.54, 'thrust'], [.74, 'guard']), dir: dirs([0, 0, .1, 1], [.74, 0, .1, 1]), on: [.18, .52] }],
      special: { name: 'Feather storm', cd: 6, dur: 1.5, kind: 'stream', from: .24, to: 1.3, range: 4, arc: .7, dmg: 1.6, push: .5, stun: 'duster', hold: 2.4, pose: keys([0, 'stand'], [.2, 'thrust'], [1.25, 'thrust'], [1.5, 'stand']), dir: dirs([0, 0, .15, 1], [1.5, 0, .15, 1]), wiggle: true },
      stats: { Damage: 'combo 1.4 / 1.6 / 1.8 x2', Reach: '1.7 m', Knockdown: 'no', Move: 'lunges and slashes', Special: 'Feather storm 4 m (6 s)' } }
  ];
  const DEF = Object.fromEntries(WEAPONS.map(w => [w.id, w]));
  // fairness against machines that fight back. light: like a jab, it cannot stop a blow already landing, and bounces off the heavy one.
  // armor: a light blow does not break the swing (a heavy one still floors him)
  for (const [id, list] of Object.entries({ shibshib: [0, 1], koshari: [0, 1], flit: [0, 1], mizmar: [0, 1], duster: [0, 1] })) for (const i of list) DEF[id].combo[i].light = true;
  // a special is a committed move too: only a heavy blow breaks it. rate: how fast a swing plays
  for (const m of [...DEF.anbouba.combo, ...DEF.nabbout.combo, DEF.mizmar.combo[2], DEF.duster.combo[2], ...WEAPONS.map(w => w.special)]) m.armor = true;
  for (const [id, rate] of [['nabbout', 1.3], ['anbouba', 1.12], ['flit', 1.15], ['mizmar', 1.1], ['duster', 1.1]]) for (const m of DEF[id].combo) m.rate = rate;
  const pumpAt = t => .5 - .5 * cos(TAU * cl((t - .22) / 1.04) * 4);

  // ---- where a handle sits in his hand (bone rest frame = hero frame)
  const rest = n => hero.bone[n].userData.rest;
  const handOf = s => { const mid = rest('finger3-1.' + s), ax = rest('finger2-1.' + s).clone().sub(rest('finger5-1.' + s)).normalize(), fd = rest('finger3-2.' + s).clone().sub(mid); fd.addScaledVector(ax, -fd.dot(ax)).normalize();
    const palm = rest('finger1-3.' + s).clone().sub(mid); palm.addScaledVector(ax, -palm.dot(ax)).addScaledVector(fd, -palm.dot(fd)).normalize();
    return { bone: hero.bone['wrist.' + s], pos: mid.clone().addScaledVector(palm, .028).addScaledVector(fd, -.008).sub(rest('wrist.' + s)), q: Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(ax.clone().cross(fd), ax, fd)) }; };
  const HAND = { L: handOf('L'), R: handOf('R') };

  // ---- the one in use
  let cur = null, gear = null, stowed = false, act = null, away = null, tune = 0, chain = 0, ended = -9, clock = 0, airUsed = false; const ready = {};
  const off = (g) => g?.parent?.remove(g);
  function equip(id) {
    if (!DEF[id]) return false; unequip(); const w = DEF[id], hold = new THREE.Group(), body = BUILD[id](); body.scale.setScalar(w.scale); hold.add(body); hold.name = 'weapon';
    const second = id === 'anbouba' ? wrapG(M.wrench.clone()) : null; cur = w; gear = { hold, body, second, rod: body.getObjectByName('rod'), plume: body.getObjectByName('plume') }; stowed = false; chain = 0; labels(); R.compileAsync?.(hold, cam, S); return true;
  }
  function cancel() { if (!act) return; const was = act; act = null; chain = 0; hero.root.rotation.y = 0; if (st.mode === 'weapon' && !was.air) ctx.go('ground', .14); }
  function unequip() { cancel(); if (away) { off(away.o); away = null; } if (gear) { off(gear.hold); off(gear.second); } cur = gear = null; labels(); }
  const equipped = () => cur?.id || null;

  // ---- putting it where it belongs, after the rig has posed him
  const qa = Q(), qb = Q(), pa = V(), pb = V(), pc = V(), AXIS = { y: V(0, 1, 0), z: V(0, 0, 1), '-y': V(0, -1, 0) };
  const attach = (o, parent) => { if (o.parent !== parent) parent.add(o); };
  const wantStow = () => st.riding || !IN_HAND.includes(st.mode) || cur.bulky && st.mode === 'fight';
  const gripWorld = (s, out) => { const h = HAND[s]; h.bone.updateWorldMatrix(true, false); return out.copy(h.pos).applyMatrix4(h.bone.matrixWorld); };
  const reach = (out, s, world, w = 1) => { const p = hero.root.worldToLocal(pc.copy(world)); out[s + 'ik'] = w; out[s + 'tx'] = p.x * (s === 'L' ? 1 : -1) + .015; out[s + 'ty'] = p.y; out[s + 'tz'] = p.z - .075; out[s + 'ey'] = .6; };
  const posed = () => { const out = { ...st.cur }; out.h -= cl(st.dip, -.02, .30); if (st.dip > .01) { out.pp += st.dip * 1.1; out.sp += st.dip * .8; out.np -= st.dip * 1.4; } return out; };
  const ARMS = ['ux', 'uy', 'uz', 'lx', 'ly', 'lz', 'c'];
  // turn the weapon so that its business end points along d (the hero's frame, so it flips and spins with him)
  const point = (d, extra) => { HAND[cur.left ? 'L' : 'R'].bone.getWorldQuaternion(qa).invert(); hero.root.getWorldQuaternion(qb); gear.hold.quaternion.copy(qa).multiply(qb).multiply(Q().setFromUnitVectors(AXIS[cur.axis], d)); if (extra) gear.hold.quaternion.multiply(extra); };

  function after(dt) {
    if (!cur) return; const w = cur; if (act && !act.air && st.mode !== 'weapon') { act = null; chain = 0; }
    const a = act, m = a?.move, stow = wantStow(); stowed = stow;
    hero.root.rotation.y = m?.spin ? m.spin(a.t) : 0;
    if (stow) { const b = hero.bone[w.stow.bone]; attach(gear.hold, b); gear.hold.position.set(...w.stow.p).sub(b.userData.rest); gear.hold.quaternion.copy(w.stow.q); gear.hold.visible = !away;
      if (gear.second) { const r = hero.bone.root; attach(gear.second, r); gear.second.position.set(-.19, .98, -.06).sub(r.userData.rest); gear.second.quaternion.copy(E(PI + .15, 0, -.1)); } return; }
    const out = posed(), side = w.left ? 'L' : 'R';
    if (!a && (st.mode === 'ground' || st.mode === 'crouch') && w.carry) Object.assign(out, w.carry);
    if (a?.air) { const p = m.pose(a.t); for (const s of 'LR') for (const k of ARMS) out[s + k] = p[s + k]; out.sy = p.sy; out.sp = max(out.sp, p.sp); }
    if (!a && (st.mode === 'ground' || st.mode === 'crouch' || st.mode === 'air')) { out[side + 'c'] = max(.82, out[side + 'c']); if (gear.second) out.Rc = .92; }
    rig.apply(out); actor.updateMatrixWorld(true);
    const h = HAND[side]; attach(gear.hold, h.bone); gear.hold.position.copy(h.pos); gear.hold.visible = !away;
    if (a && m.dir) { const d = m.dir(a.t); if (m.wiggle) { d.x += .2 * sin(a.t * 31); d.y += .2 * sin(a.t * 23); d.normalize(); } point(d, w.id === 'shibshib' ? E(0, -PI / 2 * sin(cl(a.t / m.dur) * PI), 0) : null); }
    else if (w.left) { h.bone.getWorldQuaternion(qa).invert(); hero.root.getWorldQuaternion(qb); const sway = sin(st.ph * TAU * 2) * .06 * cl(hypot(st.vx, st.vz) / 3); gear.hold.quaternion.copy(qa).multiply(qb.multiply(E(sway, 0, -.08))); }
    else if (w.orient) { h.bone.getWorldQuaternion(qa).invert(); hero.root.getWorldQuaternion(qb); gear.hold.quaternion.copy(qa).multiply(qb).multiply(w.orient); }
    else gear.hold.quaternion.copy(h.q).multiply(E(w.tilt || 0, 0, 0));
    if (a && m.atMouth && a.t > .12 && a.t < m.dur - .15) { // played from the mouth, both hands on it
      const head = hero.bone.head; attach(gear.hold, head); const q = E(1.95 + .06 * sin(a.t * 5.5), 0, 0).multiply(E(0, PI, 0)); gear.hold.quaternion.copy(q); gear.hold.position.set(0, -.028, .105).sub(V(0, -.25 * w.scale, 0).applyQuaternion(q));
      actor.updateMatrixWorld(true); const k = ss(.05, .3, a.t); reach(out, 'R', gear.hold.localToWorld(V(-.015, .03, 0)), k); reach(out, 'L', gear.hold.localToWorld(V(.015, -.085, 0)), k); out.Rc = out.Lc = .55; rig.apply(out); }
    if (gear.rod) gear.rod.position.z = a && m.kind === 'stream' ? -.09 * pumpAt(a.t) : 0;
    const two = a && w.twoHands?.(a.t, m === w.special);
    if (two) { actor.updateMatrixWorld(true); reach(out, 'L', gear.hold.localToWorld(two.multiplyScalar(w.scale)), ss(.04, .18, a.t) * (1 - ss(m.dur - .18, m.dur, a.t))); out.Lc = .7; rig.apply(out); }
    if (gear.second) { const r = HAND.R; actor.updateMatrixWorld(true);
      if (a && m.kind === 'clang') for (const t of m.at) { const k = ss(t - .12, t, a.t) * (1 - ss(t + .02, t + .16, a.t)); if (k > .01) { reach(out, 'R', gear.hold.localToWorld(V(-.2, -.30, .08)), k); rig.apply(out); actor.updateMatrixWorld(true); } }
      attach(gear.second, r.bone); gear.second.position.copy(r.pos); gear.second.quaternion.copy(r.q).multiply(E(a ? .9 : .4, 0, 0)); }
    if (gear.plume) { const k = a ? 1 : cl(hypot(st.vx, st.vz) / 5); tune += dt * (a ? 30 : 9); gear.plume.rotation.set(sin(tune) * .05 * k, sin(tune * .7) * .25 * k, cos(tune * 1.3) * .05 * k); }
    if (a) contact(a);
  }

  // ---- does the weapon itself touch anyone? sample it from handle to tip, and along its path since the last step
  const N = 6;
  const samples = () => { gear.hold.updateWorldMatrix(true, false); const [y0, y1] = cur.seg, ax = AXIS[cur.axis]; return Array.from({ length: N }, (_, i) => gear.hold.localToWorld(V().copy(ax).multiplyScalar((y0 + (y1 - y0) * i / (N - 1)) * cur.scale))); };
  const girth = b => b.type === 'crusher' ? .5 : .34;
  function contact(a) {
    const m = a.move; if (!m.on) return; const pts = samples();
    if (a.t >= m.on[0] && a.t <= m.on[1]) {
      for (const b of crew.bots) { if (!open(b)) continue; const last = a.struck.get(b); if (last !== undefined && !(m.again && a.t - last > m.again)) continue;
        const R2 = girth(b) + (m.rad ?? cur.rad), base = b.base || 0; let touch = null;
        for (let i = 0; i < N && !touch; i++) for (let k = 1; k >= 0; k -= .25) { const p = a.prev ? pa.copy(a.prev[i]).lerp(pts[i], k) : pa.copy(pts[i]); if (hypot(p.x - b.p.x, p.z - b.p.z) < R2 && p.y > base && p.y < base + 2.15) { touch = p.clone(); break; } if (!a.prev) break; }
        if (touch) { a.struck.set(b, a.t); land(b, m, touch); } } }
    a.prev = pts;
  }
  let own = false;
  // a blow from a weapon: the game's own crew.hit for the knock and the reaction, with this weapon's damage
  function land(b, m, at, o = {}) {
    const dmg0 = o.dmg ?? m.dmg, push = o.push ?? m.push ?? 1, up = o.up ?? m.up ?? 0, ko = o.ko ?? (m.ko === true), yaw = atan2(b.p.x - st.x, b.p.z - st.z) + (hero.root.rotation.y ? .5 : 0);
    const heavy = b.type === 'crusher', stunned = b.state === 'stunned';
    let dmg = dmg0 * (st.foePower > 0 ? 2 : 1); const hp = b.hp, stun = b.stun; if (b.hp !== undefined) b.hp = 99;
    if (at) ctx.burst(at, ko ? 30 : 16, ko ? 7 : 4.5);
    const light = !!m.light && !ko && !(st.foePower > 0);
    const was = light && b.atk && (b.state === 'strike' || b.state === 'wind' && b.t > ATTACKS[b.atk].wind - .2) ? { state: b.state, atk: b.atk, t: b.t, from: b.from, ft: b.ft, fd: b.fd } : null;
    crew.hit(b, { push, up, ko: ko && (!heavy || stunned || dmg0 >= 2.5), side: m.side || 0, limb: 'weapon' }, yaw);
    if (was && b.state !== 'down') Object.assign(b, was);
    if (hp !== undefined) { if (heavy && !stunned) { dmg *= light ? .5 : .7; b.stun = (stun || 0) + dmg * (light ? 1 : 1.2); if (b.stun >= 7.5 && hp - dmg > 0) { b.stun = 0; b.atk = null; b.state = 'stunned'; b.t = 0; b.from = b.pose; b.ft = 0; b.fd = .2; } } b.hp = hp - dmg; if (b.hp <= 0 && b.state !== 'down') crew.knockDown?.(b, push * .5, 2, yaw); }
    own = true; ctx.emit('hit', { x: b.p.x, y: (b.base || 0) + 1.3, z: b.p.z, ko }); own = false;
    st.hits = (st.hits || 0) + 1; st.combo = (st.combo || 0) + 1; st.comboT = 2.4; st.stop = ko ? .09 : .05; st.shake = max(st.shake, ko ? .6 : .28);
    splash(at || pa.set(b.p.x, (b.base || 0) + 1.3, b.p.z));
    ctx.snd(ko ? 'ko' : 'hit', { x: b.p.x, z: b.p.z, rate: cur?.bulky ? .75 : 1, wet: .22 });
    // the comic moment, on finishers and specials; he cannot be held over and over
    const kind = o.stun ?? m.stun; if (!kind) return;
    const free = clock >= (held.get(b) || 0), dur = m.hold || 1.4, down = b.state === 'down' || b.state === 'dead';
    gag(b, kind, down ? max(2, dur) : min(dur, 1.3), free);
    // the heavy one is never held by a gag, only by being stunned
    if (free && !down && !heavy && b.state !== undefined && b.state !== 'stunned') { b.atk = null; b.from = b.pose; b.ft = 0; b.fd = .15; b.state = 'hurt'; b.t = 0; b.hurtFor = min(dur, 1.3); b.cool = min(dur, 1.3) + .2; held.set(b, clock + dur + 4); }
  }
  const splash = p => { const id = cur?.id; if (id === 'nabbout') debris(F.star, p, 3, 2.4, { g: 5, flat: 1, life: .6, s: .7 }); else if (id === 'koshari') debris(F.grain, p, 12, 2.4); else if (id === 'flit') debris(F.molo, p, 7, 2.2, { s: .5 }); else if (id === 'mizmar') debris(F.note, p, 3, 1.8, { g: -.4, color: 0xffd23a, flat: 1 }); else if (id === 'duster') debris(F.fluff, p, 6, 1.6, { s: .4, g: 2, drag: 2, color: 0xc9761b }); else debris(F.star, p, 3, 2, { g: 5, flat: 1, life: .6 }); };

  // ---- shots and waves
  const fwd = () => V(sin(st.yaw), 0, cos(st.yaw)), side = () => V(cos(st.yaw), 0, -sin(st.yaw));
  const muzzle = local => { actor.updateMatrixWorld(true); gear.hold.updateWorldMatrix(true, false); return gear.hold.localToWorld(V(...local).multiplyScalar(cur.scale)); };
  const later = []; const soon = (s, f) => later.push({ t: s, f });
  const spray = (flock, from, n, speed, spread, o = {}) => { const f = fwd(), s = side(); for (let i = 0; i < n; i++) { const v = f.clone().multiplyScalar(speed * rg(.55, 1.15)).addScaledVector(s, rg(-1, 1) * speed * spread); v.y = rg(-.4, 1) * speed * spread * .8 + (o.lift || 0); flock.add({ p: from.clone().add(V(rg(-.04, .04), rg(-.04, .04), rg(-.04, .04))), v, floor: st.base, flat: .35, life: rg(2, 3.4), ...o, s: (o.s || 1) * rg(.75, 1.35) }); } };
  const debris = (flock, p, n, speed, o = {}) => { for (let i = 0; i < n; i++) flock.add({ p: p.clone(), v: V(rg(-1, 1) * speed, rg(.2, 1.2) * speed, rg(-1, 1) * speed), floor: st.base, flat: .4, life: rg(1.2, 2.4), ...o, s: (o.s || 1) * rg(.7, 1.4) }); };
  const boom = (n, o) => ctx.snd(n, { wet: .25, ...o });
  // no hitting through walls
  const clearTo = b => !ctx.city || ctx.city.ray(st.x, st.base + 1.3, st.z, b.p.x, (b.base || 0) + 1.3, b.p.z, .05) >= .999;
  const dist = b => hypot(b.p.x - st.x, b.p.z - st.z);
  const chest = b => V(b.p.x, (b.base || 0) + 1.3, b.p.z);
  // a narrow shot: the first one standing on its line, hit when it gets there
  function shoot(m) {
    const from = muzzle(cur.id === 'koshari' ? [0, .135, .3] : [0, 0, .32]);
    if (cur.id === 'koshari') { spray(F.chick, from, 12, 15, .035, { s: 1.5 }); spray(F.grain, from, 14, 13, .07); spray(F.tomato, from, 3, 13, .03, { s: .7 }); ringAt(from, 0xffc46a, .3, .18); boom('boom', { rate: 2.1, g: .6 }); }
    else { spray(F.molo, from, 34, 11, .05, { s: .7, flat: .15, spin: 4 }); boom('swing', { rate: 1.9 }); }
    st.shake = max(st.shake, .22);
    const t = near(m.range, .2).filter(clearTo).sort((a, b) => dist(a) - dist(b))[0]; if (!t) return;
    soon(dist(t) / 16, () => { if (!open(t) || !cur) return; if (m.slick) puddle(t.p.x, t.base || 0, t.p.z, .8); land(t, m, chest(t)); });
  }
  const AT = { // the timed moments of blasts, clangs and throws
    blast(m) {
      if (cur.id === 'koshari') { const from = muzzle([0, .135, .3]); spray(F.grain, from, 70, 9, .2); spray(F.elbow, from, 34, 9, .18, { s: 1.3 }); spray(F.lentil, from, 40, 10, .22, { s: 1.6 }); spray(F.chick, from, 22, 9, .2, { s: 1.2 }); spray(F.tomato, from, 16, 8, .15, { s: .7, flat: .12 }); ctx.burst(from, 26, 4); ringAt(from, 0xffc46a, .5, .25); st.shake = max(st.shake, .55); boom('boom', { rate: 1.5 }); }
      else { const from = muzzle([0, .36, 0]); for (let i = 0; i < 3; i++) soon(i * .06, () => ringAt(from.clone().addScaledVector(fwd(), .5 + i * .8), 0xffd36a, .5 + i * .4, .35)); debris(F.note, from, 8, 2.4, { g: -.3, color: 0xffd23a, flat: 1 }); boom('swing', { rate: .55, g: 1.4 }); st.shake = max(st.shake, .4); }
      for (const b of near(m.range, m.arc).filter(clearTo)) soon(dist(b) / 14, () => open(b) && cur && land(b, m, chest(b), { ko: dist(b) < m.near }));
    },
    clang(m, k) { const c = muzzle([0, -.31, 0]); ringAt(c, 0x9fd8ff, 3.4, .5); ringAt(c.clone().setY(st.base + .06), 0x9fd8ff, m.range, .7, true); ctx.burst(c, 16, 3.4); st.shake = max(st.shake, .35); boom('clank', { rate: 1 + .08 * k, g: 1.3, wet: .4 });
      if (!k) for (const b of near(m.range).filter(clearTo)) land(b, m, V(b.p.x, (b.base || 0) + 1.6, b.p.z)); },
    wedding(m) { const c = V(st.x, st.base + .08, st.z); for (let i = 0; i < 3; i++) soon(i * .22, () => ringAt(c, 0xffd36a, m.range, .8, true)); st.shake = max(st.shake, .5); boom('boom', { rate: 1.2 });
      for (const b of near(m.range, 2.1).filter(clearTo)) { const close = dist(b) < m.near; soon(dist(b) / 16, () => open(b) && cur && land(b, m, chest(b), close ? { ko: true, stun: 'mizmar-dizzy' } : { dmg: m.far, push: .3, up: 0 })); }
      ctx.city?.parts.people?.director?.celebrate(st.x, st.z, 1); },
    throw(m) { const from = muzzle([0, .1, 0]), b = near(m.range, 1.2).filter(clearTo).sort((a, c) => dist(a) - dist(c))[0]; const o = BUILD.shibshib(); o.scale.setScalar(1.35); S.add(o);
      away = { o, p: from, b, t: 0, back: false, v: fwd().multiplyScalar(15).add(V(0, .6, 0)), spin: 0 }; boom('swing', { rate: 1.3 }); }
  };
  const STREAM = { // while a stream lasts: k counts 1/20 s ticks
    stream(m, k) {
      if (cur.id === 'flit') { const from = muzzle([0, 0, .32]); spray(F.molo, from, 4 + (pumpAt(act.t) > .5 ? 4 : 0), 8.5, .14, { s: .55, flat: .15, spin: 4, lift: .5 }); if (k % 5 === 0) boom('swing', { rate: 1.9, g: .5 }); }
      else { const tip = muzzle([0, .5, 0]); for (let i = 0; i < 3; i++) F.fluff.add({ p: tip, v: fwd().multiplyScalar(rg(2, 6)).add(V(rg(-1.6, 1.6), rg(-.2, 1.6), rg(-1.6, 1.6))), g: 1.3, drag: 2.2, spin: 6, life: rg(1.2, 2.4), s: rg(.35, .7), floor: st.base, color: pick([0x6b3b16, 0xc9761b, 0x7a1f8f, 0x0f7a55, 0xd8b23a]) }); }
      for (const b of near(m.range, m.arc).filter(clearTo)) { if (act.struck.has(b)) continue; act.struck.set(b, act.t); soon(dist(b) / 9, () => { if (!open(b) || !cur) return; if (cur.id === 'flit') puddle(b.p.x, b.base || 0, b.p.z, .9); land(b, m, chest(b)); }); } },
    wedding(m, k) { const bell = muzzle([0, .34, 0]); F.note.add({ p: bell, v: fwd().multiplyScalar(rg(1.4, 3)).add(V(rg(-1.4, 1.4), rg(.3, 1.6), rg(-1.4, 1.4))), g: -.35, drag: .8, spin: 2.4, life: 2.2, s: rg(.9, 1.6), color: pick([0xffd23a, 0xff4a7a, 0x35d6c0, 0x8a6bff, 0xff8a2a]) });
      if (k % 8 === 0) { ringAt(bell, 0xffd36a, 2.6, .5); boom('swing', { rate: .7 + .1 * (k % 4), g: .6 }); } }
  };

  // ---- being struck in mid swing: it staggers and floors him exactly as when bare handed (the other side only does that in its own modes)
  const strike0 = crew.strikeHero;
  if (strike0) crew.strikeHero = (A, ...rest) => {
    if (!act || st.mode !== 'weapon' || act.move.armor && !A.heavy) return strike0(A, ...rest);
    st.mode = 'fight'; const r = strike0(A, ...rest); if (st.mode === 'fight') st.mode = 'weapon'; return r;
  };

  // ---- attacking
  const busy = () => st.riding || st.mode === 'special' || globalThis.KH_SHOP?.open;
  const can = () => cur && !busy() && ['ground', 'crouch', 'fight', 'weapon', 'air'].includes(st.mode);
  function begin(move, i, air) {
    const t = ctx.nearest(move.kind === 'melee' || move.kind === 'throw' ? 4.4 : move.range || 8);
    if (t) st.yaw = atan2(t.p.x - st.x, t.p.z - st.z);
    act = { move, i, t: 0, k: 0, tick: 0, air, queued: false, struck: new Map(), prev: null, aim: t }; st.combat = 3; st.queue = null; if (!air) ctx.go('weapon', .07);
    if (move.kind === 'melee') boom(cur.bulky ? 'kickswing' : 'swing', { delay: max(0, (move.on[0] - .1) / 1.3), rate: cur.bulky ? .8 : 1.1 });
  }
  function attack() {
    if (!can() || away) return;
    if (act) { if (act.move !== cur.special && act.t > .08) act.queued = true; return; }
    if (st.mode === 'air') { if (airUsed) return; airUsed = true; begin(cur.combo[0], 0, true); return; }
    if (st.mode === 'fight' && !st.done && st.t > .05) return;
    const i = clock - ended < .55 ? chain : 0; begin(cur.combo[i], i, false);
  }
  function special() {
    if (!can() || away || act?.move === cur.special) return; if ((ready[cur.id] || 0) > clock) return;
    const air = st.mode === 'air'; if (air && !cur.special.air) return;
    ready[cur.id] = clock + cur.special.cd; chain = 0; begin(cur.special, -1, air);
  }
  function advance(dt) {
    const a = act, m = a.move; a.t += dt * (m.rate || 1);
    if (m.at) while (a.k < m.at.length && a.t >= m.at[a.k]) { if (m.kind === 'shot') shoot(m); else AT[m.kind](m, a.k); a.k++; }
    if (m.from !== undefined && a.t > m.from && a.t < m.to) { const k = (a.t - m.from) * 20 | 0; if (k >= a.tick) { a.tick = k + 1; STREAM[m.kind](m, k); } }
    if (m.shock && !a.shocked && a.t >= m.on[0] + .08) { a.shocked = true; const tip = samples()[N - 1], at = V(tip.x, st.base + .06, tip.z); ringAt(at, 0xffb347, m.shock * 1.7, .45, true); ctx.puff(at.x, at.z, 34, 2, .2); st.shake = max(st.shake, .8); boom('boom', { rate: 1.15 });
      for (const b of near(m.shock, PI, at)) if (!a.struck.has(b)) { a.struck.set(b, a.t); land(b, m, V(b.p.x, (b.base || 0) + .9, b.p.z)); } }
  }
  const finish = () => { const a = act; act = null; ended = clock; chain = a.i >= 0 && a.i < 2 ? a.i + 1 : 0; hero.root.rotation.y = 0; if (!a.air) ctx.go('ground', .2); };
  // on the ground he is in his own mode: he steps in to the right distance for the blow, then plants
  custom.weapon = { free: true, step: (dt, inp) => {
    if (!act || !cur) { ctx.go('ground', .2); return P.stand; }
    const a = act, m = a.move; advance(dt);
    let want = 0; const t = a.aim, hitAt = m.on?.[0] ?? m.at?.[0] ?? .2;
    if (t && m.dist && a.t < (m.on?.[1] ?? hitAt) && open(t)) { const dx = t.p.x - st.x, dz = t.p.z - st.z; st.yaw += wrap(atan2(dx, dz) - st.yaw) * (1 - exp(-dt * 22)); want = cl((hypot(dx, dz) - m.dist) * (m.rate || 1) / max(.07, hitAt - a.t), -3, m.travel || 13); }
    const k = 1 - exp(-dt * 20); st.vx += (sin(st.yaw) * want - st.vx) * k; st.vz += (cos(st.yaw) * want - st.vz) * k; st.combat = 3;
    const out = m.pose(a.t);
    if (a.queued && a.t >= m.next && a.i >= 0) { const i = (a.i + 1) % 3; st.from = { ...st.cur }; begin(cur.combo[i], i, false); st.ft = 0; st.fd = .07; st.t = 0; return st.cur; }
    if (a.t >= m.dur || inp?.il > .5 && !a.queued && a.t > m.next + .08) { finish(); return st.cur; }
    return out;
  } };

  function step(dt) {
    clock += dt; if (st.mode !== 'air') airUsed = false;
    // a punch from a click or the game's own queue becomes the weapon's blow while one is held
    if (cur && st.mode === 'fight' && st.kind === 'punch' && !st.done && !busy()) { st.queue = null; attack(); }
    if (act && act.air) { advance(dt); if (act.t > act.move.dur || st.mode !== 'air') { act = null; chain = 0; } }
    for (let i = later.length - 1; i >= 0; i--) if ((later[i].t -= dt) <= 0) later.splice(i, 1)[0].f();
    for (const k in F) F[k].step(dt);
    if (away) { const a = away, m = DEF.shibshib.special; a.t += dt; a.spin += dt * 22;
      if (!a.back) { if (a.b && open(a.b)) { const h = headOf(a.b); a.v.lerp(h.clone().sub(a.p).normalize().multiplyScalar(17), 1 - exp(-dt * 16)); if (h.distanceTo(a.p) < .4) { ringAt(a.p, 0xff5a5a, .9, .3); land(a.b, m, a.p.clone()); a.back = true; a.t = 0; } } a.p.addScaledVector(a.v, dt); if (a.t > .95) { a.back = true; a.t = 0; } }
      else { const to = gripWorld('R', pa); pb.copy(to).sub(a.p); const d = pb.length(), sp = 8 + a.t * 26; if (d < .25 || d < sp * dt || a.t > 2) { off(a.o); away = null; boom('hit', { rate: 2.2, g: .4 }); } else { pb.normalize(); a.p.addScaledVector(pb, sp * dt).addScaledVector(side(), sin(min(1, a.t * 2) * PI) * 3 * dt); a.p.y += sin(min(1, a.t * 2.2) * PI) * 1.6 * dt; } }
      if (away) { a.o.position.copy(a.p); a.o.rotation.set(PI / 2, a.spin, 0, 'YXZ'); } }
    labels();
  }

  // ================= effects =================
  const G = shapes(), std = (o) => new THREE.MeshStandardMaterial(o), gloss = (color, o = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: .18, clearcoat: 1, clearcoatRoughness: .1, ...o });
  const F = {
    grain: makeFlock(S, G.grain, std({ color: 0xf1dfae, roughness: .7 }), 130), lentil: makeFlock(S, G.lens, std({ color: 0x3a210e, roughness: .6 }), 80), chick: makeFlock(S, G.ball, std({ color: 0xd59a48, roughness: .55 }), 50),
    elbow: makeFlock(S, G.elbow, std({ color: 0xf0b44a, roughness: .45 }), 80), tomato: makeFlock(S, G.blob, gloss(0xb01204), 45), molo: makeFlock(S, G.blob, gloss(0x1f5c08), 260),
    crumb: makeFlock(S, G.crumb, std({ color: 0x8a4a12, roughness: .8 }), 90), green: makeFlock(S, G.crumb, std({ color: 0x5c8f16, roughness: .9 }), 40), sesame: makeFlock(S, G.sesame, std({ color: 0xf2d9a0, roughness: .5 }), 90),
    note: makeFlock(S, G.note, std({ color: 0xffffff, emissive: 0x332200, roughness: .4, metalness: .2 }), 60), star: makeFlock(S, G.star, std({ color: 0xffd22e, emissive: 0x7a5200, roughness: .35, metalness: .3 }), 40),
    fluff: makeFlock(S, M.feather.children.find(m => /vane/.test(m.name)).geometry, std({ color: 0xffffff, roughness: .9, side: THREE.DoubleSide }), 60)
  };
  for (const k of ['note', 'fluff']) { F[k].mesh.setColorAt(0, new THREE.Color(1, 1, 1)); }
  // rings of sound and dust
  const ringGeo = new THREE.TorusGeometry(1, .018, 6, 64), rings = Array.from({ length: 10 }, () => { const m = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })); m.visible = false; S.add(m); return { m, t: 9, dur: 1, r: 1 }; });
  let ringN = 0;
  const ringAt = (p, color, r, dur, flat = false) => { const q = rings[ringN++ % rings.length]; q.t = 0; q.r = r; q.dur = dur; q.m.material.color.setHex(color); q.m.position.copy(p); q.m.rotation.set(flat ? -PI / 2 : 0, flat ? 0 : st.yaw, 0); q.m.visible = true; };
  // puddles on the floor
  const puddleGeo = (() => { const g = new THREE.CircleGeometry(1, 40), p = g.attributes.position, r = seeded(5); for (let i = 1; i < p.count - 1; i++) { const k = .7 + .45 * r(); p.setXY(i, p.getX(i) * k, p.getY(i) * k); } p.setXY(p.count - 1, p.getX(1), p.getY(1)); g.rotateX(-PI / 2); g.computeVertexNormals(); return g; })();
  const puddles = Array.from({ length: 6 }, () => { const m = new THREE.Mesh(puddleGeo, gloss(0x1a4d06, { transparent: true, opacity: .9, polygonOffset: true, polygonOffsetFactor: -2 })); m.visible = false; m.receiveShadow = true; S.add(m); return { m, t: 9 }; });
  let pudN = 0;
  const puddle = (x, y, z, r) => { const q = puddles[pudN++ % puddles.length]; q.t = 0; q.r = r; q.m.position.set(x, y + .012 + .002 * (pudN % 3), z); q.m.rotation.y = rnd() * 6; q.m.visible = true; };

  // ---- things that stick to a beaten opponent
  const paint = (geo, hex) => { const g = geo.index ? geo.toNonIndexed() : geo.clone(); g.deleteAttribute('uv'); const c = new THREE.Color(hex), a = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) a.set([c.r, c.g, c.b], i); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
  const on = (geo, ang, y, r, s, roll) => geo.scale(s, s, s).rotateX(rnd() * 3).rotateZ(roll).translate(sin(ang) * r, y, cos(ang) * r);
  // a splat over head and chest, one mesh: y 0 at the crown, radius 1
  const splat = (mix, n) => mergeGeometries(Array.from({ length: n }, (_, i) => { const [geo, hex, s] = mix[i % mix.length], top = i < n * .2, y = top ? rg(-.06, .02) : rg(-.72, -.04), head = y > -.2; return on(paint(geo, hex), rg(-1.5, 1.5) + (rnd() < .25 ? PI : 0), y, (top ? rg(.1, .8) : 1) * (head ? .62 : 1.05), s * rg(.8, 1.4), rg(-3, 3)); }));
  const koshSplat = splat([[G.grain, 0xf4e6bd, 1.4], [G.elbow, 0xf2b84c, 1.25], [G.lens, 0x3b200c, 1.6], [G.grain, 0xf4e6bd, 1.4], [G.ball, 0xd9a050, 1.1], [G.blob, 0xb51405, .75], [G.elbow, 0xf2b84c, 1.2], [G.lens, 0x241406, 1.5]], 150);
  const moloSplat = mergeGeometries([...Array.from({ length: 46 }, () => on(G.blob.clone().scale(1, rg(.5, 1.7), 1), rg(-1.8, 1.8), rg(-.7, 0), rg(.75, 1.02) * .95, rg(.55, 1.25), rg(-.3, .3))), G.blob.clone().scale(3.1, 1.4, 3.1).translate(0, .01, 0)].map(g => { g.deleteAttribute('uv'); return g.index ? g.toNonIndexed() : g; }));
  const crumbSplat = splat([[G.crumb, 0x8a4a12, 1.3], [G.sesame, 0xf2d9a0, 1.6], [G.crumb, 0x5c8f16, .9], [G.sesame, 0xf2d9a0, 1.6]], 70);
  const vmat = std({ vertexColors: true, roughness: .5 }), moloMat = gloss(0x1f5c08), bowlGeo = new THREE.LatheGeometry([[0, .13], [.05, .128], [.1, .11], [.13, .07], [.145, .015], [.17, .008], [.172, 0], [.14, 0], [.128, .06], [.096, .1], [.048, .118], [0, .12]].map(p => new THREE.Vector2(...p)), 36), bowlMat = std({ color: 0xc9ccd1, metalness: .85, roughness: .3, side: THREE.DoubleSide });
  const soleMat = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, map: canvasTex(128, 256, (g, w, h) => { g.fillStyle = 'rgba(214,30,40,.92)'; g.beginPath(); g.ellipse(64, 74, 46, 66, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(64, 190, 36, 54, 0, 0, 7); g.fill(); g.fillRect(30, 90, 66, 90); g.globalCompositeOperation = 'destination-out'; for (let y = 22; y < 236; y += 17) { g.fillRect(0, y, w, 5); } g.font = 'bold 40px sans-serif'; g.fillText('٤٢', 46, 204); }, { repeat: false }) });

  const headOf = b => { b.o.updateMatrixWorld(true); const h = b.body?.bones[2]; if (h) return h.getWorldPosition(V()).add(V(0, .12, 0)); return b.tilt.localToWorld(V(0, 1.78, 0)); };
  const gags = new Map(), held = new WeakMap();
  const drop = b => { const g = gags.get(b); if (!g) return; S.remove(g.anchor, g.above); gags.delete(b); };
  const SAY = { shibshib: ['حاضر يا ماما!', 'Yes, Mama!'], koshari: ['ده من غير دقّة؟!', 'No da’a?!'], flit: ['يا لهوي… ملوخية!', 'Molokhia!'], nabbout: ['الفتوة وصل!', 'The futuwwa is here!'], mizmar: ['فرحنا يا جدعان!', 'Wedding time!'], anbouba: ['ودني يا اسطى!', 'My ears!'], duster: ['هههه… كفاية!', 'Stop, stop!'] };
  function gag(b, kind, dur, say = true) {
    drop(b); const anchor = new THREE.Group(), above = new THREE.Group(); S.add(anchor, above); const headW = headOf(b), hy = b.tilt.worldToLocal(headW.clone()).y + .06, wide = b.type === 'crusher' ? 1.55 : 1;
    const g = { kind, t: 0, dur, anchor, above, hy, wide, bowl: null, say: null, stars: [] };
    const add = m => { anchor.add(m); return m; };
    if (kind === 'koshari' || kind === 'flit') { const m = add(new THREE.Mesh(kind === 'koshari' ? koshSplat : moloSplat, kind === 'flit' ? moloMat : vmat)); m.position.y = hy; m.scale.set(.17 * wide, .7, .17 * wide); m.castShadow = true; }
    if (kind === 'koshari' && say) { g.bowl = add(new THREE.Mesh(bowlGeo, bowlMat)); g.bowl.castShadow = true; g.bowl.scale.setScalar(1.15 * wide ** .5); }
    if (kind === 'shibshib') { const m = add(new THREE.Mesh(new THREE.PlaneGeometry(.13, .25), soleMat)); m.position.set(.01, hy - .12, .15 * wide); m.rotation.z = .35; m.renderOrder = 3; }
    if (kind === 'shibshib' || kind === 'nabbout' || kind === 'anbouba' || kind === 'mizmar-dizzy') for (let i = 0; i < 5; i++) { const s = new THREE.Mesh(G.star, F.star.mesh.material); above.add(s); g.stars.push(s); }
    if (say) { g.say = bubble(...SAY[kind.split('-')[0]]); above.add(g.say); }
    gags.set(b, g); return g;
  }
  const SKIP = ['gone', 'down', 'rising', 'dead', 'broken', 'held', 'parked'];
  const open = b => !b.held && !b.broken && (b.down || 0) >= 0 && b.born > .5 && !SKIP.includes(b.state) && !(b.down > 0);
  const near = (r, arc = PI, at = null) => crew.bots.filter(b => { if (!open(b)) return false; const x = at ? at.x : st.x, z = at ? at.z : st.z, dx = b.p.x - x, dz = b.p.z - z, d = hypot(dx, dz); if (d > r || abs((b.base || 0) - st.base) > 1.6) return false; return d < .8 || abs(wrap(atan2(dx, dz) - st.yaw)) <= arc; });
  // ---- drawn after the opponents have been posed, so a gag can bend them
  const nowT = { v: 0 };
  function draw(dt) {
    nowT.v += dt;
    for (const q of rings) if (q.m.visible) { q.t += dt; const k = q.t / q.dur; if (k >= 1) { q.m.visible = false; continue; } q.m.scale.setScalar(.1 + q.r * (1 - (1 - k) ** 2)); q.m.material.opacity = .7 * (1 - k) ** 1.5; }
    for (const q of puddles) if (q.m.visible) { q.t += dt; if (q.t > 6) { q.m.visible = false; continue; } q.m.scale.setScalar(q.r * ss(0, .5, q.t) * (1 - ss(4.5, 6, q.t)) + .001); }
    for (const [b, g] of gags) {
      g.t += dt; const t = g.t, k = 1 - ss(g.dur - .4, g.dur, t);
      if (t >= g.dur || b.broken || b.state === 'gone' || b.state === 'parked') { drop(b); continue; }
      const up = !SKIP.includes(b.state) && !b.held && (b.state === undefined || b.state === 'hurt' || b.state === 'stunned'), T = b.tilt, B = b.body?.bones;
      const arms = (ul, ur, fl = 0, fr = 0) => { if (!B) return; B[3].quaternion.setFromEuler(new THREE.Euler(...ul)); B[5].quaternion.setFromEuler(new THREE.Euler(...ur)); B[4].quaternion.setFromEuler(new THREE.Euler(fl, 0, 0)); B[6].quaternion.setFromEuler(new THREE.Euler(fr, 0, 0)); };
      if (up) {
        if (g.kind === 'shibshib') { T.rotation.y += TAU * 2 * ss(0, .55, t); const s = ss(.5, .9, t) * k; T.rotation.x += .32 * s; if (s > .3) { arms([-.45, 0, -.15], [-.45, 0, .15], -.5, -.5); if (B) B[2].quaternion.multiply(E(.4 * s, sin(t * 4) * .12, 0)); } }
        else if (g.kind === 'koshari') { const w = sin(t * 9); arms([-1.4 + .3 * w, 0, .25], [-1.4 - .3 * w, 0, -.25], -.3, -.3); T.rotation.z += .16 * sin(t * 6) * k; T.rotation.x += .1 * sin(t * 4.3) * k; T.rotation.y += .5 * sin(t * 2.1) * k; }
        else if (g.kind === 'nabbout' || g.kind === 'mizmar-dizzy') { T.rotation.z += .16 * sin(t * 6) * k; T.rotation.x += .14 * cos(t * 6) * k; arms([-.2, 0, .55], [-.2, 0, -.55], -.5, -.5); }
        else if (g.kind === 'mizmar') { const w = sin(t * 11), w2 = sin(t * 5.5); b.o.position.y += abs(w) * .14 * k; T.rotation.z += .24 * w2 * k; T.rotation.y += (.6 * w2 + TAU * ss(1.8, 2.5, t)) * k; T.position.x += .09 * w2 * k; arms([-.2, 0, 2.3 + .5 * w], [-.2, 0, -2.3 + .5 * w], -.6 - .5 * w2, -.6 + .5 * w2); if (B) { B[7].quaternion.setFromEuler(new THREE.Euler(-.5 * max(0, w) * k, 0, .1)); B[10].quaternion.setFromEuler(new THREE.Euler(-.5 * max(0, -w) * k, 0, -.1)); } }
        else if (g.kind === 'anbouba') { const sh = (1 - ss(0, g.dur, t)); T.position.x += sin(t * 93) * .035 * sh; T.position.z += cos(t * 81) * .03 * sh; T.rotation.z += sin(t * 57) * .07 * sh + .12 * sin(t * 4) * k; arms([-.3, 0, 1.9], [-.3, 0, -1.9], -2.2, -2.2); }
        else if (g.kind === 'duster') { const w = sin(t * 24); T.rotation.x += (.45 + .1 * w) * k; T.rotation.z += .2 * sin(t * 7) * k; b.o.position.y += abs(sin(t * 12)) * .06 * k; arms([-.7 - .2 * w, 0, -.2], [-.7 + .2 * w, 0, .2], -1.7, -1.7); }
      }
      T.updateWorldMatrix(true, false); T.matrixWorld.decompose(g.anchor.position, g.anchor.quaternion, g.anchor.scale);
      if (g.bowl) { const fall = cl(t / .4); g.bowl.position.set(0, g.hy - .08 + (1 - fall * fall) * 1.3 + abs(sin((t - .4) * 14)) * .07 * exp(-max(0, t - .4) * 6) * (t > .4), 0); g.bowl.rotation.set((1 - fall) * 5 + .12 * sin(t * 6) * k, 0, .1 * sin(t * 5)); }
      const h = headOf(b); g.above.position.copy(h);
      g.stars.forEach((s, i) => { const a = t * 5 + i / g.stars.length * TAU; s.position.set(cos(a) * .27, .14 + .03 * sin(a * 2), sin(a) * .27); s.rotation.set(0, t * 7 + i, t * 3); s.scale.setScalar(k); });
      if (!g.say) continue; const pop = ss(.15, .32, t) * k * (1 + .15 * sin(PI * cl((t - .25) / .25))), far = cl(cam.position.distanceTo(h) / 6, .3, 1.6); g.say.position.set(0, .3 + .025 * sin(t * 3), 0); g.say.scale.set(.95 * pop * far, .475 * pop * far, 1);
    }
  }

  // ---- the bar: V shows the special and its cooldown, the Punch button shows what J now does
  const button = ctx.button('weapon', 'V', 'Special', down => { if (down) special(); }), punchB = document.querySelector('#bar [data-act=punch]'), punchText = punchB?.lastChild?.textContent;
  let shown = null;
  function labels() {
    if (!button) return; const left = cur ? Math.ceil((ready[cur.id] || 0) - clock) : 0, text = cur ? cur.special.name + (left > 0 ? ' · ' + left + ' s' : '') : '';
    if (text === shown) return; shown = text; button.style.display = cur ? '' : 'none'; button.lastChild.textContent = text; button.style.opacity = left > 0 ? .5 : 1; button.setAttribute('aria-disabled', left > 0);
    if (punchB?.lastChild) punchB.lastChild.textContent = cur ? 'Weapon combo' : punchText;
  }
  labels();
  function key(code, down) {
    if (!cur) return false;
    if (code === 'KeyV') { if (!can()) return false; if (down) special(); return true; }
    if (code === 'KeyJ') { if (!can()) return false; if (down) attack(); return true; }
    if (down && act && (code === 'Space' || code === 'KeyF' || code === 'KeyK' || code === 'KeyH')) cancel();
    return false;
  }
  // a click during a combo asks for the next blow; the dodge (answered by another feature before this one) breaks off a swing
  let press = null; const el = R.domElement;
  el.addEventListener('pointerdown', e => { press = e.pointerType === 'mouse' && e.button === 0 ? [e.clientX, e.clientY, performance.now()] : null; });
  el.addEventListener('pointerup', e => { if (cur && st.mode === 'weapon' && press && performance.now() - press[2] < 260 && hypot(e.clientX - press[0], e.clientY - press[1]) < 6) attack(); press = null; });
  addEventListener('keydown', e => { if (e.code === 'KeyL' && act && st.mode === 'weapon') cancel(); }, true);
  document.querySelector('#bar [data-mod=dodge]')?.addEventListener('pointerdown', () => { if (act) cancel(); }, true);
  function reset() { act = null; chain = 0; hero.root.rotation.y = 0; if (away) { off(away.o); away = null; } later.length = 0; for (const k in ready) delete ready[k]; for (const b of [...gags.keys()]) drop(b); for (const k in F) F[k].reset(); for (const q of rings) q.m.visible = false; for (const q of puddles) q.m.visible = false; labels(); }

  // ---- for the shop's shelves: standing on y = 0, centred
  const model = id => { const o = BUILD[id](); o.scale.setScalar(DEF[id].scale); if (id === 'anbouba') { const w = wrapG(M.wrench.clone()); w.position.set(.2, -.34, 0); w.rotation.z = -.2; const all = wrapG(o, w); return stood(all); } return stood(o); };
  const stood = o => { o.updateMatrixWorld(true); const bb = new THREE.Box3().setFromObject(o), c = bb.getCenter(V()), g = new THREE.Group(); o.position.x -= c.x; o.position.z -= c.z; o.position.y -= bb.min.y; g.add(o); return g; };

  // shaders and textures to the graphics chip now, not on first use
  const warm = new THREE.Group(); for (const w of WEAPONS) warm.add(BUILD[w.id]()); warm.add(new THREE.Mesh(koshSplat, vmat), new THREE.Mesh(moloSplat, moloMat), new THREE.Mesh(bowlGeo, bowlMat), new THREE.Mesh(G.star, soleMat), bubble('!', '!'));
  // the effects too (they sit in the scene, empty or hidden): their shaders must not be built in the middle of a fight
  try { await R.compileAsync(warm, cam, S); for (const m of [...Object.values(F).map(f => f.mesh), rings[0].m, puddles[0].m]) await R.compileAsync(m, cam, S); } catch {}

  return {
    items: WEAPONS.map(w => ({ id: w.id, slot: 'weapon', en: w.en, ar: w.ar, blurb: w.blurb, price: w.price, stats: w.stats, model: () => model(w.id) })),
    equip, unequip: () => unequip(), equipped, attack, special, info: () => ({ act: act?.t ?? -1, i: act?.i ?? null, away: !!away, gags: [...gags.values()].map(g => g.kind), cd: cur ? Math.max(0, (ready[cur.id] || 0) - clock) : 0 }), step, after, draw, key, reset, gags
  };
}
