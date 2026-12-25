// how often a walker trails straight behind another one, and how often two walk side by side
export function queueMetric(ctx, sim, seconds = 120) {
  const P = ctx.city.parts.people, list = [...new Set(P.crowd.recs.flatMap(r => r.people))];
  let n = 0, file = 0, wn = 0, wfile = 0, side = 0, chain = 0; const last = new Map();
  for (const b of ctx.crew.bots) { b.down = -1e9; b.p.set(900, 0, 0); }
  for (let t = 0; t < seconds; t++) {
    const before = new Map(list.map(p => [p, [p.x, p.z]])); sim(1);
    const W = list.filter(p => p.role === 'walk' && p.state === 'walk' && Math.hypot(p.x - ctx.st.x, p.z - ctx.st.z) < 90);
    const V = new Map(W.map(p => { const [x, z] = before.get(p), vx = p.x - x, vz = p.z - z, v = Math.hypot(vx, vz); return [p, v > .25 && v < 4 ? [vx / v, vz / v] : null]; }));
    const ahead = p => { const d = V.get(p); if (!d) return null; for (const q of W) { if (q === p) continue; const e = V.get(q); if (!e || d[0] * e[0] + d[1] * e[1] < .9) continue; const ox = q.x - p.x, oz = q.z - p.z, f = ox * d[0] + oz * d[1], s = Math.abs(ox * d[1] - oz * d[0]); if (f > .5 && f < 2.6 && s < .4) return q; } return null; };
    for (const p of W) { const d = V.get(p); if (!d) continue; n++; const q = ahead(p); if (p.kin === 'woman') wn++; if (q) { file++; if (p.kin === 'woman') wfile++; if (ahead(q)) chain++; }
      if (W.some(q => q !== p && V.get(q) && V.get(q)[0] * d[0] + V.get(q)[1] * d[1] > .9 && Math.abs((q.x - p.x) * d[0] + (q.z - p.z) * d[1]) < .45 && Math.hypot(q.x - p.x, q.z - p.z) < 1.1)) side++; }
  }
  const pct = (a, b) => +(100 * a / (b || 1)).toFixed(1);
  return { walkerSamples: n, inFilePct: pct(file, n), womenInFilePct: pct(wfile, wn), threeInFilePct: pct(chain, n), sideBySidePct: pct(side, n) };
}
