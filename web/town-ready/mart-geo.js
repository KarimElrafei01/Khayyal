// UP Mart: a small geometry builder that bakes the shop's light into every vertex as it is added.
import * as THREE from 'three';
import { M, CEIL, PANELS } from './mart-mat.js';

export const colour = c => { const k = new THREE.Color(c); return [k.r, k.g, k.b]; };

// room = { x0, x1, z0, z1, y (floor) }; occluders = [{x0,x1,y0,y1,z0,z1}] the big fixtures
export function makeLight(room, occluders) {
  const lamps = []; for (const x of PANELS.x) for (const z of PANELS.z) lamps.push([x, room.y + CEIL - .02, z]);
  const hidden = (px, py, pz, lx, ly, lz, list) => {
    const dx = lx - px, dy = ly - py, dz = lz - pz;
    for (const b of list) {
      let t0 = 0, t1 = 1, p, q;
      p = (b.x0 - px) / dx; q = (b.x1 - px) / dx; if (p > q) { const s = p; p = q; q = s; } if (p > t0) t0 = p; if (q < t1) t1 = q; if (t0 > t1) continue;
      p = (b.y0 - py) / dy; q = (b.y1 - py) / dy; if (p > q) { const s = p; p = q; q = s; } if (p > t0) t0 = p; if (q < t1) t1 = q; if (t0 > t1) continue;
      p = (b.z0 - pz) / dz; q = (b.z1 - pz) / dz; if (p > q) { const s = p; p = q; q = s; } if (p > t0) t0 = p; if (q < t1) t1 = q; if (t0 <= t1) return true;
    }
    return false;
  };
  const out = [0, 0, 0];
  return (x, y, z, nx, ny, nz, shadows) => {
    const px = x + nx * .025, py = y + ny * .025, pz = z + nz * .025;
    // boxes the point is inside of do not shade it (the inside of a shelf gets its own shading)
    const list = shadows ? occluders.filter(b => !(px > b.x0 && px < b.x1 && py > b.y0 && py < b.y1 && pz > b.z0 && pz < b.z1)) : null;
    let e = 0;
    for (const L of lamps) {
      const dx = L[0] - px, dy = L[1] - py, dz = L[2] - pz, r2 = dx * dx + dy * dy + dz * dz; if (r2 > 42) continue;
      const r = Math.sqrt(r2) || 1, c = (nx * dx + ny * dy + nz * dz) / r; if (c <= -.25) continue;
      let v = (c + .25) / 1.25 * (.35 + .65 * Math.max(0, dy / r)) / (1 + r2 * .42);
      if (list && v > .015 && hidden(px, py, pz, L[0], L[1], L[2], list)) v *= .18;
      e += v;
    }
    const amb = .36 + .07 * ny;
    let R = amb + e * .72, G = amb * .97 + e * .69, B = amb * .95 + e * .65;
    // the cold white of the fridges on the floor and whatever stands in front of them
    if (x < 370.3 && z > -2.8 && z < 6.6) { const k = Math.exp(-(370.25 - x) / .75) * Math.max(0, nx * .8 + ny * .45 + .1) * .55; R += k * .72; G += k * .9; B += k * 1.1; }
    // evening sun through the glass front
    { const k = Math.exp(-(x - room.x0) / 1.7) * Math.max(0, -nx * .6 + ny * .5 + .15) * .42; R += k; G += k * .66; B += k * .36; }
    // contact darkening: on the floor round everything that stands on it, and into the corners
    let ao = 1;
    const fl = y - room.y;
    if (ny > .9 && fl < .05) {
      for (const b of occluders) { if (b.y0 > room.y + .2) continue; const d = Math.hypot(Math.max(0, b.x0 - x, x - b.x1), Math.max(0, b.z0 - z, z - b.z1)); if (d < .55) ao *= 1 - .58 * (1 - d / .55) ** 1.7; }
      const w = Math.min(x - room.x0 + .4, room.x1 - x, z - room.z0, room.z1 - z); if (w < .6) ao *= 1 - .28 * (1 - Math.max(0, w) / .6) ** 2;
    } else if (Math.abs(ny) < .3) {
      if (fl < .35) ao *= 1 - .3 * (1 - Math.max(0, fl) / .35) ** 2;
      const top = CEIL - fl; if (top < .4) ao *= 1 - .18 * (1 - Math.max(0, top) / .4);
    }
    out[0] = R * ao; out[1] = G * ao; out[2] = B * ao; return out;
  };
}

export class MGeo {
  constructor(light, shadows = true) { this.light = light; this.shadows = shadows; this.p = []; this.n = []; this.c = []; this.k = []; this.uv = []; this.i = []; }
  get count() { return this.p.length / 3; }
  vert(x, y, z, nx, ny, nz, col, kind, u, v, ao = 1, glow = 1) {
    const i = this.p.length / 3;
    let r = col[0], g = col[1], b = col[2];
    if (kind === M.glow) { r *= glow; g *= glow; b *= glow; }
    else if (kind === M.sign) { r *= glow; g *= glow; b *= glow; }
    else { const L = this.light(x, y, z, nx, ny, nz, this.shadows); r *= L[0] * ao; g *= L[1] * ao; b *= L[2] * ao; }
    this.p.push(x, y, z); this.n.push(nx, ny, nz); this.k.push(kind); this.uv.push(u, v);
    this.c.push(Math.sqrt(Math.min(1, r / 2)), Math.sqrt(Math.min(1, g / 2)), Math.sqrt(Math.min(1, b / 2)));
    return i;
  }
  // corners counter-clockwise seen from the front. o: { uv: [4], ao: [4] or number, glow }
  quad(a, b, c, d, kind, color, o) {
    const ux = c[0] - a[0], uy = c[1] - a[1], uz = c[2] - a[2], vx = d[0] - b[0], vy = d[1] - b[1], vz = d[2] - b[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const L = Math.hypot(nx, ny, nz); if (L < 1e-9) return; nx /= L; ny /= L; nz /= L;
    let tx = nz, tz = -nx; const tl = Math.hypot(tx, tz); if (tl < .3) { tx = 1; tz = 0; } else { tx /= tl; tz /= tl; }
    const col = typeof color === 'number' ? colour(color) : color, P = [a, b, c, d], s = this.count;
    for (let j = 0; j < 4; j++) { const p = P[j], uv = o?.uv ? o.uv[j] : [p[0] * tx + p[2] * tz, ny * ny > .5 ? p[2] : p[1]];
      this.vert(p[0], p[1], p[2], nx, ny, nz, col, kind, uv[0], uv[1], o?.ao == null ? 1 : typeof o.ao === 'number' ? o.ao : o.ao[j], o?.glow ?? 1); }
    this.i.push(s, s + 1, s + 2, s, s + 2, s + 3);
  }
  // a quad cut into a grid, for baked shadows: origin a, edges to b (u) and d (v)
  grid(a, b, c, d, step, kind, color, o) {
    const len = (p, q) => Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]);
    const nu = Math.max(1, Math.ceil(len(a, b) / step)), nv = Math.max(1, Math.ceil(len(a, d) / step)), col = typeof color === 'number' ? colour(color) : color;
    const lerp = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t];
    const u1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v1 = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
    let nx = u1[1] * v1[2] - u1[2] * v1[1], ny = u1[2] * v1[0] - u1[0] * v1[2], nz = u1[0] * v1[1] - u1[1] * v1[0]; const L = Math.hypot(nx, ny, nz); nx /= L; ny /= L; nz /= L;
    const s = this.count;
    for (let j = 0; j <= nv; j++) { const l = lerp(a, d, j / nv), r = lerp(b, c, j / nv); for (let i = 0; i <= nu; i++) { const p = lerp(l, r, i / nu); this.vert(p[0], p[1], p[2], nx, ny, nz, col, kind, i / nu, j / nv); } }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const q = s + j * (nu + 1) + i, t = q + nu + 1; this.i.push(q, q + 1, t + 1, q, t + 1, t); }
  }
  // a box in a frame (see frame()): u across, y up, v towards the front. o.skip: letters of faces to leave out
  // (f front, k back, l left, r right, t top, b bottom); o.faces: {f: {kind, color, uv, ...}} overrides
  box(F, u0, u1, y0, y1, v0, v1, kind, color, o = {}) {
    const P = (u, y, v) => F.p(u, y, v), skip = o.skip ?? 'b';
    // each box a different fraction of a millimetre bigger, so that faces of two boxes never share a plane (they would flicker)
    const e = (this.boxes = (this.boxes || 0) + 1) % 11 * .0007; u0 -= e; u1 += e; y0 -= e; y1 += e; v0 -= e; v1 += e;
    const face = (key, a, b, c, d) => { if (skip.includes(key)) return; const f = o.faces?.[key]; this.quad(a, b, c, d, f?.kind ?? kind, f?.color ?? color, f ? { ...o, ...f } : { ao: o.ao, glow: o.glow }); };
    face('f', P(u0, y0, v1), P(u1, y0, v1), P(u1, y1, v1), P(u0, y1, v1));
    face('k', P(u1, y0, v0), P(u0, y0, v0), P(u0, y1, v0), P(u1, y1, v0));
    face('l', P(u0, y0, v0), P(u0, y0, v1), P(u0, y1, v1), P(u0, y1, v0));
    face('r', P(u1, y0, v1), P(u1, y0, v0), P(u1, y1, v0), P(u1, y1, v1));
    face('t', P(u0, y1, v1), P(u1, y1, v1), P(u1, y1, v0), P(u0, y1, v0));
    face('b', P(u0, y0, v0), P(u1, y0, v0), P(u1, y0, v1), P(u0, y0, v1));
  }
  // a baked model [{pos, nor, idx, col, kind}] from the Sculta loader, turned by yaw
  model(parts, x, y, z, yaw = 0, s = 1) {
    const c = Math.cos(yaw), sn = Math.sin(yaw);
    for (const m of parts) {
      const base = this.count, P = m.pos, N = m.nor;
      for (let j = 0; j < P.length; j += 3) {
        const px = P[j] * s, py = P[j + 1] * s, pz = P[j + 2] * s, nx = N[j] * c + N[j + 2] * sn, nz = -N[j] * sn + N[j + 2] * c;
        this.vert(x + px * c + pz * sn, y + py, z - px * sn + pz * c, nx, N[j + 1], nz, m.col, m.kind, 0, 0, 1, m.glow || 1);
      }
      for (const i of m.idx) this.i.push(base + i);
    }
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(Int8Array.from(this.n, v => v * 127), 3, true));
    g.setAttribute('aC', new THREE.BufferAttribute(Uint8Array.from(this.c, v => v * 255 + .5), 3, true));
    g.setAttribute('aK', new THREE.BufferAttribute(Uint8Array.from(this.k), 1));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setIndex(new THREE.BufferAttribute(this.count > 65535 ? Uint32Array.from(this.i) : Uint16Array.from(this.i), 1));
    g.computeBoundingBox(); g.computeBoundingSphere();
    this.p = this.n = this.c = this.k = this.uv = this.i = null;
    return g;
  }
}

// a frame standing at (cx, y, cz) whose front looks along yaw (forward = (sin yaw, cos yaw)); u is to the right as one looks at it
export function frame(cx, y, cz, yaw) {
  const s = Math.round(Math.sin(yaw) * 1e6) / 1e6, c = Math.round(Math.cos(yaw) * 1e6) / 1e6;
  return { cx, y, cz, yaw, p: (u, h, v) => [cx + c * u + s * v, y + h, cz - s * u + c * v],
    bounds: (u0, u1, y0, y1, v0, v1) => { const a = [cx + c * u0 + s * v0, cz - s * u0 + c * v0], b = [cx + c * u1 + s * v1, cz - s * u1 + c * v1];
      return { x0: Math.min(a[0], b[0]), x1: Math.max(a[0], b[0]), y0: y + y0, y1: y + y1, z0: Math.min(a[1], b[1]), z1: Math.max(a[1], b[1]) }; } };
}
