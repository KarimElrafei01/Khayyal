// The way on foot along the streets: junctions of plan.js, the shortest chain between them, the last bit straight to the place.
const { ROADS } = await import(`../../${globalThis.KH_TOWN}/plan.js`), { hypot, min, max, abs } = Math;
const G = ROADS.filter(r => !r.elev), nodes = [], on = new Map(G.map(r => [r, []]));
for (const a of G) if (a.axis === 'z') for (const b of G) if (b.axis === 'x' && b.c >= a.a - .5 && b.c <= a.b + .5 && a.c >= b.a - .5 && a.c <= b.b + .5) { let n = nodes.find(n => n.x === a.c && n.z === b.c); if (!n) nodes.push(n = { x: a.c, z: b.c, to: [] }); for (const r of [a, b]) if (!on.get(r).includes(n)) on.get(r).push(n); }
const pos = (r, p) => r.axis === 'z' ? p.z : p.x;
for (const [r, l] of on) { l.sort((p, q) => pos(r, p) - pos(r, q)); for (let i = 1; i < l.length; i++) { l[i].to.push(l[i - 1]); l[i - 1].to.push(l[i]); } }
const foot = (x, z) => { let best = null; for (const r of G) { const s = min(r.b, max(r.a, r.axis === 'z' ? z : x)), p = r.axis === 'z' ? { x: r.c, z: s } : { x: s, z: r.c }, d = hypot(p.x - x, p.z - z); if (!best || d < best.d) best = { ...p, d, r }; } return best; };
export function way(x, z, tx, tz) {
  const a = foot(x, z), b = foot(tx, tz), end = { x: tx, z: tz }, me = { x, z }, d0 = hypot(tx - x, tz - z);
  if (d0 < 30 || a.r === b.r && hypot(a.x - b.x, a.z - b.z) < 12) return [me, end];
  if (a.r === b.r) return [me, a, b, end];
  const cost = new Map(), from = new Map(), open = [];
  for (const n of on.get(a.r)) { const c = hypot(n.x - a.x, n.z - a.z); cost.set(n, c); open.push(n); }
  const done = new Set(); while (open.length) { open.sort((p, q) => cost.get(p) - cost.get(q)); const n = open.shift(); if (done.has(n)) continue; done.add(n); for (const m of n.to) { const c = cost.get(n) + hypot(m.x - n.x, m.z - n.z); if (c < (cost.get(m) ?? 1e9)) { cost.set(m, c); from.set(m, n); open.push(m); } } }
  let best = null, bc = 1e9; for (const n of on.get(b.r)) { const c = (cost.get(n) ?? 1e9) + hypot(n.x - b.x, n.z - b.z); if (c < bc) { bc = c; best = n; } }
  if (!best) return [me, end];
  const mid = []; for (let n = best; n; n = from.get(n)) mid.unshift(n);
  return [me, a, ...mid, b, end].filter((p, i, l) => !i || hypot(p.x - l[i - 1].x, p.z - l[i - 1].z) > .5);
}
export const length = P => { let d = 0; for (let i = 1; i < P.length; i++) d += hypot(P[i].x - P[i - 1].x, P[i].z - P[i - 1].z); return d; };
