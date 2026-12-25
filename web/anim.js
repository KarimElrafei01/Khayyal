// Khayyal's motion. A pose is a flat set of numbers (hip height, spine, limb directions, foot placement), so any two poses can be blended.
// x values on limbs are mirrored: positive means away from the body. +z is forward.
import * as THREE from 'three';
const { sin, cos, PI, min, max, abs, sqrt, hypot } = Math, TAU = PI * 2;
export const cl = (x, a = 0, b = 1) => min(b, max(a, x)), mix = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion();
const limb = { fx: .13, fz: 0, fl: 0, fp: 0, fy: .16, kx: .12, ky: 0, kz: 1, ux: .27, uy: -1, uz: -.05, lx: .14, ly: -1, lz: .24, c: .45, ik: 0, tx: 0, ty: 0, tz: 0, ey: .5 };
export const base = () => { const p = { h: .985, hx: 0, hz: 0, pp: 0, py: 0, pr: 0, sp: 0, sy: 0, sr: 0, np: 0, ny: 0, nr: 0 }; for (const s of 'LR') for (const k in limb) p[s + k] = limb[k]; return p; };
export const pose = (o, from = base()) => { const p = { ...from }; for (const k in o) { if (k in p) p[k] = o[k]; else if ('L' + k in p) p['L' + k] = p['R' + k] = o[k]; else throw new Error('unknown pose key ' + k); } return p; };
export const blend = (a, b, t) => { const o = {}; for (const k in a) o[k] = mix(a[k], b[k], t); return o; };

export function makeRig(hero) {
  const { bone, root } = hero, rest = n => bone[n].userData.rest, spine = ['spine05', 'spine04', 'spine03', 'spine02', 'spine01'], neck = ['neck01', 'neck02', 'neck03', 'head'], side = {};
  for (const [s, k] of [['L', 1], ['R', -1]]) {
    const r = n => rest(n + '.' + s), d = (a, b) => r(b).clone().sub(r(a)), f = d('foot', 'toe2-1'), flat = hypot(f.x, f.z), F0 = Q().setFromUnitVectors(f.clone().normalize(), V(0, f.y, flat).normalize());
    const ax = d('finger5-1', 'finger2-1').normalize(), idx = ax.clone(), fd = d('finger3-1', 'finger3-2').normalize(), palm = d('finger3-1', 'finger1-3'); palm.addScaledVector(ax, -palm.dot(ax)); palm.addScaledVector(fd, -palm.dot(fd)); if (ax.clone().cross(fd).dot(palm) < 0) ax.negate();
    side[s] = { k, F0, ball: flat, ax, tax: idx.clone().cross(palm).normalize(), wr: Q().setFromUnitVectors(d('wrist', 'finger3-1').normalize(), d('lowerarm01', 'wrist').normalize()), thigh: d('upperleg01', 'lowerleg01'), shin: d('lowerleg01', 'foot'), up: d('upperarm01', 'lowerarm01'), low: d('lowerarm01', 'wrist'), hip: r('upperleg01').clone().sub(rest('root')), ankleY: r('foot').y };
  }
  const leg = side.L.thigh.length() + side.L.shin.length(), H0 = side.L.ankleY + leg * .995, hipDrop = side.L.hip.y;
  const G = {}, setG = (n, q) => { G[n] = q; const b = bone[n], p = b.parent && b.parent.isBone ? G[b.parent.name] : null; b.quaternion.copy(p ? p.clone().invert().multiply(q) : q); }, follow = n => { G[n] = (G[bone[n].parent.name] || Q()).clone().multiply(bone[n].quaternion); };
  const eul = (x, y, z) => Q().setFromEuler(new THREE.Euler(x, y, z, 'YXZ')), order = []; root.traverse(o => o.isBone && order.push(o.name));
  const arc = (q, from, dir) => q.clone().multiply(Q().setFromUnitVectors(from.clone().normalize(), dir.clone().applyQuaternion(q.clone().invert()).normalize()));
  // two-bone reach: returns the directions of the upper and lower bone
  const reach = (a, t, l1, l2, pole) => { const d = t.clone().sub(a), L = cl(d.length(), abs(l1 - l2) + .02, (l1 + l2) * .9985), u = d.normalize(), p = pole.clone().addScaledVector(u, -pole.dot(u)).normalize(), c = (l1 * l1 + L * L - l2 * l2) / (2 * l1 * L), k = u.clone().multiplyScalar(c * l1).addScaledVector(p, sqrt(max(0, 1 - c * c)) * l1); return [k.clone().normalize(), u.multiplyScalar(L).sub(k).normalize()]; };
  const pos = n => { const c = []; let b = bone[n]; while (b && b.isBone) { c.push(b); b = b.parent; } const p = V(); let g = Q(); for (const o of c.reverse()) { p.add(o.position.clone().applyQuaternion(g)); g = G[o.name]; } return p; };
  function apply(p) {
    const hipQ = eul(p.pp, p.py, p.pr); bone.root.position.set(p.hx, p.h * H0 - hipDrop, p.hz); setG('root', hipQ);
    let g = hipQ; const st = eul(p.sp / 5, p.sy / 5, p.sr / 5); for (const n of spine) { g = g.clone().multiply(st); setG(n, g); } const chest = g, nt = eul(p.np / 4, p.ny / 4, p.nr / 4); for (const n of neck) { g = g.clone().multiply(nt); setG(n, g); }
    for (const s of 'LR') { const S = side[s], k = S.k, v = n => p[s + n];
      follow('pelvis.' + s); const pitch = v('fp'), fy = v('fy') * k, fq = eul(0, fy, 0).multiply(eul(pitch, 0, 0)), piv = V(0, -S.ankleY + .012, pitch > 0 ? S.ball : -.055), ank = V(v('fx') * k, S.ankleY + v('fl'), v('fz')).add(piv.clone().applyQuaternion(eul(0, fy, 0))).sub(piv.clone().applyQuaternion(fq));
      const hj = bone.root.position.clone().add(S.hip.clone().applyQuaternion(hipQ)), [td, sd] = reach(hj, ank, S.thigh.length(), S.shin.length(), V(v('kx') * k, v('ky'), v('kz')));
      const tq = arc(hipQ, S.thigh, td); setG('upperleg01.' + s, tq); follow('upperleg02.' + s); setG('lowerleg01.' + s, arc(tq, S.shin, sd)); follow('lowerleg02.' + s); setG('foot.' + s, fq.clone().multiply(S.F0)); bone['toe2-1.' + s].quaternion.copy(eul(-max(0, pitch) * .75, 0, 0)); follow('toe2-1.' + s);
      // arms: the collar bone helps when the arm goes up
      const ud = V(v('ux') * k, v('uy'), v('uz')).normalize(), ld = V(v('lx') * k, v('ly'), v('lz')).normalize(); bone['clavicle.' + s].quaternion.copy(eul(0, 0, k * .42 * ss(-.35, 1, ud.y))); follow('clavicle.' + s); follow('shoulder01.' + s);
      let uw = ud.applyQuaternion(chest), lw = ld.applyQuaternion(chest); if (v('ik') > .001) { const [a, b] = reach(pos('upperarm01.' + s), V(v('tx') * k, v('ty'), v('tz')), S.up.length(), S.low.length(), V(k * .8, v('ey'), -.6)); uw.lerp(a, v('ik')).normalize(); lw.lerp(b, v('ik')).normalize(); }
      const uq = arc(chest, S.up, uw); setG('upperarm01.' + s, uq); follow('upperarm02.' + s); setG('lowerarm01.' + s, arc(uq, S.low, lw)); follow('lowerarm02.' + s); bone['wrist.' + s].quaternion.identity().slerp(S.wr, ss(.6, 1, v('c'))); follow('wrist.' + s);
      const c = v('c'); for (let i = 2; i <= 5; i++) [1.35, 1.6, 1.0].forEach((a, m) => bone[`finger${i}-${m + 1}.${s}`].quaternion.setFromAxisAngle(S.ax, a * cl(c + (i - 2) * .05 * (1 - c)))); const fist = ss(.6, 1, c); [.7, .35, .3].forEach((a, m) => bone[`finger1-${m + 1}.${s}`].quaternion.setFromAxisAngle(S.tax, a * fist).multiply(Q().setFromAxisAngle(S.ax, [.15, .45, .6][m] * c))); }
  }
  return { apply, H0, leg, side };
}

// ---- poses
export const P = {
  stand: pose({ Lfx: .15, Rfx: .15, Lfz: .05, Rfz: -.05, sp: -.03, np: .02 }),
  crouch: pose({ h: .72, pp: .42, sp: .30, np: -.45, fx: .15, ux: .35, uy: -.75, uz: -.75, lx: .1, ly: -1, lz: -.15, c: .8 }),
  rise: pose({ h: 1.0, pp: -.05, sp: -.10, np: -.05, Lfz: .20, Lfl: .34, Lfp: .5, Rfz: -.16, Rfl: .02, Rfp: 1.0, Lux: .35, Luy: .75, Luz: .55, Llx: -.1, Lly: 1, Llz: .35, Rux: .55, Ruy: -.7, Ruz: -.35, Rlx: .25, Rly: -.8, Rlz: .35, c: .75 }),
  tuck: pose({ h: 1.0, pp: .35, sp: .75, np: .35, fz: .22, fl: .50, fp: .5, ux: .3, uy: -.55, uz: .85, lx: -.25, ly: -.75, lz: .55, c: .8 }),
  fall: pose({ h: 1.0, pp: .12, sp: .10, np: .15, Lfz: .26, Lfl: .30, Lfp: .15, Rfz: -.28, Rfl: .20, Rfp: .9, ux: .85, uy: .30, uz: -.05, lx: .55, ly: .45, lz: .45, c: .5 }),
  dive: pose({ h: 1.0, pp: .30, sp: .22, np: -.35, Lfz: .30, Lfl: .42, Lfp: .1, Rfz: -.34, Rfl: .30, Rfp: 1.0, Lux: .9, Luy: .25, Luz: -.55, Llx: .7, Lly: .35, Llz: -.35, Rux: .5, Ruy: .75, Ruz: .1, Rlx: -.1, Rly: .8, Rlz: .55, c: .85 }),
  knee: pose({ h: .455, pp: .62, py: .10, sp: .50, sy: .16, np: -.15, Lfx: .20, Lfz: .30, Lfl: 0, Lfp: 0, Lkx: .35, Rfx: .12, Rfz: -.44, Rfp: 1.05, Rky: -1, Rkz: .55, Rkx: .1, Rik: 1, Rtx: .27, Rty: .125, Rtz: .46, Rc: 1, Lux: .85, Luy: .20, Luz: -.75, Llx: .75, Lly: .30, Llz: -.70, Lc: .15 })
};
P.kneeUp = { ...P.knee, np: -.85, sp: .42, h: .465 };

// ---- walk and run: one phase, speed decides stride, cadence and style. Planted feet move back exactly as fast as he moves forward.
export const cadence = v => v < 2.1 ? .80 + .55 * v / 2.1 : mix(1.35, 2.12, cl((v - 2.1) / 5.9));
export function gait(ph, v) {
  const w = ss(2.4, 6, v), f = cadence(v), s = mix(.59, .235, w), a = v * s / (2 * f), p = base(), amt = cl(v / 1.2), C = cos(TAU * ph), mid = cos(2 * TAU * (ph - s / 2));
  for (const [S, o] of [['L', 0], ['R', .5]]) { const q = (ph + o) % 1; let z, l = 0, t; const cz = mix(.02, -.02, w);
    if (q < s) { const u = q / s; z = a - 2 * a * u; t = -.32 * (1 - w * .75) * (1 - ss(0, .16, u)) + mix(.72, .85, w) * ss(mix(.58, .42, w), 1, u); }
    else { const u = (q - s) / (1 - s), m = -2 * a * (1 - s) / s, u2 = u * u, u3 = u2 * u; z = -a * (2 * u3 - 3 * u2 + 1) + a * (3 * u2 - 2 * u3) + m * (u3 - 2 * u2 + u) + m * (u3 - u2); l = mix(.055, .30, w) * sin(PI * u ** mix(.9, .75, w)) + mix(.015, .05, w) * sin(PI * u); t = mix(mix(.72, .85, w), mix(-.32, -.08, w), ss(.12, .92, u)) + mix(0, .45, w) * sin(PI * cl(u * 1.5)); }
    p[S + 'fz'] = z + cz; p[S + 'fl'] = l * amt; p[S + 'fp'] = t * amt; p[S + 'fx'] = mix(.105, .07, w); p[S + 'fy'] = mix(.12, .04, w);
    const an = (S === 'L' ? -1 : 1) * C * mix(.42, .88, w) * amt - .10 * w, b = mix(.32 + .14 * sin(an), 1.55 + .25 * sin(an), w); p[S + 'ux'] = mix(.27, .30, w); p[S + 'uy'] = -cos(an); p[S + 'uz'] = sin(an); p[S + 'lx'] = mix(.12, -.16, w); p[S + 'ly'] = -cos(an + b); p[S + 'lz'] = sin(an + b); p[S + 'c'] = mix(.45, .9, w); }
  p.h = mix(.968, .915, w) + mid * mix(.012, -.030, w) * amt; p.pp = mix(.03, .17, w) * amt; p.sp = mix(.02, .16, w); p.py = -C * mix(.09, .16, w) * amt; p.sy = C * mix(.17, .38, w) * amt; p.pr = -sin(TAU * (ph - s / 2 + .25)) * mix(.030, .045, w) * amt; p.sr = -p.pr * 1.3; p.np = -(p.pp + p.sp) * .75; p.ny = -(p.py + p.sy); p.hx = sin(TAU * (ph - s / 2 + .25)) * mix(.022, .010, w) * amt; return p;
}
