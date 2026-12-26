// Writes the .sculta sources of the Ramadan lanterns next to this file:  node fanoos-gen.mjs
// Then build each one from web/parts/ramadan/src:  sculta eval --strict --scene --out ../fanoos-<name>.glb < fanoos-<name>.sculta
// Every lantern is 1 m from the lowest drop to the top of its hanging ring, stands on z = 0 and is scaled in the game.
// Metal and glass keep their colour in the material; the game bakes it into vertex colours, so each lantern is two draw calls.
import fs from 'node:fs';
const { sin, cos, PI, min, max } = Math, TAU = PI * 2;
const f = v => (Math.abs(v) < 5e-5 ? 0 : +v.toFixed(4));
const P = p => `(${p.map(f).join(',')})`, L = list => `[${list.map(P).join(',')}]`;
const METAL = { brass: [.83, .62, .24], copper: [.72, .42, .24], silver: [.78, .76, .70], antique: [.55, .40, .18] };
const GLASS = { red: [.86, .09, .07], green: [.05, .62, .27], blue: [.07, .28, .82], amber: [1, .62, .06], purple: [.52, .12, .66], teal: [.03, .60, .66], white: [.96, .90, .72] };

// ---------- the designs. body: [radius, height] rings of the glazed part; cap: the pierced dome above; foot: the base below
export const DESIGNS = {
  // the tower lantern (fanoos burg): tall, six sides, tall ribbed dome
  burg: { n: 6, metal: 'brass', glass: ['red', 'green', 'blue'], body: [[.115, .25], [.135, .66]], cap: [[.17, .675], [.135, .69], [.105, .74], [.085, .80], [.045, .845], [.022, .865]], foot: [[.13, .235], [.10, .20], [.055, .17], [.085, .14], [.04, .12]], lattice: 'arch' },
  // the king (malak / farouk): eight sides opening upwards under a wide crown
  malak: { n: 8, metal: 'silver', glass: ['blue', 'amber'], body: [[.10, .24], [.195, .63]], cap: [[.235, .645], [.20, .675], [.175, .72], [.11, .775], [.075, .80], [.09, .83], [.055, .865]], foot: [[.115, .225], [.085, .20], [.06, .17], [.11, .13], [.095, .115]], lattice: 'star', crown: true },
  // the melon (shaq el-batteekha): a round ribbed belly of little panes
  batteekha: { n: 10, metal: 'copper', glass: ['amber', 'red', 'green', 'red', 'blue'], body: [[.095, .23], [.175, .31], [.215, .43], [.20, .54], [.145, .63], [.08, .69]], cap: [[.11, .70], [.09, .72], [.085, .765], [.06, .81], [.025, .855]], foot: [[.11, .215], [.075, .19], [.05, .16], [.075, .13], [.035, .11]], lattice: 'none' },
  // the diamond (mokhammas): five sides, two pyramids base to base
  mokhammas: { n: 5, metal: 'antique', glass: ['teal', 'purple'], body: [[.07, .22], [.23, .47], [.085, .70]], cap: [[.12, .71], [.085, .735], [.07, .785], [.035, .83], [.018, .855]], foot: [[.095, .205], [.06, .18], [.04, .15], [.06, .125], [.03, .11]], lattice: 'diamond' },
  // the father of children (abu el-welad): a big one with four small ones on its shoulders
  abuwelad: { n: 6, metal: 'brass', glass: ['green', 'amber', 'red'], body: [[.105, .25], [.15, .60]], cap: [[.185, .615], [.15, .64], [.12, .70], [.09, .745], [.095, .785], [.05, .84], [.022, .865]], foot: [[.12, .235], [.09, .205], [.05, .175], [.08, .145], [.038, .125]], lattice: 'arch', welad: 4 },
  // the giant: two storeys of glass, sixteen sides of work
  giant: { n: 8, metal: 'brass', glass: ['red', 'blue', 'green', 'amber'], body: [[.105, .20], [.17, .30], [.19, .52]], upper: [[.15, .575], [.125, .70]], cap: [[.175, .715], [.14, .73], [.135, .755], [.115, .80], [.065, .845], [.07, .865], [.03, .895]], foot: [[.12, .185], [.09, .16], [.055, .135], [.085, .105], [.035, .09]], lattice: 'arch', crown: true, giant: true },
};

function build(name, d, near) {
  const out = [], n = d.n, col = k => `color=(${METAL[k].join(',')})`;
  const metal = `mat("metal_${d.metal}", ${col(d.metal)}, metallic=0.9, roughness=0.34)`, dark = `mat("metal_antique", ${col('antique')}, metallic=0.9, roughness=0.45)`;
  let id = 0; const add = (expr, m = metal) => out.push(`m${id++} = ${expr} | ${m}`);
  const V = (k, r, z, a0 = 0) => [r * cos(a0 + TAU * k / n), r * sin(a0 + TAU * k / n), z];
  // a point on face k: u across (0..1), between ring a and ring b at t, pushed out by o
  const F = (k, a, b, u, t, o = 0) => {
    const r = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t, p = V(k, r, z), q = V(k + 1, r, z), m = TAU * (k + .5) / n;
    return [p[0] + (q[0] - p[0]) * u + cos(m) * o, p[1] + (q[1] - p[1]) * u + sin(m) * o, z];
  };
  // a bent bar: one short round rod per straight piece, a little long so the joints close
  const tube = (pts, r, m) => { for (let i = 0; i + 1 < pts.length; i++) { const a = pts[i], b = pts[i + 1], v = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...v); if (l < 1e-4) continue;
    add(`cyl(${f(r)}, ${f(l + r)}, segs=${near ? 6 : 4}, at=${P([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2])}, rot=(0,${f(Math.acos(max(-1, min(1, v[2] / l))) * 180 / PI)},${f(Math.atan2(v[1], v[0]) * 180 / PI)}))`, m); } };
  const ring = (r, z, t) => add(`torus(${f(r)}, ${f(t)}, segs=${n}, rings=${near ? 8 : 4}, at=(0,0,${f(z)}))`);
  const rib = near ? (d.giant ? .0058 : .0075) : (d.giant ? .007 : .010);
  const glazed = [d.body, ...(d.upper ? [d.upper] : [])]; let gi = 0;
  for (const body of glazed) {
    for (let s = 0; s + 1 < body.length; s++) {
      const a = body[s], b = body[s + 1];
      for (let k = 0; k < n; k++) {
        const g = d.glass[(k + s * (d.lattice === 'none' ? 0 : 1) + gi) % d.glass.length];
        add(`sheet([${L([F(k, a, b, 0, 0, -.004), F(k, a, b, 1, 0, -.004)])},${L([F(k, a, b, 0, 1, -.004), F(k, a, b, 1, 1, -.004)])}], t=0.003)`, `mat("glass_${g}", color=(${GLASS[g].join(',')}), roughness=0.15)`);
        if (!near) continue;
        const w = rib * (d.giant ? .36 : .42), S = (u, t) => F(k, a, b, u, t, .002), line = pts => tube(pts.map(p => S(...p)), w);
        if (d.lattice === 'arch') { // a pointed (keel) arch with its two legs, a small rosette in the head
          line([[.14, .03], [.14, .62], [.19, .76], [.32, .86], [.5, .96], [.68, .86], [.81, .76], [.86, .62], [.86, .03]]);
          line(Array.from({ length: 9 }, (_, i) => [.5 + .16 * cos(TAU * i / 8), .60 + .09 * sin(TAU * i / 8)]));
          line([[.14, .14], [.5, .34], [.86, .14]]); line([[.5, .34], [.5, .51]]);
          if (d.giant) { line([[.14, .30], [.5, .10], [.86, .30]]); line([[.26, .03], [.26, .60], [.5, .84], [.74, .60], [.74, .03]]); }
        } else if (d.lattice === 'star') { // the eight-pointed star of the tent makers
          line(Array.from({ length: 17 }, (_, i) => { const R = i % 2 ? .19 : .38, t = TAU * i / 16; return [.5 + R * cos(t), .55 + R * .66 * sin(t)]; }));
          line([[.5, .05], [.5, .29]]); line([[.5, .81], [.5, .97]]); line([[.1, .12], [.5, .29], [.9, .12]]);
        } else if (d.lattice === 'diamond') {
          line([[.5, .05], [.82, .5], [.5, .95], [.18, .5], [.5, .05]]); line([[.5, .25], [.68, .5], [.5, .75], [.32, .5], [.5, .25]]);
        }
      }
      for (let k = 0; k < n; k++) tube([V(k, a[0], a[1]), V(k, b[0], b[1])], rib);
    }
    for (let s = 0; s < body.length; s++) ring(body[s][0], body[s][1], s === 0 || s === body.length - 1 ? rib * 1.7 : rib * .8);
    // scalloped hem under the top ring and above the bottom one
    if (near) for (const [e, o, dz] of [[body.length - 1, body.length - 2, -1], [0, 1, 1]]) for (let k = 0; k < n; k++) {
      const [r, z] = body[e], h = min(.03, Math.abs(body[o][1] - z) * .3), m = d.giant ? 3 : 2, p = V(k, r + .004, z), q = V(k + 1, r + .004, z);
      for (let j = 0; j < m; j++) tube(Array.from({ length: 7 }, (_, i) => { const t = (j + i / 6) / m; return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, z + dz * h * sin(PI * i / 6)]; }), rib * .42);
    }
    gi++;
  }
  // the gallery between the two storeys of the giant
  if (d.upper) { const [r0, z0] = d.body.at(-1), [r1, z1] = d.upper[0]; add(`revolve([(0,${f(z0)}),(${f(r0 + .012)},${f(z0)}),(${f(r0 + .02)},${f(z0 + .012)}),(${f(r1)},${f(z1)}),(0,${f(z1)})], segs=${n})`);
    for (let k = 0; k < n * 2; k++) { const a = PI * k / n, r = (r0 + .02) * (k % 2 ? cos(PI / n) : 1); add(`sphere(0.011, segs=10, rings=6, at=${P([r * cos(a), r * sin(a), z0 + .012])})`, dark); add(`cone(0.0065, 0, 0.035, segs=8, at=${P([r * cos(a), r * sin(a), z0 - .025])}, rot=(180,0,0))`, dark); } }
  // ---- the dome above: a thin spun and pierced shell
  // made of flat tin panels, one per face per band, each pierced on its own
  const shell = (prof, holes) => {
    for (let s = 0; s + 1 < prof.length; s++) for (let k = 0; k < n; k++) {
      const a = prof[s], b = prof[s + 1], q = (r, z, j) => V(k + j, r, z), body = `sheet([${L([q(a[0], a[1], 0), q(a[0], a[1], 1)])},${L([q(b[0], b[1], 0), q(b[0], b[1], 1)])}], t=0.004)`;
      const mine = holes.filter(h => h[6] === s && h[7] === k);
      if (!mine.length) add(body);
      else add(`${body} | cut([${mine.map(([x, y, z, ang, hr, seg]) => `cyl(${f(hr)}, 0.05, segs=${seg}, at=${P([x, y, z])}, rot=(0,90,${f(ang * 180 / PI)}))`).join(', ')}])`);
    }
  };
  const holes = (prof, rows) => { const list = []; for (const [s, t, size, seg, per] of rows) { const a = prof[s], b = prof[s + 1]; if (!a || !b) continue; const r = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t;
      for (let k = 0; k < n; k++) for (let j = 0; j < per; j++) { const u = (j + 1) / (per + 1), p = V(k, r, z), q = V(k + 1, r, z), x = p[0] + (q[0] - p[0]) * u, y = p[1] + (q[1] - p[1]) * u; list.push([x, y, z, TAU * (k + .5) / n, size, seg, s, k]); } } return list; };
  const k = d.giant ? .78 : 1;
  shell(d.cap, near ? holes(d.cap, [[1, .5, .011 * k, 4, 2], [2, .35, .014 * k, 12, 1], [2, .75, .007 * k, 8, 2], [3, .5, .008 * k, 4, 1]]) : []);
  shell(d.foot.slice().reverse(), near ? holes(d.foot.slice().reverse(), [[2, .5, .008 * k, 4, 1], [3, .5, .009 * k, 8, 2]]) : []);
  for (const [r, z] of [d.cap[0], d.cap[1], d.foot[0]]) ring(r, z, rib * 1.1);
  for (let j = 0; j < n; j++) { tube(d.cap.slice(1).map(([r, z]) => V(j, r + .002, z)), rib * .7); tube(d.foot.map(([r, z]) => V(j, r + .002, z)), rib * .7); }
  if (d.crown) for (let j = 0; j < n; j++) { const [r, z] = d.cap[0], p = V(j, r, z), q = V(j + 1, r, z), m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
    tube([p, [p[0] * .25 + m[0] * .75, p[1] * .25 + m[1] * .75, z + .022], [m[0] * 1.04, m[1] * 1.04, z + .052], [q[0] * .25 + m[0] * .75, q[1] * .25 + m[1] * .75, z + .022], q], rib * .55);
    if (near) add(`sphere(0.0095, segs=10, rings=6, at=${P([m[0] * 1.04, m[1] * 1.04, z + .056])})`, dark); }
  // ---- knob, crescent and the ring it hangs from; the drop under the foot
  const top = d.cap.at(-1)[1], bot = d.foot.at(-1)[1];
  add(`revolve([(0,${f(top - .006)}),(0.026,${f(top)}),(0.012,${f(top + .012)}),(0.028,${f(top + .028)}),(0.009,${f(top + .042)}),(0.008,${f(top + .05)}),(0,${f(top + .052)})], segs=${near ? 16 : 8})`);
  const cz = min(.945, top + .072), cr = .026;
  tube(Array.from({ length: near ? 13 : 7 }, (_, i) => { const a = -PI * .5 + PI * 1.55 * i / (near ? 12 : 6) - PI * .28; return [cr * cos(a), 0, cz + cr * sin(a)]; }), .0065);
  add(`torus(0.024, 0.006, segs=${near ? 16 : 8}, rings=${near ? 8 : 4}) | rot(90,0,0) | move(0,0,0.97)`);
  tube([[0, 0, top + .03], [0, 0, .947]], .0045);
  add(`revolve([(0,${f(bot - .085)}),(0.014,${f(bot - .06)}),(0.022,${f(bot - .042)}),(0.008,${f(bot - .026)}),(0.03,${f(bot - .008)}),(0.04,${f(bot + .004)}),(0,${f(bot + .006)})], segs=${near ? 16 : 6})`);
  if (near) for (let j = 0; j < n; j++) { const [r, z] = d.foot[0], p = V(j, r, z); tube([p, [p[0], p[1], z - .035]], .0022, dark); add(`sphere(0.0085, segs=10, rings=6, at=${P([p[0], p[1], z - .042])})`, dark); }
  // the lamp inside
  add(`sphere(0.03, segs=10, rings=8, at=(0,0,${f((d.body[0][1] + d.body.at(-1)[1]) / 2)}))`, `mat("glass_white", color=(${GLASS.white.join(',')}), roughness=0.3)`);
  // ---- the four children of abu el-welad, on curled arms at the shoulders
  if (d.welad) for (let j = 0; j < 4; j++) {
    const a = TAU * j / 4 + PI / 6, R = .30, x = R * cos(a), y = R * sin(a), z = .40, s = .30, h = 6, r0 = .115 * s, r1 = .15 * s, za = z, zb = z + .55 * s;
    const W = (i, r, zz) => [x + r * cos(TAU * i / h), y + r * sin(TAU * i / h), zz];
    tube([[.14 * cos(a), .14 * sin(a), .60], [.22 * cos(a), .22 * sin(a), .675], [.29 * cos(a), .29 * sin(a), .66], [x, y, zb + .115 * s + .01]], .006);
    for (let i = 0; i < h; i++) {
      const g = d.glass[(i + j) % d.glass.length];
      add(`sheet([${L([W(i, r0, za), W(i + 1, r0, za)])},${L([W(i, r1, zb), W(i + 1, r1, zb)])}], t=0.002)`, `mat("glass_${g}", color=(${GLASS[g].join(',')}), roughness=0.15)`);
      tube([W(i, r0, za), W(i, r1, zb)], near ? .0032 : .0048);
    }
    add(`torus(${f(r0)}, 0.0055, segs=6, rings=4, at=${P([x, y, za])})`); add(`torus(${f(r1)}, 0.0055, segs=6, rings=4, at=${P([x, y, zb])})`);
    add(`revolve([(${f(r1 * 1.25)},0),(${f(r1 * .8)},0.02),(0.014,0.045),(0.004,0.06),(0,0.062)], segs=6) | move(${f(x)},${f(y)},${f(zb)})`);
    add(`revolve([(0,-0.055),(0.008,-0.04),(0.004,-0.028),(${f(r0)},0),(0,0.002)], segs=6) | move(${f(x)},${f(y)},${f(za)})`);
  }
  return `# ${name}${near ? '' : ' (far-off version)'}: written by fanoos-gen.mjs\n` + out.join('\n') + '\n';
}
for (const [name, d] of Object.entries(DESIGNS)) for (const near of [true, false]) {
  if (d.giant && !near) continue;
  fs.writeFileSync(new URL(`fanoos-${name}${near ? '' : '-mid'}.sculta`, import.meta.url), build(name, d, near));
}
