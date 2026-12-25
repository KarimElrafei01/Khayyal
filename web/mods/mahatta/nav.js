// Ways for people across the station: a grid over it, the solid things, and the vans where they stand now.
const { hypot, floor, ceil, max, min, sin, cos, abs } = Math;
const X0 = -61, Z0 = 91, C = .35, W = 155, H = 126;

export function makeNav(boxes) {
  const still = new Uint8Array(W * H), grid = new Uint8Array(W * H);
  const mark = (g, x0, x1, z0, z1, m) => { for (let j = max(0, ceil((z0 - m - Z0) / C)); j <= min(H - 1, floor((z1 + m - Z0) / C)); j++) for (let i = max(0, ceil((x0 - m - X0) / C)); i <= min(W - 1, floor((x1 + m - X0) / C)); i++) g[j * W + i] = 1; };
  for (const b of boxes) mark(still, b.x0 ?? b[0], b.x1 ?? b[1], b.z0 ?? b[2], b.z1 ?? b[3], .16);
  grid.set(still);
  // vans: [{ x, z, yaw, hx, hz }] that stand still
  const setVans = list => { grid.set(still); for (const v of list) { const s = sin(v.yaw), c = cos(v.yaw), ex = abs(c) * v.hx + abs(s) * v.hz + .2, ez = abs(s) * v.hx + abs(c) * v.hz + .2;
      for (let j = max(0, ceil((v.z - ez - Z0) / C)); j <= min(H - 1, floor((v.z + ez - Z0) / C)); j++) for (let i = max(0, ceil((v.x - ex - X0) / C)); i <= min(W - 1, floor((v.x + ex - X0) / C)); i++) { const dx = X0 + i * C - v.x, dz = Z0 + j * C - v.z; if (abs(dx * c - dz * s) < v.hx + .17 && abs(dx * s + dz * c) < v.hz + .17) grid[j * W + i] = 1; } } };
  const cell = (x, z) => max(0, min(H - 1, Math.round((z - Z0) / C))) * W + max(0, min(W - 1, Math.round((x - X0) / C)));
  const nearFree = c => { if (!grid[c]) return c; const ci = c % W, cj = floor(c / W); for (let r = 1; r < 9; r++) for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) { if (max(abs(a), abs(b)) !== r) continue; const i = ci + a, j = cj + b; if (i >= 0 && j >= 0 && i < W && j < H && !grid[j * W + i]) return j * W + i; } return c; };
  const clear = (ax, az, bx, bz) => { const n = ceil(hypot(bx - ax, bz - az) / (C * .6)); for (let k = 0; k <= n; k++) if (grid[cell(ax + (bx - ax) * k / n, az + (bz - az) * k / n)]) return false; return true; };
  const cost = new Float32Array(W * H), from = new Int32Array(W * H), seen = new Int32Array(W * H), heap = [], keys = []; let stamp = 0;
  const push = (n, k) => { let i = heap.length; heap.push(n); keys.push(k); while (i) { const p = (i - 1) >> 1; if (keys[p] <= k) break; heap[i] = heap[p]; keys[i] = keys[p]; i = p; } heap[i] = n; keys[i] = k; };
  const pop = () => { const top = heap[0], n = heap.pop(), k = keys.pop(), L = heap.length; if (L) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= L) break; if (c + 1 < L && keys[c + 1] < keys[c]) c++; if (keys[c] >= k) break; heap[i] = heap[c]; keys[i] = keys[c]; i = c; } heap[i] = n; keys[i] = k; } return top; };
  function path(ax, az, bx, bz) {
    if (clear(ax, az, bx, bz)) return [[bx, bz]];
    const s = nearFree(cell(ax, az)), g = nearFree(cell(bx, bz)), gx = g % W, gz = floor(g / W); stamp++; heap.length = keys.length = 0;
    cost[s] = 0; seen[s] = stamp; from[s] = s; push(s, 0); let found = false;
    while (heap.length) { const c = pop(); if (c === g) { found = true; break; } const cx = c % W, cz = floor(c / W);
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { if (!a && !b) continue; const i = cx + a, j = cz + b; if (i < 0 || j < 0 || i >= W || j >= H) continue; const n = j * W + i; if (grid[n] || a && b && (grid[cz * W + i] || grid[j * W + cx])) continue;
          const d = cost[c] + (a && b ? 1.414 : 1); if (seen[n] !== stamp || d < cost[n]) { seen[n] = stamp; cost[n] = d; from[n] = c; push(n, d + hypot(i - gx, j - gz)); } } }
    if (!found) return [[bx, bz]];
    const pts = []; for (let c = g; c !== s; c = from[c]) pts.push([X0 + (c % W) * C, Z0 + floor(c / W) * C]); pts.reverse(); if (!grid[cell(bx, bz)]) pts.push([bx, bz]);
    const out = []; let at = [ax, az], i = 0; while (i < pts.length) { let j = min(pts.length - 1, i + 60); while (j > i && !clear(at[0], at[1], pts[j][0], pts[j][1])) j--; out.push(pts[j]); at = pts[j]; i = j + 1; }
    return out.length ? out : [[bx, bz]];
  }
  return { path, setVans, clear, blocked: (x, z) => !!grid[cell(x, z)], free: (x, z) => { const c = nearFree(cell(x, z)); return [X0 + (c % W) * C, Z0 + floor(c / W) * C]; } };
}
