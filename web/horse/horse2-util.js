// Small shared helpers for horse2.js
import * as THREE from 'three';
export const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ss = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); }, V3 = THREE.Vector3;

// Loop subdivision. D holds every per-vertex number (xyz, channels, bone weights), so all of them are smoothed alike.
export function subdivide(D, w, F) {
  const n = D.length / w, E = new Map(), key = (a, b) => a < b ? a * 1e6 + b : b * 1e6 + a, ed = [];
  for (let f = 0; f < F.length; f += 3) for (let k = 0; k < 3; k++) { const a = F[f + k], b = F[f + (k + 1) % 3], o = F[f + (k + 2) % 3], q = key(a, b); let e = E.get(q); if (!e) { e = { a, b, o: [], i: n + ed.length }; E.set(q, e); ed.push(e); } e.o.push(o); }
  const out = new Float32Array((n + ed.length) * w), sum = new Float32Array(n * w), cnt = new Uint16Array(n), bs = new Float32Array(n * w), bc = new Uint8Array(n);
  for (const e of ed) { const bd = e.o.length !== 2; for (let c = 0; c < w; c++) { const A = D[e.a * w + c], B = D[e.b * w + c]; out[e.i * w + c] = bd ? (A + B) / 2 : .375 * (A + B) + .125 * (D[e.o[0] * w + c] + D[e.o[1] * w + c]); sum[e.a * w + c] += B; sum[e.b * w + c] += A; if (bd) { bs[e.a * w + c] += B; bs[e.b * w + c] += A; } } cnt[e.a]++; cnt[e.b]++; if (bd) { bc[e.a]++; bc[e.b]++; } }
  for (let i = 0; i < n; i++) { const m = cnt[i], bd = bc[i] > 0, t = .375 + .25 * Math.cos(2 * Math.PI / m), be = (.625 - t * t) / m; for (let c = 0; c < w; c++) { const x = D[i * w + c]; out[i * w + c] = bd ? (bc[i] === 2 ? .75 * x + .125 * bs[i * w + c] : x) : x * (1 - m * be) + be * sum[i * w + c]; } }
  const G = []; for (let f = 0; f < F.length; f += 3) { const [a, b, c] = [F[f], F[f + 1], F[f + 2]], x = E.get(key(a, b)).i, y = E.get(key(b, c)).i, z = E.get(key(c, a)).i; G.push(a, x, z, x, b, y, z, y, c, x, y, z); } return [out, G];
}

export const NOISE = 'float h3(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); } float ns(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y), mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }';
