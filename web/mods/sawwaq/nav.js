// The way to a stop along the streets: junctions from plan.js, the right-hand lane, corners rounded, the last metres to the kerb.
const T = `../../${globalThis.KH_TOWN}`;
const { ROADS } = await import(`${T}/plan.js`);
const { abs, hypot, min, max, sin, cos, sign } = Math;
const road = id => ROADS.find(o => o.id === id);
const GROUND = ROADS.filter(r => !r.elev);
const along = (r, x, z) => r.axis === 'z' ? z : x, lat = (r, x, z) => (r.axis === 'z' ? x : z) - r.c;
const pt = (r, s) => r.axis === 'z' ? { x: r.c, z: s } : { x: s, z: r.c };
const nodes = new Map(), key = (x, z) => `${x},${z}`, on = new Map(GROUND.map(r => [r, []]));
for (const a of GROUND) if (a.axis === 'z') for (const b of GROUND) if (b.axis === 'x' && b.c >= a.a - .5 && b.c <= a.b + .5 && a.c >= b.a - .5 && a.c <= b.b + .5) {
  const k = key(a.c, b.c); let n = nodes.get(k); if (!n) nodes.set(k, n = { x: a.c, z: b.c, to: new Map() });
  for (const r of [a, b]) if (!on.get(r).includes(n)) on.get(r).push(n);
}
for (const [r, list] of on) { list.sort((p, q) => along(r, p.x, p.z) - along(r, q.x, q.z)); for (let i = 1; i < list.length; i++) { list[i].to.set(list[i - 1], r); list[i - 1].to.set(list[i], r); } }

export function roadAt(x, z) {
  let best = null, bd = 1e9;
  for (const r of GROUND) { const s = along(r, x, z), d = abs(lat(r, x, z)) + max(0, r.a - s, s - r.b) * 3; if (d < bd) { bd = d; best = r; } }
  return best;
}
const dirOf = (a, b) => { const x = b.x - a.x, z = b.z - a.z, d = hypot(x, z) || 1; return [x / d, z / d]; };
const right = d => [-d[1], d[0]];

// stop: { road, s, dir }. Returns { pts: [{x,z}], turns: [{x,z,side}] } or null
export function route(x, z, yaw, stop) {
  const sr = roadAt(x, z), gr = road(stop.road), s0 = along(sr, x, z), list = on.get(sr), head = sr.axis === 'z' ? cos(yaw) : sin(yaw), goal = pt(gr, stop.s);
  const upstream = [...on.get(gr)].filter(n => (stop.s - along(gr, n.x, n.z)) * stop.dir > 3).sort((a, b) => abs(along(gr, a.x, a.z) - stop.s) - abs(along(gr, b.x, b.z) - stop.s))[0];
  let chain = null;
  // already on that street, the right way round, with no junction to leave it by
  if (sr === gr && (stop.s - s0) * stop.dir > -3 && head * stop.dir > -.3 && (!upstream || (s0 - along(gr, upstream.x, upstream.z)) * stop.dir >= -4)) chain = [];
  else {
    const open = [], seen = new Set();
    const lower = [...list].filter(n => along(sr, n.x, n.z) <= s0).pop(), upper = list.find(n => along(sr, n.x, n.z) > s0);
    for (const [n, d] of [[upper, 1], [lower, -1]]) if (n) open.push({ n, prev: null, from: { x, z }, cost: abs(along(sr, n.x, n.z) - s0) + (head * d < -.2 ? 60 : 0), path: [n], d0: d });
    while (open.length) {
      open.sort((a, b) => a.cost - b.cost); const c = open.shift(), k = key(c.n.x, c.n.z) + '|' + (c.prev ? key(c.prev.x, c.prev.z) : 's' + c.d0); if (seen.has(k)) continue; seen.add(k);
      if (c.done) { chain = c.path; break; }
      const back = c.prev || c.from;
      if (c.n === upstream) { const a = dirOf(back, c.n), b = dirOf(c.n, goal); if (a[0] * b[0] + a[1] * b[1] > -.7) open.push({ ...c, done: true, prev: c.n, cost: c.cost + hypot(goal.x - c.n.x, goal.z - c.n.z) }); }
      for (const [m] of c.n.to) { const a = dirOf(back, c.n), b = dirOf(c.n, m); if (a[0] * b[0] + a[1] * b[1] < -.7) continue; open.push({ n: m, prev: c.n, cost: c.cost + hypot(m.x - c.n.x, m.z - c.n.z), path: [...c.path, m], d0: c.d0 }); }
    }
    if (!chain) return null;
  }
  // centre line: him, the junctions, the stop
  const line = [{ x, z }, ...chain, goal], segs = [];
  for (let i = 0; i + 1 < line.length; i++) { const a = line[i], b = line[i + 1]; let r = i === 0 ? sr : i === line.length - 2 ? gr : a.to.get(b); let d = dirOf(a, b);
    if (i === 0) d = sr.axis === 'z' ? [0, sign(along(sr, b.x, b.z) - s0) || stop.dir] : [sign(along(sr, b.x, b.z) - s0) || stop.dir, 0];
    else d = [Math.round(d[0]), Math.round(d[1])];
    segs.push({ a, b, d, lane: r.lane, r }); }
  const off = (p, d, l) => { const n = right(d); return { x: p.x + n[0] * l, z: p.z + n[1] * l }; };
  const inLane = (sg, p) => { const c = pt(sg.r, along(sg.r, p.x, p.z)); return off(c, sg.d, sg.lane); };
  const pts = [{ x, z }], turns = [];
  if (segs.length) pts.push(inLane(segs[0], { x: x + segs[0].d[0] * 7, z: z + segs[0].d[1] * 7 }));
  for (let i = 1; i < segs.length; i++) { const p = segs[i - 1], q = segs[i], n = q.a, dot = p.d[0] * q.d[0] + p.d[1] * q.d[1];
    if (abs(dot) > .7) continue;
    const r1 = right(p.d), r2 = right(q.d), c = { x: n.x + r1[0] * p.lane + r2[0] * q.lane, z: n.z + r1[1] * p.lane + r2[1] * q.lane }, side = q.d[0] === r1[0] && q.d[1] === r1[1] ? 'right' : 'left', R = side === 'right' ? 6 : 8.5;
    turns.push({ x: n.x, z: n.z, side });
    const a = { x: c.x - p.d[0] * R, z: c.z - p.d[1] * R }, b = { x: c.x + q.d[0] * R, z: c.z + q.d[1] * R };
    for (let k = 0; k <= 8; k++) { const u = k / 8, v = 1 - u; pts.push({ x: v * v * a.x + 2 * u * v * c.x + u * u * b.x, z: v * v * a.z + 2 * u * v * c.z + u * u * b.z }); } }
  // in to the kerb over the last twenty metres
  const lastSeg = segs[segs.length - 1], park = gr.road - 1.15, gd = gr.axis === 'z' ? [0, stop.dir] : [stop.dir, 0], at = (back, l) => off({ x: goal.x - gd[0] * back, z: goal.z - gd[1] * back }, gd, l);
  const room = chain.length ? hypot(goal.x - lastSeg.a.x, goal.z - lastSeg.a.z) : (stop.s - s0) * stop.dir;
  if (room > 22) pts.push(at(18, gr.lane)); if (room > 10) pts.push(at(8, park)); pts.push(at(0, park)); pts.push(at(-4, park));
  return { pts, turns };
}
