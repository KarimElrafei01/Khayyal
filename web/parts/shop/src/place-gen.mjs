// Writes the .sculta sources of the hero shop:  node place-gen.mjs
// Then, from this folder:  sculta eval --strict --scene --out ../place-<name>.glb < place-<name>.sculta
// Coordinates here are the game's: x across the front, y up, z out of the front. The shop: 12 m wide (x -6..6), 8 m deep (z -8..0).
// Material names are "<finish>_<n>"; mods/shop/place.js gives each finish its textures.
import fs from 'node:fs';
const { sin, cos, PI, hypot, min, max, round } = Math, TAU = PI * 2;
const f = v => (Math.abs(v) < 5e-5 ? 0 : +v.toFixed(4));
const FIN = {
  stone: [.74, .64, .47, 0, .9], stonedark: [.46, .38, .28, 0, .92], wood: [.23, .12, .06, 0, .55], wood2: [.42, .24, .11, 0, .5], brass: [.85, .63, .24, .95, .3],
  iron: [.08, .08, .09, .7, .5], marble: [.86, .83, .76, 0, .22], red: [.55, .06, .05, 0, .6], teal: [.04, .28, .28, 0, .45], steel: [.66, .68, .72, .95, .28],
  linen: [.72, .62, .44, 0, .9], leather: [.30, .14, .06, 0, .55], rope: [.60, .45, .22, 0, .85], glow: [1, .78, .42, 0, .4], paint: [.93, .88, .74, 0, .5],
};

function file(name, build) {
  let id = 0; const out = [];
  const mat = m => `mat("${m}_0", color=(${FIN[m].slice(0, 3).join(',')}), metallic=${FIN[m][3]}, roughness=${FIN[m][4]})`;
  const add = (expr, m) => out.push(`m${id++} = ${expr} | ${mat(m)}`);
  const S = (x, y, z) => `(${f(x)},${f(-z)},${f(y)})`;
  const g = {
    // box by centre and size; b = bevel width
    box(x, y, z, sx, sy, sz, m, b = 0, segs = 2) { add(`box(${f(sx)},${f(sz)},${f(sy)}, at=${S(x, y, z)})${b ? ` | bevel(all, ${f(b)}, segs=${segs})` : ''}`, m); },
    // upright cylinder / cone from y0 to y1
    cyl(x, y0, y1, z, r, m, segs = 20) { add(`cyl(${f(r)}, ${f(y1 - y0)}, segs=${segs}, at=${S(x, (y0 + y1) / 2, z)})`, m); },
    // turned shape: profile [[radius, height]] about an upright axis at (x, z)
    turn(x, y, z, prof, m, segs = 24) { add(`revolve([${prof.map(p => `(${f(p[0])},${f(p[1])})`).join(',')}], segs=${segs}) | move${S(x, y, z)}`, m); },
    // flat shape in the front plane (points [x, y]), from depth za to zb
    plate(pts, za, zb, m, b = 0) { add(`extrude2d([${pts.map(p => `(${f(p[0])},${f(p[1])})`).join(',')}], ${f(-max(za, zb))}, ${f(-min(za, zb))}, plane="xz")${b ? ` | bevel(all, ${f(b)}, segs=1)` : ''}`, m); },
    // flat shape seen from above (points [x, z]), from height y0 to y1
    slab(pts, y0, y1, m) { add(`extrude2d([${pts.map(p => `(${f(p[0])},${f(-p[1])})`).join(',')}], ${f(y0)}, ${f(y1)})`, m); },
    // round bar through points
    bar(pts, r, m, segs = 8) { for (let i = 0; i + 1 < pts.length; i++) { const a = pts[i], b = pts[i + 1], v = [b[0] - a[0], -(b[2] - a[2]), b[1] - a[1]], l = hypot(...v); if (l < 1e-4) continue;
      add(`cyl(${f(r)}, ${f(l + r * .6)}, segs=${segs}, at=${S((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2)}, rot=(0,${f(Math.acos(max(-1, min(1, v[2] / l))) * 180 / PI)},${f(Math.atan2(v[1], v[0]) * 180 / PI)}))`, m); } },
    ball(x, y, z, r, m, segs = 14) { add(`sphere(${f(r)}, segs=${segs}, rings=${round(segs * .6)}, at=${S(x, y, z)})`, m); },
    // ring facing the front
    hoop(x, y, z, R, r, m, segs = 24) { add(`torus(${f(R)}, ${f(r)}, segs=${segs}, rings=8) | rot(90,0,0) | move${S(x, y, z)}`, m); },
  };
  build(g);
  fs.writeFileSync(new URL(`place-${name}.sculta`, import.meta.url), `# ${name}: written by place-gen.mjs\n` + out.join('\n') + '\n');
  console.log(name, out.length);
}
const arcPts = (cx, cy, rx, ry, a0, a1, n) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [cx + rx * cos(a), cy + ry * sin(a)]; });

// ---------------------------------------------------------------- the stone front
file('front', g => {
  // four pilasters: stepped base, rusticated shaft, fluting, stepped capital
  for (const [x, w] of [[-5.72, .56], [-2.42, .44], [2.42, .44], [5.72, .56]]) {
    g.box(x, .16, .02, w + .16, .32, .44, 'stonedark', .025); g.box(x, .38, .01, w + .08, .12, .38, 'stone', .03);
    for (let i = 0; i < 9; i++) g.box(x, .62 + i * .31, -.06, w, .29, .3, i % 2 ? 'stone' : 'stone', .022, 1);
    for (const dx of [-.12, 0, .12]) g.box(x + dx * w * 2, 1.86, .1, .045, 2.5, .05, 'stone', .018, 1);
    g.box(x, 3.33, -.01, w + .05, .08, .36, 'stone', .015); g.box(x, 3.43, .01, w + .13, .09, .42, 'stone', .02); g.box(x, 3.535, .03, w + .22, .09, .48, 'stone', .02);
    // hanging stalactite drops under the capital, the old Cairo way
    for (let i = -2; i <= 2; i++) g.turn(x + i * w * .19, 3.17, .12, [[0, 0], [.022, .03], [.036, .075], [.036, .12], [0, .12]], 'stone', 8);
    g.hoop(x, 2.72, .13, .11, .02, 'brass', 20); g.ball(x, 2.72, .11, .055, 'brass');
  }
  // the beam over the openings, then the sign band with its frame, then the cornice
  g.box(0, 3.7, -.04, 12, .24, .34, 'stone', .02);
  g.box(0, 4.44, -.12, 12, 1.24, .2, 'stonedark');
  for (const [y, h] of [[3.87, .09], [5.0, .09]]) { g.box(0, y, .02, 11.1, h, .12, 'wood', .02); g.box(0, y, .085, 11.0, .025, .02, 'brass', .006); }
  for (const x of [-5.55, 5.55]) { g.box(x, 4.435, .02, .12, 1.22, .12, 'wood', .02); g.box(x, 4.435, .085, .03, 1.1, .02, 'brass', .006); for (const y of [3.87, 5.0]) g.ball(x, y, .1, .05, 'brass'); }
  g.box(0, 5.14, .0, 12.16, .1, .42, 'stone', .025); g.box(0, 5.25, .07, 12.3, .12, .56, 'stone', .03); g.box(0, 5.34, .05, 12.24, .06, .52, 'stonedark', .012);
  for (let i = 0; i < 61; i++) g.box(-6 + i * .2, 5.06, .11, .09, .09, .16, 'stone', .012, 1);
  // parapet with pointed merlons (the Mamluk crest of the old city)
  g.box(0, 5.52, -.14, 12, .3, .2, 'stone', .02);
  const leaf = [[-.2, 0], [.2, 0], [.2, .12], [.12, .17], [.17, .28], [.08, .33], [0, .46], [-.08, .33], [-.17, .28], [-.12, .17], [-.2, .12]];
  for (let i = 0; i < 25; i++) { const x = -5.76 + i * .48; if (Math.abs(x) < 1.55) continue; g.plate(leaf.map(p => [x + p[0], 5.66 + p[1]]), -.2, -.07, 'stone', .012); }
  // the raised middle of the parapet that carries the helmet
  g.plate([[-1.55, 5.66], [1.55, 5.66], [1.55, 5.86], [1.2, 5.9], ...arcPts(0, 5.9, 1.2, .72, .12, PI - .12, 18), [-1.2, 5.9], [-1.55, 5.86]], -.24, -.04, 'stone', .025);
});

// ---------------------------------------------------------------- the helmet and what crosses behind it
file('crest', g => {
  // a mop and a ladle, crossed: the house arms
  for (const s of [-1, 1]) { g.bar([[s * 1.3, 5.85, .0], [-s * 1.02, 7.06, .0]], .032, 'wood2');
    g.hoop(s * 1.3, 5.85, 0, .05, .014, 'brass', 12); }
  for (let i = 0; i < 15; i++) { const a = -.9 + i * .128; g.bar([[1.02, 7.06, 0], [1.02 + sin(a) * .2, 7.06 + cos(a) * .18, .02 * sin(i * 2.1)], [1.02 + sin(a) * .34, 7.0 + cos(a) * .24, .03 * cos(i * 1.7)]], .017, 'rope', 6); }
  g.cyl(1.02, 7.0, 7.1, 0, .07, 'brass');
  g.turn(-1.04, 6.98, 0, [[0, 0], [.09, .015], [.15, .06], [.175, .13], [.15, .13], [.125, .07], [0, .04]], 'steel');
  // the helmet: bowl, brow ridge, neck guard, cheek pieces, studs, and a tall red brush
  const y = 5.9, z = .06;
  g.turn(0, y + .28, z, [[0, .62], [.14, .605], [.27, .545], [.36, .43], [.41, .27], [.425, .08], [.45, .05], [.45, -.01], [.4, -.01], [.38, .25], [.3, .45], [.16, .55], [0, .575]], 'brass', 40);
  g.hoop(0, y + .34, z + .43, .1, .014, 'brass', 16);
  g.plate([[-.46, y + .3], [-.46, y + .39], [-.24, y + .43], [0, y + .4], [.24, y + .43], [.46, y + .39], [.46, y + .3], [.24, y + .34], [0, y + .31], [-.24, y + .34]], z + .34, z + .47, 'brass', .012);
  for (const s of [-1, 1]) g.plate([[s * .43, y + .3], [s * .43, y - .02], [s * .34, y - .13], [s * .22, y - .09], [s * .27, y + .06], [s * .2, y + .2], [s * .26, y + .3]], z + .26, z + .34, 'brass', .016);
  for (let i = 0; i < 11; i++) { const a = -1.3 + i * .26; g.ball(sin(a) * .445, y + .31, z + cos(a) * .445, .022, 'steel', 8); }
  g.plate([[-.5, y + .12], [.5, y + .12], [.56, y + .2], [-.56, y + .2]], z - .42, z - .05, 'brass', .01);
  g.box(0, y + .93, z, .09, .1, .62, 'brass', .02);
  // the brush: many separate bristle tufts along an arc
  for (let i = 0; i <= 46; i++) { const t = i / 46, a = .28 + t * (PI - .56), x0 = 0, zc = z + cos(a) * .4, yb = y + .9 + sin(a) * .08; const len = .25 + .2 * sin(a);
    for (const dx of [-.045, 0, .045]) g.bar([[x0 + dx * .6, yb, zc], [x0 + dx * 1.25, yb + len * sin(a), zc + cos(a) * len * .9]], .019, 'red', 5); }
});

// ---------------------------------------------------------------- carved wood: window frames, doorway, side mouldings
file('wood', g => {
  for (const s of [-1, 1]) {
    const x0 = 2.64, x1 = 5.44, cx = s * (x0 + x1) / 2, w = x1 - x0;
    // stall riser below the window: marble sill over raised panels
    g.box(cx, .3, -.08, w, .6, .2, 'wood', .012);
    for (let i = 0; i < 4; i++) { const px = cx - w / 2 + (i + .5) * w / 4; g.box(px, .3, .035, w / 4 - .12, .38, .035, 'wood2', .015); g.box(px, .3, .062, w / 4 - .28, .22, .025, 'wood', .012); g.ball(px, .3, .085, .024, 'brass', 8); }
    g.box(cx, .64, -.02, w + .08, .08, .34, 'marble', .018);
    // frame and mullions, with a pointed lobed head
    for (const x of [cx - w / 2 + .05, cx + w / 2 - .05]) g.box(x, 2.12, -.08, .1, 2.9, .16, 'wood', .016);
    for (const x of [cx - w / 6, cx + w / 6]) g.box(x, 1.72, -.09, .05, 2.08, .08, 'wood', .01);
    g.box(cx, 2.76, -.08, w - .1, .09, .14, 'wood', .014); g.box(cx, 3.53, -.08, w, .1, .18, 'wood', .016);
    for (let k = 0; k < 3; k++) { const lx = cx - w / 3 + k * w / 3, pts = [], half = w / 6 - .03;
      for (let i = 0; i <= 16; i++) { const t = i / 16, x = -half + 2 * half * t, h = .52 * Math.pow(1 - Math.abs(t * 2 - 1), .55) + .035 * Math.abs(sin(t * PI * 5)); pts.push([lx + x, 2.84 + h]); }
      g.bar(pts.map(p => [p[0], p[1], -.05]), .026, 'wood2', 6); g.ball(lx, 3.42, -.05, .032, 'brass', 8); }
    // a brass rail across the glass
    g.bar([[cx - w / 2 + .12, 1.02, .05], [cx + w / 2 - .12, 1.02, .05]], .018, 'brass'); for (const x of [cx - w / 2 + .2, cx + w / 2 - .2]) g.bar([[x, 1.02, .05], [x, 1.02, -.05]], .012, 'brass');
  }
  // doorway: jambs, a wide brass threshold, and a carved screen in the head of the opening
  for (const s of [-1, 1]) { g.box(s * 2.14, 1.85, -.1, .12, 3.46, .22, 'wood', .02); g.box(s * 2.14, 1.85, .025, .035, 3.3, .02, 'brass', .006); }
  g.box(0, .012, -.05, 4.3, .024, .42, 'brass', .006);
  g.box(0, 3.53, -.1, 4.4, .1, .2, 'wood', .016); g.box(0, 2.99, -.1, 4.2, .07, .14, 'wood', .012);
  for (let i = 0; i < 21; i++) { const x = -2 + i * .2; g.turn(x, 3.02, -.1, [[0, 0], [.018, 0], [.018, .08], [.045, .12], [.02, .17], [.018, .3], [.042, .36], [.018, .4], [.018, .47], [0, .47]], 'wood2', 10); }
  for (let i = 0; i < 20; i++) g.hoop(-1.9 + i * .2, 3.26, -.1, .068, .012, 'wood2', 14);
});

// ---------------------------------------------------------------- the counter and the till
file('counter', g => {
  // 3.2 m long, centred on 0, front at z = .4; the keeper stands behind
  g.box(0, .08, 0, 3.24, .16, .74, 'stonedark', .02); g.box(0, .58, 0, 3.1, .86, .66, 'wood', .015);
  g.box(0, 1.045, .01, 3.34, .07, .86, 'marble', .02, 3); g.box(0, .99, .02, 3.2, .05, .76, 'wood2', .012); g.box(0, .2, .345, 3.14, .07, .05, 'wood2', .012);
  for (let i = 0; i < 5; i++) { const x = -1.24 + i * .62; g.box(x, .58, .345, .5, .66, .03, 'wood2', .014);
    g.plate([[x - .17, .58], [x, .84], [x + .17, .58], [x, .32]], .355, .385, 'wood', .012); g.hoop(x, .58, .39, .075, .012, 'brass', 18); g.ball(x, .58, .382, .03, 'brass', 8); }
  for (const x of [-1.55, -.93, -.31, .31, .93, 1.55]) g.turn(x, .2, .36, [[0, 0], [.035, 0], [.035, .06], [.022, .1], [.03, .4], [.022, .7], [.038, .74], [.038, .78], [0, .78]], 'wood2', 10);
  g.bar([[-1.6, .24, .52], [1.6, .24, .52]], .024, 'brass'); for (const x of [-1.5, 0, 1.5]) g.bar([[x, .24, .52], [x, .24, .34]], .016, 'brass');
  // an old brass till
  const x = -1.0; g.box(x, 1.14, -.05, .46, .12, .42, 'brass', .015); g.plate([[x - .23, 1.2], [x + .23, 1.2], [x + .2, 1.44], [x - .2, 1.44]], -.26, -.06, 'brass', .02);
  g.box(x, 1.5, -.16, .34, .13, .1, 'brass', .02); g.box(x, 1.5, -.105, .26, .07, .012, 'paint');
  for (let r = 0; r < 3; r++) for (let c = 0; c < 5; c++) g.cyl(x - .15 + c * .075, 1.2, 1.25 + r * .045, .1 - r * .075, .022, 'iron', 10);
  g.bar([[x + .23, 1.3, -.14], [x + .31, 1.3, -.14], [x + .31, 1.42, -.04]], .012, 'steel'); g.ball(x + .31, 1.42, -.04, .03, 'wood', 10);
  // bell, ledger, jar of sweets
  g.turn(.75, 1.08, .12, [[0, 0], [.09, 0], [.09, .012], [.07, .02], [.062, .05], [.03, .075], [.012, .08], [.012, .098], [0, .1]], 'steel');
  g.box(1.15, 1.095, .06, .34, .03, .26, 'leather', .008); g.box(1.15, 1.116, .06, .31, .012, .23, 'paint', .004); g.bar([[1.08, 1.128, .0], [1.3, 1.128, .12]], .007, 'iron');
  g.turn(.25, 1.08, -.14, [[0, 0], [.085, 0], [.11, .05], [.11, .19], [.075, .23], [.075, .25], [0, .25]], 'teal'); g.turn(.25, 1.33, -.14, [[0, 0], [.08, 0], [.06, .04], [.02, .05], [.03, .075], [0, .09]], 'brass');
});

// ---------------------------------------------------------------- shelving along the back wall (one bay, 2.2 m)
file('shelves', g => {
  for (const x of [-1.1, 0, 1.1]) { g.box(x, 1.45, 0, .07, 2.9, .42, 'wood', .012); g.turn(x, 2.9, .0, [[0, 0], [.05, 0], [.035, .03], [.055, .08], [0, .13]], 'brass', 10); }
  g.box(0, .42, .03, 2.2, .84, .46, 'wood', .012);
  for (const x of [-.55, .55]) { g.box(x, .42, .275, .92, .62, .025, 'wood2', .012); g.hoop(x, .42, .295, .07, .011, 'brass', 16); }
  for (const y of [.86, 1.5, 2.14, 2.78]) { g.box(0, y, .02, 2.24, .05, .46, 'wood2', .01); g.box(0, y, .255, 2.24, .025, .02, 'brass', .005); }
  g.plate([[-1.15, 2.9], [1.15, 2.9], [1.15, 3.0], ...arcPts(0, 3.0, 1.05, .28, .05, PI - .05, 14), [-1.15, 3.0]], -.12, .12, 'wood', .016);
  // small wares on the shelves: tins, scrolls, jars, boxes
  let q = 7; const r = () => (q = (q * 16807) % 2147483647) / 2147483647;
  for (const y of [.885, 1.525, 2.165]) for (let x = -.95; x < .98; x += .2 + r() * .09) { if (Math.abs(x) < .1) continue; const k = r(), h = .1 + r() * .2;
    if (k < .3) g.turn(x, y, -.02, [[0, 0], [.07, 0], [.085, h * .3], [.085, h * .8], [.04, h], [.04, h + .03], [0, h + .03]], ['teal', 'brass', 'red', 'steel'][r() * 4 | 0], 14);
    else if (k < .55) g.box(x, y + h * .4, .0, .15, h * .8, .22, ['leather', 'linen', 'red', 'teal'][r() * 4 | 0], .014, 1);
    else if (k < .75) { for (const d of [-.04, .04]) g.bar([[x + d, y + .04, -.14], [x + d, y + .04, .16]], .037, 'linen', 8); g.bar([[x, y + .11, -.14], [x, y + .11, .16]], .037, 'linen', 8); }
    else { g.turn(x, y, 0, [[0, 0], [.06, 0], [.02, .02], [.015, .08], [.06, .13], [.075, .19], [.05, .2], [0, .17]], 'brass', 14); } }
});

// ---------------------------------------------------------------- display fittings: a plinth, a wall bracket board, a mannequin, a lamp
file('plinth', g => { // 0.5 across, top at 0.75
  g.turn(0, 0, 0, [[0, 0], [.27, 0], [.27, .05], [.22, .08], [.18, .14], [.13, .22], [.11, .5], [.15, .62], [.21, .66], [.25, .7], [.25, .75], [0, .75]], 'wood', 24);
  g.turn(0, .745, 0, [[0, 0], [.235, 0], [.235, .012], [0, .012]], 'red', 24); g.turn(0, .07, 0, [[0, 0], [.232, 0], [.232, .02], [0, .02]], 'brass', 24);
});
file('board', g => { // a framed board for the wall, 1.3 wide 1.0 high, facing +z, centred
  g.box(0, 0, -.035, 1.3, 1.0, .04, 'linen', .004);
  for (const y of [-.52, .52]) g.box(0, y, -.01, 1.42, .07, .08, 'wood', .015); for (const x of [-.675, .675]) g.box(x, 0, -.01, .07, 1.1, .08, 'wood', .015);
  for (const x of [-.675, .675]) for (const y of [-.52, .52]) g.ball(x, y, .035, .03, 'brass', 10);
  for (const x of [-.34, .34]) { g.bar([[x, -.22, -.02], [x, -.22, .12], [x, -.17, .14]], .013, 'brass'); }
});
file('mannequin', g => { // a tailor's form on a turned stand, shoulders at 1.45
  g.turn(0, 0, 0, [[0, 0], [.24, 0], [.24, .035], [.06, .07], [.035, .12], [.03, .5], [.045, .55], [.03, .62], [.03, .88], [0, .88]], 'wood', 20);
  g.turn(0, .86, 0, [[0, 0], [.13, 0], [.155, .07], [.14, .2], [.125, .29], [.16, .42], [.185, .5], [.18, .57], [.12, .63], [.055, .66], [.05, .72], [0, .72]], 'linen', 28);
  g.turn(0, 1.58, 0, [[0, 0], [.055, 0], [.065, .015], [.025, .035], [.035, .07], [0, .09]], 'brass', 16);
  for (const s of [-1, 1]) g.ball(s * .165, 1.38, 0, .058, 'linen', 14);
});
file('lamp', g => { // a pierced brass hanging lamp; hangs down from 0
  g.bar([[0, 0, 0], [0, -.55, 0]], .008, 'iron', 6); for (let i = 0; i < 6; i++) g.hoop(0, -.06 - i * .085, 0, .022, .005, 'iron', 10);
  g.turn(0, -.68, 0, [[0, .13], [.035, .12], [.11, .06], [.19, .02], [.2, 0], [.18, -.005], [.1, .03], [0, .07]], 'brass', 24);
  g.turn(0, -.9, 0, [[0, 0], [.03, .0], [.1, .04], [.14, .11], [.135, .2], [.1, .23], [0, .23]], 'glow', 16);
  for (let i = 0; i < 10; i++) { const a = i * TAU / 10; g.bar([[cos(a) * .16, -.675, sin(a) * .16], [cos(a) * .155, -.78, sin(a) * .155], [cos(a) * .075, -.89, sin(a) * .075], [0, -.94, 0]], .007, 'brass', 5); }
  g.turn(0, -1.02, 0, [[0, 0], [.012, .01], [.035, .05], [.012, .08], [0, .09]], 'brass', 10);
});

// ---------------------------------------------------------------- outside: a standing board on the pavement, and the horse rail
file('street', g => {
  // hitching rail: two turned posts and a worn bar
  for (const x of [-1.1, 1.1]) { g.turn(x, 0, 0, [[0, 0], [.11, 0], [.11, .08], [.065, .12], [.055, .9], [.08, .94], [.055, .98], [.075, 1.06], [0, 1.12]], 'wood', 14); g.hoop(x, .72, .07, .06, .012, 'iron', 14); }
  g.bar([[-1.25, .9, 0], [1.25, .9, 0]], .05, 'wood2', 10);
  // water trough
  g.box(0, .18, -.45, 1.3, .08, .42, 'stonedark', .02); for (const z of [-.64, -.26]) g.box(0, .28, z, 1.3, .24, .06, 'stone', .014); for (const x of [-.63, .63]) g.box(x, .28, -.45, .06, .24, .4, 'stone', .014);
});
