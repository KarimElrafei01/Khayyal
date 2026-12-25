// Posing: a pose is a few numbers (hips, lean, twist, hand and foot targets); two-bone reach places the limbs.
import * as THREE from 'three';
import { SPEC } from './body.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), E = new THREE.Euler(), M = new THREE.Matrix4(), { min, max, sin, cos, PI, sqrt, abs } = Math;
const eul = (q, x, y, z) => q.setFromEuler(E.set(x, y, z, 'YXZ'));
export const P = o => ({ hip: .9, hz: 0, hx: 0, lean: .1, tw: 0, roll: 0, hp: 0, hy: 0, la: [.25, 1.05, .2], ra: [-.25, 1.05, .2], lf: [.13, 0, .05], rf: [-.13, 0, -.05], lp: 0, rp: 0, out: .6, ...o });
export const mix = (a, b, t) => { const o = {}; for (const k in a) { const x = a[k], y = b[k]; o[k] = x.length ? [x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t] : x + (y - x) * t; } return o; };
export const POSES = {
  darter: {
    idle: P({ hip: .92, lean: .06, la: [.30, .92, .08], ra: [-.30, .92, .08], lf: [.14, 0, .02], rf: [-.14, 0, -.02] }),
    guard: P({ hip: .84, lean: .28, hp: -.2, la: [.20, 1.14, .34], ra: [-.24, 1.04, .24], lf: [.15, 0, .16], rf: [-.16, 0, -.18] }),
    wind: P({ hip: .70, lean: .50, hz: -.08, tw: -.55, hp: -.45, la: [.20, 1.02, .38], ra: [-.40, 1.10, -.34], lf: [.17, 0, .24], rf: [-.19, 0, -.34], out: 1 }),
    hit: P({ hip: .78, lean: .40, hz: .26, tw: .60, hp: -.3, la: [.40, .98, -.14], ra: [-.02, 1.28, .92], lf: [.16, 0, .52], rf: [-.16, 0, -.28] }),
    open: P({ hip: .72, lean: .68, hz: .1, hp: .15, la: [.26, .52, .42], ra: [-.22, .46, .50], lf: [.17, 0, .30], rf: [-.17, 0, -.24] })
  },
  crusher: {
    idle: P({ hip: .88, lean: .12, la: [.62, .78, .10], ra: [-.62, .78, .10], lf: [.24, 0, .02], rf: [-.24, 0, -.02] }),
    guard: P({ hip: .80, lean: .26, hp: -.18, la: [.55, .98, .46], ra: [-.60, .86, .30], lf: [.27, 0, .16], rf: [-.29, 0, -.18], out: 1 }),
    wind: P({ hip: .90, lean: -.32, hz: -.08, hp: -.1, la: [.24, 2.38, -.04], ra: [-.24, 2.38, -.04], lf: [.30, 0, .20], rf: [-.30, 0, -.20], out: 1.4 }),
    hit: P({ hip: .56, lean: .92, hz: .30, hp: -.6, la: [.22, .28, 1.14], ra: [-.22, .28, 1.14], lf: [.34, 0, .34], rf: [-.34, 0, -.30], out: 1 }),
    open: P({ hip: .54, lean: .86, hz: .26, hp: .35, la: [.34, .22, 1.04], ra: [-.34, .22, 1.04], lf: [.34, 0, .34], rf: [-.34, 0, -.30], out: 1 }),
    wind2: P({ hip: .78, lean: .12, tw: -1.05, hp: -.1, la: [.30, 1.18, .55], ra: [-.95, 1.42, -.40], lf: [.28, 0, .28], rf: [-.32, 0, -.30], out: 1 }),
    hit2: P({ hip: .74, lean: .36, tw: .85, hz: .15, la: [.72, .95, -.30], ra: [.22, 1.24, 1.05], lf: [.30, 0, .36], rf: [-.30, 0, -.26], out: 1.2 })
  },
  lobber: {
    idle: P({ hip: .92, lean: .04, la: [.34, .93, .08], ra: [-.34, .93, .08], lf: [.14, 0, .02], rf: [-.14, 0, -.02] }),
    guard: P({ hip: .88, lean: .10, la: [.30, 1.12, .30], ra: [-.32, 1.22, .22], lf: [.16, 0, .16], rf: [-.17, 0, -.14] }),
    wind: P({ hip: .84, lean: -.20, hz: -.08, tw: -.90, hp: -.1, hy: .7, la: [.14, 1.40, .62], ra: [-.46, 1.78, -.46], lf: [.18, 0, .30], rf: [-.20, 0, -.30], out: 1 }),
    hit: P({ hip: .80, lean: .42, hz: .20, tw: .70, hy: -.4, hp: -.2, la: [.42, .96, -.22], ra: [-.02, 1.24, .82], lf: [.17, 0, .42], rf: [-.18, 0, -.30] }),
    open: P({ hip: .82, lean: .45, hp: .1, la: [.30, .86, .28], ra: [.10, .70, .50], lf: [.17, 0, .30], rf: [-.18, 0, -.24] })
  }
};
// shared reactions, scaled from each type's idle stance
for (const t in POSES) { const p = POSES[t], k = t === 'crusher' ? 1.7 : 1, S = SPEC[t];
  p.hurt = P({ ...p.guard, hip: p.guard.hip - .06, lean: -.34, hp: -.35, tw: .25, la: [.46 * k, 1.25, .02], ra: [-.50 * k, 1.12, -.12], lf: [.17 * k, 0, .10], rf: [-.18 * k, 0, -.34] });
  p.limp = P({ hip: S.hipH - .02, lean: -.06, hp: -.25, hy: .5, la: [.55 * k, 1.38, -.04], ra: [-.62 * k, 1.02, .08], lf: [.22 * k, 0, .10], rf: [-.20 * k, .04, -.04], out: 1 });
  p.rise = P({ hip: S.hipH * .55, lean: .75, hp: -.4, la: [.34 * k, .30, .48], ra: [-.34 * k, .55, .30], lf: [.18 * k, 0, .26], rf: [-.18 * k, 0, -.20] });
  p.stun = P({ hip: S.hipH * .66, lean: .34, hp: .55, roll: .10, hy: .3, la: [.46 * k, .42, .26], ra: [-.46 * k, .36, .20], lf: [.20 * k, 0, .28], rf: [-.20 * k, 0, -.34] });
  p.held = P({ hip: S.hipH, lean: .05, hp: .2, la: [.50 * k, 1.20, .28], ra: [-.50 * k, 1.20, .28], lf: [.15 * k, .10, .14], rf: [-.15 * k, .14, -.02] }); }

const qP = Q(), qC = Q(), qT = Q(), a = V(), b = V(), c = V(), d = V(), pole = V(), fwd = V(), X = V(), Y = V(), Z = V();
// place a segment hanging from `from` toward `to`, its front turned to `f`
const seg = (bone, from, to, f) => { bone.position.copy(from); Y.subVectors(from, to).normalize(); Z.copy(f).addScaledVector(Y, -f.dot(Y)); if (Z.lengthSq() < 1e-6) Z.set(0, 0, 1).addScaledVector(Y, -Y.z); Z.normalize(); X.crossVectors(Y, Z); bone.quaternion.setFromRotationMatrix(M.makeBasis(X, Y, Z)); };
const mid = V(), dir = V(), end = V();
function reach(root, target, l1, l2, pl) { dir.subVectors(target, root); let L = dir.length() || 1e-4; dir.divideScalar(L); L = min(l1 + l2 - .004, max(abs(l1 - l2) + .03, L)); end.copy(root).addScaledVector(dir, L); const x = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = sqrt(max(0, l1 * l1 - x * x)); Z.copy(pl).addScaledVector(dir, -pl.dot(dir)).normalize(); mid.copy(root).addScaledVector(dir, x).addScaledVector(Z, h); }
const R = V(), T = V(), m2 = V(), e2 = V();
export function apply(bones, type, p) {
  const S = SPEC[type], [pel, chest, head, uaL, faL, uaR, faR, thL, shL, ftL, thR, shR, ftR] = bones;
  eul(qP, p.lean * .25, p.tw * .35, p.roll * .5); pel.position.set(p.hx, p.hip, p.hz); pel.quaternion.copy(qP);
  eul(qC, p.lean, p.tw, p.roll); chest.position.set(0, S.spine, -.01).applyQuaternion(qP).add(pel.position); chest.quaternion.copy(qC);
  head.position.set(0, S.neck, 0).applyQuaternion(qC).add(chest.position); head.quaternion.copy(qC).multiply(eul(qT, p.hp - p.lean * .55, p.hy - p.tw * .5, -p.roll * .5));
  for (const [s, ua, fa, tg] of [[1, uaL, faL, p.la], [-1, uaR, faR, p.ra]]) { R.set(s * S.sh[0], S.sh[1], 0).applyQuaternion(qC).add(chest.position); T.set(tg[0], tg[1], tg[2]); pole.set(s * p.out, -.35, -.8).applyQuaternion(qC); reach(R, T, S.upper, S.fore, pole); m2.copy(mid); e2.copy(end); fwd.set(0, 0, 1).applyQuaternion(qC); seg(ua, R, m2, fwd); seg(fa, m2, e2, fwd); }
  for (const [s, th, sh, ft, tg, pitch] of [[1, thL, shL, ftL, p.lf, p.lp], [-1, thR, shR, ftR, p.rf, p.rp]]) { R.set(s * S.hipW, -.02, 0).applyQuaternion(qP).add(pel.position); T.set(tg[0], tg[1] + S.ankle, tg[2]); pole.set(s * .14, 0, 1); reach(R, T, S.thigh, S.shin, pole); m2.copy(mid); e2.copy(end); fwd.set(s * .12, 0, 1); seg(th, R, m2, fwd); seg(sh, m2, e2, fwd); ft.position.copy(e2); ft.quaternion.setFromEuler(E.set(pitch, s * .12, 0, 'YXZ')); }
}
// feet for a walking or running step: planted feet move back exactly as fast as the machine moves (mx,mz = direction in its own frame)
export function walk(p, type, ph, v, mx, mz) {
  const S = SPEC[type], run = min(1, max(0, (v - 2) / 2.5)), stride = min(1.05, .30 + v * .17), duty = .62 - .22 * run, w = min(1, v * 2.2), o = { ...p, lf: [...p.lf], rf: [...p.rf] };
  for (const [k, off, x] of [['lf', 0, 1], ['rf', .5, -1]]) { const u = (ph + off) % 1; let z, y = 0, pitch = 0; if (u < duty) { z = .5 - u / duty; pitch = z < -.25 ? (-.25 - z) * 1.4 : 0; } else { const q = (u - duty) / (1 - duty); z = -.5 + q * q * (3 - 2 * q); y = sin(PI * q) * (.09 + .17 * run); pitch = (1 - q) * .55 - .15 * q; }
    const t = o[k]; t[0] += (x * S.hipW * 1.15 + mx * z * stride - t[0]) * w; t[1] += y * w; t[2] += (mz * z * stride - t[2]) * w; o[k === 'lf' ? 'lp' : 'rp'] = pitch * w * mz; }
  const bob = cos(ph * PI * 4); o.hip -= (.025 + .03 * run) * w + bob * (.012 + .02 * run) * w; o.lean += run * .14 * mz * w; o.roll += sin(ph * PI * 2) * .035 * w; o.tw += sin(ph * PI * 2) * (.07 + .08 * run) * w;
  o.la = [o.la[0], o.la[1], o.la[2] - cos(ph * PI * 2) * .14 * run * mz]; o.ra = [o.ra[0], o.ra[1], o.ra[2] + cos(ph * PI * 2) * .14 * run * mz];
  return { p: o, rate: v * duty / stride };
}
