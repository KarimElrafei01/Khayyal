// Writes the .sculta sources of the decorations:  node decor-gen.mjs
// Then:  sculta eval --strict --scene --out ../decor-<name>.glb < decor-<name>.sculta
import fs from 'node:fs';
const { sin, cos, PI, hypot } = Math, TAU = PI * 2;
const f = v => (Math.abs(v) < 5e-5 ? 0 : +v.toFixed(4));
const P = p => `(${p.map(f).join(',')})`;
const metal = (name, c, r = .34, m = .9) => `mat("metal_${name}", color=(${c.join(',')}), metallic=${m}, roughness=${r})`;
const BRASS = metal('brass', [.83, .62, .24]), IRON = metal('iron', [.09, .08, .08], .55, .75), GREEN = metal('green', [.07, .25, .19], .45, .5), GOLD = metal('gold', [.93, .72, .26], .28);
const LIGHT = c => `mat("glass_${c[0]}", color=(${c.slice(1).join(',')}), roughness=0.3)`;
const WARM = LIGHT(['warm', 1, .74, .34]), RUBY = LIGHT(['ruby', .9, .1, .1]);

function file(name, build) {
  let id = 0; const out = [];
  const add = (expr, m) => out.push(`m${id++} = ${expr} | ${m}`);
  // a round bar along a list of points (in the x z plane unless y is given), straight piece by piece
  const bar = (pts, r, m, segs = 6) => { for (let i = 0; i + 1 < pts.length; i++) { const a = pts[i], b = pts[i + 1], v = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = hypot(...v); if (l < 1e-4) continue;
    add(`cyl(${f(r)}, ${f(l + r)}, segs=${segs}, at=${P([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2])}, rot=(0,${f(Math.acos(Math.max(-1, Math.min(1, v[2] / l))) * 180 / PI)},${f(Math.atan2(v[1], v[0]) * 180 / PI)}))`, m); } };
  build(add, bar);
  fs.writeFileSync(new URL(`decor-${name}.sculta`, import.meta.url), `# ${name}: written by decor-gen.mjs\n` + out.join('\n') + '\n');
}
const arc = (cx, cz, r, a0, a1, n, y = 0) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [cx + r * cos(a), y, cz + r * sin(a)]; });
const star = (cx, cz, R, r, n, a0 = PI / 2, y = 0) => Array.from({ length: n * 2 + 1 }, (_, i) => { const a = a0 + PI * i / n, k = i % 2 ? r : R; return [cx + k * cos(a), y, cz + k * sin(a)]; });

// the lit crescent with a star in its arms: 1 m tall, centred, hangs from z = 0.5
file('crescent', (add, bar) => {
  const outer = arc(0, 0, .42, PI * .30, PI * 1.80, 30), a = outer[0], b = outer.at(-1);
  // the inner curve: a circle through both horns, its centre pushed towards the opening
  const mx = (a[0] + b[0]) / 2, mz = (a[2] + b[2]) / 2, d = hypot(mx, mz), ux = mx / d, uz = mz / d, half = hypot(a[0] - mx, a[2] - mz), R = .345, k = Math.sqrt(R * R - half * half), cx = mx + ux * k, cz = mz + uz * k;
  const an = p => Math.atan2(p[2] - cz, p[0] - cx); let a0 = an(a), a1 = an(b); while (a1 < a0) a1 += TAU; const inner = arc(cx, cz, R, a0, a1, 30);
  for (const y of [-.028, .028]) { const at = l => l.map(p => [p[0], y, p[2]]); bar(at(outer), .011, GOLD); bar(at(inner), .011, GOLD); }
  for (let i = 0; i <= 30; i += 3) { bar([[outer[i][0], -.028, outer[i][2]], [outer[i][0], .028, outer[i][2]]], .006, GOLD); }
  for (let i = 0; i < 30; i += 3) { bar([outer[i], inner[i + 1.0]], .0055, GOLD); bar([inner[i + 1], outer[i + 3]], .0055, GOLD); }
  for (let i = 1; i < 30; i++) { const p = outer[i], q = inner[i], m = [(p[0] + q[0]) / 2, 0, (p[2] + q[2]) / 2]; add(`sphere(0.017, segs=8, rings=5, at=${P(m)})`, WARM); }
  const sx = ux * .2, sz = uz * .2, s = star(sx, sz, .15, .065, 8);
  bar(s, .009, GOLD); bar(star(sx, sz, .08, .04, 8, PI / 2 + PI / 8), .006, GOLD); add(`sphere(0.038, segs=12, rings=8, at=${P([sx, 0, sz])})`, WARM);
  bar([[sx, 0, sz + .15], [0, 0, .5]], .004, IRON); bar([[0, 0, .42], [0, 0, .5]], .004, IRON);
});

// an eight-pointed star lantern frame (two squares crossed) with a lit heart: 1 m across, hangs from z = 0.5
file('star', (add, bar) => {
  for (const y of [-.05, .05]) { bar(star(0, 0, .44, .30, 8, PI / 2, y), .012, BRASS); bar(star(0, 0, .24, .17, 8, PI / 2 + PI / 8, y), .008, BRASS); }
  const o = star(0, 0, .44, .30, 8), i = star(0, 0, .24, .17, 8, PI / 2 + PI / 8);
  for (let k = 0; k < 16; k++) { bar([[o[k][0], -.05, o[k][2]], [o[k][0], .05, o[k][2]]], .008, BRASS); bar([[o[k][0], 0, o[k][2]], [i[k][0], 0, i[k][2]]], .005, BRASS); }
  for (let k = 0; k < 16; k += 2) add(`sphere(0.022, segs=8, rings=5, at=${P([o[k][0], 0, o[k][2]])})`, WARM);
  add(`sphere(0.09, segs=14, rings=10, at=(0,0,0))`, RUBY); bar([[0, 0, .44], [0, 0, .5]], .006, IRON);
});

// a wrought-iron bracket: wall plate at x = 0, arm out along +x to the hook at (0.5, 0), scrolls under it
file('bracket', (add, bar) => {
  add(`box(0.02, 0.09, 0.34, at=(0.01,0,-0.12))`, IRON); for (const z of [.02, -.26]) add(`sphere(0.014, segs=8, rings=5, at=(0.022,0,${z}))`, IRON);
  bar([[0, 0, 0], [.53, 0, 0]], .013, IRON); bar([[.02, 0, -.27], [.36, 0, -.012]], .009, IRON);
  bar(arc(.11, -.085, .07, PI * .5, PI * 2.2, 16), .006, IRON); bar(arc(.11, -.085, .032, PI * 2.2, PI * 3.4, 10), .005, IRON);
  bar(arc(.40, -.055, .045, PI * .5, PI * 2.1, 14), .0055, IRON); bar(arc(.53, .022, .022, -PI * .5, PI * .9, 10), .006, IRON);
  add(`sphere(0.016, segs=8, rings=5, at=(0.5,0,-0.018))`, IRON);
});

// the column that carries the great lantern: stone drum, octagonal green steel shaft with brass collars, a crescent on top. 1 = 1 m
file('mast', (add, bar) => {
  const stone = 'mat("stone_base", color=(0.66,0.56,0.42), roughness=0.9)';
  add(`revolve([(0,0),(0.5,0),(0.5,0.16),(0.44,0.2),(0.44,0.62),(0.49,0.66),(0.49,0.76),(0,0.76)], segs=8)`, stone);
  add(`revolve([(0,0.76),(0.3,0.76),(0.26,0.95),(0.19,1.1),(0.17,1.25),(0,1.25)], segs=16)`, GREEN);
  add(`revolve([(0,1.25),(0.15,1.25),(0.085,13.2),(0,13.2)], segs=8)`, GREEN);
  for (let k = 0; k < 8; k++) { const a = TAU * k / 8, r0 = .155, r1 = .09; bar([[r0 * cos(a), r0 * sin(a), 1.25], [r1 * cos(a), r1 * sin(a), 13.2]], .011, BRASS, 5); }
  for (const z of [1.25, 1.42, 4, 7, 10, 12.6, 13.2]) { const r = .15 - (z - 1.25) / 11.95 * .065; add(`revolve([(0,${f(z - .06)}),(${f(r + .02)},${f(z - .06)}),(${f(r + .055)},${f(z)}),(${f(r + .02)},${f(z + .06)}),(0,${f(z + .06)})], segs=16)`, BRASS); }
  add(`revolve([(0,13.26),(0.13,13.3),(0.17,13.45),(0.08,13.6),(0.03,13.68),(0.06,13.76),(0,13.84)], segs=16)`, BRASS);
  bar(arc(0, 14.08, .2, -PI * .25, PI * 1.25, 22), .028, GOLD); add(`sphere(0.05, segs=10, rings=6, at=(0,0,14.1))`, GOLD);
});

// a stepped wooden stand for a lantern on the pavement: 1 = 1 m, top at z = 0.3
file('stand', (add, bar) => {
  const wood = 'mat("wood_dark", color=(0.33,0.19,0.09), roughness=0.55)';
  add(`revolve([(0,0),(0.34,0),(0.34,0.05),(0.3,0.07),(0.25,0.09),(0.22,0.2),(0.26,0.23),(0.29,0.26),(0.29,0.3),(0,0.3)], segs=8)`, wood);
  for (let k = 0; k < 8; k++) { const a = TAU * k / 8; add(`sphere(0.016, segs=8, rings=5, at=${P([.3 * cos(a), .3 * sin(a), .265])})`, BRASS); bar([[.245 * cos(a), .245 * sin(a), .09], [.215 * cos(a), .215 * sin(a), .2]], .008, BRASS); }
});
