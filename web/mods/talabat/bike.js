// The delivery motorbike, in the shape of the 150 cc commuter bikes that carry food round Cairo (long flat seat, 17 inch alloy wheels,
// twin rear shocks, upright bars, a rack behind) with an insulated box lettered in plain type. Made here in code; +z forward, y up,
// origin on the road half way between the wheels. Parts that move are their own groups; everything else is merged by material.
import * as THREE from 'three';
import { mergeGeometries } from '/node_modules/three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from '/node_modules/three/examples/jsm/geometries/RoundedBoxGeometry.js';
const { sin, cos, PI, abs, pow, sign } = Math;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const ORANGE = 0xff5a00;
export const DIM = { r: .292, front: .66, rear: -.63, seat: .80, peg: [.2, .315, .06], grip: [.335, 1.045, .34], head: V(0, .90, .43) };

export function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
// woven nylon, for a bump map
export function fabric() { const t = canvasTex(128, 128, g => { g.fillStyle = '#808080'; g.fillRect(0, 0, 128, 128); for (let y = 0; y < 128; y += 4) for (let x = 0; x < 128; x += 4) { g.fillStyle = (x + y) % 8 ? '#a8a8a8' : '#585858'; g.fillRect(x, y, 3, 3); } }); t.colorSpace = THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(5, 5); return t; }
// the name in plain lettering, on orange fabric with a weave, stitching and a silver reflective band
export const boxArt = (w = 512, h = 512, band = true) => canvasTex(w, h, g => {
  g.fillStyle = '#ff5a00'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < w * h / 60; i++) { g.fillStyle = i % 2 ? 'rgba(255,255,255,.07)' : 'rgba(60,10,0,.09)'; g.fillRect(Math.random() * w, Math.random() * h, 3, 2); }
  g.strokeStyle = 'rgba(70,20,0,.45)'; g.lineWidth = 3; g.setLineDash([9, 6]); g.strokeRect(14, 14, w - 28, h - 28); g.setLineDash([]);
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.direction = 'rtl'; g.font = `800 ${h * .27}px "Cairo","Geeza Pro","Segoe UI",sans-serif`; g.fillText('طلبات', w / 2, h * .36);
  g.direction = 'ltr'; g.font = `800 ${h * .17}px "Segoe UI",system-ui,sans-serif`; g.fillText('talabat', w / 2, h * .62);
  if (band) { const gr = g.createLinearGradient(0, h * .8, 0, h * .87); gr.addColorStop(0, '#8d9298'); gr.addColorStop(.5, '#f2f5f7'); gr.addColorStop(1, '#8d9298'); g.fillStyle = gr; g.fillRect(14, h * .8, w - 28, h * .07); }
});

// a skin over a row of cross sections [z, y centre, half width, half height, squareness]; squareness 2 = round, more = boxier
function loft(secs, n = 20) {
  const pos = [], uv = [], idx = [];
  secs.forEach(([z, y, w, h, q = 2.4], r) => { for (let a = 0; a <= n; a++) { const t = a / n * PI * 2, c = cos(t), s = sin(t); pos.push(w * sign(c) * pow(abs(c), 2 / q), y + h * sign(s) * pow(abs(s), 2 / q), z); uv.push(a / n, r / (secs.length - 1)); } });
  for (let r = 0; r < secs.length - 1; r++) for (let a = 0; a < n; a++) { const i = r * (n + 1) + a, j = i + n + 1; idx.push(i, i + 1, j, i + 1, j + 1, j); }
  for (const [r, flip] of [[0, false], [secs.length - 1, true]]) { const c = pos.length / 3; pos.push(0, secs[r][1], secs[r][0]); uv.push(.5, .5); for (let a = 0; a < n; a++) { const i = r * (n + 1) + a; flip ? idx.push(c, i, i + 1) : idx.push(c, i + 1, i); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  if (secs[0][0] > secs[secs.length - 1][0]) g.index.array.reverse();
  g.computeVertexNormals(); return g;
}
// a mudguard: a shallow curved strip round a wheel, from angle a0 to a1 (0 = forward, 90 = up)
function guard(cz, cy, rad, half, a0, a1, lip = .035) {
  const pos = [], uv = [], idx = [], n = 26, m = 8;
  for (let i = 0; i <= n; i++) { const a = (a0 + (a1 - a0) * i / n) * PI / 180, end = 1 - pow(abs(i / n * 2 - 1), 6) * .35;
    for (let j = 0; j <= m; j++) { const u = j / m * 2 - 1, r = rad + (1 - u * u) * .022 - pow(abs(u), 4) * lip; pos.push(u * half * end, cy + sin(a) * r, cz + cos(a) * r); uv.push(j / m, i / n); } }
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j, b = a + m + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const tube = (pts, r, seg = 16, rs = 8) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V(...p)), false, 'catmullrom', .2), seg, r, rs);
function rod(a, b, r0, r1 = r0, n = 12) { const A = V(...a), B = V(...b), d = B.clone().sub(A), g = new THREE.CylinderGeometry(r1, r0, d.length(), n); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize())); return g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); }
const box = (w, h, d, x, y, z, r = .01, rx = 0, ry = 0, rz = 0) => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.01, h / 2.01, d / 2.01)).rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z);
const disc = (r, w, x, y, z, n = 24) => new THREE.CylinderGeometry(r, r, w, n).rotateZ(PI / 2).translate(x, y, z);
function spring(a, b, r, turns, wire) { const A = V(...a), d = V(...b).sub(A), u = d.clone().normalize(), s = V(1, 0, 0), t = V().crossVectors(u, s), pts = [];
  for (let i = 0; i <= turns * 10; i++) { const k = i / (turns * 10), an = k * turns * PI * 2; pts.push(A.clone().addScaledVector(d, k).addScaledVector(s, cos(an) * r).addScaledVector(t, sin(an) * r)); }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), turns * 14, wire, 5); }

export function makeMats() {
  const S = o => new THREE.MeshStandardMaterial(o);
  return {
    paint: new THREE.MeshPhysicalMaterial({ color: 0x15161a, roughness: .32, metalness: .35, clearcoat: 1, clearcoatRoughness: .08, side: THREE.DoubleSide }),
    orange: new THREE.MeshPhysicalMaterial({ color: ORANGE, roughness: .36, metalness: .05, clearcoat: 1, clearcoatRoughness: .1, side: THREE.DoubleSide }),
    plastic: S({ color: 0x121214, roughness: .62, metalness: .05, side: THREE.DoubleSide }),
    rubber: S({ color: 0x0b0b0c, roughness: .93, metalness: 0 }),
    seat: S({ color: 0x17130f, roughness: .72, metalness: 0 }),
    chrome: S({ color: 0xd4d8dc, roughness: .16, metalness: 1 }),
    metal: S({ color: 0x74777c, roughness: .42, metalness: .85 }),
    engine: S({ color: 0x35373b, roughness: .48, metalness: .75 }),
    lamp: S({ color: 0xfff6dc, roughness: .1, metalness: .2, emissive: 0xffe9b0, emissiveIntensity: .7 }),
    tail: S({ color: 0x6a0a06, roughness: .18, metalness: .1, emissive: 0xff1c08, emissiveIntensity: .25 }),
    amber: S({ color: 0xb05a00, roughness: .2, metalness: .1, emissive: 0xff8a00, emissiveIntensity: .12 }),
    reflect: S({ color: 0xdfe4e8, roughness: .22, metalness: .8, emissive: 0x3a3f44, emissiveIntensity: .5 }),
  };
}
// collect parts by material, then one mesh for each material
function pack(mats) {
  const by = new Map();
  return { add(m, ...gs) { let l = by.get(m); if (!l) by.set(m, l = []); for (let g of gs) { if (g.index) g = g.toNonIndexed(); if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(g.attributes.position.count * 2, 2)); g.clearGroups(); l.push(g); } },
    both(m, f) { this.add(m, f(1), f(-1)); },
    into(group, shadow = true) { for (const [m, l] of by) { const mesh = new THREE.Mesh(mergeGeometries(l, false), mats[m]); mesh.name = 'tb-' + m; mesh.castShadow = shadow; mesh.receiveShadow = true; group.add(mesh); } return group; } };
}
function wheel(mats, rear) {
  const P = pack(mats), R = DIM.r, t = rear ? .058 : .046;
  P.add('rubber', new THREE.TorusGeometry(R - t, t, 14, 56).rotateY(PI / 2));
  for (let i = 0; i < 44; i++) for (const s of [-1, 1]) P.add('rubber', box(t * .9, .012, .022, s * t * .45, R - .004, 0, .003, 0, s * .5, 0).rotateX(i / 44 * PI * 2 + (s > 0 ? .07 : 0)));
  for (const s of [-1, 1]) { P.add('metal', new THREE.TorusGeometry(R - t * 1.75, .009, 8, 48).rotateY(PI / 2).translate(s * .028, 0, 0)); P.add('orange', new THREE.TorusGeometry(R - t * 2.05, .0045, 6, 48).rotateY(PI / 2).translate(s * .031, 0, 0)); }
  P.add('engine', new THREE.CylinderGeometry(R - t * 1.8, R - t * 1.8, .05, 40, 1, true).rotateZ(PI / 2));
  P.add('engine', disc(.052, rear ? .15 : .11, 0, 0, 0, 20)); P.add('chrome', disc(.018, rear ? .23 : .2, 0, 0, 0, 10));
  for (let i = 0; i < 6; i++) for (const d of [-.11, .11]) { const a = i / 6 * PI * 2; P.add('metal', rod([0, cos(a) * .045, sin(a) * .045], [0, cos(a + d) * (R - t * 1.8), sin(a + d) * (R - t * 1.8)], .012, .009, 6)); }
  P.add('engine', disc(.095, .02, rear ? -.075 : .062, 0, 0, 28)); P.add('chrome', disc(.05, .024, rear ? -.075 : .062, 0, 0, 20));
  if (rear) { P.add('metal', disc(.085, .008, .092, 0, 0, 30)); for (let i = 0; i < 24; i++) { const a = i / 24 * PI * 2; P.add('metal', box(.008, .014, .012, .092, cos(a) * .09, sin(a) * .09, .002, a)); } }
  return P.into(new THREE.Group());
}

export function makeBike() {
  const mats = makeMats(), root = new THREE.Group(); root.name = 'talabat-bike';
  const lean = new THREE.Group(), body = new THREE.Group(); root.add(lean); lean.add(body);
  const { r, front, rear, head } = DIM, B = pack(mats);
  // ---- frame
  B.add('plastic', tube([[0, .93, .42], [0, .78, .18], [0, .72, -.1], [0, .73, -.55], [0, .76, -.86]], .024, 30));
  B.add('plastic', tube([[0, .88, .42], [0, .55, .33], [0, .26, .16], [0, .26, -.16], [0, .42, -.28]], .022, 30));
  B.both('plastic', s => tube([[s * .03, .72, -.06], [s * .11, .71, -.3], [s * .12, .76, -.82]], .016));
  B.both('plastic', s => tube([[s * .06, .45, -.2], [s * .11, .73, -.42]], .014, 6));
  B.add('metal', rod([0, .83, .445], [0, .97, .39], .035));
  // ---- engine: crankcase, finned upright cylinder, head, covers, carburettor
  B.add('engine', loft([[-.2, .36, .07, .09], [-.13, .36, .11, .125], [.02, .355, .115, .13], [.13, .35, .095, .1], [.18, .345, .05, .06]], 24));
  for (let i = 0; i < 9; i++) { const k = i / 8; B.add('engine', box(.2 - k * .03, .011, .19 - k * .03, 0, .47 + i * .024, .065 + i * .007, .004, .28)); }
  B.add('engine', rod([0, .45, .058], [0, .68, .125], .06)); B.add('metal', box(.13, .055, .13, 0, .695, .13, .02, .28));
  B.both('chrome', s => disc(.092, .03, s * .122, .355, -.04)); B.both('metal', s => disc(.05, .034, s * .128, .355, -.04)); B.add('chrome', disc(.05, .03, .12, .35, .1));
  B.add('metal', rod([0, .6, .0], [0, .6, -.11], .032)); B.add('plastic', box(.09, .09, .12, 0, .6, -.17, .03)); B.add('metal', tube([[.07, .66, .13], [.09, .68, .03], [.02, .62, -.02]], .012, 10));
  // exhaust with a heat shield, on his right (-x)
  B.add('chrome', tube([[-.05, .66, .19], [-.12, .58, .28], [-.13, .33, .24], [-.14, .25, .05], [-.16, .28, -.25], [-.18, .32, -.4]], .024, 40, 10));
  B.add('chrome', rod([-.18, .32, -.38], [-.2, .39, -.92], .045, .058, 18)); B.add('metal', rod([-.2, .389, -.915], [-.201, .394, -.95], .048, .043, 18)); B.add('rubber', rod([-.2, .392, -.945], [-.202, .394, -.958], .022));
  B.add('plastic', loft([[-.45, .385, .028, .04], [-.62, .41, .03, .05], [-.78, .43, .025, .038]], 12).translate(-.232, 0, 0));
  // chain case, swing arm, twin shocks
  B.add('plastic', tube([[.095, .43, -.12], [.095, .405, -.4], [.095, r + .09, rear]], .028, 12), tube([[.095, .285, -.12], [.095, .22, -.4], [.095, r - .085, rear]], .028, 12));
  B.add('plastic', disc(.11, .045, .095, r, rear)); B.add('plastic', disc(.06, .05, .095, .355, -.11));
  B.both('engine', s => rod([s * .085, .38, -.17], [s * .1, r, rear], .026, .02));
  B.both('chrome', s => rod([s * .14, r + .03, rear], [s * .14, .72, -.53], .014));
  B.both('metal', s => spring([s * .14, r + .09, rear + .017], [s * .14, .66, -.548], .033, 7, .0075));
  B.both('plastic', s => rod([s * .14, .65, -.548], [s * .14, .73, -.53], .034));
  // ---- tank, side panels, seat, tail
  B.add('paint', loft([[-.075, .80, .07, .05], [.02, .835, .125, .085], [.16, .875, .15, .105], [.29, .885, .12, .09], [.38, .875, .05, .045]], 28));
  B.both('orange', s => loft([[-.02, .83, .006, .02], [.08, .85, .014, .058], [.24, .87, .014, .062], [.35, .878, .006, .025]], 12).translate(s * .137, 0, 0));
  B.add('chrome', new THREE.CylinderGeometry(.032, .035, .022, 20).translate(0, .984, .17));
  B.both('paint', s => loft([[-.48, .66, .008, .035], [-.34, .625, .022, .095], [-.14, .62, .028, .11], [-.04, .66, .012, .05]], 16).translate(s * .112, 0, 0));
  B.both('orange', s => tube([[s * .143, .60, -.38], [s * .145, .66, -.2], [s * .128, .70, -.08]], .008, 14, 5));
  B.add('seat', loft([[-.56, .775, .09, .028, 3], [-.45, .785, .125, .034, 3], [-.25, .765, .13, .036, 3], [-.08, .772, .105, .04, 3], [.02, .815, .055, .03, 2.4]], 24));
  B.add('paint', loft([[-.92, .76, .05, .03], [-.78, .745, .115, .045, 3], [-.55, .73, .12, .04, 3], [-.38, .715, .09, .035]], 20));
  B.add('tail', box(.12, .06, .035, 0, .745, -.935, .015)); B.both('amber', s => loft([[-.9, .71, .012, .014], [-.855, .71, .028, .026], [-.83, .71, .012, .014]], 12).translate(s * .15, 0, 0));
  B.both('plastic', s => rod([s * .04, .71, -.875], [s * .14, .71, -.87], .009));
  B.add('plastic', box(.2, .12, .012, 0, .57, -.945, .004, -.2)); B.add('reflect', box(.18, .09, .006, 0, .57, -.954, .002, -.2)); B.add('plastic', box(.04, .12, .03, 0, .66, -.91, .006, -.45));
  B.add('paint', guard(rear, r, r + .05, .075, 38, 128));
  // ---- pegs, pedals, grab rail and the rack the box sits on
  B.both('metal', s => rod([s * .07, .315, .05], [s * .2, .315, .06], .012)); B.both('rubber', s => rod([s * .14, .315, .055], [s * .255, .315, .065], .022));
  B.add('metal', tube([[-.12, .3, .1], [-.14, .29, .2], [-.19, .31, .24]], .01, 8)); B.add('metal', tube([[.13, .34, .0], [.16, .33, .17], [.2, .33, .19]], .009, 8));
  B.add('metal', tube([[.13, .77, -.46], [.16, .83, -.6], [.15, .83, -.94], [0, .83, -.99], [-.15, .83, -.94], [-.16, .83, -.6], [-.13, .77, -.46]], .013, 50));
  for (const z of [-.62, -.76, -.9]) B.add('metal', rod([-.155, .83, z], [.155, .83, z], .01));
  B.both('metal', s => rod([s * .12, .74, -.64], [s * .155, .83, -.7], .009));
  B.into(body);
  // ---- front end: turns about the steering head
  const axis = V(0, head.y - r, head.z - front).normalize(), fork = new THREE.Group(), inner = new THREE.Group(); fork.position.copy(head); inner.position.copy(head).negate(); fork.add(inner); body.add(fork);
  const at = (y, x = 0, off = 0) => [x, y, front + (head.z - front) * (y - r) / (head.y - r) + off];
  const F = pack(mats);
  F.both('chrome', s => rod(at(.5, s * .085), at(1.0, s * .085), .019));
  F.both('rubber', s => rod(at(.55, s * .085), at(.66, s * .085), .03));
  for (let i = 0; i < 6; i++) F.both('rubber', s => rod(at(.565 + i * .017, s * .085), at(.573 + i * .017, s * .085), .035));
  F.add('plastic', box(.23, .035, .07, ...at(.8), .012, -.34), box(.23, .035, .07, ...at(.99), .012, -.34));
  F.add('paint', guard(front, r, r + .045, .062, 42, 158, .045));
  F.both('metal', s => tube([at(.6, s * .085), [s * .05, .645, .63]], .009, 2));
  // handlebar, grips, levers, mirrors
  const [gx, gy, gz] = DIM.grip;
  F.add('chrome', tube([[-gx + .04, gy, gz], [-.19, gy - .005, gz + .03], [-.07, 1.01, .385], [.07, 1.01, .385], [.19, gy - .005, gz + .03], [gx - .04, gy, gz]], .013, 40));
  F.both('rubber', s => rod([s * (gx - .075), gy, gz + .006], [s * (gx + .045), gy, gz - .004], .022));
  F.both('metal', s => disc(.024, .014, s * (gx + .05), gy, gz - .004, 14));
  F.both('plastic', s => box(.04, .045, .045, s * (gx - .1), gy, gz + .01, .012));
  F.both('metal', s => tube([[s * (gx - .1), gy, gz + .04], [s * (gx - .06), gy - .005, gz + .075], [s * (gx + .025), gy - .01, gz + .065]], .007, 10, 6));
  F.both('chrome', s => tube([[s * .22, gy, gz + .025], [s * .27, 1.14, .38], [s * .33, 1.2, .35]], .007, 12, 6));
  F.both('plastic', s => loft([[.337, 1.215, .03, .02], [.352, 1.215, .068, .042, 2.6], [.368, 1.215, .052, .03]], 18).translate(s * .355, 0, 0));
  F.both('chrome', s => box(.108, .064, .004, s * .355, 1.215, .335, .002));
  // headlamp in its cowl, instruments, indicators
  F.add('paint', loft([[.40, .93, .06, .06], [.46, .945, .13, .11], [.55, .935, .125, .105], [.575, .925, .1, .082]], 26));
  F.add('chrome', new THREE.TorusGeometry(.076, .011, 8, 32).scale(1.12, .92, 1).translate(0, .925, .578));
  F.add('lamp', new THREE.SphereGeometry(.076, 28, 14, 0, PI * 2, 0, PI / 2).rotateX(PI / 2).scale(1.1, .9, .35).translate(0, .925, .576));
  F.add('orange', loft([[.44, 1.025, .075, .012], [.52, 1.04, .085, .016], [.57, 1.005, .05, .008]], 14));
  F.both('plastic', s => new THREE.CylinderGeometry(.038, .03, .04, 20).rotateX(-.7).translate(s * .045, 1.05, .39));
  F.both('reflect', s => new THREE.CircleGeometry(.031, 20).rotateX(-PI / 2 - .7).translate(s * .045, 1.066, .377));
  F.both('amber', s => loft([[.47, .88, .014, .016], [.52, .88, .03, .028], [.55, .88, .014, .016]], 12).translate(s * .18, 0, 0)); F.both('plastic', s => rod([s * .09, .89, .48], [s * .165, .88, .5], .01));
  F.add('plastic', tube([[.2, 1.04, .36], [.1, .93, .5], [.09, .6, .66], [.07, .34, .68]], .006, 20, 5), tube([[-.2, 1.04, .36], [-.1, .9, .46], [-.03, .7, .3]], .006, 16, 5));
  F.into(inner);
  // the lower legs stay with the wheel while the bike rises and falls on them
  const lower = new THREE.Group(), lowIn = new THREE.Group(); lower.position.copy(head); lowIn.position.copy(head).negate(); lower.add(lowIn); lean.add(lower);
  const L = pack(mats); L.both('metal', s => rod([s * .085, r, front], at(.56, s * .085), .03)); L.both('chrome', s => disc(.022, .03, s * .105, r, front, 10)); L.into(lowIn);
  const fw = wheel(mats, false); fw.position.set(0, r, front); lowIn.add(fw);
  const rw = wheel(mats, true); rw.position.set(0, r, rear); lean.add(rw);
  // ---- the insulated box on the rack, with a lid that opens
  const boxG = new THREE.Group(); boxG.position.set(0, .845, -.775); body.add(boxG);
  const BW = .48, BH = .40, BD = .42, K = pack(mats);
  const art = new THREE.MeshStandardMaterial({ map: boxArt(), roughness: .62, metalness: 0 }), artSide = new THREE.MeshStandardMaterial({ map: boxArt(512, 448), roughness: .62, metalness: 0 });
  mats.cloth = new THREE.MeshStandardMaterial({ color: ORANGE, roughness: .72, metalness: 0, bumpMap: fabric(), bumpScale: 1.2 });
  K.add('cloth', box(BW, BH, BD, 0, BH / 2, 0, .035));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.add('plastic', rod([sx * (BW / 2 - .012), .02, sz * (BD / 2 - .012)], [sx * (BW / 2 - .012), BH - .02, sz * (BD / 2 - .012)], .017));
  K.add('plastic', box(BW + .006, .035, BD + .006, 0, .022, 0, .012)); K.add('plastic', box(BW + .008, .011, BD + .008, 0, BH - .05, 0, .004));
  for (let i = 0; i < 22; i++) K.add('metal', box(.007, .012, .006, -BW * .4 + i * BW * .8 / 21, BH - .05, -BD / 2 - .007, .001)); K.add('metal', box(.018, .028, .008, BW * .34, BH - .066, -BD / 2 - .012, .003)); K.into(boxG);
  const plate = (w, h, x, y, z, ry, m) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); p.position.set(x, y, z); p.rotation.y = ry; p.receiveShadow = true; boxG.add(p); };
  plate(BW - .06, BH - .045, 0, BH / 2 + .008, -BD / 2 - .0015, PI, art); plate(BD - .06, BH - .045, BW / 2 + .0015, BH / 2 + .008, 0, PI / 2, artSide); plate(BD - .06, BH - .045, -BW / 2 - .0015, BH / 2 + .008, 0, -PI / 2, artSide);
  const lid = new THREE.Group(); lid.position.set(0, BH, BD / 2); boxG.add(lid);
  const T = pack(mats); T.add('cloth', box(BW + .012, .075, BD + .012, 0, .034, -BD / 2, .03)); T.add('plastic', box(BW + .017, .009, BD + .017, 0, .004, -BD / 2, .004)); T.add('reflect', box(BW * .7, .018, .006, 0, .04, -BD - .008, .002));
  T.add('plastic', tube([[-.09, .068, -BD / 2], [-.06, .105, -BD / 2], [.06, .105, -BD / 2], [.09, .068, -BD / 2]], .011, 14, 6)); T.into(lid);
  const top = new THREE.Mesh(new THREE.PlaneGeometry(.3, .15), new THREE.MeshStandardMaterial({ map: canvasTex(256, 128, g => { g.fillStyle = '#ff5a00'; g.fillRect(0, 0, 256, 128); g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = '800 54px "Segoe UI",sans-serif'; g.fillText('talabat', 128, 82); }), roughness: .65 })); top.rotation.set(-PI / 2, 0, PI); top.position.set(0, .0725, -BD / 2 - .11); lid.add(top);
  // ---- side stand, down only when parked
  const stand = new THREE.Group(), ST = pack(mats); ST.add('metal', rod([.11, .28, -.1], [.3, .02, -.16], .014)); ST.add('metal', box(.07, .014, .09, .3, .014, -.16, .005)); ST.into(stand); lean.add(stand);
  let open = 0, q = new THREE.Quaternion();
  return {
    root, lean, body, box: boxG, mats, lidOpen() { open = 1.6; },
    // s = { x, y, z, yaw, roll, pitch, steer, spin, sus, brake, parked }
    set(s, dt) {
      root.position.set(s.x, s.y, s.z); root.rotation.y = s.yaw; lean.rotation.set(s.pitch || 0, 0, s.roll || 0);
      body.position.y = s.sus || 0; lower.position.y = head.y; q.setFromAxisAngle(axis, s.steer || 0); fork.quaternion.copy(q); lower.quaternion.copy(q);
      fw.rotation.x = rw.rotation.x = s.spin || 0; stand.visible = !!s.parked;
      mats.tail.emissiveIntensity = s.brake ? 2.2 : .25;
      open = Math.max(0, open - dt); lid.rotation.x = Math.min(1, open * 2.5, (1.6 - open) * 3.5) * (open > 0 ? 1.5 : 0);
    },
    // where his hands go, in the bike's own space, with the bars turned
    grip(steer, side) { q.setFromAxisAngle(axis, steer); return V(side * DIM.grip[0], DIM.grip[1] + .012, DIM.grip[2] - .05).sub(head).applyQuaternion(q).add(head); },
  };
}
