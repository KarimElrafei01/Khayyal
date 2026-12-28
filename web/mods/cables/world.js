// What the cables can hold on to: facade edges, balconies, lamp heads and box tops, plus walkable balcony floors and roof rims.
const CELL = 8, key = (x, z) => Math.floor((x + 400) / CELL) * 4096 + Math.floor((z + 400) / CELL);
const grid = () => {
  const m = new Map(), none = [];
  return {
    add(o, x0, x1, z0, z1) { for (let x = Math.floor((x0 + 400) / CELL); x <= Math.floor((x1 + 400) / CELL); x++) for (let z = Math.floor((z0 + 400) / CELL); z <= Math.floor((z1 + 400) / CELL); z++) { const k = x * 4096 + z; (m.get(k) || m.set(k, []).get(k)).push(o); } },
    at: (x, z) => m.get(key(x, z)) || none,
    near(x, z, r, f) { for (let i = Math.floor((x - r + 400) / CELL); i <= Math.floor((x + r + 400) / CELL); i++) for (let j = Math.floor((z - r + 400) / CELL); j <= Math.floor((z + r + 400) / CELL); j++) for (const o of m.get(i * 4096 + j) || none) f(o); }
  };
};

export function makeWorld(city, st) {
  const LOTS = city?.LOTS || [], heightOf = city?.heightOf, boxes = grid(), anchors = grid(), perches = grid(), ledges = grid();
  if (!city) return { boxes, anchors, perches, inside: () => false, counts: {} };
  const lotOf = b => LOTS.find(l => Math.abs(l.x0 - b.x0) < .01 && Math.abs(l.x1 - b.x1) < .01 && Math.abs(l.z0 - b.z0) < .01 && Math.abs(l.z1 - b.z1) < .01);
  const lots = new Map(); for (const b of city.boxes) { const l = lotOf(b); if (l) lots.set(b, l); }
  for (const b of city.boxes) boxes.add(b, b.x0, b.x1, b.z0, b.z1);
  const inside = (x, y, z, pad = 0) => { for (const b of boxes.at(x, z)) if (x > b.x0 - pad && x < b.x1 + pad && z > b.z0 - pad && z < b.z1 + pad && y > b.y0 && y < b.y1) return b; return false; };
  const counts = { anchors: 0, perches: 0, balconies: 0 };
  const anchor = (x, y, z, kind) => { if (inside(x, y, z)) return; anchors.add({ x, y, z, kind }, x, x, z, z); counts.anchors++; };
  const perch = (x, y, z, nx, nz, kind) => { perches.add({ x, y, z, nx, nz, kind }, x, x, z, z); counts.perches++; };
  const ledge = (x0, x1, z0, z1, y, step) => ledges.add({ x0, x1, z0, z1, y, step }, x0, x1, z0, z1);
  // the four vertical faces of a box: [outward normal, start, along, length]
  const faces = b => ({ '+x': [1, 0, b.x1, b.z0, 0, 1, b.z1 - b.z0], '-x': [-1, 0, b.x0, b.z0, 0, 1, b.z1 - b.z0], '+z': [0, 1, b.x0, b.z1, 1, 0, b.x1 - b.x0], '-z': [0, -1, b.x0, b.z0, 1, 0, b.x1 - b.x0] });
  // a box that is no city lot: grips up its walls if tall, else its top can be landed on
  function other(b, low = 2) {
    if (b.y1 >= 5 && b.x1 - b.x0 > .8 && b.z1 - b.z0 > .8) {
      for (const [nx, nz, x, z, ax, az, len] of Object.values(faces(b))) for (let u = .4; u <= len; u += 2.4) anchor(x + ax * u + nx * .3, b.y1 - .2, z + az * u + nz * .3, 'edge');
      // New Cairo's buildings are not lots: give their walls a grip on every floor too
      if (b.x0 > 181 && b.y1 > 10 && b.y0 < low && (b.x0 > 296 || b.z1 < -36)) for (const [nx, nz, x, z, ax, az, len] of Object.values(faces(b))) if (len >= 4) for (let u = 1.2; u <= len - 1.2; u += 2.4) for (let y = 7.6; y < b.y1 - 1.6; y += 3.3) anchor(x + ax * u + nx * .3, y, z + az * u + nz * .3, 'edge');
      if (city.town && b.x1 - b.x0 > .9 && b.z1 - b.z0 > .9) for (const [nx, nz, x, z, ax, az, len] of Object.values(faces(b))) for (let u = .5; u < len; u += 1.8) if (!inside(x + ax * u + nx * .6, b.y1 + .1, z + az * u + nz * .6)) perch(x + ax * u - nx * .25, b.y1, z + az * u - nz * .25, nx, nz, 'roof');
    } else if (b.y1 >= 1.9 && b.y1 <= 7 && b.x1 - b.x0 >= .9 && b.z1 - b.z0 >= .9) perch((b.x0 + b.x1) / 2, b.y1, (b.z0 + b.z1) / 2, 0, 0, 'top');
  }
  for (const b of city.boxes) {
    const l = lots.get(b);
    if (l) {
      const H = heightOf(l), F = faces(b);
      // plain sides (backs, courtyards, taller than the neighbour): nothing to swing from, but the roof edge can be zipped to and stood on
      if (city.town && l.style !== 'mosque') for (const f of ['+x', '-x', '+z', '-z']) {
        if (l.faces.includes(f)) continue; const [nx, nz, x, z, ax, az, len] = F[f];
        for (let u = .6; u <= len - .4; u += 1.6) if (!inside(x + ax * u + nx * .6, H - .3, z + az * u + nz * .6)) perch(x + ax * u - nx * .12, H, z + az * u - nz * .12, nx, nz, 'roof');
        const ex = x + ax * len, ez = z + az * len; ledge(Math.min(x, ex) - (nx > 0 ? .45 : 0), Math.max(x, ex) + (nx < 0 ? .45 : 0), Math.min(z, ez) - (nz > 0 ? .45 : 0), Math.max(z, ez) + (nz < 0 ? .45 : 0), H, 1.05);
      }
      for (const f of l.faces) {
        const [nx, nz, x, z, ax, az, len] = F[f];
        for (let u = 1.2; u <= len - 1.2; u += 2.4) for (let y = 7.6; y < H - 1.6; y += 3.3) anchor(x + ax * u + nx * .25, y, z + az * u + nz * .25, 'edge');
        for (let u = .4; u <= len - .4; u += 1.6) { anchor(x + ax * u + nx * .45, H - .35, z + az * u + nz * .45, 'roof'); if (l.style !== 'mosque') perch(x + ax * u - nx * .12, H, z + az * u - nz * .12, nx, nz, 'roof'); }
        // the parapet can be stood on; inside it is the roof deck
        if (l.style !== 'mosque') { const ex = x + ax * len, ez = z + az * len; ledge(Math.min(x, ex) - (nx > 0 ? .45 : nx < 0 ? .1 : 0), Math.max(x, ex) + (nx > 0 ? .1 : nx < 0 ? .45 : 0), Math.min(z, ez) - (nz > 0 ? .45 : nz < 0 ? .1 : 0), Math.max(z, ez) + (nz > 0 ? .1 : nz < 0 ? .45 : 0), H, 1.05); }
      }
    } else other(b);
  }
  // balconies are instanced pieces: read their places back out of the building meshes
  const meshes = city.parts.buildings?.meshes || [], seen = new Set();
  // the big city hands its balconies over as it builds them: { x, y, z (outer foot of the wall), nx, nz, wd, D, top }
  const balcony = (x, y, z, nx, nz, wd, D, top) => { const cx = x + nx * D / 2, cz = z + nz * D / 2, hx = Math.abs(nz) * wd / 2 + Math.abs(nx) * D / 2, hz = Math.abs(nx) * wd / 2 + Math.abs(nz) * D / 2; ledge(cx - hx, cx + hx, cz - hz, cz + hz, y + top, .42); counts.balconies++; perch(x + nx * D * .6, y + top, z + nz * D * .6, nx, nz, 'balcony'); if (y > 6.5) anchor(x + nx * (D + .12), y + 1.0, z + nz * (D + .12), 'balcony'); };
  city.parts.buildings?.onBuilt?.(c => { for (const b of c.balconies || []) balcony(b.x, b.y, b.z, b.nx, b.nz, b.wd, b.D, b.top); });
  for (const m of meshes) {
    if (!/^(i|p)_balc/i.test(m.name)) continue;
    const iron = /iron/i.test(m.name), wide = /31|Stone2/.test(m.name), wd = iron ? 1.5 : wide ? 3.1 : 1.8, D = iron ? .45 : .95, top = iron ? .06 : .16, e = m.instanceMatrix.array;
    for (let i = 0; i < m.count; i++) {
      const o = i * 16, x = e[o + 12], y = e[o + 13], z = e[o + 14], k = `${x.toFixed(1)},${y.toFixed(1)},${z.toFixed(1)}`; if (seen.has(k)) continue; seen.add(k);
      let nx = e[o + 8], nz = e[o + 10]; const n = Math.hypot(nx, nz) || 1; nx = Math.round(nx / n); nz = Math.round(nz / n); if (Math.abs(nx) + Math.abs(nz) !== 1) continue;
      const cx = x + nx * D / 2, cz = z + nz * D / 2, hx = Math.abs(nz) * wd / 2 + Math.abs(nx) * D / 2, hz = Math.abs(nx) * wd / 2 + Math.abs(nz) * D / 2;
      ledge(cx - hx, cx + hx, cz - hz, cz + hz, y + top, .42); counts.balconies++;
      perch(x + nx * (iron ? .34 : .5), y + top, z + nz * (iron ? .34 : .5), nx, nz, 'balcony');
      if (y > 6.5) anchor(x + nx * (D + .12), y + 1.0, z + nz * (D + .12), 'balcony');
    }
  }
  for (const p of city.parts.street?.lampPositions || []) { anchors.add({ x: p.x, y: p.y + .1, z: p.z, kind: 'lamp' }, p.x, p.x, p.z, p.z); counts.anchors++; }
  // make roofs and balconies solid to stand on. Lot boxes reached 2.5 m above the parapet (roof clutter); bring them down to the deck.
  for (const [b, l] of lots) if (l.style !== 'mosque' && l.style !== 'gate') b.y1 = Math.min(b.y1, heightOf(l) - .95);
  const floor0 = city.floor;
  city.floor = function (x, z, y, r = .16) {
    let f = floor0.call(city, x, z, y, r);
    for (const L of ledges.at(x, z)) if (L.y > f && x > L.x0 - .05 && x < L.x1 + .05 && z > L.z0 - .05 && z < L.z1 + .05 && L.y <= y + (st.mode === 'ground' ? L.step : .14)) { f = L.y; city.on = null; }
    return f;
  };
  // for places a later mod builds (the university): all the boxes go in first, so that faces between them get no grip
  const add = list => { for (const b of list) boxes.add(b, b.x0, b.x1, b.z0, b.z1); for (const b of list) other(b, 5); };
  return { boxes, anchors, perches, inside, counts, add };
}
