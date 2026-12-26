// The twelve pieces: Mamluk, Roman, Pharaonic chariot horse and the kitchen cavalry. build(bag, fit, parts) puts one on the rest pose.
// Sources looked at: Mamluk steel shaffron (metmuseum.org, worldhistory.org/image/13783), Vindolanda leather chamfrons and Ribchester
// eye guards (britishmuseum.org, nms.ac.uk), Dura-Europos scale trapper, Tutankhamun's chariot horses with plumes and feather housings.
import * as THREE from 'three';
const V = THREE.Vector3, PI = Math.PI, UP = new V(0, 1, 0);

// Sculta's +Z-is-outward pieces come out of glTF lying down; this stands them up again
const zc = new Map(), zup = part => { let z = zc.get(part); if (!z) zc.set(part, z = part.map(q => ({ mat: q.mat, geo: q.geo.clone().rotateX(PI / 2) }))); return z; };
const at = (F, pos, rot = [0, 0, 0], s = 1) => new THREE.Matrix4().compose(pos, new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot, 'YXZ')), new V(...(Array.isArray(s) ? s : [s, s, s])));
// a piece sitting on a chart: z out of the surface, y towards `up`
const sit = (bag, F, part, ch, a, b, { lift = .03, s = 1, up, tilt = 0, spin = 0, mats, shadow } = {}) => { const q = ch.at(a, b), u = up || (Math.abs(q.n.y) > .85 ? new V(0, 0, 1) : UP), M = { metal: 'gild', ...mats }, m = F.frame(q.p.clone().addScaledVector(q.n, lift), q.n.clone().addScaledVector(u, tilt), u, s / F.scale); if (spin) m.multiply(new THREE.Matrix4().makeRotationZ(spin)); bag.rigid(part, m, q.w, { mats: M, shadow }); return q; };
const point = (ch, a, b, lift) => { const s = ch.at(a, b); s.q = s.p.clone().addScaledVector(s.n, lift); return s; };
const line = (ch, n, fa, fb, lift) => Array.from({ length: n }, (_, k) => { const t = k / (n - 1); return point(ch, fa(t), fb(t), lift); });
const tassel = (bag, F, P, s, mats) => bag.rigid(P.tassel, at(F, s.q.clone().addScaledVector(s.n, .012), [0, 0, 0], s2(F, 1)), s.w, { mats: { metal: 'gild', ...mats }, shadow: false });
function s2(F, s) { return s / F.scale; }

// ---- the body cloth over barrel and quarters, with piping and a tasselled hem
const zOf = a => .62 - 1.42 * a, aOf = z => (.62 - z) / 1.42, TH = b => (b - .5) * 5, bOf = th => .5 + th / 5;
const hemTh = a => { const z = zOf(a), end = Math.max(0, Math.min(1, (z - .18) / .22)) + Math.max(0, Math.min(1, (-.34 - z) / .2)); return 2.22 - .34 * Math.min(1, end); };
function caparison(bag, F, P, mat, { from = .09, to = 1, trim = 'gold', tassels = 'threadRed', scallop = .07, gap = .115, extra = 0 } = {}) {
  const ch = F.charts.barrel(), sad = (a, th) => Math.abs(zOf(a) - F.sz) < .28 && Math.abs(th) < .8;
  const hem = a => hemTh(a) + scallop * Math.abs(Math.sin(a * 38));
  const S = bag.drape(ch, mat, { a: [from, to], b: a => [bOf(-hem(a)), bOf(hem(a))], na: 58, nb: 46, lift: (a, b) => (sad(a, TH(b)) ? .0205 : .024 + extra) });
  const na = 58, nb = 46, row = (i) => Array.from({ length: nb }, (_, j) => S[i * nb + j]), col = j => Array.from({ length: na }, (_, i) => S[i * nb + j]);
  for (const e of [col(0), col(nb - 1), row(0), row(na - 1)]) bag.cord(e, .0085, trim, { seg: 6 });
  if (tassels) for (const side of [-1, 1]) { const n = Math.floor((to - from) * 1.42 / gap); for (let k = 0; k <= n; k++) { const a = from + (to - from) * k / n, s = point(ch, a, bOf(side * (hemTh(a) + scallop * Math.abs(Math.sin(a * 38)))), .024); tassel(bag, F, P, s, { thread: tassels, metal: trim === 'gold' ? 'gild' : trim }); } }
}
// rows of small plates: rows stacked round the flank, each running along the body
function plates(bag, F, part, { z = [.5, -.8], th = [.0, 2.05], pz = .052, pa = .046, s = 1.45, lift = .033, mats, keep = () => true, chart, both = true, shadow = false }) {
  const ch = chart || F.charts.barrel(), Z = zz => aOf(zz);
  for (const side of both ? [-1, 1] : [1]) {
    const a0 = Z(z[0]), a1 = Z(z[1]), rows = [];
    const mid = (a0 + a1) / 2; let arc = 0, prev = ch.at(mid, bOf(side * th[0])).p; rows.push(th[0]);
    for (let t = th[0] + .02; t <= th[1]; t += .02) { const p = ch.at(mid, bOf(side * t)).p; arc += p.distanceTo(prev); prev = p; if (arc >= pa) { rows.push(t); arc = 0; } }
    rows.forEach((t, r) => { const len = Math.abs(z[0] - z[1]), n = Math.max(1, Math.round(len / pz)); for (let k = 0; k < n; k++) { const zz = z[0] - (k + .5 + (r & 1) * .5) * len / n; if (zz < z[1] || !keep(zz, t)) continue; sit(bag, F, zup(part), ch, Z(zz), bOf(side * t), { lift: lift + (r & 1) * .0012, s, tilt: .16, mats, shadow }); } });
  }
}
const clearOfRider = F => (z, th) => !(th < .8 && z > F.sz - .27 && z < F.sz + .29) && !(Math.abs(z - (F.sz + .09)) < .048);
// lamellae or scales across the chest, on a backing
function peytral(bag, F, part, { rows = 4, a0 = .30, a1 = .80, pw = .032, s = 1.15, mats, back = 'leather', trim = 'gold', half = 1.78 } = {}) {
  const ch = F.charts.chest(), B = ph => .5 + ph / 4;
  const S = bag.drape(ch, back, { a: [a0 - .09, a1 + .12], b: [B(-half - .06), B(half + .06)], na: 14, nb: 42, lift: () => .030 });
  for (const e of [S.slice(0, 42), S.slice(-42)]) bag.cord(e, .0095, trim, { seg: 7 });
  for (let r = 0; r < rows; r++) { const a = a0 + (a1 - a0) * r / Math.max(1, rows - 1); let arc = 0, prev = ch.at(a, B(-half)).p, odd = r & 1; if (odd) arc = -pw / 2; for (let ph = -half; ph <= half; ph += .01) { const p = ch.at(a, B(ph)).p; arc += p.distanceTo(prev); prev = p; if (arc >= pw) { arc -= pw; sit(bag, F, zup(part), ch, a, B(ph), { lift: .0375 - r * .0008, s, tilt: .14, up: UP, mats, shadow: false }); } } }
}
// overlapping lames down the neck
function crinet(bag, F, mat, trim, { bands = 6, half = 1.85, lift = .019 } = {}) {
  const ch = F.charts.neck(), B = th => .5 + th / 5.2;
  for (let k = 0; k < bands; k++) { const a = .10 + .80 * k / bands, S = bag.drape(ch, mat, { a: [a, a + .80 / bands + .025], b: [B(-half), B(half)], na: 5, nb: 36, lift: (aa) => lift + .006 * (aa - a) / (.8 / bands) }); const low = S.slice(-36); bag.cord(low, .0052, trim, { seg: 6 }); bag.cord(Array.from({ length: 5 }, (_, i) => S[i * 36]), .0045, trim); bag.cord(Array.from({ length: 5 }, (_, i) => S[i * 36 + 35]), .0045, trim); }
}
const medals = (bag, F, P, list, mats, s = 1.1) => { for (const [chart, a, b, k = 1, lift = .044] of list) for (const side of [b, 1 - b]) sit(bag, F, zup(P.rosette), F.charts[chart](), a, side, { lift, s: s * k, mats }); };

// ---- face plates: the panel's eye line is stretched onto the horse's eyes, the tip onto the nose
function faceMap(F, len, eyeY, eyeX) {
  const ch = F.charts.face(), e = F.eye(1); let best = 1e9, ya = 0, xa = 0;
  for (let i = 0; i <= 60; i++) for (let j = 30; j <= 60; j++) { const d = ch.at(i / 60, j / 60).p.distanceTo(e); if (d < best) { best = d; [ya, xa] = ch.coords(i / 60, j / 60); } }
  const end = ch.len - .012, top = .022, kx = Math.max(.75, Math.min(1.35, xa / eyeX));
  return (x, y) => [y < eyeY ? top + (ya - top) * y / eyeY : ya + (end - ya) * (y - eyeY) / (len - eyeY), x * kx];
}
const poll = F => point(F.charts.face(), .03, .5, .016);
function plumes(bag, F, P, s, list, mats) {
  const base = s.q.clone().add(new V(0, -.004, .01));
  bag.rigid(P.socket, at(F, base, [.22, 0, 0], s2(F, .9)), s.w, { mats: { metal: 'gild', ...mats } });
  for (const [dx, lean, len, mat, fwd = 0] of list) bag.rigid(P.feather, at(F, base.clone().add(new V(dx * .02, .055, .012 + fwd * .012)), [-.12 + fwd * .25, 0, -lean], [s2(F, len), s2(F, len), s2(F, len)]), s.w, { mats: { plume: mat, quill: 'quill' }, shadow: false, uvOf: p => [.5 + p.x / .19, p.y / .40] });
}
const cheeks = (bag, F, P, mats, { a = .2, th = 1.45, s = .7, hang = 'threadRed' } = {}) => { const ch = F.charts.face(); for (const side of [-1, 1]) { const b = .5 + side * th / 4.4; sit(bag, F, zup(P.rosette), ch, a, b, { lift: .026, s, mats }); if (hang) tassel(bag, F, P, point(ch, a + .08, b, .022), { thread: hang, metal: 'gild' }); } };

// ---- legs
const LEGS = ['FL', 'FR', 'BL', 'BR'], legA = y => (.60 - y) / .50;
const greaveMap = (ch, top, bot, len, kx) => { const [y0] = ch.coords(legA(top), .5), [y1] = ch.coords(legA(bot), .5); return (x, y) => [y0 + (y1 - y0) * (y + .02) / len, x * kx]; };
const legBand = (bag, F, k, ya, yb, mat, lift, trim) => { const S = bag.drape(F.charts.leg(k), mat, { a: [legA(ya), legA(yb)], b: [.012, .988], na: 5, nb: 30, lift: () => lift }); if (trim) { bag.cord(S.slice(0, 30), .0055, trim, { seg: 7 }); bag.cord(S.slice(-30), .0055, trim, { seg: 7 }); } };

const metalTo = (m, g = m) => ({ metal: m, gild: g });
export const SETS = [
  // ================= Mamluk
  { id: 'horsehead-mamluk', slot: 'horsehead', price: 220, en: "Sultan's shaffron", ar: 'وش الحصان المملوكي', blurb: 'Fluted steel face plate with a gilt sun medallion and three red plumes, the way the sultan’s cavalry rode out of the Citadel.',
    build(bag, F, P) { bag.wrap(P['chanfron-mamluk'], F.charts.face(), { map: faceMap(F, .56, .15, .112), lift: .018 }); plumes(bag, F, P, poll(F), [[-1, -.42, .82, 'plumeRed'], [0, 0, 1, 'plumeRed', 1], [1, .42, .82, 'plumeRed']]); cheeks(bag, F, P, { gem: 'gem' }); } },
  { id: 'horsebody-mamluk', slot: 'horsebody', price: 420, en: 'Citadel barding', ar: 'كسوة القلعة', blurb: 'Gilt-edged steel lamellae, crimson velvet with the cup blazon, and a neck of sliding steel lames.',
    build(bag, F, P) { caparison(bag, F, P, 'cloth_mamluk', {}); peytral(bag, F, P.lamella, { s: 1.15 });
      plates(bag, F, P.lamella, { z: [-.42, -.79], th: [.55, 1.85], pz: .033, pa: .058, s: 1.15, lift: .034 });
      crinet(bag, F, 'mail', 'gild', { bands: 6 }); medals(bag, F, P, [['barrel', aOf(.34), bOf(-1.35), 1.15, .046], ['barrel', aOf(-.60), bOf(-.55), .9, .046]], {}, 1.15);
      const c = F.charts.chest(); sit(bag, F, zup(P.rosette), c, .52, .5, { lift: .052, s: 1.6, up: UP }); tassel(bag, F, P, point(c, .70, .5, .052), { thread: 'threadRed', metal: 'gild' }); } },
  { id: 'horselegs-mamluk', slot: 'horselegs', price: 160, en: 'Gilt greaves', ar: 'سيقان مدهبة', blurb: 'Steel shin plates with a gilt spine and mail at the knee.',
    build(bag, F, P) { for (const k of LEGS) { const ch = F.charts.leg(k); legBand(bag, F, k, .56, .47, 'mail', .008, 'gild'); bag.wrap(P.greave, ch, { map: greaveMap(ch, .49, .20, .285, 1.22), lift: .009 }); } } },

  // ================= Roman
  { id: 'horsehead-roman', slot: 'horsehead', price: 190, en: 'Ala chamfron', ar: 'قناع الفارس الروماني', blurb: 'Studded leather face guard with pierced bronze domes over the eyes: he can see out, arrows cannot get in.',
    build(bag, F, P) { bag.wrap(P['chanfron-roman'], F.charts.face(), { map: faceMap(F, .535, .165, .106), lift: .018 });
      for (const s of [-1, 1]) { const q = F.charts.face().at(.42, .5 + s * .2); const n = F.eyeN(s); bag.rigid(zup(P.eyeguard), F.frame(F.eye(s).clone().addScaledVector(n, .016), n, UP, s2(F, .86)), q.w, {}); }
      plumes(bag, F, P, poll(F), [[-1, -.2, .5, 'plumeRed'], [0, 0, .62, 'plumeRed', 1], [1, .2, .5, 'plumeRed'], [-.5, -.1, .56, 'plumeRed', -1], [.5, .1, .56, 'plumeRed', -1]], { metal: 'bronzeB' }); cheeks(bag, F, P, metalTo('bronzeB'), { hang: null }); } },
  { id: 'horsebody-roman', slot: 'horsebody', price: 380, en: 'Scale trapper (squamata)', ar: 'درع القشور الروماني', blurb: 'Some seven hundred bronze scales laced over red wool, with silvered rows and campaign medals on the chest.',
    build(bag, F, P) { caparison(bag, F, P, 'cloth_roman', { from: .02, trim: 'leather', tassels: null, scallop: .03 });
      plates(bag, F, P.scale, { z: [.50, -.78], th: [.06, 1.86], pz: .050, pa: .046, s: 1.42, lift: .032, keep: clearOfRider(F), mats: metalTo('bronze') });
      peytral(bag, F, P.scale, { rows: 5, a0: .22, a1: .74, pw: .048, s: 1.35, mats: metalTo('bronze'), trim: 'trim' });
      const n = F.charts.neck(), B = th => .5 + th / 5.2; bag.drape(n, 'leather', { a: [.12, .92], b: [B(-1.9), B(1.9)], na: 18, nb: 36, lift: () => .016 });
      for (let r = 0; r < 9; r++) for (let k = -8; k <= 8; k++) { const th = (k + (r & 1) * .5) * .22; if (Math.abs(th) > 1.82) continue; sit(bag, F, zup(P.scale), n, .15 + r * .087, B(th), { lift: .021, s: 1.25, up: n.at(.15 + r * .087, B(th)).ta.negate(), tilt: .16, mats: metalTo('bronze'), shadow: false }); }
      medals(bag, F, P, [['chest', .80, .5 - .55 / 4, .9, .05], ['barrel', aOf(.36), bOf(-1.5), 1, .05], ['barrel', aOf(-.62), bOf(-1.4), 1, .05]], metalTo('steel', 'steel'), 1.1);
      const c = F.charts.chest(); sit(bag, F, zup(P.rosette), c, .80, .5, { lift: .052, s: 1.5, up: UP, mats: metalTo('bronzeB') });
      for (let k = -15; k <= 15; k++) { const b = .5 + k * .0265; bag.drape(c, 'strap', { a: [.87, 1.06], b: [b - .0105, b + .0105], na: 4, nb: 2, lift: a => .030 + (a - .87) * .06, shadow: false }); const e = point(c, 1.06, b, .043); tassel(bag, F, P, e, { thread: 'bronze', metal: 'bronzeB' }); } } },
  { id: 'horselegs-roman', slot: 'horselegs', price: 130, en: 'Bronze leg plates', ar: 'سيقان برونز', blurb: 'Hammered bronze strapped on with leather, polished for the triumph.',
    build(bag, F, P) { for (const k of LEGS) { const ch = F.charts.leg(k); bag.wrap(P.greave, ch, { map: greaveMap(ch, .50, .21, .285, 1.2), lift: .009, mats: { metal: 'bronze', gild: 'bronzeB', strap: 'strap' } }); legBand(bag, F, k, .53, .50, 'strap', .011); legBand(bag, F, k, .205, .175, 'strap', .011, 'bronzeB'); } } },

  // ================= Pharaonic
  { id: 'horsehead-pharaoh', slot: 'horsehead', price: 240, en: 'Chariot plumes', ar: 'ريش عربة الفرعون', blurb: 'Gold frontlet with the cobra and a fan of ostrich plumes, fresh from the royal stables at Thebes.',
    build(bag, F, P) { const ch = F.charts.face(); bag.wrap(P['crown-pharaoh'], ch, { map: (x, y) => [.02 + y * (ch.len - .08) / .37, x], lift: .019 });
      plumes(bag, F, P, poll(F), [[-1.6, -.62, .85, 'plumeWhite'], [-.8, -.31, 1.05, 'plumeWhite'], [0, 0, 1.18, 'plumeWhite'], [.8, .31, 1.05, 'plumeWhite'], [1.6, .62, .85, 'plumeWhite'], [-.9, -.45, .52, 'plumeBlue', 1], [0, 0, .62, 'plumeRed', 1], [.9, .45, .52, 'plumeBlue', 1]], {});
      cheeks(bag, F, P, { gem: 'lapis' }, { s: .85, hang: 'threadBlue' });
      for (const [a, m] of [[.13, 'lapis'], [.165, 'gild'], [.74, 'gild'], [.775, 'carnelian']]) bag.cord(line(ch, 34, () => a, t => .5 + (t - .5) * .78, .016), .0075, m); } },
  { id: 'horsebody-pharaoh', slot: 'horsebody', price: 400, en: "Pharaoh's feather housing", ar: 'كسوة ريش الفرعون', blurb: 'Feather-work housing in lapis, turquoise and carnelian with a broad bead collar.',
    build(bag, F, P) { caparison(bag, F, P, 'cloth_pharaoh', { tassels: 'threadBlue', scallop: .05, gap: .1 });
      const c = F.charts.chest(), B = ph => .5 + ph / 4, H = 1.95; bag.drape(c, 'gild', { a: [.10, .66], b: [B(-H), B(H)], na: 16, nb: 46, lift: () => .030 });
      ['lapis', 'turquoise', 'carnelian', 'gild', 'lapis', 'turquoise', 'carnelian'].forEach((m, r) => bag.cord(line(c, 121, () => .13 + r * .08, t => B(-H + 2 * H * t), .035), .0135, m, { seg: 6, bead: true }));
      for (let k = -13; k <= 13; k++) tassel(bag, F, P, point(c, .66, B(k * .14), .034), { thread: k & 1 ? 'threadBlue' : 'threadRed', metal: 'gild' });
      sit(bag, F, zup(P.rosette), c, .40, .5, { lift: .052, s: 1.55, up: UP, mats: { gem: 'carnelian' } });
      const n = F.charts.neck(); for (const [a, m] of [[.62, 'gild'], [.69, 'lapis'], [.76, 'turquoise'], [.83, 'gild']]) bag.cord(line(n, 77, () => a, t => .5 + (t - .5) * .74, .018), .012, m, { seg: 6, bead: true });
      medals(bag, F, P, [['barrel', aOf(.34), bOf(-1.3), 1, .034], ['barrel', aOf(-.58), bOf(-1.0), 1.15, .032]], { gem: 'turquoise' }, 1.2); } },
  { id: 'horselegs-pharaoh', slot: 'horselegs', price: 150, en: 'Lotus anklets', ar: 'خلاخيل اللوتس', blurb: 'Gold bands with a lotus frieze above and below each cannon.',
    build(bag, F, P) { for (const k of LEGS) { const ch = F.charts.leg(k); for (const y of [.50, .255]) { const [y0] = ch.coords(legA(y), .5); bag.wrap(P.anklet, ch, { map: (x, yy) => [y0 + yy, x * 1.42], lift: .007 }); } for (const y of [.392, .372]) legBand(bag, F, k, y, y - .009, y > .38 ? 'lapis' : 'carnelian', .006, 'gild'); } } },

  // ================= the kitchen cavalry
  { id: 'horsehead-kitchen', slot: 'horsehead', price: 90, en: 'Grandma’s best pot', ar: 'حلة تيتة الكبيرة', blurb: 'Dented aluminium pot, a feather duster for a plume, two shibshibs for cheek guards. Molokhia not included (some is).',
    build(bag, F, P) { const top = poll(F), ch = F.charts.face(), c = new V(.004, 1.958, 1.14), k = s2(F, 1.12);
      const M = at(F, c, [.36, 0, -.08], [k * 1.05, k * 1.2, k * 1.05]);
      const dent = p => { for (const [x, y, z, r, d] of [[.13, .08, .05, .06, .022], [-.06, .14, -.07, .05, .018], [-.12, .05, .07, .04, .014]]) { const t = Math.hypot(p.x - x, p.y - y, p.z - z) / r; if (t < 1) { const f = 1 - d / .14 * (1 - t * t); p.x *= f; p.z *= f; if (p.y > .12) p.y -= d * (1 - t * t); } } };
      bag.rigid(P.pot, M, top.w, { bend: dent });
      const DM = M.clone().multiply(at(F, new V(.01, .145, .02), [.25, 0, -.18], .95));
      bag.rigid(P.duster.filter(q => q.mat === 'handle'), DM, top.w, { mats: { handle: 'redHandle' }, shadow: false });
      for (let i = 0; i < 26; i++) { const tier = i < 12 ? 0 : i < 21 ? 1 : 2, turn = i * 2.4, lean = [1.25, .7, .2][tier], mat = ['duPink', 'duYellow', 'duGreen'][tier];
        bag.rigid(P.feather, DM.clone().multiply(at(F, new V(0, .125 + tier * .012, 0), [lean, turn, 0], [.62, .48, .48])), top.w, { mats: { plume: mat, quill: 'quill' }, shadow: false, uvOf: p => [.5 + p.x / .19, p.y / .40] }); }
      bag.rigid(P.ladle, M.clone().multiply(at(F, new V(-.165, .075, -.01), [-.55, 0, .5], .95)), top.w, { mats: { handle: 'redHandle' } });
      for (const s of [-1, 1]) sit(bag, F, zup(P.slipper), ch, .34, .5 + s * 1.62 / 4.4, { lift: .022, s: .82, up: new V(0, .8, -.6), spin: s * .12, mats: { rubber_blue: 'blue', rubber_white: 'white' } });
      sit(bag, F, zup(P.lid), ch, .40, .5, { lift: .016, s: .72, up: new V(0, .5, -.86) });
      for (const s of [-1, 1]) bag.cord(line(ch, 24, t => .07 + .33 * t, t => .5 + s * (.20 + .26 * t), .024), .006, 'rope', { seg: 6 });
      bag.cord(line(ch, 40, () => .24, t => .5 + (t - .5) * .84, .017), .007, 'rope'); bag.cord(line(ch, 40, () => .70, t => .5 + (t - .5) * .84, .017), .007, 'rope'); } },
  { id: 'horsebody-kitchen', slot: 'horsebody', price: 140, en: 'Sofreh and pot lids', ar: 'مشمع السفرة وأغطية الحلل', blurb: 'The kitchen oilcloth, every lid in the house, and slippers hung out to deter the enemy.',
    build(bag, F, P) { caparison(bag, F, P, 'cloth_sofreh', { trim: 'rope', tassels: 'threadBlue', scallop: .02, gap: .2 });
      const ch = F.charts.barrel(); let n = 0;
      for (const side of [-1, 1]) for (const [z, th, s] of [[.40, .92, 1], [.30, 1.55, .9], [.46, 1.62, .72], [-.36, .62, .85], [-.60, .68, 1.05], [-.73, 1.05, .9], [-.74, 1.55, .85], [-.33, 1.92, .62]]) sit(bag, F, zup(P.lid), ch, aOf(z), bOf(side * th), { lift: .034 + (n++ % 3) * .004, s, tilt: .06 });
      const c = F.charts.chest(), B = ph => .5 + ph / 4, sag = t => .40 + .17 * Math.abs(Math.sin(t * PI * 3));
      bag.cord(line(c, 70, sag, t => B(-1.75 + 3.5 * t), .046), .010, 'rope', { seg: 7, shadow: true });
      for (const [ph, s, a] of [[-1.17, .72, .70], [0, .9, .72], [1.17, .72, .70]]) { sit(bag, F, zup(P.slipper), c, a, B(ph), { lift: .056, s, up: new V(0, -1, 0), mats: ph ? { rubber_blue: 'pink', rubber_white: 'white' } : { rubber_blue: 'green', rubber_white: 'white' } }); }
      for (const ph of [-.58, .58]) sit(bag, F, zup(P.lid), c, .52, B(ph), { lift: .05, s: .9, up: UP });
      crinet(bag, F, 'linen', 'rope', { bands: 3, half: 1.7, lift: .017 }); } },
  { id: 'horselegs-kitchen', slot: 'horselegs', price: 60, en: 'Stovepipe shin guards', ar: 'بواري البوتاجاز', blurb: 'Cut from the old stove pipe and tied on with washing line. The peg is structural.',
    build(bag, F, P) { for (const k of LEGS) { const ch = F.charts.leg(k); bag.wrap(P.stovepipe, ch, { map: greaveMap(ch, .50, .22, .24, 1.35), lift: .008 }); } } },
];
