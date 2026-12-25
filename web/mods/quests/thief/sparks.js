// Sparks off the sliding bike: one set of short bright streaks, one draw call, nothing allocated while it runs.
import * as THREE from 'three';
const N = 140;
export function makeSparks(scene) {
  const pos = new Float32Array(N * 6), col = new Float32Array(N * 6), v = new Float32Array(N * 3), life = new Float32Array(N); let next = 0, live = 0, seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const g = new THREE.BufferGeometry(), pa = new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage), ca = new THREE.BufferAttribute(col, 3).setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', pa); g.setAttribute('color', ca);
  const mesh = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false, fog: false })); mesh.frustumCulled = false; mesh.visible = false; mesh.name = 'thief-sparks'; scene.add(mesh);
  return {
    mesh,
    emit(x, y, z, vx, vz, n) { for (let k = 0; k < n; k++) { const i = next = (next + 1) % N; pos[i * 6] = x + (rnd() - .5) * .25; pos[i * 6 + 1] = y; pos[i * 6 + 2] = z + (rnd() - .5) * .25; v[i * 3] = vx * (.2 + rnd() * .6) + (rnd() - .5) * 3; v[i * 3 + 1] = rnd() * 2.6; v[i * 3 + 2] = vz * (.2 + rnd() * .6) + (rnd() - .5) * 3; life[i] = .18 + rnd() * .35; live = .6; } },
    step(dt) { if (live <= 0) return; live -= dt; for (let i = 0; i < N; i++) { if (life[i] <= 0) continue; life[i] -= dt; v[i * 3 + 1] -= 11 * dt; const q = i * 6; for (let c = 0; c < 3; c++) pos[q + c] += v[i * 3 + c] * dt; if (pos[q + 1] < .02) { pos[q + 1] = .02; v[i * 3 + 1] *= -.4; } const k = life[i] > 0 ? .022 : 0; for (let c = 0; c < 3; c++) pos[q + 3 + c] = pos[q + c] - v[i * 3 + c] * k; const a = Math.max(0, Math.min(1, life[i] * 5)); col[q] = 2.2 * a; col[q + 1] = 1.15 * a; col[q + 2] = .35 * a; col[q + 3] = .9 * a; col[q + 4] = .25 * a; col[q + 5] = .02 * a; } },
    draw() { mesh.visible = live > 0; if (mesh.visible) pa.needsUpdate = ca.needsUpdate = true; },
    clear() { live = 0; life.fill(0); pos.fill(0); mesh.visible = false; }
  };
}
