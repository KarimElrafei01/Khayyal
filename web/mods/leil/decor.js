// Ramadan over the whole city: lanterns on strings, brackets and stands, paper zeena, tent-makers' cloth, lit crescents and stars,
// bulb strings, and the great lantern hanging over the main road by the square. Each neighbourhood is dressed its own way:
// Old Cairo has appliqué banners and many brass lanterns, the red-brick quarter paper and tinsel, New Cairo gold and warm white only.
import * as THREE from 'three';
import { canvas } from './ramadan-kit.js';
import { loadFanoos, loadModel, Field, halos, DESIGNS } from './fanoos.js';

const { sin, cos, PI, min, max, abs, floor, round, hypot } = Math, TAU = PI * 2;
export const GIANT = { x: 0, z: -99, y: 15.0, size: 7.6, mast: 10.8, tall: 1.22 };
const smooth = (a, b, x) => { const t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// streets: axis the street runs along, centre line, from, to, how it is dressed, gap between strings, their height
const STREETS = [
  { id: 'main-south', axis: 'z', c: 0, a: -80, b: 84, style: 'ramadan' }, // ramadan.js strings cord and pennants here; the lanterns are ours
  { id: 'main-north', axis: 'z', c: 0, a: 94, b: 134, style: 'downtown', gap: 9, y: 6.4 },
  { id: 'cross-west', axis: 'x', c: 43, a: -118, b: -12, style: 'downtown', gap: 11, y: 6.4 },
  { id: 'cross-east', axis: 'x', c: 43, a: 12, b: 148, style: 'downtown', gap: 11, y: 6.4 },
  { id: 'alley', axis: 'x', c: -41, a: 12, b: 61, style: 'old', gap: 5.5, y: 5.1 },
  { id: 'westlane', axis: 'x', c: -41, a: -84, b: -12, style: 'nile', gap: 9, y: 5.4 },
  { id: 'oldmain', axis: 'z', c: 78.5, a: -96, b: 34, style: 'old', gap: 6.5, y: 5.3 },
  { id: 'oldA', axis: 'x', c: -78, a: 86, b: 148, style: 'old', gap: 7, y: 5.0 },
  { id: 'oldB', axis: 'x', c: -41, a: 86, b: 136, style: 'old', gap: 7, y: 5.0 },
  ...[-73, -35, 0, 40, 78, 116].map((c, i) => ({ id: 'brick' + i, axis: 'z', c, a: 150, b: 218, style: 'brick', gap: 6.5, y: 4.9 })),
  { id: 'brickX', axis: 'x', c: 186, a: -108, b: 144, style: 'brick', gap: 8, y: 4.9 },
];
const PAPER = [0xd8342c, 0x1d8f57, 0xf2b824, 0x2a62c8, 0xf1ead8, 0xb8327e], TINSEL = [0xd9dde4, 0xe8b83a, 0x35b06a, 0xd83a4a, 0x3a7ad8, 0xc45ac0];
const BULBS = [0xffc766, 0xff6a4a, 0x66d98a, 0x6fa8ff], WHITE_BULB = [0xffd9a0];
const STANDS = [ // lantern on a stand: x, z, size, design
  [311, -101.5, 2.1, 'malak'], [311, -82.5, 2.1, 'malak'], [333.5, -52, 1.6, 'abuwelad'], [333.5, -92, 1.6, 'burg'], [307.6, -12, 1.2, 'mokhammas'], [307.6, 22, 1.2, 'burg'],
  [11.4, -106, 1.7, 'abuwelad'], [-11.4, -106, 1.7, 'batteekha'], [75.5, -100, 1.3, 'malak'], [-139, 30, 1.4, 'burg'], [-139, -20, 1.4, 'malak'], [-139, 70, 1.4, 'batteekha'],
];

// khayameya, the appliqué of the Cairo tent makers: two banners and a border band on one picture
function clothTexture() {
  return canvas(1024, 512, g => {
    const C = { red: '#a3261f', blue: '#173a6e', cream: '#eadcb8', green: '#1d6647', gold: '#d99a24', black: '#231a16' };
    const poly = (cx, cy, pts, fill) => { g.fillStyle = fill; g.beginPath(); pts.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](cx + x, cy + y)); g.closePath(); g.fill(); g.strokeStyle = 'rgba(250,240,214,.8)'; g.lineWidth = 2; g.stroke(); };
    const star = (cx, cy, R, n, fill, inner = .6, a0 = 0) => poly(cx, cy, Array.from({ length: n * 2 }, (_, i) => { const a = a0 + i * PI / n, r = i % 2 ? R * inner : R; return [cos(a) * r, sin(a) * r]; }), fill);
    const rosette = (cx, cy, R) => { star(cx, cy, R, 16, C.cream, .86); star(cx, cy, R * .82, 8, C.blue, .72); star(cx, cy, R * .62, 8, C.gold, .55, PI / 8); star(cx, cy, R * .4, 8, C.green, .62); star(cx, cy, R * .2, 6, C.cream, .5); };
    // three hanging banners, 256 x 448 each, with a pointed foot (the rest is left clear)
    [[C.red, C.blue], [C.blue, C.red], [C.green, C.red]].forEach(([ground, band], k) => {
      const x = k * 256; g.save(); g.beginPath(); g.moveTo(x + 6, 0); g.lineTo(x + 250, 0); g.lineTo(x + 250, 380); g.quadraticCurveTo(x + 180, 400, x + 128, 446); g.quadraticCurveTo(x + 76, 400, x + 6, 380); g.closePath(); g.clip();
      g.fillStyle = ground; g.fillRect(x, 0, 256, 448); g.fillStyle = C.cream; g.fillRect(x, 26, 256, 8); g.fillRect(x + 16, 0, 8, 448); g.fillRect(x + 232, 0, 8, 448); g.fillStyle = band; g.fillRect(x + 24, 34, 208, 40);
      for (let i = 0; i < 7; i++) poly(x + 38 + i * 30, 54, [[0, -15], [13, 0], [0, 15], [-13, 0]], i % 2 ? C.gold : C.cream);
      if (k === 1) { g.fillStyle = C.cream; g.beginPath(); g.arc(x + 128, 140, 42, 0, TAU); g.fill(); g.fillStyle = ground; g.beginPath(); g.arc(x + 146, 130, 36, 0, TAU); g.fill(); star(x + 152, 136, 17, 5, C.gold, .45, -PI / 2);
        g.fillStyle = C.cream; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'bold 66px "Noto Naskh Arabic","Geeza Pro","Arial"'; g.fillText('رمضان', x + 128, 240); g.fillText('كريم', x + 128, 310); }
      else { rosette(x + 128, 170, 88); rosette(x + 128, 308, 50); for (const sx of [58, 198]) for (const sy of [96, 268, 344]) star(x + sx, sy, 17, 8, C.gold, .5); }
      g.strokeStyle = C.gold; g.lineWidth = 10; g.stroke(); g.restore();
    });
    // the running border: interlocking diamonds and stars (256 px of the picture, lying across the right quarter)
    g.save(); g.translate(768, 0); g.fillStyle = C.red; g.fillRect(0, 0, 256, 512); g.fillStyle = C.cream; g.fillRect(0, 0, 14, 512); g.fillRect(242, 0, 14, 512); g.fillStyle = C.blue; g.fillRect(20, 0, 20, 512); g.fillRect(216, 0, 20, 512);
    for (let i = 0; i < 4; i++) { rosette(128, 64 + i * 128, 58); poly(128, 128 + i * 128, [[0, -22], [44, 0], [0, 22], [-44, 0]], C.green); }
    g.restore();
    let k = 7; const R = () => (k = (k * 16807) % 2147483647) / 2147483647; g.globalCompositeOperation = 'source-atop';
    for (let i = 0; i < 9000; i++) { g.fillStyle = R() < .5 ? 'rgba(255,240,210,.07)' : 'rgba(20,10,5,.12)'; g.fillRect(R() * 1024, R() * 512, 2 + R() * 6, 1 + R()); }
  }, { repeat: false });
}

export async function make(ctx, clock, opts = {}) {
  const { S, R, cam, city } = ctx, mainLanterns = opts.main !== false;
  const lampsExtra = globalThis.KH_LAMPS_EXTRA ||= [];
  const boxes = [], circles = [], allBoxes = [];
  let on = false, built = null, building = null, time = 0;
  const places = [
    { id: 'great-fanoos', en: 'The great lantern', ar: 'الفانوس الكبير', x: GIANT.x, z: GIANT.z + 27, y: 0, note: 'Ramadan only (Y)' },
    { id: 'fanoos-alley', en: 'Lantern alley', ar: 'حارة الفوانيس', x: 16, z: -41, y: 0, note: 'Ramadan only (Y)' },
  ];

  async function build() {
    const [kit, giantModel, crescentM, starM, bracketM, mastM, standM] = await Promise.all([loadFanoos(), loadModel('fanoos-giant', 8), loadModel('decor-crescent'), loadModel('decor-star'), loadModel('decor-bracket'), loadModel('decor-mast'), loadModel('decor-stand')]);
    let seed = 3; const Rn = () => (seed = (seed * 16807) % 2147483647) / 2147483647, pick = a => a[floor(Rn() * a.length)];
    const group = new THREE.Group(); group.name = 'ramadan-decor'; group.visible = false; S.add(group);
    const tick = { value: 0 }, col = new THREE.Color(), M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sv = new THREE.Vector3(), pv = new THREE.Vector3();
    const at = (x, y, z, yaw = 0, sc = 1) => (e.set(0, yaw, 0), M.compose(pv.set(x, y, z), q.setFromEuler(e), sv.setScalar(sc)));
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    const floorAt = (x, z) => city.floor(x, z, 2.5);
    const wall = (x, z) => city.floor(x, z, 60) > 3.6;
    // how far from the middle of a street its wall stands, or null
    const face = (x, z, dx, dz) => { for (let d = 1.5; d <= 16; d += .25) if (wall(x + dx * d, z + dz * d)) return d; return null; };

    // ---------- materials
    const sway = (mat, key, amp) => { mat.onBeforeCompile = sh => { sh.uniforms.uT = tick; sh.vertexShader = 'attribute float aSway; uniform float uT;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n  transformed.x += sin(uT * 2.1 + position.x * 1.9 + position.z * 1.3) * ${amp} * aSway; transformed.z += cos(uT * 1.7 + position.z * 2.2 + position.x) * ${amp} * aSway;`); }; mat.customProgramCacheKey = () => key; return mat; };
    const paperMat = sway(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .7, side: THREE.DoubleSide }), 'kh-zeena', '.06');
    const tinselMat = sway(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .28, metalness: .75, side: THREE.DoubleSide }), 'kh-tinsel', '.075');
    const cloth = clothTexture();
    const clothMat = sway(new THREE.MeshStandardMaterial({ map: cloth, roughness: .93, side: THREE.DoubleSide, alphaTest: .5 }), 'kh-khayameya', '.07');
    const cordMat = new THREE.LineBasicMaterial({ color: 0x2a241c }), bulbMat = new THREE.MeshBasicMaterial(), bulbGeo = new THREE.IcosahedronGeometry(.036, 1);

    // ---------- one bundle per street, so the ones out of sight are skipped
    const zones = [];
    const zone = id => { const z = { id, cord: [], paper: [[], [], []], tinsel: [[], [], []], cloth: [[], [], []], bulbs: [], frames: { crescent: [], star: [], bracket: [], stand: [] }, box: new THREE.Box3() }; zones.push(z); return z; };
    const tri = (buf, a, b, c, color, w) => { for (const [p, s] of [[a, w[0]], [b, w[1]], [c, w[2]]]) { buf[0].push(p.x, p.y, p.z); buf[1].push(color.r, color.g, color.b); buf[2].push(s); } };
    const cord = (Z, a, b) => { Z.cord.push(a.x, a.y, a.z, b.x, b.y, b.z); Z.box.expandByPoint(a).expandByPoint(b); };
    const along = (a, b, sag) => t => V(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t - sag * 4 * t * (1 - t), a.z + (b.z - a.z) * t);
    const lamps = [], warm = []; // lanterns, filled below and handed to the field; extra patches of warm light
    const lantern = (o) => { lamps.push(o); return o; };
    const hangOn = (Z, p, drop, size, design, extra = {}) => { const y = p.y - drop; if (drop > .02) cord(Z, p, V(p.x, y, p.z)); return lantern({ x: p.x, y, z: p.z, size, design: design || pick(DESIGNS), ...extra }); };
    function string(Z, a, b, sag, kind) {
      const len = a.distanceTo(b), pt = along(a, b, sag), n = max(6, Math.round(len / (kind === 'tinsel' ? .11 : .34)));
      const c0 = floor(Rn() * 6);
      for (let i = 0; i < n; i++) {
        const p0 = pt(i / n), p1 = pt((i + 1) / n); if (kind !== 'tinsel' || i % 3 === 0) cord(Z, p0, kind !== 'tinsel' ? p1 : pt(min(1, (i + 3) / n)));
        const d = p1.clone().sub(p0), mid = p0.clone().addScaledVector(d, .5);
        if (kind === 'flags') { const tip = mid.clone(); tip.y -= .27 + Rn() * .04; tri(Z.paper, p0.clone().addScaledVector(d, .1), p0.clone().addScaledVector(d, .9), tip, col.set(PAPER[(i + c0) % 6]), [0, 0, 1]); }
        else if (kind === 'tinsel') { const L = .22 + Rn() * .16, x = mid.clone(); x.y -= L; x.x += (Rn() - .5) * .05; x.z += (Rn() - .5) * .05; tri(Z.tinsel, p0, p0.clone().addScaledVector(d, .55), x, col.set(TINSEL[(floor(i / 5) + c0) % 6]), [0, 0, 1]); }
        else if (i % (kind === 'fairy' ? 1 : 2) === 0) Z.bulbs.push([p0.x, p0.y - .06, p0.z, kind === 'fairy' ? 0xffd9a0 : BULBS[(i / 2) % 4]]);
      }
    }
    // a tent-makers banner hung from its top edge; which picture: 0 red, 1 greeting, 2 green
    function banner(Z, p, yaw, w, h, k) {
      const nx = 3, ny = 6, P = (i, j) => V(p.x + cos(yaw) * (i / nx - .5) * w, p.y - h * j / ny, p.z - sin(yaw) * (i / nx - .5) * w);
      for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const quad = [[i, j], [i, j + 1], [i + 1, j + 1], [i, j], [i + 1, j + 1], [i + 1, j]];
        for (const [u, v] of quad) { const r = P(u, v); Z.cloth[0].push(r.x, r.y, r.z); Z.cloth[1].push((k + u / nx) * .25, 1 - v / ny * .875); Z.cloth[2].push(v / ny); Z.box.expandByPoint(r); } }
    }

    // Old Cairo and the market: everything between 2.35 and 3.3 m, under the striped shades and over every head.
    // Nothing that hangs is solid, and the swing takes its holds from the buildings, so none of it gets in the way.
    function dressLane(s, Z) {
      const X = s.axis === 'x', P = (v, u, y) => X ? V(v, y, s.c + u) : V(s.c + u, y, v), yaw = X ? PI / 2 : 0;
      let prev = [null, null];
      for (let v = s.a + 1, i = 0; v <= s.b; v += 2.7, i++) {
        const m = P(v, 0, 0); if (wall(m.x, m.z)) { prev = [null, null]; continue; }
        const d0 = face(m.x, m.z, X ? 0 : -1, X ? -1 : 0), d1 = face(m.x, m.z, X ? 0 : 1, X ? 1 : 0); if (!d0 || !d1 || d0 > 9 || d1 > 9 || d0 < 1.75 || d1 < 1.75) { prev = [null, null]; continue; }
        const half = [d0, d1], u = k => (k ? 1 : -1) * max(.9, half[k] - 1.35), side = i % 2;
        // a rope of bulbs down each side, in front of the shops
        for (const k of [0, 1]) { const p = P(v, u(k), 3.12); if (prev[k] && prev[k].distanceTo(p) < 4.5) string(Z, prev[k], p, .14, 'bulbs'); prev[k] = p; }
        // lanterns from the ropes, turn and turn about
        { const size = .62 + Rn() * .2, p = P(v, u(side) * .96, 3.12); hangOn(Z, p, max(0, p.y - size * .97 - 2.38), size, null, { swing: .05, glow: i % 3 !== 2, tint: null }); }
        if (i % 2 === 0) { const a = P(v + 1.3, u(0), 3.12), b = P(v + 1.3, u(1), 3.12), pt = along(a, b, .1); string(Z, a, b, .1, i % 4 ? 'bulbs' : 'flags');
          if (i % 6 === 2) banner(Z, pt(.3), yaw, .62, .76, 1), banner(Z, pt(.7), yaw, .62, .76, (i / 2) % 3 === 0 ? 0 : 2);
          else if (i % 6 === 4) { const p = pt(.5); Z.frames.crescent.push(at(p.x, p.y - .34, p.z, yaw, .62).clone()); }
          else { const size = .7, p = pt(side ? .36 : .64); hangOn(Z, p, max(0, p.y - size * .97 - 2.36), size, pick(['abuwelad', 'batteekha', 'malak']), { swing: .04 }); } }
        // khayameya panels flat against the sides, between the shade's edge and the stalls
        if (i % 3 === 1) banner(Z, P(v, u(1 - side) * 1.04, 3.3), X ? 0 : PI / 2, 1.0, .92, i % 2 ? 0 : 2);
        // lanterns standing on the ground, where there is room beside the way through
        if (i % 4 === 3 && half[side] > 2.7) { const q = P(v, (side ? 1 : -1) * (half[side] - .55), 0); stand(Z, q.x, q.z, .95, pick(['malak', 'burg', 'abuwelad']), 0); }
        // warm light on the walls and the ground
        for (const k of [0, 1]) if ((i + k) % 2 === 0) { const p = P(v, u(k), 0); warm.push([p.x, p.z, 3.4, .24, .12, .035, 0]); }
      }
    }
    // a lantern on its wooden stand; looks up to `reach` metres round for a free patch
    function stand(Z, x0, z0, size, design, reach) {
      const st = size * .62, r = .36 * st, free = (x, z) => { const y = floorAt(x, z); return y < 2 && !city.solve(x, z, r + .1, y, y + 2).hit; };
      let spot = null; for (let d = 0; d <= reach && !spot; d += .5) for (let a = 0; a < 8 && !spot; a++) { const x = x0 + cos(a * PI / 4) * d, z = z0 + sin(a * PI / 4) * d; if (free(x, z)) spot = [x, z]; }
      if (!spot) return; const [x, z] = spot, y = floorAt(x, z);
      Z.frames.stand.push(at(x, y, z, Rn() * TAU, st).clone()); Z.box.expandByPoint(V(x, y, z)).expandByPoint(V(x, y + size + st * .3, z));
      lantern({ x, y: y + st * .3 + size * .9, z, size, design, swing: 0 }); circles.push({ x, z, r }); allBoxes.push({ x0: x - r, x1: x + r, y0: y, y1: y + st * .3 + size * .7, z0: z - r, z1: z + r });
      warm.push([x, z, 2.2 + size, .3, .16, .05, 0]);
    }

    // ---------- the streets
    for (const s of STREETS) {
      const Z = zone(s.id), X = s.axis === 'x', P = (v, u) => X ? [v, s.c + u] : [s.c + u, v], dx = X ? 0 : 1, dz = 1 - dx;
      if (s.style === 'ramadan') {
        // ramadan.js runs cords across here at 6.4 m every 8.2 m; our lanterns take the places of its plain ones
        if (mainLanterns) for (let z = -80, i = 0; z <= 84; z += 8.2, i++) {
          const a = V(-9.4, 6.4, z + (i % 2 ? 1.2 : -1.2)), b = V(9.4, 6.4, z - (i % 2 ? 1.2 : -1.2)), pt = along(a, b, .7);
          for (const [t, size] of [[.2, 1.25], [.5, 1.85], [.8, 1.25]]) if (t !== .5 || z > -36) hangOn(Z, pt(t), .15, size, DESIGNS[(i + round(t * 7)) % 5]);
          // a second rope halfway to the next string, lanterns towards the sides
          const c = V(-9.4, 6.2, z + 4.1), d = V(9.4, 6.2, z + 4.1), p2 = along(c, d, .55); string(Z, c, d, .55, 'bulbs');
          for (const [t, size] of [[.1, .9], [.3, 1.1], [.7, 1.1], [.9, .9]]) if (z > -36 || abs(t - .5) > .3) hangOn(Z, p2(t), .12, size, DESIGNS[(i + round(t * 10)) % 5], { glow: t === .3 || t === .7 });
        }
        // lanterns on wrought brackets along the house fronts, and a few stars
        for (let v = -76, i = 0; v <= 84; v += 6.6, i++) for (const side of [-1, 1]) { const vv = v + (side > 0 ? 4 : 0), d = face(0, vv, side, 0); if (!d || d > 10 || d < 8) continue;
          const wx = side * (d - .04); Z.frames.bracket.push(at(wx, 5.1, vv, side > 0 ? PI : 0, 1).clone());
          hangOn(Z, V(wx - side * .5, 5.085, vv), .06, .85 + (i % 3) * .15, DESIGNS[(i + (side > 0 ? 1 : 3)) % 5], { glow: i % 2 === 0, swing: .06 }); }
        continue;
      }
      let i = 0;
      for (let v = s.a + 2; v <= s.b; v += s.gap * (.9 + Rn() * .2), i++) {
        const [mx, mz] = P(v, 0); if (wall(mx, mz)) continue;
        const d0 = face(mx, mz, -dx, -dz), d1 = face(mx, mz, dx, dz); if (!d0 || !d1 || d0 < 2 || d1 < 2 || d0 > 12 || d1 > 12) continue;
        const skew = (i % 2 ? 1 : -1) * min(1.2, s.gap * .13), y = s.y + (Rn() - .5) * .35;
        const [ax, az] = P(v + skew, -d0 + .05), [bx, bz] = P(v - skew, d1 - .05), a = V(ax, y, az), b = V(bx, y + (Rn() - .5) * .25, bz), span = d0 + d1, sag = .12 + span * .025, pt = along(a, b, sag);
        const style = s.style;
        if (style === 'old') {
          string(Z, a, b, sag, i % 3 === 2 ? 'bulbs' : 'flags');
          if (i % 3 === 0) hangOn(Z, pt(.5), .12, .85 + Rn() * .5, pick(['abuwelad', 'burg', 'malak']));
          else if (i % 3 === 1) for (const [t, k] of [[.22, 0], [.5, 1], [.78, 2]]) { const p = pt(t); banner(Z, p, X ? PI / 2 : 0, min(.62, span * .13), 1.05, k); }
          else { hangOn(Z, pt(.3), .2 + Rn() * .2, .55 + Rn() * .2); hangOn(Z, pt(.7), .2 + Rn() * .2, .55 + Rn() * .2); }
        } else if (style === 'brick') {
          string(Z, a, b, sag, i % 4 === 3 ? 'bulbs' : 'tinsel');
          if (i % 4 === 1) { const p = pt(.5), kind = i % 8 === 1 ? 'crescent' : 'star'; Z.frames[kind].push(at(p.x, p.y - .5, p.z, X ? PI / 2 : 0, .85).clone()); }
          else if (i % 4 !== 3) hangOn(Z, pt(.3 + Rn() * .4), .1 + Rn() * .2, .5 + Rn() * .45, null, { tint: Rn() < .3 ? new THREE.Color(1, .8, .65) : null });
        } else if (style === 'nile') {
          string(Z, a, b, sag, 'bulbs'); if (i % 2 === 0) hangOn(Z, pt(.5), .15, .75, pick(['batteekha', 'mokhammas', 'burg']));
        } else {
          string(Z, a, b, sag, i % 2 ? 'bulbs' : 'flags');
          if (i % 3 === 0) hangOn(Z, pt(.5), .2, 1.5, DESIGNS[floor(i / 3) % 5]);
          else if (i % 3 === 1) for (const t of [.3, .7]) hangOn(Z, pt(t), .2, .85);
          else { const p = pt(.5); Z.frames[i % 2 ? 'crescent' : 'star'].push(at(p.x, p.y - .72, p.z, X ? PI / 2 : 0, 1.25).clone()); }
        }
        // small lanterns on brackets under the cloth shades, out of the way of heads and stalls
        if (style === 'brick') for (const side of [i % 2 ? 1 : -1]) { const d = side < 0 ? d0 : d1, vv = v + s.gap * (side > 0 ? .5 : .1), [tx, tz] = P(vv, side * d);
          if (wall(tx + dx * side * .4, tz + dz * side * .4)) { const [wx, wz] = P(vv, side * (d - .06)), yaw = X ? (side > 0 ? PI / 2 : -PI / 2) : (side > 0 ? PI : 0); Z.frames.bracket.push(at(wx, 3.55, wz, yaw, .85).clone());
            const [hx, hz] = P(vv, side * (d - .06 - .425)); hangOn(Z, V(hx, 3.535, hz), .05, .55 + Rn() * .2, null, { swing: .05, glow: i % 2 === 0 }); } }
      }
    }
    for (const s of STREETS) if (s.style === 'old') dressLane(s, zones.find(z => z.id === s.id));
    // ---------- the Nile corniche: lanterns on the house fronts over the river road
    { const Z = zone('corniche'); for (let v = -104, i = 0; v <= 128; v += 8.5, i++) { const d = face(-128, v, 1, 0); if (!d || d > 13) continue; const wx = -128 + d - .05; Z.frames.bracket.push(at(wx, 5.0, v, PI, 1.1).clone()); hangOn(Z, V(wx - .55, 4.985, v), .08, .7, DESIGNS[i % 5], { glow: i % 2 === 0 }); } }
    // ---------- New Cairo: slim dark posts with a lit crescent, warm white bulbs swagged between them; no paper
    const posts = [];
    { const Z = zone('newcairo');
      for (const x of [312.6, 327.4]) { let prev = null;
        for (let z = -150; z <= 36; z += 14) {
          const blocked = (z > -102 && z < -82) || (x > 320 && z > -22 && z < 34) || floorAt(x, z) > 2 || city.solve(x, z, .3, floorAt(x, z), floorAt(x, z) + 2).hit;
          if (blocked) { prev = null; continue; }
          const y = floorAt(x, z); posts.push([x, y, z]); allBoxes.push({ x0: x - .09, x1: x + .09, y0: y, y1: y + 4.6, z0: z - .09, z1: z + .09 });
          const top = V(x, y + 4.6, z); Z.frames[(z / 14) & 1 ? 'star' : 'crescent'].push(at(x, y + 5.05, z, PI / 2, .9).clone()); Z.box.expandByPoint(V(x, y + 5.6, z));
          if (prev) string(Z, prev, top, .55, 'fairy'); prev = top;
          if (((z + 150) / 14) % 2 === 0) hangOn(Z, V(x + (x < 320 ? .42 : -.42), y + 3.9, z), 0, .7, 'malak', { swing: .03 }), cord(Z, V(x, y + 3.9, z), V(x + (x < 320 ? .42 : -.42), y + 3.9, z));
        } } }
    // ---------- lanterns on stands at the gate, the mall, the cafes, the square and the river walk
    const standing = zone('stands');
    for (const [x, z, size, design] of STANDS) stand(standing, x, z, size, design, 2.5);
    // ---------- the great lantern between two columns, with bulb ropes running from their heads
    const giantZone = zone('great'), giant = new THREE.Group(); giant.name = 'great-fanoos'; giant.position.set(GIANT.x, GIANT.y, GIANT.z); group.add(giant);
    const swing = new THREE.Group(); giant.add(swing);
    for (const { geo, mat } of giantModel) { const m = new THREE.Mesh(geo, mat); m.scale.setScalar(GIANT.size); m.position.y = -.97 * GIANT.size; m.castShadow = false; m.name = 'great-fanoos'; swing.add(m); }
    const masts = [];
    for (const side of [-1, 1]) {
      const x = GIANT.x + side * GIANT.mast, y = floorAt(x, GIANT.z); masts.push(at(x, y, GIANT.z).clone().scale(V(1, GIANT.tall, 1))); allBoxes.push({ x0: x - .46, x1: x + .46, y0: y, y1: y + 16.6, z0: GIANT.z - .46, z1: GIANT.z + .46 }); circles.push({ x, z: GIANT.z, r: .46 });
      const top = V(x, y + 16.35, GIANT.z), hook = V(GIANT.x, GIANT.y, GIANT.z);
      string(giantZone, top, hook, .35, 'bulbs'); cord(giantZone, V(x, y + 16.6, GIANT.z), V(GIANT.x, GIANT.y + .02, GIANT.z));
      for (const dz of [-9, 9]) { const foot = V(x - side * 1.0, 5.6, GIANT.z + dz); string(giantZone, top.clone().setY(y + 10), foot, .8, 'bulbs'); cord(giantZone, foot, V(foot.x, y, foot.z)); string(giantZone, top.clone().setY(y + 7), V(foot.x, 4.2, foot.z), .5, 'flags');
        allBoxes.push({ x0: foot.x - .06, x1: foot.x + .06, y0: y, y1: 5.6, z0: foot.z - .06, z1: foot.z + .06 }); posts.push([foot.x, y, foot.z, 5.6 / 4.6]); }
      for (const [dy, size] of [[10.8, 1.5], [7.4, 1.2]]) { cord(giantZone, V(x, y + dy, GIANT.z), V(x - side * .8, y + dy, GIANT.z)); hangOn(giantZone, V(x - side * .8, y + dy, GIANT.z), .1, size, dy > 9 ? 'burg' : 'mokhammas'); }
    }

    // ---------- turn the bundles into meshes
    const geo = (buf, attrs) => { const g = new THREE.BufferGeometry(); buf.forEach((a, i) => g.setAttribute(attrs[i][0], new THREE.Float32BufferAttribute(a, attrs[i][1]))); g.computeVertexNormals(); g.computeBoundingSphere(); return g; };
    const instanced = (parent, model, list) => { for (const { geo: g, mat } of model) { const m = new THREE.InstancedMesh(g, mat, list.length); list.forEach((x, i) => m.setMatrixAt(i, x)); m.computeBoundingSphere(); m.castShadow = false; parent.add(m); } };
    const frameModels = { crescent: crescentM, star: starM, bracket: bracketM, stand: standM };
    for (const Z of zones) {
      const g = new THREE.Group(); g.name = 'decor-' + Z.id; group.add(g); Z.group = g;
      if (Z.cord.length) { const c = new THREE.BufferGeometry(); c.setAttribute('position', new THREE.Float32BufferAttribute(Z.cord, 3)); g.add(new THREE.LineSegments(c, cordMat)); }
      if (Z.paper[0].length) g.add(new THREE.Mesh(geo(Z.paper, [['position', 3], ['color', 3], ['aSway', 1]]), paperMat));
      if (Z.tinsel[0].length) g.add(new THREE.Mesh(geo(Z.tinsel, [['position', 3], ['color', 3], ['aSway', 1]]), tinselMat));
      if (Z.cloth[0].length) g.add(new THREE.Mesh(geo(Z.cloth, [['position', 3], ['uv', 2], ['aSway', 1]]), clothMat));
      if (Z.bulbs.length) { const m = new THREE.InstancedMesh(bulbGeo, bulbMat, Z.bulbs.length); Z.bulbs.forEach(([x, y, z, c], i) => { m.setMatrixAt(i, at(x, y, z)); m.setColorAt(i, col.set(c)); }); m.computeBoundingSphere(); g.add(m); }
      for (const [k, list] of Object.entries(Z.frames)) if (list.length) instanced(g, frameModels[k], list);
      Z.box.getCenter(pv); Z.c = pv.clone(); Z.r = Z.box.getSize(sv).length() / 2;
    }
    instanced(giantZone.group, mastM, masts);
    { const m = new THREE.InstancedMesh(new THREE.CylinderGeometry(.05, .075, 4.6, 10), new THREE.MeshStandardMaterial({ color: 0x1b2b26, roughness: .45, metalness: .65 }), posts.length); posts.forEach(([x, y, z, k = 1], i) => m.setMatrixAt(i, M.compose(pv.set(x, y + 2.3 * k, z), q.identity(), sv.set(1, k, 1)))); m.computeBoundingSphere(); group.add(m); }
    // glows of the frames and of the great lantern
    const hp = [], hc = [], hs = [];
    const glow = (x, y, z, c, s) => { hp.push(x, y, z); hc.push(...c); hs.push(s); };
    for (const Z of zones) for (const k of ['crescent', 'star']) for (const m of Z.frames[k]) { const p = V(0, 0, 0).setFromMatrixPosition(m); glow(p.x, p.y, p.z, [.9, .6, .22], 2.0); }
    const frameHalo = halos(new Float32Array(hp), new Float32Array(hc), new Float32Array(hs)); group.add(frameHalo);
    const great = halos(new Float32Array([GIANT.x, GIANT.y - 4.8, GIANT.z, GIANT.x, GIANT.y - 3, GIANT.z]), new Float32Array([.75, .45, .18, .6, .4, .2]), new Float32Array([18, 8]), 360); group.add(great);

    const field = new Field(group, kit, lamps);
    // ---------- light on the ground, through the city's lamp map (no real lights)
    const lampList = [[GIANT.x, GIANT.z, 19, .66, .42, .18, 0], ...warm];
    let n = 0; for (const l of lamps) if (l.size >= .8 || n++ % 3 === 0) lampList.push([l.x, l.z, 2.4 + l.size * 1.8, .24, .14, .05, max(0, l.y - 5.5)]);

    // ---------- send everything to the graphics chip before it is first seen
    for (const t of [cloth, kit.paint, kit.flame, kit.wear]) R.initTexture(t);
    const all = []; group.traverse(o => { if (o.geometry) all.push(o); });
    const was = all.map(o => [o.visible, o.count]); for (const o of all) { o.visible = true; if (o.count === 0) o.count = 1; }
    group.visible = true; try { await R.compileAsync(group, cam, S); } catch (err) { console.warn('decor: compile', err.message); } group.visible = on;
    all.forEach((o, i) => { o.visible = was[i][0]; if (was[i][1] !== undefined) o.count = was[i][1]; });
    return { warmup: all.slice(), warming: [], group, zones, field, kit, swing, great, frameHalo, lampList, tick, bulbMat, lamps, posts };
  }

  const lampsOn = v => { if (!built) return; const L = built.lampList; if (v) { if (!lampsExtra.includes(L[0])) lampsExtra.push(...L); } else for (const e of L) { const i = lampsExtra.indexOf(e); if (i >= 0) lampsExtra.splice(i, 1); } };
  const solid = v => { boxes.length = 0; if (v) boxes.push(...allBoxes); };
  const ownCircles = []; // circles are kept aside while off
  async function set(v) {
    on = !!v;
    if (on) {
      if (!built) { building ||= build(); try { built = await building; } catch (err) { console.warn('decor: could not build', err.message); on = false; building = null; return; } ownCircles.push(...circles); }
      if (!on) return;
      built.group.visible = true; solid(true); circles.length = 0; circles.push(...ownCircles); lampsOn(true);
    } else { if (built) built.group.visible = false; solid(false); circles.length = 0; lampsOn(false); }
  }

  return {
    set, places, solids: { boxes, circles },
    step(dt) { if (!on || !built) return; time += dt; lampsOn(true); },
    draw(dt) {
      if (!on || !built) return; const B = built, night = clock.night || 0, h = clock.hour ?? 12;
      B.tick.value += dt || 0; const t = B.tick.value, c = cam.position;
      for (const [o, culled, vis, count] of B.warming.splice(0)) { o.frustumCulled = culled; o.visible = vis; if (count !== undefined) o.count = count; }
      for (const Z of B.zones) Z.group.visible = Z.id === 'great' || hypot(Z.c.x - c.x, Z.c.z - c.z) - Z.r < 170;
      B.field.update(cam, t);
      B.swing.rotation.z = .014 * sin(t * .62); B.swing.rotation.x = .010 * sin(t * .47 + 1); B.swing.rotation.y = .12 * sin(t * .11);
      const lit = min(1, smooth(.02, .5, night) + smooth(16.8, 18.2, h) * (1 - smooth(18.2, 19, h)) * .6);
      B.kit.glass.emissiveIntensity = .14 + lit * .95;
      B.bulbMat.color.setScalar(.5 + lit * 1.2);
      R.getDrawingBufferSize(size);
      // send a few shapes a frame: each is drawn once, out of view or not
      for (const o of B.warmup.splice(0, 3)) { B.warming.push([o, o.frustumCulled, o.visible, o.count]); o.frustumCulled = false; o.visible = true; o.parent.visible = true; if (o.count === 0) { o.setMatrixAt(0, ZERO); o.instanceMatrix.needsUpdate = true; o.count = 1; } }
      for (const [p, k] of [[B.field.halo, .6], [B.frameHalo, .6], [B.great, .6]]) { p.material.uniforms.k.value = k * lit; p.material.uniforms.h.value = size.y; p.visible = lit > .02; }
    },
    key() { return false; },
    reset() {},
    get state() { return { on, built: !!built, lanterns: built?.lamps.length, B: built }; },
    ready: () => building || Promise.resolve(),
  };

}
const size = new THREE.Vector2(), ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
