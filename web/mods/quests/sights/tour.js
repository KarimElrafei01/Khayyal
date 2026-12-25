// The slow camera flight at a viewpoint: a smooth path from the follow camera, around the view, and back, lifted clear of every building.
import * as THREE from 'three';
export const SECONDS = 7;
const N = 160;

export function makeTour(ctx) {
  const { cam, view, city } = ctx, P = new Float32Array(N * 3), L = new Float32Array(N * 3), V = new THREE.Vector3();
  const blocked = (x, y, z, m = .9) => { for (const b of city.boxes) if (x > b.x0 - m && x < b.x1 + m && z > b.z0 - m && z < b.z1 + m && y > b.y0 - m && y < b.y1 + 1.7) return true; return false; };
  const curve = pts => new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), false, 'centripetal');
  function plan(v) {
    const from = [cam.position.x, cam.position.y, cam.position.z], to = [view.x, view.y, view.z];
    const a = curve([from, ...v.path, from]), b = curve([to, ...v.look, to]), ys = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      a.getPoint(i / (N - 1), V); let y = V.y; const edge = Math.min(i, N - 1 - i) / (N * .06), m = .9 * Math.min(1, edge); // at both ends it is where the follow camera already is
      if (i && i < N - 1) for (let n = 0; n < 80 && blocked(V.x, y, V.z, m); n++) y += .5;
      P.set([V.x, y, V.z], i * 3); ys[i] = y; b.getPoint(i / (N - 1), V); L.set([V.x, V.y, V.z], i * 3);
    }
    // round off the lifts without ever going lower than what is needed
    for (let pass = 0; pass < 40; pass++) for (let i = 1; i < N - 1; i++) P[i * 3 + 1] = Math.max(ys[i], (P[i * 3 - 2] + P[i * 3 + 4]) / 2);
  }
  const at = (A, f, out) => { const i = Math.min(N - 2, Math.floor(f)), k = f - i, j = i * 3; return out.set(A[j] + (A[j + 3] - A[j]) * k, A[j + 1] + (A[j + 4] - A[j + 1]) * k, A[j + 2] + (A[j + 5] - A[j + 2]) * k); };
  const eye = new THREE.Vector3(), look = new THREE.Vector3();
  return {
    plan,
    // t in seconds
    apply(t) { const u = Math.min(1, Math.max(0, t / SECONDS)), e = u * .35 + .65 * u * u * (3 - 2 * u), f = e * (N - 1); at(P, f, eye); at(L, f, look); cam.position.copy(eye); cam.lookAt(look); cam.updateMatrixWorld(); },
    // how many of the planned points, or of points between them, are inside something solid
    hits() { let n = 0; for (let i = 6; i < N - 6; i++) for (const k of [0, .5]) { at(P, i + k, eye); if (blocked(eye.x, eye.y, eye.z, .3)) n++; } return n; }
  };
}
